import { makeMantledHero, plateMetals } from './mantledHeroes';
import { curve, type Ring } from './heroCurve';
import { makeDualWielder } from './dualWieldModels';
import { sculpt, type Point } from './monsterSculpt';
import { emission } from './monsterModels';

const sides = [-1, 1];
const black=0x100e19, hide=0x503329, gold=0xe0b66a, silver=0xd6e2eb;
const iron=0x59535a, edge=0xb3a59b, skin=0xd99b7c;
const frost=emission+0x42caff;
export const heroMetals = new Set([...plateMetals,iron,edge,gold,silver,0x899da6,0x504973,0x9993c4,0x807980]);
// Y up, +Z forward. Keep all fittings in the batch of the joint they follow.
export function makeHero(id:string) {
  if(id==='berserker'||id==='assassin') return makeDualWielder(id);
  if(id!=='ranger') return makeMantledHero(id);
  const {parts, joint, torso, sweep, panel}=sculpt(true);
  const cloth=0x35646a, armor=0x899da6, trim=gold, width=6.5;
  const shoulder=width+1, lean=0;
  const h=48, z=lean+1;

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

  for(const s of sides) {
    const hip=s*3.6, foot=s*(6.5), knee=(foot+hip)/2+s;
    const w=2.7, f=s*1.6, k=f+1.5;
    joint('leg',[hip,24,0],s);
    flow(0x486063,[[knee,10,k,w*.76],[knee,14,k,w],
      [hip*.4+knee*.6,18,k*.63,w*1.17],[hip,23,0,w*1.14],[hip,26,0,w*.86]],true);
    const boot=armor;
    flow(boot,[[foot,1,f,w*.71],[foot,5,f,w*.65],[knee,10,k,w*.91],[knee,13,k,w*.84]],true);
    const toe=foot+s*.9;
    sweep(black,[[toe,0,f+1,w*.83,w*1.38],[toe,.84,f+1,w*.93,w*1.43]],24,true);
    flow(boot,[[toe,.79,f+1,w*.93,w*1.43],[toe,1.7,f+1,w*.92,w*1.42],
      [toe,2.6,f+.6,w*.83,w*1.17],[foot,4,f,w*.67,w*.74]],true);
    for(let j=0;j<2;j++) {
      const t=j*.13, x=foot+(knee-foot)*t, b=f+(k-f)*t;
      sweep(j===0?trim:hide,[[x,3.8+j*.92,b,w*(.74+t*.4)],[x,4.35+j*.92,b,w*(.77+t*.4)]],18,true);
    }
    const front=k+w*.88;
    panel(armor,[[knee-2,14,front],[knee+2,14,front],[foot+1.6,4,f+w*.68],[foot-1.6,4,f+w*.68]]);
    for(const d of sides) line(trim,.19,[knee+d*2,12,front],[foot+d*1.45,4.5,f+w*.71]);
    for(const layer of [0,1]){
      const r=w*(.94-.17*layer), b=front+layer*.34;
      panel(layer?armor:trim,[[knee,13+r,b],[knee-r*.84,13,b],[knee,13-r,b+.3],[knee+r*.84,13,b]],1.15);
    }
  }
  torso();
  flow(armor,[[0,21,0,5,4],[0,25,0,6.6,4.8],[0,29,lean*.4,width*.77,4.5],
    [0,36,lean,width,5.5],[0,39,lean,width*.95,4.7],[0,41,lean,3.6,3],[0,45,lean,2.9]],true);

  // The mantle uses continuous pleats, with embroidery following
  // the same surface even at the crest of a fold.
  function drape() {
    const b=parts[parts.length-1], rows=26, cols=80;
    const surface=(u:number,t:number):Point=>{
      const hem=5+u*u*3;
      const fold=(.35+t)*Math.cos(11*u+t*2);
      return [u*(7+t*6)+t*t,41+(hem-41)*t,
        lean-5-8*t+4*u*u+fold];
    };
    for(let i=0;i<=rows;i++) for(let j=0;j<=cols;j++) {
      const t=i/rows, u=2*j/cols-1, p=surface(u,t), k=b.colors.length;
      b.xyz.push(p[0]-b.pivot[0],p[1]-b.pivot[1],p[2]-b.pivot[2]);
      b.colors.push((i===rows||!j||j===cols)?trim:cloth);
      if(i&&j) b.indices.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1);
    }
    {
      const thread=0xc2aa69;
      for(let j=-3;j<=3;j++) {
        const u=j*.26;
        line(thread,.14,surface(u,.96),surface(u-.07,.9),surface(u,.81),surface(u+.07,.9),surface(u,.96));
        line(thread,.14,surface(u,.89),surface(u,.78),surface(u+.03,.73));
      }
      for(const s of sides) line(trim,.19,...Array.from({length:15},(_,j)=>surface(s*.97,j/14)));
    }
  }
  const hem=9;
  for(const s of sides) {
    panel(armor,[[s*3,27,4],[s*7,27,3],[s*11,18,4],[s*4,20,6]]);
    line(trim,.31,[s*3,27,5],[s*7,21,5.5],[s*11,18,4]);
    line(trim,.28,[s*3,26,5],[s*3.6,hem+4,10],[0,hem,10]);
  }
  panel(cloth,[[-3,26,5],[3,26,5],[3.6,hem+4,10],[0,hem,10],[-3.6,hem+4,10]]);
  for(let j=-2;j<=2;j++) flow(cloth,[[j,25,5.5,.55],[j*1.3,18,8,.64],[j*1.5,hem+Math.abs(j)*1.7,10,0]]);
  gem(trim,0,hem+4,10.6,.72);
  for(let i=0;i<3;i++) {
    const y=25+i*1.15;
    sweep(hide,[[0,y,0,7.5,5.85],[0,y+.95,0,7.5,5.85]],28,true);
    sweep(0x302126,[[0,y+.95,0,7.57,5.9],[0,y+1.15,0,7.57,5.9]],28,true);
  }
  for(let j=0;j<2;j++){
    const r=2.5-j*.55,b=6+j*.4;
    panel(j?armor:trim,[[0,27+r,b],[-r,28,b],[-r,26,b],[0,27-r,b],[r,26,b],[r,28,b]],.88);
  }
  gem(trim,0,27,7.42,.84);

  for(const s of sides) {
    oval(armor,s*width*.43,36,lean+3.1,width*.56,3.8,2.85);
    for(let j=0;j<3;j++) line(j===1?trim:cloth,j===1?.26:.52,
      [0,30+j*1.35,lean+5.25],[s*width*.54,34+j*1.4,lean+6],[s*width,39+j,lean+2]);
  }
  gem(frost,0,36,6.45,.92);
  const headStart=parts[0].xyz.length;
  oval(0xe4b773,0,h+1.6,z-.8,4.72,5.4,4.55);
  for(const s of sides){
    flow(skin,[[s*4,h,z,1.2],[s*7,h+2,z-2,0]]);
    for(let j=0;j<4;j++) flow(j%2?0xd4a164:0xf9d98e,[[s*j,h+6,z,1.3],[s*(j+1),h+3,z+2,1.11],
      [s*(j*.44+3),h-2,z+1,.98],[s*3,h-10,z+3,0]]);
    line(gold,.51,[0,h+1,z+5.3],[s*4,h+2,z+3.4],[s*5,h+2,z],[s*3,h+2,z-4],[0,h+2,z-5.3]);
    flow(gold,[[0,h+1,z+5,.51],[s*2,h+2,z+4.8,.62],[s*3,h+5,z+3,0]]);
  }
  gem(frost,0,h+1,z+5.64,.52);
  const front=z+5;
  flow(0xf4be98,[[0,h-4.6,front-1,1,.88],[0,h-3,front-2,2.68,1.84],
    [0,h-.65,front-2.6,3.64,2.76],[0,h+2.6,front-2.9,3.52,2.8],[0,h+4,front-3,1.8,1.6]],true);
  flow(0xf2b292,[[0,h-1.6,front,.48],[0,h-1.2,front+.18,.53],[0,h+.7,front,.18]],true);
  line(0x8c4649,.14,[-.93,h-2.36,front-.24],[0,h-2.48,front-.09],[.93,h-2.36,front-.24]);
  for(const s of sides) {
    oval(0xf5dfcc,s*1.49,h-.2,front-.18,.78,.34,.23);
    oval(0x273446,s*1.45,h-.18,front+.01,.29,.34,.13);
    line(black,.13,[s*.76,h-.25,front+.13],[s*1.54,h+.09,front],[s*2.5,h+.16,front-.45]);
    line(hide,.16,[s*.63,h+.51,front+.12],[s*1.81,h+.88,front-.18],[s*2.66,h+.69,front-.86]);
  }

  {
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
  {
    joint('cape',[0,40,lean-4]);
    drape();
    torso();
  }
  {
    sweep(0xab7844,[[4,23,-12,2.1],[-6,43,-10,3.3]],24);
    for(let j=0;j<3;j++) sweep(gold,[[4-4.8*j,23+j*9.6,-12+j,2.4+j*.6],[3.5-4.8*j,24+j*9.6,-12+j,2.45+j*.6]]);
    for(let j=-2;j<=2;j++) {
      sweep(hide,[[-6+j,42,-10,.32],[-10+j*1.35,51-j%2,-10,.32]]);
      sweep(silver,[[-8+j,46,-10,.42],[-10+j*1.35,50-j%2,-10,.86],[-11+j*1.35,52-j%2,-10,0]]);
    }
  }

  for(const s of sides) {
    const x=s*shoulder;
    const hand:Point=s>0?[10,36,21]:[-2,36,7];
    const [a,b,c]=hand;
    const elbow:Point=s>0?[9,36,11]:[-14,37,2];
    joint('arm',[x,39,lean],s);
    const w=2.44;
    const fore=(t:number):Point=>[elbow[0]+(a-elbow[0])*t,elbow[1]+(b-elbow[1])*t,elbow[2]+(c-elbow[2])*t];
    flow(armor,[[x,39,lean,w],[x+s*2,35,lean+1,w*1.1],[...elbow,w*.85],[...fore(.25),w*.74]]);
    const cuff=armor;
    flow(cuff,[[...elbow,w*.87],[...fore(.23),w*1.08],[...fore(.7),w*.84],[a,b,c,1.56]]);
    for(const t of [.18,.27,.68,.78]){
      const r=w*(1.22-t*.42);
      sweep(t===.18||t===.78?trim:hide,[[...fore(t),r],[...fore(t+.061),r-.05]],18);
    }
    const glove=skin;
    oval(glove,a,b,c,1.83,2,1.79);
    for(let j=0;j<4;j++) {
      const v=b+(j-1.5)*.88;
      flow(glove,[[a+s*1.24,v,c,.43],[a+s*1.28,v,c+1.36,.51],[a-s*.77,v,c+1.68,.46],[a-s*1.32,v,c+.92,.33]]);
    }
    line(glove,.61,[a-s*1.31,b+1,c],[a-s*1.85,b+1,c+1],[a-s*.34,b+.63,c+1.63]);
    const r=3.86;
    for(let j=0;j<2;j++) {
      const y=37+j*2, u=x+s*(1-j), size=r-j*.37;
      flow(armor,[[u,y,lean,size,size],[u,y+.6,lean,size,size],[x,y+3,lean,size*.72],[x-s*1.4,y+4,lean,0]],true);
      sweep(trim,[[u,y,lean,size+.16],[u,y+.49,lean,size+.17]],28,true);
    }
  }
  {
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
  {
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
