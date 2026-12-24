import { hint } from './keyHints';
import { metaNames } from '../data/bench';
import { skillAtLevel, wandCounts, wandQuality } from '../data/skillLevels';
import { gemArt } from './gemArt';
import { curseEffect, baneStats, equippedHexes } from '../engine/curses';
import { bladeInterval, bladeRadius } from '../engine/bladeVortex';
import { attachmentRange, brandDurations, brandInterval, brandedTargetMultiplier, winterMultiplier } from '../engine/brands';
import { totemParams } from '../engine/totems';
import { wispDamage, wispLimit } from '../engine/sacredWisps';
import { getEffectiveSkillTags } from '../data/supports';
import { fitsOffhand, weaponError, weapons, weaponById } from '../data/weapons';
import { effectiveSkillLevel, gemLevelCap, nextGemXp, type GemProgress } from '../state/gems';
import { cocLinks, cocTiming } from '../engine/castOnCrit';
import { AURA_SUPPORTS } from '../data/auraSupports';
import type { ActivationMediumInstance, GemItem } from '../types';
import { linkedMedium } from '../state/mediums';
import { ACTIVATION_MEDIUMS, isActivationMediumId } from '../data/supports';
import { CURRENCIES } from '../data/currencies';

import { STRONGBOX_RARITY_META, STRONGBOX_TYPES, computeStrongboxTotals } from '../data/mapEvents';

import { AURAS, gearSkillLevel, SKILLS } from '../data/skills';

import { ELEM_LIST, ELEM_META, STAT_META, localDamageLabel } from '../data/statsMeta';

import { ALL_SKILL_TAGS, RITUAL_EXCEPTIONAL_SUPPORTS, SUPPORT_GEMS, getSupportDefs } from '../data/supports';

import { MAGES_LEGACIES, UNIQUE_FLAVOR, UNIQUE_TIERS, getMagebloodSummary } from '../data/uniques';

import { getSkillSockets, getSuppProjMods, projectileCount, projectileSpeedMultiplier } from '../engine/combat';
import { impactStats, skillDetails } from './skillDetails';

import { boneText, jewelModifier, jewelDetails } from './jewels';
import { uniqueAffixes, LOOT_TIERS, getDisplaySlotName, getItemIconHtml, isItemFractured, isRingSlot, normalizeItem } from '../state/items';

import { skillBaseCrit, computeSkillCastParams, computeSkillDamageBreakdown, computeWinterOrbFireRate, estimateWinterOrbOverlap, getPlayerStats, winterOrbMaxStages } from '../state/stats';

import { runtime, state } from '../state/store';

import { getSellValue } from './modals/vendorModal';



export function positionTooltip(e) {
  const box = document.getElementById('itemTooltip');
  if (!box || box.classList.contains('hidden')) return;
  const pad = 14, vw = window.innerWidth || 1280, vh = window.innerHeight || 720;
  const bw = box.offsetWidth || 300, bh = box.offsetHeight || 220;
  let x = (e && typeof e.clientX === 'number' ? e.clientX : 200) + pad;
  let y = (e && typeof e.clientY === 'number' ? e.clientY : 200) + pad;
  if (x + bw + 8 > vw) x = Math.max(8, (e ? e.clientX : vw/2) - bw - pad);
  if (y + bh + 8 > vh) y = Math.max(8, vh - bh - 10);
  box.style.left = Math.round(x) + 'px';
  box.style.top = Math.round(y) + 'px';
}

export function renderMagebloodLegacyHtml(it, isCodexPreview = false, showRollRanges = false) {
  if (!it || it.fx !== 'mageblood') return '';
  if (isCodexPreview) {
    return `<div class="poe-divider"></div>
      <div class="space-y-0.5 bg-amber-950/25 border border-amber-500/35 rounded p-1.5">
        <div class="flex justify-between text-[9.5px] font-bold text-amber-300 uppercase">
          <span>Mage's Legacies (4 Random Slots)</span>
          <span>+15–25% / Dup</span>
        </div>
        <div class="text-[10px] text-slate-200">Rolls 4 of 14 Legacies (Amethyst, Basalt, Bismuth, Diamond, Gold, Granite, Jade, Quicksilver, Ruby, Sapphire, Silver, Stibnite, Sulphur, Topaz).</div>
        <div class="text-[10px] text-amber-200 font-semibold pt-0.5">All Mage's Legacies gain +15–25% increased effect per duplicate.</div>
      </div>`;
  }
  normalizeItem(it);
  const mb = getMagebloodSummary(it);
  const rows = mb.legacies.map((id, idx) => {
    const leg = MAGES_LEGACIES[id];
    if (!leg) return '';
    const isDup = mb.counts[id] > 1;
    const isFirst = mb.legacies.indexOf(id) === idx;
    const note = isDup ? (isFirst ? `<span class="text-amber-300 font-bold">×${mb.counts[id]} SCALED</span>` : `<span class="text-slate-400">(Dup → +${mb.dupPct}% All)</span>`) : '';
    return `<div class="flex items-center justify-between gap-1.5 text-[10.5px] ${!isFirst?'opacity-75':''}">
      <span style="color:${leg.color}">${leg.icon} <b>${leg.name}:</b> ${leg.desc}</span>${note}
    </div>`;
  }).join('');
  return `<div class="poe-divider"></div>
    <div class="space-y-0.5 bg-amber-950/25 border border-amber-500/35 rounded p-1.5">
      <div class="flex justify-between text-[9.5px] font-bold text-amber-300 uppercase">
        <span>Mage's Legacies (4 Slots)</span>
        <span>${mb.dupCount} Dup → ×${mb.effectMult.toFixed(2)} Effect</span>
      </div>
      ${rows}
      <div class="text-[10px] text-amber-200 font-semibold pt-0.5">All Mage's Legacies have ${mb.dupPct}%${showRollRanges ? ' <span class="text-[9.5px] font-mono text-slate-400">(15–25%)</span>' : ''} increased effect per duplicate</div>
    </div>`;
}

export function renderEternityModsHtml(it, isCodexPreview = false, showRollRanges = false) {
  if (!it || it.fx !== 'eternity') return '';
  if (isCodexPreview) {
    return `<div class="poe-divider"></div>
      <div class="space-y-0.5 bg-fuchsia-950/25 border border-fuchsia-500/40 rounded p-1.5 text-[10px]">
        <div class="flex justify-between text-[9.5px] font-bold uppercase text-fuchsia-300">
          <span>Wayfarer of Eternity (45s)</span>
          <span>50% On Kill (75% Corrupted)</span>
        </div>
        <div class="text-amber-200">• <b>Eternal Morale</b> (Max 120–200): +2% Dmg, +0.5% Atk/Cast Spd &amp; +0.2% CDR / stack</div>
        <div class="text-purple-200">• <b>Eternal Nightmare</b> (Max 120–200): +0.15% Crit, +1% Crit Multi &amp; +0.5% DoT Multi / stack</div>
        <div class="text-cyan-200">• <b>Eternal Shadow</b> (Max 120–200): +0.5% AoE &amp; +0.6 Move Speed / stack</div>
        <div class="text-emerald-200">• <b>Eternal Guard</b> (Max 120–200): +0.4% Armor, Evasion, ES, Max Life &amp; Max Mana / stack</div>
        <div class="text-fuchsia-200 font-semibold">• <b>Eternal Reign</b> (50% Rare/Boss Kill → +1 stack (+2 Corrupted), Max 10): +10% More Dmg &amp; +5% Size / stack</div>
      </div>`;
  }
  normalizeItem(it);
  const caps = it.eternityCaps || { morale:160, nightmare:160, shadow:160, guard:160 };
  const isCorr = !!it.corrupted;
  const pct = isCorr ? 75 : 50;
  const reignGain = isCorr ? 2 : 1;
  const capRange = showRollRanges ? ' <span class="text-[9.5px] font-mono text-slate-400">(120–200)</span>' : '';
  return `<div class="poe-divider"></div>
    <div class="space-y-0.5 bg-fuchsia-950/25 border border-fuchsia-500/40 rounded p-1.5 text-[10px]">
      <div class="flex justify-between text-[9.5px] font-bold uppercase ${isCorr ? 'text-rose-300' : 'text-fuchsia-300'}">
        <span>Wayfarer of Eternity (45s)</span>
        <span>${isCorr ? 'CORRUPTED • ' : ''}${pct}% On Kill</span>
      </div>
      <div class="text-amber-200">• <b>Eternal Morale</b> (Max ${caps.morale}${capRange}): +2% Dmg, +0.5% Atk/Cast Spd &amp; +0.2% CDR / stack</div>
      <div class="text-purple-200">• <b>Eternal Nightmare</b> (Max ${caps.nightmare}${capRange}): +0.15% Crit, +1% Crit Multi &amp; +0.5% DoT Multi / stack</div>
      <div class="text-cyan-200">• <b>Eternal Shadow</b> (Max ${caps.shadow}${capRange}): +0.5% AoE &amp; +0.6 Move Speed / stack</div>
      <div class="text-emerald-200">• <b>Eternal Guard</b> (Max ${caps.guard}${capRange}): +0.4% Armor, Evasion, ES, Max Life &amp; Max Mana / stack</div>
      <div class="text-fuchsia-200 font-semibold">• <b>Eternal Reign</b> (50% Rare/Boss Kill → +${reignGain} stack, Max 10): +10% More Dmg &amp; +5% Size / stack</div>
    </div>`;
}

export function renderLoneWalkerHtml(it, isCodexPreview = false) {
  if (!it || it.fx !== 'lone_walkers_boots') return '';
  if (isCodexPreview) {
    return `<div class="poe-divider"></div>
      <div class="space-y-0.5 bg-amber-950/25 border border-amber-500/40 rounded p-1.5 text-[10px]">
        <div class="text-amber-300 font-bold">✦ Grants Lv. 20 Random Aura (0% Mana Reservation)</div>
        <div class="text-slate-200">• Automatically active while equipped &amp; counts toward 4+ Active Auras.</div>
        <div class="text-amber-200">• +1% Increased Aura Effect per 3% of Total Mana Reserved (up to +30%).</div>
      </div>`;
  }
  normalizeItem(it);
  const au = it.grantedAuraId ? AURAS[it.grantedAuraId] : null;
  const lvl = it.grantedAuraLvl || 20;
  const auraLabel = au ? `${gemArt(au.id,au.color,'aura')} ${au.name}` : (it.grantedAuraId || 'Random Aura');
  return `<div class="poe-divider"></div>
    <div class="space-y-0.5 bg-amber-950/25 border border-amber-500/40 rounded p-1.5 text-[10px]">
      <div class="text-amber-300 font-bold">✦ Grants Lv. ${lvl} ${auraLabel} (0% Mana Reservation)</div>
      <div class="text-slate-200">• Automatically active while equipped &amp; counts toward 4+ Active Auras.</div>
      <div class="text-amber-200">• +1% Increased Aura Effect per 3% of Total Mana Reserved (up to +30%).</div>
    </div>`;
}

