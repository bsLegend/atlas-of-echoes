import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { endgame } from './endgameHero.mjs';

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true }
});

const nodes = new Map();
function makeEl(id = '') {
  let html = '';
  let writeCount = 0;
  const classes = new Set(['hidden']);
  const attrs = new Map();
  const el = {
    id,
    dataset: {},
    style: {},
    hidden: false,
    textContent: '',
    children: [],
    get innerHTML() { return html; },
    set innerHTML(v) { html = String(v); writeCount++; },
    get _htmlWrites() { return writeCount; },
    resetHtmlWrites() { writeCount = 0; },
    getContext: () => ({}),
    setAttribute(k, v) { attrs.set(k, String(v)); },
    getAttribute(k) { return attrs.get(k) ?? null; },
    appendChild(child) { el.children.push(child); },
    insertBefore(child, ref) {
      const idx = el.children.indexOf(ref);
      if (idx === -1) el.children.push(child);
      else el.children.splice(idx, 0, child);
    },
    removeChild(child) {
      const idx = el.children.indexOf(child);
      if (idx !== -1) el.children.splice(idx, 1);
    },
    remove() {},
    addEventListener() {},
    classList: {
      add(...cls) { cls.forEach(c => classes.add(c)); },
      remove(...cls) { cls.forEach(c => classes.delete(c)); },
      toggle(c, force) {
        if (force === undefined) {
          if (classes.has(c)) classes.delete(c);
          else classes.add(c);
        } else if (force) classes.add(c);
        else classes.delete(c);
      },
      contains(c) { return classes.has(c); }
    }
  };
  return el;
}

const getEl = (id) => {
  if (!nodes.has(id)) nodes.set(id, makeEl(id));
  return nodes.get(id);
};

globalThis.document = {
  body: makeEl('body'),
  querySelector: () => null,
  querySelectorAll: () => [],
  getElementById: (id) => getEl(id),
  createElement: (tag) => makeEl(tag),
  addEventListener() {}
};
globalThis.window = { addEventListener() {} };
globalThis.innerWidth = 1280;
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };

after(() => {
  const banner = nodes.get('lootBannerInner');
  if (banner?._t) clearTimeout(banner._t);
  return server.close();
});

const load = path => server.ssrLoadModule('/src/' + path + '.ts');
const { createNewSave: freshSave } = await load('state/save');
const createNewSave = id => endgame(freshSave(id));
const store = await load('state/store');
const { runtime, setState } = store;
const {
  STRONGBOX_PREFIX_MODS,
  STRONGBOX_SUFFIX_MODS,
  STRONGBOX_TYPES,
  canApplyOrbToStrongbox,
  computeStrongboxTotals,
  divineStrongboxMods,
  rollStrongboxMods
} = await load('data/mapEvents');
const { craftStrongbox, openStrongbox, updateStrongboxesAndShrines } = await load('engine/mapEvents');
const { dropStrongboxLoot } = await load('engine/loot');
const { updateBarsHUD } = await load('ui/hud');
const { getPlayerStats } = await load('state/stats');
const { damagePlayer } = await load('engine/combat');

