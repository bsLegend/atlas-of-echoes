// The five environments of the Constellation Path and the Celestial Crucible: what stands around their floors,
// and what drifts through the air above them. Every later constellation lets a little more starlight in.
import { TILE_SIZE as T } from '../../data/constants';
import { walkingDistance } from '../../engine/campaign/layouts';
import { CHART_COUNT } from '../../data/campaign';
import type { Surrounding } from '../../data/surroundings';
import { runtime } from '../../state/store';
import { plumes, tallest } from './beyond';
import { Glow, Spark, type Fx } from './fx';
import { landmarks, outside } from './realms';
import { sculpture } from './sculptures';
import { rgb } from './shared';
import type { Dressing } from './surround';

const { PI, min, sin, cos, hypot, round } = Math, TAU = 2 * PI;

/** Returns true when the place belongs to the campaign and has been dressed. */
export function dressCampaign(o: Dressing) {
  const build = { grove, sanctum, embers, frost, fracture, crucible }[o.look.style as string];
  if (!build) return false;
  build(o, (runtime.campaign?.chart ?? 0) / (CHART_COUNT - 1));
  for (const s of runtime.campaign?.seals ?? []) o.add('starseal', s.x, s.y, 0, 1.5, 1.1, '#ffffff', 1, -5);
  return true;
}

interface Spot { x: number; z: number }
const apart = (list: Spot[], x: number, z: number, tiles: number) => list.every(p => hypot(p.x - x, p.z - z) > tiles * T);
/** Largest size at which a model stays below the line of sight, or 0 if that is under `least`. */
function room({ edge }: Dressing, kind: string, x: number, z: number, size: number, least: number) {
  const s = min(size, tallest(edge.north(x, z)) / (sculpture(kind)?.height || 80));
  return s < least ? 0 : s;
}
function put(o: Dressing, kind: string, x: number, z: number, size: number, turn: number, least: number, tint = '#ffffff', shade = 1, sunk = 0) {
  const s = room(o, kind, x, z, size, least);
  if (s) o.add(kind, x, z, turn, s, s, tint, shade, sunk * s);
  return s;
}
/** Places one model per clearing along the edge. The models face the floor. */
function line(o: Dressing, kinds: string[], near: number, far: number, gap: number, size: () => number, least: number, sunk = 0, taken: Spot[] = []) {
  const placed: Spot[] = [];
  for (const { x, z } of outside(o, near, far)) {
    if (!apart(placed, x, z, gap) || !apart(taken, x, z, 2.2)) continue;
    const kind = kinds[placed.length % kinds.length];
    if (put(o, kind, x, z, size(), o.edge.facing(x, z) + o.rand() * .3 - .15, least, '#ffffff', 1, sunk)) placed.push({ x, z });
  }
  taken.push(...placed);
  return placed;
}
const lamp = (o: Dressing, x: number, y: number, z: number, color: string, power = .5, reach = 0) => o.world.torches.push({ x, y, z, power, color: rgb(color), ...(reach && { reach }) });
/** Broken cliffs that carry a floor above the clouds. */
function cliffs(o: Dressing, kind: string, tint: string) {
  const { edge, add, rand } = o;
  for (const { x, z, d } of outside(o, .1, 3.6)) {
    const turn = edge.facing(x, z) + PI + rand() * .8 - .4;
    if (d < .8) add(kind, x, z, turn, 1 + rand() * .3, 1.5, tint, .9, -186 - rand() * 14);
    else if (d < 2.4 && rand() < .45) add('crag', x, z, turn, 1.15 + rand() * .5, 1.3 + rand() * .4, tint, .6, -310 - rand() * 60);
  }
}

