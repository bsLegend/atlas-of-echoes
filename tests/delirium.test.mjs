import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { endgame } from './endgameHero.mjs';

const server = await createServer({
  configFile:false, server:{ middlewareMode:true, hmr:false, ws:false }, optimizeDeps:{ noDiscovery:true }
});
const el = {getContext:()=>({}),style:{},dataset:{},classList:{toggle(){},remove(){},add(){},contains:()=>true},addEventListener(){}};
const banner = {};
globalThis.document = {body:el,querySelector:()=>null,querySelectorAll:()=>[],getElementById:id=>id==='buffBar' ? null : id==='lootBannerInner' ? banner : el,createElement:()=>el,addEventListener(){}};
globalThis.window = {addEventListener(){}};
after(() => { clearTimeout(el._t); return server.close(); });
const load = path => server.ssrLoadModule('/src/'+path+'.ts');
const { createNewSave: freshSave } = await load('state/save');
const createNewSave = id => endgame(freshSave(id));
const { runtime, setState } = await load('state/store');

const { generateEndgameMap, enterHideout, isWalkable } = await load('engine/mapGen');
const { BIOMES } = await load('data/biomes');
const { ATLAS_CLUSTERS, ATLAS_NODE_MAP, ATLAS_BASE_SPAWN_CHANCE } = await load('data/atlasTree');
const { DELIRIUM_ORBS } = await load('data/leagues');
const { craftMap } = await load('ui/modals/mapBag');
const { createMap } = await load('state/maps');
const { computeEnemyHitBonus } = await load('engine/combat');
const { prepareDelirium, updateNightmare, sweepHitsPlayer, updateDelirium, deliriousPct, deliriumMitigation,
  onDeliriumEnemyKilled, endDelirium, enterSimulacrum, exitSimulacrum, startWave, reviveInSimulacrum } = await load('engine/leagues/delirium');

function map(tier=1,options={}) {
  const save=createNewSave('berserker');
  setState(save);
  generateEndgameMap(BIOMES[0],tier,[],{mapSeed:42,...options});
  save.maps.push(createMap(tier));
  save.selectedMapUid=save.maps[0].uid;
  return save;
}

test('Delirium wheels are connected and at least 200px from existing clusters',()=>{
  const wheels=ATLAS_CLUSTERS.filter(c=>c.league==='delirium');
  assert.equal(wheels.length,6);
  for (const w of wheels) {
    assert.ok(ATLAS_NODE_MAP[w.anchor].links.includes(w.id+'_s0'));
    for (const c of ATLAS_CLUSTERS) if (c!==w) assert.ok(Math.hypot(w.cx-c.cx,w.cy-c.cy)>=200);
  }
});

test('Travel links stay outside league wheels, including the Expedition extension',()=>{
  for (const a of Object.values(ATLAS_NODE_MAP)) {
    if (a.type!=='travel') continue;
    for (const id of a.links) {
      const b=ATLAS_NODE_MAP[id], dx=b.x-a.x, dy=b.y-a.y;
      for (const w of ATLAS_CLUSTERS) {
        if (w.id===b.clusterId) continue;
        const t=Math.max(0,Math.min(1,((w.cx-a.x)*dx+(w.cy-a.y)*dy)/(dx*dx+dy*dy)));
        assert.ok(Math.hypot(w.cx-a.x-t*dx,w.cy-a.y-t*dy)>=80,a.id+' crosses '+w.id);
      }
    }
    for (const b of Object.values(ATLAS_NODE_MAP)) {
      if (b!==a) assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=45,a.id+' overlaps '+b.id);
    }
  }
});

test('All Delirium spawn wheels guarantee a Mirror',()=>{
  const save=map();
  save.atlasLoadouts[0].nodes=['atlas_origin',...Object.values(ATLAS_NODE_MAP)
    .filter(n=>n.league==='delirium' && n.isSpawn).map(n=>n.id)];
  generateEndgameMap(BIOMES[0],1,[],{mapSeed:42});
  const d=runtime.leagues.delirium;
  assert.equal(d.mode,'mirror');
  assert.equal(ATLAS_BASE_SPAWN_CHANCE+d.lb.deliriumChance,100);
});

