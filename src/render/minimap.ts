import { TILE_SIZE } from '../data/constants';

import { CURRENCIES } from '../data/currencies';

import { passesLootFilter } from '../engine/loot';

import { canvas, ctx, miniCanvas, miniCtx } from './canvas';

import { runtime } from '../state/store';



export const MINIMAP_CUR_COLORS = {
  mirror:           { shape:'star',   color:'#38bdf8', r:7 },
  hinekora:         { shape:'star',   color:'#e879f9', r:6 },
  fracturing:       { shape:'star',   color:'#fbbf24', r:6 },
  divine:           { shape:'star',   color:'#fef08a', r:6 },
  jeweller_perfect: { shape:'star',   color:'#fde047', r:6 },
  coc_gem:          { shape:'star',   color:'#fb7185', r:6 },
  exalted:          { shape:'circle', color:'#fb7185', r:4.5 },
  vaal:             { shape:'circle', color:'#f87171', r:4.5 },
  jeweller_greater: { shape:'circle', color:'#60a5fa', r:4.2 },
  uncut_gem:        { shape:'circle', color:'#38bdf8', r:4.0 },
  chaos:            { shape:'circle', color:'#facc15', r:3.8 },
  abyss_eye:        { shape:'circle', color:'#4ade80', r:3.8 },
  abyss_bone:       { shape:'circle', color:'#a3e635', r:4.0 },
  ancient_bone:     { shape:'star',   color:'#bef264', r:6 },
  abyss_omen:       { shape:'circle', color:'#34d399', r:4.5 },
  breach_splinter:  { shape:'circle', color:'#c084fc', r:3.6 },
  legion_splinter:  { shape:'circle', color:'#f59e0b', r:3.8 },
  expedition_artifact: { shape:'circle', color:'#38bdf8', r:4.0 },
  expedition_coin:     { shape:'circle', color:'#67e8f9', r:4.6 },
  jeweller_lesser:  { shape:'circle', color:'#e2e8f0', r:3.6 },
  alchemy:          { shape:'circle', color:'#fb923c', r:3.2 },
  scouring:         { shape:'circle', color:'#cbd5e1', r:3.2 },
  transmute:        { shape:'circle', color:'#93c5fd', r:3.0 }
};

export function getMinimapLootMarker(l) {
  if (!l || !passesLootFilter(l)) return null;
  if (l.kind === 'currency') {
    if (l.curId === 'gold') return null;
    const spec = MINIMAP_CUR_COLORS[l.curId];
    if (spec) return spec;
    const c = CURRENCIES[l.curId];
    if (!c) return null;
    return c.tier >= 5 ? { shape:'star', color:c.beam || c.color, r:6 } : { shape:'circle', color:c.color, r:3.4 };
  }
  if (l.kind === 'item' && l.item) {
    const it = l.item;
    if (it.rarity === 'unique') {
      const ut = it.utier ?? 2;
      if (ut <= 1) return { shape:'star', color: ut === 0 ? '#fde047' : '#fb923c', r:6 };
      return { shape:'circle', color:'#f97316', r:4.4 };
    }
    const lt = it.lootTier || 1;
    if (it.rarity === 'rare') {
      if (lt >= 5) return { shape:'star', color:'#f43f5e', r:6 };
      if (lt === 4) return { shape:'circle', color:'#f59e0b', r:4.0 };
      if (lt === 3) return { shape:'circle', color:'#a855f7', r:3.8 };
      return { shape:'circle', color:'#facc15', r:3.2 };
    }
    if (it.rarity === 'magic' && lt >= 4) return { shape:'circle', color:'#60a5fa', r:3.0 };
  }
  return null;
}

