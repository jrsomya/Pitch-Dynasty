import { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { createInitialAcademyPlatform } from '../data/academyData';
import {
  autoPickStartingXI,
  CLUB_COLORS,
  CREST_IMAGE_PRESETS,
  createAiClubs,
  emptyAcademyEarnings,
  emptySpendBreakdown,
  generateDoubleRoundRobinFixtures,
  generateStarterAcademy,
  generateStarterSquad,
  generateTransferMarket,
} from '../data/generator';
import { buildRivalrySnapshot, initializeChampionsCup } from '../engine/simulation';
import { Club, FormationId, LeagueConfig } from '../types/game';
import {
  ClubPrivateDoc,
  ClubPrivateStatePayload,
  clubToPublicSummary,
  LiveMatchSession,
  MatchSettlementRecord,
  MultiplayerRoomDoc,
  RoomLeagueData,
  RoomMemberDoc,
} from '../types/multiplayer';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  clampString,
  FirestoreValidationError,
  normalizeShortCode,
  prepareFirestorePayload,
} from './firestoreValidation';
import { resolveOrInitLiveDerbySession } from './roomSyncHelpers';

const DEFAULT_SLOT_PRESETS = {
  1: {
    clubName: 'Apex Rovers FC',
    shortCode: 'APR',
    stadiumName: 'Apex Ground',
    primary: CLUB_COLORS[0].primary,
    secondary: CLUB_COLORS[0].secondary,
    crestId: 'shield' as const,
    crestImg: CREST_IMAGE_PRESETS.APEX_ROVERS,
    formation: '4-3-3' as FormationId,
  },
  2: {
    clubName: 'Crimson Kings FC',
    shortCode: 'CRK',
    stadiumName: 'Crimson Kings Park',
    primary: CLUB_COLORS[1].primary,
    secondary: CLUB_COLORS[1].secondary,
    crestId: 'crown' as const,
    crestImg: CREST_IMAGE_PRESETS.CRIMSON_KINGS,
    formation: '4-4-2' as FormationId,
  },
  3: {
    clubName: 'Rapid FC',
    shortCode: 'RPD',
    stadiumName: 'Rapid Crown Arena',
    primary: CLUB_COLORS[3].primary,
    secondary: '#111827',
    crestId: 'crown' as const,
    crestImg: CREST_IMAGE_PRESETS.RAPID_FC,
    formation: '4-2-3-1' as FormationId,
  },
} as const;

const inFlightProfileUpserts = new Map<string, Promise<void>>();

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function assertAuthenticatedUser(
  user: User | null | undefined,
  collectionContext: string
): asserts user is User {
  if (!user) {
    throw new FirestoreValidationError(collectionContext, 'auth.currentUser', 'must be signed in');
  }
  if (typeof user.uid !== 'string' || user.uid.trim().length === 0) {
    throw new FirestoreValidationError(collectionContext, 'uid', 'missing authenticated user ID');
  }
  if (typeof user.email !== 'string' || user.email.trim().length < 3) {
    throw new FirestoreValidationError(collectionContext, 'email', 'missing verified account email');
  }
  if (!user.emailVerified) {
    throw new FirestoreValidationError(
      collectionContext,
      'emailVerified',
      'account email must be verified before syncing rooms'
    );
  }
}

