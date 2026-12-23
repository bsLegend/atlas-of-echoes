// The space around the floors of the Deep Echoes. Each borrows the signs of its own encounter.
import { TILE_SIZE as T } from '../../data/constants';
import { tallest } from './beyond';
import { landmarks, outside } from './realms';
import { sculpture } from './sculptures';
import type { Dressing } from './surround';

const { PI, min, max } = Math;

/** Returns true when the place is a Deep Echo and has been dressed. */
export function dressEcho(o: Dressing) {
  const build = { wake, maw, engine, blood, shroud, gaze }[o.look.style as string];
  build?.(o);
  return !!build;
}

/** Scales a model down until it fits between the floor and the line of sight. */
function fit({ edge, add, look }: Dressing, kind: string, x: number, z: number, size: number, turn: number, least: number, tint = look.tint, shade = 1) {
  const s = min(size, tallest(edge.north(x, z)) / (sculpture(kind)?.height || 80));
  if (s < least) return false;
  add(kind, x, z, turn, s, s, tint, shade);
  return true;
}
/** Broken cliffs that carry the floor, with loose stones along the rim. */
function cliffs(o: Dressing, stones = .5) {
  const { edge, add, rand, look: { tint } } = o;
  for (const { x, z, d } of outside(o, .1, 4.2)) {
    const turn = edge.facing(x, z) + PI + rand() * .8 - .4;
    if (d < .8) add('crag', x, z, turn, 1 + rand() * .3, 1.5, tint, .9, -186 - rand() * 14);
    else if (d < 2.6 && rand() < .5) add('crag', x, z, turn, 1.15 + rand() * .5, 1.3 + rand() * .4, tint, .66, -310 - rand() * 60);
    if (d < .55 && rand() < stones) fit(o, 'ledge', x, z, .2 + rand() * .2, turn, .12);
  }
}

/** The Usurpers' Wake: a broken war court above rose clouds, watched by the legion that fell here. */
function wake(o: Dressing) {
  const { edge, fire, rand, look: { tint } } = o;
  cliffs(o, .3);
  const posts: { x: number; z: number }[] = [];
  for (const { x, z, d } of outside(o, .3, .75)) {
    if (posts.some(p => Math.hypot(p.x - x, p.z - z) < 3.1 * T)) continue;
    posts.push({ x, z });
    const roll = rand(), turn = edge.facing(x, z);
    if (roll < .42) fit(o, 'pillar', x, z, 1.05, turn, .4);
    else if (roll < .62) fit(o, 'broken', x, z, 1.1, turn, .3);
    else if (roll < .84) fit(o, 'standard', x, z, 1, turn, .45, '#ffffff');
    else if (edge.north(x, z) > 2 && d < .7) fire('brazier', x, z);
  }
  landmarks(o, 'centurion', 2.2, 7.5, 7.5, () => 1.7 + rand() * .8, () => -170 - rand() * 60, tint, .95);
  // Pieces of the arena that broke away.
  landmarks(o, 'arcade', 2.4, 7, 6, () => 1.1 + rand() * .5, () => -150 - rand() * 50, tint, .8);
}

/** The Green Maw: an overgrown jungle that the breach has taken root in. */
function maw(o: Dressing) {
  const { edge, rand, glint, mix, tree, world } = o;
  // The hands of the breachlord keep a small clearing around them.
  const hands = landmarks(o, 'rifthand', 1.7, 4.6, 8, () => 1.5 + rand() * .9, () => -6, '#8fe0aa', 1.25);
  for (const { x, z, d } of outside(o, .12, 9)) {
    const roll = rand(), turn = edge.facing(x, z);
    if (d < 1) {
      if (roll < .4) fit(o, 'crag', x, z, .35 + rand() * .5, turn, .2);
      else if (roll < .56) { if (fit(o, 'crystal', x, z, .5 + rand() * .6, rand() * 6, .2, mix(glint, '#ffffff', .1))) world.torches.push({ x, y: 14, z, power: .5, color: [.3, 1, .6] }); }
    }
    if (hands.some(h => Math.hypot(h.x - x, h.z - z) < 2 * T || Math.abs(h.x - x) < 1.6 * T && z > h.z && z - h.z < 3.4 * T)) continue;
    if (d > .5 && rand() < .78) { if (rand() < .3) fit(o, 'deadtree', x, z, 1.4 + rand() * .9, rand() * 6, .5, '#5d6b52'); else tree(x, z, d); }
  }
}

