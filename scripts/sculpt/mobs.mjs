import {sph,ell,cap,box,ring,cyl,U,cut,I,shell,disp,rot,chain,noise,fbm} from './sdf.mjs';
import {LR,fur,folds,wrinkle,horn,STEEL,DARK,GOLD,LEATHER,IRON,BONE} from './shared.mjs';
import {humanoid,insect} from './skeleton.mjs';
import {cape,plateLegs,plateArms,lames,torsoOf} from './armor.mjs';
const {sin,cos,atan2,hypot,abs,PI,max,min,sqrt}=Math;

export function husk(){
  const B=humanoid({hip:23,chest:32,neck:39,sh:6.6,shY:37.4,el:[9.6,31,-1],wr:[10.6,25,3],kn:[3.8,12.5,1.8],an:[4.4,3,-.4],th:2.8,lean:1.5});
  const P=[],add=(s,m,b,h=.42)=>P.push({s,m,b,h});const RAG={c:0x3b3f3a,rough:.95,wear:.3,vary:.7,c2:0x191b1c,pick:(x,y)=>(20-y)*.07};
  add(chain(.6,[0,23,0,1.5],[0,28,-.6,1.2],[0,33,-.3,1.3],[0,38.4,1.2,1.1]),BONE,['hips','spine','chest']);
  add(U(1.2,ell([2.4,23,.2],[2.4,2.2,1.8]),ell([-2.4,23,.2],[2.4,2.2,1.8])),BONE,'hips');
  for(let i=0;i<5;i++){const y=36.6-i*1.75,r=4.6-Math.abs(i-1)*.35;add(cut(.2,rot(ring([0,y,.9],r,3.4-.1*i,.42,.42),'x',.22,[0,y,0]),box([0,y-1,5],[.8,2,2],.1)),BONE,'chest',.32);}
  add(box([0,34,4.7],[.8,2.6,.4],.3),BONE,'chest',.3);
  const skull=cut(.35,U(1,ell([0,43.4,2.2],[3.2,3.3,3.7]),box([0,40.7,3.8],[1.8,1.6,1.9],.7)),sph([1.3,43,5.5],1.02),sph([-1.3,43,5.5],1.02),box([0,41.7,6],[.42,.6,.7],.1),box([0,40.1,5.9],[1.5,.13,.5],.05));
  add(skull,BONE,'head',.26);
  for(const s of [1,-1]) add(sph([s*1.3,43,5],.55),{c:0x5effe0,emit:1,vary:0,wear:0},'head',.24);
  add(cut(.2,shell(ell([0,43.6,1.9],[3.4,3.6,3.9]),.45,.4),box([0,38,2],[8,5.6,9],.1)),IRON,'head',.3);
  add(U(.2,box([0,46.6,1.6],[.45,1.6,4.2],.2),cap([0,47.4,3],[0,51,4.4],.7,.1)),IRON,'head',.28);
  add(folds(cut(.3,U(1.5,ring([0,38.4,.6],4.6,4,1.1,1.2),ell([0,36,-3.2],[5,3.4,1.5]))),7,.3),RAG,'chest',.4);
  const skirt={f:(x,y,z)=>{const k=(24-y)/13,r=4+k*2.6+.55*sin(atan2(x,z)*8+k),d=hypot(x,z*1.15);return max(abs(d-r)-.8,y-24,11.5+4*noise(x*.8,2,z*.8)-y)*.7;},lo:[-8,10,-8],hi:[8,25,8]};
  add(skirt,RAG,'hips',.42);
  add(ring([0,23.9,0],4.3,3.7,.6,.8),LEATHER,'hips',.36);
  for(const [s,k] of LR){
    add(chain(.4,[s*2.8,21.5,0,1.2],[s*3.3,17,.9,.8],[s*3.8,12.7,1.7,1.25]),BONE,['thigh'+k]);
    add(chain(.4,[s*3.8,12.3,1.8,1.2],[s*4.1,8,.6,.8],[s*4.4,3.4,-.3,1]),BONE,['shin'+k]);
    add(I(.2,shell(cap([s*3.9,11,1.4],[s*4.4,4,0],1.6,1.3),.3,.35),box([s*4,8,3],[2,3.6,3],.5)),IRON,'shin'+k,.34);
    add(U(.8,ell([s*4.4,1.8,0],[1.5,1.6,1.8]),cap([s*4.5,1,1.6],[s*4.9,.8,4.6],.9,.6)),BONE,'foot'+k);
    add(chain(.4,[s*6.4,37.2,1,1.3],[s*8,34,0,.8],[s*9.6,31.2,-.9,1.1]),BONE,'arm'+k);
    add(chain(.4,[s*9.6,31,-1,1.1],[s*10.2,28,1,.75],[s*10.6,25,3,.9]),BONE,'fore'+k);
    add(U(.6,ell([s*10.7,24,3.6],[1.1,1.4,1.2]),...[0,1,2].map(i=>cap([s*11.2,23.5,2.8+i*.8],[s*10,23,3+i*.8],.42))),BONE,'hand'+k,.3);
    const o=[s*7.4,37.9,.8];add(rot(cut(.1,ell(o,[3.4,2.6,3.7]),ell([o[0],o[1]-.8,o[2]],[3,2.3,3.3]),box([o[0],o[1]-4,0],[9,3.4,9],.1)),'z',-s*.35,o),IRON,'arm'+k,.34);
  }
  for(const [s,k] of LR){const x=s*10.7,y=23.4;
    add(chain(.4,[x,y,-4,.55],[x,y,6,.5],[x,y,15,.6]),{c:0x4a2f20,rough:.85,wear:.5,vary:.7},'hand'+k,.28);
    add({f:(X,Y,Z)=>{const u=y-Y,w=3+u*.42;return max(abs(X-x)-.62*(1-u/8.4),abs(Z-12.6+u*.12)-w+(u>5?(u-5)**2*.9:0),-u-1.4,u-6.6)*.75;},lo:[x-.8,y-7,5],hi:[x+.8,y+2,20]},{...IRON,rough:.36,wear:.95},'hand'+k,.24);}
  for(const s of [1,-1]) add(horn([[s*2.6,46,1.4,1.35],[s*5.4,46.6,1.2,1.15],[s*7.4,49.4,1.8,.8],[s*6.8,53,3,.1]]),BONE,'head',.28);
  return {bones:B,pieces:P};
}

