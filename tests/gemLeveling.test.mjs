import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile:false, server:{middlewareMode:true,hmr:false,ws:false}, optimizeDeps:{noDiscovery:true}
});
after(() => server.close());
const load = name => server.ssrLoadModule('/src/' + name + '.ts');
const canvas = { getContext:()=>({}), style:{}, addEventListener(){} };
globalThis.document = {getElementById:()=>canvas,createElement:()=>canvas,addEventListener(){}};
globalThis.window = {addEventListener(){}};
const { createNewSave, migrateSave, getXpForNextLevel } = await load('state/save');
const { gemXpRequired } = await load('data/experience');
const { buyGem, changeActive, grantGemXp } = await load('state/gems');
const { setState } = await load('state/store');
const { gainXp } = await load('engine/combat');
const { getPlayerStats } = await load('state/stats');
const { on } = await load('events');

const total = Array.from({length:89}, (_,i) => getXpForNextLevel(i+1)).reduce((a,b) => a+b);
const equipped = hero => Object.values({...hero.equippedGems, ...hero.equippedAuraGems}).map(g => g.active);

test('the 19 increasing steps cost exactly character levels 1 to 90', () => {
  const steps = Array.from({length:19}, (_,i) => gemXpRequired(i+1));
  assert.equal(steps.reduce((a,b) => a+b), total);
  assert.ok(steps.every((step,i) => step > (steps[i-1] || 0)));
  assert.equal(steps.at(-1), total - Math.round(total * (99970095 / 342051651)));
  assert.equal(gemXpRequired(20), 0);
});

test('each equipped skill and even a disabled aura receive full XP, loose copies keep their own progress', () => {
  const hero = createNewSave('ranger');
  setState(hero);
  hero.activeAuras = [];
  hero.currencies.uncut_gem = 2;
  assert.equal(buyGem('active', hero.hotbar[0]), '');
  assert.equal(buyGem('aura', hero.auraSlots[0]), '');
  gainXp(100);
  assert.equal(hero.xp, 100);
  for (const gem of equipped(hero)) assert.equal(gem.xp, 100);
  for (const gem of hero.gemInventory) assert.deepEqual([gem.level,gem.xp], [1,0]);
  assert.equal(changeActive(0, hero.gemInventory[0].id), '');
  gainXp(12);
  const loaded = migrateSave(JSON.parse(JSON.stringify(hero)));
  assert.equal(loaded.equippedGems[hero.hotbar[0]].active.xp, 12);
  assert.equal(loaded.gemInventory.at(-1).xp, 100);
});

test('one award updates combat levels, carries XP and reports each final level once', () => {
  const hero = createNewSave('berserker');
  setState(hero);
  const armor = getPlayerStats().armor;
  const events = [];
  const off = on('gem-xp', gems => events.push(gems));
  gainXp(gemXpRequired(1) + gemXpRequired(2) + 10);
  off();
  assert.deepEqual(events, [equipped(hero)]);
  for (const gem of equipped(hero)) assert.deepEqual([gem.level, gem.xp], [3,10]);
  assert.equal(hero.unlockedSkills[hero.hotbar[0]], 3);
  assert.equal(hero.unlockedAuras.determination, 3);
  assert.ok(getPlayerStats().armor > armor);
});

test('the final point reaches 20 and excess XP is discarded', () => {
  const hero = createNewSave('ranger');
  grantGemXp(hero, total - 1);
  for (const gem of equipped(hero)) assert.equal(gem.level, 19);
  grantGemXp(hero, 1);
  assert.deepEqual(grantGemXp(hero, total), []);
  for (const gem of equipped(hero)) assert.deepEqual([gem.level,gem.xp], [20,0]);
  const fresh = createNewSave('ranger');
  grantGemXp(fresh, total * 2);
  for (const gem of equipped(fresh)) assert.deepEqual([gem.level,gem.xp], [20,0]);
});

test('migration clamps equipped and loose gems and restores missing XP', () => {
  const hero = createNewSave('ranger');
  setState(hero);
  hero.currencies.uncut_gem = 1;
  buyGem('aura','wrath');
  for (const gem of [...equipped(hero), ...hero.gemInventory]) {
    gem.level = 55;
    delete gem.xp;
  }
  migrateSave(hero);
  for (const gem of [...equipped(hero), ...hero.gemInventory]) assert.deepEqual([gem.level,gem.xp], [20,0]);
  assert.equal(hero.unlockedAuras.grace, 20);
  assert.equal(hero.unlockedSkills.split_arrow, 20);
});
