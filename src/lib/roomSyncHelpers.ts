import {
  advanceChampionsCupBracket,
  applyCupMatchOutcomeToClubs,
  applyMatchOutcomeToClubs,
  buildRivalrySnapshot,
  cupTieToFixture,
  evaluateSeasonEndAndAdvance,
  generateLiveMatchScript,
  initializeChampionsCup,
  resolveCupTieWinner,
  simulateMatchInstant,
} from '../engine/simulation.ts';
import type { Club, Fixture, GameState, MaverickAward } from '../types/game.ts';
import {
  clubToPublicSummary,
  type LiveMatchSession,
  type MatchSettlementRecord,
  type MultiplayerRoomDoc,
  type PublicClubSummary,
  publicSummaryToMaskedClub,
  type RoomLeagueData,
} from '../types/multiplayer.ts';

const MAX_SETTLED_MATCH_HISTORY = 48;

export function applyPublicSummaryMatchOutcome(
  summary: PublicClubSummary,
  isHome: boolean,
  gf: number,
  ga: number,
  mavericks: MaverickAward[],
  goalScorerIds: string[],
  assistIds: string[]
): PublicClubSummary {
  const won = gf > ga;
  const drawn = gf === ga;
  const lost = gf < ga;
  const pts = won ? 3 : drawn ? 1 : 0;

  const goalCounts: Record<string, number> = {};
  goalScorerIds.forEach((id) => {
    goalCounts[id] = (goalCounts[id] || 0) + 1;
  });
  const assistCounts: Record<string, number> = {};
  assistIds.forEach((id) => {
    assistCounts[id] = (assistCounts[id] || 0) + 1;
  });

  const clubMavs = mavericks.filter((m) => m.clubId === summary.id);
  const mavPts = clubMavs.reduce((sum, m) => sum + m.points, 0);
  const dynastyGain = pts * 10 + mavPts;

  return {
    ...summary,
    leagueStats: {
      played: summary.leagueStats.played + 1,
      won: summary.leagueStats.won + (won ? 1 : 0),
      drawn: summary.leagueStats.drawn + (drawn ? 1 : 0),
      lost: summary.leagueStats.lost + (lost ? 1 : 0),
      gf: summary.leagueStats.gf + gf,
      ga: summary.leagueStats.ga + ga,
      points: summary.leagueStats.points + pts,
    },
    dynastyPoints: summary.dynastyPoints + dynastyGain,
    maverickPoints: summary.maverickPoints + mavPts,
    publicSquad: summary.publicSquad.map((p, idx) => ({
      ...p,
      goals: p.goals + (goalCounts[p.id] || 0),
      assists: p.assists + (assistCounts[p.id] || 0),
      cleanSheets:
        p.cleanSheets + (idx < 11 && ga === 0 && (p.position === 'GK' || p.position === 'DEF') ? 1 : 0),
      matchesPlayed: p.matchesPlayed + (idx < 11 ? 1 : 0),
    })),
  };
}

function buildClubsFromRoom(
  publicClubs: PublicClubSummary[],
  aiClubsFull: Club[],
  myUpdatedClub?: Club
): Club[] {
  const aiMap = new Map(aiClubsFull.map((c) => [c.id, c]));
  return publicClubs.map((pc) => {
    if (myUpdatedClub && pc.id === myUpdatedClub.id) {
      return myUpdatedClub;
    }
    if (!pc.isHuman) {
      return aiMap.get(pc.id) ?? publicSummaryToMaskedClub(pc);
    }
    return publicSummaryToMaskedClub(pc);
  });
}

function appendSettlementUnique(
  existing: MatchSettlementRecord[] | undefined,
  next: MatchSettlementRecord
): MatchSettlementRecord[] {
  const base = existing || [];
  if (base.some((m) => m.fixtureId === next.fixtureId)) {
    return base;
  }
  return [...base, next].slice(-MAX_SETTLED_MATCH_HISTORY);
}

