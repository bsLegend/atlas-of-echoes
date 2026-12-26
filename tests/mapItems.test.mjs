import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, r, setup, killEnemy } from './brandTotemFixture.mjs';
import { endgame } from './endgameHero.mjs';

const { makeItem } = await load('state/items');
const maps = await load('state/maps');
const { MAP_MOD_POOL, MAP_PORTALS, mapPortals, sealedWays } = await load('data/mapMods');
const { openMapItem, reenterMap, encounterRunning } = await load('engine/openMap');
const { damagePlayer } = await load('engine/combat');
const { enterHideout } = await load('engine/mapGen');
const { update, updateGroundLoot } = await load('engine/update');
const { closeModal } = await load('ui/modals/modalManager');
const { collectDrop } = await load('engine/pickup');
const { createNewSave, migrateSave } = await load('state/save');

const real = Math.random;
const withRandom = (value, run) => { Math.random = () => value; try { return run(); } finally { Math.random = real; } };

/** A hero standing in a freshly opened map. */
function open(tier = 5, mods = []) {
  const save = setup();
  enterHideout();
  save.maps = [{ ...maps.createMap(tier), mods }];
  assert.ok(openMapItem(save.maps[0].uid));
  return save;
}
function die() {
  r.portalGrace = 0;
  r.player.es = r.player.mp = 0;
  r.player.hp = 1;
  for (let i = 0; i < 50 && r.mode === 'map' && !r.realmDeath; i++) damagePlayer(1e12, true, { bypassMitigation: true });
}

test('a map is consumed on opening, always leads to its own area and has six portals', () => {
  const save = open();
  assert.equal(save.maps.length, 0);
  assert.equal(r.biome.id, r.openMap.item.biomeId);
  assert.equal(r.mapTier, 5);
  assert.deepEqual([r.openMap.portals, r.openMap.maxPortals], [5, 6]);
});

test('Sealed Ways leaves five to one portals and pays more for each', () => {
  assert.equal(mapPortals([]), MAP_PORTALS);
  for (let n = 1; n <= 5; n++) assert.equal(mapPortals([sealedWays(n)]), 6 - n);
  assert.ok(sealedWays(5).iiq > sealedWays(1).iiq);
  assert.equal(MAP_MOD_POOL.filter(m => m.id === 'sealed').length, 1);
  const [map] = maps.sanitizeMaps([{ tier: 3, rarity: 'rare', mods: [{ id: 'sealed', sealed: 99 }, { id: 'gone' }] }]);
  assert.deepEqual(map.mods, [sealedWays(5)]);
});

test('leaving and coming back uses a portal and keeps the map as it was', () => {
  open();
  const { enemies, grid, explored, chunks, portalPos } = r;
  explored[7] = 1;
  chunks.set('kept', 1);
  const spot = [r.player.x += 700, r.player.y += 300];
  enterHideout();
  assert.equal(r.enemies.length, 0);
  assert.ok(reenterMap());
  assert.equal(r.openMap.portals, 4);
  assert.ok(r.enemies === enemies && r.grid === grid && r.explored === explored);
  assert.ok(r.chunks.has('kept'), 'the hideout must not clear the chunks of the map');
  assert.deepEqual([r.player.x, r.player.y], spot, 'the player continues where they left');
  assert.deepEqual(r.portalPos, { x: spot[0], y: spot[1] - 68 }, 'beside a new portal');
  assert.notDeepEqual(r.portalPos, portalPos);
});

test('an ordinary death costs a portal and leads back to the entrance', () => {
  open();
  r.player.x += 900;
  die();
  assert.equal(r.mode, 'hideout');
  closeModal();
  reenterMap();
  assert.equal(r.openMap.portals, 4);
  assert.equal(r.player.x, r.portalPos.x);
});

