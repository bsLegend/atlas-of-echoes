import { areaItemLevel } from '../campaign/area';
import { rollPack } from '../../data/enemyArchetypes';
import { keyHints } from '../../ui/keyHints';
import { restoreParent, suspendParent } from './sideArea';
import { BIOMES } from '../../data/biomes';

import { TILE_SIZE } from '../../data/constants';

import { balanceBonusOrb, CURRENCIES } from '../../data/currencies';

import { ABYSS_CHEST_TYPES, rollAbyssChestType } from '../../data/leagues';

import { awardLeaguePoint, getLeagueBonuses, recordLeagueQuestProgress, spawnLeagueMob } from './shared';

import { passesLootFilter, cloneDroppedItem, dropLootAt } from '../loot';

import { isWalkable } from '../mapGen';

import { depthsPlan, spotInStop } from '../realmPlans';

import { audio } from '../../render/audio';

import { Engine3D } from '../../render/engine3d';

import { makeItem } from '../../state/items';

import { saveGame } from '../../state/save';

import { resetCurseSupports, clearBladeVortex, runtime } from '../../state/store';

import { recordCurrencyDrop, recordLeagueRun } from '../../state/tracker';

import { recordDropFeed, showLootBanner, updateHUD } from '../../ui/hud';



export function dropAbyssChestHoard(x, y, chestType = 'trove', opts: Record<string, any> = {}) {
  const cType = (chestType && ABYSS_CHEST_TYPES[chestType]) ? chestType : 'trove';
  const cMeta = ABYSS_CHEST_TYPES[cType];
  const abPets = opts.blessedPets || [];
  const dropMult = Math.max(1, opts.dropMult || 1);
  const empLvl = Math.min(3, opts.empoweredLevel || 0);
  const lb = getLeagueBonuses(abPets);

  const rolls = 9 + (lb.abyssTroveRolls || 0) + empLvl + (cType === 'armory' ? 2 : 0);
  for (let i = 0; i < rolls; i++) {
    dropLootAt(x, y, 2.8, { source:'abyss', rarity:'rare', tierBoost:0.85, petIds: abPets, dropMult });
  }

  // Guaranteed T3-T4 Smart Rare (twinned/tripled by dropMult!)
  const smartTier = Math.random() < 0.35 ? 4 : 3;
  const baseRare = makeItem(null, 'rare', areaItemLevel() + 1, 0.9, { lootTier: smartTier, rarityBonus: 2.8, allowFractured: true });
  if (passesLootFilter({kind:'item', item:baseRare})) audio?.playDrop?.(3);
  for (let d = 0; d < dropMult; d++) {
    const copy = cloneDroppedItem(baseRare);
    runtime.groundLoot.push({ kind:'item', item:copy, x, y, tx:x+(Math.random()-0.5)*64, ty:y+(Math.random()-0.5)*56, t:0 });
    recordDropFeed({ kind:'item', item:copy });
  }
  if (cType === 'armory') {
    const armRare = makeItem(null, 'rare', areaItemLevel() + 1, 0.95, { lootTier: Math.random() < 0.4 ? 4 : 3, rarityBonus: 2.9, allowFractured: true });
    for (let d = 0; d < dropMult; d++) {
      const copy2 = cloneDroppedItem(armRare);
      runtime.groundLoot.push({ kind:'item', item:copy2, x, y, tx:x+(Math.random()-0.5)*64, ty:y+(Math.random()-0.5)*56, t:0 });
      recordDropFeed({ kind:'item', item:copy2 });
    }
  }

  // Buffed Abyssal Eyes & PoE2 Abyssal Bones + Omens
  const eyeAmt = (4 + Math.floor(Math.random() * 4)) * dropMult;
  if (passesLootFilter({kind:'currency', curId:'abyss_eye'})) audio.playDrop(CURRENCIES.abyss_eye.tier);
  runtime.groundLoot.push({ kind:'currency', curId:'abyss_eye', amt:eyeAmt, x, y, tx:x-24, ty:y+16, t:0 });
  recordCurrencyDrop('abyss_eye', eyeAmt);
  recordDropFeed({ kind:'currency', curId:'abyss_eye', amt:eyeAmt });

  const boneAmt = (1 + Math.floor(Math.random() * 2)) * dropMult;
  if (passesLootFilter({kind:'currency', curId:'abyss_bone'})) audio.playDrop(CURRENCIES.abyss_bone.tier);
  runtime.groundLoot.push({ kind:'currency', curId:'abyss_bone', amt:boneAmt, x, y, tx:x-28, ty:y-16, t:0 });
  recordCurrencyDrop('abyss_bone', boneAmt);
  recordDropFeed({ kind:'currency', curId:'abyss_bone', amt:boneAmt });

  if (Math.random() < (opts.inDepths ? 0.35 : 0.18)) {
    if (passesLootFilter({kind:'currency', curId:'ancient_bone'})) audio.playDrop(CURRENCIES.ancient_bone.tier);
    runtime.groundLoot.push({ kind:'currency', curId:'ancient_bone', amt:dropMult, x, y, tx:x+26, ty:y-18, t:0 });
    recordCurrencyDrop('ancient_bone', dropMult);
    recordDropFeed({ kind:'currency', curId:'ancient_bone', amt:dropMult });
  }
  if (Math.random() < (cType === 'coffer' || cType === 'cache' ? 0.45 : 0.28)) {
    if (passesLootFilter({kind:'currency', curId:'abyss_omen'})) audio.playDrop(CURRENCIES.abyss_omen.tier);
    runtime.groundLoot.push({ kind:'currency', curId:'abyss_omen', amt:dropMult, x, y, tx:x-18, ty:y-24, t:0 });
    recordCurrencyDrop('abyss_omen', dropMult);
    recordDropFeed({ kind:'currency', curId:'abyss_omen', amt:dropMult });
  }

  const tr = Math.random();
  const coreC = (lb.abyssJewelBonus ? 0.332 : 0.28) + (lb.abyssGemTrove ? 0.25 : 0);
  let cid = tr < coreC ? 'energy_core' : (tr < 0.72 ? 'chaos' : 'exalted');
  if (cType === 'coffer') {
    const cr = Math.random();
    cid = cr < 0.025 ? 'divine' : cr < 0.05 ? 'annulment' : cr < 0.55 ? 'exalted' : 'chaos';
  } else if (cType === 'cache') {
    cid = 'energy_core';
  }
  cid = balanceBonusOrb(cid);
  if (passesLootFilter({kind:'currency', curId:cid})) audio.playCurrencyDrop(cid);
  runtime.groundLoot.push({ kind:'currency', curId:cid, amt:dropMult, x, y, tx:x+26, ty:y+14, t:0 });
  recordCurrencyDrop(cid, dropMult);
  recordDropFeed({ kind:'currency', curId:cid, amt:dropMult });

  runtime.effects.push({ type:'slam', x, y, r:125, life:0.42, maxLife:0.42, color: cMeta.color });
  return cMeta;
}

