import express, { type Response, type Router } from 'express';
import {
  getRoomStateFromSql,
  getUserRoomsFromSql,
  joinRoomInSql,
  saveNewRoomToSql,
  syncRoomStateToSql,
} from '../src/db/multiplayerRepo.ts';
import { getOrCreateUser } from '../src/db/users.ts';
import { type FirebaseAuthRequest, requireFirebaseAuth } from './firebaseAuth.ts';

export function createMultiplayerRouter(): Router {
  const router = express.Router();

  router.post('/profile', requireFirebaseAuth, async (req: FirebaseAuthRequest, res: Response) => {
    try {
      const fb = req.firebaseUser!;
      const userRecord = await getOrCreateUser({
        uid: fb.uid,
        email: fb.email || '',
        displayName: typeof req.body?.displayName === 'string' ? req.body.displayName : fb.name,
        photoUrl: typeof req.body?.photoUrl === 'string' ? req.body.photoUrl : fb.picture,
      });
      res.json({ ok: true, uid: fb.uid, sqlSynced: Boolean(userRecord) });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to sync user profile.';
      res.status(500).json({ error: msg });
    }
  });

  router.get('/rooms', requireFirebaseAuth, async (req: FirebaseAuthRequest, res: Response) => {
    try {
      const list = await getUserRoomsFromSql(req.firebaseUser!.uid);
      res.json({ rooms: list });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to fetch SQL rooms.';
      res.status(500).json({ error: msg });
    }
  });

  router.post('/rooms', requireFirebaseAuth, async (req: FirebaseAuthRequest, res: Response) => {
    try {
      const fb = req.firebaseUser!;
      const {
        roomCode,
        name,
        hostBrotherSlot,
        hostClubId,
        leagueData,
        allInitialClubs,
        privatePayloadsByClubId,
        totalMatchweeks,
      } = req.body ?? {};

      if (!roomCode || !leagueData || !Array.isArray(allInitialClubs)) {
        res.status(400).json({ error: 'Invalid room payload.' });
        return;
      }

      await getOrCreateUser({
        uid: fb.uid,
        email: fb.email || '',
        displayName: fb.name || 'Manager',
        photoUrl: fb.picture || '',
      });

      const result = await saveNewRoomToSql({
        roomCode: String(roomCode).toUpperCase(),
        name: String(name || leagueData.config?.leagueName || 'Brothers League'),
        hostUid: fb.uid,
        hostDisplayName: fb.name || fb.email || 'Brother 1',
        hostPhotoUrl: fb.picture || '',
        hostBrotherSlot: (hostBrotherSlot as 1 | 2 | 3) || 1,
        hostClubId: String(hostClubId || 'human_1'),
        leagueData,
        allInitialClubs,
        privatePayloadsByClubId: privatePayloadsByClubId ?? {},
        totalMatchweeks: Number(totalMatchweeks || 10),
      });

      res.status(201).json({ ok: true, ...result });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to persist room to SQL.';
      res.status(500).json({ error: msg });
    }
  });

  router.get('/rooms/:roomCode', requireFirebaseAuth, async (req: FirebaseAuthRequest, res: Response) => {
    try {
      const code = String(req.params.roomCode || '').toUpperCase();
      const data = await getRoomStateFromSql(code, req.firebaseUser!.uid);
      if (!data) {
        res.status(404).json({ error: 'Room not found in SQL.' });
        return;
      }
      res.json(data);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to fetch room.';
      const status = msg.toLowerCase().includes('forbidden') ? 403 : 500;
      res.status(status).json({ error: msg });
    }
  });

  router.post('/rooms/:roomCode/join', requireFirebaseAuth, async (req: FirebaseAuthRequest, res: Response) => {
    try {
      const fb = req.firebaseUser!;
      const code = String(req.params.roomCode || '').toUpperCase();
      const { brotherSlot, club, privatePayload, leagueData } = req.body ?? {};
      if (!club || !privatePayload || ![1, 2, 3].includes(Number(brotherSlot))) {
        res.status(400).json({ error: 'Invalid join room payload.' });
        return;
      }

      await getOrCreateUser({
        uid: fb.uid,
        email: fb.email || '',
        displayName: fb.name || club.ownerName || 'Brother',
        photoUrl: fb.picture || '',
      });

      const result = await joinRoomInSql({
        roomCode: code,
        userUid: fb.uid,
        displayName: fb.name || club.ownerName || `Brother ${brotherSlot}`,
        photoUrl: fb.picture || '',
        brotherSlot: Number(brotherSlot) as 1 | 2 | 3,
        club,
        privatePayload,
        leagueData,
      });

      res.json({ ok: true, ...result });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to join room in SQL.';
      const status = msg.toLowerCase().includes('claimed') ? 409 : 500;
      res.status(status).json({ error: msg });
    }
  });

  router.post('/rooms/:roomCode/sync', requireFirebaseAuth, async (req: FirebaseAuthRequest, res: Response) => {
    try {
      const fb = req.firebaseUser!;
      const code = String(req.params.roomCode || '').toUpperCase();
      const {
        actionType,
        status,
        currentMatchweek,
        totalMatchweeks,
        leagueData,
        myClubId,
        myPrivatePayload,
        myPublicSummary,
      } = req.body ?? {};

      const result = await syncRoomStateToSql({
        roomCode: code,
        actorUid: fb.uid,
        actionType: String(actionType || 'ROOM_UPDATE'),
        status,
        currentMatchweek,
        totalMatchweeks,
        leagueData,
        myClubId,
        myPrivatePayload,
        myPublicSummary,
      });

      res.json(result);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to sync state to SQL.';
      const status =
        msg.toLowerCase().includes('unauthorized') || msg.toLowerCase().includes('forbidden')
          ? 403
          : 500;
      res.status(status).json({ error: msg });
    }
  });

  return router;
}
