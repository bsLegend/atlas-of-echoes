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
const { recordAtlasMapCompletion } = await load('engine/leagues/shared');
const { openForgeChest, summonChest, forgeClears, forgeDifficulty, forgeRewards, enterForge, startForgeWave, updateForge, settleForge, bossChance } = await load('engine/leagues/forge');

function setup() {
  const save = createNewSave('berserker');
  setState(save);
  enterHideout();
  save.currencies.alchemy = 10;
  save.maxTierUnlocked = 16;
  save.atlasQuestProgress.aq_eth16 = 10;
  return save;
}

function clearWave() {
  let bosses = 0;
  do {
    updateForge(1);
    bosses += runtime.enemies.filter(e => e.isLeagueBoss).length;
    runtime.enemies.forEach(killEnemy);
    runtime.enemies = [];
  } while (runtime.forge.queued);
  assert.equal(runtime.groundLoot.length, 0);
  updateForge(.01);
  runtime.enemies = [];
  return bosses;
}

test('entry requires tier and funds, and a pending wave cannot be skipped or banked', () => {
  const save = setup();
  save.atlasQuestProgress = {};
  recordAtlasMapCompletion({tier:15});
  for (let i=0; i<9; i++) recordAtlasMapCompletion({tier:16});
  assert.equal(forgeClears(), 9);
  assert.equal(enterForge(1), false);
  recordAtlasMapCompletion({tier:16});
  assert.equal(forgeClears(), 10);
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
  assert.ok(amount >= 13);
  assert.equal(summonChest(), true);
  assert.equal(startForgeWave(0), false);
  assert.equal(summonChest(), false);
  settleForge();
  assert.equal(runtime.mode, 'map');
  runtime.player.x += 200;
  assert.equal(openForgeChest(), false);
  assert.equal(save.currencies[orb], before);
  runtime.player.x -= 200;
  assert.equal(openForgeChest(), true);
  assert.equal(openForgeChest(), false);
  assert.equal(runtime.mode, 'map');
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
  const before = save.currencies.divine;
  const gold = save.currencies.gold;
  startForgeWave(2);
  clearWave();
  assert.equal(run.active.length, 1);
  assert.equal(save.currencies.divine, before);
  startForgeWave(2);
  damagePlayer(1e9, true, { bypassMitigation: true });
  assert.equal(runtime.mode, 'hideout');
  assert.equal(runtime.forge, null);
  assert.equal(save.currencies.gold, gold + 240);
  assert.equal(save.currencies.divine, before + (ward ? run.chest.divine : 0));
});

test('100 waves, expiring trials, one Siege Smith and the final War Chest', () => {
  const save = setup();
  enterForge(3);
  const run = runtime.forge;
  run.gates = 6;
  assert.equal(bossChance(run, 100), 100);
  for (let wave = 2; wave <= 100; wave++) {
    const prev = forgeDifficulty(run, wave - 1);
    const next = forgeDifficulty(run, wave);
    assert.ok(next.life > prev.life && next.damage > prev.damage);
    assert.ok(forgeRewards(run, wave).chaos > forgeRewards(run, wave - 1).chaos);
  }
  const before = save.currencies.divine;
  let bosses = 0;
  for (let wave = 1; wave <= 100; wave++) {
    runtime.modalOpen = null;
    assert.equal(startForgeWave(wave === 1 ? 1 : 0), true);
    updateForge(.01);
    bosses += clearWave();
    assert.equal(run.active.length, wave < 3 ? 1 : 0);
    assert.equal(save.forgeBest, wave);
  }
  assert.equal(bosses, 1);
  assert.equal(startForgeWave(0), false);
  assert.equal(save.maxTierUnlocked, 16);
  assert.equal(runtime.modalOpen, null);
  assert.ok(runtime.props.includes(run.coffer));
  assert.equal(run.chest.mirror, 1);
  assert.equal(run.chest.hinekora, 3);
  assert.equal(run.chest.divine, 86);
  assert.equal(save.currencies.divine, before);
  assert.equal(openForgeChest(), true);
  assert.equal(save.currencies.divine, before + 86);
  assert.equal(runtime.mode, 'map');
  settleForge();
  assert.equal(runtime.mode, 'hideout');
});
