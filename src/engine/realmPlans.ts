// Hand-made floor plans of the Breach and Legion boss realms. All positions are tile centres.
import { FIELD_TILES as N } from '../data/constants';
import type { LayoutFeature } from '../types';
import { closeNearMisses } from './mapPlans';

const { PI, sin, cos, hypot, abs, max, min, floor } = Math;
export interface Spot { x: number; y: number }
/** A place where monsters wait. `rewards` counts Legion soldiers that carry a reward. */
export interface RealmStop extends Spot { r: number; mobs: number; rares: number; magics: number; chest?: boolean; rewards?: number }
export interface RealmPlan { size: number; grid: Uint8Array; start: Spot; arena: Spot & { r: number }; stops: RealmStop[]; lamps: Spot[]; features: LayoutFeature[] }

type Shape = (x: number, y: number) => number;
const disk = (cx: number, cy: number, r: number): Shape => (x, y) => hypot(x - cx, y - cy) - r;
const rect = (cx: number, cy: number, w: number, h: number): Shape => (x, y) => max(abs(x - cx) - w / 2, abs(y - cy) - h / 2);
const road = (a: Spot, b: Spot, width: number): Shape => (x, y) => {
  const dx = b.x - a.x, dy = b.y - a.y, t = max(0, min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)));
  return hypot(x - a.x - dx * t, y - a.y - dy * t) - width / 2;
};
function carve(shapes: Shape[], start: Spot, coast: Shape = () => 0) {
  const open = new Uint8Array(N * N), grid = new Uint8Array(N * N);
  for (let y = 3; y < N - 3; y++) for (let x = 3; x < N - 3; x++) if (shapes.reduce((d, s) => min(d, s(x, y)), 99) + coast(x, y) <= 0) open[y * N + x] = 1;
  // Fills pinholes and drops single tiles that stick out.
  const old = open.slice();
  for (let i = N; i < N * N - N; i++) {
    const near = old[i - 1] + old[i + 1] + old[i - N] + old[i + N];
    if (near >= 3) open[i] = 1; else if (near < 2) open[i] = 0;
  }
  // Only ground that can be walked to stays.
  const queue = [floor(start.y) * N + floor(start.x)];
  grid[queue[0]] = 1;
  for (const i of queue) for (const step of [1, -1, N, -N]) if (open[i + step] && !grid[i + step]) { grid[i + step] = 1; queue.push(i + step); }
  closeNearMisses(grid);
  return grid;
}

/** Torn islands wind once around the nexus in the middle of the rift. */
export function breachPlan(rand: () => number): RealmPlan {
  const turn = rand() * 2 * PI, way = rand() < .5 ? 1 : -1, wave = rand() * 9, mid = 61;
  const isles = Array.from({ length: 10 }, (_, i) => {
    const a = turn + way * i * .6, d = 47.5 - i * 1.75 + (i % 2 ? -1.2 : 1.2);
    return { x: Math.round(mid + d * cos(a)), y: Math.round(mid + d * sin(a)), r: i ? 8.4 + rand() * .7 : 8.5 };
  });
  const arena = { x: mid, y: mid, r: 17 }, shapes: Shape[] = [disk(mid, mid, 17)], lamps: Spot[] = [];
  isles.forEach((p, i) => {
    shapes.push(disk(p.x, p.y, p.r));
    // Broken-off spurs make every island a different shape.
    for (let k = 0; k < 3; k++) { const a = rand() * 2 * PI; shapes.push(disk(p.x + cos(a) * p.r * .8, p.y + sin(a) * p.r * .8, 2.6 + rand() * 1.6)); }
    const next = isles[i + 1] || arena, d = hypot(next.x - p.x, next.y - p.y), ux = (next.x - p.x) / d, uy = (next.y - p.y) / d;
    // The causeways bend like something pulled them out of line.
    const bend = i < 9 ? (rand() - .5) * 5 : 0, knee = { x: (p.x + next.x) / 2 - uy * bend, y: (p.y + next.y) / 2 + ux * bend };
    shapes.push(road(p, knee, 6.4), road(knee, next, 6.4));
    for (const side of [-1, 1]) lamps.push({ x: p.x + ux * (p.r - 1.6) - uy * side * 3.4, y: p.y + uy * (p.r - 1.6) + ux * side * 3.4 });
  });
  const rough: Shape = (x, y) => .75 * sin(x * .83 + wave + 1.6 * sin(y * .41)) * sin(y * .77 - wave + sin(x * .37)) + .45 * sin(x * 1.7 + y * 1.3 + wave);
  return { size: N, grid: carve(shapes, isles[0], rough), start: isles[0], arena, lamps, features: [],
    stops: isles.slice(1).map((p, i) => ({ ...p, mobs: 22, rares: 4, magics: 6, chest: i % 3 === 1 })) };
}

/** A war road leads from the gate through two forums, past four cohort courts, to the colosseum. */
export function legionPlan(): RealmPlan {
  const mid = 61, start = { x: mid, y: 111 }, arena = { x: mid, y: 23, r: 17 };
  const forum = { x: mid, y: 83, r: 13 }, hall = { x: mid, y: 54, w: 25, h: 17 }, courts = [[29, 84], [93, 84], [29, 54], [93, 54]].map(([x, y]) => ({ x, y }));
  const shapes = [rect(start.x, start.y, 19, 11), rect(mid, 74, 9, 70), disk(forum.x, forum.y, forum.r), rect(hall.x, hall.y, hall.w, hall.h), disk(arena.x, arena.y, arena.r),
    ...courts.map(c => rect(c.x, c.y, 17, 17)), rect(mid, 84, 64, 6), rect(mid, 54, 64, 6), rect(29, 69, 6, 24), rect(93, 69, 6, 24)];
  const troop = (mobs: number) => ({ mobs, rares: Math.round(mobs * .16), magics: Math.round(mobs * .28) });
  const patrol = (x: number, y: number) => ({ x, y, r: 3.6, ...troop(12) });
  const lamps = [116, 100, 68, 43].flatMap(y => [-3.4, 3.4].map(x => ({ x: mid + x, y }))).concat(courts.flatMap(c => [-6.6, 6.6].flatMap(x => [-6.6, 6.6].map(y => ({ x: c.x + x, y: c.y + y })))));
  return { size: N, grid: carve(shapes, start), start, arena, lamps,
    features: [arena, forum].map(c => ({ kind: 'rotunda' as const, x: c.x + .5, y: c.y + .5, r: c.r, turn: 0 })),
    stops: [
      { ...forum, r: 11, ...troop(30), rewards: 2 }, { ...courts[0], r: 7.5, ...troop(30), rewards: 1, chest: true }, { ...courts[1], r: 7.5, ...troop(30), rewards: 1, chest: true },
      { ...hall, r: 7.5, ...troop(30), rewards: 1, chest: true }, { ...courts[2], r: 7.5, ...troop(30), rewards: 2 }, { ...courts[3], r: 7.5, ...troop(30), rewards: 2 },
      patrol(mid, 99), patrol(29, 69), patrol(93, 69), patrol(mid, 67)] };
}
