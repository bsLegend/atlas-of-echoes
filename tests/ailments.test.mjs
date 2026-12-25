import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile:false, server:{middlewareMode:true,hmr:false,ws:false}, optimizeDeps:{noDiscovery:true}
});
after(()=>server.close());
const load = name => server.ssrLoadModule('/src/'+name+'.ts');
const { applyHitAilments, tickEnemyAilments, getAilmentThreshold, actionSpeed, spread, taken } = await load('engine/ailments');
const { simulation } = await load('engine/clock');
const { getSupportDefs } = await load('data/supports');
const canvas = { getContext:()=>({}), style:{}, addEventListener(){} };
globalThis.document = {getElementById:()=>canvas,createElement:()=>canvas,addEventListener(){}};
globalThis.window = {addEventListener(){}};
const { createNewSave } = await load('state/save');
const { setState,runtime } = await load('state/store');
const { computeSkillDamageBreakdown,getPlayerStats,scaleDmgMap,AILMENT_BASE } = await load('state/stats');
const { grantGemXp } = await load('state/gems');
const { applyDamage, createHitBatch, killEnemy } = await load('engine/combat');
const { rebuildSpatial, findEnemiesNear, hitEnemiesInRadius } = await load('engine/spatial');
const { ascCombat,tickAscendancy } = await load('engine/ascendancyEffects');
const { killEvents } = await load('engine/passiveCombat');

const { PASSIVE_NODES } = await load('data/passiveTree');
const enemy = (props={}) => ({maxHp:1000,...props});
const hit = (e,base,stats={},opts={}) => applyHitAilments({enemy:e,hit:base,base,stats,...opts});
const close = (x,y) => assert.ok(Math.abs(x-y)<1e-8, x+' != '+y);

test('area hits reuse stats until a charge, buff or kill changes combat state',()=>{
  setState(createNewSave('duelist'));
  const p = runtime.player;
  const { charges, rage } = p;
  try {
    p.charges = { end:0, frenzy:0, power:0 };
    p.rage = 0;
    const batch = createHitBatch(['combustion']);
    const first = batch.stats();
    assert.equal(batch.stats(),first);
    p.charges.power++;
    assert.equal(batch.stats().effPower,1);
    p.rage = 3;
    const buffed = batch.stats();
    assert.equal(buffed.rage,3);
    killEnemy({exileSummon:true});
    assert.notEqual(batch.stats(),buffed);
  } finally { Object.assign(p,{ charges, rage }); }
});

test('Master Toxicist chains the strongest poison once per death in a dense pack',()=>{
  const hero = createNewSave('ranger');
  hero.ascendancyId = 'pathfinder';
  hero.allocatedAscendancyNodes = ['0','32662','59800','20480','40813','6038','1697'];
  setState(hero);
  const st = getPlayerStats();
  const { enemies, mode } = runtime;
  try {
    runtime.mode = 'map';
    const pack = runtime.enemies = Array.from({length:80},(_,id)=>enemy({id,x:100+id,y:100}));
    rebuildSpatial();
    const poison = {type:'poison',magnitude:10,remaining:1,maxDuration:2};
    spread(pack[0],[poison,{...poison,magnitude:30},{...poison,magnitude:20}]);
    const survivor = pack.at(-1);
    spread(survivor,[poison,poison]);
    for (let i=0;i<pack.length-1;i++) {
      pack[i].dead = true;
      killEvents(st,pack[i],true);
      assert.equal(survivor.ailments.poisonStacks,2+i+1);
      assert.equal(survivor.ailments.instances.at(-1).magnitude,30);
    }
    close(tickEnemyAilments(survivor,1,false),20+79*30);
    assert.equal(survivor.ailments.poisonStacks,0);
  } finally {
    Object.assign(runtime,{enemies,mode});
    rebuildSpatial();
  }
});

