import { curseDotDamage, updateEnemyCurses } from './curses';
import type { SkillDef, StatsMap } from '../types';
import { SKILLS } from '../data/skills';
import { on } from '../events';
import { state, runtime } from '../state/store';
import { ascendancyFlags } from './ascendancy';
import { findEnemiesNear, hitEnemiesInRadius } from './spatial';
import { applyHitAilments, legacyScorch, spread, tickEnemyAilments } from './ailments';
import type { Enemy } from '../types';
import { applyDamage, castSkill, damagePlayer, gainCharge, recordDummyDamage } from './combat';
import { spawnFloater } from './update';

type Point = { x: number, y: number };
type Actor = Point & { hitAt?:number, until: number, next: number, hp: number };
type Stack = { duration: number, dps: number };

function freshCombat() {
  return {
    grid:runtime.grid, owner:state, id:state.ascendancyId, time:0,
    timers:{} as Record<string, number>, dummy:null as StatsMap | null,
    jade:0, guard:0, darkness:null as number | null, tailwind:0, flames:0,
    demonStart:0, flame:0, adaptations:{} as Record<string,{until:number,count:number}>,
    slams:0, heavy:0, spells:0, lastDamage:0, combatUntil:0,
    history:[] as { t:number, hp:number, mp:number }[],
    stagger:[] as Stack[], leech:[] as Stack[],
    spirits:[] as Actor[], clone:null as Actor | null, mirage:null as Actor | null,
    corpses:[] as (Point & { until:number, damage:number })[],
    orbs:[] as (Point & { until:number, color:string })[],
    storms:[] as (Point & { next:number, pulses:number, r:number, damage:number })[],
    shocks:[] as (Point & { when:number, r:number, dmg:number, map:StatsMap, elem:string, skill:string, supps:string[] })[],
    flask:{ hp:0, mp:0 }, flaskBoost:1,
  };
}

// Use simulation time so opening a menu pauses effects and cooldowns. Never carry actors between zones.
let active: ReturnType<typeof freshCombat>;
export function ascCombat() {
  if (!active || active.grid !== runtime.grid || active.owner !== state || active.id !== state.ascendancyId)
    active = freshCombat();
  return active;
}

function ready(key: string, duration: number) {
  const a = ascCombat();
  if (a.timers[key] > a.time) return false;
  a.timers[key] = a.time + duration;
  return true;
}

function pulse(at: StatsMap, r: number, color: string, text?: string) {
  runtime.effects.push({mine:true, type:'nova', x:at.x, y:at.y, r, life:0.35, maxLife:0.35, color });
  if (text) spawnFloater(at.x,at.y-48,text,color,true);
}

export function persistentDummy(hit: Point) {
  const a = ascCombat();
  return a.dummy ??= { id:'dummy', x:hit.x, y:hit.y, isDummy:true, maxHp:10000, hp:10000 };
}

export function nearby(at: StatsMap, range: number, limit=80) {
  return nearbyTargets(at,range,limit).filter(e => !e.inStasis);
}

// Spatial queries already exclude Legion shells that have broken out.
export function nearbyTargets(at: StatsMap, range: number, limit=80) {
  const enemies = findEnemiesNear(at.x,at.y,range,limit);
  if (runtime.mode === 'hideout') {
    const d = runtime.props.find(p => p.type === 'dummy');
    if (d && Math.hypot(d.x-at.x,d.y-at.y) <= range) enemies.push(persistentDummy(d));
  }
  return enemies;
}

export function ascendancyStats(apply: (stats: StatsMap) => void) {
  const f = ascendancyFlags(), a = ascCombat();
  const tail = f.gatheringWinds && a.timers.wind > a.time ? a.tailwind : 0;
  const haste = f.quicksandHourglass && a.time % 10 < 5;
  const focus = f.quicksandHourglass && !haste;
  const rush = (f.renlysFury && a.timers.fury > a.time ? 15 : 0)
    + (f.coupDeGrace && a.timers.execute > a.time ? 20 : 0);
  apply({ extraProj:f.endlessMunitions ? 1 : 0, cdr:(f.renlysFury ? 25 : 0) + (haste ? 25 : 0),
    aoe:focus ? 40 : 0, evaPct:tail*3, atkSpd:tail*2,
    crit:f.flickeringTempo && a.timers.tempo > a.time ? 25 : 0 });
  const demon = f.demonicPossession && a.timers.demon > a.time;
  const stacks = demon && f.masteredDarkness ? Math.floor(a.time-a.demonStart) : 0;
  return { spell:demon ? 30+6*stacks : 0, cast:demon ? 20+2*stacks : 0,
    adapted:f.avatarOfEvolution && Object.values(a.adaptations).some(v=>v.until>a.time),
    tailwind:tail*2, season:f.turningOfTheSeasons ? seasonAt(a.time) : null, jade:a.jade, haste, focus, rush, move:(demon ? 15 : 0)+tail*2 + rush + (f.runningAssault ? 15 : 0) };
}

