import {
  autoPickStartingXI,
  calculatePlayerValue,
  emptyAcademyEarnings,
  emptySpendBreakdown,
  FACILITY_META,
  FORMATIONS,
  generateDoubleRoundRobinFixtures,
  generatePlayer,
  generateTransferMarket,
  getClubSponsorBranding,
  getDefaultClubKits,
  MAX_ACADEMY_SLOTS,
  nextId,
} from '../data/generator.ts';
import {
  buildCardCommentary,
  buildChanceCommentary,
  buildGoalCommentary,
  buildSaveCommentary,
} from '../utils/commentary.ts';
import type {
  AcademyLedgerCategory,
  AcademyLedgerEntry,
  AcademyLoanDeal,
  ChampionsCupState,
  ChampionsCupTie,
  Club,
  ExpenseCategory,
  ExpenseEntry,
  FacilityKey,
  Fixture,
  GameState,
  JerseyDesign,
  MatchEvent,
  MaverickAward,
  Player,
  PublicSponsorBranding,
  RivalrySnapshot,
  SeasonClubStanding,
  SeasonRecord,
  SeasonSummary,
  SponsorDeal,
} from '../types/game.ts';

export interface ClubPower {
  overall: number;
  attack: number;
  midfield: number;
  defense: number;
  u21Count: number;
  outOfPosCount: number;
  avgStamina: number;
}

export function applyClubExpense(
  club: Club,
  category: ExpenseCategory,
  amount: number,
  description: string,
  season: number,
  matchweek: number
): Club {
  const cleanAmount = Number(Math.max(0, amount).toFixed(2));
  if (cleanAmount <= 0) return club;

  const breakdown = club.spendBreakdown ? { ...club.spendBreakdown } : emptySpendBreakdown();
  if (category === 'SALARY') breakdown.salary = Number((breakdown.salary + cleanAmount).toFixed(2));
  else if (category === 'INFRASTRUCTURE') breakdown.infrastructure = Number((breakdown.infrastructure + cleanAmount).toFixed(2));
  else if (category === 'TRAINING') breakdown.training = Number((breakdown.training + cleanAmount).toFixed(2));
  else if (category === 'TRANSFER') breakdown.transfers = Number((breakdown.transfers + cleanAmount).toFixed(2));
  else if (category === 'STAFF') breakdown.staff = Number((breakdown.staff + cleanAmount).toFixed(2));
  else if (category === 'SCOUTING') breakdown.scouting = Number((breakdown.scouting + cleanAmount).toFixed(2));

  const entry: ExpenseEntry = {
    id: nextId('exp'),
    season,
    matchweek,
    category,
    description,
    amount: cleanAmount,
  };

  return {
    ...club,
    budget: Number((club.budget - cleanAmount).toFixed(2)),
    totalSpent: Number((club.totalSpent + cleanAmount).toFixed(2)),
    spendBreakdown: breakdown,
    expenseLedger: [entry, ...(club.expenseLedger || [])].slice(0, 80),
  };
}

export function getClubPower(club: Club): ClubPower {
  const slots = FORMATIONS[club.formation].slots;
  const starters = club.startingIds
    .map((id) => club.squad.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));

  if (starters.length === 0) {
    return { overall: 50, attack: 50, midfield: 50, defense: 50, u21Count: 0, outOfPosCount: 0, avgStamina: 100 };
  }

  let attSum = 0;
  let attCount = 0;
  let midSum = 0;
  let midCount = 0;
  let defSum = 0;
  let defCount = 0;
  let u21Count = 0;
  let outOfPosCount = 0;
  let stamSum = 0;

  starters.forEach((p, idx) => {
    const slot = slots[idx];
    const isOut = slot && p.position !== slot.role;
    if (isOut) outOfPosCount += 1;
    if (p.age <= 21) u21Count += 1;
    stamSum += p.stamina;

    const effOvr = p.ovr + p.form * 0.6 - (isOut ? 4 : 0) - (p.stamina < 55 ? 4 : 0);
    if (slot?.role === 'FWD') {
      attSum += effOvr;
      attCount += 1;
    } else if (slot?.role === 'MID') {
      midSum += effOvr;
      midCount += 1;
    } else {
      defSum += effOvr;
      defCount += 1;
    }
  });

  const headCoachBonus = club.staff.HEAD_COACH ? club.staff.HEAD_COACH.level * 1.4 : 0;
  const trainingBonus = (club.facilities.training - 1) * 0.8;

  const attack = Math.round((attCount ? attSum / attCount : 60) + headCoachBonus * 0.5 + trainingBonus);
  const midfield = Math.round((midCount ? midSum / midCount : 60) + headCoachBonus * 0.5 + trainingBonus);
  const defense = Math.round((defCount ? defSum / defCount : 60) + headCoachBonus * 0.5 + trainingBonus);
  const overall = Math.round((attack + midfield + defense) / 3);

  return {
    overall,
    attack,
    midfield,
    defense,
    u21Count,
    outOfPosCount,
    avgStamina: Math.round(stamSum / starters.length),
  };
}

export function getClubWeeklyWages(club: Club): number {
  const playerWages = club.squad.reduce((sum, p) => sum + p.wage, 0);
  const staffWages = Object.values(club.staff).reduce(
    (sum, s) => sum + (s ? s.salaryPerMatch : 0),
    0
  );
  return Number((playerWages + staffWages).toFixed(2));
}

export function getStadiumAttendance(
  club: Club,
  isBrotherDerby = false
): {
  capacity: number;
  attendance: number;
  fillPct: number;
  stadiumLevel: number;
  homeEdgeBonus: number;
} {
  const stadiumLevel = Math.max(1, club.facilities?.stadium ?? 1);
  const capacity = Math.round(5000 * Math.pow(1.85, stadiumLevel - 1));
  const tierMod =
    club.ticketTier === 'BUDGET' ? 0.14 : club.ticketTier === 'PREMIUM' ? -0.07 : 0.04;
  const fanzoneMod = ((club.facilities?.fanzone ?? 1) - 1) * 0.04;
  const formMod = Math.min(0.08, (club.leagueStats?.won ?? 0) * 0.015);
  const derbyMod = isBrotherDerby ? 0.12 : 0;
  const rawFill = Math.min(0.99, Math.max(0.58, 0.72 + tierMod + fanzoneMod + formMod + derbyMod));
  const attendance = Math.min(capacity, Math.round(capacity * rawFill));
  const fillPct = Math.round((attendance / Math.max(1, capacity)) * 100);
  const homeEdgeBonus = Number((1.6 + (stadiumLevel - 1) * 0.9 + (fillPct >= 90 ? 0.4 : 0)).toFixed(2));
  return { capacity, attendance, fillPct, stadiumLevel, homeEdgeBonus };
}

export function getAcademyDirectorStats(club: Club) {
  const director = club.staff?.ACADEMY_DIRECTOR;
  const level = director?.level ?? 0;
  const youthRating = director?.youthRating ?? 52 + (club.facilities?.academy ?? 1) * 3;
  const grantPerCycle = Number(
    (0.25 * (club.facilities?.academy ?? 1) + level * 0.35).toFixed(2)
  );
  const saleMultiplier = 1 + level * 0.1 + ((club.facilities?.academy ?? 1) - 1) * 0.06;
  const trainingOvrBoost = level >= 3 ? 2 : 1;
  return {
    director,
    level,
    youthRating,
    grantPerCycle,
    saleMultiplier,
    trainingOvrBoost,
    preferredPosition: director?.preferredPosition,
  };
}

export function calculateAcademyProspectSaleValue(player: Player, club: Club): number {
  const baseVal = Math.max(0.55, player.value || calculatePlayerValue(player.ovr, player.age, player.potential));
  const { saleMultiplier } = getAcademyDirectorStats(club);
  const potPremium = Math.max(0, player.potential - 72) * 0.08;
  return Number((baseVal * saleMultiplier + potPremium).toFixed(2));
}

