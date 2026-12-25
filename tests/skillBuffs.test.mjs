import { test } from 'node:test';
import assert from 'node:assert/strict';
import {load,r,setup,enemy,castSkill,applyDamage,killEnemy,getPlayerStats} from './brandTotemFixture.mjs';

const {applySkillDebuff} = await load('engine/combat');
const {addBlades,updateBladeVortex,bladeRadius} = await load('engine/bladeVortex');
const {spread:spreadAilments} = await load('engine/ailments');
const {computeSkillCastParams} = await load('state/stats');
const {SKILLS} = await load('data/skills');
const {SUPPORT_GEMS,isSupportCompatible} = await load('data/supports');
const close = (a,b,msg) => assert.ok(Math.abs(a-b)<1e-6*Math.max(1,Math.abs(b)),`${msg || ''} ${a} vs ${b}`);
const dot = (e,id='contagion') => r.effects.find(f=>f.type==='skill_dot'&&f.target===e&&f.skillId===id&&f.life>0);
const lost = e => e.maxHp-e.hp;
const ascend = (hero,...ids) => { hero.ascendancyId='hierophant'; hero.allocatedAscendancyNodes=ids.map(String); };
const totems = n => { r.totems=Array.from({length:n},(_,i)=>({id:i+1,x:200,y:200,hp:100,maxHp:100,supps:[],life:9})); };

test('Spell Totem emerges in 0.4 s with 25% less cast speed; other totems are unchanged',()=>{
  const g=SUPPORT_GEMS;
  assert.equal(g.spell_totem.totemEmergeTime,.4);
  assert.equal(g.spell_totem.moreCastSpeed,.75);
  assert.match(g.spell_totem.desc,/25% less cast speed/);
  assert.notEqual(g.ballista_totem.totemEmergeTime,.4);
});

test('Pursuit of Faith gives only totem skills 20% increased area',()=>{
  const hero=setup();
  const area=(id,links)=>computeSkillCastParams(id,getPlayerStats(),links,1).aoeMult;
  const before=[area('fireball',['spell_totem']),area('fireball',[])];
  ascend(hero,1105);
  close(area('fireball',['spell_totem']),before[0]+.2);
  close(area('fireball',[]),before[1]);
  ascend(hero);
  close(area('fireball',['spell_totem']),before[0]);
});

test('Ritual of Awakening gives totem hits 4% penetration per totem up to 20%',t=>{
  t.mock.method(Math,'random',()=>.5);
  const hero=setup();
  const hit=(n,opts)=>{
    r.enemies=[]; totems(n);
    const e=enemy(300); e.res={fire:50};e.fireRes=50;e.resist={fire:50};
    applyDamage(e,1000,'fire',[],'fireball',false,true,{fire:1000},opts);
    return lost(e);
  };
  ascend(hero,34434);
  const pen=n=>getPlayerStats(totems(n)).tree.v.totemElemPen||0;
  assert.deepEqual([0,1,3,5,8].map(pen),[0,4,12,20,20]);
  const base=hit(0,{fromTotemId:1});
  assert.ok(hit(3,{fromTotemId:1})>base);
  assert.ok(hit(5,{fromTotemId:1})>hit(3,{fromTotemId:1}));
  close(hit(8,{fromTotemId:1}),hit(5,{fromTotemId:1}));
  close(hit(5,{}),hit(0,{}),'own hits');
  ascend(hero);
  close(hit(5,{fromTotemId:1}),hit(0,{fromTotemId:1}),'refunded');
});

test('chain and fork supports are rejected only by Ball Lightning',()=>{
  for(const id of ['chain','fork','greater_chain','greater_fork']) {
    assert.equal(isSupportCompatible(SKILLS.ball_lightning,id),false,id);
    assert.equal(isSupportCompatible(SKILLS.fireball,id),true,id);
  }
  assert.equal(isSupportCompatible(SKILLS.ball_lightning,'gmp'),true);
});

