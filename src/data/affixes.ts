import { tagsForStats } from './modTags';
import { wandFamily, wandTiers } from './wandAffixes';
﻿import type { AffixTierDef } from '../types';

import { isTwoHanded } from './weapons';

/** Item level at which T5, T4, T3, T2 and T1 can roll. Special modifiers keep their own, later levels. */
export const AFFIX_LEVELS = [1,11,26,41,68];

const res = 'fireRes coldRes lightRes chaosRes';
const attributes = 'str dex int';
// Each armor and shield base rolls only the defense it is built on.
const localDefenses = {
  str:'localArmorFlat localArmorPct', dex:'localEvasionFlat localEvasionPct', int:'localEsFlat localEsPct'
};
const localDefenseStats = new Set([...Object.values(localDefenses).join(' ').split(' '),'localBlockPct']);
export function isLocalDefense(stat:string) { return localDefenseStats.has(stat); }
const flat = 'physAttack fireAttack coldAttack lightAttack';
const weaponFlat = flat+' chaosAttack';
export const localDamageTypes = new Map(weaponFlat.split(' ').map(stat=>[stat,stat.slice(0,-6)]));
export function isWeaponLocal(stat:string) {
  return localDamageTypes.has(stat) || ['localPhys','hybridPhys','physDmgPct','attackSpeed'].includes(stat);
}
const pools: Record<string,[string,string]> = {
  chest:['hp', res+' physDr hpRegen '+attributes+' ailmentReduction'],
  helm:['hp mp iir spellLevel projectileLevel meleeLevel', res+' accuracy '+attributes+' cdr'],
  gloves:[flat+' hp physLeech physManaLeech convPhysToLight convPhysToCold convPhysToFire', 'attackSpeed accuracy '+res+' '+attributes],
  boots:['moveSpeed hp mp', res+' '+attributes+' hpRegen avoidSlow'],
  amulet:['hp es armorPct evaPct esPct spellDamage physFlat fireFlat coldFlat lightFlat iir meleeLevel projectileLevel spellLevel minionLevel skillLvl',
    'allAttributes '+attributes+' crit critMulti elemRes '+res+' castSpeed manaRegenRate'],
  ring:['hp mp es '+flat+' elementalAttack iir',res+' elemRes '+attributes+' castSpeed attackSpeed accuracy manaRegenRate lifeOnKill manaOnKill'],
  belt:['hp es armor elementalAttack flaskRecovery',res+' str flaskDuration flaskSaving flaskGain hpRegen'],
  attack:['localPhys '+weaponFlat+' hybridPhys elementalAttack','attackSpeed attackCrit critMulti accuracy leech manaLeech '+attributes],
  caster:['spellDamage fireSpellPct coldSpellPct lightSpellPct chaosSpellPct physSpellPct fireSpell coldSpell lightSpell mp elementalLevel chaosLevel minionLevel spellLevel',
    'castSpeed spellCrit critMulti manaRegenRate int extraElemental extraChaos'],
  shield:['hp localBlockPct spellBlock',res+' elemRes maxRes physDr '+attributes],
  quiver:['hp '+flat+' bowDamage projectileSpeed','attackSpeed bowCrit bowMulti dex accuracy extraProj pierce'],
  focus:['es esPct spellDamage mp spellLevel minionLevel','castSpeed spellCrit '+res+' manaRegenRate int']
};

// First value is the floor, followed by inclusive ceilings in T5 to T1 order.
const bounds: Record<string,number[]> = {
  hp:[12,28,48,70,95,125], mp:[10,24,40,58,80,105], es:[8,20,36,55,80,110],
  armor:[20,55,110,175,250,350],
  moveSpeed:[10,10,15,20,25,35], localPhys:[15,30,55,85,120,165],
  accuracy:[20,60,130,220,330,480], hybridLife:[5,12,20,30,40,55],
  elemRes:[2,4,6,9,12,15], allAttributes:[2,5,8,11,14,18],
  hpRegen:[1,4,8,14,20,28]
};
for (const k of res.split(' ')) bounds[k] = [10,15,22,29,36,42];
for (const k of 'physDr crit attackCrit spellCrit bowCrit leech manaLeech physLeech physManaLeech'.split(' '))
  bounds[k] = [1,1,2,3,4,5];
for (const k of 'attackSpeed castSpeed cdr extraElemental extraChaos'.split(' ')) bounds[k] = [2,5,8,12,16,20];

export type EquipmentTier = AffixTierDef & { name?:string; lowMax?:number; highMin?:number; bonus?: {stat:string; min:number; max:number} };

