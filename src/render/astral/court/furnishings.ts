// Loose objects in the court, placed as in the painting the hideout is based on.
import { C } from './church';
import { cos, G, hypot, kit, PI, rand, sin } from './kit';
import { E0 } from './rock';

export function chest(k, m, x, z, ry, metal = false) {
  const at = (c, mat, g, X, Y, Z, rx = 0) => k.add(mat, c, g, x + cos(ry) * X + sin(ry) * Z, Y, z - sin(ry) * X + cos(ry) * Z, ry, rx),
    w = metal ? m.gold : m.wood,
    c = metal ? '#59606b' : '#5a3b25',
    b = metal ? '#8b93a0' : '#7a5f38';
  at(c, w, G.box(58, 24, 34, 1.5), 0, 14, 0);
  const lid = new THREE.CylinderGeometry(17, 17, 58, 28, 1, false, 0, PI).rotateZ(PI / 2);
  at(c, w, lid, 0, 26, 0);
  for (const X of [-26, -9, 9, 26]) {
    at(b, m.gold, G.box(4.6, 25, 36, 0.8), X, 14, 0);
    at(b, m.gold, new THREE.TorusGeometry(17.4, 1.5, 6, 24, PI).rotateY(PI / 2).scale(1.5, 1, 1), X, 26, 0);
    for (const Y of [6, 20]) at(C.gold, m.gold, new THREE.IcosahedronGeometry(1.3, 1), X, Y, 18.6);
  }
  at(b, m.gold, G.box(60, 3, 36, 0.8), 0, 26, 0);
  at(C.gold, m.gold, G.box(9, 11, 4, 1.2), 0, 24, 18);
  at('#1a1410', m.wood, G.box(2, 4, 1, 0.3), 0, 23, 20.4);
  for (const s of [-1, 1]) at(b, m.gold, new THREE.TorusGeometry(5, 1, 8, 20).rotateY(PI / 2), s * 30.5, 15, 0);
}
export function barrel(k, m, x, z, s = 1) {
  const n = 18;
  for (let i = 0; i < n; i++) {
    const a = (2 * PI * i) / n;
    const g = G.box(((2 * PI * 15) / n) * 0.97, 40, 2.4, 0.6),
      p = g.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const b = 1 - (p.getY(j) / 20) ** 2;
      p.setZ(j, p.getZ(j) + 13 + 3.6 * b);
      p.setX(j, p.getX(j) * (0.86 + 0.2 * b));
    }
    k.add(m.wood, i % 3 ? '#5b3d27' : '#4c3320', g, x, 21 * s, z, a, 0, 0, s);
  }
  for (const [y, r] of [
    [5, 14.8],
    [14, 16.8],
    [28, 16.8],
    [37, 14.8],
  ])
    k.add(m.gold, '#4a4a50', new THREE.CylinderGeometry(r, r, 3, 36, 1, true), x, y * s, z, 0, 0, 0, s);
  for (const y of [38, 37]) k.add(m.wood, '#6b4a30', new THREE.CylinderGeometry(13.4, 13.4, 2, 28), x, y * s, z, 0, 0, 0, s);
}
export function crate(k, m, x, z, ry, w = 44, h = 30, d = 36, y = 0) {
  const at = (c, g, X, Y, Z, rz = 0) => k.add(m.wood, c, g, x + cos(ry) * X + sin(ry) * Z, y + Y, z - sin(ry) * X + cos(ry) * Z, ry, 0, rz);
  at('#3a281b', G.box(w - 4, h - 3, d - 4, 1), 0, h / 2, 0);
  const n = 4;
  for (let i = 0; i < n; i++) {
    const Y = ((i + 0.5) * h) / n;
    for (const s of [-1, 1]) {
      at('#6a4a30', G.box(w, h / n - 1, 2, 0.5), 0, Y, (s * d) / 2);
      at('#62432b', G.box(2, h / n - 1, d, 0.5), (s * w) / 2, Y, 0);
    }
    at('#75543a', G.box(w, 2, d / n - 1, 0.5), 0, h, ((i + 0.5) * d) / n - d / 2);
  }
  for (const a of [-1, 1]) for (const b of [-1, 1]) at('#4b3322', G.box(5, h + 2, 5, 0.8), (a * w) / 2, h / 2, (b * d) / 2);
  for (const s of [-1, 1]) {
    at('#4b3322', G.box(5, hypot(w, h) - 8, 3, 0.7), 0, h / 2, s * (d / 2 + 1.4), Math.atan(w / h));
    at('#4b3322', G.box(w, 4, 3.4, 0.7), 0, h - 2, s * (d / 2 + 1));
  }
}
export function table(k, m, x, z, ry) {
  const at = (c, mat, g, X, Y, Z) => k.add(mat, c, g, x + cos(ry) * X + sin(ry) * Z, Y, z - sin(ry) * X + cos(ry) * Z, ry);
  for (let i = 0; i < 4; i++) at('#5d4029', m.wood, G.box(74, 3.4, 9, 0.7), 0, 34, -14 + i * 9.4);
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      at(
        '#442e1e',
        m.wood,
        G.lathe(
          [
            [3.4, 0],
            [3.4, 5],
            [2.2, 8],
            [3.6, 16],
            [2.2, 24],
            [3.4, 32],
          ],
          12,
        ),
        a * 31,
        0,
        b * 13,
      );
  at('#442e1e', m.wood, G.box(62, 3, 3, 0.6), 0, 9, 0);
  at('#7a2f2a', m.wood, G.box(14, 4, 10, 0.8), -20, 38, 2);
  at('#d8c9a2', m.trim, G.box(20, 0.8, 14, 0.3), 4, 36.4, -2);
  at(
    '#d8c9a2',
    m.trim,
    G.lathe(
      [
        [2, 0],
        [2, 18],
      ],
      12,
    ).rotateZ(PI / 2),
    22,
    38,
    6,
  );
  at(
    C.gold,
    m.gold,
    G.lathe(
      [
        [4, 0],
        [4, 1],
        [1, 3],
        [1, 8],
        [3.4, 11],
        [3.4, 13],
      ],
      12,
    ),
    26,
    36,
    -8,
  );
  at(
    '#e8e0c8',
    m.trim,
    G.lathe(
      [
        [1.4, 0],
        [1.4, 8],
        [0, 8.4],
      ],
      10,
    ),
    26,
    49,
    -8,
  );
}
export function planter(k, m, x, z, leaves) {
  k.add(
    m.trim,
    C.trim,
    G.lathe(
      [
        [13, 0],
        [13, 4],
        [8, 7],
        [7, 12],
        [14, 20],
        [18, 30],
        [18.5, 33],
        [15, 33],
        [14, 30],
      ],
      24,
    ),
    x,
    0,
    z,
  );
  leaves.push([x, 42, z, 26, 230], [x, 58, z, 16, 110]);
}
export function forge(k, m, x, z, o) {
  k.add(m.block, C.dark, G.box(56, 18, 48, 1.5), x, 9, z);
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.add(m.block, C.wall, G.box(11, 44, 11, 1.2), x + a * 21, 40, z + b * 17);
  k.add(m.trim, C.trim, G.box(62, 7, 54, 1.4), x, 65, z);
  k.add(m.navy, '#2a2f45', new THREE.ConeGeometry(38, 34, 4).toNonIndexed().rotateY(PI / 4), x, 86, z);
  k.add(
    m.gold,
    C.gold,
    G.lathe(
      [
        [4, 0],
        [4, 3],
        [1, 8],
        [0, 14],
      ],
      8,
    ),
    x,
    101,
    z,
  );
  for (let i = -2; i <= 2; i++) k.add(m.gold, C.iron, G.box(1.4, 40, 1.4, 0.3), x + i * 6, 40, z + 20);
  for (let i = 0; i < 16; i++)
    k.add(m.wood, '#1c1412', new THREE.IcosahedronGeometry(4 + rand() * 3, 1), x + (rand() - 0.5) * 30, 20, z + (rand() - 0.5) * 24);
  const f = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 1.3, 0.25), toneMapped: false });
  for (let i = 0; i < 5; i++) {
    const q = new THREE.Mesh(new THREE.ConeGeometry(4 + rand() * 3, 16 + rand() * 14, 10), f);
    q.position.set(x - 12 + i * 6, 31, z + (rand() - 0.5) * 12);
    o.add(q);
  }
}
export function easel(k, m, x, z) {
  for (const [a, b] of [
    [-20, 12],
    [20, 12],
    [0, -22],
  ])
    k.add(
      m.wood,
      '#6a3f28',
      G.tube(
        [
          [x + a, 0, z + b],
          [x + a * 0.12, 92, z],
        ],
        2.2,
        2,
        8,
      ),
    );
  for (const [y, w] of [
    [30, 34],
    [58, 22],
  ])
    k.add(m.wood, '#6a3f28', G.box(w, 3.4, 3, 0.6), x, y, z + 8);
  k.add(m.wood, '#7a4b30', G.box(5, 64, 4, 0.8), x, 52, z + 7, 0.0, -0.12);
}
export function armillary(k, m, o) {
  const { x, z } = E0;
  k.add(
    m.trim,
    C.dark,
    G.lathe(
      [
        [78, 0],
        [78, 5],
        [74, 8],
        [72, 9],
        [0, 9],
      ],
      64,
    ),
    x,
    0,
    z,
  );
  k.add(
    m.navy,
    '#1f3160',
    G.lathe(
      [
        [69, 0],
        [0, 0.6],
      ],
      64,
    ),
    x,
    9.2,
    z,
  );
  for (const r of [70, 60, 40]) k.add(m.gold, C.gold, new THREE.TorusGeometry(r, r === 70 ? 2.4 : 1.2, 8, 96).rotateX(PI / 2), x, 9.6, z);
  for (let i = 0; i < 48; i++)
    k.add(m.gold, C.gold, G.box(i % 4 ? 0.9 : 1.8, 1, i % 4 ? 6 : 13, 0.2).translate(0, 0, 64 - (i % 4 ? 0 : 5)), x, 10, z, (i * PI) / 24);
  k.add(
    m.gold,
    C.gold,
    G.lathe(
      [
        [34, 0],
        [34, 4],
        [28, 7],
        [14, 11],
        [9, 18],
        [7, 24],
        [11, 30],
        [13, 34],
        [8, 39],
        [5.5, 48],
        [8, 54],
        [4, 58],
      ],
      40,
    ),
    x,
    9,
    z,
  );
  const y = 128,
    R = 58,
    b = (r, w, t) =>
      new THREE.LatheGeometry(
        [
          [r - t, -w],
          [r + t, -w],
          [r + t, w],
          [r - t, w],
          [r - t, -w],
        ].map(p => new THREE.Vector2(...p)),
        128,
      ).toNonIndexed();
  const bands = [];
  const ring = (r, w, rx, rz, sp) => {
    const q = kit();
    const g = b(r, w, 1.6);
    g.computeVertexNormals();
    q.add(m.gold, C.gold, g);
    for (let i = 0; i < 72; i++)
      q.add(
        m.gold,
        '#6d4d1e',
        G.box(0.8, w * (i % 6 ? 1 : 1.7), 0.8, 0.1),
        sin((i * PI) / 36) * (r + 1.7),
        0,
        cos((i * PI) / 36) * (r + 1.7),
        (i * PI) / 36,
      );
    const a = q.finish(),
      p = new THREE.Group();
    p.add(a);
    p.position.set(x, y, z);
    p.rotation.set(rx, 0, rz);
    o.add(p);
    bands.push([a, sp]);
  };
  ring(R, 5, 1.35, 0.25, 0);
  ring(R - 3, 4.6, 0.5, 0.25, 0.12);
  ring(R - 7, 4.4, 1.2, 1.0, -0.16);
  ring(R - 12, 4, 1.0, -0.9, 0.2);
  ring(R - 18, 3.4, 0.15, -0.7, -0.26);
  k.add(m.gold, C.gold, new THREE.SphereGeometry(13, 40, 28), x, y, z);
  k.add(m.gold, '#8a6630', new THREE.SphereGeometry(4.5, 20, 14), x + 30, y + 14, z + 8);
  const dx = 0.78,
    dy = 0.56;
  k.add(
    m.gold,
    C.gold,
    G.tube(
      [
        [x - 88 * dx, y - 88 * dy, z],
        [x + 92 * dx, y + 92 * dy, z],
      ],
      1.8,
      2,
      10,
    ),
  );
  k.add(m.gold, C.gold, new THREE.ConeGeometry(6, 20, 4).toNonIndexed(), x + 98 * dx, y + 98 * dy, z, 0, 0, -Math.atan2(dx, dy));
  for (const s of [0, 8]) k.add(m.gold, C.gold, G.box(16, 3, 1.4, 0.4), x - (84 - s) * dx, y - (84 - s) * dy, z, 0, 0, 0.62 + PI / 2);
  return bands;
}
export function leavesMesh(list) {
  let n = 0;
  for (const l of list) n += l[4];
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  for (let i = 0; i < 5; i++) {
    g.save();
    g.translate(32, 38);
    g.rotate((i - 2) * 0.75);
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(12, -15, 0, -32);
    g.quadraticCurveTo(-12, -15, 0, 0);
    g.fill();
    g.restore();
  }
  const t = new THREE.CanvasTexture(c),
    m = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 }),
      n,
    ),
    o = new THREE.Object3D(),
    q = new THREE.Color();
  let i = 0;
  for (const [x, y, z, r, k, flat = 0.8] of list)
    for (let j = 0; j < k; j++) {
      const a = rand() * 2 * PI,
        b = Math.acos(1 - 1.6 * rand()),
        d = r * (0.55 + 0.5 * rand());
      o.position.set(x + sin(b) * cos(a) * d, y + cos(b) * d * flat, z + sin(b) * sin(a) * d);
      o.rotation.set(rand() * 2 - 1.2, a, rand() * 2 - 1);
      o.scale.setScalar(7 + rand() * 8);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      m.setColorAt(i++, q.setHSL(0.24 + 0.08 * rand(), 0.3 + 0.2 * rand(), 0.05 + 0.07 * rand()));
    }
  m.castShadow = m.receiveShadow = true;
  return m;
}
/** Anvil on its block, a quench bucket and a rack with tongs and hammers. */
export function smithy(k, m, x, z) {
  k.add(m.wood, '#4a3222', G.lathe([[13, 0], [12, 3], [12, 20], [11, 22], [0, 22]], 28), x, 0, z);
  k.add(m.gold, '#4b4e5a', G.box(20, 5, 11, 1.2), x, 24, z);
  k.add(m.gold, '#4b4e5a', G.box(9, 7, 7, 1.5), x, 29.5, z);
  k.add(m.gold, '#62656f', G.box(26, 6, 10, 1.2), x, 35.5, z);
  k.add(m.gold, '#62656f', new THREE.ConeGeometry(4.2, 16, 20).rotateZ(PI / 2).scale(1, 0.8, 1), x - 20, 36, z);
  k.add(m.wood, '#6d482c', G.box(18, 2, 2, 0.5), x + 4, 40, z + 1, 0.5);
  k.add(m.gold, '#3c3f49', G.box(5, 5, 9, 0.8), x - 3, 41, z + 5, 0.5);
  k.add(m.wood, '#5a3c28', G.lathe([[8, 0], [10, 17], [9, 17], [8, 14], [0, 14]], 24), x + 26, 0, z + 14);
  for (const y of [4, 13]) k.add(m.gold, C.iron, new THREE.TorusGeometry(8.6 + y * 0.1, 0.8, 8, 32).rotateX(PI / 2), x + 26, y, z + 14);
}
