import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, setup, r, enemy, castSkill } from './brandTotemFixture.mjs';

const { graphics, resetGraphics, restoreGraphics, setGraphic, setPreset, storedGraphics } = await load('render/astral/quality');
const { spawnEnemyTelegraph } = await load('engine/combat');

test('attack opacity is clamped, saved and independent of presets',()=>{
  resetGraphics();
  assert.equal(graphics.attacks,1);
  setGraphic('attacks',-1);
  assert.equal(graphics.attacks,0);
  setGraphic('attacks',.35);
  setPreset('low');
  const saved = JSON.parse(JSON.stringify(storedGraphics()));
  resetGraphics();
  restoreGraphics(saved);
  assert.equal(graphics.attacks,.35);
  assert.equal(graphics.mode,'low');
  restoreGraphics({mode:'high'});
  assert.equal(graphics.attacks,1);
});

test('player attacks are marked and enemy danger is not',()=>{
  setup();
  const target = enemy();
  assert.ok(castSkill('shock_nova',300,200));
  assert.ok(r.effects.length>0);
  assert.ok(r.effects.every(ef=>ef.mine));
  r.effects.length = 0;
  spawnEnemyTelegraph(target.x,target.y,80,1,10,'fire','Test');
  assert.equal(r.effects.length,1);
  assert.ok(!r.effects[0].mine);
});
