import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const listeners = {}, classes = new Set();
globalThis.window = { addEventListener: (type, f) => { listeners[type] = f; } };
globalThis.document = { addEventListener() {}, getElementById: () => null, body: { classList: { add: c => classes.add(c), remove: c => classes.delete(c) } } };
globalThis.matchMedia = () => ({ matches: false });
let clock = 0;
performance.now = () => clock * 1000;
const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true } });
after(() => server.close());
const load = path => server.ssrLoadModule('/src/' + path + '.ts');
const { runtime } = await load('state/store');
const { mobLabel, readMap } = await load('ui/mapTracker');
const { idleActive, idleView, initIdleCam } = await load('ui/idleCam');

test('more than 250 monsters are rounded off', () => {
  assert.deepEqual([251, 250, 249, 0].map(mobLabel), ['>250', '250', '249', '0']);
});

test('finished leagues and a dead boss stay listed with nothing left', () => {
  const boss = { isBoss: true };
  runtime.enemies = [boss, {}, { dead: true }];
  runtime.leagues = { breaches: [{ state: 'idle' }, { state: 'done' }], abysses: [], overrealm: [{}], mirage: {} };
  const left = () => Object.fromEntries(readMap().found.map(f => [f.id, f.left + '/' + f.total]));
  assert.equal(readMap().mobs, 2);
  assert.deepEqual(left(), { boss: '1/1', breach: '1/2', mirage: '1/1', overrealm: '1/1' });
  boss.dead = true;
  runtime.leagues.overrealm = [];
  delete runtime.leagues.mirage;
  runtime.leagues.breaches.pop();
  runtime.leagues.breaches[0].state = 'done';
  assert.deepEqual(left(), { boss: '0/1', breach: '0/2', mirage: '0/1', overrealm: '0/1' });
  // The next map starts over.
  runtime.leagues = { breaches: [] };
  assert.deepEqual(left(), {});
});

test('the idle camera waits 60 seconds for a key or click, also in a menu', () => {
  Object.assign(runtime, { mode: 'hideout', modalOpen: 'inventory', keys: {} });
  initIdleCam();
  const event = () => ({ clientX: 50, clientY: 50, stopped: 0, preventDefault() {}, stopPropagation() { this.stopped++; } });
  const at = seconds => { clock = seconds; idleView(seconds); return idleActive(); };
  at(0); listeners.keydown(event());
  assert.equal(at(59), false);
  listeners.mousedown(event());
  listeners.mousemove(event());
  clock = 100; listeners.mousemove({ ...event(), clientX: 300 });
  assert.equal(at(118), false);
  assert.equal(at(119.5), true);
  assert.ok(classes.has('idle-view'));
  const key = event();
  listeners.keydown(key);
  assert.equal(idleActive(), false);
  assert.equal(key.stopped, 1);
  runtime.mode = 'map';
  assert.equal(at(400), false);
});
