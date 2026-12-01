import type {
  Club,
  ClubKitSet,
  CrestId,
  FacilityKey,
  Fixture,
  FormationId,
  KitPattern,
  Player,
  PlayerTrait,
  Position,
  PublicSponsorBranding,
  SpendBreakdown,
  SponsorDeal,
  StaffMember,
} from '../types/game.ts';

export const KIT_PATTERNS: { id: KitPattern; label: string }[] = [
  { id: 'STRIPES', label: 'Vertical Stripes' },
  { id: 'HOOPS', label: 'Classic Hoops' },
  { id: 'SASH', label: 'Diagonal Sash' },
  { id: 'SLEEVES', label: 'Contrast Sleeves' },
  { id: 'HALVES', label: 'Split Halves' },
  { id: 'SOLID', label: 'Clean Solid' },
];

export function getDefaultClubKits(
  primaryColor: string,
  secondaryColor: string,
  patternHint: KitPattern = 'STRIPES'
): ClubKitSet {
  const isLightPrimary =
    /^#(F|E|D)/i.test(primaryColor) || primaryColor.toUpperCase() === '#EAB308';
  const awayPrimary = isLightPrimary ? '#0F172A' : '#F8FAFC';
  const awaySecondary = primaryColor;
  return {
    home: {
      primaryColor: primaryColor || '#10B981',
      secondaryColor: secondaryColor || '#0B1117',
      accentColor: '#FBBF24',
      pattern: patternHint,
      collar: 'V_NECK',
      crestPlacement: 'LEFT',
    },
    away: {
      primaryColor: awayPrimary,
      secondaryColor: awaySecondary,
      accentColor: secondaryColor || '#10B981',
      pattern: 'SASH',
      collar: 'CREW',
      crestPlacement: 'LEFT',
    },
  };
}

export function getClubSponsorBranding(club: Club): PublicSponsorBranding {
  const kitDeal = club.sponsors?.find((s) => s.category === 'Kit Partner')?.name ?? club.sponsorBranding?.kit;
  const stadiumDeal =
    club.sponsors?.find((s) => s.category === 'Stadium Naming')?.name ?? club.sponsorBranding?.stadium;
  const sleeveDeal =
    club.sponsors?.find((s) => s.category === 'Sleeve & Media')?.name ?? club.sponsorBranding?.sleeve;
  return {
    ...(kitDeal ? { kit: kitDeal } : {}),
    ...(stadiumDeal ? { stadium: stadiumDeal } : {}),
    ...(sleeveDeal ? { sleeve: sleeveDeal } : {}),
  };
}

export const MAX_FIRST_TEAM_SLOTS = 17;
export const MAX_ACADEMY_SLOTS = 6;
export const MAX_STAFF_SLOTS = 5;

export const CREST_IMAGE_PRESETS = {
  CRIMSON_KINGS: '/assets/aistudio/image_8d40bd42.png',
  APEX_ROVERS: '/assets/aistudio/image_00455669.png',
  RAPID_FC: '/assets/aistudio/image_41220ac9.png',
} as const;

export function emptySpendBreakdown(): SpendBreakdown {
  return {
    salary: 0,
    infrastructure: 0,
    training: 0,
    transfers: 0,
    staff: 0,
    scouting: 0,
  };
}

export function emptyAcademyEarnings() {
  return {
    sales: 0,
    loans: 0,
    grants: 0,
  };
}

export const INVESTMENT_PACKAGES = [
  {
    id: 'inv_emergency',
    title: 'Emergency Board Rescue',
    amount: 3.5,
    equityCost: 0.0,
    minBudgetThreshold: 1.5,
    description: 'Zero-equity board rescue fund unlocked whenever your club cash falls below $1.5M.',
  },
  {
    id: 'inv_angel',
    title: 'Angel Sports Investor',
    amount: 6.5,
    equityCost: 0.08,
    minBudgetThreshold: 999,
    description: 'Immediate $6.5M capital injection in exchange for an 8% matchday ticket share.',
  },
  {
    id: 'inv_venture',
    title: 'Global Equity Syndicate',
    amount: 12.0,
    equityCost: 0.15,
    minBudgetThreshold: 999,
    description: 'Major $12.0M expansion fund for stadium/transfers (15% matchday ticket share).',
  },
] as const;

export interface FormationSlot {
  slotIndex: number;
  role: Position;
  label: string;
  x: number;
  y: number;
}

