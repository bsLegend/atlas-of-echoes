// Draws the 20 endgame maps. Each plan is a set of shapes: land, holes and bridges. The coast is
// then shifted until the floor has the wanted size, and near-miss gaps are closed to a jump.
import { FIELD_TILES as N } from '../data/constants';
import type { GeneratedLayout, LayoutFeature, MapPlanId, RoomAnchor } from '../types';
import { BOSS_SPACE, FULL_ATLAS, START_SPACE, reserveSlots } from './encounterSlots';
import { mulberry32 } from './grid';

const TAU = Math.PI * 2, mid = (N - 1) / 2, { sin, cos, hypot, min, max, abs, round, floor } = Math;
const inside = (x: number, y: number) => x >= 3 && y >= 3 && x < N - 3 && y < N - 3;
type Point = { x: number; y: number };
type Hub = Point & { r: number };
type Shape = { box?: true; ax: number; ay: number; bx: number; by: number; r: number };
/** Hub radii in tiles: room for a Legion, a Ritual, a Breach and the arrival. */
const LEGION = 13.2, RITUAL = 9.2, BREACH = 8.6, START = 8;

export class Plan {
  land: Shape[] = []; holes: Shape[] = []; bridges: Shape[] = []; hubs: Hub[] = []; features: LayoutFeature[] = [];
  /** How far the coast wanders, and how fine its detail is. Square plans keep straight walls. */
  rough = 2.2; jagged = 0; square = false;
  readonly rand: () => number;
  /** Turned or mirrored, each plan gives eight orientations. */
  readonly quarter: number; readonly flip: boolean;
  constructor(seed: number) { this.rand = mulberry32(seed); this.quarter = this.int(0, 3); this.flip = this.rand() < .5; }
  jitter(a: number) { return (this.rand() * 2 - 1) * a; }
  int(lo: number, hi: number) { return lo + floor(this.rand() * (hi - lo + 1)); }
  hub(x: number, y: number, r: number) { const h = { x, y, r }; this.hubs.push(h); return h; }
  hubsAt(list: number[][], dx: number, dy = dx) {
    return list.map(([x, y, r]) => this.hub(min(108, max(13, x + this.jitter(dx))), min(108, max(13, y + this.jitter(dy))), r));
  }
  disk(x: number, y: number, r: number, list = this.land) { list.push({ ax: x, ay: y, bx: x, by: y, r }); }
  /** Centre, full width and full height. */
  rect(x: number, y: number, w: number, h: number, list = this.land) { list.push({ box: true, ax: x - w / 2, ay: y - h / 2, bx: x + w / 2, by: y + h / 2, r: 0 }); }
  line(a: Point, b: Point, width: number, list = this.land) { list.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, r: width / 2 }); }
  /** A trail that strays from the straight line by up to `bend` tiles. */
  path(a: Point, b: Point, width: number, bend = 4, list = this.land) {
    const n = max(2, round(hypot(a.x - b.x, a.y - b.y) / 7)), d = hypot(b.x - a.x, b.y - a.y) || 1, k = this.jitter(bend), q = this.jitter(bend * .6);
    for (let i = 1, p = a; i <= n; i++) {
      const t = i / n, o = k * sin(Math.PI * t) + q * sin(TAU * t);
      const c = { x: a.x + (b.x - a.x) * t - (b.y - a.y) / d * o, y: a.y + (b.y - a.y) * t + (b.x - a.x) / d * o };
      this.line(p, c, width, list);
      p = c;
    }
  }
  link(edges: number[][], width: number, bend: number) { for (const [a, b] of edges) this.path(this.hubs[a], this.hubs[b], width, bend); }
  ring(hubs: Hub[], width: number, bend: number) { hubs.forEach((h, i) => this.path(h, hubs[(i + 1) % hubs.length], width, bend)); }
  /** Solid clumps to fight around, inside the land and clear of every hub. A clump may stand for a model, like a wreck. */
  clumps(count: number, small: number, large: number, kind?: LayoutFeature['kind'], reach = 44) {
    for (let tries = 0, placed = 0; tries < 700 && placed < count; tries++) {
      const x = 61 + this.jitter(reach), y = 61 + this.jitter(reach), half = kind === 'wreck' ? 4 : 0, r = small + this.rand() * (large - small), turn = this.jitter(.5) + (this.quarter % 2) * Math.PI / 2;
      const a = { x: x - cos(turn) * half, y: y - sin(turn) * half }, b = { x: x + cos(turn) * half, y: y + sin(turn) * half };
      const spine: Shape = { ax: a.x, ay: a.y, bx: b.x, by: b.y, r };
      if ([a, b].some(q => nearest(this.land, q.x, q.y) > -r - 1.5) || this.hubs.some(h => away(spine, h.x, h.y) < h.r - .5)
        || this.holes.some(h => min(away(spine, (h.ax + h.bx) / 2, (h.ay + h.by) / 2), away(spine, h.ax, h.ay), away(spine, h.bx, h.by)) < h.r + 4)) continue;
      this.holes.push(spine);
      if (kind) this.features.push({ kind, x, y, r, turn });
      placed++;
    }
  }
}

