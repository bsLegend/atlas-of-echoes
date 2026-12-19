import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile:false, server:{ middlewareMode:true, hmr:false, ws:false }, optimizeDeps:{ noDiscovery:true },
});
after(() => server.close());
const { fissureSegments } = await server.ssrLoadModule('/src/render/abyssFissure.ts');

function segments(trail, start = 1) {
  const edges = [];
  fissureSegments(trail, start, (a,b) => edges.push([a,b]));
  return edges;
}

test('extending an Abyss fissure preserves its earlier branches and joins the banks at turns', () => {
  const trail = [{x:100,y:90}, {x:130,y:90}, {x:130,y:90}];
  const before = segments(trail);
  const start = trail.length;
  trail.push({x:130,y:121}, {x:159,y:148});
  const extension = segments(trail,start);
  assert.deepEqual(before.at(-1)[1],extension[0][0]);
  assert.deepEqual([...before,...extension],segments(trail));
  assert.ok(extension.some(([,end])=>end.width < .1));
  assert.ok(extension.flat().every(p=>Object.values(p).every(Number.isFinite)));
  assert.equal(segments(trail,trail.length).length,0);
});
