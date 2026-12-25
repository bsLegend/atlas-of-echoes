// The land, water, mist and foliage outside the walkable floor.
import { TILE_SIZE as T } from '../../data/constants';
import type { Surrounding } from '../../data/surroundings';
import { distanceTo } from '../../engine/grid';
import { runtime } from '../../state/store';
import { cloudGLSL, fieldGLSL, noiseGLSL, shared } from './shared';

const { min, max, sin, cos, floor, abs, hypot } = Math;
/** Tiles drawn beyond the grid, and distance samples per tile. */
export const PAD = 14, RES = 3;
export const smooth = (a: number, b: number, x: number) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (x: number, y: number) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
function noise(x: number, y: number) {
  const i = floor(x), j = floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}
const cloud = (x: number, y: number) => noise(x, y) * .57 + noise(x * 2.1 + 5, y * 2.1) * .29 + noise(x * 4.3, y * 4.3 + 9) * .14;
/** Tilted slabs with sharp seams, from -.5 to .5. */
export function slabs(x: number, y: number) {
  const i = floor(x), j = floor(y);
  let near = 9, height = 0;
  for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) {
    const u = i + a, v = j + b, dx = x - u - .1 - .8 * hash(u, v), dy = y - v - .1 - .8 * hash(v + 71, u), d = dx * dx + dy * dy;
    if (d < near) { near = d; height = (hash(u + 13, v + 5) - .5) * .8 + (hash(u + 3, v + 41) - .5) * dx + (hash(u + 29, v + 17) - .5) * dy; }
  }
  return height;
}

export interface Edge {
  /** Tiles from a point in world pixels to the floor. Negative on the floor. */
  at: (x: number, z: number) => number;
  /** Tiles to the floor straight up-screen. Scenery may only be so tall there, or it hides a fight. */
  north: (x: number, z: number) => number;
  /** Tiles to the nearest land: the floor and every feature that stands on dry ground. */
  land: (x: number, z: number) => number;
  /** Direction towards the floor. */
  facing: (x: number, z: number) => number;
  /** Whether a solid feature of the layout stands here. */
  feature: (x: number, z: number) => boolean;
  mask: any;
}
export const tallest = (north: number) => north * T * 1.08;

export function readEdge(): Edge {
  const { grid, mapW: w } = runtime, n = (w + PAD * 2) * RES, dry = new Uint8Array(w * w);
  for (const f of runtime.mapFeatures) {
    if (f.kind === 'pond' || f.kind === 'rotunda' || f.kind === 'fissure') continue;
    const rx = f.w ? f.w / 2 : f.r + (f.kind === 'wreck' ? 4 : 0), rz = f.h ? f.h / 2 : rx;
    for (let z = max(0, floor(f.y - rz - 1)); z <= min(w - 1, f.y + rz + 1); z++) for (let x = max(0, floor(f.x - rx - 1)); x <= min(w - 1, f.x + rx + 1); x++) if (!grid[z * w + x]) dry[z * w + x] = 1;
  }
  const tile = (i: number) => { const X = floor(i % n / RES) - PAD, Z = floor(floor(i / n) / RES) - PAD; return X >= 0 && Z >= 0 && X < w && Z < w ? Z * w + X : -1; };
  const cell = Int32Array.from({ length: n * n }, (_, i) => tile(i));
  const signed = (inside: (i: number) => boolean) => {
    const out = distanceTo(n, inside), back = distanceTo(n, i => !inside(i));
    let d = new Float32Array(n * n);
    for (let i = 0; i < d.length; i++) d[i] = (out[i] ? out[i] - .5 : .5 - back[i]) / RES;
    // Rounds the corners of the tiles off.
    for (let pass = 0; pass < 2; pass++) {
      const s = d.slice();
      for (let z = 1; z < n - 1; z++) for (let x = 1; x < n - 1; x++) { const i = z * n + x; d[i] = (s[i] * 2 + s[i - 1] + s[i + 1] + s[i - n] + s[i + n]) / 6; }
    }
    return d;
  };
  const d = signed(i => cell[i] >= 0 && grid[cell[i]] === 1);
  const land = dry.some(Boolean) ? signed(i => cell[i] >= 0 && (grid[cell[i]] === 1 || dry[cell[i]] === 1)) : d;
  let up = new Float32Array(n * n).fill(99);
  for (let x = 0; x < n; x++) for (let z = 0, last = -999; z < n; z++) {
    for (let k = -2; k <= 2; k++) if (d[z * n + max(0, min(n - 1, x + k))] < 0) last = z;
    up[z * n + x] = min(99, (z - last) / RES);
  }
  for (let pass = 0; pass < 5; pass++) {
    const s = up.slice();
    for (let z = 1; z < n - 1; z++) for (let x = 1; x < n - 1; x++) { const i = z * n + x; up[i] = min(s[i] + .12, (s[i] + min(12, s[i - 1]) + min(12, s[i + 1]) + min(12, s[i - n]) + min(12, s[i + n])) / 5); }
  }
  const bytes = new Uint8Array(n * n * 2), byte = (v: number) => max(0, min(255, (.5 - v / 16) * 255));
  for (let i = 0; i < d.length; i++) { bytes[i * 2] = byte(d[i]); bytes[i * 2 + 1] = byte(land[i]); }
  const mask = new THREE.DataTexture(bytes, n, n, THREE.RGFormat);
  mask.unpackAlignment = 1; mask.magFilter = mask.minFilter = THREE.LinearFilter; mask.needsUpdate = true;
  const read = (f: Float32Array) => (x: number, z: number) => {
    const X = max(0, min(n - 1.001, (x / T + PAD) * RES - .5)), Z = max(0, min(n - 1.001, (z / T + PAD) * RES - .5)), i = floor(X), j = floor(Z), u = X - i, v = Z - j, k = j * n + i;
    return mix(mix(f[k], f[k + 1], u), mix(f[k + n] ?? f[k], f[k + n + 1] ?? f[k], u), v);
  };
  const at = read(d);
  return { at, north: read(up), land: read(land), mask,
    facing: (x, z) => Math.atan2(at(x - 40, z) - at(x + 40, z), at(x, z - 40) - at(x, z + 40)),
    feature: (x, z) => { const X = floor(x / T), Z = floor(z / T); return X >= 0 && Z >= 0 && X < w && Z < w && dry[Z * w + X] === 1; } };
}

