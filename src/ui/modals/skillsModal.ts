import { hint, refreshKeyHints } from '../keyHints';
import { rebind } from '../../data/controls';
import type { ActivationMediumId } from '../../types';
import { gemArt } from '../gemArt';
import { weaponError } from '../../data/weapons';
import { canLinkBrand } from '../../engine/brands';
import { MAX_GEM_INVENTORY_SIZE } from '../../data/constants';
import { buyGem, changeActive, changeAura, changeSupport, gemDefinitions, type ShopKind } from '../../state/gems';
import { gemProgress, mediumStats } from '../tooltip';
import { ACTIVATION_MEDIUMS, acceptsMedium, isActivationMediumId } from '../../data/supports';
import { allocateEnergy, energyBudget, SOCKET_COSTS } from '../../data/energy';
import { changeSocket } from '../../state/gems';

import { AURAS, ARCANIST_BRAND_SPELLS, COC_SPELLS, skillKeyLabel, SKILLS } from '../../data/skills';

import { SUPPORT_GEMS, getEffectiveSkillTags, getCompatibleSupports, isSupportCompatible } from '../../data/supports';

import { getSkillSockets } from '../../engine/combat';

import { audio } from '../../render/audio';

import { saveGame } from '../../state/save';

import { syncPlayerVitals } from './invModal';
import { auraCost } from '../../state/auras';
import { AURA_LIMIT, AURA_SUPPORTS } from '../../data/auraSupports';
import { getPlayerStats } from '../../state/stats';

import { runtime, state } from '../../state/store';

import { updateHUD } from '../hud';

import { computeSkillMetrics, hideTooltip } from '../tooltip';

let openGemMenuKey: string | null = null;
let openGemMenuTrigger: HTMLElement | null = null;
let gemMenuListenersBound = false;
let menuScrollTop = 0;

type SupportPickerSort = 'dps_desc' | 'dps_asc' | 'name_asc' | 'name_desc';

const SUPPORT_SORT_ORDER: SupportPickerSort[] = ['dps_desc', 'dps_asc', 'name_asc', 'name_desc'];
const SUPPORT_SORT_LABELS: Record<SupportPickerSort, string> = {
  dps_desc: 'DPS DESC',
  dps_asc: 'DPS ASC',
  name_asc: 'Name ASC',
  name_desc: 'Name DESC',
};

let supportPickerSkillId: string | null = null;
let supportPickerSearch = '';
let gemShopSearch = '';
let compatibleWeaponOnly = false;
let supportPickerSort: SupportPickerSort = 'dps_desc';

export function isGemSelectMenuOpen(): boolean {
  return openGemMenuKey !== null;
}

export function closeGemSelectMenu(hideTip = true): void {
  const menu = document.getElementById('gemSelectMenu');
  if (openGemMenuKey === null && (!menu || menu.classList.contains('hidden'))) return;
  openGemMenuKey = null;
  if (openGemMenuTrigger) {
    openGemMenuTrigger.setAttribute('aria-expanded', 'false');
    openGemMenuTrigger = null;
  }
  if (menu) {
    menu.classList.add('hidden');
    menu.innerHTML = '';
  }
  if (hideTip) hideTooltip();
}

export function isSupportPickerOpen(): boolean {
  return supportPickerSkillId !== null;
}

export function closeSupportPicker(hideTip = true): void {
  const overlay = document.getElementById('supportPickerOverlay');
  if (supportPickerSkillId === null && (!overlay || overlay.classList.contains('hidden'))) return;
  supportPickerSkillId = null;
  supportPickerSearch = '';
  if (overlay) overlay.classList.add('hidden');
  const searchEl = document.getElementById('supportPickerSearch') as HTMLInputElement | null;
  if (searchEl) searchEl.value = '';
  const noticeEl = document.getElementById('supportPickerNotice');
  if (noticeEl) {
    noticeEl.classList.add('hidden');
    noticeEl.textContent = '';
  }
  if (hideTip) hideTooltip();
}

const shopTabs: Record<ShopKind, string> = { active: 'Active', support: 'Support', aura: 'Aura', auraSupport: 'Aura Support' };

function canSortDps(kind: ShopKind, picker: boolean) {
  return kind === 'active' || (picker && kind === 'support');
}
let shopKind: ShopKind = 'active';
let pickerKind: ShopKind = 'active';
let buying = false;
let supportSlot = -1;

function notice(message = '') {
  const box = document.getElementById(isSupportPickerOpen() ? 'supportPickerNotice' : 'gemNotice');
  box.textContent = message;
  box.classList.toggle('hidden', !message);
}

function tab(arg: string, label: string, selected: boolean) {
  return `<button data-action="gem-tab" data-arg="${arg}" class="tl-tab px-3 py-1 text-xs ${selected ? 'tl-tab-active' : ''}">${label}</button>`;
}

function getEquippedSupportIds(kind: ShopKind, targetId: string | null): Set<string> {
  if (!targetId || (kind !== 'support' && kind !== 'auraSupport')) return new Set();
  const supports = kind === 'auraSupport'
    ? (state.equippedAuraGems?.[targetId]?.supports?.map(g => g?.gemId ?? null) ?? state.auraSupports?.[targetId] ?? [])
    : (state.equippedGems?.[targetId]?.supports?.map(g => g?.gemId ?? null) ?? state.skillSupports?.[targetId] ?? []);
  return new Set(supports.filter((id): id is string => Boolean(id)));
}

