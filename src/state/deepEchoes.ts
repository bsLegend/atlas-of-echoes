import { DEEP_ECHO_IMPLICITS, DEEP_ECHO_MODS, deepEchoMods } from '../data/deepEchoes';
import type { DeepEchoItem, DeepEchoMod } from '../types';
import { nextItemUid, state } from './store';

/** Orbs that work on a Deepecho, in the order the crafting strip shows them. */
export const DEEP_ECHO_ORBS = ['scouring', 'transmute', 'regal', 'alchemy', 'chaos', 'exalted', 'annulment', 'vaal'] as const;
export type DeepEchoOrb = typeof DEEP_ECHO_ORBS[number];

const names = [
  ['Hollow', 'Drowned', 'Starless', 'Withered', 'Sundered', 'Pale', 'Umbral', 'Lost'],
  ['Requiem', 'Refrain', 'Vesper', 'Chorus', 'Lament', 'Cadence', 'Dirge', 'Canticle']
];
const pick = <T>(pool: readonly T[]) => pool[Math.floor(Math.random() * pool.length)];
const affixCap = (rarity: DeepEchoItem['rarity']) => rarity === 'rare' ? 3 : rarity === 'magic' ? 1 : 0;

export function createDeepEcho(): DeepEchoItem {
  return {
    uid: nextItemUid('de'), name: 'Deepecho', rarity: 'normal', tier: 17,
    prefixes: [], suffixes: [], corrupted: false, vaalImplicit: null, createdAt: Date.now()
  };
}

function rename(item: DeepEchoItem) {
  if (item.rarity === 'rare') item.name = names.map(pick).join(' ');
  else item.name = [item.prefixes[0]?.label, 'Deepecho', item.suffixes[0]?.label].filter(Boolean).join(' ');
}

function openMods(item: DeepEchoItem) {
  const cap = affixCap(item.rarity), taken = new Set(deepEchoMods(item).map(m => m.id));
  return DEEP_ECHO_MODS.filter(m => !taken.has(m.id) &&
    (m.kind === 'prefix' ? item.prefixes : item.suffixes).length < cap);
}

function addMod(item: DeepEchoItem) {
  const mod = pick(openMods(item));
  if (!mod) return false;
  (mod.kind === 'prefix' ? item.prefixes : item.suffixes).push({ ...mod });
  return true;
}

function reroll(item: DeepEchoItem, rarity: DeepEchoItem['rarity'], count: number) {
  item.rarity = rarity;
  item.prefixes = [];
  item.suffixes = [];
  while (count-- > 0 && addMod(item));
  rename(item);
}

/** Why this orb cannot be used, or an empty string. */
export function deepEchoCraftError(item: DeepEchoItem | null | undefined, orb: string) {
  if (!item || !(DEEP_ECHO_ORBS as readonly string[]).includes(orb)) return 'Select a Deepecho first';
  if (item.corrupted) return 'Corrupted Deepechoes cannot be changed';
  if (item.locked) return 'Unlock this Deepecho first';
  if ((state.currencies[orb] || 0) < 1) return 'You have none of this orb';
  const affixes = item.prefixes.length + item.suffixes.length;
  switch (orb) {
    case 'scouring': return item.rarity === 'normal' ? 'Already Normal' : '';
    case 'transmute': return item.rarity === 'rare' ? 'Needs a Normal or Magic Deepecho' : '';
    case 'regal': return item.rarity === 'magic' ? '' : 'Needs a Magic Deepecho';
    case 'alchemy': return item.rarity === 'normal' ? '' : 'Needs a Normal Deepecho';
    case 'chaos': return item.rarity === 'rare' ? '' : 'Needs a Rare Deepecho';
    case 'exalted': return item.rarity !== 'rare' ? 'Needs a Rare Deepecho' : affixes >= 6 ? 'No open modifier' : '';
    case 'annulment': return affixes ? '' : 'No modifier to remove';
  }
  return '';
}

/** Applies one orb and pays for it. Returns what happened, or null if the orb cannot be used. */
export function craftDeepEcho(uid: string, orb: string): string | null {
  const item = state.deepEchoes?.inventory.find(it => it.uid === uid);
  if (deepEchoCraftError(item, orb)) return null;
  state.currencies[orb]--;
  switch (orb) {
    case 'scouring': reroll(item, 'normal', 0); return 'Modifiers removed';
    // The game has no Alteration or Augmentation orbs, so Transmutation also rerolls Magic Deepechoes.
    case 'transmute': reroll(item, 'magic', 1 + Number(Math.random() < 0.5)); return 'Magic modifiers rolled';
    case 'alchemy':
    case 'chaos': reroll(item, 'rare', 4 + Math.floor(Math.random() * 3)); return 'Rare modifiers rolled';
    case 'regal':
      item.rarity = 'rare';
      addMod(item);
      rename(item);
      return 'Upgraded to Rare';
    case 'exalted': addMod(item); return 'Modifier added';
    case 'annulment': {
      const all: DeepEchoMod[] = [...item.prefixes, ...item.suffixes], gone = pick(all);
      item.prefixes = item.prefixes.filter(m => m !== gone);
      item.suffixes = item.suffixes.filter(m => m !== gone);
      if (item.rarity === 'magic') rename(item);
      return 'Removed: ' + gone.desc;
    }
  }
  // Vaal
  item.corrupted = true;
  const roll = Math.random();
  if (roll < 0.5) {
    item.vaalImplicit = { ...pick(DEEP_ECHO_IMPLICITS) };
    return 'Corrupted: ' + item.vaalImplicit.desc;
  }
  if (roll < 0.75) {
    reroll(item, 'rare', 6);
    return 'Corrupted: rerolled with six modifiers';
  }
  return 'Corrupted: nothing else changed';
}
