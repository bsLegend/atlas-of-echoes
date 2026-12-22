import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const workers = {};
globalThis.Worker = class {
  messages = [];
  constructor(_url, { name }) { workers[name] = this; }
  postMessage(message) { this.messages.push(structuredClone(message)); }
  terminate() {}
  reply(calculate) {
    const { id, input } = this.messages.shift();
    this.onmessage({ data: structuredClone({ id, output: calculate(input) }) });
  }
};
const stubEl = {
  getContext: () => ({}),
  style: {},
  dataset: {},
  classList: { add() {}, remove() {}, toggle() {}, contains: () => true },
  addEventListener() {},
};
globalThis.document = {
  getElementById: () => stubEl,
  createElement: () => stubEl,
  querySelectorAll: () => [],
  addEventListener() {},
};
globalThis.window = { addEventListener() {} };

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true },
});
after(() => server.close());

const load = path => server.ssrLoadModule('/src/' + path + '.ts');
const { createNewSave } = await load('state/save');
const { runtime, setState } = await load('state/store');
const { normalizeItem } = await load('state/items');
const { getPlayerStats, computeSkillDamageBreakdown } = await load('state/stats');
const { calculateSkillDamage, AILMENT_BASE } = await load('engine/skillDamage');
const { prepareDamage, castDamage } = await load('engine/damagePipeline');
const { calculateDamage } = await load('engine/damageJobs');
const { PASSIVE_NODES } = await load('data/passiveTree');
const { UNIQUES } = await load('data/uniques');
const { buildCodexPreviewItem } = await load('ui/modals/codexModal');

const close = (actual, expected, eps = 1e-6) =>
  assert.ok(Math.abs(actual - expected) < eps, `expected ${expected}, got ${actual} (diff ${Math.abs(actual - expected)})`);

const unique = id => normalizeItem(buildCodexPreviewItem(UNIQUES.find(u => u.id === id)));

function baseStats(overrides = {}) {
  return {
    weapon: { physMin: 100, physMax: 100 },
    rawFlatDmg: 0,
    dmgPct: 0,
    physDmgPct: 0,
    elemDmgPct: 0,
    fireDmgPct: 0,
    coldDmgPct: 0,
    lightDmgPct: 0,
    chaosDmgPct: 0,
    gear: {},
    conv: {},
    keystones: new Set(),
    uniques: new Set(),
    masteryFlags: new Set(),
    ...overrides,
  };
}

test('Tornado Shot with 100% Phys→Cold deals 100% Cold and scales with both Phys and Cold/Elem modifiers', () => {
  const st = baseStats({
    conv: { physToCold: 100 },
    physDmgPct: 50,
    coldDmgPct: 30 + 20, // 30% cold + 20% elem
    elemDmgPct: 20,
    fireDmgPct: 20,
    lightDmgPct: 20,
    masteryFlags: new Set(['phys_more_15']),
  });

  const bd = calculateSkillDamage({}, 'tornado_shot', st, ['elem_dmg_attacks', 'fcos'], 1);
  assert.equal(bd.base.phys, 0);
  close(bd.base.cold, 100);
  assert.equal(bd.base.fire, 0);
  assert.equal(bd.base.light, 0);
  assert.equal(bd.base.chaos, 0);

  // Additive inc pool: phys(50) + cold(30) + elem(20) = 100% -> 2.0x
  // More mults: phys_more_15 (1.15) * wed (1.34) * fcos (1.10)
  const expected = 100 * 2.0 * 1.15 * 1.34 * 1.10;
  close(bd.dmgMap.cold, expected);
  close(bd.totalDmg, expected);
  assert.equal(bd.dmgMap.phys, 0);
  assert.equal(bd.dominantElem, 'cold');
  assert.deepEqual(bd.appliedConversions, [{ from: 'phys', to: 'cold', pct: 100 }]);
});

