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

test('all classes have three disjoint connected ascendancies with independent budgets', async()=>{
  const {CLASSES}=await server.ssrLoadModule('/src/data/classes.ts');
  const ids=new Set();
  for (const cls of Object.values(CLASSES)) {
    assert.equal(optionsFor(cls.id).length,3);
    for (const def of optionsFor(cls.id)) {
      const save=character(cls.id);
      assert.ok(chooseAscendancy(def.id));
      for (const node of def.nodes) {
        assert.ok(!ids.has(node.id));
        ids.add(node.id);
        if (node.type==='origin') continue;
        const path=ascendancyPath(node.id);
        assert.ok(path.length && path.length<=8,node.name);
        assert.ok(changeAscendancyNode(node.id));
        assert.equal(availablePoints(),8-path.length);
        assert.equal(save.unspentPts,7);
        if (node.effectFlag) assert.ok(ascendancyFlags()[node.effectFlag]);
        assert.deepEqual(new Set(ascendancyPath(path[0],true)),new Set(path));
        assert.ok(changeAscendancyNode(path[0],true));
        assert.equal(availablePoints(),8);
      }
    }
  }
  assert.equal(ids.size,308);
  assert.equal(inventoryCapacity(),40);
});

test('exclusive assassin choices, path affordability, and switching',()=>{
  const save=character('assassin',25);
  chooseAscendancy('assassin');
  const [a,b]=ASCENDANCIES.assassin.nodes.filter(n=>n.choice);
  assert.ok(!changeAscendancyNode(a.id));
  assert.equal(availablePoints(),2);
  save.level=100;
  assert.ok(changeAscendancyNode(a.id));
  assert.ok(!changeAscendancyNode(b.id));
  runtime.mode='map';
  assert.ok(!resetAscendancy());
  runtime.mode='hideout';
  assert.ok(resetAscendancy());
  assert.equal(save.currencies.chaos,0);
  assert.equal(availablePoints(),8);
  assert.deepEqual(ascendancyFlags(),{});
});

async function loadGame() {
  const canvas = { getContext:()=>({}), style:{}, addEventListener(){} };
  globalThis.document = {getElementById:()=>canvas,createElement:()=>canvas,addEventListener(){}};
  globalThis.window = {addEventListener(){}};
  return server.ssrLoadModule('/src/state/save.ts');
}

test('legacy saves preserve progress and can reload every new ascendancy', async () => {
  const {createNewSave,migrateSave,loadGame:readSave} = await loadGame();
  for (const [legacy,cls] of [['necromancer','witch'],['paladin','druid']]) {
    for (const def of optionsFor(cls)) {
      const save = createNewSave(cls);
      save.level = 100;
      save.classId = legacy;
      save.currencies.chaos = 42;
      const raw = JSON.stringify(save);
      globalThis.localStorage = {getItem:()=>raw};
      Object.assign(save,readSave());
      setState(save);
      assert.equal(save.classId,cls);
      assert.ok(chooseAscendancy(def.id));
      assert.ok(changeAscendancyNode(def.nodes.find(n=>n.type==='major').id));
      const loaded = migrateSave(JSON.parse(JSON.stringify(save)));
      assert.equal(loaded.currencies.chaos,42);
      assert.equal(loaded.ascendancyId,def.id);
      assert.deepEqual(loaded.allocatedAscendancyNodes,save.allocatedAscendancyNodes);
    }
  }
});

test('version four reset refunds exactly once, including a reused ascendancy name',async()=>{
  const {createNewSave,migrateSave}=await loadGame();
  const old=createNewSave('ranger');
  Object.assign(old,{treeVersion:4,level:75,unspentPts:4,allocatedNodes:[1,18,19,20],
    allocatedMasteries:{20:'old'},ascendancyId:'deadeye',allocatedAscendancyNodes:['deadeye_origin','bad']});
  const save=migrateSave(old);
  assert.equal(save.unspentPts,7);
  assert.deepEqual(save.allocatedNodes,[50459]);
  assert.deepEqual(save.allocatedMasteries,{});
  assert.equal(save.ascendancyId,null);
  assert.equal(availablePoints(save),6);
  assert.equal(migrateSave(save).unspentPts,7);
});

test('all six classes load a version four save twice without duplicating refunds',async()=>{
  const {createNewSave,loadGame:read}=await loadGame();
  const {CLASSES}=await server.ssrLoadModule('/src/data/classes.ts');
  for(const cls of Object.values(CLASSES)){
    const old=createNewSave(cls.id);
    Object.assign(old,{level:100,treeVersion:4,allocatedNodes:[0,1,2],unspentPts:8,
      ascendancyId:'deadeye',allocatedAscendancyNodes:['old']});
    let raw=JSON.stringify(old);
    globalThis.localStorage={getItem:()=>raw};
    for(let i=0;i<2;i++){
      const loaded=read();
      assert.deepEqual(loaded.allocatedNodes,[cls.startNode]);
      assert.equal(loaded.unspentPts,10);
      assert.equal(availablePoints(loaded),8);
      assert.equal(loaded.ascendancyId,null);
      raw=JSON.stringify(loaded);
    }
  }
});