function resetMap(curOverrides = {}) {
  const save = createNewSave('berserker');
  save.currencies = {
    ...save.currencies,
    transmute: 10,
    alchemy: 10,
    regal: 10,
    chaos: 10,
    exalted: 10,
    scouring: 10,
    annulment: 10,
    divine: 10,
    vaal: 10,
    ...curOverrides
  };
  setState(save);
  Object.assign(runtime, {
    mode: 'map',
    mapTier: 8,
    monsterLevel: 75,
    mapStats: { iiq: 0, iir: 0, dmg: 0, hp: 0, turbo: 0 },
    mapW: 50,
    mapH: 50,
    grid: new Uint8Array(50 * 50).fill(1),
    enemies: [],
    enemyProjs: [],
    hazards: [],
    effects: [],
    particles: [],
    floaters: [],
    groundLoot: [],
    shrines: [],
    activeShrines: {},
    strongboxes: [],
    hoveredStrongboxId: null,
    totems: [],
    brands: [],
    brandMeteors: [],
    leagues: { breaches: [], abysses: [], legions: [], expeditions: [], afterlights: [], outlaws: [], overrealm: [] },
    biome: { mobs: ['skeleton', 'cultist'] }
  });
  Object.assign(runtime.player, {
    x: 320,
    y: 320,
    hp: 1000,
    maxHp: 1000,
    mp: 200,
    maxMp: 200,
    es: 0,
    maxEs: 0,
    freezeT: 0,
    hinderT: 0,
    strongboxIgniteT: 0,
    strongboxCurse: null,
    flasks: { hp: 5, mp: 5 },
    hhBuffs: [],
    charges: { end: 0, frenzy: 0, power: 0 }
  });
}

test('strongbox affix caps, group uniqueness, and reward totals', () => {
  assert.equal(rollStrongboxMods('normal', 'box_armor').length, 0);

  for (let i = 0; i < 40; i++) {
    const magicMods = rollStrongboxMods('magic', 'box_armor');
    const mp = magicMods.filter(m => m.slot === 'prefix').length;
    const ms = magicMods.filter(m => m.slot === 'suffix').length;
    assert.ok(mp <= 1 && ms <= 1 && magicMods.length >= 1 && magicMods.length <= 2);

    const rareMods = rollStrongboxMods('rare', 'box_blacksmith');
    const rp = rareMods.filter(m => m.slot === 'prefix').length;
    const rs = rareMods.filter(m => m.slot === 'suffix').length;
    assert.ok(rp <= 3 && rs <= 3 && rareMods.length >= 4 && rareMods.length <= 6);
    const groups = new Set(rareMods.map(m => m.group));
    assert.equal(groups.size, rareMods.length, 'rare strongbox should not roll duplicate groups');
  }

  const uniqueMods = rollStrongboxMods('unique', 'box_echo');
  assert.ok(uniqueMods.some(m => m.id === 'mod_guaranteed_unique'));

  const totals = computeStrongboxTotals({
    rarity: 'rare',
    mods: [
      { id: 'mod_boss_guard', kind: 'danger', slot: 'prefix', name: 'Exile', desc: '', rewardIiq: 35, rewardIir: 60 },
      { id: 'mod_iiq', kind: 'reward', slot: 'suffix', name: 'IIQ', desc: '', val: 50, min: 30, max: 80 },
      { id: 'mod_chest_level', kind: 'reward', slot: 'suffix', name: 'Lv', desc: '', val: 2, min: 1, max: 3 },
      { id: 'mod_corrupted_loot', kind: 'reward', slot: 'suffix', name: 'Corrupt', desc: '', rewardIir: 50 }
    ]
  });
  assert.equal(totals.iiqPct, 35 + 35 + 50);
  assert.equal(totals.iirPct, 60 + 60 + 50);
  assert.equal(totals.chestLevelBonus, 2);
  assert.equal(totals.allCorrupted, true);
  assert.equal(totals.prefixCount, 1);
  assert.equal(totals.suffixCount, 3);
  assert.ok(STRONGBOX_PREFIX_MODS.length >= 16);
  assert.ok(STRONGBOX_SUFFIX_MODS.length >= 10);
});

