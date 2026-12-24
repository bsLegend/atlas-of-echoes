import { runtime } from '../../state/store';

// A side area reached through a copied encounter must return to the Mirage
// before the player can return to the original map. Shrines, strongboxes and
// solid features of the map stay behind in either case.
export function suspendParent() {
  const { mirage, savedParentMap, shrines, strongboxes, mapFeatures } = runtime;
  runtime.mirage = null;
  runtime.shrines = [];
  runtime.strongboxes = [];
  return { shrines, strongboxes, mapFeatures, ...(mirage && { mirage, savedParentMap }) };
}

export function restoreParent() {
  const suspended = runtime.savedParentMap?.suspended;
  runtime.savedParentMap = null;
  if (suspended) Object.assign(runtime, suspended);
}
