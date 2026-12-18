import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile:false, server:{ middlewareMode:true, hmr:false, ws:false }, optimizeDeps:{ noDiscovery:true }
});
const el = {setAttribute(){},getContext:()=>({}),style:{},classList:{toggle(){},remove(){},add(){},contains:()=>true},addEventListener(){}};
const banner = {};
globalThis.document = {body:el,querySelector:()=>null,querySelectorAll:()=>[],getElementById:id=>id==='buffBar' ? null : id==='lootBannerInner' ? banner : el,createElement:()=>el,addEventListener(){}};
globalThis.window = {addEventListener(){}};
after(() => { clearTimeout(el._t); return server.close(); });
const load = path => server.ssrLoadModule('/src/'+path+'.ts');
const { createNewSave } = await load('state/save');
const { runtime, setState } = await load('state/store');
const { enterHideout } = await load('engine/mapGen');
const { damagePlayer, killEnemy } = await load('engine/combat');
const { enterForge, startForgeWave, updateForge, settleForge, bossChance } = await load('engine/leagues/forge');

function setup() {
  const save = createNewSave('berserker');
  setState(save);
  enterHideout();
  save.currencies.alchemy = 10;
  save.maxTierUnlocked = 3;
  return save;
}

function clearWave() {
  while (runtime.forge.queued) updateForge(1);
  const bosses = runtime.enemies.filter(e => e.isLeagueBoss).length;
  runtime.enemies.forEach(killEnemy);
  assert.equal(runtime.groundLoot.length, 0);
  updateForge(.01);
  runtime.enemies = [];
  return bosses;
}

test('entry requires tier and funds, and a pending wave cannot be skipped or banked', () => {
  const save = setup();
  save.maxTierUnlocked = 2;
  assert.equal(enterForge(1), false);
  save.maxTierUnlocked = 3;
  save.currencies.alchemy = 4;
  assert.equal(enterForge(1), false);
  save.currencies.alchemy = 5;
  assert.equal(enterForge(4), false);
  assert.equal(enterForge(1), true);
  assert.equal(enterForge(1), false);
  assert.equal(save.currencies.alchemy, 0);
  const run = runtime.forge;
  assert.equal(startForgeWave(0), true);
  assert.equal(startForgeWave(0), false);
  updateForge(.01);
  assert.equal(runtime.enemies.length, 2);
  settleForge();
  assert.equal(runtime.mode, 'map');
  clearWave();
  assert.equal(run.active.length, 0);
  assert.equal(save.currencies.gold >= 120, true);
  const [orb, amount] = Object.entries(run.chest)[0];
  const before = save.currencies[orb];
  settleForge();
  settleForge();
  assert.equal(save.currencies[orb], before + amount);
  assert.equal(runtime.mode, 'hideout');
});

for (const ward of [false, true]) test('death settles only completed waves, protection = ' + ward, () => {
  const save = setup();
  enterForge(2);
  const run = runtime.forge;
  run.offers[2].boon = ward ? 'ward' : 'bounty';
  const before = save.currencies.exalted;
  const gold = save.currencies.gold;
  startForgeWave(2);
  clearWave();
  assert.equal(run.active.length, 1);
  assert.equal(save.currencies.exalted, before);
  startForgeWave(2);
  damagePlayer(1e9, true, { bypassMitigation: true });
  assert.equal(runtime.mode, 'hideout');
  assert.equal(runtime.forge, null);
  assert.equal(save.currencies.gold, gold + 240);
  assert.equal(save.currencies.exalted, before + (ward ? run.chest.exalted : 0));
});

test('twenty waves, expiring trials, one Siege Smith and one Divine payout', () => {
  const save = setup();
  enterForge(3);
  const run = runtime.forge;
  run.gates = 6;
  assert.equal(bossChance(run, 20), 100);
  const before = save.currencies.divine;
  let bosses = 0;
  for (let wave = 1; wave <= 20; wave++) {
    assert.equal(startForgeWave(wave === 1 ? 1 : 0), true);
    updateForge(.01);
    bosses += clearWave();
    assert.equal(run.active.length, wave < 3 ? 1 : 0);
    assert.equal(save.forgeBest, wave);
  }
  assert.equal(bosses, 1);
  assert.equal(startForgeWave(0), false);
  assert.equal(save.maxTierUnlocked, 3);
  settleForge();
  assert.equal(save.currencies.divine, before + 3);
});
