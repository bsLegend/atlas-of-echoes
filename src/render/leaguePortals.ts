import { detailKit, leagueTime, tau, type Point } from './leagueGeometry';
import { lens, riftFloor, wisps } from './leagueEffects';

const nickel = 0xb7b5b6, silver = 0xe7e6dc, pewter = 0x68636a;

function mirrorFrame() {
  const { strand, ring, part, oval, finish } = detailKit();
  const center: Point = [0,0,0];
  ring(pewter,center,26,38,3.6);
  ring(nickel,[0,0,2.2],26,38,2.3);
  ring(silver,[0,0,3.8],24,36,.75);
  ring(0x47424b,[0,0,4],26,38,.68);
  ring(silver,[0,0,3.3],28,40,.8);
  ring(pewter,[0,0,1],29,41,1.5);
  ring(silver,[0,0,1.2],30.4,42,.49);

  // Scrolls grow out of the crown and curl back into the side rails.
  for (const side of [-1,1]) {
    const scroll = (path: number[][], widths: number[]) => {
      const curve: Point[] = path.map(([x,y])=>[x*side,y,2]);
      strand(nickel,curve,widths);
      strand(silver,curve.map(([x,y],j)=>[x,y,1.9+widths[j]]),widths.map(v=>v*.23));
    };
    scroll([[0,37],[3,45],[8,48],[14,46],[20,38],[26,36],[29,40],[26,41],[26,39]],
      [1,3,2.6,2.3,1.8,2,1.9,1.5,.1]);
    scroll([[4,38],[6,42],[10,44],[13,41],[10,40],[10,42]],[.2,2,2,1.7,1,.1]);
    scroll([[18,34],[26,32],[32,29],[34,23],[30,11],[30,5],[34,1],[36,5],[34,6],[33,4]],
      [.3,1.5,2.4,1.8,1.6,2.1,2.3,1.8,1,.1]);
    scroll([[30,16],[28,24],[30,27],[32,25],[31,24]],[.2,1.6,1.8,1,.1]);
    scroll([[32,7],[36,2],[35,-4],[29,-10],[24,-22],[18,-34]],
      [.1,2.3,2,2.6,1.7,.1]);
    scroll([[0,-40],[5,-38],[12,-37],[18,-40],[15,-42],[14,-40]],[1.8,2,2,1.9,1,.2]);
    scroll([[0,37],[2,43],[6,50],[8,51]],[1,1.5,1.5,0]);
    for (let j=0;j<12;j++) {
      const a = .45+j*.207;
      oval(silver,[side*28*Math.sin(a),40*Math.cos(a),4],[.75,.85,.7]);
    }
  }
  for (const side of [-1,1]) {
    strand(pewter,[[0,38,5],[side*4,43,5],[side*10,48,3],[side*16,45,2]],[1.3,1,.6,0]);
    strand(silver,[[0,-42,5],[side*6,-37,4],[side*14,-36,3],[side*24,-24,2]],[1.6,1.3,1,0]);
  }
  for (const y of [44,-40]) {
    part(new THREE.OctahedronGeometry(1).scale(4, y>0?10:5,3).translate(0,y,4),silver);
    oval(0x575361,[0,y,6],[1.3,2.3,1]);
  }

  // Put the two lips of each fracture directly on the convex glass.
  for (const line of [
    [[0,-3],[-1,1],[-6,5],[-8,10],[-13,17],[-16,26]],
    [[-13,17],[-17,18],[-20,20]],
    [[-1,1],[3,7],[8,13],[9,17],[12,21],[14,30]],
    [[9,17],[16,20],[19,22]],
    [[0,-3],[6,-8],[9,-14],[17,-20],[19,-22]],
    [[0,-3],[-6,-8],[-11,-10],[-16,-19],[-20,-21]]
  ]) {
    const path: Point[] = line.map(([x,y])=>[x,y,1.24+5*Math.sqrt(Math.max(0,1-(x/24)**2-(y/36)**2))]);
    strand(0x191925,path,.35);
    strand(0xdffaff,path.map(([x,y,z])=>[x+.45,y,z+.08]),.14,true);
  }
  const frame = finish(.56);
  frame.add(lens([0,0,1],[24,36,5],true));
  frame.position.y=49;
  frame.rotation.x=-.36;
  return frame;
}

export function buildDelirium() {
  const {strand,finish} = detailKit();
  for (const s of [-1,1]) {
    for (let j=0;j<6;j++) {
      const z= [4,-16,15,-9,24,17][j];
      const endX=[58,47,51,39,26,12][j];
      const path: Point[] = [
        [s*(31+j%2*4),50+j*1.6,-1],[s*(24+j),36,1-j],
        [s*(22+8*Math.sin(j)),23,4+z*.26],[s*(20+j),12,z*.6],
        [s*(22+endX*.2),5,z],[s*(endX-5),2,z+6+6*Math.cos(j)],[s*endX,0,z+13]
      ];
      strand(j%2 ? 0x705952 : 0x95816e,path,[0,3.8,5.4,5,3,1.5,0],false,12);
      strand(0xc3ac91,path.map(([x,y,d],i)=>[x+s*1.5,y+1,d+[0,3,4,4,2,0,0][i]]),[0,.6,.85,1,.6,.35,0]);
    }
  }
  const model = finish(.15);
  model.add(mirrorFrame(), wisps(0xb8deff,[[-32,15,7],[32,15,7]],21,57),
    wisps(0xd8eefc,[[-25,3,20],[0,2,21],[25,3,20]],35,17));
  return model;
}

