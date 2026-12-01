import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  ArrowLeftRight,
  Award,
  Box,
  Building2,
  Check,
  ChevronDown,
  Copy,
  Globe,
  GraduationCap,
  Home,
  LayoutGrid,
  LogOut,
  MessageSquare,
  Music,
  Pause,
  Play,
  Receipt,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AcademyIntelligenceView } from './components/AcademyIntelligenceView';
import { BrotherTradeDesk } from './components/BrotherTradeDesk';
import { ClubCrest } from './components/ClubCrest';
import { ClubHqSubTab, ClubHqView } from './components/ClubHqView';
import { LeagueView, MaverickView } from './components/LeagueAndMaverickViews';
import { BrotherClubDraft, LeagueSetup } from './components/LeagueSetup';
import { MatchArenaModal, MatchCompletionPayload } from './components/MatchArenaModal';
import { MultiplayerLobby } from './components/MultiplayerLobby';
import { OverviewView } from './components/OverviewView';
import { PitchFormationBoard } from './components/PitchFormationBoard';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { SeasonEndModal } from './components/SeasonEndModal';
import { Stadium3DView } from './components/Stadium3DView';
import { TitleScreen } from './components/TitleScreen';
import { TransferMarketView } from './components/TransferMarketView';
import { createInitialAcademyPlatform } from './data/academyData';
import {
  autoPickStartingXI,
  calculatePlayerValue,
  CREST_IMAGE_PRESETS,
  createAiClubs,
  emptyAcademyEarnings,
  emptySpendBreakdown,
  FACILITY_META,
  generateDoubleRoundRobinFixtures,
  generatePlayer,
  generateStarterAcademy,
  generateStarterSquad,
  generateTransferMarket,
  MAX_ACADEMY_SLOTS,
  MAX_FIRST_TEAM_SLOTS,
  MAX_STAFF_SLOTS,
  nextId,
} from './data/generator';
import {
  advanceChampionsCupBracket,
  appendAcademyLedger,
  applyClubExpense,
  applyCupMatchOutcomeToClubs,
  applyMatchOutcomeToClubs,
  buildRivalrySnapshot,
  calculateAcademyLoanTerms,
  calculateAcademyProspectSaleValue,
  checkSponsorObjectiveMet,
  cupTieToFixture,
  evaluateSeasonEndAndAdvance,
  getAcademyDirectorStats,
  initializeChampionsCup,
  resolveCupTieWinner,
  simulateMatchInstant,
  sortLeagueTable,
} from './engine/simulation';
import { auth } from './lib/firebase';
import {
  commitMultiplayerAction,
  ensureLiveBrotherDerbySession,
  fetchRoomForJoinOrReconnect,
  subscribeToMyPrivateClub,
  subscribeToRoom,
  subscribeToRoomMember,
  updateMyPresence,
} from './lib/firestoreSync';
import {
  mergeCupMatchSettlementIntoRoom,
  mergeMatchSettlementIntoRoom,
  mergeSimAiMatchesIntoRoom,
} from './lib/roomSyncHelpers';
import {
  AcademyLoanDeal,
  AcademyPlatformState,
  AcademyPlayerProfile,
  ActiveTab,
  ChampionsCupTie,
  Club,
  FacilityKey,
  Fixture,
  GameState,
  LeagueConfig,
  MaverickAward,
  Player,
  Position,
  PositionDetail,
  SponsorDeal,
  StaffMember,
  TicketTier,
} from './types/game';
import {
  ClubPrivateDoc,
  ClubPrivateStatePayload,
  clubToPublicSummary,
  LiveMatchSession,
  MatchSettlementRecord,
  MultiplayerRoomDoc,
  publicSummaryToMaskedClub,
  RoomLeagueData,
  RoomMemberDoc,
} from './types/multiplayer';
import { soundEngine } from './utils/audio';
import {
  resolveTeamMusicSlot,
  TEAM_MUSIC_TRACKS,
  TeamMusicTrackId,
  teamMusicEngine,
} from './utils/teamMusicEngine';

const STORAGE_KEY = 'pitch_dynasty_save_v1';
const SESSION_ROOM_KEY = 'pitch_dynasty_active_room';

function mapPositionDetailToSenior(pos: PositionDetail): Position {
  if (pos === 'GK') return 'GK';
  if (pos === 'CB' || pos === 'FB') return 'DEF';
  if (pos === 'CDM' || pos === 'CM' || pos === 'CAM') return 'MID';
  return 'FWD';
}

function normalizeSavedState(raw: GameState): GameState {
  const normalizedClubs = raw.clubs.map((c) => {
    let crestImageUrl = c.crestImageUrl;
    if (!crestImageUrl && c.isHuman) {
      const lower = c.name.toLowerCase();
      if (lower.includes('crimson')) crestImageUrl = CREST_IMAGE_PRESETS.CRIMSON_KINGS;
      else if (lower.includes('apex')) crestImageUrl = CREST_IMAGE_PRESETS.APEX_ROVERS;
      else if (lower.includes('rapid') || c.brotherSlot === 3) {
        crestImageUrl = CREST_IMAGE_PRESETS.RAPID_FC;
      }
    }
    return {
      ...c,
      crestImageUrl,
      ticketTier: c.ticketTier ?? 'STANDARD',
      investorEquityShare: c.investorEquityShare ?? 0,
      investmentsUsedThisSeason: c.investmentsUsedThisSeason ?? 0,
      freeTrialUsedMatchweek: c.freeTrialUsedMatchweek ?? 0,
      academySquad: c.academySquad ?? [],
      loanedAcademyPlayers: c.loanedAcademyPlayers ?? [],
      academyEarnings: c.academyEarnings ?? emptyAcademyEarnings(),
      academyLedger: c.academyLedger ?? [],
      spendBreakdown: c.spendBreakdown ?? emptySpendBreakdown(),
      expenseLedger: c.expenseLedger ?? [],
      ovrTrophies: c.ovrTrophies ?? 0,
      cupTrophies: c.cupTrophies ?? 0,
    };
  });

  const existingHistory = raw.rivalryHistory ?? [];
  const seededSnap =
    existingHistory.length === 0
      ? buildRivalrySnapshot(
          normalizedClubs,
          raw.config.seasonNumber,
          raw.currentMatchweek,
          `S${raw.config.seasonNumber} Start`
        )
      : null;

  const human2Id =
    normalizedClubs.find((c) => c.brotherSlot === 2)?.id ??
    normalizedClubs.find((c) => c.isHuman)?.id ??
    'human_2';

  return {
    ...raw,
    clubs: normalizedClubs,
    rivalryHistory: seededSnap ? [seededSnap] : existingHistory,
    academyPlatform: raw.academyPlatform ?? createInitialAcademyPlatform(human2Id),
    championsCup:
      raw.championsCup ?? initializeChampionsCup(normalizedClubs, raw.config.seasonNumber),
  };
}