export function makeDefaultSlotClub(params: {
  slot: 1 | 2 | 3;
  ownerName: string;
  clubName?: string;
  shortCode?: string;
  stadiumName?: string;
  primaryColor?: string;
  secondaryColor?: string;
  crestImageUrl?: string;
  formation?: FormationId;
  startingBudget: number;
}): Club {
  const p = DEFAULT_SLOT_PRESETS[params.slot];
  const squad = generateStarterSquad(62);
  const formation = params.formation || p.formation;
  const cleanOwner = clampString(params.ownerName || `Brother ${params.slot}`, 64) || `Brother ${params.slot}`;
  const cleanClubName = clampString(params.clubName || p.clubName, 40) || p.clubName;
  const cleanShortCode = normalizeShortCode(params.shortCode, p.shortCode);
  const cleanStadium = clampString(params.stadiumName || p.stadiumName, 40) || p.stadiumName;
  const crestImageUrl = params.crestImageUrl ?? p.crestImg;

  return {
    id: `human_${params.slot}`,
    isHuman: true,
    brotherSlot: params.slot,
    ownerName: cleanOwner,
    name: cleanClubName,
    shortCode: cleanShortCode,
    primaryColor: params.primaryColor || p.primary,
    secondaryColor: params.secondaryColor || p.secondary,
    crestId: p.crestId,
    ...(crestImageUrl ? { crestImageUrl } : {}),
    stadiumName: cleanStadium,
    ticketTier: 'STANDARD',
    budget: params.startingBudget,
    totalEarned: params.startingBudget,
    totalSpent: 0,
    spendBreakdown: emptySpendBreakdown(),
    expenseLedger: [],
    investorEquityShare: 0,
    investmentsUsedThisSeason: 0,
    freeTrialUsedMatchweek: 0,
    formation,
    mentality: 'BALANCED',
    startingIds: autoPickStartingXI(squad, formation),
    squad,
    academySquad: generateStarterAcademy(1),
    loanedAcademyPlayers: [],
    academyEarnings: emptyAcademyEarnings(),
    academyLedger: [],
    facilities: { stadium: 1, training: 1, academy: 1, medical: 1, fanzone: 1 },
    staff: {},
    sponsors: [],
    leagueStats: { played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0 },
    dynastyPoints: 0,
    maverickPoints: 0,
    trophies: 0,
    ovrTrophies: 0,
    cupTrophies: 0,
    consecutiveCleanSheets: 0,
    derbyWinsThisSeason: 0,
    maverickCountThisSeason: 0,
    cleanSheetsThisSeason: 0,
    totalFacilityUpgrades: 0,
    totalTradesCompleted: 0,
    totalTransfersIn: 0,
  };
}

async function postSqlSync(path: string, user: User, body: unknown) {
  try {
    const idToken = await user.getIdToken();
    await fetch(path, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(body),
    });
  } catch (err) {
    console.warn('Background SQL sync warning:', err);
  }
}

