// The island: its outline, carved cliffs and weathered boulders.
import { abs, floor, hash, hypot, material, max, min, noise, PI, rand, sin, cos, smooth } from './kit';

export const SEA = -450;
export const W0 = { x: -850, z: -115, r: 226 },
  E0 = { x: 930, z: -90, r: 206 };
/** Distance from the middle to the rim in one direction. */
export function reach(a) {
  const dx = sin(a),
    dz = cos(a);
  let r = 0;
  const rect = (x, z0, z1) => {
    const t = min(dx ? x / abs(dx) : 1e9, dz > 0 ? z1 / dz : dz < 0 ? z0 / dz : 1e9);
    r = max(r, t);
  };
  rect(640, -640, 622);
  rect(430, -1330, 622);
  for (const c of [W0, E0]) {
    const b = dx * c.x + dz * c.z,
      q = b * b - (c.x * c.x + c.z * c.z - c.r * c.r);
    if (b > 0 && q > 0) r = max(r, b + Math.sqrt(q));
  }
  return r;
}
export function rim(n) {
  const pts = [];
  for (let i = 0; i < 4000; i++) {
    const a = (2 * PI * i) / 4000;
    let r = 0,
      w = 0;
    for (let j = -6; j <= 6; j++) {
      const k = 7 - abs(j);
      r += reach(a + j * 0.006) * k;
      w += k;
    }
    r /= w;
    pts.push([sin(a) * r, cos(a) * r]);
  }
  const len = [0];
  for (let i = 1; i <= 4000; i++) {
    const p = pts[i % 4000],
      q = pts[i - 1];
    len.push(len[i - 1] + hypot(p[0] - q[0], p[1] - q[1]));
  }
  const out = [];
  let k = 0;
  for (let i = 0; i < n; i++) {
    const s = (len[4000] * i) / n;
    while (len[k + 1] < s) k++;
    const t = (s - len[k]) / (len[k + 1] - len[k] || 1),
      p = pts[k],
      q = pts[(k + 1) % 4000];
    out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, s]);
  }
  return { pts: out, total: len[4000] };
}
/** Cliff of weathered columns: a skirt around an outline, with every vertex carved. */
export function cliff(outline, total, rows, top, foot, opt: { lean?: number; rough?: number; color?: string } = {}) {
  const n = outline.length,
    { lean = 0.2, rough = 1 } = opt,
    P = new Float32Array((n + 1) * (rows + 1) * 3),
    nor = outline.map((_, i) => {
      const a = outline[(i - 3 + n) % n],
        b = outline[(i + 3) % n],
        l = hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(-(b[1] - a[1]) / l), ((b[0] - a[0]) / l)];
    });
  const sgn = nor[0][0] * outline[0][0] + nor[0][1] * outline[0][1] > 0 ? 1 : -1;
  let o = 0;
  // Columns of uneven width around the rim.
  const edges = [];
  for (let s = 0; s < total;) {
    edges.push(s);
    s += 34 + rand() * 62;
  }
  edges.push(total);
  const col = [];
  let c = 0;
  for (const p of outline) {
    while (edges[c + 1] < p[2]) c++;
    const u = (p[2] - edges[c]) / (edges[c + 1] - edges[c]);
    col.push([c, u]);
  }
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= n; i++) {
      const q = i % n,
        p = outline[q],
        s = p[2],
        [c, u] = col[q],
        v = j / rows,
        flat = smooth(0, 0.07, v),
        down = max(0, (v - 0.07) / 0.93),
        y0 = top + (foot - top) * down ** 0.92;
      // Each column breaks off at its own heights and leaves a ledge.
      const brk = floor(y0 / (70 + 60 * hash(c, 3)) + hash(c, 5) * 3),
        step = (hash(c, brk) - 0.5) * 74 + (hash(c + 9, brk) - 0.35) * 40 * down,
        round = Math.sqrt(max(0, 1 - (2 * u - 1) ** 2)) * 17 - 9,
        seam = -15 * smooth(0.12, 0, min(u, 1 - u)),
        big = (noise(s * 0.0052, y0 * 0.004) - 0.5) * 90 * down,
        fine = (noise(s * 0.05, y0 * 0.035) - 0.5) * 15 + (noise(s * 0.13 + 7, y0 * 0.11) - 0.5) * 7;
      const out = (flat - 1) * 54 + flat * (16 + lean * (top - y0) + (step + round + seam + big * rough) * min(1, down * 7 + 0.25) + fine);
      const bump = (1 - flat) * (noise(s * 0.03, v * 50) * 7) - flat * 0;
      P[o++] = p[0] + nor[q][0] * sgn * out;
      P[o++] = y0 + (j === 0 ? -9 : bump - 2 + (noise(s * 0.07, y0 * 0.06 + 4) - 0.5) * 12 * min(1, down * 8));
      P[o++] = p[1] + nor[q][1] * sgn * out;
    }
  const g = new THREE.BufferGeometry(),
    I = new Uint32Array(n * rows * 6);
  let k = 0;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i,
        b = a + 1,
        d = a + n + 1,
        e = d + 1;
      I.set(sgn > 0 ? [a, d, b, b, d, e] : [a, d, b, b, d, e], k);
      k += 6;
    }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setIndex(new THREE.BufferAttribute(I, 1));
  g.computeVertexNormals();
  // Close the seam and make sure the faces look outwards.
  const N = g.attributes.normal,
    mid = (rows >> 1) * (n + 1),
    d = N.getX(mid) * nor[0][0] * sgn + N.getZ(mid) * nor[0][1] * sgn;
  if (d < 0) {
    for (let i = 0; i < I.length; i += 3) {
      const t = I[i];
      I[i] = I[i + 1];
      I[i + 1] = t;
    }
    g.computeVertexNormals();
  }
  for (let j = 0; j <= rows; j++) {
    const a = j * (n + 1),
      b = a + n,
      x = N.getX(a) + N.getX(b),
      y = N.getY(a) + N.getY(b),
      z = N.getZ(a) + N.getZ(b),
      l = hypot(x, y, z);
    N.setXYZ(a, x / l, y / l, z / l);
    N.setXYZ(b, x / l, y / l, z / l);
  }
  const col3 = new Float32Array(P.length);
  const cc = new THREE.Color(opt.color || '#8b8d92');
  for (let i = 0; i < col3.length; i += 3) {
    col3[i] = cc.r;
    col3[i + 1] = cc.g;
    col3[i + 2] = cc.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col3, 3));
  const m = new THREE.Mesh(g, material('rock'));
  m.castShadow = m.receiveShadow = true;
  return m;
}
/** Weathered boulder. Eight shapes are carved once and then turned and stretched. */
export function boulder(k, mat, x, y, z, sx, sy, sz) {
  const form = floor(rand() * 8), size = 40;
  k.repeat('boulder ' + form, q => {
    const g = new THREE.IcosahedronGeometry(1, 9), p = g.attributes.position, s = form * 12.7;
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i), b = p.getY(i), c = p.getZ(i), [u, v, w] = [a, b, c].map(n => Math.sign(n) * abs(n) ** 0.62 * size);
      const n = 0.8 + 0.28 * noise(a * 2.3 + s, b * 2.3 + c * 1.7) + 0.12 * noise(a * 7 + s, c * 7 + b * 5) - 0.1 * abs((b * 2.6 + noise(a * 2 + s, c * 2)) % 1);
      p.setXYZ(i, u * n, v * n, w * n);
    }
    q.add(mat, '#85878d', mergeNormals(g));
  }, x, y, z, rand() * 6, [sx / size, sy / size, sz / size]);
}
function mergeNormals(g) {
  const p = g.attributes.position,
    map = new Map(),
    key = i => p.getX(i).toFixed(2) + ',' + p.getY(i).toFixed(2) + ',' + p.getZ(i).toFixed(2);
  g.deleteAttribute('normal');
  g.computeVertexNormals();
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const q = key(i),
      v = map.get(q) || [0, 0, 0];
    v[0] += n.getX(i);
    v[1] += n.getY(i);
    v[2] += n.getZ(i);
    map.set(q, v);
  }
  for (let i = 0; i < p.count; i++) {
    const v = map.get(key(i)),
      l = hypot(...v) || 1;
    n.setXYZ(i, v[0] / l, v[1] / l, v[2] / l);
  }
  return g;
}
