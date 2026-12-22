import { hardware, bronze, gold as gilt } from './leagueHardware';
import { stainedGlass } from './cathedralGlass';
import { buildNavali } from './navali';
import { figureMaterial } from './astral/figure';
import { loadSculpture } from './astral/sculptures';
import { radius as deviceRadius, center, border, extent } from '../data/hideout';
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
  let seed = 375;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  // Veined limestone, the processional aisle and inlaid brass bands.
  g.save();
  g.translate(border-center,border-center);
  g.fillStyle='#242432';g.fillRect(0,0,extent,extent);
  for(let y=0;y<extent;y+=48) for(let x=0;x<extent;x+=48){
    const dark=Math.abs(x+24-extent/2)>383;
    const grey=Math.round((dark?54:78)+rand()*15);
    g.fillStyle='rgb('+grey+','+(grey+1)+','+(grey+9)+')';
    g.fillRect(x+1,y+1,47,47);
    g.strokeStyle='#c2b79a44';g.lineWidth=1;
    g.beginPath();g.moveTo(x+2,y+47);g.lineTo(x+2,y+2);g.lineTo(x+47,y+2);g.stroke();
    if(rand()<.43){
      g.strokeStyle='#0a0a182e';
      g.beginPath();g.moveTo(x+rand()*48,y);
      for(let j=1;j<=6;j++)g.lineTo(x+18+rand()*15,y+j*8);
      g.stroke();
    }
  }
  for(const d of [15,22,166,175,185]){
    g.strokeStyle=d===175?'#17192a':'#b89c6e99';
    g.lineWidth=d===175?11:2;
    g.strokeRect(d,d,extent-d*2,extent-d*2);
  }
  for(const x of [431,440,712,721]){
    g.fillStyle='#b4986b95'; g.fillRect(x,0,2,extent);
  }
  for(let i=0;i<4;i++){
    const shade=g.createLinearGradient(0,0,0,238);
    shade.addColorStop(0,'#030815db');shade.addColorStop(1,'#0c112200');
    g.fillStyle=shade;g.fillRect(0,0,extent,238);
    g.translate(extent,0);g.rotate(tau/4);
  }
  g.globalCompositeOperation='screen';
  for(let side=0;side<3;side++){
    for(let i=0;i<6;i++){
      if(side===0 && (i===2||i===3))continue;
      if(side===2 && i===5 || side===1 && i===0)continue;
      g.save();g.translate((i+.5)*192,43);
      g.transform(1,0,side===1?-.3:.3,1,0,0);
      g.globalAlpha=.29; g.filter='blur(5px)';
      g.drawImage(stainedGlass(false),-68,0,136,208);g.restore();
    }
    g.translate(extent,0);g.rotate(tau/4);
    if(side===1){g.translate(extent,0);g.rotate(tau/4);}
  }
  g.globalAlpha=.24;g.filter='blur(7px)';
  g.drawImage(stainedGlass(true),425,52,300,248);
  g.restore();

  // The brass planisphere is centered on the saved arrival point.
  halo(0,0,410,'#dabb8266');
  circle(222,'#292438',7,'#151c2bbf');
  for(const radius of [49,56,110,156,182,193,213,220]){
    circle(radius,radius===213?'#9c7d52':'#c6a567',radius===213?6:1.75);
  }
  for(let i=0;i<144;i++){
    g.rotate(tau/144);
    g.fillStyle=i%6?'#ccad7c88':gold;
    g.fillRect(-.85,194,1.7,i%6?6:14);
    if(i%12===0){
      star(0,187,8,gold);
      g.beginPath();g.moveTo(0,56);g.lineTo(0,181);g.strokeStyle='#dac18e66';g.lineWidth=1;g.stroke();
      let x=-5,y=63;
      for(let j=0;j<5;j++){
        const nx=(rand()-.5)*43,ny=y+17+rand()*6;
        g.beginPath();g.moveTo(x,y);g.lineTo(nx,ny);g.strokeStyle='#dfc895a8';g.stroke();
        halo(nx,ny,10,'#7ecbff99');star(nx,ny,3+rand()*3,'#fffae4');x=nx;y=ny;
      }
    }
  }
  for(let i=0;i<16;i++){
    g.rotate(tau/16);
    for(const s of [-1,1]){
      g.beginPath();g.moveTo(0,8);g.lineTo(s*7,22);g.lineTo(0,i%2?34:i%4?49:72);
      g.fillStyle=s<0?'#ead4a2':'#866136';g.fill();
    }
  }
  circle(12,gold,2,ink);star(0,0,10,'#fff2c8');
  const pixels=g.getImageData(0,0,size,size);
  for(let i=0;i<pixels.data.length;i+=4){
    const grain=(rand()-.5)*14;
    for(let j=0;j<3;j++)pixels.data[i+j]+=grain;
  }
  g.putImageData(pixels,0,0);
  // Canvas shows the same windows around the perimeter. The 3D floor samples
  // only the nave, leaving the raised walls to the cathedral model.
  g.save();
  g.translate(border-center,border-center);
  for(let side=0;side<4;side++){
    for(let i=0;i<6;i++){
      const x=192*i;
      g.fillStyle='#504c50'; g.fillRect(x,-15,192,15);
      g.fillStyle='#b49b77'; g.fillRect(x,-5,192,2);
      if(side===2) continue;
      g.fillStyle='#373544';g.fillRect(x,-124,192,109);
      g.fillStyle='#18182a';g.fillRect(x+32,-120,128,100);
      const rose=side===0&&(i===2||i===3);
      g.drawImage(stainedGlass(rose),x+49,-116,94,94);
      g.strokeStyle='#baa585'; g.lineWidth=3;
      g.beginPath();g.moveTo(x+44,-20);g.lineTo(x+44,-72);
      g.quadraticCurveTo(x+44,-100,x+96,-120);
      g.quadraticCurveTo(x+148,-100,x+148,-72);g.lineTo(x+148,-20);g.stroke();
      g.fillStyle='#817b78';g.fillRect(x+4,-125,16,115);
      g.fillStyle='#c2b499';g.fillRect(x+4,-23,16,10);
    }
    g.translate(extent,0);g.rotate(tau/4);
  }
  g.restore();

  for (const pr of props) {
    g.save();
    g.translate(pr.x-center, pr.y-center);
    const color = stationColors[pr.type] || pr.color;
    const radius = deviceRadius(pr.type);
    halo(0,0,radius*1.8,'#080718dd');
    circle(radius+4,gold+'99');
    circle(radius,gold,1.5,'#141726bd');
    circle(radius-5,color,1);
    halo(0,0,radius,color+'55');
    for (let i = 0; i < 4; i++) {
      g.rotate(tau/4);
      star(radius,0,7,'#fff0c7');
    }
    g.restore();
  }
  return chart;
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
  expedition_camp: 'camp', realm_altar: 'altar', outlaw_fixer: 'outlaw', brazier: 'brazier'
};
let stone;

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
  const radius = type === 'map_device' ? 45 : type === 'brazier' ? 14 : 32;
  group.add(carvedPlinth(radius));
  if (type === 'navali') {
    ring(12,radius-4,1.3,gold);
    return { model: buildNavali(group) };
  }
  // The figure arrives as soon as its sculpture is decoded.
  loadSculpture('st_' + sculpts[type]).then(model => {
    if (!model) return;
    const mesh = new THREE.InstancedMesh(model.lods[0],stone ??= figureMaterial(),1);
    mesh.setMatrixAt(0,new THREE.Matrix4());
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
