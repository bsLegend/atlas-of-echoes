import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile:false, server:{ middlewareMode:true, hmr:false, ws:false }, optimizeDeps:{ noDiscovery:true }
});
const cards = [];
const el = {appendChild(card){ cards.push(card.innerHTML); },remove(){},getContext:()=>({}),style:{},classList:{toggle(){},remove(){},add(){},contains:()=>true},addEventListener(){}};
globalThis.document = {body:el,querySelector:()=>null,querySelectorAll:()=>[],getElementById:id=>id==='buffBar' ? null : el,createElement:()=>el,addEventListener(){}};
globalThis.window = {addEventListener(){}};
after(() => { clearTimeout(el._t); return server.close(); });
const load = path => server.ssrLoadModule('/src/'+path+'.ts');
const { createNewSave } = await load('state/save');
const { runtime, setState } = await load('state/store');

const { generateEndgameMap } = await load('engine/mapGen');
const { BIOMES } = await load('data/biomes');
const { interactOverrealm, exitOverrealm, onOverrealmKill, updateOverrealm } = await load('engine/leagues/overrealm');
const { pullPickup, stackNewPickups, dropLootAt } = await load('engine/loot');
const { audio } = await load('render/audio');

const { getLeagueBonuses } = await load('engine/leagues/shared');
const { ATLAS_NODE_MAP } = await load('data/atlasTree');

test('four Overrealm floors and the keeper return remaining drops and replay their sounds once', t => {
  setState(createNewSave('ranger'));
  generateEndgameMap(BIOMES[0], 1, [], { mapSeed:42 });
  const { x, y } = runtime.player;
  runtime.leagues.overrealm = [{ kind:'entry', x, y, points:[], mapPackCount:0 }];
  const original = { kind:'item', item:{ rarity:'unique', utier:0 }, x:0, y:0, t:1 };
  runtime.groundLoot = [original];
  assert.ok(interactOverrealm());
  const sounds = [];
  t.mock.method(audio, 'playDrop', (...args) => sounds.push(args));
  t.mock.method(audio, 'playT1Drop', () => sounds.push(['T1']));
  const gear = [
    { rarity:'unique', utier:1 }, { rarity:'rare', lootTier:4 },
    { rarity:'rare', lootTier:5 }, { rarity:'unique', utier:3 }
  ];
  const items = [];
  for (let floor = 1; floor <= 4; floor++) {
    assert.equal(runtime.overrealm.floor, floor);
    if (floor >= 3) assert.equal(runtime.overrealm.shadowKills.length, 2);
    const item = { kind:'item', item:{ id:floor, ...gear[floor - 1] } };
    items.push(item);
    runtime.groundLoot.push(item, { kind:'currency', curId:'gold', amt:floor, age:20, pullTime:0.4 });
    Object.assign(runtime.overrealm, { floorKills:1, advanceChance:floor < 4 ? 100 : 0 });
    if (floor === 4) t.mock.method(Math, "random", () => 0.01);
    assert.ok(interactOverrealm());
    if (floor < 4) {
      assert.ok(interactOverrealm());
      assert.equal(runtime.groundLoot.length, 0);
    } else assert.ok(runtime.groundLoot.includes(item));
  }
  assert.equal(runtime.overrealm.phase, 'keeper');
  runtime.groundLoot.push({ kind:'currency', curId:'gold', amt:5 });
  runtime.groundLoot.push({ kind:'currency', curId:'chaos', amt:1 });
  assert.deepEqual(sounds, []);
  exitOverrealm();
  exitOverrealm();
  assert.deepEqual(sounds, [[5, 1], ['T1'], [3, 3], [3]]);
  stackNewPickups(runtime.groundLoot);
  assert.equal(runtime.groundLoot[0], original);
  assert.deepEqual(runtime.groundLoot.filter(d => d.kind === 'item'), [original, ...items]);
  const gold = runtime.groundLoot.filter(d => d.curId === 'gold');
  assert.equal(gold.length, 1);
  assert.equal(gold[0].amt, 15);
  for (const drop of runtime.groundLoot.slice(1)) {
    assert.deepEqual([drop.x, drop.y, drop.t, drop.age, drop.pullTime], [x, y, 0, 0, 0]);
  }
  assert.equal(pullPickup(gold[0], runtime.player, 0.02, true), false);
});