test('Bringer of Ruin transfers elemental ailments without multiplying bleed stacks',()=>{
  const { enemies, mode } = runtime;
  try {
    runtime.mode = 'map';
    const victim = enemy({x:100,y:100,dead:true});
    const target = enemy({x:120,y:100});
    runtime.enemies = [victim,target];
    rebuildSpatial();
    spread(victim,['bleed','decay','chill','ignite'].map(type=>({type,magnitude:.2,remaining:1,maxDuration:1})));
    killEvents({tree:{a:id=>id===258,has:()=>false,m:()=>false}},victim,false);
    assert.deepEqual(target.ailments.instances.map(i=>i.type),['chill','ignite']);
  } finally {
    Object.assign(runtime,{enemies,mode});
    rebuildSpatial();
  }
});

test('a lethal area hit reuses unchanged stats and still awards each kill',()=>{
  const hero = createNewSave('duelist');
  hero.level = 100;
  // Gem level-ups also invalidate stats, even at character level 100.
  grantGemXp(hero, Number.MAX_SAFE_INTEGER);
  // Random starter affixes can restore mana on kill and invalidate the batch.
  hero.equipped = {};
  setState(hero);
  const { enemies, mode, effects, floaters, particles } = runtime;
  const rand = Math.random;
  try {
    Math.random = ()=>0.99;
    Object.assign(runtime,{mode:'map', effects:[], floaters:[], particles:[],
      enemies:Array.from({length:100},(_,id)=>enemy({id,x:100+id%10,y:100,hp:1,mods:[],rarity:'normal'}))});
    rebuildSpatial();
    const batch = createHitBatch([]);
    const stats = batch.stats();
    for (const e of runtime.enemies) applyDamage(e,10000,'phys',[],null,false,false,{phys:10000},{},batch);
    assert.equal(hero.tracker.kills.total,100);
    assert.ok(runtime.enemies.every(e=>e.dead));
    assert.equal(batch.stats(),stats);
    hero.level--;
    assert.notEqual(batch.stats().maxHp,stats.maxHp);
  } finally {
    Math.random = rand;
    Object.assign(runtime,{ enemies, mode, effects, floaters, particles });
    rebuildSpatial();
  }
});

test('overlapping Shatters hit every target and rebuilding cells removes stale targets',()=>{
  setState(createNewSave('duelist'));
  const { enemies, mode, effects, floaters } = runtime;
  const rand = Math.random;
  try {
    Math.random = ()=>0.99;
    runtime.mode = 'map';
    runtime.effects = [];
    runtime.floaters = [];
    runtime.enemies = Array.from({length:8},(_,id)=>enemy({
      id,x:156+id,y:5,hp:100000,maxHp:100000,mods:[],rarity:'normal'
    }));
    rebuildSpatial();
    for (const e of runtime.enemies) spread(e,[{type:'freeze',magnitude:1,remaining:2,maxDuration:2}]);
    const reference = structuredClone(runtime.enemies[0]);
    applyDamage(reference,100,'cold',[],null,false,false,{cold:100});
    for (let i=0; i<8; i++) applyDamage(reference,90,'cold',[],null,false,true,{cold:90});
    hitEnemiesInRadius(160,5,80,100,'cold',[],null,true,false,{cold:100});
    assert.equal(runtime.effects.filter(ef=>ef.type==='nova').length,8);
    for (const e of runtime.enemies) close(e.hp,reference.hp);
    // Under heavy visual load the same overlapping hits share a flash.
    runtime.effects = Array.from({length:40},()=>({type:'telegraph'}));
    for (const e of runtime.enemies) e.hp=100000;
    hitEnemiesInRadius(160,5,80,100,'cold',[],null,true,false,{cold:100});
    assert.equal(runtime.effects.filter(ef=>ef.type==='nova').length,1);
    for (const e of runtime.enemies) close(e.hp,reference.hp);
    runtime.enemies[0].dead = true;
    runtime.enemies[1].x = 800;
    rebuildSpatial();
    assert.deepEqual(findEnemiesNear(160,5,80),runtime.enemies.slice(2));
    assert.deepEqual(findEnemiesNear(800,5,80),[runtime.enemies[1]]);
  } finally {
    Math.random = rand;
    Object.assign(runtime,{ enemies, mode, effects, floaters });
    rebuildSpatial();
  }
});

