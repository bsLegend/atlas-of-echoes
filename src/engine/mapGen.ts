import { keyHints } from '../ui/keyHints';
import type { GeneratedLayout, MirageEncounters } from '../types';
import { SECRET_REALM_BOSSES, SECRET_REALM_LOOT } from '../data/secretRealm';
import { secretRealmStatus } from './leagues/secretRealm';
import { MIRAGE_CHANCE, rollWish } from '../data/mirage';
import { center as hideoutCenter, createLayout } from '../data/hideout';
import { mirrorPosition, prepareDelirium, updateDeliriumRadius } from './leagues/delirium';
import { spawnExiles } from './rogueExiles';
import { clearance, generateLayout } from './layouts';
import { DEEP_ECHO_NODES, PINNACLE, deepEchoMapStats } from '../data/deepEchoes';
import { clearAwakening } from './leagues/deepEchoes';
import { populateDeepEcho } from './leagues/deepEchoNodes';
import { ATLAS_BASE_SPAWN_CHANCE } from '../data/atlasTree';

import { HIDEOUT_TILES, MAP_TILES, TILE_SIZE } from '../data/constants';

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
  runtime.deepEcho = null;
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
  resetPlayerTempBuffs();
  resetDummyDps();
  const st = getPlayerStats();
  runtime.player.x = runtime.player.y = hideoutCenter;
  runtime.player.hp = runtime.player.maxHp = st.maxHp;
  runtime.player.es = runtime.player.maxEs = st.maxEs;
  runtime.player.mp = runtime.player.maxMp = st.effectiveMaxMp;
  runtime.player.flasks = { hp:5, mp:5 };

  document.getElementById('zoneTitle').textContent = 'Sanctuary Hideout';
  document.getElementById('zoneSub').textContent = `Endgame Hub • Player Lv. ${state.level}`;
  document.getElementById('minimapBox').classList.add('in-hideout');
  document.getElementById('btnPortal').title = keyHints('Town Portal [T]');
  document.getElementById('btnPortal').classList.add('hidden');
  document.getElementById('activeMapModsPanel').classList.add('hidden');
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

export const MAX_MAP_MOBS = 3200;

export function getBaseTargetMonsters(tier: number): number {
  const t = Math.max(1, Math.min(16, Math.floor(Number(tier) || 1)));
  return Math.round(1000 + ((t - 1) / 15) * 500);
}

export function getTargetMonsters(tier: number, mapPackPct = 0): number {
  const base = getBaseTargetMonsters(tier);
  const packModMult = 1 + Math.max(0, Number(mapPackPct) || 0) / 100;
  return Math.min(MAX_MAP_MOBS, Math.round(base * packModMult));
}

