import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true }
});
after(() => server.close());
const load = name => server.ssrLoadModule('/src/' + name + '.ts');

function mockEl() {
  return {
    textContent: '',
    innerHTML: '',
    value: '',
    width: 1280,
    height: 720,
    dataset: {},
    style: { setProperty() {}, removeProperty() {} },
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    setAttribute() {},
    getAttribute() { return null; },
    addEventListener() {},
    removeEventListener() {},
    getContext() { return {}; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 1280, height: 720 }; },
    replaceChildren() {},
    appendChild() {},
    insertBefore() {},
    remove() {},
    contains() { return false; },
    parentNode: null,
    nextSibling: null,
    firstElementChild: null,
    querySelector() { return null; },
    querySelectorAll() { return []; },
    children: [],
  };
}

const elCache = new Map();
globalThis.document = {
  getElementById(id) {
    if (!elCache.has(id)) elCache.set(id, mockEl());
    return elCache.get(id);
  },
  querySelector() { return null; },
  querySelectorAll() { return []; },
  createElement() { return mockEl(); },
  addEventListener() {},
  body: mockEl(),
  hidden: false,
};
globalThis.innerWidth = 1280;
globalThis.window = { addEventListener() {}, innerWidth: 1280, innerHeight: 720 };

const { SKILLS } = await load('data/skills');
const { isSupportCompatible } = await load('data/supports');
const { createNewSave } = await load('state/save');
const { runtime, setState } = await load('state/store');
const { computeSkillCastParams, computeSkillDamageBreakdown, computeWinterOrbFireRate, estimateWinterOrbOverlap, getPlayerStats, winterOrbMaxStages } = await load('state/stats');
const { castSkill } = await load('engine/combat');
const { update } = await load('engine/update');
const { TICK_RATE } = await load('engine/clock');
const { rebuildSpatial } = await load('engine/spatial');
const { computeSkillMetrics } = await load('ui/tooltip');
const { buildHudBuffs } = await load('ui/hud');

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

function setupWinterOrbHero({ castSpeed = 0, atkSpd = 0, extraProj = 0, projectileSpeed = 0, projectileDamage = 0, aoe = 0, seqProjPierce = 0, projChain = 0, projFork = 0, seqProjLongRange = 0, supps = [], arcaneSurge = false, allocatedNodes = [] } = {}) {
  const hero = createNewSave('elementalist');
  hero.allocatedNodes = [...allocatedNodes];
  hero.unlockedSkills.winter_orb = 1;
  hero.hotbar = ['winter_orb'];
  hero.skillSupports.winter_orb = supps;
  hero.skillSockets.winter_orb = Math.max(hero.skillSockets.winter_orb || 1, supps.length);
  hero.equipped = {
    weapon: {
      id: 'test_wand',
      name: 'Test Wand',
      slot: 'weapon',
      weaponType: 'wand_1h',
      handedness: '1h',
      rarity: 'rare',
      ilvl: 50,
      stats: {
        ...(castSpeed ? { castSpeed } : {}),
        ...(atkSpd ? { atkSpd } : {}),
        ...(extraProj ? { extraProj } : {}),
        ...(projectileSpeed ? { projectileSpeed } : {}),
        ...(projectileDamage ? { projectileDamage } : {}),
        ...(aoe ? { aoe } : {}),
        ...(seqProjPierce ? { seqProjPierce } : {}),
        ...(projChain ? { projChain } : {}),
        ...(projFork ? { projFork } : {}),
        ...(seqProjLongRange ? { seqProjLongRange } : {}),
      },
    },
  };
  setState(hero);
  Object.assign(runtime, {
    mode: 'hideout',
    grid: new Uint8Array(40 * 40).fill(1),
    explored: new Uint8Array(40 * 40),
    mapW: 40,
    mapH: 40,
    gridW: 40,
    gridH: 40,
    enemies: [],
    props: [{ type: 'dummy', x: 300, y: 200 }],
    projectiles: [],
    enemyProjs: [],
    effects: [],
    particles: [],
    floaters: [],
    groundLoot: [],
    modalOpen: false,
    winterOrbStages: 1,
    winterOrbTimer: 5,
    winterOrbDecayTimer: 0.8,
    winterOrbFireCd: 0,
    winterOrbChannelTimer: 0,
    winterOrbSupps: [...supps],
    winterOrbLvl: 1,
    keys: {},
    mouse: { x: 0, y: 0, down: false },
    skillCds: {},
  });
  Object.assign(runtime.player, {
    x: 200,
    y: 200,
    hp: 500,
    maxHp: 500,
    mp: 500,
    maxMp: 500,
    es: 0,
    maxEs: 0,
    arcaneSurgeBuffT: arcaneSurge ? 4 : 0,
    charges: { end: 0, frenzy: 0, power: 0 },
  });
  rebuildSpatial();
  return hero;
}

