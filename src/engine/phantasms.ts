import type { PhantasmMinion } from '../types';
import { runtime, state } from '../state/store';
import { findEnemiesNear } from './spatial';
import { getPlayerStats } from '../state/stats';
import { applyDamage } from './combat';

// Lifetime is independent of hit points. Recalculate caps on equipment changes and refunds.
export function syncPhantasm(ph:PhantasmMinion, st) {
  const g=st.gear;
  const hp=Math.round((80+state.level*12)*(1+(g.minionLife||0)/100)*(st.asc.mindlessAggression?1.2:1));
  const es=Math.round(hp*(g.minionShield||0)/100);
  if (hp!==ph.maxHp) ph.hp=ph.maxHp?hp*ph.hp/ph.maxHp:hp;
  if (es!==ph.maxEs) ph.es=ph.maxEs?es*ph.es/ph.maxEs:es;
  ph.maxHp=hp;
  ph.maxEs=es;
}

function recover(ph:PhantasmMinion, pct:number, g) {
  ph.hp=Math.min(ph.maxHp,ph.hp+ph.maxHp*pct/100*(1-(g.minionReducedRecovery||0)/100));
}

export function tickPhantasm(ph:PhantasmMinion,dt:number,st) {
  syncPhantasm(ph,st);
  ph.onslaught=Math.max(0,ph.onslaught-dt);
  ph.unholy=Math.max(0,ph.unholy-dt);
  let leech=0;
  for (let i=ph.leech.length-1;i>=0;i--) {
    leech+=2*Math.min(dt,ph.leech[i]);
    if ((ph.leech[i]-=dt)<=0) ph.leech.splice(i,1);
  }
  recover(ph,dt*(st.gear.minionRegen||0)+Math.min(dt*20,leech),st.gear);
  if (ph.hp>=ph.maxHp) ph.leech.length=0;
}

export function damagePhantasm(ph:PhantasmMinion,raw:number,type='phys',spell=false,dot=false,st=getPlayerStats()) {
  if (ph.hp<=0 || ph.life<=0) return;
  const g=st.gear;
  const block=spell?g.minionSpellBlock:g.minionBlock;
  if (!dot && block && Math.random()*100<Math.min(75,block)) {
    recover(ph,g.minionBlockLife||0,g);
    return;
  }
  const dr=type==='phys'?Math.min(90,g.minionDr||0):type==='chaos'?Math.min(75,20+(g.minionChaosRes||0)):
    Math.min(90,75+(g.minionMaxRes||0),40+(g.minionRes||0));
  const damage=raw*(1-dr/100);
  const absorbed=type==='chaos'?0:Math.min(damage,ph.es);
  ph.es-=absorbed;
  ph.hp-=damage-absorbed;
  const explode=ph.hp>0 && ph.hp<=ph.maxHp/2 && st.keystones.has('minion_instability');
  if (!explode && ph.hp>0) return;
  ph.hp=ph.life=0;
  for (const other of runtime.phantasms) {
    if (other.hp>0 && g.minionDeathLife) recover(other,g.minionDeathLife,g);
  }
  if (explode) {
    const radius=100*Math.sqrt(1+(g.minionArea||0)/100);
    const dmg=ph.maxHp*.33*(1+(g.minionDamage||0)/100)*(st.asc.mindlessAggression?1.1:1);
    runtime.effects.push({type:'nova',x:ph.x,y:ph.y,r:radius,life:.25,maxLife:.25,color:'#ff823b'});
    for (const enemy of findEnemiesNear(ph.x,ph.y,radius,100))
      applyDamage(enemy,dmg,'fire',[],null,false,true,null,{fromMinion:true});
  }
}
