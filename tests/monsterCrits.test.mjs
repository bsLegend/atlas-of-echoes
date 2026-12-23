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
const { computeMonsterDamage } = await load('data/enemyArchetypes');
const { renderStatsModal } = await load('ui/modals/statsModal');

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

test('the crit map mod is gone and old maps lose it', () => {
  assert.ok(!MAP_MOD_POOL.some(m => m.id === 'crit'));
  const save = createNewSave('berserker');
  save.craftedMap.mods = [{ id: 'crit', mobCrit: 30, iiq: 22 }, { ...MAP_MOD_POOL[0] }];
  assert.deepEqual(migrateSave(save).craftedMap.mods.map(m => m.id), [MAP_MOD_POOL[0].id]);
});

test('the defence tab estimates armour against real hits of the map tier', () => {
  setState(createNewSave('berserker'));
  Object.assign(runtime, { mode: 'map', mapTier: 16, mapStats: {}, activeStatsTab: 'defence' });
  renderStatsModal();
  const html = elements.statsModalBody.innerHTML;
  assert.match(html, new RegExp(`normal melee hit of ${computeMonsterDamage({ tier: 16 })} `));
  assert.match(html, /Estimated Armour PDR \(T16\)/);
});
