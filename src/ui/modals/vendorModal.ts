import { CURRENCIES } from '../../data/currencies';

import { uniqueExaltedPrice, vaultPrices, vendorTerms } from '../../data/vendor';

import { audio } from '../../render/audio';

import { getDisplaySlotName, getItemIconHtml, makeItem } from '../../state/items';

import { saveGame } from '../../state/save';

import { runtime, state } from '../../state/store';
import { inventoryCapacity } from '../../engine/ascendancy';
import { allowedRarity, currencyOpen, unlockText } from '../../engine/campaign/progress';

import { showLootBanner, updateHUD } from '../hud';

import { hideTooltip } from '../tooltip';



export function setVendorTab(t) {
  document.getElementById('vendorBuyView').classList.toggle('hidden', t !== 'buy');
  document.getElementById('vendorSellView').classList.toggle('hidden', t !== 'sell');
  renderVendorModal();
}

export function rollShopStock(paid) {
  const terms = vendorTerms(state.level);
  if (paid) {
    if (state.currencies.gold < terms.refresh) return;
    state.currencies.gold -= terms.refresh;
  }
  state.shopStock = [];
  for (let i=0; i<6; i++) {
    const r = i === 5 && currencyOpen(state, 'exalted') && Math.random() < terms.uniqueChance ? 'unique'
      : i >= 6 - terms.rareSlots ? allowedRarity(state, 'rare') : 'magic';
    const item = makeItem(null, r, state.level, 0, { minUniqueTier: terms.minUniqueTier });
    const cost = r === 'unique' ? { cur:'exalted', amt:uniqueExaltedPrice[item.utier] }
      : r === 'rare' ? (currencyOpen(state, 'chaos') ? { cur:'chaos', amt:terms.rareChaos } : { cur:'alchemy', amt:2 }) : { cur:'gold', amt:terms.magic };
    state.shopStock.push({ item, cost });
  }
  updateHUD(); if (runtime.modalOpen==='vendor') renderVendorModal(); saveGame();
}

export function renderVendorModal() {
  document.getElementById('vendorRefreshCost').textContent = vendorTerms(state.level).refresh.toLocaleString();
  for (const [tier, price] of Object.entries(vaultPrices)) {
    document.getElementById('vaultCost-' + tier).innerHTML = priceLabel(price);
  }
  document.getElementById('vendorStockGrid').innerHTML = state.shopStock.map((s, idx) => `
    <div data-tip="item-shop" data-idx="${idx}" class="bg-black/55 border rounded-lg p-2.5 flex flex-col justify-between rarity-${s.item.rarity}">
      <div class="flex items-center gap-2">
        ${getItemIconHtml(s.item, 'w-10 h-10')}
        <div class="min-w-0 flex-1">
          <div class="text-[9px] uppercase text-slate-400">${getDisplaySlotName(s.item.slot)} • iLvl ${s.item.ilvl}</div>
          <div class="font-bold text-xs truncate">${s.item.name}</div>
        </div>
      </div>
      <button data-action="buy-shop-item" data-idx="${idx}" class="mt-2 arpg-btn rounded py-1 text-[11px] font-semibold text-amber-200">
        Buy: ${priceLabel(s.cost)}
      </button>
    </div>`).join('');
  document.getElementById('vendorSellGrid').innerHTML = state.inventory.length
    ? state.inventory.map((it, idx) => {
      const val = getSellValue(it);
      return `<div data-tip="item-inv" data-idx="${idx}" data-hint="${it.locked ? 'Locked • Click \uE103 to Unlock' : 'Click to Sell • \uE103 to Lock'}" class="bg-black/55 border rounded-lg p-2 text-xs rarity-${it.rarity} ${it.locked ? 'ring-1 ring-amber-400/60 border-amber-400/75' : ''} flex items-center gap-2">
        <button data-action="sell-item" data-idx="${idx}" class="flex items-center gap-2 flex-1 min-w-0 text-left">
          ${getItemIconHtml(it, 'w-9 h-9')}
          <div class="min-w-0 flex-1">
            <div class="font-semibold truncate">${it.name}</div>
            <div class="text-[10px] ${it.locked ? 'text-amber-300' : 'text-emerald-300'} mt-0.5">${it.locked ? '\uE103 Locked' : 'Sell: ' + val.label}</div>
          </div>
        </button>
        <button data-action="toggle-item-lock" data-idx="${idx}" data-stop="1" title="${it.locked ? 'Unlock item' : 'Lock item (protects from quick-sell)'}" class="arpg-btn rounded px-1.5 py-1 text-[10px] shrink-0 ${it.locked ? 'border-amber-400 text-amber-300 bg-amber-950/50' : 'text-slate-400'}">${it.locked ? '\uE103' : '\uE131'}</button>
      </div>`;
    }).join('')
    : '<div class="col-span-full text-xs text-slate-500 italic py-6 text-center">No items in backpack.</div>';
}

export function buyShopItem(idx) {
  const e = state.shopStock[idx];
  if (!e || state.inventory.length >= inventoryCapacity() || (state.currencies[e.cost.cur]||0) < e.cost.amt) return;
  state.currencies[e.cost.cur] -= e.cost.amt; state.inventory.push(e.item); state.shopStock.splice(idx, 1);
  hideTooltip(); audio.playItemUse(2); updateHUD(); renderVendorModal(); saveGame();
}

