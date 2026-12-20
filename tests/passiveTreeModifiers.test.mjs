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

const {ASCENDANCIES}=await server.ssrLoadModule('/src/data/ascendancies.ts');
const {MASTERY_POOLS}=await server.ssrLoadModule('/src/data/passiveTree.ts');
const {ascCombat,handleLeech,tickLeech,absorbAscendancyDamage}=await server.ssrLoadModule('/src/engine/ascendancyEffects.ts');
const {resolveImpales,impaleCount}=await server.ssrLoadModule('/src/engine/keystoneEffects.ts');
const {spawnPhantasm}=await server.ssrLoadModule('/src/engine/combat.ts');
const {damagePhantasm,syncPhantasm}=await server.ssrLoadModule('/src/engine/phantasms.ts');
function mastery(name,phrase) {
  const node=findNode(name);
  const choice=MASTERY_POOLS[name].effects.find(e=>e.desc.includes(phrase));
  return {allocatedNodes:[node.id],allocatedMasteries:{[node.id]:choice.id}};
}
function ascendancy(id,name) {
  return {ascendancyId:id,allocatedAscendancyNodes:[ASCENDANCIES[id].nodes.find(n=>n.name===name).id]};
}
function fixedRoll(value,run) {
  const original=Math.random;
  try { Math.random=()=>value; run(); } finally { Math.random=original; }
}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);

test('block mastery grants both resources on a block and stops on refund',()=>{
  const equipped={offhand:{offhandType:'shield',stats:{block:75}}};
  const p=runtime.player;
  for (const active of [false,true,false]) {
    const st=setup({equipped,...(active?mastery('Block Mastery','20 Life'): {})});
    p.hp=30; p.mp=1;
    fixedRoll(.3,()=>damagePlayer(5,false,{dmgType:'phys'}));
    assert.equal(p.hp,active?50:30);
    assert.equal(p.mp,active?Math.min(st.effectiveMaxMp,21):1);
  }
  const cap=mastery('Block Mastery','maximum Chance to Block Spell');
  const st=setup({...cap,equipped:{offhand:{stats:{block:100,spellBlock:100}}}});
  assert.equal(st.blockChance,75);
  assert.equal(st.spellBlock,77);
});

test('Determined Survivor replaces only shield block and Safeguard requires a staff or shield',()=>{
  const nodes=[findNode('Safeguard').id];
  const build={...ascendancy('gladiator','Determined Survivor'),allocatedNodes:nodes};
  const shield=setup({...build,equipped:{offhand:{offhandType:'shield',stats:{block:23}}}});
  assert.equal(shield.blockChance,50);
  assert.equal(shield.spellBlock,10);
  assert.equal(setup(build).spellBlock,0);
  assert.equal(setup({...build,equipped:{weapon:{weaponType:'staff_2h',handedness:'2h'}}}).spellBlock,10);
  assert.equal(setup({...build,equipped:{offhand:{offhandType:'shield',bricked:true,stats:{block:23}}}}).blockChance,0);
});

test('minimum charges scale damage once and preserve actual charges through refund',()=>{
  const base=setup();
  const build=setup({allocatedNodes:['Disciple of the Forbidden','Disciple of the Slaughter','Disciple of the Unyielding'].map(n=>findNode(n).id)});
  assert.deepEqual([build.effPower,build.effEnd,build.effFrenzy],[1,1,1]);
  assert.equal(build.dmgPct-base.dmgPct,24);
  runtime.player.charges.power=2;
  assert.equal(getPlayerStats().dmgPct-base.dmgPct,32);
  const {allocatedNodes}=currentSave();
  allocatedNodes.length=0;
  assert.equal(getPlayerStats().dmgPct,base.dmgPct);
  assert.equal(getPlayerStats().effPower,2);
});
const store=await server.ssrLoadModule('/src/state/store.ts');
function currentSave(){return store.state;}

