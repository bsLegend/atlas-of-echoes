import { drawTreeIcon } from '../assets/treeIcons';
import { passiveLabels } from './passiveLabels';
import { drawPointBadge, refundColor } from './treePreview';
import { MILESTONE_TEXT, nextMilestone, ascendancyPath, availablePoints, currentAscendancy, getTotalAscendancyPoints, optionsFor } from '../engine/ascendancy';
import type { SaveState } from '../types';

const radius = (type:string)=>type==='origin'?40:type==='major'?32:21;
export function findAnnexNode(x:number,y:number,state:SaveState) {
  return currentAscendancy(state)?.nodes.find(n=>Math.hypot(n.x-x,n.y-y)<=radius(n.type)+5);
}

export function strokePassiveEdge(ctx: CanvasRenderingContext2D, nA: any, nB: any): void {
  const arc = nA.wheel && nA.wheel===nB.wheel ? nA.wheel : null;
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

export function drawAnnex(c: CanvasRenderingContext2D, hover: any, search: string, state: SaveState, z:number,visible=true) {
  const def = currentAscendancy(state);
  const badge = document.getElementById('ascPoints');
  const nav = document.getElementById('ascNav');
  const supported = optionsFor(state.classId).length > 0;
  badge.hidden = nav.hidden = !supported;
  if (!supported) return;
  const unlocked = getTotalAscendancyPoints(state) > 0;
  const points = unlocked ? 'Ascendancy Points: ' + availablePoints(state) + ' / 8' : 'Unlocks at Trial 1 (Lv. 25)';
  badge.textContent = points;
  const next = nextMilestone(state);
  badge.title = getTotalAscendancyPoints(state) + ' earned. The counter shows unspent points.' + (next ? ' Next award: ' + MILESTONE_TEXT[next] + '.' : '');
  nav.classList.toggle('ascReady', unlocked && !def);
  if (!def || !visible) return;
  const ids = state.allocatedAscendancyNodes;
  const refund = ids.includes(hover?.id);
  const path = new Set(hover?.ascendancyId ? ascendancyPath(hover.id,refund,state):[]);
  const byId = new Map(def.nodes.map(n=>[n.id,n]));
  const labels = passiveLabels(c,z);
  const accent = refund || path.size>availablePoints(state) ? refundColor : '#38bdf8';
  const {e,f}=c.getTransform();
  const off = n=>n.x*z+e < -80 || n.x*z+e > c.canvas.width+80 || n.y*z+f < -80 || n.y*z+f > c.canvas.height+80;
  const xs=def.nodes.map(n=>n.x*z+e), ys=def.nodes.map(n=>n.y*z+f);
  if (Math.max(...xs)<-80 || Math.max(...ys)<-80 || Math.min(...xs)>c.canvas.width+80 || Math.min(...ys)>c.canvas.height+80) return;
  for (const n of def.nodes) for (const id of n.connections) {
    if (id<n.id) continue;
    const target=byId.get(id);
    const paid=ids.includes(n.id)&&ids.includes(id);
    c.strokeStyle=path.has(id)||path.has(n.id)?accent:paid?'#ffe19c':'#977953';
    c.lineWidth=paid?5:3;
    strokePassiveEdge(c,n,target);
  }
  for (const n of def.nodes) {
    if (off(n)) continue;
    const r=radius(n.type), owned=ids.includes(n.id);
    const match=!!search && (n.name+' '+n.description).toLowerCase().includes(search);
    const available=!owned && availablePoints(state)>0 && ascendancyPath(n.id,false,state).length===1;
    drawTreeIcon(c,n,r,owned,path.has(n.id)?accent:available?'#38bdf8':'',match,z);
    labels.node(n.x,n.y,r);
    if (n.type!=='small' || hover===n) labels.name(n,r,owned?'#ffe19c':'#ccd9ed',match,hover===n);
  }
  labels.draw();
  if (path.size) drawPointBadge(c,hover,radius(hover.type),path.size,availablePoints(state),refund);
}
