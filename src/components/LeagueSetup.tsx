import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import {
  CLUB_COLORS,
  CREST_IMAGE_PRESETS,
  CREST_OPTIONS,
  FORMATIONS,
} from '../data/generator';
import { CrestId, FormationId, LeagueConfig } from '../types/game';
import { soundEngine } from '../utils/audio';
import { ClubCrest } from './ClubCrest';

export interface BrotherClubDraft {
  ownerName: string;
  clubName: string;
  shortCode: string;
  stadiumName: string;
  primaryColor: string;
  secondaryColor: string;
  crestId: CrestId;
  crestImageUrl?: string;
  formation: FormationId;
}

interface LeagueSetupProps {
  onBack: () => void;
  onStartLeague: (
    config: LeagueConfig,
    brother1: BrotherClubDraft,
    brother2: BrotherClubDraft,
    brother3: BrotherClubDraft
  ) => void;
}

export const LeagueSetup: React.FC<LeagueSetupProps> = ({ onBack, onStartLeague }) => {
  const [leagueName, setLeagueName] = useState('Brothers Premier League');
  const [totalClubs, setTotalClubs] = useState<4 | 6 | 8>(6);
  const [startingBudget, setStartingBudget] = useState(25);

  const [b1, setB1] = useState<BrotherClubDraft>({
    ownerName: 'Brother 1',
    clubName: 'Apex Rovers FC',
    shortCode: 'APR',
    stadiumName: 'Apex Ground',
    primaryColor: CLUB_COLORS[0].primary,
    secondaryColor: CLUB_COLORS[0].secondary,
    crestId: 'shield',
    crestImageUrl: CREST_IMAGE_PRESETS.APEX_ROVERS,
    formation: '4-3-3',
  });

  const [b2, setB2] = useState<BrotherClubDraft>({
    ownerName: 'Brother 2',
    clubName: 'Crimson Kings FC',
    shortCode: 'CRK',
    stadiumName: 'Crimson Kings Park',
    primaryColor: CLUB_COLORS[1].primary,
    secondaryColor: CLUB_COLORS[1].secondary,
    crestId: 'crown',
    crestImageUrl: CREST_IMAGE_PRESETS.CRIMSON_KINGS,
    formation: '4-4-2',
  });

  const [b3, setB3] = useState<BrotherClubDraft>({
    ownerName: 'Brother 3',
    clubName: 'Rapid FC',
    shortCode: 'RPD',
    stadiumName: 'Rapid Crown Arena',
    primaryColor: CLUB_COLORS[3].primary,
    secondaryColor: '#111827',
    crestId: 'crown',
    crestImageUrl: CREST_IMAGE_PRESETS.RAPID_FC,
    formation: '4-2-3-1',
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    soundEngine.playWhistle();
    onStartLeague(
      {
        leagueName: leagueName.trim() || 'Brothers Premier League',
        seasonNumber: 1,
        totalClubs,
        startingBudget,
      },
      {
        ...b1,
        ownerName: b1.ownerName.trim() || 'Brother 1',
        clubName: b1.clubName.trim() || 'Apex Rovers FC',
        shortCode: (b1.shortCode.trim() || 'APR').toUpperCase().slice(0, 3),
        stadiumName: b1.stadiumName.trim() || 'Apex Ground',
      },
      {
        ...b2,
        ownerName: b2.ownerName.trim() || 'Brother 2',
        clubName: b2.clubName.trim() || 'Crimson Kings FC',
        shortCode: (b2.shortCode.trim() || 'CRK').toUpperCase().slice(0, 3),
        stadiumName: b2.stadiumName.trim() || 'Crimson Kings Park',
      },
      {
        ...b3,
        ownerName: b3.ownerName.trim() || 'Brother 3',
        clubName: b3.clubName.trim() || 'Rapid FC',
        shortCode: (b3.shortCode.trim() || 'RPD').toUpperCase().slice(0, 3),
        stadiumName: b3.stadiumName.trim() || 'Rapid Crown Arena',
      }
    );
  };

  const renderClubBuilder = (
    label: string,
    draft: BrotherClubDraft,
    setDraft: React.Dispatch<React.SetStateAction<BrotherClubDraft>>
  ) => (
    <div className="rounded-xl bg-[#131D28] border border-white/8 p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3 border-b border-white/8 pb-3.5">
        <div className="flex items-center gap-3">
          <ClubCrest
            crestId={draft.crestId}
            crestImageUrl={draft.crestImageUrl}
            primaryColor={draft.primaryColor}
            secondaryColor={draft.secondaryColor}
            shortCode={draft.shortCode}
            size={52}
          />
          <div>
            <p className="text-[11px] font-medium text-slate-400">{label}</p>
            <h3 className="font-display text-xl font-bold text-white tracking-tight">
              {draft.clubName || 'Your Club'}
            </h3>
          </div>
        </div>
        <span className="text-xs font-mono tabular-nums text-emerald-400">
          ${startingBudget}.0M
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-slate-400">Manager Name</span>
          <input
            type="text"
            maxLength={20}
            value={draft.ownerName}
            onChange={(e) => setDraft({ ...draft, ownerName: e.target.value })}
            className="px-3 py-2 rounded-lg bg-[#0B1117] border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-slate-400">Club Name</span>
          <input
            type="text"
            maxLength={24}
            value={draft.clubName}
            onChange={(e) => setDraft({ ...draft, clubName: e.target.value })}
            className="px-3 py-2 rounded-lg bg-[#0B1117] border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-slate-400">3-Letter Tag</span>
          <input
            type="text"
            maxLength={3}
            value={draft.shortCode}
            onChange={(e) =>
              setDraft({ ...draft, shortCode: e.target.value.toUpperCase() })
            }
            className="px-3 py-2 rounded-lg bg-[#0B1117] border border-white/10 text-xs font-mono uppercase text-white focus:outline-none focus:border-emerald-500"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-slate-400">Home Stadium Name</span>
          <input
            type="text"
            maxLength={24}
            value={draft.stadiumName}
            onChange={(e) => setDraft({ ...draft, stadiumName: e.target.value })}
            className="px-3 py-2 rounded-lg bg-[#0B1117] border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500"
          />
        </label>
      </div>

      {/* Club Colors */}
      <div className="flex flex-col gap-1.5">
        <span className="text-[11px] font-medium text-slate-400">Club Kit Colors</span>
        <div className="flex flex-wrap gap-1.5">
          {CLUB_COLORS.map((col) => {
            const active = draft.primaryColor === col.primary;
            return (
              <button
                key={col.name}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setDraft({
                    ...draft,
                    primaryColor: col.primary,
                    secondaryColor: col.secondary,
                  });
                }}
                title={col.name}
                className={`w-7 h-7 rounded-lg flex items-center justify-center transition-transform cursor-pointer ${
                  active ? 'ring-2 ring-white scale-105' : 'opacity-75 hover:opacity-100'
                }`}
                style={{ backgroundColor: col.primary }}
              />
            );
          })}
        </div>
      </div>

      {/* Official Crest Selection */}
      <div className="flex flex-col gap-1.5">
        <span className="text-[11px] font-medium text-slate-400">Club Crest Artwork</span>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setDraft({ ...draft, crestImageUrl: CREST_IMAGE_PRESETS.APEX_ROVERS });
            }}
            className={`p-2 rounded-lg border text-[11px] font-semibold flex items-center gap-2 cursor-pointer ${
              draft.crestImageUrl === CREST_IMAGE_PRESETS.APEX_ROVERS
                ? 'bg-emerald-500/15 border-emerald-400 text-white'
                : 'bg-[#0B1117] border-white/10 text-slate-300'
            }`}
          >
            <img src={CREST_IMAGE_PRESETS.APEX_ROVERS} alt="Apex Crest" className="w-5 h-5 rounded object-cover" />
            <span className="truncate">Apex Crest</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setDraft({ ...draft, crestImageUrl: CREST_IMAGE_PRESETS.CRIMSON_KINGS });
            }}
            className={`p-2 rounded-lg border text-[11px] font-semibold flex items-center gap-2 cursor-pointer ${
              draft.crestImageUrl === CREST_IMAGE_PRESETS.CRIMSON_KINGS
                ? 'bg-rose-500/15 border-rose-400 text-white'
                : 'bg-[#0B1117] border-white/10 text-slate-300'
            }`}
          >
            <img src={CREST_IMAGE_PRESETS.CRIMSON_KINGS} alt="Crimson Crest" className="w-5 h-5 rounded object-cover" />
            <span className="truncate">Crimson Crest</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setDraft({ ...draft, crestImageUrl: CREST_IMAGE_PRESETS.RAPID_FC });
            }}
            className={`p-2 rounded-lg border text-[11px] font-semibold flex items-center gap-2 cursor-pointer ${
              draft.crestImageUrl === CREST_IMAGE_PRESETS.RAPID_FC
                ? 'bg-amber-400/15 border-amber-400 text-white'
                : 'bg-[#0B1117] border-white/10 text-slate-300'
            }`}
          >
            <img src={CREST_IMAGE_PRESETS.RAPID_FC} alt="Rapid FC Crest" className="w-5 h-5 rounded object-cover" />
            <span className="truncate">Rapid FC Crest</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setDraft({ ...draft, crestImageUrl: undefined });
            }}
            className={`p-2 rounded-lg border text-[11px] font-semibold flex items-center justify-center cursor-pointer ${
              !draft.crestImageUrl
                ? 'bg-white text-slate-950 border-white'
                : 'bg-[#0B1117] border-white/10 text-slate-300'
            }`}
          >
            Vector Emblem
          </button>
        </div>
      </div>

      {/* Crest Emblem & Starting Formation */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-slate-400">Vector Fallback</span>
          <select
            value={draft.crestId}
            onChange={(e) => setDraft({ ...draft, crestId: e.target.value as CrestId })}
            className="px-3 py-2 rounded-lg bg-[#0B1117] border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500"
          >
            {CREST_OPTIONS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-slate-400">Starting Formation</span>
          <select
            value={draft.formation}
            onChange={(e) =>
              setDraft({ ...draft, formation: e.target.value as FormationId })
            }
            className="px-3 py-2 rounded-lg bg-[#0B1117] border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500"
          >
            {(Object.keys(FORMATIONS) as FormationId[]).map((f) => (
              <option key={f} value={f}>
                {FORMATIONS[f].name}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen w-full bg-[#0B1117] text-slate-100 px-6 py-8 md:px-10 overflow-y-auto">
      <form onSubmit={handleSubmit} className="max-w-7xl mx-auto flex flex-col gap-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onBack}
              className="p-2.5 rounded-lg bg-[#131D28] hover:bg-[#1B2837] border border-white/8 text-slate-300 cursor-pointer"
              aria-label="Back to Title Screen"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <p className="text-xs text-emerald-400 font-medium">Season 1 · 3-Brother Live League Setup</p>
              <h2 className="font-display text-3xl md:text-4xl font-bold text-white tracking-tight">
                Create Your 3 Clubs &amp; Custom League
              </h2>
            </div>
          </div>

          <button
            type="submit"
            className="flex items-center gap-2 px-6 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Launch Season 1</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xl bg-[#131D28] border border-white/8 p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-slate-400">Custom League Name</span>
            <input
              type="text"
              maxLength={32}
              value={leagueName}
              onChange={(e) => setLeagueName(e.target.value)}
              className="px-3.5 py-2.5 rounded-lg bg-[#0B1117] border border-white/10 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </label>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-slate-400">
              League Size (3 Brothers + AI Rivals)
            </span>
            <div className="grid grid-cols-3 gap-2">
              {([4, 6, 8] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setTotalClubs(cnt);
                  }}
                  className={`py-2.5 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    totalClubs === cnt
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-[#0B1117] text-slate-300 border border-white/10 hover:bg-[#192634]'
                  }`}
                >
                  {cnt} Teams
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-slate-400">Starting Club Budget</span>
            <div className="grid grid-cols-3 gap-2">
              {[
                { val: 15, label: '$15M Raw' },
                { val: 25, label: '$25M Std' },
                { val: 40, label: '$40M Rich' },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setStartingBudget(opt.val);
                  }}
                  className={`py-2.5 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    startingBudget === opt.val
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-[#0B1117] text-slate-300 border border-white/10 hover:bg-[#192634]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
          {renderClubBuilder('Brother 1 · Apex Rovers Founder', b1, setB1)}
          {renderClubBuilder('Brother 2 · Crimson Kings Founder', b2, setB2)}
          {renderClubBuilder('Brother 3 · Rapid FC Founder', b3, setB3)}
        </div>
      </form>
    </div>
  );
};