export async function upsertUserProfile(user: User, activeRoomCode?: string): Promise<void> {
  assertAuthenticatedUser(user, `users/${user?.uid ?? 'unknown'}`);

  const uid = user.uid.trim();
  const email = clampString(user.email!, 200);
  const cleanRoomCode = activeRoomCode
    ? clampString(activeRoomCode.trim().toUpperCase(), 12)
    : undefined;
  const dedupeKey = `${uid}::${cleanRoomCode ?? ''}`;

  const existingPromise = inFlightProfileUpserts.get(dedupeKey);
  if (existingPromise) {
    return existingPromise;
  }

  const task = (async () => {
    const path = `users/${uid}`;
    const ref = doc(db, 'users', uid);

    try {
      const displayName =
        clampString(user.displayName || email.split('@')[0] || 'Manager', 64) || 'Manager';
      const photoUrl = user.photoURL ? clampString(user.photoURL, 512) : undefined;

      await runTransaction(db, async (tx) => {
        const existingSnap = await tx.get(ref);
        if (!existingSnap.exists()) {
          const createPayload = prepareFirestorePayload(
            path,
            {
              uid,
              email,
              displayName,
              ...(photoUrl ? { photoUrl } : {}),
              ...(cleanRoomCode ? { activeRoomCode: cleanRoomCode } : {}),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            ['uid', 'email', 'displayName']
          );
          tx.set(ref, createPayload);
        } else {
          const prev = existingSnap.data() as Record<string, unknown>;
          const prevDisplay =
            typeof prev.displayName === 'string' && prev.displayName.trim().length > 0
              ? clampString(prev.displayName, 64)
              : 'Manager';
          const nextDisplay = user.displayName ? clampString(user.displayName, 64) : prevDisplay;
          const nextPhoto = photoUrl ?? (typeof prev.photoUrl === 'string' ? clampString(prev.photoUrl, 512) : undefined);

          const hasImmutableIdentity =
            prev.uid === uid && prev.email === email && prev.createdAt !== undefined;

          const updatePayload = prepareFirestorePayload(
            path,
            {
              ...(hasImmutableIdentity
                ? {}
                : {
                    uid,
                    email: typeof prev.email === 'string' && prev.email.length >= 3 ? prev.email : email,
                    ...(prev.createdAt === undefined ? { createdAt: serverTimestamp() } : {}),
                  }),
              displayName: nextDisplay || 'Manager',
              ...(nextPhoto ? { photoUrl: nextPhoto } : {}),
              ...(cleanRoomCode ? { activeRoomCode: cleanRoomCode } : {}),
              updatedAt: serverTimestamp(),
            },
            hasImmutableIdentity ? ['displayName'] : ['uid', 'email', 'displayName']
          );
          tx.update(ref, updatePayload);
        }
      });

      void postSqlSync('/api/multiplayer/profile', user, {
        displayName,
        photoUrl: photoUrl ?? '',
      });
    } catch (error) {
      if (error instanceof FirestoreValidationError) {
        throw error;
      }
      handleFirestoreError(error, OperationType.WRITE, path);
    } finally {
      inFlightProfileUpserts.delete(dedupeKey);
    }
  })();

  inFlightProfileUpserts.set(dedupeKey, task);
  return task;
}

export function buildInitialRoomDocuments(params: {
  roomCode: string;
  hostUid: string;
  hostPhotoUrl?: string;
  config: LeagueConfig;
  hostSlot: 1 | 2 | 3;
  hostClubName: string;
  hostShortCode: string;
  hostStadiumName: string;
  hostDisplayName: string;
  hostFormation: FormationId;
  timestamps: {
    createdAt: unknown;
    updatedAt: unknown;
    lastSeen: unknown;
    joinedAt: unknown;
  };
}) {
  const cleanRoomCode = params.roomCode.trim().toUpperCase();
  const cleanHostUid = params.hostUid.trim();
  const cleanLeagueName = clampString(params.config.leagueName || 'Brothers Premier League', 64) || 'Brothers Premier League';
  const cleanConfig: LeagueConfig = {
    ...params.config,
    leagueName: cleanLeagueName,
  };
  const cleanDisplayName = clampString(params.hostDisplayName || `Brother ${params.hostSlot}`, 64) || `Brother ${params.hostSlot}`;
  const cleanPhotoUrl = params.hostPhotoUrl ? clampString(params.hostPhotoUrl, 512) : undefined;

  const slot1 = makeDefaultSlotClub({
    slot: 1,
    ownerName: params.hostSlot === 1 ? cleanDisplayName : 'Brother 1 (Open Seat)',
    clubName: params.hostSlot === 1 ? params.hostClubName : undefined,
    shortCode: params.hostSlot === 1 ? params.hostShortCode : undefined,
    stadiumName: params.hostSlot === 1 ? params.hostStadiumName : undefined,
    formation: params.hostSlot === 1 ? params.hostFormation : undefined,
    startingBudget: cleanConfig.startingBudget,
  });
  const slot2 = makeDefaultSlotClub({
    slot: 2,
    ownerName: params.hostSlot === 2 ? cleanDisplayName : 'Brother 2 (Open Seat)',
    clubName: params.hostSlot === 2 ? params.hostClubName : undefined,
    shortCode: params.hostSlot === 2 ? params.hostShortCode : undefined,
    stadiumName: params.hostSlot === 2 ? params.hostStadiumName : undefined,
    formation: params.hostSlot === 2 ? params.hostFormation : undefined,
    startingBudget: cleanConfig.startingBudget,
  });
  const slot3 = makeDefaultSlotClub({
    slot: 3,
    ownerName: params.hostSlot === 3 ? cleanDisplayName : 'Brother 3 (Open Seat)',
    clubName: params.hostSlot === 3 ? params.hostClubName : undefined,
    shortCode: params.hostSlot === 3 ? params.hostShortCode : undefined,
    stadiumName: params.hostSlot === 3 ? params.hostStadiumName : undefined,
    formation: params.hostSlot === 3 ? params.hostFormation : undefined,
    startingBudget: cleanConfig.startingBudget,
  });

  const humanClubs = [slot1, slot2, slot3];
  const aiCount = Math.max(1, cleanConfig.totalClubs - 3);
  const aiClubs = createAiClubs(aiCount, 63);
  const allClubs = [...humanClubs, ...aiClubs];
  const { fixtures, totalMatchweeks } = generateDoubleRoundRobinFixtures(allClubs);
  const initialSnap = buildRivalrySnapshot(allClubs, cleanConfig.seasonNumber, 1, 'S1 Start');

  const hostClub = humanClubs.find((c) => c.brotherSlot === params.hostSlot)!;

  const rawLeagueData: RoomLeagueData = {
    config: cleanConfig,
    publicClubs: allClubs.map((c) => clubToPublicSummary(c, c.id === hostClub.id ? cleanHostUid : '')),
    aiClubsFull: aiClubs,
    fixtures,
    marketPool: generateTransferMarket(1),
    tradeOffers: [],
    maverickFeed: [],
    seasonHistory: [],
    rivalryHistory: initialSnap ? [initialSnap] : [],
    settledMatches: [],
    claimedSlots: [params.hostSlot],
    championsCup: initializeChampionsCup(allClubs, cleanConfig.seasonNumber),
  };

  const rawPrivatePayload: ClubPrivateStatePayload = {
    club: hostClub,
    academyPlatform: createInitialAcademyPlatform(hostClub.id),
    appliedTradeIds: [],
    appliedMatchIds: [],
  };

  const roomDoc = prepareFirestorePayload(
    `rooms/${cleanRoomCode}`,
    {
      roomCode: cleanRoomCode,
      name: cleanLeagueName,
      hostUid: cleanHostUid,
      status: 'LOBBY' as const,
      version: 1,
      currentMatchweek: 1,
      totalMatchweeks,
      memberUids: [cleanHostUid],
      leagueData: rawLeagueData,
      createdAt: params.timestamps.createdAt,
      updatedAt: params.timestamps.updatedAt,
    },
    ['roomCode', 'name', 'hostUid', 'status']
  );

  const memberDoc = prepareFirestorePayload(
    `rooms/${cleanRoomCode}/members/${cleanHostUid}`,
    {
      uid: cleanHostUid,
      displayName: cleanDisplayName,
      ...(cleanPhotoUrl ? { photoUrl: cleanPhotoUrl } : {}),
      brotherSlot: params.hostSlot,
      clubId: hostClub.id,
      clubName: hostClub.name,
      shortCode: hostClub.shortCode,
      online: true,
      lastSeen: params.timestamps.lastSeen,
      joinedAt: params.timestamps.joinedAt,
    },
    ['uid', 'displayName', 'clubId', 'clubName', 'shortCode']
  );

  const clubPrivateDoc = prepareFirestorePayload(
    `rooms/${cleanRoomCode}/clubPrivates/${hostClub.id}`,
    {
      roomCode: cleanRoomCode,
      clubId: hostClub.id,
      ownerUid: cleanHostUid,
      version: 1,
      privateClub: rawPrivatePayload,
      updatedAt: params.timestamps.updatedAt,
    },
    ['roomCode', 'clubId', 'ownerUid']
  );

  return {
    roomDoc,
    memberDoc,
    clubPrivateDoc,
    leagueData: roomDoc.leagueData,
    privatePayload: clubPrivateDoc.privateClub,
    allClubs,
    hostClub,
    totalMatchweeks,
  };
}

export async function createMultiplayerRoom(params: {
  user: User;
  config: LeagueConfig;
  hostSlot: 1 | 2 | 3;
  hostClubName: string;
  hostShortCode: string;
  hostStadiumName: string;
  hostDisplayName: string;
  hostFormation: FormationId;
}): Promise<{ roomCode: string; clubId: string }> {
  const { user } = params;
  assertAuthenticatedUser(user, 'rooms');

  const roomCode = generateRoomCode();
  const built = buildInitialRoomDocuments({
    roomCode,
    hostUid: user.uid,
    hostPhotoUrl: user.photoURL ?? undefined,
    config: params.config,
    hostSlot: params.hostSlot,
    hostClubName: params.hostClubName,
    hostShortCode: params.hostShortCode,
    hostStadiumName: params.hostStadiumName,
    hostDisplayName: params.hostDisplayName,
    hostFormation: params.hostFormation,
    timestamps: {
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastSeen: serverTimestamp(),
      joinedAt: serverTimestamp(),
    },
  });

  const batch = writeBatch(db);
  const roomRef = doc(db, 'rooms', roomCode);
  const memberRef = doc(db, 'rooms', roomCode, 'members', user.uid.trim());
  const privRef = doc(db, 'rooms', roomCode, 'clubPrivates', built.hostClub.id);

  batch.set(roomRef, built.roomDoc);
  batch.set(memberRef, built.memberDoc);
  batch.set(privRef, built.clubPrivateDoc);

  try {
    await batch.commit();
  } catch (error) {
    if (error instanceof FirestoreValidationError) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `rooms/${roomCode}`);
  }

  // Update user's activeRoomCode cleanly in its own guarded transaction
  await upsertUserProfile(user, roomCode);

  void postSqlSync('/api/multiplayer/rooms', user, {
    roomCode,
    name: built.roomDoc.name,
    hostBrotherSlot: params.hostSlot,
    hostClubId: built.hostClub.id,
    leagueData: built.leagueData,
    allInitialClubs: built.allClubs,
    privatePayloadsByClubId: { [built.hostClub.id]: built.privatePayload },
    totalMatchweeks: built.totalMatchweeks,
  });

  return { roomCode, clubId: built.hostClub.id };
}