export function getItemEffectiveStats(it) {
  if (!it || it.bricked) return {};
  const st = { ...(it.stats || {}) };
  if (Array.isArray(it.implicits)) {
    it.implicits.forEach(imp => {
      if (imp && imp.stat && typeof imp.val === 'number') {
        st[imp.stat] = (st[imp.stat] || 0) + imp.val;
      }
    });
  }
  return st;
}

type AffixChanges = Map<object, 'Added' | 'Removed' | 'Changed'>;

export function foresightChanges(current, outcome): AffixChanges {
  const changes: AffixChanges = new Map();
  if (!outcome) return changes;
  function compare(before = [], after = []) {
    const remaining = [...after];
    const unmatched = [];
    // Match identical rolls first so an Annul cannot mark a surviving duplicate.
    for (const mod of before) {
      const index = remaining.findIndex(next => next.stat === mod.stat && next.val === mod.val &&
        next.bonus?.val === mod.bonus?.val && next.damageMax === mod.damageMax && next.tier === mod.tier && !!next.fractured === !!mod.fractured &&
        !!next.desecrated === !!mod.desecrated && next.source === mod.source);
      if (index >= 0) remaining.splice(index, 1);
      else unmatched.push(mod);
    }
    for (const mod of unmatched) {
      const index = remaining.findIndex(next => next.stat === mod.stat && next.source === mod.source);
      if (index < 0) changes.set(mod, 'Removed');
      else changes.set(remaining.splice(index, 1)[0], 'Changed');
    }
    for (const mod of remaining) changes.set(mod, 'Added');
  }
  compare(current.mods || [], outcome.mods || []);
  compare(current.implicits || [], outcome.implicits || []);
  if (current.baseStat && outcome.baseStat) compare([current.baseStat], [outcome.baseStat]);
  return changes;
}

export function renderAffixGroups(it, showRollRanges = true, changes?: AffixChanges) {
  function row(m, implicit=false) {
    if (m === it.desecratedPending) return '<div class="text-emerald-300 italic">Unrevealed · Choose at the Well of Souls</div>';
    const meta = STAT_META[m.stat] || {};
    const local = localDamageLabel(it,m.stat,m.val,m.damageMax);
    const nativeCrit = m.source === 'base' && it.slot === 'weapon' &&
      (m.stat === 'crit' ? 'Increased Global Critical Chance' : m.stat === 'attackCrit' ? 'Increased Attack Critical Chance' : '');
    const tier = 'T'+m.tier;
    const range = showRollRanges && m.min != null && m.max != null && m.min !== m.max ? '('+m.min+'-'+m.max+')' : '';
    const crafted = m.source === 'crafted';
    const mark = crafted ? 'Crafted · ' : m.fractured ? (m.desecrated ? 'Fractured Desecrated ' : 'Fractured ') : m.desecrated ? 'Desecrated ' : m.sequence ? 'Sequence '+(m.sequenceTier || m.tier)+' ' : '';
    const color = crafted ? 'bench-crafted' : m.val < 0 || m.source === 'corruption' ? 'text-rose-300' : m.fractured || m.sequence ? 'text-amber-300' : m.desecrated ? 'text-emerald-300' : implicit ? 'text-slate-200' : 'text-blue-200';
    const change = changes?.get(m);
    const description = metaNames.get(m.stat) || (m.bonus ? boneText(m,showRollRanges)
      : it.cluster && !implicit ? jewelModifier(it,m,showRollRanges)
      : local ? local + (range ? ' '+range : '') : `${m.val > 0 ? '+' : ''}${m.val}${range}${m.unit ?? meta.unit ?? ''} ${m.label || nativeCrit || meta.label || m.stat}`);
    return `<div class="flex items-baseline gap-2 ${change ? 'foresight-' + change : color}">
      <span class="flex-1">${change ? '<strong>'+change+'</strong> ' : ''}${mark}${description}</span>
      ${showRollRanges && !implicit && !metaNames.has(m.stat) && m.tier != null ? '<b class="font-mono" style="color:'+(tier === 'T1' ? '#f7e1a0' : '#94a3b8')+'">'+tier+'</b>' : ''}
    </div>`;
  }
  const implicitRows = [...(it.baseStat && it.rarity !== 'unique' ? [it.baseStat] : []),...(it.implicits || [])];
  function group(label: string, mods, implicit = false) {
    if (!mods.length) return '';
    const rows = mods.map(m => row(m, implicit)).join('');
    if (!showRollRanges) return rows;
    return `<div class="affix-group"><span>${label}</span><div>${rows}</div></div>`;
  }
  const mods = it.rarity === 'unique' ? [] : [...(it.mods || [])];
  if (it.cluster && it.desecratedPending) mods.push(it.desecratedPending);
  const implicitsHtml = (it.cannotRollCaster ? '<div>Requires Level '+weaponById.get(it.baseId)?.minILvl+', '+weaponById.get(it.baseId)?.reqInt+' Int</div><div>Cannot roll Caster Modifiers</div>' : '') + group('IMPLICIT', implicitRows, true) +
    (implicitRows.length && !showRollRanges ? '<div class="poe-divider"></div>' : '');
  const explicitHtml = group('PREFIX', mods.filter(m => m.kind !== 'suffix')) +
    group('SUFFIX', mods.filter(m => m.kind === 'suffix'));
  return { implicitsHtml, explicitHtml };
}

export function renderWeaponOverview(it) {
  const modified = [...(it.mods || []), ...it.implicits].some(m =>
    ['localPhys','physAttack','hybridPhys','physDmgPct'].includes(m.stat));
  const ranges = ELEM_LIST.filter(e=>e === 'phys' || it[e+'Max']).map(e=>{
    const color = e === 'phys' && modified ? '#93c5fd' : ELEM_META[e].color;
    return `<div>${ELEM_META[e].name} Damage: <b style="color:${color}">${it[e+'Min']}&ndash;${it[e+'Max']}</b></div>`;
  }).join('');
  const crit = it.baseCrit + (it.stats.attackCrit || 0) + (it.weaponType === 'bow' ? it.stats.bowCrit || 0 : 0);
  return `<div class="text-slate-300 tabular-nums">
    ${ranges}
    <div>Critical Strike Chance: <b class="text-slate-100">${(Math.round(crit*100)/100).toFixed(2).replace(/(\.\d)0$/, '$1')}%</b></div>
    <div>Attacks per Second: <b class="text-slate-100">${it.aps.toFixed(2)}</b></div>
    <div class="grid grid-cols-2 gap-x-2 mt-1 pt-1 border-t border-slate-700">
      <div class="text-amber-200">Total DPS: <b>${it.totalDps.toFixed(1)}</b></div>
      <div>Phys DPS: <b>${it.pDps.toFixed(1)}</b></div>
      <div class="text-cyan-200">Ele DPS: <b>${it.eDps.toFixed(1)}</b></div>
      <div class="text-purple-300">Chaos DPS: <b>${it.cDps.toFixed(1)}</b></div>
    </div>
  </div>`;
}

export function renderItemCardHtml(it, opts: Record<string, any> = {}) {
  const { badgeLabel = null, showRollRanges = false } = opts;
  const { implicitsHtml, explicitHtml } = renderAffixGroups(it, showRollRanges, opts.affixChanges);
  const ut = it.rarity === 'unique' ? UNIQUE_TIERS[it.utier ?? 2] : null;
  const uTierBadge = ut ? `<span class="inline-block px-1.5 py-0.5 rounded text-[9px] font-bold tracking-wider mb-1 utier-${ut.id}">${ut.label}</span>` : '';
  const ltSpec = (it.rarity !== 'unique' && (it.lootTier || 1) >= 2) ? LOOT_TIERS[it.lootTier] : null;
  const sTierBadge = ltSpec ? `<span class="inline-block px-1.5 py-0.5 rounded text-[9px] font-bold tracking-wider mb-1 bg-black/80 border" style="color:${ltSpec.color};border-color:${ltSpec.color}88">QUALITY ${ltSpec.id}</span>` : '';
  const fracBadge = isItemFractured(it) ? `<span class="inline-block px-1.5 py-0.5 rounded text-[9px] font-bold tracking-wider mb-1 ml-1 bg-amber-950/90 border border-amber-400/70 text-amber-300">\uE100 FRACTURED</span>` : '';
  const lockBadge = it.locked ? `<span class="inline-block px-1.5 py-0.5 rounded text-[9px] font-bold tracking-wider mb-1 ml-1 bg-amber-950/90 border border-amber-400/70 text-amber-300">\uE103 LOCKED</span>` : '';
  const slotLabel = it.jewel || it.fx === 'whispers_of_infinity' ? it.baseName : weapons[it.weaponType]?.[0] || it.offhandType || getDisplaySlotName(it.slot);
  const names = {one_hand_weapon:'1H Weapon',two_hand_weapon:'2H Weapon'};
  const tags = (it.tags || []).filter(t=>t !== slotLabel.toLowerCase()).map(t=>names[t] || t[0].toUpperCase()+t.slice(1));
  if (it.defenceBase) tags.push(it.defenceBase === 'int' ? 'Intelligence' : it.defenceBase === 'dex' ? 'Dexterity' : 'Strength');

  return `<div class="poe-card poe-card-${it.rarity} ${it.utier===0?'poe-card-utier0':''}">
    <div class="poe-hdr poe-hdr-${it.rarity} flex items-center gap-2.5 text-left">
      ${getItemIconHtml(it, 'w-12 h-12')}
      <div class="min-w-0 flex-1">
        ${badgeLabel ? `<div class="text-[9px] font-bold tracking-widest uppercase text-amber-200/80 mb-0.5">${badgeLabel}</div>` : ''}
        ${uTierBadge}${sTierBadge}${fracBadge}${lockBadge}
        <div class="font-arpg font-bold text-sm leading-tight truncate">${it.name}</div>
        <div class="flex items-end justify-between gap-2 mt-0.5 text-[10px]">
          <div class="min-w-0">
            <div class="uppercase tracking-wider opacity-80">${it.rarity} ${[slotLabel,...tags].join(' &bull; ')}</div>
            ${it.energy ? '<div class="text-xs text-sky-300">+' + it.energy + ' Maximum Energy</div>' : ''}
          </div>
          <span class="whitespace-nowrap text-gray-400">${showRollRanges ? 'Item Level:' : 'iLVL'} ${it.itemLevel || it.ilvl || 1}</span>
        </div>
      </div>
    </div>
    <div class="p-2.5 text-[11px] space-y-1">
      ${it.jewel ? `
        <div class="text-blue-200">${jewelDetails(it,showRollRanges,it.cluster && showRollRanges ? implicitsHtml + explicitHtml : undefined)}</div>
        <div class="poe-divider"></div>
        <div class="text-[10px] text-slate-400">Click an allocated ${it.cluster?'cluster ':''}jewel socket in the passive tree.</div>`
        : renderEquipmentDetails(it,opts,implicitsHtml,explicitHtml)}
    </div>
  </div>`;
}

