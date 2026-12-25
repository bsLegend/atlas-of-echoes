import { scatter } from './leagues/arcana';
import { inOpenMap, portalText, suspendOpenMap } from './openMap';
import { CHARTS } from '../data/campaign';
import { atlasOpen } from './campaign/progress';
import { collectReward } from './campaign/rewards';
import { keyHints } from '../ui/keyHints';
import type { Enemy, GeneratedLayout, MirageEncounters } from '../types';
import { SECRET_REALM_BOSSES, SECRET_REALM_LOOT } from '../data/secretRealm';
import { secretRealmStatus } from './leagues/secretRealm';
import { MIRAGE_CHANCE, rollWish } from '../data/mirage';
import { center as hideoutCenter, createLayout } from '../data/hideout';
import { mirrorPosition, prepareDelirium, updateDeliriumRadius } from './leagues/delirium';
import { spawnExiles } from './rogueExiles';
import { BOSS_SPACE, FOOTPRINTS, START_SPACE, footprint, reserveSlots, type Circle, type SlotKind, type Wants } from './encounterSlots';
import { generateLayout } from './layouts';
import { DEEP_ECHO_NODES, PINNACLE, deepEchoMapStats } from '../data/deepEchoes';
import { clearAwakening } from './leagues/deepEchoes';
import { populateDeepEcho } from './leagues/deepEchoNodes';
import { ATLAS_BASE_SPAWN_CHANCE } from '../data/atlasTree';

import { HIDEOUT_TILES, TILE_SIZE } from '../data/constants';

import { computeMonsterDamage, createEnemyAiFields, getMobArchetypeConfig, rareBossLifeMultiplier, rollPack } from '../data/enemyArchetypes';

import { computeMapTotals } from '../data/mapMods';

import { MAX_BREACH_RADIUS } from '../data/leagues';

import { rollRandomShrineId, rollStrongboxMods, rollStrongboxRarity, rollStrongboxTypeId } from '../data/mapEvents';

import { RARE_MODS, RARE_PREFIX, RARE_SUFFIX, RARE_TITLE } from '../data/rareMods';

import { createAfterlightProcession } from './leagues/afterlight';

import { createExpeditionSite } from './leagues/expedition';

import { createOutlawConvoy } from './leagues/outlaw';

import { addEnemy, isWalkable } from './placement';

import { getLeagueBonuses } from './leagues/shared';

import { Engine3D } from '../render/engine3d';

import { getPlayerStats, resetPlayerTempBuffs } from '../state/stats';

import { saveGame } from '../state/save';

import { resetCurseSupports, clearBladeVortex, resetSupportEffects, runtime, state } from '../state/store';

import { showLootBanner, resetDummyDps, updateBarsHUD, updateHUD } from '../ui/hud';



export function enterHideout() {
  // A reward chest left closed is never lost, whether the player walked away, died or reloaded.
  if (collectReward()) {
    showLootBanner('Star rewards delivered to your backpack', 'text-amber-200');
    saveGame();
  }
  suspendOpenMap();
  runtime.realmDeath = null;
  runtime.portalGrace = 0;
  runtime.deepEcho = null;
  runtime.campaign = null;
  runtime.pinnacleBoss = null;
  clearAwakening();
  runtime.mirage = null;
  runtime.overrealm = null;
  runtime.secretRealm = false;
  const wasInMap = runtime.mode === 'map';
  runtime.mode = 'hideout';
  runtime.mapW = HIDEOUT_TILES; runtime.mapH = HIDEOUT_TILES;
  runtime.grid = new Uint8Array(HIDEOUT_TILES*HIDEOUT_TILES);
  runtime.explored = new Uint8Array(HIDEOUT_TILES*HIDEOUT_TILES).fill(1);
  runtime.chunks.clear();
  resetCurseSupports(); runtime.brands = []; runtime.brandMeteors = []; runtime.totems = [];
  runtime.enemies = []; runtime.projectiles = []; runtime.enemyProjs = [];
  runtime.hazards = []; runtime.effects = []; runtime.particles = [];
  runtime.groundLoot = []; runtime.props = []; runtime.portalPos = null; runtime.targetEnemy = null;
  runtime.winterOrbStages = 0;
  runtime.winterOrbTimer = 0;
  runtime.winterOrbDecayTimer = 0;
  runtime.winterOrbFireCd = 0;
  runtime.winterOrbChannelTimer = 0;
  runtime.winterOrbSupps = [];
  runtime.consecratedZones = [];
  runtime.zealotryGroundCd = 0;
  runtime._castHits = new Map();
  runtime.storm = runtime.crawler = undefined;
  runtime.shrines = [];
  runtime.activeShrines = {};
  runtime.strongboxes = [];
  runtime.pendingEchoCasts = [];
  runtime.pendingBarrageShots = [];
  runtime.phantasms = [];
  runtime.hoveredStrongboxId = null;

  for (let y=2; y<HIDEOUT_TILES-2; y++)
    for (let x=2; x<HIDEOUT_TILES-2; x++) runtime.grid[y*HIDEOUT_TILES+x] = 1;

  runtime.props = createLayout(state.hideoutLayout);
  if (runtime.openMap) for (const pr of runtime.props) if (pr.type === 'map_device') pr.label += ' · ' + portalText(runtime.openMap.portals);
  resetPlayerTempBuffs();
  resetDummyDps();
  const st = getPlayerStats();
  runtime.player.x = runtime.player.y = hideoutCenter;
  runtime.cam.zoom = runtime.cam.homeZoom;
  runtime.player.hp = runtime.player.maxHp = st.maxHp;
  runtime.player.maxEs = st.maxEs;
  runtime.player.es = st.startingEs;
  runtime.player.mp = runtime.player.maxMp = st.effectiveMaxMp;
  runtime.player.flasks = { hp:5, mp:5 };

  document.getElementById('zoneTitle').textContent = 'Sanctuary Hideout';
  document.getElementById('zoneSub').textContent = `${atlasOpen(state) ? 'Endgame Hub' : 'Constellation ' + CHARTS[state.campaign.chart].numeral} • Player Lv. ${state.level}`;
  document.getElementById('minimapBox').classList.add('in-hideout');
  document.getElementById('btnPortal').title = keyHints('Town Portal [T]');
  document.getElementById('btnPortal').classList.add('hidden');
  document.getElementById('activeMapModsPanel').classList.add('hidden');
  document.getElementById('hudPortals')?.classList.add('hidden');
  document.getElementById('targetBarWrap').classList.add('hidden');
  const lpill = document.getElementById('leagueHudPill');
  if (lpill) lpill.classList.add('hidden');
  runtime.leagues = { breaches:[], abysses:[], rituals:[], legions:[], expeditions:[], afterlights:[], outlaws:[] };
  runtime.ritual = { tribute:0, completed:0, activeAltarId:null, offerings:[], rerolls:0, freeRerolls:0 };
  runtime.inSimulacrum=false; runtime.simulacrumState=null;
  runtime.inAbyssDepths = false;
  runtime.savedParentMap = null;
  runtime.depthsState = null;
  runtime.bossRealm = null;
  runtime.inOutlawVault = false;
  runtime.outlawVaultState = null;
  runtime.outlawPendingConvoyId = null;
  runtime.outlawPendingChoices = null;
  runtime.mapCorrupted = false;
  runtime.mapVaalImplicit = null;
  runtime.mapRarity = 'normal';
  runtime.mapCompleted = false;
  runtime.damageLog = [];
  if (typeof Engine3D !== 'undefined' && Engine3D.active) Engine3D.rebuildLevel();
  updateHUD();
  updateBarsHUD();
  if (wasInMap && state) saveGame();
}

