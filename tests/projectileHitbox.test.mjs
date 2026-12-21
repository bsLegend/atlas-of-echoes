import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setup,load,r,enemy,castSkill} from './brandTotemFixture.mjs';

const {update} = await load('engine/update');
const {TICK_RATE} = await load('engine/clock');
const {projectileContacts,rebuildSpatial} = await load('engine/spatial');
const dt = 1/TICK_RATE;

function arrow(extra={}) {
  const shot = {x:200,y:200,vx:2853,vy:0,life:1,hitSet:new Set(),skillId:'split_arrow',
    dmg:100,elem:'phys',supps:[],pierces:0,...extra};
  r.projectiles.push(shot);
  return shot;
}

test('fast arrows pierce in contact order even when the last step expires',()=>{
  setup();
  const far=enemy(289), middle=enemy(258), near=enemy(228);
  const shot=arrow({pierces:1,life:dt});
  update(dt);
  assert.deepEqual([...shot.hitSet],[near.id,middle.id]);
  assert.equal(far.hp,far.maxHp);
  assert.equal(r.projectiles.length,0);
});

test('sweep accounts for body size, previous hits, and finite range',()=>{
  setup();
  const boss=enemy(310,241);
  boss.r=38;
  const miss=enemy(310,227);
  miss.r=15;
  const seen=enemy(290);
  enemy(360);
  rebuildSpatial();
  const contacts=projectileContacts(200,200,330,200,26,new Set([seen.id]));
  assert.deepEqual(contacts.map(c=>c.target.id),[boss.id]);
});

test('Frost Shot checks the final outbound and returning segments once each',()=>{
  setup();
  const target=enemy(245);
  const shot=arrow({skillId:'frost_shot',pierces:3,canReturn:true,life:dt});
  update(dt);
  assert.ok(shot.returning);
  assert.ok(target.hp<target.maxHp);
  update(dt);
  assert.ok(shot.hitSet.has(target.id));
  assert.equal(r.projectiles.length,0);
});

test('a one-tile wall stops the sweep after targets on the near side',()=>{
  setup();
  const before=enemy(240), behind=enemy(330);
  r.grid[3*r.mapW+4]=0;
  const shot=arrow({vx:4500,pierces:3});
  update(dt);
  assert.deepEqual([...shot.hitSet],[before.id]);
  assert.equal(behind.hp,behind.maxHp);
  assert.equal(r.projectiles.length,0);
});

test('even Tornado Shot fans hit the aimed endpoint before releasing secondaries',()=>{
  const hero=setup([],{extraProj:1});
  Object.assign(hero.equipped.weapon,{weaponType:'bow',handedness:'2h'});
  hero.unlockedSkills.tornado_shot=17;
  hero.skillSupports.tornado_shot=['lmp'];
  const target=enemy(720);
  castSkill('tornado_shot',720,200);
  const count=r.projectiles.length;
  assert.ok(count>0 && count%2===0, String(count));
  const aimed=r.projectiles.find(p=>p.vy===0);
  assert.ok(aimed);
  for(let i=0;i<30 && r.projectiles.includes(aimed);i++) update(dt);
  assert.ok(aimed.hitSet.has(target.id));
  const children=r.projectiles.filter(p=>p.isTornadoSecondary && Math.abs(p.x-720)<1e-6);
  assert.equal(children.length,3);
  update(dt);
  assert.equal(children.filter(p=>p.hitSet.has(target.id)).length,1);
});
