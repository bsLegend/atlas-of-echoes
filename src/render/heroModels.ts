import { sculpt, type Point } from './monsterSculpt';
import { emission } from './monsterModels';

const sides = [-1, 1];
const black=0x100e19, hide=0x503329, bone=0xe0c99e, gold=0xe0b66a, silver=0xd6e2eb;
const iron=0x59535a, edge=0xb3a59b, ash=0x332e39, fur=0x80563b, skin=0xd99b7c;
const flame=emission+0xff4815, soul=emission+0x40e136, spark=emission+0x9898ff;
const voidLight=emission+0xa843ff, frost=emission+0x42caff;
export const heroMetals = new Set([iron,edge,gold,silver,0x899da6,0x504973,0x9993c4,0x807980]);
type Ring = [number,number,number,number,number?];

// Interpolate the spine and both section radii together. Keep hard edges on
// blades, bands and gems by sending those profiles straight to sweep.
function curve(path:Ring[], steps=4) {
  const rings:Ring[]=[];
  for(let i=0;i<path.length-1;i++) {
    const a=path[Math.max(0,i-1)], b=path[i], c=path[i+1], d=path[Math.min(path.length-1,i+2)];
    for(let j=0;j<steps;j++) {
      const t=j/steps;
      const at=(k:number)=>{
        const start=b[k]??b[3], end=c[k]??c[3];
        const m=(end-(a[k]??a[3]))*.5, n=((d[k]??d[3])-start)*.5;
        return start+t*(m+t*(3*(end-start)-2*m-n+t*(2*(start-end)+m+n)));
      };
      rings.push([at(0),at(1),at(2),Math.max(0,at(3)),Math.max(0,at(4))]);
    }
  }
  rings.push(path[path.length-1]);
  return rings;
}

