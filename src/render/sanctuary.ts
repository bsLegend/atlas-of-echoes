import { radius as deviceRadius, center } from '../data/hideout';
import { HIDEOUT_TILES, TILE_SIZE } from '../data/constants';

const tau = Math.PI * 2;
const gold = '#d4b87a';
const cyan = '#38bdf8';
const ink = '#070e20';
export const stationColors = {
  map_device: cyan, navali: '#d8a1ff', vendor: '#ffcb72', dummy: '#fb486b', well_of_souls: '#59f3bf',
  expedition_camp: '#67d8ff', realm_altar: '#c084fc', outlaw_fixer: '#ff844b'
};

let chart: HTMLCanvasElement;
let chartKey = '';

// Both renderers use the same baked chart until the layout changes.
export function sanctuaryFloor(props) {
  const key = JSON.stringify(props.map(p => [p.id, p.x, p.y]));
  if (chartKey !== key) {
    chart = drawChart(props);
    chartKey = key;
  }
  return chart;
}

export function drawChart(props) {
  const size = HIDEOUT_TILES * TILE_SIZE;
  const chart = document.createElement('canvas');
  chart.width = chart.height = size;
  const g = chart.getContext('2d')!;
  g.translate(center, center);
  const circle = (r: number, color: string, width = 1, fill = '') => {
    g.beginPath();
    g.arc(0, 0, r, 0, tau);
    if (fill) { g.fillStyle = fill; g.fill(); }
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
  };
  function halo(x: number, y: number, r: number, color: string) {
    const light = g.createRadialGradient(x, y, 0, x, y, r);
    light.addColorStop(0, color);
    light.addColorStop(1, color.slice(0, 7) + '00');
    g.fillStyle = light;
    g.fillRect(x-r, y-r, 2*r, 2*r);
  }
  function star(x: number, y: number, r: number, color: string) {
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i*tau/8, d = i%2 ? r*.24 : r;
      g.lineTo(x + Math.cos(a)*d, y + Math.sin(a)*d);
    }
    g.fill();
  }
  g.fillStyle = '#040714';
  g.fillRect(-center, -center, size, size);
  let seed = 375;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 170; i++) {
    const x = rand()*size - center;
    halo(x, x*.55 + rand()*450 - 225, 60 + rand()*200, i%2 ? '#07598522' : '#6547bf22');
  }
  for (let i = 0; i < 4200; i++) {
    const x = rand()*size-center, y = rand()*size-center;
    const r = .4 + rand()**5 * 1.8;
    g.fillStyle = i%3 ? '#9ebefa88' : '#ffecc699';
    g.fillRect(x, y, r, r);
    if (i%43 === 0) {
      halo(x,y,15,'#38bdf855');
      star(x,y,4,'#ddf8ff');
    }
  }

  // Brass orbits, inset stone courses and the compass at the arrival point.
  circle(481, gold+'55');
  circle(394, gold+'88');
  circle(337, '#856745', 3, '#050c1bbd');
  circle(323, gold, 1.5, '#101e36d9');
  halo(0,0,320,'#275884cc');
  for (let i = 0; i < 48; i++) {
    g.rotate(tau/48);
    g.fillStyle = i%2 ? '#02061730' : '#658ab315';
    g.beginPath();
    g.arc(0,0,316,0,tau/48);
    g.arc(0,0,109,tau/48,0,true);
    g.closePath();
    g.fill();
    g.strokeStyle = '#060b1877';
    g.stroke();
    if (i%3 === 0) {
      star(0,330,10,gold);
      star(0,394,6,'#a1dbff');
    }
  }
  for (const r of [109,117,166,224,229,279,306,315]) circle(r, '#86adc255');
  for (const r of [83,102,294,299,332]) circle(r, '#bc9b61ba', 1.5);
  for (let i = 0; i < 192; i++) {
    g.rotate(tau/192);
    g.fillStyle = i%4 ? '#b2936088' : gold;
    g.fillRect(-.75,300,1.5,i%4 ? 5 : 13);
    if (i%2 === 0) g.fillRect(-.6,86,1.2,i%8 ? 5 : 13);
  }
  circle(78, cyan, 1, '#091932');
  for (let i = 0; i < 16; i++) {
    g.rotate(tau/16);
    const length = i%2 ? 52 : i%4 ? 76 : 105;
    for (const side of [-1,1]) {
      g.beginPath();
      g.moveTo(0,18);
      g.lineTo(side*9,30);
      g.lineTo(0,length);
      g.fillStyle = side < 0 ? '#bfa672' : '#504633';
      g.fill();
    }
  }
  circle(29, gold, 2, ink);
  circle(23, cyan);
  star(0,0,19,'#fff2c8');

  for (const pr of props) {
    g.save();
    g.translate(pr.x-center, pr.y-center);
    const color = stationColors[pr.type] || pr.color;
    const radius = deviceRadius(pr.type);
    halo(0,0,radius*1.8,color+'66');
    circle(radius+4,gold+'99');
    circle(radius,gold,1.5,ink);
    circle(radius-5,color,1);
    halo(0,0,radius,color+'88');
    for (let i = 0; i < 4; i++) {
      g.rotate(tau/4);
      star(radius,0,7,'#fff0c7');
    }
    g.restore();
  }
  return chart;
}