test('Mirror spawns on floor, pauses for combat, resets grace and pays out once',()=>{
  map();
  prepareDelirium(runtime.enemies.find(e=>e.isBoss));
  const d=runtime.leagues.delirium, p=runtime.player;
  const r=Math.hypot(p.x-d.x,p.y-d.y);
  assert.ok(isWalkable(d.x,d.y) && r>=160 && r<=280);
  p.x=d.x; p.y=d.y;
  updateDelirium(0.01);
  assert.equal(deliriousPct(p),10);
  for (let i=0;i<6;i++) {
    d.progress=d.cost-1;
    onDeliriumEnemyKilled({...p,rarity:'normal'});
  }
  assert.deepEqual(d.tiles.map(t=>t.tier),[7,5,3,1]);
  d.elapsed=18;
  updateDelirium(1);
  assert.equal(d.innerR,38);
  assert.equal(d.outOfFogTimer,4);
  runtime.strongboxes=[{state:'ambush'}];
  updateDelirium(5);
  assert.equal(d.innerR,38);
  assert.equal(d.outOfFogTimer,4);
  runtime.strongboxes=[];
  p.x+=180;
  updateDelirium(0.1);
  assert.equal(d.outOfFogTimer,5);
  p.x=d.x;
  updateDelirium(5);
  assert.equal(d.state,'done');
  const drops=runtime.groundLoot.length;
  assert.ok(drops>=17);
  endDelirium();
  assert.equal(runtime.groundLoot.length,drops);
});

test('fractured maps reject Divine without payment and keep locked mods through rerolls',async t=>{
  const {applyOrbMutation}=await load('ui/modals/crafting');
  const save=map();
  const locked={id:'locked',dmg:23,fractured:true};
  const cm=save.maps[0];
  cm.mods=[structuredClone(locked),{id:'replace'}];
  cm.rarity='rare';
  save.currencies.divine=1;
  const before=structuredClone(cm);
  assert.equal(craftMap('divine'),false);
  assert.equal(applyOrbMutation(cm,'divine').ok,false);
  assert.equal(save.currencies.divine,1);
  assert.deepEqual(cm,before);
  const random=t.mock.method(Math,'random',()=>0);
  for (const [orb,roll,count] of [['transmute',0,1],['alchemy',0,4],['chaos',0,4],['vaal',0,4],['vaal',.99,8]]) {
    random.mock.mockImplementation(()=>roll);
    cm.corrupted=false;
    save.currencies[orb]=1;
    assert.ok(craftMap(orb));
    assert.equal(cm.mods.length,count);
    assert.deepEqual(cm.mods.filter(m=>m.fractured),[locked]);
  }
});

test('five locked orbs, mitigation, immediate payout and boss Orb drops',()=>{
  const save=map(16);
  for (const id of Object.keys(DELIRIUM_ORBS)) {
    save.currencies[id]=2;
    assert.ok(craftMap(id));
  }
  assert.equal(craftMap('delirium_orb_map'),false);
  assert.equal(save.currencies.delirium_orb_map,1);
  assert.equal(save.maps[0].deliriousPct,100);
  generateEndgameMap(BIOMES[1],16,[],save.maps[0]);
  const d=runtime.leagues.delirium;
  assert.equal(d.mode,'map');
  assert.deepEqual(d.tiles.map(t=>t.type),Object.values(DELIRIUM_ORBS));
  const e={x:1,y:1,rarity:'normal'};
  assert.equal(deliriumMitigation(e),0.28);
  assert.equal(deliriumMitigation({...e,rarity:'rare'}),0.35);
  assert.equal(computeEnemyHitBonus(e,runtime.player),1.3);
  d.lb.deliriumOrbChance=100;
  onDeliriumEnemyKilled({...e,isLeagueBoss:true,deliriumBoss:'kosis'});
  assert.equal(d.tiles[0].tier,2);
  assert.ok(runtime.groundLoot.length>=11);
  assert.ok(runtime.groundLoot.some(l=>l.curId?.startsWith('delirium_orb')));
});

test('Singular Orbs retain one quarter of boosted T0 rolls without reducing payouts or bonus and boss odds',t=>{
  map(16,{deliriousPct:20,deliriumRewards:['Unique']});
  const d=runtime.leagues.delirium;
  const enemy={x:1,y:1,rarity:'normal'};
  d.dropMult=3;
  let roll;
  t.mock.method(Math,'random',()=>roll);
  function uniques(e=enemy) {
    runtime.groundLoot.length=0;
    d.progress=e.deliriumBoss ? 0 : d.cost-1;
    onDeliriumEnemyKilled(e);
    return runtime.groundLoot.filter(l=>l.item?.rarity==='unique').map(l=>l.item.utier);
  }
  for (const boost of [0,.2]) {
    d.lb.deliriumTierBoost=boost;
    const t0=.375*(1+1.4*boost);
    const chance=t0/(t0+8*(1+.8*boost)+28+62.5);
    roll=chance*.749;
    assert.deepEqual(uniques(),[3,3,3]);
    roll=chance*.751;
    assert.deepEqual(uniques(),[0,0,0]);
    roll=chance*1.001;
    assert.deepEqual(uniques(),[1,1,1]);
  }
  roll=.002;
  assert.deepEqual(uniques({...enemy,deliriumBoss:'kosis'}),[0,0,0,3,3,3,3,3,3]);
  d.tiles=[{type:'Gear',bonus:'Unique',tier:0}];
  assert.deepEqual(uniques(),[0,0,0]);
});

