import type { BiomeDef, DeepEchoItem, DeepEchoMod, DeepEchoNodeId } from '../types';
import { computeMapTotals } from './mapMods';

export const DEEP_ECHO_CLEARS = 50;
/** Rolled on every T16 map boss. */
export const DEEP_ECHO_DROP_CHANCE = 0.15;
/** This many T16 bosses in a row without a Deepecho make the next one certain. */
export const DEEP_ECHO_DRY_LIMIT = 20;
/** Rolled on every completed T17 encounter. */
export const DEEP_ECHO_REPEAT_CHANCE = 0.25;
export const DEEP_ECHO_COLOR = '#a78bfa';

/** T17 against T16 at the same monster level. Applied before Deepecho modifiers. */
export const T17_LIFE = 3;
/** Pack size of ordinary packs and guards. Encounters with their own monster counts ignore it. */
export const T17_PACK = 2;
export const T17_BASE_IIQ = 40;
export const T17_BASE_IIR = 60;

/** Seconds outside the escort ring before the tether of the Mourning Engine snaps. */
export const TETHER_SECONDS = 7;
export const TETHER_REFILL_SECONDS = 3;

export interface DeepEchoNode {
  id: DeepEchoNodeId;
  name: string;
  position: 'top' | 'right' | 'bottom' | 'left' | 'center';
  color: string;
  badges: string[];
  art: string[];
  twist: string[];
  objective: string;
  fail: string;
  rewards: string[];
  biome: BiomeDef;
}

const biome = (id: string, name: string, boss: string, archetype: BiomeDef['layoutArchetype'],
  floor: string[], wall: string, accent: string, mobs: string[], extra: Partial<BiomeDef> = {}): BiomeDef => ({
  id, name, boss, layoutArchetype: archetype, layoutVariant: id, floor, wall, accent, mobs, ...extra
});

