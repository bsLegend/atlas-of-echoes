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
      [grit(U(1.6,curl(-20,2,-2,-1),curl(20,2,-3,1),chain(1,[-21,3,-2,3.4],[0,6,-4,3.8],[21,3,-3,3.4]),sph([0,9,-1],5)),.3),F,.75],...Array.from({length:9},(_,i)=>{const a=i*2.4,r=24+i%4*6;return [rot(box([r*cos(a),3,8+r*.5*sin(a)],[3+i%3,.8,2.4],.2),'z',.5*sin(i*3),[r*cos(a),3,8+r*.5*sin(a)]),M,.6];}));}
};
