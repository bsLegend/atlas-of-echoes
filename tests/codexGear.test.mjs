import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true }
});
after(() => server.close());
const canvas = { getContext: () => ({}), style: {}, addEventListener() {} };
globalThis.document = { getElementById: () => canvas, createElement: () => canvas, addEventListener() {} };
globalThis.window = { addEventListener() {} };
const load = path => server.ssrLoadModule('/src/' + path + '.ts');
const { gearBases } = await load('ui/gearBases');
const { WEAPON_BASES, pickWeaponBase, weapons } = await load('data/weapons');
const { affixPool } = await load('data/affixes');
const { jewelPool } = await load('data/jewels');
const { makeItem } = await load('state/items');

test('the Codex lists every droppable base once with a mod pool', () => {
  assert.equal(new Set(gearBases.map(b => b.id)).size, gearBases.length);
  for (const base of WEAPON_BASES) assert.ok(gearBases.some(b => b.id === base.id), base.id);
  for (const { id, item } of gearBases) {
    const pool = item.jewel ? jewelPool(item) : affixPool(item);
    for (const kind of ['prefix', 'suffix']) assert.ok(pool.some(a => a.kind === kind), id);
  }
});

test('listed item level ranges match weapon drops', () => {
  for (const type of Object.keys(weapons)) {
    const family = gearBases.filter(b => b.item.weaponType === type);
    for (let level = 1; level <= 100; level++) {
      const drops = new Set(Array.from({ length: 24 }, (_, i) => pickWeaponBase(type, level, i / 24).id));
      const listed = family.filter(b => b.minILvl <= level && level <= (b.maxILvl ?? 100)).map(b => b.id);
      assert.deepEqual([...drops].sort(), listed.sort(), `${type} at ${level}`);
    }
  }
});

test('Codex pools match dropped items', () => {
  for (const { id, item } of gearBases.filter(b => !b.item.jewel && b.item.slot !== 'weapon')) {
    const drop = makeItem(item.slot, 'rare', 100, 0, { offhandType: item.offhandType, defenseBase: item.defenseBase });
    assert.equal(affixPool(drop), affixPool(item), id);
  }
});
