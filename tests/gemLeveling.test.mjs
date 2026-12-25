import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { endgame } from './endgameHero.mjs';

const server = await createServer({
  configFile:false, server:{middlewareMode:true,hmr:false,ws:false}, optimizeDeps:{noDiscovery:true}
});
after(() => server.close());
const load = name => server.ssrLoadModule('/src/' + name + '.ts');
const canvas = { getContext:()=>({}), style:{}, addEventListener(){} };
globalThis.document = {getElementById:()=>canvas,createElement:()=>canvas,addEventListener(){}};
globalThis.window = {addEventListener(){}};
const { createNewSave: freshSave, migrateSave, getXpForNextLevel } = await load('state/save');
const createNewSave = id => endgame(freshSave(id));
const { SUPPORT_GEMS } = await load('data/supports');
const { gemXpRequired } = await load('data/experience');
const { buyGem, changeActive, changeSupport, createGem, grantGemXp, effectiveSkillLevel } = await load('state/gems');
const { runtime, setState } = await load('state/store');
const { gainXp, killEnemy } = await load('engine/combat');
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

test('level 100 kills keep the level 99 gem reward without advancing the character', () => {
  Object.assign(runtime, {
    mapTier:16, mode:'map', monsterLevel:83, mapStats:{iiq:0,iir:0,turbo:0},
    mapW:50, mapH:50, grid:new Uint8Array(2500).fill(1), enemies:[], groundLoot:[], effects:[]
  });
  const kill = () => killEnemy({x:500, y:500, rarity:'rare', mods:[], maxHp:100});
  const reference = createNewSave('ranger');
  reference.level = 99;
  reference.nextXp = getXpForNextLevel(99);
  setState(reference);
  kill();
  assert.ok(reference.xp > gemXpRequired(1));

  const hero = createNewSave('ranger');
  hero.level = 100;
  hero.nextXp = 0;
  setState(hero);
  const points = hero.unspentPts;
  const progress = save => equipped(save).map(gem => [gem.level, gem.xp]);
  kill();
  assert.deepEqual(progress(hero), progress(reference));
  assert.deepEqual([hero.level, hero.xp, hero.nextXp, hero.unspentPts], [100, 0, 0, points]);
});

test('Empower grants only its linked skill +1 to +3 and retains per-copy XP through reloads', async () => {
  const { computeSkillMetrics, gemProgress } = await load('ui/tooltip');
  let hero = createNewSave('ranger');
  setState(hero);
  const id = hero.hotbar[0];
  assert.match(buyGem('support', 'empower'), /loot/);
  const gem = createGem('support', 'empower');
  assert.equal(SUPPORT_GEMS.empower.maxLevel,3);
  assert.ok(SUPPORT_GEMS.empower.tags.includes('Exceptional'));
  const loose = createGem('support', 'empower');
  hero.gemInventory.push(gem, loose);
  assert.equal(changeSupport(id, 0, gem.id), '');
  const cost = total * 2;
  assert.equal(effectiveSkillLevel(id, {}), 2);
  grantGemXp(hero, cost - 1);
  assert.deepEqual([gem.level, gem.xp], [1, cost - 1]);
  assert.deepEqual([loose.level, loose.xp], [1, 0]);
  assert.equal(hero.unlockedSkills[id], 20);
  assert.equal(computeSkillMetrics(id).skLvl, 21);
  assert.equal(computeSkillMetrics(id, []).skLvl, 20);
  assert.deepEqual(grantGemXp(hero, 2), [gem]);
  hero = migrateSave(JSON.parse(JSON.stringify(hero)));
  setState(hero);
  const saved = hero.equippedGems[id].supports[0];
  assert.deepEqual([saved.level, saved.xp], [2, 1]);
  assert.ok(gemProgress(saved).includes(cost.toLocaleString()));
  assert.equal(effectiveSkillLevel(id, { skillLvl:1 }), 23);
  grantGemXp(hero, cost - 2);
  assert.equal(saved.level, 2);
  grantGemXp(hero, 1);
  grantGemXp(hero, cost);
  assert.deepEqual([saved.level, saved.xp], [3, 0]);
  assert.match(gemProgress(saved), /3 . 3 .*MAX LEVEL/);
  assert.equal(computeSkillMetrics(id).skLvl, 23);
  assert.equal(changeSupport(id, 0, null), '');
  assert.equal(computeSkillMetrics(id).skLvl, 20);
  assert.equal(computeSkillMetrics(id, ['empower'], 0, saved).skLvl, 23);
});

