import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  calculateTransparent100Score,
  createInitialAcademyPlatform,
  DEFAULT_PILLAR_WEIGHTS,
  generateIdpFromCriteria,
  getRatingBandLabel,
  PILLAR_CRITERIA,
  POSITION_CRITERIA,
} from '../src/data/academyData.ts';
import { POSITION_FRAMEWORKS, STRUCTURED_DRILL_LIBRARY } from '../src/data/drillLibrary.ts';
import {
  autoPickStartingXI,
  CLUB_COLORS,
  CREST_IMAGE_PRESETS,
  createAiClubs,
  emptySpendBreakdown,
  generateDoubleRoundRobinFixtures,
  generateStarterAcademy,
  generateStarterSquad,
  generateTransferMarket,
  nextId,
} from '../src/data/generator.ts';
import { buildRivalrySnapshot } from '../src/engine/simulation.ts';
import type {
  AcademyPlatformState,
  AcademyPlayerProfile,
  AcademyRole,
  AgeGroupId,
  AssessmentSnapshot,
  Club,
  Fixture,
  LeagueConfig,
  MaverickAward,
  PillarWeights,
  Player,
  PositionDetail,
  RivalrySnapshot,
  SeasonRecord,
  TradeOffer,
  TrainingSessionPlan,
} from '../src/types/game.ts';
import {
  type AiRequestLogEntry,
  type AssessmentFrameworkVersion,
  type ClubMembershipRecord,
  type LiveLeaguePublicPayload,
  mapPositionDetailToFrameworkGroup,
  type PlatformUserPublic,
  type PositionFrameworkGroup,
  type PublicLeagueClubSummary,
  type SafeguardingConsentRecord,
  type StructuredDrill,
  type SubscriptionPlanInfo,
} from '../src/types/platform.ts';

export interface StoredUserRecord {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string;
  isPlatformAdmin: boolean;
  createdAt: string;
}

export interface StoredOrganisationRecord {
  id: string;
  name: string;
  slug: string;
  subscriptionPlan: 'STARTER' | 'PRO' | 'ENTERPRISE';
  createdAt: string;
}

export interface StoredMedicalRecord {
  id: string;
  clubId: string;
  playerId: string;
  injuryStatus: 'FIT' | 'MODIFIED_LOAD' | 'REHAB';
  medicalNoteRestricted: string;
  recoveryPct: number;
  recordedBy: string;
  recordedAt: string;
}

export interface StoredAuditLog {
  id: string;
  organisationId: string;
  clubId: string;
  userId: string;
  actorName: string;
  action: string;
  timestamp: string;
}

export interface StoredClubWorkspace {
  clubId: string;
  organisationId: string;
  academyPlatform: AcademyPlatformState;
  frameworkVersions: Record<PositionFrameworkGroup, AssessmentFrameworkVersion[]>;
  customDrills: StructuredDrill[];
  consents: Record<string, SafeguardingConsentRecord>;
  medicalRecords: StoredMedicalRecord[];
}

export interface StoredLeagueState {
  leagueId: string;
  config: LeagueConfig;
  clubs: Club[];
  fixtures: Fixture[];
  currentMatchweek: number;
  totalMatchweeks: number;
  marketPool: Player[];
  tradeOffers: TradeOffer[];
  maverickFeed: MaverickAward[];
  seasonHistory: SeasonRecord[];
  rivalryHistory: RivalrySnapshot[];
  updatedAt: string;
}

export interface ResetTokenRecord {
  token: string;
  userId: string;
  email: string;
  expiresAt: number;
}

export interface PlatformDatabaseSchema {
  users: StoredUserRecord[];
  resetTokens: ResetTokenRecord[];
  organisations: StoredOrganisationRecord[];
  memberships: ClubMembershipRecord[];
  league: StoredLeagueState;
  clubWorkspaces: Record<string, StoredClubWorkspace>;
  auditLogs: StoredAuditLog[];
  aiRequestLogs: AiRequestLogEntry[];
}

export const SUBSCRIPTION_PLANS: Record<'STARTER' | 'PRO' | 'ENTERPRISE', SubscriptionPlanInfo> = {
  STARTER: {
    code: 'STARTER',
    name: 'Starter Club Plan',
    maxPlayers: 25,
    maxCoaches: 5,
    aiAssistantsEnabled: true,
  },
  PRO: {
    code: 'PRO',
    name: 'Pro Academy Plan',
    maxPlayers: 75,
    maxCoaches: 18,
    aiAssistantsEnabled: true,
  },
  ENTERPRISE: {
    code: 'ENTERPRISE',
    name: 'Enterprise Multi-Club Plan',
    maxPlayers: 500,
    maxCoaches: 100,
    aiAssistantsEnabled: true,
  },
};

