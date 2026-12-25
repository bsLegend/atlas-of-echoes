import type { SkillDef, Projectile } from '../types';
import { runtime, state } from '../state/store';
import { nearbyTargets, persistentDummy } from './ascendancyEffects';
import { spread } from './ailments';
import { applyDamage, createHitBatch, damagePlayer, settleSplash, spawnProjectilePattern, getSuppProjMods } from './combat';
import { calculateSkillDamage, scaleDmgMap, evalLinear } from './skillDamage';
import { projectileWallTime } from './placement';
import { projectileContacts } from './spatial';
import { audio } from '../render/audio';

type Point = {x:number;y:number};
const distance = (a:Point,b:Point) => Math.hypot(a.x-b.x,a.y-b.y);
const along = (o:Point,a:number,d:number) => ({x:o.x+d*Math.cos(a),y:o.y+d*Math.sin(a)});
function nearest(at:Point,r:number) {
  return nearbyTargets(at,r).sort((a,b)=>distance(a,at)-distance(b,at))[0];
}
function flash(at:Point,r:number,color:string) {
  runtime.effects.push({mine:true,type:'nova',x:at.x,y:at.y,r,color,life:.24,maxLife:.24});
}

// Use simulation time and the zone's effect lifetime for every deferred impact.
export function delay<T extends object>(life:number,resolve:()=>void,visual?:T) {
  const effect = Object.assign({type:'gem_delay',mine:true,life,maxLife:life,resolve},visual);
  runtime.effects.push(effect);
  return effect;
}

export function ground(skillId:string,at:Point,r:number,life:number,dmg:number,proxyHit?) {
  const elem = skillId==='caustic_arrow' ? 'chaos' : skillId==='armageddon_brand' ? 'fire' : 'cold';
  runtime.effects.push({mine:true,type:'gem_ground',skillId,x:at.x,y:at.y,r,life,maxLife:life,tick:0,dmg,
    color:{cold:'#7dd3fc',chaos:'#a3e635',fire:'#f97316'}[elem],elem,proxyHit});
}

// Overlapping burning ground does not stack. Equal patches yield to the oldest.
function strongerBurn(ef) {
  const taken = new Set();
  const self = runtime.effects.indexOf(ef);
  runtime.effects.forEach((f,i)=>{
    if (f===ef || f.type!=='gem_ground' || f.elem!=='fire' || f.life<=0) return;
    if (f.dmg>ef.dmg || (f.dmg===ef.dmg && i<self)) for (const e of nearbyTargets(f,f.r)) taken.add(e);
  });
  return taken;
}

export function tickGround(ef,dt:number,batch:ReturnType<typeof createHitBatch>) {
  if (ef.skillId==='creeping_frost') {
    const target=nearest(ef,350);
    if (target) Object.assign(ef,along(ef,Math.atan2(target.y-ef.y,target.x-ef.x),Math.min(distance(ef,target),55*dt)));
  }
  ef.tick+=Math.min(dt,Math.max(0,ef.life+dt));
  // Burning ground resolves every step, so patches with different start times never overlap.
  const burn = ef.elem==='fire';
  if (!burn && ef.tick<.1 && ef.life>0) return;
  const taken = burn ? strongerBurn(ef) : null;
  const opts={...ef.proxyHit,isDot:true};
  for (const e of nearbyTargets(ef,ef.r)) {
    if (taken?.has(e)) continue;
    if (!e.inStasis && ef.elem==='cold') spread(e,[{type:'chill',magnitude:.3,remaining:.2,maxDuration:.2}]);
    if (ef.dmg) applyDamage(e,ef.dmg*ef.tick,ef.elem,[],ef.skillId,false,true,null,opts,batch);
  }
  ef.tick=0;
}

export function recordRemnant(e) {
  if (state.hotbar.includes('detonate_dead') || state.unlockedSkills.detonate_dead) {
    runtime.effects.push({type:'remnant',x:e.x,y:e.y,hp:e.maxHp,boss:e.isBoss||e.isLeagueBoss,life:5,maxLife:5});
  }
}

