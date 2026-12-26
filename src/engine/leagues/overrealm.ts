import { areaItemLevel } from '../campaign/area';
import { rollPack } from '../../data/enemyArchetypes';
import { restoreParent, suspendParent } from './sideArea';
import type { Enemy, OverrealmRun } from '../../types';
import { OVERREALM_BIOME } from '../../data/biomes';
import { TILE_SIZE } from '../../data/constants';
import { OVERREALM_CONTAIN_SHARE, OVERREALM_DAMAGE_MULT, OVERREALM_DISTURBANCES, OVERREALM_DOSSIER, OVERREALM_FLOORS, OVERREALM_MAP_FRACTION, OVERREALM_SHADOWS, SHADOW_QUALITIES } from '../../data/leagues';
import { audio } from '../../render/audio';
import { Engine3D } from '../../render/engine3d';
import { saveGame } from '../../state/save';
import { resetCurseSupports, clearBladeVortex, runtime, state } from '../../state/store';
import { recordLeagueRun } from '../../state/tracker';
import { showLootBanner, showShadowReward, updateHUD } from '../../ui/hud';
import { makeItem } from '../../state/items';
import { cloneDroppedItem, passesLootFilter, bankGroundLoot, dropLootAt, playItemDropSound } from '../loot';
import { INVERSE_IMAGE_CHANCE, rollInverseImage } from '../../data/inverseImages';
import { isWalkable } from '../mapGen';
import { rollLeagueCurrencyMultiplier, startLeagueEncounter, type LeagueProc } from '../pactspirits';
import { rebuildSpatial } from '../spatial';
import { spawnFloater } from '../update';
import { getLeagueBonuses, recordLeagueQuestProgress, spawnLeagueMob } from './shared';

const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

function resetCombat() {
  runtime.projectiles = [];
  runtime.enemyProjs = [];
  runtime.pendingEchoCasts = [];
  runtime.pendingBarrageShots = [];
  runtime.phantasms = [];
  runtime.storm = runtime.crawler = undefined;
  runtime.effects = [];
  runtime.particles = [];
  runtime.floaters = [];
  runtime.consecratedZones = [];
  runtime.targetEnemy = null;
  runtime.mouse.left = runtime.mouse.right = false;
}

function refreshMap() {
  rebuildSpatial();
  // Later floors reuse the same terrain and scenery.
  if (Engine3D.active && (!runtime.overrealm || runtime.overrealm.floor === 1)) Engine3D.rebuildLevel();
  updateHUD();
}

function enterOverrealm(entry: { x:number, y:number }, proc: LeagueProc) {
  // Retain the original map by reference. Tier, modifiers and player resources
  // stay live, while encounters and their timers are suspended.
  const { biome, mapW, mapH, grid, explored, chunks, enemies, totalMapMobs, props,
    hazards, groundLoot, portalPos, leagues, ritual, shrines, strongboxes, player } = runtime;
  runtime.savedParentMap = {
    suspended: suspendParent(),
    world: { biome, mapW, mapH, grid, explored, chunks, enemies, totalMapMobs, props,
      hazards, groundLoot, portalPos, leagues, ritual, shrines, strongboxes },
    x: player.x, y: player.y, entry, originalLootCount: groundLoot.length,
    title: document.getElementById('zoneTitle').textContent,
    sub: document.getElementById('zoneSub').textContent
  };
  leagues.overrealm = []; // Single-use, including early exits.
  runtime.leagues = { breaches:[], abysses:[], rituals:[], legions:[], expeditions:[], afterlights:[], outlaws:[] };
  runtime.ritual = { tribute:0, completed:0, activeAltarId:null, offerings:[], rerolls:0, freeRerolls:0 };
  runtime.shrines = [];
  runtime.strongboxes = [];
  runtime.hazards = [];
  runtime.portalPos = null;
  runtime.biome = OVERREALM_BIOME;
  // Keep the map's collision grid and dimensions, with independent fog and scenery.
  runtime.chunks = new Map();
  runtime.explored = explored.slice();
  runtime.props = props.filter(p => p.type === 'brazier').map(p => ({ ...p, color:OVERREALM_BIOME.accent }));
  runtime.groundLoot = [];
  resetCombat();
  runtime.overrealm = {
    blessedPets:proc.pets, ordinaryQuantity:0.9, everyDoor:false,
    floor:0, phase:'hunt', seconds:0, floorKills:0, earlyFinishKills:0, shadowKills:[], keeperChance:2, advanceChance:0,
    shadows:[], iiq:0, iir:0, echo:0, currency:0, rare:0, unique:0, cardDropBonus:0, currencyEcho:0, upgrade:0, extra:0, cache:0, disturbance:null, eventTimer:0
  };
  recordLeagueRun('overrealm', 'started');
  startFloor(runtime.overrealm);
}

