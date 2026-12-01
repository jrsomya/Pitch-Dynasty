export type Position = 'GK' | 'DEF' | 'MID' | 'FWD';

export type FormationId = '4-4-2' | '4-3-3' | '3-5-2' | '3-4-3' | '5-3-2' | '4-2-3-1';

export type Mentality = 'DEFENSIVE' | 'BALANCED' | 'ATTACKING' | 'ALL_OUT_PRESS';

export type PlayerTrait =
  | 'Clinical Finisher'
  | 'Playmaker'
  | 'Defensive Wall'
  | 'Speedster'
  | 'Wonderkid'
  | 'Captain'
  | 'Set-Piece Ace'
  | 'Workhorse';

export type CrestId = 'shield' | 'crown' | 'bolt' | 'flame' | 'eagle' | 'star' | 'anchor' | 'diamond';

export type KitPattern = 'SOLID' | 'STRIPES' | 'HOOPS' | 'SASH' | 'SLEEVES' | 'HALVES';

export type KitCollar = 'CREW' | 'V_NECK' | 'POLO';

export type CrestPlacement = 'LEFT' | 'CENTER';

export interface JerseyDesign {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  pattern: KitPattern;
  collar: KitCollar;
  crestPlacement: CrestPlacement;
}

export interface ClubKitSet {
  home: JerseyDesign;
  away: JerseyDesign;
}

export interface PublicSponsorBranding {
  kit?: string;
  stadium?: string;
  sleeve?: string;
}

export interface Player {
  id: string;
  name: string;
  nationality: string;
  age: number;
  position: Position;
  ovr: number;
  potential: number;
  pace: number;
  shooting: number;
  passing: number;
  defending: number;
  physical: number;
  value: number; // in millions ($M), e.g., 2.4 = $2.4M
  wage: number; // per match in $M, e.g., 0.08 = $80k
  stamina: number; // 0-100
  form: number; // -3 to +5
  goals: number;
  assists: number;
  cleanSheets: number;
  matchesPlayed: number;
  trait: PlayerTrait;
  isYouthGraduate?: boolean;
  boughtFor?: number;
}

export type SponsorCategory = 'Kit Partner' | 'Stadium Naming' | 'Sleeve & Media';

export type SponsorObjectiveType =
  | 'GOALS_15'
  | 'TOP_2'
  | 'CLEAN_SHEETS_3'
  | 'BEAT_BROTHER'
  | 'MAVERICK_3';

export interface SponsorDeal {
  id: string;
  name: string;
  category: SponsorCategory;
  tier: 1 | 2 | 3;
  signingBonus: number;
  perMatchIncome: number;
  objectiveType: SponsorObjectiveType;
  objectiveLabel: string;
  objectiveTarget: number;
  objectiveBonus: number;
  minStadiumLevel: number;
  completed?: boolean;
}

export type StaffRole =
  | 'HEAD_COACH'
  | 'CHIEF_SCOUT'
  | 'MEDICAL_DIRECTOR'
  | 'COMMERCIAL_DIRECTOR'
  | 'ACADEMY_DIRECTOR';

export interface StaffMember {
  id: string;
  role: StaffRole;
  name: string;
  level: 1 | 2 | 3 | 4 | 5;
  hireCost: number;
  salaryPerMatch: number;
  specialty: string;
  bonusDescription: string;
  youthRating?: number;
  preferredPosition?: Position;
}

export type FacilityKey = 'stadium' | 'training' | 'academy' | 'medical' | 'fanzone';

export type TicketTier = 'BUDGET' | 'STANDARD' | 'PREMIUM';

export type ExpenseCategory =
  | 'SALARY'
  | 'INFRASTRUCTURE'
  | 'TRAINING'
  | 'TRANSFER'
  | 'STAFF'
  | 'SCOUTING';

export interface ExpenseEntry {
  id: string;
  season: number;
  matchweek: number;
  category: ExpenseCategory;
  description: string;
  amount: number; // in $M
}

export interface SpendBreakdown {
  salary: number;
  infrastructure: number;
  training: number;
  transfers: number;
  staff: number;
  scouting: number;
}

export interface LeagueStats {
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
}

export interface AcademyEarnings {
  sales: number;
  loans: number;
  grants: number;
}

