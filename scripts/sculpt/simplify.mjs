// Quadric edge collapse. Vertices collapse onto an existing endpoint, so colour,
// material and skin weights stay exact at every level of detail.
export function simplify(m,target){
  const n=m.pos.length/3,P=m.pos,tri=Uint32Array.from(m.idx),T=tri.length/3,Q=new Float64Array(n*10),alive=new Uint8Array(T).fill(1);
  const head=Array.from({length:n},()=>[]);
  const nrm=(a,b,c)=>{const ux=P[b*3]-P[a*3],uy=P[b*3+1]-P[a*3+1],uz=P[b*3+2]-P[a*3+2],vx=P[c*3]-P[a*3],vy=P[c*3+1]-P[a*3+1],vz=P[c*3+2]-P[a*3+2];
    return [uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];};
  for(let t=0;t<T;t++){const [a,b,c]=[tri[t*3],tri[t*3+1],tri[t*3+2]];let [x,y,z]=nrm(a,b,c);const l=Math.hypot(x,y,z)||1e-9;x/=l;y/=l;z/=l;const d=-(x*P[a*3]+y*P[a*3+1]+z*P[a*3+2]),w=l*.5;
    const q=[x*x,x*y,x*z,x*d,y*y,y*z,y*d,z*z,z*d,d*d];for(const v of [a,b,c]){head[v].push(t);for(let i=0;i<10;i++)Q[v*10+i]+=q[i]*w;}}
  const err=(u,v)=>{const x=P[v*3],y=P[v*3+1],z=P[v*3+2],q=i=>Q[u*10+i]+Q[v*10+i];
    const e=q(0)*x*x+2*q(1)*x*y+2*q(2)*x*z+2*q(3)*x+q(4)*y*y+2*q(5)*y*z+2*q(6)*y+q(7)*z*z+2*q(8)*z+q(9);
    // Colour and glow edges are part of the silhouette at gameplay distance.
    let c=0;for(let i=0;i<3;i++)c+=Math.abs(m.col[u*3+i]-m.col[v*3+i]);c+=Math.abs(m.mat[u*4+2]-m.mat[v*4+2]);
    const d=(P[u*3]-x)**2+(P[u*3+1]-y)**2+(P[u*3+2]-z)**2;return Math.max(0,e)+d*(.0006+c*.00003);};
  const H=[],ver=new Uint32Array(n),dead=new Uint8Array(n);
  const push=h=>{let i=H.push(h)-1;while(i){const p=i-1>>1;if(H[p][0]<=h[0])break;H[i]=H[p];i=p;}H[i]=h;};
  const pop=()=>{const r=H[0],h=H.pop();if(H.length){let i=0;for(;;){let c=i*2+1;if(c>=H.length)break;if(c+1<H.length&&H[c+1][0]<H[c][0])c++;if(H[c][0]>=h[0])break;H[i]=H[c];i=c;}H[i]=h;}return r;};
  const edge=(a,b)=>{const x=err(a,b),y=err(b,a);push(x<y?[x,a,b,ver[a],ver[b]]:[y,b,a,ver[b],ver[a]]);};
  for(let t=0;t<T;t++)for(let k=0;k<3;k++){const a=tri[t*3+k],b=tri[t*3+(k+1)%3];if(a<b)edge(a,b);}
  let left=T;
  while(left>target&&H.length){
    const [,u,v,a,b]=pop();if(dead[u]||dead[v]||ver[u]!==a||ver[v]!==b)continue;
    let ok=true;
    for(const t of head[u]){if(!alive[t])continue;const f=[tri[t*3],tri[t*3+1],tri[t*3+2]];if(f.includes(v))continue;const o=nrm(...f),q=nrm(...f.map(x=>x===u?v:x));
      const l=Math.hypot(...o)*Math.hypot(...q);if(o[0]*q[0]+o[1]*q[1]+o[2]*q[2]<.12*l){ok=false;break;}}
    if(!ok)continue;
    dead[u]=1;for(let i=0;i<10;i++)Q[v*10+i]+=Q[u*10+i];ver[v]++;
    for(const t of head[u]){if(!alive[t])continue;if(tri[t*3]===v||tri[t*3+1]===v||tri[t*3+2]===v){alive[t]=0;left--;continue;}
      for(let k=0;k<3;k++)if(tri[t*3+k]===u)tri[t*3+k]=v;head[v].push(t);}
    head[v]=head[v].filter(t=>alive[t]);const seen=new Set([v]);
    for(const t of head[v])for(let k=0;k<3;k++){const w=tri[t*3+k];if(!seen.has(w)){seen.add(w);edge(v,w);}}
  }
  const map=new Int32Array(n).fill(-1),src=[],idx=[];
  for(let t=0;t<T;t++)if(alive[t])for(let k=0;k<3;k++){const v=tri[t*3+k];if(map[v]<0){map[v]=src.length;src.push(v);}idx.push(map[v]);}
  const take=(a,w)=>{const o=new a.constructor(src.length*w);src.forEach((v,i)=>{for(let k=0;k<w;k++)o[i*w+k]=a[v*w+k];});return o;};
  return {pos:take(m.pos,3),nor:take(m.nor,3),col:take(m.col,3),mat:take(m.mat,4),joi:take(m.joi,4),wei:take(m.wei,4),idx:Uint32Array.from(idx)};
}
