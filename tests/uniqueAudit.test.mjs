import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { load, setup, r, enemy, castSkill, applyDamage, getPlayerStats as stats } from './brandTotemFixture.mjs';

const { makeItem, uniqueAffixes } = await load('state/items');
const { damagePlayer } = await load('engine/combat');
const { applyCurse } = await load('engine/curses');
const { spread } = await load('engine/ailments');
const { ascCombat, tickAscendancy } = await load('engine/ascendancyEffects');
const { tickPassives } = await load('engine/passiveCombat');
const { resetPassiveEvents, remaining } = await load('engine/passiveEvents');
const { computeSkillDamageBreakdown } = await load('state/stats');
let hero, roll;
const p = r.player;
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);
beforeEach(t=>{
  roll=.5;
  t.mock.method(Math,'random',()=>roll);
  hero=setup();
  resetPassiveEvents();
  Object.assign(p,{es:0,maxEs:0,chargeGenCd:0,recentHitTimer:0,adrenalineT:0,uniqueCooldowns:{},esDelay:0});
  r.monsterLevel=1;
});
function wear(uniqueId) {
  const item=makeItem(null,'unique',80,0,{uniqueId});
  hero.equipped[item.slot]=item;
  return item.stats;
}
function inflict(e,type) {
  spread(e,[{type,magnitude:1,remaining:5,maxDuration:5}]);
}
function hit(e,skill=null) {
  const hp=e.hp;
  applyDamage(e,100,'phys',[],skill);
  return hp-e.hp;
}

test('Sire of Shards spaces the entire Fireball volley around a circle',()=>{
  const {extraProj}=wear('sire_shards');
  castSkill('fireball',350,200);
  assert.equal(r.projectiles.length,1+extraProj);
  const angles=r.projectiles.map(q=>Math.atan2(q.vy,q.vx)).sort((a,b)=>a-b);
  angles.slice(1).forEach((a,i)=>near(a-angles[i],2*Math.PI/angles.length));
});

test('Soul Tether sends only excess instant and delayed leech to ES',()=>{
  wear('soul_tether');
  p.maxEs=100; p.hp=499;
  hero.equipped.weapon.stats.leech=10;
  hit(enemy());
  const overflow=stats().leech*.22-1;
  near(p.es,overflow);
  hero.ascendancyId='slayer';
  ascCombat().leech=[{duration:2,dps:5}];
  tickAscendancy(1,stats());
  near(p.es,overflow+5*stats().lifeRecovery);
});

test('Southbound prevents an unfrozen hit kill but allows frozen kills and DoT',()=>{
  wear('southbound');
  const e=enemy(), frozen=enemy();
  e.hp=frozen.hp=5;
  inflict(frozen,'freeze');
  hit(e); hit(frozen);
  assert.equal(e.hp,1);
  assert.ok(frozen.dead);
  applyDamage(e,10,'fire',[],null,false,false,null,{isDot:true});
  assert.ok(e.dead);
});

test('Tanu Ahi rolls for both four-second buffs on leech or incoming hits',()=>{
  wear('tanu_ahi');
  hero.equipped.weapon.stats.leech=2;
  roll=.10; hit(enemy()); assert.equal(p.adrenalineT,0);
  roll=.09; hit(enemy()); assert.equal(p.adrenalineT,4);
  p.adrenalineT=0;
  // Pass the evasion roll, trigger the buff and select Onslaught.
  const rolls=[.99,.09,.75];
  Math.random.mock.mockImplementation(()=>rolls.shift()??.5);
  damagePlayer(20);
  assert.equal(remaining('uniqueOnslaught'),4);
});

test('The Restless Ward scales regeneration and movement with separate charges',()=>{
  wear('restless_ward');
  const base=stats();
  Object.assign(p.charges,{end:2,frenzy:3});
  near(stats().hpRegen-base.hpRegen,40);
  near(stats().speed/base.speed,1.18);
});

test("Thief's Torment grants its roll once per attack target only",()=>{
  const {lifeOnHit}=wear('praxis_rep');
  hero.equipped.weapon.stats.leech=-1; // Cancel innate leech to isolate life on hit.
  p.hp=100;
  hit(enemy(),'fireball'); hit(enemy());
  assert.equal(p.hp,100);
  hit(enemy(),'cleave'); hit(enemy(),'cleave');
  assert.equal(p.hp,100+2*lifeOnHit);
});

test("Veruso's Battering Rams increase melee damage only",()=>{
  wear('veruso');
  const damage=id=>computeSkillDamageBreakdown(id,stats(),[],1).totalDmg;
  const spell=damage('fireball'), melee=damage('cleave');
  p.charges.end=3;
  assert.equal(stats().gear.meleeDamage,12);
  assert.ok(damage('cleave')>melee);
  near(damage('fireball'),spell);
});

test("Volkuur's Guidance enables poison from each pure element",()=>{
  hero.equipped.weapon.stats.poisonChance=100;
  function poison(elem) {
    const e=enemy();
    applyDamage(e,100,elem);
    return e.ailments?.poisonStacks||0;
  }
  assert.equal(poison('fire'),0);
  wear('volkuur');
  for(const elem of ['fire','cold','light']) assert.equal(poison(elem),1);
});

test("Wilma's Requital copies equipment and passive cast speed",()=>{
  hero=setup(['Cast speed'],{castSpeed:-3});
  const base=stats().gear.attackSpeed||0;
  const {castSpeed}=wear('wilma_requital');
  assert.ok(stats().gear.castSpeed>castSpeed-3);
  near(stats().gear.attackSpeed-base,stats().gear.castSpeed);
});

