import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, r, setup, killEnemy, getPlayerStats } from './brandTotemFixture.mjs';

globalThis.matchMedia ??= () => ({ matches: false });
const { DEEP_ECHO_NODES, DEEP_ECHO_NODE_IDS, DEEP_ECHO_MODS, DEEP_ECHO_IMPLICITS, computeDeepEchoTotals } = await load('data/deepEchoes');
const { createDeepEcho, craftDeepEcho, deepEchoCraftError } = await load('state/deepEchoes');
const { onMapCleared, enterDeepEcho, enterPinnacle, pinnacleUnlocked, completeDeepEcho, tickAwakening } = await load('engine/leagues/deepEchoes');
const { updateDeepEcho, interactDeepEcho, deepEchoPings, deepEchoStatus } = await load('engine/leagues/deepEchoNodes');
const { deliriumMitigation, deliriumDamage } = await load('engine/leagues/delirium');
const { generateEndgameMap, enterHideout } = await load('engine/mapGen');
const { isWalkable } = await load('engine/placement');
const { crossesBarrier, planRain, inShadow, pinnacleStatus, rollPinnacleUniques } = await load('engine/leagues/pinnacleBoss');
const { applyDamage, castSkill, damagePlayer } = await load('engine/combat');
const { findEnemiesNear, rebuildSpatial } = await load('engine/spatial');
const { updateGroundLoot } = await load('engine/update');
const { makeItem, makeJewel } = await load('state/items');
const { PASSIVE_NODES } = await load('data/passiveTree');
const { AURAS, SKILLS } = await load('data/skills');
const { WATCHER_POOL } = await load('data/watchersEye');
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
    Object.assign(save.deepEchoes, { repeatUnlocked: true, pinnacleDefeated: true });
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

