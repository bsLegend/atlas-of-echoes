import { NORMAL_GEM_TOTAL_XP } from './experience';
import { SKILLS } from './skills';
import type { ActivationMediumInstance, ActivationMediumId, ActivationMediumTier, SkillDef, SkillTag, SupportDef } from '../types';

export const ALL_SKILL_TAGS: readonly SkillTag[] = [
  'Brand', 'Totem', 'AoE', 'Projectile', 'Melee', 'Bow', 'Strike', 'Slam',
  'Trap', 'Mine', 'Minion', 'Golem',
  'Aura', 'Herald', 'Curse', 'Hex', 'Mark', 'Warcry', 'Guard',
  'Stance', 'Arcane', 'Movement', 'Travel', 'Blink', 'Duration',
  'Attack', 'Spell', 'Support', 'Trigger', 'Channelling',
  'Awakened', 'Exceptional', 'Chaining', 'Nova', 'Orb', 'Physical', 'Fire', 'Cold', 'Lightning', 'Chaos', 'Critical'
];

const DAMAGING_TAGS: SkillTag[] = [
  'Brand', 'Totem', 'Attack', 'Spell', 'Projectile', 'Melee', 'Bow', 'Strike', 'Slam',
  'AoE', 'Nova', 'Orb', 'Channelling', 'Trap', 'Mine', 'Minion', 'Golem'
];

const UTILITY_EXCLUDED_TAGS: SkillTag[] = [
  'Aura', 'Herald', 'Curse', 'Hex', 'Mark', 'Guard', 'Stance'
];

