import { heroSculpt } from './heroSculpt';
import type { Point } from './monsterSculpt';
import { emission } from './monsterModels';

const sides=[-1,1];
const steel=0x9ca6b1, pewter=0x636675, ivory=0xded7c7, gold=0xe0b66a, brass=0x99704b;
const silver=0xd6e2eb, black=0x16121c, leather=0x55352c, velvet=0x42295c, braid=0xab729e;
export const plateMetals=[steel,pewter,ivory,brass];

export function makeMantledHero(id:string) {
  const templar=id==='druid', witch=id==='witch', duelist=id==='elementalist';
  const cloth=witch?velvet:templar?0x982639:0x792f2d;
  const metal=templar?ivory:steel, trim=templar?gold:witch?braid:silver;
  const width=witch?6:templar?9:8;
  const {joint,parts,sweep,panel,flow,seam,stud,surface}=heroSculpt();
  const samples=(n:number,point:(t:number)=>Point)=>Array.from({length:n+1},(_,i)=>point(i/n));
  function sun(x:number,y:number,z:number,r:number) {
    for(let i=0;i<8;i++) {
      const a=i*Math.PI/4, dx=Math.sin(a),dy=Math.cos(a);
      const ray=(v:number,u:number):Point=>[x+r*(dx*v+dy*u),y+r*(dy*v-dx*u),z];
      panel(gold,[ray(.18,-.15),ray(i%2 ? .69:i===4?1.32:1,0),ray(.18,.15)],r*.09);
    }
    stud(brass,x,y,z,r*.38,r*.16);
    stud(gold,x,y,z+r*.1,r*.31,r*.18);
  }

  // Cuirass or fitted bodice with a raised center seam.
  flow(witch?0x613766:metal,[[0,24,0,width*.83,4.6],[0,29,0,width*.78,4.9],
    [0,36,0,width,6],[0,39,0,width,5],[0,41,0,4,3.8],[0,44,0,3]],true);
  seam(trim,.22,[0,27,5],[0,36,6.1],[0,40,4.8]);
  for(const s of sides) {
    for(let j=0;j<2;j++) {
      const y=29+j*1.1;
      seam(witch?braid:j?trim:pewter,.28,[0,y,5.1],[s*width*.58,y+1,3.98],[s*width*.87,y+3,1]);
    }
    if(!witch) for(let j=0;j<3;j++) stud(trim,s*(3+j),38-j,5.3-j*.17,.32);
  }
  if(templar) sun(0,34.45,6.36,4.18);
  for(let i=0;i<3;i++) {
    const y=(witch?38:40)+i*1.1, r=width+2-i*1.42;
    const cowl=(t:number):Point=>[r*Math.sin(t),y-2.1*Math.cos(t),(duelist?7:6.2)*Math.cos(t)];
    seam(templar?i===0?gold:pewter:cloth,1.14,...samples(32,t=>cowl(t*Math.PI*2)));
    if(i===0) seam(witch?braid:templar?gold:0xb05743,.22,...samples(32,t=>{
      const [x,y,z]=cowl(t*Math.PI*2);
      return [x,y-.78,z*1.14];
    }));
  }
  if(witch) {
    stud(brass,0,37,7,2.25,.78);
    stud(gold,0,37,7.6,1.65,.43);
    stud(velvet,0,37,8,1,.6);
  }

  joint('waist',[0,25,0]);
  flow(leather,[[0,22,0,width*.86,5],[0,26,0,width*.85,5.3],[0,28,0,width*.8,5.1]],true);
  for(const y of [25,27.5]) sweep(brass,[[0,y,0,width*.89,5.6],[0,y+.42,0,width*.89,5.6]],26,true);
  stud(brass,0,26.3,5.6,1.95,.74);
  stud(gold,0,26.3,6.21,1.13,.53);
  if(witch||duelist) {
    const skirt=(u:number,t:number):Point=>{
      const a=Math.PI*u, fold=(.23+t)*Math.cos(12*a+t);
      return [Math.sin(a)*(width*.92+t*7+fold+(witch?2.1:0)*Math.sin(t*3.14)),25-t*(witch?23:7)+t*t*.6*Math.sin(7*a),
        Math.cos(a)*(5.2+t*(witch?7:3)+fold+(witch?2:0)*Math.sin(t*3.14))-t];
    };
    surface(witch?0x322341:pewter,96,20,skirt);
    seam(witch?velvet:steel,.32,...samples(96,t=>skirt(t*2-1,1)));
  }
  if(!duelist) {
    const stole=(u:number,t:number):Point=>[u*(3.25+.62*t),25-(witch?19:17)*t+(witch?3*Math.abs(u):0)*t,
      5.83+t*6+(witch?2.4:0)*Math.sin(t*3.14)+.34*Math.cos(u*6)];
    surface(witch?0x63355e:cloth,24,16,stole);
    for(const s of sides) seam(trim,.24,stole(s,0),stole(s,1),stole(0,1));
    stud(gold,0,23,7,.64);
    panel(templar?ivory:braid,[[0,23,7],[-.81,20,8],[0,18,8.5],[.81,20,8]]);
  }
  for(const s of sides) {
    if(witch) {
      seam(brass,.23,[0,26,6],[s*5,23,5],[s*7,24,0]);
      seam(brass,.23,[s*3,25,5],[s*6,18,5],[s*8,21,0]);
    } else {
      const tasset=(u:number,t:number):Point=>[s*(5+3*t+u*(2.5+t)),25-6*t+u,4.2+3*t-2*u-1.6*u*u];
      surface(metal,18,10,tasset);
      seam(trim,.35,tasset(-1,0),...samples(10,t=>tasset(2*t-1,1)),tasset(1,0));
    }
  }
  if(witch) {
    sweep(leather,[[-7,19,3,2.55,1.7],[-6,25,3,2.6,1.7]],12,true);
    panel(brass,[[-9,25,4.6],[-4,25,4.6],[-7,21,5]]);
    stud(gold,-7,22,5,.51);
  }
  if(duelist) {
    for(let i=0;i<3;i++) for(let j=-4;j<=4;j++) {
      const x=j*1.14+(i%2)*.55, y=19+i*1.1, z=7.6-.046*x*x;
      seam(i%2?steel:pewter,.16,[x-.56,y,z],[x,y-.78,z+.09],[x+.56,y,z]);
    }
    sweep(leather,[[5,26,0,1.48],[19,12,-13,1.07]],12);
    sweep(brass,[[19,12,-13,1.14],[21,10,-15,0]]);
  }

  joint('cape',[0,40,-4]);
  const cape=(u:number,t:number):Point=>{
    const rag=witch?3*Math.abs(Math.sin(13*u)):duelist ? .8*Math.sin(17*u):0;
    return [u*(width+6*t)+(witch?6:duelist?4:1)*t*t,40-t*(witch?28:32)+t*t*(3*u*u+rag),
      -6.5-6.5*t+3.6*u*u+(.56+t)*Math.cos(12*u+2*t)-2*Math.sin(Math.PI*t)];
  };
  surface(cloth,56,24,cape);
  const border=witch?0x754580:templar?gold:0xb06548;
  for(const s of sides) seam(border,.29,...samples(20,t=>cape(s*.96,t)));
  seam(border,.26,...samples(56,t=>cape(2*t-1,.97)));
  if(witch) for(const s of sides) {
    seam(brass,.24,...samples(16,t=>cape(s*.68*(1-t),.12+.23*Math.sin(t*1.57))));
  }

  joint('head',[0,41,0]);
  if(witch) {
    // The hood arches over the brow and sweeps back into a bent peak.
    flow(velvet,[[0,40,-1,6.8,5.8],[0,44,0,6.3,6.2],[0,50,0,5.46,6.7],
      [0,54,-1,4,5.4],[0,56,-4,2.65,4],[0,56,-8,1.25,2],[0,54,-11,0]],true);
    stud(black,0,46.6,4.96,5.3,2.57);
    for(const s of sides) seam(braid,.32,[0,53,5.41],[s*3.6,50,6.54],[s*5.25,46,5.55],[s*4,42,5.5],[0,40,6.6]);
  } else {
    flow(metal,[[0,43,0,4.4,4.7],[0,49,0,5,5.6],[0,52,0,4.2,4.6],[0,54,0,2,2.7],[0,54.55,0,0]],true);
    seam(trim,.44,[0,49,5.9],[0,53,3.8],[0,54.7,0],[0,53,-3.8],[0,48,-5.7]);
    sweep(templar?gold:pewter,[[0,48.5,0,5.18,5.88],[0,49.5,0,5.15,5.87]],32,true);
  }
  if(templar) {
    seam(gold,.57,...samples(48,t=>[7.85*Math.sin(6.283*t),50+7.85*Math.cos(6.283*t),-4.7]));
    for(let i=-2;i<=2;i++) {
      const a=i*Math.PI/4;
      sweep(gold,[[8*Math.sin(a),50+8*Math.cos(a),-4.7,1],[11.74*Math.sin(a),50+11.74*Math.cos(a),-4.7,0]]);
    }
    for(const s of sides) {
      panel(ivory,[[0,41,6],[s*4.45,44,3.8],[s*4.76,48.6,3],[0,47,6.6]]);
      seam(black,.58,[0,47.6,6.16],[s*2.7,48,5.34],[s*4.7,48.5,2.7]);
      seam(gold,.34,[0,41,6],[s*4.45,44,4],[s*4.75,49,3],[0,54.6,0]);
      seam(gold,.28,[s*2,49,5.5],[s*1.7,52,4.51],[0,54.6,0]);
    }
    seam(gold,.48,[0,41,6],[0,47,6.82],[0,50,5.64]);
  } else {
    const z=witch?8.23:6.16, y=witch?46.5:46.8;
    const skin=witch?0xf0b395:0xc38b6c;
    flow(skin,[[0,y-4,z-1.2,1.21,1],[0,y-2.7,z-2,2.7,1.94],[0,y,z-2.5,3.63,2.65],[0,y+2,z-3,3.32,2.72]],true);
    for(const s of sides) {
      seam(black,.21,[s*.68,y+.3,z+.14],[s*1.5,y+.52,z],[s*2.58,y+.74,z-.57]);
      stud(black,s*1.45,y+.23,z,.32,.18);
      if(duelist) panel(steel,[[s*4.86,49,3],[s*2.9,48,5],[s*3,43,4],[s*4.4,44,2]]);
    }
    flow(skin,[[0,y-1.28,z,.51],[0,y-.92,z+.21,.56],[0,y+.7,z,.17]],true);
    seam(0x74393a,.16,[-1,y-2,z-.18],[0,y-2.14,z],[1,y-2,z-.18]);
  }

  for(const s of sides) {
    const hip=s*(witch?2.4:4), foot=s*(witch?4:duelist?12:9), knee=(hip+foot)*.5+s*(witch ? .12:1.6);
    const f=s*(duelist?3:witch ? .5:1.6), k=f+(witch?1.6:3.3), w=witch?1.84:3.26;
    joint('leg',[hip,23,0],s);
    flow(witch?0x322341:0x39272a,[[knee,12,k,w*.8],[knee,15,k,w],[hip,23,0,w*1.21],[hip,26,0,w]],true);
    joint('shin',[knee,13,k],s);
    flow(templar?ivory:leather,[[foot,3,f,w*.7],[foot,6,f,w*.78],[knee,11,k,w],[knee,14,k,w*.86]],true);
    for(let i=0;i<(duelist?5:2);i++) {
      const t=i*.18, x=foot+(knee-foot)*t,z=f+(k-f)*t,r=w*(.82+.42*t);
      sweep(templar?gold:i%2?0x80523c:black,[[x,4+i*1.65,z,r],[x,4.87+i*1.65,z,r+.09]],18,true);
    }
    if(!witch) {
      stud(pewter,knee,13,k+2,3.54,2);
      stud(templar?gold:steel,knee,13,k+3,3.08,1.37);
    }
    joint('boot',[foot,4,f],s);
    const toe=foot+s*.95;
    if(witch) {
      flow(leather,[[toe,0,f+2,2,4.55],[toe,1.51,f+2,2.1,4.63],[foot,4,f,1.5,2]],true);
    } else {
      sweep(black,[[toe,0,f+1,w*.89,w*1.47],[toe,.8,f+1,w*.93,w*1.52]],24,true);
    }
    flow(templar?metal:leather,[[toe,.79,f+1,w*.92,w*1.52],[toe,2,f+1,w*.9,w*1.45],
      [foot+s*.55,3.54,f+.5,w*.77,w*1.1],[foot,5,f,w*.68,w*.78]],true);

    const x=(width+1)*s, elbow:Point=[x+s*3.4,31,2];
    const hand:Point=witch?[s*17,31,11]:templar&&s>0?[15,28,12]:[s*17,25,9];
    const [a,b,c]=hand;
    joint('arm',[x,39,0],s);
    flow(witch?cloth:leather,[[x,40,0,3.22],[x+s*2,35,1,3.35],[...elbow,2.52]]);
    if(witch) {
      flow(cloth,[[x+s,36,1,3.13],[x,39,0,3.55],[x,41.7,0,0]],true);
    } else for(let j=0;j<3;j++) {
      const r=4+j*.61,u=x+s*(3-j),y=33+j*2;
      flow(metal,[[u,y,0,r,r],[u,y+1,0,r,r],[x+s,y+3.8,0,r*.78],[x,y+5.25,0,0]],true);
      sweep(trim,[[u,y,0,r+.12],[u,y+.65,0,r+.17]],26,true);
      if(j===2) seam(trim,.37,[x-s*2,y,4.45],[x-s*2,y+4,2.36],[x-s*2,y+4,-2.36],[x-s*2,y,-4.45]);
    }
    joint('forearm',elbow,s);
    const fore=(t:number):Point=>elbow.map((v,i)=>v+(hand[i]-v)*t) as Point;
    flow(witch?cloth:metal,[[...elbow,2.58],[...fore(.24),3.12],[...fore(.8),2.23],[...hand,1.7]]);
    if(witch) {
      const bell=(u:number,t:number):Point=>{
        const [x,y,z]=fore(t*.67);
        return [x+(3+t)*Math.sin(u*Math.PI),y-4*t*t+(3+4*t*t)*Math.cos(u*Math.PI),z];
      };
      surface(cloth,32,12,bell);
      seam(braid,.27,...samples(32,t=>bell(2*t-1,1)));
      const [u,v,q]=fore(.68);
      surface(black,28,8,(p,t)=>[u+3.8*t*Math.sin(p*Math.PI),v-4+6.84*t*Math.cos(p*Math.PI),q]);
    }
    for(const t of [.14,.74,.83]) sweep(t===.74?leather:trim,[[...fore(t),3.48-t*1.21],[...fore(t+.07),3.45-t*1.21]],18);

    joint('grip',hand,s);
    const glove=witch?0xe1a48e:duelist?leather:pewter;
    stud(glove,a,b,c,2.03);
    for(let i=-1.5;i<2;i++) seam(glove,.49,[a+s*1.6,b+i,c],[a+s,b+i,c+1.54],[a-s,b+i,c+1.62]);
    seam(glove,.65,[a-s*1.5,b+1,c],[a-s*1.72,b+1,c+1.24],[a,b+.74,c+1.72]);

    if(witch&&s<0) {
      // Cursed focus, bronze claws and suspended censer.
      flow(leather,[[a+4,5,c,.67],[a,b,c,.9],[a-2,46,c,1.13]]);
      for(let j=0;j<5;j++) sweep(brass,[[a-1.6,40+j*1.26,c,1.31],[a-1.8,40.65+j*1.26,c,1.41]]);
      for(const d of sides) flow(brass,[[a-2,45,c,1.45],[a-2+d*4,48,c,.93],[a-2+d*4.4,51,c,.56],[a-2+d*3,54,c,0]]);
      stud(emission+0x8127ca,a-2,50,c,3.18);
      stud(emission+0xffbcff,a-2.8,51,c+2.81,1.05,.56);
      flow(0x8c36ab,[[a-2,52,c,2],[a,55,c,1.52],[a-1,57,c,1],[a+3,60,c,0]]);
      for(const d of sides) seam(brass,.23,[a,b,c],[a-3+d,25,c],[a-3+d*2,18,c]);
      flow(brass,[[a-3,10,c,.82],[a-3,12,c,1.75],[a-3,15,c,3.83],[a-3,18,c,2],[a-3,19,c,.73]],true);
      sweep(braid,[[a-3,14,c,3.89],[a-3,15.46,c,3.94]],24,true);
    } else if(witch) {
      // Book covers, curved page blocks, gilt page edges and ink.
      for(const d of sides) {
        const page=(t:number,v:number,h:number):Point=>[a+d*t*6.9,b+1.52+2*t+.63*Math.sin(t*3.14)+h-v*.26,c+v];
        for(const v of [-5,5]) seam(gold,.23,page(0,v,0),page(.5,v,0),page(1,v,0));
        surface(leather,14,10,(u,t)=>page(t,u*5,0));
        surface(0xffdf9f,14,10,(u,t)=>page(t,u*4.82,1.24));
        for(const v of [-4.82,4.82]) surface(0xd0a367,12,2,(u,t)=>page((u+1)*.5,v,t*1.24));
        surface(0xe4c589,8,2,(u,t)=>page(1,u*4.82,t*1.24));
        for(let i=-3;i<=3;i++) seam(brass,.1,page(.15,i,1.32),page(.5,i,1.32),page(i%2 ? .83:.68,i,1.32));
      }
    } else if(templar&&s>0) {
      const face=(u:number,t:number,h=0):Point=>[a+3+u*(9-1.4*t),b+15-30*t+2*u*u-5*t**5*(1-Math.abs(u)),
        c+6-4*u-3*u*u+h];
      for(const h of [-1.6,0]) surface(h?pewter:ivory,30,22,(u,t)=>face(u,t,h));
      for(const d of sides) {
        surface(brass,24,2,(u,t)=>face(d,(u+1)/2,-1.6*t));
        surface(brass,24,2,(u,t)=>face(u,(d+1)/2,-1.6*t));
        seam(gold,.89,...samples(24,t=>face(d,t)));
        seam(gold,.89,...samples(24,t=>face(2*t-1,(d+1)/2)));
      }
      seam(leather,.95,[a,b+4,c+6],[a,b+2,c],[a,b-2,c],[a,b-4,c+6]);
      // Lay the sunburst along the shield's convex face.
      const grip=parts[parts.length-1], start=grip.xyz.length;
      sun(a+3,b+2,c+6.45,11);
      for(let i=start;i<grip.xyz.length;i+=3) {
        const u=(grip.xyz[i]-3)/8.4;
        grip.xyz[i+2]-=4*u+3*u*u;
      }
    } else {
      const blade=(v:number,u=0,h=0):Point=>[a+s*(.73*v-.56*u),b+.56*v+.83*u,c+.39*v+h];
      sweep(leather,[[...blade(-6),.84],[...blade(5),.95]],16);
      stud(gold,...blade(-6),1.33);
      if(templar) {
        sweep(pewter,[[...blade(3),1.1],[...blade(14),1.3]],16);
        const [x,y,z]=blade(16);
        stud(gold,x,y,z,4.61);
        stud(emission+0xe58723,x,y,z,4.24,4.91);
        for(let i=0;i<8;i++) stud(gold,x+2.56*Math.cos(i*.785),y+2.56*Math.sin(i*.785),z+3.85,.56);
        for(let i=0;i<10;i++) {
          const a=i*.6283;
          sweep(gold,[[x+4*Math.sin(a),y+4*Math.cos(a),z,1.23],[x+7*Math.sin(a),y+7*Math.cos(a),z,0]]);
        }
        for(const d of sides) sweep(gold,[[x,y,z+4*d,1.41],[x,y,z+7*d,0]]);
      } else {
        for(const d of sides) {
          seam(gold,.61,blade(4),blade(4.5,2*d),blade(3.84,4*d));
          stud(brass,...blade(3.84,4*d),.78);
          for(const h of sides) {
            surface(d*h>0?silver:steel,2,12,(u,t)=>blade(4+t*20,d*(1+u)*.5*(1.55-.55*t),h*.51*(1-u)*.5));
            panel(silver,[blade(24,d),blade(24,0,h*.51),blade(29)],.08);
          }
        }
      }
    }
  }
  return parts;
}