function seasonAt(time: number) {
  return ['fire','cold','light'][Math.floor(time/4)%3];
}

function demonForm() {
  const a = ascCombat();
  if (a.timers.demon>a.time || !ready('possession',8)) return;
  a.demonStart = a.time;
  a.timers.demon = a.time+6;
  a.timers.cycle = a.time+10;
  pulse(runtime.player,140,'#e85d2a','Demon Form');
}

function remnant(at: Point) {
  if (!ready('remnant',1)) return;
  const p = runtime.player;
  p.hp = Math.min(p.maxHp*1.5,p.hp+p.maxHp*0.08*(ascendancyFlags().graspingWounds ? 1.2 : 1));
  pulse(at,50,'#b91c3c','Life Remnant');
}

function summonSpirit() {
  const a = ascCombat(), p = runtime.player;
  const f = ascendancyFlags();
  const max = f.woodenWall || f.unnamedHeartwood ? 3 : 2;
  if (a.spirits.length >= max) {
    if (f.unnamedHeartwood) return;
    a.spirits.shift();
  }
  a.spirits.push({ x:p.x, y:p.y, next:a.time, hp:p.maxHp*0.5, until:a.time+15 });
  pulse(p,85,'#7dd3ac','Answered Call');
}

const wearing = (fx:string) => Object.values(state.equipped).some(it=>it?.fx===fx && !it.bricked);

function warcry() {
  if (!ready('cry',3)) return;
  const a = ascCombat(), p = runtime.player;
  a.timers.afterCry = a.time+2;
  pulse(p,320,'#ffb36b','Warcry');
  const bodies = a.corpses.splice(0);
  for (const corpse of bodies) {
    if (Math.hypot(corpse.x-p.x,corpse.y-p.y)>320) { a.corpses.push(corpse); continue; }
    pulse(corpse,125,'#ef764d');
    hitEnemiesInRadius(corpse.x,corpse.y,125,corpse.damage,'phys',[],null,false,true);
  }
}

export function cutCooldown(skill: string, amount: number) {
  if (!skill || !(runtime.skillCds[skill] > 0)) return;
  runtime.skillCds[skill] = Math.max(0,runtime.skillCds[skill]-amount);
  if (SKILLS[skill]?.tags.includes('Movement')) {
    runtime.movementGlobalCooldown = Math.max(0,(runtime.movementGlobalCooldown || 0)-amount);
  }
  const max = runtime.skillChargeMax?.[skill] || 1;
  if (max > 1 && !runtime.skillCds[skill]) {
    runtime.skillCharges[skill] = Math.min(max,(runtime.skillCharges[skill] || 0)+1);
    if (runtime.skillCharges[skill] < max) runtime.skillCds[skill] = runtime.skillCdMax[skill];
  }
}

export function empoweredSlam(sk: SkillDef) {
  if (!ascendancyFlags().ancestralEmpowerment || !(sk.tags.includes('Slam') ||
      (sk.tags.includes('Melee') && sk.dmg >= 1.25))) return false;
  return ++ascCombat().heavy % 2 === 0;
}

export function queueAftershocks(sk: SkillDef, at: Point, angle: number, r: number, dmg: number,
  map: StatsMap, elem: string, supps: string[], delay = 0) {
  const f = ascendancyFlags();
  if (!f.earthbreaker || !(sk.tags.includes('Slam') || (sk.tags.includes('Melee') && sk.tags.includes('AoE')))) return;
  const a = ascCombat();
  const add = (x:number,y:number) => a.shocks.push({ x,y,r,dmg,map,elem,skill:sk.id,supps,when:a.time+delay+0.4 });
  if (Math.random() < 0.35) add(at.x,at.y);
  if (f.mountainSplitter && sk.tags.includes('Slam') && ++a.slams % 3 === 0) {
    for (const dir of [angle-1.1,angle,angle+1.1]) add(at.x+Math.cos(dir)*r*0.85,at.y+Math.sin(dir)*r*0.85);
  }
}

