import { NORMAL_GEM_TOTAL_XP } from './experience';
import { SKILLS } from './skills';
import type { ActivationMediumInstance, ActivationMediumId, ActivationMediumTier, SkillDef, SkillTag, SupportDef } from '../types';

export const ALL_SKILL_TAGS: readonly SkillTag[] = [
  'Brand', 'Totem', 'AoE', 'Projectile', 'Melee', 'Bow', 'Strike', 'Slam',
  'Trap', 'Mine', 'Minion', 'Golem',
  'Aura', 'Herald', 'Curse', 'Hex', 'Mark', 'Warcry', 'Guard',
  'Stance', 'Arcane', 'Movement', 'Travel', 'Vaal', 'Blink', 'Duration',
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

export const RITUAL_EXCEPTIONAL_SUPPORTS: ReadonlyArray<{ id: string; weight: number; baseTribute: number }> = [
  { id: 'hextoad',             weight: 12, baseTribute: 3200 },
  { id: 'hexpass',             weight: 12, baseTribute: 3200 },
  { id: 'annihilation',        weight: 11, baseTribute: 3600 },
  { id: 'crystalfall',         weight: 11, baseTribute: 3400 },
  { id: 'fissure',             weight: 11, baseTribute: 3400 },
  { id: 'void_shockwave',      weight: 11, baseTribute: 3500 },
  { id: 'cull_the_weak',       weight: 11, baseTribute: 3500 },
  { id: 'greater_fork',        weight: 9,  baseTribute: 3800 },
  { id: 'greater_chain',       weight: 9,  baseTribute: 3900 },
  { id: 'greater_multistrike', weight: 8,  baseTribute: 4100 },
  { id: 'eldritch_blasphemy',  weight: 9,  baseTribute: 3700 },
  { id: 'awakened_blasphemy',  weight: 8,  baseTribute: 4000 },
  { id: 'awakened_hextouch',   weight: 8,  baseTribute: 4000 },
  { id: 'empower',             weight: 5,  baseTribute: 4800 },
];

export function pickRitualSupport() {
  let roll = Math.random() * RITUAL_EXCEPTIONAL_SUPPORTS.reduce((sum,g)=>sum+g.weight,0);
  return RITUAL_EXCEPTIONAL_SUPPORTS.find(g=>(roll-=g.weight)<0) ?? RITUAL_EXCEPTIONAL_SUPPORTS[0];
}

// Support multipliers apply to all resources unless the modifier is specific to Mana.
const manaOnlyMultipliers = new Set(['inspiration']);
export function supportCostMultiplier(g:SupportDef, st) {
  return st.skillsCostEs && manaOnlyMultipliers.has(g.id) ? 1 : g.manaCostMult || 1;
}

export function supportCost(baseMana:number, st, mult:number, archmage?:SupportDef['archmage'], lifeCostPct=0) {
  // manaCost is the shared payment amount used by casts, triggers and previews.
  let manaCost: number;
  const generic = st.skillCostMult ?? 1;
  mult *= generic;
  if (st.skillsCostEs) {
    const pct = lifeCostPct + (archmage?.unreservedManaPctCost || 0);
    manaCost = Math.round(baseMana * mult) + Math.round((st.maxEs || 0) * pct / 100 * generic);
    if (st.asc?.sanguimancy) manaCost *= 1.5;
  } else {
    manaCost = Math.max(0, Math.round((baseMana + (st.manaCost || 0)) * (st.keystones?.has('twin_cast') ? 1.15 : 1) * mult));
    if (archmage) manaCost += Math.round((st.effectiveMaxMp || 0)*archmage.unreservedManaPctCost/100);
  }
  return { manaCost, manaCostMult:mult, archmageAddedLight:archmage ? Math.round(manaCost*archmage.addedLightPctOfCost/100) : 0 };
}

export function highResonance(p) {
  const r = p?.trinityResonance;
  return !!r && [r.fire,r.cold,r.light].filter(x=>x>=25).length>=2;
}

export const SUPPORT_GEMS: Record<string, SupportDef> = {
  melee_phys_dmg: {
    id: 'melee_phys_dmg', name: 'Melee Physical Damage', short: 'MPD', icon: 'MPD', color: '#f87171', manaCostMult: 1.30,
    tags: ['Support','Attack','Melee'], supportedTags: ['Melee','Strike','Slam'], requiredTags: ['Attack','Melee'], excludedTags: ['Spell',...UTILITY_EXCLUDED_TAGS],
    elemMore: { elem: 'phys', mult: 1.38 }, moreAttackSpeed: 0.90, moreBleedPct: 38,
    desc: "+38% More Melee Phys & Bleed, 10% Less Attack Speed."
  },
  elem_dmg_attacks: {
    id: 'elem_dmg_attacks', name: 'Elemental Damage with Attacks', short: 'WED', icon: 'WED', color: '#f87171', manaCostMult: 1.30,
    tags: ['Support','Attack'], supportedTags: ['Attack','Melee','Bow','Projectile','Strike','Slam'], requiredTags: ['Attack'], excludedTags: ['Spell',...UTILITY_EXCLUDED_TAGS],
    elemMoreMap: { fire: 1.34, cold: 1.34, light: 1.34 },
    desc: "+34% More Elemental Attack Damage."
  },
  damage_on_full_life: {
    id: 'damage_on_full_life', name: 'Damage on Full Life', short: 'DFL', icon: 'DFL', color: '#f87171', manaCostMult: 1.30,
    tags: ['Support','Attack'], requiredTags: ['Attack'], supportedTags: ['Attack','Melee','Bow','Projectile','Strike','Slam'], excludedTags: ['Spell',...UTILITY_EXCLUDED_TAGS],
    fullLifeMoreDmg: 1.38,
    desc: "+38% More Attack Damage while at ≥ 95% Max Life."
  },
  bloodlust: {
    id: 'bloodlust', name: 'Bloodlust', short: 'BLT', icon: 'BLT', color: '#f87171', manaCostMult: 1.25,
    tags: ['Support','Attack','Melee'], requiredTags: ['Attack','Melee'], supportedTags: ['Melee','Strike','Slam'], excludedTags: ['Spell',...UTILITY_EXCLUDED_TAGS],
    moreDmgVsBleeding: 1.42, cannotInflictBleed: true,
    desc: "+42% More Melee Damage vs Bleeding enemies; supported skill cannot inflict Bleed."
  },
  bloodthirst: {
    id: 'bloodthirst', name: 'Bloodthirst', short: 'BTH', icon: 'BTH', color: '#f87171', manaCostMult: 1.30,
    tags: ['Support','Attack'], requiredTags: ['Attack'], supportedTags: ['Attack','Melee','Bow','Strike','Slam'], excludedTags: ['Spell',...UTILITY_EXCLUDED_TAGS],
    bloodthirstLifePct: 2.0,
    desc: "While on Low Life ≤ 50% HP, adds Flat Physical Attack Damage equal to 2% of Max Life."
  },
  burning_damage: {
    id: 'burning_damage', name: 'Burning Damage', short: 'BRN', icon: 'BRN', color: '#f87171', manaCostMult: 1.25,
    tags: ['Support','Fire'], supportedTags: DAMAGING_TAGS, excludedTags: ['Curse','Hex','Mark','Guard','Stance'],
    moreBurnDotPct: 36, killExplosion: { lifePct: 0.03, radius: 110, elem: 'fire', burning: true },
    desc: "+36% More Ignite, Righteous Fire & Burning Damage. Includes Flame Wall. Enemies killed by supported Burning Damage explode for 3% of their maximum Life as Fire Damage."
  },
  fire_penetration: {
    id: 'fire_penetration', name: 'Fire Penetration', short: 'FPN', icon: 'FPN', color: '#f87171', manaCostMult: 1.30,
    tags: ['Support','Fire'], supportedTags: DAMAGING_TAGS, excludedTags: UTILITY_EXCLUDED_TAGS,
    firePen: 28,
    desc: "Supported hits penetrate 28% enemy Fire Resistance."
  },
  cruelty: {
    id: 'cruelty', name: 'Cruelty', short: 'CRL', icon: 'CRL', color: '#f87171', manaCostMult: 1.30,
    tags: ['Support'], supportedTags: DAMAGING_TAGS, excludedTags: UTILITY_EXCLUDED_TAGS,
    moreHitDmg: 1.18, buffOnHit: 'cruelty',
    desc: "+18% More Hit Damage; hits grant Cruelty for 4s: up to +32% More DoT Damage scaled by hit damage vs enemy Max HP."
  },
  life_gain_on_hit: {
    id: 'life_gain_on_hit', name: 'Life Gain on Hit', short: 'LGH', icon: 'LGH', color: '#f87171', manaCostMult: 1.15,
    tags: ['Support','Attack'], requiredTags: ['Attack'], supportedTags: ['Attack','Melee','Bow','Projectile','Strike','Slam'], excludedTags: ['Spell',...UTILITY_EXCLUDED_TAGS],
    lifeOnHitBase: 8, lifeOnHitPerLvl: 1.5,
    desc: "Gain 8 Life plus 1.5 per skill level for each enemy hit."
  },
  knockback: {
    id: 'knockback', name: 'Knockback', short: 'KNK', icon: 'KNK', color: '#f87171', manaCostMult: 1.10,
    tags: ['Support'], supportedTags: DAMAGING_TAGS, excludedTags: UTILITY_EXCLUDED_TAGS,
    knockbackChance: 0.45, knockbackDist: 42, moreDmg: 1.10,
    desc: "45% chance to knock enemies back on hit; +10% More Damage."
  },
  stun: {
    id: 'stun', name: 'Stun', short: 'STN', icon: 'STN', color: '#f87171', manaCostMult: 1.10,
    tags: ['Support'], supportedTags: DAMAGING_TAGS, excludedTags: UTILITY_EXCLUDED_TAGS,
    stunChance: 0.35, stunDuration: 0.55, moreDmg: 1.10,
    desc: "35% chance on hit to Stun non-Pinnacle enemies for 0.55s; +10% More Damage."
  },
  volatility: {
    id: 'volatility', name: 'Volatility', short: 'VOL', icon: 'VOL', color: '#f87171', manaCostMult: 1.30,
    tags: ['Support','Attack'], requiredTags: ['Attack'], supportedTags: ['Attack','Melee','Bow','Projectile','Strike','Slam'], excludedTags: ['Spell',...UTILITY_EXCLUDED_TAGS],
    minDmgMult: 0.50, maxDmgMult: 1.65,
    desc: "Rolls hit damage uniformly between 50% and 165% — average +7.5% hit DPS, huge top-end rolls for Ignite, Shock, Bleed."
  },
  trauma: {
    id: 'trauma', name: 'Trauma', short: 'TRM', icon: 'TRM', color: '#f87171', manaCostMult: 1.35,
    tags: ['Support','Attack','Strike'], requiredTags: ['Attack','Strike'], supportedTags: ['Strike'], excludedTags: ['Spell','Movement',...UTILITY_EXCLUDED_TAGS],
    trauma: { flatPhysPerStack: 7, selfPhysPerStack: 6, maxStacks: 15, duration: 5 },
    desc: "Striking grants stacking Trauma: +7 flat Phys per stack, deals Armor-mitigated self-hit. Up to 15 stacks for 5s. Cannot support Boneshatter."
  },
  earthbreaker: {
    id: 'earthbreaker', name: 'Earthbreaker', short: 'EBR', icon: 'EBR', color: '#f87171', manaCostMult: 1.50,
    tags: ['Support','Attack','Slam'], requiredTags: ['Attack','Slam'], supportedTags: ['Slam'], excludedTags: ['Spell','Movement','Travel','Blink','Aura','Trigger','Totem'],
    totemKind: 'slam', moreDmg: 0.65, moreAttackSpeed: 0.70, totemDuration: 8, totemPlacementTime: 0.55, totemEmergeTime: 0.45, totemPlacementRange: 220, totemTargetRange: 260,
    desc: "Summons an Ancestral Slam Totem that performs supported Slam skills."
  },
  lmp: {
    id: 'lmp', name: 'Multiple Projectiles', short: 'LMP', icon: 'LMP', color: '#4ade80', manaCostMult: 1.30,
    tags: ['Support','Projectile'], requiredTags: ['Projectile'], supportedTags: ['Projectile','Bow'], excludedTags: UTILITY_EXCLUDED_TAGS,
    extraProj: 2, moreDmg: 0.85,
    desc: "+2 Projectiles, 15% Less Projectile Damage. Cannot link with Greater Multiple Projectiles."
  },
  greater_volley: {
    id: 'greater_volley', name: 'Greater Volley', short: 'GVL', icon: 'GVL', color: '#4ade80', manaCostMult: 1.45,
    tags: ['Support','Projectile'], requiredTags: ['Projectile'], supportedTags: ['Projectile','Bow'], excludedTags: UTILITY_EXCLUDED_TAGS,
    extraProj: 4, moreDmg: 0.76, volley: true,
    desc: "+4 Parallel Projectiles, 24% Less Damage. Cannot link with Volley."
  },
  faster_projectiles: {
    id: 'faster_projectiles', name: 'Faster Projectiles', short: 'FPR', icon: 'FPR', color: '#4ade80', manaCostMult: 1.15,
    tags: ['Support','Projectile'], requiredTags: ['Projectile'], supportedTags: ['Projectile','Bow'], excludedTags: UTILITY_EXCLUDED_TAGS,
    projSpeedPct: 45, moreDmg: 1.18,
    desc: "+45% Projectile Speed & +18% More Projectile Damage. Cannot link with Slower Projectiles."
  },
  slower_projectiles: {
    id: 'slower_projectiles', name: 'Slower Projectiles', short: 'SPR', icon: 'SPR', color: '#4ade80', manaCostMult: 1.30,
    tags: ['Support','Projectile'], requiredTags: ['Projectile'], supportedTags: ['Projectile','Bow'], excludedTags: UTILITY_EXCLUDED_TAGS,
    projSpeedPct: -30, moreDmg: 1.32,
    desc: "30% Less Projectile Speed & +32% More Projectile Damage. Cannot link with Faster Projectiles."
  },
  cold_penetration: {
    id: 'cold_penetration', name: 'Cold Penetration', short: 'CPN', icon: 'CPN', color: '#4ade80', manaCostMult: 1.30,
    tags: ['Support','Cold'], supportedTags: DAMAGING_TAGS, excludedTags: UTILITY_EXCLUDED_TAGS,
    coldPen: 28,
    desc: "Supported hits penetrate 28% enemy Cold Resistance."
  },
  mana_leech: {
    id: 'mana_leech', name: 'Mana Leech', short: 'MLC', icon: 'MLC', color: '#4ade80', manaCostMult: 1.00,
    tags: ['Support'], supportedTags: DAMAGING_TAGS, excludedTags: UTILITY_EXCLUDED_TAGS,
    manaLeechPct: 3.5, moreDmg: 1.08,
    desc: "Leech 3.5% of hit damage as Mana & +8% More Damage."
  },
  ice_bite: {
    id: 'ice_bite', name: 'Ice Bite', short: 'ICE', icon: 'ICE', color: '#4ade80', manaCostMult: 1.25,
    tags: ['Support','Cold'], supportedTags: DAMAGING_TAGS, excludedTags: UTILITY_EXCLUDED_TAGS,
    iceBiteFlatPerFrenzy: 12, ailmentStats: { freezeChance: 25 }, frenzyOnChillKill: 0.45,
    desc: "+12 Flat Cold Damage per Frenzy Charge, +25% Freeze chance, 45% chance for Frenzy Charge on killing Chilled/Frozen foes."
  },
  vile_toxins: {
    id: 'vile_toxins', name: 'Vile Toxins', short: 'VTX', icon: 'VTX', color: '#4ade80', manaCostMult: 1.30,
    tags: ['Support'], supportedTags: DAMAGING_TAGS, excludedTags: UTILITY_EXCLUDED_TAGS,
    morePoisonPct: 30, moreHitPerPoison: { pctPerStack: 4, maxStacks: 9 },
    desc: "+30% More Poison Damage & +4% More Hit Damage per Poison on enemy, up to 9 stacks = +36%."
  },
  withering_touch: {
    id: 'withering_touch', name: 'Withering Touch', short: 'WTH', icon: 'WTH', color: '#4ade80', manaCostMult: 1.30,
    tags: ['Support','Attack'], requiredTags: ['Attack'], supportedTags: ['Attack','Melee','Bow','Projectile','Strike','Slam'], excludedTags: ['Spell',...UTILITY_EXCLUDED_TAGS],
    physAsExtraChaosPct: 25, witherOnHit: { chance: 0.30, duration: 2.5 },
    desc: "Gain 25% of Physical as Extra Chaos; 30% chance on hit to inflict Withered for 2.5s."
  },
  crit_strike_affliction: {
    id: 'crit_strike_affliction', name: 'Critical Strike Affliction', short: 'CSA', icon: 'CSA', color: '#4ade80', manaCostMult: 1.25,
    tags: ['Support'], supportedTags: DAMAGING_TAGS, excludedTags: UTILITY_EXCLUDED_TAGS,
    critAilmentDotMulti: 40, critMoreAilmentPct: 20,
    desc: "+40% DoT Multiplier & +20% More Ailment Damage for Ailments inflicted by Critical Strikes."
  },
  sadism: {
    id: 'sadism', name: 'Sadism', short: 'SAD', icon: 'SAD', color: '#4ade80', manaCostMult: 1.25,
    tags: ['Support'], supportedTags: DAMAGING_TAGS, excludedTags: UTILITY_EXCLUDED_TAGS,
    ailmentFasterPct: 65, ailmentDurPct: -55,
    desc: "Ailments deal damage 65% faster, 55% reduced Ailment duration."
  },
  rupture: {
    id: 'rupture', name: 'Rupture', short: 'RPT', icon: 'RPT', color: '#4ade80', manaCostMult: 1.30,
    tags: ['Support','Attack'], requiredTags: ['Attack'], supportedTags: ['Attack','Melee','Bow','Projectile','Strike','Slam'], excludedTags: ['Spell',...UTILITY_EXCLUDED_TAGS],
    ruptureOnCrit: { maxStacks: 3, moreBleedPct: 25, fasterPct: 25, duration: 3 },
    desc: "Attack Crits inflict Rupture for 3s, stacking up to 3: +25% More Bleed Damage taken & Bleeds expire 25% faster per stack."
  },
  blind: {
    id: 'blind', name: 'Blind', short: 'BLN', icon: 'BLN', color: '#4ade80', manaCostMult: 1.10,
    tags: ['Support'], supportedTags: DAMAGING_TAGS, excludedTags: UTILITY_EXCLUDED_TAGS,
    blindChance: 0.25, blindDuration: 4, critVsBlindedPct: 12,
    desc: "25% chance to Blind enemies for 4s (-20% enemy hit accuracy / +15% player evasion vs them) & +12% More Damage vs Blinded."
  },
  focused_ballista: {
    id: 'focused_ballista', name: 'Focused Ballista', short: 'FBA', icon: 'FBA', color: '#4ade80', manaCostMult: 1.25,
    tags: ['Support','Totem','Projectile'], requiredTags: ['Totem','Projectile'], supportedTags: ['Totem'], excludedTags: ['Spell'],
    focusedBallista: true, moreAttackSpeed: 1.35, moreDmg: 1.15,
    desc: "Ballista Totems fire synchronized when you attack toward your cursor; +35% More Attack Speed & +15% More Damage."
  },
  lightning_penetration: {
    id: 'lightning_penetration', name: 'Lightning Penetration', short: 'LPN', icon: 'LPN', color: '#60a5fa', manaCostMult: 1.30,
    tags: ['Support','Lightning'], supportedTags: DAMAGING_TAGS, excludedTags: UTILITY_EXCLUDED_TAGS,
    lightPen: 28,
    desc: "Supported hits penetrate 28% enemy Lightning Resistance."
  },
  energy_leech: {
    id: 'energy_leech', name: 'Energy Leech', short: 'ELC', icon: 'ELC', color: '#60a5fa', manaCostMult: 1.25,
    tags: ['Support'], supportedTags: DAMAGING_TAGS, excludedTags: UTILITY_EXCLUDED_TAGS,
    esLeechPct: 4, moreDmgWhileEsLeech: 1.20, moreDmgOnFullEs: 1.28,
    desc: "Leech 4% of hit damage as ES; +20% More Damage while leeching ES, +28% More Damage while at ≥95% ES."
  },
  intensify: {
    id: 'intensify', name: 'Intensify', short: 'INT', icon: 'INT', color: '#60a5fa', manaCostMult: 1.35,
    tags: ['Support','Spell','AoE'], requiredTags: ['Spell','AoE'], supportedTags: ['Spell','AoE','Nova','Orb'], excludedTags: ['Attack','Totem','Brand','Channelling','Trigger',...UTILITY_EXCLUDED_TAGS],
    intensify: { maxStacks: 3, moreDmgPerStack: 0.16, aoePctPerStack: -12 },
    desc: "Casting builds Intensity up to 3: +16% More Area Damage & -12% Area Radius per stack; loses 1 stack per 160px moved."
  },
  pinpoint: {
    id: 'pinpoint', name: 'Pinpoint', short: 'PIN', icon: 'PIN', color: '#60a5fa', manaCostMult: 1.35,
    tags: ['Support','Spell','Projectile'], requiredTags: ['Spell','Projectile'], supportedTags: ['Spell','Projectile','Orb'], excludedTags: ['Attack','Totem','Brand','Channelling','Trigger',...UTILITY_EXCLUDED_TAGS],
    extraProj: 2, pinpoint: { maxStacks: 3, moreDmgPerStack: 0.18, projPerStack: -1 },
    desc: "+2 Base Projectiles; casting builds Intensity up to 3: +18% More Projectile Damage & -1 Projectile per stack; decays while moving."
  },
  archmage: {
    id: 'archmage', name: 'Archmage', short: 'ARC', icon: 'ARC', color: '#60a5fa', manaCostMult: 1.50,
    tags: ['Support','Spell'], requiredTags: ['Spell'], supportedTags: ['Spell','AoE','Projectile','Nova','Orb','Chaining'], excludedTags: ['Attack','Channelling','Totem','Brand','Trigger','Movement',...UTILITY_EXCLUDED_TAGS],
    archmage: { unreservedManaPctCost: 5, addedLightPctOfCost: 85 },
    desc: "Adds +5% of Unreserved Max Mana to Skill Mana Cost; gains Added Flat Lightning Damage equal to 85% of total Mana Cost. Cannot link with Lifetap."
  },
  innervate: {
    id: 'innervate', name: 'Innervate', short: 'INN', icon: 'INN', color: '#60a5fa', manaCostMult: 1.25,
    tags: ['Support','Lightning'], supportedTags: DAMAGING_TAGS, excludedTags: UTILITY_EXCLUDED_TAGS,
    ailmentStats: { shockChance: 25 }, buffOnKillShocked: 'innervation',
    desc: "+25% Shock Chance; killing a Shocked enemy or hitting a Shocked Boss grants Innervation for 4s: 24 added Lightning Damage plus 7 per skill level."
  },
  trinity_support: {
    id: 'trinity_support', name: 'Trinity', short: 'TRN', icon: 'TRN', color: '#60a5fa', manaCostMult: 1.30,
    tags: ['Support'], supportedTags: DAMAGING_TAGS, excludedTags: UTILITY_EXCLUDED_TAGS,
    trinitySupport: { maxResonance: 50, moreElemAtHigh: 1.30, elemPenAtHigh: 14 },
    desc: "Hits dealing one highest element build Resonance for the other two elements; when Resonance ≥ 25 on ≥2 elements, grants +30% More Elemental Damage & 14% Elemental Penetration."
  },
  bonechill: {
    id: 'bonechill', name: 'Bonechill', short: 'BCH', icon: 'BCH', color: '#60a5fa', manaCostMult: 1.25,
    tags: ['Support','Cold'], supportedTags: DAMAGING_TAGS, excludedTags: UTILITY_EXCLUDED_TAGS,
    bonechill: true, chillEffectPct: 25, enablesAilment: 'chill',
    desc: "+25% Chill Effect; enemies Chilled by supported skill take increased Cold Damage equal to Chill Effect, up to +30%."
  },
  devour: {
    id: 'devour', name: 'Devour', short: 'DEV', icon: 'DEV', color: '#60a5fa', manaCostMult: 1.10,
    tags: ['Support'], supportedTags: DAMAGING_TAGS, excludedTags: UTILITY_EXCLUDED_TAGS,
    devourOnKill: { lifePct: 4, manaPct: 4, icd: 0.25 },
    desc: "Killing enemies consumes them to recover 4% Max Life & 4% Max Mana, up to 4 times/sec."
  },
  cwc: {
    id: 'cwc', name: 'Cast while Channelling', short: 'CwC', icon: 'CwC', color: '#60a5fa', manaCostMult: 1.35,
    tags: ['Support','Channelling'], requiredTags: ['Channelling'], supportedTags: ['Channelling'], excludedTags: [...UTILITY_EXCLUDED_TAGS,'Totem','Minion'],
    cwcInterval: 0.35,
    desc: "Trigger the next linked Spell every 0.35s while channelling. Cannot link with Cast on Critical Strike."
  },
  decay: {
    id: 'decay', name: 'Decay', short: 'DCY', icon: 'DCY', color: '#60a5fa', manaCostMult: 1.25,
    tags: ['Support','Chaos'], supportedTags: DAMAGING_TAGS, excludedTags: UTILITY_EXCLUDED_TAGS,
    decay: { baseDps: 28, perLvl: 9, duration: 8 },
    desc: "Hits inflict Decay, dealing Chaos Damage over Time for 8s scaling with Skill Level, Chaos %, and DoT Multi."
  },
  iron_will: {
    id: 'iron_will', name: 'Iron Will', short: 'IWL', icon: 'IWL', color: '#60a5fa', manaCostMult: 1.20,
    tags: ['Support','Spell'], requiredTags: ['Spell'], supportedTags: ['Spell','AoE','Projectile','Nova','Orb','Brand'], excludedTags: ['Attack',...UTILITY_EXCLUDED_TAGS],
    ironWill: true, moreSpellDmg: 1.12,
    desc: "Strength grants +0.5% Increased Spell Damage per 2 STR & +12% More Spell Damage."
  },
  annihilation: {
    id: 'annihilation', name: 'Annihilation Support', short: 'ANH', icon: 'ANH', color: '#e879f9', manaCostMult: 1.40,
    tags: ['Support','AoE','Chaos','Exceptional'], supportedTags: ['AoE','Slam','Nova','Orb'], requiredTags: ['AoE'], dropOnly: true, maxLevel: 1,
    areaDamageOnly:true, moreDmg: 1.28, explodeOnKill: { chance: 0.35, lifePct: 0.14, elem: 'chaos', radius: 135 },
    desc: "+28% More Area Damage; 35% chance for killed enemies to violently explode for 14% of Max Life as Chaos AoE."
  },
  crystalfall: {
    id: 'crystalfall', name: 'Crystalfall Support', short: 'CRY', icon: 'CRY', color: '#e879f9', manaCostMult: 1.40,
    tags: ['Support','Attack','Melee','Slam','AoE','Cold','Exceptional'], requiredTags: ['Slam'], supportedTags: ['Slam'], dropOnly: true, maxLevel: 1,
    moreDmg: 1.22, triggerSkill: 'crystalfall',
    desc: "+22% More Slam Damage; Slams erupt jagged crystal spires 0.4s later dealing 65% of Slam damage as Physical/Cold AoE with guaranteed Chill."
  },
  fissure: {
    id: 'fissure', name: 'Fissure Support', short: 'FIS', icon: 'FIS', color: '#e879f9', manaCostMult: 1.40,
    tags: ['Support','Attack','Melee','Slam','Fire','AoE','Trigger','Exceptional'], requiredTags: ['Slam'], supportedTags: ['Slam'], dropOnly: true, maxLevel: 1,
    moreDmg: 1.18, triggerSkill: 'fissure',
    desc: "+18% More Slam Damage; Slams crack open 3 volcanic Fire Fissures radiating forward that erupt sequentially for 35% of Slam damage as Fire AoE & +40% Ignite chance."
  },
  void_shockwave: {
    id: 'void_shockwave', name: 'Void Shockwave Support', short: 'VSW', icon: 'VSW', color: '#e879f9', manaCostMult: 1.40,
    tags: ['Support','Attack','Melee','AoE','Chaos','Trigger','Exceptional'], requiredTags: ['Melee'], supportedTags: ['Melee','Strike','Slam'], dropOnly: true, maxLevel: 1,
    triggerSkill: 'void_shockwave',
    desc: "Melee hits unleash a Chaos/Physical Void Shockwave — 0.75s recharge, 4 charges — pulling nearby enemies inward and inflicting 2 stacks of Withered. Cannot link with Shockwave."
  },
  greater_multistrike: {
    id: 'greater_multistrike', name: 'Greater Multistrike Support', short: 'G.Mst', icon: 'GMS', color: '#ff7043', manaCostMult: 1.50,
    tags: ['Support','Attack','Melee','Exceptional'], requiredTags: ['Attack'], supportedTags: ['Melee'], excludedTags: ['Spell','Channelling','Trigger','Movement','Travel','Vaal',...UTILITY_EXCLUDED_TAGS], dropOnly: true, maxLevel: 1,
    moreAttackSpeed: 1.44, repeatCount: 3, repeatDamageScale: [0.85, 1.18, 1.38, 1.58],
    desc: "Melee Attacks repeat 3 additional times with 44% more Attack Speed. Deal 85%, 118%, 138% and 158% damage in sequence. Cannot link with Multistrike."
  },
  greater_chain: {
    id: 'greater_chain', name: 'Greater Chain Support', short: 'G.Chn', icon: 'GCH', color: '#4dd0e1', manaCostMult: 1.50,
    tags: ['Support','Chaining','Projectile','Exceptional'], supportedTags: ['Projectile','Chaining'], dropOnly: true, maxLevel: 1,
    extraChains: 3, hitMultiplier: 0.88,
    desc: "Chains 3 additional times. Deals 12% less Damage with Hits. Cannot link with Chain."
  },
  greater_fork: {
    id: 'greater_fork', name: 'Greater Fork Support', short: 'GFK', icon: 'GFK', color: '#e879f9', manaCostMult: 1.45,
    tags: ['Support','Projectile','Exceptional'], requiredTags: ['Projectile'], supportedTags: ['Projectile','Bow'], dropOnly: true, maxLevel: 1,
    fork: true, forkCount: 3, forkDepth: 2, moreDmg: 1.10,
    desc: "Projectiles fork into 3 projectiles on hit, and forked projectiles can fork a second time; +10% More Projectile Damage. Cannot link with Fork."
  },
  cull_the_weak: {
    id: 'cull_the_weak', name: 'Cull the Weak Support', short: 'CTW', icon: 'CTW', color: '#e879f9', manaCostMult: 1.30,
    tags: ['Support','Exceptional'], supportedTags: DAMAGING_TAGS, excludedTags: UTILITY_EXCLUDED_TAGS, dropOnly: true, maxLevel: 1,
    cullThreshold: 0.15, atkCastSpdPct: 15, cullMultiDebuffMoreDmg: { minDebuffs: 3, mult: 1.25 },
    desc: "Executes enemies below 15% Life (12% vs Pinnacle Bosses), +15% Attack/Cast Speed, and +25% More Damage vs enemies with ≥3 active Ailments/Curses. Cannot link with Cull."
  },
  void_manipulation: {
    id:'void_manipulation', name:'Void Manipulation', short:'VM', color:'#4ade80', icon:'VM',
    tags:['Support','Chaos'], supportedTags:[...DAMAGING_TAGS,'Chaos'], manaCostMult:1.30,
    elemMoreMap:{chaos:1.35}, noElements:true,
    desc:'35% more Chaos damage. Deal no Elemental damage. Supports Doom Blast and Bursting Toad.'
  },
  hextouch: {
    id:'hextouch', name:'Hextouch', short:'HT', color:'#a78bfa', icon:'HT',
    tags:['Support','Hex','Trigger'], supportedTags:['Hex'], manaCostMult:1.30, curseMultiplier:0.65, durMult:0.5,
    desc:'Player hits apply this Hex once per target every 0.25s. 35% less effect and 50% less duration.'
  },
  awakened_hextouch: {
    id:'awakened_hextouch', name:'Awakened Hextouch', short:'AHT', color:'#f87171', icon:'AHT',
    tags:['Support','Hex','Trigger','Awakened'], supportedTags:['Hex'], manaCostMult:1.30, curseMultiplier:0.8, durMult:0.6,
    dropOnly:true, maxLevel:5, xpPerLevel:NORMAL_GEM_TOTAL_XP,
    desc:'Player hits apply this Hex every 0.25s per target. 20% less effect and 40% less duration. +1 curse limit at level 5.'
  },
  mark_on_hit: {
    id:'mark_on_hit', name:'Mark On Hit', short:'MOH', color:'#4ade80', icon:'MOH',
    tags:['Support','Mark','Trigger'], supportedTags:['Mark'], manaCostMult:2.00, curseMultiplier:0.85,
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
    tags:['Support','Hex','Spell','AoE','Chaos','Trigger'], supportedTags:['Hex'], manaCostMult:1.30,
    desc:'When this self-cast Hex ends, Doom Blast hits nearby enemies with Chaos damage. Stores 3 charges, recovering one every 0.15s.'
  },
  hex_bloom: {
    id:'hex_bloom', name:'Hex Bloom', short:'HB', color:'#e879f9', icon:'HB',
    tags:['Support','Hex','AoE'], supportedTags:['Hex'], manaCostMult:1.20, aoePct:25,
    desc:'On death spread this Hex to nearby enemies for its remaining duration, at least 2.5s. 25% increased area.'
  },
  cursed_ground: {
    id:'cursed_ground', name:'Cursed Ground', short:'CG', color:'#a78bfa', icon:'CG',
    tags:['Support','Hex','AoE','Duration'], supportedTags:['Hex'], manaCostMult:1.20, aoePct:20,
    desc:'Curse enemies standing in a zone for 10s. One zone per Hex. 20% increased area.'
  },
  hextoad: {
    id:'hextoad', name:'Hextoad', short:'TOA', color:'#e879f9', icon:'TOA',
    tags:['Support','Hex','AoE','Duration','Spell','Chaos','Exceptional'], supportedTags:['Hex'], manaCostMult:1.50, dropOnly:true,
    desc:'Create one cursed zone for 12s. Every 0.9s a toad leaps and explodes for Chaos damage, inflicting Withered for 2s (+6% Chaos damage taken, up to 15 stacks).'
  },
  hexpass: {
    id:'hexpass', name:'Hexpass', short:'HP', color:'#e879f9', icon:'HP',
    tags:['Support','Hex','Exceptional'], supportedTags:['Hex'], manaCostMult:1.45, aoePct:-25, dropOnly:true,
    desc:'Bypass Hexproof. 10% increased curse duration and 25% reduced area.'
  },
  empower: {
    manaCostMult:1.30,
    id:'empower', name:'Empower Support', short:'EMP', color:'#fb7185', icon:'◆',
    tags:['Support','Exceptional'], supportedTags:[...ALL_SKILL_TAGS], dropOnly:true,
    maxLevel:3, xpPerLevel:2 * NORMAL_GEM_TOTAL_XP, skillLevelsPerLevel:1,
    desc:'Grants +1 level to the supported skill gem per Empower level, up to +3.'
  },
  swiftbrand: {
    id:'swiftbrand', name:'Swiftbrand', short:'SWB', color:'#fbbf24', tags:['Support','Brand','Duration'],
    supportedTags:['Brand'], requiredTags:['Brand','Duration'], brandMoreFreq:1.40, durMult:0.40, manaCostMult:1.25,
    desc:'40% more activation frequency. 60% less brand duration.'
  },
  spell_totem: {
    id:'spell_totem', name:'Spell Totem', short:'ST', color:'#a855f7', tags:['Support','Spell','Totem'],
    supportedTags:['Spell'], requiredTags:['Spell'], excludedTags:['Attack','Movement','Travel','Blink','Aura','Herald','Guard','Trigger','Totem'],
    totemKind:'spell', manaCostMult:2.00, moreDmg:0.6, moreCastSpeed:0.75, totemDuration:8, totemPlacementTime:0.6,
    totemEmergeTime:0.4, totemPlacementRange:320, totemTargetRange:360,
    desc:'Summon a spell totem for 8s. 40% less damage and 25% less cast speed.'
  },
  ballista_totem: {
    id:'ballista_totem', name:'Ballista Totem', short:'BT', color:'#d97706', tags:['Support','Bow','Projectile','Totem'],
    supportedTags:['Bow','Projectile'], requiredTags:['Attack','Projectile'], excludedTags:['Spell','Melee','Movement','Travel','Blink','Aura','Trigger','Totem'],
    totemKind:'ballista', manaCostMult:1.30, moreDmg:0.7, moreAttackSpeed:0.5, extraMaxTotems:2, totemDuration:8,
    totemPlacementTime:0.5, totemEmergeTime:0.45, totemPlacementRange:185, totemTargetRange:480,
    desc:'Summon a ballista for 8s. +2 maximum, 30% less damage and 50% less attack speed.'
  },
  multiple_totems: {
    id:'multiple_totems', name:'Multiple Totems', short:'MT', color:'#d4b87a', tags:['Support','Totem'],
    supportedTags:['Totem'], requiredTags:['Totem'], manaCostMult:1.40, moreDmg:0.79, extraMaxTotems:2, summonCount:2,
    desc:'Place two totems at once. +2 maximum and 21% less damage.'
  },
  coc: {
    manaCostMult:1.40,
    id: 'coc', name: 'Cast on Critical Strike Support', short: 'CoC', color: '#f43f5e',
    triggerAreaPct: 25, triggerRepeatChance: 20,
    desc: 'Attack critical strikes trigger the next ready linked Spell with 25% increased Area. 20% chance to cast it a second time. Each spell has a 150 ms base cooldown shared by all copies.',
    tags: ['Support', 'Trigger'],
    supportedTags: ['Attack'],
    excludedTags: [...UTILITY_EXCLUDED_TAGS, 'Minion', 'Golem']
  },
  gmp: {
    manaCostMult:1.50,
    id: 'gmp', name: 'Greater Multi-Proj', short: 'GMP', color: '#38bdf8',
    extraProj: 4, moreDmg: 0.74,
    desc: '+4 Projectiles, 26% Less Projectile Damage',
    tags: ['Support', 'Projectile'],
    supportedTags: ['Projectile', 'Bow'],
    requiredTags: ['Projectile']
  },
  chain: {
    manaCostMult:1.40,
    id: 'chain', name: 'Chain Support', short: 'CHN', color: '#facc15',
    extraChains: 2, moreDmg: 0.85,
    desc: 'Projectiles chain +2 times, 15% Less Damage',
    tags: ['Support', 'Chaining', 'Projectile'],
    supportedTags: ['Projectile', 'Chaining', 'Strike', 'Arcane']
  },
  fork: {
    manaCostMult:1.30,
    id: 'fork', name: 'Fork Support', short: 'FRK', color: '#4ade80',
    fork: true, moreDmg: 0.90,
    desc: 'Projectiles fork into 2 on hit, 10% Less Damage',
    tags: ['Support', 'Projectile'],
    supportedTags: ['Projectile', 'Bow'],
    requiredTags: ['Projectile']
  },
  nova: {
    manaCostMult:1.40,
    id: 'nova', name: 'Nova Ring', short: 'NOV', color: '#c084fc',
    nova: true, moreDmg: 0.78,
    desc: 'Fires projectiles in 360° ring (+4–5 Proj), 22% Less Damage',
    tags: ['Support', 'Projectile', 'Nova'],
    supportedTags: ['Projectile', 'Bow'],
    requiredTags: ['Projectile']
  },
  crit: {
    manaCostMult:1.20,
    id: 'crit', name: 'Increased Crit', short: 'CRT', color: '#fde047',
    flatCrit: 3, critMulti: 25,
    desc: '+3% Flat Crit Chance & +25% Crit Multiplier',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  critical_damage: {
    manaCostMult:1.25,
    id:'critical_damage', name:'Increased Critical Damage', short:'ICD', color:'#fde047',
    critMulti:80, desc:'+80% Critical Strike Multiplier',
    tags:['Support','Attack','Spell'], supportedTags:DAMAGING_TAGS, excludedTags:UTILITY_EXCLUDED_TAGS
  },
  controlled_destruction: {
    manaCostMult:1.30,
    id:'controlled_destruction', name:'Controlled Destruction', short:'CD', color:'#a78bfa',
    moreSpellDmg:1.36, critChanceMult:0.2, desc:'36% More Spell Damage, 80% Less Critical Strike Chance',
    tags:['Support','Spell'], supportedTags:['Spell'], excludedTags:UTILITY_EXCLUDED_TAGS
  },
  spell_echo: {
    manaCostMult:1.45,
    id: 'spell_echo', name: 'Spell Echo', short: 'ECHO', color: '#a78bfa',
    moreDmg: 0.90, moreCastSpeed: 1.48, repeatCount: 1, repeatDamageScale: [1.0, 1.0],
    desc: 'Supported Spells repeat 1 additional time; +48% More Cast Speed, 10% Less Damage',
    tags: ['Support', 'Spell'],
    supportedTags: ['Spell', 'Nova', 'Orb', 'AoE'],
    requiredTags: ['Spell'],
    excludedTags: ['Attack', 'Channelling', 'Trigger', 'Movement', 'Aura', 'Herald', 'Guard']
  },
  multistrike: {
    manaCostMult:1.50,
    id: 'multistrike', name: 'Multistrike', short: 'MST', color: '#f87171',
    moreAttackSpeed: 1.38, repeatCount: 2, repeatDamageScale: [0.75, 1.05, 1.30],
    desc: 'Supported Melee Attacks repeat 2 additional times (+38% More Melee Attack Speed; -25% / +5% / +30% More Damage per hit)',
    tags: ['Support', 'Attack', 'Melee'],
    supportedTags: ['Melee', 'Strike', 'Slam'],
    requiredTags: ['Attack'],
    excludedTags: ['Spell', 'Channelling', 'Trigger', 'Movement', 'Aura', 'Herald', 'Guard']
  },
  fire: {
    manaCostMult:1.25,
    id: 'fire', name: 'Added Fire / Conv', short: 'FIR', color: '#f97316',
    extraElem: { elem: 'fire', pct: 24 }, ailmentStats:{igniteChance:20},
    desc: '+24% of Base Dmg as Extra Fire & +20% chance to Ignite',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  cold: {
    manaCostMult:1.25,
    id: 'cold', name: 'Added Cold / Conv', short: 'CLD', color: '#7dd3fc',
    extraElem: { elem: 'cold', pct: 24 }, enablesAilment: 'chill',
    desc: '+24% of Base Dmg as Extra Cold & enables Chill',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  light: {
    manaCostMult:1.25,
    id: 'light', name: 'Added Lightning', short: 'LGT', color: '#fef08a',
    extraElem: { elem: 'light', pct: 24 }, ailmentStats:{shockChance:20},
    desc: '+24% of Base Dmg as Extra Lightning & +20% chance to Shock',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  flat_fire: {
    manaCostMult:1.20,
    id: 'flat_fire', name: 'Added Flat Fire', short: 'FFR', color: '#fb923c',
    flatElem: 'fire', flatBase: 18, flatPerLvl: 6, ailmentStats:{igniteChance:20},
    desc: 'Adds flat Fire Damage (scales with Skill Level) & +20% chance to Ignite',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  flat_cold: {
    manaCostMult:1.20,
    id: 'flat_cold', name: 'Added Flat Cold', short: 'FCL', color: '#38bdf8',
    flatElem: 'cold', flatBase: 18, flatPerLvl: 6, enablesAilment: 'chill',
    desc: 'Adds flat Cold Damage (scales with Skill Level) & enables Chill',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  flat_light: {
    manaCostMult:1.20,
    id: 'flat_light', name: 'Added Flat Lightning', short: 'FLG', color: '#facc15',
    flatElem: 'light', flatBase: 20, flatPerLvl: 6.5, ailmentStats:{shockChance:20},
    desc: 'Adds flat Lightning Damage (scales with Skill Level) & +20% chance to Shock',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  flat_chaos: {
    manaCostMult:1.20,
    id: 'flat_chaos', name: 'Added Flat Chaos', short: 'FCH', color: '#a855f7',
    flatElem: 'chaos', flatBase: 16, flatPerLvl: 5.5, ailmentStats:{poisonChance:25},
    desc: 'Adds flat Chaos Damage (scales with Skill Level) & +25% chance to Poison',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  flat_phys: {
    manaCostMult:1.20,
    id: 'flat_phys', name: 'Added Flat Physical', short: 'FPH', color: '#e2e8f0',
    flatElem: 'phys', flatBase: 18, flatPerLvl: 6,
    desc: 'Adds flat Physical Damage (scales with Skill Level)',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  conv_p2l: {
    manaCostMult:1.15,
    id: 'conv_p2l', name: 'Phys to Lightning', short: 'P→L', color: '#fde047',
    conv: { from: 'phys', to: 'light', pct: 50 }, elemMore: { elem: 'light', mult: 1.15 },
    desc: 'Converts 50% of Physical Damage to Lightning & +15% More Lightning Dmg',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  conv_l2f: {
    manaCostMult:1.15,
    id: 'conv_l2f', name: 'Lightning to Fire', short: 'L→F', color: '#f97316',
    conv: { from: 'light', to: 'fire', pct: 50 }, elemMore: { elem: 'fire', mult: 1.15 },
    desc: 'Converts 50% of Lightning Damage to Fire & +15% More Fire Dmg',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  conv_c2f: {
    manaCostMult:1.15,
    id: 'conv_c2f', name: 'Cold to Fire', short: 'C→F', color: '#fb923c',
    conv: { from: 'cold', to: 'fire', pct: 50 }, elemMore: { elem: 'fire', mult: 1.15 },
    desc: 'Converts 50% of Cold Damage to Fire & +15% More Fire Dmg',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  leech: {
    manaCostMult:1.20,
    id: 'leech', name: 'Life Leech', short: 'LCH', color: '#ef4444',
    leechPct: 5,
    desc: 'Leech 5% of hit damage as Life',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: ['Attack', 'Spell', 'Projectile', 'Melee', 'Bow', 'Strike', 'Slam', 'AoE', 'Nova', 'Orb', 'Channelling', 'Trap', 'Mine'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  cull: {
    manaCostMult:1.10,
    id: 'cull', name: 'Culling Strike', short: 'CUL', color: '#fb923c',
    cullThreshold: 0.10, atkCastSpdPct: 10,
    desc: 'Instantly executes (culls) enemies below 10% Life on hit; +10% Increased Attack & Cast Speed',
    tags: ['Support'],
    supportedTags: ['Attack', 'Spell', 'Projectile', 'Melee', 'AoE', 'Minion'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  aoe: {
    manaCostMult:1.30,
    id: 'aoe', name: 'Increased AoE', short: 'AOE', color: '#fbbf24',
    areaDamageOnly:true, aoePct: 40, moreDmg: 1.10,
    desc: '+40% Area Radius & +10% More AoE Dmg',
    tags: ['Support', 'AoE'],
    supportedTags: ['AoE', 'Slam', 'Nova', 'Orb']
  },
  poison: {
    manaCostMult:1.20,
    id: 'poison', name: 'Chance to Poison', short: 'PSN', color: '#22c55e',
    flatElem:'chaos', flatBase:18, flatPerLvl:6, ailmentStats:{poisonChance:40},
    desc:'40% chance to Poison and added Chaos damage scaling with skill level',
    tags: ['Support', 'Duration'],
    supportedTags: ['Attack', 'Spell', 'Duration', 'Projectile', 'Melee', 'Bow', 'Strike', 'Slam', 'AoE', 'Nova', 'Orb', 'Channelling', 'Trap', 'Mine'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  pierce: {
    manaCostMult:1.25,
    id: 'pierce', name: 'Pierce Support', short: 'PRC', color: '#93c5fd',
    extraPierce: 3, moreDmg: 1.15,
    desc: 'Projectiles pierce +3 enemies & +15% More Proj Dmg',
    tags: ['Support', 'Projectile'],
    supportedTags: ['Projectile', 'Bow'],
    requiredTags: ['Projectile']
  },
  conc: {
    manaCostMult:1.35,
    id: 'conc', name: 'Concentrated Effect', short: 'CNC', color: '#f59e0b',
    areaDamageOnly:true, moreDmg: 1.38, aoePct: -26,
    desc: '+38% More AoE Dmg, -26% Area Radius',
    tags: ['Support', 'AoE'],
    supportedTags: ['AoE', 'Slam', 'Nova', 'Orb']
  },
  unleash: {
    manaCostMult:1.45,
    id: 'unleash', name: 'Unleash Support', short: 'UNL', color: '#e879f9',
    desc: 'Builds up to 3 Seals (1/s); casting fires extra repeats at 65% dmg',
    tags: ['Support', 'Spell', 'Duration'],
    supportedTags: ['Spell', 'Arcane', 'Nova', 'Orb', 'Channelling'],
    requiredTags: ['Spell'],
    excludedTags: ['Attack', ...UTILITY_EXCLUDED_TAGS, 'Movement']
  },
  brutality: {
    manaCostMult:1.30,
    id: 'brutality', name: 'Brutality Support', short: 'BRT', color: '#dc2626',
    elemMore: { elem: 'phys', mult: 1.42 }, onlyPhys: true, cannotInflictElemAilments: true,
    killExplosion: { lifePct: 0.03, radius: 110, elem: 'phys' },
    desc: '+42% More Physical Damage; enemies killed by supported Hits explode for 3% of their maximum Life as Physical Damage; cannot deal Elemental/Chaos Damage or inflict Elemental Ailments',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  inspiration: {
    id: 'inspiration', name: 'Inspiration Support', short: 'INS', color: '#60a5fa',
    manaCostMult:0.68, moreDmg: 1.15, flatCrit: 2,
    desc: '-32% Mana Cost, +15% More Dmg & +2% Flat Crit',
    tags: ['Support', 'Arcane'],
    supportedTags: ['Attack', 'Spell', 'Projectile', 'Melee', 'Bow', 'Strike', 'Slam', 'AoE', 'Nova', 'Orb', 'Channelling', 'Movement', 'Travel', 'Blink', 'Warcry', 'Guard', 'Trap', 'Mine']
  },
  return_proj: {
    manaCostMult:1.40,
    id: 'return_proj', name: 'Returning Projectiles', short: 'RET', color: '#2dd4bf',
    returningProjectiles: { returnDamageMult: 0.40 },
    desc: 'Projectiles return to you after max range, terrain, or final target; returning projectiles deal 60% Less Damage',
    tags: ['Support', 'Projectile'],
    supportedTags: ['Projectile', 'Bow'],
    requiredTags: ['Projectile']
  },
  wind_burst: {
    manaCostMult:1.20,
    id: 'wind_burst', name: 'Wind Burst', short: 'WND', color: '#86efac',
    moreDmg: 1.12, buffOnHit: 'wind_burst',
    desc: 'Hits trigger Wind Surge (+15% Move & Atk/Cast Speed for 3s) & +12% More Dmg',
    tags: ['Support', 'Movement', 'Duration'],
    supportedTags: ['Attack', 'Spell', 'Projectile', 'Melee', 'Bow', 'Strike', 'Slam', 'AoE', 'Nova', 'Orb', 'Movement', 'Travel', 'Channelling'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  execute: {
    manaCostMult:1.30,
    id: 'execute', name: 'Execute Support', short: 'EXE', color: '#fb7185',
    executeThreshold: 0.50, executeMoreDmg: 1.48,
    desc: '+48% More Damage against enemies below 50% Life',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: DAMAGING_TAGS,
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  pcoc: {
    manaCostMult:1.15,
    id: 'pcoc', name: 'Power Charge on Crit', short: 'PCoC', color: '#38bdf8',
    flatCrit: 2, moreDmgPerPowerCharge: 4,
    desc: '+40% chance to gain a Power Charge on Critical Strike & +2% Flat Crit Chance and 4% more damage per Power Charge',
    tags: ['Support', 'Arcane', 'Trigger'],
    supportedTags: ['Attack', 'Spell', 'Projectile', 'Melee', 'Bow', 'Strike', 'Slam', 'AoE', 'Nova', 'Orb', 'Channelling'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  fcos: {
    manaCostMult:1.15,
    id: 'fcos', name: 'Frenzy on Shatter', short: 'FCOS', color: '#22c55e',
    elemMore: { elem: 'cold', mult: 1.10 }, desc: '+55% Frenzy Charge when Shattering Frozen enemies & +25% Frenzy on Kill and 10% more Cold damage',
    tags: ['Support', 'Attack', 'Spell'],
    supportedTags: ['Attack', 'Spell', 'Projectile', 'Melee', 'Bow', 'Strike', 'Slam', 'AoE', 'Nova', 'Orb', 'Channelling'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  ecom: {
    manaCostMult:1.15,
    id: 'ecom', name: 'Endurance on Hit', short: 'ECoH', color: '#ef4444',
    moreDmgPerEnduranceCharge: 3, desc: '+28% chance to gain an Endurance Charge on Hit & +22% on Kill and 3% more Melee damage per Endurance Charge',
    tags: ['Support', 'Melee', 'Guard'],
    supportedTags: ['Attack', 'Spell', 'Melee', 'Strike', 'Slam', 'AoE', 'Movement', 'Projectile', 'Bow', 'Nova', 'Orb', 'Channelling'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  faster_casting: {
    manaCostMult:1.20,
    id: 'faster_casting', name: 'Faster Casting', short: 'FCT', color: '#38bdf8',
    castSpdPct: 35,
    desc: '+35% Increased Cast Speed for supported Spells',
    tags: ['Support', 'Spell'],
    supportedTags: ['Spell', 'Arcane', 'Curse', 'Hex', 'Mark', 'Nova', 'Orb', 'Channelling'],
    requiredTags: ['Spell'],
    excludedTags: ['Attack']
  },
  faster_attacks: {
    manaCostMult:1.20,
    id: 'faster_attacks', name: 'Faster Attacks', short: 'FAT', color: '#4ade80',
    atkSpdPct: 35,
    desc: '+35% Increased Attack Speed for supported Attacks',
    tags: ['Support', 'Attack'],
    supportedTags: ['Attack', 'Melee', 'Bow', 'Strike', 'Slam', 'Movement'],
    requiredTags: ['Attack'],
    excludedTags: ['Spell']
  },
  less_duration: {
    manaCostMult:1.20,
    id: 'less_duration', name: 'Less Duration', short: 'LDR', color: '#fb7185',
    durMult: 0.65, cdMult: 0.80, moreDmg: 1.20,
    desc: '-35% Skill Duration, -20% Cooldown & Delay, +20% More Damage',
    tags: ['Support', 'Duration'],
    supportedTags: ['Duration', 'Movement', 'Travel', 'Blink', 'Trap', 'Mine', 'Guard', 'Warcry', 'Orb']
  },
  more_duration: {
    manaCostMult:1.20,
    id: 'more_duration', name: 'More Duration', short: 'MDR', color: '#a78bfa',
    durMult: 1.45,
    desc: '+45% More Skill Effect & Buff Duration',
    tags: ['Support', 'Duration'],
    supportedTags: ['Duration', 'Movement', 'Travel', 'Minion', 'Golem', 'Curse', 'Hex', 'Mark', 'Guard', 'Warcry', 'Aura', 'Orb']
  },
  momentum: {
    manaCostMult:1.25,
    id: 'momentum', name: 'Momentum', short: 'MOM', color: '#2dd4bf',
    atkCastSpdPct: 15,
    desc: '+15% Attack/Cast Speed; casting builds up to 5 Momentum (+5% Move Speed & +4% More Dmg/stack for 4s)',
    tags: ['Support', 'Movement', 'Duration'],
    supportedTags: ['Movement', 'Travel', 'Blink', 'Attack', 'Spell', 'Channelling']
  },

  // --- 28 New PoEDB Support Gems (with reworked return_proj & cull = 30 total) ---
  // Strength / Red
  ruthless: {
    manaCostMult:1.30,
    id: 'ruthless', name: 'Ruthless', short: 'RTH', color: '#ef4444',
    everyNthHit: { n: 3, moreDamage: 1.85, stun: true },
    desc: 'Every 3rd attack is a Ruthless Blow dealing +85% More Melee Damage with guaranteed heavy stun & knockback',
    tags: ['Support', 'Attack', 'Melee', 'Strike', 'Slam'],
    supportedTags: ['Melee', 'Strike', 'Slam'],
    requiredTags: ['Attack'],
    excludedTags: ['Spell', 'Movement', ...UTILITY_EXCLUDED_TAGS]
  },
  melee_splash: {
    manaCostMult:1.30,
    id: 'melee_splash', name: 'Melee Splash', short: 'SPL', color: '#f87171',
    aoePct: 20, meleeSplash: { radius: 115, damageMult: 0.85 },
    desc: 'Strike hits splash 85% damage in an AoE around the primary target (+20% Area Radius)',
    tags: ['Support', 'Attack', 'Melee', 'Strike', 'AoE'],
    supportedTags: ['Strike'],
    requiredTags: ['Strike'],
    excludedTags: ['Spell']
  },
  ancestral_call: {
    manaCostMult:1.35,
    id: 'ancestral_call', name: 'Ancestral Call', short: 'ANC', color: '#fb923c',
    moreDmg: 0.90, ancestralTargets: 2,
    desc: 'Supported Strike skills also target 2 additional nearby enemies simultaneously; 10% Less Damage',
    tags: ['Support', 'Attack', 'Melee', 'Strike'],
    supportedTags: ['Strike'],
    requiredTags: ['Strike'],
    excludedTags: ['Spell']
  },
  fist_of_war: {
    manaCostMult:1.40,
    id: 'fist_of_war', name: 'Fist of War', short: 'FoW', color: '#f97316',
    cooldownBoost: { cooldown: 2.5, moreDamage: 1.85, moreAoe: 1.50 },
    desc: 'Every 2.5s, your next Slam is Ancestrally Boosted: +85% More Damage & +50% More Area of Effect',
    tags: ['Support', 'Attack', 'Melee', 'Slam', 'AoE'],
    supportedTags: ['Slam'],
    requiredTags: ['Slam'],
    excludedTags: ['Spell', 'Movement']
  },
  pulverise: {
    manaCostMult:1.30,
    id: 'pulverise', name: 'Pulverise', short: 'PLV', color: '#dc2626',
    areaDamageOnly:true, moreDmg: 1.36, moreAoe: 1.28, moreAttackSpeed: 0.85,
    desc: '+36% More Melee Area Damage & +28% More Area of Effect, 15% Less Attack Speed',
    tags: ['Support', 'Attack', 'Melee', 'AoE'],
    supportedTags: ['Melee', 'AoE', 'Slam'],
    requiredTags: ['Melee', 'AoE'],
    excludedTags: ['Spell', 'Bow', ...UTILITY_EXCLUDED_TAGS]
  },
  shockwave: {
    manaCostMult:1.30,
    id: 'shockwave', name: 'Shockwave', short: 'SHK', color: '#f59e0b',
    triggerSkill: 'shockwave',
    desc: 'Melee hits trigger a Shockwave Physical AoE burst around the target (1.0s recharge, up to 3 charges)',
    tags: ['Support', 'Attack', 'Melee', 'AoE', 'Trigger'],
    supportedTags: ['Melee', 'Strike', 'Slam'],
    requiredTags: ['Melee'],
    excludedTags: ['Spell', 'Movement']
  },
  fortify: {
    manaCostMult:1.25,
    id: 'fortify', name: 'Fortify', short: 'FRT', color: '#b91c1c',
    moreDmg: 1.16, buffOnHit: 'fortify',
    desc: '+16% More Melee Damage; melee hits grant Fortification stacks (max 20, 1% Less Hit Damage Taken per stack for 5s)',
    tags: ['Support', 'Attack', 'Melee', 'Duration'],
    supportedTags: ['Melee', 'Strike', 'Slam'],
    requiredTags: ['Melee'],
    excludedTags: ['Spell']
  },
  lifetap: {
    manaCostMult:2.00,
    id: 'lifetap', name: 'Lifetap', short: 'LFT', color: '#e11d48',
    costsLife: true, buffOnHit: 'lifetap',
    desc: 'Supported skill costs Life instead of Mana; spending Life grants Lifetap (+20% More Damage for 4s)',
    tags: ['Support', 'Duration'],
    supportedTags: ['Attack', 'Spell', 'Movement', 'Warcry', 'Guard'],
    excludedTags: ['Aura', 'Herald']
  },
  maim: {
    manaCostMult:1.20,
    id: 'maim', name: 'Maim', short: 'MIM', color: '#991b1b',
    elemMore: { elem: 'phys', mult: 1.25 }, maimChance: 0.50,
    desc: '+25% More Physical Damage; hits have 50% chance to Maim (4s: -30% Move Speed, +15% Phys Damage Taken)',
    tags: ['Support', 'Attack'],
    supportedTags: ['Attack', 'Melee', 'Bow', 'Strike', 'Slam'],
    requiredTags: ['Attack'],
    excludedTags: ['Spell', ...UTILITY_EXCLUDED_TAGS]
  },
  rage: {
    manaCostMult:1.25,
    id: 'rage', name: 'Rage', short: 'RGE', color: '#ea580c',
    buffOnHit: 'rage',
    desc: 'Melee hits generate Rage (max 50, 0.4s ICD); each Rage grants +0.7% More Attack Damage & +0.4% Attack Speed',
    tags: ['Support', 'Attack', 'Melee'],
    supportedTags: ['Melee', 'Strike', 'Slam'],
    requiredTags: ['Melee'],
    excludedTags: ['Spell']
  },

  // Dexterity / Green
  point_blank: {
    manaCostMult:1.25,
    id: 'point_blank', name: 'Point Blank', short: 'PBK', color: '#22c55e',
    distanceScaling: { closeMult: 1.35, farMult: 0.75, closeDist: 160, farDist: 440 },
    desc: 'Projectile Attacks deal up to +35% More Damage at close range, scaling down to 25% Less Damage at far range',
    tags: ['Support', 'Attack', 'Projectile'],
    supportedTags: ['Projectile', 'Bow'],
    requiredTags: ['Attack', 'Projectile'],
    excludedTags: ['Spell', ...UTILITY_EXCLUDED_TAGS]
  },
  barrage: {
    manaCostMult:1.40,
    id: 'barrage', name: 'Barrage', short: 'BRG', color: '#10b981',
    extraProj: 3, moreDmg: 0.62, barrage: true, cdMult: 1.15,
    desc: 'Fires +3 projectiles sequentially in a straight-line burst; 38% Less Damage & +15% Attack Time',
    tags: ['Support', 'Attack', 'Bow', 'Projectile'],
    supportedTags: ['Projectile', 'Bow'],
    requiredTags: ['Attack', 'Projectile'],
    excludedTags: ['Spell', 'Movement', ...UTILITY_EXCLUDED_TAGS]
  },
  volley: {
    manaCostMult:1.30,
    id: 'volley', name: 'Volley', short: 'VLY', color: '#4ade80',
    extraProj: 2, moreDmg: 0.85, volley: true,
    desc: 'Fires +2 additional projectiles in parallel lines beside you; 15% Less Projectile Damage',
    tags: ['Support', 'Projectile'],
    supportedTags: ['Projectile', 'Bow'],
    requiredTags: ['Projectile'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  vicious_proj: {
    manaCostMult:1.30,
    id: 'vicious_proj', name: 'Vicious Projectiles', short: 'VPR', color: '#16a34a',
    elemMoreMap: { phys: 1.38, chaos: 1.38 }, moreDotPct: 38, moreAttackSpeed: 0.90,
    desc: '+38% More Physical & Chaos Projectile Damage and +38% More DoT Damage; 10% Less Attack Speed',
    tags: ['Support', 'Attack', 'Projectile'],
    supportedTags: ['Projectile', 'Bow'],
    requiredTags: ['Attack', 'Projectile'],
    excludedTags: ['Spell', ...UTILITY_EXCLUDED_TAGS]
  },
  close_combat: {
    manaCostMult:1.30,
    id: 'close_combat', name: 'Close Combat', short: 'CLC', color: '#34d399',
    distanceScaling: { closeMult: 1.38, farMult: 1.0, closeDist: 95, farDist: 220 }, buffOnHit: 'combat_rush',
    desc: 'Deals up to +38% More Melee Damage at close range; hits grant Combat Rush (+20% Movement Skill Speed)',
    tags: ['Support', 'Attack', 'Melee', 'Duration'],
    supportedTags: ['Melee', 'Strike', 'Slam'],
    requiredTags: ['Melee'],
    excludedTags: ['Spell']
  },
  nightblade: {
    manaCostMult:1.30,
    id: 'nightblade', name: 'Nightblade', short: 'NBL', color: '#059669',
    buffOnHit: 'elusive', elusiveCritMulti: 60,
    desc: 'Critical strikes grant Elusive (up to 30% Dodge & +20% Move Speed decaying over 5s) & +60% Crit Multiplier while Elusive',
    tags: ['Support', 'Attack'],
    supportedTags: ['Melee', 'Strike', 'Attack'],
    requiredTags: ['Attack'],
    excludedTags: ['Spell', ...UTILITY_EXCLUDED_TAGS]
  },
  hypothermia: {
    manaCostMult:1.25,
    id: 'hypothermia', name: 'Hypothermia', short: 'HYP', color: '#38bdf8',
    moreDmgVsChilled: 1.30, chillEffectPct: 20,
    desc: '+30% More Damage against Chilled enemies & +20% Increased Chill Effect / Duration',
    tags: ['Support', 'Duration'],
    supportedTags: ['Attack', 'Spell', 'Projectile', 'AoE', 'Melee'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  second_wind: {
    manaCostMult:1.25,
    id: 'second_wind', name: 'Second Wind', short: '2ND', color: '#6ee7b7',
    extraCharges: 2, cooldownRecovery: 20,
    desc: 'Supported cooldown skills gain +2 Maximum Charges & +20% Cooldown Recovery Rate',
    tags: ['Support'],
    supportedTags: ['Movement', 'Travel', 'Blink', 'Guard', 'Warcry', 'Spell', 'Attack'],
    excludedTags: ['Channelling', 'Aura', 'Herald']
  },

  // Intelligence / Blue
  spell_cascade: {
    manaCostMult:1.45,
    id: 'spell_cascade', name: 'Spell Cascade', short: 'CAS', color: '#60a5fa',
    moreDmg: 0.75, moreAoe: 0.80, spellCascade: true,
    desc: 'Supported AoE Spells also cast in front of and behind the target area (3 overlapping casts); 25% Less Damage & 20% Less AoE',
    tags: ['Support', 'Spell', 'AoE'],
    supportedTags: ['Spell', 'AoE', 'Curse', 'Hex'],
    requiredTags: ['Spell', 'AoE'],
    excludedTags: ['Attack', 'Channelling', 'Trigger', 'Movement', 'Aura', 'Herald', 'Guard']
  },
  arcane_surge: {
    manaCostMult:1.30,
    id: 'arcane_surge', name: 'Arcane Surge', short: 'ARS', color: '#38bdf8',
    buffOnHit: 'arcane_surge',
    desc: 'Spending Mana grants Arcane Surge (4s: +20% More Spell Damage, +15% Cast Speed & +40% Mana Regen)',
    tags: ['Support', 'Arcane', 'Spell', 'Duration'],
    supportedTags: ['Spell', 'Arcane', 'Movement', 'Blink', 'Curse'],
    excludedTags: ['Attack', 'Aura', 'Herald']
  },
  efficacy: {
    manaCostMult:1.30,
    id: 'efficacy', name: 'Efficacy', short: 'EFF', color: '#818cf8',
    moreSpellDmg: 1.20, moreDotPct: 25, durMult: 1.20,
    desc: '+20% More Spell Damage, +25% More Damage over Time & +20% Increased Skill Effect Duration',
    tags: ['Support', 'Duration'],
    supportedTags: ['Spell', 'Duration', 'Orb', 'Curse', 'Hex', 'Trap', 'Mine'],
    excludedTags: ['Herald', 'Guard']
  },
  elemental_focus: {
    manaCostMult:1.30,
    id: 'elemental_focus', name: 'Elemental Focus', short: 'ELF', color: '#2563eb',
    elemMoreMap: { fire: 1.36, cold: 1.36, light: 1.36 }, cannotInflictElemAilments: true,
    desc: '+36% More Elemental Damage; supported skills cannot inflict Elemental Ailments',
    tags: ['Support'],
    supportedTags: ['Attack', 'Spell', 'Projectile', 'AoE', 'Melee', 'Nova', 'Orb'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  deadly_ailments: {
    manaCostMult:1.30,
    id:'deadly_ailments', name:'Deadly Ailments', short:'DLY', color:'#84cc16',
    moreAilmentPct:45, hitMultiplier:0.2, desc:'45% more ailment damage, 80% less hit damage',
    tags:['Support'], supportedTags:['Attack','Spell'], excludedTags:UTILITY_EXCLUDED_TAGS
  },
  overcharge: {
    manaCostMult:1.25,
    id:'overcharge', name:'Overcharge', short:'OVR', color:'#fde047',
    shockDamageMultiplier:5, hitMultiplier:0.75, desc:'Shock and Sap as though dealing 400% more damage. 25% less hit damage',
    tags:['Support'], supportedTags:['Attack','Spell'], excludedTags:UTILITY_EXCLUDED_TAGS
  },
  swift_affliction: {
    manaCostMult:1.25,
    id:'swift_affliction', name:'Swift Affliction', short:'SWF', color:'#84cc16',
    moreDotPct:34, ailmentDurPct:-20, desc:'34% more damage over time, 20% reduced ailment duration',
    tags:['Support','Duration'], supportedTags:['Attack','Spell'], excludedTags:UTILITY_EXCLUDED_TAGS
  },
  chance_to_bleed: {
    manaCostMult:1.20,
    id:'chance_to_bleed', name:'Chance to Bleed', short:'BLD', color:'#ef4444',
    flatElem:'phys', flatBase:18, flatPerLvl:6, ailmentStats:{bleedChance:40},
    desc:'40% chance to Bleed and added Physical damage scaling with skill level',
    tags:['Support'], supportedTags:['Attack'], requiredTags:['Attack'], excludedTags:UTILITY_EXCLUDED_TAGS
  },
  combustion: {
    manaCostMult:1.25,
    id: 'combustion', name: 'Combustion', short: 'COM', color: '#f97316',
    elemMore: { elem: 'fire', mult: 1.20 }, igniteChancePct: 40, combustionFireResPen: 10,
    desc: '+20% More Fire Damage & +40% Chance to Ignite. Ignited enemies have -10% Fire Resistance',
    tags: ['Support'],
    supportedTags: ['Attack', 'Spell', 'Projectile', 'AoE', 'Melee'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  unbound_ailments: {
    manaCostMult:1.25,
    id: 'unbound_ailments', name: 'Unbound Ailments', short: 'UBA', color: '#6366f1',
    moreAilmentPct:25, ailmentDurPct:45, nonDmgAilmentEffPct:40,
    desc:'25% more ailment damage, 45% increased ailment duration and 40% increased non-damaging ailment effect',
    tags: ['Support', 'Duration'],
    supportedTags: ['Attack', 'Spell', 'Projectile', 'AoE', 'Melee', 'Duration'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  infused_channelling: {
    manaCostMult:1.30,
    id: 'infused_channelling', name: 'Infused Channelling', short: 'INF', color: '#7c3aed',
    moreDmg: 1.26, buffOnHit: 'infusion',
    desc: '+26% More Channelling Damage; channelling for 0.8s grants Infusion (6s: +8% More Damage & 8% Less Phys/Elem Damage Taken)',
    tags: ['Support', 'Channelling'],
    supportedTags: ['Channelling'],
    requiredTags: ['Channelling'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  elem_prolif: {
    manaCostMult:1.30,
    id: 'elem_prolif', name: 'Elemental Proliferation', short: 'PRL', color: '#a855f7',
    prolifRadius:180, ailmentStats:{igniteChance:20,shockChance:20,freezeChance:20},
    desc: 'Elemental ailments spread within 180px. +20% chance to Freeze, Shock and Ignite',
    tags: ['Support', 'AoE'],
    supportedTags: ['Attack', 'Spell', 'Projectile', 'AoE', 'Melee'],
    excludedTags: UTILITY_EXCLUDED_TAGS
  },
  prismatic_burst: {
    manaCostMult:1.30,
    id: 'prismatic_burst', name: 'Prismatic Burst', short: 'PRB', color: '#ec4899',
    triggerSkill: 'prismatic_burst',
    desc: 'Supported Attacks trigger a Prismatic Burst AoE spell (0.5s CD) dealing random Fire, Cold, or Lightning damage',
    tags: ['Support', 'Spell', 'AoE', 'Trigger'],
    supportedTags: ['Attack', 'Melee', 'Bow', 'Projectile'],
    requiredTags: ['Attack'],
    excludedTags: ['Spell', ...UTILITY_EXCLUDED_TAGS]
  },
  sacred_wisps: {
    manaCostMult:1.20,
    id: 'sacred_wisps', name: 'Sacred Wisps Support', short: 'Wisps', color: '#b3e5fc',
    requiredWeaponType: 'wand_1h',
    sacredWisps: {
      baseSummonCount: 2, baseMaxWisps: 2, procChanceNormal: 0.25, procChanceRareOrUnique: 0.50,
      wispDurationSec: 8, lessDmgBase: 60, lessDmgPerLvl: -0.47
    },
    desc: 'Supports Wand Attacks. Hits summon 2 Sacred Wisps for 8s. When you fire projectiles, each Wisp has a 25% chance (50% near a Rare or Unique enemy) to use the supported skill with 60-51% less Damage, improving with skill level. Wisps deal no damage while you have Ancestral Bond',
    tags: ['Support', 'Attack', 'Projectile', 'Spell', 'Trigger'],
    supportedTags: ['Attack', 'Projectile'],
    requiredTags: ['Attack'],
    excludedTags: ['Melee', 'Minion', 'Totem', 'Trap', 'Mine']
  },
  summon_phantasm: {
    manaCostMult:1.25,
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
  ['lmp', 'gmp'],
  ['volley', 'greater_volley'],
  ['chain', 'greater_chain'],
  ['fork', 'greater_fork'],
  ['multistrike', 'greater_multistrike'],
  ['shockwave', 'void_shockwave'],
  ['faster_projectiles', 'slower_projectiles'],
  ['cull', 'cull_the_weak'],
  ['coc', 'cwc'],
  ['archmage', 'lifetap'],
  [...curseAuras,...touches,'impending_doom'],
  [...curseAuras,...grounds,'hex_bloom']
];

export function isSupportCompatible(skill: SkillDef | null | undefined, suppId: string, linkedSupps: string[] = []): boolean {
  if (!skill || !Array.isArray(skill.tags) || !skill.tags.length) return false;
  const gem = SUPPORT_GEMS[suppId];
  if (!gem) return false;
  if (gem.extraCharges && skill.tags.includes('Movement') && !skill.cd) return false;
  if (exclusive.some(group=>group.includes(suppId) && linkedSupps.some(id=>id!==suppId && group.includes(id)))) return false;
  if (skill.id==='bone_shatter' && suppId==='trauma') return false;
  if (gem.requiredWeaponType && !skill.requiredWeaponTypes?.includes(gem.requiredWeaponType)) return false;
  if (skill.type==='rf' && suppId==='burning_damage') return true;
  if (skill.type==='mark') return suppId==='mark_on_hit' || suppId==='empower';
  if (gem.supportedTags.length===1 && gem.supportedTags[0]==='Hex' && skill.type!=='hex') return false;
  if (skill.type==='hex') {
    if (suppId==='void_manipulation') return linkedSupps.some(k=>k==='impending_doom' || k==='hextoad');
    return gem.supportedTags.length===1 && gem.supportedTags[0]==='Hex' ||
      ['empower','aoe','more_duration','less_duration','spell_cascade','faster_casting'].includes(suppId);
  }
  if (skill.type==='bane' && (gem.totemKind || gem.spellCascade)) return false;
  if (skill.bv && (gem.totemKind || gem.spellCascade)) return false;
  if (skill.type === 'winter_orb' && (suppId === 'pierce' || suppId === 'chain' || gem.fork || gem.extraChains || suppId === 'return_proj')) return false;
  if ((skill.type === 'ball_lightning' || skill.type === 'echo_twister') && ['chain','fork','greater_chain','greater_fork'].includes(suppId)) return false;
  if (gem.totemKind && (skill.type === 'rf' || skill.id === 'brand_recall' || linkedSupps.some(id => isActivationMediumId(id)))) return false;
  const tags = gem.totemKind ? skill.tags : getEffectiveSkillTags(skill, linkedSupps);
  if (tags.includes('Totem') && ['spell_echo','multistrike','unleash','coc','greater_multistrike'].includes(suppId)) return false;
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

export function isActivationMediumId(id: string | null | undefined): id is ActivationMediumId {
  return !!id && Object.hasOwn(ACTIVATION_MEDIUMS, id);
}

export function acceptsMedium(sk: SkillDef, id: ActivationMediumId, linkedSupps: (string | null | undefined)[] = []) {
  if (!sk || !(sk.dmg > 0) || sk.tags?.some(t => t === 'Aura' || t === 'Channelling' || t === 'Movement') || sk.type.startsWith('dash_')) return false;
  if (getEffectiveSkillTags(sk, linkedSupps.filter((x): x is string => Boolean(x))).includes('Totem')) return false;
  if (id === 'rhythm') return true;
  return id === 'still_attack' ? sk.kind === 'attack' : id === 'wind_rhythm' && sk.kind === 'spell';
}
