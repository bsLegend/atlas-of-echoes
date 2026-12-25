import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, setup, r, enemy, castSkill, applyDamage, killEnemy } from './brandTotemFixture.mjs';

let raw = null;
globalThis.Image = class {};
globalThis.Path2D = class { moveTo() {} lineTo() {} closePath() {} arc() {} };
globalThis.localStorage = { getItem: key => /prefs/i.test(key) ? null : raw, setItem: (key, value) => { if (!/prefs/i.test(key)) raw = value; }, removeItem() {} };
const { update } = await load('engine/update');
const { SKILLS } = await load('data/skills');
const { rebuildSpatial } = await load('engine/spatial');
const { calculateSkillDamage } = await load('engine/skillDamage');
const { counters } = await load('engine/passiveEvents');
const { spread } = await load('engine/ailments');
const { createEnemyAiFields } = await load('data/enemyArchetypes');
const { skillAtLevel } = await load('data/skillLevels');
const { getPlayerStats } = await load('state/stats');
const { dropLootAt } = await load('engine/loot');
const { ASCENDANCIES } = await load('data/ascendancies');
const save = await load('state/save');
const store = await load('state/store');
const atlas = await load('ui/modals/atlasModal');
const gacha = await load('ui/modals/gachaModal');

const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), a + ' vs ' + b);
const tick = (n, dt = 1/60) => { for (let i = 0; i < n; i++) update(dt); };

const notable = id => Object.values(ASCENDANCIES).flatMap(a => a.nodes).find(n => n.id === String(id));
function arm(id, supports = [], node = null, allocated = !!node) {
  const hero = setup();
  Object.assign(r, { shrines:[], strongboxes:[], skillCds:{}, movementGlobalCooldown:0, mapStats:{} });
  hero.equipped.weapon.weaponType = SKILLS[id].requiredWeaponTypes?.[0] || 'wand_1h';
  hero.unlockedSkills[id] = 1;
  hero.hotbar = [id];
  hero.skillSockets[id] = 5;
  hero.skillSupports[id] = supports;
  hero.ascendancyId = node ? notable(node).ascendancyId : null;
  hero.allocatedAscendancyNodes = allocated ? [String(node)] : [];
  Object.assign(r.player, { mp:1e6, maxMp:1e6, traumaStacks:0 });
  return hero;
}
const tough = (x, y = 200) => Object.assign(enemy(x, y), { hp:1e9, maxHp:1e9 });
const lost = list => list.map(e => e.maxHp - e.hp);
const sum = list => list.reduce((a, b) => a + b, 0);
const splashes = () => r.effects.filter(ef => ef.type === 'nova' && ef.color === '#f87171');

for (const id of ['bone_shatter', 'flicker_leap', 'flicker']) {
  test('Melee Splash hits each other enemy once per strike: ' + id, t => {
    t.mock.method(Math, 'random', () => .5);
    for (const count of [1, 8, 16]) {
      const strike = supports => {
        arm(id, supports);
        // The front enemy is the one Flicker jumps to and the closest to the center.
        const pack = Array.from({ length:count }, (_, i) => tough(265 + i % 4 * 6, 200 + (Math.floor(i / 4) * 6)));
        castSkill(id, 265, 200);
        return { damage:lost(pack), pack };
      };
      const plain = strike([]).damage, { damage, pack } = strike(['melee_splash']);
      assert.equal(splashes().length, 1);
      const [at] = splashes(), primary = pack.findIndex(e => e.x === at.x && e.y === at.y);
      assert.ok(primary >= 0);
      if (id !== 'bone_shatter') assert.equal(primary, 0);
      const full = id === 'flicker_leap' ? plain[0] / 1.65 : plain[0];
      damage.forEach((d, i) => near(d - plain[i], i === primary ? 0 : .85 * full));
      near(sum(damage) - sum(plain), .85 * full * (count - 1));
    }
  });
}

test('Multistrike repeats splash once each, projectiles and pulses never do', t => {
  t.mock.method(Math, 'random', () => .5);
  arm('bone_shatter', ['melee_splash', 'multistrike']);
  for (let i = 0; i < 4; i++) tough(265 + i * 6);
  castSkill('bone_shatter', 265, 200);
  let seen = new Set(splashes());
  for (let i = 0; i < 240; i++) { tick(1); splashes().forEach(ef => seen.add(ef)); }
  assert.equal(seen.size, 3);

  arm('molten_strike', ['melee_splash']);
  tough(265); tough(285);
  castSkill('molten_strike', 265, 200);
  seen = new Set(splashes());
  for (let i = 0; i < 60; i++) { tick(1); splashes().forEach(ef => seen.add(ef)); }
  assert.equal(seen.size, 1);

  // Stunning hits pulse, but the pulses do not splash.
  arm('bone_shatter', ['melee_splash']);
  for (let i = 0; i < 6; i++) Object.assign(enemy(265 + i * 6), { hp:3000, maxHp:3000 });
  castSkill('bone_shatter', 265, 200);
  assert.equal(splashes().length, 1);
});

