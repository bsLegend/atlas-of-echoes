// The map items beside the Map Device and in the Maps tab of the backpack.
import { LAYOUT_LABELS } from '../../data/biomes';
import { CURRENCIES } from '../../data/currencies';
import { DELIRIUM_ORBS } from '../../data/leagues';
import { MAX_MAP_TIER, computeMapTotals, mapPortals } from '../../data/mapMods';
import { audio } from '../../render/audio';
import { MAP_ORBS, UPCYCLE_COST, autoUpcycle, craftMapItem, findMap, isPlainMap, mapBiome, mapCraftError, mapJuice, mapName, selectedMap, sortedMaps, upcycleFodder, upcycleMaps } from '../../state/maps';
import { saveGame } from '../../state/save';
import { runtime, state } from '../../state/store';
import type { MapItem } from '../../types';
import { updateHUD } from '../hud';
import { escapeHtml, hideTooltip, positionTooltip } from '../tooltip';
import { openConfirmPopup } from './confirmPopup';
import { renderInvModal } from './invModal';
import { renderMapModal } from './mapModal';

const FILTERS = ['all', 'normal', 'magic', 'rare', 'corrupted'];
let filter = 'all', tier = 0, search = '';
let notice = '';

/** Every word has to match. `t5` finds exactly that tier, anything else searches the text of the map. */
function matches(map: MapItem, words: string[]) {
  const { layoutArchetype, boss } = mapBiome(map);
  const text = [mapName(map), LAYOUT_LABELS[layoutArchetype], boss, map.rarity, map.corrupted ? 'corrupted' : '', map.locked ? 'locked' : '',
    map.vaalImplicit?.text, ...map.mods.map(m => m.text), ...(map.deliriumRewards?.length ? ['delirious', ...map.deliriumRewards] : [])].join(' ').toLowerCase();
  return words.every(word => /^t\d+$/.test(word) ? word === 't' + map.tier : text.includes(word));
}

export function shownMaps() {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return sortedMaps().filter(m => (filter === 'all' || (filter === 'corrupted' ? m.corrupted : m.rarity === filter)) &&
    (!tier || m.tier === tier) && matches(m, words));
}

/** Search field and tier list. Typing redraws only the maps, so the field keeps its cursor. */
function finder() {
  const counts = new Map<number, number>(tier ? [[tier, 0]] : []);
  for (const m of state.maps) counts.set(m.tier, (counts.get(m.tier) || 0) + 1);
  const tiers = [...counts].sort(([a], [b]) => b - a);
  return `<div class="map-finder"><input data-input="map-search" type="search" class="roster-field" aria-label="Search maps" placeholder="Search name, boss or modifier" value="${escapeHtml(search)}">
    <select class="roster-field" data-change="map-tier" aria-label="Map tier"><option value="0">All tiers</option>${tiers.map(([t, n]) =>
      `<option value="${t}" ${t === tier ? 'selected' : ''}>T${t} (${n})</option>`).join('')}</select></div>`;
}

const pills = () => finder() + `<div class="echo-pills">${FILTERS.map(id =>
  `<button class="tl-tab ${filter === id ? 'tl-tab-active' : ''}" data-action="map-filter" data-arg="${id}" aria-pressed="${filter === id}">${id[0].toUpperCase() + id.slice(1)}</button>`).join('')}</div>`;

/** One button per tier that has enough maps to trade up. */
function upcycleStrip() {
  const tiers = Array.from({ length: MAX_MAP_TIER - 1 }, (_, i) => i + 1).filter(t => upcycleFodder(t));
  return `<div class="map-upcycle"><b>Upcycle ${UPCYCLE_COST} maps</b>
    <button class="arpg-btn ${state.autoUpcycle ? 'auto-on' : ''}" data-action="map-auto-upcycle" aria-pressed="${state.autoUpcycle}" title="Upcycles maps by itself, now and on every pickup, up to your highest unlocked tier (T${state.maxTierUnlocked}). Uses only Normal maps without extras unless Special is on. Never uses locked maps or the selected one.">Auto: ${state.autoUpcycle ? 'ON' : 'OFF'}</button>
    <button class="arpg-btn ${state.autoUpcycleSpecial ? 'auto-on' : ''}" data-action="map-auto-special" aria-pressed="${state.autoUpcycleSpecial}" title="Auto also uses Magic, Rare, corrupted and delirious maps, the least rewarding first.">Special: ${state.autoUpcycleSpecial ? 'ON' : 'OFF'}</button>${tiers.map(tier =>
    `<button class="arpg-btn" data-action="map-upcycle" data-arg="${tier}" title="Turn ${UPCYCLE_COST} T${tier} maps into one Normal T${tier + 1} map. Uses the least rewarding maps first and never a locked one.">T${tier} → T${tier + 1}</button>`).join('')
    || `<span>${UPCYCLE_COST} unlocked maps of one tier make one of the next.</span>`}</div>`;
}

