import type { Item, SaveState } from '../types';
import { hasItemTag } from './weapons';

export const SOCKET_COSTS = [0, 10, 15, 50, 100] as const;

export function energyCap(item: Item): number {
  const level = Math.floor(item.itemLevel || item.ilvl || 1);
  if (level < 40) return 0;
  const double = item.slot === 'chest' || hasItemTag(item, 'two_hand_weapon');
  if (!double && !['helm', 'gloves', 'boots'].includes(item.slot) &&
      !hasItemTag(item, 'one_hand_weapon') && !hasItemTag(item, 'shield')) return 0;
  // Spread 51 points across 42 levels, then hold at the iLvl 82 cap.
  const base = 10 + Math.floor((Math.min(level, 82) - 40) * 51 / 42);
  return double ? base * 2 : base;
}

export function rollEnergy(cap: number) {
  return cap ? 1 + Math.floor(Math.random() * cap) : 0;
}

export function normalizeEnergy(item: Item) {
  const cap = energyCap(item);
  if (!cap) delete item.energy;
  else item.energy = Number.isInteger(item.energy) && item.energy > 0
    ? Math.min(cap, item.energy) : rollEnergy(cap);
}

export function energyBudget(hero: SaveState) {
  let maximum = hero.level;
  for (const item of Object.values(hero.equipped)) {
    if (item && !item.bricked) maximum += Math.min(item.energy || 0, energyCap(item));
  }
  let reserved = 0;
  for (const group of [hero.equippedGems, hero.equippedAuraGems]) {
    for (const { active } of Object.values(group)) {
      for (let i = 1; i < active.sockets; i++) reserved += SOCKET_COSTS[i];
    }
  }
  return { maximum, reserved, free: maximum - reserved };
}
