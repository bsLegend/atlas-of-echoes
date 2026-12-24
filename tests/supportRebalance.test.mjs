import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, setup, r, enemy, castSkill, applyDamage, getPlayerStats } from './brandTotemFixture.mjs';

const { SUPPORT_GEMS:gems, RITUAL_EXCEPTIONAL_SUPPORTS:pool, isSupportCompatible }=await load('data/supports');
const { SKILLS }=await load('data/skills');
const { computeSkillCastParams:params }=await load('state/stats');
const { calculateSkillDamage:damage }=await load('engine/skillDamage');
const { resetSupportEffects }=await load('state/store');
const { tickSupportEffects }=await load('engine/supportEffects');
const { rollRitualOfferings, sanitizeDeferredRituals }=await load('engine/leagues/ritual');
const { renderRitualModal, buyRitualOffer, deferRitualOffer }=await load('ui/modals/ritualModal');
const { dropCurseSupport }=await load('engine/loot');
const { spaceError, createGem }=await load('state/gems');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);

test('all 139 supports have costs and all Exceptional and Awakened gems are exclusive Ritual drops',()=>{
  assert.equal(Object.keys(gems).length,139);
  for (const g of Object.values(gems)) assert.ok(g.manaCostMult>0 || g.curseReservation>0,g.id);
  assert.equal(pool.length,14);
  const exceptional=Object.values(gems).filter(g=>g.tags.includes('Exceptional')).map(g=>g.id);
  assert.equal(exceptional.length,12);
  for (const id of exceptional) {
    assert.ok(pool.some(g=>g.id===id) && gems[id].dropOnly,id);
  }
  const awakened=Object.values(gems).filter(g=>g.tags.includes('Awakened')).map(g=>g.id);
  assert.equal(awakened.length,2);
  for (const id of awakened) {
    assert.ok(pool.some(g=>g.id===id) && gems[id].dropOnly,id);
  }
  for (const id of ['hextoad','hexpass','eldritch_blasphemy','empower','annihilation','crystalfall','fissure','void_shockwave','greater_multistrike','greater_chain','greater_fork','cull_the_weak']) {
    assert.ok(pool.some(g=>g.id===id) && gems[id].dropOnly && gems[id].tags.includes('Exceptional'),id);
    if (id==='empower') assert.equal(gems[id].maxLevel,3);
    else if (!id.startsWith('hex') && id!=='eldritch_blasphemy') assert.equal(gems[id].maxLevel,1);
  }
});

test('exclusions work in both directions, including trigger and cost conversions',()=>{
  for (const [a,b] of [['gmp','lmp'],['volley','greater_volley'],['chain','greater_chain'],['fork','greater_fork'],
    ['multistrike','greater_multistrike'],['shockwave','void_shockwave'],['faster_projectiles','slower_projectiles'],
    ['cull','cull_the_weak'],['coc','cwc'],['archmage','lifetap']]) {
    const sk=Object.values(SKILLS).find(s=>isSupportCompatible(s,a) && isSupportCompatible(s,b));
    assert.ok(sk,a);
    assert.equal(isSupportCompatible(sk,a,[b]),false);
    assert.equal(isSupportCompatible(sk,b,[a]),false);
  }
  assert.ok(!isSupportCompatible(SKILLS.cleave,'trauma'));
  assert.ok(isSupportCompatible({...SKILLS.cleave,tags:[...SKILLS.cleave.tags,'Strike']},'trauma'));
  assert.ok(!isSupportCompatible(SKILLS.bone_shatter,'trauma'));
  for (const id of ['flame_wall','righteous_fire']) assert.ok(isSupportCompatible(SKILLS[id],'burning_damage'));
});

test('round the product once before Archmage surcharge and Lifetap conversion',()=>{
  const hero=setup();
  const st={effectiveMaxMp:200,manaCost:2,keystones:new Set(['twin_cast'])};
  const links=['archmage','inspiration','gmp'];
  const cost=params('fireball',st,links);
  close(cost.manaCostMult,1.5*0.68*1.5);
  assert.equal(cost.manaCost,Math.round(7*1.15*1.5*0.68*1.5)+10);
  assert.equal(cost.archmageAddedLight,Math.round(cost.manaCost*0.85));
  close(damage({},'fireball',st,links).base.light,cost.archmageAddedLight*SKILLS.fireball.addedDmgEff);
  hero.skillSockets.fireball=2;
  hero.skillSupports.fireball=['lifetap','inspiration'];
  const life=castSkill('fireball',300,200);
  close(life.manaCostMult,2*0.68);
  assert.equal(r.player.hp,500-Math.round(life.manaCost*0.75));
  assert.equal(r.player.mp,500);
  r.player.lifetapT=0;
});

