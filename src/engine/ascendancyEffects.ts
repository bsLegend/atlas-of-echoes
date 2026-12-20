import { clearPlayerAilments } from './playerAilments';
import { SHRINE_LIST } from '../data/mapEvents';
import { curseDotDamage, updateEnemyCurses } from './curses';
import type { StatsMap } from '../types';
import { PASSIVE_NODES } from '../data/passiveTree';
import { on } from '../events';
import { state, runtime } from '../state/store';
import { ascendancyFlags, currentAscendancy } from './ascendancy';
import { findEnemiesNear } from './spatial';
import { fireDotResistanceMultiplier } from './exposure';
import { getEnemyCurseModifiers } from './curseModifiers';
import { legacyScorch, tickEnemyAilments } from './ailments';
import type { Enemy } from '../types';
import { gainCharge, recordDummyDamage } from './combat';
type Point = { x: number, y: number };
function freshCombat() {
  return {
    grid:runtime.grid, owner:state, id:state.ascendancyId, time:0,
    exposures:new WeakMap<object,import("./exposure").ExposureState>(),
    flames:new WeakMap<object,{until:number;extra:number}[]>(), removedFlames:[] as number[],
    tauntingTotems:new WeakMap<object,{id:number;until:number}>(),
    groundEnemies:new WeakMap<object,number>(),
    flasks:{hp:[],mp:[]} as Record<'hp'|'mp',{rate:number;time:number}[]>,
    recoup:[] as {key:'hp'|'mp';remaining:number;rate:number}[],
    fanatic:0,chargeTick:1,virtue:[] as number[],
    bark:0,barkskin:false,barkElapsed:0,fury:0,
    devices:[] as import('./devices').Device[],trapTimes:[] as number[],mineTimes:[] as number[],
    detonation:0,sequence:0,hindered:new WeakMap<object,number>(),
    cry:{pending:null as {time:number;level:number;area:number;duration:number}|null,
      exerts:0,speed:0,start:0,uses:[] as number[],taunts:new WeakMap<object,number>()},
    lastStrike:null as Point|null,
    retaliation:{hits:0,fourth:0,ready:{} as Record<string,number>,used:{} as Record<string,number>},
    suppressed:[] as number[],
    leeches:[] as {resource:'hp'|'es'|'mp'; remaining:number}[],
    timers:{} as Record<string, number>, dummy:null as StatsMap | null,
    tailwind:0, lastX:runtime.player.x, lastY:runtime.player.y, moving:false,
    prevented:[] as {time:number;amount:number}[], defiance:[] as number[], aegis:0, aegisMax:0,
    masteries:0, manaSpent:0, shrouds:0, timeOfNeed:0, gale:[] as number[],
  };
}

// Use simulation time so opening a menu pauses effects and cooldowns. Never carry actors between zones.
let active: ReturnType<typeof freshCombat>;
export function ascCombat() {
  if (!active || active.grid !== runtime.grid || active.owner !== state || active.id !== state.ascendancyId)
    active = freshCombat();
  return active;
}

// The applier cannot consume its own flame. A totem is a separate attacker.
export function hallowingFlame(enemy, st, alliedAttack:boolean, melee:boolean) {
  const a=ascCombat();
  if (!st.asc.marshalOfDivinity) return 0;
  const stacks=(a.flames.get(enemy)||[]).filter(f=>f.until>a.time);
  let extra=0;
  if (alliedAttack && stacks.length) {
    extra=stacks.shift().extra;
    a.removedFlames.push(a.time+4);
  } else if (melee && !alliedAttack) {
    if (stacks.length===2) stacks.shift();
    stacks.push({until:a.time+6,extra:.25*(1+(st.gear.hallowingEffect||0)/100)});
  }
  a.flames.set(enemy,stacks);
  return extra;
}