export interface AcademyLoanDeal {
  id: string;
  player: Player;
  destinationClub: string;
  loanFee: number;
  returnMatchweek: number;
  seasonStarted: number;
  expectedOvrGain: number;
}

export type AcademyLedgerCategory =
  | 'SALE'
  | 'LOAN'
  | 'GRANT'
  | 'TRAINING'
  | 'DIRECTOR_WAGE'
  | 'DIRECTOR_HIRE'
  | 'SCOUTING';

export interface AcademyLedgerEntry {
  id: string;
  season: number;
  matchweek: number;
  category: AcademyLedgerCategory;
  description: string;
  amount: number; // positive = revenue, negative = expense
}

export interface Club {
  id: string;
  organisationId?: string;
  isHuman: boolean;
  brotherSlot?: 1 | 2 | 3;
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
  ticketTier: TicketTier;
  budget: number; // in $M
  totalEarned: number;
  totalSpent: number;
  spendBreakdown: SpendBreakdown;
  expenseLedger: ExpenseEntry[];
  investorEquityShare: number; // 0..0.30 share of matchday ticket revenue
  investmentsUsedThisSeason: number;
  freeTrialUsedMatchweek: number;
  formation: FormationId;
  mentality: Mentality;
  startingIds: string[]; // 11 player IDs matching formation slots
  squad: Player[]; // up to 17 first-team players
  academySquad: Player[]; // up to 6 youth academy prospects
  loanedAcademyPlayers?: AcademyLoanDeal[];
  academyEarnings?: AcademyEarnings;
  academyLedger?: AcademyLedgerEntry[];
  facilities: Record<FacilityKey, number>; // levels 1..5
  staff: Partial<Record<StaffRole, StaffMember>>;
  sponsors: SponsorDeal[];
  leagueStats: LeagueStats;
  dynastyPoints: number;
  maverickPoints: number;
  trophies: number;
  ovrTrophies?: number;
  cupTrophies?: number;
  lastFormation?: FormationId;
  consecutiveCleanSheets: number;
  derbyWinsThisSeason: number;
  maverickCountThisSeason: number;
  cleanSheetsThisSeason: number;
  totalFacilityUpgrades: number;
  totalTradesCompleted: number;
  totalTransfersIn: number;
}

export interface MatchEvent {
  minute: number;
  type: 'GOAL' | 'SAVE' | 'CHANCE' | 'CARD' | 'SUB' | 'TACTIC' | 'MAVERICK';
  clubId: string;
  playerName?: string;
  assistName?: string;
  cardType?: 'YELLOW' | 'RED';
  isBigGoal?: boolean;
  isLateWinner?: boolean;
  voiceCue?: string;
  detail: string;
}

export interface MaverickAward {
  id: string;
  season: number;
  matchweek: number;
  clubId: string;
  clubName: string;
  clubColor: string;
  title: string;
  description: string;
  points: number;
  category: 'TACTICS' | 'YOUTH' | 'UNDERDOG' | 'STRATEGY' | 'TRADE' | 'DERBY';
}

export interface Fixture {
  id: string;
  matchweek: number;
  homeClubId: string;
  awayClubId: string;
  played: boolean;
  homeGoals: number;
  awayGoals: number;
  events: MatchEvent[];
  isBrotherDerby: boolean;
}

export interface TradeOffer {
  id: string;
  fromClubId: string;
  toClubId: string;
  offeredPlayerIds: string[];
  offeredCash: number;
  requestedPlayerIds: string[];
  requestedCash: number;
  offeredPlayersSnapshot?: Player[];
  requestedPlayersSnapshot?: Player[];
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  note: string;
  createdMatchweek: number;
}

export interface SeasonClubStanding {
  rank: number;
  clubId: string;
  clubName: string;
  shortCode: string;
  ownerName: string;
  isHuman: boolean;
  brotherSlot?: 1 | 2 | 3;
  primaryColor: string;
  secondaryColor: string;
  crestId: CrestId;
  crestImageUrl?: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
  dynastyPoints: number;
  avgOvr: number;
  wonLeagueTrophy: boolean;
  wonOvrTrophy: boolean;
  wonChampionsCup?: boolean;
}

