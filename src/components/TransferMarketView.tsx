import React, { useMemo, useState } from 'react';
import { RefreshCw, Search, UserPlus, Wallet } from 'lucide-react';
import { MAX_FIRST_TEAM_SLOTS } from '../data/generator';
import { ActiveTab, Club, Player, Position } from '../types/game';
import { soundEngine } from '../utils/audio';
import { PlayerAvatar } from './PlayerAvatar';

interface TransferMarketViewProps {
  club: Club;
  marketPool: Player[];
  onSignPlayer: (player: Player, finalCost: number) => void;
  onRefreshMarket: () => void;
  onNavigate?: (tab: ActiveTab) => void;
}

export const TransferMarketView: React.FC<TransferMarketViewProps> = ({
  club,
  marketPool,
  onSignPlayer,
  onRefreshMarket,
  onNavigate,
}) => {
  const [posFilter, setPosFilter] = useState<'ALL' | Position>('ALL');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'ovr' | 'potential' | 'value' | 'age'>('ovr');

  const scoutDiscount = club.staff.CHIEF_SCOUT
    ? club.staff.CHIEF_SCOUT.level === 1
      ? 0.03
      : club.staff.CHIEF_SCOUT.level === 2
        ? 0.07
        : club.staff.CHIEF_SCOUT.level === 3
          ? 0.12
          : 0.18
    : 0;

  const filtered = useMemo(() => {
    return marketPool
      .filter((p) => (posFilter === 'ALL' ? true : p.position === posFilter))
      .filter((p) =>
        search.trim()
          ? p.name.toLowerCase().includes(search.toLowerCase()) ||
            p.trait.toLowerCase().includes(search.toLowerCase()) ||
            p.nationality.toLowerCase().includes(search.toLowerCase())
          : true
      )
      .sort((a, b) => {
        if (sortBy === 'ovr') return b.ovr - a.ovr;
        if (sortBy === 'potential') return b.potential - a.potential;
        if (sortBy === 'age') return a.age - b.age;
        return a.value - b.value;
      });
  }, [marketPool, posFilter, search, sortBy]);

  return (
    <div className="flex flex-col gap-6">
      {/* Filter & Scout Bar */}
      <div className="rounded-xl bg-[#131D28] border border-white/8 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {(['ALL', 'GK', 'DEF', 'MID', 'FWD'] as const).map((pos) => (
            <button
              key={pos}
              onClick={() => {
                soundEngine.playClick();
                setPosFilter(pos);
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                posFilter === pos
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-[#0B1117] text-slate-300 border border-white/10 hover:bg-[#1B2837]'
              }`}
            >
              {pos === 'ALL' ? 'All Positions' : pos}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search name, trait, nation..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 pr-3 py-2 rounded-lg bg-[#0B1117] border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500 w-52"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="px-3 py-2 rounded-lg bg-[#0B1117] border border-white/10 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
          >
            <option value="ovr">Sort: Highest OVR</option>
            <option value="potential">Sort: Highest Potential</option>
            <option value="value">Sort: Lowest Price</option>
            <option value="age">Sort: Youngest</option>
          </select>

          <button
            onClick={() => {
              soundEngine.playClick();
              onRefreshMarket();
            }}
            disabled={club.budget < 0.5}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              club.budget >= 0.5
                ? 'bg-[#1B2837] hover:bg-[#25364A] text-white cursor-pointer'
                : 'bg-[#0B1117] text-slate-600 cursor-not-allowed'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />
            <span>Scout New Targets ($0.5M)</span>
          </button>
        </div>
      </div>

      {/* Low Budget Rescue Notice */}
      {club.budget < 1.5 && onNavigate && (
        <div className="rounded-xl bg-amber-400/10 border border-amber-400/35 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-amber-200">
            <Wallet className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              Low Transfer Budget (${club.budget.toFixed(2)}M). Raise funds via New Investment, Player Trade, or recruit free talent in Academy Setup!
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('CLUB_HQ')}
              className="px-3 py-1.5 rounded bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              New Investment &amp; Academy
            </button>
            <button
              type="button"
              onClick={() => onNavigate('TRADES')}
              className="px-3 py-1.5 rounded bg-[#0B1117] text-white border border-white/15 text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Brother Trade
            </button>
          </div>
        </div>
      )}

      {/* Scout Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-1 text-xs text-slate-400">
        <span>
          Showing {filtered.length} Available Players · 17-Player Squad Space:{' '}
          <strong className="text-white font-mono tabular-nums">
            {club.squad.length}/{MAX_FIRST_TEAM_SLOTS}
          </strong>
        </span>
        <span>
          Chief Scout Discount:{' '}
          <span className="text-emerald-400 font-mono tabular-nums font-semibold">
            {Math.round(scoutDiscount * 100)}%
          </span>{' '}
          · Sign a 78+ Potential player under $3.0M for +20 Maverick Pts
        </span>
      </div>

      {/* Market Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filtered.map((p) => {
          const finalPrice = Number((p.value * (1 - scoutDiscount)).toFixed(2));
          const squadFull = club.squad.length >= MAX_FIRST_TEAM_SLOTS;
          const canAfford = club.budget >= finalPrice && !squadFull;
          const isBargainGem = p.potential >= 78 && finalPrice <= 3.0;

          return (
            <div
              key={p.id}
              className="rounded-xl bg-[#131D28] border border-white/8 p-4 flex flex-col justify-between gap-4 hover:border-white/15 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <PlayerAvatar
                    id={p.id}
                    name={p.name}
                    position={p.position}
                    age={p.age}
                    isYouthGraduate={p.isYouthGraduate}
                    ovr={p.ovr}
                    accentColor={isBargainGem ? '#FBBF24' : '#10B981'}
                    size={46}
                  />
                  <div className="min-w-0">
                    <p className="text-xs text-slate-400 font-mono">
                      {p.position} · {p.nationality} · Age {p.age}
                    </p>
                    <h4 className="font-display text-xl font-bold text-white truncate">
                      {p.name}
                    </h4>
                    <p className="text-xs text-slate-400 mt-0.5 truncate">
                      {p.trait}
                      {isBargainGem ? ' · Hidden Gem' : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right">
                    <p className="text-[11px] text-slate-400">POT</p>
                    <p className="font-mono tabular-nums text-sm font-bold text-amber-400">
                      {p.potential}
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-lg bg-[#0B1117] border border-white/10 flex flex-col items-center justify-center">
                    <span className="font-mono tabular-nums text-base font-bold text-emerald-400 leading-none">
                      {p.ovr}
                    </span>
                    <span className="text-[9px] text-slate-500">OVR</span>
                  </div>
                </div>
              </div>

              {/* Attribute Strip */}
              <div className="grid grid-cols-5 gap-1.5 text-center bg-[#0B1117] rounded-lg p-2 border border-white/6">
                {[
                  { lbl: 'PAC', val: p.pace },
                  { lbl: 'SHO', val: p.shooting },
                  { lbl: 'PAS', val: p.passing },
                  { lbl: 'DEF', val: p.defending },
                  { lbl: 'PHY', val: p.physical },
                ].map((stat) => (
                  <div key={stat.lbl}>
                    <p className="text-[10px] text-slate-500">{stat.lbl}</p>
                    <p className="font-mono tabular-nums text-xs font-semibold text-slate-200">
                      {stat.val}
                    </p>
                  </div>
                ))}
              </div>

              {/* Sign Action */}
              <div className="flex items-center justify-between gap-3 pt-1">
                <div>
                  <p className="font-mono tabular-nums text-sm font-bold text-white">
                    ${finalPrice.toFixed(2)}M
                  </p>
                  <p className="font-mono tabular-nums text-[11px] text-slate-400">
                    Wage ${p.wage.toFixed(2)}M/wk
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => onSignPlayer(p, finalPrice)}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    canAfford
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                      : 'bg-[#0B1117] text-slate-600 border border-white/8 cursor-not-allowed'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>
                    {squadFull
                      ? '17/17 Squad Full'
                      : club.budget < finalPrice
                        ? 'Need More Cash'
                        : 'Sign Player'}
                  </span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