function renderEquipmentDetails(it, opts: Record<string, any>, implicitsHtml:string, explicitHtml:string) {
  const { compareTo = null, shopCost = null, hint = null, showRollRanges = false, isCodexPreview = false } = opts;
  // Lone Walker's dedicated panel already shows the granted aura and reservation rules.
  const { lines, notes } = it.fx === 'lone_walkers_boots' ? { lines: [], notes: uniqueAffixes(it).notes } : uniqueAffixes(it);
  const sellVal = getSellValue(it);
  const entries = Object.entries(it.stats || {}).filter(([k, v]) => v || showRollRanges && it.rollRanges?.[k]?.[0] < 0);
  const baseKey = it.slot === 'offhand' ? 'es' : 'hp';

  let affixRows = '';
  if (it.rarity !== 'unique' && Array.isArray(it.mods)) {
    affixRows = explicitHtml;
  } else {
    affixRows = entries.map(([k, v]) => {
      if (it.fx === 'whispers_of_infinity') {
        if (k === 'chaosAttackMaxPer100Mp') return '';
        if (k === 'chaosAttackMinPer100Mp') {
          const low = showRollRanges ? ' ('+it.rollRanges[k].join('-')+')' : '';
          const high = showRollRanges ? ' ('+it.rollRanges.chaosAttackMaxPer100Mp.join('-')+')' : '';
          return '<div class="text-blue-200">'+v+low+' to '+it.stats.chaosAttackMaxPer100Mp+high+' Added Attack Chaos Damage per 100 Maximum Mana</div>';
        }
        if (k === 'mpPct') return '<div class="text-red-400">'+Math.abs(Number(v))+(showRollRanges ? ' ('+it.rollRanges[k].map(Math.abs).join('-')+')' : '')+'% reduced maximum Mana</div>';
      }
      if (k === 'lightSpellPer10IntMin') return '';
      if (k === 'lightSpellPer10IntMax') {
        const range = showRollRanges ? ' ('+it.rollRanges[k].join('-')+')' : '';
        return '<div class="text-blue-200">Adds '+it.stats.lightSpellPer10IntMin+' to '+v+range+' Lightning Damage to Spells per 10 Intelligence</div>';
      }
      const meta = STAT_META[k] || { label: k.toUpperCase(), unit: '', role: 'Mod' };
      const sign = Number(v) > 0 ? '+' : '';
      const local = localDamageLabel(it,k,v);
      const isBase = (k === baseKey && entries.length > 1 && it.rarity !== 'unique');
      const isDesecrated = Boolean(it.mods?.some(m => m && m.desecrated && m.stat === k) || (it.desecratedMod && it.desecratedMod.stat === k && it.mods && !it.mods.some(m => !m.desecrated && m.stat === k)));
      const rr = it.rollRanges?.[k];
      const isOvercapped = !!(it.volatileCorrupted && it.rarity === 'unique' && Array.isArray(rr) && typeof rr[1] === 'number' && Number(v) > rr[1]);
      const rangeTag = showRollRanges && Array.isArray(rr) && rr[0] !== rr[1] ? '('+rr[0]+'-'+rr[1]+')' : '';
      const badgeTag = isOvercapped
        ? `<span class="text-[9px] font-mono px-1 rounded bg-orange-950/90 border border-orange-400/70 text-orange-300">Volatile+</span>`
        : isDesecrated
        ? `<span class="text-[9px] font-mono px-1 rounded bg-emerald-950/90 border border-emerald-500/60 text-emerald-300">Desecrated</span>`
        : '';
      const rightTag = badgeTag;
      const rowColorCls = isOvercapped
        ? 'text-orange-400 font-bold'
        : Number(v) < 0
        ? 'text-red-400 font-semibold'
        : isBase ? 'text-slate-100 font-semibold' : isDesecrated ? 'text-emerald-300 font-semibold' : 'text-blue-200';
      return `<div class="flex items-center justify-between gap-2 ${rowColorCls}">
        <span>${local ? local+rangeTag : `${sign}${v}${rangeTag}${meta.unit} ${meta.label}`}</span>${rightTag ? `<span class="shrink-0 flex items-center gap-1">${rightTag}</span>` : ''}
      </div>`;
    }).join('');
  }
  const pendingBanner = it.desecratedPending ? `<div class="text-[10px] font-bold text-emerald-300 bg-emerald-950/60 border border-emerald-500/40 rounded px-1.5 py-0.5 mt-1">\uE111 Unrevealed Desecrated Modifier (Visit Well of Souls)</div>` : '';

  let deltaHtml = '';
  if (compareTo !== undefined && compareTo !== null) {
    const effIt = getItemEffectiveStats(it);
    const effCmp = getItemEffectiveStats(compareTo);
    const allKeys = Array.from(new Set([...Object.keys(effIt), ...Object.keys(effCmp)]));
    const diffs = allKeys.map(k => {
      const a = effIt[k] || 0;
      const b = effCmp[k] || 0;
      return { k, d: a - b };
    }).filter(x => x.d !== 0);
    if (diffs.length) {
      deltaHtml = `<div class="poe-divider"></div>
        <div class="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mb-1">Stat Delta vs Equipped</div>
        <div class="grid grid-cols-1 gap-0.5 font-mono text-[10.5px]">
          ${diffs.map(({ k, d }) => {
            const meta = STAT_META[k] || { short: k.toUpperCase(), unit: '' };
            const better = meta.invertBetter ? d < 0 : d > 0;
            const cls = better ? 'delta-up' : 'delta-down';
            const arrow = better ? '▲' : '▼';
            return `<div class="flex justify-between ${cls}"><span>${arrow} ${meta.short}</span><span>${d > 0 ? '+' : ''}${d}${meta.unit}</span></div>`;
          }).join('')}
        </div>`;
    } else {
      deltaHtml = `<div class="poe-divider"></div><div class="text-[10px] delta-same text-center">Identical stats to equipped</div>`;
    }
  } else if (opts.emptySlotCompare && !it.bricked) {
    deltaHtml = `<div class="poe-divider"></div><div class="text-[10px] delta-up text-center font-semibold">▲ Slot Currently Empty (Pure Upgrade)</div>`;
  }

  const flavor = it.fx && UNIQUE_FLAVOR[it.fx] ? UNIQUE_FLAVOR[it.fx] : null;
  const canAfford = shopCost ? (state.currencies[shopCost.cur] || 0) >= shopCost.amt : true;
  const costHtml = shopCost
    ? `<div class="flex justify-between items-center text-[10.5px] font-semibold ${canAfford ? 'text-amber-300' : 'text-rose-400'}">
         <span>Buy Price</span><span>${shopCost.amt} ${CURRENCIES[shopCost.cur].icon} ${CURRENCIES[shopCost.cur].name}</span>
       </div>` : '';

  const weaponHeader = it.baseId ? `
    <div class="text-slate-300 tabular-nums">
      ${it.baseName && !it.name.includes(it.baseName) ? '<div class="text-amber-200">'+it.baseName+'</div>' : ''}
      ${renderWeaponOverview(it)}
    </div><div class="poe-divider"></div>` : '';

  return `${weaponHeader}
      ${implicitsHtml}
      ${affixRows || (lines.length ? '' : '<div class="text-slate-500 italic">No explicit modifiers</div>')}
      ${pendingBanner || ''}
      ${it.fx === 'mageblood' ? renderMagebloodLegacyHtml(it, isCodexPreview, showRollRanges) : ''}
      ${it.fx === 'eternity' ? renderEternityModsHtml(it, isCodexPreview, showRollRanges) : ''}
      ${it.fx === 'lone_walkers_boots' ? renderLoneWalkerHtml(it, isCodexPreview) : ''}
      ${lines.length || notes.length ? '<div class="poe-divider"></div>' : ''}
      ${lines.map(line => `<div class="text-orange-300 font-semibold text-[11px]">\u2605 ${escapeHtml(line)}</div>`).join('')}
      ${notes.map(note => `<div class="text-slate-400 italic text-[10px]">${escapeHtml(note)}</div>`).join('')}
      ${it.foreseeing ? `<div class="poe-divider"></div><div class="text-fuchsia-300 font-bold uppercase tracking-wider text-[10.5px]">\uE10B Foreseeing</div>` : ''}
      ${it.mirrored ? `<div class="poe-divider"></div><div class="text-sky-300 font-bold uppercase tracking-wider text-[10.5px]">\uE10D Mirrored${it.reflectedMult ? ` • Reflected (${Number(it.reflectedMult).toFixed(2)}×)` : ''}</div>` : ''}
      ${it.corrupted ? `<div class="poe-divider"></div><div class="text-red-500 font-bold uppercase tracking-wider text-[10.5px]">${it.volatileCorrupted ? 'CORRUPTED (VOLATILE)' : 'Corrupted'}</div>${it.bricked ? `<div class="text-rose-400 font-semibold uppercase tracking-wider text-[10px]">Unusable</div>` : ''}` : ''}
      ${flavor ? `<div class="poe-divider"></div><div class="poe-flavor">${flavor}</div>` : ''}
      ${deltaHtml}
      <div class="poe-divider"></div>
      ${costHtml}
      <div class="flex justify-between items-center text-[10px] text-slate-400">
        <span>Vendor Value</span><span class="text-emerald-300 font-mono">${sellVal.label}</span>
      </div>
      ${hint ? `<div class="text-[9.5px] text-center text-cyan-300/90 pt-0.5">${hint}</div>` : ''}`;
}

export function showTooltip(e, it, opts: Record<string, any> = {}) {
  if (!it) return;
  const box = document.getElementById('itemTooltip');
  const showRollRanges = opts.showRollRanges ?? true;
  const compare = !it.jewel && opts.compare !== false;
  let equippedItem = null;
  let emptySlotCompare = false;
  if (compare) {
    let targetSlot = it.slot;
    if (isRingSlot(it.slot)) {
      if (opts.compareSlot === 'ring1' || opts.compareSlot === 'ring2') {
        targetSlot = opts.compareSlot;
      } else if (!state.equipped.ring1) {
        targetSlot = 'ring1';
      } else if (!state.equipped.ring2) {
        targetSlot = 'ring2';
      } else {
        targetSlot = 'ring1';
      }
    } else if (it.slot === 'weapon' && opts.compareSlot !== 'weapon' && state.equipped.weapon && !state.equipped.offhand && fitsOffhand(state.classId, state.equipped.weapon, it)) {
      targetSlot = 'offhand';
    }
    equippedItem = state.equipped[targetSlot] || null;
    if (!equippedItem) emptySlotCompare = true;
    const eqLabel = isRingSlot(it.slot)
      ? (targetSlot === 'ring2' ? 'CURRENTLY EQUIPPED (RING 2)' : 'CURRENTLY EQUIPPED (RING 1)')
      : 'CURRENTLY EQUIPPED';

    let html = renderItemCardHtml(it, {
      badgeLabel: equippedItem ? 'HOVERED ITEM' : null,
      compareTo: equippedItem,
      emptySlotCompare,
      shopCost: opts.shopCost || null,
      hint: opts.hint || null,
      showRollRanges,
      isCodexPreview: !!opts.isCodexPreview
    });
    if (equippedItem) {
      html += renderItemCardHtml(equippedItem, { badgeLabel: eqLabel, showRollRanges });
    }
    box.innerHTML = html;
    box.classList.remove('hidden');
    positionTooltip(e);
    return;
  }

  box.innerHTML = renderItemCardHtml(it, {
    badgeLabel: null,
    compareTo: null,
    emptySlotCompare: false,
    shopCost: opts.shopCost || null,
    hint: opts.hint || null,
    showRollRanges,
    isCodexPreview: !!opts.isCodexPreview
  });
  box.classList.remove('hidden');
  positionTooltip(e);
}

