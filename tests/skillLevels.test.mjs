import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, setup, r, enemy, castSkill } from './brandTotemFixture.mjs';

const { SKILLS, gearSkillLevel } = await load('data/skills');
const { skillAtLevel, evalSpellFlat, evalLinear } = await load('data/skillLevels');
const { calculateSkillDamage } = await load('engine/skillDamage');
const { computeSkillCastParams } = await load('state/stats');
const { computeSkillMetrics } = await load('ui/tooltip');
const { update } = await load('engine/update');
const gem = (id,l)=>skillAtLevel(SKILLS[id],l);
const close = (a,b)=>assert.ok(Math.abs(a-b)<1e-8, a+' vs '+b);

test('all 77 active skill curves stay finite through level 40 without mutating level one',()=>{
  const skills = Object.values(SKILLS).filter(sk=>skillAtLevel(sk,2)!==sk);
  assert.equal(skills.length,77);
  for (const sk of skills) {
    const original = structuredClone(sk);
    let last = 0;
    for (let l=1;l<=40;l++) {
      const current = skillAtLevel(sk,l);
      assert.ok(Number.isInteger(current.mana) && current.mana>=0,sk.id);
      assert.ok(Number.isFinite(current.addedDmgEff),sk.id);
      const power = current.baseDmg ?? current.dot ?? current.dmg;
      assert.ok(power>=last,sk.id+' level '+l);
      last = power;
    }
    assert.deepEqual(sk,original);
  }
  close(evalLinear(179,511,21),511+332/19);
  const flat = l=>evalSpellFlat({lv1:1,lv20:200,post20Step:.12},l);
  close(flat(30)/flat(29),1.12);
  close(flat(31)/flat(30),1.06);
});

test('Righteous Fire uses only the life and shield pools and boosts other spells',()=>{
  setup();
  const p = {maxHp:500,maxEs:200};
  const st = {rawFlatDmg:500,gear:{fireSpell:300}};
  close(calculateSkillDamage(p,'righteous_fire',st,[],20).totalDmg,490);
  const hero = setup();
  hero.unlockedSkills.righteous_fire = 20;
  const before = computeSkillMetrics('fireball').avgHit;
  castSkill('righteous_fire',300,200);
  assert.equal(r.player.mp,500);
  close(r.skillCds.righteous_fire,.3);
  close(computeSkillMetrics('fireball').avgHit,before*1.39);
  r.player.rfActive = false;
});

test('Phase Run consumes Frenzy and converts to a brief melee buff; Phase Dash teleports with phasing',()=>{
  const hero = setup();
  hero.equipped.weapon.weaponType='axe_1h';
  r.player.charges.frenzy=2;
  r.movementGlobalCooldown=0;
  r.player.phaseDashT=0;
  r.player.phaseRunT=0;
  r.player.phaseMeleeT=0;
  castSkill('phase_run',300,200);
  assert.equal(r.player.charges.frenzy,0);
  assert.equal(r.player.x,200);
  assert.equal(r.movementGlobalCooldown,0);
  close(r.player.phaseRunT,5.4);
  castSkill('cleave',300,200);
  close(r.player.phaseRunT,0);
  close(r.player.phaseMeleeT,.6);

  r.player.charges.frenzy=2;
  r.movementGlobalCooldown=0;
  r.skillCds={};
  castSkill('phase_dash',600,200);
  assert.equal(r.player.x,480);
  assert.equal(r.player.charges.frenzy,2);
  close(r.player.phaseDashT,2.0);
  assert.ok(r.movementGlobalCooldown>0);
  castSkill('cleave',600,200);
  close(r.player.phaseDashT,2.0);
});

test('Soul charges modify only Soul Scythe and scale its mana cost',()=>{
  setup();
  r.player.soulCharges = 0;
  const start = computeSkillMetrics('soul_vortex');
  const other = computeSkillMetrics('fireball');
  r.player.soulCharges = 5;
  const end = computeSkillMetrics('soul_vortex');
  close(end.avgHit,start.avgHit*1.75);
  close(end.manaCost,start.manaCost*2);
  close(computeSkillMetrics('fireball').avgHit,other.avgHit);
  r.player.soulCharges = 0;
});

test('exact rows, sparse anchors and gear levels drive mana and damage previews',()=>{
  for (const [id,l,cost,min,max] of [
    ['arc',11,21,58,327],['arc',31,35,564,3196],['blade_vortex',22,17,174,262],
    ['frost_orb',30,32,778,1167],['frost_orb',40,35,1364,2046],['winter_orb',35,5,875,1313],
    ['meteor',40,26,11592,17387],['fireball',21,21,2126,3190],['ball_lightning',24,31,51,961]
  ]) {
    const sk = gem(id,l);
    assert.deepEqual([sk.mana,sk.baseMin,sk.baseMax],[cost,min,max]);
  }
  const hero = setup([],{spellLevel:1});
  hero.unlockedSkills.arc = 20;
  const m = computeSkillMetrics('arc');
  assert.deepEqual([m.skLvl,m.manaCost,m.sk.baseDmg,m.sk.chains],[21,30,730.5,8]);
  assert.equal(gearSkillLevel(SKILLS.glacial_cascade,{gear:{physicalLevel:1,elementalLevel:2,projectileLevel:5}}),3);
  assert.equal(gearSkillLevel(SKILLS.rain_of_arrows,{gear:{projectileLevel:2}}),2);
});

