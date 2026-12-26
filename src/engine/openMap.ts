// The Atlas map whose portals are open: entering, leaving, dying in it, and the maps it drops.
import { Engine3D } from '../render/engine3d';
import { audio } from '../render/audio';
import { MAX_MAP_TIER, mapPortals } from '../data/mapMods';
import { createMap, findMap, mapBiome, mapName } from '../state/maps';
import { resetPlayerTempBuffs } from '../state/stats';
import { saveGame } from '../state/save';
import { runtime, state } from '../state/store';
import { recordDropFeed, showLootBanner, updateHUD } from '../ui/hud';
import type { MapItem } from '../types';
import { atlasOpen } from './campaign/progress';
import { exitAbyssalDepths } from './leagues/abyss';
import { exitMirage } from './leagues/mirage';
import { exitCentralVault } from './leagues/outlaw';
import { exitOverrealm } from './leagues/overrealm';
import { passesLootFilter } from './loot';
import { clearPlace, generateEndgameMap, readyPlayer, showMapPanel } from './mapGen';
import { rebuildSpatial } from './spatial';

const PORTAL_GRACE = 3;
export const portalText = (n: number) => `${n} portal${n === 1 ? '' : 's'} left`;
/** In the open map, or in a side area of it. */
export const inOpenMap = () => !!runtime.openMap && !runtime.openMap.place && runtime.mode === 'map';

// ---- Entering and leaving ----

/** Why the map cannot be opened, or an empty string. */
export function openMapError(map: MapItem | null) {
  if (!map) return 'Select a map first';
  if (runtime.mode !== 'hideout') return 'Return to the Sanctuary first';
  return map.locked ? 'Unlock this map first' : '';
}

/** Consumes the map, opens its portals and steps through the first one. */
export function openMapItem(uid: string | null) {
  const map = findMap(uid);
  if (!atlasOpen(state) || openMapError(map)) return false;
  state.maps = state.maps.filter(m => m !== map);
  if (state.selectedMapUid === map.uid) state.selectedMapUid = null;
  const maxPortals = mapPortals(map.mods);
  runtime.openMap = { item: map, portals: maxPortals - 1, maxPortals, place: null };
  const { rarity, corrupted, vaalImplicit, deliriousPct, deliriumRewards } = map;
  generateEndgameMap(mapBiome(map), map.tier, map.mods, { rarity, corrupted, vaalImplicit, deliriousPct, deliriumRewards });
  saveGame();
  return true;
}

const RUNNING = new Set(['open', 'closing', 'traveling', 'fighting', 'active', 'stasis', 'combat', 'detonating', 'escort', 'finale', 'choosing']);

/** Whether a league encounter without its own area is under way. Permanent fog belongs to the map itself. */
export function encounterRunning() {
  const { breaches, abysses, rituals, legions, expeditions, afterlights, outlaws, delirium, arcana } = runtime.leagues;
  return [breaches, abysses, rituals, legions, expeditions, afterlights, outlaws].some(list => list?.some(e => RUNNING.has(e.state)))
    || delirium?.mode === 'mirror' && delirium.state === 'active'
    || !!arcana?.trials.some(t => t.time >= 0 && !t.done)
    || runtime.strongboxes.some(b => b.state === 'ambush');
}

/** Called before the hideout replaces the world. Everything in the map waits, timers included, until the player returns. */
export function suspendOpenMap() {
  const open = runtime.openMap;
  if (!open || !inOpenMap()) return;
  if (!open.portals) {
    runtime.openMap = null;
    return;
  }
  const { biome, mapSeed, mapTier, monsterLevel, mapMods, mapStats, mapTime, mapCompleted, mapCorrupted, mapVaalImplicit, mapRarity,
    mapW, mapH, mapFeatures, grid, explored, chunks, enemies, totalMapMobs, props, hazards, groundLoot, portalPos, leagues, ritual,
    shrines, strongboxes, mapBlessedPets, player } = runtime;
  const encounter = encounterRunning();
  open.place = {
    world: { biome, mapSeed, mapTier, monsterLevel, mapMods, mapStats, mapTime, mapCompleted, mapCorrupted, mapVaalImplicit, mapRarity,
      mapW, mapH, mapFeatures, grid, explored, chunks, enemies, totalMapMobs, props, hazards, groundLoot, portalPos, leagues, ritual,
      shrines, strongboxes, mapBlessedPets },
    title: document.getElementById('zoneTitle').textContent,
    sub: document.getElementById('zoneSub').textContent,
    encounter, at: encounter || player.hp > 0 ? { x: player.x, y: player.y } : null
  };
  // The hideout clears the chunk cache in place, so it needs its own.
  runtime.chunks = new Map();
}

