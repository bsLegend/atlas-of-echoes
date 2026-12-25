import { uniqueDropStyle } from './uniqueStyle';
import { simulation } from '../engine/clock';
import { floorPlan, planArea, stationColors } from './sanctuary';
import { TILE_SIZE } from '../data/constants';

import { CURRENCIES } from '../data/currencies';
import { dropTier } from '../data/lootTiers';
import { drawLeagueBadge, type LeagueArt } from './leagueArt';
import { ATLAS_LEAGUE_META } from '../data/atlasTree';
import { courtPedestals } from '../data/arcana';
import { arcanaChestIcon } from './arcanaChest';

import { drawEventBadge } from './eventArt';

import { passesLootFilter } from '../engine/loot';
import { deepEchoPings } from '../engine/leagues/deepEchoNodes';
import { campaignPings } from '../engine/campaign/encounter';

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
  exalted:          { shape:'circle', color:'#fb7185', r:4.5 },
  vaal:             { shape:'circle', color:'#f87171', r:4.5 },
  energy_core: { shape:'circle', color:'#60a5fa', r:4.2 },
  chaos:            { shape:'circle', color:'#facc15', r:3.8 },
  abyss_eye:        { shape:'circle', color:'#4ade80', r:3.8 },
  abyss_bone:       { shape:'circle', color:'#a3e635', r:4.0 },
  ancient_bone:     { shape:'star',   color:'#bef264', r:6 },
  abyss_omen:       { shape:'circle', color:'#34d399', r:4.5 },
  breach_splinter:  { shape:'circle', color:'#c084fc', r:3.6 },
  legion_splinter:  { shape:'circle', color:'#f59e0b', r:3.8 },
  expedition_artifact: { shape:'circle', color:'#38bdf8', r:4.0 },
  expedition_coin:     { shape:'circle', color:'#67e8f9', r:4.6 },
  regal:            { shape:'circle', color:'#a5b4fc', r:3.2 },
  alchemy:          { shape:'circle', color:'#fb923c', r:3.2 },
  scouring:         { shape:'circle', color:'#cbd5e1', r:3.2 },
  transmute:        { shape:'circle', color:'#93c5fd', r:3.0 },
  augmentation:     { shape:'circle', color:'#93c5fd', r:3.0 },
  alteration:       { shape:'circle', color:'#7dd3fc', r:3.0 },
  essence:          { shape:'circle', color:'#f0abfc', r:4.0 }
};

