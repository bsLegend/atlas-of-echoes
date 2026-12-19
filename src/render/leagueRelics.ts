import { tau, type Point } from './leagueGeometry';
import { hardware, bronze, gold, iron, black, ivory } from './leagueHardware';
import { abyssMouth, riftFloor, wisps } from './leagueEffects';

const green = 0x77ff48, brass = 0xa59c78;
const polar = (a: number, r: number, y: number): Point => [Math.sin(a)*r,y,Math.cos(a)*r];

// Hinged lids are separate batches, so an opened subrealm chest can keep the
// same geometry and materials as its closed counterpart.
export function buildAbyss() {
  const b=hardware(), lid=hardware();
  b.box(0x384043,[0,18,0],[61,34,61],3);
  b.box(green,[0,5,0],[63,7,63],1,0,true);
  b.box(black,[0,34,0],[62,3,62],1);
  b.box(brass,[0,33,0],[65,2.4,65],.7);
  for (let side=0;side<4;side++) {
    const a=side*tau/4;
    const edge=(x:number,y:number,d:number): Point =>
      [x*Math.cos(a)+d*Math.sin(a),y,d*Math.cos(a)-x*Math.sin(a)];
    for(const x of [-27,-15,0,15,27]) {
      b.box(iron,edge(x,20,30),[7,29,4],1,a);
      b.strand(x===0 ? bronze : brass,[edge(x,30,32),edge(x,22,32),edge(x,12,33),edge(x,1,39)],[2.2,1.4,1.9,3]);
      b.stud(brass,edge(x,29,33),2.6);
      b.stud(black,edge(x,29,35),1.1);
    }
    for (const x of [-21,21]) b.box(green,edge(x,14,30.5),[1.2,17,1],0,a,true);
    for (const y of [10,18,26]) b.stud(gold,edge(30,y,30),1.6);
  }
  b.skull([0,24,34],6,0,brass,green);
  // Local hinge axis is at the back edge of the lid.
  lid.box(0x555761,[0,5,32],[67,10,66],2);
  for(const s of [-1,1]) {
    for(let i=0;i<5;i++) lid.box(i%2 ? 0x50525b : 0x44464e,
      [s*15.5,10,8+i*12],[30,1.5,11.6],.55);
    for (const v of [-1,1]) {
      lid.pin(brass,[s*8,12,32+v*8],[s*29,12,32+v*29],1.85);
      for(const [x,z] of [[s*29,32+v*29],[s*30,32+v*13],[s*13,32+v*30]]) {
        lid.stud(brass,[x,12,z],2.7);
        lid.box(brass,[x,6,z],[5,11,5],1);
      }
    }
    for(const offset of [-13,13]) {
      lid.pin(brass,[s*10,12,32+offset*.45],[s*30,12,32+offset],1.3);
      lid.pin(brass,[offset*.45,12,32+s*10],[offset,12,32+s*30],1.3);
    }
  }
  lid.pin(brass,[0,11,32],[0,15,32],15,14,false,40);
  lid.pin(black,[0,15,32],[0,15.6,32],12,12,false,40);
  lid.skull([0,16,32],8,-Math.PI/2,brass,green);
  const model=b.finish(.42), top=lid.finish(.47);
  top.name='lid';
  top.position.set(0,35,-32);
  model.add(top);
  model.rotation.y=.6;
  return model;
}

export function buildAbyssPit() {
  const {part,pin,finish}=hardware();
  for (let i=0;i<22;i++) {
    const a=i*tau/22;
    const p=polar(a,41+4*Math.sin(i*2),3);
    part(new THREE.DodecahedronGeometry(1).scale(8,5+i%5,11).rotateY(a).translate(...p),
      i%3 ? 0x424440 : 0x313533);
    pin(green,polar(a,33,1),polar(a+.05,39,4),.65,1.5,true,5);
    const tip = polar(a-.08,54+9*Math.sin(7*i),.6);
    pin(0x172b1b,polar(a+.05,38,2),tip,2,.75);
    pin(0x172b1b,tip,polar(a+.01,65+9*Math.sin(7*i),.5),.75,.01);
  }
  const model=finish(.12);
  model.add(abyssMouth(),wisps(0x61ff3a,Array.from({length:8},(_,i)=>polar(i*tau/8,34,4)),27,33,14));
  return model;
}

