import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  Award,
  Bot,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Dumbbell,
  Eye,
  FileText,
  GraduationCap,
  Lock,
  Plus,
  Search,
  Send,
  Shield,
  Sparkles,
  UserCheck,
  Users,
  Video,
} from 'lucide-react';
import {
  calculateTransparent100Score,
  generateIdpFromCriteria,
  getRatingBandLabel,
  PILLAR_CRITERIA,
  POSITION_CRITERIA,
  RATING_SCALE_GUIDE,
} from '../data/academyData';
import { MAX_FIRST_TEAM_SLOTS, nextId } from '../data/generator';
import {
  AcademyPlatformState,
  AcademyPlayerProfile,
  AcademyRole,
  AgeGroupId,
  Club,
  IntakeStatus,
  PillarWeights,
  PositionDetail,
  ScoutProspect,
  TrainingSessionPlan,
} from '../types/game';
import { soundEngine } from '../utils/audio';
import { ClubCrest } from './ClubCrest';
import { PlayerAvatar } from './PlayerAvatar';

import { AiAssistantType } from '../types/platform';

interface AcademyIntelligenceViewProps {
  club: Club;
  platform: AcademyPlatformState;
  firebaseUser?: User | null;
  onUpdatePlatform: (next: AcademyPlatformState) => void;
  onChargeTraining: (amount: number, description: string, boostPlayerName?: string) => void;
  onPromoteToFirstTeam: (profile: AcademyPlayerProfile) => void;
}

type AcademySubModule =
  | 'OVERVIEW'
  | 'PROFILES'
  | 'IDP_TRAINING'
  | 'INTAKE'
  | 'MATCH_SPORTS'
  | 'SCOUTING_PIPELINE'
  | 'STAFF_OPS'
  | 'AI_ASSISTANT';

const ROLE_LABELS: { id: AcademyRole; label: string; scope: string }[] = [
  { id: 'OWNER', label: 'Club Owner / Management', scope: 'Full Club, Academy, Financial & Strategic Access' },
  { id: 'ACADEMY_DIRECTOR', label: 'Academy Director', scope: 'All Age Groups, Coaches, Reports & Promotions' },
  { id: 'TECHNICAL_DIRECTOR', label: 'Technical Director', scope: 'Rubric Weightings, IDPs, Scouting & Senior Sign-Off' },
  { id: 'HEAD_COACH', label: 'Head Coach', scope: 'Squad Assessments, Sessions & Match Reports' },
  { id: 'ASSISTANT_COACH', label: 'Assistant Coach', scope: 'Training Support, Attendance & Observations' },
  { id: 'SPORTS_SCIENTIST', label: 'Sports Scientist', scope: 'Physical Testing, Workload, Recovery & Medical' },
  { id: 'SCOUT', label: 'Club Scout', scope: 'External Scouting Database & Recruitment Pipeline' },
  { id: 'PLAYER', label: 'Player View', scope: 'Personal Dashboard, IDP Targets & Approved Notes' },
  { id: 'PARENT', label: 'Parent / Guardian', scope: 'Authorised Child Attendance & Approved Reports' },
];

const INTAKE_STAGES = [
  '1. Registration',
  '2. Observation',
  '3. Baseline Eval',
  '4. Initial IDP',
  '5. 4-Wk Integration',
  '6. 3/6-Mo Review',
];

const SCOUT_PIPELINE_STAGES: ScoutProspect['stage'][] = [
  'IDENTIFIED',
  'INITIAL_OBSERVATION',
  'SCOUTING_ASSESSMENT',
  'TRIAL_INVITATION',
  'TRIAL_COMPLETED',
  'TECHNICAL_REVIEW',
  'RECRUITMENT_DECISION',
  'REGISTERED',
];

function DrillDiagramSvg({ type }: { type: TrainingSessionPlan['diagramType'] }) {
  return (
    <svg viewBox="0 0 320 170" className="w-full max-w-md rounded-lg border border-white/10 bg-[#0d3b22]">
      <rect x="8" y="8" width="304" height="154" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="2" />
      <line x1="160" y1="8" x2="160" y2="162" stroke="rgba(255,255,255,0.28)" strokeDasharray="4 4" />
      <circle cx="160" cy="85" r="26" fill="none" stroke="rgba(255,255,255,0.28)" />

      {type === 'SCANNING_RONDO' && (
        <>
          <rect x="70" y="30" width="180" height="110" fill="rgba(245,158,11,0.08)" stroke="#FBBF24" strokeDasharray="5 3" />
          <circle cx="95" cy="52" r="8" fill="#DC2626" stroke="#fff" strokeWidth="1.5" />
          <circle cx="225" cy="52" r="8" fill="#DC2626" stroke="#fff" strokeWidth="1.5" />
          <circle cx="95" cy="118" r="8" fill="#DC2626" stroke="#fff" strokeWidth="1.5" />
          <circle cx="225" cy="118" r="8" fill="#DC2626" stroke="#fff" strokeWidth="1.5" />
          <circle cx="160" cy="85" r="8" fill="#FBBF24" stroke="#111" strokeWidth="1.5" />
          <circle cx="132" cy="85" r="7" fill="#3B82F6" stroke="#fff" strokeWidth="1.5" />
          <circle cx="188" cy="85" r="7" fill="#3B82F6" stroke="#fff" strokeWidth="1.5" />
          <path d="M104 56 L152 82 M168 85 L216 113" stroke="#FDE68A" strokeWidth="1.8" strokeDasharray="3 3" />
        </>
      )}

      {type === 'WEAK_FOOT_GATES' && (
        <>
          <line x1="115" y1="44" x2="115" y2="70" stroke="#FBBF24" strokeWidth="4" />
          <line x1="205" y1="98" x2="205" y2="124" stroke="#FBBF24" strokeWidth="4" />
          <circle cx="55" cy="57" r="8" fill="#DC2626" stroke="#fff" strokeWidth="1.5" />
          <circle cx="160" cy="85" r="8" fill="#DC2626" stroke="#fff" strokeWidth="1.5" />
          <circle cx="265" cy="111" r="8" fill="#DC2626" stroke="#fff" strokeWidth="1.5" />
          <path d="M64 57 L151 83 M169 87 L256 111" stroke="#FDE68A" strokeWidth="2" />
        </>
      )}

      {(type === 'PRESSING_TRAP' || type === 'FINISHING_BOX' || type === 'BUILD_OUT_BACK') && (
        <>
          <rect x="250" y="50" width="62" height="70" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="2" />
          <circle cx="70" cy="85" r="8" fill="#DC2626" stroke="#fff" strokeWidth="1.5" />
          <circle cx="145" cy="50" r="8" fill="#DC2626" stroke="#fff" strokeWidth="1.5" />
          <circle cx="145" cy="120" r="8" fill="#DC2626" stroke="#fff" strokeWidth="1.5" />
          <circle cx="215" cy="85" r="8" fill="#FBBF24" stroke="#111" strokeWidth="1.5" />
          <circle cx="295" cy="85" r="8" fill="#10B981" stroke="#fff" strokeWidth="1.5" />
          <path d="M78 82 L137 54 M153 54 L208 82 M224 85 L284 85" stroke="#FDE68A" strokeWidth="1.8" strokeDasharray="4 3" />
        </>
      )}
    </svg>
  );
}

