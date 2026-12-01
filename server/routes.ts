import crypto from 'crypto';
import express, { type Request, type Response, type Router } from 'express';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  autoPickStartingXI,
  generateTransferMarket,
  nextId,
} from '../src/data/generator.ts';
import {
  applyClubExpense,
  applyMatchOutcomeToClubs,
  buildRivalrySnapshot,
  evaluateSeasonEndAndAdvance,
  simulateMatchInstant,
} from '../src/engine/simulation.ts';
import type { AcademyRole, Club, Fixture, MaverickAward, PillarWeights, PositionDetail } from '../src/types/game.ts';
import type { AiAssistantType, PositionFrameworkGroup } from '../src/types/platform.ts';
import {
  ASSESSMENT_WRITE_ROLES,
  type AuthenticatedRequest,
  extractBearerToken,
  hashPassword,
  MEDICAL_ALLOWED_ROLES,
  requireAuthMiddleware,
  signAuthToken,
  verifyAuthToken,
  verifyPassword,
  WEIGHT_ADMIN_ROLES,
} from './auth.ts';
import { verifyFirebaseBearerToken } from './firebaseAuth.ts';
import { createMultiplayerRouter } from './multiplayerRoutes.ts';
import { PlatformStore, SUBSCRIPTION_PLANS } from './store.ts';

function createAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const ASSISTANT_ROLE_PROMPTS: Record<AiAssistantType, string> = {
  PLAYER_DEVELOPMENT:
    'Specialise in 100-point player assessment profiles, pillar gaps, weak-foot/scanning progressions, and 4/8/12-week Individual Development Plans.',
  COACHING:
    'Specialise in age-appropriate training session planning, 15-category football drills, coaching cues, progressions, and regressions.',
  MATCH_ANALYST:
    'Specialise in fixture video timestamps, tactical shape effectiveness, chance creation, passing accuracy, and position execution.',
  SCOUTING:
    'Specialise in external scout dossiers, 8-stage recruitment pipelines, and club squad needs without making autonomous final signing decisions.',
  ACADEMY_DIRECTOR:
    'Specialise in academy-wide benchmarking across U8–U23, promotion readiness, coaching consistency, and subscription capacity.',
  SPORTS_SCIENCE:
    'Specialise in physical testing (10m sprint, agility, endurance), Peak Height Velocity (PHV) maturation load protection, and injury recovery clearances.',
};

