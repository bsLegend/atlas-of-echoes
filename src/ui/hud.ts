import { updateMapTracker } from './mapTracker';
import { hint, keyHints } from './keyHints';
import { atlasOpen, currencyOpen } from '../engine/campaign/progress';
import type { LeagueArt } from '../render/leagueArt';
import { awakeningDarkness } from '../engine/leagues/deepEchoes';
import { getSkillSockets } from '../engine/combat';
import { gemArt } from './gemArt';
import { bladeInterval } from '../engine/bladeVortex';
import { weaponError } from '../data/weapons';
import type { GemItem } from '../types';
import { wishes } from '../data/mirage';
import { SUPPORT_GEMS, getEffectiveSkillTags, getSupportDefs, isSupportCompatible } from '../data/supports';
import { DELIRIUM_ORBS, OVERREALM_SHADOWS } from '../data/leagues';
import { deliriousPct } from '../engine/leagues/delirium';
import { currentAscendancy, optionsFor, getTotalAscendancyPoints } from '../engine/ascendancy';
import { ascCombat } from '../engine/ascendancyEffects';
import { emit } from '../events';
import { CLASSES } from '../data/classes';

import { MAX_PLAYER_LEVEL } from '../data/constants';

import { CURRENCIES } from '../data/currencies';

import {
  SHRINES,
  STRONGBOX_CRAFT_ORBS,
  STRONGBOX_RARITY_META,
  STRONGBOX_TYPES,
  canApplyOrbToStrongbox,
  computeStrongboxTotals
} from '../data/mapEvents';

let lastStrongboxPromptKey = '';

import { HH_MOD_STATS, RARE_MODS } from '../data/rareMods';

import { effectiveSkillLevel } from '../state/gems';
import { AURAS, skillKeyLabel, SKILLS } from '../data/skills';

import { STAT_META } from '../data/statsMeta';

import { UNIQUE_TIERS } from '../data/uniques';

import { LOOT_FILTERS, passesLootFilter } from '../engine/loot';

import { spawnFloater } from '../engine/update';
import { mark, remaining, TROPHY_CAP, TROPHY_DURATION } from '../engine/passiveEvents';

import { audio } from '../render/audio';

import { canvas, worldToScreen } from '../render/canvas';

import { dropTier, LOOT_TIERS } from '../data/lootTiers';

import { computeSkillCastParams, computeWinterOrbFireRate, getPlayerStats, WINTER_ORB_STAGE_FREQ_PCT, winterOrbMaxStages } from '../state/stats';

import { createDefaultDummyDps, runtime, state } from '../state/store';

import { openModal } from './modals/modalManager';

import { gemProgress, syncActiveBuffTooltip, type HudBuffInfo } from './tooltip';



const pendingLevels = new Map<string, GemItem>();

// Every class write, even one that changes nothing, makes the Tailwind runtime
// rescan the page. Per-frame code only writes real changes.
function flag(el: Element, name: string, on: boolean) {
  if (el.classList.contains(name) !== on) el.classList.toggle(name, on);
}

export function resetGemNotices() {
  pendingLevels.clear();
  document.getElementById('gemNotices').replaceChildren();
}

export function showGemLevels(gems: GemItem[]) {
  if (!gems.length) return;
  const stack = document.getElementById('gemNotices');
  for (const gem of gems) {
    // Replace a recent notice when another kill levels the same item.
    for (const card of Array.from(stack.children)) {
      if ((card as HTMLElement).dataset.item === gem.id) card.remove();
    }
    pendingLevels.set(gem.id, gem);
  }
  fillGemNotices(stack);
}

function fillGemNotices(stack: HTMLElement) {
  const capacity = Math.max(1, Math.floor(stack.clientHeight / 36));
  for (const [id, gem] of pendingLevels) {
    if (stack.childElementCount >= capacity) break;
    pendingLevels.delete(id);
    const def = (gem.kind === 'active' ? SKILLS : gem.kind === 'support' ? SUPPORT_GEMS : AURAS)[gem.gemId];
    const card = document.createElement('div');
    card.className = 'tl-panel gem-notice';
    card.dataset.item = id;
    card.innerHTML = `<span style="color:${def.color}">${gemArt(gem.gemId,def.color,gem.kind,21)} ${def.name}</span><b>Level ${gem.level}</b>`;
    stack.append(card);
    setTimeout(() => {
      if (!card.isConnected) return;
      card.remove();
      fillGemNotices(stack);
    }, 3500);
  }
}

export function resetDummyDps() {
  runtime.dummyDps = createDefaultDummyDps();
  const el = document.getElementById('dummyDpsPopup');
  if (el) el.classList.add('hidden');
}

export function recomputeDummyDps() {
  const d = runtime.dummyDps;
  if (!d) return;
  if (!Array.isArray(d.hits)) d.hits = [];
  while (d.hits.length && (d.elapsed - d.hits[0].t) > 5.0 + 1e-6) {
    d.hits.shift();
  }
  let sum1s = 0, sum5s = 0;
  for (let i = 0; i < d.hits.length; i++) {
    const h = d.hits[i];
    const age = d.elapsed - h.t;
    sum5s += h.dmg;
    if (age <= 1.0 + 1e-6) sum1s += h.dmg;
  }
  const span5s = Math.min(5.0, Math.max(1.0, d.activeTime || 0));
  d.display = Math.round(sum1s);
  d.display5s = Math.round(sum5s / span5s);
}

export function updateDummyDpsPopup() {
  const el = document.getElementById('dummyDpsPopup');
  if (!el) return;
  const d = runtime.dummyDps;
  const dummy = runtime.mode === 'hideout' ? runtime.props.find(pr => pr.type === 'dummy') : null;
  if (!dummy || !d || !d.visible || runtime.modalOpen) {
    flag(el, 'hidden', true);
    return;
  }
  const sp = worldToScreen(dummy.x, dummy.y, 76);
  const cw = canvas.width || 1280, ch = canvas.height || 720;
  const px = Math.max(95, Math.min(cw - 95, sp.x));
  const py = Math.max(76, Math.min(ch - 24, sp.y));
  el.style.left = Math.round(px) + 'px';
  el.style.top = Math.round(py) + 'px';
  el.style.opacity = d.idleTimer > 2.5 ? String(Math.max(0, (3.0 - d.idleTimer) / 0.5).toFixed(2)) : '1';
  const dps1Txt = (d.display || 0).toLocaleString('en-US');
  const dps5Txt = (d.display5s || 0).toLocaleString('en-US');
  const cocBadge = d.cocCount > 0 ? `<span class="text-[9.5px] font-mono text-pink-300">• ${d.cocCount} CoC</span>` : '';
  el.innerHTML = `<div class="arpg-panel rounded-lg px-3 py-1.5 border border-amber-400/75 shadow-2xl min-w-[164px] bg-[#0b0e17]/95">
    <div class="flex items-center justify-between gap-2 text-[9.5px] font-bold uppercase tracking-wider text-amber-300 border-b border-amber-500/25 pb-0.5 mb-1">
      <span>\uE119 Dummy DPS</span>${cocBadge}
    </div>
    <div class="text-[10px] text-amber-200">${ascendancyDebuffs(ascCombat().dummy)}</div>
    <div class="grid grid-cols-2 gap-2.5 text-center">
      <div>
        <div class="text-[9px] uppercase text-slate-400 leading-none">1s DPS</div>
        <div class="text-xs font-mono font-bold text-amber-300 mt-0.5">${dps1Txt}</div>
      </div>
      <div>
        <div class="text-[9px] uppercase text-slate-400 leading-none">5s DPS</div>
        <div class="text-xs font-mono font-bold text-cyan-300 mt-0.5">${dps5Txt}</div>
      </div>
    </div>
  </div>`;
  flag(el, 'hidden', false);
}

export function recordDropFeed(entry) {
  if (!entry || !Array.isArray(runtime.dropFeed)) return;
  if (!passesLootFilter(entry)) return;
  let key, label, icon = '', color = '#cbd5e1', tier = 0, addAmt = 1;
  if (entry.kind === 'currency') {
    const cur = CURRENCIES[entry.curId];
    if (!cur) return;
    key = `cur:${entry.curId}`;
    icon = cur.icon || '';
    label = cur.name;
    color = cur.beam || cur.color || '#fbbf24';
    tier = cur.tier || 0;
    addAmt = Math.max(1, Math.round(entry.amt || 1));
  } else if (entry.kind === 'deepecho') {
    key = 'deepecho';
    icon = '✧';
    label = 'Deepecho';
    color = entry.color;
    tier = 5;
  } else if (entry.kind === 'map') {
    key = 'map:' + entry.map.tier + entry.map.rarity;
    icon = '◈';
    label = `T${entry.map.tier} Map`;
    color = entry.color;
    tier = entry.tier;
  } else if (entry.kind === 'item' && entry.item) {
    const it = entry.item;
    if (it.rarity === 'unique') {
      const ut = UNIQUE_TIERS[it.utier ?? 2];
      key = `uniq:${it.name}`;
      icon = ut && ut.id === 0 ? '\uE104' : '\uE100';
      label = (ut && ut.id <= 1 ? `[T${ut.id}] ` : '') + it.name;
      color = ut ? ut.beam : '#fb923c';
      tier = ut && ut.id <= 1 ? 5 : 4;
    } else {
      const slotName = (it.slot || 'item').replace(/[0-9]+$/, '');
      const slotCap = slotName.charAt(0).toUpperCase() + slotName.slice(1);
      const rarCap = (it.rarity || 'normal').charAt(0).toUpperCase() + (it.rarity || 'normal').slice(1);
      const lt = dropTier(it);
      const ltTag = lt >= 4 ? ` [T${lt}]` : '';
      key = `gear:${it.rarity || 'normal'}:${slotName}`;
      icon = it.rarity === 'rare' ? (lt >= 4 ? '\uE100' : '◆') : it.rarity === 'magic' ? '◇' : '•';
      label = `${rarCap} ${slotCap}${ltTag}`;
      color = lt >= 4 ? LOOT_TIERS[lt].color : it.rarity === 'rare' ? '#facc15' : it.rarity === 'magic' ? '#60a5fa' : '#9ca3af';
      tier = lt >= 4 ? 3 : it.rarity === 'rare' ? 2 : it.rarity === 'magic' ? 1 : 0;
    }
  } else {
    return;
  }

  const baseTtl = tier >= 4 ? 10.0 : 6.5;
  const idx = runtime.dropFeed.findIndex(r => r.key === key);
  if (idx >= 0) {
    const row = runtime.dropFeed[idx];
    row.count += addAmt;
    row.streak += 1;
    row.ttl = baseTtl;
    row.maxTtl = baseTtl;
    // Move streaked drop to bottom (latest)
    runtime.dropFeed.splice(idx, 1);
    runtime.dropFeed.push(row);
  } else {
    runtime.dropFeed.push({
      key, kind: entry.kind, curId: entry.curId || null,
      icon, label, color, tier, count: addAmt, streak: 1,
      ttl: baseTtl, maxTtl: baseTtl
    });
    while (runtime.dropFeed.length > 6) {
      let evictIdx = runtime.dropFeed.findIndex(r => r.tier < 4);
      if (evictIdx < 0) evictIdx = 0;
      runtime.dropFeed.splice(evictIdx, 1);
    }
  }
  runtime._dropFeedDirty = true;
}

export function renderDropFeed() {
  const el = document.getElementById('dropFeed');
  if (!el) return;
  if (!runtime.dropFeed || !runtime.dropFeed.length) {
    if (el.innerHTML !== '') el.innerHTML = '';
    runtime._dropFeedDirty = false;
    return;
  }
  el.innerHTML = runtime.dropFeed.map(r => {
    const fade = r.ttl < 1.2 ? Math.max(0.12, r.ttl / 1.2) : 1;
    const isGold = r.curId === 'gold';
    const countTxt = isGold ? `+${r.count}` : (r.count > 1 ? `×${r.count}` : '');
    const streakGlow = r.streak >= 2 ? 'text-amber-200 font-extrabold' : 'text-slate-200 font-bold';
    return `<div class="drop-feed-row rounded px-2 py-0.5 text-[10.5px] flex items-center gap-1.5 shadow-md max-w-full" style="border-left-color:${r.color}; opacity:${fade.toFixed(2)}">
      <span class="shrink-0">${r.icon}</span>
      <span class="truncate font-medium" style="color:${r.color}">${r.label}</span>
      ${countTxt ? `<span class="shrink-0 font-mono text-[10px] ${streakGlow}">${countTxt}</span>` : ''}
    </div>`;
  }).join('');
  runtime._dropFeedDirty = false;
}

export function updateDropFeed(dt) {
  if (!Array.isArray(runtime.dropFeed) || !runtime.dropFeed.length) {
    if (runtime._dropFeedDirty) renderDropFeed();
    return;
  }
  let changed = !!runtime._dropFeedDirty;
  for (let i = runtime.dropFeed.length - 1; i >= 0; i--) {
    const r = runtime.dropFeed[i];
    const wasFading = r.ttl < 1.2;
    r.ttl -= dt;
    if (r.ttl <= 0) {
      runtime.dropFeed.splice(i, 1);
      changed = true;
    } else if (wasFading || r.ttl < 1.2) {
      changed = true;
    }
  }
  if (changed) renderDropFeed();
}