test('computeWinterOrbFireRate matches PoE-style additive cast speed formula', () => {
  assert.equal(computeWinterOrbFireRate(0, 0), 0);
  close(computeWinterOrbFireRate(1, 0), 1);
  close(computeWinterOrbFireRate(8, 0), 2.6/1.2);
  close(computeWinterOrbFireRate(10, 0), (1 / 1.2) * 2.6);
  close(computeWinterOrbFireRate(10, 100), (1 / 1.2) * 3.6);
  close(computeWinterOrbFireRate(1, -200), (1 / 1.2) * 0.25);
});

test('computeSkillCastParams accumulates all cast speed modifiers additively into incSpdPct', () => {
  setupWinterOrbHero({ castSpeed: 25, atkSpd: 10, supps: ['faster_casting', 'cull', 'momentum'], arcaneSurge: true });
  const st = getPlayerStats();
  const baseCastParams = computeSkillCastParams('winter_orb', st, [], 1);
  const suppCastParams = computeSkillCastParams('winter_orb', st, ['faster_casting', 'cull', 'momentum'], 1);

  // Gear castSpeed (25) + atkSpd (10) + Arcane Surge (15) = 50% above baseline class/tree speed
  const baseInc = baseCastParams.incSpdPct;
  // Supports: Faster Casting (35) + Culling Strike (10) + Momentum (15) = +60%
  close(suppCastParams.incSpdPct - baseInc, 60, 1e-6);

  // Verify additive combination with stages (8 stages => +160%)
  const r1 = computeWinterOrbFireRate(10, baseInc);
  const r2 = computeWinterOrbFireRate(10, suppCastParams.incSpdPct);
  close(r2 - r1, (1 / 1.2) * 0.60, 1e-6);

  // Check exact sources contribute expected delta
  setupWinterOrbHero({ castSpeed: 0, atkSpd: 0, supps: [], arcaneSurge: false });
  const st0 = getPlayerStats();
  const p0 = computeSkillCastParams('winter_orb', st0, [], 1);
  close(baseInc - p0.incSpdPct, 25 + 10 + 15, 1e-6);
});