test('Arc deals 20% more per remaining chain and Overloads onto five others like Ball Lightning, other skills onto two',t=>{
  t.mock.method(Math,'random',()=>.5);
  setup();
  const arc=(chains,id='arc')=>{
    r.enemies=[]; const e=enemy(300);
    applyDamage(e,100,'light',[],id,false,true,{light:100},{remainingChains:chains});
    return lost(e);
  };
  close(arc(3)/arc(0),1.6);
  close(arc(3,'fireball'),arc(0,'fireball'));
  const overloaded=id=>{
    r.enemies=[];
    const e=enemy(300);
    const near=Array.from({length:8},(_,i)=>enemy(310+i*5));
    applyDamage(e,5000,'light',[],id,false,false,{light:5000},{shockRing:true});
    assert.ok(e.ailments?.shockEffect>0,'primed');
    near.forEach(n=>{n.hp=n.maxHp;});
    applyDamage(e,100,'light',[],id,true,false,{light:100});
    return near.filter(n=>n.hp<n.maxHp).length;
  };
  assert.equal(overloaded('arc'),5);
  assert.equal(overloaded('ball_lightning'),5);
  assert.equal(overloaded('fireball'),2);
});

test('Shaper of Storms raises the weakest shock to 25% and only while allocated',t=>{
  t.mock.method(Math,'random',()=>.001);
  const hero=setup();
  const shock=()=>{
    r.enemies=[]; const e=enemy(300);
    applyDamage(e,2000,'light',[],'arc',false,true,{light:2000});
    return e.ailments?.shockEffect||0;
  };
  assert.ok(shock()<.25);
  hero.ascendancyId='elementalist'; hero.allocatedAscendancyNodes=['27038'];
  close(shock(),.25);
  hero.allocatedAscendancyNodes=[];
  assert.ok(shock()<.25);
});

test('spread debuffs last at least 2 s but never beyond their full duration',()=>{
  const spread=(life,full)=>{
    setup();
    const a=enemy(400), b=enemy(450);
    applySkillDebuff(a,'contagion','chaos',10,full,undefined,105);
    applySkillDebuff(a,'essence_drain','chaos',100,full);
    dot(a).life=dot(a,'essence_drain').life=life;
    a.exileSummon=true;
    killEnemy(a);
    assert.equal(dot(b,'essence_drain').dmg,100);
    return [dot(b).life,dot(b,'essence_drain').life];
  };
  assert.deepEqual(spread(.3,5),[2,2]);
  assert.deepEqual(spread(3,5),[3,3]);
  assert.deepEqual(spread(.3,1.5),[1.5,1.5]);
});

test('a chain of spreads keeps the original full duration as its cap',()=>{
  setup();
  const a=enemy(400), b=enemy(480), c=enemy(560);
  applySkillDebuff(a,'contagion','chaos',10,1.5,undefined,105);
  a.exileSummon=b.exileSummon=true;
  dot(a).life=.1; killEnemy(a);
  dot(b).life=.1; killEnemy(b);
  assert.equal(dot(c).life,1.5);
  assert.equal(r.effects.filter(f=>f.type==='skill_dot'&&f.target===c).length,1);
});

test('Essence Drain recovers 0.8% of its damage',async()=>{
  const {update}=await load('engine/update');
  const recovered=dps=>{
    setup(); r.keys={};
    applySkillDebuff(enemy(900),'essence_drain','chaos',dps,3.8);
    r.player.hp=100;
    for(let i=0;i<30;i++) update(1/60);
    return r.player.hp-100;
  };
  const base=recovered(0);
  // 2000 damage per second for half a second; the last tick may still be pending.
  const gained=recovered(2000)-base;
  assert.ok(gained>8*.8&&gained<=8*1.05,'recovered '+gained);
});

test('Blade Vortex grows 2% per blade up to 20% and shrinks as blades expire',()=>{
  setup();
  const params=computeSkillCastParams('blade_vortex',getPlayerStats(),[],1);
  const add=()=>addBlades(params,1,1,true);
  r.player.bvBlades=[];
  add(); close(r.player.bvRadius,110*1.02);
  for(let i=0;i<4;i++) add();
  close(r.player.bvRadius,110*1.1);
  for(let i=0;i<9;i++) add();
  close(r.player.bvRadius,110*1.2);
  close(bladeRadius(1,1,50),132);
  r.player.bvBlades.splice(0,7);
  updateBladeVortex(.001);
  close(r.player.bvRadius,110*1.06);
});

