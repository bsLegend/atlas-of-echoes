import { MAX_GEM_INVENTORY_SIZE } from '../../data/constants';
import { buyGem, changeActive, changeSupport, spaceError } from '../../state/gems';
import { mediumStats } from '../tooltip';
import { ACTIVATION_MEDIUMS, acceptsMedium } from '../../data/supports';
import { socketMedium } from '../../state/mediums';
import { CURRENCIES } from '../../data/currencies';

import { AURAS, COC_SPELLS, DEFAULT_SKILL_KEYS, skillKeyLabel, validSkillKey, SKILLS } from '../../data/skills';

import { SUPPORT_GEMS, getCompatibleSupports, isSupportCompatible } from '../../data/supports';

import { getSkillSockets } from '../../engine/combat';

import { audio } from '../../render/audio';

import { saveGame } from '../../state/save';

import { syncPlayerVitals } from './invModal';
import { auraCost } from '../../state/auras';
import { AURA_LIMIT, AURA_SOCKET_LIMIT, AURA_SUPPORT_MAX_LEVEL, AURA_SUPPORTS } from '../../data/auraSupports';
import { getPlayerStats } from '../../state/stats';

import { runtime, setState, state } from '../../state/store';

import { updateHUD } from '../hud';

import { computeSkillMetrics, hideTooltip } from '../tooltip';

let openGemMenuKey: string | null = null;
let openGemMenuTrigger: HTMLElement | null = null;
let gemMenuListenersBound = false;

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

type Kind = 'active' | 'support';
let shopKind: Kind = 'active';
let pickerKind: Kind = 'active';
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