test('Herald of Ash still adds Physical as Extra Fire when Tornado Shot is 100% converted to Cold', () => {
  const st = baseStats({
    conv: { physToCold: 100 },
    physAsExtraFire: 15,
    physDmgPct: 40,
    coldDmgPct: 50, // 30 cold + 20 elem
    fireDmgPct: 35, // 15 fire + 20 elem
    lightDmgPct: 20,
    elemDmgPct: 20,
    masteryFlags: new Set(['phys_more_15']),
  });

  const bd = calculateSkillDamage({}, 'tornado_shot', st, ['elem_dmg_attacks'], 1);
  assert.equal(bd.base.phys, 0);
  close(bd.base.cold, 100);
  close(bd.base.fire, 15);
  assert.equal(bd.dmgMap.phys, 0);

  // Cold portion has history {phys, cold}: inc = 40 + 30 + 20 = 90%, more = 1.15 * 1.34
  close(bd.dmgMap.cold, 100 * 1.90 * 1.15 * 1.34);
  // Fire portion from Herald of Ash has history {phys, fire}: inc = 40 + 15 + 20 = 75%, more = 1.15 * 1.34
  // Notice it does NOT inherit coldDmgPct (30%), only phys + fire + elem!
  close(bd.dmgMap.fire, 15 * 1.75 * 1.15 * 1.34);
  assert.deepEqual(bd.appliedConversions, [{ from: 'phys', to: 'cold', pct: 100 }]);
  assert.deepEqual(bd.appliedExtras, [{ from: 'phys', to: 'fire', pct: 15 }]);
});

test('End-to-end Ranger: mastery 40% Phys→Cold conversion with Herald of Ash keeps extra fire damage', () => {
  const hero = createNewSave('ranger');
  hero.equipped = {
    weapon: normalizeItem({ uid: 'w_bow', name: 'Test Bow', slot: 'weapon', weaponType: 'bow', rarity: 'normal', ilvl: 10, stats: { dmg: 100 } }),
    offhand: null, helm: null, chest: null, gloves: null, boots: null, belt: null, ring1: null, ring2: null, amulet: null,
  };
  const fangs = Object.values(PASSIVE_NODES).find(n => n.name === 'Fangs of Frost');
  const winter = Object.values(PASSIVE_NODES).find(n => n.name === 'Winter Spirit');
  const coldMastery = Object.values(PASSIVE_NODES).find(n => n.type === 'mastery' && n.masteryCat === 'cold');
  assert.ok(fangs && winter && coldMastery);

  hero.allocatedNodes = [fangs.id, winter.id, coldMastery.id];
  hero.allocatedMasteries = { [coldMastery.id]: 'cold_conv' };
  hero.unlockedAuras = { ...hero.unlockedAuras, herald_ash: 1 };
  hero.auraSlots = ['herald_ash', null, null, null, null];
  hero.activeAuras = ['herald_ash'];
  setState(hero);
  runtime.mode = 'map';

  const st = getPlayerStats();
  assert.equal(st.conv.physToCold,40);
  assert.ok(st.physAsExtraFire >= 15);

  const bd = computeSkillDamageBreakdown('tornado_shot', st, [], 1);
  assert.ok(bd.base.phys>0);
  const originalPhys = bd.base.phys / .6;
  close(bd.base.cold, originalPhys * (.4 + .2));
  close(bd.base.fire, originalPhys * (st.physAsExtraFire / 100));
  assert.ok(bd.appliedExtras.some(c => c.from === 'phys' && c.to === 'cold' && c.pct === 20));
  assert.ok(bd.dmgMap.fire > 0);
  assert.ok(bd.appliedConversions.some(c => c.from === 'phys' && c.to === 'cold' && c.pct === 40));
  assert.ok(bd.appliedExtras.some(c => c.from === 'phys' && c.to === 'fire' && c.pct === st.physAsExtraFire));
  assert.equal(bd.dmgMap[AILMENT_BASE].fire, bd.base.fire);
});

test('Multi-step chain (Phys→Light→Cold→Fire) retains history and isolates Herald of Ash', () => {
  const st = baseStats({
    conv: { physToCold: 100, coldToFire: 100 },
    physAsExtraFire: 20,
    physDmgPct: 10,
    coldDmgPct: 50, // 30 pure cold + 20 elem
    fireDmgPct: 45, // 25 pure fire + 20 elem
    lightDmgPct: 20,
    elemDmgPct: 20,
  });

  const bd = calculateSkillDamage({}, 'tornado_shot', st, [], 1);
  assert.equal(bd.base.phys, 0);
  assert.equal(bd.base.cold, 0);
  close(bd.base.fire, 120);

  // Converted portion {phys, cold, fire}: inc = 10 + 30 + 25 + 20 = 85% (elem counted ONCE!)
  const converted = 100 * 1.85;
  // Herald of Ash portion {phys, fire}: inc = 10 + 25 + 20 = 55% (no pure cold!)
  const extra = 20 * 1.55;
  close(bd.dmgMap.fire, converted + extra);
});

