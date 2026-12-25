import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true },
});
after(() => server.close());

const makeEl = () => ({
  getContext: () => ({}), style: {}, dataset: {}, append() {}, addEventListener() {},
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, textContent: '', innerHTML: '',
});
const elements = {};
globalThis.document = {
  getElementById: id => elements[id] ??= makeEl(), createElement: makeEl, addEventListener() {},
  querySelectorAll: () => [], querySelector: () => null,
};
globalThis.window = { addEventListener() {} };
const load = path => server.ssrLoadModule(`/src/${path}.ts`);

const { createNewSave, migrateSave } = await load('state/save');
const { runtime, setState } = await load('state/store');
const { damagePlayer } = await load('engine/combat');
const { MAP_MOD_POOL } = await load('data/mapMods');

test('monster hits never crit, even with leftover crit stats', t => {
  setState(createNewSave('berserker'));
  runtime.mode = 'map';
  const hit = mapStats => {
    runtime.mapStats = mapStats;
    runtime.player.hp = runtime.player.maxHp = 1e6;
    runtime.player.es = runtime.player.recentHitTimer = 0;
    damagePlayer(100, false, { dmgType: 'fire', extraMobCrit: 100 });
    return 1e6 - runtime.player.hp;
  };
  // 0.999 fails dodge, evade and block, and still passes a 100% crit chance.
  t.mock.method(Math, 'random', () => 0.999);
  const normal = hit({});
  assert.ok(normal > 0);
  assert.equal(hit({ mobCrit: 100 }), normal);
  assert.ok(runtime.damageLog.every(ev => !('isCrit' in ev)));
});

test('the crit map mod is gone and old maps lose it', async () => {
  assert.ok(!MAP_MOD_POOL.some(m => m.id === 'crit'));
  const save = createNewSave('berserker');
  save.maps = [(await load('state/maps')).createMap(3)];
  save.maps[0].mods = [{ id: 'crit', mobCrit: 30, iiq: 22 }, { ...MAP_MOD_POOL[0] }];
  assert.deepEqual(migrateSave(save).maps[0].mods.map(m => m.id), [MAP_MOD_POOL[0].id]);
});
