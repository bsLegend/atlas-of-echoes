import {sph,ell,cap,box,ring,cyl,U,cut,I,shell,disp,rot,chain,noise,fbm} from './sdf.mjs';
import {LR,fur,folds,wrinkle,horn,STEEL,DARK,GOLD,LEATHER,IRON,BONE} from './shared.mjs';
import {humanoid} from './skeleton.mjs';
import {cape,plateLegs,plateArms,face,lames,torsoOf} from './armour.mjs';
const {sin,cos,atan2,hypot,abs,PI,max,min,sqrt}=Math;

export function berserker(){
  const B=humanoid({}),P=[],add=(s,m,b,h)=>P.push({s,m,b,h});
  const SKIN={c:0xb87a5c,rough:.55,wear:.12,vary:.28}, RED={c:0x7e1518,rough:.88,wear:.35,vary:.55,c2:0x3d0a10,pick:(x,y)=>(14-y)*.07};
  const torso=U(2.4,ell([0,40.5,.2],[8.2,6,5.2]),ell([0,34,.4],[6,5.5,4.3]),ell([0,28.5,0],[6,4,4.6]),
    ell([3.6,41.6,3.6],[4,3,2.2]),ell([-3.6,41.6,3.6],[4,3,2.2]),ell([5.8,43.6,-1],[4.4,2.8,3.4]),ell([-5.8,43.6,-1],[4.4,2.8,3.4]),
    ell([1.6,36,4.1],[1.5,1.2,.9]),ell([-1.6,36,4.1],[1.5,1.2,.9]),ell([1.6,33.2,4.1],[1.5,1.2,.9]),ell([-1.6,33.2,4.1],[1.5,1.2,.9]),cap([0,44,0],[0,48,.5],3));
  add(torso,SKIN,['hips','spine','chest'],.38);
  const plate=I(.5,shell(torso,.65,.42),U(.4,box([0,42.5,0],[8.4,4.3,8],1),box([0,37,3],[3.4,4.5,6],1.6)));
  add(plate,DARK,['spine','chest'],.27);
  add(I(.3,shell(torso,.95,.42),U(0,ring([0,38.3,0],8.3,5.3,1.6,.42),box([0,40,5],[.42,6,4],.2))),GOLD,['spine','chest'],.2);
  for(const s of [1,-1]) add(I(.2,shell(torso,1.05,.34),rot(box([0,38,0],[1.05,18,12],.2),'z',s*.62,[0,38,0])),LEATHER,['spine','chest'],.25);
  add(cut(.3,U(.4,cyl([0,40.4,6.3],2.1,.6),sph([0,40.4,5.6],1.9)),sph([.75,40.8,7.6],.55),sph([-.75,40.8,7.6],.55)),BONE,'chest',.17);
  // fur mantle around the shoulders
  add(fur(U(2.5,ring([0,46.2,-.6],6.2,5,2,1.4),ell([5.4,46,-2.2],[4.4,2.3,3.8]),ell([-5.4,46,-2.2],[4.4,2.3,3.8]),ell([0,44.6,-5],[6.4,3.6,2])),1),
    {c:0x5b4636,rough:.95,wear:.9,vary:.9,c2:0x231a17,pick:(x,y,z,n)=>(46-y)*.22+n-.4},'chest',.27);
  // belt, tassets and cloth
  add(I(.2,shell(torso,.9,.55),box([0,28.6,0],[12,1.5,12],.3)),LEATHER,['hips'],.24);
  add(I(.2,shell(torso,1.2,.4),U(0,box([0,30.1,0],[12,.3,12],.1),box([0,27.1,0],[12,.3,12],.1))),GOLD,'hips',.2);
  add(cut(.2,U(.6,sph([0,28.8,6],2),box([0,27.3,6.2],[1.1,1,1.1],.4)),sph([.75,29,7.6],.6),sph([-.75,29,7.6],.6),box([0,27,7.4],[.7,.18,.6],.05)),{...GOLD,wear:.8},'hips',.17);
  for(const s of [1,-1]){
    for(let j=0;j<3;j++) add(rot(box([s*(6.9+j*.45),25.6-j*2.7,.2],[.55,2.1,3.5-j*.35],.4),'z',s*(.2+j*.05),[s*6.9,27,0]),j%2?STEEL:DARK,'thigh'+(s>0?'L':'R'),.26);
  }
  const drape=(z0,w,len,b)=>{const s=V=>V; const base=box([0,26.5-len/2,z0],[w,len/2,.72],.3);
    return disp(base,(x,y,z)=>{const k=(27-y)/len;return .0+max(0,(abs(x)-w*(1-.35*k)))*.8+max(0,(27-len+1.5*noise(x*.9,3,z0)*3)-y)*.9;},.3);};
  const wave=(a,dz,n=1.5)=>({f:(x,y,z)=>a.f(x,y,z-(27-y)*dz-.55*sin(x*n+y*.15)*(27-y)*.09)*.8,lo:[a.lo[0],a.lo[1],a.lo[2]-5],hi:[a.hi[0],a.hi[1],a.hi[2]+5]});
  add(wave(drape(5.6,3.7,15),.12),RED,'hips',.27);
  add(wave(drape(-5.4,5.2,15),-.14),RED,'hips',.3);
  for(const [s,k] of LR){
    const m=(x,y,z,r)=>[s*x,y,z,r];
    add(wrinkle(U(1.6,cap([s*3.6,26,0],[s*5,15,1.4],4.1,2.9),cap([s*5,15,1.4],[s*5.8,8,.1],2.8,2.2)),.16),{c:0x33302f,rough:.92,wear:.3,vary:.5},['hips','thigh'+k,'shin'+k],.36);
    // greaves and boots
    const calf=U(1,cap([s*5,13.6,1.4],[s*5.9,5,-.3],2.9,2.4),ell([s*5.4,10.5,-.6],[2.8,3.6,2.8]));
    add(fur(ring([s*5.1,13.2,1],2.6,2.6,.9,1.1),.7),{c:0x5b4636,rough:.95,wear:.8,vary:.8},'shin'+k,.27);
    add(calf,LEATHER,'shin'+k,.32);
    add(I(.3,shell(calf,.45,.42),box([s*5.6,8.6,4],[2.3,4.6,4],.8)),STEEL,'shin'+k,.24);
    add(U(.8,ell([s*5,14.8,3.5],[2.3,2.4,1.3]),cap([s*5,14.8,4],[s*5,15.4,6.2],.8,.1)),DARK,'shin'+k,.24);
    add(U(1.3,ell([s*6,2.6,-.5],[2.4,2.6,2.8]),ell([s*6.3,1.7,3.4],[2.4,1.7,3.7])),LEATHER,'foot'+k,.32);
    add(I(.2,U(1,ell([s*6.3,1.9,3.6],[2.65,2,3.9])),box([s*6.3,2.6,5.2],[4,1.7,2.6],.4)),STEEL,'foot'+k,.26);
    // arms
    add(U(1.5,ell([s*9.6,43.6,0],[3.6,3.9,3.6]),cap([s*10.4,42,-.3],[s*13.2,37.6,-1.3],2.9,2.4),ell([s*12.1,40,1],[2.1,2.8,1.9]),cap([s*13.6,37,-1.4],[s*15.4,30.6,2.1],2.6,1.75),ell([s*14.3,35,.2],[2.6,3,2.5])),
      SKIN,['chest','arm'+k,'fore'+k],.35);
    const fore=cap([s*14.1,35,-.2],[s*15.4,30.9,2],2.75,2.25);
    add(fore,LEATHER,'fore'+k,.26);
    for(const t of [.08,.5,.92]) add(cap([s*(14.1+1.3*t),35-4.1*t,-.2+2.2*t],[s*(14.2+1.3*t),34.6-4.1*t,2.2*t],3.05-.45*t),t===.5?DARK:STEEL,'fore'+k,.22);
    add(U(.8,ell([s*15.7,28.6,3.1],[1.9,2.1,2.1]),...[0,1,2,3].map(i=>cap([s*16.6,27.6,1.7+i*.95],[s*14.7,27,1.8+i*.95],.62))),{c:0x35241c,rough:.7,wear:.4},'hand'+k,.22);
    // pauldrons: three overlapping lames, gilt rim and spikes
    const c=[s*10.6,44.4,0];
    for(let j=0;j<3;j++){
      const o=[s*(10.4+j*1.05),45.4-j*1.9,0],r=[5.2-j*.35,4.4-j*.25,5.9-j*.4];
      const sh=cut(.1,ell(o,r),ell([o[0]-s*.5,o[1]-.8,0],r.map(v=>v-.55)),box([o[0]-s*3,o[1]-6.2,0],[14,6,14],.1));
      add(rot(sh,'z',-s*.32,o),j===0?DARK:STEEL,'arm'+k,.27);
      add(rot(ring([o[0],o[1]+.1,0],r[0]-.1,r[2]-.1,.32,.32),'z',-s*.32,o),GOLD,'arm'+k,.2);
    }
    add(U(.3,cap([s*11.6,48.6,0],[s*14.6,53.4,-.4],1.35,.08),cap([s*11,48,3],[s*13,51.6,4.8],1.05,.08),cap([s*11,48,-3],[s*13,51.6,-5.2],1.05,.08)),BONE,'arm'+k,.22);
    for(let i=0;i<5;i++){const a=-1.1+i*.55;add(sph([s*(12.2+2.6*cos(a)),45+.4,5.2*sin(a)],.5),GOLD,'arm'+k,.17);}
    // axes, forward from the grip
    const g=[s*15.7,27.6,3.3],hx=s*15.7;
    add(cap([hx,27.6,-6],[hx,27.6,20],.62,.72),{c:0x3a2418,rough:.8,wear:.5,vary:.8},'hand'+k,.22);
    for(const z of [-6.2,-2,7,12.4,20.6]) add(rot(cyl([hx,27.6,z],1,.45,.2),'x',PI/2,[hx,27.6,z]),z===7?LEATHER:GOLD,'hand'+k,.17);
    const taper=(a,cz)=>({f:(x,y,z)=>{const d=hypot(y-27.6,z-cz);const e=abs(x-hx)-Math.max(.05,.95-.085*d);return max(a.f(x,y,z),e*.9);},lo:[hx-1.2,a.lo[1],a.lo[2]],hi:[hx+1.2,a.hi[1],a.hi[2]]});
    const wide=(cy,cz,r)=>({f:(x,y,z)=>hypot(y-cy,z-cz)-r,lo:[hx-2,cy-r,cz-r],hi:[hx+2,cy+r,cz+r]});
    const head=cut(.15,wide(23,16.5,8.8),wide(24.5,27.8,7),wide(24.5,5.2,7),wide(35.6,16.5,6.6));
    add(taper(head,16.5),{...STEEL,c:0x767b88,rough:.3,wear:.9,c2:0x4a0f10,pick:(x,y,z,n)=>(18-y)*.25+(n-.6)*5},'hand'+k,.2);
    add(taper(cut(.15,wide(31.6,16.5,5),wide(35,21.5,4),wide(35,11.5,4)),16.5),STEEL,'hand'+k,.2);
    add(rot(cyl([hx,27.6,16.5],1.9,1.25,.3),'z',PI/2,[hx,27.6,16.5]),DARK,'hand'+k,.2);
    add(I(.05,U(0,box([hx,23.4,16.5],[1.15,2.4,.24],.1),box([hx,22.6,16.5],[1.15,.24,1.6],.1),rot(box([hx,24.4,16.5],[1.15,.24,1.5],.1),'x',.7,[hx,24.4,16.5])),{...head,lo:[-99,0,0],hi:[99,60,60]}),{c:0xff5a1e,emit:1,rough:.4,wear:0,vary:0},'hand'+k,.16);
  }
  // head: horned great helm, braided beard
  const skull=U(1.2,ell([0,51.6,.9],[3.9,4.8,4.4]),ell([0,49,1.8],[3,3,3.4]));
  add(skull,SKIN,'head',.3);
  const helm=cut(.25,shell(skull,.6,.5),box([0,48.4,7.4],[2.6,3.4,5],.8),box([0,51.4,6],[3.3,.62,4],.3),box([0,44,0],[9,3.3,9],.1));
  add(helm,DARK,'head',.22);
  add(I(.15,shell(skull,1.05,.4),U(0,box([0,54,0],[.8,7,9],.3),ring([0,53,.9],4.3,4.8,1.5,.55),box([0,50.4,6],[.55,2,3],.2))),GOLD,'head',.18);
  for(const s of [1,-1]){
    add(horn([[s*3.8,53.4,.4,1.75],[s*7,54.6,.2,1.55],[s*9.8,57.6,1,1.2],[s*10.6,61.4,3,.75],[s*9.6,64.2,5.4,.1]]),{...BONE,c:0xd8c7a0,c2:0x352519,pick:(x,y,z,n)=>(8-abs(x))*.3+(60-y)*.09},'head',.24);
    add(rot(cyl([s*4.4,53.7,.4],2.05,.6,.25),'z',s*1.25,[s*4.4,53.7,.4]),GOLD,'head',.18);
    add(ell([s*1.45,51.5,4.7],[.85,.42,.5]),{c:0xff6a22,emit:1,vary:0,wear:0},'head',.16);
  }
  add(fur(U(1.2,ell([0,47,5],[2.7,3,1.7]),cap([0,45,5.6],[0,40.6,6.6],1.7,.7)),.6),{c:0x7a3416,rough:.9,wear:.8,vary:.7},'head',.22);
  add(cyl([0,41.8,6.5],1.15,.5,.2),GOLD,'head',.16);
  // half cape
  const cape={f:(x,y,z)=>{const k=(45-y)/31,zc=-5.4-k*6+.9*sin(x*.95+k*2)*(.3+k)-.012*x*x,w=6.6+k*3.6;
    return max(abs(z-zc)-.62,abs(x)-w,y-45,14.5+3.4*noise(x*.55,1,2)*2-y-3)*.72;},lo:[-11,12,-15],hi:[11,46,-3]};
  add(cape,{...RED,c2:0x1d070b,pick:(x,y)=>(32-y)*.045},['cape1','cape2'],.36);
  return {bones:B,pieces:P};
}

