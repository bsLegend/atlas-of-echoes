import { drawTreeIcon, bakeTreeIcons } from '../../assets/treeIcons';
import { tree } from '../../data/passiveTreeLoader';
import { ASCENDANCIES } from '../../data/ascendancies';
import { canSocket, fitsSocket, changeSocket, returnUnallocated, jewelTree, jewelEffects } from '../../state/jewels';
import { jewelColors, uniqueJewels } from '../../data/jewels';
import { getItemIconHtml } from '../../state/items';
import { jewelDetails } from '../jewels';
import { passiveLabels } from '../passiveLabels';
import { drawStarfield } from './constellation';
import { drawAnnex, findAnnexNode, strokePassiveEdge } from '../passiveTree';
import { openAscendancyPicker } from '../ascendancyModal';
import { passiveRefund } from '../../engine/treeRefund';
import { drawPointBadge, drawRefundEdges, refundColor, refundHint } from '../treePreview';
import { inventoryCapacity, currentAscendancy, ascendancyPath, availablePoints, changeAscendancyNode, getTotalAscendancyPoints, resetAscendancy } from '../../engine/ascendancy';
import { CLASSES } from '../../data/classes';
import { fmtStats } from '../../data/passiveTree';

import { MASTERY_POOLS, getAllocatedMasteryEffectIds, getMasteryEffect } from '../../data/passiveTree';

import { audio } from '../../render/audio';

import { saveGame } from '../../state/save';

import { runtime, state } from '../../state/store';
import { openConfirmPopup } from './confirmPopup';

import { showLootBanner, updateHUD } from '../hud';



let draft: typeof state | null = null;
const treeNodes = () => jewelTree(treeDraft().socketedJewels);
let initialChaos = 0;
let respecPending = false;

export function treeDraft() {
  if (!draft) {
    initialChaos = state.currencies.chaos;
    draft = { ...state, currencies: { ...state.currencies }, allocatedNodes: [...state.allocatedNodes],
      socketedJewels:{...state.socketedJewels}, inventory:[...state.inventory],
      inverseImages: state.inverseImages.map(image => ({ ...image })),
      allocatedMasteries: { ...state.allocatedMasteries }, allocatedAscendancyNodes: [...state.allocatedAscendancyNodes] };
  }
  return draft;
}

function treeChanges() {
  const d = treeDraft();
  const passive = d.allocatedNodes.length !== state.allocatedNodes.length ||
    d.allocatedNodes.some(id => !state.allocatedNodes.includes(id) || d.allocatedMasteries[id] !== state.allocatedMasteries[id]);
  const asc = d.ascendancyId !== state.ascendancyId || d.allocatedAscendancyNodes.length !== state.allocatedAscendancyNodes.length ||
    d.allocatedAscendancyNodes.some(id => !state.allocatedAscendancyNodes.includes(id));
  const images = d.inverseImages.some((image, i) => image.wheelId !== state.inverseImages[i].wheelId);
  const jewels = Object.keys({...d.socketedJewels,...state.socketedJewels}).some(id=>d.socketedJewels[id]!==state.socketedJewels?.[id]);
  return { dirty: passive || asc || images || jewels, gold: passive && respecPending && state.allocatedNodes.length > 1 ? 150 : 0,
    chaos: asc ? initialChaos - d.currencies.chaos : 0 };
}

export function discardTreeChanges(leaving = false) {
  cancelAnimationFrame(panFrame);
  treeView.dragging = false;
  treeView.downNode = null;
  const dirty = draft && treeChanges().dirty;
  draft = null;
  respecPending = false;
  closeMasteryPicker();
  treeView.hoverNode = null;
  updateTreeHoverBox(null);
  if (!leaving) renderTreeCanvas();
  else if (dirty) showLootBanner('Unsaved Passive Tree changes discarded.', 'text-slate-300');
}

export function saveTreeChanges() {
  const { dirty, gold, chaos } = treeChanges();
  if (!dirty) return;
  if (state.currencies.gold < gold || state.currencies.chaos < chaos)
    return showLootBanner('Insufficient currency for this respec.', 'text-rose-300');
  const { allocatedNodes, allocatedMasteries, allocatedAscendancyNodes, ascendancyId, unspentPts } = treeDraft();
  const {socketedJewels} = treeDraft();
  const before = Object.values(state.socketedJewels || {});
  const after = Object.values(socketedJewels);
  if (after.some(it=>!before.includes(it) && !state.inventory.includes(it)))
    return showLootBanner('A selected jewel is no longer available.', 'text-rose-300');
  const inventory = state.inventory.filter(it=>!after.includes(it)).concat(before.filter(it=>!after.includes(it)));
  if (inventory.length>inventoryCapacity() && inventory.length>state.inventory.length)
    return showLootBanner(`Free ${inventory.length-inventoryCapacity()} backpack slots to return your jewels.`, 'text-rose-300');
  if (runtime.craftTarget?.loc==='inv' && state.inventory.some((it,i)=>it!==inventory[i])) {
    runtime.craftTarget = null;
    runtime.craftOpen = false;
  }
  state.inventory = inventory;
  state.socketedJewels = socketedJewels;
  Object.assign(state, { allocatedNodes, allocatedMasteries, allocatedAscendancyNodes, ascendancyId, unspentPts });
  state.inverseImages = treeDraft().inverseImages;
  state.currencies.gold -= gold;
  state.currencies.chaos -= chaos;
  draft = null;
  respecPending = false;
  if (!state.unspentSkillPts && !unspentPts) document.getElementById('levelUpToast')?.classList.add('hidden');
  saveGame();
  updateHUD();
  closeMasteryPicker();
  renderTreeCanvas();
}

export const treeCanvas = document.getElementById('treeCanvas') as HTMLCanvasElement;

export const tCtx = treeCanvas.getContext('2d')!;

export const treeView: Record<string, any> = {
  x: 0, y: 0, zoom: 0.29,
  dragging: false, dragMoved: false, dragStartX: 0, dragStartY: 0, downNode: null,
  lx: 0, ly: 0, hoverNode: null, search: '', inited: false
};

let lastGraph, visibleNodes:any[] = [];
let pulseFrame = 0;
function refreshGraph() {
  const graph = treeNodes();
  if (lastGraph!==graph) {
    lastGraph=graph;
    visibleNodes=graph.filter(Boolean);
  }
  return visibleNodes;
}