export function computeSkillMetrics(skillId, customSupps = null, itemLevel = 0, preview?: GemItem) {
  let sk = SKILLS[skillId];
  if (!sk) return null;
  const st = getPlayerStats();
  const maxSock = getSkillSockets(skillId);
  const rawSupps = customSupps ? customSupps.filter(Boolean) : (state.skillSupports[skillId] || []).slice(0, maxSock).filter(Boolean);
  const rawLvl = itemLevel || state.unlockedSkills[skillId] || 1;
  const skLvl = effectiveSkillLevel(skillId, st, rawSupps, rawLvl, preview);
  const quality = wandQuality((preview?.gemId===skillId ? preview : state.equippedGems?.[skillId]?.active)?.quality);
  sk = skillAtLevel(sk,skLvl,quality);
  const castParams = computeSkillCastParams(skillId, st, rawSupps, skLvl, preview);
  const supps = castParams.supps;
  const manaCost = castParams.manaCost;
  const costResource = st.skillsCostEs ? 'ES' : st.manaless ? 'Life' : 'Mana';
  const costText = manaCost + (st.skillsCostEs ? ' ES' : st.manaless ? ' life' : ' mana');
  const medium = linkedMedium(skillId, rawSupps, preview);
  const effectiveCd = Math.max(castParams.effectiveCd, castParams.windCooldown, medium?.triggerInterval || 0);

  const brandScale = skillId==='wintertide_brand' ? winterMultiplier(1) : brandedTargetMultiplier(skillId,skLvl);
  const previewDamage = (weaponRoll: number) => computeSkillDamageBreakdown(skillId, st, supps, skLvl,
    { forTooltip:true, quality, weaponRoll, dmgScale:brandScale*(1 + (medium?.stillMoreDmg || 0) / 100) });
  const bd = previewDamage(0.5);
  const baseDmg = bd.totalDmg;
  const effectiveElem = bd.dominantElem;

  const isSpellSkill = castParams.isSpell;
  const suppDefs = getSupportDefs(supps);
  let suppFlatCrit = 0, suppCritChanceMult = 1;
  let suppCritMulti = 0;
  let suppElusiveCritMulti = 0;
  const projectiles = getSuppProjMods(supps,st,sk,suppDefs.some(g=>!!g.totemKind));
  const {extraProj,nova:hasNova} = projectiles;
  let hasBarrage = skillId==='barrage';
  let hasCascade = false;
  let returnMult = 0;
  let cullThresh = Math.max(0, (st.seqCull12 || 0) / 100);
  let ruthlessAvgFactor = 1;
  let fowAvgFactor = 1;
  let hasShockwave = false;
  let hasPrismatic = false;
  let hasPhantasm = false;
  let cannotInflictElem = false;

  for (const g of suppDefs) {
    if (g.critChanceMult) suppCritChanceMult *= g.critChanceMult;
    if (g.flatCrit) suppFlatCrit += g.flatCrit;
    if (g.critMulti) suppCritMulti += g.critMulti;
    if (g.elusiveCritMulti) suppElusiveCritMulti += g.elusiveCritMulti;
    if (g.barrage) hasBarrage = true;
    if (g.spellCascade) hasCascade = true;
    if (g.returningProjectiles) returnMult = g.returningProjectiles.returnDamageMult;
    if (g.cullThreshold) cullThresh = Math.max(cullThresh, g.cullThreshold);
    if (g.everyNthHit) ruthlessAvgFactor *= (g.everyNthHit.n - 1 + g.everyNthHit.moreDamage) / g.everyNthHit.n;
    if (g.cooldownBoost) fowAvgFactor *= 1 + (g.cooldownBoost.moreDamage - 1) * Math.min(1, effectiveCd / Math.max(0.2, g.cooldownBoost.cooldown / st.cdrMult));
    if (g.triggerSkill === 'shockwave') hasShockwave = true;
    if (g.triggerSkill === 'prismatic_burst') hasPrismatic = true;
    if (g.triggerSkill === 'summon_phantasm') hasPhantasm = true;
    if (g.cannotInflictElemAilments) cannotInflictElem = true;
  }

  let rawCrit = skillBaseCrit(sk, st) + (isSpellSkill ? st.spellCritBaseBonus : st.attackCrit + (sk.tags.includes('Bow') ? st.gear.bowCrit || 0 : 0)) + (sk.baseCritBonus || 0) + suppFlatCrit;
  if (sk.type==='brand') rawCrit *= 1+st.brandCritPct/100;
  if (isSpellSkill && (st.spellCritPct || 0) > 0) rawCrit *= (1 + st.spellCritPct / 100);
  rawCrit *= 1 + ((st.globalCritPct || 0) + (castParams.isAttack ? st.attackCritPct || 0 : 0))/100;
  if (skillId==='power_siphon') {
    rawCrit *= 1+.1*st.effPower;
    suppCritMulti += (20+quality/2)*st.effPower;
  }
  rawCrit *= suppCritChanceMult;
  const pureDot = sk.doesNotHit || skillId==='wintertide_brand' || sk.type==='wall' || sk.type==='rf';
  const critChance = pureDot ? 0 : st.shrineDiamond ? 100 : st.keystones.has('rt') ? 0 : Math.max(0, Math.min(98, rawCrit));
  const elusiveBonus = ((st.elusiveEffect || 0) > 0 || supps.includes('nightblade')) ? suppElusiveCritMulti : 0;
  const critMulti = st.keystones.has('eo') ? 100 : st.uniques.has('maligaro') ? 300 : (st.critMulti + (sk.tags.includes('Melee') ? st.meleeCritMulti : 0) + (sk.type==='brand' ? st.brandCritMulti : 0) + (sk.tags.includes('Bow') ? st.gear.bowMulti || 0 : 0) + suppCritMulti + elusiveBonus);
  const expectedCritFactor = 1 + (critChance / 100) * ((critMulti / 100) - 1);
  const variance=suppDefs.find(g=>g.minDmgMult);
  const mean=variance ? (variance.minDmgMult+variance.maxDmgMult)/2 : 1;
  const rangedHit = sk.baseMin!=null || castParams.isAttack && st.weapon;
  const low = rangedHit ? previewDamage(0) : bd;
  const high = rangedHit ? previewDamage(1) : bd;
  const minFactor = (variance?.minDmgMult ?? (sk.baseMin!=null || pureDot ? 1 : .9))/mean;
  const maxFactor = (variance?.maxDmgMult ?? (sk.baseMin!=null || pureDot ? 1 : 1.1))/mean;
  const dmgMin = Math.round(low.totalDmg * minFactor);
  const dmgMax = Math.round(high.totalDmg * maxFactor);

  let repeatAvgFactor = 1;
  if (castParams.repeatCount > 0 && castParams.repeatDamageScale.length > 0) {
    let sum = 0;
    for (let i = 0; i <= castParams.repeatCount; i++) sum += (castParams.repeatDamageScale[i] ?? 1.0);
    repeatAvgFactor = sum / (1 + castParams.repeatCount);
  }
  const blades = runtime.player.bvBlades.length;
  const vortex = sk.bv ? {
    blades, duration:sk.bv.baseDuration * castParams.durMult,
    rate:blades ? 1 / bladeInterval(blades, quality) : 0,
    maxRate:1 / bladeInterval(sk.bv.maxBlades, quality)
  } : null;
  const woMaxStages = winterOrbMaxStages(st);
  const woRates = sk.type === 'winter_orb' ? {
    base: computeWinterOrbFireRate(1, castParams.incSpdPct, false, woMaxStages),
    max: computeWinterOrbFireRate(woMaxStages, castParams.incSpdPct, true, woMaxStages),
    maxStages: woMaxStages,
  } : null;
  const totem = totemParams(skillId,st,castParams);
  const interval = sk.type==='brand' ? brandInterval(skillId,st,supps) : 0;
  const brand = interval ? {interval,range:attachmentRange(st),...brandDurations(sk,castParams.durMult,st)} : null;
  const hitsPerSec = vortex ? vortex.maxRate : brand ? 1/(interval*(skillId==='penance_brand' ? 20 : 1)) : totem ? 1/totem.interval : woRates ? woRates.max : (1 + (castParams.repeatCount || 0)) / effectiveCd;
  const avgHit = vortex ? baseDmg * expectedCritFactor : baseDmg * expectedCritFactor * repeatAvgFactor
    * (supps.includes('unleash') ? 1.65 : 1)
    * ruthlessAvgFactor * fowAvgFactor
    * (hasCascade ? 1.85 : 1)
    * (1 + returnMult)
    * (cullThresh > 0 ? 1 / (1 - cullThresh) : 1);

  const lob = ['rolling_magma','blazing_salvo','forbidden_rite','volatile_dead','molten_strike'].includes(skillId);
  const minimum = sk.type==='ethereal_knives' ? 14 : sk.type==='spark' ? 10 : ['orb','tornado_shot'].includes(sk.type) ? 6 : 8;
  let projCount = skillId==='rain_of_arrows' ? 8+extraProj : skillId==='toxic_rain' ? 3+Math.min(6,extraProj)
    : sk.proj ? projectileCount(sk.proj,extraProj,hasNova && !lob && sk.type!=='dash_blink_arrow',minimum) : 1;
  if (sk.arcaneMightPct) {
    const counts = wandCounts(sk,extraProj,hasNova,quality);
    projCount = counts.targets || counts.projectiles;
    sk = {...sk,explosions:counts.explosions,targets:counts.targets,quality};
  }
  const aoeMult = castParams.aoeMult;
  const aoeRadius = sk.aoeRadius ? Math.round(sk.aoeRadius*aoeMult) : sk.type==='rf' || sk.type==='toxic' ? Math.round(sk.range*aoeMult) : vortex ? Math.round(bladeRadius(skLvl, aoeMult)) : (sk.type === 'slam' || sk.type === 'aoe' || sk.type === 'nova' || sk.type === 'wall' || sk.type === 'flicker' || sk.type === 'god_hammer' || sk.type === 'consecrate' || sk.type === 'soul_scythe')
    ? Math.round((sk.type==='flicker' ? 78 : sk.range) * aoeMult)
    : (sk.type === 'dash_leap' || sk.type === 'dash_flicker') ? Math.round(135 * aoeMult)
    : sk.type === 'dash_flame' ? Math.round(65 * aoeMult)
    : sk.type === 'dash_frost' ? Math.round(100 * aoeMult)
    : sk.type === 'winter_orb' ? Math.round(55 * aoeMult)
    : sk.type === 'ball_lightning' ? Math.round(105 * aoeMult)
    : 0;

  const hasCwc=supps.includes('cwc');
  const hasCoC = supps.includes('coc') || hasCwc;
  const links = cocLinks(skillId, state.cocTriggers[skillId]);
  const cocOrder = links.map(id => SKILLS[id].name).join(' \u2192 ') || 'No spells linked';
  const timing = hasCwc ? {ms:1000*SUPPORT_GEMS.cwc.cwcInterval,maxAPS:1/SUPPORT_GEMS.cwc.cwcInterval} : cocTiming(st.cdrMult);
  const frostDelay = links.includes('frostblink') ? computeSkillCastParams('frostblink',st,[]).stepCd : 0;
  const triggerMs = timing.ms + (links.every(id=>id==='frostblink') ? frostDelay*1000 : 0);
  const cocIcdMs = triggerMs.toFixed(2);
  const cocMaxAPS = 1000/triggerMs;
  const critsPerSec = hitsPerSec * (critChance / 100) * (sk.type === 'proj' ? Math.min(2, projCount) : 1);
  const cocProcsPerSec = hasCwc && links.length ? cocMaxAPS : hasCoC ? Math.min(new Set(links).size * cocMaxAPS, critsPerSec) : 0;
  const cocEstDps = cocProcsPerSec ? cocProcsPerSec * links.reduce((total, id) => {
    const level = (state.unlockedSkills[id] || 1) + gearSkillLevel(SKILLS[id],st);
    const hit = computeSkillDamageBreakdown(id, st, [], level, { forTooltip: true })?.totalDmg || 0;
    return total + hit * (1 + st.crit / 100 * (critMulti / 100 - 1));
  }, 0) / links.length : 0;

  const isProjSkill = sk.type === 'proj' || sk.type === 'tornado_shot' || sk.type === 'ball_lightning' || sk.type === 'freezing_pulse' || sk.type === 'frostbolt' || sk.type === 'winter_orb' || sk.type === 'dash_blink_arrow';
  const curse = sk.tags.includes('Curse');
  const hexes = sk.type==='bane' ? equippedHexes(st) : [];
  const bane = sk.type==='bane' ? baneStats(bd.dmgMap.chaos,castParams.durMult,hexes.length,st) : null;
  const aura = supps.find(k=>SUPPORT_GEMS[k]?.curseReservation);
  const markHit = supps.includes('mark_on_hit');
  const onHit = markHit || supps.some(k=>k==='hextouch' || k==='awakened_hextouch');
  const curseInfo = curse || bane ? {
    mode:aura ? (st.activeAuras.has(skillId) ? 'Aura' : 'Aura (inactive)') : onHit ? 'On hit' : 'Cast',
    cost:aura ? (st.auraCosts[skillId] ? st.auraCosts[skillId].mana + st.auraCosts[skillId].life : Math.round(SUPPORT_GEMS[aura].curseReservation/(1+st.resEff/100)))+'% reserved'
      : markHit ? costText+' every '+(4/st.cdrMult).toFixed(2)+'s' : onHit ? '0.25s per enemy' : costText,
    limit:st.curseLimit,
    duration:bane ? bane.remaining : aura ? Infinity : (supps.includes('hextoad') ? 12 : supps.includes('cursed_ground') ? 10 : sk.baseDuration)*castParams.durMult,
    radius:sk.type==='mark' ? 0 : Math.round((aura ? 190 : sk.range)*castParams.aoeMult),
    effect:Math.round((curseEffect(skillId,supps,st)-1)*1000)/10,
    linked:hexes.map(id=>SKILLS[id].name).join(', ')
  } : null;
  const dotDps = pureDot ? baseDmg : sk.dot ? computeSkillDamageBreakdown(skillId,st,supps,skLvl,{dot:sk.dot}).totalDmg : 0;
  const firstHit = sk.chains ? 1+.15*(sk.chains+projectiles.extraChains) : 1;
  const singleDps = bane ? bane.dps : curse ? 0 : pureDot ? dotDps : avgHit*hitsPerSec*firstHit*(skillId==='double_strike'?2:1)+dotDps;
  const woOverlap = sk.type === 'winter_orb' ? (hasNova || st.uniques.has('sire_shards') ? 1 : estimateWinterOrbOverlap(projCount, aoeRadius)) : 0;
  const projHitFactor = sk.targets ? 1 : hasBarrage ? projCount : sk.type === 'winter_orb' ? woOverlap : Math.min(projCount, 3);
  const shockwaveDps = hasShockwave ? Math.min(1 * st.cdrMult, hitsPerSec) * (baseDmg * 1.65 * expectedCritFactor) : 0;
  const prismaticDps = hasPrismatic ? Math.min(2 * st.cdrMult, hitsPerSec) * (st.dmg * 1.35 * (1 + (st.moreSpellDmg || 0) / 100) * expectedCritFactor) : 0;
  const phantasmDps = hasPhantasm ? (st.dmg * 0.55 * 5) : 0;
  const wispGem = suppDefs.find(g => g.sacredWisps);
  const wispDps = wispGem && isProjSkill && !st.keystones.has('ancestral_bond')
    ? (singleDps-dotDps)*projHitFactor*wispLimit(wispGem,st)*wispGem.sacredWisps.procChanceNormal*wispDamage(wispGem,skLvl) : 0;
  const totalDps = curseInfo || vortex ? singleDps : ((sk.type === 'dash_phase' || sk.type === 'phase_run' || (sk.dmg || 0) <= 0) ? 0 : isProjSkill ? (singleDps-dotDps)*projHitFactor+dotDps : singleDps) + cocEstDps + shockwaveDps + prismaticDps + phantasmDps + wispDps;

  const combos = [];
  if (st.secretsOfSuffering && !cannotInflictElem) {
    combos.push('Critical hits can Scorch, Brittle and Sap instead of Ignite, Chill, Freeze and Shock');
    cannotInflictElem = true;
  }
  for (const [key,label] of [['igniteChance','Ignite'],['shockChance','Shock'],['freezeChance','Freeze'],['bleedChance','Bleed'],['poisonChance','Poison']]) {
    const bonus = sk.ailmentStats?.[key];
    if (bonus && (!cannotInflictElem || label==='Bleed' || label==='Poison')) combos.push('Base skill bonus +'+bonus+'% chance to '+label);
  }
  if (sk.id === 'frostbolt') combos.push('\uE113 Cast Ice Nova near active Frostbolts to detonate from up to 2 orbs!');
  if (!cannotInflictElem && ((bd.dmgMap.fire || 0) > 0 || supps.includes('fire'))) combos.push('\uE107 Flame Wall grants +40% Fire to passing projectiles');
  if (!cannotInflictElem && ((bd.dmgMap.cold || 0) > 0 || (bd.dmgMap.phys || 0) > 0 || supps.includes('cold'))) combos.push('\uE10C Phys/Cold hits on Chilled foes trigger Shatter AoE');
  if (!cannotInflictElem && ((bd.dmgMap.light || 0) > 0 || supps.includes('light'))) combos.push('\uE102 Lightning/Crits on Shocked foes trigger Overload chain arcs');
  if ((bd.dmgMap.chaos || 0) > 0 || (bd.dmgMap.fire || 0) > 0 || supps.includes('poison')) combos.push('\uE109 Chaos/Fire hits on Poisoned foes trigger Plague Burst');

  return {
    projectiles, lob, projectileSpeed:Math.round((sk.speed||0)*projectileSpeedMultiplier(projectiles,st)),
    castParams, maxBrands:st.maxBrands, maxBrandsPerEnemy:st.maxBrandsPerEnemy,
    additionalStrikes:sk.tags.includes('Melee') && !totem
      ? (st.tree.v.meleeTargets||0)+suppDefs.reduce((n,g)=>n+(g.ancestralTargets||0),0) : 0,
    lightningChain:st.tree.m('lightning_new1') && castParams.isSpell && sk.tags.includes('Lightning'),
    timingLabel: castParams.isMovement && !sk.cd ? (castParams.isAttack ? "Attack time" : "Cast time") : castParams.maxCharges>1 ? "Recharge" : "Cooldown",
    maxCharges:castParams.maxCharges, stepTime:castParams.stepCd,
    curseInfo, bane, vortex, brand, totem, sk, medium, supps, rawLvl, skLvl, bonusLvl: skLvl-rawLvl, costResource, manaCost, effectiveCd, castsPerSec: vortex ? 1/effectiveCd : hitsPerSec,
    dotDps, low, high, minFactor, maxFactor, dmgMin, dmgMax, avgHit:curseInfo ? 0 : avgHit, critChance, critMulti, projCount, aoeRadius:curseInfo?.radius ?? aoeRadius, effectiveElem, woRates, woOverlap,
    dmgMap: bd.dmgMap, shares: bd.shares, appliedConversions: bd.appliedConversions, appliedExtras: bd.appliedExtras, brutalityBlocked: bd.brutalityBlocked,
    hasCoC, cocOrder, cocMaxAPS, cocIcdMs, cocProcsPerSec, cocEstDps, singleDps, totalDps, combos:curseInfo ? [] : combos
  };
}