test('simulation fires Winter Orb bolts at scaled average rates with and without channelling', () => {
  // Stage 1, 0% cast speed, not channelling over 12s (360 ticks) => 24 bolts
  setupWinterOrbHero({ castSpeed: 0, atkSpd: 0 });
  const st0 = getPlayerStats();
  const baseInc = computeSkillCastParams('winter_orb', st0, [], 1).incSpdPct;
  assert.equal(baseInc, 0, 'baseline elementalist should have 0% inc cast speed');

  let fired = 0;
  runtime.winterOrbStages = 1;
  runtime.winterOrbFireCd = 1 / computeWinterOrbFireRate(1, 0);
  for (let i = 0; i < 12 * TICK_RATE; i++) {
    runtime.winterOrbTimer = 5;
    runtime.winterOrbDecayTimer = 0.8;
    runtime.winterOrbChannelTimer = 0;
    const before = runtime.projectiles.length;
    update(1 / TICK_RATE);
    fired += runtime.projectiles.length - before;
    runtime.projectiles.length = 0;
  }
  assert.equal(fired, 24);

  // At the cap and 100% cast speed, three two-bolt volleys per second.
  setupWinterOrbHero({ castSpeed: 100, atkSpd: 0 });
  const st100 = getPlayerStats();
  close(computeSkillCastParams('winter_orb', st100, [], 1).incSpdPct, 100, 1e-6);
  const expectedInterval = 1 / ((1 / 1.2) * 3.6);

  // Verify jumping to stage 8 with a long pending cd caps cd to <= expectedInterval
  runtime.winterOrbStages = 8;
  runtime.winterOrbTimer = 5;
  runtime.winterOrbChannelTimer = 0;
  runtime.winterOrbDecayTimer = 0.8;
  runtime.winterOrbFireCd = 1.2;
  runtime.props = []; // no target, so we inspect the capped cooldown directly
  update(1 / TICK_RATE);
  assert.ok(runtime.winterOrbFireCd <= expectedInterval, `expected cd <= ${expectedInterval}, got ${runtime.winterOrbFireCd}`);

  // Steady-state firing over 12s (360 ticks): NOT channelling => 72 bolts
  runtime.props = [{ type: 'dummy', x: 300, y: 200 }];
  fired = 0;
  runtime.winterOrbFireCd = expectedInterval;
  for (let i = 0; i < 12 * TICK_RATE; i++) {
    runtime.winterOrbStages = 8;
    runtime.winterOrbTimer = 5;
    runtime.winterOrbDecayTimer = 0.8;
    runtime.winterOrbChannelTimer = 0;
    const before = runtime.projectiles.length;
    update(1 / TICK_RATE);
    fired += runtime.projectiles.length - before;
    runtime.projectiles.length = 0;
  }
  assert.equal(fired, 72);

  // Steady-state firing over 12s (360 ticks): actively channelling => 64 complete volleys
  fired = 0;
  runtime.winterOrbFireCd = expectedInterval;
  for (let i = 0; i < 12 * TICK_RATE; i++) {
    runtime.winterOrbStages = 8;
    runtime.winterOrbTimer = 5;
    runtime.winterOrbChannelTimer = 1.0;
    const before = runtime.projectiles.length;
    update(1 / TICK_RATE);
    fired += runtime.projectiles.length - before;
    runtime.projectiles.length = 0;
  }
  assert.equal(fired, 128);
});

test('tooltip metrics and HUD buff reflect Winter Orb projectile frequency formula', () => {
  setupWinterOrbHero({ castSpeed: 0, atkSpd: 0 });
  const m0 = computeSkillMetrics('winter_orb');
  close(m0.woRates.base, 1);
  close(m0.woRates.max, 2.6/1.2*1.8);
  close(m0.castsPerSec, 2.6/1.2*1.8);

  setupWinterOrbHero({ castSpeed: 100, atkSpd: 0 });
  const m = computeSkillMetrics('winter_orb');
  close(m.castsPerSec, 3.6/1.2*1.8);
  close(m.woRates.base, 2.2/1.2);
  close(m.woRates.max, 3.6/1.2*1.8);

  // Stage 8 HUD buff reports the channelling bonus
  runtime.winterOrbStages = 8;
  runtime.winterOrbTimer = 5;
  runtime.winterOrbChannelTimer = 0;
  const buffMoving = buildHudBuffs(runtime.player, getPlayerStats()).find(b => b.key === 'winter_orb');
  assert.ok(buffMoving);
  const movingRateLine = buffMoving.stats.find(s => s.startsWith('Projectile Rate:'));
  assert.ok(movingRateLine);
  assert.ok(buffMoving.stats.some(s => s.includes('+160% Stage Frequency')));

  runtime.winterOrbChannelTimer = 0.5;
  const buffChan = buildHudBuffs(runtime.player, getPlayerStats()).find(b => b.key === 'winter_orb');
  assert.ok(buffChan);
  const chanRateLine = buffChan.stats.find(s => s.startsWith('Projectile Rate:'));
  assert.equal(movingRateLine,'Projectile Rate: 3.00/s');
  assert.equal(chanRateLine,'Projectile Rate: 5.40/s');
});

function makeEnemy(id, x, y, r = 16, hp = 1_000_000, extra = {}) {
  return {
    id, x, y, r, hp, maxHp: hp, es: 0, maxEs: 0,
    speed: 0, atkCd: 999, dmg: 0, elem: 'phys', name: 'Target',
    rarity: 'normal', isBoss: false, dead: false,
    ...extra,
  };
}

