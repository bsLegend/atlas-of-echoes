import { hint } from '../keyHints';
import { openModal } from './modalManager';
import { highlightSockets } from './treeModal';
import { gemArt } from '../gemArt';
import { energyBudget } from '../../data/energy';
import { fitsOffhand, weaponById } from '../../data/weapons';
import { discardGem, gemDefinitions, reconcileEnergy } from '../../state/gems';
import { MAX_GEM_INVENTORY_SIZE } from '../../data/constants';
import { ACTIVATION_MEDIUMS, SUPPORT_GEMS } from '../../data/supports';
import { openConfirmPopup } from './confirmPopup';

import { renderCollection } from './divinationModal';
import { renderEchoInventory } from './deepEchoModal';
import { renderMapInventory } from './mapBag';

let backpackTab = 'gear';

export function setBackpackTab(tab: string) {
  backpackTab = tab;
  hideTooltip();
  renderInvModal();
  document.getElementById('invGrid').scrollTop = 0;
}

export function confirmDiscardGem(index: number) {
  const gem = state.gemInventory[index];
  if (!gem || backpackTab !== 'gems') return;
  const gemId = gem.id;
  const name = (gem.kind === 'medium' ? ACTIVATION_MEDIUMS : gemDefinitions[gem.kind])[gem.gemId].name;
  const isSupport = (gem.kind === 'support' && !SUPPORT_GEMS[gem.gemId].maxLevel) || gem.kind === 'auraSupport';
  openConfirmPopup({
    title: 'Discard Gem',
    message: isSupport ? `Permanently discard ${name}?` : `Permanently discard ${name} (${gem.kind === 'medium' ? 'Tier' : 'Lv.'} ${gem.level})?`,
    danger: true,
    onConfirm: () => {
      const currentIndex = state.gemInventory.findIndex(g => g.id === gemId);
      if (currentIndex < 0) return;
      discardGem(currentIndex);
      hideTooltip();
      renderInvModal();
      saveGame();
    },
  });
}

function renderGemInventory() {
  const cards = state.gemInventory.map(({kind, gemId, level}, idx) => {
    const active = kind === 'active';
    const isSupport = (kind === 'support' && !SUPPORT_GEMS[gemId].maxLevel) || kind === 'auraSupport';
    const def = (kind === 'medium' ? ACTIVATION_MEDIUMS : gemDefinitions[kind])[gemId];
    return `<div data-tip="${active ? 'skill' : kind}" data-sid="${active ? gemId : ''}" data-gid="${gemId}" data-idx="${idx}" data-level="${level}"
      class="border border-cyan-900 p-2 text-center text-xs cursor-help">
      <div class="text-[10px] uppercase text-cyan-200">${kind === 'auraSupport' ? 'Aura Support' : kind}${isSupport ? '' : ` · ${kind === 'medium' ? 'Tier' : 'Lv.'} ${level}`}</div>
      <div>${gemArt(gemId,def.color,kind,36)}</div>
      <b>${def.name}</b>
      <button data-action="discard-gem" data-idx="${idx}" class="block mx-auto text-[10px] text-slate-400 hover:text-rose-300">Discard</button></div>`;
  });
  document.getElementById('invCount').textContent = String(cards.length);
  document.getElementById('invCap').textContent = String(MAX_GEM_INVENTORY_SIZE);
  document.getElementById('invGrid').innerHTML = cards.join('') +
    '<div class="empty-cell" aria-hidden="true"></div>'.repeat(Math.max(0, MAX_GEM_INVENTORY_SIZE - cards.length));
}

import { STAT_META } from '../../data/statsMeta';

import { EQUIP_SLOTS } from '../../data/uniques';

import { uniqueAffixes, getDisplaySlotName, getItemIconHtml, isRingSlot } from '../../state/items';

import { saveGame } from '../../state/save';

import { getPlayerStats } from '../../state/stats';

import { runtime, state } from '../../state/store';
import { inventoryCapacity } from '../../engine/ascendancy';

import { showLootBanner, updateBarsHUD, updateHUD } from '../hud';

import { renderCraftBench } from './crafting';

import { renderVendorModal } from './vendorModal';

import { escapeHtml, getItemEffectiveStats, hideTooltip } from '../tooltip';

