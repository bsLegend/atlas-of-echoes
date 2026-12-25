import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setup,load,r,enemy,castSkill,applyDamage,getPlayerStats} from './brandTotemFixture.mjs';

const {SKILLS,gearSkillLevel,COC_SPELLS,ARCANIST_BRAND_SPELLS}=await load('data/skills');
const {calculateSkillDamage,evalLinear,evalSpellFlat,AILMENT_BASE}=await load('engine/skillDamage');
const {skillAtLevel}=await load('data/skillLevels');
const {update}=await load('engine/update');
const {embedFuse,fuseStacks,ground,projectileBurst}=await load('engine/activeSkills');
const {updateBrands}=await load('engine/brands');
const {computeSkillMetrics}=await load('ui/tooltip');
const {createGem}=await load('state/gems');
const ids='double_strike reave lightning_strike molten_strike frost_blades earthquake tectonic_slam blade_flurry barrage scourge_arrow caustic_arrow explosive_arrow elemental_hit galvanic_arrow ice_spear incinerate rolling_magma blazing_salvo creeping_frost forbidden_rite essence_drain detonate_dead volatile_dead cold_snap vortex shock_nova bladefall hexblast wintertide_brand frostblink'.split(' ');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b);
const tick=n=>{for(let i=0;i<n;i++) update(1/60)};
function prepare(id) {
  const hero=setup();
  hero.equipped.weapon.weaponType=SKILLS[id].requiredWeaponTypes?.[0]||'wand_1h';
  hero.unlockedSkills[id]=1;
  hero.hotbar=[id];
  hero.skillKeys=['KeyQ'];
  r.keys={}; r.movementGlobalCooldown=0; r.pendingBarrageShots=[];
  r.player.snapLock=0;
  return hero;
}
test('ground damage breaks Legion shells once and releases warriors at full health',()=>{
  prepare('caustic_arrow');
  const lg={id:1,state:'stasis',timer:10,hoards:[],brokenCount:0,x:300,y:200};
  const previous=r.leagues.legions;
  r.leagues.legions=[lg];
  try {
    const frozen={isLegion:true,legionId:lg.id,inStasis:true,stasisHp:1};
    const warrior=Object.assign(enemy(),frozen);
    const hoard=Object.assign(enemy(420),frozen,{isLegionHoard:true});
    ground('caustic_arrow',warrior,60,.2,1000);
    update(.1);
    assert.equal(warrior.brokenOut,true);
    assert.equal(warrior.hp,warrior.maxHp);
    assert.equal(hoard.stasisHp,1);
    update(.1);
    assert.equal(lg.brokenCount,1);
    ground('vortex',hoard,60,.1,1000);
    update(.1);
    assert.equal(lg.brokenCount,2);
    assert.equal(lg.state,'combat');
    assert.equal(lg.hoards.length,1);
    assert.equal(warrior.inStasis,false);
    assert.equal(warrior.hp,warrior.maxHp);
  } finally {
    r.leagues.legions=previous;
  }
});

test('Flame Wall and Alchemist ground chip away at stasis without a hit',()=>{
  prepare('flame_wall');
  const target=Object.assign(enemy(),{inStasis:true,stasisHp:10000});
  const zone={x:target.x,y:target.y,elem:'fire',life:.2,maxLife:.2,dmg:1000};
  r.effects.push({...zone,type:'markGround',r:85});
  update(.1);
  assert.ok(target.stasisHp<10000);
  const remaining=target.stasisHp;
  r.effects=[{...zone,type:'wall',skillId:'flame_wall',len:160,ang:0,tick:0}];
  update(.2);
  assert.ok(target.stasisHp<remaining);
  assert.equal(target.hp,target.maxHp);
});

