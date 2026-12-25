import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, setup, r, enemy, castSkill } from './brandTotemFixture.mjs';

const { bladeInterval, updateBladeVortex: tick } = await load('engine/bladeVortex');
const { clearBladeVortex } = await load('state/store');
const { calculateSkillDamage } = await load('engine/skillDamage');
const { computeSkillMetrics } = await load('ui/tooltip');
const { changeActive, createGem } = await load('state/gems');
const id = 'blade_vortex';
const close = (a,b) => assert.ok(Math.abs(a-b) < 1e-8, a+' vs '+b);

function start(links = [], stats = {}) {
  const hero = setup([],stats);
  clearBladeVortex();
  r.player.unleashSeals = 3;
  hero.hotbar[0] = id;
  hero.equippedGems[id] = {active:createGem('active',id),supports:[]};
  hero.skillSupports[id] = links;
  hero.skillSockets[id] = 5;
  return hero;
}

function cast() {
  r.skillCds[id] = 0;
  assert.ok(castSkill(id,300,200));
}

test('twelve staggered casts keep the ten freshest blades',()=>{
  start();
  for(let i=0;i<12;i++) { tick(0.1); cast(); }
  assert.equal(r.player.bvBlades.length,10);
  r.player.bvBlades.forEach((v,i)=>close(v,3.1+i*0.1));
});

test('blades expire independently and unequipping clears the vortex',()=>{
  start();
  cast(); tick(1); cast(); tick(3);
  assert.deepEqual(r.player.bvBlades,[1]);
  tick(1);
  assert.equal(r.player.bvHitTimer,0);
  cast();
  assert.equal(changeActive(0,null),'');
  assert.equal(r.player.bvBlades.length,0);
  assert.equal(r.player.bvHitTimer,0);
});

test('delayed pulses follow the player, respect the boundary and retain fractional time',()=>{
  start();
  const inside = enemy(400), outside = enemy(413);
  cast();
  assert.equal(r.projectiles.length,0);
  close(r.player.bvHitTimer,0.6/1.3);
  r.player.x = 300;
  tick(0.461);
  assert.equal(inside.hp,inside.maxHp);
  tick(0.001);
  assert.ok(inside.hp < inside.maxHp);
  assert.equal(outside.hp,outside.maxHp);
  for(let i=1;i<10;i++) cast();
  close(bladeInterval(10),0.15);
  tick(r.player.bvHitTimer+0.32);
  close(r.player.bvHitTimer,0.13);
});

test('ten blades multiply hits and converted ailment bases by four with 30% added damage',()=>{
  const stats = {gear:{physFlat:10,fireSpell:20}, conv:{physToLight:50}};
  const damage = n => calculateSkillDamage({bvBlades:Array(n)},id,stats);
  close(damage(0).totalDmg,4+3+6);
  close(damage(10).totalDmg,4*damage(0).totalDmg);
  close(damage(10).base.light,14);
  close(damage(10).base.fire,24);
});

test('Unleash and Echo add blades once, quality affects pulses and the sheet always previews ten',()=>{
  const hero = start(['unleash','spell_echo','more_duration'],{aoe:44});
  hero.equippedGems[id].active.quality = 20;
  const before = computeSkillMetrics(id);
  cast();
  assert.equal(r.player.bvBlades.length,5);
  assert.equal(r.pendingEchoCasts.length,0);
  assert.equal(r.player.unleashSeals,0);
  close(r.player.bvHitTimer,0.6/2.75);
  close(r.player.bvBlades[0],5.8);
  close(r.player.bvRadius,132*1.1);
  const m = computeSkillMetrics(id);
  close(m.vortex.rate,2.75/0.6);
  close(m.totalDps,m.avgHit*7.5);
  close(m.totalDps,before.totalDps);
  close(m.critChance,10);
});

test('spell and duration links work while projectile and melee links are rejected',async()=>{
  start();
  const { SKILLS } = await load('data/skills');
  const { isSupportCompatible } = await load('data/supports');
  for(const key of ['brutality','fire','conv_p2l','poison','unbound_ailments','crit','critical_damage',
    'controlled_destruction','hypothermia','empower','aoe','more_duration','unleash','spell_echo']) {
    assert.ok(isSupportCompatible(SKILLS[id],key),key);
  }
  for(const key of ['gmp','chain','fork','pierce','return_proj','multistrike','melee_splash']) {
    assert.equal(isSupportCompatible(SKILLS[id],key),false,key);
  }
  const base = computeSkillMetrics(id);
  const controlled = computeSkillMetrics(id,['controlled_destruction']);
  close(controlled.critChance,base.critChance*0.2);
  close(controlled.dmgMap.phys,base.dmgMap.phys*1.36);
  close(computeSkillMetrics(id,['critical_damage']).critMulti,base.critMulti+80);
});

test('level scaling preserves flat damage effectiveness, cast speed only changes ramp time',()=>{
  start([], {castSpeed:100});
  close(computeSkillMetrics(id).effectiveCd,0.2);
  close(computeSkillMetrics(id).vortex.maxRate,1/0.15);
  const hit = gear => calculateSkillDamage({},id,{gear},[],20).totalDmg;
  close(hit({physFlat:100})-hit({}),30);
});
