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
  awardAscendancy, creditMapClear, ascendancyPath, changeAscendancyNode, chooseAscendancy, availablePoints, getTotalAscendancyPoints,
  optionsFor, reconcileAscendancy, resetAscendancy, ascendancyFlags, inventoryCapacity,
} = await server.ssrLoadModule('/src/engine/ascendancy.ts');

const ALL = ['trial1', 'trial2', 'map6', 'map12'];
function character(classId = 'berserker', level = 100, ascendancyMilestones = ALL) {
  const save = { classId, level, ascendancyMilestones, currencies:{chaos:5}, unspentPts:7, allocatedNodes:[0] };
  reconcileAscendancy(save);
  setState(save);
  return save;
}

test('points come from two trials and two Atlas bosses, never from levels alone', () => {
  const earned = [];
  for (const next of ['', 'trial1', 'trial2', 'map6', 'map12']) {
    if (next) earned.push(next);
    for (const level of [1, 75, 100, 150]) {
      const save = character('ranger', level, [...earned]);
      assert.equal(save.ascendancyId, null);
      assert.equal(getTotalAscendancyPoints(), earned.length * 2);
      assert.equal(chooseAscendancy('titan'), false);
      assert.equal(chooseAscendancy('deadeye'), earned.length > 0);
      assert.equal(availablePoints(), earned.length * 2);
    }
  }
});

test('awards are paid once, and T6 and T12 clears credit them', () => {
  character('ranger', 60, ['trial1', 'trial2']);
  creditMapClear(5);
  assert.equal(getTotalAscendancyPoints(), 4);
  creditMapClear(6);
  creditMapClear(6);
  assert.equal(getTotalAscendancyPoints(), 6);
  creditMapClear(12);
  creditMapClear(16);
  assert.equal(getTotalAscendancyPoints(), 8);
  assert.equal(awardAscendancy('trial1'), false);
});

test('characters from before the campaign keep what their level or clears had earned', () => {
  for (const [level, tiers, points] of [[30, [], 4], [74, [5], 4], [75, [], 6], [60, [6], 6], [60, [12], 8], [100, [], 8]]) {
    const save = { classId: 'ranger', level, atlasClearedTiers: tiers, currencies: {}, allocatedNodes: [0] };
    reconcileAscendancy(save);
    assert.equal(getTotalAscendancyPoints(save), points);
    reconcileAscendancy(save);
    assert.equal(getTotalAscendancyPoints(save), points);
  }
});

test('local origins, path purchase, refund and paid switching for every ascendancy',()=>{
  assert.equal(Object.keys(ASCENDANCIES).length,18);
  for(const def of Object.values(ASCENDANCIES)){
    const s=character(def.baseClass,25,['trial1']);
    assert.equal(optionsFor(s.classId).length,3);
    assert.ok(chooseAscendancy(def.id));
    assert.deepEqual(s.allocatedAscendancyNodes,['0']);
    const major=def.nodes.find(n=>n.type==='major'&&ascendancyPath(n.id).length>2);
    if(major) assert.equal(changeAscendancyNode(major.id),false);
    assert.equal(availablePoints(),2);
    s.ascendancyMilestones=ALL;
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
