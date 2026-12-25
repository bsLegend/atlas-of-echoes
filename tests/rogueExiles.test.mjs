import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile:false, server:{ middlewareMode:true, hmr:false, ws:false }, optimizeDeps:{ noDiscovery:true }
});
const el = {getContext:()=>({}),style:{},classList:{remove(){},add(){},toggle(){},contains:()=>true},addEventListener(){}};
const banner = {};
globalThis.document = {querySelector:()=>null,querySelectorAll:()=>[],getElementById:id=>id==='lootBannerInner' ? banner : el,createElement:()=>el,addEventListener(){}};
globalThis.window = {addEventListener(){}};
after(() => { clearTimeout(el._t); return server.close(); });
const load = path => server.ssrLoadModule('/src/'+path+'.ts');
const { createNewSave } = await load('state/save');
const { runtime, setState } = await load('state/store');
const { spawnExiles, wildExileCount } = await load('engine/rogueExiles');
const { ATLAS_NODES } = await load('data/atlasTree');
const { atlasRefund } = await load('engine/treeRefund');
const { findShortestAtlasPath } = await load('ui/modals/atlasModal');
const { getLeagueBonuses } = await load('engine/leagues/shared');
const { killEnemy, executeEnemyAttack } = await load('engine/combat');
const { dropExileLoot, stackNewPickups } = await load('engine/loot');
const { isWalkable } = await load('engine/placement');
const { ROGUE_EXILES, EXILE_CONVERSIONS } = await load('data/rogueExiles');
const { TILE_SIZE } = await load('data/constants');
const { getMobArchetypeConfig } = await load('data/enemyArchetypes');
setState(createNewSave('berserker'));

function reset(tier=16) {
  Object.assign(runtime,{mapTier:tier,mode:'map',monsterLevel:20,mapStats:{iiq:0,iir:0,turbo:0},mapW:50,mapH:50,
    grid:new Uint8Array(2500).fill(1),enemies:[],groundLoot:[],totalMapMobs:0,enemyProjs:[],effects:[]});
}
const rooms = Array.from({length:22},(_,i)=>({cx:i*2+2,cy:5}));
const boss = {x:500,y:900};
const spawn = bonuses => spawnExiles(rooms,boss,{exileChance:90,...bonuses},100);

test('all eight notables have paths, refunds and aggregated bonuses', () => {
  const nodes = ATLAS_NODES.filter(n => n.league === 'exile');
  const notables = nodes.filter(n => n.type === 'notable');
  assert.equal(notables.length,8);
  for (const n of notables) {
    const allocated = new Set(['atlas_origin']);
    const path = findShortestAtlasPath(n.id,allocated);
    assert.ok(path?.includes(n.id));
    path.forEach(id=>allocated.add(id));
    assert.deepEqual(atlasRefund(allocated,n.id),new Set([n.id]));
  }
  const b = getLeagueBonuses([],nodes.map(n=>n.id));
  assert.deepEqual([b.exileChance,b.exilePairChance,b.exileBodyguardChance,b.exileIir,b.exileExceptionalChance,
    b.exileGiantChance,b.exileRuckusChance,b.exileTrader,b.exilePossessed],[210,32,36,30,10,12,8,true,true]);
});

test('surpassing rolls use the remainder, including the 10% base', t => {
  let r = 0;
  t.mock.method(Math,'random',()=>r);
  for (const chance of [10,160,225]) {
    let count = 0;
    for (let i=0;i<100;i++) { r=(i+0.5)/100; count+=wildExileCount(chance); }
    assert.equal(count,chance);
  }
});

test('Ruckus adds 20, pairs roll once, guards flank the boss and tier gates apply', () => {
  reset(1);
  assert.equal(spawn({exileRuckusChance:100,exilePairChance:100,exileBodyguardChance:100,exileExceptionalChance:100}),true);
  assert.equal(runtime.enemies.length,44);
  const guards = runtime.enemies.filter(e=>e.rogueExile.isBodyguard);
  assert.deepEqual(guards.map(e=>e.x),[372,628]);
  assert.ok(guards.every(e=>e.rogueExile.hasAdditionalRewards));
  for (const e of runtime.enemies) {
    assert.equal(e.rogueExile.isExceptional,false);
    assert.equal(e.hp,100*getMobArchetypeConfig(e.type).hpMult*4.4*1.25);
  }
});

test('Exceptional Giants split twice on real kills and inherit all rolls', () => {
  reset();
  spawn({exileGiantChance:100,exileExceptionalChance:100,exileTrader:true});
  const parent = runtime.enemies[0];
  assert.ok(parent.rogueExile.isPossessed && parent.shrineBuffId && parent.shrineBuffId !== 'shrine_divine');
  assert.equal(new Set(parent.mods.map(m=>m.id)).size,2);
  assert.ok(EXILE_CONVERSIONS.includes(parent.rogueExile.rewardConversion));
  parent.x = TILE_SIZE/2;
  for (const e of runtime.enemies) {
    assert.ok(isWalkable(e.x,e.y));
    assert.deepEqual(e.mods,parent.mods);
    assert.deepEqual({...e.rogueExile,giantStage:2},parent.rogueExile);
    assert.ok(e === parent || e.maxHp < parent.maxHp);
    const before = runtime.enemies.length;
    killEnemy(e);
    if (e.rogueExile.giantStage) {
      const [a,b] = runtime.enemies.slice(before);
      assert.notDeepEqual([a.x,a.y],[b.x,b.y]);
    }
    assert.ok(runtime.enemies.length <= 7);
  }
  assert.deepEqual(runtime.enemies.map(e=>e.rogueExile.giantStage),[2,1,1,0,0,0,0]);
  assert.ok(runtime.groundLoot.length >= 63);
});