on('ASCENDANCY_SKILL_USED', ({ sk, tx, ty, damage, isTotemSummon }) => {
  const f = ascendancyFlags(), a = ascCombat(), p = runtime.player;
  const dash = sk.tags.includes('Movement');
  if (dash && f.demonicPossession) demonForm();
  if (f.convergingPaths && (dash || sk.cd>0) && ready('moment',6)) {
    for (const e of nearby(p,260)) e.vulnerability = 2;
    pulse(p,260,'#7c6ee6','Vulnerability');
  }
  if (damage > 0) a.lastDamage = damage;
  if (f.gatheringWinds) {
    a.tailwind = Math.min(10, (a.timers.wind > a.time ? a.tailwind : 0)+1);
    a.timers.wind = a.time+4;
  }
  if (isTotemSummon) return;
  if (f.warcallersBellow && (dash || sk.tags.includes('Aura') || sk.tags.includes('Guard') || sk.type === 'siphon')) warcry();
  if (dash) {
    if (f.answeredCall || f.unnamedHeartwood) summonSpirit();
    if (f.mirageDeadeye && ready('mirage',5)) a.mirage = { x:p.x,y:p.y,next:a.time,until:a.time+4,hp:1 };
    if (f.shadowClone) a.clone = { x:p.x,y:p.y,next:a.time,until:a.time+3,hp:1 };
    if (f.flickeringTempo) a.timers.tempo = a.time+2;
    if (f.footprintsInTheSand && ready('rift',8)) {
      for (const snap of a.history) {
        p.hp = Math.min(p.maxHp,Math.max(p.hp,snap.hp));
        p.mp = Math.min(p.effectiveMaxMp ?? p.maxMp,Math.max(p.mp,snap.mp));
      }
      pulse(p,140,'#d8b4fe','Temporal Rift');
    }
  } else if (f.shadowClone && a.clone) {
    const clone = a.clone;
    a.clone = null;
    pulse(clone,88,'#fa799f','Shadow Clone');
    castSkill(sk.id,tx,ty,true,clone,0.6,{ keepSupps:true });
  }
  if (sk.isSpell || sk.kind === 'spell') {
    if (f.ultimateCommand && ++a.spells % 6 === 0) {
      pulse(p,260,'#bfdbfe','Time Freeze');
      for (const e of nearby(p,260)) e.timeFreeze = 2.5;
    }
    if (f.nowAndAgain && Math.random() < 0.25) {
      runtime.pendingEchoCasts.push({ t:0.15, skillId:sk.id, tx,ty,ox:p.x,oy:p.y,dmgScale:1,keepSupps:true });
      spawnFloater(p.x,p.y-36,'Echo','#c4b5fd',false);
    }
  }
  if (f.unboundCooldowns && runtime.skillCds[sk.id] > 0 && Math.random() < 0.33 && ready('reset_'+sk.id,2)) {
    cutCooldown(sk.id,Infinity);
    spawnFloater(p.x,p.y-48,sk.name+' ready','#c4b5fd',false);
  }
});

on('ASCENDANCY_FLASK', ({ type, boost, damage, duration }) => {
  const f = ascendancyFlags(), a = ascCombat();
  if (f.enduringElixirs) {
    a.flask[type] = duration || 4;
    a.flaskBoost = boost;
  }
  if (f.brewConcoction && ready('brew',1.5)) {
    const at = { x:runtime.mouse.wx, y:runtime.mouse.wy };
    runtime.effects.push({mine:true, type:'beam', x1:runtime.player.x,y1:runtime.player.y,x2:at.x,y2:at.y,life:0.2,maxLife:0.2,color:'#bef264' });
    pulse(at,155,'#a3e635','Acidic Concoction');
    for (const e of nearby(at,155)) {
      e.wither = 4;
      applyDamage(e,damage*1.5,'chaos',[],null,false,true);
    }
  }
});

function frenzy() { gainCharge('frenzy', Math.random()<0.5 ? 2 : 1); }
export function isElite(e) { return e.isBoss || e.isLeagueBoss || !!e.rogueExile || e.rarity === 'rare' || e.isDummy; }

export function extraChaos(f: StatsMap, maxDarkness: number) {
  const a = ascCombat();
  let extra = f.graspOfTheVoid ? Math.floor((a.darkness ?? maxDarkness)/40)/100 : 0;
  if (f.wakingDream && a.timers.flames > a.time) extra += a.flames*(f.lucidDreaming ? 0.16 : 0.08);
  if (f.realityRending) {
    const roll = Math.random();
    extra += roll < 0.05 ? 1 : roll < 0.17 ? 0.6 : roll < 0.42 ? 0.3 : 0;
  }
  return extra;
}

