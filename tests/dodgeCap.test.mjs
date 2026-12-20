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
const { MAX_DODGE, getPlayerStats } = await server.ssrLoadModule('/src/state/stats.ts');
const { damagePlayer } = await server.ssrLoadModule('/src/engine/combat.ts');
const { renderStatsDefenceTab } = await server.ssrLoadModule('/src/ui/modals/statsModal.ts');

function setupPlayer({ dodge = 0, fx, elusive = false } = {}) {
  const save = createNewSave('ranger');
  save.equipped = {
    boots: {
      id: 'test-boots',
      name: 'Test Boots',
      slot: 'boots',
      rarity: 'rare',
      itemLevel: 80,
      stats: { dodge },
      ...(fx ? { fx } : {}),
    },
  };
  save.allocatedNodes = [];
  save.allocatedMasteries = {};
  save.activeAuras = [];
  save.auraSlots = [];
  save.hotbar = [];
  setState(save);
  runtime.activeShrines = {};
  runtime.auras = {};
  runtime.floaters = [];
  runtime.effects = [];
  runtime.hazards = [];
  runtime.leagues = {};
  runtime.mode = 'hideout';
  runtime.player.elusiveT = elusive ? 5 : 0;
  runtime.player.elusiveEffect = elusive ? 100 : 0;
  runtime.player.charges = { end: 0, frenzy: 0, power: 0 };
  const st = getPlayerStats();
  runtime.player.x = 0;
  runtime.player.y = 0;
  runtime.player.maxHp = st.maxHp;
  runtime.player.hp = st.maxHp;
  runtime.player.maxEs = st.maxEs;
  runtime.player.es = st.maxEs;
  runtime.player.maxMp = st.effectiveMaxMp;
  runtime.player.mp = st.effectiveMaxMp;
  return st;
}

test('MAX_DODGE constant is 75', () => {
  assert.equal(MAX_DODGE, 75);
});

test('getPlayerStats clamps dodge between 0 and 75 while exposing rawDodge and maxDodge', () => {
  const neg = setupPlayer({ dodge: -20 });
  assert.equal(neg.maxDodge, 75);
  assert.equal(neg.rawDodge, 0);
  assert.equal(neg.dodge, 0);

  const below = setupPlayer({ dodge: 40 });
  assert.equal(below.maxDodge, 75);
  assert.equal(below.rawDodge, 40);
  assert.equal(below.dodge, 40);

  const atCap = setupPlayer({ dodge: 75 });
  assert.equal(atCap.maxDodge, 75);
  assert.equal(atCap.rawDodge, 75);
  assert.equal(atCap.dodge, 75);

  const over = setupPlayer({ dodge: 85, elusive: true });
  assert.equal(over.maxDodge, 75);
  assert.equal(over.rawDodge, 115);
  assert.equal(over.dodge, 75);
});

test('damagePlayer respects the 75% dodge hardcap when overcapped', () => {
  const st = setupPlayer({ dodge: 90, fx: 'kaoms_roots', elusive: true });
  assert.equal(st.dodge, 75);
  assert.equal(st.rawDodge, 120);
  assert.equal(st.eva, 0);
  assert.equal(st.blockChance, 0);

  const origRandom = Math.random;
  try {
    Math.random = () => 0.749;
    runtime.player.hp = st.maxHp;
    runtime.player.es = st.maxEs;
    damagePlayer(100, false, { dmgType: 'phys' });
    assert.equal(runtime.player.hp, st.maxHp);
    assert.equal(runtime.player.es, st.maxEs);
    assert.ok(runtime.floaters.some(f => f.text === 'DODGE'));

    runtime.floaters = [];
    Math.random = () => 0.75;
    damagePlayer(100, false, { dmgType: 'phys' });
    assert.ok(runtime.player.hp + runtime.player.es < st.maxHp + st.maxEs);
    assert.ok(!runtime.floaters.some(f => f.text === 'DODGE'));
  } finally {
    Math.random = origRandom;
  }
});

test('renderStatsDefenceTab shows hard cap text for overcapped and non-overcapped dodge', () => {
  const over = setupPlayer({ dodge: 85, elusive: true });
  const overHtml = renderStatsDefenceTab({
    st: over,
    p: runtime.player,
    refLvl: 80,
    refHit: 100,
    armorPdr: 0,
    evaChance: 0,
    effDodge: over.dodge,
    effRes: 15,
  });
  assert.ok(overHtml.includes('75%'));
  assert.ok(overHtml.includes(`Raw ${over.rawDodge}% (Hard Cap 75% vs hits)`));

  const under = setupPlayer({ dodge: 40 });
  const underHtml = renderStatsDefenceTab({
    st: under,
    p: runtime.player,
    refLvl: 80,
    refHit: 100,
    armorPdr: 0,
    evaChance: 0,
    effDodge: under.dodge,
    effRes: 15,
  });
  assert.ok(underHtml.includes('40%'));
  assert.ok(underHtml.includes('Avoids incoming hits completely (not DoT • Hard Cap 75%)'));
  assert.ok(!underHtml.includes('Raw ' + under.rawDodge));
});