export function mediumStats(g: ActivationMediumInstance) {
  if (g.mediumId === 'rhythm') return `Every ${g.triggerInterval}s within 480px · +${g.moveDmgPerStep}% more damage per 40px moved, up to +${g.moveDmgCap}% · 80% less manual damage`;
  if (g.mediumId === 'wind_rhythm') return `Every ${g.baseCooldown}s within 600px · ${Math.round(g.castSpeedToCdr * 100)}% of cast speed bonuses apply to cooldown recovery · 80% less manual damage`;
  return `After 0.1s stationary within 600px · +${g.stillAtkSpeed}% attack speed · Resolute Stance grants ${g.stillMoreDmg}% more attack damage and ${g.stillDmgReduction}% less physical and elemental damage taken`;
}

export function gemProgress(gem: GemProgress) {
  const cap = Math.max(gem.level, gemLevelCap(gem));
  const progress = gem.level >= cap ? 'MAX LEVEL' :
    (gem.xp || 0).toLocaleString() + ' / ' + nextGemXp(gem).toLocaleString() + ' XP';
  return 'Level ' + gem.level + ' / ' + cap + ' · ' + progress;
}

function heraldDetails(sk) {
  if (sk.baseTypes) return ELEM_LIST.map(e=>sk.baseTypes[e].join('-')+' '+ELEM_META[e].name).join(', ')+' damage per pulse.';
  if (sk.buffMin) return 'Adds '+sk.buffMin+'-'+sk.buffMax+' to attacks and spells. Secondary hit deals '+sk.baseMin+'-'+sk.baseMax+'.';
  if (sk.physAsExtraFire) return sk.physAsExtraFire+'% physical as extra fire. '+sk.moreBurnPct+'% more burning damage.';
  return 'Per Virulence, the Crawler gains '+sk.physMinPerVir+'-'+sk.physMaxPerVir+' physical damage, '+sk.incPhysPctPerVir+'% increased physical damage and '+sk.incAtkSpdPctPerVir+'% increased attack speed.';
}

