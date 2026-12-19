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

const { createNewSave } = await load('state/save');
const { runtime, setState } = await load('state/store');
const { computeSkillCastParams, computeWinterOrbFireRate, getPlayerStats } = await load('state/stats');
const { update } = await load('engine/update');
const { TICK_RATE } = await load('engine/clock');
const { rebuildSpatial } = await load('engine/spatial');
const { computeSkillMetrics } = await load('ui/tooltip');
const { buildHudBuffs } = await load('ui/hud');

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

function setupWinterOrbHero({ castSpeed = 0, atkSpd = 0, extraProj = 0, projectileSpeed = 0, supps = [], arcaneSurge = false } = {}) {
  const hero = createNewSave('elementalist');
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
  close(computeWinterOrbFireRate(1, 0), 1 / 1.2);
  close(computeWinterOrbFireRate(8, 0), 2.0);
  close(computeWinterOrbFireRate(10, 0), (1 / 1.2) * 2.8);
  close(computeWinterOrbFireRate(10, 100), (1 / 1.2) * 3.8);
  close(computeWinterOrbFireRate(1, -200), (1 / 1.2) * 0.25);
});

test('computeSkillCastParams accumulates all cast speed modifiers additively into incSpdPct', () => {
  setupWinterOrbHero({ castSpeed: 25, atkSpd: 10, supps: ['faster_casting', 'cull', 'momentum'], arcaneSurge: true });
  const st = getPlayerStats();
  const baseCastParams = computeSkillCastParams('winter_orb', st, [], 1);
  const suppCastParams = computeSkillCastParams('winter_orb', st, ['faster_casting', 'cull', 'momentum'], 1);

  // Gear castSpeed (25) + atkSpd (10) + Arcane Surge (15) = 50% above baseline class/tree speed
  const baseInc = baseCastParams.incSpdPct;
  // Supports: Faster Casting (35) + Culling Strike (10) + Momentum (20) = +65%
  close(suppCastParams.incSpdPct - baseInc, 65, 1e-6);

  // Verify additive combination with stages (10 stages => +180%)
  const r1 = computeWinterOrbFireRate(10, baseInc);
  const r2 = computeWinterOrbFireRate(10, suppCastParams.incSpdPct);
  close(r2 - r1, (1 / 1.2) * 0.65, 1e-6);

  // Check exact sources contribute expected delta
  setupWinterOrbHero({ castSpeed: 0, atkSpd: 0, supps: [], arcaneSurge: false });
  const st0 = getPlayerStats();
  const p0 = computeSkillCastParams('winter_orb', st0, [], 1);
  close(baseInc - p0.incSpdPct, 25 + 10 + 15, 1e-6);
});

test('simulation fires Winter Orb bolts at scaled average rates without channelling multiplier', () => {
  // Stage 1, 0% cast speed, not channelling over 12s (360 ticks) => 10 bolts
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
  assert.equal(fired, 10);

  // Stage 10, 100% cast speed => (1/1.2) * 3.8 = 38 / 12 bolts/s whether moving or channelling
  setupWinterOrbHero({ castSpeed: 100, atkSpd: 0 });
  const st100 = getPlayerStats();
  close(computeSkillCastParams('winter_orb', st100, [], 1).incSpdPct, 100, 1e-6);
  const expectedInterval = 1 / ((1 / 1.2) * 3.8);

  // Verify jumping to stage 10 with a long pending cd caps cd to <= expectedInterval
  runtime.winterOrbStages = 10;
  runtime.winterOrbTimer = 5;
  runtime.winterOrbChannelTimer = 0;
  runtime.winterOrbDecayTimer = 0.8;
  runtime.winterOrbFireCd = 1.2;
  runtime.props = []; // no target, so we inspect the capped cooldown directly
  update(1 / TICK_RATE);
  assert.ok(runtime.winterOrbFireCd <= expectedInterval, `expected cd <= ${expectedInterval}, got ${runtime.winterOrbFireCd}`);

  // Steady-state firing over 12s (360 ticks): NOT channelling => 38 bolts
  runtime.props = [{ type: 'dummy', x: 300, y: 200 }];
  fired = 0;
  runtime.winterOrbFireCd = expectedInterval;
  for (let i = 0; i < 12 * TICK_RATE; i++) {
    runtime.winterOrbStages = 10;
    runtime.winterOrbTimer = 5;
    runtime.winterOrbDecayTimer = 0.8;
    runtime.winterOrbChannelTimer = 0;
    const before = runtime.projectiles.length;
    update(1 / TICK_RATE);
    fired += runtime.projectiles.length - before;
    runtime.projectiles.length = 0;
  }
  assert.equal(fired, 38);

  // Steady-state firing over 12s (360 ticks): actively channelling => still 38 bolts (no rate bonus)
  fired = 0;
  runtime.winterOrbFireCd = expectedInterval;
  for (let i = 0; i < 12 * TICK_RATE; i++) {
    runtime.winterOrbStages = 10;
    runtime.winterOrbTimer = 5;
    runtime.winterOrbChannelTimer = 1.0;
    const before = runtime.projectiles.length;
    update(1 / TICK_RATE);
    fired += runtime.projectiles.length - before;
    runtime.projectiles.length = 0;
  }
  assert.equal(fired, 38);
});