export function computeMobBaseHp(mlvl, hpMult = 1) {
  const m = Math.max(1, Number(mlvl) || 1);
  // Piecewise-linear monster HP scaling (no exponential blowup at high mlvl)
  let hp = 60;
  hp += Math.min(m - 1, 9) * 42.5;                       // mlvl  1..10:    60 -> 442.5   (+42.5/lvl)
  if (m > 10) hp += Math.min(m - 10, 15) * 225;          // mlvl 10..25: 442.5 -> 3,817.5 (+225/lvl)
  if (m > 25) hp += Math.min(m - 25, 15) * 1200;         // mlvl 25..40:  3.8K -> 21.8K   (+1,200/lvl)
  if (m > 40) hp += Math.min(m - 40, 15) * 5000;         // mlvl 40..55: 21.8K -> 96.8K   (+5,000/lvl)
  if (m > 55) hp += Math.min(m - 55, 15) * 13000;        // mlvl 55..70: 96.8K -> 291.8K  (+13,000/lvl)
  if (m > 70) hp += (m - 70) * 24000;                    // mlvl 70+:     +24,000/lvl linearly
  return hp * hpMult;
}

/** Life and energy shield of a map boss, from the base life of its monster level. */
export function computeMapBossHp(baseHp: number, tier: number) {
  const hp = baseHp * 28 * rareBossLifeMultiplier(tier);
  return { hp, es: hp * 0.2 };
}

/** Endgame maps have 1.5 times the floor, and 1.3 times the packs on it at .7 times the size. */
const MAP_MOBS = 1.5 * 1.3 * .7;
export const MAP_PACKS = 70;
const MAX_MOBS = 3200;

/** Deep Echoes and the secret realm keep their smaller ground, so they count at a scale of 1. */
export function getTargetMonsters(tier: number, mapPackPct = 0, scale = MAP_MOBS): number {
  const t = Math.max(1, Math.min(16, Math.floor(Number(tier) || 1)));
  const packModMult = 1 + Math.max(0, Number(mapPackPct) || 0) / 100;
  return Math.round(scale * Math.min(MAX_MOBS, (1000 + ((t - 1) / 15) * 500) * packModMult));
}

/** Leaves whatever place was open and clears everything that lived in it. */
export function clearPlace() {
  runtime.realmDeath = null;
  runtime.portalGrace = 0;
  runtime.deepEcho = null;
  runtime.campaign = null;
  runtime.pinnacleBoss = null;
  clearAwakening();
  runtime.mirage = null;
  runtime.overrealm = null;
  runtime.secretRealm = false;
  resetDummyDps();
  runtime.inSimulacrum=false; runtime.simulacrumState=null;
  runtime.inAbyssDepths = false;
  runtime.savedParentMap = null;
  runtime.depthsState = null;
  runtime.bossRealm = null;
  runtime.inOutlawVault = false;
  runtime.outlawVaultState = null;
  runtime.outlawPendingConvoyId = null;
  runtime.outlawPendingChoices = null;
  runtime.mode = 'map';
  runtime.mapCompleted = false;
  runtime.mapTime = 0;
  runtime.damageLog = [];
  runtime.chunks.clear();
  clearBladeVortex();
  resetCurseSupports(); runtime.brands = []; runtime.brandMeteors = []; runtime.totems = [];
  runtime.enemies = []; runtime.projectiles = []; runtime.enemyProjs = [];
  runtime.hazards = []; runtime.effects = []; runtime.particles = [];
  runtime.groundLoot = []; runtime.props = []; runtime.portalPos = null; runtime.targetEnemy = null;
  runtime.winterOrbStages = 0;
  runtime.winterOrbTimer = 0;
  runtime.winterOrbDecayTimer = 0;
  runtime.winterOrbFireCd = 0;
  runtime.winterOrbChannelTimer = 0;
  runtime.winterOrbSupps = [];
  runtime.consecratedZones = [];
  runtime.zealotryGroundCd = 0;
  runtime._castHits = new Map();
  runtime.storm = runtime.crawler = undefined;
  runtime.shrines = [];
  runtime.activeShrines = {};
  runtime.strongboxes = [];
  runtime.pendingEchoCasts = [];
  runtime.pendingBarrageShots = [];
  runtime.phantasms = [];
  runtime.hoveredStrongboxId = null;
}