test('instant mastery splits recovery and Brutal Fervour retains life leech only across full life',()=>{
  const st=setup(mastery('Leech Mastery','5% of Leech'));
  const p=runtime.player;
  p.hp=st.maxHp-20;
  handleLeech(st,10);
  close(p.hp,st.maxHp-19.5);
  tickLeech(.1,st);
  close(p.hp,st.maxHp-19.5+st.fullLife*.002);
  p.hp=st.maxHp;
  tickLeech(.1,st);
  assert.equal(ascCombat().leeches.length,0);
  const slayer=setup(ascendancy('slayer','Brutal Fervour'));
  handleLeech(slayer,10000);
  close(ascCombat().leeches[0].remaining,10);
  close(absorbAscendancyDamage(100,false,slayer,'phys'),90);
  p.hp-=20;
  tickLeech(.5,slayer);
  close(p.hp,slayer.maxHp-20+slayer.fullLife*.01);
  runtime.grid=[];
  assert.equal(ascCombat().leeches.length,0);
  close(absorbAscendancyDamage(100,false,slayer,'phys'),100);
});

test('leech cap mastery scales concurrent recovery and Ghost Reaver redirects life to ES',()=>{
  for (const bonus of [false,true]) {
    const st=setup(bonus?mastery('Leech Mastery','25% increased Maximum total'):{});
    runtime.player.hp=1;
    for(let i=0;i<20;i++) handleLeech(st,500);
    tickLeech(.5,st);
    close(runtime.player.hp,1+st.fullLife*(bonus?.125:.1));
  }
  const st=setup({allocatedNodes:[findNode('Ghost Reaver').id],equipped:{helm:{stats:{es:100}}}});
  runtime.player.hp=1;runtime.player.es=0;
  handleLeech(st,10);
  tickLeech(1,st);
  close(runtime.player.es,st.maxEs*.02);
  assert.equal(runtime.player.hp,1);
});

test('Impaler spreads six stacks, locks reapplication and expires by simulation time',()=>{
  const chance=PASSIVE_NODES.find(n=>n?.desc==='10% chance to Impale Enemies on Hit with Attacks');
  const st=setup({allocatedNodes:[chance.id,findNode('The Impaler').id,findNode('Brutal Skewering').id]});
  const a={}, b={}, clock=ascCombat();
  const strike=(target,attack=true)=>resolveImpales(target,100,attack,st,clock,()=>[a,b]);
  fixedRoll(.01,()=>{
    assert.equal(strike(a),0);
    assert.equal(impaleCount(b,0),6);
    for(let i=0;i<6;i++) assert.equal(strike(a),60);
    assert.equal(strike(a),0);
    clock.time=5;
    assert.equal(strike(a),0);
    assert.equal(impaleCount(b,5),12);
    clock.time=8;
    assert.equal(strike(b,false),60);
    clock.time=13;
    assert.equal(strike(b,false),0);
  });
});

test('minion health, mitigation, instability threshold and shared attack speed follow allocations',()=>{
  runtime.phantasms=[];
  const base=setup();
  spawnPhantasm(0,0);
  const ph=runtime.phantasms[0], hp=ph.maxHp;
  const st=setup({allocatedNodes:[32024,...['Indomitable Army','Minion Instability','Spiritual Command'].map(n=>findNode(n).id)]});
  syncPhantasm(ph,st);
  assert.equal(ph.maxHp,Math.round(hp*1.1));
  assert.equal(st.attackSpeedBonus,base.attackSpeedBonus+8);
  damagePhantasm(ph,10,'phys',false,false,st);
  close(ph.hp,ph.maxHp-8.5);
  damagePhantasm(ph,ph.maxHp*.55,'phys',false,false,st);
  assert.equal(ph.hp,0);
  assert.ok(runtime.effects.some(e=>e.type==='nova'));
  runtime.phantasms=[];
});

const effects=await server.ssrLoadModule('/src/engine/ascendancyEffects.ts');
const {startFlask,tickFlasks}=await server.ssrLoadModule('/src/engine/flasks.ts');
const {applyHitAilments,tickEnemyAilments}=await server.ssrLoadModule('/src/engine/ailments.ts');

