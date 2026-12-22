import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, setup, r, enemy, applyDamage } from './brandTotemFixture.mjs';

const { enableBufferedHits, drainBursts, rebuildSpatial } = await load('engine/spatial');

// The first pulse stuns the whole pack, so the later hits of the strike must not pulse again.
test('a Bone Shatter strike pulses once through a pack it stuns',t=>{
  t.mock.method(Math,'random',()=>.5);
  enableBufferedHits();
  setup();
  for (let i=0;i<30;i++) {
    const e = enemy(300+i%6*8,200+Math.floor(i/6)*8);
    e.hp = e.maxHp = 1e9;
  }
  rebuildSpatial();
  const pack = r.enemies.slice(), hit = 3e8;
  for (const e of pack) applyDamage(e,hit,'phys',[],'bone_shatter',false,true,{phys:hit});
  drainBursts(Infinity);
  const hits = pack.map(e=>Math.round((e.maxHp-e.hp)/hit));
  assert.deepEqual(hits,[1,...Array(29).fill(2)]);
});
