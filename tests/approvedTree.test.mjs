import {test} from 'node:test';
import assert from 'node:assert/strict';
import data from '../src/data/approvedPassiveTree.json' with {type:'json'};
import builds from './fixtures/approvedTreeBuilds.json' with {type:'json'};
import {load,r,setup,enemy,getPlayerStats,applyDamage,castSkill} from './brandTotemFixture.mjs';
import { endgame } from './endgameHero.mjs';

const {createNewSave: freshSave,migrateSave}=await load('state/save');
const createNewSave = id => endgame(freshSave(id));
const {setState}=await load('state/store');
const {PASSIVE_NODES:nodes,getMasteryEffect}=await load('data/passiveTree');
const {statKeys,conditions}=await load('data/passiveModifiers');
const {chooseAscendancy,currentAscendancy,optionsFor,changeAscendancyNode,availablePoints}=await load('engine/ascendancy');
const {passivePath,passiveRefund}=await load('engine/treeRefund');
const {computeSkillCastParams,computeSkillDamageBreakdown}=await load('state/stats');
const {damagePlayer}=await load('engine/combat');
const {SKILLS}=await load('data/skills');
const classes=['marauder','ranger','witch','shadow','templar','duelist'];
const roundTrip=s=>migrateSave(JSON.parse(JSON.stringify(s)));
test('approved graph inventory, reciprocal edges, terminal masteries, stat mapping and wormholes',()=>{
  assert.equal(data.nodes.length,1437);
  assert.equal(data.asc.length,18);
  assert.equal(builds.length,18);
  assert.equal(data.asc.flatMap(d=>d.list).length,306);
  assert.equal(Object.keys(data.pools).length,23);
  assert.equal(new Set(Object.values(data.pools).flatMap(p=>p.effects.map(e=>e.id))).size,158);
  const portals=data.nodes.filter(n=>n.pair);
  assert.equal(portals.length,19);
  assert.equal(nodes[70109].links.length,24);
  assert.equal(nodes[70019],undefined);
  for(const n of portals) assert.equal(n.l.filter(id=>nodes[id].pair).length,18);
  for(const list of [data.nodes,...data.asc.map(d=>d.list)]){
    const map=new Map(list.map(n=>[n.id,n]));
    assert.equal(map.size,list.length);
    const visited=new Set([list.find(n=>n.t==='start').id]);
    for(const id of visited){
      const n=map.get(id);
      for(const to of n.l){
        assert.ok(map.get(to).l.includes(id));
        if(n.t!=='mastery') visited.add(to);
      }
      for(const k of Object.keys(n.stats??{})) assert.ok(statKeys[k],k);
      if(n.stack) assert.ok(statKeys[n.stack.k]);
      if(list===data.nodes){
        const adapted=nodes[id];
        assert.deepEqual([adapted.x,adapted.y,adapted.type,adapted.name],[n.x,n.y,n.t,n.name]);
        assert.deepEqual(adapted.l,n.l);
        if(n.t==='mastery'){
          assert.ok(n.l.every(i=>nodes[i].type==='notable'));
          assert.deepEqual(adapted.links,[]);
        }
        if(n.desc?.startsWith('+')&&!n.stack) assert.ok(conditions[id]);
      }
    }
    assert.equal(visited.size,list.length);
  }
});
for(const plan of builds) test('allocate, migrate, refund '+plan.spec,()=>{
  const hero=createNewSave(classes[plan.hero]);
  const root=data.starts[plan.hero];
  assert.deepEqual(hero.allocatedNodes,[root]);
  hero.level=100;
  hero.unspentPts=130;
  setState(hero);
  const option=optionsFor(hero.classId)[plan.sub];
  assert.equal(option.name,plan.spec);
  assert.ok(chooseAscendancy(option.id));
  const owned=new Set([root]);
  for(const [name,jump,walk] of plan.costs){
    assert.ok(data.nodes.filter(n=>n.name===name).some(n=>
      passivePath(owned,n.id)?.length===jump+1&&passivePath(owned,n.id,nodes,false)?.length===walk+1),name);
  }
  for(const id of plan.taken.slice(1)){
    const n=nodes[id];
    assert.ok(!owned.has(id));
    if(n.type==='mastery'){
      const effect=plan.choice[id];
      assert.ok(n.clusterNotables.some(i=>owned.has(i)));
      assert.ok(getMasteryEffect(n.masteryCat,effect));
      assert.ok(!Object.values(hero.allocatedMasteries).includes(effect));
      hero.allocatedMasteries[id]=effect;
    }else assert.equal(passivePath(owned,id).length,2);
    owned.add(id);
    hero.allocatedNodes.push(id);
    hero.unspentPts--;
  }
  assert.equal(hero.unspentPts,0);
  for(const id of plan.skill.slice(1)) assert.ok(changeAscendancyNode(String(id)));
  assert.equal(availablePoints(),0);
  assert.deepEqual(new Set(hero.allocatedAscendancyNodes),new Set(plan.skill.map(String)));
  const loaded=roundTrip(roundTrip(hero));
  setState(loaded);
  assert.equal(currentAscendancy().name,plan.spec);
  assert.deepEqual(new Set(loaded.allocatedNodes),owned);
  assert.deepEqual(loaded.allocatedMasteries,plan.choice);
  assert.equal(loaded.unspentPts,0);
  const st=getPlayerStats();
  for(const k of ['maxHp','maxMp','maxEs','armor','eva','crit','speed','dmg']) assert.ok(Number.isFinite(st[k]),k);
  for(const id of plan.skill.slice(1).reverse()) if(loaded.allocatedAscendancyNodes.includes(String(id))) assert.ok(changeAscendancyNode(String(id),true));
  assert.equal(availablePoints(),8);
  for(const id of plan.taken.slice(1).reverse()) if(owned.has(id)){
    const removed=passiveRefund(owned,root,id);
    assert.ok(removed.has(id));
    for(const i of removed){owned.delete(i);delete loaded.allocatedMasteries[i];loaded.unspentPts++;}
    loaded.allocatedNodes=[...owned];
  }
  assert.deepEqual(loaded.allocatedNodes,[root]);
  assert.equal(loaded.unspentPts,130);
  assert.equal(getPlayerStats().tree.flags.size,0);
  assert.equal(getPlayerStats().tree.familyCount,0);
});
test('main and fork allocation IDs are invalidated once, including a reused ascendancy name',()=>{
  for(const treeVersion of [4,5]){
    const s=createNewSave('ranger');
    Object.assign(s,{treeVersion,level:50,allocatedNodes:[1,39821,70109],unspentPts:49,
      ascendancyId:'deadeye',allocatedAscendancyNodes:['0','26067']});
    const result=roundTrip(roundTrip(s));
    assert.deepEqual(result.allocatedNodes,[50459]);
    assert.equal(result.unspentPts,51);
    assert.equal(result.ascendancyId,null);
    assert.equal(result.treeVersion,6);
  }
});
test('wand speed affects only compatible attacks, local defenses and attribute damage apply once',()=>{
  const hero=setup();
  hero.equipped.chest={stats:{eva:110}};
  hero.equipped.helm={stats:{es:120}};
  const base=getPlayerStats();
  hero.allocatedNodes=[56066,44103,23690,49772];
  const st=getPlayerStats();
  assert.ok(st.eva>=base.eva+110);
  assert.ok(st.maxEs>=base.maxEs+60);
  assert.equal(computeSkillCastParams('fireball',st).incSpdPct,computeSkillCastParams('fireball',base).incSpdPct);
  SKILLS.wand_test={...SKILLS.split_arrow,id:'wand_test',tags:['Attack','Projectile'],requiredWeaponTypes:['wand_1h']};
  try{
    assert.equal(computeSkillCastParams('wand_test',st).incSpdPct-computeSkillCastParams('wand_test',base).incSpdPct,9);
    hero.equipped.weapon.weaponType='sword_1h';
    assert.equal(computeSkillCastParams('wand_test',getPlayerStats()).incSpdPct,computeSkillCastParams('wand_test',base).incSpdPct);
  }finally{delete SKILLS.wand_test;}
  hero.equipped.weapon.stats.str=40;
  const damage=computeSkillDamageBreakdown('arc',getPlayerStats(),[],1);
  assert.ok(damage.base.fire>0);
});
test('cursed spell damage, hit ownership, totem sharing and instant attack mana leech',t=>{
  t.mock.method(Math,'random',()=>.9);
  const hero=setup();
  const foe=enemy();
  hero.allocatedNodes=[34591,1382,63150,64355];
  assert.equal(getPlayerStats().maxBrandsPerEnemy,2);
  const hit=()=>{const before=foe.hp;applyDamage(foe,100,'fire',[],'fireball');return before-foe.hp;};
  const normal=hit();
  foe.curses=[{id:'vulnerability',kind:'hex',level:1,effectMult:0}];
  assert.ok(hit()>normal);
  r.player.mp=0;
  applyDamage(foe,100,'phys',[],'cleave',false,true,null,{fromTotemId:9});
  assert.equal(r.player.mp,0);
  applyDamage(foe,100,'phys',[],'cleave');
  assert.ok(r.player.mp>0);
  r.totems=[{hp:100,maxHp:100,es:0,maxEs:0}];
  damagePlayer(100,false,{bypassMitigation:true});
  assert.equal(r.totems[0].hp,80);
  assert.equal(r.player.hp,420);
});
test('movement grants frenzy without the retired Field Medicine heal',()=>{
  const hero=setup();
  hero.allocatedNodes=[58921,41137];
  r.player.hp=200;
  hero.unlockedSkills.flame_dash=1;
  castSkill('flame_dash',250,200);
  assert.equal(r.player.hp,200);
  assert.equal(r.player.charges.frenzy,1);
});