test('No double-dipping on unified Elemental Damage or multi-type more multipliers', () => {
  // Loreweave gives +20% fire, cold, light -> tracked as elemDmgPct = 20
  const hero = createNewSave('ranger');
  hero.equipped = {
    weapon: null, offhand: null, helm: null,
    chest: unique('loreweave'),
    gloves: null, boots: null, belt: null, ring1: null, ring2: null, amulet: null,
  };
  setState(hero);
  const lorSt = getPlayerStats();
  assert.equal(lorSt.elemDmgPct, 20);

  const st = baseStats({
    weapon: null,
    conv: { lightToCold: 100, coldToFire: 100 },
    physDmgPct: 0,
    elemDmgPct: 20,
    lightDmgPct: 20,
    coldDmgPct: 20,
    fireDmgPct: 20,
    omniMore: 10,
    masteryFlags: new Set(['elem_more_12']),
  });
  // Arc is 100% light base; converted Light -> Cold -> Fire
  const bd = calculateSkillDamage({}, 'arc', st, ['elemental_focus'], 1);
  assert.equal(bd.base.light, 0);
  assert.equal(bd.base.cold, 0);
  assert.ok(bd.base.fire > 0);
  const baseAmt = bd.base.fire;
  // elemDmgPct (20%), omniMore (10%), elem_more_12 (12%), elemental_focus (36%) each apply ONCE
  close(bd.dmgMap.fire, baseAmt * 1.20 * 1.10 * 1.12 * 1.36);

  // Vicious Projectiles ({ phys: 1.38, chaos: 1.38 }) applies ONCE to Phys -> Chaos
  const chaosSt = baseStats({
    conv: { physToCold: 100, elemToChaos: 100 },
    masteryFlags: new Set(['phys_more_15', 'chaos_more_14']),
  });
  const chaosBd = calculateSkillDamage({}, 'tornado_shot', chaosSt, ['vicious_proj'], 1);
  close(chaosBd.base.chaos, 100);
  close(chaosBd.dmgMap.chaos, 100 * 1.15 * 1.14 * 1.38);
});

test('Skill gem and support gem conversions take priority over gear/passive overconversion', () => {
  // 1) Lightning Arrow (50% Phys->Light) + 40% Phys->Fire + 25% Phys->Cold
  const la = calculateSkillDamage({}, 'lightning_arrow', baseStats({
    conv: { physToFire: 40, physToCold: 25 },
  }), [], 1);
  // Lv 1 Lightning Arrow has 150% weapon effectiveness -> 150 base phys
  close(la.base.light, 150 * 0.50);
  close(la.base.fire, 150 * (0.40 * 50 / 65));
  close(la.base.cold, 150 * (0.25 * 50 / 65));
  assert.equal(la.base.phys, 0);

  // 2) Glacial Cascade (100% Phys->Cold) + 100% Phys->Fire gear -> 100% Cold, 0% Fire
  const gc = calculateSkillDamage({}, 'glacial_cascade', baseStats({
    weapon: null,
    conv: { physToFire: 100 },
  }), [], 1);
  assert.ok(gc.base.cold > 0);
  assert.equal(gc.base.fire, 0);
  assert.equal(gc.base.phys, 0);

  // 3) Glacial Cascade (100% Phys->Cold) + Phys to Lightning support (50%) + 100% Phys->Fire gear
  // Skill gem sum = 150% -> scaled to 66.67% Cold, 33.33% Light; non-skill Fire = 0%
  const gcSupp = calculateSkillDamage({}, 'glacial_cascade', baseStats({
    weapon: null,
    conv: { physToFire: 100 },
  }), ['conv_p2l'], 1);
  const totalGc = gcSupp.base.cold + gcSupp.base.light;
  close(gcSupp.base.cold, totalGc * (100 / 150));
  close(gcSupp.base.light, totalGc * (50 / 150));
  assert.equal(gcSupp.base.fire, 0);
  assert.equal(gcSupp.base.phys, 0);

  // 4) Tornado Shot + Phys to Lightning support (50%) + 80% Phys->Cold passive -> 50% Light, 50% Cold
  const ts = calculateSkillDamage({}, 'tornado_shot', baseStats({
    conv: { physToCold: 80 },
  }), ['conv_p2l'], 1);
  close(ts.base.light, 50);
  close(ts.base.cold, 50);
  assert.equal(ts.base.phys, 0);
});