function renderGems(purchased = '') {
  const picker = isSupportPickerOpen();
  const kind = picker ? pickerKind : shopKind;
  const shop = !picker || buying;
  const target = picker && kind === 'support' ? supportPickerSkillId : null;
  const header = document.getElementById(picker ? 'supportPickerHeader' : 'gemShopHeader');
  const list = document.getElementById(picker ? 'supportPickerList' : 'gemShopList');
  const nameOnly = !canSortDps(kind, picker);
  if (nameOnly && supportPickerSort.startsWith('dps')) supportPickerSort = 'name_asc';
  const sort = '⇅ Sort: ' + SUPPORT_SORT_LABELS[supportPickerSort];
  const count = `<span class="text-xs text-cyan-200">Gems ${state.gemInventory.length}/${MAX_GEM_INVENTORY_SIZE}</span>`;
  const weaponFilter = kind === 'active' ? `
    <label class="inline-flex items-center gap-1.5 cursor-pointer text-xs text-cyan-200">
      <input type="checkbox" data-change="compatible-weapon" class="accent-cyan-400" ${compatibleWeaponOnly ? 'checked' : ''}>
      Compatible Weapon
    </label>` : '';
  if (picker) {
    const title = kind === 'aura' ? 'Aura · Slot ' + (auraSlot + 1) :
      kind === 'auraSupport' ? 'Aura Supports for ' + AURAS[supportPickerSkillId].name :
      target ? 'Supports for ' + SKILLS[target].name : 'Active Gems · ' + skillKeyLabel(state.skillKeys[runtime.inspectSkillSlot]);
    header.innerHTML = `<div class="space-y-2"><h3 class="font-arpg text-amber-200">${title}</h3>
      <div class="flex flex-wrap gap-2 items-center">${tab('owned','My Gems',!shop)}${tab('buy','Gem Shop',shop)}${weaponFilter}${count}</div></div>
      <button data-action="close-support-picker" class="arpg-btn px-2 py-1 text-xs">Close ${hint('close')}</button>`;
    document.getElementById('supportPickerSortBtn').textContent = sort;
  } else {
    header.innerHTML = Object.entries(shopTabs).map(([id,label]) => tab(id,label,kind === id)).join('') +
      `<button data-action="cycle-support-picker-sort" class="arpg-btn text-xs px-2 py-1">${sort}</button>${weaponFilter}${count}`;
  }
  const query = (picker ? supportPickerSearch : gemShopSearch).trim().toLowerCase();
  if (!picker) {
    const clearBtn = document.getElementById('gemShopSearchClear');
    if (clearBtn) clearBtn.classList.toggle('hidden', !gemShopSearch);
  }
  const links = target ? state.skillSupports[target] || [] : [];
  const currentSkill = picker && kind === 'active' ? state.hotbar[runtime.inspectSkillSlot] : null;
  const retainedLinks = currentSkill ? state.skillSupports[currentSkill]?.slice(0, getSkillSockets(currentSkill)) : [];
  const equippedSupports = picker ? getEquippedSupportIds(kind, supportPickerSkillId) : new Set<string>();
  const base = target ? computeSkillMetrics(target)?.totalDps || 0 : 0;
  const defs = gemDefinitions[kind];
  const items: { id?: string; kind?: string; gemId: string; level: number; index: number }[] = shop
    ? Object.keys(defs).filter(id => !defs[id].dropOnly).map(gemId => ({ kind, gemId, level: 1, index: -1 }))
    : state.gemInventory.map((g,index) => ({...g,index})).filter(g => g.kind === kind || (picker && kind === 'support' && target && g.kind === 'medium'));
  const hasOtherMedium = target
    ? (state.equippedGems[target]?.supports || []).some((g, i) => i !== supportSlot && g?.kind === 'medium')
    : false;
  const rows = items.filter(({gemId, id: itemUid, kind: itemKind}) => {
    if (kind === 'active' && compatibleWeaponOnly && weaponError(SKILLS[gemId], state.equipped, retainedLinks)) return false;
    if (itemKind === 'medium') {
      const med = state.ownedActivationMediums.find(m => m.uid === itemUid);
      const def = ACTIVATION_MEDIUMS[gemId];
      if (!target || !med || !def || hasOtherMedium) return false;
      if (!acceptsMedium(SKILLS[target], med.mediumId, links.filter((_,i)=>!picker || i!==supportSlot))) return false;
      return [def.name, 'activation medium', 't' + med.tier, mediumStats(med)].join(' ').toLowerCase().includes(query);
    }
    const g = defs[gemId];
    return (!target || isSupportCompatible(SKILLS[target], gemId, links.filter((_,i)=>!picker || i!==supportSlot))) &&
      !equippedSupports.has(gemId) &&
      [g.name,g.short || '',g.desc || g.description,...(g.tags || [])].join(' ').toLowerCase().includes(query);
  }).map(({gemId, level, index, id: itemUid, kind: itemKind}) => {
    if (itemKind === 'medium') {
      const med = state.ownedActivationMediums.find(m => m.uid === itemUid)!;
      const def = ACTIVATION_MEDIUMS[med.mediumId];
      const preview = [...links];
      if (supportSlot >= 0) preview[supportSlot] = med.mediumId;
      else preview.push(med.mediumId);
      const dps = (computeSkillMetrics(target, preview.filter(Boolean), 0, state.gemInventory[index])?.totalDps || 0) - base;
      const delta = Math.round(dps);
      const color = delta > 0 ? 'delta-up' : delta < 0 ? 'delta-down' : 'text-slate-400';
      const metric = `${delta > 0 ? '▲ +' : delta < 0 ? '▼ ' : ''}${delta} DPS`;
      const html = `<button data-tip="medium" data-idx="${index}" data-action="choose-gem" data-id="${med.mediumId}"
        class="gem-card text-left rounded-lg p-2 text-xs space-y-1">
        <span class="flex justify-between gap-2"><b class="text-amber-200">${gemArt(med.mediumId,'#fbbf24','medium',28)} [T${med.tier}] ${def.name}</b><span class="text-slate-300">T${med.tier}</span></span>
        <span class="block text-slate-300">${mediumStats(med)}</span>
        <span class="flex justify-between text-cyan-200"><span>Equip</span><b class="${color}">${metric}</b></span></button>`;
      return { html, name: def.name, dps };
    }
    const g = defs[gemId];
    let dps = 0;
    if (kind === 'active') dps = computeSkillMetrics(gemId, [], level)?.totalDps || 0;
    if (target) {
      const preview = [...links];
      if (supportSlot >= 0) preview[supportSlot] = gemId;
      else preview.push(gemId);
      dps = (computeSkillMetrics(target, [...new Set(preview)], 0, state.gemInventory[index])?.totalDps || 0) - base;
    }
    const hasLevel = kind === 'active' || kind === 'aura' || g.maxLevel > 1;
    const tip = kind === 'aura' ? `data-tip="aura" data-gid="${gemId}" data-level="${level}"` :
      kind === 'auraSupport' ? `data-tip="auraSupport" data-gid="${gemId}"` :
      kind === 'active' ? `data-tip="skill" data-sid="${gemId}" data-level="${level}"` :
      `data-tip="support" data-gid="${gemId}" data-sid="${target || ''}" data-slot-idx="${supportSlot}"`;
    const delta = Math.round(dps);
    const color = !target ? '' : delta > 0 ? 'delta-up' : delta < 0 ? 'delta-down' : 'text-slate-400';
    const metric = kind === 'aura' ? g.res + '% base mana' : kind === 'auraSupport' ? g.bonus + '%' :
      nameOnly ? '' : `${target && delta > 0 ? '▲ +' : target && delta < 0 ? '▼ ' : ''}${delta} DPS`;
    const html = `<button ${tip} data-action="choose-gem" data-id="${gemId}" data-idx="${index}"
      class="gem-card text-left rounded-lg p-2 text-xs space-y-1 ${purchased === gemId ? 'gem-bought' : ''}">
      <span class="flex justify-between gap-2"><b style="color:${g.color || '#e9d5ff'}">${gemArt(gemId,g.color,kind,28)} ${g.name}</b>${hasLevel ? `<span class="text-slate-300">Lv.${level}</span>` : ''}</span>
      <span class="block text-slate-300">${g.desc || g.description}</span>
      <span class="flex justify-between text-cyan-200"><span>${shop ? 'Buy · Free' : 'Equip'}</span><b class="${color}">${metric}</b></span></button>`;
    return { html, name:g.name, dps };
  });
  rows.sort((a,b) => {
    const name = a.name.localeCompare(b.name);
    if (supportPickerSort === 'name_desc') return -name;
    if (supportPickerSort === 'name_asc') return name;
    return (supportPickerSort === 'dps_asc' ? a.dps - b.dps : b.dps - a.dps) || name;
  });
  list.innerHTML = rows.map(r => r.html).join('') ||
    `<p class="col-span-full text-center text-slate-400 py-8 text-sm">No matching gems.${shop ? '' : ' Visit the Gem Shop to buy one.'}</p>`;
}

