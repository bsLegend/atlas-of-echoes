import { runtime } from '../../state/store';

// A side area reached through a copied encounter must return to the Mirage
// before the player can return to the original map.
export function suspendMirage() {
  if (!runtime.mirage) return null;
  const { mirage, savedParentMap, shrines, strongboxes } = runtime;
  runtime.mirage = null;
  runtime.shrines = [];
  runtime.strongboxes = [];
  return { mirage, savedParentMap, shrines, strongboxes };
}

export function restoreParent() {
  const suspended = runtime.savedParentMap?.suspended;
  runtime.savedParentMap = null;
  if (suspended) Object.assign(runtime, suspended);
}
