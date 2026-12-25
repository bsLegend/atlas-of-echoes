import { TILE_SIZE } from '../data/constants';
import { collectCard } from '../state/divination';
import { collectMedium, spaceError } from '../state/gems';
import { autoUpcycle, mapName } from '../state/maps';
import { saveGame } from '../state/save';
import { runtime, state } from '../state/store';
import { showLootBanner, updateHUD } from '../ui/hud';
import { inventoryCapacity } from './ascendancy';
import { passesLootFilter } from './loot';
import { spawnFloater } from './update';

/** Drops the magnet pulls in and that are collected by walking over them. */
export const isMagnetic = drop => drop.kind === 'currency' || drop.kind === 'card' || drop.kind === 'map';

export const PICKUP_RANGE = TILE_SIZE * 4;

// The drop the pickup key takes next. The renderer puts brackets around it.
export function nearestPickup() {
  if (!state.controls.pickup) return null;
  const { x, y } = runtime.player;
  let nearest = null, best = PICKUP_RANGE ** 2;
  for (const drop of runtime.groundLoot) {
    // The magnet already collects these within a larger radius.
    if (state.magnet !== false && isMagnetic(drop)) continue;
    const distance = (drop.x - x) ** 2 + (drop.y - y) ** 2;
    if (distance > best || !passesLootFilter(drop)) continue;
    best = distance;
    nearest = drop;
  }
  return nearest;
}

export function collectMap(drop) {
  const { x, y } = runtime.player;
  state.maps.push(drop.map);
  spawnFloater(x, y - 26, '+ ' + drop.label, drop.color, true);
  for (const map of autoUpcycle()) spawnFloater(x, y - 48, `Upcycled: T${map.tier} ${mapName(map)}`, '#c4b5fd', true);
}

// Returns why the drop has to stay on the ground, or an empty string once collected.
export function collectDrop(drop): string {
  const { x, y } = runtime.player;
  if (drop.kind === 'inverse') {
    for (let copy = 0; copy < drop.amt; copy++) {
      state.inverseImages.push({ wheelId:null, stats:{ ...drop.image.stats } });
    }
    showLootBanner(`Inverse Image ×${drop.amt} · Select a Mastery in the Passive Tree to socket it`, 'text-amber-300');
  } else if (drop.kind === 'deepecho') {
    // Deepechoes have their own tab and never fill the backpack.
    state.deepEchoes.inventory.push(drop.echo);
    spawnFloater(x, y - 26, '+ ' + drop.echo.name, drop.color, true);
  } else if (drop.kind === 'map') {
    collectMap(drop);
  } else if (drop.kind === 'card') {
    collectCard(drop.cardId, drop.amt);
    spawnFloater(x, y - 26, drop.label, drop.color, true);
  } else if (drop.kind === 'gem' || drop.kind === 'medium') {
    const error = drop.kind === 'gem' ? spaceError() : collectMedium(drop.gem);
    if (error) return error;
    if (drop.kind === 'gem') state.gemInventory.push(drop.gem);
    spawnFloater(x, y - 26, drop.label, drop.color || '#67e8f9', true);
  } else if (drop.kind === 'currency') {
    state.currencies[drop.curId] = (state.currencies[drop.curId] || 0) + drop.amt;
  } else {
    if (state.inventory.length >= inventoryCapacity()) return 'Your backpack is full.';
    // The tier is only a ground label. The backpack keeps the affixes it rolled.
    delete drop.item.lootTier;
    state.inventory.push(drop.item);
    spawnFloater(x, y - 26, `+ ${drop.item.name}`, '#facc15', false);
  }
  runtime.groundLoot.splice(runtime.groundLoot.indexOf(drop), 1);
  updateHUD();
  saveGame();
  return '';
}

export function pickUpNearest() {
  const drop = nearestPickup();
  const error = drop && collectDrop(drop);
  if (error) showLootBanner(error, 'text-rose-400');
}
