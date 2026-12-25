import type { Sculpture } from './monsterSculpt';
import type { MonsterLook } from '../data/monsterLooks';
import { emission, makeMonster } from './monsterModels';

// Bake once per appearance and pose, including when Three.js failed to load.
// A small depth buffer keeps crossing limbs and weapons in the correct order.
export function bakeMonster(ctx:CanvasRenderingContext2D,look:MonsterLook,frame:number) {
  const size=ctx.canvas.width;
  bakeSculpture(ctx,makeMonster(look,true),({joint,xyz,pivot,side},points)=>{
    // 0 idle, 1 and 2 steps, 3 attack, 4 and 5 attack while stepping.
    const attack=frame>=3;
    if(joint==='arrow' && attack) return;
    const move=frame===2||frame===5?-1:frame===4?1:frame;
    const angle=joint==='arm'&&look.kind!=='marksman'?(attack?-.84:move*side*.2):joint==='leg'?-move*side*.24:
      joint==='wing'?move*.35:joint==='quills'&&attack?-.35:0;
    const cos=Math.cos(angle), sin=Math.sin(angle);
    for(let i=0;i<xyz.length;i+=3) {
      const x=xyz[i]+pivot[0], y=xyz[i+1]*cos-xyz[i+2]*sin+pivot[1], z=xyz[i+1]*sin+xyz[i+2]*cos+pivot[2];
      const dz=z*.91-x*.415;
      points.push({x:size*(.5+(x*.91+z*.415)/76), y:size*(.7-(y*.81-dz*.586)/76), d:(dz*.81+y*.586)*size/76});
    }
  });
}

type Vertex = {x:number,y:number,d:number};
export function bakeSculpture(ctx:CanvasRenderingContext2D,parts:Sculpture,
  project:(part:Sculpture[number],points:Vertex[])=>void) {
  const size=ctx.canvas.width;
  const image=ctx.createImageData(size,size), pixels=image.data;
  const depth=new Float32Array(size*size).fill(-Infinity);
  for(const part of parts) {
    const {indices,colors}=part;
    const points:Vertex[]=[];
    project(part,points);
    if(!points.length) continue;
    for(let i=0;i<indices.length;i+=3){
      const a=points[indices[i]],b=points[indices[i+1]],c=points[indices[i+2]];
      const ux=b.x-a.x, uy=b.y-a.y, uz=b.d-a.d, vx=c.x-a.x, vy=c.y-a.y, vz=c.d-a.d;
      const area=ux*vy-uy*vx;
      if(Math.abs(area)<.001) continue;
      const left=Math.max(0,Math.ceil(Math.min(a.x,b.x,c.x))), right=Math.min(size-1,Math.max(a.x,b.x,c.x));
      const top=Math.max(0,Math.ceil(Math.min(a.y,b.y,c.y))), bottom=Math.min(size-1,Math.max(a.y,b.y,c.y));
      const color=colors[indices[i]], nx=uy*vz-uz*vy,ny=uz*vx-ux*vz;
      const shade=color>=emission?1.38:.52+.7*Math.max(0,Math.sign(area)*(.55*area-.5*nx-.67*ny)/Math.hypot(nx,ny,area));
      for(let y=top;y<=bottom;y++) for(let x=left;x<=right;x++){
        const u=((x-a.x)*vy-(y-a.y)*vx)/area, v=(ux*(y-a.y)-uy*(x-a.x))/area;
        if(u<0 || v<0 || u+v>1) continue;
        const idx=y*size+x,d=a.d+u*uz+v*vz;
        if(d<=depth[idx]) continue;
        depth[idx]=d;
        pixels[idx*4]=(color>>16&255)*shade;
        pixels[idx*4+1]=(color>>8&255)*shade;
        pixels[idx*4+2]=(color&255)*shade;
        pixels[idx*4+3]=255;
      }
    }
  }
  ctx.putImageData(image,0,0);
}