const casterDamage = new Set(['spellDamage','elemDmgPct','fireSpellPct','coldSpellPct','lightSpellPct']);
const casterBounds = {
  hybridSpell:[31,36,43,49],
  dotMulti:[16,19,23,26]
};
export const hybridPhysTiers = [
  [20,24,21,46], [25,34,47,72], [45,54,98,124], [55,64,124,149], [75,79,175,200]
].map(([min,max,accuracyMin,accuracyMax],i)=>({
  tier:5-i, minILvl:AFFIX_LEVELS[i], weight:[100,70,42,19,6][i], min, max,
  bonus:{stat:'accuracy',min:accuracyMin,max:accuracyMax}
}));

const blockTiers = (ranges:number[][]): EquipmentTier[] => ranges.map(([min,max],i)=>({
  tier:5-i, minILvl:[1,13,30,45,72][i], min, max, weight:[100,85,65,45,25][i]
}));
// Scales only the shield's own Chance to Block.
export const localBlockTiers = blockTiers([[25,34],[35,44],[45,54],[55,64],[65,75]]);
const spellBlockTiers = blockTiers([[6,7],[8,9],[10,11],[12,13],[14,15]]);
const localDefensePct = [[15,26],[27,42],[43,62],[63,85],[86,110]];
const localDefenseFlat = [[10,25],[26,55],[56,95],[96,150],[151,220]];
const localEsFlat = [[5,12],[13,26],[27,44],[45,68],[69,98]];
const flatDefenseScale = { gloves:.45, boots:.45, helm:.65, shield:.75, chest:1 };
function localDefenseTiers(stat:string, pool:string): EquipmentTier[] {
  const pct = stat.endsWith('Pct');
  const ranges = pct ? localDefensePct : stat === 'localEsFlat' ? localEsFlat : localDefenseFlat;
  const scale = pct ? 1 : flatDefenseScale[pool];
  return ranges.map(([min,max],i)=>({
    tier:5-i, minILvl:[1,13,28,45,72][i],
    // Rounding small slots must not make neighboring tiers overlap.
    min:i ? Math.round(ranges[i-1][1]*scale)+1 : Math.round(min*scale), max:Math.round(max*scale), weight:[100,70,42,19,6][i]
  }));
}

const hybridMana = [34,37,41,45];

function tiersFor(stat:string, pool:string, weapon:string): EquipmentTier[] {
  if (weapon==='wand_1h') return wandTiers[stat];
  if (weapon === 'staff_2h') {
    // Preserve the staff's original caster progression independently of wand tiers.
    return baseTiers(stat,pool,weapon).map(t=>({
      ...t,min:2*t.min,max:2*t.max,
      ...(t.bonus && {bonus:{...t.bonus,min:2*t.bonus.min,max:2*t.bonus.max}})
    }));
  }
  return baseTiers(stat,pool,weapon);
}

function baseTiers(stat:string, pool:string, weapon:string): EquipmentTier[] {
  if (weapon === 'staff_2h') {
    if (stat.endsWith('SpellLevel')) return [{tier:1,minILvl:78,min:1,max:1,weight:1}];
    if (casterDamage.has(stat)) {
      const b = [40,54,69,84,99,109];
      return AFFIX_LEVELS.map((minILvl,i)=>({
        tier:5-i,minILvl,min:b[i]+Number(i>0),max:b[i+1],weight:[1500,1500,500,19,6][i]
      }));
    }
    const b = casterBounds[stat];
    if (b) return [26,stat==='dotMulti' ? 62 : 41,68].map((minILvl,i)=>({
      tier:3-i,minILvl,min:b[i]+Number(i>0),max:b[i+1],weight:[42,19,6][i],
      ...(stat==='hybridSpell' && {bonus:{stat:'mp',min:hybridMana[i]+Number(i>0),max:hybridMana[i+1]}})
    }));
  }
  if (stat === 'hybridPhys') return hybridPhysTiers;
  if (stat === 'localBlockPct') return localBlockTiers;
  if (stat === 'spellBlock') return spellBlockTiers;
  if (isLocalDefense(stat)) return localDefenseTiers(stat,pool);
  if (stat === 'pierce' || (stat === 'extraProj' && pool === 'quiver')) return [{tier:1,minILvl:78,min:1,max:1,weight:1}];
  if (stat === 'convPhysToLight' || stat === 'convPhysToCold' || stat === 'convPhysToFire') return [
    {tier:2,minILvl:50,min:20,max:29,weight:4},
    {tier:1,minILvl:78,min:30,max:40,weight:1}
  ];
  if (stat.endsWith('Level') || stat === 'skillLvl' || stat === 'maxRes' || stat === 'extraProj') return [
    {tier:2,minILvl:50,min:1,max:1,weight:4},
    {tier:1,minILvl:78,min:2,max:2,weight:1}
  ];
  const b = bounds[stat] || [3,8,14,21,30,40];
  const flatDamage = pool === 'attack' && localDamageTypes.has(stat);
  const damageScale = flatDamage && isTwoHanded(weapon) ? 2 : 1;
  const scale = (pool === 'chest' && stat === 'hp') || (pool === 'focus' && stat.startsWith('es')) ? 2 : 1;
  return AFFIX_LEVELS.map((minILvl,i)=>({
    tier:5-i, minILvl, min:(b[i]*scale+(i ? 1 : 0))*damageScale,
    max:b[i+1]*scale*damageScale, weight:[100,70,42,19,6][i]
  }));
}

