// Dresses the space outside the walkable floor of the endgame maps: what stands where, how large and
// which way it faces. Nothing down-screen of the floor may rise high enough to hide a fight.
import { TILE_SIZE as T } from '../../data/constants';
import type { Surrounding } from '../../data/surroundings';
import { runtime } from '../../state/store';
import { canopies, mistPlane, plumes, tallest, terrain, type Clump, type Edge } from './beyond';
import { sculpture } from './sculptures';
import { dressEcho } from './echoes';
import { dressCampaign } from './campaign';
import { dressRealm } from './realms';
import { rgb, shadowOnlyMaterial } from './shared';
import type { World } from './world';

const { PI, min, max, sin, cos, hypot } = Math;
export type Add = (kind: string, x: number, z: number, turn: number, size?: number, tall?: number, tint?: string, shade?: number, y?: number) => void;
export interface Dressing { world: World; group: any; id: string; look: Surrounding; edge: Edge; add: Add; fire: (kind: string, x: number, z: number) => void; rand: () => number; second: string; glint: string; mix: (a: string, b: string, t: number) => string;
  /** Seen inside a Mirage. */
  mirage?: boolean;
  tree?: (x: number, z: number, d: number) => void }

/** Half the footprint of each model at scale 1. */
export const reach: Record<string, number> = { crag: 44, ledge: 44, peak: 48, icecliff: 40, seastack: 38, stalagmite: 36, boulder: 34, crystal: 24, tomb: 20, graves: 20, deadtree: 16, tree: 18, palm: 12, rubble: 16, cliff: 30 };