const HAIR={c:0xe2b964,rough:.55,wear:.5,vary:.55,c2:0x9a6a2a,pick:(x,y,z,n)=>(n-.45)*4};
const start=o=>{const P=[];return {B:humanoid(o),P,add:(s,m,b,h)=>P.push({s,m,b,h})};};
const seams=(s,off,w,...cuts)=>I(.15,shell(s,off,w),U(0,...cuts));
const gemAt=(c,r,k=1)=>({f:(x,y,z)=>(abs(x-c[0])*.9+abs(y-c[1])*.62+abs(z-c[2])*.9*k-r)*.66,lo:c.map(v=>v-r*1.7),hi:c.map(v=>v+r*1.7)});

// Ranger: pale plate over teal cloth, gold circlet, long blond hair and a recurve bow.
export function ranger(){
  const {B,P,add}=start({sh:8});
  const SKIN={c:0xe0a684,rough:.55,wear:.1,vary:.18},PLATE={c:0x8fa9b4,rough:.36,metal:.75,wear:.7,vary:.35},TEAL={c:0x0f5558,rough:.85,wear:.35,vary:.45,c2:0x06262c,pick:(x,y)=>(22-y)*.05};
  const FROST={c:0x6fe9ff,emit:1,rough:.2,wear:0,vary:.1},t=torsoOf(.86,.92);
  add(t,TEAL,['hips','spine','chest'],.36);
  add(I(.4,shell(t,.55,.42),U(.4,box([0,41.8,0],[7.6,4.2,8],1),box([0,36,3],[4,4,6],1.6))),PLATE,['spine','chest'],.26);
  add(seams(t,.95,.36,ring([0,37.6,0],6.8,4.6,1.6,.36),box([0,40,5],[.36,5.4,4],.2)),GOLD,['spine','chest'],.2);
  add(gemAt([0,42.6,6],1.35),FROST,'chest',.2);
  add(I(.2,shell(t,.8,.5),box([0,28.6,0],[12,1.4,12],.3)),LEATHER,'hips',.24);add(rot(cyl([0,28.6,5.6],1.6,.5,.2),'x',PI/2,[0,28.6,5.6]),GOLD,'hips',.18);
  plateLegs(add,{cloth:{c:0x24414a,rough:.9,wear:.3,vary:.4},plate:PLATE,boot:{c:0x6d8793,rough:.5,metal:.5,wear:.6,vary:.4},trim:GOLD,w:.86});
  plateArms(add,{sleeve:TEAL,plate:PLATE,trim:GOLD,glove:SKIN,w:.84});
  lames(add,{plate:PLATE,trim:GOLD,n:2,r:[4.2,3.6,4.8],at:[9.2,45,0]});
  for(const s of [1,-1]) add({f:(x,y,z)=>{const k=(27-y)/15,X=(x-s*3.4)*s;return max(abs(z-4.8-k*2.2-.35*sin(x*1.6))-.62,abs(X-k*.6)-2.7+k*1.5*Math.max(0,k-.4),y-27,12-y)*.8;},lo:s>0?[-1,11,2]:[-8,11,2],hi:s>0?[8,27.5,9.5]:[1,27.5,9.5]},TEAL,'hips',.27);
  for(const s of [1,-1]) add(gemAt([s*4,15.2,7.6],.95),GOLD,'hips',.18);
  cape(add,TEAL,{w:6,flare:4.4,len:33,trim:GOLD,z:-5});
  for(let i=-2;i<=2;i++) add(gemAt([i*2.9,16.6,-12.6+.0*i],1.15,.6),GOLD,['cape2'],.2);
  face(add,SKIN,{y:51.6,eye:0x7fd8ff,hair:0x9a6a2a});
  // Hair falls behind the shoulders and frames the cheeks.
  const strand=(x,y,z)=>.22*sin(atan2(x,z)*16+y*.18)+.18*noise(x*2,y*.4,z*2);
  add(disp(cut(.3,U(1.4,ell([0,53,-.4],[4.4,4.4,4.6]),ell([0,49,-3],[4.4,6,2.4]),cap([0,46,-4.6],[0,33,-7.4],3.6,1.1),cap([3.4,45,-4],[3,36,-6.4],2,.6),cap([-3.4,45,-4],[-3,36,-6.4],2,.6)),box([0,50,5.6],[2.7,4.8,4.4],1.2)),strand,.4),HAIR,'head',.24);
  for(const s of [1,-1]){
    add(disp(chain(.8,[s*3.2,53.2,2.4,1.1],[s*4,49.4,2.8,1.2],[s*4.1,45,3.6,1],[s*4.6,40,4.4,.25]),strand,.4),HAIR,'head',.22);
    add(U(.3,cap([s*3.6,51.4,.2],[s*6.8,53.6,-1.6],.85,.08)),SKIN,'head',.18);
  }
  add(seams(ell([0,52.6,.2],[4.2,4.6,4.5]),.35,.34,box([0,53.4,0],[9,.42,9],.2)),GOLD,'head',.17);add(gemAt([0,54,5],.95),FROST,'head',.17);
  // Quiver, strapped across the back.
  const q=[[5.4,47,-7.6],[-3.4,31,-9.4]],lerp=k=>q[0].map((v,i)=>v+(q[1][i]-v)*k);
  add(cap(lerp(.06),lerp(1),2.5,1.8),{c:0x8a5a2c,rough:.65,wear:.6,vary:.5},'chest',.27);for(const k of [.02,.45,.97]) add(cap(lerp(k),lerp(k+.05),2.85-k*.6),GOLD,'chest',.22);
  for(let i=0;i<5;i++){const a=i*1.26,o=[lerp(0)[0]+1.2*cos(a),47,-7.6+1.2*sin(a)],d=[o[0]+2.6+.3*cos(a),o[1]+5+(i%3)*.6,o[2]+.6];add(cap(o,d,.22),BONE,'chest',.2);
    add({f:(x,y,z)=>max(cap([d[0]-1.5,d[1]-2.8,d[2]],d,.95,.7).f(x,y,z),Math.min(abs(z-d[2]),abs(x-d[0]+(d[1]-y)*.52))-.2),lo:[d[0]-3,d[1]-4,d[2]-1.2],hi:[d[0]+1.4,d[1]+1.2,d[2]+1.2]},i%2?FROST:{c:0xd8e6ea,rough:.8},'chest',.2);}
  // The bow lies across the left fist: limbs run fore and aft, string towards the forearm.
  const g=[15.7,27.4,3.2],limb=s=>{const n=14,p=Array.from({length:n+1},(_,i)=>{const t=i/n;return [g[0],g[1]-.6-2.6*sin(t*PI*.62)+7.6*t**4.2,g[2]+s*(22.5*t-1.6*t**6),1.12-.72*t];});return chain(.9,...p);};
  add(U(.4,limb(1),limb(-1)),{c:0xc99a4a,rough:.4,metal:.7,wear:.7,vary:.4},'handL',.24);
  for(const s of [1,-1]) add(cap([g[0],g[1]-2.1,g[2]+s*3.6],[g[0],g[1]-2.6,g[2]+s*5],1.32),PLATE,'handL',.2);
  add(U(0,cap([g[0],g[1]+4.4,g[2]+20.6],[g[0],g[1]+4.4,g[2]-20.6],.17)),{...FROST,emit:.55},'handL',.15);
  return {bones:B,pieces:P};
}

