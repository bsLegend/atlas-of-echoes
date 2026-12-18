import type { ActivationMediumInstance } from '../../types';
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
let supportPickerNoticeText = '';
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
  supportPickerNoticeText = '';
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

function getCleanedEquippedSupports(sid: string): string[] {
  const sk = SKILLS[sid];
  if (!sk) return [];
  const maxSock = getSkillSockets(sid);
  const raw = state.skillSupports?.[sid] || [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const gid of raw) {
    if (!gid || !SUPPORT_GEMS[gid] || seen.has(gid) || !isSupportCompatible(sk, gid)) continue;
    seen.add(gid);
    out.push(gid);
    if (out.length >= maxSock) break;
  }
  return out;
}

function renderSupportPickerHeader(): void {
  const headerEl = document.getElementById('supportPickerHeader');
  const noticeEl = document.getElementById('supportPickerNotice');
  if (!headerEl || !supportPickerSkillId) return;
  const sk = SKILLS[supportPickerSkillId];
  if (!sk) return;
  const maxSock = getSkillSockets(supportPickerSkillId);
  const equipped = getCleanedEquippedSupports(supportPickerSkillId);
  const tagHtml = (sk.tags || []).map(t => `<span class="skill-tag-pill ${t === 'Movement' ? 'skill-tag-pill-movement' : ''}">${t}</span>`).join('');
  headerEl.innerHTML = `
    <div class="min-w-0">
      <div class="flex items-center gap-2 flex-wrap">
        <span class="text-xl">${sk.icon}</span>
        <span class="font-arpg font-bold text-base text-amber-100">${sk.name} — Select Supports</span>
        <span class="px-2 py-0.5 rounded bg-emerald-950/70 border border-emerald-400/55 text-[11px] font-mono font-bold text-emerald-300">${equipped.length}/${maxSock} Links Used</span>
      </div>
      <div class="flex flex-wrap gap-1 mt-1.5">${tagHtml}</div>
    </div>
    <button type="button" data-action="close-support-picker" class="arpg-btn rounded px-3 py-1 text-xs font-bold shrink-0">✕ Done</button>
  `;
  if (noticeEl) {
    if (supportPickerNoticeText) {
      noticeEl.textContent = supportPickerNoticeText;
      noticeEl.classList.remove('hidden');
    } else {
      noticeEl.textContent = '';
      noticeEl.classList.add('hidden');
    }
  }
}