function fireAndDetonate(target, opts = {}) {
  setupWinterOrbHero(opts);
  runtime.mode = 'map';
  runtime.mapStats = {};
  runtime.enemies = [target];
  runtime.props = [];
  runtime.projectiles = [];
  runtime.effects = [];
  runtime.winterOrbStages = 1;
  runtime.winterOrbTimer = 5;
  runtime.winterOrbDecayTimer = 5;
  runtime.winterOrbFireCd = 0;
  rebuildSpatial();
  update(1 / TICK_RATE);
  const spawned = runtime.projectiles.length;
  const spawnedProjs = runtime.projectiles.map(pr => ({ ...pr }));
  // Prevent a second volley while waiting for the first volley to land
  runtime.winterOrbFireCd = 99;
  for (let t = 0; t < 45 && runtime.projectiles.length > 0; t++) {
    runtime.winterOrbFireCd = 99;
    runtime.winterOrbTimer = 5;
    update(1 / TICK_RATE);
  }
  return { spawned, spawnedProjs, hits: runtime.effects.filter(ef => ef.type === 'nova').length, dmgDealt: target.maxHp - target.hp };
}

test('Winter Orb 4 and 6 bolt overlaps depend on AoE, proximity, and target size', t => {
  // Measure the intended spread without the random landing jitter.
  t.mock.method(Math,'random',()=>.5);
  // Exact geometric overlap helper sanity checks
  assert.equal(estimateWinterOrbOverlap(3, 55, 220, 18), 3);
  assert.equal(estimateWinterOrbOverlap(5, 55, 220, 18), 3);

  // Volley adds two to the two base bolts.
  for (const dist of [120, 240, 420]) {
    const enemy = makeEnemy(1, 200 + dist, 180, 16);
    const prevHp = enemy.hp;
    const { spawned, spawnedProjs, dmgDealt } = fireAndDetonate(enemy, { supps: ['volley'] });
    assert.equal(spawned, 4);
    assert.ok(dmgDealt > 0);
    // Count how many bolts landed within radius + enemy.r
    const overlapping = spawnedProjs.filter(pr => Math.hypot(pr.targetX - enemy.x, pr.targetY - enemy.y) <= pr.aoeRadius + enemy.r).length;
    assert.equal(overlapping, dist===120 ? 4 : 2, `unexpected overlap at dist=${dist}`);
    assert.ok(enemy.hp < prevHp);
  }

  // 2. 6 projectiles (gmp) overlap scales with AoE, proximity, and target size
  const midBaseTarget = makeEnemy(2, 200 + 240, 180, 16);
  const midBase = fireAndDetonate(midBaseTarget, { supps: ['gmp'] });
  assert.equal(midBase.spawned, 6);
  assert.equal(midBase.spawnedProjs.filter(pr => Math.hypot(pr.targetX - midBaseTarget.x, pr.targetY - midBaseTarget.y) <= pr.aoeRadius + midBaseTarget.r).length, 2);

  const midAoeTarget = makeEnemy(3, 200 + 240, 180, 16);
  const midAoe = fireAndDetonate(midAoeTarget, { supps: ['gmp', 'aoe'], aoe: 35 });
  assert.equal(midAoe.spawned, 6);
  assert.equal(midAoe.spawnedProjs.filter(pr => Math.hypot(pr.targetX - midAoeTarget.x, pr.targetY - midAoeTarget.y) <= pr.aoeRadius + midAoeTarget.r).length, 4);

  const closeTarget = makeEnemy(4, 200 + 45, 180, 16);
  const closeRes = fireAndDetonate(closeTarget, { supps: ['gmp'] });
  assert.equal(closeRes.spawned, 6);
  assert.equal(closeRes.spawnedProjs.filter(pr => Math.hypot(pr.targetX - closeTarget.x, pr.targetY - closeTarget.y) <= pr.aoeRadius + closeTarget.r).length, 6);

  const smallAt120 = makeEnemy(5, 200 + 120, 180, 16);
  const bossAt120 = makeEnemy(6, 200 + 120, 180, 38, 1_000_000, { isBoss: true, rarity: 'boss' });
  const smallRes = fireAndDetonate(smallAt120, { supps: ['gmp'] });
  const bossRes = fireAndDetonate(bossAt120, { supps: ['gmp'] });
  assert.equal(smallRes.spawnedProjs.filter(pr => Math.hypot(pr.targetX - smallAt120.x, pr.targetY - smallAt120.y) <= pr.aoeRadius + smallAt120.r).length, 4);
  assert.equal(bossRes.spawnedProjs.filter(pr => Math.hypot(pr.targetX - bossAt120.x, pr.targetY - bossAt120.y) <= pr.aoeRadius + bossAt120.r).length, 6);
});

