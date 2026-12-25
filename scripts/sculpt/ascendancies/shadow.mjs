// The Shadow class itself, then Assassin, Trickster and Saboteur.
import {sph,ell,cap,box,ring,cyl,U,cut,I,shell,disp,rot,chain,noise} from '../sdf.mjs';
import {LR,GOLD,LEATHER,BONE} from '../shared.mjs';
import {cape,plateLegs,face,torsoOf} from '../armor.mjs';
import {lames,plateArms,start,seams,gemAt,glow,cloth,GRIP,poly,curve,slab,rim,arc,strokes,etch,spike,place,fists,bracers,eyes,coat,tabard,hood,cowl,belt,strap,vial,haft,flame,wisp,folds,wrinkle} from '../gear.mjs';
const {sin,cos,atan2,hypot,abs,PI,max,min}=Math;
const [GX,GY]=GRIP;
const lower=(add,mask)=>{const m=ell([0,49,1.7],[3.15,3.4,3.35]);add(cut(.2,shell(m,.2,.45),box([0,53.2,3],[5,2.4,7],.3)),mask,'head',.21);add(cap([0,50.8,5.1],[0,48.4,5.2],.4,.3),mask,'head',.17);};
/** Long dagger with a hooked, toothed back. bend curves it upwards. */
function dagger(add,s,k,{blade,edge=null,grip,guard,len=21,w=2,bend=.014,teeth=3,hook=0,h=.16}){
  const x=s*GX,z=5.6,up=u=>GY+bend*u*u-hook*Math.max(0,u-len*.55)*.12,lo=[],hi=[],n=14;
  for(let i=0;i<=n;i++){const u=len*i/n,q=i/n,W=w*(q<.7?1-.12*q+.28*sin(q*4.2):1.16*(1-((q-.7)/.3)**1.7)+.03);lo.push([z+u,up(u)-W*.95]);hi.unshift([z+u,up(u)+W*.72]);if(teeth&&i>1&&i<=1+teeth*2&&i%2===0)hi.unshift([z+u+.25,up(u)+W*.72+1.05]);}
  const F=poly([...lo,...hi]);add(slab('x',F,x,{t:.6,k:.42,e:.05}),edge?{...blade,c2:edge.c,pick:(X,Y,Z)=>(F.d(Z,Y)+.62)*3.4,emit:(X,Y,Z)=>F.d(Z,Y)>-.46?.5:0,metal2:0}:blade,'hand'+k,h);
  haft(add,x,-2.8,5,grip,'hand'+k,{r:.62,band:guard,bands:[],wrap:[-2.4,4.4]});add(ell([x,GY,-3.7],[.95,1.25,1.1]),guard,'hand'+k,.18);
  add(U(.4,box([x,GY,5.4],[.8,2.3,.6],.4),cap([x,GY-2,5.4],[x,GY-3.4,7.2],.6,.12),cap([x,GY+2,5.4],[x,GY+3,4],.6,.12)),guard,'hand'+k,.17);
}