// Y up, +Z forward. Keep all fittings in the batch of the joint they follow.
export function makeHero(id:string) {
  const {parts, joint, torso, sweep, panel}=sculpt(true);
  const brute=id==='berserker', elf=id==='ranger', shade=id==='assassin';
  const wild=id==='druid', storm=id==='elementalist', dead=id==='witch';
  const caster=storm||dead, dual=brute||shade;
  const cloth=brute?0x903d30:elf?0x35646a:shade?0x30264b:wild?fur:storm?0x573d82:ash;
  const armor=brute?iron:elf?0x899da6:shade?0x504973:wild?hide:storm?0x383560:0x26232e;
  const trim=brute?edge:elf?gold:shade?0x9993c4:wild||dead?bone:0xead8bb;
  const width=brute?10:wild?8.6:shade?7.3:6.5;
  const shoulder=width+1, lean=shade?5:brute?1.5:0;
  const h=shade?44:48, z=lean+1;

  function flow(c:number,path:Ring[],vertical=false) {
    sweep(c,curve(path),path[0][3]>3?28:12,vertical);
  }
  function oval(c:number,x:number,y:number,z:number,w:number,h:number,d=w) {
    const n=w>2?14:7, rings:Ring[]=[];
    for(let i=0;i<=n;i++) {
      const a=i*Math.PI/n, r=i===n?0:Math.sin(a);
      rings.push([x,y-h*Math.cos(a),z,w*r,d*r]);
    }
    sweep(c,rings,n*2,true);
  }
  function line(c:number,r:number,...points:Point[]) {
    flow(c,points.map(p=>[...p,r]));
  }
  function gem(c:number,x:number,y:number,z:number,r:number) {
    sweep(c,[[x,y-r*1.5,z,0],[x,y,z,r],[x,y+r*1.5,z,0]],6);
  }
  function skull(x:number,y:number,z:number,r:number,c:number) {
    const p=(u:number,v:number,w:number):Point=>[x+u*r,y+v*r,z+w*r];
    flow(c,[[...p(0,-1,.27),.46*r,.54*r],[...p(0,-.55,.18),.78*r,.72*r],
      [...p(0,0,0),r,r],[...p(0,.62,0),.84*r,.86*r],[...p(0,1,0),.12*r]],true);
    for(const s of sides) {
      oval(black,...p(s*.41,-.19,.84),.33*r,.31*r,.17*r);
      line(c,.125*r,p(0,-.1,.98),p(s*.49,.14,.88),p(s*.85,.23,.55));
      oval(c,...p(s*.64,-.52,.62),.22*r,.15*r,.2*r);
      for(let j=0;j<3;j++) oval(c,...p(s*(.09+.17*j),-1.04,.8-j*.035),.076*r,.21*r,.13*r);
    }
    gem(black,...p(0,-.61,.94),.15*r);
  }
  function lightning(x:number,y:number,z:number,s:number) {
    sweep(spark,[[x,y,z,.1],[x+2*s,y+4,z-1,.28],[x+s,y+5,z,.23],
      [x+4*s,y+9,z-2,.2],[x+3*s,y+11,z-2,.15],[x+6*s,y+14,z-4,0]],6);
  }

  for(const s of sides) {
    const hip=s*(brute?5:3.6), foot=s*(shade?13:brute?10:wild?8:6.5), knee=(foot+hip)/2+s*(shade?2:1);
    const w=brute?3.9:wild?3.5:2.7, f=s*(shade?4:1.6), k=f+(shade?4:1.5);
    joint('leg',[hip,24,0],s);
    flow(wild?0x675741:elf?0x486063:brute?0x50362c:0x252031,[[knee,10,k,w*.76],[knee,14,k,w],
      [hip*.4+knee*.6,18,k*.63,w*1.17],[hip,23,0,w*1.14],[hip,26,0,w*.86]],true);
    const boot=wild||brute?hide:caster?ash:armor;
    flow(boot,[[foot,1,f,w*.71],[foot,5,f,w*.65],[knee,10,k,w*.91],[knee,13,k,w*.84]],true);
    if(dead) {
      for(let j=-2;j<=2;j++) flow(bone,[[foot,3,f,.5],[foot+j*.84,1.4,f+2,.5],[foot+j,.65,f+4-.32*Math.abs(j),.44]]);
      continue;
    }
    const toe=foot+s*.9;
    sweep(black,[[toe,0,f+1,w*.83,w*1.38],[toe,.84,f+1,w*.93,w*1.43]],24,true);
    flow(boot,[[toe,.79,f+1,w*.93,w*1.43],[toe,1.7,f+1,w*.92,w*1.42],
      [toe,2.6,f+.6,w*.83,w*1.17],[foot,4,f,w*.67,w*.74]],true);
    for(let j=0;j<(wild?4:2);j++) {
      const t=j*.13, x=foot+(knee-foot)*t, b=f+(k-f)*t;
      sweep(j===0&&!wild?trim:hide,[[x,3.8+j*.92,b,w*(.74+t*.4)],[x,4.35+j*.92,b,w*(.77+t*.4)]],18,true);
    }
    if(wild) {
      for(let j=0;j<13;j++){
        const a=j*6.28/13;
        flow(j%2?0xa38a6b:0x806950,[[knee,12,k,1.4],[knee+3*Math.sin(a),10,k+3*Math.cos(a),1.2],
          [knee+3.7*Math.sin(a),7+j%3,k+3.7*Math.cos(a),0]]);
      }
    } else if(!caster) {
      const front=k+w*.88;
      panel(armor,[[knee-2,14,front],[knee+2,14,front],[foot+1.6,4,f+w*.68],[foot-1.6,4,f+w*.68]]);
      for(const d of sides) line(trim,.19,[knee+d*2,12,front],[foot+d*1.45,4.5,f+w*.71]);
      for(const layer of [0,1]){
        const r=w*(.94-.17*layer), b=front+layer*.34;
        panel(layer?armor:trim,[[knee,13+r,b],[knee-r*.84,13,b],[knee,13-r,b+.3],[knee+r*.84,13,b]],1.15);
      }
    }
  }
  torso();
  flow(wild?skin:armor,[[0,21,0,5,4],[0,25,0,6.6,4.8],[0,29,lean*.4,width*.77,4.5],
    [0,36,lean,width,5.5],[0,39,lean,width*.95,4.7],[0,41,lean,3.6,3],[0,45,lean,2.9]],true);

  // The skirt and mantle use continuous pleats, with embroidery following
  // the same surface even at the crest of a fold.
  function drape(cape:boolean) {
    const b=parts[parts.length-1], rows=26, cols=80;
    const surface=(u:number,t:number):Point=>{
      const torn=dead||wild||shade;
      const rag=torn?(Math.sin(23*u)+Math.cos(37*u)*.8+Math.sin(57*u)*.62)*1.6:0;
      const hem=(shade?17:wild?9:dead?cape?12:3:5)+rag+u*u*3;
      const fold=(.35+t)*Math.cos((cape?11:21)*u+t*2);
      if(!cape) return [Math.sin(Math.PI*u)*(6+7*t+fold),26+(hem-26)*t,Math.cos(Math.PI*u)*(5+6*t+fold)-t];
      return [u*(7+t*6)+(storm?6:shade?-7:dead?8:1)*t*t,41+(hem-41)*t,
        lean-5-(shade?19:storm?14:8)*t+4*u*u+fold];
    };
    for(let i=0;i<=rows;i++) for(let j=0;j<=cols;j++) {
      const t=i/rows, u=2*j/cols-1, p=surface(u,t), k=b.colors.length;
      b.xyz.push(p[0]-b.pivot[0],p[1]-b.pivot[1],p[2]-b.pivot[2]);
      b.colors.push((elf||storm)&&(i===rows||!j||j===cols)?trim:cloth);
      if(i&&j) b.indices.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1);
    }
    if(elf||storm) {
      const thread=elf?0xc2aa69:0xc38bbe;
      for(let j=-3;j<=3;j++) {
        const u=j*.26;
        line(thread,.14,surface(u,.96),surface(u-.07,.9),surface(u,.81),surface(u+.07,.9),surface(u,.96));
        line(thread,.14,surface(u,.89),surface(u,.78),surface(u+.03,.73));
      }
      for(const s of sides) line(trim,.19,...Array.from({length:15},(_,j)=>surface(s*(cape?.97:.15),j/14)));
    }
  }
  if(caster) drape(false);
  const hem=dead?8:storm?7:elf?9:shade?12:11;
  for(const s of sides) {
    if(!dead) {
      panel(wild?fur:armor,[[s*3,27,4],[s*7,27,3],[s*11,18,4],[s*4,20,6]]);
      if(!wild) line(trim,.31,[s*3,27,5],[s*7,21,5.5],[s*11,18,4]);
    }
    if(storm||elf) line(trim,.28,[s*3,26,5],[s*3.6,hem+4,10],[0,hem,10]);
  }
  if(!dead) {
    panel(cloth,[[-3,26,5],[3,26,5],[3.6,hem+4,10],[0,hem,10],[-3.6,hem+4,10]]);
    for(let j=-2;j<=2;j++) flow(cloth,[[j,25,5.5,.55],[j*1.3,18,8,.64],[j*1.5,hem+Math.abs(j)*1.7,10,0]]);
    if(storm||elf) gem(trim,0,hem+4,10.6,.72);
  }
  for(let i=0;i<3;i++) {
    const y=25+i*1.15;
    sweep(hide,[[0,y,0,7.5,5.85],[0,y+.95,0,7.5,5.85]],28,true);
    sweep(wild?0xa67a53:0x302126,[[0,y+.95,0,7.57,5.9],[0,y+1.15,0,7.57,5.9]],28,true);
  }
  if(wild) {
    oval(0xa68754,0,27,6,3.2,3.2,1.1);
    const spiral:Ring[]=[];
    for(let i=0;i<70;i++){
      const a=i*.225, r=2.8-i*.038;
      spiral.push([r*Math.sin(a),27+r*Math.cos(a),7.05,.21]);
    }
    sweep(hide,spiral);
  } else if(dead) {
    skull(0,26,6,2.35,bone);
    for(const s of sides) flow(bone,[[s*1.8,24,7,.81],[s*.86,17,10,.64],[0,8,11,0]]);
  } else {
    for(let j=0;j<2;j++){
      const r=(brute?4:2.5)-j*.55,b=6+j*.4;
      panel(j?armor:trim,[[0,27+r,b],[-r,28,b],[-r,26,b],[0,27-r,b],[r,26,b],[r,28,b]],.88);
    }
    gem(brute?flame:trim,0,27,7.42,brute?1.36:.84);
  }

  for(const s of sides) {
    if(dead) {
      for(let j=0;j<6;j++) flow(bone,[[0,39-j*1.4,5.6,.48],[s*3,37-j*1.45,5.4,.51],
        [s*6,37.5-j*1.4,3.8,.49],[s*(7-j*.25),39-j*1.5,1,.4],[s*5,39-j*1.5,-2,.1]]);
      for(let j=0;j<4;j++) flow(bone,[[s*2,26-j*1.65,6,.45],[s*6,23-j*1.9,6,.64],[s*(8+j*.65),25-j*2,1,.28]]);
    } else {
      oval(wild?skin:armor,s*width*.43,36,lean+3.1,width*.56,3.8,2.85);
      if(!wild) {
        for(let j=0;j<3;j++) line(j===1?trim:brute?hide:cloth,j===1?.26:.52,
          [0,30+j*1.35,lean+5.25],[s*width*.54,34+j*1.4,lean+6],[s*width,39+j,lean+2]);
        if(brute||shade) line(hide,.83,[s*8,40,lean+3],[0,35,lean+6.1],[-s*6,28,lean+3]);
        if(brute) {
          gem(flame,s*4.6,36,lean+6.2,1.14);
          for(let j=0;j<3;j++) gem(flame,s*(3+j),37+j*.57,lean+6,.36);
        }
      } else {
        for(let j=0;j<2;j++) oval(skin,s*1.95,30+j*2.35,4.27,2,1.51,.91);
        flow(bone,[[s*5,40,6,1.15],[s*5,37,7,1],[s*3.4,34,7,0]]);
        if(s===1) flow(bone,[[0,39,7,1.44],[0,36,7.8,1.29],[0,32,8,0]]);
      }
    }
    if(wild||shade) {
      oval(hide,s*7,24,3,2.15,2.6,2);
      oval(0x714931,s*7,25,4,2.18,1.6,1.39);
      oval(trim,s*7,24.5,5.3,.42,.42,.22);
    }
  }
  if(dead) for(let j=0;j<8;j++) oval(bone,0,39-j*1.47,5.72,1.1-j*.07,.81,.65);
  if(storm||elf) gem(elf?frost:spark,0,36,6.45,.92);
  if(storm) {
    // The central stole sits over the pleated skirt.
    panel(0x604c8b,[[0,7,10.22],[-3.36,11,10.3],[-2.8,25,5.4],[2.8,25,5.4],[3.36,11,10.3]],1.37);
    for(const s of sides) line(0xe4bdd5,.22,[s*2.7,25,5.6],[s*3.4,11,10.64],[0,7,10.42]);
  }

  if(dual||wild||dead) {
    for(let i=0;i<3;i++) {
      const r=6.9-i*.65;
      sweep(wild?hide:brute?iron:ash,[[0,39+i,lean,r,r*.86],[0,40+i,lean,r+.36,r*.93]],28,true);
    }
  }

  if(dead) {
    flow(ash,[[0,38,-1,6.6,5.1],[0,42,-1,5.4,4.7],[0,47,-1,4.9,5]],true);
    for(const s of sides) line(0x534955,.45,[0,38,5.8],[s*4,42,4],[s*5,45,2]);
  }
  const headStart=parts[0].xyz.length;
  // The hood lip follows the brow before turning under the chin.
  if(shade||storm) {
    flow(cloth,[[0,h-8,z-1,4,4],[0,h-4,z,6,5.4],[0,h+1,z,5.48,5.65],
      [0,h+5,z-.8,4.21,4.9],[0,h+7,z-2,2.5,3],[0,h+7.5,z-5,0]],true);
    oval(black,0,h-.6,z+3.8,4.75,5.33,2.67);
    for(const s of sides) {
      line(shade?0x57476d:trim,.34,[0,h+4.8,z+5.1],[s*3.4,h+2.6,z+5.7],[s*4.75,h,z+5],
        [s*4,h-4,z+4.8],[0,h-7,z+5]);
      for(let j=0;j<3;j++) line(j===2?armor:cloth,.74,[s*(6+j),41+j,lean-1],[s*6,39+j,lean+4],[0,37+j,lean+6.8]);
      if(shade) flow(voidLight,[[s*.68,h-.6,z+6.5,.1],[s*1.91,h,z+6.25,.56],[s*3,h+.8,z+5.8,0]]);
    }
  }
  if(brute) {
    flow(iron,[[0,41,z,3.6,4],[0,46,z,5.35,5.42],[0,51,z,5.21,5.26],[0,54,z,3.4,3.51],[0,56,z,0]],true);
    for(const s of sides){
      flow(0xc8916a,[[s*4,50,z,2.1],[s*8,51,z,1.8],[s*9,53,z,1.35],[s*8,56,z,.78],[s*6,59,z,0]]);
      for(let j=0;j<3;j++) sweep(j===1?edge:ash,[[s*(4+j*.48),50+j*.12,z,2.38],[s*(4.48+j*.48),50.12+j*.12,z,2.35]]);
      panel(iron,[[0,48,z+6],[s*5,50,z+4],[s*4,43,z+4],[0,41,z+5]]);
      for(let j=1;j<=3;j++) line(black,.15,[s*j,47,z+6.15-j*.25],[s*j,42+j*.3,z+5.38-j*.25]);
      flow(black,[[0,47,z+6,.91],[s*3,48,z+5.7,1.3],[s*5,50,z+4,.3]]);
      flow(flame,[[0,47,z+7,.12],[s*2.7,48,z+6.8,.53],[s*5,50,z+4.4,0]]);
      line(edge,.33,[0,48,z+7],[s*4,50,z+5],[s*5,51,z+2]);
      line(edge,.23,[s*4,49,z+4],[s*3,53,z+3],[0,56,z]);
    }
    flow(edge,[[0,41,z+5,0],[0,49,z+6,.76],[0,54,z+4,.72],[0,56,z,.65],[0,52,z-5,0]]);
  } else if(elf) {
    oval(0xe4b773,0,h+1.6,z-.8,4.72,5.4,4.55);
    for(const s of sides){
      flow(skin,[[s*4,h,z,1.2],[s*7,h+2,z-2,0]]);
      for(let j=0;j<4;j++) flow(j%2?0xd4a164:0xf9d98e,[[s*j,h+6,z,1.3],[s*(j+1),h+3,z+2,1.11],
        [s*(j*.44+3),h-2,z+1,.98],[s*3,h-10,z+3,0]]);
      line(gold,.51,[0,h+1,z+5.3],[s*4,h+2,z+3.4],[s*5,h+2,z],[s*3,h+2,z-4],[0,h+2,z-5.3]);
      flow(gold,[[0,h+1,z+5,.51],[s*2,h+2,z+4.8,.62],[s*3,h+5,z+3,0]]);
    }
    gem(frost,0,h+1,z+5.64,.52);
  } else if(wild||dead) {
    oval(ash,0,h-1,z-1,5.25,6,5.5);
    if(dead) skull(0,h,z+1,4.48,bone);
    else {
      flow(bone,[[0,40,z+8,1.6,1.51],[0,45,z+6,2.7,2.6],[0,50,z+2,5.2,4.6],[0,54,z,4.3,4],[0,56,z,0]],true);
      oval(black,0,42,z+9.2,1,1.15,.42);
      for(const s of sides) {
        oval(black,s*2.75,48,z+6,1.14,1.55,1.1);
        line(bone,.51,[s*1.6,47,z+7.6],[s*3,49.5,z+6.6],[s*4.6,50,z+4]);
        for(let j=0;j<3;j++) oval(bone,s*(.29+j*.49),40,z+9,.2,.77,.24);
      }
    }
    for(const s of sides) {
      if(wild) {
        flow(0xba8d5f,[[s*3,51,z,1.7],[s*7,54,z-1,1.4],[s*13,55,z-2,1.12],[s*15,58,z-3,.75],[s*14,62,z-3,0]]);
        flow(0xba8d5f,[[s*7,54,z-1,1],[s*7,58,z,.72],[s*6,60,z,0]]);
        flow(0xba8d5f,[[s*11,55,z-2,1.1],[s*12,60,z-1,.85],[s*10,64,z-1,0]]);
      } else {
        flow(bone,[[s*3,51,z,1.55],[s*7,54,z-1,1.34],[s*8,57,z-2,1.12],[s*6,61,z-2,.78],[s*7,64,z-3,0]]);
        flow(bone,[[s*6,54,z-1,1],[s*10,55,z,.85],[s*11,58,z,0]]);
        flow(bone,[[0,49,z+5.7,.58],[s*3,52,z+4,1.1],[s*5,56,z+2,0]]);
      }
    }
    if(dead) {
      gem(bone,0,53,z+5,1.87);
      gem(ash,0,53,z+6.65,.6);
    }
  }
  if(elf||storm) {
    const front=z+(elf?5:7.3);
    flow(storm?0xe1aa96:0xf4be98,[[0,h-4.6,front-1,1,.88],[0,h-3,front-2,2.68,1.84],
      [0,h-.65,front-2.6,3.64,2.76],[0,h+2.6,front-2.9,3.52,2.8],[0,h+4,front-3,1.8,1.6]],true);
    flow(0xf2b292,[[0,h-1.6,front,.48],[0,h-1.2,front+.18,.53],[0,h+.7,front,.18]],true);
    line(0x8c4649,.14,[-.93,h-2.36,front-.24],[0,h-2.48,front-.09],[.93,h-2.36,front-.24]);
    for(const s of sides) {
      oval(0xf5dfcc,s*1.49,h-.2,front-.18,.78,.34,.23);
      oval(0x273446,s*1.45,h-.18,front+.01,.29,.34,.13);
      line(black,.13,[s*.76,h-.25,front+.13],[s*1.54,h+.09,front],[s*2.5,h+.16,front-.45]);
      line(hide,.16,[s*.63,h+.51,front+.12],[s*1.81,h+.88,front-.18],[s*2.66,h+.69,front-.86]);
    }
  }

  if(elf) {
    // Look down the shaft while keeping the shoulders side-on.
    const {xyz}=parts[0], ca=Math.cos(.62), sa=Math.sin(.62);
    for(let i=headStart;i<xyz.length;i+=3) {
      const x=xyz[i], depth=xyz[i+2]-z;
      xyz[i]=x*ca+depth*sa;
      xyz[i+2]=depth*ca-x*sa+z;
    }
    for(let j=-6;j<=6;j++) {
      const x=j*.61;
      flow(j%2?0xe1b76e:0xf9d98e,[[x*.4-1,h+4,-1,1.12],[x-1.6,h-2,-3,1.2],
        [x*.91+.5,39,-6,1.27],[x*.65+2,31+Math.abs(j)*.7,-9,0]]);
    }
  }
  if(brute) {
    for(const s of sides) {
      panel(iron,[[0,30,-5],[s*9,37,-3],[s*7,41,-3],[0,41,-5]],-2);
      line(hide,1.1,[s*8,40,-4],[0,35,-7],[-s*6,28,-5]);
      line(edge,.19,[s*8,40,-5],[0,35,-8],[-s*6,28,-6]);
    }
  } else {
    joint('cape',[0,40,lean-4]);
    drape(true);
    if(wild) {
      oval(fur,0,39,-4,12,6,6);
      oval(fur,0,35,-7,11,8,4);
      // Overlap pointed locks down the back, broad at the shoulders and
      // tapering toward the spine. Stagger the roots to break up the rows.
      for(let layer=4;layer>=0;layer--) for(let j=-9;j<=9;j++){
        const wave=Math.sin(j*13.9+layer*7.7), x=j*1.18+wave*.65;
        const y=43-layer*6.1-Math.abs(x)*.27+wave*1.57;
        const b=-9.5-layer*1.28+Math.abs(x)*.33;
        const tuft=wave>.5?0x946849:wave<-.5?0x704932:fur;
        const tip=x*.82+wave*1.28, end=y-12+Math.abs(x)*.4+wave*1.53;
        sweep(tuft,curve([[x*.84,y,b+2,1.1,.55],[x,y-4,b-1,2.1,.91],
          [x*.92,y-7,b-1.7,1.53,.81],[tip,end,b-2.85,0]],3),9,true);
        sweep(0x60402e,[[x+.5,y-5,b-1.68,.04],[x*.92+.74,y-7,b-2.39,.16],[tip,end,b-2.92,0]],5);
      }
    }
    if(dead) {
      for(let i=0;i<9;i++) oval(bone,0,41-i*1.65,-7-i*.44,2-i*.13,1.1,1.35);
      for(const s of sides) for(let j=0;j<4;j++)
        flow(bone,[[0,40-j*2,-7,.6],[s*5,38-j*2,-8,.56],[s*9,40-j*2,-5,.1]]);
    }
    if(shade) for(let i=-1;i<=1;i++) {
      const trail:Ring[]=[];
      for(let k=0;k<=24;k++) {
        const t=k/24;
        trail.push([i*(2+t*3)+3*Math.sin(i+7*t),37-(16+i*5)*t+2*Math.sin(t*9+i),
          -1-t*(32+i*2),1.45*(1-t),2*(1-t)]);
      }
      sweep(0x261d39,trail,12);
    }
    if(storm) for(const s of sides) lightning(3*s,16,-18,s);
    torso();
  }
  if(elf) {
    sweep(0xab7844,[[4,23,-12,2.1],[-6,43,-10,3.3]],24);
    for(let j=0;j<3;j++) sweep(gold,[[4-4.8*j,23+j*9.6,-12+j,2.4+j*.6],[3.5-4.8*j,24+j*9.6,-12+j,2.45+j*.6]]);
    for(let j=-2;j<=2;j++) {
      sweep(hide,[[-6+j,42,-10,.32],[-10+j*1.35,51-j%2,-10,.32]]);
      sweep(silver,[[-8+j,46,-10,.42],[-10+j*1.35,50-j%2,-10,.86],[-11+j*1.35,52-j%2,-10,0]]);
    }
  }

  for(const s of sides) {
    const x=s*shoulder, staff=!dual&&!elf&&s<0;
    const hand:Point=elf?(s>0?[10,36,21]:[-2,36,7]):[s*(brute?20:shade?18:16),staff?30:caster?31:23,dual?9:10];
    const [a,b,c]=hand;
    const elbow:Point=elf?(s>0?[9,36,11]:[-14,37,2]):[s*(shoulder+4),30,lean+2];
    joint('arm',[x,39,lean],s);
    const w=brute?3.9:wild?3.35:2.44;
    const fore=(t:number):Point=>[elbow[0]+(a-elbow[0])*t,elbow[1]+(b-elbow[1])*t,elbow[2]+(c-elbow[2])*t];
    flow(brute||wild?skin:caster?cloth:armor,[[x,39,lean,w],[x+s*2,35,lean+1,w*1.1],[...elbow,w*.85],[...fore(.25),w*.74]]);
    const cuff=caster?cloth:wild||brute?hide:armor;
    flow(cuff,[[...elbow,w*.87],[...fore(.23),w*1.08],[...fore(.7),w*.84],[a,b,c,1.56]]);
    for(const t of [.18,.27,.68,.78]){
      const r=w*(1.22-t*.42);
      sweep(t===.18||t===.78?trim:hide,[[...fore(t),r],[...fore(t+.061),r-.05]],18);
    }
    const glove=dead?bone:elf||wild||storm?skin:hide;
    oval(glove,a,b,c,1.83,2,1.79);
    for(let j=0;j<4;j++) {
      const v=b+(j-1.5)*.88;
      flow(glove,[[a+s*1.24,v,c,.43],[a+s*1.28,v,c+1.36,.51],[a-s*.77,v,c+1.68,.46],[a-s*1.32,v,c+.92,.33]]);
    }
    line(glove,.61,[a-s*1.31,b+1,c],[a-s*1.85,b+1,c+1],[a-s*.34,b+.63,c+1.63]);
    if(caster) {
      const bell:Ring[]=[];
      for(let j=0;j<=8;j++){
        const t=j/8, [u,v,q]=fore(.64*t);
        bell.push([u,v-3.6*t*t,q,2.53+t*.46,2.7+4*t*t]);
      }
      sweep(cloth,bell,24);
      const [u,v,q]=fore(.64);
      oval(black,u+s*.46,v-3.6,q+1,2.68,6.1,.82);
      line(storm?0xd39bc1:ash,.37,[x,29,1],[u,20,q],[u+s*2,24,q+1],[u+s*2.7,b,q]);
    }
    if(wild) {
      oval(fur,x,40,0,5.6,5.5,6);
      for(let j=0;j<16;j++) {
        const u=(j%8)*1.12, y=43-Math.floor(j/8)*3-u*.38;
        const r=x+s*(u-3.5), q=6.4-Math.abs(u-3.5)*.51;
        flow(j%3?fur:0x986c49,[[r,y,3,1],[r+s,y-2,q,1.52],[r+s*2,y-4,q+.55,1.15],
          [r+s*(3+Math.sin(j)),y-6.7+Math.sin(j*8)*1.51,q+.87,0]],true);
      }
      for(let j=-5;j<=5;j++) for(let layer=0;layer<2;layer++) {
        const y=44-Math.abs(j)*.55-layer*2.5+Math.sin(j*8+layer)*.8;
        flow((j+layer)%2?0xa4764e:0x754833,[[x-s*2,y,j,1.88],[x+s*2,y-.5,j*1.42,2],
          [x+s*4,y-2,j*1.56,1.9],[x+s*(6+Math.sin(j*9+layer)),y-7+j%2,j*1.81,0]]);
      }
    } else if(dead) {
      for(let j=0;j<4;j++) {
        flow(bone,[[x-s*3,39,2,.81],[x+s*2,40,j-1,1.4],[x+s*(4+j*.7),43-j,j-1,.93],[x+s*(4+j),48-j*2,j-1,0]]);
        line(bone,.44,[x-s*2,39,3],[x+s*2,40-j,4],[x+s*(5+j),42-j,2]);
      }
    } else {
      const r=brute?6.6:elf?3.86:4.7;
      for(let j=0;j<2;j++) {
        const y=37+j*2, u=x+s*(1-j), size=r-j*.37;
        flow(armor,[[u,y,lean,size,size],[u,y+.6,lean,size,size],[x,y+3,lean,size*.72],[x-s*1.4,y+4,lean,0]],true);
        sweep(trim,[[u,y,lean,size+.16],[u,y+.49,lean,size+.17]],28,true);
      }
      if(brute) {
        for(const d of sides) {
          line(edge,.29,[x,36,lean+d*6],[x+s*4,38,lean+d*5],[x+s*5.8,41,lean+d*2]);
          line(edge,.26,[x-s*4,38,lean+d*5],[x-s*4,41,lean+d*3],[x-s*3,43,lean]);
        }
        for(let j=-1;j<=1;j++) flow(edge,[[x+s*3,40,lean+j*3,1.48],[x+s*4,42,lean+j*4,1.21],
          [x+s*(j?7:5),j?45:48,lean+j*5,0]]);
        gem(flame,x,40,lean+6.46,1.16);
      }
      if(storm) {
        lightning(x,40,-2,s);
        line(trim,.45,[0,37,6],[x,40,5],[x+s*5,43,0],[x,41,-4],[0,37,-7]);
        oval(trim,x,40,5,1.64,1.64,.8);
        oval(0x6690ac,x,40,5.6,1.12,1.12,.62);
      }
    }

    if(dual) {
      const pt=(u:number,v:number):Point=>[a+s*(u*.69-v*.61),b+u*.58+v*.78,c+u*.48];
      sweep(hide,[[...pt(-5,0),1],[...pt(6,0),1]],16);
      for(let j=-5;j<=2;j++) sweep(j===-5?trim:ash,[[...pt(j,0),1.08],[...pt(j+.28,0),1.08]],16);
      flow(trim,[[...pt(3,-4),0],[...pt(4,0),1.14],[...pt(3,4),0]]);
      if(brute) {
        panel(0x807980,[pt(4,2),pt(16,3),pt(22,5),pt(22,-4),pt(5,-4)],1.2*s);
        panel(0xb34733,[pt(5,-2),pt(22,-2),pt(22,-5),pt(5,-5)],s*.7);
        line(edge,.36,pt(4,2),pt(16,3),pt(22,5));
        flow(edge,[[...pt(22,5),.44],[...pt(23,1),.87],[...pt(22,-4),.84],[...pt(20,-7),0]]);
        for(let j=0;j<7;j++) {
          const u=5+j*2.3;
          panel(0xd74e30,[pt(u,-4),pt(u+2.3,-4),pt(u,-6)],s*.45);
          if(j%3===0) oval(black,...pt(u+1,1),.76,.76,1.25);
        }
      } else {
        panel(voidLight,[pt(4,1),pt(12,.6),pt(22,4),pt(15,-1),pt(5,-2)],.85*s);
        flow(emission+0xebbcff,[[...pt(4,-2),.34],[...pt(14,-1),.46],[...pt(22,4),0]]);
        for(const j of [6,12]) flow(voidLight,[[...pt(j,0),.61],[...pt(j+2,1),.52],[...pt(j+1,3),0]]);
      }
    } else if(staff) {
      flow(wild?0x875332:dead?0x977150:iron,[[a+3,1,7,.8],[a+1,21,9,1],[a,b,c,1.1],[a-3,49,10,1.19]]);
      for(let j=0;j<6;j++) {
        const u=a-1.3-j*.23;
        sweep(dead?bone:wild?hide:trim,[[u,38+j*1.6,10,1.47],[u-.12,38.82+j*1.6,10,1.52]],16);
      }
      for(const d of sides) {
        if(wild) flow(0x986039,[[a-3,46,10,1.6],[a-3+d*4,53,10,1.32],[a-3+d*3,58,10,.89],[a-4+d*2,62,10,0]]);
        if(dead) flow(bone,[[a-3+d*3,56,10,1.61],[a-3+d*6,54,10,1.45],[a-3+d*6,50,10,.9],[a-3+d*4,47,10,0]]);
        if(storm) lightning(a-3,47,10,d);
      }
      if(dead) skull(a-3,54,10,4.25,bone);
      else {
        gem(wild?soul:spark,a-3,54,10,wild?2.45:3.6);
        gem(emission+0xf8ffdf,a-3,54,12,wild?1.13:1.8);
      }
      if(wild) for(let j=0;j<2;j++) flow(bone,[[a-5,51,10,.3],[a-6-j*2,46,10,1.25],[a-8-j*2,40+j*2,10,0]]);
    } else if(caster) {
      joint('halo',[x,39,lean],s);
      if(dead) skull(a,b+7,c,3.65,soul);
      for(let j=-1;j<=1;j++) {
        if(dead) flow(soul,[[a+j*2,b+8,c,1.2],[a+j*3,b+12,c,.88],[a+j*3-1,b+15,c,.47],[a+j*4,b+17,c,0]]);
        else lightning(a+j*2,b+1,c,j||1);
      }
    }
  }
  if(elf) {
    torso();
    for(const s of sides) {
      flow(gold,[[10,36,21,.87],[11,36+s*7,22,1.14],[10,36+s*12,21,1],[6,36+s*19,16,.68],[7,36+s*23,17,0]]);
      flow(silver,[[11,36+s*6,22,1.19],[10.4,36+s*11,21.65,1.12],[6,36+s*19,16,.51]]);
      for(let j=0;j<4;j++) sweep(gold,[[10,36+s*j,21,1.06],[10,36+s*(j+.48),21,1.06]],16);
    }
    joint('bowstring',[6,36,16]);
    for(const s of sides) sweep(0xbde9ff,[[6,36+s*21,16,.13],[-2,36,7,.13]],6);
    joint('arrow',[-2,36,7]);
    sweep(frost,[[-2,36,7,.31],[16,36,28,.32],[16.1,36,28.1,1.54],[19,36,31.5,0]],12);
  }
  // Turn the archer's whole stance so the drawn arrow tracks the live aim.
  if(elf) {
    const turn=Math.atan2(12,14), ca=Math.cos(turn), sa=Math.sin(turn);
    for(const part of parts) {
      const {xyz,pivot}=part;
      for(let i=0;i<xyz.length;i+=3) {
        const x=xyz[i], z=xyz[i+2];
        xyz[i]=x*ca-z*sa;
        xyz[i+2]=z*ca+x*sa;
      }
      const [x,,z]=pivot;
      pivot[0]=x*ca-z*sa;
      pivot[2]=z*ca+x*sa;
    }
  }
  return parts;
}
