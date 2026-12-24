// Reserves ground for league encounters and map objects, so that none of them ever share a spot.
import { distanceTo } from './grid';

/** Sizes in tiles. `space` is ground nothing else may enter, `clear` the open floor around the
 *  centre. `route` adds a chain of points: how many, shortest and longest step, and its width. */
export interface Footprint { space: number; clear: number; route?: [count: number, near: number, far: number, width: number] }
export interface Slot { x: number; y: number; space: number; route?: { x: number; y: number }[] }
export interface Circle { x: number; y: number; r: number }

export const FOOTPRINTS = {
  legion: { space: 11.3, clear: 11.3 },
  breach: { space: 7.4, clear: 7.4 },
  ritual: { space: 7.25, clear: 7.25 },
  outlaw: { space: 5.2, clear: 3.2 },
  expedition: { space: 4.4, clear: 3.2 },
  djinn: { space: 2.8, clear: 2 },
  boss: { space: 2.6, clear: 1.6 },
  abyss: { space: 2.6, clear: 2, route: [4, 3.5, 6.2, 1.3] },
  afterlight: { space: 2.6, clear: 2, route: [4, 3, 4.8, 1.3] },
  arcana: { space: 2.5, clear: 2 },
  mirage: { space: 2.4, clear: 2 },
  shrine: { space: 2.2, clear: 1.6 },
  overrealm: { space: 2, clear: 1.3 },
  pack: { space: 1.8, clear: 1.6 },
  strongbox: { space: 1.8, clear: 1.3 },
  chest: { space: 1, clear: 1 }
} satisfies Record<string, Footprint>;
export type SlotKind = keyof typeof FOOTPRINTS;
export type Wants = Partial<Record<SlotKind, number>>;

/** The most a full Atlas asks of one map. Every map layout must have room for all of it. */
export const FULL_ATLAS: Wants = { arcana: 5, legion: 2, breach: 2, ritual: 3, outlaw: 2, expedition: 2, abyss: 2, afterlight: 2, mirage: 1, shrine: 3, overrealm: 1, strongbox: 3, chest: 2 };

export const START_SPACE = 7, BOSS_SPACE = 8;
const gap = .4, { hypot, floor, cos, sin, PI } = Math;

/** Every circle a placed encounter covers, including the stops along its route. */
export function footprint(kind: SlotKind, x: number, y: number, route?: { x: number; y: number }[]): Circle[] {
  const shape: Footprint = FOOTPRINTS[kind], circles = [{ x, y, r: shape.space }];
  for (let i = 1; route && i < route.length; i++) for (const t of [.5, 1]) {
    const a = route[i - 1], b = route[i];
    circles.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, r: shape.route?.[3] ?? 1 });
  }
  return circles;
}

/** Places the largest encounters first. `short` counts those that found no room. Positions are in tiles. */
export function reserveSlots(grid: Uint8Array, size: number, taken: Circle[], wants: Wants, rand: () => number, stops: Partial<Record<SlotKind, number>> = {}) {
  const wall = distanceTo(size, i => !grid[i]);
  const kinds = (Object.keys(FOOTPRINTS) as SlotKind[]).filter(kind => wants[kind] > 0);
  const floorAt = new Map(kinds.map(kind => {
    const tiles: number[] = [];
    for (let i = 0; i < wall.length; i++) if (wall[i] - .71 >= FOOTPRINTS[kind].clear) tiles.push(i);
    return [kind, tiles];
  }));

  const attempt = (tight = 1) => {
    const used = [...taken], slots: Partial<Record<SlotKind, Slot[]>> = {};
    let short = 0;
    const free = (x: number, y: number, r: number, pad = gap) => used.every(c => hypot(c.x - x, c.y - y) >= (c.r + r) * tight + pad);
    const walk = (x: number, y: number, [, near, far, width]: Footprint['route'], count: number) => {
      const route = [{ x, y }];
      let heading = rand() * 2 * PI;
      while (route.length <= count) {
        const from = route[route.length - 1];
        let next;
        for (let tries = 0; tries < 40 && !next; tries++) {
          // Keeps going forward while it can, then looks further and further to the side.
          const angle = heading + (rand() - .5) * (.9 + tries * .15), step = near + rand() * (far - near);
          const to = { x: from.x + cos(angle) * step, y: from.y + sin(angle) * step };
          let open = route.slice(0, -1).every(p => hypot(p.x - to.x, p.y - to.y) > 2.8);
          for (let i = 1; i <= 8 && open; i++) {
            const px = from.x + (to.x - from.x) * i / 8, py = from.y + (to.y - from.y) * i / 8;
            open = wall[floor(py) * size + floor(px)] >= 1.4 && free(px, py, width, 0);
          }
          if (open) { next = to; heading = angle; }
        }
        if (!next) return null;
        route.push(next);
      }
      return route;
    };
    for (const kind of kinds) {
      const shape: Footprint = FOOTPRINTS[kind], tiles = floorAt.get(kind);
      for (let n = 0; n < wants[kind]; n++) {
        const from = floor(rand() * tiles.length), limit = shape.route ? Math.min(400, tiles.length) : tiles.length;
        let slot: Slot;
        // A large prime step visits every tile once, in an order that looks random.
        for (let k = 0; k < limit && !slot; k++) {
          const i = tiles[(from + k * 7919) % tiles.length], x = i % size + .5, y = floor(i / size) + .5;
          if (!free(x, y, shape.space)) continue;
          const route = shape.route && walk(x, y, shape.route, stops[kind] ?? shape.route[0]);
          if (shape.route && !route) continue;
          slot = { x, y, space: shape.space, ...(route && { route }) };
        }
        if (!slot) { short++; continue; }
        (slots[kind] ??= []).push(slot);
        used.push(...footprint(kind, slot.x, slot.y, slot.route));
      }
    }
    return { slots, short };
  };

  let best = attempt();
  for (let i = 0; i < 16 && best.short; i++) {
    const next = attempt();
    if (next.short < best.short) best = next;
  }
  // Far more encounters than any Atlas grants: stand closer together, but never on the same spot.
  for (const tight of [.8, .6]) if (best.short) {
    const next = attempt(tight);
    if (next.short < best.short) best = next;
  }
  return best;
}