test('all 9 strongbox crafting orbs, distance guard, and unique/corrupted locks', () => {
  resetMap();
  const box = { id: 'b1', boxType: 'box_armor', rarity: 'normal', x: 340, y: 320, state: 'closed', mods: [] };
  runtime.strongboxes = [box];

  // Distance check
  runtime.player.x = 600;
  assert.equal(craftStrongbox('b1', 'alchemy'), false);
  assert.equal(store.state.currencies.alchemy, 10);
  runtime.player.x = 320;

  // Transmute normal -> magic
  assert.equal(craftStrongbox('b1', 'transmute'), true);
  assert.equal(box.rarity, 'magic');
  assert.equal(store.state.currencies.transmute, 9);

  // Scour magic -> normal
  assert.equal(craftStrongbox('b1', 'scouring'), true);
  assert.equal(box.rarity, 'normal');
  assert.equal(box.mods.length, 0);
  assert.equal(store.state.currencies.scouring, 9);

  // Alchemy normal -> rare
  assert.equal(craftStrongbox('b1', 'alchemy'), true);
  assert.equal(box.rarity, 'rare');
  assert.ok(box.mods.length >= 4 && box.mods.length <= 6);
  assert.equal(store.state.currencies.alchemy, 9);

  // Chaos rare
  assert.equal(craftStrongbox('b1', 'chaos'), true);
  assert.equal(box.rarity, 'rare');
  assert.equal(store.state.currencies.chaos, 9);

  // Scour -> Transmute -> Regal -> Rare
  assert.equal(craftStrongbox('b1', 'scouring'), true);
  assert.equal(craftStrongbox('b1', 'transmute'), true);
  const preRegalCount = box.mods.length;
  assert.equal(craftStrongbox('b1', 'regal'), true);
  assert.equal(box.rarity, 'rare');
  assert.equal(box.mods.length, preRegalCount + 1);
  assert.equal(store.state.currencies.regal, 9);

  // Exalt rare (< 6 mods)
  const preExaltCount = box.mods.length;
  assert.equal(craftStrongbox('b1', 'exalted'), true);
  assert.equal(box.mods.length, preExaltCount + 1);
  assert.equal(store.state.currencies.exalted, 9);

  // Annul removes 1 mod
  const preAnnulCount = box.mods.length;
  assert.equal(craftStrongbox('b1', 'annulment'), true);
  assert.equal(box.mods.length, preAnnulCount - 1);
  assert.equal(store.state.currencies.annulment, 9);

  // Divine rerolls variable mod values
  box.mods = [{ id: 'mod_iiq', kind: 'reward', slot: 'suffix', name: 'IIQ', desc: '+40% IIQ', val: 40, min: 30, max: 80 }];
  assert.equal(canApplyOrbToStrongbox(box, 'divine'), true);
  assert.equal(craftStrongbox('b1', 'divine'), true);
  assert.equal(store.state.currencies.divine, 9);
  assert.ok(box.mods[0].val >= 30 && box.mods[0].val <= 80);

  // Non-rangeable box rejects divine
  box.mods = [{ id: 'mod_ice_nova', kind: 'danger', slot: 'prefix', name: 'Ice Nova', desc: 'desc' }];
  assert.equal(canApplyOrbToStrongbox(box, 'divine'), false);
  assert.equal(divineStrongboxMods(box), false);

  // Vaal corrupts and locks further crafting
  assert.equal(craftStrongbox('b1', 'vaal'), true);
  assert.equal(box.corrupted, true);
  assert.equal(store.state.currencies.vaal, 9);
  assert.equal(canApplyOrbToStrongbox(box, 'chaos'), false);
  assert.equal(craftStrongbox('b1', 'chaos'), false);

  // Unique strongbox cannot be crafted
  const uniq = { id: 'b2', boxType: 'box_echo', rarity: 'unique', x: 320, y: 320, state: 'closed', mods: rollStrongboxMods('unique', 'box_echo') };
  runtime.strongboxes = [uniq];
  assert.equal(canApplyOrbToStrongbox(uniq, 'chaos'), false);
  assert.equal(canApplyOrbToStrongbox(uniq, 'vaal'), false);
  assert.equal(craftStrongbox('b2', 'chaos'), false);
});

