import { skillAtLevel } from '../data/skillLevels';
import { SKILLS } from '../data/skills';
import { ELEM_LIST } from '../data/statsMeta';
import { SUPPORT_GEMS, highResonance, supportCost, isSupportCompatible, getSupportDefs } from '../data/supports';

export { evalLinear, evalSpellFlat } from '../data/skillLevels';

export const AILMENT_BASE = Symbol('converted base damage');
export function scaleDmgMap(dmgMap, factor, baseFactor=factor) {
  if (!dmgMap) return null;
  const out: Record<string, any> = {};
  for (const e of ELEM_LIST) out[e] = (dmgMap[e] || 0) * factor;
  if (dmgMap[AILMENT_BASE]) Object.assign(out,{[AILMENT_BASE]:scaleDmgMap(dmgMap[AILMENT_BASE],baseFactor)});
  return out;
}

export function calculateSkillDamage(player, skillId, st, rawSupps: string[] = [], skLvl = 1, opts: Record<string, any> = {}) {
  const sk = opts.skill ?? (SKILLS[skillId] && skillAtLevel(SKILLS[skillId],skLvl));
  if (!sk) return null;
  const supps = (rawSupps || []).filter(gid => gid && isSupportCompatible(sk, gid, rawSupps));
  const defs = getSupportDefs(supps);
  const isSpell = !!(sk.kind === 'spell' || sk.isSpell || sk.tags?.includes('Spell'));
  const isAttack = !!(sk.kind === 'attack' || sk.tags?.includes('Attack'));
  const effectiveness = sk.addedDmgEff ?? sk.dmg;
  const roll = opts.weaponRoll ?? 0.5;
  const intrinsic = sk.baseMin != null ? sk.baseMin + roll*(sk.baseMax-sk.baseMin) : sk.baseDmg || 0;
  // Curses and proc-only spells keep their existing progression.
  const legacy = sk.addedDmgEff == null ? 1 + (skLvl-1)*0.14 : 1;
  const generic = isSpell && sk.baseMin != null ? (st.rawFlatDmg || 0)-(st.classDamage || 0) : st.rawFlatDmg ?? 10;
  const flat = { phys: 0, fire: 0, cold: 0, light: 0, chaos: 0 };
  const exclusive = skillId==='elemental_hit' ? opts.element || 'fire' : skillId==='explosive_arrow' ? 'fire' : null;
  flat[sk.convert ? 'phys' : exclusive || sk.elem] = (intrinsic + generic * effectiveness)*legacy;
  if (skillId==='forbidden_rite') flat.chaos += .12*(player?.maxHp||0)+.05*(player?.maxEs||0);
  if (skillId==='detonate_dead') flat.fire += opts.corpseBonus || 0;
  if (skillId==='double_strike') flat.phys += opts.bleedBonus || 0;
  if (isAttack && !isSpell && st.weapon) {
    // Dual wield stats store an average. Cleave uses 60% of each weapon.
    const hands = skillId==='cleave' && st.dual ? 1.2 : 1;
    for (const e of ELEM_LIST) {
      const min = st.weapon[e+'Min'] || 0;
      const max = st.weapon[e+'Max'] || 0;
      flat[e] += (min + roll * (max - min)) * effectiveness * hands;
    }
  }
  const gear = st.gear || {};
  for (const e of ELEM_LIST) {
    flat[e] += ((gear[e+'Flat'] || 0)+(gear[e+(isSpell ? 'Spell' : 'Attack')] || 0)) * effectiveness * legacy;
  }

  for (const g of defs) {
    if (g.archmage) flat.light += supportCost(sk.mana,st,defs.reduce((m,d)=>m*(d.manaCostMult||1),1),g.archmage).archmageAddedLight * effectiveness;
    if (g.iceBiteFlatPerFrenzy) flat.cold += g.iceBiteFlatPerFrenzy*(st.effFrenzy||0)*effectiveness;
    if (g.bloodthirstLifePct && player?.hp<=player?.maxHp*0.5) flat.phys += player.maxHp*g.bloodthirstLifePct/100*effectiveness;
    if (g.trauma) flat.phys += (player?.traumaSupportStacks||0)*g.trauma.flatPhysPerStack*effectiveness;
    if (g.flatElem) {
      flat[g.flatElem] += (g.flatBase + (skLvl - 1) * g.flatPerLvl) * effectiveness;
    }
  }

  if (player?.innervationT>0) flat.light += (24+7*skLvl)*effectiveness;
  const unique = st.uniques;
  const elements = ['fire','cold','light'];
  const preExtra = flat.phys + flat.fire + flat.cold + flat.light + flat.chaos;
  for (const g of defs) {
    if (g.physAsExtraChaosPct) flat.chaos += flat.phys*g.physAsExtraChaosPct/100;
    if (g.extraElem) {
      flat[g.extraElem.elem] += preExtra * (g.extraElem.pct / 100);
    }
  }
  if (unique?.has('doomfletch') && isAttack && sk.tags.includes('Bow')) {
    for (const e of elements) flat[e] += flat.phys * 0.30;
  }
  if (gear.extraElemental) for (const e of ['fire','cold','light']) flat[e] += preExtra*gear.extraElemental/300;
  if (gear.extraChaos) flat.chaos += preExtra*gear.extraChaos/100;
  if ((st.physAsExtraFire || 0) > 0 && flat.phys > 0) {
    flat.fire += flat.phys * (st.physAsExtraFire / 100);
  }
  if ((st.seqPhysExtra || 0) > 0 && flat.phys > 0) {
    const share = flat.phys * (st.seqPhysExtra / 300);
    flat.fire += share; flat.cold += share; flat.light += share;
  }
  if ((st.seqNonChaosAsChaos || 0) > 0) {
    const nonChaos = flat.phys + flat.fire + flat.cold + flat.light;
    flat.chaos += nonChaos * (st.seqNonChaosAsChaos / 100);
  }
  if ((st.shrineExtraChaosPct || 0) > 0 && preExtra > 0) {
    flat.chaos += preExtra * (st.shrineExtraChaosPct / 100);
  }

  // PoE one-way conversion pipeline: phys -> light -> cold -> fire -> chaos
  const c = st.conv || {};
  const conv: Record<string, Record<string, number>> = {
    phys:  { light: c.physToLight || 0, cold: c.physToCold || 0, fire: c.physToFire || 0 },
    light: { cold: c.lightToCold || 0,  fire: c.lightToFire || 0, chaos: c.elemToChaos || 0 },
    cold:  { fire: c.coldToFire || 0,   chaos: c.elemToChaos || 0 },
    fire:  { chaos: c.elemToChaos || 0 }
  };
  if (unique?.has('original_sin')) conv.fire.chaos = conv.cold.chaos = conv.light.chaos = 100;

  for (const gid of supps) {
    const g = SUPPORT_GEMS[gid];
    if (g && g.conv && conv[g.conv.from]) {
      conv[g.conv.from][g.conv.to] = (conv[g.conv.from][g.conv.to] || 0) + g.conv.pct;
    }
  }
  if (st.keystones && st.keystones.has('avatar_fire')) {
    conv.phys.fire  = (conv.phys.fire  || 0) + 100;
    conv.cold.fire  = (conv.cold.fire  || 0) + 100;
    conv.light.fire = (conv.light.fire || 0) + 100;
  }

  if (sk.convert) {
    const [dst,pct] = opts.cone ? ['light',100] : sk.convert;
    const other = Object.values(conv.phys).reduce((a,b)=>a+b,0);
    if (other>100-pct) for (const k in conv.phys) conv.phys[k] *= (100-pct)/other;
    conv.phys[dst] = (conv.phys[dst] || 0)+pct;
  }
  const appliedConversions = [];
  for (const src of ['phys', 'light', 'cold', 'fire']) {
    if (gear[src+'AsChaos']) flat.chaos += flat[src]*gear[src+'AsChaos']/100;
    const outs = conv[src];
    const entries = Object.entries(outs).filter(([, v]) => v > 0);
    if (!entries.length) continue;
    const totalOut = entries.reduce((s, [, v]) => s + v, 0);
    const scale = totalOut > 100 ? (100 / totalOut) : 1;
    const srcAmt = flat[src];
    let movedTotal = 0;
    for (const [dst, pct] of entries) {
      const effPct = pct * scale;
      if (effPct <= 0 || srcAmt <= 0) continue;
      const moved = srcAmt * (effPct / 100);
      flat[dst] += moved;
      movedTotal += moved;
      appliedConversions.push({ from: src, to: dst, pct: Math.round(effPct) });
    }
    flat[src] = Math.max(0, srcAmt - movedTotal);
  }

  if (exclusive) for (const e of ELEM_LIST) if (e!==exclusive) flat[e]=0;
  const dot = opts.dot ?? (skillId==='wintertide_brand' ? sk.dot : undefined) ?? (sk.type==='rf' ? .7*((player?.maxHp||0)+(player?.maxEs||0)) : sk.type==='wall' ? sk.dot : undefined);
  if (dot!=null) {
    for (const e of ELEM_LIST) flat[e] = e===sk.elem ? dot : 0;
  }
  const noElements = defs.some(g=>g.noElements) || unique?.has('starforge') || unique?.has('cold_iron');
  if (noElements) flat.fire = flat.cold = flat.light = 0;
  if (unique?.has('voidforge')) {
    if (isAttack && !unique.has('original_sin')) {
      // Average the three equally likely outcomes in previews.
      const bonus = flat.phys + (flat.phys + flat.fire + flat.cold + flat.light) * 0.35;
      if (opts.forTooltip) for (const e of elements) flat[e] += bonus / 3;
      else flat[elements[Math.floor(Math.random()*3)]] += bonus;
    }
    flat.phys = flat.chaos = 0;
  }
  if (isAttack && unique?.has('dyadian')) flat.phys = 0;
  let brutalityBlocked = false;
  if (defs.some(g => g.onlyPhys)) {
    brutalityBlocked = (flat.phys <= 0);
    flat.fire = flat.cold = flat.light = flat.chaos = 0;
  }

  // Scale converted base damage once so hits and damaging ailments share the bonus.
  if (sk.bv) {
    const blades = opts.forTooltip ? sk.bv.maxBlades : player?.bvBlades?.length ?? 0;
    for (const e of ELEM_LIST) flat[e] *= 1 + blades * sk.bv.moreDmgPerBlade;
  }
  let globalMoreMult = 1;
  if (skillId==='soul_vortex') globalMoreMult *= 1+.15*(player?.soulCharges||0);
  if (isSpell && sk.type!=='rf') globalMoreMult *= 1+(player?.rfActive ? player.rfMore || 0 : 0);
  if (dot!=null) {
    globalMoreMult *= (1+(st.dotMulti||0)/100)*(1+(st.moreDot||0)/100)*(1+(player?.crueltyPct||0)/100);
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
  if (isSpell && st.keystones && st.keystones.has('pain_attunement') && player && player.hp < player.maxHp * (st.masteryFlags?.has('life_low55') ? 0.55 : 0.35)) globalMoreMult *= 1+0.4*(st.keystoneEffect ?? 1);
  if (isSpell && (st.moreSpellDmg || 0) > 0) {
    globalMoreMult *= (1 + st.moreSpellDmg / 100);
  }
  if ((st.shrineMoreDmg || 0) > 0) {
    globalMoreMult *= (1 + st.shrineMoreDmg);
  }
  for (const g of defs) {
    if (g.fullLifeMoreDmg && player?.hp>=player?.maxHp*0.95) globalMoreMult *= g.fullLifeMoreDmg;
    if (g.esLeechPct && player?.maxEs>0) globalMoreMult *= player.es>=player.maxEs*0.95 ? g.moreDmgOnFullEs : player.esLeechT>0 ? g.moreDmgWhileEsLeech : 1;
    const intensity=g.intensify||g.pinpoint;
    if (intensity) globalMoreMult *= 1+(player?.intensityStacks||0)*intensity.moreDmgPerStack;
    if (g.moreDmgPerPowerCharge) globalMoreMult *= 1+(st.effPower||0)*g.moreDmgPerPowerCharge/100;
    if (g.moreDmgPerEnduranceCharge && sk.tags.includes('Melee')) globalMoreMult *= 1+(st.effEnd??st.effEndurance??0)*g.moreDmgPerEnduranceCharge/100;
    if (opts.forTooltip && g.minDmgMult) globalMoreMult *= (g.minDmgMult+g.maxDmgMult)/2;
    if (g.moreDmg) globalMoreMult *= g.moreDmg;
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

  const elemMoreMult = { phys: 1, fire: 1, cold: 1, light: 1, chaos: 1 };
  if ((player?.phaseMeleeT || 0) > 0 && sk.tags.includes('Melee')) elemMoreMult.phys *= 1 + (player.phaseMore || 0.20);
  if (st.omniMore) for (const e of elements) elemMoreMult[e] *= 1 + st.omniMore/100;
  if (unique?.has('facebreaker') && sk.tags.includes('Melee')) elemMoreMult.phys *= 1.35;
  for (const g of defs) {
    if (g.trinitySupport && highResonance(player)) for (const e of elements) elemMoreMult[e] *= g.trinitySupport.moreElemAtHigh;
    if (g.elemMore) {
      if (g.onlyPhys && brutalityBlocked) continue;
      elemMoreMult[g.elemMore.elem] *= g.elemMore.mult;
    }
    if (g.elemMoreMap) {
      for (const [ek, mult] of Object.entries(g.elemMoreMap)) {
        if (mult) elemMoreMult[ek] *= mult;
      }
    }
  }

  if (opts.forTooltip) {
    for (const g of defs) {
      const pen=(g.elemPen||0)+(g.trinitySupport && highResonance(player) ? g.trinitySupport.elemPenAtHigh : 0);
      elemMoreMult.fire*=1+(pen+(g.firePen||0))/100;
      elemMoreMult.cold*=1+(pen+(g.coldPen||0))/100;
      elemMoreMult.light*=1+(pen+(g.lightPen||0))/100;
      if (g.executeMoreDmg) globalMoreMult *= 1 + (g.executeMoreDmg - 1) * 0.5;
      if (g.moreDmgVsChilled) {
        const hasCold = sk.elem === 'cold' || flat.cold > 0 || supps.includes('cold') || supps.includes('flat_cold');
        globalMoreMult *= hasCold ? g.moreDmgVsChilled : (1 + (g.moreDmgVsChilled - 1) * 0.5);
      }
      if (g.distanceScaling) {
        const avgDistMult = (g.distanceScaling.closeMult + g.distanceScaling.farMult) * 0.5 + (g.distanceScaling.farMult < 1 ? 0.15 : 0.10);
        globalMoreMult *= avgDistMult;
      }
      if (g.combustionFireResPen && (flat.fire > 0 || sk.elem === 'fire')) elemMoreMult.fire *= (1 + g.combustionFireResPen / 100);
      if (g.maimChance && flat.phys > 0) elemMoreMult.phys *= 1.15;
    }
    if (unique?.has('original_sin')) elemMoreMult.chaos *= 1.15;
    if (st.uniques?.has('drillneck') && sk.tags.includes('Bow') && ((st.seqProjPierce || 0) > 0 || defs.some(g => g.extraPierce))) {
      globalMoreMult *= 1.15;
    }
  }
  if (opts.forTooltip) {
    if (st.perfectAgony) globalMoreMult *= 0.7;
    for (const g of defs) globalMoreMult *= g.hitMultiplier ?? 1;
    if (st.elementalOverload && player.eoSkills?.[skillId]>0) {
      for (const k of ['fire','cold','light']) elemMoreMult[k] *= 1.4;
    }
  }
  if (st.masteryFlags?.has('elem_more_12')) {
    elemMoreMult.fire  *= 1.12;
    elemMoreMult.cold  *= 1.12;
    elemMoreMult.light *= 1.12;
  }
  if (st.masteryFlags?.has('phys_more_15')) elemMoreMult.phys *= 1.15;
  if (st.masteryFlags?.has('chaos_more_14')) elemMoreMult.chaos *= 1.14;
  if ((st.seqMoreElem || 0) > 0) {
    const mm = 1 + st.seqMoreElem / 100;
    elemMoreMult.fire *= mm; elemMoreMult.cold *= mm; elemMoreMult.light *= mm;
  }
  if ((st.seqMorePhys || 0) > 0) elemMoreMult.phys *= (1 + st.seqMorePhys / 100);
  if ((st.seqMeleeAoeDmg || 0) > 0 && (sk.kind === 'melee' || sk.tags?.includes('Melee'))) {
    globalMoreMult *= (1 + st.seqMeleeAoeDmg / 100);
  }

  const ironWill = isSpell && defs.some(g=>g.ironWill) ? Math.floor((st.str||0)/2)*0.5 : 0;
  const dmgScale = opts.dmgScale ?? 1;
  const dmgMap: Record<string, any> = {};
  let totalDmg = 0;
  for (const e of ELEM_LIST) {
    const incPct = ironWill + (isSpell ? gear[e+'SpellPct'] || 0 : ['fire','light','cold'].includes(e) ? gear.elementalAttack || 0 : 0)
      + (sk.tags.includes('Projectile') ? gear.projectileDamage || 0 : 0)
      + (sk.tags.includes('Slam') ? gear.slamDamage || 0 : 0)
      + (sk.requiredWeaponTypes?.includes('bow') ? gear.bowDamage || 0 : 0)
      + (isAttack ? st.attackIncrease || 0 : 0)
      + (isAttack && unique?.has('crown_eyes') ? 1.5 * (st.spellIncrease || 0) : 0)
      + (isSpell ? st.spellIncrease || 0 : 0) + (sk.type === 'brand' || opts.fromArcanistBrand ? st.brandDmgPct || 0 : 0)
      + (defs.some(g => g.totemKind) ? st.totemDmgPct || 0 : 0) + (st.dmgPct || 0) + (st[e + 'DmgPct'] || 0);
    const val = flat[e] > 0 ? flat[e] * Math.max(0.05, 1 + incPct / 100) * globalMoreMult * elemMoreMult[e] * dmgScale : 0;
    const champion = st.asc?.druidicChampion && (isSpell || ['fire','cold','light'].includes(e));
    dmgMap[e] = val * (champion ? 1 + Math.floor(st.rage/2)/100 : 1);
    totalDmg += dmgMap[e];
  }

  const bonusElement = st.asc?.pyromanticPact ? 'fire' : st.season;
  const extra = bonusElement && unique?.has('original_sin') ? 'chaos' : bonusElement;
  if (!exclusive && dot==null && extra && !noElements && !defs.some(g=>g.onlyPhys)) {
    flat[extra] += Object.values(flat).reduce((a,b)=>a+b,0)*0.15;
    dmgMap[extra] += totalDmg*0.15;
    totalDmg *= 1.15;
  }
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
  return { base, dmgMap, totalDmg, shares, dominantElem, appliedConversions, brutalityBlocked };
}
