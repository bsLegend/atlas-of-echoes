// Weapons, garments and ornaments shared by the ascendancy figures.
import {sph,ell,cap,box,ring,cyl,U,cut,I,shell,disp,rot,chain,noise} from './sdf.mjs';
import {LR,fur,folds,wrinkle,GOLD,LEATHER,BONE} from './shared.mjs';
import {humanoid} from './skeleton.mjs';
import {lames as plates,plateArms as armPlates} from './armor.mjs';
const {sin,cos,atan2,hypot,abs,PI,max,min,sqrt,sign}=Math;

export const start=o=>{const P=[];return {B:humanoid(o),P,add:(s,m,b,h)=>P.push({s,m,b,h})};};
export const seams=(s,off,w,...cuts)=>I(.15,shell(s,off,w),U(0,...cuts));
export const gemAt=(c,r,k=1)=>({f:(x,y,z)=>(abs(x-c[0])*.9+abs(y-c[1])*.62+abs(z-c[2])*.9*k-r)*.66,lo:c.map(v=>v-r*1.7),hi:c.map(v=>v+r*1.7)});
export const HAIR={c:0xe2b964,rough:.55,wear:.5,vary:.55,c2:0x9a6a2a,pick:(x,y,z,n)=>(n-.45)*4};
/** Evenly lit glowing matter, fading from c to c2. */
export const glow=(c,c2,pick,emit=.5)=>({c,c2,pick,emit,rough:.3,wear:0,vary:.1});
export const cloth=(c,c2,top=22,k=.05)=>({c,c2,rough:.88,wear:.35,vary:.5,pick:(x,y)=>(top-y)*k});
/** Where a closed fist holds a weapon: the grip runs along z. */
export const GRIP=[15.7,27.6,3.3];

