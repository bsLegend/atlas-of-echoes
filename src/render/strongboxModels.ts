import { hardware, black, type Hardware } from './leagueHardware';
import { emblem, finishes } from './eventArt';
import { wisps } from './leagueEffects';

function insignia(id:string) {
  const map = new THREE.CanvasTexture(emblem(id,false));
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false});
  return new THREE.Mesh(new THREE.PlaneGeometry(19,19),material);
}

export function buildStrongbox(id:string) {
  const [panel,trim,light] = finishes[id];
  const body=hardware(), lid=hardware(), lock=hardware();
  const {box,pin} = body;
  const gem=id==='box_gemcutter', echo=id==='box_echo', chart=id==='box_cartographer';
  const etched=gem||echo||chart;
  const inlay=gem||echo ? light : trim;

  function rivet(k:Hardware,x:number,y:number,z:number,axis:'x'|'y'|'z') {
    const dx=axis==='x'?Math.sign(x):0, dy=axis==='y'?1:0, dz=axis==='z'?Math.sign(z):0;
    k.pin(black,[x,y,z],[x+dx*.25,y+dy*.25,z+dz*.25],.89,.8);
    k.pin(trim,[x+dx*.25,y+dy*.25,z+dz*.25],[x+dx*.78,y+dy*.78,z+dz*.78],.68,.46);
  }

  // Hollow coffer with a dark lining below the lip.
  box(black,[0,3,0],[56,6,40],1);
  for(const s of [-1,1]) {
    box(panel,[0,15,s*18],[54,25,3],.8);
    box(panel,[s*26,15,0],[3,25,38],.8);
    for(const y of [4,25]) {
      box(trim,[0,y,s*20],[56,3.8,2],.55);
      box(trim,[s*28,y,0],[2,3.8,40],.55);
      for(const x of [-21,-7,7,21]) rivet(body,x,y,s*21,'z');
    }
    for(const x of [-26,-12,12,26]) {
      box(trim,[x,15,s*20.5],[3.6,26,2],.5);
      for (const y of [5,14,24]) rivet(body,x,y,s*21.5,'z');
    }
    // Side bail handles, corner shoes, and barrel hinges.
    for(const v of [-1,1]) {
      pin(trim,[s*27,18,v*7],[s*30,18,v*7],2.65,2.1);
      pin(black,[s*30,18,v*7],[s*31,18,v*7],1.3);
      box(trim,[s*27,4,v*19],[6,8,7],1);
      box(trim,[s*27,25,v*19],[6,6,7],.8);
      for(const y of [4,15,25]) rivet(body,s*(y===15?28:30),y,v*19,'x');
    }
    body.strand(trim,[[s*31,18,-7],[s*32,12,-6],[s*32,12,6],[s*31,18,7]],1.15);
    pin(trim,[s*8,28,-21],[s*16,28,-21],2.1);
    pin(black,[s*11,28,-21],[s*13,28,-21],2.22);
    const x=s*19;
    box(black,[x,14.5,19.65],[8,16,.6],.2);
    box(panel,[x,14.5,20],[6.8,15,.5],.2);
    for(const v of [-1,1]) {
      body.strand(inlay,[[x,7,20.5],[x+v*3,14,20.5],[x,22,20.5]],.44,gem||echo);
      for(const y of [10,14,18]) pin(inlay,[x,y,20.6],[x+v*2,y+2,20.6],.38,.2,gem);
    }
    body.shard(light,[s*12,24,22],[1.2,2.1,1],0,true);
    if(gem||echo) body.shard(light,[x,14,21],[2.5,4,1],0,true);
  }
  for(const s of [-1,1]) {
    lid.box(light,[0,-.34,21+s*20.8],[56,1.15,1],.18,0,true);
    lid.box(light,[s*28,-.34,21],[1,1.15,40],.18,0,true);
  }
  // Raised heraldic shield and recessed enamel field.
  for(const s of [-1,1]) {
    body.strand(trim,[[0,5,21],[s*9,8,21],[s*9,21,21],[0,23,21]],.84);
    if(echo) for(let j=0;j<3;j++)
      body.strand(trim,[[0,6+j,21],[s*7,10+j,21],[s*10,14+j*2,21]],[.4,1,.1]);
  }
  if(gem) for(let i=-1;i<=1;i++) body.shard(light,[i*6,14,21],[3,8-Math.abs(i)*4,2],0,true);
  if(id==='box_jeweller') body.shard(light,[1,16,22],[3,2,2],0,true);
  if(id==='box_arcanist') body.ring(light,[0,14,21],8,8,.55,true);

  // The lid's local origin runs through the rear hinge at y=28, z=-21.
  lid.box(panel,[0,4,21],[55,8,40],1);
  for(const s of [-1,1]) {
    lid.box(trim,[0,4,21+s*20],[57,8,2],.6);
    lid.box(trim,[s*28,4,21],[2,8,41],.6);
    for(const v of [-1,1]) {
      lid.box(trim,[s*26,4,21+v*19],[7,8.5,6],.7);
      rivet(lid,s*26,8.25,21+v*19,'y');
      rivet(lid,s*29.5,4,21+v*19,'x');
      rivet(lid,s*26,4,21+v*22,'z');
    }
    for(const x of [-12,12]) {
      lid.box(trim,[x,4,21+s*20.5],[3.6,8.5,2],.5);
      rivet(lid,x,4,21+s*21.5,'z');
    }
    lid.box(trim,[s*12,8.5,21],[3.6,1.8,42],.42);
    for(const v of [-16,-8,0,8,16]) rivet(lid,s*12,9.4,21+v,'y');
    for(const v of [-1,1]) {
      const x=s*22, z=21+v*15;
      lid.strand(trim,[[x-s*6,8.1,z],[x-s*2,8.1,z-v*2],[x,8.1,z-v*8]],.45);
    }
    if(!etched) lid.pin(trim,[s*6,8,19],[s*6,10,19],2);
  }
  for (const s of [-1,1]) {
    lid.box(trim,[s*26,8.15,21],[3,1,40],.35);
    lid.box(trim,[0,8.15,21+s*19],[54,1,2],.35);
    for(const v of [-10,0,10]) rivet(lid,s*26,8.65,21+v,'y');
  }
  if(!etched) lid.strand(trim,[[-6,10,19],[-6,11,24],[6,11,24],[6,10,19]],1.15);
  if(id==='box_jeweller') lid.shard(light,[0,10,23],[4,2.8,3],0,true);
  lid.box(trim,[0,4,43],[10,4,2.4],.7);
  lid.pin(black,[-4,3,44],[4,3,44],1.35);
  lid.box(trim,[0,-1,44],[6,9,2],.8);
  lid.pin(black,[0,-1,45],[0,-1,45.5],1.25);
  lid.box(black,[0,-2.4,45.4],[1.2,2,.4],.15);

  const root=body.finish(.47), hinge=lid.finish(.47);
  const seal=insignia(id);
  seal.position.set(0,14,23.2);
  root.add(seal);
  if(etched) {
    const stamp=seal.clone();
    stamp.rotation.x=-Math.PI/2;
    stamp.position.set(0,8.15,21);
    hinge.add(stamp);
  }
  hinge.position.set(0,28,-21);
  hinge.name='hinge';
  lock.box(0xd52c34,[0,48,0],[13,10,5],1,0,true);
  lock.strand(0xff5858,[[-4,51,0],[-4,57,0],[0,59,0],[4,57,0],[4,51,0]],1.45,true);
  lock.pin(black,[0,49,2.5],[0,49,3],1.9);
  lock.box(black,[0,47,3],[2,4,1]);
  const guard=lock.finish();
  guard.name='guard';
  const glow=wisps(light,[[-12,26,22],[12,26,22],[0,11,23]],10,14,8);
  glow.name='aura';
  root.add(hinge,guard,glow);
  root.rotation.y=.57;
  return root;
}
