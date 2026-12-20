import { SUPPORT_GEMS } from '../data/supports';
import { witherMultiplier, curseTaken, getEnemyCurseModifiers } from './curseModifiers';
import type { AilmentInstance, AilmentType, Enemy, EnemyAilmentState, StatsMap, SupportDef } from '../types';
export type { AilmentInstance, AilmentType, EnemyAilmentState } from '../types';

export interface HitAilmentContext {
  projectileIncrease?:number;
  impales?:number;
  enemy: Enemy;
  base: StatsMap;
  hit: StatsMap;
  stats?: StatsMap;
  supports?: SupportDef[];
  skillLevel?: number;
  crueltyPct?: number;
  isCrit?: boolean;
  isAttack?: boolean;
  isSpell?: boolean;
  critMultiplier?: number;
  overload?: boolean;
  random?: () => number;
}

export function getAilmentThreshold(e: Enemy) {
  return e.maxHp * (e.isBoss || e.isLeagueBoss || e.rogueExile || e.isPinnacleBoss ? 0.35 : 1);
}

export function actionSpeed(e: Enemy, cm = getEnemyCurseModifiers(e)) {
  const speed = e.ailments?.isFrozen ? (e.isBoss || e.isLeagueBoss || e.isPinnacleBoss ? 0.3 : 0)
    : 1 - (e.ailments?.chillEffect || 0);
  return speed * cm.actionSpeedMult;
}

// A prepared tick is invalid after an application, spread or aura refresh.
const revisions = new WeakMap<EnemyAilmentState, number>();
export function ailmentRevision(a: EnemyAilmentState) { return revisions.get(a) ?? 0; }

function refresh(a: EnemyAilmentState, start = 0) {
  revisions.set(a, ailmentRevision(a) + 1);
  if (a.oathOfSummer) start = 0;
  if (!start) {
    a.shockEffect = a.chillEffect = a.scorchEffect = a.brittleEffect = a.sapEffect = 0;
    a.poisonStacks = a.bleedStacks = a.combustion = 0;
    a.bonechill = false;
    a.isIgnited = a.isFrozen = false;
  }
  let secondScorch = 0;
  for (let index = start; index < a.instances.length; index++) {
    const i = a.instances[index];
    const m = i.magnitude;
    switch (i.type) {
      case 'ignite': a.isIgnited = true; a.combustion = Math.max(a.combustion,i.combustion || 0); break;
      case 'poison': a.poisonStacks++; break;
      case 'bleed': a.bleedStacks = Math.min(a.crimsonDance ? 8 : 1, a.bleedStacks+1); break;
      case 'freeze': a.isFrozen = true; break;
      case 'shock':
        a.shockEffect = a.oathOfSpring ? Math.min(1,a.shockEffect+Math.min(.02,m)) : Math.max(m,a.shockEffect); break;
      case 'chill':
        if (i.bonechill) a.bonechill = true;
        a.chillEffect = Math.max(m,a.chillEffect); break;
      case 'scorch': secondScorch=Math.max(secondScorch,Math.min(m,a.scorchEffect)); a.scorchEffect = Math.max(m,a.scorchEffect); break;
      case 'brittle': a.brittleEffect = Math.max(m,a.brittleEffect); break;
      case 'sap': a.sapEffect = Math.max(m,a.sapEffect); break;
    }
  }
  if (a.oathOfSummer) a.scorchEffect+=secondScorch;
}

function stateFor(e: Enemy) {
  return e.ailments ??= { instances:[], lastX:e.x, lastY:e.y } as EnemyAilmentState;
}

// Compare duration and magnitude together so a weaker application can outlast a stronger one.
function covers(x:AilmentInstance, y:AilmentInstance) {
  return x.type===y.type && x.bonechill===y.bonechill && !x.aura && x.remaining>=y.remaining &&
    x.magnitude>=y.magnitude && x.combustion===y.combustion;
}

