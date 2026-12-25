import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { endgame } from './endgameHero.mjs';

const server = await createServer({ configFile:false, server:{ middlewareMode:true, hmr:false, ws:false }, optimizeDeps:{ noDiscovery:true } });
const el = {focus(){},setAttribute(){},appendChild(){},remove(){},getContext:()=>({}),style:{},classList:{toggle(){},remove(){},add(){},contains:()=>true},addEventListener(){}};
globalThis.document = {body:el,querySelector:()=>null,querySelectorAll:()=>[],getElementById:id=>id==='buffBar' ? null : el,createElement:()=>el,addEventListener(){}};
globalThis.window = {addEventListener(){}};
after(() => { clearTimeout(el._t); return server.close(); });
const load = path => server.ssrLoadModule('/src/'+path+'.ts');
const { createNewSave: freshSave } = await load('state/save');
const createNewSave = id => endgame(freshSave(id));
const { runtime, setState } = await load('state/store');
const { breachPlan, legionPlan, depthsPlan, vaultPlan } = await load('engine/realmPlans');
const { shortcuts, JUMP_TILES } = await load('engine/mapPlans');
const { mulberry32 } = await load('engine/grid');
const { isWalkable } = await load('engine/mapGen');
const { enterBossRealm } = await load('engine/leagues/bossRealms');
const { enterAbyssalDepths, exitAbyssalDepths } = await load('engine/leagues/abyss');
const { enterCentralVault, exitCentralVault } = await load('engine/leagues/outlaw');
const { enterSimulacrum, exitSimulacrum } = await load('engine/leagues/delirium');
const { mirageOf, surroundings } = await load('data/surroundings');
const { BOSS_REALMS } = await load('data/leagues');
const { BIOMES } = await load('data/biomes');

const plans = [['legion', legionPlan()], ...Array.from({length:60},(_,i)=>['breach '+i, breachPlan(mulberry32(i))])];
test('realm floors are connected, 50% larger than before and have no jumps that fall short', () => {
  for (const [name, plan] of plans) {
    const { grid, size, start, arena, stops } = plan, at = p => grid[Math.floor(p.y)*size+Math.floor(p.x)];
    const area = grid.reduce((a,b)=>a+b,0), old = name === 'legion' ? 2614 : 2576;
    assert.ok(Math.abs(area/old-1.5)<.12, name+' '+area);
    // The grid holds only ground that is reachable from the start.
    assert.ok(at(start) && at(arena) && stops.every(at), name);
    for (let a=0;a<360;a+=5) assert.ok(at({x:arena.x+.5+15*Math.cos(a*Math.PI/180),y:arena.y+.5+15*Math.sin(a*Math.PI/180)}), name);
    assert.deepEqual(shortcuts(grid,size).filter(g=>g.width>JUMP_TILES), [], name);
  }
});

test('realms hold half as many monsters again and the same chests and reward soldiers', t => {
  t.mock.method(Math,'random',mulberry32(7));
  for (const [id, before, chests] of [['breach',145,3],['legion',163,3]]) {
    const save = createNewSave('ranger');
    setState(save);
    runtime.mode = 'hideout'; runtime.savedParentMap = null;
    save.currencies[BOSS_REALMS[id].currencyId] = BOSS_REALMS[id].cost;
    assert.ok(enterBossRealm(id) !== false);
    assert.equal(runtime.bossRealm.id, id);
    const { enemies, props } = runtime;
    assert.ok(enemies.every(e=>isWalkable(e.x,e.y)));
    assert.ok(Math.abs(enemies.length/before-1.48)<.1, id+' '+enemies.length);
    assert.equal(props.filter(p=>p.type==='realm_chest').length, chests);
    if (id==='legion') assert.equal(enemies.filter(e=>e.rewardType && !e.isRealmBoss).length, 11);
    assert.equal(enemies.filter(e=>e.isRealmBoss).length, 1);
  }
});

test('Simulacrum hides the features of the map it was opened from and brings them back', () => {
  const save = createNewSave('ranger');
  setState(save);
  save.currencies.simulacrum_splinter = 1000;
  Object.assign(runtime,{mode:'hideout',savedParentMap:null,bossRealm:null,inSimulacrum:false});
  const features = runtime.mapFeatures = [{kind:'rocks',x:5,y:5,r:2,turn:0}];
  assert.ok(enterSimulacrum() !== false);
  assert.deepEqual(runtime.mapFeatures, []);
  exitSimulacrum();
  assert.equal(runtime.mapFeatures, features);
});

test('the Depths and the Vault are connected and have clear arenas and no jumps that fall short', () => {
  for (const [name, plan] of [['vault', vaultPlan()], ...Array.from({length:60},(_,i)=>['depths '+i, depthsPlan(mulberry32(i))])]) {
    const { grid, size, start, arena, stops } = plan, at = p => grid[Math.floor(p.y)*size+Math.floor(p.x)];
    assert.ok(at(start) && at(arena) && stops.every(at), name);
    for (let a=0;a<360;a+=5) assert.ok(at({x:arena.x+.5+10*Math.cos(a*Math.PI/180),y:arena.y+.5+10*Math.sin(a*Math.PI/180)}), name+' '+a);
    const seen = new Set([Math.floor(start.y)*size+Math.floor(start.x)]), queue = [...seen];
    for (const c of queue) for (const n of [c-1,c+1,c-size,c+size]) if (grid[n] && !seen.has(n)) { seen.add(n); queue.push(n); }
    assert.equal(seen.size, grid.reduce((a,b)=>a+b,0), name);
    assert.deepEqual(shortcuts(grid,size).filter(g=>g.width>JUMP_TILES), [], name);
  }
});

test('the Depths and the Vault put the parent map away and bring it back', t => {
  t.mock.method(Math,'random',mulberry32(3));
  const save = createNewSave('ranger');
  setState(save);
  save.currencies.vault_keycard = 9;
  for (const [enter, exit, boss, chest, chests] of [
    [()=>enterAbyssalDepths({id:0,depthsPortal:{}}), exitAbyssalDepths, e=>e.isAbyssBoss, 'abyss_chest', 3],
    [()=>enterCentralVault(1), exitCentralVault, e=>e.outlawRole==='vault_boss', 'vault_chest', 5]]) {
    Object.assign(runtime,{mode:'map',biome:BIOMES[0],mapTier:5,savedParentMap:null,bossRealm:null,inSimulacrum:false,enemies:[],props:[]});
    const features = runtime.mapFeatures = [{kind:'rocks',x:5,y:5,r:2,turn:0}], shrines = runtime.shrines = [{}], strongboxes = runtime.strongboxes = [{}];
    assert.ok(enter() !== false);
    assert.equal(runtime.shrines.length + runtime.strongboxes.length, 0);
    assert.ok(runtime.enemies.every(e=>isWalkable(e.x,e.y)));
    assert.equal(runtime.enemies.filter(boss).length, 1);
    assert.equal(runtime.props.filter(p=>p.type===chest).length, chests);
    exit();
    assert.equal(runtime.mapFeatures, features);
    assert.equal(runtime.shrines, shrines);
    assert.equal(runtime.strongboxes, strongboxes);
  }
});

test('every map has a Mirage look of the same style in other colours', () => {
  const mix = () => '#123456';
  for (const { id } of BIOMES) {
    const look = mirageOf(surroundings[id], mix);
    assert.equal(look.style, surroundings[id].style);
    assert.equal(look.tint, '#123456');
    assert.equal(!!look.water, !!surroundings[id].water);
    assert.equal(!!look.mist, !!surroundings[id].mist);
  }
});