function field(p: Plan) {
  p.disk(61, 61, 40);
  for (let i = 0; i < 9; i++) { const a = TAU * i / 9 + p.jitter(.2); p.disk(61 + 33 * cos(a), 61 + 33 * sin(a), 14 + p.jitter(3)); }
  p.hubsAt([[24, 94, START], [36, 66, LEGION], [62, 92, RITUAL], [88, 80, LEGION], [62, 62, BREACH], [34, 34, RITUAL], [63, 32, RITUAL], [90, 52, RITUAL], [94, 26, 10]], 2);
  p.rough = 3;
}

const plans: Record<MapPlanId, (p: Plan, variant?: string) => void> = {
  // One wide field, broken up by solid clumps.
  open_field(p, variant) {
    field(p);
    if (variant === 'shore') { p.clumps(3, 2.4, 2.4, 'wreck'); p.clumps(8, 2, 4, 'rocks'); }
    else if (variant === 'jungle_valley') { p.clumps(8, 2.6, 6, 'thicket'); p.clumps(3, 3, 4.4, 'pond'); }
    else p.clumps(12, 2.6, 6);
  },
  // Stepped walls, straight lanes, rows of graves and a few mausoleums.
  graveyard(p) {
    p.square = true; p.rough = 0;
    p.rect(61, 61, 82, 82);
    const side = p.rand() < .5 ? 1 : -1;
    for (const [x, y, w, h] of [[24, 94, 22, 22], [94, 27, 24, 24], [61 - side * 42, 46, 14, 34], [61 + side * 42, 76, 14, 34], [48, 17, 30, 14], [78, 105, 34, 14]]) p.rect(x + p.jitter(2), y + p.jitter(2), w, h);
    for (const [x, y] of [[24, 24], [98, 98]]) p.rect(x, y, 16 + p.int(0, 6), 16 + p.int(0, 6), p.holes);
    p.hubsAt([[24, 94, START], [34, 64, 12.2], [60, 93, 8.2], [89, 76, 12.2], [62, 62, 8.2], [36, 33, 8.2], [64, 31, 8.2], [94, 26, 9]], 1.5);
    const free = (x: number, y: number, w: number, h: number) => {
      const near = (q: Hub) => hypot(max(0, abs(q.x - x) - w / 2), max(0, abs(q.y - y) - h / 2)) < q.r + .5;
      return !p.hubs.some(near) && [-1, 1].every(i => nearest(p.land, x + i * w / 2, y + i * h / 2) < -1.5) && !p.holes.some(q => abs((q.ax + q.bx) / 2 - x) < (q.bx - q.ax + w) / 2 + 2.4 && abs((q.ay + q.by) / 2 - y) < (q.by - q.ay + h) / 2 + 2.4);
    };
    const place = (kind: LayoutFeature['kind'], count: number, sizes: number[][]) => {
      for (let tries = 0, placed = 0; tries < 2500 && placed < count; tries++) {
        const [w, h] = sizes[p.int(0, sizes.length - 1)], x = p.int(20, 102) + (w % 2 ? 0 : .5), y = p.int(20, 102) + (h % 2 ? 0 : .5);
        if (!free(x, y, w, h)) continue;
        p.rect(x, y, w, h, p.holes);
        p.features.push({ kind, x, y, r: min(w, h) / 2, w, h, turn: 0 });
        placed++;
      }
    };
    place('mausoleum', 4, [[5, 5]]);
    place('graves', 30, [[8, 2], [6, 2], [7, 3], [3, 7], [2, 6]]);
  },
  // Clearings joined by winding trails, several loops and small hidden glades.
  clearings(p) {
    const h = p.hubsAt([[16, 104, START], [46, 101, RITUAL], [18, 70, LEGION], [52, 70, BREACH], [84, 100, LEGION], [104, 74, RITUAL], [80, 62, RITUAL], [22, 36, RITUAL], [54, 34, BREACH], [82, 28, RITUAL], [106, 20, 10]], 3, 3.5);
    p.link([[0, 1], [0, 2], [1, 3], [2, 3], [1, 4], [4, 5], [5, 6], [3, 6], [2, 7], [7, 8], [8, 9], [6, 9], [9, 10]], 7, 6);
    if (p.rand() < .5) p.link([[3, 8]], 7, 5);
    if (p.rand() < .5) p.link([[5, 9]], 7, 5);
    for (const [x, y] of [[36, 52], [66, 84], [100, 48], [38, 18]]) {
      const q = { x: x + p.jitter(3), y: y + p.jitter(3) }, near = h.reduce((a, b) => hypot(a.x - q.x, a.y - q.y) < hypot(b.x - q.x, b.y - q.y) ? a : b);
      p.disk(q.x, q.y, 5.5);
      p.path(q, near, 6, 2);
    }
    p.rough = 3;
  },
  // Separate islands joined by sandbars, with narrow channels between neighbours.
  island_chain(p) {
    const h = p.hubsAt([[17, 103, START], [22, 72, RITUAL], [21, 40, LEGION], [51, 100, LEGION], [54, 66, RITUAL], [55, 32, RITUAL], [87, 101, BREACH], [92, 68, RITUAL], [84, 37, BREACH], [106, 18, 10]], 3);
    for (const q of h) for (let i = 0; i < 3; i++) { const a = p.rand() * TAU; p.disk(q.x + cos(a) * q.r * .75, q.y + sin(a) * q.r * .75, q.r * .7); }
    p.link([[0, 3], [0, 1], [1, 2], [2, 5], [3, 4], [4, 5], [3, 6], [6, 7], [7, 8], [8, 9]], 2, 3);
    if (p.rand() < .5) p.link([[4, 7]], 2, 3);
    p.rough = 3;
  },
  // A crescent of beach around open water, with an islet to walk or jump to.
  horseshoe_bay(p) {
    const n = 9, sizes = [START, RITUAL, LEGION, BREACH, RITUAL, LEGION, RITUAL, BREACH, 10], shore: Hub[] = [];
    for (let i = 0; i < n; i++) {
      const a = 2.2 + 5.1 * i / (n - 1), r = 43 + p.jitter(2);
      shore.push(p.hub(61 + r * cos(a), 60 + r * sin(a), sizes[i]));
      if (i) p.path(shore[i - 1], shore[i], 12, 2);
    }
    const isle = p.hub(61 + p.jitter(4), 58 + p.jitter(4), RITUAL + 1), tail = { x: 61 + p.jitter(4), y: 80 };
    p.hubs.push(p.hubs.splice(n - 1, 1)[0]);
    p.path(isle, shore[4], 6, 3); p.path(isle, shore[2], 5, 3);
    p.disk(tail.x, tail.y, 5); p.line(isle, tail, 5);
    p.rough = 2.8;
  },
  // A closed ring around water. The boss waits on the islet in the middle.
  ring_lagoon(p) {
    const turn = p.rand() * TAU, sizes = [START, RITUAL, BREACH, LEGION, RITUAL, BREACH, LEGION, RITUAL, BREACH];
    const shore = sizes.map((r, i) => p.hub(61 + 44 * cos(turn + TAU * i / 9), 61 + 44 * sin(turn + TAU * i / 9), r));
    p.ring(shore, 11, 2);
    const boss = p.hub(61, 61, 12);
    p.path(boss, shore[4], 6, 3); p.path(boss, shore[8], 6, 3);
    for (const a of [turn, turn + 1.6]) { const q = { x: 61 + 23 * cos(a), y: 61 + 23 * sin(a) }; p.disk(q.x, q.y, 4.5); p.path(boss, q, 5, 1); }
    p.rough = 2.6;
  },
  // A meandering route with box-canyon pockets. Thin fins of rock divide the bends.
  winding_gorge(p) {
    const h = p.hubsAt([[14, 106, START], [36, 88, RITUAL], [18, 62, LEGION], [38, 36, RITUAL], [60, 18, BREACH], [70, 46, LEGION], [60, 76, RITUAL], [78, 102, BREACH], [101, 90, RITUAL], [100, 60, BREACH], [104, 24, 10]], 2.5);
    for (let i = 1; i < h.length; i++) p.path(h[i - 1], h[i], 9.5, 5);
    for (const [from, x, y, r] of [[3, 15, 24, 6.5], [4, 82, 16, 6], [7, 48, 106, 6]]) { p.path(h[from], { x, y }, 8, 3); p.disk(x, y, r); }
    p.rough = 2;
  },
  // Two routes that split and rejoin around tall buttes.
  braided_canyon(p) {
    p.hubsAt([[14, 61, START], [36, 38, RITUAL], [36, 86, LEGION], [61, 61, RITUAL], [62, 22, BREACH], [62, 102, BREACH], [87, 34, LEGION], [87, 88, RITUAL], [84, 61, BREACH], [109, 61, 10]], 1.5, 2.5);
    p.link([[0, 1], [0, 2], [1, 3], [2, 3], [1, 4], [2, 5], [4, 6], [5, 7], [3, 8], [6, 9], [7, 9], [8, 7]], 8.5, 5);
    if (p.rand() < .5) p.link([[8, 6]], 8, 3);
  },
  // A ring road with four ramps up to the boss in the centre.
  ring_summit(p) {
    const turn = p.rand() * TAU, sizes = [START, BREACH, LEGION, RITUAL, BREACH, RITUAL, LEGION, RITUAL, BREACH, RITUAL];
    const road = sizes.map((r, i) => p.hub(61 + 45 * cos(turn + TAU * i / 10), 61 + 45 * sin(turn + TAU * i / 10), r));
    p.ring(road, 10, 1);
    const boss = p.hub(61, 61, 14);
    for (const i of [2, 4, 7, 9]) p.path(boss, road[i], 7, 2);
  },
  // A processional nave with a crossing, side chapels and cloister walks.
  nave(p) {
    p.square = true; p.rough = 0;
    const side = p.rand() < .5 ? 1 : -1, x = (o: number) => 61 + side * o;
    p.hub(61, 107, START); p.rect(61, 107, 20, 16); p.rect(61, 72, 15, 62);
    p.hub(61, 62, LEGION); p.rect(61, 62, 28, 28); p.rect(61, 62, 104, 11);
    p.hub(x(-42), 62, LEGION); p.rect(x(-42), 62, 28, 28); p.hub(x(42), 62, RITUAL); p.rect(x(42), 62, 20, 20);
    for (const [o, y, r] of [[-38, 94, RITUAL], [36, 95, BREACH], [-38, 28, RITUAL], [38, 30, RITUAL]]) { p.hub(x(o), y, r); p.rect(x(o), y, 21 + p.int(0, 3), 20); }
    for (const [o, y, w, h] of [[-38, 78, 8, 34], [38, 80, 8, 34], [-38, 45, 8, 30], [38, 45, 8, 32], [0, 94, 80, 8], [-20, 28, 40, 7], [20, 30, 40, 7], [0, 36, 13, 40], [-14, 82, 22, 8], [18, 107, 22, 8]]) p.rect(x(o), y, w, h);
    p.hub(61, 19, 12); p.rect(61, 19, 28, 26);
  },
  // A round ambulatory with square rooms around it. The middle is open to the abyss.
  ring_cloister(p) {
    p.square = true; p.rough = 0;
    const n = 10, turn = p.rand() * TAU / n, sizes = [START, RITUAL, LEGION, BREACH, RITUAL, 11, BREACH, LEGION, RITUAL, BREACH];
    for (let i = 0; i < 60; i++) p.disk(61 + 28.5 * cos(TAU * i / 60), 61 + 28.5 * sin(TAU * i / 60), 5);
    const rooms = sizes.map((r, i) => {
      const a = turn + TAU * i / n, w = r === LEGION ? 26.6 : r === 11 ? 23 : 18.4 + p.int(0, 1), reach = 53.5 - w / 2 + min(3, 3 * abs(sin(2 * a)));
      const x = 61 + reach * cos(a), y = 61 + reach * sin(a);
      p.rect(x, y, w, w);
      p.line({ x: 61 + 28 * cos(a), y: 61 + 28 * sin(a) }, { x, y }, 6);
      return p.hub(x, y, r);
    });
    // Some neighbouring rooms share a door.
    rooms.forEach((q, i) => { if (p.rand() < .45) p.line(q, rooms[(i + 1) % n], 5); });
    p.hubs = rooms.filter((_, i) => i !== 5).concat(rooms[5]);
  },
  // Four long channels with cross-bridges and round basins.
  channels(p) {
    p.square = true; p.rough = 0;
    for (const y of [102, 74, 46, 18]) p.rect(61, y, 108, 10);
    for (const [low, high, ...xs] of [[102, 74, 30 + p.int(-4, 4), 92], [74, 46, 16, 66 + p.int(-5, 5)], [46, 18, 40, 104]]) for (const x of xs) p.rect(x, (low + high) / 2, 8, low - high);
    for (const [x, y, r] of [[13, 102, START], [58, 100, LEGION], [100, 100, RITUAL], [98, 73, RITUAL], [44, 74, BREACH], [16, 72, RITUAL], [30, 45, LEGION], [78, 46, RITUAL], [66, 19, RITUAL], [22, 18, BREACH], [107, 18, 10]]) { p.hub(x, y, r); p.disk(x, y, r + .6); }
  },
  // Halls of very different size, squeezed passages, side grottos, stone columns and still pools.
  cavern(p) {
    const h = p.hubsAt([[17, 103, START], [44, 100, RITUAL], [20, 68, LEGION], [52, 70, BREACH], [84, 98, LEGION], [105, 72, BREACH], [80, 64, RITUAL], [21, 34, RITUAL], [52, 36, LEGION], [84, 32, RITUAL], [106, 18, 10]], 2.5);
    // Uneven lobes make every hall a different shape.
    for (const q of h) for (let i = p.int(2, 4); i > 0; i--) { const a = p.rand() * TAU, d = q.r * (.7 + p.rand() * .5); p.disk(q.x + cos(a) * d, q.y + sin(a) * d, 3.5 + p.rand() * 4); }
    p.link([[0, 1], [0, 2], [1, 3], [2, 3], [3, 6], [6, 5], [7, 8], [8, 9], [9, 10]], 7.5, 7);
    p.link([[1, 4], [4, 5], [2, 7], [3, 8], [6, 9]], 5, 9);
    for (let i = 0; i < 9; i++) {
      const q = h[p.int(1, h.length - 2)], a = p.rand() * TAU, reach = q.r + 6 + p.rand() * 4, end = { x: q.x + cos(a) * reach, y: q.y + sin(a) * reach };
      if (!inside(end.x - 4, end.y - 4) || !inside(end.x + 4, end.y + 4)) continue;
      p.path(q, end, 4, 3); p.disk(end.x, end.y, 3 + p.rand() * 2);
    }
    p.clumps(4, 2.8, 4.4, 'pond'); p.clumps(14, 1.4, 2.4, 'column');
    p.rough = 3.4; p.jagged = 1.5;
  },
  // One sheet broken by long cracks. Bridges are the slow way, jumps the fast one.
  split_shelves(p) {
    p.disk(61, 61, 42);
    for (let i = 0; i < 8; i++) { const a = TAU * i / 8 + p.jitter(.2); p.disk(61 + 36 * cos(a), 61 + 36 * sin(a), 14 + p.jitter(2)); }
    const h = p.hubsAt([[24, 98, START], [54, 95, LEGION], [92, 92, RITUAL], [24, 63, RITUAL], [55, 61, BREACH], [89, 60, LEGION], [26, 32, RITUAL], [54, 29, RITUAL], [78, 28, BREACH], [101, 25, 10]], 1);
    const phase = p.rand() * 9, across = (x: number) => 1.6 * sin(x * .16 + phase) + sin(x * .5 + phase), down = (y: number) => 1.2 * sin(y * .2 + phase);
    for (let s = 4; s < 118; s += 3) {
      for (const y of [78.5, 44]) p.line({ x: s, y: y + across(s) }, { x: s + 3, y: y + across(s + 3) }, 2.6, p.holes);
      for (const x of [40, 72]) p.line({ x: x + down(s), y: s }, { x: x + down(s + 3), y: s + 3 }, 2.4, p.holes);
    }
    for (const [a, b] of [[0, 1], [1, 2], [2, 5], [5, 4], [4, 3], [3, 6], [6, 7], [7, 8], [8, 9]]) p.path(h[a], h[b], 6, 1, p.bridges);
    p.rough = 2.6;
  }
};
export const isMapPlan = (id: string): id is MapPlanId => id in plans;

