import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const el = {
  textContent: '',
  innerHTML: '',
  className: '',
  title: '',
  hidden: false,
  onclick: null,
  style: {},
  dataset: {},
  getContext: () => ({}),
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  addEventListener() {},
  setAttribute() {},
};
globalThis.document = {
  getElementById: () => el,
  createElement: () => el,
  addEventListener() {},
  documentElement: { style: { setProperty() {} }, classList: { toggle() {} } },
};
globalThis.window = { addEventListener() {} };

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true },
});
after(() => server.close());

const { ATLAS_MAX_POINTS, ATLAS_QUESTS, ATLAS_QUEST_PASSIVE_POINTS } = await server.ssrLoadModule('/src/data/atlasTree.ts');
const { createNewSave, getExpectedAtlasPoints, getExpectedAtlasQuestPassivePoints, migrateSave, reconcileAtlasPoints } = await server.ssrLoadModule('/src/state/save.ts');
const { setState } = await server.ssrLoadModule('/src/state/store.ts');
const { recordAtlasMapCompletion } = await server.ssrLoadModule('/src/engine/leagues/shared.ts');

const EXPECTED_PASSIVE_IDS = [
  'aq_t1', 'aq_t2', 'aq_t3', 'aq_t4', 'aq_t5', 'aq_t6', 'aq_t7', 'aq_t8',
  'aq_t9', 'aq_t10', 'aq_t11', 'aq_t12', 'aq_t13', 'aq_t14', 'aq_t15', 'aq_t16',
  ...['white','yellow','red'].flatMap(b=>[2,4].map(n=>'aq_clear_'+b+'_'+n)),
  'aq_clear_white_5', 'aq_clear_yellow_5', 'aq_clear_red_5',
  'aq_corr11', 'aq_corr14', 'aq_corr16', 'aq_pin16', 'aq_atlas100',
];

test('ATLAS_QUESTS defines exactly 30 +1 passive point quests and 80 Atlas points', () => {
  const passiveQuests = ATLAS_QUESTS.filter(q => (q.passivePts || 0) > 0);
  const totalPassivePts = passiveQuests.reduce((sum, q) => sum + (q.passivePts || 0), 0);
  const totalAtlasPts = ATLAS_QUESTS.reduce((sum, q) => sum + (q.pts || 0), 0);

  assert.equal(ATLAS_QUEST_PASSIVE_POINTS, 30);
  assert.equal(passiveQuests.length, 30);
  assert.equal(totalPassivePts, ATLAS_QUEST_PASSIVE_POINTS);
  assert.ok(passiveQuests.every(q => q.passivePts === 1));
  assert.deepEqual(passiveQuests.map(q => q.id).sort(), [...EXPECTED_PASSIVE_IDS].sort());
  assert.equal(totalAtlasPts, ATLAS_MAX_POINTS);
  assert.equal(ATLAS_MAX_POINTS, 80);
});

test('recordAtlasMapCompletion grants passive points only for eligible quests', () => {
  const save = createNewSave('ranger');
  const startUnspent = save.unspentPts;
  setState(save);

  // Completing 1 normal T1 map finishes aq_t1 (+1 passive) and aq_clear_white_1 (0 passive).
  recordAtlasMapCompletion({ tier: 1, rarity: 'normal', corrupted: false });
  clearTimeout(el._t);

  assert.ok(save.completedAtlasQuests.includes('aq_t1'));
  assert.ok(save.completedAtlasQuests.includes('aq_clear_white_1'));
  assert.ok(save.claimedAtlasQuestPassivePts.includes('aq_t1'));
  assert.ok(!save.claimedAtlasQuestPassivePts.includes('aq_clear_white_1'));
  assert.equal(save.unspentPts, startUnspent + 1);
  assert.equal(getExpectedAtlasQuestPassivePoints(save), 1);

  // Completing 3 more normal T1 maps finishes aq_clear_white_2..4 (+1 at 2 and 4).
  for (let i = 0; i < 3; i++) {
    recordAtlasMapCompletion({ tier: 1, rarity: 'normal', corrupted: false });
    clearTimeout(el._t);
  }
  assert.ok(save.completedAtlasQuests.includes('aq_clear_white_4'));
  assert.equal(save.unspentPts, startUnspent + 3);

  // 5th normal T1 map finishes aq_clear_white_5 (+1 passive).
  recordAtlasMapCompletion({ tier: 1, rarity: 'normal', corrupted: false });
  clearTimeout(el._t);
  assert.ok(save.completedAtlasQuests.includes('aq_clear_white_5'));
  assert.ok(save.claimedAtlasQuestPassivePts.includes('aq_clear_white_5'));
  assert.equal(save.unspentPts, startUnspent + 4);
  assert.equal(getExpectedAtlasQuestPassivePoints(save), 4);
});