test('Winter Orb bolts do not directly collide and cannot split, pierce, fork, chain, or return', () => {
  // Incompatible supports rejected
  for (const id of ['pierce', 'chain', 'fork', 'return_proj']) {
    assert.equal(isSupportCompatible(SKILLS.winter_orb, id), false, `${id} should be incompatible with Winter Orb`);
  }

  // Even with global pierce/chain/fork stats and Deadeye calledShots, bolts have zero proj collision mods and never split
  const hero = setupWinterOrbHero({
    extraProj: 2,
    projectileSpeed: 50,
    seqProjPierce: 3,
    projChain: 2,
    projFork: 1,
    supps: ['gmp', 'volley', 'pierce', 'chain', 'fork', 'return_proj'],
  });
  hero.ascendancyId = 'deadeye';
  hero.ascendancyNodes = ['calledShots'];

  const boss = makeEnemy(10, 440, 180, 30, 1_000_000, { isBoss: true, rarity: 'boss' });
  runtime.mode = 'map';
  runtime.mapStats = {};
  runtime.enemies = [boss];
  runtime.props = [];
  runtime.winterOrbFireCd = 0;
  rebuildSpatial();
  update(1 / TICK_RATE);

  assert.equal(runtime.projectiles.length, 10);
  for (const pr of runtime.projectiles) {
    assert.equal(pr.pierces, 0);
    assert.equal(pr.chains, 0);
    assert.equal(pr.fork, false);
    assert.equal(pr.canReturn, false);
    close(Math.hypot(pr.vx, pr.vy), 640 * 1.5, 1e-3);
  }

  // Spawn a blocker directly on the flight path after launch; it must take 0 damage as bolts fly overhead
  const blocker = makeEnemy(11, 290, 180, 16, 1_000_000);
  runtime.enemies.push(blocker);
  rebuildSpatial();
  runtime.winterOrbFireCd = 99;
  for (let t = 0; t < 5; t++) {
    runtime.winterOrbFireCd = 99;
    runtime.winterOrbTimer = 5;
    update(1 / TICK_RATE);
  }
  assert.equal(blocker.hp, blocker.maxHp, 'in-flight Winter Orb bolts must not directly collide with enemies');

  // Let remaining bolts reach (440, 180) and detonate: no split/chain/fork/return projectiles left behind
  for (let t = 0; t < 40 && runtime.projectiles.length > 0; t++) {
    runtime.winterOrbFireCd = 99;
    runtime.winterOrbTimer = 5;
    update(1 / TICK_RATE);
  }
  assert.equal(runtime.projectiles.length, 0, 'no split, forked, chained, or returning projectiles should remain');
  assert.ok(boss.hp < boss.maxHp);
});

