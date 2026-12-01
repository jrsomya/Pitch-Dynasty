import type {
  AcademyAgeGroupConfig,
  AcademyCoach,
  AcademyPlatformState,
  AcademyPlayerProfile,
  AcademyStageId,
  AgeGroupId,
  AssessmentSnapshot,
  IDPDrill,
  IndividualDevelopmentPlan,
  PillarWeights,
  PositionDetail,
  RatingBand,
  ScoutProspect,
  TrainingSessionPlan,
} from '../types/game.ts';

export const DEFAULT_PILLAR_WEIGHTS: PillarWeights = {
  technical: 25,
  tactical: 25,
  physical: 15,
  psychological: 15,
  matchPerf: 15,
  habits: 5,
};

export const DEFAULT_RATING_BANDS: RatingBand[] = [
  { min: 0, max: 39, label: 'Foundation Required' },
  { min: 40, max: 54, label: 'Early Development' },
  { min: 55, max: 69, label: 'Developing' },
  { min: 70, max: 79, label: 'Competitive Academy Level' },
  { min: 80, max: 89, label: 'Advanced Academy Level' },
  { min: 90, max: 100, label: 'Exceptional Academy Performance' },
];

export const RATING_SCALE_GUIDE = [
  { score: 1, title: 'Beginner', detail: 'Requires substantial guidance and unopposed repetition.' },
  { score: 2, title: 'Developing', detail: 'Performs in basic situations but struggles under match pressure.' },
  { score: 3, title: 'Competent', detail: 'Consistently demonstrates age-appropriate European academy standard.' },
  { score: 4, title: 'Advanced', detail: 'Executes effectively under high pressure and complex tactical situations.' },
  { score: 5, title: 'Exceptional', detail: 'Consistently demonstrates elite execution and rapid adaptability.' },
];

export const PILLAR_CRITERIA: Record<
  keyof PillarWeights,
  {
    label: string;
    whyMatters: string;
    howToTest: string;
    criteria: string[];
  }
> = {
  technical: {
    label: 'Technical Ability',
    whyMatters: 'Clean ball mastery under pressure enables faster tactical execution at senior speed.',
    howToTest: 'First-touch box, weak-foot passing gates, slalom dribble & 1v1 finishing drills.',
    criteria: [
      'First touch',
      'Ball control',
      'Passing accuracy',
      'Passing range',
      'Weak-foot ability',
      'Dribbling',
      'Ball protection',
      'Finishing',
      'Shooting technique',
      'Receiving under pressure',
    ],
  },
  tactical: {
    label: 'Tactical Intelligence',
    whyMatters: 'Measures what the player does before, during, and after receiving—never just goals/assists.',
    howToTest: 'Directional rondos, scanning cues before reception, pressing traps & transition games.',
    criteria: [
      'Scanning',
      'Spatial awareness',
      'Positioning',
      'Decision-making',
      'Movement off the ball',
      'Defensive positioning',
      'Pressing',
      'Counter-pressing',
      'Transitions',
      'Tactical instructions',
    ],
  },
  physical: {
    label: 'Physical Performance',
    whyMatters: 'Evaluated relative to biological maturation so late-maturing players are never penalised.',
    howToTest: '5m/10m/20m sprints, T-agility run, repeated shuttle endurance, jump & mobility screens.',
    criteria: [
      'Acceleration',
      'Maximum speed',
      'Agility',
      'Change of direction',
      'Endurance',
      'Strength',
      'Explosive power',
      'Coordination',
      'Balance',
      'Mobility',
    ],
  },
  psychological: {
    label: 'Psychological & Learning',
    whyMatters: 'Coachability, focus, and resilience drive long-term trajectory (never a clinical diagnosis).',
    howToTest: 'Coach training observations, post-mistake reaction tracking, and player self-reflection.',
    criteria: [
      'Concentration',
      'Resilience',
      'Coachability',
      'Confidence',
      'Discipline',
      'Emotional regulation',
      'Motivation',
      'Learning speed',
      'Feedback receptivity',
      'Decisions under pressure',
    ],
  },
  matchPerf: {
    label: 'Match Performance',
    whyMatters: 'Contextualises match execution against playing time, tactical role, and opponent strength.',
    howToTest: 'Match video clips, positional heat reviews, and training-to-match transfer comparison.',
    criteria: [
      'Match involvement',
      'Match decisions',
      'Attacking contribution',
      'Defensive contribution',
      'Work rate',
      'Consistency',
      'Tactical discipline',
      'Role execution',
      'Adaptability',
      'Composure under pressure',
    ],
  },
  habits: {
    label: 'Professional Habits & Teamwork',
    whyMatters: 'Daily preparation, punctuality, and team communication sustain elite environments.',
    howToTest: 'Attendance logs, pre-session readiness check-ins, and teammate communication notes.',
    criteria: [
      'Attendance',
      'Punctuality',
      'Preparation',
      'Communication',
      'Teamwork',
    ],
  },
};

