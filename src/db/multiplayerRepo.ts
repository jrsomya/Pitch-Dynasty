import { and, desc, eq } from 'drizzle-orm';
import type { Club } from '../types/game.ts';
import {
  type ClubPrivateStatePayload,
  clubToPublicSummary,
  type PublicClubSummary,
  type RoomLeagueData,
} from '../types/multiplayer.ts';
import { db, isSqlConfigured } from './index.ts';
import { clubActionsLog, clubs, roomPlayers, rooms } from './schema.ts';

export async function saveNewRoomToSql(params: {
  roomCode: string;
  name: string;
  hostUid: string;
  hostDisplayName: string;
  hostPhotoUrl: string;
  hostBrotherSlot: 1 | 2 | 3;
  hostClubId: string;
  leagueData: RoomLeagueData;
  allInitialClubs: Club[];
  privatePayloadsByClubId: Record<string, ClubPrivateStatePayload>;
  totalMatchweeks: number;
}) {
  if (!isSqlConfigured()) return { skipped: true };

  try {
    await db.transaction(async (tx) => {
      await tx
        .insert(rooms)
        .values({
          roomCode: params.roomCode,
          name: params.name,
          hostUid: params.hostUid,
          status: 'LOBBY',
          version: 1,
          currentMatchweek: 1,
          totalMatchweeks: params.totalMatchweeks,
          leagueConfigJson: params.leagueData.config,
          fixturesJson: params.leagueData.fixtures,
          marketPoolJson: params.leagueData.marketPool,
          tradeOffersJson: params.leagueData.tradeOffers,
          maverickFeedJson: params.leagueData.maverickFeed,
          seasonHistoryJson: params.leagueData.seasonHistory,
          rivalryHistoryJson: params.leagueData.rivalryHistory,
          lastSeasonSummaryJson: params.leagueData.lastSeasonSummary ?? null,
        })
        .onConflictDoNothing();

      await tx
        .insert(roomPlayers)
        .values({
          roomCode: params.roomCode,
          userUid: params.hostUid,
          displayName: params.hostDisplayName,
          photoUrl: params.hostPhotoUrl,
          brotherSlot: params.hostBrotherSlot,
          clubId: params.hostClubId,
          online: true,
        })
        .onConflictDoNothing();

      for (const c of params.allInitialClubs) {
        const isHostClub = c.id === params.hostClubId;
        const ownerUid = isHostClub ? params.hostUid : '';
        const priv = params.privatePayloadsByClubId[c.id];
        await tx
          .insert(clubs)
          .values({
            roomCode: params.roomCode,
            clubId: c.id,
            ownerUid,
            isHuman: c.isHuman,
            brotherSlot: c.brotherSlot ?? null,
            name: c.name,
            shortCode: c.shortCode,
            publicStatsJson: clubToPublicSummary(c, ownerUid),
            privateStateJson: priv ?? { club: c, academyPlatform: null, appliedTradeIds: [], appliedMatchIds: [] },
            version: 1,
          })
          .onConflictDoNothing();
      }

      await tx.insert(clubActionsLog).values({
        roomCode: params.roomCode,
        clubId: params.hostClubId,
        actorUid: params.hostUid,
        actionType: 'CREATE_ROOM',
        payloadJson: { roomCode: params.roomCode, name: params.name },
      });
    });

    return { ok: true };
  } catch (error) {
    console.error('SQL saveNewRoomToSql failed:', error);
    throw new Error('Failed to persist new room to SQL.', { cause: error });
  }
}

