import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile:false, server:{ middlewareMode:true, hmr:false, ws:false }, optimizeDeps:{ noDiscovery:true },
});
after(() => server.close());
const { passiveRefund, atlasRefund } = await server.ssrLoadModule('/src/engine/treeRefund.ts');

const {passivePath}=await server.ssrLoadModule('/src/engine/treeRefund.ts');
const {PASSIVE_NODES}=await server.ssrLoadModule('/src/data/passiveTree.ts');
test('refund retains the root, alternate portals and unrelated branches',()=>{
  const ids=new Set([47175,31628,50904,22627,70112,16544,70115]);
  assert.deepEqual(passiveRefund(ids,47175,47175),new Set());
  assert.deepEqual(passiveRefund(ids,47175,16544),new Set([16544]));
  assert.deepEqual(passiveRefund(ids,47175,50904),new Set([50904,22627,70112,16544,70115]));
});

test('a passive wheel retains a Mastery until its last connected Notable is removed',()=>{
  const ids=new Set([47175]), mastery=PASSIVE_NODES[44298];
  for(const i of mastery.clusterNotables.slice(0,2)) for(const id of passivePath(ids,i)??[]) ids.add(id);
  ids.add(mastery.id);
  const last=mastery.clusterNotables[1];
  assert.ok(!passiveRefund(ids,47175,last).has(mastery.id));
  ids.delete(last);
  assert.ok(passiveRefund(ids,47175,mastery.clusterNotables[0]).has(mastery.id));
});

test('Atlas refunds respect loops, side branches, and the free origin', () => {
  const origin = 'atlas_origin', entry = 'atlas_entry';
  const loop = ['hw_0_-100','hw_-200_-100','hw_-400_-100','hw_-400_-290','hw_-400_-480',
    'hw_-200_-480','hw_0_-480','hw_0_-290'];
  const side = 'hw_200_-100';
  const allocated = new Set([origin,entry,...loop,side]);
  assert.equal(atlasRefund(allocated,origin).size,0);
  assert.deepEqual(atlasRefund(allocated,entry),new Set([entry,...loop,side]));
  assert.deepEqual(atlasRefund(allocated,loop[1]),new Set([loop[1]]));
  allocated.delete(loop.at(-1));
  assert.deepEqual(atlasRefund(allocated,loop[1]),new Set(loop.slice(1,-1)));
});