export const POSITION_CRITERIA: Record<PositionDetail, { label: string; criteria: string[] }> = {
  GK: {
    label: 'Goalkeeper (Dedicated GK Model)',
    criteria: [
      'Shot stopping',
      'Handling',
      'Reflexes',
      'Positioning',
      '1v1 situations',
      'Cross management',
      'Distribution',
      'Footwork',
      'Communication',
      'Sweeper-keeper decisions',
    ],
  },
  CB: {
    label: 'Centre-Back',
    criteria: [
      'Defensive positioning',
      'Tackling',
      'Interceptions',
      'Aerial ability',
      'Anticipation',
      'Recovery speed',
      'Defensive organisation',
      'Passing under pressure',
    ],
  },
  FB: {
    label: 'Full-Back / Wing-Back',
    criteria: [
      'Defensive 1v1',
      'Recovery runs',
      'Overlapping runs',
      'Underlapping runs',
      'Crossing',
      'Pressing',
      'Positioning',
      'Transition speed',
    ],
  },
  CDM: {
    label: 'Defensive Midfielder',
    criteria: [
      'Screening',
      'Interceptions',
      'Ball recovery',
      'Press resistance',
      'Distribution',
      'Tactical positioning',
      'Transition management',
    ],
  },
  CM: {
    label: 'Central Midfielder',
    criteria: [
      'Scanning',
      'Ball retention',
      'Progressive passing',
      'Press resistance',
      'Spatial awareness',
      'Tempo control',
      'Switching play',
      'Decision-making',
    ],
  },
  CAM: {
    label: 'Attacking Midfielder',
    criteria: [
      'Creativity',
      'Through balls',
      'Final-third passing',
      'Receiving between lines',
      'Chance creation',
      'Shooting',
      'Movement',
    ],
  },
  WINGER: {
    label: 'Winger',
    criteria: [
      'Acceleration',
      'Dribbling',
      '1v1 attacking',
      'Crossing',
      'Finishing',
      'Off-the-ball movement',
      'Defensive tracking',
    ],
  },
  STRIKER: {
    label: 'Striker',
    criteria: [
      'Finishing',
      'Movement inside the box',
      'Hold-up play',
      'Link-up play',
      'Aerial ability',
      'Pressing',
      'First touch',
      'Positioning',
    ],
  },
};

export function calculateTransparent100Score(
  criteriaScores: Record<string, number>,
  weights: PillarWeights
): {
  technicalPts: number;
  tacticalPts: number;
  physicalPts: number;
  psychologicalPts: number;
  matchPts: number;
  habitsPts: number;
  technicalAvg: number;
  tacticalAvg: number;
  physicalAvg: number;
  psychologicalAvg: number;
  matchAvg: number;
  habitsAvg: number;
  totalScore: number;
} {
  const avgFor = (pillar: keyof PillarWeights): number => {
    const keys = PILLAR_CRITERIA[pillar].criteria;
    const sum = keys.reduce((acc, k) => acc + (criteriaScores[k] ?? 3), 0);
    return Number((sum / keys.length).toFixed(2));
  };

  const technicalAvg = avgFor('technical');
  const tacticalAvg = avgFor('tactical');
  const physicalAvg = avgFor('physical');
  const psychologicalAvg = avgFor('psychological');
  const matchAvg = avgFor('matchPerf');
  const habitsAvg = avgFor('habits');

  const weightTotal =
    weights.technical +
    weights.tactical +
    weights.physical +
    weights.psychological +
    weights.matchPerf +
    weights.habits || 100;

  const scale = 100 / weightTotal;

  const technicalPts = Number(((technicalAvg / 5) * weights.technical * scale).toFixed(1));
  const tacticalPts = Number(((tacticalAvg / 5) * weights.tactical * scale).toFixed(1));
  const physicalPts = Number(((physicalAvg / 5) * weights.physical * scale).toFixed(1));
  const psychologicalPts = Number(((psychologicalAvg / 5) * weights.psychological * scale).toFixed(1));
  const matchPts = Number(((matchAvg / 5) * weights.matchPerf * scale).toFixed(1));
  const habitsPts = Number(((habitsAvg / 5) * weights.habits * scale).toFixed(1));

  const totalScore = Number(
    (technicalPts + tacticalPts + physicalPts + psychologicalPts + matchPts + habitsPts).toFixed(1)
  );

  return {
    technicalPts,
    tacticalPts,
    physicalPts,
    psychologicalPts,
    matchPts,
    habitsPts,
    technicalAvg,
    tacticalAvg,
    physicalAvg,
    psychologicalAvg,
    matchAvg,
    habitsAvg,
    totalScore,
  };
}

export function getRatingBandLabel(score: number, bands: RatingBand[]): string {
  const match = bands.find((b) => score >= b.min && score <= b.max);
  return match ? match.label : 'Developing';
}