function renderSupportPickerList(): void {
  const listEl = document.getElementById('supportPickerList');
  if (!listEl || !supportPickerSkillId) return;
  const sid = supportPickerSkillId;
  const sk = SKILLS[sid];
  if (!sk) return;
  const maxSock = getSkillSockets(sid);
  const equipped = getCleanedEquippedSupports(sid);
  const equippedSet = new Set(equipped);
  const linksFull = equipped.length >= maxSock;
  const ownedCoC = state.currencies?.coc_gem || 0;
  const spareCoC = Math.max(0, ownedCoC - getUsedCoCCount(sid, -1));
  const query = supportPickerSearch.trim().toLowerCase();

  const curMetrics = computeSkillMetrics(sid, equipped);
  const curDps = curMetrics?.totalDps || 0;

  const entries = getCompatibleSupports(sk)
    .filter(g => {
      if (!query) return true;
      const hay = [
        g.name,
        g.short || '',
        g.desc,
        ...(g.tags || [])
      ].join(' ').toLowerCase();
      return hay.includes(query);
    })
    .map(gem => {
      const isEquipped = equippedSet.has(gem.id);
      let dpsDelta = 0;
      if (isEquipped) {
        const withoutDps = computeSkillMetrics(sid, equipped.filter(x => x !== gem.id))?.totalDps || 0;
        dpsDelta = curDps - withoutDps;
      } else {
        const withDps = computeSkillMetrics(sid, [...equipped, gem.id])?.totalDps || 0;
        dpsDelta = withDps - curDps;
      }
      return { gem, isEquipped, dpsDelta };
    });

  entries.sort((a, b) => {
    const aEq = a.isEquipped ? 0 : 1;
    const bEq = b.isEquipped ? 0 : 1;
    if (aEq !== bEq) return aEq - bEq;
    switch (supportPickerSort) {
      case 'dps_asc':
        return (a.dpsDelta - b.dpsDelta) || a.gem.name.localeCompare(b.gem.name);
      case 'name_asc':
        return a.gem.name.localeCompare(b.gem.name);
      case 'name_desc':
        return b.gem.name.localeCompare(a.gem.name);
      case 'dps_desc':
      default:
        return (b.dpsDelta - a.dpsDelta) || a.gem.name.localeCompare(b.gem.name);
    }
  });

  if (!entries.length) {
    listEl.innerHTML = `<div class="col-span-full py-8 text-center text-xs text-slate-400 italic">No compatible support gems match "${supportPickerSearch.replace(/</g, '&lt;')}".</div>`;
    return;
  }

  listEl.innerHTML = entries.map(({ gem: g, isEquipped, dpsDelta }) => {
    const isCoC = g.id === 'coc';
    const cocMissing = isCoC && !isEquipped && spareCoC <= 0;
    const blockedByFull = !isEquipped && linksFull;
    const disabled = cocMissing || blockedByFull;
    const statusBadge = isEquipped
      ? `<span class="px-1.5 py-0.5 rounded bg-emerald-500/25 border border-emerald-400/70 text-[10px] font-bold text-emerald-200 shrink-0">✓ Equipped</span>`
      : cocMissing
        ? `<span class="px-1.5 py-0.5 rounded bg-rose-950/60 border border-rose-500/45 text-[10px] font-bold text-rose-300 shrink-0">🔒 T0 Drop</span>`
        : blockedByFull
          ? `<span class="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] font-semibold text-slate-400 shrink-0">Links Full</span>`
          : `<span class="px-1.5 py-0.5 rounded bg-cyan-950/60 border border-cyan-500/40 text-[10px] font-semibold text-cyan-200 shrink-0">+ Equip</span>`;

    const roundedDelta = Math.round(dpsDelta);
    const deltaSign = roundedDelta > 0 ? '+' : '';
    const deltaCls = roundedDelta > 0 ? 'text-emerald-300' : roundedDelta < 0 ? 'text-rose-300' : 'text-slate-400';
    const deltaBadge = `<span class="font-mono text-[10px] font-bold shrink-0 ${deltaCls}">${deltaSign}${roundedDelta} DPS</span>`;

    const tagsHtml = (g.tags || []).map(t => `<span class="skill-tag-pill ${t === 'Movement' ? 'skill-tag-pill-movement' : ''}">${t}</span>`).join('');
    const cardCls = isEquipped
      ? 'support-picker-item-equipped text-emerald-50'
      : disabled
        ? 'bg-black/45 border-slate-800 text-slate-400 opacity-60'
        : 'bg-[#0c1220] border-slate-700/80 hover:border-cyan-400/75 text-slate-100';

    return `<button type="button" data-action="toggle-support-picker-gem" data-sid="${sid}" data-gid="${g.id}" data-tip="support" aria-pressed="${isEquipped}" ${disabled ? 'aria-disabled="true"' : ''} class="text-left rounded-xl border p-2.5 transition flex flex-col justify-between gap-1.5 ${cardCls}">
      <div class="flex items-start justify-between gap-2">
        <div class="flex items-center gap-1.5 min-w-0">
          <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background:${g.color}"></span>
          <span class="font-bold text-xs truncate" style="color:${isEquipped ? '#a7f3d0' : g.color}">${g.short || g.id}: ${g.name}</span>
        </div>
        ${statusBadge}
      </div>
      <div class="text-[10.5px] leading-snug ${isEquipped ? 'text-emerald-100/90' : 'text-slate-300'}">${g.desc}</div>
      <div class="flex items-center justify-between gap-2 pt-0.5">
        <div class="flex flex-wrap gap-1 min-w-0">${tagsHtml}</div>
        ${deltaBadge}
      </div>
    </button>`;
  }).join('');
}

