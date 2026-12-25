import { UNIQUE_EFFECTS } from '../data/uniqueEffects';
import { skillAtLevel } from '../data/skillLevels';
import { SKILLS, HERALD_SKILLS } from '../data/skills';
import { ELEM_LIST } from '../data/statsMeta';
import { SUPPORT_GEMS, highResonance, supportCostMultiplier, supportCost, isSupportCompatible, getSupportDefs } from '../data/supports';
import {
  ELEM_MASK,
  TYPE_BIT,
  TYPE_INDEX,
  applyVoidforgeBuckets,
  createEmptyConvTable,
  runDamageConversion,
  scaleAllBuckets,
  scaleConvertedBuckets,
  sumBucketsByType,
  sumDamageType,
  zeroDamageType,
  type ConversionEntry,
  type DamageType,
  type TypedMoreRule,
} from './damageConversion';

export { evalLinear, evalSpellFlat } from '../data/skillLevels';

export const INCREASE_RATIO = Symbol('relative damage per point of increased damage');
export const AILMENT_BASE = Symbol('converted base damage');
export function scaleDmgMap(dmgMap, factor, baseFactor=factor) {
  if (!dmgMap) return null;
  const out: Record<string, any> = {};
  for (const e of ELEM_LIST) out[e] = (dmgMap[e] || 0) * factor;
  if (dmgMap[INCREASE_RATIO]) Object.assign(out,{[INCREASE_RATIO]:dmgMap[INCREASE_RATIO]});
  if (dmgMap[AILMENT_BASE]) Object.assign(out,{[AILMENT_BASE]:scaleDmgMap(dmgMap[AILMENT_BASE],baseFactor)});
  return out;
}