test('nearby currency stacks before scatter without changing other drops', () => {
  const exalt = x => ({kind:'currency', curId:'exalted', amt:1, x, y:0, t:0});
  const loot = Array.from({length:15}, (_,i) => ({...exalt(i), tx:i%2 ? 80 : -80}));
  const gear = {kind:'item', t:0};
  loot.splice(5,0,gear);
  loot.push({...exalt(0),curId:'chaos'},exalt(161));
  stackNewPickups(loot);
  assert.deepEqual(loot.map(l=>l.amt),[15,undefined,1,1]);
  assert.equal(loot[1],gear);
  assert.equal(loot[2].curId,'chaos');
  loot.forEach(l=>l.t=1);
  loot.push({...exalt(80),amt:3});
  stackNewPickups(loot);
  stackNewPickups(loot);
  assert.equal(loot.length,4);
  assert.equal(loot[0].amt,18);
  assert.equal(loot[0].t,1);
});

test('nine equipment slots, four conversions and separate cache', () => {
  for (const rewardConversion of ['none',...EXILE_CONVERSIONS]) {
    reset();
    runtime.monsterLevel = 80;
    dropExileLoot(0,0,{rewardConversion,giantStage:0,hasAdditionalRewards:true});
    assert.equal(runtime.groundLoot.length,10);
    const gear = runtime.groundLoot.slice(0,9);
    if (rewardConversion === 'all_currency') {
      assert.ok(gear.every(l=>l.kind==='currency'));
      continue;
    }
    const items = gear.map(l=>l.item);
    const slots = items.map(i=>i.slot.replace(/^ring[12]$/,'ring'));
    assert.ok(items.every(i=>['magic','rare','unique'].includes(i.rarity)));
    if (rewardConversion === 'all_jewellery') {
      assert.ok(slots.every(s=>['ring','amulet'].includes(s)));
      assert.ok(items.every(i=>i.rarity !== 'magic'));
    } else assert.deepEqual(slots,['weapon','offhand','helm','chest','gloves','boots','belt','amulet','ring']);
    if (rewardConversion === 'all_corrupted') assert.ok(items.every(i=>i.corrupted && i.implicits.length));
    if (rewardConversion === 'high_quality') assert.ok(items.every(i=>i.lootTier === 5));
  }
});

test('map entry reads the selected loadout and announces Ruckus', async () => {
  const { generateEndgameMap } = await load('engine/mapGen');
  const { BIOMES } = await load('data/biomes');
  const save = createNewSave('berserker');
  setState(save);
  const ruckus = ATLAS_NODES.find(n=>n.name==='Ruckus');
  const previous = ruckus.mod;
  save.atlasLoadouts[0].nodes = ['atlas_origin',ruckus.id];
  try {
    ruckus.mod = {exileRuckusChance:100,exileChance:90,exileBodyguardChance:100};
    generateEndgameMap(BIOMES[0],16,[],{mapSeed:42});
    const exiles = runtime.enemies.filter(e=>e.rogueExile);
    assert.equal(exiles.length,23);
    assert.ok(exiles.every(e=>isWalkable(e.x,e.y)));
    assert.match(banner.innerHTML,/Anarchy! 20 Rogue Exiles/);
  } finally { ruckus.mod = previous; }
});

test('removed exile_map currency is absent and rejected by craftMap', async () => {
  const { CURRENCIES } = await load('data/currencies');
  const { craftMap } = await load('ui/modals/mapBag');
  const { createMap } = await load('state/maps');
  const save = createNewSave('berserker');
  setState(save);
  assert.equal(Object.hasOwn(CURRENCIES, 'exile_map'), false);
  save.maps = [createMap(1)];
  save.selectedMapUid = save.maps[0].uid;
  save.currencies.exile_map = 1;
  assert.equal(craftMap('exile_map'), false);
  assert.equal(save.maps[0].rarity, 'normal');
  assert.equal(save.maps[0].mods.length, 0);
  assert.equal(save.currencies.exile_map, 1);
});

test('all twelve kits attack and schedule their next cast', () => {
  assert.equal(ROGUE_EXILES.length,12);
  for (const kit of ROGUE_EXILES) {
    reset();
    spawn({});
    const e = runtime.enemies[0];
    e.rogueExile.exileId = kit.id;
    e.atkCd = 0;
    Object.assign(runtime.player,{hp:1e7,maxHp:1e7,x:e.x+40,y:e.y});
    executeEnemyAttack(e,runtime.player,40,0,40);
    assert.ok(e.atkCd > 0 && (runtime.effects.length || runtime.enemyProjs.length),kit.id);
  }
});
