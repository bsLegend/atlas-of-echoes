import data from './approvedPassiveTree.json';
import { statKeys } from './passiveModifiers';
import { keystones } from './keystones';

type Node = {
  id:number; x:number; y:number; g?:number; o?:number; cx?:number; cy?:number;
  t:string; name:string; l:number[]; cat?:string; desc?:string; stats?:Record<string,number>;
  pair?:boolean; tag?:string; portal?:string; stack?:{type:string;k:string;v:number};
};
export function adaptGraph(list:Node[]) {
  const wheels = new Map<string,{cx:number;cy:number;r:number}>();
  const groups=new Map(list.map(n=>[n.id,n.g]));
  const terminal = new Set(list.filter(n=>n.t==='mastery').map(n=>n.id));
  return list.map(n=>{
    const {id,x,y,cx,cy,g,o,t,name}=n;
    const orbit=g+'/'+o;
    if (o && !wheels.has(orbit)) wheels.set(orbit,{cx,cy,r:Math.hypot(x-cx,y-cy)});
    const stats:Record<string,number>={};
    const lines:string[]=[];
    for (const [label,value] of Object.entries(n.stats??{})) {
      const key=statKeys[label];
      if (!key) throw Error('Unknown passive stat '+label);
      stats[key]=(stats[key]||0)+value;
      const [text,unit]=data.labels[label];
      if(key==='longshot'){
        lines.push(`Projectile hits deal up to ${value}% increased damage as they travel farther (maximum at 700 units).`);
        continue;
      }
      // Labels containing # place the value themselves.
      lines.push(text.includes('#') ? text.replace('#',String(value)) : (value>0?'+':'')+value+unit+' '+text);
    }
    if(t==='keystone') Object.assign(stats,{keystone:keystones[id]});
    if(n.desc) lines.push(n.desc);
    if(n.portal) lines.push(n.portal);
    return {...n,id,x,y,name,type:t,stats,desc:lines.join('\n'),wheel:wheels.get(orbit),wheelId:g??(t==='mastery'?groups.get(n.l[0]):undefined),
      socket:t==='socket'?(name.startsWith('Large')?3:0):undefined,
      masteryCat:t==='mastery'?n.cat:undefined,clusterNotables:t==='mastery'?n.l:[],
      links:t==='mastery'?[]:n.l.filter(i=>!terminal.has(i))};
  });
}
export const tree = adaptGraph(data.nodes);
export const MASTERY_POOLS = Object.fromEntries(Object.entries(data.pools).map(([id,pool])=>[id,{
  ...pool,icon:'icon' in pool?pool.icon:'\u2727',effects:pool.effects.map(e=>({...e,stats:'stats' in e?e.stats:{masteryFlag:e.id}}))
}]));
