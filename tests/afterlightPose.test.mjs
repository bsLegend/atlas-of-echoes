import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile:false, server:{ middlewareMode:true, hmr:false, ws:false }, optimizeDeps:{ noDiscovery:true },
});
after(() => server.close());
const { poseAfterlight } = await server.ssrLoadModule('/src/render/leagueSpirits.ts');

test('only the Afterlight coffin pitches down, stays flat through the finale and resets on reuse', () => {
  const root = { rotation: {}, children: Array.from({length:5}, () => ({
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

test('the short end and its attendants follow each segment and reset on reuse', () => {
  const root = { rotation:{}, children:Array.from({length:5}, () => ({ rotation:{}, position:{set(){}} })) };
  const pts = [{x:2,y:3},{x:-6,y:3},{x:0,y:11},{x:0,y:0}];
  for (let segIdx=0;segIdx<pts.length-1;segIdx++) {
    poseAfterlight(root, { state:'escort', timer:20, maxTimer:35, pts, segIdx }, 1);
    const dx=pts[segIdx+1].x-pts[segIdx].x, dz=pts[segIdx+1].y-pts[segIdx].y;
    const length=Math.hypot(dx,dz);
    assert.ok(Math.abs(Math.sin(root.rotation.y)-dx/length)<1e-6);
    assert.ok(Math.abs(Math.cos(root.rotation.y)-dz/length)<1e-6);
  }
  poseAfterlight(root, { state:'dormant', pts, segIdx:0 }, 2);
  assert.equal(root.rotation.y,0);
});

test('the reward rests on its foot without attendants until the model is reused', () => {
  const root = { rotation:{}, children:Array.from({length:5}, () => ({
    rotation:{}, position:{set(){}}, userData:{footOffset:47}
  })) };
  const [coffin,...wraiths] = root.children;
  for (const time of [1,3]) {
    poseAfterlight(root, {state:'reward'}, time);
    assert.equal(coffin.position.y,47);
    assert.equal(coffin.rotation.x,0);
    assert.ok(wraiths.every(w=>!w.visible));
  }
  poseAfterlight(root, {state:'dormant'}, 3);
  assert.ok(wraiths.every(w=>w.visible));
});
