import type { ActiveCurse, Enemy, Projectile } from '../types';
import { CURSE_DEFS } from '../data/curses';
import { SKILLS } from '../data/skills';
import { runtime, state } from '../state/store';
import { effectiveSkillLevel } from '../state/gems';
import { computeSkillCastParams } from '../state/stats';
import { simulation } from './clock';
import { nearby } from './ascendancyEffects';
import { curseBoss, curseTaken, getEnemyCurseModifiers } from './curseModifiers';
import { taken } from './ailments';

export { CURSE_DEFS, getEnemyCurseModifiers };

export const markRange = 1150;
const limit = st => Math.max(1,Math.floor(st.curseLimit || 1));

export function applyCurse(e:Enemy,id:string,level:number,st,isAura=false,duration?:number) {
  const def = CURSE_DEFS[id];
  if (!def || e.dead || e.curseImmune) return false;
  const mark = def.kind==='mark';
  const scalar = curseBoss(e) ? (mark ? 1 : 0.67) : e.rarity==='rare' ? 0.85 : 1;
  const effectMult = scalar*(1+((st.curseEffectPct||0)+(mark ? st.markEffectPct||0 : 0))/100);
  const maxDuration = mark ? Infinity : duration ?? 9*(1+((st.skillDurationPct||0)+(st.curseDurationPct||0))/100);
  const list = e.curses ??= [];
  const old = list.find(c=>c.id===id);
  if (old?.isAura && !isAura) return false;
  if (!old && list.length>=limit(st) && list.every(c=>c.isAura)) return false;
  if (mark) {
    for (const other of runtime.enemies) {
      if (other!==e && other.curses?.some(c=>c.kind==='mark')) other.curses = other.curses.filter(c=>c.kind!=='mark');
    }
    const previous = list.findIndex(c=>c.kind==='mark' && c.id!==id);
    if (previous>=0) list.splice(previous,1);
  }
  const curse:ActiveCurse = {
    id,kind:def.kind,level:Math.max(1,Math.min(20,level)),effectMult,maxDuration,duration:maxDuration,
    appliedAt:old?.appliedAt ?? simulation.time,isAura,bypassHexproof:!!st.bypassHexproof
  };
  if (old) Object.assign(old,curse);
  else {
    while (list.length>=limit(st)) {
      const first = list.findIndex(c=>!c.isAura);
      if (first<0) return false;
      list.splice(first,1);
    }
    list.push(curse);
  }
  return true;
}

export function updateEnemyCurses(e:Enemy,dt:number,st?:Record<string,any>,m = getEnemyCurseModifiers(e,st)) {
  const elapsed = dt*m.ailmentDecayMult;
  if (e.debilitatedT>0) e.debilitatedT = Math.max(0,e.debilitatedT-elapsed);
  const list = e.curses;
  if (!list?.length) return;
  for (let i=list.length-1;i>=0;i--) {
    const c = list[i];
    if (c.kind==='mark') {
      if (e.dead || Math.hypot(e.x-runtime.player.x,e.y-runtime.player.y)>markRange) list.splice(i,1);
    } else {
      if (st) c.bypassHexproof = !!st.bypassHexproof;
      if ((c.duration -= c.id==='temporal_chains' ? dt : elapsed)<=1e-9) list.splice(i,1);
    }
  }
  while (st && list.length>limit(st)) {
    const first = list.findIndex(c=>!c.isAura);
    if (first<0) break;
    list.splice(first,1);
  }
}

export function equippedHexes(st):string[] {
  return state.hotbar.filter(id=>CURSE_DEFS[id]?.kind==='hex').slice(0,limit(st));
}

export function baneStats(base:number, durMult:number, count:number, st) {
  const dot = (1+(st.moreDot||0)/100)*(1+((st.dotMultiplier||0)+(st.chaosDotMulti||0)+(st.dotDamage||0))/100);
  return {dps:base*dot*(1+0.35*count),remaining:3*durMult*(1+0.5*count),hexCount:count};
}

