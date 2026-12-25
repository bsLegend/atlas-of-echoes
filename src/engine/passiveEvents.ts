import { simulation } from './clock';
type Values=Record<string,number>;
function memory() {
  return {until:{} as Values, count:{} as Values, history:{} as Record<string,number[]>,
    recoup:[] as {seconds:number;rate:number;mana?:boolean}[], lastElement:'', barrier:0, targets:new WeakMap<object,Values>()};
}
let events=memory();
export function resetPassiveEvents(){ events=memory(); }
export function mark(key:string,seconds=4){ events.until[key]=simulation.time+seconds; }
export function remaining(key:string){ return Math.max(0,(events.until[key]||0)-simulation.time); }
export function ready(key:string,seconds:number){
  if(remaining(key)) return false;
  mark(key,seconds);
  return true;
}
export function recent(key:string,seconds=4,add=false){
  const list=events.history[key]??=[];
  while(list.length && list[0]<=simulation.time-seconds) list.shift();
  if(add) list.push(simulation.time);
  return list.length;
}
export function counters(){return events;}
export const TROPHY_CAP=10, TROPHY_DURATION=30;
export function trophyCount(){ return remaining('trophies') ? events.count.trophies || 0 : 0; }
export function gainTrophy(){
  events.count.trophies=Math.min(TROPHY_CAP,trophyCount()+1);
  mark('trophies',TROPHY_DURATION);
}
export function heal(p,percent:number){
  if(p.hp>0 && p.hp<p.maxHp) p.hp=Math.min(p.maxHp,p.hp+p.maxHp*percent/100);
}