/** Lays the floor and puts the player and the way home at its start. */
export function layFloor(layout: GeneratedLayout) {
  runtime.grid = layout.grid;
  runtime.mapW = runtime.mapH = layout.size;
  runtime.mapFeatures = layout.features || [];
  runtime.explored = new Uint8Array(layout.grid.length);
  const { startRoom } = layout;
  runtime.player.x = startRoom.cx*TILE_SIZE + 32; runtime.player.y = startRoom.cy*TILE_SIZE + 32;
  runtime.portalPos = { x: runtime.player.x, y: runtime.player.y - 68 };
}

/** Full life, mana and flasks at the start of a place. */
export function readyPlayer() {
  const st = getPlayerStats();
  runtime.player.hp = runtime.player.maxHp = st.maxHp;
  runtime.player.maxEs = st.maxEs;
  runtime.player.es = st.startingEs;
  runtime.player.mp = runtime.player.maxMp = st.maxMp;
  resetSupportEffects();
  runtime.player.rfActive = false; runtime.player.traumaStacks = 0;
  runtime.player.recentHitTimer = 0; runtime.player.hitVolleys = new Set();
  runtime.player.charges = { end:0, endT:0, frenzy:0, frenzyT:0, power:0, powerT:0 };
  runtime.player.chargeGenCd = 0;
  runtime.player.flasks = { hp:5, mp:5 };
}

export function generateEndgameMap(biome, tier, mods, opts: Record<string, any> = {}) {
  clearPlace();
  runtime.deepEcho = opts.deepEcho || null;
  runtime.secretRealm = !!opts.secretRealm;
  runtime.biome = biome;
  runtime.mapTier = tier;
  runtime.monsterLevel = state.level + (tier - 1) * 2;
  runtime.mapMods = mods;
  runtime.mapCorrupted = !!opts.corrupted;
  runtime.mapVaalImplicit = opts.vaalImplicit || null;
  runtime.mapRarity = opts.rarity || (mods.length >= 3 ? 'rare' : mods.length >= 1 ? 'magic' : 'normal');
  runtime.mapStats = runtime.deepEcho ? deepEchoMapStats(runtime.deepEcho.totals) : computeMapTotals(mods, runtime.mapVaalImplicit);
  const ms = runtime.mapStats;

  runtime.mapSeed = (opts.mapSeed ?? Math.floor(Math.random()*0x100000000)) >>> 0;
  const layout = generateLayout({
    archetype: biome.layoutArchetype, variant: biome.layoutVariant, seed: runtime.mapSeed,
    corridorWidth: biome.corridorWidth, obstacleDensity: biome.obstacleDensity,
    floorTiles: biome.floorTiles
  });
  layFloor(layout);

  if (runtime.deepEcho) populateDeepEcho(layout);
  else populateMap(layout, opts);
  const mlvl = runtime.monsterLevel;
  runtime.totalMapMobs = runtime.enemies.length;

  readyPlayer();

  document.getElementById('zoneTitle').textContent = `${biome.name} (Tier ${tier})`;
  document.getElementById('zoneSub').textContent = runtime.deepEcho ? (runtime.deepEcho.nodeId === 'pinnacle_boss' ? PINNACLE : DEEP_ECHO_NODES[runtime.deepEcho.nodeId]).objective : runtime.secretRealm
    ? secretRealmStatus(SECRET_REALM_BOSSES.length) : `Monster Lv. ${mlvl} • ${ms.twinned?'Twinned Bosses!':biome.boss}`;
  showMapPanel();
  if (typeof Engine3D !== 'undefined' && Engine3D.active) Engine3D.rebuildLevel();
}

/** Shows the portal button and the modifiers of the current map, top right. */
export function showMapPanel() {
  const ms = runtime.mapStats, mods = runtime.mapMods as Record<string, any>[];
  document.getElementById('minimapBox').classList.remove('in-hideout');
  document.getElementById('btnPortal').classList.remove('hidden');
  const portals = document.getElementById('hudPortals'), open = inOpenMap();
  portals.classList.toggle('hidden', !open);
  if (open) portals.textContent = `◈ ${runtime.openMap.portals} of ${runtime.openMap.maxPortals} portals left`;
  const panel = document.getElementById('activeMapModsPanel');
  panel.classList.remove('hidden');
  document.getElementById('hudMapIIQ').textContent = runtime.secretRealm ? `IIQ: ×${SECRET_REALM_LOOT}` : `IIQ: +${ms.iiq}%`;
  document.getElementById('hudMapIIR').textContent = runtime.secretRealm ? `IIR: ×${SECRET_REALM_LOOT}` : `IIR: +${ms.iir}%`;
  document.getElementById('hudMapPack').textContent = `Pack: +${ms.pack}%`;
  document.getElementById('hudMapModList').innerHTML =
    (runtime.mapCorrupted ? '<div class="text-red-400 font-bold uppercase text-[9.5px]">\uE138 CORRUPTED MAP</div>' : '') +
    (runtime.mapVaalImplicit ? `<div class="text-red-300 font-semibold">• ${runtime.mapVaalImplicit.text}</div>` : '') +
    (runtime.secretRealm ? `<div class="text-teal-200 font-semibold">• Item Quantity and Rarity ×${SECRET_REALM_LOOT}</div>` : mods.length
      ? mods.map(m => `<div>• ${m.text}</div>`).join('')
      : (runtime.mapVaalImplicit ? '' : '<div class="text-slate-500 italic">Normal Map (No Modifiers)</div>'));
}


