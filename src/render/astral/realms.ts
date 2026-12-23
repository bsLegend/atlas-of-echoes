// The space around the floors of the Breach, Legion and Simulacrum realms.
import { TILE_SIZE as T } from '../../data/constants';
import { runtime } from '../../state/store';
import { tallest } from './beyond';
import { sculpture } from './sculptures';
import type { Dressing } from './surround';

const { PI, min, max, sin, cos, hypot, floor, round, atan2 } = Math;

/** Returns true when the place is one of the realms and has been dressed. */
export function dressRealm(o: Dressing) {
  const build = { rift, legion, dream }[o.look.style as string];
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