test('description-only effects have an engine dispatch site',async()=>{
  const {readFileSync,readdirSync}=await import('node:fs');
  const code=['engine','state'].flatMap(dir=>{
    const folder=new URL('../src/'+dir+'/',import.meta.url);
    return readdirSync(folder).filter(f=>f.endsWith('.ts')).map(f=>readFileSync(new URL(f,folder),'utf8'));
  }).join('\n');
  for(const n of [...data.nodes,...data.asc.flatMap(d=>d.list)]){
    if(n.t==='keystone'){
      const key=nodes[n.id].stats.keystone;
      assert.ok(key && (code.includes("'"+key+"'") || code.includes('('+n.id+')')),n.name);
    }else if(n.desc && !['socket','start'].includes(n.t) && !n.stack && !conditions[n.id]){
      assert.match(code,new RegExp('\\b'+n.id+'\\b'),n.name+' '+n.id);
    }
  }
  for(const e of Object.values(data.pools).flatMap(p=>p.effects)){
    if(!e.stats) assert.ok(code.includes("'"+e.id+"'")||code.includes('"'+e.id+'"'),e.id);
  }
});
test('Thick Skin regeneration ends when leech ends or the passive is refunded',async()=>{
  const {mark,resetPassiveEvents}=await load('engine/passiveEvents');
  const hero=setup();
  hero.allocatedNodes=[19069];
  const base=getPlayerStats().lifeRegenPct;
  mark('leech');
  assert.equal(getPlayerStats().lifeRegenPct,base+2);
  resetPassiveEvents();
  assert.equal(getPlayerStats().lifeRegenPct,base);
  mark('leech');
  hero.allocatedNodes=[];
  assert.equal(getPlayerStats().lifeRegenPct,base);
  resetPassiveEvents();
});
test('mastery routes end at a linked notable followed by one paid choice',()=>{
  for(const n of data.nodes.filter(n=>n.t==='mastery')){
    const route=passivePath(new Set([50986]),n.id);
    assert.ok(n.l.includes(route.at(-2)));
    assert.equal(route.at(-1),n.id);
    assert.ok(route.slice(0,-1).every(i=>nodes[i].type!=='mastery'));
  }
});

