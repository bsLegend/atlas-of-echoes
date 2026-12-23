import {sph,ell,cap,box,ring,cyl,U,cut,I,disp,rot,chain,noise,fbm} from './sdf.mjs';
import {IRON} from './shared.mjs';
const {sin,cos,atan2,hypot,abs,PI,max,min,floor,sqrt}=Math;

// Everything that surrounds the endgame maps: cliffs, ice, sea rocks, wrecks and masonry.
// The stone is a neutral grey, so each map tints it.
const one=[{n:'root',at:[0,0,0]}];
export const S=(tris,...p)=>({bones:one,tris,pieces:p.map(([s,m,h=1])=>({s,m,b:'root',h}))});
const WALL=[15000,6500,1700],PROP=[12000,4500,1100];
const ROCK={c:0x787470,rough:.9,wear:.7,vary:.65,wearR:1.5};
const WOOD={c:0x6a5442,rough:.9,wear:.6,vary:.8,wearR:1,c2:0x8b8272,pick:(x,y,z,n)=>(n-.5)*4};
export const MASON={c:0x77716a,rough:.86,wear:.6,vary:.6,wearR:1.3};
export const h3=(x,y,z,s=0)=>{let n=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,1274126177)^Math.imul(s,1103515245);n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967296;};
/** Breaks a shape into tilted blocks with open joints. `sx` and `sy` are the block width and height. */
export const fracture=(a,sx,sy,depth,joint=1,tilt=.5,seed=0)=>disp(a,(x,y,z)=>{
  const X=x/sx+.35*noise(x*.03,y*.02,z*.03),Y=y/sy,Z=z/sx,i=floor(X),j=floor(Y),k=floor(Z);let d1=9,d2=9,o=0;
  for(let c=-1;c<2;c++)for(let b=-1;b<2;b++)for(let e=-1;e<2;e++){const u=i+c,v=j+b,w=k+e,px=u+.15+.7*h3(u,v,w,seed),py=v+.15+.7*h3(u,v,w,seed+1),pz=w+.15+.7*h3(u,v,w,seed+2),dx=X-px,dy=Y-py,dz=Z-pz,d=dx*dx+dy*dy+dz*dz;
    if(d<d1){d2=d1;d1=d;o=(h3(u,v,w,seed+3)-.5)*depth+tilt*depth*((h3(u,v,w,seed+4)-.5)*dx+(h3(u,v,w,seed+5)-.5)*dy*1.4+(h3(u,v,w,seed+6)-.5)*dz);}else if(d<d2)d2=d;}
  return o+joint*max(0,1-(sqrt(d2)-sqrt(d1))*7);},depth+joint);
export const grit=(a,amp,s=.2)=>disp(a,(x,y,z)=>amp*(fbm(x*s,y*s,z*s)-.5)*2,amp);
/** Large tilted faces with a finer layer of cracks. */
const craggy=(a,sx,sy,depth,seed=0)=>fracture(fracture(a,sx,sy,depth,.9,1.5,seed),sx*.42,sy*.4,depth*.3,.5,1.2,seed+31);
/** Rock mass that narrows upwards, with an uneven plan and a broken top. */
const mass=(cx,cz,rx,rz,h,o={})=>{const {top=.62,lobes=.12,seed=0,cap=14,lean=0}=o;return {f:(x,y,z)=>{const u=x-cx-lean*y,v=z-cz,a=atan2(u/rx,v/rz),k=max(0,min(1,y/h)),w=(1-(1-top)*k**1.3)*(1+lobes*sin(a*3+seed)+lobes*.7*sin(a*5+seed*2.3+y*.03)),d=(hypot(u/rx,v/rz)-w)*min(rx,rz),t=h-cap*(fbm(x*.045+seed,seed,z*.045)*2-.6);return max(d,y-t,-6-y)*.72;},lo:[cx-rx*1.25-abs(lean)*h,-6,cz-rz*1.25],hi:[cx+rx*1.25+abs(lean)*h,h+cap,cz+rz*1.25]};};
const plate=(x,y,z,w,h,d,ax,ay,az)=>rot(rot(rot(box([x,y,z],[w,h,d],.7),'x',ax,[x,y,z]),'y',ay,[x,y,z]),'z',az,[x,y,z]);

