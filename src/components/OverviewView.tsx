import React from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Box,
  Building2,
  Flame,
  GraduationCap,
  Landmark,
  Play,
  Shirt,
  Sparkles,
  TrendingUp,
  Trophy,
  Users,
} from 'lucide-react';
import {
  FACILITY_META,
  getClubSponsorBranding,
  getDefaultClubKits,
  MAX_ACADEMY_SLOTS,
  MAX_FIRST_TEAM_SLOTS,
  MAX_STAFF_SLOTS,
} from '../data/generator';
import { getClubMatchdayIncome, getClubPower, sortLeagueTable } from '../engine/simulation';
import {
  ActiveTab,
  ChampionsCupState,
  Club,
  Fixture,
  MaverickAward,
  RivalrySnapshot,
} from '../types/game';
import { ClubCrest } from './ClubCrest';
import { ClubHqSubTab } from './ClubHqView';
import { ClubJersey } from './ClubJersey';
import { RivalryAnalytics } from './RivalryAnalytics';

interface OverviewViewProps {
  activeClub: Club;
  brotherClub: Club;
  brothers: Club[];
  clubs: Club[];
  viewerClubIds?: Set<string>;
  nextFixture?: Fixture;
  championsCup?: ChampionsCupState;
  currentMatchweek: number;
  totalMatchweeks: number;
  season: number;
  pendingIncomingTrades: number;
  recentMavericks: MaverickAward[];
  rivalryHistory: RivalrySnapshot[];
  isBrotherDerbyLive?: boolean;
  onPlayMatchweek: () => void;
  onNavigate: (tab: ActiveTab, hqSubTab?: ClubHqSubTab) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  activeClub,
  brotherClub,
  brothers,
  clubs,
  viewerClubIds,
  nextFixture,
  championsCup,
  currentMatchweek,
  totalMatchweeks,
  season,
  pendingIncomingTrades,
  recentMavericks,
  rivalryHistory,
  isBrotherDerbyLive,
  onPlayMatchweek,
  onNavigate,
}) => {
  const power = getClubPower(activeClub);
  const standings = sortLeagueTable(clubs);
  const myRank = standings.findIndex((c) => c.id === activeClub.id) + 1;
  const isHome = nextFixture ? nextFixture.homeClubId === activeClub.id : true;
  const cashflow = getClubMatchdayIncome(activeClub, isHome);
  const opponent = nextFixture
    ? clubs.find(
        (c) =>
          c.id ===
          (nextFixture.homeClubId === activeClub.id
            ? nextFixture.awayClubId
            : nextFixture.homeClubId)
      )
    : undefined;
  const opponentRank = opponent ? standings.findIndex((c) => c.id === opponent.id) + 1 : 0;
  const canSeeOpponentInternals = !viewerClubIds || (opponent ? viewerClubIds.has(opponent.id) || !opponent.isHuman : true);

  const filledStaff = Object.values(activeClub.staff).filter(Boolean).length;
  const academyCount = (activeClub.academySquad || []).length;
  const isLowBudget = activeClub.budget < 1.5;
  const totalTrophies = activeClub.trophies + (activeClub.cupTrophies ?? 0) + (activeClub.ovrTrophies ?? 0);
  const myCupTie = championsCup?.ties.find(
    (t) =>
      !t.played &&
      t.homeClubId &&
      t.awayClubId &&
      (t.homeClubId === activeClub.id || t.awayClubId === activeClub.id)
  );
  const spend = activeClub.spendBreakdown || {
    salary: 0,
    infrastructure: 0,
    training: 0,
    transfers: 0,
    staff: 0,
    scouting: 0,
  };

  const activeKits = activeClub.kits ?? getDefaultClubKits(activeClub.primaryColor, activeClub.secondaryColor);
  const activeSponsorBrand = getClubSponsorBranding(activeClub);
  const oppKits = opponent
    ? opponent.kits ?? getDefaultClubKits(opponent.primaryColor, opponent.secondaryColor)
    : undefined;
  const oppSponsorBrand = opponent ? getClubSponsorBranding(opponent) : undefined;

  return (
    <div className="flex flex-col gap-6">
      {/* Primary Hero Matchday Banner */}
      <div className="rounded-xl bg-[#131D28] border border-white/10 p-6 flex flex-wrap items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <ClubCrest
            crestId={activeClub.crestId}
            crestImageUrl={activeClub.crestImageUrl}
            primaryColor={activeClub.primaryColor}
            secondaryColor={activeClub.secondaryColor}
            shortCode={activeClub.shortCode}
            size={68}
          />
          <div>
            <p className="text-xs font-medium text-emerald-400">
              {activeClub.ownerName}&apos;s Turn · Season {season} · Matchweek {currentMatchweek} of {totalMatchweeks}
            </p>
            <h2 className="font-display text-3xl md:text-4xl font-extrabold text-white tracking-tight">
              {nextFixture?.isBrotherDerby
                ? `BROTHER DERBY: ${activeClub.name} vs ${opponent?.name ?? brotherClub.name}`
                : opponent
                  ? `Next Match: ${activeClub.name} vs ${opponent.name}`
                  : 'Season Complete — Ready for Next Season'}
            </h2>
            {opponent && (
              <p className="text-xs text-slate-400 mt-1 tabular-nums">
                {isHome ? `Home at ${activeClub.stadiumName}` : `Away at ${opponent.stadiumName}`} ·{' '}
                {canSeeOpponentInternals
                  ? `Opponent OVR ${getClubPower(opponent).overall}`
                  : `Opponent Table #${opponentRank} (${opponent.leagueStats.points} pts)`}{' '}
                · Your XI OVR {power.overall} · {totalTrophies} Trophies
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {opponent && oppKits && (
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#0B1117] border border-white/10">
              <ClubJersey
                design={isHome ? activeKits.home : activeKits.away}
                crestId={activeClub.crestId}
                crestImageUrl={activeClub.crestImageUrl}
                shortCode={activeClub.shortCode}
                kitSponsorName={activeSponsorBrand.kit}
                sleeveSponsorName={activeSponsorBrand.sleeve}
                size={46}
              />
              <span className="text-[10px] font-mono font-bold text-slate-500">VS</span>
              <ClubJersey
                design={isHome ? oppKits.away : oppKits.home}
                crestId={opponent.crestId}
                crestImageUrl={opponent.crestImageUrl}
                shortCode={opponent.shortCode}
                kitSponsorName={oppSponsorBrand?.kit}
                sleeveSponsorName={oppSponsorBrand?.sleeve}
                size={46}
              />
            </div>
          )}

          <button
            type="button"
            onClick={() => onNavigate('CLUB_HQ', 'KITS')}
            className="flex items-center gap-2 px-3.5 py-3.5 rounded-lg bg-[#0B1117] hover:bg-[#192634] border border-white/15 text-slate-200 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            <Shirt className="w-4 h-4 text-emerald-400" />
            <span>Kit Studio</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('STADIUM_3D')}
            className="flex items-center gap-2 px-4 py-3.5 rounded-lg bg-[#0B1117] hover:bg-[#192634] border border-white/15 text-slate-200 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
          >
            <Box className="w-4 h-4 text-sky-400" />
            <span>3D Stadium</span>
          </button>

          <button
            type="button"
            onClick={onPlayMatchweek}
            className={`flex items-center gap-2.5 px-7 py-3.5 rounded-lg font-bold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isBrotherDerbyLive
                ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 animate-pulse'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
            }`}
          >
            <Play className="w-4 h-4 fill-current" />
            <span>
              {isBrotherDerbyLive
                ? `Join Live Brother Derby (MW ${currentMatchweek})`
                : nextFixture
                  ? `Kick Off Matchweek ${currentMatchweek}`
                  : 'Finish Season'}
            </span>
          </button>
        </div>
      </div>

      {/* Champions League Cup Knockout Alert */}
      {myCupTie && (
        <div className="rounded-xl bg-sky-500/10 border border-sky-400/35 px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Trophy className="w-5 h-5 text-sky-300 shrink-0" />
            <div>
              <p className="text-sm font-bold text-white">
                Champions League Cup · {myCupTie.round === 'FINAL' ? 'GRAND FINAL' : 'SEMIFINAL'} Ready!
              </p>
              <p className="text-xs text-sky-200/80">
                Win the Champions League Cup Trophy (+${championsCup?.prizeAmount.toFixed(1)}M prize &amp; +120 Dynasty Pts).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('LEAGUE')}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <span>Open Champions Cup Bracket</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Low Cash / Zero Budget Action Bar */}
      {isLowBudget && (
        <div className="rounded-xl bg-amber-400/10 border border-amber-400/35 p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-amber-300">
              Funds Running Low (${activeClub.budget.toFixed(2)}M) — Keep Building Without Cash
            </p>
            <p className="text-xs text-amber-200/80 mt-0.5">
              Raise fresh capital from investors, swap players directly with {brotherClub.ownerName}, recruit free U18 prospects, or adjust Stadium pricing.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('CLUB_HQ', 'INVESTMENT')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Landmark className="w-3.5 h-3.5" />
              <span>New Investment</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('TRADES')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B1117] border border-white/15 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-emerald-400" />
              <span>Player Trade</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('CLUB_HQ', 'ACADEMY')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B1117] border border-white/15 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <GraduationCap className="w-3.5 h-3.5 text-emerald-400" />
              <span>Academy Setup</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('CLUB_HQ', 'STADIUM')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B1117] border border-white/15 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Building2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Stadium Setup</span>
            </button>
          </div>
        </div>
      )}

      {/* Pending Brother Trade Alert */}
      {pendingIncomingTrades > 0 && (
        <div className="rounded-xl bg-amber-400/10 border border-amber-400/35 px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <p className="text-sm text-amber-200 font-medium">
            {brotherClub.ownerName} sent you {pendingIncomingTrades} player trade proposal(s)!
          </p>
          <button
            type="button"
            onClick={() => onNavigate('TRADES')}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <span>Review Trade Desk</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-[#131D28] border border-white/8 p-4 flex flex-col gap-1">
          <span className="text-xs text-slate-400">Club Transfer Budget</span>
          <span className="font-mono tabular-nums text-2xl font-bold text-emerald-400">
            ${activeClub.budget.toFixed(2)}M
          </span>
          <span className="text-xs text-slate-400 tabular-nums">
            Auto-Deducted Total: -${activeClub.totalSpent.toFixed(2)}M
          </span>
        </div>

        <div className="rounded-xl bg-[#131D28] border border-white/8 p-4 flex flex-col gap-1">
          <span className="text-xs text-slate-400">League Standing</span>
          <span className="font-mono tabular-nums text-2xl font-bold text-white">
            #{myRank} · {activeClub.leagueStats.points} Pts
          </span>
          <span className="text-xs text-slate-400 tabular-nums">
            {activeClub.leagueStats.won}W {activeClub.leagueStats.drawn}D {activeClub.leagueStats.lost}L
          </span>
        </div>

        <div className="rounded-xl bg-[#131D28] border border-white/8 p-4 flex flex-col gap-1">
          <span className="text-xs text-slate-400">Starting XI Rating</span>
          <span className="font-mono tabular-nums text-2xl font-bold text-white">
            {power.overall} OVR
          </span>
          <span className="text-xs text-slate-400 tabular-nums">
            {activeClub.formation} · Avg Stamina {power.avgStamina}%
          </span>
        </div>

        <div className="rounded-xl bg-[#131D28] border border-white/8 p-4 flex flex-col gap-1">
          <span className="text-xs text-slate-400">Dynasty &amp; Maverick Score</span>
          <span className="font-mono tabular-nums text-2xl font-bold text-amber-400">
            {activeClub.dynastyPoints} Pts
          </span>
          <span className="text-xs text-slate-400 tabular-nums">
            Includes {activeClub.maverickPoints} Maverick Bonus Pts
          </span>
        </div>
      </div>

      {/* Rivalry Analytics Recharts Section */}
      <RivalryAnalytics
        clubs={clubs}
        rivalryHistory={rivalryHistory}
        season={season}
        currentMatchweek={currentMatchweek}
        totalClubs={clubs.length}
        viewerClubIds={viewerClubIds}
      />

      {/* Club Spaces Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('SQUAD')}
          className="rounded-xl bg-[#131D28] hover:bg-[#172330] border border-white/8 p-4 text-left transition-colors cursor-pointer flex flex-col gap-1.5"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>17-Player Squad Space</span>
            <span className="font-mono text-emerald-400 font-bold">
              {activeClub.squad.length}/{MAX_FIRST_TEAM_SLOTS}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-[#0B1117] overflow-hidden">
            <div
              className="h-full bg-emerald-500"
              style={{ width: `${Math.min(100, (activeClub.squad.length / MAX_FIRST_TEAM_SLOTS) * 100)}%` }}
            />
          </div>
          <span className="text-[11px] text-slate-400">11 XI + {Math.max(0, activeClub.squad.length - 11)} Bench · Manage Squad →</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('ACADEMY_PRO')}
          className="rounded-xl bg-[#131D28] hover:bg-[#172330] border border-white/8 p-4 text-left transition-colors cursor-pointer flex flex-col gap-1.5"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Academy Intelligence</span>
            <span className="font-mono text-amber-400 font-bold">
              {academyCount}/{MAX_ACADEMY_SLOTS} Slots
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-[#0B1117] overflow-hidden">
            <div
              className="h-full bg-amber-400"
              style={{ width: `${Math.min(100, (academyCount / MAX_ACADEMY_SLOTS) * 100)}%` }}
            />
          </div>
          <span className="text-[11px] text-slate-400">100-Pt Rubric, IDP &amp; Paid Training →</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('CLUB_HQ', 'STAFF')}
          className="rounded-xl bg-[#131D28] hover:bg-[#172330] border border-white/8 p-4 text-left transition-colors cursor-pointer flex flex-col gap-1.5"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Club Staff Space</span>
            <span className="font-mono text-white font-bold">
              {filledStaff}/{MAX_STAFF_SLOTS}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-[#0B1117] overflow-hidden">
            <div
              className="h-full bg-sky-400"
              style={{ width: `${(filledStaff / MAX_STAFF_SLOTS) * 100}%` }}
            />
          </div>
          <span className="text-[11px] text-slate-400">Coach, Scout, Medical, Commercial →</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('CLUB_HQ', 'STADIUM')}
          className="rounded-xl bg-[#131D28] hover:bg-[#172330] border border-white/8 p-4 text-left transition-colors cursor-pointer flex flex-col gap-1.5"
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Stadium Setup</span>
            <span className="font-mono text-emerald-400 font-bold">
              Lvl {activeClub.facilities.stadium}/5
            </span>
          </div>
          <p className="text-xs font-semibold text-white truncate">
            {activeClub.stadiumName} · {activeClub.ticketTier}
          </p>
          <span className="text-[11px] text-slate-400 truncate">
            {FACILITY_META.stadium.levelEffect(activeClub.facilities.stadium)}
          </span>
        </button>
      </div>

      {/* 2-Column Management & Rivalry Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl bg-[#131D28] border border-white/8 p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-2xl font-bold text-white flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-emerald-400" />
              <span>Automated Spend &amp; Matchday Cashflow</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('CLUB_HQ', 'INVESTMENT')}
              className="text-xs text-emerald-400 hover:text-emerald-300 font-medium cursor-pointer"
            >
              Investments &amp; HQ →
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#0B1117] rounded-lg p-4 border border-white/6 text-xs tabular-nums">
            <div>
              <p className="text-slate-400">Salaries Paid</p>
              <p className="font-mono text-sm font-bold text-rose-400 mt-0.5">
                -${(spend.salary + spend.staff).toFixed(2)}M
              </p>
            </div>
            <div>
              <p className="text-slate-400">Infrastructure</p>
              <p className="font-mono text-sm font-bold text-rose-400 mt-0.5">
                -${spend.infrastructure.toFixed(2)}M
              </p>
            </div>
            <div>
              <p className="text-slate-400">Training</p>
              <p className="font-mono text-sm font-bold text-rose-400 mt-0.5">
                -${spend.training.toFixed(2)}M
              </p>
            </div>
            <div>
              <p className="text-slate-400">Transfers &amp; Scout</p>
              <p className="font-mono text-sm font-bold text-rose-400 mt-0.5">
                -${(spend.transfers + spend.scouting).toFixed(2)}M
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#0B1117] rounded-lg p-3.5 border border-white/6 text-xs tabular-nums">
            <div>
              <p className="text-slate-400">Next Match Tickets</p>
              <p className="font-mono text-sm font-bold text-emerald-400 mt-0.5">
                +${cashflow.tickets.toFixed(2)}M
              </p>
            </div>
            <div>
              <p className="text-slate-400">Fan Zone</p>
              <p className="font-mono text-sm font-bold text-emerald-400 mt-0.5">
                +${cashflow.fanzone.toFixed(2)}M
              </p>
            </div>
            <div>
              <p className="text-slate-400">Sponsors ({activeClub.sponsors.length}/3)</p>
              <p className="font-mono text-sm font-bold text-emerald-400 mt-0.5">
                +${cashflow.sponsors.toFixed(2)}M
              </p>
            </div>
            <div>
              <p className="text-slate-400">Weekly Wage Bill</p>
              <p className="font-mono text-sm font-bold text-rose-400 mt-0.5">
                -${cashflow.wages.toFixed(2)}M
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('SQUAD')}
              className="p-3.5 rounded-lg bg-[#0B1117] hover:bg-[#192634] border border-white/8 text-left transition-colors cursor-pointer"
            >
              <p className="font-semibold text-white">Adjust Formation</p>
              <p className="text-slate-400 mt-0.5">Swap tired legs or try 3-4-3 for Maverick pts</p>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('ACADEMY_PRO')}
              className="p-3.5 rounded-lg bg-[#0B1117] hover:bg-[#192634] border border-white/8 text-left transition-colors cursor-pointer"
            >
              <p className="font-semibold text-white">Run Paid Training</p>
              <p className="text-slate-400 mt-0.5">Auto-deducts session fee &amp; boosts players</p>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('CLUB_HQ', 'SPONSORS')}
              className="p-3.5 rounded-lg bg-[#0B1117] hover:bg-[#192634] border border-white/8 text-left transition-colors cursor-pointer"
            >
              <p className="font-semibold text-white">Sign Sponsors ({activeClub.sponsors.length}/3)</p>
              <p className="text-slate-400 mt-0.5">
                {activeClub.sponsors.length === 0
                  ? 'Sign deals now for immediate cash!'
                  : 'Track season bonus objectives'}
              </p>
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl bg-[#131D28] border border-white/8 p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-2xl font-bold text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-amber-400" />
              <span>Brother Rivalry Scoreboard</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('MAVERICK')}
              className="text-xs text-amber-400 hover:text-amber-300 font-medium cursor-pointer"
            >
              Maverick Rules →
            </button>
          </div>

          <div className="space-y-2.5">
            {brothers.map((c) => {
              const canSeePrivate = !viewerClubIds || viewerClubIds.has(c.id);
              return (
                <div
                  key={c.id}
                  className="rounded-lg bg-[#0B1117] border border-white/8 p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ClubCrest
                      crestId={c.crestId}
                      crestImageUrl={c.crestImageUrl}
                      primaryColor={c.primaryColor}
                      secondaryColor={c.secondaryColor}
                      size={34}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{c.name}</p>
                      <p className="text-xs text-slate-400 tabular-nums">
                        {c.ownerName} · {c.leagueStats.points} League Pts ·{' '}
                        {canSeePrivate ? `$${c.budget.toFixed(1)}M` : 'Internal Stats Private'}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono tabular-nums text-base font-bold text-amber-400">
                      {c.dynastyPoints}
                    </p>
                    <p className="text-[10px] text-slate-500">DYNASTY</p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-2 border-t border-white/8 flex flex-col gap-2">
            <p className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-amber-400" />
              <span>Recent Maverick Awards</span>
            </p>
            {recentMavericks.length === 0 ? (
              <p className="text-xs text-slate-500 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Play differently from your brother to unlock special bonus points!</span>
              </p>
            ) : (
              recentMavericks.slice(0, 2).map((m) => (
                <div key={m.id} className="text-xs text-slate-300 flex items-center justify-between gap-2">
                  <span className="truncate">
                    <strong className="text-white">{m.title}</strong> · {m.clubName}
                  </span>
                  <span className="font-mono text-amber-400 shrink-0">+{m.points}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