test('Unbound Fury limits each ailment type separately and stops during Unbound',()=>{
  setup(ascendancy('warden','Avatar of the Wilds'));
  const clock=ascCombat();
  assert.equal(effects.toggleWardenPower('avatar'),false);
  for (let i=0;i<50;i++) {
    effects.gainUnboundFury([{type:'shock'},{type:'chill'},{type:'shock'},{type:'poison'}]);
    assert.equal(clock.fury,2*(i+1));
    clock.time+=.21;
  }
  assert.ok(effects.toggleWardenPower('avatar'));
  effects.gainUnboundFury([{type:'freeze'}]);
  assert.equal(clock.fury,0);
  assert.equal(getPlayerStats().gear.unbound,1);
  clock.time+=15;
  assert.equal(getPlayerStats().gear.unbound,undefined);
});

test('Barkskin grows between attacks, absorbs physical hits, and loses bark on spells only with Lesson',()=>{
  for (const lesson of [false,true]) {
    const build=ascendancy('warden',"Mother's Teachings");
    if (lesson) build.allocatedAscendancyNodes.push(...ascendancy('warden','Lesson of the Seasons').allocatedAscendancyNodes);
    const st=setup(build);
    assert.ok(effects.toggleWardenPower('bark'));
    const clock=ascCombat();
    for(let i=0;i<12;i++) effects.tickAscendancy(1,st);
    assert.equal(clock.bark,10);
    fixedRoll(.99,()=>{
      damagePlayer(100,false,{dmgType:'phys',attacker:{}});
      assert.equal(runtime.player.hp,st.maxHp);
      assert.equal(clock.bark,9);
      damagePlayer(5,false,{dmgType:'fire',spell:true,attacker:{}});
      assert.equal(clock.bark,lesson?8:9);
    });
  }
});

test('Hoarfrost refreshes on short attempts, clears on successful freeze and expires after ten seconds',()=>{
  const stats=setup(ascendancy('warden','Oath of Winter'));
  const enemy={hp:1000,maxHp:1000,x:0,y:0};
  const hit={cold:44};
  const strike=()=>applyHitAilments({enemy,hit,base:hit,stats,isCrit:true});
  strike();
  assert.equal(enemy.ailments.hoarfrost,1);
  const freeze=strike().find(i=>i.type==='freeze');
  assert.equal(freeze.remaining,2);
  assert.equal(enemy.ailments.hoarfrost,0);
  tickEnemyAilments(enemy,3,false,stats);
  strike();
  tickEnemyAilments(enemy,10,false,stats);
  assert.equal(enemy.ailments.hoarfrost,0);
});

test('Hallowing Flame requires allied consumption, expires, and grants lightning for four seconds',()=>{
  const st=setup(ascendancy('guardian','Marshal of Divinity'));
  const e={}, clock=ascCombat();
  assert.equal(effects.hallowingFlame(e,st,false,true),0);
  assert.equal(effects.hallowingFlame(e,st,false,true),0);
  assert.equal(effects.hallowingFlame(e,st,true,false),.25);
  assert.equal(getPlayerStats().gear.physExtraLight,10);
  effects.tickAscendancy(4,st);
  assert.equal(getPlayerStats().gear.physExtraLight,undefined);
  effects.tickAscendancy(2,st);
  assert.equal(effects.hallowingFlame(e,st,true,false),0);
});

