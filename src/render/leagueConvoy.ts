import { tau } from './leagueGeometry';
import { hardware, steel, iron, black, bronze } from './leagueHardware';

const armor=0x394765, trim=0x64789a, glass=0x132442, rubber=0x20202a;

function wheel() {
  const k=hardware();
  k.pin(rubber,[-5,0,0],[5,0,0],11.7,11.7,false,32);
  for(const s of [-1,1]) {
    const x=5*s;
    k.part(new THREE.TorusGeometry(9.4,2.1,10,32).rotateY(Math.PI/2).translate(x,0,0),rubber);
    for(const [r,d,c] of [[8,6,iron],[6.7,7,steel],[5.3,7.4,black],[3.3,8,trim]]) {
      k.pin(c,[x,0,0],[s*d,0,0],r,r,false,24);
    }
    for(let i=0;i<8;i++) k.stud(steel,[7.7*s,4.2*Math.cos(i*tau/8),4.2*Math.sin(i*tau/8)],.72);
    for(let i=0;i<16;i++) {
      const a=i*tau/16;
      k.part(new THREE.BoxGeometry(5.8,1.9,3.8).rotateY(s*.33).translate(2.7*s,11.9,0).rotateX(a),0x302e32);
    }
  }
  return k.finish(.2);
}

export function buildTruck() {
  const k=hardware();
  // Side profiles are drawn in longitudinal/vertical coordinates and extruded across the axle.
  function profile(outline:number[][], width:number, c:number, x=0, bevel=1) {
    const shape=new THREE.Shape(outline.map(([z,y])=>new THREE.Vector2(z,y)));
    const geo=new THREE.ExtrudeGeometry(shape,{depth:width,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2});
    k.part(geo.translate(0,0,-width/2).rotateY(-Math.PI/2).translate(x,0,0),c);
  }
  k.box(black,[0,18,0],[39,13,91],3);
  k.box(armor,[0,39,-18],[47,40,58],4);
  k.box(iron,[0,59,-18],[36,2,47],1);
  for(let i=-5;i<=5;i++) k.box(trim,[0,60,-18+i*4],[32,1,2.4],.35);
  for(const z of [-40,5]) k.box(steel,[0,59,z],[42,2,3],.65);
  profile([[10,19],[10,56],[28,56],[40,50],[47,34],[51,30],[51,19]],44,armor,0,2);
  // Match the glass plane to the slope of the cab, just outside the bevel.
  const windshield = (width:number, depth:number, c:number, x=0, angle=0) => {
    const pane = new THREE.BoxGeometry(width,16,.4).rotateZ(angle).translate(x,0,depth);
    k.part(pane.rotateX(-Math.atan2(7,16)).translate(0,42,43.5),c);
  };
  windshield(40,2.1,black);
  windshield(37,2.6,glass);
  windshield(3,3.2,0x405987,-10,-.32);
  windshield(.8,3.2,0x5979a0,-6,-.32);
  profile([[13,56],[28,56],[40,50],[37,54],[30,58],[17,58]],42,trim);
  k.box(iron,[0,59,23],[27,2,15],1);
  k.box(armor,[0,60,23],[23,1,12],.45);
  k.box(steel,[0,33,46],[42,3,7],1);
  k.box(black,[0,26,51],[24,11,4],1.7);
  for(let i=0;i<3;i++) k.box(steel,[0,23+i*3,53],[20,1,1]);
  k.box(trim,[0,18,51],[50,6,8],2);
  k.pin(black,[-10,16,56],[10,16,56],4.6);
  for(let i=-3;i<=3;i++) k.pin(steel,[i*2-1,16,56],[i*2+.6,16,56],4.75);
  for(const s of [-1,1]) {
    const x=s*24;
    profile([[14,35],[14,50],[32,50],[40,35]],1,glass,x,.35);
    profile([[19,35],[26,50],[29,50],[22,35]],.4,0x405987,x+s,.1);
    profile([[-42,30],[-42,49],[-38,53],[0,53],[5,47],[5,31],[0,27],[-38,27]],1,trim,x,.6);
    profile([[-40,32],[-40,48],[-35,51],[-2,51],[3,46],[3,33],[-1,29],[-36,29]],1,armor,x+s,.4);
    for(const z of [-41,6,11]) k.box(steel,[x,42,z],[3,30,3],.8);
    for(const z of [-36,0]) for(const y of [33,47]) k.stud(steel,[x+s*2,y,z],1.2);
    k.box(black,[x+s*2,43,-17],[1.6,2,27],.3);
    k.box(iron,[x+s*3,23,-18],[9,6,51],1.5);
    profile([[18,25],[24,30],[43,30],[49,23],[44,23],[40,26],[25,26]],8,trim,x+s*2);
    k.pin(trim,[x,38,31],[s*30,40,34],1.4);
    k.box(steel,[s*30,42,34],[4,9,6],1.2);
    k.box(black,[s*13,54,38],[12,5,6],1);
    k.box(0x398bff,[s*13,55,40],[9,3,4],.7,0,true);
    k.box(0xd0ffff,[s*13,56,41],[7,1.8,2],.4,0,true);
    k.box(iron,[s*17,26,51],[12,7,4],1.4);
    k.box(0xff2140,[s*17,26,53],[9,4,2],.55,0,true);
    k.box(0xffdfd1,[s*17,26,54],[6,1.6,1],.25,0,true);
    k.ring(steel,[s*17,15,55],2.7,3.7,1);
    k.box(iron,[s*10,39,-47],[19,31,2],.8);
    k.box(steel,[s*11,39,-49],[1.8,29,2],.4);
    k.box(0xff2940,[s*18,24,-48],[7,3,3],.5,0,true);
  }
  k.pin(iron,[-19,55,16],[-20,75,14],.65,.3);
  k.stud(bronze,[-20,75,14],1);
  const model=k.finish(.5), tire=wheel(), axles=new THREE.Group();
  axles.name='wheels';
  for(const x of [-27,27]) for(const z of [-33,-5,33]) {
    const copy=tire.clone();
    copy.position.set(x,13,z);
    axles.add(copy);
  }
  model.add(axles);
  return model;
}

export function poseTruck(model, convoy) {
  const segment=convoy.segIdx ?? 0;
  const from=convoy.pts?.[segment], to=convoy.pts?.[segment+1];
  model.rotation.y=convoy.state !== 'dormant' && from && to
    ? Math.atan2(to.x-from.x,to.y-from.y) : -.72;
  let distance=0;
  for(let i=0;i<=segment && convoy.pts?.[i+1];i++) {
    const a=convoy.pts[i], b=convoy.pts[i+1];
    distance+=Math.hypot(b.x-a.x,b.y-a.y)*(i===segment ? convoy.segT || 0 : 1);
  }
  for(const tire of model.getObjectByName('wheels').children) tire.rotation.x=distance/(13*model.scale.x);
}

export function buildVaultCase() {
  const k=hardware();
  k.box(armor,[0,13,0],[42,26,30],3);
  k.box(iron,[0,20,0],[43,3,31],1);
  for (const x of [-15,15]) {
    k.box(steel,[x,13,0],[4,28,32],1.4);
    k.box(black,[x,20,17],[6,9,2],.6);
  }
  k.box(black,[0,26,0],[20,2,11],.8);
  k.box(0xfacc15,[0,27,0],[12,1,3],0,0,true);
  k.box(0x57b8ff,[0,18,16],[9,2,1],0,0,true);
  const model=k.finish(.54);
  model.rotation.y=-.35;
  return model;
}
