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
export const currentAscendancy = () => ASCENDANCIES[state.ascendancyId] ?? null;
export const availablePoints = () => getTotalAscendancyPoints(state.level) -
  getSpentAscendancyPoints(state.allocatedAscendancyNodes, currentAscendancy());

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

export function chooseAscendancy(id: AscendancyId) {
  if (state.ascendancyId || !getTotalAscendancyPoints(state.level) ||
      !optionsFor(state.classId).some(d => d.id === id)) return false;
  state.ascendancyId = id;
  reconcileAscendancy(state);
  return true;
}

// Each branch is a single ordered path. Return only the nodes that would change.
export function ascendancyPath(id: string, refund = false): string[] {
  const def = currentAscendancy();
  const target = def?.nodes.find(n => n.id === id);
  const ids = state.allocatedAscendancyNodes;
  if (!target?.tier || ids.includes(id) !== refund) return [];
  return def.nodes.filter(n => n.branch === target.branch && ids.includes(n.id) === refund &&
    (refund ? n.tier >= target.tier : n.tier <= target.tier)).map(n => n.id);
}

function payPassiveDelta(ids: string[]) {
  const count = (nodes: string[]) => nodes.filter(id =>
    id === 'oracle_entwinedRealities' || id === 'oracle_theUnseenPath').length;
  const delta = 2*(count(ids)-count(state.allocatedAscendancyNodes));
  if (state.unspentPts + delta < 0) return false;
  state.unspentPts += delta;
  return true;
}

export function changeAscendancyNode(id: string, refund = false) {
  const path = ascendancyPath(id, refund);
  if (!path.length || (!refund && path.length > availablePoints())) return false;
  const ids = state.allocatedAscendancyNodes;
  const next = refund ? ids.filter(x => !path.includes(x)) : [...ids, ...path];
  if (!payPassiveDelta(next)) return false;
  state.allocatedAscendancyNodes = next;
  return true;
}

export function resetAscendancy() {
  if (!currentAscendancy() || runtime.mode !== 'hideout' || !(state.currencies.chaos >= 5)) return false;
  if (!payPassiveDelta([])) return false;
  state.currencies.chaos -= 5;
  state.ascendancyId = null;
  state.allocatedAscendancyNodes = [];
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
