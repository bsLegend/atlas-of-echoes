// The cathedral and everything built from its masonry: piers, arcade bays, spires and railings.
import { G, kit, material, arch, circle, shapeOf, PI, sin, cos, max, abs, hypot, rand } from './kit.js';
export const C = { wall: '#7d7a7b', trim: '#98938e', dark: '#55525a', navy: '#34487f', gold: '#c79a45', wood: '#3d2a1e', iron: '#2b2b33' };
export const M = (K = 1) => ({
  K,
  block: material('block', { K }),
  trim: material('trim'),
  slate: material('slate', { K, roughness: 0.55 }),
  navy: material('plain', { roughness: 0.42, metalness: 0.25 }),
  gold: material('plain', { roughness: 0.34, metalness: 0.9 }),
  wood: material('wood', { roughness: 0.7 }),
});
const roll = (r, z = 0) => [
  [0, z - r],
  [r * 0.8, z - r * 0.7],
  [r, z],
  [r * 0.8, z + r * 0.7],
  [0, z + r],
  [-r * 0.8, z + r * 0.7],
  [-r, z],
];
/** Navy spire with gilded ribs, crockets and a finial. */
export function spire(k, m, x, y, z, r, h, sides = 4) {
  k.repeat(`spire ${m.K} ${r} ${h} ${sides}`, q => spireParts(q, m, 0, 0, 0, r, h, sides), x, y, z);
}
function spireParts(k, m, x, y, z, r, h, sides = 4) {
  const turn = sides === 4 ? PI / 4 : PI / 8,
    R = sides === 4 ? r * 1.38 : r * 1.05;
  for (const [dy, q, t] of [
    [0, 1.16, 5],
    [5, 1.05, 4],
    [9, 1.12, 3],
  ])
    k.add(
      m.trim,
      C.trim,
      sides === 4 ? G.box(r * 2 * q, t, r * 2 * q, 0.8) : new THREE.CylinderGeometry(r * q, r * q, t, sides, 1).rotateY(turn),
      x,
      y + dy + t / 2,
      z,
    );
  k.add(m.navy, C.navy, new THREE.ConeGeometry(R, h, sides, 1).toNonIndexed().rotateY(turn), x, y + 12 + h / 2, z);
  for (let i = 0; i < sides; i++) {
    const a = (2 * PI * i) / sides + turn,
      px = sin(a) * R,
      pz = cos(a) * R;
    k.add(
      m.gold,
      C.gold,
      G.tube(
        [
          [x + px, y + 12, z + pz],
          [x, y + 12 + h, z],
        ],
        r * 0.045 + 0.35,
        1,
        6,
      ),
    );
    for (let j = 1; j < 7; j++) {
      const t = 1 - j / 7.4;
      k.add(m.trim, C.trim, new THREE.IcosahedronGeometry(r * 0.1 + 0.5, 1), x + px * t, y + 12 + h * (1 - t), z + pz * t);
    }
    // A narrow gilded lozenge on every face.
    const b = a + PI / sides,
      f = cos(PI / sides) * R,
      pt = (t, s) => [
        x + (sin(b) * f + cos(b) * s * R * 0.3) * (1 - t) + sin(b) * 0.5,
        y + 12 + h * t,
        z + (cos(b) * f - sin(b) * s * R * 0.3) * (1 - t) + cos(b) * 0.5,
      ];
    k.add(m.gold, C.gold, G.tube([pt(0.1, 0), pt(0.24, 1), pt(0.52, 0), pt(0.24, -1), pt(0.1, 0)], r * 0.022 + 0.22, 20, 5));
  }
  k.add(
    m.gold,
    C.gold,
    G.lathe(
      [
        [0, 0],
        [1.6, 1],
        [1, 5],
        [2.8, 8],
        [2.8, 10],
        [0.8, 13],
        [0.5, 22],
        [0, 24],
      ],
      10,
    ),
    x,
    y + 10 + h,
    z,
    0,
    0,
    0,
    max(0.6, r / 16),
  );
}
/** Free-standing pier with plinth, corner shafts and blind tracery. */
export function pier(k, m, x, z, h, r, sp = 0, y0 = 0) {
  k.repeat(`pier ${m.K} ${h} ${r} ${sp}`, q => pierParts(q, m, 0, 0, h, r, sp, 0), x, y0, z);
}
function pierParts(k, m, x, z, h, r, sp, y0) {
  for (const [y, q, t] of [
    [0, 1.42, 12],
    [12, 1.3, 7],
    [19, 1.18, 5],
  ])
    k.add(m.block, C.wall, G.box(r * 2 * q, t, r * 2 * q, 1.4), x, y0 + y + t / 2, z);
  k.add(m.block, C.wall, G.box(r * 1.86, h - 22, r * 1.86, 1.5), x, y0 + 22 + (h - 22) / 2, z);
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      k.add(
        m.trim,
        C.trim,
        G.lathe(
          [
            [4.4, 0],
            [4.4, 3],
            [3, 5],
            [2.5, 8],
            [2.5, h * 0.56],
            [3.4, h * 0.575],
            [2.6, h * 0.585],
            [4.6, h * 0.61],
            [4.6, h * 0.63],
          ],
          12,
        ),
        x + a * r * 0.94,
        y0 + 22,
        z + b * r * 0.94,
      );
    }
  for (const f of [0.645, 0.97])
    for (const [dy, q, t] of [
      [0, 1.2, 4],
      [4, 1.1, 3],
      [-3, 1.08, 3],
    ])
      k.add(m.trim, C.trim, G.box(r * 2 * q, t, r * 2 * q, 0.9), x, y0 + h * f + dy, z);
  for (let i = 0; i < 4; i++) {
    const s = sin((i * PI) / 2),
      c = cos((i * PI) / 2);
    for (const [y, a, b, w] of [
      [34, h * 0.36, r * 0.7, r * 0.56],
      [h * 0.68, h * 0.14, r * 0.5, r * 0.5],
    ])
      k.add(m.trim, C.trim, G.sweep(arch(w, y, y + a, b, 8), roll(1.5)), x + s * r * 0.95, y0, z + c * r * 0.95, (i * PI) / 2);
    k.add(
      m.trim,
      C.trim,
      G.extrude(
        shapeOf([
          [-r, 0],
          [r, 0],
          [0, r * 1.5],
        ]),
        3,
        0.7,
      ),
      x + s * (r * 0.95),
      y0 + h + 2,
      z + c * (r * 0.95),
      (i * PI) / 2,
    );
  }
  if (sp) spireParts(k, m, x, y0 + h + 4, z, r * 0.86, sp);
}
/** Wall with one pointed opening between two piers, centred at the origin and facing z. */
export function bay(k, m, w, h, open, spring, rise, depth = 26, x = 0, z = 0, ry = 0, low = 0) {
  k.repeat(`bay ${m.K} ${w} ${h} ${open} ${low}`, q => bayParts(q, m, w, h, open, spring, rise, depth, 0, 0, 0, low), x, 0, z, ry);
}
function bayParts(k, m, w, h, open, spring, rise, depth, x, z, ry, low) {
  const hole = arch(open, -1, spring, rise, 18);
  const outer = [[-w / 2, 0], ...hole, [w / 2, 0], [w / 2, h], [-w / 2, h]];
  k.add(m.block, C.wall, G.extrude(shapeOf(outer), depth - 3, 1.2).translate(0, 0, -depth / 2 + 1.5), x, 0, z, ry);
  for (const d of [-1, 1])
    for (const [i, [o, zz, r]] of [
      [2, depth / 2 + 1, 3],
      [8, depth / 2 + 2.5, 2.3],
      [14, depth / 2 + 3.5, 3.2],
    ].entries())
      k.add(
        m.trim,
        i === 1 ? C.wall : C.trim,
        G.sweep(arch(open + o, 0, spring, rise + o * 0.95, 18), roll(r)),
        x + sin(ry) * d * zz,
        0,
        z + cos(ry) * d * zz,
        ry,
      );
  k.add(m.trim, C.dark, G.sweep(arch(open - 4, 0, spring, rise - 4, 18), roll(2.6)), x, 0, z, ry);
  const put = (ux, uy, uz, geo, mat = m.trim, c = C.trim) =>
    k.add(mat, c, geo, x + cos(ry) * ux + sin(ry) * uz, uy, z - sin(ry) * ux + cos(ry) * uz, ry);
  for (const d of [-1, 1])
    for (const u of [-1, 1]) {
      put(
        u * (open - 2),
        0,
        d * depth * 0.3,
        G.lathe(
          [
            [6, 0],
            [6, 5],
            [4, 8],
            [3.2, 11],
            [3.2, spring - 13],
            [4.4, spring - 11],
            [3.6, spring - 9],
            [6.4, spring - 2],
            [6.6, spring + 3],
          ],
          14,
        ),
      );
    }
  for (const [y, t, o] of [
    [h - 8, 4, 3],
    [h - 3, 6, 6],
    [h + 3, 5, 9],
    [h + 8, 4, 3],
  ])
    put(0, y, 0, G.box(w, t, depth + o * 2, 1.2));
  for (let i = -3; i <= 3; i++) for (const d of [-1, 1]) put((i * w) / 7, h - 13, d * (depth / 2 + 3), G.box(4, 6, 6, 1));
  if (low) {
    put(0, low / 2, 0, G.box(open * 2, low, depth * 0.7, 1.4), m.block, C.wall);
    put(0, low + 2, 0, G.box(open * 2, 5, depth * 0.95, 1.4));
  }
}
function postParts(k, m) {
  for (const [y, w, h] of [[0, 26, 9], [9, 20, 36], [45, 25, 5], [50, 21, 3]]) k.add(m.block, C.wall, G.box(w, h, w, 1.2), 0, y + h / 2, 0);
  k.add(m.trim, C.trim, new THREE.ConeGeometry(14, 8, 4, 1).toNonIndexed().rotateY(PI / 4), 0, 57, 0);
  for (let i = 0; i < 4; i++) k.add(m.trim, C.trim, G.box(11, 24, 2, 0.8), sin(i * PI / 2) * 10, 27, cos(i * PI / 2) * 10, i * PI / 2);
}
const baluster = [
  [4.6, 0],
  [4.6, 2.5],
  [3, 4],
  [2.2, 6],
  [3.4, 9],
  [4.7, 14],
  [4.3, 18],
  [2.6, 23],
  [1.8, 27],
  [2.6, 28.5],
  [2, 30],
  [3.6, 32],
  [4.4, 33],
  [4.4, 35],
];
export function rail(k, m, pts, y = 0, postAt = (_: number) => true) {
  pts.forEach(([x, z], i) => {
    if (postAt(i)) k.repeat(`post ${m.K}`, q => postParts(q, m), x, y, z, pts.turn || 0);
    if (i === pts.length - 1 || pts.gap?.(i)) return;
    const [a, b] = pts[i + 1],
      L = hypot(a - x, b - z),
      t = Math.atan2(-(b - z), a - x),
      cx = (x + a) / 2,
      cz = (z + b) / 2;
    for (const [dy, h, w] of [
      [0, 6, 17],
      [6, 3, 13],
      [41, 3, 12],
      [44, 5, 18],
    ])
      k.add(m.trim, h > 4 ? C.trim : C.wall, G.box(L + 1, h, w, 1.1), cx, y + dy + h / 2, cz, t);
    const n = max(1, Math.round((L - 18) / 14));
    for (let j = 0; j < n; j++) {
      const u = (9 + ((L - 18) * (j + 0.5)) / n) / L;
      k.repeat(`baluster ${m.K}`, q => q.add(m.trim, C.trim, G.lathe(baluster, 14)), x + (a - x) * u, y + 8, z + (b - z) * u, 0, [1, 0.95, 1]);
    }
  });
}
// ---- glass ----
let glass;
/** Pattern of the rose, also cast on the steps as coloured light. */
export const roseTexture = () => glass.rose.map;
function roseGlass() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d');
  g.translate(512, 512);
  g.fillStyle = '#1a1230';
  g.fillRect(-512, -512, 1024, 1024);
  const hue = ['#e88bc4', '#b98cf2', '#f2b27a', '#7fb4f5', '#f6d7c0', '#c65fa8', '#8f73e0', '#f59a8e'];
  for (let ring = 0; ring < 9; ring++) {
    const r0 = 60 + ring * 50,
      r1 = r0 + 48,
      n = [12, 24, 24, 36, 36, 48, 48, 60, 60][ring];
    for (let i = 0; i < n; i++) {
      const a = (2 * PI * i) / n + ((ring % 2) * PI) / n,
        b = a + ((2 * PI) / n) * 0.95;
      g.fillStyle = hue[(i * 5 + ring * 3 + ((rand() * 3) | 0)) % 8];
      g.globalAlpha = 0.65 + 0.35 * rand();
      g.beginPath();
      g.arc(0, 0, r1, a, b);
      g.arc(0, 0, r0, b, a, true);
      g.fill();
    }
  }
  g.globalAlpha = 1;
  const l = g.createRadialGradient(0, 0, 0, 0, 0, 512);
  l.addColorStop(0, '#fff6e8');
  l.addColorStop(0.12, '#ffd9e8cc');
  l.addColorStop(0.3, '#ffffff00');
  l.addColorStop(1, '#2a104088');
  g.fillStyle = l;
  g.fillRect(-512, -512, 1024, 1024);
  return c;
}
function lancetGlass() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 768;
  const g = c.getContext('2d');
  const hue = ['#a96be8', '#7b5be0', '#e07ac0', '#5e8ff0', '#c9a2f5', '#8a49c9'];
  for (let y = 0; y < 768; y += 32)
    for (let x = 0; x < 256; x += 32) {
      const w = (x / 32 + y / 32) % 2;
      g.fillStyle = hue[(rand() * 6) | 0];
      g.globalAlpha = 0.7 + 0.3 * rand();
      g.beginPath();
      if (w) {
        g.moveTo(x, y + 16);
        g.lineTo(x + 16, y);
        g.lineTo(x + 32, y + 16);
        g.lineTo(x + 16, y + 32);
      } else g.rect(x, y, 32, 32);
      g.fill();
      g.strokeStyle = '#120c22';
      g.globalAlpha = 1;
      g.lineWidth = 3;
      g.stroke();
    }
  return c;
}
function glow(canvas, k) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(k, k, k), toneMapped: false });
}
function pane(o, mat, shape, x, y, z, ry, box) {
  const g = new THREE.ShapeGeometry(shape, 24),
    p = g.attributes.position,
    u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) - box[0]) / box[2], (p.getY(i) - box[1]) / box[3]);
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  o.add(m);
}
/** Lit window with mullions and tracery. */
function lancet(k, m, o, w, h, rise, x, y, z, ry, deep = 4) {
  const a = arch(w, 0, h, rise, 14),
    nx = sin(ry),
    nz = cos(ry);
  pane(o, glass.lancet, shapeOf(a), x + nx * deep * 0.2, y, z + nz * deep * 0.2, ry, [-w, 0, 2 * w, h + rise]);
  const at = (ux, geo, dz = 1, c = C.trim) => k.add(m.trim, c, geo, x + cos(ry) * ux + nx * dz, y, z - sin(ry) * ux + nz * dz, ry);
  at(0, G.sweep(arch(w + 2, 0, h, rise + 2, 14), roll(2.4)), 2);
  at(0, G.sweep(arch(w + 7, -4, h, rise + 7, 14), roll(2.8)), 3.5, C.wall);
  for (const s of [-1, 1]) at((s * w) / 2, G.sweep(arch(w / 2 - 1, 0, h - w * 0.3, w * 0.6, 10), roll(1.2)), 1.6);
  at(0, G.box(2.4, h, 3, 0.6).translate(0, h / 2, 0), 1.6);
  at(0, G.sweep(circle(0, h + rise * 0.32, w * 0.3, 24), roll(1.2), true), 1.6);
  at(0, G.box(w * 2 + 18, 5, 12, 1.2).translate(0, -4, 0), 3);
}
export function church(K = 1, slim = false) {
  const m = M(K),
    k = kit(),
    o = new THREE.Group();
  glass ??= { rose: glow(roseGlass(), 2.1), lancet: glow(lancetGlass(), 1.5) };
  const F = 0,
    W = 150; // the front stands at z 0 and faces +z
  // --- front wall with the round opening and the portal ---
  const rose: [number, number, number] = [0, 377, 92],
    front = [[-W, 0], ...arch(58, -1, 104, 96, 20), [W, 0], [W, 410], [0, 606], [-W, 410]];
  k.add(m.block, C.wall, G.extrude(shapeOf(front, [circle(...rose, 72)]), 44, 1).translate(0, 0, -46), 0, 0, F);
  k.add(m.block, C.dark, G.box(W * 2, 420, 10), 0, 210, -52);
  pane(o, glass.rose, shapeOf(circle(0, 0, 80, 72)), 0, 377, -14, 0, [-80, -80, 160, 160]);
  for (const [r, z, q, c] of [
    [80, -10, 3, C.dark],
    [84, -5, 4, C.trim],
    [90, 0, 3.4, C.wall],
    [96, 2, 4.4, C.trim],
    [104, 3, 2.4, C.wall],
    [110, 4, 3.6, C.trim],
  ] as [number, number, number, string][])
    k.add(m.trim, c, G.sweep(circle(0, 377, r, 96), roll(q, z), true));
  for (const r of [15, 33, 60]) k.add(m.trim, C.trim, G.sweep(circle(0, 377, r, 72), roll(r === 60 ? 1.5 : 2, -9), true));
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6;
    k.add(m.trim, C.trim, G.sweep(arch(7.6, 16, 44, 15, 10), roll(1.5)), 0, 377, -9, 0, 0, a);
    k.add(m.trim, C.trim, G.sweep(circle(0, 69, 8.5, 24), roll(1.3), true), 0, 377, -9, 0, 0, a + PI / 12);
    k.add(m.trim, C.trim, G.sweep(circle(0, 46, 5, 20), roll(1), true), 0, 377, -9, 0, 0, a + PI / 12);
    k.add(m.gold, C.gold, new THREE.IcosahedronGeometry(2.2, 2), sin(a) * 100, 377 + cos(a) * 100, 6);
  }
  for (let i = 0; i < 24; i++) {
    const a = (i * PI) / 12 + PI / 24;
    k.add(m.trim, C.trim, new THREE.IcosahedronGeometry(3, 2), sin(a) * 107, 377 + cos(a) * 107, 6);
  }
  // Coping, crockets and cross on the gable.
  for (const s of [-1, 1]) {
    for (const [d, w, t] of [
      [0, 54, 10],
      [8, 60, 5],
    ])
      k.add(m.trim, C.trim, G.box(252, t, w, 1.6), s * (W / 2 + 2), 511 + d, -20, 0, 0, -s * Math.atan(196 / W));
    for (let i = 1; i < 14; i++) {
      const t = i / 14;
      k.add(
        m.trim,
        C.trim,
        G.lathe(
          [
            [0, 0],
            [4, 1],
            [2.4, 5],
            [5.4, 9],
            [5, 12],
            [0, 15],
          ],
          8,
        ),
        s * W * (1 - t),
        410 + 196 * t + 8,
        4,
        0,
        0,
        -s * 0.5,
      );
    }
    k.add(
      m.trim,
      C.trim,
      G.sweep(
        [
          [s * W * 0.86, 418],
          [0, 582],
        ].sort((a, b) => a[0] - b[0]),
        roll(3, 3),
      ),
    );
  }
  k.add(
    m.trim,
    C.trim,
    G.lathe(
      [
        [9, 0],
        [9, 5],
        [5, 9],
        [4, 16],
        [7, 20],
        [3, 24],
        [2.4, 34],
      ],
      12,
    ),
    0,
    606,
    -18,
  );
  for (const [w, h, y] of [
    [6, 44, 654],
    [30, 6, 662],
  ])
    k.add(m.gold, C.gold, G.box(w, h, 6, 1.6), 0, y, -18);
  // Trefoil niche above the rose, blind arcade below it.
  k.add(m.trim, C.trim, G.sweep(arch(16, 494, 522, 24, 12), roll(3, 3)));
  k.add(m.trim, C.dark, G.extrude(shapeOf(arch(13, 494, 522, 20, 12)), 2, 0), 0, 0, -0.5);
  k.add(m.trim, C.trim, G.sweep(circle(0, 520, 9, 28), roll(1.8, 3), true));
  for (const [y, h, d] of [
    [262, 6, 14],
    [268, 4, 18],
    [206, 5, 12],
  ])
    k.add(m.trim, C.trim, G.box(W * 2 - 6, h, d, 1.3), 0, y, 2);
  for (let i = -6; i <= 6; i++) {
    if (abs(i) < 2) continue;
    k.add(m.trim, C.trim, G.sweep(arch(8.6, 212, 238, 14, 9), roll(1.7, 4)), i * 21.5);
    k.add(m.block, C.dark, G.extrude(shapeOf(arch(7.6, 212, 238, 12, 9)), 1, 0), i * 21.5, 0, 0.4);
    k.add(
      m.trim,
      C.trim,
      G.lathe(
        [
          [2.6, 0],
          [2.6, 2],
          [1.6, 3],
          [1.6, 22],
          [2.8, 25],
        ],
        8,
      ),
      i * 21.5 + 10.7,
      212,
      5,
    );
  }
  // --- portal: six receding orders, gable, doors ---
  for (let i = 0; i < 7; i++) {
    const w = 46 + i * 4.6,
      z = -26 + i * 6.4;
    k.add(m.trim, i % 2 ? C.wall : C.trim, G.sweep(arch(w, 8, 104, 78 + i * 4.2, 20), roll(3.2, z)));
    if (i % 2 === 0 && i < 6)
      for (const s of [-1, 1])
        k.add(
          m.trim,
          C.trim,
          G.lathe(
            [
              [4.6, 0],
              [4.6, 6],
              [3, 9],
              [2.5, 12],
              [2.5, 84],
              [3.6, 86],
              [2.8, 88],
              [5, 95],
              [5, 98],
            ],
            14,
          ),
          s * (w + 1),
          8,
          z + 3,
        );
  }
  k.add(m.block, C.wall, G.extrude(shapeOf([[-92, 0], ...arch(74, -1, 104, 104, 20), [92, 0], [92, 152], [0, 306], [-92, 152]]), 18, 1.2), 0, 0, 2);
  for (const s of [-1, 1]) {
    k.add(m.trim, C.trim, G.box(184, 8, 28, 1.6), s * 46, 232, 12, 0, 0, -s * Math.atan(154 / 92));
    for (let i = 1; i < 9; i++)
      k.add(
        m.trim,
        C.trim,
        G.lathe(
          [
            [0, 0],
            [3.4, 1],
            [2, 4],
            [4.4, 7],
            [4, 10],
            [0, 12],
          ],
          8,
        ),
        s * 92 * (1 - i / 9),
        152 + (154 * i) / 9 + 6,
        18,
        0,
        0,
        -s * 0.5,
      );
    pier(k, m, s * 98, 22, 176, 11, 70);
  }
  k.add(m.trim, C.trim, G.sweep(circle(0, 236, 17, 40), roll(2.6, 23), true));
  k.add(m.trim, C.dark, new THREE.CylinderGeometry(15, 15, 2, 36).rotateX(PI / 2), 0, 236, 21);
  for (let i = 0; i < 6; i++) k.add(m.trim, C.trim, G.sweep(circle(0, 8.4, 5, 20), roll(1.1), true), 0, 236, 23, 0, 0, (i * PI) / 3);
  k.add(
    m.gold,
    C.gold,
    G.lathe(
      [
        [4, 0],
        [4, 4],
        [2, 7],
        [4.4, 12],
        [1, 18],
        [0, 30],
      ],
      10,
    ),
    0,
    306,
    12,
  );
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const x = s * (4.6 + i * 9),
        h = 104 + 76 * sqrtSafe(1 - ((abs(x) + 4) / 46) ** 1.8);
      k.add(m.wood, C.wood, G.box(8.6, h, 6, 0.9), x, 8 + h / 2, -30);
    }
    for (const y of [26, 64, 102, 138]) {
      const w = y > 120 ? 30 : 42;
      k.add(m.gold, '#6d5630', G.box(w, 5, 3, 0.8), s * (w / 2 + 1), y, -26);
      for (let i = 0; i < 5; i++) k.add(m.gold, C.gold, new THREE.IcosahedronGeometry(1.5, 1), s * (4.6 + (i * 9 * w) / 42), y, -24);
    }
    for (const y of [45, 83, 120])
      for (const x of [12, 31]) {
        if (y > 110 && x > 20) continue;
        k.add(m.wood, '#4d3626', G.box(14, 28, 3, 1.4), s * x, y, -27);
        k.add(m.gold, '#7d6334', G.sweep(circle(0, 0, 4.2, 16), roll(0.8), true), s * x, y, -24.5);
      }
    k.add(m.gold, C.gold, new THREE.TorusGeometry(4, 0.9, 8, 24), s * 6, 78, -23);
  }
  for (let i = 0; i < 5; i++) k.add(m.trim, i % 2 ? C.trim : '#7b7774', G.box(230 - i * 22, 4.2, 108 - i * 17, 1), 0, 2 + i * 3.6, 48 - i * 7);
  // --- the two towers of the front ---
  for (const s of [-1, 1]) {
    const x = s * 182;
    for (const [y, h, r] of [
      [0, 30, 44],
      [30, 170, 38],
      [200, 150, 35],
      [350, 110, 31],
    ]) {
      k.add(m.block, C.wall, G.box(r * 2, h, r * 2 + 14, 1.8), x, y + h / 2, -18);
      for (const [d, q] of [
        [h - 3, 7],
        [h + 2, 4],
      ])
        k.add(m.trim, C.trim, G.box(r * 2 + q * 1.6, 5, r * 2 + 14 + q * 1.6, 1.3), x, y + d, -18);
    }
    for (const e of [-1, 1])
      for (const [y, h, r] of [
        [30, 170, 38],
        [200, 150, 35],
      ])
        k.add(
          m.trim,
          C.trim,
          G.lathe(
            [
              [6, 0],
              [6, 6],
              [4, 9],
              [4, h - 14],
              [6, h - 8],
              [6, h - 4],
            ],
            14,
          ),
          x + e * r,
          y,
          -18 + r + 7,
        );
    for (const [y, h, w, q] of [
      [44, 96, 17, 26],
      [214, 84, 15, 24],
      [362, 58, 11, 18],
    ]) {
      const z = -18 + (y < 200 ? 45 : y < 350 ? 42 : 38);
      k.add(m.trim, C.dark, G.extrude(shapeOf(arch(w - 2, y, y + h * 0.7, q, 12)), 1.2, 0), x, 0, z - 0.4);
      for (const [o, r] of [
        [0, 2.4],
        [6, 2],
      ])
        k.add(m.trim, C.trim, G.sweep(arch(w + o, y, y + h * 0.7, q + o, 12), roll(r)), x, 0, z + 1 + o * 0.2);
      k.add(m.trim, C.trim, G.box(2.4, h * 0.7, 3, 0.6), x, y + h * 0.35, z + 1);
      k.add(
        m.trim,
        C.trim,
        G.extrude(
          shapeOf([
            [-w - 10, 0],
            [w + 10, 0],
            [0, w * 1.7],
          ]),
          4,
          0.8,
        ),
        x,
        y + h * 0.7 + q + 4,
        z - 2,
      );
    }
    spire(k, m, x, 462, -18, 30, 190, 8);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        k.add(m.block, C.wall, G.box(11, 46, 11, 1), x + a * 28, 483, -18 + b * 34);
        spire(k, m, x + a * 28, 504, -18 + b * 34, 6, 46);
      }
    lantern(k, m, s * 122, 118, 34, o);
    // Aisle front with its lit window.
    k.add(m.block, C.wall, G.box(140, 214, 30, 1.6), s * 280, 107, -60);
    lancet(k, m, o, 24, 92, 40, s * 262, 46, -44, 0);
    k.add(m.trim, C.trim, G.box(146, 7, 40, 1.4), s * 280, 216, -60);
  }
  // --- nave, aisles and flying buttresses ---
  const D = 640;
  k.add(m.block, C.wall, G.box(W * 2 - 8, 400, D, 1), 0, 200, -60 - D / 2);
  for (const s of [-1, 1]) {
    const a = Math.atan(196 / W);
    k.add(m.slate, '#4a5880', G.box(262, 7, D, 1), s * (W / 2 + 6), 502, -58 - D / 2, 0, 0, -s * a);
    k.add(m.block, C.wall, G.box(150, 200, D - 20, 1), s * 225, 100, -70 - D / 2);
    k.add(m.slate, '#4a5880', G.box(178, 7, D - 10, 1), s * 225, 243, -66 - D / 2, 0, 0, -s * 0.5);
    for (const [y, w] of [
      [404, 14],
      [196, 150],
    ])
      k.add(m.trim, C.trim, G.box(w, 8, D, 1.4), s * (y > 300 ? W : 226), y, -60 - D / 2);
    for (let i = 0; i < 5; i++) {
      const z = -120 - i * 122;
      pier(k, m, s * 350, z, 300, 19, 96);
      k.add(m.block, C.wall, G.box(64, 206, 30, 1.4), s * 316, 103, z);
      // Two half arches carry the thrust from the clerestory to the pinnacle.
      for (const [y, r, w] of [
        [262, 9, 16],
        [180, 7, 13],
      ]) {
        const pts = [];
        for (let j = 0; j <= 14; j++) {
          const t = j / 14;
          pts.push([335 - 190 * t, y + 118 * sin((t * PI) / 2)]);
        }
        const pr = [
          [-r, -w / 2],
          [r, -w / 2],
          [r, w / 2],
          [-r, w / 2],
          [-r, -w / 2],
        ];
        const g = G.sweep(pts, pr);
        g.scale(s, 1, 1);
        if (s < 0) flip(g);
        k.add(m.block, C.wall, g, 0, 0, z);
        const g2 = G.sweep(
          pts.map(p => [p[0], p[1] + r + 2]),
          [
            [-2, -w / 2 - 3],
            [3, -w / 2 - 3],
            [3, w / 2 + 3],
            [-2, w / 2 + 3],
            [-2, -w / 2 - 3],
          ],
        );
        g2.scale(s, 1, 1);
        if (s < 0) flip(g2);
        k.add(m.trim, C.trim, g2, 0, 0, z);
      }
      if (i < 4) {
        lancet(k, m, o, 20, 60, 34, s * (W - 1), 290, z - 61, (s * PI) / 2);
        lancet(k, m, o, 22, 80, 36, s * 301, 50, z - 61, (s * PI) / 2);
      }
    }
  }
  for (let i = 0; i < 40; i++)
    k.add(
      m.gold,
      '#7a6a45',
      G.lathe(
        [
          [0, 0],
          [2.4, 1],
          [1, 4],
          [3, 8],
          [0, 14],
        ],
        6,
      ),
      0,
      602,
      -70 - (i * (D - 20)) / 40,
    );
  k.add(m.trim, C.trim, new THREE.CylinderGeometry(5, 5, D, 10).rotateX(PI / 2), 0, 601, -60 - D / 2);
  // --- crossing tower ---
  if (slim) {
    const z = -330;
    for (const [y, h, r] of [
      [0, 640, 74],
      [640, 150, 62],
    ]) {
      k.add(m.block, C.wall, G.box(r * 2, h, r * 2, 2), 0, y + h / 2, z);
      k.add(m.trim, C.trim, G.box(r * 2 + 14, 8, r * 2 + 14, 1.4), 0, y + h, z);
    }
    for (const a of [-1, 1]) for (const b of [-1, 1]) pier(k, m, a * 66, z + b * 66, 790, 12, 110);
    for (let r = 0; r < 4; r++) lancet(k, m, o, 18, 84, 30, sin((r * PI) / 2) * 63, 664, z + cos((r * PI) / 2) * 63, (r * PI) / 2);
    spire(k, m, 0, 792, z, 54, 330, 8);
    o.add(k.finish());
    return o;
  }
  const Z = -620;
  for (const [y, h, r] of [
    [0, 640, 150],
    [640, 330, 142],
    [970, 40, 152],
  ]) {
    k.add(m.block, C.wall, G.box(r * 2, h, r * 2, 2), 0, y + h / 2, Z);
    for (const q of [6, 0, -7]) k.add(m.trim, C.trim, G.box(r * 2 + 14 + q, 6, r * 2 + 14 + q, 1.4), 0, y + h + q, Z);
  }
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      pier(k, m, a * 150, Z + b * 150, 1000, 21, 150);
    }
  for (let r = 0; r < 4; r++)
    for (const u of [-72, 0, 72]) {
      const n = [sin((r * PI) / 2), cos((r * PI) / 2)];
      lancet(k, m, o, 22, 150, 44, n[0] * 143 + n[1] * u, 690, Z + n[1] * 143 - n[0] * u, (r * PI) / 2);
    }
  spire(k, m, 0, 1012, Z, 128, 560, 8);
  o.add(k.finish());
  return o;
}
const sqrtSafe = v => Math.sqrt(max(0, v));
const flip = g => {
  const p = g.attributes.position,
    n = g.attributes.normal;
  for (let i = 0; i < p.count; i += 3)
    for (const a of [p, n]) {
      const t = [a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)];
      a.setXYZ(i + 1, a.getX(i + 2), a.getY(i + 2), a.getZ(i + 2));
      a.setXYZ(i + 2, ...t);
    }
  for (let i = 0; i < n.count; i++) {}
};
export function lantern(k, m, x, y, z, o) {
  k.add(
    m.gold,
    C.iron,
    G.tube(
      [
        [x, y + 34, z - 22],
        [x, y + 44, z - 12],
        [x, y + 42, z],
        [x, y + 32, z],
      ],
      1.6,
      16,
      8,
    ),
  );
  k.add(
    m.gold,
    C.gold,
    G.lathe(
      [
        [0, 0],
        [5, 2],
        [8, 4],
        [8, 6],
        [0, 6],
      ],
      8,
    ),
    x,
    y - 2,
    z,
  );
  k.add(
    m.gold,
    C.gold,
    G.lathe(
      [
        [9, 0],
        [9, 2],
        [4, 8],
        [1.5, 11],
        [1.5, 14],
      ],
      8,
    ),
    x,
    y + 22,
    z,
  );
  for (let i = 0; i < 6; i++)
    k.add(m.gold, C.iron, new THREE.CylinderGeometry(0.7, 0.7, 20, 6), x + 7 * sin((i * PI) / 3), y + 13, z + 7 * cos((i * PI) / 3));
  const f = new THREE.Mesh(
    new THREE.SphereGeometry(4.6, 16, 12).scale(1, 1.7, 1),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.4, 0.7), toneMapped: false }),
  );
  f.position.set(x, y + 12, z);
  o.add(f);
}