let panFrame = 0;
export function focusAscendancy() {
  if (!treeDraft().ascendancyId && getTotalAscendancyPoints(treeDraft().level)) return openAscendancyPicker();
  cancelAnimationFrame(panFrame);
  treeView.hoverNode = null;
  updateTreeHoverBox(null);
  const { x, y, zoom } = treeView;
  const def = currentAscendancy(treeDraft());
  if (!def) return showLootBanner('Ascendancy unlocks at level 25.', 'text-amber-300');
  const xs=def.nodes.map(n=>n.x), ys=def.nodes.map(n=>n.y);
  const cx=(Math.min(...xs)+Math.max(...xs))/2, cy=(Math.min(...ys)+Math.max(...ys))/2;
  const z=Math.min(1.35,treeCanvas.height/(Math.max(...ys)-Math.min(...ys)+210),
    treeCanvas.width/(Math.max(...xs)-Math.min(...xs)+290));
  const start = performance.now();
  function pan(now: number) {
    const fraction = Math.min(1,Math.max(0,(now-start)/430));
    const t = 1 - (1-fraction)**3;
    treeView.zoom = zoom + (z-zoom)*t;
    treeView.x = x + (treeCanvas.width/2 - cx*z - x)*t;
    treeView.y = y + (treeCanvas.height/2 - cy*z - y)*t;
    renderTreeCanvas();
    if (fraction < 1) panFrame = requestAnimationFrame(pan);
  }
  panFrame = requestAnimationFrame(pan);
}

export function respecAscendancy() {
  if (runtime.modalOpen !== 'tree' || runtime.mode !== 'hideout' || !treeDraft().ascendancyId) return;
  openConfirmPopup({
    title: 'Switch Ascendancy',
    message: 'Spend 5 Chaos Orbs to clear your Ascendancy and choose again?',
    onConfirm: () => {
      if (runtime.modalOpen !== 'tree') return;
      if (!resetAscendancy(treeDraft())) return showLootBanner('Requires Hideout and 5 Chaos Orbs.', 'text-amber-300');
      treeView.hoverNode = null;
      updateTreeHoverBox(treeView.hoverNode);
      renderTreeCanvas();
      if (!treeDraft().ascendancyId) openAscendancyPicker();
    },
  });
}

function clickAnnex(node, refund = false) {
  if (node.type==='origin' || treeDraft().allocatedAscendancyNodes.includes(node.id)!==refund) return;
  const cost = ascendancyPath(node.id, refund, treeDraft()).length;
  if (!refund && cost > availablePoints(treeDraft())) {
    showLootBanner(`Need ${cost} Ascendancy Point${cost === 1 ? '' : 's'} for this path. You have ${availablePoints(treeDraft())}.`, 'text-rose-300');
    return;
  }
  if (!changeAscendancyNode(node.id, refund, treeDraft())) return showLootBanner('This path is unavailable. Refund any conflicting choice first.', 'text-rose-300');
  audio?.playDrop?.(refund ? 1 : node.type === 'major' ? 4 : 2);

  updateTreeHoverBox(treeView.hoverNode);
  renderTreeCanvas();
  if (!treeDraft().ascendancyId) openAscendancyPicker();
}

export function setTreeViewCentered() {
  cancelAnimationFrame(panFrame);
  const startId = CLASSES[state?.classId]?.startNode;
  const sn = Number.isInteger(startId) ? treeNodes()[startId] : null;
  if (sn) {
    treeView.zoom = 0.29;
    treeView.x = treeCanvas.width / 2 - sn.x * treeView.zoom;
    treeView.y = treeCanvas.height / 2 - sn.y * treeView.zoom;
  } else {
    treeView.zoom = 0.24;
    treeView.x = treeCanvas.width / 2;
    treeView.y = treeCanvas.height / 2;
  }
  treeView.inited = true;
}

export function centerTree() {
  setTreeViewCentered();
  renderTreeCanvas();
}

export function zoomTree(f, cx=treeCanvas.width/2, cy=treeCanvas.height/2) {
  cancelAnimationFrame(panFrame);
  const oldZ = treeView.zoom;
  const newZ = Math.max(0.025, Math.min(1.8, oldZ * f));
  treeView.x = cx - ((cx - treeView.x) / oldZ) * newZ;
  treeView.y = cy - ((cy - treeView.y) / oldZ) * newZ;
  treeView.zoom = newZ;
  renderTreeCanvas();
}

export function isOtherClassStartNode(n, classId = state?.classId) {
  const myStart = CLASSES[classId]?.startNode;
  return !!(n && n.type === 'start' && n.id !== myStart);
}

export function canAllocateMasteryNode(n, allocSet = null) {
  if (!n || n.type !== 'mastery' || !state) return false;
  const set = allocSet || new Set((treeDraft().allocatedNodes || []).map(Number));
  if (set.has(n.id) || (treeDraft().unspentPts || 0) <= 0) return false;
  if (!Array.isArray(n.clusterNotables) || !n.clusterNotables.some(nid => set.has(nid))) return false;
  const pool = MASTERY_POOLS[n.masteryCat];
  if (!pool) return false;
  const used = getAllocatedMasteryEffectIds(null, treeDraft());
  return pool.effects.some(eff => !used.has(eff.id));
}

export function allocateMasteryEffect(nodeId, effectId) {
  const n = treeNodes()[nodeId];
  if (!canAllocateMasteryNode(n)) return false;
  const eff = getMasteryEffect(n.masteryCat, effectId);
  if (!eff) return false;
  const used = getAllocatedMasteryEffectIds(null, treeDraft());
  if (used.has(effectId)) return false;
  if (!treeDraft().allocatedMasteries || typeof treeDraft().allocatedMasteries !== 'object') treeDraft().allocatedMasteries = {};
  treeDraft().allocatedNodes.push(n.id);
  treeDraft().allocatedMasteries[n.id] = effectId;
  treeDraft().unspentPts--;
  audio?.playDrop?.(2);
  closeMasteryPicker();
  updateTreeHoverBox(treeView.hoverNode); renderTreeCanvas();
  return true;
}

