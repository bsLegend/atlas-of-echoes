// Occultist, Elementalist and Necromancer.
import {sph,ell,cap,box,ring,cyl,U,cut,I,shell,disp,rot,chain,noise} from '../sdf.mjs';
import {LR,GOLD,LEATHER,BONE} from '../shared.mjs';
import {cape,face} from '../armor.mjs';
import {start,seams,gemAt,glow,cloth,STAFF,casterBones,poly,curve,slab,rim,arc,strokes,etch,spike,eyes,coat,tabard,hood,cowl,flame,wisp,robe,slim,sleeves,staff,skullAt,folds} from '../gear.mjs';
const {sin,cos,atan2,hypot,abs,PI,max,min}=Math;
const [SX,SZ]=STAFF;
const orbit=B=>B.push({n:'orbit',p:'hips',at:[0,40,0],tip:[0,50,0],main:0},{n:'wisps',p:'hips',at:[0,28,0],tip:[0,36,0],main:0});
const crystal=(at,d,l,r)=>{const k=hypot(...d),u=d.map(v=>v/k);return {f:(x,y,z)=>{const p=[x-at[0],y-at[1],z-at[2]],t=p[0]*u[0]+p[1]*u[1]+p[2]*u[2],q=p.map((v,i)=>v-u[i]*t),a=max(abs(q[0])*.9+abs(q[2])*.5,abs(q[1])*.8+abs(q[2])*.7,abs(q[2])*1.05);return max(a-r*(t<l*.6?.75+.25*t/(l*.6):1-(t-l*.6)/(l*.4)),-t,t-l)*.7;},lo:at.map((v,i)=>min(v,v+u[i]*l)-r*1.3),hi:at.map((v,i)=>max(v,v+u[i]*l)+r*1.3)};};
const capeZ=(o,x,y)=>{const k=(45-y)/o.len;return o.z-k*o.slope+.95*sin(x*.95+k*2)*(.3+k)-.012*x*x;};
const onCape=(add,S,m,o)=>add({f:(x,y,z)=>max(abs(z-capeZ(o,x,y)+.84)-.36,S.d(x,y))*.7,lo:[S.lo[0],S.lo[1],-o.slope-8],hi:[S.hi[0],S.hi[1],-3]},m,['cape1','cape2'],.18);

