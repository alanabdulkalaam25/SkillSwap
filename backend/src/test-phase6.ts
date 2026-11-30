import bcrypt from 'bcryptjs';
import { buildApp } from './server';
import { prisma } from './db';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const PREFIX = 'phase6.';
const SKILLS = {
  react: 'Phase6 React',
  python: 'Phase6 Python',
  guitar: 'Phase6 Guitar',
  rust: 'Phase6 Rust',
} as const;

const FIXTURES = [
  { key: 'me', name: 'Phase Six Me', email: `${PREFIX}me@gec.ac.in`, rollNumber: 'P6ME0001' },
  { key: 'b', name: 'Phase Six B', email: `${PREFIX}b@gec.ac.in`, rollNumber: 'P6B00001' },
  { key: 'c', name: 'Phase Six C', email: `${PREFIX}c@gec.ac.in`, rollNumber: 'P6C00001' },
  { key: 'd', name: 'Phase Six D', email: `${PREFIX}d@gec.ac.in`, rollNumber: 'P6D00001' },
  { key: 'e', name: 'Phase Six E', email: `${PREFIX}e@gec.ac.in`, rollNumber: 'P6E00001' },
  { key: 'f', name: 'Phase Six F', email: `${PREFIX}f@gec.ac.in`, rollNumber: 'P6F00001' },
  { key: 'g', name: 'Phase Six G', email: `${PREFIX}g@gec.ac.in`, rollNumber: 'P6G00001' },
] as const;

type Key = (typeof FIXTURES)[number]['key'];

interface DiscoverPayload {
  total: number;
  stats: { totalFound: number; mutualMatches: number };
  focus: {
    openSkills: Array<{ skillId: string; name: string }>;
    coveredSkills: Array<{ skillId: string; name: string }>;
    matchedPartners: number;
    offeredSkillCount: number;
  };
  students: Array<{
    id: string;
    name: string;
    match: {
      score: number;
      isMutual: boolean;
      theyCanTeachYou: Array<{ skillName: string }>;
      youCanTeachThem: Array<{ skillName: string }>;
    };
  }>;
}

