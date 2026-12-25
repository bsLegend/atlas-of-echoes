import { ATLAS_QUESTS } from '../../data/atlasTree';

import { LAYOUT_LABELS } from '../../data/biomes';

import { MAX_PLAYER_LEVEL } from '../../data/constants';

import { computeMapTotals } from '../../data/mapMods';

import { RARITY_ORDER_MAP } from '../../engine/leagues/shared';

import { getTargetMonsters } from '../../engine/mapGen';

import { on } from '../../events';

import { calcPoeXpMultiplier, getDeathXpLossPct, getEffectiveXpMonsterLevel, reconcileAtlasPoints, saveGame } from '../../state/save';

import { runtime, state } from '../../state/store';

import { showLootBanner, updateHUD } from '../hud';

import { closeModal } from './modalManager';
import { openConfirmPopup } from './confirmPopup';
import { mapCraftStrip, mapModRows, mapNotice, mapTotalsText, renderMapBag } from './mapBag';
import { openMapError, openMapItem, portalText, reenterMap } from '../../engine/openMap';
import { createMap, mapBiome, mapName, selectedMap, sortedMaps } from '../../state/maps';
import { ATLAS_LOCKED, atlasOpen } from '../../engine/campaign/progress';
import { renderMapFracture } from './deepEchoModal';
import { enterSecretRealm } from '../../engine/leagues/secretRealm';
import { clearRift, diveIntoRift } from '../riftAnimation';

on('atlas-quests-updated', () => {
  if (runtime.modalOpen === 'map') renderMapAtlasQuests();
});

export function renderMapAtlasQuests() {
  if (!state) return;
  if (reconcileAtlasPoints(state) > 0) saveGame();
  const listEl = document.getElementById('mapAtlasQuestsList');
  const countEl = document.getElementById('mapAtlasQuestsCount');
  if (!listEl) return;

  const maxTier = Math.max(1, state.maxTierUnlocked || 1);
  const doneSet = new Set(state.completedAtlasQuests || []);
  const progObj = state.atlasQuestProgress || {};
  const cm = selectedMap() || { tier: 1, rarity: 'normal', corrupted: false };
  const cmRank = RARITY_ORDER_MAP[cm.rarity || 'normal'] ?? 0;

  let nextLockedTier: number | null = null;
  const availableUnfinished: Array<{ q: any; cur: number; matches: boolean }> = [];

  ATLAS_QUESTS.forEach(q => {
    if (doneSet.has(q.id)) return;
    const cur = q.kind === 'total_maps'
      ? Math.max(state.atlasMapsCompleted || 0, Math.floor(Number(progObj[q.id] || 0)))
      : Math.floor(Number(progObj[q.id] || 0));
    if (cur >= q.target) return;
    const reqTier = q.minTier || 1;
    if (reqTier > maxTier) {
      if (nextLockedTier === null || reqTier < nextLockedTier) nextLockedTier = reqTier;
      return;
    }
    const matches = q.kind === 'total_maps'
      ? true
      : ((cm.tier || 1) >= (q.minTier || 1)
        && cmRank >= (RARITY_ORDER_MAP[q.minRarity || 'normal'] ?? 0)
        && (!q.corrupted || !!cm.corrupted));
    availableUnfinished.push({ q, cur, matches });
  });

  availableUnfinished.sort((a, b) => Number(b.matches) - Number(a.matches));

  if (countEl) countEl.textContent = `${availableUnfinished.length} Active`;

  if (!availableUnfinished.length) {
    listEl.innerHTML = `<div class="rounded-lg bg-emerald-950/25 border border-emerald-500/35 p-3 text-center my-auto">
      <div class="text-xs font-semibold text-emerald-300">All available Atlas quests completed!</div>
      ${nextLockedTier ? `<div class="text-[10px] text-slate-400 mt-1">Unlock T${nextLockedTier} maps to reveal more quests.</div>` : ''}
    </div>`;
    return;
  }

  listEl.innerHTML = availableUnfinished.map(({ q, cur, matches }) => {
    const pct = Math.min(100, Math.round((cur / Math.max(1, q.target)) * 100));
    const qPts = q.pts || 1;
    return `<div class="rounded-lg p-2 border ${matches ? 'bg-amber-950/35 border-amber-400/70' : 'bg-black/45 border-slate-700/80'}">
      <div class="flex items-center justify-between gap-1.5 text-[10.5px]">
        <span class="font-bold text-amber-200 truncate">${q.title}</span>
        <div class="flex items-center gap-1 shrink-0">
          ${matches ? '<span class="px-1 py-0.5 rounded bg-emerald-950/80 border border-emerald-400/60 text-emerald-300 text-[9px] font-bold">✓ Ready</span>' : ''}
          <span class="font-mono text-[9.5px] text-amber-300">+${qPts} Pt${qPts > 1 ? 's' : ''}</span>
        </div>
      </div>
      <div class="text-[10px] text-slate-300/90 mt-0.5 leading-snug">${q.desc}</div>
      <div class="flex items-center gap-2 mt-1">
        <div class="flex-1 h-1.5 rounded-full bg-slate-900 overflow-hidden">
          <div class="h-full ${matches ? 'bg-emerald-400' : 'bg-amber-400'} transition-all" style="width:${pct}%"></div>
        </div>
        <span class="text-[9.5px] font-mono text-slate-300 shrink-0">${cur}/${q.target}</span>
      </div>
    </div>`;
  }).join('');
}



