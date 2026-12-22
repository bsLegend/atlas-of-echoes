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

export function allocateEnergy(hero: SaveState) {
  let maximum = hero.level;
  for (const item of Object.values(hero.equipped)) {
    if (item && !item.bricked) maximum += Math.min(item.energy || 0, energyCap(item));
  }
  let reserved = 0;
  let paused = 0;
  const powered = new Map<SaveState['equippedGems'][string], number>();
  // Fund cheaper sockets first. Preserve the previous tie-break (auras lose power first).
  // Use slot order so replacing a skill or reloading a save cannot reorder equal costs.
  const groups = [
    hero.hotbar.map(id => hero.equippedGems[id]).filter(Boolean).reverse(),
    hero.auraSlots.map(id => hero.equippedAuraGems[id]).filter(Boolean).reverse(),
  ];
  for (let i = 1; i < SOCKET_COSTS.length; i++) {
    for (const group of groups) {
      for (const links of group) {
        if (links.active.sockets <= i) continue;
        if (reserved + SOCKET_COSTS[i] > maximum) {
          paused++;
          continue;
        }
        reserved += SOCKET_COSTS[i];
        powered.set(links, i + 1);
      }
    }
  }
  return { powered, paused, budget: { maximum, reserved, free: maximum - reserved } };
}

export function energyBudget(hero: SaveState) {
  return allocateEnergy(hero).budget;
}
