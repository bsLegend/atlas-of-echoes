import data from './treeExport.json';
import { parseTreeStats, unmatchedTreeStats } from '../engine/treeStatParser';
import { keystoneId } from '../engine/keystoneEffects';
import { CLASSES } from './classes';

// Orbits with 16 and 40 positions interleave the cardinal, diagonal and 30-degree spokes.
const quadrants = {16:[0,30,45,60],40:[0,10,20,30,40,45,50,60,70,80]};
export function orbitAngle(orbit:number, index:number) {
  const count = data.counts[orbit], quarter = quadrants[count];
  const degrees = quarter ? 90*Math.floor(index/quarter.length)+quarter[index%quarter.length] : index*360/count;
  return (degrees-90)*Math.PI/180;
}

const wheels = new Map<string,{cx:number;cy:number;r:number}>();
export const tree = data.nodes.map(source=>{
  const {group,orbit,index,id,type,asc} = source;
  const [cx,cy] = data.groups[group], r = data.radii[orbit], angle = orbitAngle(orbit,index);
  const key = group + '/' + orbit;
  if (!wheels.has(key)) wheels.set(key,{cx,cy,r});
  const name = type==='start' ? Object.values(CLASSES).find(c=>c.startNode===id)?.name ?? 'Scion' : source.name;
  const unsupported:string[]=[];
  const stats = parseTreeStats(source.stats,unsupported);
  if (type==='keystone') stats.keystone = keystoneId(name);
  return {id,type,name,asc,stats,unsupported,desc:source.stats.join('\n') || name,
    x:cx+r*Math.cos(angle), y:cy+r*Math.sin(angle), wheel:r ? wheels.get(key) : undefined,
    socket:type==='socket' ? (source.outer ? 3 : 0) : undefined,
    wheelId:group, masteryCat:type==='mastery' ? name : undefined, clusterNotables:[] as number[],links:[] as number[]};
});

const byId = new Map(tree.map(n=>[n.id,n]));
for (const source of data.nodes) {
  const a = byId.get(source.id);
  for (const id of source.links) {
    const b = byId.get(id);
    if (!b || b.asc !== a.asc) continue;
    // Mastery spokes indicate eligibility only. They never provide a shortcut through a wheel.
    if (a.type==='mastery') {
      if (b.type==='notable') a.clusterNotables.push(b.id);
    } else if (b.type==='mastery') {
      if (a.type==='notable') b.clusterNotables.push(a.id);
    } else if (!a.links.includes(id)) {
      a.links.push(id);
      b.links.push(a.id);
    }
  }
}

export const MASTERY_POOLS = Object.fromEntries(Object.entries(data.pools).map(([name,list])=>[name,{
  name, icon:'\u2727', color:'#eec980', effects:list.map(e=>({
    id:String(e.effect), desc:e.stats.join('\n'), stats:e.stats.every(line=>Object.keys(parseTreeStats([line])).length) ? parseTreeStats(e.stats) : {}
  }))
}]));

if (import.meta.env.DEV && !import.meta.env.SSR && unmatchedTreeStats.size)
  console.warn('Tree lines requiring mechanic hooks', [...unmatchedTreeStats]);