export function openAbyssTrove(ab) {
  if (!ab.trove || ab.trove.opened) return;
  ab.trove.opened = true;
  ab.state = 'done';
  const dropMult = Math.max(1, ab.dropMult || 1);
  const cMeta = dropAbyssChestHoard(ab.trove.x, ab.trove.y, ab.trove.chestType || 'trove', {
    blessedPets: ab.blessedPets || [], dropMult, empoweredLevel: ab.empoweredLevel || 0, inDepths: false
  });
  recordLeagueQuestProgress('abyss', 'abyssTroves', 1);
  recordLeagueQuestProgress('abyss', 'abyssMaxTier', runtime.mapTier || 1, 'max');
  recordLeagueRun('abyss', 'completed');
  awardLeaguePoint('abyss', `${cMeta.icon} ${cMeta.name.toUpperCase()} OPENED!${dropMult>1?` (${dropMult}× LOOT!)`:''}`);
  saveGame();
}

export function openAbyssalChamberChest(pr) {
  if (!pr || pr.opened) return false;
  pr.opened = true;
  const ds = runtime.depthsState || {};
  const dropMult = Math.max(1, ds.dropMult || 1);
  const cMeta = dropAbyssChestHoard(pr.x, pr.y, pr.chestType || 'trove', {
    blessedPets: ds.blessedPets || [], dropMult, empoweredLevel: 1, inDepths: true
  });
  recordLeagueQuestProgress('abyss', 'abyssTroves', 1);
  showLootBanner(`${cMeta.icon} ${cMeta.name.toUpperCase()} PLUNDERED!${dropMult>1?` (${dropMult}× LOOT!)`:''}`, 'text-emerald-300');
  updateHUD(); saveGame();
  return true;
}

