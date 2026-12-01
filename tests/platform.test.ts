import 'dotenv/config';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { eq } from 'drizzle-orm';
import { createAppServer } from '../server';
import { createInitialAcademyPlatform } from '../src/data/academyData';
import {
  autoPickStartingXI,
  createAiClubs,
  emptyAcademyEarnings,
  emptySpendBreakdown,
  generateDoubleRoundRobinFixtures,
  generateStarterAcademy,
  generateStarterSquad,
  generateTransferMarket,
  STAFF_CATALOG,
} from '../src/data/generator';
import { db, isSqlConfigured } from '../src/db/index';
import {
  getRoomStateFromSql,
  getUserRoomsFromSql,
  joinRoomInSql,
  saveNewRoomToSql,
  syncRoomStateToSql,
} from '../src/db/multiplayerRepo';
import { clubActionsLog, clubs as sqlClubs, roomPlayers, rooms, users as sqlUsers } from '../src/db/schema';
import { getOrCreateUser } from '../src/db/users';
import {
  advanceChampionsCupBracket,
  appendAcademyLedger,
  applyCupMatchOutcomeToClubs,
  applyMatchOutcomeToClubs,
  buildRivalrySnapshot,
  calculateAcademyLoanTerms,
  calculateAcademyProspectSaleValue,
  evaluateSeasonEndAndAdvance,
  generateLiveMatchScript,
  getAcademyDirectorStats,
  getClubAcademyNetProfit,
  getStadiumAttendance,
  initializeChampionsCup,
  resolveCupTieWinner,
  simulateMatchInstant,
} from '../src/engine/simulation';
import {
  assertNoUndefinedFields,
  FirestoreValidationError,
  normalizeShortCode,
  prepareFirestorePayload,
} from '../src/lib/firestoreValidation';
import { buildInitialRoomDocuments } from '../src/lib/firestoreSync';
import {
  mergeCupMatchSettlementIntoRoom,
  mergeMatchSettlementIntoRoom,
  mergeSimAiMatchesIntoRoom,
  resolveOrInitLiveDerbySession,
} from '../src/lib/roomSyncHelpers';
import { Club, GameState } from '../src/types/game';
import {
  clubToPublicSummary,
  MatchSettlementRecord,
  MultiplayerRoomDoc,
  publicSummaryToMaskedClub,
  RoomLeagueData,
} from '../src/types/multiplayer';
import { resolveTeamMusicSlot, TEAM_MUSIC_TRACKS } from '../src/utils/teamMusicEngine';

function makeTestClub(slot: 1 | 2 | 3, baseOvr: number, budget = 25): Club {
  const names = {
    1: { name: 'Apex Rovers FC', tag: 'APR', owner: 'Brother 1' },
    2: { name: 'Crimson Kings FC', tag: 'CRK', owner: 'Brother 2' },
    3: { name: 'Rapid FC', tag: 'RPD', owner: 'Brother 3' },
  }[slot];
  const squad = generateStarterSquad(baseOvr);
  return {
    id: `human_${slot}`,
    isHuman: true,
    brotherSlot: slot,
    ownerName: names.owner,
    name: names.name,
    shortCode: names.tag,
    primaryColor: '#10B981',
    secondaryColor: '#0B1117',
    crestId: 'shield',
    stadiumName: `${names.name} Arena`,
    ticketTier: 'STANDARD',
    budget,
    totalEarned: budget,
    totalSpent: 0,
    spendBreakdown: emptySpendBreakdown(),
    expenseLedger: [],
    investorEquityShare: 0,
    investmentsUsedThisSeason: 0,
    freeTrialUsedMatchweek: 0,
    formation: '4-3-3',
    mentality: 'BALANCED',
    startingIds: autoPickStartingXI(squad, '4-3-3'),
    squad,
    academySquad: generateStarterAcademy(1),
    facilities: { stadium: 1, training: 1, academy: 1, medical: 1, fanzone: 1 },
    staff: {},
    sponsors: [],
    leagueStats: { played: 3, won: 2, drawn: 1, lost: 0, gf: 6, ga: 2, points: 7 },
    dynastyPoints: 120,
    maverickPoints: 40,
    trophies: 0,
    ovrTrophies: 0,
    consecutiveCleanSheets: 0,
    derbyWinsThisSeason: 0,
    maverickCountThisSeason: 0,
    cleanSheetsThisSeason: 0,
    totalFacilityUpgrades: 0,
    totalTradesCompleted: 0,
    totalTransfersIn: 0,
  };
}

