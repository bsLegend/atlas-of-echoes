import type { LeagueArt } from './leagueArt';

const pi = Math.PI;
const tau = 2 * pi;
const iron = 0x41465a, ink = 0x161526, edge = 0x9796aa, gold = 0xd7a254;
const bone = 0xffe6c1, violet = 0x734395, obsidian = 0x352445;
type Point = [number, number, number];

// Bake each kit into vertex-colored triangles once. Instances share geometry and
// materials, with a second draw for luminous details that ignore scene lighting.
function sculpt() {
  const batches = [0, 1].map(() => ({ positions: [] as number[], colors: [] as number[] }));
  function add(geo, color: number, x: number, y: number, z: number, glow = false) {
    const { positions, colors } = batches[Number(glow)];
    const rgb = new THREE.Color(color);
    const p = geo.attributes.position;
    for (let i = 0; i < (geo.index?.count ?? p.count); i++) {
      const j = geo.index ? geo.index.getX(i) : i;
      positions.push(x + p.getX(j), y + p.getY(j), z + p.getZ(j));
      colors.push(rgb.r, rgb.g, rgb.b);
    }
    geo.dispose();
  }
  function box(c: number, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0, glow = false) {
    add(new THREE.BoxGeometry(w,h,d).rotateY(yaw), c,x,y,z,glow);
  }
  function gem(c: number, x: number, y: number, z: number, w: number, h: number, d: number, glow = false) {
    add(new THREE.OctahedronGeometry(1).scale(w,h,d), c,x,y,z,glow);
  }
  function orb(c: number, x: number, y: number, z: number, w: number, h = w, d = w, glow = false) {
    add(new THREE.IcosahedronGeometry(1,1).scale(w,h,d), c,x,y,z,glow);
  }
  function drum(c: number, y: number, top: number, bottom: number, h: number, x = 0, z = 0, n = 12, glow = false) {
    add(new THREE.CylinderGeometry(top,bottom,h,n), c,x,y,z,glow);
  }
  function rod(c: number, a: Point, b: Point, r: number, end = r, glow = false) {
    const v = new THREE.Vector3(...a), u = new THREE.Vector3(...b);
    const geo = new THREE.CylinderGeometry(end,r,u.distanceTo(v),7);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),u.sub(v).normalize()));
    add(geo,c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,glow);
  }
  function arc(c: number, points: Point[], width: number, glow = false) {
    const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    add(new THREE.TubeGeometry(path,points.length * 3,width,6),c,0,0,0,glow);
  }
  function hoop(c: number, x: number, y: number, z: number, w: number, h: number, r: number, flat = false, glow = false) {
    const geo = new THREE.TorusGeometry(w,r,6,36).scale(1,h/w,1);
    if (flat) geo.rotateX(pi/2);
    add(geo,c,x,y,z,glow);
  }
  function plate(c: number, outline: number[][], z: number, depth: number, bevel = 1) {
    const shape = new THREE.Shape(outline.map(([x,y]) => new THREE.Vector2(x,y)));
    add(new THREE.ExtrudeGeometry(shape,{depth,bevelSegments:1,bevelSize:bevel,bevelThickness:bevel}),c,0,0,z);
  }
  function skull(x: number, y: number, z: number, s: number, c = bone) {
    orb(c,x,y,z,s,s,s*.8);
    box(c,x,y-s*.72,z+s*.24,s*1.14,s*.85,s);
    for (const side of [-1,1]) {
      orb(ink,x+side*s*.4,y,z+s*.66,s*.32,s*.32,s*.2);
      box(ink,x+side*s*.2,y-s*.93,z+s*.77,s*.1,s*.45,s*.15);
    }
  }
  function finish() {
    const group = new THREE.Group();
    batches.forEach(({positions,colors}, i) => {
      if (!positions.length) return;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
      geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
      geo.computeVertexNormals();
      const material = i
        ? new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false})
        : new THREE.MeshStandardMaterial({vertexColors:true,roughness:.58,metalness:.08,emissive:0x100b1b});
      if (!i) material.color.setScalar(1.7);
      const mesh = new THREE.Mesh(geo,material);
      mesh.castShadow = mesh.receiveShadow = !i;
      group.add(mesh);
    });
    return group;
  }
  return {add,box,gem,orb,drum,rod,arc,hoop,plate,skull,finish};
}
type Kit = ReturnType<typeof sculpt>;

