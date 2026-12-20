import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true }
});
after(() => server.close());

const el = {
  innerHTML: '',
  textContent: '',
  getContext: () => ({}),
  style: {},
  dataset: {},
  classList: { remove() {}, add() {}, toggle() {}, contains: () => false },
  addEventListener() {},
  setAttribute() {},
  removeAttribute() {},
  querySelector: () => null,
  querySelectorAll: () => []
};
globalThis.document = {
  getElementById: () => el,
  createElement: () => el,
  addEventListener() {},
  querySelector: () => null,
  querySelectorAll: () => []
};
globalThis.window = { addEventListener() {} };

const { BIOMES } = await server.ssrLoadModule('/src/data/biomes.ts');
const { OUTLAW_BASE_BOUNTY_CHANCE } = await server.ssrLoadModule('/src/data/leagues.ts');
const { ATLAS_CLUSTERS } = await server.ssrLoadModule('/src/data/atlasTree.ts');
const { createNewSave } = await server.ssrLoadModule('/src/state/save.ts');
const store = await server.ssrLoadModule('/src/state/store.ts');
const { runtime, setState } = store;
const { generateEndgameMap } = await server.ssrLoadModule('/src/engine/mapGen.ts');
const { getLeagueBonuses } = await server.ssrLoadModule('/src/engine/leagues/shared.ts');
const outlaw = await server.ssrLoadModule('/src/engine/leagues/outlaw.ts');

function setupMap() {
  setState(createNewSave('berserker'));
  generateEndgameMap(BIOMES[0], 1, [], { mapSeed: 77 });
  runtime.leagues.outlaws = [];
  runtime.outlawPendingConvoyId = null;
  runtime.outlawPendingChoices = null;
  runtime.modalOpen = null;
  return { x: runtime.player.x, y: runtime.player.y };
}

test('normal Outlaw encounter stays stationary, skips bounty modal, and awards no chests', () => {
  const { x, y } = setupMap();
  const cv = outlaw.createOutlawConvoy(1, x, y, {}, { isBounty: false });
  assert.equal(cv.isBounty, false);
  assert.equal(cv.pts.length, 1);
  assert.deepEqual(cv.pts[0], { x, y });

  runtime.leagues.outlaws = [cv];
  assert.equal(outlaw.activateOutlawConvoy(cv), true);
  assert.equal(cv.state, 'escort');
  assert.equal(runtime.outlawPendingConvoyId, null);
  assert.equal(runtime.outlawPendingChoices, null);
  assert.equal(cv.bountyOrder, null);

  // Overdrive kills advance progress without moving the rig
  outlaw.onOutlawEnemyKilled({ isOutlaw: true, outlawId: cv.id, outlawRole: 'enforcer', x, y });
  outlaw.onOutlawEnemyKilled({ isOutlaw: true, outlawId: cv.id, outlawRole: 'courier', x, y });
  assert.equal(cv.curX, x);
  assert.equal(cv.curY, y);
  assert.ok(cv.progress > 0);

  for (let i = 0; i < 160 && cv.state === 'escort'; i++) {
    outlaw.updateOutlaws(0.1, { x: x + 200, y });
    assert.equal(cv.curX, x);
    assert.equal(cv.curY, y);
    assert.equal(cv.chests.length, 0);
  }
  assert.equal(cv.state, 'finale');
  assert.equal(cv.chests.length, 0);

  const captain = runtime.enemies.find(e => e.outlawId === cv.id && e.outlawRole === 'boss');
  assert.ok(captain);
  captain.dead = true;
  outlaw.onOutlawEnemyKilled(captain);

  assert.equal(cv.state, 'done');
  assert.equal(cv.chests.length, 0);
  assert.equal(cv.curX, x);
  assert.equal(cv.curY, y);
});