test('only an enemy that was already Frozen can Shatter',()=>{
  setState(createNewSave('duelist'));
  const { enemies, mode, effects, floaters } = runtime;
  const rand = Math.random;
  try {
    Math.random = ()=>0.99;
    runtime.mode = 'map';
    const bursts = (type, dmgMap) => {
      runtime.effects = [];
      runtime.floaters = [];
      runtime.enemies = [enemy({id:1,x:156,y:5,hp:100000,maxHp:100000,mods:[],rarity:'normal'})];
      rebuildSpatial();
      const [e] = runtime.enemies;
      if (type) spread(e,[{type,magnitude:type==='freeze' ? 1 : 0.2,remaining:2,maxDuration:2}]);
      applyDamage(e,100,'cold',[],null,true,false,dmgMap);
      return runtime.effects.filter(ef=>ef.type==='nova').length;
    };
    for (const type of [null,'chill','shock']) assert.equal(bursts(type,{cold:100}),0);
    assert.equal(bursts(null,{cold:1e6}),0,'the hit that freezes must not Shatter');
    assert.equal(bursts('freeze',{cold:100}),1);
    assert.equal(bursts('freeze',{phys:100}),1);
    assert.equal(bursts('freeze',{light:100}),0);
  } finally {
    Math.random = rand;
    Object.assign(runtime,{ enemies, mode, effects, floaters });
    rebuildSpatial();
  }
});

test('packed proliferation matches unpruned effects through expirations and stacking rules',()=>{
  const compact = enemy(), full = enemy({isDummy:true});
  const effects = ['shock','chill','ignite','freeze','sap','scorch','brittle'];
  for (let i=0;i<500;i++) {
    const instances = effects.map((type,j)=>({
      type, magnitude:((i*17+j)%13+1)/40, remaining:1+i%4, maxDuration:1+i%4,
      combustion:type==='ignite' && i%5===0 ? .12 : 0
    }));
    spread(compact,instances);
    spread(full,instances);
  }
  assert.ok(compact.ailments.instances.length<50);
  assert.equal(full.ailments.instances.length,3500);
  for (const e of [compact,full]) {
    hit(e,{}, {asc:{strikeTwice:true,heavySnows:true}});
    for (const type of ['poison','bleed']) {
      spread(e,Array(12).fill({type,magnitude:10,remaining:2,maxDuration:2}));
      assert.equal(e.ailments.instances.filter(i=>i.type===type).length,12);
    }
  }
  for (let i=0;i<9;i++) {
    const {instances:left,...a}=compact.ailments, {instances:right,...b}=full.ailments;
    assert.deepEqual(a,b);
    close(tickEnemyAilments(compact,.5,true),tickEnemyAilments(full,.5,true));
  }
});

test('redundant direct effects still propagate and weaker runners-up resume after expiry',()=>{
  const e=enemy(), neighbour=enemy();
  const stats={asc:{strikeTwice:true}};
  hit(e,{light:1000},stats,{isCrit:true});
  hit(e,{light:1000},stats,{isCrit:true});
  const weaker=hit(e,{light:100},stats,{isCrit:true});
  assert.equal(e.ailments.instances.length,2);
  spread(neighbour,weaker);
  assert.ok(neighbour.ailments.shockEffect>0);
  spread(e,[{type:'shock',magnitude:.1,remaining:3,maxDuration:3,combustion:0}]);
  close(e.ailments.shockEffect,.75);
  tickEnemyAilments(e,2,false);
  close(e.ailments.shockEffect,.075);
});

test('incremental spread retains weaker effects when the strongest expires',()=>{
  const e = enemy();
  for (const [magnitude,remaining] of [[0.2,2],[0.4,1],[0.1,3]]) {
    spread(e,[{type:'shock',magnitude,remaining,maxDuration:remaining}]);
  }
  close(e.ailments.shockEffect,0.4);
  tickEnemyAilments(e,1,false);
  close(e.ailments.shockEffect,0.2);
  tickEnemyAilments(e,1,false);
  close(e.ailments.shockEffect,0.1);
});

