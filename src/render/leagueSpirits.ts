import { detailKit, type Point } from './leagueGeometry';
import { lens, riftFloor, wisps } from './leagueEffects';

const stone = 0x5c536d;
export function buildBreach() {
  const { loft, strand, oval, ring, part, finish } = detailKit();
  // A single widening wrist and palm, with the finger roots buried inside its upper arch.
  loft(stone,[
    [-7,0,0,17,14],[1,0,0,17,14],[12,0,0,14,12],[26,1,0,13,11],[32,0,0,17,12],
    [40,0,0,21,12],[49,0,0,23,11],[56,0,0,23,9],[61,1,0,21,7],[65,2,-1,15,4],[67,3,-1,0,0]
  ]);
  oval(stone,[-8,40,6],[11,12,6]);
  oval(stone,[11,41,6],[10,13,7]);
  // Each finger has two joints and an inward-pointing talon.
  function digit(path: Point[], tip: Point, radius: number) {
    strand(stone,path,[.9,1.08,1,.87,.82,.16].map(k=>k*radius),false,16);
    const [x,y,z]=path[4];
    const mid: Point=[x*.68+tip[0]*.32,y*.68+tip[1]*.32,z+3];
    strand(0x301b41,[[x,y,z-2],mid,tip],[radius*.77,radius*.61,0],false,12);
    strand(0xb362e9,[[x,y,z],[mid[0],mid[1],mid[2]+1],tip],
      [radius*.57,radius*.51,0],false,12);
    strand(0xf69eff,[[mid[0],mid[1],mid[2]+radius*.48],tip],[.75,0],true);
  }
  for (const [x,h,r] of [[-17,75,4.7],[-6.3,87,5.5],[5.3,94,5.9],[16.4,88,5.4]]) {
    const outer = x*1.39;
    digit([[x*.85,49,-1],[x,58,0],[outer,h-7,-3],[outer,h,2],[x*1.22,h-2,11],[x*1.12,h-5,13]],
      [x*.72,h-12,20],r);
  }
  digit([[11,35,3],[19,41,6],[27,46,9],[31,54,11],[29,60,15],[26,62,17]],[13,62,22],6.1);

  for (const side of [-1,1]) {
    strand(0x3c334d,[[side*9,0,10],[side*7,20,9],[side*11,34,10]],[3,2,0]);
    strand(0xc15bff,[[side*10,3,11],[side*6,16,11],[side*8,22,10],[side*6,25,11],[side*7,33,12]],[1.2,.65,.46,.32,0],true);
  }
  for (let i=0;i<8;i++) {
    const a=2*Math.PI*i/8;
    const point=(r:number,angle:number,z:number): Point=>[r*Math.sin(angle),51+r*Math.cos(angle),z];
    strand(0xd67aff,[point(8,a,14),point(14,a+.08,13.3),point(17,a-.04,12),point(26,a+.16,9)],[1.2,.65,.42,0],true);
  }
  ring(0xf68bff,[0,51,13],10,10,1.9,true);
  ring(0xffedff,[0,51,14],9,9,.7,true);
  for (const side of [-1,1]) for (let i=0;i<2;i++) {
    part(new THREE.OctahedronGeometry(1).scale(5,16-i*4,5).rotateZ(-side*.53)
      .translate(side*(23+i*6),14-i*3,i*13-4),i ? 0x9b58ce : 0xba77ec);
  }
  const hand=finish(.18);
  hand.rotation.x=-.37;
  hand.add(lens([0,51,14],[9.1,9.1,2.4]),wisps(0xaf35ff,[[-10,44,13],[10,44,13]],13,22,10));
  const base=detailKit();
  for(let i=0;i<13;i++) {
    const a=i*2*Math.PI/13;
    base.part(new THREE.DodecahedronGeometry(1).scale(9,4+i%4,8).rotateY(a)
      .translate(26*Math.sin(a),3,26*Math.cos(a)),i%2 ? 0x41384d : 0x594463);
  }
  const model=base.finish(.1);
  model.add(hand,riftFloor(false),wisps(0x9d38ff,[[-23,9,0],[23,9,0]],17,66,14));
  return model;
}

