import { ATLAS_BASE_SPAWN_CHANCE, ATLAS_CLUSTERS, ATLAS_LEAGUE_META, ATLAS_MAX_POINTS, ATLAS_NODES, ATLAS_NODE_MAP, ATLAS_QUESTS, ATLAS_WHEELS, ATLAS_WHEEL_EDGES } from '../../data/atlasTree';

import { getLeagueBonuses } from '../../engine/leagues/shared';

import { audio } from '../../render/audio';

import { reconcileAtlasPoints, saveGame } from '../../state/save';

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

export function canAllocateAtlasNode(n, allocSet = null) {
  if (!n || !state) return false;
  const set = allocSet || new Set(state.atlasNodes || ['atlas_origin']);
  if (set.has(n.id) || (state.atlasPoints || 0) <= 0) return false;
  return Array.isArray(n.links) && n.links.some(lid => set.has(lid));
}

export function allocateAtlasNode(nid) {
  const n = ATLAS_NODE_MAP[nid];
  if (!canAllocateAtlasNode(n)) return false;
  if (!Array.isArray(state.atlasNodes)) state.atlasNodes = ['atlas_origin'];
  state.atlasNodes.push(nid);
  state.atlasPoints--;
  audio?.playDrop?.(n.type === 'notable' ? 4 : 2);
  renderAtlasModal();
  saveGame();
  return true;
}

export function canRefundAtlasNode(nid) {
  if (!state || !Array.isArray(state.atlasNodes) || nid === 'atlas_origin') return false;
  if (!state.atlasNodes.includes(nid)) return false;
  const remaining = new Set(state.atlasNodes.filter(id => id !== nid));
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
  state.atlasNodes = state.atlasNodes.filter(id => id !== nid);
  state.atlasPoints = (state.atlasPoints || 0) + 1;
  audio?.playDrop?.(1);
  renderAtlasModal();
  saveGame();
  return true;
}

export function respecAtlasTree() {
  if (!state) return false;
  reconcileAtlasPoints(state);
  const alloc = state.atlasNodes || ['atlas_origin'];
  const refundCount = Math.max(0, alloc.length - 1);
  if ((state.currencies?.gold || 0) < 150 || refundCount === 0) return false;
  state.currencies.gold -= 150;
  state.atlasPoints = (state.atlasPoints || 0) + refundCount;
  state.atlasNodes = ['atlas_origin'];
  reconcileAtlasPoints(state);
  updateHUD();
  renderAtlasModal();
  saveGame();
  return true;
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
  ATLAS_QUESTS.forEach(q => {
    if (doneSet.has(q.id)) { doneCount++; earnedPts += (q.pts || 1); }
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
    const rawCur = q.kind === 'all_biomes_t16' ? (state.atlasT16Biomes?.length || 0) : Math.floor(Number(progObj[q.id] || 0));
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
  if (reconcileAtlasPoints(state) > 0) saveGame();
  const allocCount = Math.max(0, (state.atlasNodes?.length || 1) - 1);
  const ptsEl = document.getElementById('atlasPtsVal');
  if (ptsEl) ptsEl.textContent = String(state.atlasPoints || 0);
  const sumEl = document.getElementById('atlasAllocSummary');
  if (sumEl) sumEl.textContent = `(${allocCount}/${ATLAS_MAX_POINTS} Allocated • Base ${ATLAS_BASE_SPAWN_CHANCE}% Spawn)`;
  const titleEl = document.getElementById('atlasModalTitle');
  if (titleEl) titleEl.textContent = `🌌 ATLAS PASSIVE TREE (${ATLAS_NODES.length} NODES • ${ATLAS_CLUSTERS.length} CLUSTERS)`;

  const lb = getLeagueBonuses();
  const barEl = document.getElementById('atlasFilterBar');
  if (barEl) {
    const chips = Object.values(ATLAS_LEAGUE_META).map(m => {
      const pct = Math.min(100, ATLAS_BASE_SPAWN_CHANCE + (lb[m.chanceKey] || 0));
      const active = atlasView.leagueFilter === m.id;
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

  const allocSet = new Set(state.atlasNodes || ['atlas_origin']);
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
      if (e.button === 2 && hit && state?.atlasNodes?.includes(hit.id)) {
        if (!refundAtlasNode(hit.id) && hit.id !== 'atlas_origin') {
          showLootBanner('🔒 Cannot refund travel node — refund dependent nodes first!', 'text-amber-300');
        }
        return;
      }
      if (e.button === 0 && hit) {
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
        const box = document.getElementById('atlasNodeHover');
        if (box) {
          if (found) {
            box.classList.remove('hidden');
            const alloc = state?.atlasNodes?.includes(found.id);
            const meta = found.league ? ATLAS_LEAGUE_META[found.league] : null;
            const catLbl = meta ? `${meta.icon} ${meta.name} ${found.isSpawn ? 'Spawn Cluster' : 'Specialization'} (${found.type})` : found.type;
            box.innerHTML = `<div class="font-arpg font-bold text-sm" style="color:${found.color || '#fde047'}">${found.name}</div>
              <div class="text-[10px] uppercase text-slate-400 mb-0.5">${catLbl} • ${alloc ? 'Allocated' : 'Unallocated'}</div>
              <div class="text-slate-200">${found.desc}</div>
              ${alloc && found.id !== 'atlas_origin' && !canRefundAtlasNode(found.id) ? '<div class="text-amber-400/90 mt-1">🔒 Travel node — refund dependent nodes first</div>' : ''}`;
          } else {
            box.classList.add('hidden');
          }
        }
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
