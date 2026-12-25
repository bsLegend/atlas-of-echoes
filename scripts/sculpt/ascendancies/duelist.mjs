// Slayer, Gladiator and Champion.
import {sph,ell,cap,box,ring,cyl,U,cut,I,shell,disp,rot,chain,noise} from '../sdf.mjs';
import {LR,GOLD,LEATHER,DARK,STEEL} from '../shared.mjs';
import {cape,plateLegs,face,torsoOf} from '../armor.mjs';
import {lames,plateArms,start,seams,glow,cloth,GRIP,poly,curve,slab,rim,arc,strokes,etch,spike,bareTorso,bareArms,fists,bracers,eyes,tabard,belt,strap,haft,shield,folds,wrinkle} from '../gear.mjs';
import {twoHanded} from './marauder.mjs';
const {sin,cos,atan2,hypot,abs,PI,max,min}=Math;
const [GX,GY,GZ]=GRIP;
const BLADE={c:0xd6dce6,rough:.3,metal:.4,wear:.5,vary:.25};

// Crimson Executioner: blackened plate with red trim, one spiked shoulder, tattered cape, greatsword.
export function asc_slayer(){
  const {B,P,add}=start({sh:9.2});twoHanded(B);
  const BK={c:0x4b4c56,rough:.36,metal:.85,wear:.85,vary:.5},ED={c:0x7a7c88,rough:.34,metal:.9,wear:.8,vary:.4},RED=cloth(0x94201f,0x3e090c,24,.045),TR={c:0xa3201f,rough:.5,metal:.3,wear:.5,vary:.3},t=torsoOf(1.02,1.03);
  add(t,{c:0x1f1c20,rough:.9},['hips','spine','chest'],.36);
  add(I(.4,shell(t,.7,.55),box([0,38.6,0],[8.8,7.2,9],1.4)),BK,['spine','chest'],.25);
  add(seams(t,1.2,.38,box([0,38.6,6],[.42,7,5],.2),box([0,33,0],[9,.42,9],.2)),ED,['spine','chest'],.2);
  add(etch(t,strokes([[[0,44.6],[4,45.4],[7.8,43.6]],[[.8,37.6],[3.6,38.4],[7.4,40.4]],[[.8,34.8],[3.4,35.4],[6.2,36.6]]],.26,true),'front',1.18,.28),TR,['spine','chest'],.17);
  for(let j=0;j<2;j++) add(rot(ring([0,47-j*1.2,.4],5+j*1.3,4.6+j*1.1,.7,1.3),'x',.14,[0,47,0]),j?TR:BK,'chest',.23);
  belt(add,t,LEATHER,GOLD,{off:1.2});for(const [s,k] of LR) for(let j=0;j<3;j++){add(rot(box([s*(7.4+j*.6),25.8-j*2.7,.2],[.6,2.2,4.2-j*.35],.45),'z',s*(.24+j*.04),[s*7,27,0]),BK,'thigh'+k,.25);add(rot(box([s*(7.6+j*.6),23.7-j*2.7,.2],[.62,.3,4.3-j*.35],.15),'z',s*(.24+j*.04),[s*7,27,0]),TR,'thigh'+k,.18);}
  tabard(add,RED,{w:3.4,len:16,rag:3.6,z:5.7,tip:3});
  plateLegs(add,{cloth:{c:0x2b2524,rough:.9},plate:BK,boot:{c:0x37343a,rough:.55,metal:.4,wear:.6},trim:TR,w:1.02});
  plateArms(add,{sleeve:{c:0x2c2829,rough:.86},plate:BK,trim:ED,glove:{c:0x33323a,rough:.5,metal:.5,wear:.6},w:1.02});
  lames(add,{sides:[LR[1]],plate:BK,trim:TR,n:3,r:[4.9,4.2,5.5],at:[10.2,45.2,0]});
  lames(add,{sides:[LR[0]],plate:BK,trim:TR,n:4,r:[6.2,5.2,6.8],at:[10.8,45.8,0]});
  for(const [x,y,z,dx,dy,dz,l] of [[11.4,50.4,.2,.35,1,0,6.4],[15.6,48,.6,1,.75,0,5.6],[13,49,4.4,.5,.8,.75,4.6],[13,49,-4.2,.5,.8,-.75,4.8]]) add(U(.2,spike([x,y,z],[dx,dy,dz],l,1.25),cyl([x,y,z],1.7,.4,.2)),ED,'armL',.2);
  cape(add,RED,{w:7.2,flare:5,len:34,rag:6.5,z:-5.4,slope:7});for(let j=0;j<2;j++) add(folds(rot(ring([0,46-j*1,.2],6.2+j*1.2,5.2+j*.9,1.1,1),'x',.15,[0,46,0]),9,.22),RED,'chest',.27);
  // Sleek helm with breaths and one burning slit
  const hd=U(1,ell([0,52.2,.5],[4.1,5,4.8]),cap([0,50.4,3.4],[0,47.4,4],2.6,1.6));
  add(cut(.2,shell(hd,.4,.6),...LR.map(([s])=>rot(box([s*1.9,52,6.4],[1.9,.45,4],.2),'z',s*.14,[0,52,6])),...LR.flatMap(([s])=>[0,1,2,3].map(i=>box([s*(.9+i*.62),48.9+i*.1,6.6],[.16,1.4,3],.08))),box([0,44,0],[9,2.6,9],.1)),BK,'head',.18);
  add(ell([0,51,.5],[3.5,4.3,4]),{c:0x0a0607,rough:1,wear:0,vary:0},'head',.32);eyes(add,glow(0xff3a14,0xffa050,()=>.3,.8),{y:52,z:4.5,x:1.6,r:[1.3,.34,.5],tilt:.14});
  add(U(.4,I(.2,shell(hd,1.1,.7),box([0,55,-1],[.55,7,7],.3)),seams(hd,.98,.3,shell(ell([0,48.4,8],[4,3.6,6]),.2,.3))),ED,'head',.18);
  for(const [s] of LR) add(rot(cyl([s*4.5,51,.6],1.4,.5,.2),'z',PI/2,[s*4.5,51,.6]),TR,'head',.17);
  // Greatsword
  const x=-GX;haft(add,x,GZ-9,GZ+3.4,{c:0x4a2a20,rough:.75,wear:.4},'haft',{r:.68,band:GOLD,bands:[GZ-2.6],wrap:[GZ-8.4,GZ+3]});add(U(.3,sph([x,GY,GZ-10],1.5),spike([x,GY,GZ-10.6],[0,0,-1],1.8,.9)),GOLD,'haft',.18);
  const z=GZ+4;add(slab('x',curve([[z-.6,GY-1,1],[z-.4,GY-4.4],[z-1.4,GY-7,1],[z+1.4,GY-6.4],[z+1.4,GY-2],[z+4,GY,1],[z+1.4,GY+2],[z+1.4,GY+6.4],[z-1.4,GY+7,1],[z-.4,GY+4.4],[z-.6,GY+1,1]]),x,{t:1,k:.9,e:.25}),GOLD,'haft',.18);
  add(slab('x',poly([[z+.6,GY-1.9],[z+4.4,GY-1.7],[z+5.4,GY-2.7],[z+33,GY-2.2],[z+39,GY],[z+33,GY+2.2],[z+5.4,GY+2.7],[z+4.4,GY+1.7],[z+.6,GY+1.9]]),x,{t:.8,k:.38,e:.05}),{...BLADE,c2:0x6d7280,pick:(X,Y,Z)=>abs(Y-GY)<.55&&Z<z+27?1:0},'haft',.17);
  return {bones:B,pieces:P};
}

