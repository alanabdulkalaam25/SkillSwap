import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { ExchangeStatus } from '@prisma/client';
import { prisma } from '../db';
import { createExchangeSchema, exchangeStatusSchema } from '../utils/validation';

const exchangeInclude = {
  sender: { select: { id: true, name: true, email: true, department: true, semester: true } },
  receiver: { select: { id: true, name: true, email: true, department: true, semester: true } },
  offeredSkill: { include: { skill: true } },
  wantedSkill: { include: { skill: true } },
} as const;

function toExchangeView(exchange: any, viewerId: string) {
  const { email: senderEmail, ...sender } = exchange.sender;
  const { email: receiverEmail, ...receiver } = exchange.receiver;

  return {
    ...exchange,
    sender,
    receiver,
    ...(exchange.status === ExchangeStatus.ACCEPTED
      ? { contactEmail: viewerId === exchange.senderId ? receiverEmail : senderEmail }
      : {}),
  };
}

function validationMessage(error: { errors: Array<{ message: string }> }) {
  return error.errors.map((item) => item.message).join('; ');
}

/** Raised inside the create transaction when the pair already has an open request. */
class PairConflictError extends Error {
  constructor(readonly kind: 'accepted' | 'pending-sent' | 'pending-received') {
    super(kind);
  }
}

class InsufficientCreditError extends Error {}

const conflictMessages: Record<PairConflictError['kind'], string> = {
  accepted: 'You already have an active exchange with this student',
  'pending-sent': 'You already have a pending request with this student. Wait for their reply.',
  'pending-received': 'This student has already sent you a request. Respond to it from your exchange inbox.',
};

/** Result of the status-transition transaction: either a refusal or the new request. */
type StatusOutcome =
  | { ok: false; status: number; message: string }
  | { ok: true; updated: any; closedRequests: number };