export function family(stat:string, weapon?:string) {
  if (weapon==='wand_1h') return wandFamily(stat);
  if (stat.endsWith('Level') || stat === 'skillLvl') return 'skillLevel';
  if (stat === 'convPhysToLight' || stat === 'convPhysToCold' || stat === 'convPhysToFire') return 'physConversion';
  return stat;
}

function buildPool(key:string, weapon:string, base:string) {
  let [prefix,suffix] = pools[key];
  if (weapon==='wand_1h') {
    prefix = 'localPhys hybridPhys '+weaponFlat+' mp spellDamage fireSpellPct coldSpellPct lightSpellPct hybridSpell '+
      'fireSpell coldSpell lightSpell spellLevel fireSpellLevel coldSpellLevel lightSpellLevel chaosSpellLevel physSpellLevel';
    suffix = 'attackSpeed attackCrit critMulti projectileSpeed manaRegenRate lifeOnHit lifeOnKill manaOnKill '+
      'dotMulti fireDotMulti coldDotMulti chaosDotMulti physDotMulti castSpeed spellCrit int';
  }
  if (key === 'caster' && weapon === 'staff_2h') {
    prefix += ' elemDmgPct hybridSpell fireSpellLevel coldSpellLevel lightSpellLevel chaosSpellLevel physSpellLevel';
    suffix += ' dotMulti';
  }
  if (key in flatDefenseScale) prefix += ' '+localDefenses[base || 'str'];
  // This hybrid includes Armor.
  if (key === 'chest' && (base || 'str') === 'str') prefix += ' hybridLife';
  if (key === 'helm' && base === 'int') suffix += ' crit';
  if (key === 'gloves' && ['int','dex'].includes(base)) suffix += ' critMulti';
  if (key === 'shield' && base === 'int') { prefix += ' spellDamage'; suffix += ' spellCrit'; }
  if (key === 'attack') {
    if (weapon === 'bow') suffix += ' projectileLevel extraProj';
    else if (weapon.endsWith('_2h')) prefix += ' meleeLevel';
    if (['bow','claw','dagger'].includes(weapon)) suffix += ' poisonChance bleedChance';
  }
  return [prefix,suffix].flatMap((list,i)=>list.split(' ').map(stat=>{
    const tiers = tiersFor(stat,key,weapon);
    return {stat, kind:i ? 'suffix' : 'prefix', affixId:family(stat,weapon), tiers,
      tags:tagsForStats(stat,tiers[0].bonus?.stat)};
  }));
}
const cache = new Map<string,ReturnType<typeof buildPool>>();
export function affixPool(it) {
  const key = it.slot === 'weapon' ? (it.tags?.includes('caster') ? 'caster' : 'attack')
    : it.offhandType || (it.slot.startsWith('ring') ? 'ring' : it.slot);
  const id = [key,it.weaponType,it.defenseBase].join('/');
  if (!cache.has(id)) cache.set(id,buildPool(key,it.weaponType,it.defenseBase));
  const pool = cache.get(id);
  return it.cannotRollCaster ? pool.filter(m=>!m.tags.includes('caster')) : pool;
}

export const CLASS_SMART_STATS = {
  marauder:['hp','armor','localArmorFlat','localPhys','physAttack','attackSpeed','hpRegen','meleeLevel','str'],
  ranger:['localEvasionFlat','moveSpeed','attackSpeed','bowDamage','bowMulti','bowCrit','projectileLevel','dex'],
  duelist:['mp','es','localEsFlat','spellDamage','critMulti','cdr','manaRegenRate','castSpeed','elementalLevel'],
  shadow:['attackCrit','critMulti','attackSpeed','localEvasionFlat','moveSpeed','chaosAttack','poisonChance','lifeOnKill'],
  templar:['hp','armor','localArmorFlat','hpRegen','physAttack','spellDamage','meleeLevel','cdr','lifeOnKill'],
  witch:['es','localEsFlat','mp','manaRegenRate','manaOnKill','chaosSpellPct','physSpellPct','spellCrit','minionLevel']
};