test('overlapping Caustic Arrow bursts and ground ticks each damage every target in range',t=>{
  t.mock.method(Math,'random',()=>.5);
  prepare('caustic_arrow');
  const a=enemy(), b=enemy(320), edge=enemy(250), outside=enemy(450);
  const shot={skillId:'caustic_arrow',burstRadius:60,elem:'chaos',dmg:100,supps:[],
    groundLife:.2,groundDps:1000,color:'#a3e635'};
  projectileBurst(shot,a);
  const impact=a.maxHp-a.hp;
  assert.ok(impact>0);
  projectileBurst(shot,b);
  close(edge.maxHp-edge.hp,impact);
  close(a.maxHp-a.hp,2*impact);
  close(b.hp,a.hp);
  const before=a.hp, edgeBefore=edge.hp;
  update(.1);
  const first=before-a.hp;
  assert.ok(first>0);
  close(first,2*(edgeBefore-edge.hp));
  close(b.hp,a.hp);
  update(.1);
  close(before-a.hp,2*first);
  close(b.hp,a.hp);
  close(outside.hp,outside.maxHp);
  assert.equal(r.effects.filter(e=>e.type==='gem_ground').length,0);
});

test('30 gems use level curves, restrictions and distinct active and support inventories',()=>{
  setup();
  assert.equal(ids.filter(id=>SKILLS[id].isAttack).length,14);
  for(const id of ids) {
    const s=SKILLS[id];
    for(const level of [1,20,30,31]) {
      const gem=skillAtLevel(s,level);
      assert.equal(gem.mana,Math.round(evalLinear(...s.manaCost,level)));
      if(s.attackDmgPct) close(gem.addedDmgEff,evalLinear(...s.attackDmgPct,level)/100);
      if(s.baseDmgMin) assert.equal(gem.baseMin,Math.round(evalSpellFlat(s.baseDmgMin,level)));
      if(s.baseDotDps) close(gem.dot,evalSpellFlat(s.baseDotDps,level));
    }
  }
  close(evalSpellFlat({lv1:1,lv20:100},31),100*1.115**10*1.0575);
  assert.equal(skillAtLevel(SKILLS.ice_spear,30).baseMax,Math.round(1080*1.118**10));
  assert.deepEqual([1,10,20].map(l=>skillAtLevel(SKILLS.lightning_strike,l).proj),[3,5,7]);
  assert.ok(COC_SPELLS.includes(SKILLS.frostblink));
  assert.ok(ARCANIST_BRAND_SPELLS.includes(SKILLS.shock_nova));
  for(const id of ['wintertide_brand','incinerate','blade_flurry']) assert.ok(!ARCANIST_BRAND_SPELLS.includes(SKILLS[id]));
  assert.equal(createGem('support','barrage').kind,'support');
  assert.equal(createGem('active','barrage').kind,'active');
});

function lightningStrike(...links) {
  const hero=prepare('lightning_strike');
  hero.skillSockets.lightning_strike=links.length;
  hero.skillSupports.lightning_strike=links;
}

test('Ancestral Call aims one Lightning Strike fan per distinct extra target, including with Chain',t=>{
  t.mock.method(Math,'random',()=>.5);
  for (const links of [['ancestral_call'],['ancestral_call','chain']]) {
    lightningStrike(...links);
    const primary=enemy(275,200), north=enemy(200,70), south=enemy(200,330);
    const distant=enemy(550,200);
    castSkill('lightning_strike',550,200);
    assert.ok(primary.hp<primary.maxHp);
    close(north.hp,primary.hp);
    close(south.hp,primary.hp);
    close(distant.hp,distant.maxHp);
    assert.equal(r.projectiles.length,9);
    for (const angle of [0,Math.PI/2,-Math.PI/2]) {
      assert.equal(r.projectiles.filter(p=>Math.abs(Math.atan2(p.vy,p.vx)-angle)<.2).length,3);
    }
    assert.ok(r.projectiles.every(p=>p.chains===(links.length===2?2:0)));
  }
  lightningStrike('ancestral_call');
  enemy(275,200);
  castSkill('lightning_strike',275,200);
  assert.equal(r.projectiles.length,3);
});

