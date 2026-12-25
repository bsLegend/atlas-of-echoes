import { mark as markPassive } from './passiveEvents';
import { SUPPORT_GEMS, isSupportCompatible } from '../data/supports';
import { applyDamage } from './combat';
import type { CursedGroundZone, ActiveCurse, Enemy, Projectile } from '../types';
import { CURSE_BLASTS, CURSE_DEFS } from '../data/curses';
import { UNIQUE_EFFECTS } from '../data/uniqueEffects';
import { SKILLS } from '../data/skills';
import { runtime, state } from '../state/store';
import { effectiveSkillLevel } from '../state/gems';
import { computeSkillCastParams, computeSkillDamageBreakdown, getPlayerStats, spellsDisabled } from '../state/stats';
import { simulation } from './clock';
import { nearby, nearbyTargets } from './ascendancyEffects';
import { bulk } from './spatial';
import { witherMultiplier, curseBoss, curseTaken, getEnemyCurseModifiers } from './curseModifiers';
import { taken } from './ailments';
import { chaosBonuses } from './passiveCombat';

export { CURSE_DEFS, getEnemyCurseModifiers };

export const markRange = 1150;
const limit = st => Math.max(1,Math.floor(st.curseLimit || 1));

function equippedLinks(id:string) {
  const links = (state.skillSupports[id] || []).slice(0,state.skillSockets[id] || 1);
  return links.filter(k=>isSupportCompatible(SKILLS[id],k,links));
}

export function passiveCurse(id:string, links:string[]) {
  return CURSE_DEFS[id] && links.some(k=>SUPPORT_GEMS[k]?.curseMultiplier && isSupportCompatible(SKILLS[id],k,links));
}

export function curseEffect(id:string,links:string[],st) {
  const awakened = links.includes('awakened_blasphemy') &&
    state.equippedGems[id]?.supports.some(g=>g?.gemId==='awakened_blasphemy' && g.level===5);
  const increase = (st.curseEffectPct||0)+(CURSE_DEFS[id]?.kind==='mark' ? st.markEffectPct||0 : 0)+(awakened ? 10 : 0);
  return (1+increase/100)*links.reduce((n,k)=>n*(SUPPORT_GEMS[k]?.curseMultiplier || 1),1);
}

function removeCurse(e:Enemy,index:number) {
  const [c] = e.curses.splice(index,1);
  if (c.impendingDoom) doomBlast(e,c);
}

export function applyCurse(e:Enemy,id:string,level:number,st,isAura=false,duration?:number,links:string[]=[],ground?:CursedGroundZone) {
  const def = CURSE_DEFS[id];
  if (!def || e.dead || e.curseImmune) return false;
  const mark = def.kind==='mark';
  const scalar = curseBoss(e) ? (mark || st.tree?.a(5502) ? 1 : 0.67) : e.rarity==='rare' ? 0.85 : 1;
  const effectMult = scalar*(st.tree?.has(43988)?.8:1)*(curseEffect(id,links,st)+(curseBoss(e)?(st.tree?.rules.boss?.curseEffectPct||0)/100:0));
  const maxDuration = mark || st.tree?.has(43988) ? Infinity : duration ?? 9*(1+((st.skillDurationPct||0)+(st.curseDurationPct||0))/100);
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
    appliedAt:old?.appliedAt ?? simulation.time,isAura,links,ground,
    bypassHexproof:!!st.bypassHexproof || links.includes('hexpass'),
    impendingDoom:links.includes('impending_doom'),
    hexBloomRadius:st.tree?.has(15400)?150:links.includes('hex_bloom') ? 165*computeSkillCastParams(id,st,links,level).aoeMult : 0,
    linger:isAura && links.length ? 0.2 : undefined,
    eldritchTimer:links.includes('eldritch_blasphemy') ? old?.eldritchTimer || 0 : undefined
  };
  if (old) Object.assign(old,curse);
  else {
    while (list.length>=limit(st)) {
      const first = list.findIndex(c=>!c.isAura);
      if (first<0) return false;
      removeCurse(e,first);
      if (e.dead) return false;
    }
    list.push(curse);
  }
  markPassive('curse');
  if(st.tree?.has(39986)) for(const i of e.ailments?.instances||[]) if(['ignite','poison','bleed'].includes(i.type)) i.remaining=i.maxDuration;
  return true;
}

