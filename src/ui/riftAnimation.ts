// The map device panel cracks, bursts into the hideout sky and leaves a rift behind.
import { SECRET_REALM_BOSSES, SECRET_REALM_COLOR, SECRET_REALM_LOOT, GLASSWAKE } from '../data/secretRealm';
import { audio } from '../render/audio';
import { state } from '../state/store';

type Point = [number, number];
const { PI, sin, cos, hypot, random } = Math;
const CRACK = 1150, BURST = 2300, ENTER = 700;

/** Voronoi cells of seeds that crowd around the impact. Together they tile the panel. */
export function shatter(w: number, h: number, x: number, y: number, rand = random): Point[][] {
  const seeds: Point[] = [[x, y]];
  for (const [ring, count] of [[.13, 5], [.3, 8], [.54, 10], [.85, 9]]) {
    for (let i = 0; i < count; i++) {
      const a = (i + rand() * .7) / count * 2 * PI + ring * 9, r = ring * (.85 + rand() * .3) * w * .62;
      const seed: Point = [x + r * cos(a), y + r * sin(a)];
      if (seed[0] > 0 && seed[1] > 0 && seed[0] < w && seed[1] < h) seeds.push(seed);
    }
  }
  return seeds.map(s => {
    let cell: Point[] = [[0, 0], [w, 0], [w, h], [0, h]];
    for (const o of seeds) {
      if (o === s) continue;
      // Keep the side of the bisector that is closer to this seed.
      const side = ([px, py]: Point) => (px - (s[0] + o[0]) / 2) * (o[0] - s[0]) + (py - (s[1] + o[1]) / 2) * (o[1] - s[1]);
      const cut: Point[] = [];
      cell.forEach((p, i) => {
        const q = cell[(i + 1) % cell.length], a = side(p), b = side(q);
        if (a <= 0) cut.push(p);
        if (a * b < 0) cut.push([p[0] + (q[0] - p[0]) * a / (a - b), p[1] + (q[1] - p[1]) * a / (a - b)]);
      });
      cell = cut;
    }
    return cell;
  }).filter(cell => cell.length > 2);
}

const middle = (cell: Point[]): Point => [0, 1].map(k => cell.reduce((sum, p) => sum + p[k], 0) / cell.length) as Point;

let stage: HTMLElement | null = null;
let timers: number[] = [], frame = 0;
const later = (ms: number, run: () => void) => timers.push(window.setTimeout(run, ms));

export function clearRift() {
  if (!stage) return;
  timers.forEach(clearTimeout);
  timers = [];
  cancelAnimationFrame(frame);
  stage.remove();
  stage = null;
  document.getElementById('modalBackdrop').classList.remove('rift-open');
  document.getElementById('modal-map').classList.remove('rift-crack', 'rift-gone');
}

// Lists hold many rows outside the visible area. Copying only what shows keeps the shards cheap.
function snapshot(panel: HTMLElement) {
  const copy = panel.cloneNode(true) as HTMLElement, scrolls: [string, number][] = [];
  for (const id of ['mapBagGrid', 'mapAtlasQuestsList']) {
    const list = panel.querySelector('#' + id), twin = copy.querySelector('#' + id);
    const view = list.getBoundingClientRect(), rows = [...list.children].map(row => row.getBoundingClientRect());
    const first = Math.max(0, rows.findIndex(r => r.bottom > view.top));
    [...twin.children].forEach((row, i) => { if (i < first || rows[i].top > view.bottom) row.remove(); });
    if (rows.length) scrolls.push([id, Math.max(0, view.top - rows[first].top)]);
  }
  copy.setAttribute('aria-hidden', 'true');
  copy.inert = true;
  return { copy, scrolls };
}

