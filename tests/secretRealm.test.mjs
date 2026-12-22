import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, r, setup, killEnemy } from './brandTotemFixture.mjs';

const { rollSecretRealm, enterSecretRealm } = await load('engine/leagues/secretRealm');
const { GLASSWAKE, SECRET_REALM_BOSSES, SECRET_REALM_CHANCE, SECRET_REALM_LOOT } = await load('data/secretRealm');
const { generateEndgameMap, enterHideout } = await load('engine/mapGen');
const { generateLayout } = await load('engine/layouts');
const { rollDrop } = await load('engine/dropRoll');
const { migrateSave } = await load('state/save');
const { BIOMES } = await load('data/biomes');
const { monsterLook } = await load('data/monsterLooks');
const { landscapes } = await load('render/terrain');
const { moods } = await load('render/astral/moods');
const { shatter } = await load('ui/riftAnimation');

const real = Math.random;
function withRandom(value, run) {
  Math.random = typeof value === 'function' ? value : () => value;
  try { return run(); } finally { Math.random = real; }
}
function seeded(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

test('a completed map reveals the realm one time in a hundred and keeps an unopened one', () => {
  const save = setup();
  assert.equal(SECRET_REALM_CHANCE, .01);
  assert.equal(withRandom(.01, () => rollSecretRealm(5)), false);
  assert.ok(!save.secretRealm);
  assert.equal(withRandom(.0099, () => rollSecretRealm(5)), true);
  assert.deepEqual(save.secretRealm, { tier: 5, seen: false });
  assert.equal(withRandom(0, () => rollSecretRealm(9)), false);
  assert.equal(save.secretRealm.tier, 5);
});

test('only the last boss of a regular map rolls for the realm', () => {
  const save = setup();
  generateEndgameMap(BIOMES[0], 3, [], { mapSeed: 4 });
  const boss = r.enemies.find(e => e.isBoss);
  withRandom(0, () => killEnemy(r.enemies.find(e => !e.isBoss && e.rarity === 'normal')));
  assert.ok(!save.secretRealm);
  withRandom(0, () => killEnemy(boss));
  assert.equal(save.secretRealm?.tier, 3);
});

test('the realm is consumed on entry, holds three distinct bosses and no nested encounters', () => {
  const save = setup();
  assert.equal(enterSecretRealm(), false);
  save.secretRealm = { tier: 4, seen: true };
  assert.equal(enterSecretRealm(), false, 'only opens from the hideout');
  enterHideout();
  assert.equal(enterSecretRealm(), true);
  assert.equal(save.secretRealm, null);
  assert.equal(r.biome.id, 'glasswake');
  assert.equal(r.mapTier, 4);
  assert.ok(r.enemies.filter(e => !e.isBoss).length > 900);
  const bosses = r.enemies.filter(e => e.isBoss);
  assert.deepEqual(bosses.map(b => b.name).sort(), SECRET_REALM_BOSSES.map(b => b.name).sort());
  assert.equal(new Set(bosses.map(b => monsterLook(b).kind)).size, 3);
  assert.equal(new Set(r.enemies.map(e => e.id)).size, r.enemies.length);
  for (const a of bosses) for (const b of bosses) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 700);
  for (const [name, list] of Object.entries(r.leagues)) if (Array.isArray(list)) assert.equal(list.length, 0, name);
  assert.ok(!r.leagues.mirage && !r.strongboxes.length);

  const tier = save.maxTierUnlocked = 4, maps = save.atlasMapsCompleted;
  withRandom(0, () => bosses.forEach(e => killEnemy(e)));
  assert.equal(save.maxTierUnlocked, tier);
  assert.equal(save.atlasMapsCompleted, maps);
  assert.ok(!save.secretRealm, 'the realm cannot chain into itself');
  assert.ok(r.mapCompleted);
  enterHideout();
  assert.equal(r.secretRealm, false);
});

test('monsters drop three times the loot of a regular map', () => {
  const drops = secret => {
    setup();
    return withRandom(seeded(77), () => {
      r.secretRealm = secret;
      let total = 0;
      for (let i = 0; i < 1500; i++) {
        r.groundLoot = []; r.effects = []; r.particles = [];
        const e = { id: i, x: 300, y: 200, hp: 0, maxHp: 10, r: 12, rarity: 'rare', mods: [], type: 'golem' };
        r.enemies = [e];
        killEnemy(e);
        total += r.groundLoot.length;
      }
      r.secretRealm = false;
      return total;
    });
  };
  const ratio = drops(true) / drops(false);
  assert.ok(SECRET_REALM_LOOT === 3 && ratio > 2.6 && ratio < 3.4, String(ratio));
});

test('rarity is three times higher after every cap', () => {
  const uniques = rarityScale => withRandom(seeded(5), () => {
    let count = 0;
    for (let i = 0; i < 40000; i++) {
      const drop = rollDrop({ rarityBonus: 1, rarityScale, level: 80, classId: 'berserker', dropMult: 1, opts: {}, pb: { currencyMult: -99 } });
      count += drop.kind === 'item' && drop.item.rarity === 'unique';
    }
    return count;
  });
  const ratio = uniques(SECRET_REALM_LOOT) / uniques(1);
  assert.ok(ratio > 2.4 && ratio < 3.6, String(ratio));
});

test('the spiral keeps its full layout for every seed and leads to the last boss', () => {
  for (let seed = 0; seed < 60; seed++) {
    const layout = generateLayout({ archetype: 'shard_spiral', seed });
    assert.ok(layout.floorCount >= 3000 && layout.floorCount <= 5000, seed + ': ' + layout.floorCount);
    assert.equal(layout.rooms.length, 15);
    const idx = a => a.cy * 100 + a.cx, seen = new Set([idx(layout.startRoom)]);
    for (const i of seen) for (const d of [-100, -1, 1, 100]) if (layout.grid[i + d]) seen.add(i + d);
    assert.equal(seen.size, layout.floorCount);
    assert.ok(seen.has(idx(layout.bossRoom)));
  }
});

test('the realm has its own landscape and light, and saves are validated', () => {
  assert.ok(landscapes[GLASSWAKE.id] && moods[GLASSWAKE.id]);
  const save = setup();
  const reload = secretRealm => migrateSave(structuredClone({ ...save, secretRealm })).secretRealm;
  assert.deepEqual(reload({ tier: 7, seen: true }), { tier: 7, seen: true });
  assert.deepEqual(reload({ tier: 99 }), { tier: 16, seen: false });
  assert.equal(reload({ tier: 'x' }), null);
  assert.equal(reload(undefined), null);
});

test('the shards tile the whole panel', () => {
  for (const seed of [1, 2, 3, 4]) {
    const cells = shatter(1152, 690, 560, 210, seeded(seed));
    assert.ok(cells.length > 15 && cells.length < 34, String(cells.length));
    const area = cells.reduce((sum, c) => sum + Math.abs(c.reduce((a, p, i) => {
      const q = c[(i + 1) % c.length];
      return a + p[0] * q[1] - q[0] * p[1];
    }, 0)) / 2, 0);
    assert.ok(Math.abs(area - 1152 * 690) < 1);
  }
});
