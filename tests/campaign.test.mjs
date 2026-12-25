import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, store, r, newHero, enterStar, enterHideout, getPlayerStats, allRoutes } from './campaignBot.mjs';

const route = await load('engine/campaign/route'), progress = await load('engine/campaign/progress');
const data = await load('data/campaign'), save = await load('state/save'), guide = await load('state/guidance');
const { clearRun, leaguesFor, tickCampaign, openRewardChest, campaignPings } = await load('engine/campaign/encounter');
const { CAMPAIGN_MAP_IDS: MAPS } = await load('data/campaignMaps');
const { layoutFault, generateCampaignLayout } = await load('engine/campaign/layouts');
const { getTotalAscendancyPoints } = await load('engine/ascendancy');
const { BIOMES } = await load('data/biomes');
const { GATEKEEPERS } = await load('data/gatekeepers');
const { makeItem } = await load('state/items');
const { CHARTS, EDGES, STARS, STEP, SKIRMISHES } = data, routes = allRoutes();
const seeded = seed => () => { seed = seed * 1664525 + 1013904223 >>> 0; return seed / 2 ** 32; };
const clearStar = (chart, id) => { assert.equal(enterStar(chart, id), ''); clearRun(); enterHideout(); };

test('every route through a chart has five clears and ends at the Gatekeeper', () => {
  assert.equal(routes.length, 6);
  for (const path of routes) {
    assert.deepEqual(path.map(id => STEP[id]), [1, 2, 3, 4, 5]);
    assert.equal(path.at(-1), 'I');
  }
  assert.equal(CHARTS.length, 6);
});

test('backward, sideways, skipped, repeated and closed stars are refused', () => {
  for (const path of routes) {
    const c = route.createCampaign(seeded(5));
    path.forEach((id, step) => {
      for (const other of STARS) assert.equal(!route.entryError(c, 0, other), step ? EDGES[path[step - 1]].includes(other) : other === 'A', path + other);
      assert.ok(route.entryError(c, 1, id), 'later chart');
      assert.equal(route.commit(c, 0, id), '');
      // Siblings close at once and nothing beyond opens before the clear.
      assert.deepEqual(STARS.filter(s => !route.entryError(c, 0, s)), [id]);
      assert.equal(route.advance(c, 0, STARS.find(s => s !== id)), false);
      assert.ok(route.advance(c, 0, id, seeded(9)));
      assert.equal(route.advance(c, 0, id), false);
    });
    assert.equal(c.chart, 1);
  }
});

test('leaving or reloading keeps the choice, the map and the seed', () => {
  newHero('ranger');
  clearStar(0, 'A');
  assert.equal(enterStar(0, 'B'), '');
  const before = structuredClone(store.state.campaign), grid = Uint8Array.from(r.grid), gold = store.state.currencies.gold;
  enterHideout();
  store.setState(save.loadGame());
  assert.deepEqual(store.state.campaign, before);
  assert.ok(enterStar(0, 'C'));
  assert.equal(enterStar(0, 'B'), '');
  assert.deepEqual(Uint8Array.from(r.grid), grid);
  assert.equal(store.state.currencies.gold, gold);
  assert.equal(store.state.campaign.route.length, 1);
});

test('a clear and its reward land in one save and are never paid twice', () => {
  newHero('witch');
  assert.equal(enterStar(0, 'A'), '');
  const gold = store.state.currencies.gold;
  clearRun();
  assert.equal(store.state.currencies.gold, gold, 'the reward waits in its chest');
  const waiting = save.loadGame().campaign;
  assert.deepEqual([waiting.route, waiting.claimed, waiting.reward.orbs], [['A'], ['0-1'], store.state.campaign.reward.orbs]);
  tickCampaign(.03);
  const { chest } = r.campaign, prize = store.state.campaign.reward.orbs.gold;
  assert.ok(Math.hypot(chest.x - r.portalPos.x, chest.y - r.portalPos.y) < 130 && !chest.opened);
  assert.equal(campaignPings()[0].x, chest.x);
  Object.assign(r.player, { x: chest.x, y: chest.y });
  tickCampaign(.03);
  assert.ok(chest.opened && !store.state.campaign.reward && !openRewardChest());
  assert.equal(store.state.currencies.gold, gold + prize);
  assert.equal(campaignPings()[0].x, r.portalPos.x);
  const paid = JSON.stringify([store.state.currencies, store.state.inventory.length, store.state.gemInventory.length]);
  const stored = save.loadGame();
  assert.deepEqual([stored.campaign.route, stored.campaign.claimed], [['A'], ['0-1']]);
  assert.equal(JSON.stringify([stored.currencies, stored.inventory.length, stored.gemInventory.length]), paid);
  clearRun();
  assert.equal(JSON.stringify([store.state.currencies, store.state.inventory.length, store.state.gemInventory.length]), paid);
  enterHideout();
  assert.ok(enterStar(0, 'A'));
});

