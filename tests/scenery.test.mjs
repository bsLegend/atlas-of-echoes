import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ configFile:false, server:{ middlewareMode:true, hmr:false, ws:false }, optimizeDeps:{ noDiscovery:true } });
after(() => server.close());
const load = path => server.ssrLoadModule('/src/'+path+'.ts');
const { DEEP_ECHO_NODES, PINNACLE } = await load('data/deepEchoes');
const { surroundings } = await load('data/surroundings');
const { extent, terraces } = await load('data/hideout');
globalThis.THREE ??= {};
const { reach } = await load('render/astral/court/rock');
const { propNames } = await load('render/astral/sculptures');

test('every Deep Echo has surroundings of its own', () => {
  const styles = [...Object.values(DEEP_ECHO_NODES), PINNACLE].map(({ biome }) => surroundings[biome.id]?.style);
  assert.ok(styles.every(Boolean));
  assert.equal(new Set(styles).size, 6);
  assert.ok(propNames.includes('cogwheel'));
});

test('the island carries the court and both terraces', () => {
  const half = extent/2, reachAt = (x,z) => reach(Math.atan2(x,z)) - Math.hypot(x,z);
  for (let d = -half; d <= half; d += 32) for (const [x,z] of [[d,half],[d,-half],[half,d],[-half,d]]) assert.ok(reachAt(x,z) > 0, x+' '+z);
  for (const {x,y,r} of terraces) for (let a = 0; a < 6.3; a += .3) assert.ok(reachAt(x+r*Math.cos(a),y+r*Math.sin(a)) > 0, x+' '+a);
});