test('Brutality kills explode for 3% of maximum life, without chaining or Shattering',t=>{
  t.mock.method(Math,'random',()=>.5);
  const run=(links,opts={},prepare=()=>{})=>{
    setup();
    const a=enemy(400), b=enemy(460), far=enemy(540);
    a.hp=1; b.maxHp=b.hp=1e6; prepare(a,b,far);
    applyDamage(a,1000,'phys',links,'cleave',true,true,{phys:1000},opts);
    assert.ok(a.dead);
    return {a,b,far};
  };
  assert.equal(lost(run([]).b),0,'without the support');
  assert.equal(lost(run(['brutality'],{isDot:true}).b),0,'damage over time');
  const {b,far}=run(['brutality']);
  assert.ok(lost(b)>=3000*.85&&lost(b)<=3000*1.15,`explosion ${lost(b)}`);
  assert.equal(lost(far),0,'outside the 110 radius');
  // The burst kills b, which must not explode onto the enemy next to it.
  const chained=run(['brutality'],{},(a,b)=>{ b.hp=1; });
  assert.ok(chained.b.dead);
  assert.equal(lost(chained.far),0);
  // A frozen neighbour is hit by the burst, but does not Shatter.
  const frozen=run(['brutality'],{},(a,b)=>{ spreadAilments(b,[{type:'freeze',magnitude:1,remaining:2,maxDuration:2}]); assert.ok(b.ailments.isFrozen); });
  assert.ok(lost(frozen.b)>0);
  assert.equal(lost(frozen.far),0);
});

test('Burning Damage explodes burning kills for 3% of maximum life as Fire, but never hits',async t=>{
  t.mock.method(Math,'random',()=>.5);
  const {update}=await load('engine/update');
  // Damage over time may tick for a frame, so allow a small tolerance.
  const boom=e=>lost(e)>=3000*.85&&lost(e)<=3000*1.15;
  const pack=()=>{
    const hero=setup(); r.keys={};
    const a=enemy(400), b=enemy(460), far=enemy(540);
    a.hp=1; b.maxHp=b.hp=1e6;
    return {hero,a,b,far};
  };
  const hit=(links,elem)=>{
    const {a,b}=pack();
    applyDamage(a,1000,elem,links,'fireball',true,true,{[elem]:1000});
    assert.ok(a.dead);
    return lost(b);
  };
  assert.equal(hit(['burning_damage'],'fire'),0,'hits');
  assert.equal(hit(['burning_damage'],'phys'),0,'physical hits');

  const ignite=links=>{
    const {a,b,far}=pack();
    a.hp=a.maxHp;
    applyDamage(a,1000,'fire',links,'fireball',false,true,{fire:1000},{});
    spreadAilments(a,[{type:'bleed',magnitude:0,remaining:1,maxDuration:1}]);
    if(!a.ailments.isIgnited) return {a,b,far};
    a.hp=.01;
    update(1/60);
    return {a,b,far};
  };
  const igniteChance=SUPPORT_GEMS.burning_damage.igniteChancePct;
  SUPPORT_GEMS.burning_damage.igniteChancePct=100;
  try {
    const {a,b,far}=ignite(['burning_damage']);
    assert.ok(a.dead,'ignite kills');
    assert.ok(boom(b),'explosion '+lost(b));
    assert.equal(lost(far),0,'outside the 110 radius');
  } finally { SUPPORT_GEMS.burning_damage.igniteChancePct=igniteChance; }

  const burn=links=>{
    const {hero,a,b}=pack();
    a.x=300; b.x=390;
    hero.unlockedSkills.righteous_fire=1;
    hero.skillSockets.righteous_fire=2; hero.skillSupports.righteous_fire=links;
    Object.assign(r.player,{rfActive:true,rfTick:0});
    update(1/60);
    r.player.rfActive=false;
    assert.ok(a.dead,'burn kills');
    return {b};
  };
  const plain=lost(burn([]).b), brutal=lost(burn(['brutality']).b), burning=lost(burn(['burning_damage']).b);
  assert.ok(brutal<=plain,'Brutality stays a hit effect');
  assert.ok(burning-plain>=3000*.85,'Righteous Fire '+burning);
});

test('a weaker supported ignite does not explode, the ignite that kills does',()=>{
  setup();
  const e=enemy(400), killExplosion=SUPPORT_GEMS.burning_damage.killExplosion;
  const ignite=(magnitude,boom)=>spreadAilments(e,[{type:'ignite',magnitude,remaining:4,maxDuration:4,combustion:0,...(boom&&{killExplosion})}]);
  ignite(10,true); assert.equal(e.ailments.killExplosion,killExplosion);
  ignite(20,false); assert.equal(e.ailments.killExplosion,undefined);
  ignite(5,true); assert.equal(e.ailments.killExplosion,undefined);
  ignite(30,true); assert.equal(e.ailments.killExplosion,killExplosion);
});