export function armorMultiplier(e, armored: boolean, ignore: boolean) {
  // Existing Armored monsters mitigate 40%. Convert broken rating using the level-scaled defense denominator.
  const reduction = (armored ? 0.4 : 0) - (e.brokenArmor || 0)/(320+18*runtime.monsterLevel);
  return 1 - Math.max(ascendancyFlags().implodingImpacts ? -0.5 : 0,ignore ? Math.min(0,reduction) : reduction);
}

export function onAscendancyHit(e, dmg: number, crit: boolean, spell: boolean, projectile: boolean,
  raw: number, elem: string, map: StatsMap, opts: StatsMap) {
  const a = ascCombat(), f = ascendancyFlags(), p = runtime.player;
  if (f.sanguimancy && crit) remnant(e);
  if (f.vitalitySiphon && spell) a.leech.push({duration:2,dps:dmg*0.15/2});
  if (f.whispersOfTheFlesh && isElite(e)) e.bloodCurse = 5;
  if (!opts.spirit) a.combatUntil = a.time+5;
  if (f.crushingImpacts) {
    e.stunBuild = (e.stunBuild || 0) + 1.5*dmg;
    if (e.stunBuild >= e.maxHp*0.15) {
      e.stunBuild = 0;
      e.stunT = e.isBoss || e.isLeagueBoss ? 0.25 : 0.65;
    }
  }
  if (f.anvilsWeight) {
    e.brokenArmor = (e.brokenArmor || 0)+dmg*0.10;
    if (!e.fullyBroken && armorMultiplier(e,!!e.mods?.some(m=>m.id==='armored'),false) >= 1) {
      e.fullyBroken = true;
      spawnFloater(e.x,e.y-48,'Armor Broken','#fdba74',false);
    }
  }
  if (isElite(e)) {
    if (f.warcallersBellow && (e.rarity === 'rare' || e.isDummy)) warcry();
    if (f.avidity && Math.random()<0.25) frenzy();
    if (f.calledShots) {
      if (!e.marked) spawnFloater(e.x,e.y-48,"Deadeye’s Mark",'#fde68a',true);
      e.marked = true;
      if (f.bullseye) e.weakness = Math.min(10,(e.weakness || 0)+1);
      if (projectile && !opts.split && !opts.cannotSplit) {
        const targets = nearby(e,500).filter(t=>t!==e);
        const dir = Math.atan2(e.y-(opts.originY ?? p.y),e.x-(opts.originX ?? p.x));
        for (let i=0;i<2;i++) {
          const t = targets[i];
          const angle = t ? Math.atan2(t.y-e.y,t.x-e.x) : dir + (i ? 0.65 : -0.65);
          runtime.projectiles.push({ x:e.x,y:e.y,originX:e.x,originY:e.y,vx:700*Math.cos(angle),vy:700*Math.sin(angle),
            dmg:raw,dmgMap:map,elem,supps:[],isTriggered:true,split:true,color:'#fde68a',life:0.8,hitSet:new Set([e.id]) });
        }
      }
    }
    if (f.inevitability && !e.curse) e.curse = { remaining:3, stored:0 };
  }
  if (crit) {
    if (f.tempestCaller && spell && ready('storm',1.2)) {
      if (a.storms.length >= (f.multiplyingSqualls ? 3 : 1)) a.storms.shift();
      a.storms.push({ x:e.x,y:e.y,next:a.time,pulses:6,r:f.multiplyingSqualls ? 216 : 160,
        damage:raw*0.5*(f.multiplyingSqualls ? 1.25 : 1) });
      pulse(e,160,'#7dd3fc','Elemental Storm');
    }
    if (f.flickeringTempo && ready('flicker',0.5)) cutCooldown(state.hotbar[5],0.4);
    if (f.mistwalker) { p.elusiveEffect = 100; p.elusiveT = 5; }
  }
}

