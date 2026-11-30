import bcrypt from 'bcryptjs';
import { buildApp } from './server';
import { prisma } from './db';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const FIXTURES = [
  { key: 'sender', name: 'Phase Five Sender', email: 'phase5.sender@gec.ac.in', rollNumber: 'P5SENDER001' },
  { key: 'alice', name: 'Phase Five Alice', email: 'phase5.alice@gec.ac.in', rollNumber: 'P5ALICE001' },
  { key: 'bob', name: 'Phase Five Bob', email: 'phase5.bob@gec.ac.in', rollNumber: 'P5BOB001' },
  { key: 'carol', name: 'Phase Five Carol', email: 'phase5.carol@gec.ac.in', rollNumber: 'P5CAROL001' },
  { key: 'dave', name: 'Phase Five Dave', email: 'phase5.dave@gec.ac.in', rollNumber: 'P5DAVE001' },
  { key: 'admin', name: 'Phase Five Admin', email: 'phase5.admin@gec.ac.in', rollNumber: 'P5ADMIN001' },
] as const;

type Key = (typeof FIXTURES)[number]['key'];

async function runExchangeRuleTests() {
  const databaseUrl = process.env.DATABASE_URL ?? '';
  if (!/localhost|127\.0\.0\.1/.test(databaseUrl)) {
    throw new Error(`Refusing to run: DATABASE_URL is not local (${databaseUrl.replace(/:[^:@]+@/, ':***@')})`);
  }

  console.log('🧪 Exchange rule verification (duplicates + one accepted batch)\n');
  const app = await buildApp();
  await app.ready();

  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const tokens = {} as Record<Key, string>;
  const ids = {} as Record<Key, string>;

  try {
    await prisma.user.deleteMany({ where: { email: { startsWith: 'phase5.' } } });

    const password = await bcrypt.hash('Password123!', 10);
    for (const fixture of FIXTURES) {
      const user = await prisma.user.create({
        data: {
          name: fixture.name,
          email: fixture.email,
          password,
          department: fixture.key === 'admin' ? 'Administration' : 'Information Technology',
          semester: 6,
          rollNumber: fixture.rollNumber,
          role: fixture.key === 'admin' ? 'ADMIN' : 'STUDENT',
          adminOnboardedAt: fixture.key === 'admin' ? new Date() : null,
        },
        select: { id: true },
      });
      ids[fixture.key] = user.id;

      const login = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        payload: { email: fixture.email, password: 'Password123!' },
      });
      assert(login.statusCode === 200, `Login failed for ${fixture.key}: ${login.body}`);
      tokens[fixture.key] = JSON.parse(login.body).token;
    }

    const catalog = JSON.parse((await app.inject({ method: 'GET', url: '/api/skills' })).body).skills as Array<{
      id: string;
      name: string;
    }>;
    const react = catalog.find((skill) => skill.name === 'React');
    const python = catalog.find((skill) => skill.name === 'Python');
    assert(react && python, 'React and Python must exist in the master catalog');

    const addSkill = async (key: Key, kind: 'offered' | 'wanted', skillId: string) => {
      const response = await app.inject({
        method: 'POST',
        url: `/api/profile/skills/${kind}`,
        headers: auth(tokens[key]),
        payload: kind === 'offered' ? { skillId, proficiency: 'ADVANCED' } : { skillId, priority: 'HIGH' },
      });
      assert(response.statusCode === 201, `Could not add ${kind} skill for ${key}: ${response.body}`);
      return JSON.parse(response.body)[kind === 'offered' ? 'offeredSkill' : 'wantedSkill'].id as string;
    };

    // Sender teaches React and wants Python; every peer teaches Python and wants React.
    const senderOffersReact = await addSkill('sender', 'offered', react.id);
    const senderWantsPython = await addSkill('sender', 'wanted', python.id);
    const senderWantsReact = await addSkill('sender', 'wanted', react.id);
    const peers = ['alice', 'bob', 'carol', 'dave'] as const;
    const peerOffersPython: Record<string, string> = {};
    const peerWantsReact: Record<string, string> = {};
    for (const peer of peers) {
      peerOffersPython[peer] = await addSkill(peer, 'offered', python.id);
      peerWantsReact[peer] = await addSkill(peer, 'wanted', react.id);
    }
    // Dave also teaches React, so the "same skill twice" case is the only blocker.
    await addSkill('dave', 'offered', react.id);

    const propose = (from: Key, to: Key, offeredSkillId: string, wantedSkillId: string) =>
      app.inject({
        method: 'POST',
        url: '/api/exchanges',
        headers: auth(tokens[from]),
        payload: { receiverId: ids[to], offeredSkillId, wantedSkillId, message: 'Phase five check' },
      });

    // 1. A first proposal is accepted.
    const first = await propose('sender', 'alice', senderOffersReact, senderWantsPython);
    assert(first.statusCode === 201, `First proposal should succeed: ${first.body}`);
    const firstId = JSON.parse(first.body).request.id as string;
    console.log('  ✓ first proposal created');

    // 2. A second proposal to the same student is refused, whatever the skills.
    const second = await propose('sender', 'alice', senderOffersReact, senderWantsPython);
    assert(second.statusCode === 409, `Duplicate proposal must be 409, got ${second.statusCode}: ${second.body}`);
    console.log('  ✓ duplicate proposal to the same student blocked');

    // 3. The other student cannot propose back while a request is open.
    const reverse = await propose('alice', 'sender', peerOffersPython.alice, peerWantsReact.alice);
    assert(reverse.statusCode === 409, `Crossed proposal must be 409, got ${reverse.statusCode}: ${reverse.body}`);
    console.log('  ✓ crossed (reverse) proposal blocked');

    // 4. Same skill on both sides is nonsense.
    const sameSkill = await propose('sender', 'dave', senderOffersReact, senderWantsReact);
    assert(sameSkill.statusCode === 400, `Same-skill proposal must be 400, got ${sameSkill.statusCode}: ${sameSkill.body}`);
    console.log('  ✓ identical offered/wanted skill rejected');

    // 5. Broadcasting to several peers is allowed.
    const toBob = await propose('sender', 'bob', senderOffersReact, senderWantsPython);
    const toCarol = await propose('sender', 'carol', senderOffersReact, senderWantsPython);
    assert(toBob.statusCode === 201, `Proposal to bob should succeed: ${toBob.body}`);
    assert(toCarol.statusCode === 201, `Proposal to carol should succeed: ${toCarol.body}`);
    const bobRequestId = JSON.parse(toBob.body).request.id as string;
    console.log('  ✓ multiple proposals to different students allowed');

    // 6. Accepting one proposal closes the rest of the batch.
    const accept = await app.inject({
      method: 'PATCH',
      url: `/api/exchanges/${firstId}/status`,
      headers: auth(tokens.alice),
      payload: { status: 'ACCEPTED' },
    });
    assert(accept.statusCode === 200, `Accept should succeed: ${accept.body}`);
    const closed = JSON.parse(accept.body).closedRequests as number;
    assert(closed === 2, `Accepting should close 2 other open requests, closed ${closed}`);
    console.log('  ✓ accepting closed the other 2 open requests');

    // 7. The remaining peer can no longer accept their request.
    const lateAccept = await app.inject({
      method: 'PATCH',
      url: `/api/exchanges/${bobRequestId}/status`,
      headers: auth(tokens.bob),
      payload: { status: 'ACCEPTED' },
    });
    assert(lateAccept.statusCode === 409, `Late accept must be 409, got ${lateAccept.statusCode}: ${lateAccept.body}`);
    console.log('  ✓ late accept from another peer blocked');

    // 8. The batch state is persisted exactly once.
    const sent = JSON.parse(
      (await app.inject({ method: 'GET', url: '/api/exchanges/sent', headers: auth(tokens.sender) })).body
    ).requests as Array<{ status: string; contactEmail?: string }>;
    assert(sent.filter((item) => item.status === 'ACCEPTED').length === 1, 'Exactly one accepted request expected');
    assert(sent.filter((item) => item.status === 'CANCELED').length === 2, 'Exactly two canceled requests expected');
    assert(Boolean(sent.find((item) => item.status === 'ACCEPTED')?.contactEmail), 'Accepted request must expose contact email');
    console.log('  ✓ sender has 1 accepted + 2 canceled, contact unlocked');

    // 9. The pair with an accepted exchange cannot start a new one.
    const restart = await propose('alice', 'sender', peerOffersPython.alice, peerWantsReact.alice);
    assert(restart.statusCode === 409, `Proposal to an active partner must be 409, got ${restart.statusCode}`);
    console.log('  ✓ proposal to an existing exchange partner blocked');

    // 10. Suspending a student closes their open requests and blocks new ones.
    const toDave = await propose('sender', 'dave', senderOffersReact, senderWantsPython);
    assert(toDave.statusCode === 201, `Proposal to dave should succeed: ${toDave.body}`);
    const suspend = await app.inject({
      method: 'PATCH',
      url: `/api/admin/students/${ids.dave}/status`,
      headers: auth(tokens.admin),
      payload: { status: 'suspended' },
    });
    assert(suspend.statusCode === 200, `Suspend should succeed: ${suspend.body}`);
    const daveRequest = await prisma.exchangeRequest.findFirst({
      where: { receiverId: ids.dave, senderId: ids.sender },
      select: { status: true },
    });
    assert(daveRequest?.status === 'CANCELED', `Suspension should cancel open requests, saw ${daveRequest?.status}`);
    const toSuspended = await propose('sender', 'dave', senderOffersReact, senderWantsPython);
    assert(toSuspended.statusCode === 409, `Proposal to a suspended student must be 409, got ${toSuspended.statusCode}`);
    console.log('  ✓ suspension cancels open requests and blocks new proposals');

    // 11. Suspended students disappear from discovery.
    const discover = JSON.parse(
      (await app.inject({ method: 'GET', url: '/api/students/discover?limit=100', headers: auth(tokens.sender) })).body
    ).students as Array<{ id: string }>;
    assert(!discover.some((student) => student.id === ids.dave), 'Suspended student must not appear in discovery');
    console.log('  ✓ suspended student hidden from discovery');

    // 12. Removing a skill that backs an accepted exchange is refused.
    const removeSkill = await app.inject({
      method: 'DELETE',
      url: `/api/profile/skills/offered/${senderOffersReact}`,
      headers: auth(tokens.sender),
    });
    assert(removeSkill.statusCode === 409, `Removing a skill in an accepted exchange must be 409, got ${removeSkill.statusCode}`);
    console.log('  ✓ accepted-exchange skill cannot be deleted');

    // 13. The profile endpoint reports the relationship to the client.
    const profile = JSON.parse(
      (await app.inject({ method: 'GET', url: `/api/students/${ids.alice}`, headers: auth(tokens.sender) })).body
    ).student;
    assert(profile.exchange?.status === 'ACCEPTED', `Profile should report the accepted exchange: ${JSON.stringify(profile.exchange)}`);
    console.log('  ✓ profile reports the existing relationship');

    console.log('\n✅ All exchange rule checks passed.\n');
  } finally {
    await prisma.user.deleteMany({ where: { email: { startsWith: 'phase5.' } } });
    await app.close();
    await prisma.$disconnect();
  }
}

runExchangeRuleTests().catch((error) => {
  console.error('\n❌', error instanceof Error ? error.message : error);
  process.exit(1);
});