// ---- Outlines: 2D shapes given bevelled thickness ----
const segment=(u,v,a,b)=>{const x=b[0]-a[0],y=b[1]-a[1],p=u-a[0],q=v-a[1],t=max(0,min(1,(p*x+q*y)/(x*x+y*y||1)));return hypot(p-x*t,q-y*t);};
export function poly(p){
  const n=p.length;
  return {lo:[0,1].map(i=>min(...p.map(q=>q[i]))),hi:[0,1].map(i=>max(...p.map(q=>q[i]))),d(u,v){
    let d=1e9,s=1;
    for(let i=0,j=n-1;i<n;j=i++){const a=p[i],b=p[j];d=min(d,segment(u,v,a,b));
      const c=v>=a[1],e=v<b[1],g=(b[0]-a[0])*(v-a[1])>(b[1]-a[1])*(u-a[0]);if(c&&e&&g||!c&&!e&&!g)s=-s;}
    return s*d;}};
}
/** Closed Catmull-Rom outline. A third value of 1 keeps a corner sharp. */
export function curve(p,n=5){
  const o=[],at=i=>p[(i+p.length)%p.length];
  for(let i=0;i<p.length;i++){const b=at(i),c=at(i+1),a=b[2]?b:at(i-1),d=c[2]?c:at(i+2);
    for(let k=0;k<n;k++){const t=k/n;o.push([0,1].map(j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t**3)));}}
  return poly(o);
}
/** Extrudes an outline along an axis ('x' reads it as z,y). k is the bevel slope, e the edge thickness. */
export function slab(axis,P,at,{t=.5,k=.4,e=.06,bend=()=>0,m=0}={}){
  const lo=P.lo.map(v=>v-.5),hi=P.hi.map(v=>v+.5),r=t+.4+m;
  const f=(u,v,w)=>{const d=P.d(u,v);return max(d,(abs(w-at-bend(u,v))-min(t,e-d*k))*.85)*.85;};
  if(axis==='x')return {f:(x,y,z)=>f(z,y,x),lo:[at-r,lo[1],lo[0]],hi:[at+r,hi[1],hi[0]]};
  if(axis==='z')return {f:(x,y,z)=>f(x,y,z),lo:[lo[0],lo[1],at-r],hi:[hi[0],hi[1],at+r]};
  return {f:(x,y,z)=>f(x,z,y),lo:[lo[0],at-r,lo[1]],hi:[hi[0],at+r,hi[1]]};
}
export const inset=(P,n)=>({lo:P.lo.map(v=>v+n),hi:P.hi.map(v=>v-n),d:(u,v)=>P.d(u,v)+n});
export const rim=(P,w)=>({lo:P.lo,hi:P.hi,d:(u,v)=>{const d=P.d(u,v);return max(d,-d-w);}});
export const arc=(x,y,r,a,b,n=8,q=r)=>Array.from({length:n+1},(_,i)=>{const t=a+(b-a)*i/n;return [x+r*cos(t),y+q*sin(t)];});
/** Lines of width w as an outline, mirrored across x when asked. */
export function strokes(paths,w,mirror=false){
  const all=mirror?[...paths,...paths.map(p=>p.map(([u,v])=>[-u,v]))]:paths,pts=all.flat();
  return {lo:[0,1].map(i=>min(...pts.map(q=>q[i]))-w),hi:[0,1].map(i=>max(...pts.map(q=>q[i]))+w),d(u,v){let d=1e9;
    for(const p of all)for(let i=1;i<p.length;i++)d=min(d,segment(u,v,p[i-1],p[i]));return d-w;}};
}
/** Inlay following the surface of a shape. side: 'front', 'back', 'L', 'R'. */
export function etch(body,S,side='front',off=.1,t=.24){
  const x=side==='L'||side==='R',s=side==='back'||side==='R'?-1:1,sh=shell(body,off,t);
  const mask={f:(a,b,c)=>x?max(S.d(c,b),-a*s):max(S.d(a,b),-c*s),lo:x?[-99,S.lo[1],S.lo[0]]:[S.lo[0],S.lo[1],-99],hi:x?[99,S.hi[1],S.hi[0]]:[S.hi[0],S.hi[1],99]};
  return I(.05,sh,mask);
}
/** Distance to the nearest crack of a cellular pattern. */
export function cracks(x,y,z){
  const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);let a=9,b=9;
  for(let u=-1;u<2;u++)for(let v=-1;v<2;v++)for(let w=-1;w<2;w++){const p=i+u,q=j+v,r=k+w,h=s=>{const n=sin(p*127.1+q*311.7+r*74.7+s)*43758.5453;return n-Math.floor(n);};
    const d=hypot(p+h(0)-x,q+h(1.7)-y,r+h(3.1)-z);if(d<a){b=a;a=d;}else if(d<b)b=d;}
  return b-a;
}
export const place=(s,o)=>({f:(x,y,z)=>s.f(x-o[0],y-o[1],z-o[2]),lo:s.lo.map((v,i)=>v+o[i]),hi:s.hi.map((v,i)=>v+o[i])});
export const spike=(at,d,len,r=1)=>{const l=hypot(...d);return cap(at,at.map((v,i)=>v+d[i]/l*len),r,.05);};

export const lames=(add,o)=>plates(add,{thick:.95,...o});
/** Thin band around a tube, t of the way from a to b. */
export function band(a,b,r,t,w=.4,off=.3){
  const d=b.map((v,i)=>v-a[i]),l=hypot(...d),u=d.map(v=>v/l),o=a.map((v,i)=>v+d[i]*t),s=cap(a,b,r);
  return {f:(x,y,z)=>max(abs(s.f(x,y,z)-off)-.32,abs((x-o[0])*u[0]+(y-o[1])*u[1]+(z-o[2])*u[2])-w),lo:s.lo.map(v=>v-1),hi:s.hi.map(v=>v+1)};
}
export function plateArms(add,{trim=GOLD,plate,w=1,sides=LR,...o}={}){
  armPlates(add,{plate,trim:plate,w,sides,...o});
  for(const [s,k] of sides) for(const t of [-.02,.9]) add(band([s*14.2,34.6,0],[s*15.3,31.2,1.8],(2.9-.45*t)*w,t,.42,.12),trim,'fore'+k,.2);
}

