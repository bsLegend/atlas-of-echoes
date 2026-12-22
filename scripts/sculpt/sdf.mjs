// Signed-distance sculpting kit. Each piece is meshed alone with surface nets,
// then gets gradient normals, baked occlusion, edge wear and skin weights.
const {hypot,min,max,abs,sin,cos,sqrt,PI}=Math;
const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x, mix=(a,b,t)=>a+(b-a)*t;
const V=(f,lo,hi)=>({f,lo,hi});
export const sph=(c,r)=>V((x,y,z)=>hypot(x-c[0],y-c[1],z-c[2])-r,c.map(v=>v-r),c.map(v=>v+r));
export const ell=(c,r)=>V((x,y,z)=>{
  const a=(x-c[0])/r[0],b=(y-c[1])/r[1],d=(z-c[2])/r[2],k=hypot(a,b,d),g=hypot(a/r[0],b/r[1],d/r[2]);
  return g<1e-6?-min(...r):k*(k-1)/g;
},c.map((v,i)=>v-r[i]),c.map((v,i)=>v+r[i]));
export const cap=(a,b,r,s=r)=>{
  const d=b.map((v,i)=>v-a[i]),l=d[0]**2+d[1]**2+d[2]**2||1,m=max(r,s);
  return V((x,y,z)=>{const u=x-a[0],v=y-a[1],w=z-a[2],t=clamp((u*d[0]+v*d[1]+w*d[2])/l);
    return hypot(u-d[0]*t,v-d[1]*t,w-d[2]*t)-mix(r,s,t);},a.map((v,i)=>min(v,b[i])-m),a.map((v,i)=>max(v,b[i])+m));
};
export const box=(c,h,r=.2)=>V((x,y,z)=>{
  const a=abs(x-c[0])-h[0]+r,b=abs(y-c[1])-h[1]+r,d=abs(z-c[2])-h[2]+r;
  return hypot(max(a,0),max(b,0),max(d,0))+min(max(a,b,d),0)-r;
},c.map((v,i)=>v-h[i]),c.map((v,i)=>v+h[i]));
// ring around the y axis, elliptical in plan
export const ring=(c,rx,rz,w,h)=>V((x,y,z)=>{
  const a=(x-c[0])/rx,b=(z-c[2])/rz,k=hypot(a,b),g=hypot(a/rx,b/rz)||1e-6;
  const q=abs(k*(k-1)/g)-w,e=abs(y-c[1])-h,r=min(w,h)*.7;
  return hypot(max(q+r,0),max(e+r,0))+min(max(q+r,e+r),0)-r;
},[c[0]-rx-w,c[1]-h,c[2]-rz-w],[c[0]+rx+w,c[1]+h,c[2]+rz+w]);
export const cyl=(c,r,h,e=.3)=>V((x,y,z)=>{const q=hypot(x-c[0],z-c[2])-r+e,p=abs(y-c[1])-h+e;
  return hypot(max(q,0),max(p,0))+min(max(q,p),0)-e;},[c[0]-r,c[1]-h,c[2]-r],[c[0]+r,c[1]+h,c[2]+r]);
export const bb=ps=>[ps.reduce((a,p)=>a.map((v,i)=>min(v,p.lo[i])),[1e9,1e9,1e9]),ps.reduce((a,p)=>a.map((v,i)=>max(v,p.hi[i])),[-1e9,-1e9,-1e9])];
export const U=(k,...ps)=>{const [lo,hi]=bb(ps);return V((x,y,z)=>{
  let d=ps[0].f(x,y,z);
  for(let i=1;i<ps.length;i++){const e=ps[i].f(x,y,z),h=max(k-abs(d-e),0)/(k||1);d=min(d,e)-h*h*k*.25;}
  return d;},lo.map(v=>v-k*.3),hi.map(v=>v+k*.3));};
export const cut=(k,a,...bs)=>V((x,y,z)=>{let d=a.f(x,y,z);
  for(const b of bs){const e=-b.f(x,y,z),h=max(k-abs(d-e),0)/(k||1);d=max(d,e)+h*h*k*.25;}return d;},a.lo,a.hi);
export const I=(k,a,b)=>V((x,y,z)=>{const d=a.f(x,y,z),e=b.f(x,y,z),h=max(k-abs(d-e),0)/(k||1);return max(d,e)+h*h*k*.25;},
  a.lo.map((v,i)=>max(v,b.lo[i])),a.hi.map((v,i)=>min(v,b.hi[i])));