test('tooltip metrics and HUD buff reflect Winter Orb projectile frequency formula', () => {
  setupWinterOrbHero({ castSpeed: 0, atkSpd: 0 });
  const m0 = computeSkillMetrics('winter_orb');
  close(m0.woRates.base, 1 / 1.2);
  close(m0.woRates.max, (1 / 1.2) * 2.8);
  close(m0.castsPerSec, (1 / 1.2) * 2.8);

  setupWinterOrbHero({ castSpeed: 100, atkSpd: 0 });
  const m = computeSkillMetrics('winter_orb');
  close(m.castsPerSec, (1 / 1.2) * 3.8);
  close(m.woRates.base, (1 / 1.2) * 2);
  close(m.woRates.max, (1 / 1.2) * 3.8);

  // Stage 8 HUD buff reports identical rate whether channelling or not
  runtime.winterOrbStages = 8;
  runtime.winterOrbTimer = 5;
  runtime.winterOrbChannelTimer = 0;
  const buffMoving = buildHudBuffs(runtime.player, getPlayerStats()).find(b => b.key === 'winter_orb');
  assert.ok(buffMoving);
  const movingRateLine = buffMoving.stats.find(s => s.startsWith('Projectile Rate:'));
  assert.ok(movingRateLine);
  assert.ok(buffMoving.stats.some(s => s.includes('+140% Stage Frequency')));
  assert.ok(!buffMoving.notes.some(n => n.includes('80% more') || n.includes('2×')));

  runtime.winterOrbChannelTimer = 0.5;
  const buffChan = buildHudBuffs(runtime.player, getPlayerStats()).find(b => b.key === 'winter_orb');
  assert.ok(buffChan);
  const chanRateLine = buffChan.stats.find(s => s.startsWith('Projectile Rate:'));
  assert.equal(chanRateLine, movingRateLine);
  assert.ok(!buffChan.notes.some(n => n.includes('80% more') || n.includes('2×')));
});

test('Winter Orb Cold AoE bolts scale with GMP, Volley, Nova, extraProj, pierce, chain, fork, return, and proj speed', () => {
  // 1. GMP (+4 => 5 bolts)
  setupWinterOrbHero({ supps: ['gmp'] });
  runtime.winterOrbFireCd = 0;
  update(1 / TICK_RATE);
  assert.equal(runtime.projectiles.length, 5);
  for (const pr of runtime.projectiles) {
    assert.equal(pr.isWinterOrbProj, true);
    assert.ok(pr.aoeRadius > 0);
    assert.equal(pr.targetId, 'dummy');
  }

  // 2. Volley (+2 => 3 parallel bolts; recover spawn origin before homing tick)
  setupWinterOrbHero({ supps: ['volley'] });
  runtime.props = [{ type: 'dummy', x: 300, y: 180 }]; // aligned with oy = p.y - 20 = 180
  runtime.winterOrbFireCd = 0;
  update(1 / TICK_RATE);
  assert.equal(runtime.projectiles.length, 3);
  const spawnYs = runtime.projectiles.map(pr => Math.round(pr.y - pr.vy / TICK_RATE)).sort((a, b) => a - b);
  assert.deepEqual(spawnYs, [160, 180, 200], 'volley bolts should spawn at -20, 0, +20 perpendicular offsets');

  // 3. Nova Ring (8 bolts in 360° with no homing targetId)
  setupWinterOrbHero({ supps: ['nova'] });
  runtime.winterOrbFireCd = 0;
  update(1 / TICK_RATE);
  assert.equal(runtime.projectiles.length, 8);
  for (const pr of runtime.projectiles) {
    assert.equal(pr.isWinterOrbProj, true);
    assert.equal(pr.targetId, undefined);
  }

  // 4. Stacking GMP (+4) + Volley (+2) + gear extraProj (+2) + pierce/chain/fork/return + 50% proj speed
  setupWinterOrbHero({
    extraProj: 2,
    projectileSpeed: 50,
    supps: ['gmp', 'volley', 'pierce', 'chain', 'fork', 'return_proj'],
  });
  runtime.winterOrbFireCd = 0;
  update(1 / TICK_RATE);
  assert.equal(runtime.projectiles.length, 9);
  for (const pr of runtime.projectiles) {
    assert.equal(pr.pierces, 3);
    assert.equal(pr.chains, 2);
    assert.equal(pr.fork, true);
    assert.equal(pr.canReturn, true);
    close(pr.returnDamageMult, 0.5, 1e-6);
    close(Math.hypot(pr.vx, pr.vy), 640 * 1.5, 1e-3);
  }

  // 5. Tooltip DPS scales with multiple projectiles
  setupWinterOrbHero({ supps: [] });
  const baseM = computeSkillMetrics('winter_orb', []);
  const gmpM = computeSkillMetrics('winter_orb', ['gmp']);
  const volleyM = computeSkillMetrics('winter_orb', ['volley']);
  const novaM = computeSkillMetrics('winter_orb', ['nova']);
  assert.equal(gmpM.projCount, 5);
  close(gmpM.totalDps / baseM.totalDps, 5 * 0.74, 1e-6);
  assert.equal(volleyM.projCount, 3);
  close(volleyM.totalDps / baseM.totalDps, 3 * 0.85, 1e-6);
  assert.equal(novaM.projCount, 8);
  close(novaM.totalDps / baseM.totalDps, 3 * 0.85, 1e-6);
});
