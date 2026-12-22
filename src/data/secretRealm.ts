import type { BiomeDef } from '../types';

/** Rolled once per completed map. */
export const SECRET_REALM_CHANCE = 0.01;
/** Multiplies item quantity and item rarity against a regular map. */
export const SECRET_REALM_LOOT = 10;

export const SECRET_REALM_COLOR = '#8dffe0';

/** In spiral order. `look` selects the model and glow in monsterLooks.ts. */
export const SECRET_REALM_BOSSES = [
  { name: 'Ovrin, the Unsilvered', look: 'glasswake_ovrin' },
  { name: 'Mother Facet', look: 'glasswake_facet' },
  { name: 'The Last Reflection', look: 'glasswake_last' }
];

// A drowned observatory of mirror glass, adrift behind the map device.
export const GLASSWAKE: BiomeDef = {
  id: 'glasswake', name: 'The Glasswake', boss: SECRET_REALM_BOSSES[2].name,
  layoutArchetype: 'shard_spiral', layoutVariant: 'glasswake',
  floor: ['#48605f', '#405757', '#37494b'], wall: '#26393d', accent: SECRET_REALM_COLOR,
  mobs: ['revenant', 'stalker', 'weaver', 'vanguard', 'archer', 'golem', 'bats']
};