export function showAuraGemTooltip(e: MouseEvent, kind: string, id: string, level: number, index = -1) {
  const item = level ? state.gemInventory[index] : state.equippedAuraGems[id]?.active;
  level ||= item?.level || 1;
  const support = kind === 'auraSupport';
  const gem = support ? AURA_SUPPORTS[id] : AURAS[id];
  const herald = !support && AURAS[id]?.type==='herald' ? skillAtLevel(AURAS[id],level+gearSkillLevel(AURAS[id],getPlayerStats())) : null;
  if (!gem) return;
  const box = document.getElementById('itemTooltip');
  box.innerHTML = `<div class="poe-card"><div class="poe-hdr" style="color:${gem.color || '#e9d5ff'}">${gemArt(id,gem.color,kind,32)} ${gem.name}</div>
    ${support ? '' : '<div class="text-xs text-cyan-200 px-3 pt-2">' + gemProgress(item || { level }) + '</div>'}
    <div class="p-3 text-xs">${support ? gem.bonus + '% · ' + gem.description :
      gem.desc + (herald ? '<br>'+heraldDetails(herald) : '') + '<br>Base reservation ' + gem.res + '% mana'}<br>${support ? 'Aura Support' : herald ? herald.tags.join(' / ') : 'Passive Aura'}</div></div>`;
  box.classList.remove('hidden');
  positionTooltip(e);
}

export function showMediumTooltip(e: MouseEvent, index: number, uid?: string) {
  const gem = uid
    ? state.ownedActivationMediums.find(g => g.uid === uid)
    : state.ownedActivationMediums.find(g => g.uid === state.gemInventory[index]?.id);
  if (!gem) return;
  const box = document.getElementById('itemTooltip');
  const st = getPlayerStats();
  box.innerHTML = `<div class="poe-card"><div class="poe-hdr text-amber-200">${gemArt(gem.mediumId,'#fbbf24','medium')} [T${gem.tier}] ${ACTIVATION_MEDIUMS[gem.mediumId].name}</div>
    <div class="p-3 text-xs">${mediumStats(gem)}<br>${st.skillsCostEs ? 'Triggers cost Energy Shield.' : st.asc.pyromanticPact ? 'Triggers add the full mana cost to Infernal Flame.' : 'Triggers cost full mana.'}</div></div>`;
  box.classList.remove('hidden');
  positionTooltip(e);
}

export function curseSummary(m:ReturnType<typeof computeSkillMetrics>) {
  const c = m.curseInfo;
  const duration = Number.isFinite(c.duration) ? c.duration.toFixed(1)+'s' : 'Permanent while in range';
  const power = m.bane ? Math.round(m.totalDps)+' Chaos DPS' : (c.effect>=0 ? '+' : '')+c.effect+'% effect';
  const target = c.radius ? c.radius+'px radius' : 'One marked target';
  return `<div class="space-y-1 px-2 py-2 rounded bg-black/50 text-violet-200 text-xs">
    <strong>${power} &middot; ${duration}</strong>
    <div>${target} &middot; Curse limit ${c.limit}</div>
    <div>${c.mode} &middot; ${c.cost}${c.mode==='Cast' ? ' &middot; '+m.effectiveCd.toFixed(2)+'s' : ''}</div>
    ${m.bane ? '<div>Hexes &middot; '+(c.linked || 'None equipped')+'</div>' : ''}
  </div>`;
}