export function mapCraftStrip(map: MapItem | null) {
  const button = (orb: string, label: string) => {
    const error = mapCraftError(map, orb), cur = CURRENCIES[orb];
    return `<button class="arpg-btn" data-action="craft-map" data-arg="${orb}" title="${cur.name}${error ? ' · ' + error : ''}" ${error ? 'disabled' : ''}>
      <span style="color:${cur.color}">${cur.icon}</span> ${label} <small>${state.currencies[orb] || 0}</small></button>`;
  };
  return `<div class="echo-orbs map-orbs">${MAP_ORBS.map(orb => button(orb, CURRENCIES[orb].name.replace('Orb of ', '').replace(' Orb', ''))).join('')}</div>
    <div class="echo-orbs mist-orbs">${Object.entries(DELIRIUM_ORBS).map(([orb, label]) => button(orb, label.split(' ')[0])).join('')}</div>`;
}

export function mapModRows(map: MapItem) {
  const mist = map.deliriumRewards?.length ? `<div class="text-purple-200">\uE10E ${map.deliriousPct}% Delirious · ${map.deliriumRewards.join(', ')}</div>` : '';
  return (map.vaalImplicit ? `<div class="text-red-300 font-semibold">\uE138 ${map.vaalImplicit.text}</div>` : '') +
    map.mods.map(m => `<div class="${m.sealed ? 'text-rose-300' : 'text-amber-200'}">• ${m.text}</div>`).join('') + mist ||
    '<div class="text-slate-400">No modifiers. Craft the map with orbs.</div>';
}

export const mapTotalsText = (map: MapItem) => {
  const t = computeMapTotals(map.mods, map.vaalImplicit), n = mapPortals(map.mods);
  return `IIQ +${t.iiq}% · IIR +${t.iir}% · Pack +${t.pack}% · ${n} portal${n > 1 ? 's' : ''}`;
};

const label = (map: MapItem) => `Tier ${map.tier} ${mapName(map)}, ${map.rarity}${map.corrupted ? ', corrupted' : ''}${map.locked ? ', locked' : ''}, juice +${mapJuice(map)}%`;

/** The bag beside the Map Device. Hover for details, click to put the map into the device. */
export function renderMapBag() {
  document.getElementById('mapBagPills').innerHTML = pills();
  document.getElementById('mapBagUpcycle').innerHTML = upcycleStrip();
  drawBag();
}

const noMatch = (maps: MapItem[]) => !maps.length && state.maps.length ? '<p class="map-none">No map matches your search.</p>' : '';

function drawBag() {
  const maps = shownMaps(), all = state.maps.length;
  document.getElementById('mapBagCount').textContent = maps.length === all ? String(all) : maps.length + ' of ' + all;
  document.getElementById('mapBagGrid').innerHTML = noMatch(maps) + maps.map(map => `
    <button class="echo-cell map-cell rarity-${map.rarity} ${map.corrupted ? 'corrupted' : ''}" data-action="map-select" data-arg="${map.uid}" data-tip="map" data-uid="${map.uid}"
      aria-pressed="${map.uid === state.selectedMapUid}" aria-label="${label(map)}" style="--area:${mapBiome(map).accent}">
      <b>T${map.tier}</b><small>+${mapJuice(map)}%</small>${map.locked ? '<i>\uE103</i>' : ''}</button>`).join('') +
    '<div class="empty-cell" aria-hidden="true"></div>'.repeat(Math.max(0, 30 - maps.length));
}

/** The Maps tab of the backpack. */
export function renderMapInventory() {
  const chosen = selectedMap();
  document.getElementById('invCount').textContent = String(state.maps.length);
  document.getElementById('invCap').textContent = '∞';
  document.getElementById('gemQueue').innerHTML = pills() + upcycleStrip() + mapCraftStrip(chosen) +
    `<p class="echo-notice" role="status">${chosen ? `<b class="rarity-${chosen.rarity}">T${chosen.tier} ${mapName(chosen)}</b> ${notice}` : notice || 'Select a map to craft it. Open it at the Map Device.'}</p>`;
  drawTab();
}

function drawTab() {
  const maps = shownMaps(), chosen = selectedMap();
  document.getElementById('invGrid').innerHTML = noMatch(maps) + maps.map(map => `
    <div class="echo-card map-card border rarity-${map.rarity} ${map.corrupted ? 'corrupted' : ''} ${map === chosen ? 'ring-1 ring-cyan-400' : ''}" data-tip="map" data-uid="${map.uid}" style="--area:${mapBiome(map).accent}">
      <button data-action="map-select" data-arg="${map.uid}" aria-pressed="${map === chosen}" aria-label="${label(map)}"><strong>T${map.tier}</strong><b>${mapName(map)}</b>
        <small title="Item Quantity + Item Rarity">Juice +${mapJuice(map)}%</small></button>
      <button class="arpg-btn" data-action="map-lock" data-arg="${map.uid}" title="${map.locked ? 'Unlock' : 'Lock against crafting, upcycling and use'}" aria-label="${map.locked ? 'Unlock' : 'Lock'} ${mapName(map)}" aria-pressed="${!!map.locked}">\uE103</button>
    </div>`).join('') + '<div class="empty-cell" aria-hidden="true"></div>'.repeat(Math.max(0, 20 - maps.length));
}