function renderGems(purchased = '') {
  const picker = isSupportPickerOpen();
  const kind = picker ? pickerKind : shopKind;
  const shop = !picker || buying;
  const target = picker && kind === 'support' ? supportPickerSkillId : null;
  const header = document.getElementById(picker ? 'supportPickerHeader' : 'gemShopHeader');
  const list = document.getElementById(picker ? 'supportPickerList' : 'gemShopList');
  const nameOnly = !picker && kind === 'support';
  if (nameOnly && supportPickerSort.startsWith('dps')) supportPickerSort = 'name_asc';
  const sort = '⇅ Sort: ' + SUPPORT_SORT_LABELS[supportPickerSort];
  const count = `<span class="text-xs text-cyan-200">Gems ${state.gemInventory.length}/${MAX_GEM_INVENTORY_SIZE} · ${state.currencies.uncut_gem} Uncut</span>`;
  if (picker) {
    header.innerHTML = `<div class="space-y-2"><h3 class="font-arpg text-amber-200">${target ? 'Supports for ' + SKILLS[target].name : 'Active Gems · ' + skillKeyLabel(state.skillKeys[runtime.inspectSkillSlot])}</h3>
      <div class="flex flex-wrap gap-2 items-center">${tab('owned','My Gems',!shop)}${tab('buy','Gem Shop',shop)}${count}</div></div>
      <button data-action="close-support-picker" class="arpg-btn px-2 py-1 text-xs">Close [Esc]</button>`;
    document.getElementById('supportPickerSortBtn').textContent = sort;
  } else {
    header.innerHTML = tab('active','Active',kind === 'active') + tab('support','Support',kind === 'support') +
      `<button data-action="cycle-support-picker-sort" class="arpg-btn text-xs px-2 py-1">${sort}</button>${count}`;
  }
  const query = picker ? supportPickerSearch.trim().toLowerCase() : '';
  const links = target ? state.skillSupports[target] || [] : [];
  const base = target ? computeSkillMetrics(target)?.totalDps || 0 : 0;
  const defs = kind === 'active' ? SKILLS : SUPPORT_GEMS;
  const items = shop ? Object.keys(defs).map(gemId => ({ gemId, level: 1, index: -1 })) :
    state.gemInventory.map((g,index) => ({...g,index})).filter(g => g.kind === kind);
  const rows = items.filter(({gemId}) => {
    const g = defs[gemId];
    return (!target || isSupportCompatible(SKILLS[target], gemId)) &&
      [g.name,g.desc,...(g.tags || [])].join(' ').toLowerCase().includes(query);
  }).map(({gemId, level, index}) => {
    const g = defs[gemId];
    const preview = [...links];
    if (supportSlot >= 0) preview[supportSlot] = gemId;
    else preview.push(gemId);
    const dps = kind === 'active' ? computeSkillMetrics(gemId, [], level)?.totalDps || 0 :
      target ? (computeSkillMetrics(target, [...new Set(preview)])?.totalDps || 0) - base : 0;
    const tip = kind === 'active' ? `data-tip="skill" data-sid="${gemId}" data-level="${level}"` :
      `data-tip="support" data-gid="${gemId}" data-sid="${target || ''}" data-slot-idx="${supportSlot}"`;
    const metric = kind === 'support' && !target ? '' : `${target && dps > 0 ? '+' : ''}${Math.round(dps)} DPS`;
    const html = `<button ${tip} data-action="choose-gem" data-id="${gemId}" data-idx="${index}"
      class="gem-card text-left rounded-lg p-2 text-xs space-y-1 ${purchased === gemId ? 'gem-bought' : ''}">
      <span class="flex justify-between gap-2"><b style="color:${g.color}">${kind === 'active' ? SKILLS[gemId].icon : '◆'} ${g.name}</b><span class="text-slate-300">Lv.${level}</span></span>
      <span class="block text-slate-300">${g.desc}</span>
      <span class="flex justify-between text-cyan-200"><span>${shop ? 'Buy · 1 Uncut Gem' : 'Equip'}</span><span>${metric}</span></span></button>`;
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

export function gemTab(arg: string) {
  if (arg === 'active' || arg === 'support') shopKind = arg;
  else buying = arg === 'buy';
  notice();
  renderGems();
}

export function cycleSupportPickerSort() {
  const order = !isSupportPickerOpen() && shopKind === 'support' ? SUPPORT_SORT_ORDER.slice(2) : SUPPORT_SORT_ORDER;
  supportPickerSort = order[(order.indexOf(supportPickerSort) + 1) % order.length];
  renderGems();
}

export function openSupportPicker(sid: string, slot = -1, activeSlot = -1) {
  closeGemSelectMenu();
  hideTooltip();
  pickerKind = activeSlot >= 0 ? 'active' : 'support';
  if (activeSlot >= 0) selectInspectSkill(activeSlot);
  supportPickerSkillId = sid;
  supportSlot = slot;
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

function finishChange(error: string) {
  if (error) return notice(error);
  if (!state.hotbar.includes('righteous_fire')) runtime.player.rfActive = false;
  hideTooltip();
  updateHUD();
  renderSkillsModal();
  saveGame();
}

export function chooseGem(id: string, index: number, redeem = false) {
  if (!isSupportPickerOpen() || buying || redeem) {
    const kind = redeem ? 'support' : isSupportPickerOpen() ? pickerKind : shopKind;
    const error = buyGem(kind, id, redeem);
    if (error) return notice(error);
    hideTooltip();
    audio.playItemUse(3);
    updateHUD();
    saveGame();
    document.getElementById('modalSkillPts').textContent = String(state.currencies.uncut_gem);
    document.getElementById('modalCoCCount').textContent = String(state.currencies.coc_gem);
    if (!redeem || runtime.activeSkillsTab === 'shop') renderGems(id);
    notice((kind === 'active' ? SKILLS[id] : SUPPORT_GEMS[id]).name + ' added to Gems.');
    return;
  }
  const item = state.gemInventory[index];
  if (!item || item.gemId !== id) return notice('Gem unavailable.');
  finishChange(pickerKind === 'active' ? changeActive(runtime.inspectSkillSlot, item.id) :
    changeSupport(supportPickerSkillId, supportSlot, item.id));
}

export function removeGem(sid: string, socket: number) {
  finishChange(socket >= 0 ? changeSupport(sid, socket, null) : changeActive(runtime.inspectSkillSlot, null));
}

function bindGemMenuListeners(): void {
  if (gemMenuListenersBound) return;
  gemMenuListenersBound = true;
  document.getElementById('modal-skills')?.addEventListener('scroll', () => {
    if (openGemMenuKey !== null) closeGemSelectMenu();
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
    const curSpell = (state.cocTriggers && state.cocTriggers[sid]) || 'ice_nova';
    html = COC_SPELLS.map(sp => {
      const sel = curSpell === sp.id;
      return `<button type="button" role="option" aria-selected="${sel}" data-action="pick-gem-option" data-kind="coc" data-target-sid="${sid}" data-val="${sp.id}" data-tip="skill" data-sid="${sp.id}" class="w-full px-2.5 py-1.5 rounded text-xs text-left flex items-center justify-between gap-2 transition ${sel ? 'bg-rose-950/60 text-amber-200 font-bold' : 'text-amber-100 hover:bg-slate-800/80'}"><span class="truncate">${sp.icon} ${sp.name}</span>${sel ? '<span class="text-[10px] text-emerald-300 shrink-0">✓</span>' : ''}</button>`;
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

export function selectMedium(sid: string, index: number) {
  const uid = index === -1 ? null : state.ownedActivationMediums[index]?.uid;
  const selected = index === -1
    ? state.ownedActivationMediums.findIndex(g => g.uid === state.activationMediumUid[sid])
    : index;
  if (index === -1 && spaceError()) return notice(spaceError());
  if (uid === undefined || !socketMedium(sid, uid)) return;
  saveGame();
  renderSkillsModal();
  document.querySelectorAll<HTMLButtonElement>('.medium-list button')[selected]?.focus();
  updateHUD();
}



function mediumPicker(sid: string) {
  const rows = state.ownedActivationMediums.map((gem, i) => {
    if (state.pendingGems.some(g => g.id === gem.uid)) return '';
    const owner = Object.keys(state.activationMediumUid).find(id => state.activationMediumUid[id] === gem.uid);
    const equipped = owner === sid;
    const compatible = acceptsMedium(SKILLS[sid], gem.mediumId);
    const action = equipped ? (compatible ? 'Remove' : 'Incompatible · Remove') : owner ? 'Linked to ' + SKILLS[owner].name : compatible ? 'Socket' : 'Incompatible';
    return `<button data-action="select-medium" data-id="${sid}" data-idx="${equipped ? -1 : i}"
      ${!equipped && (owner || !compatible) ? 'disabled' : ''} class="arpg-btn w-full p-2 text-left rounded-lg text-[11px] leading-snug">
      <span class="flex justify-between gap-2"><b class="text-amber-200">[T${gem.tier}] ${ACTIVATION_MEDIUMS[gem.mediumId].name}</b>
      <span class="text-cyan-200">${action}</span></span><span class="block text-slate-300">${mediumStats(gem)}</span></button>`;
  });
  return `<div class="border-t border-slate-700 pt-2">
    <div class="text-xs text-cyan-200 font-bold">Activation Medium · ${state.activationMediumUid[sid] ? 1 : 0}/1</div>
    <div class="text-[11px] text-slate-400 mb-1">Expedition drops only · Triggers cost full mana</div>
    <div class="medium-list space-y-1">${rows.join('') || '<span class="text-xs text-slate-400">No mediums collected</span>'}</div>
  </div>`;
}

export function setSkillsTab(tab) {
  runtime.activeSkillsTab = (tab === 'shop' || tab === 'auras') ? tab : 'loadout';
  renderSkillsModal();
}

export function selectInspectSkill(slot: number) {
  runtime.inspectSkillSlot = Math.max(0, Math.min(5, Number(slot) || 0));
  renderSkillsModal();
}

export function renderSkillsModal(keepSupportPicker = false) {
  closeGemSelectMenu();
  if (!keepSupportPicker) closeSupportPicker(false);

  const c = state.currencies;
  const activeTab = runtime.activeSkillsTab || 'loadout';
  ['loadout', 'shop', 'auras'].forEach(t => {
    const view = document.getElementById('skillsTab-' + t);
    const btn = document.getElementById('skillsTabBtn-' + t);
    if (view) view.classList.toggle('hidden', activeTab !== t);
    if (btn) btn.classList.toggle('tl-tab-active', activeTab === t);
  });

  document.getElementById('modalSkillPts').textContent = String(c.uncut_gem || 0);
  const jewelEl = document.getElementById('modalJewelInfo');
  if (jewelEl) jewelEl.textContent = `⚪${c.jeweller_lesser||0} / 🔵${c.jeweller_greater||0} / 💎${c.jeweller_perfect||0}`;
  const cocEl = document.getElementById('modalCoCCount');
  if (cocEl) cocEl.textContent = String(c.coc_gem || 0);
  notice();

  const inspectSlot = (typeof runtime.inspectSkillSlot === 'number' && runtime.inspectSkillSlot >= 0 && runtime.inspectSkillSlot < 6)
    ? runtime.inspectSkillSlot : 0;

  const labels = state.skillKeys.map(skillKeyLabel);
  document.getElementById('bindSkillKey').textContent = 'Rebind ' + labels[inspectSlot];
  document.getElementById('skillKeyHint').textContent = 'W also moves up. E interacts first. Duplicate bindings swap.';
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
      if (pi >= maxSock) return `<span class="w-2 h-2 rounded-full border border-slate-700 bg-black/60 inline-block"></span>`;
      const gid = supps[pi];
      const gCol = gid && isSupportCompatible(sk, gid) ? SUPPORT_GEMS[gid].color : '#334155';
      return `<span class="w-2 h-2 rounded-full inline-block border" style="background:${gid?gCol:'#0f172a'};border-color:${gid?gCol:'#475569'}"></span>`;
    }).join('') : '';
    const keyCls = (isSpace || isMov) ? 'text-cyan-300' : 'text-amber-300';
    return `<div class="flex flex-col gap-1 min-w-0"><button data-action="select-inspect-skill" data-arg="${idx}" ${sk ? `data-tip="skill" data-sid="${sid}"` : ''} class="text-left rounded-xl p-2.5 border transition flex flex-col justify-between min-h-[96px] ${isSel ? 'bg-cyan-950/55 border-cyan-400 shadow-[0_0_16px_rgba(34,211,238,0.28)]' : 'bg-black/55 border-slate-700/80 hover:border-amber-400/60'}">
      <div class="flex items-center justify-between text-[10px] font-mono">
        <span class="px-1.5 py-0.5 rounded bg-black/80 ${keyCls} font-bold">${labels[idx]}</span>
        ${m ? `<span class="text-cyan-300 font-bold">Lv.${m.skLvl}</span>` : '<span class="text-slate-500">Empty</span>'}
      </div>
      <div class="my-1 flex items-center gap-1.5">
        <span class="text-lg">${sk ? sk.icon : '＋'}</span>
        <span class="text-xs font-bold truncate ${sk ? (isMov ? 'text-cyan-100' : 'text-amber-100') : 'text-slate-500'}">${sk ? sk.name : 'Assign Skill'}</span>
      </div>
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-1">${pips}</div>
        ${m ? `<span class="text-[9.5px] font-mono text-emerald-300">${Math.round(m.totalDps)} DPS</span>` : ''}
      </div>
    </button><button data-action="change-active" data-idx="${idx}" class="arpg-btn text-xs text-cyan-200 py-1">Change</button></div>`;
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
    const hasCoC = sk && isSupportCompatible(sk, 'coc') && supps.includes('coc');
    const cocSpell = (sid && state.cocTriggers && state.cocTriggers[sid]) || 'ice_nova';
    const nextOrb = maxSock < 3 ? 'jeweller_lesser' : maxSock === 3 ? 'jeweller_greater' : 'jeweller_perfect';
    const nextOrbInfo = CURRENCIES[nextOrb];
    const canAddSock = sk && maxSock < 5 && (c[nextOrb] || 0) > 0;
    const compatCount = sk ? getCompatibleSupports(sk).length : 0;
    const skillTagsHtml = sk
      ? (sk.tags || []).map(t => `<span class="skill-tag-pill ${t === 'Movement' ? 'skill-tag-pill-movement' : ''}">${t}</span>`).join('')
      : '';

    inspEl.innerHTML = `<div class="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
      <div class="md:col-span-5 space-y-2.5">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <div class="w-12 h-12 rounded-xl bg-black/80 border border-amber-400/60 flex items-center justify-center text-2xl">${sk ? sk.icon : '＋'}</div>
            <div>
              <div class="text-[10px] font-mono text-amber-300 uppercase">Hotbar Slot: ${labels[inspectSlot]}</div>
              <div class="font-arpg font-bold text-base text-amber-100">${sk ? sk.name : 'Empty Slot'}</div>
            </div>
          </div>
          ${sk && m ? `<span class="px-2 py-0.5 rounded bg-cyan-950/70 border border-cyan-400/50 text-xs font-mono text-cyan-200 font-bold">Lv.${m.skLvl}</span>` : ''}
        </div>
        ${skillTagsHtml ? `<div class="flex flex-wrap gap-1">${skillTagsHtml}</div>` : ''}
        <div>
          <button data-action="change-active" data-idx="${inspectSlot}" class="arpg-btn px-3 py-1 text-xs text-cyan-200">Change</button>
          ${sk ? '<button data-action="remove-gem" class="arpg-btn px-3 py-1 text-xs text-amber-200">Unequip</button>' : ''}
        </div>
        ${sk && m ? `
          <div class="text-xs text-slate-300 leading-snug">${sk.desc}</div>
          <div class="grid grid-cols-3 gap-1.5 text-center text-[10.5px] font-mono bg-black/55 rounded-lg p-2 border border-slate-700/70">
            <div><div class="text-slate-400 text-[9px]">EST. DPS</div><b class="text-emerald-300">${Math.round(m.totalDps)}</b></div>
            <div><div class="text-slate-400 text-[9px]">CRIT</div><b class="text-amber-300">${m.critChance}%</b></div>
            <div><div class="text-slate-400 text-[9px]">MANA / CD</div><b class="text-cyan-300">${m.manaCost} / ${m.effectiveCd.toFixed(2)}s</b></div>
          </div>
          <div class="flex gap-2">
            <button data-action="unlock-level-skill" data-id="${sid}" ${(c.uncut_gem||0)<getSkillGemCost(state.unlockedSkills[sid]||1)?'disabled':''} class="flex-1 arpg-btn rounded-lg py-1.5 text-xs font-bold text-cyan-200">⬆ Level Up (${getSkillGemCost(state.unlockedSkills[sid]||1)} 💠 Gem${getSkillGemCost(state.unlockedSkills[sid]||1)>1?'s':''})</button>
          </div>
          ${mediumPicker(sid)}` : '<div class="text-xs text-slate-400 italic py-2">Choose Change to equip a gem or visit the Gem Shop.</div>'}
      </div>

      <div class="md:col-span-7 space-y-2.5">
        <div class="flex items-center justify-between flex-wrap gap-2">
          <span class="text-xs font-bold uppercase tracking-wider text-cyan-200">Support Link Chain (${sk ? `${supps.filter(Boolean).length}/${maxSock} Linked` : '0/5'})</span>
          <div class="flex items-center gap-1.5 flex-wrap">
            ${sk ? `<button type="button" data-action="open-support-picker" data-sid="${sid}" class="arpg-btn rounded-lg px-3 py-1 text-[11px] font-bold text-emerald-300 border-emerald-500/50">✦ Manage Supports (${compatCount})</button>` : ''}
            ${sk && maxSock < 5 ? `
              <button data-action="add-skill-socket" data-id="${sid}" ${canAddSock?'':'disabled'} class="arpg-btn rounded-lg px-3 py-1 text-[11px] font-bold text-amber-200" title="Expand support sockets with Jeweller's Orb">
                + Add Socket (${maxSock}→${maxSock+1}) • 1 ${nextOrbInfo.icon}
              </button>` : (sk ? `<span class="px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-400/50 text-[10px] font-bold text-emerald-300">✦ 6-Link Maxed</span>` : '')}
          </div>
        </div>
        ${sk ? `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          ${Array.from({length: 5}, (_, si) => {
            if (si >= maxSock) {
              return `<div class="rounded-lg border border-dashed border-slate-800 bg-black/35 p-2 flex items-center justify-between text-[11px] text-slate-500">
                <span>🔒 Locked Socket #${si+1}</span>
                <span class="text-[9.5px]">${si < 3 ? '⚪ Lesser' : si === 3 ? '🔵 Greater' : '💎 Perfect'}</span>
              </div>`;
            }
            const gid = supps[si] || '';
            const gem = gid ? SUPPORT_GEMS[gid] : null;
            const inactive = gem && !isSupportCompatible(sk, gid);
            return `<div>${inactive ? '<div class="text-yellow-300 text-[10px]">Incompatible with current skill</div>' : ''}
            <div ${gem ? `data-tip="support" data-gid="${gid}" data-sid="${sid}" data-slot-idx="${si}"` : ''} class="${inactive ? 'gem-inactive' : ''} rounded-lg border p-2 flex flex-col gap-1.5 bg-[#101626]" style="border-color:${gem ? gem.color + '88' : 'rgba(56,189,248,0.28)'}">
              <div class="flex items-center justify-between gap-2 text-[10.5px]">
                <span class="font-bold truncate" style="color:${gem ? gem.color : '#94a3b8'}">${gem ? `● ${gem.short}: ${gem.name}` : `○ Support Socket #${si+1}`}</span>
                <button type="button" data-action="open-support-picker" data-sid="${sid}" data-slot="${si}" class="px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 transition ${gem ? 'bg-slate-900/90 border-cyan-500/45 text-cyan-200 hover:border-cyan-300' : 'bg-emerald-950/60 border-emerald-500/50 text-emerald-200 hover:border-emerald-300'}">${gem ? 'Change' : '+ Add'}</button>
              </div>
              <div class="text-[10px] text-slate-400 truncate">${gem ? gem.desc : 'Click + Add to choose from compatible supports'}</div>
              ${gem ? `<button data-action="remove-gem" data-id="${sid}" data-idx="${si}" class="text-xs text-amber-200">Remove</button>` : ''}
            </div></div>`;
          }).join('')}
        </div>` : ''}
        ${hasCoC ? (() => {
          const cocSpellObj = COC_SPELLS.find(sp => sp.id === cocSpell) || COC_SPELLS[0];
          return `<div class="p-2.5 rounded-xl bg-rose-950/45 border border-rose-500/60 flex items-center justify-between flex-wrap gap-2">
            <div class="text-xs font-bold text-rose-200">⚡ Cast on Crit Trigger Spell:</div>
            <button type="button" role="combobox" aria-haspopup="listbox" aria-expanded="false" data-action="toggle-gem-menu" data-kind="coc" data-target-sid="${sid}" data-tip="skill" data-sid="${cocSpellObj.id}" class="bg-black border border-rose-400/60 hover:border-rose-300 rounded-lg px-2.5 py-1 text-xs text-amber-200 flex items-center justify-between gap-2 min-w-[175px]">
              <span class="truncate">${cocSpellObj.icon} ${cocSpellObj.name}</span>
              <span class="text-[10px] text-rose-300/80 shrink-0">▾</span>
            </button>
          </div>`;
        })() : ''}
      </div>
    </div>`;
  }

  if (activeTab === 'auras') renderAuraLoadout();
  if (activeTab === 'shop') renderGems();
}

export function getSkillGemCost(curLvl = 0) {
  const lvl = Math.max(0, Math.floor(curLvl || 0));
  if (lvl < 20) return 1;
  if (lvl < 50) return 10;
  return 100;
}

export function unlockOrLevelSkill(sid) {
  const curLvl = state.unlockedSkills[sid] || 0;
  const cost = getSkillGemCost(curLvl);
  if ((state.currencies.uncut_gem || 0) < cost) return false;
  const nextCurrencies = { ...state.currencies, uncut_gem: (state.currencies.uncut_gem || 0) - cost };
  const gem = state.equippedGems[sid]?.active;
  if (!gem) return false;
  state.currencies = nextCurrencies;
  state.unlockedSkills[sid] = ++gem.level;
  audio.playItemUse(3);
  updateHUD(); renderSkillsModal(); saveGame();
  return true;
}

export function addSkillSocket(sid) {
  const gem = state.equippedGems[sid]?.active;
  if (!gem) return;
  const cur = getSkillSockets(sid);
  if (cur >= 5) return;
  const orb = cur < 3 ? 'jeweller_lesser' : cur === 3 ? 'jeweller_greater' : 'jeweller_perfect';
  if ((state.currencies[orb] || 0) <= 0) return;
  gem.sockets = cur + 1;
  setState({
    ...state,
    currencies: { ...state.currencies, [orb]: (state.currencies[orb] || 0) - 1 },
    skillSockets: { ...state.skillSockets, [sid]: cur + 1 }
  });
  audio.playItemUse(CURRENCIES[orb].tier);
  updateHUD(); renderSkillsModal(); saveGame();
}

let auraSlot = 0;

function renderAuraLoadout() {
  const st = getPlayerStats();
  const root = document.getElementById('auraGrid');
  const scroll = root.querySelector('.aura-library')?.scrollTop || 0;
  const selected = state.auraSlots[auraSlot];
  const links = state.auraSupports[selected] || [];
  const costOf = (id: string) => auraCost(state, id, st.resEff, id === st.grantedAuraId);
  const price = (id: string) => {
    const { mana, life } = costOf(id);
    return id === st.grantedAuraId ? 'Free' : mana + '% MP' + (life ? ' + ' + life + '% life' : '');
  };
  const button = (action: string, id: string, text: string, disabled = false) =>
    `<button data-action="${action}" data-id="${id}" class="arpg-btn rounded px-2 py-1 text-cyan-200" ${disabled ? 'disabled' : ''}>${text}</button>`;
  const slots = state.auraSlots.map((id, i) => {
    const au = AURAS[id];
    const active = st.activeAuras.has(id);
    const status = active ? 'Active' : state.activeAuras.includes(id) ? 'Paused' : 'Off';
    return `<button class="aura-slot rounded-lg p-2" aria-pressed="${i === auraSlot}" data-action="inspect-aura" data-idx="${i}">
      <small class="block text-slate-400">SLOT ${i + 1}</small>
      <b style="color:${au?.color || 'var(--cyan)'}">${au ? au.icon + ' ' + au.name : '+ Choose aura'}</b>
      <span class="block ${active ? 'text-emerald-300' : 'text-slate-400'}">${au ? status + ' / ' + price(id) : 'Empty'}</span>
    </button>`;
  }).join('');
  let inspector = 'Choose an aura from the library for slot ' + (auraSlot + 1) + '.';
  if (selected) {
    const au = AURAS[selected];
    const cost = costOf(selected);
    const enabled = state.activeAuras.includes(selected);
    const granted = st.grantedAuraId === selected;
    const blocked = st.activeAuras.size >= AURA_LIMIT ? 'Active limit reached' :
      st.reservedMpPct + cost.mana > 90 ? 'Insufficient mana' :
      cost.life && st.reservedLifePct + cost.life > 90 ? 'Insufficient life' : '';
    inspector = `<div class="flex flex-wrap gap-2 items-center">
      <b class="text-sm" style="color:${au.color}">${au.icon} ${au.name} Lv.${st.effectiveAuraLevels[selected] || state.unlockedAuras[selected]}</b>
      <span class="flex-1 text-slate-300">${au.desc}</span>
      ${granted ? 'Granted by Lone Walker' : button('toggle-aura', selected, enabled ? 'Deactivate' : blocked || 'Activate / ' + price(selected), !enabled && !!blocked)}
      ${button('equip-aura', '', 'Clear')}
    </div>
    <div class="grid sm:grid-cols-3 gap-2 mt-2">${Array.from({ length: AURA_SOCKET_LIMIT }, (_, i) =>
      links[i] ? button('link-aura', links[i], AURA_SUPPORTS[links[i]].name + ' &#215;') :
        `<span class="text-center rounded border border-dashed border-slate-600 py-1 text-slate-400">Support ${i + 1}</span>`).join('')}</div>`;
  }
  const supports = Object.entries(AURA_SUPPORTS).map(([id, gem]) => {
    const level = state.auraSupportLevels[id];
    const linked = links.includes(id);
    return `<div class="aura-row">
      <div><b class="text-purple-200">${gem.name} Lv.${level}</b>
        <p>${gem.bonus(level)}% &middot; ${gem.description}</p></div>
      <div class="flex gap-1">
        ${button('link-aura', id, linked ? 'Unlink' : 'Link', !selected || (!linked && links.length >= AURA_SOCKET_LIMIT))}
        ${button('level-aura-support', id, level >= AURA_SUPPORT_MAX_LEVEL ? 'Max' : '+1 (1 gem)', level >= AURA_SUPPORT_MAX_LEVEL || !state.currencies.uncut_gem)}
      </div></div>`;
  }).join('');
  const library = Object.values(AURAS).map(au => {
    const level = state.unlockedAuras[au.id] || 0;
    const cost = getSkillGemCost(level);
    const slot = state.auraSlots.indexOf(au.id);
    return `<div class="aura-row">
      <div><b style="color:${au.color}">${au.icon} ${au.name} ${level ? 'Lv.' + level : ''}</b> &middot; ${price(au.id)}
        <p>${au.desc}</p></div>
      <div class="flex gap-1">
        ${level ? button('equip-aura', au.id, slot < 0 ? 'Equip' : 'Slot ' + (slot + 1), slot === auraSlot) : ''}
        ${button('unlock-level-aura', au.id, (level ? '+1' : 'Unlock') + ' (' + cost + ' gem' + (cost === 1 ? '' : 's') + ')', state.currencies.uncut_gem < cost)}
      </div></div>`;
  }).join('');
  root.innerHTML = `<div class="flex flex-wrap justify-between gap-2 text-amber-200">
    <b>${st.activeAuras.size} / ${AURA_LIMIT} active ${st.grantedAuraId ? 'including ' + AURAS[st.grantedAuraId].name + ' (Lone Walker)' : ''}</b>
    <span>Mana reserved ${st.reservedMpPct}% / 90% &middot; ${st.effectiveMaxMp} free</span>
    <span>${st.reservedLifePct === 100 ? 'Life reservation unavailable' : 'Life reserved ' + st.reservedLifePct + '% / 90%'} &middot; ${st.maxHp} free</span>
  </div>
  <div class="h-1 rounded bg-slate-800"><div class="h-full bg-cyan-400" style="width:${st.reservedMpPct / 0.9}%"></div></div>
  <div class="grid grid-cols-2 sm:grid-cols-5 gap-2">${slots}</div>
  <div class="bg-black/40 rounded-lg border border-cyan-400/40 p-3">${inspector}</div>
  <div class="grid lg:grid-cols-2 gap-3">
    <section><h3 class="font-arpg text-amber-200 mb-2">Aura library</h3><div class="aura-library">${library}</div></section>
    <section><h3 class="font-arpg text-amber-200 mb-2">Aura support library</h3>${supports}
      <p class="text-slate-400 mt-2">Support levels apply to every linked aura. Spend Uncut Skill Gems to level them. Auras that exceed a reservation limit pause until they fit.</p>
    </section>
  </div>`;
  root.querySelector('.aura-library').scrollTop = scroll;
}

export function inspectAura(idx: number) {
  if (Number.isInteger(idx) && idx >= 0 && idx < AURA_LIMIT) auraSlot = idx;
  renderAuraLoadout();
}

export function editAura(action: string, id: string) {
  const selected = state.auraSlots[auraSlot];
  const gem = Object.hasOwn(AURA_SUPPORTS, id);
  const aura = Object.hasOwn(AURAS, id);
  if (action === 'equip-aura') {
    if (id && (!aura || !state.unlockedAuras[id])) return;
    if (id && state.auraSlots.includes(id)) return inspectAura(state.auraSlots.indexOf(id));
    state.activeAuras = state.activeAuras.filter(a => a !== selected);
    state.auraSlots[auraSlot] = id || null;
  } else if (action === 'toggle-aura') {
    if (!aura || !state.unlockedAuras[id] || id !== selected || getPlayerStats().grantedAuraId === id) return;
    const enabled = state.activeAuras.includes(id);
    if (enabled) state.activeAuras = state.activeAuras.filter(a => a !== id);
    else {
      state.activeAuras.push(id);
      if (!getPlayerStats().activeAuras.has(id)) { state.activeAuras.pop(); return; }
    }
    audio.playAuraToggle(!enabled);
  } else if (action === 'link-aura') {
    if (!selected || !gem) return;
    const links = state.auraSupports[selected] ||= [];
    if (links.includes(id)) links.splice(links.indexOf(id), 1);
    else if (links.length < AURA_SOCKET_LIMIT) links.push(id);
  } else if (action === 'level-aura-support') {
    if (!gem || state.auraSupportLevels[id] >= AURA_SUPPORT_MAX_LEVEL || !state.currencies.uncut_gem) return;
    state.currencies.uncut_gem--;
    state.auraSupportLevels[id]++;
  } else if (action === 'unlock-level-aura' && aura) {
    const level = state.unlockedAuras[id] || 0;
    const cost = getSkillGemCost(level);
    if (state.currencies.uncut_gem < cost) return;
    state.currencies.uncut_gem -= cost;
    state.unlockedAuras[id] = level + 1;
  } else return;
  syncPlayerVitals();
  updateHUD();
  renderSkillsModal();
  saveGame();
}

export function changeSkillKey(code?: string) {
  const keys = state.skillKeys;
  const slot = runtime.inspectSkillSlot || 0;
  if (!code) state.skillKeys = [...DEFAULT_SKILL_KEYS];
  else {
    if (!validSkillKey(code)) {
      document.getElementById('skillKeyHint').textContent = 'Reserved key. Try Q, W, E, R, H, J, Y, Z, 3-9, Space or punctuation.';
      return;
    }
    const other = keys.indexOf(code);
    if (other >= 0) {
      if (keys[slot] === 'RMB') {
        document.getElementById('skillKeyHint').textContent = 'Choose an unused key to replace RMB.';
        return;
      }
      keys[other] = keys[slot];
    }
    keys[slot] = code;
  }
  document.getElementById('bindSkillKey').blur();
  runtime.keys = {};
  updateHUD();
  renderSkillsModal();
  saveGame();
}

export function setCoCSpell(sid, spellId) {
  setState({
    ...state,
    cocTriggers: { ...(state.cocTriggers || {}), [sid]: spellId }
  });
  renderSkillsModal();
  saveGame();
}