test('openStrongbox triggers traps, exile guard, debuffs, and wave unlock gating', () => {
  resetMap();
  const box = {
    id: 'b_ambush',
    boxType: 'box_echo',
    rarity: 'rare',
    x: 320,
    y: 320,
    state: 'closed',
    mods: [
      { id: 'mod_ice_nova', kind: 'danger', slot: 'prefix', name: 'Ice Nova', desc: '' },
      { id: 'mod_fire_nova', kind: 'danger', slot: 'prefix', name: 'Fire Nova', desc: '' },
      { id: 'mod_caustic_ground', kind: 'danger', slot: 'prefix', name: 'Caustic', desc: '' },
      { id: 'mod_ignite_activate', kind: 'danger', slot: 'prefix', name: 'Ignite', desc: '' },
      { id: 'mod_curse_hex', kind: 'danger', slot: 'prefix', name: 'Hex', desc: '' },
      { id: 'mod_boss_guard', kind: 'danger', slot: 'prefix', name: 'Exile', desc: '' },
      { id: 'mod_stream', kind: 'danger', slot: 'prefix', name: 'Stream', desc: '' },
      { id: 'mod_summon_skeletons', kind: 'danger', slot: 'prefix', name: 'Skeletons', desc: '' },
      { id: 'mod_firestorm', kind: 'danger', slot: 'prefix', name: 'Firestorm', desc: '' },
      { id: 'mod_lightning_storm', kind: 'danger', slot: 'prefix', name: 'Lightning', desc: '' },
      { id: 'mod_chaos_barrage', kind: 'danger', slot: 'prefix', name: 'Chaos Barrage', desc: '' }
    ]
  };
  runtime.strongboxes = [box];
  assert.equal(openStrongbox(box), true);
  assert.equal(box.state, 'ambush');

  // Ice + fire nova telegraphs
  assert.equal(runtime.effects.filter(ef => ef.type === 'telegraph').length, 2);
  // 1 burn + 3 caustic ground pools
  assert.equal(runtime.hazards.filter(h => h.type === 'burn').length, 1);
  assert.equal(runtime.hazards.filter(h => h.type === 'caustic').length, 3);
  // Ignite and curse applied
  assert.ok(runtime.player.strongboxIgniteT > 0);
  assert.ok(runtime.player.strongboxCurse && runtime.player.strongboxCurse.t > 0);
  // Real Rogue Exile spawned
  assert.ok(runtime.enemies.some(e => e.strongboxId === box.id && !!e.rogueExile));

  // Verify curse stat effect
  runtime.player.strongboxCurse = { kind: 'elem_weak', label: 'Elem Weak', t: 10, maxT: 10 };
  const stWeak = getPlayerStats();
  runtime.player.strongboxCurse = null;
  const stClean = getPlayerStats();
  assert.ok(stWeak.rawRes < stClean.rawRes);

  // Verify vulnerability increases incoming damage
  runtime.player.hp = 1000;
  runtime.player.strongboxCurse = null;
  damagePlayer(100, true, { dmgType: 'chaos', bypassMitigation: true });
  const dmgClean = 1000 - runtime.player.hp;
  runtime.player.hp = 1000;
  runtime.player.strongboxCurse = { kind: 'vulnerability', label: 'Vuln', t: 10, maxT: 10 };
  damagePlayer(100, true, { dmgType: 'chaos', bypassMitigation: true });
  const dmgVuln = 1000 - runtime.player.hp;
  assert.ok(dmgVuln > dmgClean);

  // Clear all initial guards — box MUST stay in ambush because stream & skeletons are still pending
  for (const e of runtime.enemies) e.dead = true;
  updateStrongboxesAndShrines(0.6);
  assert.equal(box.state, 'ambush');
  // Firestorm/lightning/chaos barrage should have spawned effects/projs
  assert.ok(runtime.enemyProjs.length > 0 || runtime.effects.length > 2);

  // Advance enough to spawn both stream and skeleton waves
  for (let i = 0; i < 10; i++) {
    for (const e of runtime.enemies) e.dead = true;
    updateStrongboxesAndShrines(1.0);
  }
  assert.equal(box.state, 'opened');
  assert.ok(runtime.groundLoot.length > 0);
});

