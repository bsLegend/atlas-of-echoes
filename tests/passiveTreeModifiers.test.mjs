import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true },
});
after(() => server.close());

const makeEl = () => ({
  getContext: () => ({}),
  style: {},
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  addEventListener() {},
  textContent: '',
  innerHTML: '',
});
globalThis.document = { getElementById: () => makeEl(), createElement: () => makeEl(), addEventListener() {} };
globalThis.window = { addEventListener() {} };

const { createNewSave } = await server.ssrLoadModule('/src/state/save.ts');
const { runtime, setState } = await server.ssrLoadModule('/src/state/store.ts');
const { getPlayerStats } = await server.ssrLoadModule('/src/state/stats.ts');
const { PASSIVE_NODES } = await server.ssrLoadModule('/src/data/passiveTree.ts');
const { calculateSkillDamage } = await server.ssrLoadModule('/src/engine/skillDamage.ts');
const { mitigateElements } = await server.ssrLoadModule('/src/engine/ascendancyEffects.ts');
const { applyDamage, damagePlayer } = await server.ssrLoadModule('/src/engine/combat.ts');

function setup({
  classId = 'ranger',
  allocatedNodes = [],
  allocatedMasteries = {},
  equipped = {},
  ascendancyId = null,
  allocatedAscendancyNodes = [],
  hinderT = 0,
} = {}) {
  const save = createNewSave(classId);
  save.allocatedNodes = allocatedNodes;
  save.allocatedMasteries = allocatedMasteries;
  save.equipped = equipped;
  save.activeAuras = [];
  save.auraSlots = [];
  save.hotbar = [];
  save.ascendancyId = ascendancyId;
  save.allocatedAscendancyNodes = allocatedAscendancyNodes;
  setState(save);
  runtime.activeShrines = {};
  runtime.auras = {};
  runtime.floaters = [];
  runtime.effects = [];
  runtime.hazards = [];
  runtime.leagues = {};
  runtime.mode = 'hideout';
  runtime.player.x = 0;
  runtime.player.y = 0;
  runtime.player.hinderT = hinderT;
  runtime.player.elusiveT = 0;
  runtime.player.elusiveEffect = 0;
  runtime.player.charges = { end: 0, frenzy: 0, power: 0 };
  const st = getPlayerStats();
  runtime.player.maxHp = st.maxHp;
  runtime.player.hp = st.maxHp;
  runtime.player.maxEs = st.maxEs;
  runtime.player.es = st.maxEs;
  runtime.player.maxMp = st.effectiveMaxMp;
  runtime.player.mp = st.effectiveMaxMp;
  return st;
}

const findNode = name => PASSIVE_NODES.filter(Boolean).find(n => n.name === name);
test('exported passives add attributes, resistance, speed and separate critical scaling',async()=>{
  const {parseTreeStats}=await server.ssrLoadModule('/src/engine/treeStatParser.ts');
  assert.deepEqual(parseTreeStats(['+10 to Strength','+15% to Fire Resistance','12% increased Maximum Life',
    '20% increased Critical Strike Chance','10% increased Attack Speed']),
    {str:10,fireRes:15,hpPct:12,globalCritPct:20,attackSpeed:10});
  const base=setup({});
  const st=setup({allocatedNodes:[findNode('Strength').id]});
  assert.equal(st.str,base.str+10);
  assert.equal(st.maxHp,base.maxHp+20);
});

test('mastery links are eligibility only, every class starts at its exported node',async()=>{
  const {CLASSES}=await server.ssrLoadModule('/src/data/classes.ts');
  const {orbitAngle}=await server.ssrLoadModule('/src/data/passiveTreeLoader.ts');
  assert.equal(orbitAngle(2,2),-Math.PI/4);
  assert.equal(orbitAngle(4,10),0);
  for (const c of Object.values(CLASSES)) {
    const n=PASSIVE_NODES[c.startNode];
    assert.equal(n.name,c.name);
    assert.ok(n.links.length>=2);
  }
  for (const n of PASSIVE_NODES.filter(Boolean)) {
    if (n.type==='mastery') {
      assert.ok(n.clusterNotables.length,n.name);
      assert.equal(n.links.length,0);
    }
    for (const id of n.links) assert.ok(PASSIVE_NODES[id].links.includes(n.id));
  }
});

test('Resolute Technique, Mind Over Matter, Iron Reflexes and Blood Magic',()=>{
  const build=(...names)=>setup({allocatedNodes:names.map(name=>findNode(name).id)});
  assert.equal(build('Resolute Technique').crit,0);
  assert.equal(build('Mind Over Matter').manaShare,.4);
  assert.equal(build('Iron Reflexes').eva,0);
  assert.equal(build('Blood Magic').maxMp,0);
});

test('Chaos Inoculation grants 100% chaosRes and full chaos hit immunity', () => {
  const ci = findNode('Chaos Inoculation');
  const st = setup({ allocatedNodes: [ci.id] });
  assert.equal(st.maxHp, 1);
  assert.equal(st.chaosRes, 100);
  assert.equal(mitigateElements('chaos', false, st), 0);

  const esBefore = runtime.player.es;
  const origRandom = Math.random;
  try {
    Math.random = () => 0.99;
    damagePlayer(500, false, { dmgType: 'chaos', source: 'Chaos Test' });
  } finally {
    Math.random = origRandom;
  }
  assert.equal(runtime.player.hp, 1);
  assert.equal(runtime.player.es, esBefore);
});