export function brute(){
  const B=humanoid({hip:21,chest:32,neck:38,sh:12.4,shY:37,el:[18.4,27,1],wr:[19,16.5,6],kn:[7,11,2.6],an:[7.8,3.4,0],th:5,lean:5});
  const P=[],add=(s,m,b,h=.55)=>P.push({s,m,b,h});
  const HIDE={c:0x5a6152,rough:.62,wear:.25,vary:.6,c2:0x8a6f5c,pick:(x,y,z)=>z*.09-.1};
  const body=U(4,ell([0,34,1],[11.4,8.6,8.4]),ell([0,25,2],[9.4,7.4,7.8]),ell([0,20,0],[7.4,4.6,6]),ell([5,35.5,7],[5.4,4.2,3]),ell([-5,35.5,7],[5.4,4.2,3]),ell([0,40,-2],[8,4.6,6.4]));
  add(disp(body,(x,y,z)=>.35*(fbm(x*.5,y*.5,z*.5)-.5),.2),HIDE,['hips','spine','chest'],.6);
  add(U(1.4,ell([0,40.6,8],[4,3.9,4.2]),ell([0,38.4,10.4],[3.4,2.5,2.6]),box([0,42.4,10.6],[2.8,.7,1.2],.6)),HIDE,'head',.42);
  for(const s of [1,-1]){
    add(chain(.4,[s*2.1,37.6,12,.75],[s*3,38.6,13.6,.65],[s*3,41,14.4,.08]),BONE,'head',.3);
    add(ell([s*1.5,41.3,11.8],[.7,.45,.5]),{c:0xffb02e,emit:1,wear:0,vary:0},'head',.26);
    add(horn([[s*3,43.4,7,1.3],[s*6,45.6,6.6,1.1],[s*7.4,48.6,9,.7],[s*6.6,50,11.6,.1]]),BONE,'head',.36);
  }
  // riveted spine plates
  for(let i=0;i<4;i++){const y=43-i*4.6,z=-3.6-[1,3.2,3.2,1.6][i];add(U(.6,rot(ell([0,y,z],[6.6-i*.6,2.7,1.5]),'x',.5-i*.22,[0,y,z]),cap([0,y+.5,z-1],[0,y+3.4,z-5],1.3,.1)),IRON,i<2?'chest':'spine',.42);}
  add(I(.2,shell(body,.7,.6),box([0,21.5,0],[20,1.9,20],.3)),LEATHER,'hips',.44);
  add(U(.4,rot(cyl([0,21.8,8.6],3,.6,.3),'x',PI/2,[0,21.8,8.6]),sph([0,21.8,9],1.4)),IRON,'hips',.34);
  const loin={f:(x,y,z)=>{const k=(21-y)/14;return max(abs(abs(z)-8-k*1.6-.6*sin(x*1.1+k*3))-.85,abs(x)-6+k*1.6,y-21,8+3*noise(x*.7,1,1)-y)*.7;},lo:[-6.5,6,-13],hi:[6.5,21.5,13]};
  add(loin,{c:0x5a2a1b,rough:.95,wear:.3,vary:.7,c2:0x20120f,pick:(x,y)=>(17-y)*.08},'hips',.5);
  for(const s of [1,-1]) add(I(.2,shell(body,.75,.4),rot(box([0,32,0],[1.2,22,18],.3),'z',s*.7,[0,32,0])),LEATHER,['spine','chest'],.45);
  for(const [s,k] of LR){
    add(U(2.4,ell([s*13,36,3.4],[5.6,5.8,5.6]),cap([s*14.6,33,2.6],[s*18,27.6,1],4.5,3.6),cap([s*18.4,27,1],[s*19,17.6,5.6],4.4,3.2),ell([s*18.8,24,2.6],[4.9,4.6,4.8])),HIDE,['chest','arm'+k,'fore'+k],.58);
    const fa=cap([s*18.6,23.5,2.8],[s*19,18,5.4],5,4);
    add(fa,IRON,'fore'+k,.5);for(const t of [0,1]) add(cap([s*(18.6+.4*t),23.5-5.5*t,2.8+2.6*t],[s*(18.7+.4*t),22.8-5.5*t,3+2.6*t],5.35-t),{...IRON,c:0x34312f},'fore'+k,.46);
    for(let i=0;i<3;i++) add(cap([s*22.6,23.4-i*2.2,3+i],[s*26.4,24.6-i*2.2,3+i],1,.08),BONE,'fore'+k,.36);
    add(U(1.4,ell([s*19.1,14.6,7],[3.4,3.4,3.6]),...[0,1,2].map(i=>cap([s*21,13,5+i*2],[s*18,11.4,5.4+i*2],1.25))),HIDE,'hand'+k,.45);
    const o=[s*13.8,38.2,3];
    for(let j=0;j<2;j++){const q=[o[0]+s*j*1.8,o[1]-j*2.6,o[2]],r=[6.8-j*.4,5.4,7.2-j*.4];
      add(rot(cut(.2,ell(q,r),ell([q[0],q[1]-1.2,q[2]],r.map(v=>v-.8)),box([q[0],q[1]-7,q[2]],[18,7,18],.1)),'z',-s*.4,q),{...IRON,c:j?0x55514d:0x3d3a39},'arm'+k,.45);}
    add(U(.3,cap([s*15,42.4,3],[s*17.6,49,2.6],1.7,.1),cap([s*14.4,42,7],[s*16.4,46.6,9.4],1.3,.1),cap([s*14.4,42,-1],[s*16.4,46.6,-3.6],1.3,.1)),BONE,'arm'+k,.4);
    add(U(1.8,cap([s*5,20,0],[s*7,11.4,2.4],5,3.7),cap([s*7,11,2.4],[s*7.8,4.6,.2],3.7,2.9)),HIDE,['hips','thigh'+k,'shin'+k],.56);
    add(U(1.2,ell([s*7.8,2.4,.6],[3.4,2.6,3.6]),...[-1,0,1].map(i=>cap([s*(7.8+i*1.7),1.4,2.6],[s*(8+i*2.1),1,5.8],1.35,.9))),HIDE,'foot'+k,.48);
    add(ring([s*7.4,7,1.2],3.6,3.6,.5,1.1),IRON,'shin'+k,.42);
  }
  // stone-headed maul
  const hx=-19.2;add(cap([hx,12.6,-7],[hx,12.6,24],1.05,1.2),{c:0x3f2b1d,rough:.9,wear:.5,vary:.8},'handR',.4);
  add(disp(box([hx,12.6,24],[4.6,6.6,4.8],1.1),(x,y,z)=>.9*(fbm(x*.35,y*.35,z*.35)-.5),.4),{c:0x5c5a5c,rough:.85,wear:.7,vary:.7},'handR',.48);
  for(const y of [8.4,16.8]) add(cut(.1,box([hx,y,24],[5.1,.8,5.3],.3),box([hx,y,24],[4.2,3,4.4],.3)),IRON,'handR',.36);
  return {bones:B,pieces:P};
}