export const exchangesRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  fastify.addHook('preHandler', fastify.authenticate);

  // GET /api/exchanges/credits - Current balance and credits earned by teaching.
  fastify.get('/credits', async (request, reply) => {
    const userId = request.user.id;
    const [user, lessons] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId }, select: { credits: true } }),
      prisma.exchangeRequest.findMany({
        where: { receiverId: userId, status: ExchangeStatus.ACCEPTED, creditAmount: { gt: 0 } },
        select: { creditAmount: true },
      }),
    ]);

    if (!user) return reply.status(404).send({ success: false, error: 'Student profile not found' });

    return reply.send({
      success: true,
      credits: user.credits,
      earnedCredits: lessons.reduce((total, lesson) => total + lesson.creditAmount, 0),
      lessonsTaught: lessons.length,
    });
  });

  // POST /api/exchanges - Propose an exchange to a student.
  // A student may hold at most one open request per peer: no duplicate, no
  // crossed requests, and nothing new once an exchange between the pair exists.
  fastify.post('/', async (request, reply) => {
    const parsed = createExchangeSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ success: false, error: validationMessage(parsed.error) });
    }

    const senderId = request.user.id;
    const { receiverId, offeredSkillId, wantedSkillId, message } = parsed.data;
    if (senderId === receiverId) {
      return reply.status(400).send({ success: false, error: 'You cannot send an exchange request to yourself' });
    }

    const [receiver, offeredSkill, wantedSkill] = await Promise.all([
      prisma.user.findUnique({ where: { id: receiverId }, select: { id: true, role: true, isActive: true } }),
      offeredSkillId
        ? prisma.offeredSkill.findUnique({ where: { id: offeredSkillId }, include: { skill: true } })
        : Promise.resolve(null),
      prisma.wantedSkill.findUnique({ where: { id: wantedSkillId }, include: { skill: true } }),
    ]);

    if (!receiver || receiver.role !== 'STUDENT') {
      return reply.status(404).send({ success: false, error: 'Student recipient not found' });
    }
    if (!receiver.isActive) {
      return reply.status(409).send({
        success: false,
        error: 'That student account is suspended and cannot receive new exchange requests',
      });
    }
    if (offeredSkillId && (!offeredSkill || offeredSkill.userId !== senderId)) {
      return reply.status(400).send({ success: false, error: 'Choose a skill from your own offered skills' });
    }
    if (!wantedSkill || wantedSkill.userId !== senderId) {
      return reply.status(400).send({ success: false, error: 'Choose a skill from your own wanted skills' });
    }
    if (offeredSkill && offeredSkill.skillId === wantedSkill.skillId) {
      return reply.status(400).send({
        success: false,
        error: 'A skill exchange needs two different skills: pick something you teach and something you want to learn',
      });
    }

    const recipientCanTeach = await prisma.offeredSkill.findFirst({
      where: { userId: receiverId, skillId: wantedSkill.skillId },
      select: { id: true },
    });
    if (!recipientCanTeach) {
      return reply.status(400).send({
        success: false,
        error: 'The recipient does not currently offer the skill you want to learn',
      });
    }

    const recipientWantedSkills = await prisma.wantedSkill.findMany({
      where: { userId: receiverId },
      select: { skillId: true },
    });
    const isMutual = Boolean(offeredSkill && recipientWantedSkills.some((skill) => skill.skillId === offeredSkill.skillId));
    const creditAmount = isMutual ? 0 : 1;
    // Never persist an irrelevant offered skill on a one-way lesson request.
    const reciprocalOfferedSkillId = isMutual ? offeredSkill!.id : null;

    try {
      const exchange = await prisma.$transaction(async (tx) => {
        // Lock both students so two parallel submissions — in either direction —
        // cannot both pass the "one request per peer" check.
        const [firstId, secondId] = [senderId, receiverId].sort();
        await tx.$queryRaw`SELECT id FROM "User" WHERE id IN (${firstId}, ${secondId}) ORDER BY id FOR UPDATE`;

        if (creditAmount > 0) {
          const sender = await tx.user.findUnique({ where: { id: senderId }, select: { credits: true } });
          if (!sender || sender.credits < creditAmount) throw new InsufficientCreditError();
          await tx.user.update({
            where: { id: senderId },
            data: { credits: { decrement: creditAmount } },
          });
        }

        const existing = await tx.exchangeRequest.findFirst({
          where: {
            OR: [
              { senderId, receiverId },
              { senderId: receiverId, receiverId: senderId },
            ],
            status: { in: [ExchangeStatus.PENDING, ExchangeStatus.ACCEPTED] },
          },
          select: { status: true, senderId: true },
        });

        if (existing) {
          if (existing.status === ExchangeStatus.ACCEPTED) throw new PairConflictError('accepted');
          throw new PairConflictError(existing.senderId === senderId ? 'pending-sent' : 'pending-received');
        }

        return tx.exchangeRequest.create({
          data: { senderId, receiverId, offeredSkillId: reciprocalOfferedSkillId, wantedSkillId, message, creditAmount },
          include: exchangeInclude,
        });
      });

      return reply.status(201).send({ success: true, request: toExchangeView(exchange, senderId) });
    } catch (error) {
      if (error instanceof PairConflictError) {
        return reply.status(409).send({ success: false, error: conflictMessages[error.kind] });
      }
      if (error instanceof InsufficientCreditError) {
        return reply.status(409).send({
          success: false,
          error: 'You need 1 Swap Credit for a one-way lesson. Earn credits by teaching, or wait for a mutual skill swap.',
        });
      }
      throw error;
    }
  });

  // GET /api/exchanges/incoming - Requests addressed to the authenticated student.
  fastify.get('/incoming', async (request, reply) => {
    const viewerId = request.user.id;
    const requests = await prisma.exchangeRequest.findMany({
      where: { receiverId: viewerId },
      include: exchangeInclude,
      orderBy: { createdAt: 'desc' },
    });
    return reply.send({ success: true, requests: requests.map((item) => toExchangeView(item, viewerId)) });
  });

  // GET /api/exchanges/sent - Requests created by the authenticated student.
  fastify.get('/sent', async (request, reply) => {
    const viewerId = request.user.id;
    const requests = await prisma.exchangeRequest.findMany({
      where: { senderId: viewerId },
      include: exchangeInclude,
      orderBy: { createdAt: 'desc' },
    });
    return reply.send({ success: true, requests: requests.map((item) => toExchangeView(item, viewerId)) });
  });

  // PATCH /api/exchanges/:id/status - Receiver accepts/rejects; sender cancels pending requests.
  fastify.patch('/:id/status', async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = exchangeStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ success: false, error: validationMessage(parsed.error) });
    }

    const viewerId = request.user.id;
    const { status } = parsed.data;

    const outcome = await prisma.$transaction(
      async (tx): Promise<StatusOutcome> => {
        const existing = await tx.exchangeRequest.findUnique({ where: { id } });
        if (!existing) {
          return { ok: false, status: 404, message: 'Exchange request not found' };
        }

        const isReceiverAction = status === ExchangeStatus.ACCEPTED || status === ExchangeStatus.REJECTED;
        if (isReceiverAction && existing.receiverId !== viewerId) {
          return { ok: false, status: 403, message: 'Only the recipient can accept or reject this request' };
        }
        if (status === ExchangeStatus.CANCELED && existing.senderId !== viewerId) {
          return { ok: false, status: 403, message: 'Only the sender can cancel this request' };
        }
        if (existing.status !== ExchangeStatus.PENDING) {
          return { ok: false, status: 409, message: 'This request is no longer pending' };
        }

        // Lock both students so two simultaneous accepts that involve the same
        // person cannot interleave and leave them in two active exchanges.
        const [firstId, secondId] = [existing.senderId, existing.receiverId].sort();
        await tx.$queryRaw`SELECT id FROM "User" WHERE id IN (${firstId}, ${secondId}) ORDER BY id FOR UPDATE`;

        const current = await tx.exchangeRequest.findUnique({
          where: { id },
          select: { status: true, senderId: true, receiverId: true, creditAmount: true },
        });
        if (!current || current.status !== ExchangeStatus.PENDING) {
          return { ok: false, status: 409, message: 'This request was already answered or withdrawn' };
        }

        await tx.exchangeRequest.update({ where: { id }, data: { status } });

        if (current.creditAmount > 0) {
          if (status === ExchangeStatus.ACCEPTED) {
            // The learner paid when proposing; transfer the reserved credit to
            // the teacher only after they accept the lesson.
            await tx.user.update({
              where: { id: current.receiverId },
              data: { credits: { increment: current.creditAmount } },
            });
          } else {
            // Rejected or withdrawn proposals release the sender's reservation.
            await tx.user.update({
              where: { id: current.senderId },
              data: { credits: { increment: current.creditAmount } },
            });
          }
        }

        // Accepting a proposal closes every other open proposal either student is
        // part of, so one batch of requests can only ever produce one exchange.
        let closedRequests = 0;
        if (status === ExchangeStatus.ACCEPTED) {
          const requestsToClose = await tx.exchangeRequest.findMany({
            where: {
              id: { not: id },
              status: ExchangeStatus.PENDING,
              OR: [
                { senderId: { in: [existing.senderId, existing.receiverId] } },
                { receiverId: { in: [existing.senderId, existing.receiverId] } },
              ],
            },
            select: { senderId: true, creditAmount: true },
          });
          const closed = await tx.exchangeRequest.updateMany({
            where: {
              id: { not: id },
              status: ExchangeStatus.PENDING,
              OR: [
                { senderId: { in: [existing.senderId, existing.receiverId] } },
                { receiverId: { in: [existing.senderId, existing.receiverId] } },
              ],
            },
            data: { status: ExchangeStatus.CANCELED },
          });
          closedRequests = closed.count;

          // Auto-closed requests never become lessons, so release any credits
          // they had reserved just like an explicit rejection or cancellation.
          for (const [senderId, amount] of requestsToClose.reduce<Map<string, number>>((totals, item) => {
            if (item.creditAmount > 0) {
              totals.set(item.senderId, (totals.get(item.senderId) ?? 0) + item.creditAmount);
            }
            return totals;
          }, new Map())) {
            await tx.user.update({
              where: { id: senderId },
              data: { credits: { increment: amount } },
            });
          }
        }

        const updated = await tx.exchangeRequest.findUnique({ where: { id }, include: exchangeInclude });
        return { ok: true, updated, closedRequests };
      }
    );

    if (!outcome.ok) {
      return reply.status(outcome.status).send({ success: false, error: outcome.message });
    }

    return reply.send({
      success: true,
      request: toExchangeView(outcome.updated, viewerId),
      closedRequests: outcome.closedRequests,
    });
  });
};
