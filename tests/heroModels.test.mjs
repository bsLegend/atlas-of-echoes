import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile:false, server:{middlewareMode:true, hmr:false, ws:false}, optimizeDeps:{noDiscovery:true}
});
after(() => server.close());
const { CLASSES } = await server.ssrLoadModule('/src/data/classes.ts');
const { makeHero } = await server.ssrLoadModule('/src/render/heroModels.ts');
const { bakeHero } = await server.ssrLoadModule('/src/render/heroRig.ts');

for (const id of Object.keys(CLASSES)) {
  test(id + ' has complete articulated geometry', () => {
    const parts = makeHero(id);
    for (const joint of ['arm','leg']) {
      assert.deepEqual(parts.filter(p=>p.joint===joint).map(p=>p.side),[-1,1]);
    }
    for (const {xyz,colors,pivot,indices} of parts) {
      assert.ok(xyz.every(Number.isFinite) && pivot.every(Number.isFinite));
      assert.equal(xyz.length,3*colors.length);
      assert.ok(indices.length && indices.length%3===0);
      assert.ok(indices.every(i=>Number.isInteger(i) && i>=0 && i<colors.length));
    }
  });

  test(id + ' renders distinct Canvas poses without WebGL', () => {
    const ctx = {
      canvas:{width:96},
      createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
      putImageData(image) { this.pixels=image.data; }
    };
    bakeHero(ctx,id,Math.PI/4,0);
    const idle = ctx.pixels;
    assert.ok(idle.some(c=>c!==0));
    for (const [angle,frame] of [[Math.PI/4,1],[Math.PI/4,3],[Math.PI,0]]) {
      bakeHero(ctx,id,angle,frame);
      assert.notDeepEqual(ctx.pixels,idle);
    }
  });
}