export function cultist(){
  const B=humanoid({hip:24,chest:33,neck:39.4,sh:6,shY:37.6,el:[10.4,33,3],wr:[11.6,30,9],kn:[3,13,1],an:[3,3,0],th:2.4,lean:.5});
  const P=[],add=(s,m,b,h=.42)=>P.push({s,m,b,h});
  const ROBE={c:0x3a2a55,rough:.86,wear:.4,vary:.45,c2:0x120d20,pick:(x,y)=>(20-y)*.05}, INNER={c:0x7a1c34,rough:.9,wear:.3,vary:.5};
  const fold=(x,z,k)=>(.2+k*1.05)*sin(atan2(x,z)*9+k*2.2);
  const robe={f:(x,y,z)=>{const k=max(0,(30-y)/28),r=4.6+k*k*6+k*1.4+fold(x,z,k),d=hypot(x,z*1.12);
    return max(d-r,cap([0,-9,0],[0,-9,0],1).f(x,y+99,z)*0-1,y-31,1+4.4*noise(x*.5,7,z*.5)-y)*.6;},lo:[-14,0,-13],hi:[14,31,13]};
  add(robe,ROBE,['hips'],.42);
  add(I(.1,{...robe,f:(x,y,z)=>robe.f(x,y,z)-.32},{f:(x,y,z)=>max(abs(abs(x)-2.4-max(0,30-y)*.05)-.45,-z),lo:[-6,2,0],hi:[6,31,14]}),GOLD,'hips',.28);
  add(I(.1,{...robe,f:(x,y,z)=>robe.f(x,y,z)-.16},{f:(x,y,z)=>max(abs(x)-2.2-max(0,30-y)*.05,-z),lo:[-5,2,0],hi:[5,31,14]}),INNER,'hips',.34);
  const chest=U(2,ell([0,35,.4],[6.2,5,4.4]),ell([0,30,.4],[4.8,4,4]));
  add(disp(chest,(x,y,z)=>.16*sin(x*2+y),.2),ROBE,['spine','chest']);
  add(I(.2,shell(chest,.5,.45),box([0,29.6,0],[9,1.1,9],.3)),GOLD,'spine',.28);
  add(folds(U(1.8,ell([0,38,-.2],[7.6,2.7,5.6]),ell([0,36.4,.4],[6.8,2.8,5.4])),12,.24),{...ROBE,c:0x4b3670},'chest',.36);
  add(I(.1,shell(U(1.8,ell([0,38,-.2],[7.6,2.7,5.6]),ell([0,36.4,.4],[6.8,2.8,5.4])),.2,.42),box([0,35.3,0],[12,.42,12],.1)),GOLD,'chest',.26);
  // deep hood with a lit void inside
  const hoodO=U(1.6,ell([0,43.4,.4],[4.5,5.2,5]),cap([0,46,-1.4],[0,48.2,-6],2.8,.5),ell([0,40,0],[4.8,3,4.4]));
  add(cut(.5,hoodO,ell([0,43,5],[2.8,3.9,5.4])),ROBE,'head',.32);
  add(I(.1,shell(hoodO,.12,.36),shell(ell([0,43,5],[2.8,3.9,5.4]),.25,.34)),GOLD,'head',.24);
  for(const s of [1,-1]) add(ell([s*1.2,43.3,3],[.85,.36,.6]),{c:0xc774ff,emit:1,vary:0,wear:0},'head',.22);
  add(cut(.15,ell([0,42.6,2.4],[2.3,3.2,1.7]),ell([1.2,43.3,4],[1,.5,1]),ell([-1.2,43.3,4],[1,.5,1])),{c:0x8d8a98,rough:.4,metal:.6,wear:.6},'head',.24);
  for(const [s,k] of LR){
    add(folds(U(1.6,cap([s*6.2,37,.4],[s*10,33.4,2.8],2.7,2.6),cap([s*10.4,33,3],[s*11.3,30.6,7.4],2.6,3.9)),6,.22,s*10,3),ROBE,['chest','arm'+k,'fore'+k],.4);
    add(cap([s*11.4,30.4,7.4],[s*11.5,30.3,8],3.95,3.6),GOLD,'fore'+k,.3);
    add(U(.6,ell([s*11.7,29.8,10],[1.2,.9,1.6]),...[0,1,2,3].map(i=>chain(.2,[s*(10.9+i*.55),29.8,11,.38],[s*(10.6+i*.8),30.4,13,.33],[s*(10.5+i*.9),29.6,14.8,.08]))),{c:0xb7a7b4,rough:.6,wear:.3},'hand'+k,.22);
    const o=[s*6.8,39,0];add(rot(cut(.1,ell(o,[3.8,2.2,4.2]),ell([o[0],o[1]-.8,0],[3.4,2,3.8]),box([o[0],o[1]-3.4,0],[9,3,9],.1)),'z',-s*.45,o),GOLD,'arm'+k,.28);
    add(cap([s*8.6,40,0],[s*12,45.4,-2],1,.06),GOLD,'arm'+k,.26);
  }
  add(sph([0,36.6,5.9],1.15),{c:0xc774ff,emit:1,vary:0,wear:0},'chest',.24);
  add(rot(cyl([0,36.6,5.5],1.9,.5,.2),'x',PI/2,[0,36.6,5.5]),GOLD,'chest',.22);
  // staff
  const hx=-11.6;add(chain(.3,[hx,3,11.4,.7],[hx,30,11.4,.65],[hx,49,11.4,.8]),{c:0x2d2024,rough:.7,wear:.6},'handR',.3);
  for(let i=0;i<3;i++){const a=i*PI*2/3+.5;add(chain(.4,[hx,48,11.4,.8],[hx+2.7*cos(a),51.4,11.4+2.7*sin(a),.65],[hx+2.2*cos(a),55,11.4+2.2*sin(a),.4],[hx+.6*cos(a),57.4,11.4+.6*sin(a),.08]),GOLD,'handR',.28);}
  add(U(0,...[0].map(()=>({f:(x,y,z)=>(abs(x-hx)*.95+abs(y-52)*.55+abs(z-11.4)*.95-1.9)*.66,lo:[hx-2.2,48,9],hi:[hx+2.2,56,14]}))),{c:0xb95cff,emit:.95,rough:.2,wear:.2,vary:.2},'handR',.26);
  return {bones:B,pieces:P};
}

const start=B=>{const P=[];return {B,P,add:(s,m,b,h=.42)=>P.push({s,m,b,h})};};
export const lit=(c=0xffffff)=>({c,emit:1,rough:.25,wear:0,vary:.12});
export const crystal=(c,h,r,tx=0,tz=0,n=5)=>({f:(x,y,z)=>{const k=(y-c[1])/h,u=x-c[0]-tx*k,v=z-c[2]-tz*k,w=r*(k<.6?.82+k*.3:1-(k-.6)*2.4);let m=-9;for(let i=0;i<n;i++)m=max(m,u*cos(i*2*PI/n+c[0])+v*sin(i*2*PI/n+c[0]));return max(m-w,-y+c[1]-1)*.75;},lo:[c[0]-r-abs(tx)-1,c[1]-1,c[2]-r-abs(tz)-1],hi:[c[0]+r+abs(tx)+1,c[1]+h+.5,c[2]+r+abs(tz)+1]});
const taper=(a,b,r,s)=>cap(a,b,r,s);

// Hooded skeletal archer.
export function marksman(){
  const {bones:B,pieces}=husk(),P=pieces.filter(p=>!['handL','handR','foreL'].includes(p.b)&&!(p.b==='head'&&p.m===IRON)),add=(s,m,b,h=.42)=>P.push({s,m,b,h});
  const HOOD={c:0x4a3524,rough:.92,wear:.35,vary:.6,c2:0x1d1612,pick:(x,y)=>(38-y)*.06};
  const h=U(1.4,ell([0,43.6,1],[4.4,5,5]),cap([0,46,-1],[0,47,-4.6],2.4,.6),ell([0,38.6,.4],[5.6,2.6,4.8]));
  for(let i=P.length-1;i>=0;i--)if(P[i].b==='head'&&P[i].s.hi[1]>50)P.splice(i,1);
  add(folds(cut(.4,h,ell([0,42.8,5.6],[3,3.8,5])),7,.2),HOOD,'head',.34);
  add(folds({f:(x,y,z)=>{const k=(38-y)/22;return max(abs(z+3.4+k*3.4-.6*sin(x*1.1+k*2))-.7,abs(x)-4.4-k*2,y-38,17+3.6*noise(x*.7,1,1)-y)*.72;},lo:[-7,14,-9],hi:[7,38.5,-1]},3,.05),HOOD,['cape1','cape2'],.4);
  for(const [s,k] of LR) add(U(.6,ell([s*10.7,24,3.6],[1.1,1.4,1.2]),...[0,1,2].map(i=>cap([s*11.2,23.5,2.8+i*.8],[s*10,23,3+i*.8],.42))),BONE,'hand'+k,.3);
  const q=k=>[4-k*6,38-k*13,-5.6-k*1.4];add(cap(q(0),q(1),2.1,1.6),LEATHER,'chest',.34);add(cap(q(.05),q(.1),2.45),IRON,'chest',.3);
  for(let i=0;i<4;i++){const a=i*1.57,o=q(0);add(cap([o[0]+cos(a),o[1],o[2]+sin(a)],[o[0]+2.2+cos(a),o[1]+5,o[2]+sin(a)],.4,.55),{c:0xcfc4ae,rough:.8},'chest',.26);}
  const g=[10.7,23.4,3.4],limb=s=>chain(.8,...Array.from({length:11},(_,i)=>{const t=i/10;return [g[0],g[1]-.4-2.4*sin(t*PI*.62)+6.4*t**4,g[2]+s*18*t,1.05-.62*t];}));
  add(U(.4,limb(1),limb(-1)),{c:0x7a5a3a,rough:.7,wear:.7,vary:.7},'handL',.28);add(cap([g[0],g[1]+3.6,g[2]+17],[g[0],g[1]+3.6,g[2]-17],.22),{...lit(0x6fdcff),emit:.5},'handL',.2);
  add(U(.2,cap([-10.7,23.6,-4],[-10.7,23.6,14],.32),cap([-10.7,23.6,14],[-10.7,23.6,18.4],1.15,.06)),lit(0x6fdcff),'handR',.24);
  return {bones:B,pieces:P};
}

