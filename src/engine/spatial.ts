import { applyDamage, createHitBatch } from './combat';

import { runtime } from '../state/store';



function spatialCellKey(gx: number, gy: number): number {
  return (gx + 512) * 2048 + (gy + 512);
}

const spareCells: (typeof runtime.enemies)[] = [];
export function rebuildSpatial() {
  for (const cell of runtime.spatial.values()) {
    cell.length = 0;
    spareCells.push(cell);
  }
  runtime.spatial.clear();
  for (let i=0; i<runtime.enemies.length; i++) {
    const e = runtime.enemies[i]; if (!e || e.dead || (e.inStasis && e.brokenOut)) continue;
    const k = spatialCellKey(Math.floor(e.x/160), Math.floor(e.y/160));
    let cell = runtime.spatial.get(k); if (!cell) { cell=spareCells.pop() ?? []; runtime.spatial.set(k, cell); }
    cell.push(e);
  }
}

export function findEnemiesNear(x, y, radius, limit=80) {
  const res = [], r2 = radius*radius;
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

export function hitEnemiesInRadius(x, y, rad, dmg, elem, supps, sourceSkillId, canCombo, isTriggered=false, dmgMap=null, hitOpts: Record<string, any> = {}) {
  // Snapshot targets before any nested hits, movement or death effects.
  const targets = findEnemiesNear(x, y, rad+24, 120);
  const batch = targets.length > 1 ? createHitBatch(supps) : undefined;
  for (const e of targets) applyDamage(e, dmg, elem, supps, sourceSkillId, canCombo, isTriggered, dmgMap, hitOpts, batch);
  if (runtime.mode === 'hideout') {
    const dummy = runtime.props.find(pr => pr.type === 'dummy');
    if (dummy && Math.hypot(dummy.x-x, dummy.y-y) <= rad+28)
      applyDamage({ isDummy:true, x:dummy.x, y:dummy.y }, dmg, elem, supps, sourceSkillId, canCombo, isTriggered, dmgMap, hitOpts);
  }
}