test('Winter Orb benefits from both area and projectile damage modifiers and updates tooltip overlap DPS', t => {
  t.mock.method(Math,'random',()=>.5);
  // Damage breakdown scales with conc (+38% more area), aoe (+10% more area), and gear projectileDamage (+50% inc)
  setupWinterOrbHero();
  const baseBd = computeSkillDamageBreakdown('winter_orb', getPlayerStats(), [], 1);

  setupWinterOrbHero({ supps: ['conc'] });
  const concBd = computeSkillDamageBreakdown('winter_orb', getPlayerStats(), ['conc'], 1);
  close(concBd.totalDmg / baseBd.totalDmg, 1.38, 1e-6);

  setupWinterOrbHero({ supps: ['aoe'] });
  const aoeBd = computeSkillDamageBreakdown('winter_orb', getPlayerStats(), ['aoe'], 1);
  close(aoeBd.totalDmg / baseBd.totalDmg, 1.10, 1e-6);

  setupWinterOrbHero({ projectileDamage: 50 });
  const projBd = computeSkillDamageBreakdown('winter_orb', getPlayerStats(), [], 1);
  assert.ok(projBd.totalDmg > baseBd.totalDmg, 'projectileDamage should increase Winter Orb bolt damage');

  // seqProjLongRange scales detonation damage with travel distance
  const nearTarget = makeEnemy(20, 260, 180, 16);
  const farTarget = makeEnemy(21, 560, 180, 16);
  const nearDmg = fireAndDetonate(nearTarget, { seqProjLongRange: 60 }).dmgDealt;
  const farDmg = fireAndDetonate(farTarget, { seqProjLongRange: 60 }).dmgDealt;
  assert.ok(farDmg > nearDmg * 1.25, `expected far detonation (${farDmg}) to out-damage near (${nearDmg}) with seqProjLongRange`);

  // Tooltip overlap & DPS scaling
  setupWinterOrbHero({ supps: [] });
  const baseM = computeSkillMetrics('winter_orb', []);
  const volleyM = computeSkillMetrics('winter_orb', ['volley']);
  const gmpM = computeSkillMetrics('winter_orb', ['gmp']);
  const novaM = computeSkillMetrics('winter_orb', ['nova']);
  assert.equal(volleyM.projCount, 4);
  assert.equal(volleyM.woOverlap, 4);
  close(volleyM.totalDps / baseM.totalDps, 2 * 0.85, 1e-6);
  assert.equal(gmpM.projCount, 6);
  assert.equal(gmpM.woOverlap, 4);
  close(gmpM.totalDps / baseM.totalDps, 2 * 0.74, 1e-6);
  assert.equal(novaM.projCount, 8);
  assert.equal(novaM.woOverlap, 1);
  close(novaM.totalDps / baseM.totalDps, 0.78/2, 1e-6);

  setupWinterOrbHero({ supps: ['gmp', 'aoe'], aoe: 35 });
  const gmpAoeM = computeSkillMetrics('winter_orb', ['gmp', 'aoe']);
  const baseAoeSt = computeSkillMetrics('winter_orb', []);
  assert.equal(gmpAoeM.projCount, 6);
  assert.equal(gmpAoeM.woOverlap, 4);
  close(gmpAoeM.totalDps / baseAoeSt.totalDps, 2 * 0.74 * 1.10, 1e-6);
});