// Arena Bleed-Master: crested bronze helm, segmented sword arm, leather harness, serrated saber and round shield.
export function asc_gladiator(){
  const {B,P,add}=start({}),SKIN={c:0xcb8f68,rough:.5,wear:.1,vary:.28},BZ={c:0xa8703a,rough:.4,metal:.92,wear:.75,vary:.45},B2={c:0xc48f4c,rough:.36,metal:.95,wear:.7,vary:.3},LE={c:0x5f3b25,rough:.7,wear:.6,vary:.55},CR={c:0xb3202a,rough:.85,wear:.6,vary:.5,c2:0x5e0d15,pick:(x,y,z,n)=>(n-.45)*4};
  const t=bareTorso(1.02);add(t,SKIN,['hips','spine','chest'],.33);bareArms(add,SKIN,{w:1.06});
  add(strap(t,1,{off:.5,w:1.3}),LE,['spine','chest'],.23);add(strap(t,-1,{off:.35,w:.9}),LE,['spine','chest'],.23);add(rot(cyl([1.3,40.6,6],1.5,.45,.2),'x',PI/2,[1.3,40.6,6]),B2,'chest',.17);
  add(I(.3,shell(t,.8,.55),box([0,29.2,0],[12,2.1,12],.4)),BZ,'hips',.25);add(I(.2,shell(t,1.25,.34),U(0,box([0,31.1,0],[12,.34,12],.1),box([0,27.3,0],[12,.34,12],.1))),B2,'hips',.19);
  add(rot(U(.2,cyl([0,29.2,6.6],2.3,.5,.2),cyl([0,29.2,6.6],1.2,.95,.3)),'x',PI/2,[0,29.2,6.6]),B2,'hips',.18);for(let i=0;i<10;i++) if(i%5) {const a=i*PI/5;add(sph([7*sin(a),29.2,6*cos(a)],.5),B2,'hips',.16);}
  // Leather strips over a short tunic
  add(folds({f:(x,y,z)=>{const k=(27.6-y)/9,d=hypot(x,z*1.12);return max(abs(d-5.9-k*2.6)-.5,y-27.6,18.4-y)*.65;},lo:[-10,17.4,-10],hi:[10,28,10]},11,.24),{c:0x6a4a34,rough:.9,wear:.3,vary:.5},['hips','thighL','thighR'],.32);
  for(let i=0;i<15;i++){const a=i*2*PI/15,R=6.6,o=[R*sin(a),27.6,R/1.1*cos(a)],b=abs(sin(a))<.42?'hips':sin(a)>0?['hips','thighL']:['hips','thighR'];
    const S=slab('z',curve([[o[0]-1.15,o[1],1],[o[0]+1.15,o[1],1],[o[0]+1.2,o[1]-7],[o[0],o[1]-8.8,1],[o[0]-1.2,o[1]-7]],4),o[2],{t:.4,k:.6,e:.15});add(rot(rot(S,'x',-.27,o),'y',a,o),LE,b,.22);
    const s=cyl([o[0],o[1]-6.6,o[2]+.35],.6,.4,.15);add(rot(rot(rot(s,'x',PI/2,[o[0],o[1]-6.6,o[2]+.35]),'x',-.27,o),'y',a,o),B2,b,.16);}
  for(const [s,k] of LR){
    add(wrinkle(U(1.6,cap([s*3.6,26,0],[s*5,15,1.4],4.1,2.9),cap([s*5,15,1.4],[s*5.8,7,.1],2.9,2),ell([s*5.6,10.6,-1],[2.6,3.4,2.4])),.05),SKIN,['hips','thigh'+k,'shin'+k],.33);
    const calf=U(1,cap([s*5,13.6,1.4],[s*5.9,5,-.3],2.9,2.2),ell([s*5.4,10.5,-.6],[2.8,3.6,2.8]));
    add(I(.3,shell(calf,.5,.5),box([s*5.6,9,4.4],[3,5.6,4.4],.8)),BZ,'shin'+k,.23);add(U(.6,ell([s*5,15.2,3.6],[2.5,2.6,1.4]),sph([s*5,15.2,4.6],1)),B2,'shin'+k,.22);add(I(.2,shell(calf,1,.3),U(0,box([s*5.4,9,4],[.35,5,5],.1),box([s*5.4,4.2,4],[4,.4,5],.1))),B2,'shin'+k,.18);
    for(let i=0;i<3;i++) add(I(.1,shell(calf,.4,.35),box([s*5.6,6+i*2.8,-3],[4,.42,3.6],.15)),LE,'shin'+k,.2);
    add(U(1.2,ell([s*6,2.8,-.5],[2.2,2.6,2.7]),ell([s*6.2,1.7,3],[2.2,1.5,3.2]),...[-1.2,-.4,.4,1.2].map(i=>ell([s*6.4+i,1.1,6],[.55,.75,1.1]))),SKIN,'foot'+k,.25);
    add(U(.2,box([s*6.2,.5,2.2],[2.6,.5,4.8],.4),ring([s*6,4.6,-.4],2.4,2.6,.45,.7),rot(ring([s*6.2,2,3],2.5,2.2,.4,.55),'x',PI/2-.5,[s*6.2,2,3]),cap([s*6,4.4,1.8],[s*6.2,2.8,4.6],.5)),LE,'foot'+k,.22);}
  // Sword arm: overlapping bronze hoops from shoulder to wrist
  const R=[LR[1]],s=-1;lames(add,{sides:R,plate:BZ,trim:B2,n:3,r:[5.4,4.5,6],at:[10.6,45.2,0]});
  add(rot(slab('x',curve([[-4,46,1],[-4.4,50],[0,52.4],[4.4,50],[4,46,1]]),-8.6,{t:.5,k:.5,bend:(u)=>-.05*u*u}),'z',.16,[-8.6,46,0]),B2,'armR',.2);
  for(let i=0;i<4;i++){const k=i/3;add(cap([s*(11.6+k*1.6),40.6-k*2.6,-.7-k*.5],[s*(11.9+k*1.6),39.8-k*2.6,-.8-k*.5],3.5-k*.35),i%2?B2:BZ,'armR',.22);}
  for(let i=0;i<5;i++){const k=i/4;add(cap([s*(14+k*1.3),35.6-k*4.4,-.4+k*2.2],[s*(14.2+k*1.3),34.8-k*4.4,k*2.2],3.15-k*.75),i%2?B2:BZ,'foreR',.22);}
  bracers(add,LE,B2,{sides:[LR[0]],w:1.05,wraps:1});fists(add,SKIN);
  // Helm: wide brim, pierced visor, red crest
  const hd=ell([0,52.2,.5],[4.2,4.9,4.8]);
  add(I(.2,shell(hd,.4,.55),box([0,56,0],[9,4.2,9],.1)),BZ,'head',.2);
  const brim={f:(x,y,z)=>{const d=hypot(x,(z-.8)*.86),w=(z>0?.16:.5)*max(0,d-4.2);return max(abs(y-53.4+w)-.34,d-7.2,3.8-d)*.75;},lo:[-9,49,-9.5],hi:[9,53.6,11]};add(brim,B2,'head',.2);
  const vis=U(1,ell([0,49.8,1.8],[3.9,4.6,4.8]),cap([0,51.6,5.4],[0,46.8,5.2],1.8,1.4));
  const holes=LR.flatMap(([q])=>[[1.7,51],[3,50.7],[1.1,49.4],[2.4,49.2],[1.7,47.9],[3.1,48.3],[1,46.9]].map(([x,y],i)=>cap([q*x,y,3],[q*x*1.5,y,9],i<2?.62:.46)));
  add(cut(.15,I(.2,shell(vis,.35,.5),box([0,48.4,4],[5,3.9,5.4],.3)),...holes),BZ,'head',.16);add(ell([0,49.8,1.4],[3.4,4,3.8]),{c:0x150c0a,rough:1,wear:0,vary:0},'head',.3);add(I(.1,shell(vis,.95,.3),box([0,48.6,6],[.4,4,4],.1)),B2,'head',.16);
  add(cap([0,44.6,0],[0,49,.3],3),SKIN,'head',.3);
  const fan={f:(x,y,z)=>{const a=atan2(y-52,z+.2),d=hypot(y-52,z+.2);return max(abs(x)-1-.08*sin(a*40),d-10.4-.45*sin(a*22),5-d,-(y-52)*.8-z*.9-2.4+(z>0?z*1.6:0))*.7;},lo:[-1.5,46,-11.5],hi:[1.5,63.4,9]};add(fan,CR,'head',.22);
  add(I(.2,shell(hd,1,.5),box([0,57,-1],[1.5,5.4,7],.3)),B2,'head',.18);
  // Round shield
  const C=poly(arc(0,0,11,0,2*PI*31/32,31)),rel=shield(add,C,{face:BZ,edge:B2,rimW:1.3,bend:.022});
  for(const [r,w] of [[7.4,.32],[4,.4]]) rel(strokes([arc(0,0,r,0,2*PI,28)],w),B2,{t:.35,k:1});rel(poly(arc(0,0,3,0,6.1,18)),B2,{t:1,k:.7});
  add(cap([19.6,31.5,3.4],[23.4,31.5,3.4],1.6,.08),B2,'foreL',.2);for(let i=0;i<10;i++){const a=i*PI/5;add(sph([19.4-.026*54,31.5+9.3*sin(a)*.98,3.4+9.3*cos(a)*.98],.7),B2,'foreL',.17);}
  // Saber with a toothed back edge
  const x=-GX;haft(add,x,-3.6,5.2,LE,'handR',{r:.62,band:B2,bands:[-2.8]});add(ell([x,GY,-4.6],[1.1,1.7,1.2]),B2,'handR',.18);add(U(.4,box([x,GY,5.8],[1,2.6,.6],.4),cap([x,GY-2.4,5.8],[x,GY-3.6,2.4],.5,.4),cap([x,GY-3.6,2.4],[x,GY-2,-2.6],.4,.3)),B2,'handR',.18);
  const up=u=>GY+.0105*(u-6)**2,edge=[],back=[];for(let i=0;i<=16;i++){const u=6+i*1.35;edge.push([u,up(u)-1.5-1.1*sin(min(1,i/13)*PI*.8)]);}
  for(let i=16;i>=0;i--){const u=6+i*1.35;back.push([u+.9,up(u)+1.5-(i>13?.4*(i-13):0)]);if(i>2&&i<15)back.push([u+.1,up(u)+2.5]);}
  add(slab('x',poly([...edge,[30.4,up(30.4)+.6],...back]),x,{t:.62,k:.42,e:.05}),{...BLADE,c2:0x9c1a1c,metal2:.3,pick:(X,Y,Z,n)=>(noise(Z*.7,Y*.6,2)-.66)*7},'handR',.17);
  return {bones:B,pieces:P};
}