test('Multi-stage Non-Chaos as Extra Chaos and Dream jewels scale across conversion chains', () => {
  // 100 Phys -> 100 Light -> 100 Cold -> 100 Fire with 20% Non-Chaos as Extra Chaos
  // Stages: phys (+20 chaos {phys,chaos}), light (+20 chaos {phys,light,chaos}),
  //         cold (+20 chaos {phys,light,cold,chaos}), fire (+20 chaos {phys,light,cold,fire,chaos})
  const st = baseStats({
    conv: { physToLight: 100, lightToCold: 100, coldToFire: 100 },
    seqNonChaosAsChaos: 20,
    physDmgPct: 10,
    lightDmgPct: 20,
    coldDmgPct: 30,
    fireDmgPct: 40,
    chaosDmgPct: 50,
  });
  const bd = calculateSkillDamage({}, 'tornado_shot', st, [], 1);
  close(bd.base.fire, 100);
  close(bd.base.chaos, 80);

  // Fire {phys,light,cold,fire}: 10+20+30+40 = 100% inc -> 2.0x
  close(bd.dmgMap.fire, 100 * 2.0);
  // Chaos buckets:
  //   {phys,chaos}: 10+50 = 60% -> 1.6x * 20 = 32
  //   {phys,light,chaos}: 10+20+50 = 80% -> 1.8x * 20 = 36
  //   {phys,light,cold,chaos}: 10+20+30+50 = 110% -> 2.1x * 20 = 42
  //   {phys,light,cold,fire,chaos}: 10+20+30+40+50 = 150% -> 2.5x * 20 = 50
  close(bd.dmgMap.chaos, 32 + 36 + 42 + 50);

  // Green Dream (coldAsChaos) triggers on Phys converted to Cold and scales with Phys + Cold + Chaos
  const gd = calculateSkillDamage({}, 'tornado_shot', baseStats({
    conv: { physToCold: 100 },
    gear: { coldAsChaos: 10 },
    physDmgPct: 20,
    coldDmgPct: 30,
    chaosDmgPct: 40,
  }), [], 1);
  close(gd.base.cold, 100);
  close(gd.base.chaos, 10);
  close(gd.dmgMap.cold, 100 * 1.50);
  close(gd.dmgMap.chaos, 10 * 1.90);
});

test('Restrictions (Brutality, Starforge+Original Sin, Voidforge) and DoTs respect PoE conversion rules', () => {
  // Brutality blocks 100%-converted Tornado Shot
  const brut = calculateSkillDamage({}, 'tornado_shot', baseStats({
    conv: { physToCold: 100 },
    physAsExtraFire: 15,
  }), ['brutality'], 1);
  assert.equal(brut.brutalityBlocked, true);
  assert.equal(brut.totalDmg, 0);

  // Starforge + Original Sin + 100% Phys->Cold converts to Chaos before noElements zeroes elements
  const sfOs = calculateSkillDamage({}, 'tornado_shot', baseStats({
    conv: { physToCold: 100 },
    uniques: new Set(['starforge', 'original_sin']),
  }), [], 1);
  close(sfOs.base.chaos, 100);
  assert.equal(sfOs.base.phys + sfOs.base.fire + sfOs.base.cold + sfOs.base.light, 0);

  // Voidforge attack damage inherits physDmgPct scaling
  const vfBase = calculateSkillDamage({}, 'tornado_shot', baseStats({
    uniques: new Set(['voidforge']),
    physDmgPct: 0,
  }), [], 1, { forTooltip: true });
  const vfBoost = calculateSkillDamage({}, 'tornado_shot', baseStats({
    uniques: new Set(['voidforge']),
    physDmgPct: 100,
  }), [], 1, { forTooltip: true });
  assert.equal(vfBoost.base.phys + vfBoost.base.chaos, 0);
  close(vfBoost.totalDmg, vfBase.totalDmg * 2);

  // Pure DoTs ignore conversion and extra damage
  for (const id of ['righteous_fire', 'flame_wall', 'wintertide_brand']) {
    const dotBd = calculateSkillDamage({ maxHp: 1000, maxEs: 0 }, id, baseStats({
      conv: { physToCold: 100, coldToFire: 100, elemToChaos: 100 },
      physAsExtraFire: 50,
      seqNonChaosAsChaos: 50,
    }), [], 1);
    assert.deepEqual(dotBd.appliedConversions, [], id);
    assert.deepEqual(dotBd.appliedExtras, [], id);
  }
});