// ---- Bodies ----
export const bareTorso=(w=1)=>U(2.2,ell([0,40.5,.2],[8.2*w,6,5.2]),ell([0,34,.4],[6*w,5.5,4.3]),ell([0,28.5,0],[6*w,4,4.6]),
  ...LR.flatMap(([s])=>[ell([s*3.6*w,41.6,3.6],[4*w,2.9,2.2]),ell([s*5.8*w,43.6,-1],[4.4*w,2.8,3.4]),ell([s*4.2*w,38.8,-3.4],[3.2*w,4.6,2]),ell([s*2.4*w,43.6,-3.6],[2.6,2.8,1.8])]),cap([0,44,0],[0,48.4,.5],2.9),
  ...LR.flatMap(([s])=>[36,33.2,30.6].map(y=>ell([s*1.6,y,4.2],[1.45,1.15,.85]))));
export function bareArms(add,skin,{sides=LR,w=1}={}){
  for(const [s,k] of sides) add(U(1.4,ell([s*9.6,43.6,0],[3.6*w,3.9*w,3.6*w]),cap([s*10.4,42,-.3],[s*13.2,37.6,-1.3],2.9*w,2.4*w),ell([s*12.1,40,1],[2.1*w,2.8,1.9*w]),ell([s*12.2,40.2,-1.8],[1.9*w,2.7,1.7*w]),
    cap([s*13.6,37,-1.4],[s*15.4,30.6,2.1],2.5*w,1.7*w),ell([s*14.3,35,.2],[2.6*w,3,2.5*w])),skin,['chest','arm'+k,'fore'+k],.33);
}
export function fists(add,m,sides=LR){
  for(const [s,k] of sides) add(U(.8,ell([s*15.7,28.6,3.1],[1.8,2,2]),...[0,1,2,3].map(i=>cap([s*16.6,27.6,1.7+i*.95],[s*14.7,27,1.8+i*.95],.6)),cap([s*14.4,28.8,4.4],[s*15.4,27,5.2],.6,.5)),m,'hand'+k,.22);
}
export function bracers(add,m,trim,{sides=LR,w=1,wraps=0}={}){
  for(const [s,k] of sides){
    add(disp(cap([s*14.1,35,-.2],[s*15.4,30.9,2],2.85*w,2.25*w),(x,y,z)=>wraps?.16*sin(y*3.4+x):0,.2),m,'fore'+k,.26);
    if(trim)for(const t of [.02,.94]) add(cap([s*(14.1+1.3*t),35-4.1*t,-.2+2.2*t],[s*(14.2+1.3*t),34.6-4.1*t,2.2*t],3*w-.5*t),trim,'fore'+k,.2);
  }
}
export function beard(add,m,{y=48.2,z=4,len=6,w=2.6}={}){
  add(disp(U(1.1,ell([0,y,z],[w+.5,2,1.7]),cap([0,y-1,z+.6],[0,y-len,z+2],w*.8,.35),...LR.map(([s])=>cap([s*(w+.2),y+2,z-1.4],[s*w*.7,y-1,z+.2],.9,.9))),(x,Y,q)=>.2*sin(x*5+Y*.4)+.15*noise(x*2,Y*.5,q*2),.4),m,'head',.21);
  for(const [s] of LR) add(cap([s*.3,y+1.5,z+1.5],[s*2,y+.5,z+1],.5,.25),m,'head',.17);
}
export const eyes=(add,m,{y=51.7,z=4.4,x=1.4,r=[1,.36,.5],tilt=.3}={})=>{for(const [s] of LR)add(rot(ell([s*x,y,z],r),'z',s*tilt,[s*x,y,z]),m,'head',.15);};

