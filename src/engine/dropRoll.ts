import { ORB_RARITY_FACTOR, DIVINE_DROP_WEIGHT, FRACTURING_DROP_WEIGHT, HINEKORA_DROP_WEIGHT, MIRROR_DROP_WEIGHT, REFLECTING_MIST_DROP_WEIGHT, SCOURING_DROP_WEIGHT, VAAL_DROP_WEIGHT, VOLATILE_VAAL_DROP_WEIGHT } from '../data/currencies';
import { makeItem, makeJewel } from '../state/items';
import type { Enemy } from '../types';
import { allowedCurrency, allowedRarity, jewelsOpen } from './campaign/progress';

export function monsterLootBonus(e: Enemy) {
  const unique = e.isBoss || e.isLeagueBoss || e.rarity === 'boss' || e.rarity === 'unique';
  const rare = !unique && e.rarity === 'rare';
  const mods = rare ? (e.mods?.length ?? 0) : 0;
  return {
    multiplier: unique ? 3.5 : rare ? 2 : e.rarity === 'magic' ? 1.35 : 1,
    iiq: mods * 10,
    iir: mods * 100,
  };
}

/** Probability that a Magic or Rare drop becomes tiered, with diminishing returns on Item Rarity. */
export function computeTieredDropChance(iirPct: number, rarity: 'magic' | 'rare'): number {
  const [base, max] = rarity === 'rare' ? [0.14, 0.78] : [0.06, 0.45];
  return base + (max - base) * (1 - Math.exp(-Math.max(0, iirPct) / 220));
}

/** Item Rarity moves weight from T1 towards T5. */
export function rollLootTier(iirPct: number): number {
  const scale = Math.max(0, iirPct) / 100;
  const weights = [[1, 45], [2, 30 + scale * 4], [3, 16 + scale * 6], [4, 7 + scale * 5], [5, 2 + scale * 3.5]];
  let r = Math.random() * weights.reduce((sum, [, w]) => sum + w, 0);
  for (const [tier, w] of weights) if ((r -= w) <= 0) return tier;
  return 1;
}

/** Tier of a ground drop, or undefined when it stays untiered. Uniques and Normal items never convert. */
export function rollGroundTier(rarity: string, iirPct: number): number | undefined {
  if (rarity !== 'magic' && rarity !== 'rare') return;
  if (Math.random() < computeTieredDropChance(iirPct, rarity)) return rollLootTier(iirPct);
}

type Bonuses = Record<string, number>;
export type DropInput = {
  monster?: ReturnType<typeof monsterLootBonus>;
  /** Applied after every cap. */
  rarityScale?: number;
  rarityBonus: number; level: number; classId: string; dropMult: number;
  opts: { keeper?: boolean; inMirage?: boolean; source?: string; rarity?: string; tierBoost?: number };
  alMods?: Bonuses; pb: Bonuses;
  /** Set while the campaign still holds something back. Locked drops become ones the character can use. */
  hero?: Parameters<typeof allowedCurrency>[0];
  shadows?: { currency:number; currencyEcho:number; rare:number; unique:number; upgrade:number };
};
export type DropResult =
  | { kind: 'currency'; curId: string; amt: number; alert?: [string, string] }
  | { kind: 'item'; item: Record<string, any> };

