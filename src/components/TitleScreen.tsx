import React, { useEffect } from 'react';
import { Globe, Play, RotateCcw, Trophy } from 'lucide-react';
import { soundEngine } from '../utils/audio';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleScreenProps {
  hasSavedGame: boolean;
  savedSeason?: number;
  savedLeagueName?: string;
  onContinue: () => void;
  onNewLeague: () => void;
  onOpenMultiplayer: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasSavedGame,
  savedSeason,
  savedLeagueName,
  onContinue,
  onNewLeague,
  onOpenMultiplayer,
}) => {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        soundEngine.playClick();
        onOpenMultiplayer();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onOpenMultiplayer]);

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#080D13] flex items-center py-10">
      {/* Floodlit Stadium Backdrop */}
      <img
        src="/src/assets/images/stadium_title_backdrop_1796054667900.jpg"
        alt="Floodlit football stadium pitch at night"
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover object-center opacity-85"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#080D13] via-[#080D13]/90 to-[#080D13]/40" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#080D13] via-transparent to-[#080D13]/40" />

      <div className="relative z-10 max-w-2xl px-6 md:px-16 flex flex-col items-start gap-6">
        <div className="flex items-center gap-4">
          <svg
            width="52"
            height="52"
            viewBox="0 0 64 64"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="shrink-0"
            aria-hidden="true"
          >
            <path
              d="M10 10C10 8.34315 11.3431 7 13 7H51C52.6569 7 54 8.34315 54 10V29C54 43.2 42.6 52.8 32 57C21.4 52.8 10 43.2 10 29V10Z"
              fill="#0F2922"
              stroke="#10B981"
              strokeWidth="3"
            />
            <path d="M32 16L41 28L32 45L23 28L32 16Z" fill="#10B981" />
            <circle cx="32" cy="28" r="4" fill="#F59E0B" />
          </svg>
          <div>
            <p className="text-[11px] sm:text-xs font-medium tracking-[0.2em] text-emerald-400 uppercase">
              3-Brother Live Football Club &amp; League Game
            </p>
            <h1 className="font-display text-5xl md:text-7xl font-extrabold tracking-tight text-white leading-[0.95] text-balance">
              PITCH DYNASTY
            </h1>
          </div>
        </div>

        <p className="text-sm md:text-lg text-slate-300 leading-relaxed max-w-xl">
          Manage <strong className="text-white">Apex Rovers FC</strong>, <strong className="text-white">Crimson Kings FC</strong>, and <strong className="text-white">Rapid FC</strong> live across separate phones or desktop. Protect your private club finances and player OVRs while competing for the League Title, OVR Merit Trophy, and Maverick Dynasty points.
        </p>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs sm:text-sm text-slate-400">
          <span>Google Login &amp; Live Rooms</span>
          <span aria-hidden="true">·</span>
          <span>1-Min Merit Matchday</span>
          <span aria-hidden="true">·</span>
          <span>Private Club Vaults</span>
          <span aria-hidden="true">·</span>
          <span className="text-amber-400">OVR &amp; Season History</span>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onOpenMultiplayer();
            }}
            className="flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm sm:text-base transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Globe className="w-4 h-4" />
            <span>Play Live Online (Phones &amp; Desktop)</span>
          </button>

          {hasSavedGame ? (
            <>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onContinue();
                }}
                className="flex items-center gap-2 px-5 py-3.5 rounded-xl bg-[#16222F] hover:bg-[#1E2E40] border border-white/10 text-white font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Play className="w-4 h-4 fill-current text-emerald-400" />
                <span>Local Save · S{savedSeason}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onNewLeague();
                }}
                className="flex items-center gap-2 px-4 py-3.5 rounded-xl bg-[#0F1720] hover:bg-[#1A2634] border border-white/10 text-slate-300 font-medium text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Local Pass &amp; Play</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onNewLeague();
              }}
              className="flex items-center gap-2 px-5 py-3.5 rounded-xl bg-[#16222F] hover:bg-[#1E2E40] border border-white/10 text-slate-200 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>Local Pass &amp; Play</span>
            </button>
          )}

          <PWAInstallButton />
        </div>

        {hasSavedGame && savedLeagueName && (
          <p className="text-xs text-slate-400">
            Local Save: <span className="text-slate-200 font-medium">{savedLeagueName}</span> · Season {savedSeason}
          </p>
        )}

        <p className="text-xs text-slate-500 tracking-wide pt-2">
          Play simultaneously from iPhone, Android, or Desktop · Add to Home Screen supported
        </p>
      </div>
    </div>
  );
};