test('Avatar of Fire converts Arc and scales fire hits',()=>{
  const hero=setup();
  const cast=id=>computeSkillDamageBreakdown(id,getPlayerStats(),[],1);
  const base=cast('fireball').totalDmg;
  assert.ok(cast('arc').dmgMap.light>0);
  hero.allocatedNodes=[44941];
  const arc=cast('arc');
  assert.ok(arc.dmgMap.fire>0);
  assert.equal(arc.dmgMap.light,0);
  assert.ok(Math.abs(cast('fireball').totalDmg/base-1.3)<1e-6);
});


test('retired Lightning Mastery refunds once and keeps the separate chain choice',()=>{
  const hero=createNewSave('witch');
  const mastery=Object.values(nodes).find(n=>n.masteryCat==='lightning' && n.type==='mastery');
  hero.allocatedNodes.push(...passivePath(new Set(hero.allocatedNodes),mastery.id).slice(1));
  hero.allocatedMasteries[mastery.id]='lightning_new1';
  hero.unspentPts=0;
  const result=roundTrip(roundTrip(hero));
  assert.equal(result.unspentPts,1);
  assert.deepEqual(result.allocatedNodes,hero.allocatedNodes.slice(0,-1));
  assert.deepEqual(result.allocatedMasteries,{});
  assert.ok(getMasteryEffect('lightning','light_chain'));
});

