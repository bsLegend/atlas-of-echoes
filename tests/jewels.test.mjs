import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, setup, r, getPlayerStats, castSkill } from './brandTotemFixture.mjs';

const { PASSIVE_NODES:nodes } = await load('data/passiveTree');
const { voicesRoll, themes, uniqueJewels } = await load('data/jewels');
const { makeJewel } = await load('state/items');
const { createNewSave, migrateSave } = await load('state/save');
const { jewelTree, changeSocket, fitsSocket, jewelEffects } = await load('state/jewels');
const { applyOrbMutation, canApplyOrbToItem } = await load('ui/modals/crafting');
const { onDeliriumEnemyKilled } = await load('engine/leagues/delirium');
const { passiveAccess,passiveRefund,passivePath } = await load('engine/treeRefund');
const roots = nodes.filter(n=>n.socket===3);
const regular = nodes.filter(n=>n.socket===0);
const voices = (count=10)=>({...makeJewel(85,'unique',true,true),cluster:{count,theme:'voices'}});
const cluster = (theme,count)=>({...makeJewel(85,'rare',true),mods:[],jewel:themes[theme].size,cluster:{count,theme}});

test('Ring of Blades rolls global physical damage and spreads supported knives around the caster',t=>{
  const defs=Object.values(uniqueJewels);
  const weight=list=>list.reduce((sum,d)=>sum+d.weight,0);
  const pick=(weight(defs.slice(0,defs.indexOf(uniqueJewels.ringOfBlades)))+.5)/weight(defs);
  const hero=setup();
  const random=t.mock.method(Math,'random');
  for (const [roll,expected] of [[0,10],[.999,15]]) {
    random.mock.mockImplementation(()=>roll);
    random.mock.mockImplementationOnce(()=>pick);
    const it=makeJewel(85,'unique');
    assert.equal(it.name,'Ring of Blades');
    assert.equal(it.stats.physDmgPct,expected);
    hero.socketedJewels[regular[0].id]=it;
  }
  random.mock.restore();
  const base=getPlayerStats().physDmgPct;
  hero.allocatedNodes.push(regular[0].id);
  assert.equal(getPlayerStats().physDmgPct,base+15);
  hero.skillSockets.ethereal_knives=1;
  hero.skillSupports.ethereal_knives=['gmp'];
  castSkill('ethereal_knives',300,200);
  assert.equal(r.projectiles.length,14);
  for (const [i,p] of r.projectiles.entries()) {
    const angle=i*2*Math.PI/14;
    assert.ok(Math.abs(p.vx/Math.hypot(p.vx,p.vy)-Math.cos(angle))<1e-8);
    assert.ok(Math.abs(p.vy/Math.hypot(p.vx,p.vy)-Math.sin(angle))<1e-8);
    assert.equal(p.castId,r.projectiles[0].castId);
  }
  delete hero.socketedJewels[regular[0].id];
  assert.equal(getPlayerStats().physDmgPct,base);
  r.projectiles=[];
  r.skillCds={};
  castSkill('ethereal_knives',300,200);
  assert.equal(r.projectiles.length,14);
  assert.ok(r.projectiles.every(p=>p.vx>0));
});

test('cluster type is visible before crafting and with roll ranges',async()=>{
  const { jewelDetails } = await load('ui/jewels');
  for (const [theme,count,label] of [['shield',2,'Energy Shield'],['damageOverTime',4,'Damage over Time'],['physical',8,'Physical Damage']]) {
    const it = cluster(theme,count);
    for (const ranges of [false,true]) {
      const text = jewelDetails(it,ranges).replace(/<[^>]+>/g,'');
      assert.ok(text.includes('Cluster Type · '+label),text);
    }
  }
  assert.doesNotMatch(jewelDetails(voices()),/Cluster Type/);
  assert.doesNotMatch(jewelDetails(makeJewel(85,'magic')),/Cluster Type/);
});