// Shadow-Stalker: midnight wraps, masked hood, torn mantle, serrated daggers in violet smoke.
export function shadow(){
  const {B,P,add}=start({sh:8.2,lean:1}),CL={c:0x201d29,rough:.95,wear:.25,vary:.6,c2:0x0c0a11,pick:(x,y)=>(22-y)*.05},LE={c:0x2a2634,rough:.6,metal:.2,wear:.6,vary:.55},ED={c:0x77728a,rough:.4,metal:.8,wear:.8,vary:.35},BR={c:0x5a3a28,rough:.66,wear:.6,vary:.5};
  const VI=glow(0x7a2df0,0xd6a8ff,(x,y,z,n)=>(n-.4)*3),WISP={...CL,c:0x1d1926,c2:0x2b2438},t=torsoOf(.92,.96);
  add(wrinkle(t,.08),CL,['hips','spine','chest'],.34);for(let j=0;j<4;j++) add(I(.2,shell(t,.5+j*.12,.42),rot(box([0,41.4-j*3.1,0],[9,1.3,9],.4),'z',j%2?.14:-.12,[0,40,0])),LE,['spine','chest'],.25);
  add(strap(t,1,{off:1,w:.95}),BR,['spine','chest'],.22);add(rot(box([1.9,41.2,6.4],[1.4,1.1,.4],.25),'z',-.6,[1.9,41.2,6.4]),{...GOLD,c:0x9a7a48},'chest',.17);
  belt(add,t,BR,{...GOLD,c:0x9a7a48},{pouches:[[1.9,1],[-2.2,1.1],[2.6,.9]]});add(rot(I(.2,shell(t,1.5,.36),box([0,27,0],[12,.7,12],.2)),'z',.12,[0,27,0]),BR,'hips',.22);
  for(const s of [1,-1]) tabard(add,CL,{s,w:2.1,len:15,rag:4,z:5,tip:2.4});for(const [s] of LR) tabard(add,CL,{x:s*5.4,w:2.2,top:27.6,len:12,rag:5,z:3.6,lean:2,tip:2.6});
  plateLegs(add,{cloth:CL,plate:LE,boot:{...LE,c:0x35303c},trim:BR,w:.9,sab:false});for(const [s,k] of LR) for(let i=0;i<4;i++) add(ring([s*(5.3+i*.16),11.4-i*1.9,-.3],2.95-i*.14,2.95-i*.14,.35,.42),i%2?CL:BR,'shin'+k,.2);
  plateArms(add,{sleeve:CL,plate:LE,trim:CL,glove:LE,w:.9});for(const [s,k] of LR) for(let i=0;i<4;i++) add(cap([s*(14.1+i*.33),34.6-i*1.1,-.1+i*.55],[s*(14.3+i*.33),34.1-i*1.1,.1+i*.55],2.72-i*.17),i%2?LE:CL,'fore'+k,.2);
  lames(add,{plate:LE,trim:CL,n:3,r:[4.7,3.6,5.1],at:[9.4,44.8,.6]});
  // Torn mantle: a cape and a ragged cowl
  const tips={...WISP,pick:(x,y)=>(18-y)*.1};cape(add,tips,{w:7,flare:6.4,len:31,rag:9,z:-4.4,slope:9,thick:1.05});cape(add,{...WISP,pick:(x,y)=>(28-y)*.09},{w:8.4,flare:3.4,top:45.6,len:20,rag:8,z:-6,slope:8,thick:1});
  cowl(add,CL,{r:6.2,n:3,y:46.4,ragged:6});
  hood(add,CL,LE,{peak:5,open:[3,4,5.6],y:51.4});lower(add,LE);eyes(add,glow(0xa24bff,0xf0d6ff,()=>.5,.9),{y:51.9,z:4.4,x:1.4,r:[1.05,.34,.5],tilt:.3});
  for(const [s,k] of LR){dagger(add,s,k,{blade:{c:0x9b96b4,rough:.26,metal:.8,wear:.6,vary:.3},edge:{c:0xb06cff},grip:LE,guard:ED,teeth:4,w:2.1,len:22});
    wisp(add,[[s*GX,GY+1.6,17],[s*GX+.8,GY+4.6,19],[s*GX-.8,GY+7,22],[s*GX+.8,GY+10,23.6]],VI,'hand'+k,{r:.6});}
  return {bones:B,pieces:P};
}

