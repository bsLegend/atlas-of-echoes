import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, setup, r, enemy, getPlayerStats, applyDamage } from './brandTotemFixture.mjs';

const { HERALD_SKILLS, COC_SPELLS, ARCANIST_BRAND_SPELLS, SKILLS } = await load('data/skills');
const { skillAtLevel } = await load('data/skillLevels');
const { skillBaseCrit, computeSkillDamageBreakdown } = await load('state/stats');
const { heraldKill, updateHeralds, gainVirulence, ashDps } = await load('engine/heralds');
const { applyHitAilments } = await load('engine/ailments');
const { makeItem, rollLoneWalkerAura } = await load('state/items');
const { gemDefinitions } = await load('state/gems');
const { resolveAuras } = await load('state/auras');

function equip(ids, gear={}, level=1) {
  const hero = setup([],gear);
  hero.activeAuras = hero.auraSlots = ids;
  hero.unlockedAuras = Object.fromEntries(ids.map(id=>[id,level]));
  r.crawler = r.storm = undefined;
  return getPlayerStats();
}

function hiveHero(ids=[],gear={}) {
  const hero = setup([],gear);
  hero.equipped.ring1 = makeItem('ring1','unique',80,0,{uniqueId:'lost_unity'});
  hero.activeAuras = hero.auraSlots = ids;
  hero.unlockedAuras = Object.fromEntries(ids.map(id=>[id,1]));
  Object.assign(r.player,{otherworldlyPressure:0,hivePulseTimer:undefined});
  r.crawler = r.storm = undefined;
  return hero;
}
const pulses = () => r.effects.filter(e=>e.type==='hive_pulse').length;

test('Lost Unity grants a level 30 Herald that reserves mana and rewards every Herald',()=>{
  const hero = hiveHero();
  let st = getPlayerStats();
  assert.equal(st.effectiveAuraLevels.herald_of_the_hive,30);
  assert.equal(st.reservedMpPct,25);
  assert.equal(st.heraldMoreDmg,.03);
  const dmg = s=>computeSkillDamageBreakdown('fireball',s).totalDmg;
  assert.ok(Math.abs(dmg(st)/dmg({...st,heraldMoreDmg:0})-1.03)<1e-9);
  hero.activeAuras = hero.auraSlots = ['herald_ash','herald_agony'];
  hero.unlockedAuras = {herald_ash:1,herald_agony:1};
  st = getPlayerStats();
  assert.equal(st.reservedMpPct,75);
  assert.equal(st.heraldMoreDmg,.09);
  hero.equipped.ring2 = structuredClone(hero.equipped.ring1);
  assert.equal(getPlayerStats().reservedMpPct,75);
  hero.equipped.ring1.bricked = hero.equipped.ring2.bricked = true;
  st = getPlayerStats();
  assert.equal(st.heralds.herald_of_the_hive,undefined);
  assert.equal(st.heraldMoreDmg,0);
  assert.equal(resolveAuras(hero,100,null,0,0,{},{id:'herald_of_the_hive',level:30}).auraCosts.herald_of_the_hive.mana,13);
});

test('Herald of the Hive exists only on Lost Unity',t=>{
  assert.ok(!Object.hasOwn(gemDefinitions.aura,'herald_of_the_hive'));
  assert.ok(Object.hasOwn(gemDefinitions.aura,'herald_ice'));
  let n = 0;
  t.mock.method(Math,'random',()=>(n++%100)/100);
  for (let i=0;i<100;i++) assert.notEqual(rollLoneWalkerAura({}).grantedAuraId,'herald_of_the_hive');
});

test('Hive pulses hit with every damage type, never inflict ailments or reflect and ignore spell damage',()=>{
  hiveHero([],{shockChance:100,igniteChance:100,poisonChance:100,bleedChance:100,freezeChance:100});
  const st = getPlayerStats();
  const near = enemy(300,200), far = enemy(340,200);
  near.hp = near.maxHp = far.hp = far.maxHp = 1e7;
  near.reflectPct = 100;
  updateHeralds(1.99,st);
  assert.equal(pulses(),0);
  updateHeralds(.02,st);
  assert.equal(pulses(),1);
  assert.ok(near.hp<near.maxHp);
  assert.equal(far.hp,far.maxHp);
  assert.equal(near.ailments?.instances.length || 0,0);
  assert.equal(r.player.otherworldlyPressure,0);
  assert.equal(r.player.hp,500);
  const hit = s=>computeSkillDamageBreakdown('herald_of_the_hive',s,[],30,{weaponRoll:0});
  const base = hit(st).base;
  assert.deepEqual([base.phys,base.fire,base.cold,base.light,base.chaos],[645,737,664,92,710]);
  assert.equal(hit(st).totalDmg,hit({...st,spellIncrease:500,moreSpellDmg:500}).totalDmg);
});