/** Old flagstones on the way from the arrival to the objective and to every seal. They come and go under the moss. */
function paths({ add, rand }: Dressing) {
  const { grid, mapW: w, player, campaign } = runtime, goals = campaign ? [campaign.goal, ...campaign.seals] : [];
  const steps = walkingDistance(grid, w, Math.floor(player.y / T) * w + Math.floor(player.x / T)), used = new Set<number>();
  for (const g of goals) {
    let i = Math.floor(g.y / T) * w + Math.floor(g.x / T);
    for (let n = 0; steps[i] > 0 && n < 400; n++) {
      if (used.has(i)) break;
      used.add(i);
      const x = (i % w + .5) * T, z = (Math.floor(i / w) + .5) * T, wind = 26 * sin(n * .35);
      if (rand() < .8) add('mosspath', x + wind + rand() * 14 - 7, z + wind * .6 + rand() * 14 - 7, rand() * 6, 1.05 + rand() * .3, 1, '#e4e6d6');
      if (rand() < .3) add('mosspath', x - wind + 40 * (rand() - .5), z + 52, rand() * 6, .8 + rand() * .3, 1, '#d6dac6', .9);
      // Diagonals first, so the way does not follow the tiles.
      i = [w + 1, w - 1, 1 - w, -w - 1, 1, -1, w, -w].map(k => i + k).filter(k => steps[k] >= 0).reduce((a, b) => steps[b] < steps[a] ? b : a);
    }
  }
}

/** Forgotten Grove: old trees, ruins under moss, and plants that glow in the dark between them. */
function grove(o: Dressing, late: number) {
  const { edge, rand, tree, mix, glint, look: { tint } } = o, taken: Spot[] = [];
  paths(o);
  line(o, ['mossruin', 'elder', 'starstone', 'elder'], .95, 2.6, 5.4, () => 1.1 + rand() * .5, .5, 0, taken);
  for (const { x, z, d } of outside(o, .12, 9)) {
    const roll = rand(), turn = edge.facing(x, z);
    if (d < 1.1) {
      if (roll < .3 && put(o, 'bloom', x, z, .7 + rand() * .7, rand() * 6, .3)) { if (roll < .17) lamp(o, x, 20, z, '#4fd8ff', .45, 170); }
      else if (roll < .55) put(o, 'crag', x, z, .32 + rand() * .45, turn, .18, tint);
      else if (roll < .62 + .1 * late) put(o, 'crystal', x, z, .4 + rand() * .5, rand() * 6, .2, mix(glint, '#ffffff', .2));
      else if (roll < .8) put(o, 'boulder', x, z, .3 + rand() * .4, rand() * 6, .15, tint);
    }
    if (d > .5 && apart(taken, x, z, 1.5)) {
      const s = rand();
      if (s < .2) put(o, 'elder', x, z, .8 + rand() * .7, rand() * 6, .45, '#d6cfc4', .85);
      else if (s < .8) tree(x, z, d);
      else if (s < .88 && d > 1.4) put(o, 'peak', x, z, .8 + rand() * .6, turn, .45, tint, .8);
    }
  }
}

/** Shattered Sanctum: a marble temple with nothing below it but the evening. */
function sanctum(o: Dressing, late: number) {
  const { add, fire, rand, look: { tint } } = o, { grid, mapW: w, mapH: h } = runtime;
  const at = (x: number, z: number) => x >= 0 && z >= 0 && x < w && z < h && grid[z * w + x] === 1;
  cliffs(o, 'crag', tint);
  let run = 0;
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
    if (at(x, z)) continue;
    const S = at(x, z + 1), N = at(x, z - 1), E = at(x + 1, z), W = at(x - 1, z), X = (x + .5) * T, Z = (z + .5) * T;
    if (!(S || N || E || W)) continue;
    if (S) {
      run++;
      // Every wall has fallen somewhere, more of it on the later charts.
      if (rand() < .14 + .1 * late) { add('rubble', X, Z + 10, rand() * 6, 1.3, 1.1, '#cfc7b8'); if (rand() < .4) add('broken', X, Z, rand() * 6, 1, .9, '#d8d0c2'); }
      else add('templebay', X, Z - 8, 0, 1, 1.12);
      if (run % 7 === 3) fire('brazier', X, Z + T * .8); else if (run % 7 === 6) fire('candles', X + 14, Z + T * .72);
    }
    for (const [open, turn, side] of [[E, PI / 2, 1], [W, -PI / 2, -1]] as const) if (open) {
      if (rand() < .3 + .1 * late) add('rubble', X, Z, rand() * 6, 1.2, .9, '#cfc7b8'); else add('templebay', X - side * 8, Z, turn, 1, S ? 1.12 : .82 + rand() * .2);
      if (z % 9 === 4) fire('brazier', X + side * T * .82, Z);
    }
    if (N && !S) { if (rand() < .75) add('balustrade', X, Z - T * .3, 0, 1, .95, '#e8dfcd'); else add('rubble', X, Z - T * .3, rand() * 6, .8, .5, '#cfc7b8'); }
  }
  const taken = landmarks(o, 'starbearer', 1.7, 4.2, 7, () => 1.35 + rand() * .7, () => -70 - rand() * 60, '#ffffff');
  for (const [kind, gap, size, sunk] of [['templestair', 9, 1.5, -150], ['staraltar', 11, 1.8, -120]] as const) landmarks(o, kind, 2.4, 6, gap, () => size + rand() * .5, () => sunk - rand() * 60, '#ffffff', .9);
  for (const { x, z } of outside(o, .7, 6.5)) if (rand() < .05 + .03 * late && apart(taken, x, z, 1.8)) {
    const s = .5 + rand() * 1.1, y = min(20 + rand() * 90, tallest(o.edge.north(x, z)) - 60 * s);
    if (y > -120) add('floatstone', x, z, rand() * 6, s, s, '#ffffff', 1, y);
  }
}