export function onCreatedGround(at:Point, asc, player=false) {
  const a=ascCombat(), p=runtime.player;
  const inside=(asc.sanctuary && !a.moving && Math.hypot(at.x-p.x,at.y-p.y)<=120) ||
    runtime.consecratedZones?.some(z=>z.t>0 && Math.hypot(at.x-z.x,at.y-z.y)<=z.r);
  if (!asc.piousPath) return !!inside;
  if (player) {
    if (inside) a.timers.ground=a.time+4;
    return a.timers.ground>a.time;
  }
  if (inside) a.groundEnemies.set(at,a.time+4);
  return a.groundEnemies.get(at)>a.time;
}

export function toggleWardenPower(power:string) {
  const a=ascCombat(), f=ascendancyFlags();
  if (power==='bark' && f.mothersTeachings && !(a.timers.barkCd>a.time)) {
    a.barkskin=!a.barkskin;
    a.bark=a.barkElapsed=0;
    a.timers.barkCd=a.time+10;
    return true;
  }
  if (power==='avatar' && f.avatarOfTheWilds && a.fury>=100 && !(a.timers.avatarCd>a.time)) {
    a.fury=0;
    a.timers.unbound=a.time+15;
    a.timers.avatarCd=a.time+15.5;
    return true;
  }
  return false;
}