test('15 regular sockets and 6 outer roots accept only compatible jewels',()=>{
  assert.equal(regular.length,15);
  assert.equal(roots.length,6);
  const base = makeJewel(85,'magic');
  assert.ok(fitsSocket(regular[0],base));
  assert.ok(!fitsSocket(regular[0],voices()));
  assert.ok(!fitsSocket(roots[0],base));
  for (const root of roots) {
    assert.ok(Math.hypot(root.x,root.y)>1375);
    const near=nodes.filter(n=>n!==root && Math.hypot(n.x-root.x,n.y-root.y)<70);
    assert.deepEqual(near.map(n=>n.name),[]);
  }
});

test('Voices rolls are weighted, corrupted, immutable and have three sockets at every roll',()=>{
  assert.deepEqual([0,.00099,.001,.01999,.02,.19999,.2,.999].map(voicesRoll),[1,1,3,3,5,5,7,7]);
  for (const count of [4,6,8,10]) {
    const it=voices(count);
    assert.ok(it.corrupted);
    for (const orb of ['divine','mirror','chaos','vaal','volatile_vaal']) assert.equal(canApplyOrbToItem(it,orb),false);
    const branch=jewelTree({[roots[0].id]:it}).filter(n=>n.parent===roots[0].id);
    assert.equal(branch.filter(n=>n.socket===2).length,3);
    assert.equal(branch.filter(n=>n.type==='minor' && !Object.keys(n.stats).length).length,count-3);
  }
});

test('full nested rings stay separated across Voices rolls and large wheel layouts',()=>{
  for (const count of [4,6,8,10,12,9,11]) {
    let sockets=Object.fromEntries(roots.map(n=>[n.id,[9,11,12].includes(count)?largeWithNotables(count):voices(count)]));
    for (const [size,it] of [[2,cluster('area',6)],[1,cluster('life',3)]]) {
      const add=jewelTree(sockets).filter(n=>n.socket===size);
      sockets={...sockets,...Object.fromEntries(add.map(n=>[n.id,it]))};
    }
    const graph=jewelTree(sockets);
    for (const n of graph.filter(n=>n.parent)) {
      for (const id of n.links) assert.ok(graph[id].links.includes(n.id));
      for (const m of graph.filter(m=>m.id<n.id)) {
        assert.ok(Math.hypot(n.x-m.x,n.y-m.y)>52,`overlap ${n.id} and ${m.id}`);
      }
    }
  }
});

test('nested allocation survives save migration and returns jewels and points on removal',()=>{
  let s=createNewSave('witch');
  s.inventory=[];
  const root=roots[0].id;
  s.allocatedNodes=passivePath(new Set(s.allocatedNodes),root);
  const travel=s.allocatedNodes.length;
  let id=root;
  for (const it of [voices(),cluster('critical',6),cluster('life',3)]) {
    s.inventory.push(it);
    assert.ok(changeSocket(s,id,it));
    const branch=jewelTree(s.socketedJewels).filter(n=>n.parent===id);
    s.allocatedNodes.push(...branch.map(n=>n.id));
    id=branch.find(n=>n.type==='socket')?.id;
  }
  s=migrateSave(JSON.parse(JSON.stringify(s)));
  assert.equal(Object.keys(s.socketedJewels).length,3);
  const graph=jewelTree(s.socketedJewels);
  assert.equal(passiveRefund(new Set(s.allocatedNodes),root,100000,graph).size,19);
  const points=s.unspentPts;
  changeSocket(s,root);
  assert.equal(s.unspentPts,points+19);
  assert.equal(s.inventory.filter(it=>it.jewel).length,3);
  assert.equal(s.allocatedNodes.length,travel);
  assert.deepEqual(s.socketedJewels,{});
});

