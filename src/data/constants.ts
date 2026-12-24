export const MAX_GEM_INVENTORY_SIZE = 200;
/** Items that fit in the hideout chest. */
export const STASH_SIZE = 120;
export const SAVE_KEY = 'atlas_echoes_v5_complete';

export const TILE_SIZE = 64;

/** Sides of the square grid: special areas, and the larger endgame maps. */
export const MAP_TILES = 100;
export const FIELD_TILES = 122;

export const CHUNK_TILES = 8;

export const CHUNK_PX = TILE_SIZE * CHUNK_TILES;

export const HIDEOUT_TILES = 22;

export const MAX_GEM_LEVEL = 20;
export const MAX_PLAYER_LEVEL = 100;

export const POE_HIGH_LVL_XP_DIV = { 95: 1.065, 96: 1.115, 97: 1.187, 98: 1.2825, 99: 1.40 };

export const PREFS_KEY = 'atlas_echoes_prefs_v1';

export const BASE_MONSTER_DAMAGE_T1 = 60;

export const TIER_DAMAGE_GROWTH = 1.415;

export function getTierMonsterDamage(tier: number): number {
  const clampedTier = Math.max(1, Math.min(16, Math.floor(Number(tier) || 1)));
  return Math.round(BASE_MONSTER_DAMAGE_T1 * Math.pow(TIER_DAMAGE_GROWTH, clampedTier - 1));
}
