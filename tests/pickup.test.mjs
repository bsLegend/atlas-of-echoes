import { after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile:false, server:{middlewareMode:true,hmr:false,ws:false}, optimizeDeps:{noDiscovery:true}
});
after(() => server.close());
const load = name => server.ssrLoadModule('/src/' + name + '.ts');
const el = new Proxy({style:{}, dataset:{}, classList:{add(){},remove(){},toggle(){},contains:()=>false}},
  {get:(o,k)=>k in o ? o[k] : k === 'getContext' ? ()=>({}) : k === 'querySelectorAll' ? ()=>[] : ()=>null});
globalThis.document = {getElementById:()=>el,createElement:()=>el,addEventListener(){},querySelectorAll:()=>[],querySelector:()=>null};
globalThis.window = {addEventListener(){}};
globalThis.localStorage = {getItem:()=>null,setItem(){}};
const { createNewSave, migrateSave } = await load('state/save');
const { runtime, setState } = await load('state/store');
const { inventoryCapacity } = await load('engine/ascendancy');
const { nearestPickup, pickUpNearest, PICKUP_RANGE } = await load('engine/pickup');

const item = (x, name = 'Blade', rarity = 'rare') => ({kind:'item', x, y:0, item:{name, rarity, lootTier:1, slot:'weapon'}});
let hero;
beforeEach(() => {
  hero = createNewSave('ranger');
  hero.lootFilter = 'all';
  hero.inventory = [];
  setState(hero);
  Object.assign(runtime.player, {x:0, y:0});
  runtime.groundLoot = [];
});

test('each press takes the nearest drop in range', () => {
  const near = item(40), far = item(-90), outside = item(PICKUP_RANGE + 1);
  runtime.groundLoot = [far, outside, near];
  assert.equal(nearestPickup(), near);
  pickUpNearest();
  assert.equal(nearestPickup(), far);
  pickUpNearest();
  pickUpNearest();
  assert.deepEqual(hero.inventory, [near.item, far.item]);
  assert.ok(hero.inventory.every(it => !('lootTier' in it)));
  assert.equal(outside.item.lootTier, 1);
  assert.deepEqual(runtime.groundLoot, [outside]);
});

test('hidden drops and an unbound key give no target', () => {
  runtime.groundLoot = [item(10, 'Scrap', 'normal'), item(50)];
  hero.lootFilter = 'rare+';
  assert.equal(nearestPickup(), runtime.groundLoot[1]);
  hero.controls.pickup = '';
  assert.equal(nearestPickup(), null);
});

test('currency is a target only while the magnet is off', () => {
  runtime.groundLoot = [{kind:'currency', curId:'chaos', amt:3, x:20, y:0}];
  hero.magnet = true;
  assert.equal(nearestPickup(), null);
  hero.magnet = false;
  const before = hero.currencies.chaos || 0;
  pickUpNearest();
  assert.equal(hero.currencies.chaos, before + 3);
  assert.equal(runtime.groundLoot.length, 0);
});

test('a full backpack leaves the item on the ground', () => {
  hero.inventory = Array.from({length:inventoryCapacity()}, () => item(0).item);
  runtime.groundLoot = [item(20)];
  pickUpNearest();
  assert.equal(runtime.groundLoot.length, 1);
  assert.equal(hero.inventory.length, inventoryCapacity());
});

test('owned gear from older saves loses its tier', () => {
  hero.inventory = [item(0).item];
  hero.stash = [item(0).item];
  hero.equipped.helm = {...item(0).item, slot:'helm'};
  const saved = migrateSave(structuredClone(hero));
  for (const it of [saved.inventory[0], saved.stash[0], saved.equipped.helm]) assert.ok(it && !('lootTier' in it));
});

test('older saves gain the key without losing one the player already assigned', () => {
  delete hero.controls.pickup;
  assert.equal(migrateSave(structuredClone(hero)).controls.pickup, 'KeyZ');
  hero.controls.inv = 'KeyZ';
  const { controls } = migrateSave(structuredClone(hero));
  assert.equal(controls.inv, 'KeyZ');
  assert.equal(controls.pickup, '');
});

test('R&D Mods share the category of the Ancient Bone, the Base Mod does not', async () => {
  const { CURRENCIES } = await load('data/currencies'), { EXP_MOD_IDS } = await load('data/leagues');
  assert.equal(EXP_MOD_IDS.length, 4);
  for (const id of EXP_MOD_IDS) assert.equal(CURRENCIES[id].tier, CURRENCIES.ancient_bone.tier, id);
  assert.equal(CURRENCIES.base_mod.tier, 2);
});
