import { drawMastery, passiveLabels } from '../passiveLabels';
import { drawNodeStar, drawStarfield } from './constellation';
import { annexX, drawAnnex, findAnnexNode } from '../passiveTree';
import { openAscendancyPicker } from '../ascendancyModal';
import { passiveRefund } from '../../engine/treeRefund';
import { drawPointBadge, drawRefundEdges, refundColor, refundHint } from '../treePreview';
import { ascendancyPath, availablePoints, changeAscendancyNode, getTotalAscendancyPoints, resetAscendancy } from '../../engine/ascendancy';
import { CLASSES } from '../../data/classes';
import { fmtStats } from '../../data/passiveTree';

import { MASTERY_POOLS, PASSIVE_NODES, PASSIVE_RINGS, PASSIVE_WHEELS, PASSIVE_WHEEL_EDGES, getAllocatedMasteryEffectIds, getMasteryEffect } from '../../data/passiveTree';

import { audio } from '../../render/audio';

import { saveGame } from '../../state/save';

import { runtime, state } from '../../state/store';
import { openConfirmPopup } from './confirmPopup';

import { showLootBanner, updateHUD } from '../hud';



let draft: typeof state | null = null;
let initialChaos = 0;
let respecPending = false;

export function treeDraft() {
  if (!draft) {
    initialChaos = state.currencies.chaos;
    draft = { ...state, currencies: { ...state.currencies }, allocatedNodes: [...state.allocatedNodes],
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
  return { dirty: passive || asc || images, gold: passive && respecPending && state.allocatedNodes.length > 1 ? 150 : 0,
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
  x: 0, y: 0, zoom: 0.44,
  dragging: false, dragMoved: false, dragStartX: 0, dragStartY: 0, downNode: null,
  lx: 0, ly: 0, hoverNode: null, search: '', inited: false
};

function passiveEdgeKey(a: number, b: number): string {
  return a < b ? `${a}_${b}` : `${b}_${a}`;
}

const PASSIVE_ARC_MAP = new Map<string, { cx: number; cy: number; r: number }>();
PASSIVE_RINGS.forEach(rg => {
  PASSIVE_ARC_MAP.set(passiveEdgeKey(rg.a, rg.b), { cx: 0, cy: 0, r: rg.r });
});
PASSIVE_WHEELS.forEach(w => {
  w.arcs.forEach(([idA, idB]) => {
    PASSIVE_ARC_MAP.set(passiveEdgeKey(idA, idB), { cx: w.cx, cy: w.cy, r: w.r });
  });
});

function strokePassiveEdge(ctx: CanvasRenderingContext2D, nA: any, nB: any): void {
  const arc = PASSIVE_ARC_MAP.get(passiveEdgeKey(nA.id, nB.id));
  ctx.beginPath();
  if (arc) {
    const angA = Math.atan2(nA.y - arc.cy, nA.x - arc.cx);
    const angB = Math.atan2(nB.y - arc.cy, nB.x - arc.cx);
    let diff = angB - angA;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ctx.arc(arc.cx, arc.cy, arc.r, angA, angA + diff, diff < 0);
  } else {
    ctx.moveTo(nA.x, nA.y);
    ctx.lineTo(nB.x, nB.y);
  }
  ctx.stroke();
}

let panFrame = 0;
export function focusAscendancy() {
  if (!treeDraft().ascendancyId && getTotalAscendancyPoints(treeDraft().level)) return openAscendancyPicker();
  cancelAnimationFrame(panFrame);
  treeView.hoverNode = null;
  updateTreeHoverBox(null);
  const { x, y, zoom } = treeView;
  const z = Math.min(1.35, treeCanvas.height/646, treeCanvas.width/760);
  const start = performance.now();
  function pan(now: number) {
    const fraction = Math.min(1,Math.max(0,(now-start)/430));
    const t = 1 - (1-fraction)**3;
    treeView.zoom = zoom + (z-zoom)*t;
    treeView.x = x + (treeCanvas.width/2 - annexX*z - x)*t;
    treeView.y = y + (treeCanvas.height/2 - y)*t;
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
      if (!resetAscendancy(treeDraft())) return showLootBanner('Requires Hideout, 5 Chaos Orbs and all bonus passive points unspent.', 'text-amber-300');
      treeView.hoverNode = null;
      updateTreeHoverBox(treeView.hoverNode);
      renderTreeCanvas();
      if (!treeDraft().ascendancyId) openAscendancyPicker();
    },
  });
}

function clickAnnex(node, refund = false) {
  if (node.type === 'action' && refund) return;
  if (node.id === 'choose') return openAscendancyPicker();
  if (node.id === 'switch') return respecAscendancy();
  const cost = ascendancyPath(node.id, refund, treeDraft()).length;
  if (!refund && cost > availablePoints(treeDraft())) {
    showLootBanner(`Need ${cost} Ascendancy Point${cost === 1 ? '' : 's'} for this path. You have ${availablePoints(treeDraft())}.`, 'text-rose-300');
    return;
  }
  if (!changeAscendancyNode(node.id, refund, treeDraft())) return showLootBanner('Refund the bonus passive points first.', 'text-rose-300');
  audio?.playDrop?.(refund ? 1 : node.type === 'major' ? 4 : 2);

  updateTreeHoverBox(treeView.hoverNode);
  renderTreeCanvas();
  if (!treeDraft().ascendancyId) openAscendancyPicker();
}

export function setTreeViewCentered() {
  cancelAnimationFrame(panFrame);
  const startId = CLASSES[state?.classId]?.startNode;
  const sn = Number.isInteger(startId) ? PASSIVE_NODES[startId] : null;
  if (sn) {
    treeView.zoom = 0.44;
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

export function zoomTree(f) {
  cancelAnimationFrame(panFrame);
  const oldZ = treeView.zoom;
  const newZ = Math.max(0.10, Math.min(1.8, oldZ * f));
  const cx = treeCanvas.width / 2, cy = treeCanvas.height / 2;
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
  const n = PASSIVE_NODES[nodeId];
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
  const n = PASSIVE_NODES[nodeId];
  if (!n || n.type !== 'mastery' || !state || !Array.isArray(treeDraft().allocatedNodes) || !treeDraft().allocatedNodes.includes(nodeId)) return false;
  treeDraft().allocatedNodes = treeDraft().allocatedNodes.filter(id => id !== nodeId);
  if (treeDraft().allocatedMasteries) delete treeDraft().allocatedMasteries[nodeId];
  treeDraft().unspentPts++;
  audio?.playDrop?.(1);
  closeMasteryPicker();
  updateTreeHoverBox(treeView.hoverNode); renderTreeCanvas();
  return true;
}

export function socketInverseImage(nodeId: number, index: number) {
  const node = PASSIVE_NODES[nodeId];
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
  const count = [...allocated].filter(id => PASSIVE_NODES[id]?.wheelId === node.wheelId).length;
  const current = images.find(image => image.wheelId === node.wheelId);
  return `<section class="rounded-lg border border-violet-400/50 bg-violet-950/40 p-2 text-xs">
    <strong class="text-amber-200">◇ Inverse Image · Cluster #${node.wheelId + 1}</strong>
    <p class="text-slate-300 my-1">One Image per cluster. Each allocated node gains both bonuses, including the Mastery if allocated. ${count}/6 allocated.</p>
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
  const n = PASSIVE_NODES[nodeId];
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
        const canPick = !isAlloc && hasClusterNotable && !takenOther && (treeDraft().unspentPts || 0) > 0;
        const cls = chosenHere
          ? 'border-amber-400 bg-amber-950/50 text-amber-100'
          : takenOther
          ? 'border-slate-800 bg-black/40 text-slate-500 opacity-60 cursor-not-allowed'
          : canPick
          ? 'border-slate-600 bg-slate-900/80 hover:border-cyan-400 text-slate-100 cursor-pointer'
          : 'border-slate-800 bg-black/40 text-slate-400 opacity-75 cursor-not-allowed';
        const tag = chosenHere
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
  const n = PASSIVE_NODES[nodeId];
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
  const target = PASSIVE_NODES[targetId];
  if (!target || target.type === 'mastery' || isOtherClassStartNode(target)) return null;
  const set = allocSet || new Set<number>((treeDraft().allocatedNodes || []).map(Number));
  if (set.has(targetId)) return null;

  const seeds = allocSet ? [...allocSet] : (treeDraft().allocatedNodes || []).map(Number);
  const parent = new Map<number, number | null>();
  const queue: number[] = [];
  for (const id of seeds) {
    const sn = PASSIVE_NODES[id];
    if (!sn || sn.type === 'mastery' || parent.has(id)) continue;
    parent.set(id, null);
    queue.push(id);
  }

  let head = 0;
  let found = false;
  while (head < queue.length && !found) {
    const cur = queue[head++];
    const curNode = PASSIVE_NODES[cur];
    if (!curNode || !Array.isArray(curNode.links)) continue;
    for (const lid of curNode.links) {
      if (parent.has(lid)) continue;
      const nextNode = PASSIVE_NODES[lid];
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
  const n = PASSIVE_NODES[targetId];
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
      const pn = PASSIVE_NODES[id];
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
  return passiveRefund(allocated, CLASSES[treeDraft().classId].startNode, nodeId);
}

export function canRefundPassiveNode(nodeId: number) {
  return !!state && passiveRefundNodes(nodeId).size > 0;
}

export function refundPassiveNode(nodeId: number) {
  if (!state) return false;
  if (PASSIVE_NODES[nodeId]?.type === 'mastery') return refundMasteryNode(nodeId);
  const refund = passiveRefundNodes(nodeId);
  if (!refund.size) return false;
  treeDraft().allocatedNodes = treeDraft().allocatedNodes.filter(id => !refund.has(Number(id)));
  for (const id of refund) delete treeDraft().allocatedMasteries?.[id];
  treeDraft().unspentPts += refund.size;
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
  treeCanvas.width = Math.max(300, r.width); treeCanvas.height = Math.max(240, r.height);
  if (!treeView.inited) setTreeViewCentered();
  const titleEl = document.getElementById('treeModalTitle');
  if (titleEl) {
    const keyCnt = PASSIVE_NODES.filter(n => n.type === 'keystone').length;
    const mastCnt = PASSIVE_NODES.filter(n => n.type === 'mastery').length;
    titleEl.textContent = `PASSIVE SKILL TREE (${PASSIVE_NODES.length} NODES • ${keyCnt} KEYSTONES • ${mastCnt} MASTERIES)`;
  }

  drawStarfield(tCtx);
  tCtx.save(); tCtx.translate(treeView.x, treeView.y); tCtx.scale(treeView.zoom, treeView.zoom);

  const allocSet = new Set<number>((treeDraft().allocatedNodes || []).map(Number));
  const hoverNode = treeView.hoverNode && !('ascendancyId' in treeView.hoverNode) ? treeView.hoverNode : null;
  const hoverPath = (hoverNode && hoverNode.type !== 'mastery' && !allocSet.has(hoverNode.id) && !isOtherClassStartNode(hoverNode))
    ? findShortestPassivePath(hoverNode.id, allocSet)
    : null;
  const refund = hoverNode && allocSet.has(hoverNode.id) ? passiveRefundNodes(hoverNode.id, allocSet) : new Set<number>();
  const hoverPathCost = hoverPath ? hoverPath.length - 1 : 0;
  const canAffordPath = hoverPath !== null && (treeDraft().unspentPts || 0) >= hoverPathCost;
  const pathNodeSet = new Set<number>(hoverPath ? hoverPath.slice(1) : []);
  const pad = 120 / treeView.zoom;
  const minWx = (-treeView.x) / treeView.zoom - pad;
  const maxWx = (treeCanvas.width - treeView.x) / treeView.zoom + pad;
  const minWy = (-treeView.y) / treeView.zoom - pad;
  const maxWy = (treeCanvas.height - treeView.y) / treeView.zoom + pad;

  // 1) PoEPlanner-style Circular Wheel Backdrops
  const socketed = new Set(treeDraft().inverseImages.map(image => image.wheelId));
  PASSIVE_WHEELS.forEach(w => {
    if (w.cx + w.r < minWx || w.cx - w.r > maxWx || w.cy + w.r < minWy || w.cy - w.r > maxWy) return;
    tCtx.save();
    tCtx.beginPath(); tCtx.arc(w.cx, w.cy, w.r, 0, Math.PI * 2);
    tCtx.fillStyle = socketed.has(w.id) ? 'rgba(109, 40, 217, 0.42)' : 'rgba(15, 23, 42, 0.55)';
    tCtx.fill();
    tCtx.strokeStyle = (w.color || '#64748b') + '26';
    tCtx.lineWidth = 1.5;
    tCtx.stroke();
    tCtx.restore();
  });

  // 2) Highway / Bridge / Keystone Straight Edges
  PASSIVE_NODES.forEach(n => {
    n.links.forEach(lid => {
      if (lid < n.id) return;
      if (PASSIVE_WHEEL_EDGES.has(n.id + '_' + lid)) return;
      const o = PASSIVE_NODES[lid]; if (!o) return;
      if ((n.x < minWx && o.x < minWx) || (n.x > maxWx && o.x > maxWx) || (n.y < minWy && o.y < minWy) || (n.y > maxWy && o.y > maxWy)) return;
      const both = allocSet.has(n.id) && allocSet.has(o.id);
      tCtx.strokeStyle = both ? '#ffe19c' : 'rgba(212,184,122,0.24)';
      tCtx.lineWidth = both ? 4.2 : 1.7;
      tCtx.beginPath(); tCtx.moveTo(n.x, n.y); tCtx.lineTo(o.x, o.y); tCtx.stroke();
    });
  });

  // 3) Smooth Concentric Highway Ring Arcs + Wheel Orbital Arc Edges
  PASSIVE_RINGS.forEach(rg => {
    const nA = PASSIVE_NODES[rg.a], nB = PASSIVE_NODES[rg.b];
    if (!nA || !nB) return;
    if ((nA.x < minWx && nB.x < minWx) || (nA.x > maxWx && nB.x > maxWx) || (nA.y < minWy && nB.y < minWy) || (nA.y > maxWy && nB.y > maxWy)) return;
    const angA = Math.atan2(nA.y, nA.x);
    const angB = Math.atan2(nB.y, nB.x);
    let diff = angB - angA;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const both = allocSet.has(rg.a) && allocSet.has(rg.b);
    tCtx.strokeStyle = both ? '#ffe19c' : 'rgba(212,184,122,0.26)';
    tCtx.lineWidth = both ? 4.2 : 1.8;
    tCtx.beginPath(); tCtx.arc(0, 0, rg.r, angA, angA + diff, diff < 0); tCtx.stroke();
  });

  PASSIVE_WHEELS.forEach(w => {
    if (w.cx + w.r < minWx || w.cx - w.r > maxWx || w.cy + w.r < minWy || w.cy - w.r > maxWy) return;
    w.arcs.forEach(([idA, idB]) => {
      const nA = PASSIVE_NODES[idA], nB = PASSIVE_NODES[idB];
      if (!nA || !nB) return;
      const angA = Math.atan2(nA.y - w.cy, nA.x - w.cx);
      const angB = Math.atan2(nB.y - w.cy, nB.x - w.cx);
      let diff = angB - angA;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const both = allocSet.has(idA) && allocSet.has(idB);
      tCtx.strokeStyle = both ? '#ffe19c' : 'rgba(212,184,122,0.32)';
      tCtx.lineWidth = both ? 4.2 : 1.8;
      tCtx.beginPath(); tCtx.arc(w.cx, w.cy, w.r, angA, angA + diff, diff < 0); tCtx.stroke();
    });
  });

  // 3.5) Shortest-Path Preview Edges for Hovered Unallocated Node
  if (hoverPath && hoverPath.length >= 2) {
    tCtx.save();
    tCtx.lineCap = 'round';
    tCtx.lineJoin = 'round';
    tCtx.strokeStyle = canAffordPath ? 'rgba(34, 211, 238, 0.32)' : 'rgba(244, 63, 94, 0.28)';
    tCtx.lineWidth = 9.5;
    for (let i = 0; i < hoverPath.length - 1; i++) {
      const nA = PASSIVE_NODES[hoverPath[i]];
      const nB = PASSIVE_NODES[hoverPath[i + 1]];
      if (nA && nB) strokePassiveEdge(tCtx, nA, nB);
    }
    tCtx.strokeStyle = canAffordPath ? '#22d3ee' : '#fb7185';
    tCtx.lineWidth = canAffordPath ? 4.4 : 3.6;
    if (!canAffordPath) tCtx.setLineDash([8, 6]);
    for (let i = 0; i < hoverPath.length - 1; i++) {
      const nA = PASSIVE_NODES[hoverPath[i]];
      const nB = PASSIVE_NODES[hoverPath[i + 1]];
      if (nA && nB) strokePassiveEdge(tCtx, nA, nB);
    }
    tCtx.restore();
  }

  drawRefundEdges(tCtx, refund, allocSet, PASSIVE_NODES, strokePassiveEdge);

  // 4) Nodes + Center Mastery Sockets
  const q = treeView.search;
  const showLabels = treeView.zoom >= 0.42;
  const labels = passiveLabels(tCtx,treeView.zoom);
  PASSIVE_NODES.forEach(n => {
    if (n.x < minWx || n.x > maxWx || n.y < minWy || n.y > maxWy) return;
    const alloc = allocSet.has(n.id);
    const lockedOtherStart = isOtherClassStartNode(n);
    const canAlloc = canAllocatePassiveNode(n, allocSet);
    const removing = refund.has(n.id);
    const inPath = pathNodeSet.has(n.id) || removing;
    const mPool = n.type === 'mastery' ? MASTERY_POOLS[n.masteryCat] : null;
    const match = Boolean(q && (
      n.name.toLowerCase().includes(q) ||
      n.desc.toLowerCase().includes(q) ||
      (mPool && mPool.effects.some(ef => ef.desc.toLowerCase().includes(q)))
    ));
    const rad = n.type==='keystone' ? 24 : n.type==='start' ? 20 : n.type==='mastery' ? 18 : n.type==='notable' ? 15.5 : 9.5;

    labels.node(n.x,n.y,match ? rad+9 : rad);
    if (match) {
      tCtx.beginPath(); tCtx.arc(n.x, n.y, rad+11, 0, Math.PI*2);
      tCtx.fillStyle = 'rgba(250,204,21,0.40)'; tCtx.fill();
    }
    if (n.type === 'mastery') {
      const mUnlocked = canAlloc || alloc;
      if (mUnlocked) {
        tCtx.beginPath(); tCtx.arc(n.x, n.y, rad+6, 0, Math.PI*2);
        tCtx.strokeStyle = removing ? refundColor : alloc ? 'rgba(250,204,21,0.85)' : ((mPool?.color || '#38bdf8') + 'aa');
        tCtx.lineWidth = 2.2; tCtx.stroke();
      }
      tCtx.beginPath(); tCtx.arc(n.x, n.y, rad, 0, Math.PI*2);
      tCtx.fillStyle = removing ? '#881337' : alloc ? '#422006' : mUnlocked ? '#1e293b' : '#090d16';
      tCtx.fill();
      tCtx.strokeStyle = removing ? refundColor : match ? '#fde047' : alloc ? (mPool?.color || '#facc15') : mUnlocked ? '#38bdf8' : '#334155';
      tCtx.lineWidth = (treeView.hoverNode===n || match || mUnlocked) ? 3.0 : 1.6;
      tCtx.stroke();
      drawMastery(tCtx,n.x,n.y,mPool?.icon || '✦',removing ? '#ffe4e6' : alloc ? '#fff1aa' : mPool?.color || '#bae6fd');
      if (socketed.has(n.wheelId)) {
        tCtx.save();
        tCtx.translate(n.x, n.y);
        tCtx.rotate(Math.PI / 4);
        tCtx.strokeStyle = '#e9baff';
        tCtx.lineWidth = 3;
        tCtx.strokeRect(-rad, -rad, rad * 2, rad * 2);
        tCtx.restore();
      }
      if (showLabels || match || hoverNode===n) {
        labels.name(n,match ? rad+9 : rad,match ? '#fde047' : alloc ? '#fde68a' : mUnlocked ? '#bae6fd' : '#9daec6',match,hoverNode===n);
      }
      return;
    }

    if (n.type === 'keystone') {
      tCtx.beginPath(); tCtx.arc(n.x, n.y, rad+6, 0, Math.PI*2);
      tCtx.strokeStyle = alloc ? 'rgba(192,132,252,0.85)' : (n.color ? n.color + '55' : 'rgba(168,85,247,0.35)');
      tCtx.lineWidth = 2; tCtx.stroke();
    }
    if (inPath) {
      tCtx.beginPath(); tCtx.arc(n.x, n.y, rad + (hoverNode === n ? 8 : 6), 0, Math.PI * 2);
      tCtx.fillStyle = canAffordPath ? 'rgba(34, 211, 238, 0.28)' : 'rgba(244, 63, 94, 0.24)';
      tCtx.fill();
    }
    tCtx.beginPath(); tCtx.arc(n.x, n.y, rad, 0, Math.PI*2);
    tCtx.fillStyle = removing ? '#be123c' : alloc ? (n.type==='keystone'?'#a855f7':'#f59e0b') : lockedOtherStart ? '#090c14' : canAlloc ? '#1e293b' : '#0f172a';
    tCtx.fill();
    tCtx.strokeStyle = removing ? refundColor : match ? '#fde047' : alloc ? '#fef08a' : lockedOtherStart ? '#334155' : inPath ? (canAffordPath ? '#22d3ee' : '#fb7185') : canAlloc ? '#38bdf8' : (n.type!=='minor' && n.color ? n.color+'aa' : '#475569');
    tCtx.lineWidth = inPath ? (hoverNode === n ? 3.8 : 3.2) : (treeView.hoverNode===n || match || canAlloc) ? 3.5 : (n.type==='minor' ? 1.5 : 2.3);
    tCtx.stroke();

    if (!lockedOtherStart) drawNodeStar(tCtx, n.x, n.y, rad, alloc, canAlloc);
    if (lockedOtherStart) {
      tCtx.font = 'bold 12px AtlasSigils, sans-serif';
      tCtx.textAlign = 'center';
      tCtx.fillStyle = '#94a3b8';
      tCtx.fillText('\uE103', n.x, n.y + 4);
    }

    if ((showLabels || match || hoverNode===n) && n.type !== 'minor') {
      labels.name(n,match ? rad+9 : rad,match ? '#fde047' : alloc ? '#fef3c7' : lockedOtherStart ? '#8192af' : '#cbd5e1',match,hoverNode===n);
    }
  });
  labels.draw();
  drawAnnex(tCtx, treeView.hoverNode, treeView.search, treeDraft());
  if (hoverNode && (hoverPath || refund.size)) {
    const radius = hoverNode.type === 'keystone' ? 24 : hoverNode.type === 'mastery' ? 18 : hoverNode.type === 'notable' ? 15.5 : 9.5;
    drawPointBadge(tCtx, hoverNode, radius, refund.size || hoverPathCost, treeDraft().unspentPts, refund.size > 0);
  }
  tCtx.restore();
}

export function getPassiveNodeHitRadius(n, zoom = (treeView.zoom || 1)) {
  const z = Math.max(0.2, zoom || 1);
  const isKey = n.type === 'keystone';
  const isNotable = n.type === 'notable' || n.type === 'start' || n.type === 'mastery';
  const baseR = isKey ? 34 : isNotable ? 28 : 24;
  const minScreenR = isKey ? 18 : isNotable ? 16 : 14;
  const maxR = isKey ? 44 : isNotable ? 38 : 34;
  return Math.min(maxR, Math.max(baseR, minScreenR / z));
}

export function findPassiveNodeAt(wx, wy, zoom = (treeView.zoom || 1)) {
  let best = null, bestDist = Infinity;
  for (let i = 0; i < PASSIVE_NODES.length; i++) {
    const n = PASSIVE_NODES[i];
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
  closeMasteryPicker();
  updateTreeHoverBox(treeView.hoverNode); renderTreeCanvas();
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
    if (found.type === 'action') { box.classList.add('hidden'); return; }
    const owned = treeDraft().allocatedAscendancyNodes.includes(found.id);
    const tier = found.type === 'origin' ? 'Free Origin' : found.type === 'major' ? 'Major Notable' : 'Small Ascendancy';
    const cost = ascendancyPath(found.id, owned, treeDraft()).length;
    const amount = `${cost} Ascendancy Point${cost === 1 ? '' : 's'}`;
    const hint = !cost ? '' : owned ? refundHint(cost) : cost <= availablePoints(treeDraft())
      ? `Left-click to allocate ${cost === 1 ? 'this node' : 'the path'} (${amount})`
      : `Requires ${amount}. You have ${availablePoints(treeDraft())}.`;
    box.innerHTML = `<b class="text-amber-200">${found.name}</b> · ${tier}<p class="my-1">${found.description}</p><span class="text-amber-300">${hint}</span>`;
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
  box.innerHTML = `<div class="font-arpg font-bold text-sm ${found.type==='keystone'?'text-purple-300':'text-amber-300'}">${found.name}</div>
    <div class="text-[10px] uppercase text-slate-400 mb-0.5">${found.type}</div>
    <div class="text-slate-200">${found.desc}</div>
    ${imageHint(found, isAlloc)}
    ${statusNote}`;
}

export function initTreeInput() {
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
    e.preventDefault(); zoomTree(e.deltaY < 0 ? 1.12 : 0.89);
  }, { passive: false });
}