function tagAbyssPacks(ax:number, ay:number, abId:number) {
  // Tag nearby biome packs as Abyss-Influenced so slaying them feeds Souls into this Fissure Pit
  let fedTags = 0;
  runtime.enemies.forEach(en => {
    if (fedTags >= 10 || en.rogueExile || en.isBoss || en.ritualGuardId || en.abyssInfluenced) return;
    if (Math.hypot(en.x - ax, en.y - ay) < 520) {
      en.abyssInfluenced = true;
      en.abyssFeedId = abId;
      fedTags++;
    }
  });
}

/** Everything a copied map already holds, as circles in tiles. */
function copiedFootprints(copy: MirageEncounters): Circle[] {
  const { leagues, shrines, strongboxes } = copy;
  const held: [SlotKind, any[]][] = [['breach', leagues.breaches], ['abyss', leagues.abysses], ['ritual', leagues.rituals], ['legion', leagues.legions],
    ['expedition', leagues.expeditions], ['afterlight', leagues.afterlights], ['outlaw', leagues.outlaws], ['overrealm', leagues.overrealm], ['shrine', shrines], ['strongbox', strongboxes]];
  const tiles = (p: { x: number; y: number }) => ({ x: p.x / TILE_SIZE, y: p.y / TILE_SIZE });
  return held.flatMap(([kind, list]) => (list || []).flatMap(e => {
    const { x, y } = tiles(e);
    return footprint(kind, x, y, e.pts?.map(tiles));
  }));
}

/** What a campaign encounter puts on its floor, instead of the Atlas rolls. It has no map boss, exiles or Mirage. */
export interface MapPlanContent {
  mobs: number; packs: number;
  /** Chance of a Magic monster, and of a pack led by a Rare one. */
  magic: number; rares: number;
  /** Most modifiers of a Rare monster. */
  rareMods: number;
  wants: Wants; delirium: boolean;
  /** Ground of the objective in tiles. Nothing else is placed there. */
  keep: Circle[];
  goal: { x: number; y: number };
}