/** Height in pixels at a distance `d` from the floor. x and z are in tiles, `room` is the tallest allowed. */
const reliefs: Record<string, (d: number, x: number, z: number, room: number) => number> = {
  cliffs: (d, x, z, room) => {
    const e = d + (cloud(x * .7, z * .7) - .5) * 1.3, raw = 60 * smooth(.1, .7, e) + 170 * smooth(.8, 5, e) + 90 * (cloud(x * .3, z * .3) - .45) * smooth(.8, 3, d), bed = floor(raw / 46), f = raw / 46 - bed;
    return min((bed + smooth(.6, .96, f)) * 46 + slabs(x * 1.5, z * 1.5) * 34 * smooth(.2, 1, d), room);
  },
  mountains: (d, x, z, room) => {
    const ridge = 1 - abs(2 * cloud(x * .22, z * .22 + 7) - 1), fine = 1 - abs(2 * noise(x * .8 + 3, z * .8) - 1);
    return min(34 * smooth(.05, .5, d) + smooth(.3, 4.5, d) * (250 * ridge ** 2.2 + 60 * fine) + slabs(x * 1.3, z * 1.3) * 46 * smooth(.2, 1.2, d), room);
  },
  ice: (d, x, z, room) => {
    const e = d + (cloud(x * .8, z * .8) - .5) * 1.2, block = slabs(x * .9, z * .9);
    return min(48 * smooth(.1, .5, e) + 150 * smooth(.9, 4.5, e) * (.75 + .8 * block) + block * 60 * smooth(.2, 1, d), room);
  },
  cave: (d, x, z, room) => {
    const wall = smooth(.4, .56, cloud(x * .13 + 2, z * .13)), e = d + (cloud(x * .9, z * .9) - .5);
    return min(mix(-26, 60 * smooth(.1, .7, e) + 150 * smooth(.8, 4, e) + slabs(x * 1.4, z * 1.4) * 44 * smooth(.2, 1, d), wall), room);
  },
  drop: (d, x, z) => {
    const e = d + (cloud(x * 1.1, z * 1.1) - .5) * .8 * smooth(0, .5, d), raw = 150 * smooth(.02, .4, e) + 290 * smooth(.4, 2.8, e), bed = floor(raw / 54), f = raw / 54 - bed;
    return -(bed + smooth(.5, .95, f)) * 54 + slabs(x * 1.6, z * 1.6) * 40 * smooth(.1, .8, d);
  }
};
const CHUNK = 12, FINE = 4;

