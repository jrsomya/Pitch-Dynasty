import type {
  AcademyPlatformState,
  AcademyRole,
  AgeGroupId,
  CrestId,
  Fixture,
  LeagueConfig,
  MaverickAward,
  PillarWeights,
  PositionDetail,
  RivalrySnapshot,
  SeasonRecord,
  TradeOffer,
} from './game.ts';

export type PositionFrameworkGroup = 'GK' | 'DEF' | 'MID' | 'WING' | 'STR';

export type DrillCategory =
  | 'Ball mastery'
  | 'First touch'
  | 'Passing'
  | 'Receiving'
  | 'Dribbling'
  | 'Finishing'
  | 'Defending'
  | 'Pressing'
  | 'Possession'
  | 'Transitions'
  | 'Tactical awareness'
  | 'Goalkeeping'
  | 'Speed and agility'
  | 'Coordination'
  | 'Strength and conditioning';

export interface StructuredDrill {
  id: string;
  name: string;
  category: DrillCategory;
  ageSuitability: AgeGroupId[];
  positionSuitability: PositionFrameworkGroup[] | ['ALL'];
  technicalObjective: string;
  tacticalObjective: string;
  equipment: string[];
  playerCount: string;
  playingArea: string;
  durationMinutes: number;
  organisation: string;
  instructions: string;
  coachingPoints: string[];
  commonMistakes: string[];
  progression: string;
  regression: string;
  successCriteria: string;
  isAiProposed?: boolean;
}

export interface AssessmentFrameworkVersion {
  versionId: string;
  versionNumber: number;
  positionGroup: PositionFrameworkGroup;
  createdAt: string;
  createdBy: string;
  weights: PillarWeights;
}

export interface SafeguardingConsentRecord {
  playerId: string;
  guardianName: string;
  guardianRelation: string;
  guardianContact: string;
  dataProcessingConsent: boolean;
  medicalConsent: boolean;
  mediaConsent: boolean;
  transferConsentRequired: boolean;
  consentRecordedAt: string;
  retentionUntil: string;
}

export interface SubscriptionPlanInfo {
  code: 'STARTER' | 'PRO' | 'ENTERPRISE';
  name: string;
  maxPlayers: number;
  maxCoaches: number;
  aiAssistantsEnabled: boolean;
}

export type AiAssistantType =
  | 'PLAYER_DEVELOPMENT'
  | 'COACHING'
  | 'MATCH_ANALYST'
  | 'SCOUTING'
  | 'ACADEMY_DIRECTOR'
  | 'SPORTS_SCIENCE';

export interface AiRequestLogEntry {
  id: string;
  organisationId: string;
  userId: string;
  assistantType: AiAssistantType;
  createdAt: string;
  summary: string;
}

export interface PlatformUserPublic {
  id: string;
  email: string;
  displayName: string;
  isPlatformAdmin: boolean;
}

export interface ClubMembershipRecord {
  id: string;
  organisationId: string;
  clubId: string;
  userId: string;
  role: AcademyRole;
  assignedTeamIds: string[];
  createdAt: string;
}

export interface PublicLeagueClubSummary {
  id: string;
  isHuman: boolean;
  brotherSlot?: 1 | 2 | 3;
  ownerName: string;
  name: string;
  shortCode: string;
  primaryColor: string;
  secondaryColor: string;
  crestId: CrestId;
  crestImageUrl?: string;
  stadiumName: string;
  leagueStats: {
    played: number;
    won: number;
    drawn: number;
    lost: number;
    gf: number;
    ga: number;
    points: number;
  };
  dynastyPoints: number;
  maverickPoints: number;
  trophies: number;
  ovrTrophies: number;
  publicSquadSummary: {
    id: string;
    name: string;
    position: string;
    goals: number;
    assists: number;
  }[];
  hasAccess: boolean;
}

export interface LiveLeaguePublicPayload {
  leagueId: string;
  config: LeagueConfig;
  currentMatchweek: number;
  totalMatchweeks: number;
  clubs: PublicLeagueClubSummary[];
  fixtures: Fixture[];
  maverickFeed: MaverickAward[];
  seasonHistory: SeasonRecord[];
  rivalryHistory: RivalrySnapshot[];
  tradeOffers: TradeOffer[];
  updatedAt: string;
}

export interface TestCaseResult {
  suite: 'DATABASE' | 'AUTHENTICATION' | 'PLAYER' | 'TRAINING' | 'AI' | 'UI';
  name: string;
  status: 'PASSED' | 'FAILED' | 'INCOMPLETE';
  detail: string;
}

export function mapPositionDetailToFrameworkGroup(pos: PositionDetail): PositionFrameworkGroup {
  if (pos === 'GK') return 'GK';
  if (pos === 'CB' || pos === 'FB') return 'DEF';
  if (pos === 'CDM' || pos === 'CM' || pos === 'CAM') return 'MID';
  if (pos === 'WINGER') return 'WING';
  return 'STR';
}

export type IdpPeriodType = '4_WEEKS' | '8_WEEKS' | '12_WEEKS' | 'CUSTOM';

export interface IdpVersionSnapshot {
  version: number;
  createdAt: string;
  periodType: IdpPeriodType;
  startDate: string;
  endDate: string;
  baselineScore: number;
  objectives: {
    id: string;
    title: string;
    category: string;
    targetMetric: string;
    achieved: boolean;
  }[];
  coachComments: string;
  playerFeedback: string;
}

export type { AcademyPlatformState };
