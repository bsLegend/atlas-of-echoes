import { MAX_PLAYER_LEVEL, MAX_GEM_LEVEL } from './constants';

export function getMonsterBaseXp(mlvl) {
  const m = Math.max(1, Number(mlvl) || 1);
  return Math.round(14 * Math.pow(m, 1.55) + 20 * m);
}

export function getXpForNextLevel(level) {
  const L = Math.max(1, Math.min(MAX_PLAYER_LEVEL, Math.floor(Number(level) || 1)));
  if (L >= MAX_PLAYER_LEVEL) return 0;
  const baseMob = getMonsterBaseXp(L);
  const baseKills = 45 + 12 * L + 0.08 * L * L;
  const endgameMult = L > 85 ? Math.pow(1.025, L - 85) : 1;
  return Math.max(100, Math.round(baseMob * baseKills * endgameMult));
}

// PoE 1 cumulative thresholds, scaled once to the cost of reaching character level 90.
const reference = [
  0, 70, 378, 1932, 8599, 34646, 84371, 180085, 349680, 633439,
  1087435, 1790563, 2851786, 4917656, 7424766, 13223702, 28307621,
  56100356, 99970095, 342051651,
];
let characterTotal = 0;
for (let level = 1; level < 90; level++) characterTotal += getXpForNextLevel(level);
const thresholds = reference.map(xp => Math.round(characterTotal * (xp / reference[MAX_GEM_LEVEL - 1])));

export const NORMAL_GEM_TOTAL_XP = thresholds[MAX_GEM_LEVEL - 1];

export function gemXpRequired(level: number) {
  return level >= MAX_GEM_LEVEL ? 0 : Math.max(1, thresholds[level] - thresholds[level - 1]);
}