on('ASCENDANCY_KILL', e => {
  const f = ascendancyFlags(), a = ascCombat();
  if (f.sanguimancy) remnant(e);
  if (f.masteredDarkness && a.timers.demon>a.time)
    a.timers.demon = Math.min(a.demonStart+12,a.timers.demon+0.5);
  if (f.avidity) frenzy();
  if (f.warcallersBellow) {
    a.corpses.push({ x:e.x,y:e.y,until:a.time+8,damage:e.maxHp*0.25 });
    if (f.renlysFury && a.timers.afterCry > a.time) a.timers.fury = a.time+4;
  }
  if (f.contagiousBlight && e.ailments?.poisonStacks) {
    pulse(e,220,'#a3e635');
    const poison = e.ailments.instances.filter(i=>i.type==='poison').sort((x,y)=>y.magnitude-x.magnitude).slice(0,2);
    for (const other of nearby(e,220)) if (other!==e) spread(other,poison);
  }
  if (f.bloodletting && e.ailments?.bleedStacks) {
    pulse(e,135,'#f43f5e');
    hitEnemiesInRadius(e.x,e.y,135,e.maxHp*0.15,'phys',[],null,false,true);
  }
});

function tickStacks(stacks: Stack[], dt: number) {
  let total = 0;
  for (let i=stacks.length-1;i>=0;i--) {
    const s = stacks[i];
    total += Math.min(s.duration,dt)*s.dps;
    s.duration -= dt;
    if (s.duration <= 0) stacks.splice(i,1);
  }
  return total;
}

export function tickAscendancyTarget(e, dt: number) {
  let damage = 0;
  if (e.foresight>0) e.foresight -= dt;
  if (e.vulnerability>0) e.vulnerability -= dt;
  if (e.bloodCurse>0) e.bloodCurse -= dt;
  if (e.wither > 0) e.wither -= dt;
  if (e.curse) {
    e.curse.remaining -= dt;
    if (e.curse.remaining <= 0) {
      damage += e.curse.stored;
      pulse(e,90,'#c4b5fd','Fate '+Math.round(e.curse.stored));
      e.curse = null;
    }
  }
  if (damage > 0) {
    if (e.isDummy) recordDummyDamage(damage);
    else e.hp -= damage * (e.rogueExile?.isBodyguard ? 0.65 : 1);
  }
}

export function handleLeech(value: number, strong: boolean, spareToEs = false) {
  const f = ascendancyFlags(), p = runtime.player;
  const amount = value * (strong ? 0.55 : 0.22);
  if (f.vitalitySiphon && !strong) {
    ascCombat().leech.push({duration:2,dps:amount/2});
    return;
  }
  const instant = f.ravenousDoubt ? amount*0.35 : amount;
  const recovery = instant*(f.graspingWounds ? 1.2 : 1);
  const spare = recovery-Math.max(0,p.maxHp-p.hp);
  if (spare>0 && (spareToEs || wearing('soul_tether'))) p.es = Math.min(p.maxEs,p.es+spare);
  p.hp = Math.min(Math.max(p.hp,p.maxHp),p.hp+recovery);
  if (f.sapOfNightmares) p.es = Math.min(p.maxEs,p.es+instant);
  if (f.ravenousDoubt) ascCombat().leech.push({ duration:2,dps:(amount-instant)/2 });
}

export function mitigateElements(type: string, dot: boolean, st: StatsMap) {
  const f = st.asc, a = ascCombat();
  function portion(elem: string) {
    const elemental = ['fire','cold','light'].includes(elem);
    // Resistances never apply to physical damage. Armor and physical reduction handle it.
    const res = elem==='phys' ? 0 : elem==='chaos' ? st.chaosRes : elem==='fire' && f.alteredFlesh
      ? Math.min(90,st.uniques?.has('loreweave') ? 78 : (st.maxElementRes?.fire ?? st.maxRes)+4,st.rawElementRes?.fire ?? st.rawRes) : st.elementRes?.[elem] ?? st.res;
    const pen = elemental && !dot && runtime.mode==='map' ? runtime.mapStats?.enemyPenPct || 0 : 0;
    let mult = 1-Math.max(-200,res-pen)/100;
    if (elemental && f.reactiveGrowth) {
      const current = a.adaptations[elem];
      const count = current?.until>a.time ? current.count : 0;
      mult *= 0.9*(1-0.1*count);
      if (!dot) a.adaptations[elem] = {count:Math.min(3,count+1),until:a.time+6};
    }
    return mult;
  }
  if (!dot && type==='phys' && f.avatarOfEvolution)
    return 0.85*portion(type)+0.05*(portion('fire')+portion('cold')+portion('light'));
  if (!dot && f.alteredFlesh && ['phys','cold','light'].includes(type)) {
    const share = type==='phys' ? 0.15 : 0.20;
    return (1-share)*portion(type)+share*portion('fire');
  }
  return portion(type);
}