test('a chest left closed is delivered on the way out, on reload and before the next star', () => {
  const ways = { leave: () => enterHideout(), reload: () => { store.setState(save.loadGame()); enterHideout(); }, next: () => assert.equal(enterStar(0, 'B'), '') };
  for (const [way, go] of Object.entries(ways)) {
    newHero('witch');
    assert.equal(enterStar(0, 'A'), '');
    const { gold } = store.state.currencies;
    clearRun();
    const prize = store.state.campaign.reward.orbs.gold;
    go();
    assert.equal(store.state.currencies.gold, gold + prize, way);
    assert.ok(!store.state.campaign.reward && !save.loadGame().campaign.reward, way);
    enterHideout();
    assert.equal(store.state.currencies.gold, gold + prize, way);
  }
});

test('stars side by side never share an objective', () => {
  for (const { stars } of CHARTS) for (const [a, b] of [['B', 'C'], ['G', 'H'], ['D', 'E'], ['E', 'F']])
    assert.ok(stars[a].objective !== stars[b].objective || ['captain', 'trial'].includes(stars[a].objective), a + b);
});

test('reading the tree outside its menu does not freeze the passive points', async () => {
  const s = newHero('witch') ?? store.state, tree = await load('ui/modals/treeModal');
  tree.treePreview();
  store.state.unspentPts = 4;
  assert.equal(tree.treeDraft().unspentPts, 4);
  store.state.unspentPts = 7;
  tree.resetTreeDraft();
  assert.equal(tree.treeDraft().unspentPts, 7);
  tree.resetTreeDraft();
});

test('every route reaches the promised level even when no monster is slain', () => {
  // The six routes, a different one on every chart, so each star of each chart is met.
  for (let n = 0; n < routes.length; n++) {
    newHero('templar');
    for (let chart = 0; chart < 6; chart++) for (const id of routes[(n + chart) % 6]) {
      clearStar(chart, id);
      assert.equal(store.state.level, data.targetLevel(chart, STEP[id]), chart + id);
      if (chart === 2 && STEP[id] === 3) assert.equal(getTotalAscendancyPoints(), 2);
      if (chart === 4 && id === 'I') assert.equal(getTotalAscendancyPoints(), 4);
    }
    const s = store.state;
    assert.ok(s.campaign.complete);
    assert.equal(s.level, 60);
    assert.equal(getTotalAscendancyPoints(), 4);
    assert.deepEqual(s.maps.map(m => [m.tier, m.rarity]), [[1, 'normal'], [1, 'normal'], [1, 'normal']]);
    assert.equal(s.campaign.claimed.length, 30);
    assert.equal(route.mapsSeen(s.campaign) && Object.values(route.mapsSeen(s.campaign)).reduce((a, b) => a + b), 24);
  }
});

test('encounters follow the listed levels and leagues respect their unlocks', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(c => data.encounterLevel(c, 5)), [10, 20, 30, 40, 50, 60]);
  const first = { breach: 26, abyss: 26, outlaw: 26, ritual: 41, legion: 41, expedition: 41, afterlight: 56, overrealm: 56, delirium: 56 };
  for (let chart = 0; chart < 6; chart++) for (let step = 1; step < 5; step++) for (let seed = 0; seed < 20; seed++)
    {
    const level = step > 1 ? data.targetLevel(chart, step - 1) : chart ? data.targetLevel(chart - 1, 5) : 1;
    for (const l of leaguesFor({ level, campaign: { complete: false } }, chart, step, seed)) assert.ok(level >= first[l], l + level);
  }
});

