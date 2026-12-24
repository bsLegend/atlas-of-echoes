import { hardware } from './leagueHardware';
import type { Point } from './leagueGeometry';
import { shared } from './astral/shared';

interface Part { geometry:any; material:any }
interface Packed { n:number; t:number; wide:boolean; lo:number[]; hi:number[]; pos:number; nor:number; uv:number; idx:number }
let loading:Promise<Part[]>|null=null;

// Everything is one solid sculpture. The shader breathes, turns the head and
// lets the hair and train drift, while both palms stay planted on the coping.
const pose=`
  attribute vec2 aSway;
  uniform float uTime;
  varying float depthBelow;
  mat3 nod(float yaw,float pitch){
    float a=cos(yaw),b=sin(yaw),c=cos(pitch),d=sin(pitch);
    return mat3(a,0.,-b, 0.,1.,0., b,0.,a)*mat3(1.,0.,0., 0.,c,d, 0.,-d,c);
  }
  float headShare(vec3 p){
    return smoothstep(.12,.27,p.y)*(1.-smoothstep(.2,.52,distance(p,vec3(-.055,.32,.17))));
  }
  mat3 headTurn(vec3 p){
    float w=headShare(p),t=uTime;
    return nod(w*(.075*sin(t*.43)+.03*sin(t*.97)),w*(.035*sin(t*.61+1.)+.012*sin(t*1.35)));
  }
  vec3 alive(vec3 p){
    float t=uTime,breath=.5+.5*sin(t*1.35);
    float free=smoothstep(.08,.34,distance(p,vec3(-.405,.02,.35)))*smoothstep(.08,.3,distance(p,vec3(.225,-.06,.245)));
    vec3 pivot=vec3(-.1,.18,.13),q=headTurn(p)*(p-pivot)+pivot;
    vec3 c=p-vec3(-.01,.07,.13);
    q+=vec3(0.,.006,.009)*breath*exp(-dot(c,c)*42.);
    float up=smoothstep(-.35,.25,p.y)*free;
    q+=vec3(.009*sin(t*.47),.006*breath,.007*sin(t*.39+2.))*up;
    q+=aSway.x*vec3(.02*sin(t*1.05+p.y*8.+p.x*5.),.017*sin(t*.83+p.x*10.),.014*sin(t*1.21+p.y*9.));
    float fold=t*1.15+p.y*11.+p.x*6.;
    q+=aSway.y*free*vec3(.02*sin(fold),.007*cos(fold*.8),.024*cos(fold+1.3));
    return q;
  }
`;