export const AGE_GROUP_CURRICULUM: AcademyAgeGroupConfig[] = [
  {
    id: 'U8-U10',
    label: 'U8–U10 Foundation Squad',
    stageLabel: 'Foundation Stage',
    headCoach: 'Coach Mateo Alvarez (UEFA B)',
    assistantCoach: 'Coach Owen Gallagher',
    gkCoach: 'Coach Lukas Weber',
    fitnessSupport: 'Movement & Balance Lead',
    priorities: [
      'Enjoyment of football & confidence on the ball',
      'Ball mastery, dribbling, passing, receiving, shooting',
      'Basic coordination & small-sided games (4v4 / 5v5)',
    ],
    trainingDays: 'Tue / Thu · 17:00 · Pitch 4',
    nextFixture: 'Sat 09:30 vs Northbridge U10 Festival',
  },
  {
    id: 'U11-U13',
    label: 'U11–U13 Development Squad',
    stageLabel: 'Development Stage',
    headCoach: 'Coach Claire Moreau (UEFA A)',
    assistantCoach: 'Coach Tariq Haddad',
    gkCoach: 'Coach Lukas Weber',
    fitnessSupport: 'Agility & Coordination Specialist',
    priorities: [
      'First touch & passing combinations',
      'Weak-foot development & 1v1 situations',
      'Basic tactical awareness & spatial understanding (7v7 / 9v9)',
    ],
    trainingDays: 'Mon / Wed / Fri · 17:15 · Pitch 3',
    nextFixture: 'Sat 11:00 vs Solaris U13 Academy',
  },
  {
    id: 'U14-U16',
    label: 'U14–U16 Performance Squad',
    stageLabel: 'Performance Stage',
    headCoach: 'Coach Henrik Solberg (UEFA Pro)',
    assistantCoach: 'Coach Dani Navarro',
    gkCoach: 'Coach Marco Bianchi',
    fitnessSupport: 'Dr. Kenji Sato (Maturation & Load)',
    priorities: [
      'Position-specific skills & advanced technical execution',
      'Pressing systems, transitions & tactical decision-making',
      'Growth-aware speed, coordination & match video analysis',
    ],
    trainingDays: 'Mon / Tue / Thu / Fri · 16:30 · Pitch 2',
    nextFixture: 'Sun 10:30 vs Vanguard U16 Youth Cup',
  },
  {
    id: 'U17-U18',
    label: 'U17–U18 Elite Development',
    stageLabel: 'Elite Development Stage',
    headCoach: 'Coach Elena Rossi (UEFA Pro)',
    assistantCoach: 'Coach Samir Patel',
    gkCoach: 'Coach Marco Bianchi',
    fitnessSupport: 'Dr. Nadia Vance (Sports Science)',
    priorities: [
      'Advanced tactical intelligence & position excellence',
      'Video analysis, competitive mentality & match intelligence',
      'Professional training habits & senior football preparation',
    ],
    trainingDays: 'Daily Morning / Afternoon · Elite Pitch 1',
    nextFixture: 'Sat 14:00 vs Ironclad U18 Premier',
  },
  {
    id: 'U19-U23',
    label: 'U19–U23 Transition Squad',
    stageLabel: 'Transition Stage',
    headCoach: 'Coach Peppe Valenti (UEFA Pro)',
    assistantCoach: 'Coach Carlos Mendoza',
    gkCoach: 'Coach Marco Bianchi',
    fitnessSupport: 'Dr. Nadia Vance (S&C & Recovery)',
    priorities: [
      'Senior-level tactical demands & match consistency',
      'Professional nutrition, sleep & recovery education',
      'Senior-team training integration & career readiness',
    ],
    trainingDays: 'Daily · 10:00 · Stadium Training Pitch',
    nextFixture: 'Mon 19:00 vs Valiant Reserves',
  },
  {
    id: 'RESERVE',
    label: 'Reserve & Development Pool',
    stageLabel: 'Senior Football Pathway',
    headCoach: 'Coach Carlos Mendoza',
    assistantCoach: 'Coach Gareth Bellamy Jr.',
    gkCoach: 'Coach Marco Bianchi',
    fitnessSupport: 'Dr. Hannah Brooks',
    priorities: [
      'Match minutes bridge for U18–U23 prospects',
      'Tactical rehearsal of First-Team formations',
      'Injury return-to-play & trialist assessment',
    ],
    trainingDays: 'Daily · 10:30 · Main Complex',
    nextFixture: 'Wed 15:00 Internal Trial Match',
  },
  {
    id: 'SENIOR_POOL',
    label: 'Senior First-Team Pipeline & Trialists',
    stageLabel: 'Senior Football',
    headCoach: 'First-Team Coaching Staff',
    assistantCoach: 'Academy Transition Liaison',
    gkCoach: 'Senior GK Unit',
    fitnessSupport: 'First-Team Performance Lab',
    priorities: [
      'Technical Director promotion sign-off & tactical integration',
      'High-intensity competitive readiness',
    ],
    trainingDays: 'First-Team Schedule',
    nextFixture: 'League Matchday Integration',
  },
];

function buildCriteriaMap(base: number, overrides: Record<string, number> = {}): Record<string, number> {
  const map: Record<string, number> = {};
  (Object.keys(PILLAR_CRITERIA) as (keyof PillarWeights)[]).forEach((pillar) => {
    PILLAR_CRITERIA[pillar].criteria.forEach((c, idx) => {
      const jitter = ((idx % 3) - 1) * 0.25;
      const val = Math.max(1, Math.min(5, Number((base + jitter).toFixed(1))));
      map[c] = overrides[c] ?? val;
    });
  });
  return map;
}

function buildPositionMap(pos: PositionDetail, base: number): Record<string, number> {
  const map: Record<string, number> = {};
  POSITION_CRITERIA[pos].criteria.forEach((c, idx) => {
    map[c] = Math.max(1, Math.min(5, Number((base + ((idx % 2 === 0 ? 0.3 : -0.2))).toFixed(1))));
  });
  return map;
}

