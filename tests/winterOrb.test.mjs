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

function setupWinterOrbHero({ castSpeed = 0, atkSpd = 0, supps = [], arcaneSurge = false } = {}) {
  const hero = createNewSave('elementalist');
  hero.unlockedSkills.winter_orb = 1;
  hero.hotbar = ['winter_orb'];
  hero.skillSupports.winter_orb = supps;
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
  assert.equal(computeWinterOrbFireRate(0, 0, false), 0);
  close(computeWinterOrbFireRate(1, 0, false), 1 / 1.2);
  close(computeWinterOrbFireRate(8, 0, false), 2.0);
  close(computeWinterOrbFireRate(10, 100, false), (1 / 1.2) * 3.8);
  close(computeWinterOrbFireRate(10, 100, true), 5.7);
  close(computeWinterOrbFireRate(1, 0, true), 1.5);
  close(computeWinterOrbFireRate(1, -200, false), (1 / 1.2) * 0.25);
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
  const r1 = computeWinterOrbFireRate(10, baseInc, false);
  const r2 = computeWinterOrbFireRate(10, suppCastParams.incSpdPct, false);
  close(r2 - r1, (1 / 1.2) * 0.65, 1e-6);

  // Check exact sources contribute expected delta
  setupWinterOrbHero({ castSpeed: 0, atkSpd: 0, supps: [], arcaneSurge: false });
  const st0 = getPlayerStats();
  const p0 = computeSkillCastParams('winter_orb', st0, [], 1);
  close(baseInc - p0.incSpdPct, 25 + 10 + 15, 1e-6);
});

test('simulation fires Winter Orb bolts at scaled average rates and caps cd when channelling starts', () => {
  // Stage 1, 0% cast speed, not channelling over 12s (360 ticks) => 10 bolts
  setupWinterOrbHero({ castSpeed: 0, atkSpd: 0 });
  const st0 = getPlayerStats();
  const baseInc = computeSkillCastParams('winter_orb', st0, [], 1).incSpdPct;
  assert.equal(baseInc, 0, 'baseline elementalist should have 0% inc cast speed');

  let fired = 0;
  runtime.winterOrbStages = 1;
  runtime.winterOrbFireCd = 1 / computeWinterOrbFireRate(1, 0, false);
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

  // Stage 10, 100% cast speed, channelling over 10s (300 ticks) => 57 bolts
  setupWinterOrbHero({ castSpeed: 100, atkSpd: 0 });
  const st100 = getPlayerStats();
  close(computeSkillCastParams('winter_orb', st100, [], 1).incSpdPct, 100, 1e-6);

  // Verify switching from non-channelling (1.2s cd) to channelling caps cd to <= 1 / 5.7
  runtime.winterOrbStages = 10;
  runtime.winterOrbTimer = 5;
  runtime.winterOrbChannelTimer = 1.0;
  runtime.winterOrbFireCd = 1.2;
  runtime.props = []; // no target, so we inspect the capped cooldown directly
  update(1 / TICK_RATE);
  assert.ok(runtime.winterOrbFireCd <= 1 / 5.7, `expected cd <= ${1 / 5.7}, got ${runtime.winterOrbFireCd}`);

  // Now measure steady-state firing with a target in range
  runtime.props = [{ type: 'dummy', x: 300, y: 200 }];
  fired = 0;
  runtime.winterOrbFireCd = 1 / 5.7;
  for (let i = 0; i < 10 * TICK_RATE; i++) {
    runtime.winterOrbStages = 10;
    runtime.winterOrbTimer = 5;
    runtime.winterOrbChannelTimer = 1.0;
    const before = runtime.projectiles.length;
    update(1 / TICK_RATE);
    fired += runtime.projectiles.length - before;
    runtime.projectiles.length = 0;
  }
  assert.equal(fired, 57);
});

test('tooltip metrics and HUD buff reflect Winter Orb projectile frequency formula', () => {
  setupWinterOrbHero({ castSpeed: 0, atkSpd: 0 });
  const m0 = computeSkillMetrics('winter_orb');
  close(m0.woRates.base, 1 / 1.2);
  close(m0.woRates.maxMove, (1 / 1.2) * 2.8);
  close(m0.woRates.maxChan, 4.2);

  setupWinterOrbHero({ castSpeed: 100, atkSpd: 0 });
  const m = computeSkillMetrics('winter_orb');
  close(m.castsPerSec, 5.7);
  close(m.woRates.base, (1 / 1.2) * 2);
  close(m.woRates.maxMove, (1 / 1.2) * 3.8);
  close(m.woRates.maxChan, 5.7);

  // Stage 1 HUD buff
  runtime.winterOrbStages = 1;
  runtime.winterOrbTimer = 5;
  runtime.winterOrbChannelTimer = 0;
  const buff1 = buildHudBuffs(runtime.player, getPlayerStats()).find(b => b.key === 'winter_orb');
  assert.ok(buff1);
  assert.ok(buff1.stats.some(s => s.includes('+0% Stage Frequency')));
  assert.ok(buff1.notes.some(n => n.includes('80% more projectile frequency while channelling')));

  // Stage 8 HUD buff
  runtime.winterOrbStages = 8;
  runtime.winterOrbChannelTimer = 0.5;
  const buff8 = buildHudBuffs(runtime.player, getPlayerStats()).find(b => b.key === 'winter_orb');
  assert.ok(buff8);
  assert.ok(buff8.stats.some(s => s.includes('+140% Stage Frequency')));
  assert.ok(buff8.stats.some(s => s.includes('(Channelling)')));
  assert.ok(buff8.notes.some(n => n.includes('80% more projectile frequency while channelling')));
});
