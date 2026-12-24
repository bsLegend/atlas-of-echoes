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
const { getPlayerStats, chargeDuration } = await server.ssrLoadModule('/src/state/stats.ts');
const { applyDamage, castSkill, damagePlayer, gainCharge } = await server.ssrLoadModule('/src/engine/combat.ts');
const { calculateSkillDamage } = await server.ssrLoadModule('/src/engine/skillDamage.ts');
const { tickPassives } = await server.ssrLoadModule('/src/engine/passiveCombat.ts');
const { mark, remaining, resetPassiveEvents } = await server.ssrLoadModule('/src/engine/passiveEvents.ts');
const { tickChargeUniques } = await server.ssrLoadModule('/src/engine/update.ts');
const { UNIQUES } = await server.ssrLoadModule('/src/data/uniques.ts');

const p = runtime.player;
const charges = (end = 0, frenzy = 0, power = 0) => {
  p.charges = { end, endT:end && 9, frenzy, frenzyT:frenzy && 9, power, powerT:power && 9 };
  p.chargeGenCd = 0;
};
const ring = (stats) => ({ ring1:{ id:'ring', slot:'ring1', stats } });
// Only the effect is equipped, so rolled stats cannot hide a missing effect.
function worn(id, weaponType = 'mace_1h') {
  const u = UNIQUES.find(u => u.id === id);
  assert.ok(u, id);
  const weapon = u.slot === 'weapon' ? { weaponType, handedness:'1h', physMin:5, physMax:9, aps:1.2, baseCrit:7 } : {};
  return { [u.slot]:{ id, name:u.name, slot:u.slot, rarity:'unique', fx:u.fx, itemLevel:80, stats:{}, ...weapon } };
}
function setup(equipped = {}, { nodes = [], masteries = {} } = {}) {
  const save = createNewSave('ranger');
  Object.assign(save, { equipped, allocatedNodes:nodes, allocatedMasteries:masteries, activeAuras:[], auraSlots:[], hotbar:[] });
  setState(save);
  Object.assign(runtime, { activeShrines:{}, auras:{}, leagues:{ breaches:[], abysses:[], rituals:[], legions:[], expeditions:[], afterlights:[], outlaws:[] }, floaters:[], effects:[], hazards:[], enemies:[], totems:[], brands:[],
    projectiles:[], enemyProjectiles:[], damageLog:[], skillCds:{}, skillCdMax:{}, mode:'map', paused:false, modalOpen:null,
    mapW:40, mapH:40, grid:new Uint8Array(1600).fill(1), explored:new Uint8Array(1600), mapStats:{}, mapTier:1, monsterLevel:5 });
  resetPassiveEvents();
  charges();
  Object.assign(p, { siphonCharges:0, siphonT:0, recentHitTimer:0, x:400, y:400 });
  const st = getPlayerStats();
  Object.assign(p, { maxHp:st.maxHp, hp:st.maxHp, maxEs:st.maxEs, es:st.maxEs, maxMp:st.maxMp, mp:st.maxMp });
  return st;
}
function gain(id, end, frenzy, power, read) {
  setup(worn(id));
  const before = read(getPlayerStats());
  charges(end, frenzy, power);
  const active = read(getPlayerStats());
  setup();
  const plainBefore = read(getPlayerStats());
  charges(end, frenzy, power);
  return +(active - before - (read(getPlayerStats()) - plainBefore)).toFixed(6);
}
const enemy = (extra = {}) => ({ id:1, x:460, y:400, r:10, hp:1e9, maxHp:1e9, rarity:'normal', res:{}, name:'Target', ailments:null, ...extra });
function withRandom(value, run) {
  const random = Math.random;
  Math.random = () => value;
  try { return run(); } finally { Math.random = random; }
}
const hit = (roll, skill = 'whirlwind', dmg = 10, elem = 'phys', target = enemy(), opts = {}) =>
  withRandom(roll, () => { applyDamage(target, dmg, elem, [], skill, false, false, null, opts); return target; });
const M = 4707; // Charge Mastery

test('charge uniques scale with charges', () => {
  assert.equal(gain('shimmeron', 0, 0, 3, st => st.critMulti), 36);
  assert.equal(gain('nebuloch', 3, 0, 0, st => st.chaosRes), 3);
  assert.equal(gain('nebuloch', 3, 0, 0, st => st.physAsExtraFire), 30);
  assert.equal(gain('restless_ward', 3, 0, 0, st => st.hpRegen), 60);
  assert.ok(gain('restless_ward', 0, 3, 0, st => st.speed) > 0);
  assert.equal(gain('veruso', 3, 0, 0, st => st.gear.meleeDamage || 0), 12);
});

test('maximum Frenzy uniques need full charges', () => {
  for (const [id, read, bonus] of [['snakebite', st => st.poisonChance, 60], ['touch_anguish', st => st.projChain, 1]]) {
    assert.equal(gain(id, 0, 2, 0, read), 0);
    assert.equal(gain(id, 0, 3, 0, read), bonus);
  }
});

test('Anathema uses maximum Power Charges and Victario adds charge chances', () => {
  assert.equal(setup({ ...worn('anathema'), ring2:{ id:'r2', slot:'ring2', stats:{ maxPower:1 } } }).curseLimit, 4);
  assert.equal(setup().curseLimit, 1);
  const st = setup(worn('victario_charity'));
  assert.deepEqual([st.frenzyOnHit, st.powerOnKill], [5, 10]);
});

test('Terminus Est grants Frenzy on crits only', () => {
  setup(worn('terminus_est'));
  hit(0);
  assert.equal(p.charges.frenzy, 1);
  charges();
  hit(.99);
  assert.equal(p.charges.frenzy, 0);
});