function collectShadow(run: OverrealmRun, lb: Record<string, any>) {
  let draw = Math.random() * OVERREALM_SHADOWS.reduce((sum, shadow) => sum + shadow.weight, 0);
  const shadow = OVERREALM_SHADOWS.find(s => (draw -= s.weight) < 0)!;
  let roll = Math.random() * 100;
  let tier = 0;
  while (tier < SHADOW_QUALITIES.length - 1 && roll >= SHADOW_QUALITIES[tier].weight) {
    roll -= SHADOW_QUALITIES[tier++].weight;
  }
  if (!run.shadows.length && lb.overrealmFirstOrange) tier = Math.max(2, tier);
  const upgradeChance = (runtime.mapTier >= 4 ? 15 : 0) + lb.overrealmEmpower;
  if (tier < SHADOW_QUALITIES.length - 1 && Math.random() * 100 < upgradeChance) tier++;
  const quality = SHADOW_QUALITIES[tier];
  const amount = shadow.amount * quality.multiplier;
  run[shadow.stat] += amount;
  const bonus = '+' + amount + '% ' + shadow.label;
  run.shadows.push({ quality:quality.name, name:shadow.name, bonus });
  recordLeagueQuestProgress('overrealm', 'overrealmShadows');
  showShadowReward(quality.name, shadow.name, bonus);
  audio.playPetProc();
}

function spawnAbnormality(x: number, y: number, rarity: string, role: Enemy['overrealmRole'], type?: string) {
  const boss = role === 'keeper' || role === 'hunter';
  const name = role === 'keeper' ? 'The Doorkeeper' : role === 'hunter' ? 'Doorhunter' : null;
  const mob = spawnLeagueMob(x, y, boss ? 'juggernaut' : type ?? pick(OVERREALM_BIOME.mobs), rarity,
    { overrealmRole:role, isLeagueBoss:boss, customName:name });
  const life = OVERREALM_FLOORS[runtime.overrealm.floor - 1].life * (role === 'keeper' ? 1.5 : 1);
  mob.hp = mob.maxHp *= life;
  mob.es = mob.maxEs *= life;
  mob.dmg *= boss ? OVERREALM_DAMAGE_MULT.boss : OVERREALM_DAMAGE_MULT.mob;
  // Spread the first ranged volleys across the opening rush.
  mob.atkCd += Math.random() * 1.2;
  return mob;
}

function spawnFloorPacks(dossier: number) {
  const { points, mapPackCount } = runtime.savedParentMap.entry;
  const count = Math.min(points.length, Math.round(mapPackCount * OVERREALM_MAP_FRACTION));
  const hunter = dossier >= OVERREALM_DOSSIER.hunter.at && Math.random() < 0.15;
  // Sample across the full map with a fresh offset per floor. Points are
  // nearest first so the timed objectives stay within the first few packs.
  const objectiveSpacing = 15;
  const offset = Math.random();
  let nextMob: () => string;
  for (let i = 0; i < count; i++) {
    const { x, y, rarity } = points[Math.floor((i + offset) * points.length / count)];
    const role = i === 3 * objectiveSpacing && hunter ? 'hunter' : 'pack';
    if (i % objectiveSpacing === 0) nextMob = rollPack(OVERREALM_BIOME.mobs);
    spawnAbnormality(x, y, role === 'pack' ? rarity : 'rare', role, role === 'pack' ? nextMob() : undefined);
    if (i === objectiveSpacing && dossier >= OVERREALM_DOSSIER.clock.at) {
      runtime.leagues.overrealm.push({ x, y, kind:'clock' });
    }
  }
}

