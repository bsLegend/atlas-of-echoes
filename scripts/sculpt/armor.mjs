// Armor, cloth and anatomy shared by the humanoid figures.
import {ell,sph,cap,box,ring,cyl,U,cut,I,shell,rot,noise} from './sdf.mjs';
import {LR,wrinkle,STEEL,DARK,GOLD,LEATHER} from './shared.mjs';
const {sin,cos,abs,max,PI}=Math;
export const torsoOf=(w=1,d=1)=>U(2.4,ell([0,40.5,.2],[7.8*w,6,5*d]),ell([0,34,.4],[5.6*w,5.5,4.1*d]),ell([0,28.5,0],[5.8*w,4,4.5*d]),
  ell([3.4*w,41.2,3.2*d],[3.6*w,3,2]),ell([-3.4*w,41.2,3.2*d],[3.6*w,3,2]),ell([5.4*w,43.6,-1],[4*w,2.6,3.2]),ell([-5.4*w,43.6,-1],[4*w,2.6,3.2]),cap([0,44,0],[0,48,.5],2.8));
// Hanging cloth with vertical folds, a shaped hem and an optional trimmed border.
export function cape(add,m,{w=6.4,flare=4,top=45,len=31,z=-5.4,slope=6,rag=0,trim=null,bones=['cape1','cape2'],h=.34,thick=.82}={}){
  const f=(grow,edge)=>(x,y,q)=>{const k=(top-y)/len,zc=z-k*slope+.95*sin(x*.95+k*2)*(.3+k)-.012*x*x,W=w+k*flare;
    const hem=top-len+(rag?rag*(noise(x*.55,1,2)*2-1):.7*cos(x*.95));
    let d=max(abs(q-zc)-thick-grow,abs(x)-W-grow*.5,y-top,hem-grow*.5-y);
    if(edge)d=max(d,Math.min(W-1-abs(x),y-hem-1.3));return d*.72;};
  const lo=[-w-flare-1.6,top-len-3,z-slope-4.5],hi=[w+flare+1.6,top+1,z+2.4];
  add({f:f(0),lo,hi},m,bones,h);if(trim)add({f:f(.24,1),lo,hi},trim,bones,h*.9);
}
export function plateLegs(add,{sides=LR,cloth={c:0x33302f,rough:.92,wear:.3,vary:.5},plate=STEEL,boot=LEATHER,trim=GOLD,w=1,cop=true,sab=true}={}){
  for(const [s,k] of sides){
    add(wrinkle(U(1.6,cap([s*3.6,26,0],[s*5,15,1.4],3.9*w,2.8*w),cap([s*5,15,1.4],[s*5.8,8,.1],2.7*w,2.1*w)),.14),cloth,['hips','thigh'+k,'shin'+k],.36);
    const thigh=cap([s*4,24,.4],[s*4.9,17,1.3],4*w,3.1*w);
    add(I(.3,shell(thigh,.35,.4),box([s*4.7,20.4,4.2],[3.4*w,4.2,4],.8)),plate,'thigh'+k,.28);
    const calf=U(1,cap([s*5,13.6,1.4],[s*5.9,5,-.3],2.9*w,2.4*w),ell([s*5.4,10.5,-.6],[2.8*w,3.6,2.8*w]));
    add(calf,boot,'shin'+k,.32);
    add(I(.3,shell(calf,.45,.45),box([s*5.6,8.6,3.6],[2.9*w,4.8,4.4],.8)),plate,'shin'+k,.24);
    add(I(.2,shell(calf,.8,.34),box([s*5.5,13.2,3],[3.4,.5,4.4],.2)),trim,'shin'+k,.2);
    if(cop) add(U(.7,ell([s*5,14.9,3.6],[2.4,2.5,1.4]),ell([s*6.9,14.9,2.6],[1.1,1.7,1.5])),trim===GOLD&&plate!==DARK?GOLD:plate,'shin'+k,.24);
    add(U(1.3,ell([s*6,2.6,-.5],[2.4,2.6,2.8]),ell([s*6.3,1.7,3.4],[2.4,1.7,3.7])),boot,'foot'+k,.32);
    if(sab) add(I(.2,U(1,ell([s*6.3,1.9,3.6],[2.65,2,3.9])),box([s*6.3,2.6,4.6],[4,1.7,3.2],.4)),plate,'foot'+k,.26);
  }
}
export function plateArms(add,{sides=LR,sleeve={c:0x33302f,rough:.92,wear:.3,vary:.5},plate=STEEL,trim=GOLD,glove=LEATHER,w=1}={}){
  for(const [s,k] of sides){
    add(wrinkle(U(1.5,ell([s*9.4,43.6,0],[3.2*w,3.5*w,3.2*w]),cap([s*10.2,42,-.3],[s*13.2,37.6,-1.3],2.7*w,2.2*w),cap([s*13.6,37,-1.4],[s*15.4,30.6,2.1],2.4*w,1.65*w)),.1),sleeve,['chest','arm'+k,'fore'+k],.35);
    add(cap([s*11.6,40.4,-.8],[s*12.8,38.3,-1.2],2.95*w,2.7*w),plate,'arm'+k,.26);
    add(U(.6,ell([s*13.7,37,-1.7],[2.3*w,2.2*w,2.45*w]),ell([s*15.5,37,-1.9],[1,1.6,1.5])),plate,'fore'+k,.26);
    add(cap([s*14.2,34.6,0],[s*15.3,31.2,1.8],2.8*w,2.25*w),plate,'fore'+k,.26);
    for(const t of [.02,.96]) add(cap([s*(14.2+1.1*t),34.6-3.4*t,1.8*t],[s*(14.3+1.1*t),34.1-3.4*t,.2+1.8*t],2.92*w-.5*t),trim,'fore'+k,.2);
    add(U(.8,ell([s*15.7,28.6,3.1],[1.8,2,2]),...[0,1,2,3].map(i=>cap([s*16.6,27.6,1.7+i*.95],[s*14.7,27,1.8+i*.95],.6))),glove,'hand'+k,.22);
  }
}
// Overlapping shoulder plates with a rolled rim.
export function lames(add,{sides=LR,plate=STEEL,alt=null,trim=GOLD,n=3,r=[5,4.2,5.6],at=[10.2,45.2,0],drop=1.9,out=1.05,tilt=.32,h=.27,thick=.55}={}){
  for(const [s,k] of sides) for(let j=0;j<n;j++){
    const o=[s*(at[0]+j*out),at[1]-j*drop,at[2]],q=[r[0]-j*.35,r[1]-j*.25,r[2]-j*.4];
    const sh=cut(.1,ell(o,q),ell([o[0]-s*.5,o[1]-.8,o[2]],q.map(v=>v-thick)),box([o[0]-s*3,o[1]-6.2,o[2]],[14,6,14],.1));
    add(rot(sh,'z',-s*tilt,o),j%2?alt||plate:plate,'arm'+k,h);
    add(rot(ring([o[0],o[1]+.1,o[2]],q[0]-.1,q[2]-.1,.3,.3),'z',-s*tilt,o),trim,'arm'+k,h*.75);
  }
}
export function face(add,skin,{y=51.4,z=.6,eye=0x9fd4ff,hair=0x3a2417,brow=true}={}){
  add(U(.9,ell([0,y,z],[3.5,4.5,3.9]),ell([0,y-2.6,z+1.4],[2.5,2.3,2.6]),cap([0,y+.2,z+3.7],[0,y-1.1,z+4.6],.45,.62),ell([1.9,y-1.2,z+2.4],[1.2,1,1.2]),ell([-1.9,y-1.2,z+2.4],[1.2,1,1.2])),skin,'head',.24);
  for(const s of [1,-1]){
    add(ell([s*1.3,y+.1,z+3.35],[.62,.3,.4]),{c:eye,emit:.22,rough:.2,wear:0,vary:0},'head',.16);
    if(brow)add(cap([s*.6,y+.75,z+3.75],[s*2.2,y+1,z+3.1],.3,.2),{c:hair,rough:.9,wear:0},'head',.18);
    add(ell([s*3.5,y-.3,z],[.55,1.1,.8]),skin,'head',.22);
  }
  add(cap([-.8,y-2.5,z+3.75],[.8,y-2.5,z+3.75],.2),{c:0x8c4a42,rough:.6,wear:0,vary:.1},'head',.16);
}
export const plaque=(c,r)=>U(.2,rot(cyl(c,r,.5,.2),'x',PI/2,c),sph([c[0],c[1],c[2]+.4],r*.5));
export {abs};
