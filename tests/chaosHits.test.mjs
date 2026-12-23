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
const { getPlayerStats } = await load('state/stats');
const { damagePlayer } = await load('engine/combat');
const { damageTotem } = await load('engine/totems');
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

setState(createNewSave('berserker'));
Object.assign(runtime, { mode: 'map', mapTier: 16, mapStats: {}, leagues: {}, activeShrines: {} });

test('enemy chaos hits on the player are halved; damage over time and reflect are not', t => {
  t.mock.method(Math, 'random', () => 0.999);
  const taken = (dmgType, isDot = false, source) => {
    runtime.player.hp = runtime.player.maxHp = 1e9;
    runtime.player.es = runtime.player.recentHitTimer = 0;
    damagePlayer(10000, isDot, { dmgType, source });
    return (1e9 - runtime.player.hp) / 10000;
  };
  const st = getPlayerStats();
  const chaos = 1 - st.chaosRes / 100;
  close(taken('chaos'), 0.5 * chaos);
  close(taken('chaos', true), chaos);
  close(taken('chaos', false, 'Reflect'), chaos);
  for (const type of ['fire', 'cold', 'light']) close(taken(type), 1 - st.elementRes[type] / 100);
});

test('enemy chaos hits on totems are halved, but not damage from the player', t => {
  t.mock.method(Math, 'random', () => 0.999);
  const taken = (dmgType, isEnemy) => {
    const totem = { hp: 1e6, maxHp: 1e6, es: 0, maxEs: 0, x: 0, y: 0 };
    damageTotem(totem, 1000, { dmgType, isEnemy });
    return 1e6 - totem.hp;
  };
  // Totems have 20% base chaos resistance and take 20% of enemy damage.
  close(taken('chaos', true), 1000 * 0.8 * 0.2 * 0.5);
  close(taken('chaos', false), 1000 * 0.8);
});
