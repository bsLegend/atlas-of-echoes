import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, r, setup, killEnemy, getPlayerStats } from './brandTotemFixture.mjs';

globalThis.matchMedia ??= () => ({ matches: false });
const { DEEP_ECHO_NODES, DEEP_ECHO_NODE_IDS, DEEP_ECHO_MODS, DEEP_ECHO_IMPLICITS, computeDeepEchoTotals } = await load('data/deepEchoes');
const { createDeepEcho, craftDeepEcho, deepEchoCraftError } = await load('state/deepEchoes');
const { onMapCleared, enterDeepEcho, completeDeepEcho, tickAwakening } = await load('engine/leagues/deepEchoes');
const { updateDeepEcho, interactDeepEcho } = await load('engine/leagues/deepEchoNodes');
const { deliriumMitigation, deliriumDamage } = await load('engine/leagues/delirium');
const { generateEndgameMap, enterHideout } = await load('engine/mapGen');
const { isWalkable } = await load('engine/placement');
const { huntDirection } = await load('engine/hunt');
const { collectDrop } = await load('engine/pickup');
const { mitigateElements } = await load('engine/ascendancyEffects');
const { passesLootFilter } = await load('engine/loot');
const { migrateSave } = await load('state/save');
const { BIOMES } = await load('data/biomes');

const real = Math.random;
function withRandom(value, run) {
  Math.random = typeof value === 'function' ? value : () => value;
  try { return run(); } finally { Math.random = real; }
}
const seeded = seed => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

function clearT16() {
  Object.assign(r, { mode: 'map', mapTier: 16, deepEcho: null, groundLoot: [] });
  onMapCleared({ x: 100, y: 100 });
}
function start(nodeId, mods = []) {
  const save = setup();
  save.deepEchoes.starUnlocked = true;
  let uid = null;
  if (mods.length) {
    save.deepEchoes.repeatUnlocked = true;
    const item = createDeepEcho();
    item.rarity = 'rare';
    for (const id of mods) {
      const mod = DEEP_ECHO_MODS.find(m => m.id === id);
      item[mod.kind === 'prefix' ? 'prefixes' : 'suffixes'].push(mod);
    }
    save.deepEchoes.inventory.push(item);
    uid = item.uid;
  }
  enterHideout();
  assert.equal(withRandom(seeded(7), () => enterDeepEcho(nodeId, uid)), true);
  return save;
}
const slay = test => { for (const e of [...r.enemies]) if (!e.dead && test(e)) { e.hp = 0; killEnemy(e); } };
const run = seconds => { for (let t = 0; t < seconds; t += .1) updateDeepEcho(.1); };

test('the first T16 clear awakens the echoes, and fifty unlock the star', () => {
  const echoes = setup().deepEchoes;
  withRandom(.5, () => {
    clearT16();
    assert.equal(echoes.awakened, true);
    assert.equal(echoes.t16BossClears, 1);
    assert.ok(r.deepEchoAwakening);
    assert.equal(tickAwakening(.05), true, 'the world holds still at first');
    for (let i = 0; i < 48; i++) clearT16();
    assert.equal(echoes.t16BossClears, 49);
    assert.equal(echoes.starUnlocked, false);
    clearT16();
    assert.equal(echoes.starUnlocked, true);
    clearT16();
    assert.equal(echoes.t16BossClears, 50);
  });
});

test('one map counts once, only on T16', () => {
  const save = setup();
  for (const tier of [15, 16]) {
    generateEndgameMap(BIOMES[0], tier, [], { mapSeed: 4 });
    const boss = r.enemies.find(e => e.isBoss);
    const twin = { ...structuredClone(boss), id: 123456 };
    r.enemies.push(twin);
    withRandom(.5, () => killEnemy(boss));
    assert.equal(save.deepEchoes.t16BossClears, 0);
    withRandom(.5, () => killEnemy(twin));
    assert.equal(save.deepEchoes.t16BossClears, tier === 16 ? 1 : 0);
  }
});