export function showSkillTooltip(e, sid, level = 0, index = -1, expanded = false) {
  const item = level ? state.gemInventory[index] : state.equippedGems[sid]?.active;
  const m = computeSkillMetrics(sid, level ? [] : null, level, item);
  if (!m) return;
  const sk = m.sk;
  const utilityBrand = sid==='arcanist_brand' || sid==='brand_recall';
  const damagePerSecond = sk.doesNotHit || sk.type==='rf' || sk.type==='wall' || sid==='wintertide_brand';
  const dpsLabel = m.vortex ? 'Sustained DPS (10 blades)' : sid==='wintertide_brand' ? 'DPS at stage 1'
    : sid==='penance_brand_of_dissipation' ? 'DPS at 1 Energy' : m.brand ? 'Branded target DPS' : 'Est. Effective DPS';
  const box = document.getElementById('itemTooltip');
  const activeElems = ELEM_LIST.filter(k => (m.dmgMap?.[k] || 0) > 0.01).sort((a, b) => m.shares[b] - m.shares[a]);
  const headerElemStr = activeElems.length
    ? activeElems.map(k => `<span style="color:${ELEM_META[k].color}">${ELEM_META[k].icon} ${Math.round(m.shares[k])}%</span>`).join(' / ')
    : `<span style="color:${ELEM_META[m.effectiveElem]?.color||'#fff'}">${m.effectiveElem}</span>`;
  const barHtml = activeElems.length
    ? `<div class="h-2 rounded overflow-hidden flex bg-black/70 border border-slate-700/80 my-1">${activeElems.map(k => `<div style="width:${m.shares[k].toFixed(2)}%;background:${ELEM_META[k].color}" title="${ELEM_META[k].name} ${Math.round(m.shares[k])}%"></div>`).join('')}</div>`
    : '';
  const elemRowsHtml = activeElems.map(k => {
    const min = (m.low.dmgMap[k] || 0)*m.minFactor;
    const max = (m.high.dmgMap[k] || 0)*m.maxFactor;
    const pct = m.shares[k] || 0;
    const pctStr = pct > 0 && pct < 1 ? '<1%' : `${Math.round(pct)}%`;
    return `<div class="flex items-center justify-between font-mono text-[10.5px]">
      <span style="color:${ELEM_META[k].color}">${ELEM_META[k].icon} ${ELEM_META[k].name}</span>
      <span class="text-slate-200">${Math.round(min)}–${Math.round(max)} <span class="font-bold" style="color:${ELEM_META[k].color}">(${pctStr})</span></span>
    </div>`;
  }).join('');
  const convHtml = m.appliedConversions && m.appliedConversions.length
    ? `<div class="text-[9.5px] text-amber-200/90 pt-0.5 border-t border-slate-800/80">\uE11A Converted: ${m.appliedConversions.map(c => `${ELEM_META[c.from].icon}→${ELEM_META[c.to].icon} ${c.pct}%`).join(' • ')}</div>`
    : '';
  const extraHtml = m.appliedExtras && m.appliedExtras.length
    ? `<div class="text-[9.5px] text-orange-200/90 pt-0.5${convHtml ? '' : ' border-t border-slate-800/80'}">+ Extra: ${m.appliedExtras.map(c => `${c.from === 'all' ? 'All' : ELEM_META[c.from].icon}→${ELEM_META[c.to].icon} +${c.pct}%`).join(' • ')}</div>`
    : '';
  const brutalityWarnHtml = m.brutalityBlocked
    ? `<div class="text-[10px] text-rose-400 font-semibold">\uE114 Brutality blocks all non-Physical damage!</div>`
    : '';
  const breakdownHtml = `<div class="bg-black/50 border border-slate-700/80 rounded px-2 py-1.5 space-y-0.5">
    <div class="text-[10px] uppercase tracking-wider text-slate-300 font-semibold">Damage Type Breakdown</div>
    ${barHtml}${elemRowsHtml || '<div class="text-[10px] text-slate-500 italic">0 Damage</div>'}${convHtml}${extraHtml}${brutalityWarnHtml}
  </div>`;
  const suppLines = [
    ...m.supps.map(gid => {
      const g = SUPPORT_GEMS[gid];
      return g ? `<div class="flex items-start justify-between gap-2 text-[10.5px]"><span class="font-bold" style="color:${g.color}">${gemArt(g.id,g.color,'support',18)} ${g.short}: ${g.name}</span><span class="text-slate-300 text-right">${g.desc}</span></div>` : '';
    }),
    ...(m.medium ? [`<div class="flex items-start justify-between gap-2 text-[10.5px]"><span class="font-bold text-amber-200">${gemArt(m.medium.mediumId,'#fbbf24','medium',18)} [T${m.medium.tier}] ${ACTIVATION_MEDIUMS[m.medium.mediumId].name}</span><span class="text-slate-300 text-right">${mediumStats(m.medium)}</span></div>`] : [])
  ].join('');

  const tagPillsHtml = Array.isArray(sk.tags) && sk.tags.length
    ? `<div class="flex flex-wrap gap-1 justify-center mt-1">${getEffectiveSkillTags(sk,m.supps).map(t => `<span class="skill-tag-pill ${t === 'Movement' ? 'skill-tag-pill-movement' : ''}">${t}</span>`).join('')}</div>`
    : '';
  const isMovement = sk.type.startsWith('dash_');

  const header = `<div class="poe-hdr poe-hdr-skill">
      <div class="font-arpg font-bold text-sm">${gemArt(sk.id,sk.color)} ${sk.name} ${weaponError(sk,state.equipped,m.supps) ? `<span class="text-xs text-rose-300 bg-rose-950 rounded px-1">${weaponError(sk,state.equipped,m.supps)}</span>` : ''} <span class="text-xs font-mono text-amber-300">Lv.${m.skLvl}${m.bonusLvl>0?` (+${m.bonusLvl})`:''}</span></div>
      <div class="text-[10px] uppercase tracking-wider text-cyan-200/80 mt-0.5">${sk.kind} • ${headerElemStr}</div>
      <div class="text-[11px] text-cyan-200">${gemProgress(item || { level: m.rawLvl })}</div>
      ${tagPillsHtml}
    </div>`;
  if (expanded) {
    const previous = box.classList.contains('hidden') ? 0 : box.querySelector(`[data-skill="${sid}"] .skill-details-body`)?.scrollTop || 0;
    box.innerHTML = skillDetails(m,header,dpsLabel,m.curseInfo ? curseSummary(m) : utilityBrand ? '' : breakdownHtml,suppLines);
    const body = box.querySelector('.skill-details-body');
    if (body && previous) body.scrollTop=previous;
    box.classList.remove('hidden');
    positionTooltip(e);
    return;
  }
  const impact=impactStats(m);
  box.innerHTML = `<div class="poe-card poe-card-skill" style="width:316px">
    ${header}
    <div class="skill-detail-hint">Hold <kbd>Alt</kbd> for skill details</div>
    <div class="p-2.5 text-[11px] space-y-1.5">
      ${m.curseInfo ? curseSummary(m) : `<div class="bg-black/60 border border-cyan-500/30 rounded px-2.5 py-1.5 flex justify-between items-center">
        ${utilityBrand ? (sid==='arcanist_brand' ? 'Damage depends on linked spells' : 'Activates recalled brands') : `
        <span class="text-slate-300 font-semibold">${dpsLabel}</span>
        <span class="font-arpg font-bold text-base text-amber-300">${Math.round(m.totalDps).toLocaleString()}</span>`}
      </div>
      <div class="grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-[10.5px]">
        ${utilityBrand ? '' : `<div class="flex justify-between"><span class="text-slate-400">${damagePerSecond ? 'Damage/s' : 'Hit Dmg'}:</span><span class="text-slate-100">${m.dmgMin}–${m.dmgMax}</span></div>
        <div class="flex justify-between"><span class="text-slate-400">${damagePerSecond ? 'Avg DPS' : 'Avg Hit'}:</span><span class="text-amber-200">${Math.round(m.avgHit)}</span></div>
        <div class="flex justify-between"><span class="text-slate-400">Crit:</span><span class="text-yellow-300">${Number(m.critChance.toFixed(2))}% ×${(m.critMulti/100).toFixed(2)}</span></div>
        <div class="flex justify-between"><span class="text-slate-400">${m.vortex ? "Cast Rate" : "Rate"}:</span><span class="text-cyan-200">${m.castsPerSec.toFixed(2)}/s</span></div>`}
        ${sk.arcaneMightPct ? `<div class="col-span-2">Requires Wand<br>Spell damage increases apply at 150%<br>
          ${sk.manaAsLightPct ? 'Up to '+sk.targets+' targets. Added Lightning damage from '+ +sk.manaAsLightPct.toFixed(2)+'% of maximum Mana'
            : sk.targets ? 'Up to '+sk.targets+' targets. Per Power Charge, 10% more crit chance and +'+(20+sk.quality/2)+'% crit multiplier'
            : +sk.explosions.toFixed(2)+' explosions per collision'+(sk.manaAsPhysPct ? '<br>Added physical damage from '+ +sk.manaAsPhysPct.toFixed(2)+'% of maximum mana' : '')}</div>` : ''}
        ${sk.addedDmgEff ? `<div>Added effectiveness · ${+(100*sk.addedDmgEff).toFixed(1)}%</div>` : ''}
        ${sk.chains ? `<div>${sk.chains+m.projectiles.extraChains} chains · 15% more per remaining chain</div>` : ''}
        ${m.dotDps ? `<div>DoT · ${Math.round(m.dotDps)}/s</div>` : ''}
        ${m.brand ? `<div class="text-amber-200">Brand · ${(1/m.brand.interval).toFixed(2)} activations/s · ${Math.round(m.brand.range)} px attachment range<br>Attached ${isFinite(m.brand.attached) ? m.brand.attached.toFixed(2)+'s' : '∞'} · Detached ${m.brand.detached.toFixed(2)}s</div>` : ''}
        ${m.totem ? `<div class="text-cyan-200">Totem · ${m.totem.hp} Life · ${m.effectiveCd.toFixed(2)}s placement<br>Max Totems ${m.totem.cap} · ${Math.round(m.singleDps)} DPS per totem</div>` : ''}
        ${m.maxCharges>1 ? `<div>Maximum charges ${m.maxCharges}${sid==="flame_dash" ? " &middot; Cast time "+m.stepTime.toFixed(2)+"s" : ""}</div>` : ""}
        <div class="flex justify-between"><span class="text-slate-400">${m.timingLabel}:</span><span class="text-slate-200">${m.effectiveCd.toFixed(2)}s</span></div>
        <div class="flex justify-between"><span class="text-slate-400">${m.costResource}:</span><span class="text-blue-300">${m.manaCost}</span></div>
        ${sk.proj ? `<div class="flex justify-between"><span class="text-slate-400">${sk.targets?'Max targets':'Projectiles'}:</span><span class="text-emerald-300">${m.projCount}</span></div>` : ''}
        ${impact ? `<div class="col-span-2 text-cyan-200">${sid==='tornado_shot'?'Secondary arrows · ':''}Pierce ${impact.pierce} · Chains ${impact.chains}${impact.fork?' · Fork':''}${m.projectiles.canReturn?' · Return':''}</div>` : ''}
        ${m.aoeRadius>0 ? `<div class="flex justify-between"><span class="text-slate-400">AoE Radius:</span><span class="text-amber-300">${m.aoeRadius}px</span></div>` : ''}
      </div>
      ${m.vortex ? `<div class="rounded bg-violet-950/40 px-2 py-1 text-[11px] text-violet-200">
        Blades: ${m.vortex.blades} / 10 &middot; Hit Rate: ${m.vortex.rate.toFixed(2)}/s &middot; Duration: ${m.vortex.duration.toFixed(1)}s
        <br>At 10 blades: ${m.vortex.maxRate.toFixed(2)} hits/s &middot; 30% added damage effectiveness
      </div>` : ''}
      ${m.woRates ? `<div class="bg-sky-950/40 border border-sky-500/35 rounded px-2 py-1 text-[10px] font-mono text-sky-200 space-y-0.5">
        <div class="flex justify-between"><span class="text-slate-300">Rate (1 stage → ${m.woRates.maxStages} channelling):</span><span>${m.woRates.base.toFixed(2)}/s → ${m.woRates.max.toFixed(2)}/s</span></div>
        <div class="flex justify-between"><span class="text-slate-300">Est. AoE Overlap:</span><span>${m.woOverlap}/${m.projCount} bolts</span></div>
      </div>` : ''}
      ${m.medium ? `<div class="text-cyan-200">[T${m.medium.tier}] ${ACTIVATION_MEDIUMS[m.medium.mediumId].name} · Trigger estimate${m.medium.mediumId === 'still_attack' ? ' while stationary' : ' · Manual damage −80%'}${m.medium.mediumId === 'rhythm' ? ' · Excludes movement bonus' : ''}</div>` : ''}
      ${breakdownHtml}`}
      ${suppLines ? `<div class="poe-divider"></div><div class="text-[10px] uppercase text-cyan-300 font-semibold">Linked Supports (${m.supps.length + (m.medium ? 1 : 0)}/${getSkillSockets(sid)})</div><div class="space-y-0.5">${suppLines}</div>` : ''}
      ${m.hasCoC ? `<div class="p-1.5 rounded bg-rose-950/45 border border-rose-500/50 text-[10.5px] space-y-0.5">
        <div class="font-bold text-rose-300">\uE102 ${m.supps.includes('cwc')?'Cast while Channelling':'Cast on Crit'} → ${m.cocOrder}</div>
        <div class="flex justify-between text-slate-300 font-mono"><span>${m.cocIcdMs} ms (${Number(m.cocMaxAPS.toFixed(2))}/s${m.supps.includes('cwc')?'':' per spell'})</span><span>Est: ${m.cocProcsPerSec.toFixed(1)}/s (+${Math.round(m.cocEstDps)} DPS)</span></div>
      </div>` : ''}
      <div class="poe-divider"></div>
      <div class="text-[10px] text-slate-300">${sk.desc}</div>
      ${isMovement ? `<div class="text-[9.5px] text-cyan-300/90">\uE123 Shares Movement Global Cooldown with other Movement skills</div>` : ''}
      ${m.combos.length ? `<div class="text-[10px] text-amber-200/90 space-y-0.5">${m.combos.slice(0,2).map(c=>`<div>${c}</div>`).join('')}</div>` : ''}
    </div>
  </div>`;
  box.classList.remove('hidden');
  positionTooltip(e);
}

export function showSupportTooltip(e, suppId, linkedSkillId = null, slotIdx: number | null = null, index = -1) {
  const item = state.gemInventory[index] || state.equippedGems[linkedSkillId]?.supports.find(g => g?.gemId === suppId);
  const g = SUPPORT_GEMS[suppId];
  if (!g) return;
  const box = document.getElementById('itemTooltip');
  let linkHtml = '';
  if (linkedSkillId && Number.isInteger(slotIdx) && slotIdx >= getSkillSockets(linkedSkillId)) {
    linkHtml = '<div class="text-amber-200">Inactive until enough Energy is available.</div>';
  } else if (linkedSkillId && SKILLS[linkedSkillId]) {
    const maxSock = getSkillSockets(linkedSkillId);
    const curSupps = (state.skillSupports[linkedSkillId] || []).slice(0, maxSock);
    const isEquipped = curSupps.includes(suppId);
    const hasSlot = Number.isInteger(slotIdx) && slotIdx >= 0 && slotIdx < maxSock;
    const replacingId = hasSlot ? (curSupps[slotIdx] || '') : '';
    let withGem;
    let withoutGem;
    let deltaLabel = 'DPS Impact:';
    if (isEquipped) {
      withGem = computeSkillMetrics(linkedSkillId, curSupps);
      withoutGem = computeSkillMetrics(linkedSkillId, curSupps.filter(x => x && x !== suppId));
    } else {
      const previewSupps = curSupps.slice();
      if (hasSlot) previewSupps[slotIdx] = suppId;
      else previewSupps.push(suppId);
      withGem = computeSkillMetrics(linkedSkillId, previewSupps, 0, item);
      withoutGem = computeSkillMetrics(linkedSkillId, curSupps);
      deltaLabel = replacingId && replacingId !== suppId
        ? SUPPORT_GEMS[replacingId]
          ? `vs ${SUPPORT_GEMS[replacingId].short}:`
          : isActivationMediumId(replacingId)
            ? `vs ${ACTIVATION_MEDIUMS[replacingId].name}:`
            : 'DPS if Socketed:'
        : 'DPS if Socketed:';
    }
    const dpsDelta = Math.round(withGem.totalDps - withoutGem.totalDps);
    linkHtml = `<div class="poe-divider"></div>
      <div class="text-[10px] uppercase text-slate-400 font-semibold">Interaction with ${SKILLS[linkedSkillId].name}</div>
      <div class="flex justify-between font-mono text-[10.5px] ${dpsDelta>=0?'delta-up':'delta-down'}">
        <span>${deltaLabel}</span><span>${dpsDelta>=0?'▲ +':'▼ '}${dpsDelta} DPS</span>
      </div>
      <div class="flex justify-between font-mono text-[10.5px] text-blue-300"><span>${withGem.costResource} Cost:</span><span>${withoutGem.manaCost} → ${withGem.manaCost}</span></div>
      ${suppId==='coc' ? `<div class="text-[10px] text-rose-300">Live ICD: ${withGem.cocIcdMs}ms • Trigger: ${withGem.cocOrder}</div>` : ''}`;
  }
  const tagPillsHtml = Array.isArray(g.tags) && g.tags.length
    ? `<div class="flex flex-wrap gap-1 justify-center mt-1">${g.tags.map(t => `<span class="skill-tag-pill ${t === 'Movement' ? 'skill-tag-pill-movement' : ''}">${t}</span>`).join('')}</div>`
    : '';
  const supportsListHtml = Array.isArray(g.supportedTags) && g.supportedTags.length
    ? `<div class="text-[10px] text-cyan-200/85"><b>Supports:</b> ${g.supportedTags.length === ALL_SKILL_TAGS.length ? 'All active skills' : g.supportedTags.join(', ')}</div>`
    : '';
  const requiresListHtml = Array.isArray(g.requiredTags) && g.requiredTags.length
    ? `<div class="text-[10px] text-amber-200/85"><b>Requires:</b> ${g.requiredTags.join(' + ')}</div>`
    : '';
  const percent=Math.round((g.manaCostMult||1)*100);
  const costLabel = g.curseReservation ? g.curseReservation+'% Mana Reservation'
    : g.costsLife ? `${percent}% Cost (Paid as Life)` : `${percent}% Mana Multiplier`;
  const dropLabel=RITUAL_EXCEPTIONAL_SUPPORTS.some(entry=>entry.id===suppId) ? (g.tags.includes('Awakened') ? 'Awakened (Ritual Drop)' : 'Exceptional (Ritual Drop)')
    : g.tags.includes('Awakened') ? 'Awakened (Endgame Drop)' : 'Drop-Only Support';
  box.innerHTML = `<div class="poe-card poe-card-support">
    <div class="poe-hdr poe-hdr-support">
      <div class="font-arpg font-bold text-sm" style="color:${g.color}">${gemArt(g.id,g.color,'support',32)} ${g.short} • ${g.name}</div>
      <div class="text-[10px] uppercase tracking-wider text-rose-200/80 mt-0.5">Support Gem • ${costLabel}</div>
      ${g.dropOnly ? `<span class="skill-tag-pill text-violet-200">${dropLabel}</span>` : ''}
      ${tagPillsHtml}
    </div>
    <div class="p-2.5 text-[11px] space-y-1">
      ${g.skillLevelsPerLevel && item ? '<b class="text-rose-300">+' + (g.skillLevelsPerLevel * item.level) + ' to supported skill level</b>' : ''}
      ${g.maxLevel && item ? '<div class="text-xs text-cyan-200">' + gemProgress(item) + '</div>' : ''}
      <div class="text-slate-100 font-medium">${g.desc}</div>
      ${supportsListHtml}
      ${requiresListHtml}
      <div class="text-[10px] text-slate-400">Equip in any unlocked Support slot on a compatible skill in ${hint('skills')} Skills.</div>
      ${linkHtml}
    </div>
  </div>`;
  box.classList.remove('hidden');
  positionTooltip(e);
}

