import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getPlayerStats, load, setup } from './brandTotemFixture.mjs';

const { CLASSES } = await load('data/classes');

test('each class gains its starting attributes before pool and defence scaling', () => {
  const hero = setup();
  for (const [id, str, dex, int] of [
    ['berserker', 15, 7, 7],
    ['ranger', 7, 15, 7],
    ['druid', 7, 15, 7],
    ['elementalist', 7, 7, 15],
    ['witch', 7, 7, 15],
    ['assassin', 7, 11, 11],
  ]) {
    hero.classId = id;
    const st = getPlayerStats();
    assert.deepEqual([st.str, st.dex, st.int], [str, dex, int], id);
    assert.equal(st.maxHp, CLASSES[id].hp + 2 * str, id);
    assert.equal(st.maxMp, CLASSES[id].mp + 2 * int, id);
    assert.equal(st.accuracy, 5 * dex, id);
    assert.equal(st.evaPct, dex >= 10 ? 2 : 0, id);
    assert.equal(st.esPct, int >= 10 ? 2 : 0, id);
  }
});

test('class, gear and implicit attributes stack before applying complete tens', () => {
  const hero = setup([], { str: 3, dex: 1, int: 1, accuracy: 10, eva: 80, es: 100, evaPct: 5, esPct: 7 });
  hero.classId = 'berserker';
  for (const [points, bonus] of [[9, 0], [10, 2], [19, 2], [20, 4]]) {
    hero.equipped.weapon.implicits = [{ stat: 'allAttributes', val: points - 8 }];
    const st = getPlayerStats();
    assert.equal(st.str, points + 10);
    assert.equal(st.accuracy, 10 + 5 * points);
    assert.equal(st.attackCrit, st.accuracy / 100);
    assert.equal(st.eva, 105 + bonus);
    assert.equal(st.maxEs, 107 + bonus);
  }
});