test('Lightning Strike projectile speed scales the range of every fan at fixed flight time',()=>{
  for (const [links,range] of [[[],580],[['faster_projectiles'],841],[['slower_projectiles'],406]]) {
    lightningStrike('ancestral_call',...links);
    enemy(275,200);
    enemy(200,340);
    enemy(200,60);
    const inside=enemy(200+range-30,200), outside=enemy(200+range+40,200);
    castSkill('lightning_strike',1000,200);
    const shots=[...r.projectiles];
    assert.equal(shots.length,9);
    for (const shot of shots) {
      close(shot.life,580/1100);
      close(Math.hypot(shot.vx,shot.vy)*shot.life,range);
    }
    const center=shots.find(p=>Math.abs(p.vy)<1 && p.vx>0);
    tick(36);
    close(center.x-200,range);
    assert.ok(inside.hp<inside.maxHp);
    assert.equal(outside.hp,outside.maxHp);
  }
});

test('Lightning Strike chains to off-axis enemies and retains independently added pierce',t=>{
  t.mock.method(Math,'random',()=>.5);
  for (const [support,count] of [['chain',2],['greater_chain',3]]) {
    lightningStrike(support);
    const first=enemy(340,200), next=enemy(340,360);
    castSkill('lightning_strike',600,200);
    const shot=r.projectiles.find(p=>Math.abs(p.vy)<1);
    assert.equal(shot.chains,count);
    assert.equal(shot.pierces,0);
    tick(22);
    assert.ok(first.hp<first.maxHp && next.hp<next.maxHp);
    assert.ok(shot.hitSet.has(first.id) && shot.hitSet.has(next.id));
  }
  lightningStrike();
  const first=enemy(340,200), behind=enemy(470,200);
  castSkill('lightning_strike',600,200);
  tick(22);
  assert.ok(first.hp<first.maxHp && behind.hp<behind.maxHp);
  lightningStrike('chain','pierce');
  castSkill('lightning_strike',600,200);
  assert.ok(r.projectiles.every(p=>p.pierces===3 && p.chains===2));
});

test('both conversion endpoints grant levels, then resistance affects hits but not ailment base',t=>{
  t.mock.method(Math,'random',()=>.5);
  prepare('molten_strike');
  const st={gear:{physicalLevel:1,elementalLevel:2,chaosLevel:4},weapon:{physMin:100,physMax:100},rawFlatDmg:0};
  for(const [id,elem,pct] of [['lightning_strike','light',50],['frost_blades','cold',60],['molten_strike','fire',60],['caustic_arrow','chaos',60]]) {
    assert.equal(gearSkillLevel(SKILLS[id],st),elem==='chaos'?5:3);
    const bd=calculateSkillDamage({},id,st);
    close(bd.base[elem],SKILLS[id].dmg*pct);
    close(bd.dmgMap[AILMENT_BASE].phys,SKILLS[id].dmg*(100-pct));
  }
  const bd=calculateSkillDamage({},'molten_strike',st);
  const a=enemy(), b=enemy();
  b.mods=[{id:'elem_resistant'}];
  for(const e of [a,b]) applyDamage(e,bd.totalDmg,'fire',[],'molten_strike',false,false,bd.dmgMap);
  close(b.hp-a.hp,bd.base.fire*.4);
  close(bd.dmgMap[AILMENT_BASE].fire,78);
});

for (const id of ids) test(id+' casts, previews and damages a target',t=>{
  t.mock.method(Math,'random',()=>.5);
  prepare(id);
  const target=enemy(290,200);
  assert.ok(Number.isFinite(computeSkillMetrics(id).totalDps));
  castSkill(id,290,200);
  assert.ok(r.player.mp<500);
  tick(90);
  assert.ok(Number.isFinite(target.hp) && target.hp<target.maxHp,id+' hp '+target.hp);
});

for (const id of [...ids,'storm_brand','armageddon_brand','penance_brand','arcanist_brand','bane']) test(id+' breaks Legion stasis without damaging the warrior',t=>{
  t.mock.method(Math,'random',()=>.5);
  const hero=prepare(id);
  if (id==='arcanist_brand') hero.brandTriggers.arcanist_brand=['ice_nova'];
  const target=Object.assign(enemy(290,200),{isLegion:true,inStasis:true,stasisHp:1});
  castSkill(id,290,200);
  tick(id==='penance_brand'?130:90);
  assert.equal(target.brokenOut,true);
  if (id==='bane') assert.equal(target.bane,undefined);
  assert.equal(target.hp,target.maxHp);
});

