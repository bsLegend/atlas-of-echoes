import { heroPose } from './heroPose';
import { heroMetals, makeHero } from './heroModels';
import { sculptureGeometry, lightInlays } from './monsterRig';
import type { Sculpture } from './monsterSculpt';
import { bakeSculpture } from './monsterSprite';

const models = new Map<string,Sculpture>();
function model(id:string) {
  if(!models.has(id)) models.set(id,makeHero(id));
  return models.get(id);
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

export function buildFigure(parts:Sculpture) {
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
  const shade=shadeLayers(parts);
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
    mesh.matrixAutoUpdate=false;
    mesh.matrix.makeTranslation(...part.pivot);
    modelGrp.add(mesh);
    return mesh;
  });
  return {modelGrp,joints};
}

function createRig(id:string) {
  const parts=model(id);
  const {modelGrp,joints}=buildFigure(parts);
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(1,32),new THREE.MeshBasicMaterial({
    color:0x0b0714,transparent:true,opacity:.48,depthWrite:false
  }));
  shadow.rotation.x=-Math.PI/2;
  shadow.position.y=.6;
  shadow.scale.set(15,10,1);
  modelGrp.add(shadow);
  const animation=heroPose(id,parts);
  let lastWalk=0, stride=0, lastTime=0, lift=0, previousSwing=0, lead=-1;
  function pose(t:number,walk:number,swing:number) {
    const decay=Math.exp(-Math.max(0,t-lastTime)*18);
    stride=walk!==lastWalk?Math.sin(walk):stride*decay;
    lift=walk!==lastWalk?Math.cos(walk):lift*decay;
    lastWalk=walk;
    lastTime=t;
    if(swing>previousSwing) lead=-lead;
    previousSwing=swing;
    animation.pose(t,stride,lift,1-swing/.2,lead);
    for(let i=0;i<joints.length;i++) {
      const mesh=joints[i], {m,visible}=animation.bones[i];
      mesh.visible=visible;
      mesh.matrix.set(m[0],m[3],m[6],m[9],m[1],m[4],m[7],m[10],m[2],m[5],m[8],m[11],0,0,0,1);
      mesh.matrixWorldNeedsUpdate=true;
    }
  }
  return {modelGrp,pose};
}

export function bakeHero(ctx:CanvasRenderingContext2D,id:string,angle:number,frame:number) {
  // 0 idle, 1 and 2 steps, 3 to 8 attacks. Add 9 or 18 for an attack while stepping.
  const scale=ctx.canvas.width/96, step=Math.floor(frame/9);
  frame%=9;
  const stride=frame===2||step===2?-1:frame===1||step===1?1:0;
  const parts=model(id), animation=heroPose(id,parts);
  const progress=frame<3?0:[.5,.24,.71][(frame-3)%3];
  animation.pose(0,stride,0,progress,frame>=6?-1:1);
  const ca=Math.cos(angle),sa=Math.sin(angle);
  bakeSculpture(ctx,parts,(part,points)=>{
    const {m,visible}=animation.bones[parts.indexOf(part)], {xyz}=part;
    if(!visible) return;
    for(let i=0;i<xyz.length;i+=3) {
      const a=xyz[i], b=xyz[i+1], c=xyz[i+2];
      const x=m[0]*a+m[3]*b+m[6]*c+m[9], y=m[1]*a+m[4]*b+m[7]*c+m[10];
      const z=m[2]*a+m[5]*b+m[8]*c+m[11], depth=z*ca-x*sa;
      points.push({x:scale*(48+x*ca+z*sa),y:scale*(69-y*.81+depth*.586),d:scale*(depth*.81+y*.586)});
    }
  });
}
