import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { prisma } from '../db';
import { discoverQuerySchema } from '../utils/validation';
import { calculateMatchScore } from '../utils/matching';

export const studentsRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  // All student discover routes require authentication
  fastify.addHook('preHandler', fastify.authenticate);

  // GET /api/students/departments - Distinct departments for filters
  fastify.get('/departments', async (request, reply) => {
    const departments = await prisma.user.findMany({
      where: { role: 'STUDENT', isActive: true },
      select: { department: true },
      distinct: ['department'],
      orderBy: { department: 'asc' },
    });

    return reply.send({
      success: true,
      departments: departments.map((d) => d.department).filter(Boolean),
    });
  });

  // GET /api/students/discover - Discover peers with smart matching scores
  fastify.get('/discover', async (request, reply) => {
    const currentUserId = request.user.id;
    const parseResult = discoverQuerySchema.safeParse(request.query);

    if (!parseResult.success) {
      const errorMsg = parseResult.error.errors.map((e) => e.message).join('; ');
      return reply.status(400).send({
        success: false,
        error: errorMsg,
      });
    }

    const {
      search,
      department,
      semester,
      skill,
      skillType = 'any',
      mutualOnly,
      minScore,
      sort = 'score_desc',
      page = 1,
      limit = 20,
    } = parseResult.data;

    // 1. Fetch current user with their offered and wanted skills
    const currentUser = await prisma.user.findUnique({
      where: { id: currentUserId },
      include: {
        offeredSkills: { include: { skill: true } },
        wantedSkills: { include: { skill: true } },
      },
    });

    if (!currentUser) {
      return reply.status(404).send({
        success: false,
        error: 'Current authenticated student profile not found',
      });
    }

    // 2. Build where filter for candidate discovery
    const whereClause: any = {
      id: { not: currentUserId },
      role: 'STUDENT',
      // Suspended accounts must not appear in discovery: they cannot sign in,
      // so any request sent to them could never be answered.
      isActive: true,
    };

    if (department) {
      whereClause.department = {
        contains: department,
        mode: 'insensitive',
      };
    }

    if (semester !== undefined) {
      whereClause.semester = semester;
    }

    // Skill filter
    if (skill) {
      const skillFilter = {
        skill: {
          name: {
            contains: skill,
            mode: 'insensitive' as const,
          },
        },
      };

      if (skillType === 'offered') {
        whereClause.offeredSkills = { some: skillFilter };
      } else if (skillType === 'wanted') {
        whereClause.wantedSkills = { some: skillFilter };
      } else {
        whereClause.OR = [
          { offeredSkills: { some: skillFilter } },
          { wantedSkills: { some: skillFilter } },
        ];
      }
    }

    // Search query filter (matches name, bio, rollNumber, or skill names)
    if (search) {
      const searchPattern = { contains: search, mode: 'insensitive' as const };
      const searchConditions: any[] = [
        { name: searchPattern },
        { bio: searchPattern },
        { rollNumber: searchPattern },
        { department: searchPattern },
        { offeredSkills: { some: { skill: { name: searchPattern } } } },
        { wantedSkills: { some: { skill: { name: searchPattern } } } },
      ];

      if (whereClause.OR) {
        whereClause.AND = [
          { OR: whereClause.OR },
          { OR: searchConditions },
        ];
        delete whereClause.OR;
      } else {
        whereClause.OR = searchConditions;
      }
    }

    // 3. Fetch candidate students
    const candidates = await prisma.user.findMany({
      where: whereClause,
      select: {
        id: true,
        name: true,
        department: true,
        semester: true,
        rollNumber: true,
        bio: true,
        role: true,
        createdAt: true,
        offeredSkills: {
          include: { skill: true },
          orderBy: { createdAt: 'desc' },
        },
        wantedSkills: {
          include: { skill: true },
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // 4. What is already settled? Accepted exchanges tell us which skills each
    //    student has found a partner for, and who they are already matched with.
    const acceptedExchanges = await prisma.exchangeRequest.findMany({
      where: {
        status: 'ACCEPTED',
        OR: [
          { senderId: { in: [currentUserId, ...candidates.map((c) => c.id)] } },
          { receiverId: { in: [currentUserId, ...candidates.map((c) => c.id)] } },
        ],
      },
      select: {
        senderId: true,
        receiverId: true,
        offeredSkill: { select: { skillId: true } },
        wantedSkill: { select: { skillId: true } },
      },
    });

    const skillsLearnedBy = new Map<string, Set<string>>();
    const partnersOf = new Map<string, Set<string>>();
    const remember = (map: Map<string, Set<string>>, key: string, value: string) => {
      const bucket = map.get(key);
      if (bucket) bucket.add(value);
      else map.set(key, new Set([value]));
    };

    for (const exchange of acceptedExchanges) {
      // The sender learns their wanted skill from the receiver; the receiver
      // learns the skill the sender offered.
      remember(skillsLearnedBy, exchange.senderId, exchange.wantedSkill.skillId);
      if (exchange.offeredSkill) {
        remember(skillsLearnedBy, exchange.receiverId, exchange.offeredSkill.skillId);
      }
      remember(partnersOf, exchange.senderId, exchange.receiverId);
      remember(partnersOf, exchange.receiverId, exchange.senderId);
    }

    const noSkills = new Set<string>();
    const coveredSkillIds = skillsLearnedBy.get(currentUserId) ?? noSkills;
    const matchedPartnerIds = partnersOf.get(currentUserId) ?? noSkills;

    const openWantedSkills = currentUser.wantedSkills.filter((skill) => !coveredSkillIds.has(skill.skillId));
    const openWantedSkillIds = new Set(openWantedSkills.map((skill) => skill.skillId));
    const myOfferedSkillIds = new Set(currentUser.offeredSkills.map((skill) => skill.skillId));

    // 5. Keep peers who can still help with an open learning goal. One shared
    //    skill per direction is enough: teaching five skills while learning two
    //    does not require every skill to line up, only one each way. So the
    //    hard requirement is "they teach something this student still wants" —
    //    whether they want something back only affects the score and the badge.
    //    Peers already matched with are dropped entirely.
    const relevantCandidates = candidates.filter(
      (candidate) =>
        !matchedPartnerIds.has(candidate.id) &&
        openWantedSkillIds.size > 0 &&
        candidate.offeredSkills.some((skill) => openWantedSkillIds.has(skill.skillId))
    );

    // 6. Calculate smart matching scores against what is still open, so a skill
    //    that already has a partner does not inflate the score or the breakdown.
    const candidatesWithMatch = relevantCandidates.map((candidate) => {
      const match = calculateMatchScore(currentUser, candidate, {
        skipCurrentUserWantedSkillIds: coveredSkillIds,
        skipCandidateWantedSkillIds: skillsLearnedBy.get(candidate.id) ?? noSkills,
      });
      return {
        ...candidate,
        match,
      };
    });

    // 7. Post-calculation filters (mutualOnly, minScore)
    let filteredCandidates = candidatesWithMatch;

    if (mutualOnly) {
      filteredCandidates = filteredCandidates.filter((c) => c.match.isMutual);
    }

    if (minScore !== undefined) {
      filteredCandidates = filteredCandidates.filter((c) => c.match.score >= minScore);
    }

    // 8. Sort candidates
    filteredCandidates.sort((a, b) => {
      switch (sort) {
        case 'score_asc':
          return a.match.score - b.match.score;
        case 'name_asc':
          return a.name.localeCompare(b.name);
        case 'skills_desc': {
          const aCount = a.offeredSkills.length + a.wantedSkills.length;
          const bCount = b.offeredSkills.length + b.wantedSkills.length;
          return bCount - aCount;
        }
        case 'newest':
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        case 'score_desc':
        default: {
          // A two-way swap always outranks a one-way introduction, even when
          // the one-way peer happens to pick up department/semester bonuses.
          if (b.match.isMutual !== a.match.isMutual) {
            return b.match.isMutual ? 1 : -1;
          }
          if (b.match.score !== a.match.score) {
            return b.match.score - a.match.score;
          }
          return a.name.localeCompare(b.name);
        }
      }
    });

    // 9. Calculate aggregate discovery statistics
    const totalCount = filteredCandidates.length;
    const mutualMatchesCount = filteredCandidates.filter((c) => c.match.isMutual).length;
    const highMatchesCount = filteredCandidates.filter((c) => c.match.score >= 70).length;

    // 10. Pagination slice
    const startIndex = (page - 1) * limit;
    const paginatedStudents = filteredCandidates.slice(startIndex, startIndex + limit);
    const totalPages = Math.ceil(totalCount / limit) || 1;

    return reply.send({
      success: true,
      total: totalCount,
      page,
      limit,
      totalPages,
      stats: {
        totalFound: totalCount,
        mutualMatches: mutualMatchesCount,
        highMatches: highMatchesCount,
      },
      // Which learning goals are still open. The client uses this to explain
      // an empty list instead of looking broken.
      focus: {
        openSkills: openWantedSkills.map((skill) => ({
          skillId: skill.skillId,
          name: skill.skill.name,
          priority: skill.priority,
        })),
        coveredSkills: currentUser.wantedSkills
          .filter((skill) => coveredSkillIds.has(skill.skillId))
          .map((skill) => ({ skillId: skill.skillId, name: skill.skill.name })),
        matchedPartners: matchedPartnerIds.size,
        offeredSkillCount: currentUser.offeredSkills.length,
      },
      students: paginatedStudents,
    });
  });

  // GET /api/students/:id - Public student profile + personalized match breakdown
  fastify.get('/:id', async (request, reply) => {
    const currentUserId = request.user.id;
    const { id } = request.params as { id: string };

    const [currentUser, candidate] = await Promise.all([
      prisma.user.findUnique({
        where: { id: currentUserId },
        include: {
          offeredSkills: { include: { skill: true } },
          wantedSkills: { include: { skill: true } },
        },
      }),
      prisma.user.findUnique({
        where: { id },
        select: {
          id: true,
          name: true,
          department: true,
          semester: true,
          rollNumber: true,
          bio: true,
          role: true,
          isActive: true,
          createdAt: true,
          offeredSkills: {
            include: { skill: true },
            orderBy: { createdAt: 'desc' },
          },
          wantedSkills: {
            include: { skill: true },
            orderBy: { createdAt: 'desc' },
          },
        },
      }),
    ]);

    if (!candidate || candidate.role !== 'STUDENT' || !candidate.isActive) {
      return reply.status(404).send({
        success: false,
        error: 'Student not found',
      });
    }

    if (!currentUser) {
      return reply.status(404).send({
        success: false,
        error: 'Authenticated student profile not found',
      });
    }

    const match = calculateMatchScore(currentUser, candidate);

    // Any open or accepted request between the two students. The client uses
    // this to replace the "propose an exchange" action with the real state,
    // instead of letting a student submit a request that would be rejected.
    const openRequest = await prisma.exchangeRequest.findFirst({
      where: {
        OR: [
          { senderId: currentUserId, receiverId: candidate.id },
          { senderId: candidate.id, receiverId: currentUserId },
        ],
        status: { in: ['PENDING', 'ACCEPTED'] },
      },
      orderBy: { createdAt: 'desc' },
      select: { id: true, status: true, senderId: true, createdAt: true },
    });

    const { isActive: _isActive, ...publicCandidate } = candidate;

    return reply.send({
      success: true,
      student: {
        ...publicCandidate,
        match,
        exchange: openRequest
          ? {
              id: openRequest.id,
              status: openRequest.status,
              direction: openRequest.senderId === currentUserId ? 'sent' : 'received',
              createdAt: openRequest.createdAt,
            }
          : null,
      },
    });
  });
};
