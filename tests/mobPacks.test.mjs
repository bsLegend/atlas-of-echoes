import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, setup, enemy } from './brandTotemFixture.mjs';

const { rollPack, MOB_ARCHETYPE_MAP, createEnemyAiFields } = await load('data/enemyArchetypes');
const { BIOMES } = await load('data/biomes');
const { update } = await load('engine/update');

test('each biome supports the 50/25/25 pack rolls, including shortened packs', () => {
  for (const { mobs } of BIOMES) {
    for (const [roll, role] of [[0,'melee'], [0.499,'melee'], [0.5,'ranged'], [0.749,'ranged'], [0.75,'caster'], [0.999,'caster']]) {
      const next = rollPack(mobs, roll);
      let melee = 0;
      for (let size = 1; size <= 14; size++) {
        const type = next();
        const actual = MOB_ARCHETYPE_MAP[type].archetype;
        if (mobs.some(m => MOB_ARCHETYPE_MAP[m].archetype === actual)) assert.ok(mobs.includes(type));
        if (actual === 'melee') melee++;
        else assert.equal(actual, role);
        if (role === 'melee') assert.equal(melee, size);
        else assert.ok(Math.abs(2 * melee - size) <= 1);
      }
    }
  }
});

for (const type of ['vanguard', 'archer', 'cultist']) {
  test(type + ' waits 200 ms on first aggro only', () => {
    setup();
    const e = Object.assign(enemy(1050), createEnemyAiFields(type, false), {
      type, dmg: 1, atkCd: 0, canStrafe: false, shrineBuffId: 'shrine_accel'
    });
    update(0.05);
    assert.equal(e.firstAggroDelay, undefined);
    e.x = 230;
    update(0.01);
    for (let i = 0; i < 4; i++) update(0.049);
    update(0.003);
    assert.ok(e.atkCd <= 0);
    update(0.001);
    assert.ok(e.atkCd > 0);
    e.x = 1050;
    update(0.01);
    e.x = 230;
    e.atkCd = 0;
    update(0.01);
    assert.ok(e.atkCd > 0);
  });
}

test('lungers chase immediately but wait before winding up', () => {
  setup();
  const e = Object.assign(enemy(420), createEnemyAiFields('stalker', false), { speed:100, lungeCooldown:0 });
  update(0.01);
  assert.equal(e.aiState, 'chase');
  assert.ok(e.x < 420);
  for (let i = 0; i < 4; i++) update(0.05);
  assert.equal(e.aiState, 'lunge_windup');
});