/** The Mourning Engine: a gorge full of furnace light, where the wheels of the machine stand still. */
function engine(o: Dressing) {
  const { edge, fire, rand } = o;
  cliffs(o, .6);
  const posts: { x: number; z: number }[] = [];
  for (const { x, z } of outside(o, .3, .7)) {
    if (posts.some(p => Math.hypot(p.x - x, p.z - z) < 5 * T)) continue;
    posts.push({ x, z });
    if (rand() < .4 && edge.north(x, z) > 2) fire('brazier', x, z); else fit(o, 'monolith', x, z, .8 + rand() * .3, edge.facing(x, z), .35, '#d9c39a');
  }
  landmarks(o, 'cogwheel', 1.7, 7.5, 6.2, () => 1.3 + rand() * 1.5, () => -130 - rand() * 60, '#ffffff', 1.1);
}

/** The Blood Convoy: a red marsh that has swallowed whatever tried to cross it. */
function blood(o: Dressing) {
  const { edge, fire, rand } = o;
  for (const { x, z, d } of outside(o, .12, 9)) {
    const roll = rand(), turn = edge.facing(x, z) + rand() * .8 - .4;
    if (d < .5 && roll > .95) { fire('brazier', x, z); continue; }
    if (d < .8) { if (roll < .42) fit(o, 'crag', x, z, .3 + rand() * .45, turn, .16); else if (roll < .6) fit(o, 'spikes', x, z, .8 + rand() * .4, turn, .3, '#ffffff'); }
    else if (roll < .2) fit(o, 'deadtree', x, z, 1.3 + rand() * 1, rand() * 6, .5, '#8a5a54');
    else if (roll < .26) fit(o, 'graves', x, z, 1 + rand() * .4, turn, .5);
    else if (roll < .3) fit(o, 'crag', x, z, .9 + rand() * .9, turn, .4, undefined, .8);
  }
  landmarks(o, 'wreck', 4, 8, 13, () => .9 + rand() * .3, () => -14, '#b98a80', .9);
}

/** The Unbroken Fog: pale ridges of ice and mirror glass that vanish into the haze. */
function shroud(o: Dressing) {
  const { edge, rand } = o;
  for (const { x, z, d } of outside(o, .15, 9)) {
    const roll = rand(), turn = edge.facing(x, z) + rand() * .8 - .4;
    if (d < 1.15) { if (roll < .72) fit(o, 'icecliff', x, z, .8 + rand() * .5, turn, .25); else fit(o, 'mirrorshard', x, z, .7 + rand() * .5, turn, .3, '#ffffff'); }
    else if (roll < .2) fit(o, 'icecliff', x, z, 1.3 + rand() * 1.2, turn, .5);
    else if (roll < .27) fit(o, 'mirrorshard', x, z, 1.4 + rand() * 1.4, turn, .6, '#ffffff', .95);
  }
}

/** The Unseen Gaze: one last disc of stone above a sea of stars. Nothing stands between it and the watching eyes. */
function gaze(o: Dressing) {
  const { edge, add, rand, glint, mix } = o;
  cliffs(o, .25);
  for (const { x, z } of outside(o, .1, .6)) if (rand() < .4) { const s = max(.2, min(.3 + rand() * .4, tallest(edge.north(x, z)) / 70)); add('crystal', x, z, rand() * 6, s, s * 1.2, mix(glint, '#ffffff', .15), 1, -4); }
}