/** Layered rock. `drop` darkens with depth, `summit` is wet and dark near the sea. */
export function rockMaterial(style: string, colors: string[]) {
  const below = style === 'drop';
  const own = { a: { value: new THREE.Color(colors[0]) }, b: { value: new THREE.Color(colors[1]) }, c: { value: new THREE.Color(colors[2]) } };
  const mat = new THREE.MeshStandardMaterial({ roughness: style === 'ice' ? .45 : .92, metalness: 0, envMapIntensity: .8, side: THREE.DoubleSide });
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shared, own);
    shader.vertexShader = 'varying vec3 vW,vG;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=position;vG=normal;');
    shader.fragmentShader = 'varying vec3 vW,vG;uniform vec3 a,b,c;\n' + noiseGLSL + fieldGLSL + shader.fragmentShader
      .replace('#include <color_fragment>', `
        float up=normalize(vG).y,q=n3(vW*.012),w=n3(vW*.05),k=n3(vW*.21);
        ${style === 'ice' ? 'diffuseColor.rgb=mix(mix(a,b,q),c,smoothstep(.5,.85,up)*.95)*(.75+.4*w);'
      : `float y=vW.y+q*46.+w*12.,bed=.5+.5*sin(y*.115),seam=.5+.5*sin(y*.31+2.);vec3 r=mix(a,b,smoothstep(.25,.75,bed));r=mix(r,c,smoothstep(.75,.98,seam)*.4);diffuseColor.rgb=r*(.6+.5*w+.3*k)*mix(1.,.8,smoothstep(.6,.95,up));`}
        ${below ? 'diffuseColor.rgb*=mix(1.,.2,smoothstep(60.,420.,-vW.y));' : style === 'summit' ? 'diffuseColor.rgb*=mix(1.,.34,smoothstep(120.,500.,-vW.y));' : 'diffuseColor.rgb*=mix(.75,1.,smoothstep(-4.,42.,vW.y));'}`)
      .replace('#include <normal_fragment_maps>', `{float e=1.5,h=n3(vW*.09)*8.+n3(vW*.3)*2.4;vec3 g=vec3(n3((vW+vec3(e,0,0))*.09)*8.+n3((vW+vec3(e,0,0))*.3)*2.4-h,n3((vW+vec3(0,e,0))*.09)*8.+n3((vW+vec3(0,e,0))*.3)*2.4-h,n3((vW+vec3(0,0,e))*.09)*8.+n3((vW+vec3(0,0,e))*.3)*2.4-h)/e;normal=normalize(normal-(viewMatrix*vec4(g,0.)).xyz*.8);}`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*fieldAt(vW.xz)*.5;');
  };
  mat.customProgramCacheKey = () => 'terrain' + style;
  return mat;
}

/** Rocky ground outside the floor, cut into chunks so only the visible part is drawn. */
export function terrain(style: string, edge: Edge, colors: string[], group) {
  const relief = reliefs[style], w = runtime.mapW, below = style === 'drop', step = T / FINE, meshes = [];
  const height = (X: number, Z: number) => {
    const d = edge.at(X, Z);
    if (d < -.12 || edge.feature(X, Z)) return -4;
    return relief(max(0, d), X / T, Z / T, tallest(edge.north(X, Z))) - (d < .04 && !below ? 4 : 0);
  };
  const mat = rockMaterial(style, colors);
  const n = CHUNK * FINE + 1;
  for (let cz = -PAD; cz < w + PAD; cz += CHUNK) for (let cx = -PAD; cx < w + PAD; cx += CHUNK) {
    // One extra ring of samples keeps the normals continuous across chunks.
    const m = n + 2, tall = new Float32Array(m * m), open = new Uint8Array(m * m), index: number[] = [];
    let any = false;
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
      const X = cx * T + (i - 1) * step, Z = cz * T + (j - 1) * step, d = edge.at(X, Z);
      open[j * m + i] = Number(d > -.1 && d < 11);
      any ||= !!open[j * m + i];
      tall[j * m + i] = d < 11.5 ? height(X, Z) : 0;
    }
    if (!any) continue;
    const position = new Float32Array(n * n * 3), normal = new Float32Array(n * n * 3);
    for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o += 3) {
      const k = (j + 1) * m + i + 1, dx = tall[k - 1] - tall[k + 1], dz = tall[k - m] - tall[k + m], l = hypot(dx, 2 * step, dz);
      position[o] = cx * T + i * step; position[o + 1] = tall[k]; position[o + 2] = cz * T + j * step;
      normal[o] = dx / l; normal[o + 1] = 2 * step / l; normal[o + 2] = dz / l;
      if (i < n - 1 && j < n - 1 && (open[k] || open[k + 1] || open[k + m] || open[k + m + 1])) {
        const v = j * n + i;
        // Splits each cell along its flatter diagonal, which keeps crests sharp.
        if (abs(tall[k] - tall[k + m + 1]) < abs(tall[k + 1] - tall[k + m])) index.push(v, v + n, v + n + 1, v, v + n + 1, v + 1);
        else index.push(v, v + n, v + 1, v + 1, v + n, v + n + 1);
      }
    }
    if (!index.length) continue;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3)); geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3)); geometry.setIndex(index);
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.castShadow = !below; mesh.receiveShadow = true;
    group.add(mesh); meshes.push(mesh);
  }
  return meshes;
}

