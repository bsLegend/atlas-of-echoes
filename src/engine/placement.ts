import { courtPedestals, pedestalWidth } from '../data/arcana';
import { spread } from './ailments';
import { TILE_SIZE } from '../data/constants';
import { hideoutFloor } from '../data/hideout';
import { runtime } from '../state/store';
import type { Enemy } from '../types';

function isFloor(tx: number, ty: number) {
  return tx >= 0 && ty >= 0 && tx < runtime.mapW && ty < runtime.mapH
    && runtime.grid[ty * runtime.mapW + tx] === 1;
}

/** Replaces the floor with one round arena in the middle of the map. */
export function carveArena(r: number) {
  const { grid, mapW } = runtime, x = Math.floor(mapW / 2) * TILE_SIZE + 32;
  for (let i = 0; i < grid.length; i++) grid[i] = Number(Math.hypot(i % mapW * TILE_SIZE + 32 - x, Math.floor(i / mapW) * TILE_SIZE + 32 - x) <= r);
  return { x, y: x, r };
}

function overlapsPedestal(x:number,y:number,radius:number){
  const arena=runtime.leagues?.arcana?.arena;
  if(!arena) return false;
  const limit=pedestalWidth/2+radius;
  for(const p of courtPedestals){
    // Project the offset onto the pedestal's rotated sides.
    const dx=x-arena.x-p.x,dy=y-arena.y-p.z;
    if(Math.abs(dx*p.cos+dy*p.sin)<limit && Math.abs(dy*p.cos-dx*p.sin)<limit) return true;
  }
  return false;
}

export function isWalkable(x: number, y: number) {
  if (runtime.mode === 'hideout') return hideoutFloor(x, y);
  return isFloor(Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE)) && !overlapsPedestal(x,y,14);
}

// Walk the tile boundaries in flight order. A fast arrow can cross an entire
// blocked tile between two walkable endpoints.
export function projectileWallTime(x:number, y:number, vx:number, vy:number, duration:number) {
  if (runtime.mode === 'hideout') {
    const speed = Math.hypot(vx,vy), step = 8/speed;
    if (!speed) return Infinity;
    for (let t=step; t<=duration; t+=step) if (!hideoutFloor(x+vx*t,y+vy*t)) return t;
    return hideoutFloor(x+vx*duration,y+vy*duration) ? Infinity : duration;
  }
  let col = Math.floor(x/TILE_SIZE), row = Math.floor(y/TILE_SIZE);
  const sx = Math.sign(vx), sy = Math.sign(vy);
  let tx = vx ? ((col + (vx>0 ? 1 : 0))*TILE_SIZE-x)/vx : Infinity;
  let ty = vy ? ((row + (vy>0 ? 1 : 0))*TILE_SIZE-y)/vy : Infinity;
  while (Math.min(tx,ty) <= duration) {
    const t = Math.min(tx,ty);
    if (tx===t) { col += sx; tx += TILE_SIZE/Math.abs(vx); }
    if (ty===t) { row += sy; ty += TILE_SIZE/Math.abs(vy); }
    if (!isFloor(col,row)) return t;
  }
  return Infinity;
}

export function skillLanding(tx:number,ty:number,range=Infinity) {
  const {x,y} = runtime.player;
  const angle = Math.atan2(ty-y,tx-x);
  const d = Math.min(range,Math.hypot(tx-x,ty-y));
  if (d===range) { tx=x+Math.cos(angle)*d; ty=y+Math.sin(angle)*d; }
  if (!runtime.grid?.length || isWalkable(tx,ty)) return {x:tx,y:ty};
  for (let r=4;r<=TILE_SIZE*3;r+=4) {
    for (let i=0;i<24;i++) {
      const px=tx+r*Math.cos(i*Math.PI/12), py=ty+r*Math.sin(i*Math.PI/12);
      if (Math.hypot(px-x,py-y)<=range && isWalkable(px,py)) return {x:px,y:py};
    }
  }
  return movementLanding(x,y,angle,d);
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
  if (overlapsPedestal(x,y,r)) return false;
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