test('threshold, post-mitigation damage, strict discard and caps',()=>{
  for (const props of [{isBoss:true},{rogueExile:{}},{isPinnacleBoss:true}]) assert.equal(getAilmentThreshold(enemy(props)),350);
  for (const rarity of ['normal','magic','rare']) assert.equal(getAilmentThreshold(enemy({rarity})),1000);
  const e=enemy();
  assert.deepEqual(hit(e,{light:1000,cold:1000},{},{hit:{light:1,cold:1},isCrit:true}),[]);
  assert.equal(e.ailments.shockEffect,0);
  hit(e,{light:10,cold:10},{shockEffectMod:50},{isCrit:true});
  close(e.ailments.shockEffect,0.75*0.01**0.4);
  close(e.ailments.chillEffect,0.5*0.01**0.4);
  assert.equal(e.ailments.isFrozen,false);
  hit(e,{light:1000,cold:1000},{},{isCrit:true});
  close(e.ailments.shockEffect,0.5);
  close(e.ailments.chillEffect,0.3);
  assert.equal(actionSpeed(e),0);
  tickEnemyAilments(e,3,false);
  assert.equal(actionSpeed(e),1);
});

test('Freeze duration and boss floor',()=>{
  const e=enemy({isBoss:true});
  hit(e,{cold:17.5},{freezeChance:100});
  close(e.ailments.instances.find(i=>i.type==='freeze').remaining,0.3);
  close(actionSpeed(e),0.3);
  tickEnemyAilments(e,0.3,false);
  assert.equal(e.ailments.isFrozen,false);
  hit(e,{cold:35},{freezeChance:100,freezeDuration:50});
  close(e.ailments.instances.find(i=>i.type==='freeze').remaining,0.9);
});

test('small cold hits freeze together within 1 s, at most once every 3 s',()=>{
  const wait=seconds=>{ for(let i=0;i<Math.round(seconds*30);i++) simulation.advance(1000/30,()=>{},()=>false); };
  const frozen=(e,cold,stats={freezeChance:100},opts={})=>hit(e,{cold},stats,opts).find(i=>i.type==='freeze');
  // A maximum life of 1000 needs 50 cold damage for 0.3 s.
  const e=enemy();
  assert.equal(frozen(e,20),undefined);
  assert.equal(frozen(e,20),undefined);
  close(frozen(e,20).remaining,0.36);
  // The total starts over and the enemy is on cooldown.
  for(let i=0;i<5;i++) assert.equal(frozen(e,20),undefined);
  // Big hits ignore the cooldown.
  close(frozen(e,100).remaining,0.6);
  close(frozen(e,100).remaining,0.6);
  wait(2.9);
  for(let i=0;i<5;i++) assert.equal(frozen(e,20),undefined);
  wait(0.2);
  assert.ok(frozen(e,20),'hits from the last second still count');

  const slow=enemy();
  for(let i=0;i<10;i++) { assert.equal(frozen(slow,20),undefined); wait(0.5); }

  const lucky=enemy();
  for(let i=0;i<10;i++) assert.equal(frozen(lucky,20,{}),undefined,'no freeze chance');
  assert.equal(frozen(lucky,30,{},{isCrit:true}),undefined,'earlier hits did not count');
  assert.ok(frozen(lucky,30,{},{isCrit:true}),'critical hits count');

  const immune=enemy();
  for(let i=0;i<5;i++) assert.equal(frozen(immune,30,{freezeChance:100,cannotInflict:{freeze:true}}),undefined);
  assert.equal(hit(enemy(),{light:1000},{freezeChance:100}).some(i=>i.type==='freeze'),false);
});

test('Secrets replaces standard ailments and respects minima, caps and Elemental Focus',()=>{
  const e=enemy(), s={secretsOfSuffering:true}, opts={isCrit:true};
  const all={fire:1000,light:1000,cold:1000};
  assert.deepEqual(hit(e,{fire:0.01,cold:1,light:0.1},s,opts),[]);
  assert.deepEqual(hit(e,all,s,{...opts,supports:getSupportDefs(['elemental_focus'])}),[]);
  assert.deepEqual(hit(e,all,s,opts).map(i=>i.type),['scorch','brittle','sap']);
  close(e.ailments.scorchEffect,0.3);
  close(e.ailments.brittleEffect,0.06);
  close(e.ailments.sapEffect,0.2);
  close(taken(e,true),1.15);
  tickEnemyAilments(e,4,false);
  close(taken(e,true),1);
});

