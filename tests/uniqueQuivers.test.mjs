import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true }
});
after(() => server.close());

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

const load = path => server.ssrLoadModule('/src/' + path + '.ts');
const { createNewSave } = await load('state/save');
const { runtime, setState } = await load('state/store');
const { UNIQUES, UNIQUE_FLAVOR } = await load('data/uniques');
const { fitsOffhand, uniqueOffhands } = await load('data/weapons');
const { normalizeItem, getItemIconHtml } = await load('state/items');
const { getPlayerStats, computeSkillDamageBreakdown } = await load('state/stats');
const { buildCodexPreviewItem } = await load('ui/modals/codexModal');
const { applyDamage, damagePlayer } = await load('engine/combat');
const { rebuildSpatial } = await load('engine/spatial');
const { PASSIVE_NODES } = await load('data/passiveTree');

const QUIVER_IDS = [
  'voidfletcher', 'rigwalds_quills', 'signal_fire', 'soul_strike', 'drillneck',
  'skirmish', 'hyrri_bite', 'maloney_mech', 'rearguard', 'asphyxia_wrath',
  'blackgleam', 'cragfall', 'saemus_gift', 'scorned_quiver', 'widowhail_q'
];

function setupBowRanger(quiverId = null) {
  const hero = createNewSave('ranger');
  hero.equipped = {
    weapon: normalizeItem({ uid: 'w_bow', name: 'Test Bow', slot: 'weapon', weaponType: 'bow', rarity: 'normal', ilvl: 10, stats: { dmg: 100 } }),
    offhand: quiverId ? buildCodexPreviewItem(UNIQUES.find(u => u.id === quiverId)) : null,
    helm: null, chest: null, gloves: null, boots: null, belt: null, ring1: null, ring2: null, amulet: null
  };
  if (hero.equipped.offhand) normalizeItem(hero.equipped.offhand);
  setState(hero);
  Object.assign(runtime, {
    mode: 'map',
    monsterLevel: 10,
    mapW: 50,
    mapH: 50,
    grid: new Uint8Array(2500).fill(1),
    enemies: [],
    effects: [],
    enemyProjs: [],
    projectiles: [],
    groundLoot: [],
    floaters: [],
  });
  Object.assign(runtime.player, { hp: 1000, maxHp: 1000, es: 500, maxEs: 500, mp: 500, maxMp: 500, x: 100, y: 100, esDelay: 0, recentHitTimer: 0 });
  return hero;
}

test("Asphyxia's Wrath and Cold Mastery each convert 40% of Tornado Shot's physical damage", () => {
  const hero = setupBowRanger('asphyxia_wrath');
  assert.equal(getPlayerStats().conv.physToCold, 40);

  // Existing saves stored a zero fire stat and no cold conversion on the quiver.
  hero.equipped.offhand.stats = { coldAttack: 18, coldRes: 30, convPhysToFire: 0 };
  const mastery = Object.values(PASSIVE_NODES).find(n => n.type === 'mastery' && n.masteryCat === 'cold');
  hero.allocatedNodes = [mastery.id];
  hero.allocatedMasteries = { [mastery.id]: 'cold_conv' };
  const shot = () => computeSkillDamageBreakdown('tornado_shot', getPlayerStats(), [], 1);
  const combined = shot();
  assert.ok(combined.appliedConversions.some(c => c.from === 'phys' && c.to === 'cold' && c.pct === 80));

  hero.equipped.offhand = null;
  const masteryOnly = shot();
  assert.equal(getPlayerStats().conv.physToCold, 40);
  assert.ok(masteryOnly.base.phys > 0);
  assert.ok(Math.abs(combined.base.phys * 3 - masteryOnly.base.phys) < 1e-6);
});

test('unique quivers have flavor, quiver offhandType, bow-only equip rules, and quiver artwork', () => {
  const bow = normalizeItem({ slot: 'weapon', weaponType: 'bow', rarity: 'normal', ilvl: 1, stats: {} });
  const sword = normalizeItem({ slot: 'weapon', weaponType: 'sword_1h', rarity: 'normal', ilvl: 1, stats: {} });
  const staff = normalizeItem({ slot: 'weapon', weaponType: 'staff_2h', rarity: 'normal', ilvl: 1, stats: {} });

  for (const id of QUIVER_IDS) {
    const u = UNIQUES.find(x => x.id === id);
    assert.ok(u, id);
    assert.equal(u.slot, 'offhand', id);
    assert.equal(uniqueOffhands[id], 'quiver', id);
    assert.ok(UNIQUE_FLAVOR[u.fx], id);

    const preview = buildCodexPreviewItem(u);
    assert.equal(preview.offhandType, 'quiver', id);
    assert.match(getItemIconHtml(preview), /quiver\.webp/, id);

    const legacy = normalizeItem({
      uid: 'leg_' + id, name: u.name, slot: 'offhand', rarity: 'unique', utier: u.utier, ilvl: 20, fx: u.fx, stats: {}
    });
    assert.equal(legacy.offhandType, 'quiver', id);
    assert.deepEqual(legacy.tags, [], id);
    assert.equal(fitsOffhand('ranger', bow, legacy), true, id);
    assert.equal(fitsOffhand('ranger', sword, legacy), id === 'skirmish', id);
    assert.equal(fitsOffhand('ranger', staff, legacy), false, id);
  }
});