function enterFloor(configure = () => {}) {
  const save = createNewSave('ranger');
  configure(save);
  setState(save);
  generateEndgameMap(BIOMES[0], 1, [], { mapSeed:42 });
  const { x, y } = runtime.player;
  const points = Array.from({length:11}, () => ({x, y, rarity:'rare'}));
  runtime.leagues.overrealm = [{ kind:'entry', x, y, points, mapPackCount:22 }];
  assert.ok(interactOverrealm());
  return save;
}

test('unweighted milestones use the opening count and containment pays only once', t => {
  const save = enterFloor();
  const run = runtime.overrealm;
  assert.equal(run.keeperChance, 2);
  assert.equal(run.earlyFinishKills, 6);
  assert.equal(run.shadowKills[0], 3);
  assert.equal(run.shadows.length, 0);
  run.shadowKills = [3,5];
  run.disturbance = null;
  runtime.totalMapMobs += 10;
  t.mock.method(Math, 'random', () => 0.01);
  for (let i = 1; i <= 9; i++) {
    onOverrealmKill(runtime.enemies[i]);
    assert.equal(run.shadows.length, Number(i >= 3) + Number(i >= 5));
    assert.equal(save.leagueStats.overrealmContained, Number(i >= 6));
    if (i === 5) {
      interactOverrealm();
      assert.equal(run.phase, 'hunt');
    }
  }
  assert.equal(run.iiq, 20);
  assert.deepEqual(run.shadows, [
    { quality:'Blue', name:'Abundance', bonus:'+10% item quantity' },
    { quality:'Blue', name:'Abundance', bonus:'+10% item quantity' }
  ]);
  assert.match(cards.at(-1), /Blue Bottled Shadow.*Abundance.*10% item quantity/);
  interactOverrealm();
  assert.equal(runtime.leagues.overrealm[0].kind, 'deeper');
  exitOverrealm();
});

test('one bottle floor keeps its shadow on timeout without granting containment', () => {
  enterFloor();
  const run = runtime.overrealm;
  run.shadowKills = [3];
  for (const mob of runtime.enemies.slice(0,5)) onOverrealmKill(mob);
  updateOverrealm(100);
  assert.equal(run.shadows.length, 1);
  assert.equal(runtime.leagues.overrealm[0].kind, 'exit');
  exitOverrealm();
});

test('only Atlas nodes increase the terminal roll, which can miss', t => {
  const save = enterFloor();
  const pets = ['ione_overrealm','nera_overrealm'];
  for (const id of pets) save.petsOwned[id] = { constellation:6 };
  assert.equal(getLeagueBonuses(pets, []).overrealmKeeperChance, 0);
  const all = getLeagueBonuses(pets, Object.keys(ATLAS_NODE_MAP));
  assert.equal(all.overrealmKeeperChance, 28);
  assert.equal(all.overrealmPenalty, 60);
  assert.equal(all.overrealmEveryDoor, true);
  assert.equal(all.overrealmFirstOrange, 1);
  Object.assign(runtime.overrealm, { floorKills:7, floor:3, advanceChance:0, keeperChance:6 });
  t.mock.method(Math, 'random', () => 0.06);
  interactOverrealm();
  assert.equal(runtime.leagues.overrealm[0].kind, 'exit');
  interactOverrealm();
  assert.equal(runtime.overrealm, null);
});

test('the Doorkeeper always guards the contained fourth floor, and only that', t => {
  for (const contained of [true, false]) {
    enterFloor();
    const run = runtime.overrealm;
    assert.equal(run.seconds, 27);
    Object.assign(run, { floor:3, floorKills:7, advanceChance:100, keeperChance:0 });
    interactOverrealm();
    interactOverrealm();
    assert.deepEqual([run.floor, run.phase, run.seconds, run.keeperChance], [4, 'hunt', 21, 100]);
    const random = t.mock.method(Math, 'random', () => 0.999);
    run.floorKills = run.earlyFinishKills - (contained ? 0 : 1);
    updateOverrealm(100);
    random.mock.restore();
    assert.equal(runtime.leagues.overrealm[0].kind, contained ? 'guarded' : 'exit');
    assert.equal(runtime.enemies.filter(e => e.overrealmRole === 'keeper').length, Number(contained));
    if (contained) {
      onOverrealmKill(runtime.enemies.find(e => e.overrealmRole === 'keeper'));
      assert.equal(runtime.leagues.overrealm[0].kind, 'exit');
    }
    exitOverrealm();
  }
});

