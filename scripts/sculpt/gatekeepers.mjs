// The six Gatekeepers of the Constellation Path. They reuse the bodies of the
// other figures and replace whatever makes a silhouette.
import {sph,ell,cap,box,ring,cyl,U,cut,I,disp,rot,chain,noise,fbm} from './sdf.mjs';
import {LR,GOLD,IRON,BONE,LEATHER,folds,horn} from './shared.mjs';
import {robed,warlord,crawler,lit,gem,crystal,wing} from './mobs.mjs';
const {sin,cos,abs,PI,max,min,hypot,atan2}=Math;
const adder=P=>(s,m,b,h=.4)=>P.push({s,m,b,h});
const star=(c,r,d=.8)=>({f:(x,y,z)=>{const u=abs(x-c[0]),v=abs(y-c[1]);return max(min(u*3.2+v,u+v*3.2)-r,abs(z-c[2])-d)*.34;},lo:[c[0]-r,c[1]-r,c[2]-d],hi:[c[0]+r,c[1]+r,c[2]+d]});
const SILVER={c:0xaab4c8,rough:.32,metal:.9,wear:.7,vary:.35},WOOD={c:0x4b3524,rough:.8,wear:.6,vary:.6};
const hoop=(c,R,w,ax,a)=>rot(rot(ring(c,R,R,w,w),'x',PI/2,c),ax,a,c);

