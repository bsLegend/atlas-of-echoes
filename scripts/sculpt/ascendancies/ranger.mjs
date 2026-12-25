// Warden, Deadeye and Pathfinder.
import {sph,ell,cap,box,ring,cyl,U,cut,I,shell,disp,rot,chain,noise} from '../sdf.mjs';
import {LR,GOLD,LEATHER,BONE} from '../shared.mjs';
import {cape,plateLegs,face,torsoOf} from '../armor.mjs';
import {lames,plateArms,start,seams,gemAt,HAIR,glow,cloth,GRIP,poly,curve,slab,inset,rim,arc,strokes,etch,spike,fists,bracers,eyes,coat,tabard,hood,cowl,belt,strap,vial,quiver,haft,bow,shield,fur,folds,wrinkle} from '../gear.mjs';
const {sin,cos,atan2,hypot,abs,PI,max,min}=Math;
const [GX,GY]=GRIP;

// Wildwood Sentinel: ironwood plate with bronze edges, leaf circlet, broadsword and barkwood shield.
export function asc_warden(){
  const {B,P,add}=start({sh:8.4}),SKIN={c:0xe3ad8a,rough:.55,wear:.08,vary:.15},IW={c:0x938a84,rough:.42,metal:.65,wear:.7,vary:.6,c2:0x6b5a4c,pick:(x,y,z,n)=>(n-.5)*4},BZ={c:0xb07c40,rough:.36,metal:.9,wear:.7,vary:.35},MOSS=cloth(0x5a5c34,0x2c3018),BARK={c:0x7c5434,rough:.85,wear:.6,vary:.5,c2:0x3f2817,pick:(x,y,z)=>(noise(z*1.5,y*.16,x)-.5)*5};
  const t=torsoOf(.93,.98);add(t,{c:0x3a2c22,rough:.9},['hips','spine','chest'],.36);
  add(I(.4,shell(t,.65,.5),box([0,39,0],[8.4,6.8,9],1.4)),IW,['spine','chest'],.25);
  add(seams(t,1.15,.36,box([0,32.8,0],[9,.45,9],.2),box([0,45.4,0],[9,.4,9],.2)),BZ,['spine','chest'],.2);
  add(etch(t,strokes([[[0,34],[1.4,37],[4,39],[7,39.6]],[[1.4,37],[1,40.4],[0,42.6]]],.3,true),'front',1.12,.28),BZ,['spine','chest'],.17);add(etch(t,strokes([[[0,34],[0,44.6]],[[0,38],[5.6,42.6]]],.3,true),'back',1.12,.28),BZ,['spine','chest'],.18);
  for(let j=0;j<2;j++) add(rot(ring([0,46.9-j*1.3,.5],4.7+j*1.5,4.3+j*1.4,.75,1.3),'x',.16,[0,47,0]),j?BZ:{...BZ,c:0x8f6636},'chest',.23);
  belt(add,t,LEATHER,BZ,{pouches:[[-1.5,.9]]});add(gemAt([0,28.6,7.4],.9),glow(0x49e36a,0xc8ffb0,()=>.3),'hips',.16);
  tabard(add,MOSS,{w:3,len:14,trim:BZ,z:5.5});tabard(add,MOSS,{s:-1,w:4,len:13,trim:BZ,z:5.5});
  for(const [s,k] of LR) for(let j=0;j<3;j++){const q=rot(slab('x',curve([[-3.6+j*.3,29-j*3.2,1],[4.2-j*.3,29-j*3.2,1],[3.6-j*.3,24.4-j*3.2],[.2,22.4-j*3.2,1],[-3.2+j*.3,24.4-j*3.2]]),s*(6.6+j*.7),{t:.55,k:.6,e:.2}),'z',s*.2,[s*6.6,28,0]);add(q,j%2?IW:{...BARK,c:0x86603c},'thigh'+k,.23);}
  plateLegs(add,{cloth:{c:0x4a3626,rough:.9},plate:IW,boot:{c:0x5b3b26,rough:.7,wear:.5,vary:.5},trim:BZ,w:.94});
  plateArms(add,{sleeve:{c:0x4a3626,rough:.88},plate:IW,trim:BZ,glove:{c:0x4a2f1f,rough:.7,wear:.4},w:.94});
  lames(add,{plate:IW,alt:BARK,trim:BZ,n:3,r:[5,4.2,5.6],at:[9.8,45.2,0]});
  // Bronze leaves crown the shoulders.
  for(const [s,k] of LR) for(let i=-1;i<2;i++) add(rot(rot(slab('x',curve([[i*2.8,45,1],[i*3+1.4,47.4],[i*3.8,51.4,1],[i*3-1.4,47.4]]),s*12.2,{t:.4,k:.5}),'z',s*.5,[s*12.2,46,0]),'y',0,[0,0,0]),BZ,'arm'+k,.2);
  face(add,SKIN,{y:51.4,eye:0x6fb86a,hair:0x8a5e28});eyes(add,{c:0x3f7d4a,rough:.2,wear:0,vary:0},{y:51.5,z:4.05,x:1.3,r:[.4,.32,.36],tilt:0});
  const lock=(x,y,z)=>.13*sin(atan2(x,z)*24+y*.3)+.3*noise(x*1.1,y*.35,z*1.1);
  add(disp(cut(.3,U(1.2,ell([0,53.2,-.3],[4.5,4.4,4.7]),ell([0,49.4,-2.4],[5,4.2,3.2]),...LR.map(([s])=>chain(1,[s*2.4,55.6,2.6,1.5],[s*4.2,52.4,2.4,1.3],[s*4.5,48.4,1.6,1.2],[s*5.2,46.6,2,.3]))),box([0,49.6,6],[2.7,4.8,4.2],1)),lock,.4),HAIR,'head',.23);
  add(disp(chain(.5,[-.6,56.6,3.4,1.2],[1.8,55.4,4.4,.9],[3.2,53.2,3.8,.3]),lock,.4),HAIR,'head',.2);
  const cr=ring([0,54,.2],4.7,4.9,.35,.42);add(rot(cr,'x',.08,[0,54,0]),BZ,'head',.17);
  for(let i=0;i<14;i++){const a=i*PI/7+.2,o=[4.9*sin(a),54.2,.2+5.1*cos(a)],L=slab('z',curve([[o[0],o[1]-.4,1],[o[0]+.7,o[1]+.7],[o[0]+.2,o[1]+2.2,1],[o[0]-.6,o[1]+.8]],4),o[2],{t:.28,k:.5});add(rot(rot(L,'z',(i%2?-.7:.6),o),'y',a,o),i%3?{c:0x6f8a3e,rough:.6,metal:.2,wear:.4}:BZ,'head',.16);}
  add(gemAt([0,54.3,5.6],.65),glow(0x49e36a,0xc8ffb0,()=>.3),'head',.15);
  const S=curve([[-7.4,12.4,1],[-3.6,13.4],[0,15.6,1],[3.6,13.4],[7.4,12.4,1],[8.8,5],[8,-5],[4.6,-12],[0,-16.6,1],[-4.6,-12],[-8,-5],[-8.8,5]]),rel=shield(add,S,{face:BARK,edge:BZ,rimW:1.2});
  rel(poly([[0,8.4],[3.6,2],[0,-4.4],[-3.6,2]]),BZ,{t:.5});rel(poly([[0,6.4],[2.4,2],[0,-2.4],[-2.4,2]]),glow(0x2fc257,0xc4ffb4,(x,y,z)=>1-hypot(y-33.5,z-3.4)*.5),{t:1,k:.6});
  rel(strokes([arc(-4.4,7.6,1.5,-1,3.6),arc(4.4,7.6,1.5,-.5,4.1),[[-6,-1],[-4.6,-4],[-1.6,-6.4],[0,-10.4]],[[6,-1],[4.6,-4],[1.6,-6.4],[0,-10.4],[0,-14]],arc(-5.4,-3,1.3,1,5),arc(5.4,-3,1.3,-2,2),[[0,14],[0,9]]],.32),{...BARK,c:0xa97a4a,c2:0x7c5434},{t:.4,k:1});
  const x=-GX;haft(add,x,-4.4,5,LEATHER,'handR',{r:.62,band:BZ,bands:[-1]});add(U(.2,sph([x,GY,-5.4],1.35)),BZ,'handR',.18);
  add(slab('x',curve([[5.2,GY-.8,1],[4.8,GY-3],[3.6,GY-5.6,1],[6,GY-5.2],[7.4,GY-2],[8.4,GY,1],[7.4,GY+2],[6,GY+5.2],[3.6,GY+5.6,1],[4.8,GY+3],[5.2,GY+.8,1]]),x,{t:.85,k:.8,e:.2}),BZ,'handR',.17);add(rot(gemAt([x,GY,6],1.1),'x',0,[x,GY,6]),glow(0x49e36a,0xc8ffb0,()=>.3),'handR',.15);
  add(slab('x',poly([[6.4,GY-2.1],[29,GY-1.75],[34.6,GY],[29,GY+1.75],[6.4,GY+2.1]]),x,{t:.7,k:.4,e:.05}),{c:0xcdd9e6,rough:.24,metal:.45,wear:.4,vary:.2,c2:0xa8e0ff,pick:(X,Y,Z)=>abs(Y-GY)<.42&&Z<25?1:0},'handR',.17);
  return {bones:B,pieces:P};
}