test('regular and cluster crafting preserves the base and enforces affix limits',()=>{
  for (let i=0;i<100;i++) {
    const it=makeJewel(90,'magic',i%2===0);
    const base=structuredClone(it.cluster);
    for (const orb of ['regal','chaos','scouring','transmute','regal','scouring','alchemy']) {
      assert.ok(applyOrbMutation(it,orb).ok);
      assert.deepEqual(it.cluster,base);
      assert.ok(!it.name.includes('undefined'));
      assert.ok(it.prefixes.length<=2 && it.suffixes.length<=2);
    }
    if(it.mods.length<4) assert.ok(applyOrbMutation(it,'exalted').ok);
    assert.equal(it.mods.length,4);
    assert.ok(!canApplyOrbToItem(it,'exalted'));
    if(it.cluster) jewelTree({[roots[0].id]:it});
  }
});

test('only allocated jewel stats apply and Instinct exchanges nearby small bonuses',()=>{
  const s=setup();s.allocatedNodes=[regular[0].id];
  const id=regular[0].id;
  const before=getPlayerStats().maxHp;
  const item=makeJewel(80,'magic');
  item.stats={hp:51};
  s.socketedJewels={[id]:item};
  assert.ok(getPlayerStats().maxHp>before);
  s.allocatedNodes=[];
  assert.equal(getPlayerStats().maxHp,before);
  const near=nodes.filter(n=>n.type==='minor' && Math.hypot(n.x-regular[0].x,n.y-regular[0].y)<=uniqueJewels.instinct.radius);
  assert.ok(near.length>=2);
  const granted=[];
  s.socketedJewels={[id]:{...item,fx:'instinct',stats:{}}};
  const effects=jewelEffects(s,new Set([id,near[0].id]),x=>granted.push(x));
  assert.equal(effects.stats(near[0]),null);
  assert.ok(effects.granted.has(near[1].id));
});

test('Unnatural Instinct grants unallocated Notables and suppresses allocated ones in range',async ()=>{
  const {passiveEffects}=await load('engine/passiveEffects');
  const s=setup(), socket=regular[0];
  const distance=n=>Math.hypot(n.x-socket.x,n.y-socket.y);
  const near=nodes.filter(n=>n.type==='notable' && distance(n)<=960);
  assert.ok(near.length>=2);
  s.socketedJewels={[socket.id]:{...makeJewel(80,'magic'),fx:'instinct',stats:{}}};
  s.allocatedNodes=[socket.id,near[0].id];
  const allocated=new Set(s.allocatedNodes);
  const effects=jewelEffects(s,allocated,()=>{});
  const tree=passiveEffects(effects,allocated,{end:3,frenzy:3,power:3});
  assert.equal(effects.stats(near[0]),null);
  assert.ok(!tree.has(near[0].id));
  for (const n of near.slice(1)) assert.ok(tree.has(n.id));
  for (const id of effects.granted) {
    assert.ok(['minor','notable'].includes(nodes[id].type));
    assert.ok(distance(nodes[id])<=960);
  }
});

test('Might of the Meek suppresses Instinct grants when their radii overlap',()=>{
  const s=setup(), [instinct,meek]=regular;
  const item=makeJewel(80,'magic');
  s.socketedJewels={[instinct.id]:{...item,fx:'instinct'},[meek.id]:{...item,fx:'meek'}};
  const n=nodes.find(n=>n?.type==='notable' && Math.hypot(n.x-instinct.x,n.y-instinct.y)<=960);
  // Regular sockets are too far apart for overlap on the current tree.
  const radius=uniqueJewels.meek.radius;
  try {
    uniqueJewels.meek.radius=Math.ceil(Math.hypot(n.x-meek.x,n.y-meek.y));
    const effects=jewelEffects(s,new Set([instinct.id,meek.id]),()=>{});
    assert.equal(effects.stats(n),null);
    assert.ok(!effects.granted.has(n.id));
  } finally {
    uniqueJewels.meek.radius=radius;
  }
});

