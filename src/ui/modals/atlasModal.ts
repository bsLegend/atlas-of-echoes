import { drawLeagueBadge, leagueBadgeHtml, leagueImage, leagueSizes, type LeagueArt } from '../../render/leagueArt';
import { drawNodeStar, drawStarfield } from './constellation';
import type { AtlasLoadout } from '../../types';

import { ATLAS_BASE_SPAWN_CHANCE, ATLAS_CLUSTERS, ATLAS_LEAGUE_META, ATLAS_MAX_POINTS, ATLAS_NODES, ATLAS_NODE_MAP, ATLAS_QUESTS, ATLAS_QUEST_PASSIVE_POINTS, ATLAS_WHEELS, ATLAS_WHEEL_EDGES } from '../../data/atlasTree';

import { atlasRefund } from '../../engine/treeRefund';
import { drawPointBadge, drawRefundEdges, refundColor, refundHint } from '../treePreview';
import { getLeagueBonuses } from '../../engine/leagues/shared';

import { audio } from '../../render/audio';

import { activateLoadout, ATLAS_LOADOUT_COUNT, cleanLoadoutName, createDefaultAtlasLoadouts, getExpectedAtlasPoints, reconcileAtlasPoints, saveGame } from '../../state/save';

import { runtime, state } from '../../state/store';

import { showLootBanner, updateHUD } from '../hud';



export const atlasCanvas = document.getElementById('atlasCanvas') as HTMLCanvasElement;

export const aCtx = atlasCanvas ? atlasCanvas.getContext('2d') : null;

export const atlasView: Record<string, any> = {
  x:0, y:0, zoom:0.46,
  dragging:false, dragMoved:false, dragStartX:0, dragStartY:0, downNode:null,
  lx:0, ly:0, hoverNode:null, search:'', leagueFilter:null, inited:false, showQuests:false
};

function atlasEdgeKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

const ATLAS_ARC_MAP = new Map<string, { cx: number; cy: number; r: number }>();
ATLAS_WHEELS.forEach(w => {
  w.arcs.forEach(([idA, idB]) => {
    ATLAS_ARC_MAP.set(atlasEdgeKey(idA, idB), { cx: w.cx, cy: w.cy, r: w.r });
  });
});

// Use the same circular paths for travel, allocation previews and refunds.
ATLAS_NODES.forEach(node => {
  if (node.type !== 'travel') return;
  const r = Math.hypot(node.x, node.y);
  for (const id of node.links) {
    const other = ATLAS_NODE_MAP[id];
    if (other.type === 'travel' && Math.abs(Math.hypot(other.x, other.y) - r) < 0.01) {
      ATLAS_ARC_MAP.set(atlasEdgeKey(node.id, id), { cx: 0, cy: 0, r });
    }
  }
});

function strokeAtlasEdge(ctx: CanvasRenderingContext2D, nA: any, nB: any): void {
  const arc = ATLAS_ARC_MAP.get(atlasEdgeKey(nA.id, nB.id));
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

export function setLeagueTab(lk) { runtime.activeLeagueTab = lk; renderAtlasQuestsDrawer(); }

export function setAtlasQuestFilter(f) { runtime.atlasQuestFilter = f; renderAtlasQuestsDrawer(); }

export function setAtlasFilter(lk) {
  atlasView.leagueFilter = (atlasView.leagueFilter === lk) ? null : lk;
  renderAtlasModal();
}

export function toggleAtlasQuests(force = null) {
  atlasView.showQuests = (typeof force === 'boolean') ? force : !atlasView.showQuests;
  const drawer = document.getElementById('atlasQuestsDrawer');
  if (drawer) drawer.classList.toggle('hidden', !atlasView.showQuests);
  if (atlasView.showQuests) renderAtlasQuestsDrawer();
}

const atlasDiameter = 2 * Math.max(...ATLAS_NODES.map(n => Math.hypot(n.x, n.y) + 32));

function fitAtlasZoom() {
  return Math.min(0.68, (Math.min(atlasCanvas.width, atlasCanvas.height) - 24) / atlasDiameter);
}

export function zoomAtlasTree(f) {
  if (!atlasCanvas) return;
  const w = atlasCanvas.width || 900, h = atlasCanvas.height || 520;
  const nz = Math.max(Math.min(0.2, fitAtlasZoom()), Math.min(1.85, atlasView.zoom * f));
  const sc = nz / atlasView.zoom;
  atlasView.x = (w / 2) - ((w / 2) - atlasView.x) * sc;
  atlasView.y = (h / 2) - ((h / 2) - atlasView.y) * sc;
  atlasView.zoom = nz;
  renderAtlasCanvas();
}

export function centerAtlasTree() {
  if (!atlasCanvas) return;
  const w = Math.max(300, atlasCanvas.width || 900);
  const h = Math.max(240, atlasCanvas.height || 520);
  atlasView.zoom = fitAtlasZoom();
  atlasView.x = w / 2;
  atlasView.y = h / 2;
  atlasView.inited = true;
  renderAtlasCanvas();
}

const ATLAS_RESPEC_GOLD_COST = 150;

const atlasDraft: {
  initialized: boolean;
  draftActiveLoadout: number;
  draftLoadouts: AtlasLoadout[];
  respecedLoadouts: Set<number>;
} = {
  initialized: false,
  draftActiveLoadout: 0,
  draftLoadouts: [],
  respecedLoadouts: new Set()
};

function cloneLoadouts(list: AtlasLoadout[]): AtlasLoadout[] {
  return list.map((lo, idx) => ({
    name: (lo && typeof lo.name === 'string' && lo.name.trim()) ? lo.name.trim() : `Loadout ${idx + 1}`,
    nodes: Array.isArray(lo?.nodes) && lo.nodes.length ? [...lo.nodes] : ['atlas_origin']
  }));
}

function getCommittedLoadouts(): AtlasLoadout[] {
  if (Array.isArray(state?.atlasLoadouts) && state.atlasLoadouts.length === ATLAS_LOADOUT_COUNT) {
    return state.atlasLoadouts;
  }
  const defaults = createDefaultAtlasLoadouts();
  if (Array.isArray(state?.atlasNodes) && state.atlasNodes.length) {
    defaults[0].nodes = [...state.atlasNodes];
  }
  return defaults;
}

export function isAtlasLocked(): boolean {
  return runtime.mode !== 'hideout';
}

export function initAtlasDraft(): void {
  if (!state) return;
  const beforePassivePts = state.unspentPts || 0;
  if (reconcileAtlasPoints(state) > 0) {
    saveGame();
    if ((state.unspentPts || 0) !== beforePassivePts) updateHUD();
  }
  atlasDraft.draftLoadouts = cloneLoadouts(getCommittedLoadouts());
  atlasDraft.draftActiveLoadout = Math.max(0, Math.min(ATLAS_LOADOUT_COUNT - 1, Math.floor(Number(state.activeAtlasLoadout) || 0)));
  atlasDraft.respecedLoadouts.clear();
  atlasDraft.initialized = true;
}

function ensureAtlasDraftInitialized(): void {
  if (!atlasDraft.initialized || atlasDraft.draftLoadouts.length !== ATLAS_LOADOUT_COUNT) {
    initAtlasDraft();
  }
}

export function getDraftActiveNodes(): string[] {
  ensureAtlasDraftInitialized();
  return atlasDraft.draftLoadouts[atlasDraft.draftActiveLoadout]?.nodes || ['atlas_origin'];
}

export function getDraftUnspentPoints(): number {
  if (!state) return 0;
  const maxEarned = getExpectedAtlasPoints(state);
  const spent = Math.max(0, getDraftActiveNodes().length - 1);
  return Math.max(0, maxEarned - spent);
}

function setsEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const s = new Set(a);
  return b.every(id => s.has(id));
}