function makeDefaultHumanClub(params: {
  id: string;
  organisationId: string;
  brotherSlot: 1 | 2 | 3;
  ownerName: string;
  name: string;
  shortCode: string;
  primaryColor: string;
  secondaryColor: string;
  crestId: Club['crestId'];
  crestImageUrl?: string;
  stadiumName: string;
  formation: Club['formation'];
  startingBudget: number;
}): Club {
  const squad = generateStarterSquad(62);
  return {
    id: params.id,
    organisationId: params.organisationId,
    isHuman: true,
    brotherSlot: params.brotherSlot,
    ownerName: params.ownerName,
    name: params.name,
    shortCode: params.shortCode,
    primaryColor: params.primaryColor,
    secondaryColor: params.secondaryColor,
    crestId: params.crestId,
    crestImageUrl: params.crestImageUrl,
    stadiumName: params.stadiumName,
    ticketTier: 'STANDARD',
    budget: params.startingBudget,
    totalEarned: params.startingBudget,
    totalSpent: 0,
    spendBreakdown: emptySpendBreakdown(),
    expenseLedger: [],
    investorEquityShare: 0,
    investmentsUsedThisSeason: 0,
    freeTrialUsedMatchweek: 0,
    formation: params.formation,
    mentality: 'BALANCED',
    startingIds: autoPickStartingXI(squad, params.formation),
    squad,
    academySquad: generateStarterAcademy(1),
    facilities: { stadium: 1, training: 1, academy: 1, medical: 1, fanzone: 1 },
    staff: {},
    sponsors: [],
    leagueStats: { played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0 },
    dynastyPoints: 0,
    maverickPoints: 0,
    trophies: 0,
    ovrTrophies: 0,
    consecutiveCleanSheets: 0,
    derbyWinsThisSeason: 0,
    maverickCountThisSeason: 0,
    cleanSheetsThisSeason: 0,
    totalFacilityUpgrades: 0,
    totalTradesCompleted: 0,
    totalTransfersIn: 0,
  };
}

export function createDefaultFrameworkVersions(
  actor = 'System Initialisation'
): Record<PositionFrameworkGroup, AssessmentFrameworkVersion[]> {
  const now = new Date().toISOString();
  const makeVer = (pos: PositionFrameworkGroup): AssessmentFrameworkVersion[] => [
    {
      versionId: `fw_${pos}_v1`,
      versionNumber: 1,
      positionGroup: pos,
      createdAt: now,
      createdBy: actor,
      weights: { ...POSITION_FRAMEWORKS[pos].defaultWeights },
    },
  ];
  return {
    GK: makeVer('GK'),
    DEF: makeVer('DEF'),
    MID: makeVer('MID'),
    WING: makeVer('WING'),
    STR: makeVer('STR'),
  };
}

export function createClubWorkspace(clubId: string, organisationId: string): StoredClubWorkspace {
  const academyPlatform = createInitialAcademyPlatform(clubId);
  const consents: Record<string, SafeguardingConsentRecord> = {};
  academyPlatform.players.forEach((p) => {
    if (p.age < 18) {
      consents[p.id] = {
        playerId: p.id,
        guardianName: p.guardianName || 'Registered Parent/Guardian',
        guardianRelation: 'Parent / Legal Guardian',
        guardianContact: p.emergencyContact,
        dataProcessingConsent: true,
        medicalConsent: true,
        mediaConsent: true,
        transferConsentRequired: true,
        consentRecordedAt: new Date().toISOString(),
        retentionUntil: '2029-12-31',
      };
    }
  });
  return {
    clubId,
    organisationId,
    academyPlatform,
    frameworkVersions: createDefaultFrameworkVersions(),
    customDrills: [],
    consents,
    medicalRecords: [],
  };
}