export function enterAbyssalDepths(ab) {
  if (runtime.mode !== 'map' || runtime.inAbyssDepths) return false;
  if (ab?.depthsPortal?.locked) {
    showLootBanner('\uE13F ABYSSAL DEPTHS PORTAL IS SEALED!', 'text-red-400');
    return false;
  }
  if (ab && ab.depthsPortal) { ab.depthsPortal.entered = true; ab.state = 'done'; }
  const dropMult = Math.max(1, ab?.dropMult || 1);
  const blessedPets = ab?.blessedPets ? [...ab.blessedPets] : [];
  const lb = getLeagueBonuses(blessedPets);

  runtime.savedParentMap = {
    suspended: suspendParent(),
    mode: runtime.mode,
    biome: runtime.biome,
    mapTier: runtime.mapTier,
    monsterLevel: runtime.monsterLevel,
    mapMods: runtime.mapMods,
    mapCorrupted: runtime.mapCorrupted,
    mapVaalImplicit: runtime.mapVaalImplicit,
    mapRarity: runtime.mapRarity,
    mapCompleted: runtime.mapCompleted,
    mapStats: runtime.mapStats,
    mapW: runtime.mapW,
    mapH: runtime.mapH,
    grid: runtime.grid,
    explored: runtime.explored,
    chunks: runtime.chunks,
    enemies: runtime.enemies,
    totalMapMobs: runtime.totalMapMobs,
    projectiles: runtime.projectiles,
    enemyProjs: runtime.enemyProjs,
    hazards: runtime.hazards,
    effects: runtime.effects,
    particles: runtime.particles,
    groundLoot: runtime.groundLoot,
    props: runtime.props,
    portalPos: runtime.portalPos,
    leagues: runtime.leagues,
    ritual: runtime.ritual,
    playerX: runtime.player.x,
    playerY: runtime.player.y,
    zoneTitle: document.getElementById('zoneTitle').textContent,
    zoneSub: document.getElementById('zoneSub').textContent
  };

  const plan = depthsPlan(Math.random), px = (tile: number) => (tile + .5) * TILE_SIZE;
  runtime.inAbyssDepths = true;
  runtime.mode = 'map';
  runtime.biome = BIOMES.find(b=>b.id==='toxic_sewer') || BIOMES[0];
  runtime.monsterLevel = runtime.savedParentMap.monsterLevel + 2;
  runtime.mapW = runtime.mapH = plan.size;
  runtime.grid = plan.grid;
  runtime.mapFeatures = plan.features;
  runtime.explored = new Uint8Array(plan.grid.length);
  runtime.chunks = new Map();
  clearBladeVortex();
  resetCurseSupports(); runtime.brands = []; runtime.brandMeteors = []; runtime.totems = [];
  runtime.enemies = []; runtime.projectiles = []; runtime.enemyProjs = [];
  runtime.hazards = []; runtime.effects = []; runtime.particles = [];
  runtime.groundLoot = []; runtime.props = []; runtime.portalPos = null; runtime.targetEnemy = null;
  runtime.leagues = { breaches:[], abysses:[], rituals:[], legions:[], expeditions:[], afterlights:[] };

  const startX = px(plan.start.x), startY = px(plan.start.y);
  runtime.player.x = startX; runtime.player.y = startY;

  // Populate dense underground Abyss packs
  const packMul = 1 + (lb.abyssDensity || 0);
  for (const stop of plan.stops) {
    const nextMob = rollPack(['stalker','juggernaut','bats','golem','weaver']);
    const cnt = Math.round(stop.mobs * packMul);
    for (let k = 0; k < cnt; k++) {
      const spot = spotInStop(stop);
      if (spot) spawnLeagueMob(spot.x, spot.y, nextMob(), k < stop.rares ? 'rare' : (k < stop.rares + stop.magics ? 'magic' : 'normal'), { isAbyss:true, inDepths:true });
    }
    if (stop.chest) runtime.props.push({ type:'abyss_chest', chestType: rollAbyssChestType(), x:px(stop.x), y:px(stop.y), opened:false });
  }

  // Final Lich Sanctuary
  const bx = px(plan.arena.x), by = px(plan.arena.y);
  spawnLeagueMob(bx, by, 'weaver', 'rare', { isAbyss:true, inDepths:true, isLeagueBoss:true, isAbyssBoss:true, customName:'Ulaman, Abyssal Lich' });
  spawnLeagueMob(bx - 110, by - 70, 'golem', 'rare', { isAbyss:true, inDepths:true, isLeagueBoss:true, customName:'Stygian Spire' });
  const nextGuard = rollPack(['stalker', 'juggernaut']);
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    const gx = bx + Math.cos(a) * 230, gy = by + Math.sin(a) * 230;
    if (isWalkable(gx, gy)) spawnLeagueMob(gx, gy, nextGuard(), k < 3 ? 'rare' : 'magic', { isAbyss:true, inDepths:true });
  }
  const lamps = plan.lamps.map(l => ({ x:px(l.x), y:px(l.y) }));
  for (let i = 0; i < 8; i++) {
    const a = (i + .5) / 8 * Math.PI * 2, r = (plan.arena.r - 1.8) * TILE_SIZE;
    lamps.push({ x:bx + Math.cos(a) * r, y:by + Math.sin(a) * r });
  }
  lamps.forEach((l, i) => { if (isWalkable(l.x, l.y)) runtime.props.push({ type:'brazier', ...l, seed:31 + i * 7, color:'#4ade80' }); });

  runtime.depthsState = {
    abyssId: ab ? ab.id : 0,
    dropMult,
    blessedPets,
    bossKilled: false,
    entrancePortal: { x: startX, y: startY },
    exitPortal: null,
    bossArena: { x: bx, y: by }
  };
  runtime.totalMapMobs = runtime.enemies.length;
  document.getElementById('zoneTitle').textContent = `Abyssal Depths (Subrealm • T${runtime.mapTier})`;
  document.getElementById('zoneSub').textContent = keyHints(`Monster Lv. ${runtime.monsterLevel} • Slay the Abyssal Lich • [T] Return`);
  recordLeagueQuestProgress('abyss', 'abyssDepths', 1);
  recordLeagueRun('abyss', 'completed');
  audio.playAbyssCrack();
  showLootBanner(`\uE139 ENTERED ABYSSAL DEPTHS!${dropMult>1?` (${dropMult}× DROPS!)`:''}`, 'text-emerald-300');
  if (typeof Engine3D !== 'undefined' && Engine3D.active) Engine3D.rebuildLevel();
  updateHUD(); saveGame();
  return true;
}

