import { benchRecipes, metaNames } from '../../data/bench';
import { applyBenchCraft, benchBlocked, craftLimit, protectingMod, recipeBlocked } from '../../state/bench';
import { jewelBones, jewelPool, themes } from '../../data/jewels';
import { fmtStats } from '../../data/passiveTree';
import { jewelDetails, boneText } from '../jewels';
import { gearBases } from '../gearBases';
import { energyCap, rollEnergy } from '../../data/energy';
import { affixPool, family } from '../../data/affixes';
import { armorById } from '../../data/armorBases';
import { weapons } from '../../data/weapons';
import { CURRENCIES, VAAL_OUTCOMES } from '../../data/currencies';

import { DESECRATED_MOD_POOL } from '../../data/leagues';

import { STAT_META, localDamageLabel } from '../../data/statsMeta';

import { EQUIP_SLOTS, rollEternityCaps, rollMagebloodLegacies } from '../../data/uniques';

import { cloneDroppedItem } from '../../engine/loot';

import { audio } from '../../render/audio';

import { rerollAuraMods } from '../../data/watchersEye';
import { emit } from '../../events';
import { addEssenceAffix, fillAffixes, getVaalPool, getDisplaySlotName, getItemIconHtml, isItemFractured, normalizeItem, rebuildItemStats, rollAffixValue, rollUniqueStats, rollVaalImplicit, uniqueWeaponLines } from '../../state/items';

import { saveGame } from '../../state/save';

import { inventoryCapacity } from '../../engine/ascendancy';
import { atlasOpen, currencyLevel, currencyOpen, unlockText } from '../../engine/campaign/progress';
import { runtime, state } from '../../state/store';

import { showLootBanner, updateHUD } from '../hud';

import { renderInvModal, refreshEquipmentEnergy } from './invModal';

import { foresightChanges, hideTooltip, positionTooltip, renderAffixGroups, renderEternityModsHtml, renderItemCardHtml, renderLoneWalkerHtml, renderMagebloodLegacyHtml, renderDefenseOverview, renderWeaponOverview } from '../tooltip';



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
  benchTab = 'prefix';
  selection = '';
  hideTooltip();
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

export const HINEKORA_PREVIEW_ORBS = ['energy_core', 'transmute', 'augmentation', 'alteration', 'essence', 'alchemy', 'regal', 'scouring', 'chaos', 'exalted', 'divine', 'annulment', 'fracturing', 'reflecting_mist', 'volatile_vaal', 'vaal', 'abyss_bone', 'ancient_bone'];

function isBone(orb: string) {
  return orb === 'abyss_bone' || orb === 'ancient_bone';
}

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

function canReplace(it, m) {
  return m && !m.fractured && !protectingMod(it,m.kind);
}

function canDivineMod(it, m) {
  return canReplace(it,m) && m.kind !== 'implicit' && !m.sequence &&
    (m.min < m.max || m.bonus?.min < m.bonus?.max);
}

function fractureCandidates(it) {
  return it.mods.filter(m => canReplace(it,m) && m.source !== 'crafted');
}

export function canApplyOrbToItem(it, orb) {
  if (!it || it.mirrored || it.fx==='voices') return false;
  if (it.slot === 'map' || (!it.slot && it.tier != null)) return false;
  if (it.jewel && (orb==='energy_core' || orb==='volatile_vaal')) return false;
  if (orb === 'mirror') return true;
  if (it.corrupted) return false;
  if (isBone(orb)) return it.rarity === 'rare' && !it.desecratedMod && !it.desecratedPending &&
    !it.mods?.some(m => m?.desecrated) && !!it.mods?.some(m => canReplace(it,m));
  if (orb === 'energy_core') return !it.bricked && (it.energy || 0) < energyCap(it);
  const modCount = it.rarity === 'unique'
    ? Object.keys(it.stats || {}).length
    : ((it.mods?.length || 0) + (it.desecratedPending ? 1 : 0));
  if (orb === 'transmute') return it.rarity === 'normal';
  if (orb === 'augmentation') return it.rarity === 'magic' && modCount < 2;
  if (orb === 'alteration') return it.rarity === 'magic' && !it.desecratedPending;
  if (orb === 'essence') return !it.jewel && (it.rarity === 'normal' || it.rarity === 'magic');
  if (orb === 'regal') return it.rarity === 'magic' && modCount < (it.jewel?4:6);
  if (orb === 'alchemy') return it.rarity === 'normal';
  if (orb === 'scouring') return it.rarity === 'magic' || it.rarity === 'rare';
  if (orb === 'chaos') return it.rarity === 'rare';
  if (orb === 'exalted') return it.rarity === 'rare' && modCount < (it.jewel?4:6);
  if (orb === 'annulment') return (it.rarity === 'magic' || it.rarity === 'rare') &&
    !it.desecratedPending && !!it.mods?.some(m => m && !m.fractured);
  if (orb === 'divine') {
    if (it.rarity === 'unique') return it.fx === 'mageblood' || it.fx === 'eternity' ||
      Object.values(it.rollRanges || {}).some(([min,max]: [number,number]) => min < max);
    return !!it.mods?.some(m => canDivineMod(it,m));
  }
  if (orb === 'fracturing') return it.rarity === 'rare' && !isItemFractured(it) && (it.mods?.length || 0) >= 4 && fractureCandidates(it).length > 0;
  if (orb === 'reflecting_mist') return it.rarity === 'rare' && isReflectingMistEligibleSlot(it.slot) &&
    !!it.mods?.some(m => canReplace(it,m) && !metaNames.has(m.stat));
  if (orb === 'volatile_vaal') return it.rarity === 'unique';
  if (orb === 'hinekora') return (it.rarity === 'magic' || it.rarity === 'rare' || it.rarity === 'unique') && !it.foreseeing;
  if (orb === 'vaal') return true;
  return false;
}

