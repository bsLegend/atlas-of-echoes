import { test } from 'node:test';
import assert from 'node:assert/strict';
import {load,r,setup,enemy,castSkill,applyDamage,getPlayerStats} from './brandTotemFixture.mjs';

const {applySkillDebuff,damagePlayer} = await load('engine/combat');
const {calculateSkillDamage} = await load('engine/skillDamage');
const {baneStats,curseDotDamage,applyCurse} = await load('engine/curses');
const {resolveAilments} = await load('engine/damagePipeline');
const {computeMonsterDamage} = await load('data/enemyArchetypes');
const {computeSkillCastParams,armorReduction} = await load('state/stats');
const {computeSkillMetrics} = await load('ui/tooltip');
const {update} = await load('engine/update');
const {simulation} = await load('engine/clock');
const {isSupportCompatible} = await load('data/supports');
const {SKILLS} = await load('data/skills');
const near = (a,b,tol=1e-6,msg='') => assert.ok(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),`${msg} ${a} vs ${b}`);
const lost = e => e.maxHp-e.hp;
const dot = (e,id) => r.effects.find(f=>f.type==='skill_dot'&&f.target===e&&f.skillId===id&&f.life>0);
function tick(n) {
  for (let i=0;i<n;i++) simulation.advance(1000/30+1e-6,update,()=>false);
}
/** Player hp lost to one hit without evasion, dodge or the repeated-hit reduction. */
function taken(raw,info={},isDot=false) {
  Object.assign(r.player,{hp:1e9,maxHp:1e9,es:0,recentHitTimer:0});
  damagePlayer(raw,isDot,{dmgType:'phys',...info});
  return 1e9-r.player.hp;
}

test('3: damage over time multipliers for one element raise skills of that element',()=>{
  setup();
  const st={...getPlayerStats(),dotMulti:0};
  const dps=(id,mods={},opts={})=>calculateSkillDamage(r.player,id,{...st,...mods},[],10,opts).totalDmg;
  near(dps('contagion',{chaosDotMulti:50})/dps('contagion'),1.5);
  near(dps('essence_drain',{chaosDotMulti:50},{dot:100})/dps('essence_drain',{},{dot:100}),1.5);
  near(dps('essence_drain',{chaosDotMulti:50}),dps('essence_drain'),1e-6,'hit');
  near(dps('righteous_fire',{fireDotMulti:50})/dps('righteous_fire'),1.5);
  near(dps('vortex',{coldDotMulti:50},{dot:100})/dps('vortex',{},{dot:100}),1.5);
  near(dps('contagion',{fireDotMulti:50}),dps('contagion'),1e-6,'other element');
  near(dps('contagion',{chaosDotMulti:50,dotMulti:50})/dps('contagion'),2,1e-6,'additive');
});

test('4: Added Elemental adds 35% of the hit as fire, reduced by fire resistance only',t=>{
  t.mock.method(Math,'random',()=>.999);
  setup();
  const opts={tier:16,rarity:'normal',archetype:'melee'};
  assert.equal(computeMonsterDamage({...opts,mapStats:{extraElem:'fire'}}),computeMonsterDamage(opts));
  r.mapStats={}; const plain=taken(1000);
  const fire=taken(1000,{dmgType:'fire'});
  r.mapStats={extraElem:'fire'};
  near(taken(1000),plain+.35*fire);
  const selfHit=taken(1000,{source:'Reflect'}), tickHit=taken(1000,{},true);
  r.mapStats={};
  near(selfHit,taken(1000,{source:'Reflect'})); near(tickHit,taken(1000,{},true));
});

test('5: Overload arcs respect energy shield, resistance and invulnerability',t=>{
  t.mock.method(Math,'random',()=>.5);
  const arc=change=>{
    setup();
    const e=enemy(300), n=enemy(320);
    applyDamage(e,5000,'light',[],'fireball',false,false,{light:5000},{shockRing:true});
    assert.ok(e.ailments?.shockEffect>0);
    Object.assign(n,{hp:n.maxHp,ailments:undefined},change);
    applyDamage(e,1000,'light',[],'fireball',true,false,{light:1000});
    return n;
  };
  const plain=lost(arc({}));
  assert.ok(plain>0);
  near(lost(arc({mods:[{id:'elem_resistant'}]}))/plain,.6);
  const shielded=arc({es:500,maxEs:500});
  assert.ok(shielded.es<500,'shield takes damage first');
  assert.equal(lost(arc({tarot:{face:'Chariot'},rest:0})),0,'invulnerable');
});

