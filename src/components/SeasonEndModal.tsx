import React from 'react';
import { ArrowRight, Award, Sparkles, Star, TrendingUp } from 'lucide-react';
import { Club, SeasonSummary } from '../types/game';
import { soundEngine } from '../utils/audio';
import { ChampionsCupTrophyIcon, OvrMeritTrophyIcon, SoccerTrophyIcon } from './ClubCrest';

interface SeasonEndModalProps {
  summary: SeasonSummary;
  clubs: Club[];
  championsCupWinnerName?: string;
  onStartNextSeason: () => void;
}

export const SeasonEndModal: React.FC<SeasonEndModalProps> = ({
  summary,
  clubs,
  championsCupWinnerName,
  onStartNextSeason,
}) => {
  const brothers = clubs.filter((c) => c.isHuman);

  return (
    <div className="fixed inset-0 z-50 bg-[#080D13]/95 flex items-center justify-center p-4 md:p-8 overflow-y-auto">
      <div className="w-full max-w-4xl rounded-2xl bg-[#131D28] border border-white/10 p-6 md:p-8 flex flex-col gap-6">
        {/* Champion + OVR Merit Trophy Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div className="flex items-center gap-4">
            <SoccerTrophyIcon size={56} />
            <div>
              <p className="text-xs font-medium text-amber-400">
                Season {summary.season} Finale &amp; Annual Trophy Ceremony
              </p>
              <h2 className="font-display text-3xl md:text-4xl font-extrabold text-white tracking-tight">
                {summary.champion.name} Crowned Champions!
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {summary.champion.points} League Pts · All squads aged +1 year and progressed
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              soundEngine.playWhistle();
              onStartNextSeason();
            }}
            className="flex items-center gap-2 px-6 py-3.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>Enter Season {summary.season + 1}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* OVR Merit & Champions Cup Trophy Winners */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {summary.ovrMeritWinner && (
            <div className="rounded-xl bg-gradient-to-r from-emerald-500/15 via-[#0B1117] to-amber-400/10 border border-emerald-400/35 p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <OvrMeritTrophyIcon size={44} />
                <div>
                  <p className="text-[11px] font-mono text-emerald-400">
                    OVR MERIT TROPHY (+50 Dynasty · +$2.0M)
                  </p>
                  <h3 className="font-display text-2xl font-bold text-white">
                    {summary.ovrMeritWinner.name}
                  </h3>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-400">Peak Merit XI</p>
                <p className="font-mono text-xl font-bold text-emerald-400">
                  {summary.ovrMeritWinner.avgOvr} OVR
                </p>
              </div>
            </div>
          )}

          {championsCupWinnerName && (
            <div className="rounded-xl bg-gradient-to-r from-sky-500/15 via-[#0B1117] to-cyan-400/10 border border-sky-400/35 p-4 flex items-center gap-3.5">
              <ChampionsCupTrophyIcon size={44} />
              <div>
                <p className="text-[11px] font-mono text-sky-300">
                  CHAMPIONS LEAGUE CUP WINNER
                </p>
                <h3 className="font-display text-2xl font-bold text-white">
                  {championsCupWinnerName}
                </h3>
                <p className="text-xs text-slate-400 flex items-center gap-1">
                  <Star className="w-3 h-3 text-sky-400" />
                  <span>Season {summary.season} Knockout Cup Holder</span>
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Brother Prize & Dynasty Comparison (supports 3 brothers) */}
        <div
          className={`grid grid-cols-1 gap-4 ${
            brothers.length >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'
          }`}
        >
          {brothers.map((b) => (
            <div
              key={b.id}
              className="rounded-xl bg-[#0B1117] border border-white/8 p-4 flex items-center justify-between gap-3"
            >
              <div>
                <p className="text-xs text-slate-400">{b.ownerName}</p>
                <p className="font-display text-xl font-bold text-white">{b.name}</p>
                <p className="text-xs text-emerald-400 font-mono tabular-nums mt-0.5">
                  Prize: +${(summary.prizePayouts[b.id] ?? 0).toFixed(2)}M
                </p>
                <p className="text-[11px] text-amber-400 font-mono mt-0.5">
                  {b.trophies}L · {b.cupTrophies ?? 0}C · {b.ovrTrophies ?? 0} OVR
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-amber-400">Dynasty</p>
                <p className="font-mono tabular-nums text-2xl font-bold text-white">
                  {b.dynastyPoints}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Sponsor Payouts & Youth Academy Graduates */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl bg-[#0B1117] border border-white/8 p-4 flex flex-col gap-2.5">
            <h4 className="font-display text-xl font-bold text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-400" />
              <span>Sponsor Objective Bonuses</span>
            </h4>
            {summary.sponsorBonuses.length === 0 ? (
              <p className="text-xs text-slate-400">No sponsor season objectives completed this year.</p>
            ) : (
              summary.sponsorBonuses.map((sb, idx) => (
                <div key={idx} className="flex items-center justify-between text-xs">
                  <span className="text-slate-300">
                    <strong className="text-white">{sb.clubName}</strong> · {sb.sponsorName}
                  </span>
                  <span className="font-mono text-emerald-400 font-bold">+${sb.bonus.toFixed(1)}M</span>
                </div>
              ))
            )}
          </div>

          <div className="rounded-xl bg-[#0B1117] border border-white/8 p-4 flex flex-col gap-2.5">
            <h4 className="font-display text-xl font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <span>New Youth Academy Graduates</span>
            </h4>
            {summary.youthGraduates.map((yg) => (
              <div key={yg.player.id} className="flex items-center justify-between text-xs">
                <span className="text-slate-300">
                  <strong className="text-white">{yg.player.name}</strong> ({yg.player.position}) → {yg.clubName}
                </span>
                <span className="font-mono text-amber-400 font-bold">
                  {yg.player.ovr} OVR / {yg.player.potential} POT
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Top Player Growth */}
        {summary.topDevelopments.length > 0 && (
          <div className="rounded-xl bg-[#0B1117] border border-white/8 p-4 flex flex-col gap-2">
            <h4 className="font-display text-xl font-bold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              <span>Training Complex Breakout Players</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {summary.topDevelopments.map((d, i) => (
                <div key={i} className="text-xs text-slate-300 flex items-center justify-between bg-[#131D28] px-3 py-2 rounded">
                  <span className="truncate">{d.playerName} ({d.clubName})</span>
                  <span className="font-mono text-emerald-400 font-bold shrink-0">
                    {d.oldOvr} → {d.newOvr}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