// Lean four-armed stalker that runs low on scything claws.
export function ravager(){
  const {B,P,add}=start(humanoid({hip:19,chest:27,neck:31,sh:7,shY:30,el:[15,27,7],wr:[17,12,15],kn:[5.6,12.6,4],an:[6.4,4.2,-3],th:3.4,lean:6,arms2:[[6.4,31,1],[18,36,-3],[23,14,4]]}));
  const HI={c:0x5a3a78,rough:.5,wear:.35,vary:.6,c2:0x261430,pick:(x,y,z,n)=>(24-y)*.05+(n-.5)*2},CH={c:0x34263f,rough:.35,metal:.3,wear:.8,vary:.5},CL={...lit(0xff8cf4),emit:.75};
  const body=U(3.4,ell([0,28,4.6],[8.2,6.4,7]),ell([0,23,.6],[5.4,5,5.6]),ell([0,19,-2],[5,4,4.6]),ell([3.6,28.4,9],[3.4,3,2.6]),ell([-3.6,28.4,9],[3.4,3,2.6]));
  add(disp(body,(x,y,z)=>.3*sin(y*1.9+abs(x)*.5)-.1,.4),HI,['hips','spine','chest'],.5);
  for(let i=0;i<6;i++){const z=5-i*2.8,y=34.4-i*i*.32-i*.6;add(cap([0,y-2.4,z],[0,y+4.4-i*.5,z-3.6],1.5,.08),CH,i<3?'chest':i<5?'spine':'hips',.36);}
  add(U(1.2,ell([0,32.4,11.4],[3.6,3.4,4.4]),ell([0,30.4,14.4],[2.6,2,2.8])),HI,'head',.36);add(cut(.2,ell([0,33.4,11.6],[4.2,3.8,5]),ell([0,30.6,14.6],[4,3.2,5])),CH,'head',.34);
  for(const s of [1,-1]){for(let i=0;i<2;i++) add(ell([s*(1.4+i*1.1),33-i*.2,15-i*1.5],[.75,.42,.6]),CL,'head',.24);
    add(horn([[s*2.6,35,9.6,1.2],[s*4.6,38.4,7,.9],[s*4,42.4,4.6,.08]]),CH,'head',.32);for(let i=0;i<3;i++)add(cap([s*(.6+i*.7),29.6,16-i*.5],[s*(.7+i*.7),27.6,16.4-i*.5],.34,.05),BONE,'head',.2);}
  for(const [s,k] of LR){
    add(U(1.6,ell([s*7.6,29.6,4.4],[3.4,3.6,3.6]),cap([s*8,29,5],[s*14.6,27.4,7],2.7,1.9),cap([s*15,27,7],[s*17,13,14.6],2.1,1.3)),HI,['chest','arm'+k,'fore'+k],.42);
    add(U(.6,cap([s*14.8,28.6,6],[s*16.6,33,3.6],1.5,.08),cap([s*15.2,26,8],[s*16.6,17,13],2.4,1.6)),CH,'fore'+k,.36);
    for(let i=0;i<3;i++)add(chain(.4,[s*(15.8+i*1.1),12.6,15,.8],[s*(15.6+i*1.5),7.4,18,.6],[s*(15.2+i*1.7),.8,18.4,.07]),i===1?CL:CH,'hand'+k,.26);
    add(U(1.4,cap([s*6.2,31.4,1.6],[s*17.6,36.2,-3],2.2,1.4),cap([s*18,36,-3],[s*22.2,24,2],1.5,.9)),HI,['chest','arm2'+k,'fore2'+k],.42);
    add({f:(x,y,z)=>{const u=(25-y)/24,c=22.2+u*1.6-2.4*u*u,w=2*(1-u*u);return max(abs(z-2-u*3)-w,abs(x*s-c)-.6*(1-u*.7),y-25.4,1-y)*.7;},lo:s>0?[19,.5,-1]:[-26,.5,-1],hi:s>0?[26,26,9]:[-19,26,9]},CL,'fore2'+k,.28);
    add(U(1.4,cap([s*3.6,18.4,-1.6],[s*5.6,12.6,4],3.2,2),cap([s*5.8,12.4,4],[s*6.4,5,-2.6],1.9,1.2),cap([s*6.4,4,-3],[s*6.8,1.4,2.6],1.3,1.1)),HI,['hips','thigh'+k,'shin'+k,'foot'+k],.42);
    for(let i=-1;i<2;i++)add(cap([s*(6.8+i*1.2),1.4,2.6],[s*(7+i*2),.5,6.6],.9,.08),CH,'foot'+k,.3);}
  return {bones:B,pieces:P};
}

// Winged ghoul: heavy knuckle-walking arms, torn wings, bone crest.
export function ghoul(){
  const {B,P,add}=start(humanoid({hip:17,chest:26,neck:31,sh:8,shY:29,el:[14.6,20,4],wr:[16,8.6,8.6],kn:[5.4,11,4],an:[6,3.6,-2],th:3.6,lean:5,wings:[[4,33,-3],[17,41,-7],[33,30,-8]]}));
  const HI={c:0x9a4a40,rough:.55,wear:.3,vary:.55,c2:0x4c1f24,pick:(x,y,z,n)=>(24-y)*.05+(n-.5)*2.6},WG={c:0x2f2733,rough:.7,wear:.5,vary:.6,c2:0x7a2c30,pick:(x,y)=>(38-y)*.05};
  const body=U(3.4,ell([0,28,3.4],[8.6,6.6,7.2]),ell([0,22,1],[6,5.4,5.6]),ell([0,17.6,-1.6],[5.2,4,4.6]),ell([3.8,28,8],[3.8,3.2,2.8]),ell([-3.8,28,8],[3.8,3.2,2.8]));
  add(disp(body,(x,y,z)=>.34*sin(y*1.7+abs(x)*.4)*(z>2?1:.3),.4),HI,['hips','spine','chest'],.5);
  add(U(1.2,ell([0,33.4,8.4],[3.9,3.9,4.4]),ell([0,30.8,11.2],[3,2.2,3]),cap([2.4,35,8],[4.6,38.6,5],1.3,.1),cap([-2.4,35,8],[-4.6,38.6,5],1.3,.1)),HI,'head',.36);
  for(const s of [1,-1]){add(ell([s*1.6,33.8,11.9],[.85,.5,.6]),lit(0x8dffd0),'head',.24);for(let i=0;i<3;i++){add(cap([s*(.5+i*.9),30.2,13.8-i*.6],[s*(.5+i*.9),28,14-i*.6],.4,.05),BONE,'head',.22);}}
  for(let i=0;i<5;i++){const z=3-i*2.7;add(cap([0,34.4-i*1.5,z],[0,40-i*2,z-3.4],1.4,.08),BONE,i<3?'chest':'spine',.34);for(const s of [1,-1])if(i<3)add(cap([s*2.6,33.6-i*1.4,z],[s*4,37.4-i*1.6,z-3],1,.07),BONE,'chest',.32);}
  for(const [s,k] of LR){
    add(U(1.8,ell([s*9.2,28.6,3],[4.4,4.8,4.6]),cap([s*10,27,3],[s*14.4,20.6,4],3.5,2.7),cap([s*14.6,20,4],[s*16,9.6,8.2],3.1,2.2),ell([s*15.4,16.6,5.4],[3.4,3.6,3.4])),HI,['chest','arm'+k,'fore'+k],.48);
    add(U(1,ell([s*16.1,7,9.4],[2.6,2.5,2.8]),...[0,1,2,3].map(i=>cap([s*(14.4+i*1.2),6.6,11],[s*(14+i*1.5),3.6,13.6],1,.75))),HI,'hand'+k,.36);for(let i=0;i<4;i++)add(cap([s*(14+i*1.5),3.6,13.6],[s*(13.8+i*1.7),.4,16.2],.75,.06),BONE,'hand'+k,.26);
    add(U(1.4,cap([s*3.8,17,-1],[s*5.4,11,4],3.7,2.4),cap([s*5.4,10.8,4],[s*6,4.4,-1.6],2.3,1.5),ell([s*6.3,1.7,1.4],[2,1.5,3.6])),HI,['hips','thigh'+k,'shin'+k,'foot'+k],.45);for(let i=-1;i<2;i++)add(cap([s*(6.3+i*1.1),1.2,4],[s*(6.5+i*1.7),.4,7],.65,.06),BONE,'foot'+k,.28);
    wing(add,s,k,[[4,33,-3],[17,41,-7],[33,30,-8]],[[31,18,-8],[24,16,-8],[17,18,-7.4],[9,22,-6]],HI,WG);}
  return {bones:B,pieces:P};
}
// Membrane stretched between a two-part arm and its finger bones.
export function wing(add,s,k,[r,e,t],tips,bone,skin,h=.5){
  const m=p=>[s*p[0],p[1],p[2]];
  add(chain(.6,[...m(r),1.7],[...m(e),1.3]),bone,'wing1'+k,h*.8);add(chain(.6,[...m(e),1.3],[...m(t),.8],[...m([t[0]+3,t[1]-7,t[2]]),.1]),bone,'wing2'+k,h*.8);add(cap(m(e),m([e[0]+.6,e[1]+4.6,e[2]-1]),1,.08),BONE,'wing2'+k,h*.7);
  const poly=[r,e,t,...tips],edge=(a,b,x,y)=>{const dx=b[0]-a[0],dy=b[1]-a[1],u=max(0,min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));return hypot(x-a[0]-dx*u,y-a[1]-dy*u);};
  const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];poly.forEach(p=>p.forEach((v,i)=>{lo[i]=min(lo[i],v);hi[i]=max(hi[i],v);}));
  const zed=(x,y)=>r[2]+(t[2]-r[2])*min(1,max(0,(x-r[0])/(t[0]-r[0])));
  add({f:(X,y,z)=>{const x=X*s;let ins=false,d=1e9;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])ins=!ins;d=min(d,edge(a,b,x,y));}
    // Scallop the trailing edge between fingers.
    let sc=-9;for(let i=3;i<poly.length-1;i++){const a=poly[i],b=poly[i+1],mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2-1.6,R=hypot(a[0]-b[0],a[1]-b[1])*.46;sc=max(sc,R-hypot(x-mx,y-my));}
    return max(ins?-d:d,sc,abs(z-zed(x,y)-.5*sin(x*.8+y*.2))-.55)*.75;},lo:s>0?[lo[0]-1,lo[1]-1,lo[2]-2]:[-hi[0]-1,lo[1]-1,lo[2]-2],hi:s>0?[hi[0]+1,hi[1]+1,hi[2]+2]:[-lo[0]+1,hi[1]+1,hi[2]+2]},skin,['wing1'+k,'wing2'+k],h);
  for(const p of tips.slice(0,-1)) add(chain(.4,[...m(e),.9],[...m([p[0],p[1],p[2]]),.35]),bone,'wing2'+k,h*.75);
}

