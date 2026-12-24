import { runtime } from '../state/store';
import { nearbyTargets } from './ascendancyEffects';
import { applyDamage } from './combat';
import { calculateSkillDamage } from './skillDamage';
import { findEnemiesNear, hitEnemiesInRadius } from './spatial';
import { audio } from '../render/audio';

function secondary(st, sk) {
  return calculateSkillDamage(runtime.player,sk.id,st,[],st.effectiveAuraLevels[sk.id],
    {skill:sk,weaponRoll:Math.random()});
}

export function ashDps(st,overkill:number) {
  const ash = st.heralds.herald_ash;
  return overkill*ash.overkillBurnPct/100*(1+ash.moreBurnPct/100)
    *(1+((st.dotDamage||0)+(st.burnDmgPct||0))/100)
    *(1+((st.dotMultiplier ?? st.dotMulti ?? 0)+(st.fireDotMulti||0))/100)
    *(1+(st.moreDot||0)/100);
}

export function heraldKill(e,st) {
  const {herald_ice:ice,herald_thunder:thunder,herald_ash:ash} = st.heralds;
  if (thunder && e.ailments?.shockEffect>0) {
    runtime.storm = {remaining:thunder.baseDuration,next:runtime.storm?.next ?? thunder.hitInterval};
  }
  if (ash && e._lastOverkill>0 && !e._killedByAshBurn) {
    const r = ash.aoeRadius*(1+st.aoe/100);
    const dps = ashDps(st,e._lastOverkill);
    for (const n of findEnemiesNear(e.x,e.y,r,Infinity)) {
      if (n.inStasis || n.isDummy || n===e || n.ashBurnDps>dps) continue;
      n.ashBurn = ash.baseDuration;
      n.ashBurnDps = dps;
    }
    runtime.effects.push({mine:true,type:'nova',x:e.x,y:e.y,r,life:.26,maxLife:.26,color:ash.color});
    audio.playAshBurn();
  }
  if (ice && e.ailments?.isFrozen) {
    const r = ice.aoeRadius*(1+st.aoe/100);
    const hit = secondary(st,ice);
    runtime.effects.push({mine:true,type:'nova',x:e.x,y:e.y,r,life:.24,maxLife:.24,color:ice.color});
    hitEnemiesInRadius(e.x,e.y,r,hit.totalDmg,hit.dominantElem,[],ice.id,false,true,hit.dmgMap,{exactRadius:true});
  }
}

/** One stack per ailment the player inflicts. */
export function gainPressure(sk,count:number) {
  const p = runtime.player;
  p.otherworldlyPressure = Math.min(sk.maxPressure,(p.otherworldlyPressure || 0)+count);
}

function updateHive(dt:number,st) {
  const p = runtime.player, hive = st.heralds.herald_of_the_hive;
  if (!hive) {
    p.otherworldlyPressure = 0;
    p.hivePulseTimer = undefined;
    return;
  }
  // Solve the accelerating decay exactly, so the frame rate cannot change it.
  const {base,perStack} = hive.pressureDecay;
  const floor = base/perStack;
  const stacks = Math.max(0,((p.otherworldlyPressure || 0)+floor)*Math.exp(-perStack*dt)-floor);
  p.otherworldlyPressure = stacks;
  p.hivePulseTimer = (p.hivePulseTimer ?? hive.pulseInterval)-dt*(1+stacks*hive.pulseFrequencyPerPressure/100);
  while (p.hivePulseTimer<=1e-9) {
    p.hivePulseTimer += hive.pulseInterval;
    const r = hive.aoeRadius*(1+st.aoe/100);
    const hit = secondary(st,hive);
    runtime.effects.push({mine:true,type:'hive_pulse',x:p.x,y:p.y,r,life:.45,maxLife:.45,color:hive.color});
    hitEnemiesInRadius(p.x,p.y,r,hit.totalDmg,hit.dominantElem,[],hive.id,false,true,hit.dmgMap,{exactRadius:true,area:true});
  }
}