export interface ChampionsCupTie {
  id: string;
  round: 'SEMIFINAL' | 'FINAL';
  slot: number;
  homeClubId?: string;
  awayClubId?: string;
  played: boolean;
  homeGoals: number;
  awayGoals: number;
  homePenalties?: number;
  awayPenalties?: number;
  winnerClubId?: string;
  events: MatchEvent[];
}

export interface ChampionsCupState {
  season: number;
  round: 'SEMIFINAL' | 'FINAL' | 'COMPLETED';
  qualifiedClubIds: string[];
  ties: ChampionsCupTie[];
  championClubId?: string;
  championName?: string;
  championColor?: string;
  prizeAmount: number;
}

export interface SeasonRecord {
  season: number;
  championClubId: string;
  championName: string;
  championColor: string;
  ovrTrophyClubId?: string;
  ovrTrophyClubName?: string;
  ovrTrophyValue?: number;
  championsCupWinnerId?: string;
  championsCupWinnerName?: string;
  topScorerName: string;
  topScorerClub: string;
  topScorerGoals: number;
  brother1Rank: number;
  brother1Points: number;
  brother1Dynasty: number;
  brother2Rank: number;
  brother2Points: number;
  brother2Dynasty: number;
  brother3Rank?: number;
  brother3Points?: number;
  brother3Dynasty?: number;
  standings?: SeasonClubStanding[];
}

export interface RivalrySnapshot {
  id: string;
  season: number;
  matchweek: number;
  label: string;
  b1Name: string;
  b2Name: string;
  b3Name?: string;
  b1Color: string;
  b2Color: string;
  b3Color?: string;
  b1Budget: number;
  b2Budget: number;
  b3Budget?: number;
  b1SquadCount: number;
  b2SquadCount: number;
  b3SquadCount?: number;
  b1FirstTeamCount: number;
  b2FirstTeamCount: number;
  b3FirstTeamCount?: number;
  b1AcademyCount: number;
  b2AcademyCount: number;
  b3AcademyCount?: number;
  b1Ovr: number;
  b2Ovr: number;
  b3Ovr?: number;
  b1Rank: number;
  b2Rank: number;
  b3Rank?: number;
  b1Points: number;
  b2Points: number;
  b3Points?: number;
  b1Spent: number;
  b2Spent: number;
  b3Spent?: number;
}

export interface LeagueConfig {
  leagueName: string;
  seasonNumber: number;
  totalClubs: 4 | 6 | 8;
  startingBudget: number;
}

export type GameScreen = 'TITLE' | 'SETUP' | 'PLAYING' | 'SEASON_END';

export type ActiveTab =
  | 'OVERVIEW'
  | 'SQUAD'
  | 'MARKET'
  | 'TRADES'
  | 'CLUB_HQ'
  | 'ACADEMY_PRO'
  | 'STADIUM_3D'
  | 'LEAGUE'
  | 'MAVERICK';

export interface SeasonSummary {
  season: number;
  champion: { id: string; name: string; points: number; color: string; avgOvr?: number };
  ovrMeritWinner?: { id: string; name: string; avgOvr: number; color: string };
  prizePayouts: Record<string, number>;
  sponsorBonuses: { clubId: string; clubName: string; sponsorName: string; bonus: number }[];
  youthGraduates: { clubId: string; clubName: string; player: Player }[];
  topDevelopments: { clubName: string; playerName: string; oldOvr: number; newOvr: number }[];
  seasonMaverickWinner?: { clubName: string; points: number };
}

/* ============================================================================
 * FOOTBALL ACADEMY & PLAYER INTELLIGENCE PLATFORM TYPES
 * ========================================================================== */

export type AcademyStageId =
  | 'FOUNDATION'
  | 'DEVELOPMENT'
  | 'PERFORMANCE'
  | 'ELITE'
  | 'TRANSITION'
  | 'SENIOR';

export type AgeGroupId =
  | 'U8-U10'
  | 'U11-U13'
  | 'U14-U16'
  | 'U17-U18'
  | 'U19-U23'
  | 'RESERVE'
  | 'SENIOR_POOL';

export type PositionDetail =
  | 'GK'
  | 'CB'
  | 'FB'
  | 'CDM'
  | 'CM'
  | 'CAM'
  | 'WINGER'
  | 'STRIKER';