function updateSupportPickerSortBtn(): void {
  const btn = document.getElementById('supportPickerSortBtn');
  if (btn) btn.textContent = `⇅ Sort: ${SUPPORT_SORT_LABELS[supportPickerSort]}`;
}

export function cycleSupportPickerSort(): void {
  const idx = SUPPORT_SORT_ORDER.indexOf(supportPickerSort);
  supportPickerSort = SUPPORT_SORT_ORDER[(idx + 1) % SUPPORT_SORT_ORDER.length];
  updateSupportPickerSortBtn();
  renderSupportPickerList();
}

export function openSupportPicker(sid: string): void {
  if (!sid || !SKILLS[sid]) return;
  closeGemSelectMenu(false);
  supportPickerSkillId = sid;
  supportPickerSearch = '';
  supportPickerNoticeText = '';
  const overlay = document.getElementById('supportPickerOverlay');
  const searchEl = document.getElementById('supportPickerSearch') as HTMLInputElement | null;
  if (!overlay) return;
  if (searchEl) searchEl.value = '';
  updateSupportPickerSortBtn();
  renderSupportPickerHeader();
  renderSupportPickerList();
  overlay.classList.remove('hidden');
  searchEl?.focus();
}

export function setSupportPickerSearch(query: string): void {
  supportPickerSearch = query || '';
  renderSupportPickerList();
}