function rift({drum,gem,hoop}: Kit) {
  drum(obsidian,3,33,39,6);
  hoop(0xd968ff,0,6,0,30,30,1.5,true,true);
  for (let i=0;i<10;i++) {
    const a = i*tau/10, x = 32*Math.sin(a), z = 32*Math.cos(a);
    const h = 8 + (i%3)*5;
    gem(i%2 ? violet : obsidian,x,9,z,8,h,7);
    gem(0xdc88ff,x,11,z,3,h,3,true);
  }
}

function breach(k: Kit) {
  rift(k);
  const {rod,orb,hoop,arc} = k;
  const stone = 0x887599;
  rod(stone,[0,4,0],[0,42,0],14,18);
  orb(stone,0,46,0,25,24,12);
  for (let i=0;i<4;i++) {
    const x = (i-1.5)*12, y = [74,88,92,84][i];
    const a: Point = [x,55,0], b: Point = [x*1.35,y-9,-3], c: Point = [x*1.32,y,9];
    rod(stone,a,b,6.6,5.6);
    orb(obsidian,...b,6);
    rod(stone,b,c,5.7,4.4);
    orb(stone,...c,4.6);
    rod(violet,[x*.67,17,-10],[x,55,-9],2,4);
  }
  rod(stone,[17,35,3],[30,50,12],9,7);
  rod(stone,[30,50,12],[23,62,18],7,5);
  orb(stone,23,62,18,5);
  for (let i=0;i<7;i++) {
    const a=i*tau/7, x=Math.cos(a), y=Math.sin(a);
    arc(0xc35aff,[[0,46,13],[12*x,46+12*y,11],[16*x+4*y,46+16*y,9],[22*x,46+23*y,6]],1.2,true);
  }
  hoop(0xfaa1ff,0,46,13,10,10,2,false,true);
  orb(0x190029,0,46,14,8,8,6);
}

function abyss({box,rod,skull,drum}: Kit) {
  const brass=0xc4ac7d, green=0x5eff56;
  box(iron,0,22,0,58,32,58);
  for (const y of [6,33,41]) box(brass,0,y,0,64,3,64);
  box(ink,0,37,0,65,6,65);
  box(green,0,9,0,61,6,61,0,true);
  for (const side of [-1,1]) {
    for (const x of [-26,-15,15,26]) {
      box(brass,x,22,side*30,4,34,4);
      box(brass,side*30,22,x,4,34,4);
      box(green,x,25,side*32,2,6,2,0,true);
    }
    for (const z of [-29,29]) rod(brass,[0,44,0],[29*side,44,z],2.7);
    skull(0,24,side*31,8,brass);
  }
  for (const s of [-1,1]) {
    box(iron,s*29,43,0,4,3,63);
    box(iron,0,43,s*29,63,3,4);
    for (const x of [-25,-12,12,25]) drum(brass,46,1.7,2,3,x,s*28,6);
  }
  drum(brass,45,15,16,5);
  drum(ink,48,13,13,2);
  skull(0,53,2,9,brass);
}

function ritual({drum,box,rod,skull,gem,hoop}: Kit) {
  drum(0x4e3738,4,43,47,8,0,0,20);
  drum(0x875546,9,35,38,4,0,0,20);
  hoop(0xff492b,0,11,0,31,31,1,true,true);
  box(0x562626,0,35,-25,19,51,13);
  skull(0,63,-22,13);
  for (const s of [-1,1]) {
    rod(bone,[s*8,63,-22],[s*19,71,-23],5,3);
    rod(bone,[s*19,71,-23],[s*17,82,-23],3,0);
    for (const z of [-18,20]) {
      const x = s*32;
      drum(0x602924,19,3,5,28,x,z);
      skull(x,34,z,5);
    }
    for (let i=0;i<4;i++) rod(0xcb8560,[0,22+i*7,-17],[s*12,28+i*7,-17],2,1);
  }
  drum(iron,18,8,13,15,0,6);
  drum(0x913521,30,17,9,11,0,6);
  hoop(gold,0,36,6,16,16,2,true);
  drum(0xff4016,36,15,14,2,0,6,16,true);
  for (let i=-1;i<=1;i++) gem(0xff5414,i*6,42,6,7,i ? 12 : 21,7,true);
  gem(0xffea65,0,43,12,5,14,4,true);
}