export function castModifiers(sk:SkillDef,at:Point) {
  const id=sk.id;
  if (id==='elemental_hit') {
    const p=runtime.player;
    const pool=['fire','cold','light'].filter(k=>k!==p.lastElementalHit);
    return {element:p.lastElementalHit=pool[Math.floor(Math.random()*pool.length)]};
  }
  if (id==='detonate_dead') {
    const corpse=runtime.effects.filter(f=>f.type==='remnant' && f.life>0 && distance(f,at)<sk.range)
      .sort((a,b)=>distance(a,at)-distance(b,at))[0];
    if (corpse) corpse.life=0;
    const target=nearest(at,sk.range);
    const hp=corpse?.hp ?? target?.maxHp ?? 0;
    // Cap the bonus at one maximum flat roll for the current gem level.
    const capped=corpse?.boss || nearbyTargets(corpse||at,sk.range).some(e=>e.isBoss||e.isLeagueBoss);
    return {corpseBonus:Math.min(.06*hp,capped?sk.baseMax:Infinity),corpse};
  }
  return {};
}

export function tickChannel(ef) {
  if (!ef.manual) return;
  const held=state.hotbar.some((id,i)=>id===ef.skillId &&
    (state.skillKeys[i]==='RMB' ? runtime.mouse.right : runtime.keys[state.skillKeys[i]]));
  if (!held) ef.life=0;
}

type Cast = {
  extraStages?:number;
  ancestralTargets:number;
  sk:SkillDef; skLvl:number; ox:number; oy:number; tx:number; ty:number; ang:number;
  baseDmg:number; dmgMap:Record<string,number>; elem:string; supps:string[]; isTriggered:boolean;
  hitOpts:Record<string,any>; pMods:ReturnType<typeof getSuppProjMods>; projSpdMult:number;
  aoeMult:number; durMult:number; stepCd:number; manual:boolean; dotDps:(n:number)=>number;
  recalc:(opts:Record<string,any>)=>ReturnType<typeof calculateSkillDamage>;
  aftershock:(x:number,y:number,r:number)=>void;
};

