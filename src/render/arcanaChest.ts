import { hardware, type Hardware } from './leagueHardware';
import { leagueTime, tau, type Point } from './leagueGeometry';
import { Glow, Spark, Star, glow, type effects } from './astral/fx';

type Fx = ReturnType<typeof effects>;

interface ChestTierPalette {
  name: string;
  body: number;
  bodyDeep: number;
  trim: number;
  trimDark: number;
  trimHighlight: number;
  glow: string;
  glowHex: number;
  core: string;
  coreHex: number;
  gem: number;
  gemColors: number[];
  plinthTop: number;
  plinthTopHex: string;
  plinthEdgeHex: string;
  plinthRim: number;
  plinthDark: number;
  line: string;
  lineColors: string[];
  cardColors: [string, string, string];
  rainbow?: boolean;
  lightning?: boolean;
}

export const CHEST_TIERS: ChestTierPalette[] = [
  {
    name: 'Green',
    body: 0x31663f,
    bodyDeep: 0x1b3b24,
    trim: 0xc9a052,
    trimDark: 0x624c22,
    trimHighlight: 0xf0d27f,
    glow: '#3cf27e',
    glowHex: 0x3cf27e,
    core: '#e2ffee',
    coreHex: 0xd9ffe8,
    gem: 0x34f07a,
    gemColors: [0x34f07a, 0x55ffa0, 0x2be070, 0x4ef58e],
    plinthTop: 0x4c5257,
    plinthTopHex: '#50565c',
    plinthEdgeHex: '#737a80',
    plinthRim: 0xa88a4c,
    plinthDark: 0x2f3236,
    line: '#49f78a',
    lineColors: ['#49f78a', '#98ffbe'],
    cardColors: ['#34f27d', '#5cff9e', '#2ee874']
  },
  {
    name: 'Blue',
    body: 0x284d82,
    bodyDeep: 0x172e52,
    trim: 0xa6bbd9,
    trimDark: 0x485b78,
    trimHighlight: 0xe3eeff,
    glow: '#3ca8ff',
    glowHex: 0x3ca8ff,
    core: '#e3f7ff',
    coreHex: 0xdff6ff,
    gem: 0x38a8ff,
    gemColors: [0x38a8ff, 0x66ccff, 0x2c94ff, 0x55beff],
    plinthTop: 0x58667a,
    plinthTopHex: '#5b6b82',
    plinthEdgeHex: '#889ab5',
    plinthRim: 0x8ea3bd,
    plinthDark: 0x313a4a,
    line: '#59caff',
    lineColors: ['#59caff', '#c2eeff'],
    cardColors: ['#3aa8ff', '#70d4ff', '#2e98f5']
  },
  {
    name: 'Purple',
    body: 0x4a2e6b,
    bodyDeep: 0x28183d,
    trim: 0xd6a956,
    trimDark: 0x6e5120,
    trimHighlight: 0xf7d88a,
    glow: '#d45cff',
    glowHex: 0xd45cff,
    core: '#fde5ff',
    coreHex: 0xf9dcff,
    gem: 0xd45cff,
    gemColors: [0xd45cff, 0xf27cff, 0xbe4ef5, 0xeb70ff],
    plinthTop: 0x463d54,
    plinthTopHex: '#4a4059',
    plinthEdgeHex: '#736587',
    plinthRim: 0xbc934a,
    plinthDark: 0x272030,
    line: '#f2bd5e',
    lineColors: ['#f2bd5e', '#e380ff'],
    cardColors: ['#d058ff', '#f282ff', '#bc48ff']
  },
  {
    name: 'Gold',
    body: 0xb07c20,
    bodyDeep: 0x734b0d,
    trim: 0xf7d066,
    trimDark: 0xa6771c,
    trimHighlight: 0xfff2b2,
    glow: '#ffd64f',
    glowHex: 0xffd64f,
    core: '#fffbe0',
    coreHex: 0xfff6c4,
    gem: 0xffe054,
    gemColors: [0xffe054, 0xffef8a, 0xffcb38, 0xffe86e],
    plinthTop: 0xd4c298,
    plinthTopHex: '#d8c7a0',
    plinthEdgeHex: '#f0e1be',
    plinthRim: 0xe6be58,
    plinthDark: 0x826736,
    line: '#ffe97d',
    lineColors: ['#ffe97d', '#fff8cc'],
    cardColors: ['#ffcf42', '#ffea75', '#ffc633']
  },
  {
    name: 'Red',
    body: 0x5c1a20,
    bodyDeep: 0x300b10,
    trim: 0xb85e3e,
    trimDark: 0x572618,
    trimHighlight: 0xe88b60,
    glow: '#ff3344',
    glowHex: 0xff3344,
    core: '#ffe2d6',
    coreHex: 0xffcdba,
    gem: 0xff2b3c,
    gemColors: [0xff2b3c, 0xff5e3a, 0xee1a2e, 0xff4833],
    plinthTop: 0x4c302b,
    plinthTopHex: '#50322c',
    plinthEdgeHex: '#7a4d42',
    plinthRim: 0x964f38,
    plinthDark: 0x2b1815,
    line: '#ff6438',
    lineColors: ['#ff5e3a', '#ffb454'],
    cardColors: ['#ff3344', '#ff6b38', '#ff293b'],
    lightning: true
  },
  {
    name: 'Rainbow',
    body: 0xb8cbed,
    bodyDeep: 0x879ec7,
    trim: 0xeaf1ff,
    trimDark: 0x94a3bf,
    trimHighlight: 0xffffff,
    glow: '#78ebff',
    glowHex: 0x78ebff,
    core: '#ffffff',
    coreHex: 0xffffff,
    gem: 0x78ebff,
    gemColors: [0x4ef2ff, 0xff70d0, 0xffe066, 0x9b78ff],
    plinthTop: 0xbcc9de,
    plinthTopHex: '#c2cfe3',
    plinthEdgeHex: '#e4ecf9',
    plinthRim: 0xd9e3f5,
    plinthDark: 0x7684a3,
    line: '#8ef5ff',
    lineColors: ['#3df2ff', '#ff66cc', '#ffe052', '#52ff9a', '#a673ff'],
    cardColors: ['#40f5b5', '#70ccff', '#ff6be0'],
    rainbow: true
  }
];

function tierOf(tier: number) {
  return CHEST_TIERS[Math.max(0, Math.min(CHEST_TIERS.length - 1, tier | 0))];
}

function makeOctagonShape(rx: number, rz: number, cx = 0.44, cz = 0.48) {
  const s = new THREE.Shape();
  const px = rx * (1 - cx);
  const pz = rz * (1 - cz);
  s.moveTo(-px, -rz);
  s.lineTo(px, -rz);
  s.lineTo(rx, -pz);
  s.lineTo(rx, pz);
  s.lineTo(px, rz);
  s.lineTo(-px, rz);
  s.lineTo(-rx, pz);
  s.lineTo(-rx, -pz);
  s.closePath();
  return s;
}

function makeShieldShape(w: number, h: number) {
  const hw = w / 2, hh = h / 2;
  const s = new THREE.Shape();
  s.moveTo(0, hh);
  s.quadraticCurveTo(hw * 0.6, hh * 0.85, hw, hh * 0.56);
  s.lineTo(hw, -hh * 0.18);
  s.quadraticCurveTo(hw * 0.82, -hh * 0.72, 0, -hh);
  s.quadraticCurveTo(-hw * 0.82, -hh * 0.72, -hw, -hh * 0.18);
  s.lineTo(-hw, hh * 0.56);
  s.quadraticCurveTo(-hw * 0.6, hh * 0.85, 0, hh);
  s.closePath();
  return s;
}