// Stone colossi. One body, three temperaments: rune golem, crystal behemoth, magma colossus.
function stone(kind){
  const {B,P,add}=start(humanoid({hip:20,chest:32,neck:38,sh:12,shY:37,el:[18,26.6,1],wr:[19,15.6,5],kn:[7,10.6,2.4],an:[7.6,3.4,0],th:5.2,lean:4}));
  const boss=kind==='colossus',col={golem:0x6a6670,behemoth:0x4d5666,colossus:0x4a4248}[kind],c2={golem:0x8d7f6a,behemoth:0x2c3850,colossus:0x211a1e}[kind];
  // An emission of .2 marks veined stone; the shader draws the glowing cracks.
  const ROCK={c:col,c2,pick:(x,y,z,n)=>(n-.5)*4,rough:.82,wear:.65,vary:.75,wearR:1.2,emit:kind==='behemoth'?0:.2},GL=lit(boss?0xff6a22:kind==='golem'?0xffd24a:0x54e2ff);
  if(boss) ROCK.c=0x51474c;
  const slab=(c,h,r=1,a=0,ax='z')=>disp(rot(box(c,h,r),ax,a,c),(x,y,z)=>1.5*(fbm(x*.17,y*.17,z*.17)-.5),.8);
  add(slab([0,34,2],[10.6,7,7.6],3.2),ROCK,'chest',.6);add(slab([0,25,1],[7.4,5,6],2.4),ROCK,'spine',.6);add(slab([0,20,0],[7.8,3.4,6.2],2),ROCK,'hips',.6);
  for(const s of [1,-1]){add(slab([s*5.2,36.6,8.4],[4.6,3.6,2.2],1.2,s*.14),ROCK,'chest',.5);add(slab([s*4.4,29.4,7.4],[3.4,1.8,1.6],.8,s*.2),ROCK,'spine',.46);}
  add(gem([0,34.4,10.6],2.3),GL,'chest',.32);
  const hd=U(1,ell([0,41,6.6],[4.6,4.4,4.8]),box([0,38.6,9],[3.2,1.8,2.6],1));add(disp(hd,(x,y,z)=>.8*(fbm(x*.3,y*.3,z*.3)-.5),.4),{...ROCK,emit:0,c:0x35323a},'head',.44);
  add(slab([0,43.2,9.4],[4.2,1.1,2],.7),ROCK,'head',.4);for(const s of [1,-1])add(ell([s*1.8,41.2,11],[1.1,.5,.7]),GL,'head',.28);
  if(boss){for(const s of [1,-1]){add(horn([[s*3.6,43,7,1.8],[s*7.6,45,6.6,1.6],[s*10,49.6,8.4,1.1],[s*8.6,54,11.4,.1]]),BONE,'head',.4);}add(U(.3,ring([0,53,2],7.6,7.6,.7,.6)),{...IRON,emit:.12},'head',.4);add(slab([0,37.4,11.2],[2.6,1.2,1.4],.5),ROCK,'head',.4);}
  for(const [s,k] of LR){const big=boss&&s>0;
    add(slab([s*13.6,38,3],[5.6,4.6,6],2.2,-s*.22),ROCK,'arm'+k,.55);add(slab([s*15.8,31.4,2.4],[3.8,4.2,4],1.5,-s*.3),ROCK,'arm'+k,.52);
    if(!big){add(slab([s*18.8,21.6,3],[4.8,5.6,5],1.8,-s*.08),ROCK,'fore'+k,.54);add(slab([s*19.4,12.8,6.4],[4.4,3.6,4.6],1.5),ROCK,'hand'+k,.5);for(let i=0;i<3;i++)add(slab([s*19,9.8,3.6+i*2.9],[2.9,1.8,1.2],.6),ROCK,'hand'+k,.42);
      if(kind==='behemoth')for(let i=0;i<3;i++)add(rot(crystal([s*19.4,14,3+i*3.2],8,1.7),'z',-s*2.2,[s*19.4,14,3+i*3.2]),GL,'hand'+k,.32);}
    else{ // molten cannon-fist
      add(slab([19.4,20.4,3.6],[6.8,6.6,6.8],2.2),ROCK,'foreL',.55);add(cut(.4,disp(ell([20,11.6,6],[7.8,6.8,7.8]),(x,y,z)=>1.2*(fbm(x*.2,y*.2,z*.2)-.5),.6),cap([20,4,6],[20,-2,6],4.2)),ROCK,'handL',.55);
      for(let i=0;i<3;i++)add(ring([19.8,16.4-i*4.6,5.2],7.6-i*.3,7.6-i*.3,.7,.7),i===1?GL:IRON,i?'handL':'foreL',.42);add(ell([20,7,6],[4.6,2,4.6]),GL,'handL',.4);}
    if(kind==='golem')for(let j=0;j<2;j++)add(U(.2,cap([s*17.6,24-j*3.2,8.2],[s*19.6,22.6-j*3.2,8.4],.5),cap([s*19.6,22.6-j*3.2,8.4],[s*19.8,20.6-j*3.2,8.2],.5)),GL,'fore'+k,.26);
    if(kind==='behemoth'){for(let i=0;i<4;i++)add(crystal([s*(11+i*1.9),40,i%2*4-1+i],[13,10,8,6][i],2.1-i*.2,s*(1+i*1.4),i%2?2:-2),GL,'arm'+k,.36);}
    if(boss){for(let i=0;i<3;i++)add(disp(chain(1.2,[s*(12+i*2),41,1+i*2,2],[s*(12.6+i*2.4),46,1+i*2,1.7],[s*(11.6+i*2.4),51-i*1.6,1+i*2,.1]),(x,y)=>.3*sin(y*1.7+i),.3),GL,'arm'+k,.4);}
    else if(kind==='golem')add(slab([s*14,43.4,3],[2.6,2.4,2.6],1),ROCK,'arm'+k,.46);
    add(slab([s*6.2,15.6,1],[4.2,4,4.4],1.6),ROCK,'thigh'+k,.55);add(slab([s*7.2,8.2,2.2],[4,4,4.2],1.5),ROCK,'shin'+k,.54);add(slab([s*7.8,2.2,2.4],[4.4,2.3,5.6],1.2),ROCK,'foot'+k,.52);add(slab([s*7,11.4,6],[2.6,2,1.4],.7),ROCK,'shin'+k,.44);}
  for(let i=0;i<3;i++)add(slab([0,41-i*5,-5.6-i*.5],[5.6-i,2.6,1.8],1,.4-.2*i,'x'),ROCK,i<2?'chest':'spine',.5);
  return {bones:B,pieces:P,boss:boss||kind==='behemoth'};
}
export const gem=(c,r)=>({f:(x,y,z)=>(abs(x-c[0])*.9+abs(y-c[1])*.6+abs(z-c[2])*.9-r)*.66,lo:c.map(v=>v-r*1.8),hi:c.map(v=>v+r*1.8)});
export const golem=()=>stone('golem');
export const behemoth=()=>stone('behemoth');
export const colossus=()=>stone('colossus');

