// Turns the tile grid into architecture, cliffs, groves and shores.
import { TILE_SIZE as tile } from '../../data/constants';
import { mirageOf, surroundings } from '../../data/surroundings';
import marks from '../sigils.json';
import { runtime } from '../../state/store';
import { coastalMaps, landscapes } from '../terrain';
import { PAD, readEdge } from './beyond';
import { figureDepth, figureMaterial } from './figure';
import { cloudSea, sinkIntoMist } from './clouds';
import { groundMaterial } from './ground';
import { moodOf } from './moods';
import { crispNames, sculpture } from './sculptures';
import { surround } from './surround';
import { cloudGLSL, fieldGLSL, noiseGLSL, rgb, shadowOnlyMaterial, shared } from './shared';

const { PI, sin, cos, min, hypot } = Math;
export interface Torch { x: number; y: number; z: number; power: number; color: [number, number, number];
  /** Radius of the light, for lamps without a flame. */
  reach?: number }
/** `owned` holds materials and textures made for this map alone. */
export interface World { torches: Torch[]; meshes: any[]; grass: any[]; owned: any[] }

const seals: Record<string, string> = { breach_domain: marks.purple, legion_domain: marks.swords, depths: marks.green, overrealm: marks.time, vault: marks.lock, simulacrum: marks.ghost, mirage: marks.mirror, glasswake: marks.burst };
const sealTextures = new Map<string, any>();
function seal(id: string) {
  const path = seals[id];
  if (!path) return undefined;
  if (!sealTextures.has(id)) {
    const canvas = document.createElement('canvas'), g = canvas.getContext('2d');
    canvas.width = canvas.height = 256;
    g.scale(256 / 24, 256 / 24); g.fillStyle = '#fff'; g.fill(new Path2D(path), 'evenodd');
    const texture = new THREE.CanvasTexture(canvas);
    texture.flipY = false;
    texture.anisotropy = 4;
    sealTextures.set(id, texture);
  }
  return sealTextures.get(id);
}

let stone, splitStone, depth, leafMaterials: Record<string, any>, shaftMaterial;
const mixHex = (a: string, b: string, t: number) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();

