import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile:false, server:{ middlewareMode:true, hmr:false, ws:false }, optimizeDeps:{ noDiscovery:true },
});
after(() => server.close());
const el = { getContext:()=>({}), style:{}, classList:{ remove(){}, add(){}, toggle(){}, contains:()=>false }, addEventListener(){} };
const badge = { getAttribute(name) { return this[name]; } };
globalThis.document = { getElementById:id=>id === 'leagueHudBadge' ? badge : el, createElement:()=>el, addEventListener(){} };
globalThis.window = { addEventListener(){} };
const { runtime, setState } = await server.ssrLoadModule('/src/state/store.ts');
const { createNewSave } = await server.ssrLoadModule('/src/state/save.ts');
const { updateLeagues } = await server.ssrLoadModule('/src/engine/leagues/updateLeagues.ts');
const { MAX_CONCURRENT_BREACH_MOBS: cap } = await server.ssrLoadModule('/src/data/leagues.ts');
const { onLeagueEnemyKilled } = await server.ssrLoadModule('/src/engine/leagues/shared.ts');
const { generateEndgameMap } = await server.ssrLoadModule('/src/engine/mapGen.ts');
const { BIOMES } = await server.ssrLoadModule('/src/data/biomes.ts');
const { ATLAS_CLUSTERS } = await server.ssrLoadModule('/src/data/atlasTree.ts');
const store = await server.ssrLoadModule('/src/state/store.ts');

test('overlapping breaches open and refill independently at the mob cap', t => {
  t.after(() => clearTimeout(el._t));
  setState(createNewSave('berserker'));
  runtime.mapW = runtime.mapH = 32;
  runtime.grid = new Uint8Array(32 * 32).fill(1);
  runtime.player.x = runtime.player.y = 1024;
  runtime.leagues.breaches = [1, 2].map(id => ({
    id, x:1024, y:1024, state:id === 1 ? 'open' : 'closed',
    radius:26, maxR:410, timer:15, maxTimer:15, spawnCd:0, hands:[],
  }));
  const alive = id => runtime.enemies.filter(e => !e.dead && e.breachId === id);
  runtime.enemies = Array.from({ length:cap }, () => ({ isBreach:true, breachId:1 }));
  updateLeagues(0);
  assert.equal(badge.src, './assets/leagues/breach-badge.png');
  assert.equal(alive(1).length, cap);
  assert.ok(alive(2).length > 0);

  for (let i = 0; i < 30; i++) updateLeagues(0.25);
  assert.equal(alive(2).length, cap);
  alive(2)[0].dead = true;
  updateLeagues(0.25);
  assert.equal(alive(1).length, cap);
  assert.equal(alive(2).length, cap);
});

// Kill extensions keep the timer full, so the Breach lasts as long as it may.
function secondsOpen(br) {
  let time = 0;
  while (br.state === 'open' && time < 40) {
    for (let i = 0; i < 24; i++) onLeagueEnemyKilled({ isBreach:true, breachId:br.id });
    updateLeagues(0.1);
    time += 0.1;
    runtime.enemies = [];
  }
  return time;
}

test('each Breach has its own maximum duration', t => {
  t.after(() => clearTimeout(el._t));
  const nodes = ATLAS_CLUSTERS.find(c => c.id === 'c_br_sp2').nodes.map(n => 'c_br_sp2_' + n.suffix);
  for (const [allocated, start, max] of [[[], 11, 15], [nodes, 17, 26]]) {
    setState(createNewSave('berserker'));
    store.state.atlasLoadouts[0].nodes = ['atlas_origin', ...allocated];
    for (let seed = 1; seed < 80; seed++) {
      generateEndgameMap(BIOMES[0], 1, [], { mapSeed:seed });
      if (runtime.leagues.breaches.length) break;
    }
    const br = runtime.leagues.breaches[0];
    assert.equal(br.timer, start);
    runtime.leagues = { ...runtime.leagues, breaches:[br], abysses:[], rituals:[], legions:[], expeditions:[], afterlights:[], outlaws:[] };
    runtime.enemies = [];
    Object.assign(runtime.player, { x:br.x, y:br.y });
    updateLeagues(0);
    assert.equal(br.state, 'open');
    assert.equal(br.maxDuration, max);
    assert.ok(Math.abs(secondsOpen(br) - max) < 0.15);

    // The Breach of The Green Maw has no limit of its own.
    const special = { ...br, state:'open', timer:15, maxTimer:15, elapsed:0, kills:0, hands:[], maxDuration:undefined };
    runtime.leagues.breaches = [special];
    assert.ok(Math.abs(secondsOpen(special) - 15) < 0.15);
  }
});