export function renderMapModal() {
  renderMapFracture();
  const home = runtime.mode === 'hideout', open = runtime.openMap?.place ? runtime.openMap : null;
  document.getElementById('riftButton').classList.toggle('hidden', !state.secretRealm?.seen || !home);
  // Nobody can run out of maps for good.
  if (home && !state.maps.length && !open) {
    state.maps.push(createMap(1));
    saveGame();
  }
  if (!selectedMap()) state.selectedMapUid = sortedMaps()[0]?.uid ?? null;
  const map = selectedMap();
  renderMapBag();

  const strip = document.getElementById('openMapStrip');
  strip.hidden = !open;
  if (open) {
    const { item, portals, maxPortals, place } = open;
    strip.innerHTML = `<span class="map-portals" aria-hidden="true">${'<i></i>'.repeat(portals)}${'<i class="spent"></i>'.repeat(maxPortals - portals)}</span>
      <span><b>T${item.tier} ${mapName(item)}</b> · ${portalText(portals)} · ${place.encounter ? 'An encounter is paused where you left it' : place.world.mapCompleted ? 'Boss defeated' : 'Boss alive'}</span>
      <button class="arpg-btn" data-action="map-enter" ${home ? '' : 'disabled'}>Enter portal</button>`;
  }

  document.getElementById('dialTier').textContent = map ? 'T' + map.tier : '–';
  document.getElementById('mapCraftNotice').textContent = mapNotice();
  document.getElementById('mapOrbs').innerHTML = mapCraftStrip(map);
  const badge = document.getElementById('mapRarityBadge'), name = document.getElementById('mapItemName');
  badge.className = `text-[11px] px-2 py-0.5 rounded border uppercase font-bold rarity-${map?.rarity ?? 'normal'}${map?.corrupted ? ' border-red-500/70 text-red-300' : ''}`;
  badge.textContent = map ? map.rarity + (map.corrupted ? ' • CORRUPTED' : '') : 'Empty';
  if (map) {
    const biome = mapBiome(map), totals = computeMapTotals(map.mods, map.vaalImplicit), maxed = state.level >= MAX_PLAYER_LEVEL;
    const { areaLvl, effMlvl } = getEffectiveXpMonsterLevel(state.level, map.tier, false);
    const xp = Math.round(calcPoeXpMultiplier(state.level, effMlvl) * 100);
    const tone = maxed ? 'text-amber-300' : xp >= 95 ? 'text-emerald-300' : xp >= 50 ? 'text-amber-300' : 'text-rose-300';
    name.textContent = `T${map.tier} ${mapName(map)}`;
    document.getElementById('mapAreaLine').textContent = `${LAYOUT_LABELS[biome.layoutArchetype]} · Boss: ${biome.boss}`;
    document.getElementById('mapMobEst').innerHTML = `Lv.${state.level + (map.tier - 1) * 2} • ~${getTargetMonsters(map.tier, totals.pack)} Mobs • <span class="${tone}">XP Eff: ${maxed ? 'MAX' : xp + '%'}</span> <span class="text-slate-400">(Area ${areaLvl}, Death -${Math.round(getDeathXpLossPct(state.level) * 100)}%)</span>`;
    document.getElementById('mapTotalsLine').textContent = mapTotalsText(map) +
      (totals.rareCorruptUniqChance > 0 ? ` · Rare Corrupted Uniques ${Math.round(totals.rareCorruptUniqChance * 100)}%` : '');
    document.getElementById('mapModList').innerHTML = mapModRows(map);
  } else {
    name.textContent = 'No map in the device';
    for (const id of ['mapAreaLine', 'mapMobEst', 'mapTotalsLine']) document.getElementById(id).textContent = '\u00a0';
    document.getElementById('mapModList').innerHTML = '<div class="text-slate-400">Map bosses always drop a map. Other monsters sometimes do.</div>';
  }
  const launch = document.querySelector<HTMLButtonElement>('#modal-map [data-action="launch-map"]'), error = openMapError(map);
  launch.disabled = !!error;
  launch.textContent = error ? error.toUpperCase() : 'OPEN MAP';
  renderMapAtlasQuests();
}

export function leaveRift() {
  clearRift();
  renderMapModal();
}

export function enterRift() {
  diveIntoRift(() => { if (enterSecretRealm()) closeModal(); });
}

export function launchSelectedMap() {
  if (!atlasOpen(state)) return showLootBanner(ATLAS_LOCKED, 'text-amber-300');
  const uid = state.selectedMapUid, open = runtime.openMap;
  if (openMapError(selectedMap())) return;
  const launch = () => {
    state.deepEchoes.starOpen = false;
    if (!openMapItem(uid)) return;
    updateHUD();
    closeModal();
  };
  // A finished map can be left behind without a question.
  if (!open || open.place?.world.mapCompleted) return launch();
  openConfirmPopup({ title: 'Close the open map?', danger: true, onConfirm: launch,
    message: `T${open.item.tier} ${mapName(open.item)} still has ${portalText(open.portals)} and its boss is alive. Opening another map closes it for good.` });
}

/** Steps back into the open map, from the Map Device or the death screen. */
export function enterMapPortal() {
  if (reenterMap()) closeModal();
}