export function rollCurrency(level: number, rarityBonus = 1, pb: Bonuses = {}, alMods?: Bonuses) {
  let alert: [string, string] | undefined;
  const roll = Math.random() * 240 / (rarityBonus * (1 + (pb.currencyMult || 0) * 0.25));
  let curId = 'gold', amt = Math.round((8 + Math.floor(Math.random()*18) + level*3) * (1 + (pb.goldBoost || 0)));
  const highCurM = alMods?.highCurMult || 1;
  const craftCurM = alMods?.craftCurMult || 1;
  const gemJewelM = alMods?.gemJewelMult || 1;
  const divMult = (1 + (pb.highCurBoost || 0) + (pb.divineWeightBoost || 0)) * highCurM;
  const mirrorCut = MIRROR_DROP_WEIGHT * divMult;
  const hinekoraCut = mirrorCut + HINEKORA_DROP_WEIGHT * divMult;
  const mistCut = hinekoraCut + REFLECTING_MIST_DROP_WEIGHT * divMult;
  const fractCut = mistCut + FRACTURING_DROP_WEIGHT * divMult * (craftCurM > 1 ? 1.35 : 1);
  const volVaalCut = fractCut + VOLATILE_VAAL_DROP_WEIGHT * divMult * (craftCurM > 1 ? 1.35 : 1);
  const divCut = volVaalCut + DIVINE_DROP_WEIGHT * divMult;
  const annulCut = divCut + DIVINE_DROP_WEIGHT * divMult;
  const essenceCut = annulCut + DIVINE_DROP_WEIGHT * divMult;
  const exCut = essenceCut + 28 / ORB_RARITY_FACTOR.exalted * (1 + (pb.highCurBoost || 0)) * Math.max(highCurM > 1 ? 1.25 : 1, craftCurM > 1 ? 1.4 : 1);
  const vaalCut = exCut + VAAL_DROP_WEIGHT * craftCurM;
  const coreCut = vaalCut + 5.185 * (1 + (pb.gemDropBoost || 0) + (pb.coreDropBoost || 0)) * gemJewelM;
  const chaosCut = coreCut + 31 / ORB_RARITY_FACTOR.chaos * (1 + (pb.chaosAlchBoost || 0)) * craftCurM;
  const upgradeWeight = 36; // Each of Alchemy and Regal.
  const commonWeight = 2 * upgradeWeight + SCOURING_DROP_WEIGHT;
  const alchScourCut = chaosCut + commonWeight * (1 + (pb.chaosAlchBoost || 0)) * craftCurM;
  const transCut = alchScourCut + 38.0;
  if (roll < mirrorCut)       { curId = 'mirror'; amt = 1; alert = ['\uE10D\uE100 MIRROR OF KALANDRA DROPPED! \uE100\uE10D', 'text-sky-200']; }
  else if (roll < hinekoraCut){ curId = 'hinekora'; amt = 1; alert = ["\uE10B HINEKORA'S LOCK DROPPED! \uE10B", 'text-fuchsia-300']; }
  else if (roll < mistCut)    { curId = 'reflecting_mist'; amt = 1; alert = ['\uE10D REFLECTING MIST DROPPED! \uE10D', 'text-sky-300']; }
  else if (roll < fractCut)   { curId = 'fracturing'; amt = 1; alert = ['\uE100 FRACTURING ORB DROPPED! \uE100', 'text-amber-300']; }
  else if (roll < volVaalCut) { curId = 'volatile_vaal'; amt = 1; alert = ['\uE106 VOLATILE VAAL ORB DROPPED! \uE106', 'text-red-400']; }
  else if (roll < divCut)     { curId = 'divine'; amt = 1; alert = ['✦ DIVINE ORB DROPPED! ✦', 'text-amber-100']; }
  else if (roll < annulCut)   { curId = 'annulment'; amt = 1; }
  else if (roll < essenceCut) { curId = 'essence'; amt = 1; }
  else if (roll < exCut)      { curId = 'exalted'; amt = 1; }
  else if (roll < vaalCut)    { curId = 'vaal'; amt = 1; }
  else if (roll < coreCut)    { curId = 'energy_core'; amt = 1; }
  else if (roll < chaosCut)   { curId = 'chaos'; amt = 1; }
  else if (roll < alchScourCut) {
    const common = Math.random() * commonWeight;
    curId = common < SCOURING_DROP_WEIGHT ? 'scouring' : common < SCOURING_DROP_WEIGHT + upgradeWeight ? 'alchemy' : 'regal';
    amt = 1;
  } else if (roll < transCut)   { curId = 'transmute'; amt = 1; }

  return { curId, amt, alert };
}