/** Returns to the open map through one of its portals. */
export function reenterMap() {
  const open = runtime.openMap;
  if (!open?.place || open.portals < 1 || runtime.mode !== 'hideout') return false;
  const { world, title, sub, at, encounter } = open.place;
  open.portals--;
  open.place = null;
  clearPlace();
  Object.assign(runtime, world);
  const { player } = runtime;
  // The portal opens where the player stands. It replaces the one they first came through.
  if (at) runtime.portalPos = { x: at.x, y: at.y - 68 };
  player.x = runtime.portalPos.x;
  player.y = runtime.portalPos.y + 68;
  runtime.effects.push({ type: 'nova', ...runtime.portalPos, r: 130, life: .7, maxLife: .7, color: '#93c5fd' });
  resetPlayerTempBuffs();
  readyPlayer();
  runtime.portalGrace = PORTAL_GRACE;
  document.getElementById('zoneTitle').textContent = title;
  document.getElementById('zoneSub').textContent = sub;
  showMapPanel();
  rebuildSpatial();
  if (Engine3D.active) Engine3D.rebuildLevel();
  showLootBanner((encounter ? 'The encounter resumes · ' : '') + portalText(open.portals), 'text-cyan-300');
  updateHUD();
  return true;
}

// ---- Death in a side area ----

/** The side area of a map the player is in, or an empty string. A Vault opened in the hideout has no map to return to. */
export function sideAreaName() {
  if (runtime.inAbyssDepths) return 'Abyssal Depths';
  if (runtime.overrealm) return 'Overrealm';
  if (runtime.mirage) return 'Mirage';
  return runtime.inOutlawVault && runtime.savedParentMap?.mode === 'map' ? 'Central Vault' : '';
}

/**
 * Puts the player back at the entrance of the side area they died in. The area is gone, no map portal is used.
 * This waits for the start of the next tick, because the tick of the death may still be looping over the lists of the area.
 */
export function leaveDeadRealm() {
  const name = runtime.realmDeath;
  if (!name) return false;
  runtime.realmDeath = null;
  if (sideAreaName() === name) {
    // What was picked up is safe. What still lies in the area is lost, except in the Overrealm:
    // its loot moves to the door in the map, as after an ordinary exit.
    if (!runtime.overrealm) runtime.groundLoot = [];
    if (runtime.inAbyssDepths) exitAbyssalDepths();
    else if (runtime.overrealm) exitOverrealm();
    else if (runtime.mirage) exitMirage();
    else exitCentralVault();
  }
  resetPlayerTempBuffs();
  readyPlayer();
  runtime.portalGrace = PORTAL_GRACE;
  showLootBanner(`\uE109 SLAIN · ${name} is closed. You are back in your map.`, 'text-red-400');
  updateHUD();
  return true;
}

// ---- Drops ----

type Point = { x: number; y: number };
const COLORS = { normal: '#e2e8f0', magic: '#60a5fa', rare: '#facc15' };
/** Chance of a map from a Normal monster before Item Quantity, and the weight of the other rarities. */
const DROP_CHANCE = 0.0007;
const DROP_WEIGHT: Record<string, number> = { magic: 2, rare: 8 };
const BOSS_UPGRADE = 0.35;

export function dropMap({ x, y }: Point, tier: number, rarity?: string) {
  const roll = Math.random();
  const map = createMap(tier, rarity ?? (roll < .6 ? 'normal' : roll < .88 ? 'magic' : 'rare'));
  const a = Math.random() * 2 * Math.PI;
  const drop = { kind: 'map', map, amt: 1, label: `T${map.tier} ${mapName(map)}`, color: COLORS[map.rarity], tier: map.rarity === 'rare' ? 4 : 3,
    x, y, tx: x + 44 * Math.cos(a), ty: y + 44 * Math.sin(a), t: 0 };
  runtime.groundLoot.push(drop);
  recordDropFeed(drop);
  if (passesLootFilter(drop)) audio.playDrop(drop.tier);
  return map;
}

/** The last boss of the open map always pays for the next one. */
export function dropBossMap(at: Point) {
  if (inOpenMap()) dropMap(at, runtime.mapTier + Number(Math.random() < BOSS_UPGRADE));
}

/** `quantity` is the Item Quantity multiplier of the kill. */
export function rollMonsterMap(e: Point & { rarity?: string }, quantity: number) {
  if (!inOpenMap() || Math.random() >= DROP_CHANCE * (DROP_WEIGHT[e.rarity] || 1) * quantity) return;
  const roll = Math.random(), tier = Math.min(MAX_MAP_TIER, runtime.mapTier);
  dropMap(e, tier + (e.rarity === 'rare' && roll < .15 ? 1 : roll < .55 ? 0 : roll < .85 ? -1 : -2));
}