/** Mist that thickens away from the floor. Shining mist is a closed sea of clouds. */
export function mistPlane(edge: Edge, [color, height, density, light = 1]: Surrounding['mist'], group) {
  const w = (runtime.mapW + PAD * 2) * T;
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { uTime: shared.uTime, uNoise: shared.uNoise, m: { value: edge.mask }, c: { value: new THREE.Color(color).multiplyScalar(light) }, k: { value: density } },
    vertexShader: 'varying vec2 u,p;void main(){u=vec2(uv.x,1.-uv.y);vec4 q=modelMatrix*vec4(position,1.);p=q.xz;gl_Position=projectionMatrix*viewMatrix*q;}',
    fragmentShader: 'varying vec2 u,p;uniform sampler2D m;uniform vec3 c;uniform float k,uTime;' + cloudGLSL + `void main(){
      float d=(.5-texture2D(m,u).r)*16.,n=nf(p*.006+vec2(uTime*.03,uTime*.014)),l=ng(p*.015-vec2(uTime*.04,0.)),a=smoothstep(.1,2.8,d+(l-.5)*1.4)*(.45+.9*n*l*2.2);
      gl_FragColor=vec4(c*(.07+.24*n*l*2.),${light > 1 ? '1.' : 'clamp(a*k,0.,.94)'});}` });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, w).rotateX(-Math.PI / 2), mat);
  mesh.position.set(runtime.mapW * T / 2, height, runtime.mapW * T / 2);
  mesh.renderOrder = 6;
  group.add(mesh);
  return mesh;
}

export interface Clump { x: number; y: number; z: number; size: number; turn: number }
/** Splits a list into the 900 pixel sectors that are culled one by one. */
export function sectors<P extends { x: number; z: number }>(list: P[]) {
  const map = new Map<string, P[]>();
  for (const p of list) { const key = floor(p.x / 900) + '_' + floor(p.z / 900); if (!map.has(key)) map.set(key, []); map.get(key).push(p); }
  return [...map.values()];
}

let crowns: any[];
/** Leaf clusters around five offset centres. Fewer, larger leaves stand in at a distance and in shadows. */
function crownGeometry(count: number, size: number) {
  const position = [], normal = [], uv = [], index = [];
  let seed = 5;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const puffs = [[0, 0, 0, 1], [.62, -.18, .2, .72], [-.5, -.12, .45, .76], [.05, -.2, -.6, .7], [-.1, .42, .05, .66]];
  for (let i = 0; i < count; i++) {
    const [px, py, pz, pr] = puffs[i % 5], a = rand() * 6.283, y = rand() * 1.7 - .7, q = Math.sqrt(max(0, 1 - y * y)), n = [cos(a) * q, y, sin(a) * q], R = pr * (.82 + rand() * .22);
    const at = [px + n[0] * R, py + n[1] * R * .72, pz + n[2] * R], b = rand() * 6.283, w = size * (.055 + rand() * .04), along = [cos(b), (rand() - .5) * .8, sin(b)], across = [-sin(b), (rand() - .5) * .8, cos(b)], o = position.length / 3;
    for (const [e, f] of [[-1.5, 0], [0, -.7], [1.5, 0], [0, .7]]) {
      for (let k = 0; k < 3; k++) position.push(at[k] + (along[k] * e + across[k] * f) * w - (k === 1 ? abs(e) * .03 : 0));
      normal.push(...n); uv.push(R, .5 + .5 * n[1] + py * .4);
    }
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index);
  return g;
}
export function canopies(list: Clump[], dark: string, light: string, group) {
  crowns ??= [crownGeometry(2000, .8), crownGeometry(1300, .95), crownGeometry(150, 2.7)];
  const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .85, envMapIntensity: .5 }), own = { a: { value: new THREE.Color(dark) }, b: { value: new THREE.Color(light) } };
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shared, own);
    shader.vertexShader = 'uniform float uTime;varying vec2 q;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n q=uv;{float s=instanceMatrix[3].x*.013+instanceMatrix[3].z*.009;transformed.xz+=vec2(sin(uTime*.9+s+position.y*2.),cos(uTime*.7+s*1.3))*.022*(position.y+1.);}');
    shader.fragmentShader = 'varying vec2 q;uniform vec3 a,b;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb*=mix(a,b,smoothstep(.35,1.2,q.y))*mix(.45,1.15,smoothstep(.1,1.,q.y));')
      .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
  };
  mat.customProgramCacheKey = () => 'canopy';
  const o = new THREE.Object3D(), color = new THREE.Color();
  return sectors(list).map(part => {
    const mesh = new THREE.InstancedMesh(crowns[1], mat, part.length);
    part.forEach((c, i) => {
      o.position.set(c.x, c.y, c.z); o.rotation.set(0, c.turn, 0); o.scale.setScalar(c.size); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
      const v = .78 + hash(floor(c.x), floor(c.z)) * .5;
      mesh.setColorAt(i, color.setRGB(v * (.9 + hash(floor(c.z), floor(c.x)) * .3), v, v * .92));
    });
    mesh.userData.lods = [crowns[0], crowns[1]];
    mesh.userData.outline = crowns[2];
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
    return mesh;
  });
}

