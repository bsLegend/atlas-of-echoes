import type { StatsMap } from '../types';
import { runtime } from '../state/store';
import { ascCombat } from './ascendancyEffects';

export function recoveringFromHit() {
  const {timers,time}=ascCombat();
  return timers.stunEnd>time || timers.blockEnd>time;
}

// A blocked stunning hit causes block recovery without triggering "when stunned" effects.
export function resolvePlayerStun(st:StatsMap, damage:number, type:string, blocked:boolean) {
  const clock=ascCombat();
  const {time,timers}=clock;
  const {gear:g,asc,masteryFlags:flags}=st;
  const p=runtime.player;
  if (damage<=0 || st.keystones.has('unwavering') || asc.unstoppable ||
      (asc.vileBastion && p.es>0) || (asc.endlessHunger && clock.leeches.length) ||
      (type==='phys' && flags.has('physical_stun_immunity')) ||
      (flags.has('first_stun_immunity') && !(timers.hit>time))) return false;
  const increased=(g.stunThreshold||0)+(flags.has('rage_threshold')?p.rage||0:0);
  const threshold=(st.stunLifeBase+(flags.has('es_threshold')?p.maxEs*.5:0))*(1+increased/100);
  const chance=200*damage/Math.max(1,threshold);
  if (chance<20 || (chance<100 && Math.random()*100>=chance) ||
      (g.avoidStun && Math.random()*100<g.avoidStun) || (p.es>0 && Math.random()<.5)) return false;
  const casting=timers.casting>time;
  if (casting && g.ignoreCastingStun && Math.random()*100<g.ignoreCastingStun) return false;
  const recovery=(g.stunRecovery||0)+(blocked?g.blockRecovery||0:0)+(g.fortifyRecovery||0)*st.fortifyStacks;
  const duration=.35/(1+recovery/100);
  if (blocked) {
    timers.blockEnd=Math.max(timers.blockEnd||0,time+duration);
    return false;
  }
  timers.stunEnd=Math.max(timers.stunEnd||0,time+duration);
  timers.stunned=time+4;
  timers.stunRegen=time+1;
  if (casting) timers.stunnedCasting=time+4;
  timers.casting=0;
  p.channelTime=0;
  clock.cry.pending=null;
  if (flags.has('stun_adrenaline') && !(p.adrenalineT>0)) p.adrenalineT=duration*20;
  return true;
}