test('flask mastery replenishes both flasks and Master Surgeon retains a single effect at full life',()=>{
  const st=setup(mastery('Flask Mastery','Life Flasks gain'));
  const p=runtime.player;
  p.flasks={hp:0,mp:0};
  effects.tickAscendancy(2,st);
  assert.deepEqual(p.flasks,{hp:0,mp:0});
  effects.tickAscendancy(1,st);
  assert.deepEqual(p.flasks,{hp:1,mp:1});
  assert.equal(startFlask('hp',st),false);
  p.hp-=1;
  assert.ok(startFlask('hp',st));
  tickFlasks(1,st);
  assert.equal(ascCombat().flasks.hp.length,0);
  const surgeon=setup(ascendancy('pathfinder','Master Surgeon'));
  p.flasks.hp=5;
  assert.ok(startFlask('hp',surgeon));
  assert.ok(startFlask('hp',surgeon));
  tickFlasks(2,surgeon);
  assert.equal(ascCombat().flasks.hp.length,1);
  p.hp=1;
  tickFlasks(1,surgeon);
  close(p.hp,1+surgeon.fullLife*.45/8);
  tickFlasks(5,surgeon);
  assert.equal(ascCombat().flasks.hp.length,0);
});

test('paired mastery drawbacks apply with their benefits and remain equipment-specific',()=>{
  const sword={weapon:{weaponType:'sword_1h',handedness:'1h'}};
  const choice=mastery('Sword Mastery','120% increased');
  const base=setup({equipped:sword});
  const bonus=setup({...choice,equipped:sword});
  assert.equal(bonus.critMulti,base.critMulti-20);
  assert.equal(bonus.attackCritPct,base.attackCritPct+120);
  assert.equal(setup(choice).critMulti,base.critMulti);
  const dual={...sword,offhand:{...sword.weapon}};
  assert.equal(setup({equipped:dual}).blockChance,15);
  const swapped=setup({...mastery('Dual Wielding Mastery','20% Chance to Block Spell'),equipped:dual});
  assert.equal(swapped.blockChance,0);
  assert.equal(swapped.spellBlock,20);
});

test('each enabled mastery has a parser rule for every exported line',async()=>{
  const {parseTreeStats}=await server.ssrLoadModule('/src/engine/treeStatParser.ts');
  const {default:data}=await server.ssrLoadModule('/src/data/treeExport.json');
  for(const [name,entries] of Object.entries(data.pools)) for(const entry of entries) {
    const effect=MASTERY_POOLS[name].effects.find(e=>e.id===String(entry.effect));
    const supported=entry.stats.every(line=>Object.keys(parseTreeStats([line])).length);
    assert.deepEqual(effect.stats,supported ? parseTreeStats(entry.stats) : {},String(entry.effect));
    if (!Object.keys(effect.stats).length) continue;
    for(const line of entry.stats) assert.ok(Object.keys(parseTreeStats([line])).length,entry.effect+' '+line);
  }
});

test('physical recoup and mana recoup recover independently over three and four seconds',()=>{
  const st=setup({...ascendancy('assassin','Shadowed Blood'),...mastery('Recovery Mastery','Recoup Effects')});
  currentSave().allocatedNodes.push(findNode('Battle Rouse').id);
  const p=runtime.player;
  p.mp=0;
  p.es=0;
  const before=p.hp;
  fixedRoll(.99,()=>damagePlayer(20,false,{dmgType:'phys',bypassMitigation:true}));
  const loss=before-p.hp;
  assert.ok(loss>0);
  const stats=getPlayerStats();
  effects.tickAscendancy(1,stats);
  close(p.hp,before-loss+loss*.4/3);
  close(p.mp,loss*.025);
  effects.tickAscendancy(3,stats);
  close(p.hp,before-loss*.6);
  close(p.mp,loss*.1);
  damagePlayer(10,true,{dmgType:'phys',bypassMitigation:true});
  assert.equal(effects.ascCombat().recoup.length,0);
});

test('curse casting efficiency is independent of curse aura reservation',async()=>{
  const {computeSkillCastParams:params}=await server.ssrLoadModule('/src/state/stats.ts');
  const normal=setup(),cast=setup({allocatedNodes:[62480]}),aura=setup({allocatedNodes:[35190]});
  const price=st=>params('flammability',st,[],20).manaCost;
  assert.equal(price(cast),Math.ceil(price(normal)/1.2));
  assert.equal(price(aura),price(normal));
  assert.equal(aura.gear.curseEfficiency,10);
  assert.equal(cast.gear.curseEfficiency,undefined);
  assert.equal(setup({allocatedNodes:[15400]}).gear.curseEfficiency,20);
});

