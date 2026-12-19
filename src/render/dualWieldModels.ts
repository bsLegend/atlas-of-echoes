import { sculpt, type Point } from './monsterSculpt';
import { emission } from './monsterModels';
import { curve, type Ring } from './heroCurve';

const sides=[-1,1];
const dark=0x171420, leather=0x53372f, skin=0xd6997a, steel=0x59535a, trim=0xb3a59b;
const violet=0x504973, lavender=0x9993c4, silk=0x32284c, midnight=0x242239;
const fire=emission+0xff4512, light=emission+0x9e44ff, glint=emission+0xffbcff;

// Model coordinates are also the rest pose for the articulated rig.
export function makeDualWielder(id:'assassin'|'berserker') {
  const heavy=id==='berserker';
  const metal=heavy?steel:violet, edge=heavy?trim:lavender;
  const suit=heavy?0x43332f:midnight, strap=heavy?leather:0x372c43;
  const {joint,parts,sweep,panel}=sculpt(true);
  const flow=(color:number,rings:Ring[],flat=false)=>sweep(color,curve(rings),flat?28:12,flat);
  const seam=(color:number,r:number,...points:Point[])=>{
    const path:Ring[]=points.map(p=>[...p,r]);
    sweep(color,points.length>8?path:curve(path,3),r<.4?7:10);
  };
  function stud(c:number,x:number,y:number,z:number,r:number,d=r) {
    sweep(c,curve([[x,y-r,z,0],[x,y-r*.68,z,r*.78,d*.78],[x,y,z,r,d],[x,y+r*.68,z,r*.78,d*.78],[x,y+r,z,0]],2),14,true);
  }
  // Loft a gridded surface with shared normals. u runs across, t down.
  function surface(color:number,cols:number,rows:number,point:(u:number,t:number)=>Point) {
    const part=parts[parts.length-1], [x,y,z]=part.pivot;
    for(let i=0;i<=rows;i++) for(let j=0;j<=cols;j++) {
      const [a,b,c]=point(j*2/cols-1,i/rows);
      const k=part.colors.length;
      part.xyz.push(a-x,b-y,c-z);
      part.colors.push(color);
      if(i&&j) part.indices.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1);
    }
  }
  function shield(x:number,y:number,z:number,w:number,h:number,c=metal) {
    for(let i=0;i<3;i++) {
      const a=w*(1-.12*i), b=h*(1-.115*i), q=z+i*.22;
      panel([dark,edge,c][i],[[x,y+b,q],[x-a,y+b*.51,q],[x-a*.9,y-b*.47,q],
        [x,y-b,q+.2],[x+a*.9,y-b*.47,q],[x+a,y+b*.51,q]],i===2?.95:.48);
    }
  }
  function ember(x:number,y:number,z:number,r:number) {
    for(const s of sides) {
      flow(fire,[[x,y-r,z,.04],[x+s*r*.47,y,z+.25,r*.19],[x,y+r,z,.04]]);
      seam(0xb24b2b,.19,[x+s*r,y+r*.52,z],[x+s*r*.72,y,z],[x+s*r,y-r*.42,z]);
    }
    stud(emission+0xff9a34,x,y,z+.28,r*.31);
  }

  // Ribcage, overlapping abdominal plates and crossed harness.
  const lean=heavy?1:5, chest=heavy?10.6:8;
  flow(suit,[[0,24,0,6,4],[0,30,lean*.36,chest*.72,5],[0,37,lean,chest,6],
    [0,41,lean,chest*.82,4.7],[0,43,lean,4.6,4],[0,46,lean,3.8,3.6]],true);
  for(let j=0;j<3;j++) {
    const y=27+j*2.35,w=chest*(.72+j*.066),q=lean*(.2+j*.21);
    sweep(heavy?0x51474a:0x393655,[[0,y,q,w,5.25],[0,y+2.25,q+.3,w+.6,5.68]],32,true);
    sweep(dark,[[0,y,q,w+.1,5.45],[0,y+.42,q,w+.15,5.52]],32,true);
  }
  for(const s of sides) {
    const x=s*chest;
    flow(heavy?0x695853:0x494564,[[x*.42,33,lean+3,1],[x*.45,35,lean+3,4.7,3.18],
      [x*.48,39,lean+2.7,chest*.52,3.46],[x*.5,41,lean+1,3,2],[x*.45,42,lean,0]],true);
    if(!heavy) {
      const chestPlate=(u:number,t:number):Point=>[s*(3.57+u*2.14+1.5*t),
        32.6+4.42*t+1.34*u,lean+6.47-.88*u*u-.62*t];
      surface(metal,12,8,chestPlate);
      seam(0x736a94,.18,chestPlate(-1,0),chestPlate(0,0),chestPlate(1,0),chestPlate(1,1));
    }
    if(heavy) {
      ember(x*.47,36.8,lean+6.6,1.52);
      for(let j=0;j<3;j++) stud(fire,x*.47+s*(j-1)*1.02,38.3+j*.58,lean+6.2,.3);
    }
    for(const back of sides) {
      const harness=(u:number,t:number):Point=>[
        s*(chest*(.84-1.54*t)+u*1.04),41-12*t+u*1.12,
        lean*(1-t*.65)+back*(4.04+4.32*Math.sin(Math.PI*t)+s*.24)];
      surface(heavy?0x664c41:0x38334c,6,24,harness);
      for(const d of sides) seam(heavy?0x947769:0x686184,.16,...Array.from({length:10},(_,i)=>harness(d,i/9)));
    }
  }
  if(!heavy) {
    for(let j=0;j<3;j++) for(const s of sides) seam(j===1?0x473b60:silk,.86,
      [s*7,42+j*.7,lean-1],[s*6,39+j,lean+4],[0,36+j,lean+7.7]);
  } else {
    flow(0x342724,[[0,40,1,6.8,5.7],[0,42,1,7.5,6.4],[0,44,1,6,5.6]],true);
  }

  joint('waist',[0,25,0]);
  flow(suit,[[0,19,0,5,4],[0,23,0,8,5],[0,27,0,7,5]],true);
  for(let i=0;i<3;i++) {
    const y=24.3+i*1.16;
    sweep(strap,[[0,y,0,8.35,6.05],[0,y+.91,0,8.53,6.2]],32,true);
    sweep(heavy?0x90614b:0x665469,[[0,y+.91,0,8.53,6.2],[0,y+1.11,0,8.55,6.22]],32,true);
  }
  for(const s of sides) {
    const skirt=(u:number,t:number):Point=>[s*(5.2+2*u+(3+1.1*u)*t),25-(6.6+u*1.37)*t,4.65-u*1.6+t*(1.9+.7*Math.cos(u*2))];
    surface(heavy?0x574039:0x35314d,16,12,skirt);
    seam(edge,.18,skirt(-1,0),skirt(-1,1),skirt(0,1),skirt(1,1),skirt(1,0));
    if(heavy) {
      for(const u of [-.7,.7]) stud(trim,...skirt(u,.79),.31);
    } else {
      flow(strap,[[s*9,21,1,1.1],[s*8.6,24,1,1.72],[s*7.9,27,1,1.42]]);
      seam(edge,.28,[s*7,26,2],[s*8.66,25.5,2.7],[s*10,25,1.8]);
      stud(edge,s*8.5,24.5,2.7,.36);
    }
    if(heavy||s>0) surface(heavy?0x85352a:silk,36,22,(u,t)=>{
      const end=(heavy?9:10)+4.2*Math.abs(u)+.93*Math.sin(10*u);
      return [u*(heavy?4.56:3.64)*(1-.14*t),25-(25-end)*t,
        s*(5.82+2.27*t+(.24+.54*t)*Math.cos(10*u+2*t))];
    });
  }
  shield(0,26,6.5,heavy?5:3,heavy?4.54:2.27);
  if(heavy) ember(0,26,8.06,2.12);
  else stud(0x30293e,0,26,7.85,1.07,.42);

  // The head and neck turn independently from the chest.
  joint('head',[0,41,lean]);
  if(heavy) {
    flow(steel,[[0,41,2,3.2,3.72],[0,44,2,4.93,5],[0,50,2,5.39,5.33],
      [0,53,2,4.36,4.62],[0,55.6,2,0]],true);
    for(const s of sides) {
      flow(0xcea47d,[[s*4,50,2,1.94],[s*7,51,2,1.8],[s*9,52.62,2,1.38],
        [s*8.6,56,2,1.06],[s*6.4,60,2,0]]);
      for(let j=0;j<3;j++) sweep(j===1?trim:0x393032,[[s*(4+j*.48),50+j*.12,2,2.36],[s*(4.48+j*.48),50.12+j*.12,2,2.32]],20);
      // Recessed eye, raised brow and fluted steel cheek.
      surface(0x665e60,18,16,(u,t)=>{
        const f=(u+1)*.5;
        return [s*(.22+f*(4.65-t*.73)),47+2*f-(6.3-1.2*f)*t,7.97-2.95*f*f-.75*t+.13*Math.cos(f*18)];
      });
      for(let j=1;j<=3;j++) seam(0x272127,.18,[s*j,47+j*.21,8.11-j*j*.14],[s*j*.89,41+j*.69,7.44-j*j*.14]);
      flow(0x120e15,[[s*.34,47.5,8,0],[s*2.21,48.33,7.72,1.2],[s*4.92,50.2,5.51,0]]);
      flow(fire,[[s*.66,47.22,8.64,0],[s*2.5,48.31,8.72,.57],[s*4.48,49.8,6.56,0]]);
      seam(trim,.32,[0,48.42,8.55],[s*2.84,49.88,7.74],[s*5.12,51,4.11]);
      seam(0x302b31,.23,[s*3.67,50,6.4],[s*3.11,53.42,4.2],[s*2,54.64,1],[s*3.2,52,-2],[s*3.2,45,-2.14]);
    }
    flow(trim,[[0,40.5,7.55,0],[0,48,8.22,.69],[0,53,6.41,.7],[0,55.66,2,.56],[0,53,-2,.42],[0,46,-3,0]]);
  } else {
    // One deep cowl with an arched opening, dark face wrap and a centre seam.
    flow(silk,[[0,39,5,5.6,4.3],[0,44,6,6.71,6.62],[0,49,6,5.98,6.68],
      [0,52.4,5.26,4.66,6.55],[0,54,4.64,2.81,4.32],[0,54.94,3.6,0]],true);
    for(let i=0;i<3;i++) {
      const y=40+i*1.64;
      seam(i===1?0x433456:silk,.86,[-6.3,y+1.6,5],[-5.34,y,1],[0,y-1.15,-1.34],[5.34,y,1],[6.3,y+1.6,5]);
    }
    flow(0x100e20,[[0,39,11,0],[0,42,11,3.64,2.65],[0,46,10.66,5.17,3.76],
      [0,50,11,3.26,2.72],[0,51.25,11,0]],true);
    for(const s of sides) {
      const lip:Point[]=[[0,51.77,13.43],[s*3.31,50,13.25],[s*5.42,46,11.72],[s*4.47,42,11.76],[0,38.61,11]];
      seam(0x251d3a,.7,...lip);
      seam(0x645478,.21,...lip.map(([a,b,c]):Point=>[a,b,c+.62]));
      flow(light,[[s*.72,45.68,14.48,.05],[s*1.94,46.21,14.32,.56],[s*3.34,47,13.46,0]]);
      seam(glint,.19,[s*1.15,45.94,14.86],[s*1.9,46.31,14.85],[s*2.61,46.62,14.46]);
      panel(0x1b152d,[[0,45,14.82],[s*4.14,44.86,13],[s*3,41.58,12.67],[0,39.86,12.57]],.39);
    }
    seam(0x574665,.17,[0,51.8,13.55],[0,53.42,10.21],[0,54.92,4.12],[0,54,1.3]);
    joint('cape',[0,41,1]);
    surface(silk,64,36,(u,t)=>{
      const bottom=9.6+6.6*u*u+1.14*Math.sin(10*u+.4)+.67*Math.sin(17*u);
      const fold=Math.cos(9*u+3*t)+.47*Math.sin(15*u+t);
      return [u*(6.55+4.7*t)-5.33*t*t,43-(43-bottom)*t,
        -.6-13*t-4*Math.sin(Math.PI*t)+3.6*u*u+fold*(.5+t)];
    });
  }

  for(const s of sides) {
    const hip=s*(heavy?5:4.15), knee=s*(heavy?10:11.5), foot=s*(heavy?12.3:14);
    const f=s*(heavy?1.84:4.25), k=f+(heavy?2.36:5.25), w=heavy?3.9:2.92;
    joint('leg',[hip,23,0],s);
    flow(suit,[[knee,12,k,w*.78],[knee,15,k,w*.98],[hip*.42+knee*.58,18,k*.63,w*1.22],
      [hip,23,0,w*1.29],[hip,25,0,w]],true);
    for(let i=0;i<2;i++) {
      const t=i*.16;
      sweep(strap,[[knee,14+i*1.6,k,w*1.04],[knee+(hip-knee)*t,15+i*1.6,k*(1-t),w*1.09]],20,true);
    }
    joint('shin',[knee,13,k],s);
    flow(strap,[[foot,3.2,f,w*.66],[foot,5,f,w*.69],[knee,10,k,w*.96],[knee,14,k,w*.84]],true);
    for(let i=0;i<3;i++) {
      const t=i*.31,x=foot+(knee-foot)*t,z=f+(k-f)*t,r=w*(.81+t*.36);
      sweep(i===0?metal:strap,[[x,4+i*2.35,z,r],[x,4.96+i*2.35,z,r+.1]],22,true);
    }
    const guard=(u:number,t:number):Point=>[knee+(foot-knee)*t+u*w*(.83-.31*t),13-8.42*t,
      k+(f-k)*t+w*(1.38-.5*u*u-.42*t)];
    surface(heavy?0x584039:metal,16,14,guard);
    for(const d of sides) seam(edge,.16,guard(d,0),guard(d,.5),guard(d,1));
    shield(knee,13.4,k+w*1.27,w*.94,w*1.15);

    joint('boot',[foot,4,f],s);
    const toe=foot+s*1.38;
    sweep(dark,[[toe,0,f+1,w*.89,w*1.47],[toe,.8,f+1,w*.93,w*1.52]],28,true);
    flow(heavy?0x453533:midnight,[[toe,.79,f+1,w*.92,w*1.52],[toe,2,f+1,w*.9,w*1.45],
      [foot+s*.55,3.54,f+.5,w*.77,w*1.1],[foot,5,f,w*.68,w*.78]],true);
    const cap=(u:number,t:number):Point=>[toe+u*w*.91,.91+(1-t)*2.35*Math.sqrt(1-u*u),
      f+1+w*(.87+.72*Math.sin(t*1.57))*Math.sqrt(1-u*u)];
    surface(metal,22,12,cap);
    seam(edge,.13,...Array.from({length:15},(_,j)=>cap(j/7-1,.04)));

    const x=s*(heavy?11.8:8.36), elbow:Point=[s*(heavy?16.83:14.56),31,lean+.64];
    const hand:Point=[s*(heavy?21.16:19.44),heavy?23.6:24.48,heavy?7.34:10.22];
    const [a,b,c]=hand, r=heavy?3.48:2.58;
    joint('arm',[x,39,lean],s);
    flow(heavy?skin:midnight,[[x,40,lean,r],[x+s*1.91,36.3,lean,r*1.19],
      [x+s*4,33.5,lean+1,r*1.08],[...elbow,r*.82]]);
    stud(heavy?skin:midnight,...elbow,r*.89);
    if(!heavy) for(let j=0;j<3;j++) {
      const u=x+s*(1.9+j*1.24);
      sweep(j===1?0x4f4765:strap,[[u,36-j*1.6,lean+.35,3.17],[u+s*.38,35.55-j*1.6,lean+.5,3.19]],16);
    }
    // Nested pauldrons. Their outer lips dip over the biceps.
    for(let layer=0;layer<2;layer++) {
      const size=(heavy?6.6:4.42)-layer*.36;
      const shell=(u:number,t:number):Point=>{
        const angle=Math.PI*u, d=Math.sin(angle), v=Math.cos(angle);
        const radial=size*Math.sin(t*1.53);
        return [x+s*(d*radial+1.79*t-layer*.71),38.46+layer*2.15+size*.81*Math.cos(t*1.53)-1.21*t-
          (heavy?1.43:1)*d*t-.68*t*Math.cos(angle*3),lean+v*radial];
      };
      surface(layer?metal:heavy?0x443c40:0x36324e,40,16,shell);
      seam(edge,.31,...Array.from({length:41},(_,j)=>shell(j/20-1,1)));
      seam(dark,.21,...Array.from({length:41},(_,j)=>shell(j/20-1,.93)));
    }
    if(heavy) {
      for(const j of [-1,0,1]) {
        const u=x+s*(j?3.71:1.75),q=lean+j*2.76;
        flow(0x807980,[[u,41.41,q,1.52],[u+s*1.2,43.53,q+j*.75,1.15],[u+s*(j?3.83:2.14),j?46.3:49.52,q+j*1.85,0]]);
      }
      // Ridged pentagonal face wraps the front of each shoulder.
      const crest:Point[]=[[x-s*4.86,44,lean+3.8],[x+s*.74,44.3,lean+5.74],
        [x+s*6.28,40.5,lean+4.15],[x+s*1.85,36.73,lean+6.37],[x-s*3.86,38.67,lean+5.16]];
      panel(steel,crest,1.78);
      for(let j=0;j<crest.length;j++) seam(trim,.26,crest[j],crest[(j+1)%crest.length]);
      ember(x+s*.91,40.73,lean+7.13,1.49);
    }

    joint('forearm',elbow,s);
    const fore=(t:number):Point=>elbow.map((v,i)=>v+(hand[i]-v)*t) as Point;
    flow(strap,[[...elbow,r*.82],[...fore(.24),r*1.08],[...fore(.73),r*.79],[a,b,c,1.67]]);
    for(const t of [.12,.24,.46,.69,.78]) {
      const size=r*(1.25-.52*t);
      sweep(t===.12||t===.78?edge:heavy?0x734937:0x443754,[[...fore(t),size],[...fore(t+.067),size-.08]],18);
    }
    const vambrace=(u:number,t:number):Point=>{
      const [x,y,z]=fore(.08+t*.71);
      return [x+s*r*(.91-.33*t+.46*u),y+.92-u*1.56,z+r*(.79-u*.55-.28*u*u)];
    };
    surface(metal,14,10,vambrace);
    seam(edge,.22,vambrace(-1,1),vambrace(-1,0),vambrace(0,-.12),vambrace(1,0),vambrace(1,1));
    if(heavy) for(const t of [.23,.52]) {
      const [u,v,q]=vambrace(.34,t);
      flow(steel,[[u,v,q,.87],[u+s*2.15,v+2.42,q,0]]);
    }

    joint('grip',hand,s);
    // Blade coordinates along the tang, across the cutting edge and in depth.
    const az=heavy?1.06:.86, rise=heavy?.71:.67;
    function blade(u:number,v:number,d=0):Point {
      const out=u*Math.cos(rise)-v*Math.sin(rise);
      return [a+s*(out*Math.sin(az)-d*Math.cos(az)),b+u*Math.sin(rise)+v*Math.cos(rise),c+out*Math.cos(az)+d*Math.sin(az)];
    }
    sweep(strap,[[...blade(-6,0),.81],[...blade(5,0),.93]],16);
    for(let j=-6;j<=3;j++) sweep(j===-6?metal:dark,[[...blade(j,0),1.02],[...blade(j+.38,0),1.03]],16);
    stud(metal,...blade(-6.14,0),1.21);
    stud(heavy?skin:midnight,a,b,c,2.14,1.9);
    for(let i=0;i<4;i++) {
      const u=i*.97-1.42;
      flow(heavy?skin:0x403754,[[...blade(u,1.46,0),.49],[...blade(u,.78,1.62),.59],
        [...blade(u,-.76,1.71),.54],[...blade(u,-1.47,.69),.49]]);
    }
    seam(heavy?skin:midnight,.66,blade(1.7,-1,0),blade(1.67,-1.79,1.13),blade(.32,-.86,1.92));
    if(heavy) {
      // Hooked spine and scalloped red-hot edge on both faces.
      sweep(steel,[[...blade(3,-5),.72],[...blade(3,3.5),.72]],16);
      for(const face of sides) {
        const profile=(u:number,t:number):Point=>{
          const p=(u+1)*.5, top=3.37+3.53*p**6;
          const teeth=Math.abs((p*8)%1-.5)*2;
          const bottom=-4.1-1.53*teeth-1.66*p**6;
          return blade(3.2+p*19.72+2.54*Math.sin(t*Math.PI)*p**5,top+(bottom-top)*t,
            face*(t<.67?.92-.21*t:2.34*(1-t)));
        };
        surface(0x807980,64,10,(u,t)=>profile(u,t*.68));
        surface(0xce523d,64,6,(u,t)=>profile(u,.68+t*.32));
        seam(emission+0xac351e,.18,...Array.from({length:33},(_,i)=>profile(i/16-1,1)));
        for(const u of [14.2,20.56]) {
          const v=u>16?1.64:.59;
          seam(trim,.17,...Array.from({length:21},(_,j)=>blade(u+1.03*Math.sin(j*Math.PI/10),v+1.03*Math.cos(j*Math.PI/10),face*.94)));
          stud(0x29232a,...blade(u,v,face*.91),.9,.26);
        }
      }
      for(const end of [0,1]) surface(steel,4,16,(u,t)=>blade(3.2+end*(19.72+2.54*Math.sin(t*Math.PI)),
        (3.37+3.53*end)*(1-t)-(5.63+1.66*end)*t,u*.9*(1-t**4)));
      surface(trim,24,3,(u,t)=>blade(3.2+9.86*(u+1),3.37+3.53*((u+1)/2)**6,(t*2-1)*.92));
    } else {
      for(const d of sides) {
        flow(metal,[[...blade(2,d*3.93),0],[...blade(3.72,d*2.24),.53],[...blade(4,0),.96]]);
        flow(edge,[[...blade(1,d*2.84),0],[...blade(3,d*1.51),.52],[...blade(3.5,0),.82]]);
      }
      const spine=(t:number)=>4.25*t**3-.48*Math.sin(t*Math.PI);
      const width=(t:number)=>1.89*(1-t**4)+.48*Math.sin(3*t*Math.PI)*(1-t);
      for(const face of sides) {
        surface(emission+0x6333b4,12,32,(u,t)=>blade(4+18*t,spine(t)+u*width(t),face*(1-Math.abs(u))*(1-t)*.75));
        seam(light,.23,...Array.from({length:17},(_,j)=>blade(4+18*j/16,spine(j/16),face*.75*(1-j/16))));
        seam(glint,.19,...Array.from({length:17},(_,j)=>blade(4+18*j/16,spine(j/16)+face*width(j/16))));
        for(const t of [.21,.57]) flow(light,[[...blade(4+18*t,spine(t)+face*.86),.51],
          [...blade(5+18*t,spine(t)+face*1.76),.35],[...blade(4.44+18*t,spine(t)+face*2.73),0]]);
      }
    }
  }
  return parts;
}