test('dropStrongboxLoot honors focus mods, corrupted implicits, mirrored, and bonus pools', () => {
  // Armor defenseBase focus + corrupted + mirrored
  resetMap();
  dropStrongboxLoot({
    id: 'arm',
    boxType: 'box_armor',
    rarity: 'rare',
    x: 200,
    y: 200,
    mods: [
      { id: 'mod_armor_base', kind: 'danger', slot: 'prefix', name: 'Base', desc: '', variant: 'int' },
      { id: 'mod_corrupted_loot', kind: 'reward', slot: 'suffix', name: 'Corrupt', desc: '', rewardIir: 50 },
      { id: 'mod_mirrored', kind: 'reward', slot: 'suffix', name: 'Mirror', desc: '', val: 2 },
      { id: 'mod_extra_currency', kind: 'reward', slot: 'suffix', name: 'Cur', desc: '', val: 2 },
      { id: 'mod_extra_cores', kind: 'reward', slot: 'suffix', name: 'Cores', desc: '', val: 2 },
      { id: 'mod_extra_fragments', kind: 'reward', slot: 'suffix', name: 'Frags', desc: '', val: 2 },
      { id: 'mod_extra_jewels', kind: 'reward', slot: 'suffix', name: 'Jewels', desc: '', val: 1 }
    ]
  });
  const armItems = runtime.groundLoot.filter(l => l.kind === 'item').map(l => l.item);
  assert.ok(armItems.some(it => it.corrupted && it.implicits.length > 0));
  assert.ok(armItems.some(it => it.mirrored));
  assert.ok(armItems.some(it => it.slot === 'jewel'));
  for (const it of armItems) {
    if (it.rarity !== 'unique' && ['helm', 'gloves', 'boots', 'chest'].includes(it.slot)) {
      assert.equal(it.defenseBase, 'int');
    }
  }
  const curDrops = runtime.groundLoot.filter(l => l.kind === 'currency');
  assert.ok(curDrops.some(c => c.curId === 'energy_core'));
  assert.ok(curDrops.length >= 6);

  // Blacksmith caster focus
  resetMap();
  const casterTypes = new Set(['wand_1h', 'staff_2h', 'sceptre_1h']);
  dropStrongboxLoot({
    id: 'wep',
    boxType: 'box_blacksmith',
    rarity: 'rare',
    x: 200,
    y: 200,
    mods: [
      { id: 'mod_weapon_focus', kind: 'danger', slot: 'prefix', name: 'Caster', desc: '', variant: 'caster' }
    ]
  });
  for (const l of runtime.groundLoot) {
    if (l.kind === 'item' && l.item.rarity !== 'unique') {
      assert.ok(casterTypes.has(l.item.weaponType), `expected caster weapon, got ${l.item.weaponType}`);
    }
  }

  // Jeweller belt focus
  resetMap();
  dropStrongboxLoot({
    id: 'jew',
    boxType: 'box_jeweller',
    rarity: 'rare',
    x: 200,
    y: 200,
    mods: [
      { id: 'mod_jewellery_focus', kind: 'danger', slot: 'prefix', name: 'Belts', desc: '', variant: 'belt' }
    ]
  });
  for (const l of runtime.groundLoot) {
    if (l.kind === 'item') {
      assert.equal(l.item.slot, 'belt');
    }
  }
});