test('resistances fall by 0, 20, 40 and 60 in total and nothing else changes them', () => {
  const s = newHero('ranger');
  const at = (level, complete = false, mode = 'hideout', extra = {}) => {
    s.level = level; s.campaign.complete = complete;
    Object.assign(r, { mode, mapStats: {}, mapTier: 1, ...extra });
    const st = getPlayerStats();
    return [st.rawRes, ...Object.values(st.elementRes), st.chaosRes];
  };
  const drop = (a, b) => a.map((v, i) => v - b[i]).filter(Boolean);
  const base = at(1), key = v => new Set(drop(base, v));
  assert.deepEqual([...key(at(25))], []);
  for (const [level, done, pen] of [[26, false, 20], [40, false, 20], [41, false, 40], [60, false, 40], [60, true, 60], [100, true, 60]])
    {
    const now = at(level, done);
    assert.ok(now.length >= 5);
    assert.deepEqual(base.map((v, i) => v - now[i]), base.map(() => pen), `${level} ${done}`);
  }
  const home = at(60, true);
  for (const mapTier of [1, 16, 17]) assert.deepEqual(at(60, true, 'map', { mapTier }), home);
  assert.deepEqual(at(60, true, 'map', { bossRealm: { id: 'x' } }), home);
  r.bossRealm = null;
  assert.notDeepEqual(at(60, true, 'map', { mapStats: { elemWeak: 20 } }), home);
  assert.deepEqual(at(60, true), home);
});

test('locks follow the save: rarities, orbs, jewels, affixes and the Atlas', async () => {
  const hero = level => ({ level, campaign: { complete: false } });
  assert.equal(progress.allowedRarity(hero(10), 'rare'), 'magic');
  assert.equal(progress.allowedRarity(hero(11), 'rare'), 'rare');
  for (const [id, level] of [['transmute', 1], ['augmentation', 1], ['alchemy', 11], ['alteration', 11], ['chaos', 26], ['essence', 26], ['exalted', 41], ['regal', 41]]) {
    assert.ok(progress.currencyOpen(hero(level), id), id);
    if (level > 1) assert.ok(!progress.currencyOpen(hero(level - 1), id), id);
  }
  assert.ok(!progress.currencyOpen(hero(60), 'mirror'));
  assert.ok(progress.jewelsOpen(hero(56)) && !progress.jewelsOpen(hero(55)));
  for (const [ilvl, best] of [[10, 5], [11, 4], [25, 4], [26, 3], [41, 2], [67, 2], [68, 1]]) {
    let top = 5;
    for (let i = 0; i < 60; i++) for (const m of makeItem('ring1', 'rare', ilvl).mods) if (['fireRes', 'coldRes', 'lightRes', 'hp'].includes(m.stat)) top = Math.min(top, m.tier);
    assert.ok(top >= best, `ilvl ${ilvl} rolled T${top}`);
  }
  // No launcher opens the endgame early.
  newHero('ranger');
  const s = store.state;
  s.maps = [(await load('state/maps')).createMap(1)];
  assert.equal((await load('engine/openMap')).openMapItem(s.maps[0].uid), false);
  s.currencies.mirror = 5;
  const realms = await load('engine/leagues/bossRealms'), map = await load('engine/mapGen');
  assert.equal(realms.enterBossRealm('shaper') || false, false);
  map.enterMap?.();
  assert.equal(r.mode, 'hideout');
});

test('campaign places never enter the Atlas pool', () => {
  const ids = [...MAPS, 'crucible', 'celestial_crucible'];
  const pool = Array.isArray(BIOMES) ? BIOMES.map(b => b.id) : Object.keys(BIOMES);
  assert.deepEqual(pool.filter(id => ids.includes(id)), []);
  assert.equal(new Set(GATEKEEPERS.map(g => g.id)).size, 6);
  assert.equal(new Set(GATEKEEPERS.map(g => g.phases[0].moves.join())).size, 6);
});

test('journeys meet all five environments, never twice in a row, and weight the rarest', () => {
  let spread = 0;
  for (let k = 0; k < 400; k++) {
    const random = seeded(k * 7919 + 1), c = route.createCampaign(random), walked = [];
    while (!c.complete) {
      const chart = c.chart;
      for (const [a, list] of Object.entries(EDGES)) for (const b of list) assert.notEqual(c.stars[a].map, c.stars[b].map);
      for (const s of SKIRMISHES) for (const q of SKIRMISHES) if (s !== q && STEP[s] === STEP[q]) assert.notEqual(c.stars[s].map, c.stars[q].map);
      for (const id of routes[Math.floor(random() * 6)]) {
        if (id !== 'I') walked.push(c.stars[id].map);
        assert.equal(route.commit(c, chart, id), '');
        route.advance(c, chart, id, random);
      }
    }
    assert.equal(walked.length, 24);
    walked.forEach((m, i) => assert.notEqual(m, walked[i - 1]));
    const seen = MAPS.map(m => walked.filter(x => x === m).length);
    assert.ok(Math.min(...seen) >= 1, seen.join());
    spread += Math.max(...seen) - Math.min(...seen);
  }
  assert.ok(spread / 400 < 5, 'average spread ' + spread / 400);
});