test('aq_eth16 and aq_eth50 grant Atlas points only, while aq_pin16 and aq_atlas100 grant passive points', () => {
  const save = createNewSave('witch');
  const startUnspent = save.unspentPts;
  setState(save);

  save.atlasQuestProgress.aq_eth16 = 24;
  save.atlasQuestProgress.aq_eth50 = 49;
  save.atlasMapsCompleted = 99;
  // Mark all other eligible quests complete and already claimed to isolate endgame checks.
  for (const id of EXPECTED_PASSIVE_IDS) {
    if (id !== 'aq_pin16' && id !== 'aq_atlas100') {
      save.completedAtlasQuests.push(id);
      save.claimedAtlasQuestPassivePts.push(id);
    }
  }
  save.atlasQuestProgress.aq_pin16 = 4;

  // One normal T16 map completes aq_pin16, aq_eth16, aq_eth50, and aq_atlas100 simultaneously.
  recordAtlasMapCompletion({ tier: 16, rarity: 'normal', corrupted: false });
  clearTimeout(el._t);

  assert.ok(save.completedAtlasQuests.includes('aq_pin16'));
  assert.ok(save.completedAtlasQuests.includes('aq_eth16'));
  assert.ok(save.completedAtlasQuests.includes('aq_eth50'));
  assert.ok(save.completedAtlasQuests.includes('aq_atlas100'));
  assert.equal(save.unspentPts, startUnspent + 2);
  assert.ok(!save.claimedAtlasQuestPassivePts.includes('aq_eth16'));
  assert.ok(!save.claimedAtlasQuestPassivePts.includes('aq_eth50'));
});

test('retroactive passive point granting on migrateSave is idempotent', () => {
  const save = createNewSave('berserker');
  const startUnspent = save.unspentPts;
  delete save.claimedAtlasQuestPassivePts;
  save.completedAtlasQuests = ['aq_t1', 'aq_t2', 'aq_clear_white_1', 'aq_clear_white_5', 'aq_eth16'];
  save.atlasQuestProgress = { aq_t1: 1, aq_t2: 1, aq_clear_white_1: 1, aq_clear_white_5: 5, aq_eth16: 25 };

  const migrated = migrateSave(save);
  // aq_eth16: 25 also satisfies aq_pin16 during legacy progress reconciliation (+1 passive),
  // while aq_eth16 and aq_clear_white_1 grant Atlas points only.
  assert.equal(migrated.unspentPts, startUnspent + 4);
  assert.deepEqual(
    [...migrated.claimedAtlasQuestPassivePts].sort(),
    ['aq_clear_white_5', 'aq_pin16', 'aq_t1', 'aq_t2'],
  );

  // Subsequent migrations and reconciliations must not duplicate points.
  const again = migrateSave(migrated);
  assert.equal(again.unspentPts, startUnspent + 4);
  assert.equal(reconcileAtlasPoints(again), 0);
  assert.equal(again.unspentPts, startUnspent + 4);
});

test('retroactive granting works when unspentPts is missing or invalid', () => {
  const save = createNewSave('templar');
  delete save.unspentPts;
  delete save.claimedAtlasQuestPassivePts;
  save.completedAtlasQuests = ['aq_t1'];

  const migrated = migrateSave(save);
  assert.equal(migrated.unspentPts, 1);
  assert.deepEqual(migrated.claimedAtlasQuestPassivePts, ['aq_t1']);
});

test('completing all 38 quests grants exactly 30 passive points and 80 Atlas points', () => {
  const save = createNewSave('witch');
  const startUnspent = save.unspentPts;
  delete save.claimedAtlasQuestPassivePts;
  save.completedAtlasQuests = ATLAS_QUESTS.map(q => q.id);

  const delta = reconcileAtlasPoints(save);
  assert.ok(delta > 0);
  assert.equal(save.unspentPts, startUnspent + 30);
  assert.equal(save.claimedAtlasQuestPassivePts.length, 30);
  assert.equal(getExpectedAtlasQuestPassivePoints(save), 30);
  assert.equal(getExpectedAtlasPoints(save), 80);
  assert.equal(save.atlasPoints, 80);

  // Idempotent on second reconcile.
  assert.equal(reconcileAtlasPoints(save), 0);
  assert.equal(save.unspentPts, startUnspent + 30);
});