export function refundMasteryNode(nodeId) {
  const n = treeNodes()[nodeId];
  if (!n || n.type !== 'mastery' || !state || !Array.isArray(treeDraft().allocatedNodes) || !treeDraft().allocatedNodes.includes(nodeId)) return false;
  treeDraft().allocatedNodes = treeDraft().allocatedNodes.filter(id => id !== nodeId);
  if (treeDraft().allocatedMasteries) delete treeDraft().allocatedMasteries[nodeId];
  treeDraft().unspentPts++;
  audio?.playDrop?.(1);
  closeMasteryPicker();
  updateTreeHoverBox(treeView.hoverNode); renderTreeCanvas();
  return true;
}

export function highlightSockets(it) {
  const available = treeNodes().filter(n=>fitsSocket(n,it));
  if (!available.length) return showLootBanner('No compatible socket for this jewel.', 'text-amber-300');
  const nearest = available.find(n=>treeDraft().allocatedNodes.includes(n.id) && !treeDraft().socketedJewels[n.id])
    || available.find(n=>treeDraft().allocatedNodes.includes(n.id))
    || available.sort((a,b)=>(findShortestPassivePath(a.id)?.length??Infinity)-(findShortestPassivePath(b.id)?.length??Infinity))[0];
  const search = document.getElementById('treeSearch') as HTMLInputElement;
  treeView.search = search.value = it.cluster?'large jewel socket':'jewel socket';
  treeView.zoom = .74;
  treeView.x = treeCanvas.width/2-nearest.x*treeView.zoom;
  treeView.y = treeCanvas.height/2-nearest.y*treeView.zoom;
  renderTreeCanvas();
  if (treeDraft().allocatedNodes.includes(nearest.id)) openJewelPicker(nearest);
}

function openJewelPicker(node) {
  const d = treeDraft(), current = d.socketedJewels[node.id];
  const box = document.getElementById('masteryPicker');
  const row = (it,index:number)=>{
    const allowed = index<0 || canSocket(d,node.id,it);
    return `<button data-action="socket-jewel" data-node="${node.id}" data-idx="${index}" ${allowed?'':'disabled'}
      class="arpg-btn flex gap-3 items-center w-full text-left px-3 py-2 rounded-lg text-xs">
      ${getItemIconHtml(it)}<span class="flex-1 text-slate-300 font-normal">
      <b class="rarity-${it.rarity}">${it.name}</b><br>${jewelDetails(it)}</span>
      <b class="text-cyan-300">${!allowed?'Limit reached':index<0?'Remove':current?'Swap':'Socket'}</b></button>`;
  };
  const rows = d.inventory.map((it,i)=>fitsSocket(node,it)?row(it,i):'').join('');
  box.innerHTML = `<section class="arpg-panel p-4 w-full max-w-lg h-[530px] max-h-full flex flex-col gap-2" role="dialog" aria-label="${node.name}">
    <header class="flex items-center justify-between"><h3 class="font-arpg text-amber-200">${node.name}</h3>
    <button class="arpg-btn px-2 text-xs" data-action="close-mastery-picker">Close</button></header>
    <p class="text-xs text-slate-300">${node.desc} Changes are free. Save the tree to apply them.
    ${current?.cluster?'Removing or swapping refunds the entire branch and returns nested jewels.':''}</p>
    <div class="overflow-y-auto min-h-0 flex-1 space-y-2">${current?row(current,-1):''}
    <h4 class="text-xs text-amber-200 border-t border-slate-700 pt-2">Backpack</h4>
    ${rows || '<p class="text-xs text-slate-400">No compatible jewels in your backpack.</p>'}</div></section>`;
  box.classList.remove('hidden');
  box.querySelector('button')?.focus();
}

export function socketJewel(id:number,index:number) {
  const d = treeDraft();
  if (!d.allocatedNodes.includes(id) || (index>=0 && !d.inventory[index])) return;
  if (!changeSocket(d,id,d.inventory[index])) return;
  closeMasteryPicker();
  treeView.hoverNode = null;
  updateTreeHoverBox(null);
  renderTreeCanvas();
}

export function socketInverseImage(nodeId: number, index: number) {
  const node = treeNodes()[nodeId];
  const images = treeDraft().inverseImages;
  const image = images[index];
  if (node?.type !== 'mastery' || !image) return;
  const remove = image.wheelId === node.wheelId;
  for (const other of images) if (other.wheelId === node.wheelId) other.wheelId = null;
  image.wheelId = remove ? null : node.wheelId;
  renderTreeCanvas();
  openMasteryPicker(nodeId);
}

function imagePicker(node, allocated: Set<number>) {
  const images = treeDraft().inverseImages;
  if (!images.length) return '';
  const count = [...allocated].filter(id => treeNodes()[id]?.wheelId === node.wheelId).length;
  const current = images.find(image => image.wheelId === node.wheelId);
  return `<section class="rounded-lg border border-violet-400/50 bg-violet-950/40 p-2 text-xs">
    <strong class="text-amber-200">◇ Inverse Image · Cluster #${node.wheelId + 1}</strong>
    <p class="text-slate-300 my-1">One Image per cluster. Each allocated node gains both bonuses, including the Mastery if allocated. ${count} allocated.</p>
    <div class="space-y-1 max-h-36 overflow-y-auto">${images.map((image, i) => {
      const action = image === current ? 'Remove' : image.wheelId !== null ? 'Move from #' + (image.wheelId + 1) : current ? 'Replace' : 'Socket';
      return `<button data-action="socket-image" data-node="${node.id}" data-idx="${i}" class="arpg-btn flex justify-between gap-2 w-full text-left rounded px-2 py-1.5 ${image === current ? 'text-amber-200 border-amber-400' : 'text-violet-200'}">
        <span>${fmtStats(image.stats)}</span><b class="shrink-0">${action}</b></button>`;
    }).join('')}</div>
  </section>`;
}

function imageHint(node, allocated: boolean) {
  if (node.wheelId == null) return '';
  const images = treeDraft().inverseImages;
  const image = images.find(image => image.wheelId === node.wheelId);
  if (image && allocated) return `<div class="text-violet-200">◇ Inverse Image · ${fmtStats(image.stats)}</div>`;
  if (image) return '<div class="text-violet-300">◇ Inverse Image · Inactive on this node</div>';
  return images.length && node.type === 'mastery' ? '<div class="text-violet-200">Click to socket an Inverse Image</div>' : '';
}