export type AcademyRole =
  | 'OWNER'
  | 'ACADEMY_DIRECTOR'
  | 'TECHNICAL_DIRECTOR'
  | 'HEAD_COACH'
  | 'ASSISTANT_COACH'
  | 'SPORTS_SCIENTIST'
  | 'SCOUT'
  | 'PLAYER'
  | 'PARENT';

export interface PillarWeights {
  technical: number;
  tactical: number;
  physical: number;
  psychological: number;
  matchPerf: number;
  habits: number;
}

export interface RatingBand {
  min: number;
  max: number;
  label: string;
}

export interface AssessmentSnapshot {
  id: string;
  dateLabel: string;
  evaluator: string;
  frameworkVersion?: number;
  weightsUsed?: PillarWeights;
  playerAgeAtAssessment?: number;
  assessedPosition?: PositionDetail;
  ratingBand?: string;
  approvalStatus?: 'DRAFT' | 'SUBMITTED' | 'APPROVED';
  evidenceUrl?: string;
  technicalAvg: number;
  tacticalAvg: number;
  physicalAvg: number;
  psychologicalAvg: number;
  matchAvg: number;
  habitsAvg: number;
  totalScore: number; // 0..100
  potentialProjection: number; // provisional 0..100, kept strictly separate
  notes: string;
  criteriaScores: Record<string, number>; // 1..5
  positionScores: Record<string, number>; // 1..5
}

export interface IDPDrill {
  drillId?: string;
  skill: string;
  why: string;
  drillName: string;
  equipment: string;
  repsOrDuration: string;
  coachingCues: string;
  difficulty: 'Foundation' | 'Intermediate' | 'Advanced';
  regression: string;
  progression: string;
  successMetric: string;
  targetDate: string;
  isAiProposed?: boolean;
}

export interface IndividualDevelopmentPlan {
  strengths: string[];
  priorities: string[];
  drills: IDPDrill[];
  frequencyPerWeek: number;
  nextReassessment: string;
  periodType?: '4_WEEKS' | '8_WEEKS' | '12_WEEKS' | 'CUSTOM';
  periodLabel?: string;
  baselineScore?: number;
  coachComments?: string;
  playerFeedback?: string;
  completionStatus?: 'ACTIVE' | 'COMPLETED';
  objectivesStatus?: { title: string; category: string; targetMetric: string; achieved: boolean }[];
  previousVersions?: {
    version: number;
    savedAt: string;
    periodType: string;
    baselineScore: number;
    priorities: string[];
    coachComments: string;
  }[];
  approvedByCoach?: string;
}

export interface AcademyMatchLog {
  id: string;
  date: string;
  opponent: string;
  competition: string;
  minutes: number;
  startPos: PositionDetail;
  goals: number;
  assists: number;
  shots: number;
  passAcc: number;
  chancesCreated: number;
  tackles: number;
  interceptions: number;
  duelsWon: number;
  videoUrl?: string;
  timestampNotes?: string;
  coachNote: string;
}

export type IntakeStatus =
  | 'TRIAL_IN_PROGRESS'
  | 'FURTHER_OBSERVATION'
  | 'ADMISSION_RECOMMENDED'
  | 'PROGRAMME_ASSIGNED'
  | 'TRIAL_COMPLETED';

export type SeniorPipelineStatus =
  | 'ACADEMY'
  | 'TOP_PROSPECT'
  | 'SENIOR_TRAINING'
  | 'RESERVE_SQUAD'
  | 'TRIAL_INVITED'
  | 'PROMOTED_FIRST_TEAM';