test('Delirium drops require an affected kill, Voices also requires an arena boss',t=>{
  setup();
  t.mock.method(Math,'random',()=>0);
  r.leagues.delirium={state:'active',mode:'mirror',x:0,y:0,innerR:25,outerR:100,radius:100,lb:{deliriumDifficulty:0,deliriumProgress:0},kills:0,progress:0,cost:100};
  onDeliriumEnemyKilled({x:120,y:0});
  assert.equal(r.groundLoot.length,0);
  onDeliriumEnemyKilled({x:50,y:0});
  assert.ok(r.groundLoot[0].item.cluster);
  assert.equal(r.groundLoot[0].item.rarity,'rare');
  r.inSimulacrum=true;
  Object.assign(r.leagues.delirium,{mode:'arena',pct:100,dropMult:1});
  onDeliriumEnemyKilled({x:50,y:0,deliriumBoss:'kosis'});
  assert.equal(r.groundLoot[1].item.fx,'voices');
});

test('ordinary loot promotes normal jewels and cannot generate clusters or Voices',async t=>{
  const {rollDrop}=await load('engine/dropRoll');
  const input={rarityBonus:1,level:60,classId:'witch',dropMult:1,opts:{},pb:{}};
  const rolls=[];
  t.mock.method(Math,'random',()=>rolls.shift()??0);
  for (const [rarity,roll] of [['magic',.99],['magic',.5],['rare',.1],['unique',.001]]) {
    rolls.push(.99,roll,.037499);
    const {item}=rollDrop(input);
    assert.equal(item.rarity,rarity);
    assert.equal(item.slot,'jewel');
    assert.equal(item.cluster,undefined);
    assert.notEqual(item.fx,'voices');
  }
  rolls.push(.99,.99,.0375);
  assert.notEqual(rollDrop(input).item.slot,'jewel');
});

test('legacy saves keep travel links, new saves restore unique rolls and reject unallocated sockets',()=>{
  const s=createNewSave('witch');
  delete s.socketedJewels;
  s.allocatedNodes=passivePath(new Set(s.allocatedNodes),regular[0].id);
  const old=migrateSave(s);
  assert.deepEqual(old.socketedJewels,{});
  assert.ok(old.allocatedNodes.includes(regular[0].id));
  const it=voices(4);
  old.socketedJewels[roots[0].id]=it;
  const restored=migrateSave(JSON.parse(JSON.stringify(old)));
  assert.deepEqual(restored.socketedJewels,{});
  assert.equal(restored.inventory.find(j=>j.fx==='voices').cluster.count,4);
});

test('both bones preserve fractures, reserve one slot and offer three distinct jewel choices', async t=>{
  const {rollDesecratedChoices,getHinekoraPreview}=await load('ui/modals/crafting');
  const {jewelBones}=await load('data/jewels');
  for (const isCluster of [false,true]) for (const ancient of [false,true]) {
    const orb=ancient?'ancient_bone':'abyss_bone';
    const it=makeJewel(88,'rare',isCluster);
    for (const blocked of [{rarity:'magic'},{corrupted:true},{mirrored:true},voices()]) {
      assert.equal(canApplyOrbToItem({...it,...blocked},orb),false);
    }
    const locked=it.mods[0];
    locked.fractured=true;
    const preview=getHinekoraPreview({...it,foreseeing:{seed:15,previews:{}}},orb);
    assert.equal(preview.outcomeItem.desecratedPending.choices,undefined);
    assert.ok(applyOrbMutation(it,orb).ok);
    assert.ok(it.mods.includes(locked));
    assert.equal(canApplyOrbToItem(it,orb),false);
    if(it.mods.length===2) assert.ok(applyOrbMutation(it,'exalted').ok);
    assert.equal(canApplyOrbToItem(it,'exalted'),false);
    const choices=rollDesecratedChoices(it,ancient);
    assert.equal(new Set(choices.map(m=>m.stat+':'+m.bonus?.stat)).size,3);
    for (const m of choices) {
      const tpl=jewelBones.find(a=>a.stat===m.stat && a.bonus?.stat===m.bonus?.stat);
      assert.ok(tpl);
      assert.equal(m.kind,it.desecratedPending.kind);
      for (const [part,def] of [[m,tpl],[m.bonus,tpl.bonus]]) if(part) {
        assert.equal(part.min,ancient?Math.ceil((def.min+def.max)*.52):def.min);
        assert.ok(part.val>=part.min && part.val<=def.max);
      }
    }
  }
});

