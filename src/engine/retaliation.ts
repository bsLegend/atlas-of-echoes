import { SKILLS } from '../data/skills';
import { state } from '../state/store';
import { ascCombat } from './ascendancyEffects';

function equipped() {
  return [...new Set(state.hotbar.filter(id=>SKILLS[id]?.tags.includes('Retaliation')))];
}

function enable(id:string,st) {
  const {time,retaliation}=ascCombat();
  const duration=(2+(st.gear.retSeconds||0))*(1+(st.gear.retDuration||0)/100);
  retaliation.ready[id]=time+duration;
}

export function recordEnemyHit(st,blocked:boolean) {
  const {retaliation:r}=ascCombat();
  if (st.keystones.has('arsenal_of_vengeance')) {
    if (++r.hits<6) return;
    r.hits=0;
  } else if (!blocked) return;
  for (const id of equipped()) enable(id,st);
}

export function retaliationRemaining(id:string) {
  const {time,retaliation:r}=ascCombat();
  return Math.max(0,(r.ready[id]||0)-time);
}

// Only called after a successful cost payment. Retaining a use still takes attack or cast time.
export function consumeRetaliation(id:string,st) {
  const {time,retaliation:r,timers}=ascCombat();
  const g=st.gear;
  r.used[id]=time+10;
  timers.retaliated=time+4;
  if (g.retFourth) r.fourth=(r.fourth+1)%4;
  const keep=g.retKeep && Math.random()*100<g.retKeep;
  if (!keep) delete r.ready[id];
  if (g.retOther && Math.random()*100<g.retOther) {
    const others=equipped().filter(other=>other!==id);
    if (others.length) enable(others[Math.floor(Math.random()*others.length)],st);
  }
  return {keep,critical:!!g.retFourth && !r.fourth};
}

export function resetRetaliation() {
  ascCombat().retaliation={hits:0,fourth:0,ready:{},used:{}};
  delete ascCombat().timers.retaliated;
}
