import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setup,load,r,enemy,castSkill} from './brandTotemFixture.mjs';

const {update} = await load('engine/update');
const {TICK_RATE,simulation} = await load('engine/clock');
const {SKILLS,ECHO_TWISTER} = await load('data/skills');
const {isSupportCompatible} = await load('data/supports');
const {computeSkillMetrics} = await load('ui/tooltip');
const {bowShot} = await load('render/combatArt');
const {splitProjectile} = await load('engine/curses');
const dt = 1/TICK_RATE;
const close = (a,b,message,margin=1e-6) => assert.ok(Math.abs(a-b)<=margin,`${message}: ${a} and ${b}`);

function archer(links=[],level=1) {
  const hero = setup();
  Object.assign(hero.equipped.weapon,{weaponType:'bow',handedness:'2h'});
  hero.unlockedSkills.echo_twister = level;
  hero.skillSockets.echo_twister = 5;
  hero.skillSupports.echo_twister = links;
  Object.assign(r,{pendingBarrageShots:[],_castHits:new Map()});
  Object.assign(r.player,{x:640,y:1280,hp:1e9});
  return hero;
}
const twisters = () => r.projectiles.filter(p=>p.isEchoTwister);
function step() { simulation.ticks++; update(dt); }
/** Casts and records the first twister until all of them end. */
function flight(tx=r.player.x+300,ty=r.player.y) {
  castSkill('echo_twister',tx,ty);
  const first = twisters()[0], path = [{x:first.x,y:first.y,r:first.pulseRadius}];
  let ticks = 0;
  while (twisters().length && ticks<400) {
    const live = r.projectiles.includes(first);
    step(); ticks++;
    if (live) path.push({x:first.x,y:first.y,r:first.pulseRadius});
  }
  return {first,path,time:ticks*dt,reach:Math.max(...path.map(p=>Math.hypot(p.x-first.originX,p.y-first.originY)))};
}
/** Runs the simulation and returns every direct hit on an enemy as [cast, time]. Bleeding does not count. */
function castHits(e,ticks) {
  const found = [], seen = new Map();
  for (let i=0;i<ticks;i++) {
    step();
    for (const [id,hits] of r._castHits) {
      const at = hits.get(e.id);
      if (at!==undefined && at!==seen.get(id)) { seen.set(id,at); found.push([id,at]); }
    }
  }
  return found;
}
function spaced(hits) {
  assert.ok(hits.length>=1);
  for (let i=1;i<hits.length;i++) assert.ok(hits[i][1]-hits[i-1][1]>=.245,`gap ${hits[i][1]-hits[i-1][1]}`);
}

test('levels 1, 10, 11 and 20 fire 2, 2, 3 and 3 twisters',()=>{
  for (const [level,count] of [[1,2],[10,2],[11,3],[20,3]]) {
    archer([],level);
    castSkill('echo_twister',900,1280);
    assert.equal(twisters().length,count,'level '+level);
    assert.equal(new Set(twisters().map(p=>p.castId)).size,1);
    assert.equal(bowShot(twisters()[0]),false);
  }
});

test('the echo mirrors the outward path, ends at the origin and grows by 40%',()=>{
  archer();
  castSkill('echo_twister',940,1280);
  const shots = twisters(), paths = shots.map(p=>[{x:p.x,y:p.y}]);
  const radii = [];
  while (twisters().length) {
    step();
    shots.forEach((p,i)=>paths[i].push({x:p.x,y:p.y}));
    radii.push(shots[0].pulseRadius);
  }
  const ticks = Math.round(2*ECHO_TWISTER.outTime*TICK_RATE);
  assert.equal(paths[0].length,ticks+1);
  paths.forEach((path,i)=>{
    for (let k=0;k<=ticks;k++) {
      close(path[k].x,path[ticks-k].x,`twister ${i} x at ${k}`);
      close(path[k].y,path[ticks-k].y,`twister ${i} y at ${k}`);
    }
    close(path[ticks].x,640,'end x'); close(path[ticks].y,1280,'end y');
    const a = shots[i].twister.ang;
    const side = path.map(p=>(p.y-1280)*Math.cos(a)-(p.x-640)*Math.sin(a));
    assert.ok(Math.max(...side)>30 && Math.min(...side)<-30,'weaves to both sides');
    assert.ok(Math.max(...side.map(Math.abs))<=45+1e-6);
  });
  close(radii[0],50,'outward radius');
  close(radii.at(-1),70,'echo radius');
});