export const AcademyIntelligenceView: React.FC<AcademyIntelligenceViewProps> = ({
  club,
  platform,
  firebaseUser,
  onUpdatePlatform,
  onChargeTraining,
  onPromoteToFirstTeam,
}) => {
  const [assistantType, setAssistantType] = useState<AiAssistantType>('ACADEMY_DIRECTOR');
  const [role, setRole] = useState<AcademyRole>('ACADEMY_DIRECTOR');
  const [subModule, setSubModule] = useState<AcademySubModule>('OVERVIEW');
  const [ageFilter, setAgeFilter] = useState<AgeGroupId | 'ALL'>('ALL');
  const [posFilter, setPosFilter] = useState<PositionDetail | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(platform.players[0]?.id ?? '');
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  // Interactive assessment draft
  const selectedPlayer = useMemo(
    () => platform.players.find((p) => p.id === selectedPlayerId) ?? platform.players[0],
    [platform.players, selectedPlayerId]
  );

  const latestAssessment = selectedPlayer?.assessments[selectedPlayer.assessments.length - 1];
  const prevAssessment =
    selectedPlayer && selectedPlayer.assessments.length > 1
      ? selectedPlayer.assessments[selectedPlayer.assessments.length - 2]
      : undefined;

  const [draftCriteria, setDraftCriteria] = useState<Record<string, number>>({});
  const [draftPosCriteria, setDraftPosCriteria] = useState<Record<string, number>>({});
  const [draftNotes, setDraftNotes] = useState('');
  const [draftPotential, setDraftPotential] = useState(84);

  // Sync draft when player switches
  const loadPlayerIntoDraft = (player: AcademyPlayerProfile) => {
    const snap = player.assessments[player.assessments.length - 1];
    setSelectedPlayerId(player.id);
    if (snap) {
      setDraftCriteria({ ...snap.criteriaScores });
      setDraftPosCriteria({ ...snap.positionScores });
      setDraftNotes(snap.notes);
      setDraftPotential(snap.potentialProjection);
    }
  };

  // New player registration state
  const [showNewPlayerForm, setShowNewPlayerForm] = useState(false);
  const [newPlayerName, setNewPlayerName] = useState('');
  const [newPlayerAge, setNewPlayerAge] = useState(14);
  const [newPlayerPos, setNewPlayerPos] = useState<PositionDetail>('CM');
  const [newPlayerFoot, setNewPlayerFoot] = useState<'Right' | 'Left' | 'Both'>('Right');
  const [newPlayerPrevClub, setNewPlayerPrevClub] = useState('');

  // Training Session Builder state
  const [sessAge, setSessAge] = useState<AgeGroupId>('U14-U16');
  const [sessPos, setSessPos] = useState<PositionDetail | 'ALL'>('CM');
  const [sessObjective, setSessObjective] = useState('Pre-reception scanning & quick combinations');
  const [sessDuration, setSessDuration] = useState(75);
  const [sessPlayersCount, setSessPlayersCount] = useState(14);
  const [sessIntensity, setSessIntensity] = useState<'RECOVERY' | 'MODERATE' | 'HIGH'>('MODERATE');
  const [sessDiagram, setSessDiagram] = useState<TrainingSessionPlan['diagramType']>('SCANNING_RONDO');

  // Match report form state
  const [matchOpp, setMatchOpp] = useState('Northbridge Youth XI');
  const [matchMins, setMatchMins] = useState(70);
  const [matchGoals, setMatchGoals] = useState(0);
  const [matchAssists, setMatchAssists] = useState(1);
  const [matchPassAcc, setMatchPassAcc] = useState(82);
  const [matchVideo, setMatchVideo] = useState('');
  const [matchNote, setMatchNote] = useState('');

  // New scout target state
  const [scoutName, setScoutName] = useState('');
  const [scoutAge, setScoutAge] = useState(16);
  const [scoutPos, setScoutPos] = useState<PositionDetail>('CM');
  const [scoutClub, setScoutClub] = useState('');

  // AI Assistant state
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiHistory, setAiHistory] = useState<
    { question: string; answer: string; model: string; timestamp: string }[]
  >([]);

  const canEditAssessments =
    role === 'OWNER' ||
    role === 'ACADEMY_DIRECTOR' ||
    role === 'TECHNICAL_DIRECTOR' ||
    role === 'HEAD_COACH';
  const canSeeMedical =
    role === 'OWNER' || role === 'ACADEMY_DIRECTOR' || role === 'SPORTS_SCIENTIST';
  const canEditWeights = role === 'TECHNICAL_DIRECTOR' || role === 'ACADEMY_DIRECTOR';
  const canApprovePromotion = role === 'TECHNICAL_DIRECTOR' || role === 'ACADEMY_DIRECTOR' || role === 'OWNER';

  const notify = (msg: string) => {
    setFeedbackBanner(msg);
    window.setTimeout(() => setFeedbackBanner((c) => (c === msg ? null : c)), 4500);
  };

  const activeCriteria =
    Object.keys(draftCriteria).length > 0
      ? draftCriteria
      : latestAssessment?.criteriaScores ?? {};

  const activePosCriteria =
    Object.keys(draftPosCriteria).length > 0
      ? draftPosCriteria
      : latestAssessment?.positionScores ?? {};

  const liveCalc = useMemo(
    () => calculateTransparent100Score(activeCriteria, platform.weights),
    [activeCriteria, platform.weights]
  );

  const filteredPlayers = useMemo(() => {
    let list = platform.players;
    if (role === 'PLAYER' || role === 'PARENT') {
      list = list.slice(0, 1);
    }
    return list.filter((p) => {
      if (ageFilter !== 'ALL' && p.ageGroup !== ageFilter) return false;
      if (posFilter !== 'ALL' && p.primaryPos !== posFilter) return false;
      if (
        searchQuery.trim() &&
        !p.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !p.playerCode.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [platform.players, role, ageFilter, posFilter, searchQuery]);

  const ageGroupSummaryData = useMemo(() => {
    return platform.ageGroups
      .filter((g) => g.id !== 'SENIOR_POOL')
      .map((g) => {
        const groupPlayers = platform.players.filter((p) => p.ageGroup === g.id);
        const avgScore = groupPlayers.length
          ? Number(
              (
                groupPlayers.reduce(
                  (s, p) => s + (p.assessments[p.assessments.length - 1]?.totalScore ?? 60),
                  0
                ) / groupPlayers.length
              ).toFixed(1)
            )
          : 0;
        return {
          name: g.id,
          players: groupPlayers.length,
          avgScore,
        };
      });
  }, [platform.ageGroups, platform.players]);

  const radarData = useMemo(() => {
    const normalize = (avg: number) => Math.round((avg / 5) * 100);
    return [
      { pillar: 'Technical', current: normalize(liveCalc.technicalAvg), prev: prevAssessment ? normalize(prevAssessment.technicalAvg) : normalize(liveCalc.technicalAvg) },
      { pillar: 'Tactical', current: normalize(liveCalc.tacticalAvg), prev: prevAssessment ? normalize(prevAssessment.tacticalAvg) : normalize(liveCalc.tacticalAvg) },
      { pillar: 'Physical', current: normalize(liveCalc.physicalAvg), prev: prevAssessment ? normalize(prevAssessment.physicalAvg) : normalize(liveCalc.physicalAvg) },
      { pillar: 'Psychological', current: normalize(liveCalc.psychologicalAvg), prev: prevAssessment ? normalize(prevAssessment.psychologicalAvg) : normalize(liveCalc.psychologicalAvg) },
      { pillar: 'Match Perf', current: normalize(liveCalc.matchAvg), prev: prevAssessment ? normalize(prevAssessment.matchAvg) : normalize(liveCalc.matchAvg) },
      { pillar: 'Habits', current: normalize(liveCalc.habitsAvg), prev: prevAssessment ? normalize(prevAssessment.habitsAvg) : normalize(liveCalc.habitsAvg) },
    ];
  }, [liveCalc, prevAssessment]);

  const progressChartData = useMemo(() => {
    if (!selectedPlayer) return [];
    return selectedPlayer.assessments.map((a) => ({
      cycle: a.dateLabel,
      score: a.totalScore,
      potential: a.potentialProjection,
    }));
  }, [selectedPlayer]);

  const handleSaveAssessment = () => {
    if (!selectedPlayer || !canEditAssessments) return;
    soundEngine.playUpgrade();

    const newSnap = {
      id: nextId('ass'),
      dateLabel: `Cycle ${selectedPlayer.assessments.length + 1}`,
      evaluator: ROLE_LABELS.find((r) => r.id === role)?.label ?? 'Coach',
      technicalAvg: liveCalc.technicalAvg,
      tacticalAvg: liveCalc.tacticalAvg,
      physicalAvg: liveCalc.physicalAvg,
      psychologicalAvg: liveCalc.psychologicalAvg,
      matchAvg: liveCalc.matchAvg,
      habitsAvg: liveCalc.habitsAvg,
      totalScore: liveCalc.totalScore,
      potentialProjection: draftPotential,
      notes: draftNotes || 'Assessment updated on training ground.',
      criteriaScores: { ...activeCriteria },
      positionScores: { ...activePosCriteria },
    };

    const nextIdp = generateIdpFromCriteria(
      activeCriteria,
      selectedPlayer.primaryPos,
      selectedPlayer.ageGroup
    );

    const nextPlatform: AcademyPlatformState = {
      ...platform,
      players: platform.players.map((p) =>
        p.id === selectedPlayer.id
          ? {
              ...p,
              assessments: [...p.assessments, newSnap],
              strengths: nextIdp.strengths,
              weaknesses: nextIdp.priorities,
              coachObservations: newSnap.notes,
              idp: nextIdp,
            }
          : p
      ),
      auditLogs: [
        {
          id: nextId('aud'),
          timestamp: 'Just now',
          actor: newSnap.evaluator,
          action: `Saved 100-pt assessment for ${selectedPlayer.name}: ${newSnap.totalScore}/100`,
        },
        ...platform.auditLogs,
      ].slice(0, 30),
    };

    onUpdatePlatform(nextPlatform);
    notify(`Saved assessment for ${selectedPlayer.name} (${liveCalc.totalScore}/100). IDP auto-updated.`);
  };

  const handleRegisterNewPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlayerName.trim()) return;
    const ageGroup: AgeGroupId =
      newPlayerAge <= 10
        ? 'U8-U10'
        : newPlayerAge <= 13
          ? 'U11-U13'
          : newPlayerAge <= 16
            ? 'U14-U16'
            : newPlayerAge <= 18
              ? 'U17-U18'
              : 'U19-U23';

    const stage =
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
    const calc = calculateTransparent100Score(baseCriteria, platform.weights);
    const posScores: Record<string, number> = {};
    POSITION_CRITERIA[newPlayerPos].criteria.forEach((c) => {
      posScores[c] = 3;
    });

    const idp = generateIdpFromCriteria(baseCriteria, newPlayerPos, ageGroup);

    const newProfile: AcademyPlayerProfile = {
      id: nextId('aca'),
      playerCode: `CK-${String(platform.players.length + 1).padStart(3, '0')}`,
      clubId: club.id,
      name: newPlayerName.trim(),
      dob: `${2026 - newPlayerAge}-06-15`,
      age: newPlayerAge,
      nationality: 'ENG',
      contactEmail: 'intake@academy.club',
      guardianName: newPlayerAge < 18 ? 'Parent Consent Recorded' : undefined,
      emergencyContact: '+44 7700 900999',
      joinedDate: 'Today',
      previousClubs: newPlayerPrevClub.trim() || 'Local Grassroots',
      ageGroup,
      stage,
      squadLabel: `${ageGroup} Squad`,
      jerseyNumber: 30 + platform.players.length,
      primaryPos: newPlayerPos,
      preferredFoot: newPlayerFoot,
      heightCm: 148 + Math.max(0, newPlayerAge - 9) * 3,
      weightKg: 40 + Math.max(0, newPlayerAge - 9) * 3,
      intakeStatus: 'TRIAL_IN_PROGRESS',
      intakeWeek: 1,
      seniorPipelineStatus: 'ACADEMY',
      attendanceRate: 100,
      strengths: idp.strengths,
      weaknesses: idp.priorities,
      objectives: ['Complete Stage 2 Initial Observation sessions'],
      ambition: 'Earn full academy registration.',
      coachObservations: 'New intake registration — awaiting introductory observation notes.',
      assessments: [
        {
          id: nextId('ass'),
          dateLabel: 'Baseline',
          evaluator: 'Intake Coordinator',
          technicalAvg: calc.technicalAvg,
          tacticalAvg: calc.tacticalAvg,
          physicalAvg: calc.physicalAvg,
          psychologicalAvg: calc.psychologicalAvg,
          matchAvg: calc.matchAvg,
          habitsAvg: calc.habitsAvg,
          totalScore: calc.totalScore,
          potentialProjection: 80,
          notes: 'Baseline intake profile created (further observation required).',
          criteriaScores: baseCriteria,
          positionScores: posScores,
        },
      ],
      wellness: {
        sprint10m: 1.92,
        agilitySec: 4.45,
        enduranceScore: 72,
        workloadLoad: 65,
        recoveryPct: 95,
        sleepHours: 8.5,
        maturationStage: newPlayerAge < 14 ? 'Circa-PHV' : 'Post-PHV',
        injuryStatus: 'FIT',
        medicalNoteRestricted: 'Intake medical consent verified.',
      },
      matchLogs: [],
      idp,
      isDemoData: false,
    };

    onUpdatePlatform({
      ...platform,
      players: [newProfile, ...platform.players],
      auditLogs: [
        {
          id: nextId('aud'),
          timestamp: 'Just now',
          actor: ROLE_LABELS.find((r) => r.id === role)?.label ?? 'Staff',
          action: `Registered new intake player ${newProfile.name} (${newProfile.ageGroup})`,
        },
        ...platform.auditLogs,
      ],
    });
    setSelectedPlayerId(newProfile.id);
    setShowNewPlayerForm(false);
    setNewPlayerName('');
    notify(`Registered ${newProfile.name} into Stage 1 New Player Intake.`);
  };

  const handleCreateAndRunSession = () => {
    const costM = sessIntensity === 'HIGH' ? 0.45 : sessIntensity === 'MODERATE' ? 0.3 : 0.2;
    if (club.budget < costM) {
      notify(`Insufficient budget ($${club.budget.toFixed(2)}M) for $${costM.toFixed(2)}M training session.`);
      return;
    }

    const newSession: TrainingSessionPlan = {
      id: nextId('sess'),
      title: `${sessAge} · ${sessObjective.slice(0, 34)}`,
      dateLabel: 'Delivered Today',
      ageGroup: sessAge,
      focusPosition: sessPos,
      objective: sessObjective,
      durationMin: sessDuration,
      playerCount: sessPlayersCount,
      equipment: ['Footballs', 'Cones', 'Bibs', 'Target Mini-Goals'],
      intensity: sessIntensity,
      costM,
      warmup: `12 min · Dynamic neuromuscular prep + ball-mastery activation for ${sessAge}.`,
      technicalBlock: `20 min · ${sessPos === 'ALL' ? 'Squad' : sessPos} technical execution under progressive pressure.`,
      tacticalBlock: `20 min · ${sessObjective} with directional transition triggers.`,
      physicalBlock:
        sessIntensity === 'RECOVERY'
          ? '10 min · Low-impact mobility & coordination.'
          : '10 min · Age-appropriate acceleration & deceleration mechanics.',
      smallSidedGame: `12 min · ${sessAge === 'U8-U10' ? '4v4' : sessAge === 'U11-U13' ? '7v7' : '9v9'} conditioned game.`,
      cooldown: '6 min · Guided stretching, hydration & coach feedback circle.',
      coachingPoints: [
        'Observe body orientation prior to receiving.',
        'Reinforce positive decision-making rather than robotic repetition.',
        'Monitor workload fatigue and adjust intensity per maturation stage.',
      ],
      progression: 'Restrict touches or add pressing trigger timer.',
      regression: 'Increase grid dimensions or add neutral overload player.',
      postEvaluation: `Session delivered & logged (-$${costM.toFixed(2)}M deducted from club budget).`,
      diagramType: sessDiagram,
    };

    onChargeTraining(costM, `Academy Training Session: ${newSession.title}`);
    onUpdatePlatform({
      ...platform,
      sessions: [newSession, ...platform.sessions],
    });
    notify(`Training session launched! -$${costM.toFixed(2)}M auto-deducted & reflected in Top Bar.`);
  };

  const handleRunTargetedIdpTraining = () => {
    if (!selectedPlayer) return;
    const costM = 0.25;
    if (club.budget < costM) {
      notify(`Need $${costM.toFixed(2)}M budget to fund 1-on-1 IDP training block.`);
      return;
    }
    soundEngine.playDealSigned();
    onChargeTraining(
      costM,
      `IDP Individual Clinic: ${selectedPlayer.name} (${selectedPlayer.primaryPos})`,
      selectedPlayer.name
    );

    // Slightly bump the weakest criteria in latest assessment
    if (latestAssessment) {
      const weakestKey = Object.entries(latestAssessment.criteriaScores).sort((a, b) => a[1] - b[1])[0]?.[0];
      if (weakestKey) {
        const updatedCriteria = {
          ...latestAssessment.criteriaScores,
          [weakestKey]: Math.min(5, Number((latestAssessment.criteriaScores[weakestKey] + 0.2).toFixed(1))),
        };
        const recalc = calculateTransparent100Score(updatedCriteria, platform.weights);
        const newSnap = {
          ...latestAssessment,
          id: nextId('ass'),
          dateLabel: 'Post-IDP Clinic',
          technicalAvg: recalc.technicalAvg,
          tacticalAvg: recalc.tacticalAvg,
          physicalAvg: recalc.physicalAvg,
          psychologicalAvg: recalc.psychologicalAvg,
          matchAvg: recalc.matchAvg,
          habitsAvg: recalc.habitsAvg,
          totalScore: recalc.totalScore,
          criteriaScores: updatedCriteria,
          notes: `Completed targeted IDP training on ${weakestKey}.`,
        };
        onUpdatePlatform({
          ...platform,
          players: platform.players.map((p) =>
            p.id === selectedPlayer.id ? { ...p, assessments: [...p.assessments, newSnap] } : p
          ),
        });
      }
    }
    notify(`Funded IDP clinic for ${selectedPlayer.name} (-$${costM.toFixed(2)}M auto-deducted)!`);
  };

  const handleExportCsv = () => {
    const rows = [
      ['Code', 'Name', 'Age', 'AgeGroup', 'Pos', 'CurrentScore_100', 'ProvisionalPotential', 'AttendancePct', 'PipelineStatus', 'DemoData'],
      ...platform.players.map((p) => {
        const snap = p.assessments[p.assessments.length - 1];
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
          p.isDemoData ? 'DEMO_DATA' : 'RECORDED',
        ];
      }),
    ];
    const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${club.shortCode}_academy_intelligence_report.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Exported Academy CSV Report.');
  };

  const handleAskAi = async (customQ?: string) => {
    const q = (customQ ?? aiQuestion).trim();
    if (!q) return;
    setAiLoading(true);
    setAiError(null);

    const contextData = {
      clubName: club.name,
      budgetM: club.budget,
      weights: platform.weights,
      focusedPlayer: selectedPlayer
        ? {
            name: selectedPlayer.name,
            code: selectedPlayer.playerCode,
            age: selectedPlayer.age,
            ageGroup: selectedPlayer.ageGroup,
            primaryPos: selectedPlayer.primaryPos,
            secondaryPos: selectedPlayer.secondaryPos ?? 'Not recorded',
            latestAssessment: latestAssessment
              ? {
                  totalScore: latestAssessment.totalScore,
                  potentialProjection: latestAssessment.potentialProjection,
                  technicalAvg: latestAssessment.technicalAvg,
                  tacticalAvg: latestAssessment.tacticalAvg,
                  physicalAvg: latestAssessment.physicalAvg,
                  psychologicalAvg: latestAssessment.psychologicalAvg,
                  matchAvg: latestAssessment.matchAvg,
                  habitsAvg: latestAssessment.habitsAvg,
                  criteriaScores: latestAssessment.criteriaScores,
                }
              : 'Missing',
            previousTotalScore: prevAssessment?.totalScore ?? 'Not recorded',
            coachObservations: selectedPlayer.coachObservations,
            weaknesses: selectedPlayer.weaknesses,
            strengths: selectedPlayer.strengths,
            matchLogs: selectedPlayer.matchLogs,
            attendanceRate: selectedPlayer.attendanceRate,
            wellness: canSeeMedical ? selectedPlayer.wellness : { recoveryPct: selectedPlayer.wellness.recoveryPct },
          }
        : null,
      academySquadSummary: platform.players.map((p) => {
        const latest = p.assessments[p.assessments.length - 1];
        const prev = p.assessments.length > 1 ? p.assessments[p.assessments.length - 2] : undefined;
        return {
          name: p.name,
          ageGroup: p.ageGroup,
          pos: p.primaryPos,
          score100: latest?.totalScore ?? null,
          delta: prev && latest ? Number((latest.totalScore - prev.totalScore).toFixed(1)) : 0,
          topWeakness: p.weaknesses[0],
          pipeline: p.seniorPipelineStatus,
        };
      }),
      scoutTargets: platform.scoutTargets.map((s) => ({
        name: s.name,
        age: s.age,
        pos: s.position,
        stage: s.stage,
        recommendation: s.recommendation,
        strengths: s.strengths,
        weaknesses: s.weaknesses,
      })),
    };

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (firebaseUser) {
        try {
          const idToken = await firebaseUser.getIdToken();
          headers.Authorization = `Bearer ${idToken}`;
        } catch {
          // Proceed without token if unavailable
        }
      }
      const resp = await fetch(`/api/ai/assistant/${assistantType}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          question: q,
          role,
          assistantType,
          clubName: club.name,
          contextData,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setAiError(data?.error || `Assistant returned error (${resp.status}).`);
      } else {
        setAiHistory((prev) => [
          {
            question: q,
            answer: data.answer,
            model: data.model,
            timestamp: new Date().toLocaleTimeString(),
          },
          ...prev,
        ]);
        if (!customQ) setAiQuestion('');
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Network error calling AI assistant.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Crimson Kings FC / Club Academy Operating Platform Banner */}
      <div className="rounded-xl bg-gradient-to-r from-[#0B1117] via-[#170E14] to-[#1A130D] border border-amber-500/30 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <ClubCrest
            crestId={club.crestId}
            crestImageUrl={club.crestImageUrl}
            primaryColor={club.primaryColor}
            secondaryColor={club.secondaryColor}
            shortCode={club.shortCode}
            size={58}
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono uppercase tracking-wider text-amber-400 font-bold">
                {club.name} · Football Academy &amp; Player Intelligence OS
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-200">
                DEMO DATA LABELLED
              </span>
            </div>
            <h2 className="font-display text-2xl md:text-3xl font-bold text-white tracking-tight">
              6-Pillar European Player Development Platform
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              {platform.players.length} Academy Profiles · Transparent 100-Point Rubric · Paid Training Auto-Deducted from Club Budget (${club.budget.toFixed(2)}M)
            </p>
          </div>
        </div>

        {/* Role-Based Access Selector + Export */}
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="flex items-center gap-2 bg-[#080D13] border border-white/15 rounded-lg px-3 py-2 text-xs">
            <Lock className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-slate-400">Role:</span>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as AcademyRole)}
              className="bg-transparent text-white font-semibold focus:outline-none cursor-pointer"
            >
              {ROLE_LABELS.map((r) => (
                <option key={r.id} value={r.id} className="bg-[#0B1117]">
                  {r.label}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#080D13] hover:bg-[#131D28] border border-white/15 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-amber-400" />
            <span>CSV Export</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#080D13] hover:bg-[#131D28] border border-white/15 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-rose-400" />
            <span>PDF / Print</span>
          </button>
        </div>
      </div>

      {/* Role Access & Safeguard Notice */}
      <div className="rounded-lg bg-[#131D28] border border-white/8 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-slate-300">
          <strong className="text-amber-400">Active Access:</strong>{' '}
          {ROLE_LABELS.find((r) => r.id === role)?.scope}
        </span>
        <span className="text-slate-400">
          {canSeeMedical ? 'Medical/Physio Logs Unlocked' : 'Restricted Medical Notes Hidden'} · Initial 18 players &amp; 4 coaches are <strong className="text-rose-300">DEMO DATA</strong>
        </span>
      </div>

      {feedbackBanner && (
        <div className="rounded-lg bg-emerald-500/15 border border-emerald-500/40 px-4 py-2.5 text-xs font-semibold text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{feedbackBanner}</span>
        </div>
      )}

      {/* Sub-Module Navigation */}
      <div className="flex flex-wrap items-center gap-1.5 bg-[#080D13] p-1.5 rounded-xl border border-white/8">
        {(
          [
            { id: 'OVERVIEW', label: 'Academy Structure', icon: Users },
            { id: 'PROFILES', label: '100-Pt Assessment & Profiles', icon: ClipboardCheck },
            { id: 'IDP_TRAINING', label: 'IDP & Paid Training Builder', icon: Dumbbell },
            { id: 'INTAKE', label: '6-Stage Intake', icon: UserCheck },
            { id: 'MATCH_SPORTS', label: 'Match & Sports Science', icon: Activity },
            { id: 'SCOUTING_PIPELINE', label: 'Scouting & Senior Transition', icon: Shield },
            { id: 'STAFF_OPS', label: 'Coaches & Operations', icon: GraduationCap },
            { id: 'AI_ASSISTANT', label: 'AI Football Assistant', icon: Bot },
          ] as { id: AcademySubModule; label: string; icon: React.ElementType }[]
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subModule === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setSubModule(tab.id);
              }}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-rose-700 to-amber-600 text-white'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. ACADEMY OVERVIEW & STRUCTURE */}
      {subModule === 'OVERVIEW' && (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-xl bg-[#131D28] border border-white/8 p-5 flex flex-col gap-4">
              <h3 className="font-display text-2xl font-bold text-white">
                Age-Group Assessment Averages (DEMO DATA)
              </h3>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={ageGroupSummaryData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} />
                    <YAxis stroke="#94A3B8" fontSize={11} domain={[0, 100]} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0B1117',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="avgScore" name="Avg 100-Pt Score" fill="#DC2626" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="text-xs text-slate-400">
                Benchmarks are strictly age- and stage-appropriate; younger players are never graded against senior standards.
              </p>
            </div>

            <div className="lg:col-span-5 rounded-xl bg-[#131D28] border border-white/8 p-5 flex flex-col gap-3">
              <h3 className="font-display text-2xl font-bold text-white">
                Academy Announcements &amp; Audit
              </h3>
              {platform.announcements.map((a) => (
                <div key={a.id} className="rounded-lg bg-[#0B1117] border border-white/8 p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-amber-400">{a.title}</span>
                    <span className="text-slate-500 font-mono">{a.date}</span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1">{a.detail}</p>
                </div>
              ))}
              <div className="pt-2 border-t border-white/8">
                <p className="text-xs font-semibold text-slate-400 mb-2">Recent Score Audit Trail</p>
                <div className="space-y-1.5 max-h-32 overflow-y-auto text-[11px] text-slate-400">
                  {platform.auditLogs.slice(0, 5).map((log) => (
                    <p key={log.id}>
                      <strong className="text-slate-200">{log.actor}:</strong> {log.action}
                    </p>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Configurable Age Group Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {platform.ageGroups.map((grp) => {
              const count = platform.players.filter((p) => p.ageGroup === grp.id).length;
              return (
                <div
                  key={grp.id}
                  className="rounded-xl bg-[#131D28] border border-white/8 p-4 flex flex-col gap-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono text-amber-400">{grp.stageLabel}</span>
                    <span className="text-xs font-mono font-bold text-white">{count} Players</span>
                  </div>
                  <h4 className="font-display text-xl font-bold text-white">{grp.label}</h4>
                  <div className="text-xs text-slate-300 space-y-0.5">
                    <p>Head Coach: {grp.headCoach}</p>
                    <p className="text-slate-400">Support: {grp.fitnessSupport}</p>
                    <p className="text-slate-400">Schedule: {grp.trainingDays}</p>
                    <p className="text-emerald-400">Fixture: {grp.nextFixture}</p>
                  </div>
                  <ul className="text-[11px] text-slate-400 list-disc pl-4 space-y-0.5 border-t border-white/8 pt-2">
                    {grp.priorities.map((pr) => (
                      <li key={pr}>{pr}</li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. PLAYER PROFILES & TRANSPARENT 100-POINT RATING ENGINE */}
      {subModule === 'PROFILES' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Roster Selector + New Player Button */}
          <div className="lg:col-span-4 rounded-xl bg-[#131D28] border border-white/8 p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-white">
                Academy Roster ({filteredPlayers.length})
              </h3>
              {canEditAssessments && (
                <button
                  type="button"
                  onClick={() => setShowNewPlayerForm((v) => !v)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-600 text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Register</span>
                </button>
              )}
            </div>

            {showNewPlayerForm && (
              <form
                onSubmit={handleRegisterNewPlayer}
                className="rounded-lg bg-[#0B1117] border border-amber-400/30 p-3 flex flex-col gap-2.5 text-xs"
              >
                <p className="font-bold text-amber-400">Stage 1 · Register Academy Player</p>
                <input
                  type="text"
                  required
                  placeholder="Full Name"
                  value={newPlayerName}
                  onChange={(e) => setNewPlayerName(e.target.value)}
                  className="px-2.5 py-1.5 rounded bg-[#131D28] border border-white/10 text-white"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    min={8}
                    max={23}
                    value={newPlayerAge}
                    onChange={(e) => setNewPlayerAge(Number(e.target.value))}
                    className="px-2 py-1.5 rounded bg-[#131D28] border border-white/10 text-white"
                  />
                  <select
                    value={newPlayerPos}
                    onChange={(e) => setNewPlayerPos(e.target.value as PositionDetail)}
                    className="px-2 py-1.5 rounded bg-[#131D28] border border-white/10 text-white"
                  >
                    {(Object.keys(POSITION_CRITERIA) as PositionDetail[]).map((pos) => (
                      <option key={pos} value={pos}>{pos}</option>
                    ))}
                  </select>
                  <select
                    value={newPlayerFoot}
                    onChange={(e) => setNewPlayerFoot(e.target.value as 'Right' | 'Left' | 'Both')}
                    className="px-2 py-1.5 rounded bg-[#131D28] border border-white/10 text-white"
                  >
                    <option value="Right">Right</option>
                    <option value="Left">Left</option>
                    <option value="Both">Both</option>
                  </select>
                </div>
                <input
                  type="text"
                  placeholder="Previous Club"
                  value={newPlayerPrevClub}
                  onChange={(e) => setNewPlayerPrevClub(e.target.value)}
                  className="px-2.5 py-1.5 rounded bg-[#131D28] border border-white/10 text-white"
                />
                <button
                  type="submit"
                  className="py-1.5 rounded bg-emerald-500 text-slate-950 font-bold cursor-pointer"
                >
                  Create Digital ID &amp; Intake
                </button>
              </form>
            )}

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search player or ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0B1117] border border-white/10 text-xs text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={ageFilter}
                onChange={(e) => setAgeFilter(e.target.value as AgeGroupId | 'ALL')}
                className="px-2 py-1.5 rounded-lg bg-[#0B1117] border border-white/10 text-xs text-white"
              >
                <option value="ALL">All Age Groups</option>
                {platform.ageGroups.map((g) => (
                  <option key={g.id} value={g.id}>{g.id}</option>
                ))}
              </select>
              <select
                value={posFilter}
                onChange={(e) => setPosFilter(e.target.value as PositionDetail | 'ALL')}
                className="px-2 py-1.5 rounded-lg bg-[#0B1117] border border-white/10 text-xs text-white"
              >
                <option value="ALL">All Positions</option>
                {(Object.keys(POSITION_CRITERIA) as PositionDetail[]).map((pos) => (
                  <option key={pos} value={pos}>{pos}</option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5 max-h-[540px] overflow-y-auto pr-1">
              {filteredPlayers.map((p) => {
                const snap = p.assessments[p.assessments.length - 1];
                const isSelected = selectedPlayer?.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => loadPlayerIntoDraft(p)}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                      isSelected
                        ? 'bg-rose-950/50 border-amber-400/60'
                        : 'bg-[#0B1117] border-white/8 hover:bg-[#192634]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <PlayerAvatar
                        id={p.id}
                        name={p.name}
                        position={p.primaryPos}
                        age={p.age}
                        isYouthGraduate
                        accentColor={isSelected ? '#FBBF24' : club.primaryColor}
                        size={36}
                      />
                      <div className="min-w-0">
                        <p className="text-[10px] font-mono text-amber-400">
                          {p.playerCode} · {p.ageGroup} · #{p.jerseyNumber} {p.isDemoData ? '· DEMO' : ''}
                        </p>
                        <p className="text-sm font-semibold text-white truncate">{p.name}</p>
                        <p className="text-[11px] text-slate-400">
                          {p.primaryPos} · Age {p.age} · {p.preferredFoot} Foot
                        </p>
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0">
                      <p className="text-sm font-bold text-white">{snap?.totalScore ?? 0}/100</p>
                      <p className="text-[10px] text-slate-400">Proj {snap?.potentialProjection ?? 0}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Detailed Player Digital Card + 100-Pt Transparent Rubric */}
          {selectedPlayer && (
            <div className="lg:col-span-8 flex flex-col gap-5">
              {/* Digital Identity Header */}
              <div className="rounded-xl bg-[#131D28] border border-white/10 p-5 flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <PlayerAvatar
                    id={selectedPlayer.id}
                    name={selectedPlayer.name}
                    position={selectedPlayer.primaryPos}
                    age={selectedPlayer.age}
                    isYouthGraduate
                    accentColor={club.primaryColor}
                    size={64}
                  />
                  <div>
                    <p className="text-xs font-mono text-amber-400">
                      {selectedPlayer.playerCode} · {selectedPlayer.squadLabel} · {selectedPlayer.stage} STAGE {selectedPlayer.isDemoData ? '· DEMO DATA' : ''}
                    </p>
                    <h3 className="font-display text-3xl font-bold text-white mt-0.5">
                      {selectedPlayer.name} (#{selectedPlayer.jerseyNumber})
                    </h3>
                    <p className="text-xs text-slate-300 mt-1">
                      {selectedPlayer.primaryPos}{selectedPlayer.secondaryPos ? ` / ${selectedPlayer.secondaryPos}` : ''} · DOB {selectedPlayer.dob} ({selectedPlayer.age}y) · {selectedPlayer.nationality} · {selectedPlayer.heightCm}cm / {selectedPlayer.weightKg}kg · {selectedPlayer.preferredFoot} Foot
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      Attendance: <strong className="text-emerald-400">{selectedPlayer.attendanceRate}%</strong> · Ambition: {selectedPlayer.ambition}
                    </p>
                  </div>
                </div>

                {/* Separate Current Ability vs Provisional Potential */}
                <div className="flex items-center gap-3 tabular-nums">
                  <div className="rounded-lg bg-[#0B1117] border border-amber-400/35 px-4 py-2.5 text-center">
                    <p className="text-[10px] text-slate-400 uppercase">Current Ability</p>
                    <p className="font-mono text-2xl font-bold text-white">
                      {liveCalc.totalScore}<span className="text-xs text-slate-400">/100</span>
                    </p>
                    <p className="text-[10px] text-amber-400">
                      {getRatingBandLabel(liveCalc.totalScore, platform.ratingBands)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#0B1117] border border-white/10 px-4 py-2.5 text-center">
                    <p className="text-[10px] text-slate-400 uppercase">Provisional Potential</p>
                    <p className="font-mono text-2xl font-bold text-sky-400">{draftPotential}</p>
                    <p className="text-[10px] text-slate-500">Evidence Projection</p>
                  </div>
                </div>
              </div>

              {/* Radar & Progress Line Charts */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl bg-[#131D28] border border-white/8 p-4">
                  <h4 className="font-display text-lg font-bold text-white mb-2">
                    6-Pillar Radar Comparison (Current vs Previous)
                  </h4>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart data={radarData}>
                        <PolarGrid stroke="rgba(255,255,255,0.12)" />
                        <PolarAngleAxis dataKey="pillar" stroke="#CBD5E1" fontSize={11} />
                        <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                        <Radar name="Previous" dataKey="prev" stroke="#64748B" fill="#64748B" fillOpacity={0.2} />
                        <Radar name="Current" dataKey="current" stroke="#DC2626" fill="#DC2626" fillOpacity={0.38} />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-xl bg-[#131D28] border border-white/8 p-4">
                  <h4 className="font-display text-lg font-bold text-white mb-2">
                    Historical Development Trajectory
                  </h4>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={progressChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                        <XAxis dataKey="cycle" stroke="#94A3B8" fontSize={11} />
                        <YAxis domain={[0, 100]} stroke="#94A3B8" fontSize={11} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0B1117',
                            border: '1px solid rgba(255,255,255,0.12)',
                            borderRadius: '8px',
                            fontSize: '12px',
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                        <Line type="monotone" dataKey="score" name="100-Pt Ability" stroke="#FBBF24" strokeWidth={2.5} />
                        <Line type="monotone" dataKey="potential" name="Provisional Proj" stroke="#38BDF8" strokeDasharray="4 4" strokeWidth={2} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Technical Director Weight Configuration */}
              {canEditWeights && (
                <div className="rounded-xl bg-[#131D28] border border-amber-400/25 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h4 className="font-display text-lg font-bold text-amber-400">
                      Technical Director · Pillar Weighting Configurator (Formula: Avg/5 × Weight)
                    </h4>
                    <span className="text-xs font-mono text-slate-300">
                      Total Weight: {Object.values(platform.weights).reduce((a, b) => a + b, 0)} pts
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs">
                    {(Object.keys(platform.weights) as (keyof PillarWeights)[]).map((wk) => (
                      <label key={wk} className="flex flex-col gap-1 bg-[#0B1117] p-2 rounded border border-white/8">
                        <span className="text-[10px] text-slate-400 uppercase">{wk}</span>
                        <input
                          type="number"
                          min={5}
                          max={40}
                          value={platform.weights[wk]}
                          onChange={(e) =>
                            onUpdatePlatform({
                              ...platform,
                              weights: {
                                ...platform.weights,
                                [wk]: Math.max(1, Number(e.target.value)),
                              },
                            })
                          }
                          className="bg-transparent font-mono font-bold text-white focus:outline-none"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Transparent 100-Point Criteria Sliders + Position-Specific Engine */}
              <div className="rounded-xl bg-[#131D28] border border-white/8 p-5 flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-3">
                  <div>
                    <h4 className="font-display text-2xl font-bold text-white">
                      Transparent 100-Point Assessment Breakdown
                    </h4>
                    <p className="text-xs text-slate-400">
                      Every score is computed explicitly from 1–5 criteria ratings. No opaque AI numbers.
                    </p>
                  </div>
                  {canEditAssessments && (
                    <button
                      type="button"
                      onClick={handleSaveAssessment}
                      className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                    >
                      Save Assessment Cycle
                    </button>
                  )}
                </div>

                {/* 1-5 Scale Legend */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
                  {RATING_SCALE_GUIDE.map((g) => (
                    <div key={g.score} className="rounded bg-[#0B1117] border border-white/6 p-2">
                      <span className="font-mono font-bold text-amber-400">{g.score} · {g.title}</span>
                      <p className="text-slate-400 mt-0.5 leading-snug">{g.detail}</p>
                    </div>
                  ))}
                </div>

                {/* 6 Pillars */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(Object.keys(PILLAR_CRITERIA) as (keyof PillarWeights)[]).map((pil) => {
                    const meta = PILLAR_CRITERIA[pil];
                    const ptsMap: Record<keyof PillarWeights, number> = {
                      technical: liveCalc.technicalPts,
                      tactical: liveCalc.tacticalPts,
                      physical: liveCalc.physicalPts,
                      psychological: liveCalc.psychologicalPts,
                      matchPerf: liveCalc.matchPts,
                      habits: liveCalc.habitsPts,
                    };

                    return (
                      <div key={pil} className="rounded-lg bg-[#0B1117] border border-white/8 p-3.5 flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <h5 className="font-display text-lg font-bold text-white">{meta.label}</h5>
                          <span className="font-mono text-sm font-bold text-amber-400">
                            {ptsMap[pil]} / {platform.weights[pil]} pts
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400">{meta.whyMatters}</p>
                        <div className="space-y-1.5 pt-1">
                          {meta.criteria.map((crit) => {
                            const val = activeCriteria[crit] ?? 3;
                            return (
                              <div key={crit} className="flex items-center justify-between gap-2 text-xs">
                                <span className="text-slate-300 truncate">{crit}</span>
                                <div className="flex items-center gap-2 shrink-0">
                                  <input
                                    type="range"
                                    min={1}
                                    max={5}
                                    step={0.5}
                                    disabled={!canEditAssessments}
                                    value={val}
                                    onChange={(e) =>
                                      setDraftCriteria({
                                        ...activeCriteria,
                                        [crit]: Number(e.target.value),
                                      })
                                    }
                                    className="w-20 accent-amber-400"
                                  />
                                  <span className="font-mono font-bold text-white w-7 text-right">
                                    {val.toFixed(1)}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Position-Specific Dedicated Engine */}
                <div className="rounded-lg bg-[#0B1117] border border-rose-500/30 p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <h5 className="font-display text-xl font-bold text-white">
                      Position-Specific Evaluation · {POSITION_CRITERIA[selectedPlayer.primaryPos].label}
                    </h5>
                    <span className="text-xs font-mono text-rose-300">
                      Primary: {selectedPlayer.primaryPos}
                      {selectedPlayer.secondaryPos ? ` · Secondary: ${selectedPlayer.secondaryPos}` : ''}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {POSITION_CRITERIA[selectedPlayer.primaryPos].criteria.map((pc) => {
                      const val = activePosCriteria[pc] ?? 3;
                      return (
                        <div key={pc} className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-slate-300">{pc}</span>
                          <div className="flex items-center gap-2">
                            <input
                              type="range"
                              min={1}
                              max={5}
                              step={0.5}
                              disabled={!canEditAssessments}
                              value={val}
                              onChange={(e) =>
                                setDraftPosCriteria({
                                  ...activePosCriteria,
                                  [pc]: Number(e.target.value),
                                })
                              }
                              className="w-20 accent-rose-500"
                            />
                            <span className="font-mono font-bold text-white w-7 text-right">
                              {val.toFixed(1)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {canEditAssessments && (
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-white/8">
                      <label className="sm:col-span-3 flex flex-col gap-1 text-xs">
                        <span className="text-slate-400">Evaluator Qualitative Observations</span>
                        <input
                          type="text"
                          value={draftNotes}
                          onChange={(e) => setDraftNotes(e.target.value)}
                          placeholder="Record coach observations & next targets..."
                          className="px-3 py-2 rounded bg-[#131D28] border border-white/10 text-white"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-xs">
                        <span className="text-slate-400">Provisional Potential (1-99)</span>
                        <input
                          type="number"
                          min={50}
                          max={99}
                          value={draftPotential}
                          onChange={(e) => setDraftPotential(Number(e.target.value))}
                          className="px-3 py-2 rounded bg-[#131D28] border border-white/10 text-white font-mono"
                        />
                      </label>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. IDP & PAID TRAINING SESSION BUILDER (AUTO-DEDUCTS BUDGET!) */}
      {subModule === 'IDP_TRAINING' && selectedPlayer && (
        <div className="flex flex-col gap-6">
          {/* Individual Development Plan */}
          <div className="rounded-xl bg-[#131D28] border border-white/10 p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 pb-3">
              <div>
                <p className="text-xs font-mono text-amber-400">
                  Individual Development Plan · {selectedPlayer.name} ({selectedPlayer.ageGroup} · {selectedPlayer.primaryPos})
                </p>
                <h3 className="font-display text-2xl font-bold text-white">
                  Auto-Identified Strengths, Priorities &amp; Targeted Drills
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedPlayer.id}
                  onChange={(e) => {
                    const found = platform.players.find((p) => p.id === e.target.value);
                    if (found) loadPlayerIntoDraft(found);
                  }}
                  className="px-3 py-2 rounded-lg bg-[#0B1117] border border-white/10 text-xs text-white"
                >
                  {platform.players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.ageGroup} · {p.primaryPos})
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={handleRunTargetedIdpTraining}
                  disabled={club.budget < 0.25}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                    club.budget >= 0.25
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                      : 'bg-[#0B1117] text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <Dumbbell className="w-3.5 h-3.5" />
                  <span>Run 1-on-1 IDP Clinic (-$0.25M)</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="rounded-lg bg-[#0B1117] border border-emerald-500/30 p-3.5">
                <p className="font-bold text-emerald-400 mb-1.5">Top 3 Recorded Strengths</p>
                <ul className="space-y-1 text-slate-200 list-disc pl-4">
                  {selectedPlayer.idp.strengths.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-lg bg-[#0B1117] border border-rose-500/30 p-3.5">
                <p className="font-bold text-rose-400 mb-1.5">Top 3 Development Priorities</p>
                <ul className="space-y-1 text-slate-200 list-disc pl-4">
                  {selectedPlayer.idp.priorities.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {selectedPlayer.idp.drills.map((d) => (
                <div key={d.skill} className="rounded-lg bg-[#0B1117] border border-white/8 p-4 flex flex-col gap-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-amber-400 font-bold">{d.skill}</span>
                    <span className="text-slate-400">{d.difficulty}</span>
                  </div>
                  <h4 className="font-display text-lg font-bold text-white">{d.drillName}</h4>
                  <p className="text-slate-300">{d.why}</p>
                  <p className="text-slate-400">
                    <strong className="text-slate-200">Reps/Time:</strong> {d.repsOrDuration}
                  </p>
                  <p className="text-slate-400">
                    <strong className="text-slate-200">Equipment:</strong> {d.equipment}
                  </p>
                  <p className="text-slate-400">
                    <strong className="text-slate-200">Coaching Cues:</strong> {d.coachingCues}
                  </p>
                  <p className="text-emerald-400">
                    <strong>Target:</strong> {d.successMetric}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Paid Training Session Builder */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 rounded-xl bg-[#131D28] border border-white/10 p-5 flex flex-col gap-4">
              <div>
                <h3 className="font-display text-2xl font-bold text-white">
                  Training Session Builder (Auto-Deducted)
                </h3>
                <p className="text-xs text-slate-400">
                  Launching a session automatically deducts facility/coaching costs from {club.name}&apos;s budget and updates the top bar.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="flex flex-col gap-1">
                  <span className="text-slate-400">Age Group</span>
                  <select
                    value={sessAge}
                    onChange={(e) => setSessAge(e.target.value as AgeGroupId)}
                    className="px-2.5 py-2 rounded bg-[#0B1117] border border-white/10 text-white"
                  >
                    {platform.ageGroups.map((g) => (
                      <option key={g.id} value={g.id}>{g.id}</option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-slate-400">Target Position</span>
                  <select
                    value={sessPos}
                    onChange={(e) => setSessPos(e.target.value as PositionDetail | 'ALL')}
                    className="px-2.5 py-2 rounded bg-[#0B1117] border border-white/10 text-white"
                  >
                    <option value="ALL">Whole Squad</option>
                    {(Object.keys(POSITION_CRITERIA) as PositionDetail[]).map((pos) => (
                      <option key={pos} value={pos}>{pos}</option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-slate-400">Duration (mins)</span>
                  <input
                    type="number"
                    min={45}
                    max={110}
                    value={sessDuration}
                    onChange={(e) => setSessDuration(Number(e.target.value))}
                    className="px-2.5 py-2 rounded bg-[#0B1117] border border-white/10 text-white font-mono"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-slate-400">Players</span>
                  <input
                    type="number"
                    min={6}
                    max={24}
                    value={sessPlayersCount}
                    onChange={(e) => setSessPlayersCount(Number(e.target.value))}
                    className="px-2.5 py-2 rounded bg-[#0B1117] border border-white/10 text-white font-mono"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1 text-xs">
                <span className="text-slate-400">Session Objective</span>
                <input
                  type="text"
                  value={sessObjective}
                  onChange={(e) => setSessObjective(e.target.value)}
                  className="px-3 py-2 rounded bg-[#0B1117] border border-white/10 text-white"
                />
              </label>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="flex flex-col gap-1">
                  <span className="text-slate-400">Intensity &amp; Cost</span>
                  <select
                    value={sessIntensity}
                    onChange={(e) =>
                      setSessIntensity(e.target.value as 'RECOVERY' | 'MODERATE' | 'HIGH')
                    }
                    className="px-2.5 py-2 rounded bg-[#0B1117] border border-white/10 text-white"
                  >
                    <option value="RECOVERY">Recovery ($0.20M)</option>
                    <option value="MODERATE">Moderate ($0.30M)</option>
                    <option value="HIGH">High Performance ($0.45M)</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-slate-400">Visual Drill Diagram</span>
                  <select
                    value={sessDiagram}
                    onChange={(e) =>
                      setSessDiagram(e.target.value as TrainingSessionPlan['diagramType'])
                    }
                    className="px-2.5 py-2 rounded bg-[#0B1117] border border-white/10 text-white"
                  >
                    <option value="SCANNING_RONDO">Scanning Rondo</option>
                    <option value="WEAK_FOOT_GATES">Weak-Foot Gates</option>
                    <option value="PRESSING_TRAP">Pressing Trap</option>
                    <option value="FINISHING_BOX">Finishing Box</option>
                    <option value="BUILD_OUT_BACK">Build Out From Back</option>
                  </select>
                </label>
              </div>

              <button
                type="button"
                onClick={handleCreateAndRunSession}
                className="w-full py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
              >
                Launch Training Session (-$
                {(sessIntensity === 'HIGH' ? 0.45 : sessIntensity === 'MODERATE' ? 0.3 : 0.2).toFixed(2)}M)
              </button>
            </div>

            <div className="lg:col-span-7 flex flex-col gap-4">
              {platform.sessions.slice(0, 3).map((s) => (
                <div key={s.id} className="rounded-xl bg-[#131D28] border border-white/8 p-4 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-mono text-amber-400">
                        {s.ageGroup} · {s.focusPosition} · {s.durationMin}m · {s.intensity} · -${s.costM.toFixed(2)}M
                      </p>
                      <h4 className="font-display text-xl font-bold text-white">{s.title}</h4>
                    </div>
                    <span className="text-xs text-slate-400">{s.dateLabel}</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                    <DrillDiagramSvg type={s.diagramType} />
                    <div className="text-xs text-slate-300 space-y-1.5">
                      <p><strong className="text-white">Warm-Up:</strong> {s.warmup}</p>
                      <p><strong className="text-white">Technical:</strong> {s.technicalBlock}</p>
                      <p><strong className="text-white">Tactical:</strong> {s.tacticalBlock}</p>
                      <p><strong className="text-white">SSG:</strong> {s.smallSidedGame}</p>
                      <p><strong className="text-emerald-400">Progression:</strong> {s.progression}</p>
                      <p><strong className="text-amber-300">Regression:</strong> {s.regression}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 4. 6-STAGE NEW PLAYER INTAKE */}
      {subModule === 'INTAKE' && (
        <div className="rounded-xl bg-[#131D28] border border-white/10 p-5 flex flex-col gap-5">
          <div>
            <h3 className="font-display text-2xl font-bold text-white">
              6-Stage New Player Intake &amp; 4-Week Integration Workflow
            </h3>
            <p className="text-xs text-slate-400">
              Players are never permanently rejected from a single trial; coaches progress them through structured 4-week integration and 4–6 week reviews.
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-6 gap-2 text-xs">
            {INTAKE_STAGES.map((st, idx) => (
              <div key={st} className="rounded-lg bg-[#0B1117] border border-white/8 p-3">
                <p className="font-mono font-bold text-amber-400">{st}</p>
                <p className="text-[11px] text-slate-400 mt-1">
                  {platform.players.filter((p) => p.intakeWeek === idx + 1).length} players active
                </p>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            {platform.players.slice(0, 8).map((p) => (
              <div
                key={p.id}
                className="rounded-lg bg-[#0B1117] border border-white/8 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-white">
                    {p.name} <span className="text-slate-400">({p.ageGroup} · {p.primaryPos})</span>
                  </p>
                  <p className="text-slate-400">
                    Stage {p.intakeWeek}/6 · Previous: {p.previousClubs}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={p.intakeStatus}
                    disabled={!canEditAssessments}
                    onChange={(e) => {
                      const nextStatus = e.target.value as IntakeStatus;
                      onUpdatePlatform({
                        ...platform,
                        players: platform.players.map((pl) =>
                          pl.id === p.id ? { ...pl, intakeStatus: nextStatus } : pl
                        ),
                      });
                      notify(`Updated intake status for ${p.name}.`);
                    }}
                    className="px-2.5 py-1.5 rounded bg-[#131D28] border border-white/10 text-white"
                  >
                    <option value="TRIAL_IN_PROGRESS">Trial in progress</option>
                    <option value="FURTHER_OBSERVATION">Further observation required</option>
                    <option value="ADMISSION_RECOMMENDED">Academy admission recommended</option>
                    <option value="PROGRAMME_ASSIGNED">Development programme assigned</option>
                    <option value="TRIAL_COMPLETED">Trial completed</option>
                  </select>

                  {canEditAssessments && p.intakeWeek < 6 && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdatePlatform({
                          ...platform,
                          players: platform.players.map((pl) =>
                            pl.id === p.id
                              ? { ...pl, intakeWeek: Math.min(6, pl.intakeWeek + 1) as 1 | 2 | 3 | 4 | 5 | 6 }
                              : pl
                          ),
                        });
                        notify(`${p.name} moved to Intake Stage ${p.intakeWeek + 1}.`);
                      }}
                      className="px-3 py-1.5 rounded bg-emerald-500 text-slate-950 font-bold cursor-pointer"
                    >
                      Advance Stage →
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. MATCH ANALYSIS & SPORTS SCIENCE */}
      {subModule === 'MATCH_SPORTS' && selectedPlayer && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-xl bg-[#131D28] border border-white/8 p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold text-white flex items-center gap-2">
                <Video className="w-5 h-5 text-rose-400" />
                <span>Match Analysis · {selectedPlayer.name}</span>
              </h3>
              <select
                value={selectedPlayer.id}
                onChange={(e) => {
                  const found = platform.players.find((p) => p.id === e.target.value);
                  if (found) loadPlayerIntoDraft(found);
                }}
                className="px-2.5 py-1.5 rounded bg-[#0B1117] border border-white/10 text-xs text-white"
              >
                {platform.players.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>

            {canEditAssessments && (
              <div className="rounded-lg bg-[#0B1117] border border-white/8 p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <input
                  type="text"
                  placeholder="Opposition"
                  value={matchOpp}
                  onChange={(e) => setMatchOpp(e.target.value)}
                  className="col-span-2 px-2.5 py-1.5 rounded bg-[#131D28] border border-white/10 text-white"
                />
                <input
                  type="number"
                  placeholder="Mins"
                  value={matchMins}
                  onChange={(e) => setMatchMins(Number(e.target.value))}
                  className="px-2.5 py-1.5 rounded bg-[#131D28] border border-white/10 text-white"
                />
                <input
                  type="number"
                  placeholder="Pass %"
                  value={matchPassAcc}
                  onChange={(e) => setMatchPassAcc(Number(e.target.value))}
                  className="px-2.5 py-1.5 rounded bg-[#131D28] border border-white/10 text-white"
                />
                <input
                  type="number"
                  placeholder="Goals"
                  value={matchGoals}
                  onChange={(e) => setMatchGoals(Number(e.target.value))}
                  className="px-2.5 py-1.5 rounded bg-[#131D28] border border-white/10 text-white"
                />
                <input
                  type="number"
                  placeholder="Assists"
                  value={matchAssists}
                  onChange={(e) => setMatchAssists(Number(e.target.value))}
                  className="px-2.5 py-1.5 rounded bg-[#131D28] border border-white/10 text-white"
                />
                <input
                  type="text"
                  placeholder="Video URL (optional)"
                  value={matchVideo}
                  onChange={(e) => setMatchVideo(e.target.value)}
                  className="col-span-2 px-2.5 py-1.5 rounded bg-[#131D28] border border-white/10 text-white"
                />
                <input
                  type="text"
                  placeholder="Timestamp & Tactical Observation..."
                  value={matchNote}
                  onChange={(e) => setMatchNote(e.target.value)}
                  className="col-span-3 px-2.5 py-1.5 rounded bg-[#131D28] border border-white/10 text-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    const entry = {
                      id: nextId('mlog'),
                      date: 'Logged Today',
                      opponent: matchOpp,
                      competition: `${selectedPlayer.ageGroup} League`,
                      minutes: matchMins,
                      startPos: selectedPlayer.primaryPos,
                      goals: matchGoals,
                      assists: matchAssists,
                      shots: matchGoals + 1,
                      passAcc: matchPassAcc,
                      chancesCreated: matchAssists + 1,
                      tackles: 3,
                      interceptions: 2,
                      duelsWon: 5,
                      videoUrl: matchVideo || undefined,
                      coachNote: matchNote || 'Tactical discipline & off-ball work rate logged.',
                    };
                    onUpdatePlatform({
                      ...platform,
                      players: platform.players.map((p) =>
                        p.id === selectedPlayer.id ? { ...p, matchLogs: [entry, ...p.matchLogs] } : p
                      ),
                    });
                    setMatchNote('');
                    notify(`Match report logged for ${selectedPlayer.name}.`);
                  }}
                  className="px-3 py-1.5 rounded bg-emerald-500 text-slate-950 font-bold cursor-pointer"
                >
                  Log Match
                </button>
              </div>
            )}

            <div className="space-y-2.5">
              {selectedPlayer.matchLogs.map((m) => (
                <div key={m.id} className="rounded-lg bg-[#0B1117] border border-white/8 p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <strong className="text-white">vs {m.opponent} ({m.competition})</strong>
                    <span className="font-mono text-amber-400">{m.minutes}&apos; · {m.startPos}</span>
                  </div>
                  <p className="text-slate-300 font-mono tabular-nums">
                    {m.goals}G {m.assists}A · Pass {m.passAcc}% · {m.chancesCreated} Chances · {m.tackles} Tackles · {m.interceptions} Int
                  </p>
                  <p className="text-slate-400">{m.coachNote}</p>
                  {m.timestampNotes && <p className="text-sky-300">Video Clips: {m.timestampNotes}</p>}
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 rounded-xl bg-[#131D28] border border-white/8 p-5 flex flex-col gap-4">
            <h3 className="font-display text-2xl font-bold text-white flex items-center gap-2">
              <Activity className="w-5 h-5 text-emerald-400" />
              <span>Sports Science, Growth &amp; Wellbeing</span>
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs tabular-nums">
              <div className="rounded-lg bg-[#0B1117] p-3 border border-white/6">
                <p className="text-slate-400">10m Sprint</p>
                <p className="font-mono text-lg font-bold text-white">{selectedPlayer.wellness.sprint10m}s</p>
              </div>
              <div className="rounded-lg bg-[#0B1117] p-3 border border-white/6">
                <p className="text-slate-400">T-Agility</p>
                <p className="font-mono text-lg font-bold text-white">{selectedPlayer.wellness.agilitySec}s</p>
              </div>
              <div className="rounded-lg bg-[#0B1117] p-3 border border-white/6">
                <p className="text-slate-400">Endurance Index</p>
                <p className="font-mono text-lg font-bold text-emerald-400">{selectedPlayer.wellness.enduranceScore}/100</p>
              </div>
              <div className="rounded-lg bg-[#0B1117] p-3 border border-white/6">
                <p className="text-slate-400">Recovery &amp; Sleep</p>
                <p className="font-mono text-lg font-bold text-sky-400">
                  {selectedPlayer.wellness.recoveryPct}% · {selectedPlayer.wellness.sleepHours}h
                </p>
              </div>
              <div className="rounded-lg bg-[#0B1117] p-3 border border-white/6">
                <p className="text-slate-400">Maturation Stage</p>
                <p className="font-mono text-lg font-bold text-amber-400">{selectedPlayer.wellness.maturationStage}</p>
              </div>
              <div className="rounded-lg bg-[#0B1117] p-3 border border-white/6">
                <p className="text-slate-400">Load Status</p>
                <p className="font-mono text-lg font-bold text-white">{selectedPlayer.wellness.injuryStatus}</p>
              </div>
            </div>

            <div className="rounded-lg bg-[#0B1117] border border-white/10 p-4 text-xs">
              <p className="font-bold text-amber-400 mb-1 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                <span>Medical &amp; Return-to-Play Clearance</span>
              </p>
              {canSeeMedical ? (
                <p className="text-slate-200">{selectedPlayer.wellness.medicalNoteRestricted}</p>
              ) : (
                <p className="text-slate-500">
                  Restricted: Medical &amp; return-to-play records are accessible only to Sports Scientist, Academy Director, or Club Owner roles.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 6. SCOUTING & SENIOR TRANSITION PIPELINE */}
      {subModule === 'SCOUTING_PIPELINE' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Scouting Pipeline */}
          <div className="lg:col-span-6 rounded-xl bg-[#131D28] border border-white/8 p-5 flex flex-col gap-4">
            <h3 className="font-display text-2xl font-bold text-white">
              External Scouting &amp; Recruitment Pipeline
            </h3>

            {(role === 'SCOUT' || canEditAssessments) && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-[#0B1117] p-3 rounded-lg border border-white/8 text-xs">
                <input
                  type="text"
                  placeholder="Player Name"
                  value={scoutName}
                  onChange={(e) => setScoutName(e.target.value)}
                  className="px-2 py-1.5 rounded bg-[#131D28] border border-white/10 text-white"
                />
                <input
                  type="number"
                  min={10}
                  max={23}
                  value={scoutAge}
                  onChange={(e) => setScoutAge(Number(e.target.value))}
                  className="px-2 py-1.5 rounded bg-[#131D28] border border-white/10 text-white"
                />
                <select
                  value={scoutPos}
                  onChange={(e) => setScoutPos(e.target.value as PositionDetail)}
                  className="px-2 py-1.5 rounded bg-[#131D28] border border-white/10 text-white"
                >
                  {(Object.keys(POSITION_CRITERIA) as PositionDetail[]).map((pos) => (
                    <option key={pos} value={pos}>{pos}</option>
                  ))}
                </select>
                <div className="flex gap-1">
                  <input
                    type="text"
                    placeholder="Club"
                    value={scoutClub}
                    onChange={(e) => setScoutClub(e.target.value)}
                    className="w-full px-2 py-1.5 rounded bg-[#131D28] border border-white/10 text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!scoutName.trim()) return;
                      const target: ScoutProspect = {
                        id: nextId('sct'),
                        name: scoutName.trim(),
                        age: scoutAge,
                        position: scoutPos,
                        currentClub: scoutClub.trim() || 'Regional FC',
                        preferredFoot: 'Right',
                        stage: 'IDENTIFIED',
                        techSummary: 'Initial match video review positive.',
                        tactSummary: 'Requires live observation on positional transitions.',
                        physSummary: 'Good movement profile for age.',
                        strengths: 'Composure & scanning',
                        weaknesses: 'Pending baseline test',
                        recommendation: 'MONITOR',
                        history: ['Identified by Scouting Department'],
                        isDemoData: false,
                      };
                      onUpdatePlatform({
                        ...platform,
                        scoutTargets: [target, ...platform.scoutTargets],
                      });
                      setScoutName('');
                      setScoutClub('');
                      notify(`Added ${target.name} to Scouting Pipeline.`);
                    }}
                    className="px-2.5 py-1.5 rounded bg-emerald-500 text-slate-950 font-bold cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-3">
              {platform.scoutTargets.map((s) => {
                const idx = SCOUT_PIPELINE_STAGES.indexOf(s.stage);
                return (
                  <div key={s.id} className="rounded-lg bg-[#0B1117] border border-white/8 p-3.5 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-mono text-amber-400">{s.stage.replace(/_/g, ' ')} {s.isDemoData ? '· DEMO' : ''}</span>
                        <h4 className="font-display text-lg font-bold text-white">
                          {s.name} ({s.age}y · {s.position}) — {s.currentClub}
                        </h4>
                      </div>
                      {idx < SCOUT_PIPELINE_STAGES.length - 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const nextStage = SCOUT_PIPELINE_STAGES[idx + 1];
                            onUpdatePlatform({
                              ...platform,
                              scoutTargets: platform.scoutTargets.map((st) =>
                                st.id === s.id
                                  ? { ...st, stage: nextStage, history: [...st.history, `Moved to ${nextStage}`] }
                                  : st
                              ),
                            });
                            notify(`${s.name} advanced to ${nextStage.replace(/_/g, ' ')}.`);
                          }}
                          className="px-2.5 py-1.5 rounded bg-[#131D28] hover:bg-emerald-500 hover:text-slate-950 text-slate-200 font-semibold cursor-pointer"
                        >
                          Advance →
                        </button>
                      )}
                    </div>
                    <p className="text-slate-300">Strengths: {s.strengths} · Gaps: {s.weaknesses}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Senior-Team Transition & Human Technical Approval */}
          <div className="lg:col-span-6 rounded-xl bg-[#131D28] border border-white/8 p-5 flex flex-col gap-4">
            <div>
              <h3 className="font-display text-2xl font-bold text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-400" />
                <span>Senior-Team Transition &amp; Readiness</span>
              </h3>
              <p className="text-xs text-slate-400">
                Promotion to your {club.squad.length}/{MAX_FIRST_TEAM_SLOTS} First-Team Squad requires human Technical Director / Academy Director approval.
              </p>
            </div>

            <div className="space-y-3">
              {platform.players
                .filter((p) => p.age >= 17)
                .slice(0, 7)
                .map((p) => {
                  const snap = p.assessments[p.assessments.length - 1];
                  const isPromoted = p.seniorPipelineStatus === 'PROMOTED_FIRST_TEAM';
                  const squadFull = club.squad.length >= MAX_FIRST_TEAM_SLOTS;

                  return (
                    <div key={p.id} className="rounded-lg bg-[#0B1117] border border-white/8 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="font-mono text-[11px] text-amber-400">
                          {p.seniorPipelineStatus.replace(/_/g, ' ')} · Score {snap?.totalScore ?? 0}/100
                        </p>
                        <p className="text-sm font-bold text-white">
                          {p.name} ({p.age}y · {p.primaryPos} · {p.ageGroup})
                        </p>
                        <p className="text-slate-400">{p.coachObservations}</p>
                      </div>

                      {isPromoted ? (
                        <span className="text-emerald-400 font-bold">Promoted ({p.technicalApprovalBy})</span>
                      ) : (
                        <button
                          type="button"
                          disabled={!canApprovePromotion || squadFull}
                          onClick={() => {
                            onUpdatePlatform({
                              ...platform,
                              players: platform.players.map((pl) =>
                                pl.id === p.id
                                  ? {
                                      ...pl,
                                      seniorPipelineStatus: 'PROMOTED_FIRST_TEAM',
                                      technicalApprovalBy: ROLE_LABELS.find((r) => r.id === role)?.label,
                                    }
                                  : pl
                              ),
                            });
                            onPromoteToFirstTeam(p);
                            notify(`Approved promotion of ${p.name} to First-Team 17-man squad!`);
                          }}
                          className={`px-3 py-2 rounded-lg font-bold whitespace-nowrap ${
                            canApprovePromotion && !squadFull
                              ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                              : 'bg-[#131D28] text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {squadFull
                            ? '17/17 Squad Full'
                            : canApprovePromotion
                              ? 'Approve Promotion ($0)'
                              : 'TD Approval Required'}
                        </button>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* 7. STAFF & OPERATIONS */}
      {subModule === 'STAFF_OPS' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {platform.coaches.map((c) => (
            <div key={c.id} className="rounded-xl bg-[#131D28] border border-white/8 p-5 flex flex-col gap-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono text-amber-400">{c.qualification} {c.isDemoData ? '· DEMO DATA' : ''}</span>
                <span className="font-mono text-slate-300">{c.sessionsDelivered} Sessions Delivered</span>
              </div>
              <h4 className="font-display text-2xl font-bold text-white">{c.name}</h4>
              <p className="text-slate-300">{c.roleTitle} · Assigned: {c.assignedAgeGroup} · {c.experienceYears} yrs exp</p>
              <p className="text-slate-400">{c.responsibilities}</p>
              <p className="text-emerald-400 pt-1 border-t border-white/8">{c.consistencyNote}</p>
            </div>
          ))}
        </div>
      )}

      {/* 8. AI FOOTBALL INTELLIGENCE ASSISTANT (SERVER-SIDE GEMINI-4-HYDROGEN) */}
      {subModule === 'AI_ASSISTANT' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-xl bg-[#131D28] border border-white/10 p-5 flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <Bot className="w-5 h-5 text-amber-400" />
              <h3 className="font-display text-2xl font-bold text-white">
                AI Football Intelligence Assistant
              </h3>
            </div>
            <p className="text-xs text-slate-300">
              Grounded strictly in {club.name}&apos;s recorded 100-point player data, match logs, and coach notes. Distinguishes measured scores from observations and never fabricates results.
            </p>

            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-mono text-slate-400">Specialized AI Assistant Mode</span>
              <select
                value={assistantType}
                onChange={(e) => setAssistantType(e.target.value as AiAssistantType)}
                className="px-3 py-2 rounded-lg bg-[#0B1117] border border-white/10 text-xs text-white"
              >
                <option value="ACADEMY_DIRECTOR">Academy Director Assistant</option>
                <option value="PLAYER_DEVELOPMENT">Player Development Assistant</option>
                <option value="COACHING">Coaching &amp; Drills Assistant</option>
                <option value="MATCH_ANALYST">Match Analyst Assistant</option>
                <option value="SCOUTING">Scouting &amp; Recruitment Assistant</option>
                <option value="SPORTS_SCIENCE">Sports Science Assistant (Restricted)</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-mono text-slate-400">Focused Player Context</span>
              <select
                value={selectedPlayer?.id}
                onChange={(e) => {
                  const found = platform.players.find((p) => p.id === e.target.value);
                  if (found) loadPlayerIntoDraft(found);
                }}
                className="px-3 py-2 rounded-lg bg-[#0B1117] border border-white/10 text-xs text-white"
              >
                {platform.players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.ageGroup} · {p.primaryPos})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-mono text-slate-400">Quick Intelligence Prompts</span>
              {[
                `What are ${selectedPlayer?.name ?? 'this player'}'s three biggest weaknesses and which drills should they train this week?`,
                `Is ${selectedPlayer?.name ?? 'this player'} improving compared with the previous assessment, and what data is still missing?`,
                `Which players in our academy improved the most and who is progressing toward senior football?`,
                `Which external scouted targets match our squad requirements and require further observation?`,
              ].map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={aiLoading}
                  onClick={() => handleAskAi(prompt)}
                  className="text-left p-2.5 rounded-lg bg-[#0B1117] hover:bg-[#192634] border border-white/8 text-xs text-slate-200 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3 text-amber-400 inline mr-1.5" />
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 rounded-xl bg-[#131D28] border border-white/10 p-5 flex flex-col gap-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAskAi();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={aiQuestion}
                onChange={(e) => setAiQuestion(e.target.value)}
                placeholder="Ask about player weaknesses, training sessions, senior readiness, or scouting..."
                className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#0B1117] border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                disabled={aiLoading || !aiQuestion.trim()}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:bg-slate-700 text-slate-950 font-bold text-xs cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{aiLoading ? 'Analysing...' : 'Ask AI'}</span>
              </button>
            </form>

            {aiError && (
              <div className="rounded-lg bg-rose-500/15 border border-rose-500/40 p-3.5 text-xs text-rose-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Assistant Request Error</p>
                  <p className="mt-0.5">{aiError}</p>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-3 max-h-[460px] overflow-y-auto">
              {aiHistory.length === 0 ? (
                <div className="rounded-lg bg-[#0B1117] border border-dashed border-white/10 p-8 text-center text-xs text-slate-400">
                  <Eye className="w-6 h-6 text-slate-500 mx-auto mb-2" />
                  Select a prompt on the left or ask any football development question backed by your club&apos;s recorded data.
                </div>
              ) : (
                aiHistory.map((item, i) => (
                  <div key={i} className="rounded-lg bg-[#0B1117] border border-white/10 p-4 flex flex-col gap-2">
                    <div className="flex items-center justify-between text-[11px] font-mono text-amber-400">
                      <span>Q: {item.question}</span>
                      <span className="text-slate-500">{item.model} · {item.timestamp}</span>
                    </div>
                    <div className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
                      {item.answer}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
