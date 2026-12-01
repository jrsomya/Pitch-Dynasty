import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUpCircle,
  Briefcase,
  Building2,
  Coins,
  Dumbbell,
  GraduationCap,
  Handshake,
  Landmark,
  Palette,
  Receipt,
  Repeat,
  Shirt,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import {
  CLUB_COLORS,
  FACILITY_META,
  getClubSponsorBranding,
  getDefaultClubKits,
  INVESTMENT_PACKAGES,
  KIT_PATTERNS,
  MAX_ACADEMY_SLOTS,
  MAX_FIRST_TEAM_SLOTS,
  MAX_STAFF_SLOTS,
  SPONSOR_CATALOG,
  STAFF_CATALOG,
} from '../data/generator';
import {
  calculateAcademyLoanTerms,
  calculateAcademyProspectSaleValue,
  checkSponsorObjectiveMet,
  getAcademyDirectorStats,
  getClubAcademyNetProfit,
  getFacilityUpgradeCost,
} from '../engine/simulation';
import {
  ActiveTab,
  Club,
  ClubKitSet,
  CrestPlacement,
  FacilityKey,
  JerseyDesign,
  KitCollar,
  KitPattern,
  Player,
  SponsorCategory,
  SponsorDeal,
  StaffMember,
  StaffRole,
  TicketTier,
} from '../types/game';
import { soundEngine } from '../utils/audio';
import { ClubJersey } from './ClubJersey';
import { PlayerAvatar } from './PlayerAvatar';

export type ClubHqSubTab = 'STADIUM' | 'KITS' | 'ACADEMY' | 'STAFF' | 'SPONSORS' | 'INVESTMENT';

interface ClubHqViewProps {
  club: Club;
  leagueRank: number;
  currentMatchweek: number;
  season: number;
  initialSubTab?: ClubHqSubTab;
  onUpgradeFacility: (key: FacilityKey, cost: number) => void;
  onSignSponsor: (sponsor: SponsorDeal) => void;
  onHireStaff: (staff: StaffMember) => void;
  onUpdateStadiumSetup: (stadiumName: string, ticketTier: TicketTier) => void;
  onUpdateKits: (kits: ClubKitSet) => void;
  onScoutAcademy: (isFreeTrial: boolean) => void;
  onTrainAcademySquad: () => void;
  onPromoteAcademyPlayer: (player: Player) => void;
  onSellAcademyPlayer: (player: Player) => void;
  onLoanAcademyPlayer: (player: Player) => void;
  onReleaseAcademyPlayer: (playerId: string) => void;
  onTakeInvestment: (packageId: string, amount: number, equityCost: number, title: string) => void;
  onNavigate: (tab: ActiveTab) => void;
}