test('Point Blank only affects projectile hits, not melee hits', () => {
  const pb = findNode('Point Blank');
  const baseSt = setup({});
  const pbSt = setup({ allocatedNodes: [pb.id] });

  const makeEnemy = (x) => ({
    id: 1, x, y: 0, hp: 100000, maxHp: 100000, es: 0, maxEs: 0,
    isDummy: false, dead: false, rarity: 'normal', mods: [],
  });
  const origRandom = Math.random;
  try {
    Math.random = () => 0.99; // non-crit, high roll deterministic

    const meleeBase = makeEnemy(80);
    applyDamage(meleeBase, 1000, 'phys', [], 'cleave', false, false, null, { projectile: false, originX: 0, originY: 0 }, { stats: () => baseSt });
    const meleePb = makeEnemy(80);
    applyDamage(meleePb, 1000, 'phys', [], 'cleave', false, false, null, { projectile: false, originX: 0, originY: 0 }, { stats: () => pbSt });
    assert.ok(Math.abs((meleePb.maxHp - meleePb.hp) - (meleeBase.maxHp - meleeBase.hp)) < 1e-6);

    const projBase = makeEnemy(80);
    applyDamage(projBase, 1000, 'fire', [], 'split_arrow', false, false, null, { projectile: true, originX: 0, originY: 0 }, { stats: () => baseSt });
    const projPb = makeEnemy(80);
    applyDamage(projPb, 1000, 'fire', [], 'split_arrow', false, false, null, { projectile: true, originX: 0, originY: 0 }, { stats: () => pbSt });
    assert.ok(Math.abs((projPb.maxHp - projPb.hp) / (projBase.maxHp - projBase.hp) - 1.3) < 1e-6);
  } finally {
    Math.random = origRandom;
  }
});

test('every exported node and mastery produces finite player attributes and skill damage',async()=>{
  const {tree,MASTERY_POOLS}=await server.ssrLoadModule('/src/data/passiveTreeLoader.ts');
  const {ASCENDANCIES}=await server.ssrLoadModule('/src/data/ascendancies.ts');
  const save=createNewSave('ranger');
  save.activeAuras=[];
  save.equipped={};
  setState(save);
  const check=(name)=>{
    const stats=getPlayerStats();
    for (const [k,v] of Object.entries(stats)) if (typeof v==='number') assert.ok(Number.isFinite(v),name+' '+k);
    const result=calculateSkillDamage(runtime.player,'fireball',stats,[],1);
    assert.ok(Number.isFinite(result.totalDmg),name);
  };
  for (const n of tree.filter(n=>!n.asc)) {
    save.allocatedNodes=[n.id];
    save.allocatedMasteries={};
    check(n.name);
    for(const effect of MASTERY_POOLS[n.masteryCat]?.effects||[]) {
      save.allocatedMasteries[n.id]=effect.id;
      check(n.name+' '+effect.id);
    }
  }
  save.allocatedMasteries={};
  save.allocatedNodes=[];
  for(const d of Object.values(ASCENDANCIES)) {
    save.ascendancyId=d.id;
    save.classId=d.baseClass;
    for(const n of d.nodes) {
      save.allocatedAscendancyNodes=[n.id];
      check(n.name);
    }
  }
});

test('export modifiers follow equipment, mastery choice and current ascendancy',async()=>{
  const {ASCENDANCIES}=await server.ssrLoadModule('/src/data/ascendancies.ts');
  const {MASTERY_POOLS}=await server.ssrLoadModule('/src/data/passiveTree.ts');
  const sword=PASSIVE_NODES.find(n=>n?.desc.includes('increased Physical Damage with Swords'));
  assert.ok(setup({allocatedNodes:[sword.id],equipped:{weapon:{weaponType:'sword_1h',handedness:'1h'}}}).gear.attackPhys>0);
  assert.equal(setup({allocatedNodes:[sword.id]}).gear.attackPhys,undefined);
  const life=findNode('Life Mastery');
  const hp=MASTERY_POOLS[life.name].effects.find(e=>e.stats.hp===30);
  const start=setup({});
  assert.equal(setup({allocatedNodes:[life.id],allocatedMasteries:{[life.id]:hp.id}}).maxHp,start.maxHp+30);
  const build=(id,name)=>setup({ascendancyId:id,allocatedAscendancyNodes:[ASCENDANCIES[id].nodes.find(n=>n.name===name).id]});
  assert.equal(build('deadeye','Endless Munitions').extraProj,start.extraProj+2);
  assert.equal(build('berserker','Aspect of Carnage').gear.treeMore,1.4);
  assert.equal(build('hierophant','Pursuit of Faith').maxTotems,start.maxTotems+1);
  assert.equal(build('elementalist','Shaper of Flames').allDamageCanIgnite,true);
  assert.equal(build('trickster','Swift Killer').maxFrenzy,start.maxFrenzy+2);
});

test('individual resistance caps spread through Valako and respect the equipped tree',async()=>{
  const {ASCENDANCIES}=await server.ssrLoadModule('/src/data/ascendancies.ts');
  const fire=PASSIVE_NODES.find(n=>n?.desc==='+1% to maximum Fire Resistance');
  const valako=ASCENDANCIES.chieftain.nodes.find(n=>n.effectFlag==='valakoStormsEmbrace');
  const build={classId:'berserker',allocatedNodes:[fire.id],ascendancyId:'chieftain'};
  assert.deepEqual(setup(build).elementCaps,{fire:76,cold:75,light:75});
  assert.deepEqual(setup({...build,allocatedAscendancyNodes:[valako.id]}).elementCaps,{fire:76,cold:76,light:76});
});