function makeKeyholeShape(s: number) {
  const shape = new THREE.Shape();
  shape.moveTo(-0.9 * s, -3.2 * s);
  shape.lineTo(0.9 * s, -3.2 * s);
  shape.lineTo(0.55 * s, 0.2 * s);
  shape.absarc(0, 1.35 * s, 1.35 * s, -Math.PI * 0.36, Math.PI * 1.36, false);
  shape.closePath();
  return shape;
}

function rivet(k: Hardware, c: number, dark: number, x: number, y: number, z: number, nx = 0, ny = 0, nz = 1, r = 0.85) {
  k.pin(dark, [x, y, z], [x + nx * 0.25, y + ny * 0.25, z + nz * 0.25], r * 1.15, r * 1.05, false, 8);
  k.pin(c, [x + nx * 0.25, y + ny * 0.25, z + nz * 0.25], [x + nx * 0.75, y + ny * 0.75, z + nz * 0.75], r * 0.9, r * 0.55, false, 8);
}

function astrolabeMedallion(k: Hardware, trim: number, dark: number, cx: number, cy: number, cz: number, signZ: number) {
  const z = cz + signZ * 0.2;
  const r = 6.2;
  // Dark recessed disc backing
  k.pin(dark, [cx, cy, cz - signZ * 0.3], [cx, cy, z + signZ * 0.3], r + 0.5, r + 0.5, false, 18);
  // Outer carved ring
  k.part(new THREE.TorusGeometry(r, 0.72, 7, 22).translate(cx, cy, z + signZ * 0.45), trim);
  // Inner ring
  k.part(new THREE.TorusGeometry(r * 0.56, 0.42, 6, 18).translate(cx, cy, z + signZ * 0.55), trim);
  // 8-ray compass spokes
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 4;
    const len = i % 2 === 0 ? r * 0.96 : r * 0.76;
    const dx = Math.cos(a) * len, dy = Math.sin(a) * len;
    k.pin(trim, [cx - dx, cy - dy, z + signZ * 0.5], [cx + dx, cy + dy, z + signZ * 0.5], 0.36, 0.36, false, 6);
  }
  // Center boss
  k.stud(trim, [cx, cy, z + signZ * 0.72], 1.35);
}

// ---------------------------------------------------------------------------
// Cached Procedural Textures
// ---------------------------------------------------------------------------

const plinthTexCache = new Map<number, { map: any; emissive: any }>();
function getPlinthTextures(tier: number) {
  const idx = Math.max(0, Math.min(5, tier | 0));
  if (plinthTexCache.has(idx)) return plinthTexCache.get(idx)!;
  const p = CHEST_TIERS[idx];
  const size = 256;

  const base = document.createElement('canvas');
  base.width = base.height = size;
  const c = base.getContext('2d')!;

  const em = document.createElement('canvas');
  em.width = em.height = size;
  const e = em.getContext('2d')!;

  // Base stone gradient
  const grad = c.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size * 0.62);
  grad.addColorStop(0, p.plinthEdgeHex);
  grad.addColorStop(0.65, p.plinthTopHex);
  grad.addColorStop(1, '#1d1f26');
  c.fillStyle = grad;
  c.fillRect(0, 0, size, size);

  if (p.rainbow) {
    // Soft opalescent iridescent sheen across the white-silver plinth
    const rg = c.createLinearGradient(0, 0, size, size);
    rg.addColorStop(0, 'rgba(130,245,255,0.22)');
    rg.addColorStop(0.35, 'rgba(205,150,255,0.18)');
    rg.addColorStop(0.68, 'rgba(255,220,140,0.18)');
    rg.addColorStop(1, 'rgba(255,130,210,0.22)');
    c.fillStyle = rg;
    c.fillRect(0, 0, size, size);
  }

  // Subtle stone grain speckles
  for (let i = 0; i < 420; i++) {
    const x = (Math.sin(i * 127.1 + idx * 31) * 0.5 + 0.5) * size;
    const y = (Math.sin(i * 311.7 + idx * 17) * 0.5 + 0.5) * size;
    const r = 1 + (i % 4) * 0.7;
    c.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
    c.fillRect(x, y, r, r);
  }

  // Contact ambient occlusion rectangle under the chest body
  const ao = c.createRadialGradient(size / 2, size * 0.48, 22, size / 2, size * 0.48, 108);
  ao.addColorStop(0, 'rgba(0,0,0,0.58)');
  ao.addColorStop(0.65, 'rgba(0,0,0,0.24)');
  ao.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = ao;
  c.fillRect(0, 0, size, size);

  // Subtle carved stone octagon groove near outer rim
  const drawOct = (ctx2: CanvasRenderingContext2D, rx: number, rz: number) => {
    const cx = size / 2, cy = size / 2;
    const px = rx * 0.56, pz = rz * 0.52;
    ctx2.beginPath();
    ctx2.moveTo(cx - px, cy - rz);
    ctx2.lineTo(cx + px, cy - rz);
    ctx2.lineTo(cx + rx, cy - pz);
    ctx2.lineTo(cx + rx, cy + pz);
    ctx2.lineTo(cx + px, cy + rz);
    ctx2.lineTo(cx - px, cy + rz);
    ctx2.lineTo(cx - rx, cy + pz);
    ctx2.lineTo(cx - rx, cy - pz);
    ctx2.closePath();
  };
  drawOct(c, 118, 112);
  c.strokeStyle = 'rgba(0,0,0,0.45)';
  c.lineWidth = 4;
  c.stroke();
  drawOct(c, 114, 108);
  c.strokeStyle = 'rgba(255,255,255,0.16)';
  c.lineWidth = 1.6;
  c.stroke();

  // Glowing constellation circuit lines & nodes (drawn into both base & emissive map)
  e.fillStyle = '#000';
  e.fillRect(0, 0, size, size);

  const lines: Array<[number, number, number, number]> = [
    // Front & side radiating circuits
    [40, 200, 74, 178], [74, 178, 100, 198], [100, 198, 112, 224],
    [216, 200, 182, 178], [182, 178, 156, 198], [156, 198, 144, 224],
    [28, 144, 56, 150], [56, 150, 74, 178], [28, 108, 60, 120], [28, 144, 28, 108],
    [228, 144, 200, 150], [200, 150, 182, 178], [228, 108, 196, 120], [228, 144, 228, 108],
    [52, 54, 86, 68], [86, 68, 112, 42], [112, 42, 144, 42], [144, 42, 170, 68], [170, 68, 204, 54],
    [44, 80, 72, 92], [212, 80, 184, 92],
    [66, 218, 96, 214], [190, 218, 160, 214],
    [42, 170, 66, 218], [214, 170, 190, 218],
    [96, 214, 128, 222], [160, 214, 128, 222]
  ];
  const nodes: Array<[number, number]> = [
    [40, 200], [74, 178], [100, 198], [112, 224], [216, 200], [182, 178], [156, 198], [144, 224],
    [28, 144], [56, 150], [28, 108], [60, 120], [228, 144], [200, 150], [228, 108], [196, 120],
    [52, 54], [86, 68], [112, 42], [144, 42], [170, 68], [204, 54], [66, 218], [190, 218],
    [128, 222], [44, 80], [212, 80], [42, 170], [214, 170]
  ];

  const drawCircuits = (ctx2: CanvasRenderingContext2D, isEmissive: boolean) => {
    ctx2.save();
    ctx2.lineCap = 'round';
    ctx2.lineWidth = isEmissive ? 2.8 : 2.1;
    lines.forEach(([x1, y1, x2, y2], i) => {
      const col = p.lineColors[i % p.lineColors.length];
      ctx2.strokeStyle = col;
      ctx2.shadowColor = col;
      ctx2.shadowBlur = isEmissive ? 7 : 3;
      ctx2.beginPath();
      ctx2.moveTo(x1, y1);
      ctx2.lineTo(x2, y2);
      ctx2.stroke();
    });
    nodes.forEach(([x, y], i) => {
      const col = p.lineColors[(i + 1) % p.lineColors.length];
      ctx2.fillStyle = isEmissive ? '#ffffff' : col;
      ctx2.shadowColor = col;
      ctx2.shadowBlur = isEmissive ? 10 : 5;
      ctx2.beginPath();
      ctx2.arc(x, y, i % 3 === 0 ? 3.5 : 2.4, 0, Math.PI * 2);
      ctx2.fill();
    });
    // Glowing outer trim dots along octagonal border
    drawOct(ctx2, 114, 108);
    ctx2.strokeStyle = p.line;
    ctx2.globalAlpha = isEmissive ? 0.35 : 0.25;
    ctx2.lineWidth = 1.6;
    ctx2.stroke();
    ctx2.restore();
  };

  drawCircuits(c, false);
  drawCircuits(e, true);

  const map = new THREE.CanvasTexture(base);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const emissive = new THREE.CanvasTexture(em);
  emissive.colorSpace = THREE.SRGBColorSpace;
  const result = { map, emissive };
  plinthTexCache.set(idx, result);
  return result;
}