export function populateMap(layout: GeneratedLayout, opts: { plan?: MapPlanContent; [key: string]: any } = {}, copy?: MirageEncounters) {
  const { plan } = opts;
  const { grid, rooms, startRoom, bossRoom } = layout;
  const { biome, mapTier:tier, mapStats:ms, monsterLevel:mlvl, mirage } = runtime;
  const wish = mirage?.wish;
  // These places hold no random league encounters.
  const sealed = runtime.secretRealm || !!runtime.deepEcho;
  const packModMult = 1 + Math.max(0, ms.pack || 0) / 100;
  const hpMult = 1 + ms.hp/100;
  const spdMult = 1 + ms.turbo/100;

  const baseHp = computeMobBaseHp(mlvl, hpMult);
  const eliteLife = rareBossLifeMultiplier(tier);
  const targetMobs = plan ? plan.mobs : sealed ? getTargetMonsters(tier, ms.pack, 1) : getTargetMonsters(tier, ms.pack);
  let spawned = 0;

  const spawnMob = (ex, ey, mobType, rarity) => {
    const isRare = rarity === 'rare';
    const rMods = [];
    if (isRare) {
      const pool = [...RARE_MODS].sort(()=>Math.random()-0.5);
      const cnt = plan ? 1 + Math.floor(Math.random()*plan.rareMods) : 2 + Math.floor(Math.random()*3) + (wish === 'rares' ? 2 : 0);
      for (let m=0; m<cnt; m++) rMods.push(pool[m]);
    }
    const hasMod = id => rMods.some(m => m.id === id);
    const arch = getMobArchetypeConfig(mobType);
    const aiFields = createEnemyAiFields(mobType, false);
    let hp = baseHp * arch.hpMult * (isRare ? 4.4 * eliteLife : rarity==='magic' ? 2.1 : 1.1) * (hasMod('extra_life') ? 1.65 : 1) * (hasMod('gargantuan') ? 1.55 : 1);
    const hasMagma = hasMod('magma_barrier');
    let es = (hasMod('arcane_es') ? hp * 0.45 : 0) + (hasMagma ? hp * 0.35 : 0);
    let spd = (95 + Math.random()*35) * arch.speedMult * spdMult * (hasMod('hasted') ? 1.35 : 1) * (hasMod('overcharged') ? 1.18 : 1);
    const mobR = isRare ? (hasMod('gargantuan') ? 29 : 22) : 15;
    const mobDmg = computeMonsterDamage({ tier, rarity, archetype: arch.archetype, mapStats: ms, mods: rMods });
    const name = isRare
      ? `${RARE_PREFIX[Math.floor(Math.random()*RARE_PREFIX.length)]}${RARE_SUFFIX[Math.floor(Math.random()*RARE_SUFFIX.length)]} ${RARE_TITLE[Math.floor(Math.random()*RARE_TITLE.length)]}`
      : `${rarity==='magic'?'Arcane ':''}${mobType.charAt(0).toUpperCase()+mobType.slice(1)}`;
    addEnemy({
      id: spawned++, type: mobType, name, rarity, isBoss:false,
      x: ex, y: ey, r: mobR, hp, maxHp: hp, es, maxEs: es,
      dmg: mobDmg, speed: spd, atkCd: Math.random()*0.8,
      mods: rMods, magmaBarrierActive: hasMagma, soulStacks: 0, modTimer: 2.5,
      burn:0, chill:0, shock:0, poison:0, bleed:0, hitFlash:0,
      ...aiFields,
      combatRange: arch.archetype === 'melee' ? mobR + 28 : aiFields.combatRange
    });
  };

  const spawnPack = (px: number, py: number, desiredCount: number, spread: number, rareChance: number) => {
    const nextMob = rollPack(biome.mobs);
    const isRarePack = Math.random() < rareChance;
    for (let k = 0; k < desiredCount && spawned < targetMobs; k++) {
      let ex = px, ey = py, placed = false;
      for (let tries = 0; tries < 4; tries++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.sqrt(Math.random()) * spread;
        const tx = px + Math.cos(ang) * rad;
        const ty = py + Math.sin(ang) * rad;
        if (isWalkable(tx, ty)) {
          ex = tx;
          ey = ty;
          placed = true;
          break;
        }
      }
      if (!placed && !isWalkable(ex, ey)) continue;
      spawnMob(ex, ey, nextMob(), (k === 0 && isRarePack) ? 'rare' : (Math.random() < (plan?.magic ?? 0.16) ? 'magic' : 'normal'));
    }
  };
  const spawnPackInRoom = (r: { x: number; y: number; w: number; h: number }, desiredCount: number) => spawnPack(
    (r.x + 1 + Math.random() * Math.max(1, r.w - 2)) * TILE_SIZE,
    (r.y + 1 + Math.random() * Math.max(1, r.h - 2)) * TILE_SIZE, desiredCount, 125, plan?.rares ?? .24);

  if (sealed) {
    const roomCount = Math.max(1, rooms.length - 1);
    const roomQuota = Math.max(12, Math.round(targetMobs / roomCount));
    for (let i = 1; i < rooms.length && spawned < targetMobs; i++) {
      const r = rooms[i];
      const packs = Math.max(2, Math.round((2 + Math.random() * 1.5) * Math.min(1.6, packModMult)));
      for (let p = 0; p < packs && spawned < targetMobs; p++) {
        const packSize = Math.max(8, Math.round((roomQuota / packs) * (0.85 + Math.random() * 0.3)));
        spawnPackInRoom(r, packSize);
      }
    }
  } else {
    // Packs cover the whole floor evenly, away from the arrival.
    const open: number[] = [], packs: { x: number; y: number }[] = [];
    const startX = startRoom.cx * TILE_SIZE + 32, startY = startRoom.cy * TILE_SIZE + 32;
    for (let i = 0; i < grid.length; i++) {
      const x = (i % layout.size + .5) * TILE_SIZE, y = (Math.floor(i / layout.size) + .5) * TILE_SIZE;
      if (grid[i] && Math.hypot(x - startX, y - startY) > 9 * TILE_SIZE) open.push(i);
    }
    const count = plan ? plan.packs : Math.round(MAP_PACKS * Math.min(1.6, packModMult));
    for (let p = 0; p < count; p++) {
      let best: { x: number; y: number }, room = -1;
      for (let tries = 0; tries < 8; tries++) {
        const i = open[Math.floor(Math.random() * open.length)];
        const at = { x: (i % layout.size + .5) * TILE_SIZE, y: (Math.floor(i / layout.size) + .5) * TILE_SIZE };
        const gap = packs.reduce((d, q) => Math.min(d, Math.hypot(q.x - at.x, q.y - at.y)), 1e9);
        if (gap > room) { room = gap; best = at; }
      }
      packs.push(best);
    }
    const size = targetMobs / count;
    // Packs are .7 times as large, so they lead with a rare .7 times as often. Rares per monster stay the same.
    for (const at of packs) spawnPack(at.x, at.y, Math.max(plan ? 3 : 6, Math.round(size * (.85 + Math.random() * .3))), 125 * Math.sqrt(Math.min(1.5, size / (plan ? 12 : 42))), plan?.rares ?? .24 * .7);
  }

  // Bounded top-up pass so dense packs hit the tier target even if some wall retries miss
  const shuffledRooms = rooms.slice(1).sort(() => Math.random() - 0.5);
  for (let topUpIter = 0; topUpIter < 240 && spawned < targetMobs && shuffledRooms.length > 0; topUpIter++) {
    const r = shuffledRooms[topUpIter % shuffledRooms.length];
    const desired = Math.min(targetMobs - spawned, 10 + Math.floor(Math.random() * 9));
    spawnPackInRoom(r, desired);
  }

  if (ms.ground) for (const r of rooms.slice(1)) if (Math.random() < 0.75) {
    runtime.hazards.push({ type: ms.ground, x: r.cx * TILE_SIZE, y: r.cy * TILE_SIZE, r: 95 + Math.random() * 55 });
  }

  // Extra Rares Map Modifier (+5 Additional Rare Packs)
  for (let er=0; er<ms.extraRares; er++) {
    const r = rooms[1 + Math.floor(Math.random()*(rooms.length-1))];
    const nextMob = rollPack(biome.mobs);
    spawnMob(r.cx*TILE_SIZE, r.cy*TILE_SIZE, nextMob(), 'rare');
    for (let m=0; m<4; m++) spawnMob(r.cx*TILE_SIZE+(Math.random()-0.5)*70, r.cy*TILE_SIZE+(Math.random()-0.5)*70, nextMob(), 'magic');
  }

  const mapPackCount = runtime.enemies.length;

  // Spawn Map Boss (or TWO Bosses if Twinned!)
  const bossCount = plan ? 0 : ms.twinned ? 2 : 1;
  const bossDmg = computeMonsterDamage({ tier, rarity: 'boss', archetype: 'boss', mapStats: ms });
  for (let b=0; b<bossCount; b++) {
    const { hp: bossHp, es: bossEs } = computeMapBossHp(baseHp, tier);
    addEnemy({
      id: 99990 + b, type: 'boss', biomeId: biome.id, name: b===1 ? `${biome.boss} (Twin)` : biome.boss,
      rarity:'boss', isBoss:true,
      x: bossRoom.cx*TILE_SIZE + 32 + (b===1?70:0), y: bossRoom.cy*TILE_SIZE + 32,
      r: 38, hp: bossHp, maxHp: bossHp, es: bossEs, maxEs: bossEs,
      dmg: bossDmg, speed: 120 * spdMult, atkCd: 1.4, specialCd: 3.6 + b*1.2,
      mods: [{ id:'boss_mod', name:'Map Boss', color:'#f59e0b' }],
      burn:0, chill:0, shock:0, poison:0, bleed:0, hitFlash:0,
      ...createEnemyAiFields('boss', true)
    });
  }
  const boss = runtime.enemies.find(e => e.isBoss) ?? plan?.goal as Enemy;
  if (runtime.secretRealm) {
    // The generated boss guards the last island. Its siblings wait along the spiral.
    SECRET_REALM_BOSSES.forEach(({ name, look }, i) => {
      const last = i === SECRET_REALM_BOSSES.length - 1;
      const room = rooms[Math.round((rooms.length - 1) * (i + 1) / SECRET_REALM_BOSSES.length)];
      const kin = { name, biomeId:look, specialCd:3.6 + i*.8 };
      if (last) Object.assign(boss, kin);
      else addEnemy({ ...structuredClone(boss), ...kin, id:100000 + i, x:room.cx*TILE_SIZE + 32, y:room.cy*TILE_SIZE + 32 });
    });
  }

  // Spawn PoE2 League Mechanics: Breach, Abyss, Ritual, Legion
  const lb = getLeagueBonuses();

  const encounterStart = runtime.enemies.length;
  const invasion = !mirage && !sealed && !plan && spawnExiles(rooms.filter(r => r !== startRoom && r !== bossRoom), boss, lb, baseHp);
  if (invasion) showLootBanner('Anarchy! 20 Rogue Exiles have invaded this map!', 'text-red-400');

  const rollMechanicCount = (bonusChancePct, extraIfPresent, baseCountWhenPresent = 1) => {
    if (mirage || sealed || plan) return 0;
    const chance = Math.max(0, Math.min(100, ATLAS_BASE_SPAWN_CHANCE + (bonusChancePct || 0)));
    if ((Math.random() * 100) >= chance) return 0;
    return baseCountWhenPresent + Math.max(0, Math.round(extraIfPresent || 0));
  };

  const legionCount = rollMechanicCount(lb.legionChance, lb.extraLegions, 1);
  const ritualCount = rollMechanicCount(lb.ritualChance, lb.extraRituals, 2);
  const breachCount = rollMechanicCount(lb.breachChance, lb.extraBreaches, 1);

  const abyssCount = rollMechanicCount(lb.abyssChance, lb.extraAbysses, 1);
  const expeditionCount = rollMechanicCount(lb.expeditionChance, lb.extraExpeditions, 1);
  const afterlightCount = rollMechanicCount(lb.afterlightChance, lb.extraAfterlights, 1);
  const extraConvoyProc = (lb.extraOutlawConvoys || 0) + (Math.random() < (lb.extraOutlawConvoyChance || 0) ? 1 : 0);
  const outlawCount = rollMechanicCount(lb.outlawChance, extraConvoyProc, 1);
  const overrealmCount = rollMechanicCount(lb.overrealmChance, 0);
  const hasMirage = !mirage && !sealed && !plan && Math.random() < MIRAGE_CHANCE;
  const shrineTarget = copy ? 0 : (1 + (Math.random() < 0.55 ? 1 : 0)) + Math.max(0, Math.round(lb.extraShrines || 0));
  // Strongboxes have their own capped rewards, so sealed places leave them out.
  const boxTarget = sealed ? 0 : copy ? copy.strongboxes.length : (1 + (Math.random() < 0.55 ? 1 : 0)) + Math.max(0, Math.round(lb.extraStrongboxes || 0));
  const boxCount = boxTarget + (wish === 'boxes' ? 3 : 0);

  // Reserve ground for everything at once, so no two encounters ever share a spot.
  const tile = (v: number) => v / TILE_SIZE;
  const taken: Circle[] = runtime.enemies.filter(e => e.isBoss).map(e => ({ x: tile(e.x), y: tile(e.y), r: sealed ? 5 : BOSS_SPACE }));
  taken.push({ x: tile(runtime.player.x), y: tile(runtime.player.y), r: START_SPACE });
  if (copy) taken.push(...copiedFootprints(copy));
  if (plan) taken.push(...plan.keep);
  const arcanaCount = rollMechanicCount(lb.arcanaChance, 0, lb.arcanaRank === 2 ? 4 + Math.floor(Math.random()*2) : 3);
  const wants: Wants = plan?.wants ?? { arcana: arcanaCount, legion: legionCount, breach: breachCount, ritual: ritualCount, outlaw: outlawCount, expedition: expeditionCount,
    abyss: abyssCount, afterlight: afterlightCount, mirage: Number(hasMirage), overrealm: overrealmCount, shrine: shrineTarget,
    strongbox: boxCount - (copy ? copy.strongboxes.length : 0), djinn: Number(!!mirage), boss: wish === 'bosses' ? 3 : 0, pack: wish === 'packs' ? 12 : 0,
    chest: Math.floor((rooms.length - 1) / 5) };
  const { slots } = reserveSlots(grid, layout.size, taken, wants, Math.random, { abyss: 4 + (lb.abyssPits || 0) });
  /** Centres of the reserved ground in pixels. */
  const spots = (kind: SlotKind) => (slots[kind] || []).map(s => ({ x: s.x * TILE_SIZE, y: s.y * TILE_SIZE, route: s.route?.map(p => ({ x: p.x * TILE_SIZE, y: p.y * TILE_SIZE })) }));

  for (const { x, y } of spots('chest')) runtime.props.push({ type: 'chest', x, y, opened: false });
  // Braziers light the edges of the open rooms, outside every encounter.
  const busy = [...taken, ...(Object.keys(slots) as SlotKind[]).flatMap(kind => slots[kind].map(s => ({ x: s.x, y: s.y, r: Math.min(5, FOOTPRINTS[kind].space) })))];
  for (let i = 2; i < rooms.length && runtime.props.length < 48; i += 2) {
    const r = rooms[i];
    const bx = (r.x + (i % 4 === 0 ? 1 : r.w - 2)) * TILE_SIZE + 32;
    const by = (r.y + 1) * TILE_SIZE + 32;
    if (isWalkable(bx, by) && busy.every(c => Math.hypot(c.x - tile(bx), c.y - tile(by)) > c.r)) runtime.props.push({ type: 'brazier', x: bx, y: by, seed: i * 17 + 3, color: biome.accent });
  }

  let mirageEntry: Omit<NonNullable<typeof runtime.leagues.mirage>, 'encounters'>;
  if (mirage) {
    // Every map has room for the djinn. The boss is the last resort, never the arrival.
    const [center = boss] = spots('djinn');
    mirage.x = center.x;
    mirage.y = center.y;
    const nextWarden = rollPack(biome.mobs);
    const start = runtime.enemies.length;
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      spawnMob(mirage.x + 115 * Math.cos(a), mirage.y + 115 * Math.sin(a),
        nextWarden(), i % 4 ? 'magic' : 'rare');
    }
    for (const guard of runtime.enemies.slice(start)) {
      guard.name = 'Djinn Warden · ' + guard.name;
      mirage.guards.add(guard);
    }
    if (wish === 'packs' || wish === 'bosses') {
      const bosses = wish === 'bosses', places = spots(bosses ? 'boss' : 'pack');
      for (let i = 0; i < places.length; i++) {
        const nextMob = rollPack(biome.mobs);
        for (let j = 0; j < (bosses ? 2 : 10); j++) {
          const a = j * Math.PI / 5;
          const x = places[i].x + (bosses ? (j ? 60 : -60) : 90 * Math.cos(a));
          const y = places[i].y + (bosses ? 0 : 90 * Math.sin(a));
          if (bosses) addEnemy({ ...structuredClone(boss), id:100000 + i * 2 + j, x, y });
          else spawnMob(x, y, nextMob(), j === 0 ? 'rare' : 'normal');
        }
      }
    }
  } else for (const { x, y } of spots('mirage')) mirageEntry = { x, y, wish:rollWish(), layout };

  // Spawn guarded shrines and strongboxes.
  for (const [si, { x: sx, y: sy }] of spots('shrine').entries()) {
    const shrineId = rollRandomShrineId();
    runtime.shrines.push({ id: `sh_${si + 1}`, shrineId, x: sx, y: sy, claimed: false });
    const guardCount = 4 + Math.floor(Math.random() * 3); // 4-6 Magic/Normal guards + 1 Rare
    const nextGuard = rollPack(biome.mobs);
    spawnMob(sx + 38, sy + 24, nextGuard(), 'rare');
    for (let g = 0; g < guardCount; g++) {
      const a = (g / guardCount) * Math.PI * 2;
      const gx = sx + Math.cos(a) * (75 + Math.random() * 55);
      const gy = sy + Math.sin(a) * (75 + Math.random() * 55);
      if (isWalkable(gx, gy)) spawnMob(gx, gy, nextGuard(), g < 2 ? 'magic' : 'normal');
    }
  }

  if (copy) {
    runtime.leagues = copy.leagues;
    runtime.ritual = copy.ritual;
    runtime.shrines = copy.shrines;
    runtime.strongboxes = copy.strongboxes;
    for (const ab of copy.leagues.abysses) tagAbyssPacks(ab.x, ab.y, ab.id);
    for (const guard of copy.guards) {
      // Shrine rares use the normal generator so the extra-modifier wish applies.
      if (guard.rarity === 'rare' && wish === 'rares') spawnMob(guard.x, guard.y, guard.type, 'rare');
      else {
        guard.id = spawned++;
        addEnemy(guard);
      }
    }
  }

  const kept = runtime.strongboxes.length;
  for (const [i, { x: bx, y: by }] of spots('strongbox').entries()) {
    const bi = kept + i;
    const boxType = rollStrongboxTypeId();
    const rarity = bi >= boxTarget ? "unique" : rollStrongboxRarity(!!lb.strongboxRareFloor, lb.strongboxRareChance || 0);
    const mods = rollStrongboxMods(rarity, boxType);
    runtime.strongboxes.push({
      id: `box_${bi + 1}`,
      boxType,
      rarity,
      x: bx,
      y: by,
      state: 'closed',
      mods,
      guardsRemaining: 0
    });
  }
  if (copy) {
    if (copy.leagues.delirium?.mode === 'mirror') {
      Object.assign(copy.leagues.delirium, mirrorPosition(boss));
      updateDeliriumRadius();
    }
    return;
  }
  runtime.mapBlessedPets = []; // Standard Drop Pets are always active passively without map popup
  runtime.leagues = { breaches:[], abysses:[], rituals:[], legions:[], expeditions:[], afterlights:[], outlaws:[] };
  runtime.ritual = { tribute:0, completed:0, activeAltarId:null, offerings:[], rerolls:0, freeRerolls:lb.ritualFreeRerolls, blessedPets:[] };


  for (const [i, { x: bx, y: by }] of spots('breach').entries()) {
    const baseBreachDur = 11 + (lb.breachDur || 0);
    runtime.leagues.breaches.push({
      id: i + 1, x: bx, y: by, state: 'closed',
      radius: 26, maxR: Math.min(MAX_BREACH_RADIUS, Math.round(410 * (1 + (lb.breachRadius || 0)))),
      timer: baseBreachDur, maxTimer: baseBreachDur, elapsed: 0,
      spawnCd: 0.4, kills: 0, bossSpawned: false, hands: [], blessedPets: [], dropMult: 1
    });
  }

  for (const [i, { x: ax, y: ay, route: pts }] of spots('abyss').entries()) {
    const abId = i + 1;
    tagAbyssPacks(ax, ay, abId);
    const stalkerArch = getMobArchetypeConfig('stalker');
    for (let g = 0; g < 4; g++) {
      const a = (g / 4) * Math.PI * 2 + 0.3, gx = ax + Math.cos(a) * 85, gy = ay + Math.sin(a) * 85;
      if (!isWalkable(gx, gy)) continue;
      const gRar = g === 0 ? 'magic' : 'normal';
      const gHp = baseHp * stalkerArch.hpMult * (g === 0 ? 1.9 : 1.15);
      addEnemy({
        id: 800000 + abId * 20 + g, type: 'stalker', name: 'Abyss-Touched Herald', rarity: gRar,
        isBoss: false, x: gx, y: gy, r: 15, hp: gHp, maxHp: gHp,
        es: 0, maxEs: 0,
        dmg: computeMonsterDamage({ tier, rarity: gRar, archetype: stalkerArch.archetype, mapStats: ms }),
        speed: 108 * stalkerArch.speedMult * spdMult, atkCd: 0.4, mods: [], soulStacks: 0, modTimer: 2,
        burn:0, chill:0, shock:0, poison:0, bleed:0, hitFlash:0, abyssInfluenced: true, abyssFeedId: abId,
        ...createEnemyAiFields('stalker', false)
      });
    }
    runtime.leagues.abysses.push({
      id: abId, x: ax, y: ay, headX: ax, headY: ay,
      pts, pitIdx: 0, state: 'dormant', trail: [{ x: ax, y: ay }],
      soulsFed: 0, empoweredLevel: 0,
      waveSpawned: false, pitWave: 0, trove: null, depthsPortal: null, blessedPets: [], dropMult: 1
    });
  }

  for (const [i, { x: rx, y: ry }] of spots('ritual').entries()) {
    const altId = i + 1;
    runtime.leagues.rituals.push({
      id: altId, x: rx, y: ry, state: 'guarded', // guarded -> ready -> active -> done
      wave: 0, maxWaves: 3, waveCd: 0, r: 460, blessedPets: [], dropMult: 1
    });
    // Spawn initial guard pack tagged to this Ritual Altar
    const nextGuard = rollPack(biome.mobs);
    for (let g = 0; g < 14; g++) {
      const ang = (g / 14) * Math.PI * 2, gx = rx + Math.cos(ang) * 135, gy = ry + Math.sin(ang) * 135;
      if (!isWalkable(gx, gy)) continue;
      const mType = nextGuard();
      const gRar = g < 2 ? 'magic' : 'normal';
      const gArch = getMobArchetypeConfig(mType);
      const gHp = baseHp * gArch.hpMult * (g < 2 ? 1.9 : 1.15);
      addEnemy({
        id: spawned++, type: mType, name: 'Bloodsworn Guard', rarity: gRar,
        isBoss: false,
        x: gx, y: gy, r: 15, hp: gHp, maxHp: gHp,
        es: 0, maxEs: 0,
        dmg: computeMonsterDamage({ tier, rarity: gRar, archetype: gArch.archetype, mapStats: ms }),
        speed: 105 * gArch.speedMult * spdMult, atkCd: Math.random() * 0.6,
        mods: [], soulStacks: 0, modTimer: 2, burn:0, chill:0, shock:0, poison:0, bleed:0, hitFlash:0,
        ritualGuardId: altId,
        ...createEnemyAiFields(mType, false)
      });
    }
  }

  for (const [i, { x: lx, y: ly }] of spots('legion').entries()) {
    const baseDur = 13 + (lb.legionDur || 0);
    runtime.leagues.legions.push({
      id: i + 1, x: lx, y: ly, state: 'dormant', // dormant -> stasis -> combat -> done
      timer: baseDur, maxTimer: baseDur, radius: 720,
      brokenCount: 0, totalSpawned: 0, kills: 0, hoards: [],
      blessedPets: [], dropMult: 1
    });
  }

  for (const [i, { x, y }] of spots('expedition').entries()) runtime.leagues.expeditions.push(createExpeditionSite(i + 1, x, y, lb));
  for (const [i, { x, y, route }] of spots('afterlight').entries()) runtime.leagues.afterlights.push(createAfterlightProcession(i + 1, x, y, lb, route));
  for (const [i, { x, y }] of spots('outlaw').entries()) runtime.leagues.outlaws.push(createOutlawConvoy(i + 1, x, y, lb));
  for (const { x, y } of spots('overrealm')) {
    // Snapshot normal packs before anything moves or dies. Exclude the map
    // bosses and league guards, and leave the arrival point clear.
    const points = runtime.enemies.slice(0, mapPackCount)
      .map(m => ({ x:m.x, y:m.y, rarity:m.rarity, distance:Math.hypot(m.x - x, m.y - y) }))
      .filter(p => p.distance >= 160)
      .sort((a, b) => a.distance - b.distance);
    runtime.leagues.overrealm = [{ x, y, kind:'entry', points, mapPackCount }];
  }
  if (plan?.delirium || opts.deliriousPct>0 || rollMechanicCount(lb.deliriumChance,0,1)) {
    prepareDelirium(boss,opts.deliriumRewards);
  }

  if (mirageEntry) {
    // Capture only generated encounters and their defenders, before the parent can
    // change. Base packs and bosses are generated afresh with the chosen wish.
    const encounters = structuredClone({
      leagues: runtime.leagues, ritual: runtime.ritual, shrines: runtime.shrines,
      strongboxes: runtime.strongboxes, guards: runtime.enemies.slice(encounterStart)
    });
    runtime.leagues.mirage = { ...mirageEntry, encounters };
  }
  const cards = spots('arcana');
  if (cards.length) scatter(cards);
}

export { isWalkable } from './placement';