export function updateEnemyCurses(e:Enemy,dt:number,st?:Record<string,any>,m = getEnemyCurseModifiers(e,st)) {
  const elapsed = dt*m.ailmentDecayMult;
  if (e.withered?.length) e.withered = e.withered.map(t=>t-elapsed).filter(t=>t>1e-9);
  if (e.malignantMadness>0) e.malignantMadness = Math.max(0,e.malignantMadness-dt);
  if (e.debilitatedT>0) e.debilitatedT = Math.max(0,e.debilitatedT-elapsed);
  const list = e.curses;
  if (!list?.length) return;
  for (let i=list.length-1;i>=0;i--) {
    const c = list[i];
    if (!c) continue;
    if (c.kind==='mark') {
      if (e.dead || Math.hypot(e.x-runtime.player.x,e.y-runtime.player.y)>markRange) list.splice(i,1);
    } else {
      if (st) c.bypassHexproof = !!st.bypassHexproof || !!c.links?.includes('hexpass');
      if (c.linger!=null) {
        const inside = st?.activeAuras?.has(c.id) && Math.hypot(e.x-runtime.player.x,e.y-runtime.player.y)<=c.auraRadius;
        if (inside) {
          c.linger = 0.2;
          if (c.eldritchTimer!=null && (!e.hexproof || c.bypassHexproof)) {
            c.eldritchTimer += dt;
            if (c.eldritchTimer>=5-1e-9) e.malignantMadness = 1;
          }
        } else {
          if (c.eldritchTimer!=null) c.eldritchTimer = 0;
          if ((c.linger-=dt)<=1e-9) removeCurse(e,i);
        }
        continue;
      }
      if (c.ground && (!runtime.cursedGrounds.includes(c.ground) || Math.hypot(e.x-c.ground.x,e.y-c.ground.y)>c.ground.radius)) {
        removeCurse(e,i);
        continue;
      }
      if ((c.duration -= c.id==='temporal_chains' ? dt : elapsed)<=1e-9) removeCurse(e,i);
    }
  }
  while (st && list.length>limit(st)) {
    const first = list.findIndex(c=>!c.isAura);
    if (first<0) break;
    removeCurse(e,first);
    if (e.dead) return;
  }
}

const isHitTrigger = (key:string)=>key==='hextouch' || key==='awakened_hextouch' || key==='mark_on_hit';

export function triggerHitCurses(e:Enemy,st) {
  if (e.curseImmune || spellsDisabled(st)) return;
  for (const id of state.hotbar) {
    if (!CURSE_DEFS[id] || !state.skillSupports[id]?.some(isHitTrigger)) continue;
    const mark = CURSE_DEFS[id].kind==='mark';
    if (mark ? runtime.markCooldown>1e-9 || !(e.rarity==='rare' || curseBoss(e))
      : simulation.time<(e.hextouchReady?.[id] || 0)) continue;
    const links = equippedLinks(id);
    if (!links.some(isHitTrigger)) continue;
    const level = effectiveSkillLevel(id,st,links);
    const params = computeSkillCastParams(id,st,links,level);
    if (mark) {
      const resource = st.skillsCostEs ? 'es' : st.manaless ? 'hp' : 'mp';
      if (runtime.player[resource]<params.manaCost+Number(resource==='hp') || !applyCurse(e,id,level,st,false,Infinity,links)) continue;
      runtime.player[resource] -= params.manaCost;
      runtime.markCooldown = 4/(st.cdrMult || 1);
    } else {
      (e.hextouchReady ??= {})[id] = simulation.time+0.25;
      if (!createGround(id,e.x,e.y,level,st,params)) applyCurse(e,id,level,st,false,9*params.durMult,links);
    }
  }
}

function doomBlast(e:Enemy,c:ActiveCurse) {
  if (!runtime.doomBlastCharges) return;
  runtime.doomBlastCharges--;
  curseBlast('doom_blast',e,c.level,c.links);
}

export function curseBlast(id:string,at,level:number,links:string[]) {
  const skill = CURSE_BLASTS[id];
  const st = getPlayerStats();
  const {totalDmg,dmgMap} = computeSkillDamageBreakdown(id,st,links,level,{skill});
  const r = skill.range*Math.sqrt(Math.max(0.25,1+(st.aoe || 0)/100));
  runtime.effects.push({mine:true,type:'hexRune',x:at.x,y:at.y,r,color:skill.color,life:0.32,maxLife:0.32});
  for (const target of nearbyTargets(at,r,Infinity)) {
    applyDamage(target,totalDmg,'chaos',links,id,false,true,dmgMap,{curseBlast:true});
  }
}