const cardTexCache = new Map<string, any>();
function getCardMaterial(hex: string) {
  if (cardTexCache.has(hex)) return cardTexCache.get(hex)!;
  const w = 128, h = 192;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d')!;

  const grad = c.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, hex + '40');
  grad.addColorStop(0.5, hex + '20');
  grad.addColorStop(1, hex + '58');

  const rr = (x: number, y: number, rw: number, rh: number, r: number) => {
    c.beginPath();
    c.roundRect(x, y, rw, rh, r);
  };

  c.save();
  rr(6, 6, w - 12, h - 12, 10);
  c.fillStyle = grad;
  c.fill();

  // Outer glowing border
  c.shadowColor = hex;
  c.shadowBlur = 12;
  c.strokeStyle = hex;
  c.lineWidth = 5;
  c.stroke();
  c.strokeStyle = '#ffffff';
  c.lineWidth = 1.6;
  c.stroke();

  // Inner double frame
  rr(15, 15, w - 30, h - 30, 6);
  c.strokeStyle = hex;
  c.lineWidth = 2.4;
  c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.75)';
  c.lineWidth = 1;
  c.stroke();

  // Subtle corner ticks
  const corners: Array<[number, number, number, number]> = [[20, 20, 1, 1], [w - 20, 20, -1, 1], [20, h - 20, 1, -1], [w - 20, h - 20, -1, -1]];
  c.strokeStyle = '#ffffff';
  c.lineWidth = 1.8;
  for (const [cx, cy, dx, dy] of corners) {
    c.beginPath();
    c.moveTo(cx, cy + dy * 14);
    c.lineTo(cx, cy);
    c.lineTo(cx + dx * 14, cy);
    c.stroke();
  }

  // Center luminous 4-pointed celestial star
  const star = (cx: number, cy: number, rOut: number, rIn: number) => {
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 - Math.PI / 2;
      const r = i % 2 === 0 ? rOut : rIn;
      const sx = cx + Math.cos(a) * r, sy = cy + Math.sin(a) * r;
      if (i === 0) c.moveTo(sx, sy); else c.lineTo(sx, sy);
    }
    c.closePath();
  };
  const sg = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, 42);
  sg.addColorStop(0, '#ffffff');
  sg.addColorStop(0.45, hex);
  sg.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = sg;
  c.beginPath();
  c.arc(w / 2, h / 2, 40, 0, Math.PI * 2);
  c.fill();

  c.shadowColor = hex;
  c.shadowBlur = 14;
  star(w / 2, h / 2, 30, 8);
  c.fillStyle = '#ffffff';
  c.fill();
  c.strokeStyle = hex;
  c.lineWidth = 2.2;
  c.stroke();

  // Small accent diamond stars top & bottom
  for (const sy of [38, h - 38]) {
    star(w / 2, sy, 9, 2.5);
    c.fillStyle = '#ffffff';
    c.fill();
  }
  c.restore();

  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false
  });
  cardTexCache.set(hex, mat);
  return mat;
}

const rainbowShieldCache: { mat?: any } = {};
function getRainbowShieldMaterial() {
  if (rainbowShieldCache.mat) return rainbowShieldCache.mat;
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 96;
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 64, 96);
  g.addColorStop(0, '#5ef8ff');
  g.addColorStop(0.28, '#90ffba');
  g.addColorStop(0.52, '#fff178');
  g.addColorStop(0.76, '#ff85d8');
  g.addColorStop(1, '#9b7aff');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 96);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  rainbowShieldCache.mat = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  return rainbowShieldCache.mat;
}

