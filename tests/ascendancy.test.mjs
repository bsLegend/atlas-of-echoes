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
  for (const cls of ['berserker','ranger','elementalist','assassin','witch','druid']) {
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
  assert.equal(ids.size,204);
  assert.equal(flags.size,96);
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
    save.classId = def.baseClass === 'druid' ? 'witch' : 'druid';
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

test('Oracle bonus points must be returned before a refund or reset', () => {
  const save = character('druid');
  chooseAscendancy('oracle');
  assert.ok(changeAscendancyNode('oracle_theUnseenPath'));
  assert.equal(save.unspentPts,11);
  reconcileAscendancy(save);
  assert.equal(save.unspentPts,11);
  save.unspentPts = 1;
  assert.ok(!changeAscendancyNode('oracle_theUnseenPath',true));
  assert.ok(!resetAscendancy());
  assert.equal(save.currencies.chaos,5);
  save.unspentPts = 4;
  assert.ok(changeAscendancyNode('oracle_theUnseenPath',true));
  assert.equal(save.unspentPts,2);
  assert.ok(resetAscendancy());
  assert.equal(save.unspentPts,0);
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
      assert.ok(changeAscendancyNode(def.nodes[4].id));
      const loaded = migrateSave(JSON.parse(JSON.stringify(save)));
      assert.equal(loaded.currencies.chaos,42);
      assert.equal(loaded.ascendancyId,def.id);
      assert.deepEqual(loaded.allocatedAscendancyNodes,save.allocatedAscendancyNodes);
    }
  }
});

test('ascendancy effects follow simulation time and reset for a new character', async () => {
  const {createNewSave} = await loadGame();
  const {getPlayerStats,computeSkillDamageBreakdown} = await server.ssrLoadModule('/src/state/stats.ts');
  const {ascCombat,tickAscendancy,mitigateElements,absorbAscendancyDamage,onAscendancyHit} =
    await server.ssrLoadModule('/src/engine/ascendancyEffects.ts');
  const {emit} = await server.ssrLoadModule('/src/events.ts');
  const p = runtime.player;
  function build(id,...ends) {
    const def = ASCENDANCIES[id];
    const save = createNewSave(def.baseClass);
    save.level = 100;
    save.equipped.weapon = null; // Measure ascendancy spell damage without random wand or sceptre bonuses.
    setState(save);
    assert.ok(chooseAscendancy(id));
    for (const end of ends) assert.ok(changeAscendancyNode(def.nodes[end].id));
    const st = getPlayerStats();
    Object.assign(p,{hp:st.maxHp,maxHp:st.maxHp,maxMp:st.maxMp,rage:0});
    return st;
  }
  let st = build('infernalist',4,8);
  emit('ASCENDANCY_SKILL_USED',{sk:{tags:['Movement']},damage:0});
  tickAscendancy(1,st,1);
  assert.equal(getPlayerStats().spellIncrease,36);
  assert.equal(ascCombat().spirits.length,3);
  assert.equal(absorbAscendancyDamage(100,false,st),80);
  emit('ASCENDANCY_KILL',p);
  assert.equal(ascCombat().timers.demon,6.5);
  st = build('infernalist',12,16);
  assert.equal(st.maxHp,Math.round(st.fullLife/2));
  assert.ok(computeSkillDamageBreakdown('soul_vortex',st).dmgMap.fire>0);
  st = build('blood_mage',4,8);
  assert.equal(ascCombat().spirits.length,0);
  onAscendancyHit({},100,true,true,false,100,'chaos',{}, {});
  assert.ok(p.hp>p.maxHp);
  assert.equal(absorbAscendancyDamage(100,false,st),75);
  assert.equal(ascCombat().leech[0].dps,7.5);
  st = build('shaman',4,8);
  assert.equal(st.season,'fire');
  tickAscendancy(4,st,1);
  assert.equal(getPlayerStats().season,'cold');
  assert.ok(p.rage>=7.2);
  st = build('shaman',12);
  const first = mitigateElements('fire',false,st);
  assert.ok(mitigateElements('fire',false,st)<first);
  tickAscendancy(7,st,1);
  assert.equal(mitigateElements('fire',false,st),first);
  st = build('oracle',4,12);
  runtime.props = [{type:'dummy',x:p.x,y:p.y}];
  tickAscendancy(0.1,st,1);
  assert.ok(ascCombat().dummy.foresight>0);
});