let flashTimer: ReturnType<typeof setTimeout>;
export function triggerDivineAlert(text = '✦ DIVINE ORB DROPPED! ✦', cls = 'text-amber-100') {
  const fl = document.getElementById('divineFlash');
  clearTimeout(flashTimer);
  fl.classList.add('active');
  flashTimer = setTimeout(() => fl.classList.remove('active'), 650);
  showLootBanner(text, cls);
}

export function showLootBanner(text, colorCls) {
  text = keyHints(text);
  const wrap = document.getElementById('lootBanner');
  document.getElementById('lootBannerInner').innerHTML = `<div class="font-arpg font-bold text-base tracking-wider ${colorCls}">${text}</div>`;
  wrap.classList.remove('hidden'); clearTimeout(wrap._t);
  wrap._t = setTimeout(()=>wrap.classList.add('hidden'), 2800);
}

function ascendancyDebuffs(e: Record<string,any>) {
  if (!e) return '';
  const tags = [];
  if (e.fullyBroken) tags.push('Armor Broken');
  if (e.marked) tags.push('Marked'+(e.weakness ? ' · +'+e.weakness+'% Crit' : ''));
  const a = e.ailments;
  if (a?.poisonStacks) tags.push('Poison \u00D7'+a.poisonStacks);
  if (a?.bleedStacks) tags.push('Bleed \u00D7'+a.bleedStacks);
  if (a?.isIgnited) tags.push('Ignite');
  if (a?.isFrozen) tags.push('Freeze');
  if (a) for (const name of ['Shock','Chill','Scorch','Brittle','Sap']) {
    const value = a[name.toLowerCase()+'Effect'];
    if (value) tags.push(name+' '+Math.round(value*1000)/10+'%');
  }
  if (e.withered?.length) tags.push('Withered x'+e.withered.length);
  if (e.malignantMadness>0) tags.push('Malignant Madness');
  if (e.intimidatedT>0) tags.push('Intimidated');
  if (e.ashCoverT>0) tags.push('Covered in Ash');
  if (e.frostCoverT>0) tags.push('Covered in Frost');
  if (e.wither>0) tags.push('Wither');
  if (e.foresight>0) tags.push('Foresight');
  if (e.bloodCurse>0) tags.push('Blood Curse');
  if (e.vulnerability>0) tags.push('Vulnerable');
  if (e.timeFreeze>0) tags.push('Time Freeze');
  if (e.stunT>0) tags.push('Stunned');
  if (e.curse) tags.push('Fate '+Math.round(e.curse.stored));
  return tags.join(' · ');
}

/** Edits the text node in place. Replacing it would make the Tailwind runtime rescan the page. */
function setText(el: Element | null, value: string) {
  if (!el || el.textContent === value) return;
  const node = el.firstChild;
  if (node?.nodeType === 3 && !node.nextSibling) (node as Text).data = value;
  else el.textContent = value;
}

function setHudText(id: string, value: string) {
  setText(document.getElementById(id), keyHints(value));
}

let lastTargetMods: string, lastSkillBar: string;
const cooldownSlots: { ov: HTMLElement, txt: HTMLElement, chBadge: HTMLElement }[] = [];

export function updateTargetBar() {
  const wrap = document.getElementById('targetBarWrap');
  const e = runtime.targetEnemy;
  if (!e || e.dead) { flag(wrap, 'hidden', true); return; }
  flag(wrap, 'hidden', false);
  const card = document.getElementById('targetBarCard');
  card.dataset.rank = e.isBoss ? 'boss' : e.rarity;
  setHudText('targetName', e.name);
  setHudText('targetMeta', `Lv.${runtime.monsterLevel} • ${Math.ceil(e.hp)}/${Math.ceil(e.maxHp)} ${ascendancyDebuffs(e)}`);
  document.getElementById('targetHpFill').style.width = `${Math.max(0, (e.hp/e.maxHp)*100)}%`;
  document.getElementById('targetEsFill').style.width = e.maxEs > 0 ? `${Math.max(0, (e.es/e.maxEs)*100)}%` : '0%';
  const tags = (e.mods || []).map(({name,color}) => ({name,color}));
  for (const c of e.curses || []) {
    const sk = SKILLS[c.id];
    const suppressed = c.kind==='hex' && e.hexproof && !c.bypassHexproof;
    tags.unshift({name:sk.icon+' '+sk.name+' '+(c.isAura ? 'Aura' : c.ground ? 'Ground' : c.kind==='mark' ? '∞' : Math.ceil(c.duration)+'s')+(suppressed ? ' (Hexproof)' : ''),
      color:suppressed ? '#94a3b8' : sk.color});
  }
  if (e.bane) tags.push({name:'Bane '+e.bane.remaining.toFixed(1)+'s',color:'#d8b4fe'});
  const mist = Math.round(deliriousPct(e));
  if (mist) tags.push({name:mist+'% Delirious',color:'#e2e8f0'});
  if (mist && e.deliriumMod) tags.push({name:e.deliriumMod,color:'#c084fc'});
  const exile = e.rogueExile;
  if (exile) {
    if (exile.isBodyguard) tags.push({name:'Bodyguard',color:'#fda4af'});
    if (exile.giantStage) tags.push({name:'Giant',color:'#fbbf24'});
    if (exile.isPossessed) tags.push({name:'Possessed',color:'#34d399'});
    if (exile.isExceptional) tags.push({name:'Exceptional · '+exile.shrineBuff.slice(7),color:'#fbbf24'});
    if (exile.hasAdditionalRewards) tags.push({name:'Additional Rewards',color:'#fde68a'});
  }
  const markup = tags.map(m =>
    `<span class="px-1.5 py-0.5 rounded bg-black/75 border text-[10px] font-semibold" style="color:${m.color};border-color:${m.color}66">${m.name}</span>`
  ).join('');
  if (lastTargetMods !== markup) {
    document.getElementById('targetMods').innerHTML = markup;
    lastTargetMods = markup;
  }
}

export function toggleHudDrawer(which) {
  document.getElementById('buffToggle').setAttribute('aria-expanded', 'false');
  const cur = document.getElementById('currencyDrawer');
  const menu = document.getElementById('tlMenuDrawer');
  if (which === 'currency') {
    if (menu) menu.classList.add('hidden');
    if (cur) cur.classList.toggle('hidden');
  } else if (which === 'menu') {
    if (cur) cur.classList.add('hidden');
    if (menu) menu.classList.toggle('hidden');
  } else {
    if (cur) cur.classList.add('hidden');
    if (menu) menu.classList.add('hidden');
  }
}

export function updateHUD() {
  const c = state.currencies;
  setText(document.getElementById('btnMapLabel'), atlasOpen(state) ? 'Atlas' : 'Path');
  setText(document.getElementById('hudGold'), String(c.gold || 0));
  setText(document.getElementById('hudTransmute'), String(c.transmute || 0));
  setText(document.getElementById('hudAugmentation'), String(c.augmentation || 0));
  setText(document.getElementById('hudAlteration'), String(c.alteration || 0));
  setText(document.getElementById('hudEssence'), String(c.essence || 0));
  setText(document.getElementById('hudRegal'), String(c.regal || 0));
  setText(document.getElementById('hudAlchemy'), String(c.alchemy || 0));
  setText(document.getElementById('hudScouring'), String(c.scouring || 0));
  setText(document.getElementById('hudChaos'), String(c.chaos || 0));
  setText(document.getElementById('hudExalted'), String(c.exalted || 0));
  setText(document.getElementById('hudDivine'), String(c.divine || 0));
  setText(document.getElementById('hudVaal'), String(c.vaal || 0));
  setText(document.getElementById('hudAnnulment'), String(c.annulment || 0));
  setText(document.getElementById('hudFracturing'), String(c.fracturing || 0));
  setText(document.getElementById('hudReflectingMist'), String(c.reflecting_mist || 0));
  setText(document.getElementById('hudVolatileVaal'), String(c.volatile_vaal || 0));
  setText(document.getElementById('hudHinekora'), String(c.hinekora || 0));
  setText(document.getElementById('hudMirror'), String(c.mirror || 0));
  setText(document.getElementById('hudCores'), String(c.energy_core || 0));
  setHudText('hudSplinters',String(c.simulacrum_splinter||0));
  setHudText('hudMistOrbs',String(Object.keys(DELIRIUM_ORBS).reduce((sum,key)=>sum+(c[key]||0),0)));
  setText(document.getElementById('hudBreach'), String(c.breach_splinter || 0));
  setText(document.getElementById('hudAbyss'), String(c.abyss_eye || 0));
  setText(document.getElementById('hudBones'), String(c.abyss_bone || 0));
  setText(document.getElementById('hudAncientBones'), String(c.ancient_bone || 0));
  setText(document.getElementById('hudAbyssOmen'), String(c.abyss_omen || 0));
  setText(document.getElementById('hudLegion'), String(c.legion_splinter || 0));
  setText(document.getElementById('hudExpArtifact'), String(c.expedition_artifact || 0));
  setText(document.getElementById('hudExpCoin'), String(c.expedition_coin || 0));
  setText(document.getElementById('hudTowerCoin'), String(c.tower_coin || 0));
  setText(document.getElementById('hudTowerToken'), String(c.tower_token || 0));
  setText(document.getElementById('hudVaultKey'), String(c.vault_keycard || 0));
  setText(document.getElementById('hudBaseMod'), String(c.base_mod || 0));
  const xpPctTxt = state.level >= MAX_PLAYER_LEVEL ? 'MAX' : `${((state.xp / Math.max(1, state.nextXp)) * 100).toFixed(1)}% XP`;
  setHudText('charInfoText', `Lv.${state.level} ${currentAscendancy()?.name ?? CLASSES[state.classId].name} • ${xpPctTxt}`);
  const lf = LOOT_FILTERS[state.lootFilter] || LOOT_FILTERS.all;
  const lfBtn = document.getElementById('btnLootFilter');
  if (lfBtn) {
    const custom = !!(state.lootFilterOverrides?.[state.lootFilter] || state.lootGearRules?.[state.lootFilter]?.length);
    setText(lfBtn, `\uE12C Filter: ${lf.label}${custom ? '*' : ''}`);
    lfBtn.title = `Loot Filter: ${custom ? 'Customized ' + lf.label : lf.desc} (Click to edit)`;
    const cls = `arpg-btn rounded py-1 font-semibold ${lf.cls}`;
    if (lfBtn.className !== cls) lfBtn.className = cls;
  }
  setText(document.getElementById('btnMagnet'), state.magnet !== false ? '\uE12E ON' : '\uE12E OFF');

  document.getElementById('ascChoose').hidden = !!state.ascendancyId || !getTotalAscendancyPoints() || !optionsFor(state.classId).length;
  const ptBadge = document.getElementById('unspentPtsBadge');
  if (state.unspentPts > 0) { flag(ptBadge, 'hidden', false); setText(ptBadge, `${state.unspentPts} Pt ${hint("tree")}`); ptBadge.onclick = ()=>openModal('tree'); }
  else flag(ptBadge, 'hidden', true);

  const tribBtn = document.getElementById('ritualTributeBtn');
  if (tribBtn) {
    if (runtime.mode === 'map' && runtime.ritual && (runtime.ritual.completed > 0 || runtime.ritual.tribute > 0)) {
      flag(tribBtn, 'hidden', false);
      setText(document.getElementById('hudTribute'), String(runtime.ritual.tribute));
    } else flag(tribBtn, 'hidden', true);
  }

  const barEl = document.getElementById('skillBar');
  if (barEl) {
    const markup = Array.from({ length: 6 }, (_, i) => {
      const sid = state.hotbar?.[i] || null;
      const keyLabel = skillKeyLabel(state.skillKeys[i]);
      const isSpaceSlot = i === 5;
      if (!sid || !SKILLS[sid]) {
        return `<button data-action="open-skills-slot" data-idx="${i}" class="tl-skill-btn relative w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center text-xs text-slate-500 ${isSpaceSlot ? 'border-cyan-400/55' : ''}"><span>+</span><span class="absolute -bottom-1 left-1/2 -translate-x-1/2 text-[8.5px] bg-black/95 border ${isSpaceSlot ? 'border-cyan-500/50 text-cyan-300' : 'border-slate-700'} px-1 rounded font-mono">${keyLabel}</span></button>`;
      }
      const sk = SKILLS[sid];
      const totem = getEffectiveSkillTags(sk,state.skillSupports[sid]).includes('Totem');
      const trigger = ['coc','cwc'].find(id=>state.skillSupports[sid]?.includes(id) && isSupportCompatible(SKILLS[sid],id,state.skillSupports[sid]));
      const isMov = sk.type.startsWith('dash_');
      const borderCls = (isSpaceSlot || isMov) ? 'border-cyan-400/75' : '';
      return `<button aria-label="${sk.name}" data-hotbar-slot="${i}" ${weaponError(sk,state.equipped,state.skillSupports[sid]) ? 'style="border:2px solid #e11d48;opacity:.5"' : ''} data-action="cast-skill" data-id="${sid}" data-tip="skill" data-sid="${sid}" class="tl-skill-btn relative w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center text-lg ${borderCls}">
        ${gemArt(sid,sk.color,'active',40)}
        <span class="skill-cd-overlay hidden" data-cd-overlay="${i}"></span>
        <span class="skill-cd-text hidden" data-cd-text="${i}"></span>
        <span class="absolute -bottom-1 left-1/2 -translate-x-1/2 z-10 text-[8.5px] bg-black/95 border ${isSpaceSlot || isMov ? 'border-cyan-500/50 text-cyan-300' : 'border-amber-500/40 text-amber-200'} px-1 rounded font-mono">${keyLabel}</span>
        <span class="hidden absolute ${trigger ? '-bottom-0.5 -right-1.5' : '-top-1 -right-1'} z-10 text-[9px] bg-emerald-700/95 border border-emerald-300/70 px-1 rounded-full text-white font-mono font-bold" data-charge-badge="${i}"></span>
        ${totem ? '<span class="absolute -top-1 -right-1 z-10 text-[8px] bg-violet-800 px-1 rounded text-white font-bold">Totem</span>' : ''}
        ${trigger ? `<span class="absolute -top-1 -right-1 z-10 text-[8px] bg-rose-600 px-1 rounded text-white font-bold">${SUPPORT_GEMS[trigger].short}</span>` : ''}
      </button>`;
    }).join('');
    if (lastSkillBar !== markup) {
      barEl.innerHTML = lastSkillBar = markup;
      cooldownSlots.length = 0;
    }
  }
}

