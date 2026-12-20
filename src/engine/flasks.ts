import { clearPlayerAilments } from './playerAilments';
import { runtime } from '../state/store';
import { ascCombat } from './ascendancyEffects';

type Resource='hp'|'mp';

function cleanse(keys:string[]) {
  const p=runtime.player;
  const active=keys.filter(key=>p[key]>0);
  if (active.length) p[active[Math.floor(Math.random()*active.length)]]=0;
}

export function startFlask(key:Resource,st) {
  const p=runtime.player, a=ascCombat(), g=st.gear, life=key==='hp';
  const limit=life?st.maxHp:st.effectiveMaxMp;
  const cost=Math.max(0,1+(g.flaskCost||0)/100);
  if (!limit || p.flasks[key]+1e-8<cost || (life && !st.lifeRecovery)) return false;
  const surgeon=life && st.asc.masterSurgeon;
  if (p[key]>=limit && !surgeon) return false;
  if (Math.random()*100 >= (g.flaskSaving||0)+(st.asc.masterAlchemist?50:0))
    p.flasks[key]=Math.max(0,Math.round((p.flasks[key]-cost)*100)/100);
  if (st.asc.masterAlchemist) clearPlayerAilments(p);
  if (st.masteryFlags.has('flask_slow')) p.hinderT=p.maimT=0;
  if (life && st.masteryFlags.has('life_cleanse')) cleanse(['bleedT','poisonT']);
  if (!life && st.masteryFlags.has('mana_cleanse')) cleanse(['strongboxIgniteT','freezeT','chillT']);
  if (g.flaskHeal && st.lifeRecovery) p.hp=Math.min(st.maxHp,p.hp+st.fullLife*g.flaskHeal/100);
  a.timers[key+'Flask']=a.time+10;
  const amount=(life?st.fullLife*.45:st.maxMp*.5)*(1+(g.flaskEffect||0)/100)*
    (1+((g.flaskRecovery||0)+((life?g.lifeFlask:g.manaFlask)||0))/100);
  const speed=(1+(g.flaskRate||0)/100)*(surgeon?.5:1);
  // Preserve Atlas flask recovery amounts over a four-second base duration.
  const rate=amount*speed/4, time=4*(1+(g.flaskDuration||0)/100)/speed;
  if (surgeon) a.flasks.hp.length=0;
  a.flasks[key].push({rate,time});
  a.flasks[key].sort((a,b)=>b.rate-a.rate);
  return true;
}

export function tickFlasks(dt:number,st) {
  const p=runtime.player, a=ascCombat();
  for (const key of ['hp','mp'] as const) {
    const queue=a.flasks[key];
    if (!queue.length) continue;
    const life=key==='hp', limit=life?st.maxHp:st.effectiveMaxMp;
    const retain=life && st.asc.masterSurgeon;
    if (!limit || (life && !st.lifeRecovery)) { queue.length=0; continue; }
    let left=dt;
    while (left>0 && queue.length) {
      const current=queue[0], step=Math.min(left,current.time);
      const recovery=current.rate*step*(life?1:1+(st.gear.manaFlaskRate||0)/100);
      p[key]=Math.min(limit,p[key]+recovery);
      left-=step;
      current.time-=step;
      if (current.time<=0) queue.shift();
      if (p[key]>=limit && !retain) queue.length=0;
    }
  }
}
