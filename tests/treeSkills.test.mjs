import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setup, enemy, load, castSkill, r, getPlayerStats } from './brandTotemFixture.mjs';

const {ascCombat}=await load('engine/ascendancyEffects');
const {tickDevices,detonateMines,destroyDevices,mineAura}=await load('engine/devices');
const {tickWarcry,consumeExertion}=await load('engine/warcries');
const {ASCENDANCIES}=await load('data/ascendancies');
const {PASSIVE_NODES,MASTERY_POOLS}=await load('data/passiveTree');
const {SKILLS}=await load('data/skills');

function build(nodes=[],asc=null,major=null) {
  const hero=setup(nodes);
  if (asc) {
    hero.ascendancyId=asc;
    hero.allocatedAscendancyNodes=[ASCENDANCIES[asc].nodes.find(n=>n.name===major).id];
  }
  hero.level=90;
  r.skillCharges={};
  r.skillChargeMax={};
  r.skillChargeUseLock={};
  for (const id of ['lightning_spire_trap','stormblast_mine','intimidating_cry']) hero.unlockedSkills[id]=1;
  return hero;
}

function mastery(hero,name,text) {
  const n=PASSIVE_NODES.find(n=>n?.name===name);
  hero.allocatedNodes.push(n.id);
  hero.allocatedMasteries[n.id]=MASTERY_POOLS[name].effects.find(e=>e.desc.includes(text)).id;
}

test('Stormblast reserves only while deployed and scales nearby but not distant enemies',()=>{
  const hero=build(['Successive Detonations']);
  const target=enemy(300,200);
  const base=getPlayerStats();
  const cast=castSkill('stormblast_mine',300,200);
  assert.ok(cast);
  const clock=ascCombat();
  assert.equal(getPlayerStats().effectiveMaxMp,base.effectiveMaxMp-cast.manaCost);
  assert.equal(mineAura(target,base),0);
  tickDevices(.25,base);
  assert.equal(mineAura(target,base),.03);
  mastery(hero,'Mine Mastery','increased Damage taken');
  assert.equal(mineAura(target,getPlayerStats()),.05);
  assert.equal(mineAura({x:601,y:200},getPlayerStats()),0);
  detonateMines();
  tickDevices(.1,getPlayerStats());
  assert.ok(target.hp<target.maxHp);
  assert.equal(getPlayerStats().effectiveMaxMp,base.effectiveMaxMp);
  assert.equal(getPlayerStats().critMulti,base.critMulti+4);
  clock.time+=4;
  tickDevices(.1,getPlayerStats());
  assert.equal(getPlayerStats().critMulti,base.critMulti);
});

test('mine destruction, mastery protection, timeout and zone changes release reservation',()=>{
  for (const immune of [false,true]) {
    const hero=build();
    if (immune) mastery(hero,'Mine Mastery','cannot be Damaged');
    const st=getPlayerStats();
    castSkill('stormblast_mine',290,200);
    tickDevices(.6,st);
    destroyDevices({x:290,y:200},20,st);
    assert.equal(ascCombat().devices.length,Number(immune));
    tickDevices(5,st);
    assert.equal(getPlayerStats().effectiveMaxMp,st.effectiveMaxMp);
    r.skillCds={};
    castSkill('stormblast_mine',290,200);
    assert.equal(ascCombat().devices.length,1);
    r.grid=new Uint8Array(1600);
    assert.equal(ascCombat().devices.length,0);
  }
});

test('trigger radius, cooldown uses, enemy-trigger healing and chain reaction are distinct',()=>{
  for (const active of [false,true]) {
    const hero=build(active?['Overprepared','Expeditious Munitions']:[],'saboteur','Chain Reaction');
    mastery(hero,'Trap Mastery','Recover 30 Life');
    const target=enemy(355,200);
    const st=getPlayerStats();
    r.player.hp=1;
    const cast=castSkill('lightning_spire_trap',300,200);
    assert.equal(cast.maxCharges,active?4:3);
    assert.equal(r.skillCharges.lightning_spire_trap,cast.maxCharges-1);
    r.skillChargeUseLock.lightning_spire_trap=0;
    castSkill('lightning_spire_trap',205,200);
    tickDevices(.25,st);
    tickDevices(.05,st);
    assert.equal(ascCombat().trapTimes.length,active?2:0);
    assert.equal(r.player.hp,active?31:1);
    if (!active) assert.equal(target.hp,target.maxHp);
    tickDevices(5,st);
    assert.equal(ascCombat().devices.length,0);
  }
});