// Impaler Marshal: dark plate with crimson trim, crossed standards on the back, twin rapiers.
export function asc_champion(){
  const {B,P,add}=start({sh:9.2}),IR={c:0x656772,rough:.34,metal:.88,wear:.8,vary:.5},ED={c:0x8b8d98,rough:.3,metal:.92,wear:.7,vary:.35},RED=cloth(0xa32325,0x4c0c10,26,.045),TR={c:0xa82426,rough:.55,metal:.2,wear:.5,vary:.3},G={...GOLD,c:0xd2a24a},t=torsoOf(1.01,1.03),SKIN={c:0xc99272,rough:.55,wear:.08,vary:.2};
  add(t,{c:0x2b2223,rough:.9},['hips','spine','chest'],.36);
  add(I(.4,shell(t,.7,.55),box([0,38.8,0],[8.8,7,9],1.4)),IR,['spine','chest'],.25);
  add(etch(t,strokes([[[0,33],[0,37],[3,40.6],[7.6,41.4]],[[0,45],[4,45.6],[8,43.8]]],.28,true),'front',1.18,.3),TR,['spine','chest'],.17);add(seams(t,1.2,.38,box([0,33,0],[9,.42,9],.2)),ED,['spine','chest'],.2);
  for(let j=0;j<2;j++) add(rot(ring([0,47-j*1.2,.4],5+j*1.3,4.6+j*1.1,.7,1.3),'x',.14,[0,47,0]),j?TR:IR,'chest',.23);
  // Sash, tied at the hip
  for(let j=0;j<3;j++) add(folds(rot(I(.3,shell(t,.9+j*.15,.55),box([0,30.8-j*1.5,0],[12,.85,12],.4)),'z',.05*(j-1),[0,30,0]),7,.14),RED,'hips',.25);
  tabard(add,RED,{w:3.4,top:28.4,len:16,z:5.9,tip:2.4});tabard(add,RED,{x:5.4,w:1.6,top:28,len:12,z:4.8,tip:1.6});
  for(const [s,k] of LR) for(let j=0;j<3;j++){add(rot(box([s*(7.5+j*.5),25.6-j*2.8,.2],[.6,2.2,4.1-j*.3],.45),'z',s*(.22+j*.03),[s*7,27,0]),IR,'thigh'+k,.25);add(rot(box([s*(7.7+j*.5),23.5-j*2.8,.2],[.62,.28,4.2-j*.3],.15),'z',s*(.22+j*.03),[s*7,27,0]),j==1?TR:ED,'thigh'+k,.18);}
  plateLegs(add,{cloth:{c:0x43302a,rough:.9},plate:IR,boot:{c:0x4a3226,rough:.66,wear:.5,vary:.4},trim:ED,w:1});plateArms(add,{sleeve:{c:0x3b2b28,rough:.86},plate:IR,trim:ED,glove:{c:0x3c2a22,rough:.65,wear:.5},w:1});
  lames(add,{plate:IR,trim:TR,n:3,r:[5.2,4.4,5.8],at:[10.3,45.2,0]});
  cape(add,RED,{w:5.6,flare:2.6,len:28,rag:1.4,z:-5.4,slope:5});
  // Crossed standards
  for(const [s] of LR){const a=[s*-7.4,18,-10],b=[s*10.6,64,-8.4],at=k=>a.map((v,i)=>v+(b[i]-v)*k),z=s*.5;
    const A=a.map((v,i)=>i===2?v-z:v),Bb=b.map((v,i)=>i===2?v-z:v),on=k=>A.map((v,i)=>v+(Bb[i]-v)*k);
    add(cap(A,Bb,.62),{c:0x5b3623,rough:.8,wear:.5,vary:.6},'chest',.22);for(const k of [.02,.3,.66,.985]) add(cap(on(k),on(k+.02),1),G,'chest',.18);
    const u=[18*s/49.4,46/49.4,1.6/49.4],tip=on(1);add(U(.3,cap(tip,tip.map((v,i)=>v+u[i]*2.4),.7,1.35),cap(tip.map((v,i)=>v+u[i]*2.4),tip.map((v,i)=>v+u[i]*7.6),1.35,.05)),ED,'chest',.18);
    const T=on(.965),Lx=(x,y)=>(x-T[0])*s,wv=(x,y)=>.75*sin(Lx(x,y)*.75+y*.12)*min(1,Lx(x,y)*.3);
    const F={f:(x,y,q)=>{const X=(x-T[0])*s+(T[1]-y)*.39,top=T[1]-X*.22+.5*sin(X*.7),h=9.4-X*.12;return max(abs(q-T[2]-wv(x,y))-.55,-X,X-13.6+3.6*max(0,1-abs((top-y)/h-.5)*2),y-top,top-h-y)*.6;},lo:s>0?[T[0]-6,T[1]-15,T[2]-2]:[T[0]-15,T[1]-15,T[2]-2],hi:s>0?[T[0]+15,T[1]+2,T[2]+2]:[T[0]+6,T[1]+2,T[2]+2]};add(F,{...RED,c2:0x5c1014,pick:(x,y,z)=>.5+.6*sin(((x-T[0])*s)*.75+y*.12)},'chest',.27);}
  for(const s of [1,-1]) add(strap(t,s,{off:1.15,w:.75}),LEATHER,['spine','chest'],.22);
  // Open sallet with a short plume
  face(add,SKIN,{y:51.1,hair:0x2e1c14});eyes(add,{c:0x2a1c14,rough:.2,wear:0,vary:0},{y:51.2,z:4.05,x:1.3,r:[.36,.28,.36],tilt:0});
  const sk=U(.8,ell([0,52.6,.3],[4.3,4.9,5]),ell([0,50.4,-2.6],[4.6,3.4,3.6]));
  add(cut(.2,shell(sk,.35,.6),box([0,48.4,5.6],[2.7,4.1,5],.9),box([0,43.6,0],[9,3,9],.1)),IR,'head',.2);add(I(.15,shell(sk,.95,.4),U(0,box([0,55.2,0],[.5,6,9],.2),shell(box([0,48.4,5.6],[2.7,4.1,5],.9),.45,.3))),ED,'head',.17);
  add(cut(.2,shell(ell([0,53.4,1.4],[4.5,3,5]),.55,.45),box([0,49.6,0],[9,3.4,9],.1),box([0,56,-5],[9,9,6],.1)),IR,'head',.2);
  add(disp(chain(1,[0,57.2,1.8,.7],[0,59.6,.4,1.35],[0,60.2,-2.6,1.5],[0,58,-5.8,1.3],[0,54.4,-7.6,.4]),(x,y,z)=>.3*sin(z*3+y*2)+.2*sin(x*7),.5),{c:0xb5242a,c2:0x5e0d15,rough:.85,wear:.6,vary:.5,pick:(x,y,z,n)=>(n-.45)*4},'head',.21);
  // Rapiers with swept guards
  for(const [s,k] of LR){const x=s*GX;haft(add,x,-2.6,4.6,LEATHER,'hand'+k,{r:.55,band:G,bands:[],wrap:[-2,4]});add(sph([x,GY,-3.6],1.15),G,'hand'+k,.17);
    add(U(.25,cut(.1,shell(ell([x,GY,4.6],[2.7,2.9,2.4]),0,.35),box([x,GY,1.4],[4,4,2.6],.1)),cap([x,GY-4.4,5.4],[x,GY+4.4,5.4],.42),sph([x,GY-4.6,5.4],.7),sph([x,GY+4.6,5.4],.7),chain(.2,[x,GY-2.8,4.4,.36],[x,GY-3.9,1.4,.34],[x,GY-3.4,-1.6,.32],[x,GY-.8,-3.4,.32]),rot(ring([x,GY,6.6],2,2,.28,.3),'x',PI/2,[x,GY,6.6])),G,'hand'+k,.16);
    add(slab('x',poly([[5.4,GY-.95],[30,GY-.62],[37,GY],[30,GY+.62],[5.4,GY+.95]]),x,{t:.5,k:.6,e:.08}),BLADE,'hand'+k,.15);}
  return {bones:B,pieces:P};
}