test('6: Vulnerability on the player raises hits by 25%',t=>{
  t.mock.method(Math,'random',()=>.999);
  setup(); r.mapStats={};
  const plain=taken(1000), cold=taken(1000,{dmgType:'cold'});
  r.player.exileVulnerability=3;
  near(taken(1000)/plain,1.25); near(taken(1000,{dmgType:'cold'}),cold);
  r.player.exileVulnerability=0;
  r.player.strongboxCurse={kind:'vulnerability',label:'',t:9,maxT:10};
  near(taken(1000)/plain,1.25); near(taken(1000,{dmgType:'cold'})/cold,1.25);
  r.player.strongboxCurse=null;
});

/** Manual uses per second of a held skill, and the rate the tooltip promises. */
function rate(id,links,attackSpeed,seconds=20) {
  const hero=setup();
  const st=getPlayerStats();
  hero.equipped.weapon={id:'sword',slot:'weapon',weaponType:'sword_1h',handedness:'1h',rarity:'rare',stats:{attackSpeed}};
  hero.hotbar=[id]; hero.skillKeys=['KeyQ']; hero.unlockedSkills[id]=1;
  hero.skillSupports[id]=links; hero.skillSockets[id]=5;
  Object.assign(r,{skillCharges:{},skillChargeMax:{},skillCdMax:{},mapStats:{}});
  r.player.attackDeadlines={};
  r.keys={KeyQ:true};
  const params=computeSkillCastParams(id,getPlayerStats(),links,1);
  let uses=0;
  const skip=90;
  for (let i=0;i<skip+seconds*30;i++) {
    Object.assign(r.player,{hp:r.player.maxHp,mp:1e6,swingT:0});
    tick(1);
    if (r.player.swingT===.2 && i>=skip) uses++;
  }
  r.keys={};
  return {real:uses/seconds,tooltip:1/params.effectiveCd};
}
test('7: held attacks reach their listed rate between simulation steps',()=>{
  const slow=rate('reave',[],40), fast=rate('reave',[],60);
  near(slow.real,slow.tooltip,.02); near(fast.real,fast.tooltip,.02);
  assert.ok(fast.real>slow.real);
});
test('Second Wind attacks reach their listed rate',()=>{
  for (const speed of [0,100,300]) { const v=rate('cleave',['second_wind'],speed); near(v.real,v.tooltip,.03,'speed '+speed); }
});

test('8: chaos bonuses against enemies also raise Bane and poison',()=>{
  const hero=setup();
  const poison=()=>({instances:[{type:'poison',magnitude:100,remaining:9,maxDuration:9}],scorchEffect:0,combustion:0});
  const measure=()=>{
    const st=getPlayerStats(), e=enemy(300);
    applyCurse(e,'enfeeble',1,st);
    e.bane={dps:100,remaining:9,hexCount:0};
    e.ailments=poison();
    return [curseDotDamage(e,.1,st,[]),resolveAilments(e,.1,false,st)];
  };
  const plain=measure();
  hero.ascendancyId='occultist';
  const ids={25309:1.3,27096:1.2};
  for (const [id,mult] of Object.entries(ids)) {
    hero.allocatedAscendancyNodes=[id];
    assert.ok(getPlayerStats().tree.a(+id),id+' allocated');
    measure().forEach((v,i)=>near(v/plain[i],mult,1e-6,id));
  }
  hero.allocatedAscendancyNodes=[]; hero.ascendancyId=null;
  hero.allocatedNodes=[9535];
  assert.equal(getPlayerStats().tree.v.chaosPen,10);
  measure().forEach((v,i)=>near(v/plain[i],1.1,1e-6,'gambit'));
});

test('9: Efficacy raises Bane like Essence Drain',()=>{
  setup();
  const st=getPlayerStats();
  const bane=links=>baneStats(calculateSkillDamage(r.player,'bane',st,links,10).totalDmg,1,0,st,links).dps;
  const drain=links=>calculateSkillDamage(r.player,'essence_drain',st,links,10,{dot:100}).totalDmg;
  near(bane(['efficacy'])/bane([]),1.5);
  near(bane(['efficacy'])/bane([]),drain(['efficacy'])/drain([]));
});

test('10, 15: a weaker or almost expired debuff never replaces a better one',()=>{
  setup(); const e=enemy();
  applySkillDebuff(e,'contagion','chaos',100,5);
  applySkillDebuff(e,'contagion','chaos',65,5);
  assert.deepEqual([dot(e,'contagion').dmg,dot(e,'contagion').life],[100,5]);
  applySkillDebuff(e,'contagion','chaos',120,2);
  assert.deepEqual([dot(e,'contagion').dmg,dot(e,'contagion').life],[100,5]);
  dot(e,'contagion').life=1;
  applySkillDebuff(e,'contagion','chaos',100,5);
  assert.equal(dot(e,'contagion').life,5);
  assert.equal(r.effects.filter(f=>f.type==='skill_dot').length,1);
});

