import { TILE_SIZE } from '../data/constants';
import { runtime } from '../state/store';

const floors = new Map<number, HTMLCanvasElement>();

// The same transparent inlay sits over the biome tiles in both renderers.
export function forgeInlay() {
  const count = runtime.forge.gates;
  if (floors.has(count)) return floors.get(count);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = runtime.mapW * TILE_SIZE;
  const c = canvas.getContext('2d');
  const mid = canvas.width / 2;
  c.translate(mid, mid);
  function ring(radius: number, width: number, color: string) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.arc(0, 0, radius, 0, Math.PI * 2);
    c.stroke();
  }
  c.fillStyle = '#160e18aa';
  c.beginPath();
  c.arc(0, 0, 395, 0, Math.PI * 2);
  c.fill();
  for (const r of [80, 264, 390]) {
    ring(r, 10, '#100d15');
    ring(r, 2, '#c68646');
    ring(r - 8, 1, '#facc7988');
  }
  for (let i = 0; i < 48; i++) {
    c.rotate(Math.PI / 24);
    c.fillStyle = '#d4b87a';
    c.fillRect(250, -1, i % 4 ? 4 : 12, 2);
  }
  for (const gate of runtime.props) {
    if (gate.type !== 'brazier') continue;
    const lit = gate.seed < count;
    c.save();
    c.rotate(Math.atan2(gate.y - mid, gate.x - mid));
    c.shadowColor = '#ff5700';
    c.shadowBlur = lit ? 12 : 0;
    c.fillStyle = lit ? '#fa8b36' : '#514653';
    for (const y of [-7, 7]) c.fillRect(90, y, 208, 2);
    c.translate(Math.hypot(gate.x - mid, gate.y - mid), 0);
    ring(36, 7, '#100d15');
    ring(36, 3, lit ? '#ffb558' : '#675958');
    if (lit) {
      ring(28, 2, '#fe6921');
      c.rotate(Math.PI / 4);
      c.strokeRect(-20, -20, 40, 40);
    }
    c.restore();
  }
  floors.set(count, canvas);
  return canvas;
}