const gold=0xd4a456, ivory=0xfff0d7;
function sarcophagus() {
  const {part,strand,finish} = detailKit();
  const outline=[[-12,-38],[-20,25],[-11,41],[11,41],[20,25],[12,-38],[0,-45]];
  function layer(c: number, scale: number, z: number, depth: number, bevel: number) {
    const shape=new THREE.Shape(outline.map(([x,y])=>new THREE.Vector2(x*scale,y*scale)));
    part(new THREE.ExtrudeGeometry(shape,{depth,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3})
      .translate(0,0,z),c);
  }
  layer(gold,1,-11,19,1.5);
  layer(0x354357,1.025,-8,13,1);
  layer(0x574732,1,9,1,1);
  layer(gold,.95,10,1,.8);
  layer(ivory,.87,11,1,.8);
  for(const s of [-1,1]) {
    const rail: Point[]=[[s*9,-34,13],[s*16,23,13]];
    strand(gold,rail,.74);
    strand(gold,[[s*8,-33,13],[s*5,-27,13],[s*4,11,13]],[.12,.8,0]);
    strand(gold,[[0,14,14],[s*7,20,14],[s*15,23,14]],[2.6,1.8,.4]);
    strand(gold,[[0,21,14],[s*7,28,14],[s*11,34,14]],[1.6,1.1,0]);
    strand(0x947548,[[s*16,22,14],[s*11,19,14],[s*14,17,14]],[1,1,0]);
    for (const y of [-30,-25]) strand(gold,[[s*9,y,13],[s*6,y-2,13],[s*4,y-8,13]],[.4,1,0]);
    for (const y of [-28,22]) {
      const x=s*(y<0?14:20);
      part(new THREE.BoxGeometry(2.4,6,23).translate(x,y,0),gold);
      part(new THREE.OctahedronGeometry(1).scale(2.6,5,3).translate(x+s*2,y,1),0x6fe4ff,true);
    }
    strand(gold,[[s*9,-34,-13],[s*18,23,-13]],1);
  }
  part(new THREE.BoxGeometry(6,14,25.4).translate(0,36,0),gold);
  part(new THREE.BoxGeometry(4,12,26.4).translate(0,36,0),0x65738a);
  strand(gold,[[0,32,14],[0,17,14],[0,-13,14]],[2.3,2.7,.1]);
  part(new THREE.OctahedronGeometry(1).scale(4,7,3).translate(0,17,16),gold);
  part(new THREE.OctahedronGeometry(1).scale(1.7,4,2).translate(0,17,18),0xffffd6,true);
  const coffin=finish(.38);
  const shell=coffin.children[0].geometry;
  shell.computeBoundingBox();
  coffin.userData.footOffset=-shell.boundingBox.min.y;
  coffin.add(wisps(0x69beff,[[-19,-25,0],[19,-25,0],[-21,9,0],[21,9,0]],14,35,10));
  return coffin;
}

function wraith() {
  const {oval,ring,strand,loft,finish}=detailKit();
  loft(0x97b1c8,[
    [-7,0,13,0,0],[0,0,9,5,3],[10,0,2,4,4],[21,0,0,3,3],
    [30,0,0,6,4],[33,0,0,8,4],[36,0,0,0,0]
  ],.15);
  ring(0xb7f8ff,[0,39,-2],7.3,7.3,.65,true);
  oval(0xe4f6ff,[0,38,0],[4.3,6,4]);
  oval(0x617b96,[0,37,2.2],[3,4,2.3]);
  oval(0xd4faff,[0,37,3.8],[1.85,3,1],true);
  for (const s of [-1,1]) {
    strand(ivory,[[s*7,33,1],[s*8,26,2],[s*10,18,4]],[2.3,1.7,0]);
    strand(0x554634,[[0,26,4],[s*5,33,3],[s*10,34,0]],[1.2,1.5,0]);
    strand(0xe4f3fc,[[s*5,32,2],[0,23,4],[s*2,9,6],[s*4,-3,14]],[1.7,2.1,1.8,.1]);
  }
  return finish(.14);
}

export function buildAfterlight() {
  const root=new THREE.Group(), coffin=sarcophagus(), spirit=wraith();
  root.add(coffin);
  spirit.add(wisps(0x8cddff,[[0,-6,8]],14,32,9));
  root.add(spirit,spirit.clone(),spirit.clone(),spirit.clone());
  return root;
}

export function escortTilt(encounter: { state: string, timer: number, maxTimer: number }) {
  if (encounter.state === 'dormant') return 0;
  if (encounter.state === 'finale') return 1;
  const elapsed = encounter.maxTimer - encounter.timer;
  const u = Math.min(1, Math.max(0, elapsed / 1.2));
  return u*u*(3-2*u);
}

export function poseAfterlight(root, encounter, time: number) {
  const coffin=root.children[0];
  const grounded=encounter.state === 'reward';
  // This pool also serves the next escort, so restore all four attendants on reuse.
  for (let i=1;i<root.children.length;i++) root.children[i].visible=!grounded;
  if (grounded) {
    root.rotation.y=0;
    coffin.rotation.x=0;
    coffin.position.y=coffin.userData.footOffset;
    return;
  }
  // With the lid facing up, the narrow foot of the coffin points along local +Z.
  // Turn the whole procession about the vertical axis, preserving the upright wraiths.
  const segment = encounter.segIdx ?? 0;
  const from = encounter.pts?.[segment], to = encounter.pts?.[segment + 1];
  root.rotation.y = encounter.state !== 'dormant' && from && to
    ? Math.atan2(to.x - from.x, to.y - from.y) : 0;
  const blend = escortTilt(encounter);
  coffin.rotation.x=-.34-(Math.PI/2-.34)*blend;
  coffin.position.y=50-21*blend+7*Math.sin(Math.PI*blend)+2.6*Math.sin(time*2.7);
  // A separate transform for each attendant keeps the robes vertical as the lid pitches up.
  for(let i=0;i<4;i++) {
    const guardian=root.children[i+1], side=i%2 ? 1 : -1, rear=i<2;
    guardian.position.set(side*(34+2*Math.sin(time*1.6+i)),
      11+(rear ? 14*(1-blend) : 0)+3*Math.sin(time*2.5+i*1.6),
      (rear ? -1 : 1)*(20+9*blend));
    guardian.rotation.y=-side*.43;
  }
}