export function hasUnsavedAtlasChanges(): boolean {
  if (!state || !atlasDraft.initialized) return false;
  const committedActive = Math.max(0, Math.min(ATLAS_LOADOUT_COUNT - 1, Math.floor(Number(state.activeAtlasLoadout) || 0)));
  if (atlasDraft.draftActiveLoadout !== committedActive) return true;
  const committed = getCommittedLoadouts();
  for (let i = 0; i < ATLAS_LOADOUT_COUNT; i++) {
    if (atlasDraft.draftLoadouts[i].name !== committed[i].name) return true;
    if (!setsEqual(atlasDraft.draftLoadouts[i]?.nodes || ['atlas_origin'], committed[i]?.nodes || ['atlas_origin'])) {
      return true;
    }
  }
  return false;
}

export function getPendingRespecGoldCost(extraIdx: number | null = null): number {
  if (!state || !atlasDraft.initialized) return 0;
  const committed = getCommittedLoadouts();
  let count = 0;
  for (let i = 0; i < ATLAS_LOADOUT_COUNT; i++) {
    const wasRespeced = atlasDraft.respecedLoadouts.has(i) || extraIdx === i;
    if (!wasRespeced) continue;
    const committedNodes = committed[i]?.nodes || ['atlas_origin'];
    const draftNodes = atlasDraft.draftLoadouts[i]?.nodes || ['atlas_origin'];
    const changed = extraIdx === i ? true : !setsEqual(draftNodes, committedNodes);
    if (committedNodes.length > 1 && changed) count++;
  }
  return count * ATLAS_RESPEC_GOLD_COST;
}

function updateAtlasHoverBox(found: any): void {
  const box = document.getElementById('atlasNodeHover');
  if (!box) return;
  if (!found) {
    box.classList.add('hidden');
    return;
  }
  box.classList.remove('hidden');
  const draftNodes = getDraftActiveNodes();
  const alloc = draftNodes.includes(found.id);
  const locked = isAtlasLocked();
  const meta = found.league ? ATLAS_LEAGUE_META[found.league] : null;
  const catLbl = meta ? `${leagueBadgeHtml(meta.id, meta.icon)} ${meta.name} ${found.isSpawn ? 'Spawn Cluster' : 'Specialization'} (${found.type})` : found.type;
  const lockedNote = locked ? '<div class="text-amber-300 mt-1">\uE103 Locked while inside a map</div>' : '';
  const refundCount = !locked && alloc ? atlasRefund(new Set(draftNodes), found.id).size : 0;
  const depNote = refundCount ? `<div class="text-rose-300 font-semibold mt-1">${refundHint(refundCount)}</div>` : '';
  let pathNote = '';
  if (!alloc) {
    const path = findShortestAtlasPath(found.id, new Set<string>(draftNodes));
    if (path) {
      const cost = path.length - 1;
      const avail = getDraftUnspentPoints();
      if (locked) {
        pathNote = `<div class="text-slate-400 mt-1">Shortest path: ${cost} pt${cost > 1 ? 's' : ''}</div>`;
      } else if (avail >= cost) {
        pathNote = `<div class="text-cyan-300 font-semibold mt-1">✓ Click to allocate ${cost > 1 ? `path (${cost} pts)` : '(1 pt)'}</div>`;
      } else {
        pathNote = `<div class="text-rose-400 font-semibold mt-1">✗ Requires ${cost} pt${cost > 1 ? 's' : ''} (Have ${avail})</div>`;
      }
    }
  }
  box.innerHTML = `<div class="font-arpg font-bold text-sm" style="color:${found.color || '#fde047'}">${found.name}</div>
    <div class="text-[10px] uppercase text-slate-400 mb-0.5">${catLbl} • ${alloc ? 'Allocated' : 'Unallocated'}</div>
    <div class="text-slate-200">${found.desc}</div>
    ${lockedNote}${depNote}${pathNote}`;
}