export async function fetchRoomForJoinOrReconnect(roomCode: string): Promise<MultiplayerRoomDoc | null> {
  const cleanCode = roomCode.trim().toUpperCase();
  if (!/^[A-Z0-9]{4,12}$/.test(cleanCode)) {
    return null;
  }
  const path = `rooms/${cleanCode}`;
  try {
    const snap = await getDoc(doc(db, 'rooms', cleanCode));
    if (!snap.exists()) return null;
    return snap.data() as MultiplayerRoomDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function listMyMultiplayerRooms(uid: string): Promise<MultiplayerRoomDoc[]> {
  if (typeof uid !== 'string' || uid.trim().length === 0) {
    throw new FirestoreValidationError('rooms', 'memberUids', 'authenticated uid is required');
  }
  try {
    const q = query(collection(db, 'rooms'), where('memberUids', 'array-contains', uid.trim()));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as MultiplayerRoomDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'rooms');
  }
}

export async function joinMultiplayerRoom(params: {
  user: User;
  roomCode: string;
  slot: 1 | 2 | 3;
  displayName: string;
  clubName: string;
  shortCode: string;
  stadiumName: string;
  formation: FormationId;
}): Promise<{ roomCode: string; clubId: string }> {
  const cleanCode = params.roomCode.trim().toUpperCase();
  assertAuthenticatedUser(params.user, `rooms/${cleanCode}`);
  if (!/^[A-Z0-9]{4,12}$/.test(cleanCode)) {
    throw new FirestoreValidationError('rooms', 'roomCode', 'room code must be 4-12 uppercase characters');
  }

  const uid = params.user.uid.trim();
  const roomRef = doc(db, 'rooms', cleanCode);
  let joinedClub!: Club;
  let joinedPrivatePayload: ClubPrivateStatePayload | undefined;
  let updatedLeagueData!: RoomLeagueData;

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) {
        throw new Error(`Room ${cleanCode} not found.`);
      }
      const room = snap.data() as MultiplayerRoomDoc;
      if (room.memberUids.includes(uid)) {
        // Reconnecting member
        const existingSummary = room.leagueData.publicClubs.find((c) => c.ownerUid === uid);
        if (!existingSummary) {
          throw new Error('Could not find your club seat in this room.');
        }
        joinedClub = makeDefaultSlotClub({
          slot: (existingSummary.brotherSlot as 1 | 2 | 3) || params.slot,
          ownerName: existingSummary.ownerName,
          clubName: existingSummary.name,
          shortCode: existingSummary.shortCode,
          stadiumName: existingSummary.stadiumName,
          formation: existingSummary.formation,
          startingBudget: room.leagueData.config.startingBudget,
        });
        updatedLeagueData = room.leagueData;
        return;
      }

      if (room.status !== 'LOBBY') {
        throw new Error('This room has already kicked off and is closed to new joins.');
      }
      if (room.memberUids.length >= 3) {
        throw new Error('This room already has all 3 brother clubs filled.');
      }
      const claimed = room.leagueData.claimedSlots || [];
      if (claimed.includes(params.slot)) {
        throw new Error(`Brother ${params.slot} seat is already taken. Choose another open seat.`);
      }

      const cleanDisplayName = clampString(params.displayName || `Brother ${params.slot}`, 64) || `Brother ${params.slot}`;
      const cleanPhotoUrl = params.user.photoURL ? clampString(params.user.photoURL, 512) : undefined;

      joinedClub = makeDefaultSlotClub({
        slot: params.slot,
        ownerName: cleanDisplayName,
        clubName: params.clubName,
        shortCode: params.shortCode,
        stadiumName: params.stadiumName,
        formation: params.formation,
        startingBudget: room.leagueData.config.startingBudget,
      });

      const nextPublicClubs = room.leagueData.publicClubs.map((pc) =>
        pc.id === joinedClub.id ? clubToPublicSummary(joinedClub, uid) : pc
      );

      updatedLeagueData = prepareFirestorePayload(
        `rooms/${cleanCode}.leagueData`,
        {
          ...room.leagueData,
          publicClubs: nextPublicClubs,
          claimedSlots: [...claimed, params.slot],
        }
      );

      joinedPrivatePayload = prepareFirestorePayload(
        `rooms/${cleanCode}/clubPrivates/${joinedClub.id}.privateClub`,
        {
          club: joinedClub,
          academyPlatform: createInitialAcademyPlatform(joinedClub.id),
          appliedTradeIds: [],
          appliedMatchIds: [],
        }
      );

      const roomPatch = prepareFirestorePayload(`rooms/${cleanCode}`, {
        memberUids: [...room.memberUids, uid],
        leagueData: updatedLeagueData,
        version: room.version + 1,
        updatedAt: serverTimestamp(),
      });

      const memberPayload = prepareFirestorePayload(
        `rooms/${cleanCode}/members/${uid}`,
        {
          uid,
          displayName: cleanDisplayName,
          ...(cleanPhotoUrl ? { photoUrl: cleanPhotoUrl } : {}),
          brotherSlot: params.slot,
          clubId: joinedClub.id,
          clubName: joinedClub.name,
          shortCode: joinedClub.shortCode,
          online: true,
          lastSeen: serverTimestamp(),
          joinedAt: serverTimestamp(),
        },
        ['uid', 'displayName', 'clubId', 'clubName', 'shortCode']
      );

      const privateDocPayload = prepareFirestorePayload(
        `rooms/${cleanCode}/clubPrivates/${joinedClub.id}`,
        {
          roomCode: cleanCode,
          clubId: joinedClub.id,
          ownerUid: uid,
          version: 1,
          privateClub: joinedPrivatePayload,
          updatedAt: serverTimestamp(),
        },
        ['roomCode', 'clubId', 'ownerUid']
      );

      tx.update(roomRef, roomPatch);
      tx.set(doc(db, 'rooms', cleanCode, 'members', uid), memberPayload);
      tx.set(doc(db, 'rooms', cleanCode, 'clubPrivates', joinedClub.id), privateDocPayload);
    });
  } catch (error) {
    if (error instanceof FirestoreValidationError) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${cleanCode}`);
  }

  await upsertUserProfile(params.user, cleanCode);

  if (joinedPrivatePayload) {
    void postSqlSync(`/api/multiplayer/rooms/${cleanCode}/join`, params.user, {
      brotherSlot: params.slot,
      club: joinedClub,
      privatePayload: joinedPrivatePayload,
      leagueData: updatedLeagueData,
    });
  }

  return { roomCode: cleanCode, clubId: joinedClub.id };
}

export async function startMultiplayerRoom(roomCode: string, user: User): Promise<void> {
  const cleanCode = roomCode.trim().toUpperCase();
  assertAuthenticatedUser(user, `rooms/${cleanCode}`);
  const roomRef = doc(db, 'rooms', cleanCode);
  let latestLeagueData: RoomLeagueData | undefined;
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) throw new Error('Room not found');
      const room = snap.data() as MultiplayerRoomDoc;
      if (room.hostUid !== user.uid) throw new Error('Only the room host can start the league.');
      if (room.status !== 'LOBBY') return;
      latestLeagueData = prepareFirestorePayload(`rooms/${cleanCode}.leagueData`, room.leagueData);
      const startPatch = prepareFirestorePayload(`rooms/${cleanCode}`, {
        status: 'ACTIVE' as const,
        leagueData: latestLeagueData,
        version: room.version + 1,
        updatedAt: serverTimestamp(),
      });
      tx.update(roomRef, startPatch);
    });
  } catch (error) {
    if (error instanceof FirestoreValidationError) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${cleanCode}`);
  }

  void postSqlSync(`/api/multiplayer/rooms/${cleanCode}/sync`, user, {
    actionType: 'START_LEAGUE',
    status: 'ACTIVE',
    leagueData: latestLeagueData,
  });
}

