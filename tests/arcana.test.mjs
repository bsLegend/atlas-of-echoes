import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { endgame } from './endgameHero.mjs';

const el={getContext:()=>({}),classList:{add(){},remove(){},toggle(){},contains(){return false;}},style:{setProperty(){}},animate:()=>({}),dataset:{},addEventListener(){}};
globalThis.document={getElementById:()=>el,createElement:()=>el,addEventListener(){},documentElement:el};
globalThis.window={addEventListener(){}};
const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,ws:false},optimizeDeps:{noDiscovery:true}});
after(()=>{ clearTimeout(el._t); return server.close(); });
const load=path=>server.ssrLoadModule('/src/'+path+'.ts');
const {courtPedestals,newPath,restoreArcana,useCard,ended,landing,fatalTrap,dice,choices,chestLootRolls,chestMultiplier}=await load('data/arcana');
const {runtime:r,setState}=await load('state/store');
const {createNewSave: freshSave}=await load('state/save');
const createNewSave = id => endgame(freshSave(id));
const {book,enterArcana,scatter,current,sceneTrials,warded,tarotDeath,reviveArcana,interactArcana,updateArcana}=await load('engine/leagues/arcana');
const {computeMonsterDamage}=await load('data/enemyArchetypes');
const {getLeagueBonuses}=await load('engine/leagues/shared');

function path(hand=[]){
  const p=newPath();
  assert.equal(p.tiles.length,76);
  p.tiles.fill('');
  p.die=2;
  return {path:p,notes:0,hand};
}

test('all Court pedestals block walking and movement skills even when empty',async()=>{
  const {isWalkable,skillLanding,movementLanding,fits}=await load('engine/placement');
  const center=864;
  Object.assign(r,{mode:'map',mapW:27,mapH:27,grid:new Uint8Array(27*27).fill(1)});
  Object.assign(r.player,{x:center,y:center});
  scatter([]);
  const arena={x:center,y:center,chests:[1],index:0};
  current().arena=arena;
  assert.equal(courtPedestals.length,7);
  for(const p of courtPedestals){
    const x=center+p.x,y=center+p.z;
    for(const side of [-52,0,52]){
      const u=x+side*p.cos,v=y+side*p.sin;
      assert.ok(!isWalkable(u-54*p.sin,v+54*p.cos));
      assert.ok(isWalkable(u-76*p.sin,v+76*p.cos));
    }
    assert.ok(!fits(x-74*p.sin,y+74*p.cos,20));
    const dash=movementLanding(center,center,p.angle-Math.PI/2,776);
    assert.ok(Math.hypot(dash.x-center,dash.y-center)<=705);
    const jump=skillLanding(x,y);
    assert.ok(isWalkable(jump.x,jump.y));
  }
  arena.index=1;
  const first=courtPedestals[0];
  assert.ok(!isWalkable(center+first.x,center+first.z));
  scatter([]);
  assert.ok(isWalkable(center+first.x,center+first.z));
});

test('Tarot tiles roll independently and Finish stays on the last tile',ctx=>{
  const rolls=[.49,.49,.49,.49, .5,0,.5,0,.5,0,.5,0, .49,.5,0,.49,.49];
  ctx.mock.method(Math,'random',()=>rolls.shift()??0);
  const p=newPath();
  assert.equal(p.tiles.length,76);
  assert.deepEqual(p.tiles.slice(0,12),[
    '','','','',
    'Trap','Trap','Trap','Trap',
    '','Trap','',''
  ]);
  assert.equal(p.tiles[75],'Finish');
  const a=restoreArcana({path:p,notes:0,hand:[]});
  useCard(a,-1);
  assert.equal(p.pos,0);
  assert.equal(p.hp,2);
  assert.deepEqual(p.chests,[]);
  assert.deepEqual(a.hand,[]);
});

