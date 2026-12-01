import React from 'react';
import { CrestId } from '../types/game';

interface ClubCrestProps {
  crestId: CrestId;
  primaryColor: string;
  secondaryColor: string;
  shortCode?: string;
  crestImageUrl?: string;
  size?: number;
  className?: string;
}

export const ClubCrest: React.FC<ClubCrestProps> = ({
  crestId,
  primaryColor,
  secondaryColor,
  shortCode,
  crestImageUrl,
  size = 44,
  className = '',
}) => {
  if (crestImageUrl) {
    return (
      <div
        className={`shrink-0 rounded-xl overflow-hidden border border-white/15 bg-[#080D13] flex items-center justify-center ${className}`}
        style={{ width: size, height: size }}
      >
        <img
          src={crestImageUrl}
          alt={shortCode ? `${shortCode} Club Crest` : 'Club Crest'}
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
        />
      </div>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <path
        d="M10 10C10 8.34315 11.3431 7 13 7H51C52.6569 7 54 8.34315 54 10V29C54 43.2 42.6 52.8 32 57C21.4 52.8 10 43.2 10 29V10Z"
        fill={secondaryColor}
        stroke={primaryColor}
        strokeWidth="3"
      />
      <path
        d="M12 18L52 38V28L12 8V18Z"
        fill={primaryColor}
        fillOpacity="0.22"
      />

      {crestId === 'shield' && (
        <path
          d="M32 16L43 21V31C43 38.2 38.1 43.8 32 46C25.9 43.8 21 38.2 21 31V21L32 16Z"
          fill={primaryColor}
          fillOpacity="0.9"
        />
      )}
      {crestId === 'crown' && (
        <path
          d="M18 39L21 22L28 29L32 19L36 29L43 22L46 39H18Z"
          fill={primaryColor}
        />
      )}
      {crestId === 'bolt' && (
        <path
          d="M35 15L21 34H31L28 48L43 28H33L35 15Z"
          fill={primaryColor}
        />
      )}
      {crestId === 'flame' && (
        <path
          d="M33 15C33 15 43 23 43 32C43 39 38 44 32 44C26 44 21 39 21 32C21 27 24 23 27 20C27 24 29 26 31 26C30 22 31 18 33 15Z"
          fill={primaryColor}
        />
      )}
      {crestId === 'eagle' && (
        <path
          d="M16 25L27 28L32 18L37 28L48 25L40 35L42 43L32 38L22 43L24 35L16 25Z"
          fill={primaryColor}
        />
      )}
      {crestId === 'star' && (
        <path
          d="M32 15L36.3 24.8L47 25.9L39 33L41.3 43.5L32 38.1L22.7 43.5L25 33L17 25.9L27.7 24.8L32 15Z"
          fill={primaryColor}
        />
      )}
      {crestId === 'anchor' && (
        <path
          d="M32 16V43M25 23H39M20 33C20 40 25.5 44 32 44C38.5 44 44 40 44 33"
          stroke={primaryColor}
          strokeWidth="3.8"
          strokeLinecap="round"
        />
      )}
      {crestId === 'diamond' && (
        <path
          d="M32 16L45 30L32 45L19 30L32 16Z"
          fill={primaryColor}
        />
      )}

      {shortCode && (
        <text
          x="32"
          y="53"
          textAnchor="middle"
          fill="#F8FAFC"
          fontSize="9"
          fontWeight="800"
          fontFamily="Barlow Condensed, sans-serif"
          letterSpacing="0.08em"
        >
          {shortCode}
        </text>
      )}
    </svg>
  );
};

export const SoccerTrophyIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 48,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    <path
      d="M20 12H44V26C44 33.732 38.627 40 32 40C25.373 40 20 33.732 20 26V12Z"
      fill="url(#trophyGold)"
    />
    <path
      d="M20 16H12C12 24 15.5 29 20 30"
      stroke="#FBBF24"
      strokeWidth="3"
      strokeLinecap="round"
    />
    <path
      d="M44 16H52C52 24 48.5 29 44 30"
      stroke="#FBBF24"
      strokeWidth="3"
      strokeLinecap="round"
    />
    <rect x="29" y="39" width="6" height="9" fill="#D97706" />
    <path d="M21 48H43L46 54H18L21 48Z" fill="#92400E" stroke="#FBBF24" strokeWidth="1.5" />
    <circle cx="32" cy="23" r="5" stroke="#78350F" strokeWidth="1.5" fill="#FEF3C7" fillOpacity="0.4" />
    <defs>
      <linearGradient id="trophyGold" x1="20" y1="12" x2="44" y2="40" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FDE68A" />
        <stop offset="0.5" stopColor="#F59E0B" />
        <stop offset="1" stopColor="#B45309" />
      </linearGradient>
    </defs>
  </svg>
);

export const ChampionsCupTrophyIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 48,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    <path
      d="M19 10H45L42 29C41 36 37 40 32 40C27 40 23 36 22 29L19 10Z"
      fill="url(#cupSilver)"
      stroke="#BAE6FD"
      strokeWidth="1.5"
    />
    <path
      d="M20 13C11 11 8 18 11 26C13 31 18 32 22 30"
      stroke="url(#cupSilver)"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
    <path
      d="M44 13C53 11 56 18 53 26C51 31 46 32 42 30"
      stroke="url(#cupSilver)"
      strokeWidth="3.2"
      strokeLinecap="round"
    />
    <rect x="29" y="40" width="6" height="8" fill="#64748B" />
    <path d="M20 48H44L47 55H17L20 48Z" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.6" />
    <path
      d="M32 16L34.4 21.3L40 22L35.9 25.8L37 31.5L32 28.6L27 31.5L28.1 25.8L24 22L29.6 21.3L32 16Z"
      fill="#38BDF8"
    />
    <defs>
      <linearGradient id="cupSilver" x1="18" y1="10" x2="46" y2="40" gradientUnits="userSpaceOnUse">
        <stop stopColor="#F8FAFC" />
        <stop offset="0.5" stopColor="#BAE6FD" />
        <stop offset="1" stopColor="#0284C7" />
      </linearGradient>
    </defs>
  </svg>
);

export const OvrMeritTrophyIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 48,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    <path
      d="M32 8L46 15V29C46 39 39.5 46 32 48C24.5 46 18 39 18 29V15L32 8Z"
      fill="url(#meritEmerald)"
      stroke="#6EE7B7"
      strokeWidth="1.5"
    />
    <path
      d="M32 16L35.2 22.8L42.5 23.8L37.2 28.9L38.5 36.2L32 32.7L25.5 36.2L26.8 28.9L21.5 23.8L28.8 22.8L32 16Z"
      fill="#FDE68A"
    />
    <path d="M22 49H42L45 55H19L22 49Z" fill="#064E3B" stroke="#34D399" strokeWidth="1.5" />
    <defs>
      <linearGradient id="meritEmerald" x1="18" y1="8" x2="46" y2="48" gradientUnits="userSpaceOnUse">
        <stop stopColor="#34D399" />
        <stop offset="0.55" stopColor="#059669" />
        <stop offset="1" stopColor="#065F46" />
      </linearGradient>
    </defs>
  </svg>
);
