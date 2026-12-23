import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ configFile:false, server:{ middlewareMode:true, hmr:false, ws:false }, optimizeDeps:{ noDiscovery:true } });
after(() => server.close());
const load = path => server.ssrLoadModule('/src/'+path+'.ts');
const { DEEP_ECHO_NODES, PINNACLE } = await load('data/deepEchoes');
const { surroundings } = await load('data/surroundings');
const { border, extent } = await load('data/hideout');
const { summitHeight } = await load('render/astral/summit');
const { propNames } = await load('render/astral/sculptures');

test('every Deep Echo has surroundings of its own', () => {
  const styles = [...Object.values(DEEP_ECHO_NODES), PINNACLE].map(({ biome }) => surroundings[biome.id]?.style);
  assert.ok(styles.every(Boolean));
  assert.equal(new Set(styles).size, 6);
  assert.ok(propNames.includes('cogwheel'));
});

test('the Sanctuary summit is flat under the floor, open to the north and stands in the sea', () => {
  const mid = border + extent/2, half = extent/2;
  for (let z = border; z <= border+extent; z += 32) for (let x = border; x <= border+extent; x += 32) assert.equal(summitHeight(x,z),-5);
  for (let x = mid-half*.7; x <= mid+half; x += 16) for (let d = 1; d < 700; d += 16) {
    assert.ok(summitHeight(x,border-d) < 70, 'north '+x+' '+d);
    assert.ok(summitHeight(x,border+extent+d) < 70, 'south '+x+' '+d);
  }
  for (let a = 0; a < 2*Math.PI; a += .1) {
    const r = half/Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a))) + 800;
    assert.ok(summitHeight(mid+r*Math.cos(a),mid+r*Math.sin(a)) < -520, 'shore '+a);
  }
});