export function openAtlasModal(): void {
  initAtlasDraft();
  atlasView.hoverNode = null;
  updateAtlasHoverBox(null);
  renderAtlasModal();
}

export function renameAtlasLoadout(value: string) {
  if (isAtlasLocked()) return;
  ensureAtlasDraftInitialized();
  const idx = atlasDraft.draftActiveLoadout;
  atlasDraft.draftLoadouts[idx].name = cleanLoadoutName(value, idx);
  renderAtlasModal();
}

export function selectAtlasLoadout(idx: number): boolean {
  if (isAtlasLocked()) {
    showLootBanner('\uE103 Atlas Tree is locked while inside a map. Return to Hideout to switch or edit loadouts.', 'text-amber-300');
    return false;
  }
  if (!Number.isInteger(idx) || idx < 0 || idx >= ATLAS_LOADOUT_COUNT) return false;
  ensureAtlasDraftInitialized();
  atlasDraft.draftActiveLoadout = idx;
  renderAtlasModal();
  updateAtlasHoverBox(atlasView.hoverNode);
  return true;
}

export function canAllocateAtlasNode(n, allocSet = null) {
  if (!n || !state || isAtlasLocked()) return false;
  const set = allocSet || new Set(getDraftActiveNodes());
  if (set.has(n.id) || getDraftUnspentPoints() <= 0) return false;
  return Array.isArray(n.links) && n.links.some(lid => set.has(lid));
}

export function allocateAtlasNode(nid) {
  if (isAtlasLocked()) return false;
  const n = ATLAS_NODE_MAP[nid];
  if (!canAllocateAtlasNode(n)) return false;
  ensureAtlasDraftInitialized();
  const cur = atlasDraft.draftLoadouts[atlasDraft.draftActiveLoadout];
  if (!cur) return false;
  cur.nodes.push(nid);
  audio?.playTreeNode?.(n.type === 'notable' ? 4 : 2);
  renderAtlasModal();
  updateAtlasHoverBox(atlasView.hoverNode);
  return true;
}

/** Multi-source BFS finding shortest path from allocated draft nodes to targetId in the Atlas Tree. */
export function findShortestAtlasPath(targetId: string, allocSet: Set<string> | null = null): string[] | null {
  if (!state || !targetId || !ATLAS_NODE_MAP[targetId]) return null;
  const draftNodes = allocSet ? [...allocSet] : getDraftActiveNodes();
  const set = allocSet || new Set<string>(draftNodes);
  if (set.has(targetId)) return null;

  const parent = new Map<string, string | null>();
  const queue: string[] = [];
  for (const id of draftNodes) {
    if (!ATLAS_NODE_MAP[id] || parent.has(id)) continue;
    parent.set(id, null);
    queue.push(id);
  }

  let head = 0;
  let found = false;
  while (head < queue.length && !found) {
    const cur = queue[head++];
    const curNode = ATLAS_NODE_MAP[cur];
    if (!curNode || !Array.isArray(curNode.links)) continue;
    for (const lid of curNode.links) {
      if (parent.has(lid) || !ATLAS_NODE_MAP[lid]) continue;
      parent.set(lid, cur);
      if (lid === targetId) {
        found = true;
        break;
      }
      queue.push(lid);
    }
  }
  if (!found) return null;

  const path: string[] = [];
  let cur: string | null = targetId;
  while (cur !== null) {
    path.push(cur);
    cur = parent.get(cur) ?? null;
  }
  path.reverse();
  return path.length >= 2 ? path : null;
}

/** Allocates every node along the shortest path to targetId in the active draft loadout if enough Atlas points are available. */
export function allocateAtlasPath(targetId: string): boolean {
  if (!state) return false;
  if (isAtlasLocked()) {
    showLootBanner('\uE103 Atlas Tree is locked while inside a map. Return to Hideout to edit.', 'text-amber-300');
    return false;
  }
  ensureAtlasDraftInitialized();
  const cur = atlasDraft.draftLoadouts[atlasDraft.draftActiveLoadout];
  if (!cur || !ATLAS_NODE_MAP[targetId]) return false;
  const allocSet = new Set<string>(cur.nodes);
  if (allocSet.has(targetId)) return false;

  const path = findShortestAtlasPath(targetId, allocSet);
  if (!path || path.length < 2) return false;
  const nodesToAllocate = path.slice(1);
  const cost = nodesToAllocate.length;
  const avail = getDraftUnspentPoints();
  if (avail < cost) {
    showLootBanner(`Need ${cost} Atlas Point${cost > 1 ? 's' : ''} to allocate path (Have ${avail})!`, 'text-rose-300');
    return false;
  }

  let hasNotable = false;
  for (const id of nodesToAllocate) {
    if (!allocSet.has(id)) {
      cur.nodes.push(id);
      allocSet.add(id);
      if (ATLAS_NODE_MAP[id]?.type === 'notable') hasNotable = true;
    }
  }
  audio?.playTreeNode?.(hasNotable ? 4 : 2);
  renderAtlasModal();
  updateAtlasHoverBox(atlasView.hoverNode);
  return true;
}

function atlasRefundNodes(nid: string) {
  if (!state || isAtlasLocked()) return new Set<string>();
  return atlasRefund(new Set(getDraftActiveNodes()), nid);
}

export function canRefundAtlasNode(nid: string) {
  return atlasRefundNodes(nid).size > 0;
}

export function refundAtlasNode(nid: string) {
  const refund = atlasRefundNodes(nid);
  if (!refund.size) return false;
  const cur = atlasDraft.draftLoadouts[atlasDraft.draftActiveLoadout];
  cur.nodes = cur.nodes.filter(id => !refund.has(id));
  audio?.playTreeNode?.(1);
  renderAtlasModal();
  updateAtlasHoverBox(atlasView.hoverNode);
  return true;
}

