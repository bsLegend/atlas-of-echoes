// Juggernaut, Berserker and Chieftain.
import {sph,ell,cap,box,ring,cyl,U,cut,I,shell,disp,rot,chain,noise} from '../sdf.mjs';
import {LR,horn,STEEL,DARK,GOLD,LEATHER,BONE} from '../shared.mjs';
import {plateLegs,face,torsoOf} from '../armor.mjs';
import {lames,plateArms,start,seams,gemAt,glow,cloth,GRIP,poly,curve,slab,inset,rim,arc,strokes,etch,cracks,spike,bareTorso,bareArms,fists,bracers,beard,eyes,tabard,belt,strap,haft,shield,skullAt,flame,wisp,fur,folds,wrinkle} from '../gear.mjs';
const {sin,cos,atan2,hypot,abs,PI,max,min}=Math;
const [GX,GY,GZ]=GRIP;
/** A weapon held in both hands hangs from its own bone, which the pose places in the right fist. */
export const twoHanded=B=>B.push({n:'haft',p:'chest',at:[-GX,GY,GZ],tip:[-GX,GY,GZ+20],main:0});

// Obsidian Colossus: cracked volcanic plate, crown of spikes, molten tower shield and war axe.
export function asc_juggernaut(){
  const {B,P,add}=start({sh:10}),OB={c:0x3f3c45,rough:.4,metal:.6,wear:.95,vary:.8,c2:0x24212a,pick:(x,y,z,n)=>(n-.5)*4},EDGE={c:0x5d5a66,rough:.38,metal:.8,wear:.9,vary:.5};
  const MAG=glow(0xff5212,0xffb03a,(x,y,z,n)=>(n-.45)*3),HIDE={c:0x5a3a2a,rough:.9,wear:.4,vary:.7},t=torsoOf(1.12,1.12);
  add(t,{c:0x1e1c22,rough:.9},['hips','spine','chest'],.36);
  add(I(.4,shell(t,.8,.6),box([0,38.6,0],[9.8,7.4,9.5],1.4)),OB,['spine','chest'],.25);
  add(etch(t,strokes([[[7.6,45],[3,42.4],[0,43]],[[3,42.4],[4.9,39.6],[2.4,36.8],[0,36.4]],[[4.9,39.6],[8.6,38.8]],[[2.4,36.8],[3.6,33.6],[6,32.4]],[[0,36.4],[0,33.4]]],.34,true),'front',1.42,.3),MAG,['spine','chest'],.17);
  add(etch(t,strokes([[[7.4,45],[3.2,42],[0,39.4],[3.6,35.6],[7,32.6]],[[3.2,42],[8.4,40]],[[0,39.4],[0,33]]],.36,true),'back',1.42,.3),MAG,['spine','chest'],.18);
  for(let j=0;j<2;j++) add(rot(ring([0,47-j*1.2,.4],5.4+j*1.3,5+j*1.1,.8,1.3),'x',.12,[0,47,0]),j?OB:EDGE,'chest',.25);
  belt(add,t,EDGE,null,{off:1.3,w:1.7});
  add(slab('z',poly([[0,32],[3.7,28.8],[0,25.4],[-3.7,28.8]]),7.2,{t:.7,k:.7,e:.2}),OB,'hips',.2);add(slab('z',poly([[0,31],[.6,29.4],[2.2,28.8],[.6,28.2],[0,26.4],[-.6,28.2],[-2.2,28.8],[-.6,29.4]]),7.9,{t:.3,k:1,e:.2}),MAG,'hips',.15);
  for(const [s,k] of LR) for(let j=0;j<2;j++){add(rot(box([s*(7.6+j*.8),25.2-j*3.6,.4],[.75,2.9,4.6-j*.5],.5),'z',s*.3,[s*7,27,0]),OB,'thigh'+k,.25);
    add(rot(box([s*(8.2+j*.8),22.8-j*3.6,.4],[.45,.32,4.3-j*.5],.15),'z',s*.3,[s*7,27,0]),MAG,'thigh'+k,.18);}
  tabard(add,HIDE,{w:3.3,len:15,rag:4,z:5.8});tabard(add,HIDE,{s:-1,w:4,len:14,rag:4,z:5.8});
  plateLegs(add,{cloth:{c:0x2a272c,rough:.9},plate:OB,boot:OB,trim:MAG,w:1.12});
  plateArms(add,{sleeve:{c:0x2c2a30,rough:.85},plate:OB,trim:EDGE,glove:{c:0x25232a,rough:.6,metal:.3},w:1.12});
  lames(add,{plate:OB,alt:OB,trim:EDGE,n:3,r:[6,5,6.6],at:[11,45.6,0]});
  for(const [s,k] of LR){
    for(const [x,y,z,dx,dy,dz,l,r] of [[12.4,49.4,.4,.55,1,0,6.4,1.5],[15.8,46.6,1,1,.62,.1,4.8,1.2],[13,48,4.6,.5,.7,.8,4.2,1.15],[13,48,-4.4,.5,.7,-.8,4.6,1.15],[9.4,50,-1.6,.1,1,-.3,3.6,1]]) add(U(.3,spike([s*x,y,z],[s*dx,dy,dz],l,r),sph([s*x,y-.2,z],r*1.25)),EDGE,'arm'+k,.2);
    add(rot(etch(ell([s*11,45.6,0],[6,5,6.6]),strokes([[[-1,51],[1.6,48.4],[.2,46.4],[2,44]],[[1.6,48.4],[4,47.6]]],.3),s>0?'L':'R',.05,.3),'z',-s*.32,[s*11,45.6,0]),MAG,'arm'+k,.17);
  }
  const hd=U(1,ell([0,52,.6],[4.3,5,4.8]),box([0,49.6,2.8],[2.5,3.8,3.1],1.4));
  add(cut(.2,shell(hd,.45,.6),rot(box([2,52.2,6.6],[2.2,.62,4],.2),'z',.26,[0,51.8,6]),rot(box([-2,52.2,6.6],[2.2,.62,4],.2),'z',-.26,[0,51.8,6]),box([0,48.6,7.6],[.42,3,3],.1),box([0,44,0],[9,3.2,9],.1)),OB,'head',.21);
  add(ell([0,51,.6],[3.7,4.4,4.1]),{c:0x0c0809,rough:1,wear:0,vary:0},'head',.32);eyes(add,glow(0xff8a1e,0xffd070,()=>.4),{y:52.3,z:4.8,x:1.75,r:[1.3,.42,.5],tilt:.26});
  add(seams(hd,1,.4,ring([0,54,.6],4.5,5,1.6,.5)),EDGE,'head',.18);add(U(.2,box([0,53.6,5.7],[.55,2.4,.8],.3),spike([0,55.6,4.8],[0,1,.12],5.6,1.15)),EDGE,'head',.18);
  for(const [s] of LR) for(const [x,y,z,dx,dy,dz,l] of [[3,55.4,3.6,.42,1,.2,3.6],[4.6,54.6,.8,.85,1,0,4.8],[3.8,55,-3,.6,1,-.5,4.2]]) add(chain(.6,[s*x,y,z,1.15],[s*(x+dx*l*.5),y+dy*l*.4,z+dz*l*.5,.8],[s*(x+dx*l*.62),y+dy*l,z+dz*l*.7,.05]),EDGE,'head',.2);
  add(spike([0,56,-1.6],[0,1,-.35],4,1),EDGE,'head',.2);
  // Shield: a jagged slab with a molten heart.
  const S=poly([[-8.6,12],[-5,13.2],[-3.6,15.6],[1,14],[3.8,16.4],[6,13.4],[9,12.6],[8,7.6],[9.4,4],[8.6,-4.6],[9.2,-8.4],[5,-13.6],[1,-17.4],[-5.6,-14],[-9,-8.6],[-8,-3],[-9.6,3.4]]);
  const relief=shield(add,S,{face:{...OB,c:0x4a4650},edge:EDGE,rimW:1.25,t:.8});
  relief(strokes([[[0,2],[2.6,5.6],[2,9],[5,12]],[[2.6,5.6],[6.6,7]],[[0,2],[-3,5],[-2.4,8.6],[-5.6,11]],[[-3,5],[-7,5.6]],[[0,2],[4.4,.8],[7.4,-2]],[[4.4,.8],[5.2,-4],[7,-7]],[[0,2],[-4,.4],[-7.2,-3]],[[-4,.4],[-4.4,-5],[-6.4,-9]],[[0,2],[.8,-4],[-.4,-9],[1,-14.6]],[[.8,-4],[3.4,-8],[4,-11.6]],[[-.4,-9],[-3.4,-11.6]]],.36),MAG,{t:.4,k:1.2});
  relief(strokes([[[0,2],[0,2.01]]],2.5),glow(0xff7a1c,0xfff0b0,(x,y,z)=>1.5-hypot(y-33.5,z-3.4)*.6),{t:1.2,k:.8});
  // Axe
  const x=-GX,c=16.4;haft(add,x,-7,21,{c:0x5a3a26,rough:.8,wear:.5,vary:.7},'handR',{band:EDGE,bands:[-7.4,8,19.4],wrap:[-3.5,6]});
  const heat=(X,Y,Z)=>(hypot(Z-c,Y-GY-2)-10.4)*.75;
  add(slab('x',curve([[c-1.7,GY,1],[c-2.2,GY-4],[c-6.8,GY-7.6,1],[c-3.6,GY-10.2],[c,GY-11],[c+3.6,GY-10.2],[c+6.8,GY-7.6,1],[c+2.2,GY-4],[c+1.7,GY,1]]),x,{t:.95,k:.42,e:.08}),{...EDGE,c2:0xff6a1a,rough:.35,pick:heat,emit:(X,Y,Z)=>heat(X,Y,Z)>.35?.6:0,metal2:0},'handR',.17);
  add(slab('x',curve([[c-1.8,GY,1],[c-1.6,GY+3],[c-3.6,GY+7.6,1],[c+.4,GY+5],[c+1.8,GY,1]]),x,{t:.9,k:.5}),EDGE,'handR',.18);
  add(rot(cyl([x,GY,c],1.9,1.2,.3),'z',PI/2,[x,GY,c]),OB,'handR',.2);
  add(slab('x',strokes([[[c-1,GY-3],[c+.8,GY-5],[c-.6,GY-6.6],[c+1.8,GY-8]]],.26),x,{t:1,k:2,e:.3}),MAG,'handR',.16);
  return {bones:B,pieces:P};
}