test('warcry resolves after windup, taunts and debilitates, and exerts only eligible attacks',()=>{
  const hero=build([],'berserker','War Bringer');
  mastery(hero,'Warcry Mastery','Debilitate');
  const target=enemy();
  target.rarity='rare';
  const base=getPlayerStats(), clock=ascCombat();
  const cast=castSkill('intimidating_cry',300,200);
  tickWarcry(cast.stepCd/2,base);
  assert.equal(clock.cry.exerts,0);
  tickWarcry(cast.stepCd/2,base);
  assert.equal(clock.cry.exerts,4);
  assert.ok(target.tauntedUntil>clock.time);
  assert.equal(target.debilitatedT,1);
  assert.ok(getPlayerStats().speed>base.speed);
  assert.equal(consumeExertion(SKILLS.fireball,base,false),false);
  assert.equal(consumeExertion(SKILLS.cleave,base,true),false);
  assert.equal(consumeExertion(SKILLS.cleave,base,false),true);
  assert.equal(clock.cry.exerts,3);
  clock.time+=4;
  assert.equal(getPlayerStats().speed,base.speed);
});

test('Call to Arms doubles allied duration while withholding self buffs and retaining exerts',()=>{
  build(['Call to Arms'],'chieftain',"Sione, Sun's Roar");
  r.phantasms=[{x:210,y:210}];
  const base=getPlayerStats();
  castSkill('intimidating_cry',300,200);
  tickWarcry(1,base);
  assert.equal(getPlayerStats().speed,base.speed);
  assert.equal(ascCombat().cry.exerts,2);
  assert.equal(r.phantasms[0].cryUntil,5);
  assert.equal(r.phantasms[0].crySpeed,18*1.3);
  r.phantasms=[];
});

test('Inquisitor casts count for eight seconds and Battlemage uses only the main hand',async()=>{
  const {tickAscendancy}=await load('engine/ascendancyEffects');
  const {calculateSkillDamage:damage}=await load('engine/skillDamage');
  const hero=build([],'inquisitor','Instruments of Virtue');
  Object.assign(hero.equipped.weapon,{baseId:'wand',physMin:21,physMax:21});
  hero.equipped.offhand={...hero.equipped.weapon,physMin:300,physMax:300};
  const base=getPlayerStats();
  const spell=st=>damage(r.player,'fireball',st).base.phys;
  const attack=st=>damage(r.player,'cleave',st).totalDmg;
  assert.ok(spell(base)>0);
  hero.equipped.offhand.physMax=800;
  assert.equal(spell(getPlayerStats()),spell(base));
  hero.equipped.offhand.physMax=300;
  castSkill('fireball',300,200,true);
  assert.equal(getPlayerStats().virtue,0);
  for(let i=0;i<4;i++){
    r.skillCds={};
    castSkill('fireball',300,200);
    assert.equal(getPlayerStats().virtue,Math.min(i+1,3));
  }
  assert.ok(Math.abs(attack(getPlayerStats())/attack(base)-1.3)<1e-6);
  tickAscendancy(8,getPlayerStats());
  assert.equal(getPlayerStats().virtue,0);
  hero.allocatedAscendancyNodes=[];
  assert.equal(spell(getPlayerStats()),0);
});