test('a map with one portal closes for good after a death', () => {
  open(5, [sealedWays(5)]);
  assert.deepEqual([r.openMap.portals, r.openMap.maxPortals], [0, 1]);
  die();
  assert.equal(r.openMap, null);
  assert.equal(reenterMap(), false);
});

test('an encounter stops with a death and resumes on the same spot', () => {
  open();
  delete r.leagues.mirage; // The tracker would draw its badge on the mocked canvas.
  r.leagues.breaches = [{ id: 1, x: 5000, y: 5000, state: 'open', radius: 200, maxR: 400, timer: 6.5, maxTimer: 11, elapsed: 4, spawnCd: 9, kills: 0, hands: [], blessedPets: [], dropMult: 1 }];
  assert.ok(encounterRunning());
  const breach = r.leagues.breaches[0], spot = [r.player.x += 40, r.player.y];
  die();
  assert.equal(r.mode, 'hideout');
  closeModal();
  for (let i = 0; i < 120; i++) update(1 / 60);
  assert.equal(breach.timer, 6.5, 'the timer waits in the hideout');
  reenterMap();
  assert.equal(r.leagues.breaches[0], breach);
  assert.deepEqual([r.player.x, r.player.y], spot);
  assert.equal(r.openMap.portals, 4);
  for (let i = 0; i < 30; i++) update(1 / 60);
  assert.ok(breach.timer < 6.5, 'and runs again at once');
});

test('a death in the Abyssal Depths returns to their portal without using one of the map', async () => {
  const { enterAbyssalDepths } = await load('engine/leagues/abyss');
  open();
  const { enemies } = r, abyss = { id: 91, state: 'depths_portal', depthsPortal: { x: r.player.x + 20, y: r.player.y }, dropMult: 1, blessedPets: [] };
  r.leagues.abysses.push(abyss);
  const at = [r.player.x, r.player.y];
  enterAbyssalDepths(abyss);
  assert.ok(r.inAbyssDepths);
  r.groundLoot.push({ kind: 'currency', curId: 'chaos', amt: 1, x: 0, y: 0, tx: 0, ty: 0, t: 1 });
  die();
  assert.equal(r.realmDeath, 'Abyssal Depths');
  update(1 / 60);
  assert.equal(r.modalOpen, 'death');
  assert.ok(!r.inAbyssDepths && r.mode === 'map' && r.enemies === enemies);
  assert.deepEqual([r.player.x, r.player.y], at);
  assert.equal(r.player.hp, r.player.maxHp);
  assert.ok(abyss.depthsPortal.locked);
  assert.equal(r.openMap.portals, 5);
  closeModal();
  const { hp } = r.player;
  damagePlayer(1e9, true, { bypassMitigation: true });
  assert.equal(r.player.hp, hp, 'a moment of protection follows');
});

test('Overrealm, Mirage and Vault deaths also return to the map', async () => {
  const { interactOverrealm } = await load('engine/leagues/overrealm');
  open();
  const points = Array.from({ length: 40 }, () => ({ x: r.player.x, y: r.player.y, rarity: 'normal' }));
  r.leagues.overrealm = [{ x: r.player.x, y: r.player.y, kind: 'entry', points, mapPackCount: 40 }];
  interactOverrealm();
  assert.ok(r.overrealm, 'entered');
  const prize = { kind: 'item', item: makeItem('helm', 'rare', 80), x: 0, y: 0, tx: 0, ty: 0, t: 1 }, door = r.savedParentMap;
  r.groundLoot.push(prize);
  die();
  update(1 / 60);
  assert.equal(r.groundLoot.filter(l => l === prize).length, 1, 'its loot comes along');
  assert.ok(Math.hypot(prize.tx - door.x, prize.ty - door.y) < 90);
  assert.ok(!r.overrealm && r.mode === 'map' && r.openMap.portals === 5);
  closeModal();

  const { enterMirage } = await load('engine/leagues/mirage');
  for (let i = 0; i < 400 && !r.leagues.mirage; i++) open();
  assert.ok(r.leagues.mirage, 'a map with a Mirage');
  r.modalOpen = 'mirage';
  enterMirage();
  assert.ok(r.mirage);
  die();
  update(1 / 60);
  assert.ok(!r.mirage && r.mode === 'map' && r.openMap.portals === 5);
  closeModal();

  const { enterCentralVault } = await load('engine/leagues/outlaw');
  const save = open();
  save.currencies.vault_keycard = 2;
  enterCentralVault();
  assert.ok(r.inOutlawVault);
  die();
  update(1 / 60);
  assert.ok(!r.inOutlawVault && r.mode === 'map' && r.openMap.portals === 5);
  closeModal();
  // Opened in the hideout, the Vault has no map to return to. The open map keeps waiting.
  enterHideout();
  enterCentralVault();
  die();
  assert.equal(r.mode, 'hideout');
  assert.ok(!r.realmDeath && r.openMap.place);
  closeModal();
});