test('Deepechoes drop at ten percent, or after twenty dry bosses, into their own tab', () => {
  const save = setup(), echoes = save.deepEchoes;
  withRandom(.1, clearT16);
  assert.equal(r.groundLoot.length, 0);
  withRandom(.0999, clearT16);
  const [drop] = r.groundLoot;
  assert.equal(drop.kind, 'deepecho');
  assert.equal(drop.echo.rarity, 'normal');
  assert.equal(passesLootFilter(drop), true);
  const backpack = save.inventory.length;
  assert.equal(collectDrop(drop), '');
  assert.deepEqual([echoes.inventory.length, save.inventory.length, r.groundLoot.length], [1, backpack, 0]);
  withRandom(.9, () => {
    for (let i = 0; i < 20; i++) { clearT16(); assert.equal(r.groundLoot.length, 0); }
    clearT16();
    assert.equal(r.groundLoot.length, 1);
    assert.equal(echoes.dryStreak, 0);
  });
});

test('crafting respects rarity, affix limits, locks and corruption', () => {
  const save = setup(), item = createDeepEcho();
  save.deepEchoes.inventory.push(item);
  for (const orb of ['scouring', 'transmute', 'regal', 'alchemy', 'chaos', 'exalted', 'annulment', 'vaal']) save.currencies[orb] = 1000;
  assert.equal(craftDeepEcho(item.uid, 'chaos'), null);
  assert.equal(save.currencies.chaos, 1000, 'a refused orb is not spent');
  withRandom(seeded(3), () => {
    for (let i = 0; i < 200; i++) {
      craftDeepEcho(item.uid, 'scouring');
      assert.ok(craftDeepEcho(item.uid, 'transmute'));
      assert.ok(item.prefixes.length <= 1 && item.suffixes.length <= 1 && item.prefixes.length + item.suffixes.length >= 1);
      assert.ok(craftDeepEcho(item.uid, 'regal'));
      while (craftDeepEcho(item.uid, 'exalted'));
      assert.deepEqual([item.prefixes.length, item.suffixes.length], [3, 3]);
      assert.equal(new Set([...item.prefixes, ...item.suffixes].map(m => m.id)).size, 6);
      craftDeepEcho(item.uid, 'chaos');
      const count = item.prefixes.length + item.suffixes.length;
      assert.ok(count >= 4 && count <= 6);
    }
  });
  item.locked = true;
  assert.equal(craftDeepEcho(item.uid, 'chaos'), null);
  item.locked = false;
  withRandom(.1, () => craftDeepEcho(item.uid, 'vaal'));
  assert.ok(item.corrupted && DEEP_ECHO_IMPLICITS.some(m => m.id === item.vaalImplicit.id));
  assert.match(deepEchoCraftError(item, 'scouring'), /Corrupted/);
  assert.deepEqual(migrateSave(structuredClone(save)).deepEchoes.inventory, [item].map(it => ({ ...it })), 'survives a save');
});

test('first clears are free, five of them unlock repeats, repeats consume a Deepecho', () => {
  const save = setup(), echoes = save.deepEchoes;
  enterHideout();
  assert.equal(enterDeepEcho('unbroken_fog'), false, 'sealed without the star');
  echoes.starUnlocked = true;
  DEEP_ECHO_NODE_IDS.forEach((id, i) => {
    enterHideout();
    assert.equal(enterDeepEcho(id), true);
    assert.equal(r.mapTier, 17);
    withRandom(.9, () => { completeDeepEcho(r.player); completeDeepEcho(r.player); });
    assert.equal(echoes.nodeClears[id], 1);
    assert.equal(echoes.repeatUnlocked, i === 4);
    enterHideout();
    assert.equal(r.deepEcho, null);
    assert.equal(enterDeepEcho(id), false);
  });
  const item = createDeepEcho();
  echoes.inventory.push(item);
  assert.equal(enterDeepEcho('green_maw', item.uid), true);
  assert.equal(echoes.inventory.length, 0);
  withRandom(.17, () => completeDeepEcho(r.player));
  assert.ok(r.groundLoot.some(l => l.kind === 'deepecho'));
});