test('Potency of Will (1006) grants Winter Orb +3 maximum stages across cast, update, tooltip, HUD, and respec', () => {
  // Without node 1006, Winter Orb caps at 8 stages
  setupWinterOrbHero({ allocatedNodes: [] });
  assert.equal(winterOrbMaxStages(getPlayerStats()), 8);
  runtime.winterOrbStages = 0;
  for (let i = 0; i < 12; i++) {
    runtime.skillCds.winter_orb = 0;
    runtime.player.mp = 500;
    castSkill('winter_orb', 300, 200);
  }
  assert.equal(runtime.winterOrbStages, 8);

  // With node 1006, Winter Orb ramps to 11 stages and scales duration
  const hero = setupWinterOrbHero({ allocatedNodes: [1006] });
  const st = getPlayerStats();
  assert.equal(winterOrbMaxStages(st), 11);
  runtime.winterOrbStages = 0;
  for (let i = 0; i < 12; i++) {
    runtime.skillCds.winter_orb = 0;
    runtime.player.mp = 500;
    castSkill('winter_orb', 300, 200);
  }
  assert.equal(runtime.winterOrbStages, 11);
  const durMult = computeSkillCastParams('winter_orb', st, [], 1).durMult;
  close(runtime.winterOrbTimer, 1.6 * (1 + 0.3 * 11) * durMult, 1e-6);

  // Verify firing rate at 11 stages (not channelling: 3.2/1.2 = 8/3/s; channelling: 4.8/s)
  const expectedIntervalMoving = 1 / (3.2 / 1.2);
  let fired = 0;
  runtime.winterOrbFireCd = expectedIntervalMoving;
  for (let i = 0; i < 12 * TICK_RATE; i++) {
    runtime.winterOrbStages = 11;
    runtime.winterOrbTimer = 5;
    runtime.winterOrbDecayTimer = 0.8;
    runtime.winterOrbChannelTimer = 0;
    const before = runtime.projectiles.length;
    update(1 / TICK_RATE);
    fired += runtime.projectiles.length - before;
    runtime.projectiles.length = 0;
  }
  // 12s * (8/3 volleys/s) * 2 bolts/volley = 64 bolts
  assert.equal(fired, 64);

  fired = 0;
  runtime.winterOrbFireCd = expectedIntervalMoving;
  for (let i = 0; i < 12 * TICK_RATE; i++) {
    runtime.winterOrbStages = 11;
    runtime.winterOrbTimer = 5;
    runtime.winterOrbChannelTimer = 1.0;
    const before = runtime.projectiles.length;
    update(1 / TICK_RATE);
    fired += runtime.projectiles.length - before;
    runtime.projectiles.length = 0;
  }
  // 12s * 4.8 volleys/s * 2 bolts/volley = 115.2 -> 114 complete bolts (57 volleys)
  assert.equal(fired, 114);

  // Tooltip metrics reflect 11 max stages
  const m = computeSkillMetrics('winter_orb');
  assert.equal(m.woRates.maxStages, 11);
  close(m.woRates.max, (3.2 / 1.2) * 1.8, 1e-6);

  // HUD buff reflects 11/11 stages and rates
  runtime.winterOrbStages = 11;
  runtime.winterOrbTimer = 5;
  runtime.winterOrbChannelTimer = 0;
  const buffMoving = buildHudBuffs(runtime.player, getPlayerStats()).find(b => b.key === 'winter_orb');
  assert.ok(buffMoving);
  assert.equal(buffMoving.stacks, '11/11');
  assert.ok(buffMoving.stats.some(s => s.includes('+220% Stage Frequency')));
  assert.ok(buffMoving.stats.includes('Projectile Rate: 2.67/s'));

  runtime.winterOrbChannelTimer = 0.5;
  const buffChan = buildHudBuffs(runtime.player, getPlayerStats()).find(b => b.key === 'winter_orb');
  assert.ok(buffChan);
  assert.ok(buffChan.stats.includes('Projectile Rate: 4.80/s'));

  // Removing Potency of Will clamps active Winter Orb stages back to 8 on next tick
  const respecced = { ...hero, allocatedNodes: [] };
  setState(respecced);
  runtime.winterOrbStages = 11;
  runtime.winterOrbTimer = 5;
  update(1 / TICK_RATE);
  assert.equal(runtime.winterOrbStages, 8);
});

test('Winter Orb targeting range is increased by 30% to 676', () => {
  assert.equal(SKILLS.winter_orb.range, 676);

  // Enemy at distance 650 (beyond old 520, within new 676) is targeted and fired upon
  setupWinterOrbHero();
  runtime.mode = 'map';
  runtime.mapStats = {};
  runtime.props = [];
  runtime.enemies = [makeEnemy(30, runtime.player.x + 650, runtime.player.y)];
  runtime.winterOrbStages = 1;
  runtime.winterOrbTimer = 5;
  runtime.winterOrbFireCd = 0;
  rebuildSpatial();
  update(1 / TICK_RATE);
  assert.equal(runtime.projectiles.length, 2);

  // Enemy at distance 700 (beyond 676) is not targeted
  setupWinterOrbHero();
  runtime.mode = 'map';
  runtime.mapStats = {};
  runtime.props = [];
  runtime.enemies = [makeEnemy(31, runtime.player.x + 700, runtime.player.y)];
  runtime.winterOrbStages = 1;
  runtime.winterOrbTimer = 5;
  runtime.winterOrbFireCd = 0;
  rebuildSpatial();
  update(1 / TICK_RATE);
  assert.equal(runtime.projectiles.length, 0);
});
