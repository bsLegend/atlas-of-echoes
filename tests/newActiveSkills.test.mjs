import {test} from 'node:test';
import assert from 'node:assert/strict';
import {load,r,setup,enemy,castSkill,getPlayerStats,applyDamage,killEnemy} from './brandTotemFixture.mjs';

const {SKILLS,COC_SPELLS,ARCANIST_BRAND_SPELLS,gearSkillLevel}=await load('data/skills');
const {skillAtLevel}=await load('data/skillLevels');
const {calculateSkillDamage}=await load('engine/skillDamage');
const {brandInterval,updateBrands}=await load('engine/brands');
const {applySkillDebuff}=await load('engine/combat');
const {computeSkillMetrics}=await load('ui/tooltip');
const {simulation}=await load('engine/clock');
const wand='power_siphon_of_the_archmage', brand='penance_brand_of_dissipation';
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);
const dot=(target,id='contagion')=>r.effects.find(f=>f.target===target && f.skillId===id);

test('new gems use one base speed increase and the correct level curves',()=>{
  close(SKILLS[wand].attackSpeedMult,187.5);
  close(SKILLS[brand].castTimeSec,.6);
  close(SKILLS.contagion.castTimeSec,.48);
  assert.deepEqual(SKILLS[wand].requiredWeaponTypes,['wand_1h']);
  assert.equal(gearSkillLevel(SKILLS[wand],{gear:{elementalLevel:1,lightLevel:1}}),2);
  assert.deepEqual([1,5,6,11,16,20,21].map(l=>skillAtLevel(SKILLS[wand],l).proj),[4,4,5,6,7,7,8]);
  assert.ok(COC_SPELLS.includes(SKILLS[brand]));
  assert.ok(!ARCANIST_BRAND_SPELLS.includes(SKILLS[brand]));
  assert.equal(SKILLS.contagion.range,105);
  assert.equal(skillAtLevel(SKILLS.contagion,20,20).range,145);
  assert.equal(skillAtLevel(SKILLS.contagion,20).dot,336.5);
});

test('Archmage uses maximum Mana before effectiveness, quality and Arcane Might',()=>{
  setup();
  const st={...getPlayerStats(),maxMp:1000,effectiveMaxMp:10,rawFlatDmg:0,weapon:null};
  const damage=(l,quality=0,mods={})=>calculateSkillDamage(r.player,wand,{...st,...mods},[],l,{quality});
  close(damage(1).base.light,90);
  close(damage(20).base.light,144);
  close(damage(20,20).base.light,162);
  close(damage(1,0,{spellIncrease:100}).totalDmg,damage(1,0,{attackIncrease:st.attackIncrease+150}).totalDmg);
});

test('Archmage aims once per target, culls and grants charges without extra crit scaling',t=>{
  setup([],{extraProj:1});
  castSkill(wand,400,200);
  assert.equal(r.projectiles.length,0);
  r.skillCds[wand]=0;
  for(let i=0;i<7;i++) enemy(300,120+i*30);
  castSkill(wand,400,200);
  assert.equal(r.projectiles.length,5);
  assert.equal(new Set(r.projectiles.map(p=>p.vy)).size,5);
  const [a,b]=r.enemies;
  a.exileSummon=true;
  a.hp=a.maxHp*.09;
  applyDamage(a,10,'light',[],wand);
  assert.ok(a.dead);
  assert.equal(r.player.charges.power,1);
  b.rarity='rare';
  t.mock.method(Math,'random',()=>.19);
  applyDamage(b,10,'light',[],wand);
  assert.equal(b.siphonUntil,simulation.time+.5);
  assert.equal(r.player.charges.power,2);
  assert.equal(computeSkillMetrics(wand).critMulti,getPlayerStats().critMulti);
});