export function generateEndgameMap(biome, tier, mods, opts: Record<string, any> = {}) {
  runtime.deepEcho = opts.deepEcho || null;
  runtime.pinnacleBoss = null;
  clearAwakening();
  runtime.mirage = null;
  runtime.overrealm = null;
  runtime.secretRealm = !!opts.secretRealm;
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
  runtime.biome = biome;
  runtime.mapTier = tier;
  runtime.monsterLevel = state.level + (tier - 1) * 2;
  runtime.mapMods = mods;
  runtime.mapCorrupted = !!opts.corrupted;
  runtime.mapVaalImplicit = opts.vaalImplicit || null;
  runtime.mapRarity = opts.rarity || (mods.length >= 3 ? 'rare' : mods.length >= 1 ? 'magic' : 'normal');
  runtime.mapCompleted = false;
  runtime.mapTime = 0;
  runtime.damageLog = [];
  runtime.mapStats = runtime.deepEcho ? deepEchoMapStats(runtime.deepEcho.totals) : computeMapTotals(mods, runtime.mapVaalImplicit);
  const ms = runtime.mapStats;

  runtime.mapW = MAP_TILES; runtime.mapH = MAP_TILES;
  runtime.explored = new Uint8Array(MAP_TILES*MAP_TILES);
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

  runtime.mapSeed = (opts.mapSeed ?? Math.floor(Math.random()*0x100000000)) >>> 0;
  const layout = generateLayout({
    archetype: biome.layoutArchetype, variant: biome.layoutVariant, seed: runtime.mapSeed,
    corridorWidth: biome.corridorWidth, obstacleDensity: biome.obstacleDensity
  });
  runtime.grid = layout.grid;
  const { startRoom } = layout;
  runtime.player.x = startRoom.cx*TILE_SIZE + 32; runtime.player.y = startRoom.cy*TILE_SIZE + 32;
  runtime.portalPos = { x: runtime.player.x, y: runtime.player.y - 68 };

  if (runtime.deepEcho) populateDeepEcho(layout);
  else populateMap(layout, opts);
  const mlvl = runtime.monsterLevel;
  runtime.totalMapMobs = runtime.enemies.length;

  const st = getPlayerStats();
  runtime.player.hp = runtime.player.maxHp = st.maxHp;
  runtime.player.es = runtime.player.maxEs = st.maxEs;
  runtime.player.mp = runtime.player.maxMp = st.maxMp;
  resetSupportEffects();
  runtime.player.rfActive = false; runtime.player.traumaStacks = 0;
  runtime.player.recentHitTimer = 0; runtime.player.hitVolleys = new Set();
  runtime.player.charges = { end:0, endT:0, frenzy:0, frenzyT:0, power:0, powerT:0 };
  runtime.player.chargeGenCd = 0;
  runtime.player.flasks = { hp:5, mp:5 };

  document.getElementById('zoneTitle').textContent = `${biome.name} (Tier ${tier})`;
  document.getElementById('zoneSub').textContent = runtime.deepEcho ? (runtime.deepEcho.nodeId === 'pinnacle_boss' ? PINNACLE : DEEP_ECHO_NODES[runtime.deepEcho.nodeId]).objective : runtime.secretRealm
    ? secretRealmStatus(SECRET_REALM_BOSSES.length) : `Monster Lv. ${mlvl} • ${ms.twinned?'Twinned Bosses!':biome.boss}`;
  document.getElementById('minimapBox').classList.remove('in-hideout');
  document.getElementById('btnPortal').classList.remove('hidden');

  // Show Active Map Mods Panel on Top-Right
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
  if (typeof Engine3D !== 'undefined' && Engine3D.active) Engine3D.rebuildLevel();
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

export function populateMap(layout: GeneratedLayout, opts: Record<string, any> = {}, copy?: MirageEncounters) {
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
  const targetMobs = getTargetMonsters(tier, ms.pack);
  let spawned = 0;

  const spawnMob = (ex, ey, mobType, rarity) => {
    const isRare = rarity === 'rare';
    const rMods = [];
    if (isRare) {
      const pool = [...RARE_MODS].sort(()=>Math.random()-0.5);
      const cnt = 2 + Math.floor(Math.random()*3) + (wish === 'rares' ? 2 : 0);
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

  const spawnPackInRoom = (r: { x: number; y: number; w: number; h: number }, desiredCount: number) => {
    const px = (r.x + 1 + Math.random() * Math.max(1, r.w - 2)) * TILE_SIZE;
    const py = (r.y + 1 + Math.random() * Math.max(1, r.h - 2)) * TILE_SIZE;
    const nextMob = rollPack(biome.mobs);
    const isRarePack = Math.random() < 0.24;
    for (let k = 0; k < desiredCount && spawned < targetMobs; k++) {
      let ex = px, ey = py, placed = false;
      for (let tries = 0; tries < 4; tries++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.sqrt(Math.random()) * 125;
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
      spawnMob(ex, ey, nextMob(), (k === 0 && isRarePack) ? 'rare' : (Math.random() < 0.16 ? 'magic' : 'normal'));
    }
  };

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

  // Bounded top-up pass so dense packs hit the tier target even if some wall retries miss
  const shuffledRooms = rooms.slice(1).sort(() => Math.random() - 0.5);
  for (let topUpIter = 0; topUpIter < 240 && spawned < targetMobs && shuffledRooms.length > 0; topUpIter++) {
    const r = shuffledRooms[topUpIter % shuffledRooms.length];
    const desired = Math.min(targetMobs - spawned, 10 + Math.floor(Math.random() * 9));
    spawnPackInRoom(r, desired);
  }

  // Room hazards & interactive props (always placed regardless of mob quota)
  for (let i = 1; i < rooms.length; i++) {
    const r = rooms[i];
    if (ms.ground && Math.random() < 0.75) {
      runtime.hazards.push({ type: ms.ground, x: r.cx * TILE_SIZE, y: r.cy * TILE_SIZE, r: 95 + Math.random() * 55 });
    }
    if (i % 5 === 0) runtime.props.push({ type: 'chest', x: (r.cx + 1) * TILE_SIZE, y: (r.cy + 1) * TILE_SIZE, opened: false });
    if (i % 2 === 0 && runtime.props.length < 48) {
      const bx = (r.x + (i % 4 === 0 ? 1 : r.w - 2)) * TILE_SIZE + 32;
      const by = (r.y + 1) * TILE_SIZE + 32;
      if (isWalkable(bx, by)) runtime.props.push({ type: 'brazier', x: bx, y: by, seed: i * 17 + 3, color: biome.accent });
    }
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
  const bossCount = ms.twinned ? 2 : 1;
  const bossDmg = computeMonsterDamage({ tier, rarity: 'boss', archetype: 'boss', mapStats: ms });
  for (let b=0; b<bossCount; b++) {
    const bossHp = baseHp * 28 * eliteLife;
    addEnemy({
      id: 99990 + b, type: 'boss', biomeId: biome.id, name: b===1 ? `${biome.boss} (Twin)` : biome.boss,
      rarity:'boss', isBoss:true,
      x: bossRoom.cx*TILE_SIZE + 32 + (b===1?70:0), y: bossRoom.cy*TILE_SIZE + 32,
      r: 38, hp: bossHp, maxHp: bossHp, es: bossHp*0.2, maxEs: bossHp*0.2,
      dmg: bossDmg, speed: 120 * spdMult, atkCd: 1.4, specialCd: 3.6 + b*1.2,
      mods: [{ id:'boss_mod', name:'Map Boss', color:'#f59e0b' }],
      burn:0, chill:0, shock:0, poison:0, bleed:0, hitFlash:0,
      ...createEnemyAiFields('boss', true)
    });
  }
  const boss = runtime.enemies.find(e => e.isBoss)!;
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
  const invasion = !mirage && !sealed && spawnExiles(rooms.filter(r => r !== startRoom && r !== bossRoom), boss, lb, baseHp);
  if (invasion) showLootBanner('Anarchy! 20 Rogue Exiles have invaded this map!', 'text-red-400');

  const rollMechanicCount = (bonusChancePct, extraIfPresent, baseCountWhenPresent = 1) => {
    if (mirage || sealed) return 0;
    const chance = Math.max(0, Math.min(100, ATLAS_BASE_SPAWN_CHANCE + (bonusChancePct || 0)));
    if ((Math.random() * 100) >= chance) return 0;
    return baseCountWhenPresent + Math.max(0, Math.round(extraIfPresent || 0));
  };

  const legionCount = rollMechanicCount(lb.legionChance, lb.extraLegions, 1);
  const ritualCount = rollMechanicCount(lb.ritualChance, lb.extraRituals, 2);
  const breachCount = rollMechanicCount(lb.breachChance, lb.extraBreaches, 1);

  // Assign the largest encounters first. Consume distinct anchors before reuse.
  const available = rooms.slice(1).filter(r=>r!==bossRoom)
    .map(room=>({room,space:clearance(grid,room),tie:Math.random()}))
    .sort((a,b)=>b.space-a.space || a.tie-b.tie).map(entry=>entry.room);
  // Keep the arrival, copied encounters and their interaction points clear of the djinn.
  const occupied = copy ? [runtime.player, ...copy.shrines, ...copy.strongboxes,
    ...Object.values(copy.leagues).flat()] : [];
  const free = available.filter(room => !occupied.some(point =>
    Math.hypot(room.cx*TILE_SIZE+32-point.x, room.cy*TILE_SIZE+32-point.y) < 160));
  // On maps with every anchor occupied, still avoid spawning on the player.
  if (!free.length) free.push(...available.filter(room =>
    Math.hypot(room.cx*TILE_SIZE+32-runtime.player.x, room.cy*TILE_SIZE+32-runtime.player.y) > 160));
  const pool = [...free];
  const reserve = (count:number) => Array.from({length:count}, (_,i)=>pool.shift() ?? available[i%available.length]);
  const legionRooms = reserve(legionCount);
  const ritualRooms = reserve(ritualCount);
  const breachRooms = reserve(breachCount);
  const takeRoom = () => {
    if (!pool.length) pool.push(...(free.length ? free : available));
    return pool.splice(Math.floor(Math.random()*pool.length),1)[0];
  };

  let mirageEntry: Omit<NonNullable<typeof runtime.leagues.mirage>, 'encounters'>;
  if (mirage) {
    const center = takeRoom();
    mirage.x = center.cx * TILE_SIZE + 32;
    mirage.y = center.cy * TILE_SIZE + 32;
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
      const bosses = wish === 'bosses';
      for (let i = 0; i < (bosses ? 3 : 12); i++) {
        const room = takeRoom();
        const nextMob = rollPack(biome.mobs);
        for (let j = 0; j < (bosses ? 2 : 10); j++) {
          const a = j * Math.PI / 5;
          const x = room.cx * TILE_SIZE + 32 + (bosses ? (j ? 60 : -60) : 90 * Math.cos(a));
          const y = room.cy * TILE_SIZE + 32 + (bosses ? 0 : 90 * Math.sin(a));
          if (bosses) addEnemy({ ...structuredClone(boss), id:100000 + i * 2 + j, x, y });
          else spawnMob(x, y, nextMob(), j === 0 ? 'rare' : 'normal');
        }
      }
    }
  } else if (!sealed && Math.random() < MIRAGE_CHANCE) {
    const room = takeRoom();
    mirageEntry = { x:room.cx*TILE_SIZE+32, y:room.cy*TILE_SIZE+32, wish:rollWish(), layout };
  }

  // Spawn guarded shrines and strongboxes in unclaimed rooms.
  const shrineTarget = copy ? 0 : (1 + (Math.random() < 0.55 ? 1 : 0)) + Math.max(0, Math.round(lb.extraShrines || 0));
  for (let si = 0; si < shrineTarget; si++) {
    const rm = takeRoom();
    const sx = rm.cx * TILE_SIZE + 32;
    const sy = rm.cy * TILE_SIZE + 32;
    if (!isWalkable(sx, sy)) continue;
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

  // Strongboxes have their own capped rewards, so sealed places leave them out.
  const boxTarget = sealed ? 0 : copy ? copy.strongboxes.length : (1 + (Math.random() < 0.55 ? 1 : 0)) + Math.max(0, Math.round(lb.extraStrongboxes || 0));
  for (let bi = runtime.strongboxes.length; bi < boxTarget + (wish === 'boxes' ? 3 : 0); bi++) {
    const rm = takeRoom();
    const bx = rm.cx * TILE_SIZE + 18;
    const by = rm.cy * TILE_SIZE + 18;
    if (!isWalkable(bx, by)) continue;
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


  for (let i = 0; i < breachCount; i++) {
    const rm = breachRooms[i];
    const bx = rm.cx * TILE_SIZE + 32, by = rm.cy * TILE_SIZE + 32;
    if (isWalkable(bx, by)) {
      const baseBreachDur = Math.min(15, 11 + (lb.breachDur || 0));
      runtime.leagues.breaches.push({
        id: i + 1, x: bx, y: by, state: 'closed',
        radius: 26, maxR: Math.min(MAX_BREACH_RADIUS, Math.round(410 * (1 + (lb.breachRadius || 0)))),
        timer: baseBreachDur, maxTimer: baseBreachDur, elapsed: 0,
        spawnCd: 0.4, kills: 0, bossSpawned: false, hands: [], blessedPets: [], dropMult: 1
      });
    }
  }

  const abyssCount = rollMechanicCount(lb.abyssChance, lb.extraAbysses, 1);
  for (let i = 0; i < abyssCount; i++) {
    const rm = takeRoom();
    const ax = rm.cx * TILE_SIZE + 32, ay = rm.cy * TILE_SIZE + 32;
    if (!isWalkable(ax, ay)) continue;
    const numPits = 4 + lb.abyssPits;
    const pts = [{ x: ax, y: ay }];
    for (let p = 0; p < numPits; p++) {
      const prev = pts[pts.length - 1];
      // Sweep a full circle so a bad random direction cannot strand a pit in a wall.
      const phase = Math.random() * Math.PI * 2;
      for (let tries = 0; tries < 32; tries++) {
        const angle = phase + tries * Math.PI / 16;
        const d = 220 + Math.random() * 180;
        const dx = Math.cos(angle)*d, dy = Math.sin(angle)*d;
        if ([.25,.5,.75,1].every(t=>isWalkable(prev.x+t*dx,prev.y+t*dy))) {
          pts.push({ x:prev.x+dx, y:prev.y+dy });
          break;
        }
      }
      if (pts.length===p+1) {
        if (!p) break;
        pts.push({ ...pts[p-1] });
      }
    }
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

  for (let i = 0; i < ritualCount; i++) {
    const rm = ritualRooms[i];
    const rx = rm.cx * TILE_SIZE + 32, ry = rm.cy * TILE_SIZE + 32;
    if (!isWalkable(rx, ry)) continue;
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

  for (let i = 0; i < legionCount; i++) {
    const rm = legionRooms[i];
    const lx = rm.cx * TILE_SIZE + 32, ly = rm.cy * TILE_SIZE + 32;
    if (!isWalkable(lx, ly)) continue;
    const baseDur = 13 + (lb.legionDur || 0);
    runtime.leagues.legions.push({
      id: i + 1, x: lx, y: ly, state: 'dormant', // dormant -> stasis -> combat -> done
      timer: baseDur, maxTimer: baseDur, radius: 720,
      brokenCount: 0, totalSpawned: 0, kills: 0, hoards: [],
      blessedPets: [], dropMult: 1
    });
  }

  const expeditionCount = rollMechanicCount(lb.expeditionChance, lb.extraExpeditions, 1);
  for (let i = 0; i < expeditionCount; i++) {
    const rm = takeRoom();
    const exX = rm.cx * TILE_SIZE + 32, exY = rm.cy * TILE_SIZE + 32;
    if (!isWalkable(exX, exY)) continue;
    if (typeof createExpeditionSite === 'function') {
      runtime.leagues.expeditions.push(createExpeditionSite(i + 1, exX, exY, lb));
    }
  }

  const afterlightCount = rollMechanicCount(lb.afterlightChance, lb.extraAfterlights, 1);
  for (let i = 0; i < afterlightCount; i++) {
    const rm = takeRoom();
    const alX = rm.cx * TILE_SIZE + 32, alY = rm.cy * TILE_SIZE + 32;
    if (!isWalkable(alX, alY)) continue;
    if (typeof createAfterlightProcession === 'function') {
      runtime.leagues.afterlights.push(createAfterlightProcession(i + 1, alX, alY, lb));
    }
  }

  const extraConvoyProc = (lb.extraOutlawConvoys || 0) + (Math.random() < (lb.extraOutlawConvoyChance || 0) ? 1 : 0);
  const outlawCount = rollMechanicCount(lb.outlawChance, extraConvoyProc, 1);
  for (let i = 0; i < outlawCount; i++) {
    const rm = takeRoom();
    const olX = rm.cx * TILE_SIZE + 32, olY = rm.cy * TILE_SIZE + 32;
    if (!isWalkable(olX, olY)) continue;
    if (typeof createOutlawConvoy === 'function') {
      runtime.leagues.outlaws.push(createOutlawConvoy(i + 1, olX, olY, lb));
    }
  }
  if (rollMechanicCount(lb.overrealmChance, 0)) {
    const room = takeRoom();
    const x = (room.cx + 0.5) * TILE_SIZE, y = (room.cy + 0.5) * TILE_SIZE;
    if (isWalkable(x, y)) {
      // Snapshot normal packs before anything moves or dies. Exclude the map
      // bosses and league guards, and leave the arrival point clear.
      const points = runtime.enemies.slice(0, mapPackCount)
        .map(m => ({ x:m.x, y:m.y, rarity:m.rarity, distance:Math.hypot(m.x - x, m.y - y) }))
        .filter(p => p.distance >= 160)
        .sort((a, b) => a.distance - b.distance);
      runtime.leagues.overrealm = [{ x, y, kind:'entry', points, mapPackCount }];
    }
  }
  if (opts.deliriousPct>0 || rollMechanicCount(lb.deliriumChance,0,1)) {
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
}

export { isWalkable } from './placement';