/**
 * Simulates ONLY unplayed, unclaimed/AI fixtures in curr.currentMatchweek inside a Firestore transaction,
 * merging deltas cleanly onto curr.leagueData without ever clobbering concurrent human brother matches.
 */
export function mergeSimAiMatchesIntoRoom(curr: MultiplayerRoomDoc): {
  currentMatchweek: number;
  totalMatchweeks: number;
  leagueData: RoomLeagueData;
  simulatedCount: number;
} {
  const mw = curr.currentMatchweek;
  const season = curr.leagueData.config.seasonNumber;
  const claimedSlots = curr.leagueData.claimedSlots || [1, 2, 3];

  let nextPublicClubs = [...curr.leagueData.publicClubs];
  let nextAiClubs = [...curr.leagueData.aiClubsFull];
  let nextFixtures = [...curr.leagueData.fixtures];
  let nextMavs = [...curr.leagueData.maverickFeed];
  let nextSettled = [...(curr.leagueData.settledMatches || [])];
  let simulatedCount = 0;

  for (let i = 0; i < nextFixtures.length; i++) {
    const fix = nextFixtures[i];
    if (fix.matchweek !== mw || fix.played) continue;

    const homePub = nextPublicClubs.find((c) => c.id === fix.homeClubId);
    const awayPub = nextPublicClubs.find((c) => c.id === fix.awayClubId);
    if (!homePub || !awayPub) continue;

    const homeClaimed =
      homePub.isHuman && (Boolean(homePub.ownerUid) || claimedSlots.includes(homePub.brotherSlot || 0));
    const awayClaimed =
      awayPub.isHuman && (Boolean(awayPub.ownerUid) || claimedSlots.includes(awayPub.brotherSlot || 0));

    // Never auto-sim a fixture involving a claimed human brother
    if (homeClaimed || awayClaimed) continue;

    const homeObj =
      (!homePub.isHuman ? nextAiClubs.find((c) => c.id === homePub.id) : undefined) ??
      publicSummaryToMaskedClub(homePub);
    const awayObj =
      (!awayPub.isHuman ? nextAiClubs.find((c) => c.id === awayPub.id) : undefined) ??
      publicSummaryToMaskedClub(awayPub);

    const res = simulateMatchInstant(homeObj, awayObj, fix, season);
    const updatedPair = applyMatchOutcomeToClubs(
      [homeObj, awayObj],
      fix,
      res.homeGoals,
      res.awayGoals,
      res.events,
      res.mavericks,
      res.goalScorerIds,
      res.assistIds,
      season
    );

    const updHome = updatedPair[0];
    const updAway = updatedPair[1];

    nextAiClubs = nextAiClubs.map((ai) =>
      ai.id === updHome.id ? updHome : ai.id === updAway.id ? updAway : ai
    );

    nextPublicClubs = nextPublicClubs.map((pc) => {
      if (pc.id === updHome.id) {
        return updHome.isHuman
          ? applyPublicSummaryMatchOutcome(
              pc,
              true,
              res.homeGoals,
              res.awayGoals,
              res.mavericks,
              res.goalScorerIds,
              res.assistIds
            )
          : clubToPublicSummary(updHome, pc.ownerUid || '');
      }
      if (pc.id === updAway.id) {
        return updAway.isHuman
          ? applyPublicSummaryMatchOutcome(
              pc,
              false,
              res.awayGoals,
              res.homeGoals,
              res.mavericks,
              res.goalScorerIds,
              res.assistIds
            )
          : clubToPublicSummary(updAway, pc.ownerUid || '');
      }
      return pc;
    });

    nextFixtures[i] = {
      ...fix,
      played: true,
      homeGoals: res.homeGoals,
      awayGoals: res.awayGoals,
      events: res.events,
    };

    if (res.mavericks.length > 0) {
      nextMavs = [...res.mavericks, ...nextMavs];
    }

    nextSettled = appendSettlementUnique(nextSettled, {
      fixtureId: fix.id,
      season,
      matchweek: mw,
      homeClubId: fix.homeClubId,
      awayClubId: fix.awayClubId,
      homeGoals: res.homeGoals,
      awayGoals: res.awayGoals,
      events: res.events,
      mavericks: res.mavericks,
      goalScorerIds: res.goalScorerIds,
      assistIds: res.assistIds,
    });
    simulatedCount += 1;
  }

  return {
    currentMatchweek: curr.currentMatchweek,
    totalMatchweeks: curr.totalMatchweeks,
    simulatedCount,
    leagueData: {
      ...curr.leagueData,
      publicClubs: nextPublicClubs,
      aiClubsFull: nextAiClubs,
      fixtures: nextFixtures,
      maverickFeed: nextMavs,
      settledMatches: nextSettled,
    },
  };
}

