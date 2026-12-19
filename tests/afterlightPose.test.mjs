import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile:false, server:{ middlewareMode:true, hmr:false, ws:false }, optimizeDeps:{ noDiscovery:true },
});
after(() => server.close());
const { poseAfterlight } = await server.ssrLoadModule('/src/render/leagueSpirits.ts');

test('only the Afterlight coffin pitches down, stays flat through the finale and resets on reuse', () => {
  const root = { children: Array.from({length:5}, () => ({
    rotation: {x:0, y:0, z:0},
    position: {set(x,y,z) { Object.assign(this,{x,y,z}); }}
  })) };
  const [coffin,...guardians] = root.children;
  function pose(state, elapsed) {
    poseAfterlight(root, {state, maxTimer:35, timer:35-elapsed}, elapsed);
    for (const guardian of guardians) {
      assert.equal(guardian.rotation.x,0);
      assert.equal(guardian.rotation.z,0);
      assert.ok(guardian.position.y > 0);
    }
    assert.ok(coffin.position.y > 0);
    return coffin.rotation.x;
  }
  const initial = pose('dormant',0);
  assert.equal(pose('escort',0),initial);
  const mid = pose('escort',.6);
  assert.ok(mid < initial && mid > -Math.PI/2);
  assert.equal(pose('escort',1.3),-Math.PI/2);
  assert.equal(pose('finale',14),-Math.PI/2);
  assert.equal(pose('dormant',0),initial);
});