export interface AcademyPlayerProfile {
  id: string;
  playerCode: string;
  clubId: string;
  name: string;
  dob: string;
  age: number;
  nationality: string;
  contactEmail: string;
  guardianName?: string;
  emergencyContact: string;
  joinedDate: string;
  previousClubs: string;
  ageGroup: AgeGroupId;
  stage: AcademyStageId;
  squadLabel: string;
  jerseyNumber: number;
  primaryPos: PositionDetail;
  secondaryPos?: PositionDetail;
  preferredFoot: 'Right' | 'Left' | 'Both';
  heightCm: number;
  weightKg: number;
  intakeStatus: IntakeStatus;
  intakeWeek: 1 | 2 | 3 | 4 | 5 | 6;
  seniorPipelineStatus: SeniorPipelineStatus;
  technicalApprovalBy?: string;
  attendanceRate: number;
  strengths: string[];
  weaknesses: string[];
  objectives: string[];
  ambition: string;
  coachObservations: string;
  assessments: AssessmentSnapshot[];
  wellness: {
    sprint10m: number;
    agilitySec: number;
    enduranceScore: number;
    workloadLoad: number;
    recoveryPct: number;
    sleepHours: number;
    maturationStage: string;
    injuryStatus: 'FIT' | 'MODIFIED_LOAD' | 'REHAB';
    medicalNoteRestricted: string;
  };
  matchLogs: AcademyMatchLog[];
  idp: IndividualDevelopmentPlan;
  isDemoData: boolean;
}

export interface TrainingSessionPlan {
  id: string;
  title: string;
  dateLabel: string;
  ageGroup: AgeGroupId;
  focusPosition: PositionDetail | 'ALL';
  objective: string;
  durationMin: number;
  playerCount: number;
  equipment: string[];
  intensity: 'RECOVERY' | 'MODERATE' | 'HIGH';
  costM: number;
  warmup: string;
  technicalBlock: string;
  tacticalBlock: string;
  physicalBlock: string;
  smallSidedGame: string;
  cooldown: string;
  coachingPoints: string[];
  progression: string;
  regression: string;
  postEvaluation: string;
  diagramType: 'SCANNING_RONDO' | 'WEAK_FOOT_GATES' | 'PRESSING_TRAP' | 'FINISHING_BOX' | 'BUILD_OUT_BACK';
}

export interface ScoutProspect {
  id: string;
  name: string;
  age: number;
  position: PositionDetail;
  currentClub: string;
  preferredFoot: 'Right' | 'Left' | 'Both';
  stage:
    | 'IDENTIFIED'
    | 'INITIAL_OBSERVATION'
    | 'SCOUTING_ASSESSMENT'
    | 'TRIAL_INVITATION'
    | 'TRIAL_COMPLETED'
    | 'TECHNICAL_REVIEW'
    | 'RECRUITMENT_DECISION'
    | 'REGISTERED';
  techSummary: string;
  tactSummary: string;
  physSummary: string;
  strengths: string;
  weaknesses: string;
  videoLink?: string;
  recommendation: 'SIGN' | 'TRIAL' | 'MONITOR';
  history: string[];
  isDemoData: boolean;
}

export interface AcademyCoach {
  id: string;
  name: string;
  qualification: string;
  experienceYears: number;
  assignedAgeGroup: AgeGroupId;
  roleTitle: string;
  sessionsDelivered: number;
  responsibilities: string;
  consistencyNote: string;
  isDemoData: boolean;
}

export interface AcademyAgeGroupConfig {
  id: AgeGroupId;
  label: string;
  stageLabel: string;
  headCoach: string;
  assistantCoach: string;
  gkCoach: string;
  fitnessSupport: string;
  priorities: string[];
  trainingDays: string;
  nextFixture: string;
}

export interface AcademyPlatformState {
  weights: PillarWeights;
  ratingBands: RatingBand[];
  ageGroups: AcademyAgeGroupConfig[];
  players: AcademyPlayerProfile[];
  coaches: AcademyCoach[];
  sessions: TrainingSessionPlan[];
  scoutTargets: ScoutProspect[];
  auditLogs: { id: string; timestamp: string; actor: string; action: string }[];
  announcements: { id: string; title: string; detail: string; date: string }[];
}

export interface GameState {
  leagueId?: string;
  screen: GameScreen;
  config: LeagueConfig;
  clubs: Club[];
  fixtures: Fixture[];
  currentMatchweek: number;
  totalMatchweeks: number;
  activeBrotherIndex: 0 | 1 | 2; // 0 = Brother 1, 1 = Brother 2, 2 = Brother 3
  marketPool: Player[];
  tradeOffers: TradeOffer[];
  maverickFeed: MaverickAward[];
  seasonHistory: SeasonRecord[];
  rivalryHistory: RivalrySnapshot[];
  lastSeasonSummary?: SeasonSummary;
  academyPlatform?: AcademyPlatformState;
  championsCup?: ChampionsCupState;
}