test('Ignite snapshots base, strongest takes precedence and weaker resumes mid-frame',()=>{
  const e=enemy();
  hit(e,{fire:200},{igniteChance:100},{hit:{fire:9000}});
  close(tickEnemyAilments(e,3,false),540);
  hit(e,{fire:100},{igniteChance:100});
  close(tickEnemyAilments(e,2,false),270);
  close(tickEnemyAilments(e,5,false),180);
  assert.equal(e.ailments.isIgnited,false);
});

test('Bleed requires attacks, ignores armour, respects movement, Aggravation and Crimson Dance',()=>{
  const e=enemy({mods:[{id:'armored'}]}), opts={isAttack:true};
  assert.deepEqual(hit(e,{phys:100},{bleedChance:100}),[]);
  hit(e,{phys:100},{bleedChance:100},opts);
  close(tickEnemyAilments(e,1,false),70);
  close(tickEnemyAilments(e,1,true),210);
  hit(e,{phys:100},{bleedChance:100,aggravated:true},opts);
  close(tickEnemyAilments(e,1,false),210);
  const d=enemy();
  for(let n=1;n<=9;n++) hit(d,{phys:100*n},{bleedChance:100,crimsonDance:true},opts);
  assert.equal(d.ailments.bleedStacks,8);
  close(tickEnemyAilments(d,1,true),44*31.5);
});

test('Poison stacks independently without a cap and faster damage conserves total',()=>{
  const e=enemy();
  for(let i=0;i<120;i++) hit(e,{phys:50,chaos:50},{poisonChance:100,fasterPoison:100});
  close(tickEnemyAilments(e,0.5,false),3600);
  hit(e,{chaos:100},{poisonChance:100});
  assert.equal(e.ailments.poisonStacks,121);
  close(tickEnemyAilments(e,0.5,false),3615);
  assert.equal(e.ailments.poisonStacks,1);
  close(tickEnemyAilments(e,2,false),45);
});

test('critical multiplier, resistances, supports and proliferation',()=>{
  const e=enemy({mods:[{id:'elem_resistant'}]});
  const stacks=hit(e,{fire:100},{perfectAgony:true,fireDotMulti:20},{isCrit:true,critMultiplier:2,
    supports:getSupportDefs(['deadly_ailments','unbound_ailments','combustion'])});
  close(stacks[0].remaining,5.8);
  const other=enemy();
  spread(other,stacks);
  const expected=90*1.7*1.45*1.25*1.2;
  close(tickEnemyAilments(e,1,false),expected*0.7);
  close(tickEnemyAilments(other,1,false),expected*1.1);
  close(stacks[0].remaining,4.8);
  close(hit(enemy(),{fire:100},{},{isCrit:true})[0].magnitude,135);
});

test('real skill hits keep their converted base and dummy ticks without ascendancy',()=>{
  const save=createNewSave('duelist');
  setState(save);
  const st=getPlayerStats();
  const bd=computeSkillDamageBreakdown('fireball',st);
  const boosted=computeSkillDamageBreakdown('fireball',{...st,spellIncrease:500,moreSpellDmg:100});
  assert.ok(boosted.totalDmg>bd.totalDmg);
  close(scaleDmgMap(boosted.dmgMap,0.5)[AILMENT_BASE].fire,bd.base.fire/2);
  const dummy={isDummy:true,x:0,y:0};
  const rand=Math.random;
  try {
    Math.random=()=>0.99;
    applyDamage(dummy,boosted.totalDmg,'fire',['combustion','elem_prolif','fire'],'fireball',false,false,boosted.dmgMap);
    const d=ascCombat().dummy;
    assert.ok(d.ailments.isIgnited);
    const before=runtime.dummyDps.dmg;
    tickAscendancy(1,st);
    close(runtime.dummyDps.dmg-before,d.ailments.instances.find(i=>i.type==='ignite').magnitude*1.1);
  } finally { Math.random=rand; }
});

