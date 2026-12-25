import {sph,ell,cap,box,ring,cyl,U,cut,I,disp,rot,chain,noise,fbm} from './sdf.mjs';
import {IRON,GOLD} from './shared.mjs';
import {S,h3,fracture,grit,MASON} from './surroundings.mjs';
const {sin,cos,atan2,hypot,abs,PI,max,min,floor,sqrt}=Math;

// The five environments of the Constellation Path and the Celestial Crucible.
const BIG=[16000,6200,1600],MID=[11000,4200,1000],SMALL=[6000,2200,600];
const MOSS={c:0x5e4a37,rough:.93,wear:.45,vary:.75,wearR:1.4,c2:0x55752f};
const RUIN={...MASON,c:0x858276,c2:0x587038,pick:(x,y,z,n)=>(n-.52)*4+(24-y)*.012};
const MARBLE={...MASON,c:0xc9c2b2,c2:0x8f897e,pick:(x,y,z,n)=>1-abs(n-.5)*14,rough:.5,vary:.4};
const BASALT={c:0x47413f,c2:0x2a2526,pick:(x,y,z,n)=>(n-.5)*3,rough:.82,wear:.8,vary:.6,wearR:1.5};
const TIMBER={c:0x6d5138,c2:0x3f2e22,pick:(x,y,z,n)=>(n-.5)*4,rough:.92,wear:.6,vary:.8,wearR:1};
const SNOW={c:0xeef5fb,rough:.85,wear:.05,vary:.12};
const ICE={c:0x9cc9e4,c2:0xf2fbff,pick:(x,y,z,n)=>(n-.42)*3,rough:.16,metal:.05,wear:.85,vary:.4,emit:.04};
const VOID={c:0x5b5478,c2:0x383255,pick:(x,y,z,n)=>(n-.5)*4,rough:.7,wear:.75,vary:.6,wearR:1.5};
const lit=(c,emit=.5)=>({c,rough:.3,wear:.1,vary:.15,emit});
const blocks=(a,w=18,h=9.5,k=1)=>disp(a,(x,y,z)=>{const r=floor(y/h),u=abs(x)>abs(z)*1.4?z+x*.2:x,q=((u+(r%2)*w/2)/w%1+1)%1,v=(y/h%1+1)%1;return (q<.06||v<.1?.9*k:0)+(h3(r,floor((u+(r%2)*w/2)/w),3)-.5)*1.2*k;},1.6*k);
/** Broken off along an uneven slope. */
const torn=(a,y0,slope=0,amp=14)=>disp(a,(x,y,z)=>max(0,(y-y0-slope*x-amp*(fbm(x*.07,2,z*.07)-.5)*2)*.8),1);
const shaft=(x,z,r,y0,y1,flutes=12)=>disp(cyl([x,(y0+y1)/2,z],r,(y1-y0)/2,.8),(X,y,Z)=>.07*r*max(0,cos(atan2(X-x,Z-z)*flutes))-.03*r,.09*r);
const shard=(x0,y0,z0,h,r,tx,tz,i)=>({f:(x,y,z)=>{const k=(y-y0)/h,u=x-x0-tx*k*h,v=z-z0-tz*k*h,w=r*(k<.72?.78+k*.36:1.04-(k-.72)*3.6);let m=-9;for(let j=0;j<6;j++){const a=j*PI/3+i;m=max(m,(u*cos(a)+v*sin(a))/(j%2?.86:1));}return max(m-w,y0-y-2)*.7;},
  lo:[x0-r*1.3-abs(tx)*h,y0-2,z0-r*1.3-abs(tz)*h],hi:[x0+r*1.3+abs(tx)*h,y0+h+1,z0+r*1.3+abs(tz)*h]});
const star=(c,r,d=1.4)=>({f:(x,y,z)=>{const u=abs(x-c[0]),v=abs(y-c[1]);return max(min(u*3.4+v,u+v*3.4)-r,abs(z-c[2])-d)*.32;},lo:[c[0]-r,c[1]-r,c[2]-d],hi:[c[0]+r,c[1]+r,c[2]+d]});
const cone=(x0,z0,r,y0,y1,s=0)=>({f:(x,y,z)=>{const k=(y-y0)/(y1-y0);return max(hypot(x-x0,z-z0)-r*max(0,k)**.8*(1+.18*sin(atan2(x-x0,z-z0)*3+s)),y-y1,y0-y)*.6;},lo:[x0-r*1.3,y0,z0-r*1.3],hi:[x0+r*1.3,y1+1,z0+r*1.3]});

