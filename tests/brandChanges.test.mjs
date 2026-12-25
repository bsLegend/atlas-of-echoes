import { test } from 'node:test';
import assert from 'node:assert/strict';
import {load,r,setup,enemy,castSkill,killEnemy,getPlayerStats} from './brandTotemFixture.mjs';

const {updateBrands,brandInterval} = await load('engine/brands');
const {calculateSkillDamage} = await load('engine/skillDamage');
const {tickGround} = await load('engine/activeSkills');
const {createHitBatch} = await load('engine/combat');
const {SKILLS} = await load('data/skills');
const {SUPPORT_GEMS} = await load('data/supports');
const {PASSIVE_NODES} = await load('data/passiveTree');
const {computeSkillMetrics} = await load('ui/tooltip');
const {skillDetails} = await load('ui/skillDetails');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6*Math.max(1,Math.abs(b)),a+' expected '+b);
const dissipation='penance_brand_of_dissipation';
const cast=(id,x=300)=>{ r.skillCds[id]=0; return castSkill(id,x,200); };
const lost=e=>e.maxHp-e.hp;
const grounds=()=>r.effects.filter(f=>f.type==='gem_ground');
const average=t=>t.mock.method(Math,'random',()=>.5);

// Mirrors the effect loop in update.ts.
function tickEffects(dt,steps=1) {
  while(steps--) for(let i=r.effects.length-1;i>=0;i--){
    const f=r.effects[i]; f.life-=dt;
    if(f.type==='gem_ground') tickGround(f,dt,createHitBatch([]));
    if(f.life<=0) r.effects.splice(i,1);
  }
}

test('Dissipation gains half of activation frequency and all cast speed',()=>{
  const at=(st,supps=[])=>brandInterval(dissipation,st,supps);
  close(at({brandActivationFreqPct:40}),1/1.2);
  close(at({},['swiftbrand']),1/1.2);
  close(at({castSpeedBonus:50,brandActivationFreqPct:100}),1/2);
  close(brandInterval('penance_brand',{brandActivationFreqPct:40},['swiftbrand']),.1/(1.4*1.4));
});

test('Dissipation excludes last-second and elite activation bonuses',()=>{
  const hero=setup();
  hero.allocatedNodes.push(51492,21389);
  const host=enemy(); host.rarity='rare';
  cast(dissipation);
  updateBrands(.01);
  r.brands[0].attachedRemaining=.9;
  updateBrands(.8);
  assert.equal(host.penanceEnergy,1);
});

test('half the Energy of a dead host moves to the next one',t=>{
  average(t);
  setup();
  const host=enemy();
  cast(dissipation);
  updateBrands(.01);
  host.penanceEnergy=7;
  killEnemy(host);
  assert.equal(host.penanceEnergy,0);
  assert.equal(r.brands[0].keptEnergy,3);
  const next=enemy();
  updateBrands(.01);
  // Attachment activates at once and adds one.
  assert.equal(next.penanceEnergy,4);
  assert.equal(r.brands[0].keptEnergy,0);
});

test('kept Energy does not lower or stack with a host that has more',t=>{
  average(t);
  setup();
  const host=enemy();
  cast(dissipation);
  updateBrands(.01);
  host.penanceEnergy=20;
  killEnemy(host);
  const next=enemy(); next.penanceEnergy=20;
  updateBrands(.01);
  assert.equal(next.penanceEnergy,20);
});

test('Recall and expiry lose kept Energy, and Penance Brand keeps none',t=>{
  average(t);
  for(const end of ['recall','expiry']){
    setup();
    const host=enemy();
    cast(dissipation);
    updateBrands(.01);
    host.penanceEnergy=10;
    killEnemy(host);
    if(end==='recall') cast('brand_recall');
    else { r.brands[0].detachedRemaining=.01; updateBrands(.02); assert.equal(r.brands.length,0); cast(dissipation); }
    const next=enemy(end==='recall'?200:300);
    updateBrands(.01);
    assert.equal(next.penanceEnergy,1,end);
  }
  setup();
  const host=enemy();
  cast('penance_brand');
  updateBrands(.01);
  host.penanceEnergy=10;
  killEnemy(host);
  const next=enemy();
  updateBrands(.01);
  assert.equal(next.penanceEnergy,1);
});

