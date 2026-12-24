import { hardware, bronze, gold } from './leagueHardware';
import { tau, type Point } from './leagueGeometry';
import { destinyFloor } from './destinyFloor';
import { cloudGLSL, fieldGLSL, shared } from './astral/shared';
import { Fire, Glow, Spark, Star, glow, type effects } from './astral/fx';
import { lucia } from './lucia';
import { courtPedestals, pedestalWidth } from '../data/arcana';
import { animateArcanaChest, buildArcanaChest, emitArcanaChestFx } from './arcanaChest';

const ash=0x504552, slate=0x373142, stone=0x7d717b, brass=0xb38553;
const polar=(a:number,r:number,h:number):Point=>[r*Math.sin(a),h,-r*Math.cos(a)];

function firmament(){
  // Project swirling filaments onto a plane far below the open balustrade.
  const mat=new THREE.ShaderMaterial({
    uniforms:{uNoise:shared.uNoise,uTime:shared.uTime},
    vertexShader:`varying vec2 v;
      void main(){v=position.xy*.001;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:cloudGLSL+`
      uniform float uTime; varying vec2 v;
      void main(){
        float r=length(v),a=.24*r+.015*uTime;
        vec2 p=mat2(cos(a),sin(a),-sin(a),cos(a))*v;
        vec2 warp=vec2(nf(p*1.6),ng(p*1.7));
        float n=nf(p+warp*.74)*.56+ng(p*3.+warp)*.28+nf(p*8.+warp*2.)*.16;
        vec3 col=mix(vec3(.009,.002,.013),vec3(.098,.009,.027),smoothstep(.26,.66,n));
        col+=vec3(.19,.035,.038)*smoothstep(.54,.77,n);
        vec2 q=v*39.,id=floor(q);
        float h=fract(sin(dot(id,vec2(23.37,74.53)))*4321.13);
        float s=length(fract(q)-vec2(h,fract(h*21.)));
        col+=vec3(1.,.72,.47)*step(.69,h)*exp(-s*34.)*(.6+.4*sin(h*58.+uTime));
        gl_FragColor=vec4(col,1.);
      }`
  });
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(15000,15000),mat);
  mesh.renderOrder=1;
  mesh.rotation.x=-Math.PI/2;mesh.position.y=-460;
  return mesh;
}

function dial(){
  const map=new THREE.CanvasTexture(destinyFloor());
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const mat=new THREE.MeshStandardMaterial({map,roughness:.78,metalness:.14});
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{uField:shared.uField,uFieldAt:shared.uFieldAt});
    shader.vertexShader='varying vec2 floorAt;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nfloorAt=(modelMatrix*vec4(position,1.)).xz;');
    shader.fragmentShader=fieldGLSL+'\nvarying vec2 floorAt;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight+=diffuseColor.rgb*(.18+fieldAt(floorAt));\n#include <opaque_fragment>');
  };
  const floor=new THREE.Mesh(new THREE.CircleGeometry(832,160),mat);
  floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;
  return floor;
}

function masonry(){
  const k=hardware(),fires:Point[]=[];
  // Lower the near parapet so it never hides the hero at the southern edge.
  const gates=[-1.04,2.1],n=96;
  for(let i=0;i<n;i++){
    const a=tau*i/n,front=Math.cos(a)<-.28;
    const gate=gates.some(g=>Math.cos(a-g)>Math.cos(.21));
    const box=(r:number,h:number,w:number,b:number,d:number,c:number)=>
      k.box(c,polar(a,r,h),[w,b,d],2,-a);
    box(834,-54,55,106,82,slate);
    box(838,-15,56,18,92,ash);
    box(844,-115,56,15,96,brass);
    box(842,-220,56,198,62,slate);
    if(gate) continue;
    box(842,10,55,20,65,ash);
    box(842,24,55,10,70,stone);
    if(front) continue;
    box(842,48,55,39,56,slate);
    box(842,69,55,8,66,stone);
    const p=(h:number)=>polar(a,842,h);
    k.pin(ash,p(72),p(85),17,12);
    k.pin(stone,p(85),p(111),12,7);
    k.pin(ash,p(111),p(128),7,14);
    box(842,131,55,8,50,ash);
    box(842,141,55,12,56,stone);
    box(842,148,55,4,58,0xa08a96);
  }
  for(const a of gates){
    const p=(x:number,y:number,d=0):Point=>[Math.sin(a)*(841-d)+Math.cos(a)*x,y,-Math.cos(a)*(841-d)+Math.sin(a)*x];
    const block=(x:number,y:number,w:number,h:number,d:number,c:number)=>k.box(c,p(x,y),[w,h,d],3,-a);
    const height=a>0?80:203;
    for(const s of [-1,1]){
      const x=s*139;
      block(x,height/2,75,height,82,ash);
      block(x,height/2,40,height,94,slate);
      for(const h of [14,34,height-15,height]) block(x,h,94,15,101,stone);
      if(a>0) continue;
      for(const j of [-1,1]) k.pin(stone,p(x+24*j,40,47),p(x+24*j,185,47),5);
      block(x,254,75,92,90,ash);
      for(const d of [-22,22]) k.box(bronze,p(x+d,253,47),[4,92,5],1,-a);
      k.shard(brass,p(x,244,48),[15,32,12]);
      k.shard(stone,p(x,244,56),[10,21,10]);
      k.box(slate,p(x,32,72),[46,63,46],3,-a);
      k.pin(brass,p(x,63,72),p(x,77,72),13,26);
      fires.push(p(x,78,72));
    }
    if(a>0) continue;
    for(let i=0;i<17;i++){
      const t=(i+.5)*Math.PI/17;
      k.part(new THREE.BoxGeometry(22,39,86).rotateZ(t-Math.PI/2)
        .translate(119*Math.cos(t),190+119*Math.sin(t),0).rotateY(-a).translate(...p(0,0)),i===8?brass:stone);
    }
    for(const d of [44,48]){
      const path=Array.from({length:13},(_,i)=>p(102*Math.cos(i*Math.PI/12),190+102*Math.sin(i*Math.PI/12),d));
      k.strand(d===44?slate:bronze,path,d===44?8:3);
    }
    block(0,324,367,28,102,ash);
    for(let i=-2;i<=2;i++) block(i*76,346,75,20,112,stone);
    k.shard(gold,p(0,304,52),[15,32,9]);
  }
  for(const a of [-1.76,-.56,-.11,1.13,1.6]){
    const p=(y:number)=>polar(a,839,y);
    k.box(ash,p(84),[76,168,78],4,-a);
    k.box(slate,p(84),[42,132,82],3,-a);
    k.box(ash,polar(a,796,84),[29,106,7],2,-a);
    k.shard(brass,polar(a,790,84),[9,28,8]);
    for(const y of [10,149,169]) k.box(stone,p(y),[92,14,92],3,-a);
    k.pin(brass,p(175),p(184),29,19);
    k.pin(bronze,p(184),p(202),22,41);
    k.pin(gold,p(202),p(207),42);
    k.pin(0xff9644,p(207),p(209),34,34,true);
    fires.push(p(210));
  }
  for(const {x,z,angle:a} of courtPedestals){
    const p=(u:number,y:number,v:number):Point=>[x+Math.cos(a)*u-Math.sin(a)*v,y,z+Math.sin(a)*u+Math.cos(a)*v];
    k.box(0x39263d,p(0,57,0),[91,114,86],4,-a);
    for(const [h,w,c] of [[6,112,brass],[17,101,bronze],[95,99,bronze],[108,pedestalWidth,gold],[115,104,ash]])
      k.box(c,p(0,h,0),[w,10,w],2,-a);
    for(const s of [-1,1]){
      for(const d of [-1,1]) k.box(brass,p(s*42,56,d*41),[8,77,8],1,-a);
      k.pin(gold,p(0,86,44),p(s*28,59,44),2);
      k.pin(bronze,p(0,29,44),p(s*28,59,44),2);
    }
    k.shard(brass,p(0,58,45),[8,18,7]);
  }
  return {model:k.finish(.21),fires};
}

export function destinyCourt(chests:number[],ready=()=>{}){
  const group=new THREE.Group(),{model,fires}=masonry(),lady=lucia(ready);
  group.add(firmament(),dial(),model,lady.group);
  model.children[0].material.color.setScalar(.52);
  const prizes=chests.map((tier,i)=>{
    const at=courtPedestals[i],chest=buildArcanaChest(tier);
    chest.position.set(at.x,120,at.z);chest.rotation.y=-at.angle;
    group.add(chest);
    return {chest,tier,...at};
  });
  const diePosition=new THREE.Vector3(),starPosition=new THREE.Vector3();
  return {group,update(t:number,dt:number,fx:ReturnType<typeof effects>,index:number){
    const center=group.position;
    lady.update(t);
    const amber=glow('#ffcd75');
    const die=lady.die.getWorldPosition(diePosition);
    fx.sprite(Glow,die.x,die.y,die.z,89,amber,.32);
    if(lady.figure.children.length) lady.stars.forEach((p,i)=>{
      const s=starPosition.copy(p).applyMatrix4(lady.figure.matrixWorld);
      fx.sprite(Star,s.x,s.y,s.z,17+(i%3)*4,amber,.6+.35*Math.sin(t*1.7+i*2.3));
    });
    for(let i=0;i<28;i++){
      const a=i*2.4,r=143+(i*137)%540;
      const intensity=Math.max(0,Math.sin(t*1.9+i*1.83))**6;
      if(intensity>.03) fx.sprite(Star,center.x+r*Math.sin(a),6,center.z+r*Math.cos(a),8,amber,intensity);
    }
    for(const [x,h,z] of fires){
      const X=x+center.x,Z=z+center.z;
      fx.light(X,Z,230,glow('#ff9958'),2+.24*Math.sin(t*7+x));
      fx.sprite(Glow,X,h+18,Z,76,glow('#ff6935'),.65);
      for(let j=0;j<4;j++) fx.sprite(Fire,X+Math.sin(j*4+t*6)*8,h+9+j*10,Z,25-j*4,glow('#ffad56'),1.4);
      if(fx.count(dt*13)) fx.emit(Spark,X,h+12,Z,20*Math.sin(t*11),80,0,2,.8,glow('#ffd27b'));
    }
    prizes.forEach(({chest,tier,x,z},i)=>{
      chest.visible=i>=index;
      if(!chest.visible) return;
      animateArcanaChest(chest,t,i);
      emitArcanaChestFx(fx,tier,x+center.x,120,z+center.z,t,dt,1,i);
    });
  },dispose(){
    const resources=new Set<{dispose():void}>();
    group.traverse(o=>{
      if(!o.isMesh || o.userData?.shared) return;
      resources.add(o.geometry);
      resources.add(o.material);
      if(o.material.map) resources.add(o.material.map);
    });
    resources.forEach(resource=>resource.dispose());
  }};
}