// Duelist: polished plate, open sallet, red scarf and half cape, two arming swords.
export function elementalist(){
  const {B,P,add}=start({});const SKIN={c:0xb9805c,rough:.6,wear:.1,vary:.22},RED={c:0x86201c,rough:.9,wear:.35,vary:.5,c2:0x3a0a0c,pick:(x,y)=>(24-y)*.05};
  const PL={c:0xa3a8b4,rough:.3,metal:.95,wear:.7,vary:.35},t=torsoOf(1,1);
  add(t,{c:0x2f2622,rough:.9,wear:.3},['hips','spine','chest'],.36);
  add(I(.4,shell(t,.7,.5),box([0,38.6,0],[8.6,7.2,9],1.4)),PL,['spine','chest'],.26);
  add(seams(t,1.15,.36,box([0,38,6],[.4,7,5],.2),box([0,33,0],[9,.42,9],.2),rot(box([0,42.2,5],[7,.4,5],.2),'z',.32,[0,42,5]),rot(box([0,42.2,5],[7,.4,5],.2),'z',-.32,[0,42,5])),STEEL,['spine','chest'],.2);
  add(I(.2,shell(t,1.1,.5),box([0,28.8,0],[12,1.5,12],.3)),LEATHER,'hips',.24);add(rot(cyl([0,28.8,6.4],1.9,.5,.2),'x',PI/2,[0,28.8,6.4]),GOLD,'hips',.18);
  for(let j=0;j<3;j++) add({f:(x,y,z)=>{const k=(27.4-y)/9,r=6.2+k*3.4+.22*abs(sin(atan2(x,z)*7)),d=hypot(x,z*1.18);return max(abs(d-r-j*.12)-.42,y-27.4+j*2.7,24+(.6*cos(atan2(x,z)*14))-j*2.7-y)*.7;},lo:[-11,17,-10],hi:[11,28,10]},j%2?STEEL:PL,['hips'],.27);
  plateLegs(add,{cloth:{c:0x3b2a22,rough:.9,wear:.3},plate:PL,boot:{c:0x54301f,rough:.68,wear:.5,vary:.5},trim:LEATHER,sab:false});
  plateArms(add,{sleeve:{c:0x4a3327,rough:.85},plate:PL,trim:STEEL,glove:{c:0x4b2a1b,rough:.7,wear:.4}});
  lames(add,{plate:PL,trim:STEEL,n:3,r:[5,4.4,5.8]});
  // Scarf wound twice around the neck.
  for(let j=0;j<3;j++) add(folds(rot(ring([0,46-j*.9,.8],5.6+j*1.1,5+j*.9,1.25,1.15),'x',.16+.05*j,[0,46,0]),9,.22),{...RED,c:[0x9a2a22,0x86201c,0x76191a][j]},'chest',.28);
  cape(add,RED,{w:6.6,flare:3.6,len:30,rag:1.2,trim:null});
  face(add,SKIN,{y:51.2,eye:0x5a4632});
  const sk=ell([0,52.6,.4],[4.3,4.8,4.9]);
  add(cut(.2,shell(sk,.35,.55),box([0,48,5.4],[3.4,4.2,5],1),box([0,44,0],[9,3.6,9],.1)),PL,'head',.22);
  add(seams(sk,.85,.38,box([0,54,0],[.6,7,9],.2),box([0,52.6,0],[9,.38,9],.2)),STEEL,'head',.18);
  for(const [s,k] of LR){ const x=s*15.7,y=27.6;
    add(cap([x,y,-1.6],[x,y,5.4],.62),LEATHER,'hand'+k,.2);add(sph([x,y,-2.8],1.15),GOLD,'hand'+k,.18);
    add(U(.4,box([x,y,6.2],[.6,3.9,.6],.4),sph([x,y+3.9,6.2],.85),sph([x,y-3.9,6.2],.85)),GOLD,'hand'+k,.18);
    add({f:(X,Y,Z)=>{const w=1.45*(1-Math.max(0,(Z-21)/9)),e=abs(Y-y);return max(abs(X-x)-.42*(1-e/1.7)+(e<.36&&Z<22?.14:0),e-w,6.4-Z,Z-30)*.7;},lo:[x-.6,y-1.6,6],hi:[x+.6,y+1.6,30.2]},{c:0xc4cbd8,rough:.18,metal:1,wear:.5,vary:.2},'hand'+k,.18);}
  return {bones:B,pieces:P};
}