test('passive bonuses and unique flags reach combat stats',()=>{
  const save=createNewSave('ranger');
  setState(save);
  for (const name of ['Crimson Dance','Perfect Agony']) {
    const n=Object.values(PASSIVE_NODES).find(n=>n.name===name);
    assert.ok(n.desc.length>5,name);
    save.allocatedNodes.push(n.id);
  }
  save.allocatedNodes.push(31473,44955);
  save.equipped.weapon = null; // Isolate passives from random bow ailments.
  save.equipped.amulet={fx:'interrogation'};
  save.equipped.gloves={fx:'haemo',stats:{bleedChance:25}};
  save.equipped.boots={fx:'legacy_fury'};
  const s=getPlayerStats();
  assert.ok(s.perfectAgony && s.crimsonDance && s.secretsOfSuffering);
  assert.equal(s.bleedChance,50);
  assert.equal(s.freezeChance,18);
  assert.equal(s.bleedDamage,70);
  assert.equal(s.scorchEffectMod,35);
});

test('Elemental Overload is skill-specific on the dummy, lasts 8s and disables critical bonus',()=>{
  const save=createNewSave('duelist');
  save.allocatedNodes.push(Object.values(PASSIVE_NODES).find(n=>n.name==='Elemental Overload').id);
  setState(save);
  const rand=Math.random;
  runtime.player.eoSkills={};
  try {
    Math.random=()=>0;
    const cast=id=>{
      const before=runtime.dummyDps.dmg;
      applyDamage({isDummy:true,x:0,y:0},100,'fire',[],id);
      return runtime.dummyDps.dmg-before;
    };
    close(cast('fireball'),90);
    close(cast('fireball'),126);
    close(cast('meteor'),90);
    assert.equal(runtime.player.eoSkills.fireball,8);
    const ignites=ascCombat().dummy.ailments.instances;
    close(ignites[1].magnitude,1.4*ignites[0].magnitude);
  } finally { Math.random=rand; }
});

test('Overcharge scales Shock and Sap only, and Swift Affliction shortens poisons',()=>{
  const e=enemy();
  hit(e,{light:10,cold:10,chaos:100},{sapChance:100,shockChance:100,poisonChance:100},
    {supports:getSupportDefs(['overcharge','swift_affliction'])});
  close(e.ailments.shockEffect,0.5*0.05**0.4);
  close(e.ailments.sapEffect,0.05**0.4/3);
  close(e.ailments.chillEffect,0.5*0.01**0.4);
  const poison=e.ailments.instances.find(i=>i.type==='poison');
  close(poison.remaining,1.6);
  close(poison.magnitude,40.2);
});

test('specific DoT supports, critical ailments, Sadism and Bloodlust',()=>{
  const apply=(ids,isCrit=false)=>hit(enemy(),{fire:100,phys:100},{igniteChance:100,poisonChance:100,bleedChance:100},
    {supports:getSupportDefs(ids),isCrit,isAttack:true});
  const list=apply(['burning_damage','vile_toxins','bloodlust','sadism']);
  close(list.find(i=>i.type==='ignite').magnitude,90*1.36*1.65);
  close(list.find(i=>i.type==='poison').magnitude,30*1.3*1.65);
  close(list[0].remaining,4*0.45/1.65);
  assert.ok(!list.some(i=>i.type==='bleed'));
  close(apply(['crit_strike_affliction'],true)[0].magnitude,90*1.9*1.2);
});

test('Bonechill expires with Chill, Decay ticks once and Rupture speeds up Bleed',()=>{
  const e=enemy();
  hit(e,{cold:100},{},{supports:getSupportDefs(['bonechill','decay']),skillLevel:2});
  assert.ok(e.ailments.bonechill);
  close(tickEnemyAilments(e,2,false),92);
  assert.ok(!e.ailments.bonechill);
  close(tickEnemyAilments(e,7,false),276);
  const target=enemy();
  hit(target,{phys:100},{bleedChance:100},{isCrit:true,isAttack:true,supports:getSupportDefs(['rupture'])});
  close(tickEnemyAilments(target,1,false),70*1.5*1.25);
  close(target.ailments.instances[0].remaining,3.75);
});

test('more Damage over Time scales Decay',()=>{
  const e=enemy();
  hit(e,{cold:100},{moreDot:32},{supports:getSupportDefs(['decay']),skillLevel:2});
  close(tickEnemyAilments(e,2,false),92*1.32);
});
