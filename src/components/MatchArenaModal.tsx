import React, { useEffect, useRef, useState } from 'react';
import {
  FastForward,
  MessageSquare,
  Play,
  Radio,
  Shield,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  FORMATIONS,
  getClubSponsorBranding,
  getDefaultClubKits,
} from '../data/generator';
import {
  evaluateMatchMavericks,
  getClubMatchdayIncome,
  getClubPower,
  getStadiumAttendance,
  resolveCupTieWinner,
} from '../engine/simulation';
import {
  Club,
  Fixture,
  JerseyDesign,
  MatchEvent,
  MaverickAward,
  Mentality,
  Player,
  PublicSponsorBranding,
} from '../types/game';
import { LiveMatchSession } from '../types/multiplayer';
import { soundEngine } from '../utils/audio';
import {
  buildCardCommentary,
  buildChanceCommentary,
  buildFullTimeCommentary,
  buildGoalCommentary,
  buildKickoffCommentary,
  buildSaveCommentary,
} from '../utils/commentary';
import { teamMusicEngine } from '../utils/teamMusicEngine';
import { ClubCrest } from './ClubCrest';
import { ClubJersey } from './ClubJersey';
import { PlayerAvatar } from './PlayerAvatar';

export interface MatchCompletionPayload {
  fixtureId: string;
  homeGoals: number;
  awayGoals: number;
  events: MatchEvent[];
  mavericks: MaverickAward[];
  goalScorerIds: string[];
  assistIds: string[];
  homeMentality: Mentality;
  awayMentality: Mentality;
  homePenalties?: number;
  awayPenalties?: number;
  winnerClubId?: string;
}