// Astral Hawk-Eye: midnight hood and star-strewn cape, feather mantle, celestial longbow.
export function asc_deadeye(){
  const {B,P,add}=start({sh:8.4}),NV={c:0x272e52,rough:.7,wear:.45,vary:.5,c2:0x12162e,pick:(x,y)=>(24-y)*.05},LE={c:0x323a60,rough:.5,metal:.3,wear:.7,vary:.45},AU={c:0xc99b4e,rough:.32,metal:1,wear:.7,vary:.3},TEAL=glow(0x25c9d6,0xd2fff6,(x,y,z,n)=>(n-.4)*2),SKIN={c:0xc99a84,rough:.55,wear:.05,vary:.15};
  const t=torsoOf(.93,.97);add(t,NV,['hips','spine','chest'],.35);
  add(I(.4,shell(t,.55,.45),box([0,38.6,0],[8,6.8,9],1.4)),LE,['spine','chest'],.25);
  add(etch(t,strokes([[[0,33],[0,45]],[[0,36],[3.4,39.4],[7.4,40]],[[0,40],[2.4,43],[6,44.6]],[[2.4,33],[3.6,36],[6.6,37.4]]],.28,true),'front',.98,.28),AU,['spine','chest'],.17);
  belt(add,t,{...LEATHER,c:0x4a3324},AU,{pouches:[[1.2,.95],[-1.2,.95],[-1.9,.8]]});
  tabard(add,NV,{w:3,len:17,trim:AU,z:5.5,tip:3});for(const [s,k] of LR){const T=slab('x',curve([[-4,28,1],[4.4,28,1],[4,20],[.4,15.6,1],[-3.6,20]]),s*7.2,{t:.5,k:.7,e:.2});add(rot(T,'z',s*.2,[s*7,28,0]),LE,'thigh'+k,.25);add(rot(slab('x',rim(curve([[-4,28,1],[4.4,28,1],[4,20],[.4,15.6,1],[-3.6,20]]),.7),s*7.2,{t:.75,k:1,e:.3}),'z',s*.2,[s*7,28,0]),AU,'thigh'+k,.2);}
  plateLegs(add,{cloth:NV,plate:LE,boot:LE,trim:AU,w:.92});plateArms(add,{sleeve:NV,plate:LE,trim:AU,glove:{c:0x2b2436,rough:.7,wear:.4},w:.92});
  lames(add,{plate:LE,trim:AU,n:2,r:[4.7,3.8,5.2],at:[9.6,44.8,0]});
  const star=(x,y,z)=>{const q=[x*.62,y*.62,z*.3].map(Math.floor),h=sin(q[0]*127.1+q[1]*311.7+q[2]*74.7)*43758.5453,r=h-Math.floor(h);return r>.9?1:0;};
  cape(add,{...NV,c:0x232f60,c2:0x2f7ea0,pick:(x,y)=>(20-y)*.055},{w:6.8,flare:5.6,len:36,rag:2.4,z:-4.9,slope:7});
  for(let i=0;i<54;i++){const h=k=>{const n=sin(i*91.7+k*47.3)*9631.17;return n-Math.floor(n);},y=43-h(1)**.7*34,k=(45-y)/36,x=(h(2)*2-1)*(5.6+k*5),z=-4.9-k*7+.95*sin(x*.95+k*2)*(.3+k)-.012*x*x-.85;add(sph([x,y,z],.24+.3*h(3)**3),glow(0x8ff2ff),['cape1','cape2'],.13);}
  // Feather mantle
  for(let r=0;r<3;r++) for(let i=0;i<17-r;i++){const a=(i/(16-r)-.5)*4.9+PI,R=[10-r*1.9,6.4-r*1.1],o=[R[0]*sin(a)*1.12,47.6+r*.7-1.1*abs(sin(a)),R[1]*cos(a)-.8],l=7.4-r*.7;
    const F=slab('z',curve([[0,.6,1],[1.15,-1.4],[1.05,-l*.7],[0,-l,1],[-1.05,-l*.7],[-1.15,-1.4]],4),0,{t:.32,k:.4});const G={f:(x,y,z)=>F.f(x-o[0],y-o[1],z-o[2]),lo:F.lo.map((v,j)=>v+o[j]),hi:F.hi.map((v,j)=>v+o[j])};
    add(rot(rot(G,'x',-.62,o),'y',a,o),{c:r%2?0x34406e:0x28325c,rough:.7,wear:.8,vary:.5},'chest',.21);}
  for(const [s] of LR){add(rot(cyl([s*3.6,44.6,5.4],1.7,.5,.2),'x',PI/2,[s*3.6,44.6,5.4]),AU,'chest',.18);add(sph([s*3.6,44.6,5.8],.7),TEAL,'chest',.16);}add(U(0,chain(.1,[-3,44.2,5.9,.24],[0,43.3,6.3,.24],[3,44.2,5.9,.24])),AU,'chest',.16);
  face(add,SKIN,{y:51,z:.6,hair:0x201820});eyes(add,TEAL,{y:51.2,z:4,x:1.3,r:[.78,.32,.45],tilt:.18});
  const H=hood(add,NV,AU,{peak:4.6,dark:false,y:50.8,open:[3.2,4.6,5.8]});add(slab('z',curve([[0,58.4,1],[1,55.8],[2.4,54.6,1],[.7,53.8],[0,51.8,1],[-.7,53.8],[-2.4,54.6,1],[-1,55.8]]),5.5,{t:.5,k:.6}),AU,'head',.17);add(gemAt([0,54.9,6.1],.55),TEAL,'head',.14);
  quiver(add,{c:0x5e4030,rough:.6,wear:.6,vary:.5},AU,{fletch:TEAL,shaft:TEAL});
  const {g,limb}=bow(add,{c:0x7fc8dc,c2:0xe8ffff,rough:.18,metal:.4,wear:.8,vary:.4,pick:(x,y,z)=>(abs(z-3.2)-12)*.09,emit:(x,y,z)=>abs(z-3.2)>17?.55:.36},AU,TEAL,t=>[-.6-2.8*sin(t*PI*.62)+8.6*t**4,27*t-2.2*t**6,1.2-.85*t]);
  for(const s of [1,-1]){for(const [i,q] of [[4,1.9],[8,3.2],[12,2.6]]){const p=limb(s)[i];add(slab('x',curve([[p[2]-s*1.6,p[1]-.4,1],[p[2]+s*.8,p[1]-q],[p[2]+s*(2.6+q*.5),p[1]-q*1.15,1],[p[2]+s*1.9,p[1]+.2]]),g[0],{t:.5,k:.5}),{c:0x9fe6f2,rough:.2,metal:.3,emit:.4,wear:.4},'handL',.17);}const p=limb(s)[6];add(sph([p[0],p[1],p[2]],1.35),AU,'handL',.18);}
  return {bones:B,pieces:P};
}

