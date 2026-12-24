import { hardware, gold, black, bronze, iron, ivory, steel } from './leagueHardware';
import { leagueTime, tau } from './leagueGeometry';
import { wisps } from './leagueEffects';

const velvet=0x491562, silk=0x922cd8, amethyst=0xe890ff;

export function magician(){
  const k=hardware();
  k.loft(black,[[1,0,0,0,0],[2,0,0,30,26],[4,0,0,33,28],[7,0,0,31,26],
    [8,0,0,19,17],[16,0,0,18,16],[39,0,0,22,20],[42,0,0,21,19],[43,0,0,0,0]]);
  k.loft(velvet,[[8,0,0,20,18],[13,0,0,19,17],[18,0,0,19,17]],.035);
  for(const [h,r] of [[4,32],[8,20],[18,19],[41,22]]){
    k.part(new THREE.TorusGeometry(r,1,8,56).rotateX(Math.PI/2).scale(1,1,.9).translate(0,h,0),gold);
  }
  for(let i=0;i<8;i++){
    const a=tau*i/8;
    k.shard(gold,[19*Math.sin(a),13,17*Math.cos(a)],[3,6,3]);
    k.stud(amethyst,[21*Math.sin(a),13,19*Math.cos(a)],1.8,true);
    k.shard(bronze,[12*Math.sin(a),43,12*Math.cos(a)],[2,1.3,2]);
  }
  k.oval(gold,[0,43,0],[10,1,6]);
  k.oval(silk,[0,44,0],[5,1.4,5],true);
  k.oval(black,[0,45,0],[1,1,4]);
  const hat=k.finish();
  hat.add(wisps(0xbd53ff,[[0,43,0]],15,30,10));
  return hat;
}

// Horse faces +Z. The rider and saddle move with the barrel. Each leg
// swings from the shoulder or hip with a second hinge at the carpus/hock.
export function cavalier(){
  const k=hardware(), coat=0x242038;
  k.oval(coat,[0,35,0],[12,14,29]);
  k.oval(coat,[0,35,-20],[14,15,14]);
  k.oval(coat,[0,37,18],[13,16,14]);
  k.strand(coat,[[0,35,15],[0,47,22],[0,60,28],[0,65,35]],[14,12,8,6]);
  k.strand(iron,[[0,65,33],[0,63,40],[0,55,49]],[8,7,5]);
  k.oval(black,[0,54,49],[5,4,5]);
  k.strand(gold,[[0,67,30],[0,70,37],[0,65,45],[0,57,51]],[2,3,2,1]);
  for(let i=0;i<7;i++){
    const h=65-i*3,z=30-i*1.6;
    k.strand(i%2?silk:velvet,[[0,h,z],[0,h+4,z-8],[0,h+1,z-18]],[4,3,0]);
  }
  for(const s of [-1,1]){
    k.strand(iron,[[5*s,66,33],[6*s,73,31],[8*s,76,30]],[3,2,0]);
    k.stud(amethyst,[6*s,64,41],1.7,true);
    k.strand(gold,[[6*s,60,43],[10*s,45,33],[9*s,54,12]],.8);
    k.strand(bronze,[[12*s,39,13],[11*s,34,26],[0,35,32]],2);
    k.oval(steel,[11*s,40,17],[4,10,9]);
    k.oval(velvet,[11*s,37,-12],[4,12,14]);
    k.strand(gold,[[13*s,34,2],[13*s,25,-10],[12*s,34,-23]],1);
    // Sabatons, knee plates, breastplate and layered pauldrons.
    k.strand(black,[[4*s,51,-4],[14*s,43,7],[15*s,30,1]],[6,5,3]);
    k.oval(iron,[15*s,30,4],[4,3,6]);
    k.stud(gold,[17*s,43,7],3);
    k.strand(iron,[[9*s,67,-1],[14*s,57,1],[9*s,56,12]],[5,4,3]);
    k.stud(black,[9*s,56,12],4);
    for(let i=0;i<3;i++) k.oval(i===1?gold:iron,[11*s,65+2*i,-1],[8-i,3,7]);
    k.strand(gold,[[4*s,81,0],[8*s,85,-2],[10*s,92,-7]],[2,1.5,0]);
  }
  k.shard(amethyst,[0,36,32],[4,7,3],0,true);
  k.strand(velvet,[[0,42,-28],[0,37,-41],[0,15,-52],[0,10,-61]],[4,7,4,0]);
  k.loft(iron,[[46,0,-4,8,6],[54,0,-3,7,6],[65,0,0,11,8],[70,0,0,8,6],[72,0,0,4,4]]);
  k.shard(gold,[0,64,8],[5,9,2]);
  k.oval(iron,[0,79,1],[7,9,7]);
  k.box(black,[0,79,7],[12,4,3],1);
  k.box(amethyst,[0,79,9],[9,1,1],.2,0,true);
  k.strand(gold,[[0,73,8],[0,84,8],[0,88,0]],1.2);
  k.strand(silk,[[0,86,0],[0,95,-8],[0,91,-22],[0,79,-31]],[2,5,4,0]);
  k.pin(bronze,[10,51,-21],[10,62,54],1.5);
  k.pin(gold,[10,62,54],[10,65,76],4,0);
  const root=k.finish();
  for(const z of [-19,18]) for(const s of [-1,1]){
    const thigh=hardware(),shin=hardware(),bend=z>0?3:-5;
    thigh.strand(coat,[[0,0,0],[0,-9,0],[0,-18,bend]],[7,5,3]);
    thigh.oval(iron,[0,-17,bend],[4,5,4]);
    const hip=thigh.finish();
    hip.position.set(s*8,36,z);
    shin.strand(iron,[[0,0,0],[0,-10,-bend],[0,-15,2-bend]],[3,2,3]);
    shin.pin(gold,[0,-11,-bend],[0,-13,-bend],3);
    shin.oval(black,[0,-15,3-bend],[4,3,5]);
    const hoof=shin.finish();
    hoof.position.set(0,-18,bend);
    hip.add(hoof);
    root.add(hip);
  }
  return root;
}

