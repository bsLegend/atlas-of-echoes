import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true },
});
after(() => server.close());

const { BASE_MONSTER_DAMAGE_T1, TIER_DAMAGE_GROWTH, getTierMonsterDamage } = await server.ssrLoadModule('/src/data/constants.ts');
const { computeMonsterDamage } = await server.ssrLoadModule('/src/data/enemyArchetypes.ts');

test('BASE_MONSTER_DAMAGE_T1 is halved to 60', () => {
  assert.equal(BASE_MONSTER_DAMAGE_T1, 60);
});

test('getTierMonsterDamage scales halved base across T1-T16', () => {
  assert.equal(getTierMonsterDamage(1), 60);
  assert.equal(getTierMonsterDamage(16), 10952);
  for (let t = 1; t <= 16; t++) {
    assert.equal(getTierMonsterDamage(t), Math.round(60 * Math.pow(TIER_DAMAGE_GROWTH, t - 1)));
  }
});

test('computeMonsterDamage applies halved base to archetypes, rarities, and modifiers', () => {
  const t16Base = 10952;
  assert.equal(computeMonsterDamage({ tier: 16, rarity: 'normal', archetype: 'melee' }), Math.round(t16Base * 0.85));
  assert.equal(computeMonsterDamage({ tier: 16, rarity: 'normal', archetype: 'caster' }), Math.round(t16Base * 1.25));
  assert.equal(computeMonsterDamage({ tier: 16, rarity: 'boss', archetype: 'boss' }), Math.round(t16Base * 2.0));

  const modded = computeMonsterDamage({
    tier: 16,
    rarity: 'rare',
    archetype: 'melee',
    mapStats: { dmg: 30, extraElem: 'fire' },
    mods: [{ id: 'gargantuan' }, { id: 'overcharged' }],
  });
  // Added Elemental is a separate part of the hit. addBonus = 0.30 + 0.25 + 0.20 = 0.75 (below 1.15 cap)
  assert.equal(modded, Math.round(t16Base * 1.45 * 0.85 * 1.75));

  const capped = computeMonsterDamage({
    tier: 16,
    rarity: 'rare',
    archetype: 'caster',
    mapStats: { dmg: 200, extraElem: 'cold' },
    mods: [{ id: 'gargantuan' }, { id: 'overcharged' }, { id: 'siphons_flask' }],
  });
  // addBonus capped at 1.15 -> 2.15x
  assert.equal(capped, Math.round(t16Base * 1.45 * 1.25 * 2.15));
});