// Venom Alchemist: goggled hood, trench tunic with emerald flasks, gnarled bone bow.
export function asc_pathfinder(){
  const {B,P,add}=start({sh:8.6}),OL={c:0x64633a,rough:.88,wear:.4,vary:.5,c2:0x34341d,pick:(x,y)=>(24-y)*.045},LE={c:0x6b4429,rough:.62,wear:.65,vary:.55},DK={c:0x3f2a1c,rough:.7,wear:.5,vary:.5},BR={c:0xb98f43,rough:.3,metal:1,wear:.7},TOX=glow(0x37c41c,0xd6ff7a,(x,y,z,n)=>(n-.35)*2.4),SKIN={c:0xcf9c7c,rough:.55,wear:.08,vary:.2};
  const t=torsoOf(.96,1);add(wrinkle(t,.08),OL,['hips','spine','chest'],.34);
  add(I(.3,shell(t,.5,.42),U(.2,box([0,38,5],[.5,9,5],.2),box([0,45,0],[8,.8,9],.3))),LE,['spine','chest'],.23);for(let i=0;i<5;i++) add(sph([1.3,43-i*2.6,5.6-(i>2?.5:0)],.42),BR,'chest',.15);
  coat(add,OL,{top:30.6,len:22,r:6,flare:4.6,fold:.7,n:7,slit:1.5,back:.8,rag:1.2,trim:DK});
  belt(add,t,DK,BR,{off:1.1,pouches:[[1.25,1],[-1.15,1.1],[.75,.8]]});for(const [a,k] of [[2.4,0],[2.85,.4],[-2.5,.2]]) vial(add,[7*sin(a),25.4-k,6.6*cos(a)],TOX,'hips',{r:1.4,len:3});
  add(strap(t,1,{off:.95,w:1.2}),LE,['spine','chest'],.23);add(strap(t,-1,{off:.75,w:.8}),DK,['spine','chest'],.23);
  for(const [x,y,z,a] of [[4.6,43.6,6.2,.3],[1.4,40.2,7,.2],[-1.8,36.6,6.8,.1]]) vial(add,[x,y,z],TOX,'chest',{r:1.25,len:2.9,a});
  plateLegs(add,{cloth:{c:0x4d4732,rough:.9,wear:.3},plate:LE,boot:DK,trim:DK,w:.96,sab:false});
  plateArms(add,{sleeve:OL,plate:LE,trim:DK,glove:DK,w:.96});for(const [s,k] of LR) for(let i=0;i<3;i++) add(cap([s*(14.3+i*.35),33.9-i*1.2,2.7+i*.5],[s*(15.2+i*.3),34-i*1.2,2.1+i*.5],.24),BR,'fore'+k,.15);
  lames(add,{plate:LE,trim:DK,n:2,r:[4.8,3.9,5.3],at:[9.8,44.9,0]});for(const [s,k] of LR) for(let i=0;i<4;i++) add(sph([s*13.7,44.2+.2*i,-3+i*2],.42),BR,'arm'+k,.16);
  cowl(add,OL,{r:6,n:2,y:46.2});face(add,SKIN,{y:50.8,hair:0x3a2417});
  for(const [s] of LR){const c=[s*1.65,51.3,4.6];add(rot(ring(c,1.25,1.25,.36,.75),'x',PI/2,c),BR,'head',.15);add(ell([s*1.65,51.3,4.7],[1.1,1.1,.45]),{c:0xd8c070,c2:0x4a6b2a,rough:.08,metal:.3,wear:0,pick:(x,y)=>(51.6-y)*.7},'head',.15);}
  add(U(.1,box([0,51.3,4.9],[.55,.3,.4],.15),...LR.map(([s])=>cap([s*2.8,51.4,4.2],[s*4,51.6,.6],.42))),DK,'head',.17);
  hood(add,OL,LE,{peak:4.8,dark:false,y:50.6,open:[3.4,4.6,5.8]});
  quiver(add,LE,DK,{fletch:TOX,shaft:{c:0x7a5a34,rough:.8}});vial(add,[-.4,40,-11.4],TOX,'chest',{r:1.1,len:2.5});
  const {g,limb}=bow(add,{c:0xd8c6a0,rough:.65,wear:.4,vary:.6,c2:0x6e4c2e,pick:(x,y,z,n)=>(n-.52)*5+(7-abs(z-3.2))*.2},DK,TOX,t=>[-.6-3.4*sin(t*PI*.7)+8*t**3.4+.35*sin(t*21),22.6*t-1.8*t**6,1.35-.85*t+.22*sin(t*17)**2],{h:.22});
  for(const s of [1,-1]) for(const [i,d] of [[5,-1],[9,-1],[13,1]]){const p=limb(s)[i];add(U(.5,sph([p[0],p[1],p[2]],p[3]*1.25),cap([p[0],p[1],p[2]],[p[0]+(i%2?.8:-.8),p[1]+d*2.6,p[2]+s*1.6],.55,.08)),BONE,'handL',.18);}
  return {bones:B,pieces:P};
}