test('strongboxPrompt caches DOM across frames and updates immediately on craft', () => {
  resetMap();
  const box = { id: 'hud_box', boxType: 'box_armor', rarity: 'normal', x: 340, y: 320, state: 'closed', mods: [] };
  runtime.strongboxes = [box];
  const sbPrompt = getEl('strongboxPrompt');
  sbPrompt.resetHtmlWrites();

  updateBarsHUD();
  assert.equal(sbPrompt._htmlWrites, 1);
  assert.equal(sbPrompt.classList.contains('hidden'), false);
  assert.ok(sbPrompt.innerHTML.includes('data-orb="alchemy"'));

  // Subsequent frames with unchanged box & currency MUST NOT rewrite innerHTML
  updateBarsHUD();
  updateBarsHUD();
  updateBarsHUD();
  assert.equal(sbPrompt._htmlWrites, 1);

  // Crafting updates HUD immediately
  assert.equal(craftStrongbox('hud_box', 'alchemy'), true);
  assert.ok(sbPrompt._htmlWrites >= 2);
  assert.ok(sbPrompt.innerHTML.includes('Rare'));
  assert.ok(sbPrompt.innerHTML.includes('data-orb="chaos"'));
});

test('currency boxes never roll Item Rarity or Chest Level', () => {
  const ids = ['mod_iir', 'mod_chest_level'];
  const seen = box => {
    const found = new Set();
    for (let i = 0; i < 2000; i++) for (const m of rollStrongboxMods('rare', box)) if (ids.includes(m.id)) found.add(m.id);
    return found.size;
  };
  for (const box of ['box_arcanist', 'box_gemcutter', 'box_cartographer']) assert.equal(seen(box), 0, box);
  for (const box of ['box_armor', 'box_blacksmith', 'box_jeweller', 'box_echo']) assert.equal(seen(box), 2, box);
});

test('strongbox texts state the amount that drops', () => {
  resetMap();
  for (const { id, desc } of Object.values(STRONGBOX_TYPES)) {
    const counts = [];
    for (let i = 0; i < 150; i++) {
      runtime.groundLoot = [];
      dropStrongboxLoot({ id, boxType: id, rarity: 'normal', x: 200, y: 200, mods: [] });
      counts.push(runtime.groundLoot.length);
    }
    const [, min, max] = desc.match(/^(\d+)–(\d+)/);
    assert.deepEqual([Math.min(...counts), Math.max(...counts)], [Number(min), Number(max)], id);
  }
});

test('each Firestorm meteor aims at the player or at the box', () => {
  resetMap();
  const box = { id: 'b', boxType: 'box_armor', rarity: 'rare', x: 1200, y: 1200, state: 'ambush', guardsRemaining: 1, mods: [],
    ambushEvents: [{ kind: 'firestorm', t: 0, interval: 0, remaining: 400, dmg: 1 }] };
  runtime.strongboxes = [box];
  runtime.enemies = [{ strongboxId: 'b' }];
  for (let i = 0; i < 400; i++) updateStrongboxesAndShrines(0.01);
  const meteors = runtime.effects.filter(ef => ef.source === 'Strongbox Firestorm');
  const near = at => meteors.filter(m => Math.hypot(m.x - at.x, m.y - at.y) <= 110).length;
  assert.equal(meteors.length, 400);
  assert.equal(near(runtime.player) + near(box), 400);
  assert.ok(near(runtime.player) > 190 && near(runtime.player) < 290);
});

test('strongbox traps hit like a normal melee monster of the map tier', () => {
  const nova = (tier, dmg = 0) => {
    resetMap();
    runtime.mapTier = tier;
    runtime.mapStats.dmg = dmg;
    const box = { id: 'b', boxType: 'box_armor', rarity: 'rare', x: 320, y: 320, state: 'closed',
      mods: ['mod_ice_nova', 'mod_fire_nova', 'mod_firestorm', 'mod_lightning_storm', 'mod_chaos_barrage'].map(id => ({ id })) };
    assert.ok(openStrongbox(box));
    return [...runtime.effects.filter(ef => ef.type === 'telegraph'), ...box.ambushEvents].map(ef => ef.dmg);
  };
  for (const [tier, base] of [[1, 51], [8, 579], [12, 2322], [16, 9309]])
    assert.deepEqual(nova(tier), [1, 1.15, 0.72, 0.80, 0.52].map(m => base * m));
  assert.ok(Math.abs(nova(16, 50)[0] / 9309 - 1.5) < 0.001, 'the map modifier counts once');
});