test('Storm Brand moves to the next intact shell after a breakout',()=>{
  prepare('storm_brand');
  const first=Object.assign(enemy(290),{inStasis:true,stasisHp:1});
  const next=Object.assign(enemy(440),{inStasis:true,stasisHp:100000});
  castSkill('storm_brand',290,200);
  updateBrands(.01);
  assert.equal(first.brokenOut,true);
  updateBrands(.01);
  assert.equal(r.brands[0].attachedEnemyId,next.id);
  assert.ok(next.stasisHp<100000);
});

test('a spell totem targets intact shells and skips those already broken',()=>{
  const hero=prepare('rolling_magma');
  hero.skillSockets.rolling_magma=1;
  hero.skillSupports.rolling_magma=['spell_totem'];
  Object.assign(enemy(250),{inStasis:true,brokenOut:true,stasisHp:0});
  const target=Object.assign(enemy(450),{inStasis:true,stasisHp:1});
  castSkill('rolling_magma',290,200);
  assert.equal(r.totems.length,1);
  tick(120);
  assert.equal(target.brokenOut,true);
  assert.equal(target.hp,target.maxHp);
});

test('Scourge Arrow pierces a packed Legion group and its thorns break nearby shells',t=>{
  t.mock.method(Math,'random',()=>.5);
  prepare('scourge_arrow');
  const frozen={isLegion:true,inStasis:true,stasisHp:1};
  const pack=Array.from({length:8},()=>Object.assign(enemy(300),frozen));
  const side=Object.assign(enemy(440,280),frozen);
  castSkill('scourge_arrow',440,200);
  tick(30);
  assert.equal(pack.filter(e=>e.brokenOut).length,pack.length);
  assert.equal(side.stasisHp,1);
  tick(60);
  assert.equal(side.brokenOut,true);
});

test('Cold Snap respects cast time and consumes frenzy only to bypass cooldown',()=>{
  prepare('cold_snap');
  r.player.charges.frenzy=2;
  castSkill('cold_snap',300,200);
  castSkill('cold_snap',300,200);
  assert.equal(r.player.charges.frenzy,2);
  tick(40);
  castSkill('cold_snap',300,200);
  assert.equal(r.player.charges.frenzy,1);
});

test('Wintertide ramps to 20 without hitting, then pulses on detachment',()=>{
  prepare('wintertide_brand');
  const e=enemy();
  castSkill('wintertide_brand',300,200);
  updateBrands(.01);
  const b=r.brands[0], first=b.winterDps;
  for(let i=0;i<20;i++) updateBrands(.25);
  assert.equal(b.winterStages,20);
  close(b.winterDps,first*5/1.2);
  e.dead=true;
  updateBrands(.01);
  assert.ok(r.effects.some(f=>f.type==='gem_ground' && f.skillId==='wintertide_brand'));
});

test('each Explosive Arrow burns and explodes on its own',t=>{
  t.mock.method(Math,'random',()=>.5);
  const loss=(shots,gap=0)=>{
    prepare('explosive_arrow');
    const e=enemy();
    e.hp=e.maxHp=1e9;
    const steps=[];
    for(let i=0;i<shots;i++) {
      castSkill('explosive_arrow',300,200,true);
      tick(gap);
    }
    // Ignites tick between explosions, so keep only the drops of whole hits.
    for(let i=0;i<150;i++) {
      const before=e.hp;
      e.ailments=undefined;
      tick(1);
      if(before-e.hp>1) steps.push([i,before-e.hp]);
    }
    return {e,steps,total:steps.reduce((n,[,d])=>n+d,0)};
  };
  const one=loss(1);
  assert.equal(one.steps.length,1);
  const two=loss(2,30);
  assert.equal(two.steps.length,2);
  assert.ok(Math.abs(two.steps[1][0]-two.steps[0][0]-30)<=1);
  for(const [,d] of two.steps) close(d/one.total,1);
  close(loss(5).total/one.total,5);
  // The limit counts arrows stuck at the same time.
  close(loss(25).total/one.total,20);
});