export function respecAtlasTree() {
  if (!state || isAtlasLocked()) return false;
  ensureAtlasDraftInitialized();
  const idx = atlasDraft.draftActiveLoadout;
  const cur = atlasDraft.draftLoadouts[idx];
  if (!cur || cur.nodes.length <= 1) return false;
  const committed = getCommittedLoadouts();
  const committedHasAlloc = (committed[idx]?.nodes?.length || 1) > 1;
  const prospectiveCost = getPendingRespecGoldCost(committedHasAlloc ? idx : null);
  if ((state.currencies?.gold || 0) < prospectiveCost) {
    showLootBanner(`Need ${prospectiveCost}g to respec!`, 'text-rose-300');
    return false;
  }
  if (committedHasAlloc) atlasDraft.respecedLoadouts.add(idx);
  cur.nodes = ['atlas_origin'];
  renderAtlasModal();
  updateAtlasHoverBox(atlasView.hoverNode);
  return true;
}

export function saveAtlasChanges(): boolean {
  if (!state || isAtlasLocked() || !hasUnsavedAtlasChanges()) return false;
  const goldCost = getPendingRespecGoldCost();
  if ((state.currencies?.gold || 0) < goldCost) {
    showLootBanner(`Need ${goldCost}g to save Atlas respec!`, 'text-rose-300');
    return false;
  }
  if (goldCost > 0) state.currencies.gold -= goldCost;
  state.atlasLoadouts = cloneLoadouts(atlasDraft.draftLoadouts);
  activateLoadout(state, 'atlas', atlasDraft.draftActiveLoadout);
  atlasDraft.respecedLoadouts.clear();
  saveGame();
  updateHUD();
  renderAtlasModal();
  updateAtlasHoverBox(atlasView.hoverNode);
  showLootBanner(`✓ Saved Atlas Tree (Active: ${state.atlasLoadouts[state.activeAtlasLoadout].name.replaceAll('&', '&amp;').replaceAll('<', '&lt;')})`, 'text-emerald-300');
  return true;
}

export function discardAtlasChanges(silent = false): void {
  const hadChanges = hasUnsavedAtlasChanges();
  initAtlasDraft();
  if (runtime.modalOpen === 'atlas') {
    renderAtlasModal();
    updateAtlasHoverBox(atlasView.hoverNode);
  }
  if (!silent && hadChanges) {
    showLootBanner('\uE11A Discarded unsaved Atlas Tree changes.', 'text-slate-300');
  }
}

export function renderAtlasQuestsDrawer() {
  const beforePassivePts = state.unspentPts || 0;
  if (reconcileAtlasPoints(state) > 0) {
    saveGame();
    if ((state.unspentPts || 0) !== beforePassivePts) updateHUD();
  }
  const filter = runtime.atlasQuestFilter || 'all';
  ['all', 'tiers', 'clears', 'endgame'].forEach(f => {
    const fb = document.getElementById('aqFilter-' + f);
    if (fb) fb.classList.toggle('border-amber-300', f === filter);
  });

  const doneSet = new Set(state.completedAtlasQuests || []);
  const progObj = state.atlasQuestProgress || {};
  let doneCount = 0;
  let earnedPts = 0;
  let earnedPassivePts = 0;
  const sectionPts: Record<string, number> = { tiers: 0, clears: 0, endgame: 0 };
  ATLAS_QUESTS.forEach(q => {
    const pts = q.pts || 1;
    if (sectionPts[q.section] !== undefined) sectionPts[q.section] += pts;
    if (doneSet.has(q.id)) {
      doneCount++;
      earnedPts += pts;
      earnedPassivePts += (q.passivePts || 0);
    }
  });

  const filterLabels: Record<string, string> = {
    all: `All (${ATLAS_QUESTS.length})`,
    tiers: `Tiers (${sectionPts.tiers})`,
    clears: `Map Clears (${sectionPts.clears})`,
    endgame: `Endgame (${sectionPts.endgame})`
  };
  Object.entries(filterLabels).forEach(([f, label]) => {
    const fb = document.getElementById('aqFilter-' + f);
    if (fb) fb.textContent = label;
  });

  const tierEl = document.getElementById('atlasQuestTierInfo');
  if (tierEl) tierEl.textContent = `Maps Cleared: ${state.atlasMapsCompleted || 0} • Atlas: ${earnedPts}/${ATLAS_MAX_POINTS} • Passive: ${earnedPassivePts}/${ATLAS_QUEST_PASSIVE_POINTS}`;

  const clrEl = document.getElementById('leagueClearVal');
  if (clrEl) clrEl.textContent = String(state.atlasMapsCompleted || 0);

  const qListEl = document.getElementById('atlasQuestList');
  const qSumEl = document.getElementById('atlasQuestSummary');
  if (!qListEl) return;
  const shown = ATLAS_QUESTS.filter(q => filter === 'all' || q.section === filter);
  qListEl.innerHTML = shown.map(q => {
    const done = doneSet.has(q.id);
    const rawCur = q.kind === 'total_maps'
      ? (state.atlasMapsCompleted || 0)
      : Math.floor(Number(progObj[q.id] || 0));
    const curDisp = done ? q.target : Math.min(q.target, rawCur);
    const pct = Math.min(100, Math.round((curDisp / Math.max(1, q.target)) * 100));
    const qPts = q.pts || 1;
    const pPts = q.passivePts || 0;
    const passiveBadge = pPts > 0
      ? `<span class="px-1 py-0.5 rounded border text-[9px] font-mono font-bold ${done ? 'bg-emerald-950/70 border-emerald-400/50 text-emerald-200' : 'bg-sky-950/80 border-sky-400/60 text-sky-200'}">+${pPts} Passive</span>`
      : '';
    return `<div class="rounded-lg p-2 border ${done ? 'bg-emerald-950/35 border-emerald-500/45' : 'bg-black/45 border-slate-700/80'}">
      <div class="flex items-center justify-between gap-2 text-[11px]">
        <span class="font-bold ${done ? 'text-emerald-300' : 'text-amber-200'}">${done ? '✓ ' : '\uE11B '}${q.title}</span>
        <div class="flex items-center gap-1 shrink-0">
          ${passiveBadge}
          <span class="font-mono text-[10px] ${done ? 'text-emerald-300 font-bold' : 'text-amber-300'}">${done ? `Claimed (+${qPts} Atlas)` : `${curDisp}/${q.target} (+${qPts} Atlas)`}</span>
        </div>
      </div>
      <div class="text-[10px] text-slate-400 mb-1">${q.desc}</div>
      <div class="w-full h-1.5 rounded-full bg-slate-900 overflow-hidden">
        <div class="h-full ${done ? 'bg-emerald-400' : 'bg-amber-400'} transition-all" style="width:${pct}%"></div>
      </div>
    </div>`;
  }).join('');
  if (qSumEl) qSumEl.textContent = `${earnedPts}/${ATLAS_MAX_POINTS} Atlas • ${earnedPassivePts}/${ATLAS_QUEST_PASSIVE_POINTS} Passive • ${doneCount}/${ATLAS_QUESTS.length}`;
}

