import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true },
});
after(() => server.close());
const canvas = { getContext: () => ({}), style: {}, addEventListener() {} };
globalThis.document = { getElementById: () => canvas, createElement: () => canvas, addEventListener() {} };
globalThis.window = { addEventListener() {} };
const save = await server.ssrLoadModule('/src/state/save.ts');
const store = await server.ssrLoadModule('/src/state/store.ts');
const { MAX_SAVE_SLOTS } = await server.ssrLoadModule('/src/types.ts');
const { runtime } = store;
let raw;
globalThis.localStorage = { getItem: key => /prefs/i.test(key) ? null : raw, setItem: (key, value) => { if (!/prefs/i.test(key)) raw = value; } };

test('legacy migration, slot isolation and reload', () => {
  const hero = save.createNewSave('witch');
  hero.level = 64;
  hero.linkAtlasPactspirits = true;
  hero.currencies.chaos = 42;
  hero.inventory.push(hero.equipped.weapon);
  hero.petsOwned.nyx_breach = { stars: 3 };
  hero.gacha.pity = 9;
  hero.completedAtlasQuests = ['aq_t1'];
  hero.atlasQuestProgress.aq_t1 = 1;
  hero.maxTierUnlocked = 12;
  raw = JSON.stringify(hero);
  store.setState(save.loadGame());
  assert.equal(MAX_SAVE_SLOTS, 20);
  assert.equal(JSON.parse(raw).slots.length, MAX_SAVE_SLOTS);
  assert.equal(JSON.parse(raw).slots[0].data.currencies.chaos, 42);
  store.state.unspentPts = 13;
  store.state.hideoutLayout = { vendor: {x: 413, y: 712} };
  store.state.ownedActivationMediums.push({ uid:'gem', mediumId:'wind_rhythm', tier:1, baseCooldown:0.6, castSpeedToCdr:0.82 });
  store.state.activationMediumUid.soul_vortex = 'gem';
  runtime.player.rage = 30;
  runtime.skillCds.test = 5;
  runtime.enemies.push({});
  save.createCharacterInSlot(3, 'ranger');
  assert.equal(store.state.level, 1);
  assert.equal(store.state.hideoutLayout, undefined);
  assert.equal(store.state.linkAtlasPactspirits, false);
  assert.deepEqual(store.state.petsOwned, {});
  assert.equal(store.state.currencies.chaos, 0);
  assert.equal(store.state.inventory.length, 0);
  assert.equal(store.state.atlasPoints, 0);
  assert.deepEqual(store.state.ownedActivationMediums, []);
  assert.equal(runtime.player.rage, 0);
  assert.deepEqual(runtime.skillCds, {});
  assert.equal(runtime.enemies.length, 0);
  assert.equal(save.loadGame().classId, 'ranger');
  assert.ok(save.switchToSlot(0));
  assert.equal(store.state.level, 64);
  assert.equal(store.state.linkAtlasPactspirits, true);
  assert.equal(store.state.unspentPts, 13);
  assert.deepEqual(store.state.hideoutLayout, { vendor: {x: 413, y: 712} });
  assert.equal(store.state.atlasPoints, 2);
  assert.equal(store.state.maxTierUnlocked, 12);
  assert.equal(store.state.gacha.pity, 9);
  assert.equal(store.state.activationMediumUid.soul_vortex, 'gem');
  assert.ok(save.copySlot(0));
  const copy = save.getSaveContainer().slots[1].data;
  assert.deepEqual(copy, store.state);
  copy.inventory.length = 0;
  copy.petsOwned.nyx_breach.stars++;
  copy.currencies.chaos++;
  copy.allocatedNodes.push(42);
  copy.atlasLoadouts[0].nodes.push('extra');
  assert.equal(store.state.inventory.length, 1);
  assert.equal(store.state.petsOwned.nyx_breach.stars, 3);
  assert.equal(store.state.currencies.chaos, 42);
  assert.deepEqual(store.state.allocatedNodes, hero.allocatedNodes);
  assert.deepEqual(store.state.atlasLoadouts, hero.atlasLoadouts);
});

