import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Lock, Shield, TrendingUp, Trophy, Wallet } from 'lucide-react';
import { buildRivalrySnapshot } from '../engine/simulation';
import { Club, RivalrySnapshot } from '../types/game';
import { ClubCrest } from './ClubCrest';

interface RivalryAnalyticsProps {
  clubs: Club[];
  rivalryHistory: RivalrySnapshot[];
  season: number;
  currentMatchweek: number;
  totalClubs: number;
  viewerClubIds?: Set<string>;
}

type MetricFocus = 'ALL' | 'BUDGET' | 'SQUAD' | 'STANDINGS';

export const RivalryAnalytics: React.FC<RivalryAnalyticsProps> = ({
  clubs,
  rivalryHistory,
  season,
  currentMatchweek,
  totalClubs,
  viewerClubIds,
}) => {
  const [focus, setFocus] = useState<MetricFocus>('ALL');

  const b1 = clubs.find((c) => c.brotherSlot === 1);
  const b2 = clubs.find((c) => c.brotherSlot === 2);
  const b3 = clubs.find((c) => c.brotherSlot === 3);

  const canSeeB1 = !viewerClubIds || (b1 ? viewerClubIds.has(b1.id) : false);
  const canSeeB2 = !viewerClubIds || (b2 ? viewerClubIds.has(b2.id) : false);
  const canSeeB3 = !viewerClubIds || (b3 ? viewerClubIds.has(b3.id) : false);

  const chartData = useMemo(() => {
    const liveSnap = buildRivalrySnapshot(clubs, season, currentMatchweek, 'Live');
    const base = [...(rivalryHistory || [])];
    if (liveSnap) {
      const last = base[base.length - 1];
      if (
        !last ||
        last.b1Budget !== liveSnap.b1Budget ||
        last.b2Budget !== liveSnap.b2Budget ||
        last.b3Budget !== liveSnap.b3Budget ||
        last.b1Points !== liveSnap.b1Points ||
        last.b2Points !== liveSnap.b2Points ||
        last.b3Points !== liveSnap.b3Points
      ) {
        base.push(liveSnap);
      }
    }
    return base.map((row) => ({
      ...row,
      b1Budget: canSeeB1 ? row.b1Budget : null,
      b2Budget: canSeeB2 ? row.b2Budget : null,
      b3Budget: canSeeB3 ? row.b3Budget : null,
      b1Ovr: canSeeB1 ? row.b1Ovr : null,
      b2Ovr: canSeeB2 ? row.b2Ovr : null,
      b3Ovr: canSeeB3 ? row.b3Ovr : null,
      b1SquadCount: canSeeB1 ? row.b1SquadCount : null,
      b2SquadCount: canSeeB2 ? row.b2SquadCount : null,
      b3SquadCount: canSeeB3 ? row.b3SquadCount : null,
    }));
  }, [clubs, rivalryHistory, season, currentMatchweek, canSeeB1, canSeeB2, canSeeB3]);

  if (!b1 || !b2) return null;

  const latest = chartData[chartData.length - 1];
  const b1Color = b1.primaryColor || '#10B981';
  const b2Color = b2.primaryColor || '#EF4444';
  const b3Color = b3?.primaryColor || '#F59E0B';

  const squadCompareBars = [
    {
      metric: 'First Team (17)',
      b1Val: canSeeB1 ? b1.squad.length : 0,
      b2Val: canSeeB2 ? b2.squad.length : 0,
      b3Val: b3 && canSeeB3 ? b3.squad.length : 0,
    },
    {
      metric: 'Academy (6)',
      b1Val: canSeeB1 ? (b1.academySquad || []).length : 0,
      b2Val: canSeeB2 ? (b2.academySquad || []).length : 0,
      b3Val: b3 && canSeeB3 ? (b3.academySquad || []).length : 0,
    },
    {
      metric: 'Staff (4)',
      b1Val: canSeeB1 ? Object.values(b1.staff).filter(Boolean).length : 0,
      b2Val: canSeeB2 ? Object.values(b2.staff).filter(Boolean).length : 0,
      b3Val: b3 && canSeeB3 ? Object.values(b3.staff).filter(Boolean).length : 0,
    },
    {
      metric: 'Avg XI OVR',
      b1Val: canSeeB1 ? (latest?.b1Ovr ?? 62) : 0,
      b2Val: canSeeB2 ? (latest?.b2Ovr ?? 62) : 0,
      b3Val: b3 && canSeeB3 ? (latest?.b3Ovr ?? 62) : 0,
    },
  ];

  const tooltipStyle = {
    backgroundColor: '#0B1117',
    border: '1px solid rgba(255,255,255,0.12)',
    borderRadius: '10px',
    fontSize: '12px',
    color: '#F8FAFC',
  };

  return (
    <section className="rounded-xl bg-[#131D28] border border-white/10 p-5 flex flex-col gap-5">
      {/* Header & Club Comparison Legend */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-[#0B1117] border border-white/10 text-amber-400">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-amber-400">
              3-Brother Live Timeline · {chartData.length} Checkpoints
              {viewerClubIds ? ' · Rival Internal Stats Hidden' : ''}
            </p>
            <h3 className="font-display text-2xl md:text-3xl font-bold text-white tracking-tight">
              Rivalry Analytics
            </h3>
          </div>
        </div>

        {/* Brother Badges + Metric Filter */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-2 bg-[#0B1117] px-3 py-1.5 rounded-lg border border-white/8 text-xs">
            {[b1, b2, b3].filter((c): c is Club => Boolean(c)).map((club, idx) => (
              <React.Fragment key={club.id}>
                {idx > 0 && <span className="text-slate-600">·</span>}
                <div className="flex items-center gap-1.5">
                  <ClubCrest
                    crestId={club.crestId}
                    crestImageUrl={club.crestImageUrl}
                    primaryColor={club.primaryColor}
                    secondaryColor={club.secondaryColor}
                    size={20}
                  />
                  <span className="font-semibold text-white">{club.shortCode}</span>
                  <span
                    className="w-2 h-2 rounded-sm"
                    style={{ backgroundColor: club.primaryColor }}
                  />
                </div>
              </React.Fragment>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-[#0B1117] p-1 rounded-lg border border-white/8">
            {(
              [
                { id: 'ALL', label: 'All Charts' },
                { id: 'BUDGET', label: 'Budget' },
                { id: 'SQUAD', label: 'Squad Depth' },
                { id: 'STANDINGS', label: 'Standings' },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => setFocus(btn.id)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  focus === btn.id
                    ? 'bg-white text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Live Head-to-Head Delta Strip */}
      {latest && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs tabular-nums">
          <div className="rounded-lg bg-[#0B1117] border border-white/8 p-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-slate-400">
              <Wallet className="w-4 h-4 text-emerald-400" />
              <span>Budget</span>
            </div>
            <div className="font-mono font-bold text-white flex items-center gap-2">
              <span style={{ color: b1Color }}>
                {canSeeB1 && latest.b1Budget !== null ? `$${latest.b1Budget.toFixed(1)}M` : '🔒'}
              </span>
              <span style={{ color: b2Color }}>
                {canSeeB2 && latest.b2Budget !== null ? `$${latest.b2Budget.toFixed(1)}M` : '🔒'}
              </span>
              {b3 && (
                <span style={{ color: b3Color }}>
                  {canSeeB3 && latest.b3Budget !== null && latest.b3Budget !== undefined
                    ? `$${latest.b3Budget.toFixed(1)}M`
                    : '🔒'}
                </span>
              )}
            </div>
          </div>

          <div className="rounded-lg bg-[#0B1117] border border-white/8 p-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-slate-400">
              <Shield className="w-4 h-4 text-sky-400" />
              <span>XI OVR (Own Only)</span>
            </div>
            <div className="font-mono font-bold text-white flex items-center gap-2">
              <span style={{ color: b1Color }}>
                {canSeeB1 && latest.b1Ovr ? `${latest.b1Ovr}` : '🔒'}
              </span>
              <span style={{ color: b2Color }}>
                {canSeeB2 && latest.b2Ovr ? `${latest.b2Ovr}` : '🔒'}
              </span>
              {b3 && (
                <span style={{ color: b3Color }}>
                  {canSeeB3 && latest.b3Ovr ? `${latest.b3Ovr}` : '🔒'}
                </span>
              )}
            </div>
          </div>

          <div className="rounded-lg bg-[#0B1117] border border-white/8 p-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-slate-400">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>Live Table</span>
            </div>
            <div className="font-mono font-bold text-white flex items-center gap-2">
              <span style={{ color: b1Color }}>
                #{latest.b1Rank} ({latest.b1Points}p)
              </span>
              <span style={{ color: b2Color }}>
                #{latest.b2Rank} ({latest.b2Points}p)
              </span>
              {b3 && latest.b3Rank && (
                <span style={{ color: b3Color }}>
                  #{latest.b3Rank} ({latest.b3Points ?? 0}p)
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Recharts Visual Grid */}
      <div
        className={`grid gap-5 ${
          focus === 'ALL' ? 'grid-cols-1 lg:grid-cols-3' : 'grid-cols-1'
        }`}
      >
        {/* 1. Budget Trajectory Over Time (Authorised Club Only) */}
        {(focus === 'ALL' || focus === 'BUDGET') && (
          <div className="rounded-xl bg-[#0B1117] border border-white/8 p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h4 className="font-display text-lg font-bold text-white flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-emerald-400" />
                <span>Club Budget ($M)</span>
              </h4>
              <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
                {viewerClubIds && <Lock className="w-3 h-3 text-amber-400" />}
                <span>Private</span>
              </span>
            </div>
            <div className={focus === 'BUDGET' ? 'h-72 w-full' : 'h-56 w-full'}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="label" stroke="#64748B" fontSize={10} />
                  <YAxis stroke="#64748B" fontSize={10} tickFormatter={(v) => `$${v}M`} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value: unknown) => [value != null ? `$${Number(value).toFixed(2)}M` : 'Private']}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  {canSeeB1 && (
                    <Area
                      type="monotone"
                      dataKey="b1Budget"
                      name={b1.name}
                      stroke={b1Color}
                      strokeWidth={2.5}
                      fillOpacity={0.2}
                      fill={b1Color}
                    />
                  )}
                  {canSeeB2 && (
                    <Area
                      type="monotone"
                      dataKey="b2Budget"
                      name={b2.name}
                      stroke={b2Color}
                      strokeWidth={2.5}
                      fillOpacity={0.2}
                      fill={b2Color}
                    />
                  )}
                  {b3 && canSeeB3 && (
                    <Area
                      type="monotone"
                      dataKey="b3Budget"
                      name={b3.name}
                      stroke={b3Color}
                      strokeWidth={2.5}
                      fillOpacity={0.2}
                      fill={b3Color}
                    />
                  )}
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* 2. Squad Depth & Power Over Time (Authorised Club Only) */}
        {(focus === 'ALL' || focus === 'SQUAD') && (
          <div className="rounded-xl bg-[#0B1117] border border-white/8 p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h4 className="font-display text-lg font-bold text-white flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-sky-400" />
                <span>Squad Depth &amp; XI OVR</span>
              </h4>
              <span className="text-[11px] font-mono text-slate-400">17+6 Cap</span>
            </div>
            <div className={focus === 'SQUAD' ? 'h-72 w-full' : 'h-56 w-full'}>
              <ResponsiveContainer width="100%" height="100%">
                {focus === 'SQUAD' ? (
                  <BarChart data={squadCompareBars} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="metric" stroke="#64748B" fontSize={11} />
                    <YAxis stroke="#64748B" fontSize={10} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    {canSeeB1 && <Bar dataKey="b1Val" name={b1.name} fill={b1Color} radius={[4, 4, 0, 0]} />}
                    {canSeeB2 && <Bar dataKey="b2Val" name={b2.name} fill={b2Color} radius={[4, 4, 0, 0]} />}
                    {b3 && canSeeB3 && <Bar dataKey="b3Val" name={b3.name} fill={b3Color} radius={[4, 4, 0, 0]} />}
                  </BarChart>
                ) : (
                  <LineChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="label" stroke="#64748B" fontSize={10} />
                    <YAxis stroke="#64748B" fontSize={10} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    {canSeeB1 && (
                      <Line type="monotone" dataKey="b1Ovr" name={`${b1.shortCode} OVR`} stroke={b1Color} strokeWidth={2.5} dot={{ r: 3 }} />
                    )}
                    {canSeeB2 && (
                      <Line type="monotone" dataKey="b2Ovr" name={`${b2.shortCode} OVR`} stroke={b2Color} strokeWidth={2.5} dot={{ r: 3 }} />
                    )}
                    {b3 && canSeeB3 && (
                      <Line type="monotone" dataKey="b3Ovr" name={`${b3.shortCode} OVR`} stroke={b3Color} strokeWidth={2.5} dot={{ r: 3 }} />
                    )}
                  </LineChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* 3. Public Live League Standings Race (Visible to ALL 3 Brothers) */}
        {(focus === 'ALL' || focus === 'STANDINGS') && (
          <div className="rounded-xl bg-[#0B1117] border border-white/8 p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h4 className="font-display text-lg font-bold text-white flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-amber-400" />
                <span>Live League Points Race</span>
              </h4>
              <span className="text-[11px] font-mono text-emerald-400">Live Public</span>
            </div>
            <div className={focus === 'STANDINGS' ? 'h-72 w-full' : 'h-56 w-full'}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="label" stroke="#64748B" fontSize={10} />
                  <YAxis yAxisId="left" stroke="#64748B" fontSize={10} allowDecimals={false} />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    reversed
                    domain={[1, totalClubs]}
                    allowDecimals={false}
                    stroke="#94A3B8"
                    fontSize={10}
                    tickFormatter={(v) => `#${v}`}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Line yAxisId="left" type="monotone" dataKey="b1Points" name={`${b1.shortCode} Pts`} stroke={b1Color} strokeWidth={2.5} dot={{ r: 3 }} />
                  <Line yAxisId="left" type="monotone" dataKey="b2Points" name={`${b2.shortCode} Pts`} stroke={b2Color} strokeWidth={2.5} dot={{ r: 3 }} />
                  {b3 && (
                    <Line yAxisId="left" type="monotone" dataKey="b3Points" name={`${b3.shortCode} Pts`} stroke={b3Color} strokeWidth={2.5} dot={{ r: 3 }} />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