export function openMasteryPicker(nodeId) {
  const n = treeNodes()[nodeId];
  const box = document.getElementById('masteryPicker');
  if (!n || n.type !== 'mastery' || !box || !state) return;
  const pool = MASTERY_POOLS[n.masteryCat];
  if (!pool) return;
  const allocSet = new Set(treeDraft().allocatedNodes.map(Number));
  const isAlloc = allocSet.has(nodeId);
  const activeEffId = isAlloc ? treeDraft().allocatedMasteries?.[nodeId] : null;
  const usedElsewhere = getAllocatedMasteryEffectIds(nodeId, treeDraft());
  const hasClusterNotable = Array.isArray(n.clusterNotables) && n.clusterNotables.some(nid => allocSet.has(nid));

  box.onclick = e => { if (e.target === box) closeMasteryPicker(); };
  box.innerHTML = `<div class="arpg-panel rounded-xl border-amber-400/60 max-w-md w-full p-4 space-y-2.5 shadow-2xl">
    <div class="flex items-center justify-between gap-2 pb-2 border-b border-slate-700">
      <div>
        <div class="font-arpg font-bold text-base" style="color:${pool.color}">${pool.icon} ${pool.name}</div>
        <div class="text-[11px] text-slate-400">${isAlloc ? 'Active Mastery Socket (1 pt spent)' : (hasClusterNotable ? 'Choose 1 Mastery passive bonus (Costs 1 pt)' : 'Allocate a Notable in this cluster first')}</div>
      </div>
      <button data-action="close-mastery-picker" class="arpg-btn rounded px-2 py-0.5 text-xs">✕</button>
    </div>
    <div class="space-y-1.5 max-h-[55vh] overflow-y-auto pr-1">
      ${imagePicker(n, allocSet)}
      ${pool.effects.map(eff => {
        const chosenHere = activeEffId === eff.id;
        const takenOther = usedElsewhere.has(eff.id);
        const supported = Object.keys(eff.stats).length>0;
        const canPick = supported && !isAlloc && hasClusterNotable && !takenOther && (treeDraft().unspentPts || 0) > 0;
        const cls = chosenHere
          ? 'border-amber-400 bg-amber-950/50 text-amber-100'
          : takenOther
          ? 'border-slate-800 bg-black/40 text-slate-500 opacity-60 cursor-not-allowed'
          : canPick
          ? 'border-slate-600 bg-slate-900/80 hover:border-cyan-400 text-slate-100 cursor-pointer'
          : 'border-slate-800 bg-black/40 text-slate-400 opacity-75 cursor-not-allowed';
        const tag = !supported ? '<span class="text-rose-300">Effect unavailable</span>' : chosenHere
          ? '<span class="text-[9.5px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-500/25 text-amber-300 border border-amber-400/50">Active</span>'
          : takenOther
          ? '<span class="text-[9.5px] text-emerald-400/90 font-semibold">✓ Allocated in another cluster</span>'
          : canPick
          ? '<span class="text-[9.5px] text-cyan-300 font-semibold">Allocate (1 pt)</span>'
          : '';
        return `<button ${canPick ? `data-action="allocate-mastery" data-node="${nodeId}" data-eff="${eff.id}"` : 'disabled'} class="w-full text-left border rounded-lg px-2.5 py-2 transition flex flex-col gap-0.5 ${cls}">
          <div class="text-xs font-medium">${eff.desc}</div>
          ${tag ? `<div>${tag}</div>` : ''}
        </button>`;
      }).join('')}
    </div>
    <div class="flex justify-between items-center pt-1.5 border-t border-slate-800">
      <div class="text-[11px] text-slate-400">Available Points: <b class="text-amber-300">${treeDraft().unspentPts || 0}</b></div>
      <div class="flex gap-1.5">
        ${isAlloc ? `<button data-action="refund-mastery" data-node="${nodeId}" class="arpg-btn rounded px-2.5 py-1 text-xs text-rose-300 border-rose-500/50">Refund Mastery (+1 pt)</button>` : ''}
        <button data-action="close-mastery-picker" class="arpg-btn rounded px-3 py-1 text-xs">Close</button>
      </div>
    </div>
  </div>`;
  box.classList.remove('hidden');
}

export function closeMasteryPicker() {
  document.getElementById('masteryPicker')?.classList.add('hidden');
}

export function canAllocatePassiveNode(n, allocSet = null) {
  if (!n || !state) return false;
  if (n.type === 'mastery') return canAllocateMasteryNode(n, allocSet);
  const set = allocSet || new Set((treeDraft().allocatedNodes || []).map(Number));
  if (set.has(n.id) || (treeDraft().unspentPts || 0) <= 0 || isOtherClassStartNode(n)) return false;
  return Array.isArray(n.links) && n.links.some(lid => set.has(lid));
}

export function allocatePassiveNode(nodeId) {
  const n = treeNodes()[nodeId];
  if (!canAllocatePassiveNode(n)) return false;
  if (n.type === 'mastery') {
    openMasteryPicker(n.id);
    return false;
  }
  treeDraft().allocatedNodes.push(n.id);
  treeDraft().unspentPts--;
  audio?.playDrop?.(2);
  updateTreeHoverBox(treeView.hoverNode); renderTreeCanvas();
  return true;
}

/** Multi-source BFS finding shortest path from allocated nodes to targetId without traversing mastery or other class start nodes. */
export function findShortestPassivePath(targetId: number, allocSet: Set<number> | null = null): number[] | null {
  if (!state) return null;
  const target = treeNodes()[targetId];
  if (!target || target.type === 'mastery' || isOtherClassStartNode(target)) return null;
  const set = allocSet || new Set<number>((treeDraft().allocatedNodes || []).map(Number));
  if (set.has(targetId)) return null;

  const seeds = allocSet ? [...allocSet] : (treeDraft().allocatedNodes || []).map(Number);
  const parent = new Map<number, number | null>();
  const queue: number[] = [];
  for (const id of seeds) {
    const sn = treeNodes()[id];
    if (!sn || sn.type === 'mastery' || parent.has(id)) continue;
    parent.set(id, null);
    queue.push(id);
  }

  let head = 0;
  let found = false;
  while (head < queue.length && !found) {
    const cur = queue[head++];
    const curNode = treeNodes()[cur];
    if (!curNode || !Array.isArray(curNode.links)) continue;
    for (const lid of curNode.links) {
      if (parent.has(lid)) continue;
      const nextNode = treeNodes()[lid];
      if (!nextNode || nextNode.type === 'mastery' || isOtherClassStartNode(nextNode)) continue;
      parent.set(lid, cur);
      if (lid === targetId) {
        found = true;
        break;
      }
      queue.push(lid);
    }
  }
  if (!found) return null;

  const path: number[] = [];
  let cur: number | null = targetId;
  while (cur !== null) {
    path.push(cur);
    cur = parent.get(cur) ?? null;
  }
  path.reverse();
  return path.length >= 2 ? path : null;
}

