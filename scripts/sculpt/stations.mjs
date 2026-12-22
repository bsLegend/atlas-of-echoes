import {sph,ell,cap,box,ring,cyl,U,cut,I,shell,disp,rot,chain,noise,fbm} from './sdf.mjs';
import {folds,horn,STEEL,DARK,GOLD,LEATHER,IRON,BONE} from './shared.mjs';
const {sin,cos,abs,PI,max,min,hypot,sqrt}=Math;

// Hideout stations. Each stands on the shared carved plinth, whose top is y 11,
// and faces +z towards the camera.
const one=[{n:'root',at:[0,0,0]}];
const S=(...p)=>({bones:one,pieces:p.map(([s,m,h=.6])=>({s,m,b:'root',h}))});
const WOOD={c:0x5b3b26,rough:.72,wear:.6,vary:.8,c2:0x35200f,pick:(x,y,z,n)=>(n-.45)*4}, SLATE={c:0x4a5470,rough:.62,metal:.1,wear:.7,vary:.55,wearR:1};
const lit=(c,emit=.9)=>({c,emit,rough:.25,wear:0,vary:.1}), cloth=(c,c2=0x0d0f1c)=>({c,c2,pick:(x,y,z,n)=>(n-.55)*3,rough:.9,wear:.35,vary:.5});
const grain=a=>disp(a,(x,y,z)=>.22*sin(y*.9+5*noise(x*.12,y*.5,z*.12))-.05,.3);
const gem=(c,r,k=1.7)=>({f:(x,y,z)=>(abs(x-c[0])+abs(y-c[1])/k+abs(z-c[2])-r)*.55,lo:[c[0]-r,c[1]-r*k,c[2]-r],hi:[c[0]+r,c[1]+r*k,c[2]+r]});
const flask=(x,y,z,c,k=1)=>[[U(.6,sph([x,y+2.4*k,z],2.3*k),cyl([x,y+5*k,z],.8*k,1.6*k,.2)),lit(c,.55),.34],[U(.2,cyl([x,y+6.8*k,z],1.1*k,.7*k,.2),ring([x,y+4.2*k,z],1*k,1*k,.3,.3)),GOLD,.32]];
const coins=(x,y,z,n)=>[[U(.05,...Array.from({length:n},(_,i)=>cyl([x+.35*sin(i*2.3),y+.45+i*.9,z+.35*cos(i*3.1)],1.7,.38,.12))),{...GOLD,emit:.05},.3]];
// Hooded keeper from the waist up, hands resting on the counter.
const keeper=(robe,mantle,eye,face,z=-9)=>[
  [folds(U(2,cap([0,12,z],[0,34,z],11.5,8),ell([0,37,z],[11,5.4,7])),9,.5,0,z),cloth(robe),.5],
  [folds(cut(.6,U(1.6,ell([0,41,z],[9.6,5.6,7.6]),sph([0,50,z],7.6),cap([0,54,z-2],[0,59,z-6],4.4,1)),ell([0,49,z+6.4],[4.7,5.7,5])),7,.24,0,z),cloth(mantle),.42],
  [ell([0,48.6,z+1.4],[4.4,5.2,4.2]),face?{c:face,rough:.6,wear:.3}:{c:0x05060c,rough:1,wear:0},.4],
  ...[1,-1].flatMap(s=>[[sph([s*1.7,49.6,z+5.2],.75),lit(eye,1),.26],
    [folds(U(1.4,cap([s*9.4,37,z],[s*13,30,z+5],3.7,3.4),cap([s*13,30,z+5],[s*8.4,30.4,z+14],3.2,4.1)),6,.2,s*11,z+5),cloth(robe),.42],
    [U(.7,ell([s*7.8,30.6,z+17],[2,1.5,2.5]),...[0,1,2].map(i=>cap([s*(6.6+i),30.7,z+18],[s*(6.2+i),30,z+21],.6,.45))),{c:face||0x9a7f70,rough:.65,wear:.3},.32]]),
  [U(.3,ring([0,40.6,z],9.3,7.4,.7,.7),gem([0,40.4,z+8],1.9,1.2)),GOLD,.32]];
