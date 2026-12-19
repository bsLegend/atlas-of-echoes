import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile:false, server:{ middlewareMode:true, hmr:false, ws:false }, optimizeDeps:{ noDiscovery:true }
});

const el = {focus(){},setAttribute(){},appendChild(){},remove(){},getContext:()=>({}),style:{},classList:{toggle(){},remove(){},add(){},contains:()=>true},addEventListener(){}};
globalThis.document = {body:el,querySelector:()=>null,querySelectorAll:()=>[],getElementById:id=>id==='buffBar' ? null : el,createElement:()=>el,addEventListener(){}};
globalThis.window = {addEventListener(){}};
after(() => { clearTimeout(el._t); return server.close(); });
const load = path => server.ssrLoadModule('/src/'+path+'.ts');
const { createNewSave } = await load('state/save');
const { runtime, setState } = await load('state/store');

const { generateEndgameMap } = await load('engine/mapGen');
const { BIOMES } = await load('data/biomes');
const { enterMirage, interactMirage, onMirageKill } = await load('engine/leagues/mirage');
const { getPlayerStats } = await load('state/stats');
const { makeItem } = await load('state/items');
const { MIRAGE_CHANCE, rollShrines, wishes, wishAmount } = await load('data/mirage');
const { generateLayout } = await load('engine/layouts');

test('Mirage uses a fixed chance, a stable offer and no blessing prompt', t => {
  assert.equal(MIRAGE_CHANCE,.1);
  let seed = 42;
  t.mock.method(Math,'random',()=>((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/2**32));
  setState(createNewSave('ranger'));
  for (let i=0;i<100 && !runtime.leagues.mirage;i++) generateEndgameMap(BIOMES[0],1,[],{mapSeed:42});
  const entry = runtime.leagues.mirage;
  assert.ok(entry);
  const { x, y, wish } = entry;
  Object.assign(runtime.player,{x,y});
  assert.ok(interactMirage({x,y}));
  assert.equal(runtime.modalOpen,'mirage');
  runtime.modalOpen = null;
  assert.ok(interactMirage());
  assert.equal(runtime.leagues.mirage.wish,wish);
  runtime.modalOpen = null;
});

test('each wish keeps the terrain and modifiers, and only the wardens unlock the portal', () => {
  setState(createNewSave('ranger'));
  const biome = BIOMES[0];
  generateEndgameMap(biome, 1, [], { mapSeed:42 });
  const layout = generateLayout({ archetype:biome.layoutArchetype, variant:biome.layoutVariant,
    seed:42, corridorWidth:biome.corridorWidth, obstacleDensity:biome.obstacleDensity });
  const { grid, enemies, mapStats, groundLoot, player } = runtime;
  mapStats.turbo = 25;
  const before = getPlayerStats();
  for (const wish of Object.keys(wishes)) {
    runtime.leagues.mirage = { x:player.x, y:player.y, wish, layout };
    runtime.modalOpen = 'mirage';
    enterMirage();
    const run = runtime.mirage;
    assert.equal(run.guards.size,12);
    assert.equal(runtime.grid,grid);
    assert.equal(runtime.mapStats.turbo,25);
    assert.equal(runtime.mapStats.pack,mapStats.pack + (wish === 'size' ? 20 : 0));
    assert.equal(runtime.leagues.mirage,undefined);
    assert.equal(runtime.enemies.filter(e=>e.isBoss).length,wish === 'bosses' ? 7 : 1);
    if (wish==='boxes') assert.ok(runtime.strongboxes.filter(b=>b.rarity==='unique').length>=3);
    if (wish==='rares') assert.ok(runtime.enemies.every(e=>e.rarity!=='rare' || e.mods.length>=4));
    if (wish==='winter') assert.ok(runtime.enemies.every(e=>e.ailments.chillEffect===.2));
    if (wish==='packs') assert.ok(runtime.enemies.length>=1120);
    if (wish==='rarity') assert.equal(getPlayerStats().iir,before.iir+80);
    if (wish==='rush') assert.ok(getPlayerStats().speed>before.speed);
    onMirageKill(runtime.enemies.find(e=>e.isBoss));
    assert.equal(run.guards.size,12);
    if (wish==='souls') assert.equal(run.souls,1);
    player.x = run.x;
    player.y = run.y;
    const guards = [...run.guards];
    for (const e of guards.slice(1)) onMirageKill(e);
    assert.equal(interactMirage(),false);
    onMirageKill(guards[0]);
    assert.ok(runtime.mapCompleted);
    const loot = {kind:'currency',curId:'gold',amt:1};
    runtime.groundLoot.push(loot);
    assert.ok(interactMirage());
    assert.equal(groundLoot.at(-1),loot);
    assert.equal(runtime.mapCompleted,false);
    assert.equal(runtime.enemies,enemies);
    assert.equal(runtime.groundLoot,groundLoot);
    assert.equal(runtime.mapStats,mapStats);
    assert.ok(!runtime.mirage && !runtime.leagues.mirage);
  }
});

test('gold and currency are separate wishes', () => {
  assert.equal(wishAmount('currency','chaos',5),10);
  assert.equal(wishAmount('gold','gold',5),9);
  assert.equal(wishAmount('currency','gold',5),5);
  assert.equal(wishAmount('gold','chaos',5),5);
});

test('the T0 sash is exclusive and permanent effects respect equipment and timers', t => {
  const save = createNewSave('ranger');
  setState(save);
  t.mock.method(Math,'random',()=>0);
  assert.notEqual(makeItem('belt','unique').fx,'djinn_sash');
  const belt = makeItem('belt','unique',1,0,{source:'mirage'});
  assert.equal(belt.fx,'djinn_sash');
  assert.equal(belt.utier,0);
  assert.match(belt.affix,/You have/);
  save.equipped.belt = belt;
  belt.shrines = ['shrine_echo','shrine_accel'];
  runtime.activeShrines = { shrine_echo:{id:'shrine_echo',t:3,maxT:5} };
  assert.ok(getPlayerStats().shrineEcho);
  assert.ok(getPlayerStats().shrineProjSpeedMult>1);
  assert.equal(runtime.activeShrines.shrine_echo.t,3);
  runtime.activeShrines = {};
  assert.ok(getPlayerStats().shrineEcho);
  belt.bricked = true;
  assert.ok(!getPlayerStats().shrineEcho);
  belt.bricked = false;
  belt.shrines = ['shrine_divine'];
  assert.ok(!getPlayerStats().shrineInvuln);
});

test('distinct shrine rolls exclude Divine and weight the chase pair lowest', () => {
  let seed = 12;
  const rand = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
  let rare = 0, pair = 0;
  for(let i=0;i<100000;i++) {
    const ids = rollShrines(rand);
    assert.ok(ids.length>=1 && ids.length<=2 && new Set(ids).size===ids.length);
    assert.ok(!ids.includes('shrine_divine'));
    const count = ids.filter(id=>id==='shrine_echo'||id==='shrine_accel').length;
    if (count) rare++;
    if (count===2) pair++;
  }
  assert.ok(rare>100 && rare<1000 && pair<10);
  const rolls = [0,.9999,.9999];
  assert.deepEqual(rollShrines(()=>rolls.shift()),['shrine_echo','shrine_accel']);
});