export function buildWorld(renderer, group, place: string): World {
  // A Mirage is the same map in other colours, so it keeps the ground and scenery of its map.
  const mirage = place === 'mirage' && !!surroundings[runtime.biome?.id], id = mirage ? runtime.biome.id : place;
  const { grid, mapW: w, mapH: h } = runtime, mood = moodOf(place);
  let [surface, border, rock, second, glint] = landscapes[id] || landscapes.overrealm;
  if (mirage) { rock = mixHex(rock, '#9a7490', .55); second = mixHex(second, '#f0b3ae', .6); glint = landscapes.mirage[4]; }
  const at = (x: number, z: number) => x >= 0 && z >= 0 && x < w && z < h && grid[z * w + x] === 1;
  let seed = (runtime.mapSeed || 1) + 7;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const world: World = { torches: [], meshes: [], grass: [], owned: [] };

  const around = mirage ? mirageOf(surroundings[id], mixHex) : surroundings[id], edge = around && readEdge(), style = around?.style;
  const bytes = new Uint8Array(w * h);
  for (let i = 0; i < bytes.length; i++) bytes[i] = grid[i] === 1 ? 255 : 0;
  const mask = new THREE.DataTexture(bytes, w, h, THREE.RedFormat);
  mask.unpackAlignment = 1; mask.magFilter = mask.minFilter = THREE.LinearFilter; mask.needsUpdate = true;
  world.owned.push(mask);
  if (edge) world.owned.push(edge.mask);
  const floor = landscapes[id]?.[5] || runtime.biome?.floor || '#4a4658', plain = Array.isArray(floor) ? floor[1] : floor, base = mirage ? mixHex(plain, '#bf94b4', .55) : plain;
  const built = surface === 'marble', coast = coastalMaps.has(id);
  const arena = (runtime.bossRealm || runtime.depthsState || runtime.outlawVaultState)?.bossArena;
  const circle = runtime.campaign?.gatekeeper?.arena;
  const center: [number, number, number] | undefined = circle ? [circle.x, circle.y, 3.55] : arena && edge ? [arena.x, arena.y, 3.6] : ['simulacrum', 'echo_usurpers', 'echo_pinnacle', 'echo_fog', 'echo_convoy'].includes(id) ? [w * tile / 2, h * tile / 2, id === 'simulacrum' ? 1.5 : 3.6] : undefined;
  const look = { base: surface === 'ice' ? mixHex(rock, mood.shade, .45) : mixHex(base, built ? '#8f8c88' : '#97938c', built ? .3 : .16),
    second: surface === 'ice' ? mixHex(base, '#a3a9ad', style === 'shroud' ? .2 : .4) : mixHex(rock, base, .4), glow: mixHex(glint, mood.sky, .5), sea: mood.sky, inlay: built || !!seals[id] || style === 'engine' || !!center, veins: around?.veins, ...(center && { sealAt: center }), water: coast,
    wet: surface === 'polished' ? 0 : surface === 'sand' && !coast ? .12 : surface === 'clay' ? .3 : surface === 'ice' ? .4 : .85, seal: seal(place),
    ...(edge && { edge: { pad: PAD * tile, shade: around.ground ?? .02, water: around.water, cut: style === 'vault' ? .8 : style === 'legion' ? .5 : around.clouds || ['drop', 'quay'].includes(style) ? 0 : undefined, ember: style === 'fire' } }) };
  const land = groundMaterial(renderer, surface, edge ? edge.mask : mask, w * tile, h * tile, look);
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(w * tile + 4000, h * tile + 4000).rotateX(-PI / 2), land);
  plane.position.set(w * tile / 2, 0, h * tile / 2);
  plane.receiveShadow = true;
  group.add(plane);
  world.meshes.push(plane);
  if (style === 'quay') {
    // Water laps at the foot of the quay wall.
    const lower = new THREE.Mesh(plane.geometry.clone(), groundMaterial(renderer, surface, edge.mask, w * tile, h * tile, { ...look, edge: { ...look.edge, cut: undefined, lower: true } }));
    lower.position.set(w * tile / 2, -66, h * tile / 2);
    group.add(lower);
    world.meshes.push(lower);
  }

  const clouds = around?.clouds && cloudSea(renderer, around.clouds, mood.from, group);
  if (clouds) world.meshes.push(clouds);

  const placed = new Map<string, { m: any; c: any; x: number; z: number }[]>(), dummy = new THREE.Object3D();
  const add = (kind: string, x: number, z: number, turn: number, size = 1, tall = size, tint = '#ffffff', shade = 1, y = 0) => {
    const fit = kind === 'wall' || kind === 'arch' || kind === 'rampart' ? tile / 48 : 1;
    dummy.position.set(x, y, z); dummy.rotation.set(0, turn, 0); dummy.scale.set(size * fit, tall * fit, size * fit); dummy.updateMatrix();
    if (!placed.has(kind)) placed.set(kind, []);
    placed.get(kind).push({ m: dummy.matrix.clone(), c: new THREE.Color(tint).multiplyScalar(shade * (.88 + rand() * .24)), x, z });
  };
  const flame = rgb(mirage ? '#4fe9dd' : id === 'depths' || id === 'toxic_sewer' ? '#7dff5a' : id === 'breach_domain' || id === 'simulacrum' ? '#c77dff' : id === 'overrealm' ? '#8fb8ff' : id === 'glasswake' ? '#ffb08e' : id === 'crimson_temple' || id === 'echo_convoy' ? '#ff5a3c' : id === 'echo_maw' ? '#6dffa0' : id === 'echo_pinnacle' || id === 'echo_fog' ? '#b9a8ff' : '#ffa64d');
  const fire = (kind: string, x: number, z: number) => { add(kind, x, z, rand() * 6, kind === 'candles' ? 1.1 : 1); world.torches.push({ x, y: kind === 'candles' ? 12 : 30, z, power: kind === 'candles' ? .4 : 1, color: flame }); };
  const wash = mixHex(rock, built ? '#d3d0ca' : '#ffffff', built ? .62 : .5), tone = '#' + new THREE.Color(wash).multiplyScalar(1.55).getHexString();
  const clear = (x: number, z: number) => hypot(x - runtime.player.x, z - runtime.player.y) > 190;
  let run = 0;
  const facade = edge ? 'rampart' : 'wall';
  if (edge) surround({ world, group, id, look: around, edge, add, fire, rand, second, glint, mix: mixHex, mirage });
  if (around?.clouds?.mist) world.owned.push(sinkIntoMist(clouds, edge.at, ['rifthand', 'abyssskull', 'soulspire'].flatMap(kind => placed.get(kind) || []), mood.from));
  if (!edge || built && !['legion', 'wake', 'gaze', 'sanctum', 'crucible'].includes(style)) for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
    if (at(x, z)) continue;
    const S = at(x, z + 1), N = at(x, z - 1), E = at(x + 1, z), W = at(x - 1, z), X = (x + .5) * tile, Z = (z + .5) * tile;
    if (!(S || N || E || W)) {
      // A second rank behind natural borders hides the edge of the world.
      if (!built && !coast && (at(x + 1, z + 1) || at(x - 1, z + 1) || at(x, z + 2)) && rand() < .7) add(border === 'strata' ? 'cliff' : 'boulder', X, Z, rand() * 6.3, 1.3, 1.7, tone, .6);
      continue;
    }
    const front = N && !S;
    if (id === 'promenade') {
      // An open harbour front: railings on every side, lamps at intervals.
      for (const [open, dx, dz, turn] of [[S, 0, .4, 0], [N, 0, -.4, PI], [E, .4, 0, PI / 2], [W, -.4, 0, -PI / 2]] as const) if (open) {
        add('balustrade', X + dx * tile, Z + dz * tile, turn, 1, .94, around.tint);
        add('quay', X + dx * tile, Z + dz * tile, turn + PI, 1, 1, around.tint);
      }
      if (run++ % 9 === 2) fire('brazier', X + (Number(E) - Number(W)) * tile * .95, Z + (Number(S) - Number(N)) * tile * .95);
      continue;
    }
    if (built) {
      if (S) {
        run++;
        add(run % 4 === 2 ? 'arch' : facade, X, Z, 0, 1, .92, tone);
        if (run % 8 === 5) add('pillar', X + tile / 2, Z + tile * .56, 0, 1.1, 1.1, tone);
        if (id === 'toxic_sewer' && run % 5 === 3) add('pipe', X, Z - 6, 0, 1.15, 1.05, '#ffffff');
        if (run % 8 === 1) fire('brazier', X, Z + tile * .8); else if (run % 8 === 4) fire('candles', X + 12, Z + tile * .7);
        else if (id === 'glasswake' && rand() < .55) add('crystal', X + rand() * 20 - 10, Z + tile * .6, rand() * 6, .7 + rand() * .5, .9 + rand() * .8, mixHex(glint, '#ffffff', rand() * .7));
        else if (rand() < .2) add('rubble', X, Z + tile * .7, rand() * 6, .7 + rand() * .4, undefined, tone);
        else if (border === 'spire' && run % 8 === 7) add('crystal', X, Z + tile * .6, rand() * 6, .5, .6, mixHex(glint, '#ffffff', .3));
      }
      for (const [open, turn, side] of [[E, PI / 2, 1], [W, -PI / 2, -1]] as const) if (open) {
        add(facade, X, Z, turn, 1, S ? .92 : .88, tone);
        if (z % 7 === (side > 0 ? 3 : 6)) fire('brazier', X + side * tile * .8, Z);
        else if (rand() < .14) fire('candles', X + side * tile * .68, Z);
        else if (rand() < .2) add('rubble', X + side * tile * .7, Z, rand() * 6, .8, .8, tone);
      }
      // Low parapets towards the camera never hide a fight.
      if (edge) {
        if (N) {
          if (style === 'quay') add('quay', X, Z - tile * .42, 0, 1, 1, tone);
          else add('balustrade', X, Z - tile * .3, 0, 1, .95, tone);
          if (rand() < .1) add('rubble', X, Z - tile * .3, rand() * 6, .8, .5, tone);
        }
      } else if (front && !E && !W) { add('wall', X, Z, PI, 1, .27, tone); if (rand() < .26) add('broken', X, Z - 4, rand() * 6, .9, .7, tone); else if (rand() < .4) add('rubble', X, Z - 16, rand() * 6, .9, .7, tone); }
      continue;
    }
    const low = front ? .6 : 1, jx = X + rand() * 16 - 8, jz = Z + rand() * 16 - 8, turn = rand() * 6.3;
    if (border === 'strata') { add('cliff', jx, jz, turn, 1.15 + rand() * .35, (1 + rand() * .7) * low, tone); if (rand() < .3) add('boulder', jx + rand() * 40 - 20, jz + 24, rand() * 6, .35 + rand() * .3, undefined, tone); }
    else if (border === 'ice') { add('boulder', jx, jz, turn, 1.1 + rand() * .3, (.8 + rand() * .3) * low, mixHex(tone, '#ffffff', .4)); if (rand() < .62) add('crystal', jx, jz, rand() * 6, .8 + rand() * .5, (.7 + rand() * .7) * low, mixHex(glint, '#ffffff', .25)); }
    else if (border === 'reef') { if (coast && rand() < .35) add('coral', jx, jz, turn, 1 + rand() * .3, (.8 + rand() * .3) * low); else add('boulder', jx, jz, turn, 1 + rand() * .4, (.8 + rand() * .5) * low, tone); if (!coast && rand() < .4) add('crystal', jx, jz, rand() * 6, .7 + rand() * .3, .75 * low, glint); }
    else {
      add('boulder', jx, jz, turn, 1 + rand() * .5, (1 + rand() * .6) * low, tone);
      if (border === 'fern' && !front && rand() < .36) { if (coast || id === 'tropical_island') add('palm', X, Z - 8, rand() * 6.3, 1.2 + rand() * .4); else add('tree', X, Z - 8, rand() * 6.3, 1.1 + rand() * .5); }
      if (border === 'snag' && !front && rand() < .42) add('deadtree', X, Z - 6, rand() * 6.3, 1.15 + rand() * .5, undefined, mixHex(rock, '#ffffff', .6));
      if (border === 'grave' && S && rand() < .4) add('tomb', X, Z + tile * .56, rand() * .5 - .25, .9 + rand() * .2);
      if (border === 'grave' && !front && rand() < .16) add('deadtree', X, Z - 8, rand() * 6, 1.2);
      if (border === 'grave' && S && rand() < .16) fire('candles', X + 20, Z + tile * .8);
    }
    if (id === 'mirage' && S && rand() < .25) add('monolith', X, Z + 20, rand() * .6 - .3, .8);
  }
  for (const pr of runtime.props) {
    if (pr.type === 'brazier') add('brazier', pr.x, pr.y, 0);
    else if (pr.type === 'lamp') { add('vaultlamp', pr.x, pr.y, 0, 1.15); world.torches.push({ x: pr.x, y: 62, z: pr.y, power: .8, reach: 300, color: rgb(pr.color) }); }
  }
  // Sparse dressing in open rooms: ankle high, so movement stays readable.
  if (surface !== 'polished') for (let z = 2; z < h - 2; z++) for (let x = 2; x < w - 2; x++) {
    if (!at(x, z)) continue;
    const X = (x + rand()) * tile, Z = (z + rand()) * tile, roll = rand();
    if (!clear(X, Z)) continue;
    if (id === 'glasswake' && roll > .985) add('crystal', X, Z, rand() * 6, .18 + rand() * .16, undefined, mixHex(glint, '#ffffff', rand() * .8));
    else if (built) { if (roll < .014) add('rubble', X, Z, rand() * 6, .45 + rand() * .4, .45, tone); }
    else if (roll < .016) add('boulder', X, Z, rand() * 6, .14 + rand() * .2, undefined, tone);
    else if (surface === 'ice' && roll < .024) add('crystal', X, Z, rand() * 6, .22 + rand() * .14, undefined, glint);
    else if (coast && !edge && roll < .021) add('coral', X, Z, rand() * 6, .2 + rand() * .14);
  }
  stone ??= figureMaterial();
  splitStone ??= figureMaterial({ crisp: true });
  depth ??= figureDepth();
  for (const [kind, list] of placed) {
    const sculpt = sculpture(kind);
    if (!sculpt) continue;
    const sectors = new Map<string, typeof list>();
    for (const p of list) { const key = Math.floor(p.x / 900) + '_' + Math.floor(p.z / 900); if (!sectors.has(key)) sectors.set(key, []); sectors.get(key).push(p); }
    for (const sector of sectors.values()) {
      const near = new THREE.InstancedMesh(sculpt.lods[1], crispNames.has(kind) ? splitStone : stone, sector.length);
      sector.forEach((p, i) => { near.setMatrixAt(i, p.m); near.setColorAt(i, p.c); });
      near.receiveShadow = true;
      near.computeBoundingSphere();
      near.userData.lods = sculpt.lods;
      // Shadows only need the outline.
      const caster = new THREE.InstancedMesh(sculpt.lods[2], shadowOnlyMaterial(), sector.length);
      caster.instanceMatrix = near.instanceMatrix;
      caster.boundingSphere = near.boundingSphere;
      caster.castShadow = true;
      caster.customDepthMaterial = depth;
      caster.onBeforeRender = () => { caster.count = 0; };
      caster.onAfterRender = () => { caster.count = sector.length; };
      group.add(near, caster);
      world.meshes.push(near, caster);
    }
  }
  // Undergrowth runs on beneath the trees.
  const planted = edge && ['forest', 'jungle', 'river', 'deadwood', 'maw', 'grove'].includes(style) ? (x: number, z: number) => at(x, z) || edge.land((x + .5) * tile, (z + .5) * tile) < (style === 'river' ? .1 : 2.5) : at;
  if ((surface === 'loam' || style === 'jungle' || style === 'maw') && id !== 'simulacrum') grove(world, group, planted, rand, w, h, mirage ? '#8f6fae' : second, mirage ? '#a5f0e6' : glint, border);
  if (built) shafts(world, group, at, rand, w, h, mood.key);
  return world;
}

