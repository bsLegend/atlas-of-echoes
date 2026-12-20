import type { InverseImage } from '../types';
import { PASSIVE_WHEELS } from './passiveTree';

export const INVERSE_IMAGE_CHANCE = 0.01;

// Each Image rolls one offensive and one defensive bonus per allocated node.
const pools: Record<string, [number, number]>[] = [
  { dmgPct:[4, 8], atkSpd:[1, 3], critMulti:[2, 5], aoe:[2, 5] },
  { hp:[6, 12], es:[5, 10], armorPct:[4, 8], evaPct:[4, 8] },
];

export function rollInverseImage(random = Math.random): InverseImage {
  const stats = {};
  for (const pool of pools) {
    const keys = Object.keys(pool);
    const key = keys[Math.floor(random() * keys.length)];
    const [min, max] = pool[key];
    stats[key] = min + Math.floor(random() * (max - min + 1));
  }
  return { wheelId:null, stats };
}

export function restoreInverseImages(saved: unknown): InverseImage[] {
  const result: InverseImage[] = [];
  const occupied = new Set<number>();
  for (const image of Array.isArray(saved) ? saved : []) {
    if (!image?.stats) continue;
    const stats = {};
    for (const pool of pools) {
      const key = Object.keys(pool).find(k => Number.isInteger(image.stats[k]) &&
        image.stats[k] >= pool[k][0] && image.stats[k] <= pool[k][1]);
      if (key) stats[key] = image.stats[key];
    }
    if (Object.keys(stats).length !== pools.length) continue;
    const id = image.wheelId;
    const wheelId = Number.isInteger(id) && PASSIVE_WHEELS[id] && !occupied.has(id) ? id : null;
    if (wheelId !== null) occupied.add(wheelId);
    result.push({ stats, wheelId });
  }
  return result;
}