test('a paired bone modifier survives saves, rerolls both values and applies once on a cluster',async t=>{
  const {rollDesecratedChoices}=await load('ui/modals/crafting');
  const {rebuildItemStats}=await load('state/items');
  const {clusterStats}=await load('data/jewels');
  const {jewelDetails}=await load('ui/jewels');
  const s=createNewSave('witch');
  const it=cluster('physical',8);
  const original=clusterStats(it);
  t.mock.method(Math,'random',()=>0);
  const [m]=rollDesecratedChoices({...it,desecratedPending:{kind:'prefix'}});
  it.mods=[m];
  rebuildItemStats(it);
  assert.deepEqual(it.stats,{armorPct:5,totemDmgPct:4});
  assert.deepEqual(clusterStats(it),original);
  assert.match(jewelDetails(it),/Desecrated.*Armour.*Totem/);
  s.inventory=[it];
  const saved=migrateSave(JSON.parse(JSON.stringify(s))).inventory[0];
  assert.equal(saved.desecratedMod,saved.mods[0]);
  Math.random.mock.mockImplementation(()=>.999);
  assert.ok(applyOrbMutation(saved,'divine').ok);
  assert.deepEqual(saved.stats,{armorPct:10,totemDmgPct:8});
  saved.mods[0].fractured=true;
  assert.equal(canApplyOrbToItem(saved,'divine'),false);
  saved.mods[0].fractured=false;
  assert.ok(applyOrbMutation(saved,'annulment').ok);
  assert.deepEqual(saved.stats,{});
  assert.equal(saved.desecratedMod,undefined);
});

test('jewel hover cards use gear typography and retain socket instructions',async()=>{
  const {renderItemCardHtml}=await load('ui/tooltip');
  setup();
  for (const it of [makeJewel(85,'magic'),cluster('physical',8),makeJewel(85,'unique'),voices()]) {
    const html=renderItemCardHtml(it);
    assert.match(html,/font-arpg font-bold text-sm/);
    assert.ok(html.includes(it.name));
    assert.ok(html.includes(it.rarity+' '+it.baseName));
    assert.match(html,/iLVL 85/);
    assert.match(html,/text-\[11px\] space-y-1/);
    assert.match(html,/jewel socket in the passive tree/);
    assert.doesNotMatch(html,/Vendor Value|Stat Delta/);
  }
});

test('cluster crafting groups rolls and preserves notable descriptions',async()=>{
  const {renderCraftBench}=await load('ui/modals/crafting');
  const {renderItemCardHtml}=await load('ui/tooltip');
  const s=setup();
  const it=cluster('physical',8);
  it.implicits=[{stat:'resEff',val:2,min:2,max:2,source:'corruption'}];
  it.mods=[
    {stat:'Battle-Hardened',kind:'suffix',val:1,min:1,max:1,tier:1},
    {stat:'Force Multiplier',kind:'prefix',val:1,min:1,max:1,tier:1,fractured:true},
    {stat:'effect',kind:'prefix',val:15,min:10,max:35,tier:1}
  ];
  s.inventory=[it];
  r.craftTarget={loc:'inv',key:0};
  r.craftOpen=true;
  renderCraftBench();
  for (const html of [document.getElementById('craftBenchPanel').innerHTML,renderItemCardHtml(it,{showRollRanges:true})]) {
    assert.match(html,/Physical Damage.*IMPLICIT.*PREFIX.*Fractured .*Force Multiplier.*25%.*Small .*15.*10–35.*SUFFIX.*Battle-Hardened/s);
    assert.doesNotMatch(html,/Tundefined|\+1 Force Multiplier/);
  }
  const {foresightChanges}=await load('ui/tooltip');
  const outcome={...it,mods:it.mods.slice(1)};
  const affixChanges=foresightChanges(it,outcome);
  assert.match(renderItemCardHtml(it,{showRollRanges:true,affixChanges}),/SUFFIX.*foresight-Removed.*Battle-Hardened/s);
  it.desecratedPending={kind:'suffix'};
  assert.match(renderItemCardHtml(it,{showRollRanges:true}),/SUFFIX.*Unrevealed/s);
});