// Shadow: layered dark leather, deep hood with lit eyes, violet curved blades.
export function assassin(){
  const {B,P,add}=start({sh:8.2,lean:1});const CL={c:0x241b38,rough:.88,wear:.4,vary:.5,c2:0x0c0a16,pick:(x,y)=>(20-y)*.05},LE={c:0x352a4c,rough:.52,metal:.25,wear:.75,vary:.5};
  const ED={c:0x6d5f92,rough:.4,metal:.8,wear:.8,vary:.3},VI={c:0xa24bff,emit:1,rough:.2,wear:0,vary:.1},t=torsoOf(.9,.95);
  add(t,CL,['hips','spine','chest'],.36);
  for(let j=0;j<4;j++) add(I(.2,shell(t,.55+j*.12,.42),rot(box([0,41-j*3.3,0],[9,1.35,9],.4),'x',.12,[0,40,0])),LE,['spine','chest'],.26);
  add(seams(t,1.15,.34,rot(box([0,38,0],[.8,14,12],.2),'z',.6,[0,38,0]),rot(box([0,38,0],[.8,14,12],.2),'z',-.6,[0,38,0])),ED,['spine','chest'],.2);
  add(I(.2,shell(t,1,.5),box([0,28.4,0],[12,1.5,12],.3)),LE,'hips',.24);add(gemAt([0,28.6,6],1.5),ED,'hips',.2);
  for(const z of [1,-1]) add({f:(x,y,q)=>{const k=(27-y)/16;return max(abs(q*z-5-k*2.4-.4*sin(x*1.7+k*2))-.62,abs(x)-3.8+k*1.6,y-27,11+4*noise(x*1.1,z,2)-y)*.75;},lo:[-4.2,10,z>0?3:-10],hi:[4.2,27.5,z>0?10:-3]},CL,'hips',.27);
  plateLegs(add,{cloth:CL,plate:LE,boot:LE,trim:ED,w:.88});plateArms(add,{sleeve:CL,plate:LE,trim:ED,glove:CL,w:.88});
  lames(add,{plate:LE,trim:ED,n:3,r:[4.6,3.5,5],at:[9.4,45,.6]});
  cape(add,CL,{w:6.4,flare:4.4,len:31,rag:4.5,z:-4.6});
  const hood=U(1.8,ell([0,52,.6],[4.7,5.6,5.3]),cap([0,55,-1],[0,56.4,-5],2.8,.8),ell([0,47.4,.6],[6,3,5.2]));
  add(folds(cut(.5,hood,ell([0,51.2,6],[3.1,4.3,5.6])),7,.18),CL,'head',.27);
  add(seams(hood,.1,.36,shell(ell([0,51.2,6],[3.1,4.3,5.6]),.3,.32)),LE,'head',.2);
  add(ell([0,51,1.8],[2.7,3.8,2.4]),{c:0x07060c,rough:1,wear:0,vary:0},'head',.3);
  add(cut(.2,shell(ell([0,49.2,1.8],[3,3,3]),.2,.4),box([0,52,3],[4,1.9,6],.2)),LE,'head',.24);
  for(const s of [1,-1]) add(rot(ell([s*1.35,51.7,4.3],[1.05,.34,.5]),'z',s*.3,[s*1.35,51.7,4.3]),{c:0xd58bff,emit:1,wear:0,vary:0},'head',.16);
  for(const [s,k] of LR){ const x=s*15.7,y=27.6;add(cap([x,y,-2.6],[x,y,5.6],.66),LE,'hand'+k,.2);add(ell([x,y,-3.2],[.8,1.1,.9]),ED,'hand'+k,.18);
    add(U(.3,box([x,y,6],[.6,2.7,.7],.4),cap([x,y-2.4,6],[x,y-3.4,8.4],.5,.1)),ED,'hand'+k,.18);
    const blade=(w0,g)=>({f:(X,Y,Z)=>{const u=Z-6,c=y-.6+u*u*.021,w=w0*(1-(u/22)**2),e=abs(Y-c);return max(abs(X-x)-g*(1-e/(w0*1.15)),e-w,-u,u-21.8)*.62;},lo:[x-.9,y-3,6],hi:[x+.9,y+12,28]});
    add(blade(2.05,.62),VI,'hand'+k,.14);add(I(0,blade(2.4,.6),{f:(X,Y,Z)=>{const u=Z-6;return .7-(Y-(y-.6+u*u*.021));},lo:[-99,-99,-99],hi:[99,99,99]}),ED,'hand'+k,.15);}
  return {bones:B,pieces:P};
}