test('a wall ahead starts the echo early and a cast beside one lasts the minimum time',()=>{
  archer();
  const clear = flight();
  archer();
  for (let y=0;y<40;y++) r.grid[y*r.mapW+13]=0;
  const blocked = flight();
  assert.ok(blocked.reach<200 && blocked.reach>150,String(blocked.reach));
  assert.ok(blocked.time<clear.time);
  close(blocked.path.at(-1).x,640,'returns to its origin');
  assert.ok(blocked.path.every(p=>p.x<13*64),'never enters the wall');

  archer();
  r.player.x = 13*64-3;
  for (let y=0;y<40;y++) r.grid[y*r.mapW+13]=0;
  const beside = enemy(13*64-30,1280), hp = beside.hp;
  const short = flight();
  close(short.time,ECHO_TWISTER.minLife,'minimum lifetime',dt+1e-6);
  assert.ok(beside.hp<hp,'the short twister still hits');
});

test('a side wall flattens the weave without starting the echo',()=>{
  archer();
  r.player.y = 20*64+20;
  for (let x=0;x<40;x++) r.grid[19*r.mapW+x]=0;
  const {path,time} = flight();
  close(time,2*ECHO_TWISTER.outTime,'full lifetime',dt+1e-6);
  assert.ok(path.every(p=>p.y>=20*64),'stays out of the wall');
  for (let i=1;i<path.length;i++) assert.ok(Math.hypot(path[i].x-path[i-1].x,path[i].y-path[i-1].y)<25,'moves smoothly');
});

test('one cast hits an enemy at most every 0.25s, and two casts hit independently',()=>{
  const times = casts => {
    archer(['gmp'],20);
    const boss = enemy(720,1280);
    Object.assign(boss,{isBoss:true,hp:1e12,maxHp:1e12});
    for (let i=0;i<casts;i++) { r.skillCds = {}; castSkill('echo_twister',940,1280); }
    assert.ok(twisters().length>=5*casts);
    assert.equal(new Set(twisters().map(p=>p.castId)).size,casts);
    return castHits(boss,90);
  };
  const one = times(1), two = times(2);
  assert.ok(one.length>=3,String(one.length));
  assert.equal(two.length,2*one.length,'casts do not share hits');
  spaced(one);
});

test('an enemy on the path is hit on the way out and again on the echo',()=>{
  archer();
  const boss = enemy(900,1280);
  Object.assign(boss,{isBoss:true,hp:1e12,maxHp:1e12});
  castSkill('echo_twister',940,1280);
  const start = simulation.time, times = castHits(boss,80).map(([,t])=>t-start);
  assert.ok(times.some(t=>t<=ECHO_TWISTER.outTime),'out '+times);
  assert.ok(times.some(t=>t>ECHO_TWISTER.outTime+.2),'echo '+times);
});

test('hits pull normal enemies, move rares half as far and leave bosses alone',()=>{
  const pulled = extra => {
    archer();
    const e = enemy(640,1320);
    Object.assign(e,{hp:1e12,maxHp:1e12},extra);
    castSkill('echo_twister',940,1280);
    step();
    const v = e.impulse;
    return v ? Math.hypot(v.x,v.y)*v.remaining*Math.sign(-v.y) : 0;
  };
  close(pulled({}),ECHO_TWISTER.pull,'normal');
  close(pulled({rarity:'rare'}),ECHO_TWISTER.pull/2,'rare');
  for (const flag of ['isBoss','isLeagueBoss','isPinnacleBoss']) assert.equal(pulled({[flag]:true}),0,flag);
  const push = {x:9,y:9,remaining:.1};
  archer();
  const e = enemy(640,1320);
  Object.assign(e,{hp:1e12,maxHp:1e12,impulse:push});
  castSkill('echo_twister',940,1280);
  step();
  assert.equal(e.impulse,push,'a running impulse wins');
});

