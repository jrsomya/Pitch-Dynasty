import React, { useId } from 'react';
import { CrestId, JerseyDesign } from '../types/game';
import { ClubCrest } from './ClubCrest';

interface ClubJerseyProps {
  design: JerseyDesign;
  crestId: CrestId;
  crestImageUrl?: string;
  shortCode: string;
  kitSponsorName?: string;
  sleeveSponsorName?: string;
  playerNumber?: string | number;
  size?: number;
  tilt3d?: boolean;
  label?: string;
}

function getContrastTextColor(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#FFFFFF';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62 ? '#0B1117' : '#FFFFFF';
}

export const ClubJersey: React.FC<ClubJerseyProps> = ({
  design,
  crestId,
  crestImageUrl,
  shortCode,
  kitSponsorName,
  sleeveSponsorName,
  playerNumber,
  size = 120,
  tilt3d = false,
  label,
}) => {
  const uid = useId().replace(/:/g, '');
  const clipBodyId = `jersey_body_${uid}`;
  const clipLeftSleeveId = `jersey_ls_${uid}`;
  const clipRightSleeveId = `jersey_rs_${uid}`;

  const primary = design.primaryColor || '#10B981';
  const secondary = design.secondaryColor || '#0B1117';
  const accent = design.accentColor || '#FBBF24';
  const chestText = getContrastTextColor(primary);
  const sponsorDisplay = kitSponsorName
    ? kitSponsorName.replace(/\s+(Apparel|Sportswear|Global Kits|Holdings)$/i, '').toUpperCase()
    : shortCode;
  const sleeveShort = sleeveSponsorName
    ? sleeveSponsorName.split(' ')[0].toUpperCase().slice(0, 7)
    : undefined;

  const isContrastSleeves = design.pattern === 'SLEEVES';

  return (
    <div
      className="relative inline-flex flex-col items-center select-none"
      style={{
        width: size,
        ...(tilt3d
          ? {
              perspective: '600px',
            }
          : {}),
      }}
    >
      <div
        className="relative transition-transform duration-300"
        style={{
          width: size,
          height: size * 1.05,
          ...(tilt3d
            ? {
                transform: 'rotateY(-11deg) rotateX(4deg)',
                filter: 'drop-shadow(0 16px 24px rgba(0, 0, 0, 0.55))',
              }
            : {
                filter: 'drop-shadow(0 4px 10px rgba(0, 0, 0, 0.4))',
              }),
        }}
      >
        <svg
          viewBox="0 0 160 168"
          className="w-full h-full overflow-visible"
          role="img"
          aria-label={`${shortCode} ${label ?? 'Club'} Jersey`}
        >
          <defs>
            <clipPath id={clipBodyId}>
              <path d="M44 24 L62 16 Q80 23 98 16 L116 24 L118 152 Q80 158 42 152 Z" />
            </clipPath>
            <clipPath id={clipLeftSleeveId}>
              <path d="M44 24 L10 46 L22 76 L43 66 Z" />
            </clipPath>
            <clipPath id={clipRightSleeveId}>
              <path d="M116 24 L150 46 L138 76 L117 66 Z" />
            </clipPath>
            <linearGradient id={`sheen_${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="rgba(255,255,255,0.22)" />
              <stop offset="50%" stopColor="rgba(255,255,255,0.02)" />
              <stop offset="100%" stopColor="rgba(0,0,0,0.24)" />
            </linearGradient>
          </defs>

          {/* Left Sleeve */}
          <g clipPath={`url(#${clipLeftSleeveId})`}>
            <rect
              x="6"
              y="20"
              width="42"
              height="62"
              fill={isContrastSleeves ? secondary : primary}
            />
            <rect x="10" y="66" width="35" height="6" transform="rotate(-24 22 69)" fill={accent} />
          </g>

          {/* Right Sleeve */}
          <g clipPath={`url(#${clipRightSleeveId})`}>
            <rect
              x="112"
              y="20"
              width="42"
              height="62"
              fill={isContrastSleeves ? secondary : primary}
            />
            <rect x="115" y="66" width="35" height="6" transform="rotate(24 138 69)" fill={accent} />
          </g>

          {/* Torso Pattern Fill */}
          <g clipPath={`url(#${clipBodyId})`}>
            <rect x="40" y="14" width="80" height="146" fill={primary} />

            {design.pattern === 'STRIPES' &&
              [48, 64, 80, 96, 112].map((sx, idx) => (
                <rect
                  key={sx}
                  x={sx - 4}
                  y="14"
                  width={idx % 2 === 0 ? 8 : 0}
                  height="146"
                  fill={secondary}
                  opacity="0.92"
                />
              ))}

            {design.pattern === 'HOOPS' &&
              [34, 58, 82, 106, 130].map((hy) => (
                <rect key={hy} x="40" y={hy} width="80" height="11" fill={secondary} opacity="0.92" />
              ))}

            {design.pattern === 'SASH' && (
              <>
                <polygon points="36,124 114,16 128,30 48,144" fill={secondary} opacity="0.94" />
                <polygon points="36,128 116,18 120,22 40,132" fill={accent} opacity="0.9" />
              </>
            )}

            {design.pattern === 'HALVES' && (
              <rect x="80" y="14" width="42" height="146" fill={secondary} opacity="0.95" />
            )}

            {/* Side Piping & Hem Trim */}
            <rect x="42" y="146" width="76" height="6" fill={accent} opacity="0.88" />
            <rect x="42" y="24" width="3" height="128" fill={accent} opacity="0.45" />
            <rect x="115" y="24" width="3" height="128" fill={accent} opacity="0.45" />

            {/* Fabric 3D Shading */}
            <rect x="40" y="14" width="80" height="146" fill={`url(#sheen_${uid})`} />
          </g>

          {/* Jersey Outer Stitching Outline */}
          <path
            d="M44 24 L10 46 L22 76 L43 66 L42 152 Q80 158 118 152 L117 66 L138 76 L150 46 L116 24 L98 16 Q80 23 62 16 Z"
            fill="none"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="1.6"
          />

          {/* Collar Styles */}
          {design.collar === 'CREW' && (
            <path
              d="M61 16 Q80 30 99 16"
              fill="none"
              stroke={accent}
              strokeWidth="4.5"
              strokeLinecap="round"
            />
          )}
          {design.collar === 'V_NECK' && (
            <path
              d="M61 16 L80 34 L99 16"
              fill="none"
              stroke={accent}
              strokeWidth="4.5"
              strokeLinejoin="round"
            />
          )}
          {design.collar === 'POLO' && (
            <>
              <polygon points="61,15 79,28 65,33" fill={secondary} stroke={accent} strokeWidth="1.5" />
              <polygon points="99,15 81,28 95,33" fill={secondary} stroke={accent} strokeWidth="1.5" />
              <line x1="80" y1="27" x2="80" y2="41" stroke={accent} strokeWidth="2.5" />
            </>
          )}

          {/* Chest Sponsor Plate (Signed Kit Partner or Club Wordmark) */}
          <g transform="translate(80, 88)">
            <rect
              x="-33"
              y="-12"
              width="66"
              height="22"
              rx="4"
              fill={kitSponsorName ? 'rgba(8, 13, 19, 0.84)' : 'rgba(8, 13, 19, 0.45)'}
              stroke={kitSponsorName ? accent : 'rgba(255,255,255,0.22)'}
              strokeWidth={kitSponsorName ? '1.3' : '0.8'}
            />
            {kitSponsorName && (
              <text
                x="0"
                y="-4"
                textAnchor="middle"
                fill={accent}
                fontSize="4.8"
                fontWeight="700"
                fontFamily="monospace"
                letterSpacing="0.8"
              >
                SPONSOR
              </text>
            )}
            <text
              x="0"
              y={kitSponsorName ? '5.5' : '3'}
              textAnchor="middle"
              fill={kitSponsorName ? '#FFFFFF' : chestText}
              fontSize={sponsorDisplay.length > 10 ? '7.2' : '8.8'}
              fontWeight="800"
              fontFamily="sans-serif"
              letterSpacing="0.5"
            >
              {sponsorDisplay.slice(0, 14)}
            </text>
          </g>

          {/* Optional Sleeve Sponsor Badge */}
          {sleeveShort && (
            <g transform="translate(131, 52) rotate(22)">
              <rect
                x="-11"
                y="-4.5"
                width="22"
                height="9"
                rx="2"
                fill="rgba(8,13,19,0.88)"
                stroke={accent}
                strokeWidth="0.8"
              />
              <text
                x="0"
                y="1.8"
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="4.2"
                fontWeight="700"
                fontFamily="monospace"
              >
                {sleeveShort}
              </text>
            </g>
          )}

          {/* Optional Squad / Player Number below sponsor */}
          {playerNumber !== undefined && (
            <text
              x="80"
              y="134"
              textAnchor="middle"
              fill={chestText}
              stroke="rgba(0,0,0,0.5)"
              strokeWidth="1"
              fontSize="24"
              fontWeight="900"
              fontFamily="monospace"
            >
              {playerNumber}
            </text>
          )}
        </svg>

        {/* Crest Overlay at Left Chest or Center Chest */}
        <div
          className="absolute pointer-events-none"
          style={{
            top: design.crestPlacement === 'CENTER' ? '26%' : '25%',
            left: design.crestPlacement === 'CENTER' ? '50%' : '62%',
            transform: 'translate(-50%, -50%)',
          }}
        >
          <ClubCrest
            crestId={crestId}
            crestImageUrl={crestImageUrl}
            primaryColor={primary}
            secondaryColor={secondary}
            size={Math.max(16, Math.round(size * 0.21))}
          />
        </div>
      </div>

      {label && (
        <span className="mt-1 text-[10px] font-mono font-bold uppercase tracking-wider text-slate-300">
          {label}
        </span>
      )}
    </div>
  );
};