/** I. A traveller with a wide hat, a pack and a staff that ends in a captured star. */
export function wanderer(){
  const f=robed({robe:0x27365c,mantle:0x3c5488,inner:0x1b2340,glow:0x8fd0ff,boss:1}),add=adder(f.pieces),GL=lit(0x8fd0ff);
  add(disp(U(.8,rot(cyl([0,46.4,.4],11.4,.6,.5),'x',.1,[0,46,0]),chain(1.6,[0,46,0,5.2],[.6,51,-1.4,3.4],[2.6,56,-4,1.2],[5.4,57.4,-6.4,.3])),(x,y,z)=>.5*sin(atan2(x,z)*5)*min(1,hypot(x,z)/11),.6),{c:0x2a3350,rough:.85,wear:.5,vary:.5},'head',.36);
  add(rot(ring([0,47.6,.2],5.4,5.4,.7,.8),'x',.1,[0,46,0]),SILVER,'head',.28);add(gem([0,48,5.8],1.3),GL,'head',.24);
  add(U(1,box([0,33,-7.4],[5.4,6,3.2],1.6),rot(cyl([0,40.6,-7.6],2.6,7.6,.8),'z',PI/2,[0,40.6,-7.6])),LEATHER,'chest',.4);for(const s of [1,-1])add(ring([s*4.6,40.6,-7.6],.1,2.9,.5,.5),SILVER,'chest',.3);
  const x=-11.6,z=11.4;add(chain(.4,[x,3,z,.8],[x+.5,26,z+.3,.75],[x-.4,52,z,.9]),WOOD,'handR',.3);for(const y of [20,40])add(cyl([x,y,z],1.2,.6,.2),SILVER,'handR',.26);
  add(U(.4,...[1,-1].map(s=>chain(.5,[x,51,z,1],[x+s*6,55,z,.8],[x+s*5.4,63,z,.6],[x+s*1.6,66.4,z,.15]))),SILVER,'handR',.28);add(star([x,59.6,z],6.4,1.1),GL,'handR',.26);
  for(let i=0;i<4;i++){const a=.5+i*1.5;add(star([8*sin(a),24-i*4,8*cos(a)],2,2),GL,'hips',.28);}
  return f;
}
/** II. An antlered warden who carries a lantern on a crook. Moss grows on the shoulders. */
export function lanternkeeper(){
  const f=robed({robe:0x22402f,mantle:0x3b5a34,inner:0x142a22,glow:0x7dffb0,boss:1,shards:1}),add=adder(f.pieces),GL=lit(0x7dffb0),MOSS={c:0x4f7038,c2:0x7a8f4a,pick:(x,y,z,n)=>(n-.5)*5,rough:.95,wear:.2,vary:.7};
  for(const [s] of LR){add(horn([[s*2.6,46,.4,1.7],[s*8,50,-1.4,1.5],[s*13,57,-1,1.2],[s*14.4,66,2,.1]]),BONE,'head',.32);add(horn([[s*7,49.4,-1.2,1.2],[s*8,56,2.6,.9],[s*6.6,61,4.4,.08]]),BONE,'head',.3);add(horn([[s*12.6,56,-1,1.1],[s*18,59,-2,.8],[s*21,65,-1,.08]]),BONE,'head',.3);
    add(disp(ell([s*7.6,40,-.4],[5.6,3.8,5.4]),(x,y,z)=>1.6*(fbm(x*.5,y*.5,z*.5)-.5),1),MOSS,'chest',.42);}
  add(cut(.3,ell([0,42.6,5.6],[3.4,4.6,1.6]),ell([1.5,43.4,7],[.8,.6,1]),ell([-1.5,43.4,7],[.8,.6,1])),BONE,'head',.26);for(const s of [1,-1])add(sph([s*1.5,43.4,5.9],.7),GL,'head',.24);
  const x=-11.6,z=11.4;add(chain(.6,[x,3,z,1],[x+.7,30,z,1],[x-.4,56,z,1.1],[x-1,66,z+3,1],[x,69,z+10,.8],[x,65,z+14.6,.6]),WOOD,'handR',.32);
  const L=[x,53,z+14.6];add(cap([x,65,L[2]],[x,60.6,L[2]],.3),IRON,'handR',.24);add(U(.4,cyl([x,59.4,L[2]],3.4,.7,.3),{f:(X,Y,Z)=>max(hypot(X-x,Z-L[2])+(Y-60)*1.2-3,60-Y)*.6,lo:[x-3.4,60,L[2]-3.4],hi:[x+3.4,63,L[2]+3.4]},cyl([x,46.4,L[2]],3.9,.8,.3)),IRON,'handR',.28);
  for(let i=0;i<6;i++){const a=i*PI/3;add(cap([x+3.4*cos(a),46.6,L[2]+3.4*sin(a)],[x+3.1*cos(a),59.4,L[2]+3.1*sin(a)],.42),IRON,'handR',.25);}add(disp(ell(L,[2.7,4.6,2.7]),(X,Y)=>.4*sin(Y*1.4),.4),GL,'handR',.28);
  return f;
}
/** III. A masked priestess. Two golden serpents rise from her shoulders. */
export function twinserpent(){
  const f=robed({robe:0x5a3c1c,mantle:0x8a6426,inner:0x35201a,glow:0xffd76a,arms:1,boss:1});f.pieces=f.pieces.filter(p=>![].concat(p.b).some(b=>b.startsWith('arm2')||b.startsWith('fore2')));
  const add=adder(f.pieces),GL=lit(0xffd76a),SC={c:0xb58a35,c2:0x4d3a1c,pick:(x,y,z,n)=>sin(x*1.9+z*1.2)*sin(y*1.7)*1.4+(n-.5)*2,rough:.34,metal:.55,wear:.8,vary:.4},BELLY={c:0xe8d6a0,rough:.6,wear:.4,vary:.4};
  for(const [s,k] of LR){const b=['chest','arm2'+k,'fore2'+k];add(chain(2.6,[s*4,36,-4,3.6],[s*12,33,-6.6,4],[s*19.6,38,-4,3.9],[s*20,47,-1,3.5],[s*15.6,54,1.6,3.2],[s*17,60,7,3]),SC,b,.42);
    add(chain(2,[s*18.8,39,-1.2,2.4],[s*19,47,1.6,2.3],[s*15,53.4,4.4,2.1],[s*16.8,58.4,9,2]),BELLY,b,.38);
    const h=[s*17.4,61,12];add(cut(.4,U(1.4,ell([h[0],h[1]+.6,h[2]],[3.8,2.8,5.2]),ell([h[0],h[1],h[2]+5],[2.7,1.8,3.6])),box([h[0],h[1]-1.5,h[2]+6],[4,.6,6],.2)),SC,'fore2'+k,.34);add(ell([h[0],h[1]-2.6,h[2]+3.4],[2.5,1,4.8]),SC,'fore2'+k,.34);
    add({f:(x,y,z)=>max(hypot((x-h[0])*.75,(y-55.6)*.8)-6.6,abs(z-6-abs(x-h[0])*.16)-.8)*.7,lo:[h[0]-9,47,3],hi:[h[0]+9,64,9]},SC,'fore2'+k,.38);
    for(const q of [1,-1]){add(sph([h[0]+q*2.7,h[1]+1.6,h[2]+2],.9),GL,'fore2'+k,.24);add(cap([h[0]+q*1.4,h[1]-.6,h[2]+7],[h[0]+q*1.3,h[1]-3.6,h[2]+7.6],.5,.05),BONE,'fore2'+k,.24);}}
  add(cut(.2,ell([0,42.8,3.4],[4,5.2,3.4]),...[1,-1].map(s=>rot(ell([s*1.7,43.2,7],[1.1,.4,1.6]),'z',s*.3,[s*1.7,43.2,7]))),GOLD,'head',.26);for(const s of [1,-1])add(ell([s*1.7,43.2,5.6],[.9,.34,.5]),GL,'head',.22);
  for(let i=0;i<7;i++){const a=-1.2+i*.4;add(cap([4.4*sin(a),46.6,1+2*cos(a)],[9*sin(a),53+5*cos(a),0],.8,.1),GOLD,'head',.28);}add(ring([0,36.4,.6],6.6,5.4,.8,1),GOLD,'chest',.32);
  const x=-11.6,z=11.4;add(chain(.3,[x,3,z,.75],[x,51,z,.8]),GOLD,'handR',.3);for(const p of [0,PI])add(chain(.6,...Array.from({length:9},(_,i)=>[x+2.2*cos(i*.95+p),16+i*4.6,z+2.2*sin(i*.95+p),.9-.03*i])),SC,'handR',.28);add(sph([x,55,z],3),GL,'handR',.28);
  return f;
}
/** IV. A dead king. The crown and the great sword are broken, the heart still burns. */
export function brokenking(){
  const f=warlord({kind:'champion',plate:0x3b2a2c,plate2:0x57383a,trim:{...GOLD,c:0x9a6a34},cloth:0x5e1420,banner:0,glow:0xff4a36,rag:7});
  f.pieces=f.pieces.filter(p=>!(p.b==='chest'&&p.s.hi[2]<-5&&p.s.hi[1]>50)&&!(p.b==='head'&&p.s.hi[1]>59.4)&&!(p.b==='handR'&&p.s.hi[2]>20));
  const add=adder(f.pieces),GL=lit(0xff4a36),CR={...GOLD,c:0xb0803a};
  add(cut(.2,ring([0,56.4,.6],5.6,5.8,.8,1.7),box([4,57,5],[2.6,4,3],.2)),CR,'head',.28);for(let i=0;i<7;i++){const a=1.5+i*.72,h=[9,6,10,3.4,8.6,10,5][i];add(cap([5.7*sin(a),57,.6+5.8*cos(a)],[6.8*sin(a),57+h,.6+6.9*cos(a)],1.3,h<6?.9:.1),CR,'head',.28);}
  for(const [a,y] of [[.4,64],[.9,60.6],[.1,60]])add(gem([9*sin(a),y,.6+9*cos(a)],1.2),CR,'head',.26);
  for(const [x0,y0,x1,y1] of [[0,39,-5,44],[0,39,5.4,42],[0,39,2,31],[0,39,-4.4,33]])add(chain(.5,[x0,y0,8.4,1],[(x0+x1)/2+.8,(y0+y1)/2,8.2,.8],[x1,y1,6.6,.2]),GL,'chest',.28);
  // One shoulder is a mass of iron spikes.
  add(disp(ell([13.4,46.4,0],[7,5.8,7.6]),(x,y,z)=>1.2*(fbm(x*.3,y*.3,z*.3)-.5),.8),{...IRON,c:0x3a2c2e},'armL',.4);for(let i=0;i<5;i++)add(horn([[12+i*1.4,49,-4+i*2.2,1.6],[16+i*1.6,54,-6+i*3,1.1],[17+i*2,60-i,-6+i*3.4,.08]]),{...IRON,c:0x4a3437},'armL',.34);
  const x=-15.7,y=27.6;add({f:(X,Y,Z)=>{const e=abs(Y-y),W=5.2+.05*Z,brk=Z-34-(Y-y)*.9-1.6*sin(Y*1.7);return max(abs(X-x)-1.25*(1-e/(W*1.2)),e-W,6-Z,brk)*.6;},lo:[x-1.4,y-7.6,5.6],hi:[x+1.4,y+7.6,42]},{c:0x6d6468,rough:.35,metal:.85,wear:.9,vary:.5},'handR',.28);
  add(chain(.4,[x,y-1,8,1.6],[x,y+1.6,17,1.7],[x,y-1.4,25,1.6],[x,y+1,33,1]),GL,'handR',.26);for(const [Y,Z,r] of [[31,42,2.4],[26,45,1.9],[30,49.6,1.5]])add(rot(box([x,Y,Z],[.8,r,r*1.3],.2),'x',Y,[x,Y,Z]),{c:0x6d6468,rough:.35,metal:.85,wear:.9},'handR',.28);
  return f;
}
/** V. A crawling mouth full of swallowed stars. */
export function stardevourer(){
  const f=crawler({pairs:4,y:18,knee:[23,33],foot:[35,0],spread:.48,fat:11.4,chitin:0x34264e,flesh:0x4d2f6e,dark:0x120c1e,tipc:0x8a78b8,glow:0xc06bff,brood:1});
  f.pieces=f.pieces.filter(p=>p.b!=='head');const add=adder(f.pieces),GL=lit(0xc06bff),CH={c:0x34264e,rough:.32,metal:.25,wear:.85,vary:.55,c2:0x120c1e,pick:(x,y,z,k)=>(k-.5)*4},y=19;
  add(disp(cut(1.2,U(2,ell([0,y,12],[10.4,10,9]),ell([0,y+1,4],[8,7.4,7])),ell([0,y-.4,20],[8,7.6,9])),(x,Y,z)=>.6*sin(atan2(x,Y-y)*8),.7),CH,'head',.44);
  for(let r=0;r<2;r++)for(let i=0;i<14-r*3;i++){const n=14-r*3,a=i*2*PI/n+r*.2,R=8.8-r*1.8,z=19.4-r*4;add(cap([R*cos(a),y+R*.95*sin(a),z],[R*.45*cos(a),y+R*.42*sin(a),z+3.6-r],1.1-r*.2,.06),BONE,'head',.3);}
  add(disp(sph([0,y-.4,12.6],4.4),(x,Y,z)=>.8*(fbm(x*.5,Y*.5,z*.5)-.5),.6),lit(0xf0d4ff),'head',.32);for(let i=0;i<7;i++){const a=.35+i*.41;add(sph([9.4*cos(a),y+3+8*sin(a),12.4-abs(i-3)],[.9,1.2,1.5,1.7,1.5,1.2,.9][i]),GL,'head',.28);}
  for(const s of [1,-1]){add(horn([[s*7,y+7,8,2.2],[s*14,y+15,8,1.9],[s*15.6,y+24,14,1.3],[s*10.6,y+29,21,.1]]),{...CH,c:0x5a4a80},'head',.38);add(horn([[s*8,y-5,13,1.7],[s*13,y-9,20,1.4],[s*8,y-12,27,.1]]),BONE,'head',.34);}
  for(let i=0;i<6;i++)add(crystal([(i%2?1:-1)*(2+i*.7),y+8-i*.3,-2-i*3.4],16-abs(i-2)*2.4,2.4-i*.15,(i%2?4:-4),-3),{...GL,emit:.75},i<2?'hips':'tail',.36);
  return f;
}
/** VI. Keeper of every road: four arms, wings of plate and a turning sky behind the crown. */
export function atlaskeeper(){
  const f=robed({robe:0x3a2a66,mantle:0xb58a3c,inner:0x5a2a78,glow:0xffe39a,arms:1,wings:1,shards:1,boss:1});
  f.pieces=f.pieces.filter(p=>!/^wing/.test([].concat(p.b)[0]));const add=adder(f.pieces),GL=lit(0xffe39a),VI=lit(0xb88cff),PL={...GOLD,c:0xc79a48,emit:.05},c=[0,49,-5];
  for(const [s,k] of LR){for(let i=0;i<6;i++){const a=-.1+i*.27,b=i<3?'wing1'+k:'wing2'+k,L=20+i*3.6,p=[s*(5+i*3.4),39+i*2.6,-7-i*.7],q=[s*(5+i*3.4+L*cos(a)),39+i*2.6+L*sin(a)-5+i,-10-i];
      add({f:(x,y,z)=>{const dx=q[0]-p[0],dy=q[1]-p[1],l=hypot(dx,dy),u=((x-p[0])*dx+(y-p[1])*dy)/l/l,v=((x-p[0])*-dy+(y-p[1])*dx)/l;return max(abs(v)-3*(1-u*u*.9)*(u<.1?.7+u*3:1),abs(z-p[2]-(q[2]-p[2])*u)-.7,-u*l,(u-1)*l)*.62;},lo:[min(p[0],q[0])-3,min(p[1],q[1])-3.4,q[2]-1],hi:[max(p[0],q[0])+3,max(p[1],q[1])+3.4,p[2]+1]},PL,b,.36);
      add(cap(p.map((v,j)=>v+(q[j]-v)*.15+(j===2?.8:0)),p.map((v,j)=>v+(q[j]-v)*.86+(j===2?.8:0)),.5,.2),i%2?VI:GL,b,.26);}}
  add(hoop(c,17,.9,'y',0),PL,'chest',.32);add(hoop(c,14.6,.7,'y',.5),PL,'chest',.3);add(hoop(c,12.4,.6,'x',.6),PL,'chest',.3);for(let i=0;i<12;i++){const a=i*PI/6;add(i%2?sph([17*cos(a),49+17*sin(a),-5],1.2):star([17*cos(a),49+17*sin(a),-5],4,1),i%2?PL:GL,'chest',.28);}
  add(cut(.2,ell([0,43,2.6],[4.2,5.4,4]),...[1,-1].map(s=>ell([s*1.7,43.6,6.6],[1,.42,1.4]))),{c:0xe6dcc4,rough:.3,metal:.3,wear:.4,vary:.2},'head',.26);for(const s of [1,-1])add(ell([s*1.7,43.6,5.8],[.85,.36,.5]),GL,'head',.22);
  add(ring([0,47.4,.8],4.4,4.6,.6,.9),PL,'head',.26);for(let i=0;i<5;i++){const a=-1+i*.5;add(cap([4.4*sin(a),48,.8+4.6*cos(a)],[5.6*sin(a),[52,55,60,55,52][i],.8+5.6*cos(a)],.9,.06),PL,'head',.26);}add(gem([0,49,5.8],1.4),VI,'head',.24);
  const x=-11.6,z=11.4;add(chain(.3,[x,3,z,.8],[x,54,z,.85]),PL,'handR',.3);const o=[x,63,z];add(hoop(o,7,.6,'y',.3),PL,'handR',.28);add(hoop(o,5.8,.5,'y',1.7),PL,'handR',.28);add(sph(o,2.7),VI,'handR',.28);add(star([x,72,z],4,.9),GL,'handR',.26);
  return f;
}
