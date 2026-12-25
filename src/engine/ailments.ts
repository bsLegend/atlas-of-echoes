import { SUPPORT_GEMS } from '../data/supports';
import { UNIQUE_EFFECTS } from '../data/uniqueEffects';
import { simulation } from './clock';
import { witherMultiplier, curseTaken, getEnemyCurseModifiers } from './curseModifiers';
import type { AilmentInstance, AilmentType, Enemy, EnemyAilmentState, KillExplosion, StatsMap, SupportDef } from '../types';
export type { AilmentInstance, AilmentType, EnemyAilmentState } from '../types';

export interface HitAilmentContext {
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
  cannotShock?: boolean;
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
  // Standard effects accumulate by max/count. The two strongest effects
  // must be reconstructed for Strike Twice and Heavy Snows.
  if (a.strikeTwice || a.heavySnows) start = 0;
  if (!start) {
    a.shockEffect = a.chillEffect = a.scorchEffect = a.brittleEffect = a.sapEffect = 0;
    a.poisonStacks = a.bleedStacks = a.combustion = 0;
    a.bonechill = false;
    a.killExplosion = undefined;
    a.isIgnited = a.isFrozen = false;
  }
  let secondShock = 0, secondChill = 0, strongestIgnite = 0;
  // An earlier ignite can still be the strongest one.
  for (let index = 0; index < start; index++) {
    if (a.instances[index].type==='ignite') strongestIgnite = Math.max(strongestIgnite,a.instances[index].magnitude);
  }
  for (let index = start; index < a.instances.length; index++) {
    const i = a.instances[index];
    const m = i.magnitude;
    switch (i.type) {
      case 'ignite': a.isIgnited = true; a.combustion = Math.max(a.combustion,i.combustion || 0);
        if (m>strongestIgnite) { strongestIgnite = m; a.killExplosion = i.killExplosion; }
        break;
      case 'poison': a.poisonStacks++; break;
      case 'bleed': a.bleedStacks = Math.min(a.crimsonDance ? 8 : 1, a.bleedStacks+1); break;
      case 'freeze': a.isFrozen = true; break;
      case 'shock':
        secondShock = Math.max(secondShock,Math.min(m,a.shockEffect));
        a.shockEffect = Math.max(m,a.shockEffect); break;
      case 'chill':
        if (i.bonechill) a.bonechill = true;
        secondChill = Math.max(secondChill,Math.min(m,a.chillEffect));
        a.chillEffect = Math.max(m,a.chillEffect); break;
      case 'scorch': a.scorchEffect = Math.max(m,a.scorchEffect); break;
      case 'brittle': a.brittleEffect = Math.max(m,a.brittleEffect); break;
      case 'sap': a.sapEffect = Math.max(m,a.sapEffect); break;
    }
  }
  if (a.strikeTwice) a.shockEffect = (a.shockEffect+secondShock)*0.75;
  if (a.heavySnows) a.chillEffect = Math.min(0.45,(a.chillEffect+secondChill)/2);
}

function stateFor(e: Enemy) {
  return e.ailments ??= { instances:[], lastX:e.x, lastY:e.y } as EnemyAilmentState;
}

// Keep the future strongest effects, including runners-up for Strike Twice
// and Heavy Snows even before the recipient has taken its first direct hit.
// An aura may be refreshed independently. Combustion and on-death transfers
// also need the original ignite, so compare only like-for-like ignites.
function covers(x:AilmentInstance, y:AilmentInstance) {
  return x.type===y.type && x.bonechill===y.bonechill && !x.aura && x.remaining>=y.remaining &&
    x.magnitude>=y.magnitude && x.combustion===y.combustion && x.killExplosion===y.killExplosion;
}