/** Emberfall Depths: basalt, iron and a buried city in a lake of lava. */
function embers(o: Dressing, late: number) {
  const { edge, fire, rand, look: { tint } } = o, taken: Spot[] = [];
  line(o, ['minerig', 'forgewall', 'basalt', 'forgewall', 'minerig'], .85, 1.7, 5, () => 1.15 + rand() * .3, .5, -4, taken);
  line(o, ['brokenbridge'], 1.5, 3.4, 9, () => 1.2 + rand() * .3, .7, -8, taken);
  for (const { x, z, d } of outside(o, .12, 9)) {
    const roll = rand(), turn = edge.facing(x, z);
    if (d < .75) {
      if (roll < .5) put(o, 'crag', x, z, .3 + rand() * .42, turn, .16, tint);
      else if (roll < .62 + .08 * late && put(o, 'embercrystal', x, z, .5 + rand() * .5, rand() * 6, .28)) lamp(o, x, 18, z, '#ff7a30', .5, 190);
      else if (roll > .95 && edge.north(x, z) > 1.5) fire('brazier', x, z);
      continue;
    }
    if (!apart(taken, x, z, 1.8)) continue;
    if (roll < .1) put(o, 'basalt', x, z, .8 + rand() * .9, rand() * 6, .35, '#ffffff', 1, -6);
    else if (roll < .17) put(o, 'crag', x, z, .8 + rand() * .9, turn, .3, tint, .8);
    else if (roll < .19) put(o, 'pillar', x, z, 1.2 + rand() * .4, rand() * 6, .5, '#5a4a46', 1, -10);
    else if (roll < .205 + .02 * late) put(o, 'embercrystal', x, z, 1 + rand() * .8, rand() * 6, .4);
  }
  // Lava glows on whatever stands beside it.
  const glows: Spot[] = [];
  for (const { x, z } of outside(o, .5, 1.6)) if (glows.length < 150 && apart(glows, x, z, 2.6)) { glows.push({ x, z }); lamp(o, x, 0, z, '#ff5a1c', .3, 210); }
  const smokes = [];
  for (const { x, z } of outside(o, 1.6, 7)) if (rand() < .035) { const s = min(1.6, (tallest(edge.north(x, z)) - 20) / 330); if (s > .45) smokes.push({ x, y: 10, z, wide: 190 * s, tall: 330 * s }); }
  o.world.meshes.push(...plumes('smoke', smokes, o.group));
}

