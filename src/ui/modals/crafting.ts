import { CURRENCIES, VAAL_OUTCOMES } from '../../data/currencies';

import { DESECRATED_MOD_POOL } from '../../data/leagues';

import { STAT_META } from '../../data/statsMeta';

import { EQUIP_SLOTS, rollEternityCaps, rollMagebloodLegacies } from '../../data/uniques';

import { cloneDroppedItem } from '../../engine/loot';

import { audio } from '../../render/audio';

import { LOOT_TIERS, computeBaseStatSpec, getAffixPool, getAffixRange, getVaalPool, getDisplaySlotName, getItemIconHtml, isItemFractured, normalizeItem, rebuildItemStats, rollAffixForSlot, rollVaalImplicit } from '../../state/items';

import { saveGame } from '../../state/save';

import { inventoryCapacity } from '../../engine/ascendancy';
import { runtime, state } from '../../state/store';

import { showLootBanner, updateHUD } from '../hud';

import { renderInvModal } from './invModal';

import { hideTooltip, positionTooltip, renderEternityModsHtml, renderItemCardHtml, renderLoneWalkerHtml, renderMagebloodLegacyHtml } from '../tooltip';



function formatRollRangeBadge(min: number | undefined, max: number | undefined, unit = ''): string {
  if (typeof min !== 'number' || typeof max !== 'number' || !Number.isFinite(min) || !Number.isFinite(max)) {
    return '<span class="text-[9.5px] font-mono text-slate-500 shrink-0">(fixed)</span>';
  }
  if (min === max) {
    return `<span class="text-[9.5px] font-mono text-slate-400 shrink-0">(${min}${unit})</span>`;
  }
  return `<span class="text-[9.5px] font-mono text-slate-400 shrink-0">(${min}–${max}${unit})</span>`;
}

export function selectCraftItem(loc, key) {
  runtime.craftTarget = { loc, key };
  runtime.craftOpen = true;
  runtime.vaalConfirmPending = false;
  runtime.volatileConfirmPending = false;
  runtime.hinekoraSelectedOrb = null;
  renderInvModal();
}

export function closeCraftBench() {
  runtime.craftOpen = false;
  runtime.craftTarget = null;
  runtime.vaalConfirmPending = false;
  runtime.volatileConfirmPending = false;
  runtime.hinekoraSelectedOrb = null;
  const drawer = document.getElementById('craftDrawer');
  if (drawer) drawer.classList.add('hidden');
  if (runtime.modalOpen === 'inv') renderInvModal();
}

export function getCraftTargetItem() {
  const t = runtime.craftTarget;
  if (!t) return null;
  if (t.loc === 'eq') return state.equipped?.[t.key] || null;
  if (t.loc === 'inv') return state.inventory?.[t.key] || null;
  return null;
}