function storeApplications(e: Enemy, instances: AilmentInstance[], copy:boolean, rulesChanged=false) {
  const a = stateFor(e);
  const start = a.instances.length;
  const list = a.instances;
  let removed = false;
  for (const next of instances) {
    if (next.type==='shock' && a.oathOfSpring) {
      const shocks=list.filter(i=>i.type==='shock');
      if (shocks.length>=50) {
        const shortest=shocks.reduce((x,y)=>x.remaining<y.remaining?x:y);
        if (next.remaining<=shortest.remaining) continue;
        list.splice(list.indexOf(shortest),1);
        removed=true;
      }
    }
    if (!e.isDummy && !next.aura && next.type!=='poison' && next.type!=='bleed' && !(next.type==='shock' && a.oathOfSpring)) {
      const keepTwo = next.type==='scorch' || next.type==='ignite';
      let needed = keepTwo ? 2 : 1;
      for (const old of list) {
        if (covers(old,next)) needed--;
        if (needed===0) break;
      }
      if (!needed) continue;
      for (let j=list.length-1; j>=0; j--) {
        const old = list[j];
        if (old.aura || !covers(next,old)) continue;
        if (keepTwo && !list.some(other=>other!==old && covers(other,old))) continue;
        list.splice(j,1);
        removed = true;
      }
    }
    list.push(copy ? {...next} : next);
  }
  if (removed || rulesChanged) refresh(a);
  else if (list.length>start) refresh(a,start);
}

export function spread(e: Enemy, instances: AilmentInstance[]) {
  if (instances.length) storeApplications(e,instances,true);
}

export function elementalCount(a?: EnemyAilmentState) {
  return a ? +a.isIgnited + +a.isFrozen + Number(!!a.shockEffect) + Number(!!a.chillEffect)
    + Number(!!a.scorchEffect) + Number(!!a.sapEffect) + Number(!!a.brittleEffect) : 0;
}

export type DotTarget = Pick<Enemy, 'ailments' | 'mods'> & {
  ruptureStacks?:number; ruptureT?:number;
  wither?: number; vulnerability?: number; physDr?: number;
  expMods?: { danger?: { drPct?:number; drElem?:string } }[];
};

export function taken(e: DotTarget, yoke = false) {
  const a = e.ailments;
  const count = yoke && a ? elementalCount(a) + Number(!!a.poisonStacks) + Number(!!a.bleedStacks) : 0;
  return 1 + (a?.shockEffect || 0) + count*0.05 + (e.vulnerability>0 ? 0.2 : 0);
}

// coefficient, minimum, cap, seconds, non-hit default
const effects = {
  shock:[0.5,0.05,0.5,2,0.15], chill:[0.5,0.05,0.3,2,0.1],
  scorch:[0.5,0.02,0.3,4,0.1], brittle:[0.1,0.01,0.06,4,0.02], sap:[1/3,0.02,0.2,4,0.06]
};

export function legacyScorch(e: Enemy, st: StatsMap, nearby: boolean) {
  if (!nearby || !st.uniques.has('legacy_fury')) return;
  const a = stateFor(e);
  const magnitude = Math.min(0.3,effects.scorch[4]*(1+(st.scorchEffectMod+st.nonDamagingAilmentEffect)/100));
  const aura = a.instances.find(i=>i.aura);
  if (aura && aura.magnitude === magnitude) {
    aura.remaining = 0.1;
    revisions.set(a, ailmentRevision(a) + 1);
    return;
  }
  if (aura) { aura.remaining = 0.1; aura.magnitude = magnitude; }
  else a.instances.push({type:'scorch',magnitude,remaining:0.1,maxDuration:0.1,aura:true});
  refresh(a);
}