export async function updateMyPresence(
  roomCode: string,
  user: User,
  online: boolean
): Promise<void> {
  const cleanCode = roomCode.trim().toUpperCase();
  if (!user?.uid || !user.emailVerified || !/^[A-Z0-9]{4,12}$/.test(cleanCode)) {
    return;
  }
  const memberRef = doc(db, 'rooms', cleanCode, 'members', user.uid.trim());
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(memberRef);
      if (!snap.exists()) return;
      const patch = prepareFirestorePayload(`rooms/${cleanCode}/members/${user.uid}`, {
        online: Boolean(online),
        lastSeen: serverTimestamp(),
      });
      tx.update(memberRef, patch);
    });
  } catch {
    // Presence ping failures are non-fatal
  }
}

export async function ensureLiveBrotherDerbySession(params: {
  roomCode: string;
  user: User;
  fixtureId: string;
  myClub: Club;
}): Promise<{
  session?: LiveMatchSession;
  alreadySettled?: MatchSettlementRecord;
}> {
  const cleanCode = params.roomCode.trim().toUpperCase();
  assertAuthenticatedUser(params.user, `rooms/${cleanCode}`);
  const roomRef = doc(db, 'rooms', cleanCode);
  let out: { session?: LiveMatchSession; alreadySettled?: MatchSettlementRecord } = {};

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(roomRef);
      if (!snap.exists()) throw new Error('Room does not exist.');
      const curr = snap.data() as MultiplayerRoomDoc;
      const res = resolveOrInitLiveDerbySession(curr, {
        roomCode: cleanCode,
        fixtureId: params.fixtureId,
        myClub: params.myClub,
      });
      if (res.alreadySettled) {
        out = { alreadySettled: res.alreadySettled };
        return;
      }
      if (res.nextLeagueData) {
        const patch = prepareFirestorePayload(`rooms/${cleanCode}`, {
          leagueData: res.nextLeagueData,
          version: curr.version + 1,
          updatedAt: serverTimestamp(),
        });
        tx.update(roomRef, patch);
      }
      if (res.session) {
        out = { session: res.session };
      }
    });
  } catch (error) {
    if (error instanceof FirestoreValidationError) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `rooms/${cleanCode}`);
  }

  return out;
}

