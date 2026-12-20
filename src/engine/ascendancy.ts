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

// Rebuild in branch order so duplicates, foreign nodes and disconnected descendants cannot survive migration.
export function reconcileAscendancy(save: SaveState) {
  const budget = getTotalAscendancyPoints(save.level);
  const def = budget ? optionsFor(save.classId).find(d => d.id === save.ascendancyId) : null;
  const ids = Array.isArray(save.allocatedAscendancyNodes) ? save.allocatedAscendancyNodes : [];
  save.ascendancyId = def ? def.id : null;
  const valid: string[] = [];
  for (const n of def?.nodes ?? []) {
    if (valid.length === budget + 1) break;
    if (!n.tier || (ids.includes(n.id) && valid.includes(n.connections[0]))) valid.push(n.id);
  }
  save.allocatedAscendancyNodes = valid;
}

export function chooseAscendancy(id: AscendancyId, save = state) {
  if (save.ascendancyId || !getTotalAscendancyPoints(save.level) ||
      !optionsFor(save.classId).some(d => d.id === id)) return false;
  save.ascendancyId = id;
  reconcileAscendancy(save);
  return true;
}

// Each branch is a single ordered path. Return only the nodes that would change.
export function ascendancyPath(id: string, refund = false, save = state): string[] {
  const def = currentAscendancy(save);
  const target = def?.nodes.find(n => n.id === id);
  const ids = save.allocatedAscendancyNodes;
  if (!target?.tier || ids.includes(id) !== refund) return [];
  return def.nodes.filter(n => n.branch === target.branch && ids.includes(n.id) === refund &&
    (refund ? n.tier >= target.tier : n.tier <= target.tier)).map(n => n.id);
}

function payPassiveDelta(ids: string[], save: SaveState) {
  const count = (nodes: string[]) => nodes.filter(id =>
    id === 'oracle_entwinedRealities' || id === 'oracle_theUnseenPath').length;
  const delta = 2*(count(ids)-count(save.allocatedAscendancyNodes));
  if (save.unspentPts + delta < 0) return false;
  save.unspentPts += delta;
  return true;
}

export function changeAscendancyNode(id: string, refund = false, save = state) {
  const path = ascendancyPath(id, refund, save);
  if (!path.length || (!refund && path.length > availablePoints(save))) return false;
  const ids = save.allocatedAscendancyNodes;
  const next = refund ? ids.filter(x => !path.includes(x)) : [...ids, ...path];
  if (!payPassiveDelta(next, save)) return false;
  save.allocatedAscendancyNodes = next;
  return true;
}

export function resetAscendancy(save = state) {
  if (!currentAscendancy(save) || runtime.mode !== 'hideout' || !(save.currencies.chaos >= 5)) return false;
  if (!payPassiveDelta([], save)) return false;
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

export const inventoryCapacity = () => ascendancyFlags().colossalCapacity ? 60 : 40;