export function hashStr32(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function makeSeededRng(seed) {
  let a = (seed >>> 0) || 1;
  return function() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const HINEKORA_PREVIEW_ORBS = ['transmute', 'alchemy', 'scouring', 'chaos', 'exalted', 'divine', 'annulment', 'fracturing', 'reflecting_mist', 'volatile_vaal', 'vaal'];

export function isReflectingMistEligibleSlot(slot: string) {
  return slot === 'ring' || slot === 'ring1' || slot === 'ring2' || slot === 'amulet';
}

export function rollSkewedPositiveCount(n: number): number {
  const r = Math.random();
  let posCount = Math.floor(n / 2);
  if (n >= 6) {
    posCount = r < 0.925 ? 3 : r < 0.97 ? 4 : r < 0.995 ? 5 : 6;
  } else if (n === 5) {
    posCount = r < 0.93 ? 3 : r < 0.99 ? 4 : 5;
  } else if (n === 4) {
    posCount = r < 0.88 ? 2 : r < 0.985 ? 3 : 4;
  } else if (n >= 1) {
    posCount = r < 0.85 ? Math.floor(n / 2) : n;
  }
  return Math.random() < 0.50 ? (n - posCount) : posCount;
}

export function canApplyOrbToItem(it, orb) {
  if (!it || it.mirrored) return false;
  if (orb === 'mirror') return true;
  if (it.corrupted) return false;
  const modCount = it.rarity === 'unique'
    ? Object.keys(it.stats || {}).length
    : ((it.mods?.length || 0) + (it.desecratedPending ? 1 : 0));
  if (orb === 'transmute') return it.rarity === 'normal' || it.rarity === 'magic';
  if (orb === 'alchemy') return it.rarity === 'normal' || it.rarity === 'magic';
  if (orb === 'scouring') return it.rarity === 'magic' || it.rarity === 'rare';
  if (orb === 'chaos') return it.rarity === 'rare';
  if (orb === 'exalted') return it.rarity === 'rare' && modCount < 6;
  if (orb === 'annulment') return (it.rarity === 'magic' || it.rarity === 'rare') &&
    !it.desecratedPending && !!it.mods?.some(m => m && !m.fractured);
  if (orb === 'divine') return it.rarity === 'rare' || it.rarity === 'unique';
  if (orb === 'fracturing') return it.rarity === 'rare' && !isItemFractured(it) && (it.mods?.length || 0) >= 4;
  if (orb === 'reflecting_mist') return it.rarity === 'rare' && isReflectingMistEligibleSlot(it.slot) && Array.isArray(it.mods) && it.mods.length > 0;
  if (orb === 'volatile_vaal') return it.rarity === 'unique';
  if (orb === 'hinekora') return (it.rarity === 'magic' || it.rarity === 'rare' || it.rarity === 'unique') && !it.foreseeing;
  if (orb === 'vaal') return true;
  return false;
}

export function applyOrbMutation(it, orb) {
  if (!canApplyOrbToItem(it, orb)) return { ok: false };
  const baseMap = { weapon:'Blade', offhand:'Aegis', helm:'Crown', chest:'Plate', gloves:'Gauntlets', boots:'Greaves', belt:'Sash', ring:'Band', ring1:'Band', ring2:'Signet', amulet:'Talisman' };
  const pre = ['Fierce','Vampiric','Storm','Molten','Glacial','Blighted','Astral','Dread'];
  const ilvl = it.ilvl || Math.max(1, (typeof state !== 'undefined' && state ? state.level : 1));
  let bannerText = null, bannerCls = 'text-amber-300', vaalOutcome = null, fracturedMod = null;

  if (orb === 'transmute') {
    if (it.rarity === 'normal') {
      it.rarity = 'magic';
      const spec = computeBaseStatSpec(it.slot, 'magic', ilvl);
      it.baseStat = { stat: spec.stat, min: spec.min, max: spec.max, val: spec.min + Math.floor(Math.random()*(spec.max-spec.min+1)) };
      const cnt = 1 + Math.floor(Math.random() * 2);
      it.mods = [];
      for (let i = 0; i < cnt; i++) it.mods.push(rollAffixForSlot(it.slot, ilvl, [it.baseStat?.stat, ...it.mods.map(m => m.stat)].filter(Boolean)));
      it.name = `${pre[Math.floor(Math.random()*pre.length)]} ${baseMap[it.slot] || 'Gear'}`;
      rebuildItemStats(it);
    } else if (it.rarity === 'magic') {
      if (!Array.isArray(it.mods)) it.mods = [];
      if (it.mods.length < 2) {
        it.mods.push(rollAffixForSlot(it.slot, ilvl, [it.baseStat?.stat, ...it.mods.map(m => m.stat)].filter(Boolean)));
      } else {
        const fracMods = it.mods.filter(m => m && m.fractured);
        if (fracMods.length > 0) {
          it.mods = [...fracMods];
          if (it.mods.length < 2) it.mods.push(rollAffixForSlot(it.slot, ilvl, [it.baseStat?.stat, ...it.mods.map(m => m.stat)].filter(Boolean)));
        } else {
          const cnt = 1 + Math.floor(Math.random() * 2);
          it.mods = [];
          for (let i = 0; i < cnt; i++) it.mods.push(rollAffixForSlot(it.slot, ilvl, [it.baseStat?.stat, ...it.mods.map(m => m.stat)].filter(Boolean)));
        }
        it.name = `${pre[Math.floor(Math.random()*pre.length)]} ${baseMap[it.slot] || 'Gear'}`;
      }
      rebuildItemStats(it);
    } else return { ok: false };
  } else if (orb === 'alchemy') {
    if (it.rarity === 'normal') {
      it.rarity = 'rare';
      const spec = computeBaseStatSpec(it.slot, 'rare', ilvl);
      it.baseStat = { stat: spec.stat, min: spec.min, max: spec.max, val: spec.min + Math.floor(Math.random()*(spec.max-spec.min+1)) };
      const cnt = 4 + Math.floor(Math.random() * 2);
      it.mods = [];
      for (let i = 0; i < cnt; i++) it.mods.push(rollAffixForSlot(it.slot, ilvl, [it.baseStat?.stat, ...it.mods.map(m => m.stat)].filter(Boolean)));
      it.name = `${pre[Math.floor(Math.random()*pre.length)]} ${baseMap[it.slot] || 'Relic'}`;
      rebuildItemStats(it);
    } else if (it.rarity === 'magic') {
      it.rarity = 'rare';
      const spec = computeBaseStatSpec(it.slot, 'rare', ilvl);
      const prevVal = it.baseStat ? it.baseStat.val : spec.min;
      const rolledBase = spec.min + Math.floor(Math.random()*(spec.max-spec.min+1));
      it.baseStat = { stat: spec.stat, min: spec.min, max: spec.max, val: Math.max(prevVal, rolledBase) };
      if (!Array.isArray(it.mods)) it.mods = [];
      for (let i = 0; i < 2 && it.mods.length < 6; i++) {
        it.mods.push(rollAffixForSlot(it.slot, ilvl, [it.baseStat?.stat, ...it.mods.map(m => m.stat)].filter(Boolean)));
      }
      it.name = `${pre[Math.floor(Math.random()*pre.length)]} ${baseMap[it.slot] || 'Relic'}`;
      rebuildItemStats(it);
    } else return { ok: false };
  } else if (orb === 'scouring') {
    const fracMods = (it.mods || []).filter(m => m && m.fractured);
    it.mods = fracMods;
    if (!fracMods.some(m => m.desecrated)) delete it.desecratedMod;
    delete it.desecratedPending;
    if (fracMods.length === 0) {
      it.rarity = 'normal';
      const spec = computeBaseStatSpec(it.slot, 'normal', ilvl);
      const curVal = it.baseStat ? Math.max(spec.min, Math.min(spec.max, it.baseStat.val)) : spec.min;
      it.baseStat = { stat: spec.stat, min: spec.min, max: spec.max, val: curVal };
      it.name = `Iron ${baseMap[it.slot] || 'Gear'}`;
    } else if (fracMods.length === 1) {
      it.rarity = 'magic';
      const spec = computeBaseStatSpec(it.slot, 'magic', ilvl);
      const curVal = it.baseStat ? Math.max(spec.min, Math.min(spec.max, it.baseStat.val)) : spec.min;
      it.baseStat = { stat: spec.stat, min: spec.min, max: spec.max, val: curVal };
      it.name = `Fractured ${baseMap[it.slot] || 'Gear'}`;
    } else {
      it.rarity = 'rare';
    }
    it.fractured = fracMods.length > 0;
    rebuildItemStats(it);
    bannerText = `🔘 SCOURED: ${it.name} (${it.rarity.toUpperCase()}${fracMods.length ? `, ${fracMods.length} Fractured kept` : ''}).`;
    bannerCls = 'text-slate-200';
  } else if (orb === 'chaos') {
    const fracMods = (it.mods || []).filter(m => m && m.fractured);
    if (!fracMods.some(m => m.desecrated)) delete it.desecratedMod;
    delete it.desecratedPending;
    const cnt = Math.min(6, Math.max(fracMods.length + 1, 3 + Math.floor(Math.random() * 4)));
    it.mods = [...fracMods];
    while (it.mods.length < cnt) it.mods.push(rollAffixForSlot(it.slot, ilvl, [it.baseStat?.stat, ...it.mods.map(m => m.stat)].filter(Boolean)));
    it.name = `${pre[Math.floor(Math.random()*pre.length)]} ${baseMap[it.slot] || 'Relic'}`;
    it.fractured = fracMods.length > 0;
    rebuildItemStats(it);
  } else if (orb === 'exalted') {
    if (!Array.isArray(it.mods)) it.mods = [];
    it.mods.push(rollAffixForSlot(it.slot, ilvl, [it.baseStat?.stat, ...it.mods.map(m => m.stat)].filter(Boolean)));
    rebuildItemStats(it);
  } else if (orb === 'annulment') {
    const eligible = it.mods.filter(m => m && !m.fractured);
    const removed = eligible[Math.floor(Math.random() * eligible.length)];
    it.mods.splice(it.mods.indexOf(removed), 1);
    if (removed.desecrated) delete it.desecratedMod;
    rebuildItemStats(it);
    bannerText = 'Annulled ' + (STAT_META[removed.stat]?.short || removed.stat);
    bannerCls = 'text-cyan-200';
  } else if (orb === 'divine') {
    if (it.rarity === 'unique' && it.fx === 'mageblood') rollMagebloodLegacies(it);
    if (it.rarity === 'unique' && it.fx === 'eternity') rollEternityCaps(it);
    if (it.rarity === 'unique' && it.rollRanges) {
      Object.entries(it.rollRanges).forEach(([k, [mn, mx]]: [string, any]) => {
        it.stats[k] = mn + Math.floor(Math.random() * (mx - mn + 1));
      });
    } else {
      if (it.baseStat) it.baseStat.val = it.baseStat.min + Math.floor(Math.random() * (it.baseStat.max - it.baseStat.min + 1));
      (it.mods || []).forEach(m => {
        if (m && !m.fractured) m.val = m.min + Math.floor(Math.random() * (m.max - m.min + 1));
      });
      rebuildItemStats(it);
    }
  } else if (orb === 'fracturing') {
    const fIdx = Math.floor(Math.random() * it.mods.length);
    it.mods[fIdx].fractured = true;
    it.fractured = true;
    fracturedMod = it.mods[fIdx];
    const meta = STAT_META[fracturedMod.stat];
    bannerText = `✴️ FRACTURED: +${fracturedMod.val}${meta?.unit || ''} ${meta?.short || fracturedMod.stat} is permanently locked!`;
    bannerCls = 'text-amber-300';
  } else if (orb === 'vaal') {
    it.corrupted = true;
    const outcome = VAAL_OUTCOMES[Math.floor(Math.random() * VAAL_OUTCOMES.length)];
    vaalOutcome = outcome;
    if (outcome === 'implicit') {
      const imp = rollVaalImplicit(it.slot);
      if (!Array.isArray(it.implicits)) it.implicits = [];
      const nonSeqIdx = it.implicits.findIndex(x => x && !x.sequence);
      if (nonSeqIdx >= 0) it.implicits[nonSeqIdx] = imp;
      else it.implicits.push(imp);
      if (it.fx === 'lone_walkers_boots') {
        it.grantedAuraLvl = Math.max(it.grantedAuraLvl || 20, 20 + Math.floor(Math.random() * 6));
      }
      const meta = STAT_META[imp.stat];
      bannerText = `🔴 VAAL CORRUPTION: +${imp.val}${meta?.unit || ''} ${meta?.short || imp.stat}!`;
      bannerCls = 'text-red-300';
    } else if (outcome === 'brick') {
      it.bricked = true;
      bannerText = `🔴 VAAL CORRUPTION: ${it.name} was BRICKED and is now Unusable!`;
      bannerCls = 'text-rose-400';
    } else {
      if (it.fx === 'lone_walkers_boots') {
        it.grantedAuraLvl = Math.max(it.grantedAuraLvl || 20, 20 + Math.floor(Math.random() * 6));
      }
      bannerText = `🔴 VAAL CORRUPTION: ${it.name} was Corrupted with no effect.`;
      bannerCls = 'text-slate-300';
    }
  } else if (orb === 'reflecting_mist') {
    const mult = Number((1.5 + Math.floor(Math.random() * 25) * 0.025).toFixed(3));
    const n = it.mods.length;
    const posCount = rollSkewedPositiveCount(n);
    const idxs = Array.from({ length: n }, (_, idx) => idx).sort(() => Math.random() - 0.5);
    const posSet = new Set(idxs.slice(0, posCount));
    const twin = cloneDroppedItem(it);
    twin.foreseeing = null;
    delete twin.desecratedPending;
    const origMods = it.mods.map(m => ({ ...m }));
    it.mods = origMods.map((m, idx) => {
      const mag = m.val === 0 ? 0 : Math.max(1, Math.floor(Math.abs(m.val) * mult));
      const sign = posSet.has(idx) ? 1 : -1;
      const newVal = sign * mag;
      return { ...m, val: newVal, min: newVal, max: newVal };
    });
    twin.mods = origMods.map((m, idx) => {
      const mag = m.val === 0 ? 0 : Math.max(1, Math.floor(Math.abs(m.val) * mult));
      const sign = posSet.has(idx) ? -1 : 1;
      const newVal = sign * mag;
      return { ...m, val: newVal, min: newVal, max: newVal };
    });
    it.mirrored = true;
    it.reflectedMult = mult;
    twin.mirrored = true;
    twin.reflectedMult = mult;
    twin.name = `${twin.name} (Reflection)`;
    rebuildItemStats(it);
    rebuildItemStats(twin);
    bannerText = `🪞 REFLECTING MIST (${mult.toFixed(2)}×): Created 2 opposite Mirrored Halves!`;
    bannerCls = 'text-sky-300';
    return { ok: true, bannerText, bannerCls, reflectedTwin: twin };
  } else if (orb === 'volatile_vaal') {
    if (Math.random() < 0.50) {
      it.destroyed = true;
      bannerText = `🩸 VOLATILE VAAL ORB DESTROYED ${it.name}!`;
      bannerCls = 'text-rose-400';
      return { ok: true, bannerText, bannerCls, volatileDestroyed: true };
    }
    it.corrupted = true;
    it.volatileCorrupted = true;
    normalizeItem(it);
    if (it.fx === 'mageblood') rollMagebloodLegacies(it);
    if (it.fx === 'eternity') rollEternityCaps(it);
    Object.keys(it.stats || {}).forEach(k => {
      const rawVal = it.stats[k];
      if (typeof rawVal !== 'number') return;
      const rr = it.rollRanges?.[k];
      const divinedVal = (Array.isArray(rr) && typeof rr[0] === 'number' && typeof rr[1] === 'number')
        ? (rr[0] + Math.floor(Math.random() * (rr[1] - rr[0] + 1)))
        : rawVal;
      const volMult = 0.78 + Math.floor(Math.random() * 45) * 0.01;
      it.stats[k] = Math.round(divinedVal * volMult);
    });
    bannerText = `🩸 VOLATILE CORRUPTION SUCCEEDED on ${it.name}!`;
    bannerCls = 'text-orange-300';
    return { ok: true, bannerText, bannerCls, volatileDestroyed: false };
  } else {
    return { ok: false };
  }
  return { ok: true, bannerText, bannerCls, vaalOutcome, fracturedMod };
}

export function getHinekoraPreview(it, orb) {
  if (!it || !it.foreseeing || !HINEKORA_PREVIEW_ORBS.includes(orb) || !canApplyOrbToItem(it, orb)) return null;
  if (!it.foreseeing.previews) it.foreseeing.previews = {};
  if (it.foreseeing.previews[orb]) return it.foreseeing.previews[orb];
  const clone = cloneDroppedItem(it);
  clone.uid = it.uid;
  clone.foreseeing = null;
  const origRandom = Math.random;
  Math.random = makeSeededRng((it.foreseeing.seed ^ hashStr32(orb)) >>> 0);
  let res;
  try {
    res = applyOrbMutation(clone, orb);
  } finally {
    Math.random = origRandom;
  }
  if (!res || !res.ok) return null;
  const preview = {
    orb,
    outcomeItem: clone,
    bannerText: res.bannerText || null,
    bannerCls: res.bannerCls || 'text-amber-300',
    vaalOutcome: res.vaalOutcome || null,
    fracturedMod: res.fracturedMod || null,
    reflectedTwin: res.reflectedTwin || null,
    volatileDestroyed: !!res.volatileDestroyed
  };
  it.foreseeing.previews[orb] = preview;
  return preview;
}

export function applyForeseenSnapshot(it, outcomeItem) {
  const snap = cloneDroppedItem(outcomeItem);
  it.rarity = snap.rarity;
  it.name = snap.name;
  it.baseStat = snap.baseStat || null;
  it.mods = Array.isArray(snap.mods) ? snap.mods : [];
  it.implicits = Array.isArray(snap.implicits) ? snap.implicits : [];
  it.corrupted = !!snap.corrupted;
  it.volatileCorrupted = !!snap.volatileCorrupted;
  it.mirrored = !!snap.mirrored;
  if (typeof snap.reflectedMult === 'number') it.reflectedMult = snap.reflectedMult;
  it.bricked = !!snap.bricked;
  it.fractured = isItemFractured(snap);
  it.stats = snap.stats || {};
  if (snap.desecratedMod) it.desecratedMod = snap.desecratedMod;
  else delete it.desecratedMod;
  if (snap.desecratedPending) it.desecratedPending = snap.desecratedPending;
  else delete it.desecratedPending;
  if (snap.legacies) it.legacies = snap.legacies;
  if (typeof snap.legacyDupPct === 'number') it.legacyDupPct = snap.legacyDupPct;
  if (snap.eternityCaps) it.eternityCaps = { ...snap.eternityCaps };
  if (snap.grantedAuraId) it.grantedAuraId = snap.grantedAuraId;
  if (typeof snap.grantedAuraLvl === 'number') it.grantedAuraLvl = snap.grantedAuraLvl;
}

export function craftItem(orb) {
  const it = getCraftTargetItem();
  if (!it || (state.currencies[orb] || 0) < 1) return false;
  normalizeItem(it);
  if (it.mirrored) return false;

  if (orb === 'mirror') {
    if (!canApplyOrbToItem(it, 'mirror')) return false;
    state.currencies.mirror--;
    const copy = cloneDroppedItem(it);
    copy.mirrored = true;
    copy.foreseeing = null;
    delete copy.desecratedPending;
    state.inventory.push(copy);
    runtime.vaalConfirmPending = false;
    showLootBanner(`🪞 MIRROR OF KALANDRA: Created a Mirrored duplicate of ${it.name}!`, 'text-sky-200');
    audio.playItemUse();
    hideTooltip(); updateHUD(); renderInvModal(); saveGame();
    return true;
  }

  if (it.corrupted) return false;

  if (orb === 'hinekora') {
    if (!canApplyOrbToItem(it, 'hinekora')) return false;
    state.currencies.hinekora--;
    it.foreseeing = { seed: (Math.floor(Math.random() * 0x7fffffff) || 1), previews: {} };
    runtime.hinekoraSelectedOrb = null;
    runtime.vaalConfirmPending = false;
    showLootBanner(`🔮 HINEKORA'S LOCK: ${it.name} is now Foreseeing! Hover it in the Foresight Window.`, 'text-fuchsia-300');
    audio.playItemUse(CURRENCIES.hinekora.tier);
    hideTooltip(); updateHUD(); renderInvModal(); saveGame();
    return true;
  }

  if (orb === 'reflecting_mist') {
    if (!canApplyOrbToItem(it, 'reflecting_mist')) return false;
    if ((state.inventory?.length || 0) >= inventoryCapacity()) {
      showLootBanner('Need at least 1 free inventory slot to hold both reflected halves.', 'text-amber-300');
      return false;
    }
  }

  if (!canApplyOrbToItem(it, orb)) return false;
  let bannerText = null, bannerCls = 'text-amber-300';
  let reflectedTwin: any = null;
  let volatileDestroyed = false;
  if (it.foreseeing) {
    const prev = getHinekoraPreview(it, orb);
    if (!prev) return false;
    state.currencies[orb]--;
    volatileDestroyed = !!prev.volatileDestroyed;
    reflectedTwin = prev.reflectedTwin ? cloneDroppedItem(prev.reflectedTwin) : null;
    if (!volatileDestroyed) applyForeseenSnapshot(it, prev.outcomeItem);
    it.foreseeing = null;
    runtime.hinekoraSelectedOrb = null;
    bannerText = prev.bannerText;
    bannerCls = prev.bannerCls;
  } else {
    state.currencies[orb]--;
    const res = applyOrbMutation(it, orb);
    if (!res || !res.ok) return false;
    bannerText = res.bannerText;
    bannerCls = res.bannerCls;
    reflectedTwin = res.reflectedTwin || null;
    volatileDestroyed = !!res.volatileDestroyed;
  }

  if (orb === 'reflecting_mist' && reflectedTwin) {
    state.inventory.push(reflectedTwin);
  }
  if (orb === 'volatile_vaal' && volatileDestroyed) {
    if (runtime.craftTarget?.loc === 'eq') {
      state.equipped[runtime.craftTarget.key] = null;
    } else if (runtime.craftTarget?.loc === 'inv') {
      state.inventory.splice(Number(runtime.craftTarget.key), 1);
    } else {
      const eqSlot = EQUIP_SLOTS.find(s => state.equipped?.[s] === it);
      if (eqSlot) state.equipped[eqSlot] = null;
      else {
        const invIdx = state.inventory.indexOf(it);
        if (invIdx >= 0) state.inventory.splice(invIdx, 1);
      }
    }
    runtime.craftTarget = null;
    runtime.craftOpen = false;
  }
  if (orb === 'vaal' && it.bricked) {
    const eqSlot = (runtime.craftTarget?.loc === 'eq' && state.equipped?.[runtime.craftTarget.key] === it)
      ? runtime.craftTarget.key
      : EQUIP_SLOTS.find(s => state.equipped?.[s] === it);
    if (eqSlot) {
      state.equipped[eqSlot] = null;
      state.inventory.push(it);
      runtime.craftTarget = { loc: 'inv', key: state.inventory.length - 1 };
    }
  }
  if (bannerText) showLootBanner(bannerText, bannerCls);
  runtime.vaalConfirmPending = false;
  runtime.volatileConfirmPending = false;
  if (orb === 'reflecting_mist') audio?.playMirrorReflect?.();
  else if (orb === 'volatile_vaal') {
    if (volatileDestroyed) audio?.playVolatileDestroy?.();
    else audio?.playVolatileSuccess?.();
  } else {
    audio.playItemUse(CURRENCIES[orb].tier);
  }
  hideTooltip(); updateHUD(); renderInvModal(); saveGame();
  return true;
}

export function selectHinekoraOrb(orb) {
  const it = getCraftTargetItem();
  if (!it || !it.foreseeing || !canApplyOrbToItem(it, orb)) return false;
  runtime.hinekoraSelectedOrb = orb;
  renderCraftBench();
  return true;
}

export function showHinekoraPreviewTooltip(e) {
  const it = getCraftTargetItem();
  const orb = runtime.hinekoraSelectedOrb;
  if (!it || !it.foreseeing || !orb) return;
  const prev = getHinekoraPreview(it, orb);
  if (!prev) return;
  const box = document.getElementById('itemTooltip');
  const curOrb = CURRENCIES[orb];
  let html = renderItemCardHtml(it, { badgeLabel: 'CURRENT ITEM (FORESEEING)', showRollRanges: true });
  html += renderItemCardHtml(prev.outcomeItem, {
    badgeLabel: `🔮 FORESEEN OUTCOME (${curOrb.icon} ${curOrb.name})`,
    compareTo: it,
    showRollRanges: true,
    hint: prev.vaalOutcome === 'brick' ? '⚠️ Warning: Vaal Orb will BRICK this item!' : 'Hinekora Foresight — leave or switch orbs safely'
  });
  box.innerHTML = html;
  box.classList.remove('hidden');
  positionTooltip(e);
}

export function applyHinekoraSelectedOrb() {
  const orb = runtime.hinekoraSelectedOrb;
  if (!orb) return false;
  return craftItem(orb);
}

export function requestVaalConfirm() {
  const it = getCraftTargetItem();
  if (!it) return false;
  normalizeItem(it);
  if (it.corrupted || (state.currencies?.vaal || 0) < 1) return false;
  runtime.vaalConfirmPending = true;
  renderCraftBench();
  return true;
}

export function cancelVaalConfirm() {
  runtime.vaalConfirmPending = false;
  renderCraftBench();
}

export function confirmVaalCraft() {
  runtime.vaalConfirmPending = false;
  return craftItem('vaal');
}

export function requestVolatileConfirm() {
  const it = getCraftTargetItem();
  if (!it) return false;
  normalizeItem(it);
  if (!canApplyOrbToItem(it, 'volatile_vaal') || (state.currencies?.volatile_vaal || 0) < 1) return false;
  runtime.vaalConfirmPending = false;
  runtime.volatileConfirmPending = true;
  renderCraftBench();
  return true;
}

export function cancelVolatileConfirm() {
  runtime.volatileConfirmPending = false;
  renderCraftBench();
}

export function confirmVolatileCraft() {
  runtime.volatileConfirmPending = false;
  return craftItem('volatile_vaal');
}

function ancientMinimum({ min, max }: { min: number; max: number }) {
  return Math.min(max, Math.ceil((min + max) * 0.52));
}

export function rollDesecratedChoices(it, isAncient = false) {
  const existingStats = new Set([it.baseStat?.stat, ...(it.mods || []).map(m => m.stat)]);
  let pool = DESECRATED_MOD_POOL.filter(m => !existingStats.has(m.stat));
  if (pool.length < 3) pool = [...DESECRATED_MOD_POOL];
  const picked = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
  return picked.map(tpl => {
    const min = isAncient ? ancientMinimum(tpl) : tpl.min;
    const max = tpl.max;
    const val = min + Math.floor(Math.random() * (max - min + 1));
    return { stat: tpl.stat, min, max, val, desecrated: true, title: tpl.label };
  });
}

export function desecrateItem(useAncient = false) {
  const it = getCraftTargetItem();
  if (!it) return false;
  normalizeItem(it);
  if (it.corrupted || it.mirrored || it.rarity !== 'rare' || it.desecratedMod || it.mods?.some(m => m && m.desecrated) || it.desecratedPending) return false;
  const eligIndices = Array.isArray(it.mods) ? it.mods.map((m, i) => (m && !m.fractured) ? i : -1).filter(i => i >= 0) : [];
  if (!eligIndices.length) return false;
  const curKey = useAncient ? 'ancient_bone' : 'abyss_bone';
  if ((state.currencies?.[curKey] || 0) < 1) return false;
  state.currencies[curKey]--;
  const remIdx = eligIndices[Math.floor(Math.random() * eligIndices.length)];
  const [removed] = it.mods.splice(remIdx, 1);
  it.foreseeing = null;
  runtime.hinekoraSelectedOrb = null;
  it.desecratedPending = {
    isAncient: !!useAncient,
    replacedIdx: remIdx,
    replacedStat: removed.stat,
    replacedVal: removed.val,
    choices: rollDesecratedChoices(it, !!useAncient)
  };
  rebuildItemStats(it);
  audio?.playAbyssCrack?.();
  audio?.playItemUse(4);
  showLootBanner(`🦴 DESECRATED (Replaced +${removed.val} ${STAT_META[removed.stat]?.short || removed.stat})! Reveal 1 of 3 at Well of Souls.`, 'text-emerald-300');
  updateHUD(); renderInvModal(); saveGame();
  return true;
}

export function rerollDesecratedChoices() {
  const it = getCraftTargetItem();
  if (!it || it.corrupted || it.mirrored || !it.desecratedPending || (state.currencies?.abyss_omen || 0) < 1) return false;
  state.currencies.abyss_omen--;
  it.desecratedPending.choices = rollDesecratedChoices(it, !!it.desecratedPending.isAncient);
  it.desecratedPending.echoed = true;
  audio?.playItemUse(4);
  showLootBanner('🌘 OMEN OF ABYSSAL ECHOES: Revealed choices rerolled!', 'text-teal-300');
  updateHUD(); renderInvModal(); saveGame();
  return true;
}

export function revealDesecratedMod(choiceIdx = 0) {
  const it = getCraftTargetItem();
  if (!it || it.corrupted || it.mirrored || !it.desecratedPending || !Array.isArray(it.desecratedPending.choices)) return false;
  const chosen = it.desecratedPending.choices[choiceIdx];
  if (!chosen) return false;
  const committed = { ...chosen, desecrated: true };
  if (!Array.isArray(it.mods)) it.mods = [];
  if (!it.desecratedPending.replacedStat && it.mods.length > 0) {
    const nonDescIdx = it.mods.findIndex(m => m && !m.desecrated);
    if (nonDescIdx >= 0) it.mods.splice(nonDescIdx, 1);
  }
  const insIdx = Number.isInteger(it.desecratedPending.replacedIdx)
    ? Math.max(0, Math.min(it.desecratedPending.replacedIdx, it.mods.length))
    : it.mods.length;
  it.mods.splice(insIdx, 0, committed);
  it.desecratedMod = committed;
  delete it.desecratedPending;
  rebuildItemStats(it);
  audio?.playItemUse(5);
  showLootBanner(`✨ WELL OF SOULS: Revealed +${committed.val} ${STAT_META[committed.stat]?.short || committed.stat}!`, 'text-emerald-300');
  updateHUD(); renderInvModal(); saveGame();
  return true;
}

type ModifierRange = { stat: string; min: number; max: number; note?: string };

function modifierSection(title: string, color: string, rows: ModifierRange[]) {
  if (!rows.length) return '';
  return `<section class="bg-black/50 border border-slate-800 rounded-lg p-2.5">
    <h4 class="text-xs font-bold uppercase tracking-wider mb-2 ${color}">${title}</h4>
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
      ${rows.map(({ stat, min, max, note }) => {
        const meta = STAT_META[stat];
        const range = min === max ? min : min + '–' + max;
        return `<div class="px-2 py-1.5 rounded bg-black/65 border border-slate-800/90 flex items-center justify-between gap-2 text-[11px]">
          <span class="text-slate-200"><b class="${color}">+${range}${meta?.unit || ''}</b> ${meta?.label || stat}</span>
          ${note ? `<span class="font-mono text-[10px] text-slate-400 shrink-0">${note}</span>` : ''}
        </div>`;
      }).join('')}
    </div>
  </section>`;
}

export function openModifierIndex() {
  const it = getCraftTargetItem();
  if (!runtime.craftOpen || it?.rarity !== 'rare') return;
  const dialog = document.getElementById('modifierIndex') as HTMLDialogElement;
  const list = document.getElementById('modifierIndexList');
  const ilvl = it.ilvl || Math.max(1, state.level || 1);
  document.getElementById('modifierIndexItem').textContent =
    `${it.name} · ${getDisplaySlotName(it.slot)} · iLvl ${ilvl}${it.corrupted || it.mirrored ? ' · Crafting locked' : ''}`;

  const mods = it.mods || [];
  const locked = mods.filter(m => m.fractured);
  const excluded = [it.baseStat?.stat, ...locked.map(m => m.stat)].filter(Boolean);
  const affixes = getAffixPool(it.slot, excluded).map(tpl => ({
    ...getAffixRange(tpl, ilvl),
    note: mods.some(m => m.stat === tpl.stat) ? 'On item' : ''
  }));
  const bones = DESECRATED_MOD_POOL.filter(m => !excluded.includes(m.stat));
  list.innerHTML = [
    modifierSection('Base stat · Divine Orb', 'text-slate-300', it.baseStat ? [{ stat: it.baseStat.stat, min: it.baseStat.min, max: it.baseStat.max }] : []),
    modifierSection('Fractured · Locked', 'text-amber-300', locked.map(m => ({ stat: m.stat, min: m.val, max: m.val }))),
    modifierSection('Rare affixes · Chaos rerolls, Exalted adds a missing stat', 'text-cyan-300', affixes),
    modifierSection('Desecrated · Preserved Bone', 'text-emerald-300', bones),
    modifierSection('Desecrated · Ancient Bone', 'text-teal-300', bones.map(m => ({ ...m, min: ancientMinimum(m) }))),
    modifierSection('Corruption implicits · Vaal Orb', 'text-rose-300', getVaalPool(it.slot))
  ].join('');
  dialog.showModal();
  list.scrollTop = 0;
}

export function renderCraftBench() {
  const drawer = document.getElementById('craftDrawer');
  const box = document.getElementById('craftBenchPanel');
  if (!box) return;
  const it = getCraftTargetItem();
  const c = state.currencies || {};
  if (!runtime.craftOpen || !it) {
    if (drawer) drawer.classList.add('hidden');
    if (!it) runtime.craftOpen = false;
    box.innerHTML = `<div class="text-[11px] text-slate-400 italic py-2">Click <b>🔨</b> on any equipped or backpack item to forge/reroll modifiers.</div>`;
    return;
  }
  if (drawer) drawer.classList.remove('hidden');
  normalizeItem(it);
  const isCorrupted = !!it.corrupted;
  const isMirrored = !!it.mirrored;
  const isLocked = isCorrupted || isMirrored;
  const hasDesecrated = Boolean(it.desecratedMod || it.mods?.some(m => m && m.desecrated));
  const modCount = it.rarity === 'unique' ? Object.keys(it.stats || {}).length : ((it.mods?.length || 0) + (it.desecratedPending ? 1 : 0));
  const canTrans = !isLocked && canApplyOrbToItem(it, 'transmute') && (c.transmute || 0) >= 1;
  const canAlch  = !isLocked && canApplyOrbToItem(it, 'alchemy')   && (c.alchemy || 0) >= 1;
  const canScour = !isLocked && canApplyOrbToItem(it, 'scouring')  && (c.scouring || 0) >= 1;
  const canChaos = !isLocked && canApplyOrbToItem(it, 'chaos')     && (c.chaos || 0) >= 1;
  const canEx    = !isLocked && canApplyOrbToItem(it, 'exalted')   && (c.exalted || 0) >= 1;
  const canAnnul = !isLocked && canApplyOrbToItem(it, 'annulment') && c.annulment > 0;
  const canDiv   = !isLocked && canApplyOrbToItem(it, 'divine')    && (c.divine || 0) >= 1;
  const canFrac  = !isLocked && canApplyOrbToItem(it, 'fracturing')&& (c.fracturing || 0) >= 1;
  const canMist  = !isLocked && canApplyOrbToItem(it, 'reflecting_mist') && (c.reflecting_mist || 0) >= 1;
  const canVolV  = !isLocked && canApplyOrbToItem(it, 'volatile_vaal') && (c.volatile_vaal || 0) >= 1;
  const canLock  = !isLocked && canApplyOrbToItem(it, 'hinekora')  && (c.hinekora || 0) >= 1;
  const canVaal  = !isLocked && canApplyOrbToItem(it, 'vaal')      && (c.vaal || 0) >= 1;
  const canMir   = !isMirrored && canApplyOrbToItem(it, 'mirror')    && (c.mirror || 0) >= 1;
  if (!canVaal) runtime.vaalConfirmPending = false;
  if (!canVolV) runtime.volatileConfirmPending = false;
  const transLabel = it.rarity === 'magic' ? (modCount < 2 ? '🔷 Aug' : '🔷 Reroll') : '🔷 Trans';
  const transTip = it.rarity === 'magic' ? (modCount < 2 ? 'Add a 2nd Magic modifier' : 'Reroll Magic modifiers') : 'Upgrade Normal to Magic (1-2 mods)';
  const alchLabel = it.rarity === 'magic' ? '🟠 → Rare' : '🟠 Alch';
  const alchTip = it.rarity === 'magic' ? 'Upgrade Magic to Rare, keeping existing mods and adding +2 modifiers' : 'Upgrade Normal to Rare (4-5 mods)';
  const implicitListHtml = (it.implicits || []).length
    ? (it.implicits.map(imp => {
        const meta = STAT_META[imp.stat];
        const unit = meta?.unit || '';
        const sign = imp.val > 0 ? '+' : '';
        return `<div class="flex items-baseline justify-between gap-2 text-red-300 font-semibold"><span>• ${sign}${imp.val}${unit} ${meta?.label || imp.stat}</span>${formatRollRangeBadge(imp.min, imp.max, unit)}</div>`;
      }).join('') + '<div class="poe-divider"></div>')
    : '';
  const pendingRowHtml = it.desecratedPending
    ? `<div class="text-emerald-300/90 italic">• [Desecrated Slot] Replaces +${it.desecratedPending.replacedVal || '?'} ${STAT_META[it.desecratedPending.replacedStat]?.short || it.desecratedPending.replacedStat || 'Mod'}</div>`
    : '';
  let explicitListHtml = '';
  if (it.rarity === 'unique') {
    const showVolatilePreview = !!(runtime.volatileConfirmPending && canVolV);
    explicitListHtml = Object.entries(it.stats || {}).filter(([, v]) => v).map(([k, v]) => {
      const meta = STAT_META[k];
      const unit = meta?.unit || '';
      const rr = it.rollRanges?.[k];
      const isOvercapped = !!(it.volatileCorrupted && Array.isArray(rr) && typeof rr[1] === 'number' && Number(v) > rr[1]);
      const rangeBadge = showVolatilePreview && Array.isArray(rr) && typeof rr[0] === 'number' && typeof rr[1] === 'number'
        ? `<span class="text-[9.5px] font-mono text-orange-400 font-bold shrink-0">(${Math.round(rr[0] * 0.78)}–${Math.round(rr[1] * 1.22)}${unit})</span>`
        : showVolatilePreview
        ? `<span class="text-[9.5px] font-mono text-orange-400 font-bold shrink-0">(${Math.round(Number(v) * 0.78)}–${Math.round(Number(v) * 1.22)}${unit})</span>`
        : formatRollRangeBadge(rr?.[0], rr?.[1], unit);
      return `<div class="flex items-baseline justify-between gap-2 ${isOvercapped ? 'text-orange-400 font-bold' : showVolatilePreview ? 'text-orange-200' : 'text-amber-100'}">
        <span>• ${Number(v) > 0 ? '+' : ''}${v}${unit} ${meta?.label || k}</span>
        ${rangeBadge}
      </div>`;
    }).join('') + (it.fx === 'mageblood' ? renderMagebloodLegacyHtml(it, false, true) : '') + (it.fx === 'eternity' ? renderEternityModsHtml(it, false, true) : '') + (it.fx === 'lone_walkers_boots' ? renderLoneWalkerHtml(it) : '');
  } else {
    const modRows = (it.mods || []).map(m => {
      const isFrac = !!m.fractured;
      const isDesc = !!m.desecrated;
      const meta = STAT_META[m.stat];
      const unit = meta?.unit || '';
      const rowCls = isFrac ? 'text-amber-300 font-semibold' : isDesc ? 'text-emerald-300 font-semibold' : 'text-blue-200';
      const tags = [
        isFrac ? '<span class="text-[9px] px-1 rounded bg-amber-950/85 border border-amber-400/70 text-amber-300">Fractured</span>' : '',
        isDesc ? '<span class="text-[9px] px-1 rounded bg-emerald-950/90 border border-emerald-500/50 text-emerald-300">Desecrated</span>' : ''
      ].filter(Boolean).join('');
      const rightBadges = `<span class="shrink-0 flex items-center gap-1">${tags}${formatRollRangeBadge(m.min, m.max, unit)}</span>`;
      return `<div class="flex items-baseline justify-between gap-2 ${rowCls}"><span>• ${m.val > 0 ? '+' : ''}${m.val}${unit} ${meta?.label || m.stat}</span>${rightBadges}</div>`;
    });
    if (pendingRowHtml) {
      const pIdx = Number.isInteger(it.desecratedPending.replacedIdx) ? Math.max(0, Math.min(it.desecratedPending.replacedIdx, modRows.length)) : modRows.length;
      modRows.splice(pIdx, 0, pendingRowHtml);
    }
    const baseUnit = it.baseStat ? (STAT_META[it.baseStat.stat]?.unit || '') : '';
    const baseRow = it.baseStat ? `<div class="flex items-baseline justify-between gap-2 text-slate-200 font-semibold"><span>• ${it.baseStat.val > 0 ? '+' : ''}${it.baseStat.val}${baseUnit} ${STAT_META[it.baseStat.stat]?.label || it.baseStat.stat}</span>${formatRollRangeBadge(it.baseStat.min, it.baseStat.max, baseUnit)}</div>` : '';
    explicitListHtml = baseRow + modRows.join('');
  }
  const modListHtml = implicitListHtml + explicitListHtml;
  const hasNonFracMod = Array.isArray(it.mods) && it.mods.some(m => m && !m.fractured);
  const canBone = !isLocked && it.rarity === 'rare' && !hasDesecrated && !it.desecratedPending && hasNonFracMod && (c.abyss_bone || 0) >= 1;
  const canAncBone = !isLocked && it.rarity === 'rare' && !hasDesecrated && !it.desecratedPending && hasNonFracMod && (c.ancient_bone || 0) >= 1;
  const canOmen = !isLocked && !!(it.desecratedPending && (c.abyss_omen || 0) >= 1);
  const revealedMod = it.mods?.find(m => m && m.desecrated) || it.desecratedMod;
  const wellHtml = it.rarity === 'rare' ? `
    <div class="mt-2 pt-2 border-t border-emerald-500/30 space-y-1.5">
      <div class="flex items-center justify-between text-[10px]">
        <span class="font-bold text-emerald-300">🟢 Well of Souls (Replaces 1 Mod)</span>
        <span class="font-mono text-lime-200">🦴${c.abyss_bone||0} • 💀${c.ancient_bone||0} • 🌘${c.abyss_omen||0}</span>
      </div>
      ${revealedMod ? `<div class="flex items-baseline justify-between gap-2 text-[10px] text-emerald-300/90"><span>✓ Revealed: <b>+${revealedMod.val}${STAT_META[revealedMod.stat]?.unit||''} ${STAT_META[revealedMod.stat]?.short||revealedMod.stat}</b></span>${formatRollRangeBadge(revealedMod.min, revealedMod.max, STAT_META[revealedMod.stat]?.unit || '')}</div>`
      : it.desecratedPending ? `<div class="space-y-1">
          <div class="flex items-center justify-between text-[10px] text-emerald-200">
            <span>Replaced +${it.desecratedPending.replacedVal} ${STAT_META[it.desecratedPending.replacedStat]?.short||it.desecratedPending.replacedStat} — Reveal 1 of 3:</span>
            <button data-action="reroll-desecrated" ${canOmen?'':'disabled'} class="arpg-btn rounded px-1.5 py-0.5 text-[9.5px] text-teal-300 font-bold">🌘 Omen Reroll (${c.abyss_omen||0})</button>
          </div>
          <div class="grid grid-cols-1 gap-1">
            ${(it.desecratedPending.choices||[]).map((ch, idx) => `<button data-action="reveal-desecrated" data-idx="${idx}" class="arpg-btn rounded px-2 py-1 text-left text-[10px] text-emerald-200 hover:border-emerald-400 flex items-baseline justify-between gap-2"><span>✨ [${ch.title||'Abyss'}] +${ch.val}${STAT_META[ch.stat]?.unit||''} ${STAT_META[ch.stat]?.label||ch.stat}</span>${formatRollRangeBadge(ch.min, ch.max, STAT_META[ch.stat]?.unit || '')}</button>`).join('')}
          </div>
        </div>`
      : `<div class="grid grid-cols-2 gap-1 text-[10px]">
          <button data-action="desecrate-item" data-ancient="0" ${canBone?'':'disabled'} title="Replaces 1 random modifier with an unrevealed Desecrated modifier" class="arpg-btn rounded py-1 font-semibold text-lime-300">🦴 Preserved Bone (${c.abyss_bone||0})</button>
          <button data-action="desecrate-item" data-ancient="1" ${canAncBone?'':'disabled'} title="Replaces 1 random modifier with a high-tier unrevealed Desecrated modifier" class="arpg-btn rounded py-1 font-semibold text-emerald-300">💀 Ancient Bone (${c.ancient_bone||0})</button>
        </div>`}
    </div>` : '';
  const craftTierTag = (it.rarity !== 'unique' && Number(it.lootTier || 1) >= 2)
    ? ` <span style="color:${LOOT_TIERS[it.lootTier].color}">T${it.lootTier}</span>`
    : '';
  let hinekoraWinHtml = '';
  if (!isLocked && it.foreseeing) {
    const validPreviewOrbs = HINEKORA_PREVIEW_ORBS.filter(o => canApplyOrbToItem(it, o));
    if (runtime.hinekoraSelectedOrb && !validPreviewOrbs.includes(runtime.hinekoraSelectedOrb)) {
      runtime.hinekoraSelectedOrb = null;
    }
    const selOrb = runtime.hinekoraSelectedOrb;
    const selPrev = selOrb ? getHinekoraPreview(it, selOrb) : null;
    const canApplySel = !!(selOrb && (c[selOrb] || 0) >= 1);
    const chipsHtml = validPreviewOrbs.map(o => {
      const cur = CURRENCIES[o];
      const activeCls = selOrb === o ? 'border-fuchsia-400 bg-fuchsia-950/80 text-fuchsia-200 ring-1 ring-fuchsia-400' : 'text-slate-300';
      return `<button data-action="select-hinekora-orb" data-id="${o}" class="arpg-btn rounded px-1.5 py-0.5 text-[9.5px] font-semibold ${activeCls}">${cur.icon} ${cur.name.replace('Orb of ','').replace(' Orb','')} (${c[o]||0})</button>`;
    }).join('');
    let previewSummaryHtml = '';
    if (selPrev) {
      const outIt = selPrev.outcomeItem;
      const outBaseLine = (outIt.rarity !== 'unique' && outIt.baseStat)
        ? `<div class="flex items-baseline justify-between gap-2 text-slate-200"><span>• ${outIt.baseStat.val > 0 ? '+' : ''}${outIt.baseStat.val}${STAT_META[outIt.baseStat.stat]?.unit || ''} ${STAT_META[outIt.baseStat.stat]?.short || STAT_META[outIt.baseStat.stat]?.label || outIt.baseStat.stat}</span>${formatRollRangeBadge(outIt.baseStat.min, outIt.baseStat.max, STAT_META[outIt.baseStat.stat]?.unit || '')}</div>`
        : '';
      const explicitLines = outIt.rarity === 'unique'
        ? (Object.entries(outIt.stats || {}).filter(([, v]) => v).map(([k, v]) => {
             const meta = STAT_META[k];
             const unit = meta?.unit || '';
             const rr = outIt.rollRanges?.[k];
             return `<div class="flex items-baseline justify-between gap-2 text-amber-200"><span>• ${Number(v) > 0 ? '+' : ''}${v}${unit} ${meta?.short || meta?.label || k}</span>${formatRollRangeBadge(rr?.[0], rr?.[1], unit)}</div>`;
           }).join('') +
           (outIt.fx === 'mageblood' ? renderMagebloodLegacyHtml(outIt, false, true) : '') +
           (outIt.fx === 'eternity' ? renderEternityModsHtml(outIt, false, true) : '') +
           (outIt.fx === 'lone_walkers_boots' ? renderLoneWalkerHtml(outIt) : ''))
        : outBaseLine + (outIt.mods || []).map(m => {
            const meta = STAT_META[m.stat];
            const unit = meta?.unit || '';
            return `<div class="flex items-baseline justify-between gap-2 ${m.fractured?'text-amber-300 font-semibold':'text-sky-200'}"><span>• +${m.val}${unit} ${meta?.short||m.stat}${m.fractured?' [Fractured]':''}</span>${formatRollRangeBadge(m.min, m.max, unit)}</div>`;
          }).join('');
      const modLines = (outIt.implicits || []).map(imp => {
        const meta = STAT_META[imp.stat];
        const unit = meta?.unit || '';
        return `<div class="flex items-baseline justify-between gap-2 text-red-300"><span>• +${imp.val}${unit} ${meta?.short||imp.stat} (Implicit)</span>${formatRollRangeBadge(imp.min, imp.max, unit)}</div>`;
      }).join('') + explicitLines;
      previewSummaryHtml = `
        <div class="bg-black/65 border border-fuchsia-500/40 rounded p-1.5 text-[10px] space-y-0.5">
          <div class="flex justify-between font-bold text-fuchsia-200">
            <span>Foreseen: ${outIt.name} (${outIt.rarity.toUpperCase()})</span>
            ${selPrev.volatileDestroyed ? '<span class="text-rose-400">DESTROYED</span>' : outIt.bricked ? '<span class="text-rose-400">BRICKED</span>' : outIt.mirrored ? `<span class="text-sky-300">MIRRORED (${Number(outIt.reflectedMult || 1).toFixed(2)}×)</span>` : outIt.corrupted ? '<span class="text-red-400">CORRUPTED</span>' : ''}
          </div>
          ${selPrev.volatileDestroyed ? '<div class="text-rose-300 font-semibold">⚠️ Warning: Volatile Vaal Orb will DESTROY this item!</div>' : (modLines || '<div class="text-slate-400 italic">No explicit modifiers</div>')}
        </div>
        <button data-action="apply-hinekora-orb" ${canApplySel?'':'disabled'} class="w-full arpg-btn rounded py-1 text-[10px] font-bold text-fuchsia-200 border-fuchsia-400/70">✨ Apply ${CURRENCIES[selOrb].icon} ${CURRENCIES[selOrb].name} (${c[selOrb]||0})</button>`;
    }
    hinekoraWinHtml = `
      <div id="hinekoraWindow" class="mt-2 p-2 rounded border border-fuchsia-500/70 bg-fuchsia-950/35 space-y-1.5">
        <div class="flex items-center justify-between text-[10px]">
          <span class="font-bold text-fuchsia-300">🔮 Hinekora's Foresight Window</span>
          <span class="px-1 rounded bg-fuchsia-950 border border-fuchsia-400/50 text-fuchsia-200 text-[9px]">Foreseeing</span>
        </div>
        <div class="text-[9.5px] text-slate-300">Select a currency below, then hover the foreseeing item to inspect its exact next outcome without spending anything:</div>
        <div class="flex flex-wrap gap-1">${chipsHtml}</div>
        <div data-tip="hinekora" class="cursor-help flex items-center gap-2 p-1.5 rounded border border-fuchsia-400/60 bg-black/70 hover:border-fuchsia-300">
          ${getItemIconHtml(it, 'w-8 h-8')}
          <div class="min-w-0 flex-1">
            <div class="text-[10px] font-bold text-fuchsia-200 truncate">${it.name}</div>
            <div class="text-[9.5px] text-fuchsia-300/85">${selOrb ? `Hover here to preview ${CURRENCIES[selOrb].icon} ${CURRENCIES[selOrb].name}` : 'Pick a currency above, then hover here'}</div>
          </div>
        </div>
        ${previewSummaryHtml}
      </div>`;
  }
  const vaalConfirmHtml = (runtime.vaalConfirmPending && canVaal) ? `
    <div class="mt-2 p-2 rounded border border-red-500/70 bg-red-950/55 space-y-1.5">
      <div class="text-[10.5px] font-bold text-red-300">🔴 Corrupt ${it.name}?</div>
      <div class="text-[10px] text-slate-200">This uses 1 Vaal Orb and cannot be undone (1/3 Implicit, 1/3 Bricked/Unusable, 1/3 No Effect).</div>
      <div class="grid grid-cols-2 gap-1.5 text-[10px]">
        <button data-action="confirm-vaal" class="arpg-btn rounded py-1 font-bold text-red-300 border-red-500/80">🔴 Corrupt Item</button>
        <button data-action="cancel-vaal" class="arpg-btn rounded py-1 font-semibold text-slate-300">Cancel</button>
      </div>
    </div>` : '';
  const volatileConfirmHtml = (runtime.volatileConfirmPending && canVolV) ? `
    <div class="mt-2 p-2 rounded border border-orange-500/75 bg-red-950/60 space-y-1.5">
      <div class="text-[10.5px] font-bold text-orange-300">🩸 Volatile Corrupt ${it.name}?</div>
      <div class="text-[10px] text-slate-200">50% chance to DESTROY this Unique, or 50% chance to Corrupt &amp; Over-roll all mods (0.78×–1.22×). Click again to confirm.</div>
      <div class="grid grid-cols-2 gap-1.5 text-[10px]">
        <button data-action="confirm-volatile" class="arpg-btn rounded py-1 font-bold text-orange-200 border-orange-500/85">🩸 Confirm Volatile</button>
        <button data-action="cancel-volatile" class="arpg-btn rounded py-1 font-semibold text-slate-300">Cancel</button>
      </div>
    </div>` : '';
  const lockedBannerHtml = isCorrupted
    ? `<div class="mt-1.5 text-[10px] font-bold text-red-400 uppercase tracking-wider">${it.volatileCorrupted ? 'CORRUPTED (VOLATILE)' : 'Corrupted'}${it.bricked ? ' • Unusable (Bricked)' : ''} — Cannot be modified by orbs</div>`
    : isMirrored
    ? `<div class="mt-1.5 text-[10px] font-bold text-sky-300 uppercase tracking-wider">🪞 Mirrored${it.reflectedMult ? ` (${Number(it.reflectedMult).toFixed(2)}×)` : ''} — Cannot be modified by currency</div>`
    : '';
  box.innerHTML = `
    <div class="flex items-center justify-between text-[10.5px] font-mono text-slate-300 uppercase">
      ${it.rarity === 'rare' ? '<button type="button" data-action="modifier-index" aria-haspopup="dialog" class="arpg-btn rounded px-2 py-1 text-xs text-amber-200">📖 Modifier Index</button>' : '<span>Rarity &amp; Affixes</span>'}
      <span>${it.rarity}${craftTierTag} • ${it.rarity==='unique'?'Unique':modCount+'/6 Mods'}</span>
    </div>
    <div class="flex items-center gap-2.5 bg-black/55 p-2.5 rounded-lg border border-slate-700/80">
      ${getItemIconHtml(it, 'w-12 h-12')}
      <div class="min-w-0 flex-1">
        <div class="font-bold text-sm truncate rarity-${it.rarity}">${it.name}</div>
        <div class="text-[10.5px] text-slate-400 uppercase">${getDisplaySlotName(it.slot)} • iLvl ${it.ilvl||1}${it.fractured ? ' • <span class="text-amber-300 font-bold">✴️ Fractured</span>' : ''}${it.foreseeing ? ' • <span class="text-fuchsia-300 font-bold">🔮 Foreseeing</span>' : ''}${isMirrored ? ' • <span class="text-sky-300 font-bold">🪞 Mirrored</span>' : ''}${isCorrupted ? ' • <span class="text-red-400 font-bold">Corrupted</span>' : ''}${it.bricked ? ' • <span class="text-rose-400 font-bold">Unusable</span>' : ''}</div>
      </div>
    </div>
    <div class="text-[11px] space-y-1 bg-black/40 p-2.5 rounded-lg border border-slate-800/80 max-h-56 overflow-y-auto">${modListHtml || '<div class="text-slate-500 italic">No modifiers</div>'}</div>
    <div class="grid grid-cols-3 gap-1.5 text-[10.5px]">
      <button data-action="craft-item" data-arg="transmute"  ${canTrans?'':'disabled'} title="${transTip}" class="arpg-btn rounded py-1.5 font-semibold text-blue-300">${transLabel} (${c.transmute||0})</button>
      <button data-action="craft-item" data-arg="alchemy"    ${canAlch?'':'disabled'}  title="${alchTip}" class="arpg-btn rounded py-1.5 font-semibold text-amber-300">${alchLabel} (${c.alchemy||0})</button>
      <button data-action="craft-item" data-arg="scouring"   ${canScour?'':'disabled'} title="Remove all non-fractured modifiers" class="arpg-btn rounded py-1.5 font-semibold text-slate-200">🔘 Scour (${c.scouring||0})</button>
      <button data-action="craft-item" data-arg="chaos"      ${canChaos?'':'disabled'} title="Reroll Rare modifiers (keeps Fractured)" class="arpg-btn rounded py-1.5 font-semibold text-yellow-300">🟡 Chaos (${c.chaos||0})</button>
      <button data-action="craft-item" data-arg="exalted"    ${canEx?'':'disabled'}    title="Add 1 modifier to Rare (up to 6)" class="arpg-btn rounded py-1.5 font-semibold text-rose-300">♦️ Exalt (${c.exalted||0})</button>
      <button data-action="craft-item" data-arg="annulment" ${canAnnul?'':'disabled'} title="Orb of Annulment: remove one random non-fractured modifier from a Magic or Rare item" class="arpg-btn rounded py-1.5 font-semibold text-cyan-200">&#9678; Annul (${c.annulment||0})</button>
      <button data-action="craft-item" data-arg="divine"     ${canDiv?'':'disabled'}   title="Reroll non-fractured modifier values" class="arpg-btn rounded py-1.5 font-semibold text-amber-100">✦ Divine (${c.divine||0})</button>
      <button data-action="craft-item" data-arg="fracturing"       ${canFrac?'':'disabled'}  title="Lock 1 modifier permanently in gold (Rare with 4+ mods)" class="arpg-btn rounded py-1.5 font-semibold text-amber-300 border-amber-500/50">✴️ Frac (${c.fracturing||0})</button>
      <button data-action="craft-item" data-arg="hinekora"         ${canLock?'':'disabled'}  title="Foresee the exact outcome of the next orb used" class="arpg-btn rounded py-1.5 font-semibold text-fuchsia-300 border-fuchsia-500/50">🔮 Lock (${c.hinekora||0})</button>
      <button data-action="request-vaal"                           ${canVaal?'':'disabled'}  title="Corrupt item unpredictably (irreversible)" class="arpg-btn rounded py-1.5 font-semibold text-red-400 border-red-500/50">🔴 Vaal (${c.vaal||0})</button>
      <button data-action="craft-item" data-arg="reflecting_mist"  ${canMist?'':'disabled'}  title="Reflect Rare Ring/Amulet at 1.50×–2.10× into 2 opposite Mirrored copies" class="arpg-btn rounded py-1.5 font-semibold text-sky-300 border-sky-400/50">🪞 Mist (${c.reflecting_mist||0})</button>
      <button data-action="request-volatile"                       ${canVolV?'':'disabled'}  title="50% Destroy Unique, 50% Corrupt + Divine & over-roll all mods (0.78×–1.22×)" class="arpg-btn rounded py-1.5 font-semibold text-orange-300 border-red-500/60">🩸 Volatile (${c.volatile_vaal||0})</button>
      <button data-action="craft-item" data-arg="mirror"           ${canMir?'':'disabled'}   title="Create an unmodifiable mirrored duplicate in your backpack" class="arpg-btn rounded py-1.5 font-semibold text-sky-200 border-sky-400/50">🪞 Mirror (${c.mirror||0})</button>
    </div>
    ${hinekoraWinHtml}
    ${vaalConfirmHtml}
    ${volatileConfirmHtml}
    ${lockedBannerHtml}
    ${wellHtml}`;
}
