import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile:false, server:{middlewareMode:true,hmr:false,ws:false}, optimizeDeps:{noDiscovery:true}
});
after(()=>server.close());
const load = name => server.ssrLoadModule('/src/'+name+'.ts');

const canvas = { getContext:()=>({}), style:{}, addEventListener(){} };
globalThis.document = {getElementById:()=>canvas,createElement:()=>canvas,addEventListener(){}};
globalThis.window = {addEventListener(){}};
const { createNewSave, migrateSave } = await load('state/save');
const { setState } = await load('state/store');
const { getPlayerStats } = await load('state/stats');
const { resolveAuras, auraCost } = await load('state/auras');
const { applyOrbMutation, canApplyOrbToItem, getHinekoraPreview, applyForeseenSnapshot } = await load('ui/modals/crafting');
const { audio } = await load('render/audio');
const { DEFAULT_SKILL_KEYS } = await load('data/skills');
const { treeDraft } = await load('ui/modals/treeModal');
const { chooseAscendancy, optionsFor, changeAscendancyNode } = await load('engine/ascendancy');

test('legacy saves keep unlocked auras and migrate up to five distinct active slots', () => {
  const save = createNewSave('ranger');
  delete save.auraSlots;
  delete save.skillKeys;
  save.activeAuras = ['grace', 'grace', 'invalid', 'purity', 'vitality', 'precision', 'anger', 'wrath'];
  for (const id of save.activeAuras) save.unlockedAuras[id] = 1;
  save.auraSupports = { grace: ['amplification','amplification','coc','conversion','restrain'] };
  save.skillSupports.split_arrow = ['amplification'];
  migrateSave(save);
  assert.deepEqual(save.activeAuras, ['grace','purity','vitality','precision','anger']);
  assert.deepEqual(save.auraSlots, save.activeAuras);
  assert.equal(save.unlockedAuras.wrath, 1);
  assert.deepEqual(save.auraSupports.grace, ['amplification','conversion','restrain']);
  assert.ok(!save.skillSupports.split_arrow.includes('amplification'));
  assert.deepEqual(save.skillKeys, DEFAULT_SKILL_KEYS);
  assert.equal(resolveAuras(save, 200, 'wrath', 20, 0).activeAuras.size, 5);
  assert.equal(resolveAuras(save, 200, 'grace', 20, 0).effectiveAuraLevels.grace, 20);
});

test('aura supports only affect their linked aura and respect life and mana limits', () => {
  const save = createNewSave('berserker');
  setState(save);
  const base = getPlayerStats();
  save.auraSupports.determination = ['amplification','conversion'];
  const linked = getPlayerStats();
  assert.ok(linked.armor > base.armor);
  assert.equal(linked.reservedMpPct, 15);
  assert.equal(linked.reservedLifePct, 15);
  assert.equal(linked.maxHp, Math.round(base.maxHp * 0.85));
  assert.equal(auraCost(save, 'grace', 0).multiplier, 1);
  assert.equal(resolveAuras(save, 0, null, 0, 100).activeAuras.size, 0);
  save.auraSupports.determination = ['restrain'];
  const initial = getPlayerStats().reservedMpPct;
  save.auraSupportLevels.restrain = 20;
  assert.ok(getPlayerStats().reservedMpPct < initial);
  save.auraSlots = save.activeAuras = ['wrath','anger','hatred'];
  for (const id of save.auraSlots) save.unlockedAuras[id] = 1;
  assert.equal(getPlayerStats().reservedMpPct, 70);
  assert.equal(getPlayerStats().activeAuras.size, 2);
});

test('equipment grants are free and only gain support bonuses while slotted', () => {
  const save = createNewSave('ranger');
  save.auraSupports.grace = ['amplification'];
  const resolve = () => resolveAuras(save, 0, 'grace', 20, 0);
  assert.equal(resolve().reservedMpPct, 0);
  assert.ok(resolve().auraCosts.grace.multiplier > 1);
  save.auraSlots[0] = null;
  save.activeAuras = [];
  assert.equal(resolve().auraCosts.grace.multiplier, 1);
});

test('custom keys persist and malformed or conflicting bindings reset', () => {
  const save = createNewSave('ranger');
  save.skillKeys[1] = 'Digit3';
  assert.equal(migrateSave(save).skillKeys[1], 'Digit3');
  save.skillKeys[1] = 'Space';
  assert.deepEqual(migrateSave(save).skillKeys, DEFAULT_SKILL_KEYS);
  save.skillKeys[2] = 'KeyK';
  assert.deepEqual(migrateSave(save).skillKeys, DEFAULT_SKILL_KEYS);
});

test('annulment preserves base, implicit and fractured stats and removes the desecrated copy', () => {
  const locked = { stat:'armor', val:10, fractured:true };
  const mod = { stat:'hp', val:50, desecrated:true };
  const item = { rarity:'rare', ilvl:10, baseStat:{stat:'armor',val:20}, mods:[locked, mod],
    implicits:[{ stat:'speed', val:2 }], desecratedMod:mod };
  assert.ok(applyOrbMutation(item, 'annulment').ok);
  assert.deepEqual(item.mods, [locked]);
  assert.deepEqual(item.stats, { armor:30 });
  assert.equal(item.implicits.length, 1);
  assert.equal(canApplyOrbToItem(item,'annulment'), false);
  for (const flags of [{corrupted:true}, {mirrored:true}, {rarity:'unique'}])
    assert.equal(canApplyOrbToItem({...item, mods:[mod], ...flags},'annulment'), false);
});

test('foreseen annulment applies exactly the previewed modifier removal', () => {
  const item = { rarity:'magic', ilvl:10, mods:[{stat:'hp',val:50},{stat:'mp',val:10}], foreseeing:{seed:15} };
  const preview = getHinekoraPreview(item,'annulment');
  assert.equal(item.mods.length,2);
  assert.equal(preview.outcomeItem.mods.length,1);
  applyForeseenSnapshot(item,preview.outcomeItem);
  assert.deepEqual(item.mods,preview.outcomeItem.mods);
});

test('T0 and T1 samples are reserved for drops, including T1 annulments', () => {
  const played = [];
  const mixer = { ...audio, _canPlay:()=>true, _playSample:id=>played.push(id),
    playSubImpact(){}, playTransient(){}, playChime(){} };
  mixer.playItemUse(5);
  mixer.playItemUse(6);
  assert.deepEqual(played,[]);
  mixer.playCurrencyDrop('annulment');
  mixer.playCurrencyDrop('divine');
  assert.deepEqual(played,['t1','t0']);
});

test('draft allocations, mastery, Ascendancy and currency edits stay isolated', () => {
  const save = createNewSave('berserker');
  save.level = 25;
  setState(save);
  const d = treeDraft();
  const def = optionsFor(d.classId)[0];
  assert.ok(chooseAscendancy(def.id,d));
  assert.ok(changeAscendancyNode(def.nodes.find(n=>n.tier === 1).id,false,d));
  d.allocatedNodes.push(8);
  d.allocatedMasteries[8] = 'test';
  d.currencies.gold -= 150;
  assert.equal(save.allocatedNodes.length,1);
  assert.deepEqual(save.allocatedMasteries,{});
  assert.equal(save.allocatedAscendancyNodes.length,0);
  assert.equal(save.currencies.gold,350);
});
