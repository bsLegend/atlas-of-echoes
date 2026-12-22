import { rollPack } from '../../data/enemyArchetypes';
import { keyHints } from '../../ui/keyHints';
import { restoreParent, suspendMirage } from './sideArea';
import { BIOMES } from '../../data/biomes';

import { TILE_SIZE } from '../../data/constants';

import { balanceBonusOrb, CURRENCIES } from '../../data/currencies';

import { ABYSS_CHEST_TYPES, rollAbyssChestType } from '../../data/leagues';

import { awardLeaguePoint, getLeagueBonuses, recordLeagueQuestProgress, spawnLeagueMob } from './shared';

import { passesLootFilter, cloneDroppedItem, dropLootAt } from '../loot';

import { isWalkable } from '../mapGen';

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

  const rolls = 9 + (lb.abyssTroveRolls || 0) + empLvl + (cType === 'armoury' ? 2 : 0);
  for (let i = 0; i < rolls; i++) {
    dropLootAt(x, y, 2.8, { source:'abyss', rarity:'rare', tierBoost:0.85, petIds: abPets, dropMult });
  }

  // Guaranteed T3+ Smart Rare (twinned/tripled by dropMult!)
  const smartTier = Math.random() < 0.35 ? 4 : 3;
  const baseRare = makeItem(null, 'rare', (runtime.monsterLevel || 1) + 1, 0.9, { lootTier: smartTier, rarityBonus: 2.8, allowFractured: true });
  if (passesLootFilter({kind:'item', item:baseRare})) audio?.playDrop?.(3);
  for (let d = 0; d < dropMult; d++) {
    const copy = cloneDroppedItem(baseRare);
    runtime.groundLoot.push({ kind:'item', item:copy, x, y, tx:x+(Math.random()-0.5)*64, ty:y+(Math.random()-0.5)*56, t:0 });
    recordDropFeed({ kind:'item', item:copy });
  }
  if (cType === 'armoury') {
    const armRare = makeItem(null, 'rare', (runtime.monsterLevel || 1) + 1, 0.95, { lootTier: Math.random() < 0.4 ? 4 : 3, rarityBonus: 2.9, allowFractured: true });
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
    suspended: suspendMirage(),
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

  const DW = 44;
  runtime.inAbyssDepths = true;
  runtime.mode = 'map';
  runtime.biome = BIOMES.find(b=>b.id==='toxic_sewer') || BIOMES[0];
  runtime.monsterLevel = runtime.savedParentMap.monsterLevel + 2;
  runtime.mapW = DW; runtime.mapH = DW;
  runtime.grid = new Uint8Array(DW * DW);
  runtime.explored = new Uint8Array(DW * DW);
  runtime.chunks = new Map();
  clearBladeVortex();
  resetCurseSupports(); runtime.brands = []; runtime.brandMeteors = []; runtime.totems = [];
  runtime.enemies = []; runtime.projectiles = []; runtime.enemyProjs = [];
  runtime.hazards = []; runtime.effects = []; runtime.particles = [];
  runtime.groundLoot = []; runtime.props = []; runtime.portalPos = null; runtime.targetEnemy = null;
  runtime.leagues = { breaches:[], abysses:[], rituals:[], legions:[], expeditions:[], afterlights:[] };

  const chambers = [
    { x:4,  y:4,  w:9,  h:9,  cx:8,  cy:8  },
    { x:14, y:6,  w:10, h:10, cx:19, cy:11 },
    { x:15, y:19, w:11, h:10, cx:20, cy:24 },
    { x:28, y:17, w:9,  h:10, cx:32, cy:22 },
    { x:27, y:29, w:13, h:12, cx:33, cy:35 }
  ];
  chambers.forEach(ch => {
    for (let y = ch.y; y < ch.y + ch.h; y++) for (let x = ch.x; x < ch.x + ch.w; x++) runtime.grid[y * DW + x] = 1;
  });
  for (let i = 1; i < chambers.length; i++) {
    const a = chambers[i - 1], b = chambers[i];
    let x = a.cx, y = a.cy;
    while (x !== b.cx) { for (let dy = -1; dy <= 1; dy++) runtime.grid[Math.max(2, Math.min(DW - 3, y + dy)) * DW + x] = 1; x += Math.sign(b.cx - x); }
    while (y !== b.cy) { for (let dx = -1; dx <= 1; dx++) runtime.grid[y * DW + Math.max(2, Math.min(DW - 3, x + dx))] = 1; y += Math.sign(b.cy - y); }
  }

  const startX = chambers[0].cx * TILE_SIZE + 32, startY = chambers[0].cy * TILE_SIZE + 32;
  runtime.player.x = startX; runtime.player.y = startY;

  // Populate dense underground Abyss packs
  const packMul = 1 + (lb.abyssDensity || 0);
  for (let ci = 1; ci < chambers.length - 1; ci++) {
    const ch = chambers[ci];
    const nextMob = rollPack(['stalker','juggernaut','bats','golem','weaver']);
    const cnt = Math.round(18 * packMul);
    for (let k = 0; k < cnt; k++) {
      const mx = (ch.x + 1 + Math.random() * (ch.w - 2)) * TILE_SIZE;
      const my = (ch.y + 1 + Math.random() * (ch.h - 2)) * TILE_SIZE;
      if (isWalkable(mx, my)) {
        const mt = nextMob();
        spawnLeagueMob(mx, my, mt, k < 3 ? 'rare' : (k < 8 ? 'magic' : 'normal'), { isAbyss:true, inDepths:true });
      }
    }
    runtime.props.push({ type:'abyss_chest', chestType: rollAbyssChestType(), x:ch.cx * TILE_SIZE + 32, y:ch.cy * TILE_SIZE + 32, opened:false });
    runtime.props.push({ type:'brazier', x:(ch.x + 1) * TILE_SIZE + 32, y:(ch.y + 1) * TILE_SIZE + 32, seed:ci*31, color:'#4ade80' });
  }

  // Final Lich Sanctuary
  const bossCh = chambers[chambers.length - 1];
  const bx = bossCh.cx * TILE_SIZE + 32, by = bossCh.cy * TILE_SIZE + 32;
  spawnLeagueMob(bx, by, 'weaver', 'rare', { isAbyss:true, inDepths:true, isLeagueBoss:true, isAbyssBoss:true, customName:'Ulaman, Abyssal Lich' });
  spawnLeagueMob(bx - 110, by - 70, 'golem', 'rare', { isAbyss:true, inDepths:true, isLeagueBoss:true, customName:'Stygian Spire' });
  const nextGuard = rollPack(['stalker', 'juggernaut']);
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    const gx = bx + Math.cos(a) * 145, gy = by + Math.sin(a) * 145;
    if (isWalkable(gx, gy)) spawnLeagueMob(gx, gy, nextGuard(), k < 3 ? 'rare' : 'magic', { isAbyss:true, inDepths:true });
  }
  runtime.props.push({ type:'brazier', x:bx - 140, y:by + 120, seed:91, color:'#4ade80' });
  runtime.props.push({ type:'brazier', x:bx + 140, y:by + 120, seed:97, color:'#4ade80' });

  runtime.depthsState = {
    abyssId: ab ? ab.id : 0,
    dropMult,
    blessedPets,
    bossKilled: false,
    entrancePortal: { x: startX, y: startY },
    exitPortal: null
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