test('Ritual-only supports can be offered, deferred and reclaimed but never bought from the shop',async t=>{
  const {buyGem}=await load('state/gems');
  globalThis.localStorage={getItem:()=>null,setItem(){}};
  const total=pool.reduce((n,g)=>n+g.weight,0);
  for (const id of ['greater_chain','greater_multistrike','awakened_blasphemy','awakened_hextouch']) {
    const hero=setup();
    r.ritual={tribute:10000,offerings:[]};
    assert.ok(buyGem('support',id));
    const i=pool.findIndex(g=>g.id===id);
    const rolls=[0,(pool.slice(0,i).reduce((n,g)=>n+g.weight,0)+.5)/total];
    const random=t.mock.method(Math,'random',()=>rolls.shift()??0);
    rollRitualOfferings();
    assert.deepEqual(r.ritual.offerings[0],{kind:'gem',gemId:id,cost:pool[i].baseTribute});
    deferRitualOffer(0);
    rollRitualOfferings();
    random.mock.restore();
    assert.equal(r.ritual.offerings[0].isDeferred,true);
    buyRitualOffer(0);
    assert.equal(hero.gemInventory.at(-1).gemId,id);
  }
});

test('Greater Chain stacks with projectile chains and Greater Multistrike schedules faster escalating repeats',async()=>{
  const hero=setup();
  const {getSuppProjMods}=await load('engine/combat');
  assert.equal(getSuppProjMods(['greater_chain'],{projChain:2}).extraChains,5);
  assert.ok(isSupportCompatible(SKILLS.arc,'greater_chain'));
  assert.ok(!isSupportCompatible(SKILLS.double_strike,'greater_chain'));
  assert.ok(!isSupportCompatible(SKILLS.whirling_blades,'greater_multistrike'));
  hero.equipped.weapon.weaponType='sword_1h';
  hero.skillSupports.cleave=['greater_multistrike'];
  hero.skillSockets.cleave=1;
  const st=getPlayerStats();
  const step=params('cleave',st,[],1).stepCd/1.44;
  const linked=params('cleave',st,hero.skillSupports.cleave,1);
  close(linked.effectiveCd,4*step);
  assert.equal(linked.repeatDamageScale[0],.85);
  castSkill('cleave',300,200);
  assert.deepEqual(r.pendingEchoCasts.map(e=>e.dmgScale),[1.18,1.38,1.58]);
  r.pendingEchoCasts.forEach((e,i)=>close(e.t,(i+1)*step));
});

test('Ritual gems defer, discount, survive sanitization and protect a full inventory',t=>{
  const hero=setup();
  globalThis.localStorage={getItem:()=>null,setItem(){}};
  r.ritual={tribute:10000,offerings:[]};
  const random=t.mock.method(Math,'random',()=>0);
  rollRitualOfferings();
  random.mock.restore();
  const offer=r.ritual.offerings[0];
  assert.deepEqual(offer,{kind:'gem',gemId:'hextoad',cost:3200});
  assert.deepEqual(sanitizeDeferredRituals([{...offer,gemId:'missing'}]),[]);
  deferRitualOffer(0);
  assert.equal(hero.deferredRituals.length,1);
  rollRitualOfferings();
  assert.equal(r.ritual.offerings[0].cost,2880);
  const tribute=r.ritual.tribute;
  const bag=hero.gemInventory;
  const size=bag.length;
  while (!spaceError()) bag.push(createGem('support','crit'));
  renderRitualModal();
  assert.match(document.getElementById('ritualOfferGrid').innerHTML,/Gems Full/);
  buyRitualOffer(0);
  deferRitualOffer(0);
  assert.equal(r.ritual.tribute,tribute);
  bag.length=size;
  buyRitualOffer(0);
  assert.equal(bag.at(-1).gemId,'hextoad');
  assert.equal(r.ritual.tribute,tribute-2880);
  assert.equal(hero.deferredRituals.length,0);
});

test('Ritual boss chance scales to a 10% cap and uses the weighted pool',t=>{
  setup();
  const e={ritualWaveId:0,isLeagueBoss:true,x:100,y:100};
  const rolls=[0.06,0.06,0.999,0.101];
  t.mock.method(Math,'random',()=>rolls.shift()??0.101);
  r.mapTier=10;
  dropCurseSupport(e,1);
  assert.equal(r.groundLoot.length,0);
  r.mapTier=11;
  dropCurseSupport(e,1);
  assert.equal(r.groundLoot.pop().gem.gemId,pool.at(-1).id);
  assert.equal(pool.at(-1).id,'empower');
  r.mapTier=40;
  dropCurseSupport(e,1);
  assert.equal(r.groundLoot.length,0);
});

test('channelling rotates spells every 350ms without charging the triggered spell',()=>{
  const hero=setup();
  resetSupportEffects();
  close(params('whirlwind',getPlayerStats(),['coc']).manaCostMult,1.4);
  hero.skillSupports.winter_orb=['cwc'];
  hero.cocTriggers.winter_orb=['fireball','ice_nova'];
  const step=()=>{
    r.skillCds.winter_orb=0;
    castSkill('winter_orb',350,200);
  };
  step();
  tickSupportEffects(0.2,getPlayerStats());
  step();
  const mp=r.player.mp;
  tickSupportEffects(0.149,getPlayerStats());
  assert.equal(r.projectiles.length,0);
  tickSupportEffects(0.001,getPlayerStats());
  assert.equal(r.projectiles.length,1);
  assert.equal(r.player.mp,mp);
  step();
  tickSupportEffects(0.2,getPlayerStats());
  step();
  tickSupportEffects(0.15,getPlayerStats());
  assert.equal(r.player.cocNext.winter_orb,0);
  resetSupportEffects();
});

