import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile:false, server:{ middlewareMode:true, hmr:false, ws:false }, optimizeDeps:{ noDiscovery:true },
});
after(() => server.close());
const { runtime } = await server.ssrLoadModule('/src/state/store.ts');
const { movementLanding, addEnemy, isWalkable } = await server.ssrLoadModule('/src/engine/placement.ts');

function map(...rows) {
  runtime.mode = 'map';
  runtime.mapW = rows[0].length;
  runtime.mapH = rows.length;
  runtime.grid = Uint8Array.from(rows.join(''), Number);
  runtime.enemies = [];
}

test('movement crosses walls and backs up from blocked or out-of-map endpoints', () => {
  map('10010');
  assert.deepEqual(movementLanding(32, 32, 0, 192), { x:224, y:32 });
  for (const range of [270, 300]) {
    const { x, y } = movementLanding(32, 32, 0, range);
    assert.ok(x >= 192 && x < 256 && isWalkable(x, y));
  }
  assert.ok(movementLanding(32, 32, 0, 150).x < 64);
  assert.deepEqual(movementLanding(0, 32, Math.PI, 100), { x:0, y:32 });
});

test('spawn clearance uses the current mob size even at a reused pack position', () => {
  map('010');
  const normal = { x:80, y:32, r:15 };
  addEnemy(normal);
  assert.equal(normal.x, 80);
  for (const x of [80, 20, -40, 200]) {
    const mob = { x, y:32, r:28 };
    addEnemy(mob);
    assert.equal(runtime.enemies.at(-1), mob);
    assert.ok(mob.x - mob.r >= 64 && mob.x + mob.r <= 128);
  }
});

test('large bosses require surrounding floor and never spawn in solid walls', () => {
  map('0111', '0111', '0111');
  const boss = { x:32, y:32, r:38 };
  addEnemy(boss);
  assert.deepEqual(runtime.enemies, [{ x:160, y:96, r:38 }]);
  map('000');
  addEnemy({ x:32, y:32, r:15 });
  assert.equal(runtime.enemies.length, 0);
});

test('Overrealm keeper spawns on floor when its requested position is a wall', async () => {
  const canvas = { getContext:()=>({}), style:{}, addEventListener(){} };
  globalThis.document = { getElementById:()=>canvas, createElement:()=>canvas, addEventListener(){} };
  globalThis.window = { addEventListener(){} };
  const { spawnLeagueMob } = await server.ssrLoadModule('/src/engine/leagues/shared.ts');
  map('000', '010', '010');
  const keeper = spawnLeagueMob(96, 32, 'juggernaut', 'rare', { overrealmRole:'keeper', isLeagueBoss:true });
  assert.equal(runtime.enemies[0], keeper);
  assert.ok(isWalkable(keeper.x, keeper.y - keeper.r));
  assert.equal(keeper.overrealmRole, 'keeper');
});