export function poseCavalier(root,m,time:number){
  const run=m.charge>0, cycle=time*18;
  root.rotation.set(0,Math.PI/2-m.angle,0);
  root.position.y+=run?3+3*Math.sin(cycle*2):Math.sin(time*3);
  for(let i=0;i<4;i++){
    const hip=root.children[root.children.length-4+i],hoof=hip.children.at(-1);
    const phase=cycle+[0,.72,3.14,3.86][i];
    hip.rotation.x=run?.72*Math.sin(phase):m.aim>0&&i===3?-.46:0;
    hoof.rotation.x=run?.85*Math.max(0,Math.cos(phase)):m.aim>0&&i===3?.9:0;
  }
}

// A long ribbon with two independently travelling filaments around a white core.
export function sunRay(charge=false){
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
    uniforms:{clock:leagueTime,ink:{value:new THREE.Color(charge?0xff152a:0xff9a22)}},
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float clock;uniform vec3 ink;varying vec2 v;
      void main(){
        float x=v.x, y=v.y*2.-1., t=clock*6.;
        float p=sin(x*42.-t)*.18+sin(x*18.+t)*.07;
        float core=exp(-abs(y)*18.);
        float threads=exp(-abs(y+p)*45.)+exp(-abs(y-p)*48.);
        float glow=exp(-abs(y)*4.)*(.8+.2*sin(x*60.-t));
        gl_FragColor=vec4(ink*(glow*1.35+threads*.66)+vec3(1.,.86,.52)*core,smoothstep(.018,.085,x)*(1.-smoothstep(.94,1.,x)));
      }`
  });
  const root=new THREE.Group();
  root.add(new THREE.Mesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2).translate(.5,0,0),material));
  if(!charge){
    root.add(new THREE.Mesh(new THREE.PlaneGeometry(1,.54).translate(.5,0,0),material));
    // Opposed halves share one pivot and one material clock.
    for(const child of [...root.children]){
      const other=child.clone();
      other.rotation.y=Math.PI;
      root.add(other);
    }
  }
  return root;
}

let atlas;
const sides=new Map<number,any>();
export function tarotCard(){
  const k=hardware();
  k.box(gold,[0,0,0],[66,108,3],1.4);
  for(const x of [-32,32]) for(const y of [-52,52]) k.shard(ivory,[x,y,0],[3,6,2]);
  const root=k.finish();
  for(const sign of [1,-1]){
    const face=new THREE.Mesh(new THREE.PlaneGeometry(64,106),cardPaint(0));
    face.position.z=sign*1.6;
    face.rotation.y=sign<0?Math.PI:0;
    root.add(face);
  }
  return root;
}
export function cardPaint(index:number){
  if(!sides.has(index)){
    atlas??=new THREE.TextureLoader().load('./assets/arcana-cards.png',()=>{ for(const paint of sides.values()) paint.map.needsUpdate=true; });
    const map=new THREE.Texture();
    map.source=atlas.source;
    map.colorSpace=THREE.SRGBColorSpace;
    map.repeat.set(.2,.5);
    map.offset.set(index%5*.2,index<5?.5:0);
    if(atlas.image) map.needsUpdate=true;
    sides.set(index,new THREE.MeshBasicMaterial({map,toneMapped:false}));
  }
  return sides.get(index);
}