const EXTERNAL_LOAN_CLUBS = [
  'Braga Athletic',
  'Utrecht Jong',
  'Lyon Espoirs',
  'FC Basel II',
  'Genk Academy',
  'Anderlecht B',
  'Sporting Lisbon B',
  'Salzburg Youth',
];

export function calculateAcademyLoanTerms(
  player: Player,
  club: Club,
  currentMatchweek: number,
  season: number
): Omit<AcademyLoanDeal, 'id' | 'player'> {
  const { level, saleMultiplier } = getAcademyDirectorStats(club);
  const loanFee = Number(
    Math.max(0.35, (player.ovr * 0.012 + Math.max(0, player.potential - 70) * 0.025) * (0.9 + saleMultiplier * 0.25)).toFixed(2)
  );
  const durationWeeks = 2;
  const destinationClub =
    EXTERNAL_LOAN_CLUBS[(player.ovr + player.age + currentMatchweek) % EXTERNAL_LOAN_CLUBS.length];
  const expectedOvrGain = level >= 3 || (club.facilities?.academy ?? 1) >= 4 ? 2 : 1;
  return {
    destinationClub,
    loanFee,
    returnMatchweek: currentMatchweek + durationWeeks,
    seasonStarted: season,
    expectedOvrGain,
  };
}

export function appendAcademyLedger(
  club: Club,
  category: AcademyLedgerCategory,
  amount: number,
  description: string,
  season: number,
  matchweek: number
): Club {
  const prevEarnings = club.academyEarnings ? { ...club.academyEarnings } : emptyAcademyEarnings();
  if (category === 'SALE') prevEarnings.sales = Number((prevEarnings.sales + Math.max(0, amount)).toFixed(2));
  else if (category === 'LOAN') prevEarnings.loans = Number((prevEarnings.loans + Math.max(0, amount)).toFixed(2));
  else if (category === 'GRANT') prevEarnings.grants = Number((prevEarnings.grants + Math.max(0, amount)).toFixed(2));

  const entry: AcademyLedgerEntry = {
    id: nextId('acdl'),
    season,
    matchweek,
    category,
    description,
    amount: Number(amount.toFixed(2)),
  };

  return {
    ...club,
    academyEarnings: prevEarnings,
    academyLedger: [entry, ...(club.academyLedger || [])].slice(0, 60),
  };
}

export function getClubAcademyNetProfit(club: Club): {
  sales: number;
  loans: number;
  grants: number;
  totalRevenue: number;
  totalCosts: number;
  netProfit: number;
} {
  const earnings = club.academyEarnings ?? emptyAcademyEarnings();
  const sales = Number((earnings.sales || 0).toFixed(2));
  const loans = Number((earnings.loans || 0).toFixed(2));
  const grants = Number((earnings.grants || 0).toFixed(2));
  const totalRevenue = Number((sales + loans + grants).toFixed(2));
  const costsFromLedger = (club.academyLedger || [])
    .filter((e) => e.amount < 0)
    .reduce((sum, e) => sum + Math.abs(e.amount), 0);
  const totalCosts = Number(costsFromLedger.toFixed(2));
  const netProfit = Number((totalRevenue - totalCosts).toFixed(2));
  return { sales, loans, grants, totalRevenue, totalCosts, netProfit };
}

export function getClubMatchdayIncome(club: Club, isHome: boolean): {
  tickets: number;
  fanzone: number;
  sponsors: number;
  playerWages: number;
  staffWages: number;
  wages: number;
  net: number;
} {
  const commercialMult = club.staff.COMMERCIAL_DIRECTOR
    ? 1 + club.staff.COMMERCIAL_DIRECTOR.level * 0.11
    : 1;
  const tierTicketMult =
    club.ticketTier === 'PREMIUM' ? 1.25 : club.ticketTier === 'BUDGET' ? 0.85 : 1.0;
  const tierFanMult = club.ticketTier === 'BUDGET' ? 1.2 : 1.0;
  const equityKeep = Math.max(0.5, 1 - (club.investorEquityShare || 0));
  const { fillPct } = getStadiumAttendance(club, false);
  const turnoutMult = 0.85 + (fillPct / 100) * 0.25;

  const tickets = isHome
    ? Number(
        (
          0.45 *
          Math.pow(1.45, club.facilities.stadium - 1) *
          commercialMult *
          tierTicketMult *
          turnoutMult *
          equityKeep
        ).toFixed(2)
      )
    : 0;
  const fanzone = isHome
    ? Number((0.25 * club.facilities.fanzone * commercialMult * tierFanMult).toFixed(2))
    : Number((0.08 * club.facilities.fanzone * commercialMult).toFixed(2));
  const sponsors = Number(
    (
      club.sponsors.reduce((sum, s) => sum + s.perMatchIncome, 0) *
      commercialMult
    ).toFixed(2)
  );
  const playerWages = Number(club.squad.reduce((sum, p) => sum + p.wage, 0).toFixed(2));
  const staffWages = Number(
    Object.values(club.staff).reduce((sum, s) => sum + (s ? s.salaryPerMatch : 0), 0).toFixed(2)
  );
  const wages = Number((playerWages + staffWages).toFixed(2));
  const net = Number((tickets + fanzone + sponsors - wages).toFixed(2));
  return { tickets, fanzone, sponsors, playerWages, staffWages, wages, net };
}

export function sortLeagueTable(clubs: Club[]): Club[] {
  return [...clubs].sort((a, b) => {
    if (b.leagueStats.points !== a.leagueStats.points) {
      return b.leagueStats.points - a.leagueStats.points;
    }
    const gdA = a.leagueStats.gf - a.leagueStats.ga;
    const gdB = b.leagueStats.gf - b.leagueStats.ga;
    if (gdB !== gdA) return gdB - gdA;
    if (b.leagueStats.gf !== a.leagueStats.gf) return b.leagueStats.gf - a.leagueStats.gf;
    return b.dynastyPoints - a.dynastyPoints;
  });
}

export function buildRivalrySnapshot(
  clubs: Club[],
  season: number,
  matchweek: number,
  customLabel?: string
): RivalrySnapshot | null {
  const b1 = clubs.find((c) => c.brotherSlot === 1);
  const b2 = clubs.find((c) => c.brotherSlot === 2);
  const b3 = clubs.find((c) => c.brotherSlot === 3);
  if (!b1 || !b2) return null;

  const standings = sortLeagueTable(clubs);
  const b1Rank = standings.findIndex((c) => c.id === b1.id) + 1;
  const b2Rank = standings.findIndex((c) => c.id === b2.id) + 1;
  const b3Rank = b3 ? standings.findIndex((c) => c.id === b3.id) + 1 : undefined;
  const b1Pow = getClubPower(b1);
  const b2Pow = getClubPower(b2);
  const b3Pow = b3 ? getClubPower(b3) : undefined;

  return {
    id: nextId('riv'),
    season,
    matchweek,
    label: customLabel ?? `S${season} MW${matchweek}`,
    b1Name: b1.name,
    b2Name: b2.name,
    b1Color: b1.primaryColor,
    b2Color: b2.primaryColor,
    b1Budget: Number(b1.budget.toFixed(2)),
    b2Budget: Number(b2.budget.toFixed(2)),
    b1FirstTeamCount: b1.squad.length,
    b2FirstTeamCount: b2.squad.length,
    b1AcademyCount: (b1.academySquad || []).length,
    b2AcademyCount: (b2.academySquad || []).length,
    b1SquadCount: b1.squad.length + (b1.academySquad || []).length,
    b2SquadCount: b2.squad.length + (b2.academySquad || []).length,
    b1Ovr: b1Pow.overall,
    b2Ovr: b2Pow.overall,
    b1Rank,
    b2Rank,
    b1Points: b1.leagueStats.points,
    b2Points: b2.leagueStats.points,
    b1Spent: Number(b1.totalSpent.toFixed(2)),
    b2Spent: Number(b2.totalSpent.toFixed(2)),
    ...(b3
      ? {
          b3Name: b3.name,
          b3Color: b3.primaryColor,
          b3Budget: Number(b3.budget.toFixed(2)),
          b3FirstTeamCount: b3.squad.length,
          b3AcademyCount: (b3.academySquad || []).length,
          b3SquadCount: b3.squad.length + (b3.academySquad || []).length,
          b3Ovr: b3Pow?.overall ?? 60,
          b3Rank: b3Rank ?? standings.length,
          b3Points: b3.leagueStats.points,
          b3Spent: Number(b3.totalSpent.toFixed(2)),
        }
      : {}),
  };
}

