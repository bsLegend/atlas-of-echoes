import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

// Delay each message explicitly to exercise changes between posting and delivery.
const workers = {};
globalThis.Worker = class {
  messages = [];
  constructor(url, {name}) { workers[name] = this; }
  postMessage(message) { this.messages.push(structuredClone(message)); }
  terminate() {}
  reply(calculate) {
    const { id, input } = this.messages.shift();
    this.onmessage({ data:structuredClone({ id, output:calculate(input) }) });
  }
};
const canvas = { getContext:()=>({}), style:{}, addEventListener(){} };
globalThis.document = {getElementById:()=>canvas,createElement:()=>canvas,addEventListener(){}};
globalThis.window = {addEventListener(){}};
const server = await createServer({
  configFile:false, server:{middlewareMode:true,hmr:false,ws:false}, optimizeDeps:{noDiscovery:true}
});
after(()=>server.close());
const load = name => server.ssrLoadModule('/src/'+name+'.ts');
const { createNewSave } = await load('state/save');
const { setState,runtime } = await load('state/store');
const { getPlayerStats,computeSkillDamageBreakdown,AILMENT_BASE } = await load('state/stats');
const { prepareDamage,resolveAilments,castDamage } = await load('engine/damagePipeline');
const { calculateDamage } = await load('engine/damageJobs');
const { spread,tickEnemyAilments } = await load('engine/ailments');
const { dropLootAt } = await load('engine/loot');
const { rollDrop } = await load('engine/dropRoll');
const dt = 1/30;

test('prepared casts restore converted bases, respect scaling and reject stale buffs',()=>{
  const hero = createNewSave('elementalist');
  setState(hero);
  runtime.mode = 'map';
  const id = hero.hotbar[0], st = getPlayerStats();
  prepareDamage(st,dt);
  const cast = workers.Damage.messages[0].input.skills.casts.find(c=>c.id===id);
  workers.Damage.reply(calculateDamage);
  const args = [id, st, cast.supports, cast.level];
  const direct = computeSkillDamageBreakdown(...args);
  const ready = castDamage(...args);
  assert.deepEqual(ready, direct);
  assert.deepEqual(ready.dmgMap[AILMENT_BASE],direct.base);
  ready.dmgMap[AILMENT_BASE].fire = -123;
  assert.deepEqual(castDamage(...args),direct);
  const scaled = castDamage(...args,2,0.5);
  assert.deepEqual(scaled,computeSkillDamageBreakdown(...args,{dmgScale:2,baseScale:0.5}));
  st.dmgPct += 100;
  assert.deepEqual(castDamage(...args), computeSkillDamageBreakdown(...args));
  assert.notEqual(castDamage(...args).totalDmg, direct.totalDmg);
});

test('stacked damage ticks once, including expirations and changes while in flight',()=>{
  const st = getPlayerStats();
  const poison = {type:'poison',magnitude:100,remaining:2,maxDuration:2};
  for (const change of ['none','spread','late']) {
    const e = { x:1, y:2 };
    spread(e,[...Array(8).fill(poison),{...poison,remaining:dt/2}]);
    runtime.enemies = [e];
    prepareDamage(st,dt);
    if (change==='spread') spread(e,[poison]);
    if (change!=='late') workers.Damage.reply(calculateDamage);
    const ref = structuredClone(e);
    const original = e.ailments;
    assert.equal(resolveAilments(e,dt,false,st),tickEnemyAilments(ref,dt,false,st));
    assert.deepEqual(e.ailments,ref.ailments);
    assert.equal(original!==e.ailments,change==='none');
    if (change==='late') {
      prepareDamage(st,dt);
      workers.Damage.reply(calculateDamage);
      assert.equal(resolveAilments(e,dt,false,st),tickEnemyAilments(ref,dt,false,st));
    }
  }
  runtime.enemies = [];
});

test('loot batches keep their map, use distinct IDs and ignore swapped characters',async()=>{
  const original = runtime.groundLoot = [];
  dropLootAt(10,20,1,{dropMult:2});
  dropLootAt(30,40);
  await Promise.resolve();
  assert.equal(workers.Loot.messages.length,1);
  runtime.groundLoot = [];
  const item = {uid:'worker',rarity:'magic',name:'test',slot:'boots',stats:{}};
  workers.Loot.reply(inputs=>inputs.map(()=>({kind:'item',item:{...item}})));
  assert.equal(runtime.groundLoot.length,0);
  assert.deepEqual(original.map(d=>d.x),[10,10,30]);
  assert.equal(new Set(original.map(d=>d.item.uid)).size,3);
  dropLootAt(1,2);
  await Promise.resolve();
  setState(createNewSave('berserker'));
  workers.Loot.reply(inputs=>inputs.map(rollDrop));
  assert.equal(runtime.groundLoot.length,0);
});

test('worker failure resolves pending loot exactly once and keeps future drops working',async t=>{
  t.mock.method(Math,'random',()=>0.5);
  const original = runtime.groundLoot = [];
  dropLootAt(1,2);
  await Promise.resolve();
  runtime.groundLoot = [];
  workers.Loot.onerror();
  workers.Loot.reply(inputs=>inputs.map(rollDrop));
  assert.equal(original.length,1);
  dropLootAt(3,4);
  assert.equal(runtime.groundLoot.length,1);
});

test('drop calculations preserve currency multipliers, item level and class inputs',t=>{
  const input = {level:70, classId:'berserker', rarityBonus:1, dropMult:3, opts:{}, pb:{}};
  const random = t.mock.method(Math,'random',()=>0.5);
  const currency = rollDrop(input);
  assert.equal(currency.kind,'currency');
  assert.equal(currency.amt,3);
  random.mock.mockImplementationOnce(()=>0.99);
  const gear = rollDrop(input);
  assert.equal(gear.kind,'item');
  assert.equal(gear.item.ilvl,70);
  assert.equal(gear.item.rarity,'magic');
});