test('Court and hideout share camera settings without changing map zoom',async()=>{
  const {usesHomeCamera}=await load('state/store');
  const {setCameraZoom}=await load('render/canvas');
  const cam={...r.cam};
  try {
    scatter([]);
    r.mode='map';
    setCameraZoom(1.2);
    assert.equal(usesHomeCamera(),false);
    current().arena={phase:'fight'};
    assert.ok(usesHomeCamera());
    setCameraZoom(.44);
    assert.equal(r.cam.homeZoom,.44);
    assert.equal(r.cam.targetZoom,1.2);
    scatter([]);
    assert.equal(usesHomeCamera(),false);
    r.mode='hideout';
    assert.ok(usesHomeCamera());
  } finally {
    Object.assign(r.cam,cam);
    r.mode='map';
    scatter([]);
  }
});

test('last-life warnings follow the landing tile, including backward and clamped moves',()=>{
  const a=path(['-6']),p=a.path;
  p.tiles[0]='Trap';
  assert.ok(!fatalTrap(p,landing(p,1)));
  p.hp=1;
  assert.ok(fatalTrap(p,landing(p,1)));
  assert.ok(!fatalTrap(p,landing(p,2)));
  assert.ok(!fatalTrap(p,landing(p,-1)));
  assert.ok(!fatalTrap(p,landing(p,NaN)));
  p.pos=3;
  assert.ok(fatalTrap(p,landing(p,-6)));
  useCard(a,0,-6);
  assert.deepEqual([p.pos,p.hp,a.hand.length],[0,0,0]);
  assert.equal(landing(p,1),null);
});

test('die resolves only the landing space, hearts and traps are consumed once',()=>{
  const a=path(['-1','1','?']),p=a.path;
  p.tiles.splice(0,4,'Trap','+2','+1','Trap');
  useCard(a,-1);
  assert.deepEqual([p.pos,p.hp],[1,4]);
  useCard(a,0,-1);
  useCard(a,0,1);
  assert.equal(p.hp,3);
  useCard(a,0,1);
  assert.equal(p.hp,4);
  p.hp=1;p.die=1;
  useCard(a,-1);
  assert.ok(ended(p));
  useCard(a,-1);
  assert.equal(p.pos,3);
});

test('all seventeen dice cards preserve the die and reject invalid choices',()=>{
  assert.equal(new Set(dice).size,17);
  for(const card of dice) for(const n of choices(card)){
    const a=path([card]);
    a.path.pos=12;
    useCard(a,0,7);
    assert.equal(a.hand.length,1);
    useCard(a,0,n);
    assert.deepEqual([a.path.pos,a.path.die,a.hand.length],[12+n,2,0]);
  }
  const a=path(['-6','6']);
  a.path.pos=1;useCard(a,0,-6);
  assert.equal(a.path.pos,0);
  a.path.pos=73;useCard(a,0,6);
  assert.equal(a.path.pos,75);
  assert.ok(ended(a.path));
});

test('upgrade cards prefer exact matches, then the closest lower rarity, even after Finish',()=>{
  const a=path(['Gold','Gold','Blue','Blue']);
  a.path.pos=75;
  a.path.chests=[0,2,3,5];
  useCard(a,0);
  assert.deepEqual(a.path.chests,[0,2,4,5]);
  useCard(a,0);
  assert.deepEqual(a.path.chests,[0,3,4,5]);
  useCard(a,0);
  assert.deepEqual(a.path.chests,[1,3,4,5]);
  useCard(a,0);
  assert.deepEqual(a.path.chests,[2,3,4,5]);
  a.hand=['Blue'];
  useCard(a,0);
  assert.deepEqual(a.hand,['Blue']);
  assert.deepEqual(a.path.chests,[2,3,4,5]);
});

test('one chest per upgrade, seven chest cap and ten card cap',()=>{
  const a=path(['Blue','Purple','Gold','Red','Red']);
  a.path.chests=[0,1,1,1,1,1,1];
  a.path.tiles[1]='#5';
  useCard(a,-1);
  for(let i=0;i<5;i++) useCard(a,0);
  assert.deepEqual(a.path.chests,[0,5,2,1,1,1,1]);
  assert.deepEqual(a.hand,[]);
  a.hand=Array(10).fill('1');
  a.path.tiles[2]='Gold';a.path.tiles[3]='Blue';
  useCard(a,0,1);
  assert.equal(a.hand.at(-1),'Gold');
  a.path.die=1;useCard(a,-1);
  assert.equal(a.hand.length,10);
  assert.equal(a.path.tiles[3],'Blue');
  assert.deepEqual(restoreArcana(JSON.parse(JSON.stringify(a))),a);
  assert.deepEqual(restoreArcana({notes:-1,hand:['bad']}),{notes:0,hand:[]});
});

