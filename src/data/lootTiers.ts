import type { Item } from '../types';

/** Ground-only drop tiers. T1 is the rarest and strongest, and an absent lootTier means untiered. */
export const LOOT_TIERS: Record<number, { color:string; rollFloor:number; luckyRolls:number }> = {
  1: { color:'#f43f5e', rollFloor:0.86, luckyRolls:4 },
  2: { color:'#f59e0b', rollFloor:0.70, luckyRolls:3 },
  3: { color:'#a855f7', rollFloor:0.50, luckyRolls:2 },
  4: { color:'#38bdf8', rollFloor:0.28, luckyRolls:2 },
  5: { color:'#94a3b8', rollFloor:0.14, luckyRolls:1 }
};

/** Weakest affix tier each drop tier may roll. */
export const LOOT_TIER_MAX_AFFIX_TIER: Record<number, number> = { 1:1, 2:2, 3:3, 4:4, 5:5 };

/** Sorts after every real tier, so `dropTier(item) <= 2` reads as "T2 or better". */
export const UNTIERED = 6;
export function dropTier(item?: Partial<Item> | Record<string, any> | null): number {
  return (item?.rarity === 'magic' || item?.rarity === 'rare') && item.lootTier || UNTIERED;
}

/** Keeps the tiers a drop may roll from those its item level already allows. */
export function cullAffixTiers<T extends { tier:number }>(legal: T[], lootTier?: number): T[] {
  const worst = LOOT_TIER_MAX_AFFIX_TIER[lootTier];
  if (!worst || !legal.length) return legal;
  const kept = legal.filter(t => t.tier <= worst);
  // Fall back to the best legal tier, so the item level always wins and no affix goes missing.
  return kept.length ? kept : [legal.reduce((best, t) => t.tier < best.tier ? t : best)];
}
