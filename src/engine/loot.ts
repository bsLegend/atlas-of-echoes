import { CURRENCIES, DIVINE_DROP_WEIGHT, FRACTURING_DROP_WEIGHT, HINEKORA_DROP_WEIGHT, MIRROR_DROP_WEIGHT, REFLECTING_MIST_DROP_WEIGHT, SCOURING_DROP_WEIGHT, VAAL_DROP_WEIGHT, VOLATILE_VAAL_DROP_WEIGHT } from '../data/currencies';

import { TILE_SIZE } from '../data/constants';
import { STRONGBOX_TYPES } from '../data/mapEvents';

import { UNIQUE_TIERS } from '../data/uniques';

import { getLeagueBonuses } from './leagues/shared';

import { getPetBonuses } from './pactspirits';

import { spawnFloater } from './update';

import { audio } from '../render/audio';

import type { RogueExileMeta } from '../types';
import { makeItem, rollVaalImplicit } from '../state/items';

import { nextItemUid, runtime, state } from '../state/store';

import { recordCurrencyDrop } from '../state/tracker';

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

export const UBER_STRICT_SHOW_CUR = new Set(['simulacrum_splinter', 'delirium_orb_currency', 'delirium_orb_unique', 'delirium_orb_gem', 'delirium_orb_map', 'delirium_orb_gear', 'exile_map', 'exalted', 'divine', 'annulment', 'vaal', 'fracturing', 'reflecting_mist', 'volatile_vaal', 'hinekora', 'mirror', 'uncut_gem', 'jeweller_greater', 'jeweller_perfect', 'coc_gem', 'breach_splinter', 'abyss_eye', 'abyss_bone', 'ancient_bone', 'abyss_omen', 'legion_splinter', 'expedition_artifact', 'expedition_coin', 'tower_coin', 'tower_token', 'vault_keycard', 'base_mod', 'exp_mod_warlock', 'exp_mod_vanguard', 'exp_mod_sniper', 'exp_mod_tank']);