export function renderMinimap() {
  const mw = miniCanvas.width, mh = miniCanvas.height, sc = mw / runtime.mapW;
  miniCtx.fillStyle = '#06080e'; miniCtx.fillRect(0, 0, mw, mh);
  miniCtx.fillStyle = '#1e293b';
  for (let y=0; y<runtime.mapH; y+=2) for (let x=0; x<runtime.mapW; x+=2)
    if (runtime.explored[y*runtime.mapW+x] && runtime.grid[y*runtime.mapW+x])
      miniCtx.fillRect(x*sc, y*sc, Math.max(1.6, sc*2), Math.max(1.6, sc*2));
  const miniStars = [];
  runtime.groundLoot.forEach(l => {
    const m = getMinimapLootMarker(l);
    if (!m) return;
    const lx = (l.x/TILE_SIZE)*sc, ly = (l.y/TILE_SIZE)*sc;
    if (m.shape === 'star') { miniStars.push({ x:lx, y:ly, color:m.color }); return; }
    miniCtx.fillStyle = m.color;
    miniCtx.beginPath(); miniCtx.arc(lx, ly, Math.max(1.8, m.r * 0.55), 0, Math.PI*2); miniCtx.fill();
  });
  if (miniStars.length) {
    miniCtx.font = 'bold 9px Inter'; miniCtx.textAlign = 'center';
    miniStars.forEach(s => { miniCtx.fillStyle = s.color; miniCtx.fillText('★', s.x, s.y + 3); });
  }
  runtime.enemies.forEach(e => {
    if (e.isBoss || e.rarity==='rare') {
      miniCtx.fillStyle = e.isBoss ? '#ef4444' : '#facc15';
      miniCtx.fillRect((e.x/TILE_SIZE)*sc-1.5, (e.y/TILE_SIZE)*sc-1.5, e.isBoss?5:3, e.isBoss?5:3);
    }
  });
  if (runtime.mode === 'map' && runtime.leagues) {
    runtime.leagues.breaches.forEach(b => { if (b.state!=='done') { miniCtx.fillStyle='#c084fc'; miniCtx.fillRect((b.x/TILE_SIZE)*sc-2,(b.y/TILE_SIZE)*sc-2,4,4); } });
    runtime.leagues.abysses.forEach(a => { if (a.state!=='done') { miniCtx.fillStyle='#4ade80'; miniCtx.fillRect((a.headX/TILE_SIZE)*sc-2,(a.headY/TILE_SIZE)*sc-2,4,4); } });
    runtime.leagues.rituals.forEach(r => { if (r.state!=='done') { miniCtx.fillStyle='#fb7185'; miniCtx.fillRect((r.x/TILE_SIZE)*sc-2,(r.y/TILE_SIZE)*sc-2,4,4); } });
    (runtime.leagues.legions || []).forEach(l => { if (l.state!=='done') { miniCtx.fillStyle='#f59e0b'; miniCtx.fillRect((l.x/TILE_SIZE)*sc-2,(l.y/TILE_SIZE)*sc-2,4,4); } });
    (runtime.leagues.expeditions || []).forEach(ex => { if (ex.state!=='done') { miniCtx.fillStyle='#38bdf8'; miniCtx.fillRect((ex.x/TILE_SIZE)*sc-2,(ex.y/TILE_SIZE)*sc-2,4,4); } });
    (runtime.leagues.afterlights || []).forEach(al => { if (al.state!=='done') { miniCtx.fillStyle='#2dd4bf'; miniCtx.fillRect(((al.curX??al.x)/TILE_SIZE)*sc-2,((al.curY??al.y)/TILE_SIZE)*sc-2,4,4); } });
  }
  if (runtime.inAbyssDepths && runtime.depthsState) {
    [runtime.depthsState.entrancePortal, runtime.depthsState.exitPortal].filter(Boolean).forEach(pt => {
      miniCtx.fillStyle = '#22d3ee';
      miniCtx.fillRect((pt.x/TILE_SIZE)*sc-2.5, (pt.y/TILE_SIZE)*sc-2.5, 5, 5);
    });
  }
  miniCtx.fillStyle = '#38bdf8';
  miniCtx.fillRect((runtime.player.x/TILE_SIZE)*sc-2, (runtime.player.y/TILE_SIZE)*sc-2, 4, 4);
}

export function panTabMap(dx, dy) {
  if (!runtime.tabMapOffset) runtime.tabMapOffset = { x: 0, y: 0 };
  const cw = canvas.width || 1280, ch = canvas.height || 720;
  const maxX = Math.round(cw * 0.42), maxY = Math.round(ch * 0.42);
  runtime.tabMapOffset.x = Math.max(-maxX, Math.min(maxX, runtime.tabMapOffset.x + dx));
  runtime.tabMapOffset.y = Math.max(-maxY, Math.min(maxY, runtime.tabMapOffset.y + dy));
}

export function resetTabMapOffset() {
  runtime.tabMapOffset = { x: 0, y: 0 };
}

