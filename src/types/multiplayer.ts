import { getClubSponsorBranding, getDefaultClubKits } from '../data/generator.ts';
import { getClubPower } from '../engine/simulation.ts';
import type {
  AcademyPlatformState,
  ChampionsCupState,
  Club,
  ClubKitSet,
  CrestId,
  Fixture,
  FormationId,
  JerseyDesign,
  LeagueConfig,
  LeagueStats,
  MatchEvent,
  MaverickAward,
  Mentality,
  Player,
  Position,
  PublicSponsorBranding,
  RivalrySnapshot,
  SeasonRecord,
  SeasonSummary,
  TradeOffer,
} from './game.ts';

export interface PublicRosterPlayer {
  id: string;
  name: string;
  position: Position;
  goals: number;
  assists: number;
  cleanSheets: number;
  matchesPlayed: number;
}

export interface PublicTeamMerit {
  overall: number;
  attack: number;
  midfield: number;
  defense: number;
}

export interface PublicClubSummary {
  id: string;
  isHuman: boolean;
  brotherSlot?: 1 | 2 | 3;
  ownerUid?: string;
  ownerName: string;
  name: string;
  shortCode: string;
  primaryColor: string;
  secondaryColor: string;
  crestId: CrestId;
  crestImageUrl?: string;
  kits?: ClubKitSet;
  sponsorBranding?: PublicSponsorBranding;
  stadiumName: string;
  formation: FormationId;
  leagueStats: LeagueStats;
  dynastyPoints: number;
  maverickPoints: number;
  trophies: number;
  ovrTrophies?: number;
  cupTrophies?: number;
  stadiumLevel?: number;
  teamMerit?: PublicTeamMerit;
  publicSquad: PublicRosterPlayer[];
}

export interface MatchSettlementRecord {
  fixtureId: string;
  season: number;
  matchweek: number;
  homeClubId: string;
  awayClubId: string;
  homeGoals: number;
  awayGoals: number;
  homePenalties?: number;
  awayPenalties?: number;
  winnerClubId?: string;
  isCupMatch?: boolean;
  events: MatchEvent[];
  mavericks: MaverickAward[];
  goalScorerIds: string[];
  assistIds: string[];
}

export interface LiveMatchSession {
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
  homeMentality: Mentality;
  awayMentality: Mentality;
  homeMeritOverall: number;
  awayMeritOverall: number;
  homeKit?: JerseyDesign;
  awayKit?: JerseyDesign;
  homeSponsorBranding?: PublicSponsorBranding;
  awaySponsorBranding?: PublicSponsorBranding;
}

export interface RoomLeagueData {
  config: LeagueConfig;
  publicClubs: PublicClubSummary[];
  aiClubsFull: Club[]; // AI clubs only (never contains human private clubs)
  fixtures: Fixture[];
  marketPool: Player[];
  tradeOffers: TradeOffer[];
  maverickFeed: MaverickAward[];
  seasonHistory: SeasonRecord[];
  rivalryHistory: RivalrySnapshot[];
  lastSeasonSummary?: SeasonSummary;
  settledMatches?: MatchSettlementRecord[];
  liveMatches?: Record<string, LiveMatchSession>;
  claimedSlots?: number[];
  championsCup?: ChampionsCupState;
}

export interface RoomMemberDoc {
  uid: string;
  displayName: string;
  photoUrl?: string;
  brotherSlot: 1 | 2 | 3;
  clubId: string;
  clubName: string;
  shortCode: string;
  online: boolean;
  lastSeen?: unknown;
  joinedAt?: unknown;
}

