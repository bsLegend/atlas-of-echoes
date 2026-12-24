// The hideout: a cathedral court on a sea cliff, with a terrace in the west and an astrolabe on the eastern rock.
import { center, doorways, extent } from '../../../data/hideout';
import { figureMaterial } from '../figure';
import { loadSculpture } from '../sculptures';
import { bay, C, church, M, pier, rail, roseTexture } from './church';
import { armillary, barrel, chest, crate, easel, forge, leavesMesh, planter, smithy, table } from './furnishings';
import { chart } from './inlay';
import { atan2, cos, G, hypot, kit, material, noise, PI, rand, sin } from './kit';
import { boulder, cliff, E0, reach, rim, SEA, W0 } from './rock';
import { END, fall, heavens, landMap, mist, sea } from './water';

/** The second sanctuary on the horizon, relative to the arrival point. */
export const FAR = { x: 1480, z: -1880 };
export interface Court {
  group: any;
  /** `eye` is the camera's x position. */
  /** `start` is where a shot of the idle camera began, or undefined while the player is in control. */
  update: (t: number, eye: { x: number }, start?: number[]) => void;
  lights: { x: number; z: number; r: number; color: [number, number, number]; power: number }[];
}
let built: Court;
/** Built once and kept, since the hideout is entered after every map. `ready` runs when the sculptures have arrived. */
export function court(ready: () => void): Court {
  if (built) return built;
  const root = new THREE.Group(),
    H = extent / 2,
    m = M(),
    k = kit(),
    add = (...o) => root.add(...o),
    leaves = [],
    floorMat = material('floor');
  const paving = (g, y, c = '#7d776c') => {
    const n = g.index ? g.toNonIndexed() : g;
    const q = new Float32Array(n.attributes.position.count * 3),
      cc = new THREE.Color(c);
    for (let i = 0; i < q.length; i += 3) {
      q[i] = cc.r;
      q[i + 1] = cc.g;
      q[i + 2] = cc.b;
    }
    n.setAttribute('color', new THREE.BufferAttribute(q, 3));
    const o = new THREE.Mesh(n, floorMat);
    o.position.y = y;
    o.receiveShadow = true;
    add(o);
    return o;
  };
  paving(new THREE.PlaneGeometry(1252, 1210).rotateX(-PI / 2).translate(0, 0, 8), 0);
  const west = new THREE.CircleGeometry(W0.r - 14, 64).rotateX(-PI / 2).translate(W0.x, 0, W0.z);
  paving(west, -0.8);
  paving(new THREE.PlaneGeometry(170, 300).rotateX(-PI / 2).translate(-650, 0, -110), -0.5);
  paving(new THREE.PlaneGeometry(150, 250).rotateX(-PI / 2).translate(680, 0, -90), -1.2);
  const inlay = (map, x, z, s, y) => {
    const o = new THREE.Mesh(
      new THREE.CircleGeometry(s, 96).rotateX(-PI / 2),
      new THREE.MeshStandardMaterial({
        map,
        transparent: true,
        roughness: 0.68,
        metalness: 0.1,
        emissive: '#ffffff',
        emissiveMap: map,
        emissiveIntensity: 0.16,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
    o.position.set(x, y, z);
    // Below every other transparent surface. Sorted by distance, it would paint over orbs behind its centre.
    o.renderOrder = -1;
    o.receiveShadow = true;
    add(o);
    return o;
  };
  inlay(chart(), 0, 0, 250, 0.7);
  const inl = kit();
  for (const r of [221, 199]) inl.add(m.gold, C.gold, new THREE.TorusGeometry(r, r > 210 ? 2.2 : 1.2, 8, 200).rotateX(PI / 2).scale(1, 0.4, 1), 0, 0.7, 0);
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6,
      x = sin(a) * 211,
      z = cos(a) * 211;
    inl.add(
      m.gold,
      C.gold,
      G.lathe(
        [
          [12, 0],
          [12, 1],
          [9.6, 1.5],
          [9.4, 1.1],
          [0, 1.1],
        ],
        32,
      ),
      x,
      0.4,
      z,
    );
    inl.add(m.navy, '#4c6fb8', new THREE.SphereGeometry(8, 24, 12).scale(1, 0.12, 1), x, 1.5, z);
  }
  add(inl.finish());
  // Church and its neighbours.
  const main = church();
  main.position.set(0, 0, -592);
  add(main);
  // Moonlight through the rose falls on the steps and the paving in front of them.
  const cast = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: roseTexture(), transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  cast.position.set(22, 1.6, -412);
  cast.scale.set(84, 1, 66);
  cast.renderOrder = 1;
  add(cast);
  const step = 154;
  for (const s of [-1, 1]) {
    // North arcades.
    for (let i = 0; i < 2; i++) {
      const x = s * (312 + i * 166);
      bay(k, m, 166, 226, 56, 96, 78, 28, x, -590, 0);
      rail(
        k,
        m,
        [
          [x - 56, -590],
          [x + 56, -590],
        ],
        0,
        () => false,
      );
    }
    for (const x of [229, 395, 561].slice(0, 2)) pier(k, m, s * x, -590, 232, 19, 112);
    pier(k, m, s * 590, -590, 240, 23, 124);
    // Side arcades, their piers and the outer buttresses.
    for (let i = 0; i < 6; i++) {
      const z = -513 + i * step;
      bay(k, m, step, 206, 50, 88, 70, 30, s * 592, z, PI / 2, doorways.includes(z) ? 0 : 40);
      pier(k, m, s * 592, z + 77, 214, i === 5 ? 26 : 21, i === 5 ? 128 : 112);
      if (i < 4) {
        pier(k, m, s * 704, z + 77, 146, 16, 92);
        k.add(m.block, C.wall, G.box(94, 8, 17, 1.4), s * 650, 186, z + 77, 0, 0, -s * 0.42);
        const pts = [];
        for (let j = 0; j <= 14; j++) {
          const t = j / 14;
          pts.push([-52 + 104 * t, 92 + 92 * cos((t * PI) / 2) * 1 - 0]);
        }
        const g = G.sweep(s > 0 ? pts : pts.map(p => [-p[0], p[1]]).reverse(), [
          [0, -8],
          [9, -8],
          [9, 8],
          [0, 8],
          [0, -8],
        ]);
        k.add(m.block, C.wall, g, s * 650, -6, z + 77);
      }
    }
    // Railing along the southern part.
    rail(
      k,
      m,
      [
        [s * 592, 384],
        [s * 592, 480],
        [s * 592, H + 14],
      ].map(p => p),
      0,
      i => i > 0,
    );
  }
  rail(
    k,
    m,
    Array.from({ length: 9 }, (_, i) => [-592 + i * 148, H + 14]),
    0,
    i => i > 0 && i < 8,
  );
  // West terrace.
  const arc = [];
  for (let i = 0; i <= 11; i++) {
    arc.push([W0.x + (W0.r - 22) * sin(PI + 0.35 + ((PI - 0.55) * i) / 11), W0.z + (W0.r - 22) * cos(PI + 0.35 + ((PI - 0.55) * i) / 11)]);
  }
  arc.unshift([-606, -330]);
  rail(k, m, arc, -1);
  rail(
    k,
    m,
    [
      [-606, 118],
      [-712, 112],
    ].map(p => p),
    -1,
  );
  rail(
    k,
    m,
    [
      [606, 118],
      [690, 116],
      [752, 84],
    ],
    -1,
  );
  rail(
    k,
    m,
    [
      [606, -300],
      [720, -292],
    ],
    -1,
  );
  // Stairs down the western cliff.
  const rock = material('rock');
  let sx = -672,
    sz = 168,
    sy = -4;
  for (let i = 0; i < 42; i++) {
    const t = i / 41,
      ang = 0.62 + 0.5 * t,
      w = 92 - 10 * t;
    const g = G.box(w + rand() * 5, 13, 25, 2.4),
      p = g.attributes.position;
    for (let j = 0; j < p.count; j++)
      p.setXYZ(j, p.getX(j) + (rand() - 0.5) * 1.4, p.getY(j) + (rand() - 0.5) * 1.2, p.getZ(j) + (rand() - 0.5) * 1.4);
    k.add(m.trim, '#8f8b82', g, sx, sy, sz, -ang, 0, (rand() - 0.5) * 0.02);
    boulder(k, rock, sx, sy - 128 - 60 * t, sz, 66, 130 + 50 * t, 40);
    if (i % 2 === 0) boulder(k, rock, sx - cos(ang) * 58, sy + 4, sz - sin(ang) * 58, 19 + rand() * 9, 24 + rand() * 12, 21);
    if (i % 3 === 0) boulder(k, rock, sx + cos(ang) * 56, sy - 6, sz + sin(ang) * 56, 14 + rand() * 8, 17, 16);
    sx -= sin(ang) * 18.4 * 0.62;
    sz += cos(ang) * 18.4;
    sy -= 9.6;
  }
  // Rock of the island and boulders in the surf.
  const R = rim(2600);
  add(cliff(R.pts, R.total, 150, -5, SEA - 70));
  for (let i = 0; i < 46; i++) {
    const a = rand() * 2 * PI,
      r = reach(a) + 150 + rand() * 110;
    if (cos(a) < -0.5) continue;
    const q = 24 + rand() * 46;
    boulder(k, rock, sin(a) * r, SEA - 6 + rand() * 14, cos(a) * r, q, q * (0.6 + rand() * 0.7), q);
  }
  // Natural rock on the east side.
  for (let i = 0; i < 46; i++) {
    const a = rand() * 2 * PI,
      r = E0.r * (0.74 + rand() * 0.32),
      x = E0.x + cos(a) * r,
      z = E0.z + sin(a) * r;
    if (x < 700) continue;
    const q = 9 + rand() * 20;
    boulder(k, rock, x, -6, z, q * 1.5, q * 0.62, q * 1.2);
  }
  for (let i = 0; i < 30; i++) {
    const x = 730 + rand() * 330,
      z = E0.z + (rand() - 0.5) * 300;
    if (hypot(x - E0.x, z - E0.z) < 96 || hypot(x - E0.x, z - E0.z) > 190) continue;
    boulder(k, rock, x, -8, z, 24 + rand() * 18, 11, 20 + rand() * 16);
  }
  k.add(rock, '#77787c', new THREE.CircleGeometry(E0.r - 6, 64).rotateX(-PI / 2), E0.x, -5, E0.z);
  const bands = armillary(k, m, root);
  // Second cathedral on its rock.
  const FX = FAR.x,
    FZ = FAR.z,
    fr = [];
  for (let i = 0; i < 900; i++) {
    const a = (2 * PI * i) / 900,
      r = 150 + 70 * noise(cos(a) * 1.6 + 5, sin(a) * 1.6 + 5);
    fr.push([sin(a) * r, cos(a) * r * 0.86, 0]);
  }
  let L = 0;
  fr.forEach((p, i) => {
    if (i) L += hypot(p[0] - fr[i - 1][0], p[1] - fr[i - 1][1]);
    p[2] = L;
  });
  const isle = new THREE.Group();
  const crag = cliff(fr, L + 1, 90, 0, -520, { lean: 0.34, rough: 1.9, color: '#6a6f78' });
  isle.add(crag);
  const far = church(0.36, true);
  far.scale.setScalar(0.36);
  far.position.set(6, -2, 40);
  far.rotation.y = -0.12;
  isle.add(far);
  const ik = kit();
  ik.add(rock, '#6c7178', new THREE.CircleGeometry(178, 64).rotateX(-PI / 2), 0, -6, 0);
  descend(ik, m.trim, rock, crag);
  isle.add(ik.finish());
  isle.position.set(FX, 70, FZ);
  add(isle);
  leaves.push(
    [FX - 160, 82, FZ + 60, 34, 240],
    [FX - 185, 74, FZ + 30, 28, 160],
    [FX + 170, 82, FZ + 40, 34, 240],
    [FX + 140, 74, FZ + 80, 24, 140],
    [FX + 190, 70, FZ + 90, 22, 120],
  );
  // Water.
  const sky = heavens(center);
  const inside = (x, z) => hypot(x, z) - reach(atan2(x, z)) - 84;
  add(sea(landMap([inside, (x, z) => hypot(x - FX, z - FZ) - 235, (x, z) => hypot(x + 800, z - 420) - 110])), sky.mesh);
  add(fall(-770, 150, 84, -16, -0.42, 70), fall(802, 150, 104, -16, 0.36, 74), fall(842, 122, 46, -22, 0.8, 60));
  const fog = [];
  for (let i = 0; i < 34; i++)
    fog.push([(i / 33 - 0.5) * 5200 + rand() * 90, SEA + 50 + rand() * 70, END + 110 + rand() * 240, 520 + rand() * 380, 0.3, 0.5]);
  for (let i = 0; i < 14; i++) fog.push([FX + (rand() - 0.5) * 760, SEA + 70 + rand() * 150, FZ + 260 + rand() * 160, 360 + rand() * 200, 0.5, 0.42]);
  for (let i = 0; i < 16; i++)
    fog.push(
      [-1500 + rand() * 700 - 300, SEA + 60, -1200 + rand() * 900, 420 + rand() * 260, 0.36, 0.22],
      [1200 + rand() * 900, SEA + 60, -1100 + rand() * 800, 420 + rand() * 260, 0.36, 0.22],
    );
  for (const [x, z] of [
    [-810, 250],
    [850, 250],
  ])
    for (let i = 0; i < 9; i++) fog.push([x + (rand() - 0.5) * 150, SEA + 20 + rand() * 70, z + rand() * 60, 150 + rand() * 110, 0.8, 0.5]);
  for (let i = 0; i < 24; i++) {
    const a = (rand() - 0.5) * 3.4,
      r = reach(a) + 190;
    fog.push([sin(a) * r, SEA + 26, cos(a) * r, 210 + rand() * 120, 0.45, 0.3]);
  }
  add(mist(fog));
  // Furnishings, placed as painted.
  chest(k, m, -520, -524, 0.35);
  chest(k, m, -432, -538, 0.06);
  barrel(k, m, 470, -536, 1);
  barrel(k, m, 520, -512, 1.1);
  barrel(k, m, 528, -456, 0.82);
  planter(k, m, -252, -532, leaves);
  planter(k, m, -540, -128, leaves);
  planter(k, m, -546, -404, leaves);
  k.add(
    m.trim,
    C.trim,
    G.lathe(
      [
        [14, 0],
        [14, 4],
        [9, 8],
        [8, 16],
        [12, 20],
        [6, 26],
        [7, 44],
        [4, 60],
        [0, 66],
      ],
      20,
    ),
    252,
    0,
    -532,
  );
  for (let i = 0; i < 4; i++) k.add(m.wood, '#5a3c28', G.box(58, 3, 5, 0.6), 332, 22, -542 + i * 6);
  for (let i = 0; i < 7; i++) k.add(m.wood, '#5a3c28', G.box(4, 30, 2.4, 0.6), 306 + i * 8.6, 38, -548);
  for (const s of [-1, 1])
    for (const z of [-544, -524]) k.add(m.wood, '#442c1c', G.box(4, z < -540 ? 54 : 32, 4, 0.7), 332 + s * 28, z < -540 ? 27 : 16, z);
  k.add(m.wood, '#5a3c28', G.box(62, 4, 3, 0.7), 332, 54, -548);
  forge(k, m, -516, -318, root);
  smithy(k, m, -462, -352);
  crate(k, m, -538, 28, 1.5, 48, 30, 40);
  crate(k, m, -538, 28, 1.2, 26, 16, 24, 31);
  table(k, m, -536, 104, 1.5);
  crate(k, m, -540, 176, 1.62, 52, 32, 44);
  table(k, m, -528, 254, 1.5);
  crate(k, m, 532, 42, 1.5, 58, 40, 48);
  crate(k, m, 530, 98, 1.35, 34, 22, 28);
  crate(k, m, 544, 142, 1.7, 50, 30, 40);
  crate(k, m, 522, 168, 1.4, 40, 26, 34);
  easel(k, m, 520, 262);
  crate(k, m, 266, 524, 0.12, 44, 28, 36);
  crate(k, m, 336, 522, -0.05, 60, 38, 46);
  crate(k, m, 412, 530, 0.08, 54, 34, 44);
  crate(k, m, 470, 522, -0.1, 34, 24, 32);
  crate(k, m, -900, -40, 0.4, 34, 50, 30);
  // Greenery along walls and cliff.
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) leaves.push([s * (330 + rand() * 190), 8, -640 - rand() * 30, 34 + rand() * 22, 230]);
  for (let i = 0; i < 70; i++) {
    const a = rand() * 2 * PI,
      r = reach(a) - 6 + rand() * 36;
    if (cos(a) < -0.75) continue;
    leaves.push([sin(a) * r, -10 - rand() * 10, cos(a) * r, 12 + rand() * 16, 60, 0.5]);
  }
  for (let i = 0; i < 12; i++)
    leaves.push([690 + rand() * 160, 2, -250 + rand() * 70, 14 + rand() * 14, 80], [-574 + rand() * 8, 5, -520 + rand() * 800, 7, 14]);
  add(k.finish(), leavesMesh(leaves));
  const lights = [
    [-122, -540, 230, [1, 0.5, 0.18], 3.4],
    [122, -540, 230, [1, 0.5, 0.18], 3.4],
    [-505, -290, 230, [1, 0.4, 0.12], 3.6],
  ];
  root.position.set(center, 0, center);
  // The traveller by the eastern arcade is sculpted like the stations.
  loadSculpture('st_traveller').then(model => {
    if (model) {
      const mesh = new THREE.InstancedMesh(model.lods[0], figureMaterial(), 1);
      mesh.setMatrixAt(0, new THREE.Matrix4().makeRotationY(-0.7).setPosition(446, 0, -116));
      mesh.setColorAt(0, new THREE.Color('#ffffff'));
      mesh.castShadow = mesh.receiveShadow = true;
      root.add(mesh);
    }
    ready();
  });
  built = {
    group: root,
    lights: lights.map(([x, z, r, color, power]: any) => ({ x: x + center, z: z + center, r, color, power })),
    update(t, eye, start) {
      for (const [mesh, speed] of bands) mesh.rotation.y = t * speed;
      sky.look(eye, start);
    },
  };
  return built;
}

/** Stairs from the door of the far sanctuary. They follow its cliff down and round to the back, so nobody sees where they end. */
function descend(k, stone, rock, crag) {
  const p = crag.geometry.attributes.position, face = [];
  for (let i = 0; i < p.count; i++) face.push([atan2(p.getX(i), p.getZ(i)), p.getY(i), hypot(p.getX(i), p.getZ(i))]);
  const path = [];
  for (let a = -0.1, y = -3; a < 2.7; y -= 6.6) {
    // How far the rock reaches out beside and just above the step.
    let r = 0;
    for (const [b, h, out] of face) if (Math.abs(b - a) < 0.07 && h > y - 14 && h < y + 34 && out > r) r = out;
    path.push([a, y, r]);
    a += 13.5 / r;
  }
  // Paving from the door to the first step.
  const [a0, , r0] = path[0];
  for (let out = 96; out < r0; out += 15) k.add(stone, '#a09a8c', G.box(46, 5, 13.5, 1), sin(a0) * out, 0, cos(a0) * out, a0);
  path.forEach(([a, y], i) => {
    const near = path.slice(Math.max(0, i - 5), i + 6), r = near.reduce((sum, q) => sum + q[2], 0) / near.length;
    const put = (mat, color, w, h, deep, out, up) => k.add(mat, color, G.box(w, h, deep, 1), sin(a) * out, y + up, cos(a) * out, a);
    put(stone, '#a09a8c', 15.5, 4, 76, r - 16, 0);
    put(rock, '#6c7178', 17, 34, 70, r - 17, -19);
  });
}