export function revealRift() {
  clearRift();
  const offer = state.secretRealm;
  if (!offer) return;
  offer.seen = true;
  const backdrop = document.getElementById('modalBackdrop'), panel = document.getElementById('modal-map');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const level = state.level + (offer.tier - 1) * 2;
  stage = document.createElement('div');
  stage.id = 'riftStage';
  stage.innerHTML = `<div class="rift-sky"></div><canvas class="rift-mouth" width="720" height="720"></canvas><div class="rift-shards"></div><div class="rift-flash"></div>
    <div class="rift-panel" role="dialog" aria-labelledby="riftTitle" inert>
      <h2 id="riftTitle" class="font-arpg">${GLASSWAKE.name}</h2>
      <p>Tier ${offer.tier} • Monster Lv. ${level} • ${SECRET_REALM_BOSSES.length} bosses</p>
      <p class="rift-loot">Item Quantity and Rarity ×${SECRET_REALM_LOOT}</p>
      <div><button class="rift-enter font-arpg" data-action="enter-secret-realm">Enter the Rift</button>
      <button class="arpg-btn px-3 py-2 text-xs" data-action="leave-rift">Not now</button></div>
      <p class="rift-note">The rift closes once you enter. Until then it waits here.</p>
    </div>`;
  backdrop.append(stage);
  if (calm) return burst();

  const box = panel.getBoundingClientRect(), dial = panel.querySelector('.map-dial').getBoundingClientRect();
  const hit: Point = [dial.left + dial.width / 2 - box.left, dial.top + dial.height / 2 - box.top];
  const cells = shatter(box.width, box.height, ...hit), reach = hypot(box.width, box.height) * .6;
  const { copy, scrolls } = snapshot(panel), shards = stage.querySelector('.rift-shards');
  const pieces = cells.map(cell => {
    const el = copy.cloneNode(true) as HTMLElement, [cx, cy] = middle(cell);
    el.classList.add('rift-shard');
    el.style.cssText = `left:${box.left}px;top:${box.top}px;width:${box.width}px;height:${box.height}px;` +
      `clip-path:polygon(${cell.map(p => p[0].toFixed(1) + 'px ' + p[1].toFixed(1) + 'px').join()});transform-origin:${cx}px ${cy}px`;
    return { el, x: cx, y: cy };
  });
  shards.append(...pieces.map(p => p.el));
  for (const { el } of pieces) for (const [id, top] of scrolls) el.querySelector('#' + id).scrollTop = top;

  // Fractures race outward from the dial along the edges the panel will break on.
  const cracks = `<svg class="rift-cracks" style="left:${box.left}px;top:${box.top}px" width="${box.width}" height="${box.height}">` +
    cells.map((cell, i) => `<path pathLength="1" style="animation-delay:${Math.round(hypot(pieces[i].x - hit[0], pieces[i].y - hit[1]) / reach * 720)}ms" d="M${cell.map(p => p.map(n => n.toFixed(1)).join(' ')).join('L')}Z"/>`).join('') + '</svg>';
  stage.insertAdjacentHTML('beforeend', cracks);
  panel.classList.add('rift-crack');
  for (const [i, at] of [0, 260, 480, 700, 860].entries()) later(at, () => {
    audio.playNoise(.09, 2600 + i * 500, 1.6, 'highpass', .06 + i * .015, 'high');
    audio.playChime(1180 + i * 170, .3, .04, { wet: .6, priority: 'high' });
  });
  later(CRACK, () => {
    audio.playVolatileDestroy();
    audio.playMirrorReflect();
    stage.querySelector('.rift-cracks').remove();
    const midX = innerWidth / 2 - box.left, midY = innerHeight * .4 - box.top;
    // Every third shard stays in orbit around the rift.
    pieces.forEach(({ el, x, y }, i) => {
      const a = Math.atan2(y - hit[1], x - hit[0]) + random() * .5 - .25, spin = () => (random() - .5) * 620;
      const stay = i % 3 === 0 && i > 0, turn = PI * (.8 + 1.4 * i / pieces.length); // Clear of the text below.
      const far = 380 + random() * 720;
      const out = `translate3d(${cos(a) * far * .55}px,${sin(a) * far * .4}px,${180 + random() * 260}px) rotate3d(${random()},${random()},.3,${spin() / 3}deg)`;
      const end = stay
        ? `translate3d(${midX + cos(turn) * innerWidth * .33 - x}px,${midY + sin(turn) * innerHeight * .34 - y}px,0) scale(.5) rotate3d(.4,1,.2,${spin() / 6}deg)`
        : `translate3d(${cos(a) * far * 1.5}px,${sin(a) * far}px,-2600px) rotate3d(${random()},1,${random()},${spin()}deg)`;
      const flight = el.animate([
        { transform: 'none', filter: 'brightness(1)' },
        { transform: out, filter: 'brightness(1.7)', offset: .22, easing: 'cubic-bezier(.3,0,.3,1)' },
        { transform: end, filter: `brightness(${stay ? 1.5 : .6})`, opacity: stay ? 1 : 0 }
      ], { duration: BURST + random() * 700, easing: 'cubic-bezier(.05,.8,.3,1)', fill: 'forwards' });
      flight.onfinish = () => stay ? drift(el, end) : el.remove();
    });
    burst();
  });
}

