import type { Item } from '../types';

/** Ground-only drop tiers. T5 is the rarest and strongest, and an absent lootTier means untiered. */
export const LOOT_TIERS: Record<number, { color:string; rollFloor:number; luckyRolls:number; minILvl:number }> = {
  1: { color:'#94a3b8', rollFloor:0.14, luckyRolls:1, minILvl:1 },
  2: { color:'#38bdf8', rollFloor:0.28, luckyRolls:2, minILvl:20 },
  3: { color:'#a855f7', rollFloor:0.50, luckyRolls:2, minILvl:40 },
  4: { color:'#f59e0b', rollFloor:0.70, luckyRolls:3, minILvl:60 },
  5: { color:'#f43f5e', rollFloor:0.86, luckyRolls:4, minILvl:78 }
};

export const UNTIERED = 0;
export function dropTier(item?: Partial<Item> | Record<string, any> | null): number {
  return (item?.rarity === 'magic' || item?.rarity === 'rare') && item.lootTier || UNTIERED;
}

/** Lowers a drop tier until the item level can roll the affix tier it promises. */
export function capLootTier(lootTier: number | undefined, ilvl: number) {
  while (lootTier > 1 && LOOT_TIERS[lootTier].minILvl > ilvl) lootTier--;
  return lootTier;
}

/**
 * Weakest affix tier (1 is best) allowed for the modifier at this position. The first two are the strongest,
 * and each following pair may be one tier weaker. T5 therefore rolls T1 T1, T2 T2, T3 T3 or better.
 * T1 drops only promise a single modifier of T4 or better.
 */
export function affixTierLimit(lootTier: number | undefined, index: number): number {
  if (!lootTier) return Infinity;
  const limit = lootTier === 1 ? 4 + index : 6 - lootTier + Math.floor(index / 2);
  return limit < 5 ? limit : Infinity;
}