export function castCurse(id:string,x:number,y:number,level:number,st,params,chaosDps:number) {
  const sk = SKILLS[id];
  const mark = sk.type==='mark';
  const r = sk.range*params.aoeMult;
  if (mark) {
    const p = runtime.player;
    let target:Enemy | undefined;
    let bestRank = -1, bestDistance = Infinity;
    for (const e of nearby(p,markRange,Infinity)) {
      if (e.curseImmune) continue;
      const distance = (x-e.x)**2+(y-e.y)**2;
      const rank = distance>sk.range**2 ? 0 : curseBoss(e) ? 4 : e.rarity==='rare' ? 3 : e.rarity==='magic' ? 2 : 1;
      if (rank>bestRank || (rank===bestRank && distance<bestDistance)) {
        target = e;
        bestDistance = distance;
        bestRank = rank;
      }
    }
    if (!target || !applyCurse(target,id,level,st)) return;
    runtime.effects.push({type:'sigil',x:target.x,y:target.y,r:36,color:sk.color,life:0.45,maxLife:0.45});
    return;
  }
  runtime.effects.push({type:'hexRune',x,y,r,color:sk.color,life:0.48,maxLife:0.48});
  const hexes = sk.type==='bane' ? equippedHexes(st).map(key=>{
    const links = (state.skillSupports[key]||[]).slice(0,state.skillSockets[key]||1);
    const lvl = effectiveSkillLevel(key,st,links);
    return {key,lvl,duration:9*computeSkillCastParams(key,st,links,lvl).durMult};
  }) : [];
  for (const e of nearby({x,y},r,Infinity)) {
    if (sk.type==='hex') {
      applyCurse(e,id,level,st,false,9*params.durMult);
      continue;
    }
    const capacity = limit(st)-(e.curses?.filter(c=>c.isAura).length || 0);
    const selected = e.curses?.some(c=>c.isAura)
      ? hexes.filter(h=>!e.curses.some(c=>c.isAura && c.id===h.key)).slice(0,Math.max(0,capacity))
      : hexes;
    // Reserve room for the whole Bane cast before refreshing any existing Hex.
    if (!e.curseImmune && e.curses?.length) {
      const needed = selected.filter(h=>!e.curses.some(c=>c.id===h.key)).length;
      while (needed+e.curses.length>limit(st)) {
        const first = e.curses.findIndex(c=>!c.isAura && !selected.some(h=>h.key===c.id));
        if (first<0) break;
        e.curses.splice(first,1);
      }
    }
    let count = 0;
    for (const h of selected) if (applyCurse(e,h.key,h.lvl,st,false,h.duration)) count++;
    if (!st.keystones?.has('ancestral_bond')) e.bane = baneStats(chaosDps,params.durMult,count,st);
  }
}

export function splitProjectile(pr:Projectile,e:Enemy,count:number) {
  if (!count || !pr || pr.hasSplit || pr.split) return;
  pr.hasSplit = true;
  const speed = Math.hypot(pr.vx,pr.vy) || 700;
  const targets = nearby(e,400,Infinity).filter(o=>o!==e && !pr.hitSet?.has(o.id));
  for (const other of targets.slice(0,count)) {
    const angle = Math.atan2(other.y-e.y,other.x-e.x);
    runtime.projectiles.push({...pr,x:e.x,y:e.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,
      life:Math.max(0.6,400/speed),hitSet:new Set([e.id]),hasSplit:true,returning:false,isBallLightning:false,
      canReturn:false,fork:false,chains:0,pierces:0,distTraveled:0});
  }
}

export function alchemistGround(e:Enemy,added) {
  for (const a of added) {
    if (a.type!=='ignite' && a.type!=='poison') continue;
    const fire = a.type==='ignite';
    const element = fire ? 'fire' : 'chaos';
    const dps = a.magnitude*0.4;
    const old = runtime.effects.find(f=>f.type==='markGround' && f.elem===element && f.x===e.x && f.y===e.y);
    if (old && old.dmg<=dps) { old.life=4; old.dmg=dps; continue; }
    runtime.effects.push({type:'markGround',elem:element,x:e.x,y:e.y,r:85,life:4,maxLife:4,
      color:fire ? '#f97316' : '#84cc16',dmg:dps});
  }
}

// Overlapping ground of one element only deals the strongest tick.
export function curseDotDamage(e:Enemy,dt:number,st,grounds) {
  if (!e.bane && !grounds.length) return 0;
  const m = getEnemyCurseModifiers(e,st);
  let fire = 0, chaos = 0;
  for (const zone of grounds) {
    if ((e.x-zone.x)**2+(e.y-zone.y)**2>zone.r**2) continue;
    const tick = zone.dmg*Math.min(zone.life,dt);
    if (zone.elem==='fire') fire = Math.max(fire,tick);
    else chaos = Math.max(chaos,tick);
  }
  if (e.bane) {
    chaos += e.bane.dps*Math.min(dt,e.bane.remaining/m.ailmentDecayMult);
    if ((e.bane.remaining-=dt*m.ailmentDecayMult)<=1e-9) delete e.bane;
  }
  fire *= ((e.mods?.some(v=>v.id==='elem_resistant') ? 0.6 : 1)+(e.ailments?.scorchEffect||0)+(e.ailments?.combustion||0)+m.fireResDelta/100);
  chaos *= ((e.mods?.some(v=>v.id==='toxic') ? 0.65 : 1)+m.chaosResDelta/100)*(e.wither>0 ? 1.15 : 1);
  for (const mod of e.expMods || []) {
    if (mod.danger?.drElem==='fire') fire *= 1-(mod.danger.drPct ?? 0.8);
    if (mod.danger?.drElem==='chaos') chaos *= 1-(mod.danger.drPct ?? 0.8);
  }
  return (fire+chaos)*taken(e,st.uniques?.has('yoke'))*curseTaken(e,m,'chaos',true);
}