test('keeper cache grants twenty rolls, scaling with Resonance and currency bonuses', t => {
  enterFloor();
  const run = runtime.overrealm;
  Object.assign(run, {phase:'keeper', ordinaryQuantity:0.36, cache:20, currency:100, currencyEcho:100});
  t.mock.method(Math, 'random', () => 0.25);
  onOverrealmKill({overrealmRole:'keeper'});
  assert.equal(runtime.groundLoot.length, 24);
  assert.ok(runtime.groundLoot.every(d => d.kind === 'currency' && d.amt === 4));
  dropLootAt(0, 0, 4.5);
  assert.equal(runtime.groundLoot.at(-1).amt, 1);
  exitOverrealm();
});

test('Doorkeeper Images use one chance per kill, then Pactspirit and Reflection copies', async t => {
  const { on } = await load('events');
  const events = [];
  t.after(on('chase-drop', event => events.push(event)));
  for (const [roll, dropMult, echo, expected] of [[.01,3,100,0],[.009,1,0,1],[.009,2,0,2],[.009,3,100,6]]) {
    enterFloor(save => {
      if (dropMult === 1) return;
      save.petsOwned.ione_overrealm = { constellation:dropMult === 3 ? 6 : 0 };
      save.equippedLeaguePets = ['ione_overrealm'];
    });
    Object.assign(runtime.overrealm, { phase:'keeper', echo });
    const rng = t.mock.method(Math,'random',()=>roll);
    onOverrealmKill({overrealmRole:'keeper'});
    rng.mock.restore();
    const drops = runtime.groundLoot.filter(d=>d.kind==='inverse');
    assert.equal(drops.length, Number(expected > 0));
    const helmets = runtime.groundLoot.filter(d=>d.item?.fx==='solid_river');
    assert.equal(helmets.length,expected);
    assert.equal(new Set(helmets.map(d=>d.item.uid)).size,expected);
    assert.ok(helmets.every(d=>d.item.utier===0 && d.item.slot==='helm'));
    exitOverrealm();
    if (!expected) continue;
    assert.ok(runtime.groundLoot.includes(drops[0]));
    assert.equal(drops[0].amt,expected);
    assert.deepEqual(drops[0].image.stats,{dmgPct:4,hp:6});
    stackNewPickups(drops);
    assert.equal(events.at(-1).icon,'inverse');
    assert.equal(events.at(-1).count,expected);
  }
});

test('magnet retains captured currency through a dash and continuous movement', () => {
  for (const dt of [0.05, 1/60, 1/144]) {
    const drop = { x:0, y:0, age:1 };
    const player = { x:400, y:0 };
    assert.equal(pullPickup(drop, player, dt, true), false);
    player.x = 320;
    assert.equal(pullPickup(drop, player, dt, true), false);
    player.x += 800;
    let collected = false;
    for (let i=0; i < Math.ceil(0.5/dt) && !collected; i++) {
      player.x += 1800 * dt;
      collected = pullPickup(drop, player, dt, true);
    }
    assert.ok(collected);
  }
  const drop = { x:0, y:0, age:1, pullTime:0.49 };
  assert.equal(pullPickup(drop, {x:100,y:0}, 0.02, false), false);
  assert.equal(drop.pullTime, 0);
});

test('Master Key branch stacks additively and intercepts a successful advance', t => {
  for (let count=0; count<=3; count++) {
    enterFloor(save => {
      const nodes = ['c_or_ek3_s0','c_or_ek3_s1','c_or_ek3_not'];
      for (let i=0;i<count;i++) nodes.push('c_or_ek3_keeper_'+i);
      save.atlasNodes = nodes;
      if (save.atlasLoadouts) save.atlasLoadouts[0].nodes = nodes;
    });
    const run = runtime.overrealm;
    assert.equal(run.keeperChance,6+8*count);
    assert.equal(run.everyDoor,count===3);
    assert.equal(Math.round(run.ordinaryQuantity*100),90-18*count);
    Object.assign(run,{floorKills:7,advanceChance:100});
    const random = t.mock.method(Math,'random',()=>0.1);
    interactOverrealm();
    assert.equal(runtime.leagues.overrealm[0].kind,count===3?'guarded':'deeper');
    if (count < 3) interactOverrealm();
    random.mock.restore();
    assert.equal(run.phase,count===3?'keeper':'hunt');
    exitOverrealm();
  }
});

