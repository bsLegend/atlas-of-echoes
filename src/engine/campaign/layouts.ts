// Floor plans of the five campaign environments. Each has several plans of its own, drawn on the same grid as the
// Atlas maps but around a third as large. The last hub holds the objective.
import type { CampaignPlanId, GeneratedLayout } from '../../types';
import { reserveSlots, type Wants } from '../encounterSlots';
import { mulberry32 } from '../grid';
import { drawPlan, type Plan } from '../mapPlans';

const TAU = Math.PI * 2, { sin, cos, hypot, floor, abs } = Math;
/** Hub radii in tiles. `WIDE` fits a Legion, `MID` a Breach or a Ritual. */
const WIDE = 12.4, MID = 8.4, SMALL = 6.4, START = 7, GOAL = 8.4;
type Build = (p: Plan, paths: number) => void;

/** Adds the first `count` of several optional connections, in random order. */
function loops(p: Plan, count: number, options: number[][], width: number, bend: number) {
  const left = options.slice();
  for (let i = 0; i < count && left.length; i++) p.link(left.splice(p.int(0, left.length - 1), 1), width, bend);
}

/** A building or broken wall that fills a rectangle of the floor, clear of the hubs' middles. */
function blocks(p: Plan, kind: 'house' | 'mausoleum', count: number, sizes: number[][], reach: number) {
  for (let tries = 0, placed = 0; tries < 900 && placed < count; tries++) {
    const [w, h] = sizes[p.int(0, sizes.length - 1)], x = p.int(61 - reach, 61 + reach) + (w % 2 ? 0 : .5), y = p.int(61 - reach, 61 + reach) + (h % 2 ? 0 : .5);
    const edge = (a: number, b: number, half: number) => Math.max(0, abs(a - b) - half);
    const near = p.hubs.reduce((d, q) => Math.min(d, hypot(q.x - x, q.y - y) - q.r), 99);
    if (near < -p.hubs[0].r || near > 7 || p.hubs.some((q, i) => hypot(edge(q.x, x, w / 2), edge(q.y, y, h / 2)) < (q.r === WIDE ? WIDE : i ? q.r * .78 : q.r))) continue;
    if (p.holes.some(q => abs((q.ax + q.bx) / 2 - x) < (q.bx - q.ax + w) / 2 + 3 && abs((q.ay + q.by) / 2 - y) < (q.by - q.ay + h) / 2 + 3)) continue;
    p.rect(x, y, w, h, p.holes);
    p.features.push({ kind, x, y, r: Math.min(w, h) / 2, w, h, turn: 0 });
    placed++;
  }
}

/** Uneven lobes, so that no clearing is a plain circle. */
function lobes(p: Plan, low: number, high: number, size: number) {
  for (const q of p.hubs) for (let i = p.int(low, high); i > 0; i--) {
    const a = p.rand() * TAU, d = q.r * (.65 + p.rand() * .4);
    p.disk(q.x + cos(a) * d, q.y + sin(a) * d, size + p.rand() * 2);
  }
}

