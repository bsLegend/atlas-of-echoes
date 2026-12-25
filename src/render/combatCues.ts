// combat.mp3 holds two banks in the same order. Each slot spans 32 MP3
// frames at 48 kHz, including a silent guard after the release.
export const SLOT_SECONDS = .768;
export const COMBAT_CUES = {
  crit: { slot: 4, label: 'Critical hit', gap: 135, level: 0.38 },
  lightningArrow: { slot: 20, label: 'Lightning Arrow', gap: 85, level: 0.41 },
  bow: { slot: 1, label: 'Longbow', gap: 65, level: 0.39 },
  light: { slot: 2, label: 'Lightning spell', gap: 95, level: 0.39 },
  shatter: { slot: 3, label: 'Ice shatter', gap: 125, level: 0.32 },
  slam: { slot: 0, label: 'Ground slam', gap: 120, level: 0.53 },
  dash: { slot: 5, label: 'Dash', gap: 110, level: 0.44 },
  frost: { slot: 6, label: 'Frost cast', gap: 95, level: 0.36 },
  knife: { slot: 7, label: 'Blade sweep', gap: 85, level: 0.31 },
  fire: { slot: 8, label: 'Fireball', gap: 115, level: 0.42 },
  magic: { slot: 9, label: 'Dark magic', gap: 105, level: 0.4 },
  totem: { slot: 10, label: 'Totem', gap: 110, level: 0.42 },
  brand: { slot: 11, label: 'Brand', gap: 110, level: 0.31 },
  recall: { slot: 12, label: 'Brand recall', gap: 130, level: 0.39 },
  penance: { slot: 13, label: 'Penance', gap: 150, level: 0.44 },
  wind: { slot: 14, label: 'Wind burst', gap: 130, level: 0.43 },
  trigger: { slot: 15, label: 'Cast on crit', gap: 130, level: 0.26 },
  ash: { slot: 16, label: 'Ash burst', gap: 135, level: 0.34 },
  charge: { slot: 17, label: 'Hammer charge', gap: 180, level: 0.38 },
  beam: { slot: 18, label: 'Void beam', gap: 250, level: 0.55 },
  warning: { slot: 19, label: 'Boss warning', gap: 300, level: 0.55 },
};
export type CombatCue = keyof typeof COMBAT_CUES;
export const BANK_SIZE = Object.keys(COMBAT_CUES).length;

export function projectileCue(elem: string, bow: boolean, skillId?: string): CombatCue {
  if (skillId === 'lightning_arrow') return 'lightningArrow';
  if (elem === 'light') return 'light';
  if (bow) return 'bow';
  if (elem === 'cold') return 'frost';
  if (elem === 'fire') return 'fire';
  return 'magic';
}