export const mapNotice = () => notice;

function refresh(focus?: string) {
  hideTooltip();
  if (runtime.modalOpen === 'inv') renderInvModal();
  else if (runtime.modalOpen === 'map') renderMapModal();
  // Rendering replaces the buttons. Keep the keyboard where it was.
  if (focus) document.querySelector<HTMLElement>(`#modal-${runtime.modalOpen} ${focus}`)?.focus({ preventScroll: true });
}

export function selectMap(uid: string) {
  if (!findMap(uid)) return;
  state.selectedMapUid = uid;
  notice = '';
  saveGame();
  refresh(`[data-action="map-select"][data-arg="${uid}"]`);
}

export function setMapFilter(id: string) {
  filter = id;
  refresh(`[data-action="map-filter"][data-arg="${id}"]`);
}

export function setMapTier(value: number) {
  tier = value;
  refresh('[data-change="map-tier"]');
}

export function searchMaps(text: string) {
  search = text;
  hideTooltip();
  if (runtime.modalOpen === 'inv') drawTab();
  else if (runtime.modalOpen === 'map') drawBag();
}

export function toggleMapLock(uid: string) {
  const map = findMap(uid);
  if (!map) return;
  map.locked = !map.locked;
  saveGame();
  refresh(`[data-action="map-lock"][data-arg="${uid}"]`);
}

export function craftMap(orb: string) {
  const result = craftMapItem(selectedMap(), orb);
  if (!result) return false;
  notice = result;
  audio.playItemUse(CURRENCIES[orb].tier);
  updateHUD();
  saveGame();
  refresh(`[data-action="craft-map"][data-arg="${orb}"]`);
  return true;
}

export function upcycle(tier: number) {
  const used = upcycleFodder(tier);
  if (!used) return;
  const run = () => {
    const map = upcycleMaps(tier);
    if (!map) return;
    notice = `Upcycled into a T${map.tier} ${mapName(map)}`;
    audio.playItemUse(3);
    saveGame();
    refresh(`[data-action="map-upcycle"][data-arg="${tier}"]`);
  };
  const crafted = used.filter(m => !isPlainMap(m));
  if (!crafted.length) return run();
  openConfirmPopup({ title: 'Upcycle crafted maps?', danger: true, onConfirm: run,
    message: `This also uses ${crafted.map(m => `a ${m.corrupted ? 'corrupted ' : ''}${m.rarity} T${m.tier} ${mapName(m)}`).join(' and ')}. Lock a map to keep it.` });
}

export function toggleAutoUpcycle(key: 'autoUpcycle' | 'autoUpcycleSpecial') {
  const other = key === 'autoUpcycle' ? 'autoUpcycleSpecial' : 'autoUpcycle';
  if (state[key] || !state[other]) return flipAuto(key);
  openConfirmPopup({ title: 'Auto upcycle special maps?', danger: true, onConfirm: () => flipAuto(key),
    message: 'Magic, Rare, corrupted and delirious maps are then used without asking, starting now. Lock a map to keep it.' });
}

function flipAuto(key: 'autoUpcycle' | 'autoUpcycleSpecial') {
  state[key] = !state[key];
  const made = autoUpcycle();
  notice = made.length ? 'Upcycled into ' + made.map(m => `T${m.tier} ${mapName(m)}`).join(', ') : '';
  if (made.length) audio.playItemUse(3);
  saveGame();
  refresh(`[data-action="${key === 'autoUpcycle' ? 'map-auto-upcycle' : 'map-auto-special'}"]`);
}

export function showMapTooltip(e: MouseEvent, uid: string) {
  const map = findMap(uid);
  if (!map) return;
  const biome = mapBiome(map), box = document.getElementById('itemTooltip');
  box.innerHTML = `<div class="poe-card poe-card-${map.rarity} w-80"><div class="poe-hdr poe-hdr-${map.rarity}"><div class="font-arpg font-bold">${mapName(map)}</div></div>
    <div class="p-3"><div class="text-[11px] text-slate-400">Tier ${map.tier} · ${map.rarity}${map.corrupted ? ' · <span class="text-red-400">Corrupted</span>' : ''}${map.locked ? ' · Locked' : ''}</div>
    <div class="text-[11px] text-slate-300">${LAYOUT_LABELS[biome.layoutArchetype]} · Boss: ${biome.boss}</div>
    <div class="space-y-1 my-2 text-xs">${mapModRows(map)}</div>
    <div class="text-xs text-emerald-300">${mapTotalsText(map)}</div></div></div>`;
  box.classList.remove('hidden');
  positionTooltip(e);
}
