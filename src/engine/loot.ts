import { gearAction, filterKey } from '../data/lootFilter';
import { SECRET_REALM_LOOT } from '../data/secretRealm';
import { emit } from '../events';
import { cards } from '../data/divination';
import { ACTIVATION_MEDIUMS, SUPPORT_GEMS, pickRitualSupport } from '../data/supports';
import { createGem } from '../state/gems';
import { wishAmount } from '../data/mirage';
import { balanceBonusOrb, CURRENCIES } from '../data/currencies';
import { dropTier } from '../data/lootTiers';
import { rollDrop, rollGroundTier, type DropInput, type DropResult } from './dropRoll';
import { WorkerQueue } from './jobs';


import { TILE_SIZE } from '../data/constants';
import { STRONGBOX_TYPES, computeStrongboxTotals } from '../data/mapEvents';

import { UNIQUE_TIERS } from '../data/uniques';

import { getLeagueBonuses } from './leagues/shared';

import { getPetBonuses } from './pactspirits';

import { spawnFloater } from './update';

import { audio } from '../render/audio';

import type { ActivationMediumId, RogueExileMeta } from '../types';
import { itemIcon, makeItem, rollVaalImplicit } from '../state/items';

import { getPlayerStats } from '../state/stats';

import { nextItemUid, runtime, state } from '../state/store';

import { recordCurrencyDrop } from '../state/tracker';

import { recordDropFeed, showLootBanner, triggerDivineAlert } from '../ui/hud';

const lootWorker = new WorkerQueue<DropInput[], DropResult[]>(
  () => new Worker(new URL('./loot.worker.ts', import.meta.url), { type:'module', name:'Loot' })
);
type DropJob = { input: DropInput; apply: (drop: DropResult) => void };
const queued: DropJob[] = [];
const ready: { job:DropJob; result?:DropResult }[] = [];
let buffered = false, inFlight = 0;

export function enableBufferedDrops() { buffered = true; }

function flushDrops() {
  const batch = queued.splice(0, buffered ? 24 : queued.length);
  inFlight++;
  lootWorker.send(batch.map(job => job.input), results => {
    inFlight--;
    batch.forEach((job, i) => {
      if (buffered) ready.push({ job, result:results?.[i] });
      else job.apply(results?.[i] ?? rollDrop(job.input));
    });
  });
}

// Bound both worker message size and the main-thread cost of loot, audio and HUD updates.
export function drainDrops(deadline:number) {
  if (queued.length && inFlight < 2 && ready.length < 48) flushDrops();
  let count = 0;
  while (count < ready.length && count < 8 && performance.now() < deadline) {
    const { job, result } = ready[count++];
    job.apply(result ?? rollDrop(job.input));
  }
  if (count) ready.splice(0,count);
}


export const LOOT_FILTER_ORDER = ['all', 'magic+', 'rare+', 'strict', 'very_strict', 'uber_strict', 't0_currency'];

export const LOOT_FILTERS = {
  all:         { id:'all',         label:'ALL',      cls:'text-emerald-300', desc:'Show all gear & currencies' },
  'magic+':    { id:'magic+',    label:'MAGIC+',   cls:'text-sky-300',     desc:'Hide Normal gear' },
  'rare+':     { id:'rare+',     label:'RARE+',    cls:'text-amber-300',   desc:'Hide Normal & Magic (except T4-T5 Magic)' },
  strict:      { id:'strict',      label:'STRICT',   cls:'text-orange-300',  desc:'Show tiered Rares (T1-T5), Uniques, Chaos+ & League currencies (hides untiered Rares, Transmute/Alch)' },
  very_strict: { id:'very_strict', label:'V.STRICT', cls:'text-rose-300',    desc:'Show T3-T5 Rares, Uniques, Exalted+/Gems/Energy Cores/League (hides Chaos/Gold)' },
  uber_strict: { id:'uber_strict', label:'UBER',     cls:'text-fuchsia-300', desc:'Endgame Uber Strict: T4-T5 Rares, T0-T2 Uniques, Exalt/Divine/Energy Cores/Gems/League only' },
  t0_currency: { id:'t0_currency', label:'T0+CUR',   cls:'text-yellow-300',  desc:'T0 Chase Only: Only T0 Uniques & all Currency (hides all other gear & non-T0 uniques)' }
};

export const VERY_STRICT_HIDE_CUR = new Set(['gold', 'transmute', 'alchemy', 'regal', 'scouring', 'chaos']);

export const UBER_STRICT_SHOW_CUR = new Set(['simulacrum_splinter', 'delirium_orb_currency', 'delirium_orb_unique', 'delirium_orb_gem', 'delirium_orb_map', 'delirium_orb_gear', 'exalted', 'divine', 'annulment', 'vaal', 'fracturing', 'reflecting_mist', 'volatile_vaal', 'hinekora', 'mirror', 'energy_core', 'breach_splinter', 'abyss_eye', 'abyss_bone', 'ancient_bone', 'abyss_omen', 'legion_splinter', 'expedition_artifact', 'expedition_coin', 'tower_coin', 'tower_token', 'vault_keycard', 'base_mod', 'exp_mod_warlock', 'exp_mod_vanguard', 'exp_mod_sniper', 'exp_mod_tank']);