export const FORMATIONS: Record<FormationId, { name: string; description: string; isBold?: boolean; slots: FormationSlot[] }> = {
  '4-4-2': {
    name: '4-4-2 Classic',
    description: 'Balanced twin-striker setup with solid midfield banks.',
    slots: [
      { slotIndex: 0, role: 'GK', label: 'GK', x: 50, y: 90 },
      { slotIndex: 1, role: 'DEF', label: 'LB', x: 16, y: 72 },
      { slotIndex: 2, role: 'DEF', label: 'CB', x: 38, y: 74 },
      { slotIndex: 3, role: 'DEF', label: 'CB', x: 62, y: 74 },
      { slotIndex: 4, role: 'DEF', label: 'RB', x: 84, y: 72 },
      { slotIndex: 5, role: 'MID', label: 'LM', x: 16, y: 46 },
      { slotIndex: 6, role: 'MID', label: 'CM', x: 39, y: 49 },
      { slotIndex: 7, role: 'MID', label: 'CM', x: 61, y: 49 },
      { slotIndex: 8, role: 'MID', label: 'RM', x: 84, y: 46 },
      { slotIndex: 9, role: 'FWD', label: 'ST', x: 38, y: 20 },
      { slotIndex: 10, role: 'FWD', label: 'ST', x: 62, y: 20 },
    ],
  },
  '4-3-3': {
    name: '4-3-3 Wing Play',
    description: 'High-width front three designed for pressing and flank attacks.',
    slots: [
      { slotIndex: 0, role: 'GK', label: 'GK', x: 50, y: 90 },
      { slotIndex: 1, role: 'DEF', label: 'LB', x: 16, y: 72 },
      { slotIndex: 2, role: 'DEF', label: 'CB', x: 38, y: 74 },
      { slotIndex: 3, role: 'DEF', label: 'CB', x: 62, y: 74 },
      { slotIndex: 4, role: 'DEF', label: 'RB', x: 84, y: 72 },
      { slotIndex: 5, role: 'MID', label: 'CM', x: 28, y: 48 },
      { slotIndex: 6, role: 'MID', label: 'CDM', x: 50, y: 55 },
      { slotIndex: 7, role: 'MID', label: 'CM', x: 72, y: 48 },
      { slotIndex: 8, role: 'FWD', label: 'LW', x: 20, y: 22 },
      { slotIndex: 9, role: 'FWD', label: 'ST', x: 50, y: 16 },
      { slotIndex: 10, role: 'FWD', label: 'RW', x: 80, y: 22 },
    ],
  },
  '4-2-3-1': {
    name: '4-2-3-1 Control',
    description: 'Double pivot shielding a creative #10 behind the lone striker.',
    slots: [
      { slotIndex: 0, role: 'GK', label: 'GK', x: 50, y: 90 },
      { slotIndex: 1, role: 'DEF', label: 'LB', x: 16, y: 72 },
      { slotIndex: 2, role: 'DEF', label: 'CB', x: 38, y: 74 },
      { slotIndex: 3, role: 'DEF', label: 'CB', x: 62, y: 74 },
      { slotIndex: 4, role: 'DEF', label: 'RB', x: 84, y: 72 },
      { slotIndex: 5, role: 'MID', label: 'CDM', x: 37, y: 56 },
      { slotIndex: 6, role: 'MID', label: 'CDM', x: 63, y: 56 },
      { slotIndex: 7, role: 'MID', label: 'LAM', x: 22, y: 36 },
      { slotIndex: 8, role: 'MID', label: 'CAM', x: 50, y: 34 },
      { slotIndex: 9, role: 'MID', label: 'RAM', x: 78, y: 36 },
      { slotIndex: 10, role: 'FWD', label: 'ST', x: 50, y: 16 },
    ],
  },
  '3-5-2': {
    name: '3-5-2 Midfield Overload',
    description: 'Back three with relentless wingbacks and midfield dominance.',
    isBold: true,
    slots: [
      { slotIndex: 0, role: 'GK', label: 'GK', x: 50, y: 90 },
      { slotIndex: 1, role: 'DEF', label: 'CB', x: 26, y: 73 },
      { slotIndex: 2, role: 'DEF', label: 'CB', x: 50, y: 75 },
      { slotIndex: 3, role: 'DEF', label: 'CB', x: 74, y: 73 },
      { slotIndex: 4, role: 'MID', label: 'LWB', x: 14, y: 50 },
      { slotIndex: 5, role: 'MID', label: 'CM', x: 36, y: 50 },
      { slotIndex: 6, role: 'MID', label: 'CAM', x: 50, y: 38 },
      { slotIndex: 7, role: 'MID', label: 'CM', x: 64, y: 50 },
      { slotIndex: 8, role: 'MID', label: 'RWB', x: 86, y: 50 },
      { slotIndex: 9, role: 'FWD', label: 'ST', x: 37, y: 18 },
      { slotIndex: 10, role: 'FWD', label: 'ST', x: 63, y: 18 },
    ],
  },
  '3-4-3': {
    name: '3-4-3 Total Attack',
    description: 'High-risk, high-reward aggressive setup. Unlocks Maverick Tactics bonus on wins.',
    isBold: true,
    slots: [
      { slotIndex: 0, role: 'GK', label: 'GK', x: 50, y: 90 },
      { slotIndex: 1, role: 'DEF', label: 'CB', x: 26, y: 74 },
      { slotIndex: 2, role: 'DEF', label: 'CB', x: 50, y: 76 },
      { slotIndex: 3, role: 'DEF', label: 'CB', x: 74, y: 74 },
      { slotIndex: 4, role: 'MID', label: 'LM', x: 16, y: 47 },
      { slotIndex: 5, role: 'MID', label: 'CM', x: 40, y: 50 },
      { slotIndex: 6, role: 'MID', label: 'CM', x: 60, y: 50 },
      { slotIndex: 7, role: 'MID', label: 'RM', x: 84, y: 47 },
      { slotIndex: 8, role: 'FWD', label: 'LW', x: 20, y: 22 },
      { slotIndex: 9, role: 'FWD', label: 'ST', x: 50, y: 16 },
      { slotIndex: 10, role: 'FWD', label: 'RW', x: 80, y: 22 },
    ],
  },
  '5-3-2': {
    name: '5-3-2 Iron Counter',
    description: 'Ultra-disciplined 5-man defense built to frustrate giants and counter.',
    isBold: true,
    slots: [
      { slotIndex: 0, role: 'GK', label: 'GK', x: 50, y: 90 },
      { slotIndex: 1, role: 'DEF', label: 'LWB', x: 13, y: 67 },
      { slotIndex: 2, role: 'DEF', label: 'CB', x: 31, y: 74 },
      { slotIndex: 3, role: 'DEF', label: 'CB', x: 50, y: 76 },
      { slotIndex: 4, role: 'DEF', label: 'CB', x: 69, y: 74 },
      { slotIndex: 5, role: 'DEF', label: 'RWB', x: 87, y: 67 },
      { slotIndex: 6, role: 'MID', label: 'CM', x: 30, y: 48 },
      { slotIndex: 7, role: 'MID', label: 'CM', x: 50, y: 52 },
      { slotIndex: 8, role: 'MID', label: 'CM', x: 70, y: 48 },
      { slotIndex: 9, role: 'FWD', label: 'ST', x: 38, y: 20 },
      { slotIndex: 10, role: 'FWD', label: 'ST', x: 62, y: 20 },
    ],
  },
};