export function passesLootFilter(entry, filterId = (typeof state !== 'undefined' && state ? state.lootFilter : 'all')) {
  if (!entry) return false;
  if (entry.kind === 'medium') return true;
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
      if (state?.highlightedUniqueFx?.includes(it.fx)) return true;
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

const CURRENCY_MERGE_RADIUS = TILE_SIZE * 1.25;

// All sources append drops at t=0. Merge before scatter moves them apart,
// keeping the first stack's animation, pickup delay and position.
export function stackNewCurrency(loot: typeof runtime.groundLoot) {
  let kept = loot.length;
  while (kept > 0 && loot[kept - 1].t === 0) kept--;
  for (let i = kept; i < loot.length; i++) {
    const drop = loot[i];
    if (drop.kind === 'currency') {
      let merged = false;
      for (let j = kept - 1; j >= 0; j--) {
        const stack = loot[j];
        if (stack.kind !== 'currency' || stack.curId !== drop.curId) continue;
        const dx = stack.x - drop.x, dy = stack.y - drop.y;
        if (dx * dx + dy * dy > CURRENCY_MERGE_RADIUS ** 2) continue;
        stack.amt += drop.amt;
        merged = true;
        break;
      }
      if (merged) continue;
    }
    loot[kept++] = drop;
  }
  loot.length = kept;
}

// After capture, close the gap within half a second even across dashes.
export function pullCurrency(drop, player, dt: number, magnetOn: boolean): boolean {
  if (!magnetOn) drop.pullTime = 0;
  if (drop.age < (magnetOn ? 0.55 : 0.28)) return false;
  const dx = player.x - drop.x, dy = player.y - drop.y;
  const dist = Math.hypot(dx, dy);
  const elapsed = drop.pullTime || 0;
  if (!elapsed && dist >= (magnetOn ? 340 : 54)) return false;
  let step = dt * (magnetOn ? Math.max(240, dist * 8.5) : Math.max(170, dist * 10));
  if (magnetOn) {
    drop.pullTime = elapsed + dt;
    if (drop.pullTime >= 0.5) return true;
    step = Math.max(step, dist * dt / (0.5 - elapsed));
  }
  if (dist - step < (magnetOn ? 30 : 28)) return true;
  drop.x += dx * step / dist;
  drop.y += dy * step / dist;
  return false;
}

export function playItemDropSound(item: Record<string, any>) {
  if (item.rarity === 'unique') {
    const ut = UNIQUE_TIERS[item.utier ?? 3];
    audio.playDrop(ut.id <= 1 ? 5 : 3, item.utier);
  } else if (item.rarity === 'rare' && (item.lootTier || 1) >= 5) {
    audio.playT1Drop();
  }
}

export function dropLootAt(x, y, rarityBonus=1, opts: Record<string, any> = {}) {
  const ang = Math.random()*Math.PI*2, dist = 16 + Math.random()*44;
  const tx = x + Math.cos(ang)*dist, ty = y + Math.sin(ang)*dist;
  const scopedPets = opts.petIds || runtime.mapBlessedPets || [];
  const lb = typeof getLeagueBonuses === 'function' ? getLeagueBonuses(scopedPets) : {};
  const pb = typeof getPetBonuses === 'function' ? getPetBonuses({ petIds: scopedPets }) : {};
  const dropMult = Math.max(1, Math.round(opts.dropMult || 1));
  const alMods = opts.afterlightMods || null;

  // League-specific splinter/eye drops (always boosted by League Pet base stats + 2x/3x encounter proc!)
  if (opts.source === 'breach' && !opts.noSplinter && Math.random() < (0.095 * (1 + (lb.breachSplinter || 0)))) {
    const amt = dropMult;
    audio.playDrop(CURRENCIES.breach_splinter.tier);
    if (amt > 1) spawnFloater(x, y - 22, `✨ ${amt}× 🟣`, amt >= 3 ? '#f472b6' : '#fde047', amt >= 3);
    runtime.groundLoot.push({ kind:'currency', curId:'breach_splinter', amt, x, y, tx, ty, t:0 });
    recordCurrencyDrop('breach_splinter', amt);
    recordDropFeed({ kind:'currency', curId:'breach_splinter', amt });
    return;
  }
  if (opts.source === 'abyss' && Math.random() < (0.07 * (1 + (lb.abyssEyeBonus || 0)))) {
    const amt = dropMult;
    audio.playDrop(CURRENCIES.abyss_eye.tier);
    if (amt > 1) spawnFloater(x, y - 22, `✨ ${amt}× 🟢`, amt >= 3 ? '#f472b6' : '#fde047', amt >= 3);
    runtime.groundLoot.push({ kind:'currency', curId:'abyss_eye', amt, x, y, tx, ty, t:0 });
    recordCurrencyDrop('abyss_eye', amt);
    recordDropFeed({ kind:'currency', curId:'abyss_eye', amt });
    return;
  }
  if (opts.source === 'legion' && !opts.noSplinter && Math.random() < (0.09 * (1 + (lb.legionSplinter || 0)))) {
    const amt = dropMult;
    audio.playDrop(CURRENCIES.legion_splinter.tier);
    if (amt > 1) spawnFloater(x, y - 22, `✨ ${amt}× ⚔️`, amt >= 3 ? '#f472b6' : '#fde047', amt >= 3);
    runtime.groundLoot.push({ kind:'currency', curId:'legion_splinter', amt, x, y, tx, ty, t:0 });
    recordCurrencyDrop('legion_splinter', amt);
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
    recordCurrencyDrop(cid, amt);
    recordDropFeed({ kind:'currency', curId:cid, amt });
    return;
  }
  if (opts.source === 'outlaw' && Math.random() < 0.16) {
    const cid = Math.random() < 0.65 ? 'tower_coin' : (Math.random() < 0.72 ? 'tower_token' : 'base_mod');
    const coinScale = cid === 'tower_coin' ? (1 + (lb.outlawCoinBonus || 0)) : (cid === 'tower_token' ? (1 + (lb.outlawTokenBonus || 0)) : 1);
    const amt = Math.max(1, Math.round(coinScale)) * dropMult;
    audio.playDrop(CURRENCIES[cid].tier);
    if (dropMult > 1) spawnFloater(x, y - 22, `✨ ${dropMult}× ${CURRENCIES[cid].icon}`, dropMult >= 3 ? '#f472b6' : '#fde047', dropMult >= 3);
    runtime.groundLoot.push({ kind:'currency', curId:cid, amt, x, y, tx, ty, t:0 });
    recordCurrencyDrop(cid, amt);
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
    recordCurrencyDrop(cid, amt);
    recordDropFeed({ kind:'currency', curId:cid, amt });
    return;
  }
  if (opts.source === 'outlaw' && Math.random() < 0.16) {
    const cid = Math.random() < 0.65 ? 'tower_coin' : (Math.random() < 0.72 ? 'tower_token' : 'base_mod');
    const coinScale = cid === 'tower_coin' ? (1 + (lb.outlawCoinBonus || 0)) : (cid === 'tower_token' ? (1 + (lb.outlawTokenBonus || 0)) : 1);
    const amt = Math.max(1, Math.round(coinScale)) * dropMult;
    audio.playDrop(CURRENCIES[cid].tier);
    if (dropMult > 1) spawnFloater(x, y - 22, `✨ ${dropMult}× ${CURRENCIES[cid].icon}`, dropMult >= 3 ? '#f472b6' : '#fde047', dropMult >= 3);
    runtime.groundLoot.push({ kind:'currency', curId:cid, amt, x, y, tx, ty, t:0 });
    recordCurrencyDrop(cid, amt);
    recordDropFeed({ kind:'currency', curId:cid, amt });
    return;
  }

  const shadows = opts.source === 'overrealm' ? runtime.overrealm : null;
  const baseCurChance = opts.source === 'afterlight' ? 0.68 : opts.source === 'overrealm' ? 0.76 : 0.88;
  const curChance = Math.min(0.93, Math.max(0.25, baseCurChance * (1 + (pb.currencyMult || 0) * 0.06) * (alMods?.curChanceMult || 1)));
  if (Math.random() < curChance) {
    const roll = Math.random() * 240 / (rarityBonus * (1 + (pb.currencyMult || 0) * 0.25));
    let curId = 'gold', amt = Math.round((8 + Math.floor(Math.random()*18) + runtime.monsterLevel*3) * (1 + (pb.goldBoost || 0)));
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
    if (roll < mirrorCut)       { curId = 'mirror'; amt = 1; triggerDivineAlert('🪞✨ MIRROR OF KALANDRA DROPPED! ✨🪞', 'text-sky-200'); }
    else if (roll < hinekoraCut){ curId = 'hinekora'; amt = 1; triggerDivineAlert("🔮 HINEKORA'S LOCK DROPPED! 🔮", 'text-fuchsia-300'); }
    else if (roll < mistCut)    { curId = 'reflecting_mist'; amt = 1; triggerDivineAlert('🪞 REFLECTING MIST DROPPED! 🪞', 'text-sky-300'); }
    else if (roll < fractCut)   { curId = 'fracturing'; amt = 1; triggerDivineAlert('✴️ FRACTURING ORB DROPPED! ✴️', 'text-amber-300'); }
    else if (roll < volVaalCut) { curId = 'volatile_vaal'; amt = 1; triggerDivineAlert('🩸 VOLATILE VAAL ORB DROPPED! 🩸', 'text-red-400'); }
    else if (roll < cocCut)     { curId = 'coc_gem'; amt = 1; triggerDivineAlert('👑 [T0 GEM] CAST ON CRIT SUPPORT! 👑', 'text-yellow-300'); }
    else if (roll < divCut)     { curId = 'divine'; amt = 1; triggerDivineAlert('✦ DIVINE ORB DROPPED! ✦', 'text-amber-100'); }
    else if (roll < annulCut)   { curId = 'annulment'; amt = 1; }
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
    if (shadows) {
      const extra = amt * shadows.currency / 100;
      amt += Math.floor(extra) + Number(Math.random() < extra % 1);
      if (Math.random() * 100 < shadows.currencyEcho) amt *= 2;
    }
    audio.playCurrencyDrop(curId);

    runtime.groundLoot.push({ kind:'currency', curId, amt, x, y, tx, ty, t:0 });
    recordCurrencyDrop(curId, amt);
    recordDropFeed({ kind:'currency', curId, amt });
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
    const baseItem = makeItem(null, rarity, runtime.monsterLevel, (opts.tierBoost || 0) + (alMods?.tierBoost || 0) + ((pb.t0WeightMult || 0) * 0.45), { source: opts.source, rarityBonus, allowFractured: allowFrac, fracturedBonus: alMods?.fracturedBonus || 0 });
    playItemDropSound(baseItem);
    if (rarity === 'unique') {
      const ut = UNIQUE_TIERS[baseItem.utier ?? 3];
      if (baseItem.utier === 0) triggerDivineAlert(`👑 [T0 CHASE UNIQUE] ${baseItem.name}!`, 'text-yellow-300');
      else showLootBanner(`✨ [${ut.label}] ${baseItem.name}!`, baseItem.utier===1 ? 'text-orange-300' : 'text-amber-300');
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

const exileSlots = ['weapon','offhand','helm','chest','gloves','boots','belt','amulet','ring'];
const exileOrbs = ['alchemy','chaos','scouring','vaal','exalted'];

export function dropExileLoot(x:number, y:number, meta:RogueExileMeta, iiq = 1, iir = 1) {
  const quantity = iiq + meta.giantStage * 0.5 + (meta.isPossessed ? 0.5 : 0);
  const rarityBonus = iir + 1.5 + (meta.isPossessed ? 0.5 : 0);
  const conversion = meta.rewardConversion;
  const orb = () => exileOrbs[Math.floor(Math.random()*exileOrbs.length)];
  const currency = (id:string, amount = 1) => pushStrongboxCurrency(id,amount,x,y,false);
  const level = runtime.monsterLevel;
  for (const slot of exileSlots) {
    const copies = Math.max(1, Math.floor(quantity) + Number(Math.random() < quantity % 1));
    for (let i=0; i<copies; i++) {
      if (conversion === 'all_currency') {
        currency(orb());
        continue;
      }
      const jewellery = conversion === 'all_jewellery';
      const quality = conversion === 'high_quality';
      const target = jewellery ? (Math.random() < 0.5 ? 'amulet' : 'ring') : slot;
      const roll = Math.random();
      const rarity = !quality && roll < Math.min(0.18, 0.015 * rarityBonus) ? 'unique'
        : jewellery || quality || roll < 0.22 * rarityBonus ? 'rare' : 'magic';
      const item = makeItem(target,rarity,level,0,{ rarityBonus, lootTier:quality ? 5 : undefined });
      if (conversion === 'all_corrupted') {
        item.corrupted = true;
        item.implicits.push(rollVaalImplicit(item.slot));
      }
      pushStrongboxItem(item,x,y,false);
    }
  }
  if (!meta.hasAdditionalRewards) return;
  switch (Math.floor(Math.random()*4)) {
    case 0: currency(orb(), 3 + Math.floor(Math.random()*4)); break;
    case 1: pushStrongboxItem(makeItem(null,'unique',level),x,y,false); break;
    case 2: currency('exile_map'); break;
    case 3: currency(Math.random() < 0.6 ? 'exalted' : Math.random() < 0.5 ? 'divine' : 'annulment',2); break;
  }
}

function pushStrongboxItem(item: Record<string, any>, bx: number, by: number, isMirrored: boolean) {
  if (!item) return;
  const copies = isMirrored ? 2 : 1;
  for (let c = 0; c < copies; c++) {
    const out = c === 0 ? item : cloneDroppedItem(item);
    if (c === 1) out.mirrored = true;
    const ang = Math.random() * Math.PI * 2;
    const dist = 24 + Math.random() * 68;
    runtime.groundLoot.push({ kind: 'item', item: out, x: bx, y: by, tx: bx + Math.cos(ang) * dist, ty: by + Math.sin(ang) * dist, t: 0 });
    recordDropFeed({ kind: 'item', item: out });
  }
  if (item.rarity === 'unique') {
    const ut = UNIQUE_TIERS[item.utier ?? 3];
    audio.playDrop(ut.id <= 1 ? 5 : 3, item.utier);
    if (item.utier === 0) triggerDivineAlert(`👑 [T0 CHASE UNIQUE] ${item.name}!`, 'text-yellow-300');
    else showLootBanner(`✨ [${ut.label}] ${item.name}!`, item.utier === 1 ? 'text-orange-300' : 'text-amber-300');
  } else if (item.rarity === 'rare' && (item.lootTier || 1) >= 5) {
    audio.playT1Drop();
  }
}

function pushStrongboxCurrency(curId: string, amt: number, bx: number, by: number, isMirrored: boolean) {
  const cur = CURRENCIES[curId];
  if (!cur) return;
  const finalAmt = amt * (isMirrored ? 2 : 1);
  const ang = Math.random() * Math.PI * 2;
  const dist = 22 + Math.random() * 66;
  runtime.groundLoot.push({ kind: 'currency', curId, amt: finalAmt, x: bx, y: by, tx: bx + Math.cos(ang) * dist, ty: by + Math.sin(ang) * dist, t: 0 });
  recordCurrencyDrop(curId, finalAmt);
  recordDropFeed({ kind: 'currency', curId, amt: finalAmt });
  audio.playCurrencyDrop(curId);
}

export function dropStrongboxLoot(box: any) {
  if (!box) return;
  const lb = typeof getLeagueBonuses === 'function' ? getLeagueBonuses() : {};
  const mods = box.mods || [];
  let boxIiqPct = lb.strongboxIiq || 0;
  let boxIirPct = 50;
  let addItems = 0;
  let hasGuarUnique = false;
  let isMirrored = false;

  for (const m of mods) {
    if (m.id === 'mod_iiq') boxIiqPct += (m.val || 50);
    else if (m.id === 'mod_iir') boxIirPct += (m.val || 100);
    else if (m.id === 'mod_add_items') addItems += (m.val || 3);
    else if (m.id === 'mod_guaranteed_unique') hasGuarUnique = true;
    else if (m.id === 'mod_mirrored') isMirrored = true;
  }

  const rarityMult = box.rarity === 'unique' ? 2.2 : box.rarity === 'rare' ? 1.5 : box.rarity === 'magic' ? 1.2 : 1.0;
  const iiqMult = 1.5 * (1 + boxIiqPct / 100) * rarityMult;
  const effectiveIir = 1 + (boxIirPct / 100);
  const mlvl = (runtime.monsterLevel || 1) + (box.rarity === 'rare' || box.rarity === 'unique' ? 1 : 0);
  const scaleCount = (base: number) => Math.max(1, Math.round(base * iiqMult) + addItems);
  const pickWeightedCur = (pool: Array<[string, number]>) => {
    const total = pool.reduce((s, [, w]) => s + w, 0);
    let r = Math.random() * total;
    for (const [id, w] of pool) {
      r -= w;
      if (r <= 0) return id;
    }
    return pool[0][0];
  };

  const bType = box.boxType || 'box_armour';
  const armourSlots = ['helm', 'chest', 'gloves', 'boots', 'offhand'];
  const jewellerSlots = ['ring1', 'ring2', 'amulet', 'belt'];

  if (bType === 'box_armour') {
    const count = scaleCount(4 + Math.floor(Math.random() * 4));
    for (let i = 0; i < count; i++) {
      const slot = armourSlots[Math.floor(Math.random() * armourSlots.length)];
      const rRoll = Math.random() / Math.min(3.5, effectiveIir * 1.5);
      const rar = rRoll < 0.04 ? 'unique' : rRoll < 0.65 ? 'rare' : 'magic';
      const it = makeItem(slot, rar, mlvl, 0.35 + (boxIirPct / 300), { lootTier: rar === 'rare' ? (Math.random() < 0.35 ? 4 : 3) : 2, rarityBonus: effectiveIir * 1.5, allowFractured: rar === 'rare' });
      pushStrongboxItem(it, box.x, box.y, isMirrored);
    }
  } else if (bType === 'box_blacksmith') {
    const count = scaleCount(3 + Math.floor(Math.random() * 4));
    for (let i = 0; i < count; i++) {
      const rRoll = Math.random() / Math.min(3.5, effectiveIir * 1.5);
      const rar = rRoll < 0.045 ? 'unique' : rRoll < 0.68 ? 'rare' : 'magic';
      const it = makeItem('weapon', rar, mlvl, 0.35 + (boxIirPct / 300), { lootTier: rar === 'rare' ? (Math.random() < 0.4 ? 4 : 3) : 2, rarityBonus: effectiveIir * 1.5, allowFractured: rar === 'rare' });
      pushStrongboxItem(it, box.x, box.y, isMirrored);
    }
  } else if (bType === 'box_jeweller') {
    const count = scaleCount(3 + Math.floor(Math.random() * 3));
    for (let i = 0; i < count; i++) {
      const slot = jewellerSlots[Math.floor(Math.random() * jewellerSlots.length)];
      const rRoll = Math.random() / Math.min(3.5, effectiveIir);
      const rar = rRoll < 0.05 ? 'unique' : rRoll < 0.72 ? 'rare' : 'magic';
      const it = makeItem(slot, rar, mlvl, 0.4 + (boxIirPct / 280), { lootTier: rar === 'rare' ? (Math.random() < 0.4 ? 4 : 3) : 2, rarityBonus: effectiveIir, allowFractured: rar === 'rare' });
      pushStrongboxItem(it, box.x, box.y, isMirrored);
    }
  } else if (bType === 'box_arcanist') {
    const count = scaleCount(4 + Math.floor(Math.random() * 5));
    const curPool: Array<[string, number]> = [
      ['chaos', 30], ['alchemy', 22], ['scouring', 14], ['vaal', 12],
      ['exalted', 22], ['jeweller_greater', 5], ['divine', 1.2], ['annulment', 1.2], ['fracturing', 0.3], ['volatile_vaal', 0.3], ['reflecting_mist', 0.19], ['hinekora', 0.12]
    ];
    for (let i = 0; i < count; i++) {
      pushStrongboxCurrency(pickWeightedCur(curPool), 1, box.x, box.y, isMirrored);
    }
  } else if (bType === 'box_gemcutter') {
    const count = scaleCount(2 + Math.floor(Math.random() * 3));
    for (let i = 0; i < count; i++) {
      const r = Math.random();
      const cid = r < 0.03 ? 'coc_gem' : r < 0.12 ? 'jeweller_perfect' : r < 0.35 ? 'jeweller_greater' : 'uncut_gem';
      const amt = cid === 'uncut_gem' ? (1 + Math.floor(Math.random() * 2)) : 1;
      pushStrongboxCurrency(cid, amt, box.x, box.y, isMirrored);
    }
  } else if (bType === 'box_cartographer') {
    const count = scaleCount(2 + Math.floor(Math.random() * 3));
    const fragPool: Array<[string, number]> = [
      ['breach_splinter', 22], ['abyss_eye', 20], ['legion_splinter', 20], ['expedition_artifact', 20],
      ['expedition_coin', 12], ['abyss_bone', 10], ['abyss_omen', 6], ['vaal', 14], ['chaos', 14]
    ];
    for (let i = 0; i < count; i++) {
      const cid = pickWeightedCur(fragPool);
      const amt = (cid === 'breach_splinter' || cid === 'legion_splinter' || cid === 'expedition_artifact') ? (1 + Math.floor(Math.random() * 2)) : 1;
      pushStrongboxCurrency(cid, amt, box.x, box.y, isMirrored);
    }
  } else if (bType === 'box_echo') {
    const count = scaleCount(2 + Math.floor(Math.random() * 3));
    for (let i = 0; i < count; i++) {
      const roll = Math.random();
      if (roll < 0.45) {
        const it = makeItem(null, 'unique', mlvl + 1, 0.75 + (boxIirPct / 250));
        pushStrongboxItem(it, box.x, box.y, isMirrored);
      } else if (roll < 0.80) {
        const highCur: Array<[string, number]> = [
          ['exalted', 36], ['divine', 8], ['annulment', 8], ['vaal', 22], ['jeweller_greater', 16],
          ['ancient_bone', 8], ['expedition_coin', 12], ['fracturing', 2.5], ['volatile_vaal', 2.5], ['reflecting_mist', 1.73], ['hinekora', 1.2], ['mirror', 0.35]
        ];
        pushStrongboxCurrency(pickWeightedCur(highCur), 1, box.x, box.y, isMirrored);
      } else {
        const it = makeItem(null, 'rare', mlvl + 1, 0.8, { lootTier: Math.random() < 0.5 ? 5 : 4, rarityBonus: 2.8, allowFractured: true });
        pushStrongboxItem(it, box.x, box.y, isMirrored);
      }
    }
  }

  if (hasGuarUnique) {
    const uSlot = bType === 'box_armour'
      ? armourSlots[Math.floor(Math.random() * armourSlots.length)]
      : bType === 'box_blacksmith'
        ? 'weapon'
        : bType === 'box_jeweller'
          ? jewellerSlots[Math.floor(Math.random() * jewellerSlots.length)]
          : null;
    const gUniq = makeItem(uSlot, 'unique', mlvl + 1, 0.55 + (boxIirPct / 260));
    pushStrongboxItem(gUniq, box.x, box.y, isMirrored);
  }

  if (isMirrored) {
    spawnFloater(box.x, box.y - 44, '🪞 MIRRORED LOOT FOUNTAIN!', '#38bdf8', true);
  } else {
    const tMeta = STRONGBOX_TYPES[bType];
    spawnFloater(box.x, box.y - 44, `${tMeta?.icon || '📦'} UNLOCKED!`, tMeta?.color || '#facc15', true);
  }
}