export function absorbAscendancyDamage(dmg: number, dot: boolean, st: StatsMap) {
  const f = st.asc, a = ascCombat(), p = runtime.player;
  if (!dot) {
    a.combatUntil = a.time+5;
    if (f.jadeHeritage && a.jade && dmg > p.maxHp*0.2) {
      a.guard = p.maxHp*0.04*a.jade;
      a.jade = 0; a.timers.guard = a.time+3;
      pulse(p,110,'#6ee7b7','Jade Guard');
    }
    if (f.loyalHellhound) {
      const hound = a.spirits.find(s=>s.hp>0);
      if (hound) { hound.hp -= dmg*0.2; dmg *= 0.8; }
    }
    if (f.graspingWounds) {
      a.stagger.push({duration:4,dps:dmg*0.25/4});
      dmg *= 0.75;
    }
    if (f.woodenWall && a.spirits.length) {
      const share = dmg*0.25/a.spirits.length;
      for (const spirit of a.spirits) spirit.hp -= share;
      dmg *= 0.75;
      a.spirits = a.spirits.filter(s=>s.hp>0);
    }
    if (f.phasedForm) {
      a.stagger.push({ duration:4, dps:dmg*0.30/4 });
      dmg *= 0.70;
    }
  }
  if (f.jadeHeritage && a.timers.guard > a.time) {
    const taken = Math.min(a.guard,dmg);
    a.guard -= taken;
    dmg -= taken;
  }
  if (f.embraceTheDarkness && dmg > 0) {
    const taken = Math.min(a.darkness ?? st.maxDarkness,dmg);
    a.darkness = (a.darkness ?? st.maxDarkness)-taken;
    dmg -= taken;
    if (taken) a.timers.darkness = a.time+3;
  }
  return dmg;
}

function updateCompanions(dt: number, st: StatsMap) {
  const a = ascCombat(), f = st.asc, p = runtime.player;
  if (f.loyalHellhound) {
    const count = f.loyalPack ? 3 : 1;
    a.spirits.length = Math.min(count,a.spirits.length);
    while (a.spirits.length<count)
      a.spirits.push({x:p.x,y:p.y,hp:st.fullLife/2,next:a.time,until:a.time+5});
    for (const [i,h] of a.spirits.entries()) {
      if (h.hp<=0 || h.until<=a.time) {
        if (f.loyalPack) {
          pulse(h,150,'#e85d2a');
          hitEnemiesInRadius(h.x,h.y,150,st.fullLife*0.15*(1+(f.beidatsGaze ? Math.floor(st.fullLife/40) : 0)/100),'fire',[],null,false,true,null,{spirit:true});
        }
        h.until = a.time+5;
        if (h.hp<=0) { h.hp=st.fullLife/2; h.x=p.x; h.y=p.y; }
      }
      const angle = a.time+i*2*Math.PI/count;
      h.x += (p.x+85*Math.cos(angle)-h.x)*Math.min(1,dt*8);
      h.y += (p.y+85*Math.sin(angle)-h.y)*Math.min(1,dt*8);
      if (h.next<=a.time) {
        for (const e of nearby(h,125)) applyHitAilments({enemy:e,base:{fire:st.rawFlatDmg*0.5},hit:{},stats:{...st,igniteChance:100}});
        h.next=a.time+0.5;
      }
    }
  } else if (f.answeredCall || f.unnamedHeartwood) {
    if (a.combatUntil > a.time) {
      a.timers.summon ??= a.time+5;
      if (a.time >= a.timers.summon) { summonSpirit(); a.timers.summon = a.time+5; }
    } else delete a.timers.summon;
    // Spirits take a separate hit each second while in melee range.
    if (f.unnamedHeartwood) for (const s of a.spirits) {
      if (s.hp>0 && !(s.hitAt>a.time)) {
        const enemy = nearby(s,110).find(e=>e.dmg>0);
        if (enemy) {
          s.hp -= enemy.dmg*(1-(enemy.ailments?.sapEffect||0));
          s.hitAt = a.time+1;
          if (s.hp<=0 && f.eternalGrove) s.until = a.time+4;
        }
      }
    }
    a.spirits = a.spirits.filter(s=>s.until>a.time && (s.hp>0 || f.eternalGrove));
    a.spirits.forEach((s,i) => {
      const target = nearby(p,420)[0];
      const tx = target?.x ?? p.x+60*Math.cos(a.time+i*2);
      const ty = target?.y ?? p.y+60*Math.sin(a.time+i*2);
      const distance = Math.hypot(tx-s.x,ty-s.y);
      const step = Math.min(1,dt*450/Math.max(1,distance));
      s.x += (tx-s.x)*step; s.y += (ty-s.y)*step;
      if (target && s.next<=a.time && distance<110) {
        s.next = a.time+(f.unnamedHeartwood ? 0.8 : 1);
        pulse(s,120,'#6ee7b7');
        hitEnemiesInRadius(s.x,s.y,120,(a.lastDamage || st.dmg)*0.65*(f.eternalGrove && s.hp<=p.maxHp*0.25 ? 1.3 : 1),'phys',[],null,false,true,null,{spirit:true});
      }
    });
  } else a.spirits.length = 0;
  if (!f.shadowClone || a.clone?.until <= a.time) a.clone = null;
  if (!f.mirageDeadeye || a.mirage?.until <= a.time) a.mirage = null;
  if (a.mirage && a.mirage.next <= a.time) {
    const target = nearby(a.mirage,620)[0];
    const id = state.hotbar.find(id=>SKILLS[id]?.tags.includes('Projectile') && !SKILLS[id].tags.includes('Movement'));
    if (target && id) {
      castSkill(id,target.x,target.y,true,a.mirage,0.5,{keepSupps:true});
      a.mirage.next = a.time + Math.max(0.12,SKILLS[id].cd/st.spdMult);
    } else a.mirage.next = a.time+0.1;
  }
}

