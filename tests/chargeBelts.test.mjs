import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true },
});
after(() => server.close());

const makeEl = () => ({
  getContext: () => ({}),
  style: {},
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  addEventListener() {},
  textContent: '',
  innerHTML: '',
});
globalThis.document = { getElementById: () => makeEl(), createElement: () => makeEl(), addEventListener() {} };
globalThis.window = { addEventListener() {} };

const { createNewSave } = await server.ssrLoadModule('/src/state/save.ts');
const { runtime, setState } = await server.ssrLoadModule('/src/state/store.ts');
const { getPlayerStats } = await server.ssrLoadModule('/src/state/stats.ts');
const { buildHudBuffs } = await server.ssrLoadModule('/src/ui/hud.ts');

const caps = { arn_anguish:{ maxEnd:1 }, graven_secret:{ maxPower:1 }, olesya_delight:{ maxFrenzy:1 } };
function stats(belt, ralakesh, count, nodes = []) {
  const save = createNewSave('ranger');
  const item = (slot, fx, stats = {}) => ({ id:fx, name:fx, slot, rarity:'unique', itemLevel:80, stats, fx });
  save.equipped = {};
  if (belt) save.equipped.belt = item('belt', belt, caps[belt]);
  if (ralakesh) save.equipped.boots = item('boots', 'ralakesh');
  Object.assign(save, { allocatedNodes:nodes, allocatedMasteries:{}, activeAuras:[], auraSlots:[], hotbar:[] });
  setState(save);
  Object.assign(runtime, { activeShrines:{}, auras:{}, leagues:{}, mode:'hideout' });
  runtime.player.charges = { end:count, endT:9, frenzy:count, frenzyT:9, power:count, powerT:9 };
  return getPlayerStats();
}

test('belt charges replace the normal bonus without Ralakesh', () => {
  const arn = stats('arn_anguish', false, 2);
  assert.deepEqual([arn.seqDoubleDmg, arn.physDr, arn.elemDr], [6, 0, 0]);
  const graven = stats('graven_secret', false, 2);
  assert.deepEqual([graven.absorption, graven.powerCrit, graven.elemDr], [2, 0, 14]);
  const olesya = stats('olesya_delight', false, 2);
  assert.deepEqual([olesya.moreDot, olesya.frenzyDamage], [16, 0]);
});

test('Ralakesh grants normal bonuses while belt charges must be generated', () => {
  for (const count of [0, 2, 9]) {
    const real = Math.min(4, count);
    const arn = stats('arn_anguish', true, count);
    assert.deepEqual([arn.seqDoubleDmg, arn.physDr, arn.elemDr], [real*3, 16, 16]);
    const graven = stats('graven_secret', true, count);
    assert.deepEqual([graven.absorption, graven.powerCrit, graven.elemDr], [real, 4, 12+real*3]);
    const olesya = stats('olesya_delight', true, count);
    assert.deepEqual([olesya.moreDot, olesya.frenzyDamage, olesya.effFrenzy], [real*8, 4, 4]);
  }
});

test('per-charge passives count Ralakesh charges', () => {
  // Rampart also grants +1 maximum Endurance Charge.
  assert.equal(stats(null, false, 0, [1340]).tree.v.block || 0, 0);
  assert.equal(stats(null, true, 0, [1340]).tree.v.block, 4);
  assert.equal(stats(null, false, 9, [1340]).tree.v.block, 4);
});

test('the HUD shows generated belt charges beside Ralakesh charges', () => {
  const keys = (count) => {
    const st = stats('arn_anguish', true, count);
    return buildHudBuffs(runtime.player, st).map(b => b.key).filter(k => k.startsWith('charge:'));
  };
  assert.deepEqual(keys(0), ['charge:end', 'charge:frenzy', 'charge:power']);
  assert.deepEqual(keys(2), ['charge:end', 'charge:frenzy', 'charge:power', 'charge:brutal']);
});
