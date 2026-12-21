import { ATLAS_NODE_MAP } from '../data/atlasTree';
import { PASSIVE_NODES } from '../data/passiveTree';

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

export function passiveRefund(allocated: ReadonlySet<number>, root: number, target: number, nodes = PASSIVE_NODES) {
  const node = nodes[target];
  if (!node || target === root || !allocated.has(target)) return new Set<number>();
  if (node.type === 'mastery') return new Set([target]);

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

// Return the paid route including its already allocated anchor. Masteries are leaves.
export function passivePath(allocated:ReadonlySet<number>,target:number,nodes=PASSIVE_NODES,jumps=true){
  if(allocated.has(target)||!nodes[target]) return null;
  const parents=new Map<number,number>();
  for(const id of allocated) if(nodes[id]?.type!=='mastery') parents.set(id,null);
  for(const id of parents.keys()){
    const n=nodes[id];
    if(!n) continue;
    const links=nodes[target].clusterNotables?.includes(id) ? [target] : n.links;
    for(const next of links){
      if(parents.has(next)||(!jumps&&n.pair&&nodes[next].pair)) continue;
      parents.set(next,id);
      if(next===target){
        const route=[];
        for(let i=next;i!=null;i=parents.get(i)) route.push(i);
        return route.reverse();
      }
    }
  }
  return null;
}