// Robed spirits. Their hem dissolves above the ground because they hover.
export function robed(o){
  const b=cultist(),B=humanoid({hip:24,chest:33,neck:39.4,sh:6,shY:37.6,el:[10.4,33,3],wr:[11.6,30,9],kn:[3,13,1],an:[3,3,0],th:2.4,lean:.5,arms2:o.arms&&[[6.4,36,-1],[17,37,1],[23,40,5]],wings:o.wings&&[[4,38,-4],[21,53,-10],[43,40,-12]]});
  const staff=q=>q.b==='handR'&&(q.s.hi[1]>46||q.s.lo[1]<5),P=b.pieces.filter(q=>!staff(q)&&!(o.crown&&q.b==='head'&&q.s.hi[1]>47)),add=(s,m,b,h=.42)=>P.push({s,m,b,h});
  for(const q of P){const c=q.m.c,map={[0x3a2a55]:o.robe,[0x4b3670]:o.mantle,[0x7a1c34]:o.inner};if(map[c])q.m={...q.m,c:map[c]};if(q.m.emit===1)q.m={...q.m,c:o.glow};}
  const GL=lit(o.glow),x=-11.6;
  if(o.halo){add(ring([0,54,-1],6.2,6.2,.55,.55),{...GOLD,emit:.35},'head',.3);for(let i=0;i<4;i++){const a=i*PI/2+.78;add(gem([6.2*cos(a),54,-1+6.2*sin(a)],1.3),GL,'head',.24);}}
  if(o.crown){ // bare horned skull with a spiked crown
    const sk=cut(.35,U(1,ell([0,44,1.4],[3.8,3.9,4.3]),box([0,40.8,3.2],[2.1,1.8,2.1],.8)),sph([1.6,43.6,5.2],1.2),sph([-1.6,43.6,5.2],1.2),box([0,42,6],[.5,.7,.8],.1));add(sk,{...BONE,c:0x8c8494},'head',.28);
    for(const s of [1,-1]){add(sph([s*1.6,43.6,4.6],.7),GL,'head',.24);add(horn([[s*3,46,.6,1.5],[s*6.6,47.6,0,1.3],[s*8.4,51.6,1,.9],[s*6.8,56,2.6,.1]]),BONE,'head',.32);}
    add(ring([0,46.6,1.2],4.1,4.5,.5,.7),GOLD,'head',.26);for(let i=0;i<7;i++){const a=-1.35+i*.45;add(cap([4.1*sin(a),47,1.2+4.5*cos(a)],[5*sin(a),i%2?50:52.6,1.2+5.3*cos(a)],.65,.06),GOLD,'head',.24);}
    for(let i=0;i<4;i++){const y=36.4-i*1.7;add(cut(.2,rot(ring([0,y,.9],5.6-.3*i,4.6-.2*i,.42,.42),'x',.2,[0,y,0]),box([0,y-1,6],[.8,2,3],.1)),BONE,'chest',.3);}}
  const flame=(c,b)=>{add(disp(chain(1,[c[0],c[1],c[2],1.5],[c[0]+.5,c[1]+3,c[2],1.2],[c[0]-.4,c[1]+6,c[2],.1]),(X,Y)=>.2*sin(Y*2),.2),GL,b,.28);};
  if(o.flames)for(const [s,k] of LR)if(o.flames>1||s>0)flame([s*11.6,32,12.6],'hand'+k);
  const rod=(b,X,Z,hd,h=0)=>{add(chain(.3,[X,3+h,Z,.75],[X,30+h,Z,.65],[X,51+h,Z,.8]),{c:0x32222a,rough:.6,wear:.6},b,.3);for(const y of [12,28,44])add(cyl([X,y+h,Z],1.1,.6,.2),GOLD,b,.26);hd(X,51+h,Z,b);};
  const scythe=(X,Y,Z,b)=>{add({f:(a,y,z)=>{const u=(z-Z)/22,c=Y+1-u*u*13+1.5*u,w=2.7*(1-max(0,u))*(u<0?1+u*3:1);return max(abs(y-c+w*.4)-w,abs(a-X)-.62*(1-.5*u),-u-.16,u-1)*.62;},lo:[X-1,Y-14,Z-4],hi:[X+1,Y+5,Z+22.6]},{c:0x8f93a6,rough:.25,metal:.9,wear:.9,vary:.4,c2:o.glow,pick:(a,y,z)=>0,emit:0},b,.26);
    add({f:(a,y,z)=>{const u=(z-Z)/22,c=Y+1-u*u*13+1.5*u,w=2.7*(1-max(0,u));return max(abs(y-c+w*1.36)-.42,abs(a-X)-.5,-u+.02,u-.95)*.62;},lo:[X-1,Y-17,Z],hi:[X+1,Y+3,Z+22.6]},GL,b,.24);add(U(.4,sph([X,Y,Z],1.7),cap([X,Y,Z],[X,Y+5,Z-2],1.1,.08)),GOLD,b,.26);};
  const orb=(X,Y,Z,b)=>{for(let i=0;i<3;i++){const a=i*PI*2/3+.5;add(chain(.4,[X,Y-1,Z,.8],[X+2.7*cos(a),Y+2,Z+2.7*sin(a),.6],[X+.8*cos(a),Y+8,Z+.8*sin(a),.08]),GOLD,b,.28);}flame([X,Y+1.6,Z],b);};
  if(o.scythe)rod('handR',x,11.4,scythe);
  if(o.arms)for(const [s,k] of LR){add(folds(U(1.4,cap([s*6.6,36,-1],[s*16.6,36.8,1],2.5,2.3),cap([s*17,37,1],[s*22,39.4,4.4],2.4,3.3)),6,.2,s*14,0),{c:o.robe,rough:.86,wear:.4,vary:.45},['chest','arm2'+k,'fore2'+k],.4);add(U(.5,ell([s*23.4,40,5.6],[1.3,1.4,1.6]),...[0,1,2].map(i=>cap([s*24,39+i,5.4],[s*23,39+i,7.4],.4))),{c:0xb7a7b4,rough:.6},'fore2'+k,.26);rod('fore2'+k,s*23.6,6.6,orb,2);}
  if(o.wings)for(const [s,k] of LR)wing(add,s,k,[[4,38,-4],[21,53,-10],[43,40,-12]],[[42,22,-12],[33,17,-12],[24,18,-11],[15,23,-9],[8,27,-6]],{c:0x5a4a66,rough:.6,wear:.6,vary:.5},{c:0x3b2148,rough:.75,wear:.5,vary:.6,c2:o.glow,pick:(X,y)=>(26-y)*.03},.55);
  if(o.shards)for(let i=0;i<5;i++){const a=i*1.257+.3;add(gem([10*sin(a),14+4*(i%2),9*cos(a)],1.7),GL,'hips',.28);}
  return {bones:B,pieces:P,boss:!!o.boss};
}
export const weaver=()=>robed({robe:0x2c3468,mantle:0x3a4688,inner:0x1d2348,glow:0xa9b8ff,halo:1,flames:2});
export const soulweaver=()=>robed({robe:0x144a3a,mantle:0x1c6048,inner:0x0b2a26,glow:0x7dffb8,halo:1,flames:1,scythe:1,shards:1,boss:1});
export const harbinger=()=>robed({robe:0x3a1f4a,mantle:0x4d2b60,inner:0x6a1c44,glow:0xf06cff,halo:1,crown:1,flames:1,scythe:1,wings:1,boss:1});
export const archon=()=>robed({robe:0x43207a,mantle:0x5b2f9a,inner:0x7c2a86,glow:0xff7df2,halo:1,crown:1,flames:2,arms:1,shards:1,boss:1});