export function evaluateMatchMavericks(
  winner: Club,
  loser: Club,
  winnerGoals: number,
  loserGoals: number,
  season: number,
  matchweek: number,
  isDerby: boolean
): MaverickAward[] {
  if (!winner.isHuman) return [];

  const awards: MaverickAward[] = [];
  const winPower = getClubPower(winner);
  const losePower = getClubPower(loser);

  const pushAward = (
    title: string,
    description: string,
    points: number,
    category: MaverickAward['category']
  ) => {
    awards.push({
      id: nextId('mav'),
      season,
      matchweek,
      clubId: winner.id,
      clubName: winner.name,
      clubColor: winner.primaryColor,
      title,
      description,
      points,
      category,
    });
  };

  if (isDerby) {
    pushAward(
      'Brother Derby Supremacy',
      `Outsmarted ${loser.ownerName}'s ${loser.name} in the head-to-head rivalry clash!`,
      50,
      'DERBY'
    );
  }

  if (winner.lastFormation && winner.lastFormation !== winner.formation) {
    pushAward(
      'Tactical Chameleon',
      `Switched to ${winner.formation} (from ${winner.lastFormation}) and won with a fresh shape.`,
      25,
      'TACTICS'
    );
  }

  if (winner.formation === '3-4-3' || winner.mentality === 'ALL_OUT_PRESS') {
    pushAward(
      'Fearless Maverick',
      `Took the brave route with ${winner.formation} / ${winner.mentality.replace(/_/g, ' ')} and grabbed all 3 points!`,
      30,
      'TACTICS'
    );
  }

  if (losePower.overall - winPower.overall >= 3) {
    pushAward(
      'Giant Killer',
      `Defeated a ${losePower.overall} OVR rival with a ${winPower.overall} OVR lineup!`,
      40,
      'UNDERDOG'
    );
  }

  if (winPower.u21Count >= 3) {
    pushAward(
      'Youth Revolution',
      `Started ${winPower.u21Count} U21 talents in a victorious matchday XI.`,
      30,
      'YOUTH'
    );
  }

  if (winPower.outOfPosCount >= 1) {
    pushAward(
      'Out-of-Position Genius',
      `Trusted a tactical wildcard out of natural position and still claimed victory!`,
      25,
      'TACTICS'
    );
  }

  if (winnerGoals - loserGoals >= 3) {
    pushAward(
      'Goal Avalanche',
      `Dismantled ${loser.name} ${winnerGoals}–${loserGoals} in dominant style.`,
      20,
      'TACTICS'
    );
  }

  return awards;
}