const {exposureReduction,inflictExposure,fireDotResistanceMultiplier}=await server.ssrLoadModule('/src/engine/exposure.ts');
function exposureTarget(){
  return {x:runtime.player.x+80,y:runtime.player.y,hp:100000,maxHp:100000,es:0,maxEs:0,mods:[],rarity:'normal'};
}
function hitTarget(e,element,st,opts={}){
  const before=e.hp;
  fixedRoll(.99,()=>applyDamage(e,1000,element,[],'cleave',false,false,null,opts,{stats:()=>st}));
  return before-e.hp;
}
test('Equilibrium applies after a hit, swaps elements, excludes DoT and minions and stops after refund',()=>{
  const st=setup({allocatedNodes:[39085]});
  const e=exposureTarget();
  const base=hitTarget(exposureTarget(),'cold',st);
  hitTarget(e,'fire',st);
  close(exposureReduction(e,'fire'),0);
  close(exposureReduction(e,'cold'),.25);
  hitTarget(e,'cold',st,{isDot:true});
  hitTarget(e,'cold',st,{fromMinion:true});
  close(hitTarget(e,'cold',st),base*1.25);
  close(exposureReduction(e,'cold'),0);
  close(exposureReduction(e,'fire'),.25);

  const refunded=setup({});
  hitTarget(e,'cold',refunded);
  close(exposureReduction(e,'fire'),0);
});

test('exposure magnitude, independent deadlines and Mastermind mana regeneration',()=>{
  const st=setup({...ascendancy('elementalist','Mastermind of Discord'),...mastery('Fire Mastery','Fire Exposure')});
  const e=exposureTarget();
  const clock=ascCombat();
  inflictExposure(e,'fire',st,25);
  clock.time+=2;
  inflictExposure(e,'fire',st);
  close(exposureReduction(e,'fire'),.55);
  clock.time+=2;
  close(exposureReduction(e,'fire'),.4);
  close(getPlayerStats().gear.mpRegenPct,(st.gear.mpRegenPct||0)+1);
  clock.time+=2;
  close(getPlayerStats().gear.mpRegenPct||0,st.gear.mpRegenPct||0);
  close(exposureReduction(e,'fire'),0);
});

test('suppression mastery exposes the caster, not an attacker or a dodged spell',()=>{
  const build=mastery('Spell Suppression Mastery','Exposure');
  build.allocatedNodes.push(44103);
  for (const [spell,acro] of [[false,false],[true,false],[true,true]]) {
    setup({...build,allocatedNodes:[...build.allocatedNodes,...(acro?[findNode('Acrobatics').id]:[])]});
    const attacker=exposureTarget();
    fixedRoll(.03,()=>damagePlayer(5,false,{dmgType:'fire',attacker,spell}));
    for (const k of ['cold','fire','light']) close(exposureReduction(attacker,k),spell&&!acro?.1:0);
  }
});

test('Ramako replaces fire DoT resistance only while stationary and within six metres',()=>{
  const st=setup(ascendancy('chieftain',"Ramako, Sun's Light"));
  const e=exposureTarget();
  e.mods=[{id:'elem_resistant'}];
  inflictExposure(e,'fire',st);
  runtime.player.stationaryT=1;
  close(fireDotResistanceMultiplier(e,st,10),1.2);
  e.x+=241;
  close(fireDotResistanceMultiplier(e,st,10),.8);
  runtime.player.stationaryT=0;
  e.x-=241;
  close(fireDotResistanceMultiplier(e,st,10),.8);
});