/** Allocates every node along the shortest path to targetId if enough passive points are available. */
export function allocatePassivePath(targetId: number): boolean {
  if (!state) return false;
  const n = treeNodes()[targetId];
  if (!n || n.type === 'mastery' || isOtherClassStartNode(n)) return false;
  const allocSet = new Set<number>((treeDraft().allocatedNodes || []).map(Number));
  if (allocSet.has(targetId)) return false;

  const path = findShortestPassivePath(targetId, allocSet);
  if (!path || path.length < 2) return false;
  const nodesToAllocate = path.slice(1);
  const cost = nodesToAllocate.length;
  const avail = treeDraft().unspentPts || 0;
  if (avail < cost) {
    showLootBanner(`Need ${cost} Passive Point${cost > 1 ? 's' : ''} to allocate path (Have ${avail})!`, 'text-rose-300');
    return false;
  }

  let hasNotableOrKeystone = false;
  for (const id of nodesToAllocate) {
    if (!allocSet.has(id)) {
      treeDraft().allocatedNodes.push(id);
      allocSet.add(id);
      const pn = treeNodes()[id];
      if (pn && (pn.type === 'notable' || pn.type === 'keystone')) hasNotableOrKeystone = true;
    }
  }
  treeDraft().unspentPts -= cost;
  audio?.playDrop?.(hasNotableOrKeystone ? 4 : 2);
  updateTreeHoverBox(treeView.hoverNode);
  renderTreeCanvas();

  return true;
}

function passiveRefundNodes(nodeId: number, allocated = new Set(treeDraft().allocatedNodes.map(Number))) {
  return passiveRefund(allocated, CLASSES[treeDraft().classId].startNode, nodeId, treeNodes());
}

export function canRefundPassiveNode(nodeId: number) {
  return !!state && passiveRefundNodes(nodeId).size > 0;
}

export function refundPassiveNode(nodeId: number) {
  if (!state) return false;
  if (treeNodes()[nodeId]?.type === 'mastery') return refundMasteryNode(nodeId);
  const refund = passiveRefundNodes(nodeId);
  if (!refund.size) return false;
  treeDraft().allocatedNodes = treeDraft().allocatedNodes.filter(id => !refund.has(Number(id)));
  for (const id of refund) delete treeDraft().allocatedMasteries?.[id];
  treeDraft().unspentPts += refund.size;
  returnUnallocated(treeDraft());
  treeView.hoverNode = null;
  audio?.playDrop?.(1);
  updateTreeHoverBox(treeView.hoverNode); renderTreeCanvas();
  return true;
}

