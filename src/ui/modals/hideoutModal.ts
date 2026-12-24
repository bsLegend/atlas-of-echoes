import { border, center, createLayout, extent, placementError, radius, type Device, type Position } from '../../data/hideout';
import { Engine3D } from '../../render/engine3d';
import { floorPlan, planArea, stationColors } from '../../render/sanctuary';
import { SpriteBank } from '../../render/sprites';
import { saveGame } from '../../state/save';
import { runtime, state } from '../../state/store';

let canvas: HTMLCanvasElement;
let draft: Device[];
let selected: Device | undefined;
let drag: { start: Position, offset: Position, moved: boolean } | undefined;

function name(device: Device) {
  return device.label?.split(' [')[0] ?? 'Brazier ' + (draft.filter(d => d.type === 'brazier').indexOf(device)+1);
}

function draw(preview?: Position, error = '') {
  const g = canvas.getContext('2d')!;
  g.setTransform(1,0,0,1,-border,-border);
  g.fillStyle = '#0b1220';
  g.fillRect(border,border,extent,extent);
  g.drawImage(floorPlan(),planArea.x,planArea.y);
  g.font = 'bold 22px Inter';
  g.textAlign = 'center';
  g.fillStyle = '#040714';
  g.fillRect(center-42,center-16,84,32);
  g.fillStyle = '#ffefc0';
  g.fillText('Spawn',center,center+8);
  for (const device of draft) {
    const active = device === selected;
    const {x,y} = active && preview ? preview : device;
    const r = radius(device.type);
    g.beginPath();
    g.arc(x,y,r+4,0,Math.PI*2);
    g.fillStyle = '#040714cc';
    g.fill();
    g.strokeStyle = active ? (error ? '#fb7185' : '#67e8f9') : stationColors[device.type] || device.color;
    g.lineWidth = active ? 6 : 3;
    g.stroke();
    const sprite = SpriteBank.getProp(device.type, device.color);
    g.drawImage(sprite,x-r,y-r,2*r,2*r);
  }
  const hint = document.getElementById('hideoutHint');
  hint.textContent = error || (selected ? name(selected) + ' selected' : 'Select a device to move it.');
  hint.style.color = error ? '#fda4af' : '';
}

export function selectDevice(id: string) {
  selected = draft.find(d => d.id === id);
  for (const button of document.querySelectorAll<HTMLElement>('#hideoutList button')) {
    button.setAttribute('aria-pressed',String(button.dataset.arg === id));
  }
  draw();
}

function loadDraft(layout: Device[]) {
  draft = layout;
  drag = undefined;
  const list = document.getElementById('hideoutList');
  list.replaceChildren(...draft.map(device => {
    const button = document.createElement('button');
    button.className = 'arpg-btn';
    button.dataset.action = 'hideout-select';
    button.dataset.arg = device.id;
    button.style.borderLeft = '3px solid ' + (stationColors[device.type] || device.color);
    button.textContent = name(device);
    return button;
  }));
  selectDevice('');
}

export function openHideoutEditor() {
  loadDraft(createLayout(state.hideoutLayout));
  document.querySelector<HTMLButtonElement>('#hideoutList button')?.focus();
}

export function resetLayout() {
  loadDraft(createLayout());
}

export function applyLayout() {
  if (runtime.mode !== 'hideout' || runtime.modalOpen !== 'hideout') return false;
  const previous = state.hideoutLayout;
  state.hideoutLayout = Object.fromEntries(draft.map(({id,x,y}) => [id,{x,y}]));
  if (!saveGame()) {
    state.hideoutLayout = previous;
    draw(undefined,'Save failed. Check browser storage and other tabs.');
    return false;
  }
  runtime.props = draft;
  runtime.chunks.clear();
  if (Engine3D.active) Engine3D.rebuildLevel();
  return true;
}

function position(e: PointerEvent): Position {
  const rect = canvas.getBoundingClientRect();
  return {
    x: border + Math.round((e.clientX-rect.left)*extent/rect.width),
    y: border + Math.round((e.clientY-rect.top)*extent/rect.height)
  };
}

function place(point: Position) {
  if (!selected) return;
  const error = placementError(draft,selected,point);
  if (!error) Object.assign(selected,point);
  draw(undefined,error);
}

export function initHideoutEditor() {
  canvas = document.getElementById('hideoutPlan') as HTMLCanvasElement;
  canvas.width = canvas.height = extent;
  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    const start = position(e);
    const hit = draft.find(d => Math.hypot(d.x-start.x,d.y-start.y) <= radius(d.type)+6);
    if (!hit) { place(start); return; }
    selectDevice(hit.id);
    canvas.setPointerCapture(e.pointerId);
    drag = { start, offset:{ x:hit.x-start.x, y:hit.y-start.y }, moved:false };
  });
  canvas.addEventListener('pointermove', e => {
    if (!e.isPrimary || !drag || !selected) return;
    const p = position(e);
    if (!drag.moved && Math.hypot(p.x-drag.start.x,p.y-drag.start.y) < 6) return;
    drag.moved = true;
    const point = {x:p.x+drag.offset.x, y:p.y+drag.offset.y};
    draw(point,placementError(draft,selected,point));
  });
  canvas.addEventListener('pointerup', e => {
    if (!e.isPrimary || !drag) return;
    const p = position(e);
    if (drag.moved) place({x:p.x+drag.offset.x,y:p.y+drag.offset.y});
    drag = undefined;
  });
  canvas.addEventListener('lostpointercapture', () => {
    if (drag) { drag = undefined; draw(); }
  });
}