test('Double Strike splashes with each of its two strikes', t => {
  t.mock.method(Math, 'random', () => .5);
  arm('double_strike', ['melee_splash']);
  const [a, b] = [tough(265), tough(300)];
  castSkill('double_strike', 265, 200);
  const first = b.maxHp - b.hp;
  assert.ok(first > 0);
  near(first, .85 * (a.maxHp - a.hp));
  b.ailments = undefined;
  tick(8);
  assert.ok(b.maxHp - b.hp >= 2 * first - 1);
});

test('linked supports also restrict damage added by passives', t => {
  t.mock.method(Math, 'random', () => .5);
  const hit = (support, node, allocated, chaos = 0) => {
    arm('barrage', [support], node, allocated);
    counters().count.chaosAttack = chaos;
    const st = getPlayerStats(), bd = calculateSkillDamage(r.player, 'barrage', { ...st }, [support], 1, { weaponRoll:.5 });
    const e = tough(300);
    applyDamage(e, 1000, 'phys', [support], 'barrage', false, true, { ...bd.dmgMap, phys:1000 });
    counters().count.chaosAttack = 0;
    return e.maxHp - e.hp;
  };
  const hunter = 36958, distiller = 6038;
  assert.equal(notable(hunter).name, 'Seasoned Hunter');
  assert.equal(notable(distiller).name, 'Master Distiller');
  near(hit('brutality', hunter, true), hit('brutality', hunter, false));
  near(hit('brutality', distiller, true, 1), hit('brutality', distiller, false, 1));
  near(hit('void_manipulation', hunter, true), hit('void_manipulation', hunter, false));
  assert.ok(hit('void_manipulation', distiller, true, 1) > 1.2 * hit('void_manipulation', distiller, false, 1));
  assert.ok(hit('faster_attacks', hunter, true) > 1.1 * hit('faster_attacks', hunter, false), 'other supports keep the bonus');
});

test('the Acceleration Shrine raises attack and movement speed by 35%', t => {
  t.mock.method(Math, 'random', () => .5);
  const monster = (shrineBuffId, x, extra = {}) => {
    setup();
    Object.assign(r, { shrines:[], strongboxes:[], mapStats:{} });
    return Object.assign(enemy(x), createEnemyAiFields('vanguard', false),
      { type:'vanguard', dmg:1, atkCd:0, skillCooldown:1e9, canLunge:false, shrineBuffId, ...extra });
  };
  // Attacks per second, measured between the first and the last attack.
  const rate = (shrine, extra) => {
    const e = monster(shrine, 225, extra), at = [];
    for (let i = 0; i < 1200; i++) {
      const before = e.atkCd;
      r.player.hp = 500;
      update(1/200);
      if (e.atkCd > before) at.push(i / 200);
    }
    assert.ok(at.length > 4);
    return (at.length - 1) / (at.at(-1) - at[0]);
  };
  const step = shrine => {
    const e = monster(shrine, 420, { speed:100, firstAggroDelay:0 });
    update(.01);
    return 420 - e.x;
  };
  const normal = rate(null);
  near(rate('shrine_accel') / normal, 1.35, .02);
  near(rate('shrine_echo') / normal, 1.3, .02);
  const berserk = { mods:[{ id:'berserk' }], hp:4e4 };
  near(rate('shrine_accel', berserk) / rate(null, berserk), 1.35, .02);
  near(step('shrine_accel') / step(null), 1.35);
});

test('monster shrines reduce damage over time like hits', t => {
  t.mock.method(Math, 'random', () => .5);
  const instance = type => ({ type, magnitude:1000, remaining:5, maxDuration:5 });
  const sources = {
    hit:e => applyDamage(e, 1000, 'phys', [], null, false, true),
    bleed:e => spread(e, [instance('bleed')]),
    ignite:e => spread(e, [instance('ignite')]),
    poison:e => spread(e, [instance('poison')]),
    bane:e => { e.bane = { dps:1000, remaining:5 }; },
    ash:e => Object.assign(e, { ashBurn:5, ashBurnDps:1000 }),
    ground:e => r.effects.push({ type:'markGround', elem:'fire', x:e.x, y:e.y, r:85, life:5, maxLife:5, dmg:1000 }),
    // Goes through applyDamage and must not be reduced twice.
    debuff:e => r.effects.push({ type:'skill_dot', target:e, skillId:'essence_drain', elem:'chaos', dmg:1000, life:5, full:5, tick:.2 }),
  };
  const loss = (apply, tags) => {
    setup();
    Object.assign(r, { shrines:[], strongboxes:[], cursedGrounds:[] });
    const e = Object.assign(enemy(500), tags);
    apply(e);
    update(.1);
    return e.maxHp - e.hp;
  };
  const cases = [[{ shrineBuffId:'shrine_divine' }, .25], [{ shrineBuffId:'shrine_impenetrable' }, .6],
    [{ shrineBuffId:'shrine_massive' }, 1/1.4], [{ outlawDrMult:.7 }, .7]];
  for (const [name, apply] of Object.entries(sources)) {
    const normal = loss(apply, {});
    assert.ok(normal > 1, name);
    for (const [tags, factor] of cases) near(loss(apply, tags) / normal, factor);
  }
});