export const shell=(a,off,t)=>V((x,y,z)=>abs(a.f(x,y,z)-off)-t,a.lo.map(v=>v-off-t),a.hi.map(v=>v+off+t));
export const disp=(a,g,m=1)=>V((x,y,z)=>a.f(x,y,z)+g(x,y,z),a.lo.map(v=>v-m),a.hi.map(v=>v+m));
export const rot=(a,axis,ang,o)=>{ // rotates the shape about pivot o
  const [i,j]=[[1,2],[2,0],[0,1]]['xyz'.indexOf(axis)],c=cos(ang),s=sin(ang);
  const fwd=p=>{const q=[...p],u=p[i]-o[i],v=p[j]-o[j];q[i]=o[i]+u*c-v*s;q[j]=o[j]+u*s+v*c;return q;};
  const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
  for(let n=0;n<8;n++){const q=fwd([n&1?a.hi[0]:a.lo[0],n&2?a.hi[1]:a.lo[1],n&4?a.hi[2]:a.lo[2]]);q.forEach((v,k)=>{lo[k]=min(lo[k],v);hi[k]=max(hi[k],v);});}
  return V((x,y,z)=>{const p=[x,y,z],u=p[i]-o[i],v=p[j]-o[j];p[i]=o[i]+u*c+v*s;p[j]=o[j]-u*s+v*c;return a.f(p[0],p[1],p[2]);},lo,hi);
};
// chain of tapered capsules through points [x,y,z,r]
export const chain=(k,...pts)=>U(k,...pts.slice(1).map((b,i)=>cap(pts[i].slice(0,3),b.slice(0,3),pts[i][3],b[3])));
const hash=(x,y,z)=>{let n=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,1274126177);n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967296;};
export function noise(x,y,z){
  const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);let u=x-i,v=y-j,w=z-k;
  u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);
  const h=(a,b,c)=>hash(i+a,j+b,k+c);
  return mix(mix(mix(h(0,0,0),h(1,0,0),u),mix(h(0,1,0),h(1,1,0),u),v),mix(mix(h(0,0,1),h(1,0,1),u),mix(h(0,1,1),h(1,1,1),u),v),w);
}
export const fbm=(x,y,z)=>noise(x,y,z)*.55+noise(x*2.1,y*2.1,z*2.1)*.3+noise(x*4.3,y*4.3,z*4.3)*.15;

