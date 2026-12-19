import { tau, type Point } from './leagueGeometry';
import { hardware, bronze, gold, steel, iron, black, type Hardware } from './leagueHardware';

const wood=0x9d5a31, red=0x972d20, cyan=0x7deaff;

function coffer(k: Hardware, x: number, y: number, z: number, s: number, war=false) {
  const panel=war ? 0x45264c : wood, trim=war ? gold : steel;
  const p=(a:number,b:number,c:number):Point=>[x+a*s,y+b*s,z+c*s];
  k.box(black,p(0,12,0),[40*s,23*s,29*s],s);
  for(let i=0;i<4;i++) k.box(panel,p(0,4+i*5,0),[41*s,4.7*s,30*s],s*.4);
  k.box(trim,p(0,21,0),[43*s,2*s,32*s],s*.6);
  k.box(panel,p(0,26,0),[42*s,10*s,30*s],3*s);
  for (const sign of [-1,1]) {
    const a=sign*15;
    k.box(trim,p(a,16,0),[4*s,32*s,32*s],1.5*s);
    for(const h of [4,17,26]) k.stud(black,p(a,h,16),s);
    k.box(trim,p(0,3,sign*15),[42*s,3*s,2*s],.6*s);
    if(war) {
      k.pin(gold,p(0,23,17),p(a,11,17),1.2*s);
      k.shard(0xde80ff,p(a,32,0),[3*s,6*s,3*s],0,true);
    }
  }
  k.box(trim,p(0,20,16),[8*s,10*s,3*s],s);
  k.box(black,p(0,19,18),[2*s,4*s,1*s]);
  if(war) {
    k.shard(0xdf91ff,p(0,20,20),[3*s,5*s,2*s],0,true);
    k.skull(p(0,32,0),6*s,-Math.PI/2,bronze,0xf099ff);
  }
}

export function buildChest(war: boolean) {
  const k=hardware();
  coffer(k,0,0,0,1,war);
  const model=k.finish(.45);
  model.rotation.y=.39;
  return model;
}

function banner(k: Hardware) {
  k.pin(wood,[0,0,-15],[0,85,-15],1.55);
  k.pin(steel,[0,82,-15],[0,94,-15],3,0);
  k.pin(wood,[-22,78,-15],[22,78,-15],1.5);
  for(const s of [-1,1]) {
    k.pin(gold,[s*18,78,-15],[s*25,78,-15],2.7,0);
    k.strand(bronze,[[s*18,78,-15],[s*8,79,-15],[0,84,-15]],.45);
  }
  const shape=new THREE.Shape();
  shape.moveTo(-16,77);
  shape.quadraticCurveTo(0,71,16,77);
  shape.lineTo(16,36);
  shape.lineTo(10,40);
  shape.lineTo(0,30);
  shape.lineTo(-10,40);
  shape.lineTo(-16,36);
  shape.closePath();
  k.part(new THREE.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false}).translate(0,0,-14),red);
  for(const s of [-1,1]) {
    k.pin(gold,[s*15,38,-12],[s*15,77,-12],.8);
    k.pin(gold,[s*15,38,-12],[s*10,41,-12],.8);
    k.pin(gold,[s*10,41,-12],[0,31,-12],.8);
    k.pin(gold,[s*10,64,-11],[-s*9,45,-11],1.15);
    k.pin(gold,[s*7,67,-11],[s*13,61,-11],1.2);
    k.shard(gold,[s*9,45,-11],[3.3,5,1.3],s*.75);
    k.pin(bronze,[s*11,73,-15],[s*11,79,-15],1.2);
  }
}

