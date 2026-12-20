import { runtime } from '../state/store';
import { ascCombat, nearbyTargets } from './ascendancyEffects';
import { applyDamage, gainCharge } from './combat';
import { calculateSkillDamage } from './skillDamage';

export type Device={
  x:number;y:number;kind:'mine'|'trap';id:string;level:number;links:string[];
  age:number;life:number;radius:number;reservation:number;costsLife:boolean;
  armed:boolean;sequence:boolean;repeat:boolean;spires:{life:number;next:number}[];
};

export function mineReservation(st,params) {
  return Math.ceil(params.manaCost/(1+((st.gear.mineEfficiency||0)+st.resEff)/100));
}

export function throwDevice(sk,level,params,st,tx:number,ty:number) {
  const a=ascCombat(),g=st.gear,p=runtime.player,mine=sk.type==='mine';
  const d=Math.hypot(tx-p.x,ty-p.y), scale=Math.min(1,sk.range/Math.max(1,d));
  const cap=mine?15+(g.extraMines||0):15+(g.extraTraps||0);
  const count=!mine && st.masteryFlags.has('extra_traps') && Math.random()<.05?5:1;
  for (let i=0;i<count;i++) {
    if (a.devices.filter(v=>v.kind===sk.type).length>=cap) a.devices.splice(a.devices.findIndex(v=>v.kind===sk.type),1);
    const offset=i?36:0;
    a.devices.push({x:p.x+(tx-p.x)*scale+offset*Math.cos(i*Math.PI/2),y:p.y+(ty-p.y)*scale+offset*Math.sin(i*Math.PI/2),
      kind:sk.type,id:sk.id,level,links:params.supps,age:0,life:mine?5*(1+(g.mineDuration||0)/100):4,
      radius:params.aoeMult*(mine?150+25*(level-1)/19:120),reservation:mine?mineReservation(st,params):0,
      costsLife:params.costsLife||st.keystones.has('blood_magic'),armed:false,sequence:false,repeat:false,spires:[]});
  }
}

export function detonateMines() {
  const a=ascCombat();
  for (const v of a.devices) if (v.kind==='mine' && v.armed) v.sequence=true;
}

export function mineAura(target,st,outgoing=false) {
  if (!target) return 0;
  let count=0;
  for (const v of ascCombat().devices) if (v.kind==='mine' && v.armed && (v.x-target.x)**2+(v.y-target.y)**2<=300**2) count++;
  if (!count) return 0;
  const effect=1+(st.gear.mineAura||0)/100;
  const mastery=st.masteryFlags.has(outgoing?'mine_dealt':'mine_taken')?Math.min(10,2*count*effect):0;
  return (mastery+(outgoing?0:Math.min(150,3*count*effect)))/100;
}

export function destroyDevices(at,radius:number,st) {
  const a=ascCombat();
  a.devices=a.devices.filter(v=>!v.armed || v.age<.5 || v.spires.length ||
    st.masteryFlags.has(v.kind+'_immune') || Math.hypot(v.x-at.x,v.y-at.y)>radius);
}

function blast(v:Device,at,radius:number,st) {
  const mine=v.kind==='mine';
  const damage=calculateSkillDamage(runtime.player,v.id,st,v.links,v.level);
  runtime.effects.push({type:'nova',x:at.x,y:at.y,r:radius,life:.2,maxLife:.2,color:mine?'#c4b5fd':'#67e8f9'});
  for (const enemy of nearbyTargets(at,radius,Infinity))
    applyDamage(enemy,damage.totalDmg,'light',v.links,v.id,false,true,damage.dmgMap,{device:v.kind,skLvl:v.level});
}

function trigger(v:Device,st,enemy:boolean) {
  const a=ascCombat(),g=st.gear,p=runtime.player;
  v.armed=false;
  a.trapTimes.push(a.time+4);
  if (enemy) {
    if (g.trapHeal && st.lifeRecovery) p.hp=Math.min(st.maxHp,p.hp+g.trapHeal);
    if (g.trapPower && Math.random()*100<g.trapPower) gainCharge('power',1,st);
    if (g.trapFrenzy && Math.random()*100<g.trapFrenzy) gainCharge('frenzy',1,st);
  }
  v.spires.push({life:3.5*(1+st.skillDurationPct/100),next:0});
  if (g.trapRepeat && Math.random()*100<g.trapRepeat) {
    v.spires.push({life:3.5*(1+st.skillDurationPct/100),next:.1});
    a.trapTimes.push(a.time+4);
  }
  if (st.asc.chainReaction) for (const other of a.devices) {
    if (other.kind==='trap' && other.armed && Math.hypot(other.x-v.x,other.y-v.y)<=100) trigger(other,st,false);
  }
}

export function tickDevices(dt:number,st) {
  const a=ascCombat(),g=st.gear;
  while (a.trapTimes[0]<=a.time) a.trapTimes.shift();
  while (a.mineTimes[0]<=a.time) a.mineTimes.shift();
  if (a.moving && st.masteryFlags.has('mine_move')) detonateMines();
  a.detonation=Math.max(0,a.detonation-dt);
  if (!a.devices.length) return;
  for (const v of a.devices) {
    v.age+=dt;
    if (v.age<.2) continue;
    if (!v.armed && !v.spires.length) {
      v.armed=true;
      if (v.kind==='mine' && st.asc.demolitionsSpecialist)
        for (const e of nearbyTargets(v,150)) a.hindered.set(e,a.time+2);
    }
  }
  // Arm the whole cohort before any chain reaction can inspect its neighbours.
  for (const v of a.devices) {
    if (v.age<.2) continue;
    v.life-=dt;
    if (v.kind==='mine') {
      if (!v.sequence || a.detonation>0) continue;
      const radius=v.radius*Math.sqrt(1+((g.mineArea||0)+(a.mineTimes.length?g.recentMineArea||0:0))/100);
      if (g.minePower && nearbyTargets(v,radius,1).length && Math.random()*100<g.minePower) gainCharge('power',1,st);
      blast(v,v,radius,st);
      a.mineTimes.push(a.time+4);
      a.detonation=.25/(1+(g.detonationSpeed||0)/100+.1*a.sequence++);
      if (!v.repeat && g.mineRepeat && Math.random()*100<g.mineRepeat) v.repeat=true;
      else { v.life=0; v.armed=false; v.sequence=false; }
      continue;
    }
    if (v.armed && nearbyTargets(v,50*Math.sqrt(1+(g.trapTrigger||0)/100),1).length) trigger(v,st,true);
    for (const spire of v.spires) {
      spire.life-=dt;
      spire.next-=dt;
      if (spire.next<=0 && spire.life>0) {
        const radius=v.radius*Math.sqrt(1+(g.trapArea||0)/100);
        for (let i=0;i<3;i++) {
          const angle=2*Math.PI*(i/3+Math.random()*.15);
          blast(v,{x:v.x+Math.cos(angle)*radius*.5,y:v.y+Math.sin(angle)*radius*.5},radius*.55,st);
        }
        spire.next+=Math.max(.15,.55-.01*(v.level-1))/(1+(g.trapSpeed||0)/100);
      }
    }
    if (v.spires.length && v.spires.every(s=>s.life<=0)) v.life=0;
  }
  a.devices=a.devices.filter(v=>v.spires.length?v.spires.some(s=>s.life>0):v.life>0);
  if (!a.devices.some(v=>v.sequence)) a.sequence=0;
}