export function setCompatibleWeaponOnly(checked: boolean) {
  compatibleWeaponOnly = checked;
  renderGems();
}

export function gemTab(arg: string) {
  if (Object.hasOwn(shopTabs, arg)) shopKind = arg as ShopKind;
  else buying = arg === 'buy';
  notice();
  renderGems();
}

export function cycleSupportPickerSort() {
  const picker = isSupportPickerOpen();
  const order = canSortDps(picker ? pickerKind : shopKind, picker) ? SUPPORT_SORT_ORDER : SUPPORT_SORT_ORDER.slice(2);
  supportPickerSort = order[(order.indexOf(supportPickerSort) + 1) % order.length];
  renderGems();
}

export function openGemPicker(kind: ShopKind, slot = -1, sid = '') {
  closeGemSelectMenu();
  hideTooltip();
  pickerKind = kind;
  if (kind === 'active') selectInspectSkill(slot);
  supportPickerSkillId = sid;
  supportSlot = kind === 'support' || kind === 'auraSupport' ? slot : -1;
  buying = false;
  supportPickerSearch = '';
  const search = document.getElementById('supportPickerSearch') as HTMLInputElement;
  search.value = '';
  notice();
  renderGems();
  document.getElementById('supportPickerOverlay').classList.remove('hidden');
  search.focus();
}

export function setSupportPickerSearch(query: string) {
  supportPickerSearch = query;
  renderGems();
}

export function setGemShopSearch(query: string) {
  gemShopSearch = query;
  const input = document.getElementById('gemShopSearch') as HTMLInputElement | null;
  if (input && input.value !== query) input.value = query;
  const clearBtn = document.getElementById('gemShopSearchClear');
  if (clearBtn) clearBtn.classList.toggle('hidden', !query);
  renderGems();
}

function finishChange(error: string) {
  if (error) return notice(error);
  syncPlayerVitals();
  if (!state.hotbar.includes('righteous_fire')) runtime.player.rfActive = false;
  hideTooltip();
  updateHUD();
  renderSkillsModal();
  saveGame();
}

export function chooseGem(id: string, index: number) {
  if (!isSupportPickerOpen() || buying) {
    const kind = isSupportPickerOpen() ? pickerKind : shopKind;
    const error = buyGem(kind, id);
    if (error) return notice(error);
    hideTooltip();
    audio.playItemUse(3);
    updateHUD();
    saveGame();
    renderGems(id);
    notice(gemDefinitions[kind][id].name + ' added to Gems.');
    return;
  }
  const item = state.gemInventory[index];
  if (!item || item.gemId !== id) return notice('Gem unavailable.');
  finishChange(pickerKind === 'aura' ? changeAura(auraSlot, item.id) :
    pickerKind === 'active' ? changeActive(runtime.inspectSkillSlot, item.id) :
    changeSupport(supportPickerSkillId, supportSlot, item.id, pickerKind));
}

export function removeGem(sid: string, socket: number) {
  finishChange(socket >= 0 ? changeSupport(sid, socket, null) : changeActive(runtime.inspectSkillSlot, null));
}

