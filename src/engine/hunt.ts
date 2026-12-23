import { TILE_SIZE } from '../data/constants';
import { runtime } from '../state/store';
import type { Enemy } from '../types';
import { isWalkable } from './placement';

type Point = { x: number; y: number };

// Walking distance in tiles from every floor tile to the player. Rebuilt only when the player enters another tile.
let steps = new Uint16Array(0), queue = new Uint16Array(0), builtFor: unknown = null, builtAt = -1;

function updateSteps() {
  const { grid, mapW, mapH, player } = runtime;
  const goal = Math.floor(player.y / TILE_SIZE) * mapW + Math.floor(player.x / TILE_SIZE);
  if (grid === builtFor && goal === builtAt) return;
  builtFor = grid;
  builtAt = goal;
  if (steps.length !== mapW * mapH) {
    steps = new Uint16Array(mapW * mapH);
    queue = new Uint16Array(mapW * mapH);
  }
  steps.fill(0xffff);
  if (!(goal >= 0 && goal < steps.length)) return;
  steps[goal] = 0;
  queue[0] = goal;
  for (let head = 0, tail = 1; head < tail; head++) {
    const at = queue[head], x = at % mapW;
    for (const next of [x ? at - 1 : -1, x < mapW - 1 ? at + 1 : -1, at - mapW, at + mapW]) {
      if (next < 0 || next >= steps.length || grid[next] !== 1 || steps[next] !== 0xffff) continue;
      steps[next] = steps[at] + 1;
      queue[tail++] = next;
    }
  }
}

function inSight(from: Point, to: Point, dist: number) {
  for (let d = 24; d < dist; d += 24) {
    if (!isWalkable(from.x + (to.x - from.x) * d / dist, from.y + (to.y - from.y) * d / dist)) return false;
  }
  return true;
}

/** Unit direction for a hunter, around walls if necessary. `clear` means nothing stands between it and the target. */
export function huntDirection(e: Enemy, target: Point, dist: number, dt: number) {
  e.huntCd = (e.huntCd ?? 0) - dt;
  if (e.huntCd <= 0) {
    e.huntCd = .2 + Math.random() * .15;
    e.huntClear = dist < 1400 && inSight(e, target, dist);
  }
  const straight = { x: (target.x - e.x) / (dist || 1), y: (target.y - e.y) / (dist || 1), clear: true };
  if (e.huntClear) return straight;
  updateSteps();
  const { mapW } = runtime, tx = Math.floor(e.x / TILE_SIZE), ty = Math.floor(e.y / TILE_SIZE);
  const at = (x: number, y: number) => x < 0 || x >= mapW ? 0xffff : steps[y * mapW + x] ?? 0xffff;
  let best = at(tx, ty), bx = 0, by = 0;
  for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
    // A diagonal step needs both neighbours open, or the hunter would catch on the corner.
    if (ox && oy && (at(tx + ox, ty) === 0xffff || at(tx, ty + oy) === 0xffff)) continue;
    const n = at(tx + ox, ty + oy);
    if (n < best) { best = n; bx = ox; by = oy; }
  }
  if (!bx && !by) return straight;
  const x = (tx + bx + .5) * TILE_SIZE - e.x, y = (ty + by + .5) * TILE_SIZE - e.y, d = Math.hypot(x, y) || 1;
  return { x: x / d, y: y / d, clear: false };
}