export function createApiRouter(store: PlatformStore): Router {
  const router = express.Router();

  const resolveOptionalUser = (req: Request): string | null => {
    const token = extractBearerToken(req);
    if (!token) return null;
    const payload = verifyAuthToken(token);
    return payload?.sub ?? null;
  };

  const verifyClubAccess = (
    req: AuthenticatedRequest,
    res: Response,
    clubId: string,
    allowedRoles?: AcademyRole[]
  ) => {
    const userId = req.authUser?.sub;
    if (!userId) {
      res.status(401).json({ error: 'Authentication required.' });
      return null;
    }

    const db = store.read();
    const club = db.league.clubs.find((c) => c.id === clubId);
    if (!club) {
      res.status(404).json({ error: 'Club not found.' });
      return null;
    }

    const headerOrgId =
      (typeof req.headers['x-organisation-id'] === 'string' && req.headers['x-organisation-id']) ||
      (typeof req.body?.organisationId === 'string' && req.body.organisationId) ||
      null;
    if (headerOrgId && club.organisationId && headerOrgId !== club.organisationId) {
      res.status(403).json({
        error: 'Tenant isolation violation: organisationId does not match target club.',
      });
      return null;
    }

    const membership = store.getMembershipForClub(userId, clubId);
    if (!membership) {
      res.status(403).json({
        error: 'Access denied: you do not hold an authorised membership for this club.',
      });
      return null;
    }

    if (allowedRoles && !allowedRoles.includes(membership.role)) {
      res.status(403).json({
        error: `Insufficient role permissions (${membership.role}). Allowed: ${allowedRoles.join(', ')}.`,
      });
      return null;
    }

    return { userId, club, membership };
  };

  /* ============================================================================
   * HEALTH
   * ========================================================================== */
  router.get('/health', (_req, res) => {
    res.json({ ok: true, model: 'gemini-4-hydrogen', liveSync: true });
  });

  /* ============================================================================
   * AUTHENTICATION & CLUB MEMBERSHIP
   * ========================================================================== */
  router.post('/auth/register', async (req: Request, res: Response) => {
    try {
      const { email, password, displayName, claimBrotherSlot, role } = req.body ?? {};
      const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
      const cleanName = typeof displayName === 'string' ? displayName.trim() : '';

      if (!cleanEmail || !cleanEmail.includes('@')) {
        res.status(400).json({ error: 'A valid email address is required.' });
        return;
      }
      if (typeof password !== 'string' || password.length < 8) {
        res.status(400).json({ error: 'Password must be at least 8 characters long.' });
        return;
      }

      const db = store.read();
      if (db.users.some((u) => u.email === cleanEmail)) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const passwordHash = await hashPassword(password);
      const userId = nextId('usr');
      const slot = Number(claimBrotherSlot) as 1 | 2 | 3;
      const targetClub =
        slot === 1 || slot === 2 || slot === 3
          ? db.league.clubs.find((c) => c.brotherSlot === slot)
          : undefined;

      if (!targetClub) {
        res.status(400).json({ error: 'Please select a valid club slot (Brother 1, 2, or 3).' });
        return;
      }

      const assignedRole: AcademyRole =
        role && ['OWNER', 'ACADEMY_DIRECTOR', 'TECHNICAL_DIRECTOR', 'HEAD_COACH', 'ASSISTANT_COACH', 'SPORTS_SCIENTIST', 'SCOUT', 'PLAYER', 'PARENT'].includes(role)
          ? role
          : 'OWNER';

      const existingOwner = db.memberships.find(
        (m) => m.clubId === targetClub.id && m.role === 'OWNER'
      );
      if (existingOwner && assignedRole === 'OWNER') {
        res.status(409).json({
          error: `${targetClub.name} already has a registered owner. Log in with that owner account or choose a staff role.`,
        });
        return;
      }

      const newUser = store.mutate((state) => {
        const userRec = {
          id: userId,
          email: cleanEmail,
          displayName: cleanName || targetClub.ownerName,
          passwordHash,
          isPlatformAdmin: false,
          createdAt: new Date().toISOString(),
        };
        state.users.push(userRec);
        state.memberships.push({
          id: nextId('mem'),
          organisationId: targetClub.organisationId || `org_${targetClub.id}`,
          clubId: targetClub.id,
          userId,
          role: assignedRole,
          assignedTeamIds: [],
          createdAt: new Date().toISOString(),
        });

        if (assignedRole === 'OWNER' && cleanName) {
          targetClub.ownerName = cleanName;
        }

        store.recordAuditLog({
          organisationId: targetClub.organisationId || `org_${targetClub.id}`,
          clubId: targetClub.id,
          userId,
          actorName: userRec.displayName,
          action: `Registered account (${cleanEmail}) as ${assignedRole} for ${targetClub.name}`,
        });
        return userRec;
      });

      const token = signAuthToken(newUser.id, newUser.email);
      res.status(201).json({
        token,
        user: store.toPublicUser(newUser),
        memberships: store.getUserMemberships(newUser.id),
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Registration failed.',
      });
    }
  });

  router.post('/auth/login', async (req: Request, res: Response) => {
    try {
      const { email, password } = req.body ?? {};
      const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
      if (!cleanEmail || typeof password !== 'string') {
        res.status(400).json({ error: 'Email and password are required.' });
        return;
      }

      const db = store.read();
      const user = db.users.find((u) => u.email === cleanEmail);
      if (!user) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const ok = await verifyPassword(password, user.passwordHash);
      if (!ok) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const token = signAuthToken(user.id, user.email);
      res.json({
        token,
        user: store.toPublicUser(user),
        memberships: store.getUserMemberships(user.id),
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Login failed.',
      });
    }
  });

  router.post('/auth/logout', (_req, res) => {
    res.json({ ok: true });
  });

  router.post('/auth/forgot-password', (req: Request, res: Response) => {
    const cleanEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const db = store.read();
    const user = db.users.find((u) => u.email === cleanEmail);
    if (!user) {
      res.json({
        ok: true,
        message: 'If an account matches that email, a password reset code has been generated.',
      });
      return;
    }
    const token = crypto.randomBytes(16).toString('hex');
    store.mutate((state) => {
      state.resetTokens = state.resetTokens.filter((t) => t.userId !== user.id);
      state.resetTokens.push({
        token,
        userId: user.id,
        email: user.email,
        expiresAt: Date.now() + 1000 * 60 * 15,
      });
    });
    res.json({
      ok: true,
      message: 'Password reset token generated for verification.',
      resetToken: token,
    });
  });

  router.post('/auth/reset-password', async (req: Request, res: Response) => {
    const { token, newPassword } = req.body ?? {};
    if (typeof token !== 'string' || typeof newPassword !== 'string' || newPassword.length < 8) {
      res.status(400).json({ error: 'Valid reset token and 8+ char password are required.' });
      return;
    }
    const db = store.read();
    const record = db.resetTokens.find((t) => t.token === token && t.expiresAt > Date.now());
    if (!record) {
      res.status(400).json({ error: 'Invalid or expired reset token.' });
      return;
    }
    const nextHash = await hashPassword(newPassword);
    store.mutate((state) => {
      const user = state.users.find((u) => u.id === record.userId);
      if (user) {
        user.passwordHash = nextHash;
      }
      state.resetTokens = state.resetTokens.filter((t) => t.token !== token);
    });
    res.json({ ok: true, message: 'Password updated successfully. You may now sign in.' });
  });

  router.get('/auth/me', requireAuthMiddleware, (req: AuthenticatedRequest, res: Response) => {
    const db = store.read();
    const user = db.users.find((u) => u.id === req.authUser!.sub);
    if (!user) {
      res.status(401).json({ error: 'User account not found.' });
      return;
    }
    res.json({
      user: store.toPublicUser(user),
      memberships: store.getUserMemberships(user.id),
    });
  });

  router.post('/auth/switch-club', requireAuthMiddleware, (req: AuthenticatedRequest, res: Response) => {
    const { clubId } = req.body ?? {};
    if (typeof clubId !== 'string') {
      res.status(400).json({ error: 'clubId is required.' });
      return;
    }
    const access = verifyClubAccess(req, res, clubId);
    if (!access) return;

    const ws = store.read().clubWorkspaces[clubId];
    res.json({
      club: access.club,
      membership: access.membership,
      academyPlatform: ws?.academyPlatform,
    });
  });

  /* ============================================================================
   * LIVE MULTI-USER LEAGUE & PRIVACY-ISOLATED BROTHER DATA
   * ========================================================================== */
  router.get('/league/live', (req: Request, res: Response) => {
    const viewerUserId = resolveOptionalUser(req);
    const db = store.read();
    const publicLeague = store.getPublicLeaguePayload(viewerUserId);
    const memberships = viewerUserId ? store.getUserMemberships(viewerUserId) : [];
    const allowedClubIds = new Set(memberships.map((m) => m.clubId));

    // Only return FULL club + academy state for clubs the logged-in user is explicitly authorised to access
    const myClubs = db.league.clubs.filter((c) => allowedClubIds.has(c.id));
    const myWorkspaces: Record<string, {
      academyPlatform: unknown;
      frameworkVersions: unknown;
      subscriptionPlan: string;
    }> = {};
    myClubs.forEach((c) => {
      const ws = db.clubWorkspaces[c.id];
      const org = db.organisations.find((o) => o.id === c.organisationId);
      if (ws) {
        myWorkspaces[c.id] = {
          academyPlatform: ws.academyPlatform,
          frameworkVersions: ws.frameworkVersions,
          subscriptionPlan: org?.subscriptionPlan ?? 'PRO',
        };
      }
    });

    const claimedSlots = db.memberships
      .filter((m) => m.role === 'OWNER')
      .map((m) => {
        const c = db.league.clubs.find((cl) => cl.id === m.clubId);
        return c?.brotherSlot;
      })
      .filter(Boolean);

    res.json({
      league: publicLeague,
      myClubs,
      myWorkspaces,
      marketPool: viewerUserId ? db.league.marketPool : [],
      claimedBrotherSlots: claimedSlots,
    });
  });

  router.post('/leagues', requireAuthMiddleware, (req: AuthenticatedRequest, res: Response) => {
    const { config, brotherDrafts } = req.body ?? {};
    if (!config || !Array.isArray(brotherDrafts) || brotherDrafts.length < 2) {
      res.status(400).json({ error: 'League config and brother clubs are required.' });
      return;
    }

    const updatedLeague = store.mutate((state) => {
      const next = store.resetFullLeague({ config, brotherDrafts });
      store.recordAuditLog({
        organisationId: 'org_platform',
        clubId: 'league_main',
        userId: req.authUser!.sub,
        actorName: req.authUser!.email,
        action: `Created/Reset live league "${config.leagueName}" with ${brotherDrafts.length} human clubs`,
      });
      return next;
    });

    res.json({ ok: true, leagueId: updatedLeague.leagueId });
  });

  router.post('/league/clubs/:clubId/state', requireAuthMiddleware, (req: AuthenticatedRequest, res: Response) => {
    const { clubId } = req.params;
    const access = verifyClubAccess(req, res, clubId, [
      'OWNER',
      'ACADEMY_DIRECTOR',
      'TECHNICAL_DIRECTOR',
      'HEAD_COACH',
    ]);
    if (!access) return;

    const { clubPatch, removedMarketPlayerId, refreshMarket, newMaverick, academyPlatform } =
      req.body ?? {};

    store.mutate((state) => {
      state.league.clubs = state.league.clubs.map((c) => {
        if (c.id !== clubId) return c;
        return {
          ...c,
          ...(clubPatch ?? {}),
          id: c.id,
          organisationId: c.organisationId,
          brotherSlot: c.brotherSlot,
          isHuman: c.isHuman,
        };
      });

      if (removedMarketPlayerId) {
        state.league.marketPool = state.league.marketPool.filter(
          (p) => p.id !== removedMarketPlayerId
        );
      }

      if (refreshMarket) {
        state.league.marketPool = generateTransferMarket(state.league.config.seasonNumber);
      }

      if (newMaverick && typeof newMaverick === 'object') {
        state.league.maverickFeed = [newMaverick as MaverickAward, ...state.league.maverickFeed];
      }

      if (academyPlatform && state.clubWorkspaces[clubId]) {
        state.clubWorkspaces[clubId].academyPlatform = academyPlatform;
      }
    });

    res.json({ ok: true });
  });

  router.post('/league/play-matchweek', requireAuthMiddleware, (req: AuthenticatedRequest, res: Response) => {
    const db = store.read();
    const mw = db.league.currentMatchweek;
    const mwFixtures = db.league.fixtures.filter((f) => f.matchweek === mw && !f.played);
    const humanIds = new Set(db.league.clubs.filter((c) => c.isHuman).map((c) => c.id));
    const userMemberships = store.getUserMemberships(req.authUser!.sub);
    const myClubIds = new Set(userMemberships.map((m) => m.clubId));

    const playMyFixtureOnly = Boolean(req.body?.simulateAllNonUserAi);

    const pendingLiveForViewer: Fixture[] = [];
    store.mutate((state) => {
      let workingClubs = [...state.league.clubs];
      let workingFixtures = [...state.league.fixtures];
      const newMavs: MaverickAward[] = [];

      mwFixtures.forEach((fix) => {
        const involvesViewer = myClubIds.has(fix.homeClubId) || myClubIds.has(fix.awayClubId);
        const involvesAnyHuman = humanIds.has(fix.homeClubId) || humanIds.has(fix.awayClubId);

        if (involvesViewer && !playMyFixtureOnly) {
          pendingLiveForViewer.push(fix);
        } else if (!involvesAnyHuman || playMyFixtureOnly) {
          const home = workingClubs.find((c) => c.id === fix.homeClubId);
          const away = workingClubs.find((c) => c.id === fix.awayClubId);
          if (!home || !away) return;
          const result = simulateMatchInstant(home, away, fix, state.league.config.seasonNumber);
          workingClubs = applyMatchOutcomeToClubs(
            workingClubs,
            fix,
            result.homeGoals,
            result.awayGoals,
            result.events,
            result.mavericks,
            result.goalScorerIds,
            result.assistIds,
            state.league.config.seasonNumber
          );
          workingFixtures = workingFixtures.map((wf) =>
            wf.id === fix.id
              ? {
                  ...wf,
                  played: true,
                  homeGoals: result.homeGoals,
                  awayGoals: result.awayGoals,
                  events: result.events,
                }
              : wf
          );
          newMavs.push(...result.mavericks);
        }
      });

      state.league.clubs = workingClubs;
      state.league.fixtures = workingFixtures;
      state.league.maverickFeed = [...newMavs, ...state.league.maverickFeed];

      // Check if all fixtures in this matchweek are now played
      const remainingUnplayed = state.league.fixtures.filter(
        (f) => f.matchweek === mw && !f.played
      );
      if (remainingUnplayed.length === 0) {
        if (state.league.currentMatchweek >= state.league.totalMatchweeks) {
          const { nextState } = evaluateSeasonEndAndAdvance({
            screen: 'PLAYING',
            config: state.league.config,
            clubs: state.league.clubs,
            fixtures: state.league.fixtures,
            currentMatchweek: state.league.currentMatchweek,
            totalMatchweeks: state.league.totalMatchweeks,
            activeBrotherIndex: 0,
            marketPool: state.league.marketPool,
            tradeOffers: state.league.tradeOffers,
            maverickFeed: state.league.maverickFeed,
            seasonHistory: state.league.seasonHistory,
            rivalryHistory: state.league.rivalryHistory,
          });
          state.league.config = nextState.config;
          state.league.clubs = nextState.clubs;
          state.league.fixtures = nextState.fixtures;
          state.league.currentMatchweek = nextState.currentMatchweek;
          state.league.totalMatchweeks = nextState.totalMatchweeks;
          state.league.marketPool = nextState.marketPool;
          state.league.tradeOffers = nextState.tradeOffers;
          state.league.maverickFeed = nextState.maverickFeed;
          state.league.seasonHistory = nextState.seasonHistory;
          state.league.rivalryHistory = nextState.rivalryHistory;
        } else {
          const snap = buildRivalrySnapshot(
            state.league.clubs,
            state.league.config.seasonNumber,
            mw
          );
          if (snap && !state.league.rivalryHistory.some((h) => h.label === snap.label)) {
            state.league.rivalryHistory.push(snap);
          }
          state.league.currentMatchweek += 1;
        }
      }
    });

    res.json({
      ok: true,
      liveFixtures: pendingLiveForViewer,
    });
  });

  router.post('/league/match-complete', requireAuthMiddleware, (req: AuthenticatedRequest, res: Response) => {
    const {
      fixtureId,
      homeGoals,
      awayGoals,
      events,
      mavericks,
      goalScorerIds,
      assistIds,
      homeMentality,
      awayMentality,
    } = req.body ?? {};

    const db = store.read();
    const fix = db.league.fixtures.find((f) => f.id === fixtureId);
    if (!fix) {
      res.status(404).json({ error: 'Fixture not found.' });
      return;
    }

    const myClubIds = new Set(store.getUserMemberships(req.authUser!.sub).map((m) => m.clubId));
    if (!myClubIds.has(fix.homeClubId) && !myClubIds.has(fix.awayClubId)) {
      res.status(403).json({ error: 'You are not authorised to submit this match result.' });
      return;
    }

    let seasonSummary = undefined;
    store.mutate((state) => {
      const clubsWithMentality = state.league.clubs.map((c) => {
        if (c.id === fix.homeClubId && c.isHuman && homeMentality) return { ...c, mentality: homeMentality };
        if (c.id === fix.awayClubId && c.isHuman && awayMentality) return { ...c, mentality: awayMentality };
        return c;
      });

      state.league.clubs = applyMatchOutcomeToClubs(
        clubsWithMentality,
        fix,
        Number(homeGoals),
        Number(awayGoals),
        events ?? [],
        mavericks ?? [],
        goalScorerIds ?? [],
        assistIds ?? [],
        state.league.config.seasonNumber
      );

      state.league.fixtures = state.league.fixtures.map((wf) =>
        wf.id === fix.id
          ? {
              ...wf,
              played: true,
              homeGoals: Number(homeGoals),
              awayGoals: Number(awayGoals),
              events: events ?? [],
            }
          : wf
      );

      state.league.maverickFeed = [...(mavericks ?? []), ...state.league.maverickFeed];

      // Auto-resolve any remaining AI-vs-AI or unplayed non-viewer fixtures in same MW if requested,
      // and advance matchweek/season if all fixtures in MW are complete.
      const mw = state.league.currentMatchweek;
      const unplayedThisMw = state.league.fixtures.filter(
        (f) => f.matchweek === mw && !f.played
      );
      const humanIds = new Set(state.league.clubs.filter((c) => c.isHuman).map((c) => c.id));
      unplayedThisMw.forEach((otherFix) => {
        // Auto-simulate remaining fixtures in the matchweek so the live league progresses smoothly
        if (!humanIds.has(otherFix.homeClubId) || !humanIds.has(otherFix.awayClubId)) {
          const h = state.league.clubs.find((c) => c.id === otherFix.homeClubId);
          const a = state.league.clubs.find((c) => c.id === otherFix.awayClubId);
          if (h && a) {
            const r = simulateMatchInstant(h, a, otherFix, state.league.config.seasonNumber);
            state.league.clubs = applyMatchOutcomeToClubs(
              state.league.clubs,
              otherFix,
              r.homeGoals,
              r.awayGoals,
              r.events,
              r.mavericks,
              r.goalScorerIds,
              r.assistIds,
              state.league.config.seasonNumber
            );
            state.league.fixtures = state.league.fixtures.map((wf) =>
              wf.id === otherFix.id
                ? { ...wf, played: true, homeGoals: r.homeGoals, awayGoals: r.awayGoals, events: r.events }
                : wf
            );
            state.league.maverickFeed = [...r.mavericks, ...state.league.maverickFeed];
          }
        }
      });

      const stillRemaining = state.league.fixtures.filter(
        (f) => f.matchweek === mw && !f.played
      );
      if (stillRemaining.length === 0) {
        if (state.league.currentMatchweek >= state.league.totalMatchweeks) {
          const { summary, nextState } = evaluateSeasonEndAndAdvance({
            screen: 'PLAYING',
            config: state.league.config,
            clubs: state.league.clubs,
            fixtures: state.league.fixtures,
            currentMatchweek: state.league.currentMatchweek,
            totalMatchweeks: state.league.totalMatchweeks,
            activeBrotherIndex: 0,
            marketPool: state.league.marketPool,
            tradeOffers: state.league.tradeOffers,
            maverickFeed: state.league.maverickFeed,
            seasonHistory: state.league.seasonHistory,
            rivalryHistory: state.league.rivalryHistory,
          });
          seasonSummary = summary;
          state.league.config = nextState.config;
          state.league.clubs = nextState.clubs;
          state.league.fixtures = nextState.fixtures;
          state.league.currentMatchweek = nextState.currentMatchweek;
          state.league.totalMatchweeks = nextState.totalMatchweeks;
          state.league.marketPool = nextState.marketPool;
          state.league.tradeOffers = nextState.tradeOffers;
          state.league.maverickFeed = nextState.maverickFeed;
          state.league.seasonHistory = nextState.seasonHistory;
          state.league.rivalryHistory = nextState.rivalryHistory;
        } else {
          const snap = buildRivalrySnapshot(
            state.league.clubs,
            state.league.config.seasonNumber,
            mw
          );
          if (snap && !state.league.rivalryHistory.some((h) => h.label === snap.label)) {
            state.league.rivalryHistory.push(snap);
          }
          state.league.currentMatchweek += 1;
        }
      }
    });

    res.json({ ok: true, seasonSummary });
  });

  router.post('/league/trades', requireAuthMiddleware, (req: AuthenticatedRequest, res: Response) => {
    const { fromClubId, toClubId, offeredPlayerIds, offeredCash, requestedPlayerIds, requestedCash, note } =
      req.body ?? {};
    const access = verifyClubAccess(req, res, fromClubId, ['OWNER', 'ACADEMY_DIRECTOR']);
    if (!access) return;

    const offer = store.mutate((state) => {
      const nextOffer = {
        id: nextId('trd'),
        fromClubId,
        toClubId,
        offeredPlayerIds: Array.isArray(offeredPlayerIds) ? offeredPlayerIds : [],
        offeredCash: Math.max(0, Number(offeredCash || 0)),
        requestedPlayerIds: Array.isArray(requestedPlayerIds) ? requestedPlayerIds : [],
        requestedCash: Math.max(0, Number(requestedCash || 0)),
        status: 'PENDING' as const,
        note: typeof note === 'string' ? note.slice(0, 120) : '',
        createdMatchweek: state.league.currentMatchweek,
      };
      state.league.tradeOffers.unshift(nextOffer);
      return nextOffer;
    });

    res.status(201).json({ offer });
  });

  router.post('/league/trades/:offerId/respond', requireAuthMiddleware, (req: AuthenticatedRequest, res: Response) => {
    const { offerId } = req.params;
    const { accept } = req.body ?? {};
    const db = store.read();
    const offer = db.league.tradeOffers.find((o) => o.id === offerId);
    if (!offer) {
      res.status(404).json({ error: 'Trade offer not found.' });
      return;
    }

    const access = verifyClubAccess(req, res, offer.toClubId, ['OWNER', 'ACADEMY_DIRECTOR']);
    if (!access) return;

    store.mutate((state) => {
      if (!accept) {
        state.league.tradeOffers = state.league.tradeOffers.map((o) =>
          o.id === offerId ? { ...o, status: 'REJECTED' } : o
        );
        return;
      }

      const fromClub = state.league.clubs.find((c) => c.id === offer.fromClubId);
      const toClub = state.league.clubs.find((c) => c.id === offer.toClubId);
      if (!fromClub || !toClub) return;

      const offeredPlayers = fromClub.squad.filter((p) => offer.offeredPlayerIds.includes(p.id));
      const requestedPlayers = toClub.squad.filter((p) => offer.requestedPlayerIds.includes(p.id));
      const fromNextSquad = [
        ...fromClub.squad.filter((p) => !offer.offeredPlayerIds.includes(p.id)),
        ...requestedPlayers,
      ];
      const toNextSquad = [
        ...toClub.squad.filter((p) => !offer.requestedPlayerIds.includes(p.id)),
        ...offeredPlayers,
      ];
      const isBlockbuster = offeredPlayers.length + requestedPlayers.length >= 2;
      const newAwards: MaverickAward[] = isBlockbuster
        ? [fromClub, toClub].map((c) => ({
            id: nextId('mav'),
            season: state.league.config.seasonNumber,
            matchweek: state.league.currentMatchweek,
            clubId: c.id,
            clubName: c.name,
            clubColor: c.primaryColor,
            title: 'Brother Blockbuster Trade',
            description: `Executed a multi-player swap between ${fromClub.name} and ${toClub.name}!`,
            points: 25,
            category: 'TRADE',
          }))
        : [];

      state.league.clubs = state.league.clubs.map((c) => {
        if (c.id === fromClub.id) {
          let nextC: Club = {
            ...c,
            budget: Number((c.budget + offer.requestedCash).toFixed(2)),
            totalEarned: Number((c.totalEarned + offer.requestedCash).toFixed(2)),
            squad: fromNextSquad,
            startingIds: autoPickStartingXI(fromNextSquad, c.formation),
            totalTradesCompleted: c.totalTradesCompleted + 1,
            dynastyPoints: c.dynastyPoints + (isBlockbuster ? 25 : 0),
            maverickPoints: c.maverickPoints + (isBlockbuster ? 25 : 0),
            maverickCountThisSeason: c.maverickCountThisSeason + (isBlockbuster ? 1 : 0),
          };
          if (offer.offeredCash > 0) {
            nextC = applyClubExpense(
              nextC,
              'TRANSFER',
              offer.offeredCash,
              `Brother Trade Cash to ${toClub.shortCode}`,
              state.league.config.seasonNumber,
              state.league.currentMatchweek
            );
          }
          return nextC;
        }
        if (c.id === toClub.id) {
          let nextC: Club = {
            ...c,
            budget: Number((c.budget + offer.offeredCash).toFixed(2)),
            totalEarned: Number((c.totalEarned + offer.offeredCash).toFixed(2)),
            squad: toNextSquad,
            startingIds: autoPickStartingXI(toNextSquad, c.formation),
            totalTradesCompleted: c.totalTradesCompleted + 1,
            dynastyPoints: c.dynastyPoints + (isBlockbuster ? 25 : 0),
            maverickPoints: c.maverickPoints + (isBlockbuster ? 25 : 0),
            maverickCountThisSeason: c.maverickCountThisSeason + (isBlockbuster ? 1 : 0),
          };
          if (offer.requestedCash > 0) {
            nextC = applyClubExpense(
              nextC,
              'TRANSFER',
              offer.requestedCash,
              `Brother Trade Cash to ${fromClub.shortCode}`,
              state.league.config.seasonNumber,
              state.league.currentMatchweek
            );
          }
          return nextC;
        }
        return c;
      });

      state.league.tradeOffers = state.league.tradeOffers.map((o) =>
        o.id === offerId ? { ...o, status: 'ACCEPTED' } : o
      );
      state.league.maverickFeed = [...newAwards, ...state.league.maverickFeed];
    });

    res.json({ ok: true });
  });

  /* ============================================================================
   * ACADEMY MULTI-TENANT CRUD, VERSIONING, SAFEGUARDING & AUDIT LOGS
   * ========================================================================== */
  router.get('/clubs/:clubId/academy/players', requireAuthMiddleware, (req: AuthenticatedRequest, res: Response) => {
    const { clubId } = req.params;
    const access = verifyClubAccess(req, res, clubId);
    if (!access) return;

    const ws = store.read().clubWorkspaces[clubId];
    if (!ws) {
      res.status(404).json({ error: 'Academy workspace not found.' });
      return;
    }

    const search = typeof req.query.search === 'string' ? req.query.search.toLowerCase() : '';
    const ageGroup = typeof req.query.ageGroup === 'string' ? req.query.ageGroup : 'ALL';
    const position = typeof req.query.position === 'string' ? req.query.position : 'ALL';
    const sortBy = typeof req.query.sortBy === 'string' ? req.query.sortBy : 'score';
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 20)));

    const showMedical = MEDICAL_ALLOWED_ROLES.includes(access.membership.role);

    let list = ws.academyPlatform.players.filter((p) => {
      if (ageGroup !== 'ALL' && p.ageGroup !== ageGroup) return false;
      if (position !== 'ALL' && p.primaryPos !== position) return false;
      if (search && !p.name.toLowerCase().includes(search) && !p.playerCode.toLowerCase().includes(search)) {
        return false;
      }
      return true;
    });

    list = [...list].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'age') return a.age - b.age;
      const sa = a.assessments[a.assessments.length - 1]?.totalScore ?? 0;
      const sb = b.assessments[b.assessments.length - 1]?.totalScore ?? 0;
      return sb - sa;
    });

    const total = list.length;
    const paged = list.slice((page - 1) * limit, page * limit).map((p) => ({
      ...p,
      wellness: showMedical
        ? p.wellness
        : { ...p.wellness, medicalNoteRestricted: '[Restricted to Sports Science / Medical]' },
    }));

    res.json({
      players: paged,
      total,
      page,
      limit,
      drills: store.getAllDrillsForClub(clubId),
      frameworkVersions: ws.frameworkVersions,
    });
  });

  router.post('/clubs/:clubId/academy/players', requireAuthMiddleware, (req: AuthenticatedRequest, res: Response) => {
    const { clubId } = req.params;
    const access = verifyClubAccess(req, res, clubId, [
      'OWNER',
      'ACADEMY_DIRECTOR',
      'TECHNICAL_DIRECTOR',
      'HEAD_COACH',
    ]);
    if (!access) return;

    const { name, age, primaryPos, preferredFoot, previousClubs, guardianName, guardianContact, dataProcessingConsent, medicalConsent } =
      req.body ?? {};
    if (typeof name !== 'string' || !name.trim()) {
      res.status(400).json({ error: 'Player name is required.' });
      return;
    }

    try {
      const profile = store.mutate((_state) => {
        const created = store.registerAcademyPlayer({
          clubId,
          name: name.trim(),
          age: Number(age || 14),
          primaryPos: (primaryPos || 'CM') as PositionDetail,
          preferredFoot: preferredFoot || 'Right',
          previousClubs: typeof previousClubs === 'string' ? previousClubs : 'Local Grassroots',
          guardianName,
          guardianContact,
          dataProcessingConsent: Boolean(dataProcessingConsent),
          medicalConsent: Boolean(medicalConsent),
        });
        store.recordAuditLog({
          organisationId: access.club.organisationId || `org_${clubId}`,
          clubId,
          userId: access.userId,
          actorName: req.authUser!.email,
          action: `Registered academy player ${created.name} (${created.ageGroup})`,
        });
        return created;
      });
      res.status(201).json({ player: profile });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to register player.' });
    }
  });

  router.post('/clubs/:clubId/academy/assessments', requireAuthMiddleware, (req: AuthenticatedRequest, res: Response) => {
    const { clubId } = req.params;
    const access = verifyClubAccess(req, res, clubId, ASSESSMENT_WRITE_ROLES);
    if (!access) return;

    const { playerId, criteriaScores, positionScores, notes, potentialProjection, evidenceUrl } =
      req.body ?? {};
    if (!playerId || !criteriaScores) {
      res.status(400).json({ error: 'playerId and criteriaScores are required.' });
      return;
    }

    try {
      const result = store.mutate(() => {
        const resObj = store.createServerAssessment({
          clubId,
          playerId,
          criteriaScores,
          positionScores: positionScores ?? {},
          notes: typeof notes === 'string' ? notes : '',
          potentialProjection: Number(potentialProjection ?? 78),
          evaluatorName: req.authUser!.email,
          evidenceUrl,
        });
        store.recordAuditLog({
          organisationId: access.club.organisationId || `org_${clubId}`,
          clubId,
          userId: access.userId,
          actorName: req.authUser!.email,
          action: `Saved v${resObj.snapshot.frameworkVersion} assessment for ${resObj.player.name} (${resObj.snapshot.totalScore}/100)`,
        });
        return resObj;
      });
      res.status(201).json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to save assessment.' });
    }
  });

  router.post('/clubs/:clubId/academy/framework-weights', requireAuthMiddleware, (req: AuthenticatedRequest, res: Response) => {
    const { clubId } = req.params;
    const access = verifyClubAccess(req, res, clubId, WEIGHT_ADMIN_ROLES);
    if (!access) return;

    const { positionGroup, weights } = req.body ?? {};
    if (!positionGroup || !weights) {
      res.status(400).json({ error: 'positionGroup and weights are required.' });
      return;
    }

    try {
      const version = store.mutate(() => {
        const ver = store.updateFrameworkWeightsVersion({
          clubId,
          positionGroup: positionGroup as PositionFrameworkGroup,
          weights: weights as PillarWeights,
          actorName: req.authUser!.email,
        });
        store.recordAuditLog({
          organisationId: access.club.organisationId || `org_${clubId}`,
          clubId,
          userId: access.userId,
          actorName: req.authUser!.email,
          action: `Created assessment framework ${ver.positionGroup} v${ver.versionNumber} (historical assessments preserved)`,
        });
        return ver;
      });
      res.status(201).json({ version });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid framework weights.' });
    }
  });

  router.post('/clubs/:clubId/academy/idps', requireAuthMiddleware, (req: AuthenticatedRequest, res: Response) => {
    const { clubId } = req.params;
    const access = verifyClubAccess(req, res, clubId, ASSESSMENT_WRITE_ROLES);
    if (!access) return;

    const { playerId, periodType, periodLabel, coachComments, playerFeedback, completionStatus, priorities, objectivesStatus } =
      req.body ?? {};
    if (!playerId) {
      res.status(400).json({ error: 'playerId is required.' });
      return;
    }

    try {
      const player = store.mutate(() => {
        const updated = store.saveIdpUpdate({
          clubId,
          playerId,
          periodType: periodType || '8_WEEKS',
          periodLabel,
          coachComments: typeof coachComments === 'string' ? coachComments : '',
          playerFeedback,
          completionStatus,
          priorities: Array.isArray(priorities) ? priorities : [],
          objectivesStatus,
          approverName: req.authUser!.email,
        });
        store.recordAuditLog({
          organisationId: access.club.organisationId || `org_${clubId}`,
          clubId,
          userId: access.userId,
          actorName: req.authUser!.email,
          action: `Updated ${periodType || '8_WEEKS'} IDP for ${updated.name}`,
        });
        return updated;
      });
      res.json({ player });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to update IDP.' });
    }
  });

  router.post('/clubs/:clubId/academy/sessions', requireAuthMiddleware, (req: AuthenticatedRequest, res: Response) => {
    const { clubId } = req.params;
    const access = verifyClubAccess(req, res, clubId, [
      'OWNER',
      'ACADEMY_DIRECTOR',
      'TECHNICAL_DIRECTOR',
      'HEAD_COACH',
      'ASSISTANT_COACH',
    ]);
    if (!access) return;

    const { session } = req.body ?? {};
    if (!session || !session.title) {
      res.status(400).json({ error: 'Valid training session payload is required.' });
      return;
    }

    store.mutate(() => {
      store.addTrainingSession(clubId, session);
      store.recordAuditLog({
        organisationId: access.club.organisationId || `org_${clubId}`,
        clubId,
        userId: access.userId,
        actorName: req.authUser!.email,
        action: `Logged training session "${session.title}"`,
      });
    });

    res.status(201).json({ ok: true, session });
  });

  router.post('/clubs/:clubId/academy/medical', requireAuthMiddleware, (req: AuthenticatedRequest, res: Response) => {
    const { clubId } = req.params;
    const access = verifyClubAccess(req, res, clubId, MEDICAL_ALLOWED_ROLES);
    if (!access) return;

    const { playerId, injuryStatus, medicalNoteRestricted, recoveryPct } = req.body ?? {};
    if (!playerId) {
      res.status(400).json({ error: 'playerId is required.' });
      return;
    }

    const record = store.mutate((state) => {
      const ws = state.clubWorkspaces[clubId];
      if (!ws) throw new Error('Club workspace not found');
      const player = ws.academyPlatform.players.find((p) => p.id === playerId);
      if (!player) throw new Error('Player not found');

      player.wellness = {
        ...player.wellness,
        injuryStatus: injuryStatus || player.wellness.injuryStatus,
        medicalNoteRestricted:
          typeof medicalNoteRestricted === 'string'
            ? medicalNoteRestricted
            : player.wellness.medicalNoteRestricted,
        recoveryPct:
          typeof recoveryPct === 'number'
            ? Math.max(0, Math.min(100, recoveryPct))
            : player.wellness.recoveryPct,
      };

      const entry = {
        id: nextId('med'),
        clubId,
        playerId,
        injuryStatus: player.wellness.injuryStatus,
        medicalNoteRestricted: player.wellness.medicalNoteRestricted,
        recoveryPct: player.wellness.recoveryPct,
        recordedBy: req.authUser!.email,
        recordedAt: new Date().toISOString(),
      };
      ws.medicalRecords.unshift(entry);
      store.recordAuditLog({
        organisationId: access.club.organisationId || `org_${clubId}`,
        clubId,
        userId: access.userId,
        actorName: req.authUser!.email,
        action: `Updated confidential sports-science medical record for ${player.name}`,
      });
      return entry;
    });

    res.status(201).json({ record });
  });

  router.get('/clubs/:clubId/academy/export', requireAuthMiddleware, (req: AuthenticatedRequest, res: Response) => {
    const { clubId } = req.params;
    const access = verifyClubAccess(req, res, clubId);
    if (!access) return;

    const includeSensitive = req.query.includeSensitive === 'true';
    const csv = store.mutate(() => {
      const out = store.exportRedactedCsv(clubId, access.membership.role, includeSensitive);
      store.recordAuditLog({
        organisationId: access.club.organisationId || `org_${clubId}`,
        clubId,
        userId: access.userId,
        actorName: req.authUser!.email,
        action: `Exported academy CSV (${access.membership.role === 'OWNER' && includeSensitive ? 'Full' : 'Minor-PII Redacted'})`,
      });
      return out;
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.send(csv);
  });

  router.get('/clubs/:clubId/audit-logs', requireAuthMiddleware, (req: AuthenticatedRequest, res: Response) => {
    const { clubId } = req.params;
    const access = verifyClubAccess(req, res, clubId, ['OWNER', 'ACADEMY_DIRECTOR', 'TECHNICAL_DIRECTOR']);
    if (!access) return;

    const logs = store.read().auditLogs.filter((l) => l.clubId === clubId);
    res.json({ logs });
  });

  router.post('/clubs/:clubId/subscription', requireAuthMiddleware, (req: AuthenticatedRequest, res: Response) => {
    const { clubId } = req.params;
    const access = verifyClubAccess(req, res, clubId, ['OWNER']);
    if (!access) return;

    const { plan } = req.body ?? {};
    if (plan !== 'STARTER' && plan !== 'PRO' && plan !== 'ENTERPRISE') {
      res.status(400).json({ error: 'Invalid subscription plan code.' });
      return;
    }

    const updatedOrg = store.mutate((state) => {
      const org = state.organisations.find((o) => o.id === access.club.organisationId);
      if (org) {
        org.subscriptionPlan = plan;
      }
      store.recordAuditLog({
        organisationId: access.club.organisationId || `org_${clubId}`,
        clubId,
        userId: access.userId,
        actorName: req.authUser!.email,
        action: `Updated club subscription plan to ${plan}`,
      });
      return org;
    });

    const typedPlan = plan as 'STARTER' | 'PRO' | 'ENTERPRISE';
    res.json({ organisation: updatedOrg, planInfo: SUBSCRIPTION_PLANS[typedPlan] });
  });

  /* ============================================================================
   * 6 SPECIALIZED SERVER-SIDE GEMINI AI ASSISTANTS (gemini-4-hydrogen)
   * ========================================================================== */
  const handleAiAssistantRequest = async (
    req: AuthenticatedRequest,
    res: Response,
    assistantType: AiAssistantType
  ) => {
    try {
      const { question, role, clubId, clubName, contextData } = req.body ?? {};
      if (!question || typeof question !== 'string' || !question.trim()) {
        res.status(400).json({ error: 'Please provide a question for the Football Intelligence Assistant.' });
        return;
      }

      if (clubId && req.authUser) {
        const membership = store.getMembershipForClub(req.authUser.sub, clubId);
        if (!membership) {
          res.status(403).json({ error: 'Tenant violation: not a member of the requested club.' });
          return;
        }
        if (assistantType === 'SPORTS_SCIENCE' && !MEDICAL_ALLOWED_ROLES.includes(membership.role)) {
          res.status(403).json({
            error: 'Sports Science Assistant restricted to Owner, Academy Director, or Sports Scientist.',
          });
          return;
        }
      } else if (
        assistantType === 'SPORTS_SCIENCE' &&
        role &&
        !MEDICAL_ALLOWED_ROLES.includes(role as AcademyRole)
      ) {
        res.status(403).json({
          error: 'Sports Science Assistant restricted to Owner, Academy Director, or Sports Scientist.',
        });
        return;
      }

      const ai = createAiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured. Add your Gemini API key in Settings > Secrets to enable the AI Football Intelligence Assistant.',
        });
        return;
      }

      const specialistGuide = ASSISTANT_ROLE_PROMPTS[assistantType] ?? ASSISTANT_ROLE_PROMPTS.ACADEMY_DIRECTOR;
      const systemInstruction = `You are the ${assistantType.replace(/_/g, ' ')} AI Assistant for ${clubName || 'Club Academy'}.
Specialist Scope: ${specialistGuide}
Current User Role: ${role || 'ACADEMY_DIRECTOR'}.

STRICT OPERATING RULES:
1. Use ONLY the actual recorded data supplied in the JSON context below. NEVER fabricate player statistics, test scores, injuries, or match results.
2. Explicitly separate your response into clear sections:
   - **Measured Evidence** (cite exact 100-point scores, sub-category totals, match stats, sprint/agility metrics, attendance %)
   - **Coach Observations** (qualitative observations recorded by coaches)
   - **Missing / Unrecorded Information** (highlight any gaps such as missing video links, unlogged matches, or unassessed secondary positions)
   - **Recommended Actions** (explain WHY each drill or recommendation fits recorded weaknesses and age stage)
3. Youth safeguarding: never apply senior standards to U8–U16 players, and never make autonomous selection, promotion, or release decisions — explicitly state that human Technical Director / Academy Director approval is required.
4. Never ask for or output minor PII (home address, DOB, phone).`;

      const prompt = `RECORDED CLUB & ACADEMY DATA (JSON):\n${JSON.stringify(contextData ?? {}, null, 2)}\n\nUSER QUESTION:\n${question.trim()}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const answer = response.text?.trim();
      if (!answer) {
        res.status(502).json({ error: 'Gemini returned an empty response.' });
        return;
      }

      store.mutate((state) => {
        state.aiRequestLogs.unshift({
          id: nextId('ai'),
          organisationId: clubId || 'local',
          userId: req.authUser?.sub || 'local_session',
          assistantType,
          createdAt: new Date().toISOString(),
          summary: `${assistantType} query (${question.trim().slice(0, 48)})`,
        });
        state.aiRequestLogs = state.aiRequestLogs.slice(0, 200);
      });

      res.json({
        answer,
        assistantType,
        model: 'gemini-4-hydrogen',
        generatedAt: new Date().toISOString(),
      });
    } catch (err: unknown) {
      const errorObj = err as { status?: number; message?: string };
      const status = typeof errorObj?.status === 'number' && errorObj.status >= 400 ? errorObj.status : 500;
      res.status(status).json({
        error: errorObj?.message || 'Failed to query the AI Football Intelligence Assistant.',
      });
    }
  };

  router.use('/multiplayer', createMultiplayerRouter());

  router.post('/ai/assistant/:assistantType', async (req: AuthenticatedRequest, res: Response) => {
    const token = extractBearerToken(req);
    if (token) {
      const verified = verifyAuthToken(token);
      if (verified) {
        req.authUser = verified;
      } else {
        const fbUser = await verifyFirebaseBearerToken(token);
        if (fbUser) {
          req.authUser = {
            sub: fbUser.uid,
            email: fbUser.email || '',
            iat: Math.floor(Date.now() / 1000),
            exp: Math.floor(Date.now() / 1000) + 3600,
          };
        }
      }
    }
    const rawType = req.params.assistantType?.toUpperCase() as AiAssistantType;
    if (!ASSISTANT_ROLE_PROMPTS[rawType]) {
      res.status(400).json({ error: `Unknown AI assistant type: ${req.params.assistantType}` });
      return;
    }
    void handleAiAssistantRequest(req, res, rawType);
  });

  // Backwards-compatible unified endpoint
  router.post('/ai/assistant', async (req: AuthenticatedRequest, res: Response) => {
    const token = extractBearerToken(req);
    if (token) {
      const verified = verifyAuthToken(token);
      if (verified) {
        req.authUser = verified;
      } else {
        const fbUser = await verifyFirebaseBearerToken(token);
        if (fbUser) {
          req.authUser = {
            sub: fbUser.uid,
            email: fbUser.email || '',
            iat: Math.floor(Date.now() / 1000),
            exp: Math.floor(Date.now() / 1000) + 3600,
          };
        }
      }
    }
    const requestedType = (req.body?.assistantType as AiAssistantType) || 'ACADEMY_DIRECTOR';
    const validType = ASSISTANT_ROLE_PROMPTS[requestedType] ? requestedType : 'ACADEMY_DIRECTOR';
    void handleAiAssistantRequest(req, res, validType);
  });

  return router;
}