export function gainVirulence(sk) {
  const p = runtime.player;
  const c = runtime.crawler ??= {x:p.x,y:p.y,stacks:0,decay:0,cooldown:0,attack:0,angle:0};
  c.stacks = Math.min(sk.maxVirulence,c.stacks+1);
}

function crawlerAttack(c,sk,target) {
  const dx = target.x-c.x, dy = target.y-c.y;
  c.angle = Math.atan2(dy,dx);
  const phys = c.stacks*(sk.physMinPerVir+Math.random()*(sk.physMaxPerVir-sk.physMinPerVir));
  const dmg = phys*(1+c.stacks*sk.incPhysPctPerVir/100);
  const dmgMap = {phys:dmg*.6,chaos:dmg*.4};
  const attack = c.attack++%3;
  const proxyHit = {fromMinion:true,fromCrawler:true};
  if (attack===0 && Math.hypot(dx,dy)<=85) {
    // Cleave in a frontal arc.
    for (const e of nearbyTargets(c,85)) {
      if (Math.cos(Math.atan2(e.y-c.y,e.x-c.x)-c.angle)>.25)
        applyDamage(e,dmg,'phys',[],null,false,true,dmgMap,proxyHit);
    }
    runtime.effects.push({mine:true,type:'nova',x:c.x+dx*.5,y:c.y+dy*.5,r:45,life:.15,maxLife:.15,color:sk.color});
    return;
  }
  const mortar = attack===2;
  const flight = mortar ? .48 : Math.max(.02,Math.hypot(dx,dy)/700);
  runtime.projectiles.push({x:c.x,y:c.y,vx:dx/flight,vy:dy/flight,life:mortar?flight:1,
    ...(mortar ? {flight,burstRadius:75} : {isPhantasmProj:true,targetId:target.id}),
    dmg,dmgMap,elem:'phys',supps:[],skillId:null,proxyHit,isTriggered:true,canCombo:false,
    color:sk.color,pierces:0,chains:0,fork:false,hitSet:new Set()});
}

export function updateHeralds(dt:number,st) {
  updateHive(dt,st);
  if (!runtime.storm && !runtime.crawler) return;
  const {herald_thunder:thunder,herald_agony:agony} = st.heralds;
  const p = runtime.player;
  const storm = runtime.storm;
  if (!thunder) runtime.storm = undefined;
  else if (storm) {
    storm.next -= Math.min(dt,storm.remaining);
    storm.remaining -= dt;
    while (storm.next<=1e-9) {
      storm.next += thunder.hitInterval;
      const target = nearbyTargets(p,thunder.range)[0];
      if (!target) continue;
      const hit = secondary(st,thunder);
      runtime.effects.push({mine:true,type:'beam',x1:target.x-20,y1:target.y-125,x2:target.x,y2:target.y,life:.16,maxLife:.16,color:thunder.color});
      applyDamage(target,hit.totalDmg,hit.dominantElem,[],thunder.id,false,true,hit.dmgMap);
    }
    if (storm.remaining<=1e-9 && runtime.storm===storm) runtime.storm = undefined;
  }
  const c = runtime.crawler;
  if (!c) return;
  if (!agony) { runtime.crawler = undefined; return; }
  // Integrate time per stack so low frame rates preserve the decay curve.
  c.decay += dt;
  while (c.stacks && c.decay>=1/(1+c.stacks*.2)) {
    c.decay -= 1/(1+c.stacks*.2);
    c.stacks--;
  }
  if (!c.stacks) { runtime.crawler = undefined; return; }
  const target = nearbyTargets(p,500)[0];
  const dest = target || p;
  const dx = dest.x-c.x, dy = dest.y-c.y;
  const distance = Math.hypot(dx,dy);
  const move = Math.min(360*dt,Math.max(0,distance-38))/Math.max(1,distance);
  c.x += dx*move;
  c.y += dy*move;
  c.cooldown -= dt;
  if (target && c.cooldown<=0) {
    crawlerAttack(c,agony,target);
    c.cooldown = .85/(1+c.stacks*agony.incAtkSpdPctPerVir/100);
  }
}