export const SUPPORT_GEMS: Record<string, SupportDef> = {
  void_manipulation: {
    id:'void_manipulation', name:'Void Manipulation', short:'VM', color:'#4ade80', icon:'VM',
    tags:['Support','Chaos'], supportedTags:['Chaos'], manaCostMult:1.3,
    elemMoreMap:{chaos:1.34}, noElements:true,
    desc:'34% more Chaos damage. Deal no Elemental damage. Supports Doom Blast and Bursting Toad.'
  },
  hextouch: {
    id:'hextouch', name:'Hextouch', short:'HT', color:'#a78bfa', icon:'HT',
    tags:['Support','Hex','Trigger'], supportedTags:['Hex'], manaCostMult:1.3, curseMultiplier:0.65, durMult:0.5,
    desc:'Player hits apply this Hex once per target every 0.25s. 35% less effect and 50% less duration.'
  },
  awakened_hextouch: {
    id:'awakened_hextouch', name:'Awakened Hextouch', short:'AHT', color:'#f87171', icon:'AHT',
    tags:['Support','Hex','Trigger','Awakened'], supportedTags:['Hex'], manaCostMult:1.3, curseMultiplier:0.8, durMult:0.6,
    dropOnly:true, maxLevel:5, xpPerLevel:NORMAL_GEM_TOTAL_XP,
    desc:'Player hits apply this Hex every 0.25s per target. 20% less effect and 40% less duration. +1 curse limit at level 5.'
  },
  mark_on_hit: {
    id:'mark_on_hit', name:'Mark On Hit', short:'MOH', color:'#4ade80', icon:'MOH',
    tags:['Support','Mark','Trigger'], supportedTags:['Mark'], manaCostMult:2, curseMultiplier:0.85,
    desc:'Hits against rares or bosses trigger this Mark for double mana. 4s cooldown. 15% less effect.'
  },
  blasphemy: {
    id:'blasphemy', name:'Blasphemy', short:'BLS', color:'#a78bfa', icon:'BLS',
    tags:['Support','Hex','Aura'], supportedTags:['Hex'], curseReservation:35, curseMultiplier:0.75, aoePct:60,
    desc:'Reserve 35% mana to curse nearby enemies. 25% less effect and 60% increased area.'
  },
  awakened_blasphemy: {
    id:'awakened_blasphemy', name:'Awakened Blasphemy', short:'ABL', color:'#f87171', icon:'ABL',
    tags:['Support','Hex','Aura','Awakened'], supportedTags:['Hex'], curseReservation:32, curseMultiplier:0.75, aoePct:85,
    dropOnly:true, maxLevel:5, xpPerLevel:NORMAL_GEM_TOTAL_XP,
    desc:'Reserve 32% mana to curse nearby enemies. 25% less effect and 85% increased area. 10% increased effect at level 5.'
  },
  eldritch_blasphemy: {
    id:'eldritch_blasphemy', name:'Eldritch Blasphemy', short:'EBL', color:'#e879f9', icon:'EBL',
    tags:['Support','Hex','Aura','Exceptional'], supportedTags:['Hex'], curseReservation:33, curseMultiplier:0.75, aoePct:85, dropOnly:true,
    desc:'Reserve 33% mana. 25% less effect and 85% increased area. After 5s nearby, enemies deal 10% less damage and act 10% slower. Lingers 1s.'
  },
  impending_doom: {
    id:'impending_doom', name:'Impending Doom', short:'ID', color:'#c084fc', icon:'ID',
    tags:['Support','Hex','Spell','AoE','Chaos','Trigger'], supportedTags:['Hex'], manaCostMult:1.3,
    desc:'When this self-cast Hex ends, Doom Blast hits nearby enemies with Chaos damage. Stores 3 charges, recovering one every 0.15s.'
  },
  hex_bloom: {
    id:'hex_bloom', name:'Hex Bloom', short:'HB', color:'#e879f9', icon:'HB',
    tags:['Support','Hex','AoE'], supportedTags:['Hex'], manaCostMult:1.2, aoePct:25,
    desc:'On death spread this Hex to nearby enemies for its remaining duration, at least 2.5s. 25% increased area.'
  },
  cursed_ground: {
    id:'cursed_ground', name:'Cursed Ground', short:'CG', color:'#a78bfa', icon:'CG',
    tags:['Support','Hex','AoE','Duration'], supportedTags:['Hex'], manaCostMult:1.2, aoePct:20,
    desc:'Curse enemies standing in a zone for 10s. One zone per Hex. 20% increased area.'
  },
  hextoad: {
    id:'hextoad', name:'Hextoad', short:'TOA', color:'#e879f9', icon:'TOA',
    tags:['Support','Hex','AoE','Duration','Spell','Chaos','Exceptional'], supportedTags:['Hex'], manaCostMult:1.6, dropOnly:true,
    desc:'Create one cursed zone for 12s. Every 0.9s a toad leaps and explodes for Chaos damage, inflicting Withered for 2s (+6% Chaos damage taken, up to 15 stacks).'
  },
  hexpass: {
    id:'hexpass', name:'Hexpass', short:'HP', color:'#e879f9', icon:'HP',
    tags:['Support','Hex','Exceptional'], supportedTags:['Hex'], manaCostMult:1.5, aoePct:-25, dropOnly:true,
    desc:'Bypass Hexproof. Cursed enemies cannot crit. 10% increased curse duration and 25% reduced area.'
  },
  empower: {
    id:'empower', name:'Empower Support', short:'EMP', color:'#fb7185', icon:'◆',
    tags:['Support'], supportedTags:[...ALL_SKILL_TAGS], dropOnly:true,
    maxLevel:3, xpPerLevel:2 * NORMAL_GEM_TOTAL_XP, skillLevelsPerLevel:1,
    desc:'Grants +1 level to the supported skill gem per Empower level, up to +3.'
  },
  swiftbrand: {
    id:'swiftbrand', name:'Swiftbrand', short:'SWB', color:'#fbbf24', tags:['Support','Brand','Duration'],
    supportedTags:['Brand'], requiredTags:['Brand','Duration'], brandMoreFreq:1.44, durMult:0.35, manaCostMult:1.2,
    desc:'44% more activation frequency. 65% less brand duration.'
  },
  spell_totem: {
    id:'spell_totem', name:'Spell Totem', short:'ST', color:'#a855f7', tags:['Support','Spell','Totem'],
    supportedTags:['Spell'], requiredTags:['Spell'], excludedTags:['Attack','Movement','Travel','Blink','Aura','Herald','Guard','Trigger','Totem'],
    totemKind:'spell', manaCostMult:2, moreDmg:0.5, moreCastSpeed:0.6, totemDuration:8, totemPlacementTime:0.6,
    totemEmergeTime:0.66, totemPlacementRange:320, totemTargetRange:360,
    desc:'Summon a spell totem for 8s. 50% less damage and 40% less cast speed.'
  },
  ballista_totem: {
    id:'ballista_totem', name:'Ballista Totem', short:'BT', color:'#d97706', tags:['Support','Bow','Projectile','Totem'],
    supportedTags:['Bow','Projectile'], requiredTags:['Attack','Projectile'], excludedTags:['Spell','Melee','Movement','Travel','Blink','Aura','Trigger','Totem'],
    totemKind:'ballista', manaCostMult:1.2, moreDmg:0.7, moreAttackSpeed:0.5, extraMaxTotems:2, totemDuration:8,
    totemPlacementTime:0.5, totemEmergeTime:0.45, totemPlacementRange:185, totemTargetRange:480,
    desc:'Summon a ballista for 8s. +2 maximum, 30% less damage and 50% less attack speed.'
  },
  multiple_totems: {
    id:'multiple_totems', name:'Multiple Totems', short:'MT', color:'#d4b87a', tags:['Support','Totem'],
    supportedTags:['Totem'], requiredTags:['Totem'], manaCostMult:1.4, moreDmg:0.79, extraMaxTotems:2, summonCount:2,
    desc:'Place two totems at once. +2 maximum and 21% less damage.'
  },
  coc: {
    id: 'coc', name: 'Cast on Critical Strike Support', short: 'CoC', color: '#f43f5e',
    desc: 'Attack critical strikes trigger the next ready linked Spell. Each spell has a 150 ms base cooldown shared by all copies.',
    tags: ['Support', 'Trigger'],
    supportedTags: ['Attack'],
    excludedTags: [...UTILITY_EXCLUDED_TAGS, 'Minion', 'Golem']
  },
  gmp: {
    id: 'gmp', name: 'Greater Multi-Proj', short: 'GMP', color: '#38bdf8',
    extraProj: 4, moreDmg: 0.74,
    desc: '+4 Projectiles, 26% Less Projectile Damage',
    tags: ['Support', 'Projectile'],
    supportedTags: ['Projectile', 'Bow'],
    requiredTags: ['Projectile']
  },
  chain: {
    id: 'chain', name: 'Chain Support', short: 'CHN', color: '#facc15',
    extraChains: 2, moreDmg: 0.85,
    desc: 'Projectiles chain +2 times, 15% Less Damage',
    tags: ['Support', 'Chaining', 'Projectile'],
    supportedTags: ['Projectile', 'Chaining', 'Strike', 'Arcane']
  },
  fork: {
    id: 'fork', name: 'Fork Support', short: 'FRK', color: '#4ade80',
    fork: true, moreDmg: 0.90,
    desc: 'Projectiles fork into 2 on hit, 10% Less Damage',
    tags: ['Support', 'Projectile'],
    supportedTags: ['Projectile', 'Bow'],
    requiredTags: ['Projectile']
  },
  nova: {
    id: 'nova', name: 'Nova Ring', short: 'NOV', color: '#c084fc',
    nova: true, moreDmg: 0.85,
    desc: 'Fires projectiles in 360° ring (+4–5 Proj), 15% Less Damage',
    tags: ['Support', 'Projectile', 'Nova'],
    supportedTags: ['Projectile', 'Bow'],
    requiredTags: ['Projectile']
  },
  crit: {
    id: 'crit', name: 'Increased Crit', short: 'CRT', color: '#fde047',
    flatCrit: 6, critMulti: 30,
    desc: '+6% Flat Crit Chance & +30% Crit Multiplier',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  critical_damage: {
    id:'critical_damage', name:'Increased Critical Damage', short:'ICD', color:'#fde047',
    critMulti:100, desc:'+100% Critical Strike Multiplier',
    tags:['Support','Attack','Spell'], supportedTags:DAMAGING_TAGS, excludedTags:UTILITY_EXCLUDED_TAGS
  },
  controlled_destruction: {
    id:'controlled_destruction', name:'Controlled Destruction', short:'CD', color:'#a78bfa',
    moreSpellDmg:1.39, critChanceMult:0.2, desc:'39% More Spell Damage, 80% Less Critical Strike Chance',
    tags:['Support','Spell'], supportedTags:['Spell'], excludedTags:UTILITY_EXCLUDED_TAGS
  },
  spell_echo: {
    id: 'spell_echo', name: 'Spell Echo', short: 'ECHO', color: '#a78bfa',
    moreDmg: 0.90, moreCastSpeed: 1.50, repeatCount: 1, repeatDamageScale: [1.0, 1.0],
    desc: 'Supported Spells repeat 1 additional time; +50% More Cast Speed, 10% Less Damage',
    tags: ['Support', 'Spell'],
    supportedTags: ['Spell', 'Nova', 'Orb', 'AoE'],
    requiredTags: ['Spell'],
    excludedTags: ['Attack', 'Channelling', 'Trigger', 'Movement', 'Aura', 'Herald', 'Guard']
  },
  multistrike: {
    id: 'multistrike', name: 'Multistrike', short: 'MST', color: '#f87171',
    moreAttackSpeed: 1.40, repeatCount: 2, repeatDamageScale: [0.80, 1.20, 1.40],
    desc: 'Supported Melee Attacks repeat 2 additional times (+40% More Melee Attack Speed; -20% / +20% / +40% More Damage per hit)',
    tags: ['Support', 'Attack', 'Melee'],
    supportedTags: ['Melee', 'Strike', 'Slam'],
    requiredTags: ['Attack'],
    excludedTags: ['Spell', 'Channelling', 'Trigger', 'Movement', 'Aura', 'Herald', 'Guard']
  },
  fire: {
    id: 'fire', name: 'Added Fire / Conv', short: 'FIR', color: '#f97316',
    extraElem: { elem: 'fire', pct: 28 }, ailmentStats:{igniteChance:20},
    desc: '+28% of Base Dmg as Extra Fire & +20% chance to Ignite',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  cold: {
    id: 'cold', name: 'Added Cold / Conv', short: 'CLD', color: '#7dd3fc',
    extraElem: { elem: 'cold', pct: 28 }, enablesAilment: 'chill',
    desc: '+28% of Base Dmg as Extra Cold & enables Chill',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  light: {
    id: 'light', name: 'Added Lightning', short: 'LGT', color: '#fef08a',
    extraElem: { elem: 'light', pct: 28 }, ailmentStats:{shockChance:20},
    desc: '+28% of Base Dmg as Extra Lightning & +20% chance to Shock',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  flat_fire: {
    id: 'flat_fire', name: 'Added Flat Fire', short: 'FFR', color: '#fb923c',
    flatElem: 'fire', flatBase: 18, flatPerLvl: 6, ailmentStats:{igniteChance:20},
    desc: 'Adds flat Fire Damage (scales with Skill Level) & +20% chance to Ignite',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  flat_cold: {
    id: 'flat_cold', name: 'Added Flat Cold', short: 'FCL', color: '#38bdf8',
    flatElem: 'cold', flatBase: 18, flatPerLvl: 6, enablesAilment: 'chill',
    desc: 'Adds flat Cold Damage (scales with Skill Level) & enables Chill',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  flat_light: {
    id: 'flat_light', name: 'Added Flat Lightning', short: 'FLG', color: '#facc15',
    flatElem: 'light', flatBase: 18, flatPerLvl: 6, ailmentStats:{shockChance:20},
    desc: 'Adds flat Lightning Damage (scales with Skill Level) & +20% chance to Shock',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  flat_chaos: {
    id: 'flat_chaos', name: 'Added Flat Chaos', short: 'FCH', color: '#a855f7',
    flatElem: 'chaos', flatBase: 18, flatPerLvl: 6, ailmentStats:{poisonChance:20},
    desc: 'Adds flat Chaos Damage (scales with Skill Level) & +20% chance to Poison',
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
    leechPct: 7,
    desc: 'Leech 7% of hit damage as Life',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: ['Attack', 'Spell', 'Projectile', 'Melee', 'Bow', 'Strike', 'Slam', 'AoE', 'Nova', 'Orb', 'Channelling', 'Trap', 'Mine'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  cull: {
    id: 'cull', name: 'Culling Strike', short: 'CUL', color: '#fb923c',
    cullThreshold: 0.10, atkCastSpdPct: 10,
    desc: 'Instantly executes (culls) enemies below 10% Life on hit; +10% Increased Attack & Cast Speed',
    tags: ['Support'],
    supportedTags: ['Attack', 'Spell', 'Projectile', 'Melee', 'AoE', 'Minion'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  aoe: {
    id: 'aoe', name: 'Increased AoE', short: 'AOE', color: '#fbbf24',
    aoePct: 35, moreDmg: 1.15,
    desc: '+35% Area Radius & +15% More AoE Dmg',
    tags: ['Support', 'AoE'],
    supportedTags: ['AoE', 'Slam', 'Nova', 'Orb']
  },
  poison: {
    id: 'poison', name: 'Chance to Poison', short: 'PSN', color: '#22c55e',
    flatElem:'chaos', flatBase:18, flatPerLvl:6, ailmentStats:{poisonChance:40},
    desc:'40% chance to Poison and added Chaos damage scaling with skill level',
    tags: ['Support', 'Duration'],
    supportedTags: ['Attack', 'Spell', 'Duration', 'Projectile', 'Melee', 'Bow', 'Strike', 'Slam', 'AoE', 'Nova', 'Orb', 'Channelling', 'Trap', 'Mine'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  pierce: {
    id: 'pierce', name: 'Pierce Support', short: 'PRC', color: '#93c5fd',
    extraPierce: 3, moreDmg: 1.16,
    desc: 'Projectiles pierce +3 enemies & +16% More Proj Dmg',
    tags: ['Support', 'Projectile'],
    supportedTags: ['Projectile', 'Bow'],
    requiredTags: ['Projectile']
  },
  conc: {
    id: 'conc', name: 'Concentrated Effect', short: 'CNC', color: '#f59e0b',
    moreDmg: 1.42, aoePct: -28,
    desc: '+42% More AoE Dmg, -28% Area Radius',
    tags: ['Support', 'AoE'],
    supportedTags: ['AoE', 'Slam', 'Nova', 'Orb']
  },
  unleash: {
    id: 'unleash', name: 'Unleash Support', short: 'UNL', color: '#e879f9',
    desc: 'Builds up to 3 Seals (1/s); casting fires extra repeats at 65% dmg',
    tags: ['Support', 'Spell', 'Duration'],
    supportedTags: ['Spell', 'Arcane', 'Nova', 'Orb', 'Channelling'],
    requiredTags: ['Spell'],
    excludedTags: ['Attack', ...UTILITY_EXCLUDED_TAGS, 'Movement']
  },
  brutality: {
    id: 'brutality', name: 'Brutality Support', short: 'BRT', color: '#dc2626',
    elemMore: { elem: 'phys', mult: 1.45 }, onlyPhys: true, cannotInflictElemAilments: true,
    desc: '+45% More Physical Damage; cannot deal Elemental/Chaos Damage or inflict Elemental Ailments',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  inspiration: {
    id: 'inspiration', name: 'Inspiration Support', short: 'INS', color: '#60a5fa',
    manaCostMult: 0.70, moreDmg: 1.16, flatCrit: 3,
    desc: '-30% Mana Cost, +16% More Dmg & +3% Flat Crit',
    tags: ['Support', 'Arcane'],
    supportedTags: ['Attack', 'Spell', 'Projectile', 'Melee', 'Bow', 'Strike', 'Slam', 'AoE', 'Nova', 'Orb', 'Channelling', 'Movement', 'Travel', 'Blink', 'Warcry', 'Guard', 'Trap', 'Mine']
  },
  return_proj: {
    id: 'return_proj', name: 'Returning Projectiles', short: 'RET', color: '#2dd4bf',
    returningProjectiles: { returnDamageMult: 0.50 },
    desc: 'Projectiles return to you after max range, terrain, or final target; returning projectiles deal 50% Less Damage',
    tags: ['Support', 'Projectile'],
    supportedTags: ['Projectile', 'Bow'],
    requiredTags: ['Projectile']
  },
  wind_burst: {
    id: 'wind_burst', name: 'Wind Burst', short: 'WND', color: '#86efac',
    moreDmg: 1.12, buffOnHit: 'wind_burst',
    desc: 'Hits trigger Wind Surge (+15% Move & Atk/Cast Speed for 3s) & +12% More Dmg',
    tags: ['Support', 'Movement', 'Duration'],
    supportedTags: ['Attack', 'Spell', 'Projectile', 'Melee', 'Bow', 'Strike', 'Slam', 'AoE', 'Nova', 'Orb', 'Movement', 'Travel', 'Channelling'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  execute: {
    id: 'execute', name: 'Execute Support', short: 'EXE', color: '#fb7185',
    executeThreshold: 0.50, executeMoreDmg: 1.55,
    desc: '+55% More Damage against enemies below 50% Life',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  pcoc: {
    id: 'pcoc', name: 'Power Charge on Crit', short: 'PCoC', color: '#38bdf8',
    flatCrit: 10,
    desc: '+40% chance to gain a Power Charge on Critical Strike & +10% Flat Crit Chance',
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
    castSpdPct: 35,
    desc: '+35% Increased Cast Speed for supported Spells',
    tags: ['Support', 'Spell'],
    supportedTags: ['Spell', 'Arcane', 'Curse', 'Hex', 'Mark', 'Nova', 'Orb', 'Channelling'],
    requiredTags: ['Spell'],
    excludedTags: ['Attack']
  },
  faster_attacks: {
    id: 'faster_attacks', name: 'Faster Attacks', short: 'FAT', color: '#4ade80',
    atkSpdPct: 35,
    desc: '+35% Increased Attack Speed for supported Attacks',
    tags: ['Support', 'Attack'],
    supportedTags: ['Attack', 'Melee', 'Bow', 'Strike', 'Slam', 'Movement'],
    requiredTags: ['Attack'],
    excludedTags: ['Spell']
  },
  less_duration: {
    id: 'less_duration', name: 'Less Duration', short: 'LDR', color: '#fb7185',
    durMult: 0.65, cdMult: 0.80, moreDmg: 1.25,
    desc: '-35% Skill Duration, -20% Cooldown & Delay, +25% More Damage',
    tags: ['Support', 'Duration'],
    supportedTags: ['Duration', 'Movement', 'Travel', 'Blink', 'Trap', 'Mine', 'Guard', 'Warcry', 'Orb']
  },
  more_duration: {
    id: 'more_duration', name: 'More Duration', short: 'MDR', color: '#a78bfa',
    durMult: 1.45,
    desc: '+45% More Skill Effect & Buff Duration',
    tags: ['Support', 'Duration'],
    supportedTags: ['Duration', 'Movement', 'Travel', 'Minion', 'Golem', 'Curse', 'Hex', 'Mark', 'Guard', 'Warcry', 'Aura', 'Orb']
  },
  momentum: {
    id: 'momentum', name: 'Momentum', short: 'MOM', color: '#2dd4bf',
    atkCastSpdPct: 20,
    desc: '+20% Attack/Cast Speed; casting builds up to 5 Momentum (+6% Move Speed & +5% More Dmg/stack for 4s)',
    tags: ['Support', 'Movement', 'Duration'],
    supportedTags: ['Movement', 'Travel', 'Blink', 'Attack', 'Spell', 'Channelling']
  },

  // --- 28 New PoEDB Support Gems (with reworked return_proj & cull = 30 total) ---
  // Strength / Red
  ruthless: {
    id: 'ruthless', name: 'Ruthless', short: 'RTH', color: '#ef4444',
    everyNthHit: { n: 3, moreDamage: 1.85, stun: true },
    desc: 'Every 3rd attack is a Ruthless Blow dealing +85% More Melee Damage with guaranteed heavy stun & knockback',
    tags: ['Support', 'Attack', 'Melee', 'Strike', 'Slam'],
    supportedTags: ['Melee', 'Strike', 'Slam'],
    requiredTags: ['Attack'],
    excludedTags: ['Spell', 'Movement', ...UTILITY_EXCLUDED_TAGS]
  },
  melee_splash: {
    id: 'melee_splash', name: 'Melee Splash', short: 'SPL', color: '#f87171',
    aoePct: 20, meleeSplash: { radius: 115, damageMult: 1.0 },
    desc: 'Strike hits splash 100% damage in an AoE around the primary target (+20% Area Radius)',
    tags: ['Support', 'Attack', 'Melee', 'Strike', 'AoE'],
    supportedTags: ['Strike'],
    requiredTags: ['Strike'],
    excludedTags: ['Spell']
  },
  ancestral_call: {
    id: 'ancestral_call', name: 'Ancestral Call', short: 'ANC', color: '#fb923c',
    moreDmg: 0.90, ancestralTargets: 2,
    desc: 'Supported Strike skills also target 2 additional nearby enemies simultaneously; 10% Less Damage',
    tags: ['Support', 'Attack', 'Melee', 'Strike'],
    supportedTags: ['Strike'],
    requiredTags: ['Strike'],
    excludedTags: ['Spell']
  },
  fist_of_war: {
    id: 'fist_of_war', name: 'Fist of War', short: 'FoW', color: '#f97316',
    cooldownBoost: { cooldown: 2.5, moreDamage: 1.95, moreAoe: 1.60 },
    desc: 'Every 2.5s, your next Slam is Ancestrally Boosted: +95% More Damage & +60% More Area of Effect',
    tags: ['Support', 'Attack', 'Melee', 'Slam', 'AoE'],
    supportedTags: ['Slam'],
    requiredTags: ['Slam'],
    excludedTags: ['Spell', 'Movement']
  },
  pulverise: {
    id: 'pulverise', name: 'Pulverise', short: 'PLV', color: '#dc2626',
    moreDmg: 1.40, moreAoe: 1.30, moreAttackSpeed: 0.85,
    desc: '+40% More Melee Area Damage & +30% More Area of Effect, 15% Less Attack Speed',
    tags: ['Support', 'Attack', 'Melee', 'AoE'],
    supportedTags: ['Melee', 'AoE', 'Slam'],
    requiredTags: ['Melee', 'AoE'],
    excludedTags: ['Spell', 'Bow', ...UTILITY_EXCLUDED_TAGS]
  },
  shockwave: {
    id: 'shockwave', name: 'Shockwave', short: 'SHK', color: '#f59e0b',
    triggerSkill: 'shockwave',
    desc: 'Melee hits trigger a Shockwave Physical AoE burst around the target (1.0s recharge, up to 3 charges)',
    tags: ['Support', 'Attack', 'Melee', 'AoE', 'Trigger'],
    supportedTags: ['Melee', 'Strike', 'Slam'],
    requiredTags: ['Melee'],
    excludedTags: ['Spell', 'Movement']
  },
  fortify: {
    id: 'fortify', name: 'Fortify', short: 'FRT', color: '#b91c1c',
    moreDmg: 1.20, buffOnHit: 'fortify',
    desc: '+20% More Melee Damage; melee hits grant Fortification stacks (max 20, 1% Less Hit Damage Taken per stack for 5s)',
    tags: ['Support', 'Attack', 'Melee', 'Duration'],
    supportedTags: ['Melee', 'Strike', 'Slam'],
    requiredTags: ['Melee'],
    excludedTags: ['Spell']
  },
  lifetap: {
    id: 'lifetap', name: 'Lifetap', short: 'LFT', color: '#e11d48',
    costsLife: true, buffOnHit: 'lifetap',
    desc: 'Supported skill costs Life instead of Mana; spending Life grants Lifetap (+20% More Damage for 4s)',
    tags: ['Support', 'Duration'],
    supportedTags: ['Attack', 'Spell', 'Movement', 'Warcry', 'Guard'],
    excludedTags: ['Aura', 'Herald']
  },
  maim: {
    id: 'maim', name: 'Maim', short: 'MIM', color: '#991b1b',
    elemMore: { elem: 'phys', mult: 1.25 }, maimChance: 0.50,
    desc: '+25% More Physical Damage; hits have 50% chance to Maim (4s: -30% Move Speed, +15% Phys Damage Taken)',
    tags: ['Support', 'Attack'],
    supportedTags: ['Attack', 'Melee', 'Bow', 'Strike', 'Slam'],
    requiredTags: ['Attack'],
    excludedTags: ['Spell', ...UTILITY_EXCLUDED_TAGS]
  },
  rage: {
    id: 'rage', name: 'Rage', short: 'RGE', color: '#ea580c',
    buffOnHit: 'rage',
    desc: 'Melee hits generate Rage (max 50, 0.4s ICD); each Rage grants +1% More Attack Damage & +0.5% Attack Speed',
    tags: ['Support', 'Attack', 'Melee'],
    supportedTags: ['Melee', 'Strike', 'Slam'],
    requiredTags: ['Melee'],
    excludedTags: ['Spell']
  },

  // Dexterity / Green
  point_blank: {
    id: 'point_blank', name: 'Point Blank', short: 'PBK', color: '#22c55e',
    distanceScaling: { closeMult: 1.35, farMult: 0.75, closeDist: 160, farDist: 440 },
    desc: 'Projectile Attacks deal up to +35% More Damage at close range, scaling down to 25% Less Damage at far range',
    tags: ['Support', 'Attack', 'Projectile'],
    supportedTags: ['Projectile', 'Bow'],
    requiredTags: ['Attack', 'Projectile'],
    excludedTags: ['Spell', ...UTILITY_EXCLUDED_TAGS]
  },
  barrage: {
    id: 'barrage', name: 'Barrage', short: 'BRG', color: '#10b981',
    extraProj: 3, moreDmg: 0.55, barrage: true, cdMult: 1.15,
    desc: 'Fires +3 projectiles sequentially in a straight-line burst; 45% Less Damage & +15% Attack Time',
    tags: ['Support', 'Attack', 'Bow', 'Projectile'],
    supportedTags: ['Projectile', 'Bow'],
    requiredTags: ['Attack', 'Projectile'],
    excludedTags: ['Spell', 'Movement', ...UTILITY_EXCLUDED_TAGS]
  },
  volley: {
    id: 'volley', name: 'Volley', short: 'VLY', color: '#4ade80',
    extraProj: 2, moreDmg: 0.85, volley: true,
    desc: 'Fires +2 additional projectiles in parallel lines beside you; 15% Less Projectile Damage',
    tags: ['Support', 'Projectile'],
    supportedTags: ['Projectile', 'Bow'],
    requiredTags: ['Projectile'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  vicious_proj: {
    id: 'vicious_proj', name: 'Vicious Projectiles', short: 'VPR', color: '#16a34a',
    elemMoreMap: { phys: 1.45, chaos: 1.45 }, moreDotPct: 45, moreAttackSpeed: 0.90,
    desc: '+45% More Physical & Chaos Projectile Damage and +45% More DoT Damage; 10% Less Attack Speed',
    tags: ['Support', 'Attack', 'Projectile'],
    supportedTags: ['Projectile', 'Bow'],
    requiredTags: ['Attack', 'Projectile'],
    excludedTags: ['Spell', ...UTILITY_EXCLUDED_TAGS]
  },
  close_combat: {
    id: 'close_combat', name: 'Close Combat', short: 'CLC', color: '#34d399',
    distanceScaling: { closeMult: 1.45, farMult: 1.0, closeDist: 95, farDist: 220 }, buffOnHit: 'combat_rush',
    desc: 'Deals up to +45% More Melee Damage at close range; hits grant Combat Rush (+20% Movement Skill Speed)',
    tags: ['Support', 'Attack', 'Melee', 'Duration'],
    supportedTags: ['Melee', 'Strike', 'Slam'],
    requiredTags: ['Melee'],
    excludedTags: ['Spell']
  },
  nightblade: {
    id: 'nightblade', name: 'Nightblade', short: 'NBL', color: '#059669',
    buffOnHit: 'elusive', elusiveCritMulti: 80,
    desc: 'Critical strikes grant Elusive (up to 30% Dodge & +20% Move Speed decaying over 5s) & +80% Crit Multiplier while Elusive',
    tags: ['Support', 'Attack'],
    supportedTags: ['Melee', 'Strike', 'Attack'],
    requiredTags: ['Attack'],
    excludedTags: ['Spell', ...UTILITY_EXCLUDED_TAGS]
  },
  hypothermia: {
    id: 'hypothermia', name: 'Hypothermia', short: 'HYP', color: '#38bdf8',
    moreDmgVsChilled: 1.35, chillEffectPct: 20,
    desc: '+35% More Damage against Chilled enemies & +20% Increased Chill Effect / Duration',
    tags: ['Support', 'Duration'],
    supportedTags: ['Attack', 'Spell', 'Projectile', 'AoE', 'Melee'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  second_wind: {
    id: 'second_wind', name: 'Second Wind', short: '2ND', color: '#6ee7b7',
    extraCharges: 1, cooldownRecovery: 20,
    desc: 'Supported cooldown skills gain +1 Maximum Charge & +20% Cooldown Recovery Rate',
    tags: ['Support'],
    supportedTags: ['Movement', 'Travel', 'Blink', 'Guard', 'Warcry', 'Spell', 'Attack'],
    excludedTags: ['Channelling', 'Aura', 'Herald']
  },

  // Intelligence / Blue
  spell_cascade: {
    id: 'spell_cascade', name: 'Spell Cascade', short: 'CAS', color: '#60a5fa',
    moreDmg: 0.75, moreAoe: 0.80, spellCascade: true,
    desc: 'Supported AoE Spells also cast in front of and behind the target area (3 overlapping casts); 25% Less Damage & 20% Less AoE',
    tags: ['Support', 'Spell', 'AoE'],
    supportedTags: ['Spell', 'AoE', 'Curse', 'Hex'],
    requiredTags: ['Spell', 'AoE'],
    excludedTags: ['Attack', 'Channelling', 'Trigger', 'Movement', 'Aura', 'Herald', 'Guard']
  },
  arcane_surge: {
    id: 'arcane_surge', name: 'Arcane Surge', short: 'ARS', color: '#38bdf8',
    buffOnHit: 'arcane_surge',
    desc: 'Spending Mana grants Arcane Surge (4s: +20% More Spell Damage, +15% Cast Speed & +40% Mana Regen)',
    tags: ['Support', 'Arcane', 'Spell', 'Duration'],
    supportedTags: ['Spell', 'Arcane', 'Movement', 'Blink', 'Curse'],
    excludedTags: ['Attack', 'Aura', 'Herald']
  },
  efficacy: {
    id: 'efficacy', name: 'Efficacy', short: 'EFF', color: '#818cf8',
    moreSpellDmg: 1.20, moreDotPct: 25, durMult: 1.20,
    desc: '+20% More Spell Damage, +25% More Damage over Time & +20% Increased Skill Effect Duration',
    tags: ['Support', 'Duration'],
    supportedTags: ['Spell', 'Duration', 'Orb', 'Curse', 'Hex', 'Trap', 'Mine'],
    excludedTags: ['Herald', 'Guard']
  },
  elemental_focus: {
    id: 'elemental_focus', name: 'Elemental Focus', short: 'ELF', color: '#2563eb',
    elemMoreMap: { fire: 1.40, cold: 1.40, light: 1.40 }, cannotInflictElemAilments: true,
    desc: '+40% More Elemental Damage; supported skills cannot inflict Elemental Ailments',
    tags: ['Support'],
    supportedTags: ['Attack', 'Spell', 'Projectile', 'AoE', 'Melee', 'Nova', 'Orb'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  deadly_ailments: {
    id:'deadly_ailments', name:'Deadly Ailments', short:'DLY', color:'#84cc16',
    moreAilmentPct:45, hitMultiplier:0.2, desc:'45% more ailment damage, 80% less hit damage',
    tags:['Support'], supportedTags:['Attack','Spell'], excludedTags:UTILITY_EXCLUDED_TAGS
  },
  overcharge: {
    id:'overcharge', name:'Overcharge', short:'OVR', color:'#fde047',
    shockDamageMultiplier:5, hitMultiplier:0.75, desc:'Shock and Sap as though dealing 400% more damage. 25% less hit damage',
    tags:['Support'], supportedTags:['Attack','Spell'], excludedTags:UTILITY_EXCLUDED_TAGS
  },
  swift_affliction: {
    id:'swift_affliction', name:'Swift Affliction', short:'SWF', color:'#84cc16',
    moreDotPct:30, ailmentDurPct:-25, desc:'30% more damage over time, 25% reduced ailment duration',
    tags:['Support','Duration'], supportedTags:['Attack','Spell'], excludedTags:UTILITY_EXCLUDED_TAGS
  },
  chance_to_bleed: {
    id:'chance_to_bleed', name:'Chance to Bleed', short:'BLD', color:'#ef4444',
    flatElem:'phys', flatBase:18, flatPerLvl:6, ailmentStats:{bleedChance:40},
    desc:'40% chance to Bleed and added Physical damage scaling with skill level',
    tags:['Support'], supportedTags:['Attack'], requiredTags:['Attack'], excludedTags:UTILITY_EXCLUDED_TAGS
  },
  combustion: {
    id: 'combustion', name: 'Combustion', short: 'COM', color: '#f97316',
    elemMore: { elem: 'fire', mult: 1.20 }, igniteChancePct: 40, combustionFireResPen: 10,
    desc: '+20% More Fire Damage & +40% Chance to Ignite. Ignited enemies have -10% Fire Resistance',
    tags: ['Support'],
    supportedTags: ['Attack', 'Spell', 'Projectile', 'AoE', 'Melee'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  unbound_ailments: {
    id: 'unbound_ailments', name: 'Unbound Ailments', short: 'UBA', color: '#6366f1',
    moreAilmentPct:25, ailmentDurPct:45, nonDmgAilmentEffPct:40,
    desc:'25% more ailment damage, 45% increased ailment duration and 40% increased non-damaging ailment effect',
    tags: ['Support', 'Duration'],
    supportedTags: ['Attack', 'Spell', 'Projectile', 'AoE', 'Melee', 'Duration'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  infused_channelling: {
    id: 'infused_channelling', name: 'Infused Channelling', short: 'INF', color: '#7c3aed',
    moreDmg: 1.30, buffOnHit: 'infusion',
    desc: '+30% More Channelling Damage; channelling for 0.8s grants Infusion (6s: +10% More Damage & 10% Less Phys/Elem Damage Taken)',
    tags: ['Support', 'Channelling'],
    supportedTags: ['Channelling'],
    requiredTags: ['Channelling'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  elem_prolif: {
    id: 'elem_prolif', name: 'Elemental Proliferation', short: 'PRL', color: '#a855f7',
    prolifRadius:180, ailmentStats:{igniteChance:20,shockChance:20,freezeChance:20},
    desc: 'Elemental ailments spread within 180px. +20% chance to Freeze, Shock and Ignite',
    tags: ['Support', 'AoE'],
    supportedTags: ['Attack', 'Spell', 'Projectile', 'AoE', 'Melee'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  prismatic_burst: {
    id: 'prismatic_burst', name: 'Prismatic Burst', short: 'PRB', color: '#ec4899',
    triggerSkill: 'prismatic_burst',
    desc: 'Supported Attacks trigger a Prismatic Burst AoE spell (0.5s CD) dealing random Fire, Cold, or Lightning damage',
    tags: ['Support', 'Spell', 'AoE', 'Trigger'],
    supportedTags: ['Attack', 'Melee', 'Bow', 'Projectile'],
    requiredTags: ['Attack'],
    excludedTags: ['Spell', ...UTILITY_EXCLUDED_TAGS]
  },
  summon_phantasm: {
    id: 'summon_phantasm', name: 'Summon Phantasm', short: 'PHN', color: '#c084fc',
    triggerSkill: 'summon_phantasm',
    desc: 'Killing an enemy (50%) or hitting a Rare/Boss (20%) summons a Phantasm minion (max 10) firing homing physical bolts for 15s',
    tags: ['Support', 'Minion', 'Duration'],
    supportedTags: ['Attack', 'Spell', 'Minion', 'Golem'],
    excludedTags: UTILITY_EXCLUDED_TAGS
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

export function getSupportDefs(supps: string[] = []): SupportDef[] {
  const out: SupportDef[] = [];
  for (let i = 0; i < supps.length; i++) {
    const g = SUPPORT_GEMS[supps[i]];
    if (g) out.push(g);
  }
  return out;
}

export function getEffectiveSkillTags(skill: SkillDef | string, links: string[] = []): SkillTag[] {
  const sk = typeof skill === 'string' ? SKILLS[skill] : skill;
  const tags = sk?.tags || [];
  if (sk?.type==='hex' || sk?.type==='mark') {
    const mode = links.find(id=>SUPPORT_GEMS[id]?.curseMultiplier && isSupportCompatible(sk,id,links));
    if (mode) return [...tags,SUPPORT_GEMS[mode].curseReservation ? 'Aura' : 'Trigger'];
  }
  return links.some(id => SUPPORT_GEMS[id]?.totemKind && isSupportCompatible(sk,id)) && !tags.includes('Totem') ? [...tags, 'Totem'] : tags;
}

const touches = ['hextouch','awakened_hextouch'];
const grounds = ['cursed_ground','hextoad'];
const curseAuras = ['blasphemy','awakened_blasphemy','eldritch_blasphemy'];
const exclusive = [
  [...curseAuras,...touches,'impending_doom'],
  [...curseAuras,...grounds,'hex_bloom']
];

export function isSupportCompatible(skill: SkillDef | null | undefined, suppId: string, linkedSupps: string[] = []): boolean {
  if (!skill || !Array.isArray(skill.tags) || !skill.tags.length) return false;
  const gem = SUPPORT_GEMS[suppId];
  if (!gem) return false;
  if (skill.type==='mark') return suppId==='mark_on_hit' || suppId==='empower';
  if (gem.supportedTags.length===1 && gem.supportedTags[0]==='Hex' && skill.type!=='hex') return false;
  if (skill.type==='hex') {
    if (suppId==='void_manipulation') return linkedSupps.some(k=>k==='impending_doom' || k==='hextoad');
    if (exclusive.some(group=>group.includes(suppId) && linkedSupps.some(id=>id!==suppId && group.includes(id)))) return false;
    return gem.supportedTags.length===1 && gem.supportedTags[0]==='Hex' ||
      ['empower','aoe','more_duration','less_duration','spell_cascade','faster_casting'].includes(suppId);
  }
  if (skill.type==='bane' && (gem.totemKind || gem.spellCascade)) return false;
  if (skill.bv && (gem.totemKind || gem.spellCascade)) return false;
  if (skill.type === 'winter_orb' && (suppId === 'pierce' || suppId === 'chain' || suppId === 'fork' || suppId === 'return_proj')) return false;
  if (gem.totemKind && (skill.type === 'rf' || skill.id === 'brand_recall')) return false;
  const tags = gem.totemKind ? skill.tags : getEffectiveSkillTags(skill, linkedSupps);
  if (tags.includes('Totem') && ['spell_echo','multistrike','unleash','coc'].includes(suppId)) return false;
  if (gem.excludedTags && gem.excludedTags.some(t => tags.includes(t))) return false;
  if (gem.requiredTags && !gem.requiredTags.every(t => tags.includes(t))) return false;
  return tags.some(tag => SUPPORTS_BY_TAG[tag]?.includes(gem.id));
}

export function getCompatibleSupports(skill: SkillDef | null | undefined, links: string[] = []): SupportDef[] {
  return Object.values(SUPPORT_GEMS).filter(gem => isSupportCompatible(skill, gem.id, links));
}

// Separate from SUPPORT_GEMS, which occupy ordinary sockets.
// Ranges use inclusive integer units. Intervals use tenths and conversion uses percent.
const medium = { category: 'activation_medium', dropOnly: true, manaMultiplier: 1.0 } as const;
type Rolls = Partial<Record<Exclude<keyof ActivationMediumInstance, 'uid'|'mediumId'|'tier'>, readonly [number, number]>>;
export const ACTIVATION_MEDIUMS = {
  rhythm: { ...medium, name: 'Rhythm', range: 480, tiers: {
    3: { triggerInterval:[11,15], moveDmgPerStep:[2,2], moveDmgCap:[10,12] },
    2: { triggerInterval:[6,10], moveDmgPerStep:[2,2], moveDmgCap:[14,16] },
    1: { triggerInterval:[3,5], moveDmgPerStep:[3,3], moveDmgCap:[18,21] }
  }},
  still_attack: { ...medium, name: 'Still Attack', range: 600, tiers: {
    3: { stillMoreDmg:[8,12], stillDmgReduction:[4,6], stillAtkSpeed:[5,5] },
    2: { stillMoreDmg:[14,18], stillDmgReduction:[7,9], stillAtkSpeed:[10,10] },
    1: { stillMoreDmg:[20,26], stillDmgReduction:[10,12], stillAtkSpeed:[15,15] }
  }},
  wind_rhythm: { ...medium, name: 'Wind Rhythm', range: 600, tiers: {
    3: { baseCooldown:[8,8], castSpeedToCdr:[40,50] },
    2: { baseCooldown:[7,7], castSpeedToCdr:[60,70] },
    1: { baseCooldown:[6,6], castSpeedToCdr:[80,85] }
  }}
} satisfies Record<ActivationMediumId, typeof medium & {name:string; range:number; tiers:Record<ActivationMediumTier, Rolls>}>;

export function mediumUnits(key: string) {
  return key === 'castSpeedToCdr' ? 100 : key === 'triggerInterval' || key === 'baseCooldown' ? 10 : 1;
}

export function acceptsMedium(sk: SkillDef, id: ActivationMediumId) {
  if (!sk || !(sk.dmg > 0) || sk.tags?.some(t => t === 'Aura' || t === 'Channelling')) return false;
  if (id === 'rhythm') return !sk.tags?.includes('Movement') && !sk.type.startsWith('dash_');
  return id === 'still_attack' ? sk.kind === 'attack' : id === 'wind_rhythm' && sk.kind === 'spell';
}
