import { CURRENCIES, DIVINE_DROP_WEIGHT, FRACTURING_DROP_WEIGHT, HINEKORA_DROP_WEIGHT, MIRROR_DROP_WEIGHT, SCOURING_DROP_WEIGHT, VAAL_DROP_WEIGHT, shouldPlayCurrencySound } from '../data/currencies';

import { UNIQUE_TIERS } from '../data/uniques';

import { getLeagueBonuses } from './leagues/shared';

import { getPetBonuses } from './pactspirits';

import { spawnFloater } from './update';

import { audio } from '../render/audio';

import { makeItem } from '../state/items';

import { nextItemUid, runtime, state } from '../state/store';

import { recordDropFeed, showLootBanner, triggerDivineAlert } from '../ui/hud';



export const LOOT_FILTER_ORDER = ['all', 'magic+', 'rare+', 'strict', 'very_strict', 'uber_strict', 't0_currency'];

export const LOOT_FILTERS = {
  all:         { id:'all',         label:'ALL',      cls:'text-emerald-300', desc:'Show all gear & currencies' },
  'magic+':    { id:'magic+',    label:'MAGIC+',   cls:'text-sky-300',     desc:'Hide Normal gear' },
  'rare+':     { id:'rare+',     label:'RARE+',    cls:'text-amber-300',   desc:'Hide Normal & Magic (except T4+ Magic)' },
  strict:      { id:'strict',      label:'STRICT',   cls:'text-orange-300',  desc:'Show T2+ Rares, Uniques, Chaos+ & League currencies (hides T1 Rares, Transmute/Alch)' },
  very_strict: { id:'very_strict', label:'V.STRICT', cls:'text-rose-300',    desc:'Show T3+ Rares, Uniques, Exalted+/Gems/Greater+ Jewellers/League (hides Chaos/Lesser/Gold)' },
  uber_strict: { id:'uber_strict', label:'UBER',     cls:'text-fuchsia-300', desc:'Endgame Uber Strict: T4+ Rares, T0-T2 Uniques, Exalt/Divine/Greater+ Jewellers/Gems/CoC/League only' },
  t0_currency: { id:'t0_currency', label:'T0+CUR',   cls:'text-yellow-300',  desc:'T0 Chase Only: Only T0 Uniques & all Currency (hides all other gear & non-T0 uniques)' }
};

export const VERY_STRICT_HIDE_CUR = new Set(['gold', 'transmute', 'alchemy', 'scouring', 'chaos', 'jeweller_lesser']);

export const UBER_STRICT_SHOW_CUR = new Set(['exalted', 'divine', 'vaal', 'fracturing', 'hinekora', 'mirror', 'uncut_gem', 'jeweller_greater', 'jeweller_perfect', 'coc_gem', 'breach_splinter', 'abyss_eye', 'abyss_bone', 'ancient_bone', 'abyss_omen', 'legion_splinter', 'expedition_artifact', 'expedition_coin']);

export function passesLootFilter(entry, filterId = (typeof state !== 'undefined' && state ? state.lootFilter : 'all')) {
  if (!entry) return false;
  const f = LOOT_FILTER_ORDER.includes(filterId) ? filterId : 'all';
  if (f === 'all') return true;
  if (entry.kind === 'currency') {
    if (f === 'magic+' || f === 'rare+' || f === 't0_currency') return true;
    if (f === 'strict') return entry.curId !== 'transmute' && entry.curId !== 'alchemy';
    if (f === 'very_strict') return !VERY_STRICT_HIDE_CUR.has(entry.curId);
    if (f === 'uber_strict') return UBER_STRICT_SHOW_CUR.has(entry.curId);
    return true;
  }
  if (entry.kind === 'item' && entry.item) {
    const it = entry.item, lt = it.lootTier || 1;
    if (it.rarity === 'unique') {
      if (f === 't0_currency') return (it.utier ?? 3) === 0;
      return f === 'uber_strict' ? (it.utier ?? 3) <= 2 : true;
    }
    if (f === 't0_currency') return false;
    if (f === 'magic+') return it.rarity !== 'normal';
    if (f === 'rare+') return it.rarity === 'rare' || (it.rarity === 'magic' && lt >= 4);
    if (f === 'strict') return it.rarity === 'rare' && lt >= 2;
    if (f === 'very_strict') return it.rarity === 'rare' && lt >= 3;
    if (f === 'uber_strict') return it.rarity === 'rare' && lt >= 4;
    return true;
  }
  return true;
}