export function showShadowReward(quality: string, name: string, bonus: string) {
  const card = document.createElement('div');
  card.className = 'shadow-reward shadow-' + quality;
  card.innerHTML = '<div class="shadow-seal"><svg><use href="#shadowVial"/></svg></div>'
    + '<div><small>' + quality + ' Bottled Shadow</small><strong>' + name + '</strong><span>' + bonus + '</span></div>';
  document.getElementById('shadowRewards').appendChild(card);
  setTimeout(() => card.remove(), 3900);
}

function updateOverrealmHUD() {
  const run = runtime.overrealm;
  const panel = document.getElementById('overrealmHud');
  if (panel.hidden !== !run) panel.hidden = !run;
  if (!run) return;
  const set = (id: string, value: string) => {
    value = keyHints(value);
    const el = document.getElementById(id);
    if (el.textContent !== value) el.textContent = value;
  };
  const filled = run.floorKills >= run.earlyFinishKills;
  const door = run.everyDoor ? `${run.keeperChance}% Doorkeeper first` : run.advanceChance ? `${run.advanceChance}% to advance` : `${run.keeperChance}% Doorkeeper chance`;
  const deeper = run.phase === 'cleared' && runtime.leagues.overrealm[0]?.kind === 'deeper';
  const stage = run.phase === 'cleared' ? (!run.seconds && (deeper || !filled) ? 'Time expired' : 'Cleared')
    : run.phase === 'keeper' ? 'Doorkeeper' : run.disturbance || 'Containment';
  set('overrealmFloor', `Floor ${run.floor}/4 · ${stage}`);
  const quantity = run.ordinaryQuantity < 0.9 && run.phase !== 'keeper' ? Math.round(run.ordinaryQuantity / 0.9 * 100) + '% loot | ' : '';
  set('overrealmTime', quantity + (run.phase === 'hunt' ? `${Math.ceil(run.seconds)}s · [T] Return` : '[T] Return'));
  const fill = document.getElementById('overrealmFill');
  fill.style.width = Math.min(100, 100 * run.floorKills / run.earlyFinishKills) + '%';
  fill.classList.toggle('contained', filled);
  document.getElementById('shadowDoor').classList.toggle('earned', filled);
  for (const [i, id] of ['shadowFirst', 'shadowSecond'].entries()) {
    const marker = document.getElementById(id);
    marker.hidden = !run.shadowKills[i];
    marker.classList.toggle('earned', run.floorKills >= run.shadowKills[i]);
  }
  const next = run.shadowKills.find(kills => kills > run.floorKills);
  set('overrealmGoal', run.phase === 'cleared' ? (deeper ? '[F] Enter next floor' : '[F] Return to map with loot')
    : run.phase === 'keeper' ? 'Defeat the Doorkeeper · Dodge the seals'
    : filled ? 'Contained · [F] End floor early'
    : run.floorKills + '/' + run.earlyFinishKills + ' kills to contain · ' + door);
  document.getElementById('overrealmShadows').classList.toggle('earned', run.shadows.length > 0);
  set('overrealmShadows', 'Bottled Shadows ×' + run.shadows.length
    + (next && run.phase === 'hunt' ? ' · Next in ' + (next - run.floorKills) + (next - run.floorKills === 1 ? ' kill' : ' kills') : ' · ' + run.floorKills + ' slain'));
}

function updateDeliriumHUD() {
  const panel=document.getElementById('deliriumHud'), d=runtime.leagues?.delirium;
  const active=d?.state==='active';
  panel.classList.toggle('hidden',!active);
  document.body.classList.toggle('in-mist',!!deliriousPct(runtime.player));
  if (!active) return;
  const s=runtime.simulacrumState;
  const pct=Math.round(deliriousPct(runtime.player));
  panel.querySelector('button').classList.toggle('hidden',d.mode!=='mirror');
  setHudText('mistStatus',pct+'% Delirious'+(s?' · Wave '+s.wave+'/15 · '+s.lives+' portals':''));
  const tiles=document.getElementById('mistTiles');
  const labels=d.tiles.map(t=>t.type+(t.bonus?' + '+t.bonus:'')+(s?'':' · '+t.tier));
  if (tiles.dataset.labels!==labels.join('|')) {
    tiles.dataset.labels=labels.join('|');
    tiles.replaceChildren(...labels.map(label=>{
      const span=document.createElement('span');
      span.textContent=span.title=label;
      return span;
    }));
  }
  const left=s?runtime.enemies.filter(e=>!e.dead).length:0;
  const progress=s?(s.wave ? 1-left/Math.max(1,runtime.totalMapMobs) : 0):d.progress/d.cost;
  document.getElementById('mistProgress').style.width=Math.max(0,100*progress)+'%';
  setHudText('mistHint',s ? (s.fighting ? left+' left · '+[...new Set(s.mods)].map(m=>m+' ×'+s.mods.filter(x=>x===m).length).join(' · ')
    : s.wave===15?'Complete · [T] Return':'[F] Start wave '+(s.wave+1)) :
    d.banked?'Unbroken fog · Rewards burst when the boss dies':d.mode==='map'?'Permanent fog · Loot drops each tier':d.paused?'Fog paused':!pct?'Return to fog · '+d.outOfFogTimer.toFixed(1)+'s':
    d.lb.deliriumEndless?'Endless fog':d.innerR?'Stay ahead of the silver ring':'Fog recedes in '+Math.ceil(18+d.lb.deliriumDelay-d.elapsed)+'s');
}

/** Green or red edges of the screen while an altar of the Blood Convoy demands movement or stillness. */
function updateStance() {
  const s = runtime.deepEcho?.stance, veil = document.getElementById('stanceVeil');
  const look = s ? s.kind + ' ' + s.phase : '';
  if ((veil.className || '') !== look) veil.className = look;
  if (s) setHudText('stanceText', s.phase === 'hold' ? s.kind === 'move' ? 'KEEP MOVING!' : 'STAND STILL!'
    : (s.kind === 'move' ? 'Move in ' : 'Stand still in ') + Math.ceil(s.left));
}

function updateEchoVeils() {
  updateStance();
  const run = runtime.deepEcho;
  const outside = run?.trainStarted && !run.completed && !run.objectiveFailed && run.tetherGrace < 1;
  for (const [id, level] of [['deepEchoVeil', awakeningDarkness()], ['tetherVeil', outside ? 1 - .75 * run.tetherGrace : 0]] as const) {
    const veil = document.getElementById(id), opacity = level.toFixed(2);
    if (veil.style.opacity !== opacity) veil.style.opacity = opacity;
  }
}

/** Shows a league objective, or hides the pill without a message. */
export function setLeaguePill(message: string, league: LeagueArt | null) {
  const pill = document.getElementById('leagueHudPill');
  if (!pill) return;
  // Rewriting an unchanged class still makes the Tailwind runtime rescan the page.
  if (pill.classList.contains('hidden') === !!message) pill.classList.toggle('hidden', !message);
  if (!message) return;
  const badge = document.getElementById('leagueHudBadge') as HTMLImageElement;
  if (badge.hidden !== !league) badge.hidden = !league;
  const src = './assets/leagues/' + league + '-badge.png';
  if (league && badge.getAttribute('src') !== src) badge.src = src;
  const label = document.getElementById('leagueHudText');
  const text = keyHints(message);
  if (label.textContent !== text) label.textContent = text;
}