function buildInitialSeedDatabase(): PlatformDatabaseSchema {
  const org1Id = 'org_apex';
  const org2Id = 'org_crimson';
  const org3Id = 'org_rapid';

  const human1 = makeDefaultHumanClub({
    id: 'human_1',
    organisationId: org1Id,
    brotherSlot: 1,
    ownerName: 'Brother 1',
    name: 'Apex Rovers FC',
    shortCode: 'APR',
    primaryColor: CLUB_COLORS[0].primary,
    secondaryColor: CLUB_COLORS[0].secondary,
    crestId: 'shield',
    crestImageUrl: CREST_IMAGE_PRESETS.APEX_ROVERS,
    stadiumName: 'Apex Ground',
    formation: '4-3-3',
    startingBudget: 25,
  });

  const human2 = makeDefaultHumanClub({
    id: 'human_2',
    organisationId: org2Id,
    brotherSlot: 2,
    ownerName: 'Brother 2',
    name: 'Crimson Kings FC',
    shortCode: 'CRK',
    primaryColor: CLUB_COLORS[1].primary,
    secondaryColor: CLUB_COLORS[1].secondary,
    crestId: 'crown',
    crestImageUrl: CREST_IMAGE_PRESETS.CRIMSON_KINGS,
    stadiumName: 'Crimson Kings Park',
    formation: '4-4-2',
    startingBudget: 25,
  });

  const human3 = makeDefaultHumanClub({
    id: 'human_3',
    organisationId: org3Id,
    brotherSlot: 3,
    ownerName: 'Brother 3',
    name: 'Rapid FC',
    shortCode: 'RPD',
    primaryColor: CLUB_COLORS[3].primary,
    secondaryColor: '#111827',
    crestId: 'crown',
    crestImageUrl: CREST_IMAGE_PRESETS.RAPID_FC,
    stadiumName: 'Rapid Crown Arena',
    formation: '4-2-3-1',
    startingBudget: 25,
  });

  const aiClubs = createAiClubs(3, 63);
  const allClubs = [human1, human2, human3, ...aiClubs];
  const { fixtures, totalMatchweeks } = generateDoubleRoundRobinFixtures(allClubs);
  const initialSnap = buildRivalrySnapshot(allClubs, 1, 1, 'S1 Start');

  const now = new Date().toISOString();
  return {
    users: [],
    resetTokens: [],
    organisations: [
      { id: org1Id, name: 'Apex Rovers Organisation', slug: 'apex-rovers', subscriptionPlan: 'PRO', createdAt: now },
      { id: org2Id, name: 'Crimson Kings Organisation', slug: 'crimson-kings', subscriptionPlan: 'PRO', createdAt: now },
      { id: org3Id, name: 'Rapid FC Organisation', slug: 'rapid-fc', subscriptionPlan: 'PRO', createdAt: now },
    ],
    memberships: [],
    league: {
      leagueId: 'league_main',
      config: {
        leagueName: 'Brothers Premier League',
        seasonNumber: 1,
        totalClubs: 6,
        startingBudget: 25,
      },
      clubs: allClubs,
      fixtures,
      currentMatchweek: 1,
      totalMatchweeks,
      marketPool: generateTransferMarket(1),
      tradeOffers: [],
      maverickFeed: [],
      seasonHistory: [],
      rivalryHistory: initialSnap ? [initialSnap] : [],
      updatedAt: now,
    },
    clubWorkspaces: {
      [human1.id]: createClubWorkspace(human1.id, org1Id),
      [human2.id]: createClubWorkspace(human2.id, org2Id),
      [human3.id]: createClubWorkspace(human3.id, org3Id),
    },
    auditLogs: [],
    aiRequestLogs: [],
  };
}

export class PlatformStore {
  private dbPath: string;
  private data: PlatformDatabaseSchema;

  constructor(customPath?: string) {
    this.dbPath = customPath || path.resolve(process.cwd(), 'data', 'platform-db.json');
    this.data = this.loadOrSeed();
  }

  private loadOrSeed(): PlatformDatabaseSchema {
    try {
      if (fs.existsSync(this.dbPath)) {
        const raw = fs.readFileSync(this.dbPath, 'utf8');
        const parsed = JSON.parse(raw) as PlatformDatabaseSchema;
        if (parsed && parsed.league && Array.isArray(parsed.league.clubs)) {
          return parsed;
        }
      }
    } catch {
      // Fallback to fresh seed if file corrupted
    }
    const seeded = buildInitialSeedDatabase();
    this.persist(seeded);
    return seeded;
  }

