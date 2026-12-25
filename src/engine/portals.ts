// Every blue, green or gold gate that stands in the world. Each one can be clicked or entered with [F].
import { runtime } from '../state/store';

type Point = { x: number; y: number };
export const GATE_REACH = 130;

/** Gates that lead out of the current place. */
export function exitGates(): Point[] {
  if (runtime.mode !== 'map') return [];
  const area = runtime.inAbyssDepths ? runtime.depthsState : runtime.inOutlawVault ? runtime.outlawVaultState : runtime.bossRealm;
  const gates: Point[] = area ? [area.exitPortal, area.entrancePortal] : [runtime.portalPos];
  return gates.filter(Boolean);
}

export const inReach = (gate: Point) => Math.hypot(gate.x - runtime.player.x, gate.y - runtime.player.y) < GATE_REACH;
