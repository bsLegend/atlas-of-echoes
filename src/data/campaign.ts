// The Constellation Path: six charts of nine stars, their levels, objectives and guaranteed rewards.
import type { CampaignMapId } from './campaignMaps';

export const STARS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'] as const;
export type StarId = typeof STARS[number];
export type SkirmishId = Exclude<StarId, 'I'>;
export const SKIRMISHES = STARS.slice(0, 8) as unknown as SkirmishId[];

/** Forward edges, the same on every chart. A star never opens because of any other star. */
export const EDGES: Record<StarId, readonly StarId[]> = {
  A: ['B', 'C'], B: ['D', 'E'], C: ['E', 'F'], D: ['G'], E: ['G', 'H'], F: ['H'], G: ['I'], H: ['I'], I: []
};
/** Which of the five steps a star belongs to. */
export const STEP: Record<StarId, number> = { A: 1, B: 2, C: 2, D: 3, E: 3, F: 3, G: 4, H: 4, I: 5 };
export const STEPS = 5, CHART_COUNT = 6, CAMPAIGN_LEVEL = 60;
/** Star positions on the chart, in percent. */
export const STAR_AT: Record<StarId, [number, number]> = {
  A: [9, 50], B: [29, 29], C: [29, 71], D: [49, 13], E: [49, 50], F: [49, 87], G: [69, 29], H: [69, 71], I: [90, 50]
};

export type ObjectiveId = 'cull' | 'hunt' | 'captain' | 'trial' | 'gatekeeper';
export const OBJECTIVES: Record<ObjectiveId, { name: string; text: string }> = {
  cull: { name: 'Thin the ranks', text: 'Slay the marked number of monsters.' },
  hunt: { name: 'Champion hunt', text: 'Find and defeat the marked champion.' },
  captain: { name: 'First captain', text: 'Defeat the Starbound Captain, your first mini-boss.' },
  trial: { name: 'Trial of Ascendancy', text: 'Light the trial altar and survive its three waves.' },
  gatekeeper: { name: 'Gatekeeper', text: 'Defeat the Gatekeeper of this constellation.' }
};

export type RewardId = 'weapon' | 'armour' | 'jewellery' | 'currency' | 'supports' | 'shrines';
export const REWARDS: Record<RewardId, { name: string; icon: string; text: string }> = {
  weapon: { name: 'Weapon cache', icon: '\uE101', text: 'A weapon your class can use.' },
  armour: { name: 'Armour cache', icon: '\uE105', text: 'Armour with maximum Life.' },
  jewellery: { name: 'Resistance jewellery', icon: '\uE10B', text: 'A ring or amulet with resistances.' },
  currency: { name: 'Orb cache', icon: '\uE113', text: 'A bundle of the best basic orbs you can use.' },
  supports: { name: 'Support gem vault', icon: '\uE102', text: 'A support gem that fits an equipped skill, and a few orbs.' },
  shrines: { name: 'Shrine field', icon: '\uE100', text: 'Four shrines in this encounter, and gold for clearing it.' }
};

export interface ChartDef {
  name: string; numeral: string; from: number; to: number;
  /** Guaranteed bonus and objective of every skirmish star. Neighbours on a column always differ. */
  stars: Record<SkirmishId, { reward: RewardId; objective: ObjectiveId }>;
}
const star = (reward: RewardId, objective: ObjectiveId) => ({ reward, objective });

export const CHARTS: readonly ChartDef[] = [
  { name: 'The Wanderer', numeral: 'I', from: 1, to: 10, stars: {
    A: star('currency', 'cull'), B: star('armour', 'hunt'), C: star('currency', 'cull'),
    D: star('jewellery', 'captain'), E: star('supports', 'captain'), F: star('armour', 'captain'),
    G: star('weapon', 'hunt'), H: star('jewellery', 'cull') } },
  { name: 'The Lantern', numeral: 'II', from: 11, to: 20, stars: {
    A: star('currency', 'hunt'), B: star('weapon', 'hunt'), C: star('armour', 'cull'),
    D: star('supports', 'hunt'), E: star('jewellery', 'cull'), F: star('shrines', 'hunt'),
    G: star('armour', 'cull'), H: star('weapon', 'hunt') } },
  { name: 'The Twin Serpents', numeral: 'III', from: 21, to: 30, stars: {
    A: star('supports', 'cull'), B: star('jewellery', 'hunt'), C: star('weapon', 'cull'),
    D: star('armour', 'trial'), E: star('currency', 'trial'), F: star('jewellery', 'trial'),
    G: star('jewellery', 'cull'), H: star('armour', 'hunt') } },
  { name: 'The Broken Crown', numeral: 'IV', from: 31, to: 40, stars: {
    A: star('jewellery', 'hunt'), B: star('armour', 'cull'), C: star('supports', 'hunt'),
    D: star('weapon', 'cull'), E: star('shrines', 'hunt'), F: star('currency', 'cull'),
    G: star('armour', 'hunt'), H: star('jewellery', 'cull') } },
  { name: 'The Devourer', numeral: 'V', from: 41, to: 50, stars: {
    A: star('weapon', 'cull'), B: star('currency', 'hunt'), C: star('jewellery', 'cull'),
    D: star('armour', 'cull'), E: star('supports', 'hunt'), F: star('weapon', 'cull'),
    G: star('jewellery', 'cull'), H: star('shrines', 'hunt') } },
  { name: 'The Atlas Gate', numeral: 'VI', from: 51, to: 60, stars: {
    A: star('armour', 'cull'), B: star('weapon', 'cull'), C: star('jewellery', 'hunt'),
    D: star('currency', 'hunt'), E: star('armour', 'cull'), F: star('supports', 'hunt'),
    G: star('jewellery', 'hunt'), H: star('weapon', 'cull') } }
];