export function renderAtlasModal() {
  if (!state) return;
  ensureAtlasDraftInitialized();
  const locked = isAtlasLocked();
  const draftNodes = getDraftActiveNodes();
  const draftUnspent = getDraftUnspentPoints();
  const allocCount = Math.max(0, draftNodes.length - 1);
  const unsaved = !locked && hasUnsavedAtlasChanges();
  const respecCost = getPendingRespecGoldCost();

  const ptsEl = document.getElementById('atlasPtsVal');
  if (ptsEl) ptsEl.textContent = String(draftUnspent);
  const sumEl = document.getElementById('atlasAllocSummary');
  if (sumEl) sumEl.textContent = `(${allocCount}/${ATLAS_MAX_POINTS} Allocated • Base ${ATLAS_BASE_SPAWN_CHANCE}% Spawn)`;
  const titleEl = document.getElementById('atlasModalTitle');
  if (titleEl) titleEl.textContent = `ATLAS PASSIVE TREE (${ATLAS_NODES.length} NODES • ${ATLAS_CLUSTERS.length} CLUSTERS)`;

  const name = document.getElementById('atlasLoadoutName') as HTMLInputElement;
  name.disabled = locked;
  if (document.activeElement !== name) name.value = atlasDraft.draftLoadouts[atlasDraft.draftActiveLoadout].name;
  const lockedBanner = document.getElementById('atlasLockedBanner');
  if (lockedBanner) lockedBanner.classList.toggle('hidden', !locked);

  const committedActive = Math.max(0, Math.min(ATLAS_LOADOUT_COUNT - 1, Math.floor(Number(state.activeAtlasLoadout) || 0)));
  for (let i = 0; i < ATLAS_LOADOUT_COUNT; i++) {
    const btn = document.getElementById(`atlasLoadoutBtn-${i}`) as HTMLButtonElement | null;
    if (!btn) continue;
    const lo = atlasDraft.draftLoadouts[i];
    const spent = Math.max(0, (lo?.nodes?.length || 1) - 1);
    const selected = atlasDraft.draftActiveLoadout === i;
    const isCommitted = committedActive === i;
    const baseName = lo?.name || `Loadout ${i + 1}`;
    btn.textContent = `${baseName} (${spent}/${ATLAS_MAX_POINTS})${isCommitted && !selected ? ' ★' : ''}`;
    btn.title = baseName;
    btn.disabled = locked;
    btn.className = `arpg-btn rounded px-2.5 py-1 text-xs font-semibold transition ${
      selected
        ? 'border-amber-300 bg-amber-950/60 text-amber-200 ring-1 ring-amber-300'
        : 'text-slate-300 border-slate-700/80'
    }${locked ? ' opacity-50 cursor-not-allowed' : ''}`;
  }

  const unsavedBadge = document.getElementById('atlasUnsavedBadge');
  if (unsavedBadge) {
    unsavedBadge.classList.toggle('hidden', !unsaved);
    unsavedBadge.textContent = respecCost > 0 ? `● Unsaved Changes (${respecCost}g respec)` : '● Unsaved Changes';
  }
  const btnSave = document.getElementById('btnSaveAtlas') as HTMLButtonElement | null;
  if (btnSave) {
    btnSave.disabled = locked || !unsaved;
    btnSave.classList.toggle('opacity-45', locked || !unsaved);
    btnSave.classList.toggle('cursor-not-allowed', locked || !unsaved);
  }
  const btnDiscard = document.getElementById('btnDiscardAtlas') as HTMLButtonElement | null;
  if (btnDiscard) {
    btnDiscard.disabled = locked || !unsaved;
    btnDiscard.classList.toggle('opacity-45', locked || !unsaved);
    btnDiscard.classList.toggle('cursor-not-allowed', locked || !unsaved);
  }
  const btnRespec = document.getElementById('btnRespecAtlas') as HTMLButtonElement | null;
  if (btnRespec) {
    btnRespec.disabled = locked || allocCount === 0;
    btnRespec.classList.toggle('opacity-45', locked || allocCount === 0);
    btnRespec.classList.toggle('cursor-not-allowed', locked || allocCount === 0);
  }

  const lb = getLeagueBonuses(null, draftNodes);
  const barEl = document.getElementById('atlasFilterBar');
  if (barEl) {
    const chips = Object.values(ATLAS_LEAGUE_META).map((m: any) => {
      const active = atlasView.leagueFilter === m.id;
      if (m.alwaysSpawn) {
        const extra = m.id === 'shrine' ? (lb.extraShrines || 0) : (lb.extraStrongboxes || 0);
        return `<button data-action="set-atlas-filter" data-arg="${m.id}" class="arpg-btn rounded px-2 py-0.5 flex items-center gap-1 transition ${active ? 'border-amber-300 bg-amber-950/50 ring-1 ring-amber-300' : ''}" style="color:${m.color}">
          <span>${leagueBadgeHtml(m.id, m.icon)} ${m.name}</span>
          <b class="text-cyan-300 font-mono">1–2${extra ? `+${extra}` : ''}</b>
        </button>`;
      }
      const pct = Math.min(m.id === 'exile' ? Infinity : 100, ATLAS_BASE_SPAWN_CHANCE + (lb[m.chanceKey] || 0));
      const is100 = pct >= 100;
      return `<button data-action="set-atlas-filter" data-arg="${m.id}" class="arpg-btn rounded px-2 py-0.5 flex items-center gap-1 transition ${active ? 'border-amber-300 bg-amber-950/50 ring-1 ring-amber-300' : ''}" style="color:${m.color}">
        <span>${leagueBadgeHtml(m.id, m.icon)} ${m.name}</span>
        <b class="${is100 ? 'text-emerald-300' : 'text-amber-200'} font-mono">${pct}%</b>
      </button>`;
    }).join('');
    barEl.innerHTML = chips + `<span class="ml-auto font-mono text-[10.5px] px-2 py-0.5 rounded bg-black/60 border border-slate-700 text-emerald-300">Travel: +${lb.atlasIiq || 0}% IIQ • +${lb.atlasIir || 0}% IIR</span>`;
  }

  if (atlasView.showQuests) renderAtlasQuestsDrawer();
  renderAtlasCanvas();
}