export function generateIdpFromCriteria(
  criteriaScores: Record<string, number>,
  pos: PositionDetail,
  ageGroup: AgeGroupId
): IndividualDevelopmentPlan {
  const entries = Object.entries(criteriaScores).sort((a, b) => b[1] - a[1]);
  const strengths = entries.slice(0, 3).map(([k, v]) => `${k} (${v.toFixed(1)}/5)`);
  const weakest = entries.slice(-3).reverse();
  const priorities = weakest.map(([k, v]) => `${k} (${v.toFixed(1)}/5)`);

  const drillTemplates: Record<string, Omit<IDPDrill, 'skill' | 'targetDate'>> = {
    'Weak-foot ability': {
      why: 'Improves press resistance when closed down onto the non-dominant side.',
      drillName: 'Wall Passing & Weak-Foot Target Gates',
      equipment: 'Balls, 6 flat cones, rebound board',
      repsOrDuration: '3 sets × 12 mins · 40 weak-foot passes/set',
      coachingCues: 'Open hip angle early; firm ankle lock on non-dominant strike; check shoulder prior to touch.',
      difficulty: 'Intermediate',
      regression: 'Static 6m two-touch wall pass without passive defender.',
      progression: '4v4 small-sided game with mandatory weak-foot pass to score.',
      successMetric: 'Increase weak-foot passing accuracy from 52% to 75% over 4 weeks.',
    },
    Scanning: {
      why: 'Increases speed of play before ball arrival in tight central pockets.',
      drillName: 'Shoulder-Check Directional Rondo (4v4+3)',
      equipment: 'Bibs, 8 cones, 2 mini-goals',
      repsOrDuration: '4 × 5-min blocks (90s recovery)',
      coachingCues: 'Two shoulder checks as the ball travels; call colour cue flashed by assistant coach.',
      difficulty: 'Intermediate',
      regression: '3v1+1 with colour card call before receiving.',
      progression: '2-touch limit inside central zone with transition counter.',
      successMetric: 'Average 1.8+ pre-reception scans per possession in match video.',
    },
    Finishing: {
      why: 'Converts half-chances cleanly when fatigued late in competitive fixtures.',
      drillName: 'First-Time Box Triggers & Composed Finishing',
      equipment: '10 balls, mannequins, full-size goal + GK',
      repsOrDuration: '3 sets × 8 repetitions per side',
      coachingCues: 'Adjust stride before strike; aim across keeper movement; follow rebound.',
      difficulty: 'Advanced',
      regression: 'Unopposed 2-touch finish from penalty spot.',
      progression: 'Add recovering CB sprint pressure from 3m behind.',
      successMetric: 'Target 65%+ on-target conversion across 24 test strikes.',
    },
  };

  const drills: IDPDrill[] = weakest.map(([skill]) => {
    const matched = drillTemplates[skill];
    if (matched) {
      return {
        skill,
        ...matched,
        targetDate: '4-Week Review',
      };
    }
    return {
      skill,
      why: `Targeted ${ageGroup} ${pos} priority to bring ${skill.toLowerCase()} in line with academy benchmarks.`,
      drillName: `${pos} Applied ${skill} Circuit`,
      equipment: 'Cones, bibs, 6 footballs, poles',
      repsOrDuration: '3 × 10 mins (2x weekly)',
      coachingCues: `Maintain body balance, scan early, and execute ${skill.toLowerCase()} under realistic game tempo.`,
      difficulty: ageGroup === 'U8-U10' || ageGroup === 'U11-U13' ? 'Foundation' : 'Intermediate',
      regression: 'Unopposed repetition focusing purely on body shape and technique.',
      progression: 'Add active defender and directional transition goal.',
      successMetric: `Raise ${skill} score by +0.5 band points at next 4-week reassessment.`,
      targetDate: '6-Week Review',
    };
  });

  return {
    strengths,
    priorities,
    drills,
    frequencyPerWeek: ageGroup === 'U8-U10' ? 2 : 3,
    nextReassessment: 'In 4 Weeks',
    approvedByCoach: 'Approved by Academy Technical Staff',
  };
}

function makeDemoPlayer(params: {
  id: string;
  code: string;
  clubId: string;
  name: string;
  age: number;
  dob: string;
  nat: string;
  ageGroup: AgeGroupId;
  stage: AcademyStageId;
  primaryPos: PositionDetail;
  secondaryPos?: PositionDetail;
  foot: 'Right' | 'Left' | 'Both';
  jersey: number;
  prevScoreBase: number;
  currScoreBase: number;
  potential: number;
  overrides?: Record<string, number>;
  obs: string;
  pipeline: AcademyPlayerProfile['seniorPipelineStatus'];
  intakeStatus?: AcademyPlayerProfile['intakeStatus'];
  intakeWeek?: 1 | 2 | 3 | 4 | 5 | 6;
  injury?: 'FIT' | 'MODIFIED_LOAD' | 'REHAB';
}): AcademyPlayerProfile {
  const prevCriteria = buildCriteriaMap(params.prevScoreBase, params.overrides);
  const currCriteria = buildCriteriaMap(params.currScoreBase, params.overrides);
  const prevCalc = calculateTransparent100Score(prevCriteria, DEFAULT_PILLAR_WEIGHTS);
  const currCalc = calculateTransparent100Score(currCriteria, DEFAULT_PILLAR_WEIGHTS);

  const prevSnap: AssessmentSnapshot = {
    id: `${params.id}_a1`,
    dateLabel: '3 Months Ago',
    evaluator: 'Coach Henrik Solberg',
    technicalAvg: prevCalc.technicalAvg,
    tacticalAvg: prevCalc.tacticalAvg,
    physicalAvg: prevCalc.physicalAvg,
    psychologicalAvg: prevCalc.psychologicalAvg,
    matchAvg: prevCalc.matchAvg,
    habitsAvg: prevCalc.habitsAvg,
    totalScore: prevCalc.totalScore,
    potentialProjection: Math.max(currCalc.totalScore + 4, params.potential - 2),
    notes: 'Baseline assessment completed with clear technical targets.',
    criteriaScores: prevCriteria,
    positionScores: buildPositionMap(params.primaryPos, params.prevScoreBase),
  };

  const currSnap: AssessmentSnapshot = {
    id: `${params.id}_a2`,
    dateLabel: 'Current Cycle',
    evaluator: 'Coach Elena Rossi',
    technicalAvg: currCalc.technicalAvg,
    tacticalAvg: currCalc.tacticalAvg,
    physicalAvg: currCalc.physicalAvg,
    psychologicalAvg: currCalc.psychologicalAvg,
    matchAvg: currCalc.matchAvg,
    habitsAvg: currCalc.habitsAvg,
    totalScore: currCalc.totalScore,
    potentialProjection: params.potential,
    notes: params.obs,
    criteriaScores: currCriteria,
    positionScores: buildPositionMap(params.primaryPos, params.currScoreBase),
  };

  const idp = generateIdpFromCriteria(currCriteria, params.primaryPos, params.ageGroup);

  return {
    id: params.id,
    playerCode: params.code,
    clubId: params.clubId,
    name: params.name,
    dob: params.dob,
    age: params.age,
    nationality: params.nat,
    contactEmail: `${params.name.toLowerCase().replace(/\s+/g, '.')}@academy-demo.org`,
    ...(params.age < 18 ? { guardianName: `Parent/Guardian of ${params.name.split(' ')[0]}` } : {}),
    emergencyContact: '+44 7700 900123 (Demo)',
    joinedDate: '2024-09-01',
    previousClubs: params.age <= 12 ? 'Local Grassroots' : 'Regional Youth XI',
    ageGroup: params.ageGroup,
    stage: params.stage,
    squadLabel: `${params.ageGroup} Squad`,
    jerseyNumber: params.jersey,
    primaryPos: params.primaryPos,
    ...(params.secondaryPos ? { secondaryPos: params.secondaryPos } : {}),
    preferredFoot: params.foot,
    heightCm: 145 + Math.min(40, (params.age - 9) * 3),
    weightKg: 38 + Math.min(42, (params.age - 9) * 3),
    intakeStatus: params.intakeStatus ?? 'PROGRAMME_ASSIGNED',
    intakeWeek: params.intakeWeek ?? 6,
    seniorPipelineStatus: params.pipeline,
    attendanceRate: Math.min(99, 88 + (params.jersey % 11)),
    strengths: idp.strengths,
    weaknesses: idp.priorities,
    objectives: [
      `Elevate ${params.primaryPos} positional decision-making under press`,
      `Complete ${idp.frequencyPerWeek}x weekly targeted IDP drills`,
    ],
    ambition: 'Progress into Crimson Kings FC Senior First-Team squad.',
    coachObservations: params.obs,
    assessments: [prevSnap, currSnap],
    wellness: {
      sprint10m: Number((2.05 - Math.min(0.35, (params.age - 10) * 0.025)).toFixed(2)),
      agilitySec: Number((4.55 - Math.min(0.45, (params.currScoreBase - 2.5) * 0.15)).toFixed(2)),
      enduranceScore: Math.round(62 + params.currScoreBase * 7),
      workloadLoad: params.injury === 'MODIFIED_LOAD' ? 58 : 78,
      recoveryPct: params.injury === 'MODIFIED_LOAD' ? 72 : 91,
      sleepHours: 8.3,
      maturationStage: params.age < 13 ? 'Pre-PHV' : params.age < 16 ? 'Circa-PHV' : 'Post-PHV',
      injuryStatus: params.injury ?? 'FIT',
      medicalNoteRestricted:
        params.injury === 'MODIFIED_LOAD'
          ? 'Restricted Medical Log: Minor hamstring tightness; S&C modified sprint volume cleared by club physio.'
          : 'Restricted Medical Log: Cleared for full age-appropriate training load.',
    },
    matchLogs: [
      {
        id: `${params.id}_m1`,
        date: 'Last Matchday',
        opponent: 'Solaris Academy XI',
        competition: `${params.ageGroup} League`,
        minutes: 72,
        startPos: params.primaryPos,
        goals: params.primaryPos === 'STRIKER' || params.primaryPos === 'WINGER' ? 1 : 0,
        assists: params.primaryPos === 'CAM' || params.primaryPos === 'CM' ? 1 : 0,
        shots: params.primaryPos === 'GK' ? 0 : 2,
        passAcc: Math.round(72 + params.currScoreBase * 4),
        chancesCreated: params.primaryPos === 'CAM' ? 3 : 1,
        tackles: params.primaryPos === 'CB' || params.primaryPos === 'CDM' ? 5 : 2,
        interceptions: 3,
        duelsWon: 6,
        videoUrl: 'https://video-archive.example/demo-match-clip',
        timestampNotes: '14:22 — Great pre-reception scan; 58:10 — Late press trigger.',
        coachNote: 'Positive tactical discipline; continue scanning before receiving on half-turn.',
      },
    ],
    idp,
    isDemoData: true,
  };
}

