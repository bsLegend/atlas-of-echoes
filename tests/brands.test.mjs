import { test } from 'node:test';
import assert from 'node:assert/strict';
import {load,r,setup,enemy,castSkill,getPlayerStats} from './brandTotemFixture.mjs';

const {updateBrands,brandInterval,attachmentRange,canLinkBrand} = await load('engine/brands');
const {calculateSkillDamage} = await load('engine/skillDamage');
const cast = (id,x=300) => { r.skillCds[id]=0; return castSkill(id,x,200); };

test('cap replaces oldest detached first, timers are independent and attachment ignores AoE',()=>{
  setup([], {aoe:100});
  const e = enemy();
  cast('storm_brand');
  updateBrands(0.1);
  const first = r.brands[0];
  assert.equal(first.attachedEnemyId,e.id);
  cast('storm_brand',500);
  cast('storm_brand',600);
  updateBrands(0.5);
  assert.equal(first.detachedRemaining,5.9);
  assert.equal(first.attachedRemaining,4.5);
  assert.equal(attachmentRange(getPlayerStats()),180);
  cast('penance_brand',700);
  assert.deepEqual(r.brands.map(b=>b.x),[300,600,700]);
  e.dead=true;
  updateBrands(0.1);
  assert.equal(first.attachedEnemyId,null);
  assert.equal(first.attachedRemaining,4.5);
  assert.ok(first.detachedRemaining<5.9);
});

test('Runebinder shares Penance energy and detonates only one brand at 20',()=>{
  setup(['Runebinder']);
  const e=enemy();
  cast('penance_brand'); cast('penance_brand');
  updateBrands(0.01);
  assert.equal(e.penanceEnergy,2);
  assert.equal(r.brands[0].attachedRemaining,Infinity);
  for(let i=0;i<9;i++) updateBrands(0.1);
  assert.equal(e.penanceEnergy,0);
  assert.equal(r.brands.length,1);
  assert.ok(e.hp<e.maxHp);
  updateBrands(0.1);
  cast('brand_recall');
  assert.equal(e.penanceEnergy,0);
  const bd=calculateSkillDamage(r.player,'penance_brand',getPlayerStats());
  assert.equal(bd.dmgMap.light,bd.dmgMap.phys);
});

test('Storm beams, one attachment, Recall cost, forced activation and no duration refresh',t=>{
  t.mock.method(Math,'random',()=>.5);
  setup(['Resolute Technique']);
  const e=enemy(200);
  cast('storm_brand',200); cast('storm_brand',200);
  updateBrands(0.1);
  assert.deepEqual(r.brands.map(b=>b.attachedEnemyId),[1,null]);
  assert.equal(r.effects.filter(f=>f.type==='beam').length,1);
  const hit=e.maxHp-e.hp, before=e.hp;
  const mp=r.player.mp;
  r.player.swingT=0;
  cast('brand_recall');
  assert.ok(Math.abs(mp-r.player.mp-10.2)<1e-6);
  assert.equal(r.player.swingT,0);
  assert.equal(r.brands[0].detachedRemaining,5.9);
  assert.equal(r.brands[0].recalledRangeBonusPct,25);
  assert.ok(before-e.hp>0);
  assert.ok(hit>(before-e.hp)/2);
});

test('Arcane links cycle with reduced damage, area and flight range',t=>{
  t.mock.method(Math,'random',()=>.5);
  const hero=setup();
  hero.brandTriggers.arcanist_brand=['fireball','ice_nova'];
  assert.equal(canLinkBrand('winter_orb'),false);
  assert.equal(canLinkBrand('storm_brand'),false);
  enemy(); const far=enemy(450);
  cast('arcanist_brand');
  updateBrands(0.1);
  assert.equal(r.projectiles[0].maxDist,290);
  assert.equal(r.projectiles[0].proxyHit.brandedMoreMult,1.4);
  const normal=calculateSkillDamage(r.player,'fireball',getPlayerStats());
  assert.ok(Math.abs(r.projectiles[0].dmg/normal.totalDmg-0.4)<1e-6);
  updateBrands(1);
  assert.equal(r.brands[0].arcanistSeqIndex,2);
  assert.equal(far.hp,far.maxHp);
});