export function renderAtlasCanvas() {
  if (!atlasCanvas || !aCtx || !state) return;
  const r = atlasCanvas.getBoundingClientRect();
  atlasCanvas.width = Math.max(300, r.width);
  atlasCanvas.height = Math.max(240, r.height);
  if (!atlasView.inited) {
    centerAtlasTree();
    return;
  }

  drawStarfield(aCtx);
  aCtx.save();
  aCtx.translate(atlasView.x, atlasView.y);
  aCtx.scale(atlasView.zoom, atlasView.zoom);

  const allocSet = new Set<string>(getDraftActiveNodes());
  const hoverNode = atlasView.hoverNode;
  const hoverPath = (hoverNode && !allocSet.has(hoverNode.id))
    ? findShortestAtlasPath(hoverNode.id, allocSet)
    : null;
  const hoverPathCost = hoverPath ? hoverPath.length - 1 : 0;
  const locked = isAtlasLocked();
  const avail = getDraftUnspentPoints();
  const refund = !locked && hoverNode && allocSet.has(hoverNode.id) ? atlasRefund(allocSet, hoverNode.id) : new Set<string>();
  const canAffordPath = !locked && hoverPath !== null && avail >= hoverPathCost;
  const pathNodeSet = new Set<string>(hoverPath ? hoverPath.slice(1) : []);
  const pad = 120 / atlasView.zoom;
  const minWx = (-atlasView.x) / atlasView.zoom - pad;
  const maxWx = (atlasCanvas.width - atlasView.x) / atlasView.zoom + pad;
  const minWy = (-atlasView.y) / atlasView.zoom - pad;
  const maxWy = (atlasCanvas.height - atlasView.y) / atlasView.zoom + pad;
  const q = atlasView.search;
  const lf = atlasView.leagueFilter;

  // 1) Spread-Out Cluster Wheel Backdrops & Titles
  ATLAS_WHEELS.forEach(w => {
    if (w.cx + w.r + 30 < minWx || w.cx - w.r - 30 > maxWx || w.cy + w.r + 30 < minWy || w.cy - w.r - 30 > maxWy) return;
    const isFiltered = lf && w.league === lf;
    const dimmed = lf && w.league !== lf;
    aCtx.save();
    aCtx.globalAlpha = dimmed ? 0.25 : 1.0;
    aCtx.beginPath();
    aCtx.arc(w.cx, w.cy, w.r, 0, Math.PI * 2);
    aCtx.fillStyle = isFiltered ? 'rgba(30, 41, 59, 0.72)' : 'rgba(15, 23, 42, 0.52)';
    aCtx.fill();
    aCtx.strokeStyle = isFiltered ? w.color : (w.color + '44');
    aCtx.lineWidth = isFiltered ? 2.4 : 1.5;
    aCtx.stroke();
    aCtx.font = 'bold 11px AtlasSigils, sans-serif';
    aCtx.textAlign = 'center';
    aCtx.textBaseline = 'middle';
    aCtx.fillStyle = w.color;
    if (!drawLeagueBadge(aCtx, w.league, w.cx, w.cy - 10, 23)) aCtx.fillText(w.icon, w.cx, w.cy - 9);
    aCtx.font = 'bold 8.5px AtlasSigils, Inter, sans-serif';
    aCtx.fillStyle = w.isSpawn ? '#fde68a' : '#cbd5e1';
    aCtx.fillText(w.isSpawn ? 'SPAWN' : 'SPEC', w.cx, w.cy + 7);
    aCtx.restore();
  });

  // 2) Travel routes and cluster entrances
  ATLAS_NODES.forEach(n => {
    n.links.forEach(lid => {
      if (lid < n.id) return;
      if (ATLAS_WHEEL_EDGES.has(n.id + '|' + lid)) return;
      const o = ATLAS_NODE_MAP[lid];
      if (!o) return;
      if ((n.x < minWx && o.x < minWx) || (n.x > maxWx && o.x > maxWx) || (n.y < minWy && o.y < minWy) || (n.y > maxWy && o.y > maxWy)) return;
      const both = allocSet.has(n.id) && allocSet.has(o.id);
      aCtx.strokeStyle = both ? '#ffe19c' : 'rgba(212,184,122,0.24)';
      aCtx.lineWidth = both ? 4.2 : 1.8;
      strokeAtlasEdge(aCtx, n, o);
    });
  });

  // 3) Cluster Wheel Orbital Arcs
  ATLAS_WHEELS.forEach(w => {
    if (w.cx + w.r + 30 < minWx || w.cx - w.r - 30 > maxWx || w.cy + w.r + 30 < minWy || w.cy - w.r - 30 > maxWy) return;
    const dimmed = lf && w.league !== lf;
    aCtx.save();
    if (dimmed) aCtx.globalAlpha = 0.25;
    w.arcs.forEach(([idA, idB]) => {
      const nA = ATLAS_NODE_MAP[idA], nB = ATLAS_NODE_MAP[idB];
      if (!nA || !nB) return;
      const angA = Math.atan2(nA.y - w.cy, nA.x - w.cx);
      const angB = Math.atan2(nB.y - w.cy, nB.x - w.cx);
      let diff = angB - angA;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const both = allocSet.has(idA) && allocSet.has(idB);
      aCtx.strokeStyle = both ? '#ffe19c' : (w.color + '55');
      aCtx.lineWidth = both ? 4.2 : 1.8;
      aCtx.beginPath();
      aCtx.arc(w.cx, w.cy, w.r, angA, angA + diff, diff < 0);
      aCtx.stroke();
    });
    aCtx.restore();
  });

  // 3.5) Shortest-Path Preview Edges for Hovered Unallocated Node
  if (hoverPath && hoverPath.length >= 2) {
    aCtx.save();
    aCtx.globalAlpha = 1.0;
    aCtx.lineCap = 'round';
    aCtx.lineJoin = 'round';
    aCtx.strokeStyle = canAffordPath ? 'rgba(34, 211, 238, 0.32)' : 'rgba(244, 63, 94, 0.28)';
    aCtx.lineWidth = 9.5;
    for (let i = 0; i < hoverPath.length - 1; i++) {
      const nA = ATLAS_NODE_MAP[hoverPath[i]];
      const nB = ATLAS_NODE_MAP[hoverPath[i + 1]];
      if (nA && nB) strokeAtlasEdge(aCtx, nA, nB);
    }
    aCtx.strokeStyle = canAffordPath ? '#22d3ee' : '#fb7185';
    aCtx.lineWidth = canAffordPath ? 4.4 : 3.6;
    if (!canAffordPath) aCtx.setLineDash([8, 6]);
    for (let i = 0; i < hoverPath.length - 1; i++) {
      const nA = ATLAS_NODE_MAP[hoverPath[i]];
      const nB = ATLAS_NODE_MAP[hoverPath[i + 1]];
      if (nA && nB) strokeAtlasEdge(aCtx, nA, nB);
    }
    aCtx.restore();
  }

  drawRefundEdges(aCtx, refund, allocSet, ATLAS_NODE_MAP, strokeAtlasEdge);

  // 4) Nodes
  const showLabels = atlasView.zoom >= 0.48;
  ATLAS_NODES.forEach(n => {
    if (n.x + 30 < minWx || n.x - 30 > maxWx || n.y + 30 < minWy || n.y - 30 > maxWy) return;
    const alloc = allocSet.has(n.id);
    const canAlloc = canAllocateAtlasNode(n, allocSet);
    const removing = refund.has(n.id);
    const inPath = pathNodeSet.has(n.id) || removing;
    const isFilterHit = lf && n.league === lf;
    const isSearchHit = Boolean(q && (n.name.toLowerCase().includes(q) || n.desc.toLowerCase().includes(q) || (n.league && n.league.includes(q))));
    const match = isSearchHit || isFilterHit;
    const dimmed = lf && n.type !== 'origin' && n.type !== 'travel' && n.league !== lf && !alloc;
    const rad = n.type === 'origin' ? 20 : n.type === 'notable' ? 16 : n.type === 'travel' ? 9 : 11;

    aCtx.save();
    if (dimmed && !isSearchHit && !inPath) aCtx.globalAlpha = 0.28;
    if (match) {
      aCtx.beginPath();
      aCtx.arc(n.x, n.y, rad + 9, 0, Math.PI * 2);
      aCtx.fillStyle = isFilterHit && !isSearchHit ? (n.color + '44') : 'rgba(250,204,21,0.38)';
      aCtx.fill();
    }
    if (inPath) {
      aCtx.beginPath();
      aCtx.arc(n.x, n.y, rad + (hoverNode === n ? 8 : 6), 0, Math.PI * 2);
      aCtx.fillStyle = canAffordPath ? 'rgba(34, 211, 238, 0.28)' : 'rgba(244, 63, 94, 0.24)';
      aCtx.fill();
    }
    aCtx.beginPath();
    aCtx.arc(n.x, n.y, rad, 0, Math.PI * 2);
    aCtx.fillStyle = removing ? '#be123c' : alloc ? (n.type === 'origin' ? '#eab308' : n.type === 'notable' ? (n.color || '#f59e0b') : '#f59e0b') : canAlloc ? '#1e293b' : '#0f172a';
    aCtx.fill();
    aCtx.strokeStyle = removing ? refundColor : isSearchHit ? '#fde047' : alloc ? '#fef08a' : inPath ? (canAffordPath ? '#22d3ee' : '#fb7185') : canAlloc ? '#38bdf8' : (n.color ? n.color + 'aa' : '#475569');
    aCtx.lineWidth = inPath ? (hoverNode === n ? 3.8 : 3.2) : (atlasView.hoverNode === n || match || canAlloc) ? 3.2 : (n.type === 'notable' ? 2.4 : 1.5);
    aCtx.stroke();

    if (n.type !== 'origin') drawNodeStar(aCtx, n.x, n.y, rad, alloc, canAlloc);
    if (n.type === 'origin') {
      aCtx.font = 'bold 13px AtlasSigils, sans-serif';
      aCtx.textAlign = 'center';
      aCtx.textBaseline = 'middle';
      aCtx.fillStyle = '#090d16';
      aCtx.fillText('✦', n.x, n.y + 1);
      aCtx.textBaseline = 'alphabetic';
    }

    if (n.type === 'origin' || (n.type === 'notable' && (showLabels || match)) || (isSearchHit && showLabels)) {
      aCtx.font = `bold ${n.type === 'origin' ? 12 : 10}px AtlasSigils, sans-serif`;
      aCtx.textAlign = 'center';
      aCtx.fillStyle = isSearchHit ? '#fde047' : alloc ? '#fef3c7' : (n.color || '#cbd5e1');
      aCtx.fillText(n.name, n.x, n.y + rad + 13);
    }
    aCtx.restore();
  });

  if (hoverNode && (hoverPath || refund.size)) {
    const radius = hoverNode.type === 'notable' ? 16 : hoverNode.type === 'travel' ? 9 : 11;
    drawPointBadge(aCtx, hoverNode, radius, refund.size || hoverPathCost, avail, refund.size > 0, locked);
  }
  aCtx.restore();
}

