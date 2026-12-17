import type { AtlasLoadout } from '../../types';

import { ATLAS_BASE_SPAWN_CHANCE, ATLAS_CLUSTERS, ATLAS_LEAGUE_META, ATLAS_MAX_POINTS, ATLAS_NODES, ATLAS_NODE_MAP, ATLAS_QUESTS, ATLAS_WHEELS, ATLAS_WHEEL_EDGES } from '../../data/atlasTree';

import { getLeagueBonuses } from '../../engine/leagues/shared';

import { audio } from '../../render/audio';

import { ATLAS_LOADOUT_COUNT, createDefaultAtlasLoadouts, getExpectedAtlasPoints, reconcileAtlasPoints, saveGame } from '../../state/save';

import { runtime, state } from '../../state/store';

import { showLootBanner, updateHUD } from '../hud';



export const atlasCanvas = document.getElementById('atlasCanvas') as HTMLCanvasElement;

export const aCtx = atlasCanvas ? atlasCanvas.getContext('2d') : null;

export const atlasView: Record<string, any> = { x:0, y:0, zoom:0.46, dragging:false, lx:0, ly:0, hoverNode:null, search:'', leagueFilter:null, inited:false, showQuests:false };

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

export function zoomAtlasTree(f) {
  if (!atlasCanvas) return;
  const w = atlasCanvas.width || 900, h = atlasCanvas.height || 520;
  const nz = Math.max(0.28, Math.min(1.85, atlasView.zoom * f));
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
  const fitZ = Math.min((w - 50) / 2450, (h - 40) / 1680);
  atlasView.zoom = Math.max(0.32, Math.min(0.68, fitZ));
  atlasView.x = w / 2;
  atlasView.y = h / 2 + 670 * atlasView.zoom;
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
  if (reconcileAtlasPoints(state) > 0) saveGame();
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
  const alloc = getDraftActiveNodes().includes(found.id);
  const meta = found.league ? ATLAS_LEAGUE_META[found.league] : null;
  const catLbl = meta ? `${meta.icon} ${meta.name} ${found.isSpawn ? 'Spawn Cluster' : 'Specialization'} (${found.type})` : found.type;
  const lockedNote = isAtlasLocked() ? '<div class="text-amber-300 mt-1">🔒 Locked while inside a map</div>' : '';
  const depNote = !isAtlasLocked() && alloc && found.id !== 'atlas_origin' && !canRefundAtlasNode(found.id)
    ? '<div class="text-amber-400/90 mt-1">🔒 Travel node — refund dependent nodes first</div>'
    : '';
  box.innerHTML = `<div class="font-arpg font-bold text-sm" style="color:${found.color || '#fde047'}">${found.name}</div>
    <div class="text-[10px] uppercase text-slate-400 mb-0.5">${catLbl} • ${alloc ? 'Allocated' : 'Unallocated'}</div>
    <div class="text-slate-200">${found.desc}</div>
    ${lockedNote}${depNote}`;
}

export function openAtlasModal(): void {
  initAtlasDraft();
  renderAtlasModal();
}