function updateFlames(dt: number, st: StatsMap) {
  const a = ascCombat(), p = runtime.player, lucid = st.asc.lucidDreaming;
  if (a.combatUntil<=a.time) delete a.timers.orb;
  else a.timers.orb ??= a.time+2.5;
  if (a.time>=a.timers.orb) {
    a.timers.orb = a.time+2.5;
    const enemy = nearby(p,540)[0];
    if (enemy) {
      const angle = Math.random()*Math.PI*2;
      a.orbs.push({ x:enemy.x+32*Math.cos(angle), y:enemy.y+32*Math.sin(angle), until:a.time+10,
        color:['#c084fc','#fb7185','#60a5fa'][Math.floor(Math.random()*3)] });
    }
  }
  a.orbs = a.orbs.filter(o => {
    const d = Math.hypot(p.x-o.x,p.y-o.y);
    if (d<34) {
      const amount = lucid ? 0.16 : 0.08;
      p.hp = Math.min(p.maxHp,p.hp+amount*p.maxHp);
      p.mp = Math.min(st.effectiveMaxMp,p.mp+amount*p.maxMp);
      a.flames = Math.min(5,(a.timers.flames>a.time ? a.flames : 0)+1);
      a.timers.flames = a.time+(lucid ? 16 : 8);
      pulse(p,65,o.color,'Chayula ×'+a.flames);
      return false;
    }
    if (lucid && d<=220) {
      o.x += (p.x-o.x)*Math.min(1,dt*6);
      o.y += (p.y-o.y)*Math.min(1,dt*6);
    }
    return o.until>a.time;
  });
}

