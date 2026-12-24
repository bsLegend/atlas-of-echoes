import { STASH_SIZE } from '../../data/constants';
import { inventoryCapacity } from '../../engine/ascendancy';
import { getDisplaySlotName, getItemIconHtml } from '../../state/items';
import { saveGame } from '../../state/save';
import { moveToStash, stashAll, takeFromStash } from '../../state/stash';
import { state } from '../../state/store';
import type { Item } from '../../types';
import { hideTooltip } from '../tooltip';

function cells(items: Item[], size: number, from: 'stash' | 'bag') {
  const cards = items.map((it, i) => `<button data-action="stash-move" data-arg="${from}" data-idx="${i}" class="rarity-${it.rarity}"
      data-tip="${from === 'stash' ? 'item-stash' : 'item-inv'}" data-hint="Click to store">
      ${getItemIconHtml(it, 'w-10 h-10 shrink-0')}
      <span class="min-w-0"><small class="block text-[9px] uppercase text-slate-400">${getDisplaySlotName(it.slot)} • iLvl ${it.ilvl || 1}</small><b>${it.name}</b></span>
    </button>`);
  return cards.join('') + '<div class="empty-cell" aria-hidden="true"></div>'.repeat(Math.max(0, size - items.length));
}

export function renderStash() {
  const capacity = inventoryCapacity();
  document.getElementById('stashGrid').innerHTML = cells(state.stash, STASH_SIZE, 'stash');
  document.getElementById('stashBag').innerHTML = cells(state.inventory, capacity, 'bag');
  document.getElementById('stashCount').textContent = state.stash.length + '/' + STASH_SIZE;
  document.getElementById('stashBagCount').textContent = state.inventory.length + '/' + capacity;
  document.getElementById('stashNote').textContent = 'Click an item to move it.';
}

function changed(note: string) {
  hideTooltip();
  renderStash();
  saveGame();
  if (note) document.getElementById('stashNote').textContent = note;
}

export function moveItem(from: string, index: number) {
  const stored = from === 'stash', error = stored ? takeFromStash(state, index) : moveToStash(state, index);
  changed(error);
  // Rebuilding the list drops the focus, so hand it to the item that moved up.
  const list = document.querySelectorAll<HTMLElement>((stored ? '#stashGrid' : '#stashBag') + ' button');
  list[Math.min(index, list.length - 1)]?.focus({ preventScroll: true });
}

export function storeAll() {
  const moved = stashAll(state);
  changed(moved ? moved + (moved === 1 ? ' item stored.' : ' items stored.') : 'There is nothing to store, or the stash is full.');
}
