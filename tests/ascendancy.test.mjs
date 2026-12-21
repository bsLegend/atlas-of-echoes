import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true },
});
after(() => server.close());
const { ASCENDANCIES } = await server.ssrLoadModule('/src/data/ascendancies.ts');
const { runtime, setState } = await server.ssrLoadModule('/src/state/store.ts');
const {
  ascendancyPath, changeAscendancyNode, chooseAscendancy, availablePoints, getTotalAscendancyPoints,
  optionsFor, reconcileAscendancy, resetAscendancy, ascendancyFlags, inventoryCapacity,
} = await server.ssrLoadModule('/src/engine/ascendancy.ts');

function character(classId = 'berserker', level = 100) {
  const save = { classId, level, currencies:{chaos:5}, unspentPts:7, allocatedNodes:[0] };
  reconcileAscendancy(save);
  setState(save);
  return save;
}

test('level boundaries, retroactive unlock and hard cap', () => {
  for (const level of [1,24,25,49,50,74,75,99,100,101,150]) {
    const save = character('ranger',level);
    assert.equal(save.ascendancyId,null);
    assert.deepEqual(save.allocatedAscendancyNodes,[]);
    assert.equal(getTotalAscendancyPoints(level),Math.min(8,2*Math.floor(level/25)));
    assert.equal(chooseAscendancy('titan'),false);
    assert.equal(chooseAscendancy('deadeye'),level>=25);
    assert.equal(availablePoints(),getTotalAscendancyPoints(level));
  }
});

test('local origins, path purchase, refund and paid switching for every ascendancy',()=>{
  assert.equal(Object.keys(ASCENDANCIES).length,18);
  for(const def of Object.values(ASCENDANCIES)){
    const s=character(def.baseClass,25);
    assert.equal(optionsFor(s.classId).length,3);
    assert.ok(chooseAscendancy(def.id));
    assert.deepEqual(s.allocatedAscendancyNodes,['0']);
    const major=def.nodes.find(n=>n.type==='major'&&ascendancyPath(n.id).length>2);
    if(major) assert.equal(changeAscendancyNode(major.id),false);
    assert.equal(availablePoints(),2);
    s.level=100;
    const target=major||def.nodes.find(n=>n.type==='major');
    const route=ascendancyPath(target.id);
    assert.ok(changeAscendancyNode(target.id));
    assert.equal(availablePoints(),8-route.length);
    assert.ok(ascendancyFlags()[target.effectFlag]);
    assert.ok(changeAscendancyNode(route[0],true));
    assert.equal(availablePoints(),8);
    assert.equal(s.unspentPts,7);
    assert.equal(inventoryCapacity(),40);
    runtime.mode='map';
    assert.equal(resetAscendancy(),false);
    runtime.mode='hideout';
    assert.ok(resetAscendancy());
    assert.equal(s.currencies.chaos,0);
    assert.deepEqual(ascendancyFlags(),{});
  }
});