export function renderTreeCanvas() {
  if (!state) return;
  const { dirty, gold, chaos } = treeChanges();
  document.getElementById('treePts').textContent = String(treeDraft().unspentPts);
  const respec = document.getElementById('ascRespec') as HTMLButtonElement;
  respec.hidden = !treeDraft().ascendancyId;
  respec.disabled = runtime.mode !== 'hideout';
  respec.textContent = respec.disabled ? 'Respec Ascendancy (Hideout only)' : 'Respec Ascendancy (5 Chaos Orbs)';
  const badge = document.getElementById('treeUnsavedBadge');
  badge.textContent = 'Unsaved Changes' + (gold ? ' (150g)' : '') + (chaos ? ' (' + chaos + ' Chaos)' : '');
  badge.classList.toggle('hidden', !dirty);
  for (const id of ['btnSaveTree', 'btnDiscardTree']) {
    (document.getElementById(id) as HTMLButtonElement).disabled = !dirty;
  }
  const r = treeCanvas.getBoundingClientRect();
  const width=Math.max(300,Math.round(r.width)), height=Math.max(240,Math.round(r.height));
  if (treeCanvas.width!==width) treeCanvas.width=width;
  if (treeCanvas.height!==height) treeCanvas.height=height;
  const nodes=refreshGraph();
  if (treeView.search && !pulseFrame) pulseFrame=requestAnimationFrame(()=>{
    pulseFrame=0;
    if (runtime.modalOpen==='tree' && treeView.search) renderTreeCanvas();
  });
  if (!treeView.inited) setTreeViewCentered();
  const titleEl = document.getElementById('treeModalTitle');
  if (titleEl && titleEl.dataset.count!==String(nodes.length)) {
    titleEl.dataset.count=String(nodes.length);
    const keyCnt = nodes.filter(n => n.type === 'keystone').length;
    const mastCnt = nodes.filter(n => n.type === 'mastery').length;
    titleEl.textContent = `PASSIVE SKILL TREE (${nodes.length} NODES • ${keyCnt} KEYSTONES • ${mastCnt} MASTERIES)`;
  }

  drawStarfield(tCtx);
  tCtx.save(); tCtx.translate(treeView.x, treeView.y); tCtx.scale(treeView.zoom, treeView.zoom);

  const allocSet = new Set<number>((treeDraft().allocatedNodes || []).map(Number));
  const effects = jewelEffects(treeDraft(),allocSet,()=>{});
  const hoverNode = treeView.hoverNode && !('ascendancyId' in treeView.hoverNode) ? treeView.hoverNode : null;
  const hoverPath = (hoverNode && hoverNode.type !== 'mastery' && !allocSet.has(hoverNode.id) && !isOtherClassStartNode(hoverNode))
    ? findShortestPassivePath(hoverNode.id, allocSet)
    : null;
  const refund = hoverNode && allocSet.has(hoverNode.id) ? passiveRefundNodes(hoverNode.id, allocSet) : new Set<number>();
  const hoverPathCost = hoverPath ? hoverPath.length - 1 : 0;
  const canAffordPath = hoverPath !== null && (treeDraft().unspentPts || 0) >= hoverPathCost;
  const pathNodeSet = new Set<number>(hoverPath ? hoverPath.slice(1) : []);
  const pad = Math.max(50,20/treeView.zoom);
  const minWx = (-treeView.x) / treeView.zoom - pad;
  const maxWx = (treeCanvas.width - treeView.x) / treeView.zoom + pad;
  const minWy = (-treeView.y) / treeView.zoom - pad;
  const maxWy = (treeCanvas.height - treeView.y) / treeView.zoom + pad;

  // Cull before drawing. Use the complete circle bounds for curved connections.
  nodes.forEach(n => {
    n.links.forEach(lid => {
      if (lid < n.id) return;
      const o = lastGraph[lid]; if (!o) return;
      if (n.wheel && n.wheel===o.wheel) {
        const {cx,cy,r}=n.wheel;
        if (cx+r<minWx || cy+r<minWy || cx-r>maxWx || cy-r>maxWy) return;
      } else if ((n.x < minWx && o.x < minWx) || (n.x > maxWx && o.x > maxWx) || (n.y < minWy && o.y < minWy) || (n.y > maxWy && o.y > maxWy)) return;
      const both = allocSet.has(n.id) && allocSet.has(o.id);
      tCtx.strokeStyle = both ? '#ffe19c' : 'rgba(212,184,122,0.44)';
      tCtx.lineWidth = both ? Math.max(5,1.9/treeView.zoom) : Math.max(2.4,.85/treeView.zoom);
      if (n.wheel) strokePassiveEdge(tCtx,n,o);
      else {
        tCtx.beginPath(); tCtx.moveTo(n.x, n.y); tCtx.lineTo(o.x, o.y); tCtx.stroke();
      }
    });
  });

  // Preview the shortest route to the hovered node.
  if (hoverPath && hoverPath.length >= 2) {
    tCtx.save();
    tCtx.lineCap = 'round';
    tCtx.lineJoin = 'round';
    tCtx.strokeStyle = canAffordPath ? 'rgba(34, 211, 238, 0.32)' : 'rgba(244, 63, 94, 0.28)';
    tCtx.lineWidth = 9.5;
    for (let i = 0; i < hoverPath.length - 1; i++) {
      const nA = treeNodes()[hoverPath[i]];
      const nB = treeNodes()[hoverPath[i + 1]];
      if (nA && nB) strokePassiveEdge(tCtx, nA, nB);
    }
    tCtx.strokeStyle = canAffordPath ? '#22d3ee' : '#fb7185';
    tCtx.lineWidth = canAffordPath ? 4.4 : 3.6;
    if (!canAffordPath) tCtx.setLineDash([8, 6]);
    for (let i = 0; i < hoverPath.length - 1; i++) {
      const nA = treeNodes()[hoverPath[i]];
      const nB = treeNodes()[hoverPath[i + 1]];
      if (nA && nB) strokePassiveEdge(tCtx, nA, nB);
    }
    tCtx.restore();
  }

  drawRefundEdges(tCtx, refund, allocSet, treeNodes(), strokePassiveEdge);

  // Nodes and jewel influence.
  const q = treeView.search;
  const showLabels = treeView.zoom >= 0.26;
  for (const [id,it] of Object.entries(treeDraft().socketedJewels)) {
    const radius = uniqueJewels[it.fx]?.radius;
    const center = treeNodes()[id];
    if (!radius || !center) continue;
    tCtx.beginPath(); tCtx.arc(center.x,center.y,radius,0,Math.PI*2);
    tCtx.strokeStyle = jewelColors[it.jewel]+'aa'; tCtx.lineWidth=2; tCtx.stroke();
    tCtx.fillStyle = jewelColors[it.jewel]+'16'; tCtx.fill();
  }
  const labels = passiveLabels(tCtx,treeView.zoom);
  nodes.forEach(n => {
    if (n.x < minWx || n.x > maxWx || n.y < minWy || n.y > maxWy) return;
    const alloc = allocSet.has(n.id);
    const granted = effects.granted.has(n.id);
    const lockedOtherStart = isOtherClassStartNode(n);
    const canAlloc = canAllocatePassiveNode(n, allocSet);
    const removing = refund.has(n.id);
    const inPath = pathNodeSet.has(n.id) || removing;
    const mPool = n.type === 'mastery' ? MASTERY_POOLS[n.masteryCat] : null;
    const jewel = treeDraft().socketedJewels[n.id];
    const match = Boolean(q && (
      jewel?.name.toLowerCase().includes(q) ||
      n.type.includes(q) ||
      n.name.toLowerCase().includes(q) ||
      n.desc.toLowerCase().includes(q) ||
      (mPool && mPool.effects.some(ef => ef.desc.toLowerCase().includes(q)))
    ));
    const rad = passiveRadius(n);
    const available = !alloc && canAlloc;
    const accent = inPath ? (removing||!canAffordPath?refundColor:'#38bdf8') :
      hoverNode===n?'#fff':jewel?jewelColors[jewel.jewel]:available?'#38bdf8':'';
    drawTreeIcon(tCtx,n,rad,alloc||granted,accent,match,treeView.zoom);
    if (showLabels || hoverNode) labels.node(n.x,n.y,rad);
    if ((showLabels || hoverNode===n) && n.type !== 'minor') {
      labels.name(n,match ? rad+9 : rad,match ? '#fde047' : alloc ? '#fef3c7' : lockedOtherStart ? '#8192af' : '#cbd5e1',match,hoverNode===n);
    }
  });
  labels.draw();
  drawAnnex(tCtx, treeView.hoverNode, treeView.search, treeDraft(),treeView.zoom);
  if (hoverNode && (hoverPath || refund.size)) {
    const radius = passiveRadius(hoverNode);
    drawPointBadge(tCtx, hoverNode, radius, refund.size || hoverPathCost, treeDraft().unspentPts, refund.size > 0);
  }
  tCtx.restore();
}

function passiveRadius(n) {
  if (n.parent!=null) return n.type==='minor'?19:25;
  if (n.type==='start' || n.type==='keystone') return 57;
  if (n.type==='minor') return 29;
  return n.type==='notable'?42:37;
}

export function getPassiveNodeHitRadius(n, zoom = treeView.zoom || 1) {
  return Math.max(passiveRadius(n), Math.min(42,14/zoom));
}

