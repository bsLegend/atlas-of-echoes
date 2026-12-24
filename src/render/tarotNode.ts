import { hardware, bronze, gold, ivory } from './leagueHardware';
import { tau, type Point } from './leagueGeometry';
import { cardPaint } from './arcanaModels';
import { Trail, Star, glow, type effects } from './astral/fx';

export const tarotBack='./assets/leagues/tarot-back.svg';

// A dark enamel channel between two polished lips. Bake all three bands,
// the engraved divisions and the constellation into the same hardware batches.
function armillary(){
  const k=hardware();
  function band(radius:number,width:number,tilt:number,pitch:number,divisions:number){
    const mount=(g)=>g.rotateZ(tilt).rotateX(pitch);
    function rim(profile:number[][],tint:number){
      const section=profile.map(([r,h])=>new THREE.Vector2(radius+r,h));
      k.part(mount(new THREE.LatheGeometry(section,80)),tint);
    }
    const edge=width/2;
    const inset=edge-1.1;
    rim([[-edge,-.7],[-edge+.35,-1],[edge-.35,-1],[edge,-.7],[edge,1.15]],0x765034);
    rim([[edge,1.15],[edge-.4,1.65],[inset,1.65],[inset,1.18]],bronze);
    rim([[inset,1.18],[-inset,1.18]],0x1d192b);
    rim([[-inset,1.18],[-inset,1.65],[-edge+.4,1.65],[-edge,1.15],[-edge,-.7]],bronze);
    for(let i=0;i<divisions;i++){
      const a=i*tau/divisions;
      const tick=i%4===0
        ?new THREE.OctahedronGeometry(1).scale(1.25,.55,edge-.5)
        :new THREE.BoxGeometry(.48,.32,i%2?edge*.65:edge);
      k.part(mount(tick.translate(0,1.32,radius).rotateY(a)),i%4?bronze:ivory);
    }
  }
  band(80,8,0,-.12,96);
  band(71,6,.68,-.08,64);
  band(64,5,-.72,-.1,64);
  const stars:Point[]=[[-39,1,27],[-52,15,19],[-55,40,9],[-69,49,1],[-56,58,-6],[-46,44,0],[-55,40,9]];
  for(let i=1;i<stars.length;i++){
    k.pin(0xffdd94,stars[i-1],stars[i],.28,.28,true,5);
    k.stud(0xffecb2,stars[i-1],i===3?1.8:1.26,true);
  }
  return k.finish(.48);
}

export function tarotNode(){
  const root=new THREE.Group(),k=hardware();
  k.box(bronze,[0,0,0],[68,110,3.8],1.6);
  k.box(0xc780eb,[0,0,0],[66.5,109,4],.9,0,true);
  for(const s of [-1,1]){
    k.shard(gold,[s*33,0,0],[3.3,5,3]);
    k.shard(ivory,[s*33,0,2.7],[1.3,2.7,.8],0,true);
    for(const y of [-1,1]) k.shard(gold,[s*31,y*51,0],[3,4,2.5],s*y*.65);
  }
  const pivot=k.finish();
  const map=new THREE.TextureLoader().load(tarotBack);
  map.colorSpace=THREE.SRGBColorSpace;
  const gilded=new THREE.MeshBasicMaterial({map,toneMapped:false});
  const panel=new THREE.PlaneGeometry(64,106);
  const back=new THREE.Mesh(panel,gilded),front=new THREE.Mesh(panel,cardPaint(0));
  back.position.z=2.1;
  front.position.z=-2.1;
  front.rotation.y=Math.PI;
  pivot.add(back,front);
  // Clones share all buffers and paints. Each node has independent pivots.
  const orbit=new THREE.InstancedMesh(panel,gilded.clone(),6);
  orbit.boundingSphere=new THREE.Sphere(new THREE.Vector3(),115);
  root.add(pivot,armillary(),orbit);
  return root;
}

let satellite;
export function poseTarotNode(root,index:number,time:number,turn:number,fx:ReturnType<typeof effects>){
  const [pivot,rings,orbit]=root.children;
  pivot.children.at(-1).material=cardPaint(index);
  pivot.rotation.set(-.42,Math.PI*turn*turn*(3-2*turn),.05*Math.sin(time));
  // Retract the mechanism as the card turns to expose the painted face.
  const open=1-turn*turn;
  rings.visible=orbit.visible=open>0;
  if(!open) return;
  rings.scale.setScalar(.91*open);
  rings.rotation.y=.10*Math.sin(time*.6);
  const {x,y,z}=root.position,light=glow('#ffe097');
  satellite??=new THREE.Object3D();
  for(let i=0;i<orbit.count;i++){
    const a=time*.42+i*tau/orbit.count;
    satellite.rotation.set(-.51,.75*Math.sin(a+.6),.26*Math.cos(a));
    satellite.scale.setScalar(.19*open);
    let lastX=0,lastY=0,lastZ=0;
    for(let j=0;j<=8;j++){
      const b=a-j*.085,c=Math.cos(b)*open,s=Math.sin(b)*open;
      const dx=88*c,dy=29*c+24*s,dz=78*s;
      if(j===0){
        satellite.position.set(dx,dy,dz);
        satellite.updateMatrix();
        orbit.setMatrixAt(i,satellite.matrix);
      }else{
        fx.sprite(Trail,x+lastX,y+lastY,z+lastZ,1.6,light,open*(9-j)*.072,2*(dx-lastX),2*(dy-lastY),2*(dz-lastZ));
        if(j===3||j===7) fx.sprite(Star,x+dx,y+dy+3*Math.sin(a*7+j),z+dz,j===3?9:4,light,open*.85);
      }
      lastX=dx;lastY=dy;lastZ=dz;
    }
  }
  orbit.instanceMatrix.needsUpdate=true;
}