// Templar: ivory and gold plate, sun halo, kite shield and sun mace.
export function druid(){
  const {B,P,add}=start({sh:9.6});const IV={c:0xd3c8b0,rough:.4,metal:.45,wear:.6,vary:.35,c2:0x8f8069,pick:(x,y,z,n)=>(n-.62)*5},RED={c:0x8a1224,rough:.88,wear:.35,vary:.45,c2:0x3d0712,pick:(x,y)=>(22-y)*.05};
  const G={...GOLD,c:0xd4a24a},t=torsoOf(1.06,1.06),SUN={c:0xffc34a,emit:.9,rough:.3,wear:0,vary:.1};
  add(t,{c:0x3a3038,rough:.9},['hips','spine','chest'],.36);
  add(I(.4,shell(t,.75,.55),box([0,38.4,0],[9.2,7.6,9],1.4)),IV,['spine','chest'],.26);
  add(seams(t,1.25,.38,box([0,33,0],[10,.5,9],.2),box([0,45.4,0],[10,.5,9],.2)),G,['spine','chest'],.2);
  const sun=(c,r,n,b,m=G)=>{add(U(.2,rot(cyl(c,r*.42,.6,.25),'x',PI/2,c),...Array.from({length:n},(_,i)=>{const a=i*2*PI/n;return cap([c[0]+r*.45*sin(a),c[1]+r*.45*cos(a),c[2]],[c[0]+r*(i%2?.8:1.05)*sin(a),c[1]+r*(i%2?.8:1.05)*cos(a),c[2]],r*.12,.06);})),m,b,.2);add(sph([c[0],c[1],c[2]+.6],r*.24),SUN,b,.18);};
  sun([0,40.6,7.2],3.6,12,'chest');
  add(I(.2,shell(t,1.2,.55),box([0,28.6,0],[12,1.6,12],.3)),LEATHER,'hips',.24);add(rot(cyl([0,28.6,7],2,.5,.2),'x',PI/2,[0,28.6,7]),G,'hips',.18);
  for(const s of [1,-1]) for(let j=0;j<2;j++){add(rot(box([s*(7.2+j*.7),25.4-j*3.4,.4],[.6,2.6,4.4-j*.4],.4),'z',s*.26,[s*7,27,0]),IV,'thigh'+(s>0?'L':'R'),.26);add(rot(box([s*(7.4+j*.7),23.2-j*3.4,.4],[.66,.4,4.6-j*.4],.2),'z',s*.26,[s*7,27,0]),G,'thigh'+(s>0?'L':'R'),.2);}
  for(const [g,m] of [[0,RED],[.22,G]]) add({f:(x,y,z)=>{const k=(27-y)/19,W=3.4+k*.6;let d=max(abs(z-6.2-k*2.6-.3*sin(x*1.4+k*2))-.55-g,abs(x)-W,y-27,8.5+abs(x)*.55-y);if(g)d=max(d,Math.min(W-.7-abs(x),y-9.6-abs(x)*.55));return d*.75;},lo:[-4.6,7,4],hi:[4.6,27.5,11]},m,'hips',.25);
  plateLegs(add,{plate:IV,boot:IV,trim:G,w:1.04});plateArms(add,{sleeve:{c:0x4a2a24,rough:.85},plate:IV,trim:G,glove:{c:0x50463e,rough:.5,metal:.5},w:1.04});
  lames(add,{plate:IV,trim:G,n:3,r:[5.4,4.6,6.2],at:[10.8,45.2,0]});
  for(let j=0;j<2;j++) add(folds(ring([0,46.2-j,.6],5.4+j*1.3,4.8+j*1.1,1.2,1.1),9,.2),{c:0x4b4c5c,rough:.9,wear:.3},'chest',.28);
  cape(add,RED,{w:7,flare:4.2,len:32,trim:G});
  const hd=U(1,ell([0,52,.6],[4.3,5,4.8]),box([0,50,2.6],[2.6,3.6,3],1.6));
  add(cut(.2,shell(hd,.4,.55),box([0,52,6.4],[3.4,.62,4],.2),box([0,44,0],[9,3.4,9],.1),...[-1,1].flatMap(s=>[0,1,2].map(i=>box([s*1.4,49.8-i*1.1,7],[.55,.22,3],.1)))),IV,'head',.22);
  add(ell([0,51.6,.8],[3.6,4.2,4]),{c:0x0a0808,rough:1,wear:0,vary:0},'head',.34);
  add(seams(hd,.95,.36,box([0,53,0],[.55,8,9],.2),box([0,53.6,0],[9,.42,9],.2),box([0,46.8,0],[9,.5,9],.2)),G,'head',.18);
  const hc=[0,54.4,-3.4];add(rot(ring(hc,7.4,7.4,.42,.42),'x',PI/2-.12,hc),{...G,emit:.3},'head',.2);
  for(let i=0;i<12;i++){const a=i*PI/6;add(cap([7.4*sin(a),hc[1]+7.4*cos(a),hc[2]],[(i%2?9.4:11)*sin(a),hc[1]+(i%2?9.4:11)*cos(a),hc[2]],.55,.06),{...G,emit:.3},'head',.2);}
  // Kite shield on the left forearm, facing out.
  const sx=18.2,sc=[sx,31.5,3.4],kite=(g,th,off)=>({f:(x,y,z)=>{const v=(y-sc[1])/13,u=abs(z-sc[2])/(7.6+g),e=v>0?hypot(u,Math.max(0,v-.35)*1.25)-1:u-(1-(-v)**1.7*1.02);return max(e*6-g*.3,abs(x-sx-off+.028*(z-sc[2])**2)-th)*.55;},lo:[sx-4,sc[1]-14.5,sc[2]-9],hi:[sx+3,sc[1]+16,sc[2]+9]});
  add(kite(0,.7,0),IV,'foreL',.3);add(cut(.05,kite(.7,1,0),kite(-1.3,2.4,0)),G,'foreL',.25);
  add(U(.2,rot(cyl([sx+1,33,3.4],2.6,.8,.3),'z',PI/2,[sx+1,33,3.4]),...Array.from({length:10},(_,i)=>{const a=i*PI/5;return cap([sx+.7,33+2.4*cos(a),3.4+2.4*sin(a)],[sx+.4,33+(i%2?4.6:6)*cos(a),3.4+(i%2?4.6:6)*sin(a)],.6,.08);})),G,'foreL',.22);add(sph([sx+1.7,33,3.4],1.3),SUN,'foreL',.2);
  const x=-15.7,y=27.6;add(cap([x,y,-6],[x,y,15],.72),{c:0x5a3a26,rough:.7},'handR',.22);for(const z of [-6.4,-1.4,7.4,13]) add(rot(cyl([x,y,z],1.15,.5,.2),'x',PI/2,[x,y,z]),G,'handR',.18);
  add(sph([x,y,19],3.3),SUN,'handR',.24);for(let i=0;i<8;i++){const a=i*PI/4;add(U(.2,cap([x+3*cos(a),y+3*sin(a),19],[x+7*cos(a),y+7*sin(a),19],1.3,.1)),G,'handR',.2);}
  add(ring([0,0,0],1,1,.1,.1).f?rot(ring([x,y,19],3.5,3.5,.6,.7),'x',PI/2,[x,y,19]):0,G,'handR',.2);add(rot(ring([x,y,19],3.5,3.5,.5,.6),'z',PI/2,[x,y,19]),G,'handR',.2);add(cap([x,y,22],[x,y,26.4],1.1,.08),G,'handR',.2);
  return {bones:B,pieces:P};
}