// Armored warlords.
export function warlord(o){
  const {B,P,add}=start(humanoid({sh:10,...o.b})),t=torsoOf(1.14,1.12),PL={c:o.plate,rough:.38,metal:.85,wear:.8,vary:.45},TR=o.trim,CL={c:o.cloth,rough:.9,wear:.35,vary:.5,c2:0x120c10,pick:(x,y)=>(22-y)*.05},GL=lit(o.glow);
  add(t,{c:0x2a2226,rough:.9},['hips','spine','chest'],.42);
  for(let j=0;j<4;j++)add(I(.3,shell(t,.8+j*.16,.5),{f:(x,y,z)=>abs(y-43.6+j*3.6-abs(x)*.22)-1.9,lo:[-14,20,-12],hi:[14,50,12]}),j%2?{...PL,c:o.plate2??o.plate}:PL,['spine','chest'],.34);
  add(gem([0,39.6,8.2],2.2),GL,'chest',.28);add(I(.2,shell(t,1.3,.6),box([0,28.6,0],[14,1.6,14],.3)),LEATHER,'hips',.32);add(I(.2,shell(t,1.8,.42),U(0,box([0,30.2,0],[14,.35,14],.1),box([0,27,0],[14,.35,14],.1))),TR,'hips',.26);
  for(let i=0;i<8;i++){const a=i*PI/4+.39;add(rot(box([7.6*sin(a),22.6,6.8*cos(a)],[2.3,4.4,.6],.5),'y',a,[7.6*sin(a),22.6,6.8*cos(a)]),i%2?LEATHER:PL,'hips',.34);add(sph([7.9*sin(a),19.4,7.1*cos(a)],.8),TR,'hips',.26);}
  plateLegs(add,{cloth:{c:0x2c2428,rough:.9},plate:PL,boot:{c:0x2c2226,rough:.6,metal:.3},trim:TR,w:1.12});plateArms(add,{sleeve:{c:0x2c2428,rough:.9},plate:PL,trim:TR,glove:{c:0x2a2024,rough:.6,metal:.4},w:1.14});
  lames(add,{plate:PL,trim:TR,n:3,r:[6,5.2,6.8],at:[11.4,45.6,0],h:.36});
  cape(add,CL,{w:7.4,flare:4.6,len:33,rag:o.rag??0,trim:o.rag?null:TR,h:.44,thick:.9});
  const hd=ell([0,52,.6],[4.5,5.2,5]);add(cut(.2,shell(hd,.4,.6),box([0,51.8,6.6],[3.4,.66,4],.2),box([0,48.4,7],[.62,3.6,4],.2),box([0,44,0],[9,3.4,9],.1)),PL,'head',.27);add(ell([0,51.4,.8],[3.8,4.4,4]),{c:0x080608,rough:1,wear:0,vary:0},'head',.4);
  add(I(.15,shell(hd,1,.4),U(0,box([0,54,0],[.7,8,9],.2),box([0,53.4,0],[9,.5,9],.2))),TR,'head',.22);for(const s of [1,-1])add(ell([s*1.6,51.8,4.6],[1,.42,.5]),GL,'head',.22);
  const x=-15.7,y=27.6,blade=(w,L,m,g=.6)=>add({f:(X,Y,Z)=>{const e=abs(Y-y),W=w*(1-max(0,(Z-(L-8))/8));return max(abs(X-x)-g*(1-e/(w*1.15)),e-W,6.4-Z,Z-L)*.7;},lo:[x-.8,y-w-.3,6],hi:[x+.8,y+w+.3,L+.4]},m,'handR',.24);
  const hilt=()=>{add(cap([x,y,-4],[x,y,5.6],.8),LEATHER,'handR',.24);add(gem([x,y,-5],1.4),TR,'handR',.24);add(U(.5,box([x,y,6.2],[.9,5,.9],.5),cap([x,y+4.6,6.2],[x,y+6.2,8.6],.9,.1),cap([x,y-4.6,6.2],[x,y-6.2,8.6],.9,.1)),TR,'handR',.24);};
  if(o.kind==='dreadlord'){
    for(const [s,k] of LR){for(let i=0;i<4;i++){const a=-1+i*.7;add(horn([[s*12,49,-2+i*1.4,1.6],[s*(16+i),53+i*2.4,-6+i*1.6,1.2],[s*(21-i*.6),55+i*3.6,-8+i*2,.8],[s*(23.6-i*1.8),61+i*3.4,-6+i*2.6,.08]]),{c:0x4a3560,rough:.5,wear:.7,vary:.5},'chest',.38);}for(let i=0;i<3;i++)add(cap([s*(11+i*2.2),49.4-i*1.4,3],[s*(12+i*3.4),54.6-i*1.8,5],1,.06),GL,'arm'+k,.28);}
    for(let i=0;i<5;i++){const a=-1+i*.5;add(cap([3.8*sin(a),55.4,.6+4.2*cos(a)],[5.4*sin(a),60+2*cos(a*1.4),.6+5.4*cos(a)],1,.07),PL,'head',.27);}
    add(chain(.4,[x,y,-17,.6],[x,y,4,.8],[x,y,18,.8]),{c:0x2c1f2c,rough:.7,wear:.6},'handR',.28);add({f:(X,Y,Z)=>{const u=Z-18,e=abs(Y-y),W=u<5?1.4+u*.5:3.9*(1-(u-5)/14);return max(abs(X-x)-.8*(1-e/4.6),e-W,-u,u-19)*.62;},lo:[x-1,y-4.4,17.6],hi:[x+1,y+4.4,37.4]},{c:0x5a3f78,rough:.25,metal:.8,wear:.9},'handR',.27);
    add({f:(X,Y,Z)=>max(abs(X-x)-.95,abs(Y-y)-.5+.02*(Z-18),19-Z,Z-34)*.8,lo:[x-1.1,y-.7,18],hi:[x+1.1,y+.7,34.5]},GL,'handR',.22);for(const s of [1,-1])add(horn([[x,y+s,17,1],[x,y+s*4,19,.8],[x,y+s*5.6,23.6,.06]]),PL,'handR',.27);
  }else{ // standard-bearers: champion and imperator
    add(cap([0,30,-9.6],[0,72,-10.6],.85),{c:0x5a3a22,rough:.7},'chest',.34);add(U(.3,cap([-9.6,70,-10.6],[9.6,70,-10.6],.8),sph([-9.8,70,-10.6],1.3),sph([9.8,70,-10.6],1.3),gem([0,76,-10.6],2.4)),TR,'chest',.32);
    add({f:(X,Y,Z)=>{const k=(69-Y)/17;return max(abs(Z+11+.6*sin(Y*.5+X*.3))-.8,abs(X)-7.6+k*.8,Y-69.4,52+(3.6-abs(abs(X)-3.8))*.9-Y)*.75;},lo:[-8,50,-13.6],hi:[8,70,-8.6]},{...CL,c:o.banner},'chest',.42);
    add(U(.4,...[1,-1].map(s=>chain(.4,[s*.6,61,-9.4,1],[s*3.4,63,-9.4,.9],[s*5.6,65.6,-9.4,.2])),gem([0,60.6,-9.4],1.9)),{...TR,emit:.25},'chest',.3);
    if(o.kind==='champion'){for(const s of [1,-1])add(horn([[s*3.8,54.6,.6,1.7],[s*7.6,55.6,.4,1.5],[s*9.8,59.4,1.4,1.1],[s*8.6,64,3.4,.1]]),BONE,'head',.34);for(let i=0;i<5;i++){const a=-.9+i*.45;add(cap([4.2*sin(a),56,.8+4.4*cos(a)],[5*sin(a),60.4-abs(i-2),.8+5*cos(a)],.8,.06),TR,'head',.27);}hilt();blade(2.7,34,lit(o.glow),.8);blade(1.1,31,{...PL,c:0xf6e7b0},1);}
    else{ // transverse crest, tower shield, gladius
      add({f:(X,Y,Z)=>{const a=atan2(X,Y-54),r=hypot(X,Y-54);return max(abs(Z+.6)-1.1-.35*abs(sin(a*16)),r-12-.5*sin(a*16),5.2-r,49.6-Y)*.72;},lo:[-13,49,-3],hi:[13,67,2]},{c:0xc7902f,rough:.7,wear:.6,vary:.5,c2:0x7a1d14,pick:(X,Y)=>(hypot(X,Y-54)-8)*.4},'head',.34);
      hilt();blade(2.5,28,{c:0xe8dcae,rough:.2,metal:.9,wear:.7,emit:.12},.75);blade(.6,25,lit(o.glow),.95);
      const s=[19.4,27.6,3.4];add({f:(X,Y,Z)=>max(abs(X-s[0]+.05*(Z-s[2])**2)-.9,abs(Z-s[2])-8.4,abs(Y-s[1])-14)*.8,lo:[14,13,-6],hi:[21,42,13]},{c:0x5c2a1c,rough:.6,wear:.5,vary:.5},'foreL',.42);
      add({f:(X,Y,Z)=>{const q=abs(X-s[0]+.05*(Z-s[2])**2),e=max(abs(Z-s[2])-8.8,abs(Y-s[1])-14.4),i=max(abs(Z-s[2])-7.2,abs(Y-s[1])-12.8);return max(q-1.4,e,-i)*.75;},lo:[13,12.6,-6.6],hi:[21.4,42.6,13.4]},TR,'foreL',.34);
      add(U(.5,gem([20.6,28,3.4],2.6),...[1,-1].map(q=>chain(.5,[20.2,28,3.4+q*1.4,1.3],[19.7,30,3.4+q*4.4,1],[18.6,33.6,3.4+q*7,.2]))),{...TR,emit:.2},'foreL',.32);}
  }
  return {bones:B,pieces:P,boss:true};
}
export const champion=()=>warlord({kind:'champion',plate:0x34303a,plate2:0x46404a,trim:GOLD,cloth:0x6a2a16,banner:0x7a2418,glow:0xffe066});
export const dreadlord=()=>warlord({kind:'dreadlord',plate:0x3f2f56,plate2:0x54406e,trim:{c:0x8d7aa6,rough:.35,metal:.8,wear:.8},cloth:0x2a1a3c,banner:0,glow:0xff86f4,rag:4});
export const imperator=()=>warlord({kind:'imperator',plate:0x3a3230,plate2:0x5a4630,trim:{...GOLD,c:0xd8a53a},cloth:0x8a5a18,banner:0x8a6114,glow:0xffe066});