test('rare Bounty opens raid order choice, stays stationary, and drops Bounty-only chests', () => {
  const { x, y } = setupMap();
  const cv = outlaw.createOutlawConvoy(2, x, y, {}, { isBounty: true });
  assert.equal(cv.isBounty, true);
  assert.equal(cv.pts.length, 1);

  runtime.leagues.outlaws = [cv];
  assert.equal(outlaw.activateOutlawConvoy(cv), true);
  assert.equal(cv.state, 'choosing');
  assert.equal(runtime.outlawPendingConvoyId, cv.id);
  assert.equal(runtime.outlawPendingChoices.length, 3);

  const chosenId = runtime.outlawPendingChoices[0].id;
  assert.equal(outlaw.chooseOutlawBountyOrder(cv.id, chosenId), true);
  assert.equal(cv.state, 'escort');
  assert.equal(cv.bountyOrder.id, chosenId);
  assert.equal(runtime.outlawPendingConvoyId, null);
  assert.equal(runtime.outlawPendingChoices, null);

  let sawMidChest = false;
  for (let i = 0; i < 160 && cv.state === 'escort'; i++) {
    // Keep player away from rig center so mid chest isn't auto-opened before we check
    outlaw.updateOutlaws(0.1, { x: x + 400, y });
    assert.equal(cv.curX, x);
    assert.equal(cv.curY, y);
    if (cv.chests.some(c => c.id === `och_${cv.id}_mid`)) sawMidChest = true;
  }
  assert.equal(sawMidChest, true);
  assert.equal(cv.state, 'finale');

  const captain = runtime.enemies.find(e => e.outlawId === cv.id && e.outlawRole === 'boss');
  assert.ok(captain);
  captain.dead = true;
  outlaw.onOutlawEnemyKilled(captain);

  assert.equal(cv.state, 'reward');
  assert.ok(cv.chests.length >= 4); // 3 base + unopened mid chest (+ any directive extraChests)
  assert.equal(cv.curX, x);
  assert.equal(cv.curY, y);
});

test('Outlaw Bounty Contracts cluster boosts bounty chance and extra Bounty Chest chance', () => {
  setupMap();
  const baseLb = getLeagueBonuses([]);
  assert.equal(OUTLAW_BASE_BOUNTY_CHANCE, 0.10);
  assert.equal(outlaw.getOutlawBountyChance(baseLb), 0.10);

  const cluster = ATLAS_CLUSTERS.find(c => c.id === 'c_ol_ek2');
  assert.ok(cluster);
  assert.equal(cluster.name, 'Bounty Contracts');
  const nodeIds = cluster.nodes.map(n => `${cluster.id}_${n.suffix}`);

  const boostedLb = getLeagueBonuses([], nodeIds);
  assert.ok(Math.abs(boostedLb.outlawBountyChance - 0.12) < 1e-9);
  assert.ok(Math.abs(boostedLb.outlawExtraBountyChestChance - 0.70) < 1e-9);
  assert.ok(Math.abs(outlaw.getOutlawBountyChance(boostedLb) - 0.22) < 1e-9);

  // Verify extra bounty chest chance roll (0.70 from c_ol_ek2_s2/s3/not): miss vs hit
  const { x, y } = runtime.player;
  const origRandom = Math.random;
  store.state.atlasNodes = ['c_ol_ek2_s2', 'c_ol_ek2_s3', 'c_ol_ek2_not'];
  store.state.atlasLoadouts[store.state.activeAtlasLoadout || 0].nodes = [...store.state.atlasNodes];

  const cvMiss = outlaw.createOutlawConvoy(3, x, y, {}, { isBounty: true });
  cvMiss.state = 'finale';
  cvMiss.bonusSupplied = true;
  cvMiss.bountyOrder = { id: 'loot_overcharge', extraChests: 0, coinBonus: 0, tokenBonus: 0, iiqBonus: 0, t0Boost: 0 };
  runtime.leagues.outlaws.push(cvMiss);
  Math.random = () => 0.99; // >= 0.70 => no bonus chest
  try {
    outlaw.onOutlawEnemyKilled({ isOutlaw: true, outlawId: cvMiss.id, outlawRole: 'boss', x, y });
    assert.equal(cvMiss.chests.length, 3);
  } finally {
    Math.random = origRandom;
  }

  const cvHit = outlaw.createOutlawConvoy(4, x, y, {}, { isBounty: true });
  cvHit.state = 'finale';
  cvHit.bonusSupplied = true;
  cvHit.bountyOrder = { id: 'loot_overcharge', extraChests: 0, coinBonus: 0, tokenBonus: 0, iiqBonus: 0, t0Boost: 0 };
  runtime.leagues.outlaws.push(cvHit);
  Math.random = () => 0.1; // < 0.70 => +1 bonus chest
  try {
    outlaw.onOutlawEnemyKilled({ isOutlaw: true, outlawId: cvHit.id, outlawRole: 'boss', x, y });
    assert.equal(cvHit.chests.length, 4);
  } finally {
    Math.random = origRandom;
  }
});