test('first creation, full slots, deleted active fallback and empty file', () => {
  raw = null;
  assert.equal(save.loadGame(), null);
  save.saveGame();
  assert.equal(raw, null);
  save.createCharacterInSlot(0, 'templar');
  save.createCharacterInSlot(0, 'witch');
  assert.equal(store.state.classId, 'templar');
  assert.equal(save.copySlot(0, 0), false);
  for (let i = 1; i < MAX_SAVE_SLOTS; i++) assert.ok(save.copySlot(0, i));
  assert.equal(save.copySlot(0), false);
  assert.equal(save.switchToSlot(MAX_SAVE_SLOTS), false);
  assert.ok(save.deleteSlot(2));
  assert.equal(save.getSaveContainer().activeSlotIndex, 0);
  const remaining = Array.from({ length: MAX_SAVE_SLOTS }, (_, i) => i).filter(i => i !== 2);
  for (const i of remaining) {
    assert.equal(save.getSaveContainer().activeSlotIndex, i);
    assert.ok(save.deleteSlot(i));
  }
  save.saveGame();
  assert.equal(save.loadGame(), null);
  assert.deepEqual(JSON.parse(raw).slots, Array(MAX_SAVE_SLOTS).fill(null));
});

test('character export isolates each slot and includes unsaved progress without writing', () => {
  raw = null;
  save.loadGame();
  save.createCharacterInSlot(0, 'witch');
  save.createCharacterInSlot(2, 'ranger');
  const before = raw;
  store.setState({ ...store.state, level: 37 });
  const active = save.serializeCharacter(2);
  const inactive = save.serializeCharacter(0);
  assert.equal(save.serializeCharacter(1), null);
  assert.equal(raw, before);
  assert.equal(save.getSaveContainer().activeSlotIndex, 2);
  assert.deepEqual(JSON.parse(inactive), JSON.parse(before).slots[0].data);
  raw = active;
  const restored = save.loadGame();
  assert.equal(restored.classId, 'ranger');
  assert.equal(restored.level, 37);
});

test('import activates an exported character, preserves current progress and survives reload', () => {
  raw = null;
  save.loadGame();
  save.createCharacterInSlot(0, 'witch');
  store.state.level = 42;
  store.state.currencies.chaos = 12;
  const json = save.serializeCharacter(0);
  raw = null;
  save.loadGame();
  assert.ok(save.importCharacter(0, json));
  assert.equal(store.state.classId, 'witch');
  store.state.currencies.chaos = 19;
  assert.ok(save.importCharacter(3, json));
  assert.equal(save.getSaveContainer().activeSlotIndex, 3);
  assert.equal(store.state.currencies.chaos, 12);
  assert.equal(save.loadGame().level, 42);
  assert.equal(save.getSaveContainer().slots[0].data.currencies.chaos, 19);
});

test('import rejects invalid files and occupied slots without changing saves', () => {
  raw = null;
  save.loadGame();
  save.createCharacterInSlot(0, 'ranger');
  const before = raw;
  const hero = save.createNewSave('witch');
  assert.equal(save.importCharacter(0, JSON.stringify(hero)), false);
  for (const json of ['{', 'null', '{}', before, JSON.stringify({ ...hero, classId: 'unknown' }),
    JSON.stringify({ ...hero, hotbar: {} }), JSON.stringify({ ...hero, inventory: [{ name: '<img>' }] })]) {
    assert.equal(save.importCharacter(1, json), false);
  }
  assert.equal(raw, before);
  assert.equal(store.state.classId, 'ranger');
  assert.equal(save.getSaveContainer().slots[1], null);
});

test('another tab cannot silently lose its changes', () => {
  raw = null;
  save.loadGame();
  save.createCharacterInSlot(0, 'templar');
  const other = JSON.parse(raw);
  other.slots[0].data.currencies.gold = 888;
  raw = JSON.stringify(other);
  assert.equal(save.deleteSlot(0), false);
  save.saveGame();
  assert.equal(JSON.parse(raw).slots[0].data.currencies.gold, 888);
});