export function toggleSupportInPicker(sid: string, gid: string): void {
  const sk = SKILLS[sid];
  const gem = SUPPORT_GEMS[gid];
  if (!sk || !gem || !isSupportCompatible(sk, gid)) return;

  const maxSock = getSkillSockets(sid);
  const equipped = getCleanedEquippedSupports(sid);
  const isEquipped = equipped.includes(gid);

  let next: string[];
  if (isEquipped) {
    next = equipped.filter(x => x !== gid);
    supportPickerNoticeText = '';
  } else {
    if (gid === 'coc' && getUsedCoCCount(sid, -1) >= (state.currencies?.coc_gem || 0)) {
      supportPickerNoticeText = 'Cast on Crit requires an unallocated T0 CoC gem drop.';
      renderSupportPickerHeader();
      renderSupportPickerList();
      return;
    }
    if (equipped.length >= maxSock) {
      supportPickerNoticeText = `All ${maxSock}/${maxSock} unlocked link slots are full. Click a green support to unequip it or add a socket.`;
      renderSupportPickerHeader();
      renderSupportPickerList();
      return;
    }
    next = [...equipped, gid];
    supportPickerNoticeText = '';
  }

  const nextSkillSupports = { ...(state.skillSupports || {}), [sid]: next };
  const nextCocTriggers = (gid === 'coc' && !state.cocTriggers?.[sid])
    ? { ...(state.cocTriggers || {}), [sid]: 'ice_nova' }
    : state.cocTriggers;

  setState({
    ...state,
    skillSupports: nextSkillSupports,
    cocTriggers: nextCocTriggers
  });

  audio.playItemUse(isEquipped ? 1 : 2);
  saveGame();
  updateHUD();
  renderSkillsModal(true);
  renderSupportPickerHeader();
  renderSupportPickerList();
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
  if (kind === 'hotbar') key = `hotbar:${opts.slot ?? 0}`;
  else if (kind === 'coc') key = `coc:${opts.sid || ''}`;
  else return;

  if (openGemMenuKey === key) {
    closeGemSelectMenu();
    return;
  }
  closeGemSelectMenu(false);

  const menu = document.getElementById('gemSelectMenu');
  if (!menu) return;

  let html = '';
  if (kind === 'hotbar') {
    const slot = Math.max(0, Math.min(5, Number(opts.slot) || 0));
    const curSid = state.hotbar?.[slot] || '';
    const unlockedList = Object.keys(state.unlockedSkills || {}).filter(u => !!SKILLS[u]);
    html = `<button type="button" role="option" aria-selected="${!curSid}" data-action="pick-gem-option" data-kind="hotbar" data-slot="${slot}" data-val="" class="w-full px-2.5 py-1.5 rounded text-xs text-left flex items-center justify-between gap-2 transition ${!curSid ? 'bg-amber-950/55 text-amber-200 font-bold' : 'text-slate-300 hover:bg-slate-800/80'}"><span>-- Empty Slot --</span></button>` +
      unlockedList.map(u => {
        const sk = SKILLS[u];
        const sel = curSid === u;
        const lvl = state.unlockedSkills[u] || 1;
        const isMov = !!sk.tags?.includes('Movement');
        return `<button type="button" role="option" aria-selected="${sel}" data-action="pick-gem-option" data-kind="hotbar" data-slot="${slot}" data-val="${u}" data-tip="skill" data-sid="${u}" class="w-full px-2.5 py-1.5 rounded text-xs text-left flex items-center justify-between gap-2 transition ${sel ? 'bg-amber-950/55 text-amber-200 font-bold' : 'text-amber-100 hover:bg-slate-800/80'}"><span class="truncate">${sk.icon} ${sk.name}${isMov ? ' <span class="text-[9.5px] text-cyan-300">[Move]</span>' : ''}</span><span class="text-[10px] font-mono text-cyan-300 shrink-0">Lv.${lvl}</span></button>`;
      }).join('');
  } else {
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
  if (kind === 'hotbar') bindHotbar(Number(opts.slot) || 0, val);
  else if (kind === 'coc' && opts.sid) setCoCSpell(opts.sid, val);
}

export function selectMedium(sid: string, index: number) {
  const uid = index === -1 ? null : state.ownedActivationMediums[index]?.uid;
  const selected = index === -1
    ? state.ownedActivationMediums.findIndex(g => g.uid === state.activationMediumUid[sid])
    : index;
  if (uid === undefined || !socketMedium(sid, uid)) return;
  saveGame();
  renderSkillsModal();
  document.querySelectorAll<HTMLButtonElement>('.medium-list button')[selected]?.focus();
  updateHUD();
}

function mediumStats(g: ActivationMediumInstance) {
  if (g.mediumId === 'rhythm') return `Every ${g.triggerInterval}s within 480px · +${g.moveDmgPerStep}% more damage per 40px moved, up to +${g.moveDmgCap}% · 80% less manual damage`;
  if (g.mediumId === 'wind_rhythm') return `Every ${g.baseCooldown}s within 600px · ${Math.round(g.castSpeedToCdr * 100)}% of cast speed bonuses apply to cooldown recovery · 80% less manual damage`;
  return `After 0.1s stationary within 600px · +${g.stillAtkSpeed}% attack speed · Resolute Stance grants ${g.stillMoreDmg}% more attack damage and ${g.stillDmgReduction}% less physical and elemental damage taken`;
}

function mediumPicker(sid: string) {
  const rows = state.ownedActivationMediums.map((gem, i) => {
    const owner = Object.keys(state.activationMediumUid).find(id => state.activationMediumUid[id] === gem.uid);
    const equipped = owner === sid;
    const compatible = acceptsMedium(SKILLS[sid], gem.mediumId);
    const action = equipped ? 'Remove' : owner ? 'Linked to ' + SKILLS[owner].name : compatible ? 'Socket' : 'Incompatible';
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

export function getUsedCoCCount(excludeSid = null, excludeSlot = -1) {
  let used = 0;
  Object.entries(state.skillSupports || {}).forEach(([sid, arr]) => {
    if (!Array.isArray(arr)) return;
    const maxSock = getSkillSockets(sid);
    arr.slice(0, maxSock).forEach((gid, si) => {
      if (gid === 'coc' && !(sid === excludeSid && si === excludeSlot)) used++;
    });
  });
  return used;
}

export function setSkillsTab(tab) {
  runtime.activeSkillsTab = (tab === 'library' || tab === 'auras') ? tab : 'loadout';
  ['loadout', 'library', 'auras'].forEach(t => {
    const view = document.getElementById('skillsTab-' + t);
    const btn = document.getElementById('skillsTabBtn-' + t);
    if (view) view.classList.toggle('hidden', runtime.activeSkillsTab !== t);
    if (btn) btn.classList.toggle('tl-tab-active', runtime.activeSkillsTab === t);
  });
  renderSkillsModal();
}

export function selectInspectSkill(slot: number) {
  runtime.inspectSkillSlot = Math.max(0, Math.min(5, Number(slot) || 0));
  renderSkillsModal();
}

export function setSkillLibFilter(f) {
  runtime.skillLibFilter = (f === 'class' || f === 'unlocked') ? f : 'all';
  ['all', 'class', 'unlocked'].forEach(k => {
    const btn = document.getElementById('skillLibFilter-' + k);
    if (btn) btn.classList.toggle('tl-tab-active', runtime.skillLibFilter === k);
  });
  renderSkillsModal();
}

export function equipSkillToSelectedSlot(sid) {
  if (!state.unlockedSkills?.[sid]) return;
  const idx = (typeof runtime.inspectSkillSlot === 'number') ? Math.max(0, Math.min(5, runtime.inspectSkillSlot)) : 0;
  const nextHotbar = [...(state.hotbar || [null, null, null, null, null, null])];
  while (nextHotbar.length < 6) nextHotbar.push(null);
  nextHotbar[idx] = sid;
  setState({ ...state, hotbar: nextHotbar });
  runtime.activeSkillsTab = 'loadout';
  updateHUD();
  setSkillsTab('loadout');
  saveGame();
}

export function renderSkillsModal(keepSupportPicker = false) {
  closeGemSelectMenu();
  if (!keepSupportPicker) closeSupportPicker(false);

  const c = state.currencies;
  const activeTab = runtime.activeSkillsTab || 'loadout';
  ['loadout', 'library', 'auras'].forEach(t => {
    const view = document.getElementById('skillsTab-' + t);
    const btn = document.getElementById('skillsTabBtn-' + t);
    if (view) view.classList.toggle('hidden', activeTab !== t);
    if (btn) btn.classList.toggle('tl-tab-active', activeTab === t);
  });

  const totalSkillsCount = Object.keys(SKILLS).length;
  const libTabBtn = document.getElementById('skillsTabBtn-library');
  if (libTabBtn) libTabBtn.textContent = `📚 Skill Library (${totalSkillsCount})`;
  const libAllBtn = document.getElementById('skillLibFilter-all');
  if (libAllBtn) libAllBtn.textContent = `All ${totalSkillsCount} Skills`;

  document.getElementById('modalSkillPts').textContent = String(c.uncut_gem || 0);
  const jewelEl = document.getElementById('modalJewelInfo');
  if (jewelEl) jewelEl.textContent = `⚪${c.jeweller_lesser||0} / 🔵${c.jeweller_greater||0} / 💎${c.jeweller_perfect||0}`;
  const cocEl = document.getElementById('modalCoCCount');
  if (cocEl) cocEl.textContent = `${getUsedCoCCount()}/${c.coc_gem||0}`;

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
    const supps = sk ? getCleanedEquippedSupports(sid) : [];
    const m = sk ? computeSkillMetrics(sid) : null;
    const isMov = !!sk?.tags?.includes('Movement');
    const pips = sk ? Array.from({length: 5}, (_, pi) => {
      if (pi >= maxSock) return `<span class="w-2 h-2 rounded-full border border-slate-700 bg-black/60 inline-block"></span>`;
      const gid = supps[pi];
      const gCol = gid && SUPPORT_GEMS[gid] ? SUPPORT_GEMS[gid].color : '#334155';
      return `<span class="w-2 h-2 rounded-full inline-block border" style="background:${gid?gCol:'#0f172a'};border-color:${gid?gCol:'#475569'}"></span>`;
    }).join('') : '';
    const keyCls = (isSpace || isMov) ? 'text-cyan-300' : 'text-amber-300';
    return `<button data-action="select-inspect-skill" data-arg="${idx}" ${sk ? `data-tip="skill" data-sid="${sid}"` : ''} class="text-left rounded-xl p-2.5 border transition flex flex-col justify-between min-h-[96px] ${isSel ? 'bg-cyan-950/55 border-cyan-400 shadow-[0_0_16px_rgba(34,211,238,0.28)]' : 'bg-black/55 border-slate-700/80 hover:border-amber-400/60'}">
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
    </button>`;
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
    const supps = sk ? getCleanedEquippedSupports(sid) : [];
    const hasCoC = sk && supps.includes('coc');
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
          <label class="text-[10px] uppercase tracking-wider text-slate-400 block mb-1">Equip / Swap Skill in ${labels[inspectSlot]}:</label>
          <button type="button" role="combobox" aria-haspopup="listbox" aria-expanded="false" data-action="toggle-gem-menu" data-kind="hotbar" data-slot="${inspectSlot}" ${sk ? `data-tip="skill" data-sid="${sid}"` : ''} class="w-full bg-black border border-amber-500/40 hover:border-amber-400/80 rounded-lg px-2.5 py-1.5 text-xs text-amber-100 flex items-center justify-between gap-2 text-left">
            <span class="truncate">${sk ? `${sk.icon} ${sk.name} (Lv.${state.unlockedSkills[sid]||1})` : '-- Empty Slot --'}</span>
            <span class="text-[10px] text-amber-300/80 shrink-0">▾</span>
          </button>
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
          ${mediumPicker(sid)}` : '<div class="text-xs text-slate-400 italic py-2">Choose any unlocked skill from the dropdown above, or unlock new ones in the Skill Library tab.</div>'}
      </div>

      <div class="md:col-span-7 space-y-2.5">
        <div class="flex items-center justify-between flex-wrap gap-2">
          <span class="text-xs font-bold uppercase tracking-wider text-cyan-200">Support Link Chain (${sk ? `${supps.length}/${maxSock} Linked` : '0/5'})</span>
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
            return `<div ${gem ? `data-tip="support" data-gid="${gid}" data-sid="${sid}" data-slot-idx="${si}"` : ''} class="rounded-lg border p-2 flex flex-col gap-1.5 bg-[#101626]" style="border-color:${gem ? gem.color + '88' : 'rgba(56,189,248,0.28)'}">
              <div class="flex items-center justify-between gap-2 text-[10.5px]">
                <span class="font-bold truncate" style="color:${gem ? gem.color : '#94a3b8'}">${gem ? `● ${gem.short}: ${gem.name}` : `○ Support Socket #${si+1}`}</span>
                <button type="button" data-action="open-support-picker" data-sid="${sid}" class="px-2 py-0.5 rounded border text-[10px] font-bold shrink-0 transition ${gem ? 'bg-slate-900/90 border-cyan-500/45 text-cyan-200 hover:border-cyan-300' : 'bg-emerald-950/60 border-emerald-500/50 text-emerald-200 hover:border-emerald-300'}">${gem ? 'Change' : '+ Add'}</button>
              </div>
              <div class="text-[10px] text-slate-400 truncate">${gem ? gem.desc : 'Click + Add to choose from compatible supports'}</div>
            </div>`;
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

  // 4) Filterable Skill Library Tab
  const filter = runtime.skillLibFilter || 'all';
  ['all', 'class', 'unlocked'].forEach(k => {
    const fBtn = document.getElementById('skillLibFilter-' + k);
    if (fBtn) fBtn.classList.toggle('tl-tab-active', filter === k);
  });
  const libSkills = Object.values(SKILLS).filter(sk => {
    if (filter === 'class') return sk.cls === state.classId;
    if (filter === 'unlocked') return !!state.unlockedSkills[sk.id];
    return true;
  });
  const targetSlotName = labels[inspectSlot] || 'RMB';
  document.getElementById('skillLibraryGrid').innerHTML = libSkills.map(sk => {
    const lvl = state.unlockedSkills[sk.id] || 0;
    const rec = sk.cls === state.classId;
    const equippedIdx = state.hotbar.indexOf(sk.id);
    const tagPills = (sk.tags || []).map(t => `<span class="skill-tag-pill ${t === 'Movement' ? 'skill-tag-pill-movement' : ''}">${t}</span>`).join('');
    return `<div data-tip="skill" data-sid="${sk.id}" class="bg-black/55 border rounded-xl p-2.5 flex flex-col justify-between ${lvl?'border-cyan-500/50':'border-slate-800'} hover:border-amber-400/70 transition">
      <div>
        <div class="flex justify-between items-center gap-1">
          <span class="font-bold text-xs text-amber-200">${sk.icon} ${sk.name} ${rec?'<span class="text-amber-400">★</span>':''}</span>
          ${lvl ? `<span class="text-[10px] text-cyan-300 font-mono font-bold">Lv.${lvl}</span>` : '<span class="text-[9.5px] text-slate-500">Locked</span>'}
        </div>
        <div class="flex flex-wrap gap-1 mt-1">${tagPills}</div>
        <p class="text-[10.5px] text-slate-400 my-1.5 leading-snug">${sk.desc}</p>
      </div>
      <div class="flex gap-1.5 mt-1">
        <button data-action="unlock-level-skill" data-id="${sk.id}" ${(c.uncut_gem||0)<getSkillGemCost(lvl)?'disabled':''} class="flex-1 arpg-btn rounded-lg py-1 text-[11px] font-semibold ${lvl?'text-emerald-300':'text-cyan-300'}">
          ${lvl ? `⬆ Level (${getSkillGemCost(lvl)}💠)` : `✦ Unlock (${getSkillGemCost(0)}💠)`}
        </button>
        ${lvl ? `<button data-action="equip-skill-slot" data-id="${sk.id}" class="arpg-btn rounded-lg px-2.5 py-1 text-[10.5px] font-bold text-amber-200">${equippedIdx >= 0 ? labels[equippedIdx] : `→ ${targetSlotName}`}</button>` : ''}
      </div>
    </div>`;
  }).join('');

  const refEl = document.getElementById('supportRefStrip');
  if (refEl) {
    refEl.innerHTML = Object.values(SUPPORT_GEMS).map(g => `
      <span data-tip="support" data-gid="${g.id}" class="px-2 py-0.5 rounded bg-black/75 border text-[10px] font-semibold cursor-help hover:brightness-125" style="color:${g.color};border-color:${g.color}66">
        ${g.short}: ${g.name}
      </span>`).join('');
  }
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
  const nextUnlocked = { ...state.unlockedSkills };
  const nextSupports = { ...state.skillSupports };
  const nextSockets = { ...state.skillSockets };
  const nextHotbar = [...(state.hotbar || [null, null, null, null, null, null])];
  while (nextHotbar.length < 6) nextHotbar.push(null);

  if (!nextUnlocked[sid]) {
    nextUnlocked[sid] = 1;
    nextSupports[sid] = [];
    nextSockets[sid] = 1;
    const emptyIdx = nextHotbar.indexOf(null);
    if (emptyIdx !== -1) nextHotbar[emptyIdx] = sid;
  } else {
    nextUnlocked[sid]++;
  }
  setState({
    ...state,
    currencies: nextCurrencies,
    unlockedSkills: nextUnlocked,
    skillSupports: nextSupports,
    skillSockets: nextSockets,
    hotbar: nextHotbar
  });
  audio.playItemUse(3);
  updateHUD(); renderSkillsModal(); saveGame();
  return true;
}

export function addSkillSocket(sid) {
  const cur = getSkillSockets(sid);
  if (cur >= 5) return;
  const orb = cur < 3 ? 'jeweller_lesser' : cur === 3 ? 'jeweller_greater' : 'jeweller_perfect';
  if ((state.currencies[orb] || 0) <= 0) return;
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

export function bindHotbar(idx, sid) {
  const nextHotbar = [...(state.hotbar || [null, null, null, null, null, null])];
  while (nextHotbar.length < 6) nextHotbar.push(null);
  nextHotbar[Math.max(0, Math.min(5, idx))] = sid || null;
  setState({ ...state, hotbar: nextHotbar });
  updateHUD(); renderSkillsModal(); saveGame();
}

export function setCoCSpell(sid, spellId) {
  setState({
    ...state,
    cocTriggers: { ...(state.cocTriggers || {}), [sid]: spellId }
  });
  renderSkillsModal();
  saveGame();
}