export const CREST_OPTIONS: { id: CrestId; label: string }[] = [
  { id: 'shield', label: 'Bastion Shield' },
  { id: 'crown', label: 'Royal Crown' },
  { id: 'bolt', label: 'Strike Bolt' },
  { id: 'flame', label: 'Phoenix Flame' },
  { id: 'eagle', label: 'Sky Eagle' },
  { id: 'star', label: 'North Star' },
  { id: 'anchor', label: 'Harbor Anchor' },
  { id: 'diamond', label: 'Apex Diamond' },
];

export const CLUB_COLORS = [
  { name: 'Emerald', primary: '#10B981', secondary: '#064E3B' },
  { name: 'Crimson', primary: '#EF4444', secondary: '#7F1D1D' },
  { name: 'Royal Blue', primary: '#3B82F6', secondary: '#1E3A8A' },
  { name: 'Amber Gold', primary: '#F59E0B', secondary: '#78350F' },
  { name: 'Violet', primary: '#8B5CF6', secondary: '#4C1D95' },
  { name: 'Cyan', primary: '#06B6D4', secondary: '#164E63' },
  { name: 'Rose', primary: '#F43F5E', secondary: '#881337' },
  { name: 'Lime', primary: '#84CC16', secondary: '#365314' },
];

export const FACILITY_META: Record<
  FacilityKey,
  {
    name: string;
    shortDesc: string;
    upgradeCosts: number[];
    levelEffect: (lvl: number) => string;
  }
> = {
  stadium: {
    name: 'Stadium & Stands',
    shortDesc: 'Expands matchday seating capacity, ticket income, and home crowd advantage.',
    upgradeCosts: [4.5, 9.0, 16.0, 26.0],
    levelEffect: (lvl) => `${(5000 * Math.pow(1.85, lvl - 1)).toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ',')} Seats · +${(lvl - 1) * 1.5}% Home Edge`,
  },
  training: {
    name: 'Training Complex',
    shortDesc: 'Accelerates player OVR growth between seasons and sharpens matchday form.',
    upgradeCosts: [3.5, 7.5, 13.5, 22.0],
    levelEffect: (lvl) => `+${lvl} Season Growth Factor · +${(lvl - 1) * 1} Squad Sharpness`,
  },
  academy: {
    name: 'Youth Academy',
    shortDesc: 'Produces higher-potential homegrown wonderkids at the end of every season.',
    upgradeCosts: [3.0, 6.5, 12.0, 20.0],
    levelEffect: (lvl) => `${58 + lvl * 3}–${68 + lvl * 4} Potential Youth Intake`,
  },
  medical: {
    name: 'Medical & Recovery Wing',
    shortDesc: 'Reduces match stamina drain and speeds up squad recovery between fixtures.',
    upgradeCosts: [2.8, 6.0, 10.5, 18.0],
    levelEffect: (lvl) => `+${10 + lvl * 4}% Stamina Recovery per Matchweek`,
  },
  fanzone: {
    name: 'Fan Zone & Hospitality',
    shortDesc: 'Multiplies matchday commercial sales and unlocks prestige stadium sponsors.',
    upgradeCosts: [3.2, 6.8, 12.5, 21.0],
    levelEffect: (lvl) => `+$${(0.25 * lvl).toFixed(2)}M Matchday Merch Bonus`,
  },
};