export function buildStation(engine, group, prop) {
  const { type } = prop;
  const accent = stationColors[type] || prop.color;
  const slate = '#334875';
  const brass = '#bd9054';
  const light = '#ffefc0';
  const parts: { spin?: any, spin2?: any } = {};
  function mesh(key, make, color, x, y, z, luminous = false) {
    const geometry = engine._geo('station_' + key, make);
    const material = engine._mat('station_' + color + luminous, () => luminous
      ? new THREE.MeshBasicMaterial({ color })
      : new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .28, roughness: .48 }));
    const obj = new THREE.Mesh(geometry, material);
    obj.position.set(x,y,z);
    group.add(obj);
    return obj;
  }
  function block(x,y,z,w,h,d,color) {
    const obj = mesh('box', () => new THREE.BoxGeometry(), color,x,y,z);
    obj.scale.set(w,h,d);
    return obj;
  }
  function drum(y,top,bottom,h,color,lit = false) {
    return mesh([top,bottom,h].join('_'), () => new THREE.CylinderGeometry(top,bottom,h,16),color,0,y,0,lit);
  }
  function ring(y,r,width,color,tilt = Math.PI/2) {
    const obj = mesh('ring'+r+'_'+width, () => new THREE.TorusGeometry(r,width,8,48),color,0,y,0,true);
    obj.rotation.x = tilt;
    return obj;
  }
  function jewel(x,y,z,r,color) {
    const obj = mesh('gem', () => new THREE.OctahedronGeometry(1),color,x,y,z,true);
    obj.scale.set(r,r*1.65,r);
    return obj;
  }
  if (type === 'brazier') {
    drum(10,6,11,20,slate);
    drum(21,13,6,7,brass);
    parts.spin = jewel(0,35,0,7,accent);
    ring(30,10,1,gold);
    return parts;
  }

  const radius = type === 'map_device' ? 45 : 32;
  drum(4,radius-4,radius,8,slate);
  ring(8,radius-4,1.3,gold);
  drum(10,radius-8,radius-5,5,ink);
  if (type === 'map_device') {
    ring(14,32,1,cyan);
    ring(47,37,2.4,gold,.48);
    parts.spin = ring(47,30,1.5,light,.8);
    parts.spin2 = ring(47,23,1.8,cyan,-.45);
    mesh('sphere', () => new THREE.IcosahedronGeometry(1,1),'#0284c7',0,47,0).scale.setScalar(16);
    ring(47,17,.8,light);
    for (const x of [-35,35]) {
      block(x,24,0,7,32,9,brass);
      jewel(x,46,0,5,light);
    }
    jewel(0,80,-16,5,cyan);
  } else if (type === 'navali') {
    const velvet = '#462573', silk = '#8054ac';
    function oval(x,y,z,w,h,d,color,lit = false) {
      const o = mesh('oracle', () => new THREE.SphereGeometry(1,24,16),color,x,y,z,lit);
      o.scale.set(w,h,d);
      return o;
    }
    // Flared mantle, fitted bodice and gold sash.
    drum(29,9,23,33,velvet);
    ring(14,22,1,gold);
    drum(49,16,9,13,silk);
    ring(43,10,1.3,gold);
    oval(0,49,-7,17,25,11,velvet);
    const halo = ring(69,21,1,gold,.32);
    halo.position.z = -9;
    oval(0,69,0,15,17,14,velvet);
    oval(0,68,6,12,14,10,gold);
    oval(0,67,8,11,13,10,ink);
    jewel(0,80,13,3,accent);
    for (const side of [-1,1]) {
      oval(side*4,69,17,2.4,.75,1,cyan,true).rotation.z = side*.22;
      oval(side*7,54,7,8,8,9,silk);
      oval(side*16,51,2,6,12,7,velvet).rotation.z = side*.35;
      oval(side*15,46,11,5,5,10,velvet).rotation.y = -side*.48;
      oval(side*10,48,19,3,3,5,gold);
      jewel(side*14,61,9,2,accent);
      const card = block(side*26,47,5,9,15,1,gold);
      card.rotation.z = -side*.35;
      block(side*26,47,6,7,13,1,ink).rotation.z = card.rotation.z;
      jewel(side*26,47,7,2,accent);
    }
    parts.spin = jewel(0,55,22,6,accent);
    ring(54,10,.7,cyan,.85).position.z = 22;
  } else if (type === 'dummy') {
    drum(25,6,9,30,brass);
    block(0,40,0,53,7,7,brass);
    for (const x of [-20,20]) block(x,44,0,12,12,15,slate).rotation.z = -x/55;
    mesh('helm', () => new THREE.DodecahedronGeometry(11),gold,0,59,0);
    block(0,60,8,16,4,4,ink);
    for (const [i,color] of [gold,accent,light,accent].entries()) {
      const disc = drum(38,18-i*4,18-i*4,2,color,true);
      disc.rotation.x = .85;
      disc.position.z = 8+i*2;
      disc.position.y += i*1.75;
    }
  } else if (type === 'well_of_souls') {
    drum(19,31,20,14,slate);
    ring(26,30,2,gold);
    drum(26,26,26,1,'#0e947f',true);
    ring(27,21,1,accent);
    parts.spin = jewel(0,45,0,9,accent);
    for (const x of [-19,19]) jewel(x,39,-10,3,light);
  } else if (type === 'realm_altar') {
    for (const x of [-23,23]) {
      block(x,30,0,8,40,10,slate).rotation.z = -x/80;
      jewel(x*1.3,55,0,5,gold);
    }
    ring(37,21,2,accent,.65);
    ring(37,25,1,gold);
    parts.spin = jewel(0,40,0,12,'#e6baff');
  } else {
    // Merchant pavilion, expedition chart table and the Fixer's masked broker.
    block(0,19,6,54,15,22,slate);
    block(0,27,6,58,3,25,brass);
    if (type === 'expedition_camp') {
      block(-5,29,6,28,1,17,light).rotation.y = .2;
      block(-20,38,-10,3,53,3,brass);
      block(-10,54,-10,19,19,2,'#1479ad');
      jewel(-10,54,-8,4,light);
      parts.spin = jewel(18,39,5,6,cyan);
      for (const x of [-15,2]) block(x,31,6,3,3,19,gold).rotation.y = .2;
    } else {
      const vendor = type === 'vendor';
      const cloth = vendor ? '#4454a4' : '#8c253c';
      block(0,30,-10,23,27,13,cloth);
      mesh('hood', () => new THREE.DodecahedronGeometry(12),cloth,0,48,-10);
      block(0,48,-1,15,10,6,ink);
      for (const x of [-4,4]) jewel(x,49,3,2,accent);
      for (const x of [-23,23]) block(x,37,-12,3,49,3,brass);
      if (vendor) {
        for (let i=-3; i<=3; i++) {
          block(i*10,57,-16,10,4,28,i%2 ? cloth : '#253267').rotation.x = .48;
          jewel(i*10,49,-3,3,gold);
        }
        block(0,65,-28,72,3,3,brass);
        jewel(-17,35,8,5,cyan);
        jewel(-7,34,8,4,'#ff577b');
      } else {
        for (const x of [-23,23]) jewel(x,63,-12,4,accent);
        block(-12,33,7,19,9,12,ink);
        block(-12,33,14,4,6,2,gold);
      }
      block(15,31,7,13,5,9,gold);
    }
  }
  return parts;
}
