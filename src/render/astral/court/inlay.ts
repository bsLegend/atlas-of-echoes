// The star chart in the middle of the court and the raised discs under the stations.
import { C, M } from './church';
import { cos, G, kit, PI, rand, sin } from './kit';

export function chart() {
  const S = 2048,
    c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d'),
    k = S / 500;
  g.scale(k, k);
  g.translate(250, 250);
  const gold = '#c9a052',
    pale = '#e8d3a0';
  const ring = (r, w, col) => {
    g.beginPath();
    g.arc(0, 0, r, 0, 2 * PI);
    g.lineWidth = w;
    g.strokeStyle = col;
    g.stroke();
  };
  const bg = g.createRadialGradient(0, 0, 10, 0, 0, 222);
  bg.addColorStop(0, '#223a70');
  bg.addColorStop(0.6, '#14254f');
  bg.addColorStop(1, '#0c1735');
  g.fillStyle = bg;
  g.beginPath();
  g.arc(0, 0, 224, 0, 2 * PI);
  g.fill();
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = ['#2c4a86', '#0b1430', '#3a5a98'][i % 3];
    g.globalAlpha = 0.14 * rand();
    const a = rand() * 7,
      r = 222 * Math.sqrt(rand());
    g.fillRect(cos(a) * r, sin(a) * r, 1 + rand() * 5, 1 + rand() * 2);
  }
  g.globalAlpha = 1;
  ring(222, 4, gold);
  ring(214, 1.1, pale);
  ring(205, 5, '#0b1531');
  ring(200, 2.2, gold);
  ring(168, 0.8, gold);
  ring(130, 0.7, '#8f7a4c');
  ring(92, 0.8, gold);
  ring(58, 1.6, gold);
  ring(52, 0.7, pale);
  for (let i = 0; i < 360; i++) {
    g.save();
    g.rotate((i * PI) / 180);
    g.fillStyle = gold;
    g.fillRect(-0.3, -212, i % 5 ? 0.45 : 0.8, i % 30 ? (i % 5 ? 3.5 : 7) : 0);
    g.restore();
  }
  for (let i = 0; i < 12; i++) {
    g.save();
    g.rotate((i * PI) / 6);
    g.strokeStyle = '#a88c50';
    g.lineWidth = 0.6;
    g.beginPath();
    g.moveTo(0, -58);
    g.lineTo(0, -200);
    g.stroke();
    let x = -16 + rand() * 10,
      y = -72;
    for (let j = 0; j < 6; j++) {
      const nx = (rand() - 0.5) * (26 + j * 7),
        ny = y - 13 - rand() * 12;
      if (ny < -194) break;
      if (j) {
        g.strokeStyle = '#9fc4f077';
        g.lineWidth = 0.7;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(nx, ny);
        g.stroke();
      }
      const h = g.createRadialGradient(nx, ny, 0, nx, ny, 8);
      h.addColorStop(0, '#e8f4ff');
      h.addColorStop(0.2, '#9cc8ff99');
      h.addColorStop(1, '#5a90ff00');
      g.fillStyle = h;
      g.fillRect(nx - 8, ny - 8, 16, 16);
      g.fillStyle = '#fff';
      g.beginPath();
      for (let q = 0; q < 8; q++) {
        const a = (q * PI) / 4,
          r = q % 2 ? 0.6 : 3.2;
        g.lineTo(nx + cos(a) * r, ny + sin(a) * r);
      }
      g.fill();
      x = nx;
      y = ny;
    }
    g.restore();
  }
  for (let i = 0; i < 16; i++) {
    g.save();
    g.rotate((i * PI) / 8);
    const L = i % 2 ? 34 : i % 4 ? 50 : i % 8 ? 66 : 80;
    for (const s of [-1, 1]) {
      g.fillStyle = s < 0 ? '#f0d695' : '#8d6930';
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(s * 6, -15);
      g.lineTo(0, -L);
      g.fill();
    }
    g.restore();
  }
  g.fillStyle = '#0f1c40';
  g.beginPath();
  g.arc(0, 0, 12, 0, 2 * PI);
  g.fill();
  ring(12, 2, gold);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
}
function seal(color: string) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.translate(256, 256);
  const k = 4;
  g.scale(k * 1.17, k * 1.17);
  const f = g.createRadialGradient(0, 0, 20, 0, 0, 60);
  f.addColorStop(0, '#101c3e');
  f.addColorStop(1, color);
  g.fillStyle = f;
  g.beginPath();
  g.arc(0, 0, 60, 0, 7);
  g.fill();
  for (const [r, w, q] of [
    [54, 1.6, '#c9a052'],
    [50, 0.6, '#e8d3a0'],
    [46, 1, '#9fb8e8'],
  ] as [number, number, string][]) {
    g.beginPath();
    g.arc(0, 0, r, 0, 7);
    g.lineWidth = w;
    g.strokeStyle = q;
    g.stroke();
  }
  for (let i = 0; i < 4; i++) {
    g.rotate(PI / 2);
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(0, -61);
    g.lineTo(1.6, -54);
    g.lineTo(0, -46);
    g.lineTo(-1.6, -54);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const daises = new Map<string, any>();
export const daisHeight = 4;
/** Round stone step under a station with an engraved, enamelled top. Solid all the way, so nothing can shimmer through the paving. */
export function dais(radius: number, color: string) {
  const key = radius + color;
  if (!daises.has(key)) {
    const group = new THREE.Group(), m = M(), k = kit(), h = daisHeight;
    k.add(m.trim, C.trim, G.lathe([[radius, -3], [radius, h - 1.4], [radius - 1.4, h], [radius - 5, h], [radius - 5, h - 0.8]], 96));
    k.add(m.gold, C.gold, new THREE.TorusGeometry(radius - 5, 0.9, 8, 96).rotateX(PI / 2), 0, h - 0.3, 0);
    group.add(k.finish());
    const map = seal(color), top = new THREE.Mesh(new THREE.CircleGeometry(radius - 5, 96).rotateX(-PI / 2),
      new THREE.MeshStandardMaterial({ map, roughness: 0.74, metalness: 0.1, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.12 }));
    top.position.y = h - 0.6;
    top.receiveShadow = true;
    group.add(top);
    daises.set(key, group);
  }
  return daises.get(key).clone();
}