describe('Pitch Dynasty — Simulation & 3-Brother Season History', () => {
  it('favors higher OVR merit squad across simulated matches', () => {
    const elite = makeTestClub(1, 82);
    const underdog = makeTestClub(2, 56);
    let eliteWins = 0;
    let underdogWins = 0;
    for (let i = 0; i < 120; i++) {
      const res = simulateMatchInstant(
        elite,
        underdog,
        {
          id: `fix_${i}`,
          matchweek: 1,
          homeClubId: elite.id,
          awayClubId: underdog.id,
          played: false,
          homeGoals: 0,
          awayGoals: 0,
          events: [],
          isBrotherDerby: true,
        },
        1
      );
      if (res.homeGoals > res.awayGoals) eliteWins++;
      else if (res.awayGoals > res.homeGoals) underdogWins++;
    }
    assert.ok(
      eliteWins > underdogWins * 2,
      `Expected elite OVR club to dominate (elite=${eliteWins}, underdog=${underdogWins})`
    );
  });

  it('awards League & OVR Merit Trophy and records all 3 brothers in Season History', () => {
    const b1 = makeTestClub(1, 74);
    const b2 = makeTestClub(2, 66);
    const b3 = makeTestClub(3, 68);
    const ai = createAiClubs(1, 60);
    const all = [b1, b2, b3, ...ai];
    const { fixtures, totalMatchweeks } = generateDoubleRoundRobinFixtures(all);

    const state: GameState = {
      screen: 'PLAYING',
      config: { leagueName: '3-Brother Test League', seasonNumber: 1, totalClubs: 4, startingBudget: 25 },
      clubs: all,
      fixtures,
      currentMatchweek: totalMatchweeks,
      totalMatchweeks,
      activeBrotherIndex: 0,
      marketPool: generateTransferMarket(1),
      tradeOffers: [],
      maverickFeed: [],
      seasonHistory: [],
      rivalryHistory: [],
      academyPlatform: createInitialAcademyPlatform(b2.id),
    };

    const snap = buildRivalrySnapshot(all, 1, 1);
    assert.ok(snap && snap.b3Name === 'Rapid FC', 'Rivalry snapshot includes Brother 3 Rapid FC');

    const { summary, nextState } = evaluateSeasonEndAndAdvance(state);
    assert.equal(summary.ovrMeritWinner?.id, b1.id, 'Highest OVR club wins OVR Merit Trophy');
    assert.equal(nextState.config.seasonNumber, 2);
    assert.equal(nextState.seasonHistory.length, 1);
    const firstStandings = nextState.seasonHistory[0].standings ?? [];
    assert.equal(firstStandings.length, 4);
    assert.ok(
      firstStandings.some((s) => s.clubName === 'Rapid FC'),
      'Season history table includes Rapid FC'
    );
  });
});

describe('Public / Private Club Vault Isolation', () => {
  it('strips budgets, wages, OVRs, internal facilities, staff, and academy when masking rival clubs', () => {
    const privateClub = makeTestClub(2, 76, 42.5);
    privateClub.totalSpent = 18.75;
    privateClub.spendBreakdown.salary = 9.5;
    privateClub.facilities.stadium = 4;
    privateClub.facilities.academy = 4;
    privateClub.facilities.training = 5;

    const summary = clubToPublicSummary(privateClub, 'uid_brother_2');
    const masked = publicSummaryToMaskedClub(summary);

    assert.equal(masked.name, 'Crimson Kings FC');
    assert.equal(masked.leagueStats.points, privateClub.leagueStats.points);
    assert.equal(masked.budget, 0);
    assert.equal(masked.totalSpent, 0);
    assert.equal(masked.spendBreakdown.salary, 0);
    assert.equal(masked.facilities.stadium, 4);
    assert.equal(masked.facilities.academy, 1);
    assert.equal(masked.facilities.training, 1);
    assert.equal(masked.academySquad.length, 0);
    assert.ok(masked.squad.every((p) => p.ovr === 0 && p.potential === 0 && p.wage === 0));
  });
});

describe('Express Multi-Tenant & Multiplayer Auth Security', () => {
  let tmpDir: string;
  let baseUrl: string;
  let closeServer: () => Promise<void>;

  before(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pitch-dynasty-test-'));
    const dbFile = path.join(tmpDir, 'store.json');
    const { app } = createAppServer(dbFile);
    await new Promise<void>((resolve) => {
      const server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        closeServer = () =>
          new Promise<void>((res) => server.close(() => res()));
        resolve();
      });
    });
  });

  after(async () => {
    if (closeServer) await closeServer();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('rejects unauthenticated requests on multiplayer & protected endpoints with 401', async () => {
    const r1 = await fetch(`${baseUrl}/api/multiplayer/rooms`);
    assert.equal(r1.status, 401);

    const r2 = await fetch(`${baseUrl}/api/multiplayer/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roomCode: 'TEST99' }),
    });
    assert.equal(r2.status, 401);

    const r3 = await fetch(`${baseUrl}/api/multiplayer/rooms/TEST99/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actionType: 'TAMPER' }),
    });
    assert.equal(r3.status, 401);
  });

  it('enforces 3-brother account login, cross-club privacy, medical RBAC, and AI role gates', async () => {
    // Register Brother 1, Brother 2, and Brother 3 (Rapid FC)
    const reg1 = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'bro1@test.local',
        password: 'password123',
        displayName: 'Brother One',
        claimBrotherSlot: 1,
        role: 'OWNER',
      }),
    });
    assert.equal(reg1.status, 201);
    const d1 = await reg1.json();

    const reg3 = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'bro3@test.local',
        password: 'password123',
        displayName: 'Brother Three',
        claimBrotherSlot: 3,
        role: 'OWNER',
      }),
    });
    assert.equal(reg3.status, 201);
    const d3 = await reg3.json();
    const club1Id = d1.memberships[0].clubId as string;
    const club3Id = d3.memberships[0].clubId as string;
    assert.equal(club1Id, 'human_1');
    assert.equal(club3Id, 'human_3');

    // Brother 1 CAN read own private academy roster
    const ownPriv = await fetch(`${baseUrl}/api/clubs/${club1Id}/academy/players`, {
      headers: { Authorization: `Bearer ${d1.token}` },
    });
    assert.equal(ownPriv.status, 200);

    // Brother 1 CANNOT read Brother 3's private academy roster
    const rivalPriv = await fetch(`${baseUrl}/api/clubs/${club3Id}/academy/players`, {
      headers: { Authorization: `Bearer ${d1.token}` },
    });
    assert.equal(rivalPriv.status, 403);

    // Public live league endpoint masks internal stats while returning public standings
    const pubRes = await fetch(`${baseUrl}/api/league/live`);
    assert.equal(pubRes.status, 200);
    const pubJson = await pubRes.json();
    assert.ok(Array.isArray(pubJson.league?.clubs) && pubJson.league.clubs.length >= 3);
    assert.equal(pubJson.league.clubs[0].budget, undefined);
    assert.equal(pubJson.myClubs.length, 0);

    // Sports Science AI assistant rejects unauthorised role
    const aiDenied = await fetch(`${baseUrl}/api/ai/assistant/SPORTS_SCIENCE`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'Check medical load', role: 'SCOUT' }),
    });
    assert.equal(aiDenied.status, 403);
  });
});