export function updateBarsHUD() {
  const editHideout = document.getElementById('editHideout');
  if (editHideout.hidden !== (runtime.mode !== 'hideout')) editHideout.hidden = runtime.mode !== 'hideout';
  updateMapTracker();
  updateDeliriumHUD();
  updateOverrealmHUD();
  updateEchoVeils();
  const panel = document.getElementById('mirageHud');
  const run = runtime.mirage;
  const entry = runtime.leagues?.mirage;
  const nearby = entry && Math.hypot(entry.x-runtime.player.x, entry.y-runtime.player.y) <= 130;
  panel.classList.toggle('hidden', !run && !nearby);
  if (nearby) setHudText('mirageHud', '[F] View the djinn’s wish');
  if (run) {
    const goal = run.guards.size ? 'Wardens remaining · ' + run.guards.size : 'Djinn freed · [F] Return at portal';
    const stacks = run.wish === 'souls' ? ' × ' + run.souls : '';
    setHudText('mirageHud', goal + ' — ' + wishes[run.wish] + stacks);
  }
  const p = runtime.player, st = getPlayerStats();
  document.getElementById('hpOrbFill').style.height = `${Math.max(0, (p.hp/p.maxHp)*100)}%`;
  setHudText('hpText', `${Math.ceil(p.hp)}/${p.maxHp}`);
  const llEl = document.getElementById('lowLifeVignette');
  if (llEl) {
    const vitalPct = (st.keystones.has('ci') && p.maxEs > 0)
      ? (p.es / Math.max(1, p.maxEs))
      : (p.hp / Math.max(1, p.maxHp));
    if (vitalPct <= 0.35) {
      flag(llEl, 'active', true);
      flag(llEl, 'critical', vitalPct <= 0.18);
      llEl.style.opacity = String(Math.min(1, 0.32 + ((0.35 - vitalPct) / 0.35) * 0.68).toFixed(2));
    } else {
      flag(llEl, 'active', false); flag(llEl, 'critical', false);
      llEl.style.opacity = '0';
    }
  }
  const esEl = document.getElementById('esText');
  if (p.maxEs > 0) { flag(esEl, 'hidden', false); const es = `${Math.ceil(p.es)} ES`; setText(esEl, es); document.getElementById('esOrbRing').style.borderColor = 'rgba(34,211,238,0.75)'; }
  else { flag(esEl, 'hidden', true); document.getElementById('esOrbRing').style.borderColor = 'rgba(34,211,238,0)'; }
  const flame = st.asc.pyromanticPact;
  const resource = flame ? ascCombat().flame : p.mp;
  const mpResPct = st.reservedMpPct || 0;
  document.getElementById('mpOrbFill').style.height = `${Math.max(0, Math.min(100 - mpResPct, (resource/Math.max(1, p.maxMp))*100))}%`;
  const resOrb = document.getElementById('mpOrbReserved');
  if (resOrb) resOrb.style.height = `${mpResPct}%`;
  setHudText('mpText', `${flame ? "\uE107 " : ""}${Math.ceil(resource)}/${st.effectiveMaxMp}`);
  document.getElementById('xpBarFill').style.width = state.level >= MAX_PLAYER_LEVEL ? '100%' : `${Math.min(100, (state.xp / Math.max(1, state.nextXp)) * 100)}%`;
  const xpPctHud = state.level >= MAX_PLAYER_LEVEL ? 'MAX' : `${((state.xp / Math.max(1, state.nextXp)) * 100).toFixed(1)}% XP`;
  setHudText('charInfoText', `Lv.${state.level} ${currentAscendancy()?.name ?? CLASSES[state.classId].name} • ${xpPctHud}`);
  setHudText('flaskHpCharges', `${p.flasks.hp}/5`);
  setHudText('flaskMpCharges', `${p.flasks.mp}/5`);

  for (let i = 0; i < 6; i++) {
    const slot = cooldownSlots[i] ??= {
      ov: document.querySelector(`[data-cd-overlay="${i}"]`),
      txt: document.querySelector(`[data-cd-text="${i}"]`),
      chBadge: document.querySelector(`[data-charge-badge="${i}"]`)
    };
    if (!slot?.ov || !slot.txt) continue;
    const { ov, txt, chBadge } = slot;
    const sid = state.hotbar?.[i];
    const sk = sid ? SKILLS[sid] : null;
    if (!sk) {
      flag(ov, 'hidden', true);
      flag(txt, 'hidden', true);
      if (chBadge) flag(chBadge, 'hidden', true);
      continue;
    }
    const links = state.skillSupports[sid] || [];
    const maxCh = links.some(id=>SUPPORT_GEMS[id]?.extraCharges)
      ? computeSkillCastParams(sid,st,links.slice(0,getSkillSockets(sid))).maxCharges : sid==='flame_dash' ? 3 : 1;
    const previousMax = runtime.skillChargeMax?.[sid] || maxCh;
    const curCh = Math.min(maxCh,(runtime.skillCharges?.[sid] ?? previousMax) + Math.max(0,maxCh-previousMax));
    if (chBadge) {
      if (maxCh > 1) {
        setText(chBadge, String(curCh));
        flag(chBadge, 'hidden', false);
      } else {
        flag(chBadge, 'hidden', true);
      }
    }
    const isMov = sk.type.startsWith('dash_');
    const skillRem = runtime.skillCds?.[sid] || 0;
    const skillMax = runtime.skillCdMax?.[sid] || sk.cd || 1;
    const gcdRem = isMov ? (runtime.movementGlobalCooldown || 0) : 0;
    const gcdMax = isMov ? (runtime.movementGlobalCooldownMax || 1) : 1;
    const actionRem = runtime.skillChargeUseLock?.[sid] || 0;
    const effectiveSkillRem = maxCh>1 && curCh>0 ? actionRem : Math.max(skillRem,actionRem);
    const rem = Math.max(effectiveSkillRem, gcdRem);
    const noMana = runtime.manaWaiting === sid;
    flag(ov, 'skill-no-mana', noMana);
    if (noMana) {
      flag(ov, 'skill-cd-gcd', false);
      flag(ov, 'hidden', false);
      setText(txt, 'MANA');
      flag(txt, 'hidden', false);
    } else if (rem > 0.02) {
      const usingGcd = isMov && gcdRem > 0 && gcdRem >= effectiveSkillRem;
      const maxCd = Math.max(0.05, usingGcd ? gcdMax : skillMax);
      const deg = Math.min(360, Math.max(0, (rem / maxCd) * 360));
      ov.style.setProperty('--cd-deg', `${deg.toFixed(1)}deg`);
      flag(ov, 'skill-cd-gcd', usingGcd);
      flag(ov, 'hidden', false);
      const label = rem.toFixed(1);
      setText(txt, label);
      flag(txt, 'hidden', false);
    } else {
      flag(ov, 'hidden', true);
      flag(ov, 'skill-cd-gcd', false);
      flag(txt, 'hidden', true);
    }
  }

  const hudBuffs = buildHudBuffs(p, st);
  if (p.riverCharges && st.uniques.has('solid_river')) hudBuffs.push({
    key:'solidRiver', label:'Burst', icon:'\uE129', title:'Solid River', pillClass:'',
    category:'Spell Burst', accentColor:'#67e8f9', stacks:p.riverCharges + '/3',
    stats:['Discharge to repeat a spell and recover 10% of missing Life and Energy Shield.']
  });
  const buffBarEl = document.getElementById('buffBar');
  if (buffBarEl) reconcileBuffBar(buffBarEl, hudBuffs);
  // The encounter panel already displays these stacks, so only register their tooltip.
  const hunt = runtime.overrealm;
  const bottles = document.getElementById('shadowBottles');
  if (bottles.childElementCount > (hunt?.shadows.length ?? 0)) bottles.replaceChildren();
  if (hunt?.shadows.length) {
    hudBuffs.push({
      key:'overrealmShadows', label:'Shadows', pillClass:'', icon:'\uE129', title:'Bottled Shadows',
      category:'Until you leave the Overrealm', accentColor:'#c7d2fe', stacks:String(hunt.shadows.length),
      stats:OVERREALM_SHADOWS.filter(s => hunt[s.stat]).map(s => s.name + ' +' + hunt[s.stat] + '% ' + s.label)
    });
    hunt.shadows.forEach(({ quality, name, bonus }, i) => {
      const key = 'shadowBottle' + i;
      const category = quality + ' Bottled Shadow';
      if (i >= bottles.childElementCount) {
        const bottle = document.createElement('span');
        bottle.className = 'shadow-bottle shadow-' + quality;
        bottle.dataset.tip = 'buff';
        bottle.dataset.buffKey = key;
        bottle.setAttribute('aria-label', category + ', ' + name + ', ' + bonus);
        bottle.innerHTML = '<svg aria-hidden="true"><use href="#shadowVial"/></svg>';
        bottles.appendChild(bottle);
      }
      hudBuffs.push({
        key, label:name, pillClass:'', icon:'', title:name, category,
        accentColor:'#c7d2fe', stats:[bonus]
      });
    });
  }
  syncActiveBuffTooltip(hudBuffs);

  const sbPrompt = document.getElementById('strongboxPrompt');
  if (sbPrompt) {
    const nearBox = runtime.mode === 'map'
      ? (runtime.strongboxes || []).find(b => b.state === 'closed' && Math.hypot(b.x - p.x, b.y - p.y) <= 130)
      : null;
    if (nearBox) {
      const c = state.currencies || {};
      const mods = nearBox.mods || [];
      const orbCounts = STRONGBOX_CRAFT_ORBS.map(o => `${o.id}:${c[o.id] || 0}`).join(',');
      const modKey = mods.map(m => `${m.id}:${m.val ?? ''}:${m.variant ?? ''}`).join('|');
      const promptKey = `${nearBox.id}|${nearBox.rarity}|${nearBox.corrupted ? 1 : 0}|${modKey}|${orbCounts}`;
      if (promptKey !== lastStrongboxPromptKey) {
        lastStrongboxPromptKey = promptKey;
        const tMeta = STRONGBOX_TYPES[nearBox.boxType] || { icon: '\uE112', name: 'Strongbox' };
        const rMeta = STRONGBOX_RARITY_META[nearBox.rarity] || STRONGBOX_RARITY_META.normal;
        const totals = computeStrongboxTotals(nearBox);
        const totalParts = [`+${totals.iiqPct}% IIQ`, `+${totals.iirPct}% IIR`];
        if (totals.chestLevelBonus > 0) totalParts.push(`+${totals.chestLevelBonus} Lv`);
        const isUnique = nearBox.rarity === 'unique';
        const isCorrupted = !!nearBox.corrupted;
        const visibleOrbs = isUnique || isCorrupted
          ? []
          : STRONGBOX_CRAFT_ORBS.filter(o => currencyOpen(state, o.id)).filter(o => {
              if (nearBox.rarity === 'normal') return o.id === 'transmute' || o.id === 'alchemy' || o.id === 'vaal';
              if (nearBox.rarity === 'magic') return o.id === 'transmute' || o.id === 'regal' || o.id === 'scouring' || o.id === 'annulment' || o.id === 'divine' || o.id === 'vaal';
              return o.id === 'chaos' || o.id === 'exalted' || o.id === 'scouring' || o.id === 'annulment' || o.id === 'divine' || o.id === 'vaal';
            });
        const modListHtml = mods.length
          ? mods.map(m => {
              const isPrefix = (m.slot || (m.kind === 'reward' ? 'suffix' : 'prefix')) === 'prefix';
              if (isPrefix) {
                const scalerParts: string[] = [];
                if (m.rewardIiq) scalerParts.push(`+${m.rewardIiq}%Q`);
                if (m.rewardIir) scalerParts.push(`+${m.rewardIir}%R`);
                const scaler = scalerParts.length ? `<span class="text-[9px] font-mono text-amber-200/80 shrink-0">${scalerParts.join(' ')}</span>` : '';
                return `<div class="flex items-start justify-between gap-2 text-[10.5px] leading-tight text-rose-200"><span class="min-w-0"><span class="font-mono text-[9px] text-rose-400 mr-1">[P]</span>${m.desc}</span>${scaler}</div>`;
              }
              return `<div class="text-[10.5px] leading-tight text-emerald-200"><span class="font-mono text-[9px] text-emerald-400 mr-1">[S]</span>${m.desc}</div>`;
            }).join('')
          : '<div class="text-[10.5px] text-slate-400 italic py-1">Normal Strongbox — apply currency below to roll modifiers.</div>';
        const footerHtml = isUnique
          ? '<div class="text-[10px] text-orange-300/90 text-center font-semibold shrink-0">Unique Strongbox — Modifiers cannot be altered</div>'
          : isCorrupted
            ? '<div class="text-[10px] text-red-400 text-center font-bold uppercase tracking-wider shrink-0">\uE138 Corrupted — Cannot be modified</div>'
            : `<div class="flex flex-wrap items-center gap-1 shrink-0">${visibleOrbs.map(o => {
                const cnt = c[o.id] || 0;
                const enabled = cnt >= 1 && canApplyOrbToStrongbox(nearBox, o.id);
                const curCls = o.coinCls ? `${o.coinCls} ` : '';
                return `<button data-action="craft-strongbox" data-id="${nearBox.id}" data-orb="${o.id}" title="${o.tip}" class="${curCls}arpg-btn rounded px-1.5 py-0.5 text-[10px] font-bold ${o.textCls}" ${enabled ? '' : 'disabled'}>${o.label} (${cnt})</button>`;
              }).join('')}</div>`;
        const corruptPill = isCorrupted
          ? '<span class="px-1 py-0.5 rounded bg-red-950/90 border border-red-400/70 text-[8.5px] font-bold uppercase text-red-300">Corrupted</span>'
          : '';
        sbPrompt.innerHTML = `<div class="arpg-panel rounded-lg border shadow-xl text-xs" style="border-color:${rMeta.border}">
          <div class="flex items-center justify-between gap-2 shrink-0">
            <div class="min-w-0 flex items-center gap-1.5">
              <span class="font-bold truncate" style="color:${rMeta.color}">${tMeta.icon} ${rMeta.label} ${tMeta.name}</span>
              ${corruptPill}
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <span class="text-[9.5px] font-mono text-emerald-300">${totalParts.join(' · ')}</span>
              <button data-action="open-strongbox" data-id="${nearBox.id}" class="arpg-btn rounded px-2 py-0.5 text-[10.5px] font-bold text-amber-200 border-amber-400/70">${hint("interact")} Open</button>
            </div>
          </div>
          <div class="flex-1 min-h-0 overflow-y-auto space-y-0.5 pr-1 border-y border-slate-700/60 py-1">${modListHtml}</div>
          ${footerHtml}
        </div>`;
      }
      flag(sbPrompt, 'hidden', false);
    } else {
      lastStrongboxPromptKey = '';
      flag(sbPrompt, 'hidden', true);
    }
  }
}

export function useFlask(type) {
  const p = runtime.player; if (p.flasks[type] <= 0) return;
  const stats = getPlayerStats();
  if (type === "mp" && stats.asc.pyromanticPact) return;
  if (!stats.gear.flaskSaving || Math.random()*100 >= stats.gear.flaskSaving) p.flasks[type]--;
  const mbBoost = (1+(stats.gear.flaskRecovery || 0)/100)*(stats.asc.sacredFlow ? 1.2 : 1);
  if (state.ascendancyId) emit('ASCENDANCY_FLASK',{type,boost:mbBoost,duration:4*(1+(stats.gear.flaskDuration || 0)/100),damage:stats.dmgByElem.chaos});
  if (type === 'hp') { p.hp = Math.min(Math.max(p.hp,p.maxHp), p.hp + p.maxHp*0.45*mbBoost*stats.lifeRecovery); spawnFloater(p.x, p.y-24, '+LIFE', '#4ade80', false); }
  else { p.mp = Math.min(p.maxMp, p.mp + p.maxMp*0.5*mbBoost); spawnFloater(p.x, p.y-24, '+MANA', '#60a5fa', false); }
  mark('flask');
  audio.playDash();
}

