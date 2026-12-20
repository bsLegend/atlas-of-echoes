import type { CurseKind, SkillDef, SkillTag } from '../types';

interface Definition {
  name:string;
  icon:string;
  color:string;
  kind:CurseKind;
  desc:string;
  elem?:string;
  tags?:SkillTag[];
  values:Record<string,[number,number]>;
}

export const CURSE_DEFS:Record<string,Definition> = {
  elem_weakness:{name:'Elemental Weakness',icon:'◇',color:'#fef08a',kind:'hex',
    desc:'Reduces Fire, Cold and Lightning Resistance by 15–30%.',values:{fireResDelta:[15,30],coldResDelta:[15,30],lightResDelta:[15,30]}},
  flammability:{name:'Flammability',icon:'\uE107',color:'#fb713c',kind:'hex',elem:'fire',tags:['Fire'],
    desc:'Reduces Fire Resistance by 18–36% and adds 15–25% chance to Ignite.',values:{fireResDelta:[18,36],igniteChanceAdd:[15,25]}},
  frostbite:{name:'Frostbite',icon:'\uE10C',color:'#7dd3fc',kind:'hex',elem:'cold',tags:['Cold'],
    desc:'Reduces Cold Resistance by 18–36% and adds 15–25% chance to Freeze and Chill.',values:{coldResDelta:[18,36],freezeChanceAdd:[15,25]}},
  conductivity:{name:'Conductivity',icon:'ϟ',color:'#fde047',kind:'hex',elem:'light',tags:['Lightning'],
    desc:'Reduces Lightning Resistance by 18–36% and adds 15–25% chance to Shock.',values:{lightResDelta:[18,36],shockChanceAdd:[15,25]}},
  despair:{name:'Despair',icon:'\uE109',color:'#c084fc',kind:'hex',elem:'chaos',tags:['Chaos'],
    desc:'Reduces Chaos Resistance by 15–30% and increases damage taken over time by 10–20%.',values:{chaosResDelta:[15,30],dotTakenPct:[10,20]}},
  vulnerability:{name:'Vulnerability',icon:'✧',color:'#fda4af',kind:'hex',elem:'phys',tags:['Physical'],
    desc:'Enemies take 15–30% increased Physical damage. Attacks gain 20–25% chance to Bleed.',values:{physTakenPct:[15,30],bleedChanceAdd:[20,25]}},
  temporal_chains:{name:'Temporal Chains',icon:'◷',color:'#67e8f9',kind:'hex',
    desc:'Slows actions by 15–29% and makes other debuffs last 25–40% longer.',values:{slow:[15,29],expiry:[25,40]}},
  enfeeble:{name:'Enfeeble',icon:'\uE121',color:'#a5b4fc',kind:'hex',
    desc:'Enemies deal 12–21% less damage (10% for bosses) and lose 15–20% accuracy.',values:{lessDamage:[12,21],lessAccuracy:[15,20]}},
  punishment:{name:'Punishment',icon:'†',color:'#fb7185',kind:'hex',
    desc:'Enemies at half life or below take 30–58% increased damage. Hitting you Debilitates them for 2s.',values:{lowLifeTakenPct:[30,58]}},
  assassins_mark:{name:"Assassin's Mark",icon:'◎',color:'#ff4265',kind:'mark',tags:['Critical'],
    desc:'Adds 1–1.5% critical chance and 25–49% critical multiplier. Kills restore 35 Life and 20 Mana and grant a Power Charge.',
    values:{critChanceAdd:[1,1.5],critMultiAdd:[25,49]}},
  snipers_mark:{name:"Sniper's Mark",icon:'⌖',color:'#fbbf24',kind:'mark',
    desc:'Enemies take 20–35% increased projectile hit damage. Projectiles split toward 2–4 other enemies.',values:{projTakenPct:[20,35],splitCount:[2,4]}},
  poachers_mark:{name:"Poacher's Mark",icon:'➶',color:'#86efac',kind:'mark',elem:'phys',tags:['Physical'],
    desc:'Reduces Physical damage reduction by 10–20%. Attacks add 12–35 Physical damage and restore 15 Life and 8 Mana. Kills grant a Frenzy Charge.',
    values:{physDrDelta:[10,20],flatPhysAdded:[12,35],lifeOnHit:[15,15],manaOnHit:[8,8]}},
  warlords_mark:{name:"Warlord's Mark",icon:'\uE101',color:'#fdba74',kind:'mark',
    desc:'Attacks leech 1.5–2% Life and Mana, gain 25–45% Stun chance and double Stun duration. Stuns grant 10% attack speed and 15% damage for 3s. Kills grant an Endurance Charge.',
    values:{leechPct:[1.5,2],stunChanceAdd:[25,45]}},
  alchemists_mark:{name:"Alchemist's Mark",icon:'\uE129',color:'#a3e635',kind:'mark',tags:['AoE','Duration','Fire','Chaos'],
    desc:'Hits restore 2 flask charges every 0.5s. Ignite and Poison create ground dealing 40% of their DPS for 4s.',values:{flaskChargesOnHit:[2,2]}}
};

export const CURSE_BLASTS:Record<string,SkillDef> = {};
for (const [id,name,baseDmg,addedDmgEff,range] of [
  ['doom_blast','Doom Blast',95,1.8,115], ['bursting_toad','Bursting Toad',110,2,110]
] as const) {
  CURSE_BLASTS[id] = {id,name,baseDmg,addedDmgEff,range,baseCrit:5,elem:'chaos',dmg:1,
    cls:'witch',kind:'spell',type:'blast',isSpell:true,icon:'*',color:'#c084fc',cd:0,mana:0,
    tags:['Spell','AoE','Chaos','Trigger'],desc:name};
}

export const CURSE_SKILLS:Record<string,SkillDef> = {};
for (const [id,d] of Object.entries(CURSE_DEFS)) {
  const hex = d.kind === 'hex';
  CURSE_SKILLS[id] = {
    id,name:d.name,icon:d.icon,color:d.color,cls:'witch',kind:'spell',isSpell:true,type:d.kind,
    elem:d.elem || 'chaos',dmg:0,mana:16,cd:0.5,range:hex ? 145 : 120,baseDuration:hex ? 9 : Infinity,
    tags:['Spell','Curse',...(hex ? ['AoE','Duration','Hex'] as const : ['Mark'] as const),...(d.tags || [])],
    desc:d.desc+(['assassins_mark','poachers_mark','warlords_mark'].includes(id)
      ? ' Hits have a 5% chance to grant the same charge.' : '')
  };
}
CURSE_SKILLS.bane = {
  id:'bane',name:'Bane',icon:'✵',color:'#d8b4fe',cls:'witch',kind:'spell',isSpell:true,type:'bane',
  elem:'chaos',dmg:1,mana:16,cd:0.6,range:135,baseDuration:3,tags:['Spell','AoE','Duration','Chaos','Hex'],
  desc:'Deals Chaos damage over time. Applies equipped Hexes in slot order up to your curse limit. Each grants 35% more damage and 50% increased duration.'
};
