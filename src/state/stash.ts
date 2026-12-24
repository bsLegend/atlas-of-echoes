import { STASH_SIZE } from '../data/constants';
import { inventoryCapacity } from '../engine/ascendancy';
import type { SaveState } from '../types';

/** Moves one item between backpack and stash. Returns why it stays, or an empty string. */
export function moveToStash(save: SaveState, index: number) {
  if (!save.inventory[index]) return 'That item is gone.';
  if (save.stash.length >= STASH_SIZE) return 'Your stash is full.';
  save.stash.push(...save.inventory.splice(index, 1));
  return '';
}

export function takeFromStash(save: SaveState, index: number) {
  if (!save.stash[index]) return 'That item is gone.';
  if (save.inventory.length >= inventoryCapacity()) return 'Your backpack is full.';
  save.inventory.push(...save.stash.splice(index, 1));
  return '';
}

/** Stores every unlocked item that still fits and returns how many moved. */
export function stashAll(save: SaveState) {
  const moving = save.inventory.filter(it => !it.locked).slice(0, Math.max(0, STASH_SIZE - save.stash.length));
  save.stash.push(...moving);
  save.inventory = save.inventory.filter(it => !moving.includes(it));
  return moving.length;
}