test('retired nodes and mastery refund once, preserving connected allocations',()=>{
  const hero=createNewSave('ranger');
  hero.allocatedNodes.push(39821,41137,46761,49481,58336,19730);
  hero.allocatedMasteries[46761]='life_pct';
  hero.unspentPts=0;
  const result=roundTrip(roundTrip(hero));
  assert.equal(result.unspentPts,5);
  assert.deepEqual(result.allocatedNodes,[50459,39821]);
  assert.deepEqual(result.allocatedMasteries,{});
  assert.ok(data.nodes.every(n=>n.t!=='minor'||!n.conditional));
});

test('local defenses respect item slots, implicits and bricked gear',()=>{
  const hero=setup(['Bannerman','Renowned Deeds']);
  Object.assign(hero.equipped,{
    chest:{stats:{armor:80,eva:60}},boots:{stats:{eva:20},implicits:[{stat:'armor',val:10}]},
    gloves:{stats:{armor:30,eva:50}},helm:{stats:{eva:80}}
  });
  const stats=()=>getPlayerStats().tree.v;
  assert.equal(stats().armor,100);
  assert.equal(stats().eva,95);
  hero.equipped.gloves.bricked=true;
  assert.equal(stats().armor,85);
  assert.equal(stats().eva,70);
  hero.allocatedNodes=[59866,4656,6383,34678,58271];
  assert.equal(stats().evaPct,78);
  assert.equal(stats().hpPct,10);
});

test('Intuition scales elemental attacks only and Flash Freeze affects cold ailments',()=>{
  const hero=setup([],{coldAttack:50});
  const cast=id=>computeSkillDamageBreakdown(id,getPlayerStats(),[],1);
  const spell=cast('fireball'),attack=cast('cleave');
  hero.allocatedNodes=[37504];
  assert.equal(getPlayerStats().tree.v.elemPen,10);
  assert.equal(cast('fireball').totalDmg,spell.totalDmg);
  assert.equal(cast('cleave').dmgMap.phys,attack.dmgMap.phys);
  assert.ok(cast('cleave').dmgMap.cold>attack.dmgMap.cold);
  const base=getPlayerStats();
  hero.allocatedNodes.push(17171);
  const st=getPlayerStats();
  for(const key of ['coldDmgPct','chillEffectMod','brittleEffectMod']) assert.equal(st[key]-base[key],30);
  assert.equal(st.freezeChance-base.freezeChance,15);
});

test('Brutal Blade scales sword hits and damaging ailments and grants frenzy on attack blocks',async t=>{
  const {applyHitAilments}=await load('engine/ailments');
  const hero=setup(['Brutal Blade'],{block:75,spellBlock:75,bleedChance:100});
  const bleed=()=>applyHitAilments({enemy:enemy(),base:{phys:100},hit:{phys:100},stats:getPlayerStats(),isAttack:true}).find(i=>i.type==='bleed').magnitude;
  const before=bleed(),base=getPlayerStats();
  hero.equipped.weapon.weaponType='sword_1h';
  assert.equal(getPlayerStats().attackIncrease-base.attackIncrease,24);
  assert.ok(Math.abs(bleed()-before-16.8)<1e-6);
  t.mock.method(Math,'random',()=>.15);
  damagePlayer(10,false,{spell:true});
  assert.equal(r.player.charges.frenzy,0);
  damagePlayer(10);
  assert.equal(r.player.charges.frenzy,1);
});