function tendrils() {
  const {strand,oval,finish} = detailKit();
  oval(0x180e24,[0,0,-1],[25,22,18]);
  for (let i=0;i<24;i++) {
    const a = tau*i/24;
    const point = (r:number, b:number, z:number): Point => [r*Math.cos(b),r*Math.sin(b)*.9,z];
    const turn = i%2 ? 1 : -1;
    const z = 10*Math.sin(i*4.3);
    const length = 46+9*Math.sin(i*1.93);
    const curl = point(length,a,z);
    const tip = (offset: number, turnAngle: number, depth: number): Point =>
      [curl[0]+offset*Math.cos(a+turn*turnAngle),curl[1]+offset*Math.sin(a+turn*turnAngle),z+depth];
    const path: Point[] = [
      point(10,a-.43*turn,0),point(20,a-.24*turn,z*.55),point(29,a+.08*turn,z*.82),
      point(length*.79,a+.18*turn,z+2),curl,
      ...(i%3===0 ? [tip(8,.32,4),tip(12,1.05,3),tip(9,1.67,1),tip(5,1.42,0)]
        : [tip(7,.47,1),tip(13,.31,3)])
    ];
    const widths = [6,5.5,4.2,3.5,2.4,...(i%3===0 ? [2,1.5,.9,0] : [1.35,0])];
    strand(i%2 ? 0x321843 : 0x23112f,path,widths,false,12);
    strand(0x8e51a6,path.map(([x,y,z],k)=>[x,y,z+widths[k]*.96]),widths.map(r=>r*.12));
  }
  const arms = finish(.43);
  // Bend just the outer lengths, anchored at the rib cage. Use the same
  // displacement in the depth pass so the shadows follow the moving tips.
  const mesh = arms.children[0];
  const wave = shader => {
    shader.uniforms.leagueTime = leagueTime;
    shader.vertexShader = 'uniform float leagueTime;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `
        #include <begin_vertex>
        float bend = smoothstep(25.,62.,length(position.xy));
        float phase = leagueTime * 2. + dot(position.xy,vec2(.13,.21));
        transformed += bend * vec3(3.2*cos(phase), 3.8*sin(phase), 3.*cos(phase*.75));
      `);
  };
  const shade = mesh.material.onBeforeCompile;
  mesh.material.onBeforeCompile = shader => { shade(shader); wave(shader); };
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
  mesh.customDepthMaterial.onBeforeCompile = wave;
  return arms;
}

export function buildOverrealm() {
  const {strand,part,finish} = detailKit();
  for (const side of [-1,1]) for (let i=0;i<5;i++) {
    const y = -22+i*5.2, w = [25,31,37,32,26][i];
    const p = (x:number,h:number,z:number): Point => [x*side,y+h,z];
    const rib = [p(0,0,22),p(8,3,22),p(w*.56,9+i*1.1,18),p(w*.78,10+i*1.7,16),p(w,13+i*3,12)];
    strand(i%2 ? 0xb599c0 : 0xe1bbd6,rib,[2.1,2.6,2,1.7,0]);
    strand(0x895989,[rib[1],p(14,11,19),p(14,16,19)],[1.7,1,0]);
    strand(0xb086b1,[rib[2],p(w*.74,7,17),p(w*.91,9,16)],[1.7,1,0]);
    strand(0xffd0eb,[rib[0],p(7,3,24),p(14,7,22)],[.6,.7,0],true);
    if (i===4) strand(0xbfa1ca,[rib[1],p(14,19,18),p(11,30,15)],[2.5,1.8,0]);
  }
  for (let i=0;i<4;i++) {
    const y = -22+i*5.2;
    strand(0x9b7aae,[[-11,y+5,22],[0,y-1,22],[11,y+5,22]],[1,3,1]);
  }
  for(let i=0;i<4;i++) part(new THREE.OctahedronGeometry(1).scale(2,3,2).translate(0,-22+i*5.2,24),0xffebfe,true);
  part(new THREE.OctahedronGeometry(1).scale(2.4,13,3).translate(0,6,23),0xffebfe,true);
  const mask = finish(.29);
  mask.name = 'void';
  const arms = tendrils();
  arms.name = 'tendrils';
  mask.add(arms,lens([0,4,15],[15,19,6]),wisps(0xff59fa,[[0,-6,26]],21,33));

  const energy = detailKit();
  for (let i=0;i<11;i++) {
    const a=i*tau/11;
    const path: Point[] = Array.from({length:10},(_,j)=>{
      const r=25+j*5.4;
      const b=a+.08*Math.sin(j*4+i);
      return [r*Math.cos(b),r*Math.sin(b)*.71,-4+6*Math.sin(i+j)];
    });
    energy.strand(0xe959ff,path,[1.2,.9,.68,1.1,.55,.88,.94,.71,.45,0],true,5);
    energy.strand(0xffbbfc,[path[5],path[7],[path[8][0]+6,path[8][1]-7,-7]],[.4,.33,0],true);
  }
  const bolts=energy.finish();
  bolts.name='lightning';
  mask.add(bolts,wisps(0xba3aff,[[-39,1,0],[39,1,0],[0,24,0]],28,29,12));
  const model = new THREE.Group();
  model.add(mask,riftFloor(true),wisps(0xd142ff,[[-31,5,0],[31,5,0],[0,4,23]],27,23));
  return model;
}

export function animateOverrealm(model, time: number) {
  const mask=model.getObjectByName('void');
  mask.position.y=54+Math.sin(time*2)*2.5;
  mask.rotation.x=-.32;
  const arms=mask.getObjectByName('tendrils');
  arms.rotation.z=.04*Math.sin(time*1.5);
  arms.scale.y=1+.045*Math.sin(time*2);
  const bolts=mask.getObjectByName('lightning');
  bolts.rotation.z=time*.22;
  bolts.scale.setScalar(.91+.09*Math.sin(time*19)*Math.cos(time*7));
}