export function buildClock() {
  const k=hardware();
  const cyan=0x70faff;
  for(const [r,z,c] of [[31,-5,bronze],[32,-2,gold],[30,1,iron],[28,3,brass],[26,5,0x10213a]]) {
    k.pin(c,[0,0,z],[0,0,z+2.9],r,r,false,56);
  }
  k.ring(gold,[0,0,7],29,29,1.8);
  k.ring(cyan,[0,0,8],25,25,.75,true);
  k.ring(bronze,[0,0,8],17,17,.6);
  for(let i=0;i<60;i++) {
    const a=tau*i/60, major=i%5===0;
    const dial=(r:number):Point=>[r*Math.sin(a),r*Math.cos(a),8.2];
    k.pin(major ? ivory : brass,dial(major?18:22),dial(24),major?1.05:.44,major?1.05:.44,major,6);
    if(i%15===0) k.stud(cyan,dial(15),1.9,true);
  }
  k.ring(gold,[0,38,0],10,10,2.1);
  for(const s of [-1,1]) k.pin(bronze,[s*18,23,0],[s*25,32,0],3.7,4.7);
  k.pin(gold,[0,31,0],[0,40,0],4.6,4.6);
  for(let i=-2;i<=2;i++) k.pin(bronze,[0,36+i*1.6,0],[0,36+i*1.6+.6,0],5);
  k.pin(gold,[0,0,8],[0,0,13],3.2);
  k.stud(cyan,[0,0,14],2.3,true);
  const face=k.finish(.52);
  face.rotation.x=-.57;
  for (const [name,length,c,z] of [['minute',21,cyan,11],['hour',14,gold,9.5]] as const) {
    const hand=hardware();
    hand.shard(c,[0,length*.4,z],[1.9,length*.6,1],0,true);
    hand.pin(c,[0,-6,z],[0,0,z],1,1,true);
    const obj=hand.finish();
    obj.name=name;
    face.add(obj);
  }
  const root=new THREE.Group();
  root.add(face,wisps(0x47d5ff,[[0,5,0]],43,33,14));
  return root;
}

export function animateClock(model,t:number) {
  model.children[0].position.y=35+3*Math.sin(3*t);
  model.getObjectByName('minute').rotation.z=t*2.7;
  model.getObjectByName('hour').rotation.z=t*.225+2;
}

export function buildRitual() {
  const k=hardware();
  const ember=0xff4c27, stone=0x654942;
  for(const [radius,y,count] of [[42,4,22],[29,8,18]]) {
    for(let i=0;i<count;i++) {
      const a=i*tau/count;
      k.box(i%3 ? stone : 0x826157,polar(a,radius,y),[tau*radius/count-.35,8,13],1,a);
      if(radius===29) {
        const r=polar(a,29,12.4);
        k.pin(ember,polar(a-.05,26,12.4),r,.45,.45,true,5);
        k.pin(ember,r,polar(a-.05,32,12.4),.45,.45,true,5);
      }
    }
  }
  k.pin(0x453533,[0,0,0],[0,11,0],37,25,false,40);
  for(const radius of [23,34]) k.part(new THREE.TorusGeometry(radius,.54,6,64).rotateX(-Math.PI/2).translate(0,12,0),ember,true);
  k.box(0x482828,[0,38,-28],[22,60,15],3);
  k.box(iron,[0,16,-28],[32,15,23],3);
  k.shard(0xaf4934,[0,40,-19],[5,24,4]);
  k.skull([0,71,-26],12,-.22);
  for(const s of [-1,1]) {
    k.strand(0xad4f35,[[s*9,13,-16],[s*13,29,-19],[s*9,58,-20]],[3.3,1.8,2]);
    for(const z of [-19,23]) {
      const x=s*34;
      k.box(stone,[x,6,z],[14,9,15],2);
      for(const dx of [-1,1]) k.strand(0x714531,[[x+dx*6,10,z+4],[x+dx*4,17,z+2],[x+dx*2,30,z+2]],[1.8,1.5,.7]);
    }
  }
  for(const s of [-1,1]) {
    k.strand(ivory,[[s*8,68,-26],[s*16,74,-26],[s*19,82,-23],[s*15,91,-19]],[5.3,4,2.6,0],false,14);
    for(let i=0;i<3;i++) {
      const y=34+i*11;
      k.strand(0xad8065,[[s*9,y,-26],[s*18,y+3,-26],[s*23,y+11,-27]],[5,3,0]);
      k.strand(0xdd9672,[[0,y+1,-16],[s*8,y+5,-18],[s*9,y+10,-20]],[1.4,2,0]);
    }
    for(const z of [-19,23]) {
      const x=s*34;
      k.pin(0x4c2b21,[x,7,z],[x,33,z],5.5,3);
      for(const dy of [27,30]) k.pin(bronze,[x,dy,z],[x,dy+1.6,z],4.4);
      k.skull([x,36,z],5.4,-.23);
      k.strand(0x85462c,[[x,28,z],[x*.65,24,z-5],[s*9,45,-28]],.85);
    }
    for(const z of [1,17]) k.pin(bronze,[s*10,11,z],[s*7,24,z],2.7,1.7);
  }
  k.pin(0x6f3a29,[0,20,9],[0,32,9],8,17,false,28);
  k.pin(bronze,[0,32,9],[0,35,9],17,17,false,28);
  k.pin(iron,[0,35,9],[0,35.6,9],16,16,false,32);
  k.pin(ember,[0,35.6,9],[0,36,9],13,12,true,32);
  const model=k.finish(.24);
  const flame=hardware();
  for(let i=0;i<7;i++) {
    const a=i*tau/7;
    flame.strand(i%2 ? 0xff4212 : 0xff9623,[[0,0,0],[7*Math.sin(a),6,7*Math.cos(a)],
      [5*Math.sin(a+1),11,4*Math.cos(a)],[9*Math.sin(a),16+5*Math.sin(i*7),0]],[4,4,2.5,0],true);
  }
  flame.shard(0xffed87,[0,8,0],[7,15,7],0,true);
  for(let i=0;i<9;i++) {
    const a=tau*i/9;
    flame.shard(0xffbc4d,polar(a,9,11+i%4*4),[.48,1.3,.48],.3,true);
  }
  const fire=flame.finish();
  fire.name='fire';
  fire.position.set(0,36,9);
  fire.add(wisps(0xff4e0e,[[0,-4,8]],38,35,24));
  model.add(fire);
  return model;
}