export function gainUnboundFury(ailments:{type:string}[]) {
  const a=ascCombat();
  if (a.timers.unbound>a.time) return;
  for (const {type} of ailments) {
    const key='fury_'+type;
    if (!['freeze','chill','shock','ignite','scorch','sap','brittle'].includes(type) || a.timers[key]>a.time) continue;
    a.fury=Math.min(100,a.fury+1);
    a.timers[key]=a.time+.2;
  }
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

export function ascendancyStats(apply: (stats: StatsMap) => void,masteryCategories=0) {
  const f = ascendancyFlags(), a = ascCombat();
  for (const n of currentAscendancy()?.nodes ?? []) {
    if (n.stats && state.allocatedAscendancyNodes.includes(n.id)) apply(n.stats);
  }
  if (!f.avatarOfTheWilds) { a.fury=0; a.timers.unbound=0; }
  if (!f.mothersTeachings) { a.barkskin=false; a.bark=0; }
  if (f.bastionOfElements) {
    const cap=75*(state.allocatedNodes.filter(id=>PASSIVE_NODES[id]?.type==='notable').length+
      currentAscendancy().nodes.filter(n=>n.type==='major' && state.allocatedAscendancyNodes.includes(n.id)).length);
    if (cap!==a.aegisMax) a.aegis=a.aegisMax=cap;
  }
  let more = f.aspectOfCarnage ? 1.4 : 1;
  if (f.polymath) {
    a.masteries = masteryCategories;
    more *= 1+.02*a.masteries;
  }
  if (f.ritualOfAwakening) {
    const count = runtime.totems.length;
    more *= 1+.03*count;
    apply({hpRegenPct:count,mpRegenPct:count*.5});
  }
  if (f.baneOfLegends && a.timers.kill>a.time) more*=1.1;
  if (f.headsman) apply({moveSpeed:a.timers.speed>a.time?10:0,attackSpeed:a.timers.execute>a.time?10:0});
  if (f.bastionOfHope) apply({block:a.timers.attack>a.time?25:0,spellBlock:a.timers.cast>a.time?25:0});
  if (f.heartOfDestruction && !(a.timers.convergence>a.time)) apply({aoe:60});
  if (f.overwhelm) apply({critMulti:10*Math.min(10,nearby(runtime.player,240,10).length)});
  if (f.opportunistic && nearby(runtime.player,240).filter(isElite).length<2) more*=1.25;
  return {more,tailwind:f.gatheringWinds ? 8*(1+.1*a.tailwind) : 0};
}

on('ASCENDANCY_SKILL_USED', ({sk})=>{
  const a=ascCombat();
  a.timers[sk.tags.includes('Attack')?'attack':'cast']=a.time+4;
  if (ascendancyFlags().gatheringWinds) {
    a.gale.push(a.time+4);
    if (a.gale.length>10) a.gale.shift();
    a.tailwind=a.gale.length;
  }
});

export function isElite(e) { return e.isBoss || e.isLeagueBoss || !!e.rogueExile || e.rarity==='rare' || e.isDummy; }

export function onAscendancyHit(e,crit:boolean,spell:boolean) {
  const f=ascendancyFlags(), a=ascCombat(), p=runtime.player;
  if (f.mistwalker && crit) { p.elusiveT=5; p.elusiveEffect=100; }
  if (f.unstableInfusion && !crit && Math.random()<.30) gainCharge('power');
  if (f.arcaneBlessing && spell) p.arcaneSurgeBuffT=4;
  if (f.naturesReprisal && Math.random()<.25) wither(e,2);
  if (f.bornInTheShadows) e.blindT=4;
  if (f.worthyFoe) e.tauntedUntil=a.time+3;
  if (f.heartOfDestruction && (e.isBoss||e.isLeagueBoss) && !(a.timers.convergenceCd>a.time)) {
    a.timers.convergence=a.time+4;
    a.timers.convergenceCd=a.time+8;
  }
}

function wither(e,duration:number) {
  const stacks=e.withered??=[];
  if (stacks.length>=15) stacks.shift();
  stacks.push(duration);
}

on('ASCENDANCY_KILL', ({enemy:e,lifeRecovery})=>{
  const f=ascendancyFlags(), a=ascCombat(), p=runtime.player;
  a.timers.kill=a.time+4;
  if (f.headsman) {
    a.timers.speed=a.time+20;
    if (isElite(e)) a.timers.execute=a.time+20;
  }
  if (f.polymath) {
    if (lifeRecovery) p.hp=Math.min(p.maxHp,p.hp+p.maxHp*a.masteries/100);
    p.es=Math.min(p.maxEs,p.es+p.maxEs*a.masteries/100);
    p.mp=Math.min(p.effectiveMaxMp,p.mp+p.maxMp*a.masteries/100);
  }
});

type Resource = 'hp'|'es'|'mp';
function retainsLeech(st, resource:Resource) {
  return resource==='hp' ? st.asc.brutalFervour : resource==='es' && st.asc.soulDrinker;
}

export function handleLeech(st, value:number, resource:Resource='hp', instant=false) {
  if (!(value>0)) return;
  if (resource==='hp' && st.keystones.has('ghost_reaver')) resource='es';
  const p=runtime.player, g=st.gear;
  const max=resource==='hp'?st.fullLife:resource==='mp'?st.maxMp:st.maxEs;
  const limit=resource==='hp'?st.maxHp:resource==='mp'?st.effectiveMaxMp:st.maxEs;
  if (!max || !limit) return;
  const amount=Math.min(value,max*(resource==='hp' && st.asc.brutalFervour?.2:.1));
  const pct=(g.instantLeech||0)+(resource==='hp'?g.instantLifeLeech||0:0)+(st.asc.deathmarked?3*st.maxPower:0);
  const fraction=instant?1:Math.min(1,pct/100);
  if (fraction && p[resource]<limit) p[resource]=Math.min(limit,p[resource]+amount*fraction);
  if (fraction<1 && (p[resource]<limit || retainsLeech(st,resource))) {
    const remaining=amount*(1-fraction)/(.02*max);
    if (resource==='es') p.esLeechT=Math.max(p.esLeechT||0,remaining);
    ascCombat().leeches.push({resource,remaining});
  }
}

// Each hit has its own duration. Total recovery modifiers scale the rate, not the duration.
export function tickLeech(dt:number,st) {
  const a=ascCombat(), p=runtime.player, g=st.gear;
  if (!a.leeches.length) return;
  for (const resource of ['hp','mp','es'] as const) {
    const hp=resource==='hp', es=resource==='es';
    const max=hp?st.fullLife:es?st.maxEs:st.maxMp;
    const limit=hp?st.maxHp:es?st.maxEs:st.effectiveMaxMp;
    const retain=retainsLeech(st,resource);
    const rate=.02*max*(1+((hp?g.leechRecovery:es?g.esLeechRate:g.manaLeechRate)||0)/100);
    let cap=max*(es?.1:.2)*(1+((hp?g.lifeLeechCap:es?g.esLeechCap:g.manaLeechCap)||0)/100);
    if (hp && st.keystones.has('eternal_youth')) cap*=.5;
    if (es && st.keystones.has('ghost_reaver')) cap*=2;
    let recovery=0;
    for (const l of a.leeches) if (l.resource===resource) {
      recovery+=rate*Math.min(dt,l.remaining);
      l.remaining-=dt;
    }
    if (recovery && p[resource]<limit) p[resource]=Math.min(limit,p[resource]+Math.min(cap*dt,recovery));
    if (!retain && p[resource]>=limit) {
      for (const l of a.leeches) if (l.resource===resource) {
        if (hp && l.remaining>0) a.timers.filledLife=a.time+4;
        l.remaining=0;
      }
    }
  }
  a.leeches=a.leeches.filter(l=>l.remaining>0);
  if (!a.leeches.some(l=>l.resource==='es')) p.esLeechT=0;
}

export function mitigateElements(type:string,_dot:boolean,st:StatsMap) {
  const res=type==='chaos'?st.chaosRes:st.elementRes?.[type]??st.res;
  return 1-Math.max(-60,res)/100;
}

export function absorbAscendancyDamage(dmg:number,dot:boolean,st:StatsMap,type:string) {
  const f=st.asc, a=ascCombat();
  if (f.brutalFervour && a.leeches.length) dmg*=.9;
  if (f.aspectOfCarnage) dmg*=1.1;
  if (f.heartstopper) dmg*=a.time%10<5 ? (dot?1:.5) : (dot ? .25 : 1);
  if (f.opportunistic && nearby(runtime.player,240).filter(isElite).length>=2) dmg*=.65;
  if (!dot) {
    a.timers.hit=a.time+4;
    if (f.bastionOfElements && ['cold','fire','light'].includes(type)) {
      const amount=Math.min(a.aegis,dmg);
      dmg-=amount;
      a.aegis-=amount;
      if (!(a.timers.aegis>a.time) || a.aegis>0) a.timers.aegis=a.time+5;
    }
    if (f.windWard) { dmg*=1-.04*a.tailwind; a.tailwind=a.gale.length=0; }
  }
  return dmg;
}

export function tickAscendancy(dt: number, st: StatsMap, grounds = []) {
  const combat = ascCombat();
  const d = combat.dummy as Enemy;
  if (d) {
    for (const key of ['stunT','maimT','timeFreeze']) if (d[key]>0) d[key]-=dt;
    legacyScorch(d,st,Math.hypot(d.x-runtime.player.x,d.y-runtime.player.y)<=200);
    const damage = tickEnemyAilments(d,dt,false,st,fireDotResistanceMultiplier(d,st,getEnemyCurseModifiers(d,st).fireResDelta))+curseDotDamage(d,dt,st,grounds);
    updateEnemyCurses(d,dt,st);
    if (damage) {
      recordDummyDamage(damage);
      if (d.curse) d.curse.stored += damage*0.15;
    }
    if (!runtime.dummyDps.visible && !(d.foresight>0 || d.vulnerability>0) && !d.curse && !d.curses?.length && !d.bane && !d.ailments?.instances.length && !d.ailments?.hoarfrost) combat.dummy = null;
  }
  const a=combat, p=runtime.player, f=st.asc;
  a.moving=p.x!==a.lastX || p.y!==a.lastY;
  a.lastX=p.x; a.lastY=p.y;
  a.time+=dt;
  for (const r of a.recoup) {
    const cap=r.key==='hp'?p.maxHp:st.effectiveMaxMp;
    const gain=r.rate*Math.min(dt,r.remaining)*(r.key==='hp'?st.lifeRecovery:1);
    if (p[r.key]<cap) p[r.key]=Math.min(cap,p[r.key]+gain);
    r.remaining-=dt;
  }
  if (a.recoup.length) a.recoup=a.recoup.filter(r=>r.remaining>0);
  while (a.virtue.length && a.virtue[0]<=a.time) a.virtue.shift();
  if (!f.instrumentsOfVirtue) a.virtue.length=0;
  if (!f.instrumentsOfZeal) {
    a.fanatic=0;
    a.chargeTick=a.time+1;
    delete a.timers.fanatic;
    delete a.timers.zealAttack;
  } else while (a.chargeTick<=a.time) {
    if (a.timers.zealAttack>=a.chargeTick && ++a.fanatic===4) {
      a.fanatic=0;
      a.timers.fanatic=a.chargeTick+5;
    }
    a.chargeTick++;
  }
  tickLeech(dt,st);
  if (a.barkskin && f.mothersTeachings) {
    if (a.timers.attackHit>a.time) a.barkElapsed=0;
    else {
      a.barkElapsed+=dt;
      const gained=Math.floor(a.barkElapsed);
      a.bark=Math.min(10,a.bark+gained);
      a.barkElapsed-=gained;
    }
  }
  while (a.removedFlames[0]<=a.time) a.removedFlames.shift();
  if (st.onGround && !st.fungalGround) {
    const regen=.05*st.fullLife*(1+(st.gear.groundEffect||0)/100);
    if (!st.keystones.has('zealots_oath')) p.hp=Math.min(p.maxHp,p.hp+regen*dt*st.lifeRecovery);
    if (f.piousPath || st.keystones.has('zealots_oath')) {
      const extra=f.piousPath && !st.keystones.has('zealots_oath') ? st.fullLife*(.015+st.lifeRegenPct/100)+st.hpRegen : 0;
      p.es=Math.min(p.maxEs,p.es+(regen+extra)*dt);
    }
  }
  if (a.timers.aegis<=a.time) a.aegis=a.aegisMax;
  while (a.suppressed[0]<=a.time) a.suppressed.shift();
  while (a.defiance[0]<=a.time) a.defiance.shift();
  while (a.prevented[0]?.time<=a.time-10) a.prevented.shift();
  for (const hit of a.prevented) {
    if (f.untiring) p.hp=Math.min(p.maxHp,p.hp+hit.amount*.015*dt*st.lifeRecovery);
    if (hit.time>a.time-4 && st.keystones.has('divine_shield')) p.es=Math.min(p.maxEs,p.es+hit.amount*.03*dt);
  }
  if (st.keystones.has('divine_shield')) p.es=Math.min(p.es,st.armor);
  if (st.keystones.has('ghost_dance')) p.es=Math.min(p.es,st.eva);
  while (a.gale[0]<=a.time) a.gale.shift();
  a.tailwind=a.gale.length;
  const crossed=(period:number)=>Math.floor(a.time/period)>Math.floor((a.time-dt)/period);
  if (crossed(10) && f.harmonyOfPurpose) {
    const {id,duration}=SHRINE_LIST[Math.floor(Math.random()*SHRINE_LIST.length)];
    (runtime.activeShrines??={})[id]={id,t:duration,maxT:duration};
  }
  if (crossed(1)) {
    if (f.avidity && a.moving) gainCharge('frenzy',1,st);
    if (f.unflinching && a.timers.hit>a.time) gainCharge('end',1,st);
    if (f.witheringPresence) for (const e of nearby(p,240)) wither(e,15);
  }
  if (crossed(2) && st.keystones.has('ghost_dance')) a.shrouds=Math.min(3,a.shrouds+1);
  if (crossed(3)) for (const key of ['hp','mp']) {
    const n=(f.naturesAdrenaline?3:0)+(st.gear[key==='hp'?'lifeFlaskGen':'manaFlaskGen']||0);
    if (n) p.flasks[key]=Math.min(5,p.flasks[key]+n);
  }
  if (crossed(4) && f.timeOfNeed) {
    clearPlayerAilments(p);
    p.strongboxCurse=null;
    a.timeOfNeed=1;
  }
  if (f.timeOfNeed && a.timeOfNeed>0) {
    p.hp=Math.min(p.maxHp,p.hp+Math.min(dt,a.timeOfNeed)*p.maxHp*st.lifeRecovery);
    a.timeOfNeed-=dt;
  }
}
