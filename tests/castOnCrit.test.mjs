import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'vite';

const server = await createServer({
  configFile:false, server:{middlewareMode:true,hmr:false,ws:false}, optimizeDeps:{noDiscovery:true}
});
after(() => server.close());
const load = name => server.ssrLoadModule('/src/' + name + '.ts');
const canvas = { getContext:()=>({}), style:{}, addEventListener(){} };
globalThis.document = {getElementById:()=>canvas,createElement:()=>canvas,addEventListener(){}};
globalThis.window = {addEventListener(){}};
const { attackInterval, cocTiming, cocLinks, nextCocSpell } = await load('engine/castOnCrit');
const { SimulationClock, TICK_RATE } = await load('engine/clock');
const { createNewSave: freshSave, migrateSave } = await load('state/save');
// These tests link their spells to Cyclone.
const createNewSave = id => JSON.parse(JSON.stringify(freshSave(id)).replaceAll('ground_slam','whirlwind'));
const { setState, runtime } = await load('state/store');
const { buyGem, changeSupport } = await load('state/gems');
const { applyDamage } = await load('engine/combat');
const rotation = () => ({ cocCds:{}, cocNext:{} });

test('attack links reject spells as sources and non-triggerable outputs', () => {
  assert.deepEqual(cocLinks('fireball', ['arc']), []);
  assert.deepEqual(cocLinks('cleave', ['cleave','arc','unknown','flame_dash','righteous_fire']), ['arc']);
});

test('cycle in link order, skip cooling copies and share spell deadlines across attacks', () => {
  const player = rotation();
  const links = ['arc','arc','fireball','ice_nova'];
  const hit = tick => nextCocSpell(player, 'cleave', links, tick, 1);
  assert.deepEqual([hit(0),hit(1),hit(2)], ['arc','fireball','ice_nova']);
  assert.equal(hit(4), undefined);
  assert.equal(nextCocSpell(player,'whirlwind',['arc'],4,1), undefined);
  assert.deepEqual([hit(5),hit(6),hit(7)], ['arc','fireball','ice_nova']);
  assert.equal(hit(14), 'arc');
  assert.equal(hit(18), 'fireball');
});

test('30 Hz CDR thresholds waste recovery between whole ticks', () => {
  assert.equal(TICK_RATE, 30);
  for (const [mult,ticks,rate] of [[1,5,6],[1.125,4,7.5],[1.5,3,10],[2.25,2,15],[4.5,1,30]]) {
    assert.deepEqual(cocTiming(mult), { ticks, ms:ticks*1000/30, maxAPS:rate });
    if (mult > 1) assert.equal(cocTiming(mult - 0.00001).ticks, ticks + 1);
  }
});

test('continuous crits skip above the cap and recover at exact multiples', () => {
  function count(aps) {
    const clock = new SimulationClock(), player = rotation(), deadlines = {};
    let ready = 1, procs = 0;
    for (let i=0; i<300; i++) clock.advance(1000/TICK_RATE, () => {
      if (clock.tick < ready) return;
      if (nextCocSpell(player,'cleave',['arc'],clock.tick,1)) procs++;
      ready = clock.tick + Math.round(attackInterval(deadlines,'cleave',clock.tick,1/aps)*TICK_RATE);
    }, () => false);
    return procs;
  }
  assert.equal(count(5.99), 60);
  assert.equal(count(6), 60);
  assert.ok(count(6.1) < 60);
  assert.equal(count(12), 60);
});

test('no retired currency in core, league rewards, tracker or migrated saves', async () => {
  const { CURRENCIES } = await load('data/currencies');
  assert.ok(!Object.hasOwn(CURRENCIES,'coc_gem'));
  const leagues = readdirSync('src/engine/leagues').filter(f => f.endsWith('.ts'));
  for (const file of ['loot.ts','dropRoll.ts',...leagues.map(f=>'leagues/'+f)]) {
    assert.doesNotMatch(readFileSync('src/engine/'+file,'utf8'), /coc_gem|cocDropBoost/, file);
  }
  const hero = createNewSave('berserker');
  hero.currencies.coc_gem = 2;
  hero.tracker.currencyDrops.coc_gem = 7;
  hero.cocTriggers.whirlwind = 'arc';
  migrateSave(hero);
  migrateSave(hero);
  assert.ok(!('coc_gem' in hero.currencies));
  assert.ok(!('coc_gem' in hero.tracker.currencyDrops));
  assert.deepEqual(hero.cocTriggers.whirlwind, ['arc']);
  assert.deepEqual(hero.gemInventory.map(g=>g.gemId), ['coc','coc']);
});

test('legacy implicit Ice Nova migrates once and clearing the link persists', () => {
  const hero = createNewSave('berserker');
  hero.currencies.coc_gem = 0;
  hero.equippedGems.whirlwind.supports = [{id:'old', kind:'support', gemId:'coc', level:1}];
  migrateSave(hero);
  assert.deepEqual(hero.cocTriggers.whirlwind, ['ice_nova']);
  hero.cocTriggers.whirlwind = [];
  migrateSave(hero);
  assert.equal(hero.cocTriggers.whirlwind, undefined);
});

test('shop purchase and socket enable only direct attack crits to launch linked spells', async t => {
  const hero = createNewSave('berserker');
  hero.equipped.offhand = (await load('state/items')).makeItem('offhand','normal',1,0,{offhandType:'focus'});
  setState(hero);
  assert.equal(buyGem('support','coc'), '');
  assert.ok(!('uncut_gem' in hero.currencies));
  assert.equal(changeSupport('whirlwind',0,hero.gemInventory[0].id), '');
  hero.cocTriggers.whirlwind = ['fireball','frostbolt'];
  const hit = (id, links, triggered=false) =>
    applyDamage({isDummy:true,x:100,y:100},100,'phys',links,id,false,triggered);
  let roll = 0.999;
  t.mock.method(Math,'random',()=>roll);
  const links = hero.skillSupports.whirlwind;
  hit('whirlwind',links);
  roll = 0;
  hit('whirlwind',[]);
  hit('whirlwind',links,true);
  hit('arc',links);
  assert.equal(runtime.projectiles.length,0);
  hit('whirlwind',links);
  hit('whirlwind',links);
  hit('whirlwind',links);
  assert.deepEqual([...new Set(runtime.projectiles.map(p=>p.skillId))], ['fireball','frostbolt']);
  assert.ok(runtime.projectiles.every(p=>p.isTriggered));
  assert.equal(runtime.dummyDps.cocCount, 2);
});

test('trigger links tax the source and preserve valid channel rotations on load',async()=>{
  const {computeSkillCastParams}=await load('state/stats');
  const hero=createNewSave('duelist');
  setState(hero);
  hero.cocTriggers.winter_orb=['arc','fireball','unknown'];
  const saved=migrateSave(hero);
  assert.deepEqual(saved.cocTriggers.winter_orb,['arc','fireball']);
  assert.equal(computeSkillCastParams('whirlwind',{},['coc']).manaCostMult,1.4);
  assert.equal(computeSkillCastParams('winter_orb',{},['cwc']).manaCostMult,1.35);
});
