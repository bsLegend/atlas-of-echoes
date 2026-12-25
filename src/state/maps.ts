// Map items: creation, crafting and upcycling. Opening one lives in engine/openMap.ts.
import { BIOMES } from '../data/biomes';
import { DELIRIUM_ORBS } from '../data/leagues';
import { MAP_MOD_POOL, MAP_VAAL_IMPLICITS, MAX_MAP_TIER, computeMapTotals, restoreMapMod, rollMapMod } from '../data/mapMods';
import type { MapItem } from '../types';
import { nextItemUid, state } from './store';

export const MAP_ORBS = ['transmute', 'alchemy', 'regal', 'chaos', 'exalted', 'vaal'] as const;
export const UPCYCLE_COST = 3;
const MAX_MODS = 6;

const pick = <T>(pool: readonly T[]) => pool[Math.floor(Math.random() * pool.length)];
const clampTier = (tier: unknown) => Math.max(1, Math.min(MAX_MAP_TIER, Math.floor(Number(tier)) || 1));

export const mapBiome = (map: MapItem) => BIOMES.find(b => b.id === map.biomeId) ?? BIOMES[0];
export const mapName = (map: MapItem) => mapBiome(map).name + ' Map';
/** Item Quantity plus Item Rarity, the short measure of how rewarding a map is. */
export function mapJuice(map: MapItem) {
  const { iiq, iir } = computeMapTotals(map.mods, map.vaalImplicit);
  return iiq + iir;
}

function addMod(map: MapItem) {
  const open = MAP_MOD_POOL.filter(m => !map.mods.some(x => x.id === m.id));
  if (!open.length) return false;
  map.mods.push(rollMapMod(pick(open)));
  return true;
}

/** Fractured modifiers stay. */
function reroll(map: MapItem, count: number) {
  map.mods = map.mods.filter(m => m.fractured);
  while (map.mods.length < count && addMod(map));
}

export function createMap(tier: number, rarity = 'normal'): MapItem {
  const map: MapItem = { uid: nextItemUid('map'), tier: clampTier(tier), biomeId: pick(BIOMES).id, rarity, mods: [], corrupted: false, vaalImplicit: null };
  if (rarity === 'magic') reroll(map, 1 + Math.floor(Math.random() * 2));
  if (rarity === 'rare') reroll(map, 4 + Math.floor(Math.random() * 2));
  return map;
}

export function sanitizeMaps(raw: unknown): MapItem[] {
  const seen = new Set<string>(), clean: MapItem[] = [], rewardTypes: string[] = Object.values(DELIRIUM_ORBS);
  for (const it of Array.isArray(raw) ? raw : []) {
    if (!it || typeof it !== 'object') continue;
    const uid = typeof it.uid === 'string' && !seen.has(it.uid) ? it.uid : nextItemUid('map');
    seen.add(uid);
    const implicit = MAP_VAAL_IMPLICITS.find(m => m.id === it.vaalImplicit?.id);
    const rewards = (Array.isArray(it.deliriumRewards) ? it.deliriumRewards : []).filter(r => rewardTypes.includes(r)).slice(0, 5);
    clean.push({
      uid, tier: clampTier(it.tier), biomeId: BIOMES.some(b => b.id === it.biomeId) ? it.biomeId : pick(BIOMES).id,
      rarity: ['normal', 'magic', 'rare'].includes(it.rarity) ? it.rarity : 'normal',
      mods: (Array.isArray(it.mods) ? it.mods : []).map(restoreMapMod).filter(Boolean),
      corrupted: !!it.corrupted, vaalImplicit: implicit ? { ...implicit } : null,
      ...(it.locked === true && { locked: true }),
      ...(rewards.length && { deliriumRewards: rewards, deliriousPct: rewards.length * 20 })
    });
  }
  return clean;
}

export const findMap = (uid: string | null) => state.maps.find(m => m.uid === uid) ?? null;
export const selectedMap = () => findMap(state.selectedMapUid);

/** Highest tier first, then the most rewarding. */
export const sortedMaps = () => state.maps.map(map => ({ map, juice: mapJuice(map) }))
  .sort((a, b) => b.map.tier - a.map.tier || b.juice - a.juice).map(({ map }) => map);

/** Why this orb cannot be used, or an empty string. */
export function mapCraftError(map: MapItem | null, orb: string) {
  const mist = Object.hasOwn(DELIRIUM_ORBS, orb);
  if (!map) return 'Select a map first';
  if (!mist && !(MAP_ORBS as readonly string[]).includes(orb)) return 'This orb does not work on maps';
  if (map.corrupted) return 'Corrupted maps cannot be changed';
  if (map.locked) return 'Unlock this map first';
  if ((state.currencies[orb] || 0) < 1) return 'You have none of this orb';
  if (mist) return (map.deliriumRewards?.length || 0) >= 5 ? 'Five Delirium Orbs at most' : '';
  if (orb === 'regal' && map.rarity !== 'magic') return 'Needs a Magic map';
  if ((orb === 'regal' || orb === 'exalted') && map.mods.length >= MAX_MODS) return 'No open modifier';
  return '';
}