const haloMatCache = new Map<number, any>();
function getHaloMaterial(tier: number) {
  const idx = Math.max(0, Math.min(5, tier | 0));
  if (haloMatCache.has(idx)) return haloMatCache.get(idx)!;
  const p = CHEST_TIERS[idx];
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      clock: leagueTime,
      tint: { value: new THREE.Color(p.glow) },
      core: { value: new THREE.Color(p.core) },
      isRainbow: { value: p.rainbow ? 1.0 : 0.0 }
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float clock;
      uniform vec3 tint;
      uniform vec3 core;
      uniform float isRainbow;
      varying vec2 vUv;
      vec3 spectrum(float t){
        return 0.55 + 0.45 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
      }
      void main(){
        float r = length(vUv);
        float a = atan(vUv.y, vUv.x);
        vec3 col = mix(tint, spectrum(a / 6.28318 + clock * 0.22 + r * 0.4), isRainbow);
        float bloom = exp(-r * r * 14.0) * 0.95;
        float ring1 = exp(-pow(abs(r - 0.54), 2.0) * 340.0) * (0.65 + 0.35 * sin(a * 2.0 - clock * 2.8));
        float ring2 = exp(-pow(abs(r - 0.72), 2.0) * 260.0) * (0.45 + 0.45 * sin(a * 3.0 + clock * 2.1));
        float ring3 = exp(-pow(abs(r - 0.88), 2.0) * 420.0) * (0.3 + 0.35 * cos(a * 4.0 - clock * 1.7));
        float glow = bloom + ring1 + ring2 + ring3;
        float mask = 1.0 - smoothstep(0.92, 1.0, r);
        vec3 finalCol = col * glow + core * (bloom * 0.85 + ring1 * 0.3);
        gl_FragColor = vec4(finalCol, clamp(glow * mask, 0.0, 1.0));
      }`
  });
  haloMatCache.set(idx, mat);
  return mat;
}

const rainbowLidTexCache: { map?: any } = {};
function getRainbowLidMaterial() {
  if (rainbowLidTexCache.map) return rainbowLidTexCache.map;
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 128;
  const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 256, 128);
  g.addColorStop(0, '#9fc4f5');
  g.addColorStop(0.24, '#aef0f8');
  g.addColorStop(0.48, '#f7d2fa');
  g.addColorStop(0.72, '#f5ecbf');
  g.addColorStop(1, '#a9baf0');
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 128);
  // Subtle pearlescent stave bands
  for (let i = 0; i < 8; i++) {
    c.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.2)' : 'rgba(65,85,140,0.14)';
    c.fillRect(0, i * 16, 256, 14);
    c.fillStyle = 'rgba(45,65,115,0.24)';
    c.fillRect(0, i * 16 + 14, 256, 2);
  }
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  rainbowLidTexCache.map = new THREE.MeshStandardMaterial({
    map,
    emissive: new THREE.Color(0x3a4a6e),
    emissiveMap: map,
    emissiveIntensity: 0.42,
    metalness: 0.42,
    roughness: 0.30
  });
  return rainbowLidTexCache.map;
}

// Smooth extruded arch rib geometry (zero sawtooth!)
function makeArchRibGeo(innerR: number, outerR: number, width: number) {
  const s = new THREE.Shape();
  const segs = 28;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI;
    const x = Math.cos(a) * outerR;
    const y = Math.sin(a) * outerR;
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  for (let i = segs; i >= 0; i--) {
    const a = (i / segs) * Math.PI;
    s.lineTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
  }
  s.closePath();
  const bevel = 0.45;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.5, width - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2
  });
  geo.translate(0, 0, -(width - bevel * 2) * 0.5);
  // Extrude is in XY spanning +X..-X -> rotateY(PI/2) so arch spans Z and extrudes along X!
  geo.rotateY(Math.PI / 2);
  return geo;
}

// Vertical radiant flare cross emitted from the top crest of the lid
const flareMatCache = new Map<number, any>();
function getFlareMaterial(tier: number) {
  const idx = Math.max(0, Math.min(5, tier | 0));
  if (flareMatCache.has(idx)) return flareMatCache.get(idx)!;
  const p = CHEST_TIERS[idx];
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(64, 96, 2, 64, 96, 62);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.22, p.core);
  g.addColorStop(0.52, p.glow + 'aa');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false
  });
  flareMatCache.set(idx, mat);
  return mat;
}

// ---------------------------------------------------------------------------
// 3D Chest Model Builder (Cached per tier, local +Z = Front, +Y = Up)
// ---------------------------------------------------------------------------

const modelCache = new Map<number, any>();

function markShared(group: any) {
  group.traverse((o: any) => {
    if (o.isMesh) o.userData.shared = true;
  });
}

function buildTierTemplate(tier: number) {
  const p = tierOf(tier);
  const k = hardware();
  const y0 = 8; // Top of octagonal plinth

  // 1. Octagonal Plinth Base (y = 0..8) — wide enough to show glowing constellation circuits, fits cleanly on 104×104 pedestal
  const skirtGeo = new THREE.ExtrudeGeometry(makeOctagonShape(49.5, 40.5, 0.42, 0.46), {
    depth: 3.6,
    bevelEnabled: true,
    bevelThickness: 0.5,
    bevelSize: 0.65,
    bevelSegments: 1
  });
  skirtGeo.rotateX(-Math.PI / 2);
  k.part(skirtGeo.translate(0, 0.5, 0), p.plinthDark);

  const rimGeo = new THREE.ExtrudeGeometry(makeOctagonShape(48.2, 39.4, 0.42, 0.46), {
    depth: 2.6,
    bevelEnabled: true,
    bevelThickness: 0.45,
    bevelSize: 0.55,
    bevelSegments: 1
  });
  rimGeo.rotateX(-Math.PI / 2);
  k.part(rimGeo.translate(0, 4.3, 0), p.plinthRim);

  // 2 Front Steps descending from the octagonal plinth toward +Z (stays inside z = 49.5 < 52)
  k.box(p.plinthDark, [0, 2.0, 45.2], [24.0, 4.0, 5.2], 0.5);
  k.box(p.plinthRim, [0, 4.1, 45.2], [23.4, 0.9, 5.0], 0.35);
  k.box(p.plinthDark, [0, 4.4, 41.8], [22.0, 4.8, 5.0], 0.5);
  k.box(p.plinthRim, [0, 7.1, 41.6], [21.4, 1.0, 4.8], 0.35);
  for (const s of [-1, 1]) {
    k.box(p.plinthRim, [s * 12.1, 3.6, 43.2], [2.4, 7.2, 9.2], 0.45);
    k.box(p.trimHighlight, [s * 12.1, 7.3, 43.2], [2.8, 0.9, 9.6], 0.25);
  }

  // 2. Lower Chest Coffer (y = 8..39, width = 66, depth = 44)
  k.box(p.trim, [0, y0 + 2.0, 0], [70.5, 4.2, 48.5], 0.9);
  k.box(p.trimDark, [0, y0 + 4.3, 0], [67.5, 1.2, 45.5], 0.3);

  // Main body core & dark recessed inner panels
  k.box(p.body, [0, y0 + 17.5, 0], [64.0, 26.0, 42.0], 1.2);
  for (const s of [-1, 1]) {
    // Front & back recessed panel fields
    k.box(p.bodyDeep, [0, y0 + 17.0, s * 21.3], [59.0, 21.5, 1.2], 0.4);
    // Side recessed panel fields
    k.box(p.bodyDeep, [s * 32.3, y0 + 17.0, 0], [1.2, 21.5, 37.0], 0.4);
    // Thin glowing seam line just beneath lid lip
    k.box(p.glowHex, [0, y0 + 30.0, s * 22.8], [66.5, 1.15, 0.9], 0.2, 0, true);
    k.box(p.glowHex, [s * 33.8, y0 + 30.0, 0], [0.9, 1.15, 44.5], 0.2, 0, true);
  }

  // Overhanging waist molding lip between body and lid
  k.box(p.trim, [0, y0 + 31.6, 0], [71.5, 3.0, 49.0], 0.75);
  k.box(p.trimHighlight, [0, y0 + 33.1, 0], [72.2, 0.9, 49.6], 0.3);

  // 4 Vertical Corner Pillars with feet shoes & rivets
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      // Corner foot bracket
      k.box(p.trimDark, [sx * 33.6, y0 + 2.8, sz * 22.6], [8.8, 5.8, 8.8], 0.9);
      k.box(p.trim, [sx * 33.8, y0 + 2.1, sz * 22.8], [9.4, 2.2, 9.4], 0.55);
      // Main beveled vertical pillar
      k.box(p.trim, [sx * 32.2, y0 + 17.5, sz * 21.2], [6.8, 28.0, 6.8], 1.1);
      // Pillar trim bands & rivets
      for (const ry of [y0 + 8.5, y0 + 17.5, y0 + 26.5]) {
        rivet(k, p.trimHighlight, p.trimDark, sx * 32.2, ry, sz * 24.8, 0, 0, sz, 0.72);
        rivet(k, p.trimHighlight, p.trimDark, sx * 35.8, ry, sz * 21.2, sx, 0, 0, 0.72);
      }
      // Corner top claw socket holding bold faceted cut crystal spire
      k.box(p.trimDark, [sx * 32.5, y0 + 32.5, sz * 21.5], [9.2, 3.6, 9.2], 0.7);
      const gemIdx = (sx < 0 ? 0 : 1) + (sz < 0 ? 2 : 0);
      const gemCol = p.gemColors[gemIdx % p.gemColors.length];
      // Primary elongated hexagonal crystal prism with sharp pyramidal tip
      const spireBase = new THREE.CylinderGeometry(3.2, 4.2, 8.8, 6, 1)
        .translate(0, 4.4, 0);
      const spireTip = new THREE.ConeGeometry(3.2, 5.6, 6, 1)
        .translate(0, 11.6, 0);
      for (const partGeo of [spireBase, spireTip]) {
        partGeo
          .rotateZ(-sx * 0.14)
          .rotateX(sz * 0.12)
          .translate(sx * 32.8, y0 + 32.5, sz * 21.8);
        k.part(partGeo, gemCol, true);
      }
      // Subtle nested smaller side crystal facet
      const sideShard = new THREE.OctahedronGeometry(1, 0)
        .scale(2.1, 4.5, 2.1)
        .rotateZ(-sx * 0.32)
        .rotateX(sz * 0.22)
        .translate(sx * 35.1, y0 + 35.4, sz * 23.4);
      k.part(sideShard, p.gemColors[(gemIdx + 1) % p.gemColors.length], true);
      // Claw prongs hugging crystal base
      for (const pDir of [-1, 1]) {
        k.pin(p.trim, [sx * 32.5 + pDir * 3.1, y0 + 32.5, sz * 21.5 + sz * 2.7], [sx * 33.4 + pDir * 2.4, y0 + 37.8, sz * 23.1], 1.15, 0.45, false, 6);
      }
    }
  }

  // Front & Back Vertical Straps + Astrolabe Medallions
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      // Inner vertical strap aligning with lid arch ribs
      k.box(p.trim, [sx * 11.8, y0 + 17.5, sz * 22.4], [4.8, 28.0, 2.2], 0.55);
      k.box(p.trimDark, [sx * 11.8, y0 + 17.5, sz * 23.1], [2.4, 24.0, 0.9], 0.2);
      for (const ry of [y0 + 7.5, y0 + 14.5, y0 + 21.5, y0 + 27.5]) {
        rivet(k, p.trimHighlight, p.trimDark, sx * 11.8, ry, sz * 23.5, 0, 0, sz, 0.68);
      }
      // Sculpted celestial astrolabe medallion in each outer bay
      astrolabeMedallion(k, p.trim, p.bodyDeep, sx * 22.0, y0 + 17.2, sz * 21.9, sz);
      // Small glowing corner pips on the bays
      k.stud(p.glowHex, [sx * 28.2, y0 + 25.0, sz * 22.2], 0.85, true);
      k.stud(p.glowHex, [sx * 16.0, y0 + 9.2, sz * 22.2], 0.75, true);
    }
  }

  // Left & Right Side Panels: diamond filigree, glowing faceted gem & sculpted bail handle
  for (const sx of [-1, 1]) {
    // Vertical side frame rails
    k.box(p.trim, [sx * 33.2, y0 + 17.5, 0], [1.8, 27.0, 3.8], 0.45);
    // Diamond lattice bars framing the gem
    for (const sz of [-1, 1]) {
      k.pin(p.trim, [sx * 33.2, y0 + 29.0, 0], [sx * 33.2, y0 + 18.0, sz * 11.5], 0.85, 0.85, false, 6);
      k.pin(p.trim, [sx * 33.2, y0 + 7.0, 0], [sx * 33.2, y0 + 18.0, sz * 11.5], 0.85, 0.85, false, 6);
    }
    // Side faceted diamond gem in raised metallic bezel
    const sideGemCol = p.gemColors[sx > 0 ? 1 : 0];
    k.part(new THREE.OctahedronGeometry(1, 0).scale(2.4, 5.4, 4.4).translate(sx * 34.0, y0 + 21.0, 0), p.trim);
    k.part(new THREE.OctahedronGeometry(1, 0).scale(2.2, 4.2, 3.2).translate(sx * 34.8, y0 + 21.0, 0), sideGemCol, true);

    // Heavy sculpted bail handle below the side gem
    for (const sz of [-1, 1]) {
      k.pin(p.trim, [sx * 33.0, y0 + 11.6, sz * 7.6], [sx * 35.8, y0 + 11.6, sz * 7.6], 2.2, 1.7, false, 10);
      k.stud(p.trimHighlight, [sx * 36.2, y0 + 11.6, sz * 7.6], 0.9);
    }
    k.strand(p.trim, [
      [sx * 35.4, y0 + 11.6, -7.4],
      [sx * 37.8, y0 + 6.4, -5.8],
      [sx * 38.6, y0 + 5.2, 0],
      [sx * 37.8, y0 + 6.4, 5.8],
      [sx * 35.4, y0 + 11.6, 7.4]
    ], [1.1, 1.3, 1.55, 1.3, 1.1]);
  }

  // Rear Barrel Hinges (z = -23.2, y = y0 + 32.5)
  for (const hx of [-22, -11.8, 11.8, 22]) {
    k.pin(p.trim, [hx - 3.6, y0 + 32.5, -23.6], [hx + 3.6, y0 + 32.5, -23.6], 1.85, 1.85, false, 10);
    k.pin(p.trimDark, [hx - 1.2, y0 + 32.5, -23.6], [hx + 1.2, y0 + 32.5, -23.6], 2.0, 2.0, false, 10);
  }

  // 3. Domed Barrel-Vault Lid (y0 + 32..y0 + 54, radius = 22, length = 66)
  const lidY = y0 + 31.8;
  const lidR = 21.8;
  const lidW = 65.5;
  if (!p.rainbow) {
    const domeGeo = new THREE.CylinderGeometry(lidR, lidR, lidW, 28, 1, false, 0, Math.PI);
    domeGeo.rotateZ(Math.PI / 2); // Align axis along X, arch over +Y? Wait: check orientation!
    // Cylinder default Y axis; rotateZ(PI/2) puts axis along X, theta 0..PI faces +X? No, around cylinder Y theta starts at +Z going toward +X!
    // Rotating around Z by +PI/2 maps +X -> +Y, +Z -> +Z! So theta 0..PI covers +Z -> +Y -> -Z! Perfect upper half-dome!
    k.part(domeGeo.translate(0, lidY, 0), p.body);
  }
  // Subtle stave ridges along the barrel lid for painterly plank texture
  for (let i = 1; i < 8; i++) {
    const a = (i / 8) * Math.PI;
    const cy = lidY + Math.sin(a) * (lidR - 0.15);
    const cz = Math.cos(a) * (lidR - 0.15);
    const rBand = i % 2 === 0 ? 0.55 : 0.35;
    k.pin(p.bodyDeep, [-lidW / 2 + 1, cy, cz], [lidW / 2 - 1, cy, cz], rBand, rBand, false, 6);
  }

  // 4 Smooth Beveled Arched Metal Ribs (2 end rims at ±31.8 + 2 studded inner straps at ±11.8)
  const ribSpecs: Array<[number, number, number, number, boolean]> = [
    [-31.8, lidR - 0.3, lidR + 2.5, 4.8, true],
    [31.8, lidR - 0.3, lidR + 2.5, 4.8, true],
    [-11.8, lidR - 0.3, lidR + 2.2, 4.6, true],
    [11.8, lidR - 0.3, lidR + 2.2, 4.6, true]
  ];
  for (const [rx, innerR, outerR, rw, withRivets] of ribSpecs) {
    k.part(makeArchRibGeo(innerR, outerR, rw).translate(rx, lidY, 0), p.trim);
    if (withRivets) {
      for (let i = 1; i < 10; i++) {
        const am = (i / 10) * Math.PI;
        const rr = outerR + 0.1;
        rivet(k, p.trimHighlight, p.trimDark, rx, lidY + Math.sin(am) * rr, Math.cos(am) * rr, 0, Math.sin(am), Math.cos(am), 0.78);
      }
    }
  }

  // Subtle decorative ridge line along top crest of lid
  k.pin(p.trim, [-32.5, lidY + lidR + 0.9, 0], [32.5, lidY + lidR + 0.9, 0], 1.5, 1.5, false, 8);

  // End lunette recessed details (semicircular panels on left/right sides of lid)
  for (const sx of [-1, 1]) {
    k.part(
      new THREE.CylinderGeometry(lidR * 0.78, lidR * 0.78, 1.4, 20, 1, false, 0, Math.PI)
        .rotateZ(Math.PI / 2)
        .translate(sx * (lidW / 2 - 0.1), lidY + 0.2, 0),
      p.bodyDeep
    );
    // Small glowing jewel stud centered in each end lunette
    k.stud(p.gemColors[sx > 0 ? 2 : 3], [sx * (lidW / 2 + 1.0), lidY + 10.5, 0], 2.1, true);
    k.part(
      new THREE.TorusGeometry(4.2, 0.55, 6, 16)
        .rotateY(Math.PI / 2)
        .translate(sx * (lidW / 2 + 0.7), lidY + 10.5, 0),
      p.trim
    );
  }

  // Ornate Top Crest Emitter Collar at center apex of lid
  k.pin(p.trimDark, [0, lidY + lidR + 0.2, 0], [0, lidY + lidR + 2.8, 0], 10.5, 8.2, false, 16);
  k.part(new THREE.TorusGeometry(8.5, 1.15, 7, 22).rotateX(Math.PI / 2).translate(0, lidY + lidR + 2.4, 0), p.trim);
  k.pin(p.coreHex, [0, lidY + lidR + 1.8, 0], [0, lidY + lidR + 2.9, 0], 6.4, 5.2, true, 16);

  // 4. Central Heraldic Shield Lockplate (Front +Z, mirrored smaller clasp on -Z)
  const lockY = y0 + 24.5;
  const lockZ = 24.3;
  const outerShield = new THREE.ExtrudeGeometry(makeShieldShape(16.8, 22.8), {
    depth: 2.2,
    bevelEnabled: true,
    bevelThickness: 0.75,
    bevelSize: 0.85,
    bevelSegments: 2
  });
  k.part(outerShield.translate(0, lockY, lockZ - 1.2), p.trim);

  // Shield crown finial arch above lockplate
  k.part(new THREE.TorusGeometry(4.2, 0.9, 6, 16, Math.PI).translate(0, lockY + 11.4, lockZ + 0.2), p.trimHighlight);
  k.stud(p.gemColors[0], [0, lockY + 14.2, lockZ + 0.4], 1.5, true);

  if (!p.rainbow) {
    // Glowing inner shield face
    const innerShield = new THREE.ExtrudeGeometry(makeShieldShape(12.2, 17.4), {
      depth: 1.0,
      bevelEnabled: true,
      bevelThickness: 0.25,
      bevelSize: 0.25,
      bevelSegments: 1
    });
    k.part(innerShield.translate(0, lockY, lockZ + 0.95), p.glowHex, true);
  }

  // Crisp dark keyhole recessed cleanly in front of the glowing shield face
  const keyhole = new THREE.ExtrudeGeometry(makeKeyholeShape(1.55), {
    depth: 0.6,
    bevelEnabled: false
  });
  k.part(keyhole.translate(0, lockY + 0.2, lockZ + 2.08), 0x0b0812);

  // Rear matching shield plate (smaller, simpler)
  const backShield = new THREE.ExtrudeGeometry(makeShieldShape(12.6, 16.5), {
    depth: 1.8,
    bevelEnabled: true,
    bevelThickness: 0.5,
    bevelSize: 0.6,
    bevelSegments: 1
  });
  k.part(backShield.rotateY(Math.PI).translate(0, lockY, -23.4), p.trim);
  k.part(new THREE.OctahedronGeometry(1, 0).scale(2.4, 3.6, 1.4).translate(0, lockY, -25.1), p.glowHex, true);

  // Finish batched chest sculpture
  const root = k.finish(p.rainbow ? 0.52 : 0.44);
  // Calibrate albedo under 'destiny' lighting mood
  if (root.children[0]?.material) {
    root.children[0].material.color.setScalar(p.rainbow ? 1.05 : tier === 3 ? 0.92 : 0.96);
  }

  // Special Rainbow lid dome (pearlescent iridescent gradient canvas texture)
  if (p.rainbow) {
    const domeGeo = new THREE.CylinderGeometry(lidR, lidR, lidW, 28, 1, false, 0, Math.PI);
    domeGeo.rotateZ(Math.PI / 2);
    const dome = new THREE.Mesh(domeGeo, getRainbowLidMaterial());
    dome.position.y = lidY;
    dome.castShadow = dome.receiveShadow = true;
    root.add(dome);

    const innerShieldGeo = new THREE.ExtrudeGeometry(makeShieldShape(12.2, 17.4), {
      depth: 0.85,
      bevelEnabled: false
    });
    // Normalize UVs into [0,1] so the full rainbow spectrum spans the lockplate!
    const sPos = innerShieldGeo.attributes.position;
    const sUv = new Float32Array(sPos.count * 2);
    for (let i = 0; i < sPos.count; i++) {
      sUv[i * 2] = sPos.getX(i) / 12.2 + 0.5;
      sUv[i * 2 + 1] = sPos.getY(i) / 17.4 + 0.5;
    }
    innerShieldGeo.setAttribute('uv', new THREE.BufferAttribute(sUv, 2));
    const shieldMesh = new THREE.Mesh(innerShieldGeo, getRainbowShieldMaterial());
    shieldMesh.position.set(0, lockY, lockZ + 1.15);
    root.add(shieldMesh);
  }

  // Octagonal Constellation Top Deck (y = 7.62, cleanly ABOVE rimGeo top at 7.35!)
  const topTex = getPlinthTextures(tier);
  const deckGeo = new THREE.ShapeGeometry(makeOctagonShape(46.8, 38.0, 0.42, 0.46));
  // Normalize UVs cleanly into [0,1]
  const posAttr = deckGeo.attributes.position;
  const uvArr = new Float32Array(posAttr.count * 2);
  for (let i = 0; i < posAttr.count; i++) {
    uvArr[i * 2] = posAttr.getX(i) / 93.6 + 0.5;
    uvArr[i * 2 + 1] = 0.5 - posAttr.getY(i) / 76.0;
  }
  deckGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  deckGeo.rotateX(-Math.PI / 2);
  const deckMat = new THREE.MeshStandardMaterial({
    map: topTex.map,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: topTex.emissive,
    emissiveIntensity: p.rainbow ? 1.25 : 1.15,
    roughness: 0.62,
    metalness: 0.22
  });
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.y = 7.56;
  deck.receiveShadow = true;
  root.add(deck);

  // 5. Floating Holographic Energy Halo + Vertical Radiant Crest Flare
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(72, 72).rotateX(-Math.PI / 2), getHaloMaterial(tier));
  halo.position.y = lidY + lidR + 4.4;
  halo.name = 'halo';
  root.add(halo);

  const flareMat = getFlareMaterial(tier);
  for (const ry of [0, Math.PI / 2]) {
    const flare = new THREE.Mesh(new THREE.PlaneGeometry(44, 32), flareMat);
    flare.position.y = lidY + lidR + 10.5;
    flare.rotation.y = ry;
    root.add(flare);
  }

  // 6. Three Fanned Holographic Tarot Cards hovering above crest
  const cards = new THREE.Group();
  cards.name = 'cards';
  const cardSpecs: Array<{ pos: Point; size: [number, number]; rx: number; ry: number; rz: number; cIdx: number }> = [
    { pos: [-16.2, lidY + lidR + 16.0, -2.2], size: [14.5, 22.0], rx: -0.08, ry: 0.26, rz: 0.32, cIdx: 0 },
    { pos: [0, lidY + lidR + 21.0, 0.5], size: [16.5, 25.0], rx: -0.06, ry: 0, rz: 0, cIdx: 1 },
    { pos: [16.2, lidY + lidR + 16.0, -2.2], size: [14.5, 22.0], rx: -0.08, ry: -0.26, rz: -0.32, cIdx: 2 }
  ];
  for (const s of cardSpecs) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(s.size[0], s.size[1]), getCardMaterial(p.cardColors[s.cIdx]));
    plane.position.set(...s.pos);
    plane.rotation.set(s.rx, s.ry, s.rz);
    cards.add(plane);
  }
  root.add(cards);

  markShared(root);
  return root;
}

export function buildArcanaChest(tier: number) {
  const idx = Math.max(0, Math.min(5, tier | 0));
  let tpl = modelCache.get(idx);
  if (!tpl) {
    tpl = buildTierTemplate(idx);
    modelCache.set(idx, tpl);
  }
  const clone = tpl.clone();
  markShared(clone);
  return clone;
}

export function animateArcanaChest(chest: any, time: number, seed = 0) {
  const cards = chest.getObjectByName?.('cards');
  if (cards) {
    cards.position.y = Math.sin(time * 2.1 + seed * 1.37) * 2.4;
    cards.rotation.y = Math.sin(time * 0.9 + seed * 0.71) * 0.08;
  }
  const halo = chest.getObjectByName?.('halo');
  if (halo) {
    const s = 0.96 + 0.06 * Math.sin(time * 2.6 + seed * 0.9);
    halo.scale.set(s, 1, s);
  }
}

export function emitArcanaChestFx(
  fx: Fx,
  tier: number,
  x: number,
  yBase: number,
  z: number,
  time: number,
  dt: number,
  scale = 1,
  seed = 0
) {
  const p = tierOf(tier);
  const tint = glow(p.glow);
  const core = glow(p.core);
  const crestY = yBase + 64 * scale;

  // Top-down warm/tier light onto floor/pedestal
  fx.light(x, z, 150 * scale, tint, 1.35);

  // Lid crest bloom + soft core (keeps floating cards and rings sharp)
  fx.sprite(Glow, x, crestY, z, 78 * scale, tint, 0.20);
  fx.sprite(Glow, x, crestY + 3 * scale, z, 28 * scale, core, 0.26);

  // Twinkling 4-pointed sparkles around corner crystals and floating cards
  for (let i = 0; i < 5; i++) {
    const a = time * (0.7 + i * 0.14) + seed * 1.7 + i * (tau / 5);
    const r = (24 + (i % 3) * 10) * scale;
    const h = yBase + (46 + ((i * 17) % 44) + Math.sin(time * 2.4 + i) * 6) * scale;
    const twinkle = Math.max(0, Math.sin(time * 3.1 + i * 2.3 + seed)) ** 2;
    if (twinkle < 0.08) continue;
    const spCol = p.rainbow ? glow(p.lineColors[(i + Math.floor(time * 2)) % p.lineColors.length]) : (i % 2 === 0 ? core : tint);
    fx.sprite(Star, x + Math.cos(a) * r, h, z + Math.sin(a) * r, (10 + 7 * twinkle) * scale, spCol, 0.55 + 0.45 * twinkle);
  }

  // Occasional rising arcane motes
  if (fx.count(dt * (p.rainbow ? 5.5 : 3.5))) {
    const ox = (Math.random() - 0.5) * 44 * scale;
    const oz = (Math.random() - 0.5) * 28 * scale;
    const col = p.rainbow ? glow(p.lineColors[Math.floor(Math.random() * p.lineColors.length)]) : tint;
    fx.emit(Spark, x + ox, yBase + 46 * scale, z + oz, (Math.random() - 0.5) * 12, 34 + Math.random() * 26, (Math.random() - 0.5) * 12, 2.4 * scale, 0.7 + Math.random() * 0.4, col, 0.85);
  }

  // Tier 4 (Red/Crimson): crackling corrupted lightning arcs around the chest
  if (p.lightning && fx.count(dt * 4.5)) {
    const s = Math.random() < 0.5 ? -1 : 1;
    const s2 = Math.random() < 0.5 ? -1 : 1;
    const ax = x + s * 33 * scale;
    const az = z + s2 * 21 * scale;
    fx.bolt(ax, yBase + 52 * scale, az, x + (Math.random() - 0.5) * 24 * scale, yBase + (62 + Math.random() * 18) * scale, z + (Math.random() - 0.5) * 12 * scale, '#ff3d4d', 0.14, 2.6 * scale);
  }
}

// ---------------------------------------------------------------------------
// 2D Minimap Icon & 2D Canvas Fallback (matched to top-left badge in chests.jpeg)
// ---------------------------------------------------------------------------

const iconCache = new Map<number, HTMLCanvasElement>();
export function arcanaChestIcon(tier: number): HTMLCanvasElement {
  const idx = Math.max(0, Math.min(5, tier | 0));
  if (iconCache.has(idx)) return iconCache.get(idx)!;
  const p = CHEST_TIERS[idx];
  const size = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const c = cv.getContext('2d')!;

  const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
  const cx = size / 2;

  c.save();
  // Outer soft glow halo
  const halo = c.createRadialGradient(cx, 66, 12, cx, 66, 62);
  halo.addColorStop(0, p.glow + 'aa');
  halo.addColorStop(0.55, p.glow + '33');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = halo;
  c.fillRect(0, 0, size, size);

  // Subtle glowing elliptical ring wrapping behind the floating card
  c.save();
  c.strokeStyle = p.rainbow ? '#8ff6ff' : p.glow;
  c.lineWidth = 2.6;
  c.shadowColor = p.glow;
  c.shadowBlur = 10;
  c.beginPath();
  c.ellipse(cx, 44, 34, 10, 0, 0, Math.PI * 2);
  c.stroke();
  c.restore();

  // Rising glowing Tarot card behind the chest lid
  c.save();
  c.shadowColor = p.glow;
  c.shadowBlur = 12;
  const cardGrad = c.createLinearGradient(cx - 17, 8, cx + 17, 54);
  if (p.rainbow) {
    cardGrad.addColorStop(0, '#42ffba');
    cardGrad.addColorStop(0.35, '#59c6ff');
    cardGrad.addColorStop(0.68, '#d470ff');
    cardGrad.addColorStop(1, '#ff72c6');
  } else {
    cardGrad.addColorStop(0, p.core);
    cardGrad.addColorStop(0.45, p.glow);
    cardGrad.addColorStop(1, hex(p.body));
  }
  c.beginPath();
  c.roundRect(cx - 17, 8, 34, 46, 5);
  c.fillStyle = cardGrad;
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = '#0e0b16';
  c.stroke();
  c.lineWidth = 2;
  c.strokeStyle = p.core;
  c.stroke();

  // Bold 4-pointed star on card
  const star = (sx: number, sy: number, rOut: number, rIn: number) => {
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 - Math.PI / 2;
      const r = i % 2 === 0 ? rOut : rIn;
      const sx2 = sx + Math.cos(a) * r, sy2 = sy + Math.sin(a) * r;
      if (i === 0) c.moveTo(sx2, sy2); else c.lineTo(sx2, sy2);
    }
    c.closePath();
  };
  star(cx, 30, 12.5, 3.6);
  c.fillStyle = '#ffffff';
  c.fill();
  c.restore();

  // Chest silhouette outline & domed lid
  c.save();
  c.shadowColor = p.glow;
  c.shadowBlur = 6;
  // Domed top lid
  const lidGrad = c.createLinearGradient(cx - 42, 44, cx + 42, 78);
  if (p.rainbow) {
    lidGrad.addColorStop(0, '#72e8ff');
    lidGrad.addColorStop(0.35, '#a8c2ff');
    lidGrad.addColorStop(0.68, '#f0a6ff');
    lidGrad.addColorStop(1, '#ffe082');
  } else {
    lidGrad.addColorStop(0, hex(p.body));
    lidGrad.addColorStop(1, hex(p.bodyDeep));
  }
  c.beginPath();
  c.roundRect(22, 46, 84, 34, [26, 26, 4, 4]);
  c.fillStyle = lidGrad;
  c.fill();
  c.lineWidth = 5;
  c.strokeStyle = '#0e0b16';
  c.stroke();
  c.lineWidth = 2;
  c.strokeStyle = p.glow;
  c.stroke();

  // Lower coffer body
  const bodyGrad = c.createLinearGradient(cx, 74, cx, 112);
  if (p.rainbow) {
    bodyGrad.addColorStop(0, '#a6bde0');
    bodyGrad.addColorStop(1, '#68799e');
  } else {
    bodyGrad.addColorStop(0, hex(p.body));
    bodyGrad.addColorStop(1, hex(p.bodyDeep));
  }
  c.beginPath();
  c.roundRect(22, 74, 84, 38, [2, 2, 7, 7]);
  c.fillStyle = bodyGrad;
  c.fill();
  c.lineWidth = 5;
  c.strokeStyle = '#0e0b16';
  c.stroke();
  c.lineWidth = 2;
  c.strokeStyle = hex(p.trim);
  c.stroke();

  // Arched vertical straps
  c.fillStyle = hex(p.trim);
  c.strokeStyle = '#0e0b16';
  c.lineWidth = 2.5;
  for (const sx of [25, 42, 77, 94]) {
    c.beginPath();
    c.roundRect(sx, 48, 9, 63, 2);
    c.fill();
    c.stroke();
  }

  // Horizontal waist trim & foot rail
  c.beginPath();
  c.roundRect(19, 71, 90, 9, 3);
  c.fill();
  c.stroke();
  c.beginPath();
  c.roundRect(19, 106, 90, 8, 3);
  c.fill();
  c.stroke();

  // Small astrolabe dots inside side bays
  for (const bx of [37, 91]) {
    c.beginPath();
    c.arc(bx, 93, 4.5, 0, Math.PI * 2);
    c.fillStyle = hex(p.trimDark);
    c.fill();
    c.strokeStyle = hex(p.trimHighlight);
    c.lineWidth = 1.4;
    c.stroke();
  }

  // Glowing side corner crystals
  for (const [gx, col] of [[24, p.gemColors[0]], [104, p.gemColors[1 % p.gemColors.length]]] as Array<[number, number]>) {
    c.beginPath();
    c.moveTo(gx, 46);
    c.lineTo(gx + 5, 58);
    c.lineTo(gx, 66);
    c.lineTo(gx - 5, 58);
    c.closePath();
    c.fillStyle = hex(col);
    c.fill();
    c.strokeStyle = '#0e0b16';
    c.lineWidth = 1.8;
    c.stroke();
  }

  // Central heraldic shield lockplate with dark keyhole
  c.beginPath();
  c.moveTo(cx, 62);
  c.quadraticCurveTo(cx + 15, 65, cx + 15, 72);
  c.lineTo(cx + 15, 86);
  c.quadraticCurveTo(cx + 12, 96, cx, 100);
  c.quadraticCurveTo(cx - 12, 96, cx - 15, 86);
  c.lineTo(cx - 15, 72);
  c.quadraticCurveTo(cx - 15, 65, cx, 62);
  c.closePath();
  c.fillStyle = hex(p.trim);
  c.fill();
  c.strokeStyle = '#0e0b16';
  c.lineWidth = 3;
  c.stroke();

  c.beginPath();
  c.moveTo(cx, 67);
  c.quadraticCurveTo(cx + 10, 69, cx + 10, 74);
  c.lineTo(cx + 10, 84);
  c.quadraticCurveTo(cx + 8, 91, cx, 94);
  c.quadraticCurveTo(cx - 8, 91, cx - 10, 84);
  c.lineTo(cx - 10, 74);
  c.quadraticCurveTo(cx - 10, 69, cx, 67);
  c.closePath();
  if (p.rainbow) {
    const sg = c.createLinearGradient(cx, 67, cx, 94);
    sg.addColorStop(0, '#5ef8ff');
    sg.addColorStop(0.5, '#fff178');
    sg.addColorStop(1, '#ff72dc');
    c.fillStyle = sg;
  } else {
    c.fillStyle = p.glow;
  }
  c.fill();

  // Dark keyhole
  c.fillStyle = '#0d0916';
  c.beginPath();
  c.arc(cx, 78, 3.3, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.moveTo(cx - 2.0, 79);
  c.lineTo(cx + 2.0, 79);
  c.lineTo(cx + 3.0, 88);
  c.lineTo(cx - 3.0, 88);
  c.closePath();
  c.fill();

  c.restore();
  c.restore();

  iconCache.set(idx, cv);
  return cv;
}

export function drawArcanaChest2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tier: number,
  size = 52,
  open = false
) {
  const icon = arcanaChestIcon(tier);
  const p = tierOf(tier);
  ctx.save();
  if (open) {
    const pulse = 1 + 0.08 * Math.sin(performance.now() * 0.005);
    const s = size * pulse;
    ctx.shadowColor = p.glow;
    ctx.shadowBlur = 18;
    ctx.drawImage(icon, x - s / 2, y - s * 0.62, s, s);
  } else {
    ctx.drawImage(icon, x - size / 2, y - size * 0.62, size, size);
  }
  ctx.restore();
}