export function exitAbyssalDepths() {
  if (!runtime.inAbyssDepths || !runtime.savedParentMap) return false;
  const s = runtime.savedParentMap;
  runtime.inAbyssDepths = false;
  runtime.depthsState = null;
  restoreParent();
  runtime.mode = s.mode;
  runtime.biome = s.biome;
  runtime.mapTier = s.mapTier;
  runtime.monsterLevel = s.monsterLevel;
  runtime.mapMods = s.mapMods;
  runtime.mapCorrupted = !!s.mapCorrupted;
  runtime.mapVaalImplicit = s.mapVaalImplicit || null;
  runtime.mapRarity = s.mapRarity || 'normal';
  runtime.mapCompleted = !!s.mapCompleted;
  runtime.mapStats = s.mapStats;
  runtime.mapW = s.mapW;
  runtime.mapH = s.mapH;
  runtime.grid = s.grid;
  runtime.explored = s.explored;
  runtime.chunks = s.chunks;
  clearBladeVortex();
  resetCurseSupports(); runtime.brands = []; runtime.brandMeteors = []; runtime.totems = [];
  runtime.enemies = s.enemies;
  runtime.totalMapMobs = s.totalMapMobs;
  runtime.projectiles = []; runtime.enemyProjs = [];
  runtime.hazards = s.hazards;
  runtime.effects = []; runtime.particles = [];
  runtime.groundLoot = s.groundLoot;
  runtime.props = s.props;
  runtime.portalPos = s.portalPos;
  runtime.leagues = s.leagues;
  runtime.ritual = s.ritual;
  runtime.targetEnemy = null;
  runtime.player.x = s.playerX;
  runtime.player.y = s.playerY;
  document.getElementById('zoneTitle').textContent = s.zoneTitle;
  document.getElementById('zoneSub').textContent = s.zoneSub;
  audio.playAbyssCrack();
  showLootBanner('\uE10A RETURNED TO ATLAS MAP', 'text-cyan-300');
  if (typeof Engine3D !== 'undefined' && Engine3D.active) Engine3D.rebuildLevel();
  updateHUD(); saveGame();
  return true;
}