/** Frostbound Ruins: a village the winter kept. Mountains close the horizon. */
function frost(o: Dressing, late: number) {
  const { edge, add, rand, glint, mix, look: { tint } } = o, taken: Spot[] = [];
  for (const f of runtime.mapFeatures) if (f.kind === 'house') {
    const turned = f.h > f.w, long = (turned ? f.h : f.w) * T, s = long / 142;
    add('frosthouse', f.x * T, f.y * T, turned ? PI / 2 : 0, s, min(s, 1.15), '#ffffff');
    taken.push({ x: f.x * T, z: f.y * T });
  }
  line(o, ['icefall', 'frosthouse', 'palisade', 'frosttree'], 1, 2.6, 5.2, () => 1.1 + rand() * .3, .55, -2, taken);
  for (const { x, z, d } of outside(o, .12, 9)) {
    if (!apart(taken, x, z, 1.7) || edge.feature(x, z)) continue;
    const roll = rand(), turn = edge.facing(x, z) + rand() * .8 - .4;
    if (d < 1.1) {
      if (roll < .34) put(o, 'icecliff', x, z, .6 + rand() * .5, turn, .2, tint);
      else if (roll < .5) put(o, 'palisade', x, z, .8 + rand() * .2, edge.facing(x, z), .5);
      else if (roll < .62) put(o, 'crystal', x, z, .4 + rand() * .5, rand() * 6, .2, mix(glint, '#ffffff', .4));
      else if (roll < .66) put(o, 'starbearer', x, z, .8, edge.facing(x, z), .5, '#b8d8ee');
    } else if (roll < .22) put(o, 'frosttree', x, z, .9 + rand() * .7, rand() * 6, .45);
    else if (roll < .34) put(o, 'icecliff', x, z, 1.1 + rand() * .9 + .3 * late, turn, .4, tint);
    else if (roll < .4 && d > 4) put(o, 'peak', x, z, 2 + rand() * 1.6, turn, .9, '#dfeefa', .9);
    else if (roll < .43 && d < 4) put(o, 'broken', x, z, 1.1, rand() * 6, .4, '#a9bccb');
  }
}

/** Astral Fracture: a few islands that still hold together. Everything else drifts. */
function fracture(o: Dressing, late: number) {
  const { edge, add, rand, look: { tint } } = o;
  cliffs(o, 'crag', tint);
  const rim: Spot[] = [];
  for (const { x, z, d } of outside(o, .1, .9)) {
    if (rand() < .3) put(o, 'voidspur', x, z, .4 + rand() * .5, rand() * 6, .2, '#ffffff', 1, -6);
    if (d < .7 && apart(rim, x, z, 4.5)) { rim.push({ x, z }); lamp(o, x, 8, z, rim.length % 3 ? '#9a6cff' : '#5fd0ff', .5, 220); }
  }
  line(o, ['riftring'], .9, 2, 11, () => .95 + rand() * .3, .5, -6).forEach(p => lamp(o, p.x, 60, p.z, '#8fd9ff', .9, 330));
  landmarks(o, 'islet', 2, 7.5, 4.6 - .8 * late, () => .8 + rand() * 1, () => -60 - rand() * 110, '#ffffff', .95);
  landmarks(o, 'armillary', 4.5, 9, 15, () => 2 + rand() * .8, () => -260 - rand() * 60, '#ffffff', .9);
  for (const { x, z } of outside(o, .7, 7)) if (rand() < .06 + .04 * late) {
    const s = .25 + rand() * .7, y = min(rand() * 120 - 30, tallest(edge.north(x, z)) - 80 * s);
    if (y > -140) add(rand() < .7 ? 'voidspur' : 'floatstone', x, z, rand() * 6, s, s, rand() < .7 ? '#ffffff' : '#a99fd0', 1, y);
  }
}

/** Where the six monuments of the Crucible stand. The way to the Atlas opens in the gap between the third and the fourth. */
export function monumentSpots(arena: { x: number; y: number; r: number }) {
  return Array.from({ length: CHART_COUNT }, (_, i) => {
    const a = -PI / 2 + (i - (CHART_COUNT - 1) / 2) * .42 + (i < CHART_COUNT / 2 ? -.12 : .12);
    return { x: arena.x + (arena.r + 95) * cos(a), z: arena.y + (arena.r + 95) * sin(a), angle: a };
  });
}
export const MONUMENT_SIZE = 1.25, GATE_SIZE = 2.1, GATE_BACK = 60;