const FIRST_NAMES = [
  'Lucas', 'Mateo', 'Julian', 'Kieran', 'Thiago', 'Rafael', 'Noah', 'Soren',
  'Enzo', 'Callum', 'Marco', 'Hugo', 'Tariq', 'Darius', 'Leo', 'Kai',
  'Samir', 'Victor', 'Gavin', 'Tomas', 'Bastian', 'Emil', 'Ibrahim', 'Nico',
  'Pedro', 'Rory', 'Owen', 'Luka', 'Axel', 'Youssef', 'Adrian', 'Finn',
  'Dani', 'Koji', 'Bruno', 'Zane', 'Ivan', 'Henrik', 'Milo', 'Stefan',
];

const LAST_NAMES = [
  'Silva', 'Vance', 'Moretti', 'Lindqvist', 'Alvarez', 'Kovacs', 'Okafor', 'Dubois',
  'Reyes', 'Bauer', 'Nakamura', 'Sterling', 'Costa', 'Novak', 'Diallo', 'Mercer',
  'Santos', 'Vermeer', 'Petrov', 'Solano', 'Haddad', 'Gallagher', 'Mendes', 'Berg',
  'Sato', 'Keller', 'Navarro', 'Romano', 'Ferreira', 'Lindstrom', 'Diaz', 'Arias',
  'Molina', 'Volkov', 'Kante', 'Jensen', 'Ramos', 'Nunez', 'Bianchi', 'Valdez',
];

const NATIONALITIES = [
  'ENG', 'ESP', 'BRA', 'ARG', 'FRA', 'GER', 'POR', 'NED',
  'ITA', 'JPN', 'BEL', 'CRO', 'NOR', 'MAR', 'USA', 'KOR',
];

const TRAITS: PlayerTrait[] = [
  'Clinical Finisher',
  'Playmaker',
  'Defensive Wall',
  'Speedster',
  'Wonderkid',
  'Captain',
  'Set-Piece Ace',
  'Workhorse',
];

let uidCounter = 100;
export function nextId(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter}`;
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function calculatePlayerValue(ovr: number, age: number, potential: number): number {
  const base = Math.pow(Math.max(1, ovr - 48), 1.78) * 0.032;
  const ageFactor = age <= 21 ? 1.38 : age <= 25 ? 1.2 : age <= 29 ? 1.0 : 0.65;
  const potBonus = Math.max(0, potential - ovr) * 0.14;
  return Number(Math.max(0.35, base * ageFactor + potBonus).toFixed(2));
}

export function calculatePlayerWage(ovr: number): number {
  return Number(Math.max(0.02, Math.pow(Math.max(1, ovr - 50), 1.35) * 0.0045).toFixed(3));
}

export function generatePlayer(
  position: Position,
  ovrTarget: number,
  options?: { ageMin?: number; ageMax?: number; potentialBoost?: number; isYouth?: boolean }
): Player {
  const age = randInt(options?.ageMin ?? 18, options?.ageMax ?? 31);
  const ovr = Math.max(52, Math.min(94, ovrTarget + randInt(-2, 2)));
  const maxPotBump = age <= 21 ? randInt(8, 17) : age <= 25 ? randInt(3, 8) : randInt(0, 2);
  const potential = Math.min(
    96,
    Math.max(ovr, ovr + maxPotBump + (options?.potentialBoost ?? 0))
  );

  const statVariance = () => randInt(-6, 6);
  const pace = Math.max(40, Math.min(97, ovr + (position === 'FWD' || position === 'DEF' ? 4 : 0) + statVariance()));
  const shooting = Math.max(
    30,
    Math.min(
      97,
      ovr + (position === 'FWD' ? 7 : position === 'MID' ? 0 : -15) + statVariance()
    )
  );
  const passing = Math.max(
    40,
    Math.min(
      97,
      ovr + (position === 'MID' ? 7 : position === 'GK' ? -8 : -2) + statVariance()
    )
  );
  const defending = Math.max(
    28,
    Math.min(
      97,
      ovr + (position === 'DEF' || position === 'GK' ? 7 : position === 'MID' ? -4 : -20) + statVariance()
    )
  );
  const physical = Math.max(42, Math.min(96, ovr + statVariance()));

  const traitPool: PlayerTrait[] =
    age <= 20
      ? ['Wonderkid', 'Speedster', 'Workhorse']
      : position === 'FWD'
        ? ['Clinical Finisher', 'Speedster', 'Set-Piece Ace']
        : position === 'MID'
          ? ['Playmaker', 'Workhorse', 'Set-Piece Ace', 'Captain']
          : ['Defensive Wall', 'Captain', 'Workhorse'];

  return {
    id: nextId('plr'),
    name: `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
    nationality: pick(NATIONALITIES),
    age,
    position,
    ovr,
    potential,
    pace,
    shooting,
    passing,
    defending,
    physical,
    value: calculatePlayerValue(ovr, age, potential),
    wage: calculatePlayerWage(ovr),
    stamina: randInt(88, 100),
    form: randInt(0, 2),
    goals: 0,
    assists: 0,
    cleanSheets: 0,
    matchesPlayed: 0,
    trait: pick(traitPool.length ? traitPool : TRAITS),
    ...(options?.isYouth ? { isYouthGraduate: true } : {}),
  };
}

