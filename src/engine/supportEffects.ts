import { runtime, state } from '../state/store';
import { SUPPORT_GEMS } from '../data/supports';
import type { SupportDef, Enemy } from '../types';
import { TICK_RATE } from './clock';
import { cocLinks } from './castOnCrit';
import { castSkill } from './combat';
import { isWalkable } from './mapGen';

const elements = ['fire','cold','light'] as const;

export function startChannel(id:string, step:number, x:number, y:number) {
  const p = runtime.player;
  const elapsed = p.cwc?.id===id ? p.cwc.elapsed : 0;
  p.cwc = {id,elapsed,remaining:step+1/TICK_RATE,x,y};
}

export function tickSupportEffects(dt:number,st) {
  const p = runtime.player;
  for (const key of ['innervationT','esLeechT','devourIcd','crueltyT','traumaSupportT']) {
    if (p[key]>0) p[key]=Math.max(0,p[key]-dt);
  }
  if (!p.traumaSupportT) p.traumaSupportStacks=0;
  if (!p.crueltyT) p.crueltyPct=0;
  if (p.manaLeechPool>0) {
    const recovered = Math.min(p.manaLeechPool,st.effectiveMaxMp*0.2*dt);
    p.mp = Math.min(st.effectiveMaxMp,p.mp+recovered);
    p.manaLeechPool = p.mp>=st.effectiveMaxMp ? 0 : p.manaLeechPool-recovered;
  }
  if (p.intensityStacks>0) {
    p.intensityDistance += Math.hypot(p.x-p.intensityX,p.y-p.intensityY);
    p.intensityX=p.x;
    p.intensityY=p.y;
    p.intensityStacks = Math.max(0,p.intensityStacks-Math.floor(p.intensityDistance/160));
    p.intensityDistance %= 160;
  }
  if (p.trinityResonance) {
    const decay=Math.max(0,dt-p.resonanceT);
    p.resonanceT=Math.max(0,p.resonanceT-dt);
    if (decay) for (const k of elements) p.trinityResonance[k]=Math.max(0,p.trinityResonance[k]-5*decay);
  }
  if (p.voidCharges<4 && (p.voidRecharge-=dt)<=0) {
    p.voidCharges++;
    p.voidRecharge+=0.75;
  }
  const channel=p.cwc;
  if (!channel) return;
  channel.elapsed+=Math.min(dt,channel.remaining);
  const interval=SUPPORT_GEMS.cwc.cwcInterval;
  while (channel.elapsed>=interval-1e-9) {
    channel.elapsed-=interval;
    const links=cocLinks(channel.id,state.cocTriggers[channel.id]);
    if (!links.length) break;
    const index=(p.cocNext[channel.id]||0)%links.length;
    p.cocNext[channel.id]=(index+1)%links.length;
    castSkill(links[index],channel.x,channel.y,true,null,1,{triggerCooldown:interval});
  }
  if ((channel.remaining-=dt)<=1e-9) p.cwc=null;
}

export function addWither(e:Enemy,duration:number) {
  const stacks=e.withered??=[];
  if (stacks.length>=15) stacks.shift();
  stacks.push(duration);
}

export function impulse(e:Enemy,x:number,y:number,distance:number) {
  if (e.isDummy || e.inStasis) return;
  const scale=distance/(Math.hypot(e.x-x,e.y-y)||1)/0.12;
  e.impulse={x:(e.x-x)*scale,y:(e.y-y)*scale,remaining:0.12};
}

export function tickImpulse(e:Enemy,dt:number) {
  const v=e.impulse;
  if (!v) return;
  const step=Math.min(dt,v.remaining);
  const x=e.x+step*v.x, y=e.y+step*v.y;
  if (isWalkable(x,e.y)) e.x=x;
  if (isWalkable(e.x,y)) e.y=y;
  if ((v.remaining-=step)<=0) e.impulse=undefined;
}

export function supportHit(defs:SupportDef[],e:Enemy,hit,dmg:number,level:number,proxy:boolean,opts) {
  const p=runtime.player;
  for (const g of defs) {
    if (g.blindChance && Math.random()<g.blindChance) e.blindT=g.blindDuration;
    if (g.stunChance && !e.isPinnacleBoss && Math.random()<g.stunChance) e.stunT=Math.max(e.stunT||0,g.stunDuration);
    if (g.knockbackChance && Math.random()<g.knockbackChance) impulse(e,opts.originX??p.x,opts.originY??p.y,g.knockbackDist);
    if (g.witherOnHit && Math.random()<g.witherOnHit.chance) addWither(e,g.witherOnHit.duration);
    if (proxy) continue;
    if (g.buffOnHit==='cruelty') {
      p.crueltyPct=Math.min(32,320*dmg/Math.max(1,e.maxHp));
      p.crueltyT=4;
    }
    if (g.buffOnKillShocked && (e.isBoss||e.isLeagueBoss||e.isPinnacleBoss) && e.ailments?.shockEffect) p.innervationT=4;
    if (g.trinitySupport) {
      const highest=elements.reduce((a,b)=>(hit[b]||0)>(hit[a]||0) ? b : a);
      if (hit[highest]>0) {
        const bars=p.trinityResonance??={fire:0,cold:0,light:0};
        for (const k of elements) if (k!==highest) bars[k]=Math.min(g.trinitySupport.maxResonance,bars[k]+10);
        p.resonanceT=2;
      }
    }
    if (e.isDummy) continue;
    if (g.lifeOnHitBase) p.hp=Math.min(p.maxHp,p.hp+g.lifeOnHitBase+g.lifeOnHitPerLvl*level);
    if (g.manaLeechPct) p.manaLeechPool=Math.min(p.effectiveMaxMp||p.maxMp,(p.manaLeechPool||0)+dmg*g.manaLeechPct/100);
    if (g.esLeechPct && p.maxEs>0) {
      p.es=Math.min(p.maxEs,p.es+dmg*g.esLeechPct/100);
      p.esLeechT=2;
    }
  }
}
