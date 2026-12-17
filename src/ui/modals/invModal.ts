import { EQUIP_SLOTS } from '../../data/uniques';

import { getDisplaySlotName, getItemIconHtml, isRingSlot } from '../../state/items';

import { saveGame } from '../../state/save';

import { getPlayerStats } from '../../state/stats';

import { runtime, state } from '../../state/store';

import { showLootBanner, updateBarsHUD, updateHUD } from '../hud';

import { renderCraftBench } from './crafting';

import { renderVendorModal } from './vendorModal';

import { hideTooltip } from '../tooltip';

function syncPlayerVitals(): void {
  const st = getPlayerStats();
  const p = runtime.player;
  if (!p) return;
  p.maxHp = st.maxHp;
  p.maxEs = st.maxEs;
  p.maxMp = st.maxMp;
  p.effectiveMaxMp = st.effectiveMaxMp;
  p.hp = Math.min(p.maxHp, p.hp);
  p.es = Math.min(p.maxEs, p.es);
  p.mp = Math.min(p.effectiveMaxMp, p.mp);
}

function formatEquippedSlotLabel(slot: string): string {
  if (slot === 'ring1') return 'Ring 1';
  if (slot === 'ring2') return 'Ring 2';
  return slot;
}

export function renderInvModal() {
  const st = getPlayerStats();
  document.getElementById('equippedSlots').innerHTML = EQUIP_SLOTS.map(s => {
    const it = state.equipped[s];
    const isCraftSel = runtime.craftTarget?.loc === 'eq' && runtime.craftTarget?.key === s;
    return `<div ${it ? `data-action="unequip-item" data-slot="${s}" data-context="unequip-item" data-tip="item-eq"` : ''} class="bg-black/60 border rounded-lg p-1.5 text-[11px] flex items-center gap-1.5 ${it ? 'cursor-pointer hover:brightness-115' : ''} ${isCraftSel?'ring-1 ring-cyan-400':''} ${it ? 'rarity-'+it.rarity : 'border-slate-700 text-slate-500'}">
      ${getItemIconHtml(it, 'w-9 h-9')}
      <div class="flex-1 min-w-0">
        <div class="text-[8.5px] uppercase text-slate-400">${formatEquippedSlotLabel(s)}${it?.mirrored ? ' • <span class="text-sky-300 font-bold">Mirrored</span>' : ''}${it?.corrupted ? ' • <span class="text-red-400 font-bold">Corrupted</span>' : ''}</div>
        <div class="font-semibold truncate text-[10.5px]">${it ? it.name : 'Empty'}</div>
      </div>
      ${it ? `<button data-action="select-craft-item" data-loc="eq" data-key="${s}" data-stop="1" title="Select for Crafting" class="arpg-btn rounded px-1 py-0.5 text-[10px]">🔨</button>` : ''}
    </div>`;
  }).join('');
  renderCraftBench();
  const convPairs = [
    ['Phys→Fire', st.conv?.physToFire], ['Phys→Cold', st.conv?.physToCold], ['Phys→Light', st.conv?.physToLight],
    ['Light→Cold', st.conv?.lightToCold], ['Light→Fire', st.conv?.lightToFire], ['Cold→Fire', st.conv?.coldToFire],
    ['Elem→Chaos', st.conv?.elemToChaos]
  ].filter(([, v]) => (Number(v) || 0) > 0);
  const convLine = convPairs.length ? `<div class="text-[10px] text-amber-200/90">Conv: ${convPairs.map(([l, v]) => `<b>${l} ${v}%</b>`).join(' • ')}</div>` : '';
  document.getElementById('charStatsBox').innerHTML = `
    <div>Life: <b class="text-red-300">${st.maxHp}</b> • ES: <b class="text-cyan-300">${st.maxEs}</b> • Mana: <b class="text-blue-300">${st.maxMp}</b></div>
    <div>Base Dmg: <b class="text-amber-300">${st.dmg}</b> • Crit: <b class="text-yellow-300">${st.crit}% (${st.critMulti}%)</b></div>
    <div class="text-[10px]">Dmg%: <span class="text-slate-200">⚔️${st.physDmgPct}%</span> <span class="text-orange-300">🔥${st.fireDmgPct}%</span> <span class="text-sky-300">❄️${st.coldDmgPct}%</span> <span class="text-yellow-300">⚡${st.lightDmgPct}%</span> <span class="text-purple-300">☠️${st.chaosDmgPct}%</span>${st.dmgPct ? ` <span class="text-amber-200">(+${st.dmgPct}% All)</span>` : ''}</div>
    ${convLine}
    <div>Armor: <b class="text-slate-200">${st.armor}</b> • Eva: <b class="text-emerald-300">${st.eva}</b> • Dodge: <b class="text-sky-300">${Math.min(100, st.dodge)}%</b></div>
    <div>Cooldown Rec: <b class="text-rose-300">${Math.round(st.cdrMult*100)}%</b> • All Res: <b class="text-emerald-300">${st.res}%${st.maxRes>75?` (Max ${st.maxRes}%)`:''}</b></div>
    <div>Proj: <b class="text-lime-300">+${st.extraProj} / Chain ${st.projChain} / Fork ${st.projFork}</b> • DoT: <b class="text-fuchsia-300">+${st.dotMulti}%</b></div>
    <div>On Kill: <b class="text-rose-300">+${st.lifeOnKill} HP</b> / <b class="text-sky-300">+${st.manaOnKill} MP</b> • Res Eff: <b class="text-purple-300">+${st.resEff}%</b></div>
    <div>Charges: <b class="text-red-300">🔴 ${st.effEnd}/${st.maxEnd}</b> • <b class="text-emerald-300">🟢 ${st.effFrenzy}/${st.maxFrenzy}</b> • <b class="text-sky-300">🔵 ${st.effPower}/${st.maxPower}</b> <span class="text-slate-400">(${st.elemDr}% Elem DR)</span></div>
    <div>IIQ: <b class="text-amber-200">+${st.iiq}%</b> • IIR: <b class="text-amber-200">+${st.iir}%</b> • Speed: <b class="text-cyan-200">${st.speed}</b></div>
  `;
  document.getElementById('invCount').textContent = String(state.inventory.length);
  const bothRingsEquipped = Boolean(state.equipped.ring1 && state.equipped.ring2);
  document.getElementById('invGrid').innerHTML = state.inventory.length
    ? state.inventory.map((it, idx) => {
      const isCraftSel = runtime.craftTarget?.loc === 'inv' && runtime.craftTarget?.key === idx;
      const isRing = isRingSlot(it.slot);
      const lockCls = it.locked ? 'border-amber-400/75' : '';
      const equipButtonsHtml = (!it.bricked && isRing)
        ? (bothRingsEquipped
          ? `<button data-action="equip-item" data-idx="${idx}" data-slot="ring1" data-stop="1" data-tip="item-inv" data-compare-slot="ring1" data-hint="Click to Equip in Ring 1" title="Equip into Ring Slot 1" class="flex-1 arpg-btn rounded py-0.5 text-[10px] font-semibold text-emerald-200">Ring 1</button>
             <button data-action="equip-item" data-idx="${idx}" data-slot="ring2" data-stop="1" data-tip="item-inv" data-compare-slot="ring2" data-hint="Click to Equip in Ring 2" title="Equip into Ring Slot 2" class="flex-1 arpg-btn rounded py-0.5 text-[10px] font-semibold text-emerald-200">Ring 2</button>`
          : `<button data-action="equip-item" data-idx="${idx}" data-stop="1" class="flex-1 arpg-btn rounded py-0.5 text-[10px] font-semibold text-emerald-200">${!state.equipped.ring1 ? 'Equip (R1)' : 'Equip (R2)'}</button>`)
        : `<button data-action="equip-item" data-idx="${idx}" data-stop="1" class="flex-1 arpg-btn rounded py-0.5 text-[10px] font-semibold ${it.bricked ? 'text-rose-400 opacity-75' : 'text-emerald-200'}">${it.bricked ? 'Unusable' : 'Equip'}</button>`;
      return `<div class="relative bg-black/60 border rounded-lg p-2 text-xs hover:brightness-115 flex flex-col justify-between gap-1.5 ${isCraftSel?'ring-1 ring-cyan-400':''} ${lockCls} rarity-${it.rarity}" data-tip="item-inv" data-idx="${idx}" data-hint="Click card to Equip • 🔒 to Lock • 🔨 to Craft">
        <div data-action="equip-item" data-idx="${idx}" class="cursor-pointer flex items-center gap-2">
          ${getItemIconHtml(it, 'w-11 h-11')}
          <div class="min-w-0 flex-1">
            <div class="text-[9px] uppercase text-slate-400">${getDisplaySlotName(it.slot)} • iLvl ${it.ilvl||1}${it.fractured ? ' • <span class="text-amber-300 font-bold">Fractured</span>' : ''}${it.mirrored ? ' • <span class="text-sky-300 font-bold">Mirrored</span>' : ''}${it.corrupted ? ' • <span class="text-red-400 font-bold">Corrupted</span>' : ''}${it.bricked ? ' • <span class="text-rose-400 font-bold">Unusable</span>' : ''}</div>
            <div class="font-semibold truncate text-[11px]">${it.name}</div>
          </div>
        </div>
        <div class="flex gap-1">
          ${equipButtonsHtml}
          <button data-action="toggle-item-lock" data-idx="${idx}" data-stop="1" title="${it.locked ? 'Unlock item' : 'Lock item (protects from quick-sell)'}" class="arpg-btn rounded px-1.5 py-0.5 text-[10px] ${it.locked ? 'border-amber-400 text-amber-300 bg-amber-950/50' : 'text-slate-400'}">${it.locked ? '🔒' : '🔓'}</button>
          <button data-action="select-craft-item" data-loc="inv" data-key="${idx}" data-stop="1" class="arpg-btn rounded px-2 py-0.5 text-[10px] text-cyan-200">🔨</button>
        </div>
      </div>`;
    }).join('')
    : '<div class="col-span-full text-xs text-slate-500 italic py-6 text-center">Backpack is empty.</div>';
}