export function buildExpedition() {
  const k=hardware();
  k.pin(0x59402b,[0,0,0],[0,3,0],50,47,false,14);
  banner(k);
  coffer(k,30,3,1,.69);
  // Detonator, brass plunger and a separate spool of copper cable.
  k.box(0x9b692e,[-21,16,14],[25,25,24],1.6);
  for(const y of [5,28]) {
    k.box(bronze,[-21,y,14],[28,3,27],.8);
    for(const x of [-31,-11]) for(const z of [4,24]) k.stud(gold,[x,y+1.6,z],1.3);
  }
  for(const x of [-33,-9]) for(const z of [3,25]) k.pin(bronze,[x,6,z],[x,27,z],1.3);
  for(const x of [-30,-12]) for(const y of [10,23]) k.stud(gold,[x,y,26],1.3);
  k.pin(iron,[-21,29,14],[-21,30,14],6);
  k.pin(gold,[-21,29,14],[-21,34,14],5,4);
  k.pin(steel,[-21,34,14],[-21,48,14],1.7);
  k.pin(wood,[-36,48,14],[-6,48,14],2.6);
  k.pin(gold,[-25,48,14],[-17,48,14],3.1);
  k.pin(bronze,[-14,16,26],[-14,16,29],3);
  for(const y of [5,29]) k.pin(bronze,[-20,y-2,-14],[-20,y,-14],10,10);
  k.pin(iron,[-20,29,-14],[-20,30,-14],6);
  k.pin(bronze,[-20,30,-14],[-20,31,-14],3);
  for(let i=0;i<10;i++) k.part(new THREE.TorusGeometry(7.7,1.2,6,24).rotateX(Math.PI/2)
    .translate(-20,6+i*2.35,-14),0xbb5935);
  k.strand(0xad351f,[[-14,16,29],[-10,4,36],[6,4,33],[14,4,24],[4,4,22],[1,4,30],[10,4,8],[-12,5,-11]],1.2);
  // Leaning shovel and a pick laid across the front of the camp.
  k.pin(wood,[7,10,9],[14,51,-1],1.6);
  k.ring(steel,[14,54,-1],5,4,1.2);
  k.box(steel,[7,10,10],[11,12,3],1);
  k.shard(steel,[7,6,10],[6,5,1.4]);
  k.pin(wood,[10,5,41],[37,5,20],1.6);
  k.strand(steel,[[23,4,16],[34,6,22],[39,4,33]],[0,3,.2]);
  const model=k.finish(.28);
  model.rotation.y=-.32;
  return model;
}

export function buildCharge() {
  const k=hardware();
  for(let i=0;i<8;i++) {
    const a=i*tau/8,x=8*Math.sin(a),z=8*Math.cos(a);
    k.pin(0xc5301e,[x,0,z],[x,24,z],3.4);
    k.pin(0xfba254,[x,24,z],[x,25,z],3);
  }
  for(const y of [6,17]) k.pin(iron,[0,y,0],[0,y+3,0],11.8);
  k.pin(bronze,[0,0,0],[0,27,0],5);
  k.strand(black,[[0,26,0],[2,34,0],[8,37,2],[13,33,6]],1.2);
  k.stud(0xffcd48,[13,33,6],3,true);
  return k.finish(.32);
}

export function buildRemnant() {
  const k=hardware();
  k.box(iron,[0,4,0],[30,8,22],2);
  k.box(0x515e6b,[0,23,0],[21,35,13],3);
  for(const s of [-1,1]) {
    k.pin(bronze,[s*10,5,6],[s*10,36,6],1.25);
    k.pin(cyan,[0,14,7],[s*6,22,7],.85,.85,true);
    k.pin(cyan,[s*6,22,7],[0,30,7],.85,.85,true);
    k.pin(gold,[s*10,34,5],[0,43,5],1.7);
  }
  k.shard(cyan,[0,39,0],[5,9,5],0,true);
  k.stud(cyan,[0,22,7],2,true);
  return k.finish(.24);
}

export function buildRunicMarker() {
  const k=hardware();
  k.pin(wood,[0,0,0],[0,27,0],2.6,2);
  k.pin(bronze,[0,13,0],[0,17,0],4);
  k.skull([0,24,0],8,-.4,0xe6d6ad,cyan);
  for(const s of [-1,1]) {
    k.strand(bronze,[[s*6,23,0],[s*11,29,0],[s*9,36,1]],[3.3,2,0]);
    k.pin(cyan,[0,17,3],[s*4,11,3],.65,.65,true);
  }
  return k.finish(.18);
}

export function buildBuriedFlag() {
  const k=hardware();
  k.pin(wood,[0,0,0],[0,34,0],1.3);
  k.stud(gold,[0,34,0],2.3);
  const shape=new THREE.Shape([new THREE.Vector2(0,32),new THREE.Vector2(18,26),new THREE.Vector2(0,19)]);
  k.part(new THREE.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false}),0xffffff,true);
  k.box(wood,[0,3,0],[18,6,14],2);
  return k.finish();
}