const billboard = (kind: 'fire' | 'smoke', ghost = false) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: kind === 'fire' ? THREE.AdditiveBlending : THREE.NormalBlending,
  uniforms: { uTime: shared.uTime, uNoise: shared.uNoise },
  vertexShader: `varying vec2 u;varying float s;void main(){u=uv;vec3 at=instanceMatrix[3].xyz;float w=length(instanceMatrix[0].xyz),h=length(instanceMatrix[1].xyz);s=fract(at.x*.0137+at.z*.0171)*17.;
    vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);gl_Position=projectionMatrix*viewMatrix*vec4(at+right*(uv.x-.5)*w+vec3(0.,uv.y*h,0.),1.);}`,
  fragmentShader: 'varying vec2 u;varying float s;uniform float uTime;' + cloudGLSL + (kind === 'fire'
    ? `void main(){float t=uTime*1.5+s,n=nf(vec2(u.x*3.2+s,u.y*2.3-t)),m=ng(vec2(u.x*7.+s,u.y*5.-t*1.7)),x=(u.x-.5)*2.+(n-.5)*1.3*u.y,shape=(1.-abs(x)*(1.15+u.y*1.7))-u.y*.72+(n-.5)*.95+(m-.5)*.4;
      float a=smoothstep(.0,.42,shape)*smoothstep(0.,.2,u.y)*smoothstep(1.,.72,u.y),core=smoothstep(.25,.85,shape);gl_FragColor=vec4(mix(vec3(1.2,.2,.025),vec3(2.1,1.05,.3),core)${ghost ? '.bgr*vec3(.75,1.25,1.)' : ''}*a,1.);}`
    : `void main(){float t=uTime*.16+s,n=nf(vec2(u.x*2.2+s,u.y*1.7-t)),m=ng(vec2(u.x*4.5-s,u.y*3.4-t*1.5)),x=(u.x-.5)*2.+(n-.5)*.8*u.y;
      float a=smoothstep(1.,.05,abs(x)/(.34+.66*u.y))*smoothstep(0.,.16,u.y)*smoothstep(1.,.5,u.y)*smoothstep(.2,.62,n*.7+m*.45);gl_FragColor=vec4(mix(vec3(.42,.15,.05),vec3(.15,.125,.12),smoothstep(0.,.4,u.y)),a*.85);}`) });
let fireLook, ghostLook, smokeLook, card;
/** Flames or smoke that always face the camera. One draw call per sector. */
export function plumes(kind: 'fire' | 'smoke', list: { x: number; y: number; z: number; wide: number; tall: number }[], group, ghost = false) {
  const mat = kind === 'fire' ? ghost ? ghostLook ??= billboard('fire', true) : fireLook ??= billboard('fire') : smokeLook ??= billboard('smoke'), o = new THREE.Object3D();
  card ??= new THREE.PlaneGeometry(1, 1);
  return sectors(list).map(part => {
    // Far to near, so smoke blends in the right order.
    part.sort((a, b) => a.z - b.z);
    const mesh = new THREE.InstancedMesh(card, mat, part.length);
    part.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.scale.set(p.wide, p.tall, 1); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
    mesh.computeBoundingSphere();
    mesh.boundingSphere.radius += 260;
    mesh.renderOrder = kind === 'fire' ? 9 : 10;
    group.add(mesh);
    return mesh;
  });
}