test('ordinary Delirium enemies drop splinters less often than before', t=>{
  const save=map(16);
  save.currencies.delirium_orb_currency=1;
  craftMap('delirium_orb_currency');
  generateEndgameMap(BIOMES[1],16,[],save.maps[0]);
  const d=runtime.leagues.delirium;
  const enemy={x:d.x,y:d.y,rarity:'normal',isDelirium:true};
  let roll=0.03;
  t.mock.method(Math,'random',()=>roll);
  const count=()=>runtime.groundLoot.filter(l=>l.curId==='simulacrum_splinter').length;
  onDeliriumEnemyKilled(enemy);
  assert.equal(count(),0);
  roll=0.02;
  onDeliriumEnemyKilled(enemy);
  assert.equal(count(),1);
});

test('Simulacrum charges once, preserves waves on death and restores the parent',()=>{
  const save=map(12);
  save.currencies.simulacrum_splinter=100;
  assert.equal(enterSimulacrum(),false);
  enterHideout();
  const parent=runtime.grid;
  save.currencies.simulacrum_splinter=99;
  assert.equal(enterSimulacrum(),false);
  save.currencies.simulacrum_splinter=100;
  assert.ok(enterSimulacrum());
  assert.equal(save.currencies.simulacrum_splinter,0);
  for (let wave=1;wave<=15;wave++) {
    assert.ok(startWave());
    assert.equal(startWave(),false);
    assert.equal(runtime.simulacrumState.mods.length,wave);
    const bosses=runtime.enemies.filter(e=>!e.dead && e.deliriumBoss).map(e=>e.deliriumBoss);
    assert.equal(bosses.includes('omniphobia'),[8,12,15].includes(wave));
    assert.equal(bosses.includes('kosis'),[10,14,15].includes(wave));
    if (wave===10) {
      const current=runtime.enemies;
      assert.ok(reviveInSimulacrum());
      assert.equal(runtime.simulacrumState.lives,5);
      assert.equal(runtime.enemies,current);
    }
    const before=runtime.groundLoot.length;
    for (const enemy of runtime.enemies) onDeliriumEnemyKilled(enemy);
    runtime.enemies=[];
    updateDelirium(0.1);
    assert.ok(runtime.groundLoot.length>before);
    assert.ok(!runtime.groundLoot.some(l=>l.curId==='simulacrum_splinter'));
    assert.equal(save.delirium.maxSimulacrumWave,wave);
  }
  assert.equal(deliriousPct(runtime.player),100);
  assert.equal(startWave(),false);
  exitSimulacrum();
  assert.equal(runtime.grid,parent);
  assert.equal(runtime.inSimulacrum,false);
});

test('Endless fog stays active, allows Orb drops and respects pet duplication',async()=>{
  const save=map();
  save.atlasLoadouts[0].nodes=['atlas_origin','c_dl_sp3_not','c_dl_ek1_not'];
  save.petsOwned.veyra_delirium={count:7,constellation:6};
  save.equippedLeaguePets=['veyra_delirium'];
  prepareDelirium(runtime.enemies.find(e=>e.isBoss));
  const d=runtime.leagues.delirium;
  runtime.player.x=d.x; runtime.player.y=d.y;
  updateDelirium(0);
  assert.equal(d.lb.deliriumDelay,4);
  assert.equal(d.lb.deliriumProgress,0.15);
  assert.ok(d.lb.deliriumEndless);
  updateDelirium(90);
  assert.equal(d.innerR,0);
  runtime.player.x+=d.radius*0.5;
  updateDelirium(1);
  const boss=runtime.enemies.find(e=>e.deliriumBoss);
  assert.equal(boss.deliriumBoss,'omniphobia');
  d.dropMult=3;
  d.lb.deliriumOrbChance=100;
  onDeliriumEnemyKilled(boss);
  assert.ok(runtime.groundLoot.some(l=>l.curId==='simulacrum_splinter' && l.amt===12));
  endDelirium();
  assert.ok(runtime.groundLoot.some(l=>l.curId?.startsWith('delirium_orb')));
});

test('Kosis beams have a safe windup and hit at most once per sweep',()=>{
  map(16,{deliriousPct:20,deliriumRewards:['Gems']});
  const p=runtime.player;
  updateNightmare({x:p.x-100,y:p.y,dmg:100,isLeagueBoss:true,deliriumBoss:'kosis',nightmareCd:0},0.1,100);
  const beams=runtime.effects.filter(ef=>ef.sweep);
  assert.equal(beams.length,2);
  for (const beam of beams) {
    assert.equal(sweepHitsPlayer(beam),false);
    beam.life=0.55;
    assert.equal(sweepHitsPlayer(beam),true);
    assert.equal(sweepHitsPlayer(beam),false);
  }
});
