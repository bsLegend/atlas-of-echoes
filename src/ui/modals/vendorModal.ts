import { CURRENCIES } from '../../data/currencies';

import { UNIQUES } from '../../data/uniques';

import { audio } from '../../render/audio';

import { getItemIconHtml, makeItem } from '../../state/items';

import { saveGame } from '../../state/save';

import { runtime, state } from '../../state/store';

import { showLootBanner, updateHUD } from '../hud';

import { hideTooltip } from '../tooltip';



export function setVendorTab(t) {
  document.getElementById('vendorBuyView').classList.toggle('hidden', t !== 'buy');
  document.getElementById('vendorSellView').classList.toggle('hidden', t !== 'sell');
  renderVendorModal();
}

export function rollShopStock(paid) {
  if (paid) { if (state.currencies.gold < 100) return; state.currencies.gold -= 100; }
  state.shopStock = [];
  for (let i=0; i<6; i++) {
    const r = (i === 5 && Math.random() < 0.45) ? 'unique' : i >= 3 ? 'rare' : 'magic';
    const item = makeItem(null, r, state.level, 0);
    if (item.rarity === 'unique' && item.utier === 0) {
      const t2 = UNIQUES.find(u => u.utier >= 2 && u.slot === item.slot) || UNIQUES.find(u => u.utier === 3);
      if (t2) { item.name = t2.name; item.utier = t2.utier; item.fx = t2.fx; item.affix = t2.affix; }
    }
    const cost = r==='unique' ? { cur:'exalted', amt:3 } : r==='rare' ? { cur:'chaos', amt:2 } : { cur:'gold', amt:120 };
    state.shopStock.push({ item, cost });
  }
  updateHUD(); if (runtime.modalOpen==='vendor') renderVendorModal(); saveGame();
}

export function renderVendorModal() {
  document.getElementById('vendorStockGrid').innerHTML = state.shopStock.map((s, idx) => `
    <div data-tip="item-shop" data-idx="${idx}" class="bg-black/55 border rounded-lg p-2.5 flex flex-col justify-between rarity-${s.item.rarity}">
      <div class="flex items-center gap-2">
        ${getItemIconHtml(s.item, 'w-10 h-10')}
        <div class="min-w-0 flex-1">
          <div class="text-[9px] uppercase text-slate-400">${s.item.slot} • iLvl ${s.item.ilvl}</div>
          <div class="font-bold text-xs truncate">${s.item.name}</div>
        </div>
      </div>
      <button data-action="buy-shop-item" data-idx="${idx}" class="mt-2 arpg-btn rounded py-1 text-[11px] font-semibold text-amber-200">
        Buy: ${s.cost.amt} ${CURRENCIES[s.cost.cur].icon}
      </button>
    </div>`).join('');
  document.getElementById('vendorSellGrid').innerHTML = state.inventory.length
    ? state.inventory.map((it, idx) => {
      const val = getSellValue(it);
      return `<button data-action="sell-item" data-idx="${idx}" data-tip="item-inv" data-hint="Click to Sell" class="text-left bg-black/55 border rounded-lg p-2 text-xs rarity-${it.rarity} flex items-center gap-2">
        ${getItemIconHtml(it, 'w-9 h-9')}
        <div class="min-w-0 flex-1">
          <div class="font-semibold truncate">${it.name}</div>
          <div class="text-[10px] text-emerald-300 mt-0.5">Sell: ${val.label}</div>
        </div>
      </button>`;
    }).join('')
    : '<div class="col-span-full text-xs text-slate-500 italic py-6 text-center">No items in backpack.</div>';
}

export function buyShopItem(idx) {
  const e = state.shopStock[idx];
  if (!e || state.inventory.length >= 40 || (state.currencies[e.cost.cur]||0) < e.cost.amt) return;
  state.currencies[e.cost.cur] -= e.cost.amt; state.inventory.push(e.item); state.shopStock.splice(idx, 1);
  hideTooltip(); audio.playDrop(2); updateHUD(); renderVendorModal(); saveGame();
}

export function buyVault(tier) {
  const cost = tier==='divine' ? {c:'divine',a:1} : tier==='unique' ? {c:'exalted',a:1} : {c:'chaos',a:2};
  if ((state.currencies[cost.c]||0) < cost.a || state.inventory.length >= 37) return;
  state.currencies[cost.c] -= cost.a;
  if (tier==='rare') state.inventory.push(makeItem(null, 'rare', state.level+1));
  else if (tier==='unique') {
    const u = makeItem(null, 'unique', state.level+2, 0.5);
    state.inventory.push(u);
    audio.playDrop(4, u.utier);
  } else {
    const u = makeItem(null, 'unique', state.level+3, 1.8);
    state.inventory.push(u, makeItem(null, 'rare', state.level+2), makeItem(null, 'rare', state.level+2));
    audio.playDrop(5, u.utier);
  }
  if (tier==='rare') audio.playDrop(3, null);
  showLootBanner('📦 VAULT OPENED! Check Inventory [I]', 'text-amber-300');
  updateHUD(); saveGame();
}

export function getSellValue(it) {
  if (it.rarity==='unique') return { cur:'chaos', amt:2, gold:150, label:'2 🟡 + 150 🪙' };
  if (it.rarity==='rare')   return { cur:'alchemy', amt:1, gold:80, label:'1 🟠 + 80 🪙' };
  if (it.rarity==='magic')  return { cur:'transmute', amt:1, gold:40, label:'1 🔷 + 40 🪙' };
  return { cur:'gold', amt:0, gold:25, label:'25 🪙' };
}

export function sellItem(idx) {
  const it = state.inventory[idx]; if (!it) return;
  runtime.vaalConfirmPending = false;
  runtime.hinekoraSelectedOrb = null;
  const v = getSellValue(it); state.currencies.gold += v.gold;
  if (v.amt > 0) state.currencies[v.cur] = (state.currencies[v.cur]||0) + v.amt;
  state.inventory.splice(idx, 1);
  audio.playDrop(0); hideTooltip(); updateHUD(); renderVendorModal(); saveGame();
}

export function bulkSell(mode) {
  let sold = 0;
  for (let i=state.inventory.length-1; i>=0; i--) {
    const r = state.inventory[i].rarity;
    if ((mode==='magic'&&r==='magic') || (mode==='non-unique'&&r!=='unique')) { sellItem(i); sold++; }
  }
  if (sold > 0) showLootBanner(`Sold ${sold} items!`, 'text-emerald-300');
}
