// A typical gold pile is 16.5 + 3 per monster level. Keep a refresh
// close to five piles, with a 100 gold minimum for new characters.
export function vendorTerms(level: number) {
  const stage = level >= 75 ? 2 : level >= 35 ? 1 : 0;
  return {
    refresh: Math.max(100, 85 + 15 * level),
    magic: 120 + 18 * (level - 1),
    rareSlots: 1 + stage,
    rareChaos: 2 + stage,
    uniqueChance: [0.05, 0.12, 0.20][stage],
    minUniqueTier: 3 - stage,
  };
}

export const uniqueExaltedPrice = { 3: 5, 2: 12, 1: 30 };

export const vaultPrices = {
  rare: { cur: 'chaos', amt: 1 },
  unique: { cur: 'exalted', amt: 8 },
  divine: { cur: 'divine', amt: 1 },
};
