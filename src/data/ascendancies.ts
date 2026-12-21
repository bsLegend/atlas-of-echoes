import type { AscendancyDef, AscendancyId, BaseClassId } from '../types';
import { CLASSES } from './classes';
import { adaptGraph } from './passiveTreeLoader';
import data from './approvedPassiveTree.json';

export const ASCENDANCIES = {} as Record<AscendancyId,AscendancyDef>;
for (const {name,base,list} of data.asc) {
  const id = name.toLowerCase() as AscendancyId;
  const cls = Object.values(CLASSES).find(c=>c.startNode===data.starts[base]);
  ASCENDANCIES[id] = {
    id,baseClass:cls.id as BaseClassId,name,title:data.names[base],
    description:list.find(n=>n.id===0).desc,themeColor:cls.color,
    nodes:adaptGraph(list).map(n=>({
      id:String(n.id),ascendancyId:id,name:n.name,x:n.x,y:n.y,wheel:n.wheel,
      type:n.id===0?'origin':n.type==='notable'?'major':'small',
      connections:n.links.map(String),stats:n.stats,description:n.desc,
      effectFlag:n.type==='notable'?name+':'+n.id:undefined
    }))
  };
}
