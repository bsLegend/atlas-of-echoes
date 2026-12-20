import { PASSIVE_NODES } from '../data/passiveTree';
import { drawPointBadge, refundColor } from './treePreview';
import { ascendancyPath, availablePoints, currentAscendancy, getTotalAscendancyPoints, optionsFor } from '../engine/ascendancy';
import type { SaveState } from '../types';
import { runtime } from '../state/store';
import { crests } from './ascendancyModal';

export const annexX = Math.max(...PASSIVE_NODES.map(n => n.x)) + 600;
const gold = '#ffdb88';
const choose = { id:'choose', type:'action', name:'Choose Ascendancy', ascendancyId:null };
const respec = { id:'switch', type:'action', name:'Switch Ascendancy (5 Chaos Orbs)', ascendancyId:null };
const radius = (type: string) => type === 'origin' ? 28 : type === 'major' ? 22 : 14;

export function findAnnexNode(wx: number, y: number, state: SaveState) {
  const x = wx - annexX;
  if (Math.abs(x) > 310 || !getTotalAscendancyPoints(state.level) || !optionsFor(state.classId).length) return;
  const def = currentAscendancy(state);
  if (!def) return Math.abs(x) <= 136 && Math.abs(y) < 20 ? choose : null;
  if (runtime.mode === 'hideout' && Math.abs(x) <= 136 && Math.abs(y-224) < 19) return respec;
  return def.nodes.find(n => Math.hypot(n.x-x,n.y-y) <= radius(n.type)+5);
}

export function drawAnnex(c: CanvasRenderingContext2D, hover: any, search: string, state: SaveState) {
  const def = currentAscendancy(state);
  const badge = document.getElementById('ascPoints');
  const nav = document.getElementById('ascNav');
  const supported = optionsFor(state.classId).length > 0;
  badge.hidden = nav.hidden = !supported;
  if (!supported) return;
  const unlocked = getTotalAscendancyPoints(state.level) > 0;
  const points = unlocked ? 'Ascendancy Points: ' + availablePoints(state) + ' / 8' : 'Unlocks at Lv. 25';
  badge.textContent = points;
  badge.title = getTotalAscendancyPoints(state.level) + ' earned. The counter shows unspent points.';
  nav.classList.toggle('ascReady', unlocked && !def);
  const color = def?.themeColor ?? gold;
  c.save();
  c.translate(annexX,0);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const ring = (r: number, stroke: string, width = 1) => {
    c.beginPath(); c.arc(0,0,r,0,Math.PI*2);
    c.strokeStyle = stroke; c.lineWidth = width; c.stroke();
  };
  const label = (text: string, y: number, size: number, tint = gold) => {
    c.fillStyle = tint; c.font = 'bold ' + size + 'px AtlasSigils, Georgia, serif'; c.fillText(text,0,y);
  };
  const button = (action: typeof choose, y: number) => {
    c.fillStyle = action === hover ? '#583d19' : '#261e16';
    c.fillRect(-136,y-18,272,36);
    c.strokeStyle = gold; c.lineWidth = 1; c.strokeRect(-136,y-18,272,36);
    label(action.name,y,15);
  };
  const grad = c.createRadialGradient(0,0,8,0,0,312);
  grad.addColorStop(0,color+'42'); grad.addColorStop(.63,'#0c101c'); grad.addColorStop(1,color+'28');
  ring(312,color,3); c.fillStyle = grad; c.fill();
  ring(298,color,1.5); ring(292,color+'65'); ring(128,color+'33'); ring(256,color+'33');
  c.save();
  for (let i=0;i<96;i++) {
    c.rotate(Math.PI/48);
    c.fillStyle = i%4 ? color+'85' : gold;
    const r = i%4 ? 1.5 : 4;
    c.beginPath(); c.moveTo(-r,305); c.lineTo(0,305-r*1.6); c.lineTo(r,305); c.lineTo(0,305+r*1.6); c.fill();
  }
  c.restore();
  label(def?.name ?? 'Ascendancy',-238,25,color);
  label(def?.title ?? 'Choose your path',-208,15,'#efe6d5');
  c.fillStyle = '#211b13'; c.fillRect(-105,-183,210,29);
  c.strokeStyle = gold+'88'; c.strokeRect(-105,-183,210,29); label(points,-168,15);
  if (!def && unlocked) button(choose,0);
  if (def && runtime.mode === 'hideout') button(respec,224);
  const ids = state.allocatedAscendancyNodes;
  const refund = hover && ids.includes(hover.id);
  const path = new Set(hover?.ascendancyId ? ascendancyPath(hover.id, refund, state) : []);
  const available = availablePoints(state);
  const affordable = path.size <= available;
  const pathColor = refund ? refundColor : affordable ? '#22d3ee' : '#fb7185';
  for (const n of def?.nodes ?? []) {
    if (!n.tier) continue;
    const parent = def.nodes.find(p => p.id === n.connections[0]);
    c.save();
    c.strokeStyle = ids.includes(n.id) ? gold : color+'60';
    c.lineWidth = 4;
    if (path.has(n.id)) {
      c.lineWidth = 5;
      c.strokeStyle = refund ? '#fb7185' : pathColor;
      c.shadowColor = c.strokeStyle;
      c.shadowBlur = 7;
      if (!refund && !affordable) c.setLineDash([8,6]);
    }
    c.beginPath(); c.moveTo(parent.x,parent.y); c.lineTo(n.x,n.y); c.stroke();
    c.restore();
  }
  for (const n of def?.nodes ?? []) {
    const owned = ids.includes(n.id), next = ids.includes(n.connections[0]) && available > 0;
    const inPath = path.has(n.id);
    const lit = hover === n || (search && (n.name+' '+n.description).toLowerCase().includes(search));
    const r = radius(n.type);
    c.save(); c.translate(n.x,n.y);
    const edge = inPath ? pathColor : lit ? '#ffffff' : owned ? gold : next ? color : '#777d90';
    if (inPath || owned || lit) { c.shadowBlur = 16; c.shadowColor = inPath ? pathColor : color; }
    c.fillStyle = inPath ? (refund ? '#be123c' : affordable ? '#164e63' : '#4c0519') : owned ? color : '#101321';
    if (n.tier) {
      ring(r,edge,3); c.fill(); ring(r-4,edge);
      if (n.type === 'major') ring(r+4,edge);
    } else {
      c.save(); c.rotate(Math.PI/4); c.strokeStyle = gold; c.lineWidth = 3;
      c.fillRect(-20,-20,40,40); c.strokeRect(-20,-20,40,40); c.restore();
    }
    c.shadowBlur = 0;
    label(!n.tier ? crests[def.id] : n.type === 'small' ? '✦' : n.tier === 2 ? 'Ⅰ' : 'Ⅱ',1,n.type === 'small'?12:21,owned && !inPath ? '#100e18' : edge);
    if (n.type === 'major') {
      c.textAlign = n.x > 0 ? 'left' : 'right';
      c.font = 'bold 14px AtlasSigils, Georgia, serif';
      const w = Math.min(154,c.measureText(n.name).width);
      const x = Math.sign(n.x)*34;
      c.fillStyle = '#090d18';
      c.strokeStyle = owned ? gold : color+'66';
      c.lineWidth = 1;
      c.beginPath(); c.roundRect(x-(n.x>0 ? 6 : w+6),-12,w+12,24,4); c.fill(); c.stroke();
      c.fillStyle = owned ? gold : '#e1deee';
      c.fillText(n.name,x,0,w);
    }
    c.restore();
  }
  if (path.size) drawPointBadge(c, hover, radius(hover.type), path.size, available, refund);
  c.restore();
}