/**
 * Atomically merges ONE completed fixture into curr.leagueData inside a Firestore transaction.
 * Idempotent: if fixtureId is already marked played in curr.leagueData.fixtures or settledMatches,
 * stats/goals/points are NOT re-applied. Computes matchweek / season advance INSIDE the transaction
 * from the merged fixtures so concurrent finishes never miss a matchweek or stall at MW 9.
 */
export function mergeMatchSettlementIntoRoom(
  curr: MultiplayerRoomDoc,
  settlement: MatchSettlementRecord,
  myUpdatedClub?: Club
): {
  currentMatchweek: number;
  totalMatchweeks: number;
  leagueData: RoomLeagueData;
  seasonAdvanced: boolean;
  nextMyClubAfterSeason?: Club;
} {
  const existingFix = curr.leagueData.fixtures.find((f) => f.id === settlement.fixtureId);
  const alreadySettled =
    Boolean(existingFix?.played) ||
    (curr.leagueData.settledMatches || []).some((m) => m.fixtureId === settlement.fixtureId);

  const nextLiveMatches = { ...(curr.leagueData.liveMatches || {}) };
  delete nextLiveMatches[settlement.fixtureId];

  if (alreadySettled) {
    return {
      currentMatchweek: curr.currentMatchweek,
      totalMatchweeks: curr.totalMatchweeks,
      seasonAdvanced: false,
      leagueData: {
        ...curr.leagueData,
        liveMatches: nextLiveMatches,
      },
    };
  }

  const mergedFixtures = curr.leagueData.fixtures.map((wf) =>
    wf.id === settlement.fixtureId
      ? {
          ...wf,
          played: true,
          homeGoals: settlement.homeGoals,
          awayGoals: settlement.awayGoals,
          events: settlement.events,
        }
      : wf
  );

  // Update AI club full docs if home/away is an AI club
  const nextAiClubs = curr.leagueData.aiClubsFull.map((ai) => {
    if (ai.id !== settlement.homeClubId && ai.id !== settlement.awayClubId) {
      return ai;
    }
    const [updatedAi] = applyMatchOutcomeToClubs(
      [ai],
      existingFix ?? {
        id: settlement.fixtureId,
        matchweek: settlement.matchweek,
        homeClubId: settlement.homeClubId,
        awayClubId: settlement.awayClubId,
        played: true,
        homeGoals: settlement.homeGoals,
        awayGoals: settlement.awayGoals,
        events: settlement.events,
        isBrotherDerby: false,
      },
      settlement.homeGoals,
      settlement.awayGoals,
      settlement.events,
      settlement.mavericks,
      settlement.goalScorerIds,
      settlement.assistIds,
      settlement.season
    );
    return updatedAi;
  });

  const nextAiMap = new Map(nextAiClubs.map((c) => [c.id, c]));

  const nextPublicClubs = curr.leagueData.publicClubs.map((pc) => {
    if (pc.id !== settlement.homeClubId && pc.id !== settlement.awayClubId) {
      return pc;
    }
    if (myUpdatedClub && pc.id === myUpdatedClub.id) {
      return clubToPublicSummary(myUpdatedClub, pc.ownerUid || '');
    }
    if (!pc.isHuman) {
      const updAi = nextAiMap.get(pc.id);
      return updAi ? clubToPublicSummary(updAi, pc.ownerUid || '') : pc;
    }
    const isHome = pc.id === settlement.homeClubId;
    return applyPublicSummaryMatchOutcome(
      pc,
      isHome,
      isHome ? settlement.homeGoals : settlement.awayGoals,
      isHome ? settlement.awayGoals : settlement.homeGoals,
      settlement.mavericks,
      settlement.goalScorerIds,
      settlement.assistIds
    );
  });

  const nextSettled = appendSettlementUnique(curr.leagueData.settledMatches, settlement);
  const nextMavs =
    settlement.mavericks.length > 0
      ? [...settlement.mavericks, ...curr.leagueData.maverickFeed]
      : curr.leagueData.maverickFeed;

  const mw = curr.currentMatchweek;
  const unplayedInMw = mergedFixtures.filter((f) => f.matchweek === mw && !f.played);

  if (unplayedInMw.length === 0 && mw >= curr.totalMatchweeks) {
    const clubsForEval = buildClubsFromRoom(nextPublicClubs, nextAiClubs, myUpdatedClub);
    const preSeasonState: GameState = {
      screen: 'PLAYING',
      config: curr.leagueData.config,
      clubs: clubsForEval,
      fixtures: mergedFixtures,
      currentMatchweek: mw,
      totalMatchweeks: curr.totalMatchweeks,
      activeBrotherIndex: 0,
      marketPool: curr.leagueData.marketPool,
      tradeOffers: curr.leagueData.tradeOffers,
      maverickFeed: nextMavs,
      seasonHistory: curr.leagueData.seasonHistory,
      rivalryHistory: curr.leagueData.rivalryHistory || [],
      championsCup: curr.leagueData.championsCup,
    };
    const { summary, nextState } = evaluateSeasonEndAndAdvance(preSeasonState);
    const nextMyClubAfterSeason = myUpdatedClub
      ? nextState.clubs.find((c) => c.id === myUpdatedClub.id)
      : undefined;

    return {
      currentMatchweek: nextState.currentMatchweek,
      totalMatchweeks: nextState.totalMatchweeks,
      seasonAdvanced: true,
      nextMyClubAfterSeason,
      leagueData: {
        ...curr.leagueData,
        config: nextState.config,
        publicClubs: nextState.clubs.map((c) =>
          clubToPublicSummary(
            c,
            nextPublicClubs.find((p) => p.id === c.id)?.ownerUid || ''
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
        championsCup: nextState.championsCup,
        // IMPORTANT: Preserve settledMatches from the ending season so rival brothers
        // reconcile their final match before season_end_N runs on their private vault.
        settledMatches: nextSettled,
        liveMatches: {},
      },
    };
  }

  const shouldAdvanceMw = unplayedInMw.length === 0;
  let nextHistory = curr.leagueData.rivalryHistory || [];
  if (shouldAdvanceMw) {
    const clubsForSnap = buildClubsFromRoom(nextPublicClubs, nextAiClubs, myUpdatedClub);
    const snap = buildRivalrySnapshot(clubsForSnap, curr.leagueData.config.seasonNumber, mw);
    if (snap && !nextHistory.some((h) => h.label === snap.label)) {
      nextHistory = [...nextHistory, snap];
    }
  }

  return {
    currentMatchweek: shouldAdvanceMw ? mw + 1 : mw,
    totalMatchweeks: curr.totalMatchweeks,
    seasonAdvanced: false,
    leagueData: {
      ...curr.leagueData,
      publicClubs: nextPublicClubs,
      aiClubsFull: nextAiClubs,
      fixtures: mergedFixtures,
      maverickFeed: nextMavs,
      rivalryHistory: nextHistory,
      settledMatches: nextSettled,
      liveMatches: nextLiveMatches,
    },
  };
}

/**
 * Ensures a single authoritative LiveMatchSession exists for a Brother Derby fixture.
 * Whichever brother starts first locks the seeded script into curr.leagueData.liveMatches[fixtureId];
 * the other brother receives the identical session so both watch the exact same game.
 */
export function resolveOrInitLiveDerbySession(
  curr: MultiplayerRoomDoc,
  params: {
    roomCode: string;
    fixtureId: string;
    myClub: Club;
    nowMs?: number;
  }
): {
  session?: LiveMatchSession;
  alreadySettled?: MatchSettlementRecord;
  nextLeagueData?: RoomLeagueData;
} {
  const existingSettlement = (curr.leagueData.settledMatches || []).find(
    (s) => s.fixtureId === params.fixtureId
  );
  let fix = curr.leagueData.fixtures.find((f) => f.id === params.fixtureId);
  if (!fix) {
    const cupTie = curr.leagueData.championsCup?.ties.find((t) => t.id === params.fixtureId);
    if (cupTie && cupTie.homeClubId && cupTie.awayClubId) {
      fix = cupTieToFixture(cupTie, curr.currentMatchweek);
    }
  }
  if (!fix) return {};
  if (fix.played && existingSettlement) {
    return { alreadySettled: existingSettlement };
  }

  const existingLive = curr.leagueData.liveMatches?.[params.fixtureId];
  if (existingLive) {
    return { session: existingLive };
  }

  const homePub = curr.leagueData.publicClubs.find((p) => p.id === fix!.homeClubId);
  const awayPub = curr.leagueData.publicClubs.find((p) => p.id === fix!.awayClubId);
  if (!homePub || !awayPub) return {};

  const aiMap = new Map(curr.leagueData.aiClubsFull.map((c) => [c.id, c]));
  const homeClub: Club =
    homePub.id === params.myClub.id
      ? params.myClub
      : (!homePub.isHuman ? aiMap.get(homePub.id) : undefined) ??
        publicSummaryToMaskedClub(homePub);
  const awayClub: Club =
    awayPub.id === params.myClub.id
      ? params.myClub
      : (!awayPub.isHuman ? aiMap.get(awayPub.id) : undefined) ??
        publicSummaryToMaskedClub(awayPub);

  const season = curr.leagueData.config.seasonNumber;
  const seedKey = `${params.roomCode.trim().toUpperCase()}::S${season}::MW${fix.matchweek}::${fix.id}`;
  const session: LiveMatchSession = generateLiveMatchScript({
    seedKey,
    home: homeClub,
    away: awayClub,
    fixture: fix,
    season,
    homeMeritOverride: homePub.teamMerit,
    awayMeritOverride: awayPub.teamMerit,
    startedAtMs: params.nowMs ?? Date.now(),
  });

  return {
    session,
    nextLeagueData: {
      ...curr.leagueData,
      liveMatches: {
        ...(curr.leagueData.liveMatches || {}),
        [fix.id]: session,
      },
    },
  };
}

/**
 * Atomically merges a completed Champions League Cup tie inside a Firestore transaction.
 */
export function mergeCupMatchSettlementIntoRoom(
  curr: MultiplayerRoomDoc,
  settlement: MatchSettlementRecord,
  myUpdatedClub?: Club
): {
  currentMatchweek: number;
  totalMatchweeks: number;
  leagueData: RoomLeagueData;
} {
  const allClubs = buildClubsFromRoom(
    curr.leagueData.publicClubs,
    curr.leagueData.aiClubsFull,
    myUpdatedClub
  );
  const cup =
    curr.leagueData.championsCup ??
    initializeChampionsCup(allClubs, curr.leagueData.config.seasonNumber);
  const tie = cup.ties.find((t) => t.id === settlement.fixtureId);
  const alreadySettled =
    Boolean(tie?.played) ||
    (curr.leagueData.settledMatches || []).some((m) => m.fixtureId === settlement.fixtureId);

  const nextLiveMatches = { ...(curr.leagueData.liveMatches || {}) };
  delete nextLiveMatches[settlement.fixtureId];

  if (!tie || alreadySettled || !tie.homeClubId || !tie.awayClubId) {
    return {
      currentMatchweek: curr.currentMatchweek,
      totalMatchweeks: curr.totalMatchweeks,
      leagueData: {
        ...curr.leagueData,
        championsCup: cup,
        liveMatches: nextLiveMatches,
      },
    };
  }

  const resolved = resolveCupTieWinner(
    tie.homeClubId,
    tie.awayClubId,
    settlement.homeGoals,
    settlement.awayGoals,
    `${curr.roomCode}::${tie.id}`
  );
  const winnerClubId = settlement.winnerClubId || resolved.winnerClubId;
  const homePenalties = settlement.homePenalties ?? resolved.homePenalties;
  const awayPenalties = settlement.awayPenalties ?? resolved.awayPenalties;

  const isFinal = tie.round === 'FINAL';
  const dynastyBonusWinner = isFinal ? 120 : 35;

  const nextAiClubs = curr.leagueData.aiClubsFull.map((ai) => {
    if (ai.id !== tie.homeClubId && ai.id !== tie.awayClubId) return ai;
    const [updAi] = applyCupMatchOutcomeToClubs(
      [ai],
      tie,
      settlement.homeGoals,
      settlement.awayGoals,
      winnerClubId,
      settlement.goalScorerIds,
      settlement.assistIds,
      settlement.season,
      cup.prizeAmount
    );
    return updAi;
  });
  const nextAiMap = new Map(nextAiClubs.map((c) => [c.id, c]));

  const nextPublicClubs = curr.leagueData.publicClubs.map((pc) => {
    if (pc.id !== tie.homeClubId && pc.id !== tie.awayClubId) return pc;
    if (myUpdatedClub && pc.id === myUpdatedClub.id) {
      return clubToPublicSummary(myUpdatedClub, pc.ownerUid || '');
    }
    if (!pc.isHuman) {
      const updAi = nextAiMap.get(pc.id);
      return updAi ? clubToPublicSummary(updAi, pc.ownerUid || '') : pc;
    }
    const isWinner = pc.id === winnerClubId;
    return {
      ...pc,
      dynastyPoints: pc.dynastyPoints + (isWinner ? dynastyBonusWinner : 10),
      cupTrophies: (pc.cupTrophies ?? 0) + (isFinal && isWinner ? 1 : 0),
    };
  });

  const nextCup = advanceChampionsCupBracket(
    cup,
    tie.id,
    {
      homeGoals: settlement.homeGoals,
      awayGoals: settlement.awayGoals,
      ...(homePenalties !== undefined ? { homePenalties } : {}),
      ...(awayPenalties !== undefined ? { awayPenalties } : {}),
      winnerClubId,
      events: settlement.events,
    },
    allClubs
  );

  const nextSettled = appendSettlementUnique(curr.leagueData.settledMatches, {
    ...settlement,
    isCupMatch: true,
    winnerClubId,
    ...(homePenalties !== undefined ? { homePenalties } : {}),
    ...(awayPenalties !== undefined ? { awayPenalties } : {}),
  });

  return {
    currentMatchweek: curr.currentMatchweek,
    totalMatchweeks: curr.totalMatchweeks,
    leagueData: {
      ...curr.leagueData,
      publicClubs: nextPublicClubs,
      aiClubsFull: nextAiClubs,
      championsCup: nextCup,
      settledMatches: nextSettled,
      liveMatches: nextLiveMatches,
    },
  };
}