export async function joinRoomInSql(params: {
  roomCode: string;
  userUid: string;
  displayName: string;
  photoUrl: string;
  brotherSlot: 1 | 2 | 3;
  club: Club;
  privatePayload: ClubPrivateStatePayload;
  leagueData?: RoomLeagueData;
}) {
  if (!isSqlConfigured()) return { skipped: true };

  try {
    await db.transaction(async (tx) => {
      const existingPlayers = await tx
        .select()
        .from(roomPlayers)
        .where(eq(roomPlayers.roomCode, params.roomCode));

      const takenByOther = existingPlayers.find(
        (rp) => rp.brotherSlot === params.brotherSlot && rp.userUid !== params.userUid
      );
      if (takenByOther) {
        throw new Error(`Brother slot ${params.brotherSlot} is already claimed by ${takenByOther.displayName}.`);
      }

      await tx
        .insert(roomPlayers)
        .values({
          roomCode: params.roomCode,
          userUid: params.userUid,
          displayName: params.displayName,
          photoUrl: params.photoUrl,
          brotherSlot: params.brotherSlot,
          clubId: params.club.id,
          online: true,
        })
        .onConflictDoUpdate({
          target: [roomPlayers.roomCode, roomPlayers.userUid],
          set: {
            displayName: params.displayName,
            photoUrl: params.photoUrl,
            online: true,
            lastSeenAt: new Date(),
          },
        });

      await tx
        .update(clubs)
        .set({
          ownerUid: params.userUid,
          name: params.club.name,
          shortCode: params.club.shortCode,
          publicStatsJson: clubToPublicSummary(params.club, params.userUid),
          privateStateJson: params.privatePayload,
          updatedAt: new Date(),
        })
        .where(and(eq(clubs.roomCode, params.roomCode), eq(clubs.clubId, params.club.id)));

      if (params.leagueData) {
        await tx
          .update(rooms)
          .set({
            leagueConfigJson: params.leagueData.config,
            fixturesJson: params.leagueData.fixtures,
            rivalryHistoryJson: params.leagueData.rivalryHistory,
            updatedAt: new Date(),
          })
          .where(eq(rooms.roomCode, params.roomCode));
      }

      await tx.insert(clubActionsLog).values({
        roomCode: params.roomCode,
        clubId: params.club.id,
        actorUid: params.userUid,
        actionType: 'JOIN_ROOM',
        payloadJson: { brotherSlot: params.brotherSlot, clubName: params.club.name },
      });
    });

    return { ok: true };
  } catch (error) {
    console.error('SQL joinRoomInSql failed:', error);
    throw new Error(
      error instanceof Error ? error.message : 'Failed to join room in SQL.',
      { cause: error }
    );
  }
}

export async function syncRoomStateToSql(params: {
  roomCode: string;
  actorUid: string;
  actionType: string;
  status?: 'LOBBY' | 'ACTIVE' | 'PAUSED';
  currentMatchweek?: number;
  totalMatchweeks?: number;
  leagueData?: RoomLeagueData;
  myClubId?: string;
  myPrivatePayload?: ClubPrivateStatePayload;
  myPublicSummary?: PublicClubSummary;
}) {
  if (!isSqlConfigured()) return { skipped: true };

  try {
    return await db.transaction(async (tx) => {
      const memberRows = await tx
        .select()
        .from(roomPlayers)
        .where(and(eq(roomPlayers.roomCode, params.roomCode), eq(roomPlayers.userUid, params.actorUid)));

      if (memberRows.length === 0) {
        throw new Error('Unauthorized: you are not a member of this room.');
      }

      const [roomRow] = await tx.select().from(rooms).where(eq(rooms.roomCode, params.roomCode));
      if (!roomRow) {
        throw new Error('Room not found in SQL database.');
      }

      const nextVersion = roomRow.version + 1;

      if (params.leagueData || params.status || params.currentMatchweek) {
        await tx
          .update(rooms)
          .set({
            status: params.status ?? roomRow.status,
            currentMatchweek: params.currentMatchweek ?? roomRow.currentMatchweek,
            totalMatchweeks: params.totalMatchweeks ?? roomRow.totalMatchweeks,
            version: nextVersion,
            leagueConfigJson: params.leagueData?.config ?? roomRow.leagueConfigJson,
            fixturesJson: params.leagueData?.fixtures ?? roomRow.fixturesJson,
            marketPoolJson: params.leagueData?.marketPool ?? roomRow.marketPoolJson,
            tradeOffersJson: params.leagueData?.tradeOffers ?? roomRow.tradeOffersJson,
            maverickFeedJson: params.leagueData?.maverickFeed ?? roomRow.maverickFeedJson,
            seasonHistoryJson: params.leagueData?.seasonHistory ?? roomRow.seasonHistoryJson,
            rivalryHistoryJson: params.leagueData?.rivalryHistory ?? roomRow.rivalryHistoryJson,
            lastSeasonSummaryJson:
              params.leagueData?.lastSeasonSummary !== undefined
                ? params.leagueData.lastSeasonSummary
                : roomRow.lastSeasonSummaryJson,
            updatedAt: new Date(),
          })
          .where(eq(rooms.roomCode, params.roomCode));
      }

      if (params.myClubId && params.myPrivatePayload) {
        const [clubRow] = await tx
          .select()
          .from(clubs)
          .where(and(eq(clubs.roomCode, params.roomCode), eq(clubs.clubId, params.myClubId)));

        if (clubRow) {
          if (clubRow.ownerUid && clubRow.ownerUid !== params.actorUid) {
            throw new Error('Forbidden: cannot overwrite another brother’s private club data.');
          }
          await tx
            .update(clubs)
            .set({
              name: params.myPrivatePayload.club.name,
              shortCode: params.myPrivatePayload.club.shortCode,
              publicStatsJson:
                params.myPublicSummary ??
                clubToPublicSummary(params.myPrivatePayload.club, params.actorUid),
              privateStateJson: params.myPrivatePayload,
              version: clubRow.version + 1,
              updatedAt: new Date(),
            })
            .where(and(eq(clubs.roomCode, params.roomCode), eq(clubs.clubId, params.myClubId)));
        }
      }

      await tx
        .update(roomPlayers)
        .set({ online: true, lastSeenAt: new Date() })
        .where(and(eq(roomPlayers.roomCode, params.roomCode), eq(roomPlayers.userUid, params.actorUid)));

      await tx.insert(clubActionsLog).values({
        roomCode: params.roomCode,
        clubId: params.myClubId || 'league',
        actorUid: params.actorUid,
        actionType: params.actionType,
        payloadJson: { version: nextVersion },
      });

      return { ok: true, version: nextVersion };
    });
  } catch (error) {
    console.error('SQL syncRoomStateToSql failed:', error);
    throw new Error(
      error instanceof Error ? error.message : 'Failed to sync room state to SQL.',
      { cause: error }
    );
  }
}