// Witch: tall hood and layered robe, ember staff with a thurible, open grimoire.
export function witch(){
  const {B,P,add}=start({sh:7,shY:44,el:[11.8,38,1.5],wr:[13,33.6,7.4],th:2.6,kn:[3.2,14.5,1],an:[3.4,3.2,0]});
  const RO={c:0x40225c,rough:.84,wear:.4,vary:.5,c2:0x170b26,pick:(x,y)=>(22-y)*.05},IN={c:0x6b2f6e,rough:.85,wear:.35,vary:.4},TR={c:0xb08ac4,rough:.45,metal:.6,wear:.6},G=GOLD,SKIN={c:0xd9b3a0,rough:.55,wear:.08,vary:.15},FI={c:0xb14dff,emit:1,rough:.3,wear:0,vary:.2};
  const robe={f:(x,y,z)=>{const k=max(0,(32-y)/30),r=5+k*k*6.4+k*1.6+(.2+k*1.1)*sin(atan2(x,z)*9+k*2.2),d=hypot(x,z*1.1);return max(d-r,y-33,1+1.2*noise(x*.5,7,z*.5)-y)*.6;},lo:[-15,0,-14],hi:[15,33,14]};
  add(robe,RO,'hips',.42);
  const strip=(w,o)=>I(.1,{...robe,f:(x,y,z)=>robe.f(x,y,z)-o},{f:(x,y,z)=>max(w(x,y),-z),lo:[-8,2,0],hi:[8,32,15]});
  add(strip((x,y)=>max(abs(x)-2.6-max(0,31-y)*.05,8+abs(x)*.5-y),.42),IN,'hips',.32);add(strip((x,y)=>abs(max(abs(x)-2.6-max(0,31-y)*.05,8+abs(x)*.5-y))-.3,.62),TR,'hips',.26);
  add({f:(x,y,z)=>{const k=max(0,(31-y)/16),r=6+k*3.6+(.25+k*.6)*sin(atan2(x,z)*11),d=hypot(x,z*1.1);return max(abs(d-r)-.5,y-31,15.5+2.6*abs(sin(atan2(x,z)*5.5))-y,2.6-abs(x)*.9+(z<0?-3:0))*.6;},lo:[-12,14,-11],hi:[12,31.5,11]},{...RO,c:0x55307a},'hips',.36);
  const t=U(1.8,ell([0,40.6,.2],[6.6,5,4.7]),ell([0,34,.3],[4.6,5,4]),ell([2.7,40,3.2],[2.5,2.3,2]),ell([-2.7,40,3.2],[2.5,2.3,2]));
  add(t,RO,['spine','chest'],.33);add(I(.2,shell(t,.35,.36),box([0,35.4,2],[2.6,5,6],.6)),IN,'spine',.24);
  for(let i=0;i<4;i++) add(I(.1,shell(t,.7,.26),rot(box([0,33.4+i*1.6,4],[2.4,.22,4],.1),'z',i%2?.4:-.4,[0,33.4+i*1.6,4])),TR,'spine',.18);
  add(I(.2,shell(t,.7,.5),box([0,30.6,0],[9,1.2,9],.3)),LEATHER,'hips',.24);add(rot(cyl([0,30.6,5.4],1.7,.5,.2),'x',PI/2,[0,30.6,5.4]),G,'hips',.18);
  add(U(.6,box([-5.2,28,3.4],[1.7,1.8,1.1],.6),box([-5.2,29.4,3.8],[1.8,.7,1.2],.4)),LEATHER,'hips',.24);
  const man=U(1.6,ell([0,44,-.2],[8.6,3,6]),ell([0,42.2,.4],[7.8,3,5.8]));add(folds(man,12,.24),{...RO,c:0x4f2b70},'chest',.33);add(I(.1,shell(man,.22,.4),box([0,41,0],[14,.4,14],.1)),TR,'chest',.24);
  add(rot(cyl([0,42.6,6.2],1.9,.6,.2),'x',PI/2,[0,42.6,6.2]),G,'chest',.18);add(sph([0,42.6,6.9],1),FI,'chest',.18);
  face(add,SKIN,{y:50.6,z:1,eye:0xc77bff,hair:0x241428});
  const hood=U(1.8,ell([0,51.4,.2],[4.9,5.9,5.4]),cap([0,56,-.8],[0,64,-5],3.2,.7),cap([0,64,-5],[0,65,-8],.8,.3),ell([0,46.4,0],[6,3,5]));
  add(folds(cut(.5,hood,ell([0,50.4,6],[3.2,4.7,6])),7,.18),RO,'head',.3);add(seams(hood,.12,.36,shell(ell([0,50.4,6],[3.2,4.7,6]),.3,.34)),TR,'head',.2);
  for(const s of [1,-1]) add(disp(chain(.6,[s*2.6,53.6,4,.9],[s*3.3,49,4.6,1],[s*3.2,43.6,5.8,.8],[s*3.4,39,6.4,.2]),(x,y,z)=>.16*sin(x*5+y*.8),.2),{c:0x1c1022,rough:.5,wear:.4},'head',.22);
  for(const [s,k] of LR){
    add(folds(U(1.6,cap([s*7,43.4,.2],[s*11.4,38.6,1.6],2.9,2.6),cap([s*11.8,38.2,2],[s*12.8,34.6,6],2.6,4),cap([s*12.6,33.4,5.6],[s*13,28.6,5.6],2.4,1.2)),6,.24,s*11,3),RO,['chest','arm'+k,'fore'+k],.36);
    add(cap([s*12.9,34.4,6.2],[s*13,34.2,6.9],4.05,3.7),TR,'fore'+k,.26);
    add(U(.6,ell([s*13.1,33.4,8.6],[1.1,.95,1.6]),...[0,1,2,3].map(i=>cap([s*(12.4+i*.5),33.4,9.6],[s*(12.4+i*.5),33.2,11.8],.4,.3))),SKIN,'hand'+k,.2);}
  const x=-13.1,z=10.6;add(chain(.3,[x,2,z,.75],[x,24,z,.65],[x+.4,40,z,.8],[x,54,z,.9]),{c:0x3b2520,rough:.7,wear:.6,vary:.6},'handR',.27);
  for(const y of [8,30,37,50]) add(cyl([x,y,z],1.15,.6,.2),G,'handR',.2);
  for(let i=0;i<4;i++){const a=i*PI/2+.4;add(chain(.4,[x,53,z,.8],[x+3.4*cos(a),56.4,z+3.4*sin(a),.7],[x+3.2*cos(a),60.6,z+3.2*sin(a),.45],[x+1.6*cos(a),63.4,z+1.6*sin(a),.08]),G,'handR',.24);}
  add(sph([x,58.6,z],2.6),FI,'handR',.24);add(disp(chain(.8,[x,61,z,1.5],[x+.8,64,z,1.1],[x-.4,67,z,.7],[x+.6,70,z,.08]),(X,Y)=>.2*sin(Y*2),.2),{...FI,c:0x7d2be0},'handR',.24);
  add(U(0,cap([x-1,48,z],[x-4.4,46.4,z],.32),...[0,1,2,3,4].map(i=>cap([x-4.4,46-i*1.7,z],[x-4.4,45-i*1.7,z],.24))),G,'handR',.18);add(U(.4,ell([x-4.4,35,z],[1.9,2,1.9]),cap([x-4.4,36.6,z],[x-4.4,38.6,z],1.2,.2),cap([x-4.4,33.4,z],[x-4.4,31.8,z],.7,.1)),{...G,c:0x9c5f34},'handR',.2);
  // Grimoire: two bowed page blocks over a leather cover.
  const bk=[14,35.4,11.6],pg=(s,o,w,th)=>({f:(X,Y,Z)=>{const u=(X-bk[0])*s;return max(abs(Y-bk[1]-o-1.1*Math.sqrt(Math.max(0,u))+.32*u)-th,u-w,-u,abs(Z-bk[2])-w*.72)*.7;},lo:s>0?[bk[0],bk[1]-3,bk[2]-5]:[bk[0]-6.4,bk[1]-3,bk[2]-5],hi:s>0?[bk[0]+6.4,bk[1]+3,bk[2]+5]:[bk[0],bk[1]+3,bk[2]+5]});
  for(const s of [1,-1]){add(pg(s,-.5,6.1,.32),{c:0x3a1c2c,rough:.7,wear:.7},'handL',.2);add(pg(s,.15,5.6,.38),{c:0xd8c794,rough:.8,wear:.2,vary:.2,c2:0x6b4a7a,pick:(X,Y,Z)=>sin(Z*4.2)>.55&&abs(X-bk[0])>1&&abs(X-bk[0])<4.8?1:0},'handL',.2);}
  return {bones:B,pieces:P};
}
