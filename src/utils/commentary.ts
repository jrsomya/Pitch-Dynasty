/**
 * High-energy LaLiga 2017-18 + Arabic-style match commentary generator
 * for both live text feeds and expressive Web Speech audio cues.
 */

export interface GoalCommentaryInput {
  scorerName: string;
  assistName?: string;
  clubName: string;
  clubShortCode: string;
  opponentName: string;
  minute: number;
  isDerby?: boolean;
  homeGoalsAfter: number;
  awayGoalsAfter: number;
  isScoringHome: boolean;
  rng?: () => number;
}

export interface GoalCommentaryOutput {
  detail: string;
  voiceCue: string;
  isBigGoal: boolean;
  isLateWinner: boolean;
}

const LALIGA_STRETCHED_INTROS = [
  'GOOOOOL! GOL, GOL, GOL, GOL, GOOOOOL! ¡QUÉ GOLAZO INCREÍBLE!',
  'GOOOOOOOL! GOL, GOL, GOL, GOOOOOL! ¡IMPRESIONANTE BOMBAZO!',
  'GOOOOOL! ¡MADRE MÍA, QUÉ GOLAZO! GOL, GOL, GOL, GOOOOOL!',
  'GOOOOOOL! ¡ESPECTACULAR! GOL, GOL, GOL, GOL, GOOOOOL!',
];

const ARABIC_HYPE_PHRASES = [
  'YA SALAM! ALLAH, ALLAH, ALLAH! WHAT A MAGICAL FINISH!',
  'ALLAH! YA SALAM, YA SALAM! UNBELIEVABLE CURLED ROCKET!',
  'YA RABBI! ALLAH, ALLAH! PURE FOOTBALL ARTISTRY IN THE STADIUM!',
  'MASHALLAH! YA SALAM! ROOF-RAISING THUNDERBOLT INTO THE NET!',
];

const CHANCE_LINES = [
  '¡UUUY! ¡CASI GOLAZO! Whipped curler clips the outside of the post! YA SALAM, inches away!',
  '¡QUÉ OCASIÓN! Scissors volley whistles over the bar! ALLAH, the crowd nearly exploded!',
  'Lightning counter-attack! Nutmeg on the edge of the box — ¡UUUY! Inches wide!',
  'YA SALAM! Bending free-kick grazes the crossbar! Pure LaLiga drama!',
];

const SAVE_LINES = [
  '¡PARADÓN MONUMENTAL! YA SALAM, cat-like fingertip save denies a certain goal!',
  'ALLAH, WHAT A SAVE! Point-blank reflex parry keeps the clean sheet alive!',
  '¡MILAGRO EN LA PORTERÍA! Flying dive tips the top-corner curler away!',
  'YA SALAM! Iron-wall goalkeeping — double reaction stop right on the line!',
];

function pickDeterministic<T>(items: T[], rng: () => number): T {
  const idx = Math.min(items.length - 1, Math.max(0, Math.floor(rng() * items.length)));
  return items[idx];
}

export function buildGoalCommentary(input: GoalCommentaryInput): GoalCommentaryOutput {
  const rng = input.rng ?? Math.random;
  const diff = Math.abs(input.homeGoalsAfter - input.awayGoalsAfter);
  const isLateWinner = input.minute >= 80 && diff <= 1;
  const isEqualizer = input.homeGoalsAfter === input.awayGoalsAfter;
  const isBigGoal = isLateWinner || isEqualizer || Boolean(input.isDerby) || input.minute >= 75;

  const laLiga = pickDeterministic(LALIGA_STRETCHED_INTROS, rng);
  const arabic = pickDeterministic(ARABIC_HYPE_PHRASES, rng);
  const scorerLast = input.scorerName.trim() || input.clubShortCode;
  const assistSuffix = input.assistName ? ` off ${input.assistName}'s laser assist` : '';

  let momentTag = '';
  if (isLateWinner) {
    momentTag = ` LATE ${input.minute}' WINNER FOR ${input.clubShortCode}!`;
  } else if (isEqualizer) {
    momentTag = ` ALL SQUARE AT ${input.homeGoalsAfter}-${input.awayGoalsAfter}!`;
  } else if (input.isDerby) {
    momentTag = ` DERBY ERUPTION!`;
  }

  const detail = `${laLiga} ${arabic}${momentTag} ${scorerLast} (${input.clubShortCode}) buries a sensational strike${assistSuffix}!`;
  const voiceCue = isBigGoal
    ? `${laLiga} ${arabic} ${scorerLast} scores for ${input.clubName} in minute ${input.minute}!`
    : `GOOOOOL! GOL, GOL, GOL, GOOOOOL! YA SALAM! ${scorerLast} scores for ${input.clubName}!`;

  return {
    detail,
    voiceCue,
    isBigGoal,
    isLateWinner,
  };
}

