export type ModTag =
  // Damage & Offence
  | 'attribute'
  | 'attack'
  | 'caster'
  | 'crit'
  | 'physical'
  | 'damage'
  | 'elemental'
  | 'fire'
  | 'cold'
  | 'lightning'
  | 'chaos'
  | 'ailment'
  // Defences & Resources
  | 'life'
  | 'mana'
  | 'defense'
  | 'resistance'
  // Speed & Utility
  | 'flask'
  | 'charge'
  | 'projectile'
  | 'rarity'
  | 'quantity'
  | 'cooldown'
  | 'area'
  | 'crafting'
  | 'passive'
  | 'stun'
  | 'brand'
  | 'totem'
  | 'speed'
  | 'gem'
  | 'aura'
  | 'curse';

export const MOD_TAGS: Record<string, ModTag[]> = {
  hp: ['life'],
  hpPct: ['life'],
  hybridLife: ['life', 'defense'],
  hpRegen: ['life'],
  lifeOnKill: ['life'],
  lifeOnHit: ['life', 'attack'],
  leech: ['attack', 'life'],
  physLeech: ['attack', 'physical', 'life'],
  mp: ['mana'],
  mpPct: ['mana'],
  mpRegen: ['mana'],
  manaRegenRate: ['mana'],
  manaOnKill: ['mana'],
  manaLeech: ['attack', 'mana'],
  physManaLeech: ['attack', 'physical', 'mana'],
  armor: ['defense'],
  armorPct: ['defense'],
  eva: ['defense'],
  evaPct: ['defense'],
  es: ['defense'],
  esPct: ['defense'],
  esRecharge: ['defense'],
  esOnKill: ['defense'],
  block: ['defense'],
  physDr: ['physical', 'defense'],
  ailmentReduction: ['ailment', 'defense'],
  fireRes: ['elemental', 'fire', 'resistance'],
  coldRes: ['elemental', 'cold', 'resistance'],
  lightRes: ['elemental', 'lightning', 'resistance'],
  chaosRes: ['chaos', 'resistance'],
  elemRes: ['elemental', 'resistance'],
  res: ['elemental', 'resistance'],
  maxFireRes: ['elemental', 'fire', 'resistance'],
  maxColdRes: ['elemental', 'cold', 'resistance'],
  maxLightRes: ['elemental', 'lightning', 'resistance'],
  maxRes: ['elemental', 'resistance'],
  localPhys: ['physical', 'damage', 'attack'],
  hybridPhys: ['physical', 'damage', 'attack'],
  physAttack: ['physical', 'damage', 'attack'],
  fireAttack: ['elemental', 'fire', 'damage', 'attack'],
  coldAttack: ['elemental', 'cold', 'damage', 'attack'],
  lightAttack: ['elemental', 'lightning', 'damage', 'attack'],
  chaosAttack: ['chaos', 'damage', 'attack'],
  elementalAttack: ['elemental', 'damage', 'attack'],
  attackDamage: ['attack', 'damage'],
  bowDamage: ['attack', 'damage'],
  spellDamage: ['caster', 'damage'],
  hybridSpell: ['caster', 'damage', 'mana'],
  physSpell: ['physical', 'damage', 'caster'],
  chaosSpell: ['chaos', 'damage', 'caster'],
  fireSpell: ['elemental', 'fire', 'damage', 'caster'],
  coldSpell: ['elemental', 'cold', 'damage', 'caster'],
  lightSpell: ['elemental', 'lightning', 'damage', 'caster'],
  fireSpellPct: ['elemental', 'fire', 'damage'],
  coldSpellPct: ['elemental', 'cold', 'damage'],
  lightSpellPct: ['elemental', 'lightning', 'damage'],
  chaosSpellPct: ['chaos', 'damage'],
  physSpellPct: ['physical', 'damage'],
  elemDmgPct: ['elemental', 'damage'],
  dmgPct: ['damage'],
  maxBrands: ['brand'],
  maxBrandsPerEnemy: ['brand'],
  brandDmgPct: ['brand', 'damage'],
  brandCritPct: ['brand', 'crit'],
  brandCritMulti: ['brand', 'crit', 'damage'],
  brandDurationPct: ['brand'],
  brandActivationFreqPct: ['brand', 'speed'],
  brandAttachmentRangePct: ['brand'],
  brandRecallCdrPct: ['brand', 'cooldown'],
  maxTotems: ['totem'],
  maxBallistaTotems: ['totem', 'attack'],
  totemDmgPct: ['totem', 'damage'],
  totemLifePct: ['totem', 'life'],
  totemElemRes: ['totem', 'elemental', 'resistance'],
  totemPlacementSpeedPct: ['totem', 'speed'],
  totemDurationPct: ['totem'],
  totemCastSpeedPct: ['totem', 'caster', 'speed'],
  totemAttackSpeedPct: ['totem', 'attack', 'speed'],
  dmg: ['damage'],
  physDmgPct: ['physical', 'damage'],
  fireDmgPct: ['elemental', 'fire', 'damage'],
  coldDmgPct: ['elemental', 'cold', 'damage'],
  lightDmgPct: ['elemental', 'lightning', 'damage'],
  chaosDmgPct: ['chaos', 'damage'],
  chaosFlat: ['chaos', 'damage'],
  physFlat: ['physical', 'damage'],
  fireFlat: ['elemental', 'fire', 'damage'],
  coldFlat: ['elemental', 'cold', 'damage'],
  lightFlat: ['elemental', 'lightning', 'damage'],
  dotMulti: ['damage'],
  extraElemental: ['elemental', 'damage'],
  extraChaos: ['chaos', 'damage'],
  fireAsChaos: ['elemental', 'fire', 'chaos', 'damage'],
  coldAsChaos: ['elemental', 'cold', 'chaos', 'damage'],
  lightAsChaos: ['elemental', 'lightning', 'chaos', 'damage'],
  convPhysToFire: ['physical', 'elemental', 'fire', 'damage'],
  convPhysToCold: ['physical', 'elemental', 'cold', 'damage'],
  convPhysToLight: ['physical', 'elemental', 'lightning', 'damage'],
  convLightToFire: ['elemental', 'lightning', 'fire', 'damage'],
  convColdToFire: ['elemental', 'cold', 'fire', 'damage'],
  firePen: ['elemental', 'fire', 'damage'],
  coldPen: ['elemental', 'cold', 'damage'],
  lightPen: ['elemental', 'lightning', 'damage'],
  explodePct: ['physical', 'damage', 'life'],
  crit: ['crit'],
  critMulti: ['damage', 'crit'],
  attackCrit: ['attack', 'crit'],
  bowCrit: ['attack', 'crit'],
  bowMulti: ['attack', 'damage', 'crit'],
  spellCrit: ['caster', 'crit'],
  poisonChance: ['chaos', 'ailment'],
  bleedChance: ['physical', 'ailment'],
  attackSpeed: ['attack', 'speed'],
  castSpeed: ['caster', 'speed'],
  atkSpd: ['attack', 'caster', 'speed'],
  moveSpeed: ['speed'],
  speed: ['speed'],
  projectileSpeed: ['projectile', 'speed'],
  spellLevel: ['caster', 'gem'],
  fireSpellLevel: ['elemental', 'fire', 'caster', 'gem'],
  coldSpellLevel: ['elemental', 'cold', 'caster', 'gem'],
  lightSpellLevel: ['elemental', 'lightning', 'caster', 'gem'],
  chaosSpellLevel: ['chaos', 'caster', 'gem'],
  physSpellLevel: ['physical', 'caster', 'gem'],
  elementalLevel: ['elemental', 'gem'],
  chaosLevel: ['chaos', 'gem'],
  meleeLevel: ['attack', 'gem'],
  projectileLevel: ['projectile', 'gem'],
  minionLevel: ['gem'],
  skillLvl: ['gem'],
  resEff: ['aura', 'mana'],
  str: ['attribute'],
  dex: ['attribute'],
  int: ['attribute'],
  allAttributes: ['attribute'],
  strPct: ['attribute'],
  dexPct: ['attribute'],
  intPct: ['attribute'],
  accuracy: ['attack'],
  iir: ['rarity'],
  cdr: ['cooldown'],
  avoidSlow: ['cold', 'elemental', 'ailment', 'defense'],
  flaskDuration: ['flask'],
  flaskGain: ['flask'],
  flaskRecovery: ['flask', 'life', 'mana'],
  flaskSaving: ['flask'],
  extraProj: ['projectile'],
  pierce: ['projectile'],
  projChain: ['projectile'],
  maxPower: ['charge'],
  maxFrenzy: ['charge'],
  maxEnd: ['charge'],
  chargeDurPct: ['charge'],
  endOnHit: ['charge'],
  endOnKill: ['charge'],
  frenzyOnKill: ['charge'],
  powerOnKill: ['charge'],
  aoe: ['area'],
  effect: ['passive'],
  lockPrefixes: ['crafting'],
  lockSuffixes: ['crafting'],
  multimod: ['crafting'],
  lightDotMulti: ['elemental', 'lightning', 'damage'],
  fireDotMulti: ['elemental', 'fire', 'damage'],
  coldDotMulti: ['elemental', 'cold', 'damage'],
  physDotMulti: ['physical', 'damage'],
  chaosDotMulti: ['chaos', 'damage'],
  localCrit: ['attack', 'crit'],
  slamDamage: ['attack', 'damage'],
  spellBlock: ['defense'],
  dodge: ['defense'],
  manaCost: ['mana'],
  convElemToChaos: ['elemental', 'chaos', 'damage'],
  convLightToCold: ['elemental', 'lightning', 'cold', 'damage'],
  igniteChance: ['elemental', 'fire', 'ailment'],
  shockChance: ['elemental', 'lightning', 'ailment'],
  sapEffectMod: ['elemental', 'lightning', 'ailment'],
  chillEffectMod: ['elemental', 'cold', 'ailment'],
  brittleEffectMod: ['elemental', 'cold', 'ailment', 'crit'],
  freezeDuration: ['elemental', 'cold', 'ailment'],
  fasterAilments: ['ailment'],
  nonDamagingAilmentEffect: ['ailment'],
  shockEffectMod: ['elemental', 'lightning', 'ailment'],
  fasterIgnite: ['elemental', 'fire', 'ailment'],
  ailmentDuration: ['ailment'],
  auraEffAt4Auras: ['aura'],
  auraEffPer3PctRes: ['aura'],
  rollRandomAura: ['aura'],
  burstStep: ['caster', 'speed'],
  burstHit: ['caster', 'damage'],
  burstAuto: ['caster', 'speed'],

  iiq: ['quantity'],
  projFork: ['projectile'],
  frenzyOnHit: ['charge'],
  powerOnCrit: ['charge', 'crit'],
  frenzyOnShatter: ['charge', 'cold', 'elemental', 'ailment'],
  stunChance: ['stun'],
  projectileDamage: ['projectile', 'damage'],

  // Syndicate sequences
  seqPhysExtra: ['physical', 'elemental', 'damage'],
  seqMoreElem: ['elemental', 'damage'],
  seqElemPen: ['elemental', 'damage'],
  seqMoreDot: ['damage'],
  seqSpellLvl: ['caster', 'gem'],
  seqArcaneSurge: ['caster', 'damage', 'speed'],
  seqNonChaosAsChaos: ['chaos', 'damage'],
  seqMorePhys: ['physical', 'damage'],
  seqDoubleDmg: ['damage'],
  seqExplodePct: ['physical', 'damage', 'life'],
  seqCull12: ['attack', 'speed', 'life'],
  seqAttackLvl: ['attack', 'gem'],
  seqAuraEffPct: ['aura'],
  seqMaxRes: ['elemental', 'resistance'],
  seqLifeEsRegen: ['life', 'defense'],
  seqRecoupPct: ['life'],
  seqFortress: ['physical', 'elemental', 'defense', 'ailment'],
  seqProjLongRange: ['projectile', 'damage'],
  seqProjSpd: ['projectile', 'speed'],
  seqSniperFocus: ['projectile', 'crit'],
  seqAoeSpeed: ['area', 'speed'],
  seqMeleeAoeDmg: ['area', 'attack', 'damage'],
};

export function modTagsFor(stat:string): ModTag[] {
  return Object.hasOwn(MOD_TAGS,stat) ? [...MOD_TAGS[stat]] : [];
}

export function tagsForStats(...stats:string[]): readonly ModTag[] {
  return [...new Set(stats.flatMap(modTagsFor))];
}

export function tagged<T extends {stat:string; bonus?:{stat:string}}>(mod:T) {
  return {...mod,tags:tagsForStats(mod.stat,mod.bonus?.stat)};
}