test('Codex highlights borrow T0 visuals without changing the drop tier', async()=>{
  const {uniqueDropStyle}=await load('render/uniqueStyle');
  const s=setup();
  const item={fx:'clear',utier:3,rarity:'unique'};
  s.highlightedUniqueFx=['clear'];
  assert.equal(uniqueDropStyle(item).id,0);
  assert.equal(item.utier,3);
  s.highlightedUniqueFx=[];
  assert.equal(uniqueDropStyle(item).id,3);
});

test('jewel suffixes raise only the matching elemental cap',()=>{
  const s=setup();
  s.allocatedNodes.push(regular[0].id);
  for(const [stat,element] of [['maxFireRes','fire'],['maxColdRes','cold'],['maxLightRes','light']]){
    const jewel=makeJewel(85,'magic');
    jewel.stats={res:200,[stat]:2};
    s.socketedJewels[regular[0].id]=jewel;
    assert.deepEqual(getPlayerStats().elementRes,{fire:75,cold:75,light:75,[element]:77});
  }
});

test('jewel and equipment modifier indexes use the same section cards',async()=>{
  const {openModifierIndex}=await load('ui/modals/crafting');
  const {makeItem}=await load('state/items');
  const s=setup();
  const dialog=document.getElementById('modifierIndex');
  dialog.showModal=()=>{};
  r.craftTarget={loc:'inv',key:0};
  r.craftOpen=true;
  for (const it of [makeItem('helm','rare',85),makeJewel(85,'rare'),cluster('life',3)]) {
    s.inventory=[it];
    openModifierIndex();
    const html=document.getElementById('modifierIndexList').innerHTML;
    for (const title of ['Prefixes','Suffixes','Desecrated','Corruption implicits']) assert.ok(html.includes(title));
    assert.match(html,/sm:grid-cols-2/);
    const bones=html.split('Desecrated · Preserved Bone')[1].split('</section>')[0];
    assert.match(bones,/Increased Fire Damage/);
    assert.doesNotMatch(bones,/Cinder of the Abyss|Abyssal Breach/);
    if(it.jewel) assert.match(bones,/Fire Penetration/);
    else assert.match(bones,/Increased Fire Damage.*?Ancient \+39% min.*?\+26–48%/s);
    if(it.cluster) assert.match(html,/Fettle/);
    if(it.jewel && !it.cluster) {
      const suffixes=html.split('Suffixes')[1].split('</section>')[0];
      for(const element of ['Fire','Cold','Lightning']) {
        assert.match(suffixes,new RegExp('Maximum '+element+' Resistance.*?[+]1\u20132%','s'));
      }
    }
  }
});

test('Energy From Within converts flat and percentage Life independently within its radius',()=>{

  const jewel={...makeJewel(80,'magic'),jewel:'Cobalt',fx:'within'};
  let flat=0, percent=0;
  for (const socket of regular) {
    const s={socketedJewels:{[socket.id]:jewel}};
    const {stats}=jewelEffects(s,new Set([socket.id]),()=>{});
    for (const n of Object.values(nodes)) {
      if (!n.stats?.hp && !n.stats?.hpPct) continue;
      if (Math.hypot(n.x-socket.x,n.y-socket.y)>uniqueJewels.within.radius) {
        assert.equal(stats(n),n.stats);
        continue;
      }
      const {hp,hpPct,...expected}=n.stats;
      if (hp) { flat++; expected.es=(expected.es||0)+hp; }
      if (hpPct) { percent++; expected.esPct=(expected.esPct||0)+hpPct; }
      assert.deepEqual(stats(n),expected);
    }
  }
  assert.equal(flat,0); // Approved flat life is a mastery effect.
  assert.ok(percent>0);
});