// Marks can only have one target. Aura and ground curses stay bound to their source.
export function spreadShatterCurses(e:Enemy,st) {
  if (!e.curses?.length || !st.uniques.has('asphyxia_wrath')) return;
  const targets = nearby(e,UNIQUE_EFFECTS.shatterCurseRadius,Infinity);
  for (const c of e.curses) {
    if (c.isAura || c.ground || (c.kind==='mark' && !e.dead)) continue;
    for (const other of targets) {
      if (other===e || other.dead) continue;
      const applied = applyCurse(other,c.id,c.level,st,false,c.duration,c.links);
      if (applied && c.kind==='mark') break;
    }
  }
}

export function endDeathCurses(e:Enemy,st) {
  const list = e.curses;
  e.curses = [];
  for (const c of list) {
    if (c.hexBloomRadius) {
      for (const other of nearby(e,c.hexBloomRadius,Infinity)) {
        if (other!==e) applyCurse(other,c.id,c.level,st,false,Math.max(2.5,c.duration),c.links);
      }
    }
    if (c.impendingDoom) doomBlast(e,c);
  }
}

function coverGround(z:CursedGroundZone,st) {
  for (const e of nearby(z,z.radius,Infinity)) {
    if (!e.curses?.some(c=>c.ground===z)) applyCurse(e,z.curseId,z.level,st,false,Infinity,z.links,z);
  }
}

function createGround(id:string,x:number,y:number,level:number,st,params) {
  const links:string[] = params.supps;
  const toad = links.includes('hextoad');
  if (!toad && !links.includes('cursed_ground')) return false;
  const previous = runtime.cursedGrounds.find(z=>z.curseId===id);
  if (previous) {
    runtime.cursedGrounds.splice(runtime.cursedGrounds.indexOf(previous),1);
    for (const e of nearby(previous,previous.radius,Infinity)) {
      const i = e.curses?.findIndex(c=>c.ground===previous);
      if (i>=0) removeCurse(e,i);
    }
    runtime.effects = runtime.effects.filter(f=>f.zone!==previous);
  }
  const duration = (toad ? 12 : 10)*params.durMult;
  const z = {curseId:id,x,y,level,links,radius:SKILLS[id].range*params.aoeMult,duration,maxDuration:duration,
    toadTimer:toad ? previous?.toadTimer ?? 0.9 : undefined};
  runtime.cursedGrounds.push(z);
  runtime.effects.push({mine:true,type:'curseZone',zone:z,x,y,r:z.radius,life:duration,maxLife:duration,color:SKILLS[id].color});
  coverGround(z,st);
  return true;
}

export function updateCurseSupports(dt:number,st) {
  runtime.markCooldown = Math.max(0,runtime.markCooldown-dt);
  if (runtime.doomBlastCharges<3) {
    runtime.doomRecharge += dt*(st.cdrMult || 1);
    while (runtime.doomBlastCharges<3 && runtime.doomRecharge>=0.15-1e-9) {
      runtime.doomRecharge -= 0.15;
      runtime.doomBlastCharges++;
    }
    if (runtime.doomBlastCharges===3) runtime.doomRecharge = 0;
  }
  for (let i=runtime.cursedGrounds.length-1;i>=0;i--) {
    const z = runtime.cursedGrounds[i];
    if ((z.duration-=dt)<=1e-9) {
      runtime.cursedGrounds.splice(i,1);
      continue;
    }
    coverGround(z,st);
    if (z.toadTimer==null || (z.toadTimer-=dt)>1e-9) continue;
    z.toadTimer += 0.9;
    const dist = e=>(e.x-z.x)**2+(e.y-z.y)**2;
    const target = nearbyTargets(z,z.radius+110,Infinity).reduce((best,e)=>!best || dist(e)<dist(best) ? e : best,null);
    if (target) runtime.effects.push({mine:true,type:'burstingToad',x:target.x,y:target.y,ox:z.x,oy:z.y,
      level:z.level,links:z.links,life:0.3,maxLife:0.3,color:'#c084fc'});
  }
  if ((runtime.cursePulse-=dt)>1e-9) return;
  runtime.cursePulse = 0.1;
  for (const id of st.activeAuras) {
    if (!CURSE_DEFS[id]) continue;
    const links = equippedLinks(id);
    const level = effectiveSkillLevel(id,st,links);
    const radius = 190*computeSkillCastParams(id,st,links,level).aoeMult;
    for (const e of nearby(runtime.player,radius,Infinity)) {
      if (!applyCurse(e,id,level,st,true,Infinity,links)) continue;
      const c = e.curses.find(c=>c.id===id);
      c.auraRadius = radius;
    }
  }
}

export function equippedHexes(st):string[] {
  return state.hotbar.filter(id=>CURSE_DEFS[id]?.kind==='hex' && !passiveCurse(id,equippedLinks(id))).slice(0,limit(st));
}

