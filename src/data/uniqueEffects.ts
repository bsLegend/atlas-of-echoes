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
  choirCooldown: 0.5,
  hoovesInterval: 0.5,
  deathAuraInterval: 0.25,
  corpseInterval: 1
} as const;

// Level 20 skills that exist only on uniques. They have no gem and cannot be linked.
const base = { cls:'witch', kind:'spell', isSpell:true, cd:0, mana:0, baseCrit:0 } as const;
export const UNIQUE_SKILLS = {
  lightning_bolt: { ...base, id:'lightning_bolt', name:'Lightning Bolt', icon:'\uE102', color:'#fde047', type:'aoe', elem:'light',
    range:60, baseMin:400, baseMax:2000, addedDmgEff:1, dmg:1, tags:['Spell','AoE','Lightning','Trigger'], desc:'Strikes the target with lightning.' },
  abberaths_fury: { ...base, id:'abberaths_fury', name:"Abberath's Fury", icon:'\uE107', color:'#f97316', type:'aoe', elem:'fire',
    range:130, baseMin:250, baseMax:450, addedDmgEff:0.5, dmg:1, tags:['Spell','AoE','Fire','Trigger'], desc:'Burns the ground under each step.' },
  death_aura: { ...base, id:'death_aura', name:'Death Aura', icon:'\uE116', color:'#a855f7', type:'aoe', elem:'chaos',
    range:200, dot:900, dmg:1, doesNotHit:true, tags:['Spell','AoE','Chaos'], desc:'Deals chaos damage over time to nearby enemies.' }
} satisfies Record<string, SkillDef>;
export const UNIQUE_SKILL_LEVEL = 20;
