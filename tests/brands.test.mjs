import { test } from 'node:test';
import assert from 'node:assert/strict';
import {load,r,setup,enemy,castSkill,getPlayerStats} from './brandTotemFixture.mjs';

const {updateBrands,brandInterval,attachmentRange,canLinkBrand} = await load('engine/brands');
const {calculateSkillDamage} = await load('engine/skillDamage');
const {SKILLS,ARCANIST_BRAND_SPELLS}=await load('data/skills');
const {computeSkillMetrics}=await load('ui/tooltip');
const {computeSkillCastParams}=await load('state/stats');
const {updateBladeVortex}=await load('engine/bladeVortex');
const {clearBladeVortex}=await load('state/store');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} expected ${b}`);
const {SUPPORT_GEMS,isSupportCompatible}=await load('data/supports');
const brands=Object.values(SKILLS).filter(s=>s.type==='brand');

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

test('Armageddon falls on the original location after exactly 0.35s',()=>{
  setup();
  const e=enemy();
  cast('armageddon_brand');
  updateBrands(0.01); updateBrands(0.34);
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

for(const {id} of brands) test(id+' combat scaling across gem levels, Brand damage and spell modifiers',t=>{
  t.mock.method(Math,'random',()=>.5);
  function damage(level,stats){
    const hero=setup([],stats);
    hero.unlockedSkills[id]=level;
    hero.brandTriggers.arcanist_brand=['fireball'];
    const host=enemy();
    cast(id);
    updateBrands(.01);
    if(id==='arcanist_brand') return r.projectiles[0].dmg*r.projectiles[0].proxyHit.brandedMoreMult;
    if(id==='armageddon_brand') updateBrands(.35);
    if(id==='penance_brand') for(let i=1;i<20;i++) updateBrands(.1);
    if(id==='wintertide_brand') updateBrands(.1);
    return host.maxHp-host.hp;
  }
  const first=damage(1,{}), last=damage(20,{});
  assert.ok(first>0 && last>first && damage(21,{})>last);
  close(damage(1,{brandDmgPct:100}),first*2);
  close(damage(1,{dmgPct:50,brandDmgPct:50}),first*2);
  const st=getPlayerStats(), skill=id==='arcanist_brand'?'fireball':id;
  const calc=mods=>calculateSkillDamage(r.player,skill,{...st,...mods},[],1,{fromArcanistBrand:true}).totalDmg;
  close(calc({spellIncrease:100}),calc({})*1.5);
  close(calc({gear:{...st.gear,proxyMore:1.35}}),calc({})*1.35);
});

test('each Arcanist link produces its spell and cannot recursively link brands',t=>{
  t.mock.method(Math,'random',()=>.5);
  for(const {id} of ARCANIST_BRAND_SPELLS){
    const hero=setup();
    clearBladeVortex();
    hero.brandTriggers.arcanist_brand=[id];
    const host=enemy();
    cast('arcanist_brand');
    updateBrands(.01);
    assert.ok(host.hp<host.maxHp || r.effects.length || r.projectiles.length || r.player.bvBlades.length,id);
    assert.equal(r.brands.length,1);
  }
  clearBladeVortex();
  for(const sk of brands) assert.equal(canLinkBrand(sk.id),false);
  assert.equal(canLinkBrand('brand_recall'),false);
});

test('Arcanist applies the proxy multiplier once to linked projectiles and persistent blades',t=>{
  t.mock.method(Math,'random',()=>.5);
  const hero=setup([],{brandDmgPct:100});
  hero.ascendancyId='necromancer';
  hero.allocatedAscendancyNodes=['54159'];
  hero.brandTriggers.arcanist_brand=['fireball','blade_vortex'];
  const host=enemy(210);
  const st=getPlayerStats();
  assert.equal(st.gear.proxyMore,1.35);
  cast('arcanist_brand',210);
  updateBrands(.01,st);
  const expected=id=>calculateSkillDamage(r.player,id,st,[],1,{fromArcanistBrand:true,dmgScale:.4}).totalDmg;
  close(r.projectiles[0].dmg,expected('fireball'));
  updateBrands(1,st);
  const far=enemy(200+SKILLS.blade_vortex.range*.85);
  updateBladeVortex(r.player.bvHitTimer,st);
  close(host.maxHp-host.hp,expected('blade_vortex')*1.4);
  close(far.hp,far.maxHp);
  clearBladeVortex();
});

test('fast Penance resolves every activation due in a frame',()=>{
  setup();
  const host=enemy();
  cast('penance_brand');
  const st={...getPlayerStats(),castSpeedBonus:300};
  updateBrands(.01,st);
  updateBrands(.1,st);
  assert.equal(host.penanceEnergy,5);
});

test('Wintertide integrates each stage through the last partial tick at the moving host',()=>{
  setup();
  const host=enemy();
  cast('wintertide_brand');
  updateBrands(.01);
  const b=r.brands[0], base=b.winterDps/1.2;
  b.attachedRemaining=.55;
  host.x+=20;
  updateBrands(.6);
  close(host.maxHp-host.hp,base*(.25*1.2+.25*1.4+.05*1.6));
  const pulse=r.effects.find(f=>f.type==='gem_ground');
  close(pulse.dmg,base*1.6);
  assert.equal(pulse.x,host.x);
});

test('Swiftbrand, duration mastery and Recall cooldown use separate clocks',()=>{
  const hero=setup(['Brand Mastery']);
  hero.allocatedMasteries[91471]='brand_2';
  const st=getPlayerStats();
  assert.ok(st.tree.m('brand_2'));
  for(const {id,attached,detached} of brands){
    const params=computeSkillCastParams(id,st,['swiftbrand'],1);
    close(params.durMult,.4);
    close(brandInterval(id,st,['swiftbrand']),brandInterval(id,st,[])/(id==='penance_brand_of_dissipation'?1.2:1.4));
    const metrics=computeSkillMetrics(id,['swiftbrand']);
    if(isFinite(attached)) close(metrics.brand.attached,attached*.4*1.3);
    close(metrics.brand.detached,detached*.4);
  }
  close(computeSkillCastParams('brand_recall',{...st,brandRecallCdrPct:25},[],1).effectiveCd,3.2);
});

test('all compatible single support links give finite brand damage, duration, cost and timing',()=>{
  setup();
  const st=getPlayerStats();
  for(const sk of [...brands,SKILLS.brand_recall]){
    for(const key of Object.keys(SUPPORT_GEMS)){
      if(!isSupportCompatible(sk,key,[key])) continue;
      const params=computeSkillCastParams(sk.id,st,[key],20);
      const metrics=computeSkillMetrics(sk.id,[key],20);
      const values=[params.manaCost,params.durMult,params.effectiveCd,metrics.totalDps,metrics.avgHit];
      if(metrics.brand) values.push(metrics.brand.interval,metrics.brand.detached);
      assert.ok(values.every(x=>Number.isFinite(x)&&x>=0),sk.id+' / '+key+' '+values);
    }
  }
});

test('all ordered brand pairs share attachment slots and Recall preserves both lifetime budgets',t=>{
  t.mock.method(Math,'random',()=>.5);
  for(const a of brands) for(const b of brands){
    const hero=setup(['Runebinder']);
    hero.brandTriggers.arcanist_brand=['fireball'];
    const host=enemy();
    cast(a.id); cast(b.id);
    updateBrands(.01);
    assert.deepEqual(r.brands.map(x=>x.attachedEnemyId),[host.id,host.id]);
    const clocks=()=>r.brands.map(x=>[x.attachedRemaining,x.detachedRemaining]);
    const before=clocks();
    cast('brand_recall');
    assert.deepEqual(clocks(),before);
    assert.ok(r.brands.every(x=>x.attachedEnemyId===null && x.x===r.player.x));
    assert.ok(!host.penanceEnergy);
    updateBrands(.01);
    assert.ok(r.brands.every(x=>x.attachedEnemyId===host.id));
  }
});

test('branded previews include target bonuses and Wintertide starts at one stage',t=>{
  t.mock.method(Math,'random',()=>.5);
  for(const id of ['storm_brand','armageddon_brand','wintertide_brand']){
    for(const level of [1,20,21]){
      const hero=setup();
      hero.unlockedSkills[id]=level;
      const host=enemy(),near=enemy(380);
      const m=computeSkillMetrics(id);
      cast(id);
      updateBrands(.01);
      if(id==='wintertide_brand'){
        close(m.dotDps,r.brands[0].winterDps);
        continue;
      }
      if(id==='armageddon_brand') updateBrands(.35);
      const nonCrit=m.avgHit/(1+m.critChance/100*(m.critMulti/100-1));
      close(nonCrit,host.maxHp-host.hp);
      close(nonCrit/(near.maxHp-near.hp),id==='storm_brand'?1.8:level===1?1.1:1.29);
    }
  }
});

test('Armageddon preserves impact location and Recall creates an unbranded meteor',t=>{
  t.mock.method(Math,'random',()=>.5);
  setup();
  const host=enemy(500);
  cast('armageddon_brand',500);
  updateBrands(.01);
  cast('brand_recall');
  assert.deepEqual(r.brandMeteors.map(m=>m.brandedEnemyId),[host.id,null]);
  host.x=800;
  const old=enemy(500), recalled=enemy(200);
  updateBrands(.35);
  close(host.hp,host.maxHp);
  assert.ok(old.hp<old.maxHp);
  close(old.hp,recalled.hp);
});

test('cursed-target Brand Mastery adds to increased hit damage and excludes Wintertide DoT',async()=>{
  const {targetEffects}=await load('engine/passiveCombat');
  const hero=setup(['Brand Mastery'],{brandDmgPct:100});
  hero.allocatedMasteries[91471]='brand_4';
  const st=getPlayerStats(), host=enemy();
  host.curses=[{kind:'hex'}];
  const factor=(sk,periodic)=>targetEffects(st,host,sk,false,true,false,true,false,periodic).component(sk.elem);
  close(factor(SKILLS.storm_brand,false),1.1);
  close(factor(SKILLS.wintertide_brand,true),1);
});

for (const id of ['arc','storm_brand']) test(id+' chains from passive nodes, masteries and supports stack',t=>{
  t.mock.method(Math,'random',()=>.5);
  for (const [nodes,choices,links,bonus] of [
    [[],{},[],0],
    [[],{63482:'light_chain'},[],1],
    [[],{5826:'proj_chain'},[],1],
    [[],{63482:'light_chain',5826:'proj_chain'},[],2],
    [['Storm Weaver'],{},['chain'],3],
  ]) {
    const hero=setup(nodes);
    hero.allocatedMasteries=choices;
    hero.allocatedNodes.push(...Object.keys(choices).map(Number));
    hero.skillSupports[id]=links;
    const storm=id==='storm_brand';
    const pack=storm ? [300,480,630,760,870,960].map(x=>enemy(x))
      : Array.from({length:10},(_,i)=>enemy(300+i*30));
    cast(id);
    if(storm) updateBrands(.01);
    assert.equal(pack.filter(e=>e.hp<e.maxHp).length,(storm?2:5)+bonus,JSON.stringify(choices));
  }
});

test('Storm chains reach beyond the initial three beams and respect hit history',t=>{
  t.mock.method(Math,'random',()=>.5);
  const hero=setup();
  hero.skillSupports.storm_brand=['chain'];
  enemy(); enemy(450); const outer=enemy(600);
  cast('storm_brand');
  updateBrands(.01);
  assert.ok(outer.hp<outer.maxHp);
  assert.equal(r.effects.filter(f=>f.type==='beam').length,5);
});
