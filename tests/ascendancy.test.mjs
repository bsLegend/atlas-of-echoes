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

test('each class has two disjoint trees with four linear branches and eight distinct effects', () => {
  const ids = new Set(), flags = new Set();
  for (const cls of ['berserker','ranger','elementalist','assassin']) {
    const options = optionsFor(cls);
    assert.equal(options.length,2);
    for (const def of options) {
      const [origin,...rest] = def.nodes;
      assert.equal(origin.type,'origin');
      assert.equal(origin.connections.length,4);
      assert.equal(rest.length,16);
      for (let b=1;b<=4;b++) {
        const path = rest.filter(n=>n.branch===b);
        assert.deepEqual(path.map(n=>n.type),['small','major','small','major']);
        path.forEach((node,i)=>{
          assert.equal(node.tier,i+1);
          assert.deepEqual(node.connections,[(path[i-1] ?? origin).id,path[i+1]?.id].filter(Boolean));
          if (node.type==='major') flags.add(node.effectFlag);
          else assert.ok(Object.keys(node.stats).length);
        });
      }
      for (const n of def.nodes) {
        ids.add(n.id);
        assert.equal(n.ascendancyId,def.id);
      }
    }
  }
  assert.equal(ids.size,136);
  assert.equal(flags.size,64);
  assert.ok(!flags.has(undefined));
});

test('whole paths, independent budgets, branch refunds and safe migration', () => {
  for (const def of Object.values(ASCENDANCIES)) {
    const save = character(def.baseClass);
    const [origin,...path] = def.nodes;
    assert.ok(chooseAscendancy(def.id));
    assert.deepEqual(save.allocatedAscendancyNodes,[origin.id]);
    assert.ok(!changeAscendancyNode(origin.id,true));
    assert.ok(!changeAscendancyNode('1'));
    const first = path.slice(0,4).map(n=>n.id);
    assert.deepEqual(ascendancyPath(path[3].id),first);
    assert.ok(changeAscendancyNode(path[3].id));
    assert.ok(changeAscendancyNode(path[5].id));
    assert.deepEqual(ascendancyPath(path[7].id),[path[6].id,path[7].id]);
    assert.ok(changeAscendancyNode(path[7].id));
    assert.equal(Object.keys(ascendancyFlags()).length,4);
    assert.ok(!changeAscendancyNode(path[8].id));
    assert.ok(changeAscendancyNode(path[7].id,true));
    assert.equal(availablePoints(),1);
    assert.ok(changeAscendancyNode(path[5].id,true));
    assert.equal(availablePoints(),3);
    assert.deepEqual(ascendancyPath(path[0].id,true),first);
    assert.ok(changeAscendancyNode(path[0].id,true));
    assert.deepEqual(save.allocatedAscendancyNodes,[origin.id,path[4].id]);
    assert.equal(availablePoints(),7);
    assert.deepEqual(ascendancyFlags(),{});
    assert.equal(save.unspentPts,7);
    assert.deepEqual(save.allocatedNodes,[0]);
    save.level = 25;
    save.allocatedAscendancyNodes = ['bad',path[3].id,path[1].id,path[0].id,path[0].id,path[4].id];
    reconcileAscendancy(save);
    assert.deepEqual(save.allocatedAscendancyNodes,[origin.id,path[0].id,path[1].id]);
    save.classId = 'paladin';
    reconcileAscendancy(save);
    assert.equal(save.ascendancyId,null);
    assert.deepEqual(save.allocatedAscendancyNodes,[]);
  }
});

test('an unaffordable Ascendancy path spends nothing, even with spare passive points', () => {
  const save = character('berserker',25);
  chooseAscendancy('titan');
  const [origin,small,major,,end] = ASCENDANCIES.titan.nodes;
  assert.ok(!changeAscendancyNode(end.id));
  assert.deepEqual(save.allocatedAscendancyNodes,[origin.id]);
  assert.ok(changeAscendancyNode(small.id));
  assert.ok(!changeAscendancyNode(end.id));
  assert.equal(availablePoints(),1);
  assert.ok(changeAscendancyNode(major.id));
  assert.equal(save.unspentPts,7);
});

test('switching requires Hideout and five Chaos Orbs, clears effects and restores the full budget', () => {
  const save = character();
  chooseAscendancy('titan');
  for (const n of ASCENDANCIES.titan.nodes.filter(n=>n.branch===3)) changeAscendancyNode(n.id);
  assert.equal(inventoryCapacity(),60);
  runtime.mode = 'map';
  assert.ok(!resetAscendancy());
  assert.equal(save.currencies.chaos,5);
  runtime.mode = 'hideout';
  save.currencies.chaos = 4;
  assert.ok(!resetAscendancy());
  assert.ok(!chooseAscendancy('warbringer'));
  save.currencies.chaos = 5;
  assert.ok(resetAscendancy());
  assert.equal(save.currencies.chaos,0);
  assert.equal(inventoryCapacity(),40);
  assert.ok(chooseAscendancy('warbringer'));
  assert.equal(availablePoints(),8);
});
