import React, { useState } from 'react';
import { Award, Flame, History, Play, Shield, Sparkles, Star, Trophy } from 'lucide-react';
import { sortLeagueTable } from '../engine/simulation';
import {
  ChampionsCupState,
  ChampionsCupTie,
  Club,
  Fixture,
  LeagueConfig,
  MaverickAward,
  SeasonRecord,
} from '../types/game';
import {
  ChampionsCupTrophyIcon,
  ClubCrest,
  OvrMeritTrophyIcon,
  SoccerTrophyIcon,
} from './ClubCrest';
import { PlayerAvatar } from './PlayerAvatar';

interface LeagueViewProps {
  config: LeagueConfig;
  clubs: Club[];
  fixtures: Fixture[];
  championsCup?: ChampionsCupState;
  currentMatchweek: number;
  seasonHistory: SeasonRecord[];
  onPlayCupTie?: (tie: ChampionsCupTie) => void;
}

export const LeagueView: React.FC<LeagueViewProps> = ({
  config,
  clubs,
  fixtures,
  championsCup,
  currentMatchweek,
  seasonHistory,
  onPlayCupTie,
}) => {
  const [leagueTab, setLeagueTab] = useState<
    'STANDINGS' | 'CHAMPIONS_CUP' | 'TROPHIES' | 'SEASON_HISTORY'
  >('STANDINGS');
  const [selectedHistorySeason, setSelectedHistorySeason] = useState<number>(
    seasonHistory[0]?.season ?? 1
  );

  const standings = sortLeagueTable(clubs);
  const mwFixtures = fixtures.filter((f) => f.matchweek === currentMatchweek);
  const recentFixtures = fixtures.filter((f) => f.played).slice(-8).reverse();

  const topScorers = clubs
    .flatMap((c) =>
      c.squad.map((p) => ({
        player: p,
        clubName: c.name,
        clubColor: c.primaryColor,
      }))
    )
    .filter((x) => x.player.goals > 0 || x.player.assists > 0)
    .sort((a, b) => b.player.goals - a.player.goals || b.player.assists - a.player.assists)
    .slice(0, 8);

  const activeSeasonRecord =
    seasonHistory.find((r) => r.season === selectedHistorySeason) ?? seasonHistory[0];

  const semifinals = (championsCup?.ties || []).filter((t) => t.round === 'SEMIFINAL');
  const finalTie = (championsCup?.ties || []).find((t) => t.round === 'FINAL');

  const renderCupTieCard = (tie: ChampionsCupTie) => {
    const home = clubs.find((c) => c.id === tie.homeClubId);
    const away = clubs.find((c) => c.id === tie.awayClubId);
    const ready = Boolean(home && away);
    const isAiVsAi = Boolean(home && away && !home.isHuman && !away.isHuman);

    return (
      <div
        key={tie.id}
        className={`rounded-xl p-4 border flex flex-col gap-3 ${
          tie.round === 'FINAL'
            ? 'bg-gradient-to-br from-sky-500/15 via-[#0B1117] to-amber-400/10 border-sky-400/40'
            : 'bg-[#0B1117] border-white/10'
        }`}
      >
        <div className="flex items-center justify-between text-[11px] font-mono">
          <span className={tie.round === 'FINAL' ? 'text-sky-300 font-bold' : 'text-slate-400'}>
            {tie.round === 'FINAL' ? 'CHAMPIONS CUP GRAND FINAL' : `SEMIFINAL ${tie.slot}`}
          </span>
          <span className={tie.played ? 'text-emerald-400 font-bold' : 'text-amber-300'}>
            {tie.played ? 'FINAL' : ready ? 'READY TO PLAY' : 'AWAITING WINNERS'}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {home ? (
              <>
                <ClubCrest
                  crestId={home.crestId}
                  crestImageUrl={home.crestImageUrl}
                  primaryColor={home.primaryColor}
                  secondaryColor={home.secondaryColor}
                  size={28}
                />
                <span
                  className={`text-sm font-semibold truncate ${
                    tie.winnerClubId === home.id ? 'text-emerald-300' : 'text-white'
                  }`}
                >
                  {home.name}
                </span>
              </>
            ) : (
              <span className="text-xs text-slate-500">Winner SF 1</span>
            )}
          </div>

          <div className="px-3 py-1 rounded bg-[#131D28] border border-white/10 font-mono text-sm font-bold text-white shrink-0">
            {tie.played ? (
              <span>
                {tie.homeGoals} - {tie.awayGoals}
                {tie.homePenalties !== undefined && (
                  <span className="block text-[10px] text-sky-300 text-center">
                    ({tie.homePenalties}-{tie.awayPenalties}p)
                  </span>
                )}
              </span>
            ) : (
              'vs'
            )}
          </div>

          <div className="flex items-center justify-end gap-2 min-w-0 flex-1">
            {away ? (
              <>
                <span
                  className={`text-sm font-semibold truncate text-right ${
                    tie.winnerClubId === away.id ? 'text-emerald-300' : 'text-white'
                  }`}
                >
                  {away.name}
                </span>
                <ClubCrest
                  crestId={away.crestId}
                  crestImageUrl={away.crestImageUrl}
                  primaryColor={away.primaryColor}
                  secondaryColor={away.secondaryColor}
                  size={28}
                />
              </>
            ) : (
              <span className="text-xs text-slate-500">Winner SF 2</span>
            )}
          </div>
        </div>

        {!tie.played && ready && onPlayCupTie && (
          <button
            type="button"
            onClick={() => onPlayCupTie(tie)}
            className="w-full py-2 px-3 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>{isAiVsAi ? 'Simulate AI Cup Tie' : 'Kick Off Cup Match'}</span>
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Sub-navigation Tabs inside LeagueView */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#131D28] border border-white/8 px-5 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setLeagueTab('STANDINGS')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              leagueTab === 'STANDINGS'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-[#0B1117] text-slate-300 hover:text-white border border-white/10'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>Standings</span>
          </button>

          <button
            type="button"
            onClick={() => setLeagueTab('CHAMPIONS_CUP')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              leagueTab === 'CHAMPIONS_CUP'
                ? 'bg-sky-400 text-slate-950'
                : 'bg-[#0B1117] text-slate-300 hover:text-white border border-white/10'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Champions Cup</span>
          </button>

          <button
            type="button"
            onClick={() => setLeagueTab('TROPHIES')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              leagueTab === 'TROPHIES'
                ? 'bg-amber-400 text-slate-950'
                : 'bg-[#0B1117] text-slate-300 hover:text-white border border-white/10'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            <span>Trophies</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (seasonHistory.length > 0 && !seasonHistory.some((s) => s.season === selectedHistorySeason)) {
                setSelectedHistorySeason(seasonHistory[0].season);
              }
              setLeagueTab('SEASON_HISTORY');
            }}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              leagueTab === 'SEASON_HISTORY'
                ? 'bg-amber-400 text-slate-950'
                : 'bg-[#0B1117] text-slate-300 hover:text-white border border-white/10'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>History ({seasonHistory.length})</span>
          </button>
        </div>

        <span className="text-xs text-slate-400 font-mono">
          {config.leagueName} · Season {config.seasonNumber} · League, Cup &amp; Merit Trophies
        </span>
      </div>

      {leagueTab === 'STANDINGS' ? (
        <>
          {/* Live Standings Table */}
          <div className="rounded-xl bg-[#131D28] border border-white/8 overflow-hidden">
            <div className="px-5 py-4 border-b border-white/8 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs text-emerald-400 font-medium">
                  Season {config.seasonNumber} Live Standings
                </p>
                <h3 className="font-display text-2xl font-bold text-white">
                  {config.leagueName}
                </h3>
              </div>
              <span className="text-xs text-slate-400">
                3 pts Win · 1 pt Draw · Tiebreak: GD then GF · Public League View
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-white/8 text-xs text-slate-400 font-medium">
                    <th className="py-3 px-4 w-10">#</th>
                    <th className="py-3 px-4">Club</th>
                    <th className="py-3 px-3 text-right">P</th>
                    <th className="py-3 px-3 text-right">W</th>
                    <th className="py-3 px-3 text-right">D</th>
                    <th className="py-3 px-3 text-right">L</th>
                    <th className="py-3 px-3 text-right">GF</th>
                    <th className="py-3 px-3 text-right">GA</th>
                    <th className="py-3 px-3 text-right">GD</th>
                    <th className="py-3 px-4 text-right text-white">PTS</th>
                    <th className="py-3 px-4 text-right text-amber-400">Trophies</th>
                    <th className="py-3 px-4 text-right text-amber-300">Dynasty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6">
                  {standings.map((c, idx) => {
                    const gd = c.leagueStats.gf - c.leagueStats.ga;
                    return (
                      <tr
                        key={c.id}
                        className={c.isHuman ? 'bg-white/[0.03]' : 'hover:bg-white/[0.02]'}
                      >
                        <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <ClubCrest
                              crestId={c.crestId}
                              crestImageUrl={c.crestImageUrl}
                              primaryColor={c.primaryColor}
                              secondaryColor={c.secondaryColor}
                              size={28}
                            />
                            <div>
                              <p className="font-semibold text-white">
                                {c.name}{' '}
                                {c.isHuman && (
                                  <span className="text-xs font-normal text-emerald-400">
                                    · {c.ownerName}
                                  </span>
                                )}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-300">
                          {c.leagueStats.played}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-300">
                          {c.leagueStats.won}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-300">
                          {c.leagueStats.drawn}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-300">
                          {c.leagueStats.lost}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-400">
                          {c.leagueStats.gf}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-400">
                          {c.leagueStats.ga}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-300">
                          {gd > 0 ? `+${gd}` : gd}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-white">
                          {c.leagueStats.points}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-amber-400">
                          {c.trophies}L · {c.cupTrophies ?? 0}C · {c.ovrTrophies ?? 0}OVR
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-400 font-semibold">
                          {c.isHuman ? c.dynastyPoints : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Fixtures + Golden Boot */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl bg-[#131D28] border border-white/8 p-5 flex flex-col gap-4">
              <h4 className="font-display text-xl font-bold text-white">
                Matchweek {currentMatchweek} Schedule
              </h4>
              <div className="flex flex-col gap-2.5">
                {mwFixtures.map((f) => {
                  const home = clubs.find((c) => c.id === f.homeClubId);
                  const away = clubs.find((c) => c.id === f.awayClubId);
                  if (!home || !away) return null;
                  return (
                    <div
                      key={f.id}
                      className={`rounded-lg p-3 border flex items-center justify-between gap-2 text-sm ${
                        f.isBrotherDerby
                          ? 'bg-amber-400/10 border-amber-400/35'
                          : 'bg-[#0B1117] border-white/8'
                      }`}
                    >
                      <span className="font-medium text-white truncate flex-1 text-right">
                        {home.name}
                      </span>
                      <span className="px-2.5 py-1 rounded bg-[#131D28] font-mono tabular-nums text-xs text-slate-300 shrink-0">
                        {f.played ? `${f.homeGoals} - ${f.awayGoals}` : 'vs'}
                      </span>
                      <span className="font-medium text-white truncate flex-1">
                        {away.name}
                      </span>
                    </div>
                  );
                })}
              </div>

              {recentFixtures.length > 0 && (
                <div className="pt-2 border-t border-white/8">
                  <p className="text-xs font-medium text-slate-400 mb-2">Recent Results</p>
                  <div className="space-y-1.5">
                    {recentFixtures.slice(0, 4).map((f) => {
                      const home = clubs.find((c) => c.id === f.homeClubId);
                      const away = clubs.find((c) => c.id === f.awayClubId);
                      if (!home || !away) return null;
                      return (
                        <div key={f.id} className="flex items-center justify-between text-xs text-slate-300">
                          <span className="text-slate-500 font-mono">MW{f.matchweek}</span>
                          <span>
                            {home.shortCode} <strong className="font-mono text-white">{f.homeGoals}-{f.awayGoals}</strong> {away.shortCode}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-xl bg-[#131D28] border border-white/8 p-5 flex flex-col gap-4">
              <h4 className="font-display text-xl font-bold text-white">
                League Golden Boot Race
              </h4>
              {topScorers.length === 0 ? (
                <p className="text-xs text-slate-400">Play Matchweek 1 to kick off the Golden Boot race.</p>
              ) : (
                <div className="divide-y divide-white/6">
                  {topScorers.map((item, i) => (
                    <div key={item.player.id} className="py-2.5 flex items-center justify-between text-sm">
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs text-slate-500 w-5">{i + 1}</span>
                        <PlayerAvatar
                          id={item.player.id}
                          name={item.player.name}
                          position={item.player.position}
                          age={item.player.age}
                          isYouthGraduate={item.player.isYouthGraduate}
                          ovr={item.player.ovr}
                          accentColor={item.clubColor}
                          size={32}
                        />
                        <div>
                          <p className="font-medium text-white">{item.player.name}</p>
                          <p className="text-xs text-slate-400">
                            {item.clubName} · {item.player.position}
                          </p>
                        </div>
                      </div>
                      <div className="font-mono tabular-nums text-xs text-slate-300">
                        <strong className="text-emerald-400 text-sm">{item.player.goals}</strong>G ·{' '}
                        {item.player.assists}A
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      ) : leagueTab === 'CHAMPIONS_CUP' ? (
        /* CHAMPIONS LEAGUE CUP KNOCKOUT TOURNAMENT TAB */
        <div className="flex flex-col gap-6">
          <div className="rounded-xl bg-gradient-to-r from-sky-500/15 via-[#131D28] to-emerald-500/10 border border-sky-400/35 p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <ChampionsCupTrophyIcon size={52} />
              <div>
                <p className="text-xs font-mono text-sky-300 font-bold">
                  SEASON {config.seasonNumber} KNOCKOUT CUP · 4-CLUB BRACKET
                </p>
                <h3 className="font-display text-3xl font-bold text-white">
                  Champions League Cup
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Single-elimination Semifinals &amp; Grand Final with penalty shootouts · Champion wins Cup Trophy, +${(championsCup?.prizeAmount ?? 4.5).toFixed(1)}M &amp; +120 Dynasty Pts!
                </p>
              </div>
            </div>

            {championsCup?.championName && (
              <div className="px-4 py-2.5 rounded-xl bg-[#0B1117] border border-sky-400/40 text-right">
                <p className="text-[11px] font-mono text-sky-300">CUP CHAMPION</p>
                <p className="font-display text-xl font-bold text-white">
                  {championsCup.championName}
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl bg-[#131D28] border border-white/8 p-5 flex flex-col gap-4">
              <h4 className="font-display text-xl font-bold text-white">
                Semifinal Ties
              </h4>
              <div className="flex flex-col gap-3">
                {semifinals.map(renderCupTieCard)}
              </div>
            </div>

            <div className="rounded-xl bg-[#131D28] border border-white/8 p-5 flex flex-col gap-4">
              <h4 className="font-display text-xl font-bold text-white">
                Championship Final
              </h4>
              {finalTie ? renderCupTieCard(finalTie) : null}
              <div className="rounded-lg bg-[#0B1117] border border-white/8 p-4 text-xs text-slate-300 space-y-1.5">
                <p className="font-semibold text-white">Tournament Format &amp; Rewards</p>
                <p>• Semifinal Win: +$1.0M Bonus + 35 Dynasty Pts</p>
                <p>• Grand Final Winner: Champions Cup Silverware + +${(championsCup?.prizeAmount ?? 4.5).toFixed(1)}M + 120 Dynasty Pts</p>
                <p>• Tied after 90&apos;? Resolved instantly via sudden-death penalty shootout!</p>
              </div>
            </div>
          </div>
        </div>
      ) : leagueTab === 'TROPHIES' ? (
        /* TROPHY CABINET TAB */
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-xl bg-[#131D28] border border-amber-400/35 p-5 flex items-center gap-4">
              <SoccerTrophyIcon size={54} />
              <div>
                <p className="text-xs font-mono text-amber-400 font-bold">GOLD SILVERWARE</p>
                <h4 className="font-display text-2xl font-bold text-white">League Championship</h4>
                <p className="text-xs text-slate-400 mt-0.5">Awarded to 1st place at Season Finale (+100 Dynasty)</p>
              </div>
            </div>

            <div className="rounded-xl bg-[#131D28] border border-sky-400/35 p-5 flex items-center gap-4">
              <ChampionsCupTrophyIcon size={54} />
              <div>
                <p className="text-xs font-mono text-sky-300 font-bold">KNOCKOUT CUP</p>
                <h4 className="font-display text-2xl font-bold text-white">Champions League Cup</h4>
                <p className="text-xs text-slate-400 mt-0.5">Awarded to Champions Cup Final winner (+120 Dynasty)</p>
              </div>
            </div>

            <div className="rounded-xl bg-[#131D28] border border-emerald-400/35 p-5 flex items-center gap-4">
              <OvrMeritTrophyIcon size={54} />
              <div>
                <p className="text-xs font-mono text-emerald-400 font-bold">SQUAD EXCELLENCE</p>
                <h4 className="font-display text-2xl font-bold text-white">OVR Merit Trophy</h4>
                <p className="text-xs text-slate-400 mt-0.5">Highest Starting XI OVR at Season Finale (+50 Dynasty)</p>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#131D28] border border-white/8 p-5 flex flex-col gap-4">
            <h4 className="font-display text-2xl font-bold text-white">
              Club Honours Board — All Clubs
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[...clubs]
                .sort(
                  (a, b) =>
                    b.trophies + (b.cupTrophies ?? 0) + (b.ovrTrophies ?? 0) -
                    (a.trophies + (a.cupTrophies ?? 0) + (a.ovrTrophies ?? 0))
                )
                .map((c) => {
                  const total = c.trophies + (c.cupTrophies ?? 0) + (c.ovrTrophies ?? 0);
                  return (
                    <div
                      key={c.id}
                      className="rounded-xl bg-[#0B1117] border border-white/10 p-4 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <ClubCrest
                          crestId={c.crestId}
                          crestImageUrl={c.crestImageUrl}
                          primaryColor={c.primaryColor}
                          secondaryColor={c.secondaryColor}
                          size={36}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white truncate">{c.name}</p>
                          <p className="text-[11px] font-mono text-slate-400">
                            {c.trophies} League · {c.cupTrophies ?? 0} Cup · {c.ovrTrophies ?? 0} OVR
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-xl font-bold text-amber-400 shrink-0">
                        {total}
                      </span>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      ) : (
        /* SEASON HISTORY TAB */
        <div className="flex flex-col gap-6">
          <div className="rounded-xl bg-[#131D28] border border-white/8 p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <SoccerTrophyIcon size={36} />
              <div>
                <h3 className="font-display text-2xl font-bold text-white">
                  Season History &amp; Final League Tables
                </h3>
                <p className="text-xs text-slate-400">
                  Complete final league positions, Champions Cup winners, OVR Merit trophies, and champions from every completed season.
                </p>
              </div>
            </div>

            {seasonHistory.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {seasonHistory.map((rec) => (
                  <button
                    key={rec.season}
                    type="button"
                    onClick={() => setSelectedHistorySeason(rec.season)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold cursor-pointer ${
                      activeSeasonRecord?.season === rec.season
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-[#0B1117] text-slate-300 border border-white/10 hover:text-white'
                    }`}
                  >
                    Season {rec.season}
                  </button>
                ))}
              </div>
            )}
          </div>

          {!activeSeasonRecord ? (
            <div className="rounded-xl bg-[#131D28] border border-white/8 p-8 text-center">
              <SoccerTrophyIcon size={48} className="mx-auto mb-3 opacity-80" />
              <p className="font-display text-xl font-bold text-white">
                No Completed Seasons Recorded Yet
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Complete Season {config.seasonNumber} to archive every club&apos;s final position, goals, points, and trophies here.
              </p>
            </div>
          ) : (
            <>
              {/* Trophy Winners Banner for Selected Season */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-xl bg-[#131D28] border border-amber-400/35 p-4 flex items-center gap-3.5">
                  <SoccerTrophyIcon size={40} />
                  <div>
                    <p className="text-[11px] font-mono text-amber-400">
                      SEASON {activeSeasonRecord.season} CHAMPION
                    </p>
                    <p className="font-display text-xl font-bold text-white">
                      {activeSeasonRecord.championName}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-[#131D28] border border-sky-400/35 p-4 flex items-center gap-3.5">
                  <ChampionsCupTrophyIcon size={40} />
                  <div>
                    <p className="text-[11px] font-mono text-sky-300">CHAMPIONS CUP</p>
                    <p className="font-display text-xl font-bold text-white">
                      {activeSeasonRecord.championsCupWinnerName ?? 'Not Completed'}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-[#131D28] border border-emerald-400/35 p-4 flex items-center gap-3.5">
                  <OvrMeritTrophyIcon size={40} />
                  <div>
                    <p className="text-[11px] font-mono text-emerald-400">
                      OVR MERIT TROPHY
                    </p>
                    <p className="font-display text-xl font-bold text-white">
                      {activeSeasonRecord.ovrTrophyClubName ?? activeSeasonRecord.championName}
                    </p>
                    {activeSeasonRecord.ovrTrophyValue && (
                      <p className="text-xs text-slate-400 font-mono">
                        Peak XI Merit: {activeSeasonRecord.ovrTrophyValue} OVR
                      </p>
                    )}
                  </div>
                </div>

                <div className="rounded-xl bg-[#131D28] border border-white/10 p-4 flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-full bg-amber-400/15 border border-amber-400/30 flex items-center justify-center shrink-0">
                    <Award className="w-5 h-5 text-amber-400" />
                  </div>
                  <div>
                    <p className="text-[11px] font-mono text-slate-400">GOLDEN BOOT</p>
                    <p className="font-display text-xl font-bold text-white">
                      {activeSeasonRecord.topScorerName}
                    </p>
                    <p className="text-xs text-slate-400">
                      {activeSeasonRecord.topScorerClub} · {activeSeasonRecord.topScorerGoals} Goals
                    </p>
                  </div>
                </div>
              </div>

              {/* Complete Final Positions & Key Stats Table for All Clubs */}
              <div className="rounded-xl bg-[#131D28] border border-white/8 overflow-hidden">
                <div className="px-5 py-4 border-b border-white/8 flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-display text-xl font-bold text-white">
                    Season {activeSeasonRecord.season} Final Standings — All Clubs
                  </h4>
                  <span className="text-xs font-mono text-slate-400">
                    Final League Positions · Goals · Points · Merit OVR
                  </span>
                </div>

                {activeSeasonRecord.standings && activeSeasonRecord.standings.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-white/8 text-xs text-slate-400 font-medium">
                          <th className="py-3 px-4 w-12">Pos</th>
                          <th className="py-3 px-4">Club</th>
                          <th className="py-3 px-3 text-right">P</th>
                          <th className="py-3 px-3 text-right">W</th>
                          <th className="py-3 px-3 text-right">D</th>
                          <th className="py-3 px-3 text-right">L</th>
                          <th className="py-3 px-3 text-right">GF</th>
                          <th className="py-3 px-3 text-right">GA</th>
                          <th className="py-3 px-3 text-right">GD</th>
                          <th className="py-3 px-4 text-right text-white">PTS</th>
                          <th className="py-3 px-3 text-right text-emerald-400">XI OVR</th>
                          <th className="py-3 px-4 text-right text-amber-400">Trophies Won</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/6">
                        {activeSeasonRecord.standings.map((row) => (
                          <tr
                            key={row.clubId}
                            className={row.isHuman ? 'bg-white/[0.03]' : 'hover:bg-white/[0.02]'}
                          >
                            <td className="py-3 px-4 font-mono font-bold text-slate-300">
                              #{row.rank}
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2.5">
                                <ClubCrest
                                  crestId={row.crestId}
                                  crestImageUrl={row.crestImageUrl}
                                  primaryColor={row.primaryColor}
                                  secondaryColor={row.secondaryColor}
                                  size={26}
                                />
                                <div>
                                  <span className="font-semibold text-white">{row.clubName}</span>
                                  {row.isHuman && (
                                    <span className="ml-2 text-xs text-emerald-400">
                                      · {row.ownerName}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-300">{row.played}</td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-300">{row.won}</td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-300">{row.drawn}</td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-300">{row.lost}</td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-300">{row.gf}</td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-400">{row.ga}</td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-300">
                              {row.gd > 0 ? `+${row.gd}` : row.gd}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-white">
                              {row.points}
                            </td>
                            <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-400 font-semibold">
                              {row.avgOvr}
                            </td>
                            <td className="py-3 px-4 text-right text-xs font-mono">
                              {row.wonLeagueTrophy && (
                                <span className="text-amber-400 font-bold mr-2">League</span>
                              )}
                              {row.wonChampionsCup && (
                                <span className="text-sky-300 font-bold mr-2">Cup</span>
                              )}
                              {row.wonOvrTrophy && (
                                <span className="text-emerald-400 font-bold">OVR</span>
                              )}
                              {!row.wonLeagueTrophy && !row.wonChampionsCup && !row.wonOvrTrophy && (
                                <span className="text-slate-500">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-5 text-xs text-slate-400 font-mono">
                    B1 #{activeSeasonRecord.brother1Rank} ({activeSeasonRecord.brother1Points} pts) ·
                    B2 #{activeSeasonRecord.brother2Rank} ({activeSeasonRecord.brother2Points} pts)
                    {activeSeasonRecord.brother3Rank
                      ? ` · B3 #${activeSeasonRecord.brother3Rank} (${activeSeasonRecord.brother3Points} pts)`
                      : ''}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

interface MaverickViewProps {
  brothers: Club[];
  feed: MaverickAward[];
  viewerClubIds?: Set<string>;
}

export const MaverickView: React.FC<MaverickViewProps> = ({
  brothers,
  feed,
  viewerClubIds,
}) => {
  const maverickRules = [
    {
      title: 'Tactical Chameleon',
      pts: '+25 Pts',
      desc: 'Win a match after switching to a different formation than your previous match.',
    },
    {
      title: 'Fearless Maverick',
      pts: '+30 Pts',
      desc: 'Win a match using a bold shape (3-4-3, 3-5-2, 5-3-2) or All-Out Press mentality.',
    },
    {
      title: 'Giant Killer',
      pts: '+40 Pts',
      desc: 'Defeat an opponent whose Starting XI OVR is at least 3 points higher than yours.',
    },
    {
      title: 'Youth Revolution',
      pts: '+30 Pts',
      desc: 'Win a league match with 3 or more U21 players (age ≤ 21) in your Starting XI.',
    },
    {
      title: 'Out-of-Position Genius',
      pts: '+25 Pts',
      desc: 'Trust a wildcard player out of their natural role in your Starting XI and win.',
    },
    {
      title: 'Brother Derby Supremacy',
      pts: '+50 Pts',
      desc: 'Defeat a rival brother in a Head-to-Head Brother Derby match.',
    },
    {
      title: 'Bargain Scout',
      pts: '+20 Pts',
      desc: 'Sign a player from the Transfer Market with 78+ Potential for $3.0M or less.',
    },
    {
      title: 'Brother Blockbuster Trade',
      pts: '+25 Pts',
      desc: 'Complete a direct multi-player swap deal with another brother.',
    },
    {
      title: 'Infrastructure Architect',
      pts: '+40 Pts',
      desc: 'End a season with 2+ more facility upgrades than your rivals — diverging strategies!',
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Brothers Dynasty Race (supports 2 or 3 brothers cleanly with privacy) */}
      <div
        className={`grid grid-cols-1 gap-4 ${
          brothers.length >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'
        }`}
      >
        {brothers.map((b) => {
          const canSeePrivate = !viewerClubIds || viewerClubIds.has(b.id);
          return (
            <div
              key={b.id}
              className="rounded-xl bg-[#131D28] border border-white/8 p-5 flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <ClubCrest
                  crestId={b.crestId}
                  crestImageUrl={b.crestImageUrl}
                  primaryColor={b.primaryColor}
                  secondaryColor={b.secondaryColor}
                  shortCode={b.shortCode}
                  size={48}
                />
                <div className="min-w-0">
                  <p className="text-xs text-slate-400">{b.ownerName}</p>
                  <h3 className="font-display text-xl font-bold text-white truncate">{b.name}</h3>
                  <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                    {b.trophies}L · {b.cupTrophies ?? 0}C · {b.ovrTrophies ?? 0}OVR
                    {canSeePrivate ? ` · ${b.totalFacilityUpgrades} Upgrades` : ' · Internal Stats Private'}
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0">
                <p className="text-[11px] text-amber-400 font-medium">Dynasty</p>
                <p className="font-mono tabular-nums text-2xl font-bold text-white">
                  {b.dynastyPoints}
                </p>
                <p className="text-[11px] font-mono tabular-nums text-emerald-400">
                  {b.maverickPoints} Mav Pts
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Special "Something Different" Guide */}
      <div className="rounded-xl bg-[#131D28] border border-white/8 p-5 flex flex-col gap-4">
        <div className="flex items-center gap-2.5">
          <Sparkles className="w-5 h-5 text-amber-400" />
          <div>
            <h4 className="font-display text-2xl font-bold text-white">
              Special Maverick Points — Doing Something Different
            </h4>
            <p className="text-xs text-slate-400">
              Playing safe earns league points, but taking creative risks and diverging from your brothers earns special Dynasty bonus points!
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {maverickRules.map((rule) => (
            <div
              key={rule.title}
              className="rounded-lg bg-[#0B1117] border border-white/8 p-4 flex flex-col gap-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm text-white">{rule.title}</span>
                <span className="font-mono tabular-nums text-xs font-bold text-amber-400">
                  {rule.pts}
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">{rule.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Chronological Maverick Feed */}
      <div className="rounded-xl bg-[#131D28] border border-white/8 p-5 flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <Flame className="w-4 h-4 text-emerald-400" />
          <h4 className="font-display text-xl font-bold text-white">
            Maverick &amp; Innovation Chronicle
          </h4>
        </div>

        {feed.length === 0 ? (
          <p className="text-xs text-slate-400">
            No special Maverick awards unlocked yet. Try switching formations, starting U21 talents, signing a bargain wonderkid, or winning a Brother Derby!
          </p>
        ) : (
          <div className="divide-y divide-white/6 max-h-[360px] overflow-y-auto">
            {feed.map((item) => (
              <div
                key={item.id}
                className="py-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <Award className="w-4 h-4 text-amber-400 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {item.title}{' '}
                      <span className="text-xs font-normal text-slate-400">
                        · {item.clubName} · S{item.season} MW{item.matchweek}
                      </span>
                    </p>
                    <p className="text-xs text-slate-400">{item.description}</p>
                  </div>
                </div>
                <span className="font-mono tabular-nums text-sm font-bold text-amber-400">
                  +{item.points} Pts
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