test('Windscream keeps two hexes on the same enemy',()=>{
  wear('windscream');
  const e=enemy();
  for(const id of ['despair','flammability']) applyCurse(e,id,1,stats());
  assert.equal(e.curses.length,2);
});

test("Asphyxia's Wrath converts physical damage and spreads hexes on both kinds of shatter",()=>{
  wear('asphyxia_wrath');
  assert.equal(stats().conv.physToCold,40);
  for(const combo of [true,false]){
    const x=combo?300:700;
    const e=enemy(x), close=enemy(x+50), far=enemy(x+200);
    applyCurse(e,'despair',7,stats(),false,6);
    inflict(e,'freeze');
    if(!combo) e.hp=1;
    applyDamage(e,100,'phys',[],null,combo);
    assert.deepEqual(close.curses.map(c=>[c.id,c.level,c.duration]),[['despair',7,6]]);
    assert.ok(!far.curses?.length);
  }
});

test("Asphyxia's Wrath transfers a frozen victim's mark to only one enemy",()=>{
  wear('asphyxia_wrath');
  const e=enemy(), targets=[enemy(320),enemy(340)];
  applyCurse(e,'assassins_mark',3,stats());
  inflict(e,'freeze');
  e.hp=1;
  hit(e);
  assert.equal(targets.filter(t=>t.curses?.some(c=>c.id==='assassins_mark')).length,1);
});

test('Bated Breath shortens the recharge wait after damage',()=>{
  const {esRecharge}=wear('bated_breath');
  damagePlayer(20);
  near(p.esDelay,3/(1+esRecharge/100));
});

test('Belt of the Deceiver intimidates even on the first nearby hit',()=>{
  wear('belt_deceiver');
  near(hit(enemy(300))/hit(enemy(600)),1.1);
});

test('Carnage Heart activates its damage increase through its physical leech',()=>{
  hero.equipped.weapon.stats.leech=-1;
  wear('carnage_heart');
  const base=stats().dmgPct;
  hit(enemy());
  near(stats().dmgPct-base,40);
});

test("Gang's Momentum increases damage against ignited targets",()=>{
  wear('gang_momentum');
  const e=enemy();
  inflict(e,'ignite');
  near(hit(e)/hit(enemy()),1.3);
});

test('Mindspiral recoups ten percent of hit loss over four seconds and ignores DoT',()=>{
  wear('mind_spiral');
  p.mp=0;
  damagePlayer(50,true);
  const before=p.hp;
  damagePlayer(100);
  const loss=before-p.hp;
  assert.ok(loss>0);
  for (let i=1;i<=5;i++) {
    tickPassives(1,stats(),()=>{});
    near(p.mp,loss*.025*Math.min(i,4));
  }
});

test('Rainbowstride blocks spells at its rolled chance and leaves attacks alone',()=>{
  const {spellBlock}=wear('rainbowstride');
  roll=(spellBlock-.1)/100;
  damagePlayer(50,false,{spell:true});
  assert.equal(p.hp,500);
  damagePlayer(50);
  assert.ok(p.hp<500);
});

test("Rat's Nest has no special line and applies its ordinary rolls",()=>{
  const base=stats();
  const item=wear('rat_nest'), st=stats();
  assert.deepEqual(uniqueAffixes(hero.equipped.helm).lines,[]);
  near(st.attackCrit-base.attackCrit,item.attackCrit);
  near(st.gear.attackSpeed,item.attackSpeed);
  near(st.iir-base.iir,item.iir);
  near(st.speed/base.speed,1+item.moveSpeed/100);
  assert.ok(st.eva>base.eva);
});

test('Terminus Est grants frenzy on consecutive critical strikes',()=>{
  wear('terminus_est');
  hit(enemy(),'cleave'); assert.equal(p.charges.frenzy,0);
  roll=.001;
  hit(enemy(),'cleave'); hit(enemy(),'cleave');
  assert.equal(p.charges.frenzy,2);
});

test('The Magnate doubles hits below a 15 percent roll starting at 200 strength',()=>{
  wear('magnate');
  hero.equipped.weapon.stats.str=199-stats().str;
  roll=.14;
  const normal=hit(enemy());
  hero.equipped.weapon.stats.str++;
  near(hit(enemy()),2*normal);
  roll=.15;
  assert.ok(hit(enemy())<normal*1.1);
});

test("Ungil's Harmony adds 300 percent global crit and removes extra crit damage",()=>{
  wear('ungil_harmony');
  assert.equal(stats().globalCritPct,300);
  roll=.001;
  near(hit(enemy()),100*(.9+.2*roll));
});

test("Victario's Charity grants frenzy independently per hit and power on kill",()=>{
  const {frenzyOnHit,powerOnKill}=wear('victario_charity');
  roll=frenzyOnHit/100; hit(enemy());
  assert.equal(p.charges.frenzy,0);
  roll-=.001; hit(enemy()); hit(enemy());
  assert.equal(p.charges.frenzy,2);
  roll=(powerOnKill-.1)/100;
  const e=enemy(); e.hp=1; hit(e);
  assert.equal(p.charges.power,1);
});

test('rolled effect lines agree with actual low rolls and rerolls',()=>{
  for (const [id,keys] of Object.entries({praxis_rep:['lifeOnHit'],bated_breath:['esRecharge'],
    rainbowstride:['spellBlock'],victario_charity:['frenzyOnHit','powerOnKill']})) {
    roll=.01;
    const it=makeItem(null,'unique',80,0,{uniqueId:id});
    for (const i of [0,1]) {
      if(i) for(const key of keys) it.stats[key]=it.rollRanges[key][1];
      assert.deepEqual(uniqueAffixes(it).lines.map(line=>Number(line.match(/\d+/)[0])),keys.map(k=>it.stats[k]));
    }
  }
});
