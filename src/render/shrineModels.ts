import { hardware, black, gold, type Hardware } from './leagueHardware';
import { tau, type Point } from './leagueGeometry';
import { finishes } from './eventArt';
import { wisps } from './leagueEffects';

function paving(k: Hardware, stone:number, edge:number, light:number) {
  k.pin(black,[0,0,0],[0,2,0],33,33,false,64);
  for (let i=0;i<20;i++) {
    const arc = new THREE.CylinderGeometry(33,34,3,6,1,false,.009,tau/20-.018);
    k.part(arc.rotateY(i*tau/20).translate(0,3,0),new THREE.Color(stone).multiplyScalar(.77+.3*Math.sin(i*17)).getHex());
  }
  k.pin(black,[0,4,0],[0,5,0],27,27,false,64);
  k.pin(edge,[0,5,0],[0,7,0],26,25,false,64);
  k.pin(stone,[0,7,0],[0,7.4,0],23,23,false,64);
  k.part(new THREE.TorusGeometry(24,.5,8,80).rotateX(Math.PI/2).translate(0,7,0),light,true);
}

function spire(k:Hardware, color:number, at:Point, radius:number, height:number) {
  const [x,y,z] = at;
  k.pin(color,[x,y,z],[x,y+height*.56,z],.05,radius,false,8);
  k.pin(0x66c0ff,[x,y+height*.56,z],[x,y+height,z],radius,.05,false,8);
  k.part(new THREE.TorusGeometry(radius,.45,8,8).rotateX(Math.PI/2).translate(x,y+height*.56,z),0xceffff,true);
  for (let i=0;i<8;i+=2) {
    const a=i*tau/8;
    k.pin(0xecffff,[x,y+height,z],[x+radius*Math.sin(a),y+height*.56,z+radius*Math.cos(a)],.24,.5,true);
    k.pin(0xffffff,[x,y,z],[x+radius*Math.sin(a),y+height*.56,z+radius*Math.cos(a)],.36,.18,true);
  }
}