test('Wintertide keeps half its stages after a full-strength pulse, until expiry',()=>{
  setup();
  const host=enemy();
  cast('wintertide_brand');
  updateBrands(.01);
  for(let i=0;i<6;i++) updateBrands(.25);
  const b=r.brands[0], full=b.winterDps;
  assert.equal(b.winterStages,7);
  killEnemy(host);
  updateBrands(.01);
  close(grounds()[0].dmg,full);
  assert.equal(b.winterStages,3);
  enemy();
  updateBrands(.01);
  assert.equal(b.winterStages,4);
  close(b.winterDps,full*1.8/2.4);
  b.attachedRemaining=.01;
  updateBrands(.02);
  assert.equal(r.brands.length,0);
  cast('wintertide_brand');
  updateBrands(.01);
  assert.equal(r.brands[0].winterStages,1);
});

test('Wintertide area damage reaches winterRadius and spares the host',()=>{
  setup();
  const host=enemy(), near=enemy(400), far=enemy(300+SKILLS.wintertide_brand.range+5);
  cast('wintertide_brand');
  updateBrands(.01);
  const dps=r.brands[0].winterDps;
  updateBrands(.1);
  close(lost(host),dps*.1);
  close(lost(near),dps*.1*.35);
  assert.equal(lost(far),0);
});

test('area modifiers extend Wintertide area damage',()=>{
  setup([],{aoe:100});
  enemy();
  const far=enemy(300+SKILLS.wintertide_brand.range+5);
  cast('wintertide_brand');
  updateBrands(.01);
  updateBrands(.1);
  assert.ok(lost(far)>0);
});

test('only the strongest Wintertide area damage applies to a shared neighbour',()=>{
  setup(['Runebinder']);
  const host=enemy(), near=enemy(400);
  cast('wintertide_brand'); cast('wintertide_brand');
  updateBrands(.01);
  const [weak,strong]=r.brands;
  assert.ok(r.brands.every(b=>b.attachedEnemyId===host.id));
  strong.winterDps*=2;
  const total=weak.winterDps+strong.winterDps, best=strong.winterDps;
  updateBrands(.1);
  close(lost(host),total*.1);
  close(lost(near),best*.1*.35);
});

test('Armageddon lands after 0.35s and burns for 25% of its hit per second over 2s',t=>{
  average(t);
  setup();
  const host=enemy();
  close(brandInterval('armageddon_brand',{},[]),1.1);
  cast('armageddon_brand');
  updateBrands(.01);
  const meteor=r.brandMeteors[0];
  updateBrands(.34);
  assert.equal(grounds().length,0);
  r.brands=[];
  updateBrands(.01);
  const [ground]=grounds();
  assert.equal(ground.elem,'fire');
  close(ground.r,meteor.radius);
  close(ground.life,2);
  close(ground.dmg,meteor.dmg*.25);
  const before=host.hp, ailments=JSON.stringify(host.ailments?.instances?.length);
  tickEffects(1/30,70);
  close(before-host.hp,ground.dmg*2);
  assert.equal(JSON.stringify(host.ailments?.instances?.length),ailments);
  assert.equal(grounds().length,0);
});

test('burning ground applies hit modifiers once and adds DoT and burning modifiers',t=>{
  average(t);
  function launch(patch={},supps=[]){
    const hero=setup();
    hero.skillSupports.armageddon_brand=supps;
    hero.skillSockets.armageddon_brand=5;
    enemy();
    cast('armageddon_brand');
    const st=getPlayerStats();
    updateBrands(.01,{...st,...patch,gear:{...st.gear,...patch.gear}});
    return r.brandMeteors[0];
  }
  const plain=launch();
  for(const patch of [{fireDmgPct:100},{gear:{areaDamage:100}},{dmgPct:60,brandDmgPct:40}]){
    const m=launch(patch);
    assert.ok(m.dmg>plain.dmg);
    close(m.groundDps,m.dmg*.25);
  }
  const dot=launch({dotMulti:50});
  close(dot.dmg,plain.dmg);
  close(dot.groundDps,plain.groundDps*1.5);
  const burn=launch({},['burning_damage']);
  close(burn.dmg,plain.dmg);
  close(burn.groundDps,plain.groundDps*(1+SUPPORT_GEMS.burning_damage.moreBurnDotPct/100));
});