function startFloor(run: OverrealmRun) {
  const lb = getLeagueBonuses(run.blessedPets);
  run.floor++;
  const floor = OVERREALM_FLOORS[run.floor - 1];
  // The Doorkeeper always guards the way out of the last floor.
  run.keeperChance = run.floor === OVERREALM_FLOORS.length ? 100 : Math.min(30, 2 + lb.overrealmKeeperChance);
  run.everyDoor = lb.overrealmEveryDoor;
  run.ordinaryQuantity = 0.9 * (100 - lb.overrealmPenalty) / 100;
  run.seconds = floor.seconds + (lb.overrealmTime || 0);
  run.advanceChance = floor.advance ? floor.advance + (lb.overrealmAdvance || 0) : 0;
  run.disturbance = Math.random() * 100 < 25 + (lb.overrealmDisturbance || 0) ? pick(OVERREALM_DISTURBANCES) : null;
  run.eventTimer = 2;
  recordLeagueQuestProgress('overrealm', 'overrealmMaxFloor', run.floor, 'max');
  run.phase = 'hunt';
  clearBladeVortex();
  resetCurseSupports(); runtime.brands = []; runtime.brandMeteors = []; runtime.totems = [];
  runtime.enemies = [];
  runtime.leagues.overrealm = [];
  const entry = runtime.savedParentMap.entry;
  runtime.player.x = entry.x;
  runtime.player.y = entry.y;
  const dossier = state.leagueStats.overrealmContained;
  spawnFloorPacks(dossier);
  runtime.totalMapMobs = runtime.enemies.length;
  run.floorKills = 0;
  const total = Math.max(1, runtime.totalMapMobs);
  run.earlyFinishKills = Math.ceil(total * OVERREALM_CONTAIN_SHARE);
  run.shadowKills = [Math.ceil(total * 0.2)];
  const secondChance = floor.secondShadow + lb.overrealmSecondShadow
    + (dossier >= OVERREALM_DOSSIER.secondShadow.at ? 20 : 0);
  if (Math.random() * 100 < secondChance) run.shadowKills.push(Math.ceil(total * 0.4));
  const next = Object.values(OVERREALM_DOSSIER).find(entry => dossier < entry.at);
  document.getElementById('zoneTitle').textContent = `Overrealm · Floor ${run.floor}/4 · T${runtime.mapTier}`;
  document.getElementById('zoneSub').textContent = next ? `Dossier ${dossier}/${next.at} · ${next.name}` : 'Dossier complete · +20% second Shadow chance';
  audio.playBreachOpen();
  refreshMap();
}

export function overrealmDropMult(run: OverrealmRun) {
  return rollLeagueCurrencyMultiplier(run.blessedPets) * (Math.random() * 100 < run.echo ? 2 : 1);
}

function reward(run: OverrealmRun, rolls: number, rarity: number, keeper = false) {
  // Fixed caches follow the Afterlight reliquary scale. Map and gear IIQ/IIR
  // already affect the regular monster drops through combat.ts.
  const lb = getLeagueBonuses(run.blessedPets);
  const quantity = (keeper ? 1 : run.ordinaryQuantity) * (1 + run.cache / 100);
  const count = Math.floor(rolls * quantity * (1 + (run.iiq + (lb.overrealmIiq || 0)) / 100) + Math.random());
  const bonus = rarity + (run.iir + (lb.overrealmIir || 0)) / 100;
  for (let i = 0; i < count; i++) {
    dropLootAt(runtime.player.x, runtime.player.y, bonus, {
      source:'overrealm', keeper, rarity:'rare', tierBoost:0.15 * run.floor, petIds:run.blessedPets, dropMult:overrealmDropMult(run)
    });
  }
}

function spawnPortalKeeper(x:number, y:number) {
  // Keep the approach clear even when the last kill happens in a corridor.
  for (let distance = 4; distance >= 1; distance--) {
    for (let i = 0; i < 8; i++) {
      const dx = Math.sin(i*Math.PI/4)*TILE_SIZE, dy = -Math.cos(i*Math.PI/4)*TILE_SIZE;
      let step = 0;
      while (step < distance && isWalkable(x+dx*(step+0.5), y+dy*(step+0.5))
        && isWalkable(x+dx*(step+1), y+dy*(step+1))) step++;
      if (step === distance) return spawnAbnormality(x+dx*step, y+dy*step, 'rare', 'keeper');
    }
  }
  return spawnAbnormality(x, y, 'rare', 'keeper');
}

