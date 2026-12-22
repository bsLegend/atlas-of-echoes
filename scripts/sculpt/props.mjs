import {sph,ell,cap,box,ring,cyl,U,cut,I,shell,disp,rot,chain,noise,fbm} from './sdf.mjs';
import {LR,fur,folds,wrinkle,horn,STEEL,DARK,GOLD,LEATHER,IRON,BONE} from './shared.mjs';
const {sin,cos,atan2,hypot,abs,PI,max,min,sqrt}=Math;

// Environment kit. One static bone keeps the file format identical.
const one=[{n:'root',at:[0,0,0]}];
const STONE={c:0x59525a,rough:.82,wear:.55,vary:.6,wearR:1.4}, TRIM={c:0x716672,rough:.74,wear:.6,vary:.5,wearR:1.2};
const rock=(a,amp,s=.1)=>disp(a,(x,y,z)=>amp*(fbm(x*s,y*s,z*s)-.5)*2+amp*.25*(fbm(x*s*3.6,y*s*3.6,z*s*3.6)-.5),amp*.5);
const S=(...p)=>({bones:one,pieces:p.map(([s,m,h=1])=>({s,m,b:'root',h}))});
export const kit={
  wall:()=>S(
    [rock(box([0,34,0],[24.4,34,17],1.4),.7),{...STONE,c:0x443c46},1.1],
    ...[0,1,2,3].flatMap(j=>[0,1].map(i=>{const w=j%2?[15,8.4]:[9.4,14.4];const x=j%2?(i?15.6:-8.6):(i?9.6:-14.4);return [rock(cut(.6,box([x,12+j*14,16.4],[w[i]-.6,6.6,3.2],1),sph([x+w[i]*(i?.8:-.7),16+j*14,20.5],2.6)),.6,.2),{...STONE,c:[0x5d545d,0x50474f,0x665b62,0x544a55][j]},.8];})),
    [rock(box([0,2.6,18],[24.6,4,6],1),.4),TRIM,.85],
    [U(.8,box([0,68.5,2],[24.8,2.2,20],.7),box([0,72,1],[24.6,1.8,17],.6)),TRIM,.85]),
  arch:()=>S(
    [rock(cut(.6,box([0,40,0],[24.4,40,15],1),box([0,24,16],[12.5,26,9],.5),rot(cyl([0,50,16],12.5,9,.4),'x',PI/2,[0,50,16])),.6),{...STONE,c:0x463d48},1],
    [rot(cut(.4,cyl([0,50,15.6],16,2.4,.7),cyl([0,50,15.6],12.6,6,.2),box([0,40,15.6],[20,9.9,9],.1)),'x',0,[0,0,0]).f?cut(.4,rot(cyl([0,50,15.6],16,2.4,.7),'x',PI/2,[0,50,15.6]),rot(cyl([0,50,15.6],12.6,6,.2),'x',PI/2,[0,50,15.6]),box([0,35,15.6],[20,15,9],.1)):0,TRIM,.75],
    ...[1,-1].map(s=>[U(.8,cyl([s*14.4,25,16.4],2.4,24,.4),cyl([s*14.4,3,16.4],3.7,3,.7),cyl([s*14.4,49,16.4],3.7,2,.6)),TRIM,.7]),
    [U(1.2,ell([0,32,10],[5,6.4,4.6]),cap([0,26,10],[0,4,10.6],6.6,8.6),ell([0,24,11],[8.4,5,4.6]),cap([5,22,14],[1.4,20,16.6],2,1.5),cap([-5,22,14],[-1.4,20,16.6],2,1.5)),{...STONE,c:0x6f6570},.7],
    [cap([0,33,17],[0,3,18.2],.8,.55),{...STONE,c:0x6f6570},.55],
    [U(.5,box([0,81.5,1],[24.8,2,17.6],.6),cap([0,83,4],[0,94,4],3.4,.3)),TRIM,.85]),
  pillar:()=>S(
    [disp(cyl([0,42,0],10,33,1),(x,y,z)=>.75*max(0,cos(atan2(x,z)*12))-.3+.9*max(0,fbm(x*.13,y*.09,z*.13)-.62)*6,.5),{...STONE,c:0x6b616b},.8],
    [rock(U(.8,box([0,2.6,0],[15,3,15],.9),cyl([0,7.6,0],13,2.4,1),cyl([0,11,0],11.6,1.5,.7)),.4),TRIM,.8],
    [U(1.4,cyl([0,76,0],12,1.6,.7),cyl([0,79.6,0],13.8,2.2,1),box([0,84,0],[16,2.6,16],.8)),TRIM,.8],
    [ring([0,58,0],10.4,10.4,.7,1.1),GOLD,.6],[ring([0,24,0],10.4,10.4,.7,1.1),GOLD,.6]),
  broken:()=>S(
    [disp(cyl([0,16,0],10,18,1),(x,y,z)=>max(.75*max(0,cos(atan2(x,z)*12))-.3,(y-24-9*fbm(x*.16,3,z*.16)-x*.45)*.7),1),{...STONE,c:0x6b616b},.8],
    [rock(U(.8,box([0,2.6,0],[15,3,15],.9),cyl([0,7.6,0],13,2.4,1)),.4),TRIM,.8],
    [rock(rot(cyl([25,7,12],8.4,9,1.2),'z',1.45,[25,7,12]),1,.18),{...STONE,c:0x6b616b},.85],
    ...[[14,3,20,4],[-15,2.4,14,3.4],[19,2,-10,3],[-9,1.6,21,2.4],[3,1.4,25,2]].map(([x,y,z,r])=>[rock(box([x,y,z],[r*1.2,r*.8,r],.6),.9,.3),STONE,.7])),
  rubble:()=>S(...Array.from({length:11},(_,i)=>{const a=i*2.4,d=i*2.1,r=7-i*.42;return [rock(rot(box([cos(a)*d,r*.5,sin(a)*d*.8],[r,r*.72,r*.85],.9),'y',i*1.7,[cos(a)*d,0,sin(a)*d*.8]),1.2,.2),i%3?STONE:TRIM,.8];})),
  candles:()=>S(...[[0,0,7,1.7],[3.6,1,4.4,1.5],[-3.2,1.8,5.4,1.4],[1,-3.6,9.4,1.5],[-2.4,-3,3.4,1.3],[5,-2.6,2.8,1.3],[1.2,4.2,2.6,1.4]].flatMap(([x,z,h,r])=>[
    [disp(U(.7,cyl([x,h/2,z],r,h/2,.4),ell([x,.5,z],[r*1.9,.7,r*1.8])),(X,y,Z)=>.2*sin(atan2(X-x,Z-z)*5+y*.4),.2),{c:0xd9c39a,rough:.5,wear:.2,vary:.25,emit:(X,y)=>max(0,(y-h+2.4)*.16)},.36],
    [ell([x,h+1.3,z],[.5,1.3,.5]),{c:0xffb14a,emit:1,vary:0,wear:0},.26]])),
  brazier:()=>S(
    [cut(.3,U(.6,ell([0,25,0],[10,7,10])),ell([0,27,0],[8.8,6.4,8.8]),box([0,34,0],[20,7,20],.1)),{...DARK,rough:.55},.6],
    [ring([0,27,0],10,10,.8,.9),GOLD,.45],
    ...[0,1,2].map(i=>{const a=i*PI*2/3;return [chain(.6,[10*cos(a),27,10*sin(a),.9],[6*cos(a),15,6*sin(a),1.1],[8.6*cos(a),4,8.6*sin(a),1],[12*cos(a),1,12*sin(a),1.2]),DARK,.5];}),
    [ring([0,14,0],5.6,5.6,.5,.7),GOLD,.45],
    ...Array.from({length:9},(_,i)=>[rock(sph([5*cos(i*2.4)*Math.sqrt(i/9),26.4+(i%3)*.8,5*sin(i*2.4)*Math.sqrt(i/9)],2.3),.7,.4),{c:0x2a1712,c2:0xff5a14,pick:(x,y,z,n)=>(n-.42)*6,emit:(x,y,z,n)=>Math.min(1,max(0,(n-.42)*4)),rough:.9,wear:0},.45])),
  boulder:()=>{const M={c:0x6d6f6c,rough:.86,wear:.5,vary:.7,wearR:1.6,c2:0x46592c,pick:(x,y,z,n)=>(y-24)*.05+(n-.55)*3.4};
    const chisel=(c,r,n,sd)=>{const pl=Array.from({length:n},(_,i)=>{const u=1-2*(i+.5)/n,a=i*2.4+sd,q=Math.sqrt(1-u*u);return [q*cos(a),u,q*sin(a),.74+.2*sin(i*5.1+sd*3)];});
      return rock({f:(x,y,z)=>{const a=(x-c[0])/r[0],b=(y-c[1])/r[1],d=(z-c[2])/r[2];let m=-9;for(const p of pl)m=max(m,a*p[0]+b*p[1]+d*p[2]-p[3]);return m*Math.min(...r)*.9;},lo:c.map((v,i)=>v-r[i]*1.15),hi:c.map((v,i)=>v+r[i]*1.15)},1.5,.12);};
    return S([chisel([0,17,0],[27,27,22],17,1),M,1],[chisel([17,9,10],[16,15,15],14,2.2),M,.9],[chisel([-17,8,8],[15,14,14],14,4),M,.9],[chisel([28,3,20],[7,6,6],11,.4),M,.7],[chisel([-25,3,20],[6,5,6],11,3),M,.7]);},
  tree:()=>{const roots=Array.from({length:7},(_,i)=>{const a=i*.9+.2,r=26+6*sin(i*3);return chain(3,[2*cos(a),17,2*sin(a),6],[9*cos(a),7,9*sin(a),4.4],[18*cos(a+.2),2.4,18*sin(a+.2),3],[r*cos(a+.05),-1,r*sin(a+.05),1.4]);});
    const br=[[1,58,3,34,80,14],[-1,64,-2,-32,88,6],[.3,70,1,6,98,-26],[-.4,54,3,-24,72,24]].map(([sx,y,z,x2,y2,z2])=>chain(2,[sx*3,y,z,4.6],[x2*.5,y+(y2-y)*.6,z2*.5,3.2],[x2,y2,z2,1.6]));
    return S([disp(U(4,chain(3,[0,2,0,10],[2,24,0,8.4],[-2,48,1,7.2],[1,76,0,6]),...roots,...br),(x,y,z)=>1.3*(1-abs(2*noise(x*.34,y*.07,z*.34)-1))-.8+(fbm(x*.1,y*.1,z*.1)-.5)*2.4,1.6),
      {c:0x5a4433,rough:.92,wear:.5,vary:.7,wearR:1.4,c2:0x56732c,pick:(x,y,z,n)=>(n-.5)*4.5+(26-y)*.02},1.25]);},
  spikes:()=>S(...Array.from({length:5},(_,i)=>{const a=i*1.26,d=i?4.6:0,h=i?13+4*sin(i*5):24;return [{f:(x,y,z)=>{const u=x-cos(a)*(d+y*.22*(i?1:0)),v=z-sin(a)*(d+y*.22*(i?1:0));const r=(i?2.3:3.4)*(1-y/h);let m=0;for(let k=0;k<5;k++)m=max(m,u*cos(k*1.257+i)+v*sin(k*1.257+i));return max(m-r,-y-2)*.8;},lo:[-13,-2,-13],hi:[13,h,13]},{c:0xa8dcff,c2:0xffffff,pick:(x,y)=>y/h,rough:.12,metal:.1,emit:(x,y)=>.12+.3*y/h,wear:.6,vary:.2},.5];})),
  // Wind-cut mesa stack with alternating hard and soft beds.
  cliff:()=>{const M={c:0x8a7a70,rough:.88,wear:.6,vary:.6,wearR:1.6,c2:0x5e4c46,pick:(x,y,z,n)=>sin(y*.42+n*2)*1.6+(n-.5)*2},
    stack=(cx,cz,r,h,sd)=>({f:(x,y,z)=>{const a=atan2(x-cx,z-cz),w=r*(1-.26*y/h)+2.6*sin(a*3+sd)+1.8*sin(a*5+sd*2+y*.05)+(sin(y*.42+fbm(x*.05,y*.02,z*.05)*3)>0?1.6:-1.4)+4*(fbm(x*.08,y*.05,z*.08)-.5);return max(hypot(x-cx,z-cz)-w,y-h-2*(fbm(x*.1,1,z*.1)-.5),-3-y)*.6;},lo:[cx-r-7,-3,cz-r-7],hi:[cx+r+7,h+4,cz+r+7]});
    return S([stack(0,0,26,46,1),M,1.05],[stack(19,14,15,25,3),M,.95],[stack(-20,10,14,32,5),M,.95],[stack(4,24,9,11,2),M,.8],...[[30,2,24,5],[-26,2,26,4],[14,1.5,32,3]].map(([x,y,z,r])=>[rock(box([x,y,z],[r*1.2,r*.8,r],1),1.1,.25),M,.7]));},
  // Tall translucent shards rising from a rock foot.
  crystal:()=>{const shard=(x0,z0,h,r,tx,tz,i)=>({f:(x,y,z)=>{const k=y/h,u=x-x0-tx*k*h,v=z-z0-tz*k*h,w=r*(k<.72?.78+k*.36:1.04-(k-.72)*3.6);let m=-9;for(let j=0;j<6;j++){const a=j*PI/3+i;m=max(m,(u*cos(a)+v*sin(a))/(j%2?.86:1));}return max(m-w,-y-2)*.7;},lo:[x0-r*1.3-abs(tx)*h,-2,z0-r*1.3-abs(tz)*h],hi:[x0+r*1.3+abs(tx)*h,h,z0+r*1.3+abs(tz)*h]});
    const C={c:0x9fc4e6,c2:0xffffff,pick:(x,y)=>y/70-.2,rough:.1,metal:.12,emit:(x,y)=>.06+.32*max(0,y/70)**2,wear:.5,vary:.4},R={c:0x6d7078,rough:.85,wear:.5,vary:.7,wearR:1.5};
    return S([rock(ell([0,3,0],[25,10,21]),2.6,.14),R,1],...[[0,0,70,8.5,.08,-.05],[11,5,46,6.4,.34,.1],[-12,3,52,6.6,-.3,.05],[4,12,30,5,.18,.42],[-7,-9,38,5,-.2,-.3],[16,-6,26,4,.5,-.2],[-17,10,20,3.6,-.5,.4]].map((a,i)=>[shard(...a,i),C,.75]));},
  tomb:()=>{const M={c:0x767a80,rough:.86,wear:.6,vary:.6,wearR:1.3,c2:0x4c5a44,pick:(x,y,z,n)=>(16-y)*.05+(n-.5)*3};
    return S([rock(U(.8,box([0,2.5,0],[16,3,8],1),box([0,6.5,0],[13,2,6],.8)),.5),M,.7],
      [rock(cut(.4,U(.6,box([0,20,0],[10,14,3],.8),rot(cyl([0,34,0],10,3,.8),'x',PI/2,[0,34,0])),box([0,25,3.4],[7,9,.9],.4)),.4,.16),M,.6],
      [U(.5,box([0,27,3],[1.3,7,1.2],.4),box([0,29.5,3],[4.4,1.2,1.2],.4)),TRIM,.45],
      [rock(rot(box([24,6,6],[7,11,2.6],.8),'z',.42,[24,6,6]),.6,.16),M,.65],[rock(ell([1,1.4,20],[13,3.4,16]),1.4,.14),{c:0x4a4038,rough:.95,wear:.2,vary:.8},.85]);},
  monolith:()=>{const M={c:0x4e4a5c,rough:.6,metal:.15,wear:.7,vary:.55,wearR:1.4};
    return S([rock({f:(x,y,z)=>max(abs(x)-(11-y*.055),abs(z)-(9-y*.05),abs(x)*.7+abs(z)*.7-(12-y*.06),y*.9+abs(x)*.8-74,-2-y)*.8,lo:[-12,-2,-10],hi:[12,82,10]},.7,.12),M,.85],
      [{f:(x,y,z)=>{const r=hypot(x,(y-44)),d=min(abs(r-6)-.7,max(abs(x)-.6,abs(y-36)-19),abs(abs(x)+abs(y-24)-5)-.6);return max(d,abs(z-7.4+(y-20)*.045)-1.4)*.7;},lo:[-8,14,3],hi:[8,58,10]},{c:0xffffff,emit:.55,rough:.3,wear:0,vary:.1},.5],
      ...[[17,8,6],[-16,10,5],[13,-10,4.4]].map(([x,z,r])=>[rock(box([x,r*.5,z],[r,r*.8,r],.9),1.1,.2),M,.75]));},
  deadtree:()=>{const br=[[1,40,0,26,66,8],[-1,48,-2,-28,72,2],[.4,58,2,12,88,-10],[-.3,36,3,-18,54,18]].flatMap(([s,y,z,x2,y2,z2],i)=>{const mx=x2*.55,my=y+(y2-y)*.5,mz=z2*.5;return [chain(1.4,[s*2,y,z,3.4],[mx,my,mz,2.2],[x2,y2,z2,.5]),chain(1,[mx,my,mz,1.7],[mx+(i%2?-9:9),my+13,mz+6,.3]),chain(1,[x2*.8,y+(y2-y)*.78,z2*.8,1.1],[x2+(x2>0?9:-9),y2-6,z2-5,.2])];});
    return S([disp(U(2.6,chain(3,[0,-1,0,8.4],[1.6,20,0,6],[-1.4,42,1,4.8],[1,62,0,2.8]),...Array.from({length:6},(_,i)=>{const a=i*1.05+.3;return chain(2,[1.5*cos(a),9,1.5*sin(a),4.4],[11*cos(a),3,11*sin(a),2.6],[21*cos(a+.3),-1,21*sin(a+.3),.9]);}),...br),(x,y,z)=>1.1*(1-abs(2*noise(x*.4,y*.08,z*.4)-1))-.6,1.4),{c:0x54474a,rough:.95,wear:.5,vary:.7,wearR:1.2},.95]);},
  palm:()=>{const top=[9,70,2];return S([disp(chain(2,[0,-1,0,5.6],[1.4,22,0,4],[5,48,1,3.4],[...top,3]),(x,y)=>.55*abs(sin(y*.62))-.3,.5),{c:0x7a6048,rough:.92,wear:.5,vary:.6},.8],
    ...Array.from({length:9},(_,i)=>{const a=i*.698+.2,L=34+(i%3)*5,dr=16+(i%2)*13;return [{f:(x,y,z)=>{const u=x-top[0],v=z-top[2],t=(u*cos(a)+v*sin(a))/L,q=-u*sin(a)+v*cos(a),k=max(0,min(1,t)),c=top[1]+3+9*sin(k*2.2)-dr*k*k,w=(7.4*sin(PI*min(1,k*.88+.1))+.3)*(.78+.22*abs(sin(k*34)));return max(abs(q)-w,abs(y-c+abs(q)*.42)-.75,-t,t-1)*.55;},lo:[top[0]+min(0,L*cos(a))-9,top[1]-dr-6,top[2]+min(0,L*sin(a))-9],hi:[top[0]+max(0,L*cos(a))+9,top[1]+14,top[2]+max(0,L*sin(a))+9]},{c:0x3f7a3c,c2:0x9fb84a,pick:(x,y,z,n)=>(n-.45)*3,rough:.7,wear:.3,vary:.5},.8];}),
    ...[0,1,2].map(i=>[sph([top[0]+4*cos(i*2.1),top[1]-1,top[2]+4*sin(i*2.1)],2.7),{c:0x5b3c26,rough:.7},.6]));},
  coral:()=>{const C={c:0xb98a92,c2:0xf0c9b4,pick:(x,y)=>y/34-.3,rough:.7,wear:.5,vary:.5,emit:(x,y)=>.05*max(0,y/30-.5)};
    const fan=Array.from({length:9},(_,i)=>{const a=i*.7,r=5+3*(i%3),h=24+7*sin(i*2.2);return chain(1.6,[r*.4*cos(a),2,r*.4*sin(a),3.4],[r*cos(a),h*.5,r*sin(a),2.5],[r*1.6*cos(a+.3),h,r*1.6*sin(a+.3),1.4]);});
    return S([rock(ell([0,5,0],[24,12,20]),3,.13),{c:0x6b7072,rough:.88,wear:.5,vary:.7,wearR:1.5},1],[U(1.4,...fan),C,.8],[disp(ell([19,7,12],[8,7,8]),(x,y,z)=>.5*sin(x*1.4)*sin(z*1.4),.5),{...C,c:0x7fa7a4},.7],[disp(ell([-18,6,11],[7,6,7]),(x,y,z)=>.5*sin(x*1.6+z),.5),{...C,c:0xc99a62},.7]);},
};