export function findPassiveNodeAt(wx, wy, zoom = (treeView.zoom || 1)) {
  let best = null, bestDist = Infinity;
  for (const n of refreshGraph()) {
    if (!n) continue;
    const d = Math.hypot(n.x - wx, n.y - wy);
    const hitR = getPassiveNodeHitRadius(n, zoom);
    if (d <= hitR && d < bestDist) {
      best = n;
      bestDist = d;
    }
  }
  return best;
}

export function findTreeNodeAt(wx, wy, zoom = (treeView.zoom || 1)) {
  return findAnnexNode(wx, wy, treeDraft()) ?? findPassiveNodeAt(wx, wy, zoom);
}

export function respecTree() {
  if (treeDraft().currencies.gold < 150 || treeDraft().allocatedNodes.length <= 1) return;
  respecPending = true;
  treeDraft().unspentPts += treeDraft().allocatedNodes.length - 1;
  treeDraft().allocatedNodes = [CLASSES[treeDraft().classId].startNode];
  treeDraft().allocatedMasteries = {};
  returnUnallocated(treeDraft());
  treeView.hoverNode = null;
  closeMasteryPicker();
  updateTreeHoverBox(treeView.hoverNode); renderTreeCanvas();
}

// Some exported rules refer to systems that have no equivalent in this game.
const unavailableKeystones = new Set([
  'call_to_arms','arsenal_of_vengeance','necromantic_aegis','worship_the_blightheart',
  'minion_instability','conduit','bloodsoaked_blade'
]);
const unhandledMajors = new Set([
  'ancestralFury','warBringer','unwaveringFaith','radiantCrusade','unwaveringCrusade','marshalOfDivinity',
  'tukohamaWarsHerald','ramakoSunsLight','sioneSunsRoar','ngamahuFlamesAdvance','instrumentsOfZeal',
  'instrumentsOfVirtue','determinedSurvivor','measuredRetaliation','weaponMaster','unhallowedRite',
  'bringerOfRuin','liegeOfThePrimordial','inspirational','worthyCauses','mistressOfSacrifice','essenceGlutton',
  'plaguebringer','corpsePact','brutalFervour','mysticalInfusion','masterDistiller','masterToxicist',
  'masterSurgeon','naturesBoon','perfectCrime','demolitionsSpecialist','chainReaction','shrapnelSpecialist',
  'avatarOfTheWilds','experiencedHerbalist','enduringSuffusion','seasonedHunter','mothersTeachings',
  'lessonOfTheSeasons','occupyingForce'
]);
function effectNotice(node) {
  const missing=unavailableKeystones.has(node.stats?.keystone) ||
    (['minor','notable','small'].includes(node.type) || unhandledMajors.has(node.effectFlag)) &&
      !Object.keys(node.stats||{}).length;
  return missing ? '<div class="text-rose-300">Effect unavailable. Allocating still unlocks connected nodes.</div>' : '';
}

function updateTreeHoverBox(found: any): void {
  const box = document.getElementById('treeNodeHover');
  if (!box) return;
  if (!found || !state) {
    box.classList.add('hidden');
    return;
  }
  box.classList.remove('hidden');
  if ('ascendancyId' in found) {
    const owned = treeDraft().allocatedAscendancyNodes.includes(found.id);
    const tier = found.type === 'origin' ? 'Free Origin' : found.type === 'major' ? 'Major Notable' : 'Small Ascendancy';
    const cost = ascendancyPath(found.id, owned, treeDraft()).length;
    const amount = `${cost} Ascendancy Point${cost === 1 ? '' : 's'}`;
    const hint = !cost ? (found.choice ? 'Refund the other choice first.' : '') : owned ? refundHint(cost) : cost <= availablePoints(treeDraft())
      ? `Left-click to allocate ${cost === 1 ? 'this node' : 'the path'} (${amount})`
      : `Requires ${amount}. You have ${availablePoints(treeDraft())}.`;
    box.innerHTML = `<b class="text-amber-200">${found.name}</b> · ${tier}<p class="my-1 whitespace-pre-line">${found.description}</p>${effectNotice(found)}<span class="text-amber-300">${hint}</span>`;
    return;
  }
  if (found.type === 'mastery') {
    const pool = MASTERY_POOLS[found.masteryCat];
    const allocSet = new Set((treeDraft().allocatedNodes || []).map(Number));
    const isAlloc = allocSet.has(found.id);
    const effId = isAlloc ? treeDraft().allocatedMasteries?.[found.id] : null;
    const activeEff = effId ? getMasteryEffect(found.masteryCat, effId) : null;
    const hasNotable = Array.isArray(found.clusterNotables) && found.clusterNotables.some(cid => allocSet.has(cid));
    const used = getAllocatedMasteryEffectIds(found.id, treeDraft());
    box.innerHTML = `<div class="font-arpg font-bold text-sm" style="color:${pool?.color||'#fde047'}">${pool?.icon||'✦'} ${found.name}</div>
      <div class="text-[10px] uppercase text-slate-400 mb-0.5">Mastery Socket</div>
      ${imageHint(found, isAlloc)}
      ${activeEff ? `<div class="text-amber-200 font-semibold">✓ Active: ${activeEff.desc}</div><div class="text-[10px] text-slate-400 mt-1">Right-click to refund (+1 pt)</div>` : `<div class="${hasNotable?'text-cyan-300':'text-slate-400'} mb-1">${hasNotable ? '✓ Unlocked — Left-click to choose Mastery bonus (1 pt)' : '\uE103 Allocate a Notable in this cluster to unlock'}</div><div class="text-[10px] text-slate-300 space-y-0.5">${(pool?.effects||[]).slice(0,4).map(ef => `<div class="${used.has(ef.id)?'line-through opacity-50':''}">• ${ef.desc}</div>`).join('')}</div>`}`;
    return;
  }
  const allocSet = new Set<number>((treeDraft().allocatedNodes || []).map(Number));
  const isAlloc = allocSet.has(found.id);
  const effects = jewelEffects(treeDraft(),allocSet,()=>{});
  const stats = effects.stats(found);
  const jewelHint = effects.granted.has(found.id) ? 'Granted by Unnatural Instinct' :
    !stats ? 'Bonuses suppressed by a jewel' : stats!==found.stats ? 'Modified by a jewel' : '';
  let statusNote = '';
  if (isOtherClassStartNode(found)) {
    statusNote = '<div class="text-rose-400 font-semibold mt-1">\uE103 Locked — Another class\'s starting node</div>';
  } else if (isAlloc && found.type !== 'start') {
    statusNote = `<div class="text-rose-300 font-semibold mt-1">${refundHint(passiveRefundNodes(found.id, allocSet).size)}</div>`;
  } else if (!isAlloc) {
    const path = findShortestPassivePath(found.id, allocSet);
    if (path) {
      const cost = path.length - 1;
      const avail = treeDraft().unspentPts || 0;
      statusNote = avail >= cost
        ? `<div class="text-cyan-300 font-semibold mt-1">✓ Click to allocate ${cost > 1 ? `path (${cost} pts)` : '(1 pt)'}</div>`
        : `<div class="text-rose-400 font-semibold mt-1">✗ Requires ${cost} pt${cost > 1 ? 's' : ''} (Have ${avail})</div>`;
    }
  }
  const socketed = treeDraft().socketedJewels[found.id];
  box.innerHTML = `<div class="font-arpg font-bold text-sm ${found.type==='keystone'?'text-purple-300':'text-amber-300'}">${found.name}</div>
    <div class="text-[10px] uppercase text-slate-400 mb-0.5">${found.type}</div>
    <div class="text-slate-200">${stats && stats!==found.stats ? fmtStats(stats) : found.desc}</div>
    ${effectNotice(found)}
    ${jewelHint ? `<div class="text-emerald-300">${jewelHint}</div>` : ''}
    ${found.type==='socket' && isAlloc ? '<div class="text-cyan-300 mt-1">Click to manage jewels</div>':''}
    ${socketed ? `<div class="mt-1 font-arpg font-bold text-sm rarity-${socketed.rarity}">${socketed.name}</div><div class="text-[11px] text-blue-200">${jewelDetails(socketed)}</div>` : ''}
    ${imageHint(found, isAlloc)}
    ${statusNote}`;
}