export function getAtlasNodeHitRadius(n, zoom = (atlasView.zoom || 1)) {
  const z = Math.max(0.2, zoom || 1);
  const isOrigin = n.type === 'origin';
  const isNotable = n.type === 'notable' || n.type === 'capstone' || n.type === 'keystone';
  const baseR = isOrigin ? 32 : isNotable ? 28 : 24;
  const minScreenR = isOrigin ? 18 : isNotable ? 16 : 14;
  const maxR = isOrigin ? 42 : isNotable ? 38 : 34;
  return Math.min(maxR, Math.max(baseR, minScreenR / z));
}

export function findAtlasNodeAt(wx, wy, zoom = (atlasView.zoom || 1)) {
  let best = null, bestDist = Infinity;
  for (let i = 0; i < ATLAS_NODES.length; i++) {
    const n = ATLAS_NODES[i];
    const d = Math.hypot(n.x - wx, n.y - wy);
    const hitR = getAtlasNodeHitRadius(n, zoom);
    if (d <= hitR && d < bestDist) {
      best = n;
      bestDist = d;
    }
  }
  return best;
}


export function initAtlasInput() {
  // The atlas only redraws on interaction, so warm its icons before the first open.
  for (const id of Object.keys(leagueSizes) as LeagueArt[]) leagueImage(id, 'badge');
  if (atlasCanvas) {
    atlasCanvas.addEventListener('contextmenu', e => e.preventDefault());
    atlasCanvas.addEventListener('mousedown', e => {
      const r = atlasCanvas.getBoundingClientRect();
      const wx = (e.clientX - r.left - atlasView.x) / atlasView.zoom;
      const wy = (e.clientY - r.top - atlasView.y) / atlasView.zoom;
      const hit = findAtlasNodeAt(wx, wy);
      const locked = isAtlasLocked();
      if (e.button === 2 && hit && getDraftActiveNodes().includes(hit.id)) {
        if (locked) {
          showLootBanner('\uE103 Atlas Tree is locked while inside a map. Return to Hideout to edit.', 'text-amber-300');
        } else {
          refundAtlasNode(hit.id);
        }
        return;
      }
      if (e.button === 0) {
        atlasView.dragging = true;
        atlasView.dragMoved = false;
        atlasView.dragStartX = e.clientX;
        atlasView.dragStartY = e.clientY;
        atlasView.downNode = hit || null;
        atlasView.lx = e.clientX;
        atlasView.ly = e.clientY;
      }
    });
    window.addEventListener('mouseup', e => {
      const wasDragging = atlasView.dragging;
      const wasMoved = atlasView.dragMoved;
      const clickedNode = atlasView.downNode;
      atlasView.dragging = false;
      atlasView.dragMoved = false;
      atlasView.downNode = null;
      if (wasDragging) atlasCanvas.style.cursor = atlasView.hoverNode ? 'pointer' : 'grab';
      if (wasDragging && !wasMoved && e.button === 0 && clickedNode) {
        allocateAtlasPath(clickedNode.id);
      }
    });
    atlasCanvas.addEventListener('mousemove', e => {
      const r = atlasCanvas.getBoundingClientRect();
      if (atlasView.dragging) {
        if (!atlasView.dragMoved && Math.hypot(e.clientX - atlasView.dragStartX, e.clientY - atlasView.dragStartY) > 5) {
          atlasView.dragMoved = true;
          atlasCanvas.style.cursor = 'grabbing';
        }
        if (atlasView.dragMoved) {
          atlasView.x += e.clientX - atlasView.lx;
          atlasView.y += e.clientY - atlasView.ly;
          atlasView.lx = e.clientX;
          atlasView.ly = e.clientY;
          renderAtlasCanvas();
        }
        return;
      }
      const wx = (e.clientX - r.left - atlasView.x) / atlasView.zoom;
      const wy = (e.clientY - r.top - atlasView.y) / atlasView.zoom;
      const found = findAtlasNodeAt(wx, wy);
      if (found !== atlasView.hoverNode) {
        atlasView.hoverNode = found || null;
        atlasCanvas.style.cursor = found ? 'pointer' : 'grab';
        updateAtlasHoverBox(found || null);
        renderAtlasCanvas();
      }
    });
    atlasCanvas.addEventListener('mouseleave', () => {
      if (!atlasView.dragging && atlasView.hoverNode) {
        atlasView.hoverNode = null;
        atlasCanvas.style.cursor = 'grab';
        updateAtlasHoverBox(null);
        renderAtlasCanvas();
      }
    });
    atlasCanvas.addEventListener('wheel', e => {
      e.preventDefault();
      zoomAtlasTree(e.deltaY < 0 ? 1.12 : 0.89);
    }, { passive: false });
  }
  document.getElementById('atlasSearch')?.addEventListener('input', e => {
    atlasView.search = ((e.target as HTMLInputElement).value || '').trim().toLowerCase();
    renderAtlasCanvas();
  });
}