test('Court quantity adds 50% per trial before Atlas bonuses',()=>{
  const tiers=[0,1,2,3,4,5];
  assert.deepEqual(tiers.map(t=>chestLootRolls(t,0,.99)),[2,4,12,32,80,192]);
  assert.equal(chestLootRolls(0,.6,.1),3);
  assert.equal(chestLootRolls(5,.6,.1),307);
  assert.equal(chestLootRolls(5,.6,.9),308);
});

test('Rainbow occupies three of 48 chest slots before Atlas promotion',ctx=>{
  const random=ctx.mock.method(Math,'random');
  for(const ascend of [0,1]){
    let index=0;
    const counts=[0,0,0,0,0,0];
    // Force chest tiles and sample the midpoint of every weight slot.
    random.mock.mockImplementation(()=>{
      const draw=index++%(48*4);
      return [.9,.9,(Math.floor(draw/4)+.5)/48,.5][draw%4];
    });
    for(const tile of newPath(ascend).tiles.slice(0,48)) counts[Number(tile.slice(1))]++;
    assert.deepEqual(counts,ascend?[0,12,12,8,9,7]:[12,12,8,9,4,3]);
  }
});

test('Lucia rolls once per chest at C0 through C5 and switches to triples at C6',()=>{
  const s=createNewSave('berserker');setState(s);
  s.equippedLeaguePets=['lucia_arcana'];
  for(let c=0;c<=6;c++){
    s.petsOwned.lucia_arcana={constellation:c};
    const rank=getLeagueBonuses().arcanaRank;
    assert.equal(rank,c===6?2:1);
    const threshold=c===6?.38:.24;
    assert.equal(chestMultiplier(rank,threshold-.00001),c===6?3:2);
    assert.equal(chestMultiplier(rank,threshold),1);
  }
  assert.equal(chestMultiplier(0,0),1);
});

test('wrong hats stun and shield, the large hat clears its own trial without arena notes',()=>{
  const s=createNewSave('berserker');setState(s);
  s.arcana=path();
  Object.assign(r,{mode:'map',mapW:24,mapH:24,grid:new Uint8Array(24*24).fill(1),mapTier:1,monsterLevel:5,mapStats:{},enemies:[]});
  Object.assign(r.player,{x:512,y:512,stunT:0});
  scatter([{x:512,y:512}]);
  const t=current().trials[0];
  t.face='Magician';
  assert.ok(interactArcana());
  updateArcana(.8);
  assert.equal(t.mobs.length,4);
  const large=t.mobs.find(m=>m.large),small=t.mobs.find(m=>!m.large);
  assert.ok(warded(large));
  Object.assign(r.player,{x:large.x,y:large.y});
  assert.ok(!warded(large));
  small.dead=true;tarotDeath(small);
  assert.equal(r.player.stunT,.5);
  assert.ok(warded(large));
  updateArcana(2.01);
  assert.ok(!warded(large));
  current().arena={deaths:0,x:512,y:512};
  large.dead=true;tarotDeath(large);
  assert.ok(t.done&&t.mobs.every(m=>m.dead));
  assert.equal(s.arcana.notes,0);
  for(let i=1;i<=5;i++) assert.equal(reviveArcana(),i<5);
});
function activate(face,arena=false,mapTier=1,mapStats={}){
  const s=createNewSave('berserker');setState(s);
  Object.assign(r,{mode:'map',mapW:24,mapH:24,grid:new Uint8Array(24*24).fill(1),mapTier,monsterLevel:5,mapStats,enemies:[]});
  Object.assign(r.player,{x:768,y:768,stunT:0});
  scatter([{x:768,y:768}]);
  const t=current().trials[0];
  t.face=face;
  assert.ok(interactArcana());
  if(arena) current().arena={phase:'fight',chests:[2],index:0,deaths:0,protection:0};
  updateArcana(.76);
  return t;
}

