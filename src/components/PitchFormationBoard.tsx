import React, { useState } from 'react';
import { ArrowLeftRight, Sparkles, Users, Wand2 } from 'lucide-react';
import {
  autoPickStartingXI,
  FORMATIONS,
  getClubSponsorBranding,
  getDefaultClubKits,
  MAX_FIRST_TEAM_SLOTS,
} from '../data/generator';
import { getClubPower } from '../engine/simulation';
import { Club, FormationId, Mentality, Player } from '../types/game';
import { soundEngine } from '../utils/audio';
import { ClubJersey } from './ClubJersey';
import { PlayerAvatar } from './PlayerAvatar';

interface PitchFormationBoardProps {
  club: Club;
  onUpdateClub: (updated: Club) => void;
  onSellPlayer: (player: Player) => void;
}

export const PitchFormationBoard: React.FC<PitchFormationBoardProps> = ({
  club,
  onUpdateClub,
  onSellPlayer,
}) => {
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);

  const slots = FORMATIONS[club.formation].slots;
  const starters = club.startingIds
    .map((id) => club.squad.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));
  const starterSet = new Set(club.startingIds);
  const bench = club.squad.filter((p) => !starterSet.has(p.id));
  const power = getClubPower(club);
  const clubKits = club.kits ?? getDefaultClubKits(club.primaryColor, club.secondaryColor);
  const sponsorBrand = getClubSponsorBranding(club);

  const handlePlayerClick = (playerId: string) => {
    soundEngine.playClick();
    if (!selectedPlayerId) {
      setSelectedPlayerId(playerId);
      return;
    }
    if (selectedPlayerId === playerId) {
      setSelectedPlayerId(null);
      return;
    }

    const idxA = club.startingIds.indexOf(selectedPlayerId);
    const idxB = club.startingIds.indexOf(playerId);
    const nextStarting = [...club.startingIds];

    if (idxA !== -1 && idxB !== -1) {
      // Swap two starters
      nextStarting[idxA] = playerId;
      nextStarting[idxB] = selectedPlayerId;
    } else if (idxA !== -1 && idxB === -1) {
      // Starter <-> Bench
      nextStarting[idxA] = playerId;
    } else if (idxA === -1 && idxB !== -1) {
      // Bench <-> Starter
      nextStarting[idxB] = selectedPlayerId;
    }

    onUpdateClub({ ...club, startingIds: nextStarting });
    setSelectedPlayerId(null);
  };

  const handleFormationChange = (formation: FormationId) => {
    soundEngine.playClick();
    onUpdateClub({
      ...club,
      formation,
      startingIds: autoPickStartingXI(club.squad, formation),
    });
    setSelectedPlayerId(null);
  };

  const handleAutoPick = () => {
    soundEngine.playClick();
    onUpdateClub({
      ...club,
      startingIds: autoPickStartingXI(club.squad, club.formation),
    });
    setSelectedPlayerId(null);
  };

  const handleMentality = (mentality: Mentality) => {
    soundEngine.playClick();
    onUpdateClub({ ...club, mentality });
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Left: Interactive 2D Pitch (7 cols) */}
      <div className="xl:col-span-7 flex flex-col gap-4">
        {/* Formation & Mentality Controls */}
        <div className="rounded-xl bg-[#131D28] border border-white/8 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {(Object.keys(FORMATIONS) as FormationId[]).map((fid) => {
              const active = club.formation === fid;
              const isBold = FORMATIONS[fid].isBold;
              return (
                <button
                  key={fid}
                  onClick={() => handleFormationChange(fid)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-[#0B1117] text-slate-300 border border-white/10 hover:bg-[#1B2837]'
                  }`}
                >
                  {fid}
                  {isBold ? ' ★' : ''}
                </button>
              );
            })}
          </div>

          <button
            onClick={handleAutoPick}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1B2837] hover:bg-[#243447] text-xs font-medium text-slate-200 cursor-pointer whitespace-nowrap"
          >
            <Wand2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>Auto Best XI</span>
          </button>
        </div>

        {/* Tactical Mentality Bar */}
        <div className="rounded-xl bg-[#131D28] border border-white/8 p-3 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-medium text-slate-400 px-1">Matchday Mentality</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'DEFENSIVE', label: 'Defensive' },
                { id: 'BALANCED', label: 'Balanced' },
                { id: 'ATTACKING', label: 'Attacking' },
                { id: 'ALL_OUT_PRESS', label: 'All-Out Press ★' },
              ] as { id: Mentality; label: string }[]
            ).map((m) => (
              <button
                key={m.id}
                onClick={() => handleMentality(m.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  club.mentality === m.id
                    ? m.id === 'ALL_OUT_PRESS'
                      ? 'bg-amber-400 text-slate-950 font-semibold'
                      : 'bg-white text-slate-950 font-semibold'
                    : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* 2D Football Pitch Canvas */}
        <div className="relative w-full aspect-[4/4.3] rounded-xl overflow-hidden border border-white/10 bg-[#0D4A2E] shadow-lg select-none">
          {/* Turf Stripes */}
          <div
            className="absolute inset-0 opacity-25"
            style={{
              backgroundImage:
                'repeating-linear-gradient(0deg, #093822 0px, #093822 36px, transparent 36px, transparent 72px)',
            }}
          />
          {/* Pitch Markings SVG */}
          <svg
            viewBox="0 0 100 110"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <rect x="4" y="4" width="92" height="102" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="0.6" />
            <line x1="4" y1="55" x2="96" y2="55" stroke="rgba(255,255,255,0.28)" strokeWidth="0.6" />
            <circle cx="50" cy="55" r="10" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="0.6" />
            <circle cx="50" cy="55" r="0.8" fill="rgba(255,255,255,0.45)" />
            {/* Top Penalty Box */}
            <rect x="26" y="4" width="48" height="16" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="0.6" />
            <rect x="38" y="4" width="24" height="6" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="0.6" />
            {/* Bottom Penalty Box */}
            <rect x="26" y="90" width="48" height="16" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="0.6" />
            <rect x="38" y="100" width="24" height="6" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="0.6" />
          </svg>

          {/* 11 Starter Tokens */}
          {slots.map((slot, idx) => {
            const player = starters[idx];
            if (!player) return null;
            const isSelected = selectedPlayerId === player.id;
            const isOutOfPos = player.position !== slot.role;

            return (
              <button
                key={slot.slotIndex}
                type="button"
                onClick={() => handlePlayerClick(player.id)}
                style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5 group cursor-pointer transition-transform duration-150 ${
                  isSelected ? 'scale-110 z-20' : 'hover:scale-105 z-10'
                }`}
              >
                <div
                  className={`relative w-12 h-12 rounded-full flex items-center justify-center shadow-md transition-all ${
                    isSelected
                      ? 'ring-3 ring-amber-400'
                      : isOutOfPos
                        ? 'ring-2 ring-amber-400'
                        : ''
                  }`}
                >
                  <PlayerAvatar
                    id={player.id}
                    name={player.name}
                    position={player.position}
                    age={player.age}
                    isYouthGraduate={player.isYouthGraduate}
                    ovr={player.ovr}
                    accentColor={isSelected ? '#FBBF24' : clubKits.home.primaryColor}
                    size={46}
                  />
                  <span
                    className="absolute -bottom-1 -right-1 px-1.5 py-0.2 rounded-full font-mono text-[10px] font-bold text-white border border-[#080D13] shadow tabular-nums"
                    style={{ backgroundColor: clubKits.home.primaryColor }}
                  >
                    {player.ovr}
                  </span>
                </div>
                <div className="px-2 py-0.5 rounded bg-[#080D13]/90 text-[11px] font-medium text-white whitespace-nowrap flex items-center gap-1 border border-white/10">
                  <span className="text-[10px] font-mono text-emerald-400">{slot.label}</span>
                  <span>{player.name.split(' ').slice(-1)[0]}</span>
                  {player.age <= 21 && (
                    <span className="text-[9px] text-amber-300 font-mono">U21</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Live Maverick Tactical Hint */}
        <div className="rounded-xl bg-[#131D28] border border-white/8 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              Maverick Eligibility:{' '}
              {FORMATIONS[club.formation].isBold || club.mentality === 'ALL_OUT_PRESS'
                ? 'Bold Shape Active (+30 pts on win)'
                : power.u21Count >= 3
                  ? `${power.u21Count} U21s Starting (+30 pts on win)`
                  : club.lastFormation && club.lastFormation !== club.formation
                    ? 'Formation Switched (+25 pts on win)'
                    : 'Switch formation, start 3+ U21s, or play 3-4-3 / All-Out Press for bonus Dynasty pts'}
            </span>
          </div>
          <span className="font-mono tabular-nums text-slate-400">
            ATT {power.attack} · MID {power.midfield} · DEF {power.defense}
          </span>
        </div>
      </div>

      {/* Right: Bench & Full Squad Management (5 cols) */}
      <div className="xl:col-span-5 flex flex-col gap-4">
        <div className="rounded-xl bg-[#131D28] border border-white/8 p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <ClubJersey
                design={clubKits.home}
                crestId={club.crestId}
                crestImageUrl={club.crestImageUrl}
                shortCode={club.shortCode}
                kitSponsorName={sponsorBrand.kit}
                sleeveSponsorName={sponsorBrand.sleeve}
                size={52}
              />
              <div className="min-w-0">
                <h3 className="font-display text-xl font-bold text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="truncate">
                    17-Player Squad Space ({club.squad.length}/{MAX_FIRST_TEAM_SLOTS})
                  </span>
                </h3>
                <p className="text-xs text-slate-400">
                  {selectedPlayerId
                    ? 'Click another player on the pitch or bench to swap.'
                    : sponsorBrand.kit
                      ? `Wearing ${sponsorBrand.kit} Matchday Kit · Click to swap`
                      : '11 Starters + up to 6 Substitutes. Click any player to swap.'}
                </p>
              </div>
            </div>
            <ArrowLeftRight className="w-4 h-4 text-slate-400 shrink-0" />
          </div>

          {/* Visual 17-Slot Capacity Bar */}
          <div className="grid grid-cols-17 gap-1" style={{ gridTemplateColumns: `repeat(${MAX_FIRST_TEAM_SLOTS}, minmax(0, 1fr))` }}>
            {Array.from({ length: MAX_FIRST_TEAM_SLOTS }).map((_, idx) => {
              const filled = idx < club.squad.length;
              const isStarterSlot = idx < 11;
              return (
                <div
                  key={idx}
                  title={
                    filled
                      ? isStarterSlot
                        ? `Starter Slot ${idx + 1}`
                        : `Bench Slot ${idx - 10}`
                      : `Open Squad Space ${idx + 1}`
                  }
                  className={`h-2 rounded-sm ${
                    filled
                      ? isStarterSlot
                        ? 'bg-emerald-500'
                        : 'bg-amber-400'
                      : 'bg-[#0B1117] border border-white/10'
                  }`}
                />
              );
            })}
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
            <span>XI Starters: 11/11</span>
            <span>Bench: {Math.max(0, club.squad.length - 11)}/6</span>
            <span className="text-emerald-400">
              Open Space: {Math.max(0, MAX_FIRST_TEAM_SLOTS - club.squad.length)}
            </span>
          </div>
        </div>

        {/* Bench Section */}
        <div className="rounded-xl bg-[#131D28] border border-white/8 overflow-hidden">
          <div className="px-4 py-2.5 border-b border-white/8 flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Substitutes Bench ({bench.length})</span>
            <span>Click to Swap</span>
          </div>
          <div className="divide-y divide-white/6 max-h-[260px] overflow-y-auto">
            {bench.map((p) => {
              const isSelected = selectedPlayerId === p.id;
              return (
                <div
                  key={p.id}
                  onClick={() => handlePlayerClick(p.id)}
                  className={`px-4 py-2.5 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                    isSelected ? 'bg-emerald-500/15' : 'hover:bg-white/4'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <PlayerAvatar
                      id={p.id}
                      name={p.name}
                      position={p.position}
                      age={p.age}
                      isYouthGraduate={p.isYouthGraduate}
                      ovr={p.ovr}
                      accentColor={club.primaryColor}
                      size={34}
                    />
                    <span className="w-8 text-center font-mono text-xs font-bold text-slate-300">
                      {p.position}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">
                        {p.name}
                        {p.isYouthGraduate ? ' · Academy' : ''}
                      </p>
                      <p className="text-xs text-slate-400 tabular-nums">
                        Age {p.age} · Pot {p.potential} · {p.trait}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono tabular-nums text-xs text-slate-400">
                      {p.stamina}% STM
                    </span>
                    <span className="font-mono tabular-nums text-sm font-bold text-emerald-400 w-7 text-right">
                      {p.ovr}
                    </span>
                  </div>
                </div>
              );
            })}
            {bench.length === 0 && (
              <p className="p-4 text-xs text-slate-400">No bench players available. Sign players in the Transfer Market!</p>
            )}
          </div>
        </div>

        {/* Full Squad Ledger (Sell / Release) */}
        <div className="rounded-xl bg-[#131D28] border border-white/8 overflow-hidden">
          <div className="px-4 py-2.5 border-b border-white/8 flex items-center justify-between text-xs font-medium text-slate-400">
            <span>Full Roster Ledger</span>
            <span>Season Stats &amp; Value</span>
          </div>
          <div className="divide-y divide-white/6 max-h-[340px] overflow-y-auto">
            {[...club.squad]
              .sort((a, b) => b.ovr - a.ovr)
              .map((p) => {
                const isStarter = starterSet.has(p.id);
                const canSell = club.squad.length > 13;
                return (
                  <div
                    key={p.id}
                    className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <PlayerAvatar
                        id={p.id}
                        name={p.name}
                        position={p.position}
                        age={p.age}
                        isYouthGraduate={p.isYouthGraduate}
                        ovr={p.ovr}
                        accentColor={club.primaryColor}
                        size={32}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white truncate">
                          {p.name}{' '}
                          <span className="text-xs text-slate-400 font-normal">
                            · {p.position} · {isStarter ? 'XI' : 'Bench'}
                          </span>
                        </p>
                        <p className="text-slate-400 tabular-nums">
                          OVR {p.ovr} / POT {p.potential} · {p.goals}G {p.assists}A · Wage ${p.wage.toFixed(2)}M
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!canSell}
                      onClick={() => onSellPlayer(p)}
                      title={
                        canSell
                          ? `Sell for $${(p.value * 0.9).toFixed(2)}M`
                          : 'Minimum 13 players required'
                      }
                      className={`px-2.5 py-1.5 rounded-md font-mono tabular-nums font-medium transition-colors whitespace-nowrap shrink-0 ${
                        canSell
                          ? 'bg-[#0B1117] hover:bg-rose-500/20 text-slate-200 hover:text-rose-300 border border-white/10 cursor-pointer'
                          : 'bg-[#0B1117]/40 text-slate-600 cursor-not-allowed'
                      }`}
                    >
                      Sell ${(p.value * 0.9).toFixed(1)}M
                    </button>
                  </div>
                );
              })}
          </div>
        </div>
      </div>
    </div>
  );
};