function largeWithNotables(count, amount=3) {
  const mods=Object.keys(themes.physical.notables).slice(0,amount).map((stat,i)=>({stat,val:1,kind:i<2?'prefix':'suffix'}));
  return {...cluster('physical',count),mods};
}

test('large cluster notables flank the entry with the third opposite, between the sockets',()=>{
  const root=roots[0].id;
  for (const count of [8,9,10,11,12]) for (const amount of [2,3]) {
    const it=largeWithNotables(count,amount);
    const graph=jewelTree({[root]:it});
    const ring=graph.filter(n=>n.parent===root);
    assert.equal(ring.length,count);
    assert.equal(ring[0].type,'minor');
    const slots=ring.filter(n=>n.socket===2);
    assert.equal(slots.length,2);
    const points=it.mods.map(m=>ring.find(n=>n.name===m.stat));
    const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    const radius=ring[0].wheel.r;
    for (let i=0;i<2;i++) {
      assert.ok(Math.abs(distance(ring[0],points[i])-radius)<.01);
      assert.ok(Math.abs(distance(points[i],slots[i])-radius)<.01);
      if (amount===3) assert.ok(Math.abs(distance(slots[i],points[2])-radius)<.01);
    }
    if (amount===3) assert.ok(Math.abs(distance(ring[0],points[2])-2*radius)<.01);
    if (count===9 && amount===3) assert.deepEqual(ring.map(n=>n.type),
      ['minor','notable','minor','socket','minor','notable','minor','socket','notable']);
    for (const n of ring) for (const id of n.links) assert.ok(graph[id].links.includes(n.id));
  }
});

test('old large clusters return every nested jewel and refund exactly once',()=>{
  for (const connected of [true,false]) {
    const s=createNewSave('witch');
    s.treeVersion=3;
    const root=roots[0].id;
    const child=cluster('area',6), grandchild=cluster('life',3);
    s.socketedJewels={[root]:largeWithNotables(9),1002:child,1015:grandchild};
    s.allocatedNodes.push(root,1000,1001,1002,1012,1013,1014,1015,1018);
    if (connected) s.allocatedNodes.push(1003);
    const points=s.unspentPts;
    const restored=migrateSave(JSON.parse(JSON.stringify(s)));
    assert.deepEqual(restored.socketedJewels,{});
    const refund=points+s.allocatedNodes.length-1;
    assert.equal(restored.unspentPts,refund);
    for(const j of [child,grandchild]) assert.equal(restored.inventory.filter(i=>i.uid===j.uid).length,1);
    assert.equal(migrateSave(restored).unspentPts,refund);
  }
});

test('Impossible Escape variants cover every passive tree Keystone exactly once',async()=>{
  const {KEYSTONE_IDS}=await load('data/keystones');
  assert.deepEqual(KEYSTONE_IDS,nodes.filter(n=>n.type==='keystone').map(n=>n.id));
  const paid=new Set(passivePath(new Set([54447]),36634));
  for (const escapeKeystone of KEYSTONE_IDS) {
    const {remote}=passiveAccess(paid,54447,nodes,{36634:{fx:'impossibleEscape',escapeKeystone}});
    assert.ok(remote.size>0);
    assert.ok(!remote.has(escapeKeystone));
    for (const id of remote) assert.notEqual(nodes[id].type,'socket');
  }
});

