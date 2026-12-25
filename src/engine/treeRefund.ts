import { ATLAS_NODE_MAP } from '../data/atlasTree';
import { PASSIVE_NODES } from '../data/passiveTree';
import { uniqueJewels } from '../data/jewels';
import type { SaveState } from '../types';

// Every class starts at its own root. Other class starts are never allocated or crossed.
export function connectedPassives(paid:ReadonlySet<number>, root:number, nodes=PASSIVE_NODES) {
  const connected = new Set([root]);
  for (const id of connected) {
    for (const next of nodes[id]?.links ?? []) if (paid.has(next) && nodes[next]?.type!=='start') connected.add(next);
  }
  return connected;
}

const ranges = new Map<number, Set<number>>();
function escapeRange(center) {
  if (!center || center.type!=='keystone') return new Set<number>();
  if (!ranges.has(center.id)) {
    const radius = uniqueJewels.impossibleEscape.radius;
    const nearby = PASSIVE_NODES.filter(n=>
      (n.type==='minor' || n.type==='notable' || n.type==='mastery') &&
      Math.hypot(n.x-center.x,n.y-center.y)<=radius);
    ranges.set(center.id,new Set(nearby.map(n=>n.id)));
  }
  return ranges.get(center.id);
}

// Remote nodes are paid leaves. Never feed them back into the traversal from the class start.
export function passiveAccess(paid:ReadonlySet<number>, root:number, nodes=PASSIVE_NODES,
  sockets:SaveState['socketedJewels']={}) {
  const connected = connectedPassives(paid,root,nodes);
  const socket = [...connected].find(id=>nodes[id]?.socket===0 && sockets[id]?.fx==='impossibleEscape' && !sockets[id].bricked);
  const center = PASSIVE_NODES[sockets[socket]?.escapeKeystone];
  const remote = escapeRange(center);
  const kept = new Set(connected);
  for (const id of paid) if (remote.has(id) && nodes[id]?.type!=='mastery') kept.add(id);
  for (const id of paid) {
    const n = nodes[id];
    if (n?.type!=='mastery') continue;
    if (n.clusterNotables.some(i=>connected.has(i))) connected.add(id);
    if (connected.has(id) || (remote.has(id) && n.clusterNotables.some(i=>kept.has(i)))) kept.add(id);
  }
  return {connected,remote,kept,socket,center,locked:kept.size>connected.size};
}

// Keep every node still reachable from the root, including alternate routes in wheels.
// Only follow the cut branch when collecting refunds, leaving unrelated allocations intact.
function dependentNodes<Id extends number | string>(
  allocated: ReadonlySet<Id>, root: Id, target: Id, links: (id: Id) => readonly Id[],
): Set<Id> {
  const refund = new Set<Id>();
  if (root === target || !allocated.has(root) || !allocated.has(target)) return refund;

  function visit(seen: Set<Id>, blocked: ReadonlySet<Id>) {
    // Set iteration also visits entries added during traversal.
    for (const id of seen) {
      for (const next of links(id)) {
        if (allocated.has(next) && !blocked.has(next)) seen.add(next);
      }
    }
  }

  const kept = new Set([root]);
  refund.add(target);
  visit(kept, refund);
  visit(refund, kept);
  return refund;
}

export function passiveRefund(allocated: ReadonlySet<number>, root: number, target: number, nodes = PASSIVE_NODES, sockets:SaveState['socketedJewels']={}) {
  const node = nodes[target];
  if (!node || target === root || !allocated.has(target)) return new Set<number>();
  if (node.type === 'mastery') return new Set([target]);

  if (Object.values(sockets).some(it=>it.fx==='impossibleEscape')) {
    const before = passiveAccess(allocated,root,nodes,sockets);
    const remaining = new Set(allocated);
    remaining.delete(target);
    const after = passiveAccess(remaining,root,nodes,sockets);
    if (before.locked && !after.connected.has(before.socket)) return new Set<number>();
    return new Set([...allocated].filter(id=>!after.kept.has(id)));
  }
  const refund = dependentNodes(allocated, root, target, id => nodes[id]?.links ?? []);
  // Masteries are sockets, not travel nodes. A surviving Notable keeps the socket active.
  for (const id of allocated) {
    const mastery = nodes[id];
    if (mastery?.type !== 'mastery') continue;
    const supports: number[] = mastery.clusterNotables.filter(n => allocated.has(n));
    if (supports.length && supports.every(n => refund.has(n))) refund.add(id);
  }
  return refund;
}

export function atlasRefund(allocated: ReadonlySet<string>, target: string) {
  if (!ATLAS_NODE_MAP[target]) return new Set<string>();
  return dependentNodes(allocated, 'atlas_origin', target, id => ATLAS_NODE_MAP[id]?.links ?? []);
}

// Return the full route including its already allocated anchor. Masteries are leaves.
export function passivePath(allocated:ReadonlySet<number>,target:number,nodes=PASSIVE_NODES,jumps=true,access?:ReturnType<typeof passiveAccess>){
  if(allocated.has(target)||!nodes[target]) return null;
  if (access?.remote.has(target) && (nodes[target].type!=='mastery' ||
      nodes[target].clusterNotables.some(id=>allocated.has(id)))) return [access.socket,target];
  const parents=new Map<number,number>();
  let layer:number[]=[];
  for(const id of access?.connected ?? allocated) if(nodes[id]?.type!=='mastery') {
    parents.set(id,null);
    layer.push(id);
  }
  // Crossing a previously paid node costs zero only after a real path reaches it.
  while(layer.length){
    const following:number[]=[];
    for(const id of layer){
      const n=nodes[id];
      if(!n) continue;
      const links=nodes[target].clusterNotables?.includes(id) ? [target] : n.links;
      for(const next of links){
        if(parents.has(next)||nodes[next].type==='start'||(!jumps&&n.pair&&nodes[next].pair)) continue;
        parents.set(next,id);
        (allocated.has(next)?layer:following).push(next);
        if(next===target){
          const route=[];
          for(let i=next;i!=null;i=parents.get(i)) {
            route.push(i);
          }
          return route.reverse();
        }
      }
    }
    layer=following;
  }
  return null;
}
