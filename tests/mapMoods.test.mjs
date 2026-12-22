import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './brandTotemFixture.mjs';

const { moods } = await load('render/astral/moods');
const { landscapes } = await load('render/terrain');
const { BIOMES, REALM_BIOMES } = await load('data/biomes');

test('every map, realm and landscape has its own light source', () => {
  const places = [...Object.keys(landscapes), ...BIOMES.map(b => b.id), ...Object.values(REALM_BIOMES).map(b => b.id), 'hideout'];
  for (const id of places) {
    const mood = moods[id];
    assert.ok(mood, id + ' has no mood');
    for (const key of ['key', 'sky', 'bounce', 'shade', 'fog', 'mist']) assert.match(mood[key], /^#[0-9a-f]{6}$/, id + ' ' + key);
    assert.ok(mood.from[1] > 0, id + ' is lit from below');
  }
});

test('only the cemetery and the underground sea have a cold main light', () => {
  const cold = BIOMES.filter(b => {
    const [red, , blue] = moods[b.id].key.match(/[0-9a-f]{2}/g).map(v => parseInt(v, 16));
    return blue > red + 20;
  }).map(b => b.id);
  assert.deepEqual(cold.sort(), ['cemetery', 'underground_sea']);
});