export function baneStats(base:number, durMult:number, count:number, st, supps:string[]=[]) {
  const dot = supps.reduce((n,k)=>n*(1+(SUPPORT_GEMS[k]?.moreDotPct||0)/100),1)*(1+(st.moreDot||0)/100)*(1+((st.dotMultiplier||0)+(st.chaosDotMulti||0)+(st.dotDamage||0))/100);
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
    runtime.effects.push({mine:true,type:'sigil',x:target.x,y:target.y,r:36,color:sk.color,life:0.45,maxLife:0.45});
    return;
  }
  if (sk.type==='hex' && createGround(id,x,y,level,st,params)) return;
  runtime.effects.push({mine:true,type:'hexRune',x,y,r,color:sk.color,life:0.48,maxLife:0.48});
  const hexes = sk.type==='bane' ? equippedHexes(st).map(key=>{
    const links = equippedLinks(key);
    const lvl = effectiveSkillLevel(key,st,links);
    return {key,lvl,links:links.filter(k=>k!=='impending_doom'),duration:9*computeSkillCastParams(key,st,links,lvl).durMult};
  }) : [];
  for (const e of nearbyTargets({x,y},r,Infinity)) {
    if (e.inStasis) {
      if (sk.type==='bane') e.bane = baneStats(chaosDps,params.durMult,0,st,params.supps);
      continue;
    }
    if (sk.type==='hex') {
      applyCurse(e,id,level,st,false,9*params.durMult,params.supps);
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
        removeCurse(e,first);
      }
    }
    let count = 0;
    for (const h of selected) if (applyCurse(e,h.key,h.lvl,st,false,h.duration,h.links)) count++;
    e.bane = baneStats(chaosDps,params.durMult,count,st,params.supps);
  }
}

export function splitProjectile(pr:Projectile,e:Enemy,count:number) {
  if (!count || !pr || pr.hasSplit || pr.split) return;
  pr.hasSplit = true;
  const speed = Math.hypot(pr.vx,pr.vy) || 700;
  const targets = nearbyTargets(e,400,Infinity).filter(o=>o!==e && !pr.hitSet?.has(o.id));
  for (const other of targets.slice(0,count)) {
    const angle = Math.atan2(other.y-e.y,other.x-e.x);
    runtime.projectiles.push({...pr,x:e.x,y:e.y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,
      life:Math.max(0.6,400/speed),hitSet:new Set([e.id]),hasSplit:true,returning:false,isBallLightning:false,isEchoTwister:false,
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
    runtime.effects.push({mine:true,type:'markGround',elem:element,x:e.x,y:e.y,r:85,life:4,maxLife:4,
      color:fire ? '#f97316' : '#84cc16',dmg:dps});
  }
}

// Overlapping ground of one element only deals the strongest tick.
export function curseDotDamage(e:Enemy,dt:number,st,grounds) {
  if (!e.bane && !grounds.length) return 0;
  const m = getEnemyCurseModifiers(e,st);
  let fire = 0, chaos = 0;
  for (const zone of grounds) {
    if ((e.x-zone.x)**2+(e.y-zone.y)**2>(zone.r+bulk(e))**2) continue;
    const tick = zone.dmg*Math.min(zone.life,dt);
    if (zone.elem==='fire') fire = Math.max(fire,tick);
    else chaos = Math.max(chaos,tick);
  }
  if (e.ashCoverT>0) fire *= 1.2;
  if (e.bane) {
    chaos += e.bane.dps*Math.min(dt,e.bane.remaining/m.ailmentDecayMult);
    if ((e.bane.remaining-=dt*m.ailmentDecayMult)<=1e-9) delete e.bane;
  }
  fire *= ((e.mods?.some(v=>v.id==='elem_resistant') ? 0.6 : 1)+(e.ailments?.scorchEffect||0)+(e.ailments?.combustion||0)+m.fireResDelta/100);
  if (chaos) {
    const bonus = chaosBonuses(st,e);
    chaos *= ((e.mods?.some(v=>v.id==='toxic') ? 0.65 : 1)+m.chaosResDelta/100+bonus.res)*bonus.more*witherMultiplier(e);
  }
  for (const mod of e.expMods || []) {
    if (mod.danger?.drElem==='fire') fire *= 1-(mod.danger.drPct ?? 0.8);
    if (mod.danger?.drElem==='chaos') chaos *= 1-(mod.danger.drPct ?? 0.8);
  }
  return (fire+chaos)*taken(e,st.uniques?.has('yoke'))*curseTaken(e,m,'chaos',true);
}
