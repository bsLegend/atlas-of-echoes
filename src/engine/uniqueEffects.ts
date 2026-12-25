import { UNIQUE_EFFECTS as FX, UNIQUE_SKILLS, UNIQUE_SKILL_LEVEL } from '../data/uniqueEffects';
import { runtime } from '../state/store';
import { computeSkillDamageBreakdown } from '../state/stats';
import { alternatingForm, gloriousMadness } from '../state/uniqueModifiers';
import { state } from '../state/store';
import { spread, type AilmentInstance } from './ailments';
import { nearby } from './ascendancyEffects';
import { simulation } from './clock';
import { damagePlayer } from './combat';
import { heal, mark, recent } from './passiveEvents';
import { hitEnemiesInRadius } from './spatial';

type Point = {x:number;y:number};

// Unique skills hit as triggered effects without a source skill, so they cannot set off
// Cast on Critical Strike, combos or other unique triggers.
export function castUniqueSkill(id:keyof typeof UNIQUE_SKILLS, at:Point, st, opts:Record<string,any>={}, seconds=1) {
  const skill:import('../types').SkillDef = UNIQUE_SKILLS[id];
  const {totalDmg,dmgMap} = computeSkillDamageBreakdown(id,st,[],UNIQUE_SKILL_LEVEL,{skill,weaponRoll:Math.random()});
  const r = skill.range*Math.sqrt(Math.max(0.25,1+(st.aoe||0)/100));
  if (skill.dot) hitEnemiesInRadius(at.x,at.y,r,totalDmg*seconds,skill.elem,[],null,false,true,null,{isDot:true,...opts});
  else {
    runtime.effects.push({mine:true,type:'nova',x:at.x,y:at.y,r,life:.24,maxLife:.24,color:skill.color});
    hitEnemiesInRadius(at.x,at.y,r,totalDmg,skill.elem,[],null,false,true,dmgMap,opts);
  }
}

function due(id:string, interval:number) {
  const deadlines = runtime.player.uniqueCooldowns ??= {};
  const last = deadlines[id] || 0, now = simulation.time;
  if (now+1e-9<last) return false;
  // Keep the cadence when a tick falls just after the deadline.
  deadlines[id] = (now-last<interval ? last : now)+interval;
  return true;
}

/** More damage from hits that depends on the distance between the source and the enemy. */
export function uniqueHitMultiplier(st, bow:boolean, distance:number) {
  let more = 1;
  if (bow && distance<=FX.chinSolRange && st.uniques.has('chin_sol')) more *= FX.chinSolMore;
  if (distance<=FX.closeRange && st.uniques.has('arborix') && !alternatingForm()) more *= FX.closeMore;
  return more;
}

/** Debuffs that your hits leave on the enemy. */
export function applyUniqueHit(st, e, added:AilmentInstance[]) {
  const has = (fx:string) => st.uniques.has(fx);
  const inflicted = (type:string) => added.some(i=>i.type===type);
  if (has('belt_deceiver') && Math.hypot(e.x-runtime.player.x,e.y-runtime.player.y)<=FX.intimidateRadius) {
    e.intimidatedT = FX.intimidateSeconds;
  }
  if (has('xoph_blood') || has('polaric_dev') && inflicted('ignite')) e.ashCoverT = FX.coverSeconds;
  if (has('polaric_dev') && inflicted('freeze')) e.frostCoverT = FX.coverSeconds;
}

export function onUniqueKill(st, e) {
  const p = runtime.player, has = (fx:string) => st.uniques.has(fx);
  if (has('kitava_feast')) heal(p,FX.kitavaLife);
  if (has('bino_knife') && e.ailments?.poisonStacks) {
    const strongest = e.ailments.instances.filter(i=>i.type==='poison').reduce((a,b)=>b.magnitude>a.magnitude ? b : a);
    for (const other of nearby(e,160)) if (other!==e && !other.dead) spread(other,[strongest]);
    heal(p,FX.binoLife);
  }
}

/** Reactions to a hit that was neither dodged, evaded nor blocked. */
export function onUniqueDamageTaken(st) {
  const p = runtime.player;
  if (st.uniques.has('daresso_def') && p.charges?.end>0) {
    p.charges.end = p.charges.endT = 0;
    mark('uniqueOnslaught',5);
  }
}

/** Damage over time that uniques deal to their wearer, in percent of maximum life per second. */
function selfDamage(st, dt:number) {
  const p = runtime.player, has = (fx:string) => st.uniques.has(fx);
  const burn = (pct:number, dmgType:string, source:string) => {
    if (pct>0 && p.hp>0 && runtime.mode==='map') damagePlayer(p.maxHp*pct/100*dt,true,{dmgType,source});
  };
  if (has('beacon_madness')) burn(FX.madnessLifeTaken*gloriousMadness(),'chaos','Glorious Madness');
}

export function tickUniqueEffects(st, dt=0) {
  const p = runtime.player;
  if (p.hp<=0) return;
  const has = (fx:string) => st.uniques.has(fx);
  if (dt) {
    const map = runtime.grid;
    selfDamage(st,dt);
    // Dying leaves the map.
    if (p.hp<=0 || runtime.grid!==map) return;
    if (has('shav_rev') && state.equipped.ring2?.fx==='shav_rev' && !state.equipped.ring2.bricked && !st.noEsRegen) p.es = Math.min(p.maxEs,p.es+FX.shavRegen*dt);
    if (has('mahuxotl') && p.maxEs>0) {
      if (p.es>=p.maxEs) mark('everlastingSacrifice',FX.sacrificeSeconds);
      p.es = Math.max(0,p.es-p.maxEs*FX.ambitionEsLoss/100*dt);
    }
  }
  if (has('belt_deceiver') || has('impresence')) {
    for (const e of nearby(p,FX.intimidateRadius,Infinity)) {
      if (has('belt_deceiver')) e.intimidatedT = Math.max(e.intimidatedT||0,.2);
      if (has('impresence')) e.malignantMadness = Math.max(e.malignantMadness||0,.2);
    }
  }
  if (has('devouring_diadem') && recent('kill',4) && due('devouring_diadem',FX.feastInterval)) {
    heal(p,FX.feastRecovery);
    p.mp = Math.min(Math.max(p.mp,st.effectiveMaxMp),p.mp+p.maxMp*FX.feastRecovery/100);
  }
  if (st.uniques.has('death_oath') && due('death_oath',FX.deathAuraInterval)) {
    castUniqueSkill('death_aura',p,st,{},FX.deathAuraInterval);
  }
}