test('Chayula rolls Impossible Escape once at 25%, separately from guaranteed loot',async()=>{
  const {onBossRealmBossKilled}=await load('engine/leagues/bossRealms');
  const {jewelDetails}=await load('ui/jewels');
  for (const roll of [.24999,.25]) {
    setup();
    r.bossRealm={id:'breach',bossMonsterLevel:84};
    const random=Math.random;
    try {
      Math.random=()=>{ Math.random=random; return roll; };
      const boss={isRealmBoss:true,x:200,y:200};
      onBossRealmBossKilled(boss);
      onBossRealmBossKilled(boss);
    } finally { Math.random=random; r.bossRealm=null; }
    const items=r.groundLoot.map(d=>d.item).filter(Boolean);
    const jewels=items.filter(it=>it.fx==='impossibleEscape');
    assert.equal(jewels.length,Number(roll<.25));
    assert.ok(items.some(it=>it.rarity==='unique' && it.fx!=='impossibleEscape'));
    for (const it of jewels) {
      assert.equal(it.utier,0);
      assert.equal(it.corrupted,true);
      assert.equal(canApplyOrbToItem(it,'divine'),false);
      assert.equal(nodes[it.escapeKeystone].type,'keystone');
      for (const ranges of [false,true]) {
        const details = jewelDetails(it,ranges);
        assert.ok(details.includes(`<strong class="text-amber-300">${nodes[it.escapeKeystone].name}</strong>`));
        assert.doesNotMatch(details,/Chayula|Rift Domain|25%|Cosmic Being|Cannot be Divined/);
      }
    }
  }
});

test('Impossible Escape preserves remote leaves without creating travel anchors or allowing removal',()=>{
  let s=createNewSave('witch');
  const root=s.allocatedNodes[0], socket=36634;
  const it=makeJewel(84,'unique',false,false,'impossibleEscape');
  it.escapeKeystone=10661; // Iron Reflexes
  s.inventory=[it];
  for (const size of [1,2,3]) assert.ok(!fitsSocket({type:'socket',socket:size},it));
  s.allocatedNodes=[root,socket];
  assert.ok(!changeSocket(s,socket,it));
  s.allocatedNodes=passivePath(new Set([root]),socket);
  assert.ok(changeSocket(s,socket,it));
  const access=()=>passiveAccess(new Set(s.allocatedNodes),root,nodes,s.socketedJewels);
  const route=id=>passivePath(new Set(s.allocatedNodes),id,nodes,true,access());
  const refund=id=>passiveRefund(new Set(s.allocatedNodes),root,id,nodes,s.socketedJewels);
  const near=nodes[it.escapeKeystone].links[0];
  assert.deepEqual(route(near),[socket,near]);
  assert.ok(!access().remote.has(it.escapeKeystone));
  assert.ok([...access().remote].every(id=>nodes[id].type!=='socket'));
  const outside=16544;
  assert.ok(nodes[near].links.includes(outside) && !access().remote.has(outside));
  s.allocatedNodes.push(near);
  assert.ok(route(outside).length>2);
  assert.ok(route(it.escapeKeystone).length>2);
  assert.deepEqual(refund(near),new Set([near]));
  assert.equal(refund(socket).size,0);
  assert.equal(refund(s.allocatedNodes[1]).size,0);
  s.allocatedNodes.push(outside,it.escapeKeystone);
  s=migrateSave(JSON.parse(JSON.stringify(s)));
  assert.equal(s.socketedJewels[socket].escapeKeystone,it.escapeKeystone);
  assert.ok(s.allocatedNodes.includes(near));
  assert.ok(!s.allocatedNodes.includes(outside) && !s.allocatedNodes.includes(it.escapeKeystone));
  assert.ok(!changeSocket(s,socket));
  const swap=makeJewel(84,'rare');
  s.inventory.push(swap);
  assert.ok(!changeSocket(s,socket,swap));
  const path=route(it.escapeKeystone);
  assert.ok(path.includes(near));
  s.allocatedNodes=[...new Set([...s.allocatedNodes,...path])];
  assert.ok(access().connected.has(near));
  assert.ok(!access().locked);
  assert.ok(changeSocket(s,socket));
});
