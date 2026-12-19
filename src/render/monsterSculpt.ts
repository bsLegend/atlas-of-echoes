// Model space is Y up, facing +Z. Each batch is rigid around its own pivot.
// Keep the source independent of WebGL so Canvas can bake the same silhouettes.
export type Point = [number, number, number];
type Ring = [number, number, number, number, number?];
type Joint = 'body'|'head'|'waist'|'forearm'|'grip'|'staff'|'shin'|'boot'|'leg'|'arm'|'wing'|'cape'|'halo'|'quills'|'bowstring'|'arrow';
export function sculpt(fine: boolean, distant = false) {
  function batch(joint: Joint, pivot: Point, side: number, offset: number) {
    return { joint, pivot, side, offset, xyz:[] as number[], colors:[] as number[], indices:[] as number[] };
  }
  const body = batch('body',[0,0,0],0,0), parts = [body];
  let b = body;
  function joint(name: Joint, pivot: Point, side=0, offset=0) {
    b = batch(name,pivot,side,offset);
    parts.push(b);
  }
  function vertex(x:number,y:number,z:number,c:number) {
    b.xyz.push(x-b.pivot[0],y-b.pivot[1],z-b.pivot[2]);
    b.colors.push(c);
  }

  // Sweep elliptical sections along a spine. Keep the cross-section orientation
  // continuous by projecting the previous transverse axis onto the next plane.
  function sweep(c:number, rings:Ring[], sides=fine?9:5, vertical=false) {
    if(distant) sides = rings.every(r=>r[3]<=2.1) ? 3 : 4;
    else if(!fine && sides!==6) sides=Math.min(sides,4);
    let ux=1,uy=0,uz=0;
    for (let i=0;i<rings.length;i++) {
      const [x,y,z,w,d=w]=rings[i], a=rings[Math.max(0,i-1)], h=rings[Math.min(i+1,rings.length-1)];
      let dx=vertical?0:h[0]-a[0],dy=vertical?1:h[1]-a[1],dz=vertical?0:h[2]-a[2];
      const len=Math.hypot(dx,dy,dz)||1;
      dx/=len; dy/=len; dz/=len;
      if (!i && Math.abs(dx)>.9) { ux=0; uy=1; }
      const dot=dx*ux+dy*uy+dz*uz;
      ux-=dot*dx; uy-=dot*dy; uz-=dot*dz;
      const mag=Math.hypot(ux,uy,uz)||1;
      ux/=mag; uy/=mag; uz/=mag;
      const vx=dy*uz-dz*uy,vy=dz*ux-dx*uz,vz=dx*uy-dy*ux;
      const start=b.colors.length;
      for(let j=0;j<sides;j++){
        const angle=j*2*Math.PI/sides, u=Math.cos(angle)*w,v=Math.sin(angle)*d;
        vertex(x+ux*u+vx*v,y+uy*u+vy*v,z+uz*u+vz*v,c);
        const k=start+j,l=start+(j+1)%sides;
        if(i && rings[i-1][3]) b.indices.push(k-sides,l-sides,k);
        if(i && w) b.indices.push(k,l-sides,l);
        if((fine || w>1.8) && j>0 && j<sides-1) {
          if(!i && w) b.indices.push(start,l,k);
          if(i===rings.length-1 && w) b.indices.push(start,k,l);
        }
      }
    }
  }
  function oval(c:number,x:number,y:number,z:number,w:number,h:number,d=w) {
    if(!fine && w<(distant ? 3.2 : 2.1)) {
      sweep(c,[[x,y-h,z,0],[x,y,z,w*1.24,d*1.24],[x,y+h,z,0]],4,true);
      return;
    }
    const rings:Ring[]=[];
    const count=fine?6:3;
    for(let i=0;i<=count;i++){
      const angle=Math.PI*i/count, r=i===count?0:Math.sin(angle);
      rings.push([x,y-h*Math.cos(angle),z,w*r,d*r]);
    }
    sweep(c,rings,fine?10:w>=4?6:5,true);
  }
  // Raised, double-sided panels for blades, membranes and hanging cloth.
  function panel(c:number, points:Point[], relief=.55) {
    const base=b.colors.length, n=points.length;
    let x=0,y=0,z=0;
    for(const p of points){ vertex(...p,c); x+=p[0]; y+=p[1]; z+=p[2]; }
    vertex(x/n,y/n,z/n+relief,c);
    vertex(x/n,y/n,z/n-relief,c);
    for(let i=0;i<n;i++){
      const a=base+i,h=base+(i+1)%n;
      b.indices.push(a,h,base+n,h,a,base+n+1);
    }
  }
  function loop(c:number,x:number,y:number,z:number,r:number,width:number) {
    const rings:Ring[]=[];
    const segments = distant ? 10 : 20;
    for(let i=0;i<=segments;i++) rings.push([x+r*Math.cos(i*2*Math.PI/segments),y,z+r*Math.sin(i*2*Math.PI/segments),width]);
    sweep(c,rings,5);
  }
  return {parts, joint, torso:()=>{b=body;}, sweep, oval, panel, loop};
}
export type Sculpture = ReturnType<typeof sculpt>['parts'];
