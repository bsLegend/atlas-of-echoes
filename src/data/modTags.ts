export type ModTag =
  // Damage & Offence
  | 'attack'
  | 'caster'
  | 'critical'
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
  totemDmgPct: ['damage'],
  physDmgPct: ['physical', 'damage'],
  fireDmgPct: ['elemental', 'fire', 'damage'],
  coldDmgPct: ['elemental', 'cold', 'damage'],
  lightDmgPct: ['elemental', 'lightning', 'damage'],
  chaosDmgPct: ['chaos', 'damage'],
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
  explodePct: ['physical', 'damage'],
  crit: ['critical'],
  critMulti: ['damage', 'critical'],
  attackCrit: ['attack', 'critical'],
  bowCrit: ['attack', 'critical'],
  bowMulti: ['attack', 'damage', 'critical'],
  spellCrit: ['caster', 'critical'],
  poisonChance: ['chaos', 'ailment'],
  bleedChance: ['physical', 'ailment'],
  attackSpeed: ['attack', 'speed'],
  castSpeed: ['caster', 'speed'],
  atkSpd: ['attack', 'caster', 'speed'],
  moveSpeed: ['speed'],
  speed: ['speed'],
  projectileSpeed: ['speed'],
  spellLevel: ['caster', 'gem'],
  fireSpellLevel: ['elemental', 'fire', 'caster', 'gem'],
  coldSpellLevel: ['elemental', 'cold', 'caster', 'gem'],
  lightSpellLevel: ['elemental', 'lightning', 'caster', 'gem'],
  chaosSpellLevel: ['chaos', 'caster', 'gem'],
  physSpellLevel: ['physical', 'caster', 'gem'],
  elementalLevel: ['elemental', 'gem'],
  chaosLevel: ['chaos', 'gem'],
  meleeLevel: ['attack', 'gem'],
  projectileLevel: ['gem'],
  minionLevel: ['gem'],
  skillLvl: ['gem'],
  resEff: ['aura'],
  str: [],
  dex: [],
  int: [],
  allAttributes: [],
  strPct: [],
  dexPct: [],
  intPct: [],
  accuracy: ['attack'],
  iir: [],
  cdr: [],
  avoidSlow: [],
  flaskDuration: [],
  flaskGain: [],
  flaskRecovery: [],
  flaskSaving: [],
  extraProj: [],
  pierce: [],
  projChain: [],
  maxPower: [],
  maxFrenzy: [],
  maxEnd: [],
  chargeDurPct: [],
  endOnHit: [],
  endOnKill: [],
  frenzyOnKill: [],
  powerOnKill: [],
  aoe: [],
  effect: [],
  lockPrefixes: [],
  lockSuffixes: [],
  multimod: [],
  fireDotMulti: ['elemental', 'fire', 'damage'],
  coldDotMulti: ['elemental', 'cold', 'damage'],
  physDotMulti: ['physical', 'damage'],
  chaosDotMulti: ['chaos', 'damage'],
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