function animate(material:any,lit:number){
  material.onBeforeCompile=(shader:any)=>{
    shader.uniforms.uTime=shared.uTime;
    shader.vertexShader=pose+shader.vertexShader
      .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nobjectNormal=headTurn(position)*objectNormal;')
      .replace('#include <begin_vertex>','vec3 transformed=alive(position);depthBelow=position.y;');
    // The unfinished hem sinks into the void beyond the parapet.
    shader.fragmentShader='varying float depthBelow;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=diffuseColor.rgb*${lit.toFixed(3)};
      outgoingLight=mix(vec3(.02,.004,.017),outgoingLight,smoothstep(-.47,-.2,depthBelow));
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=>'lucia'+lit;
  return material;
}

async function load():Promise<Part[]>{
  const base='./assets/models/lucia';
  const texture=(name:string,color:boolean)=>new THREE.TextureLoader().loadAsync(base+'-'+name+'.webp').then((map:any)=>{
    map.flipY=false;map.anisotropy=8;
    if(color) map.colorSpace=THREE.SRGBColorSpace;
    return map;
  });
  const [response,body,metal,face,bust,bustMetal]=await Promise.all([fetch(base+'.bin'),texture('body',true),texture('metal',false),texture('face',true),texture('bust',true),texture('bustmetal',false)]);
  if(!response.ok) throw Error(String(response.status));
  const data=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const size=new DataView(data).getUint32(0,true),start=4+size;
  const parts:Packed[]=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,size)));
  const materials=[
    animate(new THREE.MeshStandardMaterial({map:body,metalnessMap:metal,roughnessMap:metal,metalness:.72,roughness:1,side:THREE.DoubleSide}),.2),
    animate(new THREE.MeshStandardMaterial({map:face,metalness:0,roughness:.75,color:0xb0a8a8,side:THREE.DoubleSide}),1.4),
    // Bodice and necklace have a finer texture of their own.
    animate(new THREE.MeshStandardMaterial({map:bust,metalnessMap:bustMetal,roughnessMap:bustMetal,metalness:.72,roughness:1,side:THREE.DoubleSide}),.2)
  ];
  return parts.map((l,i)=>{
    const packed=new Uint16Array(data,start+l.pos,l.n*4),position=new Float32Array(l.n*3),sway=new Uint8Array(l.n*2);
    for(let v=0;v<l.n;v++){
      for(let j=0;j<3;j++) position[v*3+j]=l.lo[j]+packed[v*4+j]/65535*(l.hi[j]-l.lo[j]);
      sway[v*2]=packed[v*4+3]>>8;sway[v*2+1]=packed[v*4+3]&255;
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(position,3));
    geometry.setAttribute('normal',new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(data,start+l.nor,l.n*4),4),3,0,true));
    geometry.setAttribute('uv',new THREE.BufferAttribute(new Uint16Array(data,start+l.uv,l.n*2),2,true));
    geometry.setAttribute('aSway',new THREE.BufferAttribute(sway,2,true));
    geometry.setIndex(new THREE.BufferAttribute(l.wide?new Uint32Array(data,start+l.idx,l.t):new Uint16Array(data,start+l.idx,l.t),1));
    return {geometry,material:materials[i]};
  });
}

function fateDie(){
  const k=hardware();
  k.box(0x9f5822,[0,0,0],[56,56,56],6);
  for(let i=0;i<6;i++){
    const s=i%2?1:-1;
    const at=(a:number,b:number,h:number):Point=>i<2?[a,b,s*h]:i<4?[a,s*h,b]:[s*h,a,b];
    const dots=[[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]][i];
    for(const n of dots) k.pin(0xffed91,at((n%3-1)*15,(Math.floor(n/3)-1)*15,28),at((n%3-1)*15,(Math.floor(n/3)-1)*15,29),3.7,3.7,true);
    for(const d of [-22,22]) k.pin(0xffdb77,at(-22,d,28),at(22,d,28),1.2,1.2,true);
  }
  return k.finish(.52);
}

/** Loose stars resting in her hair, in the space of the sculpture. */
const hairStars:Point[]=[[.206,.261,-.06],[.084,.181,-.305],[.223,.022,-.139],[.271,.168,-.191],[.115,.155,-.146],[.154,.016,-.272],[.24,-.078,-.33],[.18,.1,-.2]];

export function lucia(ready=()=>{}){
  const group=new THREE.Group(),figure=new THREE.Group(),die=fateDie();
  // Solved so that both palms rest on the coping and the game camera sees the
  // three-quarter view of the painting.
  figure.position.set(468.3,184.8,-916.1);
  figure.rotation.set(-.1047,-.55,.1492,'YXZ');
  figure.scale.setScalar(740);
  group.add(figure,die);
  const stars=hairStars.map(p=>new THREE.Vector3(...p));
  loading??=load().catch(error=>{
    console.error('Lucia failed to load',error);
    loading=null;
    return [];
  });
  loading.then(parts=>{
    for(const {geometry,material} of parts){
      const mesh=new THREE.Mesh(geometry,material);
      mesh.frustumCulled=false;
      figure.add(mesh);
    }
    if(parts.length) ready();
  });
  return {group,die,figure,stars,update(t:number){
    die.position.set(665,235+10*Math.sin(t*1.6),-590);
    die.rotation.set(.49,t*.57,.32);
  }};
}