export function applyHitAilments(ctx: HitAilmentContext) {
  const {enemy:e, base, hit, stats:s={}, supports=[], isCrit=false, random=Math.random} = ctx;
  const a = stateFor(e);
  const added: AilmentInstance[] = [];
  const mods: StatsMap = {};
  let more = 1+(ctx.crueltyPct||0)/100, overcharge = 1, combustion = 0, blocked = false;
  for (const g of supports) {
    for (const [k,v] of Object.entries(g.ailmentStats || {})) mods[k] = (mods[k]||0)+v;
    mods.igniteChance = (mods.igniteChance||0)+(g.igniteChancePct||0);
    mods.ailmentDuration = (mods.ailmentDuration||0)+(g.ailmentDurPct||0);
    mods.nonDamagingAilmentEffect = (mods.nonDamagingAilmentEffect||0)+(g.nonDmgAilmentEffPct||0);
    mods.chillEffectMod = (mods.chillEffectMod||0)+(g.chillEffectPct||0);
    more *= (1+(g.moreDotPct||0)/100)*(1+(g.moreAilmentPct||0)/100);
    mods.fasterAilments = (mods.fasterAilments||0)+(g.ailmentFasterPct||0);
    if (isCrit) {
      mods.dotMultiplier = (mods.dotMultiplier||0)+(g.critAilmentDotMulti||0);
      more *= 1+(g.critMoreAilmentPct||0)/100;
      if (g.ruptureOnCrit) {
        e.ruptureStacks = Math.min(g.ruptureOnCrit.maxStacks,(e.ruptureStacks||0)+1);
        e.ruptureT = g.ruptureOnCrit.duration;
      }
    }
    overcharge *= g.shockDamageMultiplier || 1;
    combustion = Math.max(combustion,g.combustionFireResPen || 0);
    blocked ||= !!g.cannotInflictElemAilments;
  }
  if (e.curses?.length && s.masteryFlags?.has('curse_ailments'))
    for (const k of ['igniteChance','shockChance','freezeChance','poisonChance']) mods[k]=(mods[k]||0)+20;
  if (ctx.isSpell && s.gear?.spellPoison) mods.poisonChance=(mods.poisonChance||0)+s.gear.spellPoison;
  if (isCrit && s.masteryFlags?.has('crit_ailment')) mods.nonDamagingAilmentEffect=(mods.nonDamagingAilmentEffect||0)+50;
  if (ctx.isAttack && s.gear?.attackPoison) mods.poisonChance=(mods.poisonChance||0)+s.gear.attackPoison;
  if (ctx.isAttack && s.gear?.attackIgnite) mods.igniteChance=(mods.igniteChance||0)+s.gear.attackIgnite;
  const stat = (k:string) => (s[k]||0)+(mods[k]||0);
  const secrets = s.secretsOfSuffering;
  if (!s.asc?.oathOfWinter) a.hoarfrost=a.hoarfrostTime=0;
  const rulesChanged = a.crimsonDance !== !!s.crimsonDance ||
    a.oathOfSpring !== !!s.asc?.oathOfSpring || a.oathOfSummer !== !!s.asc?.oathOfSummer;
  a.crimsonDance = !!s.crimsonDance;
  a.oathOfSpring = !!s.asc?.oathOfSpring;
  a.oathOfSummer = !!s.asc?.oathOfSummer;
  const duration = (type:string) => 1+(stat('ailmentDuration')+stat(type+'Duration'))/100;
  function can(type:AilmentType, guaranteed=false) {
    if (s.perfectAgony && !isCrit) return false;
    if (s.cannotInflict?.[type] || s['cannotInflict'+type[0].toUpperCase()+type.slice(1)]) return false;
    const chance = (type==='freeze' && a.chillEffect?s.gear?.chillFreeze||0:0)+stat(type+'Chance') + (type === 'shock' && s.uniques?.has('call_brother')
      && (a.isFrozen || a.chillEffect > 0) ? 25 : 0);
    return guaranteed || (s.gear?.unbound && ['freeze','shock','ignite'].includes(type)) || chance>=100 || (chance>0 && random()*100<chance);
  }
  function add(type:AilmentType,magnitude:number,remaining:number) {
    magnitude *= 1-(e.ailmentResistance||0);
    if (remaining>0 && magnitude>0) added.push({type,magnitude,remaining,maxDuration:remaining,sourceCrit:isCrit,
      bonechill:type==='chill' && supports.some(g=>g.bonechill),
      combustion:type==='ignite' ? combustion/100 : 0, aggravated:type==='bleed' && (s.asc?.jaggedTechnique || s.aggravated || (isCrit && s.aggravateOnCrit))});
  }
  const elemental = (d:StatsMap) => (d.fire||0)+(d.cold||0)+(d.light||0);
  const total = (d:StatsMap) => elemental(d)+(d.phys||0)+(d.chaos||0);
  const t = getAilmentThreshold(e);
  function effect(type:keyof typeof effects, damage:number, guaranteed:boolean) {
    if (!(damage>0 && t>0) || !can(type,guaranteed)) return;
    const [coef,threshold,maximum,seconds] = effects[type];
    const cap = type==='shock'?maximum+(s.gear?.shockCap||0)/100:type==='chill' && s.asc?.shaperOfWinter ? .4 : maximum;
    const min = type==='shock' && s.asc?.oathOfSpring ? .02 : threshold;
    const m = coef*(damage/t)**0.4*(1+(stat('nonDamagingAilmentEffect')+stat(type+'EffectMod'))/100);
    const siphon = type==='shock' && s.siphonShock;
    if (type==='chill' && s.masteryFlags?.has('chill_floor')) return add(type,Math.min(cap,Math.max(.1,m)),seconds*duration(type));
    if (type==='shock' && s.asc?.shaperOfStorms) return add(type,Math.min(cap,Math.max(.25,m)),seconds*duration(type));
    if (siphon || m+1e-12>=min) add(type,Math.min(siphon ? .6 : cap,Math.max(min,m)),seconds*duration(type));
  }
  if (!blocked) {
    if (!secrets) {
      const shock = s.allDamageCanShock ? total(hit) : (s.elementalCanShock ? elemental(hit) : hit.light||0)+(s.physCanShock ? hit.phys||0 : 0);
      effect('shock',shock*overcharge,isCrit);
      effect('chill',s.allDamageCanChill ? total(hit) : hit.cold,true);
      if (s.guaranteedChill && hit.cold>0 && !added.some(i=>i.type==='chill')) add('chill',0.1,2);
      const freezing = s.allDamageCanFreeze ? total(hit) : hit.cold;
      if (freezing>0 && t>0 && can('freeze',isCrit)) {
        const seconds=6*freezing/t*(duration('freeze')+.2*(a.hoarfrost||0));
        if (seconds>=.3) {
          add('freeze',1,Math.max(s.asc?.oathOfWinter?2:0,Math.min(3,seconds)));
          a.hoarfrost=a.hoarfrostTime=0;
        } else if (s.asc?.oathOfWinter) {
          a.hoarfrost=(a.hoarfrost||0)+1;
          a.hoarfrostTime=10;
        }
      }
    }
    const summer=s.asc?.oathOfSummer && !secrets && can('ignite',isCrit && !s.masteryFlags?.has('no_auto_ignite'));
    effect('scorch',hit.fire,summer || (secrets && isCrit));
    effect('brittle',hit.cold,secrets && isCrit);
    effect('sap',hit.light*overcharge,secrets && isCrit);
  }
  function dot(type:'ignite'|'bleed'|'poison', element:string, amount:number, rate:number, seconds:number) {
    if (!(amount>0) || !can(type,type==='ignite' && isCrit && !s.masteryFlags?.has('no_auto_ignite'))) return;
    const crit = !isCrit || s.elementalOverload ? 0 : s.perfectAgony ? (ctx.critMultiplier ?? 1.75)-1 : 0.5;
    const conditionalMulti=(type==='poison' && isCrit?s.gear?.criticalPoison||0:0)
      +(type==='poison' && ctx.isSpell?s.gear?.spellPoison||0:0)
      +(type==='bleed'?6*(ctx.impales||0):0)
      +(type==='poison' && a.bleedStacks && s.masteryFlags?.has('bleed_poison')?12:0)
      +(ctx.isAttack && element==='fire'?s.gear?.attackFireDot||0:0)
      +(type==='bleed'?(s.effEnd||0)*(s.gear?.endBleedMulti||0):0)
      +(isCrit && !s.elementalOverload?s.gear?.critDotMulti||0:0);
    const multi = s.perfectAgony ? 1+crit : 1+crit+(conditionalMulti+stat('dotMultiplier')+stat(element+'DotMulti')+(s.gear?.[type+'Multi']||0))/100;
    const faster = 1+(stat('fasterAilments')+stat('faster'+type[0].toUpperCase()+type.slice(1)))/100;
    const conditional=(ctx.projectileIncrease||0)+(type==='poison'?s.gear?.poisonDamage||0:0)+(e.curses?.some(c=>c.kind==='mark')?s.gear?.markedDamage||0:0);
    const inc = conditional+(type==='poison' && !a.poisonStacks && s.masteryFlags?.has('first_poison')?300:0)+(ctx.isAttack?s.gear?.attackAilment||0:0)+(ctx.isAttack && s.gear?.bowEquipped?s.gear.bowDot||0:0)+stat('ailmentDamage')+stat('dotDamage')+stat(type+'Damage')+stat(element+'DmgPct')
      + (type==='ignite' && s.uniques?.has('taming') ? 20*elementalCount(a) : 0);
    let scale = more*(1+stat('moreDot')/100)*(s.gear?.treeMore||1);
    if (s.masteryFlags?.has('five_poison') && a.poisonStacks>=5) scale*=1.08;
    if (s.masteryFlags?.has('low_more') && e.hp<=e.maxHp*.5) scale*=1.1;
    if (s.gear?.axeMaster && e.hp<=e.maxHp*.5) scale*=1.3;
    if (type==='poison' && s.asc?.masterToxicist && s.flaskActive && random()<.2) scale*=2;
    if (type==='poison' && s.asc?.toxicDelivery && isCrit) scale*=1.2;
    if (type==='ignite' && s.keystones?.has('voracious_flame')) { seconds=1; scale*=.75; }
    if (s.uniques?.has('quill')) scale *= 0.70;
    if (s.squireActive) scale *= 1.25;
    if (type === 'ignite' && s.omniMore) scale *= 1 + s.omniMore/100;
    if (type==='ignite') {
      if (s.gear?.unbound) scale*=2;
      if (s.masteryFlags?.has('elem_more_12')) scale *= 1.12;
      scale *= 1+stat('seqMoreElem')/100;
    } else if (type==='bleed') {
      if (s.masteryFlags?.has('phys_more_15')) scale *= 1.15;
      scale *= 1+stat('seqMorePhys')/100;
    } else if (s.masteryFlags?.has('chaos_more_14')) scale *= 1.14;
    if (type==='ignite' && ctx.overload) scale *= 1.4;
    for (const g of supports) {
      const specific = type==='ignite' ? g.moreBurnDotPct : type==='poison' ? g.morePoisonPct : g.moreBleedPct;
      scale *= 1+(specific||0)/100;
      if (g.elemMore?.elem===element && !(type==='bleed' && g.moreBleedPct)) scale *= g.elemMore.mult;
      scale *= g.elemMoreMap?.[element] || 1;
    }
    add(type,amount*rate*(1+inc/100)*scale*multi*faster,seconds*duration(type)/faster);
  }
  if (!blocked && !secrets && !s.asc?.oathOfSummer) dot('ignite','fire',s.allDamageCanIgnite ? total(base) : base.fire,0.9,4);
  if (ctx.isAttack && !supports.some(g=>g.cannotInflictBleed)) {
    const amount = base.phys||0;
    dot('bleed','phys',amount,a.crimsonDance ? 0.35 : 0.7,5);
  }
  dot('poison','chaos',s.allDamageCanPoison ? total(base) : (base.phys||0)+(base.chaos||0),0.3,2);
  for (const {decay} of supports) if (decay) {
    const dps = (decay.baseDps+decay.perLvl*(ctx.skillLevel||1))*(1+(stat('chaosDmgPct')+stat('dotDamage'))/100)
      *(1+((s.dotMultiplier??s.dotMulti??0)+stat('chaosDotMulti'))/100)*(1+(ctx.crueltyPct||0)/100)
      *supports.reduce((m,g)=>m*(1+(g.moreDotPct||0)/100)*(g.elemMoreMap?.chaos||1),1);
    added.push({type:'decay',magnitude:dps,remaining:decay.duration,maxDuration:decay.duration});
  }
  // Even a redundant hit can spread to neighbours with weaker ailments.
  if (added.length || rulesChanged) storeApplications(e,added,false,rulesChanged);
  return added;
}