export function buildLegion() {
  const k=hardware(), satellites=hardware();
  const violet=0xd680ff;
  for(const [y,w,h,c] of [[6,43,10,iron],[12,39,4,bronze],[20,38,13,0x512579],[28,40,3,gold]]) {
    k.box(c,[0,y,0],[w,h,w],1.2);
  }
  k.pin(0x9940bc,[0,29,0],[0,86,0],23,18,false,4);
  k.pin(0xca73fe,[0,86,0],[0,107,0],18,0,false,4);
  for(let i=0;i<4;i++) {
    const a=i*tau/4;
    k.pin(violet,polar(a,23,29),polar(a,18,86),.85,.65,true);
    k.pin(0xffceff,polar(a,18,86),[0,107,0],.78,.05,true);
    k.pin(0xe4b6ff,polar(a,18,86),polar(a+tau/4,18,86),.52,.52,true);
    for(let j=0;j<5;j++) {
      const h=35+j*10, dir=a+Math.PI/4;
      const mark=(x:number,y:number):Point=>{
        const r=(23-(h+y-29)*5/57)/Math.SQRT2+.24;
        return [r*Math.sin(dir)+x*Math.cos(dir),h+y,r*Math.cos(dir)-x*Math.sin(dir)];
      };
      const s=j%2 ? -1 : 1;
      k.strand(0xffc7ff,[mark(-3*s,4),mark(1*s,6),mark(3*s,3),mark(-1*s,2),mark(s,0)],.59,true,6);
      k.pin(0xffc7ff,mark(-2,0),mark(-2,2),.42,.42,true,5);
    }
    for(let j=-2;j<=2;j++) {
      const p=polar(a,19.5,20);
      k.shard(violet,[p[0]+j*6*Math.cos(a),20,p[2]-j*6*Math.sin(a)],[1.4,3,1.4],0,true);
    }
  }
  for(let i=0;i<11;i++) {
    const a=i*tau/11;
    const shard=new THREE.OctahedronGeometry(1).scale(5,15,5).rotateX(.56).rotateY(a);
    k.part(shard.translate(...polar(a,36,11)),0x9a4cd3);
    const h=29+(i*29)%54;
    satellites.shard(i%3 ? 0xad4fda : violet,polar(a,29,h),[3,5+i%5,3],.46*Math.cos(a),i%3===0);
  }
  const root=new THREE.Group(), crystal=k.finish(.3), orbit=satellites.finish(.24);
  crystal.rotation.y=.06;
  orbit.name='orbit';
  root.add(crystal,orbit,riftFloor(true),wisps(0xdf50ff,[[-21,4,4],[21,4,4],[0,4,24]],29,30));
  return root;
}