test('Damage pipeline worker snapshot includes elemDmgPct and matches direct calculation', t => {
  t.mock.method(Math, 'random', () => 0.5);
  const hero = createNewSave('elementalist');
  hero.equipped = {
    weapon: null, offhand: null, helm: null,
    chest: unique('loreweave'),
    gloves: null, boots: null, belt: null, ring1: null, ring2: null, amulet: null,
  };
  hero.unlockedAuras = { ...hero.unlockedAuras, herald_ash: 1 };
  hero.auraSlots = ['herald_ash', null, null, null, null];
  hero.activeAuras = ['herald_ash'];
  const fangs = PASSIVE_NODES[55993];
  hero.allocatedNodes = [fangs.id];
  setState(hero);
  runtime.mode = 'map';

  const id = 'glacial_cascade';
  hero.hotbar[0] = id;
  hero.unlockedSkills[id] = 1;
  const st = getPlayerStats();
  assert.equal(st.elemDmgPct, 32);
  assert.ok(st.physAsExtraFire >= 15);

  prepareDamage(st, 1 / 30);
  const cast = workers.Damage.messages[0].input.skills.casts.find(c => c.id === id);
  assert.ok(cast);
  workers.Damage.reply(calculateDamage);

  const direct = computeSkillDamageBreakdown(id, st, cast.supports, cast.level);
  const ready = castDamage(id, st, cast.supports, cast.level);
  assert.deepEqual(ready, direct);
});

test('Hrimsorrow converts 100% of physical damage to cold for new, saved, attack, and spell setups (unless bricked)', () => {
  const hero = createNewSave('ranger');
  hero.equipped = {
    weapon: normalizeItem({ uid: 'w_bow', name: 'Test Bow', slot: 'weapon', weaponType: 'bow', rarity: 'normal', ilvl: 10, stats: { dmg: 100 } }),
    offhand: null, helm: null, chest: null,
    gloves: unique('hrym_sorrow'),
    boots: null, belt: null, ring1: null, ring2: null, amulet: null,
  };
  setState(hero);
  runtime.mode = 'map';

  const assertFullColdConversion = (label) => {
    const st = getPlayerStats();
    assert.equal(st.conv.physToCold, 100, label);
    for (const skillId of ['tornado_shot', 'ethereal_knives']) {
      const bd = computeSkillDamageBreakdown(skillId, st, [], 1, { forTooltip: true });
      assert.equal(bd.base.phys, 0, `${label} ${skillId} base.phys`);
      assert.equal(bd.dmgMap.phys, 0, `${label} ${skillId} dmgMap.phys`);
      assert.ok(bd.dmgMap.cold > 0, `${label} ${skillId} dmgMap.cold`);
      assert.ok(bd.appliedConversions.some(c => c.from === 'phys' && c.to === 'cold' && c.pct === 100), `${label} ${skillId} appliedConversions`);
    }
  };

  assertFullColdConversion('fresh drop');

  // Legacy saved Hrimsorrow gloves only carry the base numeric stats.
  hero.equipped.gloves.stats = { eva: 110, coldRes: 25, coldAttack: 15 };
  assertFullColdConversion('legacy save');

  // Bricked Hrimsorrow gloves must not grant the conversion.
  hero.equipped.gloves.bricked = true;
  assert.equal(getPlayerStats().conv.physToCold, 0);
});