function bindGemMenuListeners(): void {
  if (gemMenuListenersBound) return;
  gemMenuListenersBound = true;
  const panel = document.getElementById('modal-skills');
  panel?.addEventListener('scroll', () => {
    // A scroll that brought the button into view may dispatch after the click.
    if (openGemMenuKey !== null && panel.scrollTop !== menuScrollTop) closeGemSelectMenu();
  }, { passive: true });
  window.addEventListener('resize', () => {
    if (openGemMenuKey !== null) closeGemSelectMenu();
  });
}

export function toggleGemSelectMenu(
  kind: string,
  triggerEl: HTMLElement,
  opts: { slot?: number; sid?: string; idx?: number } = {}
): void {
  bindGemMenuListeners();
  let key = '';
  if (kind === 'coc') key = `coc:${opts.sid || ''}`;
  else return;

  if (openGemMenuKey === key) {
    closeGemSelectMenu();
    return;
  }
  closeGemSelectMenu(false);

  const menu = document.getElementById('gemSelectMenu');
  if (!menu) return;

  let html = '';
  {
    const sid = opts.sid || '';
    const links = (sid==='arcanist_brand' ? state.brandTriggers : state.cocTriggers)[sid] || [];
    html = (sid==='arcanist_brand' ? ARCANIST_BRAND_SPELLS.filter(s=>canLinkBrand(s.id)) : COC_SPELLS).map(sp => {
      const sel = links.includes(sp.id);
      return `<button type="button" role="option" aria-selected="${sel}" data-action="pick-gem-option" data-kind="coc" data-target-sid="${sid}" data-val="${sp.id}" data-tip="skill" data-sid="${sp.id}" class="w-full px-2.5 py-1.5 rounded text-xs text-left flex items-center justify-between gap-2 transition ${sel ? 'bg-rose-950/60 text-amber-200 font-bold' : 'text-amber-100 hover:bg-slate-800/80'}"><span class="truncate">${gemArt(sp.id,sp.color)} ${sp.name}</span>${sel ? '<span class="text-[10px] text-emerald-300 shrink-0">✓</span>' : ''}</button>`;
    }).join('');
  }

  menu.innerHTML = html;
  menu.classList.remove('hidden');
  const rect = triggerEl.getBoundingClientRect();
  menu.style.minWidth = `${Math.max(Math.round(rect.width), 210)}px`;
  const menuRect = menu.getBoundingClientRect();
  const vh = window.innerHeight || 720;
  const vw = window.innerWidth || 1280;
  let top = rect.bottom + 4;
  if (top + menuRect.height > vh - 10) top = Math.max(8, rect.top - menuRect.height - 4);
  let left = rect.left;
  if (left + menuRect.width > vw - 8) left = Math.max(8, vw - menuRect.width - 8);
  menu.style.top = `${Math.round(top)}px`;
  menu.style.left = `${Math.round(left)}px`;

  menuScrollTop = document.getElementById('modal-skills').scrollTop;
  openGemMenuKey = key;
  openGemMenuTrigger = triggerEl;
  triggerEl.setAttribute('aria-expanded', 'true');
}

export function pickGemOption(
  kind: string,
  val: string,
  opts: { slot?: number; sid?: string; idx?: number } = {}
): void {
  closeGemSelectMenu();
  if (kind === 'coc' && opts.sid) setCoCSpell(opts.sid, val);
}

export function setSkillsTab(tab) {
  runtime.activeSkillsTab = (tab === 'shop' || tab === 'auras') ? tab : 'loadout';
  renderSkillsModal();
}

export function selectInspectSkill(slot: number) {
  runtime.inspectSkillSlot = Math.max(0, Math.min(5, Number(slot) || 0));
  renderSkillsModal();
}

function refreshButton(kind: 'active' | 'aura', index: number, name: string) {
  return `<button data-action="change-${kind}" data-idx="${index}" title="Change ${name}" aria-label="Change ${name}" class="arpg-btn gem-refresh">
    <svg aria-hidden="true" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M21 4v6h-6M3 20v-6h6M4 9a8.5 8.5 0 0 1 14-3l3 4M20 15a8.5 8.5 0 0 1-14 3l-3-4"/>
    </svg></button>`;
}