interface MatchArenaModalProps {
  fixture: Fixture;
  homeClub: Club;
  awayClub: Club;
  season: number;
  sharedMatch?: LiveMatchSession;
  onComplete: (payload: MatchCompletionPayload) => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

interface GoalBannerState {
  clubName: string;
  shortCode: string;
  playerName: string;
  assistName?: string;
  minute: number;
  kit: JerseyDesign;
  sponsorName?: string;
  crestId: Club['crestId'];
  crestImageUrl?: string;
  headline: string;
  subline: string;
  expiresAt: number;
}

interface SimState {
  minute: number;
  finished: boolean;
  homeGoals: number;
  awayGoals: number;
  homeMentality: Mentality;
  awayMentality: Mentality;
  ballX: number;
  ballY: number;
  ballTargetX: number;
  ballTargetY: number;
  possession: 'HOME' | 'AWAY';
  goalFlashTimer: number;
  nextEventMinute: number;
  nextChantMinute: number;
  revealedSharedCount: number;
  particles: Particle[];
  events: MatchEvent[];
  goalScorerIds: string[];
  assistIds: string[];
}

export const MatchArenaModal: React.FC<MatchArenaModalProps> = ({
  fixture,
  homeClub,
  awayClub,
  season,
  sharedMatch,
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const homeClubRef = useRef<Club>(homeClub);
  const awayClubRef = useRef<Club>(awayClub);
  const sharedMatchRef = useRef<LiveMatchSession | undefined>(sharedMatch);
  const submittedRef = useRef(false);

  homeClubRef.current = homeClub;
  awayClubRef.current = awayClub;
  // Preserve active sharedMatch session even if Firestore clears liveMatches[id] right at FT
  if (sharedMatch) {
    sharedMatchRef.current = sharedMatch;
  }

  const effectiveShared = sharedMatch ?? sharedMatchRef.current;
  const isSharedSynced = Boolean(effectiveShared);
  const isCupMatch = fixture.id.startsWith('cup_');
  const attendanceStats = getStadiumAttendance(homeClub, fixture.isBrotherDerby);

  const homeKit: JerseyDesign =
    effectiveShared?.homeKit ??
    (homeClub.kits ?? getDefaultClubKits(homeClub.primaryColor, homeClub.secondaryColor)).home;
  const awayKit: JerseyDesign =
    effectiveShared?.awayKit ??
    (awayClub.kits ?? getDefaultClubKits(awayClub.primaryColor, awayClub.secondaryColor)).away;
  const homeSponsors: PublicSponsorBranding =
    effectiveShared?.homeSponsorBranding ?? getClubSponsorBranding(homeClub);
  const awaySponsors: PublicSponsorBranding =
    effectiveShared?.awaySponsorBranding ?? getClubSponsorBranding(awayClub);

  const sortedSharedEvents = React.useMemo(
    () => (effectiveShared ? [...effectiveShared.events].sort((a, b) => a.minute - b.minute) : []),
    [effectiveShared]
  );

  const computeSharedMinute = (session: LiveMatchSession): number => {
    const elapsedSec = Math.max(0, (Date.now() - session.startedAtMs) / 1000);
    return Math.min(90, elapsedSec * 1.5);
  };

  const speedRef = useRef<number>(1);
  const [speed, setSpeed] = useState<number>(1);
  const [muted, setMuted] = useState<boolean>(soundEngine.muted);
  const [voiceOn, setVoiceOn] = useState<boolean>(soundEngine.voiceEnabled);

  const [displayMinute, setDisplayMinute] = useState(0);
  const [elapsedRealSec, setElapsedRealSec] = useState(0);
  const [homeScore, setHomeScore] = useState(0);
  const [awayScore, setAwayScore] = useState(0);
  const [goalBanner, setGoalBanner] = useState<GoalBannerState | null>(null);
  const [cupPens, setCupPens] = useState<{
    homePenalties?: number;
    awayPenalties?: number;
    winnerClubId?: string;
  } | null>(null);
  const [homeMentality, setHomeMentality] = useState<Mentality>(
    effectiveShared?.homeMentality ?? homeClub.mentality
  );
  const [awayMentality, setAwayMentality] = useState<Mentality>(
    effectiveShared?.awayMentality ?? awayClub.mentality
  );
  const [eventsFeed, setEventsFeed] = useState<MatchEvent[]>([]);
  const [finished, setFinished] = useState(false);
  const [mavericks, setMavericks] = useState<MaverickAward[]>([]);

  const rawHomePow = getClubPower({ ...homeClub, mentality: homeMentality });
  const rawAwayPow = getClubPower({ ...awayClub, mentality: awayMentality });
  const homeDisplayOvr = effectiveShared?.homeMeritOverall ?? rawHomePow.overall;
  const awayDisplayOvr = effectiveShared?.awayMeritOverall ?? rawAwayPow.overall;
  const meritTotal = Math.max(1, homeDisplayOvr + awayDisplayOvr);
  const homeMeritPct = Math.round((homeDisplayOvr / meritTotal) * 100);

  const formatClock = (secs: number) => {
    const clamped = Math.min(60, Math.max(0, Math.floor(secs)));
    const mm = String(Math.floor(clamped / 60)).padStart(2, '0');
    const ss = String(clamped % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  };

  const simRef = useRef<SimState>({
    minute: 0,
    finished: false,
    homeGoals: 0,
    awayGoals: 0,
    homeMentality: effectiveShared?.homeMentality ?? homeClub.mentality,
    awayMentality: effectiveShared?.awayMentality ?? awayClub.mentality,
    ballX: 0.5,
    ballY: 0.5,
    ballTargetX: 0.5,
    ballTargetY: 0.5,
    possession: 'HOME',
    goalFlashTimer: 0,
    nextEventMinute: 5,
    nextChantMinute: 18,
    revealedSharedCount: 0,
    particles: [],
    events: [],
    goalScorerIds: [],
    assistIds: [],
  });

  useEffect(() => {
    teamMusicEngine.setMatchMode(true);
    return () => {
      teamMusicEngine.setMatchMode(false);
      soundEngine.stopCommentary();
    };
  }, []);

  useEffect(() => {
    speedRef.current = isSharedSynced ? 1 : speed;
  }, [speed, isSharedSynced]);

  useEffect(() => {
    simRef.current.homeMentality = homeMentality;
  }, [homeMentality]);

  useEffect(() => {
    simRef.current.awayMentality = awayMentality;
  }, [awayMentality]);

  useEffect(() => {
    if (!goalBanner) return;
    const msLeft = Math.max(250, goalBanner.expiresAt - Date.now());
    const t = window.setTimeout(() => {
      setGoalBanner((cur) => (cur && cur.expiresAt <= Date.now() + 50 ? null : cur));
    }, msLeft);
    return () => window.clearTimeout(t);
  }, [goalBanner]);

  const spawnGoalParticles = (s: SimState, isHomeAttacking: boolean, color: string) => {
    s.goalFlashTimer = 1.65;
    const gx = isHomeAttacking ? 0.93 : 0.07;
    const gy = 0.5;
    for (let i = 0; i < 48; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.14 + Math.random() * 0.42;
      s.particles.push({
        x: gx,
        y: gy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.8 + Math.random() * 0.7,
        color: i % 3 === 0 ? color : i % 3 === 1 ? '#FBBF24' : '#FFFFFF',
      });
    }
  };

  const triggerGoalCelebrationBanner = (
    club: Club,
    kit: JerseyDesign,
    sponsorName: string | undefined,
    ev: MatchEvent
  ) => {
    setGoalBanner({
      clubName: club.name,
      shortCode: club.shortCode,
      playerName: ev.playerName || club.shortCode,
      assistName: ev.assistName,
      minute: ev.minute,
      kit,
      sponsorName,
      crestId: club.crestId,
      crestImageUrl: club.crestImageUrl,
      headline: ev.isLateWinner
        ? 'GOOOOOL! ¡QUÉ GOLAZO EN EL ÚLTIMO MINUTO!'
        : 'GOOOOOL! GOL, GOL, GOL, GOOOOOL!',
      subline: 'YA SALAM! ALLAH, ALLAH, ALLAH! WHAT A MAGICAL FINISH!',
      expiresAt: Date.now() + 3400,
    });
  };

  const revealSharedEvent = (s: SimState, ev: MatchEvent, playSfx: boolean) => {
    const hClub = homeClubRef.current;
    const aClub = awayClubRef.current;
    const curShared = sharedMatchRef.current;
    const resolvedHomeKit =
      curShared?.homeKit ??
      (hClub.kits ?? getDefaultClubKits(hClub.primaryColor, hClub.secondaryColor)).home;
    const resolvedAwayKit =
      curShared?.awayKit ??
      (aClub.kits ?? getDefaultClubKits(aClub.primaryColor, aClub.secondaryColor)).away;
    const resolvedHomeSponsors =
      curShared?.homeSponsorBranding ?? getClubSponsorBranding(hClub);
    const resolvedAwaySponsors =
      curShared?.awaySponsorBranding ?? getClubSponsorBranding(aClub);

    if (ev.type === 'GOAL') {
      const isHomeGoal = ev.clubId === hClub.id;
      if (isHomeGoal) {
        s.homeGoals += 1;
        setHomeScore(s.homeGoals);
      } else {
        s.awayGoals += 1;
        setAwayScore(s.awayGoals);
      }
      s.possession = isHomeGoal ? 'HOME' : 'AWAY';
      s.ballTargetX = isHomeGoal ? 0.94 : 0.06;
      s.ballTargetY = 0.48;
      if (playSfx) {
        const scoringClub = isHomeGoal ? hClub : aClub;
        const scoringKit = isHomeGoal ? resolvedHomeKit : resolvedAwayKit;
        const scoringSponsor = isHomeGoal ? resolvedHomeSponsors.kit : resolvedAwaySponsors.kit;
        spawnGoalParticles(s, isHomeGoal, scoringKit.primaryColor);
        triggerGoalCelebrationBanner(scoringClub, scoringKit, scoringSponsor, ev);
        soundEngine.playGoal();
        soundEngine.speakMatchCommentary(
          ev.voiceCue ??
            `GOOOOOL! GOL, GOL, GOL, GOOOOOL! YA SALAM! ALLAH, ALLAH! ${ev.playerName ?? scoringClub.shortCode} scores for ${scoringClub.name}!`,
          'GOAL'
        );
      }
    } else if (ev.type === 'CARD') {
      const isHomeCard = ev.clubId === hClub.id;
      s.possession = isHomeCard ? 'AWAY' : 'HOME';
      if (playSfx) {
        soundEngine.playCardAlert(ev.cardType === 'RED');
        soundEngine.speakMatchCommentary(
          ev.voiceCue ?? ev.detail,
          ev.cardType === 'RED' ? 'HIGH' : 'NORMAL'
        );
      }
    } else {
      const isHomeSide = ev.clubId === hClub.id;
      s.possession = ev.type === 'CHANCE' ? (isHomeSide ? 'HOME' : 'AWAY') : isHomeSide ? 'AWAY' : 'HOME';
      s.ballTargetX = s.possession === 'HOME' ? 0.9 : 0.1;
      s.ballTargetY = 0.34 + Math.random() * 0.32;
      if (playSfx) {
        soundEngine.speakMatchCommentary(ev.voiceCue ?? ev.detail, 'NORMAL');
      }
    }
    s.events = [ev, ...s.events];
    setEventsFeed([...s.events]);
  };

  const pickPlayer = (club: Club): { scorer?: Player; assister?: Player } => {
    const starters = club.startingIds
      .map((id) => club.squad.find((p) => p.id === id))
      .filter((p): p is Player => Boolean(p));
    const outfield = starters.filter((p) => p.position !== 'GK');
    if (!outfield.length) return {};
    const weights = outfield.map((p) =>
      p.position === 'FWD' ? 6 : p.position === 'MID' ? 3 : 1
    );
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    let scorer = outfield[0];
    for (let i = 0; i < outfield.length; i++) {
      r -= weights[i];
      if (r <= 0) {
        scorer = outfield[i];
        break;
      }
    }
    const others = outfield.filter((p) => p.id !== scorer.id);
    const assister = others.length ? others[Math.floor(Math.random() * others.length)] : undefined;
    return { scorer, assister };
  };

  const resolveHighlight = (s: SimState, minuteInt: number) => {
    const hClub = homeClubRef.current;
    const aClub = awayClubRef.current;
    const homePow = getClubPower({ ...hClub, mentality: s.homeMentality });
    const awayPow = getClubPower({ ...aClub, mentality: s.awayMentality });

    const mentMod = (m: Mentality) =>
      m === 'ALL_OUT_PRESS'
        ? { att: 6, def: -5 }
        : m === 'ATTACKING'
          ? { att: 3, def: -2 }
          : m === 'DEFENSIVE'
            ? { att: -3, def: 5 }
            : { att: 0, def: 0 };

    const hm = mentMod(s.homeMentality);
    const am = mentMod(s.awayMentality);
    const homeEdge = getStadiumAttendance(hClub, fixture.isBrotherDerby).homeEdgeBonus;

    const homeAttackStrength = homePow.attack + hm.att + homeEdge + (homePow.midfield - awayPow.midfield) * 0.4;
    const awayAttackStrength = awayPow.attack + am.att + (awayPow.midfield - homePow.midfield) * 0.4;
    const ovrDiff = homePow.overall - awayPow.overall;
    const homePossessionShare = Math.max(
      0.22,
      Math.min(
        0.78,
        0.5 + (homeAttackStrength - awayAttackStrength) * 0.015 + ovrDiff * 0.012
      )
    );
    const isHomeAttacking = Math.random() < homePossessionShare;

    const attClub = isHomeAttacking ? hClub : aClub;
    const defClub = isHomeAttacking ? aClub : hClub;
    const attRating = isHomeAttacking ? homeAttackStrength : awayAttackStrength;
    const defRating = isHomeAttacking
      ? awayPow.defense + am.def
      : homePow.defense + hm.def + homeEdge * 0.35;

    s.possession = isHomeAttacking ? 'HOME' : 'AWAY';
    s.ballTargetX = isHomeAttacking ? 0.88 + Math.random() * 0.08 : 0.04 + Math.random() * 0.08;
    s.ballTargetY = 0.34 + Math.random() * 0.32;

    const meritDelta = isHomeAttacking ? ovrDiff : -ovrDiff;
    const goalProb = Math.max(
      0.1,
      Math.min(0.56, 0.25 + (attRating - defRating) * 0.018 + meritDelta * 0.008)
    );

    const roll = Math.random();
    if (roll < goalProb) {
      const { scorer, assister } = pickPlayer(attClub);
      if (isHomeAttacking) {
        s.homeGoals += 1;
        setHomeScore(s.homeGoals);
      } else {
        s.awayGoals += 1;
        setAwayScore(s.awayGoals);
      }
      if (scorer) s.goalScorerIds.push(scorer.id);
      if (assister) s.assistIds.push(assister.id);

      const comm = buildGoalCommentary({
        scorerName: scorer?.name ?? attClub.shortCode,
        assistName: assister?.name,
        clubName: attClub.name,
        clubShortCode: attClub.shortCode,
        opponentName: defClub.name,
        minute: minuteInt,
        isDerby: fixture.isBrotherDerby,
        homeGoalsAfter: s.homeGoals,
        awayGoalsAfter: s.awayGoals,
        isScoringHome: isHomeAttacking,
      });

      const ev: MatchEvent = {
        minute: minuteInt,
        type: 'GOAL',
        clubId: attClub.id,
        playerName: scorer?.name ?? attClub.shortCode,
        ...(assister?.name ? { assistName: assister.name } : {}),
        isBigGoal: comm.isBigGoal,
        isLateWinner: comm.isLateWinner,
        voiceCue: comm.voiceCue,
        detail: comm.detail,
      };
      s.events = [ev, ...s.events];
      setEventsFeed([...s.events]);

      const scoringKit = isHomeAttacking
        ? (hClub.kits ?? getDefaultClubKits(hClub.primaryColor, hClub.secondaryColor)).home
        : (aClub.kits ?? getDefaultClubKits(aClub.primaryColor, aClub.secondaryColor)).away;
      const scoringSponsor = getClubSponsorBranding(attClub).kit;

      spawnGoalParticles(s, isHomeAttacking, scoringKit.primaryColor);
      triggerGoalCelebrationBanner(attClub, scoringKit, scoringSponsor, ev);
      soundEngine.playGoal();
      soundEngine.speakMatchCommentary(comm.voiceCue, 'GOAL');
    } else if (roll < goalProb + 0.15 && minuteInt >= 18) {
      const cardClub = Math.random() < 0.5 ? defClub : attClub;
      const { scorer: offender } = pickPlayer(cardClub);
      const cardType: 'YELLOW' | 'RED' = minuteInt >= 62 && Math.random() < 0.14 ? 'RED' : 'YELLOW';
      const playerName = offender?.name ?? cardClub.shortCode;
      const comm = buildCardCommentary(playerName, cardClub.shortCode, cardClub.name, cardType);
      const ev: MatchEvent = {
        minute: minuteInt,
        type: 'CARD',
        clubId: cardClub.id,
        playerName,
        cardType,
        voiceCue: comm.voiceCue,
        detail: comm.detail,
      };
      s.events = [ev, ...s.events];
      setEventsFeed([...s.events]);
      soundEngine.playCardAlert(cardType === 'RED');
      soundEngine.speakMatchCommentary(comm.voiceCue, cardType === 'RED' ? 'HIGH' : 'NORMAL');
    } else if (Math.random() < 0.45) {
      const { scorer: shooter } = pickPlayer(attClub);
      const comm = buildChanceCommentary(attClub.shortCode, attClub.name, shooter?.name);
      const ev: MatchEvent = {
        minute: minuteInt,
        type: 'CHANCE',
        clubId: attClub.id,
        ...(shooter?.name ? { playerName: shooter.name } : {}),
        voiceCue: comm.voiceCue,
        detail: comm.detail,
      };
      s.events = [ev, ...s.events];
      setEventsFeed([...s.events]);
      soundEngine.speakMatchCommentary(comm.voiceCue, 'NORMAL');
    } else {
      const comm = buildSaveCommentary(attClub.shortCode, defClub.name, defClub.shortCode);
      const ev: MatchEvent = {
        minute: minuteInt,
        type: 'SAVE',
        clubId: defClub.id,
        voiceCue: comm.voiceCue,
        detail: comm.detail,
      };
      s.events = [ev, ...s.events];
      setEventsFeed([...s.events]);
      soundEngine.speakMatchCommentary(comm.voiceCue, 'NORMAL');
    }
  };

  const finalizeMatch = (s: SimState) => {
    if (s.finished) return;
    s.finished = true;
    setFinished(true);
    setDisplayMinute(90);
    setElapsedRealSec(60);
    soundEngine.playWhistle();

    const activeShared = sharedMatchRef.current;
    const finalHomeGoals = activeShared ? activeShared.homeGoals : s.homeGoals;
    const finalAwayGoals = activeShared ? activeShared.awayGoals : s.awayGoals;

    if (activeShared) {
      s.homeGoals = activeShared.homeGoals;
      s.awayGoals = activeShared.awayGoals;
      s.goalScorerIds = [...activeShared.goalScorerIds];
      s.assistIds = [...activeShared.assistIds];
      s.homeMentality = activeShared.homeMentality;
      s.awayMentality = activeShared.awayMentality;
      setHomeScore(activeShared.homeGoals);
      setAwayScore(activeShared.awayGoals);
      setMavericks(activeShared.mavericks);
      if (activeShared.mavericks.length > 0) {
        soundEngine.playMaverickBonus();
      }
    } else {
      const hClub = homeClubRef.current;
      const aClub = awayClubRef.current;
      const homeUpdated: Club = { ...hClub, mentality: s.homeMentality };
      const awayUpdated: Club = { ...aClub, mentality: s.awayMentality };
      let mavs: MaverickAward[] = [];
      if (s.homeGoals > s.awayGoals) {
        mavs = evaluateMatchMavericks(
          homeUpdated,
          awayUpdated,
          s.homeGoals,
          s.awayGoals,
          season,
          fixture.matchweek,
          fixture.isBrotherDerby
        );
      } else if (s.awayGoals > s.homeGoals) {
        mavs = evaluateMatchMavericks(
          awayUpdated,
          homeUpdated,
          s.awayGoals,
          s.homeGoals,
          season,
          fixture.matchweek,
          fixture.isBrotherDerby
        );
      }
      setMavericks(mavs);
      if (mavs.length > 0) {
        soundEngine.playMaverickBonus();
      }
    }

    const hClub = homeClubRef.current;
    const aClub = awayClubRef.current;
    if (isCupMatch) {
      const resolved = resolveCupTieWinner(
        hClub.id,
        aClub.id,
        finalHomeGoals,
        finalAwayGoals,
        `cup::${fixture.id}::S${season}`
      );
      setCupPens(resolved);
      const winClub = resolved.winnerClubId === hClub.id ? hClub : aClub;
      soundEngine.speakMatchCommentary(
        buildFullTimeCommentary(
          hClub.name,
          aClub.name,
          finalHomeGoals,
          finalAwayGoals,
          hClub.stadiumName,
          resolved.homePenalties !== undefined
            ? {
                homePenalties: resolved.homePenalties,
                awayPenalties: resolved.awayPenalties,
                winnerName: winClub.name,
              }
            : undefined
        ),
        'HIGH'
      );
    } else {
      soundEngine.speakMatchCommentary(
        buildFullTimeCommentary(
          hClub.name,
          aClub.name,
          finalHomeGoals,
          finalAwayGoals,
          hClub.stadiumName
        ),
        'HIGH'
      );
    }
  };

  useEffect(() => {
    submittedRef.current = false;
    const hClub = homeClubRef.current;
    const aClub = awayClubRef.current;
    const activeShared = sharedMatchRef.current;

    const initMin = activeShared ? computeSharedMinute(activeShared) : 0;
    const initMinInt = Math.floor(initMin);
    simRef.current = {
      minute: initMin,
      finished: false,
      homeGoals: 0,
      awayGoals: 0,
      homeMentality: activeShared?.homeMentality ?? hClub.mentality,
      awayMentality: activeShared?.awayMentality ?? aClub.mentality,
      ballX: 0.5,
      ballY: 0.5,
      ballTargetX: 0.5,
      ballTargetY: 0.5,
      possession: 'HOME',
      goalFlashTimer: 0,
      nextEventMinute: 5,
      nextChantMinute: 18,
      revealedSharedCount: 0,
      particles: [],
      events: [],
      goalScorerIds: activeShared ? [...activeShared.goalScorerIds] : [],
      assistIds: activeShared ? [...activeShared.assistIds] : [],
    };
    setHomeScore(0);
    setAwayScore(0);
    setCupPens(null);
    setGoalBanner(null);
    setEventsFeed([]);
    setFinished(false);
    setMavericks([]);
    setDisplayMinute(initMinInt);
    setElapsedRealSec(Math.min(60, initMin / 1.5));

    // Catch up already-elapsed shared events silently if joining a Brother Derby mid-game
    if (activeShared && initMinInt > 0) {
      const s = simRef.current;
      while (
        s.revealedSharedCount < sortedSharedEvents.length &&
        sortedSharedEvents[s.revealedSharedCount].minute <= initMinInt
      ) {
        revealSharedEvent(s, sortedSharedEvents[s.revealedSharedCount], false);
        s.revealedSharedCount += 1;
      }
    }

    soundEngine.playWhistle();
    soundEngine.speakMatchCommentary(
      buildKickoffCommentary(hClub.name, aClub.name, hClub.stadiumName, fixture.isBrotherDerby),
      'HIGH'
    );

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      const s = simRef.current;
      const curHome = homeClubRef.current;
      const curAway = awayClubRef.current;
      const curShared = sharedMatchRef.current;
      const canvas = canvasRef.current;

      const curHomeKit =
        curShared?.homeKit ??
        (curHome.kits ?? getDefaultClubKits(curHome.primaryColor, curHome.secondaryColor)).home;
      const curAwayKit =
        curShared?.awayKit ??
        (curAway.kits ?? getDefaultClubKits(curAway.primaryColor, curAway.secondaryColor)).away;
      const curHomeSponsors =
        curShared?.homeSponsorBranding ?? getClubSponsorBranding(curHome);
      const curAwaySponsors =
        curShared?.awaySponsorBranding ?? getClubSponsorBranding(curAway);

      const homeSlots = FORMATIONS[curHome.formation].slots;
      const awaySlots = FORMATIONS[curAway.formation].slots;

      if (!s.finished) {
        // STRICT REAL-TIME WALL-CLOCK SYNC FOR BROTHER DERBY
        if (curShared) {
          s.minute = computeSharedMinute(curShared);
        } else {
          s.minute = Math.min(90, s.minute + dt * 1.5 * speedRef.current);
        }

        const minInt = Math.floor(s.minute);
        setDisplayMinute(minInt);
        setElapsedRealSec(Math.min(60, s.minute / 1.5));

        if (minInt >= s.nextChantMinute && minInt < 88) {
          soundEngine.playCrowdChantPulse();
          s.nextChantMinute = minInt + 22;
        }

        if (curShared) {
          while (
            s.revealedSharedCount < sortedSharedEvents.length &&
            sortedSharedEvents[s.revealedSharedCount].minute <= minInt
          ) {
            revealSharedEvent(s, sortedSharedEvents[s.revealedSharedCount], true);
            s.revealedSharedCount += 1;
          }
        } else if (minInt >= s.nextEventMinute && minInt < 90) {
          resolveHighlight(s, minInt);
          s.nextEventMinute = minInt + 6 + Math.floor(Math.random() * 7);
        }

        // Wander ball smoothly during open play
        const wanderRate = curShared ? 2.4 : 2.4 * speedRef.current;
        if (Math.random() < dt * wanderRate) {
          s.ballTargetX =
            s.possession === 'HOME'
              ? 0.42 + Math.random() * 0.42
              : 0.16 + Math.random() * 0.42;
          s.ballTargetY = 0.16 + Math.random() * 0.68;
        }

        if (s.minute >= 90) {
          if (curShared) {
            while (s.revealedSharedCount < sortedSharedEvents.length) {
              revealSharedEvent(s, sortedSharedEvents[s.revealedSharedCount], false);
              s.revealedSharedCount += 1;
            }
          }
          finalizeMatch(s);
        }
      }

      // Smooth ball interpolation
      s.ballX += (s.ballTargetX - s.ballX) * Math.min(1, dt * 6);
      s.ballY += (s.ballTargetY - s.ballY) * Math.min(1, dt * 6);
      s.goalFlashTimer = Math.max(0, s.goalFlashTimer - dt);

      // Update confetti / goal particles
      s.particles = s.particles
        .map((p) => ({
          ...p,
          x: p.x + p.vx * dt,
          y: p.y + p.vy * dt,
          life: p.life - dt,
        }))
        .filter((p) => p.life > 0);

      // Draw High-Visibility Stadium Bowl, Animated Crowds, LED Sponsor Boards & Custom-Kit Pitch
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          const padX = 66;
          const padY = 58;
          const stadiumLvl = Math.max(1, curHome.facilities?.stadium ?? 1);
          const fillRatio = Math.max(0.32, Math.min(1, attendanceStats.fillPct / 100));

          // Stadium Concrete Bowl Surround
          ctx.fillStyle = '#0D1724';
          ctx.fillRect(0, 0, w, h);

          // Four-Sided Tiered Spectator Stands
          ctx.fillStyle = '#17273A';
          ctx.fillRect(padX - 18, 4, w - (padX - 18) * 2, padY - 14);
          ctx.fillRect(padX - 18, h - padY + 10, w - (padX - 18) * 2, padY - 14);
          ctx.fillRect(4, padY - 10, padX - 18, h - (padY - 10) * 2);
          ctx.fillRect(w - padX + 14, padY - 10, padX - 18, h - (padY - 10) * 2);

          // Terrace Step Lines
          ctx.strokeStyle = 'rgba(255,255,255,0.08)';
          ctx.lineWidth = 1;
          [14, 24, 34].forEach((offset) => {
            ctx.beginPath();
            ctx.moveTo(padX - 16, offset);
            ctx.lineTo(w - padX + 16, offset);
            ctx.moveTo(padX - 16, h - offset);
            ctx.lineTo(w - padX + 16, h - offset);
            ctx.stroke();
          });

          // Visible Animated Stadium Crowds (North, South, West, East stands) scaled to attendanceStats.fillPct
          const isCelebrating = s.goalFlashTimer > 0;
          const topRows = Math.min(4, Math.max(2, Math.ceil(stadiumLvl * 0.8)));
          const colsHoriz = 48 + stadiumLvl * 8;
          for (let row = 0; row < topRows; row++) {
            const ty = 11 + row * 9;
            const by = h - 11 - row * 9;
            for (let i = 0; i < colsHoriz; i++) {
              const cx = padX - 8 + ((i + 0.5) / colsHoriz) * (w - (padX - 8) * 2);
              const seatSeed = ((i * 37 + row * 17) % 100) / 100;
              const occupied = seatSeed <= fillRatio;
              const waveY = occupied
                ? Math.sin(now * (isCelebrating ? 0.022 : 0.0045) + i * 0.42 + row * 0.6) *
                  (isCelebrating ? 3.8 : 1.7)
                : 0;
              const isAwayBlock = i > colsHoriz * 0.74;
              const fanKit = isAwayBlock ? curAwayKit : curHomeKit;

              if (!occupied) {
                ctx.fillStyle = '#0B131E';
                ctx.fillRect(cx - 2.5, ty - 2, 5, 4);
                ctx.fillRect(cx - 2.5, by - 2, 5, 4);
                continue;
              }

              const shirtColor =
                i % 6 === 0
                  ? fanKit.accentColor
                  : i % 3 === 0
                    ? fanKit.secondaryColor
                    : fanKit.primaryColor;

              // Top Stand Fan (jersey torso + head)
              ctx.fillStyle = shirtColor;
              ctx.fillRect(cx - 3, ty + waveY - 1, 6, 4.8);
              ctx.fillStyle = '#FDE68A';
              ctx.beginPath();
              ctx.arc(cx, ty + waveY - 2.4, 1.8, 0, Math.PI * 2);
              ctx.fill();

              // Bottom Stand Fan
              ctx.fillStyle = shirtColor;
              ctx.fillRect(cx - 3, by - waveY - 2, 6, 4.8);
              ctx.fillStyle = '#FDE68A';
              ctx.beginPath();
              ctx.arc(cx, by - waveY - 3.4, 1.8, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Left (Home Ultras) & Right (Away Fans) Goal-End Crowds
          const sideRows = Math.min(3, Math.max(2, Math.ceil(stadiumLvl * 0.65)));
          const sideFans = 26 + stadiumLvl * 4;
          for (let r = 0; r < sideRows; r++) {
            const lx = 12 + r * 11;
            const rx = w - 12 - r * 11;
            for (let j = 0; j < sideFans; j++) {
              const cy = padY + ((j + 0.5) / sideFans) * (h - padY * 2);
              const occupied = (((j * 29 + r * 13) % 100) / 100) <= fillRatio;
              if (!occupied) continue;
              const bounce =
                Math.sin(now * (isCelebrating ? 0.024 : 0.005) + j * 0.5) *
                (isCelebrating ? 3.2 : 1.4);

              ctx.fillStyle = j % 3 === 0 ? curHomeKit.secondaryColor : curHomeKit.primaryColor;
              ctx.fillRect(lx - 2.4, cy + bounce - 2.5, 4.8, 5);
              ctx.fillStyle = '#FDE68A';
              ctx.beginPath();
              ctx.arc(lx, cy + bounce - 3.8, 1.6, 0, Math.PI * 2);
              ctx.fill();

              ctx.fillStyle = j % 3 === 0 ? curAwayKit.secondaryColor : curAwayKit.primaryColor;
              ctx.fillRect(rx - 2.4, cy - bounce - 2.5, 4.8, 5);
              ctx.fillStyle = '#FDE68A';
              ctx.beginPath();
              ctx.arc(rx, cy - bounce - 3.8, 1.6, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Animated Waving Supporter Flags in Stands
          for (let f = 0; f < 5; f++) {
            const fx = padX + 45 + f * ((w - padX * 2 - 90) / 4);
            const flagSwing = Math.sin(now * 0.008 + f * 1.4) * 5;
            const isAwayFlag = f >= 4;
            ctx.strokeStyle = '#E2E8F0';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(fx, padY - 14);
            ctx.lineTo(fx + flagSwing * 0.35, padY - 29);
            ctx.stroke();
            ctx.fillStyle = isAwayFlag ? curAwayKit.primaryColor : curHomeKit.primaryColor;
            ctx.beginPath();
            ctx.moveTo(fx + flagSwing * 0.35, padY - 29);
            ctx.lineTo(fx + 14 + flagSwing, padY - 25);
            ctx.lineTo(fx + flagSwing * 0.35, padY - 20);
            ctx.closePath();
            ctx.fill();
          }

          // Illuminated Perimeter LED Sponsor Ad Boards (Top & Bottom Touchlines)
          const pitchW = w - padX * 2;
          const pitchH = h - padY * 2;
          const sponsorPanels = [
            curHomeSponsors.stadium
              ? curHomeSponsors.stadium.toUpperCase()
              : curHome.stadiumName.toUpperCase(),
            curHomeSponsors.kit
              ? `KIT: ${curHomeSponsors.kit.toUpperCase()}`
              : `${curHome.shortCode} OFFICIAL`,
            curHomeSponsors.sleeve
              ? curHomeSponsors.sleeve.toUpperCase()
              : `${curHome.shortCode} vs ${curAway.shortCode}`,
            curAwaySponsors.kit
              ? `${curAway.shortCode} x ${curAwaySponsors.kit.toUpperCase()}`
              : curAway.name.toUpperCase(),
          ];
          const boardScrollShift = Math.floor(now / 4000) % sponsorPanels.length;

          ctx.fillStyle = '#060C14';
          ctx.fillRect(padX, padY - 13, pitchW, 11);
          ctx.fillRect(padX, h - padY + 2, pitchW, 11);

          const panelW = pitchW / sponsorPanels.length;
          ctx.font = 'bold 8.5px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          sponsorPanels.forEach((_, idx) => {
            const label = sponsorPanels[(idx + boardScrollShift) % sponsorPanels.length];
            const px = padX + idx * panelW;
            ctx.fillStyle = idx % 2 === 0 ? '#0F1C2E' : '#13243B';
            ctx.fillRect(px + 1, padY - 12, panelW - 2, 9);
            ctx.fillRect(px + 1, h - padY + 3, panelW - 2, 9);
            ctx.fillStyle =
              idx === 0 ? '#FBBF24' : idx === 1 ? '#34D399' : idx === 2 ? '#38BDF8' : '#F8FAFC';
            ctx.fillText(label.slice(0, 18), px + panelW / 2, padY - 7.5);
            ctx.fillText(label.slice(0, 18), px + panelW / 2, h - padY + 7.5);
          });

          // Bright High-Contrast Floodlight Corner Beams
          const lightAlpha = 0.1 + stadiumLvl * 0.04;
          (
            [
              [14, 14],
              [w - 14, 14],
              [14, h - 14],
              [w - 14, h - 14],
            ] as [number, number][]
          ).forEach(([lx, ly]) => {
            const grad = ctx.createRadialGradient(lx, ly, 2, lx, ly, 65 + stadiumLvl * 10);
            grad.addColorStop(0, `rgba(254, 243, 199, ${lightAlpha * 2.4})`);
            grad.addColorStop(1, 'rgba(254, 243, 199, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(lx, ly, 65 + stadiumLvl * 10, 0, Math.PI * 2);
            ctx.fill();
          });

          // Bright Broadcast Emerald Turf Stripes
          const stripes = 14;
          const sw = pitchW / stripes;
          for (let i = 0; i < stripes; i++) {
            ctx.fillStyle = i % 2 === 0 ? '#177E49' : '#12693C';
            ctx.fillRect(padX + i * sw, padY, sw + 1, pitchH);
          }

          // Crisp White Pitch Markings
          ctx.strokeStyle = 'rgba(255,255,255,0.78)';
          ctx.lineWidth = 2;
          ctx.strokeRect(padX, padY, pitchW, pitchH);

          ctx.beginPath();
          ctx.moveTo(w / 2, padY);
          ctx.lineTo(w / 2, h - padY);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(w / 2, h / 2, 54, 0, Math.PI * 2);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(w / 2, h / 2, 4, 0, Math.PI * 2);
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();

          const boxW = 94;
          const boxH = 204;
          ctx.strokeRect(padX, (h - boxH) / 2, boxW, boxH);
          ctx.strokeRect(w - padX - boxW, (h - boxH) / 2, boxW, boxH);
          ctx.strokeRect(padX, (h - 94) / 2, 34, 94);
          ctx.strokeRect(w - padX - 34, (h - 94) / 2, 34, 94);

          // Goal Nets
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.fillRect(padX - 13, (h - 68) / 2, 13, 68);
          ctx.fillRect(w - padX, (h - 68) / 2, 13, 68);
          ctx.strokeRect(padX - 13, (h - 68) / 2, 13, 68);
          ctx.strokeRect(w - padX, (h - 68) / 2, 13, 68);

          const shift = (s.ballX - 0.5) * 0.18;

          const drawPlayerToken = (
            px: number,
            py: number,
            kit: JerseyDesign,
            isGk: boolean,
            numberLabel: number
          ) => {
            const bodyColor = isGk ? '#F59E0B' : kit.primaryColor;
            const trimColor = isGk ? '#0B1117' : kit.secondaryColor;
            ctx.save();
            ctx.beginPath();
            ctx.arc(px, py, 11, 0, Math.PI * 2);
            ctx.fillStyle = bodyColor;
            ctx.fill();
            if (!isGk && kit.pattern !== 'SOLID') {
              ctx.save();
              ctx.clip();
              ctx.fillStyle = trimColor;
              if (kit.pattern === 'HOOPS') {
                ctx.fillRect(px - 11, py - 3, 22, 6);
              } else if (kit.pattern === 'SASH') {
                ctx.beginPath();
                ctx.moveTo(px - 11, py + 8);
                ctx.lineTo(px + 8, py - 11);
                ctx.lineTo(px + 13, py - 6);
                ctx.lineTo(px - 6, py + 13);
                ctx.closePath();
                ctx.fill();
              } else {
                ctx.fillRect(px - 2.5, py - 11, 5, 22);
              }
              ctx.restore();
            }
            ctx.lineWidth = 2;
            ctx.strokeStyle = kit.accentColor || '#FFFFFF';
            ctx.stroke();

            ctx.fillStyle = '#FFFFFF';
            ctx.strokeStyle = 'rgba(0,0,0,0.7)';
            ctx.lineWidth = 2.2;
            ctx.font = 'bold 8.5px monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.strokeText(String(numberLabel), px, py + 0.5);
            ctx.fillText(String(numberLabel), px, py + 0.5);
            ctx.restore();
          };

          homeSlots.forEach((slot, idx) => {
            const normX = slot.role === 'GK' ? 0.06 : 1 - slot.y / 100;
            const px =
              padX +
              Math.max(0.04, Math.min(0.92, normX * 0.78 + (slot.role === 'GK' ? 0 : shift))) *
                pitchW;
            const py =
              padY +
              (slot.x / 100) * pitchH +
              Math.sin(now * 0.003 + idx) * 3;
            drawPlayerToken(px, py, curHomeKit, slot.role === 'GK', idx + 1);
          });

          awaySlots.forEach((slot, idx) => {
            const normX = slot.role === 'GK' ? 0.94 : slot.y / 100;
            const px =
              padX +
              Math.max(0.08, Math.min(0.96, 1 - (1 - normX) * 0.78 + (slot.role === 'GK' ? 0 : shift))) *
                pitchW;
            const py =
              padY +
              ((100 - slot.x) / 100) * pitchH +
              Math.cos(now * 0.003 + idx) * 3;
            drawPlayerToken(px, py, curAwayKit, slot.role === 'GK', idx + 1);
          });

          const bx = padX + s.ballX * pitchW;
          const by = padY + s.ballY * pitchH;
          ctx.beginPath();
          ctx.arc(bx + 2, by + 3, 6.5, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(0,0,0,0.45)';
          ctx.fill();

          ctx.beginPath();
          ctx.arc(bx, by, 6.5, 0, Math.PI * 2);
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = '#0F172A';
          ctx.stroke();

          s.particles.forEach((p) => {
            ctx.globalAlpha = Math.max(0, p.life);
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x * w, p.y * h, 4.5, 0, Math.PI * 2);
            ctx.fill();
          });
          ctx.globalAlpha = 1;

          if (s.goalFlashTimer > 0) {
            ctx.fillStyle = `rgba(251, 191, 36, ${s.goalFlashTimer * 0.16})`;
            ctx.fillRect(0, 0, w, h);
          }
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [fixture.id, season, effectiveShared?.fixtureId, sortedSharedEvents]);

  const handleSkip = () => {
    // Disallow local premature skip while a synced Brother Derby is actively counting in real time
    if (isSharedSynced && simRef.current.minute < 90) {
      return;
    }
    soundEngine.playClick();
    const s = simRef.current;
    if (sharedMatchRef.current) {
      while (s.revealedSharedCount < sortedSharedEvents.length) {
        revealSharedEvent(s, sortedSharedEvents[s.revealedSharedCount], false);
        s.revealedSharedCount += 1;
      }
    } else {
      while (s.nextEventMinute < 90) {
        resolveHighlight(s, s.nextEventMinute);
        s.nextEventMinute += 7 + Math.floor(Math.random() * 7);
      }
    }
    s.minute = 90;
    finalizeMatch(s);
  };

  const handleFinishClose = () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    soundEngine.playClick();
    soundEngine.stopCommentary();
    const s = simRef.current;
    const activeShared = sharedMatchRef.current;
    const finalHomeGoals = activeShared ? activeShared.homeGoals : s.homeGoals;
    const finalAwayGoals = activeShared ? activeShared.awayGoals : s.awayGoals;
    const cupResolution = isCupMatch
      ? cupPens ??
        resolveCupTieWinner(
          homeClub.id,
          awayClub.id,
          finalHomeGoals,
          finalAwayGoals,
          `cup::${fixture.id}::S${season}`
        )
      : undefined;
    onComplete({
      fixtureId: fixture.id,
      homeGoals: finalHomeGoals,
      awayGoals: finalAwayGoals,
      events: activeShared ? activeShared.events : s.events,
      mavericks: activeShared ? activeShared.mavericks : mavericks,
      goalScorerIds: activeShared ? activeShared.goalScorerIds : s.goalScorerIds,
      assistIds: activeShared ? activeShared.assistIds : s.assistIds,
      homeMentality: activeShared ? activeShared.homeMentality : s.homeMentality,
      awayMentality: activeShared ? activeShared.awayMentality : s.awayMentality,
      ...(cupResolution?.winnerClubId ? { winnerClubId: cupResolution.winnerClubId } : {}),
      ...(cupResolution?.homePenalties !== undefined
        ? { homePenalties: cupResolution.homePenalties }
        : {}),
      ...(cupResolution?.awayPenalties !== undefined
        ? { awayPenalties: cupResolution.awayPenalties }
        : {}),
    });
  };

  const renderMentalityButtons = (
    label: string,
    current: Mentality,
    setFn: (m: Mentality) => void,
    disabledByShared: boolean
  ) => (
    <div className="rounded-lg bg-[#0B1117] border border-white/8 p-3 flex flex-col gap-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-white">{label} Tactics</span>
        <span className="text-slate-400">
          {disabledByShared ? 'Synced Lock' : current.replace(/_/g, ' ')}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {(
          [
            { id: 'DEFENSIVE', label: 'Defensive' },
            { id: 'BALANCED', label: 'Balanced' },
            { id: 'ATTACKING', label: 'Attacking' },
            { id: 'ALL_OUT_PRESS', label: 'All-Out Press' },
          ] as { id: Mentality; label: string }[]
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            disabled={finished || disabledByShared}
            onClick={() => {
              soundEngine.playClick();
              setFn(m.id);
            }}
            className={`py-1.5 px-2 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
              current === m.id
                ? 'bg-emerald-500 text-slate-950'
                : disabledByShared
                  ? 'bg-[#131D28] text-slate-600 cursor-not-allowed'
                  : 'bg-[#131D28] text-slate-300 hover:bg-[#1B2837] cursor-pointer'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>
    </div>
  );

  const homeCash = getClubMatchdayIncome(homeClub, true);
  const awayCash = getClubMatchdayIncome(awayClub, false);

  return (
    <div className="fixed inset-0 z-50 bg-[#080D13]/95 flex items-center justify-center p-3 md:p-5 overflow-y-auto">
      <div className="w-full max-w-6xl rounded-2xl bg-[#131D28] border border-white/10 overflow-hidden flex flex-col">
        {/* Broadcast Scorebug Header */}
        <div className="px-4 md:px-6 py-3.5 bg-[#0B1117] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {isCupMatch ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/15 border border-sky-400/40 text-xs font-mono font-bold text-sky-300">
                <Trophy className="w-3.5 h-3.5" />
                <span>CHAMPIONS CUP</span>
              </span>
            ) : (
              <span className="text-xs font-mono text-emerald-400">
                MW {fixture.matchweek} {fixture.isBrotherDerby ? '· BROTHER DERBY' : '· LIVE MATCHDAY'}
              </span>
            )}
            {isSharedSynced && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-400/15 border border-amber-400/40 text-[10px] font-mono font-bold text-amber-300">
                <Radio className="w-3 h-3 animate-pulse" />
                ZERO-DRIFT LIVE SYNC
              </span>
            )}
            <span className="text-xs text-slate-300">
              {homeSponsors.stadium ?? homeClub.stadiumName} (Lv.{homeClub.facilities.stadium})
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-300">
              <Users className="w-3 h-3" />
              {attendanceStats.attendance.toLocaleString()}/{attendanceStats.capacity.toLocaleString()} · {attendanceStats.fillPct}%
            </span>
          </div>

          <div className="flex items-center gap-3 md:gap-4">
            <div className="flex items-center gap-2">
              <div className="hidden sm:block">
                <ClubJersey
                  design={homeKit}
                  crestId={homeClub.crestId}
                  crestImageUrl={homeClub.crestImageUrl}
                  shortCode={homeClub.shortCode}
                  kitSponsorName={homeSponsors.kit}
                  sleeveSponsorName={homeSponsors.sleeve}
                  size={36}
                />
              </div>
              <span className="font-display text-lg md:text-2xl font-bold text-white">
                {homeClub.name}
              </span>
              <ClubCrest
                crestId={homeClub.crestId}
                crestImageUrl={homeClub.crestImageUrl}
                primaryColor={homeKit.primaryColor}
                secondaryColor={homeKit.secondaryColor}
                size={30}
              />
            </div>

            <div className="px-4 py-1.5 rounded-lg bg-[#16222F] border border-white/10 flex items-center gap-3 font-mono tabular-nums">
              <span className="text-2xl font-bold text-white">{homeScore}</span>
              <div className="flex flex-col items-center leading-tight">
                <span className="text-xs text-emerald-400 font-bold">
                  {finished ? 'FT' : `${displayMinute}'`}
                </span>
                <span className="text-[10px] text-slate-400">
                  {finished ? '01:00 / 01:00' : `${formatClock(elapsedRealSec)} / 01:00`}
                </span>
              </div>
              <span className="text-2xl font-bold text-white">{awayScore}</span>
            </div>

            <div className="flex items-center gap-2">
              <ClubCrest
                crestId={awayClub.crestId}
                crestImageUrl={awayClub.crestImageUrl}
                primaryColor={awayKit.primaryColor}
                secondaryColor={awayKit.secondaryColor}
                size={30}
              />
              <span className="font-display text-lg md:text-2xl font-bold text-white">
                {awayClub.name}
              </span>
              <div className="hidden sm:block">
                <ClubJersey
                  design={awayKit}
                  crestId={awayClub.crestId}
                  crestImageUrl={awayClub.crestImageUrl}
                  shortCode={awayClub.shortCode}
                  kitSponsorName={awaySponsors.kit}
                  sleeveSponsorName={awaySponsors.sleeve}
                  size={36}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!finished && !isSharedSynced && (
              <>
                {[1, 2, 4].map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => setSpeed(sp)}
                    className={`px-2.5 py-1.5 rounded text-xs font-mono font-bold cursor-pointer ${
                      speed === sp
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-[#16222F] text-slate-300'
                    }`}
                  >
                    {sp}x
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleSkip}
                  className="flex items-center gap-1 px-3 py-1.5 rounded bg-[#16222F] hover:bg-[#1F3042] text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
                >
                  <FastForward className="w-3.5 h-3.5" />
                  <span>Full Time</span>
                </button>
              </>
            )}
            {!finished && isSharedSynced && (
              <span className="px-2.5 py-1.5 rounded bg-[#16222F] border border-amber-400/30 text-[11px] font-mono text-amber-300 whitespace-nowrap">
                1x Live Clock Locked
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                const next = !voiceOn;
                soundEngine.voiceEnabled = next;
                setVoiceOn(next);
                if (!next) soundEngine.stopCommentary();
              }}
              className={`flex items-center gap-1 px-2.5 py-2 rounded text-xs font-semibold cursor-pointer ${
                voiceOn
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                  : 'bg-[#16222F] text-slate-400'
              }`}
              title="Toggle Spoken Match Commentary Voices"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{voiceOn ? 'Voices On' : 'Voices Off'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.muted = !muted;
                teamMusicEngine.setGlobalMuted(soundEngine.muted);
                setMuted(soundEngine.muted);
              }}
              className="p-2 rounded bg-[#16222F] text-slate-300 hover:text-white cursor-pointer"
              aria-label="Toggle Sound"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Merit Dominance & Squad OVR Bar */}
        <div className="px-6 py-2 bg-[#0E1620] border-b border-white/8 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2 font-mono tabular-nums">
            <span className="text-slate-400">Merit XI OVR:</span>
            <strong className="text-white">{homeClub.shortCode} {homeDisplayOvr}</strong>
          </div>

          <div className="flex-1 min-w-[200px] max-w-md flex flex-col gap-1">
            <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
              <span>{homeClub.shortCode} Edge ({homeMeritPct}%)</span>
              <span>
                Stadium Boost +{attendanceStats.homeEdgeBonus} · {isSharedSynced ? 'Shared Derby Feed' : 'Match Engine'}
              </span>
              <span>{awayClub.shortCode} ({100 - homeMeritPct}%)</span>
            </div>
            <div className="h-2 rounded-full bg-[#1B2837] overflow-hidden flex">
              <div
                className="h-full transition-all duration-300"
                style={{ width: `${homeMeritPct}%`, backgroundColor: homeKit.primaryColor }}
              />
              <div
                className="h-full transition-all duration-300"
                style={{ width: `${100 - homeMeritPct}%`, backgroundColor: awayKit.primaryColor }}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 font-mono tabular-nums">
            <strong className="text-white">{awayClub.shortCode} {awayDisplayOvr}</strong>
          </div>
        </div>

        {/* Main Arena Grid */}
        <div className="p-4 md:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Isolated 2D Stadium & Pitch Canvas (8 cols) */}
          <div className="lg:col-span-8 flex flex-col gap-4">
            <div className="relative rounded-xl overflow-hidden border border-white/15 bg-[#0D1724] shadow-2xl">
              <canvas
                ref={canvasRef}
                width={860}
                height={480}
                className="w-full h-auto block"
              />

              {/* LaLiga / Arabic Goal Celebration Overlay */}
              {goalBanner && (
                <div className="absolute inset-x-4 bottom-4 rounded-xl bg-[#080D13]/95 border-2 border-amber-400/75 px-4 py-3 shadow-2xl flex items-center justify-between gap-3 animate-bounce">
                  <div className="flex items-center gap-3 min-w-0">
                    <PlayerAvatar
                      name={goalBanner.playerName}
                      position="FWD"
                      accentColor={goalBanner.kit.primaryColor}
                      size={44}
                    />
                    <ClubJersey
                      design={goalBanner.kit}
                      crestId={goalBanner.crestId}
                      crestImageUrl={goalBanner.crestImageUrl}
                      shortCode={goalBanner.shortCode}
                      kitSponsorName={goalBanner.sponsorName}
                      size={40}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-mono font-extrabold text-amber-300 truncate">
                        {goalBanner.headline}
                      </p>
                      <p className="text-[11px] font-bold text-emerald-300 truncate">
                        {goalBanner.subline}
                      </p>
                      <p className="text-xs text-white font-semibold truncate">
                        {goalBanner.minute}&apos; {goalBanner.playerName} ({goalBanner.clubName})
                        {goalBanner.assistName ? ` · Assist: ${goalBanner.assistName}` : ''}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {finished && (
              <div className="rounded-xl bg-[#0B1117] border border-emerald-500/30 p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="font-display text-2xl font-bold text-white">
                      Full-Time Whistle · {homeClub.shortCode} {homeScore} – {awayScore} {awayClub.shortCode}
                      {cupPens?.homePenalties !== undefined && (
                        <span className="ml-2 text-base font-mono text-sky-300">
                          ({cupPens.homePenalties}–{cupPens.awayPenalties} pens)
                        </span>
                      )}
                    </h4>
                    <p className="text-xs text-slate-400 tabular-nums">
                      Gate Receipts: +${homeCash.tickets.toFixed(2)}M ({attendanceStats.attendance.toLocaleString()} fans) ·{' '}
                      {homeClub.isHuman && homeClub.squad.some((p) => p.ovr > 0) &&
                        `${homeClub.shortCode} Match Net: ${homeCash.net >= 0 ? '+' : ''}$${homeCash.net.toFixed(2)}M · `}
                      {awayClub.isHuman && awayClub.squad.some((p) => p.ovr > 0) &&
                        `${awayClub.shortCode} Match Net: ${awayCash.net >= 0 ? '+' : ''}$${awayCash.net.toFixed(2)}M`}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleFinishClose}
                    className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>{isCupMatch ? 'Record Cup Result' : 'Continue League'}</span>
                  </button>
                </div>

                {mavericks.length > 0 && (
                  <div className="pt-2 border-t border-white/10 flex flex-col gap-1.5">
                    <p className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Special Maverick Points Unlocked!</span>
                    </p>
                    {mavericks.map((m) => (
                      <div key={m.id} className="flex items-center justify-between text-xs text-slate-200">
                        <span>
                          <strong>{m.title}</strong> ({m.clubName}) — {m.description}
                        </span>
                        <span className="font-mono font-bold text-amber-400">+{m.points} Pts</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Bench & Live Commentary (4 cols) */}
          <div className="lg:col-span-4 flex flex-col gap-4">
            {homeClub.isHuman &&
              renderMentalityButtons(homeClub.name, homeMentality, setHomeMentality, isSharedSynced)}
            {awayClub.isHuman &&
              renderMentalityButtons(awayClub.name, awayMentality, setAwayMentality, isSharedSynced)}

            <div className="flex-1 rounded-xl bg-[#0B1117] border border-white/8 p-4 flex flex-col gap-3 min-h-[240px] max-h-[380px]">
              <div className="flex items-center justify-between border-b border-white/8 pb-2">
                <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-emerald-400" />
                  <span>LaLiga &amp; Arabic Live Commentary</span>
                </span>
                <span className="text-[11px] font-mono text-slate-500">{eventsFeed.length} events</span>
              </div>

              <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                {eventsFeed.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Ya salam! Kickoff under the floodlights — both clubs probing for an opening...
                  </p>
                ) : (
                  eventsFeed.map((ev, i) => {
                    const isGoal = ev.type === 'GOAL';
                    const isCard = ev.type === 'CARD';
                    const isRed = ev.cardType === 'RED';
                    const isChance = ev.type === 'CHANCE';
                    return (
                      <div
                        key={`${ev.minute}_${ev.type}_${i}`}
                        className={`text-xs p-2.5 rounded-lg flex items-center gap-2.5 ${
                          isGoal
                            ? 'bg-emerald-500/20 text-emerald-100 border border-emerald-400/45'
                            : isCard
                              ? isRed
                                ? 'bg-rose-500/20 text-rose-100 border border-rose-400/45'
                                : 'bg-amber-400/15 text-amber-100 border border-amber-400/35'
                              : isChance
                                ? 'bg-sky-500/10 text-sky-100 border border-sky-400/25'
                                : 'text-slate-300 bg-[#131D28]'
                        }`}
                      >
                        {isGoal && ev.playerName && (
                          <PlayerAvatar
                            name={ev.playerName}
                            position="FWD"
                            accentColor={
                              ev.clubId === homeClub.id
                                ? homeKit.primaryColor
                                : awayKit.primaryColor
                            }
                            size={30}
                          />
                        )}
                        {isCard && (
                          <span
                            className={`w-3.5 h-5 rounded-xs shrink-0 border border-white/30 ${
                              isRed ? 'bg-rose-500' : 'bg-amber-400'
                            }`}
                            aria-label={isRed ? 'Red Card' : 'Yellow Card'}
                          />
                        )}
                        <div className="min-w-0 leading-relaxed">
                          <span className="font-mono font-bold mr-2 text-amber-400">
                            {ev.minute}&apos;
                          </span>
                          <span>{ev.detail}</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