  private persist(next: PlatformDatabaseSchema) {
    try {
      const dir = path.dirname(this.dbPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const tmpPath = `${this.dbPath}.${crypto.randomBytes(4).toString('hex')}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), 'utf8');
      fs.renameSync(tmpPath, this.dbPath);
    } catch (err) {
      console.warn('PlatformStore disk persistence skipped:', err instanceof Error ? err.message : err);
    }
  }

  public read(): PlatformDatabaseSchema {
    return this.data;
  }

  public mutate<T>(fn: (db: PlatformDatabaseSchema) => T): T {
    const result = fn(this.data);
    this.data.league.updatedAt = new Date().toISOString();
    this.persist(this.data);
    return result;
  }

  public toPublicUser(user: StoredUserRecord): PlatformUserPublic {
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      isPlatformAdmin: user.isPlatformAdmin,
    };
  }

  public getUserMemberships(userId: string): ClubMembershipRecord[] {
    return this.data.memberships.filter((m) => m.userId === userId);
  }

  public getMembershipForClub(userId: string, clubId: string): ClubMembershipRecord | undefined {
    return this.data.memberships.find((m) => m.userId === userId && m.clubId === clubId);
  }

  public getPublicLeaguePayload(viewerUserId: string | null): LiveLeaguePublicPayload {
    const memberClubIds = new Set(
      viewerUserId
        ? this.data.memberships.filter((m) => m.userId === viewerUserId).map((m) => m.clubId)
        : []
    );

    const publicClubs: PublicLeagueClubSummary[] = this.data.league.clubs.map((c) => ({
      id: c.id,
      isHuman: c.isHuman,
      brotherSlot: c.brotherSlot,
      ownerName: c.ownerName,
      name: c.name,
      shortCode: c.shortCode,
      primaryColor: c.primaryColor,
      secondaryColor: c.secondaryColor,
      crestId: c.crestId,
      crestImageUrl: c.crestImageUrl,
      stadiumName: c.stadiumName,
      leagueStats: { ...c.leagueStats },
      dynastyPoints: c.dynastyPoints,
      maverickPoints: c.maverickPoints,
      trophies: c.trophies,
      ovrTrophies: c.ovrTrophies ?? 0,
      // Strict privacy: expose public matchday squad list (name/pos/goals/assists) ONLY, NO OVR/attributes/wages/budget
      publicSquadSummary: c.squad.map((p) => ({
        id: p.id,
        name: p.name,
        position: p.position,
        goals: p.goals,
        assists: p.assists,
      })),
      hasAccess: memberClubIds.has(c.id),
    }));

    // Sanitize rivalry snapshots for clubs viewer doesn't own
    const sanitizedRivalry: RivalrySnapshot[] = this.data.league.rivalryHistory.map((snap) => {
      const b1 = this.data.league.clubs.find((c) => c.brotherSlot === 1);
      const b2 = this.data.league.clubs.find((c) => c.brotherSlot === 2);
      const b3 = this.data.league.clubs.find((c) => c.brotherSlot === 3);
      return {
        ...snap,
        b1Budget: b1 && memberClubIds.has(b1.id) ? snap.b1Budget : 0,
        b2Budget: b2 && memberClubIds.has(b2.id) ? snap.b2Budget : 0,
        b3Budget: b3 && memberClubIds.has(b3.id) ? snap.b3Budget : 0,
        b1Ovr: b1 && memberClubIds.has(b1.id) ? snap.b1Ovr : 0,
        b2Ovr: b2 && memberClubIds.has(b2.id) ? snap.b2Ovr : 0,
        b3Ovr: b3 && memberClubIds.has(b3.id) ? snap.b3Ovr : 0,
        b1Spent: b1 && memberClubIds.has(b1.id) ? snap.b1Spent : 0,
        b2Spent: b2 && memberClubIds.has(b2.id) ? snap.b2Spent : 0,
        b3Spent: b3 && memberClubIds.has(b3.id) ? snap.b3Spent : 0,
      };
    });

    return {
      leagueId: this.data.league.leagueId,
      config: this.data.league.config,
      currentMatchweek: this.data.league.currentMatchweek,
      totalMatchweeks: this.data.league.totalMatchweeks,
      clubs: publicClubs,
      fixtures: this.data.league.fixtures,
      maverickFeed: this.data.league.maverickFeed,
      seasonHistory: this.data.league.seasonHistory,
      rivalryHistory: sanitizedRivalry,
      tradeOffers: this.data.league.tradeOffers.filter(
        (t) => memberClubIds.has(t.fromClubId) || memberClubIds.has(t.toClubId)
      ),
      updatedAt: this.data.league.updatedAt,
    };
  }

  public recordAuditLog(params: {
    organisationId: string;
    clubId: string;
    userId: string;
    actorName: string;
    action: string;
  }) {
    const entry: StoredAuditLog = {
      id: nextId('aud'),
      organisationId: params.organisationId,
      clubId: params.clubId,
      userId: params.userId,
      actorName: params.actorName,
      action: params.action,
      timestamp: new Date().toISOString(),
    };
    this.data.auditLogs = [entry, ...this.data.auditLogs].slice(0, 500);
    return entry;
  }

  public getAllDrillsForClub(clubId: string): StructuredDrill[] {
    const ws = this.data.clubWorkspaces[clubId];
    return [...(ws?.customDrills ?? []), ...STRUCTURED_DRILL_LIBRARY];
  }

  public createServerAssessment(params: {
    clubId: string;
    playerId: string;
    criteriaScores: Record<string, number>;
    positionScores: Record<string, number>;
    notes: string;
    potentialProjection: number;
    evaluatorName: string;
    evidenceUrl?: string;
  }): { snapshot: AssessmentSnapshot; player: AcademyPlayerProfile } {
    const ws = this.data.clubWorkspaces[params.clubId];
    if (!ws) throw new Error('Club workspace not found');
    const player = ws.academyPlatform.players.find((p) => p.id === params.playerId);
    if (!player) throw new Error('Academy player not found in this club');

    const group = mapPositionDetailToFrameworkGroup(player.primaryPos);
    const versions = ws.frameworkVersions[group] ?? [];
    const activeVersion = versions[versions.length - 1];
    const activeWeights: PillarWeights = activeVersion
      ? { ...activeVersion.weights }
      : { ...ws.academyPlatform.weights };

    const calc = calculateTransparent100Score(params.criteriaScores, activeWeights);
    const band = getRatingBandLabel(calc.totalScore, ws.academyPlatform.ratingBands);

    const snapshot: AssessmentSnapshot = {
      id: nextId('ass'),
      dateLabel: `Cycle ${player.assessments.length + 1}`,
      evaluator: params.evaluatorName,
      frameworkVersion: activeVersion?.versionNumber ?? 1,
      weightsUsed: activeWeights,
      playerAgeAtAssessment: player.age,
      assessedPosition: player.primaryPos,
      ratingBand: band,
      approvalStatus: 'APPROVED',
      evidenceUrl: params.evidenceUrl,
      technicalAvg: calc.technicalAvg,
      tacticalAvg: calc.tacticalAvg,
      physicalAvg: calc.physicalAvg,
      psychologicalAvg: calc.psychologicalAvg,
      matchAvg: calc.matchAvg,
      habitsAvg: calc.habitsAvg,
      totalScore: calc.totalScore,
      potentialProjection: Math.max(40, Math.min(99, params.potentialProjection)),
      notes: params.notes.trim() || 'Recorded on training ground.',
      criteriaScores: { ...params.criteriaScores },
      positionScores: { ...params.positionScores },
    };

    const nextIdp = generateIdpFromCriteria(
      params.criteriaScores,
      player.primaryPos,
      player.ageGroup
    );

    const updatedPlayer: AcademyPlayerProfile = {
      ...player,
      assessments: [...player.assessments, snapshot],
      strengths: nextIdp.strengths,
      weaknesses: nextIdp.priorities,
      coachObservations: snapshot.notes,
    };

    ws.academyPlatform = {
      ...ws.academyPlatform,
      players: ws.academyPlatform.players.map((p) =>
        p.id === player.id ? updatedPlayer : p
      ),
    };

    return { snapshot, player: updatedPlayer };
  }

  public updateFrameworkWeightsVersion(params: {
    clubId: string;
    positionGroup: PositionFrameworkGroup;
    weights: PillarWeights;
    actorName: string;
  }): AssessmentFrameworkVersion {
    const ws = this.data.clubWorkspaces[params.clubId];
    if (!ws) throw new Error('Club workspace not found');

    const sum =
      params.weights.technical +
      params.weights.tactical +
      params.weights.physical +
      params.weights.psychological +
      params.weights.matchPerf +
      params.weights.habits;
    if (sum !== 100) {
      throw new Error(`Rubric weights must sum to 100 (received ${sum})`);
    }

    const currentList = ws.frameworkVersions[params.positionGroup] ?? [];
    const nextNum = (currentList[currentList.length - 1]?.versionNumber ?? 0) + 1;
    const newVersion: AssessmentFrameworkVersion = {
      versionId: `fw_${params.positionGroup}_v${nextNum}`,
      versionNumber: nextNum,
      positionGroup: params.positionGroup,
      createdAt: new Date().toISOString(),
      createdBy: params.actorName,
      weights: { ...params.weights },
    };

    ws.frameworkVersions[params.positionGroup] = [...currentList, newVersion];
    ws.academyPlatform = {
      ...ws.academyPlatform,
      weights: { ...params.weights },
    };
    return newVersion;
  }

  public resetFullLeague(params: {
    config: LeagueConfig;
    brotherDrafts: {
      slot: 1 | 2 | 3;
      ownerName: string;
      clubName: string;
      shortCode: string;
      stadiumName: string;
      primaryColor: string;
      secondaryColor: string;
      crestId: Club['crestId'];
      crestImageUrl?: string;
      formation: Club['formation'];
    }[];
  }): StoredLeagueState {
    const humanClubs: Club[] = params.brotherDrafts.map((d) => {
      const orgId =
        d.slot === 1 ? 'org_apex' : d.slot === 2 ? 'org_crimson' : 'org_rapid';
      const clubId = `human_${d.slot}`;
      return makeDefaultHumanClub({
        id: clubId,
        organisationId: orgId,
        brotherSlot: d.slot,
        ownerName: d.ownerName,
        name: d.clubName,
        shortCode: d.shortCode,
        primaryColor: d.primaryColor,
        secondaryColor: d.secondaryColor,
        crestId: d.crestId,
        crestImageUrl: d.crestImageUrl,
        stadiumName: d.stadiumName,
        formation: d.formation,
        startingBudget: params.config.startingBudget,
      });
    });

    const aiCount = Math.max(1, params.config.totalClubs - humanClubs.length);
    const aiClubs = createAiClubs(aiCount, 63);
    const allClubs = [...humanClubs, ...aiClubs];
    const { fixtures, totalMatchweeks } = generateDoubleRoundRobinFixtures(allClubs);
    const initialSnap = buildRivalrySnapshot(allClubs, 1, 1, 'S1 Start');

    humanClubs.forEach((hc) => {
      this.data.clubWorkspaces[hc.id] = createClubWorkspace(hc.id, hc.organisationId!);
    });

    this.data.league = {
      leagueId: 'league_main',
      config: { ...params.config, seasonNumber: 1 },
      clubs: allClubs,
      fixtures,
      currentMatchweek: 1,
      totalMatchweeks,
      marketPool: generateTransferMarket(1),
      tradeOffers: [],
      maverickFeed: [],
      seasonHistory: [],
      rivalryHistory: initialSnap ? [initialSnap] : [],
      updatedAt: new Date().toISOString(),
    };
    return this.data.league;
  }

  public registerAcademyPlayer(params: {
    clubId: string;
    name: string;
    age: number;
    primaryPos: PositionDetail;
    preferredFoot: 'Right' | 'Left' | 'Both';
    previousClubs: string;
    guardianName?: string;
    guardianContact?: string;
    dataProcessingConsent: boolean;
    medicalConsent?: boolean;
  }): AcademyPlayerProfile {
    const ws = this.data.clubWorkspaces[params.clubId];
    if (!ws) throw new Error('Club workspace not found');

    const org = this.data.organisations.find((o) => o.id === ws.organisationId);
    const plan = SUBSCRIPTION_PLANS[org?.subscriptionPlan ?? 'PRO'];
    if (ws.academyPlatform.players.length >= plan.maxPlayers) {
      throw new Error(
        `Subscription limit reached (${plan.maxPlayers} players max on ${plan.name}). Upgrade plan to register more players.`
      );
    }

    if (params.age < 18) {
      if (!params.guardianName?.trim() || !params.dataProcessingConsent) {
        throw new Error(
          'Safeguarding requirement: players under 18 require Guardian Name and explicit data processing consent.'
        );
      }
    }

    const ageGroup: AgeGroupId =
      params.age <= 10
        ? 'U8-U10'
        : params.age <= 13
          ? 'U11-U13'
          : params.age <= 16
            ? 'U14-U16'
            : params.age <= 18
              ? 'U17-U18'
              : 'U19-U23';

    const stage: AcademyPlayerProfile['stage'] =
      ageGroup === 'U8-U10'
        ? 'FOUNDATION'
        : ageGroup === 'U11-U13'
          ? 'DEVELOPMENT'
          : ageGroup === 'U14-U16'
            ? 'PERFORMANCE'
            : ageGroup === 'U17-U18'
              ? 'ELITE'
              : 'TRANSITION';

    const baseCriteria: Record<string, number> = {};
    (Object.keys(PILLAR_CRITERIA) as (keyof PillarWeights)[]).forEach((pil) => {
      PILLAR_CRITERIA[pil].criteria.forEach((c) => {
        baseCriteria[c] = 3;
      });
    });

    const posScores: Record<string, number> = {};
    POSITION_CRITERIA[params.primaryPos].criteria.forEach((c) => {
      posScores[c] = 3;
    });

    const calc = calculateTransparent100Score(baseCriteria, ws.academyPlatform.weights);
    const idp = generateIdpFromCriteria(baseCriteria, params.primaryPos, ageGroup);

    const newProfile: AcademyPlayerProfile = {
      id: nextId('aca'),
      playerCode: `AC-${String(ws.academyPlatform.players.length + 1).padStart(3, '0')}`,
      clubId: params.clubId,
      name: params.name.trim(),
      dob: `${new Date().getFullYear() - params.age}-06-15`,
      age: params.age,
      nationality: 'ENG',
      contactEmail: 'intake@academy.club',
      guardianName: params.age < 18 ? params.guardianName?.trim() : undefined,
      emergencyContact: params.guardianContact?.trim() || '+44 7700 900999',
      joinedDate: new Date().toISOString().slice(0, 10),
      previousClubs: params.previousClubs.trim() || 'Local Grassroots',
      ageGroup,
      stage,
      squadLabel: `${ageGroup} Squad`,
      jerseyNumber: 30 + ws.academyPlatform.players.length,
      primaryPos: params.primaryPos,
      preferredFoot: params.preferredFoot,
      heightCm: 148 + Math.max(0, params.age - 9) * 3,
      weightKg: 40 + Math.max(0, params.age - 9) * 3,
      intakeStatus: 'TRIAL_IN_PROGRESS',
      intakeWeek: 1,
      seniorPipelineStatus: 'ACADEMY',
      attendanceRate: 100,
      strengths: idp.strengths,
      weaknesses: idp.priorities,
      objectives: ['Complete 4-week intake baseline & scanning sessions'],
      ambition: 'Progress through academy development pathway',
      coachObservations: 'Stage 1 registration completed.',
      assessments: [
        {
          id: nextId('ass'),
          dateLabel: 'Intake Baseline',
          evaluator: 'Intake Panel',
          frameworkVersion: 1,
          weightsUsed: { ...ws.academyPlatform.weights },
          playerAgeAtAssessment: params.age,
          assessedPosition: params.primaryPos,
          ratingBand: getRatingBandLabel(calc.totalScore, ws.academyPlatform.ratingBands),
          approvalStatus: 'APPROVED',
          technicalAvg: calc.technicalAvg,
          tacticalAvg: calc.tacticalAvg,
          physicalAvg: calc.physicalAvg,
          psychologicalAvg: calc.psychologicalAvg,
          matchAvg: calc.matchAvg,
          habitsAvg: calc.habitsAvg,
          totalScore: calc.totalScore,
          potentialProjection: 75,
          notes: 'Initial baseline at academy intake.',
          criteriaScores: baseCriteria,
          positionScores: posScores,
        },
      ],
      wellness: {
        sprint10m: 1.95,
        agilitySec: 4.5,
        enduranceScore: 72,
        workloadLoad: 48,
        recoveryPct: 95,
        sleepHours: 8.5,
        maturationStage: params.age < 15 ? 'Circa-PHV Monitored' : 'Post-PHV',
        injuryStatus: 'FIT',
        medicalNoteRestricted: 'Cleared for full academy training.',
      },
      matchLogs: [],
      idp,
      isDemoData: false,
    };

    if (params.age < 18) {
      ws.consents[newProfile.id] = {
        playerId: newProfile.id,
        guardianName: params.guardianName!.trim(),
        guardianRelation: 'Parent / Guardian',
        guardianContact: params.guardianContact?.trim() || 'Recorded offline',
        dataProcessingConsent: params.dataProcessingConsent,
        medicalConsent: Boolean(params.medicalConsent),
        mediaConsent: false,
        transferConsentRequired: true,
        consentRecordedAt: new Date().toISOString(),
        retentionUntil: '2030-12-31',
      };
    }

    ws.academyPlatform = {
      ...ws.academyPlatform,
      players: [newProfile, ...ws.academyPlatform.players],
    };

    return newProfile;
  }

  public saveIdpUpdate(params: {
    clubId: string;
    playerId: string;
    periodType: '4_WEEKS' | '8_WEEKS' | '12_WEEKS' | 'CUSTOM';
    periodLabel?: string;
    coachComments: string;
    playerFeedback?: string;
    completionStatus?: 'ACTIVE' | 'COMPLETED';
    priorities: string[];
    objectivesStatus?: { title: string; category: string; targetMetric: string; achieved: boolean }[];
    approverName: string;
  }): AcademyPlayerProfile {
    const ws = this.data.clubWorkspaces[params.clubId];
    if (!ws) throw new Error('Club workspace not found');
    const player = ws.academyPlatform.players.find((p) => p.id === params.playerId);
    if (!player) throw new Error('Player not found');

    const latestScore = player.assessments[player.assessments.length - 1]?.totalScore ?? 60;
    const prevVersions = player.idp.previousVersions ?? [];
    const archivedVersion = {
      version: prevVersions.length + 1,
      savedAt: new Date().toISOString(),
      periodType: player.idp.periodType ?? '8_WEEKS',
      baselineScore: player.idp.baselineScore ?? latestScore,
      priorities: [...player.idp.priorities],
      coachComments: player.idp.coachComments ?? '',
    };

    const nextIdp = {
      ...player.idp,
      priorities: params.priorities.length ? params.priorities : player.idp.priorities,
      periodType: params.periodType,
      periodLabel: params.periodLabel || params.periodType.replace('_', ' '),
      baselineScore: player.idp.baselineScore ?? latestScore,
      coachComments: params.coachComments,
      playerFeedback: params.playerFeedback ?? player.idp.playerFeedback,
      completionStatus: params.completionStatus ?? 'ACTIVE',
      objectivesStatus: params.objectivesStatus ?? player.idp.objectivesStatus,
      previousVersions: [archivedVersion, ...prevVersions].slice(0, 12),
      approvedByCoach: params.approverName,
    };

    const updatedPlayer: AcademyPlayerProfile = {
      ...player,
      idp: nextIdp,
    };

    ws.academyPlatform = {
      ...ws.academyPlatform,
      players: ws.academyPlatform.players.map((p) =>
        p.id === player.id ? updatedPlayer : p
      ),
    };

    return updatedPlayer;
  }

  public addTrainingSession(clubId: string, session: TrainingSessionPlan): void {
    const ws = this.data.clubWorkspaces[clubId];
    if (!ws) throw new Error('Club workspace not found');
    ws.academyPlatform = {
      ...ws.academyPlatform,
      sessions: [session, ...ws.academyPlatform.sessions],
    };
  }

  public exportRedactedCsv(clubId: string, role: AcademyRole, includeSensitive: boolean): string {
    const ws = this.data.clubWorkspaces[clubId];
    if (!ws) throw new Error('Club workspace not found');
    const allowSensitive = role === 'OWNER' && includeSensitive;

    const header = [
      'Code',
      'Name',
      'Age',
      'AgeGroup',
      'Pos',
      'Score_100',
      'Potential',
      'AttendancePct',
      'Pipeline',
      'PII_Status',
      'DOB',
      'EmergencyContact',
    ];
    const rows = ws.academyPlatform.players.map((p) => {
      const snap = p.assessments[p.assessments.length - 1];
      const isMinor = p.age < 18;
      const redact = isMinor && !allowSensitive;
      return [
        p.playerCode,
        p.name,
        String(p.age),
        p.ageGroup,
        p.primaryPos,
        String(snap?.totalScore ?? 0),
        String(snap?.potentialProjection ?? 0),
        String(p.attendanceRate),
        p.seniorPipelineStatus,
        redact ? 'MINOR_PII_REDACTED' : 'AUTHORIZED',
        redact ? '[REDACTED]' : p.dob,
        redact ? '[REDACTED]' : p.emergencyContact,
      ];
    });
    return [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
  }
}