test('Armageddon falls on the original location after exactly 0.55s',()=>{
  setup();
  const e=enemy();
  cast('armageddon_brand');
  updateBrands(0.01); updateBrands(0.54);
  assert.equal(e.hp,e.maxHp);
  updateBrands(0.01);
  assert.ok(e.hp<e.maxHp);
});

test('only increased cast speed and explicit frequency modifiers speed activation',()=>{
  const st={atkSpd:25,castSpeedBonus:75,actionSpeed:0.4};
  assert.equal(brandInterval('storm_brand',st,['spell_echo']),0.25);
  assert.equal(brandInterval('storm_brand',st,['swiftbrand']),0.25/1.40);
  const hero=setup();
  hero.skillSupports.storm_brand=['spell_echo'];
  cast('storm_brand');
  assert.equal(r.pendingEchoCasts.length,1);
});

test('Recall still moves a brand without enough mana to activate it, and clears shared energy',()=>{
  setup();
  const e=enemy(300);
  cast('penance_brand');
  updateBrands(0.1);
  assert.equal(e.penanceEnergy,1);
  cast('armageddon_brand');
  r.player.mp=7;
  cast('brand_recall');
  assert.equal(e.penanceEnergy,0);
  assert.equal(r.player.mp,0);
  assert.equal(r.brandMeteors.length,0);
  assert.ok(r.brands.every(b=>b.x===200 && b.anchorX===200));
});

test('legacy saves and ordered Arcanist links survive migration',async()=>{
  const {migrateSave}=await load('state/save');
  const hero=setup();
  delete hero.brandTriggers;
  const migrated=migrateSave(hero);
  assert.deepEqual(migrated.brandTriggers.arcanist_brand,[]);
  migrated.brandTriggers.arcanist_brand=['arc','fireball','arc','storm_brand'];
  assert.deepEqual(migrateSave(migrated).brandTriggers.arcanist_brand,['arc','fireball','arc']);
});

test('brand jump preserves attached time, respects its cooldown and stops after refund',()=>{
  const save=setup(['Brand Mastery']);
  save.allocatedMasteries={[save.allocatedNodes[0]]:'20630'};
  const a=enemy(), b=enemy(340);
  cast('storm_brand');
  updateBrands(.01);
  const brand=r.brands[0];
  assert.equal(brand.attachedEnemyId,b.id);
  brand.activationTimer=0;
  updateBrands(.2);
  assert.equal(brand.attachedEnemyId,b.id);
  brand.activationTimer=0;
  updateBrands(.1);
  assert.equal(brand.attachedEnemyId,a.id);
  assert.ok(Math.abs(brand.attachedRemaining-(brand.attachedMax-.3))<1e-8);
  save.allocatedMasteries={};
  brand.activationTimer=0;
  updateBrands(.4);
  assert.equal(brand.attachedEnemyId,a.id);
});

test('attached duration mastery expands Armageddon impact only from halfway through',()=>{
  const save=setup(['Brand Mastery']);
  save.allocatedMasteries={[save.allocatedNodes[0]]:'5907'};
  enemy();
  cast('armageddon_brand');
  updateBrands(.01);
  const b=r.brands[0], radius=r.brandMeteors[0].radius;
  b.attachedRemaining=b.attachedMax/2;
  b.activationTimer=0;
  updateBrands(.01);
  assert.ok(r.brandMeteors.at(-1).radius>radius);
  save.allocatedMasteries={};
  b.activationTimer=0;
  updateBrands(.01);
  assert.equal(r.brandMeteors.at(-1).radius,radius);
});
