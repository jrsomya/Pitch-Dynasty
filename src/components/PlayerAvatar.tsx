import React, { useState } from 'react';
import { Position, PositionDetail } from '../types/game';

import playerCaptainPortrait from '../assets/images/player_captain_portrait_1796121567091.jpg';
import playerDefPortrait from '../assets/images/player_def_portrait_1796121565310.jpg';
import playerFwdPortrait from '../assets/images/player_fwd_portrait_1796121566744.jpg';
import playerGkPortrait from '../assets/images/player_gk_portrait_1796121564298.jpg';
import playerMidPortrait from '../assets/images/player_mid_portrait_1796121565128.jpg';
import playerWonderkidPortrait from '../assets/images/player_wonderkid_portrait_1796121566654.jpg';

const ALL_PORTRAITS = [
  playerGkPortrait,
  playerDefPortrait,
  playerMidPortrait,
  playerFwdPortrait,
  playerWonderkidPortrait,
  playerCaptainPortrait,
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getPlayerPortraitUrl(params: {
  id?: string;
  name?: string;
  position?: Position | PositionDetail | string;
  age?: number;
  isYouthGraduate?: boolean;
  ovr?: number;
}): string {
  const { id = '', name = '', position = '', age = 24, isYouthGraduate = false, ovr = 65 } = params;
  const seed = hashString(`${id}:${name}`);

  if (position === 'GK') {
    return seed % 5 === 0 ? playerCaptainPortrait : playerGkPortrait;
  }

  if (isYouthGraduate || (age > 0 && age <= 20)) {
    return seed % 4 === 0
      ? ALL_PORTRAITS[seed % ALL_PORTRAITS.length]
      : playerWonderkidPortrait;
  }

  if (ovr >= 78 && seed % 2 === 0) {
    return playerCaptainPortrait;
  }

  const posUpper = String(position).toUpperCase();
  if (posUpper === 'DEF' || posUpper === 'CB' || posUpper === 'FB') {
    return seed % 3 === 0 ? playerCaptainPortrait : playerDefPortrait;
  }
  if (posUpper === 'MID' || posUpper === 'CDM' || posUpper === 'CM' || posUpper === 'CAM') {
    return seed % 4 === 0 ? playerCaptainPortrait : playerMidPortrait;
  }
  if (posUpper === 'FWD' || posUpper === 'W' || posUpper === 'ST') {
    return seed % 4 === 0 ? playerWonderkidPortrait : playerFwdPortrait;
  }

  return ALL_PORTRAITS[seed % ALL_PORTRAITS.length];
}

interface PlayerAvatarProps {
  id?: string;
  name: string;
  position?: Position | PositionDetail | string;
  age?: number;
  isYouthGraduate?: boolean;
  ovr?: number;
  accentColor?: string;
  size?: number;
  className?: string;
}

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({
  id,
  name,
  position,
  age,
  isYouthGraduate,
  ovr,
  accentColor,
  size = 40,
  className = '',
}) => {
  const [failed, setFailed] = useState(false);
  const src = getPlayerPortraitUrl({ id, name, position, age, isYouthGraduate, ovr });

  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  if (failed) {
    return (
      <div
        style={{
          width: size,
          height: size,
          borderColor: accentColor || 'rgba(255,255,255,0.2)',
        }}
        className={`rounded-full bg-[#0B1117] border-2 flex items-center justify-center font-mono font-bold text-slate-200 shrink-0 select-none ${className}`}
      >
        <span style={{ fontSize: Math.max(10, Math.round(size * 0.34)) }}>
          {initials || 'P'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      style={{
        width: size,
        height: size,
        borderColor: accentColor || 'rgba(255,255,255,0.22)',
      }}
      className={`rounded-full object-cover object-top border-2 bg-[#0B1117] shrink-0 select-none ${className}`}
    />
  );
};
