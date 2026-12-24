import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ configFile:false, server:{ middlewareMode:true, hmr:false, ws:false }, optimizeDeps:{ noDiscovery:true } });
after(() => server.close());
const load = path => server.ssrLoadModule('/src/'+path+'.ts');
const { moveToStash, stashAll, takeFromStash } = await load('state/stash');
const { STASH_SIZE } = await load('data/constants');
const { inventoryCapacity } = await load('engine/ascendancy');
const items = (n, tag = 'i') => Array.from({ length:n }, (_, i) => ({ id:tag+i }));

test('items move both ways without being lost or copied', () => {
  const save = { inventory:items(3), stash:[] };
  assert.equal(moveToStash(save,1),'');
  assert.deepEqual([save.inventory.map(i => i.id),save.stash.map(i => i.id)],[['i0','i2'],['i1']]);
  assert.equal(takeFromStash(save,0),'');
  assert.deepEqual(save.inventory.map(i => i.id),['i0','i2','i1']);
  assert.ok(takeFromStash(save,0));
  assert.ok(moveToStash(save,9));
});

test('full containers refuse items', () => {
  const save = { inventory:items(inventoryCapacity()), stash:items(STASH_SIZE,'s') };
  assert.ok(moveToStash(save,0));
  assert.ok(takeFromStash(save,0));
  assert.deepEqual([save.inventory.length,save.stash.length],[inventoryCapacity(),STASH_SIZE]);
});

test('storing everything keeps locked items and stops when the stash is full', () => {
  const save = { inventory:items(5), stash:items(STASH_SIZE-2,'s') };
  save.inventory[0].locked = true;
  assert.equal(stashAll(save),2);
  assert.deepEqual(save.inventory.map(i => i.id),['i0','i3','i4']);
  assert.equal(save.stash.length,STASH_SIZE);
});