export const ClubHqView: React.FC<ClubHqViewProps> = ({
  club,
  leagueRank,
  currentMatchweek,
  season,
  initialSubTab,
  onUpgradeFacility,
  onSignSponsor,
  onHireStaff,
  onUpdateStadiumSetup,
  onUpdateKits,
  onScoutAcademy,
  onTrainAcademySquad,
  onPromoteAcademyPlayer,
  onSellAcademyPlayer,
  onLoanAcademyPlayer,
  onReleaseAcademyPlayer,
  onTakeInvestment,
  onNavigate,
}) => {
  const [subTab, setSubTab] = useState<ClubHqSubTab>(initialSubTab ?? 'STADIUM');
  const [stadiumInput, setStadiumInput] = useState(club.stadiumName);
  const [showDirectorMarket, setShowDirectorMarket] = useState(false);
  const [editingKitSlot, setEditingKitSlot] = useState<'home' | 'away'>('home');
  const [draftKits, setDraftKits] = useState<ClubKitSet>(
    () => club.kits ?? getDefaultClubKits(club.primaryColor, club.secondaryColor)
  );

  useEffect(() => {
    setStadiumInput(club.stadiumName);
  }, [club.id, club.stadiumName]);

  useEffect(() => {
    setDraftKits(club.kits ?? getDefaultClubKits(club.primaryColor, club.secondaryColor));
  }, [club.id, club.kits, club.primaryColor, club.secondaryColor]);

  useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  const sponsorBrand = getClubSponsorBranding(club);
  const activeDraftDesign: JerseyDesign = draftKits[editingKitSlot];
  const updateDraftSlot = (patch: Partial<JerseyDesign>) => {
    setDraftKits((prev) => ({
      ...prev,
      [editingKitSlot]: {
        ...prev[editingKitSlot],
        ...patch,
      },
    }));
  };

  const categories: SponsorCategory[] = ['Kit Partner', 'Stadium Naming', 'Sleeve & Media'];
  const staffRoles: { role: StaffRole; title: string }[] = [
    { role: 'HEAD_COACH', title: 'Head Coach' },
    { role: 'ACADEMY_DIRECTOR', title: 'Academy Director' },
    { role: 'CHIEF_SCOUT', title: 'Chief Scout' },
    { role: 'MEDICAL_DIRECTOR', title: 'Medical Director' },
    { role: 'COMMERCIAL_DIRECTOR', title: 'Commercial Director' },
  ];

  const filledStaffCount = Object.values(club.staff).filter(Boolean).length;
  const academyList = club.academySquad || [];
  const loanedList = club.loanedAcademyPlayers || [];
  const academyProfit = getClubAcademyNetProfit(club);
  const directorStats = getAcademyDirectorStats(club);
  const academyDirectorCandidates = STAFF_CATALOG.filter((s) => s.role === 'ACADEMY_DIRECTOR');
  const freeTrialAvailable = club.freeTrialUsedMatchweek !== currentMatchweek;
  const isLowCash = club.budget < 1.5;

  return (
    <div className="flex flex-col gap-6">
      {/* Club Space Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-[#131D28] border border-white/8 p-4 flex flex-col gap-1">
          <span className="text-xs text-slate-400">17-Player Squad Space</span>
          <span className="font-mono tabular-nums text-xl font-bold text-white">
            {club.squad.length} / {MAX_FIRST_TEAM_SLOTS} Slots
          </span>
          <span className="text-[11px] text-emerald-400">
            {MAX_FIRST_TEAM_SLOTS - club.squad.length} Open First-Team Slots
          </span>
        </div>

        <div className="rounded-xl bg-[#131D28] border border-white/8 p-4 flex flex-col gap-1">
          <span className="text-xs text-slate-400">Youth Academy Space</span>
          <span className="font-mono tabular-nums text-xl font-bold text-white">
            {academyList.length} / {MAX_ACADEMY_SLOTS} Prospects
          </span>
          <span className="text-[11px] text-amber-400">
            Academy Facility Lvl {club.facilities.academy}/5
          </span>
        </div>

        <div className="rounded-xl bg-[#131D28] border border-white/8 p-4 flex flex-col gap-1">
          <span className="text-xs text-slate-400">Club Staff Space</span>
          <span className="font-mono tabular-nums text-xl font-bold text-white">
            {filledStaffCount} / {MAX_STAFF_SLOTS} Roles
          </span>
          <span className="text-[11px] text-slate-400">
            {MAX_STAFF_SLOTS - filledStaffCount} Vacant Key Roles
          </span>
        </div>

        <div className="rounded-xl bg-[#131D28] border border-white/8 p-4 flex flex-col gap-1">
          <span className="text-xs text-slate-400">Stadium &amp; Sponsors</span>
          <span className="font-mono tabular-nums text-xl font-bold text-white">
            Lvl {club.facilities.stadium} · {club.sponsors.length}/3 Deals
          </span>
          <span className="text-[11px] text-slate-400">
            Ticket Tier: {club.ticketTier}
          </span>
        </div>
      </div>

      {/* Sub-navigation + Visual Header */}
      <div className="rounded-xl overflow-hidden bg-[#131D28] border border-white/8 grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-4 relative min-h-[180px]">
          <img
            src="/src/assets/images/club_training_complex_1796054666792.jpg"
            alt="Club training complex and stadium facilities"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[#131D28]/35 to-[#131D28]" />
        </div>

        <div className="lg:col-span-8 p-6 flex flex-col justify-between gap-4">
          <div>
            <p className="text-xs text-emerald-400 font-medium">
              {club.stadiumName} · Club Infrastructure &amp; Financing
            </p>
            <h3 className="font-display text-3xl font-bold text-white tracking-tight">
              Stadium Setup, Academy, Staff Space &amp; Investments
            </h3>
            <p className="text-sm text-slate-300 mt-1">
              Manage your 17-man squad pipeline, expand your stadium, recruit free academy talent, hire staff, or raise new investor capital when funds run low.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'STADIUM', label: 'Stadium Setup', icon: Building2 },
                { id: 'KITS', label: 'Jersey & Kit Studio', icon: Shirt },
                { id: 'ACADEMY', label: `Academy (${academyList.length}/${MAX_ACADEMY_SLOTS})`, icon: GraduationCap },
                { id: 'STAFF', label: `Staff Space (${filledStaffCount}/${MAX_STAFF_SLOTS})`, icon: Briefcase },
                { id: 'SPONSORS', label: `Sponsors (${club.sponsors.length}/3)`, icon: Handshake },
                { id: 'INVESTMENT', label: isLowCash ? 'New Investment ★' : 'New Investment', icon: Landmark },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => {
                    soundEngine.playClick();
                    setSubTab(t.id);
                  }}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    subTab === t.id
                      ? 'bg-emerald-500 text-slate-950'
                      : t.id === 'INVESTMENT' && isLowCash
                        ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40 hover:bg-amber-400/30'
                        : 'bg-[#0B1117] text-slate-300 border border-white/10 hover:bg-[#1B2837]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* STADIUM SETUP & FACILITIES TAB */}
      {subTab === 'STADIUM' && (
        <div className="flex flex-col gap-6">
          {/* Stadium Configuration Card */}
          <div className="rounded-xl bg-[#131D28] border border-white/8 p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            <div className="lg:col-span-5 flex flex-col gap-2">
              <span className="text-xs font-medium text-slate-400">Home Ground Name</span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={28}
                  value={stadiumInput}
                  onChange={(e) => setStadiumInput(e.target.value)}
                  className="flex-1 px-3.5 py-2 rounded-lg bg-[#0B1117] border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onUpdateStadiumSetup(stadiumInput.trim() || club.stadiumName, club.ticketTier);
                  }}
                  className="px-4 py-2 rounded-lg bg-[#1B2837] hover:bg-[#243447] text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                >
                  Save Name
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col gap-2">
              <span className="text-xs font-medium text-slate-400">
                Matchday Ticket Pricing Setup (Adjust Revenue vs Fan Zone Demand)
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(
                  [
                    { id: 'BUDGET', label: 'Budget ($15)', sub: '-15% Tickets · +20% Fan Zone' },
                    { id: 'STANDARD', label: 'Standard ($25)', sub: 'Balanced Matchday Yield' },
                    { id: 'PREMIUM', label: 'Premium ($38)', sub: '+25% Ticket Yield' },
                  ] as { id: TicketTier; label: string; sub: string }[]
                ).map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onUpdateStadiumSetup(club.stadiumName, tier.id);
                    }}
                    className={`p-2.5 rounded-lg text-left border transition-colors cursor-pointer ${
                      club.ticketTier === tier.id
                        ? 'bg-emerald-500/15 border-emerald-500 text-white'
                        : 'bg-[#0B1117] border-white/8 text-slate-300 hover:bg-[#192634]'
                    }`}
                  >
                    <p className="text-xs font-bold">{tier.label}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">{tier.sub}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 5 Upgradeable Facilities */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {(Object.keys(FACILITY_META) as FacilityKey[]).map((key) => {
              const meta = FACILITY_META[key];
              const lvl = club.facilities[key];
              const cost = getFacilityUpgradeCost(key, lvl);
              const canAfford = cost !== null && club.budget >= cost;

              return (
                <div
                  key={key}
                  className="rounded-xl bg-[#131D28] border border-white/8 p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-display text-xl font-bold text-white">{meta.name}</h4>
                      <span className="font-mono tabular-nums text-xs font-bold text-emerald-400">
                        LVL {lvl}/5
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                      {meta.shortDesc}
                    </p>
                  </div>

                  <div className="flex flex-col gap-2">
                    <div className="grid grid-cols-5 gap-1.5">
                      {[1, 2, 3, 4, 5].map((step) => (
                        <div
                          key={step}
                          className={`h-1.5 rounded-sm ${
                            step <= lvl ? 'bg-emerald-500' : 'bg-[#0B1117]'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-xs font-mono tabular-nums text-slate-300">
                      {meta.levelEffect(lvl)}
                    </p>
                  </div>

                  {cost !== null ? (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onUpgradeFacility(key, cost)}
                      className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                        canAfford
                          ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                          : 'bg-[#0B1117] text-slate-600 border border-white/8 cursor-not-allowed'
                      }`}
                    >
                      <ArrowUpCircle className="w-4 h-4" />
                      <span>
                        {canAfford
                          ? `Upgrade to Lvl ${lvl + 1} · $${cost.toFixed(1)}M`
                          : `Need $${cost.toFixed(1)}M to Upgrade`}
                      </span>
                    </button>
                  ) : (
                    <div className="py-2.5 text-center rounded-lg bg-[#0B1117] text-xs font-semibold text-amber-400 border border-amber-400/20">
                      World-Class Max Level Reached
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* CUSTOM JERSEY & KIT DESIGNER + LIVE SPONSOR PREVIEW */}
      {subTab === 'KITS' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* 3D/2D Interactive Jersey Stage (5 cols) */}
          <div className="lg:col-span-5 rounded-xl bg-[#131D28] border border-white/10 p-6 flex flex-col justify-between gap-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-mono text-emerald-400">2D / 3D KIT STUDIO</p>
                <h4 className="font-display text-2xl font-bold text-white">
                  {club.name} Matchday Kits
                </h4>
              </div>
              <div className="flex items-center gap-1.5 bg-[#0B1117] p-1 rounded-lg border border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setEditingKitSlot('home');
                  }}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer ${
                    editingKitSlot === 'home'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Home Kit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setEditingKitSlot('away');
                  }}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer ${
                    editingKitSlot === 'away'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Away Kit
                </button>
              </div>
            </div>

            {/* 3D Tilted Showcase */}
            <div className="rounded-xl bg-gradient-to-b from-[#0E1824] to-[#080D13] border border-white/10 p-6 flex flex-col items-center justify-center gap-4">
              <div className="flex items-end justify-center gap-6 flex-wrap">
                <ClubJersey
                  design={activeDraftDesign}
                  crestId={club.crestId}
                  crestImageUrl={club.crestImageUrl}
                  shortCode={club.shortCode}
                  kitSponsorName={sponsorBrand.kit}
                  sleeveSponsorName={sponsorBrand.sleeve}
                  playerNumber={10}
                  size={176}
                  tilt3d
                  label={`${editingKitSlot.toUpperCase()} MATCH KIT`}
                />
                <ClubJersey
                  design={draftKits[editingKitSlot === 'home' ? 'away' : 'home']}
                  crestId={club.crestId}
                  crestImageUrl={club.crestImageUrl}
                  shortCode={club.shortCode}
                  kitSponsorName={sponsorBrand.kit}
                  sleeveSponsorName={sponsorBrand.sleeve}
                  size={96}
                  label={editingKitSlot === 'home' ? 'AWAY PREVIEW' : 'HOME PREVIEW'}
                />
              </div>

              {/* Perimeter Stadium LED Ad Board Live Preview */}
              <div className="w-full rounded-lg bg-[#050A0F] border border-emerald-500/35 px-3 py-2 flex items-center justify-between gap-2 overflow-hidden">
                <span className="text-[10px] font-mono font-bold text-emerald-400 shrink-0">
                  LED BOARD:
                </span>
                <div className="flex items-center gap-3 text-[11px] font-mono font-bold text-white truncate">
                  <span className="text-amber-300">
                    {sponsorBrand.stadium ?? club.stadiumName.toUpperCase()}
                  </span>
                  <span className="text-slate-600">•</span>
                  <span>{sponsorBrand.kit ?? `${club.shortCode} OFFICIAL`}</span>
                  {sponsorBrand.sleeve && (
                    <>
                      <span className="text-slate-600">•</span>
                      <span className="text-sky-300">{sponsorBrand.sleeve}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Active Sponsor Links */}
            <div className="rounded-lg bg-[#0B1117] border border-white/8 p-3.5 flex flex-col gap-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-200">Signed Sponsor Placements</span>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setSubTab('SPONSORS');
                  }}
                  className="text-emerald-400 hover:text-emerald-300 font-semibold cursor-pointer"
                >
                  Manage Sponsors →
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <div className="rounded bg-[#131D28] p-2 border border-white/6">
                  <p className="text-slate-400">Chest Kit</p>
                  <p className="font-semibold text-white truncate">
                    {sponsorBrand.kit ?? 'Unsigned'}
                  </p>
                </div>
                <div className="rounded bg-[#131D28] p-2 border border-white/6">
                  <p className="text-slate-400">LED Stadium</p>
                  <p className="font-semibold text-amber-300 truncate">
                    {sponsorBrand.stadium ?? 'Unsigned'}
                  </p>
                </div>
                <div className="rounded bg-[#131D28] p-2 border border-white/6">
                  <p className="text-slate-400">Sleeve Patch</p>
                  <p className="font-semibold text-sky-300 truncate">
                    {sponsorBrand.sleeve ?? 'Unsigned'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Customization Controls (7 cols) */}
          <div className="lg:col-span-7 rounded-xl bg-[#131D28] border border-white/10 p-6 flex flex-col justify-between gap-5">
            <div className="flex flex-col gap-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 pb-3">
                <div>
                  <h4 className="font-display text-2xl font-bold text-white flex items-center gap-2">
                    <Palette className="w-5 h-5 text-emerald-400" />
                    <span>
                      Customize {editingKitSlot === 'home' ? 'Home' : 'Away'} Jersey
                    </span>
                  </h4>
                  <p className="text-xs text-slate-400">
                    Synced across player cards, match pitch, 3D stadium, and rival brother broadcasts.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    const patterns = KIT_PATTERNS.map((p) => p.id);
                    const collars: KitCollar[] = ['CREW', 'V_NECK', 'POLO'];
                    const randColor = () =>
                      CLUB_COLORS[Math.floor(Math.random() * CLUB_COLORS.length)].primary;
                    updateDraftSlot({
                      primaryColor: randColor(),
                      secondaryColor: randColor(),
                      pattern: patterns[Math.floor(Math.random() * patterns.length)],
                      collar: collars[Math.floor(Math.random() * collars.length)],
                    });
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1117] hover:bg-[#1B2837] border border-white/12 text-xs font-semibold text-slate-200 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>Randomize Style</span>
                </button>
              </div>

              {/* Pattern Picker */}
              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-slate-300">Jersey Pattern</span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {KIT_PATTERNS.map((pat) => (
                    <button
                      key={pat.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        updateDraftSlot({ pattern: pat.id as KitPattern });
                      }}
                      className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                        activeDraftDesign.pattern === pat.id
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                          : 'bg-[#0B1117] border-white/8 text-slate-300 hover:bg-[#192634]'
                      }`}
                    >
                      {pat.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Colors */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {(
                  [
                    { key: 'primaryColor', label: 'Primary Color' },
                    { key: 'secondaryColor', label: 'Pattern / Sleeve' },
                    { key: 'accentColor', label: 'Collar & Trim Accent' },
                  ] as const
                ).map((field) => (
                  <div
                    key={field.key}
                    className="rounded-lg bg-[#0B1117] border border-white/8 p-3 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-300">{field.label}</span>
                      <input
                        type="color"
                        aria-label={field.label}
                        value={activeDraftDesign[field.key]}
                        onChange={(e) => updateDraftSlot({ [field.key]: e.target.value })}
                        className="w-7 h-6 rounded border border-white/20 bg-transparent cursor-pointer"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        ...CLUB_COLORS.map((c) => c.primary),
                        '#F8FAFC',
                        '#0B1117',
                        '#FBBF24',
                      ].map((hex) => (
                        <button
                          key={`${field.key}_${hex}`}
                          type="button"
                          onClick={() => updateDraftSlot({ [field.key]: hex })}
                          aria-label={`Set ${field.label} to ${hex}`}
                          className={`w-5 h-5 rounded-full border cursor-pointer ${
                            activeDraftDesign[field.key].toUpperCase() === hex.toUpperCase()
                              ? 'ring-2 ring-white border-white scale-110'
                              : 'border-white/25'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Collar & Crest Placement */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold text-slate-300">Collar Cut</span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'CREW', label: 'Crew Neck' },
                        { id: 'V_NECK', label: 'V-Neck' },
                        { id: 'POLO', label: 'Retro Polo' },
                      ] as { id: KitCollar; label: string }[]
                    ).map((col) => (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          updateDraftSlot({ collar: col.id });
                        }}
                        className={`py-2 px-2.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                          activeDraftDesign.collar === col.id
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                            : 'bg-[#0B1117] border-white/8 text-slate-300 hover:bg-[#192634]'
                        }`}
                      >
                        {col.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold text-slate-300">Club Crest Placement</span>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'LEFT', label: 'Left Chest' },
                        { id: 'CENTER', label: 'Center Badge' },
                      ] as { id: CrestPlacement; label: string }[]
                    ).map((cp) => (
                      <button
                        key={cp.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          updateDraftSlot({ crestPlacement: cp.id });
                        }}
                        className={`py-2 px-2.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                          activeDraftDesign.crestPlacement === cp.id
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                            : 'bg-[#0B1117] border-white/8 text-slate-300 hover:bg-[#192634]'
                        }`}
                      >
                        {cp.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setDraftKits(getDefaultClubKits(club.primaryColor, club.secondaryColor));
                }}
                className="px-4 py-2.5 rounded-lg bg-[#0B1117] hover:bg-[#1B2837] border border-white/10 text-xs font-semibold text-slate-300 cursor-pointer"
              >
                Reset to Club Defaults
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playUpgrade();
                  onUpdateKits(draftKits);
                }}
                className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
              >
                <Shirt className="w-4 h-4" />
                <span>Save Home &amp; Away Kits</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* YOUTH ACADEMY SETUP, DIRECTOR & REVENUE LEDGER */}
      {subTab === 'ACADEMY' && (
        <div className="flex flex-col gap-5">
          {/* Academy Director + Youth Net Profit Strip */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-6 rounded-xl bg-[#131D28] border border-white/10 p-5 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-mono text-emerald-400">
                    ACADEMY DIRECTOR &amp; BIWEEKLY GRANT
                  </p>
                  <h4 className="font-display text-2xl font-bold text-white mt-0.5">
                    {directorStats.director
                      ? `${directorStats.director.name} (Lvl ${directorStats.level})`
                      : 'No Academy Director Hired'}
                  </h4>
                  <p className="text-xs text-slate-300 mt-1">
                    {directorStats.director
                      ? `${directorStats.director.bonusDescription} · Wage $${directorStats.director.salaryPerMatch.toFixed(2)}M/wk`
                      : 'Hire an Academy Director to boost youth development, sale fees, and biweekly development grants.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDirectorMarket((v) => !v)}
                  className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
                >
                  {directorStats.director
                    ? showDirectorMarket
                      ? 'Hide Directors'
                      : 'Upgrade / Replace'
                    : showDirectorMarket
                      ? 'Close'
                      : 'Hire Director'}
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs tabular-nums bg-[#0B1117] rounded-lg p-3 border border-white/8">
                <div>
                  <p className="text-[11px] text-slate-400">Youth Dev Rating</p>
                  <p className="font-mono font-bold text-emerald-400 text-sm">
                    {directorStats.youthRating}/99
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">2W Grant Payout</p>
                  <p className="font-mono font-bold text-amber-300 text-sm">
                    +${directorStats.grantPerCycle.toFixed(2)}M
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Sale Fee Bonus</p>
                  <p className="font-mono font-bold text-white text-sm">
                    +{Math.round((directorStats.saleMultiplier - 1) * 100)}%
                  </p>
                </div>
              </div>

              {showDirectorMarket && (
                <div className="flex flex-col gap-2 pt-2 border-t border-white/10 max-h-64 overflow-y-auto">
                  {academyDirectorCandidates.map((cand) => {
                    const isHired = club.staff.ACADEMY_DIRECTOR?.id === cand.id;
                    const canAfford = !isHired && club.budget >= cand.hireCost;
                    const isUpgrade =
                      club.staff.ACADEMY_DIRECTOR && cand.level > club.staff.ACADEMY_DIRECTOR.level;
                    return (
                      <div
                        key={cand.id}
                        className={`rounded-lg p-3 border flex items-center justify-between gap-3 ${
                          isHired
                            ? 'bg-emerald-500/10 border-emerald-400/40'
                            : 'bg-[#0B1117] border-white/8'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate">
                            {cand.name}{' '}
                            <span className="font-mono text-amber-400">
                              Lvl {cand.level} · Dev {cand.youthRating ?? 75}
                            </span>
                          </p>
                          <p className="text-[11px] text-slate-400 truncate">
                            {cand.bonusDescription} · ${cand.salaryPerMatch.toFixed(2)}M/wk
                          </p>
                        </div>
                        {isHired ? (
                          <span className="text-[11px] font-bold text-emerald-400 shrink-0">
                            Active
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => onHireStaff(cand)}
                            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold font-mono shrink-0 whitespace-nowrap ${
                              canAfford
                                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                                : 'bg-[#131D28] text-slate-600 cursor-not-allowed'
                            }`}
                          >
                            {isUpgrade
                              ? `Upgrade $${cand.hireCost.toFixed(1)}M`
                              : club.staff.ACADEMY_DIRECTOR
                                ? `Replace $${cand.hireCost.toFixed(1)}M`
                                : `Hire $${cand.hireCost.toFixed(1)}M`}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="lg:col-span-6 rounded-xl bg-[#131D28] border border-white/10 p-5 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-mono text-amber-400 flex items-center gap-1.5">
                    <Receipt className="w-3.5 h-3.5" />
                    <span>ACADEMY FINANCIAL LEDGER</span>
                  </p>
                  <h4 className="font-display text-2xl font-bold text-white mt-0.5">
                    Net Academy Profit:{' '}
                    <span
                      className={`font-mono ${
                        academyProfit.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {academyProfit.netProfit >= 0 ? '+' : '-'}$
                      {Math.abs(academyProfit.netProfit).toFixed(2)}M
                    </span>
                  </h4>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 text-xs tabular-nums bg-[#0B1117] rounded-lg p-3 border border-white/8">
                <div>
                  <p className="text-[11px] text-slate-400">Sales</p>
                  <p className="font-mono font-bold text-emerald-400">
                    +${academyProfit.sales.toFixed(2)}M
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Loan Fees</p>
                  <p className="font-mono font-bold text-sky-400">
                    +${academyProfit.loans.toFixed(2)}M
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Grants</p>
                  <p className="font-mono font-bold text-amber-300">
                    +${academyProfit.grants.toFixed(2)}M
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Dir &amp; Camp</p>
                  <p className="font-mono font-bold text-rose-400">
                    -${academyProfit.totalCosts.toFixed(2)}M
                  </p>
                </div>
              </div>

              <div className="max-h-24 overflow-y-auto divide-y divide-white/6 bg-[#0B1117] rounded-lg px-3 py-1.5 border border-white/6">
                {(club.academyLedger || []).length === 0 ? (
                  <p className="text-[11px] text-slate-500 py-2">
                    Sell graduates, loan prospects, or play even matchweeks for Youth Grant payouts.
                  </p>
                ) : (
                  (club.academyLedger || []).slice(0, 6).map((item) => (
                    <div key={item.id} className="py-1 flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-slate-300 truncate">
                        <strong className="font-mono text-slate-400">S{item.season}MW{item.matchweek}</strong>{' '}
                        {item.description}
                      </span>
                      <span
                        className={`font-mono font-bold shrink-0 ${
                          item.amount >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {item.amount >= 0 ? '+' : '-'}${Math.abs(item.amount).toFixed(2)}M
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#131D28] border border-white/8 p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h4 className="font-display text-2xl font-bold text-white">
                Youth Academy Setup ({academyList.length}/{MAX_ACADEMY_SLOTS} Slots)
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">
                Promote graduates to XI ($0), run paid youth development camps, or sell &amp; loan prospects for club profit!
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={!freeTrialAvailable || academyList.length >= MAX_ACADEMY_SLOTS}
                onClick={() => onScoutAcademy(true)}
                className={`flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                  freeTrialAvailable && academyList.length < MAX_ACADEMY_SLOTS
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                    : 'bg-[#0B1117] text-slate-600 border border-white/8 cursor-not-allowed'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>
                  {academyList.length >= MAX_ACADEMY_SLOTS
                    ? 'Academy 6/6 Full'
                    : freeTrialAvailable
                      ? 'Free Local Trial ($0)'
                      : 'Free Trial Used'}
                </span>
              </button>

              <button
                type="button"
                disabled={club.budget < 0.5 || academyList.length >= MAX_ACADEMY_SLOTS}
                onClick={() => onScoutAcademy(false)}
                className={`flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                  club.budget >= 0.5 && academyList.length < MAX_ACADEMY_SLOTS
                    ? 'bg-[#1B2837] hover:bg-[#243447] text-white cursor-pointer'
                    : 'bg-[#0B1117] text-slate-600 border border-white/8 cursor-not-allowed'
                }`}
              >
                <span>Scout Prospect ($0.5M)</span>
              </button>

              <button
                type="button"
                disabled={club.budget < 0.45 || academyList.length === 0}
                onClick={onTrainAcademySquad}
                className={`flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                  club.budget >= 0.45 && academyList.length > 0
                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                    : 'bg-[#0B1117] text-slate-600 border border-white/8 cursor-not-allowed'
                }`}
              >
                <Dumbbell className="w-3.5 h-3.5" />
                <span>Run Academy Camp ($0.45M)</span>
              </button>
            </div>
          </div>

          {/* 6 Academy Slot Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {Array.from({ length: MAX_ACADEMY_SLOTS }).map((_, idx) => {
              const prospect = academyList[idx];
              if (!prospect) {
                return (
                  <div
                    key={`empty_${idx}`}
                    className="rounded-xl bg-[#0B1117] border border-dashed border-white/12 p-5 flex flex-col items-center justify-center text-center min-h-[165px] gap-1"
                  >
                    <p className="text-xs font-semibold text-slate-400">
                      Academy Slot {idx + 1} · Open
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Run a Free Local Trial ($0) or Scout Prospect to fill this slot.
                    </p>
                  </div>
                );
              }

              const firstTeamFull = club.squad.length >= MAX_FIRST_TEAM_SLOTS;
              const saleVal = calculateAcademyProspectSaleValue(prospect, club);
              const loanTerms = calculateAcademyLoanTerms(prospect, club, currentMatchweek, season);

              return (
                <div
                  key={prospect.id}
                  className="rounded-xl bg-[#131D28] border border-white/10 p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <PlayerAvatar
                        id={prospect.id}
                        name={prospect.name}
                        position={prospect.position}
                        age={prospect.age}
                        isYouthGraduate
                        ovr={prospect.ovr}
                        accentColor={club.primaryColor}
                        size={44}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-mono text-emerald-400">
                          {prospect.position} · Age {prospect.age} · Academy
                        </p>
                        <h5 className="font-display text-xl font-bold text-white truncate">
                          {prospect.name}
                        </h5>
                        <p className="text-xs text-slate-400 truncate">{prospect.trait}</p>
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0">
                      <p className="text-base font-bold text-white">{prospect.ovr} OVR</p>
                      <p className="text-xs text-amber-400">{prospect.potential} POT</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/8">
                    <button
                      type="button"
                      disabled={firstTeamFull}
                      onClick={() => onPromoteAcademyPlayer(prospect)}
                      className={`py-2 px-2.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                        !firstTeamFull
                          ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                          : 'bg-[#0B1117] text-slate-600 cursor-not-allowed'
                      }`}
                    >
                      {firstTeamFull ? '17/17 Full' : 'Promote XI ($0)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSellAcademyPlayer(prospect)}
                      className="py-2 px-2.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-300 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <Coins className="w-3 h-3" />
                      <span>Sell +${saleVal.toFixed(2)}M</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onLoanAcademyPlayer(prospect)}
                      className="py-1.5 px-2.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-sky-300 text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <Repeat className="w-3 h-3" />
                      <span>Loan 2W (+${loanTerms.loanFee.toFixed(2)}M)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onReleaseAcademyPlayer(prospect.id)}
                      className="py-1.5 px-2.5 rounded-lg bg-[#0B1117] hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 text-[11px] font-medium cursor-pointer"
                    >
                      Release
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Active Youth Loans Out */}
          {loanedList.length > 0 && (
            <div className="rounded-xl bg-[#131D28] border border-sky-400/25 p-4 flex flex-col gap-2.5">
              <p className="text-xs font-mono font-bold text-sky-300">
                ACTIVE YOUTH LOANS ({loanedList.length}) — RETURN WITH OVR GROWTH
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {loanedList.map((deal) => (
                  <div
                    key={deal.id}
                    className="rounded-lg bg-[#0B1117] border border-white/8 p-3 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-white truncate">
                        {deal.player.name} ({deal.player.ovr} OVR)
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">
                        On loan at {deal.destinationClub} · Returns S{deal.seasonStarted} MW{deal.returnMatchweek}
                      </p>
                    </div>
                    <span className="font-mono text-emerald-400 font-bold shrink-0">
                      +{deal.expectedOvrGain} OVR
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* STAFF SPACE TAB */}
      {subTab === 'STAFF' && (
        <div className="flex flex-col gap-6">
          {/* Dedicated 5-Slot Staff Space Board */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {staffRoles.map(({ role, title }) => {
              const member = club.staff[role];
              return (
                <div
                  key={role}
                  className={`rounded-xl p-4 border flex flex-col gap-1.5 ${
                    member
                      ? 'bg-[#131D28] border-emerald-500/35'
                      : 'bg-[#0B1117] border-dashed border-white/15'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400 font-medium">{title}</span>
                    <span
                      className={`font-mono font-bold ${
                        member ? 'text-emerald-400' : 'text-slate-500'
                      }`}
                    >
                      {member ? `LVL ${member.level}` : 'VACANT'}
                    </span>
                  </div>
                  <p className="font-display text-xl font-bold text-white truncate">
                    {member ? member.name : 'Open Staff Space'}
                  </p>
                  <p className="text-xs text-slate-400 truncate">
                    {member ? member.bonusDescription : 'Hire below to activate bonus'}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {staffRoles.map(({ role, title }) => {
              const current = club.staff[role];
              const candidates = STAFF_CATALOG.filter((s) => s.role === role);
              const allowReplace = role === 'ACADEMY_DIRECTOR';

              return (
                <div
                  key={role}
                  className="rounded-xl bg-[#131D28] border border-white/8 p-5 flex flex-col gap-4"
                >
                  <div className="flex items-center justify-between border-b border-white/8 pb-3">
                    <div>
                      <h4 className="font-display text-2xl font-bold text-white">{title}</h4>
                      <p className="text-xs text-slate-400">
                        {current
                          ? `Hired: ${current.name} (Lvl ${current.level}) · $${current.salaryPerMatch.toFixed(2)}M/wk`
                          : 'Position Vacant — Hire staff to boost club performance'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2.5">
                    {candidates.map((cand) => {
                      const isHired = current?.id === cand.id;
                      const isDowngrade = !allowReplace && current ? cand.level <= current.level : false;
                      const canHire = !isHired && !isDowngrade && club.budget >= cand.hireCost;
                      const isSwitch = Boolean(current && cand.level <= current.level && allowReplace);

                      return (
                        <div
                          key={cand.id}
                          className={`rounded-lg p-3.5 border flex items-center justify-between gap-3 ${
                            isHired
                              ? 'bg-emerald-500/10 border-emerald-500/40'
                              : 'bg-[#0B1117] border-white/8'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-white truncate">
                              {cand.name}{' '}
                              <span className="text-xs font-mono text-amber-400">
                                Lvl {cand.level}
                                {cand.youthRating ? ` · Dev ${cand.youthRating}` : ''}
                              </span>
                            </p>
                            <p className="text-xs text-slate-400 truncate">
                              {cand.bonusDescription}
                            </p>
                          </div>

                          {isHired ? (
                            <span className="text-xs font-bold text-emerald-400 shrink-0">
                              On Staff
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={!canHire}
                              onClick={() => onHireStaff(cand)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold font-mono tabular-nums shrink-0 whitespace-nowrap ${
                                canHire
                                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                                  : 'bg-[#131D28] text-slate-600 cursor-not-allowed'
                              }`}
                            >
                              {isDowngrade
                                ? 'Lower Tier'
                                : isSwitch
                                  ? `Replace $${cand.hireCost.toFixed(1)}M`
                                  : `Hire $${cand.hireCost.toFixed(1)}M`}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SPONSORS TAB */}
      {subTab === 'SPONSORS' && (
        <div className="flex flex-col gap-6">
          {categories.map((cat) => {
            const activeDeal = club.sponsors.find((s) => s.category === cat);
            const options = SPONSOR_CATALOG.filter((s) => s.category === cat);

            return (
              <div
                key={cat}
                className="rounded-xl bg-[#131D28] border border-white/8 p-5 flex flex-col gap-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-3">
                  <div>
                    <h4 className="font-display text-2xl font-bold text-white">{cat}</h4>
                    <p className="text-xs text-slate-400">
                      {activeDeal
                        ? `Active Contract: ${activeDeal.name} · +$${activeDeal.perMatchIncome.toFixed(2)}M per match`
                        : 'Open Sponsorship Slot — Sign one deal for immediate cash + per-match revenue'}
                    </p>
                  </div>
                  {activeDeal && (
                    <span className="text-xs font-mono tabular-nums text-emerald-400 font-semibold">
                      Objective:{' '}
                      {checkSponsorObjectiveMet(activeDeal, club, leagueRank)
                        ? `Met (+$${activeDeal.objectiveBonus}M at Season End)`
                        : `${activeDeal.objectiveLabel} (+$${activeDeal.objectiveBonus}M)`}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {options.map((sp) => {
                    const isSigned = activeDeal?.id === sp.id;
                    const slotOccupied = Boolean(activeDeal);
                    const stadiumLocked = club.facilities.stadium < sp.minStadiumLevel;
                    const canSign = !slotOccupied && !stadiumLocked;

                    return (
                      <div
                        key={sp.id}
                        className={`rounded-lg p-4 border flex flex-col justify-between gap-3 ${
                          isSigned
                            ? 'bg-emerald-500/10 border-emerald-500/40'
                            : 'bg-[#0B1117] border-white/8'
                        }`}
                      >
                        <div>
                          <p className="text-[11px] font-mono text-slate-400">
                            Tier {sp.tier} · Requires Stadium Lvl {sp.minStadiumLevel}
                          </p>
                          <h5 className="font-display text-xl font-bold text-white mt-0.5">
                            {sp.name}
                          </h5>
                          <div className="mt-2 space-y-1 text-xs text-slate-300 tabular-nums">
                            <p>Signing Bonus: +${sp.signingBonus.toFixed(1)}M immediate</p>
                            <p>Per Match: +${sp.perMatchIncome.toFixed(2)}M</p>
                            <p className="text-amber-300">
                              Season Bonus: +${sp.objectiveBonus.toFixed(1)}M ({sp.objectiveLabel})
                            </p>
                          </div>
                        </div>

                        {isSigned ? (
                          <div className="py-2 text-center rounded bg-emerald-500/20 text-emerald-300 text-xs font-bold">
                            Active Sponsor
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={!canSign}
                            onClick={() => onSignSponsor(sp)}
                            className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                              canSign
                                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                                : 'bg-[#131D28] text-slate-600 cursor-not-allowed'
                            }`}
                          >
                            {stadiumLocked
                              ? `Needs Stadium Lvl ${sp.minStadiumLevel}`
                              : slotOccupied
                                ? 'Slot Filled This Season'
                                : 'Sign Contract'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* NEW INVESTMENT & ZERO-CASH RECOVERY TAB */}
      {subTab === 'INVESTMENT' && (
        <div className="flex flex-col gap-6">
          <div className="rounded-xl bg-[#131D28] border border-white/8 p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h4 className="font-display text-2xl font-bold text-white">
                New Investment &amp; Club Liquidity Options
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">
                Current Budget: <strong className="text-emerald-400 font-mono">${club.budget.toFixed(2)}M</strong> · Investor Ticket Share: <strong className="text-amber-400 font-mono">{Math.round((club.investorEquityShare || 0) * 100)}%</strong> · Season Capital Rounds Used: {club.investmentsUsedThisSeason}/2
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('TRADES')}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B1117] hover:bg-[#1B2837] border border-white/10 text-xs font-semibold text-white cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5 text-amber-400" />
                <span>Player Trade with Brother</span>
              </button>
              <button
                type="button"
                onClick={() => setSubTab('ACADEMY')}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B1117] hover:bg-[#1B2837] border border-white/10 text-xs font-semibold text-white cursor-pointer"
              >
                <GraduationCap className="w-3.5 h-3.5 text-emerald-400" />
                <span>Free Academy Trial</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {INVESTMENT_PACKAGES.map((pkg) => {
              const isEmergency = pkg.id === 'inv_emergency';
              const thresholdOk = club.budget <= pkg.minBudgetThreshold;
              const roundsOk = isEmergency || club.investmentsUsedThisSeason < 2;
              const equityOk = (club.investorEquityShare || 0) + pkg.equityCost <= 0.3;
              const canClaim = thresholdOk && roundsOk && equityOk;

              return (
                <div
                  key={pkg.id}
                  className="rounded-xl bg-[#131D28] border border-white/10 p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h5 className="font-display text-xl font-bold text-white">{pkg.title}</h5>
                      <span className="font-mono tabular-nums text-sm font-bold text-emerald-400">
                        +${pkg.amount.toFixed(1)}M
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                      {pkg.description}
                    </p>
                  </div>

                  <div className="text-xs font-mono tabular-nums text-slate-300 bg-[#0B1117] rounded-lg p-3 border border-white/6">
                    Equity Cost: {pkg.equityCost === 0 ? '0% (Emergency Rescue)' : `${Math.round(pkg.equityCost * 100)}% Ticket Revenue`}
                  </div>

                  <button
                    type="button"
                    disabled={!canClaim}
                    onClick={() =>
                      onTakeInvestment(pkg.id, pkg.amount, pkg.equityCost, pkg.title)
                    }
                    className={`py-2.5 px-4 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                      canClaim
                        ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                        : 'bg-[#0B1117] text-slate-600 border border-white/8 cursor-not-allowed'
                    }`}
                  >
                    {!thresholdOk
                      ? 'Available when Budget < $1.5M'
                      : !roundsOk
                        ? 'Max 2 Equity Rounds / Season'
                        : !equityOk
                          ? 'Max 30% Equity Reached'
                          : `Accept +$${pkg.amount.toFixed(1)}M Capital`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