export const campaign={
  // ---- Forgotten Grove ----
  // Ancient tree with a twisted double trunk, a hollow and starlight in its bark.
  elder:()=>{const wind=(p,k)=>Array.from({length:8},(_,i)=>{const y=i*17-2,a=p+i*.62;return [k*(9-i*.4)*cos(a),y,k*(9-i*.4)*sin(a),12.5-i*1.15];});
    const roots=Array.from({length:8},(_,i)=>{const a=i*.79+.3,r=44+12*sin(i*2.6);return chain(4,[7*cos(a),22,7*sin(a),7.5],[19*cos(a),12+4*sin(i*3),19*sin(a),6],[32*cos(a+.24),5,32*sin(a+.24),4.4],[r*cos(a+.1),-3,r*sin(a+.1),2]);});
    const limbs=[[2,96,3,48,126,16],[-3,104,-2,-46,132,8],[1,112,-3,14,152,-30],[-2,88,5,-34,106,34],[4,82,-4,40,96,-26]].flatMap(([x,y,z,a,b,c],i)=>{const m=[a*.5+6*sin(i*3),y+(b-y)*.35,c*.5+5*cos(i*4)];return [chain(3,[x,y,z,6.6],[...m,5],[a,b,c,2.6]),chain(2,[...m,3.6],[m[0]*1.5,m[1]+19,m[2]*1.6+8,1]),chain(2,[a,b,c,2.6],[a*1.25,b+12,c*1.2,.8])];});
    const bark=(x,y,z)=>1.9*(1-abs(2*noise(x*.24+y*.02,y*.045,z*.24)-1))-1+2.6*(fbm(x*.08,y*.06,z*.08)-.5);
    return S(BIG,[disp(cut(4,U(5,chain(5,...wind(0,1)),chain(5,...wind(PI,1)),...roots,...limbs),ell([5,30,13],[6.5,12,8])),bark,2.6),{...MOSS,pick:(x,y,z,n)=>(n-.5)*4.5+(34-y)*.02},1.5],
      [chain(1.4,[4,20,8,2.2],[6,30,6,3],[4,40,8,1.6]),lit(0x6fe8ff,.55),.8],...[[11,58,11],[-13,72,6],[6,84,10]].map(([x,y,z],i)=>[chain(.6,[x,y-9,z,.5],[x+2*sin(i*3),y,z+1,1.7],[x-1,y+10,z-1,.5]),lit(0x6fe8ff,.5),.7]));},
  // A corner of an old temple that the forest has taken back.
  mossruin:()=>S(BIG,[grit(torn(blocks(cut(.6,box([0,44,0],[46,46,11],1),box([-10,24,0],[12,26,20],.6),rot(cyl([-10,50,0],12,20,.4),'x',PI/2,[-10,50,0]))),72,.55,16),.6,.22),RUIN,1.15],
    [grit(torn(blocks(box([40,26,24],[10,30,18],1)),38,0,14),.6,.22),RUIN,1.1],[grit(shaft(-42,17,8.6,0,58),.6,.2),RUIN,.95],[grit(U(.8,box([-42,3,17],[12.5,3.4,12.5],.9),box([-42,60,17],[12,3,12],.9)),.5),RUIN,.9],
    [grit(rot(shaft(14,34,7.6,0,40),'z',1.5,[14,6,34]),.7,.2),RUIN,.95],[grit(fracture(ell([4,0,24],[46,8,26]),12,9,3,.6,1.3,2),1,.15),RUIN,1.1],
    ...[[-6,86,2,-14,44,14],[20,60,8,26,20,15],[44,48,40,46,12,43]].map(([a,b,c,d,e,f],i)=>[disp(chain(1.6,[a,b,c,1.8],[(a+d)/2+5*sin(i*4),(b+e)/2,(c+f)/2+3,1.5],[d,e,f,1]),(x,y,z)=>.5*sin(y*.8+x),.6),{c:0x4a7030,c2:0x6d9440,pick:(x,y,z,n)=>(n-.4)*4,rough:.9,vary:.6},.7])),
  // Knee-high bells that drink starlight.
  bloom:()=>S(SMALL,...Array.from({length:7},(_,i)=>{const a=i*2.4,r=i*3.1,h=30-i*2.4+5*sin(i*4),x=r*cos(a),z=r*sin(a),X=x+6*cos(a+i),Z=z+6*sin(a+i);return [[chain(.6,[x,-1,z,1.2],[x+1,h*.6,z,1],[X,h,Z,.7]),{c:0x2f6b5b,rough:.8,vary:.4},.6],
    [cut(.3,U(.8,ell([X,h-2,Z],[4.6,4.4,4.6]),cyl([X,h-5,Z],5.2,1.2,.6)),ell([X,h-5.4,Z],[3.8,4,3.8])),{c:0x49c6ff,c2:0xb4f4ff,pick:(x,y)=>(h-y)*.18-.3,rough:.35,vary:.2,emit:.42},.6]];}).flat(),
    ...Array.from({length:6},(_,i)=>{const a=i*1.05;return [disp(ell([13*cos(a),4,13*sin(a)],[8,1.1,3.4]),()=>0,0),{c:0x2d7a62,rough:.8,vary:.5},.6];})),
  // Worn flagstones, sunk into the moss. Flat enough to walk over.
  mosspath:()=>S(SMALL,...[[-20,-17,17,13],[13,-21,14,11],[-24,12,12,15],[4,8,14,12],[27,3,10,13],[-6,33,15,10],[24,29,13,10]].map(([x,z,w,d],i)=>[grit(fracture(rot(box([x,-.4,z],[w*.94,2.2,d*.94],1.4),'y',(h3(i,2,7)-.5)*.5,[x,0,z]),19,15,.6,.6,.7,i),.35,.2),{...RUIN,c:0x8c8a7d},1])),
  // Fallen standing stone with a constellation cut into its face.
  starstone:()=>S(MID,[grit(fracture({f:(x,y,z)=>max(abs(x+y*.1)-17+y*.06,abs(z)-9+y*.03,y-84+abs(x+4)*.7+4*noise(x*.2,1,z*.2),-6-y)*.8,lo:[-30,-6,-12],hi:[22,86,12]},24,34,1.6,.5,1,3),.6,.2),RUIN,1],
    ...[[-10,24],[4,36],[-9,50],[-1,66],[-14,64]].map(([x,y],i)=>[ell([x,y,8.6-y*.03],[2.6,2.6,1.4]),lit(0x7ee8ff,.6),.55]),...[[-10,24,4,36],[4,36,-9,50],[-9,50,-1,66],[-9,50,-14,64]].map(([a,b,c,d])=>[cap([a,b,8.6-b*.03],[c,d,8.6-d*.03],.8),lit(0x7ee8ff,.4),.5]),
    [grit(fracture(ell([2,0,6],[30,9,20]),10,8,3,.6,1.3,5),1,.15),RUIN,1.05],[shard(24,-2,10,26,5,.2,.1,1),{...ICE,c:0x69c6ea,emit:.2},.7],[shard(30,-2,4,17,3.6,.4,-.1,2),{...ICE,c:0x69c6ea,emit:.2},.65]),

  // ---- Shattered Sanctum ----
  // Wall bay of the temple, one tile wide: white marble, gold inlay, crumbling cornice.
  templebay:()=>S([13000,4800,900],[grit(torn(blocks(cut(.5,box([0,48,-1],[32.3,50,13],.7),rot(cyl([0,58,14],19,6,.4),'x',PI/2,[0,58,14]),box([0,36,14],[19,22,6],.4)),21,12),88,.12,8),.4,.22),MARBLE,1.05],
    [grit(U(.7,box([0,5,4],[32.4,6,14.6],.9),box([0,13,3],[32.3,1.8,12.4],.6)),.4),MARBLE,.9],...[-1,1].map(s=>[grit(shaft(s*27,15,4.6,12,76,10),.3),MARBLE,.7]),...[-1,1].map(s=>[U(.6,box([s*27,79,14],[6.4,2.4,6.4],.7),box([s*27,83,14],[7.6,1.8,7.6],.6)),MARBLE,.75]),
    [rot(ring([0,58,9.4],15,15,1,1),'x',PI/2,[0,58,9.4]),GOLD,.6],[star([0,58,9.6],13,1.2),{...GOLD,emit:.12},.6],[box([0,16.4,15.4],[32.3,.8,.9],.3),GOLD,.6],...[[-10,26],[0,32],[10,27]].map(([x,y])=>[ell([x,y,9],[1.7,1.7,1.2]),lit(0xffd98a,.45),.5]),[cap([-10,26,8.6],[0,32,8.6],.6),lit(0xffd98a,.3),.5],[cap([0,32,8.6],[10,27,8.6],.6),lit(0xffd98a,.3),.5]),
  // Starbearer. The face and one arm are gone.
  starbearer:()=>{const robe={f:(x,y,z)=>{const t=max(0,min(1,(86-y)/68)),r=11+t*9+(.5+t*1.5)*sin(atan2(x,z)*9+t*3);return max(hypot(x*.92,z*1.2)-r,y-92,18-y)*.6;},lo:[-28,18,-22],hi:[28,92,22]};
    return S(BIG,[grit(U(.8,box([0,4,0],[30,5,26],1),box([0,12,0],[25,5,22],1),box([0,18,0],[22,2.4,19],.7)),.5,.18),MARBLE,1.05],
      [grit(fracture(robe,24,34,1.1,.4,.8,2),.35,.24),MARBLE,.95],[grit(U(4,ell([0,97,0],[15,13,10.5]),ell([0,108,0],[17.5,6.4,9]),cap([0,108,0],[0,116,1],5,4.4)),.3),MARBLE,.9],
      [grit(torn(U(1.6,ell([0,124,1],[7.6,9.6,8.4]),ell([0,125,-3],[9.4,11.6,9])),126,.9,7),.3),MARBLE,.8],
      [grit(chain(3,[16,108,0,6],[27,118,8,5.2],[22,139,16,4.4],[17,147,18,3.8]),.3),MARBLE,.85],[grit(torn(chain(3,[-16,108,0,6],[-25,96,4,5.4],[-27,82,10,5]),88,0,6),.3),MARBLE,.85],
      [star([12,162,19],17,2.6),{...GOLD,emit:.3},.7],[rot(ring([12,162,19],12,12,1,1),'x',PI/2,[12,162,19]),GOLD,.6],
      [disp({f:(x,y,z)=>max(abs(z+11+(108-y)*.06-.015*x*x)-2.2,abs(x)-20-(108-y)*.05,y-110,26-y)*.7,lo:[-26,26,-26],hi:[26,111,0]},(x,y)=>1.6*sin(x*.45+y*.01),1.8),MARBLE,1],[U(.5,ring([0,86,0],12,9.4,1.4,1.8),ring([0,103,0],15,10,1,1)),GOLD,.7],
      [grit(rot(fracture(ell([-32,5,20],[10,7,8]),9,9,2,.5,1),'z',.3,[-32,5,20]),.6),MARBLE,.8]);},
  // Forsaken altar: three steps, a cracked slab and a bowl of light.
  staraltar:()=>S(MID,[grit(U(.6,cyl([0,3,0],38,4,.9),cyl([0,9,0],31,3.4,.9),cyl([0,14.6,0],24.6,2.8,.8)),.45),MARBLE,1],...[0,1,2,3].map(i=>{const a=i*PI/2+PI/4;return [grit(shaft(15*cos(a),15*sin(a),3.6,16,37,8),.3),MARBLE,.7];}),
    [grit(fracture(box([0,41,0],[23,4.4,17],1.2),30,30,.8,.6,.8,3),.4),MARBLE,.9],[ring([0,45.6,0],13,11,.9,.7),GOLD,.6],[cut(.5,ell([0,49,0],[9.6,6.6,9.6]),ell([0,53,0],[8,7,8]),box([0,58,0],[12,5.4,12],.1)),GOLD,.6],[ell([0,50.6,0],[7.2,2.2,7.2]),lit(0xffe2a0,.8),.6],
    [ring([0,18,0],22.4,22.4,.7,.6),lit(0xffd98a,.3),.6]),
  // Masonry that no longer obeys the ground. Hangs from 0 upwards.
  floatstone:()=>S(MID,[grit(fracture(blocks(U(1,box([0,22,0],[24,9,16],1),box([-6,33,0],[15,5,12],1))),17,15,2.2,.6,1.2,1),.6),MARBLE,1],[grit(fracture(cone(0,0,21,-12,16),12,12,3,.7,1.4,4),.7),MARBLE,1],
    ...[[33,34,8,8],[-32,14,-6,7],[24,2,-12,5.4],[-20,48,9,6],[14,54,-5,4.4],[38,14,-4,3.4]].map(([x,y,z,r],i)=>[grit(fracture(rot(box([x,y,z],[r,r*.8,r*.8],.8),'z',i*.9,[x,y,z]),9,9,1.6,.4,1.2,i),.5),MARBLE,.8]),[star([-6,34,12.4],8.4,1),{...GOLD,emit:.25},.55]),
  // Grand staircase that ends in the air.
  templestair:()=>S(MID,...Array.from({length:7},(_,i)=>[grit(torn(fracture(box([0,4+i*5.4,20-i*9.4],[34-i*.6,4.4+i*2.6,6],.8),30,24,1,.5,.7,i),90,0,2),.4),MARBLE,1]),...[-1,1].map(s=>[grit(torn(blocks(box([s*38,25,-6],[5,26,34],.9)),s>0?46:30,0,9),.5),MARBLE,1]),
    [grit(shaft(38,26,6,0,40),.4),MARBLE,.8],[U(.6,box([38,43,26],[8,2.4,8],.7),sph([38,51,26],5.6)),GOLD,.7],[grit(fracture(ell([-34,2,30],[18,9,13]),9,8,3,.6,1.3,2),.8),MARBLE,.95]),

  // ---- Emberfall Depths ----
  // Hexagonal basalt columns with lava in their joints.
  basalt:()=>{const col=(x0,z0,r,h,i)=>({f:(x,y,z)=>{const u=x-x0,v=z-z0;let m=-9;for(let j=0;j<6;j++){const a=j*PI/3+.3;m=max(m,u*cos(a)+v*sin(a));}const seg=((y+i*7)/17%1+1)%1;return max(m-r+(seg<.08?.9:0)+(h3(floor((y+i*7)/17),i,1)-.5)*1.1,y-h-(u*.18+v*.12),-8-y)*.82;},lo:[x0-r*1.2,-8,z0-r*1.2],hi:[x0+r*1.2,h+5,z0+r*1.2]});
    const cells=[];for(let q=-3;q<4;q++)for(let r=-2;r<3;r++){const x=q*17+(r%2)*8.5,z=r*14.6,d=hypot(x,z*1.15);if(d<52)cells.push([x,z,8.7,max(10,112-d*1.75+22*(h3(q,r,2)-.5)-max(0,z)*.55)]);}
    return S(BIG,...cells.map((c,i)=>[grit(col(...c,i),.45,.25),{...BASALT,c:[0x4b4543,0x413b3a,0x544c49][i%3]},1.05]),[ell([0,4,2],[50,15,33]),{c:0xff5a1c,c2:0xffb04a,pick:(x,y,z,n)=>(n-.5)*4,rough:.6,wear:0,vary:.3,emit:.55},1.6],
      ...[[-22,6,25],[14,8,30],[34,4,17]].map(([x,y,z],i)=>[chain(1,[x,y,z,2.2],[x+5,y+14,z-3,1.7],[x+2,y+30,z-9,.8]),lit(0xff7a2a,.6),.8]));},
  // Abandoned hoist: timber frame, great wheel, chain and a tipped ore cart.
  minerig:()=>{const beam=(a,b,r=3)=>[grit(cap(a,b,r),.5,.3),TIMBER,.9];
    return S(BIG,beam([-30,0,12],[-14,92,0],3.6),beam([30,0,12],[14,92,0],3.6),beam([-30,0,-20],[-14,92,-6],3.6),beam([30,0,-20],[14,92,-6],3.6),beam([-19,92,-3],[19,92,-3],4),beam([-25,34,10],[25,34,10],2.8),beam([-25,34,10],[17,72,3],2.4),
      [rot(ring([0,92,4],19,19,2.2,2.6),'x',PI/2,[0,92,4]),IRON,.85],...[0,1,2].map(i=>[rot(cap([-18,92,4],[18,92,4],1.4),'z',i*PI/3+.2,[0,92,4]),IRON,.75]),[rot(cyl([0,92,4],4.4,5,.6),'x',PI/2,[0,92,4]),IRON,.7],
      ...Array.from({length:9},(_,i)=>[rot(ring([18.4,84-i*6.2,5],1.6,3,.75,.9),i%2?'z':'x',PI/2,[18.4,84-i*6.2,5]),IRON,.6]),[U(.6,cap([18.4,28,5],[18.4,24,5],2),chain(1,[18.4,24,5,1.6],[23,19,5,1.6],[18,14,5,1.4],[14,18,5,.6])),IRON,.6],
      [rot(grit(cut(.8,box([-16,17,34],[17,11,11],1.4),box([-16,24,34],[14.4,13,8.6],1)),.5),'z',.34,[-16,8,34]),IRON,.9],...[-26,-6].flatMap(x=>[[rot(cyl([x,5+(x+16)*.34,45],5.4,1.4,.4),'x',PI/2,[x,5+(x+16)*.34,45]),IRON,.7]]),
      ...Array.from({length:8},(_,i)=>[grit(fracture(sph([-34-i%3*7+4*sin(i*5),3+(i%4)*2,38+7*cos(i*3)],4.4+i%3),5,5,1.6,.4,1.2,i),.5),i%3?BASALT:{c:0xff6a24,rough:.5,emit:.5,vary:.3},.8]),...[-14,14].map(z=>[box([-10,1,40+z*.5],[42,1.4,1.4],.3),IRON,.8]));},
  // Curtain wall of the lost city, one tile wide, with a slit of furnace light.
  forgewall:()=>S([12000,4600,900],[grit(torn(blocks(cut(.5,box([0,46,-1],[32.3,50,14],.7),box([0,44,14],[4,17,8],.4)),24,13,1.3),84,-.2,13),.6,.2),BASALT,1.1],[grit(U(.8,box([0,6,5],[32.4,7,15],.9),box([-26,42,9],[7,42,9],1)),.6),BASALT,1.05],
    [box([0,44,8.4],[4.4,17,1],.3),lit(0xff6a24,.7),.8],...[24,66].map(y=>[grit(box([4,y,14.4],[26,2,1.6],.5),.3),IRON,.75]),...[-14,2,18,28].flatMap(x=>[24,66].map(y=>[sph([x,y,16],1.5),IRON,.6])),[grit(fracture(ell([14,0,24],[17,8,9]),9,8,3,.6,1.3,2),.8),BASALT,1]),
  // Glass that cooled around fire.
  embercrystal:()=>S(MID,[grit(fracture(ell([0,3,0],[27,11,22]),11,9,3,.7,1.3,3),1,.15),BASALT,1.05],...[[0,0,0,62,8.4,.1,-.04],[13,0,7,42,6.4,.36,.12],[-13,0,4,48,6.8,-.32,.06],[3,0,14,28,5,.12,.44],[-9,0,-10,34,5,-.24,-.3],[19,0,-7,22,4,.55,-.2]].map((a,i)=>
    [shard(...a,i),{c:0x7a1f10,c2:0xffa03c,pick:(x,y)=>1-y/40,rough:.14,metal:.1,wear:.6,vary:.4,emit:(x,y)=>.12+.5*max(0,1-y/38)},.75])),
  // Pier of a bridge that fell. The roadway breaks off on both sides.
  brokenbridge:()=>S(BIG,[grit(blocks(U(2,box([0,-34,0],[15,70,20],1),box([0,-88,0],[21,18,26],1.4)),20,13,1.3),.6,.2),BASALT,1.25],[grit(torn(fracture(cut(.8,box([0,34,0],[64,9,24],1),rot(cyl([-46,14,0],25,40,.5),'x',PI/2,[-46,14,0]),rot(cyl([46,14,0],25,40,.5),'x',PI/2,[46,14,0])),22,16,2.4,.8,1.1,3),99,0,1),.7,.2),BASALT,1.2],
    ...[-1,1].map(s=>[grit(torn(blocks(box([0,48,s*21],[60,7,3.4],.8),16,8),54,.12*s,8),.5),BASALT,1]),...[-1,1].map(s=>[chain(1,[s*61,34,s*8,2],[s*70,22,s*9,1.7],[s*72,2,s*8,1.5]),IRON,.9])),

  // ---- Frostbound Ruins ----
  // Roofless cottage under a thick coat of snow. Fits five by four tiles at scale 2.
  frosthouse:()=>{const W={...MASON,c:0x7b8088,c2:0x59606a,pick:(x,y,z,n)=>(n-.5)*4};
    return S(BIG,[grit(torn(blocks(cut(.6,box([0,34,0],[56,38,40],1),box([0,46,0],[48,60,32],.6),box([4,20,40],[11,22,12],.6),box([-32,36,40],[8,10,12],.6),box([36,36,40],[8,10,12],.6),box([56,38,4],[12,10,9],.6)),17,10,1.2),52,.42,18),.6,.2),W,1.35],
      [grit(blocks(box([-46,60,-26],[10,60,10],1),12,9),.5),W,1.15],...[0,1,2,3].map(i=>[grit(cap([-46+i*19,66-i*9,-34],[-42+i*20,36-i*4,34],2.8,2.4),.5,.3),TIMBER,1]),[grit(cap([-54,70,-30],[30,38,-30],3.2),.5,.3),TIMBER,1],
      [disp(U(6,ell([0,0,0],[70,9,54]),ell([-40,4,46],[24,12,16]),ell([44,3,44],[22,11,18]),ell([-20,2,-8],[30,17,24])),(x,y,z)=>2*(noise(x*.06,1,z*.06)-.5),2),SNOW,1.8],[disp(U(3,ell([-46,121,-26],[13,6,13]),ell([-30,72,40],[22,5,8]),ell([-56,72,4],[8,5,30])),(x,y,z)=>1.6*(noise(x*.1,y*.1,z*.1)-.5),1.6),SNOW,1.2],
      ...[-14,-6,1,24,40].map((x,i)=>[cap([x,66-max(0,x)*.4,43],[x+.6,48-max(0,x)*.4+i%3*4,43.4],2.2,.2),ICE,.8]));},
  // A waterfall that stopped mid-fall.
  icefall:()=>{const fall={f:(x,y,z)=>{const k=max(0,(118-y)/118),w=31+9*k,zz=-10+26*k*k+7*sin(x*.19+2*noise(x*.05,1,1)*3)*(.45+k*.5)+3*sin(x*.5+y*.015);return max(abs(z-zz*.6+6)-10-4*k,abs(x)-w,y-120,-6-y)*.5;},lo:[-42,-6,-34],hi:[42,121,30]};
    return S(BIG,[grit(fracture(U(6,box([-42,56,-14],[18,66,22],4),box([42,52,-14],[18,62,22],4),box([0,50,-26],[44,64,12],4)),22,28,5,.9,1.4,2),.9,.14),{...BASALT,c:0x6d7985,c2:0x4d5763},1.4],[fall,ICE,1],
      ...Array.from({length:11},(_,i)=>{const x=-33+i*6.6,h=34+30*h3(i,1,1);return [cap([x,118-h3(i,2,1)*8,2+4*sin(i*2)],[x+sin(i)*2,118-h,7+5*sin(i*2)],4,.3),ICE,.9];}),[disp(U(5,ell([0,-2,24],[48,12,24]),ell([-42,122,-14],[20,7,24]),ell([42,115,-14],[20,7,24]),ell([0,117,-20],[40,6,16])),(x,y,z)=>1.6*(noise(x*.08,y*.08,z*.08)-.5),1.6),SNOW,1.4]);},
  // Tree of rime: every twig is a crystal.
  frosttree:()=>{const lim=[[0,34,0,26,66,8],[0,42,0,-27,74,4],[0,50,0,10,96,-18],[0,30,0,-17,56,20],[0,56,0,-6,104,10],[0,46,0,24,84,-14]];
    return S(MID,[disp(U(3,chain(3,[0,-2,0,9],[2,22,0,6.4],[-1,44,1,5],[0,64,0,3]),...Array.from({length:5},(_,i)=>{const a=i*1.26;return chain(2,[3*cos(a),8,3*sin(a),4.6],[20*cos(a),-2,20*sin(a),1.4]);}),...lim.map(([x,y,z,a,b,c])=>chain(2,[x,y,z,4],[a*.6,(y+b)/2,c*.6,2.6],[a,b,c,1.3]))),(x,y,z)=>.8*(noise(x*.3,y*.08,z*.3)-.5),.8),{c:0x7d95a8,c2:0xc9e4f4,pick:(x,y,z,n)=>(y-20)*.02+(n-.5)*3,rough:.4,wear:.8,vary:.5},.95],
      ...lim.flatMap(([,,,a,b,c],i)=>[0,1,2,3].map(j=>{const q=j/3*.55+.45,x=a*q,z=c*q,y=lim[i][1]+(b-lim[i][1])*q;return [shard(x,y-2,z,16+6*h3(i,j,1),2.6,.5*cos(i*2+j*2.2),.5*sin(i*2+j*2.2),j),{...ICE,emit:.08},.75];})),[ell([0,-1,2],[27,6,24]),SNOW,1.2]);},
  // Barricade of sharpened trunks, half buried.
  palisade:()=>S(MID,...Array.from({length:8},(_,i)=>{const x=-35+i*10,h=40+14*h3(i,3,1),t=(h3(i,4,1)-.5)*.28;return [rot(grit({f:(X,y,z)=>max(hypot(X-x,z)-4.8,hypot(X-x,z)*.9+(y-h)*.5,-6-y)*.8,lo:[x-5,-6,-5],hi:[x+5,h+1,5]},.6,.25),'z',t,[x,0,0]),TIMBER,.85];}),
    ...[[20,2],[31,-3]].map(([y,t])=>[grit(rot(cap([-40,y,6],[40,y+t,6],2.8),'z',.02,[0,y,0]),.5,.3),TIMBER,.85]),...[-22,6,28].map((x,i)=>[grit(cap([x,30,8],[x+4,-2,38],3.2,1.6),.5,.3),TIMBER,.85]),
    [disp(U(5,ell([0,-1,6],[48,9,19]),ell([-26,2,13],[17,10,12]),ell([24,1,16],[19,9,12])),(x,y,z)=>1.6*(noise(x*.08,1,z*.08)-.5),1.6),SNOW,1.2],...Array.from({length:5},(_,i)=>[ell([-31+i*15,32+i%2,6],[8,2.2,3.6]),SNOW,.8])),

  // ---- Astral Fracture ----
  // Island torn out of the ground, with a broken path on top. Its surface is at 0.
  islet:()=>S(BIG,[grit(fracture(U(8,cone(0,0,58,-128,-4,1),cone(26,12,28,-84,-4,3),cone(-30,-8,26,-70,-4,5)),19,30,6,1.1,1.5,2),1,.13),VOID,1.55],[grit(fracture(ell([0,-6,0],[62,8,50]),24,14,2.6,.9,1.1,7),.8,.16),{...VOID,c:0x6e6890},1.3],
    ...[[-20,22,-14],[14,34,-20],[32,16,-4]].map(([x,h,z],i)=>[grit(torn(shaft(x,z,7,-6,h+20),h,.3,8),.5),{...VOID,c:0x8780a8},.95]),...[[-24,-34,36,-10,-60,30],[18,-26,40,8,-56,28],[2,-20,45,4,-44,38]].map(([a,b,c,d,e,f])=>[chain(1,[a,b,c,1],[(a+d)/2+4,(b+e)/2,(c+f)/2,2.6],[d,e,f,.8]),lit(0xb48bff,.6),.9]),
    ...[[52,-30,10],[-54,-46,8],[40,-78,6],[-38,-92,5]].map(([x,y,r],i)=>[grit(fracture(ell([x,y,8],[r,r*.8,r]),8,8,2.4,.5,1.3,i),.6),VOID,.9])),
  // Gate frame that still holds a scrap of another place.
  riftring:()=>{const Y=74,arc=(R,w,h)=>disp(rot(ring([0,Y,0],R,R,w,h),'x',PI/2,[0,Y,0]),(x,y)=>{const a=atan2(x,y-Y);return max(0,6-hypot(x-38,y-Y-40)*.42)+max(0,6-hypot(x+57,y-Y+3)*.5)+(abs(((a*2.55)%1+1)%1-.5)>.45?1.2:0);},4);
    return S(BIG,[grit(fracture(arc(54,9,8.6),20,20,1.6,.6,1,2),.5,.2),{...VOID,c:0x8780a8},1.15],[disp(rot(ring([0,Y,0],45,45,1.8,2.6),'x',PI/2,[0,Y,0]),(x,y)=>max(0,5-hypot(x-34,y-Y-33)*.4)+max(0,5-hypot(x+45,y-Y+3)*.5),3),lit(0x8fd9ff,.6),.8],
      [grit(fracture(U(3,box([0,4,0],[46,9,22],1),box([0,14,0],[34,5,17],1)),20,14,2.4,.7,1.1,5),.6),VOID,1.15],...Array.from({length:7},(_,i)=>{const a=.5+i*.13;return [grit(fracture(sph([(62+i*6)*sin(a),Y+(62+i*6)*cos(a),i%2*6-3],6.4-i*.5),7,7,2,.4,1.3,i),.5),VOID,.8];}),
      ...[-1,1].map(s=>[grit(torn(blocks(box([s*46,24,0],[9,28,12],1)),s>0?44:34,0,8),.5),VOID,1]));},
  // Colossal instrument that once measured the sky. Meant to be seen from afar.
  armillary:()=>{const G={...GOLD,c:0xb59a62,rough:.42,emit:.05},c=[0,100,0],hoop=(R,w,ax,a,m=G)=>[rot(rot(ring(c,R,R,w,w*1.5),'x',PI/2,c),ax,a,c),m,1.3];
    return S(BIG,hoop(84,4.4,'y',.35),hoop(74,3.4,'y',1.6),[rot(ring(c,79,79,3.4,5),'x',.42,c),G,1.3],[rot(ring(c,58,58,2.4,3.4),'z',.7,c),{...G,c:0x8b7bc0},1.2],[grit(fracture(sph(c,25),15,15,2.4,.9,1.2,3),.7),{...VOID,emit:.02},1.2],...Array.from({length:4},(_,i)=>{const a=i*1.6;return [chain(1,[24*cos(a),86,24*sin(a),1],[25.6*cos(a+.3),100,25.6*sin(a+.3),2.2],[23*cos(a+.5),112,23*sin(a+.5),1]),lit(0xc6a2ff,.7),.9];}),
      [rot(cap([0,2,0],[0,198,0],2.6),'z',.3,c),G,1.1],...Array.from({length:12},(_,i)=>{const a=i*PI/6;return [rot(rot(box([84*cos(a),100+84*sin(a),0],[3,3,7],.8),'z',0,c),'y',.35,c),G,1];}),[grit(fracture(cone(0,0,40,-70,6,2),16,18,5,.9,1.4,4),.8),VOID,1.3]);},
  // Edge stone of a shattered platform.
  voidspur:()=>S(MID,[grit(fracture({f:(x,y,z)=>max(abs(x*.9+z*.3)-19+y*.12,abs(z*.9-x*.3)-15+y*.1,y-52-x*.5+z*.2,-26-y)*.75,lo:[-32,-26,-28],hi:[32,72,28]},15,21,4,1,1.5,2),.7,.17),VOID,1.05],[grit(fracture(rot(box([25,12,10],[11,17,10],1),'z',-.4,[25,12,10]),13,15,3,.8,1.4,6),.7),VOID,1],
    [grit(fracture(rot(box([-23,8,11],[10,13,9],1),'z',.5,[-23,8,11]),12,13,3,.8,1.4,9),.7),VOID,1],[chain(1,[-6,-2,15,1.2],[2,16,14,2.6],[-3,32,12,2],[3,46,8,.7]),lit(0xb48bff,.6),.8],[chain(.8,[14,2,19,.7],[21,13,20,1.8],[18,22,18,.6]),lit(0x7fd6ff,.55),.7],[grit(fracture(sph([13,72,0],5.4),6,6,2,.4,1.2,1),.5),VOID,.8],[grit(fracture(sph([-9,64,4],3.8),6,6,1.6,.4,1.2,3),.5),VOID,.75]),

  // ---- Celestial Crucible ----
  // One of the six monuments. Its star and seams are lit by the renderer once its Gatekeeper has fallen.
  monument:()=>{const M={...MASON,c:0x8d8898,c2:0x625d75,pick:(x,y,z,n)=>1-abs(n-.5)*12,rough:.55};
    return S(BIG,[grit(U(.8,cyl([0,4,0],40,5,1),cyl([0,12,0],33,4,1),box([0,20,0],[24,5,18],1)),.5,.18),M,1.15],[grit(fracture({f:(x,y,z)=>max(abs(x)-19+(y-24)*.05,abs(z)-12+(y-24)*.035,abs(x)*.7+abs(z)*.7-19+y*.03,y-168,22-y)*.8,lo:[-20,22,-13],hi:[20,169,13]},40,46,.9,.4,.6,3),.4,.22),M,1.05],
      [grit(rot(cut(.8,cyl([0,196,0],36,5,1),cyl([0,196,0],25,9,.6)),'x',PI/2,[0,196,0]),.4),M,1.05],[rot(ring([0,196,5.4],31,31,1.2,1),'x',PI/2,[0,196,5.4]),GOLD,.75],[star([0,196,0],23,3),{...GOLD,emit:.05},.8],...[0,1,2,3].map(i=>{const a=i*PI/2+PI/4;return [U(.6,cap([25*cos(a),196+25*sin(a),0],[14*cos(a),196+14*sin(a),0],1.6)),GOLD,.7];}),
      ...[0,1,2,3,4].map(i=>[ell([[-7,6,-5,8,0][i],44+i*25,12.6-(20+i*25)*.035],[3,3,1.5]),GOLD,.6]),...[0,1,2,3].map(i=>{const X=[-7,6,-5,8,0];return [cap([X[i],44+i*25,12-(20+i*25)*.035],[X[i+1],69+i*25,12-(45+i*25)*.035],.9),GOLD,.6];}),...[-1,1].map(s=>[grit(U(1,box([s*22,34,0],[5,16,9],1),{f:(x,y,z)=>max(abs(x-s*22)-4,abs(z)-7,y-66+abs(z)*1.6,30-y)*.6,lo:[s*22-5,30,-8],hi:[s*22+5,67,8]}),.4),M,.95]));},
  // Perimeter column, four storeys high and broken.
  greatpillar:()=>{const M={...MASON,c:0x8a8595,c2:0x5f5a70,pick:(x,y,z,n)=>1-abs(n-.5)*12,rough:.6};
    return S(BIG,[grit(U(.9,box([0,5,0],[34,6,34],1.2),cyl([0,15,0],30,5,1.4),cyl([0,23,0],26,3.4,1)),.5,.18),M,1.2],[grit(torn(fracture(shaft(0,0,22,24,190,14),50,44,1.1,.6,.6,4),158,.6,24),.5,.2),M,1.2],...[40,96].map(y=>[ring([0,y,0],22.4,22.4,1.2,2.4),GOLD,.85]),[grit(rot(fracture(shaft(44,24,17,0,52,14),30,30,1.4,.6,.8,2),'z',1.48,[44,17,24]),.5),M,1.15],
      ...[[-32,6,30,10],[12,5,44,8],[-44,4,2,6]].map(([x,y,z,r],i)=>[grit(fracture(sph([x,y,z],r),9,9,3,.6,1.3,i),.6),M,.95]),...[0,1,2].map(i=>{const a=.3+i*.8;return [chain(.8,[22*sin(a),52+i*8,22*cos(a),.6],[22.4*sin(a+.1),66+i*8,22.4*cos(a+.1),1.6],[22*sin(a-.05),82+i*8,22*cos(a-.05),.6]),lit(0xdfe8ff,.25),.7];}));},
  // Kerb along the rim, one tile wide. Low enough for the side that faces the camera.
  cruciblerim:()=>{const M={...MASON,c:0x938e9e,rough:.6};return S([7000,2600,600],[grit(fracture(U(.8,box([0,4,0],[33,7,10],1),box([0,13,-1],[33,3.4,7],.9)),33,16,.9,.4,.6,2),.4),M,.95],[box([0,16.8,-1],[33,.8,2],.3),GOLD,.6],[grit(fracture(box([0,-40,-4],[33,40,12],1),26,24,4,.9,1.2,5),.9),M,1.3],[star([0,6,10.4],6,.9),{...GOLD,emit:.2},.5]);},
  // Portal frame, wide enough for an army.
  crucgate:()=>{const M={...MASON,c:0x918c9e,c2:0x646077,pick:(x,y,z,n)=>1-abs(n-.5)*12,rough:.55};
    return S(BIG,...[-1,1].flatMap(s=>[[grit(blocks(U(1,box([s*62,58,0],[15,60,15],1),box([s*62,7,0],[22,9,22],1.2),box([s*62,112,0],[19,5,19],1)),20,15),.5),M,1.2],[grit(shaft(s*62,17,6,16,106,10),.3),M,.9],[shard(s*62,117,0,44,8,-s*.1,0,1),{...ICE,c:0xb9c6ff,emit:.25},.9],[ring([s*62,40,17],7,7,.8,1.6),GOLD,.7],[ring([s*62,84,17],7,7,.8,1.6),GOLD,.7]]),
      [grit(blocks(rot(cut(.8,cyl([0,96,0],66,12,1),cyl([0,96,0],48,20,.6),box([0,96,-60],[90,40,60],.1)),'x',-PI/2,[0,96,0]),20,15),.5),M,1.25],[star([0,150,14],20,3),{...GOLD,emit:.4},.8],[rot(ring([0,96,12.6],56,56,1.4,1.2),'x',PI/2,[0,96,12.6]),GOLD,.8]);},
  // Iron seal over a crack in the stars. Players stand inside it.
  starseal:()=>S(MID,[grit(fracture(U(.8,cyl([0,2,0],36,3,.8),cyl([0,5,0],30,2,.7)),22,20,.8,.4,.5,2),.35),{...MASON,c:0x7f7a88},.95],[ring([0,7,0],26,26,1.2,.9),GOLD,.6],[ring([0,7,0],15,15,.9,.9),GOLD,.6],...[0,1,2,3,4,5].map(i=>{const a=i*PI/3;return [U(.6,box([33*cos(a),9,33*sin(a)],[3.4,9,3.4],.8),{f:(x,y,z)=>max(abs(x-33*cos(a))+abs(z-33*sin(a))+(y-18)*.5-4,16-y)*.6,lo:[33*cos(a)-5,14,33*sin(a)-5],hi:[33*cos(a)+5,27,33*sin(a)+5]}),{...MASON,c:0x8a8593},.7];}),
    ...[0,1,2,3,4,5].map(i=>{const a=i*PI/3+PI/6;return [cap([15*cos(a),7,15*sin(a)],[26*cos(a),7,26*sin(a)],.8),GOLD,.55];}),...[0,1,2].map(i=>[chain(.5,...Array.from({length:4},(_,j)=>{const a=i*2.1+j*.2;return [(4+j*4)*cos(a),6.8,(4+j*4)*sin(a),1.5-j*.35];})),lit(0xc8d8ff,.6),.55]))
};