test('Voidfletcher adds +1 projectile, +15% proj speed, and triggers Void Burst AoE on bow hits', t => {
  setupBowRanger('voidfletcher');
  const st = getPlayerStats();
  assert.equal(st.extraProj, 1);
  assert.equal(st.gear.projectileSpeed, 15);

  const primary = { id: 1, hp: 10000, maxHp: 10000, x: 200, y: 200, r: 14, es: 0, dead: false };
  const nearby = { id: 2, hp: 10000, maxHp: 10000, x: 230, y: 200, r: 14, es: 0, dead: false };
  runtime.enemies = [primary, nearby];
  rebuildSpatial();

  t.mock.method(Math, 'random', () => 0.1);
  applyDamage(primary, 100, 'phys', [], 'split_arrow');

  assert.ok(runtime.effects.some(ef => ef.type === 'nova' && ef.color === '#a855f7'));
  assert.ok(nearby.hp < nearby.maxHp);
  applyDamage(primary, 100, 'phys', [], 'split_arrow');
  assert.equal(runtime.effects.filter(ef => ef.color === '#a855f7').length, 1);
});

test("Rigwald's Quills grants Fork, projectile damage, projectile speed, and fire resistance", () => {
  setupBowRanger('rigwalds_quills');
  const st = getPlayerStats();
  assert.ok(st.projFork >= 1);
  assert.equal(st.gear.projectileDamage, 30);
  assert.equal(st.gear.projectileSpeed, 15);
  assert.equal(st.gear.fireRes, 25);
});

test('The Signal Fire converts 50% phys to fire and adds 20% phys as extra fire', () => {
  setupBowRanger('signal_fire');
  const st = getPlayerStats();
  assert.ok(st.conv.physToFire >= 50);
  assert.ok(st.physAsExtraFire >= 20);

  const bd = computeSkillDamageBreakdown('split_arrow', st, []);
  assert.ok(bd.dmgMap.fire > 0);
});

test('Soul Strike boosts ES recharge rate by 40% and lowers ES recharge delay to 1.5s (uninterrupted active recharge with Wicked Ward)', () => {
  setupBowRanger(null);
  const base = getPlayerStats();

  const hero = setupBowRanger('soul_strike');
  const st = getPlayerStats();
  assert.ok(Math.abs((st.esRechargeMult - base.esRechargeMult) - 0.40) < 1e-8);

  runtime.player.esDelay = 0;
  damagePlayer(10, false, { bypassMitigation: true });
  assert.equal(runtime.player.esDelay, 1.5);

  const wwNode = Object.values(PASSIVE_NODES).find(n => n.stats?.keystone === 'wicked_ward');
  assert.ok(wwNode);
  hero.allocatedNodes = [wwNode.id];
  const ww = getPlayerStats();
  assert.ok(ww.keystones.has('wicked_ward'));
  runtime.player.esDelay = 0;
  damagePlayer(10, false, { bypassMitigation: true });
  assert.equal(runtime.player.esDelay, runtime.player.es<runtime.player.maxEs?0:1.0);
});

test('Drillneck grants +1 pierce and +15% more damage on piercing bow hits', t => {
  setupBowRanger(null);
  const baseSt = getPlayerStats();
  const baseBd = computeSkillDamageBreakdown('split_arrow', baseSt, []);
  t.mock.method(Math, 'random', () => 0.5);
  const hit = () => {
    const e = { id: 1, hp: 100000, maxHp: 100000, x: 200, y: 200, es: 0, dead: false };
    applyDamage(e, 100, 'phys', [], 'split_arrow');
    return e.maxHp - e.hp;
  };
  const baseHit = hit();

  const hero = setupBowRanger('drillneck');
  const st = getPlayerStats();
  assert.equal(st.seqProjPierce, 1);

  // Neutralize flat dmg/bowDamage differences to isolate the exact 1.15x more multiplier in both breakdown & combat.
  const withoutDrillneck = { ...st, uniques: new Set() };
  const bdNoFx = computeSkillDamageBreakdown('split_arrow', withoutDrillneck, [], 1, { forTooltip: true });
  const bdWithFx = computeSkillDamageBreakdown('split_arrow', st, [], 1, { forTooltip: true });
  assert.ok(Math.abs(bdWithFx.totalDmg / bdNoFx.totalDmg - 1.15) < 0.01);

  hero.equipped.offhand.stats = { pierce: 1 };
  const drillHit = hit();
  assert.ok(baseBd.totalDmg > 0);
  assert.ok(Math.abs(drillHit / baseHit - 1.15) < 1e-6);
});