async function runDiscoverRelevanceTests() {
  const databaseUrl = process.env.DATABASE_URL ?? '';
  if (!/localhost|127\.0\.0\.1/.test(databaseUrl)) {
    throw new Error(`Refusing to run: DATABASE_URL is not local (${databaseUrl.replace(/:[^:@]+@/, ':***@')})`);
  }

  console.log('🧪 Discover relevance verification (settled matches + open goals)\n');
  const app = await buildApp();
  await app.ready();

  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const tokens = {} as Record<Key, string>;
  const ids = {} as Record<Key, string>;
  const skillIds: Record<string, string> = {};

  const cleanup = async () => {
    await prisma.user.deleteMany({ where: { email: { startsWith: PREFIX } } });
    await prisma.skill.deleteMany({ where: { name: { in: Object.values(SKILLS) } } });
  };

  try {
    await cleanup();

    for (const [key, name] of Object.entries(SKILLS)) {
      const skill = await prisma.skill.create({ data: { name, category: 'Phase Six' }, select: { id: true } });
      skillIds[key] = skill.id;
    }

    const password = await bcrypt.hash('Password123!', 10);
    for (const fixture of FIXTURES) {
      const user = await prisma.user.create({
        data: {
          name: fixture.name,
          email: fixture.email,
          password,
          department: 'Information Technology',
          semester: 6,
          rollNumber: fixture.rollNumber,
          role: 'STUDENT',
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

    // Me: teaches React, wants Python and Guitar.
    const myReact = await addSkill('me', 'offered', skillIds.react);
    const myPython = await addSkill('me', 'wanted', skillIds.python);
    const myGuitar = await addSkill('me', 'wanted', skillIds.guitar);

    // B teaches Python and wants React -> becomes my partner for Python.
    await addSkill('b', 'offered', skillIds.python);
    await addSkill('b', 'wanted', skillIds.react);

    // C also teaches Python only: redundant once Python is settled.
    await addSkill('c', 'offered', skillIds.python);
    await addSkill('c', 'wanted', skillIds.react);

    // D teaches Guitar (still open) and wants React (I teach it): the one real match.
    await addSkill('d', 'offered', skillIds.guitar);
    await addSkill('d', 'wanted', skillIds.react);

    // E teaches Guitar but wants Python, which I cannot teach: not a swap.
    await addSkill('e', 'offered', skillIds.guitar);
    await addSkill('e', 'wanted', skillIds.python);

    // F teaches Guitar and wants React, but already learns React from G.
    const fGuitar = await addSkill('f', 'offered', skillIds.guitar);
    const fReact = await addSkill('f', 'wanted', skillIds.react);

    // G teaches React (which I no longer need) and wants Guitar.
    await addSkill('g', 'offered', skillIds.react);
    const gGuitar = await addSkill('g', 'wanted', skillIds.guitar);

    const propose = (from: Key, to: Key, offeredSkillId: string | null, wantedSkillId: string) =>
      app.inject({
        method: 'POST',
        url: '/api/exchanges',
        headers: auth(tokens[from]),
        payload: { receiverId: ids[to], offeredSkillId, wantedSkillId, message: 'Phase six check' },
      });

    const accept = (as: Key, requestId: string) =>
      app.inject({
        method: 'PATCH',
        url: `/api/exchanges/${requestId}/status`,
        headers: auth(tokens[as]),
        payload: { status: 'ACCEPTED' },
      });

    // Settle Python: B accepts my proposal.
    const toB = await propose('me', 'b', myReact, myPython);
    assert(toB.statusCode === 201, `Proposal to B should succeed: ${toB.body}`);
    const acceptedB = await accept('b', JSON.parse(toB.body).request.id as string);
    assert(acceptedB.statusCode === 200, `B should accept: ${acceptedB.body}`);
    console.log('  ✓ settled Python with B');

    // F already learns React from G, so F has nothing to gain from me.
    const toG = await propose('f', 'g', fGuitar, fReact);
    assert(toG.statusCode === 201, `F -> G should succeed: ${toG.body}`);
    const acceptedG = await accept('g', JSON.parse(toG.body).request.id as string);
    assert(acceptedG.statusCode === 200, `G should accept: ${acceptedG.body}`);
    console.log('  ✓ F already learns React from G');

    const discover = async () => {
      const response = await app.inject({
        method: 'GET',
        url: '/api/students/discover?limit=100',
        headers: auth(tokens.me),
      });
      assert(response.statusCode === 200, `Discover failed: ${response.body}`);
      return JSON.parse(response.body) as DiscoverPayload;
    };

    // 1. A swap only needs one skill each way, so D (Guitar for React) is the
    //    only two-way match. E and F still teach Guitar — an open goal — so they
    //    stay listed as one-way introductions instead of being hidden. C only
    //    teaches the settled skill, G teaches nothing I still want, and B is
    //    already my partner.
    const first = await discover();
    const byName = new Map(first.students.map((student) => [student.name, student]));
    assert(first.students[0]?.name === 'Phase Six D', 'The mutual swap should rank first');
    assert(byName.get('Phase Six D')?.match.isMutual === true, 'D should be a mutual match');
    assert(byName.has('Phase Six E'), 'E should be listed as a one-way peer who teaches Guitar');
    assert(byName.get('Phase Six E')?.match.isMutual === false, 'E should not be mutual');
    assert(byName.has('Phase Six F'), 'F should be listed as a one-way peer who teaches Guitar');
    assert(!byName.has('Phase Six C'), 'C only teaches the settled skill and should be hidden');
    assert(!byName.has('Phase Six G'), 'G teaches nothing I still want');
    assert(!byName.has('Phase Six B'), 'B is already my partner');
    console.log('  ✓ mutual swaps rank first, one-way peers stay visible');

    // 2. The payload explains what is open and what is settled.
    assert(first.focus.openSkills.length === 1, `Expected 1 open skill, got ${first.focus.openSkills.length}`);
    assert(first.focus.openSkills[0].name === SKILLS.guitar, `Open skill should be Guitar, got ${first.focus.openSkills[0].name}`);
    assert(first.focus.coveredSkills.length === 1, `Expected 1 covered skill, got ${first.focus.coveredSkills.length}`);
    assert(first.focus.coveredSkills[0].name === SKILLS.python, `Covered skill should be Python, got ${first.focus.coveredSkills[0].name}`);
    assert(first.focus.matchedPartners === 1, `Expected 1 matched partner, got ${first.focus.matchedPartners}`);
    console.log('  ✓ open/covered skills and hidden partners reported');

    // 3. The score breakdown only mentions what is still open.
    const dCard = first.students[0];
    assert(dCard.match.isMutual, 'D should be a mutual match');
    assert(
      dCard.match.theyCanTeachYou.every((skill) => skill.skillName === SKILLS.guitar),
      `D should only be credited for Guitar, got ${dCard.match.theyCanTeachYou.map((s) => s.skillName).join(', ')}`
    );
    assert(
      dCard.match.youCanTeachThem.every((skill) => skill.skillName === SKILLS.react),
      `D should only want React, got ${dCard.match.youCanTeachThem.map((s) => s.skillName).join(', ')}`
    );
    console.log('  ✓ match breakdown ignores the settled skill');

    // 4. A second open goal does not change who qualifies.
    await addSkill('me', 'wanted', skillIds.rust);
    const second = await discover();
    assert(second.focus.openSkills.length === 2, `Expected 2 open skills, got ${second.focus.openSkills.length}`);
    const secondMutuals = second.students.filter((student) => student.match.isMutual);
    assert(
      secondMutuals.length === 1 && secondMutuals[0].name === 'Phase Six D',
      `D should still be the only mutual match, got: ${secondMutuals.map((s) => s.name).join(', ') || '(none)'}`
    );
    console.log('  ✓ an extra unmet goal keeps existing matches');

    // 5. Once Guitar is settled too, nobody teaches the remaining goal (Rust),
    //    so no one-way lesson can be requested and the list is empty.
    const toD = await propose('me', 'd', myReact, myGuitar);
    assert(toD.statusCode === 201, `Proposal to D should succeed: ${toD.body}`);
    const acceptedD = await accept('d', JSON.parse(toD.body).request.id as string);
    assert(acceptedD.statusCode === 200, `D should accept my proposal: ${acceptedD.body}`);

    const third = await discover();
    assert(third.focus.openSkills.length === 1, `Only Rust should remain open, got ${third.focus.openSkills.length}`);
    assert(third.focus.openSkills[0].name === SKILLS.rust, `Open skill should be Rust, got ${third.focus.openSkills[0].name}`);
    assert(third.focus.matchedPartners === 2, `Expected 2 matched partners, got ${third.focus.matchedPartners}`);
    assert(third.students.length === 0, `No peers teach the remaining open goal, got: ${third.students.length}`);
    console.log('  ✓ no unusable fallback peers appear when nobody teaches an open goal');

    // 6. G still teaches React and wants Guitar; I have React and no Guitar
    //    left to trade, so G is correctly absent from my list.
    assert(!third.students.some((student) => student.id === ids.g), 'G should not be discoverable for me');

    // 7. Direct profile links still work for a settled partner (only the list hides them).
    const partnerProfile = await app.inject({
      method: 'GET',
      url: `/api/students/${ids.b}`,
      headers: auth(tokens.me),
    });
    assert(partnerProfile.statusCode === 200, `Settled partner profile should stay reachable: ${partnerProfile.body}`);
    assert(JSON.parse(partnerProfile.body).student.exchange?.status === 'ACCEPTED', 'Profile should report the accepted exchange');
    console.log('  ✓ settled partner stays reachable by direct link');

    // 8. A one-way lesson reserves one campus credit from the learner. Declines
    //    refund it; accepting transfers it to the student providing the lesson.
    const creditsFor = async (key: Key) =>
      (await prisma.user.findUnique({ where: { id: ids[key] }, select: { credits: true } }))?.credits ?? -1;

    const oneWay = await propose('me', 'e', null, myGuitar);
    assert(oneWay.statusCode === 201, `One-way lesson should be requestable: ${oneWay.body}`);
    const oneWayRequest = JSON.parse(oneWay.body).request;
    assert(oneWayRequest.creditAmount === 1, `Expected one credit charged, got ${oneWayRequest.creditAmount}`);
    assert(oneWayRequest.offeredSkill === null, 'A one-way lesson must not include an irrelevant offered skill');
    assert(await creditsFor('me') === 0, 'Sender should have one credit reserved');
    const declined = await app.inject({
      method: 'PATCH',
      url: `/api/exchanges/${oneWayRequest.id}/status`,
      headers: auth(tokens.e),
      payload: { status: 'REJECTED' },
    });
    assert(declined.statusCode === 200, `E should decline: ${declined.body}`);
    assert(await creditsFor('me') === 1, 'Declining should refund the sender');
    assert(await creditsFor('e') === 1, 'Declining should not pay the recipient');
    console.log('  ✓ one-way lesson credit is reserved and refunded on decline');

    const acceptedOneWay = await propose('me', 'e', null, myGuitar);
    assert(acceptedOneWay.statusCode === 201, `Second one-way lesson should be requestable: ${acceptedOneWay.body}`);
    const acceptedOneWayId = JSON.parse(acceptedOneWay.body).request.id as string;

    // G has another pending paid lesson request to E. Accepting the request
    // between me and E closes G's request, and must return G's reserved credit.
    const gReact = await prisma.offeredSkill.findFirst({
      where: { userId: ids.g, skillId: skillIds.react },
      select: { id: true },
    });
    assert(gReact, 'G should offer React');
    const gToE = await propose('g', 'e', gReact.id, gGuitar);
    assert(gToE.statusCode === 201, `G should be able to request a paid lesson: ${gToE.body}`);
    assert(await creditsFor('g') === 0, 'G should have one credit reserved while pending');

    const lessonAccepted = await app.inject({
      method: 'PATCH',
      url: `/api/exchanges/${acceptedOneWayId}/status`,
      headers: auth(tokens.e),
      payload: { status: 'ACCEPTED' },
    });
    assert(lessonAccepted.statusCode === 200, `E should accept the lesson: ${lessonAccepted.body}`);
    assert(await creditsFor('me') === 0, 'Accepted one-way lesson should consume the sender credit');
    assert(await creditsFor('e') === 2, 'Accepted one-way lesson should pay one credit to the teacher');
    assert(await creditsFor('g') === 1, 'Auto-closing G\'s other request should refund its reserved credit');
    const earnedSummary = await app.inject({
      method: 'GET',
      url: '/api/exchanges/credits',
      headers: auth(tokens.e),
    });
    assert(earnedSummary.statusCode === 200, `E's credit summary should load: ${earnedSummary.body}`);
    const earnedPayload = JSON.parse(earnedSummary.body);
    assert(earnedPayload.credits === 2, `E should have 2 available credits, got ${earnedPayload.credits}`);
    assert(earnedPayload.earnedCredits === 1, `E should have earned 1 credit, got ${earnedPayload.earnedCredits}`);
    assert(earnedPayload.lessonsTaught === 1, `E should have 1 accepted lesson, got ${earnedPayload.lessonsTaught}`);
    console.log('  ✓ accepted one-way lesson pays the teacher and refunds auto-closed proposals');

    console.log('\n✅ All discover relevance checks passed.\n');
  } finally {
    await cleanup();
    await app.close();
    await prisma.$disconnect();
  }
}

runDiscoverRelevanceTests().catch((error) => {
  console.error('\n❌', error instanceof Error ? error.message : error);
  process.exit(1);
});
