import { ECHO_TWISTER as T } from '../data/skills';
import { runtime } from '../state/store';
import type { Enemy, Projectile } from '../types';
import { simulation } from './clock';
import { applyDamage, createHitBatch } from './combat';
import { isWalkable } from './placement';
import { findEnemiesNear } from './spatial';
import { impulse } from './supportEffects';

/** Projectile fields for twister number `index` of a cast. The spawner supplies the origin. */
export function twisterFields(index:number, ang:number, castId:number, speed:number, radius:number, durMult:number) {
  return {
    isEchoTwister:true, castId, pulseTimer:0, pulseRadius:radius,
    twister:{ang, speed, radius, age:0, turnAt:T.outTime*durMult, minLife:T.minLife*durMult,
      side:index%2 ? -1 : 1, period:T.periods[index%T.periods.length], weave:1}
  };
}

export const twisterLifetime = (durMult:number) => Math.max(2*T.outTime,T.minLife)*durMult;

/** Ends the oldest twisters beyond the cap. Call it outside the projectile loop. */
export function capTwisters() {
  const shots = runtime.projectiles;
  let count = 0;
  for (let i=shots.length-1; i>=0; i--) if (shots[i].isEchoTwister && ++count>T.cap) shots.splice(i,1);
}

/** Places a twister by its age. The echo runs the outward path backwards, so no history is needed. */
export function moveTwister(pr:Projectile, dt:number) {
  const t = pr.twister, cos = Math.cos(t.ang), sin = Math.sin(t.ang);
  const elapsed = () => Math.max(0,t.age<=t.turnAt ? t.age : 2*t.turnAt-t.age);
  const at = (u:number, weave:number) => {
    const side = t.side*T.weave*Math.sin(2*Math.PI*u/t.period)*Math.min(1,u/T.weaveStart)*weave;
    return {x:pr.originX+cos*t.speed*u-sin*side, y:pr.originY+sin*t.speed*u+cos*side};
  };
  const open = (u:number, weave:number) => { const p = at(u,weave); return isWalkable(p.x,p.y); };

  const before = t.age;
  t.age += dt;
  // Turn at the last open point so the echo never starts inside the wall.
  if (t.age<=t.turnAt && !open(t.age,0)) t.turnAt = before;
  const u = elapsed();

  // Look a little ahead, so a side wall flattens the weave before it is reached.
  const ahead = Math.max(0,u+(t.age<=t.turnAt ? T.weaveEase : -T.weaveEase));
  const step = dt/T.weaveEase;
  t.weave = open(u,1) && open(ahead,1) ? Math.min(1,t.weave+step) : Math.max(0,t.weave-step);
  while (t.weave>0 && !open(u,t.weave)) t.weave = t.weave>.1 ? t.weave*.8 : 0;

  const p = at(u,t.weave), dx = p.x-pr.x, dy = p.y-pr.y;
  // Drawing and Split read the velocity, so a twister spinning in place keeps its last one.
  if (Math.hypot(dx,dy)>.01) { pr.vx = dx/dt; pr.vy = dy/dt; }
  pr.x = p.x; pr.y = p.y;
  const grown = Math.max(0,Math.min(1,(t.age-t.turnAt)/T.growTime));
  pr.pulseRadius = t.radius*(1+(T.echoScale-1)*grown);
  pr.life = Math.max(2*t.turnAt,t.minLife)-t.age;
  if (pr.life<1e-9) pr.life = 0;
}

function pull(e:Enemy, pr:Projectile) {
  // An impulse already running, such as Knockback Support's, takes precedence.
  if (e.dead || e.isBoss || e.isLeagueBoss || e.isPinnacleBoss || e.impulse) return;
  const distance = Math.min(T.pull,Math.hypot(e.x-pr.x,e.y-pr.y))*(e.rarity==='rare' ? T.rarePull : 1);
  if (distance>0) impulse(e,pr.x,pr.y,-distance);
}

/** Hits everything in the twister. `seen` holds the time of each target's last hit from this cast. */
export function pulseTwister(pr:Projectile, dt:number, seen:Map<any,number>) {
  pr.pulseTimer -= dt;
  if (pr.pulseTimer>0) return;
  pr.pulseTimer += T.checkInterval;
  const now = simulation.time, r = pr.pulseRadius;
  const ready = (id:any) => {
    if (now-(seen.get(id) ?? -99)<T.hitInterval-.005) return false;
    seen.set(id,now);
    return true;
  };
  const hit = (target:any, batch?:ReturnType<typeof createHitBatch>) => applyDamage(target,pr.dmg,pr.elem,pr.supps,pr.skillId,
    pr.canCombo!==false,pr.isTriggered,pr.dmgMap || null,
    {...pr.proxyHit,projectile:true,projectileSource:pr,distance:pr.distTraveled},batch);
  // Bodies above 60 units are widened by the search itself.
  const targets = findEnemiesNear(pr.x,pr.y,r+60,Infinity)
    .filter(e=>Math.hypot(e.x-pr.x,e.y-pr.y)<=r+(e.r || 15) && ready(e.id));
  const batch = targets.length>1 ? createHitBatch(pr.supps) : undefined;
  for (const e of targets) {
    if (e.dead) continue;
    hit(e,batch);
    pull(e,pr);
  }
  if (runtime.mode==='hideout') {
    const dummy = runtime.props.find(p=>p.type==='dummy');
    if (dummy && Math.hypot(dummy.x-pr.x,dummy.y-pr.y)<=r+24 && ready('dummy')) hit({isDummy:true,x:dummy.x,y:dummy.y});
  }
}