function openPortal(run: OverrealmRun) {
  const guarded = runtime.leagues.overrealm.find(m => m.kind === 'guarded');
  const { x, y } = guarded || runtime.player;
  const advance = () => run.floor < OVERREALM_FLOORS.length && Math.random() * 100 < run.advanceChance;
  let kind = 'exit';
  if (run.phase === 'keeper') {
    if (advance()) kind = 'deeper';
  } else if (run.phase === 'hunt' && run.floorKills >= run.earlyFinishKills) {
    const encounter = () => Math.random() * 100 < run.keeperChance;
    if (run.everyDoor && encounter()) kind = 'guarded';
    else if (advance()) kind = 'deeper';
    else if (!run.everyDoor && encounter()) kind = 'guarded';
  }
  run.phase = kind === 'guarded' ? 'keeper' : 'cleared';
  runtime.leagues.overrealm = [{ x, y, kind }];
  // Cancel pending attacks without replacing an effects array being iterated.
  for (const effect of runtime.effects) {
    if (effect.type === 'telegraph') effect.type = 'nova';
  }
  runtime.enemyProjs = [];
  if (kind === 'guarded') {
    run.eventTimer = 2;
    spawnPortalKeeper(x, y);
    runtime.totalMapMobs++;
    rebuildSpatial();
    showLootBanner('THE DOORKEEPER · Dodge the seals', 'text-amber-300');
  }
  audio.playRitualBell();
}

function endHunt(run: OverrealmRun) {
  // Despawn survivors without awarding kills or automatically taking the door.
  clearBladeVortex();
  resetCurseSupports(); runtime.brands = []; runtime.brandMeteors = []; runtime.totems = [];
  runtime.enemies = [];
  runtime.targetEnemy = null;
  rebuildSpatial();
  openPortal(run);
}

export function onOverrealmKill(e: Enemy) {
  const run = runtime.overrealm;
  if (!run || run.phase === 'cleared' || !e.overrealmRole) return;
  recordLeagueQuestProgress('overrealm', 'overrealmKills');
  if (e.overrealmRole === 'keeper') {
    openPortal(run);
    recordLeagueQuestProgress('overrealm', 'overrealmKeepers');
    reward(run, 20 + getLeagueBonuses(run.blessedPets).overrealmKeeperRolls, 4.5, true);
    const image = Math.random() < INVERSE_IMAGE_CHANCE;
    const river = Math.random() < INVERSE_IMAGE_CHANCE;
    if (image) {
      const { x, y } = runtime.player;
      const drop = { kind:'inverse', image:rollInverseImage(), amt:overrealmDropMult(run), label:'[T0] Inverse Image',
        tier:6, color:'#fde047', x, y, tx:x, ty:y-48, t:0 };
      runtime.groundLoot.push(drop);
      if (passesLootFilter(drop)) audio.playT0Drop();
    }
    if (river) {
      const item = makeItem('helm', 'unique', areaItemLevel() + 2, 0, { uniqueId:'solid_river', source:'doorkeeper' });
      const { x, y } = runtime.player;
      const copies = overrealmDropMult(run);
      for (let i = 0; i < copies; i++) {
        runtime.groundLoot.push({ kind:'item', item:i ? cloneDroppedItem(item) : item, riverCopy:i > 0,
          x, y, tx:x + 48 + i*18, ty:y + (i%2)*24, t:0 });
      }
      if (passesLootFilter({kind:'item', item})) audio.playSolidRiver();
    }
    const action = runtime.leagues.overrealm[0].kind === 'deeper' ? 'Enter next floor' : 'Return with loot';
    showLootBanner(`DOORKEEPER SLAIN · [F] ${action}`, 'text-amber-300');
    audio.playStrongboxUnlock();
    saveGame();
    return;
  }
  if (run.phase !== 'hunt') return;
  run.floorKills++;
  for (const threshold of run.shadowKills) {
    if (run.floorKills === threshold) collectShadow(run, getLeagueBonuses(run.blessedPets));
  }
  if (e.overrealmRole === 'hunter') reward(run, 3, 2.5);
  if (run.disturbance === 'Resurrection' && e.overrealmRole === 'pack' && Math.random() < 0.25) {
    spawnAbnormality(e.x, e.y, 'normal', 'disturbance');
  }
  if (run.floorKills === run.earlyFinishKills) rewardContainment(run);
  if (!runtime.enemies.some(mob => !mob.dead)) openPortal(run);
}

function rewardContainment(run: OverrealmRun) {
  recordLeagueQuestProgress('overrealm', 'overrealmContained');
  const unlock = Object.values(OVERREALM_DOSSIER).find(entry => state.leagueStats.overrealmContained === entry.at);
  if (unlock) document.getElementById('zoneSub').textContent = `Dossier unlocked · ${unlock.name}`;
  const lb = getLeagueBonuses(run.blessedPets);
  reward(run, 6 + (lb.overrealmRolls || 0), 2.2);
  saveGame();
}