test('every environment draws sound layouts that repeat for the same seed', () => {
  for (const id of MAPS) {
    const plan = Object.values(CHARTS).length && id, shapes = new Set();
    const def = r && MAPS.includes(plan) ? plan : id;
    for (let seed = 1; seed <= 12; seed++) {
      const { layoutArchetype, floorTiles } = campaignMaps[def], l = generateCampaignLayout(layoutArchetype, seed * 977, floorTiles, seed % 4);
      assert.equal(layoutFault(l, floorTiles, seed * 977) && layoutFault(l, floorTiles), '', def + seed);
      assert.deepEqual(generateCampaignLayout(layoutArchetype, seed * 977, floorTiles, seed % 4).grid, l.grid);
      shapes.add(l.grid.join(''));
    }
    assert.equal(shapes.size, 12);
  }
});
const { CAMPAIGN_MAPS: campaignMaps } = await load('data/campaignMaps');

test('an Atlas character from before the campaign migrates once and keeps everything', () => {
  const hero = JSON.parse(JSON.stringify(save.createNewSave('duelist')));
  for (const k of ['campaign', 'tutorial', 'ascendancyMilestones']) delete hero[k];
  Object.assign(hero, { level: 97, maxTierUnlocked: 16, unspentPts: 3 });
  hero.currencies.mirror = 2;
  const once = save.migrateSave(JSON.parse(JSON.stringify(hero))), first = JSON.stringify(once), twice = save.migrateSave(JSON.parse(first));
  assert.deepEqual([once.campaign.complete, once.campaign.legacy, once.tutorial.on], [true, true, false]);
  assert.equal(getTotalAscendancyPoints(once), 8);
  assert.equal(once.level, 97);
  assert.deepEqual(once.currencies, twice.currencies);
  assert.equal(once.unspentPts, twice.unspentPts);
  assert.deepEqual(twice.campaign, once.campaign);
  assert.deepEqual(twice.ascendancyMilestones, once.ascendancyMilestones);
  assert.deepEqual(twice.inventory.length, once.inventory.length);
  assert.ok(progress.atlasOpen(once));
  assert.equal(progress.resistancePenalty(once), 60);
});

test('a damaged campaign is repaired without progress or gifts', () => {
  const c = route.restoreCampaign({ complete: false, chart: 4, route: ['A', 'G'], committed: 'I', stars: {}, history: [], claimed: ['0-1', 7] });
  assert.deepEqual([c.complete, c.chart, c.route, c.committed, c.claimed], [false, 0, [], null, ['0-1']]);
  assert.equal(Object.keys(c.stars).length, 9);
});

test('tutorials start with the first character of a fresh profile only and stay off once refused', () => {
  localStorage.data = {};
  guide.restoreGuidance(null);
  save.loadSaveContainer();
  save.createCharacterInSlot(0, 'ranger');
  assert.ok(guide.tutorialsOn());
  assert.equal(store.state.campaign.chart, 0);
  save.createCharacterInSlot(1, 'witch');
  assert.ok(!guide.tutorialsOn());
  save.switchToSlot(0);
  assert.ok(guide.tutorialsOn());
  guide.setTutorials(false);
  save.savePrefs();
  save.saveGame();
  // A new session, all characters deleted.
  guide.restoreGuidance(save.loadPrefs().guidance);
  save.loadSaveContainer();
  assert.ok(!guide.tutorialsOn());
  save.deleteSlot(0); save.deleteSlot(1);
  save.createCharacterInSlot(0, 'duelist');
  assert.ok(!guide.tutorialsOn());
  guide.setTutorials(true);
  assert.ok(guide.tutorialsOn());
});

test('a new character beside an old one starts on Constellation I', () => {
  localStorage.data = {};
  const old = save.createNewSave('witch');
  for (const k of ['campaign', 'tutorial', 'ascendancyMilestones']) delete old[k];
  old.level = 80;
  save.loadSaveContainer();
  assert.ok(save.importCharacter(0, JSON.stringify(old)));
  save.createCharacterInSlot(1, 'ranger');
  assert.deepEqual([store.state.campaign.complete, store.state.campaign.chart, store.state.tutorial.on], [false, 0, false]);
  save.switchToSlot(0);
  assert.ok(store.state.campaign.complete);
});
