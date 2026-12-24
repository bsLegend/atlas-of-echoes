// Hand-made floor plans of the Breach and Legion boss realms, the Abyssal Depths and the Central Vault. All positions are tile centres.
import { FIELD_TILES as N, TILE_SIZE } from '../data/constants';
import type { LayoutFeature } from '../types';
import { closeNearMisses } from './mapPlans';
import { isWalkable } from './placement';

const { PI, sin, cos, hypot, abs, max, min, floor } = Math;
export interface Spot { x: number; y: number }
/** A place where monsters wait. `rewards` counts Legion soldiers that carry a reward. */
export interface RealmStop extends Spot { r: number; mobs: number; rares: number; magics: number; chest?: boolean; rewards?: number }
export interface RealmPlan { size: number; grid: Uint8Array; start: Spot; arena: Spot & { r: number }; stops: RealmStop[]; lamps: Spot[]; features: LayoutFeature[] }

/** A random free spot of a stop in pixels, or null when none was found. */
export function spotInStop(stop: RealmStop) {
  for (let tries = 0; tries < 12; tries++) {
    const a = Math.random() * 2 * PI, r = Math.sqrt(Math.random()) * max(1, stop.r - 1.5);
    const x = (stop.x + .5 + cos(a) * r) * TILE_SIZE, y = (stop.y + .5 + sin(a) * r) * TILE_SIZE;
    if (isWalkable(x, y)) return { x, y };
  }
  return null;
}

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

/** Two ledges run around a bottomless throat and meet again below the sanctuary of the lich. */
export function depthsPlan(rand: () => number): RealmPlan {
  const flip = rand() < .5, wave = rand() * 9;
  const at = (x: number, y: number, r: number) => ({ x: (flip ? N - 1 - x : x) + Math.round(rand() * 2 - 1), y: y + Math.round(rand() * 2 - 1), r });
  const start = at(27, 98, 6.8), fork = at(31, 78, 7.6), west = at(35, 53, 8), rise = at(55, 35, 6), south = at(56, 90, 8), east = at(82, 74, 8.2), arena = at(86, 36, 13);
  const shapes: Shape[] = [], lamps: Spot[] = [], stops: RealmStop[] = [];
  for (const p of [start, fork, west, rise, south, east, arena]) {
    shapes.push(disk(p.x, p.y, p.r));
    if (p !== arena) for (let k = 0; k < 3; k++) { const a = rand() * 2 * PI; shapes.push(disk(p.x + cos(a) * p.r * .75, p.y + sin(a) * p.r * .75, 2.4 + rand() * 1.4)); }
  }
  for (const [a, b] of [[start, fork], [fork, west], [west, rise], [rise, arena], [fork, south], [south, east], [east, arena]]) {
    const d = hypot(b.x - a.x, b.y - a.y), ux = (b.x - a.x) / d, uy = (b.y - a.y) / d, bend = (rand() - .5) * 4, knee = { x: (a.x + b.x) / 2 - uy * bend, y: (a.y + b.y) / 2 + ux * bend };
    shapes.push(road(a, knee, 5.6), road(knee, b, 5.6));
    for (const side of [-1, 1]) lamps.push({ x: a.x + ux * (a.r - 1.4) - uy * side * 3, y: a.y + uy * (a.r - 1.4) + ux * side * 3 });
  }
  const wing = (p: RealmStop | (Spot & { r: number }), mobs: number, chest = false) => stops.push({ x: p.x, y: p.y, r: p.r, mobs, rares: Math.round(mobs / 6), magics: Math.round(mobs * .28), chest });
  wing(fork, 13); wing(west, 19, true); wing(rise, 11); wing(south, 19, true); wing(east, 19, true);
  const rough: Shape = (x, y) => .7 * sin(x * .79 + wave + 1.5 * sin(y * .43)) * sin(y * .81 - wave + sin(x * .39)) + .4 * sin(x * 1.6 + y * 1.4 + wave);
  return { size: N, grid: carve(shapes, start, rough), start, arena, lamps, features: [], stops };
}

/** Lobby, security corridor, counting hall with a deposit room on either side, and the round vault behind the great door. */
export function vaultPlan(): RealmPlan {
  const mid = 61, start = { x: mid, y: 97 }, hall = { x: mid, y: 70 }, rooms = [{ x: 33, y: 70 }, { x: 89, y: 70 }], arena = { x: mid, y: 38, r: 13 };
  const shapes = [rect(start.x, start.y, 17, 11), rect(mid, 85, 7, 16), rect(hall.x, hall.y, 23, 17), ...rooms.map(r => rect(r.x, r.y, 15, 15)), rect(mid, 70, 44, 5), rect(mid, 56, 7, 14), disk(arena.x, arena.y, arena.r)];
  // Pallets of gold stand in the counting hall.
  const features: LayoutFeature[] = [[-6, -4], [6, -4], [-6, 4], [6, 4]].map(([x, y]) => ({ kind: 'bullion' as const, x: mid + x + .5, y: hall.y + y + .5, r: 1.5, turn: 0, w: 3, h: 1 }));
  const grid = carve(shapes, start);
  for (const f of features) for (let x = -1; x < 2; x++) grid[floor(f.y) * N + floor(f.x) + x] = 0;
  features.push({ kind: 'rotunda', x: arena.x + .5, y: arena.y + .5, r: arena.r, turn: 0 });
  const post = (x: number, y: number) => [-1, 1].map(s => ({ x: mid + s * x, y }));
  const lamps = [...post(7, 93), ...post(7, 101), ...post(2.8, 80), ...post(10, 63), ...post(10, 77), ...post(2.8, 53), ...rooms.flatMap(r => [-6, 6].flatMap(x => [-6, 6].map(y => ({ x: r.x + x, y: r.y + y }))))];
  const troop = (mobs: number) => ({ mobs, rares: 3, magics: Math.round(mobs * .33) });
  return { size: N, grid, start, arena, lamps, features,
    stops: [{ ...hall, r: 9, ...troop(20), chest: true }, ...rooms.map(r => ({ ...r, r: 7, ...troop(20), chest: true }))] };
}