export function createInitialAcademyPlatform(clubId: string): AcademyPlatformState {
  // 18 Demo Players: 3 GKs, 5 DEFs, 5 MIDs, 5 ATTs across multiple age groups
  const players: AcademyPlayerProfile[] = [
    // 3 Goalkeepers
    makeDemoPlayer({
      id: 'aca_gk_1', code: 'CK-001', clubId, name: 'Lukas Lindstrom', age: 18, dob: '2008-03-14',
      nat: 'SWE', ageGroup: 'U17-U18', stage: 'ELITE', primaryPos: 'GK', foot: 'Right', jersey: 1,
      prevScoreBase: 3.5, currScoreBase: 4.1, potential: 88,
      overrides: { Distribution: 4.3, 'Weak-foot ability': 2.6 },
      obs: 'Commanding aerial presence; actively training left-foot distribution under press.',
      pipeline: 'SENIOR_TRAINING',
    }),
    makeDemoPlayer({
      id: 'aca_gk_2', code: 'CK-002', clubId, name: 'Mateo Navarro', age: 15, dob: '2011-07-22',
      nat: 'ESP', ageGroup: 'U14-U16', stage: 'PERFORMANCE', primaryPos: 'GK', foot: 'Left', jersey: 13,
      prevScoreBase: 3.1, currScoreBase: 3.6, potential: 83,
      overrides: { 'First touch': 4.0, Strength: 2.5 },
      obs: 'Brave sweeper-keeper; growth spurt ongoing so physical load carefully managed.',
      pipeline: 'ACADEMY',
    }),
    makeDemoPlayer({
      id: 'aca_gk_3', code: 'CK-003', clubId, name: 'Noah Okafor', age: 12, dob: '2014-01-09',
      nat: 'ENG', ageGroup: 'U11-U13', stage: 'DEVELOPMENT', primaryPos: 'GK', foot: 'Right', jersey: 22,
      prevScoreBase: 2.8, currScoreBase: 3.3, potential: 80,
      obs: 'Sharp reflexes and enthusiastic communicator in 9v9 build-up.',
      pipeline: 'ACADEMY',
    }),

    // 5 Defenders (CB & FB)
    makeDemoPlayer({
      id: 'aca_def_1', code: 'CK-004', clubId, name: 'Soren Berg', age: 19, dob: '2007-05-19',
      nat: 'NOR', ageGroup: 'U19-U23', stage: 'TRANSITION', primaryPos: 'CB', secondaryPos: 'CDM', foot: 'Right', jersey: 4,
      prevScoreBase: 3.8, currScoreBase: 4.2, potential: 89,
      overrides: { 'Defensive positioning': 4.6, Scanning: 4.1, Acceleration: 3.1 },
      obs: 'Vocal defensive organiser ready for senior reserve minutes and technical director review.',
      pipeline: 'TOP_PROSPECT',
    }),
    makeDemoPlayer({
      id: 'aca_def_2', code: 'CK-005', clubId, name: 'Tariq Haddad', age: 17, dob: '2009-10-02',
      nat: 'MAR', ageGroup: 'U17-U18', stage: 'ELITE', primaryPos: 'FB', secondaryPos: 'WINGER', foot: 'Left', jersey: 3,
      prevScoreBase: 3.4, currScoreBase: 3.9, potential: 85,
      overrides: { Acceleration: 4.5, 'Weak-foot ability': 2.5 },
      obs: 'Relentless overlapping full-back; improving timing of recovery runs inside.',
      pipeline: 'RESERVE_SQUAD',
    }),
    makeDemoPlayer({
      id: 'aca_def_3', code: 'CK-006', clubId, name: 'Callum Gallagher', age: 15, dob: '2011-02-11',
      nat: 'SCO', ageGroup: 'U14-U16', stage: 'PERFORMANCE', primaryPos: 'CB', foot: 'Right', jersey: 5,
      prevScoreBase: 3.0, currScoreBase: 3.5, potential: 82,
      obs: 'Composed stepping out from back three; late-maturing physically, strong anticipation.',
      pipeline: 'ACADEMY',
    }),
    makeDemoPlayer({
      id: 'aca_def_4', code: 'CK-007', clubId, name: 'Rory Mercer', age: 13, dob: '2013-08-27',
      nat: 'IRL', ageGroup: 'U11-U13', stage: 'DEVELOPMENT', primaryPos: 'FB', secondaryPos: 'CB', foot: 'Right', jersey: 2,
      prevScoreBase: 2.9, currScoreBase: 3.4, potential: 79,
      obs: 'Very coachable 1v1 defender; developing underlapping support angles.',
      pipeline: 'ACADEMY',
      intakeStatus: 'ADMISSION_RECOMMENDED',
      intakeWeek: 4,
    }),
    makeDemoPlayer({
      id: 'aca_def_5', code: 'CK-008', clubId, name: 'Hugo Dubois', age: 20, dob: '2006-06-15',
      nat: 'FRA', ageGroup: 'RESERVE', stage: 'SENIOR', primaryPos: 'CB', foot: 'Left', jersey: 15,
      prevScoreBase: 3.7, currScoreBase: 4.0, potential: 84,
      obs: 'Consistent left-footed CB in Reserve Squad; returning from minor hamstring tightness.',
      pipeline: 'TRIAL_INVITED',
      injury: 'MODIFIED_LOAD',
    }),

    // 5 Midfielders (CDM, CM, CAM)
    makeDemoPlayer({
      id: 'aca_mid_1', code: 'CK-009', clubId, name: 'Thiago Silva-Mendes', age: 18, dob: '2008-09-04',
      nat: 'POR', ageGroup: 'U17-U18', stage: 'ELITE', primaryPos: 'CM', secondaryPos: 'CAM', foot: 'Right', jersey: 8,
      prevScoreBase: 3.7, currScoreBase: 4.3, potential: 91,
      overrides: { Scanning: 4.6, 'First touch': 4.7, 'Passing range': 4.4, Strength: 3.0 },
      obs: 'Elite spatial awareness and tempo control; top academy candidate for Senior First Team.',
      pipeline: 'TOP_PROSPECT',
    }),
    makeDemoPlayer({
      id: 'aca_mid_2', code: 'CK-010', clubId, name: 'Koji Nakamura', age: 16, dob: '2010-04-18',
      nat: 'JPN', ageGroup: 'U14-U16', stage: 'PERFORMANCE', primaryPos: 'CAM', secondaryPos: 'WINGER', foot: 'Both', jersey: 10,
      prevScoreBase: 3.4, currScoreBase: 4.0, potential: 88,
      overrides: { 'Weak-foot ability': 4.6, Dribbling: 4.4, 'Defensive positioning': 2.7 },
      obs: 'Two-footed technician receiving cleanly between lines; working on counter-press triggers.',
      pipeline: 'ACADEMY',
    }),
    makeDemoPlayer({
      id: 'aca_mid_3', code: 'CK-011', clubId, name: 'Ibrahim Diallo', age: 19, dob: '2007-11-30',
      nat: 'SEN', ageGroup: 'U19-U23', stage: 'TRANSITION', primaryPos: 'CDM', secondaryPos: 'CM', foot: 'Right', jersey: 6,
      prevScoreBase: 3.6, currScoreBase: 4.1, potential: 86,
      overrides: { Pressing: 4.5, 'Ball control': 3.8, Finishing: 2.3 },
      obs: 'High-IQ single pivot screening counter-attacks effectively in U23 fixtures.',
      pipeline: 'SENIOR_TRAINING',
    }),
    makeDemoPlayer({
      id: 'aca_mid_4', code: 'CK-012', clubId, name: 'Finn Keller', age: 12, dob: '2014-05-06',
      nat: 'GER', ageGroup: 'U11-U13', stage: 'DEVELOPMENT', primaryPos: 'CM', foot: 'Left', jersey: 14,
      prevScoreBase: 2.9, currScoreBase: 3.5, potential: 84,
      overrides: { Scanning: 2.6, 'Passing accuracy': 4.0 },
      obs: 'Clean left foot; primary IDP target is pre-reception shoulder checking.',
      pipeline: 'ACADEMY',
    }),
    makeDemoPlayer({
      id: 'aca_mid_5', code: 'CK-013', clubId, name: 'Leo Arias', age: 9, dob: '2017-02-20',
      nat: 'ARG', ageGroup: 'U8-U10', stage: 'FOUNDATION', primaryPos: 'CAM', foot: 'Left', jersey: 18,
      prevScoreBase: 2.6, currScoreBase: 3.2, potential: 85,
      obs: 'Joyful, fearless ball mastery in 4v4 games; encouraged to keep expressing creativity.',
      pipeline: 'ACADEMY',
      intakeStatus: 'TRIAL_IN_PROGRESS',
      intakeWeek: 2,
    }),

    // 5 Attackers (WINGER & STRIKER)
    makeDemoPlayer({
      id: 'aca_att_1', code: 'CK-014', clubId, name: 'Rafael Santos', age: 18, dob: '2008-01-25',
      nat: 'BRA', ageGroup: 'U17-U18', stage: 'ELITE', primaryPos: 'WINGER', secondaryPos: 'STRIKER', foot: 'Right', jersey: 7,
      prevScoreBase: 3.6, currScoreBase: 4.2, potential: 90,
      overrides: { Dribbling: 4.7, Acceleration: 4.6, 'Defensive contribution': 2.8 },
      obs: 'Explosive 1v1 dribbler; tracking back into mid-block is improving steadily.',
      pipeline: 'SENIOR_TRAINING',
    }),
    makeDemoPlayer({
      id: 'aca_att_2', code: 'CK-015', clubId, name: 'Julian Vance', age: 20, dob: '2006-08-12',
      nat: 'ENG', ageGroup: 'U19-U23', stage: 'TRANSITION', primaryPos: 'STRIKER', foot: 'Right', jersey: 9,
      prevScoreBase: 3.8, currScoreBase: 4.2, potential: 87,
      overrides: { Finishing: 4.5, 'Movement off the ball': 4.4, 'Weak-foot ability': 2.8 },
      obs: 'Sharp penalty-box movement and link-up play; ready for first-team cup bench review.',
      pipeline: 'TOP_PROSPECT',
    }),
    makeDemoPlayer({
      id: 'aca_att_3', code: 'CK-016', clubId, name: 'Youssef Benali', age: 15, dob: '2011-09-17',
      nat: 'FRA', ageGroup: 'U14-U16', stage: 'PERFORMANCE', primaryPos: 'WINGER', foot: 'Left', jersey: 11,
      prevScoreBase: 3.2, currScoreBase: 3.7, potential: 85,
      obs: 'Inverted right winger creating separation; refining final-third crossing selection.',
      pipeline: 'ACADEMY',
    }),
    makeDemoPlayer({
      id: 'aca_att_4', code: 'CK-017', clubId, name: 'Milo Novak', age: 14, dob: '2012-12-03',
      nat: 'CRO', ageGroup: 'U14-U16', stage: 'PERFORMANCE', primaryPos: 'STRIKER', secondaryPos: 'CAM', foot: 'Right', jersey: 19,
      prevScoreBase: 3.0, currScoreBase: 3.5, potential: 82,
      obs: 'Intelligent hold-up play for age; gaining sprint speed post-growth spurt.',
      pipeline: 'ACADEMY',
    }),
    makeDemoPlayer({
      id: 'aca_att_5', code: 'CK-018', clubId, name: 'Kai Sterling', age: 10, dob: '2016-04-11',
      nat: 'ENG', ageGroup: 'U8-U10', stage: 'FOUNDATION', primaryPos: 'WINGER', foot: 'Right', jersey: 21,
      prevScoreBase: 2.7, currScoreBase: 3.2, potential: 83,
      obs: 'Natural balance and joyful 1v1 instincts; learning to combine with teammates.',
      pipeline: 'ACADEMY',
    }),
  ];

  const coaches: AcademyCoach[] = [
    {
      id: 'ac_coach_1',
      name: 'Elena Rossi',
      qualification: 'UEFA Pro Licence',
      experienceYears: 12,
      assignedAgeGroup: 'U17-U18',
      roleTitle: 'Academy Head of Methodology & U18 Lead',
      sessionsDelivered: 142,
      responsibilities: 'Tactical periodisation, IDP sign-offs, Senior transition alignment.',
      consistencyNote: '98% IDP completion rate · Strong emphasis on pre-reception scanning.',
      isDemoData: true,
    },
    {
      id: 'ac_coach_2',
      name: 'Henrik Solberg',
      qualification: 'UEFA A Licence + Youth Elite Diploma',
      experienceYears: 9,
      assignedAgeGroup: 'U14-U16',
      roleTitle: 'Performance Phase Lead Coach',
      sessionsDelivered: 118,
      responsibilities: 'Position-specific clinics, pressing transitions, maturation-aware coaching.',
      consistencyNote: 'Delivered 100% of scheduled 4-week integration reviews.',
      isDemoData: true,
    },
    {
      id: 'ac_coach_3',
      name: 'Claire Moreau',
      qualification: 'UEFA A Licence',
      experienceYears: 7,
      assignedAgeGroup: 'U11-U13',
      roleTitle: 'Development Phase Lead Coach',
      sessionsDelivered: 104,
      responsibilities: 'Ball mastery, weak-foot curriculum, 9v9 spatial understanding.',
      consistencyNote: 'High player engagement scores & structured post-session notes.',
      isDemoData: true,
    },
    {
      id: 'ac_coach_4',
      name: 'Dr. Nadia Vance',
      qualification: 'PhD Sports Science & UEFA Fitness',
      experienceYears: 10,
      assignedAgeGroup: 'U19-U23',
      roleTitle: 'Head of Sports Science & Recovery',
      sessionsDelivered: 89,
      responsibilities: 'Workload monitoring, growth/PHV tracking, return-to-play clearance.',
      consistencyNote: 'Zero avoidable soft-tissue overtraining incidents this cycle.',
      isDemoData: true,
    },
  ];

  const sessions: TrainingSessionPlan[] = [
    {
      id: 'sess_1',
      title: 'Pre-Reception Scanning & 3rd-Man Midfield Escape',
      dateLabel: 'Scheduled · Tomorrow 16:30',
      ageGroup: 'U17-U18',
      focusPosition: 'CM',
      objective: 'Increase pre-reception shoulder checks and forward-line breaking passes under press.',
      durationMin: 75,
      playerCount: 14,
      equipment: ['14 footballs', '20 flat cones', '3 sets of bibs', '2 mini-goals'],
      intensity: 'MODERATE',
      costM: 0.35,
      warmup: '12 min · Dynamic mobility + 4v1 orientation rondo with colour-cue scanning call.',
      technicalBlock: '18 min · Triangle receiving on half-turn through mannequin gates (both feet).',
      tacticalBlock: '20 min · 5v5+3 directional possession forcing central pivot scan before bounce.',
      physicalBlock: '8 min · Short 10m deceleration-to-acceleration reaction sprints.',
      smallSidedGame: '12 min · 7v7 conditioned game (bonus point for 3rd-man combination).',
      cooldown: '5 min · Guided breathing, hydration & player self-reflection check-in.',
      coachingPoints: [
        'Scan twice while ball is travelling — identify pressure angle early.',
        'Receive on back foot to play forward on touch 1 or 2.',
        'Support at diagonal 45-degree angles, never flat.',
      ],
      progression: 'Reduce touches inside central zone to maximum 2 touches.',
      regression: 'Add extra neutral overload player inside middle channel.',
      postEvaluation: 'Pending session delivery — track scanning frequency per midfielder.',
      diagramType: 'SCANNING_RONDO',
    },
    {
      id: 'sess_2',
      title: 'Weak-Foot Passing Gates & 1v1 Separation',
      dateLabel: 'Completed · Last Tuesday',
      ageGroup: 'U11-U13',
      focusPosition: 'ALL',
      objective: 'Build non-dominant foot passing confidence and 1v1 close control.',
      durationMin: 60,
      playerCount: 12,
      equipment: ['12 footballs', '16 cones', '6 mini-gates'],
      intensity: 'MODERATE',
      costM: 0.25,
      warmup: '10 min · Fun ball-mastery tag & sole-roll turns inside 20×20m grid.',
      technicalBlock: '20 min · Passing through narrow target gates using weak foot only.',
      tacticalBlock: '15 min · 2v2+1 choice-making: dribble through gate or pass weak-foot.',
      physicalBlock: 'Integrated agility changes via 1v1 feints.',
      smallSidedGame: '10 min · 5v5 game (weak-foot goals count double).',
      cooldown: '5 min · Stretching circle & positive effort highlights.',
      coachingPoints: [
        'Lock ankle firmly on weak foot and follow through towards target.',
        'Head up immediately after first touch.',
      ],
      progression: 'Narrow passing gates from 2m to 1.2m under timed rounds.',
      regression: 'Allow free foot on first touch control, weak foot on pass.',
      postEvaluation: 'Completed — Average weak-foot gate accuracy rose from 54% to 66%.',
      diagramType: 'WEAK_FOOT_GATES',
    },
  ];

  const scoutTargets: ScoutProspect[] = [
    {
      id: 'sct_1',
      name: 'Kieran Solano',
      age: 16,
      position: 'CDM',
      currentClub: 'Mercia Youth Academy',
      preferredFoot: 'Right',
      stage: 'TRIAL_INVITATION',
      techSummary: 'Clean first touch under pressure; disciplined short distribution.',
      tactSummary: 'Reads counter-attack lanes early; holds central screening lane.',
      physSummary: 'Good agility and 90-minute endurance; still developing upper-body strength.',
      strengths: 'Interceptions, press resistance, calm communication.',
      weaknesses: 'Long diagonal switches with left foot.',
      videoLink: 'https://video-archive.example/kieran-solano-u16',
      recommendation: 'TRIAL',
      history: ['Identified at Regional Cup', '2 live scouting reports logged', 'Invited for 4-week trial'],
      isDemoData: true,
    },
    {
      id: 'sct_2',
      name: 'Darius Volkov',
      age: 17,
      position: 'WINGER',
      currentClub: 'Northbridge U18',
      preferredFoot: 'Left',
      stage: 'TECHNICAL_REVIEW',
      techSummary: 'High-speed ball carrying and cut-back accuracy.',
      tactSummary: 'Times blindside runs behind full-backs; needs consistency in pressing.',
      physSummary: 'Explosive 10m burst (1.71s demo timing).',
      strengths: '1v1 isolation, acceleration, crossing.',
      weaknesses: 'Defensive tracking intensity after turnover.',
      recommendation: 'SIGN',
      history: ['Identified', '3 match observations', 'Trial completed with U18s', 'Pending TD review'],
      isDemoData: true,
    },
  ];

  return {
    weights: { ...DEFAULT_PILLAR_WEIGHTS },
    ratingBands: DEFAULT_RATING_BANDS.map((b) => ({ ...b })),
    ageGroups: AGE_GROUP_CURRICULUM.map((g) => ({ ...g })),
    players,
    coaches,
    sessions,
    scoutTargets,
    auditLogs: [
      {
        id: 'aud_1',
        timestamp: 'Cycle Start',
        actor: 'Academy Technical Director',
        action: 'Initialised 100-point rubric (25/25/15/15/15/5) & 18 DEMO DATA academy profiles.',
      },
    ],
    announcements: [
      {
        id: 'ann_1',
        title: '4-Week IDP Reassessment Window Open',
        detail: 'All U11–U23 head coaches: log updated 1–5 criteria scores and coach observations before Sunday.',
        date: 'Current Matchweek',
      },
      {
        id: 'ann_2',
        title: 'Safeguarding & Medical Privacy Protocol',
        detail: 'Medical clearances and return-to-play notes remain restricted to Sports Science & Medical roles.',
        date: 'Club Policy',
      },
    ],
  };
}