// ---- Garments ----
/** Skirt of a coat or robe hung from the hips, split at the front and back. */
export function coat(add,m,{top=31,len=19,r=5.8,flare=4.6,fold=.7,n=9,slit=1,back=0,rag=0,trim=null,z=1.12,bones=['hips','thighL','thighR'],h=.32,thick=.68}={}){
  const hem=(x,q)=>top-len+(rag?rag*(2*noise(x*.55,3,q*.55)-1):.3*sin(atan2(x,q)*n));
  const f=(grow,edge)=>(x,y,q)=>{const k=max(0,(top-y)/len),a=atan2(x,q),R=r+k*flare+fold*k*sin(a*n+k),open=q>0?slit*(.25+k*1.9)-abs(x):back*(k-.3)*2-abs(x);
    let d=max(abs(hypot(x,q*z)-R)-thick-grow,y-top,hem(x,q)-grow*.5-y,(q>0&&slit||q<=0&&back)?open-grow*.4:-9);
    if(edge)d=max(d,min(y-hem(x,q)-1.1,(q>0&&slit||q<=0&&back)?-open-1:9));return d*.62;};
  const R=r+flare+fold+1.2,lo=[-R,top-len-2-rag,-R],hi=[R,top+.6,R];
  add({f:f(0),lo,hi},m,bones,h);if(trim)add({f:f(.22,1),lo,hi},trim,bones,h*.85);
}
/** Hanging strip in front (s=1) or behind (s=-1). tip: how far the point drops. */
export function tabard(add,m,{s=1,w=3.4,top=28,len=17,z=5.4,lean=2.4,tip=2,rag=0,trim=null,x=0,bone='hips',h=.26}={}){
  const f=(g,edge)=>(X,y,q)=>{const u=X-x,k=(top-y)/len,hem=top-len+abs(u)/w*tip+(rag?rag*(2*noise(X*1.1,len,s*2)-1):0),W=w*(1+.12*k);
    let d=max(abs(q*s-z-k*lean-.3*sin(u*1.5+k*2)*k)-.5-g,abs(u)-W-g*.4,y-top,hem-g*.5-y);if(edge)d=max(d,min(W-.75-abs(u),y-hem-1));return d*.72;};
  const a=z-1.2,b=z+lean+1.4,lo=[x-w*1.2-.6,top-len-rag-.8,s>0?a:-b],hi=[x+w*1.2+.6,top+.4,s>0?b:-a];
  add({f:f(0),lo,hi},m,bone,h);if(trim)add({f:f(.2,1),lo,hi},trim,bone,h*.85);
}
/** Deep hood with a shaded opening. peak leans it backwards. */
export function hood(add,m,trim,{peak=4.4,fall=0,open=[3.1,4.4,5.6],y=51.2,wide=0,dark=true}={}){
  const H=U(1.8,ell([0,52,.4],[4.8+wide,5.7,5.3]),cap([0,55,-1],[0,56.6+fall,-1-peak],2.9,.7),ell([0,47.2,.4],[6,3,5.2])),hole=ell([0,y,6],open);
  add(folds(cut(.5,H,hole),7,.2),m,'head',.26);
  add(seams(H,.1,.36,shell(hole,.3,.36)),trim||m,'head',.2);
  if(dark)add(ell([0,51,1.4],[3.1,4.2,2.6]),{c:0x07060c,rough:1,wear:0,vary:0},'head',.3);
  return H;
}
export function cowl(add,m,{r=6,n=3,y=46.6,ragged=0,m2=m}={}){
  for(let j=0;j<n;j++) add(folds(rot(ring([0,y-j*1.1,.6],r-.8+j*1.2,r-1.5+j*1,1.3,1.2),'x',.14+.05*j,[0,y,0]),8+j,.26),j%2?m2:m,'chest',.28);
  if(ragged){const f=(x,Y,z)=>{const a=atan2(x,z),k=max(0,(45-Y)/ragged),R=1+.02*sin(a*11);const d=(hypot(x/(8+k*3.4),z/(6+k*1.8))/R-1)*6;return max(abs(d)-.55,Y-45.4,45-ragged*(.62+.75*noise(sin(a)*3.4+4,1,cos(a)*3.4+4))-Y)*.6;};
    add({f,lo:[-14,45-ragged*1.4,-10],hi:[14,45.6,10]},m,['chest','armL','armR'],.32);}
}
export function belt(add,t,m,buckle,{y=28.6,w=1.5,off=.95,pouches=null}={}){
  add(I(.2,shell(t,off,.5),box([0,y,0],[12,w,12],.3)),m,'hips',.24);
  if(buckle)add(U(.2,rot(cyl([0,y,6],w*1.15,.6,.2),'x',PI/2,[0,y,6]),sph([0,y,6.5],w*.5)),buckle,'hips',.18);
  if(pouches)for(const [a,s=1] of pouches){const x=6.7*sin(a),z=6*cos(a);
    add(rot(U(.3,box([x,y-1.7,z],[1.5*s,1.8*s,1],.5),box([x,y-.7,z+.3],[1.6*s,.8*s,1],.35),sph([x,y-1.4*s,z+1.3],.35)),'y',a,[x,y,z]),LEATHER,'hips',.22);}
}
/** Strap over one shoulder: s=1 runs from the left shoulder to the right hip. */
export const strap=(t,s,{off=.8,w=1,th=.34,ang=.62,y=38}={})=>I(.2,shell(t,off,th),rot(box([0,y,0],[w,16,12],.2),'z',-s*ang,[0,y,0]));
export function vial(add,at,liquid,b,{r=.95,len=2.2,a=0,cork=GOLD}={}){
  const [x,y,z]=at;add(rot(U(.4,ell([x,y-len*.4,z],[r,len*.55,r]),cap([x,y,z],[x,y+len*.5,z],r*.42)),'z',a,at),liquid,b,.18);
  add(rot(U(.1,cyl([x,y+len*.62,z],r*.6,.35,.15),ring([x,y+.35,z],r*.62,r*.62,.2,.2)),'z',a,at),cork,b,.16);
}
export function quiver(add,m,trim,{fletch,shaft=BONE,tip=null}={}){
  const q=[[-5.4,47,-7.4],[3.4,30,-9]],at=k=>q[0].map((v,i)=>v+(q[1][i]-v)*k);
  add(cap(at(.06),at(1),2.5,1.9),m,'chest',.27);for(const k of [.02,.42,.95]) add(cap(at(k),at(k+.05),2.85-k*.5),trim,'chest',.22);
  for(let i=0;i<7;i++){const a=i*.9,r=i?1.5:0,o=[at(0)[0]+r*cos(a),46.5,-7.4+r*sin(a)],d=[o[0]-2.7+.4*cos(a),o[1]+5.6+(i%3)*.7,o[2]+.5];add(cap(o,d,.24),shaft,'chest',.2);
    for(const g of [0,1]) add({f:(x,y,z)=>max(cap([d[0]+1.7,d[1]-3.4,d[2]],d,1.1,.6).f(x,y,z),(g?abs(z-d[2]):abs(x-d[0]+(y-d[1])*.48))-.24),lo:[d[0]-1.4,d[1]-4.6,d[2]-1.4],hi:[d[0]+3.2,d[1]+1.2,d[2]+1.4]},fletch,'chest',.2);}
}