export function surround(o: Dressing) {
  const { world, group, look, edge, add, rand, glint, mix } = o, tint = look.tint || '#ffffff', w = runtime.mapW, h = runtime.mapH;
  const relief = { cliffs: 'cliffs', drop: 'drop', rift: 'drop', mountains: 'mountains', ice: 'ice', shroud: 'ice', cave: 'cave', wake: 'drop', engine: 'drop', gaze: 'drop', sanctum: 'drop', fracture: 'drop', crucible: 'drop', frost: 'ice' }[look.style as string];
  if (relief) world.meshes.push(...terrain(relief, edge, look.rock, group));
  if (look.mist) world.meshes.push(mistPlane(edge, look.mist, group));

  if (dressRealm(o)) return;

  const fires = [], smokes = [], crowns: Clump[] = [];
  /** Scales a model down until it fits between the floor and the line of sight. */
  const put = (kind: string, x: number, z: number, size: number, opts: { turn?: number; tint?: string; shade?: number; least?: number; stretch?: number } = {}) => {
    const { stretch = 1, least = .25 } = opts, height = (sculpture(kind)?.height || 60) * stretch;
    const s = min(size, tallest(edge.north(x, z)) / height, (edge.at(x, z) * T + 10) / (reach[kind] || 30));
    if (s < least) return false;
    add(kind, x, z, opts.turn ?? rand() * 2 * PI, s, s * stretch, opts.tint ?? tint, opts.shade);
    return true;
  };
  const fire = (x: number, z: number, size: number) => {
    const s = min(size, tallest(edge.north(x, z)) / 105);
    if (s < .3) return;
    fires.push({ x, y: -3, z, wide: 74 * s, tall: 105 * s });
    if (rand() < .3) world.torches.push({ x, y: 8, z, power: .99, color: rgb(o.mirage ? '#3fe8dc' : '#ff7a30') });
  };
  const tree = (x: number, z: number, d: number) => {
    const room = tallest(edge.north(x, z)), size = min(56 + rand() * 36, room * .52, d * T * .9 + 22);
    if (size < 16) return;
    const y = max(size * .45, min(size * .9 + 34 + rand() * 44, room - size * .75));
    crowns.push({ x, y, z, size, turn: rand() * 6.3 });
    if (y > 50) add('tree', x, z, rand() * 6.3, .9, y / (sculpture('tree')?.height || 90), '#8a7a66');
  };
  o.tree = tree;
  /** Rock walls: closed along the edge, larger and rarer behind it. */
  const rocks = (x: number, z: number, d: number, face: string, foot: string, roll: number) => {
    const turn = edge.facing(x, z) + rand() * .9 - .45;
    if (d < 1.15) { if (!put(face, x, z, 1.05 + rand() * .45, { turn, least: .5 })) put(foot, x, z, .6 + rand() * .5, { turn, least: .22 }); if (rand() < .4) put(foot, x + rand() * 40 - 20, z + 20, .35 + rand() * .25, { least: .18 }); }
    else if (roll < (look.style === 'cliffs' ? (d < 2.6 ? .3 : .11) : d < 2.6 ? .62 : .3)) put(face, x, z, 1.2 + rand() * .7 + min(1.2, d * .18), { turn });
    else if (roll < .7 && d < 3) put(foot, x, z, .8 + rand() * .7, { turn });
  };

  const far = 9, below = ['drop', 'sea', 'quay', 'fog', 'river'].includes(look.style);
  if (!dressCampaign(o) && !dressEcho(o)) for (let tz = -far; tz < h + far; tz++) for (let tx = -far; tx < w + far; tx++) {
    if (tx >= 0 && tz >= 0 && tx < w && tz < h && runtime.grid[tz * w + tx]) continue;
    const x = (tx + .2 + rand() * .6) * T, z = (tz + .2 + rand() * .6) * T, d = edge.at(x, z), roll = rand();
    if (d < .12 || d > far) continue;
    if (edge.feature(x, z)) { if (thicket(x, z)) { if (roll < .85) tree(x, z, d); else put('boulder', x, z, .5); } continue; }
    // Rune stones mark the edge of the dream.
    if (o.mirage && !below && d < 1.1 && rand() < .07 && put('monolith', x, z, .85, { turn: edge.facing(x, z), tint: '#ffffff', least: .4 })) continue;
    switch (look.style) {
      case 'cliffs': rocks(x, z, d, 'crag', 'ledge', roll); break;
      case 'mountains': rocks(x, z, d, d < 1.15 && roll < .6 ? 'crag' : 'peak', 'ledge', roll); break;
      case 'ice':
        rocks(x, z, d, 'icecliff', 'icecliff', roll);
        if (d < 1.6 && rand() < .16) put('crystal', x + 20, z + 14, .5 + rand() * .5, { tint: mix(glint, '#ffffff', .4) });
        break;
      case 'cave':
        // Rock walls where the terrain rises, still water and drowned crystals where it does not.
        if (edge.at(x, z) < 1.1) { if (roll < .74) rocks(x, z, d, roll < .4 ? 'crag' : 'stalagmite', roll < .4 ? 'ledge' : 'stalagmite', roll); else put('crystal', x, z, .7 + rand() * .7, { tint: glint, shade: 1.1 }); }
        else if (roll < .1) put('crystal', x, z, .9 + rand() * 1.2, { tint: glint, shade: 1.1 });
        else if (roll < .22) put('stalagmite', x, z, .8 + rand() * 1.1);
        else if (roll < .3) put('crag', x, z, 1.1 + rand() * .9, { turn: edge.facing(x, z) });
        break;
      case 'drop':
        // The plateau stands on broken cliffs. Loose stones mark its rim.
        if (d < .8) add('crag', x, z, edge.facing(x, z) + PI + rand() * .8 - .4, 1 + rand() * .3, 1.5, tint, .9, -186 - rand() * 14);
        else if (d < 2.6 && roll < .5) add('crag', x, z, edge.facing(x, z) + PI + rand() - .5, 1.2 + rand() * .5, 1.3 + rand() * .5, tint, .62, -330 - rand() * 60);
        else if (d > 3.4 && roll < .035) add('crag', x, z, rand() * 6.3, 1.7 + rand() * .8, 2.6 + rand() * .6, tint, .55, -400 - rand() * 40);
        if (d < .55 && rand() < .5) put('ledge', x, z, .2 + rand() * .2, { least: .12 });
        break;
      case 'forest': case 'jungle': case 'river':
        if (look.style === 'river' && d > .2 && d < 3) { if (d < .8 && roll < .3) put('boulder', x, z, .3 + rand() * .35, { least: .15 }); break; }
        if (d < 1 && roll < .35) put('boulder', x, z, .3 + rand() * .4, { least: .15 });
        if (d > .4 && rand() < .82) { if (look.style === 'jungle' && rand() < .5) put('palm', x, z, 1.2 + rand() * .7, { tint: '#ffffff' }); else tree(x, z, d); }
        break;
      case 'deadwood':
        if (d > .4 && roll < .72) put('deadtree', x, z, 1.2 + rand() * .7, { least: .45 });
        else if (d < 5) put(rand() < .5 ? 'tomb' : 'graves', x, z, .9 + rand() * .3, { turn: rand() * .5 - .25 });
        break;
      case 'fire':
        if (d > .4 && roll < .66) { if (put('deadtree', x, z, 1.2 + rand() * .7, { tint: '#6a4a3e', least: .45 }) && rand() < .4) fire(x + rand() * 30 - 15, z + 6, .6 + rand() * .5); }
        else if (d < 1.3) put('ledge', x, z, .5 + rand() * .3, { tint: '#6d5349' });
        if (d > .35 && rand() < .42) fire(x + rand() * 40 - 20, z + rand() * 40 - 20, .7 + rand() * .9);
        if (d > .8 && rand() < .3) { const s = min(1.2 + rand() * 1.1, (tallest(edge.north(x, z)) - 20) / 330); if (s > .45) smokes.push({ x, y: 20, z, wide: 190 * s, tall: 330 * s }); }
        break;
      case 'sea':
        if (o.id === 'atoll' ? roll < (d < 2.2 ? .1 : .16) && d > .7 : roll > .985 && d > 1.8) {
          const big = (o.id === 'atoll' ? 1.5 : 1) + rand() * 1.3;
          if (put('seastack', x, z, big, { least: .5 }) && rand() < .7) put('seastack', x + 70 * big * (rand() - .3), z + 40 * big, big * .45);
        }
        break;
    }
  }

  function thicket(x: number, z: number) { return runtime.mapFeatures.some(f => f.kind === 'thicket' && hypot(f.x * T - x, f.y * T - z) < (f.r + 1.5) * T); }
  for (const f of runtime.mapFeatures) {
    const x = f.x * T, z = f.y * T;
    if (f.kind === 'wreck') {
      // The open side of the hull faces the camera.
      const lie = Math.atan(Math.tan(f.turn));
      add('wreck', x, z, -lie, 2.3, 2, '#ffffff');
      for (let i = 0; i < 3; i++) put('seastack', x + cos(lie) * T * (i * 3.4 - 3.6), z + sin(lie) * T * (i * 3.4 - 3.6) - T * 1.1, .55, { least: .2 });
    } else if (f.kind === 'rocks') {
      put('seastack', x, z, f.r * T / 40, { least: .3 });
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + rand() * .5; put(i % 2 ? 'ledge' : 'seastack', x + cos(a) * f.r * T * .62, z + sin(a) * f.r * T * .62, .5 + rand() * .45, { least: .16 }); }
    } else if (f.kind === 'column') {
      add('stalagmite', x, z, rand() * 6.3, f.r * T / 40, min(1.5, f.r * .72), tint);
      put('crystal', x + f.r * 34, z + f.r * 22, .6, { tint: glint, shade: 1.1 });
    } else if (f.kind === 'mausoleum') add('mausoleum', x, z - 8, 0, 2.7, 1.95, tint, 1.1);
    else if (f.kind === 'graves') for (let gz = 0; gz < f.h; gz++) for (let gx = 0; gx < f.w; gx++) {
      if (rand() < .06) continue;
      const X = x + (gx - (f.w - 1) / 2) * T + rand() * 8 - 4, Z = z + (gz - (f.h - 1) / 2) * T - 8;
      add(rand() < .6 ? 'tomb' : 'graves', X, Z, rand() * .24 - .12, 1.05 + rand() * .15, 1 + rand() * .15, tint);
    }
  }

  if (crowns.length) {
    // Trees bloom inside a Mirage.
    const leaves = o.mirage ? canopies(crowns, '#5b3a6e', '#ff9fb8', group) : look.style === 'maw' ? canopies(crowns, '#07211f', '#3c8a68', group) : canopies(crowns, mix(o.second, '#0f2a12', .55), mix(mix(o.second, '#4f8a3c', .6), glint, .14), group);
    world.meshes.push(...leaves);
    world.owned.push(leaves[0].material);
    for (const near of leaves) {
      const caster = new THREE.InstancedMesh(near.userData.outline, shadowOnlyMaterial(), near.count), all = near.count;
      caster.instanceMatrix = near.instanceMatrix; caster.boundingSphere = near.boundingSphere; caster.castShadow = true;
      caster.onBeforeRender = () => { caster.count = 0; };
      caster.onAfterRender = () => { caster.count = all; };
      group.add(caster); world.meshes.push(caster);
    }
  }
  world.meshes.push(...plumes('fire', fires, group, o.mirage), ...plumes('smoke', smokes, group));
}