export function cloneDroppedItem(it) {
  if (!it || typeof it !== 'object') return it;
  const cloneVal = (v) => Array.isArray(v)
    ? v.map(cloneVal)
    : (v && typeof v === 'object'
      ? Object.entries(v).reduce((acc, [k, val]) => { acc[k] = cloneVal(val); return acc; }, {})
      : v);
  const copy = cloneVal(it);
  copy.uid = nextItemUid('i');
  copy.locked = false;
  return copy;
}

export function dropLootAt(x, y, rarityBonus=1, opts: Record<string, any> = {}) {
  const ang = Math.random()*Math.PI*2, dist = 16 + Math.random()*44;
  const tx = x + Math.cos(ang)*dist, ty = y + Math.sin(ang)*dist;
  const scopedPets = opts.petIds || runtime.mapBlessedPets || [];
  const lb = typeof getLeagueBonuses === 'function' ? getLeagueBonuses(scopedPets) : {};
  const pb = typeof getPetBonuses === 'function' ? getPetBonuses({ petIds: scopedPets }) : {};
  const dropMult = Math.max(1, Math.round(opts.dropMult || 1));

  // League-specific splinter/eye drops (always boosted by League Pet base stats + 2x/3x encounter proc!)
  if (opts.source === 'breach' && !opts.noSplinter && Math.random() < (0.095 * (1 + (lb.breachSplinter || 0)))) {
    const amt = dropMult;
    audio.playDrop(CURRENCIES.breach_splinter.tier);
    if (amt > 1) spawnFloater(x, y - 22, `✨ ${amt}× 🟣`, amt >= 3 ? '#f472b6' : '#fde047', amt >= 3);
    runtime.groundLoot.push({ kind:'currency', curId:'breach_splinter', amt, x, y, tx, ty, t:0 });
    recordDropFeed({ kind:'currency', curId:'breach_splinter', amt });
    return;
  }
  if (opts.source === 'abyss' && Math.random() < (0.07 * (1 + (lb.abyssEyeBonus || 0)))) {
    const amt = dropMult;
    audio.playDrop(CURRENCIES.abyss_eye.tier);
    if (amt > 1) spawnFloater(x, y - 22, `✨ ${amt}× 🟢`, amt >= 3 ? '#f472b6' : '#fde047', amt >= 3);
    runtime.groundLoot.push({ kind:'currency', curId:'abyss_eye', amt, x, y, tx, ty, t:0 });
    recordDropFeed({ kind:'currency', curId:'abyss_eye', amt });
    return;
  }
  if (opts.source === 'legion' && !opts.noSplinter && Math.random() < (0.09 * (1 + (lb.legionSplinter || 0)))) {
    const amt = dropMult;
    audio.playDrop(CURRENCIES.legion_splinter.tier);
    if (amt > 1) spawnFloater(x, y - 22, `✨ ${amt}× ⚔️`, amt >= 3 ? '#f472b6' : '#fde047', amt >= 3);
    runtime.groundLoot.push({ kind:'currency', curId:'legion_splinter', amt, x, y, tx, ty, t:0 });
    recordDropFeed({ kind:'currency', curId:'legion_splinter', amt });
    return;
  }
  if (opts.source === 'expedition' && Math.random() < (0.14 * (1 + (lb.expeditionArtifacts || 0)))) {
    const coinCh = 0.08 * (1 + (lb.expeditionCoinage || 0));
    const cid = Math.random() < coinCh ? 'expedition_coin' : 'expedition_artifact';
    const amt = (cid === 'expedition_coin' ? 1 : (1 + Math.floor(Math.random() * 2))) * dropMult;
    audio.playDrop(CURRENCIES[cid].tier);
    if (dropMult > 1) spawnFloater(x, y - 22, `✨ ${dropMult}× ${CURRENCIES[cid].icon}`, dropMult >= 3 ? '#f472b6' : '#fde047', dropMult >= 3);
    runtime.groundLoot.push({ kind:'currency', curId:cid, amt, x, y, tx, ty, t:0 });
    recordDropFeed({ kind:'currency', curId:cid, amt });
    return;
  }

  // Breach Rares bonus Gem/Jeweller roll
  if (opts.source === 'breach' && opts.rarity === 'rare' && Math.random() < (0.025 * (1 + (lb.breachGemBonus || 0)))) {
    const cid = Math.random() < 0.60 ? 'uncut_gem' : 'jeweller_lesser';
    const amt = dropMult;
    audio.playDrop(CURRENCIES[cid].tier);
    if (amt > 1) spawnFloater(x, y - 22, `✨ ${amt}× ${CURRENCIES[cid].icon}`, amt >= 3 ? '#f472b6' : '#fde047', amt >= 3);
    runtime.groundLoot.push({ kind:'currency', curId:cid, amt, x, y, tx, ty, t:0 });
    recordDropFeed({ kind:'currency', curId:cid, amt });
    return;
  }

  const curChance = Math.min(0.93, 0.88 * (1 + (pb.currencyMult || 0) * 0.06));
  if (Math.random() < curChance) {
    const roll = Math.random() * 240 / (rarityBonus * (1 + (pb.currencyMult || 0) * 0.25));
    let curId = 'gold', amt = Math.round((8 + Math.floor(Math.random()*18) + runtime.monsterLevel*3) * (1 + (pb.goldBoost || 0)));
    const divMult = 1 + (pb.highCurBoost || 0) + (pb.divineWeightBoost || 0);
    const mirrorCut = MIRROR_DROP_WEIGHT * divMult;
    const hinekoraCut = mirrorCut + HINEKORA_DROP_WEIGHT * divMult;
    const fractCut = hinekoraCut + FRACTURING_DROP_WEIGHT * divMult;
    const cocCut = fractCut + 0.06 * (1 + (pb.gemDropBoost || 0) * 0.6 + (pb.cocDropBoost || 0));
    const divCut = cocCut + DIVINE_DROP_WEIGHT * divMult;
    const perfCut = divCut + 0.025 * (1 + (pb.gemDropBoost || 0) + (pb.perfJewelBoost || 0));
    const greatCut = perfCut + 0.36 * (1 + (pb.gemDropBoost || 0) + (pb.jewelDropBoost || 0));
    const exCut = greatCut + 28.0 * (1 + (pb.highCurBoost || 0));
    const vaalCut = exCut + VAAL_DROP_WEIGHT;
    const gemCut = vaalCut + 6.8 * (1 + (pb.gemDropBoost || 0));
    const lessCut = gemCut + 4.8 * (1 + (pb.gemDropBoost || 0) + (pb.jewelDropBoost || 0));
    const chaosCut = lessCut + 31.0 * (1 + (pb.chaosAlchBoost || 0));
    const alchWeight = 36.0;
    const alchScourCut = chaosCut + (alchWeight + SCOURING_DROP_WEIGHT) * (1 + (pb.chaosAlchBoost || 0));
    const transCut = alchScourCut + 38.0;
    if (roll < mirrorCut)       { curId = 'mirror'; amt = 1; triggerDivineAlert('🪞✨ MIRROR OF KALANDRA DROPPED! ✨🪞', 'text-sky-200'); }
    else if (roll < hinekoraCut){ curId = 'hinekora'; amt = 1; triggerDivineAlert("🔮 HINEKORA'S LOCK DROPPED! 🔮", 'text-fuchsia-300'); }
    else if (roll < fractCut)   { curId = 'fracturing'; amt = 1; triggerDivineAlert('✴️ FRACTURING ORB DROPPED! ✴️', 'text-amber-300'); }
    else if (roll < cocCut)     { curId = 'coc_gem'; amt = 1; triggerDivineAlert('👑 [T0 GEM] CAST ON CRIT SUPPORT! 👑', 'text-yellow-300'); }
    else if (roll < divCut)     { curId = 'divine'; amt = 1; triggerDivineAlert('✦ DIVINE ORB DROPPED! ✦', 'text-amber-100'); }
    else if (roll < perfCut)    { curId = 'jeweller_perfect'; amt = 1; triggerDivineAlert("💎 PERFECT JEWELLER'S ORB!", 'text-yellow-200'); }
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
      spawnFloater(x, y - 24, `✨ ${dropMult}× ${CURRENCIES[curId].icon}`, dropMult >= 3 ? '#f472b6' : '#fde047', dropMult >= 3);
    }
    if (curId === 'coc_gem') audio.playDrop(5, 0);
    else if (curId === 'divine' || curId === 'mirror' || curId === 'hinekora' || curId === 'fracturing') audio.playDivineDrop();
    else if (shouldPlayCurrencySound(curId)) audio.playDrop(CURRENCIES[curId].tier, null);

    runtime.groundLoot.push({ kind:'currency', curId, amt, x, y, tx, ty, t:0 });
    recordDropFeed({ kind:'currency', curId, amt });
  } else {
    const uniqMult = 1 + (pb.uniqueChance || 0);
    const r = Math.random() / Math.min(2.6, rarityBonus * uniqMult);
    const rarity = r < 0.014 ? 'unique' : r < 0.24 ? 'rare' : r < 0.62 ? 'magic' : 'normal';
    const allowFrac = rarity === 'rare' && (opts.rarity === 'rare' || opts.rarity === 'boss' || !!opts.source);
    const baseItem = makeItem(null, rarity, runtime.monsterLevel, (opts.tierBoost || 0) + ((pb.t0WeightMult || 0) * 0.45), { rarityBonus, allowFractured: allowFrac });
    if (rarity === 'unique') {
      const ut = UNIQUE_TIERS[baseItem.utier ?? 3];
      audio.playDrop(ut.id <= 1 ? 5 : 3, baseItem.utier);
      if (baseItem.utier === 0) triggerDivineAlert(`👑 [T0 CHASE UNIQUE] ${baseItem.name}!`, 'text-yellow-300');
      else showLootBanner(`✨ [${ut.label}] ${baseItem.name}!`, baseItem.utier===1 ? 'text-orange-300' : 'text-amber-300');
    } else if (rarity === 'rare' && (baseItem.lootTier || 1) >= 5) {
      audio.playT1Drop();
    }
    for (let d = 0; d < dropMult; d++) {
      const item = d === 0 ? baseItem : cloneDroppedItem(baseItem);
      const spreadX = d === 0 ? tx : tx + Math.cos(ang + d * 2.1) * (14 * d);
      const spreadY = d === 0 ? ty : ty + Math.sin(ang + d * 2.1) * (14 * d);
      runtime.groundLoot.push({ kind:'item', item, x, y, tx: spreadX, ty: spreadY, t:0 });
      recordDropFeed({ kind:'item', item });
    }
    if (dropMult > 1) {
      spawnFloater(x, y - 24, `✨ ${dropMult}× LOOT!`, dropMult >= 3 ? '#f472b6' : '#fde047', dropMult >= 3);
    }
  }
}