export function selectAtlasLoadout(idx: number): boolean {
  if (isAtlasLocked()) {
    showLootBanner('🔒 Atlas Tree is locked while inside a map. Return to Hideout to switch or edit loadouts.', 'text-amber-300');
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
  audio?.playDrop?.(n.type === 'notable' ? 4 : 2);
  renderAtlasModal();
  updateAtlasHoverBox(atlasView.hoverNode);
  return true;
}

export function canRefundAtlasNode(nid) {
  if (!state || isAtlasLocked() || nid === 'atlas_origin') return false;
  const nodes = getDraftActiveNodes();
  if (!nodes.includes(nid)) return false;
  const remaining = new Set(nodes.filter(id => id !== nid));
  if (!remaining.has('atlas_origin')) return false;
  const visited = new Set(['atlas_origin']);
  const queue = ['atlas_origin'];
  while (queue.length) {
    const cur = queue.shift();
    const curNode = ATLAS_NODE_MAP[cur];
    if (!curNode || !Array.isArray(curNode.links)) continue;
    for (const lid of curNode.links) {
      if (remaining.has(lid) && !visited.has(lid)) {
        visited.add(lid);
        queue.push(lid);
      }
    }
  }
  return visited.size === remaining.size;
}

export function refundAtlasNode(nid) {
  if (!canRefundAtlasNode(nid)) return false;
  ensureAtlasDraftInitialized();
  const cur = atlasDraft.draftLoadouts[atlasDraft.draftActiveLoadout];
  if (!cur) return false;
  cur.nodes = cur.nodes.filter(id => id !== nid);
  audio?.playDrop?.(1);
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
  state.activeAtlasLoadout = atlasDraft.draftActiveLoadout;
  reconcileAtlasPoints(state);
  atlasDraft.respecedLoadouts.clear();
  saveGame();
  updateHUD();
  renderAtlasModal();
  updateAtlasHoverBox(atlasView.hoverNode);
  showLootBanner(`✅ Saved Atlas Tree (Active: Loadout ${state.activeAtlasLoadout + 1})`, 'text-emerald-300');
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
    showLootBanner('↩️ Discarded unsaved Atlas Tree changes.', 'text-slate-300');
  }
}