function blades() {
  const position = [], uv = [], index = [];
  for (let b = 0; b < 7; b++) {
    const a = b * 2.4, r = 1.2 + b * .95, x = cos(a) * r, z = sin(a) * r, turn = a * 1.7, tall = 8 + b * 37 % 7, lx = cos(a) * 3.6, lz = sin(a) * 3.6, o = position.length / 3;
    for (let i = 0; i < 3; i++) { const t = i / 2, width = 1.05 * (1 - t ** 1.6); for (const s of [-1, 1]) { position.push(x + cos(turn) * width * s + lx * t * t, tall * t, z + sin(turn) * width * s + lz * t * t); uv.push(b / 7, t); }
      if (i) { const k = o + i * 2; index.push(k - 2, k - 1, k, k - 1, k + 1, k); } }
  }
  return geometry(position, uv, index);
}
function fern() {
  const position = [], uv = [], index = [];
  for (let b = 0; b < 8; b++) {
    const a = b * .785 + b % 2 * .2, L = 17 + b % 3 * 4;
    for (let i = 1; i < 8; i++) { const t = i / 8, r = L * t, y = 13 * sin(t * 2.5) + 1, width = 5.6 * sin(PI * min(1, t * .9 + .12)), cx = cos(a) * r, cz = sin(a) * r;
      for (const s of [-1, 1]) { const o = position.length / 3, px = -sin(a) * s, pz = cos(a) * s;
        position.push(cx - cos(a) * 1.2, y, cz - sin(a) * 1.2, cx + cos(a) * 1.2, y, cz + sin(a) * 1.2, cx + px * width + cos(a) * 2.6, y - 1.8, cz + pz * width + sin(a) * 2.6); uv.push(.5, t, .5, t, .9, t); index.push(o, o + 1, o + 2); } }
  }
  return geometry(position, uv, index);
}
function geometry(position: number[], uv: number[], index: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(position.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(index);
  return g;
}
function foliage(root: string, tip: string, sway: number) {
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .8 });
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shared, { cRoot: { value: new THREE.Color(root) }, cTip: { value: new THREE.Color(tip) }, uSway: { value: sway } });
    shader.vertexShader = 'uniform float uTime,uSway;uniform vec3 uHero;varying vec2 gu,gw;varying float gs;\n' + shader.vertexShader.replace('#include <project_vertex>', `
      gu=uv;vec4 wp=modelMatrix*instanceMatrix*vec4(transformed,1.);gs=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*43758.5);gw=wp.xz;
      float bend=smoothstep(0.,14.,transformed.y)*uSway;wp.x+=bend*(sin(uTime*1.6+wp.x*.021+wp.z*.017)*2.6+sin(uTime*3.9+wp.x*.09)*.8);
      vec2 dd=wp.xz-uHero.xz;float dl=length(dd);wp.xz+=normalize(dd+.01)*smoothstep(34.,6.,dl)*8.*bend;wp.y*=1.-.45*smoothstep(30.,8.,dl);
      vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;`);
    shader.fragmentShader = 'uniform vec3 cRoot,cTip;varying vec2 gu,gw;varying float gs;\n' + fieldGLSL + shader.fragmentShader
      .replace('#include <color_fragment>', 'diffuseColor.rgb=mix(cRoot,cTip,gu.y*gu.y*.9+.1*gs)*(.65+.6*gs)*(.35+.65*gu.y);')
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize((viewMatrix*vec4(.12,1.,.25,0.)).xyz);vec3 nonPerturbedNormal=normal;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*(gu.y*.1+fieldAt(gw)*gu.y*.8);');
  };
  mat.customProgramCacheKey = () => 'foliage';
  return mat;
}
let bladeGeometry, fernGeometry;
function grove(world: World, group, at, rand, w: number, h: number, second: string, glint: string, border: string) {
  leafMaterials ??= {};
  const key = second + glint, pair = leafMaterials[key] ??= [foliage(mixHex(second, '#0a1c10', .75), mixHex(second, glint, .35), 1), foliage(mixHex(second, '#06170c', .7), mixHex(second, glint, .2), .4)];
  bladeGeometry ??= blades(); fernGeometry ??= fern();
  const patches = [new Map<string, any[]>(), new Map<string, any[]>()], o = new THREE.Object3D(), per = border === 'grave' ? 5 : 9;
  const wave = (x: number, z: number) => sin(x * .011 + 3 * sin(z * .006)) * sin(z * .013 + 2 * sin(x * .005));
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
    if (!at(x, z)) continue;
    const key = (x >> 4) + '_' + (z >> 4), edgeE = !at(x + 1, z), edgeW = !at(x - 1, z), edgeN = !at(x, z - 1), edgeS = !at(x, z + 1);
    for (let i = 0; i < per; i++) {
      const u = rand(), v = rand(), X = (x + u) * tile, Z = (z + v) * tile, edge = edgeE && u > .65 || edgeW && u < .35 || edgeN && v < .35 || edgeS && v > .65;
      if (!edge && wave(X, Z) + rand() * .5 < .12) continue;
      const kind = rand() < (edge ? .17 : .018) ? 1 : 0, s = .75 + rand() * .8 + (edge ? .45 : 0);
      o.position.set(X, 0, Z); o.rotation.set(0, rand() * 6.3, 0); o.scale.set(s, s * (.75 + rand() * .6), s); o.updateMatrix();
      if (!patches[kind].has(key)) patches[kind].set(key, []);
      patches[kind].get(key).push(o.matrix.clone());
    }
  }
  patches.forEach((map, kind) => { for (const list of map.values()) {
    const mesh = new THREE.InstancedMesh(kind ? fernGeometry : bladeGeometry, pair[kind], list.length);
    // Shuffled, so drawing only part of a patch thins it evenly.
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    list.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.receiveShadow = true; mesh.computeBoundingSphere(); group.add(mesh); world.meshes.push(mesh); world.grass.push(mesh);
  } });
}