// Return false to continue through the ordinary spell, brand, dash or projectile path.
export function castActive(c:Cast) {
  const {sk,skLvl,ox,oy,tx,ty,ang,baseDmg,dmgMap,elem,supps,isTriggered,hitOpts,pMods,projSpdMult,aoeMult,durMult}=c;
  const id=sk.id, p=runtime.player, origin={x:ox,y:oy}, aim={x:tx,y:ty};
  const owner=hitOpts.fromTotemId;
  const radius=sk.range*aoeMult;
  const hit=(e,m=1,extra={},bd?)=>applyDamage(e,(bd?.totalDmg??baseDmg)*m,elem,supps,id,true,isTriggered,
    scaleDmgMap(bd?.dmgMap??dmgMap,m),{...hitOpts,...extra});
  function burst(at:Point,r:number,m=1,seen?:Set<any>) {
    flash(at,r,sk.color);
    for (const e of nearbyTargets(at,r)) {
      if (seen?.has(e)) continue;
      seen?.add(e);
      hit(e,m);
    }
  }
  function cone(r:number,width:number,m=1,bd?) {
    runtime.effects.push({mine:true,type:'gem_arc',x:ox,y:oy,r,ang,width,life:.19,maxLife:.19,color:sk.color});
    const targets=nearbyTargets(origin,r).filter(e=>Math.cos(Math.atan2(e.y-oy,e.x-ox)-ang)>=Math.cos(width/2));
    for (const e of targets) hit(e,m,{},bd);
    return targets.length;
  }
  function fire(at:Point,count:number,m=1,buildExtra?:Parameters<typeof spawnProjectilePattern>[0]['buildExtra'],{radial=false,direction=ang}={}) {
    const spd=sk.speed*projSpdMult;
    // Lightning Strike keeps its base flight time so projectile speed also scales reach.
    const life=sk.range/(id==='lightning_strike' ? sk.speed : spd);
    // Explicit pierce bonuses still resolve before chains.
    const innatePierce = id==='lightning_strike' && pMods.replacesPierce ? 0 : sk.pierces || 0;
    spawnProjectilePattern({ox:at.x,oy:at.y,ang:direction,baseCount:count,spd,spread:.16,
      dmg:baseDmg*m,dmgMap:scaleDmgMap(dmgMap,m),elem,supps,skillId:id,isTriggered,color:sk.color,
      life,pierces:innatePierce+pMods.extraPierce,canReturn:pMods.canReturn,
      returnDamageMult:pMods.returnDamageMult,chains:pMods.extraChains,fork:pMods.fork,
      pMods:radial?{...pMods,radial:true,extraProj:0}:pMods,proxyHit:hitOpts,buildExtra});
  }
  function lob(at:Point,to:Point,r:number,m=1,bounces=0) {
    const length=distance(at,to), time=Math.max(id==='molten_strike'?.24:.12,length/(sk.speed*projSpdMult));
    runtime.projectiles.push({x:at.x,y:at.y,vx:(to.x-at.x)/time,vy:(to.y-at.y)/time,
      life:time,flight:time,skillId:id,color:sk.color,dmg:baseDmg*m,elem,supps,isTriggered,
      dmgMap:scaleDmgMap(dmgMap,m,id==='molten_strike'?1:m),proxyHit:hitOpts,burstRadius:r,
      hops:bounces,hitSet:new Set(),ignited:false,pierces:0});
  }

  switch(id) {
    case 'whirling_blades': {
      const castId = runtime._castSeq = (runtime._castSeq || 0) + 1;
      const hitSet = new Set();
      const range = Math.min(sk.range, distance(origin,aim));
      // Unit velocity makes the first blocked tile's entry time a distance.
      const wall = projectileWallTime(ox,oy,Math.cos(ang),Math.sin(ang),range);
      const end = along(origin,ang,Math.min(range,Math.max(0,wall-.01)));
      audio.playDash();
      runtime.effects.push({mine:true,type:'beam',x1:ox,y1:oy,x2:end.x,y2:end.y,life:.22,maxLife:.22,color:sk.color});
      // Resolve the swept path in contact order within the movement action.
      for (const {target,t} of projectileContacts(ox,oy,end.x,end.y,40,hitSet)) {
        if (hitSet.has(target.id)) continue;
        hitSet.add(target.id);
        if (!isTriggered) {
          p.x = ox + (end.x-ox)*t;
          p.y = oy + (end.y-oy)*t;
        }
        hit(target,1,{castId});
      }
      if (!isTriggered) Object.assign(p,end,{aimAng:ang});
      return true;
    }
    case 'double_strike':
    case 'lightning_strike':
    case 'molten_strike':
    case 'frost_blades': {
      const reach=sk.meleeRange || 105;
      const e=nearbyTargets(origin,reach).filter(t=>Math.cos(Math.atan2(t.y-oy,t.x-ox)-ang)>=0)
        .sort((a,b)=>distance(a,aim)-distance(b,aim))[0];
      const strike=(blow=hitOpts.strike)=>{
        if (!e || e.dead) return;
        const bleed=id==='double_strike' && e.ailments?.bleedStacks;
        const roll=Math.random();
        hit(e,1,{strike:blow},bleed?c.recalc({bleedBonus:evalLinear(4,113,skLvl)*(1-roll)+evalLinear(6,169,skLvl)*roll}):undefined);
        settleSplash(blow,e);
        flash(e,38,sk.color);
      };
      strike();
      if (id==='double_strike' && e) delay(.09,()=>strike({hits:[]}));
      if (id==='lightning_strike') {
        fire(origin,sk.proj);
        if (c.ancestralTargets>0) {
          // Exclude the actual melee target even when the cursor is beyond it.
          const candidates=nearbyTargets(origin,Math.max(220,sk.range*1.25));
          const primary=e ?? candidates.sort((a,b)=>distance(a,aim)-distance(b,aim))[0];
          const extras=candidates.filter(t=>t.id!==primary.id)
            .sort((a,b)=>distance(a,origin)-distance(b,origin)).slice(0,c.ancestralTargets);
          for (const target of extras) {
            const direction=Math.atan2(target.y-oy,target.x-ox);
            hit(target,1,{fromAncestral:true});
            flash(target,38,sk.color);
            fire(origin,sk.proj,1,undefined,{direction});
          }
          settleSplash(hitOpts.strike,origin);
        }
      }
      if (id==='frost_blades' && e) fire(along(e,ang,30),sk.proj,1,()=>({hitSet:new Set([e.id])}));
      if (id==='molten_strike' && e) {
        const n=Math.max(1,sk.proj+pMods.extraProj);
        for (let i=0;i<n;i++) lob(e,along(e,i*2*Math.PI/n,35+Math.random()*65),65*aoeMult,.5);
      }
      audio.playKnifeFan();
      break;
    }
    case 'reave': {
      let buff=runtime.effects.find(f=>f.type==='reave' && f.owner===owner);
      const n=cone(radius*Math.sqrt(1+.5*(buff?.stages||0)),2.65);
      if (n) {
        if (!buff) runtime.effects.push(buff={type:'reave',stages:0,owner});
        buff.stages=Math.min(4,buff.stages+n);
        buff.life=buff.maxLife=3;
      }
      audio.playKnifeFan();
      break;
    }
    case 'earthquake': {
      const at=along(origin,ang,Math.min(distance(origin,aim),75));
      burst(at,radius);
      c.aftershock(at.x,at.y,radius);
      if (!runtime.effects.some(f=>f.fissure && f.owner===owner))
        delay(1,()=>burst(at,radius*1.6,2.5),{...at,r:radius,fissure:true,owner,color:sk.color});
      audio.playSlam();
      break;
    }
    case 'tectonic_slam': {
      const caster=owner==null?p:runtime.totems.find(t=>t.id===owner);
      if (!caster) break;
      caster.tectonicCount=((caster.tectonicCount||0)+1)%3;
      let charged=!caster.tectonicCount;
      if (!charged && owner==null && p.charges?.end>0) { p.charges.end--; charged=true; }
      if (!charged && caster.traumaStacks>0) { caster.traumaStacks--; charged=true; }
      const seen=new Set(), r=80*aoeMult*(charged?Math.sqrt(1.2):1);
      const branches=charged || Math.random()<.35 ? [-.52,0,.52] : [0];
      for (let i=1;i<=4;i++) for (const a of i===1?[0]:branches) {
        const at=along(origin,ang+a,i*70);
        delay(.045*i,()=>burst(at,r,charged?1.2:1,seen));
      }
      c.aftershock(tx,ty,r);
      audio.playSlam();
      break;
    }
    case 'incinerate':
    case 'blade_flurry':
    case 'scourge_arrow': {
      let ch=runtime.effects.find(f=>f.type==='gem_channel' && f.owner===owner && f.skillId===id);
      if (!ch) runtime.effects.push(ch={type:'gem_channel',owner,skillId:id,manual:c.manual,stages:0});
      ch.life=ch.maxLife=c.stepCd+.08;
      const maxStages=sk.stages+(c.extraStages||0);
      const stage=ch.stages=Math.min(maxStages,ch.stages+1);
      const full=stage===maxStages;
      if (id==='incinerate') cone(radius,.45+.14*stage,1+.25*stage);
      if (id==='blade_flurry') cone(radius,1.9,1+.2*stage);
      ch.resolve=()=>{
        if (id==='incinerate') cone(radius*1.4,1.8,1+5*stage/sk.stages);
        if (id==='blade_flurry' && full) { cone(radius,2,2.2); cone(radius,2,2.2); }
        if (id==='scourge_arrow') {
          const m=1+1.5*stage;
          fire(origin,1,m,()=>({pierces:Infinity}));
          for (let i=1;i<=stage;i++) {
            const at=along(origin,ang,i*Math.min(sk.range,Math.max(120,distance(origin,aim)))/stage);
            delay(distance(origin,at)/(sk.speed*projSpdMult),()=>delay(.35,()=>{
              flash(at,45*aoeMult,sk.color);
              fire(at,8,m,()=>({life:.35}),{radial:true});
            },{...at,pod:true,color:sk.color}));
          }
        }
      };
      if (full && !ch.manual) ch.life=0;
      if (id==='blade_flurry') audio.playKnifeFan();
      else if (id==='incinerate') audio.playFire();
      else audio.playBow();
      break;
    }
    case 'galvanic_arrow':
      cone(170*projSpdMult*aoeMult,1.35,1,c.recalc({cone:true}));
      return false;
    case 'rolling_magma':
    case 'blazing_salvo':
    case 'forbidden_rite':
    case 'volatile_dead': {
      const n=Math.max(1,sk.proj+pMods.extraProj);
      const d=Math.min(sk.range,distance(origin,aim));
      for (let i=0;i<n;i++) {
        const angle=ang+(i-(n-1)/2)*(id==='blazing_salvo'?.075:.16);
        if (id==='volatile_dead') lob(along(aim,i*2*Math.PI/n,38),aim,85*aoeMult);
        else if (id==='rolling_magma') lob(origin,along(origin,angle,Math.min(180,Math.max(50,d))),95*aoeMult,1,2+pMods.extraChains);
        else lob(origin,along(origin,angle,d),85*aoeMult);
      }
      if (id==='forbidden_rite') {
        for (const e of nearbyTargets(origin,sk.range,4)) lob(origin,{x:e.x,y:e.y},85*aoeMult);
        if (owner==null && runtime.mode==='map') damagePlayer(.4*p.maxHp,true,{dmgType:'chaos',source:sk.name});
      }
      if (id==='forbidden_rite') audio.playMagic(); else audio.playFire();
      break;
    }
    case 'cold_snap':
    case 'vortex': {
      const at=id==='cold_snap' ? aim :
        runtime.projectiles.find(pr=>pr.isFrostbolt && distance(pr,aim)<180) || origin;
      ground(id,at,radius,(id==='cold_snap'?4:3)*durMult,c.dotDps(sk.dot),hitOpts);
      burst(at,radius);
      audio.playShatter();
      break;
    }
    case 'shock_nova':
      flash(origin,radius,sk.color);
      for (const e of nearbyTargets(origin,radius)) if (distance(e,origin)>=radius*.55) hit(e,1,{shockRing:true});
      delay(.065,()=>burst(origin,radius*.8));
      audio.playLightning();
      break;
    case 'bladefall':
      for (let i=-2;i<=2;i++) {
        const at=along(aim,ang,i*56);
        delay(.09*(i+3),()=>{
          burst(at,90*aoeMult);
          runtime.effects.push({mine:true,...at,type:'lingering_blade',life:5,maxLife:5,color:sk.color});
        });
      }
      audio.playKnifeFan();
      break;
    case 'hexblast':
    case 'detonate_dead':
      burst(aim,radius);
      if (id==='hexblast') audio.playMagic(); else audio.playFire();
      break;
    default: return false;
  }
  return true;
}

