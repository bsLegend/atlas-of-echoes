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
const { avoidsSlow, getPlayerStats } = await server.ssrLoadModule('/src/state/stats.ts');
const { PASSIVE_NODES } = await server.ssrLoadModule('/src/data/passiveTree.ts');
const { calculateSkillDamage } = await server.ssrLoadModule('/src/engine/skillDamage.ts');
const { mitigateElements } = await server.ssrLoadModule('/src/engine/ascendancyEffects.ts');
const { applyDamage, damagePlayer } = await server.ssrLoadModule('/src/engine/combat.ts');
const { renderStatsDefenceTab } = await server.ssrLoadModule('/src/ui/modals/statsModal.ts');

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

const findNode = name => Object.values(PASSIVE_NODES).find(n => n.name === name);
const findMastery = cat => Object.values(PASSIVE_NODES).find(n => n.type === 'mastery' && n.masteryCat === cat);

test('Prismatic Skin raises only elemental caps and its minors apply independently', () => {
  const full = [60031, 6043, 50340, 45341];
  const capped = (allocatedNodes, stats={}, fx=undefined) => setup({
    allocatedNodes, equipped:{chest:{slot:'chest', fx, stats:{elemRes:120, ...stats}}}
  });
  const all = value => ({fire:value, cold:value, light:value});
  assert.deepEqual(setup({allocatedNodes:full}).elementRes, setup().elementRes);
  assert.deepEqual(capped([60031]).elementRes, all(78));
  for (const [id, key] of [[6043,'fire'], [50340,'cold'], [45341,'light']]) {
    const st = capped([id]);
    assert.deepEqual(st.maxElementRes, {...all(75), [key]:77});
    assert.deepEqual(st.elementRes, st.maxElementRes);
    assert.ok(Math.abs(mitigateElements(key, false, st) - .23) < 1e-8);
    const html = renderStatsDefenceTab({
      st, p:runtime.player, refLvl:80, refHit:100, armorPdr:0, evaChance:0, effDodge:0, effRes:75
    });
    assert.equal(html.split('(Max 77%)').length, 2);
  }
  const st = capped(full);
  assert.deepEqual(st.elementRes, all(80));
  assert.equal(st.maxChaosRes, 75);
  assert.equal(st.tree.v.elemPen, undefined);
  assert.deepEqual(capped(full, {maxRes:11}).elementRes, all(90));
  assert.deepEqual(capped(full, {}, 'loreweave').elementRes, all(78));
  const chieftain = setup({
    classId:'berserker', ascendancyId:'chieftain', allocatedAscendancyNodes:['0','32249'],
    allocatedNodes:full, equipped:{chest:{slot:'chest',stats:{elemRes:120}}}
  });
  assert.deepEqual(chieftain.elementRes, {fire:80, cold:82, light:82});
});