export const DEEP_ECHO_NODES: Record<DeepEchoNodeId, DeepEchoNode> = {
  usurpers_wake: {
    id: 'usurpers_wake', name: "The Usurpers' Wake", position: 'top', color: '#fb7185',
    badges: ['Legion', 'Rogue Exiles'], art: ['legion'],
    twist: [
      'A giant Legion Pylon stands in a round court. Touch it and 60 Rogue Exiles fill the whole circle, frozen in stasis.',
      'Break a shell to release its exile early. The bar above each exile shows when it breaks free by itself, after 6 to 35 seconds.',
      'Empowered exiles move, attack and cast far faster than the rest, and burst into Legion rewards.'
    ],
    objective: 'Kill all 60 Rogue Exiles.', fail: 'Death ends the echo.',
    rewards: ['Equipped Gear', 'Uniques', 'Legion Rewards'],
    biome: biome('echo_usurpers', "The Usurpers' Wake", 'The Usurpers', 'open_basin',
      ['#54464e', '#473b44', '#3b323b'], '#2a2029', '#fb7185', ['vanguard', 'stalker', 'archer'], { obstacleDensity: 0 })
  },
  green_maw: {
    id: 'green_maw', name: 'The Green Maw', position: 'right', color: '#4ade80',
    badges: ['Abyss', 'Breach'], art: ['abyss', 'breach'],
    twist: [
      'A giant hand tears open a breach that races across the whole map and never closes.',
      '16 Abyss pits crack open as the wave passes over them.',
      'Loot erupts from sealed pits and fallen Breach bosses.'
    ],
    objective: 'Seal every Abyss pit and kill every Breach boss.', fail: 'Death ends the echo.',
    rewards: ['Splinters', 'Abyss Hoards', 'Breach Drops'],
    biome: biome('echo_maw', 'The Green Maw', 'The Verdant Breachlord', 'open_basin',
      ['#2f4a3a', '#294033', '#22362c'], '#16261f', '#4ade80', ['weaver', 'stalker', 'cultist', 'bats'], { obstacleDensity: 10 })
  },
  mourning_engine: {
    id: 'mourning_engine', name: 'The Mourning Engine', position: 'bottom', color: '#fbbf24',
    badges: ['Afterlight', 'Expedition'], art: ['afterlight', 'expedition'],
    twist: [
      'Choose Track Remnants before you pull the lever.',
      'The cargo train races past at least 18 burial sites. Hordes climb out of each while a swarm hunts you.',
      `Stay inside the golden ring. Outside it, the train slows down and the tether snaps after ${TETHER_SECONDS} seconds.`
    ],
    objective: 'Escort the cargo to the Final Depot and kill its three Wardens.', fail: 'A snapped tether forfeits all loot on board.',
    rewards: ['Expedition Currency', 'Artifacts', 'Rare Gear'],
    biome: biome('echo_engine', 'The Mourning Engine', 'The Final Depot', 'linear_strand',
      ['#4d4638', '#423c31', '#37322a'], '#26221b', '#fbbf24', ['revenant', 'cultist', 'juggernaut', 'archer'], { corridorWidth: 16 })
  },
  blood_convoy: {
    id: 'blood_convoy', name: 'The Blood Convoy', position: 'left', color: '#f43f5e',
    badges: ['Ritual', 'Outlaw'], art: ['ritual', 'outlaw'],
    twist: [
      'Every Ritual floods its circle with hundreds of monsters, each time more and tougher. The fourth raises ghosts.',
      'Armoured Outlaw cars skid in and open by themselves. Each releases a swarm and raises Contraband.',
      'Watch the edge of your screen. After its countdown, keep moving on green and stand still on red, or be stunned for 3 seconds.'
    ],
    objective: 'Survive and complete all 4 Rituals.', fail: 'Death ends the echo.',
    rewards: ['Tribute', 'Contraband', 'Black Market'],
    biome: biome('echo_convoy', 'The Blood Convoy', 'The Blood Convoy', 'open_basin',
      ['#4e3034', '#42292d', '#362226'], '#271519', '#f43f5e', ['juggernaut', 'cultist', 'stalker', 'archer'], { obstacleDensity: 8 })
  },
  unbroken_fog: {
    id: 'unbroken_fog', name: 'The Unbroken Fog', position: 'center', color: '#d8d4ff',
    badges: ['200% Delirious'], art: ['delirium'],
    twist: [
      'A vast, crowded arena under permanent 200% Delirium. Reward bars burst open when the boss dies.',
      'Four pillars in the corners shield the boss. Destroy them all before it takes damage.',
      'The boss never stops attacking: rain, cages, beams, bullets and shockwaves. It gets faster at 66% and 33% life.'
    ],
    objective: 'Destroy the four pillars, then kill the boss.', fail: 'Death ends the echo.',
    rewards: ['Cluster Jewels', 'Currency', 'Crafting Orbs'],
    biome: biome('echo_fog', 'The Unbroken Fog', 'The Unanswered', 'arena',
      ['#5a5870', '#4d4b62', '#403f54'], '#2c2b3c', '#d8d4ff', ['revenant', 'stalker', 'cultist', 'weaver', 'vanguard', 'golem'])
  }
};

/** The Cosmic Being. It is no node of the star and never takes a Deepecho. */
export const PINNACLE = {
  name: 'The Unseen Gaze', objective: 'Approach the Cosmic Being and defeat it.',
  biome: biome('echo_pinnacle', 'The Unseen Gaze', 'Cosmic Being', 'open_basin',
    ['#25224a', '#1f1c40', '#191735'], '#0c0a20', '#a78bfa', ['cultist', 'weaver', 'stalker'], { obstacleDensity: 0 })
};
/** Cost of an attempt after the first kill. */
export const FRAGMENT_COST = 5;

export const DEEP_ECHO_NODE_IDS = Object.keys(DEEP_ECHO_NODES) as DeepEchoNodeId[];