test('Fanaticism charges once per attacking second, excludes triggers and expires after five seconds',async()=>{
  const {tickAscendancy}=await load('engine/ascendancyEffects');
  const {computeSkillCastParams:params}=await load('state/stats');
  const hero=build([],'inquisitor','Instruments of Zeal');
  hero.equipped.weapon.weaponType='sword_1h';
  const base=params('fireball',getPlayerStats());
  for(let i=0;i<4;i++){
    r.skillCds={};
    castSkill('cleave',300,200);
    tickAscendancy(1,getPlayerStats());
    assert.equal(ascCombat().fanatic,(i+1)%4);
  }
  const active=getPlayerStats();
  const cast=params('fireball',active);
  assert.equal(cast.effSpdMult,base.effSpdMult*1.75);
  assert.equal(cast.manaCost,Math.round(base.manaCost*.25));
  assert.ok(cast.aoeMult>base.aoeMult);
  assert.equal(params('fireball',active,[],1,undefined,true).aoeMult,base.aoeMult);
  tickAscendancy(5,active);
  assert.equal(getPlayerStats().fanaticism,false);
});

const {damagePlayer}=await load('engine/combat');
const {recordEnemyHit,retaliationRemaining}=await load('engine/retaliation');
function counterBuild(nodes=[],asc=null,major=null) {
  const hero=build(nodes,asc,major);
  hero.hotbar=['fault_reply','storm_rebuke'];
  hero.equipped.weapon.weaponType='axe_1h';
  for (const id of hero.hotbar) hero.unlockedSkills[id]=1;
  return hero;
}
test('Arsenal counts enemy hits only, requires six instead of a block, consumes a paid use and clears on refund',()=>{
  const hero=counterBuild(['Arsenal of Vengeance']);
  const e=enemy();
  const hit=()=>damagePlayer(1,false,{attacker:e,dmgType:'fire',spell:true});
  damagePlayer(1,true,{attacker:e,dmgType:'fire'});
  damagePlayer(1,false,{dmgType:'fire'});
  for(let i=0;i<5;i++) hit();
  assert.equal(ascCombat().retaliation.hits,5);
  assert.equal(castSkill('fault_reply',300,200),false);
  hit();
  assert.equal(retaliationRemaining('fault_reply'),2);
  const mana=r.player.mp;
  assert.ok(castSkill('fault_reply',300,200));
  assert.ok(r.player.mp<mana && e.hp<e.maxHp);
  assert.equal(retaliationRemaining('fault_reply'),0);
  assert.equal(retaliationRemaining('storm_rebuke'),2);
  ascCombat().time=2;
  assert.equal(castSkill('storm_rebuke',300,200),false);
  hit();
  hero.allocatedNodes=[];
  getPlayerStats();
  assert.equal(ascCombat().retaliation.hits,0);
  for(let i=0;i<6;i++) hit();
  assert.equal(retaliationRemaining('storm_rebuke'),0);
});
test('Measured Retaliation stacks duration, retains a use on a successful roll and applies Debilitate',()=>{
  const hero=counterBuild(['Prepared Response'],'gladiator','Measured Retaliation');
  hero.equipped.offhand={offhandType:'shield',stats:{block:75}};
  hero.equipped.weapon.weaponType='wand_1h';
  mastery(hero,'Retaliation Mastery','Debilitate');
  const e=enemy();
  const original=Math.random;
  try {
    Math.random=()=>.3;
    damagePlayer(1,false,{attacker:e,dmgType:'phys'});
    assert.equal(retaliationRemaining('storm_rebuke'),5.2);
    const cast=castSkill('storm_rebuke',300,200);
    assert.ok(cast);
    assert.ok(e.hp<e.maxHp);
    assert.equal(e.debilitatedT,3);
    assert.equal(r.skillCds.storm_rebuke,cast.stepCd);
    assert.ok(retaliationRemaining('storm_rebuke')>0);
    hero.allocatedAscendancyNodes=[];
    r.skillCds.storm_rebuke=0;
    recordEnemyHit(getPlayerStats(),true);
    assert.equal(retaliationRemaining('storm_rebuke'),2.6);
    assert.ok(castSkill('storm_rebuke',300,200));
    assert.equal(retaliationRemaining('storm_rebuke'),0);
  } finally { Math.random=original; }
});
