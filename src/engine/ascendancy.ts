import type { AscendancyDef, AscendancyId, SaveState } from '../types';
import { ASCENDANCIES } from '../data/ascendancies';
import { runtime, state } from '../state/store';
import { emit } from '../events';

export const ASCENDANCY_MILESTONES = [25, 50, 75, 100] as const;
export const getTotalAscendancyPoints = (level: number) =>
  Math.min(8, ASCENDANCY_MILESTONES.filter(m => level >= m).length * 2);

export function getSpentAscendancyPoints(ids: string[], def: AscendancyDef | null) {
  return def?.nodes.filter(n => n.type !== 'origin' && ids.includes(n.id)).length ?? 0;
}

const definitions = Object.values(ASCENDANCIES);
export const optionsFor = (classId: string) => definitions.filter(d => d.baseClass === classId);
export const currentAscendancy = (save = state) => ASCENDANCIES[save.ascendancyId] ?? null;
export const availablePoints = (save = state) => getTotalAscendancyPoints(save.level) -
  getSpentAscendancyPoints(save.allocatedAscendancyNodes, currentAscendancy(save));

export function checkAscendancyMilestone() {
  if (ASCENDANCY_MILESTONES.some(m => m === state.level) && optionsFor(state.classId).length)
    emit('ASCENDANCY_MILESTONE_REACHED', state.level);
}

// Walk only paid nodes from the free start, independent of export or save order.
function reachable(def: AscendancyDef, ids: string[], budget = Infinity) {
  const valid = new Set([def.nodes.find(n=>n.type==='origin').id]);
  let choice = false;
  for (const id of valid) {
    for (const next of def.nodes.find(n=>n.id===id).connections) {
      const node = def.nodes.find(n=>n.id===next);
      if (valid.has(next) || !ids.includes(next) || (choice && node.choice)) continue;
      if (valid.size > budget) return valid;
      valid.add(next);
      choice ||= node.choice;
    }
  }
  return valid;
}

export function reconcileAscendancy(save: SaveState) {
  const budget = getTotalAscendancyPoints(save.level);
  const def = budget ? optionsFor(save.classId).find(d=>d.id===save.ascendancyId) : null;
  const ids = Array.isArray(save.allocatedAscendancyNodes) ? save.allocatedAscendancyNodes : [];
  save.ascendancyId = def?.id ?? null;
  save.allocatedAscendancyNodes = def ? [...reachable(def,ids,budget)] : [];
}

export function chooseAscendancy(id: AscendancyId, save = state) {
  if (save.ascendancyId || !getTotalAscendancyPoints(save.level) ||
      !optionsFor(save.classId).some(d => d.id === id)) return false;
  save.ascendancyId = id;
  reconcileAscendancy(save);
  return true;
}

export function ascendancyPath(id: string, refund = false, save = state): string[] {
  const def = currentAscendancy(save);
  const target = def?.nodes.find(n=>n.id===id);
  const ids = save.allocatedAscendancyNodes;
  if (!target || target.type==='origin' || ids.includes(id)!==refund) return [];
  if (refund) {
    const kept = reachable(def,ids.filter(x=>x!==id));
    return ids.filter(x=>!kept.has(x));
  }
  if (target.choice && def.nodes.some(n=>n.choice && ids.includes(n.id))) return [];
  const paths = new Map<string,string[]>(ids.map(x=>[x,[]]));
  for (const [from,path] of paths) {
    for (const next of def.nodes.find(n=>n.id===from).connections) {
      if (next===id) return [...path,next];
      if (!paths.has(next)) paths.set(next,[...path,next]);
    }
  }
  return [];
}

export function changeAscendancyNode(id: string, refund = false, save = state) {
  const path = ascendancyPath(id, refund, save);
  if (!path.length || (!refund && path.length > availablePoints(save))) return false;
  const ids = save.allocatedAscendancyNodes;
  const next = refund ? ids.filter(x => !path.includes(x)) : [...ids, ...path];
  save.allocatedAscendancyNodes = next;
  return true;
}

export function resetAscendancy(save = state) {
  if (!currentAscendancy(save) || runtime.mode !== 'hideout' || !(save.currencies.chaos >= 5)) return false;
  save.currencies.chaos -= 5;
  save.ascendancyId = null;
  save.allocatedAscendancyNodes = [];
  return true;
}

// Allocation changes replace the array. Reuse its resolved flags during repeated hit calculations.
let cachedIds: string[];
let effects: Record<string, boolean> = {};
export function ascendancyFlags() {
  if (cachedIds !== state.allocatedAscendancyNodes) {
    cachedIds = state.allocatedAscendancyNodes;
    effects = {};
    for (const node of currentAscendancy()?.nodes ?? []) {
      if (node.effectFlag && cachedIds.includes(node.id)) effects[node.effectFlag] = true;
    }
  }
  return effects;
}

export const inventoryCapacity = () => 40;
