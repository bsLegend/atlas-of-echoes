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

const { heroPose } = await server.ssrLoadModule('/src/render/heroPose.ts');
for(const id of ['ranger','druid','witch']) {
  test(id + ' recovers from its cast and keeps equipment aligned',()=>{
    const {bones,pose}=heroPose(id,makeHero(id));
    const find=name=>bones.find(b=>b.part.joint===name);
    pose(0,0,0,0,1);
    const rest=bones.map(b=>Array.from(b.m));
    for(let i=1;i<=20;i++) {
      pose(0,0,0,i/20,1);
      for(const {m} of bones) assert.ok(m.every(Number.isFinite));
      if(id==='ranger') {
        if(i===10) {
          assert.equal(find('arrow').visible,false);
          assert.ok(Math.abs(find('bowstring').m[8])<.1);
        }
      } else {
        for(const side of [-1,1]) {
          const {part,m}=bones.find(b=>b.part.joint==='grip'&&b.part.side===side);
          const arm=bones.find(b=>b.part.joint==='forearm'&&b.part.side===side);
          const [x,y,z]=part.pivot.map((v,j)=>v-arm.part.pivot[j]);
          for(let j=0;j<3;j++) {
            const hand=arm.m[9+j]+arm.m[j]*x+arm.m[3+j]*y+arm.m[6+j]*z;
            assert.ok(Math.abs(hand-m[9+j])<1e-5);
          }
        }
      }
      if(i===10) assert.notDeepEqual(bones.map(b=>Array.from(b.m)),rest);
    }
    for(const [i,b] of bones.entries()) {
      assert.ok(b.visible);
      assert.ok(b.m.every((v,j)=>Math.abs(v-rest[i][j])<1e-6));
    }
  });
}

for (const id of ['berserker','assassin','elementalist']) {
  test(id + ' alternates independent strokes and keeps the supporting boot grounded', () => {
    const {bones,pose}=heroPose(id,makeHero(id));
    const joint=(name,s)=>bones.find(b=>b.part.joint===name && b.part.side===s);
    for(const lead of [-1,1]) {
      const active=joint('grip',lead), offhand=joint('grip',-lead);
      let reach=0;
      for(let i=0;i<=40;i++) {
        const t=i/40;
        pose(t,Math.sin(t*2*Math.PI),Math.cos(t*2*Math.PI),t,lead);
        for(const {m} of bones) assert.ok(m.every(Number.isFinite));
        const separation=Math.hypot(...active.m.slice(9).map((v,j)=>v-offhand.m[j+9]));
        assert.ok(separation>20, 'hands must stay separated');
        reach=Math.max(reach,active.m[11]-offhand.m[11]);
        assert.equal(Math.min(joint('boot',1).m[10],joint('boot',-1).m[10]),4);
        for(const s of [-1,1]) {
          const {m}=joint('shin',s), boot=joint('boot',s);
          const [x,y,z]=boot.delta;
          for(let j=0;j<3;j++) {
            const ankle=m[9+j]+m[j]*x+m[3+j]*y+m[6+j]*z;
            assert.ok(Math.abs(ankle-boot.m[9+j])<1e-5,'boot must stay attached');
          }
        }
      }
      assert.ok(reach>16, 'lead weapon must extend ahead of the other hand');
    }
  });
}

test('Witch robe and equipment clear the floor during a moving cast',()=>{
  const {bones,pose}=heroPose('witch',makeHero('witch'));
  const gear=bones.filter(b=>['waist','grip'].includes(b.part.joint));
  for(let i=0;i<=48;i++) {
    const t=i/48;
    pose(t,Math.sin(t*4*Math.PI),Math.cos(t*4*Math.PI),t,1);
    for(const {part,m} of gear) {
      const {xyz}=part;
      for(let j=0;j<xyz.length;j+=3) {
        const height=m[1]*xyz[j]+m[4]*xyz[j+1]+m[7]*xyz[j+2]+m[10];
        assert.ok(height>=0,part.joint+' below the floor');
      }
    }
  }
});
