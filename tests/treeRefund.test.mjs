import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile:false, server:{ middlewareMode:true, hmr:false, ws:false }, optimizeDeps:{ noDiscovery:true },
});
after(() => server.close());
const { passiveRefund:refund, atlasRefund } = await server.ssrLoadModule('/src/engine/treeRefund.ts');

// Small explicit graph keeps these cut-vertex tests independent of balance exports.
function passiveRefund(set,root,target) {
  const nodes={};
  for (const id of set) nodes[id]={links:[]};
  for (const [a,b] of [[0,18],[0,50],[50,51],[18,16],[16,15],[16,17],[17,162],
      [162,163],[163,166],[164,165],[165,166],[164,162]]) {
    if (nodes[a] && nodes[b]) { nodes[a].links.push(b); nodes[b].links.push(a); }
  }
  if (nodes[167]) Object.assign(nodes[167],{type:'mastery',clusterNotables:[163,165]});
  return refund(set,root,target,nodes);
}

test('passive refunds include forks while preserving the start and independent branches', () => {
  const allocated = new Set([0,18,16,15,17,50,51]);
  assert.deepEqual(passiveRefund(allocated,0,18),new Set([18,16,15,17]));
  assert.deepEqual(passiveRefund(allocated,0,15),new Set([15]));
  assert.equal(passiveRefund(allocated,0,0).size,0);
  assert.equal(passiveRefund(allocated,0,14).size,0);
  assert.equal(allocated.size,7);
});

test('a passive wheel retains a Mastery until its last connected Notable is removed', () => {
  const allocated = new Set([0,18,16,17,6,7,24,61,62,162,163,164,165,166,167]);
  assert.deepEqual(passiveRefund(allocated,0,163),new Set([163]));
  assert.deepEqual(passiveRefund(allocated,0,165),new Set([165]));
  assert.deepEqual(passiveRefund(allocated,0,167),new Set([167]));
  assert.deepEqual(passiveRefund(allocated,0,162),new Set([162,163,164,165,166,167]));
  allocated.delete(164);
  assert.deepEqual(passiveRefund(allocated,0,163),new Set([163,165,166,167]));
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