function storeApplications(e: Enemy, instances: AilmentInstance[], copy:boolean, rulesChanged=false) {
  const a = stateFor(e);
  const start = a.instances.length;
  const list = a.instances;
  let removed = false;
  for (const next of instances) {
    if (!e.isDummy && !next.aura && next.type!=='poison' && next.type!=='bleed') {
      const keepTwo = next.type==='shock' || next.type==='chill';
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
  intimidatedT?: number; ashCoverT?: number;
  expMods?: { danger?: { drPct?:number; drElem?:string } }[];
};

/** Which timed debuffs that raise damage over time are active, as one comparable number. */
export const takenDebuffs = (e: DotTarget) => Number(e.intimidatedT>0)+2*Number(e.ashCoverT>0);

/** Shrines and outlaw orders protect monsters from hits and damage over time alike. */
export function protection(e: { shrineBuffId?: string | null; outlawDrMult?: number }) {
  const shrine = { shrine_divine:0.25, shrine_impenetrable:0.6, shrine_massive:1/1.4 }[e.shrineBuffId] ?? 1;
  return shrine * Math.min(1,e.outlawDrMult || 1);
}

export function taken(e: DotTarget, yoke = false) {
  const a = e.ailments;
  const count = yoke && a ? elementalCount(a) + Number(!!a.poisonStacks) + Number(!!a.bleedStacks) : 0;
  return 1 + (a?.shockEffect || 0) + count*0.05 + (e.vulnerability>0 ? 0.2 : 0) + (e.intimidatedT>0 ? 0.1 : 0);
}

// coefficient, minimum, cap, seconds, non-hit default
// Weakest shock with Shaper of Storms (27038), as a fraction of damage taken.
const SHAPER_OF_STORMS_SHOCK = 0.25;
const MIN_FREEZE_SECONDS = 0.3, MAX_FREEZE_SECONDS = 3;
// Small cold hits freeze together when they land within the window.
const FREEZE_BUILD_UP_WINDOW = 1, FREEZE_BUILD_UP_COOLDOWN = 3;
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

/** Remembers the hit and returns the damage of all such hits within the window. */
function buildUpFreeze(e:Enemy, damage:number) {
  const state = e.freezeBuildUp ??= {hits:[],readyAt:0};
  const since = simulation.time-FREEZE_BUILD_UP_WINDOW+1e-9;
  state.hits = state.hits.filter(h=>h.time>since);
  state.hits.push({time:simulation.time,damage});
  return state.hits.reduce((sum,h)=>sum+h.damage,0);
}

export function applyHitAilments(ctx: HitAilmentContext) {
  const {enemy:e, base, hit, stats:s={}, supports=[], isCrit=false, random=Math.random} = ctx;
  const a = stateFor(e);
  const added: AilmentInstance[] = [];
  const mods: StatsMap = {};
  let more = 1+(ctx.crueltyPct||0)/100, overcharge = 1, combustion = 0, blocked = false, killExplosion:KillExplosion;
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
    if (g.killExplosion?.burning) killExplosion = g.killExplosion;
    blocked ||= !!g.cannotInflictElemAilments;
  }
  const stat = (k:string) => (s[k]||0)+(mods[k]||0);
  const rulesChanged = a.crimsonDance !== !!s.crimsonDance ||
    a.strikeTwice !== !!s.asc?.strikeTwice || a.heavySnows !== !!s.asc?.heavySnows;
  a.crimsonDance = !!s.crimsonDance;
  a.strikeTwice = !!s.asc?.strikeTwice;
  a.heavySnows = !!s.asc?.heavySnows;
  const duration = (type:string) => (ctx.isAttack&&s.gear?.attackAilment?2:1)*(type==='poison'&&s.masteryFlags?.has('chaos_new0')&&(e.isBoss||e.rarity==='rare'||e.isLeagueBoss)?1.3:1)*(1+(stat('ailmentDuration')+stat(type+'Duration'))/100);
  function can(type:AilmentType, guaranteed=false) {
    if (s.cannotInflict?.[type] || s['cannotInflict'+type[0].toUpperCase()+type.slice(1)]) return false;
    const chance = stat(type+'Chance') + (type === 'shock' && s.uniques?.has('call_brother')
      && (a.isFrozen || a.chillEffect > 0) ? 25 : 0);
    return guaranteed || chance>=100 || (chance>0 && random()*100<chance);
  }
  function add(type:AilmentType,magnitude:number,remaining:number) {
    magnitude *= 1-(e.ailmentResistance||0);
    if (remaining>0 && magnitude>0) added.push({type,magnitude,remaining,maxDuration:remaining,sourceCrit:isCrit,
      bonechill:type==='chill' && supports.some(g=>g.bonechill),
      combustion:type==='ignite' ? combustion/100 : 0, killExplosion:type==='ignite' ? killExplosion : undefined, aggravated:type==='bleed' && (s.aggravated || (isCrit && s.aggravateOnCrit))});
  }
  const elemental = (d:StatsMap) => (d.fire||0)+(d.cold||0)+(d.light||0);
  const total = (d:StatsMap) => elemental(d)+(d.phys||0)+(d.chaos||0);
  const t = getAilmentThreshold(e);
  const nonDamagingMult = s.uniques?.has('painseeker') ? UNIQUE_EFFECTS.painseekerDamage : 1;
  function effect(type:keyof typeof effects, damage:number, guaranteed=false) {
    if (!(damage>0 && t>0) || !can(type,guaranteed)) return;
    const [coef,min,cap,seconds] = effects[type];
    damage *= nonDamagingMult;
    let m = coef*(damage/t)**0.4*(1+(stat('nonDamagingAilmentEffect')+stat(type+'EffectMod'))/100);
    if(type==='shock'&&s.tree?.a(27038)) m=Math.max(SHAPER_OF_STORMS_SHOCK,m);
    if(type==='chill'&&s.tree?.a(40810)) m=Math.max(.1,m);
    const siphon = type==='shock' && s.siphonShock;
    if (siphon || m+1e-12>=min) add(type,Math.min(siphon ? .6 : cap,Math.max(min,m)),seconds*duration(type));
  }
  if (!blocked) {
    const shock = s.allDamageCanShock ? total(hit) : (s.elementalCanShock ? elemental(hit) : hit.light||0)+(s.physCanShock ? hit.phys||0 : 0)
      +(!s.allDamageCanShock && s.uniques?.has('voltaxic_rift') ? hit.chaos||0 : 0);
    if (!ctx.cannotShock) effect('shock',shock*overcharge,isCrit);
    effect('chill',s.allDamageCanChill ? total(hit) : hit.cold,true);
    if (s.guaranteedChill && hit.cold>0 && !added.some(i=>i.type==='chill')) add('chill',0.1,2);
    const freezing = s.keystones?.has('roiling_tempest')?0:(s.allDamageCanFreeze ? total(hit) : hit.cold)*nonDamagingMult;
    if (freezing>0 && t>0 && can('freeze',isCrit)) {
      const seconds = 6*freezing/t*duration('freeze');
      if (seconds>=MIN_FREEZE_SECONDS) add('freeze',1,Math.min(MAX_FREEZE_SECONDS,seconds));
      else {
        const total = 6*buildUpFreeze(e,freezing)/t*duration('freeze');
        if (total+1e-9>=MIN_FREEZE_SECONDS && simulation.time>=e.freezeBuildUp.readyAt) {
          add('freeze',1,Math.min(MAX_FREEZE_SECONDS,total));
          e.freezeBuildUp = {hits:[],readyAt:simulation.time+FREEZE_BUILD_UP_COOLDOWN};
        }
      }
    }
    effect('scorch',hit.fire);
    effect('brittle',hit.cold);
    effect('sap',hit.light*overcharge);
  }
  function dot(type:'ignite'|'bleed'|'poison', element:string, amount:number, rate:number, seconds:number) {
    if (!(amount>0) || !can(type,type==='ignite' && isCrit)) return;
    const crit = !isCrit || s.elementalOverload || s.uniques?.has('ungil_harmony') ? 0 : s.perfectAgony ? ((ctx.critMultiplier ?? 1.75)-1)*.5 : 0.5;
    const multi = 1+crit+(stat('dotMultiplier')+stat(element+'DotMulti')+(type==='bleed'?s.gear?.bleedMulti||0:0))/100;
    const faster = (type==='ignite'&&s.gear?.doubleIgnite?2:1)*(1+(e.curses?.length&&s.masteryFlags?.has('dot_new0')?.2:0)+(e.curses?.length&&type==='ignite'&&s.gear?.curseIgnite?.3:0)+(stat('fasterAilments')+stat('faster'+type[0].toUpperCase()+type.slice(1)))/100);
    const inc = (ctx.isAttack ? s.gear?.attackAilmentDamage||0 : 0)
      + (type==='bleed'?0:s.gear?.[type+'Damage']||0)+(ctx.stats?.targetMods?.[type+'Damage']||0)+(ctx.stats?.targetMods?.dotDamage||0)+stat('ailmentDamage')+stat('dotDamage')+stat(type+'Damage')+stat(element+'DmgPct')
      + (type==='ignite' && s.uniques?.has('taming') ? 20*elementalCount(a) : 0);
    let scale = more*(1+stat('moreDot')/100);
    if(type==='poison') scale*=1+stat('morePoisonDmg')/100;
    if(type==='poison'&&s.gear?.cursePoison&&e.curses?.length) scale*=1.35;
    if(type==='poison'&&isCrit&&s.gear?.critPoison) scale*=1.35;
    if(type==='ignite'&&s.gear?.fireIgnite&&hit.fire) scale*=1.3;
    if (s.uniques?.has('quill')) scale *= 0.70;
    if (s.squireActive) scale *= 1.25;
    if (type === 'ignite' && s.omniMore) scale *= 1 + s.omniMore/100;
    if (type==='ignite') {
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
  if (!blocked && !s.keystones?.has('bitter_frost')) dot('ignite','fire',s.allDamageCanIgnite ? total(base) : base.fire,0.9,4);
  // Blood Barbs explicitly allows spells and elemental damage to bleed.
  const barbs = s.asc?.bloodBarbs;
  if ((ctx.isAttack || (barbs && ctx.isSpell)) && !supports.some(g=>g.cannotInflictBleed)) {
    const amount = (base.phys||0)+(barbs ? elemental(base) : 0);
    dot('bleed','phys',amount,a.crimsonDance ? 0.315 : 0.7,5);
  }
  dot('poison','chaos',s.allDamageCanPoison ? total(base) : (base.phys||0)+(base.chaos||0),0.3,2);
  for (const {decay} of supports) if (decay) {
    const dps = (decay.baseDps+decay.perLvl*(ctx.skillLevel||1))*(1+(stat('chaosDmgPct')+stat('dotDamage'))/100)
      *(1+((s.dotMultiplier??s.dotMulti??0)+stat('chaosDotMulti'))/100)*(1+(ctx.crueltyPct||0)/100)*(1+stat('moreDot')/100)
      *supports.reduce((m,g)=>m*(1+(g.moreDotPct||0)/100)*(g.elemMoreMap?.chaos||1),1);
    added.push({type:'decay',magnitude:dps,remaining:decay.duration,maxDuration:decay.duration});
  }
  // Even a redundant hit can spread to neighbours with weaker ailments.
  if (added.length || rulesChanged) storeApplications(e,added,false,rulesChanged);
  return added;
}

// Split at expirations so a weaker application takes over even within a long frame.
export function tickEnemyAilments(e:DotTarget, dt:number, moving:boolean, st:StatsMap={}, chaos={res:0,more:1}) {
  const a = e.ailments;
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
    let step = stacks ? Math.min(dt,e.ruptureT) : dt, ignite = 0, poison = 0, bleed = 0, decay = 0;
    const dance = a.crimsonDance ? [] as number[] : null;
    for (const i of a.instances) {
      step = Math.min(step,i.remaining/cm.ailmentDecayMult/(i.type==='bleed' ? rate : 1));
      if (i.type==='decay') decay = Math.max(decay,i.magnitude);
      if (i.type==='ignite') ignite = Math.max(ignite,i.magnitude);
      if (i.type==='poison') poison += i.magnitude;
      if (i.type==='bleed') {
        if (dance) dance.push(i.magnitude);
        else bleed = Math.max(bleed,i.magnitude*(moving || st.gear?.movingBleed || i.aggravated ? 3 : 1));
      }
    }
    if (dance) bleed = dance.sort((x,y)=>y-x).slice(0,8).reduce((x,y)=>x+y,0);
    ignite *= (e.mods?.some(m=>m.id==='elem_resistant') ? (st.tree?.a(61355)?.7:.6) : 1)+a.scorchEffect+a.combustion+cm.fireResDelta/100;
    poison += decay;
    bleed *= 1+rupture.moreBleedPct*stacks/100;
    poison *= ((e.mods?.some(m=>m.id==='toxic') ? 0.65 : 1)+cm.chaosResDelta/100+chaos.res)*chaos.more*witherMultiplier(e);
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