test('Notes stack to 90 and full stacks still allow card rewards',ctx=>{
  assert.equal(restoreArcana({notes:91}).notes,90);
  ctx.mock.method(Math,'random',()=>.1);
  for(const notes of [89,90]){
    const t=activate('Magician');
    book().notes=notes;
    tarotDeath(t.mobs.find(m=>m.large));
    assert.equal(book().notes,90);
    assert.equal(book().hand.length,1);
  }
});

test('Magician scatters four separated hats with one large target',ctx=>{
  const random=ctx.mock.method(Math,'random',()=>.25);
  const hats=()=>activate('Magician').mobs;
  const first=hats();
  random.mock.mockImplementation(()=>.65);
  const second=hats();
  assert.notDeepEqual(first.map(m=>[m.x,m.y]),second.map(m=>[m.x,m.y]));
  for(const pack of [first,second]){
    assert.equal(pack.filter(m=>m.large).length,1);
    for(const a of pack) for(const b of pack)
      if(a!==b) assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=143.99);
  }
});

test('Court draws distinct trials without Hanged Man even at his map draw index',ctx=>{
  activate('Stars');
  ctx.mock.method(Math,'random',()=>.6);
  scatter([{x:768,y:768}]);
  assert.equal(current().trials[0].face,'Hanged Man');
  current().arena={x:768,y:768,phase:'ready',chests:[5],index:0};
  assert.ok(interactArcana());
  const drawn=current().trials.map(t=>t.face);
  assert.equal(new Set(drawn).size,4);
  assert.ok(!drawn.includes('Hanged Man'));
});

test('pack trials summon large groups while special roles keep their original counts',()=>{
  for(const face of ['Stars','Sun','Devil','Hermit']){
    for(const arena of [false,true]){
      const pack=activate(face,arena).mobs;
      assert.equal(pack.length,arena?32:48);
      assert.equal(new Set(pack.map(m=>m.x+','+m.y)).size,pack.length);
    }
  }
  for(const [face,base] of [['Magician',4],['Chariot',4],['Emperor',1]]){
    const map=activate(face);
    assert.equal(r.enemies.length,base+8);
    assert.equal(map.mobs.length,base);
    assert.equal(activate(face,true).mobs.length,base);
    assert.equal(r.enemies.length,base);
  }
});

test('Stars marks successive player positions and resolves them in order',()=>{
  const t=activate('Stars');
  assert.equal(t.hazards.length,1);
  const first=t.hazards[0];
  r.player.x+=160;
  updateArcana(.35);
  assert.equal(t.hazards.length,1);
  updateArcana(.03);
  const second=t.hazards[1];
  r.player.y+=180;
  updateArcana(.38);
  assert.deepEqual(t.hazards.map(h=>[h.x,h.y]),[[768,768],[928,768],[928,948]]);
  updateArcana(.4);
  updateArcana(.4);
  assert.ok(!t.hazards.includes(first));
  assert.equal(t.hazards[0],second);
});

test('riders lock a charge direction, rest for 2.5 seconds and rearm',()=>{
  const t=activate('Chariot');
  assert.equal(t.mobs.length,4);
  const m=t.mobs[0];
  assert.ok(m.aim>0&&warded(m));
  r.player.y+=400;
  for(let i=0;i<200;i++) updateArcana(.01);
  assert.ok(m.x<t.x && !warded(m));
  assert.ok(m.rest>2.35&&m.rest<=2.5);
  updateArcana(m.rest+.01);
  assert.ok(warded(m));
});

test('Chariot charges hit once for five times the higher of life-based and monster damage',ctx=>{
  ctx.mock.method(Math,'random',()=>.99);
  for(const [court,tier,maxHp] of [[false,1,100000],[true,16,100]]){
    const t=activate('Chariot',court,tier);
    Object.assign(r.player,{hp:1000000,maxHp,es:0,maxEs:0});
    const m=t.mobs[0];
    Object.assign(m,{x:t.x-20,y:t.y,angle:0,charge:.55,aim:0});
    r.damageLog=[];
    updateArcana(.02);
    updateArcana(.02);
    assert.deepEqual(r.damageLog.map(e=>e.rawDmg),[5*(court?m.dmg:39000)]);
  }
});