test('overlapping burning ground deals only the strongest damage at any offset',t=>{
  average(t);
  setup();
  const both=enemy(), weakOnly=enemy(205);
  const push=(x,dmg)=>r.effects.push({mine:true,type:'gem_ground',skillId:'armageddon_brand',x,y:200,r:100,life:2,maxLife:2,tick:0,dmg,elem:'fire'});
  push(300,100);
  tickEffects(1/30,1);
  push(310,300);
  tickEffects(1/30,30);
  close(lost(both),(100+300*30)/30);
  push(300,100); // An equal patch adds nothing.
  const before=lost(weakOnly);
  tickEffects(1/30,3);
  close(lost(weakOnly)-before,100*3/30);
});

test('Explosive Runes deals 60% of the last hit with the brand supports',t=>{
  average(t);
  function expire(supps){
    const hero=setup();
    hero.allocatedNodes.push(29861);
    hero.skillSupports.storm_brand=supps;
    hero.skillSockets.storm_brand=5;
    enemy();
    const near=enemy(300,300);
    near.mods=[{id:'elem_resistant'}];
    cast('storm_brand');
    updateBrands(.01);
    const nearHp=near.hp, b=r.brands[0];
    b.attachedRemaining=.01; b.activationTimer=1;
    near.ailments=undefined;
    updateBrands(.02);
    assert.equal(r.brands.length,0);
    return {near:nearHp-near.hp,ailments:near.ailments?.instances?.length||0};
  }
  assert.match(PASSIVE_NODES[29861].desc,/60%/);
  setup();
  const base=calculateSkillDamage(r.player,'storm_brand',getPlayerStats()).totalDmg;
  const plain=expire([]);
  close(plain.near,base*.6*.6);
  // Penetration comes from the support. Its damage bonus is not applied again.
  const pen=SUPPORT_GEMS.lightning_penetration;
  const linked=expire(['lightning_penetration']);
  const linkedHit=calculateSkillDamage(r.player,'storm_brand',getPlayerStats(),['lightning_penetration']).totalDmg;
  close(linked.near,linkedHit*.6*(.6+pen.lightPen/100));
  const focused=expire(['elemental_focus']);
  const focusedHit=calculateSkillDamage(r.player,'storm_brand',getPlayerStats(),['elemental_focus']).totalDmg;
  assert.ok(focusedHit>base);
  close(focused.near,focusedHit*.6*.6);
  assert.equal(focused.ailments,0);
});

test('Explosive Runes uses the supports of the spell Arcanist Brand triggered',t=>{
  average(t);
  function expire(links){
    const hero=setup();
    hero.allocatedNodes.push(29861);
    hero.brandTriggers.arcanist_brand=['ice_nova'];
    hero.skillSupports.ice_nova=links;
    hero.skillSockets.ice_nova=5;
    const host=enemy();
    cast('arcanist_brand');
    updateBrands(.01);
    const b=r.brands[0];
    host.ailments=undefined; host.mods=[{id:'elem_resistant'}];
    b.attachedRemaining=.01; b.activationTimer=1;
    const hp=host.hp;
    updateBrands(.02);
    const dmg=calculateSkillDamage(r.player,'ice_nova',getPlayerStats(),links,1,{fromArcanistBrand:true,dmgScale:.4}).totalDmg;
    return (hp-host.hp)/dmg;
  }
  close(expire([]),.6*.6);
  close(expire(['cold_penetration']),.6*(.6+SUPPORT_GEMS.cold_penetration.coldPen/100));
});

test('descriptions and details show the new brand values',()=>{
  setup();
  const text=id=>skillDetails(computeSkillMetrics(id),'','','','',1);
  assert.match(text('armageddon_brand'),/0\.35 ?s/);
  assert.match(text('armageddon_brand'),/25% of hit per second/);
  assert.match(text('wintertide_brand'),/35%/);
  assert.match(text(dissipation),/90%/);
  assert.match(SKILLS.wintertide_brand.desc,/35%/);
});
