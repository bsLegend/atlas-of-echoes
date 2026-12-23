import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true },
});
after(() => server.close());

const makeEl = () => ({
  getContext: () => ({}), style: {}, addEventListener() {},
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, textContent: '', innerHTML: '',
});
globalThis.document = { getElementById: makeEl, createElement: makeEl, addEventListener() {} };
globalThis.window = { addEventListener() {} };
const load = path => server.ssrLoadModule(`/src/${path}.ts`);

const { createNewSave } = await load('state/save');
const { runtime, setState } = await load('state/store');
const { armourReduction, getPlayerStats } = await load('state/stats');
const { damagePlayer } = await load('engine/combat');
const { mitigateElements } = await load('engine/ascendancyEffects');

function equip(stats, nodes = []) {
  const save = createNewSave('berserker');
  save.equipped = { chest: { slot: 'chest', rarity: 'rare', stats } };
  save.allocatedNodes = nodes;
  setState(save);
  Object.assign(runtime, { mode: 'map', mapTier: 16, mapStats: {}, leagues: {}, activeShrines: {} });
  return getPlayerStats();
}
function taken(raw, dmgType = 'phys') {
  runtime.player.hp = runtime.player.maxHp = 1e9;
  runtime.player.es = runtime.player.recentHitTimer = 0;
  damagePlayer(raw, false, { dmgType });
  return (1e9 - runtime.player.hp) / raw;
}
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test('armour reduction is linear up to 90% at 15,000', () => {
  assert.equal(armourReduction(0), 0);
  assert.equal(armourReduction(-100), 0);
  assert.equal(armourReduction(7500), 45);
  assert.equal(armourReduction(15000), 90);
  assert.equal(armourReduction(40000), 90);
});

test('armour reduces physical hits equally at every size and tier', t => {
  t.mock.method(Math, 'random', () => 0.999);
  const st = equip({ armor: 7000 });
  const expected = 1 - (armourReduction(st.armor) + st.physDr) / 100;
  for (const tier of [1, 16]) {
    runtime.mapTier = tier;
    for (const raw of [100, 10000, 40000]) close(taken(raw), expected);
  }
  equip({ armor: 60000 });
  close(taken(20000), 0.1);
});

test('Imbalanced Guard keeps its 60% cap', t => {
  t.mock.method(Math, 'random', () => 0.999);
  equip({ armor: 60000 }, [24720]);
  close(taken(20000), 0.4);
});

test('all resistances do not reduce physical damage', t => {
  t.mock.method(Math, 'random', () => 0.999);
  equip({});
  const bare = taken(10000), bareFire = taken(10000, 'fire');
  const st = equip({ res: 40 });
  close(taken(10000), bare);
  assert.equal(mitigateElements('phys', true, st), 1);
  assert.ok(taken(10000, 'fire') < bareFire);
});
