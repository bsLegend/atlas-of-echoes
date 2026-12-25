import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile:false, server:{middlewareMode:true, hmr:false, ws:false}, optimizeDeps:{noDiscovery:true}
});
after(() => server.close());
const { attackCycle } = await server.ssrLoadModule('/src/render/attackCycle.ts');
const { runtime } = await server.ssrLoadModule('/src/state/store.ts');

const use = (duration, kind='attack') => {
  runtime.player.action = {count:(runtime.player.action?.count||0)+1,skillId:'cleave',kind,melee:true,duration};
};
/** Uses a skill at a steady rate and counts how often the weapon comes down. */
function swings(duration, seconds, held=true) {
  const cycle=attackCycle(), dt=1/240;
  let next=0, landed=0, raised=0, last=1;
  runtime.player.actionHeld=held;
  for(let t=0;t<seconds;t+=dt) {
    if(t>=next && (held || !next)) { use(duration); next+=duration; }
    cycle.advance(dt);
    if(cycle.landed) landed++;
    if(last<.55 && cycle.phase>=.55) raised++;
    last=cycle.phase;
    assert.ok(cycle.weight>=0 && cycle.weight<=1);
  }
  runtime.player.actionHeld=false;
  return {landed,raised,cycle};
}

for(const duration of [1.25,.7,.33,.15]) test(`one swing per use every ${duration} s`,()=>{
  const {landed,raised}=swings(duration,duration*8-.01);
  assert.equal(landed,8);
  assert.equal(raised,8);
});

test('very fast attacks share a swing instead of flickering',()=>{
  const {landed}=swings(.04,2);
  assert.ok(landed<=17 && landed>=15,String(landed));
});

test('a single use recovers to rest without winding up again',()=>{
  const {landed,cycle}=swings(.6,1.5,false);
  assert.equal(landed,1);
  assert.equal(cycle.weight,0);
});

test('hands alternate, and spells and slams choose their own clip',()=>{
  const cycle=attackCycle(), clips=[];
  runtime.player.actionHeld=true;
  for(let i=0;i<4;i++) { use(.5); cycle.advance(1/60); clips.push(cycle.clip); for(let k=0;k<29;k++) cycle.advance(1/60); }
  assert.equal(new Set(clips).size,2);
  assert.ok(clips.every((c,i)=>!i || c!==clips[i-1]));
  use(.5,'spell'); cycle.advance(1/60); assert.equal(cycle.clip,'cast');
  use(.5,'slam'); cycle.advance(1/60); assert.equal(cycle.clip,'smash');
  runtime.player.actionHeld=false;
});
