import {sph,ell,cap,box,ring,cyl,U,cut,I,shell,disp,rot,chain,noise,fbm} from './sdf.mjs';
const {sin,cos,atan2,hypot,abs,PI,max}=Math;
export const LR=[[1,'L'],[-1,'R']];
export const fur=(a,amp=1)=>disp(a,(x,y,z)=>-amp*(1-abs(2*noise(x*1.5,y*.42,z*1.5)-1))**2*1.1-amp*.5*noise(x*3,y*.9,z*3)+amp*.6,amp*1.6);
export const folds=(a,n,amp,cx=0,cz=0)=>disp(a,(x,y,z)=>amp*sin(atan2(x-cx,z-cz)*n+y*.09+2*noise(x*.2,y*.12,z*.2)),amp);
export const wrinkle=(a,amp)=>disp(a,(x,y,z)=>amp*sin(y*1.5+3*noise(x*.4,y*.2,z*.4)*3),amp);
export const STEEL={c:0x5b5f6b,rough:.42,metal:.9,wear:.75,vary:.5}, DARK={c:0x2c2d35,rough:.5,metal:.85,wear:.8,vary:.5};
export const GOLD={c:0xb98a3e,rough:.34,metal:1,wear:.7,vary:.35}, LEATHER={c:0x4b2f20,rough:.72,wear:.45,vary:.6};
export const IRON={c:0x4a4744,rough:.62,metal:.75,wear:.7,vary:.8,c2:0x6e3f22,pick:(x,y,z,n)=>(n-.52)*5,metal2:.2};
export const BONE={c:0xcfbf9c,rough:.68,wear:.35,vary:.55,c2:0x7a6748,pick:(x,y,z,n)=>(n-.5)*4};
export const horn=(pts)=>disp(chain(1,...pts),(x,y,z)=>.13*sin(hypot(x,y-50)*4.2),.2);