test('the last Map Device view and echo survive a save, and bad values are dropped', () => {
  const save = setup();
  Object.assign(save.deepEchoes, { starUnlocked: true, starOpen: true, selectedNode: 'green_maw' });
  const restored = migrateSave(JSON.parse(JSON.stringify(save))).deepEchoes;
  assert.equal(restored.starOpen, true);
  assert.equal(restored.selectedNode, 'green_maw');
  Object.assign(save.deepEchoes, { starUnlocked: false, selectedNode: 'nowhere' });
  const broken = migrateSave(JSON.parse(JSON.stringify(save))).deepEchoes;
  assert.equal(broken.starOpen, false);
  assert.equal(broken.selectedNode, null);
});

test('modifiers reach combat', () => {
  start('usurpers_wake', ['de_suf_pen', 'de_suf_recovery', 'de_pre_reward']);
  const { mapStats } = r, st = getPlayerStats();
  const hit = mitigateElements('fire', false, st);
  mapStats.enemyPenPct = 0;
  assert.ok(Math.abs(hit - mitigateElements('fire', false, st) - .1) < 1e-9);
  assert.equal(mapStats.reducedRecoveryPct, 30);
  mapStats.reducedRecoveryPct = 0;
  assert.ok(Math.abs(st.lifeRecovery / getPlayerStats().lifeRecovery - .7) < 1e-9);
  assert.equal(computeDeepEchoTotals(null).rewardMultPct, 0);
});

test('sixty-four exiles hunt the player from anywhere on the map', () => {
  start('usurpers_wake');
  assert.equal(r.enemies.length, 64);
  const leaders = r.enemies.filter(e => e.rogueExile.isPossessed), rest = r.enemies.filter(e => !e.rogueExile.isPossessed);
  assert.equal(leaders.length, 8);
  const mean = (list, key) => list.reduce((n, e) => n + e[key], 0) / list.length;
  assert.ok(mean(leaders, 'speed') > 1.4 * mean(rest, 'speed') && mean(leaders, 'atkSpeedMult') > 1.6 * mean(rest, 'atkSpeedMult'));
  assert.ok(r.enemies.every(e => e.hunter && Math.hypot(e.x - r.player.x, e.y - r.player.y) > 500));
  for (const e of r.enemies) {
    const at = { x: e.x, y: e.y, hunter: true };
    let dist = Infinity;
    for (let i = 0; i < 1500 && dist > 60; i++) {
      dist = Math.hypot(r.player.x - at.x, r.player.y - at.y);
      const way = huntDirection(at, r.player, dist, .05), nx = at.x + way.x * 10, ny = at.y + way.y * 10;
      if (isWalkable(nx, at.y)) at.x = nx;
      if (isWalkable(at.x, ny)) at.y = ny;
    }
    assert.ok(dist <= 60, 'every exile finds a way around the walls');
  }
});

test("the Usurpers' Wake holds linked exile squads and ends with the last one", () => {
  start('usurpers_wake', ['de_pre_pack', 'de_pre_rares']);
  const echo = r.deepEcho;
  assert.ok(r.enemies.length > 30 && r.enemies.every(e => e.rogueExile && e.echoSquad));
  assert.ok(r.enemies.every(e => isWalkable(e.x, e.y)));
  assert.equal(r.enemies.filter(e => e.rogueExile.isPossessed).length, 13);
  const [first, second] = r.enemies;
  assert.equal(first.echoSquad, second.echoSquad);
  second.hp = second.maxHp / 2;
  const { dmg } = second;
  slay(e => e === first);
  assert.ok(second.hp > second.maxHp * .7 && second.dmg > dmg, 'death-link');
  slay(e => e !== second);
  assert.equal(r.mapCompleted, false);
  slay(e => e === second);
  assert.equal(echo.exilesKilled, echo.exilesTotal);
  assert.equal(r.mapCompleted, true);
});

