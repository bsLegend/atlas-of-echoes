import { gemArt } from '../gemArt';
import { SUPPORT_GEMS } from '../../data/supports';
import { createGem, spaceError } from '../../state/gems';
import { CURRENCIES } from '../../data/currencies';

import { rollRitualOfferings, sanitizeDeferredRituals } from '../../engine/leagues/ritual';

import { recordLeagueQuestProgress } from '../../engine/leagues/shared';

import { audio } from '../../render/audio';

import { getItemIconHtml, normalizeItem } from '../../state/items';

import { saveGame } from '../../state/save';

import { runtime, state } from '../../state/store';
import { inventoryCapacity } from '../../engine/ascendancy';

import { showLootBanner, updateHUD } from '../hud';

import { hideTooltip } from '../tooltip';



export function renderRitualModal() {
  document.getElementById('ritualTitle').textContent = runtime.deepEcho?.nodeId === 'blood_convoy' ? 'BLACK MARKET TRIBUTE' : 'RITUAL ALTAR FAVORS';
  document.getElementById('ritualModalTribute').textContent = runtime.ritual.tribute;
  state.deferredRituals = sanitizeDeferredRituals(state.deferredRituals);
  const defCount = state.deferredRituals.length;
  const defInfo = document.getElementById('ritualDeferredInfo');
  if (defInfo) defInfo.textContent = `Deferred: ${defCount}/4`;
  const free = runtime.ritual.freeRerolls || 0;
  document.getElementById('btnRerollRitual').textContent = free > 0 ? `\uE11A Free Reroll (${free} left)` : '\uE11A Reroll Favors (650 Tribute)';
  const grid = document.getElementById('ritualOfferGrid');
  if (!runtime.ritual.offerings.length) {
    grid.innerHTML = '<div class="col-span-full text-center text-xs text-slate-400 py-8">Complete a Blood Ritual Altar inside a map (or Reroll Favors) to reveal Ritual Store offerings.</div>';
    return;
  }
  const invCount = (state.inventory || []).length;
  grid.innerHTML = runtime.ritual.offerings.map((o, idx) => {
    const cost = Math.max(0, Math.round(Number(o.cost) || 0));
    const invFull = o.kind === 'item' && invCount >= inventoryCapacity();
    const can = runtime.ritual.tribute >= cost && !invFull;
    const deferCost = Math.max(30, Math.round(cost * 0.15));
    const gemsFull = o.kind==='gem' && !!spaceError();
    const canDefer = !gemsFull && runtime.ritual.tribute >= deferCost && (o.isDeferred || defCount < 4);
    const badge = o.isDeferred ? `<span class="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/40 font-bold">DEFERRED${(o.deferCount||1)>1?` ×${o.deferCount}`:''} -10%</span>` : '';
    const claimLabel = invFull ? `\uE112 Backpack Full (${invCount}/${inventoryCapacity()})` : `Claim: ${cost} \uE106`;
    const deferBtn = `<button data-action="defer-ritual" data-idx="${idx}" ${canDefer?'':'disabled'} title="Pay 15% Tribute now to carry over & discount 10% in future Rituals" class="arpg-btn rounded px-2 py-1 text-[10.5px] font-semibold text-amber-200">\uE123 ${deferCost}</button>`;
    if (o.kind === 'currency') {
      const c = CURRENCIES[o.curId];
      return `<div class="bg-black/60 border border-rose-500/35 rounded-lg p-3 flex flex-col justify-between">
        <div>
          <div class="flex items-center justify-between gap-1"><span class="text-[10px] uppercase text-slate-400">Currency Favor</span>${badge}</div>
          <div class="font-bold text-sm mt-0.5" style="color:${c.color}">${c.icon} ${o.amt}× ${c.name}</div>
        </div>
        <div class="flex gap-1.5 mt-2.5">
          <button data-action="buy-ritual" data-idx="${idx}" ${can?'':'disabled'} class="flex-1 arpg-btn rounded py-1 text-xs font-bold text-rose-200">${claimLabel}</button>
          ${deferBtn}
        </div>
      </div>`;
    }
    if (o.kind==='gem') {
      const g = SUPPORT_GEMS[o.gemId];
      return `<div data-tip="support" data-gid="${o.gemId}" class="bg-violet-950/60 border border-rose-400/70 rounded-lg p-3 flex flex-col justify-between">
        <div class="text-[10px] uppercase text-violet-200">${g.tags.includes('Awakened') ? 'Awakened' : 'Exceptional'} Support Gem ${badge}</div>
        <div class="text-xs font-bold text-rose-200">${gemArt(g.id,g.color,'support')} <span class="skill-tag-pill">${g.short}</span> ${g.name}</div>
        <div class="flex gap-1.5 mt-2.5"><button data-action="buy-ritual" data-idx="${idx}" ${can&&!gemsFull?'':'disabled'} class="flex-1 arpg-btn text-xs">${gemsFull?'Gems Full':claimLabel}</button>${deferBtn}</div>
      </div>`;
    }
    const it = o.item;
    return `<div data-tip="item-ritual" data-idx="${idx}" class="bg-black/60 border rounded-lg p-3 flex flex-col justify-between rarity-${it.rarity}">
      <div class="flex items-center gap-2">
        ${getItemIconHtml(it, 'w-10 h-10')}
        <div class="min-w-0 flex-1">
          <div class="flex items-center justify-between gap-1"><span class="text-[10px] uppercase text-slate-400">${it.rarity} ${it.slot} • iLvl ${it.ilvl}</span>${badge}</div>
          <div class="font-bold text-xs truncate">${it.name}</div>
        </div>
      </div>
      <div class="flex gap-1.5 mt-2.5">
        <button data-action="buy-ritual" data-idx="${idx}" ${can?'':'disabled'} class="flex-1 arpg-btn rounded py-1 text-xs font-bold text-rose-200">${claimLabel}</button>
        ${deferBtn}
      </div>
    </div>`;
  }).join('');
}