export async function getUserRoomsFromSql(userUid: string) {
  if (!isSqlConfigured()) return [];
  try {
    const memberships = await db
      .select()
      .from(roomPlayers)
      .where(eq(roomPlayers.userUid, userUid))
      .orderBy(desc(roomPlayers.lastSeenAt));

    const results = [];
    for (const mem of memberships.slice(0, 10)) {
      const [roomRow] = await db.select().from(rooms).where(eq(rooms.roomCode, mem.roomCode));
      if (roomRow) {
        results.push({
          roomCode: roomRow.roomCode,
          name: roomRow.name,
          status: roomRow.status,
          currentMatchweek: roomRow.currentMatchweek,
          totalMatchweeks: roomRow.totalMatchweeks,
          brotherSlot: mem.brotherSlot,
          clubId: mem.clubId,
          updatedAt: roomRow.updatedAt,
        });
      }
    }
    return results;
  } catch (error) {
    console.error('SQL getUserRoomsFromSql failed:', error);
    throw new Error('Failed to fetch user rooms from SQL.', { cause: error });
  }
}

export async function getRoomStateFromSql(roomCode: string, viewerUid: string) {
  if (!isSqlConfigured()) return null;
  try {
    const [roomRow] = await db.select().from(rooms).where(eq(rooms.roomCode, roomCode));
    if (!roomRow) return null;

    const players = await db
      .select()
      .from(roomPlayers)
      .where(eq(roomPlayers.roomCode, roomCode));

    const isMember = players.some((p) => p.userUid === viewerUid);
    if (!isMember && !(roomRow.status === 'LOBBY' && players.length < 3)) {
      throw new Error('Forbidden: not authorized to inspect this room.');
    }

    const clubRows = await db.select().from(clubs).where(eq(clubs.roomCode, roomCode));
    const publicClubs = clubRows.map((c) => c.publicStatsJson as PublicClubSummary);

    // STRICT PRIVACY: Only return private state for clubs owned by viewerUid
    const myClubRow = clubRows.find((c) => c.ownerUid === viewerUid);

    return {
      room: {
        roomCode: roomRow.roomCode,
        name: roomRow.name,
        hostUid: roomRow.hostUid,
        status: roomRow.status,
        version: roomRow.version,
        currentMatchweek: roomRow.currentMatchweek,
        totalMatchweeks: roomRow.totalMatchweeks,
        config: roomRow.leagueConfigJson,
        fixtures: roomRow.fixturesJson,
        marketPool: roomRow.marketPoolJson,
        tradeOffers: roomRow.tradeOffersJson,
        maverickFeed: roomRow.maverickFeedJson,
        seasonHistory: roomRow.seasonHistoryJson,
        rivalryHistory: roomRow.rivalryHistoryJson,
        lastSeasonSummary: roomRow.lastSeasonSummaryJson,
      },
      members: players.map((p) => ({
        uid: p.userUid,
        displayName: p.displayName,
        photoUrl: p.photoUrl,
        brotherSlot: p.brotherSlot,
        clubId: p.clubId,
        online: p.online,
        lastSeenAt: p.lastSeenAt,
      })),
      publicClubs,
      myPrivateClub: myClubRow ? (myClubRow.privateStateJson as ClubPrivateStatePayload) : null,
    };
  } catch (error) {
    console.error('SQL getRoomStateFromSql failed:', error);
    throw new Error(
      error instanceof Error ? error.message : 'Failed to fetch room from SQL.',
      { cause: error }
    );
  }
}