// Void-Shaper: tattered violet robes, crown of horns, bone thorns, void runes and a skull staff.
export function asc_occultist(){
  const {B,P,add}=start(casterBones);orbit(B);
  const RO={c:0x4b2a5c,rough:.86,wear:.35,vary:.55,c2:0x1c1024,pick:(x,y)=>(24-y)*.05},DK={c:0x2f2436,rough:.9,wear:.3,vary:.6,c2:0x120c16,pick:(x,y)=>(16-y)*.06},VO=glow(0x8a2cf2,0xe0b4ff,(x,y,z,n)=>(n-.4)*2.6,.5),BO={...BONE,c:0xc9b07c,c2:0x6a5230},SKIN={c:0xcdb6c4,rough:.5,wear:.05,vary:.12},GO={...GOLD,c:0xa98a4c};
  const r=robe(add,DK,{flare:7,rag:3,bottom:.4}),t=slim(1);add(t,RO,['spine','chest'],.32);
  coat(add,RO,{top:32,len:22,r:5.6,flare:6,fold:.9,n:8,slit:1.8,rag:6,bones:'hips'});tabard(add,RO,{w:2.9,top:30.6,len:21,z:5.4,lean:4.8,tip:4,trim:{c:0x7d4f9c,rough:.6,metal:.3,wear:.5}});
  const rune=(x,y,k)=>k%3===0?[[[x-.8,y+1.1],[x-.8,y-.5],[x,y-1.2],[x+.8,y-.5],[x+.8,y+1.1]]]:k%3===1?[[[x,y+1.3],[x+.9,y],[x,y-1.3],[x-.9,y],[x,y+1.3]]]:[arc(x,y+.3,.8,-.6,3.8),[[x,y-.4],[x,y-1.5]]];
  add(slab('z',strokes([0,1,2,3].flatMap(i=>rune(0,26-i*4.1,i)),.24),7.5,{t:.55,k:1,e:.25,bend:(u,v)=>(24-v)*.235}),VO,'hips',.16);
  for(let i=0;i<4;i++) add(I(.1,shell(t,.45,.3),box([0,41.6-i*2.6,5],[1.7,.28,4],.1)),GO,['spine','chest'],.17);add(etch(t,strokes([[[1.9,31],[2.7,37],[4.4,43]],[[4,34],[4.6,38]]],.28,true),'front',.4,.3),{c:0x7d4f9c,rough:.6,wear:.4},['spine','chest'],.18);add(gemAt([0,43.4,5.9],1.1),VO,'chest',.16);
  for(const a of [-.1,.1]) add(rot(I(.2,shell(t,1,.42),box([0,30.6,0],[10,.8,10],.2)),'z',a,[0,30,0]),GO,'hips',.2);add(slab('z',poly([[0,33],[2,30.6],[0,28],[-2,30.6]]),6.4,{t:.6,k:.7,e:.2}),GO,'hips',.17);
  sleeves(add,RO,{c:0x7d4f9c,rough:.7,wear:.4},SKIN,{rag:3});add(sph([13,34.8,10.6],1.1),{...VO,emit:.6},'handL',.17);
  const cp={w:6.6,flare:6.4,len:41,z:-4.6,slope:9.6};cape(add,{...RO,c:0x4a2860},{...cp,rag:8});for(let i=0;i<9;i++) onCape(add,strokes(rune(-3.6+(i%3)*3.6+(i/3|0)*.6,33-(i/3|0)*6.4-(i%3)*1.4,i),.27),VO,cp);
  cowl(add,RO,{r:5.4,n:2,y:45.4,ragged:6});
  // Thorned bone shoulders
  for(const [s,k] of LR) for(const [x,y,z,dx,dy,dz,l] of [[6.8,45.4,1,1,.35,.2,8.4],[6.4,46.4,-1.4,.8,.7,-.3,7.8],[7.4,44.6,2.8,.9,.1,.7,6],[7.4,44.8,-3.6,.9,.3,-.6,6.6]]) add(chain(.6,[s*x,y,z,1.5],[s*(x+dx*l*.55),y+dy*l*.35,z+dz*l*.5,1.15],[s*(x+dx*l*.85),y+dy*l,z+dz*l*.8,.07]),BO,'arm'+k,.21);
  face(add,SKIN,{y:50.6,z:.8,hair:0x2a1830});eyes(add,VO,{y:50.7,z:4.3,x:1.3,r:[.8,.3,.42],tilt:.2});add(ell([0,48.1,4.7],[.8,.28,.4]),{c:0x5a2450,rough:.4,wear:0},'head',.14);
  hood(add,RO,null,{peak:4.6,dark:false,y:50.2,open:[3.2,4.8,6]});
  // Crown
  add(rot(ring([0,54.6,.4],4.9,5.2,.45,.8),'x',.1,[0,54,0]),BO,'head',.18);for(let i=-2;i<3;i++){const a=i*.46;add(slab('z',curve([[4.9*sin(a)-.9,54,1],[4.9*sin(a)+.9,54,1],[5*sin(a)+.35,57],[5.2*sin(a),59.6-abs(i)*1.1,1],[5*sin(a)-.35,57]],4),.6+5.2*cos(a),{t:.45,k:.6}),BO,'head',.17);}add(gemAt([0,55.6,6.4],.85),VO,'head',.15);
  for(const [s] of LR) add(disp(chain(1,[s*4,55,.6,1.75],[s*7.4,56.4,.2,1.6],[s*9,60,.4,1.3],[s*7.4,64,1.2,.9],[s*7.6,67.6,1.4,.08]),(x,y,z)=>.12*sin(y*3+x*2.4),.2),{...BO,pick:(x,y,z,n)=>(59-y)*.12+(n-.5)*2},'head',.22);
  // Staff: twisted roots gripping a glowing skull
  const WD={c:0x5b3a4c,rough:.75,wear:.6,vary:.6,c2:0x2e1c2a,pick:(x,y,z,n)=>(n-.5)*4};staff(add,WD,GO,{bands:[],r:.82,wave:.5,top:55});add(chain(.4,...Array.from({length:22},(_,i)=>[SX+1*cos(i*.9),36+i*.9,SZ+1*sin(i*.9),.42])),WD,'handR',.2);
  for(let i=0;i<4;i++){const a=i*PI/2+.5;add(chain(.5,[SX,53.6,SZ,1],[SX+3.6*cos(a),56.6,SZ+3.6*sin(a),.85],[SX+4.4*cos(a),61.6,SZ+4.4*sin(a),.62],[SX+(i%2?2.2:4.6)*cos(a+.4),66.6+i%2*2,SZ+(i%2?2.2:4.6)*sin(a+.4),.1]),WD,'handR',.22);}
  skullAt(add,[SX,60.4,SZ],3.3,{...VO,c:0x9a4cf0,c2:0xe6c8ff,emit:.42},'handR',{dark:{c:0x2a0a50,rough:1,wear:0}});for(const [x,h] of [[-1.4,7],[1.2,8.6],[0,6]]) wisp(add,[[SX+x,63,SZ-1],[SX+x*1.8,65,SZ-1.6],[SX+x*.6,67,SZ-1],[SX+x*1.6,62+h,SZ-1.4]],VO,'handR',{r:.55});
  // Void currents
  wisp(add,[[12,58,-6],[17.6,55,-4],[19.6,49,-1],[16,44,2],[17,41,4]],VO,'wisps',{r:.85});wisp(add,[[17,23,5],[14.6,17,11],[8,14,14.4],[1,16,15],[-2,19,14.6]],VO,'wisps',{r:.95});wisp(add,[[-16,30,-4],[-18.6,24,0],[-16,18,5],[-10.6,15,9.4]],VO,'wisps',{r:.9});
  return {bones:B,pieces:P};
}

