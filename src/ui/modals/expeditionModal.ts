import { CURRENCIES } from '../../data/currencies';

import { rollExpeditionShop } from '../../engine/leagues/expedition';

import { recordLeagueQuestProgress } from '../../engine/leagues/shared';

import { cloneDroppedItem } from '../../engine/loot';

import { audio } from '../../render/audio';

import { getItemIconHtml, normalizeItem } from '../../state/items';

import { saveGame } from '../../state/save';

import { state } from '../../state/store';
import { inventoryCapacity } from '../../engine/ascendancy';

import { showLootBanner, updateHUD } from '../hud';

import { hideTooltip } from '../tooltip';



export function renderExpeditionModal() {
  if (!state) return;
  if (!Array.isArray(state.expeditionShop) || !state.expeditionShop.length) rollExpeditionShop();
  const art = state.currencies.expedition_artifact || 0;
  const coin = state.currencies.expedition_coin || 0;
  const artEl = document.getElementById('expModalArtifacts');
  const coinEl = document.getElementById('expModalCoinage');
  if (artEl) artEl.textContent = String(art);
  if (coinEl) coinEl.textContent = String(coin);
  const rBtn = document.getElementById('btnRerollExpedition') as HTMLButtonElement | null;
  if (rBtn) {
    rBtn.textContent = coin > 0 ? `\uE119 Refresh Stock (1 Exotic Coinage)` : `\uE118 Refresh Stock (20 Artifacts)`;
    rBtn.disabled = coin <= 0 && art < 20;
  }
  const grid = document.getElementById('expeditionOfferGrid');
  if (!grid) return;
  const invCount = (state.inventory || []).length;
  const vendorColors = { Tujen:'text-sky-300 border-sky-400/50 bg-sky-950/50', Gwennen:'text-amber-300 border-amber-400/50 bg-amber-950/50', Rog:'text-emerald-300 border-emerald-400/50 bg-emerald-950/50' };

  grid.innerHTML = state.expeditionShop.map((o, idx) => {
    const cost = Math.max(1, Math.round(Number(o.cost) || 10));
    const invFull = o.kind === 'item' && invCount >= inventoryCapacity();
    const can = art >= cost && !invFull;
    const vCls = vendorColors[o.vendor] || vendorColors.Tujen;
    const btnLabel = invFull ? `\uE112 Backpack Full (${invCount}/${inventoryCapacity()})` : `Barter: ${cost} \uE118`;
    if (o.kind === 'currency') {
      const c = CURRENCIES[o.curId];
      return `<div class="bg-black/60 border border-sky-500/35 rounded-lg p-3 flex flex-col justify-between">
        <div>
          <div class="flex items-center justify-between gap-1 mb-1">
            <span class="px-1.5 py-0.5 rounded border text-[9.5px] font-bold uppercase ${vCls}">${o.vendor} Haggle</span>
            <span class="text-[10px] uppercase text-slate-400">Currency</span>
          </div>
          <div class="font-bold text-sm mt-1" style="color:${c.color}">${c.icon} ${o.amt}× ${c.name}</div>
        </div>
        <button data-action="buy-expedition" data-idx="${idx}" ${can?'':'disabled'} class="mt-3 w-full arpg-btn rounded py-1.5 text-xs font-bold text-sky-200">${btnLabel}</button>
      </div>`;
    }
    const it = o.item;
    return `<div data-tip="item-expedition" data-idx="${idx}" class="bg-black/60 border rounded-lg p-3 flex flex-col justify-between rarity-${it.rarity}">
      <div>
        <div class="flex items-center justify-between gap-1 mb-1.5">
          <span class="px-1.5 py-0.5 rounded border text-[9.5px] font-bold uppercase ${vCls}">${o.vendor} ${o.vendor==='Gwennen'?'Gamble':'Forge'}</span>
          <span class="text-[10px] uppercase text-slate-400">${it.rarity} ${it.slot}</span>
        </div>
        <div class="flex items-center gap-2">
          ${getItemIconHtml(it, 'w-10 h-10')}
          <div class="min-w-0 flex-1">
            <div class="font-bold text-xs truncate">${it.name}</div>
            <div class="text-[10px] text-slate-400">iLvl ${it.ilvl}${it.lootTier?` • Q${it.lootTier}`:''}</div>
          </div>
        </div>
      </div>
      <button data-action="buy-expedition" data-idx="${idx}" ${can?'':'disabled'} class="mt-3 w-full arpg-btn rounded py-1.5 text-xs font-bold text-sky-200">${btnLabel}</button>
    </div>`;
  }).join('');
}

export function buyExpeditionOffer(idx) {
  const o = state?.expeditionShop?.[idx];
  if (!o) return;
  const cost = Math.max(1, Math.round(Number(o.cost) || 10));
  if ((state.currencies.expedition_artifact || 0) < cost) return;
  if (o.kind === 'item') {
    if (!Array.isArray(state.inventory)) state.inventory = [];
    if (state.inventory.length >= inventoryCapacity()) {
      showLootBanner(`\uE112 Backpack Full (${state.inventory.length}/${inventoryCapacity()})! Sell or equip an item first.`, 'text-rose-300');
      renderExpeditionModal();
      return;
    }
  }
  state.currencies.expedition_artifact -= cost;
  if (o.kind === 'currency') {
    state.currencies[o.curId] = (state.currencies[o.curId] || 0) + (o.amt || 1);
    audio?.playItemUse(CURRENCIES[o.curId]?.tier || 2);
  } else {
    const itemCopy = normalizeItem(cloneDroppedItem(o.item));
    state.inventory.push(itemCopy);
    audio?.playItemUse(itemCopy.rarity === 'unique' ? 4 : 2);
  }
  state.expeditionShop.splice(idx, 1);
  recordLeagueQuestProgress('expedition', 'expeditionPurchases', 1);
  hideTooltip(); updateHUD(); renderExpeditionModal(); saveGame();
}

export function rerollExpeditionShop() {
  if (!state) return;
  if ((state.currencies.expedition_coin || 0) > 0) {
    state.currencies.expedition_coin--;
  } else if ((state.currencies.expedition_artifact || 0) >= 20) {
    state.currencies.expedition_artifact -= 20;
  } else {
    return;
  }
  rollExpeditionShop();
  audio?.playExpeditionFuse?.();
  updateHUD(); renderExpeditionModal(); saveGame();
}