test('Longshot adds projectile damage linearly up to 700 units alongside Adjacent Animosity',t=>{
  t.mock.method(Math,'random',()=>.8);
  setup(['Longshot','Adjacent Animosity']);
  const st=getPlayerStats();
  assert.equal(st.gear.projectileSpeed,10);
  assert.equal(st.gear.projectileDamage,50);
  assert.equal(st.seqProjPierce,1);
  const damage=computeSkillDamageBreakdown('fireball',st,[],1);
  const hit=distance=>{
    const foe=enemy();
    applyDamage(foe,damage.totalDmg,'fire',[],'fireball',false,false,damage.dmgMap,{projectile:true,distance});
    return foe.maxHp-foe.hp;
  };
  const near=hit(0),mid=hit(350),far=hit(700);
  assert.ok(far>mid&&mid>near);
  assert.ok(Math.abs(mid-(near+far)/2)<1);
  assert.equal(hit(1200),far);
  const equivalent=computeSkillDamageBreakdown('fireball',{...st,gear:{...st.gear,projectileDamage:110}},[],1);
  assert.ok(Math.abs(far-near*equivalent.totalDmg/damage.totalDmg)<1);
});

test('Shadow route keeps its original bonuses alongside the reviewed additions',()=>{
  const hero=setup();
  const base=getPlayerStats();
  hero.allocatedNodes=[5823,35894,41689,27276,38129,63639,48477];
  const st=getPlayerStats();
  assert.equal(st.tree.v.attackSpeed,12);
  assert.equal(st.tree.v.castSpeed,24);
  assert.equal(st.tree.v.critMulti,28);
  assert.equal(st.dex-base.dex,20);
  assert.equal(st.int-base.int,20);
  assert.equal(st.tree.v.chaosDmgPct,24);
  assert.equal(st.tree.v.physDmgPct,24);
  assert.equal(st.tree.v.esPct,16);
  assert.equal(st.tree.v.spellDamage,36);
});

test('Thick Skin unlocks a paid Life Mastery that saves and refunds with its notable',()=>{
  const hero=createNewSave('ranger');
  const root=hero.allocatedNodes[0];
  const route=passivePath(new Set([root]),91484);
  assert.deepEqual(route.slice(-2),[19069,91484]);
  hero.allocatedNodes=route;
  hero.allocatedMasteries[91484]='life_flat';
  const restored=roundTrip(hero);
  assert.equal(restored.allocatedMasteries[91484],'life_flat');
  const removed=passiveRefund(new Set(restored.allocatedNodes),root,19069);
  assert.ok(removed.has(91484));
});

test('removed wand minor refunds once and keeps the Elder Power path connected',()=>{
  const hero=createNewSave('witch');
  hero.allocatedNodes=passivePath(new Set(hero.allocatedNodes),39521);
  assert.ok(!hero.allocatedNodes.includes(41476));
  hero.allocatedNodes.push(49779,41476,34625,56922);
  hero.unspentPts=0;
  const result=roundTrip(roundTrip(hero));
  assert.equal(result.unspentPts,3);
  assert.ok(result.allocatedNodes.includes(41476));
  assert.ok(nodes[39521].links.includes(41476));
});

test('reviewed bow, reservation and defensive passives grant the specified stats',()=>{
  const hero=setup();
  hero.allocatedNodes=[31508,13935,19919,58763,12246,46896,64769,58210];
  hero.equipped.offhand={offhandType:'shield',stats:{armor:100}};
  const {tree:{v},resEff}=getPlayerStats();
  assert.equal(v.bowDamage,38);
  assert.equal(v.physMulti,28);
  assert.equal(v.meleeDamage,undefined);
  assert.equal(resEff,14);
  assert.equal(v.armor,undefined);
  assert.equal(v.block,3);
  assert.equal(v.spellBlock,3);
  assert.equal(v.coldDmgPct,12);
  assert.equal(v.lightDmgPct,12);
  assert.equal(v.dotDamage,6);
  assert.equal(v.attackSpeed,4);
  assert.equal(v.spellDamage,12);
});

