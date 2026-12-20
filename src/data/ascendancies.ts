import type { AscendancyDef, AscendancyId, BaseClassId } from '../types';
import { CLASSES } from './classes';
import { tree } from './passiveTreeLoader';
import data from './treeExport.json';

export const ASCENDANCIES = {} as Record<AscendancyId,AscendancyDef>;
for (const [key,option] of Object.entries(data.classes)) {
  const id = option.name.toLowerCase() as AscendancyId;
  const baseClass = Object.values(CLASSES).find(c=>c.name===option.base).id as BaseClassId;
  ASCENDANCIES[id] = {
    id,baseClass,name:option.name,title:option.base,description:option.text,themeColor:'#'+option.color,
    nodes:tree.filter(n=>n.asc===key).map(n=>({
      id:String(n.id),ascendancyId:id,name:n.name,x:n.x,y:n.y,wheel:n.wheel,
      type:n.type==='origin' ? 'origin' : (n.type==='notable' || n.type==='choice') ? 'major' : 'small',
      unsupported:n.unsupported,choice:n.type==='choice',connections:n.links.map(String),stats:n.stats as Record<string,number>,description:n.type==='origin'?option.text:n.desc,
      effectFlag:(n.type==='notable' || n.type==='choice') ? n.name.replace(/'/g,'').split(/[^a-zA-Z]+/).map((w,i)=>
        i ? w.charAt(0).toUpperCase()+w.slice(1) : w.toLowerCase()).join('') : undefined
    }))
  };
}