function nets(f,lo,hi,h){
  lo=lo.map(v=>v-h*2);const n=lo.map((v,i)=>Math.ceil((hi[i]+h*2-v)/h)+1),[nx,ny,nz]=n;
  const g=new Float32Array(nx*ny*nz).fill(9),B=6;
  for(let bz=0;bz<nz;bz+=B)for(let by=0;by<ny;by+=B)for(let bx=0;bx<nx;bx+=B){
    const m=B/2*h,d=f(lo[0]+bx*h+m,lo[1]+by*h+m,lo[2]+bz*h+m);
    if(abs(d)>m*2.7){if(d<0)for(let z=bz;z<min(nz,bz+B);z++)for(let y=by;y<min(ny,by+B);y++)g.fill(-9,(z*ny+y)*nx+bx,(z*ny+y)*nx+min(nx,bx+B));continue;}
    for(let z=bz;z<min(nz,bz+B);z++)for(let y=by;y<min(ny,by+B);y++)for(let x=bx;x<min(nx,bx+B);x++)
      g[(z*ny+y)*nx+x]=f(lo[0]+x*h,lo[1]+y*h,lo[2]+z*h);
  }
  const id=new Int32Array(nx*ny*nz).fill(-1),pos=[],idx=[],sx=1,sy=nx,sz=nx*ny;
  const off=[0,1,sy,sy+1,sz,sz+1,sz+sy,sz+sy+1],ed=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
  for(let z=0;z<nz-1;z++)for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){
    const o=z*sz+y*sy+x;let s=0;for(let i=0;i<8;i++)if(g[o+off[i]]<0)s|=1<<i;
    if(!s||s===255)continue;
    let a=0,b=0,c=0,k=0;
    for(const [p,q] of ed){const u=g[o+off[p]],v=g[o+off[q]];if(u<0===v<0)continue;const t=u/(u-v);k++;
      a+=mix(p&1,q&1,t);b+=mix(p>>1&1,q>>1&1,t);c+=mix(p>>2,q>>2,t);}
    id[o]=pos.length/3;pos.push(lo[0]+(x+a/k)*h,lo[1]+(y+b/k)*h,lo[2]+(z+c/k)*h);
  }
  const quad=(a,b,c,d,fl)=>{if(a<0||b<0||c<0||d<0)return;fl?idx.push(a,b,c,a,c,d):idx.push(a,c,b,a,d,c);};
  for(let z=1;z<nz-1;z++)for(let y=1;y<ny-1;y++)for(let x=1;x<nx-1;x++){
    const o=z*sz+y*sy+x,s=g[o]<0;
    if(s!==g[o+sx]<0)quad(id[o-sy-sz],id[o-sz],id[o],id[o-sy],s);
    if(s!==g[o+sy]<0)quad(id[o-sx-sz],id[o-sx],id[o],id[o-sz],s);
    if(s!==g[o+sz]<0)quad(id[o-sx-sy],id[o-sy],id[o],id[o-sx],s);
  }
  return {pos,idx};
}
const lin=c=>{c/=255;return c<.04045?c/12.92:((c+.055)/1.055)**2.4;};
const rgb=h=>[h>>16&255,h>>8&255,h&255];
// piece: {s:shape, m:{c,rough,metal,emit,wear,vary,c2,pick}, b:bone | [bones], h:cell}
export function bake(pieces,bones,scaleH=1){
  const seg=bones.map(b=>{const kid=bones.find(k=>k.p===b.n&&k.main!==0);return [b.at,b.tip||kid?.at||b.at];});
  const bi=n=>bones.findIndex(b=>b.n===n);
  const P=[],N=[],C=[],M=[],J=[],W=[],X=[];
  for(const {s,m,b,h=.36,flip} of pieces){
    const cell=h*scaleH,{pos,idx}=nets(s.f,s.lo,s.hi,cell),base=P.length/3,e=cell*.6,E2=m.wearR||.55;
    const c0=rgb(m.c),c1=rgb(m.c2??m.c);
    for(let i=0;i<pos.length;i+=3){
      let x=pos[i],y=pos[i+1],z=pos[i+2];const f=s.f;
      let a=f(x+e,y,z)-f(x-e,y,z),q=f(x,y+e,z)-f(x,y-e,z),d=f(x,y,z+e)-f(x,y,z-e);const l=hypot(a,q,d)||1;a/=l;q/=l;d/=l;
      const o=f(x,y,z);x-=a*o*.8;y-=q*o*.8;z-=d*o*.8;
      const cur=(f(x+E2,y,z)+f(x-E2,y,z)+f(x,y+E2,z)+f(x,y-E2,z)+f(x,y,z+E2)+f(x,y,z-E2))/6/E2; // >0 convex
      let ao=1;
      for(let k=1;k<=5;k++){const t=.35+k*k*.28,u=x+a*t,v=y+q*t,w=z+d*t;let dm=9;
        for(const r of pieces){const g=r.s;if(u<g.lo[0]-dm||v<g.lo[1]-dm||w<g.lo[2]-dm||u>g.hi[0]+dm||v>g.hi[1]+dm||w>g.hi[2]+dm)continue;dm=min(dm,g.f(u,v,w));}
        ao-=max(0,t-dm)/t*.24;}
      ao=clamp(ao,.12);
      const nz=fbm(x*.35,y*.35,z*.35),fine=noise(x*2.3,y*2.3,z*2.3);
      let t=m.pick?clamp(m.pick(x,y,z,nz)):0;
      const wear=(m.wear??.5)*clamp((cur-.13)*3.2+(fine-.5)*.35,0,1)*(cur>.1?1:0),cav=clamp(-cur*2.4,0,.6);
      const v=(1+(nz-.5)*(m.vary??.5)+(fine-.5)*.14)*(1-cav);
      const col=[0,1,2].map(k=>{const c=mix(c0[k],c1[k],t)*v;return clamp(mix(c,min(255,c*1.7+38),wear),0,255);});
      P.push(x,y,z);N.push(a,q,d);C.push(...col.map(c=>lin(c)*255));
      const em=typeof m.emit==='function'?m.emit(x,y,z,nz):m.emit||0;
      M.push(clamp((m.rough??.75)-wear*.25+(fine-.5)*.12,.05,1)*255,clamp(mix(m.metal||0,m.metal2??m.metal??0,t))*255,clamp(em)*255,ao*255);
      if(typeof b==='string'){J.push(bi(b),0,0,0);W.push(1,0,0,0);}
      else{const ds=b.map(n=>{const k=bi(n),[p,r]=seg[k],dx=r.map((v,i)=>v-p[i]),L=dx[0]**2+dx[1]**2+dx[2]**2||1;
          const t=clamp(((x-p[0])*dx[0]+(y-p[1])*dx[1]+(z-p[2])*dx[2])/L);
          return [k,1/(hypot(x-p[0]-dx[0]*t,y-p[1]-dx[1]*t,z-p[2]-dx[2]*t)+.4)**5];}).sort((a,b)=>b[1]-a[1]).slice(0,4);
        const S=ds.reduce((a,b)=>a+b[1],0);while(ds.length<4)ds.push([0,0]);J.push(...ds.map(d=>d[0]));W.push(...ds.map(d=>d[1]/S));}
    }
    for(let k=0;k<idx.length;k+=3)X.push(base+idx[k],base+idx[k+1],base+idx[k+2]);
  }
  return {pos:new Float32Array(P),nor:new Float32Array(N),col:Uint8Array.from(C,v=>v+.5),mat:Uint8Array.from(M,v=>v+.5),
    joi:Uint8Array.from(J),wei:Uint8Array.from(W,v=>v*255+.5),idx:new Uint32Array(X)};
}
export {clamp,mix};