test('Empower is excluded from core and Echo Strongbox drops and comes only from Ritual', async t => {
  const { rollDrop, rollCurrency } = await load('engine/dropRoll');
  const { MIRROR_DROP_WEIGHT } = await load('data/currencies');
  const { RITUAL_EXCEPTIONAL_SUPPORTS } = await load('data/supports');
  const { rollRitualOfferings } = await load('engine/leagues/ritual');
  const { dropCurseSupport, dropStrongboxLoot, passesLootFilter } = await load('engine/loot');
  let roll;
  const random = t.mock.method(Math, 'random', () => roll);
  for (const boost of [0, 1]) {
    const input = {level:80, rarityBonus:1+boost, pb:{currencyMult:boost, highCurBoost:boost},
      alMods:{highCurMult:1+boost}, dropMult:1, opts:{}};
    const width = MIRROR_DROP_WEIGHT * (1+boost)**3 * (1+boost*0.25) / 240;
    for (const fraction of [0.001, 0.999]) {
      roll = width * fraction;
      assert.equal(rollDrop(input).curId, 'mirror');
      roll = width * (1 + fraction);
      const afterMirror = rollDrop(input);
      assert.equal(afterMirror.kind, 'currency');
      assert.equal(afterMirror.curId, 'hinekora');
      assert.equal(rollCurrency(80, input.rarityBonus, input.pb, input.alMods).curId, 'hinekora');
    }
  }
  assert.ok(RITUAL_EXCEPTIONAL_SUPPORTS.some(g => g.id === 'empower'));
  assert.ok(passesLootFilter({kind:'gem', gem:{gemId:'empower'}}, 'uber_strict'));

  const hero = createNewSave('ranger');
  setState(hero);
  Object.assign(runtime, {
    mapTier:16, monsterLevel:80, groundLoot:[], floaters:[],
    ritual:{tribute:10000, offerings:[], blessedPets:[]}
  });

  // Ritual Favor offerings can roll Empower (last entry in pool).
  const offerSeq = [0.01, 0.999];
  random.mock.mockImplementation(() => offerSeq.shift() ?? 0.9);
  rollRitualOfferings();
  assert.equal(runtime.ritual.offerings[0].kind, 'gem');
  assert.equal(runtime.ritual.offerings[0].gemId, 'empower');

  // Ritual Blood Champion can drop Empower.
  const prevGet = globalThis.document.getElementById;
  const mockEl = { getContext:()=>({}), style:{}, textContent:'', innerHTML:'', addEventListener(){},
    classList:{add(){},remove(){},toggle(){},contains:()=>false} };
  globalThis.document.getElementById = () => mockEl;
  try {
    const bossSeq = [0.01, 0.999];
    random.mock.mockImplementation(() => bossSeq.shift() ?? 0.999);
    dropCurseSupport({ritualWaveId:1, isLeagueBoss:true, x:100, y:100}, 1);
    assert.equal(runtime.groundLoot.pop()?.gem?.gemId, 'empower');

    // Echo Strongbox never drops Empower even at the very top of highRewards.
    runtime.groundLoot = [];
    const boxSeq = [0, 0.6, 0.9999, 0.6, 0.9999];
    random.mock.mockImplementation(() => boxSeq.shift() ?? 0.6);
    dropStrongboxLoot({id:'echo', boxType:'box_echo', rarity:'normal', x:100, y:100, mods:[]});
    assert.ok(!runtime.groundLoot.some(d => d.kind === 'gem' && d.gem?.gemId === 'empower'));
    assert.ok(runtime.groundLoot.some(d => d.kind === 'currency' && d.curId === 'mirror'));
  } finally {
    globalThis.document.getElementById = prevGet;
  }
});

test('Pactspirits can change loot stats but never combat stats at any rank', async () => {
  const { getPetBonuses } = await load('engine/pactspirits');
  const { PACTSPIRITS } = await load('data/pactspirits');
  const hero = createNewSave('ranger');
  setState(hero);
  hero.equippedStandardPets = [];
  hero.equippedLeaguePets = [];
  function snapshot() {
    const { iiq, iir, tree, ...stats } = getPlayerStats();
    // The passive tree creates new lookup functions on each evaluation.
    stats.tree = Object.fromEntries(Object.entries(tree).filter(([, value]) => typeof value !== 'function'));
    return { iiq, iir, stats };
  }
  const { iiq, iir, stats:base } = snapshot();
  for (const pet of Object.values(PACTSPIRITS)) {
    const slots = pet.category === 'league' ? hero.equippedLeaguePets : hero.equippedStandardPets;
    slots.push(pet.id);
    for (let rank = 0; rank <= 6; rank++) {
      hero.petsOwned[pet.id] = { constellation:rank };
      const { iiq:quantity, iir:rarity, stats } = snapshot();
      assert.deepEqual(stats, base, pet.id + ' C' + rank);
      if (pet.id !== 'kuroha_gem') continue;
      const bonuses = getPetBonuses();
      assert.equal(quantity - iiq, 12 + rank * 3);
      assert.equal(rarity - iir, rank >= 4 ? 30 : 0);
      assert.equal(Math.round(bonuses.rollBonus * 100), 12 + rank * 3);
      assert.equal(Math.round(bonuses.coreDropBoost * 100), 60 + rank * 15);
      assert.equal(bonuses.xpBonus, rank >= 2 ? 0.20 : 0);
      assert.equal(bonuses.bossExtraRoll, rank === 6 ? 1 : 0);
    }
    slots.pop();
  }
});
