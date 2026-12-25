// What a character has unlocked. Everything here reads the save only, so items, stats and menus can all use it.
import { CAMPAIGN_LEVEL, FINAL_PENALTY, JEWEL_LEVEL, OBJECT_LEVEL, RARE_LEVEL, RESIST_STEPS, UNLOCKS, type LeagueKey } from '../../data/campaign';
import type { SaveState } from '../../types';

type Hero = Pick<SaveState, 'level' | 'campaign'>;

/** The Atlas and everything that starts from it stays shut until the last Gatekeeper falls. */
export const atlasOpen = (hero: Hero) => !hero?.campaign || hero.campaign.complete;
export const ATLAS_LOCKED = 'Defeat the Atlas Gatekeeper on the Constellation Path first.';

/** Permanent loss of fire, cold, lightning and chaos resistance. Completion outranks the level, and nothing adds to it. */
export function resistancePenalty(hero: Hero) {
  if (!hero?.campaign) return 0;
  return hero.campaign.complete ? FINAL_PENALTY : RESIST_STEPS.find(s => hero.level >= s.level).penalty;
}

/** Level at which something unlocks. Zero when it is open from the start, Infinity when it waits for the Atlas. */
export const currencyLevel = (id: string) => UNLOCKS.find(b => b.currencies.includes(id))?.level ?? Infinity;
export const currencyOpen = (hero: Hero, id: string) => atlasOpen(hero) || hero.level >= currencyLevel(id);
export const unlockText = (id: string) => {
  const level = currencyLevel(id);
  return level > CAMPAIGN_LEVEL ? 'Unlocks with the Atlas' : 'Unlocks at level ' + level;
};
export const rarityOpen = (hero: Hero, rarity: string) => atlasOpen(hero) || rarity === 'normal' || rarity === 'magic' || hero.level >= RARE_LEVEL;
export const jewelsOpen = (hero: Hero) => atlasOpen(hero) || hero.level >= JEWEL_LEVEL;
export const objectsOpen = (hero: Hero) => atlasOpen(hero) || hero.level >= OBJECT_LEVEL;
export const openLeagues = (hero: Hero): LeagueKey[] => UNLOCKS.filter(b => hero.level >= b.level).flatMap(b => b.leagues);

/** A drop the character may not use yet becomes the closest one that is open. */
export function allowedCurrency(hero: Hero, id: string) {
  if (currencyOpen(hero, id)) return id;
  const ladder = hero.level >= 41 ? ['exalted', 'regal', 'chaos'] : hero.level >= 26 ? ['chaos', 'essence', 'alchemy']
    : hero.level >= RARE_LEVEL ? ['alchemy', 'alteration'] : ['transmute', 'augmentation'];
  // Rare orbs give the common end of the ladder, so a lock never turns junk into treasure.
  let hash = 0;
  for (const ch of id) hash += ch.charCodeAt(0);
  return ladder[1 + hash % (ladder.length - 1)];
}
export const allowedRarity = (hero: Hero, rarity: string) => rarityOpen(hero, rarity) ? rarity : 'magic';

/** Drops of an Atlas map start at item level 68. Campaign drops follow the monsters. */
export const dropLevel = (hero: Hero, monsterLevel: number, tier: number) =>
  atlasOpen(hero) && hero?.campaign ? Math.max(monsterLevel, 67 + Math.max(1, tier)) : monsterLevel;