// Venomous Nightblade: charcoal cowl, steel shoulders, bandolier of poison phials, toxic daggers.
export function asc_assassin(){
  const {B,P,add}=start({sh:8.6,lean:.8}),CL={c:0x413f42,rough:.88,wear:.45,vary:.6,c2:0x1d1c1e,pick:(x,y)=>(22-y)*.045},ST={c:0x70727c,rough:.4,metal:.8,wear:.85,vary:.55},BR={c:0x4d3322,rough:.7,wear:.5,vary:.55},TX=glow(0x2fbf1e,0xcaff80,(x,y,z,n)=>(n-.35)*2.6),BG={...GOLD,c:0xa98550},t=torsoOf(.97,1);
  add(wrinkle(t,.08),CL,['hips','spine','chest'],.34);add(I(.3,shell(t,.55,.45),box([0,38.4,0],[8.2,6.4,9],1.2)),{c:0x4a464a,rough:.6,metal:.2,wear:.7,vary:.5},['spine','chest'],.25);
  add(etch(t,strokes([[[0,33],[0,45]],[[0,41],[4,43],[7.6,42.6]],[[0,36.4],[3.6,38],[7,37.4]]],.24,true),'front',.98,.26),BR,['spine','chest'],.18);
  add(strap(t,1,{off:1.1,w:1.35}),BR,['spine','chest'],.22);add(strap(t,-1,{off:.9,w:.85}),BR,['spine','chest'],.22);for(const [x,y,z] of [[4.4,43.4,6.6],[2.2,40.6,7.4],[0,37.7,7.4],[-2.2,34.8,6.7]]) vial(add,[x,y,z],TX,'chest',{r:1,len:2.8,a:.62,cork:ST});
  belt(add,t,BR,BG,{pouches:[[.95,1.15],[-.95,1.15],[-1.7,1]]});for(const a of [1.7,2.2]) vial(add,[7.4*sin(a),25.6,6.8*cos(a)],TX,'hips',{r:1.2,len:3.4,cork:ST});
  for(const s of [1,-1]) tabard(add,CL,{s,w:3.6,len:16,rag:5,z:5.3,tip:4});for(const [s,k] of LR) add(rot(slab('x',curve([[-4.4,28.4,1],[4.8,28.4,1],[4,22],[1.6,18,1],[-1,20.4],[-3.4,17.6,1]]),s*7.2,{t:.5,k:.6,e:.2}),'z',s*.22,[s*7,28,0]),{...BR,c:0x4b3a31},'thigh'+k,.25);
  plateLegs(add,{cloth:CL,plate:ST,boot:BR,trim:BR,w:.95,sab:false});for(const [s,k] of LR) add(U(.2,ring([s*5.3,12.6,.6],3.2,3.2,.5,1),ring([s*5.8,6.6,-.1],2.8,2.8,.4,.5)),BR,'shin'+k,.22);
  plateArms(add,{sleeve:CL,plate:ST,trim:BR,glove:BR,w:.95});lames(add,{plate:ST,trim:{...ST,c:0x8d8f9a},n:3,r:[5,4,5.5],at:[9.9,45,.4]});
  cape(add,CL,{w:6.8,flare:6,len:34,rag:7,z:-4.8,slope:8});cowl(add,CL,{r:6.4,n:3,y:46.4});
  hood(add,CL,CL,{peak:5,open:[3,4.1,5.6],y:51.4});lower(add,{c:0x55555e,rough:.5,metal:.5,wear:.7,vary:.4});eyes(add,glow(0x3be021,0xe0ffb0,()=>.5,.9),{y:51.9,z:4.4,x:1.4,r:[1.05,.34,.5],tilt:.3});
  for(const [s,k] of LR){dagger(add,s,k,{blade:{...TX,c:0x36b52a,c2:0xd4ff8c,emit:.42,pick:(x,y,z,n)=>(n-.3)*2.2},grip:BR,guard:BG,teeth:3,w:2.3,len:20,bend:.016});
    wisp(add,[[s*GX,GY+2,15],[s*GX+1,GY+5,17.4],[s*GX-1,GY+8,19],[s*GX+1.2,GY+11.4,20]],TX,'hand'+k,{r:.65});}
  return {bones:B,pieces:P};
}