export function exitOverrealm() {
  const run = runtime.overrealm, parent = runtime.savedParentMap;
  if (!run || !parent) return;
  bankGroundLoot();
  resetCombat();
  Object.assign(runtime, parent.world);
  runtime.player.x = parent.x;
  runtime.player.y = parent.y;
  runtime.overrealm = null;
  runtime.player.riverCharges = 0;
  restoreParent();
  for (let i = parent.originalLootCount; i < runtime.groundLoot.length; i++) {
    const loot = runtime.groundLoot[i];
    if (!passesLootFilter(loot)) continue;
    if (loot.kind === 'currency') audio.playCurrencyDrop(loot.curId);
    else if (loot.kind === 'inverse') audio.playT0Drop();
    else if (loot.kind === 'item' && loot.item.fx !== 'solid_river') playItemDropSound(loot.item);
  }
  document.getElementById('zoneTitle').textContent = parent.title;
  document.getElementById('zoneSub').textContent = parent.sub;
  document.getElementById('leagueHudPill').classList.add('hidden');
  const completed = run.floor - (run.floorKills < run.earlyFinishKills ? 1 : 0);
  if (completed) {
    recordLeagueRun('overrealm', 'completed');
    state.leagueProgress.overrealm = (state.leagueProgress.overrealm || 0) + 1;
  }
  const outcome = run.seconds <= 0 && run.floorKills < run.earlyFinishKills ? 'Time expired' : 'Returned to map';
  showLootBanner(`${outcome} · Floors contained ${completed}/4 · Bottled Shadows ×${run.shadows.length}`, 'text-indigo-200');
  refreshMap();
  saveGame();
}

export function interactOverrealm(click?: { x:number, y:number }): boolean {
  if (runtime.mode !== 'map') return false;
  const run = runtime.overrealm;
  if (!click && run?.phase === 'hunt') {
    if (run.floorKills >= run.earlyFinishKills) endHunt(run);
    else showLootBanner(`Fill the bar to end this floor early · ${run.floorKills}/${run.earlyFinishKills} kills`, 'text-indigo-200');
    return true;
  }
  const marker = runtime.leagues.overrealm?.find(m => m.kind !== 'clock');
  if (!marker || (click && Math.hypot(click.x - marker.x, click.y - marker.y) > 60)) return false;
  if (run?.phase === 'cleared' && marker.kind === 'exit') exitOverrealm();
  else if (run?.phase === 'cleared' && marker.kind === 'deeper') {
    bankGroundLoot();
    resetCombat();
    startFloor(run);
  }
  else if (!run && (!runtime.savedParentMap || runtime.mirage) && Math.hypot(runtime.player.x - marker.x, runtime.player.y - marker.y) < 130) return startLeagueEncounter('overrealm', marker, proc => enterOverrealm(marker, proc));
  else return false;
  return true;
}

export function updateOverrealm(dt: number) {
  const run = runtime.overrealm;
  if (!run || run.phase === 'cleared') return;
  const { x, y } = runtime.player;
  if (run.phase === 'hunt') {
    const markers = runtime.leagues.overrealm;
    const clock = markers.findIndex(m => m.kind === 'clock' && Math.hypot(x - m.x, y - m.y) < 72);
    if (clock >= 0) {
      markers.splice(clock, 1);
      run.seconds += 4;
      spawnFloater(x, y - 45, 'Reverse Clock +4s', '#67e8f9', true);
      audio.playPetProc();
    }
    run.seconds = Math.max(0, run.seconds - dt);
    if (!run.seconds) return endHunt(run);
  }
  run.eventTimer -= dt;
  if (run.eventTimer > 0) return;
  const keeper = run.phase === 'keeper';
  run.eventTimer = keeper ? 3 : 2;
  if (!keeper && run.disturbance !== 'Fall' && run.disturbance !== 'Imprisonment') return;
  let damage = keeper ? runtime.enemies.find(e => !e.dead && e.overrealmRole === 'keeper')?.dmg : 0;
  if (!keeper) {
    const angle = Math.random() * Math.PI * 2;
    const tx = x + Math.cos(angle)*155, ty = y + Math.sin(angle)*155;
    const valid = isWalkable(tx, ty);
    damage = spawnAbnormality(valid ? tx : x, valid ? ty : y, run.disturbance === 'Fall' ? 'magic' : 'rare', 'disturbance').dmg;
    runtime.totalMapMobs++;
  }
  if (damage && (keeper || run.disturbance === 'Fall')) {
    runtime.effects.push({ type:'telegraph', x, y, r:110, life:1.15, maxLife:1.15, dmg:damage*(keeper ? 1.35 : 0.9),
      color:'#e879f9', dmgType:'chaos', source:keeper ? 'Doorkeeper Seal' : 'Overrealm Fall' });
  }
}