function legion(k: Kit) {
  rift(k);
  const {drum,rod,gem,box} = k;
  for (const y of [12,22]) box(gold,0,y,0,39,3,39);
  box(iron,0,17,0,37,8,37);
  drum(0x9c46ca,52,19,23,58,0,0,4);
  drum(0xc368ff,92,0,19,22,0,0,4);
  for (let i=0;i<4;i++) {
    const x=Math.sin(pi*i/2), z=Math.cos(pi*i/2);
    rod(0xe28fff,[23*x,23,23*z],[19*x,81,19*z],1,1,true);
    rod(0xf5c1ff,[19*x,81,19*z],[0,103,0],1,0,true);
    gem(0xc36aef,x*29,40+i*7,z*29,4,10,4);
  }
  for (const x of [-1,1]) for (let y=32;y<80;y+=13) {
    const d = 13-(y-32)*.035;
    rod(0xffc7ff,[x*(d-2),y,d+2],[x*(d+2),y+5,d-2],1,1,true);
    rod(0xffc7ff,[x*(d+2),y+5,d-2],[x*(d-1),y+9,d+1],1,1,true);
  }
}

function afterlight({plate,box,gem,orb,hoop,drum,rod}: Kit) {
  const shape=[[-12,0],[-23,67],[-13,86],[13,86],[23,67],[12,0],[0,-6]];
  plate(gold,shape,-11,21,2);
  plate(0xfff8dd,shape.map(([x,y])=>[x*.88,40+(y-40)*.91]),11,2);
  box(gold,0,48,15,4,64,3);
  box(gold,0,62,15,33,4,3);
  gem(0xffffb9,0,62,18,6,9,4,true);
  hoop(gold,0,62,17,11,11,1.4);
  for (const s of [-1,1]) {
    rod(gold,[s*8,6,15],[s*19,65,15],1.3);
    rod(gold,[s*19,65,15],[s*11,80,15],1.3);
  }
  for (const s of [-1,1]) {
    rod(gold,[s*10,3,-13],[s*19,67,-13],1.6);
    for (const z of [-14,16]) {
      const x=s*34, y=z>0?36:62;
      hoop(0xaff7ff,x,y+7,z-2,8,8,1,false,true);
      orb(0xcaeeff,x,y,z,5,7,5,true);
      drum(0xa6c8db,y-20,5,9,27,x,z,7);
      gem(0xd0ffff,x,y-33,z,6,12,5,true);
      rod(0xcef9ff,[x,y-8,z],[s*20,y-12,z*.5],3,1);
    }
  }
}

function overrealm(k: Kit) {
  const {hoop,orb,arc,rod,gem,drum} = k;
  drum(obsidian,3,39,42,6);
  hoop(0xe067ff,0,7,0,35,35,1.5,true,true);
  orb(0x471552,0,47,0,30,32,14);
  for (let i=0;i<15;i++) {
    const a=i*tau/15;
    const point = (r:number,b:number,z:number): Point => [r*Math.cos(b),47+r*Math.sin(b),z];
    const end=point(43+i%3*3,a+.62,6*Math.cos(i));
    const bend=point(38,a+.27,10);
    const path: Point[]=[point(10,a-.6,14),point(24,a,12),point(32,a-.1,6),bend];
    arc(i%2 ? 0x733882 : 0x512b67,path,4);
    rod(obsidian,bend,end,4,0);
    arc(0xc63bfa,path.map(([x,y,z])=>[x,y,z+3.8]),.85,true);
    gem(0x883bba,end[0],end[1],end[2],2,5,2);
  }
  for (let i=-2;i<=2;i++) {
    const y=43+i*7, w=19-Math.abs(i)*3;
    arc(0xb875a5,[[-w,y+7,15],[0,y,20],[w,y+7,15]],2);
  }
  gem(0xffc9ff,0,47,22,5,15,5,true);
  for (let i=0;i<8;i++) {
    const a=i*pi/4, x=25*Math.sin(a), z=25*Math.cos(a);
    arc(violet,[[0,38,0],[x,30,z],[x*.8,14,z*.8],[x*1.35,7,z*1.35]],3);
  }
}

function expedition({box,rod,drum,arc,plate}: Kit) {
  const wood=0x9a5934;
  drum(0x593e32,2,43,46,4);
  rod(wood,[0,3,-15],[0,85,-15],2);
  rod(gold,[-21,76,-14],[21,76,-14],1.8);
  plate(0xae3421,[[-15,74],[-15,37],[0,29],[15,37],[15,74]],-14,1);
  for (const s of [-1,1]) {
    rod(gold,[s*9,44,-11],[-s*9,64,-11],1.5);
    rod(gold,[s*6,65,-11],[s*12,60,-11],2);
    rod(wood,[s*25,5,-12],[s*35,45,-12],1.5);
    box(edge,s*35,44,-12,14,4,5);
  }
  box(wood,-19,16,14,24,24,23);
  for (const y of [6,27]) box(gold,-19,y,14,27,3,25);
  drum(gold,36,3,4,16,-19,14);
  box(wood,-19,44,14,25,5,5);
  box(wood,23,14,5,27,20,23);
  for (const x of [14,32]) box(iron,x,14,5,3,22,25);
  box(gold,23,17,17,6,7,3);
  arc(0xbf4630,[[-19,15,26],[-12,6,34],[10,5,30],[7,6,11],[15,12,7]],1.8);
}