export function renderAtlasQuestsDrawer() {
  if (reconcileAtlasPoints(state) > 0) saveGame();
  const filter = runtime.atlasQuestFilter || 'all';
  ['all', 'tiers', 'biomes', 'endgame'].forEach(f => {
    const fb = document.getElementById('aqFilter-' + f);
    if (fb) fb.classList.toggle('border-amber-300', f === filter);
  });

  const doneSet = new Set(state.completedAtlasQuests || []);
  const progObj = state.atlasQuestProgress || {};
  let doneCount = 0;
  let earnedPts = 0;
  const sectionPts: Record<string, number> = { tiers: 0, biomes: 0, endgame: 0 };
  ATLAS_QUESTS.forEach(q => {
    const pts = q.pts || 1;
    if (sectionPts[q.section] !== undefined) sectionPts[q.section] += pts;
    if (doneSet.has(q.id)) { doneCount++; earnedPts += pts; }
  });

  const filterLabels: Record<string, string> = {
    all: `All (${ATLAS_QUESTS.length})`,
    tiers: `Tiers (${sectionPts.tiers})`,
    biomes: `Biomes (${sectionPts.biomes})`,
    endgame: `Endgame (${sectionPts.endgame})`
  };
  Object.entries(filterLabels).forEach(([f, label]) => {
    const fb = document.getElementById('aqFilter-' + f);
    if (fb) fb.textContent = label;
  });

  const tierEl = document.getElementById('atlasQuestTierInfo');
  if (tierEl) tierEl.textContent = `Maps Cleared: ${state.atlasMapsCompleted || 0} • Earned: ${earnedPts}/${ATLAS_MAX_POINTS} Atlas Pts`;

  const clrEl = document.getElementById('leagueClearVal');
  if (clrEl) clrEl.textContent = String(state.atlasMapsCompleted || 0);

  const qListEl = document.getElementById('atlasQuestList');
  const qSumEl = document.getElementById('atlasQuestSummary');
  if (!qListEl) return;
  const shown = ATLAS_QUESTS.filter(q => filter === 'all' || q.section === filter);
  qListEl.innerHTML = shown.map(q => {
    const done = doneSet.has(q.id);
    const rawCur = q.kind === 'all_biomes_t16'
      ? (state.atlasT16Biomes?.length || 0)
      : q.kind === 'total_maps'
        ? (state.atlasMapsCompleted || 0)
        : Math.floor(Number(progObj[q.id] || 0));
    const curDisp = done ? q.target : Math.min(q.target, rawCur);
    const pct = Math.min(100, Math.round((curDisp / Math.max(1, q.target)) * 100));
    const qPts = q.pts || 1;
    return `<div class="rounded-lg p-2 border ${done ? 'bg-emerald-950/35 border-emerald-500/45' : 'bg-black/45 border-slate-700/80'}">
      <div class="flex items-center justify-between gap-2 text-[11px]">
        <span class="font-bold ${done ? 'text-emerald-300' : 'text-amber-200'}">${done ? '✓ ' : '🗺️ '}${q.title}</span>
        <span class="font-mono text-[10px] ${done ? 'text-emerald-300 font-bold' : 'text-amber-300'}">${done ? `Claimed (+${qPts} Pt${qPts>1?'s':''})` : `${curDisp}/${q.target} (+${qPts} Pt${qPts>1?'s':''})`}</span>
      </div>
      <div class="text-[10px] text-slate-400 mb-1">${q.desc}</div>
      <div class="w-full h-1.5 rounded-full bg-slate-900 overflow-hidden">
        <div class="h-full ${done ? 'bg-emerald-400' : 'bg-amber-400'} transition-all" style="width:${pct}%"></div>
      </div>
    </div>`;
  }).join('');
  if (qSumEl) qSumEl.textContent = `${earnedPts}/${ATLAS_MAX_POINTS} Pts • ${doneCount}/${ATLAS_QUESTS.length}`;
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
  if (titleEl) titleEl.textContent = `🌌 ATLAS PASSIVE TREE (${ATLAS_NODES.length} NODES • ${ATLAS_CLUSTERS.length} CLUSTERS)`;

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
          <span>${m.icon} ${m.name}</span>
          <b class="text-cyan-300 font-mono">1–2${extra ? `+${extra}` : ''}</b>
        </button>`;
      }
      const pct = Math.min(100, ATLAS_BASE_SPAWN_CHANCE + (lb[m.chanceKey] || 0));
      const is100 = pct >= 100;
      return `<button data-action="set-atlas-filter" data-arg="${m.id}" class="arpg-btn rounded px-2 py-0.5 flex items-center gap-1 transition ${active ? 'border-amber-300 bg-amber-950/50 ring-1 ring-amber-300' : ''}" style="color:${m.color}">
        <span>${m.icon} ${m.name}</span>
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

  aCtx.fillStyle = '#060810';
  aCtx.fillRect(0, 0, atlasCanvas.width, atlasCanvas.height);
  aCtx.save();
  aCtx.translate(atlasView.x, atlasView.y);
  aCtx.scale(atlasView.zoom, atlasView.zoom);

  const allocSet = new Set(getDraftActiveNodes());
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
    aCtx.font = 'bold 11px sans-serif';
    aCtx.textAlign = 'center';
    aCtx.textBaseline = 'middle';
    aCtx.fillStyle = w.color;
    aCtx.fillText(w.icon, w.cx, w.cy - 9);
    aCtx.font = 'bold 8.5px Inter, sans-serif';
    aCtx.fillStyle = w.isSpawn ? '#fde68a' : '#cbd5e1';
    aCtx.fillText(w.isSpawn ? 'SPAWN' : 'SPEC', w.cx, w.cy + 7);
    aCtx.restore();
  });

  // 2) Highway & Cluster-Entry Straight Edges
  ATLAS_NODES.forEach(n => {
    n.links.forEach(lid => {
      if (lid < n.id) return;
      if (ATLAS_WHEEL_EDGES.has(n.id + '|' + lid)) return;
      const o = ATLAS_NODE_MAP[lid];
      if (!o) return;
      if ((n.x < minWx && o.x < minWx) || (n.x > maxWx && o.x > maxWx) || (n.y < minWy && o.y < minWy) || (n.y > maxWy && o.y > maxWy)) return;
      const both = allocSet.has(n.id) && allocSet.has(o.id);
      aCtx.strokeStyle = both ? '#facc15' : 'rgba(148,163,184,0.24)';
      aCtx.lineWidth = both ? 4.2 : 1.8;
      aCtx.beginPath();
      aCtx.moveTo(n.x, n.y);
      aCtx.lineTo(o.x, o.y);
      aCtx.stroke();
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
      aCtx.strokeStyle = both ? '#facc15' : (w.color + '55');
      aCtx.lineWidth = both ? 4.2 : 1.8;
      aCtx.beginPath();
      aCtx.arc(w.cx, w.cy, w.r, angA, angA + diff, diff < 0);
      aCtx.stroke();
    });
    aCtx.restore();
  });

  // 4) Nodes
  const showLabels = atlasView.zoom >= 0.48;
  ATLAS_NODES.forEach(n => {
    if (n.x + 30 < minWx || n.x - 30 > maxWx || n.y + 30 < minWy || n.y - 30 > maxWy) return;
    const alloc = allocSet.has(n.id);
    const canAlloc = canAllocateAtlasNode(n, allocSet);
    const isFilterHit = lf && n.league === lf;
    const isSearchHit = Boolean(q && (n.name.toLowerCase().includes(q) || n.desc.toLowerCase().includes(q) || (n.league && n.league.includes(q))));
    const match = isSearchHit || isFilterHit;
    const dimmed = lf && n.type !== 'origin' && n.type !== 'travel' && n.league !== lf && !alloc;
    const rad = n.type === 'origin' ? 20 : n.type === 'notable' ? 16 : n.type === 'travel' ? 9 : 11;

    aCtx.save();
    if (dimmed && !isSearchHit) aCtx.globalAlpha = 0.28;
    if (match) {
      aCtx.beginPath();
      aCtx.arc(n.x, n.y, rad + 9, 0, Math.PI * 2);
      aCtx.fillStyle = isFilterHit && !isSearchHit ? (n.color + '44') : 'rgba(250,204,21,0.38)';
      aCtx.fill();
    }
    aCtx.beginPath();
    aCtx.arc(n.x, n.y, rad, 0, Math.PI * 2);
    aCtx.fillStyle = alloc ? (n.type === 'origin' ? '#eab308' : n.type === 'notable' ? (n.color || '#f59e0b') : '#f59e0b') : canAlloc ? '#1e293b' : '#0f172a';
    aCtx.fill();
    aCtx.strokeStyle = isSearchHit ? '#fde047' : alloc ? '#fef08a' : canAlloc ? '#38bdf8' : (n.color ? n.color + 'aa' : '#475569');
    aCtx.lineWidth = (atlasView.hoverNode === n || match || canAlloc) ? 3.2 : (n.type === 'notable' ? 2.4 : 1.5);
    aCtx.stroke();

    if (n.type === 'origin') {
      aCtx.font = 'bold 13px sans-serif';
      aCtx.textAlign = 'center';
      aCtx.textBaseline = 'middle';
      aCtx.fillStyle = '#090d16';
      aCtx.fillText('✦', n.x, n.y + 1);
      aCtx.textBaseline = 'alphabetic';
    }

    if (n.type === 'origin' || (n.type === 'notable' && (showLabels || match)) || (isSearchHit && showLabels)) {
      aCtx.font = `bold ${n.type === 'origin' ? 12 : 10}px sans-serif`;
      aCtx.textAlign = 'center';
      aCtx.fillStyle = isSearchHit ? '#fde047' : alloc ? '#fef3c7' : (n.color || '#cbd5e1');
      aCtx.fillText(n.name, n.x, n.y + rad + 13);
    }
    aCtx.restore();
  });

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
          showLootBanner('🔒 Atlas Tree is locked while inside a map. Return to Hideout to edit.', 'text-amber-300');
        } else if (!refundAtlasNode(hit.id) && hit.id !== 'atlas_origin') {
          showLootBanner('🔒 Cannot refund travel node — refund dependent nodes first!', 'text-amber-300');
        }
        return;
      }
      if (e.button === 0 && hit && !locked) {
        if (allocateAtlasNode(hit.id)) return;
      }
      atlasView.dragging = true;
      atlasView.lx = e.clientX;
      atlasView.ly = e.clientY;
      atlasCanvas.style.cursor = 'grabbing';
    });
    window.addEventListener('mouseup', () => {
      if (atlasView.dragging) atlasCanvas.style.cursor = atlasView.hoverNode ? 'pointer' : 'grab';
      atlasView.dragging = false;
    });
    atlasCanvas.addEventListener('mousemove', e => {
      const r = atlasCanvas.getBoundingClientRect();
      if (atlasView.dragging) {
        atlasView.x += e.clientX - atlasView.lx;
        atlasView.y += e.clientY - atlasView.ly;
        atlasView.lx = e.clientX;
        atlasView.ly = e.clientY;
        renderAtlasCanvas();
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