test('the last map boss drops a map of its tier or the next, and higher tiers unlock from it', () => {
  for (const [roll, tier] of [[.9, 5], [.1, 6]]) {
    const save = open();
    r.enemies = r.enemies.filter(e => e.isBoss).slice(0, 1);
    withRandom(roll, () => killEnemy(r.enemies[0]));
    const drop = r.groundLoot.find(l => l.kind === 'map');
    assert.equal(drop.map.tier, tier);
    assert.equal(save.maxTierUnlocked, 6);
    assert.equal(collectDrop(drop), '');
    assert.deepEqual(save.maps, [drop.map]);
  }
  open(16);
  r.enemies = r.enemies.filter(e => e.isBoss).slice(0, 1);
  withRandom(.1, () => killEnemy(r.enemies[0]));
  assert.equal(r.groundLoot.find(l => l.kind === 'map').map.tier, 16);
});

test('the magnet collects maps like currency', () => {
  const save = open(), map = maps.createMap(4);
  const drop = () => ({ kind: 'map', map, amt: 1, label: 'Map', color: '#fff', tier: 3, x: r.player.x + 250, y: r.player.y, tx: r.player.x + 250, ty: r.player.y, t: 1 });
  save.magnet = false;
  r.groundLoot = [drop()];
  for (let i = 0; i < 120; i++) updateGroundLoot(1 / 60);
  assert.equal(save.maps.length, 0);
  save.magnet = true;
  for (let i = 0; i < 120; i++) updateGroundLoot(1 / 60);
  assert.deepEqual([save.maps, r.groundLoot.length], [[map], 0]);
});

test('maps are found by tier, rarity and words', async () => {
  const { shownMaps, setMapFilter, setMapTier, searchMaps } = await load('ui/modals/mapBag');
  const save = setup();
  const life = { ...maps.createMap(1), biomeId: 'dunes', rarity: 'magic', mods: [MAP_MOD_POOL.find(m => m.id === 'life')] };
  const beach = { ...maps.createMap(16), biomeId: 'beach' };
  save.maps = [life, beach];
  const found = (text, tier = 0) => { setMapTier(tier); searchMaps(text); return shownMaps(); };
  assert.deepEqual(found(''), [beach, life]);
  assert.deepEqual(found('', 16), [beach]);
  assert.deepEqual(found('monster LIFE'), [life]);
  assert.deepEqual(found('t1'), [life]);
  assert.deepEqual(found('keeper of shells'), [beach]);
  assert.deepEqual(found('dunes', 16), []);
  found('');
  setMapFilter('magic');
  assert.deepEqual(shownMaps(), [life]);
  setMapFilter('all');
});