const plans: Record<CampaignPlanId, readonly Build[]> = {
  // Clearings and winding forest paths.
  grove: [
    (p, paths) => {
      p.hubsAt([[34, 84, START], [54, 78, MID], [40, 57, WIDE], [68, 55, MID], [84, 72, SMALL], [58, 34, SMALL], [84, 40, GOAL]], 2);
      p.link([[0, 1], [0, 2], [1, 3], [2, 5], [3, 4], [3, 6]], 5.6, 5);
      loops(p, paths, [[5, 6], [2, 3], [4, 6]], 5, 4);
    },
    (p, paths) => {
      // A ring of clearings around a thicket that nobody can cross.
      const turn = p.rand() * TAU, sizes = [START, MID, SMALL, GOAL, WIDE, SMALL];
      const at = sizes.map((r, i) => p.hub(61 + 27 * cos(turn + TAU * i / 6), 61 + 27 * sin(turn + TAU * i / 6), r));
      p.ring(at, 5.8, 3);
      for (let i = 0; i < paths; i++) { const a = turn + TAU * (i * 2 + 1) / 6, q = { x: 61 + 39 * cos(a), y: 61 + 39 * sin(a) }; p.disk(q.x, q.y, 4.6); p.path(q, at[i * 2 + 1], 5, 2); }
      p.hubs = at.filter((_, i) => i !== 3).concat(at[3]);
    },
    (p, paths) => {
      p.hubsAt([[61, 92, START], [40, 74, MID], [83, 74, SMALL], [38, 50, SMALL], [80, 50, WIDE], [58, 31, GOAL]], 2);
      p.link([[0, 1], [0, 2], [1, 3], [2, 4], [3, 5], [4, 5]], 5.6, 5);
      loops(p, paths, [[1, 4], [3, 4], [1, 2]], 5, 4);
    }
  ],
  // Square courts, halls and stairs of a temple.
  sanctum: [
    (p, paths) => {
      p.square = true; p.rough = 0;
      p.hub(61, 94, START); p.rect(61, 94, 15, 14);
      p.hub(61, 66, WIDE); p.rect(61, 66, 25.5, 25.5); p.rect(61, 80, 9, 24);
      const side = p.rand() < .5 ? 1 : -1;
      for (const [o, y, r] of [[-1, 66, MID], [1, 66, SMALL]]) { p.hub(61 + side * o * 26, y, r); p.rect(61 + side * o * 26, y, r * 2 + 1, r * 2 + 1); p.rect(61 + side * o * 14, y, 16, 7); }
      if (paths) { p.rect(61 + side * 26, 52, 7, 26); p.rect(61 + side * 15, 38, 26, 7); }
      if (paths > 1) { p.rect(61 - side * 26, 82, 7, 26); p.rect(61 - side * 15, 93, 26, 7); }
      if (paths > 2) { p.rect(61 - side * 26, 50, 7, 26); p.rect(61 - side * 15, 38, 26, 7); }
      p.rect(61, 48, 9, 20);
      p.hub(61, 36, GOAL); p.rect(61, 36, 19, 18);
    },
    (p, paths) => {
      // A cloister: four corner courts around a garden nobody can enter.
      p.square = true; p.rough = 0;
      const d = 22, sizes = [START, WIDE, SMALL, MID], corners = [[-d, d], [d, d], [-d, -d], [d, -d]];
      corners.forEach(([x, y], i) => { p.hub(61 + x, 61 + y, sizes[i]); p.rect(61 + x, 61 + y, sizes[i] * 2 + 1, sizes[i] * 2 + 1); });
      for (const s of [-1, 1]) { p.rect(61 + s * d, 61, 6.5, d * 2); p.rect(61, 61 + s * d, d * 2, 6.5); }
      if (paths) p.rect(61, 61, d * 2, 6);
      if (paths > 1) { p.hub(61, 61, SMALL); p.rect(61, 61, 13, 13); }
      if (paths > 2) p.rect(61, 61, 6, d * 2);
      p.hub(61, 61 - d - 14, GOAL); p.rect(61, 61 - d - 14, 18, 17); p.rect(61, 61 - d - 4, 8, 12);
    },
    (p, paths) => {
      // Courts stepped along a processional way.
      p.square = true; p.rough = 0;
      const h = [[34, 88, START], [34, 64, MID], [58, 64, WIDE], [58, 88, SMALL], [84, 52, MID], [84, 80, SMALL], [84, 31, GOAL]];
      for (const [x, y, r] of h) { p.hub(x, y, r); p.rect(x, y, r * 2 + 1, r * 2 + 1); }
      const join = (a: number, b: number) => { const [x1, y1] = h[a], [x2, y2] = h[b]; p.rect((x1 + x2) / 2, y1, abs(x1 - x2) + 6.5, 6.5); p.rect(x2, (y1 + y2) / 2, 6.5, abs(y1 - y2) + 6.5); };
      join(0, 1); join(1, 2); join(2, 4); join(4, 6); join(3, 2);
      const more = [[0, 3], [3, 5], [5, 4]];
      for (let i = 0; i < Math.max(1, paths); i++) join(more[i][0], more[i][1]);
    }
  ],
  // Round forges and plazas between rivers of lava. Bridges cross them.
  embers: [
    (p, paths) => {
      const h = p.hubsAt([[32, 82, START], [55, 80, MID], [82, 76, SMALL], [38, 55, SMALL], [65, 52, WIDE], [88, 50, SMALL], [62, 27, GOAL]], 1.5);
      const wave = p.rand() * 9;
      for (let x = 10; x < 112; x += 3) p.line({ x, y: 68 + 1.6 * sin(x * .13 + wave) }, { x: x + 3, y: 68 + 1.6 * sin((x + 3) * .13 + wave) }, 3.4, p.holes);
      p.link([[0, 1], [1, 2], [3, 4], [4, 5], [4, 6]], 6, 3);
      for (const [a, b] of [[1, 4], [0, 3], ...(paths ? [[2, 5]] : [])]) p.path(h[a], h[b], 6, 1, p.bridges);
      loops(p, paths - 1, [[3, 6], [5, 6]], 5.5, 4);
      p.features.push({ kind: 'fissure', x: 61, y: 68, r: 1.7, turn: 0, w: 60, h: 3 });
    },
    (p, paths) => {
      // A round plaza with a moat of lava. Streets leave it in every direction.
      const turn = p.rand() * TAU, at = (i: number, d: number) => [61 + d * cos(turn + TAU * i / 5), 61 + d * sin(turn + TAU * i / 5)] as const;
      p.hub(...at(0, 34), START);
      const plaza = p.hub(61, 61, WIDE);
      const rim = [MID, GOAL, SMALL, MID].map((r, i) => p.hub(...at(i + 1, 32), r));
      for (let i = 0; i < 40; i++) { const a = TAU * i / 40, b = TAU * (i + 1) / 40; p.line({ x: 61 + 15.6 * cos(a), y: 61 + 15.6 * sin(a) }, { x: 61 + 15.6 * cos(b), y: 61 + 15.6 * sin(b) }, 2.8, p.holes); }
      const all = [p.hubs[0], ...rim];
      all.forEach(q => p.line(plaza, q, 6, p.bridges));
      p.path(all[0], rim[0], 5.6, 3); p.path(rim[1], rim[2], 5.6, 3);
      if (paths) p.path(rim[0], rim[1], 5.6, 3);
      if (paths > 1) p.path(rim[2], rim[3], 5.6, 3);
      if (paths > 2) p.path(rim[3], all[0], 5.6, 3);
      p.hubs = [all[0], plaza, rim[0], rim[2], rim[3], rim[1]];
    },
    (p, paths) => {
      // Two streets on either side of a lava canal.
      const h = p.hubsAt([[30, 48, START], [54, 44, SMALL], [80, 43, WIDE], [36, 76, MID], [62, 78, SMALL], [90, 76, GOAL]], 1.5);
      for (let x = 14; x < 108; x += 3) p.line({ x, y: 61 + 1.4 * sin(x * .2) }, { x: x + 3, y: 61 + 1.4 * sin((x + 3) * .2) }, 4, p.holes);
      p.link([[0, 1], [1, 2], [3, 4], [4, 5]], 6.4, 3);
      for (const [a, b] of [[0, 3], [2, 5], ...(paths ? [[1, 4]] : [])]) p.path(h[a], h[b], 6, 1, p.bridges);
      if (paths > 1) for (const [x, y] of [[52, 30], [66, 92]].slice(0, paths - 1)) { p.disk(x, y, 5); p.path({ x, y }, y < 61 ? h[1] : h[4], 5, 2); }
    }
  ],
  // Yards, streets and ruined houses under snow.
  frostbound: [
    (p, paths) => {
      p.hubsAt([[34, 88, START], [46, 68, WIDE], [72, 76, MID], [88, 58, SMALL], [60, 46, SMALL], [80, 34, GOAL]], 1.5);
      p.link([[0, 1], [1, 2], [2, 3], [1, 4], [4, 5], [3, 5]], 6.4, 2);
      loops(p, paths - 1, [[0, 2], [3, 4], [2, 4]], 5.6, 2);
      p.rough = 1.4; blocks(p, 'house', 6, [[5, 5], [6, 4], [4, 6]], 36);
    },
    (p, paths) => {
      // A keep inside its walls. The yard goes all the way around it.
      p.rough = 1; p.square = true;
      for (const [x, y, w, h] of [[61, 86, 56, 13], [61, 38, 56, 13], [38, 62, 13, 58], [84, 62, 13, 58]]) p.rect(x, y, w, h);
      p.hub(38, 86, START); p.hub(80, 82, WIDE); p.hub(84, 58, SMALL); p.hub(38, 60, SMALL); p.hub(40, 40, MID);
      if (paths) p.rect(61, 62, 40, 6);
      if (paths > 1) p.rect(61, 62, 6, 40);
      if (paths > 2) { p.rect(100, 62, 14, 6); p.disk(103, 62, 5); }
      blocks(p, 'house', 5, [[4, 4], [5, 4]], 34);
      p.hub(82, 38, GOAL);
    },
    (p, paths) => {
      // Two halves of a village, split by a frozen river with fallen bridges.
      const h = p.hubsAt([[40, 90, START], [36, 66, MID], [40, 40, SMALL], [84, 82, SMALL], [84, 56, WIDE], [78, 30, GOAL]], 1.5);
      for (let y = 10; y < 112; y += 3) p.line({ x: 60 + 2 * sin(y * .12), y }, { x: 60 + 2 * sin((y + 3) * .12), y: y + 3 }, 4, p.holes);
      p.link([[0, 1], [1, 2], [3, 4], [4, 5]], 6.4, 2);
      for (const [a, b] of [[1, 4], [2, 5], ...(paths ? [[0, 3]] : [])]) p.path(h[a], h[b], 6, 1, p.bridges);
      if (paths > 1) { p.disk(22, 54, 5); p.path({ x: 22, y: 54 }, h[1], 5, 1); }
      if (paths > 2) { p.disk(102, 70, 5); p.path({ x: 102, y: 70 }, h[4], 5, 1); }
      p.rough = 1.4; blocks(p, 'house', 5, [[5, 5], [6, 4], [4, 6]], 36);
    }
  ],
  // Islands of broken ground, joined by narrow bridges.
  fracture: [
    (p, paths) => {
      p.hubsAt([[30, 82, START], [50, 90, SMALL], [44, 62, WIDE], [72, 76, MID], [70, 48, SMALL], [92, 60, SMALL], [88, 34, GOAL]], 1.5);
      lobes(p, 2, 3, 3.4);
      p.link([[0, 1], [0, 2], [1, 3], [2, 4], [3, 5], [4, 6]], 4.2, 1);
      loops(p, paths, [[5, 6], [2, 3], [4, 5]], 4.2, 1);
      p.rough = 2.6; p.jagged = .9;
    },
    (p, paths) => {
      // One large island. The others drift around it.
      const turn = p.rand() * TAU, big = p.hub(61, 61, WIDE);
      const rim = [START, SMALL, MID, GOAL, SMALL, SMALL].map((r, i) => p.hub(61 + 31 * cos(turn + TAU * i / 6), 61 + 31 * sin(turn + TAU * i / 6), r));
      lobes(p, 1, 3, 3.4);
      for (const i of [0, 2, 3, 4]) p.line(big, rim[i], 4.2);
      p.path(rim[0], rim[1], 4.2, 1); p.path(rim[1], rim[2], 4.2, 1); p.path(rim[4], rim[5], 4.2, 1);
      if (paths) p.path(rim[2], rim[3], 4.2, 1);
      if (paths > 1) p.path(rim[5], rim[0], 4.2, 1);
      if (paths > 2) p.path(rim[3], rim[4], 4.2, 1);
      p.hubs = [rim[0], big, rim[1], rim[2], rim[4], rim[5], rim[3]];
      p.rough = 2.6; p.jagged = .9;
    },
    (p, paths) => {
      // An arc that breaks into a double strand.
      p.hubsAt([[61, 94, START], [40, 82, SMALL], [34, 58, MID], [46, 34, SMALL], [82, 80, SMALL], [84, 54, WIDE], [68, 28, GOAL]], 1.5);
      lobes(p, 2, 3, 3.4);
      p.link([[0, 1], [1, 2], [2, 3], [3, 6], [0, 4], [4, 5], [5, 6]], 4.2, 2);
      loops(p, paths, [[2, 5], [3, 5], [1, 4]], 4.2, 1);
      p.rough = 2.6; p.jagged = .9;
    }
  ]
};
export const isCampaignPlan = (id: string): id is CampaignPlanId => id in plans;
export const CAMPAIGN_VARIANTS = 3;