test('Righteous Fire burns 75% of maximum Life and 70% of maximum Energy Shield per second',async()=>{
  const {update}=await load('engine/update');
  const lossOf=active=>{
    setup(); r.keys={};
    update(1/60);
    const p=r.player;
    p.hp=p.maxHp; p.es=0; p.rfActive=active; p.rfTick=9;
    const before=p.hp;
    update(1/60);
    p.rfActive=false;
    return [before-p.hp,p,getPlayerStats()];
  };
  const [burn,p,st]=lossOf(true);
  const expected=(.75*p.maxHp+.7*p.maxEs)*(1-st.elementRes.fire/100)/60;
  // Life regeneration is applied in the same frame.
  assert.ok(burn<=expected+1e-6&&burn>expected*.5,burn+' vs '+expected);
});

test('Cyclone takes 10% less damage from hits, not from damage over time',async t=>{
  t.mock.method(Math,'random',()=>.999);
  const {damagePlayer}=await load('engine/combat');
  const taken=(cycloneT,dot)=>{
    setup();
    Object.assign(r.player,{hp:5000,maxHp:5000,es:0,maxEs:0,recentHitTimer:0,cycloneT});
    damagePlayer(100,dot,{dmgType:'fire'});
    r.player.cycloneT=0;
    return 5000-r.player.hp;
  };
  close(taken(.1,false),taken(0,false)*.9);
  close(taken(.1,true),taken(0,true));
});

test('Spell Totem deals 40% less damage',()=>{
  assert.equal(SUPPORT_GEMS.spell_totem.moreDmg,.6);
  assert.match(SUPPORT_GEMS.spell_totem.desc,/40% less damage/);
});

test('CoC spells gain 25% area and a 20% single repeat, uniques gain neither',async t=>{
  let roll=.999;
  t.mock.method(Math,'random',()=>roll);
  const {triggerCastOnCrit}=await load('engine/combat');
  assert.equal(SUPPORT_GEMS.coc.triggerAreaPct,25);
  assert.equal(SUPPORT_GEMS.coc.triggerRepeatChance,20);
  const trigger=(value,spell='fireball')=>{
    const hero=setup();
    hero.cocTriggers.cleave=[spell];
    Object.assign(r.player,{cocNext:{},cocCds:{}});
    const e=enemy(300), mp=r.player.mp;
    roll=value;
    const go=()=>triggerCastOnCrit('cleave',e,1);
    go();
    assert.equal(r.player.mp,mp,'no mana');
    return {go,e};
  };
  const bolts=()=>r.projectiles.filter(p=>p.skillId==='fireball').length;
  trigger(.5); const once=bolts();
  assert.ok(once>0);
  const {go}=trigger(.199);
  assert.equal(bolts(),once*2,'one repeat only');
  go();
  assert.equal(bolts(),once*2,'150 ms cooldown still applies');
  trigger(.2);
  assert.equal(bolts(),once);

  // Area: Ice Nova from CoC against the same spell triggered by a unique.
  const nova=()=>Math.max(...r.effects.filter(f=>f.type==='nova').map(f=>f.r));
  trigger(.5,'ice_nova'); const big=nova();
  setup(); roll=.5;
  castSkill('ice_nova',300,200,true,{x:300,y:200},1,{grantedByUnique:true});
  const base=nova();
  assert.ok(Math.abs(big/base-1.25)<.02,`${big} vs ${base}`);
});

test('triggered blades keep the CoC area while they spin',()=>{
  setup();
  r.player.bvBlades=[];
  castSkill('blade_vortex',300,200,true,undefined,1,{triggerAreaPct:25});
  updateBladeVortex(.001);
  // Blade Vortex applies global area to its area, not its radius.
  close(r.player.bvRadius,110*Math.sqrt(1.25)*1.02);
  r.player.bvBlades=[];
  castSkill('blade_vortex',300,200,true,undefined,1,{});
  updateBladeVortex(.001);
  close(r.player.bvRadius,110*1.02);
});
