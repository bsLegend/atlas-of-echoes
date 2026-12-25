import { keystones } from '../data/keystones';
import { UNIQUE_EFFECTS as FX } from '../data/uniqueEffects';
import { simulation } from '../engine/clock';
import { lowLife } from '../engine/passiveEffects';
import { manaSpentRecently, recent, remaining } from '../engine/passiveEvents';
import type { StatsMap } from '../types';
import { runtime, state } from './store';

/** 0 or 1, changing every 4 seconds. Uniques that alternate between two forms share it. */
export const alternatingForm = () => Math.floor(simulation.time/4+1e-9)%2;

export const gloriousMadness = () => Math.min(FX.madnessMax,recent('gloriousMadness',FX.madnessSeconds));

/** Passive tree nodes that worn uniques grant without points. */
export function grantedKeystones(uniques:Set<unknown>):number[] {
  const out:number[] = [], has = (fx:string) => uniques.has(fx);
  const grant = (key:string) => out.push(Number(Object.keys(keystones).find(id=>keystones[id]===key)));
  if (has('skin_lords') && state.equipped.chest?.grantedKeystone) out.push(state.equipped.chest.grantedKeystone);
  if (has('devouring_diadem')) grant('eldritch_battery');
  if (has('xoph_blood')) grant('avatar_fire');
  if (has('mahuxotl')) { grant('eternal_youth'); grant('vaal_pact'); }
  if (has('arborix')) grant(alternatingForm() ? 'acrobatics' : 'iron_reflexes');
  if (has('vulconus') && !alternatingForm()) grant('avatar_fire');
  return out;
}

/** Necromantic Aegis can also come from Skin of the Lords. Shield bonuses then go to totems. */
export function necromanticAegis():boolean {
  const chest = state.equipped.chest;
  return state.allocatedNodes.includes(45175) || chest?.fx==='skin_lords' && !chest.bricked && chest.grantedKeystone===45175;
}

const worn = () => Object.values(state.equipped).filter((it:any) => it && !it.bricked) as any[];

function otherLife() {
  return worn().some(it => it.fx!=='utula_hunger' && (it.stats?.hp>0 || it.stats?.hpPct>0
    || it.implicits?.some(i => ['hp','hpPct','hybridLife'].includes(i.stat) && i.val>0)));
}

interface Context {
  str:number; dex:number; int:number; accuracy:number;
  /** Current charges, already capped. */
  end:number; frenzy:number; power:number; maxFrenzy:number;
  leeching:boolean; castSpeed:number;
}

/** Conditional unique bonuses, in the same keys that item stats use. */
export function uniqueModifiers(uniques:Set<unknown>, c:Context):StatsMap {
  const out:StatsMap = {};
  if (!uniques.size) return out;
  const p = runtime.player, has = (fx:string) => uniques.has(fx);
  const add = (key:string,value:number) => { if (value) out[key] = (out[key] || 0)+value; };
  const speed = (value:number) => { add('atkSpd',value); add('moveSpeed',value); };

  if (has('carnage_heart') && c.leeching) add('dmgPct',FX.carnageDamage);
  if (has('divinarius') && recent('kill',4)) add('spellDamage',FX.divinariusSpellDamage);
  if (has('the_magnate') && c.str>=FX.magnateStrength) add('seqDoubleDmg',FX.magnateDoubleDamage);
  if (has('oskarm')) add('spellBlock',FX.oskarmBlockPer200Accuracy*Math.floor(c.accuracy/200));
  if (has('kalisa_grace') && manaSpentRecently()>=FX.kalisaMana) add('spellCrit',FX.kalisaSpellCrit);
  if (has('touch_anguish') && c.frenzy>=c.maxFrenzy) add('projChain',1);
  if (has('utula_hunger') && !otherLife()) add('hp',FX.utulaLife);
  if (has('arborix') && alternatingForm()) add('extraProj',FX.arborixProjectiles);
  if (has('shapers_touch')) {
    add('accuracy',4*c.int);
    add('hp',c.dex);
    add('mp',c.str);
    add('es',Math.floor(c.str/2));
  }
  if (has('beacon_madness')) {
    add('dmgPct',FX.madnessDamage*gloriousMadness());
    speed(FX.madnessSpeed*gloriousMadness());
  }
  const rings = [state.equipped.ring1,state.equipped.ring2].map(it => it && !it.bricked ? it.fx : '');
  if (has('vulconus') && alternatingForm()) add('bleedChance',FX.vulconusBleedChance);
  if (has('beltimber') && remaining('dash')) add('extraProj',FX.beltimberProjectiles);
  if (has('rise_phoenix') && lowLife()) add('hpRegen',FX.phoenixRegen);
  if (has('light_lunaris') && !recent('block',4)) add('critMulti',FX.lunarisCritMulti);
  if (has('saemus_gift')) add('lightDmgPct',Math.floor(c.int/10));
  if (has('restless_ward')) {
    add('hpRegen',FX.wardRegen*c.end);
    add('moveSpeed',FX.wardSpeed*c.frenzy);
  }
  if (has('veruso')) add('meleeDamage',FX.verusoMelee*c.end);
  if (has('snakebite') && c.frenzy>=c.maxFrenzy) add('poisonChance',FX.snakebitePoison);
  if (has('wilma_requital')) add('attackSpeed',c.castSpeed);
  if (has('shadows_dust') || has('flesh_spirit')) {
    const kills = Math.min(FX.rampageMax,recent('kill',4));
    add('dmgPct',FX.rampageDamage*kills);
    add('moveSpeed',FX.rampageSpeed*kills);
  }
  if (has('poised_prism')) {
    add('fireAttack',Math.floor(c.str/10));
    add('coldAttack',Math.floor(c.dex/10));
    add('lightAttack',Math.floor(c.int/10));
  }
  if (has('deb_dirge') && remaining('warcry')) add('elemDmgPct',FX.dirgeElemental);
  if (has('daresso_courage') && lowLife()) add('spellBlock',FX.courageSpellBlock);
  if (has('ondar_clasp') && p.hp>=p.maxHp) add('attackSpeed',FX.claspAttackSpeed);
  if (has('wondertrap') && lowLife()) add('iir',FX.wondertrapRarity);
  if (has('the_ascetic')) {
    const rarities = worn().map(it => it.rarity);
    if (rarities.includes('normal') && rarities.includes('magic')) {
      add('iir',FX.asceticRarity);
      add('iiq',FX.asceticQuantity);
    }
  }
  if (remaining('flask')) {
    if (has('dusktoe')) add('chaosRes',FX.dusktoeChaosRes);
    if (has('prismweave')) add('elementalAttack',FX.prismweaveElemental);
  }
  if (has('mahuxotl') && remaining('everlastingSacrifice')) add('maxRes',FX.sacrificeMaxRes);
  if (has('shav_rev') && rings[0]==='shav_rev') add('mpRegen',FX.shavRegen);
  if (remaining('uniqueOnslaught') && (has('kongors_rage') || has('daresso_def') || has('tanu_ahi'))) speed(FX.onslaught);
  return out;
}
