import { family } from '../data/affixes';
import { benchRecipes, type Recipe } from '../data/bench';
import { rebuildItemStats, rollAffixValue } from './items';

export function protectingMod(it, kind:string) {
  const stat = kind === 'prefix' ? 'lockPrefixes' : 'lockSuffixes';
  return it.mods?.find(m => m.source === 'crafted' && m.stat === stat);
}

export function craftLimit(it) {
  return it.mods.some(m => m.source === 'crafted' && m.stat === 'multimod') ? 3 : 1;
}

export function benchBlocked(it) {
  if (it.jewel || it.rarity === 'unique') return 'Requires normal, magic or rare equipment';
  if (it.corrupted || it.mirrored || it.bricked) return 'This item cannot be modified';
  if (it.desecratedPending) return 'Reveal the desecrated modifier first';
  if (it.foreseeing) return 'Resolve Foresight first';
  return '';
}

export function recipeBlocked(it, recipe:Recipe) {
  const {kind,stat} = recipe;
  const group = family(stat,it.weaponType);
  if (it.mods.some(m => m.affixId === group || family(m.stat,it.weaponType) === group)) return 'Already present';
  if (it.mods.filter(m => m.kind === kind).length >= (it.rarity === 'rare' ? 3 : 1))
    return 'No open ' + kind;
  if (it.mods.filter(m => m.source === 'crafted').length >= craftLimit(it)) return 'Craft limit reached';
  return '';
}

// Resolve the recipe and price again on purchase. An item can change while the bench stays open.
export function applyBenchCraft(it, wallet, id:string) {
  if (!it || benchBlocked(it)) return false;
  if (id.startsWith('remove-')) {
    const index = it.mods.findIndex(m => m.source === 'crafted' && id === 'remove-'+m.stat);
    if (index < 0 || it.mods[index].fractured || !(wallet.scouring >= 1)) return false;
    it.mods.splice(index,1);
    wallet.scouring--;
  } else {
    const recipe = benchRecipes(it).find(r => r.id === id);
    if (!recipe || recipeBlocked(it,recipe) || !(wallet[recipe.currency] >= recipe.cost)) return false;
    const {stat,kind,tier,min,max} = recipe;
    const mod = {id:stat,stat,kind,tier,min,max,source:'crafted',affixId:family(stat,it.weaponType)};
    rollAffixValue(it,mod);
    if (it.rarity === 'normal') it.rarity = 'magic';
    it.mods.push(mod);
    wallet[recipe.currency] -= recipe.cost;
  }
  rebuildItemStats(it);
  return true;
}
