import { makeHero } from './heroModels';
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

const rigs=new Map<string,ReturnType<typeof createRig>>();
export function heroRig(id:string) {
  if(!rigs.has(id)) rigs.set(id,createRig(id));
  return rigs.get(id);
}

function createRig(id:string) {
  const modelGrp=new THREE.Group();
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.18,
    emissive:0x100d18,side:THREE.DoubleSide});
  mat.onBeforeCompile=shader=>{
    lightInlays(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
      float rim = pow(1.0 - clamp(dot(normal,normalize(vViewPosition)),0.,1.), 3.);
      outgoingLight += (.22 + .45 * rim) * diffuseColor.rgb + rim * vec3(.08,.08,.13);
      #include <opaque_fragment>
    `);
  };
  const joints=model(id).map(part=>{
    const mesh=new THREE.Mesh(sculptureGeometry(part),mat);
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
        const soleZ=part.side*(id==='assassin'?4:1.6)+1;
        const radius=(id==='berserker'?3.9:id==='druid'?3.5:2.9)*1.38;
        mesh.position.y=pivot[1]*Math.cos(tilt)+soleZ*Math.sin(tilt)+radius*Math.abs(Math.sin(tilt));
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
    for(let i=0;i<xyz.length;i+=3) {
      const localZ=part.joint==='bowstring'?xyz[i+2]*(1-.98*strike):xyz[i+2];
      const dy=xyz[i+1]*cx-localZ*sx+pivot[1], dz=xyz[i+1]*sx+localZ*cx;
      const x=xyz[i]*cy+dz*sy+pivot[0], z=dz*cy-xyz[i]*sy+pivot[2], depth=z*ca-x*sa;
      points.push({x:scale*(48+x*ca+z*sa),y:scale*(69-dy*.81+depth*.586),d:scale*(depth*.81+dy*.586)});
    }
  });
}