export function getMinimapLootMarker(l) {
  if (!l || !passesLootFilter(l)) return null;
  if ((l.kind === 'card' || l.kind === 'gem' || l.kind === 'inverse' || l.kind === 'deepecho' || l.kind === 'map')) return { shape:'star', color:l.color, r:5 };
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
      const ut = uniqueDropStyle(it).id;
      if (ut <= 1) return { shape:'star', color: ut === 0 ? '#fde047' : '#fb923c', r:6 };
      return { shape:'circle', color:'#f97316', r:4.4 };
    }
    const lt = dropTier(it);
    if (it.rarity === 'rare') {
      if (lt === 5) return { shape:'star', color:'#f43f5e', r:6 };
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

function skullBadge(c:CanvasRenderingContext2D,x:number,y:number,boss=false) {
  c.save(); c.translate(x,y);
  if(boss) c.scale(1.35,1.35);
  c.fillStyle = boss ? '#9a3412' : '#be123c';
  c.strokeStyle = '#fcd34d';
  c.lineWidth = 1.5;
  c.beginPath(); c.arc(0,0,7,0,Math.PI*2); c.fill(); c.stroke();
  c.font = 'bold 12px AtlasSigils, "Segoe UI Symbol", sans-serif';
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#fef3c7'; c.fillText('\uE109',0,0);
  c.restore();
}

// The minimap owns its canvas. Retain its pixels between simulation ticks
// instead of rescanning explored terrain, enemies and drops at monitor Hz.
let lastTick = -1, lastZoom = 0;
let lastGrid: typeof runtime.grid;
export function renderMinimap() {
  if (lastTick === simulation.tick && lastGrid === runtime.grid && lastZoom === runtime.minimapZoom) return;
  lastTick = simulation.tick;
  lastGrid = runtime.grid;
  lastZoom = runtime.minimapZoom;
  const mw = miniCanvas.width, mh = miniCanvas.height;
  miniCtx.fillStyle = '#06080e'; miniCtx.fillRect(0, 0, mw, mh);
  if (!runtime.grid || !runtime.explored || !runtime.mapW || !runtime.mapH) return;
  const zoom = runtime.minimapZoom || 1;
  const home = runtime.mode === 'hideout';
  const sc = (mw / (home ? planArea.width / TILE_SIZE : runtime.mapW)) * zoom;
  const mapPxW = runtime.mapW * sc;
  const mapPxH = runtime.mapH * sc;
  const ptx = runtime.player.x / TILE_SIZE;
  const pty = runtime.player.y / TILE_SIZE;
  // The hideout reaches past its tiles, so its painted plan is centred instead.
  const ox = home ? mw / 2 - (zoom > 1 ? ptx : (planArea.x + planArea.width / 2) / TILE_SIZE) * sc : mapPxW <= mw ? (mw - mapPxW) / 2 : Math.min(0, Math.max(mw - mapPxW, mw / 2 - ptx * sc));
  const oy = home ? mh / 2 - (zoom > 1 ? pty : (planArea.y + planArea.height / 2) / TILE_SIZE) * sc : mapPxH <= mh ? (mh - mapPxH) / 2 : Math.min(0, Math.max(mh - mapPxH, mh / 2 - pty * sc));
  const toMx = (wx: number) => ox + (wx / TILE_SIZE) * sc;
  const toMy = (wy: number) => oy + (wy / TILE_SIZE) * sc;
  const inBounds = (mx: number, my: number) => mx >= -8 && mx <= mw + 8 && my >= -8 && my <= mh + 8;

  if (home) {
    miniCtx.globalAlpha = .7;
    miniCtx.drawImage(floorPlan(), toMx(planArea.x), toMy(planArea.y), planArea.width / TILE_SIZE * sc, planArea.height / TILE_SIZE * sc);
    miniCtx.globalAlpha = 1;
  } else if (zoom < 1) {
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
  if (!home) for (let y = startY; y <= endY; y += step) {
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
    miniCtx.font = 'bold 9px AtlasSigils, Inter'; miniCtx.textAlign = 'center';
    miniStars.forEach(s => { miniCtx.fillStyle = s.color; miniCtx.fillText('★', s.x, s.y + 3); });
    miniCtx.restore();
  }
  runtime.enemies.forEach(e => {
    if (e.rogueExile || e.isBoss || e.rarity==='rare') {
      const ex = toMx(e.x), ey = toMy(e.y);
      if (!inBounds(ex, ey)) return;
      if (e.rogueExile) return skullBadge(miniCtx,ex,ey);
      if (e.isBoss) return skullBadge(miniCtx,ex,ey,true);
      if (e.overrealmRole === 'hunter') {
        miniCtx.fillStyle = '#f472b6';
        miniCtx.font = 'bold 11px AtlasSigils, Inter'; miniCtx.textAlign = 'center';
        miniCtx.fillText('◆', ex, ey + 3);
        return;
      }
      miniCtx.fillStyle = e.isBoss || e.overrealmRole === 'keeper' ? '#ef4444' : '#facc15';
      miniCtx.fillRect(ex-1.5, ey-1.5, e.isBoss?5:3, e.isBoss?5:3);
    }
  });
  if (runtime.mode === 'map' && runtime.leagues) {
    drawLeagueMarkers(miniCtx, toMx, toMy, 17, inBounds);
  }
  if (runtime.mode === 'map') {
    (runtime.shrines || []).forEach(sh => {
      if (sh.claimed) return;
      const sx = toMx(sh.x), sy = toMy(sh.y);
      if (!inBounds(sx, sy)) return;
      drawEventBadge(miniCtx,sh.shrineId,sx,sy,17);
    });
    (runtime.strongboxes || []).forEach(box => {
      if (box.state === 'opened') return;
      const bx = toMx(box.x), by = toMy(box.y);
      if (!inBounds(bx, by)) return;
      drawEventBadge(miniCtx,box.boxType,bx,by,17,box);
    });
  }
  if (runtime.inAbyssDepths && runtime.depthsState) {
    [runtime.depthsState.entrancePortal, runtime.depthsState.exitPortal].filter(Boolean).forEach(pt => {
      const mx = toMx(pt.x), my = toMy(pt.y);
      if (!inBounds(mx, my)) return;
      miniCtx.fillStyle = '#22d3ee';
      miniCtx.font = '12px AtlasSigils'; miniCtx.textAlign = 'center';
      miniCtx.fillText('\uE10A',mx,my+4);
    });
  } else if (runtime.bossRealm) {
    [runtime.bossRealm.entrancePortal, runtime.bossRealm.exitPortal].filter(Boolean).forEach(pt => {
      const mx = toMx(pt.x), my = toMy(pt.y);
      if (!inBounds(mx, my)) return;
      miniCtx.fillStyle = runtime.bossRealm.color || '#c084fc';
      miniCtx.font = '12px AtlasSigils'; miniCtx.textAlign = 'center';
      miniCtx.fillText('\uE10A',mx,my+4);
    });
  }
  if (runtime.inOutlawVault && runtime.outlawVaultState) {
    [runtime.outlawVaultState.entrancePortal, runtime.outlawVaultState.exitPortal].filter(Boolean).forEach(pt => {
      const mx = toMx(pt.x), my = toMy(pt.y);
      if (!inBounds(mx, my)) return;
      miniCtx.fillStyle = '#fbbf24';
      miniCtx.font = '12px AtlasSigils'; miniCtx.textAlign = 'center';
      miniCtx.fillText('\uE10A',mx,my+4);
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
  drawEchoPings(miniCtx, toMx, toMy, 5, 5, mw - 5, mh - 5);
  miniCtx.fillStyle = '#38bdf8';
  miniCtx.fillRect(toMx(runtime.player.x)-2, toMy(runtime.player.y)-2, 4, 4);

  if (Math.abs(zoom - 1) > 0.01) {
    const label = `${Math.round(zoom * 100)}%`;
    miniCtx.save();
    miniCtx.font = 'bold 9px AtlasSigils, monospace';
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
  ctx.globalAlpha *= runtime.minimapOpacity ?? 1;
  if (runtime.mode === 'hideout') {
    ctx.globalAlpha *= .6;
    ctx.drawImage(floorPlan(), ox + planArea.x / TILE_SIZE * sc, oy + planArea.y / TILE_SIZE * sc, planArea.width / TILE_SIZE * sc, planArea.height / TILE_SIZE * sc);
    ctx.globalAlpha /= .6;
  } else for (let y=0; y<runtime.mapH; y++) {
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
    ctx.font = 'bold 14px AtlasSigils, Inter'; ctx.textAlign = 'center';
    tabStars.forEach(s => {
      ctx.fillStyle = 'rgba(0,0,0,0.85)'; ctx.fillText('★', s.x + 1, s.y + 5);
      ctx.fillStyle = s.color; ctx.fillText('★', s.x, s.y + 4);
    });
  }
  runtime.enemies.forEach(e => {
    const tx = Math.floor(e.x/TILE_SIZE), ty = Math.floor(e.y/TILE_SIZE);
    if (e.rogueExile) skullBadge(ctx,ox+(e.x/TILE_SIZE)*sc,oy+(e.y/TILE_SIZE)*sc);
    else if (e.isBoss) skullBadge(ctx,ox+(e.x/TILE_SIZE)*sc,oy+(e.y/TILE_SIZE)*sc,true);
    else if (e.overrealmRole === 'hunter' || e.overrealmRole === 'keeper') {
      ctx.font = 'bold 14px AtlasSigils, Inter'; ctx.textAlign = 'center';
      ctx.fillStyle = '#f472b6';
      ctx.fillText('◆', ox+(e.x/TILE_SIZE)*sc, oy+(e.y/TILE_SIZE)*sc+4);
    } else if (e.rarity==='rare' && runtime.explored[ty*runtime.mapW+tx]) {
      ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(ox+(e.x/TILE_SIZE)*sc, oy+(e.y/TILE_SIZE)*sc, 3.5, 0, Math.PI*2); ctx.fill();
    }
  });
  if (runtime.mode === 'map' && runtime.leagues) {
    drawLeagueMarkers(ctx, x => ox + x/TILE_SIZE*sc, y => oy + y/TILE_SIZE*sc, 28);
    drawEchoPings(ctx, x => ox + x/TILE_SIZE*sc, y => oy + y/TILE_SIZE*sc, 12, 12, canvas.width - 12, canvas.height - 12);
  }
  if (runtime.mode === 'map') {
    ctx.font = 'bold 12px AtlasSigils, Inter'; ctx.textAlign = 'center';
    (runtime.shrines || []).forEach(sh => {
      if (sh.claimed) return;
      drawEventBadge(ctx,sh.shrineId,ox + sh.x/TILE_SIZE*sc,oy + sh.y/TILE_SIZE*sc,28);
    });
    (runtime.strongboxes || []).forEach(box => {
      if (box.state === 'opened') return;
      drawEventBadge(ctx,box.boxType,ox + box.x/TILE_SIZE*sc,oy + box.y/TILE_SIZE*sc,28,box);
    });
  }
  if (runtime.inAbyssDepths && runtime.depthsState) {
    ctx.fillStyle = '#38bdf8'; ctx.font = '15px AtlasSigils'; ctx.textAlign = 'center';
    [runtime.depthsState.entrancePortal, runtime.depthsState.exitPortal].filter(Boolean).forEach(pt => {
      ctx.fillText('\uE10A', ox+(pt.x/TILE_SIZE)*sc, oy+(pt.y/TILE_SIZE)*sc+4);
    });
  } else if (runtime.bossRealm) {
    ctx.fillStyle = runtime.bossRealm.color || '#c084fc'; ctx.font = '15px AtlasSigils'; ctx.textAlign = 'center';
    [runtime.bossRealm.entrancePortal, runtime.bossRealm.exitPortal].filter(Boolean).forEach(pt => {
      ctx.fillText('\uE10A', ox+(pt.x/TILE_SIZE)*sc, oy+(pt.y/TILE_SIZE)*sc+4);
    });
  }
  if (runtime.inOutlawVault && runtime.outlawVaultState) {
    ctx.fillStyle = '#fbbf24'; ctx.font = '15px AtlasSigils'; ctx.textAlign = 'center';
    [runtime.outlawVaultState.entrancePortal, runtime.outlawVaultState.exitPortal].filter(Boolean).forEach(pt => {
      ctx.fillText('\uE10A', ox+(pt.x/TILE_SIZE)*sc, oy+(pt.y/TILE_SIZE)*sc+4);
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

  ctx.font = '600 11px AtlasSigils, Inter'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(226,232,240,0.78)';
  ctx.fillText(`Arrow Keys: Shift Center • +/-: Zoom (${Math.round(zoom * 100)}%) • 0 / Home: Reset • Tab: Close`, cw / 2, Math.max(24, ch - 126));
  ctx.restore();
}

/** Rings around the current objectives. Beyond the rim they turn into arrows. */
function drawEchoPings(c: CanvasRenderingContext2D, mapX: (x: number) => number, mapY: (y: number) => number,
  left: number, top: number, right: number, bottom: number) {
  const pings: ReturnType<typeof deepEchoPings> = runtime.deepEcho ? deepEchoPings() : campaignPings();
  if (!pings.length) return;
  c.save();
  const beat = (simulation.time * 1.2) % 1;
  for (const ping of pings) {
    const x = mapX(ping.x), y = mapY(ping.y);
    const ex = Math.min(right, Math.max(left, x)), ey = Math.min(bottom, Math.max(top, y));
    c.fillStyle = c.strokeStyle = ping.color;
    if (ping.skull) {
      // Skulls stay at the rim until their target comes into range.
      skullBadge(c, ex, ey);
      continue;
    }
    if (ex === x && ey === y) {
      c.globalAlpha = 1 - beat;
      c.lineWidth = 1.6;
      c.beginPath(); c.arc(x, y, 6 + 8 * beat, 0, 2 * Math.PI); c.stroke();
      c.globalAlpha = 1;
      continue;
    }
    c.save();
    c.translate(ex, ey);
    c.rotate(Math.atan2(y - ey, x - ex));
    c.beginPath(); c.moveTo(4, 0); c.lineTo(-5, 5); c.lineTo(-5, -5); c.fill();
    c.restore();
  }
  c.restore();
}

function drawLeagueMarkers(
  target: CanvasRenderingContext2D, mapX: (x: number) => number, mapY: (y: number) => number,
  size: number, visible?: (x: number, y: number) => boolean
) {
  const drawMarker = (wx: number, wy: number, id: LeagueArt | 'clock' | 'chest') => {
    const x = mapX(wx), y = mapY(wy);
    if (visible && !visible(x, y)) return;
    if (id === 'clock' || id === 'chest') {
      target.fillText(id === 'clock' ? '\uE123' : '\uE112', x, y);
    } else if (!drawLeagueBadge(target, id, x, y, size)) {
      target.fillText(ATLAS_LEAGUE_META[id].icon, x, y);
    }
  };
  target.save();
  target.font = size === 17 ? '10px AtlasSigils, Inter' : '14px AtlasSigils, Inter';
  target.textAlign = 'center';
  target.textBaseline = 'middle';
  const marker = runtime.mirage || runtime.leagues.mirage;
  for (const t of runtime.leagues.arcana?.trials || []) if (!t.done) {
    const x=mapX(t.x), y=mapY(t.y);
    if (visible && !visible(x,y)) continue;
    drawLeagueBadge(target,'arcana',x,y,size);
  }
  const arena=runtime.leagues.arcana?.arena;
  if (arena) {
    const iconSize=Math.round(size*.95);
    arena.chests.forEach((tier,i)=>{
      if (i<arena.index+Number(arena.phase==='reward')) return;
      const slot=courtPedestals[i];
      if (!slot) return;
      const x=mapX(arena.x+slot.x), y=mapY(arena.y+slot.z);
      if (visible && !visible(x,y)) return;
      target.drawImage(arcanaChestIcon(tier),x-iconSize/2,y-iconSize/2,iconSize,iconSize);
    });
    for (const reward of arena.rewards) {
      const x=mapX(reward.x), y=mapY(reward.y), rSize=Math.round(size*1.25);
      if (!visible || visible(x,y)) target.drawImage(arcanaChestIcon(arena.chests[arena.index]??0),x-rSize/2,y-rSize/2,rSize,rSize);
    }
  }
  if (marker) drawMarker(marker.x, marker.y, runtime.mirage?.guards.size ? 'djinn' : 'mirage');
  if (runtime.mirage) {
    target.fillStyle = '#67e8f9';
    for (const guard of runtime.mirage.guards) {
      const x = mapX(guard.x), y = mapY(guard.y);
      if (!visible || visible(x,y)) target.fillRect(x-2,y-2,4,4);
    }
  }
  for (const { x, y, kind } of runtime.leagues.overrealm || []) {
    drawMarker(x, y, kind === 'clock' ? 'clock' : 'overrealm');
  }
  runtime.leagues.breaches.forEach(b => { if (b.state!=='done') drawMarker(b.x, b.y, 'breach'); });
  runtime.leagues.abysses.forEach(a => { if (a.state!=='done') drawMarker(a.headX, a.headY, 'abyss'); });
  runtime.leagues.rituals.forEach(r => { if (r.state!=='done') drawMarker(r.x, r.y, 'ritual'); });
  (runtime.leagues.legions || []).forEach(l => { if (l.state!=='done') drawMarker(l.x, l.y, 'legion'); });
  (runtime.leagues.expeditions || []).forEach(ex => { if (ex.state!=='done') drawMarker(ex.x, ex.y, 'expedition'); });
  (runtime.leagues.afterlights || []).forEach(al => { if (al.state!=='done') drawMarker(al.curX??al.x, al.curY??al.y, 'afterlight'); });
  const mist=runtime.leagues.delirium;
  if (mist && (mist.state==='dormant' || mist.mode==='arena')) drawMarker(mist.x,mist.y,'delirium');
  (runtime.leagues.outlaws || []).forEach(cv => {
    if (cv.state!=='done') drawMarker(cv.curX??cv.x, cv.curY??cv.y, 'outlaw');
    (cv.chests || []).forEach(ch => { if (!ch.opened) drawMarker(ch.x, ch.y, 'chest'); });
  });
  target.restore();
}