export async function commitMultiplayerAction(params: {
  roomCode: string;
  user: User;
  actionType: string;
  myPrivatePayload?: ClubPrivateStatePayload;
  roomUpdater?: (current: MultiplayerRoomDoc) => {
    currentMatchweek?: number;
    totalMatchweeks?: number;
    leagueData: RoomLeagueData;
    seasonAdvanced?: boolean;
    nextMyClubAfterSeason?: Club;
  };
}): Promise<{
  seasonAdvanced?: boolean;
  nextMyClubAfterSeason?: Club;
}> {
  const cleanCode = params.roomCode.trim().toUpperCase();
  assertAuthenticatedUser(params.user, `rooms/${cleanCode}`);
  const uid = params.user.uid.trim();
  const roomRef = doc(db, 'rooms', cleanCode);
  const clubId = params.myPrivatePayload?.club.id;

  let syncedLeagueData: RoomLeagueData | undefined;
  let syncedMatchweek: number | undefined;
  let syncedTotalMatchweeks: number | undefined;
  let seasonAdvanced = false;
  let nextMyClubAfterSeason: Club | undefined;

  let effectivePrivatePayload = params.myPrivatePayload
    ? prepareFirestorePayload(
        `rooms/${cleanCode}/clubPrivates/${clubId ?? 'unknown'}.privateClub`,
        params.myPrivatePayload
      )
    : undefined;

  try {
    if (params.roomUpdater) {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(roomRef);
        if (!snap.exists()) throw new Error('Room does not exist.');
        const current = snap.data() as MultiplayerRoomDoc;
        const patch = params.roomUpdater!(current);
        syncedLeagueData = patch.leagueData;
        syncedMatchweek = patch.currentMatchweek ?? current.currentMatchweek;
        syncedTotalMatchweeks = patch.totalMatchweeks ?? current.totalMatchweeks;
        seasonAdvanced = Boolean(patch.seasonAdvanced);
        nextMyClubAfterSeason = patch.nextMyClubAfterSeason;

        // If season ended inside the transaction, keep this club's private vault synced with Season N+1
        if (seasonAdvanced && nextMyClubAfterSeason && effectivePrivatePayload) {
          const finishedSeason = current.leagueData.config.seasonNumber;
          const marker = `season_end_${finishedSeason}`;
          const prevIds = effectivePrivatePayload.appliedMatchIds || [];
          effectivePrivatePayload = prepareFirestorePayload(
            `rooms/${cleanCode}/clubPrivates/${clubId ?? 'unknown'}.privateClub`,
            {
              ...effectivePrivatePayload,
              club: nextMyClubAfterSeason,
              appliedMatchIds: prevIds.includes(marker) ? prevIds : [...prevIds, marker],
            }
          );
        }

        // Refresh my club's public summary inside leagueData.publicClubs unless season reset already updated all clubs
        if (effectivePrivatePayload) {
          const mySummary = clubToPublicSummary(effectivePrivatePayload.club, uid);
          syncedLeagueData = {
            ...syncedLeagueData,
            publicClubs: syncedLeagueData.publicClubs.map((pc) =>
              pc.id === mySummary.id ? mySummary : pc
            ),
          };
        }

        const sanitizedRoomPatch = prepareFirestorePayload(`rooms/${cleanCode}`, {
          currentMatchweek: syncedMatchweek,
          totalMatchweeks: syncedTotalMatchweeks,
          leagueData: syncedLeagueData,
          version: current.version + 1,
          updatedAt: serverTimestamp(),
        });

        tx.update(roomRef, sanitizedRoomPatch);
      });
    } else if (effectivePrivatePayload) {
      const mySummary = clubToPublicSummary(effectivePrivatePayload.club, uid);
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(roomRef);
        if (!snap.exists()) return;
        const current = snap.data() as MultiplayerRoomDoc;
        syncedLeagueData = {
          ...current.leagueData,
          publicClubs: current.leagueData.publicClubs.map((pc) =>
            pc.id === mySummary.id ? mySummary : pc
          ),
        };
        const sanitizedRoomPatch = prepareFirestorePayload(`rooms/${cleanCode}`, {
          leagueData: syncedLeagueData,
          version: current.version + 1,
          updatedAt: serverTimestamp(),
        });
        tx.update(roomRef, sanitizedRoomPatch);
      });
    }

    if (effectivePrivatePayload && clubId) {
      const privRef = doc(db, 'rooms', cleanCode, 'clubPrivates', clubId);
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(privRef);
        const curVersion = snap.exists() ? ((snap.data() as ClubPrivateDoc).version || 1) : 0;
        if (snap.exists()) {
          const privUpdate = prepareFirestorePayload(
            `rooms/${cleanCode}/clubPrivates/${clubId}`,
            {
              privateClub: effectivePrivatePayload,
              version: curVersion + 1,
              updatedAt: serverTimestamp(),
            }
          );
          tx.update(privRef, privUpdate);
        } else {
          const privCreate = prepareFirestorePayload(
            `rooms/${cleanCode}/clubPrivates/${clubId}`,
            {
              roomCode: cleanCode,
              clubId,
              ownerUid: uid,
              version: 1,
              privateClub: effectivePrivatePayload,
              updatedAt: serverTimestamp(),
            },
            ['roomCode', 'clubId', 'ownerUid']
          );
          tx.set(privRef, privCreate);
        }
      });
    }
  } catch (error) {
    if (error instanceof FirestoreValidationError) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `rooms/${cleanCode}`);
  }

  void postSqlSync(`/api/multiplayer/rooms/${cleanCode}/sync`, params.user, {
    actionType: params.actionType,
    currentMatchweek: syncedMatchweek,
    totalMatchweeks: syncedTotalMatchweeks,
    leagueData: syncedLeagueData,
    myClubId: clubId,
    myPrivatePayload: effectivePrivatePayload,
    myPublicSummary: effectivePrivatePayload
      ? clubToPublicSummary(effectivePrivatePayload.club, uid)
      : undefined,
  });

  return { seasonAdvanced, nextMyClubAfterSeason };
}

