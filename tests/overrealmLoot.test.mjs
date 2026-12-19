import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile:false, server:{ middlewareMode:true, hmr:false, ws:false }, optimizeDeps:{ noDiscovery:true }
});
const el = {getContext:()=>({}),style:{},classList:{toggle(){},remove(){},add(){},contains:()=>true},addEventListener(){}};
globalThis.document = {body:el,querySelector:()=>null,querySelectorAll:()=>[],getElementById:id=>id==='buffBar' ? null : el,createElement:()=>el,addEventListener(){}};
globalThis.window = {addEventListener(){}};
after(() => { clearTimeout(el._t); return server.close(); });
const load = path => server.ssrLoadModule('/src/'+path+'.ts');
const { createNewSave } = await load('state/save');
const { runtime, setState } = await load('state/store');

const { generateEndgameMap } = await load('engine/mapGen');
const { BIOMES } = await load('data/biomes');
const { interactOverrealm, exitOverrealm } = await load('engine/leagues/overrealm');
const { pullCurrency, stackNewCurrency } = await load('engine/loot');
const { audio } = await load('render/audio');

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
    const item = { kind:'item', item:{ id:floor, ...gear[floor - 1] } };
    items.push(item);
    runtime.groundLoot.push(item, { kind:'currency', curId:'gold', amt:floor, age:20, pullTime:0.4 });
    Object.assign(runtime.overrealm, { phase:'cleared', advanceChance:floor < 4 ? 100 : 0 });
    runtime.leagues.overrealm = [{ kind:'deeper', x, y }];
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
  stackNewCurrency(runtime.groundLoot);
  assert.equal(runtime.groundLoot[0], original);
  assert.deepEqual(runtime.groundLoot.filter(d => d.kind === 'item'), [original, ...items]);
  const gold = runtime.groundLoot.filter(d => d.curId === 'gold');
  assert.equal(gold.length, 1);
  assert.equal(gold[0].amt, 15);
  for (const drop of runtime.groundLoot.slice(1)) {
    assert.deepEqual([drop.x, drop.y, drop.t, drop.age, drop.pullTime], [x, y, 0, 0, 0]);
  }
  assert.equal(pullCurrency(gold[0], runtime.player, 0.02, true), false);
});

test('magnet retains captured currency through a dash and continuous movement', () => {
  for (const dt of [0.05, 1/60, 1/144]) {
    const drop = { x:0, y:0, age:1 };
    const player = { x:400, y:0 };
    assert.equal(pullCurrency(drop, player, dt, true), false);
    player.x = 320;
    assert.equal(pullCurrency(drop, player, dt, true), false);
    player.x += 800;
    let collected = false;
    for (let i=0; i < Math.ceil(0.5/dt) && !collected; i++) {
      player.x += 1800 * dt;
      collected = pullCurrency(drop, player, dt, true);
    }
    assert.ok(collected);
  }
  const drop = { x:0, y:0, age:1, pullTime:0.49 };
  assert.equal(pullCurrency(drop, {x:100,y:0}, 0.02, false), false);
  assert.equal(drop.pullTime, 0);
});