test('Deepechoes drop at fifteen percent, or after twenty dry bosses, into their own tab', () => {
  const save = setup(), echoes = save.deepEchoes;
  withRandom(.15, clearT16);
  assert.equal(r.groundLoot.length, 0);
  withRandom(.1499, clearT16);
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

test('first clears are free, repeats need all five and the Cosmic Being, and consume a Deepecho', () => {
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
    assert.equal(echoes.fragments, i + 1, 'one fragment for every echo');
    assert.equal(echoes.repeatUnlocked, false);
    enterHideout();
    assert.equal(pinnacleUnlocked(), i === 4);
    enterHideout();
    assert.equal(r.deepEcho, null);
    assert.equal(enterDeepEcho(id), false);
  });
  const item = createDeepEcho();
  echoes.inventory.push(item);
  assert.equal(enterDeepEcho('green_maw', item.uid), false);
  assert.equal(enterPinnacle(), true);
  slayBeing();
  assert.equal(echoes.repeatUnlocked, true);
  enterHideout();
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

test("the Usurpers' Wake freezes sixty exiles until the pylon's timers or the player set them free", () => {
  start('usurpers_wake');
  const echo = r.deepEcho, [pylon] = r.leagues.legions;
  assert.equal(r.enemies.length, 0);
  assert.ok(Math.hypot(pylon.x - 3200, pylon.y - 3200) < 64);
  assert.equal(interactDeepEcho(), false, 'too far away');
  Object.assign(r.player, { x: pylon.x, y: pylon.y });
  assert.equal(interactDeepEcho(), true);
  assert.equal(r.enemies.length, 60);
  assert.equal(echo.stasisExiles.length, 60);
  assert.ok(pylon.radius >= 1300 && r.enemies.some(e => Math.hypot(e.x - pylon.x, e.y - pylon.y) > 1200), 'the circle fills the court');
  assert.ok(r.grid.reduce((n, v) => n + v, 0) < 2000, 'a small court');
  assert.ok(r.enemies.every(e => e.rogueExile && e.inStasis && !e.hunter && isWalkable(e.x, e.y) && e.stasisHp > 0));
  const delays = echo.stasisExiles.map(s => s.breakDelay).sort((x, y) => x - y);
  assert.ok(delays[0] >= 6 && delays[59] <= 35);
  assert.ok(delays.every((d, i) => !i || d - delays[i - 1] < 1), 'spread out evenly');

  const early = r.enemies[0];
  applyDamage(early, early.stasisHp * .01, 'phys');
  assert.ok(early.inStasis && early.stasisHp < early.maxStasisHp && early.hp === early.maxHp);
  for (let i = 0; i < 50 && early.inStasis; i++) applyDamage(early, early.maxStasisHp, 'phys');
  assert.ok(!early.inStasis && early.hunter && !early.dead && echo.stasisExiles.find(s => s.enemyId === early.id).inStasis === false);
  run(5.5);
  assert.equal(r.enemies.filter(e => e.inStasis).length, 59);
  let most = 0;
  for (let left = 59; left;) {
    updateDeepEcho(.1);
    const now = r.enemies.filter(e => e.inStasis).length;
    most = Math.max(most, left - now);
    left = now;
  }
  assert.ok(most <= 3, 'never a whole crowd at once');
  assert.ok(r.enemies.every(e => e.hunter));
  assert.equal(echo.exilesKilled, 0);
  assert.match(deepEchoStatus()[1], /Exiles Remaining: 60 \/ 60/);

  slay(e => r.enemies.indexOf(e) >= 6);
  assert.equal(deepEchoPings().length, 0);
  slay(e => r.enemies.indexOf(e) === 5);
  assert.equal(deepEchoPings().filter(p => p.skull).length, 5);
  assert.equal(r.mapCompleted, false);
  slay(() => true);
  assert.equal(r.mapCompleted, true);
  assert.equal(echo.exilesKilled, 60);
});

function slayBeing() {
  const { being } = r.deepEcho.data;
  being.hp = 0;
  killEnemy(being);
}
function enterArena(echoes = {}) {
  const save = setup();
  Object.assign(save.deepEchoes, { starUnlocked: true, fragments: 5, ...echoes });
  enterHideout();
  assert.equal(enterPinnacle(), true);
  const { being } = r.deepEcho.data;
  return { save, being, b: r.pinnacleBoss };
}

test('the Cosmic Being is free until its first death, then costs five fragments', () => {
  const { deepEchoes } = setup();
  Object.assign(deepEchoes, { starUnlocked: true, fragments: 4 });
  enterHideout();
  assert.equal(enterPinnacle(), false);
  deepEchoes.fragments = 5;
  for (let i = 0; i < 3; i++) {
    assert.equal(enterPinnacle(), true);
    assert.equal(deepEchoes.fragments, 5);
    enterHideout();
    assert.equal(r.pinnacleBoss, null);
  }
  enterPinnacle();
  slayBeing();
  assert.deepEqual([deepEchoes.pinnacleDefeated, deepEchoes.pinnacleClears, deepEchoes.fragments, deepEchoes.repeatUnlocked], [true, 1, 5, false]);
  enterHideout();
  assert.equal(enterPinnacle(), true);
  assert.equal(deepEchoes.fragments, 0);
  enterHideout();
  assert.equal(enterPinnacle(), false);
});

test('fragments and the first kill survive a save, and older saves receive their fragments', () => {
  const save = setup();
  Object.assign(save.deepEchoes, { starUnlocked: true, clearedNodes: [...DEEP_ECHO_NODE_IDS], fragments: 3, pinnacleDefeated: true, pinnacleClears: 2, repeatUnlocked: true });
  const restored = migrateSave(JSON.parse(JSON.stringify(save))).deepEchoes;
  assert.deepEqual([restored.fragments, restored.pinnacleDefeated, restored.pinnacleClears, restored.repeatUnlocked], [3, true, 2, true]);
  const old = JSON.parse(JSON.stringify(save));
  for (const key of ['fragments', 'pinnacleDefeated', 'pinnacleClears']) delete old.deepEchoes[key];
  const moved = migrateSave(old).deepEchoes;
  assert.deepEqual([moved.fragments, moved.pinnacleDefeated, moved.repeatUnlocked], [5, false, false]);
});

test('the Cosmic Being waits at the top, turns its beam around and splits the arena at half life', () => {
  const { being, b } = enterArena(), { player } = r, { arena } = b;
  assert.ok(being.y < arena.y && being.sealed && player.y > arena.y);
  assert.ok(b.arenaEyes.length >= 30 && b.arenaEyes.every(eye => Math.hypot(eye.x - arena.x, eye.y - arena.y) > arena.r));
  run(.2);
  for (const eye of b.arenaEyes) assert.ok(Math.abs(eye.pupilAngle - Math.atan2(player.y - eye.y, player.x - eye.x)) < 1e-9);
  assert.equal(b.started, false);
  assert.equal(being.r, 230);
  rebuildSpatial();
  assert.deepEqual(findEnemiesNear(being.x, being.y + 260, 100), [being], 'hits reach its body, not only its middle');
  assert.deepEqual(findEnemiesNear(being.x, being.y + 420, 100), []);
  Object.assign(player, { x: being.x, y: being.y + 480 });
  run(.1);
  assert.equal(b.started, true, 'it wakes when the player comes near');
  run(1.4);
  player.x = arena.x + 10; player.y = arena.y;
  run(.1);
  assert.ok(Math.hypot(player.x - arena.x, player.y - arena.y) > 180, 'nobody hides inside its body');
  assert.deepEqual([being.x, being.y, being.sealed, b.phase, b.beamDir], [arena.x, arena.y, false, 1, 1]);

  // The player rides behind the beam, so nothing kills them here.
  const turns = [];
  const gazes = new Set();
  let dir = 1, since = 0, lines = 0, adds = 0;
  for (let t = 0; t < 60; t += .05) {
    r.player.hp = r.player.maxHp = 1e12;
    const angle = b.beamAngle + Math.PI;
    Object.assign(player, { x: arena.x + 500 * Math.cos(angle), y: arena.y + 500 * Math.sin(angle) });
    updateDeepEcho(.05);
    // The gaze interrupts the beam and its countdown.
    if (b.beamPower === 1) since += .05;
    if (b.beamDir !== dir) { turns.push(since); since = 0; dir = b.beamDir; }
    lines = Math.max(lines, b.lasers.length);
    if (b.gaze) gazes.add(b.gaze);
    adds = Math.max(adds, r.enemies.filter(e => e.cosmicSpawn).length);
  }
  assert.ok(turns.length >= 4);
  assert.ok(gazes.size >= 2);
  assert.ok(turns.slice(1).every(s => s > 4.8 && s < 10.3), turns.join());
  assert.ok(lines >= 3 && adds === 8);

  being.hp = being.maxHp * .5;
  Object.assign(player, { x: arena.x + 300, y: arena.y + 300 });
  updateDeepEcho(.05);
  assert.deepEqual([b.phase, b.quadrantSplit, b.beamPower, b.lasers.length, b.gaze], [2, true, null, 0, null]);
  for (let t = 0; t < 1; t += .05) updateDeepEcho(.05);
  assert.ok(b.splitAge > .9 && Math.abs(Math.hypot(player.x - arena.x, player.y - arena.y) - 870) < 1, 'the shock hurls the player to the rim');
  assert.ok(player.x > arena.x + 100 && player.y > arena.y + 100, 'within their quadrant');
  assert.equal(crossesBarrier({ x: arena.x + 10, y: player.y }, arena.x + 14, player.y), false, 'a rift can be left');
  assert.equal(crossesBarrier({ x: arena.x + 30, y: player.y }, arena.x + 20, player.y), true);
  assert.equal(crossesBarrier(player, arena.x - 5, player.y), true);
  assert.equal(crossesBarrier(player, player.x, arena.y - 5), true);
  assert.equal(crossesBarrier(player, player.x + 50, player.y + 50), false);
  let rains = 0, was = null;
  for (let t = 0; t < 20; t += .05) { r.player.hp = 1e12; updateDeepEcho(.05); if (b.rain && !was) rains++; was = b.rain; }
  assert.ok(rains >= 2);
  withRandom(.5, slayBeing);
  assert.equal(r.mapCompleted, true);
  assert.ok(r.deepEchoAwakening, 'the screen shakes');
  assert.equal(crossesBarrier(player, arena.x - 5, player.y), false);
  assert.ok(r.groundLoot.some(l => l.item?.rarity === 'unique'));
});

test('cosmic rain leaves about a tenth of every quadrant dry, with a pocket near the player', () => {
  const arena = { x: 0, y: 0, r: 1000 };
  withRandom(seeded(11), () => {
    for (let n = 0; n < 40; n++) {
      const a = Math.random() * 2 * Math.PI, d = 100 + Math.random() * 850, player = { x: d * Math.cos(a), y: d * Math.sin(a) };
      const { circles, pockets } = planRain(arena, player), dry = [0, 0, 0, 0], all = [0, 0, 0, 0];
      let nearest = Infinity;
      assert.ok(pockets.length === 8 && pockets.every(q => circles.every(c => Math.hypot(c.x - q.x, c.y - q.y) >= c.r + q.r - 1e-6)));
      for (let x = -990; x < 1000; x += 20) for (let y = -990; y < 1000; y += 20) {
        if (Math.hypot(x, y) > 985) continue;
        const q = Number(x > 0) + 2 * Number(y > 0);
        all[q]++;
        if (circles.some(c => Math.hypot(c.x - x, c.y - y) <= c.r)) continue;
        dry[q]++;
        if (x > 0 === player.x > 0 && y > 0 === player.y > 0) nearest = Math.min(nearest, Math.hypot(player.x - x, player.y - y));
      }
      dry.forEach((k, q) => assert.ok(k / all[q] > .06 && k / all[q] < .16, 'dry share ' + k / all[q]));
      assert.ok(nearest < 400, 'reachable ' + nearest);
    }
  });
});

test('the Cosmic Being drops each unique equally often, and two in a tenth of all kills', () => {
  withRandom(seeded(5), () => {
    const count = {}, kills = 40000;
    let doubles = 0, total = 0;
    for (let i = 0; i < kills; i++) {
      const drops = rollPinnacleUniques();
      assert.ok(drops.length === 1 || drops.length === 2);
      doubles += drops.length - 1;
      for (const id of drops) { count[id] = (count[id] || 0) + 1; total++; }
    }
    assert.ok(Math.abs(doubles / kills - .1) < .01);
    assert.deepEqual(Object.keys(count).sort(), ['jiquanis_potential', 'lone_walkers_boots', 'watchersEye', 'whispers_of_infinity']);
    for (const n of Object.values(count)) assert.ok(Math.abs(n / total - .25) < .01);
  });
});

test("Watcher's Eye rolls four mods of existing auras, active only with their aura", () => {
  assert.ok(WATCHER_POOL.length >= 20 && WATCHER_POOL.every(m => AURAS[m.aura]));
  for (let i = 0; i < 200; i++) {
    const { auraMods } = makeJewel(84, 'unique', false, false, 'watchersEye');
    assert.equal(new Set(auraMods.map(m => m.aura + m.stat)).size, 4);
    assert.ok(auraMods.every(m => AURAS[m.aura] && m.val >= m.min && m.val <= m.max));
  }
  const hero = setup(), socket = PASSIVE_NODES.filter(n => n.socket === 0)[0], jewel = makeJewel(84, 'unique', false, false, 'watchersEye');
  jewel.auraMods = [{ aura: 'precision', stat: 'critMulti', val: 40, min: 30, max: 50 }];
  hero.allocatedNodes.push(socket.id);
  hero.unlockedAuras.precision = hero.unlockedAuras.hatred = 1;
  const crit = aura => { hero.activeAuras = hero.auraSlots = [aura]; return getPlayerStats().critMulti; };
  const plain = [crit('precision'), crit('hatred')];
  hero.socketedJewels = { [socket.id]: jewel };
  assert.deepEqual([crit('precision') - plain[0], crit('hatred') - plain[1]], [40, 0]);
});

test("Jiquani's Potential removes all mana and lets skills cost life", () => {
  const hero = setup(), before = getPlayerStats();
  hero.equipped.weapon = makeItem(null, 'unique', 84, 0, { uniqueId: 'jiquanis_potential', source: 'pinnacle' });
  const st = getPlayerStats();
  assert.ok(before.maxMp > 0);
  assert.equal(st.maxMp, 0);
  assert.ok(st.keystones.has('blood_magic'));
  assert.ok(Math.abs(st.skillCostMult / before.skillCostMult - 1.31) < 1e-9);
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
  assert.ok(r.leagues.expeditions[0].explosives.length === 18);
  Object.assign(r.player, { x: train.curX, y: train.curY });
  interactDeepEcho(train);
  let seconds = 0, runic = 0;
  while (!echo.completed && seconds < 400) {
    updateDeepEcho(.1);
    seconds += .1;
    assert.ok(echo.trainSpeed <= 336);
    assert.ok(isWalkable(train.curX, train.curY), 'the rail stays on the ground');
    Object.assign(r.player, { x: train.curX, y: train.curY });
    runic = Math.max(runic, r.enemies.filter(e => e.isExpedition).length);
    if (Math.round(seconds * 10) % 50 === 0) slay(e => !e.isLeagueBoss);
    if (echo.data.wardens) break;
  }
  assert.ok(seconds < 60, 'a fast ride');
  assert.ok(runic >= 100, 'hordes climb out of the sites');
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

test('the altar demands movement and stillness in turns, and stuns whoever fails', () => {
  start('blood_convoy');
  const echo = r.deepEcho, [rt] = r.leagues.rituals, p = r.player;
  slay(e => e.ritualGuardId === rt.id);
  Object.assign(p, { x: rt.x, y: rt.y });
  run(1);
  assert.equal(echo.stance, undefined, 'only while an altar is active');
  interactDeepEcho();
  const tick = (seconds, speed) => { for (let t = 0; t < seconds - .001; t += .05) { p.x += speed * .05 * (p.x > rt.x + 300 ? -(speed = -speed, 1) : 1); updateDeepEcho(.05); } };
  tick(4.8, 0);
  assert.deepEqual([echo.stance.kind, echo.stance.phase, p.stunT], ['move', 'warn', 0]);
  tick(2.1, 200);
  assert.deepEqual([echo.stance.kind, echo.stance.phase, p.stunT], ['move', 'hold', 0]);
  tick(5.3, 0);
  assert.deepEqual([echo.stance.kind, echo.stance.phase, p.stunT], ['stand', 'hold', 0]);
  tick(.7, 200);
  assert.deepEqual([echo.stance.kind, echo.stance.phase, p.stunT], ['move', 'warn', 3], 'moving on red');
  p.stunT = 0;
  tick(5.6, 0);
  assert.deepEqual([echo.stance.kind, p.stunT], ['stand', 3], 'standing on green');
});

test('a stunned player casts nothing, movement skills included', () => {
  for (const id of ['flame_dash', 'frostblink']) {
    start('blood_convoy').level = 90;
    assert.ok(SKILLS[id]);
    const p = r.player;
    const cast = () => { r.skillCds = {}; r.skillCharges = {}; r.skillChargeUseLock = {}; p.mp = p.maxMp = 1e6; const from = [p.x, p.y]; castSkill(id, p.x + 60, p.y); return p.x !== from[0] || p.y !== from[1] || !!r.skillCds[id]; };
    p.stunT = 3;
    assert.equal(cast(), false, id);
    p.stunT = 0;
    assert.equal(cast(), true, id + ' works again');
  }
});

test('everything in the convoy is twice as large', () => {
  start('blood_convoy');
  const [rt] = r.leagues.rituals, plain = { normal: 15, magic: 15 };
  assert.ok(r.enemies.length && r.enemies.every(e => e.bodyScale === 2));
  slay(e => e.ritualGuardId === rt.id);
  Object.assign(r.player, { x: rt.x, y: rt.y });
  run(1);
  interactDeepEcho();
  run(5);
  const mobs = r.enemies.filter(e => e.ritualWaveId === rt.id);
  assert.ok(mobs.length > 50 && mobs.every(e => e.bodyScale === 2 && e.r >= 30 && e.r < 60));
  assert.ok(mobs.filter(e => plain[e.rarity]).every(e => e.r === 30));
});

/** Wakes the being with an immortal player whose lost life tells what hit them. */
function wake() {
  const arena = enterArena(), { b, being } = arena, p = r.player;
  Object.assign(p, { x: being.x, y: being.y + 480 });
  const tick = (seconds, each = () => {}) => { let lost = 0; for (let t = 0; t < seconds - .001; t += .05) { each(); p.hp = p.maxHp = 1e12; p.es = 0; updateDeepEcho(.05); lost += 1e12 - p.hp; } return lost; };
  tick(1.5);
  return { ...arena, p, tick };
}

test('the black lasers come out of the eyes and hurt once, only after their warning', () => {
  const { b, p, tick } = wake();
  b.abilityTimer = r.deepEcho.data.gazeCd = 1e9;
  b.beamPower = null;
  b.lineVolleyTimer = 0;
  Object.assign(p, { x: b.arena.x + 500, y: b.arena.y });
  tick(.05);
  b.lineVolleyTimer = 1e9;
  assert.equal(b.lasers.length, 3);
  assert.ok(b.lasers.every(l => b.arenaEyes.some(eye => eye.x === l.x && eye.y === l.y)));
  assert.equal(tick(.9), 0, 'the warning is harmless');
  const spot = { x: p.x, y: p.y };
  assert.ok(tick(.3) > 0);
  assert.equal(tick(.6), 0, 'one hit per volley');
  assert.equal(b.lasers.length, 0);

  // Beside the lasers nothing happens.
  b.lineVolleyTimer = 0;
  Object.assign(p, spot);
  tick(.05);
  b.lineVolleyTimer = 1e9;
  const clear = q => b.lasers.every(l => Math.abs((q.x - l.x) * Math.sin(l.heading) - (q.y - l.y) * Math.cos(l.heading)) > 75);
  let free;
  for (let i = 0; !free && i < 72; i++) for (const d of [90, 120, 150]) { const q = { x: spot.x + d * Math.cos(i / 36 * Math.PI), y: spot.y + d * Math.sin(i / 36 * Math.PI) }; if (clear(q)) free ??= q; }
  assert.ok(free, 'a safe place within a short walk');
  Object.assign(p, free);
  assert.equal(tick(2), 0);
});

test('the gaze burns everyone outside the shadow of a stone, and the shadow is always in reach', () => {
  for (let n = 0; n < 30; n++) withRandom(seeded(n + 1), () => {
    const { b, p, tick } = wake(), a = n * 1.7, d = 320 + n * 22, safe = n % 2 === 0;
    b.abilityTimer = b.lineVolleyTimer = 1e9;
    Object.assign(b, { beamPower: 1, beamSwitchTimer: 1e9 });
    r.deepEcho.data.gazeCd = 0;
    r.deepEcho.data.beamCd = 1;
    Object.assign(p, { x: b.arena.x + d * Math.cos(a), y: b.arena.y + d * Math.sin(a) });
    tick(.05);
    assert.ok(b.gaze && b.beamPower === null, 'the beam rests');
    assert.match(pinnacleStatus(), /Hide behind a stone/);
    b.lineVolleyTimer = 1e9;
    const [s] = b.gaze.stones, goal = { x: b.arena.x + 700 * Math.cos(s.angle), y: b.arena.y + 700 * Math.sin(s.angle) };
    // 170 units per second is slower than every class.
    const walk = () => { const w = Math.hypot(goal.x - p.x, goal.y - p.y), k = Math.min(1, 170 * .05 / (w || 1)); p.x += (goal.x - p.x) * k; p.y += (goal.y - p.y) * k; };
    const burnt = tick(4.2, safe ? walk : () => { if (inShadow(b, p)) p.x = b.arena.x, p.y = b.arena.y + 300; });
    assert.equal(burnt > 0, !safe, 'run ' + n);
    tick(.5);
    assert.ok(b.gaze === null && b.beamPower !== null, 'the beam gathers again');
  });
});

test('a dying star drags the player in after the rain, yet can be outrun from anywhere', () => {
  const { b, being, p, tick } = wake();
  being.hp = being.maxHp / 2;
  tick(1);
  b.abilityTimer = b.lineVolleyTimer = 1e9;
  tick(4.6);
  assert.ok(b.star && !b.rain);
  assert.match(pinnacleStatus(), /Run from its pull/);
  const speed = getPlayerStats().speed, { arena } = b, side = Math.sign(b.star.x - arena.x);
  assert.equal(Math.abs(b.star.x - arena.x), 430);
  Object.assign(p, { x: b.star.x + side * 200, y: b.star.y });
  assert.ok(tick(3.5) > 0, 'standing still is punished');
  assert.ok(Math.abs(p.x - b.star.x) < 200, 'pulled in');
  tick(.7);
  assert.equal(b.star, null);

  const pull = (x, y, move = 0) => {
    b.star = { x: arena.x + 430, y: arena.y + 430, r: 280, left: 3.4 };
    b.rainTimer = 1e9; b.rain = null;
    Object.assign(p, { x, y });
    return tick(3.45, () => { const d = Math.hypot(p.x - b.star.x, p.y - b.star.y) || 1; p.x += (p.x - b.star.x || 1) / d * move * .05; p.y += (p.y - b.star.y) / d * move * .05; });
  };
  assert.equal(pull(arena.x + 430, arena.y + 430, speed), 0, 'even from its middle');
  const other = arena.x - 300;
  assert.equal(pull(other, arena.y + 430), 0);
  assert.equal(p.x, other, 'the barriers stop the pull');
});

test('a death on a free attempt leaves only the Deepecho, the fragment and the uniques of the being', () => {
  const save = start('usurpers_wake'), echoes = save.deepEchoes;
  const die = () => { r.player.es = r.player.mp = 0; r.player.hp = 1; for (let i = 0; i < 50 && r.mode === 'map'; i++) damagePlayer(1e12, true, { dmgType: 'phys' }); };
  const finish = () => {
    Object.assign(r.player, { x: r.leagues.legions[0].x, y: r.leagues.legions[0].y });
    interactDeepEcho();
    withRandom(seeded(3), () => { slay(() => true); updateDeepEcho(.1); });
    updateGroundLoot(0);
  };
  assert.equal(r.deepEcho.lootless, false);
  die();
  assert.equal(r.mode, 'hideout');
  assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(save))).deepEchoes.failedNodes, ['usurpers_wake']);
  assert.equal(enterDeepEcho('usurpers_wake'), true);
  assert.equal(r.deepEcho.lootless, true);
  const coins = JSON.stringify(save.currencies);
  finish();
  assert.equal(r.mapCompleted, true);
  assert.ok(r.groundLoot.every(l => l.kind === 'deepecho'));
  assert.equal(JSON.stringify(save.currencies), coins);
  assert.deepEqual([echoes.fragments, echoes.failedNodes], [1, []]);
  die();
  assert.deepEqual(echoes.failedNodes, [], 'dying after the end costs nothing');
  assert.equal(enterDeepEcho('green_maw'), true);
  assert.equal(r.deepEcho.lootless, false, 'other nodes keep their loot');
  enterHideout();
  assert.deepEqual(echoes.failedNodes, [], 'leaving is no death');

  echoes.fragments = 5;
  enterPinnacle();
  die();
  enterPinnacle();
  assert.equal(r.deepEcho.lootless, true);
  slayBeing();
  updateGroundLoot(0);
  assert.ok(r.groundLoot.length >= 1 && r.groundLoot.every(l => l.item?.rarity === 'unique'));
});

test('every echo has its own landscape, and its objective is written down', async () => {
  const { landscapes } = await load('render/terrain');
  assert.ok(landscapes.echo_pinnacle);
  for (const node of Object.values(DEEP_ECHO_NODES)) {
    assert.ok(landscapes[node.biome.id], node.id);
    assert.ok(node.twist.length >= 2 && node.twist.length <= 3 && node.objective && node.fail);
  }
});