test('a missed interception cannot roll again on failed advancement', t => {
  enterFloor();
  Object.assign(runtime.overrealm,{floorKills:7,everyDoor:true,keeperChance:30,advanceChance:0});
  const rolls = [0.30,0.5];
  t.mock.method(Math,'random',()=>rolls.shift() ?? 0);
  interactOverrealm();
  assert.equal(runtime.leagues.overrealm[0].kind,'exit');
  interactOverrealm();
  assert.equal(runtime.overrealm,null);
});

test('Doorkeeper advancement uses the Atlas-adjusted chance and cannot spawn another keeper', t => {
  for (const [roll,kind] of [[0.81,'deeper'],[0.82,'exit']]) {
    enterFloor(save => {
      save.atlasNodes = ['c_or_ek3_s0','c_or_ek3_s1','c_or_ek3_not'];
      if (save.atlasLoadouts) save.atlasLoadouts[0].nodes = save.atlasNodes;
    });
    const run = runtime.overrealm;
    assert.equal(run.advanceChance,82);
    Object.assign(run,{floorKills:7,everyDoor:true,keeperChance:100});
    const random = t.mock.method(Math,'random',()=>roll);
    interactOverrealm();
    assert.equal(run.phase,'keeper');
    onOverrealmKill(runtime.enemies.find(e=>e.overrealmRole==='keeper'));
    assert.equal(run.phase,'cleared');
    assert.equal(runtime.leagues.overrealm[0].kind,kind);
    random.mock.restore();
    exitOverrealm();
  }
});

test('a keeper after a failed advance gives a fresh roll at the same door', t => {
  enterFloor();
  const run = runtime.overrealm;
  Object.assign(run,{floorKills:8,advanceChance:50,keeperChance:30,disturbance:null});
  const {x,y} = runtime.player;
  runtime.savedParentMap.entry.x += 500;
  const loot = {kind:'currency',curId:'gold',amt:7,x,y};
  runtime.groundLoot.push(loot);
  for (const mob of runtime.enemies) mob.dead = true;
  const rolls = [0.6,0.1];
  t.mock.method(Math,'random',()=>rolls.shift() ?? 0.1);
  onOverrealmKill(runtime.enemies[0]);
  assert.equal(run.phase,'keeper');
  assert.deepEqual(runtime.leagues.overrealm,[{x,y,kind:'guarded'}]);
  assert.equal(runtime.player.x,x);
  assert.ok(runtime.groundLoot.includes(loot));
  assert.equal(interactOverrealm(),false);
  const keepers = runtime.enemies.filter(e=>e.overrealmRole==='keeper');
  assert.equal(keepers.length,1);
  runtime.player.x += 20;
  keepers[0].dead = true;
  onOverrealmKill(keepers[0]);
  assert.deepEqual(runtime.leagues.overrealm,[{x,y,kind:'deeper'}]);
  assert.ok(interactOverrealm());
  assert.equal(run.floor,2);
  assert.equal(run.phase,'hunt');
  assert.ok(runtime.savedParentMap.world.groundLoot.includes(loot));
  exitOverrealm();
});

test('Ione rolls per original with no entry multiplier or proc floaters', async t => {
  const { overrealmDropMult } = await load('engine/leagues/overrealm');
  enterFloor(save=>{
    save.petsOwned.ione_overrealm = {constellation:6};
    save.equippedLeaguePets = ['ione_overrealm'];
  });
  const run = runtime.overrealm;
  assert.deepEqual(run.blessedPets,['ione_overrealm']);
  const rolls = [0.29,0.9,0.30,0.9];
  t.mock.method(Math,'random',()=>rolls.shift() ?? 0.1);
  assert.equal(overrealmDropMult(run),3);
  assert.equal(overrealmDropMult(run),1);
  const before = runtime.floaters.length;
  dropLootAt(0,0,1,{source:'overrealm',dropMult:3});
  assert.equal(runtime.floaters.length,before);
  exitOverrealm();
});