export default function App() {
  const [initialInviteRoom] = useState<string>(() => {
    try {
      return new URLSearchParams(window.location.search).get('room')?.trim().toUpperCase() || '';
    } catch {
      return '';
    }
  });

  const [savedGame, setSavedGame] = useState<GameState | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return normalizeSavedState(JSON.parse(raw) as GameState);
    } catch {
      return null;
    }
  });

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [game, setGame] = useState<GameState | null>(null);
  const [screen, setScreen] = useState<'TITLE' | 'SETUP' | 'MULTIPLAYER' | 'PLAYING'>(
    initialInviteRoom ? 'MULTIPLAYER' : 'TITLE'
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>('OVERVIEW');
  const [clubHqSubTab, setClubHqSubTab] = useState<ClubHqSubTab>('STADIUM');
  const [matchQueue, setMatchQueue] = useState<Fixture[]>([]);
  const [pausedModal, setPausedModal] = useState(false);
  const [showExpenseLedger, setShowExpenseLedger] = useState(false);
  const [muted, setMuted] = useState(false);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(() => soundEngine.voiceEnabled);
  const [musicSlotOverride, setMusicSlotOverride] = useState<TeamMusicTrackId | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [toast, setToast] = useState<{ title: string; detail: string; isMaverick?: boolean } | null>(
    null
  );

  // Live Multiplayer State
  const [mpRoomCode, setMpRoomCode] = useState<string | null>(null);
  const [mpClubId, setMpClubId] = useState<string | null>(null);
  const [mpRoom, setMpRoom] = useState<MultiplayerRoomDoc | null>(null);
  const [mpPrivateDoc, setMpPrivateDoc] = useState<ClubPrivateDoc | null>(null);
  const [mpMembers, setMpMembers] = useState<Record<string, RoomMemberDoc>>({});
  const [mpSyncError, setMpSyncError] = useState<string | null>(null);
  const [activeSharedMatch, setActiveSharedMatch] = useState<LiveMatchSession | null>(null);
  const [dismissedSeasonSummary, setDismissedSeasonSummary] = useState<number>(0);
  const reconcilingRef = useRef(false);
  const launchingMatchRef = useRef(false);
  const autoReconnectTriedRef = useRef(false);

  const isMultiplayer = Boolean(mpRoomCode && mpClubId && firebaseUser);

  const showToast = useCallback((title: string, detail: string, isMaverick = false) => {
    setToast({ title, detail, isMaverick });
    window.setTimeout(() => {
      setToast((curr) => (curr?.title === title ? null : curr));
    }, 4500);
  }, []);

  const formatSyncError = useCallback((err: unknown): string => {
    const raw = err instanceof Error ? err.message : String(err || '');
    const lower = raw.toLowerCase();
    if (lower.includes('quota exceeded') || lower.includes('resource-exhausted')) {
      return 'Firestore daily free-tier quota exceeded. Quota resets tomorrow (check the Spark plan column under Enterprise edition at https://firebase.google.com/pricing#cloud-firestore), or play Local Pass & Play offline.';
    }
    if (lower.includes('client is offline')) {
      return 'Unable to reach Cloud Firestore (offline or quota backoff). Please check your connection or switch to Local Pass & Play.';
    }
    return 'Cloud room sync interrupted. Please check your connection or return to the Multiplayer Hub.';
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setFirebaseUser(u);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Reconnect smoothly on refresh if sessionStorage holds an active multiplayer room (single attempt)
  useEffect(() => {
    if (!authReady || !firebaseUser || mpRoomCode || initialInviteRoom || autoReconnectTriedRef.current) {
      return;
    }
    autoReconnectTriedRef.current = true;
    try {
      const raw = sessionStorage.getItem(SESSION_ROOM_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { roomCode?: string; clubId?: string };
      if (!parsed?.roomCode || !parsed?.clubId) return;
      fetchRoomForJoinOrReconnect(parsed.roomCode)
        .then((room) => {
          if (room && room.status === 'ACTIVE' && room.memberUids.includes(firebaseUser.uid)) {
            setMpSyncError(null);
            setMpRoomCode(room.roomCode);
            setMpClubId(parsed.clubId!);
            setScreen('PLAYING');
          }
        })
        .catch((err) => {
          const msg = formatSyncError(err);
          setMpSyncError(msg);
          showToast('Cloud Room Paused', msg);
        });
    } catch {
      // Ignore invalid session cache
    }
  }, [authReady, firebaseUser, mpRoomCode, initialInviteRoom, formatSyncError, showToast]);

  // Live Firestore subscriptions when in an active Multiplayer room
  useEffect(() => {
    if (!mpRoomCode || !mpClubId || !firebaseUser) return;

    const unsubRoom = subscribeToRoom(
      mpRoomCode,
      (room) => {
        setMpSyncError(null);
        setMpRoom(room);
      },
      (err) => {
        setMpSyncError(formatSyncError(err));
      }
    );
    const unsubPriv = subscribeToMyPrivateClub(
      mpRoomCode,
      mpClubId,
      (priv) => {
        setMpPrivateDoc(priv);
      },
      (err) => {
        setMpSyncError(formatSyncError(err));
      }
    );

    void updateMyPresence(mpRoomCode, firebaseUser, true);
    const onVisibility = () => {
      void updateMyPresence(mpRoomCode, firebaseUser, document.visibilityState === 'visible');
    };
    const onUnload = () => {
      void updateMyPresence(mpRoomCode, firebaseUser, false);
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('beforeunload', onUnload);

    return () => {
      unsubRoom();
      unsubPriv();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('beforeunload', onUnload);
      void updateMyPresence(mpRoomCode, firebaseUser, false);
    };
  }, [mpRoomCode, mpClubId, firebaseUser, formatSyncError]);

  // Live member presence subscriptions
  useEffect(() => {
    if (!mpRoomCode || !mpRoom?.memberUids?.length) return;
    const unsubs = mpRoom.memberUids.map((uid) =>
      subscribeToRoomMember(
        mpRoomCode,
        uid,
        (member) => {
          if (member) {
            setMpMembers((prev) => ({ ...prev, [uid]: member }));
          }
        },
        () => {
          // Non-fatal member presence read failure
        }
      )
    );
    return () => {
      unsubs.forEach((u) => u());
    };
  }, [mpRoomCode, mpRoom?.memberUids.join(',')]);

  // Auto-save local single-device game state
  useEffect(() => {
    if (!game || isMultiplayer) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(game));
      setSavedGame(game);
    } catch {
      // Ignore storage quota errors
    }
  }, [game, isMultiplayer]);

  // Global keyboard shortcuts (M to mute, Esc to pause)
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'SELECT'
      ) {
        return;
      }
      if (e.key.toLowerCase() === 'm') {
        const nextMuted = !soundEngine.muted;
        soundEngine.muted = nextMuted;
        teamMusicEngine.setGlobalMuted(nextMuted);
        setMuted(nextMuted);
      } else if (e.key === 'Escape' && screen === 'PLAYING' && matchQueue.length === 0) {
        setPausedModal((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [screen, matchQueue.length]);

  // Reconcile incoming settled matches, accepted trades, and season advances into THIS brother's private vault
  useEffect(() => {
    if (!isMultiplayer || !mpRoom || !mpPrivateDoc || !firebaseUser || !mpRoomCode || !mpClubId) {
      return;
    }
    if (reconcilingRef.current) return;

    const payload = mpPrivateDoc.privateClub;
    let workingClub = payload.club;
    const appliedMatchIds = [...(payload.appliedMatchIds || [])];
    const appliedTradeIds = [...(payload.appliedTradeIds || [])];
    let dirty = false;

    // 1. Incoming settled matches involving my club (e.g. settled on another brother's phone)
    const settledMatches = mpRoom.leagueData.settledMatches || [];
    for (const m of settledMatches) {
      if (
        (m.homeClubId === workingClub.id || m.awayClubId === workingClub.id) &&
        !appliedMatchIds.includes(m.fixtureId)
      ) {
        const isCup = Boolean(m.isCupMatch) || m.fixtureId.startsWith('cup_');
        if (isCup) {
          const cupTie: ChampionsCupTie = {
            id: m.fixtureId,
            round: m.fixtureId.endsWith('_final') ? 'FINAL' : 'SEMIFINAL',
            slot: m.fixtureId.endsWith('_sf2') ? 2 : 1,
            homeClubId: m.homeClubId,
            awayClubId: m.awayClubId,
            played: true,
            homeGoals: m.homeGoals,
            awayGoals: m.awayGoals,
            ...(m.homePenalties !== undefined ? { homePenalties: m.homePenalties } : {}),
            ...(m.awayPenalties !== undefined ? { awayPenalties: m.awayPenalties } : {}),
            winnerClubId: m.winnerClubId,
            events: m.events,
          };
          const [updatedCupClub] = applyCupMatchOutcomeToClubs(
            [workingClub],
            cupTie,
            m.homeGoals,
            m.awayGoals,
            m.winnerClubId || workingClub.id,
            m.goalScorerIds,
            m.assistIds,
            m.season,
            mpRoom.leagueData.championsCup?.prizeAmount ?? 4.5
          );
          if (cupTie.round === 'FINAL' && m.winnerClubId === workingClub.id) {
            soundEngine.playTrophyFanfare();
          }
          workingClub = updatedCupClub;
        } else {
          const fakeFixture: Fixture = {
            id: m.fixtureId,
            matchweek: m.matchweek,
            homeClubId: m.homeClubId,
            awayClubId: m.awayClubId,
            played: true,
            homeGoals: m.homeGoals,
            awayGoals: m.awayGoals,
            events: m.events,
            isBrotherDerby: true,
          };
          const [updated] = applyMatchOutcomeToClubs(
            [workingClub],
            fakeFixture,
            m.homeGoals,
            m.awayGoals,
            m.events,
            [...m.mavericks],
            m.goalScorerIds,
            m.assistIds,
            m.season
          );
          workingClub = updated;
        }
        appliedMatchIds.push(m.fixtureId);
        dirty = true;
      }
    }

    // 2. Accepted Brother Trades where I was the sender (fromClubId) or unapplied receiver
    const offers = mpRoom.leagueData.tradeOffers || [];
    for (const offer of offers) {
      if (offer.status !== 'ACCEPTED' || appliedTradeIds.includes(offer.id)) continue;
      if (offer.fromClubId === workingClub.id) {
        const receivedPlayers: Player[] =
          offer.requestedPlayersSnapshot && offer.requestedPlayersSnapshot.length > 0
            ? offer.requestedPlayersSnapshot
            : [];
        const nextSquad = [
          ...workingClub.squad.filter((p) => !offer.offeredPlayerIds.includes(p.id)),
          ...receivedPlayers,
        ];
        const isBlockbuster =
          offer.offeredPlayerIds.length + offer.requestedPlayerIds.length >= 2;
        workingClub = {
          ...workingClub,
          budget: Number((workingClub.budget + offer.requestedCash).toFixed(2)),
          totalEarned: Number((workingClub.totalEarned + offer.requestedCash).toFixed(2)),
          squad: nextSquad,
          startingIds: autoPickStartingXI(nextSquad, workingClub.formation),
          totalTradesCompleted: workingClub.totalTradesCompleted + 1,
          dynastyPoints: workingClub.dynastyPoints + (isBlockbuster ? 25 : 0),
          maverickPoints: workingClub.maverickPoints + (isBlockbuster ? 25 : 0),
          maverickCountThisSeason:
            workingClub.maverickCountThisSeason + (isBlockbuster ? 1 : 0),
        };
        if (offer.offeredCash > 0) {
          workingClub = applyClubExpense(
            workingClub,
            'TRANSFER',
            offer.offeredCash,
            `Brother Trade Cash (${offer.id})`,
            mpRoom.leagueData.config.seasonNumber,
            mpRoom.currentMatchweek
          );
        }
        appliedTradeIds.push(offer.id);
        dirty = true;
        showToast('Brother Trade Finalized!', `Your trade proposal was accepted!`);
      }
    }

    // 3. Completed season end progression triggered on another phone
    const seasonHistory = mpRoom.leagueData.seasonHistory || [];
    for (const rec of [...seasonHistory].reverse()) {
      const marker = `season_end_${rec.season}`;
      if (mpRoom.leagueData.config.seasonNumber > rec.season && !appliedMatchIds.includes(marker)) {
        const myStanding = rec.standings?.find((s) => s.clubId === workingClub.id);
        const rank = myStanding?.rank ?? 4;
        const isChamp = rec.championClubId === workingClub.id;
        const isOvrWinner = rec.ovrTrophyClubId === workingClub.id;
        const totalClubsCount = Math.max(4, rec.standings?.length || mpRoom.leagueData.publicClubs.length);
        const prize = Number(
          Math.max(2.0, (totalClubsCount - rank + 1) * 2.2 + (isChamp ? 4.0 : 0) + (isOvrWinner ? 2.0 : 0)).toFixed(2)
        );

        let sponsorBonusSum = 0;
        workingClub.sponsors.forEach((sp) => {
          if (checkSponsorObjectiveMet(sp, workingClub, rank)) {
            sponsorBonusSum += sp.objectiveBonus;
          }
        });

        const coachGrowthBoost = workingClub.staff.HEAD_COACH ? workingClub.staff.HEAD_COACH.level * 0.4 : 0;
        const trainingBoost = workingClub.facilities.training * 0.65;
        const grownSquad = workingClub.squad.map((p) => {
          const nextAge = p.age + 1;
          let ovrDelta = 0;
          if (nextAge <= 23 && p.ovr < p.potential) {
            ovrDelta = Math.min(
              p.potential - p.ovr,
              Math.max(1, Math.round(1 + trainingBoost * 0.6 + coachGrowthBoost + (p.matchesPlayed > 4 ? 1 : 0)))
            );
          } else if (nextAge <= 27 && p.ovr < p.potential) {
            ovrDelta = Math.min(p.potential - p.ovr, Math.round(0.6 + trainingBoost * 0.3));
          } else if (nextAge >= 33) {
            ovrDelta = -1;
          }
          const nextOvr = Math.max(50, Math.min(95, p.ovr + ovrDelta));
          return {
            ...p,
            age: nextAge,
            ovr: nextOvr,
            pace: Math.min(98, Math.max(35, p.pace + ovrDelta)),
            shooting: Math.min(98, Math.max(30, p.shooting + ovrDelta)),
            passing: Math.min(98, Math.max(35, p.passing + ovrDelta)),
            defending: Math.min(98, Math.max(30, p.defending + ovrDelta)),
            physical: Math.min(98, Math.max(38, p.physical + ovrDelta)),
            stamina: 100,
            form: 1,
            goals: 0,
            assists: 0,
            cleanSheets: 0,
            matchesPlayed: 0,
          };
        });

        let nextAcademy = (workingClub.academySquad || []).map((p) => ({
          ...p,
          age: p.age + 1,
          ovr: p.ovr < p.potential ? p.ovr + (workingClub.facilities.academy >= 3 ? 2 : 1) : p.ovr,
          stamina: 100,
        }));
        if (nextAcademy.length < MAX_ACADEMY_SLOTS) {
          const positions = ['GK', 'DEF', 'MID', 'FWD'] as const;
          const pos = positions[Math.floor(Math.random() * positions.length)];
          const scoutPot = workingClub.staff.CHIEF_SCOUT ? workingClub.staff.CHIEF_SCOUT.level : 0;
          nextAcademy = [
            ...nextAcademy,
            generatePlayer(pos, 55 + workingClub.facilities.academy * 2, {
              ageMin: 16,
              ageMax: 18,
              potentialBoost: workingClub.facilities.academy * 2 + scoutPot,
              isYouth: true,
            }),
          ];
        }

        const finishDynasty = (isChamp ? 100 : rank === 2 ? 55 : rank === 3 ? 30 : 15) + (isOvrWinner ? 50 : 0);
        const totalCashIn = prize + sponsorBonusSum;

        workingClub = {
          ...workingClub,
          budget: Number((workingClub.budget + totalCashIn).toFixed(2)),
          totalEarned: Number((workingClub.totalEarned + totalCashIn).toFixed(2)),
          investmentsUsedThisSeason: 0,
          freeTrialUsedMatchweek: 0,
          trophies: workingClub.trophies + (isChamp ? 1 : 0),
          ovrTrophies: (workingClub.ovrTrophies ?? 0) + (isOvrWinner ? 1 : 0),
          dynastyPoints: workingClub.dynastyPoints + finishDynasty,
          squad: grownSquad,
          academySquad: nextAcademy,
          startingIds: autoPickStartingXI(grownSquad, workingClub.formation),
          sponsors: [],
          leagueStats: { played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0 },
          consecutiveCleanSheets: 0,
          derbyWinsThisSeason: 0,
          maverickCountThisSeason: 0,
          cleanSheetsThisSeason: 0,
        };
        appliedMatchIds.push(marker);
        dirty = true;
      }
    }

    if (!dirty) return;

    const dedupedMatchIds = Array.from(new Set(appliedMatchIds));
    const dedupedTradeIds = Array.from(new Set(appliedTradeIds));

    reconcilingRef.current = true;
    const nextPayload: ClubPrivateStatePayload = {
      ...payload,
      club: workingClub,
      appliedMatchIds: dedupedMatchIds,
      appliedTradeIds: dedupedTradeIds,
    };
    setMpPrivateDoc((prev) => (prev ? { ...prev, privateClub: nextPayload } : prev));
    void commitMultiplayerAction({
      roomCode: mpRoomCode,
      user: firebaseUser,
      actionType: 'RECONCILE_PRIVATE_CLUB',
      myPrivatePayload: nextPayload,
    }).finally(() => {
      reconcilingRef.current = false;
    });
  }, [isMultiplayer, mpRoom, mpPrivateDoc, firebaseUser, mpRoomCode, mpClubId, showToast]);

  // Unified effectiveGame (either synced multiplayer room + my private vault, OR local 3-brother state)
  const effectiveGame: GameState | null = useMemo(() => {
    if (isMultiplayer) {
      if (!mpRoom || !mpPrivateDoc) return null;
      const myPrivateClub = mpPrivateDoc.privateClub.club;
      const aiMap = new Map((mpRoom.leagueData.aiClubsFull || []).map((c) => [c.id, c]));

      const mergedClubs: Club[] = mpRoom.leagueData.publicClubs.map((pc) => {
        if (pc.id === myPrivateClub.id) {
          return myPrivateClub;
        }
        if (!pc.isHuman) {
          return aiMap.get(pc.id) ?? publicSummaryToMaskedClub(pc);
        }
        return publicSummaryToMaskedClub(pc);
      });

      const humanBrothers = mergedClubs.filter((c) => c.isHuman);
      const myBrotherIdx = Math.max(
        0,
        Math.min(2, humanBrothers.findIndex((c) => c.id === myPrivateClub.id))
      ) as 0 | 1 | 2;

      const showSeasonSummary =
        Boolean(mpRoom.leagueData.lastSeasonSummary) &&
        dismissedSeasonSummary !== mpRoom.leagueData.config.seasonNumber;

      return {
        screen: showSeasonSummary ? 'SEASON_END' : 'PLAYING',
        config: mpRoom.leagueData.config,
        clubs: mergedClubs,
        fixtures: mpRoom.leagueData.fixtures,
        currentMatchweek: mpRoom.currentMatchweek,
        totalMatchweeks: mpRoom.totalMatchweeks,
        activeBrotherIndex: myBrotherIdx,
        marketPool: mpRoom.leagueData.marketPool,
        tradeOffers: mpRoom.leagueData.tradeOffers,
        maverickFeed: mpRoom.leagueData.maverickFeed,
        seasonHistory: mpRoom.leagueData.seasonHistory,
        rivalryHistory: mpRoom.leagueData.rivalryHistory,
        lastSeasonSummary: mpRoom.leagueData.lastSeasonSummary,
        academyPlatform: mpPrivateDoc.privateClub.academyPlatform,
        championsCup:
          mpRoom.leagueData.championsCup ??
          initializeChampionsCup(mergedClubs, mpRoom.leagueData.config.seasonNumber),
      };
    }
    return game;
  }, [isMultiplayer, mpRoom, mpPrivateDoc, dismissedSeasonSummary, game]);

  const viewerClubIds = useMemo(() => {
    if (isMultiplayer && mpClubId) {
      return new Set([mpClubId]);
    }
    return undefined;
  }, [isMultiplayer, mpClubId]);

  const handleEnterActiveRoom = useCallback((roomCode: string, clubId: string) => {
    setMpSyncError(null);
    setMpRoomCode(roomCode);
    setMpClubId(clubId);
    setScreen('PLAYING');
    setActiveTab('OVERVIEW');
    try {
      sessionStorage.setItem(SESSION_ROOM_KEY, JSON.stringify({ roomCode, clubId }));
      window.history.replaceState(null, '', `?room=${roomCode}`);
    } catch {
      // Ignore
    }
  }, []);

  const handleLeaveMultiplayer = () => {
    setMpSyncError(null);
    setMpRoomCode(null);
    setMpClubId(null);
    setMpRoom(null);
    setMpPrivateDoc(null);
    setActiveSharedMatch(null);
    setMatchQueue([]);
    try {
      sessionStorage.removeItem(SESSION_ROOM_KEY);
      window.history.replaceState(null, '', window.location.pathname);
    } catch {
      // Ignore
    }
    setScreen('MULTIPLAYER');
  };

  const handleStartLeague = (
    config: LeagueConfig,
    b1Draft: BrotherClubDraft,
    b2Draft: BrotherClubDraft,
    b3Draft: BrotherClubDraft
  ) => {
    const makeHumanClub = (draft: BrotherClubDraft, slot: 1 | 2 | 3): Club => {
      const squad = generateStarterSquad(62);
      return {
        id: `human_${slot}`,
        isHuman: true,
        brotherSlot: slot,
        ownerName: draft.ownerName,
        name: draft.clubName,
        shortCode: draft.shortCode,
        primaryColor: draft.primaryColor,
        secondaryColor: draft.secondaryColor,
        crestId: draft.crestId,
        crestImageUrl: draft.crestImageUrl,
        stadiumName: draft.stadiumName,
        ticketTier: 'STANDARD',
        budget: config.startingBudget,
        totalEarned: config.startingBudget,
        totalSpent: 0,
        spendBreakdown: emptySpendBreakdown(),
        expenseLedger: [],
        investorEquityShare: 0,
        investmentsUsedThisSeason: 0,
        freeTrialUsedMatchweek: 0,
        formation: draft.formation,
        mentality: 'BALANCED',
        startingIds: autoPickStartingXI(squad, draft.formation),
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
    };

    const human1 = makeHumanClub(b1Draft, 1);
    const human2 = makeHumanClub(b2Draft, 2);
    const human3 = makeHumanClub(b3Draft, 3);
    const aiClubs = createAiClubs(Math.max(1, config.totalClubs - 3), 63);
    const allClubs = [human1, human2, human3, ...aiClubs];
    const { fixtures, totalMatchweeks } = generateDoubleRoundRobinFixtures(allClubs);
    const initialSnap = buildRivalrySnapshot(allClubs, config.seasonNumber, 1, 'S1 Start');

    const newState: GameState = {
      screen: 'PLAYING',
      config,
      clubs: allClubs,
      fixtures,
      currentMatchweek: 1,
      totalMatchweeks,
      activeBrotherIndex: 0,
      marketPool: generateTransferMarket(1),
      tradeOffers: [],
      maverickFeed: [],
      seasonHistory: [],
      rivalryHistory: initialSnap ? [initialSnap] : [],
      academyPlatform: createInitialAcademyPlatform(human2.id),
      championsCup: initializeChampionsCup(allClubs, config.seasonNumber),
    };

    setMpRoomCode(null);
    setMpClubId(null);
    setGame(newState);
    setScreen('PLAYING');
    setActiveTab('OVERVIEW');
  };

  const handleContinueSaved = () => {
    if (!savedGame) return;
    setMpRoomCode(null);
    setMpClubId(null);
    setGame(savedGame);
    setScreen('PLAYING');
    setActiveTab('OVERVIEW');
  };

  const brothers = useMemo(() => {
    if (!effectiveGame) return [];
    return effectiveGame.clubs.filter((c) => c.isHuman);
  }, [effectiveGame]);

  const activeClub = brothers[effectiveGame?.activeBrotherIndex ?? 0];
  const brotherClub =
    brothers.find((b) => b.id !== activeClub?.id) ?? brothers[0];
  const nextBrotherIndex = (
    brothers.length > 0 ? ((effectiveGame?.activeBrotherIndex ?? 0) + 1) % brothers.length : 0
  ) as 0 | 1 | 2;
  const nextSwitchBrother = brothers[nextBrotherIndex];

  // 3-Team Background Music Sync
  useEffect(() => {
    teamMusicEngine.attachAutoUnlock();
    return () => {
      teamMusicEngine.stop();
    };
  }, []);

  useEffect(() => {
    setMusicSlotOverride(null);
  }, [activeClub?.id]);

  const activeMusicSlot: TeamMusicTrackId =
    musicSlotOverride ?? resolveTeamMusicSlot(activeClub?.id, activeClub?.brotherSlot);
  const activeMusicMeta = TEAM_MUSIC_TRACKS[activeMusicSlot];

  useEffect(() => {
    teamMusicEngine.setTeamTrack(activeMusicSlot);
    teamMusicEngine.setGlobalMuted(muted);
    if (screen === 'PLAYING' && activeClub) {
      teamMusicEngine.setEnabled(musicEnabled);
    } else {
      teamMusicEngine.stop();
    }
  }, [activeMusicSlot, musicEnabled, muted, screen, activeClub]);

  const commitMyPrivateAndRoom = (
    nextClub: Club,
    actionType: string,
    roomUpdater?: (current: MultiplayerRoomDoc) => {
      currentMatchweek?: number;
      totalMatchweeks?: number;
      leagueData: RoomLeagueData;
    },
    nextAcademy?: AcademyPlatformState
  ) => {
    if (isMultiplayer && mpRoomCode && firebaseUser && mpPrivateDoc) {
      const nextPayload: ClubPrivateStatePayload = {
        ...mpPrivateDoc.privateClub,
        club: nextClub,
        academyPlatform: nextAcademy ?? mpPrivateDoc.privateClub.academyPlatform,
      };
      setMpPrivateDoc((prev) => (prev ? { ...prev, privateClub: nextPayload } : prev));
      void commitMultiplayerAction({
        roomCode: mpRoomCode,
        user: firebaseUser,
        actionType,
        myPrivatePayload: nextPayload,
        roomUpdater,
      });
    } else {
      setGame((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          clubs: prev.clubs.map((c) => (c.id === nextClub.id ? nextClub : c)),
          academyPlatform: nextAcademy ?? prev.academyPlatform,
        };
      });
    }
  };

  const updateClub = (updated: Club) => {
    commitMyPrivateAndRoom(updated, 'UPDATE_CLUB');
  };

  const handleSignPlayer = (player: Player, finalCost: number) => {
    if (!effectiveGame || !activeClub) return;
    if (activeClub.budget < finalCost || activeClub.squad.length >= MAX_FIRST_TEAM_SLOTS) return;

    const isBargainGem = player.potential >= 78 && finalCost <= 3.0;
    let maverickAward: MaverickAward | null = null;
    if (isBargainGem) {
      maverickAward = {
        id: nextId('mav'),
        season: effectiveGame.config.seasonNumber,
        matchweek: effectiveGame.currentMatchweek,
        clubId: activeClub.id,
        clubName: activeClub.name,
        clubColor: activeClub.primaryColor,
        title: 'Bargain Scout',
        description: `Signed ${player.name} (${player.potential} POT) for just $${finalCost.toFixed(2)}M!`,
        points: 20,
        category: 'STRATEGY',
      };
      soundEngine.playMaverickBonus();
      showToast('Maverick Bonus +20 Pts!', maverickAward.description, true);
    } else {
      soundEngine.playDealSigned();
      showToast('Transfer Complete', `${player.name} joined ${activeClub.name} for $${finalCost.toFixed(2)}M`);
    }

    const clubAfterExpense = applyClubExpense(
      activeClub,
      'TRANSFER',
      finalCost,
      `Signed ${player.name} (${player.position}, ${player.ovr} OVR)`,
      effectiveGame.config.seasonNumber,
      effectiveGame.currentMatchweek
    );

    const updatedClub: Club = {
      ...clubAfterExpense,
      squad: [...activeClub.squad, { ...player, boughtFor: finalCost }],
      totalTransfersIn: activeClub.totalTransfersIn + 1,
      dynastyPoints: activeClub.dynastyPoints + (maverickAward ? maverickAward.points : 0),
      maverickPoints: activeClub.maverickPoints + (maverickAward ? maverickAward.points : 0),
      maverickCountThisSeason:
        activeClub.maverickCountThisSeason + (maverickAward ? 1 : 0),
    };

    if (isMultiplayer) {
      commitMyPrivateAndRoom(updatedClub, 'SIGN_PLAYER', (curr) => ({
        leagueData: {
          ...curr.leagueData,
          marketPool: curr.leagueData.marketPool.filter((p) => p.id !== player.id),
          maverickFeed: maverickAward
            ? [maverickAward, ...curr.leagueData.maverickFeed]
            : curr.leagueData.maverickFeed,
        },
      }));
    } else {
      setGame((prev) =>
        prev
          ? {
              ...prev,
              clubs: prev.clubs.map((c) => (c.id === updatedClub.id ? updatedClub : c)),
              marketPool: prev.marketPool.filter((p) => p.id !== player.id),
              maverickFeed: maverickAward ? [maverickAward, ...prev.maverickFeed] : prev.maverickFeed,
            }
          : prev
      );
    }
  };

  const handleSellPlayer = (player: Player) => {
    if (!effectiveGame || !activeClub || activeClub.squad.length <= 13) return;
    const saleFee = Number((player.value * 0.9).toFixed(2));
    soundEngine.playDealSigned();
    showToast('Player Sold', `${player.name} sold for +$${saleFee.toFixed(2)}M`);

    const remainingSquad = activeClub.squad.filter((p) => p.id !== player.id);
    const needsNewXI = activeClub.startingIds.includes(player.id);

    updateClub({
      ...activeClub,
      budget: Number((activeClub.budget + saleFee).toFixed(2)),
      totalEarned: Number((activeClub.totalEarned + saleFee).toFixed(2)),
      squad: remainingSquad,
      startingIds: needsNewXI
        ? autoPickStartingXI(remainingSquad, activeClub.formation)
        : activeClub.startingIds,
    });
  };

  const handleRefreshMarket = () => {
    if (!effectiveGame || !activeClub || activeClub.budget < 0.5) return;
    const updatedClub = applyClubExpense(
      activeClub,
      'SCOUTING',
      0.5,
      'Scout Dossier Refresh (25 targets)',
      effectiveGame.config.seasonNumber,
      effectiveGame.currentMatchweek
    );
    const nextPool = generateTransferMarket(effectiveGame.config.seasonNumber);

    if (isMultiplayer) {
      commitMyPrivateAndRoom(updatedClub, 'REFRESH_MARKET', (curr) => ({
        leagueData: {
          ...curr.leagueData,
          marketPool: nextPool,
        },
      }));
    } else {
      setGame((prev) =>
        prev
          ? {
              ...prev,
              clubs: prev.clubs.map((c) => (c.id === updatedClub.id ? updatedClub : c)),
              marketPool: nextPool,
            }
          : prev
      );
    }
    showToast('Scout Dossier Refreshed', '25 fresh transfer targets have been scouted (-$0.50M).');
  };

  const handleSendTradeOffer = (
    toClubId: string,
    offeredPlayerIds: string[],
    offeredCash: number,
    requestedPlayerIds: string[],
    requestedCash: number,
    note: string
  ) => {
    if (!effectiveGame || !activeClub) return;
    const targetBrother = effectiveGame.clubs.find((c) => c.id === toClubId);
    if (!targetBrother) return;

    const offeredSnapshot = activeClub.squad.filter((p) => offeredPlayerIds.includes(p.id));
    const offer = {
      id: nextId('trd'),
      fromClubId: activeClub.id,
      toClubId: targetBrother.id,
      offeredPlayerIds,
      offeredCash,
      requestedPlayerIds,
      requestedCash,
      offeredPlayersSnapshot: offeredSnapshot,
      status: 'PENDING' as const,
      note,
      createdMatchweek: effectiveGame.currentMatchweek,
    };

    if (isMultiplayer && mpRoomCode && firebaseUser && mpPrivateDoc) {
      void commitMultiplayerAction({
        roomCode: mpRoomCode,
        user: firebaseUser,
        actionType: 'SEND_TRADE_OFFER',
        roomUpdater: (curr) => ({
          leagueData: {
            ...curr.leagueData,
            tradeOffers: [offer, ...curr.leagueData.tradeOffers],
          },
        }),
      });
    } else {
      setGame((prev) =>
        prev ? { ...prev, tradeOffers: [offer, ...prev.tradeOffers] } : prev
      );
    }
    showToast(
      'Trade Proposal Sent',
      isMultiplayer
        ? `Sent to ${targetBrother.name} live!`
        : `Switch to ${targetBrother.ownerName} to review and accept!`
    );
  };

  const handleRespondTradeOffer = (offerId: string, accept: boolean) => {
    if (!effectiveGame || !activeClub) return;
    const offer = effectiveGame.tradeOffers.find((o) => o.id === offerId);
    if (!offer || offer.status !== 'PENDING') return;

    if (!accept) {
      soundEngine.playClick();
      if (isMultiplayer && mpRoomCode && firebaseUser) {
        void commitMultiplayerAction({
          roomCode: mpRoomCode,
          user: firebaseUser,
          actionType: 'REJECT_TRADE_OFFER',
          roomUpdater: (curr) => ({
            leagueData: {
              ...curr.leagueData,
              tradeOffers: curr.leagueData.tradeOffers.map((o) =>
                o.id === offerId ? { ...o, status: 'REJECTED' } : o
              ),
            },
          }),
        });
      } else {
        setGame((prev) =>
          prev
            ? {
                ...prev,
                tradeOffers: prev.tradeOffers.map((o) =>
                  o.id === offerId ? { ...o, status: 'REJECTED' } : o
                ),
              }
            : prev
        );
      }
      showToast('Trade Declined', 'The trade proposal was declined.');
      return;
    }

    const fromClub = effectiveGame.clubs.find((c) => c.id === offer.fromClubId);
    const toClub = effectiveGame.clubs.find((c) => c.id === offer.toClubId);
    if (!fromClub || !toClub) return;

    const isBlockbuster = offer.offeredPlayerIds.length + offer.requestedPlayerIds.length >= 2;
    const newAwards: MaverickAward[] = [];
    if (isBlockbuster) {
      [fromClub, toClub].forEach((c) => {
        newAwards.push({
          id: nextId('mav'),
          season: effectiveGame.config.seasonNumber,
          matchweek: effectiveGame.currentMatchweek,
          clubId: c.id,
          clubName: c.name,
          clubColor: c.primaryColor,
          title: 'Brother Blockbuster Trade',
          description: `Executed a multi-player swap between ${fromClub.name} and ${toClub.name}!`,
          points: 25,
          category: 'TRADE',
        });
      });
      soundEngine.playMaverickBonus();
      showToast('Blockbuster Trade +25 Maverick Pts!', 'Both brothers earned Dynasty bonus points.', true);
    } else {
      soundEngine.playDealSigned();
      showToast('Brother Trade Completed!', `${fromClub.shortCode} & ${toClub.shortCode} finalized a deal.`);
    }

    if (isMultiplayer && mpRoomCode && firebaseUser && mpPrivateDoc) {
      // Acceptor (toClub === activeClub) sends requestedPlayersSnapshot and receives offeredPlayersSnapshot
      const myRequestedPlayers = activeClub.squad.filter((p) =>
        offer.requestedPlayerIds.includes(p.id)
      );
      const incomingOfferedPlayers =
        offer.offeredPlayersSnapshot && offer.offeredPlayersSnapshot.length > 0
          ? offer.offeredPlayersSnapshot
          : [];

      const nextToSquad = [
        ...activeClub.squad.filter((p) => !offer.requestedPlayerIds.includes(p.id)),
        ...incomingOfferedPlayers,
      ];

      let nextToClub: Club = {
        ...activeClub,
        budget: Number((activeClub.budget + offer.offeredCash).toFixed(2)),
        totalEarned: Number((activeClub.totalEarned + offer.offeredCash).toFixed(2)),
        squad: nextToSquad,
        startingIds: autoPickStartingXI(nextToSquad, activeClub.formation),
        totalTradesCompleted: activeClub.totalTradesCompleted + 1,
        dynastyPoints: activeClub.dynastyPoints + (isBlockbuster ? 25 : 0),
        maverickPoints: activeClub.maverickPoints + (isBlockbuster ? 25 : 0),
        maverickCountThisSeason: activeClub.maverickCountThisSeason + (isBlockbuster ? 1 : 0),
      };
      if (offer.requestedCash > 0) {
        nextToClub = applyClubExpense(
          nextToClub,
          'TRANSFER',
          offer.requestedCash,
          `Brother Trade Cash to ${fromClub.shortCode}`,
          effectiveGame.config.seasonNumber,
          effectiveGame.currentMatchweek
        );
      }

      const nextPayload: ClubPrivateStatePayload = {
        ...mpPrivateDoc.privateClub,
        club: nextToClub,
        appliedTradeIds: [...(mpPrivateDoc.privateClub.appliedTradeIds || []), offer.id],
      };
      setMpPrivateDoc((prev) => (prev ? { ...prev, privateClub: nextPayload } : prev));
      void commitMultiplayerAction({
        roomCode: mpRoomCode,
        user: firebaseUser,
        actionType: 'ACCEPT_TRADE_OFFER',
        myPrivatePayload: nextPayload,
        roomUpdater: (curr) => ({
          leagueData: {
            ...curr.leagueData,
            tradeOffers: curr.leagueData.tradeOffers.map((o) =>
              o.id === offerId
                ? { ...o, status: 'ACCEPTED', requestedPlayersSnapshot: myRequestedPlayers }
                : o
            ),
            maverickFeed: [...newAwards, ...curr.leagueData.maverickFeed],
          },
        }),
      });
      return;
    }

    // Local Pass & Play mode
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

    setGame((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        clubs: prev.clubs.map((c) => {
          if (c.id === fromClub.id) {
            let nextClub: Club = {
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
              nextClub = applyClubExpense(
                nextClub,
                'TRANSFER',
                offer.offeredCash,
                `Brother Trade Cash to ${toClub.shortCode}`,
                prev.config.seasonNumber,
                prev.currentMatchweek
              );
            }
            return nextClub;
          }
          if (c.id === toClub.id) {
            let nextClub: Club = {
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
              nextClub = applyClubExpense(
                nextClub,
                'TRANSFER',
                offer.requestedCash,
                `Brother Trade Cash to ${fromClub.shortCode}`,
                prev.config.seasonNumber,
                prev.currentMatchweek
              );
            }
            return nextClub;
          }
          return c;
        }),
        tradeOffers: prev.tradeOffers.map((o) =>
          o.id === offerId ? { ...o, status: 'ACCEPTED' } : o
        ),
        maverickFeed: [...newAwards, ...prev.maverickFeed],
      };
    });
  };

  const handleUpgradeFacility = (key: FacilityKey, cost: number) => {
    if (!effectiveGame || !activeClub || activeClub.budget < cost) return;
    soundEngine.playUpgrade();
    const nextLvl = activeClub.facilities[key] + 1;
    const afterExpense = applyClubExpense(
      activeClub,
      'INFRASTRUCTURE',
      cost,
      `Upgraded ${FACILITY_META[key].name} to Lv.${nextLvl}`,
      effectiveGame.config.seasonNumber,
      effectiveGame.currentMatchweek
    );
    updateClub({
      ...afterExpense,
      totalFacilityUpgrades: activeClub.totalFacilityUpgrades + 1,
      facilities: {
        ...activeClub.facilities,
        [key]: nextLvl,
      },
    });
    showToast('Facility Upgraded!', `${FACILITY_META[key].name} reached Level ${nextLvl} (-$${cost.toFixed(2)}M).`);
  };

  const handleSignSponsor = (sponsor: SponsorDeal) => {
    if (!activeClub) return;
    soundEngine.playDealSigned();
    updateClub({
      ...activeClub,
      budget: Number((activeClub.budget + sponsor.signingBonus).toFixed(2)),
      totalEarned: Number((activeClub.totalEarned + sponsor.signingBonus).toFixed(2)),
      sponsors: [...activeClub.sponsors, sponsor],
    });
    showToast(
      'Sponsor Signed!',
      `${sponsor.name} paid +$${sponsor.signingBonus.toFixed(1)}M signing bonus.`
    );
  };

  const handleHireStaff = (staff: StaffMember) => {
    if (!effectiveGame || !activeClub || activeClub.budget < staff.hireCost) return;
    soundEngine.playDealSigned();
    let afterExpense = applyClubExpense(
      activeClub,
      'STAFF',
      staff.hireCost,
      `Hired ${staff.name} (${staff.specialty})`,
      effectiveGame.config.seasonNumber,
      effectiveGame.currentMatchweek
    );
    if (staff.role === 'ACADEMY_DIRECTOR') {
      afterExpense = appendAcademyLedger(
        afterExpense,
        'DIRECTOR_HIRE',
        -staff.hireCost,
        `Hired Academy Director ${staff.name} (Lv.${staff.level})`,
        effectiveGame.config.seasonNumber,
        effectiveGame.currentMatchweek
      );
    }
    updateClub({
      ...afterExpense,
      staff: {
        ...activeClub.staff,
        [staff.role]: staff,
      },
    });
    showToast('Staff Hired', `${staff.name} joined as ${staff.specialty} (-$${staff.hireCost.toFixed(2)}M).`);
  };

  const handleUpdateStadiumSetup = (stadiumName: string, ticketTier: TicketTier) => {
    if (!activeClub) return;
    updateClub({
      ...activeClub,
      stadiumName,
      ticketTier,
    });
    showToast('Stadium Updated', `${stadiumName} set to ${ticketTier} ticket pricing.`);
  };

  const handleScoutAcademy = (isFreeTrial: boolean) => {
    if (!effectiveGame || !activeClub) return;
    const academyList = activeClub.academySquad || [];
    if (academyList.length >= MAX_ACADEMY_SLOTS) return;
    if (isFreeTrial && activeClub.freeTrialUsedMatchweek === effectiveGame.currentMatchweek) return;
    if (!isFreeTrial && activeClub.budget < 0.5) return;

    const positions: Position[] = ['GK', 'DEF', 'MID', 'FWD'];
    const dirPreferred = activeClub.staff?.ACADEMY_DIRECTOR?.preferredPosition;
    const pos =
      dirPreferred && Math.random() < 0.5
        ? dirPreferred
        : positions[Math.floor(Math.random() * positions.length)];
    const scoutPot = activeClub.staff.CHIEF_SCOUT ? activeClub.staff.CHIEF_SCOUT.level : 0;
    const dirPot = activeClub.staff?.ACADEMY_DIRECTOR
      ? Math.ceil(activeClub.staff.ACADEMY_DIRECTOR.level / 2)
      : 0;
    const prospect = generatePlayer(
      pos,
      (isFreeTrial ? 53 : 56) + activeClub.facilities.academy * 2,
      {
        ageMin: 16,
        ageMax: 18,
        potentialBoost:
          activeClub.facilities.academy * 2 + scoutPot + dirPot + (isFreeTrial ? 2 : 5),
        isYouth: true,
      }
    );

    soundEngine.playDealSigned();
    const baseClub = isFreeTrial
      ? activeClub
      : applyClubExpense(
          activeClub,
          'SCOUTING',
          0.5,
          `Scouted Youth Prospect ${prospect.name}`,
          effectiveGame.config.seasonNumber,
          effectiveGame.currentMatchweek
        );
    updateClub({
      ...baseClub,
      freeTrialUsedMatchweek: isFreeTrial
        ? effectiveGame.currentMatchweek
        : activeClub.freeTrialUsedMatchweek,
      academySquad: [...academyList, prospect],
    });
    showToast(
      isFreeTrial ? 'Free Trial Recruit!' : 'Academy Prospect Signed',
      `${prospect.name} (${prospect.ovr} OVR / ${prospect.potential} POT) joined Youth Academy.`
    );
  };

  const handlePromoteAcademyPlayer = (player: Player) => {
    if (!activeClub || activeClub.squad.length >= MAX_FIRST_TEAM_SLOTS) return;
    soundEngine.playUpgrade();
    updateClub({
      ...activeClub,
      squad: [...activeClub.squad, player],
      academySquad: (activeClub.academySquad || []).filter((p) => p.id !== player.id),
    });
    showToast('Promoted to First Team', `${player.name} promoted to your 17-player squad for $0!`);
  };

  const handleReleaseAcademyPlayer = (playerId: string) => {
    if (!activeClub) return;
    soundEngine.playClick();
    updateClub({
      ...activeClub,
      academySquad: (activeClub.academySquad || []).filter((p) => p.id !== playerId),
    });
  };

  const handleTrainAcademySquad = () => {
    if (!effectiveGame || !activeClub) return;
    const academyList = activeClub.academySquad || [];
    if (academyList.length === 0) {
      showToast('Academy Empty', 'Recruit at least one youth prospect before running a training camp.');
      return;
    }
    const cost = 0.45;
    if (activeClub.budget < cost) {
      showToast('Insufficient Budget', `Need $${cost.toFixed(2)}M for Youth Academy Training Camp.`);
      return;
    }
    const { trainingOvrBoost } = getAcademyDirectorStats(activeClub);
    soundEngine.playUpgrade();
    let afterExpense = applyClubExpense(
      activeClub,
      'TRAINING',
      cost,
      `Youth Academy Training Camp (+${trainingOvrBoost} OVR boost)`,
      effectiveGame.config.seasonNumber,
      effectiveGame.currentMatchweek
    );
    afterExpense = appendAcademyLedger(
      afterExpense,
      'TRAINING',
      -cost,
      `Youth Academy Training Camp (${academyList.length} prospects)`,
      effectiveGame.config.seasonNumber,
      effectiveGame.currentMatchweek
    );
    const boostedAcademy = academyList.map((p) => {
      const nextOvr = Math.min(p.potential, p.ovr + trainingOvrBoost);
      const delta = nextOvr - p.ovr;
      return {
        ...p,
        ovr: nextOvr,
        pace: Math.min(97, p.pace + delta),
        shooting: Math.min(97, p.shooting + delta),
        passing: Math.min(97, p.passing + delta),
        defending: Math.min(97, p.defending + delta),
        physical: Math.min(97, p.physical + delta),
        value: calculatePlayerValue(nextOvr, p.age, p.potential),
        stamina: 100,
      };
    });
    updateClub({
      ...afterExpense,
      academySquad: boostedAcademy,
    });
    showToast(
      'Academy Training Camp Complete!',
      `${academyList.length} prospects gained +${trainingOvrBoost} OVR (-$${cost.toFixed(2)}M).`
    );
  };

  const handleSellAcademyPlayer = (player: Player) => {
    if (!effectiveGame || !activeClub) return;
    const saleFee = calculateAcademyProspectSaleValue(player, activeClub);
    soundEngine.playDealSigned();
    const withCash: Club = {
      ...activeClub,
      budget: Number((activeClub.budget + saleFee).toFixed(2)),
      totalEarned: Number((activeClub.totalEarned + saleFee).toFixed(2)),
      academySquad: (activeClub.academySquad || []).filter((p) => p.id !== player.id),
    };
    const logged = appendAcademyLedger(
      withCash,
      'SALE',
      saleFee,
      `Sold Academy graduate ${player.name} (${player.ovr} OVR)`,
      effectiveGame.config.seasonNumber,
      effectiveGame.currentMatchweek
    );
    updateClub(logged);
    showToast('Academy Graduate Sold!', `${player.name} transferred for +$${saleFee.toFixed(2)}M!`);
  };

  const handleLoanAcademyPlayer = (player: Player) => {
    if (!effectiveGame || !activeClub) return;
    const terms = calculateAcademyLoanTerms(
      player,
      activeClub,
      effectiveGame.currentMatchweek,
      effectiveGame.config.seasonNumber
    );
    const deal: AcademyLoanDeal = {
      id: nextId('loan'),
      player,
      ...terms,
    };
    soundEngine.playDealSigned();
    const withCash: Club = {
      ...activeClub,
      budget: Number((activeClub.budget + terms.loanFee).toFixed(2)),
      totalEarned: Number((activeClub.totalEarned + terms.loanFee).toFixed(2)),
      academySquad: (activeClub.academySquad || []).filter((p) => p.id !== player.id),
      loanedAcademyPlayers: [...(activeClub.loanedAcademyPlayers || []), deal],
    };
    const logged = appendAcademyLedger(
      withCash,
      'LOAN',
      terms.loanFee,
      `Loaned ${player.name} to ${terms.destinationClub} (2 MW)`,
      effectiveGame.config.seasonNumber,
      effectiveGame.currentMatchweek
    );
    updateClub(logged);
    showToast(
      'Youth Loan Agreed!',
      `${player.name} joined ${terms.destinationClub} for +$${terms.loanFee.toFixed(2)}M (+${terms.expectedOvrGain} OVR on return).`
    );
  };

  const handlePlayCupTie = async (tie: ChampionsCupTie) => {
    if (!effectiveGame || !activeClub || matchQueue.length > 0 || launchingMatchRef.current) return;
    if (!tie.homeClubId || !tie.awayClubId || tie.played) return;

    const homeClubObj = effectiveGame.clubs.find((c) => c.id === tie.homeClubId);
    const awayClubObj = effectiveGame.clubs.find((c) => c.id === tie.awayClubId);
    if (!homeClubObj || !awayClubObj) return;

    const involvesHuman = homeClubObj.isHuman || awayClubObj.isHuman;
    const cupFix = cupTieToFixture(tie, effectiveGame.currentMatchweek);

    if (!involvesHuman) {
      // Simulate AI-vs-AI Cup tie instantly
      const res = simulateMatchInstant(
        homeClubObj,
        awayClubObj,
        cupFix,
        effectiveGame.config.seasonNumber
      );
      const resolved = resolveCupTieWinner(
        tie.homeClubId,
        tie.awayClubId,
        res.homeGoals,
        res.awayGoals,
        `${mpRoomCode || 'LOCAL'}::${tie.id}`
      );
      const prizeAmt = effectiveGame.championsCup?.prizeAmount ?? 4.5;

      if (isMultiplayer && mpRoomCode && firebaseUser && mpPrivateDoc) {
        const settlement: MatchSettlementRecord = {
          fixtureId: tie.id,
          season: effectiveGame.config.seasonNumber,
          matchweek: effectiveGame.currentMatchweek,
          homeClubId: tie.homeClubId,
          awayClubId: tie.awayClubId,
          homeGoals: res.homeGoals,
          awayGoals: res.awayGoals,
          events: res.events,
          mavericks: res.mavericks,
          goalScorerIds: res.goalScorerIds,
          assistIds: res.assistIds,
          isCupMatch: true,
          winnerClubId: resolved.winnerClubId,
          ...(resolved.homePenalties !== undefined ? { homePenalties: resolved.homePenalties } : {}),
          ...(resolved.awayPenalties !== undefined ? { awayPenalties: resolved.awayPenalties } : {}),
        };
        await commitMultiplayerAction({
          roomCode: mpRoomCode,
          user: firebaseUser,
          actionType: 'COMPLETE_CUP_TIE',
          myPrivatePayload: mpPrivateDoc.privateClub,
          roomUpdater: (curr) => mergeCupMatchSettlementIntoRoom(curr, settlement),
        });
      } else if (effectiveGame.championsCup) {
        const nextClubs = applyCupMatchOutcomeToClubs(
          effectiveGame.clubs,
          tie,
          res.homeGoals,
          res.awayGoals,
          resolved.winnerClubId,
          res.goalScorerIds,
          res.assistIds,
          effectiveGame.config.seasonNumber,
          prizeAmt
        );
        const nextCup = advanceChampionsCupBracket(
          effectiveGame.championsCup,
          tie.id,
          {
            homeGoals: res.homeGoals,
            awayGoals: res.awayGoals,
            ...(resolved.homePenalties !== undefined ? { homePenalties: resolved.homePenalties } : {}),
            ...(resolved.awayPenalties !== undefined ? { awayPenalties: resolved.awayPenalties } : {}),
            winnerClubId: resolved.winnerClubId,
            events: res.events,
          },
          nextClubs
        );
        setGame((prev) => (prev ? { ...prev, clubs: nextClubs, championsCup: nextCup } : prev));
      }

      const winnerClub = effectiveGame.clubs.find((c) => c.id === resolved.winnerClubId);
      soundEngine.playWhistle();
      showToast(
        `Champions Cup ${tie.round === 'FINAL' ? 'Final' : 'Semifinal'} Result`,
        `${homeClubObj.shortCode} ${res.homeGoals}–${res.awayGoals} ${awayClubObj.shortCode}${
          resolved.homePenalties !== undefined
            ? ` (${resolved.homePenalties}-${resolved.awayPenalties} pens)`
            : ''
        } · ${winnerClub?.name ?? 'Winner'} advances!`
      );
      return;
    }

    if (isMultiplayer && mpRoomCode && firebaseUser) {
      launchingMatchRef.current = true;
      try {
        const isSharedDerby = homeClubObj.isHuman && awayClubObj.isHuman;
        if (isSharedDerby) {
          const res = await ensureLiveBrotherDerbySession({
            roomCode: mpRoomCode,
            user: firebaseUser,
            fixtureId: cupFix.id,
            myClub: activeClub,
          });
          if (res.alreadySettled) {
            showToast(
              'Cup Match Completed',
              'This Champions Cup tie already finished. Syncing bracket now!'
            );
            return;
          }
          if (res.session) {
            setActiveSharedMatch(res.session);
          }
        } else {
          setActiveSharedMatch(null);
        }
        setMatchQueue([cupFix]);
      } finally {
        launchingMatchRef.current = false;
      }
      return;
    }

    setMatchQueue([cupFix]);
  };

  const handleChargeTraining = (amount: number, description: string, boostPlayerName?: string) => {
    if (!effectiveGame || !activeClub) return;
    if (activeClub.budget < amount) {
      showToast('Insufficient Budget', `Need $${amount.toFixed(2)}M for "${description}".`);
      return;
    }
    soundEngine.playUpgrade();
    const afterExpense = applyClubExpense(
      activeClub,
      'TRAINING',
      amount,
      description,
      effectiveGame.config.seasonNumber,
      effectiveGame.currentMatchweek
    );
    const boostedSquad = afterExpense.squad.map((p) => {
      if (boostPlayerName && p.name.toLowerCase().includes(boostPlayerName.toLowerCase())) {
        return {
          ...p,
          stamina: Math.min(100, p.stamina + 8),
          form: Math.min(5, p.form + 1),
        };
      }
      return {
        ...p,
        stamina: Math.min(100, p.stamina + 2),
      };
    });
    updateClub({
      ...afterExpense,
      squad: boostedSquad,
    });
    showToast('Training Funded & Deducted', `${description} (-$${amount.toFixed(2)}M) reflected in top ledger.`);
  };

  const handlePromoteFromAcademyPlatform = (profile: AcademyPlayerProfile) => {
    if (!activeClub) return;
    if (activeClub.squad.length >= MAX_FIRST_TEAM_SLOTS) {
      showToast('First Team Full', `First team already holds ${MAX_FIRST_TEAM_SLOTS} players. Sell a player first.`);
      return;
    }
    const latestAssess = profile.assessments[profile.assessments.length - 1];
    const mappedPos = mapPositionDetailToSenior(profile.primaryPos);
    const baseOvr = Math.min(82, Math.max(58, Math.round((latestAssess?.totalScore ?? 72) * 0.88)));
    const basePot = Math.min(94, Math.max(baseOvr + 6, latestAssess?.potentialProjection ?? 85));
    const generated = generatePlayer(mappedPos, baseOvr, {
      ageMin: Math.max(16, profile.age),
      ageMax: Math.max(16, profile.age),
      isYouth: true,
    });
    const promoted: Player = {
      ...generated,
      id: `prom_${profile.id}_${Date.now()}`,
      name: profile.name,
      nationality: profile.nationality,
      age: Math.max(16, profile.age),
      position: mappedPos,
      ovr: baseOvr,
      potential: basePot,
      isYouthGraduate: true,
    };
    soundEngine.playMaverickBonus();
    updateClub({
      ...activeClub,
      squad: [...activeClub.squad, promoted],
    });
    showToast('Academy Promotion Approved!', `${profile.name} (${baseOvr} OVR / ${basePot} POT) joined ${activeClub.name} First Team!`);
  };

  const handleUpdateAcademyPlatform = (nextPlatform: AcademyPlatformState) => {
    if (!activeClub) return;
    commitMyPrivateAndRoom(activeClub, 'UPDATE_ACADEMY_OS', undefined, nextPlatform);
  };

  const handleTakeInvestment = (
    _packageId: string,
    amount: number,
    equityCost: number,
    title: string
  ) => {
    if (!activeClub) return;
    soundEngine.playDealSigned();
    updateClub({
      ...activeClub,
      budget: Number((activeClub.budget + amount).toFixed(2)),
      totalEarned: Number((activeClub.totalEarned + amount).toFixed(2)),
      investorEquityShare: Number(((activeClub.investorEquityShare || 0) + equityCost).toFixed(2)),
      investmentsUsedThisSeason:
        equityCost > 0
          ? (activeClub.investmentsUsedThisSeason || 0) + 1
          : activeClub.investmentsUsedThisSeason || 0,
    });
    showToast('New Investment Secured!', `${title} injected +$${amount.toFixed(1)}M into ${activeClub.name}.`);
  };

  const handleNavigate = (tab: ActiveTab, hqSubTab?: ClubHqSubTab) => {
    setActiveTab(tab);
    if (hqSubTab) {
      setClubHqSubTab(hqSubTab);
    }
  };

  const advanceMatchweekOrSeason = (latestState: GameState) => {
    if (latestState.currentMatchweek >= latestState.totalMatchweeks) {
      const { nextState } = evaluateSeasonEndAndAdvance(latestState);
      setGame(nextState);
    } else {
      const snap = buildRivalrySnapshot(
        latestState.clubs,
        latestState.config.seasonNumber,
        latestState.currentMatchweek
      );
      const history = latestState.rivalryHistory || [];
      const nextHistory =
        snap && !history.some((h) => h.label === snap.label)
          ? [...history, snap]
          : history;
      setGame({
        ...latestState,
        currentMatchweek: latestState.currentMatchweek + 1,
        rivalryHistory: nextHistory,
      });
    }
  };

  const handlePlayMatchweek = async () => {
    if (!effectiveGame || !activeClub || matchQueue.length > 0 || launchingMatchRef.current) {
      return;
    }

    if (isMultiplayer && mpRoomCode && firebaseUser && mpRoom && mpPrivateDoc) {
      launchingMatchRef.current = true;
      try {
        const mw = mpRoom.currentMatchweek;
        const appliedMatchIds = mpPrivateDoc.privateClub.appliedMatchIds || [];

        // 1. Atomically simulate ONLY unclaimed/AI-vs-AI fixtures in this matchweek if needed
        const claimedSlots = mpRoom.leagueData.claimedSlots || [1, 2, 3];
        const hasPendingAiFix = mpRoom.leagueData.fixtures.some((f) => {
          if (f.matchweek !== mw || f.played) return false;
          const h = mpRoom.leagueData.publicClubs.find((c) => c.id === f.homeClubId);
          const a = mpRoom.leagueData.publicClubs.find((c) => c.id === f.awayClubId);
          const hClaimed =
            Boolean(h?.isHuman) && (Boolean(h?.ownerUid) || claimedSlots.includes(h?.brotherSlot || 0));
          const aClaimed =
            Boolean(a?.isHuman) && (Boolean(a?.ownerUid) || claimedSlots.includes(a?.brotherSlot || 0));
          return !hClaimed && !aClaimed;
        });

        if (hasPendingAiFix) {
          await commitMultiplayerAction({
            roomCode: mpRoomCode,
            user: firebaseUser,
            actionType: 'SIM_AI_MATCHES',
            roomUpdater: (curr) => {
              const sim = mergeSimAiMatchesIntoRoom(curr);
              return {
                currentMatchweek: sim.currentMatchweek,
                totalMatchweeks: sim.totalMatchweeks,
                leagueData: sim.leagueData,
              };
            },
          });
        }

        // 2. Find THIS brother's unplayed match in current matchweek
        const myPendingFix = mpRoom.leagueData.fixtures.find(
          (f) =>
            f.matchweek === mw &&
            !f.played &&
            !appliedMatchIds.includes(f.id) &&
            (f.homeClubId === activeClub.id || f.awayClubId === activeClub.id)
        );

        if (myPendingFix) {
          const homeClubObj = mpRoom.leagueData.publicClubs.find(
            (c) => c.id === myPendingFix.homeClubId
          );
          const awayClubObj = mpRoom.leagueData.publicClubs.find(
            (c) => c.id === myPendingFix.awayClubId
          );
          const isSharedDerby =
            Boolean(myPendingFix.isBrotherDerby) ||
            (Boolean(homeClubObj?.isHuman) && Boolean(awayClubObj?.isHuman));

          if (isSharedDerby) {
            const res = await ensureLiveBrotherDerbySession({
              roomCode: mpRoomCode,
              user: firebaseUser,
              fixtureId: myPendingFix.id,
              myClub: activeClub,
            });
            if (res.alreadySettled) {
              showToast(
                'Brother Derby Completed',
                'This match already finished on your brother’s device. Syncing scoreline now!'
              );
              return;
            }
            if (res.session) {
              setActiveSharedMatch(res.session);
            }
          } else {
            setActiveSharedMatch(null);
          }

          setMatchQueue([myPendingFix]);
          return;
        }

        // 3. My fixture in this matchweek is already played — check if the matchweek or season is ready to advance
        const stillUnplayedClaimed = mpRoom.leagueData.fixtures.some((f) => {
          if (f.matchweek !== mw || f.played) return false;
          const h = mpRoom.leagueData.publicClubs.find((c) => c.id === f.homeClubId);
          const a = mpRoom.leagueData.publicClubs.find((c) => c.id === f.awayClubId);
          const hClaimed =
            Boolean(h?.isHuman) && (Boolean(h?.ownerUid) || claimedSlots.includes(h?.brotherSlot || 0));
          const aClaimed =
            Boolean(a?.isHuman) && (Boolean(a?.ownerUid) || claimedSlots.includes(a?.brotherSlot || 0));
          return hClaimed || aClaimed;
        });

        if (!stillUnplayedClaimed) {
          const actionResult = await commitMultiplayerAction({
            roomCode: mpRoomCode,
            user: firebaseUser,
            actionType: mw >= mpRoom.totalMatchweeks ? 'ADVANCE_SEASON' : 'ADVANCE_MATCHWEEK',
            myPrivatePayload: mpPrivateDoc.privateClub,
            roomUpdater: (curr) => {
              const curMw = curr.currentMatchweek;
              const remainingInMw = curr.leagueData.fixtures.filter(
                (f) => f.matchweek === curMw && !f.played
              );
              if (remainingInMw.length > 0) {
                return {
                  currentMatchweek: curr.currentMatchweek,
                  totalMatchweeks: curr.totalMatchweeks,
                  leagueData: curr.leagueData,
                };
              }
              if (curMw >= curr.totalMatchweeks) {
                const aiMap = new Map(curr.leagueData.aiClubsFull.map((c) => [c.id, c]));
                const clubsForEval: Club[] = curr.leagueData.publicClubs.map((pc) => {
                  if (pc.id === activeClub.id) return activeClub;
                  if (!pc.isHuman) return aiMap.get(pc.id) ?? publicSummaryToMaskedClub(pc);
                  return publicSummaryToMaskedClub(pc);
                });
                const preSeasonState: GameState = {
                  screen: 'PLAYING',
                  config: curr.leagueData.config,
                  clubs: clubsForEval,
                  fixtures: curr.leagueData.fixtures,
                  currentMatchweek: curMw,
                  totalMatchweeks: curr.totalMatchweeks,
                  activeBrotherIndex: 0,
                  marketPool: curr.leagueData.marketPool,
                  tradeOffers: curr.leagueData.tradeOffers,
                  maverickFeed: curr.leagueData.maverickFeed,
                  seasonHistory: curr.leagueData.seasonHistory,
                  rivalryHistory: curr.leagueData.rivalryHistory || [],
                };
                const { summary, nextState } = evaluateSeasonEndAndAdvance(preSeasonState);
                const nextMyClub = nextState.clubs.find((c) => c.id === activeClub.id);
                return {
                  currentMatchweek: nextState.currentMatchweek,
                  totalMatchweeks: nextState.totalMatchweeks,
                  seasonAdvanced: true,
                  nextMyClubAfterSeason: nextMyClub,
                  leagueData: {
                    ...curr.leagueData,
                    config: nextState.config,
                    publicClubs: nextState.clubs.map((c) =>
                      clubToPublicSummary(
                        c,
                        curr.leagueData.publicClubs.find((p) => p.id === c.id)?.ownerUid || ''
                      )
                    ),
                    aiClubsFull: nextState.clubs.filter((c) => !c.isHuman),
                    fixtures: nextState.fixtures,
                    marketPool: nextState.marketPool,
                    tradeOffers: [],
                    maverickFeed: nextState.maverickFeed,
                    seasonHistory: nextState.seasonHistory,
                    rivalryHistory: nextState.rivalryHistory || [],
                    lastSeasonSummary: summary,
                    settledMatches: curr.leagueData.settledMatches || [],
                    liveMatches: {},
                  },
                };
              }

              const snap = buildRivalrySnapshot(
                effectiveGame.clubs,
                curr.leagueData.config.seasonNumber,
                curMw
              );
              const hist = curr.leagueData.rivalryHistory || [];
              return {
                currentMatchweek: curMw + 1,
                totalMatchweeks: curr.totalMatchweeks,
                leagueData: {
                  ...curr.leagueData,
                  rivalryHistory:
                    snap && !hist.some((h) => h.label === snap.label) ? [...hist, snap] : hist,
                },
              };
            },
          });

          if (actionResult.seasonAdvanced && actionResult.nextMyClubAfterSeason) {
            const marker = `season_end_${mpRoom.leagueData.config.seasonNumber}`;
            setMpPrivateDoc((prev) =>
              prev
                ? {
                    ...prev,
                    privateClub: {
                      ...prev.privateClub,
                      club: actionResult.nextMyClubAfterSeason!,
                      appliedMatchIds: Array.from(
                        new Set([...(prev.privateClub.appliedMatchIds || []), marker])
                      ),
                    },
                  }
                : prev
            );
          }
        } else {
          showToast(
            'Waiting for Brother Match',
            'You already played this matchweek! Waiting for your brothers to play theirs.'
          );
        }
      } finally {
        launchingMatchRef.current = false;
      }
      return;
    }

    // Local Single-Device Pass & Play Mode
    const mw = effectiveGame.currentMatchweek;
    const mwFixtures = effectiveGame.fixtures.filter((f) => f.matchweek === mw && !f.played);
    if (mwFixtures.length === 0) {
      advanceMatchweekOrSeason(effectiveGame);
      return;
    }

    const humanIds = new Set(effectiveGame.clubs.filter((c) => c.isHuman).map((c) => c.id));
    const humanFixtures: Fixture[] = [];
    let workingClubs = [...effectiveGame.clubs];
    let workingFixtures = [...effectiveGame.fixtures];
    const newMavs: MaverickAward[] = [];

    mwFixtures.forEach((fix) => {
      const involvesHuman = humanIds.has(fix.homeClubId) || humanIds.has(fix.awayClubId);
      if (involvesHuman) {
        humanFixtures.push(fix);
        return;
      }

      const homeClubObj = workingClubs.find((c) => c.id === fix.homeClubId)!;
      const awayClubObj = workingClubs.find((c) => c.id === fix.awayClubId)!;
      const res = simulateMatchInstant(homeClubObj, awayClubObj, fix, effectiveGame.config.seasonNumber);
      workingClubs = applyMatchOutcomeToClubs(
        workingClubs,
        fix,
        res.homeGoals,
        res.awayGoals,
        res.events,
        res.mavericks,
        res.goalScorerIds,
        res.assistIds,
        effectiveGame.config.seasonNumber
      );
      workingFixtures = workingFixtures.map((wf) =>
        wf.id === fix.id
          ? {
              ...wf,
              played: true,
              homeGoals: res.homeGoals,
              awayGoals: res.awayGoals,
              events: res.events,
            }
          : wf
      );
      newMavs.push(...res.mavericks);
    });

    const updatedState: GameState = {
      ...effectiveGame,
      clubs: workingClubs,
      fixtures: workingFixtures,
      maverickFeed: [...newMavs, ...effectiveGame.maverickFeed],
    };
    setGame(updatedState);

    if (humanFixtures.length > 0) {
      setMatchQueue(humanFixtures);
    } else {
      advanceMatchweekOrSeason(updatedState);
    }
  };

  const handleMatchComplete = async (payload: MatchCompletionPayload) => {
    if (!effectiveGame || !activeClub) return;
    const leagueFix = effectiveGame.fixtures.find((f) => f.id === payload.fixtureId);
    const cupTie = !leagueFix
      ? effectiveGame.championsCup?.ties.find((t) => t.id === payload.fixtureId)
      : undefined;
    const remaining = matchQueue.slice(1);
    setMatchQueue(remaining);
    setActiveSharedMatch(null);

    if (cupTie && cupTie.homeClubId && cupTie.awayClubId) {
      const season = effectiveGame.config.seasonNumber;
      const resolved = resolveCupTieWinner(
        cupTie.homeClubId,
        cupTie.awayClubId,
        payload.homeGoals,
        payload.awayGoals,
        `${mpRoomCode || 'LOCAL'}::${cupTie.id}`
      );
      const winnerClubId = payload.winnerClubId || resolved.winnerClubId;
      const homePenalties = payload.homePenalties ?? resolved.homePenalties;
      const awayPenalties = payload.awayPenalties ?? resolved.awayPenalties;
      const prizeAmount = effectiveGame.championsCup?.prizeAmount ?? 4.5;

      const clubsWithMentality = effectiveGame.clubs.map((c) => {
        if (c.id === cupTie.homeClubId && c.isHuman) return { ...c, mentality: payload.homeMentality };
        if (c.id === cupTie.awayClubId && c.isHuman) return { ...c, mentality: payload.awayMentality };
        return c;
      });
      const updatedClubs = applyCupMatchOutcomeToClubs(
        clubsWithMentality,
        cupTie,
        payload.homeGoals,
        payload.awayGoals,
        winnerClubId,
        payload.goalScorerIds,
        payload.assistIds,
        season,
        prizeAmount
      );

      if (cupTie.round === 'FINAL') {
        soundEngine.playTrophyFanfare();
      }
      const winnerName = updatedClubs.find((c) => c.id === winnerClubId)?.name ?? 'Winner';
      showToast(
        cupTie.round === 'FINAL' ? 'Champions League Cup Winners!' : 'Champions Cup Semifinal Complete',
        cupTie.round === 'FINAL'
          ? `${winnerName} lifted the Champions League Cup Trophy (+$${prizeAmount.toFixed(1)}M)!`
          : `${winnerName} booked a place in the Champions League Cup Final!`
      );

      if (isMultiplayer && mpRoomCode && firebaseUser && mpPrivateDoc) {
        const prevApplied = mpPrivateDoc.privateClub.appliedMatchIds || [];
        if (prevApplied.includes(cupTie.id)) return;
        const myUpdatedClub = updatedClubs.find((c) => c.id === activeClub.id) ?? activeClub;
        const settlement: MatchSettlementRecord = {
          fixtureId: cupTie.id,
          season,
          matchweek: effectiveGame.currentMatchweek,
          homeClubId: cupTie.homeClubId,
          awayClubId: cupTie.awayClubId,
          homeGoals: payload.homeGoals,
          awayGoals: payload.awayGoals,
          events: payload.events,
          mavericks: payload.mavericks,
          goalScorerIds: payload.goalScorerIds,
          assistIds: payload.assistIds,
          isCupMatch: true,
          winnerClubId,
          ...(homePenalties !== undefined ? { homePenalties } : {}),
          ...(awayPenalties !== undefined ? { awayPenalties } : {}),
        };
        const nextPayload: ClubPrivateStatePayload = {
          ...mpPrivateDoc.privateClub,
          club: myUpdatedClub,
          appliedMatchIds: Array.from(new Set([...prevApplied, cupTie.id])),
        };
        setMpPrivateDoc((prev) => (prev ? { ...prev, privateClub: nextPayload } : prev));
        await commitMultiplayerAction({
          roomCode: mpRoomCode,
          user: firebaseUser,
          actionType: 'COMPLETE_CUP_TIE',
          myPrivatePayload: nextPayload,
          roomUpdater: (curr) => mergeCupMatchSettlementIntoRoom(curr, settlement, myUpdatedClub),
        });
      } else if (effectiveGame.championsCup) {
        const nextCup = advanceChampionsCupBracket(
          effectiveGame.championsCup,
          cupTie.id,
          {
            homeGoals: payload.homeGoals,
            awayGoals: payload.awayGoals,
            ...(homePenalties !== undefined ? { homePenalties } : {}),
            ...(awayPenalties !== undefined ? { awayPenalties } : {}),
            winnerClubId,
            events: payload.events,
          },
          updatedClubs
        );
        setGame({
          ...effectiveGame,
          clubs: updatedClubs,
          championsCup: nextCup,
        });
      }
      return;
    }

    const fix = leagueFix;
    if (!fix) return;

    if (isMultiplayer && mpRoomCode && firebaseUser && mpPrivateDoc) {
      const prevApplied = mpPrivateDoc.privateClub.appliedMatchIds || [];
      if (prevApplied.includes(fix.id)) {
        return;
      }

      const clubsWithMentality = effectiveGame.clubs.map((c) => {
        if (c.id === fix.homeClubId && c.isHuman) {
          return { ...c, mentality: payload.homeMentality };
        }
        if (c.id === fix.awayClubId && c.isHuman) {
          return { ...c, mentality: payload.awayMentality };
        }
        return c;
      });

      const updatedClubs = applyMatchOutcomeToClubs(
        clubsWithMentality,
        fix,
        payload.homeGoals,
        payload.awayGoals,
        payload.events,
        payload.mavericks,
        payload.goalScorerIds,
        payload.assistIds,
        effectiveGame.config.seasonNumber
      );

      const myUpdatedClub = updatedClubs.find((c) => c.id === activeClub.id) ?? activeClub;
      const settlement: MatchSettlementRecord = {
        fixtureId: fix.id,
        season: effectiveGame.config.seasonNumber,
        matchweek: fix.matchweek,
        homeClubId: fix.homeClubId,
        awayClubId: fix.awayClubId,
        homeGoals: payload.homeGoals,
        awayGoals: payload.awayGoals,
        events: payload.events,
        mavericks: payload.mavericks,
        goalScorerIds: payload.goalScorerIds,
        assistIds: payload.assistIds,
      };

      const nextPayload: ClubPrivateStatePayload = {
        ...mpPrivateDoc.privateClub,
        club: myUpdatedClub,
        appliedMatchIds: Array.from(new Set([...prevApplied, fix.id])),
      };
      setMpPrivateDoc((prev) => (prev ? { ...prev, privateClub: nextPayload } : prev));

      const result = await commitMultiplayerAction({
        roomCode: mpRoomCode,
        user: firebaseUser,
        actionType: 'COMPLETE_MATCH',
        myPrivatePayload: nextPayload,
        roomUpdater: (curr) => mergeMatchSettlementIntoRoom(curr, settlement, myUpdatedClub),
      });

      if (result.seasonAdvanced && result.nextMyClubAfterSeason) {
        const seasonMarker = `season_end_${settlement.season}`;
        setMpPrivateDoc((prev) =>
          prev
            ? {
                ...prev,
                privateClub: {
                  ...prev.privateClub,
                  club: result.nextMyClubAfterSeason!,
                  appliedMatchIds: Array.from(
                    new Set([...(prev.privateClub.appliedMatchIds || []), seasonMarker])
                  ),
                },
              }
            : prev
        );
      }
      return;
    }

    // Local Single-Device Pass & Play Mode
    const clubsWithMentality = effectiveGame.clubs.map((c) => {
      if (c.id === fix.homeClubId && c.isHuman) {
        return { ...c, mentality: payload.homeMentality };
      }
      if (c.id === fix.awayClubId && c.isHuman) {
        return { ...c, mentality: payload.awayMentality };
      }
      return c;
    });

    const updatedClubs = applyMatchOutcomeToClubs(
      clubsWithMentality,
      fix,
      payload.homeGoals,
      payload.awayGoals,
      payload.events,
      payload.mavericks,
      payload.goalScorerIds,
      payload.assistIds,
      effectiveGame.config.seasonNumber
    );

    const updatedFixtures = effectiveGame.fixtures.map((wf) =>
      wf.id === fix.id
        ? {
            ...wf,
            played: true,
            homeGoals: payload.homeGoals,
            awayGoals: payload.awayGoals,
            events: payload.events,
          }
        : wf
    );

    const nextState: GameState = {
      ...effectiveGame,
      clubs: updatedClubs,
      fixtures: updatedFixtures,
      maverickFeed: [...payload.mavericks, ...effectiveGame.maverickFeed],
    };

    if (remaining.length === 0) {
      advanceMatchweekOrSeason(nextState);
    } else {
      setGame(nextState);
    }
  };

  // RENDER SCREENS
  if (screen === 'TITLE') {
    return (
      <TitleScreen
        hasSavedGame={Boolean(savedGame)}
        savedSeason={savedGame?.config.seasonNumber}
        savedLeagueName={savedGame?.config.leagueName}
        onContinue={handleContinueSaved}
        onNewLeague={() => setScreen('SETUP')}
        onOpenMultiplayer={() => setScreen('MULTIPLAYER')}
      />
    );
  }

  if (screen === 'SETUP') {
    return (
      <LeagueSetup
        onBack={() => setScreen('TITLE')}
        onStartLeague={handleStartLeague}
      />
    );
  }

  if (screen === 'MULTIPLAYER') {
    return (
      <MultiplayerLobby
        user={firebaseUser}
        initialRoomCode={initialInviteRoom}
        onBack={() => setScreen('TITLE')}
        onEnterActiveRoom={handleEnterActiveRoom}
      />
    );
  }

  if (isMultiplayer && (!effectiveGame || !activeClub || !brotherClub)) {
    return (
      <div className="min-h-screen bg-[#0B1117] text-slate-200 flex flex-col items-center justify-center p-6 gap-4 text-center">
        {mpSyncError ? (
          <div className="max-w-lg rounded-2xl bg-[#131D28] border border-amber-400/40 p-6 flex flex-col items-center gap-3">
            <p className="text-sm font-bold text-amber-300">Cloud Sync Unavailable</p>
            <p className="text-xs text-slate-300 leading-relaxed">{mpSyncError}</p>
            <a
              href="https://firebase.google.com/pricing#cloud-firestore"
              target="_blank"
              rel="noreferrer"
              className="text-xs text-sky-400 hover:text-sky-300 underline"
            >
              View Firestore Spark / Enterprise Quota Details
            </a>
            <div className="flex flex-wrap items-center justify-center gap-2.5 mt-2">
              <button
                type="button"
                onClick={handleLeaveMultiplayer}
                className="px-4 py-2 rounded-lg bg-[#0B1117] border border-white/10 text-xs text-slate-300 cursor-pointer"
              >
                Back to Multiplayer Hub
              </button>
              <button
                type="button"
                onClick={() => {
                  handleLeaveMultiplayer();
                  setScreen('TITLE');
                }}
                className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
              >
                Play Local Pass &amp; Play
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="w-10 h-10 rounded-full border-2 border-emerald-400 border-t-transparent animate-spin" />
            <p className="text-sm font-mono text-emerald-400">
              Syncing Room {mpRoomCode} &amp; Your Private Club Vault...
            </p>
            <button
              type="button"
              onClick={handleLeaveMultiplayer}
              className="px-4 py-2 rounded-lg bg-[#131D28] border border-white/10 text-xs text-slate-300 cursor-pointer"
            >
              Back to Multiplayer Hub
            </button>
          </>
        )}
      </div>
    );
  }

  if (!effectiveGame || !activeClub || !brotherClub) {
    return null;
  }

  const standings = sortLeagueTable(effectiveGame.clubs);
  const activeRank = standings.findIndex((c) => c.id === activeClub.id) + 1;
  const nextFixture = effectiveGame.fixtures.find(
    (f) =>
      f.matchweek === effectiveGame.currentMatchweek &&
      !f.played &&
      (f.homeClubId === activeClub.id || f.awayClubId === activeClub.id)
  );
  const pendingIncomingTrades = effectiveGame.tradeOffers.filter(
    (t) => t.toClubId === activeClub.id && t.status === 'PENDING'
  ).length;

  const currentLiveFixture = matchQueue[0];
  const liveHome = currentLiveFixture
    ? effectiveGame.clubs.find((c) => c.id === currentLiveFixture.homeClubId)
    : undefined;
  const liveAway = currentLiveFixture
    ? effectiveGame.clubs.find((c) => c.id === currentLiveFixture.awayClubId)
    : undefined;

  const navItems: { id: ActiveTab; label: string; shortLabel: string; icon: React.ElementType; badge?: number }[] = [
    { id: 'OVERVIEW', label: 'Matchday', shortLabel: 'Home', icon: Home },
    { id: 'SQUAD', label: 'Squad & XI', shortLabel: 'Squad', icon: LayoutGrid },
    { id: 'MARKET', label: 'Transfers', shortLabel: 'Market', icon: ShoppingBag },
    { id: 'TRADES', label: 'Brother Trade', shortLabel: 'Trade', icon: ArrowLeftRight, badge: pendingIncomingTrades },
    { id: 'CLUB_HQ', label: 'Club & Stadium', shortLabel: 'Club', icon: Building2 },
    { id: 'ACADEMY_PRO', label: 'Academy OS', shortLabel: 'Academy', icon: GraduationCap },
    { id: 'STADIUM_3D', label: '3D Stadium', shortLabel: '3D', icon: Box },
    { id: 'LEAGUE', label: 'League & Cup', shortLabel: 'League', icon: Trophy },
    { id: 'MAVERICK', label: 'Maverick Pts', shortLabel: 'Mav', icon: Sparkles },
  ];

  const spend = activeClub.spendBreakdown ?? emptySpendBreakdown();
  const totalSalariesSpent = Number((spend.salary + spend.staff).toFixed(2));
  const ledgerEntries = activeClub.expenseLedger ?? [];
  const academyPlatformState =
    effectiveGame.academyPlatform ??
    createInitialAcademyPlatform(
      brothers.find((b) => b.brotherSlot === 2)?.id ?? activeClub.id
    );

  const copyRoomCode = async () => {
    if (!mpRoomCode) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/?room=${mpRoomCode}`);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Ignore clipboard fallback
    }
  };

  return (
    <div className="min-h-screen bg-[#0B1117] text-slate-100 flex flex-col pb-20 md:pb-4">
      <OfflineIndicator />

      {/* Live Multiplayer Opponent & Room Status Bar */}
      {isMultiplayer && mpRoom && (
        <div className="bg-[#060A0F] border-b border-emerald-500/25 px-3 md:px-6 py-2">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-mono font-bold">
                <Globe className="w-3 h-3" />
                ROOM {mpRoom.roomCode}
              </span>
              <button
                type="button"
                onClick={copyRoomCode}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#131D28] hover:bg-[#1C2A39] border border-white/10 text-slate-300 cursor-pointer"
              >
                {copiedCode ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copiedCode ? 'Copied' : 'Invite'}</span>
              </button>
              <div className="flex items-center gap-2 flex-wrap">
                {mpRoom.leagueData.publicClubs
                  .filter((pc) => pc.isHuman)
                  .map((pc) => {
                    const member = pc.ownerUid ? mpMembers[pc.ownerUid] : undefined;
                    const claimed = Boolean(pc.ownerUid);
                    const isOnline = claimed && member?.online !== false;
                    const isMe = pc.id === activeClub.id;
                    return (
                      <span
                        key={pc.id}
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[11px] ${
                          isMe
                            ? 'bg-emerald-500/15 border-emerald-400/40 text-white font-semibold'
                            : 'bg-[#111923] border-white/8 text-slate-300'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            !claimed ? 'bg-slate-600' : isOnline ? 'bg-emerald-400' : 'bg-amber-400'
                          }`}
                        />
                        <span>{pc.shortCode}</span>
                        <span className="hidden sm:inline text-slate-400">
                          {claimed ? (isMe ? '(You)' : member?.displayName || pc.ownerName) : '(Open)'}
                        </span>
                      </span>
                    );
                  })}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <PWAInstallButton />
              <button
                type="button"
                onClick={handleLeaveMultiplayer}
                className="px-2.5 py-1 rounded bg-[#131D28] hover:bg-[#1C2A39] border border-white/10 text-[11px] text-slate-300 cursor-pointer"
              >
                Rooms
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Compact Game HUD Header */}
      <header className="sticky top-0 z-30 bg-[#080D13]/95 border-b border-white/8 px-3 md:px-6 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3 relative">
          {/* Active Brother Club Identity */}
          <div className="flex items-center gap-3 min-w-0">
            <ClubCrest
              crestId={activeClub.crestId}
              crestImageUrl={activeClub.crestImageUrl}
              primaryColor={activeClub.primaryColor}
              secondaryColor={activeClub.secondaryColor}
              shortCode={activeClub.shortCode}
              size={38}
            />
            <div className="min-w-0">
              <p className="text-[11px] text-slate-400 truncate">
                {activeClub.ownerName}&apos;s Club · S{effectiveGame.config.seasonNumber} · MW {effectiveGame.currentMatchweek}/{effectiveGame.totalMatchweeks}
              </p>
              <h1 className="font-display text-lg md:text-xl font-bold text-white leading-tight truncate">
                {activeClub.name}
              </h1>
            </div>
          </div>

          {/* Key Tabular Readouts + Automated Spend Trigger */}
          <div className="flex flex-wrap items-center gap-3 md:gap-4 text-xs tabular-nums">
            <div>
              <span className="text-slate-400 mr-1">Budget</span>
              <span
                className={`font-mono font-bold ${
                  activeClub.budget < 1.5 ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                ${activeClub.budget.toFixed(2)}M
              </span>
            </div>

            <div className="hidden lg:flex items-center gap-3 px-3 py-1.5 rounded-lg bg-[#111923] border border-white/8">
              <span className="text-slate-400">
                Sal <strong className="font-mono text-rose-300">${totalSalariesSpent.toFixed(1)}M</strong>
              </span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-400">
                Infra <strong className="font-mono text-amber-300">${spend.infrastructure.toFixed(1)}M</strong>
              </span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-400">
                Train <strong className="font-mono text-sky-300">${spend.training.toFixed(1)}M</strong>
              </span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-400">
                Spent <strong className="font-mono text-white">${activeClub.totalSpent.toFixed(2)}M</strong>
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowExpenseLedger((prev) => !prev)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                showExpenseLedger
                  ? 'bg-amber-400/15 border-amber-400/40 text-amber-300'
                  : 'bg-[#131D28] hover:bg-[#1B2837] border-white/10 text-slate-300'
              }`}
              title="View Automated Expense Ledger"
            >
              <Receipt className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Ledger ({ledgerEntries.length})</span>
              <span className="sm:hidden">{ledgerEntries.length}</span>
              <ChevronDown className="w-3 h-3" />
            </button>

            <div className="hidden xl:block">
              <span className="text-slate-400 mr-1.5">Spaces</span>
              <span className="font-mono font-bold text-slate-200">
                {activeClub.squad.length}/{MAX_FIRST_TEAM_SLOTS} XI ·{' '}
                {Object.values(activeClub.staff).filter(Boolean).length}/{MAX_STAFF_SLOTS} Staff ·{' '}
                {(activeClub.academySquad || []).length}/{MAX_ACADEMY_SLOTS} Acad
              </span>
            </div>
            <div className="hidden md:block">
              <span className="text-slate-400 mr-1.5">Table</span>
              <span className="font-mono font-bold text-white">
                #{activeRank} ({activeClub.leagueStats.points} pts)
              </span>
            </div>
            <div className="hidden xl:block">
              <span className="text-slate-400 mr-1.5">Dynasty</span>
              <span className="font-mono font-bold text-amber-400">
                {activeClub.dynastyPoints} pts
              </span>
            </div>
          </div>

          {/* Turn Switcher (Local) + Play Matchweek + Audio/Pause */}
          <div className="flex items-center gap-2 shrink-0">
            {!isMultiplayer && nextSwitchBrother && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setGame((prev) =>
                    prev ? { ...prev, activeBrotherIndex: nextBrotherIndex } : prev
                  );
                }}
                className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#131D28] hover:bg-[#1B2837] border border-white/10 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <Users className="w-3.5 h-3.5" style={{ color: nextSwitchBrother.primaryColor }} />
                <span className="hidden sm:inline">Switch to {nextSwitchBrother.ownerName}</span>
                <span className="sm:hidden">{nextSwitchBrother.shortCode}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handlePlayMatchweek}
              className="flex items-center gap-1.5 px-3.5 md:px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Play MW {effectiveGame.currentMatchweek}</span>
            </button>

            <div className="flex items-center rounded-lg bg-[#131D28] border border-white/10 overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setMusicEnabled((prev) => !prev);
                }}
                className={`flex items-center gap-1.5 px-2.5 py-2 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  musicEnabled && !muted ? 'text-white hover:bg-[#1B2837]' : 'text-slate-500 hover:text-slate-300'
                }`}
                title={`${activeMusicMeta.title} (${activeMusicMeta.subtitle}) — Click to toggle music`}
              >
                <Music
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color: musicEnabled && !muted ? activeMusicMeta.accentColor : undefined }}
                />
                <span className="hidden lg:inline">{activeMusicMeta.title}</span>
                <span className="lg:hidden">BGM {activeMusicSlot}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  const nextSlot = ((activeMusicSlot % 3) + 1) as TeamMusicTrackId;
                  setMusicSlotOverride(nextSlot);
                  if (!musicEnabled) setMusicEnabled(true);
                }}
                className="px-2 py-2 border-l border-white/10 text-[10px] font-mono font-bold text-slate-400 hover:text-white hover:bg-[#1B2837] cursor-pointer"
                title="Switch between the 3 team background music tracks"
                aria-label="Switch Team Music Track"
              >
                #{activeMusicSlot}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                const nextVoice = !voiceEnabled;
                soundEngine.voiceEnabled = nextVoice;
                if (!nextVoice) soundEngine.stopCommentary();
                soundEngine.playClick();
                setVoiceEnabled(nextVoice);
              }}
              className={`flex items-center gap-1 px-2.5 py-2 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                voiceEnabled && !muted
                  ? 'bg-[#131D28] border-sky-400/35 text-sky-300 hover:bg-[#1B2837]'
                  : 'bg-[#131D28] border-white/10 text-slate-500 hover:text-slate-300'
              }`}
              title="Toggle Spoken Match Commentary & Crowd Voices"
              aria-label="Toggle Commentary Voices"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">{voiceEnabled ? 'Voices' : 'Muted'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const nextMuted = !muted;
                soundEngine.muted = nextMuted;
                teamMusicEngine.setGlobalMuted(nextMuted);
                setMuted(nextMuted);
              }}
              className="p-2 rounded-lg bg-[#131D28] border border-white/10 text-slate-300 hover:text-white cursor-pointer"
              aria-label="Toggle Sound"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setPausedModal(true);
              }}
              className="p-2 rounded-lg bg-[#131D28] border border-white/10 text-slate-300 hover:text-white cursor-pointer"
              aria-label="Pause Menu"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          {/* Top-Bar Automated Expense Ledger Popover */}
          {showExpenseLedger && (
            <div className="absolute right-0 top-full mt-3 w-full max-w-md rounded-xl bg-[#131D28] border border-white/15 shadow-2xl p-4 z-50">
              <div className="flex items-center justify-between border-b border-white/8 pb-2.5 mb-3">
                <div>
                  <p className="text-xs font-bold text-white">
                    {activeClub.name} · Automated Expense Ledger
                  </p>
                  <p className="text-[11px] text-slate-400">
                    All wages, infrastructure, training, transfers &amp; scouting auto-deducted
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowExpenseLedger(false)}
                  className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
                  aria-label="Close Ledger"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs tabular-nums mb-3">
                <div className="rounded-lg bg-[#0B1117] border border-white/8 p-2">
                  <p className="text-[10px] text-slate-400">Player Wages</p>
                  <p className="font-mono font-bold text-rose-300">${spend.salary.toFixed(2)}M</p>
                </div>
                <div className="rounded-lg bg-[#0B1117] border border-white/8 p-2">
                  <p className="text-[10px] text-slate-400">Staff Costs</p>
                  <p className="font-mono font-bold text-orange-300">${spend.staff.toFixed(2)}M</p>
                </div>
                <div className="rounded-lg bg-[#0B1117] border border-white/8 p-2">
                  <p className="text-[10px] text-slate-400">Infrastructure</p>
                  <p className="font-mono font-bold text-amber-300">${spend.infrastructure.toFixed(2)}M</p>
                </div>
                <div className="rounded-lg bg-[#0B1117] border border-white/8 p-2">
                  <p className="text-[10px] text-slate-400">Training</p>
                  <p className="font-mono font-bold text-sky-300">${spend.training.toFixed(2)}M</p>
                </div>
                <div className="rounded-lg bg-[#0B1117] border border-white/8 p-2">
                  <p className="text-[10px] text-slate-400">Transfers</p>
                  <p className="font-mono font-bold text-purple-300">${spend.transfers.toFixed(2)}M</p>
                </div>
                <div className="rounded-lg bg-[#0B1117] border border-white/8 p-2">
                  <p className="text-[10px] text-slate-400">Scouting</p>
                  <p className="font-mono font-bold text-emerald-300">${spend.scouting.toFixed(2)}M</p>
                </div>
              </div>

              <div className="max-h-56 overflow-y-auto divide-y divide-white/6 border-t border-white/8 pt-1">
                {ledgerEntries.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-500">
                    No expenses recorded yet. Play a matchweek, upgrade facilities, or run paid training!
                  </p>
                ) : (
                  ledgerEntries.slice(0, 12).map((entry) => (
                    <div key={entry.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="text-slate-200 truncate">{entry.description}</p>
                        <p className="text-[10px] text-slate-500 font-mono">
                          S{entry.season} MW{entry.matchweek} · {entry.category}
                        </p>
                      </div>
                      <span className="font-mono font-bold text-rose-400 shrink-0 tabular-nums">
                        -${entry.amount.toFixed(2)}M
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Desktop Tab Bar */}
        <nav className="hidden md:flex max-w-7xl mx-auto mt-3 pt-2 border-t border-white/6 items-center gap-1.5 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setActiveTab(item.id);
                }}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-950'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
                {item.badge && item.badge > 0 ? (
                  <span className="ml-1 font-mono text-[11px] text-amber-500 font-bold">
                    ({item.badge})
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 md:px-6 py-5 md:py-6">
        {activeTab === 'OVERVIEW' && (
          <OverviewView
            activeClub={activeClub}
            brotherClub={brotherClub}
            brothers={brothers}
            clubs={effectiveGame.clubs}
            viewerClubIds={viewerClubIds}
            nextFixture={nextFixture}
            championsCup={effectiveGame.championsCup}
            currentMatchweek={effectiveGame.currentMatchweek}
            totalMatchweeks={effectiveGame.totalMatchweeks}
            season={effectiveGame.config.seasonNumber}
            pendingIncomingTrades={pendingIncomingTrades}
            recentMavericks={effectiveGame.maverickFeed}
            rivalryHistory={effectiveGame.rivalryHistory || []}
            isBrotherDerbyLive={Boolean(
              isMultiplayer &&
                nextFixture &&
                mpRoom?.leagueData.liveMatches?.[nextFixture.id] &&
                !nextFixture.played
            )}
            onPlayMatchweek={handlePlayMatchweek}
            onNavigate={handleNavigate}
          />
        )}

        {activeTab === 'SQUAD' && (
          <PitchFormationBoard
            club={activeClub}
            onUpdateClub={updateClub}
            onSellPlayer={handleSellPlayer}
          />
        )}

        {activeTab === 'MARKET' && (
          <TransferMarketView
            club={activeClub}
            marketPool={effectiveGame.marketPool}
            onSignPlayer={handleSignPlayer}
            onRefreshMarket={handleRefreshMarket}
            onNavigate={handleNavigate}
          />
        )}

        {activeTab === 'TRADES' && (
          <BrotherTradeDesk
            activeClub={activeClub}
            rivalBrothers={brothers.filter((b) => b.id !== activeClub.id)}
            tradeOffers={effectiveGame.tradeOffers}
            viewerClubIds={viewerClubIds}
            onSendOffer={handleSendTradeOffer}
            onRespondOffer={handleRespondTradeOffer}
          />
        )}

        {activeTab === 'CLUB_HQ' && (
          <ClubHqView
            club={activeClub}
            leagueRank={activeRank}
            currentMatchweek={effectiveGame.currentMatchweek}
            season={effectiveGame.config.seasonNumber}
            initialSubTab={clubHqSubTab}
            onUpgradeFacility={handleUpgradeFacility}
            onSignSponsor={handleSignSponsor}
            onHireStaff={handleHireStaff}
            onUpdateStadiumSetup={handleUpdateStadiumSetup}
            onScoutAcademy={handleScoutAcademy}
            onTrainAcademySquad={handleTrainAcademySquad}
            onPromoteAcademyPlayer={handlePromoteAcademyPlayer}
            onSellAcademyPlayer={handleSellAcademyPlayer}
            onLoanAcademyPlayer={handleLoanAcademyPlayer}
            onReleaseAcademyPlayer={handleReleaseAcademyPlayer}
            onTakeInvestment={handleTakeInvestment}
            onNavigate={handleNavigate}
          />
        )}

        {activeTab === 'ACADEMY_PRO' && (
          <AcademyIntelligenceView
            club={activeClub}
            platform={academyPlatformState}
            firebaseUser={firebaseUser}
            onUpdatePlatform={handleUpdateAcademyPlatform}
            onChargeTraining={handleChargeTraining}
            onPromoteToFirstTeam={handlePromoteFromAcademyPlatform}
          />
        )}

        {activeTab === 'STADIUM_3D' && (
          <Stadium3DView
            club={activeClub}
            onUpgradeRedirect={() => handleNavigate('CLUB_HQ', 'STADIUM')}
          />
        )}

        {activeTab === 'LEAGUE' && (
          <LeagueView
            config={effectiveGame.config}
            clubs={effectiveGame.clubs}
            fixtures={effectiveGame.fixtures}
            championsCup={effectiveGame.championsCup}
            currentMatchweek={effectiveGame.currentMatchweek}
            seasonHistory={effectiveGame.seasonHistory}
            onPlayCupTie={handlePlayCupTie}
          />
        )}

        {activeTab === 'MAVERICK' && (
          <MaverickView
            brothers={brothers}
            viewerClubIds={viewerClubIds}
            feed={effectiveGame.maverickFeed}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar (iPhone / Android Thumb Controls) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#080D13]/95 backdrop-blur-md border-t border-white/10 px-1.5 py-1.5 flex items-center gap-1 overflow-x-auto"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveTab(item.id);
              }}
              className={`relative flex flex-col items-center justify-center min-w-[60px] flex-1 py-1.5 px-1 rounded-lg text-[10px] font-semibold transition-colors cursor-pointer shrink-0 ${
                active ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span className="truncate max-w-[58px]">{item.shortLabel}</span>
              {item.badge && item.badge > 0 ? (
                <span className="absolute top-0.5 right-1.5 px-1 rounded-full bg-amber-400 text-slate-950 font-mono text-[9px] font-bold">
                  {item.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* Live 2D Match Arena Modal (60s Real-Time Merit Matchday) */}
      {currentLiveFixture && liveHome && liveAway && (
        <MatchArenaModal
          fixture={currentLiveFixture}
          homeClub={liveHome}
          awayClub={liveAway}
          season={effectiveGame.config.seasonNumber}
          sharedMatch={
            activeSharedMatch?.fixtureId === currentLiveFixture.id
              ? activeSharedMatch
              : mpRoom?.leagueData.liveMatches?.[currentLiveFixture.id]
          }
          onComplete={handleMatchComplete}
        />
      )}

      {/* Season End Modal */}
      {effectiveGame.screen === 'SEASON_END' && effectiveGame.lastSeasonSummary && (
        <SeasonEndModal
          summary={effectiveGame.lastSeasonSummary}
          clubs={effectiveGame.clubs}
          championsCupWinnerName={effectiveGame.seasonHistory[0]?.championsCupWinnerName}
          onStartNextSeason={() => {
            if (isMultiplayer) {
              setDismissedSeasonSummary(effectiveGame.config.seasonNumber);
            } else {
              setGame((prev) =>
                prev ? { ...prev, screen: 'PLAYING', lastSeasonSummary: undefined } : prev
              );
            }
            setActiveTab('OVERVIEW');
          }}
        />
      )}

      {/* Pause Modal */}
      {pausedModal && (
        <div className="fixed inset-0 z-50 bg-[#080D13]/85 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#131D28] border border-white/10 p-6 flex flex-col gap-5">
            <div>
              <p className="text-xs text-emerald-400 font-medium">
                {isMultiplayer ? `Live Cloud Room ${mpRoomCode}` : 'Game Paused'}
              </p>
              <h3 className="font-display text-3xl font-bold text-white">
                {effectiveGame.config.leagueName}
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                {isMultiplayer
                  ? 'Synced live to Cloud Firestore & PostgreSQL across all brothers.'
                  : 'Progress is auto-saved after every action and matchweek.'}
              </p>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => setPausedModal(false)}
                className="w-full py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer"
              >
                Resume Dynasty
              </button>

              {!isMultiplayer && (
                <button
                  type="button"
                  onClick={() => {
                    setPausedModal(false);
                    setScreen('TITLE');
                  }}
                  className="w-full py-3 rounded-lg bg-[#0B1117] hover:bg-[#1B2837] border border-white/10 text-slate-200 font-semibold text-sm cursor-pointer"
                >
                  Return to Title Screen
                </button>
              )}

              {isMultiplayer ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setPausedModal(false);
                      handleLeaveMultiplayer();
                    }}
                    className="w-full py-3 rounded-lg bg-[#0B1117] hover:bg-[#1B2837] border border-white/10 text-slate-200 font-semibold text-sm cursor-pointer"
                  >
                    Switch / Reconnect Rooms
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPausedModal(false);
                      handleLeaveMultiplayer();
                      void signOut(auth);
                    }}
                    className="w-full py-3 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out of Google Account</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    localStorage.removeItem(STORAGE_KEY);
                    setSavedGame(null);
                    setGame(null);
                    setPausedModal(false);
                    setScreen('SETUP');
                  }}
                  className="w-full py-3 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Reset &amp; Start Fresh League</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Celebratory Action / Maverick Toast */}
      {toast && (
        <div
          className={`fixed bottom-20 md:bottom-5 right-4 md:right-5 z-40 max-w-sm rounded-xl p-4 border shadow-xl flex items-start gap-3 ${
            toast.isMaverick
              ? 'bg-[#17212B] border-amber-400/50 text-white'
              : 'bg-[#131D28] border-emerald-500/40 text-white'
          }`}
        >
          {toast.isMaverick ? (
            <Award className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          ) : (
            <Sparkles className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          )}
          <div>
            <p className="text-sm font-bold">{toast.title}</p>
            <p className="text-xs text-slate-300 mt-0.5">{toast.detail}</p>
          </div>
        </div>
      )}
    </div>
  );
}