function delirium({orb,hoop,gem,arc,rod}: Kit) {
  orb(0xabc8e5,0,48,0,25,38,6);
  for (const [w,r,c] of [[26,3,iron],[29,2,edge],[24,1,0xd7faff]]) {
    hoop(c,0,48,1,w,w*1.48,r,false,r===1);
  }
  for (let i=0;i<12;i++) {
    const a=i*tau/12;
    gem(edge,31*Math.cos(a),48+44*Math.sin(a),1,5,7,5);
  }
  hoop(0xccf3ff,0,48,3,23,36,1,false,true);
  for (const s of [-1,1]) {
    rod(0xe4f6ff,[s*18,48,5],[s*9,70,6],1.3,1.3,true);
    rod(0x859cc2,[s*15,43,6],[s*8,59,7],1,1,true);
  }
  const crack: Point[]=[[10,80,4],[-3,62,7],[6,55,7],[-7,39,7],[0,31,6],[-9,15,4]];
  for(let i=1;i<crack.length;i++) rod(ink,crack[i-1],crack[i],1.6);
  rod(ink,[6,55,7],[20,66,5],1);
  rod(ink,[-7,39,7],[-21,43,5],1);
  for (const s of [-1,1]) {
    for (const z of [-1,1]) {
      arc(iron,[[s*26,47,0],[s*23,22,z*5],[s*16,10,z*13],[s*36,4,z*22]],4);
    }
    arc(0xadbdca,[[s*23,6,4],[s*40,24,0],[s*35,39,-4],[s*40,55,-8]],1.5);
    rod(0xccefff,[s*18,53,5],[s*12,74,5],1,1,true);
  }
}

function outlaw({box,rod,add}: Kit) {
  const armor=0x42587e, trim=0x758bad, glass=0x244580;
  box(ink,0,16,0,39,10,89);
  box(armor,0,34,-16,44,36,57);
  box(trim,0,53,-16,42,3,55);
  box(armor,0,25,29,44,17,33);
  box(armor,0,39,25,41,20,26);
  box(iron,0,50,24,43,4,29);
  box(armor,0,53,24,35,3,23);
  box(iron,0,55,-16,34,2,47);
  for (let x=-12;x<=12;x+=6) box(trim,x,57,-16,2,2,44);
  for (const z of [-38,6]) box(armor,0,57,z,39,3,4);
  box(armor,0,34,42,37,3,7);
  box(trim,0,41,40,2,14,2);
  box(glass,0,40,39,37,13,2);
  box(iron,0,20,46,47,6,6);
  for (let i=0;i<3;i++) box(ink,0,25+i*3,46,22,2,2);
  for (const s of [-1,1]) {
    box(glass,s*21,40,25,2,13,20);
    box(0x78cdff,s*13,52,37,10,3,5,0,true);
    box(0xff3030,s*17,35,45,6,3,3,0,true);
    box(trim,s*24,42,32,5,6,4);
    box(iron,s*24,20,-18,9,5,47);
    box(0xffefe0,s*17,29,46,8,4,2,0,true);
    box(0xff3535,s*17,24,-45,6,5,2,0,true);
    box(iron,s*10,34,-45,19,30,2);
    box(trim,s*12,34,-47,2,28,2);
    for (const z of [-40,-16,8]) box(trim,s*22,36,z,3,31,3);
    for (const y of [29,45]) box(iron,s*23,y,-16,2,3,53);
    for (const z of [-30,-6,30]) {
      const x=s*25;
      add(new THREE.CylinderGeometry(12,12,11,14).rotateZ(pi/2),ink,x,11,z);
      rod(trim,[x,11,z],[s*31,11,z],6);
      rod(iron,[x,11,z],[s*32,11,z],3);
    }
  }
}

const builders = {breach,abyss,ritual,legion,afterlight,overrealm,expedition,delirium,outlaw};

export function buildLeagueModel(id: LeagueArt) {
  const kit = sculpt();
  builders[id](kit);
  const model = kit.finish();
  model.rotation.order = 'YXZ';
  if (['breach','afterlight','delirium','overrealm'].includes(id)) model.rotation.x = -.36;
  if (id === 'abyss' || id === 'expedition') model.rotation.y = .48;
  return model;
}