export function initTreeInput() {
  bakeTreeIcons([...tree.filter(n=>!n.asc), ...Object.values(ASCENDANCIES).flatMap(d=>d.nodes)]);
  document.getElementById('treeSearch').oninput = e => { treeView.search = (e.target as HTMLInputElement).value.trim().toLowerCase(); renderTreeCanvas(); };
  treeCanvas.addEventListener('contextmenu', e => e.preventDefault());
  treeCanvas.addEventListener('mousedown', e => {
    const r = treeCanvas.getBoundingClientRect();
    const wx = (e.clientX - r.left - treeView.x) / treeView.zoom;
    const wy = (e.clientY - r.top - treeView.y) / treeView.zoom;
    cancelAnimationFrame(panFrame);
    const hit = findTreeNodeAt(wx, wy);
    if (e.button === 2 && hit && 'ascendancyId' in hit) return clickAnnex(hit,true);
    if (e.button === 2 && hit && treeDraft().allocatedNodes.includes(hit.id)) {
      refundPassiveNode(hit.id);
      return;
    }
    if (e.button === 0) {
      treeView.dragging = true;
      treeView.dragMoved = false;
      treeView.dragStartX = e.clientX;
      treeView.dragStartY = e.clientY;
      treeView.downNode = hit || null;
      treeView.lx = e.clientX;
      treeView.ly = e.clientY;
    }
  });
  window.addEventListener('mouseup', e => {
    const wasDragging = treeView.dragging;
    const wasMoved = treeView.dragMoved;
    const clickedNode = treeView.downNode;
    treeView.dragging = false;
    treeView.dragMoved = false;
    treeView.downNode = null;
    if (wasDragging) treeCanvas.style.cursor = treeView.hoverNode ? 'pointer' : 'grab';
    if (wasDragging && !wasMoved && e.button === 0 && clickedNode) {
      if ('ascendancyId' in clickedNode) return clickAnnex(clickedNode);
      if (clickedNode.type==='socket' && treeDraft().allocatedNodes.includes(clickedNode.id)) return openJewelPicker(clickedNode);
      if (clickedNode.type === 'mastery') {
        const allocSet = new Set((treeDraft().allocatedNodes || []).map(Number));
        const hasNotable = Array.isArray(clickedNode.clusterNotables) && clickedNode.clusterNotables.some(cid => allocSet.has(cid));
        if (allocSet.has(clickedNode.id) || hasNotable || treeDraft().inverseImages.length) openMasteryPicker(clickedNode.id);
        else showLootBanner(`\uE103 Allocate a Notable in this cluster first to unlock ${clickedNode.name}!`, 'text-amber-300');
        return;
      }
      if (!isOtherClassStartNode(clickedNode)) {
        allocatePassivePath(clickedNode.id);
      }
    }
  });
  treeCanvas.addEventListener('mousemove', e => {
    const r = treeCanvas.getBoundingClientRect();
    if (treeView.dragging) {
      if (!treeView.dragMoved && Math.hypot(e.clientX - treeView.dragStartX, e.clientY - treeView.dragStartY) > 5) {
        treeView.dragMoved = true;
        treeCanvas.style.cursor = 'grabbing';
      }
      if (treeView.dragMoved) {
        treeView.x += e.clientX - treeView.lx; treeView.y += e.clientY - treeView.ly;
        treeView.lx = e.clientX; treeView.ly = e.clientY; renderTreeCanvas();
      }
      return;
    }
    const wx = (e.clientX - r.left - treeView.x) / treeView.zoom;
    const wy = (e.clientY - r.top - treeView.y) / treeView.zoom;
    const found = findTreeNodeAt(wx, wy);
    if (found !== treeView.hoverNode) {
      treeView.hoverNode = found || null;
      treeCanvas.style.cursor = found ? 'pointer' : 'grab';
      updateTreeHoverBox(found || null);
      renderTreeCanvas();
    }
  });
  treeCanvas.addEventListener('mouseleave', () => {
    if (!treeView.dragging && treeView.hoverNode) {
      treeView.hoverNode = null;
      treeCanvas.style.cursor = 'grab';
      updateTreeHoverBox(null);
      renderTreeCanvas();
    }
  });
  treeCanvas.addEventListener('wheel', e => {
    e.preventDefault(); zoomTree(e.deltaY < 0 ? 1.12 : 0.89,e.offsetX,e.offsetY);
  }, { passive: false });
}
