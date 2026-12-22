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