export function buildShrine(id:string) {
  const [stone,edge,light] = finishes[id];
  const body = hardware(), face = hardware(), crown = hardware(), magic = hardware();
  const {box,pin,part} = body;
  const wide = id === 'shrine_massive' || id === 'shrine_impenetrable';
  const w = wide ? 16 : 12;
  paving(body,stone,edge,light);
  box(black,[0,8,0],[2*w+9,2,2*w+9],.8);
  box(edge,[0,12,0],[2*w+7,9,2*w+7],1.6);
  box(stone,[0,15,0],[2*w+5,4,2*w+5],1);
  box(black,[0,17,0],[2*w+2,2,2*w+2],.6);
  box(stone,[0,41,0],[2*w,48,2*w],2);
  box(black,[0,65,0],[2*w+1,2,2*w+1],.5);
  box(edge,[0,69,0],[2*w+5,8,2*w+5],1.6);
  box(stone,[0,73,0],[2*w+2,2,2*w+2],.8);
  for (const x of [-1,1]) for (const z of [-1,1]) {
    const n=w-1.6;
    for (let i=0;i<3;i++) box(edge,[x*n,25.5+15.6*i,z*n],[3.6,15.4,3.6],.65);
    box(edge,[x*n,16,z*n],[5,11,5],1);
  }

  // A single relief repeated around the four faces of the pillar.
  face.box(edge,[0,41,w],[2*w-6,43,1.3],.6);
  face.box(stone,[0,41,w+.6],[2*w-8,41,1.1],.5);
  const z = w+1.6;
  function glyph(k:Hardware, color:number, coords:number[][], width=.74, lit=true) {
    for(let i=1;i<coords.length;i++) {
      const [x,y]=coords[i-1], [u,v]=coords[i];
      k.pin(color,[x,y,z],[u,v,z],width,width,lit);
    }
  }
  const sources:Point[] = [];
  for(let i=0;i<8;i++) {
    const a=tau*i/8, x=Math.sin(a), v=Math.cos(a);
    sources.push([22*x,7,22*v]);
    if (id === 'shrine_impenetrable') {
      box(edge,[30*x,6,30*v],[5,7,9],1,a);
      pin(light,[30*x,9,30*v],[30*x,19,30*v],1.3,.1,true);
      box(edge,[15*x,76,15*v],[7,7,5],.65,a);
    }
  }
  if (id!=='shrine_massive') {
    box(edge,[0,74,0],[2*w-3,1,2*w-3],.3);
    box(stone,[0,74.55,0],[2*w-5,.6,2*w-5],.25);
  }
  switch (id) {
    case 'shrine_accel':
      for(const s of [-1,1]) {
        pin(light,[0,75,0],[s*12,75,0],1.3,.15,true);
        pin(light,[0,75,0],[0,75,s*12],1.3,.15,true);
      }
      body.shard(light,[0,75,0],[4,2,4],0,true);
      face.part(new THREE.ExtrudeGeometry(new THREE.Shape([
        [3,58],[-7,39],[0,39],[-4,24],[7,44],[0,44]
      ].map(p=>new THREE.Vector2(...p))),{depth:.8,bevelSize:.4,bevelThickness:.3,bevelSegments:2})
        .translate(0,0,z),0xffed73,true);
      glyph(face,light,[[3,57],[1,62],[5,66],[2,74]]);
      glyph(face,light,[[-4,24],[0,20],[-4,15],[0,9]]);
      for (let i=0;i<5;i++) {
        const a=i*tau/5;
        const path:Point[] = [19,28,21,26,17,24,16].map((r,j)=>[Math.sin(a+j*.06)*r,9+j*10,Math.cos(a+j*.06)*r]);
        for(let j=1;j<path.length;j++) magic.pin(i%2 ? light : 0xffef89,path[j-1],path[j],.65,.36,true);
      }
      break;
    case 'shrine_brutal':
      glyph(face,light,[[2,56],[-6,41],[4,35],[-2,26],[6,42],[-2,48]],1.15);
      for(const s of [-1,1]) {
        body.strand(edge,[[0,73,0],[s*7,78,0],[s*9,85,0],[s*7,91,0]],[4,4,3,.1]);
        body.pin(edge,[0,70,0],[0,81,s*4],4,.1);
        face.pin(0xc89380,[s*9,69,w+2],[s*9,69,w+9],2.7,.1);
      }
      face.shard(light,[0,69,w+3],[3,3,2],0,true);
      break;
    case 'shrine_diamond':
      spire(crown,0x68cbff,[0,73,0],12,29);
      for (const s of [-1,1]) for(const v of [-1,1]) spire(body,light,[s*12,68,v*12],4.6,17);
      face.shard(0x329edb,[0,42,z],[7,15,4]);
      face.shard(0xffffff,[0,45,z+2],[4,9,2],0,true);
      break;
    case 'shrine_echo':
      for(const r of [3,7,11]) {
        face.ring(light,[0,42,z],r*.76,r*1.35,.58,true);
        crown.part(new THREE.TorusGeometry(r,.55,10,64).rotateX(Math.PI/2).translate(0,80,0),light,true);
      }
      for(const r of [23,31,40]) magic.part(new THREE.TorusGeometry(r,.45,8,96).rotateX(Math.PI/2).translate(0,45,0),light,true);
      break;
    case 'shrine_massive':
      for (const s of [-1,1]) {
        face.strand(edge,[[0,55,z],[s*9,51,z],[s*7,38,z],[0,32,z]],1.7);
        glyph(face,light,[[0,52],[s*6,49],[s*5,40],[0,35]]);
        glyph(face,edge,[[0,24],[s*9,30]],1.5,false);
        box(edge,[s*14,18,0],[9,17,31],2);
      }
      box(edge,[0,70,0],[39,13,39],3);
      box(stone,[0,76,0],[30,3,30],1.3);
      for(const s of [-1,1]) body.strand(edge,[[0,77.6,s*11],[s*10,77.6,0],[0,77.6,-s*11]],1.2);
      break;
    case 'shrine_replenish':
    case 'shrine_gloom': {
      const dark = id === 'shrine_gloom';
      face.strand(light,[[3,23,z],[-4,30,z],[-2,36,z],[1,33,z],[-2,32,z],[0,39,z],
        [5,48,z],[2,56,z],[-4,52,z],[-2,47,z],[1,49,z]],.98,true);
      for(let j=0;j<3;j++) {
        const points:Point[] = [];
        for(let i=0;i<=18;i++) {
          const a=tau*j/3+i*.23, r=21+4*Math.sin(i*.48);
          points.push([r*Math.sin(a),9+i*(dark?3.5:2),r*Math.cos(a)]);
          if(!dark && i%5===0) magic.shard(light,points[i],[1.8,4,1],Math.sin(a));
        }
        magic.strand(dark?0x210f32:light,points,points.map((_,i)=>Math.sin(i*Math.PI/18)*(dark?2.6:.8)+.08),!dark);
      }
      if (dark) {
        crown.oval(0x10071c,[0,86,0],[8,8,8],true);
        crown.ring(light,[0,86,4],8.6,8.6,1,true);
        for(let i=0;i<8;i++) crown.pin(edge,[0,86,0],[14*Math.cos(i*tau/8),86+14*Math.sin(i*tau/8),0],4,.1);
      } else {
        crown.strand(light,[[0,75,0],[6,83,0],[0,90,0],[-4,85,0],[0,83,0],[1,87,0],[-6,92,0],[1,98,0]],[.4,2,2,1.4,.4,1,2,.1],true);
      }
      break;
    }
    case 'shrine_impenetrable':
      face.box(black,[0,29,z],[15,22,2],.8);
      for (let i=-2;i<=2;i++) face.box(edge,[i*2.7,29,z+1],[1,21,1],.3);
      for (const y of [23,30,37]) face.box(edge,[0,y,z+1.4],[15,1,1],.2);
      glyph(face,edge,[[-9,18],[-9,36],[0,44],[9,36],[9,18]],1.4,false);
      glyph(face,light,[[-6,57],[0,54],[6,57],[5,50],[0,46],[-5,50],[-6,57]]);
      for(const y of [11,14]) part(new THREE.TorusGeometry(30,.58,8,80).rotateX(Math.PI/2).translate(0,y,0),light,true);
      break;
    case 'shrine_covetous':
      for (let i=0;i<32;i++) {
        const a=i*2.4,r=19+i%6;
        pin(gold,[r*Math.cos(a),7,r*Math.sin(a)],[r*Math.cos(a),8.5+i%3,r*Math.sin(a)],2.5);
      }
      face.ring(gold,[0,50,z],6,7,1.3);
      face.ring(gold,[0,34,z],5,3,1.4);
      glyph(face,gold,[[0,32],[0,24],[-4,22],[4,22]],1.1,false);
      crown.pin(gold,[0,87,-1.7],[0,87,1.7],10,10,false,48);
      crown.ring(light,[0,87,2],8,8,.7,true);
      crown.shard(0xfff0a2,[0,87,2],[4,6,1],0,true);
      break;
    case 'shrine_divine':
      for (const s of [-1,1]) {
        for(let i=0;i<5;i++) {
          const y=49+i*4;
          body.strand(i%2 ? gold : 0xffedca,[[0,y,14],[s*17,y+4,11],[s*(24+i*1.9),y+13+i*1.6,2]],[1.6,2.4,.1]);
        }
        glyph(face,gold,[[0,25],[s*5,42],[0,51]],1.15,false);
      }
      body.shard(gold,[0,56,17],[8,11,3]);
      body.shard(0xfffdcc,[0,56,20],[4,7,1],0,true);
      crown.ring(light,[0,88,0],9,9,1.35,true);
      for(let i=0;i<8;i++) {
        const x=Math.cos(i*tau/8),v=Math.sin(i*tau/8);
        crown.pin(light,[9*x,88+9*v,0],[17*x,88+17*v,0],1.4,.05,true);
      }
      for(const r of [31,35]) magic.part(new THREE.TorusGeometry(r,.6,8,88).rotateX(Math.PI/2).translate(0,23,0),light,true);
      break;
  }
  face.shard(light,[0,12,w+3.6],[4,4,1.4],0,true);
  const root=body.finish(.15), relief=face.finish(.26);
  for(let i=0;i<4;i++) {
    const side=relief.clone();
    side.rotation.y=i*tau/4;
    root.add(side);
  }
  const top=crown.finish(), aura=magic.finish();
  if (id!=='shrine_echo' && top.children.length) {
    for(const mesh of top.children) mesh.geometry.translate(0,-84,0).rotateX(-.36).translate(0,84,0);
  }
  top.name='crown';
  aura.name='aura';
  aura.add(wisps(light,sources,14,id==='shrine_brutal'?38:22,9));
  root.add(top,aura);
  root.rotation.y=.54;
  return root;
}