export function tickAscendancy(dt: number, st: StatsMap, grounds = []) {
  const combat = ascCombat();
  const d = combat.dummy as Enemy;
  if (d) {
    for (const key of ['stunT','maimT','timeFreeze','intimidatedT','ashCoverT','frostCoverT']) if (d[key]>0) d[key]-=dt;
    legacyScorch(d,st,Math.hypot(d.x-runtime.player.x,d.y-runtime.player.y)<=200);
    const damage = tickEnemyAilments(d,dt,false,st)+curseDotDamage(d,dt,st,grounds);
    updateEnemyCurses(d,dt,st);
    if (damage) {
      recordDummyDamage(damage);
      if (d.curse) d.curse.stored += damage*0.15;
    }
    tickAscendancyTarget(d,dt);
    if (!runtime.dummyDps.visible && !(d.foresight>0 || d.vulnerability>0) && !d.curse && !d.curses?.length && !d.bane && !d.ailments?.instances.length) combat.dummy = null;
  }
  if (!state.ascendancyId) return;
  const a = ascCombat(), p = runtime.player, f = st.asc;
  a.time += dt;
  if (f.demonicPossession) {
    a.timers.cycle ??= 10;
    if (a.time>=a.timers.cycle) demonForm();
    if (a.timers.demon>a.time && p.hp>1) p.hp = Math.max(1,p.hp-st.fullLife*0.02*dt);
  }
  if (!f.pyromanticPact) a.flame = 0;
  if (f.furiousWellspring) {
    const regen = (1+st.mpRegen/(10+p.maxMp*0.045))*(1+st.arcaneSurgeManaRegen/100);
    p.rage = Math.min(30,(p.rage||0)+1.8*regen*dt);
  }
  if (f.fatefulVision && ready('scan',0.2) && !(a.timers.vision>a.time)) {
    const target = nearby(p,600).find(isElite);
    if (target) {
      a.timers.vision = a.time+4;
      target.foresight = 3;
      pulse(target,85,'#7c6ee6','Foresight');
    }
  }
  if (f.bringerOfTheApocalypse && a.combatUntil>a.time) {
    a.timers.calamity ??= a.time+3.5;
    if (a.time>=a.timers.calamity) {
      const target = nearby(p,600)[0];
      if (target) {
        const elem = seasonAt(a.time);
        const [color,label] = {fire:['#e85d2a','Meteor'],cold:['#7dd3fc','Ice Nova'],light:['#fde047','Lightning Strike']}[elem];
        pulse(target,180,color,label);
        hitEnemiesInRadius(target.x,target.y,180,st.dmgByElem[elem]*1.2,elem,[],null,false,true);
        a.timers.calamity = a.time+3.5;
      }
    }
  } else delete a.timers.calamity;
  if (f.footprintsInTheSand) {
    while (a.history.length && a.history[0].t < a.time-3) a.history.shift();
    a.history.push({ t:a.time,hp:p.hp,mp:p.mp });
  }
  if (a.stagger.length) {
    damagePlayer(tickStacks(a.stagger,dt),true,{ bypassMitigation:true,source:f.graspingWounds ? 'Grasping Wounds' : 'Temporal Stagger' });
    if (a.grid !== runtime.grid) return;
  }
  if (f.jadeHeritage && Math.floor(a.time)>Math.floor(a.time-dt)) a.jade = Math.min(10,a.jade+1);
  if (f.embraceTheDarkness) {
    a.darkness = Math.min(st.maxDarkness,a.darkness ?? st.maxDarkness);
    if (!(a.timers.darkness>a.time)) a.darkness = st.maxDarkness;
  }
  if (a.leech.length) {
    const amount = tickStacks(a.leech,dt);
    const recovery = amount*st.lifeRecovery;
    if (st.uniques.has('soul_tether')) {
      const spare = Math.max(0,recovery-Math.max(0,p.maxHp-p.hp));
      p.es = Math.min(p.maxEs,p.es+spare);
    }
    p.hp = Math.min(Math.max(p.hp,p.maxHp),p.hp+recovery);
    if (f.sapOfNightmares) p.es = Math.min(p.maxEs,p.es+amount);
  }
  if (f.enduringElixirs) {
    for (const key of ['hp','mp']) {
      if (Math.floor(a.time)>Math.floor(a.time-dt)) p.flasks[key] = Math.min(5,p.flasks[key]+1);
      if (a.flask[key]>0) {
        const cap = key === 'hp' ? p.maxHp : st.effectiveMaxMp;
        p[key] = Math.min(cap,p[key]+cap*0.05*a.flaskBoost*Math.min(dt,a.flask[key]));
        a.flask[key] -= dt;
      }
    }
  }
  if (!f.tempestCaller) a.storms.length = 0;
  if (!f.earthbreaker) a.shocks.length = 0;
  if (!f.warcallersBellow) a.corpses.length = 0;
  if (a.corpses.length) a.corpses = a.corpses.filter(c=>c.until>a.time);
  if (a.shocks.length) a.shocks = a.shocks.filter(s => {
    if (s.when>a.time) return true;
    pulse(s,s.r,'#ffa75e','Aftershock');
    hitEnemiesInRadius(s.x,s.y,s.r,s.dmg,s.elem,s.supps,s.skill,false,true,s.map);
    return false;
  });
  if (a.storms.length) a.storms = a.storms.filter(s => {
    if (s.next > a.time) return true;
    const index = s.pulses%3;
    pulse(s,s.r,['#fde047','#7dd3fc','#fb923c'][index]);
    hitEnemiesInRadius(s.x,s.y,s.r,s.damage,['light','cold','fire'][index],[],null,false,true);
    s.next += 0.5;
    return --s.pulses > 0;
  });
  updateCompanions(dt,st);
  if (f.wakingDream) updateFlames(dt,st);
  else a.orbs.length = 0;
}