// Blood-Fury Executioner: bald, masked and painted, spiked iron shoulders, a blood-stained greataxe.
export function asc_berserker(){
  const {B,P,add}=start({});twoHanded(B);
  const SKIN={c:0xc98e6c,rough:.55,wear:.12,vary:.3},IR={c:0x4d4d56,rough:.42,metal:.85,wear:.85,vary:.5},RED={c:0x9c1f1f,rough:.88,wear:.3,vary:.5,c2:0x4a0c10,pick:(x,y)=>(20-y)*.07},PANT={c:0x4e3826,rough:.92,wear:.35,vary:.6},BLOOD={c:0xa31518,rough:.5,wear:0,vary:.3};
  const t=bareTorso(1.03);add(t,SKIN,['hips','spine','chest'],.35);bareArms(add,SKIN,{w:1.06});
  for(const s of [1,-1]) add(strap(t,s,{off:.45,w:1.15}),LEATHER,['spine','chest'],.23);
  add(rot(cyl([0,38,5.6],2.4,.5,.2),'x',PI/2,[0,38,5.6]),IR,'chest',.2);skullAt(add,[0,38.4,6.6],1.9,BONE,'chest');for(const [s] of LR) skullAt(add,[s*4.4,43.2,6],1.35,BONE,'chest');
  for(const [s] of LR) for(const y of [40.4,35.2]) add(sph([s*3.4*(y>38?.6:1),y+(y>38?1:-.6),5.4],.5),IR,'chest',.17);
  // Crimson waist wrap under a riveted girdle.
  add(folds(I(.4,shell(t,.7,.7),box([0,29.8,0],[12,2.6,12],.4)),5,.2),RED,'hips',.27);belt(add,t,LEATHER,IR,{y:28.2,off:1.5,w:1.2});skullAt(add,[0,28.4,7.6],1.5,BONE,'hips');
  tabard(add,RED,{w:3.6,top:27.4,len:15,rag:3,z:5.9,tip:4});tabard(add,RED,{s:-1,w:4.4,top:27.4,len:14,rag:3.4,z:5.9,tip:3});
  for(const [s,k] of LR){add(rot(box([s*7.8,24,.4],[.65,4,4.4],.5),'z',s*.24,[s*7,27,0]),{...LEATHER,c:0x3c3533},'thigh'+k,.26);
    for(const y of [22,25.4]) for(const z of [-2.6,.4,3.4]) add(rot(sph([s*8.5,y,z],.48),'z',s*.24,[s*7,27,0]),IR,'thigh'+k,.17);}
  plateLegs(add,{cloth:PANT,plate:IR,boot:{c:0x47301f,rough:.75,wear:.5,vary:.5},trim:IR,w:1.04,sab:false});
  for(const [s,k] of LR) for(let i=0;i<3;i++) add(ring([s*(5.3+i*.2),11.6-i*2.6,-.2+(i-1)*-.3],3.1-i*.16,3.1-i*.16,.5,.5),LEATHER,'shin'+k,.22);
  bracers(add,IR,LEATHER,{w:1.06});fists(add,SKIN);
  lames(add,{plate:IR,alt:DARK,trim:{...IR,c:0x6b6b76},n:3,r:[5.6,4.6,6.2],at:[10.8,45.2,0]});
  for(const [s,k] of LR) for(const [x,y,z,dx,dy,dz,l] of [[11.6,49,.2,.4,1,0,5],[14.8,46.8,.4,1,.8,0,4.6],[12.4,47.8,3.9,.5,.8,.8,3.6],[12.4,47.8,-3.7,.5,.8,-.8,3.6]]) add(U(.2,spike([s*x,y,z],[s*dx,dy,dz],l,1.1),cyl([s*x,y,z],1.5,.4,.2)),{...IR,c:0x83838f},'arm'+k,.2);
  // Head
  face(add,SKIN,{y:51.4,eye:0xff3b2a,hair:0x2a1712,brow:false});
  const hd=U(.9,ell([0,51.4,.6],[3.5,4.5,3.9]),ell([0,48.8,2],[2.5,2.3,2.6]));add(ell([0,53,-.1],[3.75,3.9,4.1]),SKIN,'head',.26);
  add(cut(.12,I(.2,shell(hd,.42,.42),U(.3,box([0,49.2,3.6],[4,2.6,4],.4),box([0,51.9,4],[3.6,.9,3.4],.3))),...LR.map(([s])=>ell([s*1.4,51.6,5],[1,.5,1.6])),...[-1,0,1].map(i=>box([i*.75,48.2,6],[.16,.9,1.6],.05))),IR,'head',.17);
  eyes(add,glow(0xff2a1c,0xff8a60,()=>.3),{y:51.6,z:4,x:1.35,r:[.7,.3,.42],tilt:.2});
  const top=ell([0,53,-.1],[3.75,3.9,4.1]);add(etch(top,strokes([[[0,57],[0,53.2]],[[.9,56.8],[1.5,54.6],[.7,53]],[[-.9,56.8],[-1.5,54.6],[-.7,53]],[[2.2,55.8],[2.6,53.6]],[[-2.2,55.8],[-2.6,53.6]]],.24),'front',.02,.2),BLOOD,'head',.16);
  add(etch(top,strokes([[[0,57],[0,53]],[[-1,56],[0,54],[1,56]]],.4),'back',.02,.2),BLOOD,'head',.17);
  // Greataxe
  const x=-GX,c=20;haft(add,x,-22,26,{c:0x6b2f22,rough:.7,wear:.5,vary:.6},'haft',{r:.72,band:IR,bands:[-14,-2,9,15.6,24.4],wrap:[-1,8]});
  add(U(.4,sph([x,GY,-23],1.5),cyl([x,GY,-23],1.1,1.4,.4)),IR,'haft',.2);add(spike([x,GY,26],[0,0,1],5,1.25),{...IR,c:0x83838f},'haft',.2);
  const blade=s=>curve([[c-2,GY,1],[c-2.4,GY+s*3.6],[c-8.6,GY+s*8.4,1],[c-5.4,GY+s*11.4],[c,GY+s*12.8],[c+5.4,GY+s*11.4],[c+8.6,GY+s*8.4,1],[c+2.4,GY+s*3.6],[c+2,GY,1]]);
  for(const s of [1,-1]) add(slab('x',blade(s),x,{t:1,k:.36,e:.05}),{c:0xc9ced8,rough:.36,metal:.4,wear:.6,vary:.4,c2:0x9c1016,metal2:.3,pick:(X,Y,Z,n)=>(noise(Z*.55,Y*.5,s*3)-.6)*7*min(1,(abs(Y-GY)-4)*.4)},'haft',.17);
  add(rot(cyl([x,GY,c],2.4,1.5,.4),'z',PI/2,[x,GY,c]),DARK,'haft',.22);
  return {bones:B,pieces:P};
}