test('11: Cruelty raises hits but not damage over time',()=>{
  setup();
  const st=getPlayerStats();
  const gain=(id,opts={})=>calculateSkillDamage(r.player,id,st,['cruelty'],10,opts).totalDmg/calculateSkillDamage(r.player,id,st,[],10,opts).totalDmg;
  assert.ok(isSupportCompatible(SKILLS.contagion,'cruelty'));
  near(gain('fireball'),1.18); near(gain('essence_drain'),1.18);
  near(gain('contagion'),1); near(gain('essence_drain',{dot:100}),1); near(gain('bane'),1);
});

test('12: Temporal Chains extends skill debuffs without changing their damage per second',()=>{
  const run=cursed=>{
    setup(); r.mapStats={};
    const e=enemy(); e.maxHp=e.hp=1e9;
    if (cursed) applyCurse(e,'temporal_chains',20,getPlayerStats(),false,60);
    applySkillDebuff(e,'essence_drain','chaos',1000,3);
    let ticks=0;
    while (dot(e,'essence_drain') && ticks<300) { tick(1); ticks++; }
    return {seconds:ticks/30,damage:lost(e)};
  };
  const a=run(false), b=run(true);
  near(b.seconds/a.seconds,1.4,.02); near(b.damage/a.damage,1.4,.02);
});

test('13: Arcane Focus counts Winter Orb stages',t=>{
  t.mock.method(Math,'random',()=>.999);
  const hero=setup(); r.mapStats={};
  hero.allocatedNodes=[42795];
  Object.assign(r.player,{channelTime:1,channelDecayT:.5});
  const channelling=getPlayerStats().tree.channel;
  assert.ok(channelling,'channelling');
  r.winterOrbStages=0; const plain=taken(1000);
  r.winterOrbStages=5; near(taken(1000)/plain,.75);
  r.winterOrbStages=0;
});

test('14: Fork supports replace the innate pierce of Lightning Strike',t=>{
  t.mock.method(Math,'random',()=>.5);
  for (const [links,pierces] of [[[],99],[['fork'],0],[['greater_fork'],0],[['fork','pierce'],3]]) {
    const hero=setup();
    hero.equipped.weapon={id:'sword',slot:'weapon',weaponType:'sword_1h',handedness:'1h',rarity:'rare',stats:{}};
    hero.hotbar=['lightning_strike']; hero.unlockedSkills.lightning_strike=1;
    hero.skillSockets.lightning_strike=5; hero.skillSupports.lightning_strike=links;
    r.player.mp=1e6;
    enemy(340,200);
    castSkill('lightning_strike',600,200);
    assert.ok(r.projectiles.length && r.projectiles.every(p=>p.pierces===pierces),links+' '+r.projectiles[0]?.pierces);
    if (links.length===1) {
      const before=new Set(r.projectiles); tick(12);
      assert.ok(r.projectiles.some(p=>!before.has(p)),'forked');
    }
  }
});

test('self damage uses the same armor reduction as monster hits',()=>{
  const hero=setup();
  hero.equipped.weapon={id:'mace',slot:'weapon',weaponType:'mace_1h',handedness:'1h',rarity:'rare',stats:{armor:5000}};
  hero.hotbar=['bone_shatter']; hero.unlockedSkills.bone_shatter=20;
  const st=getPlayerStats();
  assert.ok(st.armor>=5000);
  Object.assign(r.player,{hp:1e6,maxHp:1e6,mp:1e6,traumaStacks:11});
  castSkill('bone_shatter',260,200);
  const level=computeSkillMetrics('bone_shatter').skLvl;
  const raw=12*(6+(194-6)*(level-1)/19);
  near(1e6-r.player.hp,raw*(1-(armorReduction(st.armor)+st.physDr)/100),.02);
});

test('keystones that stop attack crits also remove them from the tooltip',()=>{
  const hero=setup();
  hero.equipped.weapon={id:'sword',slot:'weapon',weaponType:'sword_1h',handedness:'1h',rarity:'rare',stats:{}};
  assert.ok(computeSkillMetrics('cleave').critChance>0);
  for (const id of [31961,63620]) {
    hero.allocatedNodes=[id];
    assert.equal(computeSkillMetrics('cleave').critChance,0,String(id));
    assert.ok(computeSkillMetrics('fireball').critChance>0,'spells still crit');
  }
});