test('spell effectiveness applies only to added damage and attack conversion includes weapon rolls',()=>{
  const damage = (id,st,l=20)=>calculateSkillDamage({},id,st,[],l).base;
  const weapon = {physMin:90,physMax:110};
  close(damage('fireball',{weapon,gear:{fireSpell:10}}).fire,2354+48);
  close(damage('meteor',{}).fire,2450);
  close(gem('meteor',20).addedDmgEff,5.2);
  const st = {weapon,rawFlatDmg:0};
  close(damage('lightning_arrow',st).light,88.5);
  close(damage('frost_shot',st).cold,120);
  close(damage('toxic_rain',st).chaos,43.8);
  close(damage('hammer_of_gods',st).phys,144);
  close(damage('bone_shatter',st).phys,338+198);
  close(damage('glacial_cascade',{conv:{physToFire:100}}).cold,427.5);
  close(gem('toxic_rain',20).dot/gem('toxic_rain',1).dot,18);
});

test('25% faster bases preserve individual attack rates and stack with weapon and global speed',()=>{
  setup();
  for (const [id,oldRate] of Object.entries({tornado_shot:.8,split_arrow:1.1,earthquake:.75,blade_flurry:1.6,scourge_arrow:.95})) {
    const rate=oldRate*1.25;
    close(gem(id,20).attackSpeedMult,rate*100);
    const params=computeSkillCastParams(id,{weapon:{baseAps:1.5},attackSpeedBonus:20},[],20);
    close(params.stepCd,1/(rate*1.5*1.2));
  }
});

test('25% faster spell casting preserves instant skills, cooldowns and brand activation intervals',()=>{
  setup();
  for (const [id,oldTime] of Object.entries({fireball:.75,arc:.6,incinerate:.25,storm_brand:.75,flammability:.5,cold_snap:.6})) {
    const params=computeSkillCastParams(id,{castSpeedBonus:50},[],20);
    close(params.stepCd,oldTime/1.25/1.5);
  }
  close(SKILLS.storm_brand.interval,.5);
  close(computeSkillCastParams('cold_snap',{},[]).effectiveCd,3);
  close(computeSkillCastParams('vortex',{},[]).stepCd,0);
  close(computeSkillCastParams('righteous_fire',{},[]).effectiveCd,.3);
});

test('travel recovery, weapon attack time and levelled projectile counts',()=>{
  setup();
  const params = id=>computeSkillCastParams(id,{weapon:{baseAps:2}},[],20);
  close(params('leap_slam').effectiveCd,.75);
  close(params('brand_recall').effectiveCd,4/1.57);
  close(params('flame_dash').effectiveCd,.5/1.19);
  assert.equal(params('flame_dash').maxCharges,3);
  close(params('whirlwind').effectiveCd,.75);
  assert.deepEqual(['split_arrow','spark','skeletal_volley','ethereal_knives','freezing_pulse','winter_orb'].map(id=>gem(id,20).proj),[9,8,6,15,1,2]);
});

test('Glacial Cascade schedules four bursts and Frost Orb emits 31 plus 8 shards',()=>{
  setup();
  castSkill('glacial_cascade',600,200);
  const waves = r.effects.filter(e=>e.type==='ground_wave');
  assert.equal(waves.length,4);
  close(waves[3].dmg,3*waves[0].dmg);
  close(waves[3].r,2*waves[0].r);
  assert.equal(r.projectiles.length,0);
  castSkill('frost_orb',600,200);
  const orb = r.projectiles[0];
  const seen = new Set();
  for (let i=0;i<120 && r.projectiles.includes(orb);i++) {
    update(1/30);
    for (const pr of r.projectiles) if (pr.frostShard) seen.add(pr);
  }
  assert.equal(seen.size,39);
});

test('Soulrend pierces and keeps dealing damage after its hit',()=>{
  setup();
  const e = enemy();
  castSkill('soulrend',300,200);
  for (let i=0;i<10;i++) update(1/30);
  const after = e.hp;
  assert.ok(after<e.maxHp);
  assert.ok(r.projectiles.some(pr=>pr.skillId==='soulrend'));
  for (let i=0;i<12;i++) update(1/30);
  assert.ok(e.hp<after);
});
