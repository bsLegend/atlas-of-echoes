import type { SkillDef } from '../types';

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
  kintsugiDamageTaken: 0.65,
  deathAuraInterval: 0.25,
  corpseInterval: 1
} as const;

// Level 20 skills that exist only on uniques. They have no gem and cannot be linked.
const base = { cls:'witch', kind:'spell', isSpell:true, cd:0, mana:0, baseCrit:0 } as const;
export const UNIQUE_SKILLS = {
  death_aura: { ...base, id:'death_aura', name:'Death Aura', icon:'\uE116', color:'#a855f7', type:'aoe', elem:'chaos',
    range:200, dot:900, dmg:1, doesNotHit:true, tags:['Spell','AoE','Chaos'], desc:'Deals chaos damage over time to nearby enemies.' }
} satisfies Record<string, SkillDef>;
export const UNIQUE_SKILL_LEVEL = 20;