// Chitinous crawlers: quilled spitter and the brood mother.
export function crawler(o){
  const n=o.pairs,B=insect({pairs:n,y:o.y,hipR:6,knee:o.knee,foot:o.foot,spread:o.spread,head:[0,o.y,10],tail:[0,o.y+2,-8]}),{P,add}=start(B),at=q=>B.find(b=>b.n===q);
  const CH={c:o.chitin,rough:.32,metal:.25,wear:.85,vary:.55,c2:o.dark,pick:(x,y,z,k)=>(o.y+2-y)*.12+(k-.5)*2},FL={c:o.flesh,rough:.6,wear:.3,vary:.6,c2:o.dark,pick:(x,y,z,k)=>(k-.5)*3},GL=lit(o.glow),y=o.y;
  add(U(2,ell([0,y+.6,1],[7.6,5.2,8.4]),ell([0,y-1.4,2],[6,3.6,7])),FL,'hips',.5);
  for(let i=0;i<3;i++)add(cut(.2,rot(ell([0,y+2.6-i*.3,5.6-i*4],[7.4-i*.4,4.4,4]),'x',-.25,[0,y+2,5-i*4]),box([0,y-3,5-i*4],[12,4,12],.2)),CH,'hips',.44);
  const ab=U(3,ell([0,y+4,-15],[o.fat*.92,o.fat*.8,10.5]),ell([0,y+3,-8],[5,4.4,5]));add(disp(ab,(X,Y,Z)=>.5*sin(Z*1.15)-.2,.5),FL,'tail',.55);
  for(let i=0;i<4;i++){const z=-9-i*4.2,r=[.86,1,.92,.6][i]*o.fat;add(cut(.2,rot(ell([0,y+5.4-i*.3,z],[r*.96,r*.82,3.5]),'x',.16*i,[0,y+4,z]),box([0,y-1,z],[16,5,6],.2)),CH,'tail',.46);
    if(o.quills)for(const s of [-1,0,1])add(cap([s*3.4,y+4.4+r*.72-abs(s),z],[s*7,y+15-i*1.4-abs(s)*2,z-6],1,.05),i%2?GL:CH,'tail',.3);
    else for(const s of [1,-1])add(ell([s*r*.52,y+5+r*.6,z],[1.7,1,1.5]),GL,'tail',.32);}
  if(o.eye){add(cut(.3,sph([0,y+9,-1],4.2),ell([0,y+10.6,2.6],[2.6,2.4,2.4])),CH,'hips',.4);add(sph([0,y+9.4,0],3.3),GL,'hips',.36);}
  add(U(1.4,ell([0,y-.4,12.6],[4.8,4,4.6]),ell([0,y-2,15.6],[3.4,2.6,2.8])),{...CH,c:o.dark},'head',.42);
  for(const s of [1,-1]){for(let i=0;i<4;i++)add(sph([s*(.9+i*1.15),y+1.5-i*.5+(i%2)*.8,16.6-i*1],[.75,.95,.7,.55][i]),GL,'head',.26);add(chain(.5,[s*2.2,y-2.6,16.6,1.3],[s*3.6,y-4,20.4,1.1],[s*1.6,y-7.4,22.6,.08]),BONE,'head',.32);if(o.brood)add(horn([[s*3,y+2.6,12,1.3],[s*5.6,y+6,14,1],[s*5,y+10,18,.08]]),CH,'head',.34);}
  for(const [s,k] of LR)for(let i=0;i<n;i++){const L=at('leg'+k+i),T=at('tip'+k+i),mid=L.at.map((v,j)=>(v+T.at[j])/2);mid[1]+=3.4;
    add(chain(1.2,[...L.at,2.4],[...mid,2.2],[...T.at,1.5]),FL,['leg'+k+i],.44);
    add(U(.8,cap([L.at[0]*1.1,L.at[1]+1.6,L.at[2]*1.05],[mid[0],mid[1]+1.4,mid[2]],1.9,2.5),cap([mid[0],mid[1]+1.4,mid[2]],[T.at[0]*1.04,T.at[1]+3.4,T.at[2]*1.04],2.4,.1)),CH,'leg'+k+i,.4);
    add(chain(.8,[...T.at,1.7],[...T.at.map((v,j)=>v+(T.tip[j]-v)*.4+(j===0?s*1.5:0)),1.5],[...T.tip,.12]),i%2?CH:{...CH,c:o.tipc},'tip'+k+i,.36);
    add(cap(T.at.map((v,j)=>v+(T.tip[j]-v)*.35+(j===0?s*1.4:0)),T.at.map((v,j)=>v+(T.tip[j]-v)*.3+(j===0?s*5:j===1?1:0)),.8,.06),CH,'tip'+k+i,.3);}
  return {bones:B,pieces:P,boss:!!o.brood};
}
export const spitter=()=>crawler({pairs:3,y:13,knee:[17,24],foot:[25,0],spread:.62,fat:7.6,chitin:0x5c3a5c,flesh:0x7a3f72,dark:0x241626,tipc:0x9a93a8,glow:0xff8df0,quills:1,eye:1});
export const brood=()=>crawler({pairs:4,y:17,knee:[22,30],foot:[33,0],spread:.46,fat:10.6,chitin:0x4a3a2c,flesh:0x6b4a34,dark:0x1c1512,tipc:0x7d8490,glow:0xffe25a,brood:1});
