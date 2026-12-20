import { clearDamagingAilments } from './playerAilments';
import { runtime } from '../state/store';
import { ascCombat, nearbyTargets } from './ascendancyEffects';

export function beginWarcry(params,level:number) {
  ascCombat().cry.pending={time:params.stepCd,level,area:params.aoeMult,duration:params.durMult};
}

export function tickWarcry(dt:number,st) {
  const a=ascCombat(), c=a.cry, pending=c.pending;
  while (c.uses[0]<=a.time) c.uses.shift();
  if (!pending || (pending.time-=dt)>1e-8) return;
  c.pending=null;
  const p=runtime.player, g=st.gear;
  const radius=300*pending.area;
  const targets=nearbyTargets(p,radius,Infinity);
  let power=0;
  for (const e of targets) {
    if (e.inStasis || e.dead) continue;
    power+=e.isBoss||e.isLeagueBoss||e.rogueExile||e.isDummy?20:e.rarity==='rare'?10:e.rarity==='magic'?2:1;
    const until=a.time+3*(1+(g.tauntDuration||0)/100);
    c.taunts.set(e,until);
    e.tauntedUntil=Math.max(e.tauntedUntil||0,until);
    if (st.masteryFlags.has('cry_debilitate')) e.debilitatedT=Math.max(e.debilitatedT||0,1);
  }
  power=st.asc.sioneSunsRoar?Infinity:Math.max(st.masteryFlags.has('cry_minimum')?10:0,Math.floor(power*(1+(g.warcryPower||0)/100)));
  c.uses.push(a.time+4);
  const bonus=st.masteryFlags.has('cry_extra') && Math.random()<.1?3:0;
  c.exerts=(2+(g.extraExert||0)+bonus)*(st.asc.warBringer?2:1);
  const duration=(2.5+.9*(Math.min(20,pending.level)-1)/19)*pending.duration;
  const speed=3*Math.floor(Math.min(30,power)/5)*(1+(g.warcryBuff||0)/100);
  if (!st.keystones.has('call_to_arms')) {
    if (!(a.timers.cry>a.time)) c.start=a.time;
    c.speed=speed;
    a.timers.cry=a.time+duration;
  }
  for (const ph of runtime.phantasms||[]) if (Math.hypot(ph.x-p.x,ph.y-p.y)<=radius) {
    ph.cryUntil=a.time+duration;
    ph.crySpeed=speed;
  }
  if (g.cryHeal && st.lifeRecovery) p.hp=Math.min(st.maxHp,p.hp+st.fullLife*g.cryHeal/100);
  if (st.masteryFlags.has('cry_cleanse')) clearDamagingAilments(p);
  if (st.masteryFlags.has('cry_rage') && power>=5) {
    p.rage=Math.min(st.maxRage,st.rage+Math.min(5,Math.floor(power/5)));
    p.rageDecayDelay=2+(g.rageDelay||0);
  }
  runtime.effects.push({type:'nova',x:p.x,y:p.y,r:radius,life:.35,maxLife:.35,color:'#f59e0b'});
}

export function consumeExertion(sk,st,repeated:boolean) {
  const c=ascCombat().cry;
  if (!c.exerts || repeated || !sk.tags.includes('Melee') || sk.kind!=='attack' ||
      sk.tags.some(tag=>['Channelling','Retaliation','Vaal'].includes(tag)) ||
      (sk.tags.includes('Travel') && st.masteryFlags.has('cry_no_travel'))) return false;
  c.exerts--;
  return true;
}