function away(q: Shape, x: number, y: number) {
  if (q.box) return max(q.ax - x, x - q.bx, q.ay - y, y - q.by);
  const dx = q.bx - q.ax, dy = q.by - q.ay, t = max(0, min(1, ((x - q.ax) * dx + (y - q.ay) * dy) / (dx * dx + dy * dy || 1)));
  return hypot(x - q.ax - dx * t, y - q.ay - dy * t) - q.r;
}
const nearest = (list: Shape[], x: number, y: number) => list.reduce((d, q) => min(d, away(q, x, y)), 99);

function reach(grid: Uint8Array, from: number) {
  const seen = new Uint8Array(N * N), queue = [from];
  seen[from] = 1;
  for (const i of queue) for (const step of [1, -1, N, -N]) if (grid[i + step] && !seen[i + step]) { seen[i + step] = 1; queue.push(i + step); }
  return seen;
}

/** The widest gap in tiles that every movement skill clears with room to spare. */
export const JUMP_TILES = 3;
/** Straight gaps of up to six tiles between floors that are more than 24 steps apart on foot. */
export function shortcuts(grid: Uint8Array, size = N) {
  const found: { from: number; step: number; width: number; x: number; y: number }[] = [], raw: typeof found = [];
  for (const step of [1, size]) for (let y = 3; y < size - 3; y++) for (let x = 3; x < size - 3; x++) {
    const from = y * size + x;
    if (!grid[from] || grid[from + step]) continue;
    let width = 1;
    while (width <= 6 && !grid[from + step * (width + 1)]) width++;
    const end = from + step * (width + 1);
    if (width <= 6 && (step === 1 ? floor(end / size) === y && end % size < size - 3 : end < size * (size - 3))) raw.push({ from, step, width, x: x + (step === 1 ? (width + 1) / 2 : 0), y: y + (step === 1 ? 0 : (width + 1) / 2) });
  }
  for (const r of raw.sort((a, b) => a.width - b.width)) {
    if (found.some(f => hypot(f.x - r.x, f.y - r.y) < 7)) continue;
    const goal = r.from + r.step * (r.width + 1), seen = new Set([r.from]);
    let edge = [r.from];
    for (let k = 0; k < 24 && !seen.has(goal); k++) {
      const next: number[] = [];
      for (const i of edge) for (const s of [1, -1, size, -size]) if (grid[i + s] && !seen.has(i + s)) { seen.add(i + s); next.push(i + s); }
      edge = next;
    }
    if (!seen.has(goal)) found.push(r);
  }
  return found;
}
/** Brings both banks closer wherever a jump would only just fall short. */
export function closeNearMisses(grid: Uint8Array) {
  for (let pass = 0; pass < 6; pass++) {
    const misses = shortcuts(grid).filter(g => g.width > JUMP_TILES);
    if (!misses.length) return;
    for (const g of misses) for (let n = g.width - JUMP_TILES, a = 1, b = g.width; n > 0; n--) {
      const at = g.from + g.step * (n % 2 ? a++ : b--), side = g.step === 1 ? N : 1;
      for (const i of [at - side, at, at + side]) if (inside(i % N, floor(i / N))) grid[i] = 1;
    }
  }
}

