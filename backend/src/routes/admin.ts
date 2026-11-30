import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { prisma } from '../db';

const rosterQuery = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(['active', 'suspended', 'all']).default('all'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
const skillSchema = z.object({
  name: z.string().trim().min(2).max(80),
  category: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).optional().nullable(),
});
const catalogQuery = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});
const exchangeQuery = z.object({
  status: z.enum(['all', 'PENDING', 'ACCEPTED', 'REJECTED', 'CANCELED']).default('all'),
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// The administrator profile is collected from the admin during first-run
// onboarding, so nothing here is hardcoded at provisioning time.
const adminProfileSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
  designation: z.string().trim().min(2, 'Designation is required').max(120),
  department: z.string().trim().min(2, 'Office or department is required').max(120),
  phone: z
    .string()
    .trim()
    .min(6, 'Contact number is too short')
    .max(24, 'Contact number is too long')
    .regex(/^[+0-9()\-\s]+$/, 'Contact number can only contain digits, spaces, +, -, and parentheses'),
  officeLocation: z.string().trim().min(2, 'Office location is required').max(160),
  bio: z.string().trim().max(600, 'Bio cannot exceed 600 characters').optional().nullable(),
});

const adminProfileSelect = {
  id: true,
  name: true,
  email: true,
  department: true,
  designation: true,
  officeLocation: true,
  phone: true,
  bio: true,
  rollNumber: true,
  createdAt: true,
  adminOnboardedAt: true,
} as const;

const exchangeInclude = {
  sender: { select: { id: true, name: true, email: true, department: true, semester: true, rollNumber: true } },
  receiver: { select: { id: true, name: true, email: true, department: true, semester: true, rollNumber: true } },
  offeredSkill: { include: { skill: true } },
  wantedSkill: { include: { skill: true } },
} as const;

function validationMessage(error: { errors: Array<{ message: string }> }) {
  return error.errors.map((item) => item.message).join('; ');
}

function toAdminProfile(user: {
  adminOnboardedAt: Date | null;
}) {
  return { ...user, onboarded: Boolean(user.adminOnboardedAt) };
}