/** After a death on a free Deep Echo only a Deepecho and the uniques of the Cosmic Being still drop. */
const forfeited = drop => !!runtime.deepEcho?.lootless && drop.kind !== 'deepecho' && !drop.prize;

/** Removes forfeited drops before the magnet can pull them in. */
export function sweepForfeitedLoot() {
  const { groundLoot, deepEcho } = runtime;
  if (deepEcho?.lootless) for (let i = groundLoot.length - 1; i >= 0; i--) if (forfeited(groundLoot[i])) groundLoot.splice(i, 1);
}

export function passesLootFilter(entry, filterId = (typeof state !== 'undefined' && state ? state.lootFilter : 'all')) {
  // Sounds, banners and the drop feed all ask here first.
  if (!entry || forfeited(entry)) return false;
  const f = LOOT_FILTER_ORDER.includes(filterId) ? filterId : 'all';
  const action = gearAction(entry, state?.lootGearRules?.[f]);
  if (action) return action !== 'hide';
  const rules = state?.lootFilterOverrides?.[f];
  if (rules) {
    const override = rules[filterKey(entry)];
    if (typeof override === 'boolean') return override;
  }
  return presetAllows(entry, f);
}

export function presetAllows(entry, f: string) {
  if (f === 'all') return true;
  if (entry.kind === 'currency') {
    if (f === 'magic+' || f === 'rare+' || f === 't0_currency') return true;
    if (f === 'strict') return entry.curId !== 'transmute' && entry.curId !== 'alchemy' && entry.curId !== 'regal';
    if (f === 'very_strict') return !VERY_STRICT_HIDE_CUR.has(entry.curId);
    if (f === 'uber_strict') return UBER_STRICT_SHOW_CUR.has(entry.curId);
    return true;
  }
  if (entry.kind === 'item' && entry.item) {
    const it = entry.item, lt = dropTier(it);
    if (it.rarity === 'unique') {
      if (state?.highlightedUniqueFx?.includes(it.fx)) return true;
      if (f === 't0_currency') return (it.utier ?? 3) === 0;
      return f === 'uber_strict' ? (it.utier ?? 3) <= 2 : true;
    }
    if (f === 't0_currency') return false;
    if (f === 'magic+') return it.rarity !== 'normal';
    if (f === 'rare+') return it.rarity === 'rare' || (it.rarity === 'magic' && lt >= 4);
    if (f === 'strict') return it.rarity === 'rare' && lt >= 1;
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

const PICKUP_MERGE_RADIUS = TILE_SIZE * 1.25;

export type ChaseDrop = {
  t0?:boolean;
  name:string;
  category:string;
  count:number;
  icon:'inverse' | 'mirror' | 'hinekora' | 'empower' | ActivationMediumId | ReturnType<typeof itemIcon> | { cardArt:string };
};

function chaseDrop(drop: typeof runtime.groundLoot[number]): ChaseDrop | undefined {
  switch (drop.kind) {
    case 'item':
      if (drop.item?.rarity === 'unique' && drop.item.utier === 0)
        return { t0:true, icon:itemIcon(drop.item), name:drop.item.name, category:UNIQUE_TIERS[0].label, count:1 };
      break;
    case 'currency':
      if (drop.curId === 'mirror' || drop.curId === 'hinekora')
        return { icon:drop.curId, name:CURRENCIES[drop.curId].name, category:'Currency', count:drop.amt ?? 1 };
      break;
    case 'gem':
      if (drop.gem?.kind === 'support' && SUPPORT_GEMS[drop.gem.gemId]?.tags.some(t=>t==='Exceptional'||t==='Awakened'))
        return { icon:'empower', name:SUPPORT_GEMS[drop.gem.gemId].name, category:'Support Gem', count:1 };
      break;
    case 'inverse':
      return { t0:true, icon:'inverse', name:'Inverse Image', category:'T0 · Passive Cluster', count:drop.amt };
    case 'medium':
      return { icon:drop.gem.mediumId, name:'Activation Medium', category:'T' + drop.gem.tier + ' - ' + ACTIVATION_MEDIUMS[drop.gem.mediumId].name, count:1 };
    case 'card':
      if (drop.cardId === 'house') {
        const card = cards.find(card => card.id === 'house')!;
        return { icon:{ cardArt:card.art }, name:card.name, category:'Divination Card', count:drop.amt ?? 1 };
      }
  }
}

// All sources append drops at t=0. Merge before scatter moves them apart,
// keeping the first stack's animation, pickup delay and position.
export function stackNewPickups(loot: typeof runtime.groundLoot) {
  let kept = loot.length;
  while (kept > 0 && loot[kept - 1].t === 0) kept--;
  for (let i = kept; i < loot.length; i++) {
    const drop = loot[i];
    // Announce before merging into an older stack or attracting loot to the player.
    const chase = chaseDrop(drop);
    if (chase && !drop.riverAnnounced && passesLootFilter(drop)) {
      emit('chase-drop', chase);
      if (drop.item?.fx === 'solid_river') drop.riverAnnounced = true;
    }
    if (drop.kind === 'currency' || drop.kind === 'card') {
      let merged = false;
      for (let j = kept - 1; j >= 0; j--) {
        const stack = loot[j];
        if (stack.kind !== drop.kind) continue;
        if (drop.kind === 'card' ? stack.cardId !== drop.cardId : stack.curId !== drop.curId) continue;
        const dx = stack.x - drop.x, dy = stack.y - drop.y;
        if (dx * dx + dy * dy > PICKUP_MERGE_RADIUS ** 2) continue;
        stack.amt = (stack.amt ?? 1) + (drop.amt ?? 1);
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
export function pullPickup(drop, player, dt: number, magnetOn: boolean): boolean {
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

export function dropCurseSupport(e, count:number) {
  if (e.ritualWaveId == null || !e.isLeagueBoss) return;
  if (Math.random() >= Math.min(0.10, 0.06 + 0.0025 * Math.max(0, runtime.mapTier - 10))) return;
  dropSupport(runtime.groundLoot, pickRitualSupport().id, count, e.x, e.y, e.x, e.y - 40);
}

function dropSupport(ground: typeof runtime.groundLoot, id: string, count: number, x: number, y: number, tx: number, ty: number) {
  const def = SUPPORT_GEMS[id];
  for (let i = 0; i < count; i++) {
    ground.push({kind:'gem', gem:createGem('support', id), label:def.icon + ' ' + def.name,
      tier:6, color:def.color, x, y, tx:tx + i * 18, ty, t:0});
  }
  if (ground === runtime.groundLoot && passesLootFilter({kind:'gem', gem:{gemId:id}})) {
    audio.playDrop(6);
    triggerDivineAlert(def.icon + ' ' + def.name.toUpperCase() + ' DROPPED!', 'text-rose-300');
  }
}

/** Combined player and map Item Rarity, for drops made outside the monster loot rolls. */
export function areaRarity(): number {
  return getPlayerStats().iir + (runtime.mode === 'map' ? runtime.mapStats?.iir || 0 : 0);
}

export function playItemDropSound(item: Record<string, any>) {
  if (item.rarity === 'unique') {
    const ut = UNIQUE_TIERS[item.utier ?? 3];
    audio.playDrop(ut.id <= 1 ? 5 : 3, item.utier);
  } else if (item.rarity === 'rare' && item.lootTier === 5) {
    audio.playT1Drop();
  }
}

// Uncollected drops travel to the parent map once, preserving item IDs and
// leaving pickup, inventory capacity and filtering to the normal loot system.
export function bankGroundLoot() {
  const parent = runtime.savedParentMap;
  for (const loot of runtime.groundLoot) {
    const a = Math.random() * Math.PI * 2, r = 20 + Math.random() * 65;
    Object.assign(loot, { x:parent.x, y:parent.y, tx:parent.x + r*Math.cos(a), ty:parent.y + r*Math.sin(a), t:0, age:0, pullTime:0 });
    parent.world.groundLoot.push(loot);
  }
  runtime.groundLoot = [];
}

export function dropLootAt(x, y, rarityBonus=1, opts: Record<string, any> = {},
  bonuses?: { lb:Record<string, any>; pb:Record<string, any> }) {
  const ang = Math.random()*Math.PI*2, dist = 16 + Math.random()*44;
  const tx = x + Math.cos(ang)*dist, ty = y + Math.sin(ang)*dist;
  const scopedPets = opts.petIds || runtime.mapBlessedPets || [];
  const lb = bonuses?.lb ?? getLeagueBonuses(scopedPets);
  const pb = bonuses?.pb ?? getPetBonuses({ petIds: scopedPets });
  const dropMult = Math.max(1, Math.round(opts.dropMult || 1));
  const alMods = opts.afterlightMods || null;

  const wish = runtime.mirage?.wish;
  const leagueCurrencyMult = wish === 'currency' ? 2 * dropMult : dropMult;
  // League-specific splinter/eye drops (always boosted by League Pet base stats + 2x/3x encounter proc!)
  if (opts.source === 'breach' && !opts.noSplinter && Math.random() < (0.095 * (1 + (lb.breachSplinter || 0)))) {
    const amt = leagueCurrencyMult;
    if (passesLootFilter({kind:'currency', curId:'breach_splinter'})) {
      audio.playDrop(CURRENCIES.breach_splinter.tier);
      if (amt > 1) spawnFloater(x, y - 22, `\uE100 ${amt}× \uE13B`, amt >= 3 ? '#f472b6' : '#fde047', amt >= 3);
    }
    runtime.groundLoot.push({ kind:'currency', curId:'breach_splinter', amt, x, y, tx, ty, t:0 });
    recordCurrencyDrop('breach_splinter', amt);
    recordDropFeed({ kind:'currency', curId:'breach_splinter', amt });
    return;
  }
  if (opts.source === 'abyss' && Math.random() < (0.07 * (1 + (lb.abyssEyeBonus || 0)))) {
    const amt = leagueCurrencyMult;
    if (passesLootFilter({kind:'currency', curId:'abyss_eye'})) {
      audio.playDrop(CURRENCIES.abyss_eye.tier);
      if (amt > 1) spawnFloater(x, y - 22, `\uE100 ${amt}× \uE139`, amt >= 3 ? '#f472b6' : '#fde047', amt >= 3);
    }
    runtime.groundLoot.push({ kind:'currency', curId:'abyss_eye', amt, x, y, tx, ty, t:0 });
    recordCurrencyDrop('abyss_eye', amt);
    recordDropFeed({ kind:'currency', curId:'abyss_eye', amt });
    return;
  }
  if (opts.source === 'legion' && !opts.noSplinter && Math.random() < (0.09 * (1 + (lb.legionSplinter || 0)))) {
    const amt = leagueCurrencyMult;
    if (passesLootFilter({kind:'currency', curId:'legion_splinter'})) {
      audio.playDrop(CURRENCIES.legion_splinter.tier);
      if (amt > 1) spawnFloater(x, y - 22, `\uE100 ${amt}× \uE101`, amt >= 3 ? '#f472b6' : '#fde047', amt >= 3);
    }
    runtime.groundLoot.push({ kind:'currency', curId:'legion_splinter', amt, x, y, tx, ty, t:0 });
    recordCurrencyDrop('legion_splinter', amt);
    recordDropFeed({ kind:'currency', curId:'legion_splinter', amt });
    return;
  }
  if (opts.source === 'expedition' && Math.random() < (0.14 * (1 + (lb.expeditionArtifacts || 0)))) {
    const coinCh = 0.08 * (1 + (lb.expeditionCoinage || 0));
    const cid = Math.random() < coinCh ? 'expedition_coin' : 'expedition_artifact';
    const amt = (cid === 'expedition_coin' ? 1 : (1 + Math.floor(Math.random() * 2))) * leagueCurrencyMult;
    if (passesLootFilter({kind:'currency', curId:cid})) {
      audio.playDrop(CURRENCIES[cid].tier);
      if (leagueCurrencyMult > 1) spawnFloater(x, y - 22, `\uE100 ${leagueCurrencyMult}× ${CURRENCIES[cid].icon}`, leagueCurrencyMult >= 3 ? '#f472b6' : '#fde047', leagueCurrencyMult >= 3);
    }
    runtime.groundLoot.push({ kind:'currency', curId:cid, amt, x, y, tx, ty, t:0 });
    recordCurrencyDrop(cid, amt);
    recordDropFeed({ kind:'currency', curId:cid, amt });
    return;
  }
  if (opts.source === 'outlaw' && Math.random() < 0.16) {
    const cid = Math.random() < 0.65 ? 'tower_coin' : (Math.random() < 0.72 ? 'tower_token' : 'base_mod');
    const coinScale = cid === 'tower_coin' ? (1 + (lb.outlawCoinBonus || 0)) : (cid === 'tower_token' ? (1 + (lb.outlawTokenBonus || 0)) : 1);
    const amt = Math.max(1, Math.round(coinScale)) * leagueCurrencyMult;
    if (passesLootFilter({kind:'currency', curId:cid})) {
      audio.playDrop(CURRENCIES[cid].tier);
      if (leagueCurrencyMult > 1) spawnFloater(x, y - 22, `\uE100 ${leagueCurrencyMult}× ${CURRENCIES[cid].icon}`, leagueCurrencyMult >= 3 ? '#f472b6' : '#fde047', leagueCurrencyMult >= 3);
    }
    runtime.groundLoot.push({ kind:'currency', curId:cid, amt, x, y, tx, ty, t:0 });
    recordCurrencyDrop(cid, amt);
    recordDropFeed({ kind:'currency', curId:cid, amt });
    return;
  }

  // Breach Rares bonus Gem/Energy Cores roll
  if (opts.source === 'breach' && opts.rarity === 'rare' && Math.random() < (0.025 * (1 + (lb.breachGemBonus || 0)))) {
    const cid = 'energy_core';
    const amt = leagueCurrencyMult;
    if (passesLootFilter({kind:'currency', curId:cid})) {
      audio.playDrop(CURRENCIES[cid].tier);
      if (amt > 1) spawnFloater(x, y - 22, `\uE100 ${amt}× ${CURRENCIES[cid].icon}`, amt >= 3 ? '#f472b6' : '#fde047', amt >= 3);
    }
    runtime.groundLoot.push({ kind:'currency', curId:cid, amt, x, y, tx, ty, t:0 });
    recordCurrencyDrop(cid, amt);
    recordDropFeed({ kind:'currency', curId:cid, amt });
    return;
  }
  if (opts.source === 'outlaw' && Math.random() < 0.16) {
    const cid = Math.random() < 0.65 ? 'tower_coin' : (Math.random() < 0.72 ? 'tower_token' : 'base_mod');
    const coinScale = cid === 'tower_coin' ? (1 + (lb.outlawCoinBonus || 0)) : (cid === 'tower_token' ? (1 + (lb.outlawTokenBonus || 0)) : 1);
    const amt = Math.max(1, Math.round(coinScale)) * leagueCurrencyMult;
    if (passesLootFilter({kind:'currency', curId:cid})) {
      audio.playDrop(CURRENCIES[cid].tier);
      if (leagueCurrencyMult > 1) spawnFloater(x, y - 22, `\uE100 ${leagueCurrencyMult}× ${CURRENCIES[cid].icon}`, leagueCurrencyMult >= 3 ? '#f472b6' : '#fde047', leagueCurrencyMult >= 3);
    }
    runtime.groundLoot.push({ kind:'currency', curId:cid, amt, x, y, tx, ty, t:0 });
    recordCurrencyDrop(cid, amt);
    recordDropFeed({ kind:'currency', curId:cid, amt });
    return;
  }

  const input: DropInput = {
    monster: opts.monster,
    opts:{ source:opts.source, keeper:opts.keeper, inMirage:!!wish, rarity:opts.rarity, tierBoost:opts.tierBoost },
    classId:state?.classId, level:runtime.monsterLevel, rarityBonus, dropMult, alMods,
    rarityScale:runtime.secretRealm ? SECRET_REALM_LOOT : 1,
    pb:{
      currencyMult:pb.currencyMult, goldBoost:pb.goldBoost, highCurBoost:pb.highCurBoost,
      divineWeightBoost:pb.divineWeightBoost, gemDropBoost:pb.gemDropBoost,
      coreDropBoost:pb.coreDropBoost, chaosAlchBoost:pb.chaosAlchBoost,
      uniqueChance:pb.uniqueChance, t0WeightMult:pb.t0WeightMult
    },
    shadows:opts.source === 'overrealm' ? runtime.overrealm : null
  };
  const owner = state, ground = runtime.groundLoot;
  function apply(drop: DropResult) {
    if (owner !== state) return;
    const visible = ground === runtime.groundLoot;
    if (drop.kind === 'currency') {
      const { curId, alert } = drop;
      const amt = wishAmount(wish, curId, drop.amt);
      ground.push({ kind:'currency', curId, amt, x, y, tx, ty, t:0 });
      recordCurrencyDrop(curId, amt);
      if (!visible || !passesLootFilter({kind:'currency', curId})) return;
      if (alert) triggerDivineAlert(...alert);
      if (opts.source !== 'overrealm' && dropMult > 1) {
        spawnFloater(x, y - 24, `\uE100 ${dropMult}× ${CURRENCIES[curId].icon}`, dropMult >= 3 ? '#f472b6' : '#fde047', dropMult >= 3);
      }
      audio.playCurrencyDrop(curId);
      recordDropFeed({ kind:'currency', curId, amt });
      return;
    }
    const baseItem = drop.item;
    const rarity = baseItem.rarity;
    // Only the owning character's main thread allocates live item IDs.
    baseItem.uid = nextItemUid(rarity === 'unique' ? 'u' : 'i');
    const shown = visible && passesLootFilter({kind:'item', item:baseItem});
    if (shown) playItemDropSound(baseItem);
    if (shown && rarity === 'unique') {
      const ut = UNIQUE_TIERS[baseItem.utier ?? 3];
      if (baseItem.utier === 0) showLootBanner(`\uE104 [T0 CHASE UNIQUE] ${baseItem.name}!`, 'text-yellow-300');
      else showLootBanner(`\uE100 [${ut.label}] ${baseItem.name}!`, baseItem.utier===1 ? 'text-orange-300' : 'text-amber-300');
    }
    for (let d = 0; d < dropMult; d++) {
      const item = d === 0 ? baseItem : cloneDroppedItem(baseItem);
      const spreadX = d === 0 ? tx : tx + Math.cos(ang + d * 2.1) * (14 * d);
      const spreadY = d === 0 ? ty : ty + Math.sin(ang + d * 2.1) * (14 * d);
      ground.push({ kind:'item', item, x, y, tx: spreadX, ty: spreadY, t:0 });
      if (visible) recordDropFeed({ kind:'item', item });
    }
    if (shown && opts.source !== 'overrealm' && dropMult > 1) {
      spawnFloater(x, y - 24, `\uE100 ${dropMult}× LOOT!`, dropMult >= 3 ? '#f472b6' : '#fde047', dropMult >= 3);
    }
  }

  // Both side areas transfer their loot back to the parent map synchronously.
  if ((!buffered && !lootWorker.active) || runtime.overrealm || runtime.mirage || !state) return apply(rollDrop(input));
  if (!buffered && !queued.length) queueMicrotask(flushDrops);
  queued.push({ input, apply });
}

const exileSlots = ['weapon','offhand','helm','chest','gloves','boots','belt','amulet','ring'];
const exileOrbs = ['alchemy','chaos','scouring','vaal','exalted'];

export function dropExileLoot(x:number, y:number, meta:RogueExileMeta, iiq = 1, iir = 1) {
  const quantity = iiq + meta.giantStage * 0.5 + (meta.isPossessed ? 0.5 : 0);
  const rarityBonus = iir + 1.5 + (meta.isPossessed ? 0.5 : 0);
  const conversion = meta.rewardConversion;
  const orb = () => exileOrbs[Math.floor(Math.random()*exileOrbs.length)];
  const currency = (id:string, amount = 1) => pushStrongboxCurrency(id,amount,x,y,false);
  const level = runtime.monsterLevel+2;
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
      const item = makeItem(target,rarity,level,0,{ rarityBonus, lootTier:quality ? 5 : rollGroundTier(rarity, (rarityBonus - 1) * 100) });
      if (conversion === 'all_corrupted') {
        item.corrupted = true;
        item.implicits.push(rollVaalImplicit(item));
      }
      pushStrongboxItem(item,x,y,false);
    }
  }
  if (!meta.hasAdditionalRewards) return;
  switch (Math.floor(Math.random()*3)) {
    case 0: currency(orb(), 3 + Math.floor(Math.random()*4)); break;
    case 1: pushStrongboxItem(makeItem(null,'unique',level),x,y,false); break;
    case 2: currency(Math.random() < 0.6 ? 'exalted' : Math.random() < 0.5 ? 'divine' : 'annulment',2); break;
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
  if (!passesLootFilter({kind:'item', item})) return;
  if (item.rarity === 'unique') {
    const ut = UNIQUE_TIERS[item.utier ?? 3];
    audio.playDrop(ut.id <= 1 ? 5 : 3, item.utier);
    if (item.utier === 0) showLootBanner(`\uE104 [T0 CHASE UNIQUE] ${item.name}!`, 'text-yellow-300');
    else showLootBanner(`\uE100 [${ut.label}] ${item.name}!`, item.utier === 1 ? 'text-orange-300' : 'text-amber-300');
  } else if (item.rarity === 'rare' && item.lootTier === 5) {
    audio.playT1Drop();
  }
}

function pushStrongboxCurrency(curId: string, amt: number, bx: number, by: number, isMirrored: boolean) {
  curId = balanceBonusOrb(curId);
  const cur = CURRENCIES[curId];
  if (!cur) return;
  const finalAmt = wishAmount(runtime.mirage?.wish, curId, amt * (isMirrored ? 2 : 1));
  const ang = Math.random() * Math.PI * 2;
  const dist = 22 + Math.random() * 66;
  runtime.groundLoot.push({ kind: 'currency', curId, amt: finalAmt, x: bx, y: by, tx: bx + Math.cos(ang) * dist, ty: by + Math.sin(ang) * dist, t: 0 });
  recordCurrencyDrop(curId, finalAmt);
  recordDropFeed({ kind: 'currency', curId, amt: finalAmt });
  if (passesLootFilter({kind:'currency', curId})) audio.playCurrencyDrop(curId);
}

export function dropStrongboxLoot(box: any) {
  if (!box) return;
  const lb = typeof getLeagueBonuses === 'function' ? getLeagueBonuses() : {};
  const totals = computeStrongboxTotals(box);
  const boxIiqPct = (lb.strongboxIiq || 0) + totals.iiqPct;
  const source = runtime.mirage ? 'mirage' : undefined;
  const boxIirPct = 50 + (runtime.mirage?.wish === 'rarity' ? 80 : 0) + totals.iirPct;
  const isMirrored = totals.isMirrored;

  const iiqMult = 1.5 * (1 + boxIiqPct / 100);
  const effectiveIir = 1 + (boxIirPct / 100);
  const mlvl = (runtime.monsterLevel || 1) + totals.chestLevelBonus + (box.rarity === 'unique' ? 1 : 0);
  const scaleCount = (base: number) => Math.min(28, Math.max(1, Math.round(base * iiqMult) + totals.extraItems));
  const boostTier = (base: number) => Math.min(5, base + totals.lootTierBonus);
  const finalizeBoxItem = (it: Record<string, any> | null) => {
    if (!it) return null;
    if (totals.allCorrupted && !it.corrupted) {
      it.corrupted = true;
      it.implicits = Array.isArray(it.implicits) ? it.implicits : [];
      it.implicits.push(rollVaalImplicit(it));
    }
    return it;
  };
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
  const martialWeapons = ['sword_1h', 'axe_1h', 'mace_1h', 'sword_2h', 'axe_2h', 'mace_2h', 'bow', 'dagger', 'claw'];
  const casterWeapons = ['wand_1h', 'staff_2h', 'sceptre_1h'];
  const arcanistPool: Array<[string, number]> = [
    ['chaos', 30], ['alchemy', 22], ['scouring', 14], ['vaal', 12],
    ['exalted', 22], ['energy_core', 5], ['divine', 1.2], ['annulment', 1.2], ['fracturing', 0.3], ['volatile_vaal', 0.3], ['reflecting_mist', 0.19], ['hinekora', 0.12]
  ];
  const fragPool: Array<[string, number]> = [
    ['breach_splinter', 22], ['abyss_eye', 20], ['legion_splinter', 20], ['expedition_artifact', 20],
    ['expedition_coin', 12], ['abyss_bone', 10], ['abyss_omen', 6], ['simulacrum_splinter', 10],
    ['delirium_orb_currency', 2], ['delirium_orb_gear', 2], ['delirium_orb_map', 1.5], ['delirium_orb_gem', 1.5], ['delirium_orb_unique', 1],
    ['vaal', 14], ['chaos', 14]
  ];

  const pickJewellerSlot = () => {
    if (totals.jewelleryType === 'ring') return Math.random() < 0.5 ? 'ring1' : 'ring2';
    if (totals.jewelleryType === 'amulet') return 'amulet';
    if (totals.jewelleryType === 'belt') return 'belt';
    return jewellerSlots[Math.floor(Math.random() * jewellerSlots.length)];
  };

  if (bType === 'box_armour') {
    const count = scaleCount(4 + Math.floor(Math.random() * 4));
    for (let i = 0; i < count; i++) {
      const slot = armourSlots[Math.floor(Math.random() * armourSlots.length)];
      const rRoll = Math.random() / Math.min(3.5, effectiveIir * 1.5);
      const rar = rRoll < 0.04 ? 'unique' : rRoll < 0.65 ? 'rare' : 'magic';
      const baseOpts: Record<string, any> = {
        source,
        lootTier: rar === 'rare' ? boostTier(Math.random() < 0.35 ? 4 : 3) : boostTier(2),
        rarityBonus: effectiveIir * 1.5,
        allowFractured: rar === 'rare'
      };
      if (totals.defenceBase && rar !== 'unique') {
        baseOpts.defenceBase = totals.defenceBase;
        if (slot === 'offhand') baseOpts.offhandType = 'shield';
      }
      const it = finalizeBoxItem(makeItem(slot, rar, mlvl, 0.35 + (boxIirPct / 300), baseOpts));
      if (it) pushStrongboxItem(it, box.x, box.y, isMirrored);
    }
  } else if (bType === 'box_blacksmith') {
    const count = scaleCount(3 + Math.floor(Math.random() * 4));
    const wPool = totals.weaponCategory === 'martial'
      ? martialWeapons
      : totals.weaponCategory === 'caster'
        ? casterWeapons
        : null;
    for (let i = 0; i < count; i++) {
      const rRoll = Math.random() / Math.min(3.5, effectiveIir * 1.5);
      const rar = rRoll < 0.045 ? 'unique' : rRoll < 0.68 ? 'rare' : 'magic';
      const baseOpts: Record<string, any> = {
        source,
        lootTier: rar === 'rare' ? boostTier(Math.random() < 0.4 ? 4 : 3) : boostTier(2),
        rarityBonus: effectiveIir * 1.5,
        allowFractured: rar === 'rare'
      };
      if (wPool && rar !== 'unique') {
        baseOpts.weaponType = wPool[Math.floor(Math.random() * wPool.length)];
      }
      const it = finalizeBoxItem(makeItem('weapon', rar, mlvl, 0.35 + (boxIirPct / 300), baseOpts));
      if (it) pushStrongboxItem(it, box.x, box.y, isMirrored);
    }
  } else if (bType === 'box_jeweller') {
    const count = scaleCount(3 + Math.floor(Math.random() * 3));
    for (let i = 0; i < count; i++) {
      const slot = pickJewellerSlot();
      const rRoll = Math.random() / Math.min(3.5, effectiveIir);
      const rar = rRoll < 0.05 ? 'unique' : rRoll < 0.72 ? 'rare' : 'magic';
      const it = finalizeBoxItem(makeItem(slot, rar, mlvl, 0.4 + (boxIirPct / 280), {
        source,
        lootTier: rar === 'rare' ? boostTier(Math.random() < 0.4 ? 4 : 3) : boostTier(2),
        rarityBonus: effectiveIir,
        allowFractured: rar === 'rare'
      }));
      if (it) pushStrongboxItem(it, box.x, box.y, isMirrored);
    }
  } else if (bType === 'box_arcanist') {
    const count = scaleCount(4 + Math.floor(Math.random() * 5));
    for (let i = 0; i < count; i++) {
      pushStrongboxCurrency(pickWeightedCur(arcanistPool), 1, box.x, box.y, isMirrored);
    }
  } else if (bType === 'box_gemcutter') {
    const count = scaleCount(2 + Math.floor(Math.random() * 3));
    for (let i = 0; i < count; i++) {
      pushStrongboxCurrency('energy_core', 1, box.x, box.y, isMirrored);
    }
  } else if (bType === 'box_cartographer') {
    const count = scaleCount(2 + Math.floor(Math.random() * 3));
    for (let i = 0; i < count; i++) {
      const cid = pickWeightedCur(fragPool);
      const amt = (cid === 'breach_splinter' || cid === 'legion_splinter' || cid === 'expedition_artifact' || cid === 'simulacrum_splinter') ? (1 + Math.floor(Math.random() * 2)) : 1;
      pushStrongboxCurrency(cid, amt, box.x, box.y, isMirrored);
    }
  } else if (bType === 'box_echo') {
    const count = scaleCount(2 + Math.floor(Math.random() * 3));
    for (let i = 0; i < count; i++) {
      const roll = Math.random();
      if (roll < 0.45) {
        const it = finalizeBoxItem(makeItem(null, 'unique', mlvl + 1, 0.75 + (boxIirPct / 250), { source }));
        if (it) pushStrongboxItem(it, box.x, box.y, isMirrored);
      } else if (roll < 0.80) {
        const mirrorWeight = 0.35;
        const highRewards: Array<[string, number]> = [
          ['exalted', 36], ['divine', 8], ['annulment', 8], ['vaal', 22], ['energy_core', 16],
          ['ancient_bone', 8], ['expedition_coin', 12], ['fracturing', 2.5], ['volatile_vaal', 2.5], ['reflecting_mist', 1.73], ['hinekora', 1.2], ['mirror', mirrorWeight]
        ];
        pushStrongboxCurrency(pickWeightedCur(highRewards), 1, box.x, box.y, isMirrored);
      } else {
        const it = finalizeBoxItem(makeItem(null, 'rare', mlvl + 1, 0.8, { lootTier: boostTier(Math.random() < 0.5 ? 5 : 4), rarityBonus: 2.8, allowFractured: true }));
        if (it) pushStrongboxItem(it, box.x, box.y, isMirrored);
      }
    }
  }

  for (let u = 0; u < totals.guaranteedUniques; u++) {
    const uSlot = bType === 'box_armour'
      ? armourSlots[Math.floor(Math.random() * armourSlots.length)]
      : bType === 'box_blacksmith'
        ? 'weapon'
        : bType === 'box_jeweller'
          ? pickJewellerSlot()
          : null;
    const gUniq = finalizeBoxItem(makeItem(uSlot, 'unique', mlvl + 1, 0.55 + (boxIirPct / 260), { source }));
    if (gUniq) pushStrongboxItem(gUniq, box.x, box.y, isMirrored);
  }

  for (let c = 0; c < totals.extraCurrency; c++) {
    pushStrongboxCurrency(pickWeightedCur(arcanistPool), 1, box.x, box.y, isMirrored);
  }
  for (let j = 0; j < totals.extraJewels; j++) {
    const jewel = makeItem('jewel', 'rare', mlvl, 0, { lootTier: rollGroundTier('rare', boxIirPct) });
    if (jewel) pushStrongboxItem(jewel, box.x, box.y, isMirrored);
  }
  for (let e = 0; e < totals.extraCores; e++) {
    pushStrongboxCurrency('energy_core', 1, box.x, box.y, isMirrored);
  }
  for (let f = 0; f < totals.extraFragments; f++) {
    const cid = pickWeightedCur(fragPool);
    const amt = (cid === 'breach_splinter' || cid === 'legion_splinter' || cid === 'expedition_artifact' || cid === 'simulacrum_splinter') ? (1 + Math.floor(Math.random() * 2)) : 1;
    pushStrongboxCurrency(cid, amt, box.x, box.y, isMirrored);
  }

  if (isMirrored) {
    spawnFloater(box.x, box.y - 44, '\uE10D MIRRORED LOOT FOUNTAIN!', '#38bdf8', true);
  } else {
    const tMeta = STRONGBOX_TYPES[bType];
    spawnFloater(box.x, box.y - 44, `${tMeta?.icon || '\uE112'} UNLOCKED!`, tMeta?.color || '#facc15', true);
  }
}
