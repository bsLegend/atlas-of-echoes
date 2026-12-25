import type { AscendancyDef, AscendancyId, SaveState } from '../types';
import { ASCENDANCIES } from '../data/ascendancies';
import { runtime, state } from '../state/store';
import { emit } from '../events';

/** Saved awards of two points each. The trials belong to the Constellation Path, the others to Atlas map bosses. */
export const ASCENDANCY_MILESTONES = ['trial1', 'trial2', 'map6', 'map12'] as const;
export type AscendancyMilestone = typeof ASCENDANCY_MILESTONES[number];
export const MILESTONE_TEXT: Record<AscendancyMilestone, string> = {
  trial1: 'Trial of Ascendancy in Constellation III (level 25)', trial2: 'Gatekeeper of Constellation V (level 50)',
  map6: 'First T6 map boss', map12: 'First T12 map boss'
};
type Milestones = Pick<SaveState, 'ascendancyMilestones'>;
export const getTotalAscendancyPoints = (save: Milestones = state) =>
  ASCENDANCY_MILESTONES.filter(m => save.ascendancyMilestones?.includes(m)).length * 2;
export const nextMilestone = (save: Milestones = state) => ASCENDANCY_MILESTONES.find(m => !save.ascendancyMilestones?.includes(m));

/** Awards that a character from before the campaign has already earned by level or by map clears. */
export function legacyMilestones(save: SaveState): AscendancyMilestone[] {
  const best = Math.max((save.maxTierUnlocked || 1) - 1, ...(Array.isArray(save.atlasClearedTiers) ? save.atlasClearedTiers.map(Number).filter(Number.isFinite) : []));
  return ['trial1', 'trial2', ...(save.level >= 75 || best >= 6 ? ['map6' as const] : []), ...(save.level >= 100 || best >= 12 ? ['map12' as const] : [])];
}

export function getSpentAscendancyPoints(ids: string[], def: AscendancyDef | null) {
  return def?.nodes.filter(n => n.type !== 'origin' && ids.includes(n.id)).length ?? 0;
}

const definitions = Object.values(ASCENDANCIES);
export const optionsFor = (classId: string) => definitions.filter(d => d.baseClass === classId);
export const currentAscendancy = (save = state) => ASCENDANCIES[save.ascendancyId] ?? null;
export const availablePoints = (save = state) => getTotalAscendancyPoints(save) -
  getSpentAscendancyPoints(save.allocatedAscendancyNodes, currentAscendancy(save));

/** Pays an award once. Returns false when the character already has it. */
export function awardAscendancy(id: AscendancyMilestone) {
  if (state.ascendancyMilestones.includes(id)) return false;
  state.ascendancyMilestones = [...state.ascendancyMilestones, id];
  if (optionsFor(state.classId).length) emit('ASCENDANCY_MILESTONE_REACHED', id);
  return true;
}

/** The first boss clears of a T6 and a T12 map, or anything above them. */
export function creditMapClear(tier: number) {
  if (tier >= 6) awardAscendancy('map6');
  if (tier >= 12) awardAscendancy('map12');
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
  save.ascendancyMilestones = Array.isArray(save.ascendancyMilestones)
    ? ASCENDANCY_MILESTONES.filter(m => save.ascendancyMilestones.includes(m)) : legacyMilestones(save);
  const budget = getTotalAscendancyPoints(save);
  const def = budget ? optionsFor(save.classId).find(d=>d.id===save.ascendancyId) : null;
  const ids = Array.isArray(save.allocatedAscendancyNodes) ? save.allocatedAscendancyNodes : [];
  save.ascendancyId = def?.id ?? null;
  save.allocatedAscendancyNodes = def ? [...reachable(def,ids,budget)] : [];
}

export function chooseAscendancy(id: AscendancyId, save = state) {
  if (save.ascendancyId || !getTotalAscendancyPoints(save) ||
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
