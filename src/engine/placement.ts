import { spread } from './ailments';
import { TILE_SIZE } from '../data/constants';
import { runtime } from '../state/store';
import type { Enemy } from '../types';

function isFloor(tx: number, ty: number) {
  return tx >= 0 && ty >= 0 && tx < runtime.mapW && ty < runtime.mapH
    && runtime.grid[ty * runtime.mapW + tx] === 1;
}

export function isWalkable(x: number, y: number) {
  return isFloor(Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE));
}

export function movementLanding(x: number, y: number, angle: number, range: number) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  // Only the landing needs floor. Back up along the cast if the endpoint is blocked.
  for (let d = range; d > 0; d -= 2) {
    const tx = x + dx * d, ty = y + dy * d;
    if (isWalkable(tx, ty)) return { x: tx, y: ty };
  }
  return { x, y };
}

export function fits(x: number, y: number, r: number) {
  for (let ty = Math.floor((y - r) / TILE_SIZE); ty * TILE_SIZE < y + r; ty++) {
    for (let tx = Math.floor((x - r) / TILE_SIZE); tx * TILE_SIZE < x + r; tx++) {
      if (!isFloor(tx, ty)) return false;
    }
  }
  return true;
}

export function addEnemy(mob: Enemy) {
  const { x, y, r } = mob;
  if (!fits(x, y, r)) {
    // Search outward from the requested tile, including for bosses wider than one tile.
    const cx = Math.max(0, Math.min(runtime.mapW - 1, Math.floor(x / TILE_SIZE)));
    const cy = Math.max(0, Math.min(runtime.mapH - 1, Math.floor(y / TILE_SIZE)));
    let best = Infinity;
    for (let ring = 0; ring < Math.max(runtime.mapW, runtime.mapH) && best === Infinity; ring++) {
      for (let ty = cy - ring; ty <= cy + ring; ty++) {
        for (let tx = cx - ring; tx <= cx + ring; tx++) {
          if (Math.max(Math.abs(tx - cx), Math.abs(ty - cy)) !== ring || !isFloor(tx, ty)) continue;
          const px = (tx + 0.5) * TILE_SIZE, py = (ty + 0.5) * TILE_SIZE;
          const distance = Math.hypot(px - x, py - y);
          if (distance < best && fits(px, py, r)) {
            mob.x = px;
            mob.y = py;
            best = distance;
          }
        }
      }
    }
    if (best === Infinity) return;
  }
  if (runtime.mirage?.wish === 'winter') {
    spread(mob, [{ type:'chill', magnitude:.20, remaining:Infinity, maxDuration:Infinity }]);
    mob.speed *= .7;
  }
  runtime.enemies.push(mob);
}