test('ailments build Otherworldly Pressure, which speeds up pulses and fades faster at high stacks',()=>{
  hiveHero([],{poisonChance:100});
  const st = getPlayerStats(), target = enemy(900,900);
  target.hp = target.maxHp = 1e9;
  const strike = opts=>applyDamage(target,100,'chaos',[],'fireball',false,false,{chaos:100},opts);
  strike();
  assert.equal(r.player.otherworldlyPressure,1);
  strike({fromMinion:true}); strike({fromTotemId:1});
  assert.equal(r.player.otherworldlyPressure,1);
  for (let i=0;i<80;i++) strike();
  assert.equal(r.player.otherworldlyPressure,50);
  const loss = from=>{ r.player.otherworldlyPressure=from; updateHeralds(.01,st); return from-r.player.otherworldlyPressure; };
  assert.ok(Math.abs(loss(50)/.01-6.5)<.02);
  assert.ok(Math.abs(loss(5)/.01-1.1)<.02);
  // Hold 50 stacks for two seconds: six times the base rate.
  r.effects.length = 0;
  r.player.hivePulseTimer = 2;
  for (let i=0;i<60;i++) { r.player.otherworldlyPressure = 50; updateHeralds(1/30,st); }
  assert.ok(pulses()>=5 && pulses()<=6);
  // The decay does not depend on the frame rate.
  r.player.otherworldlyPressure = 40;
  updateHeralds(1,st);
  const whole = r.player.otherworldlyPressure;
  r.player.otherworldlyPressure = 40;
  for (let i=0;i<100;i++) updateHeralds(.01,st);
  assert.ok(Math.abs(whole-r.player.otherworldlyPressure)<1e-9);
  updateHeralds(100,st);
  assert.equal(r.player.otherworldlyPressure,0);
});

test('reservation gems use spell and elemental levels without entering trigger pools',()=>{
  const st = equip(['herald_ice'],{spellLevel:1,elementalLevel:1,coldLevel:1},20);
  assert.equal(st.effectiveAuraLevels.herald_ice,23);
  assert.equal(st.addedAttackColdMin,46);
  assert.equal(st.addedSpellColdMax,70);
  for (const sk of Object.values(HERALD_SKILLS)) {
    assert.equal(sk.res,25);
    assert.ok(sk.tags.includes('Spell') && sk.tags.includes('Herald'));
    assert.ok(![...COC_SPELLS,...ARCANIST_BRAND_SPELLS].some(g=>g.id===sk.id));
  }
});

test('both flat buffs use the receiving attack or spell effectiveness',()=>{
  const st = equip(['herald_ice','herald_thunder']);
  for (const id of ['cleave','fireball']) {
    const hit = computeSkillDamageBreakdown(id,st,[],1,{weaponRoll:0});
    assert.equal(hit.base.cold,4*SKILLS[id].addedDmgEff);
    assert.equal(hit.base.light,2*SKILLS[id].addedDmgEff);
  }
});

test('Ice shatters only frozen kills, ignores spell and attack scaling and cannot reflect',()=>{
  const st = equip(['herald_ice']);
  const sk = st.heralds.herald_ice;
  assert.equal(skillBaseCrit(sk,st),0);
  assert.equal(skillBaseCrit(sk,{...st,spellCritPct:400,attackCrit:25}),0);
  assert.equal(skillBaseCrit(sk,{...st,secondaryCrit:2}),2);
  const hit = s=>computeSkillDamageBreakdown(sk.id,s).totalDmg;
  assert.equal(hit(st),hit({...st,spellIncrease:500,moreSpellDmg:500,attackIncrease:500,spellCritPct:500}));
  assert.ok(hit({...st,coldDmgPct:100})>hit(st));
  const target = enemy();
  target.reflectPct = 100;
  const corpse = {x:250,y:200,ailments:{chillEffect:.3}};
  heraldKill(corpse,st);
  assert.equal(target.hp,target.maxHp);
  corpse.ailments.isFrozen = true;
  heraldKill(corpse,st);
  assert.ok(target.hp<target.maxHp);
  assert.equal(r.player.hp,500);
});

