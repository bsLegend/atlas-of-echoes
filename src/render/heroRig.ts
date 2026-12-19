import { heroMetals, makeHero } from './heroModels';
import { sculptureGeometry, lightInlays } from './monsterRig';
import type { Sculpture } from './monsterSculpt';
import { bakeSculpture } from './monsterSprite';

type Part = Sculpture[number];
const models = new Map<string,Sculpture>();
function model(id:string) {
  if(!models.has(id)) models.set(id,makeHero(id));
  return models.get(id);
}

// Use the same joint rotations for the live rig and the Canvas pose atlas.
function pitch(id:string, part:Part, stride:number, strike:number, breath:number) {
  const {joint,side}=part;
  if(joint==='leg') return side*stride*.39;
  if(joint==='cape') return .07+.16*Math.abs(stride)+.04*breath;
  if(joint==='arm'||joint==='halo') {
    if(id==='ranger') return 0;
    if(id==='berserker'||id==='assassin') return -side*stride*.24-strike*.58;
    if(id==='druid'&&side>0) return -stride*.22-strike*.62;
    return side<0?strike*.22:-strike*.46;
  }
  return 0;
}
function yaw(id:string,part:Part,strike:number) {
  if(part.joint!=='arm') return 0;
  if(id==='ranger') return part.side<0?strike*.32:0;
  return id==='assassin'||id==='berserker' ? -part.side*strike*.86 : 0;
}

// Cache only the vertices close enough to the floor to contact it during a step.
const soles=new WeakMap<Part,number[]>();
function plantedHeight(part:Part,cos:number,sin:number) {
  let sole=soles.get(part);
  if(!sole) {
    sole=[];
    for(let i=0;i<part.xyz.length;i+=3) {
      if(part.xyz[i+1]+part.pivot[1]<4) sole.push(part.xyz[i+1],part.xyz[i+2]);
    }
    soles.set(part,sole);
  }
  let height=0;
  for(let i=0;i<sole.length;i+=2) height=Math.max(height,sole[i+1]*sin-sole[i]*cos);
  return height;
}

const rigs=new Map<string,ReturnType<typeof createRig>>();
export function heroRig(id:string) {
  if(!rigs.has(id)) rigs.set(id,createRig(id));
  return rigs.get(id);
}

// Sample the rest pose from around the figure once. Nearby layers (straps,
// hair, rims) cast short contact shadows without extra draws or shadow maps.
function shadeLayers(parts:Sculpture) {
  const size=160, depth=new Float32Array(size*size);
  const count=parts.reduce((sum,p)=>sum+p.colors.length,0);
  const samples=new Float32Array(count), cells=new Int32Array(count);
  const shade=new Float32Array(count);
  const views=16;
  for(let i=0;i<views;i++) {
    const angle=i*2.39996, cy=Math.cos(angle), sy=Math.sin(angle);
    const tilt=(i+.5)*2/views-1, span=Math.sqrt(1-tilt*tilt);
    depth.fill(-Infinity);
    let k=0;
    for(const {xyz,pivot} of parts) {
      for(let j=0;j<xyz.length;j+=3,k++) {
        const x=xyz[j]+pivot[0], y=xyz[j+1]+pivot[1]-31, z=xyz[j+2]+pivot[2];
        const d=z*cy+x*sy;
        const u=Math.floor(80+1.6*(x*cy-z*sy)), v=Math.floor(80+1.6*(y*span-d*tilt));
        const cell=cells[k]=u+size*v;
        samples[k]=d*span+y*tilt;
        depth[cell]=Math.max(depth[cell],samples[k]);
      }
    }
    for(let j=0;j<count;j++) {
      const gap=depth[cells[j]]-samples[j];
      if(gap>.46) shade[j]+=Math.min(1,gap)*Math.max(0,1-gap/9);
    }
  }
  return shade;
}