test('short containers recover an occupied slot and failed writes leave it active', () => {
  raw = JSON.stringify({ activeSlotIndex: 4, slots: [null, { data: save.createNewSave('witch') }] });
  store.setState(save.loadGame());
  assert.equal(save.getSaveContainer().activeSlotIndex, 1);
  assert.equal(JSON.parse(raw).slots.length, MAX_SAVE_SLOTS);
  const origSetItem = localStorage.setItem;
  localStorage.setItem = () => { throw Error('quota'); };
  try {
    assert.equal(save.importCharacter(0, save.serializeCharacter(1)), false);
    assert.equal(save.deleteSlot(1), false);
    save.createCharacterInSlot(0, 'ranger');
    assert.equal(store.state.classId, 'witch');
    assert.equal(save.getSaveContainer().slots[0], null);
  } finally {
    localStorage.setItem = origSetItem;
  }
});

test('5-slot container upgrades to 20 slots and importing into slot 20 persists', () => {
  const witch = save.createNewSave('witch');
  witch.level = 55;
  const ranger = save.createNewSave('ranger');
  ranger.level = 30;
  const legacySlots = [
    { meta: { slotIndex: 0, createdAt: 1, lastPlayedAt: 1 }, data: witch },
    null,
    { meta: { slotIndex: 2, createdAt: 2, lastPlayedAt: 2 }, data: ranger },
    null,
    null,
  ];
  raw = JSON.stringify({ version: 6, activeSlotIndex: 2, slots: legacySlots });
  store.setState(save.loadGame());
  const container = save.getSaveContainer();
  assert.equal(container.slots.length, MAX_SAVE_SLOTS);
  assert.equal(container.activeSlotIndex, 2);
  assert.equal(container.slots[0].data.level, 55);
  assert.equal(container.slots[2].data.level, 30);
  assert.equal(container.slots[MAX_SAVE_SLOTS - 1], null);
  assert.equal(JSON.parse(raw).slots.length, MAX_SAVE_SLOTS);

  const exported = save.serializeCharacter(0);
  assert.ok(save.importCharacter(MAX_SAVE_SLOTS - 1, exported));
  assert.equal(save.getSaveContainer().activeSlotIndex, MAX_SAVE_SLOTS - 1);
  assert.equal(store.state.classId, 'witch');
  assert.equal(store.state.level, 55);

  const reloaded = save.loadGame();
  assert.equal(reloaded.classId, 'witch');
  assert.equal(reloaded.level, 55);
  assert.equal(save.getSaveContainer().slots[2].data.level, 30);
});

test('retired class keys load and import as the renamed classes', () => {
  const renamed = { elementalist: 'duelist', assassin: 'shadow', druid: 'templar', paladin: 'templar', necromancer: 'witch' };
  for (const [old, id] of Object.entries(renamed)) {
    const hero = JSON.parse(JSON.stringify(save.createNewSave(id)));
    hero.classId = old;
    hero.level = 40;
    const meta = { slotIndex: 0, createdAt: 1, lastPlayedAt: 1 };
    raw = JSON.stringify({ activeSlotIndex: 0, slots: [{ meta, data: hero }] });
    assert.equal(save.loadGame().classId, id);
    assert.ok(save.importCharacter(1, JSON.stringify(hero)));
    assert.equal(store.state.classId, id);
    assert.equal(store.state.level, 40);
    assert.equal(JSON.parse(save.serializeCharacter(1)).classId, id, 'exports use the new key');
  }
});

test('the Assassin and Elementalist ascendancies keep their IDs', () => {
  for (const [classId, ascendancyId] of [['shadow', 'assassin'], ['witch', 'elementalist']]) {
    const hero = JSON.parse(JSON.stringify(save.createNewSave(classId)));
    // Saves with these ascendancies predate the campaign.
    delete hero.campaign; delete hero.ascendancyMilestones;
    Object.assign(hero, { level: 60, ascendancyId, allocatedAscendancyNodes: [] });
    const loaded = save.migrateSave(hero);
    assert.equal(loaded.classId, classId);
    assert.equal(loaded.ascendancyId, ascendancyId);
  }
});