test('Solid River discharges on the fourth direct spell or the third at high speed', async t => {
  const { castSkill } = await load('engine/combat');
  const { makeItem } = await load('state/items');
  const { rebuildSpatial } = await load('engine/spatial');
  const save = createNewSave('witch');
  save.unlockedSkills.fireball = 1;
  setState(save);
  generateEndgameMap(BIOMES[0],1,[],{mapSeed:42});
  assert.throws(()=>makeItem(null,'unique',90,0,{uniqueId:'solid_river'}));
  const helm = save.equipped.helm = makeItem(null,'unique',90,0,{uniqueId:'solid_river',source:'doorkeeper'});
  assert.equal(helm.stats.moveSpeed,-30);
  assert.deepEqual(helm.rollRanges,{localEsFlat:[250,350],burstStep:[40,50],burstHit:[25,30],burstAuto:[130,150]});
  const p = runtime.player;
  Object.assign(p,{hp:50,maxHp:100,es:0,maxEs:200,mp:999});
  runtime.projectiles = [];
  const fire = (trigger=false) => {
    runtime.skillCds.fireball=0;
    castSkill('fireball',p.x+100,p.y,trigger);
  };
  fire(true);
  assert.equal(p.riverCharges,0);
  fire(); fire(); fire();
  assert.equal(p.riverCharges,3);
  fire();
  assert.equal(p.riverCharges,0);
  assert.equal(runtime.projectiles.length,6);
  assert.equal(p.hp,55);
  assert.equal(p.es,20);
  t.mock.method(Math,'random',()=>0.5);
  helm.stats.castSpeed = 300;
  runtime.enemies = [{x:p.x,y:p.y+80},{x:p.x,y:p.y-20}];
  rebuildSpatial();
  fire(); fire(); fire();
  assert.equal(p.riverCharges,0);
  assert.equal(runtime.projectiles.length,10);
  assert.ok(runtime.projectiles.at(-1).vy<0);
  assert.ok(Math.abs(runtime.projectiles.at(-1).dmg/runtime.projectiles.at(-2).dmg-2.2)<0.02);
});

test('only ordinary Overrealm rolls use the reduced currency share', async t => {
  const { rollDrop } = await load('engine/dropRoll');
  const save = enterFloor();
  t.mock.method(Math,'random',()=>0.75);
  const kind = opts => rollDrop({opts,level:50,classId:save.classId,dropMult:1,pb:{},rarityBonus:1}).kind;
  assert.equal(kind({source:'overrealm'}),'item');
  assert.equal(kind({source:'overrealm',keeper:true}),'currency');
  assert.equal(kind({source:'afterlight'}),'item');
  assert.equal(kind({}),'currency');
  exitOverrealm();
});

test('the full Atlas penalty scales ordinary caches once, including fractional rolls', t => {
  enterFloor();
  const run = runtime.overrealm;
  Object.assign(run,{ordinaryQuantity:0.36,shadowKills:[],earlyFinishKills:1,disturbance:null});
  const random = t.mock.method(Math,'random',()=>0.25);
  onOverrealmKill({overrealmRole:'pack'});
  assert.equal(runtime.groundLoot.length,2);
  random.mock.restore();
  exitOverrealm();
});

test('rare Prophecy bottles scale by quality and boost only Overrealm card rolls', async t => {
  const { killEnemy } = await load('engine/combat');
  const { rollCard } = await load('data/divination');
  const hero = enterFloor();
  hero.level = 100;
  const run = runtime.overrealm;
  Object.assign(run, { shadowKills:[2, 4], disturbance:null });
  const random = t.mock.method(Math, 'random', () => 0.05);
  function cardDrops(overrealmRole) {
    runtime.groundLoot = [];
    killEnemy({ x:500, y:500, rarity:'rare', mods:[], maxHp:100, overrealmRole });
    return runtime.groundLoot.filter(d => d.kind === 'card').length;
  }
  assert.equal(cardDrops('pack'), 0);
  random.mock.mockImplementationOnce(() => 0.99);
  onOverrealmKill({overrealmRole:'pack'});
  assert.equal(run.cardDropBonus, 100);
  assert.match(cards.at(-1), /Blue Bottled Shadow.*Prophecy.*100% Divination Card drop rate/);
  assert.ok(cardDrops('pack') > 0);
  assert.equal(cardDrops(undefined), 0);
  random.mock.mockImplementation(() => 0.999);
  onOverrealmKill({overrealmRole:'pack'});
  assert.equal(run.cardDropBonus, 600);
  assert.ok(rollCard(() => 0.209, run.cardDropBonus));
  assert.equal(rollCard(() => 0.21, run.cardDropBonus), undefined);
  random.mock.restore();
  exitOverrealm();
  assert.ok(!runtime.overrealm);
});
