import type { SkillDef, SkillTag, SupportDef } from '../types';

export const ALL_SKILL_TAGS: readonly SkillTag[] = [
  'AoE', 'Projectile', 'Melee', 'Bow', 'Strike', 'Slam',
  'Trap', 'Mine', 'Minion', 'Golem',
  'Aura', 'Herald', 'Curse', 'Hex', 'Mark', 'Warcry', 'Guard',
  'Stance', 'Arcane', 'Movement', 'Travel', 'Blink', 'Duration',
  'Attack', 'Spell', 'Support', 'Trigger', 'Channelling',
  'Chaining', 'Nova', 'Orb'
];

const DAMAGING_TAGS: SkillTag[] = [
  'Attack', 'Spell', 'Projectile', 'Melee', 'Bow', 'Strike', 'Slam',
  'AoE', 'Nova', 'Orb', 'Channelling', 'Trap', 'Mine', 'Minion', 'Golem'
];

const UTILITY_EXCLUDED_TAGS: SkillTag[] = [
  'Aura', 'Herald', 'Curse', 'Hex', 'Mark', 'Guard', 'Stance'
];

export const SUPPORT_GEMS: Record<string, SupportDef> = {
  coc: {
    id: 'coc', name: 'Cast on Crit', short: 'CoC', color: '#f43f5e',
    desc: 'Crits trigger chosen Spell (150ms ICD • Rare Drop, 1 copy per socket)',
    tags: ['Support', 'Trigger'],
    supportedTags: ['Attack', 'Spell', 'Melee', 'Bow', 'Strike', 'Slam', 'Projectile', 'AoE', 'Nova', 'Orb', 'Channelling'],
    excludedTags: [...UTILITY_EXCLUDED_TAGS, 'Minion', 'Golem']
  },
  gmp: {
    id: 'gmp', name: 'Greater Multi-Proj', short: 'GMP', color: '#38bdf8',
    desc: '+2 Projectiles, -10% dmg',
    tags: ['Support', 'Projectile'],
    supportedTags: ['Projectile', 'Bow']
  },
  chain: {
    id: 'chain', name: 'Chain Support', short: 'CHN', color: '#facc15',
    desc: 'Projectiles chain +2 times',
    tags: ['Support', 'Chaining', 'Projectile'],
    supportedTags: ['Projectile', 'Chaining', 'Strike', 'Arcane']
  },
  fork: {
    id: 'fork', name: 'Fork Support', short: 'FRK', color: '#4ade80',
    desc: 'Projectiles fork into 2 on hit',
    tags: ['Support', 'Projectile'],
    supportedTags: ['Projectile', 'Bow']
  },
  nova: {
    id: 'nova', name: 'Nova Ring', short: 'NOV', color: '#c084fc',
    desc: 'Fires projectiles in 360° ring',
    tags: ['Support', 'Projectile', 'Nova'],
    supportedTags: ['Projectile', 'Bow']
  },
  crit: {
    id: 'crit', name: 'Increased Crit', short: 'CRT', color: '#fde047',
    desc: '+6% Flat Crit Chance & +30% Multi',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  echo: {
    id: 'echo', name: 'Echo / Multistrike', short: 'ECH', color: '#a78bfa',
    desc: '25% faster cast/atk & +18% dmg',
    tags: ['Support', 'Spell', 'Attack'],
    supportedTags: ['Spell', 'Attack', 'Melee', 'Bow', 'Strike', 'Slam', 'Projectile', 'Arcane', 'Nova', 'Orb'],
    excludedTags: [...UTILITY_EXCLUDED_TAGS, 'Channelling']
  },
  fire: {
    id: 'fire', name: 'Added Fire / Conv', short: 'FIR', color: '#f97316',
    desc: '+28% of Base Dmg as Extra Fire & Ignite',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  cold: {
    id: 'cold', name: 'Added Cold / Conv', short: 'CLD', color: '#7dd3fc',
    desc: '+28% of Base Dmg as Extra Cold & Chill/Freeze',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  light: {
    id: 'light', name: 'Added Lightning', short: 'LGT', color: '#fef08a',
    desc: '+28% of Base Dmg as Extra Lightning & Shock',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  flat_fire: {
    id: 'flat_fire', name: 'Added Flat Fire', short: 'FFR', color: '#fb923c',
    flatElem: 'fire', flatBase: 18, flatPerLvl: 6,
    desc: 'Adds flat Fire Damage (scales with Skill Level) & enables Ignite',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  flat_cold: {
    id: 'flat_cold', name: 'Added Flat Cold', short: 'FCL', color: '#38bdf8',
    flatElem: 'cold', flatBase: 18, flatPerLvl: 6,
    desc: 'Adds flat Cold Damage (scales with Skill Level) & enables Chill',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  flat_light: {
    id: 'flat_light', name: 'Added Flat Lightning', short: 'FLG', color: '#facc15',
    flatElem: 'light', flatBase: 18, flatPerLvl: 6,
    desc: 'Adds flat Lightning Damage (scales with Skill Level) & enables Shock',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  flat_chaos: {
    id: 'flat_chaos', name: 'Added Flat Chaos', short: 'FCH', color: '#a855f7',
    flatElem: 'chaos', flatBase: 18, flatPerLvl: 6,
    desc: 'Adds flat Chaos Damage (scales with Skill Level) & enables Poison',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  flat_phys: {
    id: 'flat_phys', name: 'Added Flat Physical', short: 'FPH', color: '#e2e8f0',
    flatElem: 'phys', flatBase: 18, flatPerLvl: 6,
    desc: 'Adds flat Physical Damage (scales with Skill Level)',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  conv_p2l: {
    id: 'conv_p2l', name: 'Phys to Lightning', short: 'P→L', color: '#fde047',
    conv: { from: 'phys', to: 'light', pct: 50 }, elemMore: { elem: 'light', mult: 1.15 },
    desc: 'Converts 50% of Physical Damage to Lightning & +15% More Lightning Dmg',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  conv_l2f: {
    id: 'conv_l2f', name: 'Lightning to Fire', short: 'L→F', color: '#f97316',
    conv: { from: 'light', to: 'fire', pct: 50 }, elemMore: { elem: 'fire', mult: 1.15 },
    desc: 'Converts 50% of Lightning Damage to Fire & +15% More Fire Dmg',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  conv_c2f: {
    id: 'conv_c2f', name: 'Cold to Fire', short: 'C→F', color: '#fb923c',
    conv: { from: 'cold', to: 'fire', pct: 50 }, elemMore: { elem: 'fire', mult: 1.15 },
    desc: 'Converts 50% of Cold Damage to Fire & +15% More Fire Dmg',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  leech: {
    id: 'leech', name: 'Life Leech', short: 'LCH', color: '#ef4444',
    desc: 'Leech 7% of hit damage as Life',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: ['Attack', 'Spell', 'Projectile', 'Melee', 'Bow', 'Strike', 'Slam', 'AoE', 'Nova', 'Orb', 'Channelling', 'Trap', 'Mine'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  cull: {
    id: 'cull', name: 'Culling Strike', short: 'CUL', color: '#fb923c',
    desc: 'Instantly slay enemies <15% HP',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  aoe: {
    id: 'aoe', name: 'Increased AoE', short: 'AOE', color: '#fbbf24',
    desc: '+35% Area Radius & +15% AoE Dmg',
    tags: ['Support', 'AoE'],
    supportedTags: ['AoE', 'Slam', 'Nova', 'Orb']
  },
  poison: {
    id: 'poison', name: 'Added Poison', short: 'PSN', color: '#22c55e',
    desc: '+26% of Base Dmg as Extra Chaos & Poison',
    tags: ['Support', 'Duration'],
    supportedTags: ['Attack', 'Spell', 'Duration', 'Projectile', 'Melee', 'Bow', 'Strike', 'Slam', 'AoE', 'Nova', 'Orb', 'Channelling', 'Trap', 'Mine'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  pierce: {
    id: 'pierce', name: 'Pierce Support', short: 'PRC', color: '#93c5fd',
    desc: 'Projectiles pierce +3 enemies & +16% Proj Dmg',
    tags: ['Support', 'Projectile'],
    supportedTags: ['Projectile', 'Bow']
  },
  conc: {
    id: 'conc', name: 'Concentrated Effect', short: 'CNC', color: '#f59e0b',
    desc: '+42% More AoE Dmg, -28% Area Radius',
    tags: ['Support', 'AoE'],
    supportedTags: ['AoE', 'Slam', 'Nova', 'Orb']
  },
  unleash: {
    id: 'unleash', name: 'Unleash Support', short: 'UNL', color: '#e879f9',
    desc: 'Builds up to 3 Seals (1/s); casting fires extra repeats at 65% dmg',
    tags: ['Support', 'Spell', 'Duration'],
    supportedTags: ['Spell', 'Arcane', 'Nova', 'Orb', 'Channelling'],
    excludedTags: ['Attack', ...UTILITY_EXCLUDED_TAGS, 'Movement']
  },
  brutality: {
    id: 'brutality', name: 'Brutality Support', short: 'BRT', color: '#dc2626',
    desc: '+45% More Physical Dmg; cannot inflict Elemental ailments',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  inspiration: {
    id: 'inspiration', name: 'Inspiration Support', short: 'INS', color: '#60a5fa',
    desc: '-30% Mana Cost, +16% Dmg & +3% Flat Crit',
    tags: ['Support', 'Arcane'],
    supportedTags: ['Attack', 'Spell', 'Projectile', 'Melee', 'Bow', 'Strike', 'Slam', 'AoE', 'Nova', 'Orb', 'Channelling', 'Movement', 'Travel', 'Blink', 'Warcry', 'Guard', 'Trap', 'Mine']
  },
  return_proj: {
    id: 'return_proj', name: 'Returning Projectiles', short: 'RET', color: '#2dd4bf',
    desc: 'Projectiles return to you at max range, hitting foes again (75% dmg)',
    tags: ['Support', 'Projectile'],
    supportedTags: ['Projectile', 'Bow']
  },
  wind_burst: {
    id: 'wind_burst', name: 'Wind Burst', short: 'WND', color: '#86efac',
    desc: 'Hits trigger Wind Surge (+15% Move & Atk/Cast Speed for 3s) & +12% Dmg',
    tags: ['Support', 'Movement', 'Duration'],
    supportedTags: ['Attack', 'Spell', 'Projectile', 'Melee', 'Bow', 'Strike', 'Slam', 'AoE', 'Nova', 'Orb', 'Movement', 'Travel', 'Channelling'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  execute: {
    id: 'execute', name: 'Execute Support', short: 'EXE', color: '#fb7185',
    desc: '+55% More Damage against enemies below 50% Life',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  pcoc: {
    id: 'pcoc', name: 'Power Charge on Crit', short: 'PCoC', color: '#38bdf8',
    desc: '+40% chance to gain a Power Charge on Critical Strike & +10% Crit Chance',
    tags: ['Support', 'Arcane', 'Trigger'],
    supportedTags: ['Attack', 'Spell', 'Projectile', 'Melee', 'Bow', 'Strike', 'Slam', 'AoE', 'Nova', 'Orb', 'Channelling'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  fcos: {
    id: 'fcos', name: 'Frenzy on Shatter', short: 'FCOS', color: '#22c55e',
    desc: '+55% Frenzy Charge when Shattering Chilled enemies & +25% Frenzy on Kill',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: ['Attack', 'Spell', 'Projectile', 'Melee', 'Bow', 'Strike', 'Slam', 'AoE', 'Nova', 'Orb', 'Channelling'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  ecom: {
    id: 'ecom', name: 'Endurance on Hit', short: 'ECoH', color: '#ef4444',
    desc: '+28% chance to gain an Endurance Charge on Hit & +22% on Kill',
    tags: ['Support', 'Melee', 'Guard'],
    supportedTags: ['Attack', 'Spell', 'Melee', 'Strike', 'Slam', 'AoE', 'Movement', 'Projectile', 'Bow', 'Nova', 'Orb', 'Channelling'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  faster_casting: {
    id: 'faster_casting', name: 'Faster Casting', short: 'FCT', color: '#38bdf8',
    desc: '+35% Increased Cast Speed for supported Spells',
    tags: ['Support', 'Spell'],
    supportedTags: ['Spell', 'Arcane', 'Curse', 'Hex', 'Mark', 'Nova', 'Orb', 'Channelling'],
    excludedTags: ['Attack']
  },
  faster_attacks: {
    id: 'faster_attacks', name: 'Faster Attacks', short: 'FAT', color: '#4ade80',
    desc: '+35% Increased Attack Speed for supported Attacks',
    tags: ['Support', 'Attack'],
    supportedTags: ['Attack', 'Melee', 'Bow', 'Strike', 'Slam', 'Movement'],
    excludedTags: ['Spell']
  },
  less_duration: {
    id: 'less_duration', name: 'Less Duration', short: 'LDR', color: '#fb7185',
    desc: '-35% Skill Duration, -20% Cooldown & Delay, +25% More Damage',
    tags: ['Support', 'Duration'],
    supportedTags: ['Duration', 'Movement', 'Travel', 'Blink', 'Trap', 'Mine', 'Guard', 'Warcry', 'Orb']
  },
  more_duration: {
    id: 'more_duration', name: 'More Duration', short: 'MDR', color: '#a78bfa',
    desc: '+45% More Skill Effect & Buff Duration',
    tags: ['Support', 'Duration'],
    supportedTags: ['Duration', 'Movement', 'Travel', 'Minion', 'Golem', 'Curse', 'Hex', 'Mark', 'Guard', 'Warcry', 'Aura', 'Orb']
  },
  momentum: {
    id: 'momentum', name: 'Momentum', short: 'MOM', color: '#2dd4bf',
    desc: '+20% Attack/Cast Speed; casting builds up to 5 Momentum (+6% Move Speed & +5% More Dmg/stack for 4s)',
    tags: ['Support', 'Movement', 'Duration'],
    supportedTags: ['Movement', 'Travel', 'Blink', 'Attack', 'Spell', 'Channelling']
  }
};

export const SUPPORTS_BY_TAG: Record<SkillTag, string[]> = ALL_SKILL_TAGS.reduce((acc, tag) => {
  acc[tag] = [];
  return acc;
}, {} as Record<SkillTag, string[]>);

Object.values(SUPPORT_GEMS).forEach(gem => {
  gem.supportedTags.forEach(tag => {
    if (!SUPPORTS_BY_TAG[tag].includes(gem.id)) {
      SUPPORTS_BY_TAG[tag].push(gem.id);
    }
  });
});

export function isSupportCompatible(skill: SkillDef | null | undefined, suppId: string): boolean {
  if (!skill || !Array.isArray(skill.tags) || !skill.tags.length) return false;
  const gem = SUPPORT_GEMS[suppId];
  if (!gem) return false;
  if (gem.excludedTags && gem.excludedTags.some(t => skill.tags.includes(t))) return false;
  return skill.tags.some(tag => SUPPORTS_BY_TAG[tag]?.includes(gem.id));
}

export function getCompatibleSupports(skill: SkillDef | null | undefined): SupportDef[] {
  if (!skill || !Array.isArray(skill.tags) || !skill.tags.length) return [];
  const candidateIds = new Set<string>();
  skill.tags.forEach(tag => {
    (SUPPORTS_BY_TAG[tag] || []).forEach(id => candidateIds.add(id));
  });
  const out: SupportDef[] = [];
  Object.values(SUPPORT_GEMS).forEach(gem => {
    if (!candidateIds.has(gem.id)) return;
    if (gem.excludedTags && gem.excludedTags.some(t => skill.tags.includes(t))) return;
    out.push(gem);
  });
  return out;
}