describe('Cloud SQL Multiplayer Room Lifecycle & Cross-Device Isolation', () => {
  const testCode = `TST${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
  const uid1 = `uid_test_1_${Date.now()}`;
  const uid2 = `uid_test_2_${Date.now()}`;
  const uid3 = `uid_test_3_${Date.now()}`;
  const outsiderUid = `uid_outsider_${Date.now()}`;

  after(async () => {
    if (!isSqlConfigured()) return;
    await db.delete(clubActionsLog).where(eq(clubActionsLog.roomCode, testCode));
    await db.delete(sqlClubs).where(eq(sqlClubs.roomCode, testCode));
    await db.delete(roomPlayers).where(eq(roomPlayers.roomCode, testCode));
    await db.delete(rooms).where(eq(rooms.roomCode, testCode));
    await db.delete(sqlUsers).where(eq(sqlUsers.uid, uid1));
    await db.delete(sqlUsers).where(eq(sqlUsers.uid, uid2));
    await db.delete(sqlUsers).where(eq(sqlUsers.uid, uid3));
    if (global._postgresPool) {
      await global._postgresPool.end();
      global._postgresPool = undefined;
    }
  });

  it('creates room, joins Brothers 2 & 3, blocks cross-owner overwrites, and keeps private state isolated on reconnect', async (t) => {
    if (!isSqlConfigured()) {
      t.skip('Cloud SQL environment variables not configured in this shell');
      return;
    }

    await getOrCreateUser({ uid: uid1, email: 'b1@test.dev', displayName: 'Brother 1' });
    await getOrCreateUser({ uid: uid2, email: 'b2@test.dev', displayName: 'Brother 2' });
    await getOrCreateUser({ uid: uid3, email: 'b3@test.dev', displayName: 'Brother 3' });

    const b1 = makeTestClub(1, 64, 31.5);
    const b2 = makeTestClub(2, 64, 25);
    const b3 = makeTestClub(3, 64, 25);
    const ai = createAiClubs(1, 62);
    const allClubs = [b1, b2, b3, ...ai];
    const { fixtures, totalMatchweeks } = generateDoubleRoundRobinFixtures(allClubs);

    const leagueData: RoomLeagueData = {
      config: { leagueName: 'Cloud SQL 3-Bro Test', seasonNumber: 1, totalClubs: 4, startingBudget: 25 },
      publicClubs: allClubs.map((c) => clubToPublicSummary(c, c.id === b1.id ? uid1 : '')),
      aiClubsFull: ai,
      fixtures,
      marketPool: generateTransferMarket(1),
      tradeOffers: [],
      maverickFeed: [],
      seasonHistory: [],
      rivalryHistory: [],
      settledMatches: [],
      claimedSlots: [1],
    };

    const priv1 = {
      club: b1,
      academyPlatform: createInitialAcademyPlatform(b1.id),
      appliedTradeIds: [],
      appliedMatchIds: [],
    };

    // 1. Player A (Brother 1) creates room
    const createRes = await saveNewRoomToSql({
      roomCode: testCode,
      name: 'Cloud SQL 3-Bro Test',
      hostUid: uid1,
      hostDisplayName: 'Brother 1',
      hostPhotoUrl: '',
      hostBrotherSlot: 1,
      hostClubId: b1.id,
      leagueData,
      allInitialClubs: allClubs,
      privatePayloadsByClubId: { [b1.id]: priv1 },
      totalMatchweeks,
    });
    assert.equal(createRes.ok, true);

    // 2. Player B (Brother 2) and Player C (Brother 3 - Rapid FC) join from separate devices
    const b2Custom = makeTestClub(2, 65, 29.0);
    const priv2 = {
      club: b2Custom,
      academyPlatform: createInitialAcademyPlatform(b2Custom.id),
      appliedTradeIds: [],
      appliedMatchIds: [],
    };
    await joinRoomInSql({
      roomCode: testCode,
      userUid: uid2,
      displayName: 'Brother 2',
      photoUrl: '',
      brotherSlot: 2,
      club: b2Custom,
      privatePayload: priv2,
    });

    const b3Custom = makeTestClub(3, 66, 27.25);
    const priv3 = {
      club: b3Custom,
      academyPlatform: createInitialAcademyPlatform(b3Custom.id),
      appliedTradeIds: [],
      appliedMatchIds: [],
    };
    await joinRoomInSql({
      roomCode: testCode,
      userUid: uid3,
      displayName: 'Brother 3',
      photoUrl: '',
      brotherSlot: 3,
      club: b3Custom,
      privatePayload: priv3,
    });

    // 3. Rejects claiming an already taken brother slot
    await assert.rejects(
      () =>
        joinRoomInSql({
          roomCode: testCode,
          userUid: outsiderUid,
          displayName: 'Intruder',
          photoUrl: '',
          brotherSlot: 2,
          club: b2Custom,
          privatePayload: priv2,
        }),
      /already claimed/i
    );

    // 4. Rejects Brother 2 trying to overwrite Brother 1's private club
    await assert.rejects(
      () =>
        syncRoomStateToSql({
          roomCode: testCode,
          actorUid: uid2,
          actionType: 'TAMPER_RIVAL_CLUB',
          myClubId: b1.id,
          myPrivatePayload: priv1,
        }),
      /forbidden/i
    );

    // 5. Brother 1 syncs an update; refresh/reconnect returns exact state with strict private isolation
    const b1Updated = { ...b1, budget: 19.5 };
    await syncRoomStateToSql({
      roomCode: testCode,
      actorUid: uid1,
      actionType: 'UPGRADE_FACILITY',
      status: 'ACTIVE',
      currentMatchweek: 2,
      myClubId: b1.id,
      myPrivatePayload: { ...priv1, club: b1Updated },
    });

    const reconB1 = await getRoomStateFromSql(testCode, uid1);
    const reconB3 = await getRoomStateFromSql(testCode, uid3);
    assert.ok(reconB1 && reconB3);
    assert.equal(reconB1.room.currentMatchweek, 2);
    assert.equal(reconB1.members.length, 3);
    assert.equal(reconB1.myPrivateClub?.club.id, 'human_1');
    assert.equal(reconB1.myPrivateClub?.club.budget, 19.5);
    assert.equal(reconB3.myPrivateClub?.club.id, 'human_3');
    assert.equal(reconB3.myPrivateClub?.club.budget, 27.25);

    const b1Rooms = await getUserRoomsFromSql(uid1);
    assert.ok(b1Rooms.some((r) => r.roomCode === testCode));
  });
});

describe('Firestore Payload Validation & Zero-Undefined Room Initialization', () => {
  it('strips nested undefined keys and array undefined entries while preserving Firestore sentinels', () => {
    class FakeSentinel {
      readonly _methodName = 'serverTimestamp';
    }
    const ts = new FakeSentinel();

    const sanitized = prepareFirestorePayload(
      'rooms/7M8UHP',
      {
        roomCode: '7M8UHP',
        hostUid: 'uid_host_123',
        optionalTop: undefined,
        nested: {
          keep: 'Apex Rovers FC',
          drop: undefined,
          deepArray: [1, undefined, { a: 2, b: undefined }],
        },
        createdAt: ts,
      },
      ['roomCode', 'hostUid']
    );

    assert.equal('optionalTop' in sanitized, false);
    assert.equal('drop' in sanitized.nested, false);
    assert.deepEqual(sanitized.nested.deepArray, [1, { a: 2 }]);
    assert.equal(sanitized.createdAt, ts);
    assert.doesNotThrow(() => assertNoUndefinedFields(sanitized, 'rooms/7M8UHP'));
  });

  it('rejects missing or empty required identity fields without coercing to empty strings', () => {
    assert.throws(
      () =>
        prepareFirestorePayload(
          'rooms/ABC123',
          { roomCode: 'ABC123', hostUid: '' },
          ['roomCode', 'hostUid']
        ),
      (err) =>
        err instanceof FirestoreValidationError &&
        err.collectionPath === 'rooms/ABC123' &&
        err.fieldPath === 'hostUid'
    );

    assert.throws(
      () =>
        prepareFirestorePayload(
          'users/uid_1',
          { uid: 'uid_1', email: undefined },
          ['uid', 'email']
        ),
      (err) =>
        err instanceof FirestoreValidationError &&
        err.collectionPath === 'users/uid_1' &&
        err.fieldPath === 'email'
    );
  });

  it('builds complete room, member, and private club Firestore payloads with zero undefined values anywhere', () => {
    class FakeSentinel {
      readonly _methodName = 'serverTimestamp';
    }
    const ts = new FakeSentinel();

    const built = buildInitialRoomDocuments({
      roomCode: '7M8UHP',
      hostUid: 'xrYlIavUXKf7muxFeF1fq1mEyed2',
      hostPhotoUrl: 'https://lh3.googleusercontent.com/a/demo-avatar',
      config: {
        leagueName: '3-Brother Live Premier League',
        seasonNumber: 1,
        totalClubs: 6,
        startingBudget: 25,
      },
      hostSlot: 1,
      hostClubName: 'Apex Rovers FC',
      hostShortCode: 'APR',
      hostStadiumName: 'Apex Ground',
      hostDisplayName: 'Brother One',
      hostFormation: '4-3-3',
      timestamps: {
        createdAt: ts,
        updatedAt: ts,
        lastSeen: ts,
        joinedAt: ts,
      },
    });

    assert.doesNotThrow(() => assertNoUndefinedFields(built.roomDoc, 'rooms/7M8UHP'));
    assert.doesNotThrow(() =>
      assertNoUndefinedFields(built.memberDoc, 'rooms/7M8UHP/members/xrYlIavUXKf7muxFeF1fq1mEyed2')
    );
    assert.doesNotThrow(() =>
      assertNoUndefinedFields(built.clubPrivateDoc, 'rooms/7M8UHP/clubPrivates/human_1')
    );

    // Ensure AI clubs and market pool players have zero undefined properties
    assert.equal(built.roomDoc.leagueData.marketPool.length, 25);
    assert.ok(
      built.roomDoc.leagueData.marketPool.every(
        (p) => !Object.prototype.hasOwnProperty.call(p, 'isYouthGraduate')
      )
    );
    assert.ok(
      built.roomDoc.leagueData.publicClubs
        .filter((c) => !c.isHuman)
        .every(
          (c) =>
            !Object.prototype.hasOwnProperty.call(c, 'brotherSlot') &&
            !Object.prototype.hasOwnProperty.call(c, 'crestImageUrl')
        )
    );
    assert.equal(normalizeShortCode('A', 'APR'), 'APR');
    assert.equal(normalizeShortCode('rpd', 'RPD'), 'RPD');
  });
});

describe('Matchweek Sync, Shared Brother Derby & 3-Team Music', () => {
  function makeActiveRoom(totalClubs: 4 | 6 | 8 = 4): {
    room: MultiplayerRoomDoc;
    b1: Club;
    b2: Club;
    b3: Club;
  } {
    const b1 = makeTestClub(1, 70, 25);
    const b2 = makeTestClub(2, 68, 25);
    const b3 = makeTestClub(3, 66, 25);
    b1.leagueStats = { played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0 };
    b2.leagueStats = { played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0 };
    b3.leagueStats = { played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0 };
    const ai = createAiClubs(Math.max(1, totalClubs - 3), 62);
    const allClubs = [b1, b2, b3, ...ai];
    const { fixtures, totalMatchweeks } = generateDoubleRoundRobinFixtures(allClubs);
    const room: MultiplayerRoomDoc = {
      roomCode: 'SYNC99',
      name: '3-Brother Sync Room',
      hostUid: 'uid_b1',
      status: 'ACTIVE',
      version: 1,
      currentMatchweek: 1,
      totalMatchweeks,
      memberUids: ['uid_b1', 'uid_b2', 'uid_b3'],
      leagueData: {
        config: {
          leagueName: '3-Brother Sync Room',
          seasonNumber: 1,
          totalClubs,
          startingBudget: 25,
        },
        publicClubs: allClubs.map((c) =>
          clubToPublicSummary(c, c.brotherSlot ? `uid_b${c.brotherSlot}` : '')
        ),
        aiClubsFull: ai,
        fixtures,
        marketPool: generateTransferMarket(1),
        tradeOffers: [],
        maverickFeed: [],
        seasonHistory: [],
        rivalryHistory: [],
        settledMatches: [],
        claimedSlots: [1, 2, 3],
      },
      createdAt: null,
      updatedAt: null,
    };
    return { room, b1, b2, b3 };
  }

  it('prevents matchweek/played desync across concurrent brother settlements and rejects duplicate fixture replay', () => {
    const { room, b1, b2 } = makeActiveRoom(4);
    const mw1Fixtures = room.leagueData.fixtures.filter((f) => f.matchweek === 1);
    assert.equal(mw1Fixtures.length, 2);

    const fixA = mw1Fixtures[0];
    const fixB = mw1Fixtures[1];

    const settlementA: MatchSettlementRecord = {
      fixtureId: fixA.id,
      season: 1,
      matchweek: 1,
      homeClubId: fixA.homeClubId,
      awayClubId: fixA.awayClubId,
      homeGoals: 2,
      awayGoals: 1,
      events: [],
      mavericks: [],
      goalScorerIds: [],
      assistIds: [],
    };

    const res1 = mergeMatchSettlementIntoRoom(room, settlementA);
    assert.equal(res1.currentMatchweek, 1, 'MW waits until all fixtures in MW 1 are played');
    assert.equal(res1.leagueData.fixtures.find((f) => f.id === fixA.id)?.played, true);
    assert.equal(res1.leagueData.fixtures.find((f) => f.id === fixB.id)?.played, false);

    // Duplicate submission of fixA must be completely ignored (prevents reaching 16 games)
    const roomAfterA: MultiplayerRoomDoc = {
      ...room,
      currentMatchweek: res1.currentMatchweek,
      leagueData: res1.leagueData,
    };
    const dupRes = mergeMatchSettlementIntoRoom(roomAfterA, settlementA);
    assert.equal(dupRes.currentMatchweek, 1);
    assert.equal(
      dupRes.leagueData.settledMatches?.filter((m) => m.fixtureId === fixA.id).length,
      1
    );

    // Second brother finishes fixB -> advances cleanly to MW 2 with both matches preserved
    const settlementB: MatchSettlementRecord = {
      fixtureId: fixB.id,
      season: 1,
      matchweek: 1,
      homeClubId: fixB.homeClubId,
      awayClubId: fixB.awayClubId,
      homeGoals: 1,
      awayGoals: 1,
      events: [],
      mavericks: [],
      goalScorerIds: [],
      assistIds: [],
    };
    const res2 = mergeMatchSettlementIntoRoom(roomAfterA, settlementB);
    assert.equal(res2.currentMatchweek, 2);
    assert.equal(res2.leagueData.fixtures.filter((f) => f.matchweek === 1 && f.played).length, 2);
    assert.ok(
      res2.leagueData.publicClubs.every((pc) => pc.leagueStats.played === 1),
      'Every club in 4-team MW 1 must have played === 1'
    );
  });

  it('mergeSimAiMatchesIntoRoom never simulates or overwrites claimed human brother matches', () => {
    const { room } = makeActiveRoom(6); // 3 humans + 3 AI -> MW1 can include AI vs AI
    const mw1 = room.leagueData.fixtures.filter((f) => f.matchweek === 1);
    const simRes = mergeSimAiMatchesIntoRoom(room);
    for (const fix of mw1) {
      const updated = simRes.leagueData.fixtures.find((f) => f.id === fix.id)!;
      const involvesHuman =
        fix.homeClubId.startsWith('human_') || fix.awayClubId.startsWith('human_');
      if (involvesHuman) {
        assert.equal(updated.played, false, 'Claimed human match must remain unplayed');
      } else {
        assert.equal(updated.played, true, 'AI-vs-AI match auto-simulates cleanly');
      }
    }
  });

  it('produces identical shared Brother Derby match session for both brothers regardless of join order', () => {
    const { room, b1, b2 } = makeActiveRoom(4);
    const derbyFix = room.leagueData.fixtures.find(
      (f) =>
        (f.homeClubId === b1.id && f.awayClubId === b2.id) ||
        (f.homeClubId === b2.id && f.awayClubId === b1.id)
    )!;
    assert.ok(derbyFix);

    // Brother 1 opens first
    const initB1 = resolveOrInitLiveDerbySession(room, {
      roomCode: 'SYNC99',
      fixtureId: derbyFix.id,
      myClub: b1,
      nowMs: 1700000000000,
    });
    assert.ok(initB1.session && initB1.nextLeagueData);

    // Brother 2 opens from another device against updated room
    const updatedRoom: MultiplayerRoomDoc = {
      ...room,
      leagueData: initB1.nextLeagueData!,
    };
    const joinB2 = resolveOrInitLiveDerbySession(updatedRoom, {
      roomCode: 'SYNC99',
      fixtureId: derbyFix.id,
      myClub: b2,
      nowMs: 1700000010000,
    });
    assert.ok(joinB2.session);
    assert.equal(joinB2.nextLeagueData, undefined, 'Second brother reads existing locked session');
    assert.deepEqual(joinB2.session, initB1.session);

    // Direct deterministic generator produces identical result for identical seedKey
    const altRun = generateLiveMatchScript({
      seedKey: 'SYNC99::S1::MW1::fix_det',
      home: b1,
      away: b2,
      fixture: derbyFix,
      season: 1,
      startedAtMs: 1700000000000,
    });
    const altRun2 = generateLiveMatchScript({
      seedKey: 'SYNC99::S1::MW1::fix_det',
      home: b1,
      away: b2,
      fixture: derbyFix,
      season: 1,
      startedAtMs: 1700000000000,
    });
    const stripMavIds = (s: typeof altRun) => ({
      ...s,
      mavericks: s.mavericks.map(({ id: _id, ...rest }) => rest),
    });
    assert.deepEqual(stripMavIds(altRun), stripMavIds(altRun2));
  });

  it('preserves settledMatches on season rollover so rival brothers reconcile final match before season_end_N', () => {
    const { room, b1 } = makeActiveRoom(4);
    const lastMw = room.totalMatchweeks;
    const preRolloverRoom: MultiplayerRoomDoc = {
      ...room,
      currentMatchweek: lastMw,
      leagueData: {
        ...room.leagueData,
        fixtures: room.leagueData.fixtures.map((f, idx, arr) =>
          f.matchweek < lastMw || idx < arr.length - 1
            ? { ...f, played: true, homeGoals: 1, awayGoals: 0 }
            : f
        ),
      },
    };
    const finalFix = preRolloverRoom.leagueData.fixtures.find(
      (f) => f.matchweek === lastMw && !f.played
    )!;
    const res = mergeMatchSettlementIntoRoom(
      preRolloverRoom,
      {
        fixtureId: finalFix.id,
        season: 1,
        matchweek: lastMw,
        homeClubId: finalFix.homeClubId,
        awayClubId: finalFix.awayClubId,
        homeGoals: 3,
        awayGoals: 1,
        events: [],
        mavericks: [],
        goalScorerIds: [],
        assistIds: [],
      },
      b1
    );
    assert.equal(res.seasonAdvanced, true);
    assert.equal(res.leagueData.config.seasonNumber, 2);
    assert.ok(
      res.leagueData.settledMatches?.some((m) => m.fixtureId === finalFix.id),
      'Final match settlement must remain in settledMatches across season rollover'
    );
  });

  it('maps the 3 teams cleanly to 3 distinct background music tracks', () => {
    assert.equal(resolveTeamMusicSlot('human_1', 1), 1);
    assert.equal(resolveTeamMusicSlot('human_2', 2), 2);
    assert.equal(resolveTeamMusicSlot('human_3', 3), 3);
    const titles = new Set([
      TEAM_MUSIC_TRACKS[1].title,
      TEAM_MUSIC_TRACKS[2].title,
      TEAM_MUSIC_TRACKS[3].title,
    ]);
    assert.equal(titles.size, 3);
  });
});

describe('Academy Director, Revenue Ledger, Stadium Turnout & Champions Cup', () => {
  it('tracks Academy Director hiring, prospect sales, youth loans + return growth, biweekly grants, and net profit', () => {
    const director = STAFF_CATALOG.find((s) => s.role === 'ACADEMY_DIRECTOR' && s.level >= 3)!;
    assert.ok(director, 'Academy Director catalog must exist');

    let club = makeTestClub(1, 68, 30);
    club.academyEarnings = emptyAcademyEarnings();
    club.academyLedger = [];
    club.loanedAcademyPlayers = [];
    club.staff = { ...club.staff, ACADEMY_DIRECTOR: director };
    club = appendAcademyLedger(club, 'DIRECTOR_HIRE', -director.hireCost, `Hired ${director.name}`, 1, 1);

    const dirStats = getAcademyDirectorStats(club);
    assert.equal(dirStats.level, director.level);
    assert.ok(dirStats.grantPerCycle > 0.5);

    const prospect = club.academySquad![0];
    const salePrice = calculateAcademyProspectSaleValue(prospect, club);
    assert.ok(salePrice > 0.5);
    club = appendAcademyLedger(club, 'SALE', salePrice, `Sold ${prospect.name}`, 1, 1);

    const loanProspect = club.academySquad![1];
    const loanTerms = calculateAcademyLoanTerms(loanProspect, club, 1, 1);
    assert.ok(loanTerms.loanFee >= 0.35);
    assert.equal(loanTerms.returnMatchweek, 3);
    club = {
      ...club,
      academySquad: club.academySquad!.filter((p) => p.id !== loanProspect.id && p.id !== prospect.id),
      loanedAcademyPlayers: [{ id: 'loan_1', player: loanProspect, ...loanTerms }],
    };
    club = appendAcademyLedger(club, 'LOAN', loanTerms.loanFee, `Loaned ${loanProspect.name}`, 1, 1);

    // Run MW 2 (triggers biweekly Youth Grant) and MW 3 (triggers loan return with OVR boost)
    const opp = makeTestClub(2, 65, 25);
    const [afterMw2] = applyMatchOutcomeToClubs(
      [club, opp],
      {
        id: 'fix_mw2',
        matchweek: 2,
        homeClubId: club.id,
        awayClubId: opp.id,
        played: false,
        homeGoals: 0,
        awayGoals: 0,
        events: [],
        isBrotherDerby: true,
      },
      2,
      1,
      [],
      [],
      [],
      [],
      1
    );
    assert.ok((afterMw2.academyEarnings?.grants ?? 0) > 0, 'Even matchweek triggers Youth Development Grant');

    const [afterMw3] = applyMatchOutcomeToClubs(
      [afterMw2, opp],
      {
        id: 'fix_mw3',
        matchweek: 3,
        homeClubId: club.id,
        awayClubId: opp.id,
        played: false,
        homeGoals: 0,
        awayGoals: 0,
        events: [],
        isBrotherDerby: true,
      },
      1,
      0,
      [],
      [],
      [],
      [],
      1
    );
    assert.equal(afterMw3.loanedAcademyPlayers?.length ?? 0, 0, 'Loaned prospect returns at returnMatchweek');
    const returned = afterMw3.academySquad!.find((p) => p.id === loanProspect.id);
    assert.ok(returned, 'Returned youth prospect re-enters academySquad');
    assert.ok(returned!.ovr >= loanProspect.ovr, 'Returned youth prospect grows in OVR');

    const summary = getClubAcademyNetProfit(afterMw3);
    assert.equal(summary.sales, salePrice);
    assert.equal(summary.loans, loanTerms.loanFee);
    assert.ok(summary.grants > 0);
    assert.equal(summary.netProfit, Number((summary.totalRevenue - summary.totalCosts).toFixed(2)));
  });

  it('scales stadium capacity, turnout, and home advantage with facility upgrades and derbies', () => {
    const lv1Club = makeTestClub(1, 66);
    const lv4Club = {
      ...makeTestClub(1, 66),
      facilities: { stadium: 4, training: 1, academy: 1, medical: 1, fanzone: 4 },
      ticketTier: 'BUDGET' as const,
    };
    const std1 = getStadiumAttendance(lv1Club, false);
    const derby4 = getStadiumAttendance(lv4Club, true);
    assert.ok(derby4.capacity > std1.capacity * 4);
    assert.ok(derby4.attendance > std1.attendance);
    assert.ok(derby4.homeEdgeBonus > std1.homeEdgeBonus);
  });

  it('completes Champions League Cup Semifinals -> Final without altering League W/D/L and maintains Firestore zero-undefined invariants', () => {
    const b1 = makeTestClub(1, 72, 25);
    const b2 = makeTestClub(2, 70, 25);
    const b3 = makeTestClub(3, 68, 25);
    const ai = createAiClubs(1, 64)[0];
    const allClubs = [b1, b2, b3, ai];
    const { fixtures, totalMatchweeks } = generateDoubleRoundRobinFixtures(allClubs);
    const cup = initializeChampionsCup(allClubs, 1);

    assert.equal(cup.ties.length, 3);
    assert.equal(cup.round, 'SEMIFINAL');
    const sf1 = cup.ties[0];
    const sf2 = cup.ties[1];
    assert.ok(sf1.homeClubId && sf1.awayClubId);
    assert.ok(sf2.homeClubId && sf2.awayClubId);

    const prePlayedB1 = b1.leagueStats.played;

    // Test penalty resolution on draw
    const drawRes = resolveCupTieWinner(sf1.homeClubId!, sf1.awayClubId!, 2, 2, 'TEST::SF1');
    assert.ok(drawRes.winnerClubId === sf1.homeClubId || drawRes.winnerClubId === sf1.awayClubId);
    assert.ok(drawRes.homePenalties !== undefined && drawRes.awayPenalties !== undefined);

    const clubsAfterSf1 = applyCupMatchOutcomeToClubs(
      allClubs,
      sf1,
      2,
      2,
      drawRes.winnerClubId,
      [],
      [],
      1,
      cup.prizeAmount
    );
    assert.equal(
      clubsAfterSf1.find((c) => c.id === b1.id)!.leagueStats.played,
      prePlayedB1,
      'Champions Cup ties must not increment league games played'
    );

    const cupAfterSf1 = advanceChampionsCupBracket(
      cup,
      sf1.id,
      {
        homeGoals: 2,
        awayGoals: 2,
        homePenalties: drawRes.homePenalties,
        awayPenalties: drawRes.awayPenalties,
        winnerClubId: drawRes.winnerClubId,
        events: [],
      },
      clubsAfterSf1
    );
    const cupAfterSf2 = advanceChampionsCupBracket(
      cupAfterSf1,
      sf2.id,
      {
        homeGoals: 3,
        awayGoals: 1,
        winnerClubId: sf2.homeClubId!,
        events: [],
      },
      clubsAfterSf1
    );

    assert.equal(cupAfterSf2.round, 'FINAL');
    const finalTie = cupAfterSf2.ties.find((t) => t.round === 'FINAL')!;
    assert.equal(finalTie.homeClubId, drawRes.winnerClubId);
    assert.equal(finalTie.awayClubId, sf2.homeClubId);

    const room: MultiplayerRoomDoc = {
      roomCode: 'CUP888',
      name: 'Cup Room',
      hostUid: 'uid_b1',
      status: 'ACTIVE',
      version: 1,
      currentMatchweek: 1,
      totalMatchweeks,
      memberUids: ['uid_b1', 'uid_b2', 'uid_b3'],
      leagueData: {
        config: { leagueName: 'Cup Room', seasonNumber: 1, totalClubs: 4, startingBudget: 25 },
        publicClubs: clubsAfterSf1.map((c) =>
          clubToPublicSummary(c, c.brotherSlot ? `uid_b${c.brotherSlot}` : '')
        ),
        aiClubsFull: [ai],
        fixtures,
        marketPool: generateTransferMarket(1),
        tradeOffers: [],
        maverickFeed: [],
        seasonHistory: [],
        rivalryHistory: [],
        settledMatches: [],
        claimedSlots: [1, 2, 3],
        championsCup: cupAfterSf2,
      },
      createdAt: null,
      updatedAt: null,
    };

    const winnerClub = clubsAfterSf1.find((c) => c.id === finalTie.homeClubId)!;
    const clubsAfterFinal = applyCupMatchOutcomeToClubs(
      clubsAfterSf1,
      finalTie,
      2,
      0,
      winnerClub.id,
      [],
      [],
      1,
      cup.prizeAmount
    );
    const updWinner = clubsAfterFinal.find((c) => c.id === winnerClub.id)!;
    assert.equal(updWinner.cupTrophies, 1, 'Champions Cup Final winner earns cupTrophies += 1');

    const cupRes = mergeCupMatchSettlementIntoRoom(
      room,
      {
        fixtureId: finalTie.id,
        season: 1,
        matchweek: 1,
        homeClubId: finalTie.homeClubId!,
        awayClubId: finalTie.awayClubId!,
        homeGoals: 2,
        awayGoals: 0,
        events: [],
        mavericks: [],
        goalScorerIds: [],
        assistIds: [],
        isCupMatch: true,
        winnerClubId: winnerClub.id,
      },
      updWinner
    );
    assert.equal(cupRes.leagueData.championsCup?.round, 'COMPLETED');
    assert.equal(cupRes.leagueData.championsCup?.championClubId, winnerClub.id);
    assert.doesNotThrow(() =>
      assertNoUndefinedFields(cupRes.leagueData, 'rooms/CUP888/leagueData')
    );
  });
});