export function calculateSkillDamage(player, skillId, st, rawSupps: string[] = [], skLvl = 1, opts: Record<string, any> = {}) {
  const def = SKILLS[skillId] || HERALD_SKILLS[skillId];
  const sk = opts.skill ?? (def && skillAtLevel(def,skLvl,opts.quality));
  if (!sk) return null;
  const supps = (rawSupps || []).filter(gid => gid && isSupportCompatible(sk, gid, rawSupps));
  const defs = getSupportDefs(supps);
  const isSpell = !sk.isSecondary && !opts.isSecondaryDamage && !!(sk.kind === 'spell' || sk.isSpell || sk.tags?.includes('Spell'));
  const isAttack = !!(sk.kind === 'attack' || sk.tags?.includes('Attack'));
  const effectiveness = sk.addedDmgEff ?? sk.dmg;
  const roll = opts.weaponRoll ?? 0.5;
  const intrinsic = sk.baseMin != null ? sk.baseMin + roll*(sk.baseMax-sk.baseMin) : sk.baseDmg || 0;
  // Curses and proc-only spells keep their existing progression.
  const legacy = sk.addedDmgEff == null ? 1 + (skLvl-1)*0.14 : 1;
  const generic = sk.isSecondary ? 0 : isSpell && sk.baseMin != null ? (st.rawFlatDmg || 0)-(st.classDamage || 0) : st.rawFlatDmg ?? 10;
  let flat: Record<DamageType, number> = { phys: 0, fire: 0, cold: 0, light: 0, chaos: 0 };
  const exclusive = skillId==='elemental_hit' ? opts.element || 'fire' : skillId==='explosive_arrow' ? 'fire' : null;
  flat[sk.convert ? 'phys' : exclusive || sk.elem] = (intrinsic + generic * effectiveness)*legacy;
  for (const e in sk.baseTypes) {
    const [min,max] = sk.baseTypes[e];
    flat[e] += min + roll*(max-min);
  }
  if (sk.manaAsLightPct) flat.light += (st.maxMp ?? player?.maxMp ?? 0)*sk.manaAsLightPct/100*effectiveness;
  if (sk.manaAsPhysPct) flat.phys += (st.maxMp ?? player?.maxMp ?? 0)*sk.manaAsPhysPct/100*effectiveness;
  if (skillId==='forbidden_rite') flat.chaos += .12*(player?.maxHp||0)+.05*(player?.maxEs||0);
  if (skillId==='detonate_dead') flat.fire += opts.corpseBonus || 0;
  if (skillId==='double_strike') flat.phys += opts.bleedBonus || 0;
  if (isAttack && !isSpell && st.weapon) {
    // Dual wield stats store an average. Cleave uses 60% of each weapon.
    const hands = skillId==='cleave' && st.dual ? 1.2 : 1;
    for (const e of ELEM_LIST) {
      const min = st.weapon[e+'Min'] || 0;
      const max = st.weapon[e+'Max'] || 0;
      flat[e] += (min + roll * (max - min)) * (sk.arcaneMightPct ? sk.dmg : effectiveness) * hands;
    }
  }
  const gear = st.gear || {};
  if (isAttack && !isSpell && !sk.isSecondary && !opts.isSecondaryDamage && gear.chaosAttackMinPer100Mp) {
    const steps = Math.floor(Math.max(0, st.maxMp) / 100);
    const min = gear.chaosAttackMinPer100Mp;
    flat.chaos += steps * (min + roll * (gear.chaosAttackMaxPer100Mp - min)) * effectiveness;
  }
  if (isAttack || isSpell) {
    for (const elem of ['cold','light'] as const) {
      const key = 'added'+(isSpell?'Spell':'Attack')+(elem==='cold'?'Cold':'Light');
      const min = st[key+'Min'] || 0;
      flat[elem] += (min+roll*((st[key+'Max'] || 0)-min))*effectiveness;
    }
  }
  if(isSpell&&gear.mainPhysical) flat.phys+=gear.mainPhysical*effectiveness;
  for (const e of ELEM_LIST) {
    if (isSpell) flat[e] += roll*(gear[e+'SpellSpread'] || 0)*effectiveness;
    if(gear[e+'Steps']) flat[e]+=gear[e+'Steps']*(1+2*roll)*effectiveness;
    flat[e] += ((gear[e+'Flat'] || 0)+(isSpell || isAttack ? gear[e+(isSpell ? 'Spell' : 'Attack')] || 0 : 0)) * effectiveness * legacy;
  }

  for (const g of defs) {
    if (g.archmage) flat.light += supportCost(sk.mana,st,defs.reduce((m,d)=>m*supportCostMultiplier(d,st),1),g.archmage,sk.lifeCostPct).archmageAddedLight * effectiveness;
    if (g.iceBiteFlatPerFrenzy) flat.cold += g.iceBiteFlatPerFrenzy*(st.effFrenzy||0)*effectiveness;
    if (g.bloodthirstLifePct && player?.hp<=player?.maxHp*0.5) flat.phys += player.maxHp*g.bloodthirstLifePct/100*effectiveness;
    if (g.trauma) flat.phys += (player?.traumaSupportStacks||0)*g.trauma.flatPhysPerStack*effectiveness;
    if (g.flatElem) {
      flat[g.flatElem] += (g.flatBase + (skLvl - 1) * g.flatPerLvl) * effectiveness;
    }
  }

  if (player?.innervationT>0) flat.light += (24+7*skLvl)*effectiveness;
  const unique = st.uniques;
  if ((isAttack || isSpell) && unique?.has('the_covenant')) {
    const { flatBase, flatPerLvl } = SUPPORT_GEMS.flat_chaos;
    flat.chaos += (flatBase + (UNIQUE_EFFECTS.covenantLevel-1)*flatPerLvl)*effectiveness;
  }
  const elements = ['fire','cold','light'] as const;
  const dot = opts.dot ?? (sk.doesNotHit || skillId==='wintertide_brand' ? sk.dot : undefined) ?? (sk.type==='rf' ? .8*((player?.maxHp||0)+(player?.maxEs||0)) : sk.type==='wall' ? sk.dot : undefined);

  let buckets: Float64Array;
  let appliedConversions: ConversionEntry[] = [];
  let appliedExtras: ConversionEntry[] = [];

  if (dot != null) {
    // Damage over Time cannot be converted or gain extra hit damage.
    buckets = new Float64Array(160);
    const dotElem = (sk.elem || 'phys') as DamageType;
    if (dot > 0) buckets[(TYPE_INDEX[dotElem] << 5) | TYPE_BIT[dotElem]] = dot;
  } else {
    const skillConv = createEmptyConvTable();
    if (sk.convert) {
      const [dst, pct] = opts.cone ? ['light', 100] : sk.convert;
      skillConv.phys[dst] = (skillConv.phys[dst] || 0) + pct;
    }
    for (const gid of supps) {
      const g = SUPPORT_GEMS[gid];
      if (g && g.conv && skillConv[g.conv.from]) {
        skillConv[g.conv.from][g.conv.to] = (skillConv[g.conv.from][g.conv.to] || 0) + g.conv.pct;
      }
    }

    const c = st.conv || {};
    const nonSkillConv = createEmptyConvTable();
    nonSkillConv.phys.light = c.physToLight || 0;
    nonSkillConv.phys.cold  = c.physToCold || 0;
    nonSkillConv.phys.fire  = c.physToFire || 0;
    nonSkillConv.light.cold = c.lightToCold || 0;
    nonSkillConv.light.fire = c.lightToFire || 0;
    nonSkillConv.light.chaos = c.elemToChaos || 0;
    nonSkillConv.cold.fire  = c.coldToFire || 0;
    nonSkillConv.cold.chaos = c.elemToChaos || 0;
    nonSkillConv.fire.chaos = c.elemToChaos || 0;
    if (unique?.has('original_sin')) {
      nonSkillConv.light.chaos = Math.max(nonSkillConv.light.chaos || 0, 100);
      nonSkillConv.cold.chaos  = Math.max(nonSkillConv.cold.chaos || 0, 100);
      nonSkillConv.fire.chaos  = Math.max(nonSkillConv.fire.chaos || 0, 100);
    }
    if (unique?.has('voltaxic_rift')) nonSkillConv.light.chaos = Math.max(nonSkillConv.light.chaos || 0,100);
    if (st.keystones && st.keystones.has('avatar_fire')) {
      nonSkillConv.phys.fire  = (nonSkillConv.phys.fire || 0) + 100;
      nonSkillConv.light.fire = (nonSkillConv.light.fire || 0) + 100;
      nonSkillConv.cold.fire  = (nonSkillConv.cold.fire || 0) + 100;
    }

    const extraFrom = createEmptyConvTable();
    if (gear.physAsExtraCold) extraFrom.phys.cold = gear.physAsExtraCold;
    if (gear.physAsExtraFire) extraFrom.phys.fire = gear.physAsExtraFire;
    if (gear.physAsExtraLight) extraFrom.phys.light = gear.physAsExtraLight;
    if ((st.physAsExtraFire || 0) > 0) extraFrom.phys.fire = (extraFrom.phys.fire || 0) + st.physAsExtraFire;
    if ((gear.physAsChaos || 0) > 0) extraFrom.phys.chaos = (extraFrom.phys.chaos || 0) + gear.physAsChaos;
    for (const g of defs) {
      if (g.physAsExtraChaosPct) extraFrom.phys.chaos = (extraFrom.phys.chaos || 0) + g.physAsExtraChaosPct;
    }
    if (unique?.has('doomfletch') && isAttack && sk.tags.includes('Bow')) {
      extraFrom.phys.light = (extraFrom.phys.light || 0) + 30;
      extraFrom.phys.cold  = (extraFrom.phys.cold || 0) + 30;
      extraFrom.phys.fire  = (extraFrom.phys.fire || 0) + 30;
    }
    if ((st.seqPhysExtra || 0) > 0) {
      const share = st.seqPhysExtra / 3;
      extraFrom.phys.light = (extraFrom.phys.light || 0) + share;
      extraFrom.phys.cold  = (extraFrom.phys.cold || 0) + share;
      extraFrom.phys.fire  = (extraFrom.phys.fire || 0) + share;
    }
    if ((gear.lightAsChaos || 0) > 0) extraFrom.light.chaos = (extraFrom.light.chaos || 0) + gear.lightAsChaos;
    if ((gear.coldAsChaos || 0) > 0) extraFrom.cold.chaos = (extraFrom.cold.chaos || 0) + gear.coldAsChaos;
    if ((gear.fireAsChaos || 0) > 0) extraFrom.fire.chaos = (extraFrom.fire.chaos || 0) + gear.fireAsChaos;
    if ((st.seqNonChaosAsChaos || 0) > 0) {
      extraFrom.phys.chaos  = (extraFrom.phys.chaos || 0) + st.seqNonChaosAsChaos;
      extraFrom.light.chaos = (extraFrom.light.chaos || 0) + st.seqNonChaosAsChaos;
      extraFrom.cold.chaos  = (extraFrom.cold.chaos || 0) + st.seqNonChaosAsChaos;
      extraFrom.fire.chaos  = (extraFrom.fire.chaos || 0) + st.seqNonChaosAsChaos;
    }

    const genericExtra: Partial<Record<DamageType, number>> = {};
    for (const g of defs) {
      if (g.extraElem) {
        const dst = g.extraElem.elem as DamageType;
        genericExtra[dst] = (genericExtra[dst] || 0) + g.extraElem.pct;
      }
    }
    if (gear.extraElemental) {
      const share = gear.extraElemental / 3;
      for (const e of elements) genericExtra[e] = (genericExtra[e] || 0) + share;
    }
    if (gear.extraChaos) genericExtra.chaos = (genericExtra.chaos || 0) + gear.extraChaos;
    if ((st.shrineExtraChaosPct || 0) > 0) genericExtra.chaos = (genericExtra.chaos || 0) + st.shrineExtraChaosPct;
    const bonusElement = (st.asc?.pyromanticPact ? 'fire' : st.season) as DamageType | null | undefined;
    if (!exclusive && bonusElement) genericExtra[bonusElement] = (genericExtra[bonusElement] || 0) + 15;

    const convRes = runDamageConversion({ baseFlat: flat, skillConv, nonSkillConv, extraFrom, genericExtra });
    buckets = convRes.buckets;
    appliedConversions = convRes.appliedConversions;
    appliedExtras = convRes.appliedExtras;
  }

  if(dot==null&&st.keystones?.has('avatar_fire')){
    for(const element of ['phys','cold','light','chaos'] as const){
      const offset=TYPE_INDEX[element]<<5;
      for(let mask=1;mask<32;mask++){
        buckets[(TYPE_INDEX.fire<<5)|(mask|TYPE_BIT.fire)]+=buckets[offset|mask];
        buckets[offset|mask]=0;
      }
    }
  }
  if (exclusive) {
    for (const e of ELEM_LIST) if (e !== exclusive) zeroDamageType(buckets, e as DamageType);
  }
  const noElements = defs.some(g=>g.noElements) || unique?.has('starforge') || unique?.has('cold_iron');
  if (noElements) {
    zeroDamageType(buckets, 'fire');
    zeroDamageType(buckets, 'cold');
    zeroDamageType(buckets, 'light');
  }
  if (unique?.has('voidforge')) {
    if (isAttack && !unique.has('original_sin')) {
      applyVoidforgeBuckets(buckets, !!opts.forTooltip);
    } else {
      zeroDamageType(buckets, 'phys');
      zeroDamageType(buckets, 'chaos');
    }
  }
  if (unique?.has('oro_sacrifice') || isAttack && (unique?.has('dyadian') || unique?.has('piscators'))) zeroDamageType(buckets, 'phys');
  let brutalityBlocked = false;
  if (defs.some(g => g.onlyPhys)) {
    brutalityBlocked = (sumDamageType(buckets, 'phys') <= 0);
    zeroDamageType(buckets, 'fire');
    zeroDamageType(buckets, 'cold');
    zeroDamageType(buckets, 'light');
    zeroDamageType(buckets, 'chaos');
  }

  // Scale converted base damage once so hits and damaging ailments share the bonus.
  if (sk.bv) {
    const blades = opts.forTooltip ? sk.bv.maxBlades : player?.bvBlades?.length ?? 0;
    scaleAllBuckets(buckets, 1 + blades * sk.bv.moreDmgPerBlade);
  }
  flat = sumBucketsByType(buckets);

  let globalMoreMult = (gear.treeMore||1)*(gear.channelMore||1);
  if(sk.tags.includes('Melee')) globalMoreMult*=(gear.meleeMore||1)*(st.keystones?.has('melee_rt')?1.35:1);
  if(isAttack && st.keystones?.has('precise_technique') && player.hp>player.maxHp*.8) globalMoreMult*=1.35;
  if(isSpell) globalMoreMult*=(gear.spellMore||1)*(1+(gear.powerSpell||0)*(st.effPower||0)/100);
  if(sk.type==='brand'||opts.fromArcanistBrand||defs.some(g=>g.totemKind)) globalMoreMult*=gear.proxyMore||1;
  if(dot==null&&st.keystones?.has('avatar_fire')) globalMoreMult*=1.3;
  if (skillId==='soul_vortex') globalMoreMult *= 1+.15*(player?.soulCharges||0);
  if (isSpell && sk.type!=='rf') globalMoreMult *= 1+(player?.rfActive ? player.rfMore || 0 : 0);
  if (dot!=null) {
    globalMoreMult *= (1+((st.dotMulti||0)+(st[sk.elem+'DotMulti']||0))/100)*(1+(st.moreDot||0)/100)*(1+(player?.crueltyPct||0)/100);
    for (const g of defs) {
      globalMoreMult *= 1+(g.moreDotPct||0)/100;
      if (sk.elem==='fire') globalMoreMult *= 1+(g.moreBurnDotPct||0)/100;
    }
  }
  if (unique?.has('quill')) globalMoreMult *= 0.70;
  if (st.squireActive) globalMoreMult *= 1.25;
  if (unique?.has('nimis') && sk.tags.includes('Projectile')) globalMoreMult *= 1.35;
  if (st.effFrenzy > 0) globalMoreMult *= (1 + st.effFrenzy * (st.frenzyDamage ?? 4) / 100);
  if (st.keystones && st.keystones.has('glass_cannon')) globalMoreMult *= 1+0.38*(st.keystoneEffect ?? 1);
  if (isAttack && st.keystones && st.keystones.has('rt')) globalMoreMult *= 1 + 0.25 * (st.keystoneEffect ?? 1);
  if (st.keystones && st.keystones.has('trinity') && player?.trinityTimer > 0) globalMoreMult *= 1+0.32*(st.keystoneEffect ?? 1);
  if (isSpell && st.keystones && st.keystones.has('pain_attunement') && player && player.hp < player.maxHp * (st.masteryFlags?.has('life_low55') ? 0.55 : 0.5)) globalMoreMult *= 1+0.35*(st.keystoneEffect ?? 1);
  if (isSpell && (st.moreSpellDmg || 0) > 0) {
    globalMoreMult *= (1 + st.moreSpellDmg / 100);
  }
  if ((st.shrineMoreDmg || 0) > 0) {
    globalMoreMult *= (1 + st.shrineMoreDmg);
  }
  if (st.heraldMoreDmg) globalMoreMult *= 1+st.heraldMoreDmg;
  for (const g of defs) {
    if (g.fullLifeMoreDmg && player?.hp>=player?.maxHp*0.95) globalMoreMult *= g.fullLifeMoreDmg;
    if (g.esLeechPct && player?.maxEs>0) globalMoreMult *= player.es>=player.maxEs*0.95 ? g.moreDmgOnFullEs : player.esLeechT>0 ? g.moreDmgWhileEsLeech : 1;
    const intensity=g.intensify||g.pinpoint;
    if (intensity && !(g.intensify && sk.dealsAreaDamage===false)) globalMoreMult *= 1+(player?.intensityStacks||0)*intensity.moreDmgPerStack;
    if (g.moreDmgPerPowerCharge) globalMoreMult *= 1+(st.effPower||0)*g.moreDmgPerPowerCharge/100;
    if (g.moreDmgPerEnduranceCharge && sk.tags.includes('Melee')) globalMoreMult *= 1+(st.effEnd??st.effEndurance??0)*g.moreDmgPerEnduranceCharge/100;
    if (opts.forTooltip && g.minDmgMult) globalMoreMult *= (g.minDmgMult+g.maxDmgMult)/2;
    if (g.moreDmg && !(g.areaDamageOnly && sk.dealsAreaDamage===false)) globalMoreMult *= g.moreDmg;
    if (g.moreHitDmg && dot==null && sk.type!=='bane') globalMoreMult *= g.moreHitDmg;
    if (g.moreSpellDmg && isSpell) globalMoreMult *= g.moreSpellDmg;
  }
  if (st.lifetapActive || (opts.forTooltip && supps.includes('lifetap'))) globalMoreMult *= 1.20;
  if (st.infusionActive || (opts.forTooltip && supps.includes('infused_channelling'))) globalMoreMult *= 1.08;
  const effRage = isAttack ? ((st.rage || 0) > 0 ? st.rage : (opts.forTooltip && supps.includes('rage') ? 25 : 0)) : 0;
  if (effRage > 0) globalMoreMult *= (1 + effRage * 0.007);
  if (opts.forTooltip && isSpell && supps.includes('arcane_surge') && !((player?.arcaneSurgeBuffT || 0) > 0)) {
    globalMoreMult *= 1.20;
  }

  const liveMom = ((player?.momentumTimer || 0) > 0) ? (player?.momentumStacks || 0) : 0;
  const effMomStacks = (opts.forTooltip && supps.includes('momentum') && liveMom === 0) ? 3 : liveMom;
  if (effMomStacks > 0) globalMoreMult *= (1 + effMomStacks * 0.04);

  const typedMoreRules: TypedMoreRule[] = [];
  if ((player?.phaseMeleeT || 0) > 0 && sk.tags.includes('Melee')) {
    typedMoreRules.push({ mask: TYPE_BIT.phys, mult: 1 + (player.phaseMore || 0.20) });
  }
  if (st.omniMore) typedMoreRules.push({ mask: ELEM_MASK, mult: 1 + st.omniMore / 100 });
  if (unique?.has('facebreaker') && sk.tags.includes('Melee')) {
    typedMoreRules.push({ mask: TYPE_BIT.phys, mult: 1.35 });
  }
  for (const g of defs) {
    if (g.trinitySupport && highResonance(player)) {
      typedMoreRules.push({ mask: ELEM_MASK, mult: g.trinitySupport.moreElemAtHigh });
    }
    if (g.elemMore) {
      if (g.onlyPhys && brutalityBlocked) continue;
      typedMoreRules.push({ mask: TYPE_BIT[g.elemMore.elem as DamageType], mult: g.elemMore.mult });
    }
    if (g.elemMoreMap) {
      const grouped = new Map<number, number>();
      for (const [ek, mult] of Object.entries(g.elemMoreMap)) {
        if (!mult) continue;
        const m = Number(mult);
        grouped.set(m, (grouped.get(m) || 0) | TYPE_BIT[ek as DamageType]);
      }
      for (const [mult, mask] of grouped) typedMoreRules.push({ mask, mult });
    }
  }
  if (opts.forTooltip && st.elementalOverload && player.eoSkills?.[skillId] > 0) {
    typedMoreRules.push({ mask: ELEM_MASK, mult: 1.4 });
  }
  if (st.masteryFlags?.has('elem_more_12')) typedMoreRules.push({ mask: ELEM_MASK, mult: 1.12 });
  if (st.masteryFlags?.has('phys_more_15')) typedMoreRules.push({ mask: TYPE_BIT.phys, mult: 1.15 });
  if (st.masteryFlags?.has('chaos_more_14')) typedMoreRules.push({ mask: TYPE_BIT.chaos, mult: 1.14 });
  if ((st.seqMoreElem || 0) > 0) typedMoreRules.push({ mask: ELEM_MASK, mult: 1 + st.seqMoreElem / 100 });
  if ((st.seqMorePhys || 0) > 0) typedMoreRules.push({ mask: TYPE_BIT.phys, mult: 1 + st.seqMorePhys / 100 });

  const finalTypeMult: Record<DamageType, number> = { phys: 1, fire: 1, cold: 1, light: 1, chaos: 1 };
  if (opts.forTooltip) {
    for (const g of defs) {
      const pen=(g.elemPen||0)+(g.trinitySupport && highResonance(player) ? g.trinitySupport.elemPenAtHigh : 0);
      finalTypeMult.fire*=1+(pen+(g.firePen||0))/100;
      finalTypeMult.cold*=1+(pen+(g.coldPen||0))/100;
      finalTypeMult.light*=1+(pen+(g.lightPen||0))/100;
      if (g.executeMoreDmg) globalMoreMult *= 1 + (g.executeMoreDmg - 1) * 0.5;
      if (g.moreDmgVsChilled) {
        const hasCold = sk.elem === 'cold' || flat.cold > 0 || supps.includes('cold') || supps.includes('flat_cold');
        globalMoreMult *= hasCold ? g.moreDmgVsChilled : (1 + (g.moreDmgVsChilled - 1) * 0.5);
      }
      if (g.distanceScaling) {
        const avgDistMult = (g.distanceScaling.closeMult + g.distanceScaling.farMult) * 0.5 + (g.distanceScaling.farMult < 1 ? 0.15 : 0.10);
        globalMoreMult *= avgDistMult;
      }
      if (g.combustionFireResPen && (flat.fire > 0 || sk.elem === 'fire')) finalTypeMult.fire *= (1 + g.combustionFireResPen / 100);
      if (g.maimChance && flat.phys > 0) finalTypeMult.phys *= 1.15;
    }
    if (unique?.has('original_sin')) finalTypeMult.chaos *= 1.15;
    if (st.uniques?.has('drillneck') && sk.tags.includes('Bow') && ((st.seqProjPierce || 0) > 0 || defs.some(g => g.extraPierce))) {
      globalMoreMult *= 1.15;
    }
    if (st.perfectAgony) globalMoreMult *= 0.75;
    for (const g of defs) globalMoreMult *= g.hitMultiplier ?? 1;
  }
  if ((st.seqMeleeAoeDmg || 0) > 0 && (sk.kind === 'melee' || sk.tags?.includes('Melee'))) {
    globalMoreMult *= (1 + st.seqMeleeAoeDmg / 100);
  }

  const ironWill = isSpell && defs.some(g=>g.ironWill) ? Math.floor((st.str||0)/2)*0.5 : 0;
  const dmgScale = opts.dmgScale ?? 1;
  const elemPct = st.elemDmgPct || 0;
  const sharedInc = ironWill
    + (sk.dealsAreaDamage!==false && sk.tags.includes('AoE') ? gear.areaDamage||0 : 0)
    + (sk.tags.includes('Melee') ? gear.meleeDamage||0 : 0)
    + (dot!=null ? gear.treeDot||0 : 0)
    + (sk.tags.includes('Projectile') ? gear.projectileDamage || 0 : 0)
    + (sk.tags.includes('Slam') ? gear.slamDamage || 0 : 0)
    + (sk.requiredWeaponTypes?.includes('bow') ? gear.bowDamage || 0 : 0)
    + (isAttack ? st.attackIncrease || 0 : 0)
    + (isAttack ? Math.max(sk.arcaneMightPct || 0,unique?.has('crown_eyes') ? 150 : 0)*(st.spellIncrease || 0)/100 : 0)
    + (isSpell ? st.spellIncrease || 0 : 0)
    + (sk.type === 'brand' || opts.fromArcanistBrand ? st.brandDmgPct || 0 : 0)
    + (defs.some(g => g.totemKind) ? st.totemDmgPct || 0 : 0)
    + (st.dmgPct || 0);
  const perIncrease = gear.longshot || unique?.has('taming') ? {} : undefined;
  const { dmgMap, totalDmg } = scaleConvertedBuckets(buckets, {
    perIncrease,
    sharedInc,
    physInc: (isAttack?gear.attackPhys||0:0) + (st.physDmgPct || 0) + (isSpell ? gear.physSpellPct || 0 : 0),
    lightInc: (st.lightDmgPct || 0) - elemPct + (isSpell ? gear.lightSpellPct || 0 : 0),
    coldInc: (st.coldDmgPct || 0) - elemPct + (isSpell ? gear.coldSpellPct || 0 : 0),
    fireInc: (st.fireDmgPct || 0) - elemPct + (isSpell ? gear.fireSpellPct || 0 : 0),
    chaosInc: (st.chaosDmgPct || 0) + (isSpell ? gear.chaosSpellPct || 0 : 0),
    elemInc: elemPct + (isAttack ? gear.elementalAttack || 0 : 0),
    globalMoreMult,
    typedMoreRules,
    finalTypeMult,
    dmgScale,
    isSpell,
    druidicChampion: !!st.asc?.druidicChampion,
    rage: st.rage || 0,
  });

  const shares: Record<string, any> = {};
  let dominantElem = (st.keystones && st.keystones.has('avatar_fire')) ? 'fire' : sk.elem;
  let bestShare = -1;
  for (const e of ELEM_LIST) {
    shares[e] = totalDmg > 0 ? (dmgMap[e] / totalDmg) * 100 : 0;
    if (dmgMap[e] > bestShare && dmgMap[e] > 0) {
      bestShare = dmgMap[e];
      dominantElem = e;
    }
  }

  const base = scaleDmgMap(flat,opts.baseScale ?? dmgScale);
  Object.assign(dmgMap,{[AILMENT_BASE]:base});
  if (perIncrease) Object.assign(dmgMap,{[INCREASE_RATIO]:perIncrease});
  return { base, dmgMap, perIncrease, totalDmg, shares, dominantElem, appliedConversions, appliedExtras, brutalityBlocked };
}