function drift(el: HTMLElement, from: string) {
  el.animate([{ transform: from }, { transform: `translateY(${10 + random() * 16}px) ${from} rotate(${random() * 16 - 8}deg)` }],
    { duration: 3800 + random() * 2600, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out', composite: 'replace' });
}

function burst() {
  document.getElementById('modalBackdrop').classList.add('rift-open');
  document.getElementById('modal-map').classList.add('rift-gone');
  stage.classList.add('broken');
  drawMouth(stage.querySelector('canvas'));
  later(matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1300, () => {
    const panel = stage.querySelector('.rift-panel') as HTMLElement;
    panel.inert = false;
    stage.classList.add('ready');
    audio.playShrineClaim();
    (panel.querySelector('.rift-enter') as HTMLElement).focus();
  });
}

function drawMouth(canvas: HTMLCanvasElement) {
  const g = canvas.getContext('2d'), size = canvas.width, mid = size / 2;
  const rim = Array.from({ length: 13 }, (_, i) => ({ a: (i + random() * .5) / 13 * 2 * PI, r: 165 + (i % 2) * 58 + random() * 26 }));
  const motes = Array.from({ length: 150 }, () => ({ a: random() * 2 * PI, z: random(), s: .5 + random() }));
  const born = performance.now();
  const trace = (scale: number, t: number) => {
    g.beginPath();
    rim.forEach(({ a, r }, i) => { const d = r * scale * (1 + .025 * sin(t * 1.7 + i * 2)); g.lineTo(mid + d * cos(a) * .82, mid + d * sin(a)); });
    g.closePath();
  };
  const glow = g.createRadialGradient(mid, mid, 90, mid, mid, mid);
  glow.addColorStop(0, SECRET_REALM_COLOR + 'aa'); glow.addColorStop(1, SECRET_REALM_COLOR + '00');
  const depth = g.createRadialGradient(mid, mid, 0, mid, mid, 240);
  depth.addColorStop(0, '#fff6ee'); depth.addColorStop(.1, '#b9fff0'); depth.addColorStop(.34, '#2c8a86'); depth.addColorStop(.75, '#0b2c38'); depth.addColorStop(1, '#04101a');
  const paint = (now: number) => {
    const t = (now - born) / 1000, open = 1 - Math.pow(1 - Math.min(1, Math.max(.02, t / 1.1)), 4);
    g.clearRect(0, 0, size, size);
    g.globalAlpha = (.55 + .12 * sin(t * 2)) * open; g.fillStyle = glow; g.fillRect(0, 0, size, size);
    g.globalAlpha = 1;
    g.save(); trace(open, t); g.clip();
    g.fillStyle = depth; g.fillRect(0, 0, size, size);
    // Facets of the broken pane still hang in the opening.
    rim.forEach(({ a, r }, i) => {
      const n = rim[(i + 1) % rim.length], d = r * open, e = n.r * open;
      g.fillStyle = '#e8fffa'; g.globalAlpha = .035 + .07 * (.5 + .5 * sin(t * .9 + i * 2.4));
      g.beginPath(); g.moveTo(mid, mid); g.lineTo(mid + d * cos(a) * .82, mid + d * sin(a)); g.lineTo(mid + e * cos(n.a) * .82, mid + e * sin(n.a)); g.fill();
    });
    // Motes stream out of the depth and past the rim.
    for (const m of motes) {
      const z = (m.z + t * .22 * m.s) % 1, d = z * z * 250, a = m.a + t * .12;
      g.globalAlpha = Math.min(1, z * 2);
      g.strokeStyle = m.s > 1.1 ? '#ffd9cb' : '#d6fff6'; g.lineWidth = .6 + z * 1.8;
      g.beginPath(); g.moveTo(mid + d * cos(a), mid + d * sin(a)); g.lineTo(mid + d * 1.09 * cos(a), mid + d * 1.09 * sin(a)); g.stroke();
    }
    g.restore();
    g.globalAlpha = 1;
    g.lineJoin = 'miter';
    trace(open, t); g.strokeStyle = SECRET_REALM_COLOR + '66'; g.lineWidth = 9; g.stroke();
    g.strokeStyle = '#f4fffc'; g.lineWidth = 2; g.stroke();
    trace(open * 1.13, t + 1); g.strokeStyle = SECRET_REALM_COLOR + '55'; g.lineWidth = 1; g.stroke();
    frame = requestAnimationFrame(paint);
  };
  frame = requestAnimationFrame(paint);
}

/** Dives into the rift, then calls `arrive` behind a full veil that fades by itself. */
export function diveIntoRift(arrive: () => void) {
  if (!stage || stage.classList.contains('dive')) return;
  stage.classList.add('dive');
  (stage.querySelector('.rift-panel') as HTMLElement).inert = true;
  audio.playDeliriumStart();
  later(ENTER, () => {
    const veil = document.createElement('div');
    veil.className = 'rift-veil';
    document.body.append(veil);
    // Let the veil reach the screen before map generation blocks the page.
    later(60, () => {
      try { arrive(); }
      finally { requestAnimationFrame(() => veil.animate({ opacity: [1, 0] }, { duration: 900, easing: 'ease-out', fill: 'forwards' }).onfinish = () => veil.remove()); }
    });
  });
}
