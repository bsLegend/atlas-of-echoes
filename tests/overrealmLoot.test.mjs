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
    Object.assign(runtime.overrealm, { phase:'cleared', advanceChance:floor < 4 ? 100 : 0 });
    runtime.leagues.overrealm = [{ kind:'deeper', x, y }];
    if (floor === 4) t.mock.method(Math, "random", () => 0.01);
    assert.ok(interactOverrealm());
    assert.equal(runtime.groundLoot.length, 0);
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

function enterFloor() {
  const save = createNewSave('ranger');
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
  assert.equal(run.earlyFinishKills, 7);
  assert.equal(run.shadowKills[0], 3);
  assert.equal(run.shadows.length, 0);
  run.shadowKills = [3,5];
  run.disturbance = null;
  runtime.totalMapMobs += 10;
  t.mock.method(Math, 'random', () => 0.01);
  for (let i = 1; i <= 9; i++) {
    onOverrealmKill(runtime.enemies[i]);
    assert.equal(run.shadows.length, Number(i >= 3) + Number(i >= 5));
    assert.equal(save.leagueStats.overrealmContained, Number(i >= 7));
    if (i === 6) {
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
  for (const mob of runtime.enemies.slice(0,6)) onOverrealmKill(mob);
  updateOverrealm(100);
  assert.equal(run.shadows.length, 1);
  assert.equal(runtime.leagues.overrealm[0].kind, 'exit');
  exitOverrealm();
});

test('only Atlas nodes increase the terminal roll and floor four can miss', t => {
  const save = enterFloor();
  const pets = ['ione_overrealm','nera_overrealm'];
  for (const id of pets) save.petsOwned[id] = { constellation:6 };
  assert.equal(getLeagueBonuses(pets, []).overrealmKeeperChance, 0);
  const all = getLeagueBonuses(pets, Object.keys(ATLAS_NODE_MAP));
  assert.equal(all.overrealmKeeperChance, 4);
  assert.equal(all.overrealmFirstOrange, 1);
  Object.assign(runtime.overrealm, { phase:'cleared', floor:4, advanceChance:0, keeperChance:6 });
  runtime.leagues.overrealm = [{ kind:'deeper' }];
  t.mock.method(Math, 'random', () => 0.06);
  interactOverrealm();
  assert.equal(runtime.overrealm, null);
});

test('keeper cache grants twenty rolls, scaling with Resonance and currency bonuses', t => {
  enterFloor();
  const run = runtime.overrealm;
  Object.assign(run, {phase:'keeper', cache:20, currency:100, currencyEcho:100});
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
    enterFloor();
    Object.assign(runtime.overrealm, { phase:'keeper', dropMult, echo });
    const rng = t.mock.method(Math,'random',()=>roll);
    onOverrealmKill({overrealmRole:'keeper'});
    rng.mock.restore();
    const drops = runtime.groundLoot.filter(d=>d.kind==='inverse');
    assert.equal(drops.length, Number(expected > 0));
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