test('Protection Mastery prot_max_res raises maxRes across all 6 wheels without raising maxChaosRes', () => {
  const protMasteries = PASSIVE_NODES.filter(n => n.type === 'mastery' && n.masteryCat === 'protection');
  assert.equal(protMasteries.length, 6);
  for (const mNode of protMasteries) {
    const base = setup({
      allocatedNodes: [mNode.clusterNotables[0]],
      equipped: { chest: { slot: 'chest', stats: { elemRes: 100 } } },
    });
    const withMast = setup({
      allocatedNodes: [mNode.clusterNotables[0], mNode.id],
      allocatedMasteries: { [mNode.id]: 'prot_max_res' },
      equipped: { chest: { slot: 'chest', stats: { elemRes: 100 } } },
    });
    assert.equal(withMast.maxRes, base.maxRes + 3);
    assert.equal(withMast.elementRes.fire, withMast.maxRes);
    assert.equal(withMast.elementRes.cold, withMast.maxRes);
    assert.equal(withMast.elementRes.light, withMast.maxRes);
    assert.equal(withMast.maxChaosRes, 75);
    assert.equal(base.maxChaosRes, 75);
  }

  // Loreweave locks maxRes at 78 while preserving rawMaxRes
  const mNode = protMasteries[0];
  const lore = setup({
    allocatedNodes: [mNode.clusterNotables[0], mNode.id],
    allocatedMasteries: { [mNode.id]: 'prot_max_res' },
    equipped: { chest: { slot: 'chest', fx: 'loreweave', stats: { elemRes: 100 } } },
  });
  assert.equal(lore.maxRes, 78);
  assert.ok(lore.rawMaxRes >= 78);
  const loreHtml = renderStatsDefenceTab({
    st: lore, p: runtime.player, refLvl: 80, refHit: 100, armorPdr: 0, evaChance: 0, effDodge: 0, effRes: 78,
  });
  assert.ok(loreHtml.includes(`Locked at 78% by Loreweave (Raw ${lore.rawMaxRes}%)`));

  // Over 90% hard cap displays raw cap text
  const over90 = setup({
    allocatedNodes: [mNode.clusterNotables[0], mNode.id],
    allocatedMasteries: { [mNode.id]: 'prot_max_res' },
    equipped: { chest: { slot: 'chest', stats: { maxRes: 20, elemRes: 120 } } },
  });
  assert.equal(over90.maxRes, 90);
  assert.ok(over90.rawMaxRes > 90);
  const overHtml = renderStatsDefenceTab({
    st: over90, p: runtime.player, refLvl: 80, refHit: 100, armorPdr: 0, evaChance: 0, effDodge: 0, effRes: 90,
  });
  assert.ok(overHtml.includes(`Raw ${over90.rawMaxRes}% (Hard Cap 90%)`));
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

test('Protection prevents slows and Unwavering Stance disables evasion', () => {
  const baseNormal = setup({ hinderT: 0 });
  const baseHindered = setup({ hinderT: 2 });
  assert.ok(baseHindered.speed < baseNormal.speed);
  assert.equal(avoidsSlow(baseNormal), false);

  const protM = findMastery('protection');
  const protNormal = setup({
    allocatedNodes: [protM.id],
    allocatedMasteries: { [protM.id]: 'prot_hinder' },
    hinderT: 0,
  });
  const protHindered = setup({
    allocatedNodes: [protM.id],
    allocatedMasteries: { [protM.id]: 'prot_hinder' },
    hinderT: 2,
  });
  assert.equal(avoidsSlow(protHindered), true);
  assert.equal(protHindered.speed, protNormal.speed);

  const unw = findNode('Unwavering Stance');
  const unwNormal = setup({ allocatedNodes: [unw.id], hinderT: 0 });
  const unwHindered = setup({ allocatedNodes: [unw.id], hinderT: 2 });
  assert.equal(unwHindered.eva,0);
  assert.ok(unwHindered.speed<unwNormal.speed);
});

test('Fire Mastery fire_res_regen includes gear.elemRes in hpRegen', () => {
  const fireM = findMastery('fire');
  const noElem = setup({
    allocatedNodes: [fireM.id],
    allocatedMasteries: { [fireM.id]: 'fire_regen' },
    equipped: {},
  });
  const withElem = setup({
    allocatedNodes: [fireM.id],
    allocatedMasteries: { [fireM.id]: 'fire_regen' },
    equipped: { chest: { slot: 'chest', stats: { elemRes: 40 } } },
  });
  assert.equal(withElem.hpRegen - noElem.hpRegen, 20);
});

test('Lightning Mastery light_mana_scale scales off maxMp including mpPct', () => {
  const lightM = findMastery('lightning');
  const base = setup({
    allocatedNodes: [lightM.id],
    allocatedMasteries: { [lightM.id]: 'light_mana_dmg' },
    equipped: {},
  });
  const boosted = setup({
    allocatedNodes: [lightM.id],
    allocatedMasteries: { [lightM.id]: 'light_mana_dmg' },
    equipped: { helm: { slot: 'helm', stats: { mpPct: 100 } } },
  });
  assert.ok(boosted.maxMp > base.maxMp);
  assert.equal(boosted.lightDmgPct, Math.floor(boosted.maxMp / 12));
  assert.equal(base.lightDmgPct, Math.floor(base.maxMp / 12));
});

test('Resolute Technique applies +35% More Melee Dmg without affecting spells or dmgPct', () => {
  const rt = findNode('Resolute Technique');
  const baseSt = setup({});
  const rtSt = setup({ allocatedNodes: [rt.id] });
  assert.equal(rtSt.dmgPct, baseSt.dmgPct);
  assert.equal(rtSt.crit,baseSt.crit);

  const baseAtk = calculateSkillDamage(runtime.player, 'cleave', baseSt, [], 1);
  const rtAtk = calculateSkillDamage(runtime.player, 'cleave', rtSt, [], 1);
  assert.ok(Math.abs(rtAtk.totalDmg / baseAtk.totalDmg - 1.35) < 1e-6);

  const baseSpl = calculateSkillDamage(runtime.player, 'fireball', baseSt, [], 1);
  const rtSpl = calculateSkillDamage(runtime.player, 'fireball', rtSt, [], 1);
  assert.ok(Math.abs(rtSpl.totalDmg - baseSpl.totalDmg) < 1e-6);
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

    const meleeBase = makeEnemy(100);
    applyDamage(meleeBase, 1000, 'phys', [], 'cleave', false, false, null, { projectile: false, originX: 0, originY: 0 }, { stats: () => baseSt });
    const meleePb = makeEnemy(100);
    applyDamage(meleePb, 1000, 'phys', [], 'cleave', false, false, null, { projectile: false, originX: 0, originY: 0 }, { stats: () => pbSt });
    assert.ok(Math.abs((meleePb.maxHp - meleePb.hp) - (meleeBase.maxHp - meleeBase.hp)) < 1e-6);

    const projBase = makeEnemy(100);
    applyDamage(projBase, 1000, 'fire', [], 'fireball', false, false, null, { projectile: true, originX: 0, originY: 0 }, { stats: () => baseSt });
    const projPb = makeEnemy(100);
    applyDamage(projPb, 1000, 'fire', [], 'fireball', false, false, null, { projectile: true, originX: 0, originY: 0 }, { stats: () => pbSt });
    assert.ok(Math.abs((projPb.maxHp - projPb.hp) / (projBase.maxHp - projBase.hp) - 1.4) < 1e-6);
  } finally {
    Math.random = origRandom;
  }
});

test('charge modifiers use current charges and preserve flat and percent units',()=>{
  const base=setup({allocatedNodes:[54629,1340,4833]});
  runtime.player.charges.end=2;
  const st=getPlayerStats();
  assert.equal(st.tree.v.lifeBlock,24);
  assert.equal(st.blockChance-base.blockChance,2);
  assert.equal(st.armorPct-base.armorPct,16);
});