test('the Unbroken Fog caps mitigation, answers at two thirds and pays when the boss dies', () => {
  start('unbroken_fog');
  const { boss } = r.deepEcho.data, trash = r.enemies.find(e => e.rarity === 'normal');
  assert.ok(Math.hypot(boss.x - 3232, boss.y - 3232) < 40, 'the boss stands in the middle');
  const pillars = r.enemies.filter(e => e.echoPillar);
  assert.equal(pillars.length, 4);
  assert.equal(deliriumMitigation(boss), 0, 'the pillars shield the boss');
  Object.assign(r.player, { x: boss.x + 200, y: boss.y });
  r.effects.length = r.enemyProjs.length = 0;
  let attacks = 0;
  for (let i = 0; i < 40; i++) { run(1); attacks += Number(r.effects.length + r.enemyProjs.length > 0); r.effects.length = r.enemyProjs.length = 0; }
  assert.ok(attacks >= 14, 'the boss attacks all the time');
  for (const pillar of pillars) {
    assert.equal(boss.sealed, true);
    slay(e => e === pillar);
  }
  assert.equal(boss.sealed, false);
  assert.ok(deliriumMitigation(boss) >= .08 && deliriumMitigation(trash) >= .05);
  assert.ok(deliriumMitigation(boss) < .35 && deliriumMitigation(trash) < .28);
  assert.ok(Math.abs(deliriumDamage(boss) - 1.4) < 1e-9);
  boss.hp = boss.maxHp * .6;
  updateDeepEcho(.1);
  assert.equal(r.enemies.filter(e => e.mirrorEcho).length, 1);
  boss.hp = boss.maxHp * .3;
  updateDeepEcho(.1);
  assert.equal(r.enemies.filter(e => e.mirrorEcho).length, 2);
  slay(e => e === boss);
  assert.equal(r.mapCompleted, true);
  assert.ok(r.enemies.filter(e => e.mirrorEcho).every(e => e.dead));
  run(3);
  assert.ok(r.groundLoot.some(l => l.item?.jewel));
});

test('the Green Maw opens every pit, never the Depths, and banks its loot', () => {
  start('green_maw', ['de_pre_events']);
  const echo = r.deepEcho, [hand] = r.leagues.breaches;
  assert.ok(isWalkable(hand.x, hand.y));
  assert.equal(r.enemies.length, 0);
  run(1);
  assert.equal(echo.breachHandOpened, false);
  Object.assign(r.player, { x: hand.x, y: hand.y });
  assert.equal(interactDeepEcho(), true);
  let most = 0;
  for (let t = 0; t < 200 && !echo.completed; t++) {
    run(1);
    most = Math.max(most, r.enemies.filter(e => !e.dead && e.isBreach).length);
    if (t % 5 === 4) slay(() => true);
  }
  assert.ok(most > 200 && most <= 460, 'swarm cap');
  assert.equal(echo.abyssPitsTotal, 16);
  assert.ok(echo.breachExpansion > .75);
  assert.equal(echo.abyssPitsCleared, echo.abyssPitsTotal);
  assert.equal(echo.breachBossesKilled, 3);
  assert.equal(r.mapCompleted, true);
  assert.ok(r.leagues.abysses.every(a => !a.depthsPortal && !a.allowAbyssDepths));
  assert.equal(hand.state, 'open');
});

test('the tether drains in seven seconds, refills in three, and snapping it loses the cargo', () => {
  start('mourning_engine');
  const echo = r.deepEcho, [train] = r.leagues.afterlights;
  const near = () => Object.assign(r.player, { x: train.curX, y: train.curY });
  const [remnant] = r.leagues.expeditions[0].remnants;
  Object.assign(r.player, { x: remnant.x, y: remnant.y });
  assert.equal(interactDeepEcho(), true);
  assert.equal(echo.remnantsChosen.length, 1);
  near();
  assert.equal(interactDeepEcho(train), true);
  assert.equal(echo.trainStarted, true);
  r.player.x = -9999;
  run(3.5);
  assert.ok(Math.abs(echo.tetherGrace - .5) < .03);
  for (let i = 0; i < 16; i++) { near(); updateDeepEcho(.1); }
  assert.equal(echo.tetherGrace, 1);
  echo.cargoLootBuffer.push({ curId: 'chaos', amt: 1 });
  r.player.x = -9999;
  run(7.2);
  assert.equal(echo.objectiveFailed, true);
  assert.equal(echo.cargoLootBuffer.length, 0);
  assert.equal(r.mapCompleted, false);
});