export function rollDrop({ rarityBonus: baseRarity, monster, level, classId, dropMult, opts, alMods, pb, shadows, rarityScale = 1, hero }: DropInput): DropResult {
  const multiplier = monster?.multiplier ?? 1;
  const modRarity = (monster?.iir ?? 0) / 100;
  const rarityBonus = (baseRarity + modRarity) * multiplier * rarityScale;
  const baseCurChance = opts.source === 'afterlight' ? 0.68 : opts.source === 'overrealm' ? (opts.keeper ? 0.76 : 0.74) : 0.88;
  const curChance = Math.min(0.93, Math.max(0.25, baseCurChance * (1 + (pb.currencyMult || 0) * 0.06) * (alMods?.curChanceMult || 1)));
  if (Math.random() < curChance) {
    let { curId, alert, amt: baseAmt } = rollCurrency(level, rarityBonus, pb, alMods);
    if (hero && allowedCurrency(hero, curId) !== curId) {
      curId = allowedCurrency(hero, curId);
      alert = undefined;
    }
    let amt = baseAmt;
    if (dropMult > 1) {
      amt *= dropMult;
    }
    if (shadows) {
      const extra = amt * shadows.currency / 100;
      amt += Math.floor(extra) + Number(Math.random() < extra % 1);
      if (Math.random() * 100 < shadows.currencyEcho) amt *= 2;
    }
    return { kind:"currency", curId, amt, alert };
  } else {
    const uniqMult = 1 + (pb.uniqueChance || 0);
    // Cap ordinary bonuses before applying the monster's rarity and modifiers.
    const gearRarity = (Math.min(2.6, baseRarity * uniqMult) + modRarity * uniqMult) * multiplier * rarityScale;
    const r = Math.random() / gearRarity;
    const uniqCut = 0.014 * (alMods?.uniqueMult || 1);
    const rareCut = Math.min(0.60, Math.max(uniqCut + 0.08, (level < 35 ? 0.11 : 0.24) * (alMods?.rareMult || 1)));
    const uniqueLimit = uniqCut * (1 + (shadows?.unique || 0) / 100);
    const rareLimit = uniqueLimit + (rareCut - uniqCut) * (1 + (shadows?.rare || 0) / 100);
    let rarity = r < uniqueLimit ? 'unique' : r < rareLimit ? 'rare' : r < 0.62 ? 'magic' : 'normal';
    if (shadows && Math.random() * 100 < shadows.upgrade) {
      rarity = rarity === 'normal' ? 'magic' : rarity === 'magic' ? 'rare' : 'unique';
    }
    const allowFrac = rarity === 'rare' && (opts.rarity === 'rare' || opts.rarity === 'boss' || !!opts.source);
    const bonus = opts.rarity === 'magic' ? 1 : ['rare','boss','unique'].includes(opts.rarity) ? 2 : 0;
    // Player, map and zone rarity decide the tier. The monster's own bonus only affects the item's rarity.
    const iirPct = (baseRarity * rarityScale - 1) * 100;
    if (hero) rarity = allowedRarity(hero, rarity);
    if (Math.random() < 0.0375 && (!hero || jewelsOpen(hero))) {
      if (rarity === 'normal') rarity = 'magic';
      return {kind:'item', item:makeJewel(level+bonus,rarity,false,false,undefined,rollGroundTier(rarity,iirPct))};
    }
    const baseItem = makeItem(null, rarity, level+bonus, (opts.tierBoost || 0) + (alMods?.tierBoost || 0) + ((pb.t0WeightMult || 0) * 0.45), { classId, inMirage: opts.inMirage, source: opts.source, rarityBonus, lootTier: rollGroundTier(rarity, iirPct), allowFractured: allowFrac, fracturedBonus: alMods?.fracturedBonus || 0 });
    return { kind:'item', item:baseItem };
  }
}