test('projectile speed changes reach and duration changes lifetime',()=>{
  const run = links => { archer(links); return flight(); };
  const base = run([]), fast = run(['faster_projectiles']), slow = run(['slower_projectiles']);
  assert.ok(fast.reach>base.reach && base.reach>slow.reach);
  close(fast.time,base.time,'fast lifetime'); close(slow.time,base.time,'slow lifetime');
  const long = run(['more_duration']), short = run(['less_duration']);
  assert.ok(long.time>base.time && long.reach>base.reach);
  assert.ok(short.time<base.time && short.reach<base.reach);
  const radius = links => { archer(links); castSkill('echo_twister',940,1280); return twisters()[0].pulseRadius; };
  assert.ok(radius(['aoe'])>50);
  assert.ok(radius(['conc'])<50);
});

test('chain and fork supports are rejected, projectile patterns and Returning are accepted',()=>{
  for (const id of ['chain','fork','greater_chain','greater_fork']) assert.equal(isSupportCompatible(SKILLS.echo_twister,id),false,id);
  for (const id of ['lmp','gmp','volley','greater_volley','nova','barrage','return_proj','faster_projectiles','slower_projectiles',
    'more_duration','less_duration','aoe','conc']) assert.equal(isSupportCompatible(SKILLS.echo_twister,id),true,id);
  archer(['nova']);
  castSkill('echo_twister',940,1280);
  assert.ok(twisters().length>=8);
  const near = twisters().map(p=>p.twister.ang);
  assert.equal(new Set(near).size,near.length);
});

test('returning twisters fly to the player and keep the hit limit of their cast',()=>{
  archer(['return_proj','gmp'],20);
  castSkill('echo_twister',940,1280);
  const shots = twisters(), damage = shots[0].dmg, id = shots[0].castId;
  while (!shots[0].returning) step();
  assert.ok(shots.every(p=>p.returning && p.castId===id));
  close(shots[0].dmg,damage*shots[0].returnDamageMult,'reduced damage');
  // Stand away from the origin so all of them cross the same enemy together.
  r.player.x = 1040;
  const boss = enemy(840,1280);
  Object.assign(boss,{isBoss:true,hp:1e12,maxHp:1e12});
  r._castHits = new Map();
  spaced(castHits(boss,60));
  assert.equal(twisters().length,0,'they end at the player');
});

test('Barrage twisters start and end where the player released them',()=>{
  archer(['barrage','gmp'],20);
  castSkill('echo_twister',940,1280);
  const seen = new Map();
  while (twisters().length || r.pendingBarrageShots.length) {
    if (r.pendingBarrageShots.length) r.player.y += 6;
    const known = new Set(r.projectiles);
    const at = r.player.y;
    step();
    for (const p of twisters()) {
      if (!known.has(p)) { assert.equal(p.originY,at); seen.set(p,null); }
      else if (!seen.has(p)) seen.set(p,null);
    }
    for (const p of seen.keys()) seen.set(p,{x:p.x,y:p.y});
  }
  assert.ok(seen.size>=5);
  assert.ok(new Set([...seen.keys()].map(p=>p.originY)).size>=4,'different release points');
  for (const [p,end] of seen) { close(end.x,p.originX,'x'); close(end.y,p.originY,'y'); }
});

test('the oldest twisters end first once the cap is exceeded',()=>{
  archer(['gmp','nova'],20);
  let last;
  for (let i=0;i<8;i++) {
    r.skillCds = {}; r.player.mp = 500;
    castSkill('echo_twister',940,1280);
    last = r._castSeq;
    step();
    assert.ok(twisters().length<=ECHO_TWISTER.cap,String(twisters().length));
  }
  assert.equal(twisters().length,ECHO_TWISTER.cap);
  assert.ok(twisters().some(p=>p.castId===last));
  assert.ok(!twisters().some(p=>p.castId===last-7));
});

test('Split releases an ordinary arrow and the damage estimate ignores extra twisters',()=>{
  archer();
  castSkill('echo_twister',940,1280);
  const e = enemy(700,1280);
  enemy(760,1280);
  splitProjectile(twisters()[0],e,1);
  const copy = r.projectiles.at(-1);
  assert.equal(copy.isEchoTwister,false);
  assert.equal(bowShot(copy),true);
  step();
  const dps = links => { archer(links); return computeSkillMetrics('echo_twister'); };
  const plain = dps([]), volley = dps(['return_proj']);
  close(plain.totalDps,plain.singleDps*ECHO_TWISTER.hitsPerCast,'estimate',1);
  assert.ok(volley.totalDps<=plain.totalDps*1.0001,'Returning adds nothing for a standing player');
});
