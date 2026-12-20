import { SHRINE_LIST } from '../data/mapEvents';
import { curseDotDamage, updateEnemyCurses } from './curses';
import type { StatsMap } from '../types';
import { PASSIVE_NODES } from '../data/passiveTree';
import { on } from '../events';
import { state, runtime } from '../state/store';
import { ascendancyFlags, currentAscendancy } from './ascendancy';
import { findEnemiesNear } from './spatial';
import { legacyScorch, tickEnemyAilments } from './ailments';
import type { Enemy } from '../types';
import { gainCharge, recordDummyDamage } from './combat';
type Point = { x: number, y: number };
function freshCombat() {
  return {
    grid:runtime.grid, owner:state, id:state.ascendancyId, time:0,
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
  for (const n of currentAscendancy()?.nodes ?? []) {
    if (n.stats && state.allocatedAscendancyNodes.includes(n.id)) apply(n.stats);
  }
  if (f.bastionOfElements) {
    const cap=75*(state.allocatedNodes.filter(id=>PASSIVE_NODES[id]?.type==='notable').length+
      currentAscendancy().nodes.filter(n=>n.type==='major' && state.allocatedAscendancyNodes.includes(n.id)).length);
    if (cap!==a.aegisMax) a.aegis=a.aegisMax=cap;
  }
  let more = f.aspectOfCarnage ? 1.4 : 1;
  if (f.polymath) {
    a.masteries = new Set(Object.keys(state.allocatedMasteries).map(id=>PASSIVE_NODES[id]?.masteryCat)).size;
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

export function onAscendancyHit(e,dmg:number,crit:boolean,spell:boolean) {
  const f=ascendancyFlags(), a=ascCombat(), p=runtime.player;
  if (f.mistwalker && crit) { p.elusiveT=5; p.elusiveEffect=100; }
  if (f.unstableInfusion && !crit && Math.random()<.30) gainCharge('power');
  if (f.arcaneBlessing && spell) p.arcaneSurgeBuffT=4;
  if (f.naturesReprisal && Math.random()<.25) wither(e,2);
  if (f.bornInTheShadows) e.blindT=4;
  if (f.worthyFoe) e.tauntedUntil=a.time+3;
  if (f.soulDrinker) p.es=Math.min(p.maxEs,p.es+dmg*.02);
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

on('ASCENDANCY_KILL', e=>{
  const f=ascendancyFlags(), a=ascCombat(), p=runtime.player;
  a.timers.kill=a.time+4;
  if (f.headsman) {
    a.timers.speed=a.time+20;
    if (isElite(e)) a.timers.execute=a.time+20;
  }
  if (f.polymath) {
    p.hp=Math.min(p.maxHp,p.hp+p.maxHp*a.masteries/100);
    p.es=Math.min(p.maxEs,p.es+p.maxEs*a.masteries/100);
    p.mp=Math.min(p.effectiveMaxMp,p.mp+p.maxMp*a.masteries/100);
  }
  if (f.endlessHunger && e._lastOverkill>0) handleLeech(e._lastOverkill*.2,false);
});

export function handleLeech(value:number,instant:boolean,shield=false) {
  const p=runtime.player, f=ascendancyFlags();
  const amount=value*(instant?1:f.goreDancer ? .454 : .22);
  if (shield) p.es=Math.min(p.maxEs,p.es+amount);
  else p.hp=Math.min(p.maxHp,p.hp+amount);
}

export function mitigateElements(type:string,_dot:boolean,st:StatsMap) {
  const res=type==='chaos'?st.chaosRes:st.elementRes?.[type]??st.res;
  return 1-Math.max(-60,res)/100;
}

export function absorbAscendancyDamage(dmg:number,dot:boolean,st:StatsMap,type:string) {
  const f=st.asc, a=ascCombat();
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
    const damage = tickEnemyAilments(d,dt,false,st)+curseDotDamage(d,dt,st,grounds);
    updateEnemyCurses(d,dt,st);
    if (damage) {
      recordDummyDamage(damage);
      if (d.curse) d.curse.stored += damage*0.15;
    }
    if (!runtime.dummyDps.visible && !(d.foresight>0 || d.vulnerability>0) && !d.curse && !d.curses?.length && !d.bane && !d.ailments?.instances.length) combat.dummy = null;
  }
  const a=combat, p=runtime.player, f=st.asc;
  a.moving=p.x!==a.lastX || p.y!==a.lastY;
  a.lastX=p.x; a.lastY=p.y;
  a.time+=dt;
  if (f.sanctuary && !a.moving) a.timers.ground=a.time+(f.piousPath?4:.1);
  if (f.sanctuary && a.timers.ground>a.time) {
    p.hp=Math.min(p.maxHp,p.hp+.05*p.maxHp*dt*st.lifeRecovery);
    if (f.piousPath) p.es=Math.min(p.maxEs,p.es+(.05*p.maxHp+p.maxHp*(.015+st.lifeRegenPct/100)+st.hpRegen)*dt);
  }
  if (a.timers.aegis<=a.time) a.aegis=a.aegisMax;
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
  if (crossed(3) && f.naturesAdrenaline) for (const key of ['hp','mp']) p.flasks[key]=Math.min(5,p.flasks[key]+3);
  if (crossed(4) && f.timeOfNeed) {
    p.bleedT=p.poisonT=p.strongboxIgniteT=p.freezeT=0;
    p.strongboxCurse=null;
    a.timeOfNeed=1;
  }
  if (f.timeOfNeed && a.timeOfNeed>0) {
    p.hp=Math.min(p.maxHp,p.hp+Math.min(dt,a.timeOfNeed)*p.maxHp*st.lifeRecovery);
    a.timeOfNeed-=dt;
  }
}
