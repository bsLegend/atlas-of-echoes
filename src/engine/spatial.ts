import { applyDamage, createHitBatch, settleSplash } from './combat';

import { runtime, state } from '../state/store';



function spatialCellKey(gx: number, gy: number): number {
  return (gx + 512) * 2048 + (gy + 512);
}

/** How far a colossal body reaches beyond that of an ordinary boss. Range checks measure to its surface. */
export const bulk = (e: { r?: number }) => Math.max(0, (e.r || 15) - 60);
// Colossal bodies span many cells, so every search looks at them directly.
const giants: typeof runtime.enemies = [];
const spareCells: (typeof runtime.enemies)[] = [];
let largestRadius = 0;
export function rebuildSpatial() {
  largestRadius = 0;
  for (const cell of runtime.spatial.values()) {
    cell.length = 0;
    spareCells.push(cell);
  }
  runtime.spatial.clear();
  giants.length = 0;
  for (let i=0; i<runtime.enemies.length; i++) {
    const e = runtime.enemies[i]; if (!e || e.dead || (e.inStasis && e.brokenOut)) continue;
    largestRadius = Math.max(largestRadius, e.r || 15);
    if (bulk(e)) { giants.push(e); continue; }
    const k = spatialCellKey(Math.floor(e.x/160), Math.floor(e.y/160));
    let cell = runtime.spatial.get(k); if (!cell) { cell=spareCells.pop() ?? []; runtime.spatial.set(k, cell); }
    cell.push(e);
  }
}

export function findEnemiesNear(x, y, radius, limit=80) {
  const res = [], r2 = radius*radius;
  for (const e of giants) if (!e.dead && (e.x-x)**2 + (e.y-y)**2 <= (radius+bulk(e))**2) { res.push(e); if (res.length>=limit) return res; }
  const minX=Math.floor((x-radius)/160), maxX=Math.floor((x+radius)/160);
  const minY=Math.floor((y-radius)/160), maxY=Math.floor((y+radius)/160);
  for (let gy=minY; gy<=maxY; gy++) for (let gx=minX; gx<=maxX; gx++) {
    const cell = runtime.spatial.get(spatialCellKey(gx, gy)); if (!cell) continue;
    for (let i=0; i<cell.length; i++) {
      const e = cell[i]; if (!e || e.dead || (e.inStasis && e.brokenOut)) continue;
      const dx=e.x-x, dy=e.y-y;
      if (dx*dx+dy*dy <= r2) { res.push(e); if (res.length>=limit) return res; }
    }
  }
  return res;
}

// The old hit radius includes a normal monster's 15-unit body.
export function projectileContacts(x:number, y:number, endX:number, endY:number, hitRadius:number, seen:Set<any>) {
  const dx = endX-x, dy = endY-y, lengthSq = dx*dx + dy*dy;
  const width = Math.max(0,hitRadius-15);
  const reach = Math.sqrt(lengthSq)/2 + width + largestRadius;
  const candidates = findEnemiesNear(x+dx/2, y+dy/2, reach, Infinity);
  if (runtime.mode === 'hideout') {
    const dummy = runtime.props.find(prop => prop.type === 'dummy');
    if (dummy) candidates.push({isDummy:true, id:'dummy', x:dummy.x, y:dummy.y, r:19});
  }
  const contacts = [];
  for (const target of candidates) {
    if (seen.has(target.id)) continue;
    const rx = target.x-x, ry = target.y-y, radius = width + (target.r || 15);
    const gap = rx*rx + ry*ry - radius*radius;
    let t = 0;
    if (gap > 0) {
      // First intersection of the segment with the expanded target circle.
      const dot = rx*dx + ry*dy;
      const discriminant = dot*dot - lengthSq*gap;
      if (dot <= 0 || discriminant < 0) continue;
      t = (dot - Math.sqrt(discriminant))/lengthSq;
      if (t > 1) continue;
    }
    contacts.push({target,t});
  }
  return contacts.sort((a,b) => a.t-b.t);
}

type Burst = {
  targets: typeof runtime.enemies; index: number; depth: number;
  sourceSkillId: string | null; dmg: number; elem: string; dmgMap: Record<string, any> | null; hitOpts: Record<string, any>;
};
let buffered = false;
let owner: typeof state, world: typeof runtime.enemies;
const bursts: Burst[] = [];

export function enableBufferedHits() { buffered = true; }

function checkWorld() {
  if (owner !== state || world !== runtime.enemies || runtime.mode !== 'map') {
    bursts.length = 0;
    owner = state;
    world = runtime.enemies;
  }
}

// Each slice shares one stat snapshot until a hit changes combat state.
// The target lists are captured at impact, so movement cannot add new victims.
export function drainBursts(deadline: number) {
  checkWorld();
  if (!bursts.length || runtime.modalOpen || performance.now() >= deadline) return;
  const batch = createHitBatch([]);
  const previousDepth = runtime._explodeDepth;
  let head = 0;
  try {
    while (head < bursts.length && performance.now() < deadline) {
      const burst = bursts[head];
      runtime._explodeDepth = burst.depth;
      const target = burst.targets[burst.index++];
      if (!target.dead) {
        applyDamage(target, burst.dmg, burst.elem, [], burst.sourceSkillId, false, true, burst.dmgMap, burst.hitOpts, batch);
        if (bursts[head] !== burst || world !== runtime.enemies || owner !== state || runtime.mode !== 'map') {
          head = 0;
          checkWorld();
          break;
        }
      }
      if (burst.index === burst.targets.length) head++;
      if (runtime.modalOpen) break;
    }
  } finally {
    runtime._explodeDepth = previousDepth;
    if (head) bursts.splice(0, head);
  }
}

export function hitEnemiesInRadius(x, y, rad, dmg, elem, supps, sourceSkillId, canCombo, isTriggered=false, dmgMap=null, hitOpts: Record<string, any> = {}) {
  // Snapshot targets before any nested hits, movement or death effects.
  const targets = hitOpts.exactRadius ? findEnemiesNear(x, y, rad, Infinity) : findEnemiesNear(x, y, rad+24, 120);
  if (buffered && runtime.mode === 'map' && isTriggered && (!sourceSkillId || sourceSkillId==='herald_ice') && !canCombo && !supps.length && targets.length) {
    checkWorld();
    if (targets.length >= 12 || bursts.length) {
      bursts.push({ sourceSkillId, targets, index:0, depth:runtime._explodeDepth || 0, dmg, elem, dmgMap, hitOpts });
      return;
    }
  }
  const batch = targets.length > 1 ? createHitBatch(supps) : undefined;
  for (const e of targets) applyDamage(e, dmg, elem, supps, sourceSkillId, canCombo, isTriggered, dmgMap, hitOpts, batch);
  if (runtime.mode === 'hideout') {
    const dummy = runtime.props.find(pr => pr.type === 'dummy');
    if (dummy && Math.hypot(dummy.x-x, dummy.y-y) <= rad + (hitOpts.exactRadius ? 0 : 28))
      applyDamage({ isDummy:true, x:dummy.x, y:dummy.y }, dmg, elem, supps, sourceSkillId, canCombo, isTriggered, dmgMap, hitOpts);
  }
  settleSplash(hitOpts.strike,{x,y});
}