export const adminRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  fastify.addHook('preHandler', fastify.authenticate);
  fastify.addHook('preHandler', async (request, reply) => {
    const user = await prisma.user.findUnique({ where: { id: request.user.id }, select: { role: true, isActive: true } });
    if (!user?.isActive) return reply.status(403).send({ success: false, error: 'Account is suspended' });
    if (user.role !== 'ADMIN') return reply.status(403).send({ success: false, error: 'Administrator access required' });
  });

  // GET /api/admin/profile - the signed-in administrator's own profile.
  fastify.get('/profile', async (request, reply) => {
    const admin = await prisma.user.findUnique({ where: { id: request.user.id }, select: adminProfileSelect });
    if (!admin) return reply.status(404).send({ success: false, error: 'Administrator account not found' });
    return reply.send({ success: true, profile: toAdminProfile(admin) });
  });

  // PUT /api/admin/profile - completes onboarding and edits the profile later.
  fastify.put('/profile', async (request, reply) => {
    const parsed = adminProfileSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ success: false, error: validationMessage(parsed.error) });
    }

    const current = await prisma.user.findUnique({
      where: { id: request.user.id },
      select: { adminOnboardedAt: true },
    });
    if (!current) return reply.status(404).send({ success: false, error: 'Administrator account not found' });

    const { name, designation, department, phone, officeLocation, bio } = parsed.data;
    const updated = await prisma.user.update({
      where: { id: request.user.id },
      data: {
        name,
        designation,
        department,
        phone,
        officeLocation,
        bio: bio ?? '',
        ...(current.adminOnboardedAt ? {} : { adminOnboardedAt: new Date() }),
      },
      select: adminProfileSelect,
    });

    return reply.send({ success: true, profile: toAdminProfile(updated) });
  });

  fastify.get('/stats', async (_request, reply) => {
    const [students, skills, exchanges, pending, suspended] = await Promise.all([
      prisma.user.count({ where: { role: 'STUDENT' } }),
      prisma.skill.count(),
      prisma.exchangeRequest.count(),
      prisma.exchangeRequest.count({ where: { status: 'PENDING' } }),
      prisma.user.count({ where: { role: 'STUDENT', isActive: false } }),
    ]);
    return reply.send({ success: true, stats: { students, skills, exchanges, pending, suspended } });
  });

  fastify.get('/students', async (request, reply) => {
    const parsed = rosterQuery.safeParse(request.query);
    if (!parsed.success) return reply.status(400).send({ success: false, error: parsed.error.errors.map((e) => e.message).join('; ') });
    const { search, status, page, limit } = parsed.data;
    const where = {
      role: 'STUDENT' as const,
      ...(status === 'active' ? { isActive: true } : status === 'suspended' ? { isActive: false } : {}),
      ...(search ? { OR: [
        { name: { contains: search, mode: 'insensitive' as const } },
        { email: { contains: search, mode: 'insensitive' as const } },
        { rollNumber: { contains: search, mode: 'insensitive' as const } },
        { department: { contains: search, mode: 'insensitive' as const } },
      ] } : {}),
    };
    const [total, students] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit,
        select: { id: true, name: true, email: true, department: true, semester: true, rollNumber: true, isActive: true, createdAt: true,
          _count: { select: { offeredSkills: true, wantedSkills: true, sentExchanges: true, receivedExchanges: true } } } }),
    ]);
    return reply.send({ success: true, students, total, page, limit, totalPages: Math.ceil(total / limit) || 1 });
  });

  fastify.patch('/students/:id/status', async (request, reply) => {
    const params = z.object({ id: z.string().uuid() }).safeParse(request.params);
    const body = z.object({ status: z.enum(['active', 'suspended']) }).safeParse(request.body);
    if (!params.success || !body.success) return reply.status(400).send({ success: false, error: 'Provide a valid student id and status (active or suspended)' });
    const student = await prisma.user.findUnique({ where: { id: params.data.id }, select: { id: true, role: true } });
    if (!student || student.role !== 'STUDENT') return reply.status(404).send({ success: false, error: 'Student not found' });

    const isActive = body.data.status === 'active';

    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: student.id },
        data: { isActive },
        select: { id: true, name: true, isActive: true },
      });

      // A suspended student cannot sign in, so leaving their open requests
      // pending would strand the other students waiting on a reply forever.
      if (!isActive) {
        await tx.exchangeRequest.updateMany({
          where: {
            status: 'PENDING',
            OR: [{ senderId: student.id }, { receiverId: student.id }],
          },
          data: { status: 'CANCELED' },
        });
      }

      return user;
    });

    return reply.send({ success: true, student: updated });
  });

  // GET /api/admin/skills - full catalog with campus adoption counts.
  fastify.get('/skills', async (request, reply) => {
    const parsed = catalogQuery.safeParse(request.query);
    if (!parsed.success) return reply.status(400).send({ success: false, error: validationMessage(parsed.error) });
    const { search, category, page, limit } = parsed.data;

    const where = {
      ...(search ? { name: { contains: search, mode: 'insensitive' as const } } : {}),
      ...(category ? { category: { equals: category, mode: 'insensitive' as const } } : {}),
    };

    const [total, skills, grouped] = await Promise.all([
      prisma.skill.count({ where }),
      prisma.skill.findMany({
        where,
        orderBy: [{ category: 'asc' }, { name: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          name: true,
          category: true,
          description: true,
          createdAt: true,
          _count: { select: { offeredBy: true, wantedBy: true } },
        },
      }),
      prisma.skill.groupBy({ by: ['category'], _count: { _all: true } }),
    ]);

    return reply.send({
      success: true,
      skills,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
      categories: grouped
        .map((row) => ({ name: row.category, count: row._count._all }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    });
  });

  // GET /api/admin/exchanges - every exchange request across the platform.
  fastify.get('/exchanges', async (request, reply) => {
    const parsed = exchangeQuery.safeParse(request.query);
    if (!parsed.success) return reply.status(400).send({ success: false, error: validationMessage(parsed.error) });
    const { status, search, page, limit } = parsed.data;

    const where = {
      ...(status === 'all' ? {} : { status }),
      ...(search ? {
        OR: [
          { sender: { name: { contains: search, mode: 'insensitive' as const } } },
          { sender: { email: { contains: search, mode: 'insensitive' as const } } },
          { receiver: { name: { contains: search, mode: 'insensitive' as const } } },
          { receiver: { email: { contains: search, mode: 'insensitive' as const } } },
          { offeredSkill: { skill: { name: { contains: search, mode: 'insensitive' as const } } } },
          { wantedSkill: { skill: { name: { contains: search, mode: 'insensitive' as const } } } },
        ],
      } : {}),
    };

    const [total, exchanges, grouped] = await Promise.all([
      prisma.exchangeRequest.count({ where }),
      prisma.exchangeRequest.findMany({
        where,
        include: exchangeInclude,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.exchangeRequest.groupBy({ by: ['status'], _count: { _all: true } }),
    ]);

    const counts = { PENDING: 0, ACCEPTED: 0, REJECTED: 0, CANCELED: 0 };
    for (const row of grouped) counts[row.status] = row._count._all;

    return reply.send({
      success: true,
      exchanges,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
      counts,
    });
  });

  fastify.post('/skills', async (request, reply) => {
    const parsed = skillSchema.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ success: false, error: parsed.error.errors.map((e) => e.message).join('; ') });

    // Skill names are unique in Postgres but that comparison is case sensitive,
    // so "react" and "React" would both be allowed. Match case-insensitively.
    const duplicate = await prisma.skill.findFirst({
      where: { name: { equals: parsed.data.name, mode: 'insensitive' } },
      select: { name: true },
    });
    if (duplicate) {
      return reply.status(409).send({ success: false, error: `"${duplicate.name}" already exists in the catalog` });
    }

    try {
      const skill = await prisma.skill.create({ data: parsed.data });
      return reply.status(201).send({ success: true, skill });
    } catch (error: any) {
      if (error?.code === 'P2002') return reply.status(409).send({ success: false, error: 'A skill with this name already exists' });
      throw error;
    }
  });
};