test('Charioteers have five times normal magic vanguard life in both zones',()=>{
  const base=activate('Stars').mobs[0].maxHp;
  for(const court of [false,true]){
    const t=activate('Chariot',court);
    for(const rider of t.mobs){
      assert.equal(rider.maxHp,base*5);
      assert.equal(rider.hp,rider.maxHp);
    }
    for(const guard of r.enemies.filter(m=>m.name==='Arcana Guard')) assert.equal(guard.maxHp,base);
  }
});

test('Arcana enemies, guards and card hits use Deep Echo damage with map modifiers',ctx=>{
  ctx.mock.method(Math,'random',()=>.99);
  for(const face of ['Stars','Emperor']){
    for(const tier of [8,16,17]){
      const t=activate(face,false,tier,{dmg:50});
      Object.assign(r.player,{hp:100000,maxHp:100,es:0,maxEs:0});
      r.damageLog=[];
      updateArcana(1.6);
      const boss=face==='Emperor';
      const expected=computeMonsterDamage({tier:17,rarity:boss?'league_boss':'magic',
        archetype:boss?'boss':'melee',mapStats:r.mapStats,mods:t.mobs[0].mods});
      assert.equal(t.mobs[0].dmg,expected);
      const guardDamage=computeMonsterDamage({tier:17,rarity:'magic',mapStats:r.mapStats});
      for(const m of r.enemies) if(m!==t.mobs[0]) assert.equal(m.dmg,guardDamage);
      assert.equal(r.mapTier,tier);
      assert.equal(r.damageLog.length,1);
      assert.equal(r.damageLog[0].rawDmg,t.mobs[0].dmg);
    }
  }
});

test('Emperor laser doubles while Sun meteor damage stays unchanged above the floor',ctx=>{
  ctx.mock.method(Math,'random',()=>.99);
  for(const face of ['Sun','Emperor']){
    activate(face,true);
    Object.assign(r.player,{hp:1000000,maxHp:100000,es:0,maxEs:0});
    r.damageLog=[];
    updateArcana(1.6);
    const hits=r.damageLog.map(e=>[e.dmgType,e.rawDmg]);
    assert.deepEqual(hits,face==='Sun'?[['phys',120000],['fire',175000]]:[['phys',290000]]);
  }
});

test('Judgement hits just inside 45 units and misses at the edge',ctx=>{
  const random=ctx.mock.method(Math,'random',()=>.99);
  for(const distance of [44,45]){
    random.mock.mockImplementation(()=>0);
    const t=activate('Judgement',true);
    random.mock.mockImplementation(()=>.99);
    // Stand beyond the outermost strike so no neighbouring circle can hit.
    Object.assign(r.player,{x:t.x+5*73+distance,y:t.y,hp:100000,maxHp:100,es:0,maxEs:0});
    r.damageLog=[];
    updateArcana(.49);
    assert.equal(r.damageLog.length,0);
    updateArcana(.011);
    assert.equal(r.damageLog.length,distance<45?1:0);
  }
});

test('Judgement lightning deals half its previous raw damage',ctx=>{
  const t=activate('Judgement',true);
  ctx.mock.method(Math,'random',()=>.99);
  Object.assign(current().arena,{x:t.x,y:t.y});
  Object.assign(r.player,{hp:1000000,maxHp:10000,es:2000,maxEs:2000});
  r.damageLog=[];
  updateArcana(1.5);
  assert.equal(r.damageLog.length,1);
  assert.equal(r.damageLog[0].dmgType,'light');
  assert.equal(r.damageLog[0].rawDmg,12000*.85*10);
});

