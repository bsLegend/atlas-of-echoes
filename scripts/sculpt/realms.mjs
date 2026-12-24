import {sph,ell,cap,box,ring,cyl,U,cut,disp,rot,chain,noise} from './sdf.mjs';
import {IRON} from './shared.mjs';
import {S,h3,fracture,grit,MASON} from './surroundings.mjs';
const {sin,cos,hypot,abs,PI,max,min,floor}=Math;

// Landmarks of the Breach, Legion and Simulacrum realms.
export const realms={
  // A titanic hand that claws its way out of the rift: knotted sinew, bone knuckles, long talons.
  rifthand:()=>{const F={c:0x6d5a78,c2:0x33243f,pick:(x,y,z,n)=>(n-.5)*4,rough:.5,wear:.6,vary:.7,wearR:1.4},B={c:0xb5a6bd,rough:.42,wear:.6,vary:.5,wearR:1},G={c:0xc77dff,rough:.3,wear:.1,emit:.42};
    const sinew=(a,k=1)=>disp(a,(x,y,z)=>k*(1.3*sin(x*.55+z*.4+2.5*noise(x*.05,y*.03,z*.05)*3)*cos(y*.05)+1.6*(noise(x*.12,y*.06,z*.12)-.5)),2.6*k);
    // Root, two knuckles and tip of every finger. The palm leans towards the viewer.
    const fingers=[[[-25,104,4,8.4],[-37,137,10,7],[-37,160,28,5.6],[-31,167,49,4]],[[-9,111,2,8.8],[-13,151,8,7.4],[-12,178,28,5.8],[-9,184,52,4.2]],[[8,110,2,8.6],[13,148,8,7.2],[15,174,27,5.7],[14,181,50,4.1]],[[24,102,5,7.6],[37,130,12,6.2],[39,149,29,5],[35,156,47,3.6]],[[-29,76,8,9],[-55,92,22,7.4],[-60,104,43,5.6],[-52,108,60,4]]];
    return S([18000,7000,1700],[sinew(U(9,cap([6,-30,-14],[2,58,-6],25,18),ell([0,86,0],[33,30,14]),ell([-20,78,6],[15,19,13]),ell([19,78,5],[13,18,12]))),F,1.2],
      ...[[-10,-24,10,-6,62,9],[14,-26,8,8,60,10],[2,-26,14,2,64,12]].map(([a,b,c,d,e,f],i)=>[sinew(chain(3,[a,b,c,5],[a*.6,20,c+3,4.6],[d,e,f,3.6]),.5),{...F,c:0x7d6788},.95]),
      ...fingers.map(f=>[sinew(chain(5,...f),.55),F,1]),
      ...fingers.flatMap(f=>f.slice(0,3).map(([x,y,z,r])=>[grit(ell([x,y+r*.2,z-r*.35],[r*1.08,r*.86,r*1.02]),.7,.2),B,.7])),
      ...fingers.map(f=>{const [x,y,z,r]=f[3],[a,b,c]=f[2],k=hypot(x-a,y-b,z-c),u=[(x-a)/k,(y-b)/k,(z-c)/k];return [chain(1.2,[x,y,z,r*1.02],[x+u[0]*12,y+u[1]*12-3,z+u[2]*12,r*.72],[x+u[0]*20,y+u[1]*18-13,z+u[2]*20,.5]),B,.65];}),
      ...[[-14,92,14.4],[6,97,13.6],[2,76,15.5],[17,86,14.6]].map(([x,y,z],i)=>[chain(.4,[x-7,y-8,z,.6],[x,y+sin(i*2)*3,z+1,1.7],[x+6,y+9,z-.6,.6]),G,.6]),
      ...[0,1,2,3,4].map(i=>{const y=2+i*11,r=22-i*1.2;return [rot({...ring([4-i*.4,y,-11+i],r+3,r+3,1.7,2.4)},'z',.14*sin(i*3),[4,y,-11]),{...IRON,c:0x4a4152},.8];}));},

  // Stone legionary, three storeys tall, resting on sword and tower shield.
  centurion:()=>{const T={...MASON,c:0x938a7c,vary:.5},D={...MASON,c:0x6f675c},crack=(a,i=0,k=1.1)=>grit(fracture(a,26,30,k,.35,1,i),.35,.22);
    const plate=(y,r)=>box([0,y,0],[r,3.4,r*.8],.9);
    return S([20000,7500,1800],[grit(U(.8,box([0,5,2],[37,6,33],1),box([0,15,2],[32,5,28],1),box([0,28,2],[28,10,24],.8),box([0,39,2],[31,2.6,27],.8)),.5,.18),T,1.1],
      ...[-1,1].map(s=>[crack(U(3,chain(3,[s*9,42,s*3,6.4],[s*9.6,62,s*2+2,7.6],[s*9,84,0,9.6]),ell([s*9.4,44,s*3+5],[6.4,4,10.5]),ell([s*9.8,64,s*2+7],[5,7,4])),s+2),T,.95]),
      [disp(U(2,{f:(x,y,z)=>{const t=(96-y)/22;return max(hypot(x/(19+t*7),z/(13+t*6))*16-16,y-97,75-y)*.8;},lo:[-28,74,-21],hi:[28,98,21]}),(x,y,z)=>1.7*max(0,sin(Math.atan2(x,z)*11))*(y<94?1:0),1.8),D,.9],
      [crack(U(5,ell([0,112,0],[21,20,14]),ell([0,128,1],[25,14,15]),ell([-9,128,9],[11,9,7]),ell([9,128,9],[11,9,7])),5,.8),T,1],...[106,112,118].map((y,i)=>[grit(ell([0,y,3],[17+i,2.4,12.6+i]),.3),T,.7]),
      ...[-1,1].flatMap(s=>[0,1,2].map(i=>[grit(ell([s*(25+i*2.4),134-i*5,0],[10-i*.8,5.2,12-i]),.35,.3),T,.75])),
      // Right arm rests on the pommel, left arm holds the shield.
      [crack(chain(3,[27,130,0,7.6],[34,110,8,6.4],[20,96,24,5.4]),7),T,.85],[crack(chain(3,[-27,130,0,7.6],[-37,110,6,6.6],[-33,92,20,5.6]),8),T,.85],[grit(U(1.5,sph([18,95,26],5.4),ell([14,95,28],[5,4,4])),.3),T,.6],
      [grit(U(.8,box([17,66,28],[4.6,26,1.5],.5),box([17,91.6,28],[12,2,2.8],.6),cap([17,92,28],[17,102,28],2),sph([17,105,28],3.6)),.3,.3),{...D,c:0x7a746c},.7],
      [grit(fracture({f:(x,y,z)=>max(abs(hypot(x+34,(z-2))-24)-1.7,abs(x+34)-17,abs(y-72)-31,8-z)*.85,lo:[-52,40,6],hi:[-16,104,30]},30,34,.9,.3,1,4),.3),T,.85],[U(.8,ell([-34,72,27],[6,6,3.4]),box([-34,72,26.6],[1.6,27,.9],.3),box([-34,72,25.4],[15,1.6,1],.3)),D,.65],
      [crack(U(2,ell([0,151,1],[9.6,12,10.4]),cap([0,138,0],[0,146,0],6.4)),9,.5),T,.75],[grit(cut(.8,U(1,ell([0,154,0],[12,13,13]),ell([0,146,-9],[12,4,7]),box([-9,145,5],[2,8,5.4],.8),box([9,145,5],[2,8,5.4],.8)),box([0,146.6,13],[5.4,1.8,8],.6),box([0,140,14],[2,7,8],.6)),.3),D,.7],
      [disp({f:(x,y,z)=>max(abs(hypot(y-153,z)-19)-5,abs(x)-2.8,148-y+z*.2)*.85,lo:[-3,140,-25],hi:[3,178,25]},(x,y,z)=>.6*sin(Math.atan2(y-153,z)*34),.7),T,.75],
      // A cloak in heavy folds.
      [disp({f:(x,y,z)=>{const t=(136-y)/92,w=22+t*9;return max(abs(z+13+t*9-.012*x*x)-2.4,abs(x)-w,y-137,43-y)*.72;},lo:[-32,42,-30],hi:[32,138,4]},(x,y,z)=>2.1*sin(x*.42+y*.012)*min(1,(140-y)/40),2.4),D,1]);},

  // War standard: bronze pole, laurel, eagle and a torn cloth that keeps its map's tint.
  standard:()=>{const B={c:0xb0823c,rough:.36,metal:.85,wear:.6,vary:.5},C={c:0xa8332a,c2:0x6d1c1a,pick:(x,y,z,n)=>(n-.5)*3+(40-y)*.01,rough:.9,wear:.2,vary:.5};
    return S([9000,3200,800],[grit(U(1,box([0,3,0],[11,4,11],1),box([0,9,0],[7,3,7],.8)),.4),MASON,.8],[cap([0,8,0],[0,128,0],2.1,1.7),B,.7],[U(.8,cap([-21,108,0],[21,108,0],1.6),sph([-21,108,0],2.8),sph([21,108,0],2.8)),B,.65],
      [disp({f:(x,y,z)=>{const e=44+7*abs(sin(x*.35))+5*noise(x*.3,1,2);return max(abs(z-2.6-2.2*sin(x*.2+y*.05)*(108-y)/64)-.95,abs(x)-17.5+max(0,60-y)*.04,y-107,e-y)*.62;},lo:[-19,40,-4],hi:[19,108,9]},()=>0,.2),C,.75],
      ...[-13,0,13].map(x=>[cap([x,107,1],[x,100,3],1.3),B,.6]),[rot(ring([0,84,4.4],8,8,1.1,1.2),'x',PI/2,[0,84,4.4]),B,.55],[U(.4,cap([-4,78,5],[4,90,5],.9),cap([4,78,5],[-4,90,5],.9)),B,.5],
      [U(1.4,ell([0,134,0],[3.4,5.4,3.4]),ell([0,140.5,1.6],[2,2.2,2.8]),...[-1,1].flatMap(s=>[0,1,2].map(i=>cap([s*2,136-i*1.6,0],[s*(17-i*3),146-i*5,-1],1.7,.6)))),B,.55]);},

  // One bay of the colosseum, one tile wide: arch, gallery and cornice.
  arcade:()=>{const T={...MASON,c:0x9d9180},D={...MASON,c:0x5e564b};
    const arch=(y0,y1,r,z)=>U(.1,box([0,(y0+y1)/2,z],[r,(y1-y0)/2,20],.3),rot(cyl([0,y1,z],r,20,.2),'x',PI/2,[0,y1,z]));
    const courses=a=>disp(a,(x,y,z)=>{const r=floor(y/9.5),q=((x+(r%2)*9)/18%1+1)%1,v=(y/9.5%1+1)%1;return (q<.06||v<.11?.8:0)+(h3(r,floor((x+(r%2)*9)/18),3)-.5)*1.1;},1.4);
    const col=(x,y,h,r)=>U(.7,disp(cyl([x,y+h/2,15.6],r,h/2-2,.5),(X,Y,Z)=>.4*cos(Math.atan2(X-x,Z-15.6)*9),.5),box([x,y+2.4,15.6],[r+1.7,2.4,r+1.7],.6),box([x,y+h-2,15.6],[r+2,2.2,r+2],.6));
    return S([12000,4600,900],[grit(courses(cut(.4,box([0,57,0],[32.2,59,14],.6),arch(2,40,15,12),arch(76,92,10,12))),.4,.24),T,1.05],[box([0,57,-8],[31,56,2],.4),D,1.2],
      [grit(U(.6,box([0,64,3],[32.3,2.6,16],.7),box([0,68,3],[32.3,1.6,14.4],.5),box([0,115,3],[32.3,2.8,17],.7),box([0,119.6,2],[32.3,2.2,14.6],.6)),.4),T,.8],[grit(box([0,3,4],[32.3,4.4,14.6],.9),.4),T,.9],
      ...[-1,1].map(s=>[grit(col(s*25,6,56,4.6),.3),T,.65]),...[-1,1].map(s=>[grit(col(s*25,69,44,3.7),.3),T,.65]),...Array.from({length:7},(_,i)=>[box([-27+i*9,111,16.4],[2,1.8,2.6],.4),T,.7]),
      ...[-1,0,1].map(i=>[grit(box([0+i*4.6,56+(-abs(i))*1.2,14.6],[2.1,4,2.4],.4),.2),T,.6]),[grit(fracture(box([-17,127,1],[13,6,11],.8),14,12,1.4,.4,1.2,2),.3),T,.85],[grit(fracture(box([20,125,0],[8,4,10],.8),12,10,1.4,.4,1.2,6),.3),T,.85]);},

  // A dead gear of the Mourning Engine, with a bite broken out of its rim.
  cogwheel:()=>{const B={c:0xa9793a,c2:0x4d3a26,pick:(x,y,z,n)=>(n-.5)*4+(40-y)*.02,rough:.42,metal:.8,wear:.7,vary:.7,wearR:1.4},D={...IRON,c:0x4c4238},Y=78;
    const teeth=(x,y)=>max(-1,min(1,sin(Math.atan2(y-Y,x)*18)*2.6));
    const spokes=(x,y,w)=>{const r=hypot(x,y-Y),k=PI/3,a=Math.atan2(y-Y,x),q=a-k*Math.round(a/k);return max(abs(r*sin(q))-w,r-56);};
    const box_={lo:[-80,-6,-14],hi:[80,164,14]},bite=(x,y)=>14-hypot(x-54,y-Y-46)+3*noise(x*.2,y*.2,1);
    return S([15000,5200,1100],
      [grit({f:(x,y,z)=>{const r=hypot(x,y-Y);return max(r-70-5*teeth(x,y),52-r,abs(z)-9+max(0,abs(r-61)-6)*.5,bite(x,y))*.6;},...box_},.5,.2),B,1],
      [grit({f:(x,y,z)=>max(min(spokes(x,y,5.4-hypot(x,y-Y)*.03),hypot(x,y-Y)-19),8-hypot(x,y-Y),abs(z)-6)*.7,...box_},.4,.25),D,.9],
      [{f:(x,y,z)=>{const r=hypot(x,y-Y);return hypot(max(0,abs(r-55)-1.2),max(0,abs(abs(z)-9.4)-.8))-1.1;},...box_},{...B,c:0xd0a050},.9],
      [{f:(x,y,z)=>{const r=hypot(x,y-Y);return hypot(max(0,abs(r-17)-1.6),max(0,abs(abs(z)-7.4)-1.4))-1.1;},...box_},{...B,c:0xd0a050},.8],
      ...Array.from({length:12},(_,i)=>{const a=(i+.5)*PI/6;return [sph([61*cos(a),Y+61*sin(a),9.4],2.4),D,.7];}));},

  // Standing shards of a shattered mirror in the remains of its silver frame.
  mirrorshard:()=>{const M={c:0x9fb2de,c2:0xc9b4ef,pick:(x,y,z,n)=>(n-.45)*3+y*.01,rough:.1,metal:.55,wear:.9,vary:.2,wearR:.9,emit:.06},F={c:0x8d8a94,rough:.4,metal:.7,wear:.7,vary:.6},E={...MASON,c:0x5b5a63};
    const shard=(x0,z0,w,h,turn,lean,cutA,i)=>{const c=cos(turn),s=sin(turn);return {f:(x,y,z)=>{const u0=x-x0-lean*y,v=(z-z0)*c-u0*s,u=u0*c+(z-z0)*s;return max(abs(v)-1.7,abs(u)-w*(1-.25*y/h),y-h+u*cutA,y-h*1.04-u*cutA*1.7+w*.3,-4-y,(u*.8-y*.35)-w*.72)*.72;},lo:[x0-w-4-abs(lean)*h,-4,z0-w-4],hi:[x0+w+4+abs(lean)*h,h+w*abs(cutA)+4,z0+w+4]};};
    const list=[[0,0,19,112,.15,.05,1.1],[-25,7,13,76,-.45,-.12,-1.3],[24,5,14,86,.55,.14,1.5],[9,19,9,40,-.2,.08,-1.2],[-11,20,8,30,.5,-.1,1.4],[37,16,7,34,.9,.22,1],[-38,17,7,26,-.8,-.2,-1]];
    const curl=(x,y,z,s)=>chain(1.4,[x,y,z,3],[x+s*7,y+10,z+1,2.7],[x+s*5,y+21,z+1,2.4],[x-s*3,y+23,z+2,2],[x-s*4,y+16,z+2,1.5]);
    return S([11000,4000,900],...list.map((a,i)=>[fracture(shard(...a,i),34,44,.5,.25,1.6,i*5),M,i<3?1.05:.85]),[grit(fracture(U(3,ell([0,-1,6],[43,8,21]),ell([18,1,15],[16,6,11])),14,10,2,.5,1.3,3),.5,.2),E,1.05],
      [grit(U(1.6,curl(-20,2,-2,-1),curl(20,2,-3,1),chain(1,[-21,3,-2,3.4],[0,6,-4,3.8],[21,3,-3,3.4]),sph([0,9,-1],5)),.3),F,.75],...Array.from({length:9},(_,i)=>{const a=i*2.4,r=24+i%4*6;return [rot(box([r*cos(a),3,8+r*.5*sin(a)],[3+i%3,.8,2.4],.2),'z',.5*sin(i*3),[r*cos(a),3,8+r*.5*sin(a)]),M,.6];}));},

  // --- Abyssal Depths ---
  // One gigantic rib that climbs out of the dark and bends over the ledge.
  abyssrib:()=>{const B={c:0xc3b793,c2:0x4d4a36,pick:(x,y,z,n)=>(38-y)*.02+(n-.5)*3,rough:.62,wear:.5,vary:.7,wearR:1.4},R={...MASON,c:0x4a524d};
    const curve=[[0,-8,-26,13],[0,28,-31,11.5],[0,70,-29,10],[0,110,-17,8.6],[0,140,4,7],[0,157,28,5],[0,161,50,2.6],[0,158,62,.8]];
    const bone=disp(chain(6,...curve),(x,y,z)=>1.5*(noise(x*.11,y*.035,z*.11)-.5)+.8*abs(sin(x*.5+3*noise(x*.05,y*.04,z*.05)))-.4,2.2);
    return S([11000,4000,900],[grit(fracture(bone,22,40,.7,.55,.6,3),.35,.3),B,1.05],[grit(U(7,ell([0,2,-26],[21,15,19]),ell([4,30,-31],[14.5,8,14])),1.4,.13),B,1],
      ...[[-17,3,-8,10,2],[16,2,-10,12,4],[2,1,-4,9,6],[-13,2,-38,12,8],[15,3,-40,10,10]].map(([x,y,z,r,i])=>[grit(fracture(ell([x,y,z],[r,r*.8,r*.9]),9,9,2.2,.5,1.3,i),.5,.2),R,.9]),
      ...[[52,-31],[84,-27],[118,-13]].map(([y,z],i)=>[chain(.4,[-6,y,z+9,.5],[1,y+5,z+10.6,1.2],[6,y+13,z+9,.5]),{c:0x7dff6a,rough:.3,emit:.42},.6]));},

  // The skull of something that died down here. Its eyes still burn.
  abyssskull:()=>{const B={c:0xcabd98,c2:0x555037,pick:(x,y,z,n)=>(34-y)*.022+(n-.5)*2.8,rough:.6,wear:.55,vary:.7,wearR:1.5},H={c:0x4b4438,c2:0x8b7f62,pick:(x,y,z,n)=>sin(hypot(x*.6,y-90)*.5)*.8+n-.4,rough:.5,wear:.7,vary:.6},E={c:0x8dff5a,rough:.3,emit:.62},D={c:0x15170f,rough:.95,wear:0};
    const skin=(a,k=1)=>grit(fracture(a,34,34,.8*k,.5*k,.5,4),.9*k,.12);
    const head=cut(4,U(9,ell([0,92,-8],[44,40,42]),ell([0,58,22],[27,24,30]),ell([-25,70,14],[16,12,18]),ell([25,70,14],[16,12,18]),ell([-19,98,28],[17,8,10]),ell([19,98,28],[17,8,10])),
      ell([-18,81,37],[12.5,11,17]),ell([18,81,37],[12.5,11,17]),rot(ell([-4.6,59,52],[3.6,9,9]),'z',.3,[-4.6,59,52]),rot(ell([4.6,59,52],[3.6,9,9]),'z',-.3,[4.6,59,52]),ell([-39,64,-4],[9,10,16]),ell([39,64,-4],[9,10,16]));
    const jaw=cut(3,U(6,ell([0,14,16],[27,11,28]),cap([-28,20,4],[-34,54,-14],7,6),cap([28,20,4],[34,54,-14],7,6)),ell([0,24,8],[19,13,25]));
    const teeth=(y,dir,r,n,z0,w)=>Array.from({length:n},(_,i)=>{const a=(i-(n-1)/2)/n*2.5,x=w*sin(a),z=z0+w*cos(a),l=(i===2||i===n-3?15:8.5)*(1+.2*sin(i*7));return [cap([x,y,z],[x*.97,y+dir*l,z+1.5],r,.7),{...B,c:0xddd2ae},.65];});
    const horn=s=>disp(chain(3,[s*33,112,-14,12],[s*60,130,-24,10.5],[s*84,122,-18,8.4],[s*97,96,-2,6.2],[s*96,68,16,4],[s*86,48,28,1.2]),(x,y,z)=>.8*sin(hypot(x-s*56,y-86,z)*.1+Math.atan2(y-86,x*s-56)*13),1);
    return S([22000,8000,1700],[skin(head),B,1.15],[skin(jaw,.8),B,1.05],...teeth(42,-1,3,10,20,24),...teeth(22,1,2.7,9,14,24),[horn(1),H,1],[horn(-1),H,1],[ell([-18,81,24],[9.5,8,5]),E,.8],[ell([18,81,24],[9.5,8,5]),E,.8],[ell([0,60,34],[8,12,8]),D,1],
      [chain(.4,[-3,126,20,.7],[3,118,29,1.5],[-1,110,33,1.2],[5,104,37,.5]),E,.6],[chain(.4,[24,120,14,.6],[29,108,20,1.2],[26,102,24,.5]),E,.6]);},

  // A pillar of souls: black stone with faces pressed into it and light in the seams.
  soulspire:()=>{const R={...MASON,c:0x4d5852,c2:0x27302b,pick:(x,y,z,n)=>(n-.5)*4,rough:.6,wear:.75},G={c:0x86ff66,rough:.3,emit:.5},F={c:0xa7a588,rough:.6,wear:.6,vary:.6};
    const turn=(y,k)=>k+y*.024,body={f:(x,y,z)=>{const t=max(0,min(1,y/150)),r=27*(1-t)**.62+5*(1-t)+2.6*sin(y*.12),a=Math.atan2(x,z);return max(hypot(x,z)-r*(1+.16*sin(a*3+turn(y,0)*3)),y-150+hypot(x,z),-6-y)*.6;},lo:[-42,-6,-42],hi:[42,152,42]};
    const vein=k=>chain(1,...Array.from({length:9},(_,i)=>{const y=6+i*14,t=y/150,r=(27*(1-t)**.62+5*(1-t)+2.6*sin(y*.12))*.86,a=PI/3*2*k+.52-turn(y,0);return [r*sin(a),y,r*cos(a),i===0||i===8?.5:1.6+.5*sin(i*3)];}));
    const face=(x,y,z,r,a)=>{const s=sin(a),c=cos(a),p=(u,v,w)=>[x+u*c+w*s,y+v,z-u*s+w*c];return [cut(1.4,U(3,sph([x,y,z],r),sph(p(0,-r*.62,r*.24),r*.68)),sph(p(-r*.42,0,r*.86),r*.33),sph(p(r*.42,0,r*.86),r*.33),ell(p(0,-r*.86,r*.86),[r*.26,r*.4,r*.3])),F,.75];};
    return S([12000,4500,1000],[grit(fracture(body,17,26,2.6,.8,1.2,6),.6,.2),R,1.05],...[0,1,2].map(k=>[vein(k),G,.7]),face(0,46,23,8.4,0),face(-19,70,11,7,-.9),face(17,84,11,6.6,.9),face(4,104,14,5.6,.2),face(-23,26,18,7.4,-.7),face(22,20,20,7.8,.7),
      ...[[-34,0,10,15,40],[33,0,-6,14,34],[14,0,34,11,24],[-20,0,32,10,20]].map(([x,y,z,r,h],i)=>[grit(fracture({f:(X,Y,Z)=>max(hypot(X-x*(1+Y*.004),Z-z)-r*(1-max(0,Y)/h)-.6,-6-Y)*.75,lo:[x-r-5,-6,z-r-3],hi:[x+r+5,h+2,z+r+3]},9,13,1.8,.5,1.2,i*3),.4,.25),R,.85]));},

  // --- Central Vault ---
  // The great round door: stepped steel, locking bolts, brass wheel. Set in a square steel portal.
  vaultdoor:()=>{const T={c:0x8b929c,rough:.3,metal:.92,wear:.5,vary:.3},D={c:0x3d424b,rough:.42,metal:.88,wear:.6,vary:.4},G={c:0xd9a648,rough:.26,metal:1,wear:.5,vary:.25},Y=86;
    const disc=(r,z,h,e=.8)=>rot(cyl([0,Y,z],r,h,e),'x',PI/2,[0,Y,z]),hoop=(r,z,w,h)=>rot(ring([0,Y,z],r,r,w,h),'x',PI/2,[0,Y,z]),around=(n,f,o=0)=>Array.from({length:n},(_,i)=>{const a=(i+o)/n*2*PI;return f(cos(a),sin(a),a);});
    return S([24000,9000,1800],[cut(1,box([0,88,-6],[98,92,11],2),disc(78,-6,14,.2)),D,1.2],[box([0,86,-14],[90,86,3],.5),D,1.3],...[-1,1].flatMap(s=>[[box([s*90,88,4],[5,90,5],.9),T,1],[box([0,s>0?172:5,4],[92,5,5],.9),T,1]]),
      [cut(.8,hoop(82,5,6,4.4),disc(74,5,9,.2)),T,1],[hoop(78,9,1.5,1.4),G,.8],[disc(72,4,8,2.4),T,1.1],[cut(.8,disc(60,12,4,1.4),disc(47,18,4.6,1)),T,1],[disc(46,12,2.4,.8),D,1],[hoop(53,16,1.2,1.1),G,.75],[hoop(66,12,1.1,1),D,.75],
      ...around(16,(c,s)=>[sph([78*c,Y+78*s,10.4],2.6),T,.75]),...around(12,(c,s)=>[U(.5,cap([50*c,Y+50*s,15],[68*c,Y+68*s,15],3.6),cap([66*c,Y+66*s,15],[71*c,Y+71*s,15],4.6)),T,.8],.5),...around(12,(c,s,a)=>[rot(box([58,Y,16.4],[3.4,6,3],.7),'z',a,[0,Y,16.4]),D,.75],.5),
      [disc(17,17,5,1.4),T,.85],[disc(10,23,4,1.2),G,.75],[hoop(33,26,2.1,2.1),G,.75],...around(5,(c,s)=>[U(.8,cap([6*c,Y+6*s,24],[33*c,Y+33*s,26],2),cap([33*c,Y+33*s,26],[43*c,Y+43*s,26],2.3,2),sph([44*c,Y+44*s,26],3.4)),G,.75],.25),[sph([0,Y,28],4.4),T,.7],
      ...[-1,1].map(s=>[U(.8,cap([-90,Y+s*46,10],[-90,Y+s*46+26,10],7),cap([-90,Y+s*46-2,10],[-90,Y+s*46+28,10],4.6),box([-76,Y+s*46+13,9],[14,8,4],1.2)),T,.95]),...[-1,1].flatMap(a=>[-1,1].map(b=>[sph([a*84,Y+b*76,6],4),G,.8])));},

  // One bay of safe deposit boxes, one tile wide, under a brass cornice.
  depositwall:()=>{const T={c:0x9aa0a8,rough:.34,metal:.88,wear:.6,vary:.35,pick:(x,y,z)=>h3(floor((x+30)/12),floor((y-12)/9.4),7),c2:0x7b8088},D={c:0x343941,rough:.45,metal:.85,wear:.6,vary:.4},G={c:0xcf9d45,rough:.28,metal:1,wear:.5,vary:.3},M={c:0x4a3f3a,c2:0x7d6b5c,pick:(x,y,z,n)=>1-abs(n-.5)*22,rough:.22,wear:.3,vary:.3};
    const bx=x=>-24+x*12,by=y=>17+y*9.4,cells=[0,1,2,3,4].flatMap(x=>Array.from({length:8},(_,y)=>[bx(x),by(y),h3(x,y,3)]));
    const doors=cells.map(([x,y])=>box([x,y,12.6],[5.3,4.1,1.5],.7)),plates=cells.map(([x,y])=>box([x-1.6,y+1.4,14.3],[2.1,.8,.45],.2)),keys=cells.map(([x,y])=>rot(cyl([x+3,y-.6,14.4],1.15,.8,.25),'x',PI/2,[x+3,y-.6,14.4]));
    return S([14000,5200,700],[box([0,52,-1],[32.2,52,13],.4),D,1.2],[box([0,5,4],[32.2,6,11.4],.9),M,1],[U(0,...doors),T,.72],[U(0,...plates),G,.6],[U(0,...keys),G,.55],...[-1,1].map(s=>[box([s*30.6,51,12.4],[1.7,41,3],.6),T,.8]),
      [U(.5,box([0,95,6],[32.3,3.4,10.4],.8),box([0,101,5],[32.3,2.6,12.4],.8)),M,.95],[box([0,91,12.6],[32.3,1.1,2.8],.4),G,.75],[box([0,98.4,16.6],[32.3,.9,1.2],.3),G,.7],[box([0,11.6,14.6],[32.3,.8,1.4],.3),G,.7]);},

  // Riveted steel wall with a brass rail for the lobby, the corridors and the round vault.
  vaultwall:()=>{const T={c:0x767d87,rough:.38,metal:.88,wear:.6,vary:.4},D={c:0x363b43,rough:.45,metal:.85,wear:.6,vary:.4},G={c:0xcf9d45,rough:.28,metal:1,wear:.5,vary:.3},M={c:0x4a3f3a,c2:0x7d6b5c,pick:(x,y,z,n)=>1-abs(n-.5)*22,rough:.22,wear:.3,vary:.3};
    const rivets=[-1,1].flatMap(s=>Array.from({length:7},(_,i)=>sph([s*26,30+i*9.6,13.4],1.5)));
    return S([9000,3400,600],[box([0,52,-1],[32.2,52,12],.4),D,1.2],[U(.2,...[42,72].map(y=>box([0,y,11.6],[22,12.6,1.8],1.2))),T,.9],[box([0,57,11.6],[30,33,1],.5),T,1],[U(0,...rivets),T,.6],...[-1,1].map(s=>[box([s*31,57,12.4],[1.5,34,3],.5),T,.8]),
      [box([0,10,4],[32.2,12,11.4],.9),M,1],[box([0,23,13.6],[32.3,1.1,2.4],.4),G,.7],[U(.5,box([0,95,6],[32.3,3.4,10.4],.8),box([0,101,5],[32.3,2.6,12.4],.8)),M,.95],[box([0,91.4,12.6],[32.3,1.1,2.8],.4),G,.7],[box([0,98.4,16.6],[32.3,.9,1.2],.3),G,.7]);},

  // Low steel kerb with brass bars for the sides that face the camera.
  vaultrail:()=>{const D={c:0x3a3f47,rough:.42,metal:.86,wear:.7,vary:.4},G={c:0xcf9d45,rough:.28,metal:1,wear:.5,vary:.3};
    return S([5000,1900,450],[U(.5,box([0,3,0],[32.3,5,8],.9),box([0,9.6,0],[32.3,2,6],.6)),D,.9],[box([0,31,0],[32.3,1.7,2.8],.7),G,.7],...Array.from({length:7},(_,i)=>[U(.5,cap([-27+i*9,10,0],[-27+i*9,31,0],1.1),sph([-27+i*9,20.5,0],2)),G,.6]));},

  // A pallet of gold bars, three tiles long.
  bullion:()=>{const G={c:0xe8b23c,c2:0xf4cf6e,pick:(x,y,z,n)=>(n-.4)*3,rough:.24,metal:1,wear:.6,vary:.35},D={c:0x3a3f47,rough:.5,metal:.8,wear:.7,vary:.5};
    const bar=(x,y,z,turn,i)=>{const c=cos(turn),s=sin(turn);return {f:(X,Y,Z)=>{const u=(X-x)*c-(Z-z)*s,w=(X-x)*s+(Z-z)*c,v=Y-y,t=v*.24;return max(abs(u)-10.4+t,abs(w)-4.6+t,abs(v)-3.3)*.94;},lo:[x-12.5,y-3.4,z-12.5],hi:[x+12.5,y+3.4,z+12.5]};};
    const rows=[];for(let l=0;l<5;l++){const nx=7-l,nz=l<3?4:l<4?3:2;for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){if(l===4&&h3(i,j,9)<.35)continue;rows.push(bar((i-(nx-1)/2)*22.4,11.6+l*6.9,(j-(nz-1)/2)*10.4+(h3(i,j,l)-.5)*.8,(h3(i,j,l+5)-.5)*.1,i));}}
    return S([16000,6000,900],[U(.3,...[-18,0,18].map(z=>box([0,2.4,z],[82,2.6,3],.5)),...[-76,-38,0,38,76].map(x=>box([x,6.4,0],[6,1.4,23],.4))),D,1],[U(0,...rows),G,.85],
      ...[[-62,3.4,31,.5],[40,3.4,32,-.35],[70,3.4,30,1.2]].map((a,i)=>[bar(...a,i),G,.7]));},

  // Loose coins heaped over sacks and open cases.
  coinheap:()=>{const G={c:0xe3ac3a,c2:0xf6d47c,pick:(x,y,z,n)=>(noise(x*.6,y*.9,z*.6)-.42)*4,rough:.26,metal:1,wear:.7,vary:.5},C={c:0x8a7a5c,rough:.95,wear:.3,vary:.6},B={c:0xe0ad45,rough:.24,metal:1,wear:.6,vary:.3};
    const pile=(x,z,r,h,i)=>disp({f:(X,Y,Z)=>max((Y-h*max(0,1-hypot(X-x,Z-z)/r)**.85-1)*.55,hypot(X-x,Z-z)-r,-2-Y),lo:[x-r,-2,z-r],hi:[x+r,h+3,z+r]},(X,Y,Z)=>1.5*(h3(floor(X/3.1),floor(Y/1.7),floor(Z/3.1),i)-.5),1.6);
    const sack=(x,z,s,i)=>[U(3,ell([x,10*s,z],[11*s,11*s,10*s]),cap([x,18*s,z],[x+1,24*s,z],4*s,5.4*s)),C,.9];
    return S([12000,4500,800],[pile(0,0,44,26,1),G,.85],[pile(-30,12,24,13,2),G,.8],[pile(32,8,22,12,3),G,.8],sack(-26,-16,1.2,1),sack(24,-18,1.35,2),sack(40,-4,1,3),
      ...Array.from({length:16},(_,i)=>{const a=i*2.4,r=38+i%5*4;return [rot(cyl([r*cos(a),1.6,r*sin(a)*.8+6],3,.6,.25),'x',.4*sin(i*5),[r*cos(a),1.6,r*sin(a)*.8+6]),B,.5];}));},

  // Brass standard lamp with a milk glass globe.
  vaultlamp:()=>{const G={c:0xc99640,rough:.28,metal:1,wear:.55,vary:.3},D={c:0x343941,rough:.45,metal:.85,wear:.6,vary:.4};
    return S([4200,1600,400],[U(.6,cyl([0,2,0],9,2.4,.8),cyl([0,6,0],6,2.4,.8)),D,.7],[U(.8,cap([0,8,0],[0,50,0],1.7,1.3),sph([0,14,0],3),sph([0,33,0],2.4),cyl([0,51,0],4.6,1.4,.5)),G,.6],[sph([0,59.6,0],7.6),{c:0xffe2ae,rough:.25,wear:0,vary:.05,emit:.62},.7],[U(.4,ring([0,59.6,0],7.9,7.9,.6,.8),cyl([0,67.6,0],2.6,1,.3),sph([0,70,0],1.5)),G,.5]);}
};