const counter=(trim=GOLD)=>[
  [grain(cut(.3,box([0,19,10],[26,8.6,8],.6),...[-1,0,1].map(i=>box([i*16.4,19,18.4],[6.8,5.8,1.2],.4)))),WOOD,.5],
  [grain(box([0,28.2,10],[29,1.3,10.4],.5)),{...WOOD,c:0x704a2d},.5],
  [U(.2,box([0,28.2,20.5],[29,.7,.5],.2),box([0,11.8,18.2],[26.6,1,.8],.3),...[-1,1].flatMap(s=>[cyl([s*25.6,19.5,18],1.3,8,.3),sph([s*25.6,28.2,20.6],1.6)])),trim,.4],
  ...[-1,0,1].map(i=>[gem([i*16.4,19,17.8],2.5,1.3),trim,.36])];
export const stations={
  st_vendor:()=>S(...keeper(0x33408c,0x4c5cb8,0xffd277,0xb98f74),...counter(),
    [U(1.4,...[-3,-2,-1,0,1,2,3].map(i=>cap([i*1.1,45.5,-3.6],[i*.55,39-abs(i)*-.9,-2.2],1.1,.25))),{c:0xd8d3c8,rough:.9,wear:.2},.34],
    ...[-1,1].flatMap(s=>[-24,-4].map(z=>[grain(U(.5,cyl([s*31,z<-9?42:35.5,z],1.5,z<-9?32:25.5,.3),cyl([s*31,13,z],2.6,2,.4))),{...WOOD,c:0x6a4529},.5])),
    // Awning of ten sewn panels. Each stripe is its own piece, so its edges stay clean.
    ...Array.from({length:10},(_,i)=>{const cx=-31.5+i*7,top=(x,z)=>{const u=min(1,max(0,(z+29)/28));return 78-18*u**1.25-1.6*sin(PI*u)-1.2*(1-(x/35)**2)+.9*(1-((x-cx)/3.5)**2);};
      const roof={f:(x,y,z)=>max((abs(y-top(x,z))-1.1)*.78,abs(x-cx)-3.52,abs(z+15)-14),lo:[cx-3.6,54,-29.2],hi:[cx+3.6,82,-.8]};
      const hem={f:(x,y,z)=>{const q=(x-cx)/3.5,t=top(x,-1),b=t-3.4-3.2*sqrt(max(0,1-q*q));return max(abs(z+1.4-.5*(1-q*q))-1.1,abs(x-cx)-3.52,y-t-1,(b-y)*.6)*.85;},lo:[cx-3.6,46,-3.2],hi:[cx+3.6,63,1]};
      return [U(.5,roof,hem),{c:i%2?0xd9b768:0x2f3f9e,rough:.88,wear:.2,vary:.25},.36];}),
    [U(.4,cap([-36,78.5,-28],[36,78.5,-28],1.2),...[-1,1].map(s=>U(.6,sph([s*37,78.5,-28],2.3)))),GOLD,.45],
    ...flask(-22,29.4,8,0x38c6ff,1.1),...flask(-16.6,29.4,5,0xff4d78,.9),...flask(-18,29.4,14,0x7dff9a,.75),...coins(15,29.4,14,5),...coins(19,29.4,11.6,3),...coins(18.6,29.4,16,2),
    [rot(U(.3,box([22,31.4,5],[4.6,1.3,5.6],.3),box([22.4,34,5],[4,1.2,5],.3)),'y',.3,[22,31,5]),{...LEATHER,c:0x7b2c3a},.42]),
  st_outlaw:()=>S(...keeper(0x4a1420,0x8a2434,0xff7a3a,0),...counter(STEEL),
    ...[-1,1].flatMap(s=>[[U(.4,cyl([s*30,36,-14],1.3,26,.3),chain(.4,[s*30,61,-14,1.2],[s*31,66,-10,1],[s*29,66,-3,.8])),IRON,.45],
      [cut(.3,U(.3,cyl([s*29,57,-3],3.6,4.4,.4),cap([s*29,61,-3],[s*29,64.6,-3],3.4,.5),cyl([s*29,52,-3],4.2,.8,.3)),...[0,1].map(i=>rot(box([s*29,57,-3],[6,3.2,1.8],.3),'y',i*PI/2,[s*29,57,-3]))),IRON,.36],[ell([s*29,56.6,-3],[2.1,3,2.1]),lit(0xff8a3c,1),.32]]),
    // Strapped strongbox, dagger and sealed contracts on the counter.
    [grain(U(.4,box([-16,33.4,8],[7.6,4,5],.4),rot(cyl([-16,37.2,8],5,7.6,.4),'z',PI/2,[-16,37.2,8]))),{...WOOD,c:0x3f2a20},.42],
    [U(.1,...[-5.4,5.4].map(x=>shell(U(.4,box([-16+x,33.4,8],[1,4,5],.3),rot(cyl([-16+x,37.2,8],5,1,.3),'z',PI/2,[-16+x,37.2,8])),.5,.4)),box([-16,36.6,13.4],[1.7,2.1,.8],.3)),GOLD,.34],
    [U(.2,rot(box([14,29.8,14],[5.4,.4,3.8],.1),'y',.35,[14,30,14]),rot(box([16,30.4,12],[5,.4,3.6],.1),'y',-.25,[16,30,12])),{c:0xd9c79c,rough:.9,wear:.2,vary:.5},.36],[cyl([15,31,14.4],1.4,.5,.2),lit(0xd5263c,.5),.3],
    [U(.2,cap([21.4,29,5],[21.4,37,5],.45,1),cap([21.4,38.4,5],[21.4,43,5],.8),box([21.4,37.8,5],[2.8,.5,.7],.2),sph([21.4,43.6,5],1.1)),STEEL,.32]),
  st_camp:()=>S(
    ...[-1,1].flatMap(s=>[-1,1].map(t=>[grain(chain(.5,[s*24,11,9+t*11,2],[s*19,26,9+t*6,1.6])),WOOD,.45])),
    [grain(rot(box([0,27.6,9],[27,1.4,14.6],.5),'x',.12,[0,27.6,9])),{...WOOD,c:0x6d482c},.5],
    // Survey map with curled corners and inked, glowing routes.
    [{f:(x,y,z)=>{const c=29.8-.12*(z-9)+.004*x*x*(z>9?1:.4)+.35*sin(x*.4);return max(abs(y-c)-.4,abs(x)-20,abs(z-9)-11.4)*.75;},lo:[-20.5,26,-3],hi:[20.5,34,21]},{c:0xd9c594,c2:0x7b5b34,rough:.92,wear:.15,vary:.7,pick:(x,y,z,n)=>max(abs(x)-17,abs(z-9)-9)*.4+(abs(sin(x*.33+2*sin(z*.25)))<.13?.9:0)+(n-.6)},.36],
    ...[[-10,5],[4,13],[11,3]].map(([x,z],i)=>[U(.2,cap([x,30,z],[x,35,z],.35),sph([x,36,z],1.3)),lit(i?0x55cfff:0xff6b4a,.9),.28]),
    [U(.3,ring([-13,31.2,14],3.6,3.6,.6,.8),cap([-13,31,14],[-10.6,31.4,12.4],.4,.15)),GOLD,.3],
    // Expedition standard.
    [grain(cyl([-19,48,-14],1.6,37,.3)),{...WOOD,c:0x6a4529},.5],[U(.4,cap([-20,80,-14],[7,80,-14],1),gem([-19,87.4,-14],2.8),sph([7.6,80,-14],1.7)),GOLD,.42],
    [{f:(x,y,z)=>{const t=(80-y)/32,c=-14+1.6*sin(x*.35+y*.12)*t;return max(abs(z-c)-.6,abs(x+6)-10.6,y-80,51+6*(1-abs(x+6)/10.6)*-1+8*(abs(x+6)/10.6<.5?0:0)-y)*.7;},lo:[-17.5,44,-17],hi:[5.5,81,-11]},{...cloth(0x1b5d8f),c2:0xe3c578,pick:(x,y)=>(abs(abs(x+6)-8.6)<.7||hypot(x+6,y-66)<5.4&&hypot(x+6,y-66)>4||abs(x+6)+abs(y-66)*.5<1.7?1:0)},.42],
    // Crate, powder keg and a leaning pick.
    [grain(cut(.2,box([20,19,-14],[8,8,8],.5),box([20,19,-5.6],[5.6,5.6,1],.3),box([28.4,19,-14],[1,5.6,5.6],.3))),WOOD,.5],
    [disp(cyl([16,33.6,-15],5.6,6.4,.8),(x,y)=>.02*(y-33.6)**2-.5,.9),{...WOOD,c:0x7a3a2a},.45],[U(.1,...[-4,4].map(d=>ring([16,33.6+d,-15],5.6,5.6,.5,.6))),IRON,.36],
    [U(.3,chain(.3,[27,12,2,1],[30,46,-7,.9])),WOOD,.4],[chain(.5,[29.6,43,2.4,.3],[30,47,-3,1.4],[30.2,48,-8,1.7],[30.4,46,-13,1.3],[30.6,41,-18,.3]),STEEL,.36],
    [cut(.2,U(.3,cyl([-22,33,3],2.6,3.4,.3),cap([-22,36.4,3],[-22,39,3],2.4,.5)),box([-22,33,3],[5,2.3,1.3],.2),box([-22,33,3],[1.3,2.3,5],.2)),GOLD,.32],[ell([-22,32.8,3],[1.6,2.3,1.6]),lit(0x7fdcff,1),.3]),
  st_well:()=>S(
    [cut(.5,disp(cyl([0,18.4,0],29,8,1.4),(x,y,z)=>{const a=Math.atan2(x,z)*14/PI,row=Math.floor((y-10.4)/5.4),f=((a+row*.5)%1+1)%1;return (min(f,1-f)<.05||abs((y-10.4)/5.4-Math.round((y-10.4)/5.4))<.07?.8:0)+.5*(fbm(x*.2,y*.2,z*.2)-.5);},1),cyl([0,26,0],21.6,9,1)),SLATE,.6],
    [disp(ring([0,27.6,0],25.4,25.4,4.4,1.8),(x,y,z)=>.4*(fbm(x*.3,y*.3,z*.3)-.5),.4),{...SLATE,c:0x6a7698},.5],
    [{f:(x,y,z)=>max(hypot(x,z)-22,abs(y-24.4-.5*sin(hypot(x,z)*.8)-.4*sin(Math.atan2(x,z)*3+hypot(x,z)*.35))-.8)*.7,lo:[-22.4,22,-22.4],hi:[22.4,27,22.4]},{c:0x12a67f,c2:0xb8ffe2,pick:(x,y,z,n)=>max(0,sin(Math.atan2(x,z)*3+hypot(x,z)*.35)-.55)*2,emit:.42,rough:.08,wear:0,vary:.3},.5],
    // Ribbed talons close over the pool.
    ...[0,1,2,3,4].flatMap(i=>{const a=PI+(i-2)*.72,q=(r,y,w)=>[r*sin(a),y,r*cos(a),w];return [[disp(chain(1.4,q(28,12,4),q(31,28,3.6),q(27,44,2.8),q(18,55,1.7),q(11,57,.2)),(x,y)=>.35*sin(y*1.3),.4),{...BONE,c:0x9fa4a0,c2:0x3b4a52},.5],[gem([25.5*sin(a),35,25.5*cos(a)],2.1),lit(0x5cf5c0,1),.32],[ring([31*sin(a),25,31*cos(a)],4.2,4.2,.8,1.2),GOLD,.4]];}),
    ...[-.5,.5].map(a=>[U(.7,sph([29*sin(a),31.6,29*cos(a)],3),box([29*sin(a),29.4,29*cos(a)+1.4],[1.6,1.4,1.5],.4)),BONE,.34])),
  st_altar:()=>S(
    [U(.4,cyl([0,13.4,0],25,2.6,.6),cyl([0,17.6,0],19,2,.5)),SLATE,.6],[ring([0,19.8,0],18.4,18.4,.6,.7),GOLD,.45],
    [cut(.4,U(.8,cyl([0,24,0],9.4,5,.5),cyl([0,29.6,0],14,1.4,.5),cyl([0,20,0],12,1.2,.5)),...[0,1,2,3,4,5].map(i=>box([10*sin(i*PI/3),24,10*cos(i*PI/3)],[1.7,3,1.7],.4))),{...SLATE,c:0x5f5a86},.5],
    [cut(.3,cyl([0,31.8,0],12.4,1.4,.4),cyl([0,33.4,0],10.4,1.4,.3)),GOLD,.4],[cyl([0,31.7,0],10.2,.5,.2),lit(0xb06bff,.6),.45],
    // Twin rune-cut crescents hold the rift between them.
    ...[-1,1].flatMap(s=>[[disp(chain(1.6,[s*19,14,-3,5.4],[s*27,32,-3,5],[s*27.4,51,-3,4],[s*20,67,-3,2.6],[s*9,76,-3,.3]),(x,y,z)=>.5*(fbm(x*.2,y*.2,z*.2)-.5)+(abs(z+3)>2.9?.7:0),.6),{...SLATE,c:0x57507e},.5],
      [chain(.5,[s*22.6,26,1.6,1],[s*25.6,38,1.4,1.1],[s*25,51,.6,.9],[s*20,62,-.6,.5]),lit(0xd59bff,.8),.36],...[[22.6,22,5.9],[27.6,42,5]].map(([x,y,r])=>[rot(ring([s*x,y,-3],r,r,.9,1.3),'z',s*-.2,[s*x,y,-3]),GOLD,.4]),[gem([s*29,57,-3],3,1.9),lit(0xffd58a,.7),.34]]),
    ...[0,1,2,3,4].map(i=>{const a=(i-2)*.52;return [U(.1,cyl([21*sin(a),18.4+(i%2),21*cos(a)],1.5,2.6+(i%2),.3),ell([21*sin(a),23.4+2*(i%2),21*cos(a)],[.6,1.4,.6])),{c:0xe3d4bd,rough:.6,emit:(x,y)=>y>21.6+2*(i%2)?1:0,wear:.1},.3];})),
  st_dummy:()=>S(
    [grain(U(1,cyl([0,24,-3],3.4,14,.5),...[0,1,2,3].map(i=>{const a=i*PI/2+.78;return cap([17*cos(a),12.4,-3+17*sin(a)],[2*cos(a),22,-3+2*sin(a)],2.2,1.8);}))),WOOD,.5],
    // Burlap body, lashed to a yoke.
    [disp(U(2.4,ell([0,42,-2],[12.4,13,9]),ell([0,33,-2],[10,7,8])),(x,y,z)=>.22*sin(x*2.1)*sin(y*2.1)+.6*(fbm(x*.2,y*.2,z*.2)-.5),.6),{c:0xa98a58,c2:0x6a5030,pick:(x,y,z,n)=>(n-.5)*4,rough:.95,wear:.3,vary:.6},.42],
    [grain(cap([-31,48,-3],[31,48,-3],2.3)),WOOD,.45],
    ...[-1,1].flatMap(s=>[[disp(cap([s*13,48,-3],[s*27,48,-3],4.4,3.9),(x,y,z)=>.2*sin(x*2.1)*sin(y*2.1),.3),{c:0x9d7e4e,rough:.95,wear:.3,vary:.6},.42],[U(.05,...[15,20,25].map(x=>rot(ring([s*x,48,-3],4.4,4.4,.5,.6),'z',PI/2,[s*x,48,-3]))),LEATHER,.36],
      [U(.3,...[0,1,2,3,4,5,6].map(i=>cap([s*27,48,-3],[s*(33+i%2*2),48+3.6*cos(i*.9),-3+3.6*sin(i*.9)],.8,.2))),{c:0xd8b862,rough:.95,wear:.2},.34],
      [I(.4,shell(ell([s*15,48.6,-2],[6.4,5.8,6.4]),0,.7),box([s*15,52.4,-2],[7,3.6,8],.4)),STEEL,.42]]),
    [disp(ell([0,61.6,-1],[7.6,8.6,7.4]),(x,y,z)=>.2*sin(x*2.1)*sin(y*2.1),.3),{c:0xb4935e,rough:.95,wear:.3,vary:.6},.4],
    [U(.3,I(.3,shell(ell([0,63,-2],[8.6,9.6,8.6]),0,.8),box([0,71.6,-3],[10,6.4,10],.4)),ring([0,65.4,-2],8.6,8.6,.8,1)),STEEL,.38],
    [chain(.8,[0,70,-1,1],[0,75,-3,2.2],[0,76,-9,2],[0,70,-14,.5]),{c:0xc22f42,rough:.9,wear:.3,vary:.6},.42],
    ...[-1,1].map(s=>[sph([s*2.8,61.6,5.6],1.2),{c:0x15100c,rough:.3},.28]),
    // Painted archery target strapped to the chest.
    [rot(cyl([0,41,9.4],13.6,1.5,.4),'x',PI/2-.12,[0,41,9.4]),{c:0xe9e0cc,c2:0xc62a3a,pick:(x,y)=>{const r=hypot(x,y-41);return r<2.8||r>5.8&&r<9||r>12.2?1:0;},rough:.8,wear:.3,vary:.4},.4],
    [rot(ring([0,41,9.4],13.8,13.8,.9,1.9),'x',PI/2-.12,[0,41,9.4]),GOLD,.4],
    ...[[4,46,.3],[-6,36,-.25]].map(([x,y,t])=>[U(.2,cap([x,y,10],[x+t*22,y+5,27],.42),...[0,1,2].map(i=>cap([x+t*18,y+4.2,24],[x+t*22+1.7*cos(i*2.1),y+5.4+1.7*sin(i*2.1),28],.3))),{c:0xcfb98c,rough:.8,wear:.2},.28])),
  st_device:()=>S(
    [U(.6,cyl([0,14,0],36,2.4,.6),cyl([0,17.6,0],27,1.8,.5)),SLATE,.6],[U(.1,ring([0,16.6,0],34.6,34.6,.7,.6),ring([0,19.6,0],26,26,.6,.6)),GOLD,.45],
    ...Array.from({length:12},(_,i)=>{const a=i*PI/6;return [gem([31*sin(a),17,31*cos(a)],1.5,.9),lit(0x6fd6ff,.8),.34];}),
    [U(1.4,cyl([0,20,0],13,2,.6),cyl([0,24,0],6.4,5,.6),ell([0,29.4,0],[8.6,2.6,8.6])),GOLD,.45],
    ...[0,1,2,3].flatMap(i=>{const a=i*PI/2+PI/4,q=(r,y,w)=>[r*sin(a),y,r*cos(a),w];return [[chain(1,q(29,18,3),q(39,30,2.9),q(42,46,2.4),q(37,60,1.7),q(30,66,.3)),{...GOLD,c:0x9c7434},.45],[chain(.6,q(31,20,1.3),q(36.4,31,1.3),q(39,46,1.1),q(34.6,58,.8)),DARK,.4],[gem([42*sin(a),48,42*cos(a)],2.7,1.8),lit(0x8fe0ff,.9),.32]];}),
    // The atlas itself: engraved continents over a lit sea.
    [disp(sph([0,47,0],14.6),(x,y,z)=>fbm(x*.13+3,y*.13,z*.13)>.5?-.7:.1,.8),{c:0x0f4f9c,c2:0xf0cd84,pick:(x,y,z)=>(fbm(x*.13+3,y*.13,z*.13)-.5)*60,emit:(x,y,z)=>fbm(x*.13+3,y*.13,z*.13)>.5?.06:.42,rough:.25,metal:.4,wear:.2,vary:.3},.42]),
  st_brazier:()=>S(
    [U(.7,cyl([0,14,0],9.4,2.4,.5),cyl([0,22,0],4.4,7,.5),cyl([0,29.4,0],7,1.5,.5)),SLATE,.45],[U(.1,ring([0,16.6,0],8.4,8.4,.6,.6),ring([0,30.6,0],6.8,6.8,.6,.6),cyl([0,22,0],5,1,.3)),GOLD,.36],
    ...[0,1,2].map(i=>{const a=i*PI*2/3+.5,q=(r,y,w)=>[r*sin(a),y,r*cos(a),w];return [chain(.6,q(6,29,1.2),q(10.4,36,1.2),q(9,45,.9),q(5,51,.2)),GOLD,.36];})),
};
