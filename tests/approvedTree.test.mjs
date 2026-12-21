import {test} from 'node:test';
import assert from 'node:assert/strict';
import data from '../src/data/approvedPassiveTree.json' with {type:'json'};
import builds from './fixtures/approvedTreeBuilds.json' with {type:'json'};
import {load,r,setup,enemy,getPlayerStats,applyDamage,castSkill} from './brandTotemFixture.mjs';

const {createNewSave,migrateSave}=await load('state/save');
const {setState}=await load('state/store');
const {PASSIVE_NODES:nodes,getMasteryEffect}=await load('data/passiveTree');
const {statKeys,conditions}=await load('data/passiveModifiers');
const {chooseAscendancy,currentAscendancy,optionsFor,changeAscendancyNode,availablePoints}=await load('engine/ascendancy');
const {passivePath,passiveRefund}=await load('engine/treeRefund');
const {computeSkillCastParams,computeSkillDamageBreakdown}=await load('state/stats');
const {damagePlayer}=await load('engine/combat');
const {SKILLS}=await load('data/skills');
const classes=['berserker','ranger','witch','assassin','druid','elementalist'];
const roundTrip=s=>migrateSave(JSON.parse(JSON.stringify(s)));
test('approved graph inventory, reciprocal edges, terminal masteries, stat mapping and wormholes',()=>{
  assert.equal(data.nodes.length,1484);
  assert.equal(data.asc.length,18);
  assert.equal(builds.length,18);
  assert.equal(data.asc.flatMap(d=>d.list).length,306);
  assert.equal(Object.keys(data.pools).length,23);
  assert.equal(new Set(Object.values(data.pools).flatMap(p=>p.effects.map(e=>e.id))).size,159);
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
test('movement grants frenzy and immediate recovery once per cooldown',()=>{
  const hero=setup();
  hero.allocatedNodes=[58921,41137];
  r.player.hp=200;
  hero.unlockedSkills.flame_dash=1;
  castSkill('flame_dash',250,200);
  assert.equal(r.player.hp,230);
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