function priceLabel({ cur, amt }) {
  return `<span class="currency-icon coin-${cur}" style="display:inline-flex">${amt} ${CURRENCIES[cur].name}${amt > 1 && cur !== 'gold' ? 's' : ''}</span>`;
}

export function buyVault(tier) {
  const cost = vaultPrices[tier];
  if (cost && !currencyOpen(state, cost.cur)) return showLootBanner('This vault: ' + unlockText(cost.cur).toLowerCase(), 'text-amber-300');
  if (!cost || (state.currencies[cost.cur]||0) < cost.amt || state.inventory.length + (tier === 'divine' ? 3 : 1) > inventoryCapacity()) return;
  state.currencies[cost.cur] -= cost.amt;
  if (tier==='rare') state.inventory.push(makeItem(null, 'rare', state.level+1));
  else if (tier==='unique') {
    const u = makeItem(null, 'unique', state.level+2, 0.5);
    state.inventory.push(u);
    audio.playItemUse(4);
  } else {
    const u = makeItem(null, 'unique', state.level+3, 1.8);
    state.inventory.push(u, makeItem(null, 'rare', state.level+2), makeItem(null, 'rare', state.level+2));
    audio.playItemUse(5);
  }
  if (tier==='rare') audio.playItemUse(3);
  showLootBanner('\uE112 VAULT OPENED! Check Inventory [I]', 'text-amber-300');
  updateHUD(); saveGame();
}

export function getSellValue(it) {
  if (it.rarity==='unique' && !currencyOpen(state, 'chaos')) return { cur:'alchemy', amt:2, gold:150, label:'2 \uE13C + 150 \uE108' };
  if (it.rarity==='unique') return { cur:'chaos', amt:2, gold:150, label:'2 \uE13C + 150 \uE108' };
  if (it.rarity==='rare')   return { cur:'alchemy', amt:1, gold:80, label:'1 \uE13C + 80 \uE108' };
  if (it.rarity==='magic')  return { cur:'transmute', amt:1, gold:40, label:'1 \uE113 + 40 \uE108' };
  return { cur:'gold', amt:0, gold:25, label:'25 \uE108' };
}

export function sellItem(idx) {
  const it = state.inventory[idx]; if (!it) return;
  if (it.locked) {
    showLootBanner(`\uE103 ${it.name} is locked! Unlock it first to sell.`, 'text-amber-300');
    return;
  }
  runtime.vaalConfirmPending = false;
  runtime.hinekoraSelectedOrb = null;
  if (runtime.craftTarget?.loc === 'inv') {
    runtime.craftTarget = null;
    runtime.craftOpen = false;
  }
  const v = getSellValue(it); state.currencies.gold += v.gold;
  if (v.amt > 0) state.currencies[v.cur] = (state.currencies[v.cur]||0) + v.amt;
  state.inventory.splice(idx, 1);
  audio.playItemUse(0); hideTooltip(); updateHUD(); renderVendorModal(); saveGame();
}

export function bulkSell(mode) {
  let sold = 0;
  let skippedLocked = 0;
  let totalGold = 0;
  const curTotals: Record<string, number> = {};
  for (let i = state.inventory.length - 1; i >= 0; i--) {
    const it = state.inventory[i];
    if (!it) continue;
    const r = it.rarity;
    const matches = (mode === 'magic' && r === 'magic')
      || (mode === 'rare' && r === 'rare')
      || (mode === 'non-unique' && r !== 'unique')
      || (mode === 'unique' && r === 'unique');
    if (!matches) continue;
    if (it.locked) {
      skippedLocked++;
      continue;
    }
    const v = getSellValue(it);
    state.currencies.gold += v.gold;
    totalGold += v.gold;
    if (v.amt > 0) {
      state.currencies[v.cur] = (state.currencies[v.cur] || 0) + v.amt;
      curTotals[v.cur] = (curTotals[v.cur] || 0) + v.amt;
    }
    state.inventory.splice(i, 1);
    sold++;
  }
  if (sold > 0) {
    runtime.vaalConfirmPending = false;
    runtime.hinekoraSelectedOrb = null;
    if (runtime.craftTarget?.loc === 'inv') {
      runtime.craftTarget = null;
      runtime.craftOpen = false;
    }
    audio.playItemUse(0);
    hideTooltip();
    updateHUD();
    renderVendorModal();
    saveGame();
    const rewardParts = Object.entries(curTotals)
      .map(([cid, amt]) => `+${amt} ${CURRENCIES[cid]?.icon || cid}`);
    if (totalGold > 0) rewardParts.push(`+${totalGold} \uE108`);
    const rewardSummary = rewardParts.join(' ');
    const skipTxt = skippedLocked > 0 ? ` • ${skippedLocked} locked skipped` : '';
    showLootBanner(`Sold ${sold} item${sold === 1 ? '' : 's'} (${rewardSummary})${skipTxt}`, 'text-emerald-300');
  } else if (skippedLocked > 0) {
    showLootBanner(`\uE103 Skipped ${skippedLocked} locked item${skippedLocked === 1 ? '' : 's'} — unlock to quick-sell.`, 'text-amber-300');
  } else {
    showLootBanner('No matching items to sell.', 'text-slate-300');
  }
}