export function subscribeToRoom(
  roomCode: string,
  onData: (room: MultiplayerRoomDoc | null) => void,
  onError?: (error: unknown) => void
) {
  const cleanCode = roomCode.trim().toUpperCase();
  const path = `rooms/${cleanCode}`;
  return onSnapshot(
    doc(db, 'rooms', cleanCode),
    (snap) => {
      onData(snap.exists() ? (snap.data() as MultiplayerRoomDoc) : null);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError) {
          onError(wrapped);
        } else {
          throw wrapped;
        }
      }
    }
  );
}

export function subscribeToMyPrivateClub(
  roomCode: string,
  clubId: string,
  onData: (priv: ClubPrivateDoc | null) => void,
  onError?: (error: unknown) => void
) {
  const cleanCode = roomCode.trim().toUpperCase();
  const path = `rooms/${cleanCode}/clubPrivates/${clubId}`;
  return onSnapshot(
    doc(db, 'rooms', cleanCode, 'clubPrivates', clubId),
    (snap) => {
      onData(snap.exists() ? (snap.data() as ClubPrivateDoc) : null);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError) {
          onError(wrapped);
        } else {
          throw wrapped;
        }
      }
    }
  );
}

export function subscribeToRoomMember(
  roomCode: string,
  memberUid: string,
  onData: (member: RoomMemberDoc | null) => void,
  onError?: (error: unknown) => void
) {
  const cleanCode = roomCode.trim().toUpperCase();
  const path = `rooms/${cleanCode}/members/${memberUid}`;
  return onSnapshot(
    doc(db, 'rooms', cleanCode, 'members', memberUid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as RoomMemberDoc) : null);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError) {
          onError(wrapped);
        } else {
          throw wrapped;
        }
      }
    }
  );
}