// Primal Conduit: dusk robes burning at the hem, ice-crystal shoulders, prism staff, orbs of fire, frost and storm.
export function asc_elementalist(){
  const {B,P,add}=start(casterBones);orbit(B);
  const burn=(x,y,z)=>9.5+5.4*noise(x*.6,y*.12,z*.6)+2.4*sin(atan2(x,z)*13+y*.2)-y,hot=(x,y,z)=>max(0,min(1,burn(x,y,z)*.16));
  const RO={c:0x3d3350,rough:.85,wear:.35,vary:.45,c2:0xff6a12,pick:(x,y,z)=>hot(x,y,z)*1.5,emit:(x,y,z)=>{const h=hot(x,y,z);return h>.3?0.31+h*.1:0;}},IN={c:0x52405f,rough:.82,wear:.35,vary:.4,c2:0x2a2038,pick:(x,y)=>(28-y)*.06},AG={...GOLD,c:0xb98a4c},ICE={c:0x4aa9f0,c2:0xdaf6ff,rough:.08,metal:.1,wear:.9,vary:.3,emit:.36,pick:(x,y,z,n)=>(n-.35)*2.2},SKIN={c:0xb98468,rough:.55,wear:.06,vary:.15},FI=glow(0xff5a12,0xffd45a,null,.6),FR=glow(0x3fb4ff,0xdaf8ff,null,.55),LI=glow(0x5a6cff,0xd6deff,null,.6);
  robe(add,RO,{flare:7,rag:2,bottom:.6});const t=slim(1);add(t,IN,['spine','chest'],.32);
  coat(add,RO,{top:32,len:26,r:5.7,flare:6.6,fold:.8,n:8,slit:2.2,rag:3,bones:'hips'});tabard(add,{...RO},{w:2.9,top:30.6,len:23,z:5.5,lean:5,tip:4,trim:AG});
  for(const [s] of LR) add(rot(slab('z',curve([[0,31,1],[1.9,28],[1.7,21],[0,17,1],[-1.7,21],[-1.9,28]]),6.7,{t:.5,k:.7,e:.2,bend:(u,v)=>(28-v)*.22}),'z',s*.34,[0,31,6]),IN,'hips',.22);
  add(etch(t,strokes([[[1.2,31],[2.4,36],[5.2,43.6]],[[.2,33],[1.6,38.4],[0,43]],[[4.4,34],[5.6,38]]],.28,true),'front',.4,.32),AG,['spine','chest'],.17);add(gemAt([0,41.2,6.4],1.15),FR,'chest',.16);
  add(I(.2,shell(t,.8,.5),box([0,30.6,0],[10,1,10],.3)),AG,'hips',.22);add(slab('z',curve([[0,33.4,1],[2.4,31],[1.6,29],[0,27.4,1],[-1.6,29],[-2.4,31]]),6.4,{t:.6,k:.7,e:.2}),AG,'hips',.17);add(gemAt([0,30.6,7.2],.95),FR,'hips',.15);
  sleeves(add,{...IN,c:0x43375a},AG,SKIN);for(const [s,k] of LR) wisp(add,[[s*13,29.6,5.4],[s*14.2,31.4,6.6],[s*13,33,8.6]],FI,'fore'+k,{r:.5});
  const cp={w:6.6,flare:6.4,len:41,z:-4.6,slope:8.8};cape(add,RO,{...cp,rag:4});
  onCape(add,strokes([[[1.4,38],[-1,33.6],[1.2,32],[-1.6,26],[.8,24.6],[-.6,19.6]],[[-1,33.6],[-3.4,31.4],[-3,29]],[[-1.6,26],[-4,23]],[[1.2,32],[3.6,29.6],[3,27.4]],[[.8,24.6],[3,21.6]]],.26),LI,cp);
  cowl(add,{...IN,c:0x43375a},{r:5.2,n:2,y:45.4});add(rot(ring([0,43.6,.4],7,5.4,.4,.5),'x',.1,[0,43,0]),AG,'chest',.2);
  for(const [s,k] of LR){for(const [x,y,z,dx,dy,dz,l,r] of [[6.6,44.6,.6,1,.62,.1,9.4,1.6],[6.6,44.4,3,.8,.42,.7,6.8,1.25],[6.4,45,-2.4,.75,.85,-.45,8,1.35],[7.4,43.6,-.4,1,.12,-.2,6,1.1]]) add(crystal([s*x,y,z],[s*dx,dy,dz],l,r),ICE,'chest',.18);add(rot(cyl([s*6.8,44,1.4],2.3,.6,.2),'z',-s*.7,[s*6.8,44,1.4]),AG,'chest',.19);}
  for(const x of [-2.6,0,2.6]) add(crystal([x,44.4,-5.4],[x*.12,1,-.5],x?4.4:6,1.1),ICE,'chest',.18);
  face(add,SKIN,{y:50.6,z:.8,hair:0x2a1a1c});eyes(add,{...FR},{y:50.7,z:4.35,x:1.3,r:[.6,.26,.4],tilt:.12});add(ell([0,48.1,4.7],[.8,.28,.4]),{c:0x7a3a38,rough:.4,wear:0},'head',.14);
  const locks={c:0x2b1c20,rough:.5,wear:.4,vary:.4};for(const [s] of LR) add(chain(.6,[s*2.7,53.2,3.6,.85],[s*3.3,49,4.2,.95],[s*3.1,44.6,5.6,.7],[s*3.3,41,6.2,.15]),locks,'head',.21);
  hood(add,{...IN,c:0x43375a},AG,{peak:4.6,dark:false,y:50.2,open:[3.3,4.8,6]});
  add(slab('z',curve([[0,59,1],[.9,56.6],[2.6,55.8,1],[4,56.8,1],[3.4,54.2],[1.6,53.4],[0,51.6,1],[-1.6,53.4],[-3.4,54.2],[-4,56.8,1],[-2.6,55.8,1],[-.9,56.6]]),5.7,{t:.55,k:.7,bend:u=>-.09*u*u}),AG,'head',.17);add(gemAt([0,54.8,6.4],.9),FR,'head',.14);
  // Prism staff
  staff(add,{c:0x5d5370,rough:.45,metal:.4,wear:.7,vary:.4},AG,{bands:[5,28,38,48,52.6],r:.7});add(ell([SX,50.6,SZ],[1.2,1.5,1.2]),FR,'handR',.17);
  for(let i=0;i<4;i++){const a=i*PI/2+.6;add(chain(.4,[SX,53.4,SZ,.95],[SX+2.9*cos(a),56.2,SZ+2.9*sin(a),.8],[SX+3.1*cos(a),59.4,SZ+3.1*sin(a),.5],[SX+4.4*cos(a),62,SZ+4.4*sin(a),.08]),AG,'handR',.2);}
  add(U(0,crystal([SX,55.4,SZ],[0,1,0],13,2.5)),{c:0x9fd0ff,c2:0xffb4e8,rough:.06,metal:.1,wear:.9,vary:.2,emit:.4,pick:(x,y,z)=>.5+(x-SX)*.25+.4*sin(y*.8)},'handR',.18);
  // Orbs riding an arc of lightning
  const f=[-9.5,63.5,-3],i=[3,70,-6],l=[17.4,57,-3];add(sph(f,1.7),FI,'orbit',.18);flame(add,f,2,'orbit',{n:5,m:FI});
  for(const [o,m,S] of [[i,FR,strokes([0,1,2].flatMap(k=>{const a=k*PI/3,c=cos(a),s=sin(a);return [[[i[0]-2.5*c,i[1]-2.5*s],[i[0]+2.5*c,i[1]+2.5*s]],...[1,-1].flatMap(q=>[.5,-.5].map(w=>[[i[0]+q*1.5*c,i[1]+q*1.5*s],[i[0]+q*2.3*cos(a+q*0+w*.9),i[1]+q*2.3*sin(a+w*.9)]]))];}),.2)],[l,LI,poly([[l[0]+1,l[1]+2.7],[l[0]-1.5,l[1]-.3],[l[0]-.1,l[1]-.3],[l[0]-.9,l[1]-2.8],[l[0]+1.7,l[1]+.5],[l[0]+.3,l[1]+.5]])]]){
    add(rot(ring(o,3.3,3.3,.32,.4),'x',PI/2,o),m,'orbit',.17);add(ell(o,[3,3,.5]),{c:m===FR?0x14508c:0x2a2c8c,emit:.32,rough:.2,wear:0},'orbit',.22);for(const q of [.5,-.5]) add(slab('z',S,o[2]+q,{t:.35,k:1,e:.25}),{...m,c:m.c2,emit:.8},'orbit',.14);}
  const jag=(a,b,n,r,m,sd)=>add(chain(.1,...Array.from({length:n+1},(_,k)=>{const u=k/n,w=sin(u*PI),j=q=>k&&k<n?(noise(k*3.7+sd,q,1)*2-1)*2.2:0;return [a[0]+(b[0]-a[0])*u+j(1),a[1]+(b[1]-a[1])*u+w*2.4+j(5),a[2]+(b[2]-a[2])*u+j(9)*.6,r];})),m,'orbit',.14);
  jag([6.2,69.6,-6],[16.4,60.4,-3],9,.26,LI,2);jag([-7.4,66.6,-3.4],[-.2,70,-5.6],5,.26,FI,7);jag([18.4,53.6,-3],[16.4,46,1],6,.22,LI,4);
  return {bones:B,pieces:P};
}