test("Oro's Sacrifice grants Frenzy when an attack ignites", () => {
  setup({ ...worn('oro_sacrifice'), ...ring({ igniteChance:100 }) });
  assert.ok(hit(.5, 'whirlwind', 1e8, 'fire').ailments.instances.some(i => i.type === 'ignite'));
  assert.equal(p.charges.frenzy, 1);
  charges();
  hit(.5, 'fireball', 1e8, 'fire');
  assert.equal(p.charges.frenzy, 0);
});

test("Hegemony's Era can grant Power on knockback", () => {
  setup(worn('hegemony_era'));
  hit(.05, 'whirlwind', 10, 'phys', enemy(), { isRuthless:true });
  assert.equal(p.charges.power, 1);
  charges();
  hit(.05);
  assert.equal(p.charges.power, 0);
  hit(.5, 'whirlwind', 10, 'phys', enemy(), { isRuthless:true });
  assert.equal(p.charges.power, 0);
});

test('Tulfall trades full Power Charges for one Frenzy Charge', () => {
  const st = setup(worn('tulfall'));
  for (let i = 1; i < st.maxPower; i++) gainCharge('power', 1, st);
  assert.deepEqual([p.charges.power, p.charges.frenzy], [st.maxPower - 1, 0]);
  gainCharge('power', 1, st);
  assert.deepEqual([p.charges.power, p.charges.frenzy], [0, 1]);
});

test("Daresso's Defiance spends Endurance Charges for Onslaught when hit", () => {
  setup(worn('daresso_def'));
  const calm = getPlayerStats();
  withRandom(.99, () => damagePlayer(1, false, { dmgType:'phys' }));
  assert.equal(remaining('onslaught'), 0);
  charges(3);
  withRandom(.99, () => damagePlayer(1, false, { dmgType:'phys' }));
  assert.equal(p.charges.end, 0);
  assert.ok(remaining('onslaught') > 4.9);
  const fast = getPlayerStats();
  assert.equal(fast.atkSpd - calm.atkSpd, 15);
  assert.ok(fast.speed > calm.speed);
});

test('Disintegrator builds Siphoning Charges on skill use and they add damage', () => {
  setup(worn('disintegrator', 'staff_2h'));
  p.mp = 1e6;
  for (let i = 0; i < 8; i++) { runtime.skillCds = {}; p.mp = 1e6; castSkill('fireball', 600, 400); }
  assert.equal(p.siphonCharges, 6);
  const damage = () => calculateSkillDamage(p, 'fireball', getPlayerStats(), [], 1, { weaponRoll:.5 }).totalDmg;
  const full = damage();
  p.siphonCharges = 0;
  assert.ok(full > damage());
});

test('charge uniques damage the player each second', () => {
  const lost = (id, prepare) => {
    setup(worn(id));
    prepare();
    runtime.damageLog = [];
    tickChargeUniques(getPlayerStats(), .05);
    return runtime.damageLog.filter(d => d.source.toLowerCase() === id).reduce((n, d) => n + d.rawDmg, 0) / (.05 * (p.maxHp + p.maxEs));
  };
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);
  near(lost('nebuloch', () => charges(3)), .09);
  near(lost('shimmeron', () => charges(0, 0, 3)), 0);
  near(lost('shimmeron', () => { charges(0, 0, 3); mark('crit'); }), .09);
  near(lost('disintegrator', () => { p.siphonCharges = 6; p.siphonT = 4; }), .03);
});

test('End on Hit mastery works on hits while when-hit passives do not', () => {
  setup({}, { nodes:[M], masteries:{ [M]:'chg_end' } });
  hit(.1);
  assert.equal(p.charges.end, 1);
  // Kaom's Roots removes evasion, so every monster hit lands.
  setup(worn('kaoms_roots'), { nodes:[64882] });
  charges(2);
  hit(.05);
  assert.equal(p.charges.end, 2);
  withRandom(.05, () => damagePlayer(1, false, { dmgType:'phys' }));
  assert.equal(p.charges.end, 3);
});

test('the lowest-charge mastery skips full types and needs combat', () => {
  setup(ring({ maxFrenzy:2, maxPower:2 }), { nodes:[M], masteries:{ [M]:'charge_new0' } });
  const tick = () => tickPassives(3, getPlayerStats(), gainCharge);
  tick();
  assert.deepEqual([p.charges.end, p.charges.frenzy, p.charges.power], [0, 0, 0]);
  mark('combat', 1e6);
  for (let i = 0; i < 13; i++) tick();
  assert.deepEqual([p.charges.end, p.charges.frenzy, p.charges.power], [3, 5, 5]);
  p.charges.powerT = 1;
  tick();
  assert.equal(p.charges.powerT, 10);
});

test('Master Fletcher follows the Frenzy cap from Badge of Brotherhood', () => {
  const arrow = (stats, frenzy) => {
    setup({ amulet:{ id:'badge', fx:'badge', slot:'amulet', stats:{} }, ...ring(stats) }, { nodes:[51881] });
    charges(0, frenzy);
    return getPlayerStats().gear.arrow || 0;
  };
  assert.deepEqual([arrow({ maxPower:2 }, 3), arrow({ maxPower:2 }, 5), arrow({ maxFrenzy:2 }, 3)], [0, 1, 1]);
});

test('charge duration includes its passive bonuses', () => {
  const st = setup({}, { nodes:[38508] });
  assert.deepEqual(['end', 'frenzy'].map(type => +chargeDuration(st, type).toFixed(2)), [11.8, 10]);
  gainCharge('end', 1, st);
  assert.equal(+p.charges.endT.toFixed(2), 11.8);
});