/** Applies one orb and pays for it. Returns what happened, or null if the orb cannot be used. */
export function craftMapItem(map: MapItem | null, orb: string): string | null {
  if (mapCraftError(map, orb)) return null;
  state.currencies[orb]--;
  if (Object.hasOwn(DELIRIUM_ORBS, orb)) {
    (map.deliriumRewards ??= []).push(DELIRIUM_ORBS[orb]);
    map.deliriousPct = map.deliriumRewards.length * 20;
    return `${map.deliriousPct}% Delirious`;
  }
  switch (orb) {
    case 'transmute':
      map.rarity = 'magic';
      reroll(map, 1 + Math.floor(Math.random() * 2));
      return 'Magic modifiers rolled';
    case 'alchemy':
    case 'chaos':
      map.rarity = 'rare';
      reroll(map, 4 + Math.floor(Math.random() * 2));
      return 'Rare modifiers rolled';
    case 'regal':
    case 'exalted':
      map.rarity = 'rare';
      addMod(map);
      return 'Modifier added';
  }
  // Vaal
  map.corrupted = true;
  switch (Math.floor(Math.random() * 4)) {
    case 0:
      map.rarity = 'rare';
      reroll(map, 4 + Math.floor(Math.random() * 3));
      return `Corrupted: rerolled ${map.mods.length} modifiers`;
    case 1: {
      const before = map.mods.length;
      addMod(map);
      addMod(map);
      if (map.mods.length >= 3) map.rarity = 'rare';
      else if (map.rarity === 'normal') map.rarity = 'magic';
      return `Corrupted: added ${map.mods.length - before} modifiers`;
    }
    case 2:
      map.vaalImplicit = { ...pick(MAP_VAAL_IMPLICITS) };
      return 'Corrupted: ' + map.vaalImplicit.text;
    default:
      map.rarity = 'rare';
      reroll(map, 8);
      return 'Corrupted: eight modifiers';
  }
}

const leastRewarding = (a: MapItem, b: MapItem) => Number(isPlainMap(b)) - Number(isPlainMap(a)) || mapJuice(a) - mapJuice(b) || (a.deliriousPct || 0) - (b.deliriousPct || 0);

/** The three maps an upcycle of this tier would consume, least rewarding first, or null. Locked maps are never used. */
export function upcycleFodder(tier: number): MapItem[] | null {
  if (tier >= MAX_MAP_TIER) return null;
  const chosen = (m: MapItem) => Number(m.uid === state.selectedMapUid);
  const pool = state.maps.filter(m => m.tier === tier && !m.locked).sort((a, b) =>
    chosen(a) - chosen(b) || leastRewarding(a, b));
  return pool.length < UPCYCLE_COST ? null : pool.slice(0, UPCYCLE_COST);
}

/** A map nobody has spent anything on. */
export const isPlainMap = (m: MapItem) => m.rarity === 'normal' && !m.corrupted && !m.deliriumRewards?.length;

/** Trades up maps while the toggle is on, up to the highest unlocked tier: plain ones, or with `autoUpcycleSpecial` all,
 * least rewarding first. Never takes a locked map or the one in the
 * Map Device. Returns the new maps that are left. */
export function autoUpcycle(): MapItem[] {
  const made: MapItem[] = [];
  if (!state.autoUpcycle) return made;
  for (let tier = 1; tier < Math.min(MAX_MAP_TIER, state.maxTierUnlocked); tier++) {
    for (;;) {
      const pool = state.maps.filter(m => m.tier === tier && (state.autoUpcycleSpecial || isPlainMap(m)) && !m.locked && m.uid !== state.selectedMapUid)
        .sort(leastRewarding);
      if (pool.length < UPCYCLE_COST) break;
      made.push(tradeUp(pool.slice(0, UPCYCLE_COST)));
    }
  }
  return made.filter(m => state.maps.includes(m));
}

/** Turns three maps of one tier into a Normal map of the tier above. */
export function upcycleMaps(tier: number): MapItem | null {
  const used = upcycleFodder(tier);
  return used && tradeUp(used);
}

function tradeUp(used: MapItem[]) {
  const map = createMap(used[0].tier + 1);
  state.maps = state.maps.filter(m => !used.includes(m));
  state.maps.push(map);
  if (used.some(m => m.uid === state.selectedMapUid)) state.selectedMapUid = map.uid;
  return map;
}