function formatAuraBuffStats(au: Record<string, any>, sc: number): string[] {
  const x = au.stats || {};
  const lines: string[] = [];
  if (x.armor) lines.push(`+${Math.round(x.armor * sc)} Armor`);
  if (x.eva) lines.push(`+${Math.round(x.eva * sc)} Evasion Rating`);
  if (x.es) lines.push(`+${Math.round(x.es * sc)} Maximum Energy Shield`);
  if (x.dmg) lines.push(`+${Math.round(x.dmg * sc)} Added Physical & Spell Damage`);
  if (x.dmgPct) lines.push(`+${Math.round(x.dmgPct * sc)}% Increased Global Damage`);
  if (x.physDmgPct) lines.push(`+${Math.round(x.physDmgPct * sc)}% Increased Physical Damage`);
  if (x.fireDmgPct) lines.push(`+${Math.round(x.fireDmgPct * sc)}% Increased Fire Damage`);
  if (x.coldDmgPct) lines.push(`+${Math.round(x.coldDmgPct * sc)}% Increased Cold Damage`);
  if (x.lightDmgPct) lines.push(`+${Math.round(x.lightDmgPct * sc)}% Increased Lightning Damage`);
  if (x.chaosDmgPct) lines.push(`+${Math.round(x.chaosDmgPct * sc)}% Increased Chaos Damage`);
  if (x.crit) {
    const val = Math.floor(x.crit * sc + 1e-6);
    if (val > 0) lines.push(`+${val}% Critical Strike Chance`);
  }
  if (x.critMulti) lines.push(`+${Math.round(x.critMulti * sc)}% Critical Strike Multiplier`);
  if (x.atkSpd) lines.push(`+${Math.round(x.atkSpd * sc)}% Attack & Cast Speed`);
  if (x.speed) lines.push(`+${Math.round(x.speed * sc)} Movement Speed`);
  if (x.dodge) {
    const val = Math.floor(x.dodge * sc + 1e-6);
    if (val > 0) lines.push(`+${val}% Dodge Chance`);
  }
  if (x.res) lines.push(`+${Math.round(x.res * sc)}% All Elemental Resistances`);
  if (x.physDr) {
    const val = Math.min(45, Math.floor(x.physDr * sc + 1e-6));
    if (val > 0) lines.push(`+${val}% Physical Damage Reduction`);
  }
  if (x.esRecharge) lines.push(`+${Math.round(x.esRecharge * sc)}% Faster Energy Shield Recharge`);
  if (x.immuneAil) lines.push('Immune to Chill & Bleed');
  if (x.hpRegen) lines.push(`+${Math.round(x.hpRegen * sc)} Life Regenerated per Second`);
  if (x.lifeRegenPct) lines.push(`+${Math.min(6, Number((x.lifeRegenPct * sc).toFixed(2)))}% Max Life Regenerated per Second`);
  if (x.physAsExtraFire) lines.push(`Gain +${Math.min(50, Math.round(x.physAsExtraFire * sc))}% Physical Damage as Extra Fire`);
  if (x.moreDot) lines.push(`+${Math.min(45, Math.round(x.moreDot * sc))}% More Damage Over Time`);
  if (x.skillDurationPct) lines.push(`+${Math.min(40, Math.round(x.skillDurationPct * sc))}% Increased Skill Effect Duration`);
  if (x.moreSpellDmg) lines.push(`+${Math.min(40, Math.round(x.moreSpellDmg * sc))}% More Spell Damage`);
  if (x.spellCritPct) lines.push(`+${Math.min(80, Math.round(x.spellCritPct * sc))}% Increased Spell Critical Strike Chance`);
  if (x.herald === 'ice') lines.push('Frozen enemies shatter in a Cold AoE on kill');
  if (x.herald === 'thunder') lines.push('Shocked enemies call lightning bolts on kill');
  if (x.herald === 'ash') lines.push('Direct overkill burns nearby foes for 4s (does not chain)');
  if (x.zealotryGround) lines.push('Creates Consecrated Ground when hitting Rares or Bosses');
  return lines;
}

function formatShrineBuffStats(shrineId: string, mult: number, clsSpeed: number): string[] {
  switch (shrineId) {
    case 'shrine_accel':
      return [
        `+${Math.round(clsSpeed * 0.50 * mult)} Movement Speed (+${Math.round(50 * mult)}% Base)`,
        `+${Math.round(50 * mult)}% Attack & Cast Speed`,
        `+${Math.round(50 * mult)}% Projectile Speed`,
      ];
    case 'shrine_brutal':
      return [
        `+${Math.round(40 * mult)}% More Damage`,
        `+${Math.round(25 * mult)}% Area of Effect`,
        `+${Math.round(30 * mult)}% Knockback / Stun`,
      ];
    case 'shrine_diamond':
      return ['100% Critical Strike Chance (Guaranteed Crits)'];
    case 'shrine_echo':
      return [
        `+${Math.round(45 * mult)}% Attack & Cast Speed`,
        'Skills Echo (1 repeat at 80% Damage)',
      ];
    case 'shrine_massive':
      return [
        `+${Math.round(40 * mult)}% Increased Maximum Life`,
        `+${Math.round(40 * mult)}% Area of Effect`,
        '1.25× Hero Size',
      ];
    case 'shrine_replenish':
      return [`Regenerate ${Number((10 * mult).toFixed(1))}% Max Life, Mana & ES per Second`];
    case 'shrine_impenetrable':
      return [
        `+${Math.round(100 * mult)}% Increased Armor & Evasion`,
        `+${Math.round(25 * mult)}% Physical Damage Reduction`,
        'Immune to Chill, Freeze & Stun',
      ];
    case 'shrine_gloom':
      return [
        `Gain +${Math.round(25 * mult)}% of Damage as Extra Chaos`,
        'Slain foes explode for 15% Max HP Chaos AoE',
      ];
    case 'shrine_covetous':
      return [
        `+${Math.round(60 * mult)}% Increased Item Quantity (IIQ)`,
        `+${Math.round(100 * mult)}% Increased Item Rarity (IIR)`,
      ];
    case 'shrine_divine':
      return ['Invulnerable (Cannot take damage)'];
    default:
      return [SHRINES[shrineId]?.playerDesc || 'Active Shrine Buff'];
  }
}

