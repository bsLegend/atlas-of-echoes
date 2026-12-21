export const CONV_ORDER = ['phys', 'light', 'cold', 'fire', 'chaos'] as const;
export type DamageType = (typeof CONV_ORDER)[number];

export const TYPE_INDEX: Record<DamageType, number> = {
  phys: 0,
  light: 1,
  cold: 2,
  fire: 3,
  chaos: 4,
};

export const TYPE_BIT: Record<DamageType, number> = {
  phys: 1,
  light: 2,
  cold: 4,
  fire: 8,
  chaos: 16,
};

export const ELEM_MASK = TYPE_BIT.light | TYPE_BIT.cold | TYPE_BIT.fire; // 14
export const NON_CHAOS_MASK = TYPE_BIT.phys | ELEM_MASK; // 15

export type ConversionSource = 'phys' | 'light' | 'cold' | 'fire';
export type ConversionTable = Record<ConversionSource, Partial<Record<DamageType, number>>>;

export interface ConversionEntry {
  from: DamageType | 'all';
  to: DamageType;
  pct: number;
}

export interface TypedMoreRule {
  mask: number;
  mult: number;
}

export function createEmptyConvTable(): ConversionTable {
  return { phys: {}, light: {}, cold: {}, fire: {} };
}

export interface RunDamageConversionParams {
  baseFlat: Record<DamageType, number>;
  skillConv: ConversionTable;
  nonSkillConv: ConversionTable;
  extraFrom: ConversionTable;
  genericExtra?: Partial<Record<DamageType, number>>;
}