function createRig(id:string) {
  const modelGrp=new THREE.Group();
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.18,
    emissive:0x100d18,side:THREE.DoubleSide});
  mat.onBeforeCompile=shader=>{
    lightInlays(shader);
    shader.vertexShader='attribute float polish; varying float metal;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n metal = polish;');
    shader.fragmentShader='varying float metal;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor = mix(.76,.38,metal);')
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n metalnessFactor = .35 * metal;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
      float rim = pow(1.0 - clamp(dot(normal,normalize(vViewPosition)),0.,1.), 3.);
      outgoingLight += (.32 + .3 * metal) * diffuseColor.rgb;
      outgoingLight *= 1.0 - .78 * smoothstep(.12,.75,rim) * (1.0-lit);
      #include <opaque_fragment>
    `);
  };
  const parts=model(id), shade=shadeLayers(parts);
  let k=0;
  const joints=parts.map(part=>{
    const geo=sculptureGeometry(part);
    const color=geo.getAttribute('color');
    geo.setAttribute('polish',new THREE.Float32BufferAttribute(part.colors.map(c=>heroMetals.has(c)?1:0),1));
    for(let i=0;i<color.count;i++,k++) {
      const f=geo.attributes.radiance.getX(i)?1:Math.max(.35,1-shade[k]*.105);
      color.setXYZ(i,color.getX(i)*f,color.getY(i)*f,color.getZ(i)*f);
    }
    const mesh=new THREE.Mesh(geo,mat);
    mesh.castShadow=true;
    mesh.position.set(...part.pivot);
    modelGrp.add(mesh);
    return {mesh,part};
  });
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(1,32),new THREE.MeshBasicMaterial({
    color:0x0b0714,transparent:true,opacity:.48,depthWrite:false
  }));
  shadow.rotation.x=-Math.PI/2;
  shadow.position.y=.6;
  shadow.scale.set(15,10,1);
  modelGrp.add(shadow);
  let lastWalk=0, stride=0, lastTime=0;
  function pose(t:number,walk:number,swing:number) {
    const breath=Math.sin(t*3);
    const strike=Math.sin(Math.PI*swing/.2);
    const dt=Math.max(0,t-lastTime);
    stride=walk!==lastWalk?Math.sin(walk):stride*Math.exp(-dt*18);
    lastWalk=walk;
    lastTime=t;
    for(const {mesh,part} of joints) {
      const {joint,pivot}=part;
      mesh.rotation.set(pitch(id,part,stride,strike,breath),yaw(id,part,strike),0,'YXZ');
      mesh.position.y=pivot[1]+(joint==='halo'?breath*1.25:.35*breath);
      if(joint==='leg') {
        // Plant the supporting boot even when the stance is staggered.
        const tilt=mesh.rotation.x;
        mesh.position.y=plantedHeight(part,Math.cos(tilt),Math.sin(tilt));
      }
      if(joint==='bowstring') mesh.scale.z=1-.98*strike;
      mesh.visible=joint!=='arrow'||swing<=0;
    }
  }
  return {modelGrp,pose};
}

export function bakeHero(ctx:CanvasRenderingContext2D,id:string,angle:number,frame:number) {
  const scale=ctx.canvas.width/96, stride=frame===2?-1:frame===1?1:0, strike=frame===3?1:0;
  bakeSculpture(ctx,model(id),(part,points)=>{
    if(part.joint==='arrow'&&strike) return;
    const {xyz,pivot}=part;
    const rx=pitch(id,part,stride,strike,0), ry=yaw(id,part,strike);
    const cx=Math.cos(rx),sx=Math.sin(rx),cy=Math.cos(ry),sy=Math.sin(ry);
    const ca=Math.cos(angle),sa=Math.sin(angle);
    const y=part.joint==='leg'?plantedHeight(part,cx,sx):pivot[1];
    for(let i=0;i<xyz.length;i+=3) {
      const localZ=part.joint==='bowstring'?xyz[i+2]*(1-.98*strike):xyz[i+2];
      const dy=xyz[i+1]*cx-localZ*sx+y, dz=xyz[i+1]*sx+localZ*cx;
      const x=xyz[i]*cy+dz*sy+pivot[0], z=dz*cy-xyz[i]*sy+pivot[2], depth=z*ca-x*sa;
      points.push({x:scale*(48+x*ca+z*sa),y:scale*(69-dy*.81+depth*.586),d:scale*(depth*.81+dy*.586)});
    }
  });
}
