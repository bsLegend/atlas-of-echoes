import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, setup, r, getPlayerStats } from './brandTotemFixture.mjs';

const { update } = await load('engine/update');
const { CLASSES } = await load('data/classes');
const { computeSkillCastParams } = await load('state/stats');

function hold(first, second) {
  const hero = setup();
  Object.assign(hero.equipped.weapon, { weaponType:'axe_2h', handedness:'2h' });
  hero.skillSockets = {}; hero.skillSupports = {};
  hero.unlockedSkills = { [first]:20, [second]:20 };
  hero.hotbar = [first, null, null, null, null, second];
  Object.assign(r, { skillCdMax:{}, skillCharges:{}, skillChargeMax:{}, manaWaiting:null });
  r.mouse.right = true;
  r.keys = { Space:true };
  return hero;
}

function run(ids, ticks, drain) {
  const casts = Object.fromEntries(ids.map(id => [id, 0]));
  let waited = false;
  for (let i = 0; i < ticks; i++) {
    drain?.();
    const before = ids.map(id => r.skillCds[id] || 0);
    update(1/30);
    ids.forEach((id, n) => { if ((r.skillCds[id] || 0) > before[n]) casts[id]++; });
    waited ||= !!r.manaWaiting;
  }
  return { casts, waited };
}

const ids = ['tectonic_slam', 'consecrated_nova'];

test('held skills take turns when mana regeneration cannot pay for both', () => {
  hold(...ids);
  const st = getPlayerStats();
  const cost = id => computeSkillCastParams(id, st, [], 20).manaCost;
  // Put the cheaper skill first, where it used to spend all recovered mana.
  const order = [...ids].sort((a, b) => cost(a) - cost(b));
  hold(...order);
  r.player.mp = 0;
  // Recover slowly enough that neither skill can be used on cooldown.
  const { casts, waited } = run(order, 900, () => { r.player.mp = Math.max(0, r.player.mp - .25); });
  assert.ok(waited);
  assert.ok(casts[order[0]] > 2 && casts[order[1]] > 2, JSON.stringify(casts));
  assert.ok(Math.abs(casts[order[0]] - casts[order[1]]) <= 1, JSON.stringify(casts));
});

test('held skills never wait on each other while mana is available', () => {
  hold(...ids);
  const { casts, waited } = run(ids, 150, () => { r.player.mp = 1e6; });
  assert.equal(waited, false);
  assert.ok(casts.tectonic_slam > 2 && casts.consecrated_nova > 2);
});

test('releasing the waiting skill frees the others', () => {
  hold(...ids);
  r.manaWaiting = 'consecrated_nova';
  r.keys = {};
  update(1/30);
  assert.equal(r.manaWaiting, null);
  assert.ok(r.skillCds.tectonic_slam > 0);
});

test('a skill that costs more than the whole mana pool never blocks the others', () => {
  const hero = hold(...ids);
  const costly = 'consecrated_nova';
  hero.skillSockets = { [costly]:5 };
  hero.skillSupports = { [costly]:['crystalfall', 'fissure', 'greater_multistrike', 'shockwave', 'ruthless'] };
  const mana = CLASSES.duelist.mp;
  CLASSES.duelist.mp = 25;
  try {
    const st = getPlayerStats();
    const cost = id => computeSkillCastParams(id, st, hero.skillSupports[id] || [], 20).manaCost;
    const pool = st.effectiveMaxMp;
    assert.ok(cost(ids[0]) <= pool && cost(costly) > pool, `${cost(ids[0])} ${pool} ${cost(costly)}`);
    r.manaWaiting = costly;
    const { casts } = run(ids, 90, () => { r.player.mp = pool; });
    assert.notEqual(r.manaWaiting, costly);
    assert.ok(casts.tectonic_slam > 1);
    assert.equal(casts[costly], 0);
  } finally { CLASSES.duelist.mp = mana; }
});