/** Monster level of an encounter. Gatekeepers stand at the listed level of their chart. */
export const encounterLevel = (chart: number, step: number) => 10 * chart + (step === STEPS ? 10 : 2 * step - 1);
/** Character level a clear always reaches, whatever the route and however many packs were missed. */
export const targetLevel = (chart: number, step: number) =>
  Math.min(CAMPAIGN_LEVEL, 10 * chart + [3, 5, 7, 10, 11][step - 1]);

export type LeagueKey = 'breach' | 'abyss' | 'outlaw' | 'ritual' | 'legion' | 'expedition' | 'afterlight' | 'overrealm' | 'delirium';
export interface UnlockBand {
  level: number; title: string;
  gear: string; systems: string;
  currencies: readonly string[]; leagues: readonly LeagueKey[];
}
/** What each stretch of levels adds. Earlier unlocks stay. */
export const UNLOCKS: readonly UnlockBand[] = [
  { level: 1, title: 'First steps', gear: 'Normal and Magic gear, T5 affixes, Transmutation and Augmentation', systems: 'Movement, active skills and the Passive Tree',
    currencies: ['gold', 'transmute', 'augmentation', 'energy_core'], leagues: [] },
  { level: 11, title: 'Rare gear', gear: 'Rare gear, T4 affixes, Alchemy and Alteration', systems: 'Shrines, strongboxes and a second support link',
    currencies: ['alchemy', 'alteration', 'scouring'], leagues: [] },
  { level: 26, title: 'Leagues', gear: 'T3 affixes, Chaos and Essence crafting', systems: 'Breach, Abyss and Outlaw',
    currencies: ['chaos', 'essence', 'breach_splinter', 'abyss_eye', 'abyss_bone', 'ancient_bone', 'abyss_omen', 'tower_coin', 'tower_token', 'vault_keycard',
      'base_mod', 'exp_mod_warlock', 'exp_mod_vanguard', 'exp_mod_sniper', 'exp_mod_tank'], leagues: ['breach', 'abyss', 'outlaw'] },
  { level: 41, title: 'Old wars', gear: 'T2 affixes, Exalted and Regal crafting', systems: 'Ritual, Legion and Expedition',
    currencies: ['exalted', 'regal', 'legion_splinter', 'expedition_artifact', 'expedition_coin'], leagues: ['ritual', 'legion', 'expedition'] },
  { level: 56, title: 'The last approach', gear: 'Item level 55+ bases and jewel sockets', systems: 'A first look at Afterlight, Overrealm and Delirium',
    currencies: ['simulacrum_splinter'], leagues: ['afterlight', 'overrealm', 'delirium'] }
];
export const RARE_LEVEL = 11, OBJECT_LEVEL = 11, JEWEL_LEVEL = 56;

/** Total resistance lost, in percentage points. Never added together. */
export const RESIST_STEPS: readonly { level: number; penalty: number }[] = [{ level: 41, penalty: 40 }, { level: 26, penalty: 20 }, { level: 1, penalty: 0 }];
export const FINAL_PENALTY = 60;

/** League shown to every route, by chart and step. Later steps pick among everything unlocked. */
export const LEAGUE_PLAN: Record<string, readonly LeagueKey[]> = {
  '2-4': ['breach'], '3-1': ['abyss'], '3-2': ['outlaw'],
  '4-1': ['ritual'], '4-2': ['legion'], '4-3': ['expedition'],
  '5-4': ['afterlight', 'overrealm', 'delirium']
};

