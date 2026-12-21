import { simulation } from '../engine/clock';
import { getPlayerStats } from '../state/stats';
import { runtime, state } from '../state/store';

// Interpolation frames only draw the last simulation state. Keep this snapshot
// out of combat, where a hit can change stats several times within one tick.
let snapshot: ReturnType<typeof getPlayerStats>;
let tick = -1;
let owner: typeof state;
let allocation: typeof state.allocatedNodes;
let world: typeof runtime.enemies;

export function renderStats() {
  if (tick !== simulation.tick || owner !== state || world !== runtime.enemies ||
      allocation !== state.allocatedNodes || runtime.modalOpen) {
    snapshot = getPlayerStats();
    tick = runtime.modalOpen ? -1 : simulation.tick;
    owner = state;
    allocation = state.allocatedNodes;
    world = runtime.enemies;
  }
  return snapshot;
}