export function simulateMatchInstant(
  home: Club,
  away: Club,
  fixture: Fixture,
  season: number
): {
  homeGoals: number;
  awayGoals: number;
  events: MatchEvent[];
  mavericks: MaverickAward[];
  goalScorerIds: string[];
  assistIds: string[];
} {
  const homePow = getClubPower(home);
  const awayPow = getClubPower(away);

  const mentalityBonus = (c: Club) =>
    c.mentality === 'ALL_OUT_PRESS'
      ? { att: 5, def: -4 }
      : c.mentality === 'ATTACKING'
        ? { att: 3, def: -2 }
        : c.mentality === 'DEFENSIVE'
          ? { att: -3, def: 4 }
          : { att: 0, def: 0 };

  const hm = mentalityBonus(home);
  const am = mentalityBonus(away);
  const homeEdge = 1.6 + (home.facilities.stadium - 1) * 0.9;
  const midDiff = (homePow.midfield - awayPow.midfield) * 0.03;
  const ovrGap = (homePow.overall - awayPow.overall) * 0.04;

  // Merit-first scoring expectation: squad OVR, midfield control, stamina & positional fit dominate outcomes
  const homeExpected = Math.max(
    0.25,
    1.22 + (homePow.attack + hm.att + homeEdge - (awayPow.defense + am.def)) * 0.085 + midDiff + ovrGap
  );
  const awayExpected = Math.max(
    0.22,
    1.02 + (awayPow.attack + am.att - (homePow.defense + hm.def + homeEdge * 0.35)) * 0.085 - midDiff - ovrGap
  );

  const sampleGoals = (lambda: number) => {
    const L = Math.exp(-Math.min(4.2, lambda));
    let k = 0;
    let p = 1;
    do {
      k += 1;
      p *= Math.random();
    } while (p > L && k < 7);
    return k - 1;
  };

  const homeGoals = sampleGoals(homeExpected);
  const awayGoals = sampleGoals(awayExpected);

  const events: MatchEvent[] = [];
  const goalScorerIds: string[] = [];
  const assistIds: string[] = [];

  const pickScorerAndAssister = (club: Club): { scorer?: Player; assister?: Player } => {
    const starters = club.startingIds
      .map((id) => club.squad.find((p) => p.id === id))
      .filter((p): p is Player => Boolean(p));
    const outfield = starters.filter((p) => p.position !== 'GK');
    if (outfield.length === 0) return {};

    const weights = outfield.map((p) =>
      p.position === 'FWD' ? 6 : p.position === 'MID' ? 3 : 1
    );
    const totalW = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * totalW;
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

  for (let i = 0; i < homeGoals; i++) {
    const minute = Math.floor(Math.random() * 88) + 2;
    const { scorer, assister } = pickScorerAndAssister(home);
    if (scorer) goalScorerIds.push(scorer.id);
    if (assister) assistIds.push(assister.id);
    const comm = buildGoalCommentary({
      scorerName: scorer?.name ?? home.shortCode,
      assistName: assister?.name,
      clubName: home.name,
      clubShortCode: home.shortCode,
      opponentName: away.name,
      minute,
      isDerby: fixture.isBrotherDerby,
      homeGoalsAfter: i + 1,
      awayGoalsAfter: awayGoals,
      isScoringHome: true,
    });
    events.push({
      minute,
      type: 'GOAL',
      clubId: home.id,
      playerName: scorer?.name ?? home.shortCode,
      ...(assister?.name ? { assistName: assister.name } : {}),
      isBigGoal: comm.isBigGoal,
      isLateWinner: comm.isLateWinner,
      voiceCue: comm.voiceCue,
      detail: comm.detail,
    });
  }

  for (let i = 0; i < awayGoals; i++) {
    const minute = Math.floor(Math.random() * 88) + 2;
    const { scorer, assister } = pickScorerAndAssister(away);
    if (scorer) goalScorerIds.push(scorer.id);
    if (assister) assistIds.push(assister.id);
    const comm = buildGoalCommentary({
      scorerName: scorer?.name ?? away.shortCode,
      assistName: assister?.name,
      clubName: away.name,
      clubShortCode: away.shortCode,
      opponentName: home.name,
      minute,
      isDerby: fixture.isBrotherDerby,
      homeGoalsAfter: homeGoals,
      awayGoalsAfter: i + 1,
      isScoringHome: false,
    });
    events.push({
      minute,
      type: 'GOAL',
      clubId: away.id,
      playerName: scorer?.name ?? away.shortCode,
      ...(assister?.name ? { assistName: assister.name } : {}),
      isBigGoal: comm.isBigGoal,
      isLateWinner: comm.isLateWinner,
      voiceCue: comm.voiceCue,
      detail: comm.detail,
    });
  }

  events.sort((a, b) => a.minute - b.minute);

  let mavericks: MaverickAward[] = [];
  if (homeGoals > awayGoals) {
    mavericks = evaluateMatchMavericks(
      home,
      away,
      homeGoals,
      awayGoals,
      season,
      fixture.matchweek,
      fixture.isBrotherDerby
    );
  } else if (awayGoals > homeGoals) {
    mavericks = evaluateMatchMavericks(
      away,
      home,
      awayGoals,
      homeGoals,
      season,
      fixture.matchweek,
      fixture.isBrotherDerby
    );
  }

  return { homeGoals, awayGoals, events, mavericks, goalScorerIds, assistIds };
}

export function hashMatchSeed(seedText: string): number {
  let h = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    h ^= seedText.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createSeededRng(seedText: string): () => number {
  let state = hashMatchSeed(seedText) || 1;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface MeritOverride {
  overall: number;
  attack: number;
  midfield: number;
  defense: number;
}

export function generateLiveMatchScript(params: {
  seedKey: string;
  home: Club;
  away: Club;
  fixture: Fixture;
  season: number;
  homeMeritOverride?: MeritOverride;
  awayMeritOverride?: MeritOverride;
  startedAtMs?: number;
}): {
  fixtureId: string;
  season: number;
  matchweek: number;
  homeClubId: string;
  awayClubId: string;
  startedAtMs: number;
  homeGoals: number;
  awayGoals: number;
  events: MatchEvent[];
  mavericks: MaverickAward[];
  goalScorerIds: string[];
  assistIds: string[];
  homeMentality: Club['mentality'];
  awayMentality: Club['mentality'];
  homeMeritOverall: number;
  awayMeritOverall: number;
  homeKit?: JerseyDesign;
  awayKit?: JerseyDesign;
  homeSponsorBranding?: PublicSponsorBranding;
  awaySponsorBranding?: PublicSponsorBranding;
} {
  const { seedKey, home, away, fixture, season, homeMeritOverride, awayMeritOverride, startedAtMs } = params;
  const rng = createSeededRng(seedKey);

  const rawHomePow = getClubPower(home);
  const rawAwayPow = getClubPower(away);
  const homePow = homeMeritOverride ? { ...rawHomePow, ...homeMeritOverride } : rawHomePow;
  const awayPow = awayMeritOverride ? { ...rawAwayPow, ...awayMeritOverride } : rawAwayPow;

  const mentMod = (m: Club['mentality']) =>
    m === 'ALL_OUT_PRESS'
      ? { att: 6, def: -5 }
      : m === 'ATTACKING'
        ? { att: 3, def: -2 }
        : m === 'DEFENSIVE'
          ? { att: -3, def: 5 }
          : { att: 0, def: 0 };

  const hm = mentMod(home.mentality);
  const am = mentMod(away.mentality);
  const homeEdge = 1.5 + (home.facilities.stadium - 1) * 0.9;
  const homeAttackStrength =
    homePow.attack + hm.att + homeEdge + (homePow.midfield - awayPow.midfield) * 0.4;
  const awayAttackStrength =
    awayPow.attack + am.att + (awayPow.midfield - homePow.midfield) * 0.4;
  const ovrDiff = homePow.overall - awayPow.overall;
  const homePossessionShare = Math.max(
    0.22,
    Math.min(0.78, 0.5 + (homeAttackStrength - awayAttackStrength) * 0.015 + ovrDiff * 0.012)
  );

  const pickPlayerSeeded = (club: Club): { scorer?: Player; assister?: Player } => {
    const starterPool = club.startingIds.length > 0
      ? club.startingIds.map((id) => club.squad.find((p) => p.id === id)).filter((p): p is Player => Boolean(p))
      : club.squad;
    const outfield = starterPool.filter((p) => p.position !== 'GK');
    const pool = outfield.length > 0 ? outfield : club.squad;
    if (pool.length === 0) return {};

    const weights = pool.map((p) => (p.position === 'FWD' ? 6 : p.position === 'MID' ? 3 : 1));
    const total = weights.reduce((a, b) => a + b, 0);
    let r = rng() * total;
    let scorer = pool[0];
    for (let i = 0; i < pool.length; i++) {
      r -= weights[i];
      if (r <= 0) {
        scorer = pool[i];
        break;
      }
    }
    const others = pool.filter((p) => p.id !== scorer.id);
    const assister = others.length > 0 ? others[Math.floor(rng() * others.length)] : undefined;
    return { scorer, assister };
  };

  let homeGoals = 0;
  let awayGoals = 0;
  const events: MatchEvent[] = [];
  const goalScorerIds: string[] = [];
  const assistIds: string[] = [];

  let minute = 5;
  while (minute < 90) {
    const isHomeAttacking = rng() < homePossessionShare;
    const attClub = isHomeAttacking ? home : away;
    const defClub = isHomeAttacking ? away : home;
    const attRating = isHomeAttacking ? homeAttackStrength : awayAttackStrength;
    const defRating = isHomeAttacking
      ? awayPow.defense + am.def
      : homePow.defense + hm.def + homeEdge * 0.35;
    const meritDelta = isHomeAttacking ? ovrDiff : -ovrDiff;
    const goalProb = Math.max(
      0.1,
      Math.min(0.56, 0.25 + (attRating - defRating) * 0.018 + meritDelta * 0.008)
    );

    const roll = rng();
    if (roll < goalProb) {
      const { scorer, assister } = pickPlayerSeeded(attClub);
      if (isHomeAttacking) homeGoals += 1;
      else awayGoals += 1;
      if (scorer) goalScorerIds.push(scorer.id);
      if (assister) assistIds.push(assister.id);
      const comm = buildGoalCommentary({
        scorerName: scorer?.name ?? attClub.shortCode,
        assistName: assister?.name,
        clubName: attClub.name,
        clubShortCode: attClub.shortCode,
        opponentName: defClub.name,
        minute,
        isDerby: fixture.isBrotherDerby,
        homeGoalsAfter: homeGoals,
        awayGoalsAfter: awayGoals,
        isScoringHome: isHomeAttacking,
        rng,
      });
      events.push({
        minute,
        type: 'GOAL',
        clubId: attClub.id,
        playerName: scorer?.name ?? attClub.shortCode,
        ...(assister?.name ? { assistName: assister.name } : {}),
        isBigGoal: comm.isBigGoal,
        isLateWinner: comm.isLateWinner,
        voiceCue: comm.voiceCue,
        detail: comm.detail,
      });
    } else if (roll < goalProb + 0.16 && minute >= 18) {
      const cardClub = rng() < 0.5 ? defClub : attClub;
      const { scorer: offender } = pickPlayerSeeded(cardClub);
      const cardType: 'YELLOW' | 'RED' = minute >= 62 && rng() < 0.14 ? 'RED' : 'YELLOW';
      const playerName = offender?.name ?? cardClub.shortCode;
      const comm = buildCardCommentary(playerName, cardClub.shortCode, cardClub.name, cardType);
      events.push({
        minute,
        type: 'CARD',
        clubId: cardClub.id,
        playerName,
        cardType,
        voiceCue: comm.voiceCue,
        detail: comm.detail,
      });
    } else if (rng() < 0.45) {
      const { scorer: shooter } = pickPlayerSeeded(attClub);
      const comm = buildChanceCommentary(attClub.shortCode, attClub.name, shooter?.name, rng);
      events.push({
        minute,
        type: 'CHANCE',
        clubId: attClub.id,
        ...(shooter?.name ? { playerName: shooter.name } : {}),
        voiceCue: comm.voiceCue,
        detail: comm.detail,
      });
    } else {
      const comm = buildSaveCommentary(attClub.shortCode, defClub.name, defClub.shortCode, rng);
      events.push({
        minute,
        type: 'SAVE',
        clubId: defClub.id,
        voiceCue: comm.voiceCue,
        detail: comm.detail,
      });
    }

    minute += 6 + Math.floor(rng() * 7);
  }

  let mavericks: MaverickAward[] = [];
  if (homeGoals > awayGoals) {
    mavericks = evaluateMatchMavericks(
      home,
      away,
      homeGoals,
      awayGoals,
      season,
      fixture.matchweek,
      fixture.isBrotherDerby
    );
  } else if (awayGoals > homeGoals) {
    mavericks = evaluateMatchMavericks(
      away,
      home,
      awayGoals,
      homeGoals,
      season,
      fixture.matchweek,
      fixture.isBrotherDerby
    );
  }

  const homeKit = (home.kits ?? getDefaultClubKits(home.primaryColor, home.secondaryColor)).home;
  const awayKit = (away.kits ?? getDefaultClubKits(away.primaryColor, away.secondaryColor)).away;
  const homeBrand = getClubSponsorBranding(home);
  const awayBrand = getClubSponsorBranding(away);
  const hasHomeBrand = Boolean(homeBrand.kit || homeBrand.stadium || homeBrand.sleeve);
  const hasAwayBrand = Boolean(awayBrand.kit || awayBrand.stadium || awayBrand.sleeve);

  return {
    fixtureId: fixture.id,
    season,
    matchweek: fixture.matchweek,
    homeClubId: home.id,
    awayClubId: away.id,
    startedAtMs: startedAtMs ?? Date.now(),
    homeGoals,
    awayGoals,
    events,
    mavericks,
    goalScorerIds,
    assistIds,
    homeMentality: home.mentality,
    awayMentality: away.mentality,
    homeMeritOverall: homePow.overall,
    awayMeritOverall: awayPow.overall,
    homeKit,
    awayKit,
    ...(hasHomeBrand ? { homeSponsorBranding: homeBrand } : {}),
    ...(hasAwayBrand ? { awaySponsorBranding: awayBrand } : {}),
  };
}

export function applyMatchOutcomeToClubs(
  clubs: Club[],
  fixture: Fixture,
  homeGoals: number,
  awayGoals: number,
  _events: MatchEvent[],
  mavericks: MaverickAward[],
  goalScorerIds: string[],
  assistIds: string[],
  season = 1
): Club[] {
  const goalCounts: Record<string, number> = {};
  goalScorerIds.forEach((id) => {
    goalCounts[id] = (goalCounts[id] || 0) + 1;
  });
  const assistCounts: Record<string, number> = {};
  assistIds.forEach((id) => {
    assistCounts[id] = (assistCounts[id] || 0) + 1;
  });

  return clubs.map((club) => {
    if (club.id !== fixture.homeClubId && club.id !== fixture.awayClubId) {
      return club;
    }

    const isHome = club.id === fixture.homeClubId;
    const gf = isHome ? homeGoals : awayGoals;
    const ga = isHome ? awayGoals : homeGoals;
    const won = gf > ga;
    const drawn = gf === ga;
    const lost = gf < ga;
    const pts = won ? 3 : drawn ? 1 : 0;

    // Income + automated salary deductions
    const cash = getClubMatchdayIncome(club, isHome);
    const winBonus = won ? 0.5 : 0;
    const earned = Math.max(0, cash.tickets + cash.fanzone + cash.sponsors + winBonus);

    let updatedClub: Club = {
      ...club,
      budget: Number((club.budget + earned).toFixed(2)),
      totalEarned: Number((club.totalEarned + earned).toFixed(2)),
    };

    if (cash.playerWages > 0) {
      updatedClub = applyClubExpense(
        updatedClub,
        'SALARY',
        cash.playerWages,
        `MW${fixture.matchweek} Squad Wages (${club.squad.length} players)`,
        season,
        fixture.matchweek
      );
    }

    if (cash.staffWages > 0) {
      updatedClub = applyClubExpense(
        updatedClub,
        'STAFF',
        cash.staffWages,
        `MW${fixture.matchweek} Technical & Club Staff Salaries`,
        season,
        fixture.matchweek
      );
    }

    // Track Academy Director wages & periodic Youth Development Grant + returning loans
    const academyDirector = club.staff?.ACADEMY_DIRECTOR;
    if (academyDirector && academyDirector.salaryPerMatch > 0) {
      updatedClub = appendAcademyLedger(
        updatedClub,
        'DIRECTOR_WAGE',
        -academyDirector.salaryPerMatch,
        `MW${fixture.matchweek} Academy Director Wage (${academyDirector.name})`,
        season,
        fixture.matchweek
      );
    }

    if (fixture.matchweek % 2 === 0 && (club.facilities.academy >= 1 || academyDirector)) {
      const { grantPerCycle } = getAcademyDirectorStats(club);
      if (grantPerCycle > 0) {
        updatedClub = {
          ...updatedClub,
          budget: Number((updatedClub.budget + grantPerCycle).toFixed(2)),
          totalEarned: Number((updatedClub.totalEarned + grantPerCycle).toFixed(2)),
        };
        updatedClub = appendAcademyLedger(
          updatedClub,
          'GRANT',
          grantPerCycle,
          `MW${fixture.matchweek} Youth Development Grant (Acad Lv.${club.facilities.academy}${academyDirector ? ` + Dir Lv.${academyDirector.level}` : ''})`,
          season,
          fixture.matchweek
        );
      }
    }

    // Return matured academy loan deals with OVR growth
    let nextAcademySquad = [...(updatedClub.academySquad || [])];
    const remainingLoans: AcademyLoanDeal[] = [];
    for (const deal of updatedClub.loanedAcademyPlayers || []) {
      if (deal.seasonStarted < season || fixture.matchweek >= deal.returnMatchweek) {
        const grownOvr = Math.min(deal.player.potential, deal.player.ovr + deal.expectedOvrGain);
        const grownPlayer: Player = {
          ...deal.player,
          ovr: grownOvr,
          pace: Math.min(97, deal.player.pace + deal.expectedOvrGain),
          shooting: Math.min(97, deal.player.shooting + deal.expectedOvrGain),
          passing: Math.min(97, deal.player.passing + deal.expectedOvrGain),
          defending: Math.min(97, deal.player.defending + deal.expectedOvrGain),
          physical: Math.min(97, deal.player.physical + deal.expectedOvrGain),
          value: calculatePlayerValue(grownOvr, deal.player.age, deal.player.potential),
          stamina: 100,
        };
        if (nextAcademySquad.length < MAX_ACADEMY_SLOTS) {
          nextAcademySquad.push(grownPlayer);
        }
      } else {
        remainingLoans.push(deal);
      }
    }
    updatedClub = {
      ...updatedClub,
      academySquad: nextAcademySquad,
      loanedAcademyPlayers: remainingLoans,
    };

    const starterSet = new Set(club.startingIds);
    const medFacilityDrainReduction = (club.facilities.medical - 1) * 2;
    const medStaffDrainReduction = club.staff.MEDICAL_DIRECTOR
      ? club.staff.MEDICAL_DIRECTOR.level * 2
      : 0;
    const drainBase = club.mentality === 'ALL_OUT_PRESS' ? 20 : 14;
    const actualDrain = Math.max(5, drainBase - medFacilityDrainReduction - medStaffDrainReduction);

    const recoveryBase =
      10 +
      club.facilities.medical * 4 +
      (club.staff.MEDICAL_DIRECTOR ? club.staff.MEDICAL_DIRECTOR.level * 4 : 0);

    const updatedSquad = club.squad.map((p) => {
      const played = starterSet.has(p.id);
      const nextStamina = played
        ? Math.max(30, p.stamina - actualDrain)
        : Math.min(100, p.stamina + recoveryBase);
      const formShift = won ? 1 : lost ? -1 : 0;
      const nextForm = Math.max(-3, Math.min(5, p.form + formShift));

      return {
        ...p,
        stamina: nextStamina,
        form: nextForm,
        matchesPlayed: p.matchesPlayed + (played ? 1 : 0),
        goals: p.goals + (goalCounts[p.id] || 0),
        assists: p.assists + (assistCounts[p.id] || 0),
        cleanSheets:
          p.cleanSheets + (played && ga === 0 && (p.position === 'GK' || p.position === 'DEF') ? 1 : 0),
      };
    });

    const clubMavericks = mavericks.filter((m) => m.clubId === club.id);
    const mavPts = clubMavericks.reduce((sum, m) => sum + m.points, 0);

    const nextConsecCS = ga === 0 ? club.consecutiveCleanSheets + 1 : 0;
    let bonusCsMav = 0;
    if (club.isHuman && nextConsecCS === 3) {
      bonusCsMav = 35;
      mavericks.push({
        id: nextId('mav'),
        season,
        matchweek: fixture.matchweek,
        clubId: club.id,
        clubName: club.name,
        clubColor: club.primaryColor,
        title: 'Defensive Fortress',
        description: 'Recorded 3 consecutive clean sheets with disciplined defending!',
        points: 35,
        category: 'TACTICS',
      });
    }

    const dynastyGain = pts * 10 + mavPts + bonusCsMav;

    return {
      ...updatedClub,
      squad: updatedSquad,
      lastFormation: club.formation,
      consecutiveCleanSheets: nextConsecCS,
      cleanSheetsThisSeason: club.cleanSheetsThisSeason + (ga === 0 ? 1 : 0),
      derbyWinsThisSeason:
        club.derbyWinsThisSeason + (fixture.isBrotherDerby && won ? 1 : 0),
      maverickCountThisSeason:
        club.maverickCountThisSeason + clubMavericks.length + (bonusCsMav > 0 ? 1 : 0),
      maverickPoints: club.maverickPoints + mavPts + bonusCsMav,
      dynastyPoints: club.dynastyPoints + dynastyGain,
      leagueStats: {
        played: club.leagueStats.played + 1,
        won: club.leagueStats.won + (won ? 1 : 0),
        drawn: club.leagueStats.drawn + (drawn ? 1 : 0),
        lost: club.leagueStats.lost + (lost ? 1 : 0),
        gf: club.leagueStats.gf + gf,
        ga: club.leagueStats.ga + ga,
        points: club.leagueStats.points + pts,
      },
    };
  });
}

export function checkSponsorObjectiveMet(
  sponsor: SponsorDeal,
  club: Club,
  rank: number
): boolean {
  switch (sponsor.objectiveType) {
    case 'GOALS_15':
      return club.leagueStats.gf >= sponsor.objectiveTarget;
    case 'TOP_2':
      return rank <= sponsor.objectiveTarget;
    case 'CLEAN_SHEETS_3':
      return club.cleanSheetsThisSeason >= sponsor.objectiveTarget;
    case 'BEAT_BROTHER':
      return club.derbyWinsThisSeason >= sponsor.objectiveTarget;
    case 'MAVERICK_3':
      return club.maverickCountThisSeason >= sponsor.objectiveTarget;
    default:
      return false;
  }
}

export function evaluateSeasonEndAndAdvance(state: GameState): {
  summary: SeasonSummary;
  nextState: GameState;
} {
  const standings = sortLeagueTable(state.clubs);
  const champion = standings[0];
  const season = state.config.seasonNumber;

  const prizePayouts: Record<string, number> = {};
  const sponsorBonuses: SeasonSummary['sponsorBonuses'] = [];
  const youthGraduates: SeasonSummary['youthGraduates'] = [];
  const topDevelopments: SeasonSummary['topDevelopments'] = [];
  const newSeasonMavericks: MaverickAward[] = [];

  const b1 = state.clubs.find((c) => c.brotherSlot === 1);
  const b2 = state.clubs.find((c) => c.brotherSlot === 2);
  const b3 = state.clubs.find((c) => c.brotherSlot === 3);
  const humanClubs = [b1, b2, b3].filter((c): c is Club => Boolean(c));
  if (humanClubs.length >= 2) {
    const sortedByInfra = [...humanClubs].sort(
      (a, b) => b.totalFacilityUpgrades - a.totalFacilityUpgrades
    );
    const leader = sortedByInfra[0];
    const runnerUp = sortedByInfra[1];
    if (leader.totalFacilityUpgrades >= runnerUp.totalFacilityUpgrades + 2) {
      newSeasonMavericks.push({
        id: nextId('mav'),
        season,
        matchweek: state.totalMatchweeks,
        clubId: leader.id,
        clubName: leader.name,
        clubColor: leader.primaryColor,
        title: 'Infrastructure Architect',
        description: `Built ${leader.totalFacilityUpgrades} facility upgrades vs ${runnerUp.ownerName}'s ${runnerUp.totalFacilityUpgrades} — pure long-term vision!`,
        points: 40,
        category: 'STRATEGY',
      });
    }
  }

  // Determine OVR Merit Excellence Trophy winner (highest Starting XI / Squad merit OVR)
  const clubAvgOvrs: Record<string, number> = {};
  state.clubs.forEach((c) => {
    const pow = getClubPower(c);
    clubAvgOvrs[c.id] = pow.overall;
  });
  const ovrRanked = [...state.clubs].sort((a, b) => {
    const diff = (clubAvgOvrs[b.id] ?? 0) - (clubAvgOvrs[a.id] ?? 0);
    if (diff !== 0) return diff;
    return b.leagueStats.points - a.leagueStats.points;
  });
  const ovrWinner = ovrRanked[0];

  let topScorerName = '—';
  let topScorerClub = '—';
  let topScorerGoals = -1;
  state.clubs.forEach((c) => {
    c.squad.forEach((p) => {
      if (p.goals > topScorerGoals) {
        topScorerGoals = p.goals;
        topScorerName = p.name;
        topScorerClub = c.name;
      }
    });
  });

    const cupWinnerId = state.championsCup?.championClubId;

    const standingRows: SeasonClubStanding[] = standings.map((club, idx) => ({
      rank: idx + 1,
      clubId: club.id,
      clubName: club.name,
      shortCode: club.shortCode,
      ownerName: club.ownerName,
      isHuman: club.isHuman,
      ...(club.brotherSlot !== undefined ? { brotherSlot: club.brotherSlot } : {}),
      primaryColor: club.primaryColor,
      secondaryColor: club.secondaryColor,
      crestId: club.crestId,
      ...(club.crestImageUrl ? { crestImageUrl: club.crestImageUrl } : {}),
      played: club.leagueStats.played,
      won: club.leagueStats.won,
      drawn: club.leagueStats.drawn,
      lost: club.leagueStats.lost,
      gf: club.leagueStats.gf,
      ga: club.leagueStats.ga,
      gd: club.leagueStats.gf - club.leagueStats.ga,
      points: club.leagueStats.points,
      dynastyPoints: club.dynastyPoints,
      avgOvr: clubAvgOvrs[club.id] ?? 60,
      wonLeagueTrophy: club.id === champion.id,
      wonOvrTrophy: club.id === ovrWinner?.id,
      wonChampionsCup: Boolean(cupWinnerId && club.id === cupWinnerId),
    }));

    const nextClubs = state.clubs.map((club) => {
      const rank = standings.findIndex((c) => c.id === club.id) + 1;
      const isChamp = rank === 1;
      const isOvrWinner = club.id === ovrWinner?.id;
      const prize = Number(
        Math.max(2.0, (state.clubs.length - rank + 1) * 2.2 + (isChamp ? 4.0 : 0) + (isOvrWinner ? 2.0 : 0)).toFixed(2)
      );
      prizePayouts[club.id] = prize;

      let sponsorBonusSum = 0;
      club.sponsors.forEach((sp) => {
        if (checkSponsorObjectiveMet(sp, club, rank)) {
          sponsorBonusSum += sp.objectiveBonus;
          sponsorBonuses.push({
            clubId: club.id,
            clubName: club.name,
            sponsorName: sp.name,
            bonus: sp.objectiveBonus,
          });
        }
      });

      const coachGrowthBoost = club.staff.HEAD_COACH ? club.staff.HEAD_COACH.level * 0.4 : 0;
      const trainingBoost = club.facilities.training * 0.65;

      const grownSquad: Player[] = club.squad.map((p) => {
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
        if (ovrDelta >= 2 && club.isHuman) {
          topDevelopments.push({
            clubName: club.name,
            playerName: p.name,
            oldOvr: p.ovr,
            newOvr: nextOvr,
          });
        }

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

      const dirBoost = club.staff?.ACADEMY_DIRECTOR ? (club.staff.ACADEMY_DIRECTOR.level >= 3 ? 1 : 0) : 0;
      let nextAcademy = (club.academySquad || []).map((p) => {
        const ovrBump =
          p.ovr < p.potential
            ? Math.min(p.potential - p.ovr, (club.facilities.academy >= 3 ? 2 : 1) + dirBoost)
            : 0;
        const nextOvr = p.ovr + ovrBump;
        return {
          ...p,
          age: p.age + 1,
          ovr: nextOvr,
          value: calculatePlayerValue(nextOvr, p.age + 1, p.potential),
          stamina: 100,
        };
      });

      const updatedSquad = grownSquad;
      if (club.isHuman && nextAcademy.length < MAX_ACADEMY_SLOTS) {
        const positions = ['GK', 'DEF', 'MID', 'FWD'] as const;
        const dirPos = club.staff?.ACADEMY_DIRECTOR?.preferredPosition;
        const pos = dirPos && Math.random() < 0.5 ? dirPos : positions[Math.floor(Math.random() * positions.length)];
        const scoutPot = club.staff.CHIEF_SCOUT ? club.staff.CHIEF_SCOUT.level : 0;
        const dirPot = club.staff?.ACADEMY_DIRECTOR ? Math.ceil(club.staff.ACADEMY_DIRECTOR.level / 2) : 0;
        const grad = generatePlayer(pos, 55 + club.facilities.academy * 2, {
          ageMin: 16,
          ageMax: 18,
          potentialBoost: club.facilities.academy * 2 + scoutPot + dirPot,
          isYouth: true,
        });
        nextAcademy = [...nextAcademy, grad];
        youthGraduates.push({ clubId: club.id, clubName: club.name, player: grad });
      }

      const finishDynasty = (isChamp ? 100 : rank === 2 ? 55 : rank === 3 ? 30 : 15) + (isOvrWinner ? 50 : 0);
      const extraMav = newSeasonMavericks
        .filter((m) => m.clubId === club.id)
        .reduce((s, m) => s + m.points, 0);

      const youthCount = updatedSquad.filter((p) => p.isYouthGraduate).length;
      let selfMadePts = 0;
      if (club.isHuman && youthCount >= 4) {
        selfMadePts = 40;
        newSeasonMavericks.push({
          id: nextId('mav'),
          season,
          matchweek: state.totalMatchweeks,
          clubId: club.id,
          clubName: club.name,
          clubColor: club.primaryColor,
          title: 'Homegrown Dynasty',
          description: `Developed ${youthCount} Youth Academy graduates in the first-team squad!`,
          points: 40,
          category: 'YOUTH',
        });
      }

      const totalCashIn = prize + sponsorBonusSum;

      return {
        ...club,
        budget: Number((club.budget + totalCashIn).toFixed(2)),
        totalEarned: Number((club.totalEarned + totalCashIn).toFixed(2)),
        investmentsUsedThisSeason: 0,
        freeTrialUsedMatchweek: 0,
        trophies: club.trophies + (isChamp ? 1 : 0),
        ovrTrophies: (club.ovrTrophies ?? 0) + (isOvrWinner ? 1 : 0),
        dynastyPoints: club.dynastyPoints + finishDynasty + extraMav + selfMadePts,
        maverickPoints: club.maverickPoints + extraMav + selfMadePts,
        squad: updatedSquad,
        academySquad: nextAcademy,
        startingIds: autoPickStartingXI(updatedSquad, club.formation),
        sponsors: [],
        leagueStats: { played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0 },
        consecutiveCleanSheets: 0,
        derbyWinsThisSeason: 0,
        maverickCountThisSeason: 0,
        cleanSheetsThisSeason: 0,
      };
    });

    const b1Rank = standings.findIndex((c) => c.brotherSlot === 1) + 1;
    const b2Rank = standings.findIndex((c) => c.brotherSlot === 2) + 1;
    const b3Rank = b3 ? standings.findIndex((c) => c.brotherSlot === 3) + 1 : undefined;
    const b1Final = nextClubs.find((c) => c.brotherSlot === 1);
    const b2Final = nextClubs.find((c) => c.brotherSlot === 2);
    const b3Final = nextClubs.find((c) => c.brotherSlot === 3);

    const nextSeason = season + 1;
    const { fixtures, totalMatchweeks } = generateDoubleRoundRobinFixtures(nextClubs);
    const nextCup = initializeChampionsCup(nextClubs, nextSeason);

    const summary: SeasonSummary = {
      season,
      champion: {
        id: champion.id,
        name: champion.name,
        points: champion.leagueStats.points,
        color: champion.primaryColor,
        avgOvr: clubAvgOvrs[champion.id] ?? 60,
      },
      ...(ovrWinner
        ? {
            ovrMeritWinner: {
              id: ovrWinner.id,
              name: ovrWinner.name,
              avgOvr: clubAvgOvrs[ovrWinner.id] ?? 60,
              color: ovrWinner.primaryColor,
            },
          }
        : {}),
      prizePayouts,
      sponsorBonuses,
      youthGraduates,
      topDevelopments: topDevelopments.slice(0, 6),
    };

    const seasonRecord: SeasonRecord = {
      season,
      championClubId: champion.id,
      championName: champion.name,
      championColor: champion.primaryColor,
      ...(ovrWinner
        ? {
            ovrTrophyClubId: ovrWinner.id,
            ovrTrophyClubName: ovrWinner.name,
            ovrTrophyValue: clubAvgOvrs[ovrWinner.id],
          }
        : {}),
      ...(state.championsCup?.championClubId
        ? {
            championsCupWinnerId: state.championsCup.championClubId,
            championsCupWinnerName: state.championsCup.championName,
          }
        : {}),
      topScorerName,
      topScorerClub,
      topScorerGoals: Math.max(0, topScorerGoals),
      brother1Rank: b1Rank,
      brother1Points: b1?.leagueStats.points ?? 0,
      brother1Dynasty: b1Final?.dynastyPoints ?? 0,
      brother2Rank: b2Rank,
      brother2Points: b2?.leagueStats.points ?? 0,
      brother2Dynasty: b2Final?.dynastyPoints ?? 0,
      ...(b3
        ? {
            brother3Rank: b3Rank ?? standings.length,
            brother3Points: b3.leagueStats.points,
            brother3Dynasty: b3Final?.dynastyPoints ?? 0,
          }
        : {}),
      standings: standingRows,
    };

    const endSnap = buildRivalrySnapshot(state.clubs, season, state.totalMatchweeks, `S${season} Final`);

    const nextState: GameState = {
      ...state,
      screen: 'SEASON_END',
      config: {
        ...state.config,
        seasonNumber: nextSeason,
      },
      clubs: nextClubs,
      fixtures,
      currentMatchweek: 1,
      totalMatchweeks,
      marketPool: generateTransferMarket(nextSeason),
      tradeOffers: [],
      maverickFeed: [...newSeasonMavericks, ...state.maverickFeed],
      seasonHistory: [seasonRecord, ...state.seasonHistory],
      rivalryHistory: endSnap ? [...(state.rivalryHistory || []), endSnap] : state.rivalryHistory || [],
      lastSeasonSummary: summary,
      championsCup: nextCup,
    };

    return { summary, nextState };
  }

export function getFacilityUpgradeCost(key: FacilityKey, currentLevel: number): number | null {
  if (currentLevel >= 5) return null;
  return FACILITY_META[key].upgradeCosts[currentLevel - 1] ?? null;
}

/* ============================================================================
 * CHAMPIONS LEAGUE CUP KNOCKOUT TOURNAMENT ENGINE
 * ========================================================================== */

export function initializeChampionsCup(clubs: Club[], season: number): ChampionsCupState {
  // Prioritize the 3 brother clubs + top ranked/OVR AI club to form the 4-club knockout bracket
  const humans = clubs.filter((c) => c.isHuman);
  const ais = sortLeagueTable(clubs.filter((c) => !c.isHuman));
  const qualified = [...humans, ...ais].slice(0, 4);
  const seed1 = qualified[0];
  const seed2 = qualified[1];
  const seed3 = qualified[2];
  const seed4 = qualified[3];

  const ties: ChampionsCupTie[] = [
    {
      id: `cup_s${season}_sf1`,
      round: 'SEMIFINAL',
      slot: 1,
      homeClubId: seed1?.id,
      awayClubId: seed4?.id,
      played: false,
      homeGoals: 0,
      awayGoals: 0,
      events: [],
    },
    {
      id: `cup_s${season}_sf2`,
      round: 'SEMIFINAL',
      slot: 2,
      homeClubId: seed2?.id,
      awayClubId: seed3?.id,
      played: false,
      homeGoals: 0,
      awayGoals: 0,
      events: [],
    },
    {
      id: `cup_s${season}_final`,
      round: 'FINAL',
      slot: 1,
      played: false,
      homeGoals: 0,
      awayGoals: 0,
      events: [],
    },
  ];

  return {
    season,
    round: 'SEMIFINAL',
    qualifiedClubIds: qualified.map((c) => c.id),
    ties,
    prizeAmount: 4.5,
  };
}

export function cupTieToFixture(tie: ChampionsCupTie, matchweek: number): Fixture {
  return {
    id: tie.id,
    matchweek,
    homeClubId: tie.homeClubId || '',
    awayClubId: tie.awayClubId || '',
    played: tie.played,
    homeGoals: tie.homeGoals,
    awayGoals: tie.awayGoals,
    events: tie.events,
    isBrotherDerby:
      Boolean(tie.homeClubId?.startsWith('human_') && tie.awayClubId?.startsWith('human_')),
  };
}

export function resolveCupTieWinner(
  homeClubId: string,
  awayClubId: string,
  homeGoals: number,
  awayGoals: number,
  seedKey: string
): {
  winnerClubId: string;
  homePenalties?: number;
  awayPenalties?: number;
} {
  if (homeGoals > awayGoals) return { winnerClubId: homeClubId };
  if (awayGoals > homeGoals) return { winnerClubId: awayClubId };
  const rng = createSeededRng(`${seedKey}::PENS`);
  const homePens = 4 + (rng() > 0.45 ? 1 : 0);
  const awayPens = rng() > 0.5 ? homePens - 1 : homePens + 1;
  return {
    winnerClubId: homePens > awayPens ? homeClubId : awayClubId,
    homePenalties: homePens,
    awayPenalties: awayPens,
  };
}

export function applyCupMatchOutcomeToClubs(
  clubs: Club[],
  tie: ChampionsCupTie,
  homeGoals: number,
  awayGoals: number,
  winnerClubId: string,
  goalScorerIds: string[],
  assistIds: string[],
  season: number,
  prizeAmount = 4.5
): Club[] {
  const isFinal = tie.round === 'FINAL';
  const goalCounts: Record<string, number> = {};
  goalScorerIds.forEach((id) => {
    goalCounts[id] = (goalCounts[id] || 0) + 1;
  });
  const assistCounts: Record<string, number> = {};
  assistIds.forEach((id) => {
    assistCounts[id] = (assistCounts[id] || 0) + 1;
  });

  return clubs.map((club) => {
    if (club.id !== tie.homeClubId && club.id !== tie.awayClubId) return club;
    const isHome = club.id === tie.homeClubId;
    const isWinner = club.id === winnerClubId;
    const cash = getClubMatchdayIncome(club, isHome);
    const cupStageBonus = isWinner ? (isFinal ? prizeAmount : 1.0) : isFinal ? 1.2 : 0.3;
    const totalEarnedDelta = Number(Math.max(0, cash.tickets + cash.fanzone + cash.sponsors + cupStageBonus).toFixed(2));
    const dynastyDelta = isWinner ? (isFinal ? 120 : 35) : 10;

    let nextClub: Club = {
      ...club,
      budget: Number((club.budget + totalEarnedDelta).toFixed(2)),
      totalEarned: Number((club.totalEarned + totalEarnedDelta).toFixed(2)),
      dynastyPoints: club.dynastyPoints + dynastyDelta,
      cupTrophies: (club.cupTrophies ?? 0) + (isFinal && isWinner ? 1 : 0),
      squad: club.squad.map((p) => ({
        ...p,
        goals: p.goals + (goalCounts[p.id] || 0),
        assists: p.assists + (assistCounts[p.id] || 0),
      })),
    };

    if (cash.wages > 0) {
      nextClub = applyClubExpense(
        nextClub,
        'SALARY',
        cash.wages,
        `S${season} Champions Cup (${tie.round}) Match Wages`,
        season,
        1
      );
    }
    return nextClub;
  });
}

export function advanceChampionsCupBracket(
  cup: ChampionsCupState,
  tieId: string,
  outcome: {
    homeGoals: number;
    awayGoals: number;
    homePenalties?: number;
    awayPenalties?: number;
    winnerClubId: string;
    events: MatchEvent[];
  },
  clubs: Club[]
): ChampionsCupState {
  let nextTies = cup.ties.map((t) =>
    t.id === tieId
      ? {
          ...t,
          played: true,
          homeGoals: outcome.homeGoals,
          awayGoals: outcome.awayGoals,
          ...(outcome.homePenalties !== undefined ? { homePenalties: outcome.homePenalties } : {}),
          ...(outcome.awayPenalties !== undefined ? { awayPenalties: outcome.awayPenalties } : {}),
          winnerClubId: outcome.winnerClubId,
          events: outcome.events,
        }
      : t
  );

  const sf1 = nextTies.find((t) => t.round === 'SEMIFINAL' && t.slot === 1);
  const sf2 = nextTies.find((t) => t.round === 'SEMIFINAL' && t.slot === 2);
  const finalTie = nextTies.find((t) => t.round === 'FINAL');

  let nextRound = cup.round;
  let championClubId = cup.championClubId;
  let championName = cup.championName;
  let championColor = cup.championColor;

  if (sf1?.played && sf2?.played && sf1.winnerClubId && sf2.winnerClubId && finalTie && !finalTie.homeClubId) {
    nextRound = 'FINAL';
    nextTies = nextTies.map((t) =>
      t.id === finalTie.id
        ? { ...t, homeClubId: sf1.winnerClubId, awayClubId: sf2.winnerClubId }
        : t
    );
  }

  const updatedFinal = nextTies.find((t) => t.round === 'FINAL');
  if (updatedFinal?.played && updatedFinal.winnerClubId) {
    nextRound = 'COMPLETED';
    championClubId = updatedFinal.winnerClubId;
    const champClub = clubs.find((c) => c.id === championClubId);
    championName = champClub?.name ?? championName ?? 'Champion';
    championColor = champClub?.primaryColor ?? championColor ?? '#38BDF8';
  }

  return {
    ...cup,
    round: nextRound,
    ties: nextTies,
    ...(championClubId ? { championClubId } : {}),
    ...(championName ? { championName } : {}),
    ...(championColor ? { championColor } : {}),
  };
}