export interface HudBuffInfo {
  key: string;
  label: string;
  pillClass: string;
  textColor?: string;
  borderColor?: string;
  icon: string;
  title: string;
  category: string;
  accentColor: string;
  timerFraction?: number;
  duration?: string;
  stacks?: string;
  stats: string[];
  notes?: string[];
  isDebuff?: boolean;
}

let activeBuffMap = new Map<string, HudBuffInfo>();
let lastBuffTooltipHtml = '';

export function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderBuffTooltipHtml(b: HudBuffInfo): string {
  const cardCls = b.isDebuff ? 'poe-card poe-card-debuff' : 'poe-card poe-card-buff';
  const statCls = b.isDebuff ? 'text-rose-300' : 'text-emerald-300';
  const subParts = [b.category, b.duration].filter(Boolean).map(p => escapeHtml(p!));
  const subLine = subParts.join(' • ');
  const stackBadge = b.stacks
    ? `<span class="shrink-0 px-1.5 py-0.5 rounded bg-black/65 border border-slate-600/70 text-[10px] font-mono text-amber-200">${escapeHtml(b.stacks)}</span>`
    : '';
  const statsHtml = b.stats.length
    ? b.stats.map(line => `<div class="${statCls} leading-snug">✦ ${escapeHtml(line)}</div>`).join('')
    : '<div class="text-slate-400 italic">Active effect</div>';
  const notesHtml = b.notes && b.notes.length
    ? `<div class="poe-divider"></div><div class="text-[10px] text-slate-300 space-y-0.5">${b.notes.map(n => `<div class="leading-snug">• ${escapeHtml(n)}</div>`).join('')}</div>`
    : '';

  return `<div class="${cardCls}" style="border-color:${b.accentColor}">
    <div class="poe-hdr text-left" style="background:linear-gradient(180deg, rgba(30,41,59,0.95), rgba(15,23,42,0.95)); border-bottom:1px solid ${b.accentColor}55">
      <div class="flex items-center justify-between gap-2">
        <div class="font-arpg font-bold text-sm leading-tight truncate" style="color:${b.accentColor}">${b.icon} ${escapeHtml(b.title)}</div>
        ${stackBadge}
      </div>
      ${subLine ? `<div class="text-[10px] uppercase tracking-wider text-slate-300 mt-0.5">${subLine}</div>` : ''}
    </div>
    <div class="p-2.5 text-[11px] space-y-1">
      ${statsHtml}
      ${notesHtml}
    </div>
  </div>`;
}

export function showBuffTooltip(e: MouseEvent, buffKey: string): void {
  const b = activeBuffMap.get(buffKey);
  if (!b) {
    hideTooltip();
    return;
  }
  const box = document.getElementById('itemTooltip');
  if (!box) return;
  box.dataset.mode = 'buff';
  box.dataset.buffKey = buffKey;
  const html = renderBuffTooltipHtml(b);
  box.innerHTML = html;
  lastBuffTooltipHtml = html;
  box.classList.remove('hidden');
  positionTooltip(e);
}

export function syncActiveBuffTooltip(buffs: HudBuffInfo[]): void {
  const nextMap = new Map<string, HudBuffInfo>();
  for (const b of buffs) {
    nextMap.set(b.key, b);
  }
  activeBuffMap = nextMap;

  const box = document.getElementById('itemTooltip');
  if (!box || box.classList.contains('hidden') || box.dataset.mode !== 'buff') return;
  const key = box.dataset.buffKey || '';
  const info = activeBuffMap.get(key);
  if (!info) {
    hideTooltip();
    return;
  }
  const html = renderBuffTooltipHtml(info);
  if (html !== lastBuffTooltipHtml) {
    box.innerHTML = html;
    lastBuffTooltipHtml = html;
  }
}

export function hideTooltip() {
  const box = document.getElementById('itemTooltip');
  if (box) {
    box.dataset.mode = '';
    box.dataset.buffKey = '';
    box.classList.add('hidden');
  }
  lastBuffTooltipHtml = '';
}

export function hideStrongboxTooltipIfActive() {
  const box = document.getElementById('itemTooltip');
  if (box && box.dataset.mode === 'strongbox') {
    box.dataset.mode = '';
    box.classList.add('hidden');
  }
}

export function showStrongboxTooltip(sb: Record<string, any>, clientX: number, clientY: number) {
  if (!sb) return;
  const box = document.getElementById('itemTooltip');
  if (!box) return;
  if (box.dataset.mode === 'buff' && !box.classList.contains('hidden')) return;
  const tMeta = STRONGBOX_TYPES[sb.boxType] || { icon: '\uE112', name: 'Strongbox', color: '#facc15', desc: '' };
  const rMeta = STRONGBOX_RARITY_META[sb.rarity] || STRONGBOX_RARITY_META.normal;
  const mods = sb.mods || [];
  const totals = computeStrongboxTotals(sb as any);
  const prefixes = mods.filter(m => (m.slot || (m.kind === 'reward' ? 'suffix' : 'prefix')) === 'prefix');
  const suffixes = mods.filter(m => (m.slot || (m.kind === 'reward' ? 'suffix' : 'prefix')) === 'suffix');
  const prefixHtml = prefixes.length
    ? prefixes.map(m => {
        const sc: string[] = [];
        if (m.rewardIiq) sc.push(`+${m.rewardIiq}% IIQ`);
        if (m.rewardIir) sc.push(`+${m.rewardIir}% IIR`);
        const scTag = sc.length ? ` <span class="text-amber-200/85 font-mono text-[9.5px]">[${sc.join(', ')}]</span>` : '';
        return `<div class="text-rose-300"><span class="font-mono text-[9px] text-rose-400 mr-1">[P]</span>${m.name} <span class="text-rose-200/75 text-[10px]">(${m.desc})</span>${scTag}</div>`;
      }).join('')
    : '<div class="text-slate-400 italic">No Ambush Prefixes</div>';
  const suffixHtml = suffixes.length
    ? suffixes.map(m => `<div class="text-emerald-300"><span class="font-mono text-[9px] text-emerald-400 mr-1">[S]</span>${m.desc}</div>`).join('')
    : '';
  const corruptBadge = sb.corrupted
    ? '<span class="ml-1.5 px-1 py-0.5 rounded bg-red-950/90 border border-red-400/70 text-[9px] font-bold uppercase text-red-300">Corrupted</span>'
    : '';
  const totalParts = [`+${totals.iiqPct}% IIQ`, `+${totals.iirPct}% IIR`];
  if (totals.chestLevelBonus > 0) totalParts.push(`+${totals.chestLevelBonus} Chest Lv`);
  const capLine = sb.rarity === 'normal'
    ? 'Normal • Craftable'
    : `${totals.prefixCount}/${totals.maxPrefixes}P · ${totals.suffixCount}/${totals.maxSuffixes}S`;
  const craftHint = sb.rarity === 'unique'
    ? 'Unique Strongbox (cannot be crafted)'
    : sb.corrupted
      ? 'Corrupted (cannot be modified)'
      : 'Move within 130px to craft with Currency Orbs';
  box.dataset.mode = 'strongbox';
  box.innerHTML = `<div class="poe-card poe-card-unique" style="border-color:${rMeta.border}">
    <div class="poe-hdr" style="background:linear-gradient(180deg, rgba(30,41,59,0.95), rgba(15,23,42,0.95)); border-bottom:1px solid ${rMeta.border}55">
      <div class="font-arpg font-bold text-sm" style="color:${rMeta.color}">${tMeta.icon} ${rMeta.label} ${tMeta.name}${corruptBadge}</div>
      <div class="text-[10px] uppercase tracking-wider mt-0.5" style="color:${tMeta.color}">${tMeta.desc}</div>
      <div class="flex items-center justify-between gap-2 text-[10px] font-mono mt-1 text-emerald-300">
        <span>${totalParts.join(' · ')}</span>
        <span class="text-slate-400">${capLine}</span>
      </div>
    </div>
    <div class="p-2.5 text-[11px] space-y-1">
      ${prefixHtml}
      ${suffixHtml ? `<div class="poe-divider"></div>${suffixHtml}` : ''}
      <div class="poe-divider"></div>
      <div class="text-[10px] text-amber-200/85">Click or press ${hint('interact')} within 110px to Open • ${craftHint}</div>
    </div>
  </div>`;
  box.classList.remove('hidden');
  positionTooltip({ clientX, clientY });
}