test('Judgement summons alongside thunder and Hanged Man stops at walls',ctx=>{
  ctx.mock.method(Math,'random',()=>.99);
  const t=activate('Judgement');
  assert.ok(t.hazards.length>60&&t.hazards.every(h=>h.r===45&&h.time>=.5&&h.time<1.5));
  assert.equal(t.mobs.length,48);
  r.player.x=90;
  updateArcana(1.5);
  assert.equal(t.hazards.length,0);
  assert.equal(t.mobs.length,48);
  const h=activate('Hanged Man');
  assert.equal(h.mobs.length,48);
  scatter([{x:768,y:768}]);
  const waiting=current().trials[0];
  waiting.face='Hanged Man';
  r.player.x=868;
  interactArcana();updateArcana(3);
  assert.equal(waiting.spawned,false);
  Object.assign(r.player,{x:948,hp:100000,maxHp:100,es:0,maxEs:0});
  r.damageLog=[];
  updateArcana(.26);
  assert.equal(waiting.spawned,false);
  assert.equal(r.damageLog[0].rawDmg,computeMonsterDamage({tier:17,rarity:'magic'}));
  r.player.x=948;
  r.grid[12*24+13]=0;
  updateArcana(.26);
  assert.equal(waiting.spawned,true);
});

test('Stars and Sun finish their pending strikes without scheduling another wave',ctx=>{
  ctx.mock.method(Math,'random',()=>.99);
  for(const name of ['Stars','Sun']){
    const t=activate(name,true);
    assert.ok(t.hazards.length && t.hazards.every(h=>h.time>1));
    for(const m of t.mobs){m.dead=true;tarotDeath(m);}
    assert.ok(t.done);
    const count=t.hazards.length;
    Object.assign(current().arena,{x:t.x,y:t.y});
    Object.assign(r.player,{hp:100000,maxHp:100,es:0,maxEs:0});
    r.damageLog=[];
    updateArcana(1.4);
    assert.equal(t.hazards.length,count);
    assert.equal(r.damageLog.length,0);
    updateArcana(.2);
    assert.deepEqual(r.damageLog.map(e=>e.dmgType),name==='Sun'?['phys','fire']:['phys']);
    updateArcana(2);
    assert.equal(t.hazards.length,0);
  }
});

test('Devil orbs still fire four moving bolts while the pack is alive',()=>{
  const t=activate('Devil',true);
  current().arena.protection=20;
  const first=t.mobs[0];
  first.dead=true;tarotDeath(first);
  updateArcana(.99);
  assert.equal(t.hazards[0].kind,'orb');
  updateArcana(.02);
  assert.equal(t.hazards.length,4);
  assert.ok(t.hazards.every(h=>h.kind==='bolt'));
  const shot=t.hazards[0],x=shot.x,y=shot.y;
  updateArcana(.05);
  assert.equal(shot.x,x+shot.vx*.05);
  assert.equal(shot.y,y+shot.vy*.05);
  assert.equal(new Set(t.hazards.map(h=>h.vx+','+h.vy)).size,4);
  assert.ok(!t.done);
});

test('Devil and Judgement clear one second after the last kill in maps and the Court',ctx=>{
  ctx.mock.method(Math,'random',()=>.99);
  for(const name of ['Devil','Judgement']) for(const court of [false,true]){
    const t=activate(name,court),a=current().arena;
    if(a) Object.assign(a,{x:t.x,y:t.y});
    r.player.x=100;
    const notes=book().notes;
    for(const m of t.mobs.slice(1)){m.dead=true;tarotDeath(m);}
    updateArcana(.1);
    const last=t.mobs[0];
    last.dead=true;tarotDeath(last);
    updateArcana(.99);
    assert.ok(!t.done && t.hazards.length>0);
    assert.equal(book().notes,notes);
    if(a) assert.equal(a.phase,'fight');
    updateArcana(.01);
    assert.ok(t.done);
    assert.ok(t.hazards.length>0);
    assert.ok(t.hazards.every(h=>h.kind===(name==='Devil'?'bolt':'thunder')));
    if(a) assert.equal(a.phase,'reward');
    assert.equal(book().notes,notes+(court?0:1));
    const shot=t.hazards[0],x=shot.x,y=shot.y;
    updateArcana(.05);
    if(name==='Devil') assert.deepEqual([shot.x,shot.y],[x+shot.vx*.05,y+shot.vy*.05]);
    updateArcana(2);
    assert.equal(t.hazards.length,0);
    assert.equal(book().notes,notes+(court?0:1));
  }
});
test('late Judgement strikes survive opening the next Court chest',ctx=>{
  ctx.mock.method(Math,'random',()=>.99);
  const t=activate('Judgement',true),league=current(),a=league.arena;
  Object.assign(a,{x:t.x,y:t.y,chests:[2,2]});
  r.player.x+=90;
  for(const m of t.mobs){m.dead=true;tarotDeath(m);}
  updateArcana(1);
  assert.equal(a.phase,'reward');
  assert.ok(interactArcana());
  assert.ok(interactArcana());
  assert.equal(a.phase,'fight');
  assert.equal(league.trials.length,1);
  assert.ok(sceneTrials(league).includes(t));
  Object.assign(r.player,{x:t.x,hp:100000,maxHp:100,es:0,maxEs:0});
  r.damageLog=[];
  updateArcana(.51);
  assert.equal(r.damageLog.length,1);
  assert.equal(r.damageLog[0].source,'The Judgement');
  assert.ok(!sceneTrials(league).includes(t));
  assert.equal(a.phase,'fight');
});

