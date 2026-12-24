import type { Item, SaveState, StatsMap } from '../types';
import { bases, clusterSize, clusterStats, socketCount, themes, uniqueJewels } from '../data/jewels';
import { PASSIVE_NODES, fmtStats } from '../data/passiveTree';
import { CLASSES } from '../data/classes';
import { connectedPassives, passiveAccess } from '../engine/treeRefund';

type Sockets = SaveState['socketedJewels'];
const cache = new WeakMap<Sockets,typeof PASSIVE_NODES>();
const roots = PASSIVE_NODES.filter(n=>n.socket===3);

export function fitsSocket(node, it:Item) {
  if (node?.type!=='socket' || !it?.jewel || it.bricked) return false;
  if (it.fx==='impossibleEscape' && (node.socket!==0 || PASSIVE_NODES[it.escapeKeystone]?.type!=='keystone')) return false;
  const size = clusterSize(it);
  if (!size) return !it.cluster && (it.jewel==='Prismatic' || bases.some(base=>it.jewel===base)) && node.socket!==3;
  if (size>node.socket || !Number.isInteger(it.cluster?.count)) return false;
  const {count,theme} = it.cluster;
  if (it.fx==='voices') return size===3 && theme==='voices' && [4,6,8,10].includes(count);
  return themes[theme]?.size===it.jewel && count>=2**size && count<=2**size+2**(size-1);
}

// Twelve positions, counted from the entry towards the right side of the wheel.
// Notables sit at 2, 10 and 6. The two sockets at 4 and 8 flank the rear notable.
function largeWheel(it:Item, notableCount:number) {
  if (it.jewel!=='Large' || notableCount<2) return;
  const positions = [0,2,4,5,6,7,8,10];
  positions.push(...[3,9,1,11].slice(0,it.cluster.count-8));
  return positions.sort((a,b)=>a-b);
}

const rootStart = (i:number) => 100000+i*64;

// Each outer socket owns a fixed ID range, independent of insertion order or other rolls.
// A large ring reserves 12 IDs, then three lanes each have room for a medium and a small.
export function jewelTree(sockets:Sockets) {
  if (!sockets) return PASSIVE_NODES;
  const existing = cache.get(sockets);
  if (existing) return existing;
  const nodes = PASSIVE_NODES.slice();
  function expand(parent, start:number, angle:number) {
    const it = sockets[parent.id];
    if (!it?.cluster || !fitsSocket(parent,it)) return;
    const size = clusterSize(it), count = it.cluster.count;
    const {small,notables} = clusterStats(it);
    const slots = socketCount(it);
    const positions = largeWheel(it,notables.length);
    const socketIndices = positions ? [positions.indexOf(4),positions.indexOf(8)] : slots===1 ? [Math.round(count/2)] : slots ?
      [Math.round(count/4), ...(slots===3?[Math.round(count/2)]:[]),count-Math.round(count/4)] : [];
    const radius = size===3 ? 174 : 76;
    const spacing = size===2 && parent.socket===2 ? 270 : 94;
    const wheel = positions && {cx:parent.x+(spacing+radius)*Math.cos(angle),
      cy:parent.y+(spacing+radius)*Math.sin(angle),r:radius};
    const socket = size-1;
    const children = [];
    nodes[parent.id] = {...parent,links:[...parent.links,start]};
    for (let i=0;i<count;i++) {
      const t = positions ? positions[i]*Math.PI/6 : i*Math.PI*2/count;
      const forward = size===1 ? 86*(i+1) : spacing+radius*(1-Math.cos(t));
      const side = size===1 ? 0 : radius*Math.sin(t);
      const id = start+i;
      const links = [i ? id-1 : parent.id];
      if (i<count-1) links.push(id+1);
      if (size>1 && i===0) links.push(start+count-1);
      if (size>1 && i===count-1) links.push(start);
      const node = {id,links,wheel,parent:parent.id,x:parent.x+forward*Math.cos(angle)-side*Math.sin(angle),
        y:parent.y+forward*Math.sin(angle)+side*Math.cos(angle),type:'minor',stats:small,
        name:'Small Passive',desc:fmtStats(small)||'Grants nothing.'};
      if (socketIndices.includes(i)) {
        Object.assign(node,{type:'socket',socket,name:socket===2?'Medium Socket':'Small Socket',
          desc:'Fits a regular jewel or a '+(socket===2?'Medium or ':'')+'Small Cluster Jewel.',stats:{},color:'#c4b5fd'});
        children.push(node);
      }
      nodes[id] = node;
    }
    const candidates = positions ? [2,10,6].map(step=>nodes[start+positions.indexOf(step)])
      : nodes.slice(start+1,start+count).filter(n=>n.type==='minor');
    for (const name of notables) {
      const node = (positions || candidates.length%2) ? candidates.shift() : candidates.pop();
      const stats = themes[it.cluster.theme].notables[name].stats;
      Object.assign(node,{type:'notable',name,stats,desc:fmtStats(stats),color:'#fcd34d'});
    }
    // Fan the side lanes away from Voices' central branch, including six-node mediums.
    children.forEach((child,i)=>{
      const turn = size===3 ? (i===0 ? .29 : i===children.length-1 ? -.29 : 0) : 0;
      expand(child,start+(size===3?12+i*12:6),angle+turn);
    });
  }
  roots.forEach((root,i)=>expand(root,rootStart(i),Math.atan2(root.y,root.x)));
  cache.set(sockets,nodes);
  return nodes;
}