export function autoPickStartingXI(squad: Player[], formation: FormationId): string[] {
  const slots = FORMATIONS[formation].slots;
  const available = [...squad];
  const selected: string[] = [];

  for (const slot of slots) {
    available.sort((a, b) => {
      const aMatch = a.position === slot.role ? 12 : 0;
      const bMatch = b.position === slot.role ? 12 : 0;
      const aScore = a.ovr + aMatch + a.stamina * 0.05;
      const bScore = b.ovr + bMatch + b.stamina * 0.05;
      return bScore - aScore;
    });
    const chosen = available.shift();
    if (chosen) {
      selected.push(chosen.id);
    }
  }
  return selected;
}

export function generateStarterSquad(baseOvr = 62): Player[] {
  const blueprint: { pos: Position; ovrOffset: number; ageMin: number; ageMax: number }[] = [
    { pos: 'GK', ovrOffset: 1, ageMin: 22, ageMax: 28 },
    { pos: 'GK', ovrOffset: -3, ageMin: 18, ageMax: 22 },
    { pos: 'DEF', ovrOffset: 2, ageMin: 23, ageMax: 29 },
    { pos: 'DEF', ovrOffset: 1, ageMin: 21, ageMax: 26 },
    { pos: 'DEF', ovrOffset: 0, ageMin: 19, ageMax: 24 },
    { pos: 'DEF', ovrOffset: -1, ageMin: 20, ageMax: 27 },
    { pos: 'DEF', ovrOffset: -2, ageMin: 18, ageMax: 21 },
    { pos: 'MID', ovrOffset: 3, ageMin: 22, ageMax: 27 },
    { pos: 'MID', ovrOffset: 1, ageMin: 20, ageMax: 25 },
    { pos: 'MID', ovrOffset: 0, ageMin: 18, ageMax: 21 },
    { pos: 'MID', ovrOffset: -1, ageMin: 24, ageMax: 29 },
    { pos: 'FWD', ovrOffset: 3, ageMin: 21, ageMax: 27 },
    { pos: 'FWD', ovrOffset: 1, ageMin: 19, ageMax: 23 },
    { pos: 'FWD', ovrOffset: -1, ageMin: 18, ageMax: 21 },
    { pos: 'FWD', ovrOffset: -2, ageMin: 22, ageMax: 28 },
  ];

  return blueprint.map((b) =>
    generatePlayer(b.pos, baseOvr + b.ovrOffset, {
      ageMin: b.ageMin,
      ageMax: b.ageMax,
      isYouth: b.ageMax <= 21 && Math.random() < 0.5,
    })
  );
}

export function generateStarterAcademy(academyLevel = 1): Player[] {
  const positions: Position[] = ['MID', 'FWD'];
  return positions.map((pos) =>
    generatePlayer(pos, 54 + academyLevel * 2, {
      ageMin: 16,
      ageMax: 18,
      potentialBoost: 6 + academyLevel * 2,
      isYouth: true,
    })
  );
}

export function generateTransferMarket(season: number): Player[] {
  const positions: Position[] = [
    'GK', 'GK', 'GK',
    'DEF', 'DEF', 'DEF', 'DEF', 'DEF', 'DEF', 'DEF',
    'MID', 'MID', 'MID', 'MID', 'MID', 'MID', 'MID', 'MID',
    'FWD', 'FWD', 'FWD', 'FWD', 'FWD', 'FWD', 'FWD',
  ];
  const seasonBoost = Math.min(10, (season - 1) * 2);

  return positions.map((pos, idx) => {
    if (idx % 5 === 0) {
      return generatePlayer(pos, 64 + seasonBoost, { ageMin: 17, ageMax: 20, potentialBoost: 6 });
    }
    if (idx % 4 === 0) {
      return generatePlayer(pos, 76 + seasonBoost, { ageMin: 22, ageMax: 28 });
    }
    if (idx % 3 === 0) {
      return generatePlayer(pos, 71 + seasonBoost, { ageMin: 28, ageMax: 33 });
    }
    return generatePlayer(pos, 68 + seasonBoost, { ageMin: 20, ageMax: 27 });
  });
}