export function buildHudBuffs(p: any, st: Record<string, any>): HudBuffInfo[] {
  const buffs: HudBuffInfo[] = [];
  function count(key:string,icon:string,n:number,max:number) {
    const label = key+': '+n+' / '+max;
    buffs.push({key,label,title:label,category:'Active skills',icon,stacks:n+'/'+max,stats:[label],
      accentColor:'#fbbf24',pillClass:'buff-pill pointer-events-auto px-2 py-0.5 rounded border border-amber-400/60 bg-black/80 text-[10px] text-amber-200'});
  }
  if (runtime.crawler) count('Virulence','V',runtime.crawler.stacks,40);
  const trophies = st.tree?.trophies;
  if (trophies) {
    const seconds = remaining('trophies');
    const stacks = trophies+'/'+TROPHY_CAP, duration = Math.ceil(seconds)+'s';
    buffs.push({
      key:'trophies', title:'Worthy Foe', category:'Ascendancy', icon:'T',
      label:'Trophies '+stacks+' ('+duration+')', stacks, duration, timerFraction:seconds/TROPHY_DURATION,
      stats:[((st.gear.trophyMore-1)*100).toFixed(1)+'% more Attack Damage',
        2*trophies+'% increased Attack and Movement Speed', 4*trophies+'% increased Armour and Evasion'],
      accentColor:'#fbbf24',pillClass:'buff-pill pointer-events-auto px-2 py-0.5 rounded border border-amber-400/60 bg-black/80 text-[10px] text-amber-200'
    });
  }
  const hive = st.heralds.herald_of_the_hive;
  if (hive) count('Otherworldly Pressure','P',Math.ceil(p.otherworldlyPressure || 0),hive.maxPressure);
  if (p.sacredWisps?.length) count('Sacred Wisps','✧',p.sacredWisps.length,SUPPORT_GEMS.sacred_wisps.sacredWisps.baseMaxWisps+st.maxSacredWispsBonus);
  if (runtime.brands.length) count('Brands','ϟ',runtime.brands.length,st.maxBrands);
  if (runtime.totems.length) {
    const cap = Math.max(0,1+st.maxTotems-Number(st.keystones.has('runebinder')));
    count('Totems','◆',runtime.totems.length,cap+Math.max(...runtime.totems.map(t=>
      getSupportDefs(t.supps).reduce((n,g)=>n+(g.extraMaxTotems||0),t.totemKind==='ballista' ? st.maxBallistaTotems : 0))));
  }
  if (runtime.resoluteReduction) buffs.push({
    key:'resolute', label:'Resolute Stance', title:'Resolute Stance', category:'Still Attack',
    icon:'◆', accentColor:'#67e8f9', stats:[runtime.resoluteReduction + '% less Physical and Elemental Damage taken'],
    pillClass:'buff-pill pointer-events-auto px-2 py-0.5 rounded border border-cyan-400/60 bg-black/80 text-[10px] text-cyan-200'
  });
  const def = currentAscendancy();
  if (def) {
    const a = ascCombat();
    const add = (flag: string, label: string, timer?: string) => {
      if (!st.asc[flag] || (timer && !(a.timers[timer]>a.time))) return;
      const node = def.nodes.find(n=>n.effectFlag===flag);
      const duration = timer ? Math.ceil(a.timers[timer]-a.time)+'s' : '';
      buffs.push({ key:'asc_'+flag, label:'✦ '+label+' '+duration, title:node.name, duration,
        category:def.name, icon:'✦', accentColor:def.themeColor, stats:[node.description],
        pillClass:'buff-pill pointer-events-auto px-2 py-0.5 rounded border border-amber-400/60 bg-black/80 text-[10px] text-amber-200' });
    };
    add('demonicPossession','Demon Form '+(st.asc.masteredDarkness ? Math.floor(a.time-a.demonStart) : ''),'demon');
    add('turningOfTheSeasons','Season '+st.season);
    add('pyromanticPact','Infernal Flame '+a.flame);
    for (const [elem,v] of Object.entries(a.adaptations))
      if (v.until>a.time) add('reactiveGrowth',elem+' ×'+v.count);
    add('gatheringWinds','Tailwind ×'+a.tailwind,'wind');
    add('jadeHeritage','Jade ×'+a.jade+(a.guard>0 && a.timers.guard>a.time ? ' · Guard '+Math.ceil(a.guard) : ''));
    add('renlysFury','Fury','fury');
    add('coupDeGrace','Execution','execute');
    add('flickeringTempo','Tempo','tempo');
    add('wakingDream','Flames ×'+a.flames,'flames');
    add('quicksandHourglass',(a.time%10<5 ? 'Haste ' : 'Focus ')+Math.ceil(5-a.time%5)+'s');
    add('embraceTheDarkness','Darkness '+Math.ceil(a.darkness ?? st.maxDarkness)+'/'+st.maxDarkness);
    add('constantGale','Arcane Surge +'+Math.round(st.arcaneSurgeCastSpd)+'%');
    if (a.stagger.length) add('phasedForm','Stagger '+Math.ceil(a.stagger.reduce((v,s)=>v+s.dps*s.duration,0)));
    if (a.flask.hp>0 || a.flask.mp>0) add('enduringElixirs','Elixir '+Math.ceil(Math.max(a.flask.hp,a.flask.mp))+'s');
  }
  const clsSpeed = CLASSES[state.classId]?.speed || 240;

  // Active Auras
  (Array.from(st.activeAuras || []) as string[]).forEach(aid => {
    const au = AURAS[aid] || SKILLS[aid];
    if (!au) return;
    const isGranted = st.grantedAuraId === aid;
    const effLvl = st.effectiveAuraLevels?.[aid] || 1;
    const cost = st.auraCosts[aid];
    const auraEffMult = au.type==='herald' ? cost.multiplier : AURAS[aid] ? st.auraEffMult * cost.multiplier : 1;
    const sc = (1 + (effLvl - 1) * 0.10) * auraEffMult;
    const badgeCls = isGranted
      ? 'bg-amber-950/90 border-amber-400/80'
      : 'bg-purple-950/90 border-purple-400/60';
    const notes: string[] = [];
    if (isGranted) {
      notes.push(`Granted Lv.${effLvl} by Lone Walker's Boots (0% Mana Reservation)`);
    } else {
      if (au.grantedBy) notes.push(`Granted by ${au.grantedBy}`);
      notes.push(`Reserved: ${cost.mana}% mana, ${cost.life}% life`);
    }
    const equipped = state.equippedAuraGems[aid]?.active || state.equippedGems[aid]?.active;
    if (equipped) notes.push(gemProgress(equipped));
    if (Math.abs(auraEffMult - 1) > 0.005) {
      notes.push(`Aura Effect Multiplier: ×${auraEffMult.toFixed(2)}`);
    }
    buffs.push({
      key: `aura:${aid}`,
      label: `${isGranted ? '\uE136' : ''}${au.icon} ${au.name}${isGranted ? ` Lv.${effLvl}` : ''}`,
      pillClass: `buff-pill pointer-events-auto px-1.5 py-0.5 rounded border text-[10px] font-semibold ${badgeCls}`,
      textColor: au.color,
      icon: au.icon,
      title: `${au.name} (Lv.${effLvl})`,
      category: isGranted ? 'Granted Aura' : 'Active Aura',
      accentColor: au.color || '#c084fc',
      stats: !AURAS[aid] || au.type==='herald' ? [au.desc] : aid === 'pride'
        ? [`Enemies within ${Math.round(st.prideRadius)}px take ${+st.pridePct.toFixed(2)}% → ${+(st.pridePct * 2).toFixed(2)}% more Physical Damage over 4s`]
        : formatAuraBuffStats(au, sc),
      notes,
    });
  });

  // Winter Orb
  if (p.warlordT>0) buffs.push({
    key:'warlord', label:'Warlord '+p.warlordT.toFixed(1)+'s', icon:SKILLS.warlords_mark.icon,
    title:'Warlord',category:'Mark',accentColor:'#fdba74',duration:p.warlordT.toFixed(1)+'s',
    pillClass:'buff-pill pointer-events-auto px-2 rounded border border-orange-400 text-orange-200',
    stats:['+10% Attack Speed','+15% Damage']
  });
  for (const effect of runtime.effects) {
    if (effect.owner!=null || (effect.type!=='gem_channel' && effect.type!=='reave')) continue;
    const reave=effect.type==='reave';
    const skill=SKILLS[reave?'reave':effect.skillId];
    const stacks=effect.stages+'/'+(reave?4:skill.stages+(st.tree?.has(1006)?3:0));
    buffs.push({
      key:skill.id,title:skill.name,icon:skill.icon,category:reave?'Attack':'Channelling',
      label:skill.name+' '+stacks,stacks,accentColor:skill.color,
      duration:reave?effect.life.toFixed(1)+'s':undefined,timerFraction:reave?effect.life/effect.maxLife:undefined,
      pillClass:'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-sky-950/90 border border-sky-400 text-sky-200 font-bold',
      stats:[skill.desc]
    });
  }
  if (p.bvBlades.length) {
    const stacks = p.bvBlades.length;
    const duration = p.bvBlades[0].toFixed(1) + 's';
    buffs.push({
      key:'blade_vortex', title:'Blade Vortex', icon:SKILLS.blade_vortex.icon, category:'Spell',
      label:'Blade Vortex ' + stacks + '/10 (' + duration + ')', stacks:stacks + '/10',
      duration, timerFraction:Math.min(1, p.bvBlades[0] / p.bvDuration), accentColor:'#c084fc',
      pillClass:'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-violet-950/90 border border-violet-400 text-violet-200 font-bold',
      stats:[(1 / bladeInterval(stacks)).toFixed(2) + ' hits/s', 'Next blade expires in ' + duration]
    });
  }
  if ((runtime.winterOrbStages || 0) > 0 && (runtime.winterOrbTimer || 0) > 0) {
    const maxStages = winterOrbMaxStages(st);
    const stages = Math.min(maxStages, runtime.winterOrbStages);
    const sec = Math.ceil(runtime.winterOrbTimer);
    const woSupps = runtime.winterOrbSupps || [];
    const woLvl = runtime.winterOrbLvl || effectiveSkillLevel('winter_orb', st, woSupps);
    const woParams = computeSkillCastParams('winter_orb', st, woSupps, woLvl);
    const incCastSpdPct = woParams ? woParams.incSpdPct : ((st.atkSpd || 0) + (st.castSpeedBonus || 0) + (st.arcaneSurgeCastSpd || 0));
    const stageFreqPct = Math.max(0, stages) * WINTER_ORB_STAGE_FREQ_PCT;
    const fireRate = computeWinterOrbFireRate(stages, incCastSpdPct, runtime.winterOrbChannelTimer > 0, maxStages);
    buffs.push({
      key: 'winter_orb',
      label: `\uE10C Winter Orb ${stages}/${maxStages} (${sec}s)`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-sky-950/90 border border-sky-400 text-[10px] text-sky-200 font-bold',
      icon: '\uE10C',
      title: 'Winter Orb',
      category: 'Channelling Buff',
      accentColor: '#38bdf8',
      duration: `${sec}s`,
      stacks: `${stages}/${maxStages}`,
      stats: [
        `Projectile Rate: ${fireRate.toFixed(2)}/s`,
        `+${stageFreqPct}% Stage Frequency (${incCastSpdPct >= 0 ? '+' : ''}${Math.round(incCastSpdPct)}% Cast Speed additive)`,
        'Auto-fires Cold AoE bolts at nearby enemies',
      ],
      notes: ['80% more projectile frequency while channelling'],
    });
  }

  // Consecrated Ground (Zealotry zone)
  if (Array.isArray(runtime.consecratedZones) && runtime.consecratedZones.some(cz => Math.hypot(p.x - cz.x, p.y - cz.y) <= cz.r)) {
    const regenTarget = st.keystones?.has('zealots_oath') ? 'Energy Shield' : 'Life';
    buffs.push({
      key: 'consecrated_zealotry',
      label: '\uE100 Consecrated (+4% Regen)',
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-yellow-950/90 border border-yellow-400 text-[10px] text-yellow-200 font-bold',
      icon: '\uE100',
      title: 'Consecrated Ground (Zealotry)',
      category: 'Ground Effect',
      accentColor: '#facc15',
      stats: [
        `+4% Max Life/s Regenerated as ${regenTarget}`,
        '+15% More Critical Strike Chance vs foes on Consecrated Ground',
      ],
    });
  }

  // Consecrated Ground (Consecrated Slam / Sulphur)
  if (p.consecratedActive) {
    const regenTarget = st.keystones?.has('zealots_oath') ? 'Energy Shield' : 'Life';
    buffs.push({
      key: 'consecrated_slam',
      label: '\uE11F Consecrated Ground',
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-amber-950/90 border border-amber-400 text-[10px] text-amber-200 font-bold',
      icon: '\uE11F',
      title: 'Consecrated Ground',
      category: 'Ground Effect',
      accentColor: '#fcd34d',
      stats: [
        '+20% Increased Global Damage',
        `+6% Max Life/s Regenerated as ${regenTarget}`,
      ],
    });
  }

  // Headhunter
  if (Array.isArray(p.hhBuffs) && p.hhBuffs.length) {
    const seenHh = new Set<string>();
    const totals: Record<string, number> = {};
    const activeMods: string[] = [];
    let maxTimer = 0;
    p.hhBuffs.forEach((b: any) => {
      if ((b.timer || 0) > maxTimer) maxTimer = b.timer || 0;
      activeMods.push(`${b.name} (${Math.ceil(b.timer || 0)}s)`);
      const k = b.id || b.name;
      if (!k || seenHh.has(k)) return;
      seenHh.add(k);
      const hm: Record<string, number> = (b.id && (HH_MOD_STATS as Record<string, Record<string, number>>)[b.id]) || { dmgPct: 12, speed: 10 };
      Object.entries(hm).forEach(([sk, sv]) => {
        if (typeof sv === 'number' && sv !== 0) {
          totals[sk] = (totals[sk] || 0) + sv;
        }
      });
    });
    const hhStats = Object.entries(totals).map(([sk, sv]) => {
      const meta = (STAT_META as Record<string, { label: string; unit: string }>)[sk]
        || (sk === 'esPct' ? { label: 'Increased Energy Shield', unit: '%' } : { label: sk.toUpperCase(), unit: '' });
      const sign = sv > 0 ? '+' : '';
      return `${sign}${sv}${meta.unit} ${meta.label}`;
    });
    buffs.push({
      key: 'hh',
      label: `\uE109 HH ${p.hhBuffs.length}/${RARE_MODS.length}`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-orange-950/90 border border-orange-400 text-[10px] text-orange-200 font-bold',
      icon: '\uE109',
      title: 'Headhunter Stolen Mods',
      category: 'Unique Buff',
      accentColor: '#fb923c',
      duration: maxTimer > 0 ? `${Math.ceil(maxTimer)}s max` : undefined,
      stacks: `${p.hhBuffs.length}/${RARE_MODS.length}`,
      stats: hhStats,
      notes: activeMods.length ? [`Active Mods: ${activeMods.join(' • ')}`] : undefined,
    });
  }

  // Wayfarer of Eternity
  if (st.uniques.has('eternity') && p.eternityBuffs) {
    const eb = p.eternityBuffs;
    if (eb.reign > 0) {
      const sec = Math.ceil(eb.reignT || 0);
      buffs.push({
        key: 'eternity:reign',
        label: `\uE104 Reign ${eb.reign}/10 ${sec}s`,
        pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-fuchsia-950/90 border border-fuchsia-400 text-[10px] text-fuchsia-200 font-bold',
        icon: '\uE104',
        title: 'Eternal Reign',
        category: 'Wayfarer of Eternity',
        accentColor: '#e879f9',
        duration: `${sec}s`,
        stacks: `${eb.reign}/10`,
        stats: [
          `+${eb.reign * 10}% More Damage`,
          `+${eb.reign * 5}% Hero Size`,
        ],
      });
    }
    if (eb.morale > 0) {
      const sec = Math.ceil(eb.moraleT || 0);
      buffs.push({
        key: 'eternity:morale',
        label: `∞ Morale ${eb.morale} ${sec}s`,
        pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-amber-950/90 border border-amber-400/75 text-[10px] text-amber-200 font-bold',
        icon: '∞',
        title: 'Eternal Morale',
        category: 'Wayfarer of Eternity',
        accentColor: '#fbbf24',
        duration: `${sec}s`,
        stacks: `×${eb.morale}`,
        stats: [
          `+${eb.morale * 2}% Increased Global Damage`,
          `+${(eb.morale * 0.5).toFixed(1)}% Attack & Cast Speed`,
          `+${(eb.morale * 0.2).toFixed(1)}% Cooldown Recovery`,
        ],
      });
    }
    if (eb.nightmare > 0) {
      const sec = Math.ceil(eb.nightmareT || 0);
      buffs.push({
        key: 'eternity:nightmare',
        label: `\uE121 Night ${eb.nightmare} ${sec}s`,
        pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-purple-950/90 border border-purple-400/75 text-[10px] text-purple-200 font-bold',
        icon: '\uE121',
        title: 'Eternal Nightmare',
        category: 'Wayfarer of Eternity',
        accentColor: '#c084fc',
        duration: `${sec}s`,
        stacks: `×${eb.nightmare}`,
        stats: [
          `+${(eb.nightmare * 0.15).toFixed(2)}% Critical Strike Chance`,
          `+${eb.nightmare}% Critical Strike Multiplier`,
          `+${(eb.nightmare * 0.5).toFixed(1)}% DoT Multiplier`,
        ],
      });
    }
    if (eb.shadow > 0) {
      const sec = Math.ceil(eb.shadowT || 0);
      buffs.push({
        key: 'eternity:shadow',
        label: `\uE10E Shadow ${eb.shadow} ${sec}s`,
        pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-cyan-950/90 border border-cyan-400/75 text-[10px] text-cyan-200 font-bold',
        icon: '\uE10E',
        title: 'Eternal Shadow',
        category: 'Wayfarer of Eternity',
        accentColor: '#22d3ee',
        duration: `${sec}s`,
        stacks: `×${eb.shadow}`,
        stats: [
          `+${(eb.shadow * 0.5).toFixed(1)}% Area of Effect`,
          `+${Math.round(eb.shadow * 0.6)} Movement Speed`,
        ],
      });
    }
    if (eb.guard > 0) {
      const sec = Math.ceil(eb.guardT || 0);
      buffs.push({
        key: 'eternity:guard',
        label: `\uE105 Guard ${eb.guard} ${sec}s`,
        pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-emerald-950/90 border border-emerald-400/75 text-[10px] text-emerald-200 font-bold',
        icon: '\uE105',
        title: 'Eternal Guard',
        category: 'Wayfarer of Eternity',
        accentColor: '#34d399',
        duration: `${sec}s`,
        stacks: `×${eb.guard}`,
        stats: [
          `+${(eb.guard * 0.4).toFixed(1)}% Increased Armor & Evasion`,
          `+${(eb.guard * 0.4).toFixed(1)}% Increased Max Life, Mana & ES`,
        ],
      });
    }
  }

  // Charges
  const hasRalakesh = st.uniques.has('ralakesh');
  const hasChgDmg = st.masteryFlags?.has('chg_dmg_per_charge');
  if (st.effEnd > 0) {
    const dur = hasRalakesh ? 'MAX' : `${Math.ceil(p.charges?.endT || 0)}s`;
    const stats = st.uniques.has('arn_anguish') && !hasRalakesh ? ['+' + st.brutal*3 + '% Chance to Deal Double Damage'] : [
      `+${st.effEnd * 4}% Physical Damage Reduction`,
      `+${st.effEnd * 4}% Elemental Damage Reduction`,
    ];
    if (hasChgDmg) stats.push(`+${st.effEnd * 6}% Increased Global Damage (Charge Mastery)`);
    buffs.push({
      key: 'charge:end',
      label: `\uE138 End ${st.effEnd}/${st.maxEnd} ${dur}`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-red-950/90 border border-red-400/75 text-[10px] text-red-200 font-bold',
      icon: '\uE138',
      title: 'Endurance Charges',
      category: 'Charge',
      accentColor: '#f87171',
      duration: hasRalakesh ? 'Permanent (Ralakesh)' : dur,
      stacks: `${st.effEnd}/${st.maxEnd}`,
      stats,
      notes: hasRalakesh ? ["Ralakesh's Impatience: Counts as at Maximum Charges"] : undefined,
    });
  }
  if (st.effFrenzy > 0) {
    const dur = hasRalakesh ? 'MAX' : `${Math.ceil(p.charges?.frenzyT || 0)}s`;
    const stats = [
      `+${st.effFrenzy * st.frenzySpeed}% Attack & Cast Speed`,
      st.uniques.has('olesya_delight') && !hasRalakesh ? '+' + st.affliction*8 + '% More Ailment and DoT Damage' : `+${st.effFrenzy * st.frenzyDamage}% More Damage`,
    ];
    if (hasChgDmg) stats.push(`+${st.effFrenzy * 6}% Increased Global Damage (Charge Mastery)`);
    buffs.push({
      key: 'charge:frenzy',
      label: `\uE139 Frenzy ${st.effFrenzy}/${st.maxFrenzy} ${dur}`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-emerald-950/90 border border-emerald-400/75 text-[10px] text-emerald-200 font-bold',
      icon: '\uE139',
      title: 'Frenzy Charges',
      category: 'Charge',
      accentColor: '#34d399',
      duration: hasRalakesh ? 'Permanent (Ralakesh)' : dur,
      stacks: `${st.effFrenzy}/${st.maxFrenzy}`,
      stats,
      notes: hasRalakesh ? ["Ralakesh's Impatience: Counts as at Maximum Charges"] : undefined,
    });
  }
  if (st.effPower > 0) {
    const dur = hasRalakesh ? 'MAX' : `${Math.ceil(p.charges?.powerT || 0)}s`;
    const stats = st.uniques.has('graven_secret') && !hasRalakesh ? ['+' + st.absorption*3 + '% Elemental DR', '+' + st.absorption*4 + ' ES/s'] : [
      `+${st.effPower * 50}% Increased Critical Strike Chance`,
    ];
    if (hasChgDmg) stats.push(`+${st.effPower * 6}% Increased Global Damage (Charge Mastery)`);
    buffs.push({
      key: 'charge:power',
      label: `\uE13A Power ${st.effPower}/${st.maxPower} ${dur}`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-sky-950/90 border border-sky-400/75 text-[10px] text-sky-200 font-bold',
      icon: '\uE13A',
      title: 'Power Charges',
      category: 'Charge',
      accentColor: '#38bdf8',
      duration: hasRalakesh ? 'Permanent (Ralakesh)' : dur,
      stacks: `${st.effPower}/${st.maxPower}`,
      stats,
      notes: hasRalakesh ? ["Ralakesh's Impatience: Counts as at Maximum Charges"] : undefined,
    });
  }

  // Ralakesh keeps the normal charges at maximum, so show generated belt charges separately.
  if (hasRalakesh) {
    for (const [name, count, max, time, icon, color, tone, stats] of [
      ['Brutal', st.brutal, st.maxEnd, p.charges?.endT, '\uE138', '#f87171', 'bg-red-950/90 border-red-400/75 text-red-200',
        [`+${st.brutal * 3}% Chance to Deal Double Damage`]],
      ['Affliction', st.affliction, st.maxFrenzy, p.charges?.frenzyT, '\uE139', '#34d399', 'bg-emerald-950/90 border-emerald-400/75 text-emerald-200',
        [`+${st.affliction * 8}% More Ailment and DoT Damage`]],
      ['Absorption', st.absorption, st.maxPower, p.charges?.powerT, '\uE13A', '#38bdf8', 'bg-sky-950/90 border-sky-400/75 text-sky-200',
        [`+${st.absorption * 3}% Elemental DR`, `+${st.absorption * 4} ES/s`]],
    ] as const) {
      if (!count) continue;
      const dur = `${Math.ceil(time || 0)}s`;
      buffs.push({
        key: `charge:${name.toLowerCase()}`,
        label: `${icon} ${name} ${count}/${max} ${dur}`,
        pillClass: `buff-pill pointer-events-auto px-2 py-0.5 rounded border text-[10px] font-bold ${tone}`,
        icon,
        title: `${name} Charges`,
        category: 'Charge',
        accentColor: color,
        duration: dur,
        stacks: `${count}/${max}`,
        stats: [...stats],
      });
    }
  }

  // Legacy Shrine
  if (p.buffShrine > 0) {
    const sec = Math.ceil(p.buffShrine);
    buffs.push({
      key: 'shrine_legacy',
      label: `\uE102 Shrine ${sec}s`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-cyan-950/90 border border-cyan-400 text-[10px] text-cyan-200 font-bold',
      icon: '\uE102',
      title: 'Shrine Buff',
      category: 'Temporary Buff',
      accentColor: '#22d3ee',
      duration: `${sec}s`,
      stats: [
        '+45% Increased Global Damage',
        '+55 Movement Speed',
        '+10% Critical Strike Chance',
      ],
    });
  }

  // Reworked Shrines
  const shrineMult = st.shrineEffectMult || 1;
  Object.values(st.activeShrines || {}).forEach((sb: any) => {
    const sDef = SHRINES[sb.id];
    if (!sDef || sb.t <= 0) return;
    const duration = Number.isFinite(sb.t) ? Math.ceil(sb.t) + 's' : 'Permanent';
    buffs.push({
      key: `shrine:${sb.id}`,
      label: `${sDef.icon} ${sDef.name.replace(' Shrine', '')} ${duration}`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-slate-950/90 border text-[10px] font-bold',
      textColor: sDef.color,
      borderColor: sDef.color,
      icon: sDef.icon,
      title: sDef.name,
      category: 'Shrine Buff',
      accentColor: sDef.color || '#38bdf8',
      duration,
      stats: formatShrineBuffStats(sb.id, shrineMult, clsSpeed),
      notes: shrineMult > 1.001 ? [`Scaled by Atlas Shrine Effect (×${shrineMult.toFixed(2)})`] : undefined,
    });
  });

  // Elemental Overload
  if (p.eoTimer > 0) {
    const sec = Math.ceil(p.eoTimer);
    buffs.push({
      key: 'eo',
      label: `\uE107 EO ${sec}s`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-amber-950/90 border border-amber-400 text-[10px] text-amber-200 font-bold',
      icon: '\uE107',
      title: 'Elemental Overload',
      category: 'Keystone Buff',
      accentColor: '#fbbf24',
      duration: `${sec}s`,
      stats: ['40% more elemental damage for skills that crit in the last 8s'],
    });
  }

  // Resonance Trinity
  if ((p.trinityTimer || 0) > 0 && st.keystones?.has('trinity')) {
    const sec = p.trinityTimer.toFixed(1);
    buffs.push({
      key: 'trinity',
      label: `\uE125 Trinity ${sec}s`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-indigo-950/90 border border-indigo-400 text-[10px] text-indigo-200 font-bold',
      icon: '\uE125',
      title: 'Resonance Trinity',
      category: 'Keystone Buff',
      accentColor: '#818cf8',
      duration: `${sec}s`,
      stats: ['+32% More Damage'],
    });
  }

  // Arcane Surge (Support and/or Sequence)
  const seqArcaneOn = (st.seqArcaneSurge || 0) > 0 && (p.arcaneSurgeT || 0) > 0;
  const suppArcaneOn = (p.arcaneSurgeBuffT || 0) > 0;
  if (seqArcaneOn || suppArcaneOn) {
    const remT = Math.max(seqArcaneOn ? (p.arcaneSurgeT || 0) : 0, suppArcaneOn ? (p.arcaneSurgeBuffT || 0) : 0);
    const sec = remT.toFixed(1);
    const totalMoreSpell = (seqArcaneOn ? st.seqArcaneSurge : 0) + (suppArcaneOn ? 20 : 0);
    const arcaneStats = [`+${totalMoreSpell}% More Spell Damage`];
    if (seqArcaneOn) arcaneStats.push('+20% Attack & Cast Speed (Sequence)');
    if (suppArcaneOn) {
      arcaneStats.push('+15% Cast Speed');
      arcaneStats.push('+40% Mana Regeneration Rate');
    }
    buffs.push({
      key: 'arcane_surge',
      label: `\uE100 Arcane Surge ${sec}s`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-sky-950/90 border border-sky-400 text-[10px] text-sky-200 font-bold',
      icon: '\uE100',
      title: 'Arcane Surge',
      category: suppArcaneOn ? 'Support Buff' : 'Sequence Buff',
      accentColor: '#38bdf8',
      duration: `${sec}s`,
      stats: arcaneStats,
    });
  }

  // Fortification
  if ((st.fortifyStacks || 0) > 0 && (p.fortifyT || 0) > 0) {
    const sec = p.fortifyT.toFixed(1);
    buffs.push({
      key: 'fortify',
      label: `\uE105 Fortify ${st.fortifyStacks}/20 (${sec}s)`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-red-950/90 border border-red-400 text-[10px] text-red-200 font-bold',
      icon: '\uE105',
      title: 'Fortification',
      category: 'Support Buff',
      accentColor: '#ef4444',
      duration: `${sec}s`,
      stacks: `${st.fortifyStacks}/20`,
      stats: [`${st.fortifyStacks}% Less Hit Damage Taken`],
    });
  }

  // Rage
  if ((st.rage || 0) > 0) {
    buffs.push({
      key: 'rage',
      label: `\uE107 Rage ${st.rage}/${st.asc.furiousWellspring ? 30 : 50}`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-orange-950/90 border border-orange-400 text-[10px] text-orange-200 font-bold',
      icon: '\uE107',
      title: 'Rage',
      category: 'Support Buff',
      accentColor: '#ea580c',
      stacks: `${st.rage}/${st.asc.furiousWellspring ? 30 : 50}`,
      stats: [
        `+${+(st.rage*0.7).toFixed(1)}% More Attack Damage`,
        `+${Math.round(st.rage * 0.4)}% Increased Attack Speed`,
      ],
    });
  }

  // Elusive
  if ((st.elusiveEffect || 0) > 0 && (p.elusiveT || 0) > 0) {
    const eff = Math.round(st.elusiveEffect);
    const sec = p.elusiveT.toFixed(1);
    buffs.push({
      key: 'elusive',
      label: `\uE121 Elusive ${eff}% (${sec}s)`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-emerald-950/90 border border-emerald-400 text-[10px] text-emerald-200 font-bold',
      icon: '\uE121',
      title: 'Elusive',
      category: 'Support Buff',
      accentColor: '#10b981',
      duration: `${sec}s`,
      stacks: `${eff}%`,
      stats: [
        `+${Math.round((st.asc.mistwalker ? 20 : 30) * st.elusiveEffect / 100)}% Dodge Chance`,
        `+${Math.round((st.asc.mistwalker ? 25 : 20) * st.elusiveEffect / 100)}% Base Movement Speed`,
        '+80% Critical Strike Multiplier (Nightblade)',
      ],
    });
  }

  // Lifetap
  if (st.lifetapActive && (p.lifetapT || 0) > 0) {
    const sec = p.lifetapT.toFixed(1);
    buffs.push({
      key: 'lifetap',
      label: `\uE106 Lifetap ${sec}s`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-rose-950/90 border border-rose-400 text-[10px] text-rose-200 font-bold',
      icon: '\uE106',
      title: 'Lifetap',
      category: 'Support Buff',
      accentColor: '#e11d48',
      duration: `${sec}s`,
      stats: ['+20% More Damage'],
    });
  }

  // Infusion
  if (st.infusionActive && (p.infusionT || 0) > 0) {
    const sec = p.infusionT.toFixed(1);
    buffs.push({
      key: 'infusion',
      label: `\uE10B Infusion ${sec}s`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-violet-950/90 border border-violet-400 text-[10px] text-violet-200 font-bold',
      icon: '\uE10B',
      title: 'Infusion',
      category: 'Support Buff',
      accentColor: '#7c3aed',
      duration: `${sec}s`,
      stats: [
        '+8% More Damage',
        '8% Less Physical & Elemental Damage Taken',
      ],
    });
  }

  if (st.adrenaline) {
    const duration = p.adrenalineT.toFixed(1) + 's';
    buffs.push({
      key:'death_rush', label:'Adrenaline ' + duration, title:'Adrenaline', icon:'DR',
      pillClass:'buff-pill pointer-events-auto text-rose-200', category:st.uniques.has('death_rush') ? 'Death Rush' : 'Tanu Ahi',
      accentColor:'#fb7185', duration,
      stats:['+15% Attack, Cast and Movement Speed', '+25% Damage', '+5% Physical Damage Reduction']
    });
  }

  // Combat Rush
  if (st.combatRushActive && (p.combatRushT || 0) > 0) {
    const sec = p.combatRushT.toFixed(1);
    buffs.push({
      key: 'combat_rush',
      label: `\uE102 Combat Rush ${sec}s`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-teal-950/90 border border-teal-400 text-[10px] text-teal-200 font-bold',
      icon: '\uE102',
      title: 'Combat Rush',
      category: 'Support Buff',
      accentColor: '#34d399',
      duration: `${sec}s`,
      stats: [
        '+10% Increased Movement Speed',
        '+20% Movement Skill Speed & Cooldown Recovery',
      ],
    });
  }

  // Summoned Phantasms
  if (Array.isArray(runtime.phantasms) && runtime.phantasms.length > 0) {
    const cnt = runtime.phantasms.length;
    buffs.push({
      key: 'phantasms',
      label: `\uE132 Phantasms ${cnt}/10`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-purple-950/90 border border-purple-400 text-[10px] text-purple-200 font-bold',
      icon: '\uE132',
      title: 'Summoned Phantasms',
      category: 'Minion',
      accentColor: '#c084fc',
      stacks: `${cnt}/10`,
      stats: ['Fires homing physical projectiles at nearby enemies'],
    });
  }

  // Fist of War indicator (when socketed on any hotbar skill)
  const hasFowEquipped = (state.hotbar || []).some(sid => sid && isSupportCompatible(SKILLS[sid], 'fist_of_war') && (state.skillSupports?.[sid] || []).includes('fist_of_war'));
  if (hasFowEquipped) {
    const fowRem = p.fistOfWarCd || 0;
    buffs.push({
      key: 'fist_of_war',
      label: fowRem > 0 ? `\uE122 FoW ${fowRem.toFixed(1)}s` : '\uE122 FoW READY',
      pillClass: fowRem > 0
        ? 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-slate-900/90 border border-slate-500 text-[10px] text-slate-300 font-bold'
        : 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-amber-950/90 border border-amber-400 text-[10px] text-amber-200 font-bold',
      icon: '\uE122',
      title: 'Fist of War',
      category: 'Support Cooldown',
      accentColor: '#f97316',
      duration: fowRem > 0 ? `${fowRem.toFixed(1)}s` : 'Ready',
      stats: [
        '+95% More Damage on next Slam',
        '+60% More Area of Effect on next Slam',
      ],
    });
  }

  // Wind Burst
  if ((p.windBurstT || 0) > 0) {
    const sec = p.windBurstT.toFixed(1);
    buffs.push({
      key: 'wind_burst',
      label: `\uE11C Wind Burst ${sec}s`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-emerald-950/90 border border-emerald-400 text-[10px] text-emerald-200 font-bold',
      icon: '\uE11C',
      title: 'Wind Burst',
      category: 'Support Buff',
      accentColor: '#34d399',
      duration: `${sec}s`,
      stats: [
        '+15% Attack & Cast Speed',
        '+36 Movement Speed',
      ],
    });
  }

  // Momentum
  function supportBuff(key:string,title:string,icon:string,stats:string[],time?:number,stacks?:string) {
    const duration=time>0 ? time.toFixed(1)+'s' : undefined;
    buffs.push({key,title,icon,stats,duration,stacks,category:'Support Buff',accentColor:'#c4b5fd',
      label:[icon,title,stacks,duration].filter(Boolean).join(' '),
      pillClass:'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-violet-950/90 border border-violet-400 text-[10px] text-violet-200 font-bold'});
  }
  if (p.crueltyT>0) supportBuff('cruelty','Cruelty','◆',[`+${p.crueltyPct.toFixed(1)}% More Damage over Time`],p.crueltyT);
  if (p.innervationT>0) supportBuff('innervation','Innervation','ϟ',['Adds 24 Lightning Damage plus 7 per skill level'],p.innervationT);
  if (p.intensityStacks>0) supportBuff('intensity','Intensity','◎',['Lose one stack per 160px moved'],0,'×'+p.intensityStacks);
  if (p.traumaSupportStacks>0) supportBuff('trauma','Trauma','✦',['+7 Physical Damage per stack'],p.traumaSupportT,'×'+p.traumaSupportStacks);
  if (p.trinityResonance) {
    const values=['fire','cold','light'].map(k=>Math.ceil(p.trinityResonance[k]));
    if (values.some(Boolean)) supportBuff('resonance','Trinity Resonance','△',['Fire / Cold / Lightning','At 25+ in two elements gain 30% more elemental damage and 14% penetration'],0,values.join('/'));
  }
  if ((p.momentumStacks || 0) > 0 && (p.momentumTimer || 0) > 0) {
    const sec = p.momentumTimer.toFixed(1);
    buffs.push({
      key: 'momentum',
      label: `\uE10E Momentum ×${p.momentumStacks} (${sec}s)`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-teal-950/90 border border-teal-400 text-[10px] text-teal-200 font-bold',
      icon: '\uE10E',
      title: 'Momentum',
      category: 'Support Buff',
      accentColor: '#2dd4bf',
      duration: `${sec}s`,
      stacks: `×${p.momentumStacks}`,
      stats: [
        `+${p.momentumStacks * 5}% Increased Movement Speed`,
        `+${p.momentumStacks * 4}% More Damage`,
      ],
    });
  }

  // Phase Dash / Phasing
  if ((p.phaseDashT || 0) > 0) {
    const sec = p.phaseDashT.toFixed(1);
    buffs.push({
      key: 'phase_dash',
      label: `\uE10E Phasing ${sec}s`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-emerald-950/90 border border-emerald-400 text-[10px] text-emerald-200 font-bold',
      icon: '\uE10E',
      title: 'Phase Dash',
      category: 'Movement Buff',
      accentColor: '#34d399',
      duration: `${sec}s`,
      stats: [
        '+25% Increased Movement Speed',
        'Pass through enemies unobstructed',
      ],
    });
  }

  // Phase Run / Stealth
  if ((p.phaseRunT || 0) > 0) {
    const sec = p.phaseRunT.toFixed(1);
    buffs.push({
      key: 'phase_run',
      label: `\uE10E Phase Run ${sec}s`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-emerald-950/90 border border-emerald-400 text-[10px] text-emerald-200 font-bold',
      icon: '\uE10E',
      title: 'Phase Run',
      category: 'Movement Buff',
      accentColor: '#10b981',
      duration: `${sec}s`,
      stats: [
        `+${Math.round((p.phaseSpeed || 0.30) * 100)}% Increased Movement Speed`,
        'Stealth: enemies lose aggro',
        `Next skill grants +${Math.round((p.phaseMore || 0.20) * 100)}% More Melee Physical Damage`,
      ],
    });
  }

  // Phase Run Melee Buff
  if ((p.phaseMeleeT || 0) > 0) {
    const sec = p.phaseMeleeT.toFixed(1);
    buffs.push({
      key: 'phase_run_melee',
      label: `\uE10E Phase Melee ${sec}s`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-emerald-950/90 border border-emerald-400 text-[10px] text-emerald-200 font-bold',
      icon: '\uE10E',
      title: 'Phase Run',
      category: 'Damage Buff',
      accentColor: '#10b981',
      duration: `${sec}s`,
      stats: [
        `+${Math.round((p.phaseMore || 0.20) * 100)}% More Melee Physical Damage`,
      ],
    });
  }

  // Soul Charges
  if ((p.soulCharges || 0) > 0) {
    buffs.push({
      key: 'soul_charges',
      label: `\uE132 Soul Charges ×${p.soulCharges}`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-violet-950/90 border border-violet-400 text-[10px] text-violet-200 font-bold',
      icon: '\uE132',
      title: 'Soul Charges',
      category: 'Skill Buff',
      accentColor: '#a78bfa',
      duration: (p.soulChargeT || 0) > 0 ? `${p.soulChargeT.toFixed(1)}s` : undefined,
      stacks: `×${p.soulCharges}`,
      stats: [`+${p.soulCharges * 15}% More Soul Scythe Damage`],
    });
  }

  // Soul Harvest
  if ((p.soulHarvStacks || 0) > 0) {
    buffs.push({
      key: 'soul_harvest',
      label: `\uE109 Soul Harvest ×${p.soulHarvStacks}`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-fuchsia-950/90 border border-fuchsia-400 text-[10px] text-fuchsia-200 font-bold',
      icon: '\uE109',
      title: 'Soul Harvest',
      category: 'Skill Buff',
      accentColor: '#e879f9',
      duration: (p.soulHarvT || 0) > 0 ? `${p.soulHarvT.toFixed(1)}s` : undefined,
      stacks: `×${p.soulHarvStacks}`,
      stats: [
        `+${p.soulHarvStacks * 5}% Increased Global Damage`,
        `+${p.soulHarvStacks * 3}% Attack & Cast Speed`,
      ],
    });
  }

  // Debuffs: Frozen & Hindered
  if ((p.freezeT || 0) > 0) {
    const sec = p.freezeT.toFixed(1);
    buffs.push({
      key: 'frozen',
      label: `\uE10C FROZEN ${sec}s`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-sky-950/95 border border-sky-300 text-[10px] text-sky-200 font-bold',
      icon: '\uE10C',
      title: 'Frozen',
      category: 'Debuff',
      accentColor: '#ef4444',
      duration: `${sec}s`,
      stats: ['Cannot move or use skills'],
      isDebuff: true,
    });
  }
  if (p.stunT > 0) {
    const sec = p.stunT.toFixed(1);
    buffs.push({
      key: 'stunned',
      label: `STUNNED ${sec}s`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-amber-950/95 border border-amber-300 text-[10px] text-amber-200 font-bold',
      icon: '\uE10C',
      title: 'Stunned',
      category: 'Debuff',
      accentColor: '#fbbf24',
      duration: `${sec}s`,
      stats: ['Cannot move or use skills'],
      isDebuff: true,
    });
  }
  if (!st.masteryFlags?.has('prot_immune_slow') && !st.keystones?.has('unwavering') && !st.shrineImpenetrable && (p.hinderT || 0) > 0) {
    const sec = p.hinderT.toFixed(1);
    buffs.push({
      key: 'hindered',
      label: `\uE137 Hindered ${sec}s`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-rose-950/95 border border-rose-400 text-[10px] text-rose-200 font-bold',
      icon: '\uE137',
      title: 'Hindered',
      category: 'Debuff',
      accentColor: '#f43f5e',
      duration: `${sec}s`,
      stats: ['-30% Movement Speed'],
      isDebuff: true,
    });
  }

  if ((p.strongboxIgniteT || 0) > 0 && !st.purityImmune) {
    const sec = p.strongboxIgniteT.toFixed(1);
    buffs.push({
      key: 'sb_ignite',
      label: `\uE107 IGNITED ${sec}s`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-orange-950/95 border border-orange-400 text-[10px] text-orange-200 font-bold',
      icon: '\uE107',
      title: 'Ignited',
      category: 'Debuff',
      accentColor: '#fb923c',
      duration: `${sec}s`,
      stats: ['4.5% Max Life Fire Damage per second'],
      isDebuff: true,
    });
  }
  if (p.strongboxCurse && p.strongboxCurse.t > 0 && !st.purityImmune && !st.shrineImpenetrable) {
    const sec = p.strongboxCurse.t.toFixed(1);
    const shortName = p.strongboxCurse.kind === 'elem_weak' ? 'ELEM WEAK' : p.strongboxCurse.kind.toUpperCase();
    buffs.push({
      key: 'sb_curse',
      label: `HEX: ${shortName} ${sec}s`,
      pillClass: 'buff-pill pointer-events-auto px-2 py-0.5 rounded bg-purple-950/95 border border-purple-400 text-[10px] text-purple-200 font-bold',
      icon: '⛧',
      title: 'Strongbox Hex Curse',
      category: 'Curse',
      accentColor: '#c084fc',
      duration: `${sec}s`,
      stats: [p.strongboxCurse.label],
      isDebuff: true,
    });
  }

  // Keep dangerous effects first without reordering timers on every tick.
  const priority = (b: HudBuffInfo) => b.isDebuff ? 0 : b.stacks ? 1 : b.duration ? 2 : 3;
  return buffs.sort((a, b) => priority(a) - priority(b));
}