export function shaftOf(color: [number, number, number]) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
    uniforms: { uTime: shared.uTime, uNoise: shared.uNoise, c: { value: new THREE.Vector3(...color) } },
    vertexShader: 'varying vec2 u;varying vec3 w;void main(){u=uv;vec4 q=modelMatrix*instanceMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
    fragmentShader: 'varying vec2 u;varying vec3 w;uniform float uTime;uniform vec3 c;' + noiseGLSL + cloudGLSL + 'void main(){float a=pow(sin(3.1416*u.x),2.)*smoothstep(0.,.25,u.y)*smoothstep(1.,.45,u.y);a*=.55+.9*nf(vec2(u.x*5.,uTime*.12+w.x*.01));gl_FragColor=vec4(c*a,1.);}' });
}
function shafts(world: World, group, at, rand, w: number, h: number, color: string) {
  shaftMaterial ??= shaftOf([0, 0, 0]);
  shaftMaterial.uniforms.c.value.set(...rgb(color)).multiplyScalar(.12);
  const list = [], o = new THREE.Object3D();
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) if (at(x, z) && (x * 7 + z * 13) % 71 === 0) {
    o.position.set(x * tile - 60, 120, z * tile - 45); o.rotation.set(0, .25, -.5); o.scale.set(74 + rand() * 50, 300, 1); o.updateMatrix(); list.push(o.matrix.clone());
  }
  if (!list.length) return;
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), shaftMaterial, list.length);
  list.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.frustumCulled = false; mesh.renderOrder = 15; group.add(mesh); world.meshes.push(mesh);
}

export function disposeWorld(world: World | null, group) {
  for (const mesh of world?.meshes || []) {
    group.remove(mesh);
    if (mesh.isInstancedMesh) mesh.dispose();
    else { mesh.material.dispose(); mesh.geometry.dispose(); }
  }
  for (const item of world?.owned || []) item.dispose();
}