export const SPONSOR_CATALOG: SponsorDeal[] = [
  {
    id: 'sp_kit_1',
    name: 'Veloce Sportswear',
    category: 'Kit Partner',
    tier: 1,
    signingBonus: 1.5,
    perMatchIncome: 0.35,
    objectiveType: 'GOALS_15',
    objectiveLabel: 'Score 15+ League Goals',
    objectiveTarget: 15,
    objectiveBonus: 2.5,
    minStadiumLevel: 1,
  },
  {
    id: 'sp_kit_2',
    name: 'Nordic Apex Apparel',
    category: 'Kit Partner',
    tier: 2,
    signingBonus: 2.8,
    perMatchIncome: 0.65,
    objectiveType: 'TOP_2',
    objectiveLabel: 'Finish Top 2 in League',
    objectiveTarget: 2,
    objectiveBonus: 4.5,
    minStadiumLevel: 2,
  },
  {
    id: 'sp_kit_3',
    name: 'Aurelia Global Kits',
    category: 'Kit Partner',
    tier: 3,
    signingBonus: 5.0,
    perMatchIncome: 1.15,
    objectiveType: 'BEAT_BROTHER',
    objectiveLabel: 'Win a Brother Derby Match',
    objectiveTarget: 1,
    objectiveBonus: 6.0,
    minStadiumLevel: 3,
  },
  {
    id: 'sp_stad_1',
    name: 'Metro Bank Arena',
    category: 'Stadium Naming',
    tier: 1,
    signingBonus: 1.8,
    perMatchIncome: 0.4,
    objectiveType: 'CLEAN_SHEETS_3',
    objectiveLabel: 'Keep 3+ Clean Sheets',
    objectiveTarget: 3,
    objectiveBonus: 2.8,
    minStadiumLevel: 1,
  },
  {
    id: 'sp_stad_2',
    name: 'Titan Energy Park',
    category: 'Stadium Naming',
    tier: 2,
    signingBonus: 3.4,
    perMatchIncome: 0.75,
    objectiveType: 'GOALS_15',
    objectiveLabel: 'Score 15+ League Goals',
    objectiveTarget: 15,
    objectiveBonus: 4.0,
    minStadiumLevel: 2,
  },
  {
    id: 'sp_stad_3',
    name: 'Crown Airways Dome',
    category: 'Stadium Naming',
    tier: 3,
    signingBonus: 6.2,
    perMatchIncome: 1.35,
    objectiveType: 'TOP_2',
    objectiveLabel: 'Finish Top 2 in League',
    objectiveTarget: 2,
    objectiveBonus: 7.5,
    minStadiumLevel: 4,
  },
  {
    id: 'sp_med_1',
    name: 'Pulse Stream Media',
    category: 'Sleeve & Media',
    tier: 1,
    signingBonus: 1.2,
    perMatchIncome: 0.3,
    objectiveType: 'MAVERICK_3',
    objectiveLabel: 'Earn 3+ Maverick Awards',
    objectiveTarget: 3,
    objectiveBonus: 3.2,
    minStadiumLevel: 1,
  },
  {
    id: 'sp_med_2',
    name: 'Kinetix Sports Drink',
    category: 'Sleeve & Media',
    tier: 2,
    signingBonus: 2.4,
    perMatchIncome: 0.55,
    objectiveType: 'BEAT_BROTHER',
    objectiveLabel: 'Win a Brother Derby Match',
    objectiveTarget: 1,
    objectiveBonus: 4.2,
    minStadiumLevel: 2,
  },
  {
    id: 'sp_med_3',
    name: 'Stratos Prime Tech',
    category: 'Sleeve & Media',
    tier: 3,
    signingBonus: 4.5,
    perMatchIncome: 0.95,
    objectiveType: 'MAVERICK_3',
    objectiveLabel: 'Earn 3+ Maverick Awards',
    objectiveTarget: 3,
    objectiveBonus: 6.5,
    minStadiumLevel: 3,
  },
];

