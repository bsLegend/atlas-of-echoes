import { hardware, bronze, gold as gilt } from './leagueHardware';
import { buildNavali } from './navali';
import { figureMaterial } from './astral/figure';
import { dais, daisHeight } from './astral/court/inlay';
import { loadSculpture } from './astral/sculptures';
import { center, doorways, extent, furniture, terraces } from '../data/hideout';

const tau = Math.PI * 2;
const gold = '#d4b87a';
const cyan = '#38bdf8';
export const stationColors = {
  map_device: cyan, navali: '#d8a1ff', vendor: '#ffcb72', dummy: '#fb486b', well_of_souls: '#59f3bf',
  stash: '#a9c4f0', expedition_camp: '#67d8ff', realm_altar: '#c084fc', outlaw_fixer: '#ff844b'
};

let sky: HTMLImageElement;
export function sanctuarySky() {
  if (!sky) {
    sky = new Image();
    sky.src = './assets/sanctuary-sky.webp';
  }
  return sky;
}

// Center-crop the sky to the viewport without stretching the stars.
export function skyCrop(aspect: number) {
  const ratio = aspect / (2400 / 1500);
  return { width: Math.min(1, ratio), height: Math.min(1, 1 / ratio) };
}

/** World area covered by the painted plan. */
export const planArea = { x: -380, y: 100, width: 2220, height: 1280 };
let plan: HTMLCanvasElement;
/** The hideout from above, for the maps, the layout editor and the 2D fallback. */
export function floorPlan() {
  if (plan) return plan;
  plan = document.createElement('canvas');
  plan.width = planArea.width;
  plan.height = planArea.height;
  const g = plan.getContext('2d')!, half = extent / 2;
  g.translate(center - planArea.x, center - planArea.y);
  let seed = 375;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const disc = (x: number, y: number, r: number, fill: string, line = '', width = 2) => {
    g.beginPath(); g.arc(x, y, r, 0, tau);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (line) { g.strokeStyle = line; g.lineWidth = width; g.stroke(); }
  };
  // Worn paving inside the outline of the court, its terraces and the passages.
  g.save();
  const outline = new Path2D();
  outline.rect(-half, -half, extent, extent);
  for (const side of [-1, 1]) outline.rect(side < 0 ? -790 : half, -250, 214, 282);
  for (const { x, y, r } of terraces) { outline.moveTo(x + r + 16, y); outline.arc(x, y, r + 16, 0, tau); }
  g.strokeStyle = '#8d8a88'; g.lineWidth = 18; g.stroke(outline);
  g.clip(outline);
  for (let y = -half; y < half; y += 36) for (let x = -1140; x < 1140;) {
    const w = 34 + rand() * 34, tone = 82 + rand() * 34;
    g.fillStyle = `rgb(${tone + 6},${tone},${tone - 8})`;
    g.fillRect(x + 1, y + 1, w - 2, 34);
    x += w;
  }
  g.restore();
  // Arcades, open where a terrace can be reached.
  g.fillStyle = '#494750';
  g.fillRect(-half, -half, extent, 20);
  for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
    const z = -513 + i * 154, x = side < 0 ? -half : half - 22;
    if (!doorways.includes(z)) g.fillRect(x, z - 40, 22, 80);
    g.fillRect(x, z + 38, 22, 78);
  }
  furniture.forEach(([x, y, w, d], i) => {
    g.fillStyle = i ? '#5b3b26' : '#34487f';
    g.fillRect(x - w, y - d, 2 * w, 2 * d);
    g.strokeStyle = i ? '#a37a4c' : gold; g.lineWidth = 3;
    g.strokeRect(x - w + 4, y - d + 4, 2 * w - 8, 2 * d - 8);
  });
  // The star chart and the astrolabe on its rock.
  disc(0, 0, 250, '#111f49', '#0a1026', 4);
  for (const [r, w] of [[221, 5], [199, 3], [140, 1.5], [70, 2]]) disc(0, 0, r, '', gold, w);
  disc(terraces[1].x, terraces[1].y, 80, '#16275c', gold, 6);
  disc(terraces[1].x, terraces[1].y, 48, '', gold, 5);
  g.fillStyle = gold;
  g.beginPath();
  for (let i = 0; i < 32; i++) g.lineTo(Math.cos(i * tau / 32) * (i % 2 ? 22 : i % 4 ? 42 : 66), Math.sin(i * tau / 32) * (i % 2 ? 22 : i % 4 ? 42 : 66));
  g.fill();
  return plan;
}