test('three maps become one of the next tier, without locked ones and the best last', () => {
  const save = setup();
  const make = (tier, extra = {}) => ({ ...maps.createMap(tier), ...extra });
  const rare = { ...maps.createMap(2, 'rare') }, locked = make(2, { locked: true });
  save.maps = [rare, locked, make(2), make(2)];
  assert.deepEqual(maps.upcycleFodder(2).at(-1), rare);
  save.maps.push(make(2));
  const made = maps.upcycleMaps(2);
  assert.deepEqual([made.tier, made.rarity], [3, 'normal']);
  assert.deepEqual(save.maps, [rare, locked, made]);
  assert.equal(maps.upcycleMaps(2), null);
  save.maps = [make(16), make(16), make(16)];
  assert.equal(maps.upcycleMaps(16), null);
});

test('auto upcycle chains plain maps up to the highest unlocked tier and spares the rest', () => {
  const save = setup();
  const make = (tier, extra = {}) => ({ ...maps.createMap(tier), ...extra });
  const spared = [make(1, { locked: true }), make(1, { corrupted: true }), make(1, { deliriumRewards: ['Maps'] }), maps.createMap(1, 'magic'), make(1)];
  const plain = Array.from({ length: 9 }, () => make(1));
  Object.assign(save, { maxTierUnlocked: 3, autoUpcycle: false, selectedMapUid: spared[4].uid, maps: [...spared, ...plain] });
  assert.deepEqual(maps.autoUpcycle(), []);
  assert.equal(save.maps.length, 14, 'off by default');
  save.autoUpcycle = true;
  const made = maps.autoUpcycle();
  assert.deepEqual(made.map(m => [m.tier, m.rarity]), [[3, 'normal']]);
  assert.deepEqual(save.maps, [...spared, ...made]);
  save.maps = [...spared, make(1)];
  save.autoUpcycleSpecial = true;
  assert.deepEqual(maps.autoUpcycle().map(m => m.tier), [2], 'special maps join in');
  assert.deepEqual(save.maps.slice(0, -1).map(m => m.uid).sort(), [spared[0], spared[3], spared[4]].map(m => m.uid).sort(), 'locked, selected and the most rewarding stay');
  save.maps = Array.from({ length: 3 }, () => make(3));
  assert.deepEqual(maps.autoUpcycle(), [], 'T4 is not unlocked');
  const fresh = createNewSave('witch');
  assert.deepEqual([fresh.autoUpcycle, fresh.autoUpcycleSpecial], [false, false]);
});

test('picking up the third map triggers auto upcycle', () => {
  const save = open();
  Object.assign(save, { magnet: true, autoUpcycle: true, maxTierUnlocked: 5, selectedMapUid: null, maps: [maps.createMap(4), maps.createMap(4)] });
  r.groundLoot = [{ kind: 'map', map: maps.createMap(4), amt: 1, label: 'Map', color: '#fff', tier: 3, x: r.player.x, y: r.player.y, tx: r.player.x, ty: r.player.y, t: 1 }];
  for (let i = 0; i < 120; i++) updateGroundLoot(1 / 60);
  assert.deepEqual(save.maps.map(m => m.tier), [5]);
});

test('an existing character receives the crafted map and five of the highest tier, once', () => {
  const save = endgame(createNewSave('witch'));
  delete save.maps;
  Object.assign(save, { maxTierUnlocked: 9, craftedMap: { tier: 7, rarity: 'rare', mods: [{ ...MAP_MOD_POOL[0] }], corrupted: true, vaalImplicit: null } });
  const p = migrateSave(save);
  assert.deepEqual(p.maps.map(m => [m.tier, m.rarity, m.corrupted]), [[7, 'rare', true], ...Array(5).fill([9, 'normal', false])]);
  assert.equal(p.craftedMap, undefined);
  const again = migrateSave(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(again.maps, p.maps);
  const fresh = createNewSave('witch');
  delete fresh.maps;
  assert.deepEqual(migrateSave(fresh).maps, [], 'the campaign hands out its own');
});

test('the open map does not follow the player to another character', async () => {
  const { resetCharacterRuntime } = await load('state/store');
  open();
  resetCharacterRuntime();
  assert.equal(r.openMap, null);
});