export function runDamageConversion({
  baseFlat,
  skillConv,
  nonSkillConv,
  extraFrom,
  genericExtra,
}: RunDamageConversionParams) {
  // Indexed by (elemIdx << 5) | mask, where elemIdx is current type (0..4)
  // and mask tracks every damage type the portion has ever been (1..31).
  const buckets = new Float64Array(160);
  const appliedConversions: ConversionEntry[] = [];
  const appliedExtras: ConversionEntry[] = [];

  let baseTotal = 0;
  for (let i = 0; i < 5; i++) {
    const t = CONV_ORDER[i];
    const amt = baseFlat[t] || 0;
    if (amt > 0) {
      buckets[(i << 5) | (1 << i)] = amt;
      baseTotal += amt;
    }
  }

  // Generic "Gain X% of Damage as Extra Y" applies to base flat before conversion loop
  // so gained portions inherit their original base type and flow forward through the chain.
  if (genericExtra) {
    for (let j = 0; j < 5; j++) {
      const dst = CONV_ORDER[j];
      const pct = genericExtra[dst] || 0;
      if (pct <= 0) continue;
      for (let i = 0; i < 5; i++) {
        const srcAmt = baseFlat[CONV_ORDER[i]] || 0;
        if (srcAmt <= 0) continue;
        const gained = srcAmt * (pct / 100);
        const mask = (1 << i) | (1 << j);
        buckets[(j << 5) | mask] += gained;
      }
      if (baseTotal > 0) {
        appliedExtras.push({ from: 'all', to: dst, pct: Math.round(pct) });
      }
    }
  }

  // Strict PoE 1 one-way conversion loop: phys -> light -> cold -> fire -> chaos
  for (let i = 0; i < 4; i++) {
    const src = CONV_ORDER[i] as ConversionSource;
    const sRow = skillConv[src] || {};
    const nRow = nonSkillConv[src] || {};
    const eRow = extraFrom[src] || {};

    let skillSum = 0;
    let nonSkillSum = 0;
    for (let j = i + 1; j < 5; j++) {
      const dst = CONV_ORDER[j];
      const sv = sRow[dst] || 0;
      const nv = nRow[dst] || 0;
      if (sv > 0) skillSum += sv;
      if (nv > 0) nonSkillSum += nv;
    }

    const skillScale = skillSum > 100 ? 100 / skillSum : 1;
    const remaining = Math.max(0, 100 - skillSum);
    const nonSkillScale = nonSkillSum > remaining && nonSkillSum > 0 ? remaining / nonSkillSum : 1;

    const effConv: Array<[number, number]> = [];
    const effExtra: Array<[number, number]> = [];
    for (let j = i + 1; j < 5; j++) {
      const dst = CONV_ORDER[j];
      const sv = Math.max(0, sRow[dst] || 0);
      const nv = Math.max(0, nRow[dst] || 0);
      const eff = sv * skillScale + nv * nonSkillScale;
      if (eff > 0) effConv.push([j, eff]);

      const ev = Math.max(0, eRow[dst] || 0);
      if (ev > 0) effExtra.push([j, ev]);
    }

    if (!effConv.length && !effExtra.length) continue;

    let srcTotal = 0;
    const baseOffset = i << 5;
    for (let mask = 1; mask < 32; mask++) {
      const amt = buckets[baseOffset | mask];
      if (amt <= 0) continue;
      srcTotal += amt;

      // First: "Gained as Extra" uses pre-conversion amount at stage src
      for (let k = 0; k < effExtra.length; k++) {
        const [dstIdx, pct] = effExtra[k];
        if (mask & (1 << dstIdx)) continue;
        buckets[(dstIdx << 5) | (mask | (1 << dstIdx))] += amt * (pct / 100);
      }

      // Second: "Converted to" moves portions forward, skipping any already-visited type
      if (effConv.length) {
        let eligible = 0;
        for (let k = 0; k < effConv.length; k++) {
          const [dstIdx, effPct] = effConv[k];
          if (!(mask & (1 << dstIdx))) eligible += effPct;
        }
        if (eligible > 0) {
          const loopScale = eligible > 100 ? 100 / eligible : 1;
          let movedTotal = 0;
          for (let k = 0; k < effConv.length; k++) {
            const [dstIdx, effPct] = effConv[k];
            if (mask & (1 << dstIdx)) continue;
            const moved = amt * ((effPct * loopScale) / 100);
            buckets[(dstIdx << 5) | (mask | (1 << dstIdx))] += moved;
            movedTotal += moved;
          }
          const rem = amt - movedTotal;
          buckets[baseOffset | mask] = rem <= amt * 1e-12 ? 0 : rem;
        }
      }
    }

    if (srcTotal > 0) {
      for (let k = 0; k < effConv.length; k++) {
        const [dstIdx, effPct] = effConv[k];
        appliedConversions.push({ from: src, to: CONV_ORDER[dstIdx], pct: Math.round(effPct) });
      }
      for (let k = 0; k < effExtra.length; k++) {
        const [dstIdx, pct] = effExtra[k];
        appliedExtras.push({ from: src, to: CONV_ORDER[dstIdx], pct: Math.round(pct) });
      }
    }
  }

  return { buckets, appliedConversions, appliedExtras };
}

export function zeroDamageType(buckets: Float64Array, type: DamageType) {
  const offset = TYPE_INDEX[type] << 5;
  for (let mask = 0; mask < 32; mask++) buckets[offset | mask] = 0;
}

export function sumDamageType(buckets: Float64Array, type: DamageType): number {
  const offset = TYPE_INDEX[type] << 5;
  let sum = 0;
  for (let mask = 1; mask < 32; mask++) sum += buckets[offset | mask];
  return sum;
}

export function sumBucketsByType(buckets: Float64Array): Record<DamageType, number> {
  return {
    phys: sumDamageType(buckets, 'phys'),
    fire: sumDamageType(buckets, 'fire'),
    cold: sumDamageType(buckets, 'cold'),
    light: sumDamageType(buckets, 'light'),
    chaos: sumDamageType(buckets, 'chaos'),
  };
}

export function scaleAllBuckets(buckets: Float64Array, factor: number) {
  for (let i = 0; i < buckets.length; i++) buckets[i] *= factor;
}