// ---- Weapons, all gripped along z ----
export function haft(add,x,a,b,m,bone,{r=.66,bands=[],band=GOLD,wrap=null,y=GRIP[1]}={}){
  add(cap([x,y,a],[x,y,b],r,r*1.06),m,bone,.22);
  for(const z of bands) add(rot(cyl([x,y,z],r*1.65,.5,.2),'x',PI/2,[x,y,z]),band,bone,.18);
  if(wrap)add(disp(cap([x,y,wrap[0]],[x,y,wrap[1]],r*1.25),(X,Y,z)=>.12*sin(z*4+atan2(Y-y,X-x)),.2),LEATHER,bone,.18);
}
/** Curved bow across the left fist, tips fore and aft. path(t) gives [depth, along, radius]. */
export function bow(add,wood,grip,string,path,{knots=null,h=.24}={}){
  const g=[GRIP[0],27.4,3.2],limb=s=>Array.from({length:17},(_,i)=>{const [d,l,r]=path(i/16);return [g[0],g[1]+d,g[2]+s*l,r];});
  for(const s of [1,-1])add(knots?knots(chain(.9,...limb(s))):chain(.9,...limb(s)),wood,'handL',h);
  add(U(.3,cap([g[0],g[1]-.6,g[2]-3],[g[0],g[1]-.6,g[2]+3],1.05),...[-1,1].map(s=>cap([g[0],g[1]-.8,g[2]+s*3.2],[g[0],g[1]-1.2,g[2]+s*4.6],1.4))),grip,'handL',.2);
  const [d,l]=path(1);add(U(0,cap([g[0],g[1]+d,g[2]+l],[g[0],g[1]+4.6,g[2]],.2),cap([g[0],g[1]+4.6,g[2]],[g[0],g[1]+d,g[2]-l],.2)),string,'handL',.15);
  return {g,limb};
}
/** Tongues of fire rising from a point. up is the direction they lick towards. */
export function flame(add,at,r,b,{up=[0,1,0],n=5,m=glow(0xff6a14,0xffe07a),h=.24}={}){
  const l=hypot(...up),u=up.map(v=>v/l),a=abs(u[1])>.8?[1,0,0]:[0,1,0],v=[u[1]*a[2]-u[2]*a[1],u[2]*a[0]-u[0]*a[2],u[0]*a[1]-u[1]*a[0]],w=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  const p=(t,q,A,R)=>[...at.map((c,i)=>c+u[i]*t+(v[i]*cos(A)+w[i]*sin(A))*q),R],parts=[chain(.7*r,p(-.3*r,0,0,r*.8),p(r*.7,r*.15,1,r*.72),p(r*1.7,r*.28,2.6,r*.38),p(r*2.7,r*.1,4,.06))];
  for(let i=0;i<n;i++){const A=i*2*PI/n,g=.8+.5*((i*7)%5)/5;parts.push(chain(.4*r,p(0,r*.5,A,r*.5),p(r*.7*g,r*.8,A+.3,r*.34),p(r*1.5*g,r*.6,A+.7,.06)));}
  const dist=(x,y,z)=>hypot(x-at[0]-u[0]*r*.4,y-at[1]-u[1]*r*.4,z-at[2]-u[2]*r*.4)/r;
  add(U(.5*r,...parts),{...m,pick:(x,y,z)=>1.5-dist(x,y,z)},b,h);
}
/** Ribbon of smoke or spirit light through the points, thinning to nothing. */
export function wisp(add,pts,m,b,{r=.8,h=.24,n=6}={}){
  const o=[],at=i=>pts[max(0,min(pts.length-1,i))];
  for(let i=0;i<pts.length-1;i++)for(let k=0;k<n;k++){const t=k/n,[a,q,c,d]=[at(i-1),at(i),at(i+1),at(i+2)];
    const s=(i+t)/(pts.length-1);o.push([...[0,1,2].map(j=>.5*(2*q[j]+(c[j]-a[j])*t+(2*a[j]-5*q[j]+4*c[j]-d[j])*t*t+(3*q[j]-a[j]-3*c[j]+d[j])*t**3)),max(.07,r*sin(PI*min(1,.12+s*.95))**1.1)]);}
  o.push([...pts[pts.length-1],.05]);add(chain(.3,...o),m,b,h);
}
/** Shield on the left forearm, facing out. The outline is given as [z,y] around its centre. */
export const SHIELD=[18.4,31.5,3.4];
export function shield(add,P,{face,edge,rimW=1.3,t=.75,bend=.026,backing=LEATHER}={}){
  const [sx,sy,sz]=SHIELD,Q={lo:[P.lo[0]+sz,P.lo[1]+sy],hi:[P.hi[0]+sz,P.hi[1]+sy],d:(u,v)=>P.d(u-sz,v-sy)},b=(u,v)=>-bend*(u-sz)**2-bend*.22*(v-sy)**2;
  add(slab('x',Q,sx,{t,k:.9,e:.35,bend:b,m:5}),face,'foreL',.29);
  add(slab('x',rim(Q,rimW),sx,{t:t+.45,k:.9,e:.55,bend:b,m:5}),edge,'foreL',.23);
  add(slab('x',inset(Q,rimW+.4),sx-t-.12,{t:.2,k:.5,e:.2,bend:b,m:5}),backing,'foreL',.32);
  add(U(.2,cap([sx-3.2,sy+1.6,sz-2],[sx-1.4,sy+1.6,sz-2],.5),cap([sx-3.2,sy+1.6,sz+3],[sx-1.4,sy+1.6,sz+3],.5)),backing,'foreL',.24);
  /** Relief on the outer face, from an outline around the shield's centre. */
  return (S,m,{t:T=.35,out=0,k=.9,h=.2}={})=>add(slab('x',{lo:[S.lo[0]+sz,S.lo[1]+sy],hi:[S.hi[0]+sz,S.hi[1]+sy],d:(u,v)=>S.d(u-sz,v-sy)},sx+t+out,{t:T,k,e:.18,bend:b,m:5}),m,'foreL',h);
}
export function mace(add,x,z,r,m,bone,{n=7,len=8,y=GRIP[1],cap:end=m}={}){
  add(U(.4,cap([x,y,z-len*.4],[x,y,z+len*.42],r*.42,r*.36),cap([x,y,z+len*.45],[x,y,z+len*.75],r*.36,.08)),end,bone,.22);
  for(let i=0;i<n;i++){const F=curve([[-len*.42,r*.3],[-len*.2,r*.72,1],[-len*.02,r*.78],[len*.12,r*1.15,1],[len*.3,r*.55],[len*.46,r*.28]].map(([u,v,c])=>[z+u,y+v,c]).concat([[z+len*.46,y-.2,1],[z-len*.42,y-.2,1]]),4);
    add(rot(slab('x',F,x,{t:.55,k:.5,e:.12}),'z',i*2*PI/n,[x,y,0]),m,bone,.19);}
}
/** Radiant ring behind the head. */
export function halo(add,m,{c=[0,55,-3.6],r=7.2,n=12,long=11,short=9,w=.45}={}){
  add(rot(ring(c,r,r,w,.4),'x',PI/2,c),m,'head',.2);
  for(let i=0;i<n;i++){const a=i*2*PI/n,l=i%2?short:long;add(cap([c[0]+r*sin(a),c[1]+r*cos(a),c[2]],[c[0]+l*sin(a),c[1]+l*cos(a),c[2]],w*1.35,.05),m,'head',.19);}
}
export function skullAt(add,c,r,m,b,{dark={c:0x120c10,rough:1,wear:0}}={}){
  const [x,y,z]=c,g=v=>v*r;
  add(cut(g(.12),U(g(.35),ell(c,[g(.92),g(.95),g(1)]),box([x,y-g(.75),z+g(.35)],[g(.5),g(.42),g(.45)],g(.2))),...LR.map(([s])=>sph([x+s*g(.38),y-g(.08),z+g(.92)],g(.27))),ell([x,y-g(.48),z+g(.95)],[g(.12),g(.2),g(.25)]),...[-1,0,1].map(i=>box([x+i*g(.25),y-g(.98),z+g(.8)],[g(.04),g(.25),g(.2)],.02))),m,b,Math.max(.15,.13*r));
  if(dark)add(ell([x,y-g(.05),z+g(.42)],[g(.7),g(.4),g(.3)]),dark,b,Math.max(.17,.16*r));
}