export const surroundings={
  // Canyon wall: upright pillars of layered sandstone with flat tops, and fallen slabs at their foot.
  crag:()=>{const M={...ROCK,c:0x827c76,vary:.45,wear:.55,c2:0x655a52,pick:(x,y,z,n)=>(sin(y*.19+n*2.2)-.35)*3};
    const pillar=(cx,cz,r,h,s,lx=0,lz=0)=>{const n=6,p=Array.from({length:n},(_,i)=>{const a=i*2*PI/n+s+(h3(i,s*10|0,1)-.5)*.6;return [cos(a),sin(a),r*(.82+.3*h3(i,s*10|0,2))];}),tx=(h3(s*10|0,1,3)-.5)*.5,tz=(h3(s*10|0,2,3)-.5)*.4;
      return {f:(x,y,z)=>{const u=x-cx-lx*y,v=z-cz-lz*y,q=y/21+.5*noise(x*.02+s,1,z*.02),b=floor(q),g=q-b,deep=max(0,min(1,(h-9-y)/6)),bed=deep*((h3(b,s*10|0,4)-.5)*3.4+(g<.09?2:0))+.09*y;let d=-99;for(const [c,e,w] of p)d=max(d,u*c+v*e-w);return max(d+bed,y-h-u*tx-v*tz-2.5*noise(x*.12,s,z*.12),-6-y)*.8;},lo:[cx-r*1.4-abs(lx)*h,-6,cz-r*1.4-abs(lz)*h],hi:[cx+r*1.4+abs(lx)*h,h+r*.8+3,cz+r*1.4+abs(lz)*h]};};
    return S(WALL,...[[-4,-8,38,118,.3],[27,-1,27,94,2.2],[-30,8,24,72,1.4],[6,20,19,46,3.1],[34,19,15,34,5.2],[-20,27,13,24,4.4]].map((v,i)=>[grit(fracture(pillar(...v),30,60,2,.3,1.7,i*5),.4,.2),M,i<3?1.1:.95]),
      ...[[4,4,36,9,4],[-24,3,33,7,3.4],[36,3,30,7,4],[-6,9,33,6,3]].map(([x,y,z,w,h],i)=>[grit(plate(x,y,z,w,h,w*.7,.22,1.3*i,.2),.5,.25),M,.85]));},
  // Lower, longer shoulder of the same rock.
  ledge:()=>{const M={...ROCK,c2:0x5d5148,pick:(x,y,z,n)=>sin(y*.42+n*3)*1.3+(n-.5)*2};
    return S(PROP,[grit(craggy(mass(0,0,46,27,44,{top:.8,cap:9,seed:2}),20,17,4.0,3),.7),M,1],[grit(craggy(mass(-24,17,20,14,24,{cap:7,seed:5}),15,14,3.0,5),.7),M,.9],[grit(craggy(mass(26,18,17,13,18,{cap:6,seed:8}),14,12,3.0,7),.7),M,.9],
      ...[[2,3,33,6,4],[40,2,24,5,3],[-41,3,21,6,4]].map(([x,y,z,w,h],i)=>[grit(plate(x,y,z,w,h,w*.75,.2,1.3*i,.3),.6,.3),M,.8]));},
  // Alpine peak of jagged ridges and gullies.
  peak:()=>{const ridge=(cx,cz,r,h,s)=>({f:(x,y,z)=>{const u=x-cx,v=z-cz,a=atan2(u,v),d=hypot(u,v),g=abs(sin(a*2.5+s+.6*noise(x*.04,s,z*.04)*3)),t=h*(1-(d/r)*(1.22-.5*g))-9*abs(2*noise(x*.09,s,z*.09)-1);return max(y-t,-6-y)*.42;},lo:[cx-r*1.3,-6,cz-r*1.3],hi:[cx+r*1.3,h+2,cz+r*1.3]});
    const M={...ROCK,vary:.8,c2:0xa39c90,pick:(x,y,z,n)=>(y-74)*.03+(n-.52)*3};
    return S(WALL,[grit(craggy(ridge(0,0,50,132,1),18,26,4.0),.9),M,1.15],[grit(craggy(ridge(30,14,30,78,3),15,21,3.5,5),.9),M,1.05],[grit(craggy(ridge(-31,12,28,64,5),15,20,3.5,8),.9),M,1.05],[grit(craggy(ridge(4,31,22,38,8),12,16,3.0,12),.8),M,.95]);},
  // Broken wall of glacier ice: upright slabs, sharp seracs, snow on the ledges.
  icecliff:()=>{const slab=(x0,z0,w,d,h,turn,lx,lz,slope,i)=>{const c=cos(turn),s=sin(turn);return {f:(x,y,z)=>{const p=x-x0-lx*y,q=z-z0-lz*y,u=p*c+q*s,v=q*c-p*s,step=floor(y/19+i)*1.7%3-1.4;
        return max(abs(u)-w+step*.8+.05*y,abs(v)-d+step+.03*y,abs(u*.8+v*.6)-(w+d)*.62,y-h-u*slope+v*.35,-6-y)*.72;},lo:[x0-w*1.5-d-abs(lx)*h,-6,z0-w-d*1.5-abs(lz)*h],hi:[x0+w*1.5+d+abs(lx)*h,h+w*abs(slope)+d*.5,z0+w+d*1.5+abs(lz)*h]};};
    const C={c:0x8fbfdc,c2:0xf4fbff,pick:(x,y,z,n)=>(n-.42)*3+y*.006,rough:.2,metal:.05,wear:.9,vary:.5,wearR:1.3,emit:(x,y)=>.02+.05*max(0,y/110)};
    const list=[[0,0,20,15,112,.2,.03,.02,.5],[-23,5,16,13,86,-.4,-.06,.03,-.6],[24,4,17,14,94,.7,.08,.01,.7],[8,17,13,10,62,-.2,.02,.12,.4],[-14,20,12,9,44,.6,-.1,.12,-.5],[33,16,11,9,48,-.5,.16,.1,.6],[-36,14,10,9,40,.3,-.18,.08,-.4],[20,27,8,7,26,.9,.1,.2,.5],[-3,29,9,6,22,.1,0,.2,-.6]];
    return S(WALL,...list.map((a,i)=>[grit(fracture(slab(...a,i),15,38,2.2,.5,1.5,i*7),.35,.3),C,i<3?1:.9]),[grit(ell([2,-1,30],[40,7,14]),2.4,.12),{c:0xeaf4fb,rough:.8,wear:.1,vary:.2},1]);},
  // Hard-edged rocks standing in the surf.
  seastack:()=>{const M={...ROCK,c:0x747a7c,c2:0x3d4a44,pick:(x,y,z,n)=>(15-y)*.09+(n-.5)*2};
    return S(PROP,[grit(craggy(mass(0,0,30,24,88,{top:.5,seed:3,lean:.05}),23,31,5.5,2),.8),M,1.05],[grit(craggy(mass(29,10,17,16,50,{top:.5,seed:6,lean:.1}),18,22,4.5,6),.8),M,1],[grit(craggy(mass(-26,13,18,15,34,{top:.6,seed:9,lean:-.1}),16,18,4.0,11),.8),M,.95],[grit(craggy(mass(8,29,13,10,18,{seed:12,cap:6}),12,12,3.0,15),.7),M,.9]);},
  // Tapering dripstone, thick at the foot, with smaller spires around it.
  stalagmite:()=>{const spire=(x0,z0,r,h,s)=>({f:(x,y,z)=>{const u=x-x0-2*sin(y*.05+s),v=z-z0-1.6*cos(y*.06+s),a=atan2(u,v),k=max(0,min(1,y/h)),w=r*((1-k)**1.15*.86+.1*(1-k)+.06*(1-k)*sin(y*.55+1.5*sin(y*.13+s)))*(1+.13*abs(sin(a*4.5+s+y*.02)));return max(hypot(u,v)-w,y-h,-6-y)*.62;},lo:[x0-r*1.4-3,-6,z0-r*1.4-3],hi:[x0+r*1.4+3,h,z0+r*1.4+3]});
    const M={...ROCK,c:0x6f787c,rough:.55,c2:0x9fb0ae,pick:(x,y,z,n)=>(n-.55)*4};
    return S(PROP,...[[0,0,23,104],[24,8,15,62],[-22,10,14,48],[6,24,12,34],[-14,-14,13,58],[33,-6,9,30],[-34,-2,9,26]].map((a,i)=>[grit(spire(...a,i*1.7),.8,.22),M,.9]),[grit(fracture(ell([0,0,4],[42,11,33]),16,12,3,.6,1.3,4),1,.15),M,1.1]);},
  // A beached ship on her side: planked hull with open ribs, a snapped mast and torn rigging.
  wreck:()=>{const L=150,hull=(x,y,z,t)=>{const k=x/L,b=44*(1-abs(k)**2.6*(k>0?1:.62)),keel=16*abs(k)**3,deck=48+16*k*k,v=max(0,min(1,(y-keel)/(deck-keel)));return {b:b*sqrt(max(0,v))**.9-t,deck,keel,v};};
    const shell={f:(x,y,z)=>{const o=hull(x,y,z,0),i=hull(x,y,z,3.2),zz=abs(z),seam=.7*(abs(((y-o.keel)*.17%1+1)%1-.5)>.42?1:0),out=(zz-o.b)*.72+seam;const torn=max(0,18*(noise(x*.045,2,z>0?1:9)-.52))+(z>0?max(0,abs(x-34)-0<30?(12-abs(x-34)*.4):0)*1.2:0);
      return max(out,-(zz-i.b)*.72,y-o.deck+torn*2.2,o.keel-y-1.5,abs(x)-L)*.6;},lo:[-L-2,-3,-48],hi:[L+2,72,48]};
    const lean=a=>rot(a,'x',.42,[0,0,0]);
    const ribs=Array.from({length:15},(_,i)=>{const x=-126+i*18;return [1,-1].map(s=>{const p=[0,.2,.45,.75,1.06].map(v=>{const o=hull(x,0,0,0),y=o.keel+(o.deck-o.keel)*v*(1+.1*sin(i*7+s)),b=hull(x,y,0,4).b;return [x,y,s*max(1,b),2.3];});return chain(.4,...p);});}).flat();
    return S([20000,8000,2000],[lean(grit(shell,.45,.3)),WOOD,1.25],...ribs.map(r=>[lean(r),{...WOOD,c:0x57422f},1]),
      [lean(U(1,cap([-L,2,0],[L,4,0],4.6),cap([L-4,10,0],[L+14,74,0],5,3),cap([-L+2,10,0],[-L-4,64,0],5,4))),{...WOOD,c:0x57422f},1.1],
      ...Array.from({length:9},(_,i)=>{const x=-108+i*25,y=38+2*sin(i*4);return [lean(rot(box([x,y,2],[9.5,1.5,i%3===1?20:35],.5),'z',.05*sin(i*3),[x,y,0])),WOOD,1];}),
      [lean(grit(U(.8,cap([-26,8,0],[-20,104,-3],6,4.6),box([-20,106,-3],[4,6,2],.5)),.7,.2)),WOOD,1.05],[chain(.6,[4,6,64,4.4],[72,8,86,3.6],[126,5,78,2.4]),WOOD,1.05],[chain(.5,[30,9,62,1.8],[58,12,104,1.6]),WOOD,.9],
      [grit(ell([-10,-3,26],[150,9,44]),3,.05),{c:0xa99a7c,rough:.95,wear:.1,vary:.4},1.7],
      ...[[-96,3,62,12],[52,3,70,14],[108,2,54,10]].map(([x,y,z,w],i)=>[rot(box([x,y,z],[w,1.3,3.4],.5),'y',i*1.2,[x,y,z]),WOOD,.9]));},
  // Gothic wall section, same size as `wall`: traceried panels between buttresses under a cresting of ridge stones.
  rampart:()=>{const T={...MASON,c:0x82787a},D={...MASON,c:0x5a5258};
    const courses=a=>disp(a,(x,y,z)=>{const r=floor(y/8),q=((x+(r%2+2)%2*8)/16%1+1)%1,v=(y/8%1+1)%1;return (q<.07||v<.13?.8:0)+(h3(r,floor((x+(r%2+2)%2*8)/16),6)-.5)*1.3;},1.6);
    const pane=x=>U(.2,box([x,30,20],[6.6,17,6],.3),I(.1,rot(cyl([x-4.4,46,20],11,6,.2),'x',PI/2,[x-4.4,46,20]),rot(cyl([x+4.4,46,20],11,6,.2),'x',PI/2,[x+4.4,46,20])));
    return S([12000,5200,900],[grit(courses(cut(.4,box([0,32,0],[24.4,33,15.5],.6),pane(-11.4),pane(11.4))),.35,.25),D,1.05],
      ...[-11.4,11.4].flatMap(x=>[[grit(cut(.3,U(.4,box([x,30,16.2],[7.8,18,1.6],.4),I(.2,rot(cyl([x-4.4,46,16.2],12.3,1.6,.3),'x',PI/2,[x-4.4,46,16.2]),rot(cyl([x+4.4,46,16.2],12.3,1.6,.3),'x',PI/2,[x+4.4,46,16.2]))),pane(x)),.25),T,.7],[U(.4,cap([x,13,14.6],[x,43,14.6],.9),rot(ring([x,46,14.6],3.4,3.4,.7,.8),'x',PI/2,[x,46,14.6]),cap([x,43,14.6],[x-5,48,14.6],.7),cap([x,43,14.6],[x+5,48,14.6],.7)),T,.6]]),
      [grit(U(.7,box([0,5,16],[24.6,5,4.6],.9),box([0,11,15.6],[24.6,1.3,3.4],.7)),.4),T,.9],
      [grit(U(1,box([0,31,17.4],[3.1,31,4.2],.7),box([0,16,19],[3.6,16,4.6],.8),box([0,44,18.6],[3.3,2,4.4],.6)),.4),T,.85],
      [grit(U(.7,box([0,66,1],[24.8,2.4,18.6],.8),box([0,70,1],[24.6,1.6,16],.6)),.4),T,.9],...Array.from({length:6},(_,i)=>[box([-20.4+i*8.2,62.4,17.4],[1.7,2,2.4],.5),T,.7]),
      ...Array.from({length:3},(_,i)=>{const x=-16.3+i*16.3,h=h3(i,4,2)*1.6;return [grit(fracture({f:(X,y,z)=>max(abs(X-x)-7.8,(y-78.5-h)*.7+abs(z-1)*.72,71-y)*.8,lo:[x-8,70,-12],hi:[x+8,81,14]},9,9,.9,.4,1.2,i),.35),T,.8];}),
      [U(.6,cap([0,72,17],[0,84,17],2.6,.5),box([0,73,17],[3.4,2,3.4],.6),sph([0,85,17],1.5)),T,.75]);},
  // Small family vault with a pitched roof, columns and an iron door. Fits five by five tiles at scale 2.4.
  mausoleum:()=>{const T={...MASON,c:0x8a857c},R={...MASON,c:0x4f5358};
    const brick=a=>disp(a,(x,y,z)=>{const r=floor(y/7),o=r%2*7,u=abs(x)>30?z:x,q=((u+o)/14%1+1)%1,v=(y/7%1+1)%1;return (q<.07||v<.12?.9:0)+(h3(r,floor((u+o)/14),1)-.5)*.7;},1.3);
    return S(WALL,[grit(U(.8,box([0,3,0],[47,4,43],1),box([0,8,0],[43,3,39],1)),.5),T,1.1],[grit(brick(cut(.4,box([0,34,-3],[34,26,31],.8),box([0,28,30],[11,19,8],.6),rot(cyl([0,47,30],11,8,.4),'x',PI/2,[0,47,30]))),.35,.3),MASON,1.05],
      ...[-26,-15,15,26].map(x=>[U(.8,disp(cyl([x,34,33],3.7,21,.5),(X,y,z)=>.35*cos(atan2(X-x,z-33)*10),.4),box([x,13,33],[5.4,2.2,5.4],.7),box([x,56,33],[5.6,2,5.6],.7)),T,.8]),
      [grit(box([0,61,1],[40,3.4,38],.8),.4),T,1],[grit({f:(x,y,z)=>max(y-88+abs(x)*.62+(floor((abs(x)+400)/7)%2)*.7,63-y,abs(z-1)-40)*.75,lo:[-42,63,-40],hi:[42,90,42]},.4),R,1],
      [U(.6,box([0,97,34],[2,11,2],.5),box([0,101,34],[7,2,2],.5),ring([0,101,34],4.6,4.6,.7,.9)),T,.7],[ell([0,73,41.6],[7,6,1.4]),T,.7],
      ...[-8,-4,0,4,8].map(x=>[cap([x,10,27],[x,44,27],.8),IRON,.7]),...[18,34].map(y=>[box([0,y,27],[10,1,1],.3),IRON,.7]),
      ...[1,-1].map(s=>[grit(U(1.4,ell([s*40,20,36],[3.6,6,3.4]),sph([s*40,28.4,36.6],3),cap([s*40,22,36],[s*40,11,36],3.6,4.8)),.4,.3),T,.75]));},
  // Leaning cross, headstone and a sunken slab.
  graves:()=>{const M={...MASON,c:0x7d7f80,c2:0x4e5b45,pick:(x,y,z,n)=>(14-y)*.05+(n-.5)*3},E={c:0x3e362d,rough:.96,wear:.15,vary:.8};
    return S(PROP,[rot(grit(U(.7,box([-13,26,-6],[3,20,2.4],.7),box([-13,33,-6],[10.4,2.8,2.2],.7),{...ring([0,0,0],7,7,1.3,1.6),...{f:(x,y,z)=>{const r=hypot(x+13,y-33);return max(abs(r-7)-1.3,abs(z+6)-1.6)*.9;},lo:[-22,24,-8],hi:[-4,42,-4]}},box([-13,5,-6],[7,4,5],.9)),.4,.2),'z',.09,[-13,0,-6]),M,.65],
      [rot(grit(fracture(U(.6,box([14,15,-7],[8.6,13,2.4],.8),{f:(x,y,z)=>max(hypot(x-14,y-28)-8.6,abs(z+7)-2.4)*.95,lo:[5,19,-10],hi:[23,37,-4]}),15,19,.7,.3,1),.4,.2),'x',-.14,[14,0,-7]),M,.65],
      [grit(fracture(box([14,2.4,12],[8.6,2.4,14],.8),22,26,.8,.5,1,5),.3,.2),M,.7],[grit(ell([-13,.6,12],[10,3.6,16]),1,.16),E,.85],...[[-13,8,3],[-10,14,2.2],[-16,17,2.4]].map(([x,z,r])=>[grit(sph([x,3.6,z],r),.5,.3),M,.6]));},
  // Harbour railing, one tile long.
  balustrade:()=>{const M={...MASON,c:0xa29b8e};
    return S(PROP,[grit(box([0,3,0],[32,3,6.4],.8),.3),M,.85],[grit(U(.7,box([0,27,0],[32,2.4,5.6],.9),box([0,30.4,0],[32,1.4,4],.7)),.3),M,.8],
      ...Array.from({length:5},(_,i)=>{const x=-21+i*10.5;return [{f:(X,y,z)=>{const t=(y-6)/19,r=1.7+1.9*max(0,sin(t*PI*1.02))**1.4*(1.25-t*.7)+(t<.08||t>.92?1.1:0);return max(hypot(X-x,z)-r,y-25,6-y)*.75;},lo:[x-5,6,-5],hi:[x+5,25,5]},M,.6];}),
      [grit(U(.8,box([-32,16,0],[4.6,16,7],.8),box([-32,34,0],[5.8,2,8],.8),sph([-32,40.4,0],5)),.3),M,.75]);},
  // Retaining wall below the walkway, one tile long. Its top is level with the floor.
  quay:()=>{const blocks=a=>disp(a,(x,y,z)=>{const r=floor(y/15),o=((r%2)+2)%2*16,q=((x+o)/32%1+1)%1,v=(y/15%1+1)%1,g=q<.05||q>.97||v<.09?2:0;return g+(h3(r,floor((x+o)/32),2)-.5)*2.4;},3);
    return S(PROP,[grit(blocks(box([0,-46,0],[32.2,46,10],.8)),1,.12),{...MASON,c2:0x3f5138,pick:(x,y,z,n)=>(-46-y)*.05+(n-.45)*3.4},1.05],[grit(box([0,-2.6,3],[32.2,3.4,11],1),.5),{...MASON,c:0x8d867b},.95]);},
  // Riveted sewer main breaking through the wall, with a grate and a trail of slime.
  pipe:()=>{const o=[0,34,0],along=a=>rot(a,'x',PI/2,o),P={...IRON,c:0x56605a,c2:0x7a4a2a,metal:.55,rough:.6};
    return S(PROP,[along(cut(.4,U(.7,cyl([0,40,0],22,26,.8),cyl([0,62,0],26,3.4,.8),cyl([0,34,0],25,2.4,.6),cyl([0,48,0],24.6,1.8,.6)),cyl([0,60,0],18.4,40,.4))),P,1],
      ...Array.from({length:14},(_,i)=>[along(sph([22.6*cos(i*PI/7),65.6,22.6*sin(i*PI/7)],1.5)),P,.6]),...[-12,-6,0,6,12].map(x=>[cap([x,34-sqrt(330-x*x),26],[x,34+sqrt(330-x*x),26],1.3),IRON,.7]),
      [disp(U(4,cap([0,18,20],[0,17,38],9,8),cap([0,16,38],[-1,0,42],7.4,10),ell([0,0,48],[22,3,14])),(x,y,z)=>1.2*sin(x*.5+2*noise(x*.1,y*.05,z*.1))+.9*noise(x*.2,y*.08,z*.2),1.8),{c:0x8fb52e,c2:0x4f7415,pick:(x,y,z,n)=>(n-.5)*4,rough:.18,wear:.1,vary:.4,emit:.42},.95]);}
};