export function buyRitualOffer(idx) {
  const o = runtime.ritual.offerings[idx];
  if (!o) return;
  if (o.kind==='gem' && spaceError()) {
    showLootBanner(spaceError(),'text-rose-300');
    return;
  }
  const cost = Math.max(0, Math.round(Number(o.cost) || 0));
  if (runtime.ritual.tribute < cost) return;
  if (o.kind === 'item') {
    if (!Array.isArray(state.inventory)) state.inventory = [];
    if (state.inventory.length >= inventoryCapacity()) {
      showLootBanner(`\uE112 Backpack Full (${state.inventory.length}/${inventoryCapacity()})! Sell or equip an item first.`, 'text-rose-300');
      renderRitualModal();
      return;
    }
  }
  runtime.ritual.tribute -= cost;
  if (o.kind === 'currency') {
    state.currencies[o.curId] = (state.currencies[o.curId] || 0) + (o.amt || 1);
    audio?.playItemUse(CURRENCIES[o.curId]?.tier || 2);
  } else if (o.kind==='gem') {
    state.gemInventory.push(createGem('support',o.gemId));
    audio.playDrop(5);
  } else {
    const itemCopy = normalizeItem(JSON.parse(JSON.stringify(o.item)));
    state.inventory.push(itemCopy);
    audio?.playItemUse(itemCopy.rarity==='unique'?4:2);
  }
  if (Array.isArray(state.deferredRituals) && state.deferredRituals.length) {
    state.deferredRituals = state.deferredRituals.filter(d => {
      if (o.defId && d.defId === o.defId) return false;
      if (o.isDeferred && o.kind === 'item' && o.item?.uid && d.kind==='item' && d.item?.uid === o.item.uid) return false;
      return true;
    });
  }
  runtime.ritual.offerings.splice(idx, 1);
  recordLeagueQuestProgress('ritual', 'ritualPurchases', 1);
  hideTooltip(); updateHUD(); renderRitualModal(); saveGame();
}

export function deferRitualOffer(idx) {
  const o = runtime.ritual.offerings[idx];
  if (!o) return;
  if (o.kind==='gem' && spaceError()) {
    showLootBanner(spaceError(),'text-rose-300');
    return;
  }
  state.deferredRituals = sanitizeDeferredRituals(state.deferredRituals);
  const existingIdx = state.deferredRituals.findIndex(d =>
    (o.defId && d.defId === o.defId) ||
    (d.kind === 'item' && o.kind === 'item' && o.item?.uid && d.item?.uid === o.item.uid)
  );
  if (existingIdx < 0 && state.deferredRituals.length >= 4) return;
  const cost = Math.max(80, Math.round(Number(o.cost) || 500));
  const deferCost = Math.max(30, Math.round(cost * 0.15));
  if (runtime.ritual.tribute < deferCost) return;
  runtime.ritual.tribute -= deferCost;
  const defId = (existingIdx >= 0 ? state.deferredRituals[existingIdx].defId : null) || o.defId || ('def_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6));
  const nextCount = (existingIdx >= 0 ? (state.deferredRituals[existingIdx].deferCount || 1) : (o.deferCount || 0)) + 1;
  const copy = o.kind === 'gem' ? {defId,kind:'gem' as const,gemId:o.gemId,cost,deferCount:nextCount} : o.kind === 'currency'
    ? { defId, kind:'currency' as const, curId:o.curId, amt:o.amt||1, cost, deferCount:nextCount }
    : { defId, kind:'item' as const, item:normalizeItem(JSON.parse(JSON.stringify(o.item))), cost, deferCount:nextCount };
  if (existingIdx >= 0) state.deferredRituals[existingIdx] = copy;
  else state.deferredRituals.push(copy);
  runtime.ritual.offerings.splice(idx, 1);
  audio?.playRitualBell?.();
  showLootBanner('\uE123 Deferred! Reappears at -10% Tribute cost next Ritual.', 'text-amber-200');
  hideTooltip(); updateHUD(); renderRitualModal(); saveGame();
}

export function rerollRitualOffers() {
  if (runtime.ritual.freeRerolls > 0) runtime.ritual.freeRerolls--;
  else if (runtime.ritual.tribute >= 650) runtime.ritual.tribute -= 650;
  else return;
  rollRitualOfferings();
  audio.playRitualBell();
  updateHUD(); renderRitualModal();
}