export function canSocket(save:SaveState,id:number,it:Item) {
  const node = jewelTree(save.socketedJewels)[id];
  if (!save.allocatedNodes.includes(id) || !fitsSocket(node,it)) return false;
  if (it.fx==='impossibleEscape' && !connectedPassives(new Set(save.allocatedNodes.map(Number)),
    CLASSES[save.classId].startNode,jewelTree(save.socketedJewels)).has(id)) return false;
  if (!it.fx || it.fx==='voices') return true;
  const others = Object.entries(save.socketedJewels).filter(([key])=>Number(key)!==id);
  return it.fx.startsWith('spectrum') ? others.filter(([,j])=>j.fx?.startsWith('spectrum')).length<3
    : !others.some(([,j])=>j.fx===it.fx);
}

export function socketLocked(save:SaveState,id:number) {
  return save.socketedJewels[id]?.fx==='impossibleEscape' && passiveAccess(new Set(save.allocatedNodes.map(Number)),
    CLASSES[save.classId].startNode,jewelTree(save.socketedJewels),save.socketedJewels).locked;
}

// Removing a cluster also returns every jewel and point invested below it.
export function changeSocket(save:SaveState,id:number,it?:Item) {
  if (socketLocked(save,id)) return false;
  if (it && (!save.inventory.includes(it) || !canSocket(save,id,it))) return false;
  const nodes = jewelTree(save.socketedJewels);
  const sockets = {...save.socketedJewels};
  const removed = new Set<number>();
  nodes.forEach(n=>{ if (n.parent===id || removed.has(n.parent)) removed.add(n.id); });
  save.allocatedNodes = save.allocatedNodes.filter(n=>{
    if (!removed.has(Number(n))) return true;
    save.unspentPts++;
    return false;
  });
  if (it) save.inventory.splice(save.inventory.indexOf(it),1);
  for (const key of [id,...removed]) if (sockets[key]) {
    save.inventory.push(sockets[key]);
    delete sockets[key];
  }
  if (it) sockets[id]=it;
  save.socketedJewels=sockets;
  return true;
}

export function returnUnallocated(save:SaveState) {
  const sockets = {...save.socketedJewels};
  for (const key of Object.keys(sockets).map(Number)) if (!save.allocatedNodes.includes(key)) {
    save.inventory.push(sockets[key]);
    delete sockets[key];
  }
  save.socketedJewels=sockets;
}

function scaled(stats:StatsMap,amount:number) {
  return Object.fromEntries(Object.entries(stats).map(([k,v])=>[k,typeof v==='number'?v*amount:v]));
}

const nearby = new WeakMap<object,Map<number,typeof PASSIVE_NODES>>();
function inRadius(center,radius:number) {
  let radii = nearby.get(center);
  if (!radii) nearby.set(center,radii=new Map());
  if (!radii.has(radius)) radii.set(radius,PASSIVE_NODES.filter(n=>
    Math.hypot(n.x-center.x,n.y-center.y)<=radius));
  return radii.get(radius);
}

export function jewelEffects(save:SaveState, allocated:Set<number>, apply:(stats:StatsMap)=>void) {
  const nodes = jewelTree(save.socketedJewels);
  const entries = Object.entries(save.socketedJewels || {}).filter(([id,it])=>allocated.has(+id) && fitsSocket(nodes[id],it));
  const spectra = entries.filter(([,it])=>it.fx?.startsWith('spectrum')).length;
  const converted = new Map<number,string>();
  const flatLifeToShield = new Set<number>();
  const suppressed = new Set<number>(), granted = new Set<number>(), amplified = new Set<number>();
  for (const [id,it] of entries) {
    for (const m of it.implicits) apply({[m.stat]:m.val});
    apply(it.fx?.startsWith('spectrum') ? scaled(it.stats,spectra) : it.stats);
    if (it.fx==='hidden') apply({dmgPct:22*Object.values(save.equipped).filter(i=>i?.rarity==='magic'&&!i.bricked).length});
    const def = uniqueJewels[it.fx], center = nodes[id];
    if (it.fx==='impossibleEscape' || !def?.radius) continue;
    for (const n of inRadius(center,def.radius)) {
      if (it.fx==='within' && n.stats?.hp) flatLifeToShield.add(n.id);
      if (n.stats?.hpPct && (it.fx==='healthy' || it.fx==='within')) converted.set(n.id,it.fx);
      if (it.fx==='instinct' && (n.type==='minor' || n.type==='notable')) {
        (allocated.has(n.id)?suppressed:granted).add(n.id);
      }
      if (it.fx==='meek') {
        if (n.type==='notable') suppressed.add(n.id);
        if (n.type==='minor') amplified.add(n.id);
      }
      if (def.charge && allocated.has(n.id) && (n.stats?.res || n.stats?.elemRes)) apply({[def.charge]:n.stats.res || n.stats.elemRes});
    }
  }
  // Might of the Meek can suppress a Notable granted by Unnatural Instinct.
  for (const id of suppressed) granted.delete(id);
  function stats(n) {
    if (suppressed.has(n.id)) return null;
    const result = amplified.has(n.id) ? scaled(n.stats,1.5) : n.stats;
    const pctTarget = converted.get(n.id);
    if (!pctTarget && !flatLifeToShield.has(n.id)) return result;
    const rest = {...result};
    if (flatLifeToShield.has(n.id)) {
      rest.es = (rest.es || 0) + rest.hp;
      delete rest.hp;
    }
    if (pctTarget) {
      if (pctTarget==='healthy') rest.mpPct=(rest.mpPct||0)+2*rest.hpPct;
      else rest.esPct=(rest.esPct||0)+rest.hpPct;
      delete rest.hpPct;
    }
    return rest;
  }

  return {nodes,stats,granted,clear:entries.some(([,it])=>it.fx==='clear'),
    ringOfBlades:entries.some(([,it])=>it.fx==='ringOfBlades'),
    auraMods:entries.flatMap(([,it])=>it.auraMods || [])};
}