export function advanceLob(pr:Projectile,dt:number) {
  if (pr.skillId==='volatile_dead') {
    pr.age=(pr.age||0)+dt;
    const target=nearest(pr,500);
    if (pr.age>=4) return true;
    if (!target) return false;
    const d=distance(pr,target);
    Object.assign(pr,along(pr,Math.atan2(target.y-pr.y,target.x-pr.x),Math.min(d,340*dt)));
    if (d>22+340*dt) return false;
  } else {
    const step=Math.min(pr.life,dt);
    pr.x+=pr.vx*step;
    pr.y+=pr.vy*step;
    pr.life-=step;
    if (pr.life>1e-9) return false;
  }
  if (pr.skillId==='molten_strike' && !pr.bounced) {
    pr.bounced=true;
    pr.life=pr.flight=.10;
    pr.vx*=.3;
    pr.vy*=.3;
    return false;
  }
  projectileBurst(pr,pr);
  if (!pr.hops) return true;
  pr.hops--;
  pr.life=pr.flight;
  return false;
}

export function projectileBurst(pr:Projectile,at:Point,batch?:ReturnType<typeof createHitBatch>) {
  const {skillId:id,burstRadius:r,proxyHit}=pr;
  flash(at,r,pr.color);
  const targets=nearbyTargets(at,r);
  if (targets.length>1) batch ??= createHitBatch(pr.supps ?? []);
  for (const e of targets) applyDamage(e,pr.dmg,pr.elem,pr.supps,id,true,pr.isTriggered,pr.dmgMap,
    {...proxyHit,projectile:true,projectileSource:pr,distance:pr.distTraveled},batch);
  if (pr.groundLife) ground(id,at,r,pr.groundLife,pr.groundDps,proxyHit);
}

/** Arrows stuck in each enemy. `last` is the newest and carries the shared visual. */
export function fuseStacks() {
  const stacks = new Map<object,{count:number;last:object}>();
  for (const f of runtime.effects) if (f.fuse) {
    const stack=stacks.get(f.target);
    if (stack) { stack.count++; stack.last=f; }
    else stacks.set(f.target,{count:1,last:f});
  }
  return stacks;
}

const MAX_FUSES = 20;
// Each arrow burns and explodes on its own. The projectile may fly on, so keep its state at impact.
export function embedFuse(pr:Projectile,target) {
  if (target.isDummy) target=persistentDummy(target);
  if (runtime.effects.filter(f=>f.fuse && f.target===target).length>=MAX_FUSES) return;
  const arrow={...pr};
  delay(1,()=>projectileBurst(arrow,target),{target,fuse:true,color:pr.color});
}