// Soul-Harvester: ragged grave shrouds, pale face, hooked scythe, soul lantern and circling spirits.
export function asc_necromancer(){
  const {B,P,add}=start(casterBones);orbit(B);
  const RO={c:0x4a4848,rough:.92,wear:.35,vary:.65,c2:0x1e1d1f,pick:(x,y)=>(24-y)*.045},DK={c:0x363537,rough:.94,wear:.3,vary:.6,c2:0x151416,pick:(x,y)=>(18-y)*.06},SO=glow(0x18b878,0xb8ffd8,(x,y,z,n)=>(n-.4)*2.6,.5),BR={c:0x65452e,rough:.7,wear:.55,vary:.5},IR={c:0x58605c,rough:.42,metal:.8,wear:.8,vary:.5},PALE={c:0xc4c6bd,rough:.6,wear:.08,vary:.2};
  robe(add,DK,{flare:6.4,rag:4,bottom:.4});const t=slim(1.02);add(t,RO,['spine','chest'],.32);
  coat(add,RO,{top:32,len:21,r:5.6,flare:5.4,fold:.9,n:9,slit:1.4,rag:8,bones:'hips'});tabard(add,RO,{w:3,top:30.4,len:19,z:5.5,lean:4.2,tip:3,rag:6});
  for(let i=0;i<3;i++) add(rot(I(.2,shell(t,.45+i*.1,.4),box([0,34+i*3.4,0],[9,1.3,9],.4)),'z',[.2,-.24,.16][i],[0,36,0]),i%2?DK:RO,['spine','chest'],.25);
  for(const a of [-.14,.1]) add(rot(I(.2,shell(t,1.05,.42),box([0,30.2,0],[10,.6,10],.2)),'z',a,[0,30,0]),BR,'hips',.2);
  for(const [a,k] of [[-.9,1],[-1.6,1.15],[2.3,1.1]]){const x=6.4*sin(a),z=6*cos(a);add(rot(U(.3,box([x,28.2,z],[1.5*k,1.8*k,1],.5),box([x,29.3,z+.3],[1.6*k,.7,1],.35)),'y',a,[x,29,z]),BR,'hips',.22);}
  skullAt(add,[2.6,29.6,6.4],1.2,BONE,'hips');
  sleeves(add,RO,null,PALE,{rag:4,w:1.02});
  cape(add,RO,{w:6.6,flare:6,len:39,rag:10,z:-4.4,slope:8});cape(add,{...DK,c:0x424042},{w:7.4,flare:3,top:45.4,len:22,rag:8,z:-5.8,slope:6.4,thick:.6});cowl(add,RO,{r:5.6,n:3,y:45.8,ragged:7.5,m2:DK});add(slab('z',strokes([[[0,42],[0,42.1]]],1),7.4,{t:.6,k:.8}),BR,'chest',.18);
  // Gaunt face deep in the hood
  face(add,PALE,{y:50.4,z:.4,hair:0x55565a,brow:false});for(const [s] of LR){add(ell([s*1.4,50.8,3.95],[1.05,.8,.5]),{c:0x4d544f,rough:1,wear:0,vary:0},'head',.17);add(ell([s*2.3,48.3,3.1],[.7,1.3,.8]),{c:0x7d827c,rough:.8,wear:0},'head',.18);}
  eyes(add,SO,{y:50.8,z:4.35,x:1.4,r:[.62,.27,.42],tilt:.22});hood(add,RO,DK,{peak:5.2,dark:false,y:50.2,open:[3.2,4.8,5.8]});
  // Scythe
  const WD={c:0x6f4a32,rough:.8,wear:.55,vary:.6,c2:0x3c2619,pick:(x,y,z,n)=>(n-.5)*4},top=64;staff(add,WD,IR,{bands:[],r:.82,wave:.35,top:top+2});for(const y of [26,40]) add(disp(cyl([SX,y,SZ],1.25,2.4,.3),(x,Y,z)=>.12*sin(Y*5),.2),{c:0x4b3526,rough:.8,wear:.4},'handR',.2);add(cyl([SX,3,SZ],1.2,1.2,.3),IR,'handR',.2);
  for(let i=0;i<4;i++) add(rot(ring([SX,top-4+i*1.5,SZ],1.15,1.15,.42,.45),'z',i%2?.3:-.3,[SX,top-4+i*1.5,SZ]),BR,'handR',.18);
  add(slab('z',curve([[SX+1.4,top+2.2,1],[SX-4,top+3.6],[SX-12,top+.4],[SX-18.4,top-8],[SX-20.4,top-18.6,1],[SX-15.6,top-8.6],[SX-10,top-3.4],[SX-4.6,top-1.6],[SX+1.4,top-1.6,1]],7),SZ,{t:.75,k:.42,e:.05}),{c:0xc9d0d2,rough:.36,metal:.35,wear:.6,vary:.35,c2:0x767f82,pick:(x,y,z,n)=>(hypot(x-SX+4,y-top+14)-15.6)*.7+(n-.5)},'handR',.18);
  add(slab('z',curve([[SX-1,top+2,1],[SX+3,top+2.6],[SX+7.6,top-.6,1],[SX+4,top-.2],[SX+2.4,top-3.4,1],[SX+.4,top-1.6]]),SZ,{t:.7,k:.5}),IR,'handR',.18);add(rot(cyl([SX,top+.4,SZ],1.9,1.3,.3),'x',PI/2,[SX,top+.4,SZ]),IR,'handR',.19);
  B.push({n:'hang',p:'handL',at:[13.1,33,9.6],tip:[13.1,20,9.6],main:0});
  // Lantern of souls, hanging from the left hand
  const l=[13.1,21.4,9.6];add(U(0,rot(ring([l[0],l[1]+10.6,l[2]],1.3,1.3,.26,.28),'x',PI/2,[l[0],l[1]+10.6,l[2]]),...[0,1,2].map(i=>rot(ring([l[0],l[1]+8.9-i*1.3,l[2]],.55,.75,.2,.2),i%2?'x':'z',PI/2,[l[0],l[1]+8.9-i*1.3,l[2]]))),IR,'hang',.15);
  add(U(.3,cyl([l[0],l[1]+3.9,l[2]],2.7,.5,.2),ell([l[0],l[1]+4.6,l[2]],[2,1.5,2]),cyl([l[0],l[1]-3.9,l[2]],2.8,.7,.25),cap([l[0],l[1]+5.6,l[2]],[l[0],l[1]+6.4,l[2]],.6)),IR,'hang',.19);
  for(let i=0;i<6;i++){const a=i*PI/3;add(chain(.1,[l[0]+2.5*cos(a),l[1]-3.6,l[2]+2.5*sin(a),.3],[l[0]+2.8*cos(a),l[1],l[2]+2.8*sin(a),.3],[l[0]+2.4*cos(a),l[1]+3.6,l[2]+2.4*sin(a),.3]),IR,'hang',.16);}
  add(ell([l[0],l[1],l[2]],[1.9,3.3,1.9]),{...SO,emit:.6},'hang',.22);skullAt(add,[l[0],l[1]+.4,l[2]+1.1],1.25,{...SO,c:0xaaffd4,c2:0xeafff4,emit:.7},'hang',{dark:{c:0x04452c,rough:1,wear:0}});
  // Spirits: braided tongues of soul light
  const ghost=(p,r)=>{wisp(add,p,SO,'wisps',{r});wisp(add,p.map(([x,y,z],i)=>[x+(i%2?1.5:-1.1),y+1.6+(i%2),z-1]).slice(1),SO,'wisps',{r:r*.55});wisp(add,p.map(([x,y,z],i)=>[x+(i%2?-1.3:.9),y-1.2+(i%3)*.8,z+.8]).slice(0,-1),SO,'wisps',{r:r*.5});};
  ghost([[17.6,31,11],[20.4,34,6],[18.4,39,2],[21.6,44,-1],[20,50,-3],[22,54,-4]],.95);ghost([[2.4,12.4,16.4],[-5,11.4,15.6],[-12.6,14,11],[-17.4,20,5],[-16.6,26,0],[-19,31,-2]],.95);
  return {bones:B,pieces:P};
}