const {resolvePlayerStun,recoveringFromHit}=await server.ssrLoadModule('/src/engine/playerStun.ts');
const {castSkill}=await server.ssrLoadModule('/src/engine/combat.ts');
test('a stunning hit interrupts actions until recovery, Unwavering prevents it and refund restores stun',async()=>{
  const store=await server.ssrLoadModule('/src/state/store.ts');
  setup({allocatedNodes:[40907]});
  const p=runtime.player;
  p.recentHitTimer=0;
  fixedRoll(.4,()=>damagePlayer(p.maxHp*.55,false,{spell:true,dmgType:'fire'}));
  assert.equal(recoveringFromHit(),false);
  store.state.allocatedNodes=[];
  p.hp=p.maxHp;
  p.recentHitTimer=0;
  fixedRoll(.4,()=>damagePlayer(p.maxHp*.55,false,{spell:true,dmgType:'fire'}));
  assert.ok(recoveringFromHit());
  assert.equal(castSkill('fireball',0,0),false);
  ascCombat().time+=.35;
  assert.equal(recoveringFromHit(),false);
});

test('stun and block recovery add, block does not grant Trial of the Faith, casting and regen expire independently',()=>{
  const st=setup({allocatedNodes:[45657,55381,22577]});
  const c=ascCombat();
  assert.equal(resolvePlayerStun(st,st.fullLife,'fire',true),false);
  close(c.timers.blockEnd,.175);
  assert.equal(c.timers.stunRegen,undefined);
  c.time=1;
  c.timers.casting=1.5;
  assert.ok(resolvePlayerStun(st,st.fullLife,'fire',false));
  close(c.timers.stunEnd,1+.35/1.5);
  close(getPlayerStats().lifeRegenPct,st.lifeRegenPct+5);
  close(getPlayerStats().gear.esRegenPct,(st.gear.esRegenPct||0)+5);
  c.time=2;
  close(getPlayerStats().lifeRegenPct,st.lifeRegenPct);
  close(getPlayerStats().moreSpellDmg,25);
  c.time=5;
  close(getPlayerStats().moreSpellDmg,0);
});

test('stun threshold, physical-only immunity and Adrenaline duration use the selected effects',()=>{
  let st=setup({allocatedNodes:[14001]});
  fixedRoll(0,()=>assert.equal(resolvePlayerStun(st,.14*st.fullLife,'cold',false),false));
  st=setup(mastery('Physical Mastery','Cannot be Stunned'));
  assert.equal(resolvePlayerStun(st,st.fullLife,'phys',false),false);
  assert.ok(resolvePlayerStun(st,st.fullLife,'fire',false));
  runtime.player.adrenalineT=0;
  st=setup(mastery('Stun Mastery','Adrenaline'));
  assert.ok(resolvePlayerStun(st,st.fullLife,'phys',false));
  close(runtime.player.adrenalineT,7);
  close(getPlayerStats().dmgPct,st.dmgPct+100);
  runtime.player.adrenalineT=0;
});

test('Vaal Pact blocks Life Gain on Hit support while retaining melee leech',()=>{
  for (const active of [false,true]) {
    const st=setup({allocatedNodes:active?[10808]:[]});
    const p=runtime.player;
    p.hp=1;
    fixedRoll(.99,()=>applyDamage(exposureTarget(),100,'phys',['life_gain_on_hit'],'cleave',false,false,null,{}, {stats:()=>st}));
    // The base 1% life leech is instant with Vaal Pact. Compare the same hit without the support.
    const supported=p.hp;
    p.hp=1;
    fixedRoll(.99,()=>applyDamage(exposureTarget(),100,'phys',[],'cleave',false,false,null,{}, {stats:()=>st}));
    close(supported-p.hp,active?0:9.5);
    if (active) {
      assert.ok(p.hp>1);
      p.hp=1;
      handleLeech(st,1000,'hp',true);
      close(p.hp,1+st.fullLife*.1);
    }
  }
});

test('avoidance combines elemental, specific and shield chances only while equipped',async()=>{
  const {avoidsPlayerAilment}=await server.ssrLoadModule('/src/engine/playerAilments.ts');
  const build=mastery('Shield Mastery','Avoid Elemental');
  build.allocatedNodes.push(40743,64241);
  const shield=setup({...build,equipped:{offhand:{offhandType:'shield',stats:{}}}});
  fixedRoll(.5,()=>{
    assert.ok(avoidsPlayerAilment(shield,'Freeze'));
    assert.equal(avoidsPlayerAilment(shield,'Ignite'),false);
    assert.equal(avoidsPlayerAilment(setup(build),'Freeze'),false);
  });
});