test('Thunder delivers 24 quarter-second bolts and cannot shock even on a guaranteed shock roll',()=>{
  const st = equip(['herald_thunder'],{shockChance:100});
  const target = enemy();
  heraldKill({ailments:{shockEffect:.2}},st);
  updateHeralds(.249,st);
  assert.equal(target.hp,target.maxHp);
  updateHeralds(.001,st);
  assert.ok(target.hp<target.maxHp);
  updateHeralds(5.75,st);
  assert.equal(r.effects.filter(e=>e.type==='beam').length,24);
  assert.equal(r.storm,undefined);
  assert.ok(!target.ailments.shockEffect);
  const added = applyHitAilments({enemy:target,stats:st,hit:{light:1e6},base:{light:1e6},isCrit:true,cannotShock:true});
  assert.ok(!added.some(i=>i.type==='shock'));
});

test('Ash uses uncapped overkill and only burning and DoT modifiers',()=>{
  for (const [level,extra,more] of [[1,15,0],[20,20,38],[21,21,40]]) {
    const st = equip(['herald_ash'],{},level);
    assert.equal(st.physAsExtraFire,extra);
    assert.equal(st.heralds.herald_ash.moreBurnPct,more);
    assert.equal(ashDps({...st,fireDmgPct:500,moreSpellDmg:500},400),100*(1+more/100));
    const target = enemy();
    heraldKill({x:260,y:200,_lastOverkill:400,maxHp:5},st);
    assert.equal(target.ashBurn,4);
    assert.equal(target.ashBurnDps,ashDps(st,400));
  }
  assert.equal(skillAtLevel(HERALD_SKILLS.herald_ash,40).physAsExtraFire,25);
});

test('player poisons summon one Crawler with capped, decaying Virulence and three attacks',()=>{
  const st = equip(['herald_agony'],{poisonChance:100});
  assert.equal(st.poisonChance,120);
  const poison = stats=>applyHitAilments({enemy:{maxHp:100},stats,base:{phys:100},hit:{phys:100}}).find(i=>i.type==='poison').magnitude;
  assert.ok(Math.abs(poison(st)/poison({...st,morePoisonDmg:0})-1.1)<1e-8);
  const target = enemy(230);
  applyDamage(target,20,'phys',[],'cleave');
  assert.equal(r.crawler.stacks,1);
  for (let i=0;i<50;i++) gainVirulence(st.heralds.herald_agony);
  assert.equal(r.crawler.stacks,40);
  const hp = target.hp;
  updateHeralds(.01,st);
  assert.ok(target.hp<hp);
  updateHeralds(.6,st);
  updateHeralds(.6,st);
  assert.equal(r.projectiles.length,2);
  assert.ok(r.projectiles[1].flight);
  for (const pr of r.projectiles) assert.equal(pr.dmgMap.chaos,pr.dmg*.4);
  updateHeralds(20,st);
  assert.equal(r.crawler,undefined);
});

test('The Cataclysm can reward a level 21 Herald and XP cannot raise it',async t=>{
  const {exchangeCard} = await load('state/divination');
  const {migrateGems,grantGemXp,createGem} = await load('state/gems');
  const hero = setup();
  r.mode = 'hideout';
  r.modalOpen = 'navali';
  t.after(()=>{r.modalOpen=null;});
  hero.divinationCards = {cataclysm:13};
  t.mock.method(Math,'random',()=>.99999);
  assert.ok(exchangeCard('cataclysm').received);
  const reward = hero.gemInventory.at(-1);
  assert.equal(reward.kind,'aura');
  assert.ok(HERALD_SKILLS[reward.gemId]);
  migrateGems(hero);
  assert.equal(hero.gemInventory.find(g=>g.id===reward.id).level,21);
  const capped = createGem('aura','herald_ice',20);
  hero.equippedAuraGems = {herald_ice:{active:capped},[reward.gemId]:{active:reward}};
  hero.auraSlots = ['herald_ice',reward.gemId];
  grantGemXp(hero,1e12);
  assert.equal(capped.level,20);
  assert.equal(reward.level,21);
});

test('Ash takes overkill from the killing hit, even on a triggered skill',()=>{
  const st = equip(['herald_ash'],{dotDamage:20,burnDmgPct:30,dotMulti:20});
  const victim = enemy(240);
  victim.hp = 5;
  const nearby = enemy(270);
  applyDamage(victim,1000,'fire',[],'fireball',false,true);
  assert.ok(victim.dead && victim._lastOverkill>0);
  assert.equal(nearby.ashBurnDps,ashDps(st,victim._lastOverkill));
  assert.equal(ashDps(st,400),180);
});