// Volcanic War-Chief: feathered crest, burning tattoos, bronze and hide, a magma maul.
export function asc_chieftain(){
  const {B,P,add}=start({sh:9.4});twoHanded(B);
  const burn=(x,y,z)=>{const u=abs(x)-4.6,v=y-41.4,r=hypot(u,v),a=atan2(v,u);const swirl=abs(sin(r*1.5-a))<.3&&r<5.4&&y>36.4?1:0;return swirl;};
  const S0={c:0x8f5236,rough:.55,wear:.1,vary:.3},BZ={c:0xa27a42,rough:.4,metal:.85,wear:.75,vary:.5},HIDE={c:0x5b4028,rough:.92,wear:.4,vary:.7},FUR={c:0xb7aa98,rough:.95,wear:.7,vary:.7,c2:0x5e5044,pick:(x,y,z,n)=>n*1.6-.5},LAVA=glow(0xff6a18,0xffc04a,(x,y,z,n)=>(n-.4)*3);
  const t=bareTorso(1.05);add(t,S0,['hips','spine','chest'],.33);bareArms(add,S0,{w:1.1});
  const curl=(cx,cy,r,s=1)=>Array.from({length:15},(_,i)=>{const a=s*i*.42+.6,q=r*(1-i*.055);return [cx+q*cos(a),cy+q*sin(a)];});
  add(etch(t,strokes([curl(4.6,41.8,3),[[1.4,44.6],[3,45.6],[6.4,45]],[[1.2,39.4],[3.4,38],[6.4,38.4]],[[2.8,36.2],[4.4,34],[3.6,31.6]],[[.8,35],[1.8,33.6],[.8,32.2]]],.3,true),'front',.05,.26),LAVA,['spine','chest'],.17);
  add(etch(t,strokes([curl(4.4,42,2.8),[[1,38.6],[4,37],[5.8,34]],[[1,35.6],[3.2,33.6]]],.3,true),'back',.05,.26),LAVA,['spine','chest'],.18);
  for(const [s,k] of LR){const up=U(1.4,ell([s*9.6,43.6,0],[3.96,4.29,3.96]),cap([s*10.4,42,-.3],[s*13.2,37.6,-1.3],3.2,2.65),ell([s*12.1,40,1],[2.3,2.8,2.1])),lo=U(1.4,cap([s*13.6,37,-1.4],[s*15.4,30.6,2.1],2.75,1.9),ell([s*14.3,35,.2],[2.9,3,2.75]));
    add(etch(up,strokes([[[s*8.4,45.6],[s*10.6,44.4],[s*11.6,42],[s*10.4,40.6],[s*9.6,42]],[[s*11,39.6],[s*13.4,38.6]],[[s*12,41.6],[s*14.4,40.6]]],.3),'front',.05,.26),LAVA,['arm'+k],.18);
    add(etch(up,strokes([[[-1.6,44.4],[1,43],[-.8,41.2],[1.2,39.6]]],.3),s>0?'L':'R',.05,.26),LAVA,['arm'+k],.18);add(etch(lo,strokes([[[s*12.6,36.6],[s*14.6,35.4],[s*13.6,34]]],.28),'front',.05,.26),LAVA,'fore'+k,.18);}
  // Tooth necklace
  add(rot(ring([0,45.8,1.4],4.6,4.4,.35,.35),'x',.42,[0,46,0]),LEATHER,'chest',.2);
  for(let i=-4;i<=4;i++){const a=i*.27,x=5.6*sin(a),y=43.6+abs(i)*.42,z=2+4.2*cos(a);add(cap([x,y+.5,z],[x*1.05,y-1.9-(i%2?0:.8),z+.7],.52,.08),BONE,'chest',.17);}
  // Girdle, hides and fur
  add(I(.3,shell(t,.8,.6),box([0,29,0],[12,2,12],.4)),BZ,'hips',.25);add(I(.2,shell(t,1.3,.36),U(0,box([0,30.8,0],[12,.36,12],.1),box([0,27.2,0],[12,.36,12],.1))),{...BZ,c:0xc79a54},'hips',.2);
  add(rot(cyl([0,29,6.6],2.7,.6,.25),'x',PI/2,[0,29,6.6]),{...BZ,c:0xc79a54},'hips',.2);add(rot(ring([0,29,7.2],1.6,1.6,.3,.3),'x',PI/2,[0,29,7.2]),BZ,'hips',.17);add(sph([0,29,7],.9),LAVA,'hips',.17);
  add(fur({f:(x,y,z)=>{const k=(27.6-y)/9,a=atan2(x,z),d=hypot(x,z*1.12);return max(abs(d-6.4-k*2.4-.3*sin(a*13))-.6,y-27.6,19.6-3.4*abs(sin(a*6.5))-y)*.62;},lo:[-10,14.8,-10],hi:[10,28,10]},.35),HIDE,['hips','thighL','thighR'],.3);
  add(fur({f:(x,y,z)=>{const k=(27.4-y)/6,a=atan2(x,z),d=hypot(x,z*1.12);return max(abs(d-7-k*1.6)-.75,y-27.4,22.6-1.8*abs(sin(a*9))-y,z*.7+1)*.62;},lo:[-10,19,-10],hi:[10,28,3]},.45),FUR,'hips',.28);
  tabard(add,HIDE,{w:2.7,len:14,rag:4,z:6.4,tip:2});for(const [s] of LR) add(rot(slab('z',curve([[0,28,1],[1.9,24],[1.5,17],[0,13.4,1],[-1.5,17],[-1.9,24]]),7.3,{t:.45,k:.5}),'z',s*.26,[0,28,7]),{...HIDE,c:0x76583a},'hips',.24);
  for(const [s,k] of LR){add(wrinkle(U(1.6,cap([s*3.6,26,0],[s*5,15,1.4],4.1,2.9),cap([s*5,15,1.4],[s*5.8,7,.1],2.9,2)),.06),S0,['hips','thigh'+k,'shin'+k],.33);
    const calf=U(1,cap([s*5,13.6,1.4],[s*5.9,5,-.3],2.9,2.2),ell([s*5.4,10.5,-.6],[2.8,3.6,2.8]));
    add(I(.3,shell(calf,.5,.5),box([s*5.6,9,4],[3,5.4,4.6],.8)),BZ,'shin'+k,.24);add(U(.7,ell([s*5,15,3.8],[2.4,2.7,1.3]),cap([s*5,16.4,4.4],[s*5,18.4,4.6],.9,.1)),{...BZ,c:0xc79a54},'shin'+k,.22);
    add(I(.2,shell(calf,1,.3),U(0,box([s*5.4,9,4],[.35,5,5],.1),box([s*5.4,11.6,4],[3,.35,5],.1),box([s*5.4,6,4],[3,.35,5],.1))),{...BZ,c:0xc79a54},'shin'+k,.18);
    add(fur(ring([s*5.1,13.2,.2],3,3,.8,1.2),.8),FUR,'shin'+k,.26);
    add(U(1.2,ell([s*6,2.8,-.5],[2.2,2.6,2.7]),ell([s*6.2,1.7,3],[2.2,1.5,3.2]),...[-1.2,-.4,.4,1.2].map(i=>ell([s*6.4+i,1.1,6],[.55,.75,1.1]))),S0,'foot'+k,.25);
    add(U(.2,box([s*6.2,.5,2.2],[2.6,.5,4.8],.4),ring([s*6,4.6,-.4],2.4,2.6,.45,.7),rot(ring([s*6.2,2,3],2.5,2.2,.4,.55),'x',PI/2-.5,[s*6.2,2,3])),LEATHER,'foot'+k,.22);}
  bracers(add,BZ,{...BZ,c:0xc79a54},{w:1.1});fists(add,S0);
  lames(add,{sides:[LR[0]],plate:{...BZ,c:0x6b5236},alt:BZ,trim:{...BZ,c:0xc79a54},n:4,r:[5.6,4.6,6.2],at:[10.8,45.4,0]});add(strap(t,1,{off:.5,w:.9}),LEATHER,['spine','chest'],.23);
  add(rot(etch(ell([10.8,45.4,0],[5.6,4.6,6.2]),strokes([[[-2.4,49],[0,46.6],[2.4,49]],[[0,46.6],[0,43.6]],[[-2,44.4],[0,46.6],[2,44.4]]],.32),'L',.05,.32),'z',-.32,[10.8,45.4,0]),LAVA,'armL',.17);
  // Head: gilded brow, dark mane, fan of feathers
  face(add,S0,{y:51.2,eye:0xff8a2a,hair:0x1c120e});beard(add,{c:0x231712,rough:.8,wear:.5,vary:.5},{len:2.6,w:2.3,y:48.2,z:3.6});eyes(add,glow(0xff7a1c,0xffd070,()=>.3),{y:51.3,z:4.1,x:1.3,r:[.62,.26,.4],tilt:.15});
  const mane=(x,y,z)=>.24*sin(atan2(x,z+2)*15+y*.2)+.2*noise(x*2,y*.4,z*2);add(disp(cut(.3,U(1.4,ell([0,52.8,-.8],[4.1,4.3,4.2]),ell([0,48,-3.4],[4.8,6,2.4]),cap([0,46,-5],[0,31,-7.6],4,1.4)),box([0,50,5.4],[3,5,5],1)),mane,.5),{c:0x2b1c15,rough:.6,wear:.6,vary:.6},'head',.25);
  const hd=ell([0,52.4,.4],[4,4.6,4.5]);add(I(.2,shell(hd,.4,.4),box([0,53.8,2],[9,1.1,6],.3)),BZ,'head',.19);add(slab('z',curve([[0,57.6,1],[1.6,54.6],[1.1,52.4],[0,51,1],[-1.1,52.4],[-1.6,54.6]]),5.1,{t:.5,k:.6}),{...BZ,c:0xd2a65c},'head',.17);add(gemAt([0,54.4,5.8],.6),LAVA,'head',.15);
  for(const row of [0,1]) for(let i=0;i<(row?12:15);i++){const n=row?12:15,a=(i/(n-1)-.5)*(row?3.3:3.9),l=row?7.2:11.4-1.6*abs(a),o=[0,53.2,row?-.4:-1.4],F=curve([[0,57,1],[.95,58.4],[1.25,57+l*.62],[0,57+l,1],[-1.25,57+l*.62],[-.95,58.4]],4);
    const quill=slab('z',F,o[2],{t:.3,k:.4}),shaft=cap([0,55.6,o[2]+.2],[0,56+l*.9,o[2]+.2],.22,.1);
    const FE={c:row?0xe9e2d2:0xd6cfc2,rough:.8,wear:.2,vary:.35,c2:row?0x8a7c6a:0x2a2422,pick:(x,y,z)=>(hypot(x,y-53.2)-(row?9:11.4-abs(a)*1.2))*.7};
    const turn=q=>rot(rot(q,'z',-a,o),'x',row?-.22:-.42,o);add(turn(quill),FE,'head',.2);add(turn(shaft),BONE,'head',.2);}
  // Maul: cracked basalt around a molten core
  const x=-GX,c=22;haft(add,x,-23,18,{c:0x6b3324,rough:.75,wear:.5,vary:.6},'haft',{r:.78,band:BZ,bands:[-13.6,-2,8.6,15.6,17.6],wrap:[-1,8]});add(U(.2,spike([x,GY,-23],[0,0,-1],3.6,1.6),cyl([x,GY,-23],1.2,1,.3)),{...BZ,c:0xc79a54},'haft',.2);
  const rock=disp(U(.8,box([x,GY,c],[4,7.6,4],1.5),box([x,GY+6,c],[4.8,2.6,4.8],1.6),box([x,GY-6,c],[4.8,2.6,4.8],1.6)),(X,Y,Z)=>.5*(noise(X*.5,Y*.5,Z*.5)-.5)+.45*max(0,1-cracks(X*.27,Y*.27,Z*.27)*7),.8),k=(X,Y,Z)=>1.15-cracks(X*.27,Y*.27,Z*.27)*4.6;
  add(rock,{c:0x9c2a08,c2:0xffa838,rough:.5,wear:0,vary:.5,pick:k,emit:(X,Y,Z)=>.32+.3*max(0,min(1,k(X,Y,Z)))},'haft',.2);
  for(const y of [-2.1,2.1]) add(cut(.1,box([x,GY+y,c],[4.7,.85,4.7],.4),box([x,GY,c],[3.6,9,3.6],.4)),{c:0x3a2c2a,rough:.6,metal:.4,wear:.8,vary:.6},'haft',.22);
  flame(add,[x,GY+3,c+4.4],1.5,'haft',{up:[0,.6,1],n:4});
  return {bones:B,pieces:P};
}
