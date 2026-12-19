import { DIVINE_DROP_WEIGHT, FRACTURING_DROP_WEIGHT, HINEKORA_DROP_WEIGHT, MIRROR_DROP_WEIGHT, REFLECTING_MIST_DROP_WEIGHT, SCOURING_DROP_WEIGHT, VAAL_DROP_WEIGHT, VOLATILE_VAAL_DROP_WEIGHT } from '../data/currencies';
import { makeItem } from '../state/items';

type Bonuses = Record<string, number>;
export type DropInput = {
  rarityBonus: number; level: number; classId: string; dropMult: number;
  opts: { inMirage?: boolean; source?: string; rarity?: string; tierBoost?: number };
  alMods?: Bonuses; pb: Bonuses;
  shadows?: { currency:number; currencyEcho:number; rare:number; unique:number; upgrade:number };
};
export type DropResult =
  | { kind: 'currency'; curId: string; amt: number; alert?: [string, string] }
  | { kind: 'item'; item: Record<string, any> };

export function rollDrop({ rarityBonus, level, classId, dropMult, opts, alMods, pb, shadows }: DropInput): DropResult {
  let alert: [string, string] | undefined;
  const baseCurChance = opts.source === 'afterlight' ? 0.68 : opts.source === 'overrealm' ? 0.76 : 0.88;
  const curChance = Math.min(0.93, Math.max(0.25, baseCurChance * (1 + (pb.currencyMult || 0) * 0.06) * (alMods?.curChanceMult || 1)));
  if (Math.random() < curChance) {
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
    const cocCut = volVaalCut + 0.06 * (1 + (pb.gemDropBoost || 0) * 0.6 + (pb.cocDropBoost || 0)) * gemJewelM;
    const divCut = cocCut + DIVINE_DROP_WEIGHT * divMult;
    const annulCut = divCut + DIVINE_DROP_WEIGHT * divMult;
    const perfCut = annulCut + 0.025 * (1 + (pb.gemDropBoost || 0) + (pb.perfJewelBoost || 0)) * gemJewelM;
    const greatCut = perfCut + 0.36 * (1 + (pb.gemDropBoost || 0) + (pb.jewelDropBoost || 0)) * gemJewelM;
    const exCut = greatCut + 28.0 * (1 + (pb.highCurBoost || 0)) * Math.max(highCurM > 1 ? 1.25 : 1, craftCurM > 1 ? 1.4 : 1);
    const vaalCut = exCut + VAAL_DROP_WEIGHT * craftCurM;
    const gemCut = vaalCut + 6.8 * (1 + (pb.gemDropBoost || 0)) * gemJewelM;
    const lessCut = gemCut + 4.8 * (1 + (pb.gemDropBoost || 0) + (pb.jewelDropBoost || 0)) * gemJewelM;
    const chaosCut = lessCut + 31.0 * (1 + (pb.chaosAlchBoost || 0)) * craftCurM;
    const alchWeight = 36.0;
    const alchScourCut = chaosCut + (alchWeight + SCOURING_DROP_WEIGHT) * (1 + (pb.chaosAlchBoost || 0)) * craftCurM;
    const transCut = alchScourCut + 38.0;
    if (roll < mirrorCut)       { curId = 'mirror'; amt = 1; alert = ['🪞✨ MIRROR OF KALANDRA DROPPED! ✨🪞', 'text-sky-200']; }
    else if (roll < hinekoraCut){ curId = 'hinekora'; amt = 1; alert = ["🔮 HINEKORA'S LOCK DROPPED! 🔮", 'text-fuchsia-300']; }
    else if (roll < mistCut)    { curId = 'reflecting_mist'; amt = 1; alert = ['🪞 REFLECTING MIST DROPPED! 🪞', 'text-sky-300']; }
    else if (roll < fractCut)   { curId = 'fracturing'; amt = 1; alert = ['✴️ FRACTURING ORB DROPPED! ✴️', 'text-amber-300']; }
    else if (roll < volVaalCut) { curId = 'volatile_vaal'; amt = 1; alert = ['🩸 VOLATILE VAAL ORB DROPPED! 🩸', 'text-red-400']; }
    else if (roll < cocCut)     { curId = 'coc_gem'; amt = 1; alert = ['👑 [T0 GEM] CAST ON CRIT SUPPORT! 👑', 'text-yellow-300']; }
    else if (roll < divCut)     { curId = 'divine'; amt = 1; alert = ['✦ DIVINE ORB DROPPED! ✦', 'text-amber-100']; }
    else if (roll < annulCut)   { curId = 'annulment'; amt = 1; }
    else if (roll < perfCut)    { curId = 'jeweller_perfect'; amt = 1; alert = ["💎 PERFECT JEWELLER'S ORB!", 'text-yellow-200']; }
    else if (roll < greatCut)   { curId = 'jeweller_greater'; amt = 1; }
    else if (roll < exCut)      { curId = 'exalted'; amt = 1; }
    else if (roll < vaalCut)    { curId = 'vaal'; amt = 1; }
    else if (roll < gemCut)     { curId = 'uncut_gem'; amt = 1; }
    else if (roll < lessCut)    { curId = 'jeweller_lesser'; amt = 1; }
    else if (roll < chaosCut)   { curId = 'chaos'; amt = 1; }
    else if (roll < alchScourCut) { curId = Math.random() < (SCOURING_DROP_WEIGHT / (alchWeight + SCOURING_DROP_WEIGHT)) ? 'scouring' : 'alchemy'; amt = 1; }
    else if (roll < transCut)   { curId = 'transmute'; amt = 1; }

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
    const r = Math.random() / Math.min(2.6, rarityBonus * uniqMult);
    const uniqCut = 0.014 * (alMods?.uniqueMult || 1);
    const rareCut = Math.min(0.60, Math.max(uniqCut + 0.08, 0.24 * (alMods?.rareMult || 1)));
    const uniqueLimit = uniqCut * (1 + (shadows?.unique || 0) / 100);
    const rareLimit = uniqueLimit + (rareCut - uniqCut) * (1 + (shadows?.rare || 0) / 100);
    let rarity = r < uniqueLimit ? 'unique' : r < rareLimit ? 'rare' : r < 0.62 ? 'magic' : 'normal';
    if (shadows && Math.random() * 100 < shadows.upgrade) {
      rarity = rarity === 'normal' ? 'magic' : rarity === 'magic' ? 'rare' : 'unique';
    }
    const allowFrac = rarity === 'rare' && (opts.rarity === 'rare' || opts.rarity === 'boss' || !!opts.source);
    const baseItem = makeItem(null, rarity, level, (opts.tierBoost || 0) + (alMods?.tierBoost || 0) + ((pb.t0WeightMult || 0) * 0.45), { classId, inMirage: opts.inMirage, source: opts.source, rarityBonus, allowFractured: allowFrac, fracturedBonus: alMods?.fracturedBonus || 0 });
    return { kind:'item', item:baseItem };
  }
}
