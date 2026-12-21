import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, setup, r, enemy, getPlayerStats, applyDamage } from './brandTotemFixture.mjs';

const { HERALD_SKILLS, COC_SPELLS, ARCANIST_BRAND_SPELLS, SKILLS } = await load('data/skills');
const { skillAtLevel } = await load('data/skillLevels');
const { skillBaseCrit, computeSkillDamageBreakdown } = await load('state/stats');
const { heraldKill, updateHeralds, gainVirulence, ashDps } = await load('engine/heralds');
const { applyHitAilments } = await load('engine/ailments');

function equip(ids, gear={}, level=1) {
  const hero = setup([],gear);
  hero.activeAuras = hero.auraSlots = ids;
  hero.unlockedAuras = Object.fromEntries(ids.map(id=>[id,level]));
  r.crawler = r.storm = undefined;
  return getPlayerStats();
}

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