test('simultaneous Court trials keep separate last-kill timers',()=>{
  const devil=activate('Devil',true);
  const judgement=activate('Judgement',true);
  const league=current();
  league.trials.push(devil);
  Object.assign(league.arena,{x:768,y:768});
  r.player.x=100;
  for(const m of devil.mobs){m.dead=true;tarotDeath(m);}
  updateArcana(.5);
  for(const m of judgement.mobs){m.dead=true;tarotDeath(m);}
  updateArcana(.5);
  assert.ok(devil.done && !judgement.done);
  assert.equal(league.arena.phase,'fight');
  updateArcana(.5);
  assert.ok(judgement.done);
  assert.equal(league.arena.phase,'reward');
});

const {ATLAS_CLUSTERS,ATLAS_NODES,ATLAS_NODE_MAP,ATLAS_BASE_SPAWN_CHANCE}=await load('data/atlasTree');
test('Arcana has three mirrored pairs on the outer highway and keeps old allocations',()=>{
  const arc=ATLAS_CLUSTERS.filter(c=>c.league==='arcana');
  assert.equal(arc.length,6);
  assert.equal(arc.filter(c=>c.isSpawn).length,3);
  assert.ok(ATLAS_NODE_MAP.c_arcana_sp_not && ATLAS_NODE_MAP.c_arcana_reward_not);
  for(const w of arc){
    assert.ok(arc.some(v=>w.cx===-v.cx&&w.cy===v.cy&&w.isSpawn!==v.isSpawn));
    assert.ok(ATLAS_NODE_MAP[w.anchor].links.includes(w.id+'_s0'));
    assert.equal(w.nodes.length,4);
    for(const other of ATLAS_CLUSTERS) if(other!==w)
      assert.ok(Math.hypot(w.cx-other.cx,w.cy-other.cy)>130,other.id);
  }
  const allocations=ATLAS_NODES.filter(n=>n.league==='arcana').map(n=>n.id);
  const bonus=getLeagueBonuses(null,allocations);
  assert.equal(ATLAS_BASE_SPAWN_CHANCE+bonus.arcanaChance,100);
  assert.ok(bonus.arcanaDice&&bonus.arcanaUpgrade&&bonus.arcanaCard);
  assert.ok(bonus.arcanaAscend&&bonus.arcanaLoot&&bonus.arcanaRarity);
});

test('the Emperor keeps the center and both ends of his rotating diameter hit',()=>{
  for(const sign of [-1,0,1]){
    const t=activate('Emperor');
    const m=t.mobs[0];
    current().arena={phase:'fight',chests:[2],index:0,deaths:0,protection:20};
    m.x+=90;
    const angle=1.11*.65+(sign===0?Math.PI/2:sign<0?Math.PI:0);
    r.player.x=t.x+250*Math.cos(angle);r.player.y=t.y+250*Math.sin(angle);
    updateArcana(1.1);
    assert.deepEqual([m.x,m.y],[t.x,t.y]);
    assert.equal(t.next>0,sign!==0);
  }
});