export interface MultiplayerRoomDoc {
  roomCode: string;
  name: string;
  hostUid: string;
  status: 'LOBBY' | 'ACTIVE' | 'PAUSED';
  version: number;
  currentMatchweek: number;
  totalMatchweeks: number;
  memberUids: string[];
  leagueData: RoomLeagueData;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ClubPrivateStatePayload {
  club: Club;
  academyPlatform: AcademyPlatformState;
  appliedTradeIds: string[];
  appliedMatchIds: string[];
}

export interface ClubPrivateDoc {
  roomCode: string;
  clubId: string;
  ownerUid: string;
  version: number;
  privateClub: ClubPrivateStatePayload;
  updatedAt?: unknown;
}

export function clubToPublicSummary(club: Club, ownerUid = ''): PublicClubSummary {
  const hasRatedSquad = club.squad.some((p) => p.ovr > 0);
  const merit = hasRatedSquad ? getClubPower(club) : undefined;
  const branding = getClubSponsorBranding(club);
  const hasBranding = Boolean(branding.kit || branding.stadium || branding.sleeve);
  return {
    id: club.id,
    isHuman: club.isHuman,
    ...(club.brotherSlot !== undefined ? { brotherSlot: club.brotherSlot } : {}),
    ownerUid,
    ownerName: club.ownerName,
    name: club.name,
    shortCode: club.shortCode,
    primaryColor: club.primaryColor,
    secondaryColor: club.secondaryColor,
    crestId: club.crestId,
    ...(club.crestImageUrl ? { crestImageUrl: club.crestImageUrl } : {}),
    kits: club.kits ?? getDefaultClubKits(club.primaryColor, club.secondaryColor),
    ...(hasBranding ? { sponsorBranding: branding } : {}),
    stadiumName: club.stadiumName,
    formation: club.formation,
    leagueStats: { ...club.leagueStats },
    dynastyPoints: club.dynastyPoints,
    maverickPoints: club.maverickPoints,
    trophies: club.trophies,
    ovrTrophies: club.ovrTrophies ?? 0,
    cupTrophies: club.cupTrophies ?? 0,
    stadiumLevel: club.facilities.stadium,
    ...(merit
      ? {
          teamMerit: {
            overall: merit.overall,
            attack: merit.attack,
            midfield: merit.midfield,
            defense: merit.defense,
          },
        }
      : {}),
    publicSquad: club.squad.map((p) => ({
      id: p.id,
      name: p.name,
      position: p.position,
      goals: p.goals,
      assists: p.assists,
      cleanSheets: p.cleanSheets,
      matchesPlayed: p.matchesPlayed,
    })),
  };
}

/**
 * Builds a privacy-safe Club shell for rival brothers in shared UI tables/trade selector.
 * Rival internal stats (budget, OVRs, wages, facilities, staff, sponsors) remain hidden/zeroed.
 */
export function publicSummaryToMaskedClub(summary: PublicClubSummary): Club {
  return {
    id: summary.id,
    isHuman: summary.isHuman,
    brotherSlot: summary.brotherSlot,
    ownerName: summary.ownerName,
    name: summary.name,
    shortCode: summary.shortCode,
    primaryColor: summary.primaryColor,
    secondaryColor: summary.secondaryColor,
    crestId: summary.crestId,
    crestImageUrl: summary.crestImageUrl,
    kits: summary.kits ?? getDefaultClubKits(summary.primaryColor, summary.secondaryColor),
    ...(summary.sponsorBranding ? { sponsorBranding: summary.sponsorBranding } : {}),
    stadiumName: summary.stadiumName,
    ticketTier: 'STANDARD',
    budget: 0,
    totalEarned: 0,
    totalSpent: 0,
    spendBreakdown: {
      salary: 0,
      infrastructure: 0,
      training: 0,
      transfers: 0,
      staff: 0,
      scouting: 0,
    },
    expenseLedger: [],
    investorEquityShare: 0,
    investmentsUsedThisSeason: 0,
    freeTrialUsedMatchweek: 0,
    formation: summary.formation,
    mentality: 'BALANCED',
    startingIds: [],
    squad: summary.publicSquad.map((p) => ({
      id: p.id,
      name: p.name,
      nationality: 'Private',
      age: 0,
      position: p.position,
      ovr: 0,
      potential: 0,
      pace: 0,
      shooting: 0,
      passing: 0,
      defending: 0,
      physical: 0,
      value: 0,
      wage: 0,
      stamina: 100,
      form: 0,
      goals: p.goals,
      assists: p.assists,
      cleanSheets: p.cleanSheets,
      matchesPlayed: p.matchesPlayed,
      trait: 'Workhorse',
    })),
    academySquad: [],
    facilities: { stadium: summary.stadiumLevel ?? 1, training: 1, academy: 1, medical: 1, fanzone: 1 },
    staff: {},
    sponsors: [],
    leagueStats: { ...summary.leagueStats },
    dynastyPoints: summary.dynastyPoints,
    maverickPoints: summary.maverickPoints,
    trophies: summary.trophies,
    ovrTrophies: summary.ovrTrophies ?? 0,
    cupTrophies: summary.cupTrophies ?? 0,
    consecutiveCleanSheets: 0,
    derbyWinsThisSeason: 0,
    maverickCountThisSeason: 0,
    cleanSheetsThisSeason: 0,
    totalFacilityUpgrades: 0,
    totalTradesCompleted: 0,
    totalTransfersIn: 0,
  };
}