// ---- Casters: long robe, wide sleeves, a staff in the right hand ----
export const casterBones={sh:7,shY:44,el:[11.8,38,1.5],wr:[13,33.6,7.4],th:2.6,kn:[3.2,14.5,1],an:[3.4,3.2,0]};
export const STAFF=[-13.1,10.6];
export function robe(add,m,{w=1,flare=6.4,rag=0,n=9,top=33,bottom=1,h=.4}={}){
  const f={f:(x,y,z)=>{const k=max(0,(top-1-y)/30),r=5*w+k*k*flare+k*1.6+(.2+k*1.1)*sin(atan2(x,z)*n+k*2.2),d=hypot(x,z*1.1);
    return max(d-r,y-top,bottom+(rag||1.2)*noise(x*.5,7,z*.5)*(rag?1.6:1)-y)*.6;},lo:[-9-flare,0,-8-flare],hi:[9+flare,top+1,8+flare]};
  add(f,m,'hips',h);return f;
}
export const slim=(w=1)=>U(1.8,ell([0,40.6,.2],[6.6*w,5,4.7]),ell([0,34,.3],[4.6*w,5,4]),ell([2.7*w,40,3.2],[2.5*w,2.3,1.9]),ell([-2.7*w,40,3.2],[2.5*w,2.3,1.9]),ell([0,30,0],[5*w,3,4.4]));
export function sleeves(add,m,trim,skin,{rag=0,w=1}={}){
  for(const [s,k] of LR){
    // A bell sleeve, open at the wrist. Its mouth faces along the forearm.
    const o=[s*12.9,34.2,7.4],u=[.08*s,-.42,.9],T=(x,y,z)=>(x-o[0])*u[0]+(y-o[1])*u[1]+(z-o[2])*u[2],bell=U(1.6,cap([s*11.8,38.2,2],[s*12.8,34.4,6.4],2.6*w,3.9*w),cap([s*12.6,33.4,5.4],[s*13,28.4-rag,5.6],2.7*w,rag?.6:1.6));
    const all=U(1.6,cap([s*7,43.4,.2],[s*11.4,38.6,1.6],2.9*w,2.6*w),bell),mouth=ell([s*13,33,9.4],[2.9*w,4*w,4.4]),open=cut(.3,all,mouth,{f:(x,y,z)=>.6-T(x,y,z),lo:[-99,-99,-99],hi:[99,99,99]});
    add(folds(open,6,.24,s*11,3),m,['chest','arm'+k,'fore'+k],.31);
    if(trim)add({f:(x,y,z)=>max(abs(bell.f(x,y,z)-.15)-.42,abs(T(x,y,z)+.5)-.6)*.8,lo:bell.lo.map(v=>v-1),hi:bell.hi.map(v=>v+1)},trim,['arm'+k,'fore'+k],.22);
  }
  add(U(.6,ell([-13.1,33.4,8.8],[1.2,1.1,1.6]),...[0,1,2,3].map(i=>cap([-14.2,32.4+i*.7,10.2],[-12.3,32.4+i*.7,11.5],.42))),skin,'handR',.2);
  // The left palm is open, turned up.
  add(U(.5,ell([13.1,33.4,9],[1.5,.7,1.7]),...[0,1,2,3].map(i=>chain(.2,[12+i*.75,33.5,10,.42],[11.8+i*.9,33.9,12.2,.36],[11.7+i*1,34.9,13.4,.25])),cap([14.2,33.6,8.4],[15.4,34.6,10],.45,.3)),skin,'handL',.19);
}
export function staff(add,m,trim,{top=54,bands=[8,30,37,50],r=.68,wave=0}={}){
  const [x,z]=STAFF;add(chain(.4,...Array.from({length:12},(_,i)=>{const t=i/11;return [x+wave*sin(t*9),2+(top-2)*t,z+wave*cos(t*7),r*(1+.25*t)];})),m,'handR',.25);
  for(const y of bands)add(cyl([x,y,z],r*1.7,.6,.2),trim,'handR',.2);
}
export {fur,folds,wrinkle,sign,sqrt};