export function renderSkillsModal(keepSupportPicker = false) {
  closeGemSelectMenu();
  if (!keepSupportPicker) closeSupportPicker(false);

  const activeTab = runtime.activeSkillsTab || 'loadout';
  ['loadout', 'shop', 'auras'].forEach(t => {
    const view = document.getElementById('skillsTab-' + t);
    const btn = document.getElementById('skillsTabBtn-' + t);
    if (view) view.classList.toggle('hidden', activeTab !== t);
    if (btn) btn.classList.toggle('tl-tab-active', activeTab === t);
  });

  const energy = document.getElementById('modalEnergyInfo');
  const { free, maximum, reserved } = energyBudget(state);
  if (energy) {
    energy.textContent = `Energy  ${free} / ${maximum} free · ${reserved} reserved`;
    energy.title = `${state.level} from level + ${maximum - state.level} from gear. Powered sockets reserve Energy even when empty. Inactive sockets reactivate automatically when Energy returns.`;
  }
  notice();

  const inspectSlot = (typeof runtime.inspectSkillSlot === 'number' && runtime.inspectSkillSlot >= 0 && runtime.inspectSkillSlot < 6)
    ? runtime.inspectSkillSlot : 0;

  const labels = state.skillKeys.map(skillKeyLabel);
  document.getElementById('bindSkillKey').textContent = 'Rebind ' + labels[inspectSlot];
  document.getElementById('skillKeyHint').textContent = 'Press any key to rebind. Occupied keys swap when possible.';
  const slotCardsHtml = Array.from({ length: 6 }, (_, idx) => {
    const isSel = inspectSlot === idx;
    const isSpace = idx === 5;
    const sid = state.hotbar?.[idx] || null;
    const sk = sid && SKILLS[sid] ? SKILLS[sid] : null;
    const maxSock = sk ? getSkillSockets(sid) : 0;
    const supps = sk ? (state.skillSupports[sid] || []) : [];
    const m = sk ? computeSkillMetrics(sid) : null;
    const isMov = !!sk?.tags?.includes('Movement');
    const pips = sk ? Array.from({length: 5}, (_, pi) => {
      if (pi >= maxSock && pi < state.equippedGems[sid].active.sockets) return `<span title="Inactive - insufficient Energy" class="w-2 h-2 rounded-full bg-slate-500 inline-block"></span>`;
      if (pi >= maxSock) return `<span class="w-2 h-2 rounded-full border border-slate-700 bg-black/60 inline-block"></span>`;
      const gid = supps[pi];
      const gCol = gid
        ? isActivationMediumId(gid)
          ? (acceptsMedium(sk, gid, supps) ? '#fbbf24' : '#334155')
          : (isSupportCompatible(sk, gid, supps) ? SUPPORT_GEMS[gid].color : '#334155')
        : '#334155';
      return `<span class="w-2 h-2 rounded-full inline-block border" style="background:${gid?gCol:'#0f172a'};border-color:${gid?gCol:'#475569'}"></span>`;
    }).join('') : '';
    const keyCls = (isSpace || isMov) ? 'text-cyan-300' : 'text-amber-300';
    return `<div class="relative flex flex-col min-w-0"><button data-action="${sk ? 'select-inspect-skill' : 'change-active'}" data-arg="${idx}" data-idx="${idx}" ${sk ? `data-tip="skill" data-sid="${sid}"` : ''} class="text-left rounded-xl p-2.5 border transition flex flex-col justify-between min-h-[96px] ${isSel ? 'bg-cyan-950/55 border-cyan-400 shadow-[0_0_16px_rgba(34,211,238,0.28)]' : 'bg-black/55 border-slate-700/80 hover:border-amber-400/60'}">
      <div class="flex items-center justify-between text-[10px] font-mono">
        <span class="px-1.5 py-0.5 rounded bg-black/80 ${keyCls} font-bold">${labels[idx]}</span>
        ${m ? `<span class="text-cyan-300 font-bold mr-6">Lv.${m.skLvl}</span>` : '<span class="text-slate-500">Empty</span>'}
      </div>
      <div class="my-1 flex items-center gap-1.5">
        <span class="text-lg">${sk ? gemArt(sk.id,sk.color,'active',32) : '＋'}</span>
        <span class="text-xs font-bold truncate ${sk ? (isMov ? 'text-cyan-100' : 'text-amber-100') : 'text-slate-500'}">${sk && getEffectiveSkillTags(sk,supps).includes("Totem") ? "Totem · " : ""}${sk ? sk.name : 'Assign Skill'}</span>
      </div>
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-1">${pips}</div>
        ${m ? `<span class="text-[9.5px] font-mono text-emerald-300">${Math.round(m.totalDps)} DPS</span>` : ''}
      </div>
    </button>${sk ? refreshButton('active', idx, sk.name) : ''}</div>`;
  }).join('');

  const hotbarGridEl = document.getElementById('hotbarConfigGrid');
  if (hotbarGridEl) hotbarGridEl.innerHTML = slotCardsHtml;

  // 2) Focused Skill Overview + Support Link Slots
  const inspEl = document.getElementById('skillInspectorPanel');
  if (inspEl) {
    inspEl.classList.remove('hidden');
    const sid = state.hotbar?.[inspectSlot] || null;
    const sk = sid && SKILLS[sid] ? SKILLS[sid] : null;
    const m = sk ? computeSkillMetrics(sid) : null;
    const maxSock = sk ? getSkillSockets(sid) : 0;
    const supps = sk ? (state.skillSupports[sid] || []) : [];
    const opened = sk ? state.equippedGems[sid].active.sockets : 0;
    const hasCoC = sk && ['coc','cwc'].some(id=>supps.includes(id) && isSupportCompatible(sk,id,supps));
    const spells = (sid==='arcanist_brand' ? state.brandTriggers : state.cocTriggers)[sid] || [];
    const equippedSupportIds = sk ? getEquippedSupportIds('support', sid) : new Set<string>();
    const hasLinkedMedium = sk ? (state.equippedGems[sid]?.supports || []).some(g => g?.kind === 'medium') : false;
    const compatMediumCount = sk && !hasLinkedMedium
      ? state.gemInventory.filter(g => {
          if (g.kind !== 'medium') return false;
          const med = state.ownedActivationMediums.find(m => m.uid === g.id);
          return med && acceptsMedium(sk, med.mediumId, supps);
        }).length
      : 0;
    const compatCount = sk ? getCompatibleSupports(sk,supps).filter(g => !equippedSupportIds.has(g.id)).length + compatMediumCount : 0;
    const skillTagsHtml = sk
      ? getEffectiveSkillTags(sk,supps).map(t => `<span class="skill-tag-pill ${t === 'Movement' ? 'skill-tag-pill-movement' : ''}">${t}</span>`).join('')
      : '';

    inspEl.innerHTML = `<div class="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
      <div class="md:col-span-5 space-y-2.5">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <div class="w-12 h-12 rounded-xl bg-black/80 border border-amber-400/60 flex items-center justify-center text-2xl">${sk ? gemArt(sk.id,sk.color,'active',44) : '＋'}</div>
            <div>
              <div class="text-[10px] font-mono text-amber-300 uppercase">Hotbar Slot: ${labels[inspectSlot]}</div>
              <div class="font-arpg font-bold text-base text-amber-100">${sk ? sk.name : 'Empty Slot'}</div>
            </div>
          </div>
          ${sk && m ? `<span class="px-2 py-0.5 rounded bg-cyan-950/70 border border-cyan-400/50 text-xs font-mono text-cyan-200 font-bold">Lv.${m.skLvl}</span>` : ''}
        </div>
        ${skillTagsHtml ? `<div class="flex flex-wrap gap-1">${skillTagsHtml}</div>` : ''}
        <div>
          ${sk ? '<button data-action="remove-gem" class="arpg-btn px-3 py-1 text-xs text-amber-200">Unequip</button>' : ''}
        </div>
        ${sk && m ? `
          <div class="text-xs text-slate-300 leading-snug">${sk.desc}</div>
          <div class="grid grid-cols-3 gap-1.5 text-center text-[10.5px] font-mono bg-black/55 rounded-lg p-2 border border-slate-700/70">
            <div><div class="text-slate-400 text-[9px]">EST. DPS</div><b class="text-emerald-300">${Math.round(m.totalDps)}</b></div>
            <div><div class="text-slate-400 text-[9px]">CRIT</div><b class="text-amber-300">${m.critChance}%</b></div>
            <div><div class="text-slate-400 text-[9px]">${m.costResource.toUpperCase()} / ${m.timingLabel.toUpperCase()}</div><b class="text-cyan-300">${m.manaCost} / ${m.effectiveCd.toFixed(2)}s</b></div>
          </div>
          <div class="text-xs text-cyan-200">${gemProgress(state.equippedGems[sid].active)}</div>` : '<div class="text-xs text-slate-400 italic py-2">Click an empty slot to equip a gem or visit the Gem Shop.</div>'}
      </div>

      <div class="md:col-span-7 space-y-2.5">
        <div class="flex items-center justify-between flex-wrap gap-2">
          <span class="text-xs font-bold uppercase tracking-wider text-cyan-200">Support Link Chain (${sk ? `${supps.filter(Boolean).length}/${opened} Active` : '0/5'})</span>
          <div class="flex items-center gap-1.5 flex-wrap">
            ${sk ? `<button type="button" data-action="open-support-picker" data-sid="${sid}" class="arpg-btn rounded-lg px-3 py-1 text-[11px] font-bold text-emerald-300 border-emerald-500/50">✦ Manage Supports (${compatCount})</button>` : ''}
            ${sk ? socketButtons(sid, opened, false, maxSock) : ''}
          </div>
        </div>
        ${sk ? `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          ${Array.from({length: 5}, (_, si) => {
            if (si >= opened) {
              return `<div class="rounded-lg border border-dashed border-slate-800 bg-black/35 p-2 flex items-center justify-between text-[11px] text-slate-500">
                <span>\uE103 Locked Socket #${si+1}</span>
                <span class="text-[9.5px]">${SOCKET_COSTS[si]} Energy</span>
              </div>`;
            }
            const paused = si >= maxSock;
            const socketItem = state.equippedGems[sid]?.supports[si];
            if (socketItem?.kind === 'medium') {
              const medInst = state.ownedActivationMediums.find(m => m.uid === socketItem.id);
              const medDef = ACTIVATION_MEDIUMS[socketItem.gemId];
              const inactive = paused || !medInst || !acceptsMedium(sk, socketItem.gemId as ActivationMediumId, supps);
              return `<div>${paused ? energyNotice : inactive ? '<div class="text-yellow-300 text-[10px]">Incompatible with current skill</div>' : ''}
              <div data-tip="medium" data-uid="${socketItem.id}" class="${inactive ? 'gem-inactive' : ''} rounded-lg border p-2 flex flex-col gap-1.5 bg-[#101626]" style="border-color:#fbbf2488">
                <div class="flex items-center justify-between gap-2 text-[10.5px]">
                  <span class="font-bold truncate text-amber-200">${gemArt(socketItem.gemId,'#fbbf24','medium')} [T${medInst?.tier ?? socketItem.level}] ${medDef?.name ?? socketItem.gemId}</span>
                  <button type="button" data-action="open-support-picker" data-sid="${sid}" data-slot="${si}" class="px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 transition bg-slate-900/90 border-cyan-500/45 text-cyan-200 hover:border-cyan-300">Change</button>
                </div>
                <div class="text-[10px] text-slate-400 truncate">${medInst ? mediumStats(medInst) : 'Activation Medium'}</div>
                <button data-action="remove-gem" data-id="${sid}" data-idx="${si}" class="text-xs text-amber-200">Remove</button>
              </div></div>`;
            }
            const gid = socketItem?.gemId || '';
            const gem = gid ? SUPPORT_GEMS[gid] : null;
            const inactive = paused || gem && !isSupportCompatible(sk, gid, supps);
            return `<div>${paused ? energyNotice : inactive ? '<div class="text-yellow-300 text-[10px]">Incompatible with current skill</div>' : ''}
            <div ${gem ? `data-tip="support" data-gid="${gid}" data-sid="${sid}" data-slot-idx="${si}"` : ''} class="${inactive ? 'gem-inactive' : ''} rounded-lg border p-2 flex flex-col gap-1.5 bg-[#101626]" style="border-color:${gem ? gem.color + '88' : 'rgba(56,189,248,0.28)'}">
              <div class="flex items-center justify-between gap-2 text-[10.5px]">
                <span class="font-bold truncate" style="color:${gem ? gem.color : '#94a3b8'}">${gem ? `${gemArt(gid,gem.color,'support')} ${gem.short}: ${gem.name}` : `○ Support Socket #${si+1}`}</span>
                <button type="button" data-action="open-support-picker" data-sid="${sid}" data-slot="${si}" class="px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 transition ${gem ? 'bg-slate-900/90 border-cyan-500/45 text-cyan-200 hover:border-cyan-300' : 'bg-emerald-950/60 border-emerald-500/50 text-emerald-200 hover:border-emerald-300'}">${gem ? 'Change' : '+ Add'}</button>
              </div>
              <div class="text-[10px] text-slate-400 truncate">${gem ? gem.desc : 'Click + Add to choose from compatible supports'}</div>
              ${gem?.maxLevel ? `<div class="text-[10px] text-cyan-200">${gemProgress(state.equippedGems[sid].supports[si])}</div>` : ''}
              ${gem ? `<button data-action="remove-gem" data-id="${sid}" data-idx="${si}" class="text-xs text-amber-200">Remove</button>` : ''}
            </div></div>`;
          }).join('')}
        </div>` : ''}
        ${hasCoC || sid==="arcanist_brand" ? `<div class="p-2 rounded-xl bg-rose-950/45 border border-rose-500/60 flex items-center flex-wrap gap-2 text-xs">
          <span class="font-bold text-rose-200">Trigger order</span>
          ${spells.map((id, i) => `<button type="button" class="arpg-btn px-2 py-1" data-action="pick-gem-option" data-kind="coc" data-target-sid="${sid}" data-val="remove-${i}" data-tip="skill" data-sid="${id}" aria-label="Remove ${SKILLS[id].name} at position ${i + 1}">${i + 1}. ${gemArt(id,SKILLS[id].color)} ${SKILLS[id].name} &times;</button>`).join("")}
          <button type="button" aria-haspopup="listbox" aria-expanded="false" data-action="toggle-gem-menu" data-kind="coc" data-target-sid="${sid}" class="arpg-btn px-2 py-1 text-cyan-200">+ Link spell</button>
        </div>` : ''}
      </div>
    </div>`;
  }

  if (activeTab === 'auras') renderAuraLoadout();
  if (activeTab === 'shop') renderGems();
}

const energyNotice = '<div class="text-amber-200 text-[10px]">Inactive - insufficient Energy</div>';

function socketButtons(id: string, count: number, aura: boolean, powered: number) {
  const button = (add: boolean, cost: number) => `<button data-action="change-socket" data-id="${id}"
    data-aura="${aura}" data-add="${add}" class="arpg-btn rounded px-2 py-1 text-[11px] text-sky-200"
    ${add && energyBudget(state).free < cost ? 'disabled' : ''}
    title="${add ? 'Reserve Energy for another socket' : 'Close the last socket and return its gem to inventory'}">
    ${add ? '+ Add' : '− Remove'} Socket · ${add ? '' : '+'}${cost} Energy</button>`;
  return (count > 1 ? button(false, powered < count ? 0 : SOCKET_COSTS[count - 1]) : '') +
    (count < SOCKET_COSTS.length ? button(true, SOCKET_COSTS[count]) : '');
}

export function changeSupportSocket(id: string, aura: boolean, add: boolean) {
  finishChange(changeSocket(id, aura, add));
}

let auraSlot = 0;

function renderAuraLoadout() {
  const st = getPlayerStats();
  const root = document.getElementById('auraGrid');
  const selected = state.auraSlots[auraSlot];
  const powered = allocateEnergy(state).powered.get(state.equippedAuraGems[selected]) ?? 1;
  const links = state.equippedAuraGems[selected]?.supports || [];
  const costOf = (id: string) => {
    const cost = auraCost(state, id, st.resEff, id === st.grantedAuraId);
    if (id === st.freeAura) cost.mana = 0;
    return st.manaless ? { ...cost, mana:0, life:cost.mana + cost.life } : cost;
  };
  const price = (id: string) => {
    const { mana, life } = costOf(id);
    if (st.manaless && id !== st.grantedAuraId) return life + '% life';
    return id === st.grantedAuraId ? 'Free' : mana + '% MP' + (life ? ' + ' + life + '% life' : '');
  };
  const button = (action: string, id: string, text: string, disabled = false) =>
    `<button data-action="${action}" data-id="${id}" class="arpg-btn rounded px-2 py-1 text-cyan-200" ${disabled ? 'disabled' : ''}>${text}</button>`;
  const slots = state.auraSlots.map((id, i) => {
    const au = AURAS[id];
    const active = st.activeAuras.has(id);
    const status = active ? 'Active' : state.activeAuras.includes(id) ? 'Paused' : 'Off';
    return `<div class="relative"><button class="aura-slot w-full h-full rounded-lg p-2" aria-pressed="${i === auraSlot}" ${au ? `data-tip="aura" data-gid="${id}"` : ''} data-action="inspect-aura" data-idx="${i}">
      <small class="block text-slate-400 px-5">SLOT ${i + 1}</small>
      <b style="color:${au?.color || 'var(--cyan)'}">${au ? gemArt(id,au.color,'aura') + ' ' + au.name : '+ Choose aura'}</b>
      <span class="block ${active ? 'text-emerald-300' : 'text-slate-400'}">${au ? status + ' / ' + price(id) : 'Empty'}</span>
    </button>${au ? refreshButton('aura', i, au.name) : ''}</div>`;
  }).join('');
  let inspector = 'Click an empty slot to choose an aura.';
  if (selected) {
    const au = AURAS[selected];
    const cost = costOf(selected);
    const enabled = state.activeAuras.includes(selected);
    const granted = st.grantedAuraId === selected;
    // Aul's Uprising can move its free slot to the new aura, so only a trial shows whether it fits.
    const fits = () => {
      state.activeAuras.push(selected);
      try { return getPlayerStats().activeAuras.has(selected); }
      finally { state.activeAuras.pop(); }
    };
    const blocked = !enabled && st.uniques.has('auls_uprising') ? (fits() ? '' : 'Insufficient reservation') : st.reservedMpPct + cost.mana > 90 ? 'Insufficient mana' :
      cost.life && st.reservedLifePct + cost.life > 90 ? 'Insufficient life' : '';
    inspector = `<div class="flex flex-wrap gap-2 items-center">
      <b class="text-sm" style="color:${au.color}">${gemArt(selected,au.color,'aura',32)} ${au.name} Lv.${st.effectiveAuraLevels[selected] || state.unlockedAuras[selected]}</b>
      <span class="flex-1 text-slate-300">${au.desc}</span>
      ${granted ? 'Granted by Lone Walker' : button('toggle-aura', selected, enabled ? 'Deactivate' : blocked || 'Activate / ' + price(selected), !enabled && !!blocked)}
      <span class="text-cyan-200">${gemProgress(state.equippedAuraGems[selected].active)}</span>
      ${button('remove-aura', selected, 'Unequip')}
    </div>
    <div class="flex gap-2 mt-2 flex-wrap">${socketButtons(selected, state.equippedAuraGems[selected].active.sockets, true, powered)}</div>
    <div class="grid sm:grid-cols-3 gap-2 mt-2">${Array.from({ length: state.equippedAuraGems[selected].active.sockets }, (_, i) => {
      const paused = i >= powered;
      const item = links[i];
      const gem = item && AURA_SUPPORTS[item.gemId];
      const choose = `data-action="choose-aura-support" data-id="${selected}" data-idx="${i}"`;
      if (!item) return `<button ${choose} class="${paused ? 'gem-inactive' : ''} rounded border border-dashed border-slate-600 py-2 text-cyan-200">${paused ? energyNotice : ''}+ Support ${i+1}</button>`;
      return `<div class="${paused ? 'gem-inactive' : ''} rounded border border-slate-600 p-2" data-tip="auraSupport" data-gid="${item.gemId}">
        ${paused ? energyNotice : ''}
        <button ${choose} class="text-purple-200 w-full font-bold">${gemArt(item.gemId,'#b58fff','auraSupport')} ${gem.name} ↻</button>
        <p class="text-slate-300 my-1">${gem.bonus}% · ${gem.description}</p>
        <div class="flex gap-1 flex-wrap">
          <button data-action="remove-aura-support" data-idx="${i}" class="arpg-btn px-2 py-1 text-amber-200">Remove</button>
        </div></div>`;
    }).join('')}</div>`;
  }
  root.innerHTML = `<div class="flex flex-wrap justify-between gap-2 text-amber-200">
    <b>${st.activeAuras.size} active ${st.grantedAuraId ? 'including ' + AURAS[st.grantedAuraId].name + ' (Lone Walker)' : ''}${[...st.activeAuras].filter(id => AURAS[id]?.grantedBy).map(id => ' · ' + AURAS[id].name + ' (' + AURAS[id].grantedBy + ')').join('')}</b>
    <span>Mana reserved ${st.reservedMpPct}% / 90% &middot; ${st.effectiveMaxMp} free</span>
    <span>${st.reservedLifePct === 100 ? 'Life reservation unavailable' : 'Life reserved ' + st.reservedLifePct + '% / 90%'} &middot; ${st.maxHp} free</span>
  </div>
  <div class="h-1 rounded bg-slate-800"><div class="h-full bg-cyan-400" style="width:${st.reservedMpPct / 0.9}%"></div></div>
  <div class="grid grid-cols-2 sm:grid-cols-5 gap-2">${slots}</div>
  <div class="bg-black/40 rounded-lg border border-cyan-400/40 p-3">${inspector}</div>
  <p class="text-slate-400">Auras that exceed a reservation limit pause until they fit.</p>`;
}

export function inspectAura(idx: number, change = false) {
  if (!Number.isInteger(idx) || idx < 0 || idx >= AURA_LIMIT) return;
  auraSlot = idx;
  renderAuraLoadout();
  if (change || !state.auraSlots[idx]) openGemPicker('aura');
}

// The skills panel pauses simulation, so use real time for instant toggles.
const heraldReady = new Map<string,number>();
export function editAura(action: string, id: string, idx: number) {
  const selected = state.auraSlots[auraSlot];
  const equipped = state.equippedAuraGems[selected];
  if (!equipped) return;
  if (action === 'remove-aura') return finishChange(changeAura(auraSlot, null));
  if (action === 'remove-aura-support') return finishChange(changeSupport(selected, idx, null, 'auraSupport'));
  if (action === 'toggle-aura') {
    if (id !== selected || getPlayerStats().grantedAuraId === id) return;
    const herald = AURAS[id]?.type==='herald';
    if (herald && performance.now() < (heraldReady.get(id) || 0)) return;
    const enabled = state.activeAuras.includes(id);
    if (enabled) state.activeAuras = state.activeAuras.filter(a => a !== id);
    else {
      state.activeAuras.push(id);
      if (!getPlayerStats().activeAuras.has(id)) { state.activeAuras.pop(); return; }
    }
    if (herald) {
      heraldReady.set(id,performance.now()+AURAS[id].cd*1000);
      if (enabled && id==='herald_agony') runtime.crawler = undefined;
      if (enabled && id==='herald_thunder') runtime.storm = undefined;
    }
    audio.playAuraToggle(!enabled);
  } else return;
  finishChange('');
}

export function changeSkillKey(code: string) {
  rebind(state, runtime.inspectSkillSlot || 0, code);
  document.getElementById('bindSkillKey').blur();
  runtime.keys = {};
  refreshKeyHints();
  updateHUD();
  renderSkillsModal();
  saveGame();
}

export function setCoCSpell(sid, spellId) {
  if (sid!=='arcanist_brand' && !['coc','cwc'].some(id=>state.skillSupports[sid]?.includes(id) && isSupportCompatible(SKILLS[sid],id,state.skillSupports[sid]))) return;
  const links = (sid==='arcanist_brand' ? state.brandTriggers : state.cocTriggers)[sid] ||= [];
  if (/^remove-\d+$/.test(spellId)) links.splice(Number(spellId.slice(7)), 1);
  else if (sid==='arcanist_brand' ? canLinkBrand(spellId) : COC_SPELLS.some(sp => sp.id === spellId)) links.push(spellId);
  runtime.player.cocNext[sid] = 0;
  renderSkillsModal();
  saveGame();
}