export function unequipItem(slot: string): boolean {
  const it = state.equipped[slot];
  if (!it) return false;
  if (state.inventory.length >= 40) {
    showLootBanner('🎒 Backpack is full (40/40)! Make space to unequip.', 'text-rose-400');
    return false;
  }
  runtime.vaalConfirmPending = false;
  runtime.hinekoraSelectedOrb = null;
  state.equipped[slot] = null;
  state.inventory.push(it);
  if (runtime.craftTarget?.loc === 'eq' && runtime.craftTarget?.key === slot) {
    runtime.craftTarget = { loc: 'inv', key: state.inventory.length - 1 };
  }
  syncPlayerVitals();
  hideTooltip();
  renderInvModal();
  updateHUD();
  updateBarsHUD();
  saveGame();
  return true;
}

export function equipItem(idx: number, forcedSlot?: string): boolean {
  const it = state.inventory[idx]; if (!it) return false;
  if (it.bricked) {
    showLootBanner(`🔴 ${it.name} is bricked and cannot be equipped!`, 'text-red-400');
    return false;
  }
  runtime.vaalConfirmPending = false;
  runtime.hinekoraSelectedOrb = null;
  let targetSlot = it.slot;
  if (isRingSlot(it.slot)) {
    if (forcedSlot === 'ring1' || forcedSlot === 'ring2') {
      targetSlot = forcedSlot;
    } else if (!state.equipped.ring1) {
      targetSlot = 'ring1';
    } else if (!state.equipped.ring2) {
      targetSlot = 'ring2';
    } else {
      targetSlot = 'ring1';
    }
  }
  const old = state.equipped[targetSlot];
  state.equipped[targetSlot] = it; state.inventory.splice(idx, 1);
  if (old) state.inventory.push(old);
  if (runtime.craftTarget?.loc === 'inv') {
    runtime.craftTarget = null;
    runtime.craftOpen = false;
  }
  syncPlayerVitals();
  hideTooltip(); renderInvModal(); updateHUD(); updateBarsHUD(); saveGame();
  return true;
}

export function toggleItemLock(idx: number): boolean {
  const it = state.inventory[idx];
  if (!it) return false;
  it.locked = !it.locked;
  saveGame();
  if (runtime.modalOpen === 'inv') renderInvModal();
  if (runtime.modalOpen === 'vendor') renderVendorModal();
  hideTooltip();
  return true;
}