export const DEEP_ECHO_MODS: DeepEchoMod[] = [
  { id: 'de_pre_pack', kind: 'prefix', label: 'Teeming', desc: '+35% Monster / Squad Density', pack: 35, iiq: 18, iir: 12 },
  { id: 'de_pre_reward', kind: 'prefix', label: 'Bountiful', desc: '+40% Encounter Reward Multiplier', rewardMultPct: 40, iiq: 15, synergyNodes: DEEP_ECHO_NODE_IDS },
  { id: 'de_pre_events', kind: 'prefix', label: 'Eventful', desc: '+1 Extra Encounter Event', extraEvents: 1, iiq: 20, synergyNodes: ['green_maw', 'mourning_engine', 'blood_convoy'] },
  { id: 'de_pre_quantity', kind: 'prefix', label: 'Overflowing', desc: '+30% Item Quantity, +25% Item Rarity', iiq: 30, iir: 25 },
  { id: 'de_pre_dup', kind: 'prefix', label: 'Resounding', desc: '+20% Chance to Duplicate Dropped Deepechoes', echoDupChance: 20, iir: 15 },
  { id: 'de_pre_rares', kind: 'prefix', label: "Champion's", desc: '+5 Additional Rare Packs / Empowered Champions', extraRares: 5, iiq: 22, iir: 30 },
  { id: 'de_suf_turbo', kind: 'suffix', label: 'of Haste', desc: '+20% Monster Action Speed', turbo: 20, iiq: 22, iir: 18 },
  { id: 'de_suf_elemweak', kind: 'suffix', label: 'of Exposure', desc: 'Elemental Weakness: -15% All Resistances', elemWeak: 15, iiq: 20, iir: 20 },
  { id: 'de_suf_pen', kind: 'suffix', label: 'of Piercing', desc: 'Enemies Penetrate 10% Elemental Resistances', enemyPenPct: 10, iiq: 26, iir: 22 },
  { id: 'de_suf_recovery', kind: 'suffix', label: 'of Withering', desc: '30% Reduced Player Recovery Rate', reducedRecoveryPct: 30, iiq: 25, iir: 20 },
  { id: 'de_suf_volatile', kind: 'suffix', label: 'of Volatility', desc: 'Slain Enemies Spawn Volatile Echo Orbs', volatileOrbs: true, iiq: 24, iir: 24 },
  { id: 'de_suf_hp', kind: 'suffix', label: 'of Endurance', desc: '+40% Monster Life', hp: 40, iiq: 18, iir: 22 },
  { id: 'de_suf_dmg', kind: 'suffix', label: 'of Ruin', desc: '+30% Monster Damage', dmg: 30, iiq: 22, iir: 16 }
];

export const DEEP_ECHO_IMPLICITS: DeepEchoMod[] = [
  { id: 'de_imp_iiq', kind: 'implicit', label: 'Corrupted', desc: '+32% Item Quantity', iiq: 32 },
  { id: 'de_imp_iir', kind: 'implicit', label: 'Corrupted', desc: '+50% Item Rarity', iir: 50 },
  { id: 'de_imp_reward', kind: 'implicit', label: 'Corrupted', desc: '+35% Encounter Reward Multiplier', rewardMultPct: 35, synergyNodes: DEEP_ECHO_NODE_IDS },
  { id: 'de_imp_dup', kind: 'implicit', label: 'Corrupted', desc: '+25% Deepecho Duplication Chance', echoDupChance: 25 }
];

export const deepEchoMods = (item: DeepEchoItem) =>
  [...item.prefixes, ...item.suffixes, ...(item.vaalImplicit ? [item.vaalImplicit] : [])];

export function computeDeepEchoTotals(item: DeepEchoItem | null) {
  const mods = item ? deepEchoMods(item) : [];
  const sum = (key: 'rewardMultPct' | 'extraEvents' | 'echoDupChance' | 'reducedRecoveryPct' | 'enemyPenPct') =>
    mods.reduce((total, m) => total + (m[key] || 0), 0);
  return {
    ...computeMapTotals(mods),
    rewardMultPct: sum('rewardMultPct'),
    extraEvents: sum('extraEvents'),
    echoDupChance: sum('echoDupChance'),
    reducedRecoveryPct: sum('reducedRecoveryPct'),
    enemyPenPct: sum('enemyPenPct'),
    volatileOrbs: mods.some(m => m.volatileOrbs)
  };
}
export type DeepEchoTotals = ReturnType<typeof computeDeepEchoTotals>;

/** The map stats that combat reads: Deepecho totals on top of the T17 baseline. */
export function deepEchoMapStats(totals: DeepEchoTotals) {
  return {
    ...totals,
    hp: Math.round(((1 + totals.hp / 100) * T17_LIFE - 1) * 100),
    pack: Math.round(((1 + totals.pack / 100) * T17_PACK - 1) * 100),
    iiq: totals.iiq + T17_BASE_IIQ,
    iir: totals.iir + T17_BASE_IIR
  };
}