/** Rewards every route receives, so nothing essential hangs on a choice or a lucky drop. */
export interface MilestoneGift { orbs?: Record<string, number>; items?: readonly RewardId[]; note: string }
export const GIFTS: Record<string, MilestoneGift> = {
  '0-1': { orbs: { transmute: 3 }, note: 'Transmutation turns Normal gear Magic.' },
  '0-2': { orbs: { augmentation: 3 }, note: 'Augmentation adds a modifier to Magic gear.' },
  '0-3': { items: ['weapon', 'supports'], note: 'A class weapon and a compatible support gem.' },
  '0-4': { items: ['armour'], orbs: { transmute: 3, augmentation: 3 }, note: 'Armour for the first Gatekeeper.' },
  '0-5': { items: ['weapon', 'jewellery'], orbs: { alchemy: 2, alteration: 5 }, note: 'Alchemy and Alteration are unlocked.' },
  '1-1': { items: ['armour'], orbs: { alteration: 3 }, note: 'Your first Rare armour.' },
  '1-3': { items: ['weapon'], note: 'A Rare class weapon.' },
  '1-5': { items: ['jewellery', 'armour'], orbs: { alchemy: 3 }, note: 'Gear for Constellation III.' },
  '2-2': { items: ['jewellery'], orbs: { alchemy: 2 }, note: 'Resistances before the first penalty at level 26.' },
  '2-3': { items: ['weapon'], orbs: { chaos: 3, essence: 2 }, note: 'Chaos and Essence crafting are unlocked.' },
  '2-5': { items: ['jewellery', 'armour'], orbs: { essence: 2, chaos: 2 }, note: 'Gear for Constellation IV.' },
  '3-2': { items: ['weapon', 'armour'], note: 'Life and damage for the level 40 Gatekeeper.' },
  '3-4': { items: ['jewellery', 'jewellery'], orbs: { chaos: 4, essence: 2 }, note: 'Resistances for the level 40 Gatekeeper and the penalty after it.' },
  '3-5': { items: ['weapon', 'armour'], orbs: { exalted: 1, regal: 2 }, note: 'Exalted and Regal crafting are unlocked.' },
  '4-2': { items: ['armour', 'jewellery'], orbs: { energy_core: 2 }, note: 'Gear with T2 affixes.' },
  '4-4': { items: ['weapon', 'armour'], orbs: { chaos: 4, exalted: 1 }, note: 'Gear for the second trial.' },
  '4-5': { items: ['jewellery', 'armour'], orbs: { exalted: 1, essence: 2 }, note: 'Gear for the last constellation.' },
  '5-2': { items: ['weapon', 'jewellery'], orbs: { energy_core: 2 }, note: 'Better bases for the last fights.' },
  '5-3': { items: ['armour', 'armour'], orbs: { exalted: 2 }, note: 'Jewel sockets are unlocked.' },
  '5-4': { items: ['weapon', 'jewellery', 'jewellery'], orbs: { chaos: 5, essence: 3 }, note: 'Resistances for the final penalty of 60.' },
  '5-5': { items: ['jewellery', 'armour'], orbs: { alchemy: 4, chaos: 4, exalted: 2 }, note: 'Gear for your first Atlas map.' }
};
export const gift = (chart: number, step: number): MilestoneGift | undefined => GIFTS[chart + '-' + step];

/** Shape and pressure of a skirmish on each chart. Percentages work like map modifiers. */
export interface Difficulty {
  mobs: number; packs: number; magic: number; rares: number;
  /** Monster damage and life relative to a T1 map at the same level. */
  damage: number; life: number;
  shrines: number; boxes: number;
  /** Extra loops and side paths of the layout. */
  paths: number; goal: string;
}
export const DIFFICULTY: readonly Difficulty[] = [
  { mobs: 64, packs: 11, magic: .10, rares: 0, damage: .14, life: .60, shrines: 0, boxes: 0, paths: 0, goal: 'Simple paths and small packs' },
  { mobs: 84, packs: 12, magic: .14, rares: .08, damage: .26, life: .60, shrines: 1, boxes: 1, paths: 1, goal: 'More paths, larger packs, shrines and strongboxes' },
  { mobs: 96, packs: 13, magic: .16, rares: .14, damage: .42, life: .58, shrines: 1, boxes: 1, paths: 1, goal: 'Rare monsters and the first league encounters' },
  { mobs: 108, packs: 14, magic: .18, rares: .18, damage: .62, life: .46, shrines: 1, boxes: 1, paths: 2, goal: 'Higher pressure. Bring life and resistances' },
  { mobs: 116, packs: 15, magic: .20, rares: .22, damage: .80, life: .36, shrines: 1, boxes: 1, paths: 2, goal: 'More leagues and stronger Rare monsters' },
  { mobs: 124, packs: 15, magic: .22, rares: .26, damage: .95, life: .30, shrines: 1, boxes: 1, paths: 3, goal: 'The last test before Atlas maps' }
];

/** Saved per character. `route` lists the stars cleared on the current chart, in order. */
export interface CampaignSave {
  complete: boolean;
  /** Characters from before the campaign existed. */
  legacy?: boolean;
  chart: number;
  route: StarId[];
  committed: StarId | null;
  /** Map and procedural seed of every star, rolled once when the constellation is created. */
  stars: Partial<Record<StarId, { map: CampaignMapId | 'crucible'; seed: number }>>;
  /** Finished charts with the maps fought on them. */
  history: { route: StarId[]; maps: CampaignMapId[] }[];
  /** Encounters whose rewards were paid, as `chart-step`, and one-time awards. */
  claimed: string[];
  /** Guaranteed reward of the last clear, until its chest is opened or the character is back in the hideout. */
  reward?: import('../engine/campaign/rewards').Payout;
}