// Soul-Siphoner: embroidered phantom coat, horned bone mask, soul wisps, twin curved knives.
export function asc_trickster(){
  const {B,P,add}=start({sh:8.8,lean:.4}),CO={c:0x33344c,rough:.8,wear:.4,vary:.5,c2:0x191a2a,pick:(x,y)=>(20-y)*.05},LE={c:0x34323f,rough:.55,metal:.2,wear:.7,vary:.5},TR={c:0x2f8292,rough:.5,metal:.4,wear:.5,vary:.3},SO=glow(0x14a5bd,0xaefcff,(x,y,z,n)=>(n-.4)*3,.55),ST={c:0x6f7585,rough:.38,metal:.8,wear:.7},t=torsoOf(.96,1);
  add(t,{c:0x23212c,rough:.7,wear:.4},['hips','spine','chest'],.36);
  // Coat body, open at the chest
  const body=cut(.3,shell(t,.7,.6),slab('z',poly([[0,31],[3.4,47],[-3.4,47]]),6,{t:5,k:9,e:5}));add(I(.3,body,box([0,38.4,0],[9.4,8.4,9.4],1)),CO,['spine','chest'],.27);
  add(etch(t,strokes([[[.4,31.4],[3.9,46.4]]],.42,true),'front',1.3,.4),TR,['spine','chest'],.18);for(let i=0;i<3;i++) add(I(.1,shell(t,.5,.34),box([0,41.6-i*2.8,5],[1.6-i*.4,.4,4],.2)),ST,['spine','chest'],.18);
  const vine=[[[5.4,45],[6.8,42.6],[5.4,40.4],[7,38]],[[5.4,40.4],[4.4,38.4],[5.2,36.4]],[[6.8,42.6],[8.2,41.8]]];add(etch(t,strokes(vine,.24,true),'front',1.32,.26),SO,['spine','chest'],.17);
  add(etch(t,strokes([[[0,34],[0,38],[2.2,41],[1.2,43.4],[3.4,45]],[[2.2,41],[5,41.4],[6.6,39]],[[0,38],[2.6,36.6],[4.6,37.6]],[[5,41.4],[6.6,44]]],.26,true),'back',1.32,.26),SO,['spine','chest'],.18);
  coat(add,CO,{top:31,len:23,r:6,flare:5.8,fold:.8,n:7,slit:2.1,back:1,trim:TR});
  for(const [s] of LR) wisp(add,[[s*8.4,12,8.4],[s*9.2,15,7.2],[s*7.4,17.4,7.4],[s*8.4,20.6,5.6],[s*7,23,5.6]],{...SO,emit:.45},['hips',s>0?'thighL':'thighR'],{r:.42});
  for(let j=0;j<3;j++) add(folds(I(.3,shell(t,1+j*.14,.5),rot(box([0,30.4-j*1.3,0],[12,.8,12],.4),'z',.05*(j-1),[0,30,0])),6,.13),{...TR,rough:.8,metal:0,c:0x276f80},'hips',.24);add(rot(box([2.2,29,6.9],[1.5,1.7,.5],.3),'z',.1,[2.2,29,6.9]),ST,'hips',.18);
  tabard(add,CO,{w:2.6,top:28,len:16,z:5.7,tip:4,trim:TR});
  plateLegs(add,{cloth:{c:0x2a2834,rough:.85,wear:.4},plate:LE,boot:LE,trim:ST,w:.94,sab:false});for(const [s,k] of LR) add(gemAt([s*5,15,5],1.5),ST,'shin'+k,.2);
  plateArms(add,{sleeve:CO,plate:LE,trim:TR,glove:LE,w:.96});lames(add,{plate:CO,trim:TR,n:2,r:[5,3.9,5.5],at:[9.9,44.9,0]});
  for(const [s,k] of LR) add(rot(etch(ell([s*9.9,44.9,0],[5,3.9,5.5]),strokes([[[-3,46.4],[-1,47.6],[.4,46],[-.8,44.6]],[[.4,46],[2.6,46.8],[3.4,45]]],.26),s>0?'L':'R',.05,.3),'z',-s*.32,[s*9.9,44.9,0]),SO,'arm'+k,.17);
  // Tall collar
  add({f:(x,y,z)=>{const k=(y-44)/8,a=atan2(x,z+.4),d=hypot(x/(4.9+k*2.2),(z+.4)/(4.3+k*2))-1;return max(abs(d*5)-.5,y-51-1.3*abs(x)*.25,43.6-y,z-1.4+k*1.6-(abs(x)-3)*.6)*.62;},lo:[-9,43,-8],hi:[9,54,6]},CO,'chest',.27);
  add({f:(x,y,z)=>{const k=(y-44)/8,d=hypot(x/(4.9+k*2.2),(z+.4)/(4.3+k*2))-1,top=51+1.3*abs(x)*.25,open=z-1.4+k*1.6-(abs(x)-3)*.6;return max(abs(d*5)-.7,max(y-top,open)-.2,-max(y-top,open)-.7,43.6-y)*.62;},lo:[-9,43,-8],hi:[9,54.4,6]},TR,'chest',.2);
  // Black hair, pale chin and the horned half mask
  add(ell([0,50.8,.4],[3.3,4.5,3.6]),{c:0x0d0b12,rough:1,wear:0,vary:0},'head',.28);add(cut(.3,ell([0,53,-.6],[4,4.3,4.5]),box([0,50,6],[3,4.4,4.6],1)),{c:0x1c1a22,rough:.5,wear:.5,vary:.5},'head',.26);
  const m=U(.8,ell([0,51.8,.7],[3.7,4.5,4.1]),ell([0,48.4,2.2],[2.7,2.4,2.9]));
  add(cut(.15,I(.2,shell(m,.45,.5),box([0,51.6,5],[5,5.4,4.6],.6)),...LR.map(([s])=>rot(ell([s*1.5,51.9,5.4],[1.25,.72,2.6]),'z',s*.32,[s*1.5,51.9,5])),...LR.map(([s])=>cap([s*.42,49.9,4],[s*.5,49.2,8],.32,.36)),slab('z',curve([[-2.9,48.8,1],[-1.4,47.4],[0,47],[1.4,47.4],[2.9,48.8,1],[1.3,46.4],[0,45.9],[-1.3,46.4]]),6,{t:3,k:5,e:3})),{...BONE,c:0xe6dcc2,c2:0x9a8a68},'head',.16);
  for(const [s] of LR){add(cap([s*.7,53.1,5],[s*2.9,54.3,4],.5,.35),{...BONE,c:0xd8ccae},'head',.17);for(let i=0;i<3;i++) add(cap([s*(.4+i*.7),47.7+i*.22,5.3-i*.25],[s*(.4+i*.7),46.7+i*.25,5.3-i*.25],.26,.12),BONE,'head',.14);
    add(disp(chain(1,[s*2.9,55,2.4,1.35],[s*5.4,57,2.4,1.2],[s*6.4,60,2.6,.85],[s*5.4,63.4,3.2,.1]),()=>0,.2),{...BONE,c:0xd9c79c,c2:0x6a5636,pick:(x,y)=>(57-y)*.3},'head',.2);}
  eyes(add,SO,{y:51.8,z:4.2,x:1.5,r:[.72,.3,.4],tilt:.32});
  for(const [p,r] of [[[[10.4,44,-4],[13.6,47,-6],[12,51,-6],[15.4,54,-5],[14.4,58,-6]],1.05],[[[-10.4,44,-4],[-14,46.4,-6],[-12.8,50.4,-7],[-16,53.4,-6],[-14.6,57,-6.6]],1.05],[[[4,29,-7],[9,28,-9.6],[13,25,-9],[17,26.6,-9.6],[20.4,24.4,-9]],.95],[[[-3,29,-7],[-7,26,-10],[-6,21,-12],[-10,17.4,-12.6]],.85]]) wisp(add,p,SO,'chest',{r});
  for(const [s,k] of LR) dagger(add,s,k,{blade:{...SO,c:0x3fb0c0,c2:0xd8ffff,emit:.4,rough:.15,pick:(x,y,z,n)=>(z-10)*.05+(n-.5)},grip:{c:0x8d6a3c,rough:.6,wear:.5},guard:{...GOLD,c:0xc29a50},teeth:0,w:2.2,len:23,bend:.024});
  return {bones:B,pieces:P};
}