test('reviewed block passives follow the held weapon or shield',()=>{
  const hero=setup();
  hero.allocatedNodes=[861,48813,10851,6770,12246,64426,20832,6967,19919,32738,36859,41599];
  const total=()=>{const st=getPlayerStats();return [st.tree.v.block||0,st.tree.v.spellBlock||0,st.gear.attackPhys||0,st.endOnKill,st.tree.v.es||0];};
  hero.equipped.offhand=null;
  assert.deepEqual(total(),[0,0,0,0,0]);
  hero.equipped.offhand={offhandType:'shield',stats:{es:100}};
  assert.deepEqual(total(),[12,38,60,10,90]);
  hero.equipped.offhand={weaponType:'mace_1h',handedness:'1h',stats:{}};
  assert.deepEqual(total(),[8,0,0,0,0]);
  hero.allocatedNodes.push(50679);
  assert.deepEqual(total(),[10,19,0,0,0]);
  hero.equipped.offhand=null;
  Object.assign(hero.equipped.weapon,{weaponType:'staff_2h',handedness:'2h'});
  assert.deepEqual(total(),[12,20,0,0,0]);
  assert.equal(nodes[861].desc,'30% increased Physical Attack Damage while holding a Shield\n10% chance to gain an Endurance Charge on Kill while holding a Shield');
  assert.equal(nodes[6967].desc,'+3% to maximum Chance to Block Spell Damage\nRecover 50 Energy Shield when you Block Spell Damage\n+17% Chance to Block Spell Damage while holding a Staff or Shield');
});

test('Safeguard raises only the spell block cap and recovers energy shield on spell blocks',t=>{
  t.mock.method(Math,'random',()=>.5);
  const hero=setup([],{block:200,spellBlock:200,es:300});
  assert.equal(getPlayerStats().spellBlockChance,75);
  hero.allocatedNodes=[6967];
  const st=getPlayerStats();
  assert.deepEqual([st.blockChance,st.spellBlockChance],[75,78]);
  r.player.maxEs=st.maxEs;
  r.player.es=10;
  damagePlayer(10);
  assert.equal(r.player.es,10);
  damagePlayer(10,false,{spell:true});
  assert.equal(r.player.es,60);
  r.player.es=st.maxEs-5;
  damagePlayer(10,false,{spell:true});
  assert.equal(r.player.es,st.maxEs);
});

test('removed Trial of the Faith and skipped wheel minors refund once',()=>{
  const hero=createNewSave('templar');
  hero.allocatedNodes=passivePath(new Set(hero.allocatedNodes),6764);
  const kept=[...hero.allocatedNodes];
  hero.allocatedNodes.push(45657);
  hero.unspentPts=0;
  let result=roundTrip(roundTrip(hero));
  assert.equal(result.unspentPts,1);
  assert.deepEqual(new Set(result.allocatedNodes),new Set(kept));
  hero.allocatedNodes=[...passivePath(new Set([hero.allocatedNodes[0]]),64426),20832];
  hero.unspentPts=0;
  result=roundTrip(roundTrip(hero));
  assert.equal(result.unspentPts,1);
  assert.ok(!result.allocatedNodes.includes(20832));
});

test('Deadeye volley route grants projectile damage',()=>{
  const list=data.asc.find(a=>a.name==='Deadeye').list;
  for(const id of [62136,1729]) assert.deepEqual(list.find(n=>n.id===id).stats,{'Projectile damage':18});
});

test('Split Shot grants an additional projectile instead of a chain',()=>{
  const hero=setup();
  const base=getPlayerStats();
  hero.allocatedNodes=[7069];
  const st=getPlayerStats();
  assert.equal(st.extraProj-base.extraProj,1);
  assert.equal(st.projChain,base.projChain);
  assert.equal(nodes[7069].desc,'+1 Additional Projectile\n+16% Projectile damage');
});

test('other class starts cannot be allocated or crossed and are refunded from saves',()=>{
  for(const [i,root] of data.starts.entries()){
    const owned=new Set([root]);
    for(const start of data.starts){
      assert.equal(passivePath(owned,start),null);
      if(start===root) continue;
      const [near,far]=nodes[start].links;
      assert.ok(!passivePath(new Set([root,near]),far).includes(start));
      const hero=createNewSave(classes[i]);
      const route=passivePath(owned,near);
      hero.allocatedNodes=[...route,start];
      hero.unspentPts=0;
      const result=roundTrip(roundTrip(hero));
      assert.deepEqual(new Set(result.allocatedNodes),new Set(route));
      assert.equal(result.unspentPts,1);
    }
  }
});