export function applyVoidforgeBuckets(
  buckets: Float64Array,
  forTooltip: boolean,
  randomElem?: 'fire' | 'cold' | 'light'
) {
  const saved: Array<{ srcIdx: number; mask: number; amt: number }> = [];
  for (let i = 0; i < 4; i++) {
    const offset = i << 5;
    for (let mask = 1; mask < 32; mask++) {
      const amt = buckets[offset | mask];
      if (amt > 0) saved.push({ srcIdx: i, mask, amt });
    }
  }

  const targets: ReadonlyArray<'fire' | 'cold' | 'light'> = forTooltip
    ? ['fire', 'cold', 'light']
    : [randomElem ?? (['fire', 'cold', 'light'][Math.floor(Math.random() * 3)] as 'fire' | 'cold' | 'light')];
  const weight = forTooltip ? 1 / 3 : 1;

  for (let k = 0; k < saved.length; k++) {
    const { srcIdx, mask, amt } = saved[k];
    const mult = (srcIdx === 0 ? 1.35 : 0.35) * weight;
    for (let t = 0; t < targets.length; t++) {
      const elIdx = TYPE_INDEX[targets[t]];
      buckets[(elIdx << 5) | (mask | (1 << elIdx))] += amt * mult;
    }
  }

  zeroDamageType(buckets, 'phys');
  zeroDamageType(buckets, 'chaos');
}

export interface ScaleConvertedBucketsContext {
  // Fraction of each final damage component contributed by one point of increased damage.
  perIncrease?: Partial<Record<DamageType, number>>;
  sharedInc: number;
  physInc: number;
  lightInc: number;
  coldInc: number;
  fireInc: number;
  chaosInc: number;
  elemInc: number;
  globalMoreMult: number;
  typedMoreRules: TypedMoreRule[];
  finalTypeMult: Record<DamageType, number>;
  dmgScale: number;
  isSpell: boolean;
  druidicChampion: boolean;
  rage: number;
}

export function scaleConvertedBuckets(
  buckets: Float64Array,
  ctx: ScaleConvertedBucketsContext
) {
  const {
    sharedInc,
    physInc,
    lightInc,
    coldInc,
    fireInc,
    chaosInc,
    elemInc,
    globalMoreMult,
    typedMoreRules,
    finalTypeMult,
    dmgScale,
    isSpell,
    druidicChampion,
    rage,
  } = ctx;
  const champFactor = druidicChampion ? 1 + Math.floor((rage || 0) / 2) / 100 : 1;

  const dmgMap: Record<DamageType, number> = {
    phys: 0,
    fire: 0,
    cold: 0,
    light: 0,
    chaos: 0,
  };
  let totalDmg = 0;

  for (let elemIdx = 0; elemIdx < 5; elemIdx++) {
    const e = CONV_ORDER[elemIdx];
    const offset = elemIdx << 5;
    const fMult = finalTypeMult[e] ?? 1;
    let scaledSum = 0, perIncrease = 0;

    for (let mask = 1; mask < 32; mask++) {
      const amt = buckets[offset | mask];
      if (amt <= 0) continue;

      let typeInc = 0;
      if (mask & TYPE_BIT.phys) typeInc += physInc;
      if (mask & TYPE_BIT.light) typeInc += lightInc;
      if (mask & TYPE_BIT.cold) typeInc += coldInc;
      if (mask & TYPE_BIT.fire) typeInc += fireInc;
      if (mask & TYPE_BIT.chaos) typeInc += chaosInc;
      if (mask & ELEM_MASK) typeInc += elemInc;

      let typedMore = 1;
      for (let r = 0; r < typedMoreRules.length; r++) {
        const rule = typedMoreRules[r];
        if ((mask & rule.mask) !== 0) typedMore *= rule.mult;
      }

      const cMult = druidicChampion && (isSpell || (mask & ELEM_MASK) !== 0) ? champFactor : 1;
      const scaled = amt * globalMoreMult * typedMore * fMult * cMult * dmgScale;
      scaledSum += scaled * Math.max(0.05, 1 + (sharedInc + typeInc) / 100);
      if (ctx.perIncrease) perIncrease += scaled / 100;
    }

    if (ctx.perIncrease) ctx.perIncrease[e] = scaledSum > 0 ? perIncrease / scaledSum : 0;
    dmgMap[e] = scaledSum;
    totalDmg += scaledSum;
  }

  return { dmgMap, totalDmg };
}