test('stuck arrows share one visual per enemy and free their slot after exploding',()=>{
  prepare('explosive_arrow');
  const a=enemy(), b=enemy(300,500);
  const shot={skillId:'explosive_arrow',burstRadius:60,elem:'fire',dmg:1,supps:[],color:'#fff'};
  for(let i=0;i<25;i++) embedFuse(shot,a);
  for(let i=0;i<3;i++) embedFuse(shot,b);
  const stacks=fuseStacks();
  assert.deepEqual([...stacks.values()].map(s=>s.count),[20,3]);
  assert.equal(stacks.get(a).last,r.effects.filter(f=>f.target===a).at(-1));
  tick(61);
  assert.equal(fuseStacks().size,0);
  embedFuse(shot,a);
  assert.equal(fuseStacks().get(a).count,1);
  assert.doesNotMatch(SKILLS.explosive_arrow.desc,/5%/);
});

test('Blade Flurry releases two hits only at six stages',t=>{
  t.mock.method(Math,'random',()=>.5);
  prepare('blade_flurry');
  const e=enemy();
  for(let i=0;i<5;i++){r.skillCds.blade_flurry=0;castSkill('blade_flurry',300,200)}
  const before=e.hp;
  r.skillCds.blade_flurry=0;
  castSkill('blade_flurry',300,200);
  const after=e.hp;
  tick(1);
  close(after-e.hp,2*(before-after));
});

test('Shock Nova shocks at the outer edge even below the usual threshold and overlaps the inner nova',t=>{
  t.mock.method(Math,'random',()=>.95);
  prepare('shock_nova');
  const e=enemy(330,200);
  castSkill('shock_nova',330,200);
  const after=e.hp;
  assert.ok(e.ailments.shockEffect>=.05);
  tick(6);
  assert.ok(e.hp<after);
});

test('Ice Spear changes form at 30% of its range and loses its innate pierce',()=>{
  prepare('ice_spear');
  castSkill('ice_spear',700,200);
  const pr=r.projectiles[0];
  tick(11);
  assert.equal(pr.pierces,1);
  tick(1);
  assert.equal(pr.secondForm,true);
  assert.equal(pr.pierces,0);
});

test('Elemental Hit never repeats an element or mixes damage types',()=>{
  prepare('elemental_hit');
  let previous;
  for(let i=0;i<20;i++) {
    castSkill('elemental_hit',500,200,true);
    const pr=r.projectiles.at(-1);
    assert.notEqual(pr.elem,previous);
    assert.deepEqual(Object.keys(pr.dmgMap).filter(k=>pr.dmgMap[k]>0),[pr.elem]);
    previous=pr.elem;
  }
});

test('Frostblink lands immediately on the cursor and chills both endpoints regardless of enemy count',()=>{
  prepare('frostblink');
  for(let i=0;i<6;i++) enemy(200+i*5,200);
  const params=castSkill('frostblink',430,200);
  close(params.stepCd,.85);
  close(r.player.x,430);
  assert.ok(!r.skillCds.frostblink);
  close(r.skillChargeUseLock.frostblink,.85);
  assert.deepEqual(r.effects.filter(f=>f.type==='gem_ground').map(f=>f.x),[200,430]);
});

test('Detonate Dead consumes a remnant once and limits boss damage',async()=>{
  const {recordRemnant,castModifiers}=await load('engine/activeSkills');
  prepare('detonate_dead');
  const e=enemy();
  recordRemnant({...e,maxHp:2000});
  const modifiers=()=>castModifiers(SKILLS.detonate_dead,e);
  close(modifiers().corpseBonus,120);
  close(modifiers().corpseBonus,6000);
  e.isBoss=true;
  close(modifiers().corpseBonus,48);
});

test('Earthquake queues only one fissure and deals a larger delayed hit',t=>{
  t.mock.method(Math,'random',()=>.5);
  prepare('earthquake');
  const e=enemy();
  castSkill('earthquake',300,200,true);
  castSkill('earthquake',300,200,true);
  assert.equal(r.effects.filter(f=>f.fissure).length,1);
  const before=e.hp;
  tick(61);
  close(before-e.hp,1.25*(e.maxHp-before));
});