test('resonance, leech cap, movement decay and delayed Slam procs',()=>{
  const hero=setup();
  resetSupportEffects();
  const e=enemy(), p=r.player, st=getPlayerStats();
  p.mp=0;
  for(let i=0;i<3;i++) applyDamage(e,500,'fire',['trinity_support','mana_leech'],'fireball');
  assert.deepEqual(p.trinityResonance,{fire:0,cold:30,light:30});
  tickSupportEffects(0.5,st);
  close(p.mp,st.effectiveMaxMp*0.1);
  p.mp=500;
  hero.skillSupports.fireball=['intensify'];
  castSkill('fireball',300,200);
  assert.equal(p.intensityStacks,1);
  p.x+=160;
  tickSupportEffects(0.1,st);
  assert.equal(p.intensityStacks,0);
  hero.equipped.weapon.weaponType='staff_2h';
  hero.skillSockets.ground_slam=2;
  hero.skillSupports.ground_slam=['fissure','crystalfall'];
  castSkill('ground_slam',500,200);
  const cracks=r.effects.filter(ef=>ef.supportProc==='fissure');
  assert.equal(cracks.length,3);
  const crystal=r.effects.find(ef=>ef.supportProc==='crystalfall');
  close(crystal.life,0.4);
  close(cracks[0].dmg/0.35,crystal.dmg/0.65);
});

test('real hits apply penetration, conditional modifiers, Withered and control timers',t=>{
  setup();
  resetSupportEffects();
  t.mock.method(Math,'random',()=>0.5);
  const target=enemy();
  target.mods=[{id:'elem_resistant'}];
  function hit(ids) {
    const before=target.hp;
    applyDamage(target,100,'fire',ids,'fireball');
    return before-target.hp;
  }
  close(hit(['fire_penetration'])/hit([]),0.88/0.6);
  target.blindT=4;
  close(hit(['blind'])/hit([]),1.12);
  close(hit(['greater_chain'])/hit([]),0.88);
  applyDamage(target,100,'phys',['void_shockwave'],'cleave');
  assert.equal(target.withered.length,2);
  assert.equal(r.player.voidCharges,3);
  tickSupportEffects(0.75,getPlayerStats());
  assert.equal(r.player.voidCharges,4);
});

test('Greater Fork splits twice and speed applies at spawn',async()=>{
  const hero=setup();
  const {update}=await load('engine/update');
  r.winterOrbStages = 0;
  hero.skillSupports.fireball=['greater_fork','faster_projectiles'];
  hero.skillSockets.fireball=2;
  castSkill('fireball',500,200);
  const shot=r.projectiles[0];
  close(Math.hypot(shot.vx,shot.vy),SKILLS.fireball.speed*1.45);
  assert.equal(shot.forkDepthRemaining,2);
  enemy(shot.x+shot.vx/30,shot.y+shot.vy/30);
  update(1/30);
  assert.equal(r.projectiles.length,3);
  assert.ok(r.projectiles.every(p=>p.forkDepthRemaining===1 && p.fork));
  const child=r.projectiles[1];
  enemy(child.x+child.vx/30,child.y+child.vy/30);
  update(1/30);
  assert.ok(r.projectiles.filter(p=>p.forkDepthRemaining===0 && !p.fork).length>=3);
});

test('life and shield thresholds, charge bonuses and Volatility previews use the shared damage path',()=>{
  const st={rawFlatDmg:100,effPower:3,effEnd:3};
  const p={hp:95,maxHp:100,es:95,maxEs:100};
  const total=(ids=[],opts={})=>damage(p,'cleave',st,ids,1,opts).totalDmg;
  close(total(['damage_on_full_life','pcoc','ecom','energy_leech'])/total(),1.38*1.12*1.09*1.28);
  p.hp=50;
  p.es=10;
  p.esLeechT=1;
  close(total(['energy_leech','bloodthirst'])/total(),1.2*1.02);
  close(total(['volatility'],{forTooltip:true})/total(),1.075);
  close(total(['withering_touch'])/total(),1.25);
});

test('exceptional and awakened ground pickups announce their own names',async()=>{
  setup();
  const {on,off}=await load('events');
  const {stackNewPickups}=await load('engine/loot');
  const names=[];
  const announce=drop=>names.push(drop.name);
  on('chase-drop',announce);
  try {
    const ids=['annihilation','awakened_hextouch','empower','crit'];
    stackNewPickups(ids.map(id=>({kind:'gem',gem:createGem('support',id),t:0,x:0,y:0})));
    assert.deepEqual(names,ids.slice(0,3).map(id=>gems[id].name));
  } finally { off('chase-drop',announce); }
});