export function renderTabOverlay() {
  const cw = canvas.width, ch = canvas.height;
  const sc = Math.min(cw, ch) * 0.78 / Math.max(24, Math.min(runtime.mapW, 64));
  const ptx = runtime.player.x / TILE_SIZE, pty = runtime.player.y / TILE_SIZE;
  const anchorX = cw / 2 + (runtime.tabMapOffset?.x || 0);
  const anchorY = ch / 2 + (runtime.tabMapOffset?.y || 0);
  const ox = anchorX - ptx * sc;
  const oy = anchorY - pty * sc;
  ctx.save();
  for (let y=0; y<runtime.mapH; y++) {
    const py = oy + y * sc;
    if (py + sc < 0 || py > ch) continue;
    for (let x=0; x<runtime.mapW; x++) {
      const idx = y*runtime.mapW+x;
      if (!runtime.explored[idx] || !runtime.grid[idx]) continue;
      const px = ox + x * sc;
      if (px + sc < 0 || px > cw) continue;
      ctx.fillStyle = 'rgba(28,42,68,0.34)'; ctx.fillRect(px, py, sc+0.5, sc+0.5);
      ctx.fillStyle = 'rgba(125,211,252,0.62)';
      if (y>0 && !runtime.grid[(y-1)*runtime.mapW+x]) ctx.fillRect(px, py, sc+0.5, 1.3);
      if (y<runtime.mapH-1 && !runtime.grid[(y+1)*runtime.mapW+x]) ctx.fillRect(px, py+sc-1.3, sc+0.5, 1.3);
      if (x>0 && !runtime.grid[y*runtime.mapW+(x-1)]) ctx.fillRect(px, py, 1.3, sc+0.5);
      if (x<runtime.mapW-1 && !runtime.grid[y*runtime.mapW+(x+1)]) ctx.fillRect(px+sc-1.3, py, 1.3, sc+0.5);
    }
  }
  const tabStars = [];
  runtime.groundLoot.forEach(l => {
    const m = getMinimapLootMarker(l);
    if (!m) return;
    const lx = ox + (l.x/TILE_SIZE)*sc, ly = oy + (l.y/TILE_SIZE)*sc;
    if (lx < -16 || lx > cw + 16 || ly < -16 || ly > ch + 16) return;
    if (m.shape === 'star') { tabStars.push({ x:lx, y:ly, color:m.color }); return; }
    ctx.fillStyle = m.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(lx, ly, m.r, 0, Math.PI*2); ctx.fill(); ctx.stroke();
  });
  if (tabStars.length) {
    ctx.font = 'bold 14px Inter'; ctx.textAlign = 'center';
    tabStars.forEach(s => {
      ctx.fillStyle = 'rgba(0,0,0,0.85)'; ctx.fillText('★', s.x + 1, s.y + 5);
      ctx.fillStyle = s.color; ctx.fillText('★', s.x, s.y + 4);
    });
  }
  runtime.enemies.forEach(e => {
    const tx = Math.floor(e.x/TILE_SIZE), ty = Math.floor(e.y/TILE_SIZE);
    if (e.isBoss) { ctx.font = '18px Inter'; ctx.textAlign = 'center'; ctx.fillText('💀', ox+(e.x/TILE_SIZE)*sc, oy+(e.y/TILE_SIZE)*sc+6); }
    else if (e.rarity==='rare' && runtime.explored[ty*runtime.mapW+tx]) {
      ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(ox+(e.x/TILE_SIZE)*sc, oy+(e.y/TILE_SIZE)*sc, 3.5, 0, Math.PI*2); ctx.fill();
    }
  });
  if (runtime.mode === 'map' && runtime.leagues) {
    ctx.font = '12px Inter'; ctx.textAlign = 'center';
    runtime.leagues.breaches.forEach(b => { if (b.state!=='done') ctx.fillText('🟣', ox+(b.x/TILE_SIZE)*sc, oy+(b.y/TILE_SIZE)*sc+4); });
    runtime.leagues.abysses.forEach(a => { if (a.state!=='done') ctx.fillText('🟢', ox+(a.headX/TILE_SIZE)*sc, oy+(a.headY/TILE_SIZE)*sc+4); });
    runtime.leagues.rituals.forEach(r => { if (r.state!=='done') ctx.fillText('🩸', ox+(r.x/TILE_SIZE)*sc, oy+(r.y/TILE_SIZE)*sc+4); });
    (runtime.leagues.legions || []).forEach(l => { if (l.state!=='done') ctx.fillText('⚔️', ox+(l.x/TILE_SIZE)*sc, oy+(l.y/TILE_SIZE)*sc+4); });
    (runtime.leagues.expeditions || []).forEach(ex => { if (ex.state!=='done') ctx.fillText('💣', ox+(ex.x/TILE_SIZE)*sc, oy+(ex.y/TILE_SIZE)*sc+4); });
    (runtime.leagues.afterlights || []).forEach(al => { if (al.state!=='done') ctx.fillText('🕯️', ox+((al.curX??al.x)/TILE_SIZE)*sc, oy+((al.curY??al.y)/TILE_SIZE)*sc+4); });
  }
  if (runtime.inAbyssDepths && runtime.depthsState) {
    ctx.font = '13px Inter'; ctx.textAlign = 'center';
    [runtime.depthsState.entrancePortal, runtime.depthsState.exitPortal].filter(Boolean).forEach(pt => {
      ctx.fillText('🌀', ox+(pt.x/TILE_SIZE)*sc, oy+(pt.y/TILE_SIZE)*sc+4);
    });
  }
  // Crisp non-rotating player diamond + crosshair reticle at screen anchor (keeps overlay strictly world North-up)
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(anchorX, anchorY - 7);
  ctx.lineTo(anchorX + 7, anchorY);
  ctx.lineTo(anchorX, anchorY + 7);
  ctx.lineTo(anchorX - 7, anchorY);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  ctx.font = '600 11px Inter'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(226,232,240,0.78)';
  ctx.fillText('Arrow Keys: Shift Center • 0 / Home: Reset • Tab: Close', cw / 2, Math.max(24, ch - 126));
  ctx.restore();
}
