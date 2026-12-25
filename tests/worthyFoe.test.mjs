import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, load, r, getPlayerStats } from './brandTotemFixture.mjs';

const { killEvents } = await load('engine/passiveCombat');
const { simulation } = await load('engine/clock');
const { calculateSkillDamage } = await load('engine/skillDamage');
const { buildHudBuffs } = await load('ui/hud');
const { resetSupportEffects } = await load('state/store');

function advance(seconds) {
  for (let i=0; i<10*seconds; i++) simulation.advance(100,()=>{},()=>false);
}
const kill = (rarity,props={}) => killEvents(getPlayerStats(),{rarity,...props},false);
const buff = () => buildHudBuffs(r.player,getPlayerStats()).find(b=>b.key==='trophies');

test('Worthy Foe rewards elite kills, compounds attack damage and refreshes at cap',()=>{
  const hero=setup([],{armor:100,eva:100,physFlat:100});
  hero.ascendancyId='champion';
  hero.allocatedAscendancyNodes=['0','6982'];
  kill('rare');
  hero.allocatedAscendancyNodes.push('56967');
  kill('normal');
  kill('magic');
  kill('unique',{isDummy:true});
  const base=getPlayerStats();
  assert.equal(base.tree.trophies,0);
  kill('rare');
  assert.equal(buff().stacks,'1/10');
  kill('unique');
  assert.equal(buff().stacks,'2/10');
  for(let i=0;i<8;i++) kill('rare');
  advance(29);
  assert.equal(buff().duration,'1s');
  kill('normal',{isBoss:true});
  assert.equal(buff().duration,'30s');
  assert.equal(buff().stacks,'10/10');
  advance(1);
  const capped=getPlayerStats();
  assert.equal(capped.attackSpeedBonus-base.attackSpeedBonus,20);
  assert.equal(capped.speed/base.speed,1.2);
  assert.equal(capped.tree.v.armorPct-base.tree.v.armorPct,40);
  assert.equal(capped.tree.v.evaPct-base.tree.v.evaPct,40);
  const damage=(id,st)=>calculateSkillDamage(r.player,id,st).totalDmg;
  assert.ok(Math.abs(damage('cleave',capped)/damage('cleave',base)-1.03**10)<1e-8);
  assert.equal(damage('fireball',capped),damage('fireball',base));
  advance(29);
  assert.equal(buff(),undefined);
  kill('rare');
  assert.equal(buff().stacks,'1/10');
  resetSupportEffects();
  assert.equal(buff(),undefined);
});