test('Court of Destiny displays and opens chests in ascending rarity order starting from Green',()=>{
  if(!globalThis.localStorage){
    const store=new Map();
    globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
  }
  setState(createNewSave('berserker'));
  const p=newPath();
  p.pos=75;
  p.chests=[5,2,0,4,1,3,0];
  book().path=p;
  r.mode='hideout';
  enterArcana();
  const arena=current().arena;
  assert.deepEqual(arena.chests,[0,0,1,2,3,4,5]);
  assert.equal(arena.index,0);
  assert.equal(arena.phase,'ready');
  // Green (0) -> Green (0) -> Blue (1) open directly with zero trials
  for(const expectedIndex of [0,1,2]){
    assert.equal(arena.index,expectedIndex);
    assert.equal(arena.phase,'ready');
    assert.ok(interactArcana(true));
    assert.equal(arena.phase,'reward');
    assert.equal(current().trials.length,0);
    r.player.x=arena.x;r.player.y=arena.y;
    assert.ok(interactArcana(true));
  }
  // Purple (2) starts next with 1 trial
  assert.equal(arena.index,3);
  assert.equal(arena.chests[arena.index],2);
  assert.ok(interactArcana(true));
  assert.equal(arena.phase,'fight');
  assert.equal(current().trials.length,1);
});

test('Lucia replaces the original reward once and each copy opens separately',ctx=>{
  const random=ctx.mock.method(Math,'random');
  for(const [constellation,count] of [[0,2],[6,3]]){
    const s=createNewSave('berserker');setState(s);
    s.equippedLeaguePets=['lucia_arcana'];
    s.petsOwned.lucia_arcana={constellation};
    book().path={...newPath(),pos:75,chests:[1,2]};
    r.mode='hideout';
    enterArcana();
    const a=current().arena;
    interactArcana();
    assert.equal(a.rewards.length,1);
    const original=a.rewards[0];
    random.mock.mockImplementationOnce(()=>.1);
    assert.ok(interactArcana());
    assert.equal(r.groundLoot.length,0);
    assert.equal(a.rewards.length,count,'the chests do not wait for the banner');
    assert.equal(document.getElementById('petCenterBanner').dataset.tier,count===3?'triple':'double');
    assert.ok(!a.rewards.includes(original));
    assert.equal(new Set(a.rewards.map(c=>[c.x,c.y].join())).size,count);
    Object.assign(r.player,{x:a.x,y:a.y});
    updateArcana(.1);
    assert.equal(a.rewards.length,count);
    for(const chest of [...a.rewards].reverse()){
      assert.equal(a.chests[a.index],1);
      assert.equal(a.phase,'reward');
      assert.ok(interactArcana(true,chest));
      assert.ok(!a.rewards.includes(chest));
    }
    assert.equal(a.index,1);
    assert.equal(a.phase,'ready');
    assert.equal(a.rewards.length,0);
    interactArcana();
    for(const trial of current().trials) trial.done=true;
    r.player.x+=90;
    updateArcana(.1);
    assert.equal(a.rewards.length,1);
    random.mock.mockImplementationOnce(()=>.99);
    assert.ok(interactArcana());
    assert.equal(a.phase,'finished');
  }
});

test('C6 Lucia gives each of three Rainbow chests 192 loot rolls',ctx=>{
  const s=createNewSave('berserker');setState(s);
  s.equippedLeaguePets=['lucia_arcana'];
  s.petsOwned.lucia_arcana={constellation:6};
  book().path={...newPath(),pos:75,chests:[5]};
  r.mode='hideout';
  enterArcana();
  const a=current().arena;
  interactArcana();
  for(const trial of current().trials) trial.done=true;
  updateArcana(.01);
  ctx.mock.method(Math,'random',()=>.2);
  assert.ok(interactArcana());
  assert.equal(a.rewards.length,3);
  Object.assign(r.player,{x:a.x,y:a.y});
  for(let i=1;i<=3;i++){
    assert.ok(interactArcana());
    assert.equal(r.groundLoot.length,i*192);
  }
  assert.equal(a.phase,'finished');
});
