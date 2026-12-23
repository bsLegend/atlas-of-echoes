import { AURAS } from './skills';

export type AuraMod = { aura: string; stat: string; val: number; min: number; max: number };
type AuraRoll = Omit<AuraMod, 'val'> & { text: string };

// '#' marks the roll. Every line only counts while its aura is active.
const rolls: [aura: string, stat: string, min: number, max: number, text: string][] = [
  ['determination', 'physDr', 5, 8, '+#% additional Physical Damage Reduction'],
  ['determination', 'block', 6, 10, '+#% Chance to Block'],
  ['grace', 'dodge', 6, 10, '+#% Chance to Dodge'],
  ['grace', 'moveSpeed', 10, 15, '#% increased Movement Speed'],
  ['discipline', 'esRecharge', 30, 50, '#% increased Energy Shield Recharge Rate'],
  ['discipline', 'esOnKill', 20, 35, 'Gain # Energy Shield on Kill'],
  ['pride', 'physDmgPct', 40, 60, '#% increased Physical Damage'],
  ['pride', 'bleedChance', 25, 40, '+#% Chance to cause Bleeding'],
  ['hatred', 'coldPen', 10, 15, 'Damage Penetrates #% Cold Resistance'],
  ['hatred', 'coldDmgPct', 40, 60, '#% increased Cold Damage'],
  ['wrath', 'lightPen', 10, 15, 'Damage Penetrates #% Lightning Resistance'],
  ['wrath', 'lightDmgPct', 40, 60, '#% increased Lightning Damage'],
  ['anger', 'firePen', 10, 15, 'Damage Penetrates #% Fire Resistance'],
  ['anger', 'fireDmgPct', 40, 60, '#% increased Fire Damage'],
  ['precision', 'critMulti', 30, 50, '+#% to Critical Strike Multiplier'],
  ['precision', 'attackSpeed', 10, 15, '#% increased Attack Speed'],
  ['purity', 'chaosRes', 30, 50, '+#% to Chaos Resistance'],
  ['purity', 'maxRes', 1, 2, '+#% to all maximum Elemental Resistances'],
  ['herald_ash', 'igniteChance', 25, 40, '+#% Chance to Ignite'],
  ['herald_ice', 'freezeDuration', 30, 50, '#% increased Freeze Duration'],
  ['herald_thunder', 'shockEffectMod', 20, 35, '#% increased Effect of Shock'],
  ['herald_agony', 'chaosDotMulti', 16, 24, '+#% to Chaos Damage over Time Multiplier'],
  ['vitality', 'lifeRecoveryRate', 20, 30, '#% increased Life Recovery Rate'],
  ['vitality', 'leech', 1, 2, '#% of Damage Leeched as Life'],
  ['malevolence', 'dotMulti', 36, 44, '+#% to Damage over Time Multiplier'],
  ['malevolence', 'skillDurationPct', 15, 25, '#% increased Skill Effect Duration'],
  ['zealotry', 'castSpeed', 10, 15, '#% increased Cast Speed'],
  ['zealotry', 'spellCritPct', 40, 60, '#% increased Critical Strike Chance for Spells'],
];

export const WATCHER_AURA_COUNT = 4;
// Auras missing from the game never enter the pool.
export const WATCHER_POOL: AuraRoll[] = rolls.filter(([aura]) => Object.hasOwn(AURAS, aura))
  .map(([aura, stat, min, max, text]) => ({ aura, stat, min, max, text }));

const roll = ({ min, max }: { min: number; max: number }) => min + Math.floor(Math.random() * (max - min + 1));
const entry = (m: { aura: string; stat: string }) => WATCHER_POOL.find(r => r.aura === m?.aura && r.stat === m.stat);

export function rollAuraMods(): AuraMod[] {
  const pool = [...WATCHER_POOL];
  return Array.from({ length: WATCHER_AURA_COUNT }, () => {
    const { text: _, ...mod } = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    return { ...mod, val: roll(mod) };
  });
}

export function rerollAuraMods(mods: AuraMod[]) {
  for (const m of mods) m.val = roll(m);
}

export const validAuraMods = (mods: unknown): mods is AuraMod[] =>
  Array.isArray(mods) && mods.length === WATCHER_AURA_COUNT && mods.every(m => entry(m) && Number.isFinite(m.val));

export function auraModText(m: AuraMod, ranges = false) {
  return entry(m).text.replace('#', m.val + (ranges ? ' (' + m.min + '–' + m.max + ')' : '')) +
    ' while affected by ' + AURAS[m.aura].name;
}