// Pyrotechnic Sneak: ash-stained coat and hood, brass respirator, burning phial and a clockwork mine.
export function asc_saboteur(){
  const {B,P,add}=start({sh:9}),AS={c:0x443f3d,rough:.86,wear:.5,vary:.7,c2:0x2a2624,pick:(x,y)=>(20-y)*.05},LE={c:0x65402a,rough:.66,wear:.6,vary:.55},RD={c:0x7c3322,rough:.7,wear:.55,vary:.5},BR={c:0xb48a42,rough:.3,metal:1,wear:.75,vary:.4},ST={c:0x6b6764,rough:.45,metal:.7,wear:.8,vary:.6},FI=glow(0xff5e10,0xffd468,(x,y,z,n)=>(n-.35)*2.6,.6),t=torsoOf(1,1.03);
  add(wrinkle(t,.08),AS,['hips','spine','chest'],.34);add(I(.3,shell(t,.5,.42),box([0,38,0],[8.6,7,9.4],1)),{...AS,c:0x4b4541},['spine','chest'],.26);
  coat(add,{...AS,c2:0x3a2017},{top:30.8,len:21,r:6.1,flare:5,fold:.8,n:7,slit:1.7,back:.8,rag:2.6,trim:{...LE,c:0x3c2c24}});
  add(strap(t,1,{off:1,w:1.5}),RD,['spine','chest'],.22);add(strap(t,-1,{off:.8,w:1}),LE,['spine','chest'],.22);for(let i=0;i<4;i++){const y=43-i*2.7,x=(y-38)*.71;add(rot(box([x,y,6.9-abs(y-40)*.1],[1.5,.4,.4],.2),'z',.95,[x,y,6.8]),BR,'chest',.16);}
  belt(add,t,LE,BR,{off:1.1,pouches:[[-.9,1.1],[-1.6,1.3],[2.3,1.4]]});
  for(const [x,z] of [[3.6,6.4],[5.4,5.2],[7,3.4]]){vial(add,[x*1.08,25.4,z*1.12],FI,'hips',{r:1.15,len:4,cork:BR});}
  plateLegs(add,{cloth:{c:0x3b3431,rough:.9,wear:.3},plate:ST,boot:{c:0x4c3426,rough:.7,wear:.55,vary:.5},trim:LE,w:1,sab:false});plateArms(add,{sleeve:AS,plate:{...LE,c:0x4f3a2e},trim:LE,glove:LE,w:1});
  lames(add,{plate:{c:0x5a524d,rough:.55,metal:.4,wear:.75,vary:.6},trim:LE,n:3,r:[5.1,4,5.7],at:[10.1,45,0]});for(const [s,k] of LR) for(let i=0;i<4;i++) add(sph([s*13.9,44.4,-3+i*2],.42),BR,'arm'+k,.16);
  cowl(add,AS,{r:6.4,n:3,y:46.2});hood(add,AS,LE,{peak:4.6,open:[3.4,4.5,5.6],y:51});
  // Respirator
  const m=U(1,ell([0,50.6,1.8],[3.2,4,3.3]),ell([0,48.4,3.4],[2.2,2,2.4]));add(m,{c:0x4a3a2c,rough:.55,metal:.3,wear:.7,vary:.4},'head',.23);
  for(const [s] of LR){const e=[s*1.6,51.9,4.9];add(rot(ring(e,1.35,1.35,.4,.8),'x',PI/2,e),BR,'head',.15);add(ell([e[0],e[1],e[2]+.1],[1.2,1.2,.5]),glow(0xe0a83a,0xfff0b8,(x,y)=>(y-51.4)*.7,.4),'head',.15);
    const c=[s*2.5,48,4.8];add(rot(rot(U(.1,cyl(c,1.35,1,.25),cyl([c[0],c[1]+.9,c[2]],1.05,.4,.15)),'x',PI/2,c),'y',s*.6,c),BR,'head',.16);add(rot(rot(U(0,...[-.55,0,.55].map(q=>box([c[0]+q,c[1]+1.35,c[2]],[.14,.2,.9],.05))),'x',PI/2,c),'y',s*.6,c),{c:0x1a1512,rough:1,wear:0},'head',.13);}
  add(rot(U(.1,cyl([0,48.3,5.8],1.15,.7,.2),ring([0,48.9,5.8],.8,.8,.2,.2)),'x',PI/2,[0,48.3,5.8]),BR,'head',.16);add(cap([0,53.6,4.8],[0,50.6,5.4],.45),BR,'head',.16);
  // Smoking canister on the back
  add(rot(U(.2,cyl([5,42,-8.4],2,5.4,.6),cyl([5,48,-8.4],1.2,.9,.3)),'z',-.3,[5,42,-8.4]),ST,'chest',.22);for(const y of [38.6,45.4]) add(rot(cyl([5,y,-8.4],2.3,.5,.2),'z',-.3,[5,42,-8.4]),BR,'chest',.19);
  // Embers glow in its mouth
  add(sph([6.9,48.8,-8.4],.95),FI,'chest',.17);
  // Right hand: a corked phial, already lit. It stands upright once the hand turns.
  const x=-GX;add(U(.5,ell([x,GY,-2.6],[1.5,1.5,2.6]),cap([x,GY,-1],[x,GY,6.4],.72,.8)),{...FI,emit:.55,pick:(X,Y,Z)=>(1-Z)*.22},'handR',.19);add(U(.1,rot(cyl([x,GY,7],1.15,.6,.2),'x',PI/2,[x,GY,7]),rot(cyl([x,GY,1],1.05,.4,.2),'x',PI/2,[x,GY,1])),BR,'handR',.17);flame(add,[x,GY,9.2],1.75,'handR',{up:[0,0,1],n:5});
  // Left hand: the mine, spiked and ticking
  const c=[GX,GY-1.4,8.6],R=3.9;add(sph(c,R),{...BR,c:0x9a7538,vary:.6},'handL',.22);add(U(0,ring(c,R,R,.4,.5),rot(ring(c,R,R,.4,.5),'x',PI/2,c)),{...BR,c:0xd0a558},'handL',.18);
  for(const d of [[1,0,0],[0,-1,0],[0,0,1],[.6,.6,.6],[-.6,.6,.6],[.6,-.6,.6],[-.6,-.6,.6],[.6,-.6,-.6],[-.6,-.6,-.6],[.6,.6,-.6],[-1,0,0],[0,1,.2]]){const l=hypot(...d),o=c.map((v,i)=>v+d[i]/l*R*.93);add(U(.2,spike(o,d,2.2,.75),sph(o,.85)),{...BR,c:0xcaa056},'handL',.17);}
  for(const [a,b] of [[.5,.5],[-.5,.6]]) add(sph([c[0]+R*.78*sin(a),c[1]+R*b,c[2]+R*.62*cos(a)],.75),FI,'handL',.15);
  add(U(.2,cap([GX+.6,GY+2.2,8.6],[GX+1.6,GY+4.6,8.4],.3),cap([GX+1.6,GY+4.6,8.4],[GX+1,GY+5.6,8.6],.3)),LE,'handL',.15);add(sph([GX+1,GY+6,8.6],.75),FI,'handL',.15);
  return {bones:B,pieces:P};
}
