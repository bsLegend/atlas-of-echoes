import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './brandTotemFixture.mjs';

const { computeMobBaseHp } = await load('engine/mapGen');
const { computeBossRealmHp } = await load('engine/leagues/bossRealms');

function oldComputeMobBaseHp(mlvl, hpMult = 1) {
  const m = Math.max(1, Number(mlvl) || 1);
  let hp = 60;
  hp += Math.min(m - 1, 9) * 85;
  if (m > 10) hp += Math.min(m - 10, 15) * 450;
  if (m > 25) hp += Math.min(m - 25, 15) * 2400;
  if (m > 40) hp += Math.min(m - 40, 15) * 10000;
  if (m > 55) hp += Math.min(m - 55, 15) * 26000;
  if (m > 70) hp += (m - 70) * 48000;
  return hp * hpMult;
}

test('computeMobBaseHp halves per-level slopes while keeping mlvl 1 at 60', () => {
  const expected = [
    [1, 60],
    [10, 442.5],
    [25, 3817.5],
    [40, 21817.5],
    [55, 96817.5],
    [70, 291817.5],
    [100, 1011817.5],
    [130, 1731817.5],
  ];
  for (const [mlvl, val] of expected) {
    assert.equal(computeMobBaseHp(mlvl), val, `mlvl ${mlvl}`);
    assert.equal(computeMobBaseHp(mlvl, 1.5), val * 1.5, `mlvl ${mlvl} with 1.5x hpMult`);
  }
});

test('T16 map monster HP for player levels 70-100 is half the previous formula', () => {
  for (let lvl = 70; lvl <= 100; lvl++) {
    const mlvl = lvl + 15 * 2;
    const prev = oldComputeMobBaseHp(mlvl);
    const cur = computeMobBaseHp(mlvl);
    assert.equal(cur, 60 + 0.5 * (prev - 60));
    const ratio = cur / prev;
    assert.ok(ratio > 0.5 && ratio < 0.501, `expected ratio ~0.5 at mlvl ${mlvl}, got ${ratio}`);
  }
});

test('computeBossRealmHp uses the halved computeMobBaseHp', () => {
  const lvl = 90, tier = 16;
  const bossMlvl = lvl + (tier - 1) * 2 + 3;
  const baseHp = computeMobBaseHp(bossMlvl, 1);
  const expectedHp = Math.round(baseHp * 65 * Math.pow(1.12, tier - 1) * (1 + Math.pow(lvl / 50, 1.45)) * 1.25);
  const { hp, es } = computeBossRealmHp(lvl, tier, 'breach');
  assert.equal(hp, expectedHp);
  assert.equal(es, Math.round(expectedHp * 0.25));
});