const plinths=new Map<number,any>();
function carvedPlinth(r:number) {
  if(!plinths.has(r)){
    const k=hardware();
    k.loft(0x485166,[[0,0,0,r,r],[2,0,0,r+1,r+1],[4,0,0,r-2,r-2],
      [7,0,0,r-3,r-3],[10,0,0,r,r],[12,0,0,r-1,r-1]],.03);
    for(const y of [2,9,12]){
      k.part(new THREE.TorusGeometry(r-1,1,10,72).rotateX(Math.PI/2).translate(0,y,0),bronze);
    }
    for(let i=0;i<24;i++){
      const a=i*tau/24;
      k.stud(i%3?bronze:gilt,[Math.cos(a)*(r-2),6,Math.sin(a)*(r-2)],1.9);
    }
    plinths.set(r,k.finish(.32));
  }
  return plinths.get(r).clone();
}

const sculpts: Record<string, string> = {
  map_device: 'device', vendor: 'vendor', dummy: 'dummy', well_of_souls: 'well',
  stash: 'stash', expedition_camp: 'camp', realm_altar: 'altar', outlaw_fixer: 'outlaw', brazier: 'brazier'
};
let stone;
/** Enamel of each station's base. */
const enamel: Record<string, string> = {
  map_device: '#1c3b78', navali: '#2b1c50', dummy: '#5a1a34', well_of_souls: '#0f4a46', realm_altar: '#33205c', outlaw_fixer: '#4a2416', stash: '#1d2434'
};
const plinthRadius = (type: string) => type === 'map_device' ? 45 : type === 'brazier' ? 14 : 32;
const daisRadius = (type: string) => plinthRadius(type) + (type === 'brazier' ? 6 : 11);

/** Height of the ground under the player, who can step onto the bases. */
export function stationStep(props, x: number, y: number) {
  let high = 0;
  for (const p of props) high = Math.max(high, Math.min(1, Math.max(0, (daisRadius(p.type) + 3 - Math.hypot(p.x-x,p.y-y)) / 6)));
  return high * daisHeight;
}

export function buildStation(engine, group, prop) {
  const { type } = prop;
  const accent = stationColors[type] || prop.color;
  const parts: { spin?: any, spin2?: any } = {};
  const lit = color => engine._mat('station_' + color, () => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.35) }));
  function ring(y,r,width,color,tilt = Math.PI/2) {
    const obj = new THREE.Mesh(engine._geo('station_ring'+r+'_'+width, () => new THREE.TorusGeometry(r,width,12,80)),lit(color));
    obj.position.y = y;
    obj.rotation.x = tilt;
    group.add(obj);
    return obj;
  }
  function jewel(y,r,color) {
    const obj = new THREE.Mesh(engine._geo('station_gem', () => new THREE.OctahedronGeometry(1)),lit(color));
    obj.position.y = y;
    obj.scale.set(r,r*1.65,r);
    group.add(obj);
    return obj;
  }
  const radius = plinthRadius(type);
  group.add(dais(daisRadius(type), enamel[type] || '#1c2b5c'));
  if (type !== 'stash') group.add(carvedPlinth(radius));
  if (type === 'navali') {
    ring(12,radius-4,1.3,gold);
    return { model: buildNavali(group) };
  }
  // The figure arrives as soon as its sculpture is decoded.
  loadSculpture('st_' + sculpts[type]).then(model => {
    if (!model) return;
    const mesh = new THREE.InstancedMesh(model.lods[0],stone ??= figureMaterial(),1);
    // The chest stands on the floor and opens towards the middle of the court.
    mesh.setMatrixAt(0,type === 'stash' ? new THREE.Matrix4().makeRotationY(Math.atan2(center - prop.x,center - prop.y)).setPosition(0,daisHeight-1,0) : new THREE.Matrix4());
    mesh.setColorAt(0,new THREE.Color('#ffffff'));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
  });
  if (type === 'map_device') {
    parts.spin = ring(47,30,.9,'#ffefc0',.8);
    parts.spin2 = ring(47,23,1,cyan,-.45);
    jewel(82,4.5,cyan);
  } else if (type === 'well_of_souls') parts.spin = jewel(43,5,accent);
  else if (type === 'realm_altar') parts.spin = jewel(49,9,'#e6baff');
  else if (type === 'brazier') parts.spin = jewel(42,6,accent);
  return parts;
}