export function syncPlayerVitals(): void {
  const st = getPlayerStats();
  const p = runtime.player;
  if (!p) return;
  p.maxHp = st.maxHp;
  p.maxEs = st.maxEs;
  p.maxMp = st.maxMp;
  p.effectiveMaxMp = st.effectiveMaxMp;
  p.hp = Math.min(p.maxHp*(st.asc.sanguimancy ? 1.5 : 1), p.hp);
  p.es = Math.min(p.maxEs, p.es);
  p.mp = Math.min(p.effectiveMaxMp, p.mp);
}

function formatEquippedSlotLabel(slot: string): string {
  if (slot === 'ring1') return 'Ring 1';
  if (slot === 'ring2') return 'Ring 2';
  return slot;
}

function fitsSlot(item, slot: string): boolean {
  if (slot === 'offhand') return fitsOffhand(state.classId,state.equipped.weapon,item);
  const itemSlot = item.slot;
  return EQUIP_SLOTS.includes(slot) && (itemSlot === slot || (isRingSlot(itemSlot) && isRingSlot(slot)));
}

export function initEquipmentDrag(): void {
  const panel = document.getElementById('gearPanel');
  const backpack = document.getElementById('backpackPanel');
  let dragged: (typeof state.inventory)[number] | null = null;
  let sourceSlot: string | undefined;
  const clear = () => {
    dragged = null;
    sourceSlot = undefined;
    panel.querySelectorAll('.compatible').forEach(el => el.classList.remove('compatible', 'over'));
  };
  const destination = (e: DragEvent) =>
    e.target instanceof Element ? e.target.closest<HTMLElement>('.compatible') : null;

  panel.addEventListener('dragstart', e => {
    const card = e.target instanceof Element && e.target.closest<HTMLElement>('[data-tip="item-inv"], .gear-slot');
    if (!card || !e.dataTransfer) {
      e.preventDefault();
      return;
    }
    const slot = card.dataset.slot;
    const item = slot ? state.equipped[slot] : state.inventory[Number(card.dataset.idx)];
    if (!item || (!slot && item.bricked)) {
      e.preventDefault();
      return;
    }
    hideTooltip();
    dragged = item;
    sourceSlot = slot;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('application/x-atlas-gear', item.slot);
    const icon = card.querySelector('img');
    if (icon) e.dataTransfer.setDragImage(icon, 22, 22);
    if (slot) {
      if (backpackTab === 'gear') backpack.classList.add('compatible');
    } else {
      panel.querySelectorAll<HTMLElement>('.gear-slot').forEach(el => {
        el.classList.toggle('compatible', fitsSlot(item, el.dataset.slot));
      });
    }
    card.addEventListener('dragend', clear, { once: true });
  });
  panel.addEventListener('dragenter', e => destination(e)?.classList.add('over'));
  panel.addEventListener('dragover', e => {
    if (!dragged || !destination(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  });
  panel.addEventListener('dragleave', e => {
    const target = destination(e);
    if (!(e.relatedTarget instanceof Node && target?.contains(e.relatedTarget))) target?.classList.remove('over');
  });
  panel.addEventListener('drop', e => {
    const target = destination(e);
    if (!dragged || !target) return;
    e.preventDefault();
    const item = dragged, slot = sourceSlot;
    clear();
    if (runtime.modalOpen !== 'inv') return;
    if (slot && target === backpack && state.equipped[slot] === item) {
      unequipItem(slot);
    } else if (!slot && target.dataset.slot) {
      const index = state.inventory.indexOf(item);
      if (index >= 0) equipItem(index, target.dataset.slot);
    }
  });
}

export function renderInvModal() {
  const st = getPlayerStats();
  document.getElementById('equippedSlots').innerHTML = EQUIP_SLOTS.map(s => {
    const it = state.equipped[s];
    const isCraftSel = runtime.craftTarget?.loc === 'eq' && runtime.craftTarget?.key === s;
    return `<div draggable="${!!it}" data-slot="${s}" ${it ? 'data-action="unequip-item" data-context="unequip-item" data-tip="item-eq"' : ''} class="gear-slot ${isCraftSel?'ring-1 ring-cyan-400':''} ${it ? 'cursor-pointer rarity-'+it.rarity : 'vacant'}">
      ${getItemIconHtml(it || { slot: s, rarity: 'normal', name: '' }, 'gear-icon')}
      <span>${s === 'offhand' && state.equipped.weapon?.handedness === '2h' ? (state.equipped.weapon.weaponType === 'bow' ? 'Quiver' : 'Both hands') : formatEquippedSlotLabel(s)}${it?.corrupted ? ' • C' : ''}</span>
      ${it ? `<button data-action="select-craft-item" data-loc="eq" data-key="${s}" data-stop="1" title="Select for Crafting" class="arpg-btn rounded px-1 py-0.5 text-[10px]">\uE10F</button>` : ''}
    </div>`;
  }).join('');
  renderCraftBench();
  const stat = (label: string, value: number, color: string, suffix = '') =>
    `<div class="flex flex-wrap items-baseline justify-between gap-x-1">
      <dt>${label}</dt><dd class="font-bold ${color}">${value.toLocaleString()}${suffix}</dd>
    </div>`;
  const energy = energyBudget(state);
  document.getElementById('charStatsBox').innerHTML = `
    <dl class="grid grid-cols-4 gap-2 rounded-t-md bg-slate-800/60 px-2 py-2 text-center">
      <div><dt>Life</dt><dd class="text-base font-bold text-rose-300">${st.maxHp.toLocaleString()}</dd></div>
      <div><dt>ES</dt><dd class="text-base font-bold text-cyan-300">${st.maxEs.toLocaleString()}</dd></div>
      <div><dt>Mana</dt><dd class="text-base font-bold text-blue-300">${st.maxMp.toLocaleString()}</dd></div>
      <div title="${energy.free} free • ${energy.reserved} reserved"><dt>Energy</dt><dd class="text-base font-bold text-sky-300">${energy.maximum.toLocaleString()}</dd></div>
    </dl>
    <dl class="grid grid-cols-3 gap-x-5 px-2 py-1">
      ${stat('Str', st.str, 'text-rose-300')}
      ${stat('Dex', st.dex, 'text-emerald-300')}
      ${stat('Int', st.int, 'text-sky-300')}
    </dl>
    <dl class="grid grid-cols-2 gap-x-5 gap-y-1 px-2 py-2">
      ${stat('Armor', st.armor, 'text-slate-100')}
      ${stat('Evasion', st.eva, 'text-emerald-300')}
      ${stat('Fire Res', st.elementRes.fire, 'text-emerald-300', '%')}
      ${stat('Cold Res', st.elementRes.cold, 'text-emerald-300', '%')}
      ${stat('Lightning Res', st.elementRes.light, 'text-emerald-300', '%')}
      ${stat('Chaos Res',st.chaosRes,'text-purple-300','%')}
    </dl>
    <dl class="grid grid-cols-2 gap-x-5 px-2 py-2">
      ${stat('Crit Chance', +(st.crit*st.critChanceMult).toFixed(1), 'text-yellow-300', '%')}
      ${stat('Crit Multi', st.critMulti, 'text-yellow-200', '%')}
    </dl>
    <dl class="grid grid-cols-2 gap-x-5 gap-y-1 px-2 py-2">
      ${stat('IIQ', st.iiq, 'text-amber-200', '%')}
      ${stat('IIR', st.iir, 'text-amber-200', '%')}
      ${stat('Kills', state.tracker.kills.total, 'text-slate-100')}
      ${stat('Deaths', state.tracker.deaths.total, 'text-slate-100')}
    </dl>
  `;
  document.querySelectorAll<HTMLElement>('[data-action="backpack-tab"]').forEach(btn =>
    btn.classList.toggle('tl-tab-active', btn.dataset.arg === backpackTab));
  document.getElementById('gemQueue').textContent = backpackTab === 'gems'
    ? 'Equip in Skills ' + hint('skills') + '.' + (state.pendingGems.length ? ` ${state.pendingGems.length} legacy gems waiting for space.` : '') : '';
  if (backpackTab === 'cards') return renderCollection();
  if (backpackTab === 'gems') return renderGemInventory();
  if (backpackTab === 'echoes') return renderEchoInventory();
  if (backpackTab === 'maps') return renderMapInventory();
  const capacity = inventoryCapacity();
  document.getElementById('invCap').textContent = String(capacity);
  document.getElementById('invCount').textContent = String(state.inventory.length);
  const cards = state.inventory.map((it, idx) => {
    const isCraftSel = runtime.craftTarget?.loc === 'inv' && runtime.craftTarget?.key === idx;
    const lockCls = it.locked ? 'border-amber-400/75' : '';
    return `<div class="relative bg-black/60 border rounded-lg p-2 text-xs hover:brightness-115 flex flex-col justify-between gap-1.5 ${isCraftSel?'ring-1 ring-cyan-400':''} ${lockCls} rarity-${it.rarity}" draggable="${!it.bricked}" data-tip="item-inv" data-idx="${idx}" data-hint="${it.jewel?'Click to find sockets':'Drag or click to equip'} • \uE103 to Lock • \uE10F to Craft">
      <div data-action="equip-item" data-idx="${idx}" class="cursor-pointer flex items-center gap-2">
        ${getItemIconHtml(it, 'w-11 h-11')}
        <div class="min-w-0 flex-1">
          <div class="text-[9px] uppercase text-slate-400">${getDisplaySlotName(it.slot)} • iLvl ${it.ilvl||1}${it.fractured ? ' • <span class="text-amber-300 font-bold">Fractured</span>' : ''}${it.mirrored ? ' • <span class="text-sky-300 font-bold">Mirrored</span>' : ''}${it.corrupted ? ' • <span class="text-red-400 font-bold">Corrupted</span>' : ''}${it.bricked ? ' • <span class="text-rose-400 font-bold">Unusable</span>' : ''}</div>
          <div class="font-semibold truncate text-[11px]">${it.name}</div>
        </div>
      </div>
      <div class="flex gap-1">
        ${!it.bricked && it.weaponType && fitsSlot(it,'offhand') ? `<button data-action="equip-item" data-slot="offhand" data-idx="${idx}" data-stop="1" class="arpg-btn text-[10px]">Offhand</button>` : ''}
        <button data-action="equip-item" data-idx="${idx}" data-stop="1" class="flex-1 arpg-btn rounded py-0.5 text-[10px] font-semibold ${it.bricked ? 'text-rose-400 opacity-75' : 'text-emerald-200'}">${it.bricked ? 'Unusable' : it.jewel ? 'Find socket' : 'Equip'}</button>
        <button data-action="toggle-item-lock" data-idx="${idx}" data-stop="1" title="${it.locked ? 'Unlock item' : 'Lock item (protects from quick-sell)'}" class="arpg-btn rounded px-1.5 py-0.5 text-[10px] ${it.locked ? 'border-amber-400 text-amber-300 bg-amber-950/50' : 'text-slate-400'}">${it.locked ? '\uE103' : '\uE131'}</button>
        <button data-action="select-craft-item" data-loc="inv" data-key="${idx}" data-stop="1" class="arpg-btn rounded px-2 py-0.5 text-[10px] text-cyan-200">\uE10F</button>
      </div>
    </div>`;
  }).join('');
  const vacant = '<div class="empty-cell" aria-hidden="true"></div>';
  document.getElementById('invGrid').innerHTML = cards + vacant.repeat(Math.max(0, capacity - state.inventory.length));
}

function buildRingDeltaHtml(newItem: Record<string, any>, curItem: Record<string, any>): string {
  const effNew = getItemEffectiveStats(newItem);
  const effCur = getItemEffectiveStats(curItem);
  const allKeys = Array.from(new Set([...Object.keys(effNew), ...Object.keys(effCur)]));
  const diffs = allKeys
    .map(k => ({ k, d: (Number(effNew[k]) || 0) - (Number(effCur[k]) || 0) }))
    .filter(x => x.d !== 0);

  const statRows = diffs.length
    ? `<div class="grid grid-cols-1 gap-0.5 font-mono text-[10.5px]">${diffs.map(({ k, d }) => {
        const meta: Record<string, any> = STAT_META[k] || { short: k.toUpperCase(), unit: '' };
        const better = meta.invertBetter ? d < 0 : d > 0;
        const cls = better ? 'delta-up' : 'delta-down';
        const arrow = better ? '▲' : '▼';
        return `<div class="flex justify-between gap-2 ${cls}"><span>${arrow} ${meta.short}</span><span>${d > 0 ? '+' : ''}${d}${meta.unit || ''}</span></div>`;
      }).join('')}</div>`
    : '<div class="text-[10px] delta-same text-center py-0.5">Identical base stats</div>';

  const next = uniqueAffixes(newItem).lines;
  const current = uniqueAffixes(curItem).lines;
  const affixNotes = [
    ...next.filter(line => !current.includes(line)).map(line =>
      `<div class="text-[10px] text-orange-300 leading-snug">+ \u2605 ${escapeHtml(line)}</div>`),
    ...current.filter(line => !next.includes(line)).map(line =>
      `<div class="text-[10px] text-rose-300/80 leading-snug">\u2212 \u2605 ${escapeHtml(line)}</div>`)
  ];
  const affixHtml = affixNotes.length
    ? `<div class="border-t border-slate-800/80 pt-1 mt-1 space-y-0.5">${affixNotes.join('')}</div>`
    : '';

  return statRows + affixHtml;
}

export function isRingEquipPickerOpen(): boolean {
  const el = document.getElementById('ringEquipPicker');
  return Boolean(el && !el.classList.contains('hidden'));
}

export function closeRingEquipPicker(): void {
  const el = document.getElementById('ringEquipPicker');
  if (!el) return;
  el.classList.add('hidden');
  el.innerHTML = '';
}

export function openRingEquipPicker(idx: number): void {
  const it = state.inventory[idx];
  const r1 = state.equipped.ring1;
  const r2 = state.equipped.ring2;
  const el = document.getElementById('ringEquipPicker');
  if (!it || !r1 || !r2 || !el) return;

  hideTooltip();

  const renderSlotCard = (slotKey: 'ring1' | 'ring2', slotLabel: string, curRing: Record<string, any>) => `
    <div class="bg-black/60 border border-slate-700/80 rounded-lg p-3 flex flex-col justify-between gap-2.5">
      <div>
        <div class="text-[10px] uppercase tracking-wider font-bold text-amber-300 mb-1.5">${slotLabel}</div>
        <div data-tip="item-eq" data-slot="${slotKey}" class="flex items-center gap-2 bg-black/50 border rounded-md p-1.5 rarity-${curRing.rarity}">
          ${getItemIconHtml(curRing, 'w-9 h-9')}
          <div class="min-w-0 flex-1">
            <div class="text-[9px] uppercase text-slate-400">Currently Equipped</div>
            <div class="font-semibold text-xs truncate">${curRing.name}</div>
          </div>
        </div>
        <div class="mt-2 bg-black/45 border border-slate-800/90 rounded-md p-2 max-h-40 overflow-y-auto">
          <div class="text-[9.5px] uppercase tracking-wider text-slate-400 font-semibold mb-1">Stat Changes</div>
          ${buildRingDeltaHtml(it, curRing)}
        </div>
      </div>
      <button data-action="equip-item" data-idx="${idx}" data-slot="${slotKey}" class="w-full arpg-btn rounded py-1.5 text-xs font-bold text-emerald-300 border-emerald-400/50">Replace ${slotLabel}</button>
    </div>`;

  el.innerHTML = `
    <div data-action="close-ring-picker" class="absolute inset-0 bg-black/75 backdrop-blur-[1px]"></div>
    <div class="relative z-10 arpg-panel rounded-xl max-w-2xl w-full p-4 border-amber-400/60 shadow-2xl space-y-3">
      <div class="flex items-center justify-between gap-2 pb-2 border-b border-amber-500/25">
        <span class="font-arpg text-base font-bold text-amber-200">\uE120 EQUIP RING — CHOOSE SLOT</span>
        <button data-action="close-ring-picker" class="arpg-btn rounded px-2.5 py-0.5 text-xs text-slate-200">✕ ${hint('close')}</button>
      </div>
      <div class="flex items-center gap-2.5 bg-black/55 border rounded-lg p-2 rarity-${it.rarity}">
        ${getItemIconHtml(it, 'w-10 h-10')}
        <div class="min-w-0 flex-1">
          <div class="text-[9.5px] uppercase text-slate-400">Equipping ${getDisplaySlotName(it.slot)} • iLvl ${it.ilvl || 1}</div>
          <div class="font-bold text-xs truncate">${it.name}</div>
          ${uniqueAffixes(it).lines.map(line => `<div class="text-[10px] text-orange-300">\u2605 ${escapeHtml(line)}</div>`).join('')}
        </div>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        ${renderSlotCard('ring1', 'Ring Slot 1', r1)}
        ${renderSlotCard('ring2', 'Ring Slot 2', r2)}
      </div>
      <div class="flex justify-end pt-1">
        <button data-action="close-ring-picker" class="arpg-btn rounded px-3 py-1 text-xs text-slate-300">Cancel</button>
      </div>
    </div>`;
  el.classList.remove('hidden');
}

export function refreshEquipmentEnergy() {
  const paused = reconcileEnergy(state);
  if (paused) showLootBanner(paused + (paused === 1 ? ' socket inactive.' : ' sockets inactive.') + ' Restore Energy to reactivate automatically.', 'text-sky-300');
  syncPlayerVitals();
}

export function unequipItem(slot: string): boolean {
  const it = state.equipped[slot];
  if (!it) return false;
  const paired = slot === 'weapon' && state.equipped.offhand;
  if (state.inventory.length + (paired ? 2 : 1) > inventoryCapacity()) {
    showLootBanner(`\uE112 Backpack is full (${state.inventory.length}/${inventoryCapacity()})! Make space to unequip.`, 'text-rose-400');
    return false;
  }
  closeRingEquipPicker();
  runtime.vaalConfirmPending = false;
  runtime.hinekoraSelectedOrb = null;
  if (paired) {
    state.inventory.push(paired);
    state.equipped.offhand = null;
    if (runtime.craftTarget?.key === 'offhand') runtime.craftTarget = null;
  }
  if (slot === 'helm') runtime.player.riverCharges = 0;
  state.equipped[slot] = null;
  state.inventory.push(it);
  if (runtime.craftTarget?.loc === 'eq' && runtime.craftTarget?.key === slot) {
    runtime.craftTarget = { loc: 'inv', key: state.inventory.length - 1 };
  }
  refreshEquipmentEnergy();
  hideTooltip();
  renderInvModal();
  updateHUD();
  updateBarsHUD();
  saveGame();
  return true;
}

export function equipItem(idx: number, forcedSlot?: string): boolean {
  const it = state.inventory[idx]; if (!it) return false;
  if (it.jewel && !it.bricked) {
    hideTooltip();
    openModal('tree');
    highlightSockets(it);
    return true;
  }
  const base = weaponById.get(it.baseId);
  if (base?.cannotRollCaster && state.level<base.minILvl) {
    showLootBanner('Requires Level '+base.minILvl,'text-rose-400');
    return false;
  }
  const targetSlot = forcedSlot || (isRingSlot(it.slot)
    ? (state.equipped.ring1 && !state.equipped.ring2 ? 'ring2' : 'ring1')
    : it.slot === 'weapon' && state.equipped.weapon && !state.equipped.offhand && fitsOffhand(state.classId, state.equipped.weapon, it)
    ? 'offhand'
    : it.slot);
  if (!fitsSlot(it,targetSlot)) {
    showLootBanner(it.offhandType === 'quiver' ? 'Requires Bow' : 'Incompatible offhand', 'text-rose-400');
    return false;
  }
  if (it.bricked) {
    showLootBanner(`\uE138 ${it.name} is bricked and cannot be equipped!`, 'text-red-400');
    return false;
  }
  if (isRingSlot(it.slot) && !forcedSlot && state.equipped.ring1 && state.equipped.ring2) {
    openRingEquipPicker(idx);
    return false;
  }
  closeRingEquipPicker();
  runtime.vaalConfirmPending = false;
  runtime.hinekoraSelectedOrb = null;
  const old = state.equipped[targetSlot];
  const off = state.equipped.offhand;
  if (targetSlot === 'weapon' && off && !fitsOffhand(state.classId,it,off)) {
    if (old && state.inventory.length >= inventoryCapacity()) {
      showLootBanner('Make space for your offhand first.', 'text-rose-400');
      return false;
    }
    state.inventory.push(off);
    state.equipped.offhand = null;
    runtime.craftTarget = null;
  }
  if (targetSlot === 'helm') runtime.player.riverCharges = 0;
  state.equipped[targetSlot] = it; state.inventory.splice(idx, 1);
  if (old) state.inventory.push(old);
  if (runtime.craftTarget?.loc === 'inv') {
    runtime.craftTarget = null;
    runtime.craftOpen = false;
  }
  refreshEquipmentEnergy();
  hideTooltip(); renderInvModal(); updateHUD(); updateBarsHUD(); saveGame();
  return true;
}

export function toggleItemLock(idx: number): boolean {
  const it = state.inventory[idx];
  if (!it) return false;
  closeRingEquipPicker();
  it.locked = !it.locked;
  saveGame();
  if (runtime.modalOpen === 'inv') renderInvModal();
  if (runtime.modalOpen === 'vendor') renderVendorModal();
  hideTooltip();
  return true;
}
