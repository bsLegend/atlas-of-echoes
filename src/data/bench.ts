import { modTagsFor, type ModTag } from './modTags';
import { affixPool } from './affixes';

// PoEDB equipment crafts mapped to native item pools and their level-scaled ranges.
// Reserve the two highest ordinary tiers for drops and random currency rolls.
const craftable = new Set(`
  hp mp armor es armorPct evaPct esPct
  localArmorFlat localArmorPct localEvasionFlat localEvasionPct localEsFlat localEsPct
  moveSpeed block hpRegen
  fireRes coldRes lightRes chaosRes elemRes str dex int allAttributes
  accuracy iir attackSpeed castSpeed manaRegenRate crit critMulti spellCrit attackCrit
  physAttack fireAttack coldAttack lightAttack chaosAttack localPhys elementalAttack
  spellDamage fireSpellPct coldSpellPct lightSpellPct chaosSpellPct physSpellPct
  fireSpell coldSpell lightSpell physFlat fireFlat coldFlat lightFlat
  convPhysToFire convPhysToCold convPhysToLight physLeech physManaLeech leech manaLeech
  bowDamage bowCrit bowMulti projectileSpeed bleedChance poisonChance
  lifeOnKill manaOnKill flaskDuration flaskGain flaskRecovery flaskSaving cdr
`.trim().split(/\s+/));

export const metaNames = new Map([
  ['lockPrefixes', 'Prefixes cannot be changed'],
  ['lockSuffixes', 'Suffixes cannot be changed'],
  ['multimod', 'Can have up to 3 crafted modifiers']
]);

export interface Recipe {
  tags:readonly ModTag[];
  id:string;
  stat:string;
  kind:string;
  tier:number;
  min:number;
  max:number;
  currency:'transmute'|'alchemy'|'chaos'|'divine';
  cost:number;
}

export function benchRecipes(it): Recipe[] {
  if (it.jewel || it.rarity === 'unique' || !it.slot) return [];
  const recipes:Recipe[] = [];
  for (const {stat,kind,tiers,tags} of affixPool(it)) {
    if (!craftable.has(stat) || tiers.length===1) continue;
    // Conversion has only two tiers. Offer the lower one.
    const ranks = tiers.length === 2 ? tiers.slice(0,1) : tiers.slice(0,3);
    for (const {tier,min,max,minILvl} of ranks) {
      if (minILvl > it.itemLevel) continue;
      const currency = tier >= 5 ? 'transmute' : tier === 4 ? 'alchemy' : 'chaos';
      const cost = currency === 'chaos' ? (stat.endsWith('Res') ? 3 : 2) : 1;
      recipes.push({tags,id:stat+'-'+tier,stat,kind,tier,min,max,currency,cost});
    }
  }
  for (const stat of metaNames.keys()) {
    recipes.push({tags:modTagsFor(stat),id:stat,stat,kind:stat === 'lockSuffixes' ? 'prefix' : 'suffix',
      tier:1,min:0,max:0,currency:'divine',cost:2});
  }
  return recipes;
}