export function buildSaveCommentary(
  attackingShort: string,
  defendingName: string,
  defendingShort: string,
  rng: () => number = Math.random
): { detail: string; voiceCue: string } {
  const line = pickDeterministic(SAVE_LINES, rng);
  const detail = `${attackingShort} fire on target — ${line} (${defendingShort})`;
  const voiceCue = `YA SALAM! Paradón! Incredible save for ${defendingName}!`;
  return { detail, voiceCue };
}

export function buildChanceCommentary(
  attackingShort: string,
  attackingName: string,
  playerName: string | undefined,
  rng: () => number = Math.random
): { detail: string; voiceCue: string } {
  const line = pickDeterministic(CHANCE_LINES, rng);
  const who = playerName ? `${playerName} (${attackingShort})` : attackingShort;
  const detail = `${who}: ${line}`;
  const voiceCue = `Uuuy! So close for ${attackingName}! Ya salam!`;
  return { detail, voiceCue };
}

export function buildCardCommentary(
  playerName: string,
  clubShortCode: string,
  clubName: string,
  cardType: 'YELLOW' | 'RED'
): { detail: string; voiceCue: string } {
  if (cardType === 'RED') {
    return {
      detail: `TARJETA ROJA! RED CARD to ${playerName} (${clubShortCode})! YA SALAM — huge drama on the touchline!`,
      voiceCue: `Tarjeta roja! Red card for ${playerName} of ${clubName}! Ya salam, total drama!`,
    };
  }
  return {
    detail: `YELLOW CARD: ${playerName} (${clubShortCode}) goes into the referee's book after a fierce challenge!`,
    voiceCue: `Yellow card shown to ${playerName} of ${clubName}! Tension rising!`,
  };
}

export function buildKickoffCommentary(
  homeName: string,
  awayName: string,
  stadiumName: string,
  isDerby: boolean
): string {
  if (isDerby) {
    return `Ya salam! Bienvenidos to ${stadiumName} for the Brother Derby! ${homeName} versus ${awayName} — let the fireworks begin!`;
  }
  return `Kickoff under the floodlights at ${stadiumName}! ${homeName} versus ${awayName}!`;
}

export function buildFullTimeCommentary(
  homeName: string,
  awayName: string,
  homeGoals: number,
  awayGoals: number,
  stadiumName: string,
  penalties?: { homePenalties?: number; awayPenalties?: number; winnerName?: string }
): string {
  if (penalties?.homePenalties !== undefined && penalties.winnerName) {
    return `Final! Ya salam! ${homeGoals} all at ${stadiumName}, and ${penalties.winnerName} triumphs ${penalties.homePenalties} to ${penalties.awayPenalties} on penalties!`;
  }
  if (homeGoals === awayGoals) {
    return `Full time at ${stadiumName}! A dramatic ${homeGoals} to ${awayGoals} draw between ${homeName} and ${awayName}!`;
  }
  const winner = homeGoals > awayGoals ? homeName : awayName;
  return `Final whistle at ${stadiumName}! Allah, what a battle! ${winner} wins ${homeGoals} to ${awayGoals}!`;
}