test('the cargo reaches the depot and erupts there', () => {
  start('mourning_engine', ['de_suf_turbo']);
  const echo = r.deepEcho, [train] = r.leagues.afterlights;
  assert.ok(r.leagues.expeditions[0].explosives.length >= 8 && r.leagues.expeditions[0].explosives.length <= 12);
  Object.assign(r.player, { x: train.curX, y: train.curY });
  interactDeepEcho(train);
  let seconds = 0;
  while (!echo.completed && seconds < 400) {
    updateDeepEcho(.1);
    seconds += .1;
    assert.ok(echo.trainSpeed <= 336);
    assert.ok(isWalkable(train.curX, train.curY), 'the rail stays on the ground');
    Object.assign(r.player, { x: train.curX, y: train.curY });
    if (Math.round(seconds * 10) % 50 === 0) slay(e => !e.isLeagueBoss);
    if (echo.data.wardens) break;
  }
  assert.ok(seconds < 60, 'a fast ride');
  assert.equal(echo.data.wardens.length, 3);
  slay(e => e === echo.data.wardens[0]);
  run(1);
  assert.equal(r.mapCompleted, false, 'the cargo waits for all three Wardens');
  slay(() => true);
  run(.2);
  assert.equal(r.mapCompleted, true);
  assert.ok(r.leagues.expeditions[0].chests.every(c => c.opened));
  const before = r.groundLoot.length;
  run(10);
  assert.ok(r.groundLoot.length > before + 40);
});

test('the Blood Convoy floods four ever harder rituals while its cars open themselves', () => {
  start('blood_convoy', ['de_pre_events']);
  const echo = r.deepEcho, { rituals, outlaws } = r.leagues;
  assert.equal(rituals.length, 4);
  for (const [i, rt] of rituals.entries()) {
    slay(e => e.ritualGuardId === rt.id);
    assert.equal(rt.state, 'ready');
    Object.assign(r.player, { x: rt.x, y: rt.y });
    assert.equal(interactDeepEcho(), true);
    if (i === 3) assert.ok(r.enemies.some(e => e.echoGhost));
    run(1);
    assert.equal(r.enemies.filter(e => !e.dead && e.name === 'Bloodsworn').length, [200, 260, 330, 400][i]);
    assert.equal(rt.wave, 1);
    const cars = outlaws.filter(c => c.ritualId === rt.id && !c.ghost);
    assert.equal(cars.length, [2, 3, 3, 4][i] + 1);
    assert.ok(cars.every(car => isWalkable(car.x, car.y)));
    slay(e => e.ritualWaveId);
    run(.5);
    assert.equal(rt.state, 'active', 'further waves keep the circle closed');
    run(12);
    assert.equal(rt.wave, 4);
    assert.equal(echo.carsArmedThisRitual, cars.length);
    assert.ok(r.enemies.filter(e => !e.dead && e.ritualWaveId).length <= 1100 + cars.length * 80 + 12, 'crowd limit');
    for (let n = 0; n < 40 && rt.state === 'active'; n++) { slay(e => e.ritualWaveId); run(.2); }
    assert.equal(rt.state, 'done');
  }
  assert.equal(r.mapCompleted, true);
  assert.ok(r.ritual.tribute > 1000 && r.ritual.freeRerolls >= 16);
  assert.ok(r.ritual.offerings.some(o => o.curId === 'base_mod'));
});

test('every echo has its own landscape, and its objective is written down', async () => {
  const { landscapes } = await load('render/terrain');
  for (const node of Object.values(DEEP_ECHO_NODES)) {
    assert.ok(landscapes[node.biome.id], node.id);
    assert.ok(node.twist.length >= 2 && node.twist.length <= 3 && node.objective && node.fail);
  }
});