/** Turns the shapes of one plan into a grid of about `target` floor tiles. */
export function drawPlan(build: (p: Plan) => void, seed: number, target: number) {
  const p = new Plan(seed);
  build(p);
  const { quarter, flip } = p;
  const orient = (x: number, y: number) => {
    x -= mid; y -= mid;
    if (flip) x = -x;
    for (let k = 0; k < quarter; k++) [x, y] = [-y, x];
    return [x + mid, y + mid];
  };
  const a = p.rand() * 99, b = p.rand() * 99;
  const coast = (x: number, y: number) => (sin(x * .21 + a + 1.7 * sin(y * .13 + b)) * .5 + sin(y * .27 + b + 1.3 * sin(x * .17)) * .5 + .45 * sin(x * .61 + y * .47 + a) * sin(y * .55 - x * .2 + b)) * p.rough * .55
    + p.jagged * sin(x * 1.13 + b + sin(y * .8)) * sin(y * 1.21 + a + sin(x * .7));
  const height = new Float32Array(N * N).fill(99);
  for (let y = 3; y < N - 3; y++) for (let x = 3; x < N - 3; x++) {
    const bridge = nearest(p.bridges, x, y);
    if (bridge >= 0 && nearest(p.holes, x, y) < 0) continue;
    const land = p.hubs.reduce((d, h) => min(d, hypot(x - h.x, y - h.y) - h.r), min(bridge, nearest(p.land, x, y)));
    height[y * N + x] = land + coast(x, y) + max(0, 6 - min(x - 2, y - 2, N - 3 - x, N - 3 - y)) * .5;
  }
  // Shift the coast until the floor has the wanted size.
  let low = -6, high = 14;
  for (let k = 0; k < 18; k++) { const t = (low + high) / 2; if (height.reduce((n, v) => n + Number(v < t), 0) < target) low = t; else high = t; }
  const flat = Uint8Array.from(height, v => Number(v < high));
  for (const h of p.hubs) for (let y = floor(h.y - h.r); y <= h.y + h.r; y++) for (let x = floor(h.x - h.r); x <= h.x + h.r; x++) if (inside(x, y) && hypot(x - h.x, y - h.y) <= h.r) flat[y * N + x] = 1;
  for (let pass = 0; pass < 2; pass++) {
    const old = flat.slice();
    for (let y = 3; y < N - 3; y++) for (let x = 3; x < N - 3; x++) {
      const i = y * N + x, around = old[i - 1] + old[i + 1] + old[i - N] + old[i + N] + old[i - N - 1] + old[i - N + 1] + old[i + N - 1] + old[i + N + 1];
      if (!old[i] && around >= 6) flat[i] = 1; else if (old[i] && around <= 2) flat[i] = 0;
    }
  }
  let grid = new Uint8Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (flat[y * N + x]) { const [u, v] = orient(x, y); grid[round(v) * N + round(u)] = 1; }
  const rooms = p.hubs.map(h => {
    const [x, y] = orient(h.x, h.y), cx = round(x), cy = round(y), w = floor(h.r * 1.4);
    return { cx, cy, x: cx - (w >> 1), y: cy - (w >> 1), w, h: w };
  });
  const features = p.features.map(f => {
    const [x, y] = orient(f.x, f.y), odd = quarter % 2;
    return { ...f, x: x + .5, y: y + .5, turn: (flip ? -f.turn : f.turn) + quarter * Math.PI / 2, ...(f.w && { w: odd ? f.h : f.w, h: odd ? f.w : f.h }) };
  });
  const at = (r: RoomAnchor) => r.cy * N + r.cx, startRoom = rooms[0], bossRoom = rooms[rooms.length - 1];
  closeNearMisses(grid);
  grid = reach(grid, at(startRoom));
  closeNearMisses(grid);
  const layout: GeneratedLayout = { size: N, grid, rooms: rooms.filter(r => grid[at(r)]), startRoom, bossRoom, features, floorCount: grid.reduce((n, v) => n + v, 0) };
  return { layout, joined: !!grid[at(bossRoom)] };
}

/** The same seed always gives the same map. Layouts without room for a full Atlas are drawn again. */
export function generateMapPlan(id: MapPlanId, seed: number, target = 6500, variant?: string): GeneratedLayout {
  let fallback: GeneratedLayout;
  for (let attempt = 0; attempt < 20; attempt++) {
    const { layout, joined } = drawPlan(p => plans[id](p, variant), seed + attempt * 101, target);
    if (!joined) continue;
    fallback ??= layout;
    if (abs(layout.floorCount / target - 1) > .1) continue;
    const { startRoom: s, bossRoom: b } = layout;
    const taken = [{ x: s.cx + .5, y: s.cy + .5, r: START_SPACE }, { x: b.cx + .5, y: b.cy + .5, r: BOSS_SPACE }];
    if (!reserveSlots(layout.grid, N, taken, FULL_ATLAS, mulberry32(seed + attempt), {}).short) return layout;
  }
  return fallback;
}
