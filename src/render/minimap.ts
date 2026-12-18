import { stationColors } from './sanctuary';
import { TILE_SIZE } from '../data/constants';

import { CURRENCIES } from '../data/currencies';
import { OVERREALM_MARKERS } from '../data/leagues';

import { SHRINES, STRONGBOX_RARITY_META } from '../data/mapEvents';

import { passesLootFilter } from '../engine/loot';

import { canvas, ctx, miniCanvas, miniCtx } from './canvas';

import { savePrefs } from '../state/save';

import { runtime } from '../state/store';



export const MINIMAP_CUR_COLORS = {
  mirror:           { shape:'star',   color:'#38bdf8', r:7 },
  hinekora:         { shape:'star',   color:'#e879f9', r:6 },
  reflecting_mist:  { shape:'star',   color:'#38bdf8', r:6 },
  fracturing:       { shape:'star',   color:'#fbbf24', r:6 },
  volatile_vaal:    { shape:'star',   color:'#ef4444', r:6 },
  vault_keycard:    { shape:'star',   color:'#38bdf8', r:5.5 },
  annulment:        { shape:'star',   color:'#22d3ee', r:6 },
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
  if (l.kind === 'medium') return { shape:'star', color:'#67e8f9', r:6 };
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

export const MINIMAP_ZOOM_MIN = 0.5;
export const MINIMAP_ZOOM_MAX = 4.0;
export const MINIMAP_ZOOM_STEPS = [0.5, 0.65, 0.8, 1, 1.25, 1.5, 2, 2.5, 3, 4];

export function setMinimapZoom(z: number): number {
  const num = Number(z);
  const clamped = Math.max(MINIMAP_ZOOM_MIN, Math.min(MINIMAP_ZOOM_MAX, Number.isFinite(num) ? num : 1));
  runtime.minimapZoom = clamped;
  return clamped;
}

export function adjustMinimapZoom(dir: number): number {
  const cur = runtime.minimapZoom || 1;
  let next = cur;
  if (dir > 0) {
    next = MINIMAP_ZOOM_STEPS.find(s => s > cur + 1e-4) ?? MINIMAP_ZOOM_MAX;
  } else if (dir < 0) {
    for (let i = MINIMAP_ZOOM_STEPS.length - 1; i >= 0; i--) {
      if (MINIMAP_ZOOM_STEPS[i] < cur - 1e-4) { next = MINIMAP_ZOOM_STEPS[i]; break; }
    }
  }
  const z = setMinimapZoom(next);
  savePrefs();
  return z;
}

function exileSkull(c:CanvasRenderingContext2D,x:number,y:number) {
  c.save();
  c.fillStyle = '#be123c';
  c.strokeStyle = '#fcd34d';
  c.lineWidth = 1.5;
  c.beginPath(); c.arc(x,y,7,0,Math.PI*2); c.fill(); c.stroke();
  c.font = 'bold 12px "Segoe UI Symbol", sans-serif';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#fef3c7'; c.fillText('☠︎',x,y);
  c.restore();
}

export function renderMinimap() {
  const mw = miniCanvas.width, mh = miniCanvas.height;
  miniCtx.fillStyle = '#06080e'; miniCtx.fillRect(0, 0, mw, mh);
  if (!runtime.grid || !runtime.explored || !runtime.mapW || !runtime.mapH) return;
  const zoom = runtime.minimapZoom || 1;
  const sc = (mw / runtime.mapW) * zoom;
  const mapPxW = runtime.mapW * sc;
  const mapPxH = runtime.mapH * sc;
  const ptx = runtime.player.x / TILE_SIZE;
  const pty = runtime.player.y / TILE_SIZE;
  const ox = mapPxW <= mw ? (mw - mapPxW) / 2 : Math.min(0, Math.max(mw - mapPxW, mw / 2 - ptx * sc));
  const oy = mapPxH <= mh ? (mh - mapPxH) / 2 : Math.min(0, Math.max(mh - mapPxH, mh / 2 - pty * sc));
  const toMx = (wx: number) => ox + (wx / TILE_SIZE) * sc;
  const toMy = (wy: number) => oy + (wy / TILE_SIZE) * sc;
  const inBounds = (mx: number, my: number) => mx >= -8 && mx <= mw + 8 && my >= -8 && my <= mh + 8;

  if (zoom < 1) {
    miniCtx.strokeStyle = 'rgba(51,65,85,0.65)';
    miniCtx.lineWidth = 1;
    miniCtx.strokeRect(ox, oy, mapPxW, mapPxH);
  }

  miniCtx.fillStyle = '#1e293b';
  const step = sc >= 2 ? 1 : 2;
  const startX = Math.max(0, Math.floor(-ox / sc / step) * step);
  const endX = Math.min(runtime.mapW - 1, Math.ceil((mw - ox) / sc));
  const startY = Math.max(0, Math.floor(-oy / sc / step) * step);
  const endY = Math.min(runtime.mapH - 1, Math.ceil((mh - oy) / sc));
  const tileDraw = Math.max(1.6, sc * step);
  for (let y = startY; y <= endY; y += step) {
    for (let x = startX; x <= endX; x += step) {
      if (runtime.explored[y * runtime.mapW + x] && runtime.grid[y * runtime.mapW + x]) {
        miniCtx.fillRect(ox + x * sc, oy + y * sc, tileDraw, tileDraw);
      }
    }
  }

  const miniStars = [];
  runtime.groundLoot.forEach(l => {
    const m = getMinimapLootMarker(l);
    if (!m) return;
    const lx = toMx(l.x), ly = toMy(l.y);
    if (!inBounds(lx, ly)) return;
    if (m.shape === 'star') { miniStars.push({ x:lx, y:ly, color:m.color }); return; }
    miniCtx.fillStyle = m.color;
    miniCtx.beginPath(); miniCtx.arc(lx, ly, Math.max(1.8, m.r * 0.55), 0, Math.PI*2); miniCtx.fill();
  });
  if (miniStars.length) {
    miniCtx.save();
    miniCtx.font = 'bold 9px Inter'; miniCtx.textAlign = 'center';
    miniStars.forEach(s => { miniCtx.fillStyle = s.color; miniCtx.fillText('★', s.x, s.y + 3); });
    miniCtx.restore();
  }
  runtime.enemies.forEach(e => {
    if (e.rogueExile || e.isBoss || e.rarity==='rare') {
      const ex = toMx(e.x), ey = toMy(e.y);
      if (!inBounds(ex, ey)) return;
      if (e.rogueExile) return exileSkull(miniCtx,ex,ey);
      if (e.overrealmRole === 'carrier' || e.overrealmRole === 'hunter') {
        miniCtx.fillStyle = e.overrealmRole === 'carrier' ? '#60a5fa' : '#f472b6';
        miniCtx.font = 'bold 11px Inter'; miniCtx.textAlign = 'center';
        miniCtx.fillText('◆', ex, ey + 3);
        return;
      }
      miniCtx.fillStyle = e.isBoss || e.overrealmRole === 'keeper' ? '#ef4444' : '#facc15';
      miniCtx.fillRect(ex-1.5, ey-1.5, e.isBoss?5:3, e.isBoss?5:3);
    }
  });
  if (runtime.mode === 'map' && runtime.leagues) {
    const drawMarker = (wx: number, wy: number, color: string) => {
      const mx = toMx(wx), my = toMy(wy);
      if (!inBounds(mx, my)) return;
      miniCtx.fillStyle = color;
      miniCtx.fillRect(mx - 2, my - 2, 4, 4);
    };
    for (const { x, y, kind } of runtime.leagues.overrealm || []) {
      drawMarker(x, y, OVERREALM_MARKERS[kind].color);
      miniCtx.strokeStyle = OVERREALM_MARKERS[kind].color;
      miniCtx.strokeRect(toMx(x)-4, toMy(y)-5, 8, 10);
    }
    runtime.leagues.breaches.forEach(b => { if (b.state!=='done') drawMarker(b.x, b.y, '#c084fc'); });
    runtime.leagues.abysses.forEach(a => { if (a.state!=='done') drawMarker(a.headX, a.headY, '#4ade80'); });
    runtime.leagues.rituals.forEach(r => { if (r.state!=='done') drawMarker(r.x, r.y, '#fb7185'); });
    (runtime.leagues.legions || []).forEach(l => { if (l.state!=='done') drawMarker(l.x, l.y, '#f59e0b'); });
    (runtime.leagues.expeditions || []).forEach(ex => { if (ex.state!=='done') drawMarker(ex.x, ex.y, '#38bdf8'); });
    (runtime.leagues.afterlights || []).forEach(al => { if (al.state!=='done') drawMarker(al.curX??al.x, al.curY??al.y, '#2dd4bf'); });
    const mist=runtime.leagues.delirium;
    if (mist && (mist.state==='dormant' || mist.mode==='arena')) drawMarker(mist.x,mist.y,'#e2e8f0');
    (runtime.leagues.outlaws || []).forEach(cv => {
      if (cv.state!=='done') drawMarker(cv.curX??cv.x, cv.curY??cv.y, '#fbbf24');
      (cv.chests || []).forEach(ch => { if (!ch.opened) drawMarker(ch.x, ch.y, '#f59e0b'); });
    });
  }
  if (runtime.mode === 'map') {
    (runtime.shrines || []).forEach(sh => {
      if (sh.claimed) return;
      const sx = toMx(sh.x), sy = toMy(sh.y);
      if (!inBounds(sx, sy)) return;
      miniCtx.fillStyle = SHRINES[sh.shrineId]?.color || '#38bdf8';
      miniCtx.beginPath(); miniCtx.moveTo(sx, sy - 3.8); miniCtx.lineTo(sx + 3.8, sy); miniCtx.lineTo(sx, sy + 3.8); miniCtx.lineTo(sx - 3.8, sy); miniCtx.closePath(); miniCtx.fill();
    });
    (runtime.strongboxes || []).forEach(box => {
      if (box.state === 'opened') return;
      const bx = toMx(box.x), by = toMy(box.y);
      if (!inBounds(bx, by)) return;
      miniCtx.fillStyle = box.state === 'ambush' ? '#ef4444' : (STRONGBOX_RARITY_META[box.rarity]?.color || '#facc15');
      miniCtx.fillRect(bx - 2.5, by - 2, 5, 4);
    });
  }
  if (runtime.inAbyssDepths && runtime.depthsState) {
    [runtime.depthsState.entrancePortal, runtime.depthsState.exitPortal].filter(Boolean).forEach(pt => {
      const mx = toMx(pt.x), my = toMy(pt.y);
      if (!inBounds(mx, my)) return;
      miniCtx.fillStyle = '#22d3ee';
      miniCtx.fillRect(mx-2.5, my-2.5, 5, 5);
    });
  } else if (runtime.bossRealm) {
    [runtime.bossRealm.entrancePortal, runtime.bossRealm.exitPortal].filter(Boolean).forEach(pt => {
      const mx = toMx(pt.x), my = toMy(pt.y);
      if (!inBounds(mx, my)) return;
      miniCtx.fillStyle = runtime.bossRealm.color || '#c084fc';
      miniCtx.fillRect(mx-2.5, my-2.5, 5, 5);
    });
  }
  if (runtime.inOutlawVault && runtime.outlawVaultState) {
    [runtime.outlawVaultState.entrancePortal, runtime.outlawVaultState.exitPortal].filter(Boolean).forEach(pt => {
      const mx = toMx(pt.x), my = toMy(pt.y);
      if (!inBounds(mx, my)) return;
      miniCtx.fillStyle = '#fbbf24';
      miniCtx.fillRect(mx-2.5, my-2.5, 5, 5);
    });
  }
  if (runtime.mode === 'hideout') {
    for (const device of runtime.props) {
      if (!device.label) continue;
      miniCtx.fillStyle = stationColors[device.type] || '#d4b87a';
      miniCtx.beginPath();
      miniCtx.arc(toMx(device.x), toMy(device.y), 2.5, 0, Math.PI * 2);
      miniCtx.fill();
    }
  }
  miniCtx.fillStyle = '#38bdf8';
  miniCtx.fillRect(toMx(runtime.player.x)-2, toMy(runtime.player.y)-2, 4, 4);

  if (Math.abs(zoom - 1) > 0.01) {
    const label = `${Math.round(zoom * 100)}%`;
    miniCtx.save();
    miniCtx.font = 'bold 9px monospace';
    const tw = miniCtx.measureText(label).width;
    const bw = tw + 8, bh = 13;
    const bx = mw - bw - 3, by = 3;
    miniCtx.fillStyle = 'rgba(6,8,14,0.78)';
    miniCtx.fillRect(bx, by, bw, bh);
    miniCtx.fillStyle = '#cbd5e1';
    miniCtx.textAlign = 'right';
    miniCtx.textBaseline = 'top';
    miniCtx.fillText(label, mw - 7, by + 2);
    miniCtx.restore();
  }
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
  const zoom = runtime.minimapZoom || 1;
  const sc = (Math.min(cw, ch) * 0.78 / Math.max(24, Math.min(runtime.mapW, 64))) * zoom;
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
  if (runtime.mode === 'hideout') {
    ctx.textAlign = 'center';
    ctx.font = 'bold 12px Inter';
    for (const device of runtime.props) {
      if (!device.label) continue;
      const x = ox + device.x/TILE_SIZE*sc, y = oy + device.y/TILE_SIZE*sc;
      const label = device.label.split(' [')[0];
      const width = ctx.measureText(label).width + 8;
      ctx.fillStyle = '#040714e6';
      ctx.fillRect(x-width/2,y-9,width,18);
      ctx.fillStyle = stationColors[device.type] || '#d4b87a';
      ctx.fillText(label,x,y+4);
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
    if (e.rogueExile) exileSkull(ctx,ox+(e.x/TILE_SIZE)*sc,oy+(e.y/TILE_SIZE)*sc);
    else if (e.isBoss) { ctx.font = '18px Inter'; ctx.textAlign = 'center'; ctx.fillText('💀', ox+(e.x/TILE_SIZE)*sc, oy+(e.y/TILE_SIZE)*sc+6); }
    else if (e.overrealmRole === 'carrier' || e.overrealmRole === 'hunter' || e.overrealmRole === 'keeper') {
      ctx.font = 'bold 14px Inter'; ctx.textAlign = 'center';
      ctx.fillStyle = e.overrealmRole === 'carrier' ? '#60a5fa' : '#f472b6';
      ctx.fillText('◆', ox+(e.x/TILE_SIZE)*sc, oy+(e.y/TILE_SIZE)*sc+4);
    } else if (e.rarity==='rare' && runtime.explored[ty*runtime.mapW+tx]) {
      ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(ox+(e.x/TILE_SIZE)*sc, oy+(e.y/TILE_SIZE)*sc, 3.5, 0, Math.PI*2); ctx.fill();
    }
  });
  if (runtime.mode === 'map' && runtime.leagues) {
    ctx.font = '12px Inter'; ctx.textAlign = 'center';
    for (const { x, y, kind } of runtime.leagues.overrealm || []) {
      ctx.fillText(OVERREALM_MARKERS[kind].icon, ox+(x/TILE_SIZE)*sc, oy+(y/TILE_SIZE)*sc+4);
    }
    runtime.leagues.breaches.forEach(b => { if (b.state!=='done') ctx.fillText('🟣', ox+(b.x/TILE_SIZE)*sc, oy+(b.y/TILE_SIZE)*sc+4); });
    runtime.leagues.abysses.forEach(a => { if (a.state!=='done') ctx.fillText('🟢', ox+(a.headX/TILE_SIZE)*sc, oy+(a.headY/TILE_SIZE)*sc+4); });
    runtime.leagues.rituals.forEach(r => { if (r.state!=='done') ctx.fillText('🩸', ox+(r.x/TILE_SIZE)*sc, oy+(r.y/TILE_SIZE)*sc+4); });
    (runtime.leagues.legions || []).forEach(l => { if (l.state!=='done') ctx.fillText('⚔️', ox+(l.x/TILE_SIZE)*sc, oy+(l.y/TILE_SIZE)*sc+4); });
    (runtime.leagues.expeditions || []).forEach(ex => { if (ex.state!=='done') ctx.fillText('💣', ox+(ex.x/TILE_SIZE)*sc, oy+(ex.y/TILE_SIZE)*sc+4); });
    (runtime.leagues.afterlights || []).forEach(al => { if (al.state!=='done') ctx.fillText('🕯️', ox+((al.curX??al.x)/TILE_SIZE)*sc, oy+((al.curY??al.y)/TILE_SIZE)*sc+4); });
    const mist=runtime.leagues.delirium;
    if (mist && (mist.state==='dormant' || mist.mode==='arena')) ctx.fillText('💨',ox+mist.x/TILE_SIZE*sc,oy+mist.y/TILE_SIZE*sc+4);
    (runtime.leagues.outlaws || []).forEach(cv => {
      if (cv.state!=='done') ctx.fillText('🪙', ox+((cv.curX??cv.x)/TILE_SIZE)*sc, oy+((cv.curY??cv.y)/TILE_SIZE)*sc+4);
      (cv.chests || []).forEach(ch => { if (!ch.opened) ctx.fillText('💼', ox+(ch.x/TILE_SIZE)*sc, oy+(ch.y/TILE_SIZE)*sc+4); });
    });
  }
  if (runtime.mode === 'map') {
    ctx.font = 'bold 12px Inter'; ctx.textAlign = 'center';
    (runtime.shrines || []).forEach(sh => {
      if (sh.claimed) return;
      const sDef = SHRINES[sh.shrineId];
      ctx.fillStyle = sDef?.color || '#38bdf8';
      ctx.fillText(sDef?.icon || '⛩️', ox + (sh.x / TILE_SIZE) * sc, oy + (sh.y / TILE_SIZE) * sc + 4);
    });
    (runtime.strongboxes || []).forEach(box => {
      if (box.state === 'opened') return;
      ctx.fillStyle = box.state === 'ambush' ? '#ef4444' : (STRONGBOX_RARITY_META[box.rarity]?.color || '#facc15');
      ctx.fillText('📦', ox + (box.x / TILE_SIZE) * sc, oy + (box.y / TILE_SIZE) * sc + 4);
    });
  }
  if (runtime.inAbyssDepths && runtime.depthsState) {
    ctx.font = '13px Inter'; ctx.textAlign = 'center';
    [runtime.depthsState.entrancePortal, runtime.depthsState.exitPortal].filter(Boolean).forEach(pt => {
      ctx.fillText('🌀', ox+(pt.x/TILE_SIZE)*sc, oy+(pt.y/TILE_SIZE)*sc+4);
    });
  } else if (runtime.bossRealm) {
    ctx.font = '13px Inter'; ctx.textAlign = 'center';
    [runtime.bossRealm.entrancePortal, runtime.bossRealm.exitPortal].filter(Boolean).forEach(pt => {
      ctx.fillText('🌀', ox+(pt.x/TILE_SIZE)*sc, oy+(pt.y/TILE_SIZE)*sc+4);
    });
  }
  if (runtime.inOutlawVault && runtime.outlawVaultState) {
    ctx.font = '13px Inter'; ctx.textAlign = 'center';
    [runtime.outlawVaultState.entrancePortal, runtime.outlawVaultState.exitPortal].filter(Boolean).forEach(pt => {
      ctx.fillText('🏦', ox+(pt.x/TILE_SIZE)*sc, oy+(pt.y/TILE_SIZE)*sc+4);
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
  ctx.fillText(`Arrow Keys: Shift Center • +/-: Zoom (${Math.round(zoom * 100)}%) • 0 / Home: Reset • Tab: Close`, cw / 2, Math.max(24, ch - 126));
  ctx.restore();
}