/** Celestial Crucible: one round floor among the stars, ringed by columns that a giant has snapped. */
function crucible(o: Dressing, late: number) {
  const { add, rand } = o, arena = { x: runtime.mapW * T / 2, y: runtime.mapH * T / 2, r: 760, ...runtime.campaign?.gatekeeper?.arena }, { x, y, r } = arena;
  const count = round(TAU * (r + 8) / 62);
  for (let i = 0; i < count; i++) {
    const a = i / count * TAU;
    // The side towards the camera is a kerb. Nothing there may hide the fight.
    add('cruciblerim', x + (r + 8) * cos(a), y + (r + 8) * sin(a), PI / 2 - a + PI, 1, 1, '#ffffff', 1, sin(a) > .5 ? -7 : 0);
  }
  for (const m of monumentSpots(arena)) add('monument', m.x, m.z, Math.atan2(x - m.x, y - m.z), MONUMENT_SIZE, MONUMENT_SIZE);
  add('crucgate', x, y - r - GATE_BACK, 0, GATE_SIZE, GATE_SIZE);
  for (let i = 0; i < 22; i++) {
    const a = -PI * 1.18 + i / 21 * PI * 1.36, side = Math.abs(cos(a)), far = r + 130 + 60 * rand();
    if (side < .8 && sin(a) < 0) continue;
    const X = x + far * cos(a), Z = y + far * sin(a), sunk = sin(a) > .1 ? -120 - 170 * sin(a) : 0;
    add('greatpillar', X, Z, rand() * 6, 1.25 + rand() * .3, 1.2 + rand() * .5, '#ffffff', 1, sunk);
  }
  // A second, more distant rank behind the monuments.
  for (let i = 0; i < 9; i++) { const a = -PI * .9 + i / 8 * PI * .8; add('greatpillar', x + (r + 330) * cos(a), y + (r + 330) * sin(a), rand() * 6, 1.6, 1.5 + rand() * .6, '#ffffff', .7, -110 - rand() * 60); }
  for (const { x: X, z: Z, d } of outside(o, .9, 8)) {
    const low = Z > y ? -190 : 0;
    if (rand() < .04 + .05 * late) { const s = .3 + rand() * .8; add(rand() < .5 ? 'floatstone' : 'voidspur', X, Z, rand() * 6, s, s, '#b9b2d6', 1, low - 60 + rand() * 130); }
    else if (d > 2.5 && rand() < .012) add('islet', X, Z, rand() * 6, 1 + rand(), 1 + rand(), '#c9c2e6', .9, low - 130 - rand() * 80);
  }
  add('armillary', x - r * 1.45, y - r * .7, .4, 3, 3, '#ffffff', 1, -330);
  add('armillary', x + r * 1.5, y - r * .35, 2.1, 2.4, 2.4, '#ffffff', 1, -330);
}

const white: [number, number, number] = [.8, .9, 1.05], ember: [number, number, number] = [1.6, .5, .12];
/** Snow, embers, spores or stardust around the player. Quiet enough that no attack is ever covered. */
export function weather(fx: Fx, kind: Surrounding['weather'], p: { x: number; y: number }, dt: number, zoom: number, glint: [number, number, number]) {
  if (!kind) return;
  const late = (runtime.campaign?.chart ?? 0) / (CHART_COUNT - 1), x = () => p.x + (Math.random() - .5) * 1700 * zoom, z = () => p.y + (Math.random() - .55) * 1300 * zoom;
  const rate = { snow: 74, embers: 26, spores: 20, stardust: 22 }[kind] * (.8 + .5 * late) * dt;
  for (let i = fx.count(rate + Math.random() - .5); i > 0; i--) {
    if (kind === 'snow') fx.emit(Glow, x(), 170 + Math.random() * 90, z(), -34 + Math.random() * 20, -52 - Math.random() * 26, 12, 2.6 + Math.random() * 2.2, 3.4, white, .55);
    else if (kind === 'embers') fx.emit(Spark, x(), Math.random() * 30, z(), Math.random() * 40 - 10, 30 + Math.random() * 50, -10, .8 + Math.random() * .7, 3, ember, .8, 8);
    else if (kind === 'spores') fx.emit(Glow, x(), 6 + Math.random() * 90, z(), Math.random() * 14 - 7, 6 + Math.random() * 8, Math.random() * 10 - 5, 3 + Math.random() * 3.4, 4.6, glint, .5);
    else fx.emit(Glow, x(), Math.random() * 150 - 20, z(), Math.random() * 16 - 8, 12 + Math.random() * 16, 0, 2.6 + Math.random() * 3, 4, glint, .5);
  }
}