/** Steps on foot from one tile to every other, or -1. */
export function walkingDistance(grid: ArrayLike<any>, size: number, from: number) {
  const steps = new Int32Array(grid.length).fill(-1), queue = [from];
  steps[from] = 0;
  for (const i of queue) for (const d of [1, -1, size, -size]) if (grid[i + d] && steps[i + d] < 0) { steps[i + d] = steps[i] + 1; queue.push(i + d); }
  return steps;
}

/** What every layout must have room for. Encounters never ask for more than one of these at once. */
export const CAMPAIGN_WANTS: readonly Wants[] = [
  { legion: 1, shrine: 4, strongbox: 1 }, { breach: 1, ritual: 1, shrine: 1, strongbox: 1 },
  { afterlight: 1, overrealm: 1, abyss: 1, shrine: 1, strongbox: 1 }, { outlaw: 1, expedition: 1, shrine: 4, strongbox: 1 }
];
export const GOAL_SPACE = 5, ARRIVAL = 6;
/** Longest walk in tiles from the arrival to the objective, and to the farthest corner. */
export const MAX_GOAL_WALK = 105, MAX_WALK = 135;

/** Why a drawn layout is not good enough, or an empty string. */
export function layoutFault(l: GeneratedLayout, target: number, seed = 1) {
  const at = (r: { cx: number; cy: number }) => r.cy * l.size + r.cx, { startRoom: s, bossRoom: b } = l;
  if (abs(l.floorCount / target - 1) > .12) return 'size ' + l.floorCount;
  const steps = walkingDistance(l.grid, l.size, at(s)), goal = steps[at(b)];
  if (goal < 34 || goal > MAX_GOAL_WALK) return 'goal ' + goal;
  if (steps.some(v => v > MAX_WALK)) return 'long';
  // A body three tiles wide must get through, so nothing is trapped in a doorway.
  const wide = l.grid.map((v, i) => Number(v && [1, -1, l.size, -l.size].every(d => l.grid[i + d])));
  if (walkingDistance(wide, l.size, at(s))[at(b)] < 0) return 'narrow';
  const taken = [{ x: s.cx + .5, y: s.cy + .5, r: ARRIVAL }, { x: b.cx + .5, y: b.cy + .5, r: GOAL_SPACE }];
  return CAMPAIGN_WANTS.findIndex((wants, i) => reserveSlots(l.grid, l.size, taken, wants, mulberry32(seed + i)).short) + 1 ? 'slots' : '';
}

/** The same seed always gives the same map. Layouts that fail a check are drawn again. */
export function generateCampaignLayout(id: CampaignPlanId, seed: number, target = 2300, paths = 0): GeneratedLayout {
  const list = plans[id], first = floor(mulberry32(seed ^ 0x5bd1e995)() * list.length);
  let fallback: GeneratedLayout;
  for (let attempt = 0; attempt < 24; attempt++) {
    const { layout, joined } = drawPlan(p => list[(first + floor(attempt / 8)) % list.length](p, paths), seed + attempt * 101, target);
    if (!joined) continue;
    fallback ??= layout;
    if (!layoutFault(layout, target, seed + attempt)) return layout;
  }
  return fallback;
}