function reconcileBuffBar(barEl: HTMLElement, buffs: HudBuffInfo[]): void {
  const toggle = document.getElementById('buffToggle');
  if (!buffs.length && !toggle.hidden) toggle.setAttribute('aria-expanded', 'false');
  const expanded = toggle.getAttribute('aria-expanded') === 'true';
  const limit = innerWidth < 1000 ? 4 : 6;
  const summary = expanded ? 'Close' : buffs.length > limit ? '+' + (buffs.length - limit) : 'All';
  if (toggle.textContent !== summary) toggle.textContent = summary;
  if (toggle.hidden !== !buffs.length) toggle.hidden = !buffs.length;
  if (!expanded) buffs = buffs.slice(0, limit);
  const existing = new Map<string, HTMLElement>();
  for (let i = 0; i < barEl.children.length; i++) {
    const child = barEl.children[i] as HTMLElement;
    const key = child.dataset?.buffKey;
    if (key) existing.set(key, child);
  }

  const nextKeys = new Set(buffs.map(b => b.key));
  existing.forEach((node, key) => {
    if (!nextKeys.has(key)) node.remove();
  });

  buffs.forEach((b, idx) => {
    let el = existing.get(b.key);
    if (!el) {
      el = document.createElement('span');
      el.dataset.tip = 'buff';
      el.dataset.buffKey = b.key;
    }
    if (el.className !== b.pillClass) el.className = b.pillClass;
    const counter = b.stacks?.split('/')[0] || b.duration?.match(/^\d+(?:\.\d+)?s/)?.[0] || '';
    const label = expanded ? b.label : b.icon;
    if (el.textContent !== label) el.textContent = label;
    if (b.timerFraction != null) {
      el.style.backgroundImage = 'linear-gradient(#c084fc,#c084fc)';
      el.style.backgroundRepeat = 'no-repeat';
      el.style.backgroundPosition = 'left bottom';
      el.style.backgroundSize = Math.round(b.timerFraction * 100) + '% 3px';
    }
    if (el.dataset.counter !== counter) el.dataset.counter = counter;
    if (el.getAttribute('aria-label') !== b.label) el.setAttribute('aria-label', b.label);
    if (b.isDebuff && !el.dataset.debuff) el.dataset.debuff = 'true';

    const nextColor = b.textColor || '';
    if ((el.dataset.tc || '') !== nextColor) {
      el.dataset.tc = nextColor;
      el.style.color = nextColor;
    }
    const nextBorder = b.borderColor || '';
    if ((el.dataset.bc || '') !== nextBorder) {
      el.dataset.bc = nextBorder;
      el.style.borderColor = nextBorder;
    }

    const curAtIdx = barEl.children[idx] || null;
    if (curAtIdx !== el) {
      barEl.insertBefore(el, curAtIdx);
    }
  });
}