// Split at expirations so a weaker application takes over even within a long frame.
export function tickEnemyAilments(e:DotTarget, dt:number, moving:boolean, st:StatsMap={}, fireMultiplier?:number) {
  const a = e.ailments;
  if (a?.hoarfrostTime>0 && (a.hoarfrostTime-=dt)<=0) a.hoarfrost=0;
  if (!a?.instances.length) {
    if (e.ruptureT>0 && (e.ruptureT-=dt)<=0) e.ruptureStacks=0;
    return 0;
  }
  const cm = getEnemyCurseModifiers(e,st);
  let damage = 0;
  while (dt>0 && a.instances.length) {
    const stacks = e.ruptureT>0 ? e.ruptureStacks||0 : 0;
    const rupture=SUPPORT_GEMS.rupture.ruptureOnCrit;
    const rate = 1+rupture.fasterPct*stacks/100;
    let step = stacks ? Math.min(dt,e.ruptureT) : dt, ignite = 0, secondIgnite=0, poison = 0, bleed = 0, decay = 0;
    const dance = a.crimsonDance ? [] as number[] : null;
    for (const i of a.instances) {
      step = Math.min(step,i.remaining/cm.ailmentDecayMult/(i.type==='bleed' ? rate : 1));
      if (i.type==='decay') decay = Math.max(decay,i.magnitude);
      if (i.type==='ignite') {
        secondIgnite=Math.max(secondIgnite,Math.min(ignite,i.magnitude));
        ignite=Math.max(ignite,i.magnitude);
      }
      if (i.type==='poison') poison += i.magnitude;
      if (i.type==='bleed') {
        if (dance) dance.push(i.magnitude);
        else bleed = Math.max(bleed,i.magnitude*(moving || i.aggravated ? 3 : 1));
      }
    }
    if (dance) bleed = dance.sort((x,y)=>y-x).slice(0,8).reduce((x,y)=>x+y,0);
    if (st.keystones?.has('voracious_flame')) ignite+=secondIgnite;
    ignite *= fireMultiplier ?? ((e.mods?.some(m=>m.id==='elem_resistant') ? 0.6 : 1)+a.scorchEffect+a.combustion+cm.fireResDelta/100);
    poison += decay;
    bleed *= 1+rupture.moreBleedPct*stacks/100;
    poison *= ((e.mods?.some(m=>m.id==='toxic') ? 0.65 : 1)+cm.chaosResDelta/100+(a.poisonStacks?st.gear?.poisonRes||0:0)/100)*witherMultiplier(e,st);
    bleed *= (1-((e.physDr||0)-cm.physDrDelta)/100)*curseTaken(e,cm,'phys',true);
    ignite *= curseTaken(e,cm,'fire',true);
    poison *= curseTaken(e,cm,'chaos',true);
    for (const mod of e.expMods || []) {
      const mult = 1-(mod.danger?.drPct ?? 0.8);
      if (mod.danger?.drElem==='fire') ignite *= mult;
      if (mod.danger?.drElem==='chaos') poison *= mult;
      if (mod.danger?.drElem==='phys') bleed *= mult;
    }
    damage += (ignite+poison+bleed)*step*taken(e,st.uniques?.has('yoke'));
    dt -= step;
    if (stacks && (e.ruptureT-=step)<=1e-10) e.ruptureStacks=e.ruptureT=0;
    let kept = 0;
    for (const i of a.instances) if ((i.remaining-=step*cm.ailmentDecayMult*(i.type==='bleed' ? rate : 1))>1e-10) a.instances[kept++] = i;
    if (kept!==a.instances.length) {
      a.instances.length = kept;
      refresh(a);
    }
  }
  return damage;
}