export const STAFF_CATALOG: StaffMember[] = [
  { id: 'st_hc_1', role: 'HEAD_COACH', name: 'Gareth Bellamy Jr.', level: 1, hireCost: 0.8, salaryPerMatch: 0.05, specialty: 'Grassroots Basics', bonusDescription: '+1 Matchday Tactical Rating' },
  { id: 'st_hc_2', role: 'HEAD_COACH', name: 'Carlos Mendoza', level: 2, hireCost: 2.4, salaryPerMatch: 0.12, specialty: 'Possession Drill', bonusDescription: '+2 Matchday Tactical Rating & +10% Growth' },
  { id: 'st_hc_3', role: 'HEAD_COACH', name: 'Jurgen Becker', level: 3, hireCost: 5.5, salaryPerMatch: 0.24, specialty: 'Counter-Press', bonusDescription: '+4 Matchday Tactical Rating & +20% Growth' },
  { id: 'st_hc_4', role: 'HEAD_COACH', name: 'Elena Rossi', level: 4, hireCost: 9.5, salaryPerMatch: 0.4, specialty: 'Master Tactician', bonusDescription: '+6 Matchday Tactical Rating & +35% Growth' },
  { id: 'st_hc_5', role: 'HEAD_COACH', name: 'Peppe Valenti', level: 5, hireCost: 16.0, salaryPerMatch: 0.65, specialty: 'Dynasty Architect', bonusDescription: '+8 Matchday Tactical Rating & +50% Growth' },

  { id: 'st_cs_1', role: 'CHIEF_SCOUT', name: 'Samir Patel', level: 1, hireCost: 0.7, salaryPerMatch: 0.04, specialty: 'Regional Network', bonusDescription: '3% Transfer Negotiation Discount' },
  { id: 'st_cs_2', role: 'CHIEF_SCOUT', name: 'Claire Moreau', level: 2, hireCost: 2.1, salaryPerMatch: 0.1, specialty: 'Wonderkid Finder', bonusDescription: '7% Transfer Discount & +1 Youth Potential' },
  { id: 'st_cs_3', role: 'CHIEF_SCOUT', name: 'Henrik Solberg', level: 3, hireCost: 4.8, salaryPerMatch: 0.2, specialty: 'Global Dossier', bonusDescription: '12% Transfer Discount & +2 Youth Potential' },
  { id: 'st_cs_4', role: 'CHIEF_SCOUT', name: 'Mateo Silva', level: 4, hireCost: 8.5, salaryPerMatch: 0.35, specialty: 'Hidden Gems', bonusDescription: '18% Transfer Discount & +3 Youth Potential' },

  { id: 'st_md_1', role: 'MEDICAL_DIRECTOR', name: 'Dr. Hannah Brooks', level: 1, hireCost: 0.6, salaryPerMatch: 0.04, specialty: 'Physio Unit', bonusDescription: '+4% Stamina Recovery per Week' },
  { id: 'st_md_2', role: 'MEDICAL_DIRECTOR', name: 'Dr. Kenji Sato', level: 2, hireCost: 1.9, salaryPerMatch: 0.09, specialty: 'Sports Science', bonusDescription: '+8% Stamina Recovery & -15% Fatigue Drain' },
  { id: 'st_md_3', role: 'MEDICAL_DIRECTOR', name: 'Dr. Nadia Vance', level: 3, hireCost: 4.5, salaryPerMatch: 0.18, specialty: 'Cryo & Bio Lab', bonusDescription: '+14% Stamina Recovery & -30% Fatigue Drain' },

  { id: 'st_cd_1', role: 'COMMERCIAL_DIRECTOR', name: 'Marcus Chen', level: 1, hireCost: 0.8, salaryPerMatch: 0.04, specialty: 'Local Deals', bonusDescription: '+10% Matchday Ticket & Sponsor Yield' },
  { id: 'st_cd_2', role: 'COMMERCIAL_DIRECTOR', name: 'Sofia Lind', level: 2, hireCost: 2.5, salaryPerMatch: 0.11, specialty: 'Brand Expansion', bonusDescription: '+22% Matchday Ticket & Sponsor Yield' },
  { id: 'st_cd_3', role: 'COMMERCIAL_DIRECTOR', name: 'Devon Sterling', level: 3, hireCost: 5.5, salaryPerMatch: 0.22, specialty: 'Global Broadcast', bonusDescription: '+35% Matchday Ticket & Sponsor Yield' },

  { id: 'st_ad_1', role: 'ACADEMY_DIRECTOR', name: 'Owen Gallagher', level: 1, hireCost: 0.75, salaryPerMatch: 0.04, specialty: 'Defensive Pillars (70 Dev)', bonusDescription: 'Dev Rating 70 · +$0.35M Biweekly Grant · +10% Youth Value', youthRating: 70, preferredPosition: 'DEF' },
  { id: 'st_ad_2', role: 'ACADEMY_DIRECTOR', name: 'Amina Diallo', level: 2, hireCost: 1.9, salaryPerMatch: 0.09, specialty: 'Forward Finishing (78 Dev)', bonusDescription: 'Dev Rating 78 · +$0.70M Biweekly Grant · +20% Sale Fees', youthRating: 78, preferredPosition: 'FWD' },
  { id: 'st_ad_3', role: 'ACADEMY_DIRECTOR', name: 'Lukas Vermeer', level: 3, hireCost: 3.8, salaryPerMatch: 0.16, specialty: 'Total Playmaking (85 Dev)', bonusDescription: 'Dev Rating 85 · +$1.05M Biweekly Grant · +2 OVR Training Boost', youthRating: 85, preferredPosition: 'MID' },
  { id: 'st_ad_4', role: 'ACADEMY_DIRECTOR', name: 'Ricardo Alcantara', level: 4, hireCost: 7.0, salaryPerMatch: 0.28, specialty: 'Wonderkid Pipeline (91 Dev)', bonusDescription: 'Dev Rating 91 · +$1.40M Biweekly Grant · +35% Sale & Loan Fees', youthRating: 91, preferredPosition: 'FWD' },
  { id: 'st_ad_5', role: 'ACADEMY_DIRECTOR', name: 'Dr. Clara Lindqvist', level: 5, hireCost: 12.0, salaryPerMatch: 0.45, specialty: 'Golden Generation (97 Dev)', bonusDescription: 'Dev Rating 97 · +$1.85M Biweekly Grant · +50% Academy Profits', youthRating: 97, preferredPosition: 'MID' },
];