test('Outlaw coins drop from 16% of rolls', t => {
  let seed = 1;
  t.mock.method(Math, 'random', () => {
    seed = seed + 0x6D2B79F5 | 0;
    let x = Math.imul(seed ^ seed >>> 15, 1 | seed);
    x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x;
    return ((x ^ x >>> 14) >>> 0) / 4294967296;
  });
  setup();
  for (let i = 0; i < 5000; i++) dropLootAt(0, 0, 1, { source:'outlaw' });
  const coins = r.groundLoot.filter(l => ['tower_coin', 'tower_token', 'base_mod'].includes(l.curId)).length;
  near(coins / 5000, .16, .015);
});

test('loadout names never block importing an exported character', () => {
  raw = null;
  save.loadGame();
  save.createCharacterInSlot(0, 'ranger');
  r.mode = 'hideout';
  // Renaming redraws the tree, so give the canvas mock every drawing method.
  const draw = () => ({ addColorStop() {}, width:0 });
  atlas.aCtx.canvas = { width:1280, height:720 };
  Object.setPrototypeOf(atlas.aCtx, new Proxy({}, { get:() => draw }));
  gacha.renamePactspiritLoadout('my "best" <build>');
  atlas.initAtlasDraft();
  atlas.renameAtlasLoadout('my "best" <build>');
  atlas.saveAtlasChanges();
  assert.equal(store.state.pactspiritLoadouts[0].name, 'my best build>');
  assert.equal(store.state.atlasLoadouts[0].name, 'my best build>');
  gacha.renamePactspiritLoadout('<"');
  assert.equal(store.state.pactspiritLoadouts[0].name, 'Loadout 1');
  assert.ok(save.importCharacter(1, save.serializeCharacter(0)));

  // A save from before the fix.
  store.state.atlasLoadouts[2].name = 'my "best" <build>';
  store.state.pactspiritLoadouts[1].name = '"<"';
  assert.equal(save.importCharacter(2, JSON.stringify(store.state)), false, 'the import check stays strict');
  assert.ok(save.importCharacter(2, save.serializeCharacter(1)));
  assert.equal(store.state.atlasLoadouts[2].name, 'my best build>');
  assert.equal(store.state.pactspiritLoadouts[1].name, 'Loadout 2');
});

test('Far Shot uses the flight distance of the projectile', t => {
  t.mock.method(Math, 'random', () => .5);
  assert.equal(notable(45313).name, 'Far Shot');
  for (const id of ['split_arrow', 'caustic_arrow']) {
    const shoot = (allocated, move) => {
      arm(id, [], 45313, allocated);
      const e = tough(600);
      castSkill(id, 600, 200);
      tick(6);
      assert.equal(e.hp, e.maxHp);
      if (move) r.player.x = 560;
      for (let i = 0; i < 90 && e.hp === e.maxHp; i++) tick(1);
      return e.maxHp - e.hp;
    };
    const still = shoot(true, false);
    near(shoot(true, true), still);
    assert.ok(still > 1.15 * shoot(false, false), id);
  }
});

test('Oath of Spring describes its shock effect', () => {
  assert.equal(notable(31364).description, '15% increased Effect of your Shocks.');
});

test('a map unlocks the next tier only after its last boss', () => {
  for (const count of [1, 2]) {
    const hero = setup();
    Object.assign(r, { mapTier:3, mapCompleted:false, mapStats:{}, deepEcho:null, mirage:null, secretRealm:null, bossRealm:null, inAbyssDepths:false });
    hero.maxTierUnlocked = 3;
    const bosses = Array.from({ length:count }, () => Object.assign(enemy(500), { isBoss:true, rarity:'boss', name:'Boss' }));
    for (const [i, boss] of bosses.entries()) {
      assert.equal(hero.maxTierUnlocked, 3);
      boss.hp = 0;
      killEnemy(boss);
      assert.equal(hero.maxTierUnlocked, i === count - 1 ? 4 : 3);
    }
  }
});

test('Bone Storm has 60% more base damage', () => {
  const at = level => { const s = skillAtLevel(SKILLS.skeletal_volley, level); return [s.baseMin, s.baseMax]; };
  assert.deepEqual(at(1), [19, 29]);
  assert.deepEqual(at(20), [1088, 1632]);
});