test('Dissipation pulses at capped Energy, grows in radius, and resets on recall',t=>{
  t.mock.method(Math,'random',()=>.5);
  setup();
  const host=enemy(), outer=enemy(500);
  const st=getPlayerStats();
  const hit=calculateSkillDamage(r.player,brand,st);
  close(hit.base.light,hit.base.phys);
  close(brandInterval(brand,{atkSpd:60,actionOnlySpeed:10,castSpeedBonus:50,actionSpeed:2},[]),.5);
  close(brandInterval(brand,{brandActivationFreqPct:80},['swiftbrand']),1/(1.4*1.2));
  castSkill(brand,300,200);
  updateBrands(.01);
  assert.equal(host.penanceEnergy,1);
  const first=host.maxHp-host.hp;
  assert.ok(first>0);
  assert.equal(outer.hp,outer.maxHp);
  host.penanceEnergy=19;
  for(let i=0;i<2;i++){
    const hp=host.hp;
    updateBrands(1);
    close(hp-host.hp,first*4.8);
    assert.equal(host.penanceEnergy,20);
    assert.equal(r.brands[0].attachedEnemyId,host.id);
  }
  assert.ok(outer.hp<outer.maxHp);
  castSkill('brand_recall',300,200);
  assert.equal(host.penanceEnergy,0);
});

test('two Dissipation brands share Energy and either expiry clears it',()=>{
  setup(['Runebinder']);
  const host=enemy();
  castSkill(brand,300,200);
  r.skillCds[brand]=0;
  castSkill(brand,300,200);
  updateBrands(.01);
  assert.equal(host.penanceEnergy,2);
  r.brands[0].attachedRemaining=.01;
  updateBrands(.02);
  assert.equal(host.penanceEnergy,0);
  assert.equal(r.brands.length,1);
});

test('Contagion scales with spell damage, ignoring area damage and crit',()=>{
  setup();
  const st=getPlayerStats();
  const d=(mods={},links=[])=>calculateSkillDamage(r.player,'contagion',{...st,...mods},links).totalDmg;
  close(d({gear:{...st.gear,areaDamage:500}},['aoe','conc','annihilation']),d());
  assert.ok(d({spellIncrease:100})>d());
  assert.ok(d({moreSpellDmg:100})>d());
  assert.equal(computeSkillMetrics('contagion').critChance,0);
});

test('Contagion spreads only itself and Essence Drain with independent remaining lifetimes',()=>{
  setup([],{aoe:50});
  const a=enemy(400), b=enemy(510), c=enemy(620);
  castSkill('contagion',300,200);
  assert.equal(a.hp,a.maxHp);
  assert.equal(dot(a).life,5);
  assert.equal(dot(b),undefined);
  dot(a).life=2.5;
  applySkillDebuff(a,'essence_drain','chaos',100,1.8);
  applySkillDebuff(a,'soulrend','chaos',50,1);
  a.exileSummon=b.exileSummon=true;
  killEnemy(a);
  assert.equal(dot(b).life,2.5);
  assert.equal(dot(b,'essence_drain').life,1.8);
  assert.equal(dot(b,'essence_drain').dmg,100);
  assert.equal(dot(b,'soulrend'),undefined);
  assert.equal(dot(c),undefined);
  dot(b,'essence_drain').life=0;
  killEnemy(b);
  assert.equal(dot(c).life,2.5);
  assert.equal(dot(c,'essence_drain'),undefined);
});

test('a live Essence Drain projectile and a lethal DoT tick spread both debuffs',async()=>{
  const {update}=await load('engine/update');
  const hero=setup();
  hero.hotbar=['essence_drain','contagion'];
  r.keys={};
  const a=enemy(340), b=enemy(410);
  a.exileSummon=true;
  castSkill('essence_drain',340,200);
  for(let i=0;i<12;i++) update(1/60);
  assert.ok(dot(a,'essence_drain'));
  castSkill('contagion',280,200);
  assert.equal(dot(b),undefined);
  a.hp=.01;
  for(let i=0;i<15 && !a.dead;i++) update(1/60);
  assert.ok(a.dead);
  assert.ok(dot(b).life>0 && dot(b).life<5);
  assert.ok(dot(b,'essence_drain').life>0 && dot(b,'essence_drain').life<3.8);
});