const AI_CLUB_TEMPLATES = [
  { name: 'Ironclad Athletic', code: 'ICA', primary: '#64748B', secondary: '#1E293B', crest: 'anchor' as CrestId, stadium: 'Foundry Park' },
  { name: 'Valiant United', code: 'VAL', primary: '#F97316', secondary: '#7C2D12', crest: 'flame' as CrestId, stadium: 'Ember Ground' },
  { name: 'Northbridge Rovers', code: 'NBR', primary: '#14B8A6', secondary: '#134E4A', crest: 'eagle' as CrestId, stadium: 'Rivergate Arena' },
  { name: 'Solaris FC', code: 'SOL', primary: '#EAB308', secondary: '#713F12', crest: 'star' as CrestId, stadium: 'Suncrest Bowl' },
  { name: 'Vanguard Albion', code: 'VAN', primary: '#6366F1', secondary: '#312E81', crest: 'diamond' as CrestId, stadium: 'Citadel Field' },
  { name: 'Mercia Wanderers', code: 'MER', primary: '#EC4899', secondary: '#831843', crest: 'crown' as CrestId, stadium: 'Crown Meadow' },
];

export function createAiClubs(count: number, baseOvr = 63): Club[] {
  return AI_CLUB_TEMPLATES.slice(0, count).map((tpl, idx) => {
    const formation: FormationId = (['4-4-2', '4-3-3', '4-2-3-1', '5-3-2', '3-5-2', '4-4-2'] as FormationId[])[idx % 6];
    const squad = generateStarterSquad(baseOvr + (idx % 2));
    return {
      id: `ai_${idx + 1}`,
      isHuman: false,
      ownerName: 'AI Manager',
      name: tpl.name,
      shortCode: tpl.code,
      primaryColor: tpl.primary,
      secondaryColor: tpl.secondary,
      crestId: tpl.crest,
      kits: getDefaultClubKits(
        tpl.primary,
        tpl.secondary,
        (['STRIPES', 'HOOPS', 'SASH', 'SLEEVES', 'HALVES', 'SOLID'] as KitPattern[])[idx % 6]
      ),
      stadiumName: tpl.stadium,
      ticketTier: 'STANDARD',
      budget: 20,
      totalEarned: 0,
      totalSpent: 0,
      spendBreakdown: emptySpendBreakdown(),
      expenseLedger: [],
      investorEquityShare: 0,
      investmentsUsedThisSeason: 0,
      freeTrialUsedMatchweek: 0,
      formation,
      mentality: 'BALANCED',
      startingIds: autoPickStartingXI(squad, formation),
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
  });
}

export function generateDoubleRoundRobinFixtures(clubs: Club[]): { fixtures: Fixture[]; totalMatchweeks: number } {
  const ids = clubs.map((c) => c.id);
  const n = ids.length;
  const list = [...ids];
  const half = n / 2;
  const firstLegRounds: { home: string; away: string }[][] = [];

  for (let round = 0; round < n - 1; round++) {
    const pairs: { home: string; away: string }[] = [];
    for (let i = 0; i < half; i++) {
      const a = list[i];
      const b = list[n - 1 - i];
      if (round % 2 === 0) {
        pairs.push({ home: a, away: b });
      } else {
        pairs.push({ home: b, away: a });
      }
    }
    firstLegRounds.push(pairs);
    const last = list.pop()!;
    list.splice(1, 0, last);
  }

  const secondLegRounds = firstLegRounds.map((pairs) =>
    pairs.map((p) => ({ home: p.away, away: p.home }))
  );

  const allRounds = [...firstLegRounds, ...secondLegRounds];
  const humanIds = new Set(clubs.filter((c) => c.isHuman).map((c) => c.id));
  const fixtures: Fixture[] = [];

  allRounds.forEach((pairs, rIdx) => {
    const mw = rIdx + 1;
    pairs.forEach((pair) => {
      fixtures.push({
        id: nextId('fix'),
        matchweek: mw,
        homeClubId: pair.home,
        awayClubId: pair.away,
        played: false,
        homeGoals: 0,
        awayGoals: 0,
        events: [],
        isBrotherDerby: humanIds.has(pair.home) && humanIds.has(pair.away),
      });
    });
  });

  return { fixtures, totalMatchweeks: allRounds.length };
}
