// The space around the floors of the Breach, Legion and Simulacrum realms, the Abyssal Depths and the Central Vault.
import { TILE_SIZE as T } from '../../data/constants';
import { runtime } from '../../state/store';
import { tallest } from './beyond';
import { sculpture } from './sculptures';
import type { Dressing } from './surround';

const { PI, min, max, sin, cos, abs, hypot, floor, round, atan2 } = Math;

/** Returns true when the place is one of the realms and has been dressed. */
export function dressRealm(o: Dressing) {
  const build = { rift, legion, dream, throat, vault }[o.look.style as string];
  build?.(o);
  return !!build;
}

/** Void around the floor in random order, so that spacing rules do not favour one side. */
export function outside({ edge, rand }: Dressing, near: number, far: number) {
  const spots: { x: number; z: number; d: number }[] = [];
  for (let z = -10; z < runtime.mapH + 10; z++) for (let x = -10; x < runtime.mapW + 10; x++) {
    const X = (x + .2 + rand() * .6) * T, Z = (z + .2 + rand() * .6) * T, d = edge.at(X, Z);
    if (d > near && d < far) spots.push({ x: X, z: Z, d });
  }
  for (let i = spots.length - 1; i > 0; i--) { const j = floor(rand() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
  return spots;
}
/** Landmarks that keep their distance from each other and rise from below without hiding the floor. */
export function landmarks(o: Dressing, kind: string, near: number, far: number, gap: number, size: () => number, sunk: () => number, tint: string, shade = 1) {
  const { edge, add, rand } = o, placed: { x: number; z: number }[] = [], height = sculpture(kind)?.height || 150;
  for (const { x, z } of outside(o, near, far)) {
    if (placed.some(p => hypot(p.x - x, p.z - z) < gap * T)) continue;
    const s = size(), y = min(sunk(), tallest(max(0, edge.north(x, z) - s * .9)) - height * s - 12);
    // Too deep in the void to be recognised.
    if (y + height * s < -40) continue;
    placed.push({ x, z });
    add(kind, x, z, edge.facing(x, z) + rand() * .5 - .25, s, s, tint, shade, y);
  }
  return placed;
}

/** Torn rock above a sea of violet light. Hands reach for whoever crosses. */
function rift(o: Dressing) {
  const { edge, add, rand, glint, mix, look } = o, { tint } = look;
  for (const { x, z, d } of outside(o, .1, 4)) {
    const turn = edge.facing(x, z) + PI + rand() * .8 - .4;
    if (d < .8) add('crag', x, z, turn, 1 + rand() * .3, 1.5, tint, .9, -186 - rand() * 14);
    else if (d < 2.4 && rand() < .45) add('crag', x, z, turn, 1.1 + rand() * .5, 1.2 + rand() * .4, tint, .7, -300 - rand() * 60);
    if (d < .6 && rand() < .3) { const s = min(.35 + rand() * .55, tallest(edge.north(x, z)) / 70); if (s > .16) add('crystal', x, z, rand() * 6, s, s * 1.2, mix(glint, '#ffffff', .15), 1, -4); }
  }
  landmarks(o, 'rifthand', 1.5, 5, 8.5, () => 1.5 + rand() * .9, () => -120 - rand() * 60, '#d8c4ea', 1.15);
}

/** A stone causeway above golden mist, lined with railings. Colossal soldiers stand in the haze. */
function legion(o: Dressing) {
  const { edge, add, fire, rand, look } = o, { tint } = look, { grid, mapW: w } = runtime;
  const at = (x: number, z: number) => grid[z * w + x] === 1, halls = runtime.mapFeatures.filter(f => f.kind === 'rotunda');
  const rail = (x: number, z: number, turn: number) => { add('balustrade', x, z, turn, 1.02, .94, tint); add('quay', x, z, turn + PI, 1.02, 1, tint); };
  let run = 0;
  for (let z = 1; z < w - 1; z++) for (let x = 1; x < w - 1; x++) {
    if (at(x, z) || halls.some(f => hypot(x + .5 - f.x, z + .5 - f.y) < f.r + 1.3)) continue;
    const X = (x + .5) * T, Z = (z + .5) * T;
    if (at(x, z + 1)) {
      run++;
      add('arcade', X, Z, 0, 1, 1, tint);
      if (run % 5 === 2) add('standard', X, Z + T * .72, 0, .95, .95, '#ffffff'); else if (run % 5 === 4) fire('brazier', X, Z + T * .85);
    }
    if (at(x, z - 1)) rail(X, Z - T * .06, PI);
    for (const side of [-1, 1]) if (at(x + side, z)) {
      rail(X + side * T * .06, Z, side * PI / 2);
      // Honour guard along the road.
      if (z % 7 === 3 && !at(x, z - 1) && !at(x, z + 1) && edge.north(X, Z) * T > 190) { add('centurion', X - side * 8, Z, side * PI / 2 * .5, .78, .78, tint, 1.1); add('quay', X - side * 26, Z + 26, 0, .9, 1, tint); }
    }
  }
  for (const f of halls) {
    const n = round(2 * PI * (f.r + .4));
    for (let i = 0; i < n; i++) {
      const a = 2 * PI * i / n, c = cos(a), s = sin(a), X = (f.x + c * (f.r + .4)) * T, Z = (f.y + s * (f.r + .4)) * T;
      if (at(floor(f.x + c * (f.r + 1.7)), floor(f.y + s * (f.r + 1.7)))) continue;
      const turn = atan2(-c, -s);
      if (s < .12) {
        add('arcade', X + c * 10, Z + s * 10, turn, 1.02, 1.12, tint);
        if (i % 6 === 3) add('standard', X - c * 34, Z - s * 34, turn, 1.05, 1.05, '#ffffff');
      } else rail(X, Z, turn);
    }
  }
  landmarks(o, 'centurion', 2.6, 8.5, 7.5, () => 2 + rand() * .7, () => -190 - rand() * 50, tint, .82);
}

/** A clearing in silver fog, ringed by what is left of the mirror. */
function dream(o: Dressing) {
  const { edge, add, rand, look } = o, { tint } = look;
  const put = (kind: string, x: number, z: number, size: number, turn: number, least: number, color = tint, shade = 1) => {
    const s = min(size, tallest(edge.north(x, z)) / (sculpture(kind)?.height || 90));
    if (s >= least) add(kind, x, z, turn, s, s, color, shade);
    return s >= least;
  };
  for (const { x, z, d } of outside(o, .15, 9)) {
    const turn = edge.facing(x, z) + rand() * .8 - .4, roll = rand();
    if (d < 1) { if (roll > .62 || !put('mirrorshard', x, z, .6 + rand() * .45, turn, .3, '#ffffff')) put('boulder', x, z, .5 + rand() * .5, rand() * 6, .2); }
    else if (roll < .1) put('mirrorshard', x, z, 1.3 + rand() * 1.2, turn, .5, '#ffffff', .95);
    else if (roll < .26) put('deadtree', x, z, 1.3 + rand() * .8, rand() * 6, .5, '#8d8c9c');
    else if (roll < .3) put('monolith', x, z, 1.1 + rand() * .6, turn, .5);
  }
}

/** Ledges along the walls of a bottomless throat, ribbed like the inside of a beast. Something dead looks up from below. */
function throat(o: Dressing) {
  const { edge, add, rand, glint, mix, look, world } = o, { tint } = look, bone = '#e6e2cc';
  const eyes = (x: number, y: number, z: number, s: number) => { for (const side of [-1, 1]) world.torches.push({ x: x + side * 18 * s, y: y + 81 * s, z: z + 34 * s, power: .9, color: [.45, 1, .3] }); };
  const skull = (x: number, z: number, s: number, y: number) => { add('abyssskull', x, z, 0, s, s, bone, 1.1, y); eyes(x, y, z, s); };
  // The great skull lies in the middle of the ring of ledges, a second one behind the lich.
  let pit = { x: 0, z: 0, d: 0 };
  for (let z = 48; z < 78; z++) for (let x = 44; x < 79; x++) { const d = edge.at(x * T, z * T); if (d > pit.d) pit = { x: x * T, z: z * T, d }; }
  const sizeOf = min(4.4, pit.d * T / 105), arena = runtime.depthsState?.bossArena;
  if (sizeOf > 1.5) skull(pit.x, pit.z, sizeOf, -118 * sizeOf + 20);
  if (arena) skull(arena.x, arena.y - 15.6 * T, 3.1, -150);
  const taken = [{ x: pit.x, z: pit.z, r: sizeOf * 105 }, ...(arena ? [{ x: arena.x, z: arena.y - 15.6 * T, r: 330 }] : [])];
  const free = (x: number, z: number, r = 0) => taken.every(t => hypot(t.x - x, t.z - z) > t.r + r);
  const ribs: { x: number; z: number }[] = [];
  for (const { x, z, d } of outside(o, .1, 5)) {
    const facing = edge.facing(x, z), turn = facing + PI + rand() * .8 - .4, behind = cos(facing) > .55 && edge.north(x, z) > 5;
    if (d < .8) add('crag', x, z, turn, 1 + rand() * .3, 1.5, tint, .9, -186 - rand() * 14);
    else if (d < 2.4 && rand() < .42) add('crag', x, z, turn, 1.1 + rand() * .5, 1.2 + rand() * .4, tint, .68, -300 - rand() * 60);
    // The cave wall closes the view up-screen.
    if (behind && d > .9 && d < 3.4 && free(x, z, 40) && rand() < .5) add(rand() < .7 ? 'crag' : 'stalagmite', x, z, facing + rand() * .6 - .3, 1.2 + rand() * .5, 2.1 + rand() * .7 + d * .22, tint, .82, -150 - rand() * 30);
    if (d > .35 && d < .8 && free(x, z) && ribs.every(p => hypot(p.x - x, p.z - z) > 3.1 * T)) {
      const s = min(1.05 + rand() * .3, tallest(edge.north(x, z)) / 165);
      if (s > .42) { ribs.push({ x, z }); add('abyssrib', x, z, facing, s, s, bone, 1.05, -6); continue; }
    }
    if (d < .6 && rand() < .22) { const s = min(.3 + rand() * .5, tallest(edge.north(x, z)) / 70); if (s > .16) add('crystal', x, z, rand() * 6, s, s * 1.2, mix(glint, '#ffffff', .15), 1, -4); }
  }
  for (const p of landmarks(o, 'soulspire', 1.8, 5, 8, () => 1.7 + rand() * .9, () => -130 - rand() * 50, tint, 1.1)) world.torches.push({ ...p, y: 30, power: .8, color: [.45, 1, .3] });
}

/** A bank vault: riveted steel and marble, walls of deposit boxes, and the great round door behind the Director. */
function vault(o: Dressing) {
  const { add, rand, look: { tint } } = o, { grid, mapW: w } = runtime;
  const at = (x: number, z: number) => grid[z * w + x] === 1, hall = runtime.mapFeatures.find(f => f.kind === 'rotunda');
  const stacks = runtime.mapFeatures.filter(f => f.kind === 'bullion'), doors: { x: number; z: number; half: number }[] = [];
  const door = (x: number, z: number, size: number) => { doors.push({ x, z, half: 100 * size }); add('vaultdoor', x, z, 0, size, size, '#ffffff', 1.1); };
  const covered = (x: number, z: number) => doors.some(d => abs(d.x - x) < d.half - T * .3 && abs(d.z - z) < T);
  if (hall) {
    door(hall.x * T, (hall.y - hall.r - .42) * T, 1.62);
    // The wall of the counting hall, on either side of the passage.
    let z = floor(stacks[0].y); while (at(floor(hall.x) - 7, z - 1)) z--;
    for (const side of [-1, 1]) door((hall.x + side * 6.5) * T, (z - .42) * T, .95);
  }
  for (const f of stacks) add('bullion', f.x * T, f.y * T, 0, 1.12, 1.12);
  for (let z = 1; z < w - 1; z++) for (let x = 1; x < w - 1; x++) {
    if (at(x, z) || hall && hypot(x + .5 - hall.x, z + .5 - hall.y) < hall.r + 1.3 || stacks.some(f => abs(x + .5 - f.x) < 2 && abs(z + .5 - f.y) < 1)) continue;
    const X = (x + .5) * T, Z = (z + .5) * T, wall = hall && abs(x + .5 - hall.x) > 19 ? 'depositwall' : 'vaultwall';
    if (at(x, z + 1) && !covered(X, Z)) add(wall, X, Z + 14, 0, 1, 1.1, tint);
    if (at(x, z - 1)) add('vaultrail', X, Z - T * .36, PI, 1, 1, tint);
    for (const side of [-1, 1]) if (at(x + side, z)) add(wall, X + side * 14, Z, side * PI / 2, 1, 1.1, tint);
    // Spoils in the corners of the deposit rooms.
    if (wall === 'depositwall' && at(x, z + 1) && rand() < .3) add(rand() < .75 ? 'coinheap' : 'bullion', X, Z + T * .95, 0, .8, .8);
  }
  if (!hall) return;
  const n = round(2 * PI * (hall.r + .35));
  for (let i = 0; i < n; i++) {
    const a = 2 * PI * i / n, c = cos(a), s = sin(a), X = (hall.x + c * (hall.r + .35)) * T, Z = (hall.y + s * (hall.r + .35)) * T;
    if (at(floor(hall.x + c * (hall.r + 1.7)), floor(hall.y + s * (hall.r + 1.7))) || covered(X, Z)) continue;
    const turn = atan2(-c, -s);
    if (s < .12) {
      add(i % 6 < 3 ? 'depositwall' : 'vaultwall', X, Z, turn, 1.01, 1.25, tint);
      if (abs(c) > .3 && i % 2) add(i % 6 === 1 ? 'bullion' : 'coinheap', X - c * T * 1.05, Z - s * T * 1.05, turn, i % 6 === 1 ? .85 : 1.15);
    } else add('vaultrail', X - c * 8, Z - s * 8, turn, 1.01, 1, tint);
  }
}