export function applyOrbMutation(it, orb) {
  if (!canApplyOrbToItem(it, orb)) return { ok: false };
  if (isBone(orb)) {
    const eligible = it.mods.map((m, i) => canReplace(it,m) ? i : -1).filter(i => i >= 0);
    const replacedIdx = eligible[Math.floor(Math.random() * eligible.length)];
    const [removed] = it.mods.splice(replacedIdx, 1);
    // Foresight fixes only the removed modifier. Roll the choices after payment.
    it.desecratedPending = {
      isAncient: orb === 'ancient_bone', replacedIdx,
      ...(it.jewel ? {kind:removed.kind} : {}),
      replacedStat: removed.stat, replacedVal: removed.val
    };
    rebuildItemStats(it);
    return { ok: true, bannerText: `\uE111 DESECRATED (Replaced +${removed.val} ${STAT_META[removed.stat]?.short || removed.stat})! Reveal 1 of 3 at Well of Souls.`, bannerCls: 'text-emerald-300' };
  }
  if (orb === 'energy_core') {
    it.energy = rollEnergy(energyCap(it));
    return { ok: true };
  }
  const baseMap = { jewel:it.baseName, weapon:'Blade', offhand:'Aegis', helm:'Crown', chest:'Plate', gloves:'Gauntlets', boots:'Greaves', belt:'Sash', ring:'Band', ring1:'Band', ring2:'Signet', amulet:'Talisman' };
  const pre = ['Fierce','Vampiric','Storm','Molten','Glacial','Blighted','Astral','Dread'];
  if (it.slot) normalizeItem(it);
  if (it.weaponType) baseMap.weapon = it.baseName || weapons[it.weaponType][0];
  if (armorById.has(it.baseId)) baseMap[it.slot] = it.baseName;
  else if (it.offhandType) baseMap.offhand = it.offhandType[0].toUpperCase()+it.offhandType.slice(1);
  let bannerText = null, bannerCls = 'text-amber-300', vaalOutcome = null, fracturedMod = null;

  if (orb === 'transmute' || orb === 'alchemy') {
    it.rarity = orb === 'alchemy' ? 'rare' : 'magic';
    it.mods = (it.mods || []).filter(m => m.fractured);
    fillAffixes(it,it.rarity === 'rare' ? (it.jewel?3+Math.floor(Math.random()*2):4+Math.floor(Math.random()*3)) : 1+Math.floor(Math.random()*2));
    it.name = pre[Math.floor(Math.random()*pre.length)]+' '+baseMap[it.slot];
    rebuildItemStats(it);
  } else if (orb === 'augmentation') {
    fillAffixes(it,(it.mods?.length || 0)+1);
    rebuildItemStats(it);
  } else if (orb === 'alteration') {
    it.mods = (it.mods || []).filter(m => !canReplace(it,m));
    fillAffixes(it,Math.min(2,Math.max(it.mods.length+1,1+Math.floor(Math.random()*2))));
    it.name = pre[Math.floor(Math.random()*pre.length)]+' '+baseMap[it.slot];
    rebuildItemStats(it);
  } else if (orb === 'essence') {
    it.rarity = 'rare';
    it.mods = (it.mods || []).filter(m => !canReplace(it,m));
    addEssenceAffix(it);
    fillAffixes(it,4+Math.floor(Math.random()*3));
    it.name = pre[Math.floor(Math.random()*pre.length)]+' '+baseMap[it.slot];
    rebuildItemStats(it);
  } else if (orb === 'scouring') {
    const kept = (it.mods || []).filter(m => !canReplace(it,m));
    it.mods = kept;
    if (!kept.some(m => m.desecrated)) delete it.desecratedMod;
    delete it.desecratedPending;
    if (kept.length === 0) {
      it.rarity = 'normal';
      it.name = it.baseName || `Iron ${baseMap[it.slot] || 'Gear'}`;
    } else if (kept.length === 1) {
      it.rarity = 'magic';
      it.name = kept[0].fractured ? `Fractured ${baseMap[it.slot] || 'Gear'}` : it.baseName || it.name;
    } else {
      it.rarity = 'rare';
    }
    it.fractured = isItemFractured(it);
    rebuildItemStats(it);
    bannerText = `\uE119 SCOURED: ${it.name} (${it.rarity.toUpperCase()}${kept.length ? `, ${kept.length} kept` : ''}).`;
    bannerCls = 'text-slate-200';
  } else if (orb === 'chaos') {
    const kept = (it.mods || []).filter(m => !canReplace(it,m));
    if (!kept.some(m => m.desecrated)) delete it.desecratedMod;
    delete it.desecratedPending;
    const cnt = Math.min(6, Math.max(kept.length + 1, 4 + Math.floor(Math.random() * 3)));
    it.mods = [...kept];
    fillAffixes(it,it.jewel?3+Math.floor(Math.random()*2):cnt);
    it.name = `${pre[Math.floor(Math.random()*pre.length)]} ${baseMap[it.slot] || 'Relic'}`;
    it.fractured = isItemFractured(it);
    rebuildItemStats(it);
  } else if (orb === 'exalted' || orb === 'regal') {
    it.rarity = 'rare';
    if (!Array.isArray(it.mods)) it.mods = [];
    fillAffixes(it,it.mods.length+1);
    rebuildItemStats(it);
  } else if (orb === 'annulment') {
    const eligible = it.mods.filter(m => m && !m.fractured);
    const target = eligible[Math.floor(Math.random() * eligible.length)];
    const removed = protectingMod(it,target.kind) || target;
    it.mods.splice(it.mods.indexOf(removed), 1);
    if (removed.desecrated) delete it.desecratedMod;
    rebuildItemStats(it);
    bannerText = 'Annulled ' + (metaNames.get(removed.stat) || localDamageLabel(it,removed.stat,removed.val,removed.damageMax) || STAT_META[removed.stat]?.short || removed.stat);
    bannerCls = 'text-cyan-200';
  } else if (orb === 'divine') {
    if (it.fx === 'mageblood') rollMagebloodLegacies(it);
    if (it.rarity === 'unique' && it.fx === 'eternity') rollEternityCaps(it);
    if (it.rarity === 'unique' && it.rollRanges) {
      rollUniqueStats(it.stats, it.rollRanges);
      if (it.auraMods) rerollAuraMods(it.auraMods);
    } else {
      (it.mods || []).forEach(m => {
        if (canDivineMod(it,m)) rollAffixValue(it,m);
      });
    }
    rebuildItemStats(it);
  } else if (orb === 'fracturing') {
    const candidates = fractureCandidates(it);
    fracturedMod = candidates[Math.floor(Math.random() * candidates.length)];
    fracturedMod.fractured = true;
    it.fractured = true;
    const meta = STAT_META[fracturedMod.stat];
    const label = localDamageLabel(it,fracturedMod.stat,fracturedMod.val,fracturedMod.damageMax)
      || `+${fracturedMod.val}${meta?.unit || ''} ${meta?.short || fracturedMod.stat}`;
    bannerText = `\uE100 FRACTURED: ${label} is permanently locked!`;
    bannerCls = 'text-amber-300';
  } else if (orb === 'vaal') {
    it.corrupted = true;
    const outcome = VAAL_OUTCOMES[Math.floor(Math.random() * VAAL_OUTCOMES.length)];
    vaalOutcome = outcome;
    if (outcome === 'implicit') {
      const imp = rollVaalImplicit(it);
      if (!Array.isArray(it.implicits)) it.implicits = [];
      const nonSeqIdx = it.implicits.findIndex(x => x && !x.fractured && !x.sequence && x.source !== 'base');
      if (nonSeqIdx >= 0) it.implicits[nonSeqIdx] = imp;
      else it.implicits.push(imp);
      rebuildItemStats(it);
      if (it.fx === 'lone_walkers_boots') {
        it.grantedAuraLvl = Math.max(it.grantedAuraLvl || 20, 20 + Math.floor(Math.random() * 6));
      }
      const meta = STAT_META[imp.stat];
      bannerText = `\uE138 VAAL CORRUPTION: +${imp.val}${meta?.unit || ''} ${meta?.short || imp.stat}!`;
      bannerCls = 'text-red-300';
    } else if (outcome === 'brick') {
      it.bricked = true;
      bannerText = `\uE138 VAAL CORRUPTION: ${it.name} was BRICKED and is now Unusable!`;
      bannerCls = 'text-rose-400';
    } else {
      if (it.fx === 'lone_walkers_boots') {
        it.grantedAuraLvl = Math.max(it.grantedAuraLvl || 20, 20 + Math.floor(Math.random() * 6));
      }
      bannerText = `\uE138 VAAL CORRUPTION: ${it.name} was Corrupted with no effect.`;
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
      if (!canReplace(it,m) || metaNames.has(m.stat)) return m;
      const mag = m.val === 0 ? 0 : Math.max(1, Math.floor(Math.abs(m.val) * mult));
      const sign = posSet.has(idx) ? 1 : -1;
      const newVal = sign * mag;
      return { ...m, val: newVal, min: newVal, max: newVal };
    });
    twin.mods = origMods.map((m, idx) => {
      if (!canReplace(it,m) || metaNames.has(m.stat)) return twin.mods[idx];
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
    bannerText = `\uE10D REFLECTING MIST (${mult.toFixed(2)}×): Created 2 opposite Mirrored Halves!`;
    bannerCls = 'text-sky-300';
    return { ok: true, bannerText, bannerCls, reflectedTwin: twin };
  } else if (orb === 'volatile_vaal') {
    if (Math.random() < 0.50) {
      it.destroyed = true;
      bannerText = `\uE106 VOLATILE VAAL ORB DESTROYED ${it.name}!`;
      bannerCls = 'text-rose-400';
      return { ok: true, bannerText, bannerCls, volatileDestroyed: true };
    }
    it.corrupted = true;
    normalizeItem(it);
    it.volatileCorrupted = true;
    if (it.fx === 'mageblood') rollMagebloodLegacies(it);
    if (it.fx === 'eternity') rollEternityCaps(it);
    const multiplier = () => 0.78 + Math.floor(Math.random() * 45) * 0.01;
    Object.keys(it.stats || {}).forEach(k => {
      const rawVal = it.stats[k];
      if (typeof rawVal !== 'number') return;
      const rr = it.rollRanges?.[k];
      const divinedVal = (Array.isArray(rr) && typeof rr[0] === 'number' && typeof rr[1] === 'number')
        ? (rr[0] + Math.floor(Math.random() * (rr[1] - rr[0] + 1)))
        : rawVal;
      it.stats[k] = Math.round(divinedVal * multiplier());
    });
    for (const mod of [...it.implicits, ...(it.slot === 'weapon' ? it.mods || [] : [])]) {
      if (mod.fractured) continue;
      const base = mod.max > mod.min ? mod.min + Math.floor(Math.random() * (mod.max - mod.min + 1)) : mod.val;
      // Both endpoints of added damage belong to the same modifier.
      const scale = multiplier();
      mod.val = mod.value = Math.round(base * scale);
      if (mod.damageMax != null) mod.damageMax = Math.round(mod.damageMax * scale);
    }
    bannerText = `\uE106 VOLATILE CORRUPTION SUCCEEDED on ${it.name}!`;
    bannerCls = 'text-orange-300';
    rebuildItemStats(it);
    return { ok: true, bannerText, bannerCls, volatileDestroyed: false };
  } else {
    return { ok: false };
  }
  return { ok: true, bannerText, bannerCls, vaalOutcome, fracturedMod };
}

// A saved preview may predate fracture protection. Reroll it from its original seed.
function preservesFractures(it, outcome) {
  const locked = it.mods?.filter(m => m.fractured);
  if (!locked?.length) return true;
  return JSON.stringify(locked) === JSON.stringify(outcome?.mods?.filter(m => m.fractured));
}

export function getHinekoraPreview(it, orb) {
  if (!it || !it.foreseeing || !HINEKORA_PREVIEW_ORBS.includes(orb) || !canApplyOrbToItem(it, orb)) return null;
  if (!it.foreseeing.previews) it.foreseeing.previews = {};
  const cached = it.foreseeing.previews[orb];
  const implicitRolls = item => JSON.stringify([item.baseStat, item.implicits]);
  if (cached && (orb !== 'divine' || implicitRolls(it) === implicitRolls(cached.outcomeItem)) &&
      preservesFractures(it, cached.outcomeItem) &&
      (!cached.reflectedTwin || preservesFractures(it, cached.reflectedTwin))) {
    if (it.slot === 'weapon' && cached.outcomeItem.totalDps == null) normalizeItem(cached.outcomeItem);
    return cached;
  }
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
  if (!preservesFractures(it, outcomeItem)) return false;
  const snap = cloneDroppedItem(outcomeItem);
  it.rarity = snap.rarity;
  it.name = snap.name;
  if (snap.energy) it.energy = snap.energy;
  if (it.slot !== 'weapon') it.baseStat = snap.baseStat || null;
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
  rebuildItemStats(it);
  if (snap.legacies) it.legacies = snap.legacies;
  if (typeof snap.legacyDupPct === 'number') it.legacyDupPct = snap.legacyDupPct;
  if (snap.eternityCaps) it.eternityCaps = { ...snap.eternityCaps };
  if (snap.grantedAuraId) it.grantedAuraId = snap.grantedAuraId;
  if (typeof snap.grantedAuraLvl === 'number') it.grantedAuraLvl = snap.grantedAuraLvl;
  return true;
}

export function craftItem(orb) {
  const it = getCraftTargetItem();
  if (!it || (state.currencies[orb] || 0) < 1) return false;
  if (!currencyOpen(state, orb)) {
    showLootBanner(CURRENCIES[orb].name + ': ' + unlockText(orb), 'text-amber-300');
    return false;
  }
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
    showLootBanner(`\uE10D MIRROR OF KALANDRA: Created a Mirrored duplicate of ${it.name}!`, 'text-sky-200');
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
    showLootBanner(`\uE10B HINEKORA'S LOCK: ${it.name} is now Foreseeing! Hover it in the Foresight Window.`, 'text-fuchsia-300');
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
  selection = '';
  emit('item-crafted', orb);
  let bannerText = null, bannerCls = 'text-amber-300';
  let reflectedTwin: any = null;
  let volatileDestroyed = false;
  if (it.foreseeing) {
    const prev = getHinekoraPreview(it, orb);
    if (!prev) return false;
    volatileDestroyed = !!prev.volatileDestroyed;
    reflectedTwin = prev.reflectedTwin ? cloneDroppedItem(prev.reflectedTwin) : null;
    if (!volatileDestroyed && !applyForeseenSnapshot(it, prev.outcomeItem)) return false;
    state.currencies[orb]--;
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

  if (isBone(orb)) {
    it.desecratedPending.choices = rollDesecratedChoices(it, it.desecratedPending.isAncient);
    audio?.playAbyssCrack?.();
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
    }
  }
  if (!state.equipped.weapon && state.equipped.offhand) {
    state.inventory.push(state.equipped.offhand);
    state.equipped.offhand = null;
  }
  if (bannerText) showLootBanner(bannerText, bannerCls);
  refreshEquipmentEnergy();
  runtime.vaalConfirmPending = false;
  runtime.volatileConfirmPending = false;
  if (orb === 'reflecting_mist') audio?.playMirrorReflect?.();
  else if (orb === 'volatile_vaal') {
    if (volatileDestroyed) audio?.playVolatileDestroy?.();
    else audio?.playVolatileSuccess?.();
  } else {
    audio.playItemUse(CURRENCIES[orb].tier);
  }
  hideTooltip(); updateHUD();
  if (orb === 'vaal') closeCraftBench();
  else renderInvModal();
  saveGame();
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
  const affixChanges = foresightChanges(it, prev.outcomeItem);
  let html = renderItemCardHtml(it, { affixChanges, badgeLabel: 'CURRENT ITEM (FORESEEING)', showRollRanges: true });
  html += prev.volatileDestroyed
    ? '<div class="arpg-panel p-3 text-rose-300 font-bold">Volatile Vaal Orb will DESTROY this item!</div>'
    : renderItemCardHtml(prev.outcomeItem, {
    affixChanges,
    badgeLabel: `\uE10B FORESEEN OUTCOME (${curOrb.icon} ${curOrb.name})`,
    compareTo: it,
    showRollRanges: true,
    hint: prev.vaalOutcome === 'brick' ? '\uE114 Warning: Vaal Orb will BRICK this item!' : 'Hinekora Foresight — leave or switch orbs safely'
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

function bonePool(it) {
  return DESECRATED_MOD_POOL.filter(m=>{
    if (it.cannotRollCaster && m.tags.includes('caster')) return false;
    if (m.stat === 'speed') return it.slot === 'boots';
    if (m.stat === 'extraProj') return it.offhandType === 'quiver' && it.itemLevel >= 78;
    if (m.stat === 'skillLvl') return it.slot === 'amulet' && it.itemLevel >= 50;
    return true;
  }).map(m=>m.stat === 'skillLvl' && it.itemLevel < 78 ? {...m,max:1} : m);
}

export function rollDesecratedChoices(it, isAncient = false) {
  if (it.jewel) {
    const existing = new Set(it.mods.map(m=>m.stat));
    const pool = jewelBones.filter(m=>!existing.has(m.stat) && !existing.has(m.bonus?.stat));
    const roll = ({stat,min,max})=>{
      if (isAncient) min=ancientMinimum({min,max});
      return {stat,min,max,val:min+Math.floor(Math.random()*(max-min+1))};
    };
    return Array.from({length:3},()=>{
      const [tpl] = pool.splice(Math.floor(Math.random()*pool.length),1);
      return {...roll(tpl), bonus:tpl.bonus && roll(tpl.bonus), tier:1, title:tpl.label,
        kind:it.desecratedPending?.kind, desecrated:true};
    });
  }
  const existingStats = new Set((it.mods || []).map(m=>m.affixId));
  const pool = bonePool(it).filter(m=>!existingStats.has(family(m.stat)));
  const picked = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
  return picked.map(tpl => {
    const min = isAncient ? ancientMinimum(tpl) : tpl.min;
    const max = tpl.max;
    const val = min + Math.floor(Math.random() * (max - min + 1));
    const tier = tpl.stat === 'skillLvl' ? 3-val : tpl.stat === 'extraProj' ? 1 : 3;
    return { stat: tpl.stat, tier, min:tier === 3 ? min : val, max:tier === 3 ? max : val, val, desecrated: true, title: tpl.label };
  });
}

export function desecrateItem(useAncient = false) {
  return craftItem(useAncient ? 'ancient_bone' : 'abyss_bone');
}

export function rerollDesecratedChoices() {
  const it = getCraftTargetItem();
  if (!it || it.corrupted || it.mirrored || !it.desecratedPending || (state.currencies?.abyss_omen || 0) < 1) return false;
  state.currencies.abyss_omen--;
  it.desecratedPending.choices = rollDesecratedChoices(it, !!it.desecratedPending.isAncient);
  it.desecratedPending.echoed = true;
  audio?.playItemUse(4);
  showLootBanner('\uE121 OMEN OF ABYSSAL ECHOES: Revealed choices rerolled!', 'text-teal-300');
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
    const nonDescIdx = it.mods.findIndex(m => canReplace(it,m) && !m.desecrated);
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
  showLootBanner(`\uE100 WELL OF SOULS: Revealed ${it.jewel ? boneText(committed) : '+'+committed.val+' '+(STAT_META[committed.stat]?.short || committed.stat)}!`, 'text-emerald-300');
  updateHUD(); renderInvModal(); saveGame();
  return true;
}

function ancientNote(mod: {stat:string; min:number; max:number}) {
  return 'Ancient +' + ancientMinimum(mod) + (STAT_META[mod.stat]?.unit || '') + ' min';
}

function jewelRow(it,stat:string) {
  const notable = themes[it.cluster?.theme]?.notables[stat];
  if (notable) return {label:stat,display:fmtStats(notable.stats)};
  if (stat==='effect') return {label:'Increased effect of small passives',unit:'%'};
  return {};
}

type ModifierRange = { display?:string; unit?:string; bonus?:{stat:string; min:number; max:number}; stat: string; min: number; max: number; label?: string; note?: string; tiers?: import('../../data/affixes').EquipmentTier[] };

function modifierSection(title: string, color: string, rows: ModifierRange[]) {
  if (!rows.length) return '';
  return `<section class="bg-black/50 border border-slate-800 rounded-lg p-2.5">
    <h4 class="text-xs font-bold uppercase tracking-wider mb-2 ${color}">${title}</h4>
    <div class="grid grid-cols-1 sm:grid-cols-2 items-start gap-1.5">
      ${rows.map(({ stat, min, max, note, tiers, label, display, unit, bonus }) => {
        const meta = STAT_META[stat];
        const format = (lo, hi) => '+' + (lo === hi ? lo : lo + '–' + hi) + (unit ?? meta?.unit ?? '');
        const bonusRange = (lo,hi) => ' / +'+lo+'–'+hi+' '+STAT_META[tiers[0].bonus.stat].label;
        const range = display || format(min, max) + (tiers?.[0].bonus ? bonusRange(tiers[tiers.length-1].bonus.min,tiers[0].bonus.max) : '');
        if (tiers?.length > 1) {
          return `<details class="rounded bg-black/65 border border-slate-800/90 text-[11px]">
            <summary class="cursor-pointer px-2 py-1.5 text-slate-200 hover:text-white">
              <b class="float-right ml-2 ${color}">${range}</b>${label || meta?.label || stat}
            </summary>
            <div class="px-2 pb-1 font-mono text-slate-300">${tiers.map(t =>
              `<div class="flex justify-between border-t border-slate-800 py-1">
                <b class="${t.tier === 1 ? 'text-amber-200' : color}">T${t.tier}</b>
                <span>iLvl ${t.minILvl}+</span><span>${t.highMin!=null ? format(t.min,t.lowMax)+' to '+format(t.highMin,t.max) : format(t.min,t.max)}${t.bonus ? bonusRange(t.bonus.min,t.bonus.max) : ''}</span>
              </div>`).join('')}</div>
          </details>`;
        }
        const line = (name:string, amount:string, hint?:string) =>
          `<div class="flex items-center justify-between gap-2">
            <span class="text-slate-200">${name}</span>
            <span class="text-right ${display?'':'shrink-0'}">
              ${hint ? `<span class="text-slate-400 mr-2">${hint}</span>` : ''}<b class="${color}">${amount}</b>
            </span>
          </div>`;
        return `<div class="px-2 py-1.5 rounded bg-black/65 border border-slate-800/90 text-[11px]">
          ${line(label || meta?.label || stat, range, note)}
          ${bonus ? line(STAT_META[bonus.stat].label, format(bonus.min,bonus.max), ancientNote(bonus)) : ''}
        </div>`;
      }).join('')}
    </div>
  </section>`;
}

export function openModifierIndex() {
  const it = getCraftTargetItem();
  if (!runtime.craftOpen || !it || !['magic', 'rare'].includes(it.rarity)) return;
  const ilvl = it.itemLevel || it.ilvl || Math.max(1, state.level || 1);
  showModifierIndex(it, ilvl,
    `${it.name} · ${getDisplaySlotName(it.slot)} · iLvl ${ilvl}${it.corrupted || it.mirrored ? ' · Crafting locked' : ''}`,
    it.rarity === 'magic'
      ? 'A Regal Orb upgrades this item to Rare, keeping its modifiers and adding one.'
      : 'Chaos rerolls unlocked modifiers. Exalted adds one.');
}

// Codex view of a blank base: every tier is listed, whatever item level it needs.
export function openBaseModifierIndex(id: string) {
  const base = gearBases.find(b => b.id === id);
  if (base) showModifierIndex(base.item, base.item.itemLevel, base.name + ' · All item levels', '', true);
}

function showModifierIndex(it, ilvl: number, subtitle: string, intro: string, allLevels = false) {
  const dialog = document.getElementById('modifierIndex') as HTMLDialogElement;
  const list = document.getElementById('modifierIndexList');
  document.getElementById('modifierIndexItem').textContent = subtitle;

  const mods = it.mods || [];
  const armor = armorById.get(it.baseId);
  const defenses = armor ? [['armor',armor.armor],['eva',armor.evasion],['es',armor.es],['block',armor.baseBlock]] as const : [];
  const locked = mods.filter(m => m.fractured);
  const excluded = [it.baseStat?.stat, ...locked.flatMap(m => [m.stat,m.bonus?.stat])].filter(Boolean);
  const affixes = it.jewel ? jewelPool(it).filter(a=>!excluded.includes(a.stat)).map(a=>({
    ...a, ...jewelRow(it,a.stat), note:a.notable ? 'Notable' : 'T1'
  })) : affixPool(it).filter(a=>!locked.some(m=>m.affixId === a.affixId))
    .flatMap(a => {
      const tiers = a.tiers.filter(t => t.minILvl <= ilvl).reverse();
      if (!tiers.length) return [];
      return [{ stat:a.stat, kind:a.kind, min:tiers[tiers.length-1].min, max:tiers[0].max,
        label:localDamageLabel(it,a.stat), tiers, note:tiers.length === 1 ? 'T'+tiers[0].tier+(allLevels ? ` · iLvl ${tiers[0].minILvl}+` : '') : '' }];
    });
  const bones = it.jewel
    ? jewelBones.filter(m=>!excluded.includes(m.stat) && !excluded.includes(m.bonus?.stat))
    : bonePool(it).filter(m => !excluded.includes(m.stat));
  const guidance = it.jewel
    ? 'A bone replaces one modifier. Paired bonuses occupy one slot.' + (it.cluster ? ' Desecrated bonuses apply once per socketed cluster.' : '')
    : allLevels ? 'Expand a range to see its tiers and the item level each one needs.'
    : 'Expand a range to see tiers available at this item level.';
  const clusterNote = allLevels && it.cluster ? ' The highest small passive effect and attack speed rolls need iLvl 84.' : '';
  // Some desecrated modifiers only join the pool at higher item levels.
  const boneNote = m => {
    const level = allLevels && !it.jewel ? [1,50,78].find(l => bonePool({...it,itemLevel:l}).some(b => b.stat === m.stat)) : 1;
    return ancientNote(m) + (level > 1 ? ` · iLvl ${level}+` : '');
  };
  list.innerHTML = [
    modifierSection('Base stat · Implicit', 'text-slate-300', it.baseStat ? [{ stat: it.baseStat.stat, min: it.baseStat.min, max: it.baseStat.max }]
      : defenses.filter(([,val]) => val).map(([stat,val]) => ({ stat, min:val, max:val }))),
    modifierSection('Fractured · Locked', 'text-amber-300', locked.map(m => ({ stat: m.stat, min: m.val, max: m.damageMax ?? m.val, ...(m.bonus ? {display:boneText(m),label:m.desecrated ? 'Desecrated' : 'Hybrid'} : it.jewel ? jewelRow(it,m.stat) : {label:localDamageLabel(it,m.stat)}) }))),
    `<p class="text-[11px] text-slate-400">${intro} ${guidance}${clusterNote}</p>`,
    modifierSection('Prefixes', 'text-cyan-300', affixes.filter(a => a.kind === 'prefix')),
    modifierSection('Suffixes', 'text-indigo-300', affixes.filter(a => a.kind === 'suffix')),
    modifierSection('Desecrated · Preserved Bone', 'text-emerald-300', bones.map(m => ({
      ...m, label:STAT_META[m.stat].label, note:boneNote(m)
    }))),
    modifierSection('Corruption implicits · Vaal Orb', 'text-rose-300', getVaalPool(it))
  ].join('');
  dialog.showModal();
  list.scrollTop = 0;
}

let benchTab = 'prefix';
let selection = '';

export function chooseBenchOption(tab:string, id:string) {
  if (tab) benchTab = tab;
  selection = id;
  renderCraftBench();
  const active = id ? '.bench-row[aria-pressed=true]' : '.bench-recipes .tl-tab[aria-pressed=true]';
  document.querySelector<HTMLElement>(active)?.focus({preventScroll:true});
}

export function purchaseBenchOption(id:string) {
  const it = getCraftTargetItem();
  const priced = it && benchRecipes(it).find(r => r.id === id)?.currency;
  if (priced && !currencyOpen(state, priced)) return;
  if (!runtime.craftOpen || selection !== id || !applyBenchCraft(it,state.currencies,id)) return;
  selection = '';
  runtime.vaalConfirmPending = runtime.volatileConfirmPending = false;
  audio.playItemUse();
  hideTooltip();
  updateHUD();
  renderInvModal();
  saveGame();
}

function recipePanel(it, wallet) {
  const cap = it.rarity === 'rare' ? 3 : 1;
  const crafted = it.mods.filter(m => m.source === 'crafted');
  const tabs = {prefix:'Prefixes', suffix:'Suffixes', meta:'Meta', remove:'Remove'};
  const tabHtml = Object.entries(tabs).map(([key,label]) => {
    const count = key === 'meta' ? '' : key === 'remove' ? crafted.length :
      it.mods.filter(m => m.kind === key).length+'/'+cap;
    return `<button data-action="bench-option" data-arg="${key}" aria-pressed="${benchTab===key}"
      class="tl-tab ${benchTab===key?'tl-tab-active':''}">${label} ${count}</button>`;
  }).join('');
  const removing = benchTab === 'remove';
  const options = removing
    ? crafted.map(m => ({...m,id:'remove-'+m.stat,cost:1,currency:'scouring'}))
    : benchRecipes(it).filter(r => (metaNames.has(r.stat) ? 'meta' : r.kind) === benchTab);
  let footer = removing ? 'Select a craft to remove. Other modifiers stay intact.' :
    it.rarity === 'normal' ? 'Adding a modifier upgrades this item to magic.' : 'Select a modifier to review the cost.';
  const rows = options.map(r => {
    const {id,stat,kind,cost,currency,min,max} = r;
    const meta = STAT_META[stat];
    const value = removing ? (r.damageMax ? r.val+'–'+r.damageMax : r.val) : min===max ? min : min+'–'+max;
    const label = metaNames.get(stat) || '+'+value+(meta?.unit || '')+' '+(localDamageLabel(it,stat) || meta?.label || stat);
    const reason = !currencyOpen(state, currency) ? unlockText(currency) : removing ? '' : recipeBlocked(it,r);
    const owned = wallet[currency] || 0;
    const price = cost+' × '+CURRENCIES[currency].name;
    const selected = id === selection;
    if (selected) {
      footer = `<div class="flex-1"><b class="bench-crafted">${label}</b>
        <div>${reason || price+' · '+owned+' owned'}</div></div>
        <button data-action="bench-purchase" data-id="${id}" class="arpg-btn px-4 py-2 font-bold text-cyan-200"
          ${reason || owned < cost ? 'disabled' : ''}>${removing?'Remove':'Craft'}</button>`;
    }
    const detail = removing ? '' : stat === 'multimod' ? 'Includes this modifier' :
      metaNames.has(stat) ? 'Absorbs an annulment on the protected side' : '';
    return `<button class="bench-row" data-action="bench-option" data-id="${id}" aria-pressed="${selected}">
      <span>${label}<small>${kind} ${reason ? ' · '+reason : detail ? ' · '+detail : ''}</small></span>
      <span class="${currency==='scouring'?'':'currency-icon coin-'+currency} ${owned<cost?'text-rose-300':'text-amber-100'}">${price}</span>
    </button>`;
  }).join('');
  return `<section class="bench-recipes">
    <header class="flex justify-between items-center"><h3 class="font-arpg text-base text-amber-200">Crafted modifiers</h3>
      <span class="bench-crafted">${crafted.length} / ${craftLimit(it)} crafted</span></header>
    <div class="grid grid-cols-4 gap-1">${tabHtml}</div>
    <div class="bench-list" id="benchList" data-tab="${benchTab}">${rows || '<div class="p-3 text-slate-400">No crafted modifiers on this item.</div>'}</div>
    <footer aria-live="polite">${footer}</footer>
  </section>`;
}

function orbButton(it, id: string, label: string, tip: string, color: string) {
  const owned = state.currencies[id] || 0, usable = owned > 0 && canApplyOrbToItem(it, id);
  return `<button data-action="craft-item" data-arg="${id}" ${usable ? '' : 'disabled'} title="${tip}" class="arpg-btn rounded py-1.5 font-semibold ${color}">${CURRENCIES[id].icon} ${label} (${owned})</button>`;
}

/** Orbs the campaign has not introduced yet stay visible, with the level that unlocks them. */
function lockOrbs(box: HTMLElement) {
  if (atlasOpen(state)) return;
  for (const button of box.querySelectorAll<HTMLButtonElement>('button[data-action="craft-item"], button[data-action="request-vaal"], button[data-action="request-volatile"]')) {
    const id = button.dataset.arg || (button.dataset.action === 'request-vaal' ? 'vaal' : 'volatile_vaal');
    if (currencyOpen(state, id)) continue;
    button.disabled = true;
    button.classList.add('orb-locked');
    button.title = unlockText(id);
    const level = currencyLevel(id);
    button.textContent = CURRENCIES[id].name.replace('Orb of ', '').replace(' Orb', '') + (Number.isFinite(level) ? ' · Lv ' + level : ' · Atlas');
  }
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
    box.innerHTML = `<div class="text-[11px] text-slate-400 italic py-2">Click <b>\uE10F</b> on any equipped or backpack item to forge/reroll modifiers.</div>`;
    return;
  }
  if (drawer) drawer.classList.remove('hidden');
  normalizeItem(it);
  const isCorrupted = !!it.corrupted;
  const isMirrored = !!it.mirrored;
  const isLocked = isCorrupted || isMirrored;
  const modCount = it.rarity === 'unique' ? Object.keys(it.stats || {}).length : ((it.mods?.length || 0) + (it.desecratedPending ? 1 : 0));
  const canTrans = !isLocked && canApplyOrbToItem(it, 'transmute') && (c.transmute || 0) >= 1;
  const canRegal = !isLocked && canApplyOrbToItem(it, 'regal') && (c.regal || 0) >= 1;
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
  const transLabel = 'Transmute', transTip = 'Upgrade Normal to Magic (1-2 mods)';
  const alchLabel = 'Alchemy', alchTip = it.jewel?'Upgrade Normal to Rare (3–4 mods)':'Upgrade Normal to Rare (4-6 mods)';
  const validPreviewOrbs = !isLocked && it.foreseeing
    ? HINEKORA_PREVIEW_ORBS.filter(o => canApplyOrbToItem(it, o)) : [];
  if (!validPreviewOrbs.includes(runtime.hinekoraSelectedOrb)) runtime.hinekoraSelectedOrb = null;
  const selOrb = runtime.hinekoraSelectedOrb;
  const selPrev = selOrb ? getHinekoraPreview(it, selOrb) : null;
  const changes = foresightChanges(it, selPrev?.outcomeItem);
  const { implicitsHtml: implicitListHtml, explicitHtml } = renderAffixGroups(it, true, changes);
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
        <span>• ${localDamageLabel(it,k,v) || `${Number(v) > 0 ? '+' : ''}${v}${unit} ${meta?.label || k}`}</span>
        ${rangeBadge}
      </div>`;
    }).join('') + (it.fx === 'mageblood' ? renderMagebloodLegacyHtml(it, false, true) : '') + (it.fx === 'eternity' ? renderEternityModsHtml(it, false, true) : '') + (it.fx === 'lone_walkers_boots' ? renderLoneWalkerHtml(it) : '');
  } else {
    explicitListHtml = explicitHtml + pendingRowHtml;
  }
  const cap = energyCap(it);
  const weaponLines = item => uniqueWeaponLines(item).map(line => `<div class="text-amber-200">• ${line}</div>`).join('');
  const modListHtml = it.jewel ? jewelDetails(it,true,it.cluster ? implicitListHtml + explicitHtml : undefined) : implicitListHtml + weaponLines(it) + explicitListHtml;
  const canBone = canApplyOrbToItem(it, 'abyss_bone') && (c.abyss_bone || 0) >= 1;
  const canAncBone = canApplyOrbToItem(it, 'ancient_bone') && (c.ancient_bone || 0) >= 1;
  const canOmen = !isLocked && !!(it.desecratedPending && (c.abyss_omen || 0) >= 1);
  const revealedMod = it.mods?.find(m => m && m.desecrated) || it.desecratedMod;
  const wellHtml = it.rarity === 'rare' ? `
    <div class="mt-2 pt-2 border-t border-emerald-500/30 space-y-1.5">
      <div class="flex items-center justify-between text-[10px]">
        <span class="font-bold text-emerald-300">\uE139 Well of Souls (Replaces 1 Mod)</span>
        <span class="font-mono text-lime-200">\uE111${c.abyss_bone||0} • \uE109${c.ancient_bone||0} • \uE121${c.abyss_omen||0}</span>
      </div>
      ${revealedMod ? `<div class="flex items-baseline justify-between gap-2 text-[10px] text-emerald-300/90"><span>✓ Revealed: <b>${boneText(revealedMod,!!revealedMod.bonus)}</b></span>${revealedMod.bonus ? '' : formatRollRangeBadge(revealedMod.min, revealedMod.max, STAT_META[revealedMod.stat]?.unit || '')}</div>`
      : it.desecratedPending ? `<div class="space-y-1">
          <div class="flex items-center justify-between text-[10px] text-emerald-200">
            <span>Replaced +${it.desecratedPending.replacedVal} ${STAT_META[it.desecratedPending.replacedStat]?.short||it.desecratedPending.replacedStat} — Reveal 1 of 3:</span>
            <button data-action="reroll-desecrated" ${canOmen?'':'disabled'} class="arpg-btn rounded px-1.5 py-0.5 text-[9.5px] text-teal-300 font-bold">\uE121 Omen Reroll (${c.abyss_omen||0})</button>
          </div>
          <div class="grid grid-cols-1 gap-1">
            ${(it.desecratedPending.choices||[]).map((ch, idx) => `<button data-action="reveal-desecrated" data-idx="${idx}" class="arpg-btn rounded px-2 py-1 text-left text-[10px] text-emerald-200 hover:border-emerald-400 flex items-baseline justify-between gap-2"><span>\uE100 [${ch.title||'Abyss'}] ${boneText(ch,!!ch.bonus)}</span>${ch.bonus ? '' : formatRollRangeBadge(ch.min, ch.max, STAT_META[ch.stat]?.unit || '')}</button>`).join('')}
          </div>
        </div>`
      : `<div class="grid grid-cols-2 gap-1 text-[10px]">
          <button data-action="desecrate-item" data-ancient="0" ${canBone?'':'disabled'} title="Replaces 1 random modifier with an unrevealed Desecrated modifier" class="arpg-btn rounded py-1 font-semibold text-lime-300">\uE111 Preserved Bone (${c.abyss_bone||0})</button>
          <button data-action="desecrate-item" data-ancient="1" ${canAncBone?'':'disabled'} title="Replaces 1 random modifier with a high-tier unrevealed Desecrated modifier" class="arpg-btn rounded py-1 font-semibold text-emerald-300">\uE109 Ancient Bone (${c.ancient_bone||0})</button>
        </div>`}
    </div>` : '';
  let hinekoraWinHtml = '';
  if (!isLocked && it.foreseeing) {
    const canApplySel = !!(selOrb && (c[selOrb] || 0) >= 1);
    const chipsHtml = validPreviewOrbs.map(o => {
      const cur = CURRENCIES[o];
      const activeCls = selOrb === o ? 'border-fuchsia-400 bg-fuchsia-950/80 text-fuchsia-200 ring-1 ring-fuchsia-400' : 'text-slate-300';
      return `<button data-action="select-hinekora-orb" data-id="${o}" class="arpg-btn rounded px-1.5 py-0.5 text-[9.5px] font-semibold ${activeCls}">${cur.icon} ${cur.name.replace('Orb of ','').replace(' Orb','')} (${c[o]||0})</button>`;
    }).join('');
    let previewSummaryHtml = '';
    if (selPrev) {
      const outIt = selPrev.outcomeItem;
      const groups = renderAffixGroups(outIt, true, changes);
      const removed = renderAffixGroups({
        ...it, baseStat: null, desecratedPending: null,
        mods: (it.mods || []).filter(m => changes.get(m) === 'Removed'),
        implicits: (it.implicits || []).filter(m => changes.get(m) === 'Removed')
      }, true, changes);
      const explicitLines = outIt.rarity === 'unique'
        ? (Object.entries(outIt.stats || {}).filter(([, v]) => v).map(([k, v]) => {
             const meta = STAT_META[k];
             const unit = meta?.unit || '';
             const rr = outIt.rollRanges?.[k];
             return `<div class="flex items-baseline justify-between gap-2 text-amber-200"><span>• ${localDamageLabel(outIt,k,v) || `${Number(v) > 0 ? '+' : ''}${v}${unit} ${meta?.short || meta?.label || k}`}</span>${formatRollRangeBadge(rr?.[0], rr?.[1], unit)}</div>`;
           }).join('') +
           (outIt.fx === 'mageblood' ? renderMagebloodLegacyHtml(outIt, false, true) : '') +
           (outIt.fx === 'eternity' ? renderEternityModsHtml(outIt, false, true) : '') +
           (outIt.fx === 'lone_walkers_boots' ? renderLoneWalkerHtml(outIt) : ''))
        : groups.explicitHtml;
      const removedHtml = removed.implicitsHtml + removed.explicitHtml;
      const modLines = outIt.jewel
        ? jewelDetails(outIt,true,outIt.cluster ? groups.implicitsHtml + groups.explicitHtml + removedHtml : undefined)
        : groups.implicitsHtml + weaponLines(outIt) + explicitLines + removedHtml;
      previewSummaryHtml = `
        <div class="bg-black/65 border border-fuchsia-500/40 rounded p-1.5 text-[10px] space-y-0.5">
          <div class="flex justify-between font-bold text-fuchsia-200">
            <span>Foreseen: ${outIt.name} (${outIt.rarity.toUpperCase()})</span>
            ${selPrev.volatileDestroyed ? '<span class="text-rose-400">DESTROYED</span>' : outIt.bricked ? '<span class="text-rose-400">BRICKED</span>' : outIt.mirrored ? `<span class="text-sky-300">MIRRORED (${Number(outIt.reflectedMult || 1).toFixed(2)}×)</span>` : outIt.corrupted ? '<span class="text-red-400">CORRUPTED</span>' : ''}
          </div>
          ${selPrev.volatileDestroyed ? '<div class="text-rose-300 font-semibold">\uE114 Warning: Volatile Vaal Orb will DESTROY this item!</div>' : (modLines || '<div class="text-slate-400 italic">No explicit modifiers</div>')}
        </div>
        <button data-action="apply-hinekora-orb" ${canApplySel?'':'disabled'} class="w-full arpg-btn rounded py-1 text-[10px] font-bold text-fuchsia-200 border-fuchsia-400/70">\uE100 Apply ${CURRENCIES[selOrb].icon} ${CURRENCIES[selOrb].name} (${c[selOrb]||0})</button>`;
    }
    hinekoraWinHtml = `
      <div id="hinekoraWindow" class="mt-2 p-2 rounded border border-fuchsia-500/70 bg-fuchsia-950/35 space-y-1.5">
        <div class="flex items-center justify-between text-[10px]">
          <span class="font-bold text-fuchsia-300">\uE10B Hinekora's Foresight Window</span>
          <span class="px-1 rounded bg-fuchsia-950 border border-fuchsia-400/50 text-fuchsia-200 text-[9px]">Foreseeing</span>
        </div>
        <div class="text-[9.5px] text-slate-300">Select a currency to preview its effect. Bones show only the modifier they will replace.</div>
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
      <div class="text-[10.5px] font-bold text-red-300">\uE138 Corrupt ${it.name}?</div>
      <div class="text-[10px] text-slate-200">This uses 1 Vaal Orb and cannot be undone (1/3 Implicit, 1/3 Bricked/Unusable, 1/3 No Effect).</div>
      <div class="grid grid-cols-2 gap-1.5 text-[10px]">
        <button data-action="confirm-vaal" class="arpg-btn rounded py-1 font-bold text-red-300 border-red-500/80">\uE138 Corrupt Item</button>
        <button data-action="cancel-vaal" class="arpg-btn rounded py-1 font-semibold text-slate-300">Cancel</button>
      </div>
    </div>` : '';
  const volatileConfirmHtml = (runtime.volatileConfirmPending && canVolV) ? `
    <div class="mt-2 p-2 rounded border border-orange-500/75 bg-red-950/60 space-y-1.5">
      <div class="text-[10.5px] font-bold text-orange-300">\uE106 Volatile Corrupt ${it.name}?</div>
      <div class="text-[10px] text-slate-200">50% chance to DESTROY this Unique, or 50% chance to Corrupt &amp; Over-roll all mods (0.78×–1.22×). Click again to confirm.</div>
      <div class="grid grid-cols-2 gap-1.5 text-[10px]">
        <button data-action="confirm-volatile" class="arpg-btn rounded py-1 font-bold text-orange-200 border-orange-500/85">\uE106 Confirm Volatile</button>
        <button data-action="cancel-volatile" class="arpg-btn rounded py-1 font-semibold text-slate-300">Cancel</button>
      </div>
    </div>` : '';
  const lockedBannerHtml = isCorrupted
    ? `<div class="mt-1.5 text-[10px] font-bold text-red-400 uppercase tracking-wider">${it.volatileCorrupted ? 'CORRUPTED (VOLATILE)' : 'Corrupted'}${it.bricked ? ' • Unusable (Bricked)' : ''} — Cannot be modified by orbs</div>`
    : isMirrored
    ? `<div class="mt-1.5 text-[10px] font-bold text-sky-300 uppercase tracking-wider">\uE10D Mirrored${it.reflectedMult ? ` (${Number(it.reflectedMult).toFixed(2)}×)` : ''} — Cannot be modified by currency</div>`
    : '';
  const blocked = benchBlocked(it);
  const recipes = !blocked;
  const oldList = document.getElementById('benchList');
  const scroll = oldList?.dataset?.tab === benchTab ? oldList.scrollTop : 0;
  const itemScroll = document.getElementById('benchItem')?.scrollTop || 0;
  box.innerHTML = `
    <section id="benchItem" class="space-y-3">
    ${recipes ? '<button class="bench-jump arpg-btn w-full py-2 text-sm text-cyan-200" data-action="bench-jump">Jump to crafted modifiers ↓</button>' : `<div class="text-xs text-slate-400">Crafted modifiers unavailable · ${blocked}</div>`}
    <div class="flex items-center justify-between min-h-[26px] text-[10.5px] font-mono text-slate-300 uppercase">
      ${['magic', 'rare'].includes(it.rarity) ? '<button type="button" data-action="modifier-index" aria-haspopup="dialog" class="arpg-btn rounded px-2 py-1 text-xs text-amber-200">\uE11B Modifier Index</button>' : '<span>Rarity &amp; Affixes</span>'}
      <span>${it.rarity} • ${it.rarity==='unique'?'Unique':modCount+(it.rarity==='magic'?'/2 Mods':it.jewel?'/4 Mods':'/6 Mods')}</span>
    </div>
    <div class="flex items-center gap-2.5 bg-black/55 p-2.5 rounded-lg border border-slate-700/80">
      ${getItemIconHtml(it, 'w-12 h-12')}
      <div class="min-w-0 flex-1">
        <div class="font-bold text-sm truncate rarity-${it.rarity}">${it.name}</div>
        <div class="text-[10.5px] text-slate-400 uppercase">${getDisplaySlotName(it.slot)} • iLvl ${it.ilvl||1}${it.fractured ? ' • <span class="text-amber-300 font-bold">\uE100 Fractured</span>' : ''}${it.foreseeing ? ' • <span class="text-fuchsia-300 font-bold">\uE10B Foreseeing</span>' : ''}${isMirrored ? ' • <span class="text-sky-300 font-bold">\uE10D Mirrored</span>' : ''}${isCorrupted ? ' • <span class="text-red-400 font-bold">Corrupted</span>' : ''}${it.bricked ? ' • <span class="text-rose-400 font-bold">Unusable</span>' : ''}</div>
      </div>
    </div>
    ${armorById.has(it.baseId) ? `<section class="tl-panel rounded-lg p-2 text-[11px]" aria-live="polite">${renderDefenseOverview(it)}</section>` : it.slot === 'weapon' && it.baseId ? `<section class="tl-panel bench-weapon overflow-y-auto rounded-lg p-2 text-[11px]" aria-live="polite"><h4 class="font-arpg text-amber-200 mb-1">Weapon DPS Overview</h4>${renderWeaponOverview(it)}</section>` : ''}
    ${cap ? `<section class="craft-energy">
      <div class="flex items-center justify-between gap-2">
        <b>Energy &nbsp; ${it.energy} / ${cap}</b>
        <button data-action="craft-item" data-arg="energy_core" class="arpg-btn rounded px-2 py-1"
          ${canApplyOrbToItem(it, 'energy_core') && c.energy_core > 0 ? '' : 'disabled'}
          title="Spend 1 Energy Core to reroll from 1 to ${cap}. A lower roll can close sockets.">
          ${it.energy === cap ? 'Maximum reached' : '\uE113 Reroll · 1 Core (' + (c.energy_core || 0) + ')'}
        </button>
      </div>
      <div class="energy-track" role="meter" aria-label="Item Energy" aria-valuenow="${it.energy}" aria-valuemin="0" aria-valuemax="${cap}">
        <div style="width:${100 * it.energy / cap}%"></div>
      </div>
    </section>` : ''}
    <div class="bench-affixes text-[11px] space-y-1 bg-black/40 p-2.5 rounded-lg border border-slate-800/80">${modListHtml || '<div class="text-slate-500 italic">No modifiers</div>'}</div>
    ${recipes ? '' : '</section><section class="space-y-3">'}
    <h3 class="font-arpg text-sm text-amber-200">Currency</h3>
    <div class="grid grid-cols-3 gap-1.5 text-[10.5px]">
      <button data-action="craft-item" data-arg="transmute"  ${canTrans?'':'disabled'} title="${transTip}" class="arpg-btn rounded py-1.5 font-semibold text-blue-300">${transLabel} (${c.transmute||0})</button>
      ${orbButton(it, 'augmentation', 'Augment', 'Add one modifier to a Magic item that has one', 'text-blue-200')}
      ${orbButton(it, 'alteration', 'Alter', 'Reroll the modifiers of a Magic item', 'text-sky-300')}
      ${orbButton(it, 'essence', 'Essence', CURRENCIES.essence.desc, 'text-fuchsia-300')}
      <button data-action="craft-item" data-arg="alchemy"    ${canAlch?'':'disabled'}  title="${alchTip}" class="arpg-btn rounded py-1.5 font-semibold text-amber-300">${alchLabel} (${c.alchemy||0})</button>
      <button data-action="craft-item" data-arg="regal" ${canRegal?'':'disabled'} title="Upgrade Magic to Rare, keeping all rolls and adding one modifier" class="arpg-btn rounded py-1.5 font-semibold text-indigo-300">\uE104 Regal (${c.regal||0})</button>
      <button data-action="craft-item" data-arg="scouring"   ${canScour?'':'disabled'} title="Remove all unprotected, non-fractured modifiers" class="arpg-btn rounded py-1.5 font-semibold text-slate-200">\uE119 Scour (${c.scouring||0})</button>
      <button data-action="craft-item" data-arg="chaos"      ${canChaos?'':'disabled'} title="Reroll Rare modifiers (keeps protected and fractured mods)" class="arpg-btn rounded py-1.5 font-semibold text-yellow-300">\uE13C Chaos (${c.chaos||0})</button>
      <button data-action="craft-item" data-arg="exalted"    ${canEx?'':'disabled'}    title="Add 1 modifier to Rare (up to ${it.jewel?4:6})" class="arpg-btn rounded py-1.5 font-semibold text-rose-300">\uE113 Exalt (${c.exalted||0})</button>
      <button data-action="craft-item" data-arg="annulment" ${canAnnul?'':'disabled'} title="Orb of Annulment: remove one random non-fractured modifier from a Magic or Rare item" class="arpg-btn rounded py-1.5 font-semibold text-cyan-200">&#9678; Annul (${c.annulment||0})</button>
      <button data-action="craft-item" data-arg="divine"     ${canDiv?'':'disabled'}   title="Reroll unlocked explicit values. Implicits and sequences stay unchanged." class="arpg-btn rounded py-1.5 font-semibold text-amber-100">✦ Divine (${c.divine||0})</button>
      <button data-action="craft-item" data-arg="fracturing"       ${canFrac?'':'disabled'}  title="Lock 1 unprotected, non-crafted modifier permanently in gold (Rare with 4+ mods)" class="arpg-btn rounded py-1.5 font-semibold text-amber-300 border-amber-500/50">\uE100 Frac (${c.fracturing||0})</button>
      <button data-action="craft-item" data-arg="hinekora"         ${canLock?'':'disabled'}  title="Preview the next currency effect. Bones reveal only which modifier will be replaced." class="arpg-btn rounded py-1.5 font-semibold text-fuchsia-300 border-fuchsia-500/50">\uE10B Lock (${c.hinekora||0})</button>
      <button data-action="request-vaal"                           ${canVaal?'':'disabled'}  title="Corrupt item unpredictably (irreversible)" class="arpg-btn rounded py-1.5 font-semibold text-red-400 border-red-500/50">\uE138 Vaal (${c.vaal||0})</button>
      <button data-action="craft-item" data-arg="reflecting_mist"  ${canMist?'':'disabled'}  title="Reflect Rare Ring/Amulet at 1.50×–2.10× into 2 opposite Mirrored copies" class="arpg-btn rounded py-1.5 font-semibold text-sky-300 border-sky-400/50">\uE10D Mist (${c.reflecting_mist||0})</button>
      <button data-action="request-volatile"                       ${canVolV?'':'disabled'}  title="50% Destroy Unique, 50% Corrupt + Divine & over-roll all mods (0.78×–1.22×)" class="arpg-btn rounded py-1.5 font-semibold text-orange-300 border-red-500/60">\uE106 Volatile (${c.volatile_vaal||0})</button>
      <button data-action="craft-item" data-arg="mirror"           ${canMir?'':'disabled'}   title="Create an unmodifiable mirrored duplicate in your backpack" class="arpg-btn rounded py-1.5 font-semibold text-sky-200 border-sky-400/50">\uE10D Mirror (${c.mirror||0})</button>
    </div>
    ${hinekoraWinHtml}
    ${vaalConfirmHtml}
    ${volatileConfirmHtml}
    ${lockedBannerHtml}
    ${wellHtml}
    </section>
    ${recipes ? recipePanel(it,c) : ''}`;
  const list = document.getElementById('benchList');
  lockOrbs(box);
  if (list) list.scrollTop = scroll;
  const item = document.getElementById('benchItem');
  if (item) item.scrollTop = itemScroll;
}
