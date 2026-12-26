import type { SkillDef } from '../types';

// Rolled stats in the same order as the corresponding affix lines.
export const UNIQUE_AFFIX_ROLLS: Record<string,string[]> = {
  thiefs_torment:['lifeOnHit'], bated_breath:['esRecharge'],
  rainbowstride:['spellBlock'], victario_charity:['frenzyOnHit','powerOnKill']
};

// Tunable numbers behind unique `fx` flags. The matching text is in uniques.ts.
export const UNIQUE_EFFECTS = {
  surrenderBlockLife: 250,
  geofriSkillLevel: 1,
  windscreamCurses: 1,
  uniqueTotems: 1,
  hyperboreusChilledDamage: 60,
  fractalElementalPer10Str: 1,
  fractalCritMultiPer10Dex: 2,
  eternalChaosResShare: 0.5,
  gluttonyLifeOnHit: 15,
  gluttonyManaOnHit: 6,
  ivoryEsPer100ReservedLife: 30,
  ungilCritChance: 300,
  deathAuraInterval: 0.25,
  // Damage, crit and speed
  maryleneCritMult: 0.6,
  shatterCurseRadius: 130,
  intimidateRadius: 260,
  intimidateSeconds: 4,
  coverSeconds: 4,
  carnageDamage: 40,
  doedreDamagePerCurse: 20,
  maliceResistance: 1.5,
  maliceRadius: 260,
  gangDamage: 30,
  divinariusSpellDamage: 25,
  chinSolMore: 1.5,
  chinSolRange: 200,
  reachChance: 0.2,
  reachProjectiles: 4,
  howaPer10Int: [1, 10],
  magnateStrength: 200,
  magnateDoubleDamage: 15,
  onslaught: 20,
  utulaLife: 900,
  oroDamageTaken: 1.1,
  arborixProjectiles: 2,
  closeMore: 1.3,
  closeRange: 240,
  dreamfeatherRating: 450,
  madnessMax: 10,
  madnessSeconds: 10,
  madnessDamage: 8,
  madnessSpeed: 2,
  madnessTaken: 0.03,
  madnessLifeTaken: 0.4,
  feastInterval: 5,
  feastRecovery: 8,
  vigilExpiry: 0.8,
  kitavaLife: 5,
  binoLife: 3,
  beltimberProjectiles: 2,
  phoenixRegen: 150,
  eshMax: 10,
  qotfMaxSpeed: 75,
  wardRegen: 20,
  wardSpeed: 6,
  heatshiverCold: 0.15,
  tanuChance: 0.1,
  tanuSeconds: 4,
  painseekerDamage: 2.5,
  verusoMelee: 4,
  doryaniLeech: 0.5,
  bronnLevels: 5,
  shavRegen: 40,
  titucusArmor: 2500,
  claspAttackSpeed: 20,
  asceticRarity: 65,
  asceticQuantity: 25,
  mindspiralRecoup: 0.1,
  nebulisPerRes: 15,
  nebulisRes: 75,
  covenantLevel: 29,
  aulReservation: 50,
  // Mahuxotl's Machination
  divineFleshChaosRes: 5,
  ambitionEsLoss: 5,
  sacrificeMaxRes: 5,
  sacrificeSeconds: 4
} as const;

/** Share of each damage type from hits that these uniques turn into another type, in percent. `dot` includes damage over time. */
export const HIT_TAKEN_AS: Record<string, { from: string[]; to: string; pct: number; dot?: boolean }> = {
  lightning_coil: { from:['phys'], to:'light', pct:50 },
  cloak_flame: { from:['phys'], to:'fire', pct:40 },
  dawnbreaker: { from:['cold','light'], to:'fire', pct:20 },
  incandescent_heart: { from:['fire','cold','light'], to:'chaos', pct:25 },
  mahuxotl: { from:['fire','cold','light'], to:'chaos', pct:50, dot:true }
};

/**
 * Stats that changed when these uniques got their real effect. Saved items keep their rolled stats,
 * so `removed` drops old stand-ins, `added` fills in new stats and `raised` rescales old rolls.
 */
export const UNIQUE_STAT_CHANGES: Record<string, { removed?: string[]; added?: string[]; raised?: Record<string, number> }> = {
  skin_loyal:{ removed:['armorPct','evaPct','esPct'], added:['globalDefenses'] },
  skin_lords:{ removed:['armorPct','evaPct','esPct'], added:['globalDefenses'] },
  marylene:{ removed:['crit'] },
  xoph_blood:{ removed:['convPhysToFire','convColdToFire','convLightToFire'] },
  reach_council:{ removed:['extraProj'] },
  voidbringer:{ added:['elementalLevel'] },
  utula_hunger:{ removed:['hp'] },
  oro_sacrifice:{ removed:['frenzyOnHit'] },
  arborix:{ removed:['extraProj'] },
  lightning_coil:{ removed:['physDr'] },
  kitava_feast:{ removed:['lifeOnKill'] },
  bino_knife:{ removed:['hpRegen'] },
  beltimber:{ removed:['extraProj'] },
  rise_phoenix:{ removed:['maxRes','hpRegen'], added:['maxFireRes'] },
  qotf:{ removed:['moveSpeed'] },
  restless_ward:{ removed:['hpRegen','moveSpeed'] },
  dawnbreaker:{ removed:['physDr'] },
  cloak_flame:{ removed:['physDr'] },
  incandescent_heart:{ removed:['physDr'] },
  black_sun_crest:{ added:['strPct','dexPct','intPct'] },
  victario_charity:{ added:['frenzyOnHit','powerOnKill'] },
  titucius:{ removed:['physDr'] },
  ondar_clasp:{ removed:['attackSpeed'] },
  rainbowstride:{ added:['spellBlock'] },
  svallin:{ added:['spellBlock'] },
  the_ascetic:{ removed:['iiq'] },
  bated_breath:{ added:['esRecharge'] },
};

// Level 20 skills that exist only on uniques. They have no gem and cannot be linked.
const base = { cls:'witch', kind:'spell', isSpell:true, cd:0, mana:0, baseCrit:0 } as const;
export const UNIQUE_SKILLS = {
  death_aura: { ...base, id:'death_aura', name:'Death Aura', icon:'\uE116', color:'#a855f7', type:'aoe', elem:'chaos',
    range:200, dot:900, dmg:1, doesNotHit:true, tags:['Spell','AoE','Chaos'], desc:'Deals chaos damage over time to nearby enemies.' }
} satisfies Record<string, SkillDef>;
export const UNIQUE_SKILL_LEVEL = 20;
