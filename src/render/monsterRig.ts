import { monsterLook, monsterScale, variation } from '../data/monsterLooks';
import type { Enemy } from '../types';
import { emission, makeMonster } from './monsterModels';
import type { Sculpture } from './monsterSculpt';

export function sculptureGeometry(part:Sculpture[number]) {
  const geo=new THREE.BufferGeometry(), rgb=[], color=new THREE.Color();
  for(const c of part.colors) {
    color.setHex(c & 0xffffff);
    rgb.push(color.r,color.g,color.b);
  }
  geo.setAttribute('position',new THREE.Float32BufferAttribute(part.xyz,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geo.setAttribute('radiance',new THREE.Float32BufferAttribute(part.colors.map(c=>c>=emission?1:0),1));
  geo.setIndex(part.indices);
  geo.computeVertexNormals();
  return geo;
}

function template(look:ReturnType<typeof monsterLook>,fine:boolean) {
  return makeMonster(look,fine).map(part=>({
    joint:part.joint, pivot:part.pivot, side:part.side, offset:part.offset, geo:sculptureGeometry(part)
  }));
}
const templates=new Map<string,ReturnType<typeof template>>();

export function lightInlays(shader) {
  shader.vertexShader='attribute float radiance; varying float lit;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\n lit = radiance;');
  shader.fragmentShader='varying float lit;\n'+shader.fragmentShader.replace(
    '#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance += lit * diffuseColor.rgb * 1.65;');
}

export function buildMonster(model,e:Enemy,fine:boolean) {
  const look=monsterLook(e), key=look.key+fine;
  let pieces=templates.get(key);
  if(!pieces) {
    pieces=template(look,fine);
    templates.set(key,pieces);
  }
  // One material per actor keeps the engine's status flashes local.
  const mat=fine ? new THREE.MeshStandardMaterial({vertexColors:true,
    roughness:.62,metalness:.22,emissiveIntensity:0}) :
    new THREE.MeshLambertMaterial({vertexColors:true,emissiveIntensity:0});
  mat.onBeforeCompile=lightInlays;
  const root=new THREE.Group();
  root.scale.setScalar(monsterScale(e));
  model.add(root);
  const joints=pieces.map(({joint,pivot,side,offset,geo})=>{
    const mesh=new THREE.Mesh(geo,mat);
    mesh.position.set(...pivot);
    root.add(mesh);
    return {joint,side,offset,mesh,pivot};
  });
  const phase=variation(e.id)%628*.01, kind=look.kind;
  let x=e.x,y=e.y,walk=0,last=0,cd=e.atkCd,impact=-1,hand=1;
  const pace=kind==='colossus'||kind==='behemoth' ? .095 : .16;
  function pose(t:number,far:boolean){
    if(e.inStasis || far && t-last<.065) return;
    const distance=Math.hypot(e.x-x,e.y-y);
    x=e.x; y=e.y;
    last=t;
    if(e.atkCd>cd || e.aiState==='lunge_dash' && t-impact>.4) { impact=t; hand*=-1; }
    cd=e.atkCd;
    const wind=e.aiState==='lunge_windup'?1:e.aiState==='attack'?Math.max(0,1-Math.max(0,cd)/.25):0;
    const strike=Math.max(0,1-(t-impact)/.29);
    walk+=Math.min(.85,distance*pace);
    const stride=distance>.01?Math.sin(walk+phase):0;
    const breath=Math.sin(t*3+phase);
    root.position.y=look.floating?3+2*breath:0;
    root.rotation.x=wind*-.12+strike*.16-(e.hitFlash>0 ? .09 : 0);
    if(kind==='brood') root.rotation.x-=.21*wind;
    if(kind==='imperator') root.rotation.z=.09*wind-.07*strike;
    for(const {mesh,joint,side:s,offset:i,pivot} of joints){
      const rot=mesh.rotation;
      switch(joint){
        case 'body': mesh.position.y=.36*breath+.45*Math.abs(stride); break;
        case 'leg': {
          const step=stride*s*(i%2?-1:1);
          const insect=kind==='brood'||kind==='spitter';
          const stepAngle=step*(insect ? .105 : .35);
          rot.x=stepAngle;
          if(insect) {
            rot.y=.13*step*s;
            if(kind==='brood' && i===3) rot.x-=.5*wind;
          }
          // Compensate for the long forward and rear reach of spider feet.
          const reach=kind==='brood' ? (i-1.5)*9.6 : kind==='spitter' ? (i-1)*9.6 : 0;
          mesh.position.y=pivot[1]*Math.cos(stepAngle)+reach*Math.sin(stepAngle)+Math.max(0,step)*1.65;
          break;
        }
        case 'arm': {
          const swing=kind==='husk'&&s!==hand ? .2 : 1;
          const cast=look.floating&&kind!=='ghoul';
          const draw=kind==='marksman';
          if(draw) {
            if(s<0) mesh.position.z=pivot[2]-wind*2.65+strike*3.7;
            break;
          }
          rot.x=stride*s*.21+.05*breath+
            (cast?-.6*wind-.25*strike:wind*.65-strike*.95)*swing;
          rot.z=cast?s*(.08*breath+.3*wind+.12*Math.sin(t*3+i*3)):s*.08*wind;
          rot.y=s*strike*(i ? .46 : .2);
          if(kind==='imperator' && s>0) {
            rot.x=-.28*wind;
            rot.y=-.16*wind;
            mesh.position.z=pivot[2]+3*wind;
          }
          if(kind==='archon') rot.z+=s*(i ? -.33 : .3)*strike;
          if(kind==='colossus' && s<0) rot.x=-1.24*wind+.73*strike;
          break;
        }
        case 'wing': rot.y=s*Math.sin(t*(kind==='ghoul'?12:4)+phase-i*.5)*.49; break;
        case 'cape': rot.x=.08*breath+.18*Math.abs(stride); break;
        case 'halo': rot.y=t*1.35; rot.z=breath*.09; break;
        case 'bowstring': mesh.scale.z=1+.5*wind-.7*strike; break;
        case 'arrow':
          mesh.visible=strike===0;
          mesh.position.z=pivot[2]-wind*2.65;
          break;
        case 'quills': rot.x=-.25*strike+.12*wind; break;
      }
    }
  }
  return {mat,pose,fine,enemy:e,root};
}
