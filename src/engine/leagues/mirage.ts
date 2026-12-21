import { keyHints } from '../../ui/keyHints';
import { runtime } from '../../state/store';
import { Engine3D } from '../../render/engine3d';
import { showLootBanner, updateHUD } from '../../ui/hud';
import { closeModal, openModal } from '../../ui/modals/modalManager';
import { populateMap } from '../mapGen';
import { bankGroundLoot } from '../loot';
import { rebuildSpatial } from '../spatial';
import type { Enemy } from '../../types';

function refresh() {
  runtime.projectiles = [];
  runtime.enemyProjs = [];
  runtime.effects = [];
  runtime.particles = [];
  runtime.floaters = [];
  runtime.pendingEchoCasts = [];
  runtime.pendingBarrageShots = [];
  runtime.phantasms = [];
  runtime.storm = runtime.crawler = undefined;
  runtime.consecratedZones = [];
  runtime.hoveredStrongboxId = null;
  runtime.targetEnemy = null;
  runtime._castHits = new Map();
  runtime.mouse.left = runtime.mouse.right = false;
  document.getElementById('btnPortal').title = keyHints(runtime.mirage ? 'Leave Mirage [T]' : 'Town Portal [T]');
  document.getElementById('hudMapPack').textContent = 'Pack: +' + runtime.mapStats.pack + '%';
  document.getElementById('leagueHudPill').classList.add('hidden');
  rebuildSpatial();
  if (Engine3D.active) Engine3D.rebuildLevel();
  updateHUD();
}

export function enterMirage() {
  const entry = runtime.leagues.mirage;
  if (!entry || runtime.savedParentMap || runtime.modalOpen !== 'mirage') return;
  closeModal();
  const { player, leagues, enemies, totalMapMobs, props, hazards, explored, chunks, groundLoot,
    portalPos, ritual, shrines, strongboxes, mapStats, mapBlessedPets, mapCompleted } = runtime;
  delete leagues.mirage;
  runtime.savedParentMap = {
    world:{ leagues, enemies, totalMapMobs, props, hazards, explored, chunks, groundLoot,
      portalPos, ritual, shrines, strongboxes, mapStats, mapBlessedPets, mapCompleted },
    x:player.x, y:player.y, title:document.getElementById('zoneTitle').textContent,
    sub:document.getElementById('zoneSub').textContent
  };
  const { wish, layout } = entry;
  runtime.mirage = { x:0, y:0, wish, guards:new Set(), souls:0 };
  // Collision, map modifiers, tier and player resources stay live.
  Object.assign(runtime, { enemies:[], props:[], hazards:[], explored:new Uint8Array(explored.length),
    chunks:new Map(), groundLoot:[], portalPos:null, shrines:[], strongboxes:[], mapCompleted:false,
    mapStats:{ ...mapStats, pack:mapStats.pack + (wish === 'size' ? 20 : 0) } });
  player.x = entry.x;
  player.y = entry.y;
  populateMap(layout, {}, entry.encounters);
  runtime.totalMapMobs = runtime.enemies.length;
  document.getElementById('zoneTitle').textContent = 'Mirage · ' + runtime.biome.name;
  document.getElementById('zoneSub').textContent = 'Find the djinn and defeat its wardens';
  refresh();
}

export function onMirageKill(enemy: Enemy) {
  const run = runtime.mirage;
  if (!run) return;
  if (run.wish === 'souls') run.souls = Math.min(45, run.souls + 1);
  if (!run.guards.delete(enemy) || run.guards.size) return;
  runtime.mapCompleted = true;
  document.getElementById('zoneSub').textContent = 'Mirage complete';
  showLootBanner('Djinn freed · Return portal opened', 'text-cyan-200');
}

export function exitMirage() {
  const parent = runtime.savedParentMap;
  if (!runtime.mirage || !parent) return;
  bankGroundLoot();
  Object.assign(runtime, parent.world);
  runtime.player.x = parent.x;
  runtime.player.y = parent.y;
  runtime.mirage = null;
  runtime.savedParentMap = null;
  document.getElementById('zoneTitle').textContent = parent.title;
  document.getElementById('zoneSub').textContent = parent.sub;
  refresh();
}

export function interactMirage(click?: { x:number; y:number }) {
  const marker = runtime.mirage || runtime.leagues?.mirage;
  if (!marker || runtime.mode !== 'map' || runtime.mirage?.guards.size) return false;
  if (click && Math.hypot(click.x-marker.x, click.y-marker.y) > 65) return false;
  if (Math.hypot(runtime.player.x-marker.x, runtime.player.y-marker.y) > 130) return false;
  if (runtime.mirage) exitMirage();
  else if (!runtime.savedParentMap) openModal('mirage');
  else return false;
  return true;
}
