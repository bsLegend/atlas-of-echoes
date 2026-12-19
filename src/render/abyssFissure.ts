type TrailPoint = { x:number, y:number };
type CrackPoint = TrailPoint & { width:number, nx:number, ny:number };

// Coordinate-based variation keeps the breaks fixed while the chasm advances.
// Both renderers use the same split points and side branches.
export function fissureSegments(trail: TrailPoint[], start: number, emit:(a:CrackPoint,b:CrackPoint)=>void) {
  function random(n:number) {
    const value=Math.sin(n*132.73+78.233)*43758.5453;
    return value-Math.floor(value);
  }
  for(let i=Math.max(1,start);i<trail.length;i++) {
    const a=trail[i-1], b=trail[i];
    const dx=b.x-a.x, dy=b.y-a.y, len=Math.hypot(dx,dy);
    if(len<.01) continue;
    const nx=(a.y-b.y)/len, ny=dx/len;
    const seed=a.x*.31+a.y*.69;
    const steps=Math.max(2,Math.ceil(len/9));
    // Continue the preceding cross section exactly, even across buffer updates.
    let prev=i-2;
    while(prev>=0 && Math.hypot(a.x-trail[prev].x,a.y-trail[prev].y)<.01) prev--;
    const old = trail[prev];
    const d=old ? Math.hypot(a.x-old.x,a.y-old.y) : 1;
    let last: CrackPoint={x:a.x,y:a.y,width:5,nx:old ? (old.y-a.y)/d : nx,ny:old ? (a.x-old.x)/d : ny};
    for(let j=1;j<=steps;j++) {
      const t=j/steps;
      const offset=j===steps ? 0 : (random(seed+j)-.5)*Math.min(16,len*.65);
      const next={x:a.x+t*dx+nx*offset,y:a.y+t*dy+ny*offset,width:j===steps ? 5 : 2+random(seed-j)*6,nx,ny};
      emit(last,next);
      if(j===1 && len>10 && random(seed+5)>.22) {
        const side=random(seed)<.5 ? -1 : 1;
        const reach=21+random(seed+7)*25;
        const branch=(distance:number,shift:number,width:number): CrackPoint=>({
          x:next.x+nx*distance*side+ny*shift, y:next.y+ny*distance*side-nx*shift,
          nx:ny, ny:-nx, width
        });
        const base=branch(0,0,2.4), fork=branch(reach*.43,5,1.5);
        const kink=branch(reach*.66,-1,.86);
        emit(base,fork);
        emit(fork,kink);
        emit(kink,branch(reach,5,.02));
        if(random(seed+3)>.45) emit(fork,branch(reach*.88,18,.02));
      }
      last=next;
    }
  }
}

export function buildFissure() {
  const geo=new THREE.BufferGeometry();
  geo.setDrawRange(0,0);
  const mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({
    vertexColors:true,side:THREE.DoubleSide,toneMapped:false
  }));
  // The mesh grows in world coordinates without recomputing a bounding sphere per frame.
  mesh.frustumCulled=false;
  return mesh;
}

// Append to the existing buffers, growing only when needed. One draw call per trail.
export function updateFissure(mesh, trail: TrailPoint[]) {
  const state=mesh.userData, geo=mesh.geometry;
  if(state.trail!==trail || trail.length<state.length) {
    state.trail=trail;
    state.length=0;
    state.vertices=0;
    geo.setDrawRange(0,0);
  }
  if(trail.length===state.length) return;
  const vertices:number[]=[], colors:number[]=[];
  const basalt=new THREE.Color(0x100f16), rim=new THREE.Color(0x504b49);
  const edge=new THREE.Color(0x32e552), core=new THREE.Color(0xd0ff8d);
  function vertex(p: CrackPoint,x:number,z:number,y:number,c) {
    vertices.push(p.x+x,y,p.y+z);
    colors.push(c.r,c.g,c.b);
  }
  fissureSegments(trail,state.length,(a,b)=>{
    for(const side of [-1,1]) {
      function v(p:CrackPoint,scale:number,y:number,c) {
        const w=p.width*scale*side;
        vertex(p,p.nx*w,p.ny*w,y,c);
      }
      function band(w:number,h:number,c,outer:number,top:number,other) {
        v(a,w,h,c); v(a,outer,top,other); v(b,w,h,c);
        v(b,w,h,c); v(a,outer,top,other); v(b,outer,top,other);
      }
      band(0,2.25,core,.25,2.4,edge);
      band(.25,2.4,edge,.78,3.2,basalt);
      band(.78,3.2,basalt,1.32,1.3,basalt);
      if (a.width>=5 || b.width>=5) {
        // Raised, asymmetric shards along the banks, away from the luminous seam.
        const h=3+2*Math.sin(a.x+b.y+side);
        v(a,.8,3.3,basalt); v(b,.83,3.3,basalt); v(b,1.4,h,rim);
        v(a,.8,3.3,basalt); v(b,1.4,h,rim); v(a,1.8,1.2,basalt);
      }
    }
  });
  const required=state.vertices+vertices.length/3;
  if(required>(geo.attributes.position?.count ?? 0)) {
    const capacity=Math.max(2048,2**Math.ceil(Math.log2(required)));
    const previous=mesh.geometry;
    const next=new THREE.BufferGeometry();
    for(const key of ['position','color']) {
      const data=new Float32Array(capacity*3);
      if(previous.attributes[key]) data.set(previous.attributes[key].array);
      next.setAttribute(key,new THREE.BufferAttribute(data,3).setUsage(THREE.DynamicDrawUsage));
    }
    mesh.geometry=next;
    previous.dispose();
  }
  if(vertices.length) {
    for(const [key,data] of [['position',vertices],['color',colors]] as const) {
      const attr=mesh.geometry.attributes[key];
      attr.array.set(data,state.vertices*3);
      attr.addUpdateRange(state.vertices*3,data.length);
      attr.needsUpdate=true;
    }
  }
  state.vertices=required;
  state.length=trail.length;
  mesh.geometry.setDrawRange(0,required);
}