test('suppressed hits scale poison, blocked and avoided attacks apply no bleed or poison and cleanse clears both',async()=>{
  const {clearPlayerAilments}=await server.ssrLoadModule('/src/engine/playerAilments.ts');
  const p=runtime.player;
  const hit=spell=>damagePlayer(5,false,{poison:true,bleed:3,spell,dmgType:'fire'});
  clearPlayerAilments(p);
  setup({equipped:{offhand:{offhandType:'shield',stats:{block:75}}}});
  fixedRoll(.25,()=>hit(false));
  assert.equal(p.exilePoison+p.bleedT,0);
  setup({allocatedNodes:[10511]});
  fixedRoll(.25,()=>hit(true));
  assert.equal(p.exilePoison+p.bleedT,0);
  setup({allocatedNodes:[44103]});
  fixedRoll(.05,()=>hit(true));
  assert.equal(p.exilePoison,3);
  assert.equal(p.bleedT,3);
  close(p.poisonScale,.6);
  close(p.bleedScale,.6);
  clearPlayerAilments(p);
  assert.equal(p.exilePoison+p.bleedT,0);
});

test('chain range only spends a chain on an eligible target, chain damage uses completed chains',async()=>{
  const {chainProjectile}=await server.ssrLoadModule('/src/engine/update.ts');
  const {rebuildSpatial}=await server.ssrLoadModule('/src/engine/spatial.ts');
  const build=mastery('Projectile Mastery','each time they have Chained');
  const base=setup(build);
  const target={...exposureTarget(),id:77,x:280};
  const source={vx:0,vy:500,chains:2,hitSet:new Set()};
  runtime.enemies=[target];
  rebuildSpatial();
  try {
    assert.equal(chainProjectile(source,base,0,0),false);
    assert.equal(source.chains,2);
    build.allocatedNodes.push(45329);
    const st=setup(build);
    const hit=()=>hitTarget(exposureTarget(),'phys',st,{projectile:true,projectileSource:source});
    const first=hit();
    assert.ok(chainProjectile(source,st,0,0));
    assert.equal(source.vx,500);
    assert.equal(source.chains,1);
    assert.ok(hit()>first);
    source.hitSet.add(77);
    assert.equal(chainProjectile(source,st,0,0),false);
    assert.equal(source.chains,1);
  } finally { runtime.enemies=[]; rebuildSpatial(); }
});

test('recent suppression phases for four seconds and applies Freedom of Movement only during phasing',()=>{
  const build=mastery('Spell Suppression Mastery','Phasing');
  build.allocatedNodes.push(44103,15344);
  const st=setup(build);
  assert.equal(st.phasing,false);
  fixedRoll(.05,()=>damagePlayer(5,false,{spell:true,dmgType:'light'}));
  const recent=getPlayerStats();
  assert.ok(recent.phasing);
  close(recent.gear.suppress,st.gear.suppress+8);
  assert.ok(recent.speed>st.speed && recent.eva>st.eva);
  ascCombat().time=4;
  assert.equal(getPlayerStats().phasing,false);
  close(getPlayerStats().gear.suppress,st.gear.suppress);
});

test('daggers and claws count both live weapon slots without counting bricked offhands',()=>{
  for (const [type,pool,phrase,key] of [
    ['dagger','Dagger Mastery','Suppress Spell Damage','suppress'],
    ['claw','Claw Mastery','Instant per Equipped Claw','instantLifeLeech']
  ]) {
    const weapon={weaponType:type,handedness:'1h',stats:{}};
    const build=mastery(pool,phrase);
    for(const bricked of [true,false]){
      const st=setup({...build,equipped:{weapon,offhand:{...weapon,bricked}}});
      close(st.gear[key],bricked?10:20);
    }
  }
});
