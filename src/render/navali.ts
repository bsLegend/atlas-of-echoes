import { curve, type Ring } from './heroCurve';
import { buildFigure } from './heroRig';
import { sculpt, type Point, type Sculpture } from './monsterSculpt';
import { emission } from './monsterModels';
import { bakeSculpture } from './monsterSprite';

const gold=0xe0b66a, bronze=0x9c5e33, velvet=0x351752, silk=0x713694, shadow=0x160d2c;
const skin=0xd38c70, hair=0xd3bee6, light=emission+0x80eaff, violet=emission+0xbb79ff;
const sides=[-1,1];
const scale=1.28;
let sculpture:Sculpture;

export function navaliModel() {
  if (sculpture) return sculpture;
  const {parts, joint, sweep, panel, oval}=sculpt(true);
  function flow(color:number, path:Ring[]) {
    sweep(color,curve(path),32,true);
  }
  function thread(color:number, r:number, ...points:Point[]) {
    sweep(color,curve(points.map(p=>[...p,r]),3),8);
  }
  function jewel(color:number,x:number,y:number,z:number,r:number) {
    sweep(color,[[x,y-1.6*r,z,0],[x,y,z,r],[x,y+1.6*r,z,0]],6,true);
  }

  // A scalloped train with gold piping that follows the folds.
  function skirt(a:number,t:number):Point {
    const r=6+10*t*t+(.25+t)*Math.cos(14*a+t);
    return [r*Math.sin(a),27-26*t+.8*t*Math.cos(7*a),r*.82*Math.cos(a)-3*t*t];
  }
  const gown=parts[0];
  for(let i=0;i<=24;i++) for(let j=0;j<=112;j++) {
    const k=gown.colors.length;
    gown.xyz.push(...skirt(j*Math.PI/56,i/24));
    gown.colors.push(i===23||i===20?gold:j%8<3?velvet:silk);
    if(i&&j) gown.indices.push(k-114,k-113,k,k-114,k,k-1);
  }
  for(const s of sides) {
    for(let i=0;i<5;i++) {
      const a=s*(.26+i*.57);
      thread(gold,.15,skirt(a,.94),skirt(a-.16,.77),skirt(a,.58),skirt(a+.16,.77),skirt(a,.94));
      jewel(violet,...skirt(a,.77),.48);
    }
    thread(bronze,.35,skirt(.36*s,0),skirt(.38*s,.42),skirt(.62*s,.75),skirt(.83*s,1));
  }
  flow(velvet,[[0,21,0,7,5.6],[0,29,0,5.4,4],[0,35,0,7.6,5],[0,39,0,8,4.2]]);
  flow(skin,[[0,35,0,7.4,4.8],[0,39,0,8.2,4.9],[0,42,0,3.2,3],[0,46,0,2.7]]);
  flow(shadow,[[0,24,0,6.9,5.5],[0,27,0,6,4.9],[0,30,0,5.9,4.5]]);
  for(const y of [24,29,42]) {
    const r=y===42?3.5:y===24?7.2:6.1;
    sweep(gold,[[0,y,0,r,r*.81],[0,y+.72,0,r,r*.81]],32,true);
  }
  for(const s of sides) {
    // Sweetheart neckline and fitted brocade cups.
    const x=s*3.48;
    flow(skin,[[x,33,4,2,2],[x,36,5,3.85,4],[x,39,4,3.5,3.9],[x,41,2,2,2]]);
    flow(silk,[[x,31.4,3,2.6,2.1],[x,34,4.7,4.12,4.1],[x,36,5,4.03,4.19]]);
    thread(gold,.34,[0,34.4,7],[x*.5,36,8.85],[x,36.4,9.12],[s*6,36.8,8.2],[s*8,40,3]);
    thread(gold,.26,[0,27,5],[s*3,31,5.8],[s*6,33,7.5],[s*7.4,36,6.4]);
    thread(gold,.24,[s*6,26,2],[s*4,24,4.8],[0,21,6]);
    for(let i=0;i<4;i++) jewel(gold,s*(i+1),23+i*.45,5.75-i*.22,.38);
    // Draped sleeves taper to bracelets and upturned hands.
    sweep(velvet,curve([[s*8,39,0,3],[s*10,37,0,3.5],[s*12,32,1,2.8],
      [s*13,29,4,3.6],[s*12,30,8,2.6],[s*10,32,12,1.55]]),20);
    flow(silk,[[s*14,12,-2,.15],[s*13,22,1,2.7],[s*13,29,4,3.45]]);
    thread(gold,.32,[s*14,12,-2],[s*15.8,23,1],[s*16,29,4],[s*14,31,7]);
    for(const y of [38,39.3,40.5]) {
      const w=4.8-(y-38)*.7;
      sweep(gold,[[s*9,y,0,w],[s*9,y+.54,0,w-.2]],20,true);
      oval(velvet,s*9,y+.6,0,w-.3,1.2,w-.3);
    }
    jewel(violet,s*10,40,3.6,1);
    sweep(skin,curve([[s*11,31,10,1.6],[s*9,33,13,1.25],[s*7,33,14,1.52]]),16);
    for(const d of [0,1.4]) sweep(gold,[[s*(11-d),31+d,10+d,2],[s*(10.6-d),31.4+d,10.4+d,2]],16);
    for(let j=0;j<4;j++) {
      const z=13+j*.78;
      thread(skin,.41,[s*7.5,33,z],[s*5.7,33.5,z+.4],[s*(4.4+.22*j),34.45,z+.3]);
    }
    thread(skin,.56,[s*8,33,13],[s*7,34.7,12.6],[s*6,35,12.8]);
  }
  jewel(gold,0,26,5.4,2.2);
  jewel(light,0,26,6.4,1.35);
  jewel(violet,0,40,5,1.1);

  // The face tilts up toward the game camera inside the open hood.
  joint('head',[0,44,0]);
  flow(velvet,[[0,40,-4,8,3],[0,48,-3,9,5],[0,55,-3,7,5],[0,59,-2,0]]);
  oval(silk,0,55,2.5,4,3.8,3.3);
  flow(skin,[[0,43.5,4,1.5,2],[0,45,3,3.6,3.5],[0,49,2,5.3,5.1],[0,53,1,5,4.7],[0,55,0,1]]);
  flow(skin,[[0,46.9,6.7,.44,.33],[0,47.3,7,.73,.85],[0,49.5,6.6,.4,.35]]);
  oval(0x812d52,0,45.75,6.9,1.32,.37,.45);
  for(const s of sides) {
    thread(shadow,.42,[s*.7,48.6,7.1],[s*2.15,49,6.95],[s*4.45,49.8,5.8]);
    oval(light,s*2.1,48.74,7.05,1.13,.37,.36);
    thread(shadow,.22,[s*.85,50,7],[s*2.6,50.7,6.4],[s*4,50.6,5.6]);
    for(let i=0;i<3;i++) {
      const x=s*(5.2+.67*i);
      sweep(i===1?0x987db5:hair,curve([[x,52,3,.8],[x,47,5,1],[x+s,43,5.2,1.1],
        [x,39,6.5,.76],[x+s*1.6,35-i,5,0]]),12);
    }
    jewel(gold,s*5.6,45,6.4,.84);
    jewel(light,s*5.6,43.4,6.4,.5);
    const rim:Point[]=[[0,56,6],[s*5,54,6.6],[s*7.7,49,5],[s*8.6,44,4],[s*10.6,40,1]];
    sweep(silk,curve(rim.map(([x,y,z])=>[x,y,z-3,3.3])),20);
    thread(gold,.52,...rim);
    thread(bronze,.26,...rim.map(([x,y,z]):Point=>[x*1.08,y+.8,z-.2]));
    thread(gold,.2,[0,51.3,7],[s*3,52.4,6.3],[s*6,53,6]);
    // Crescent finials and constellation halo.
    sweep(gold,curve([[s*7,50,0,1.3],[s*10,54,-1,1.54],[s*11,58,-1,.87],[s*10,62,0,0]]),12);
  }
  jewel(gold,0,53,7,1.9);
  jewel(violet,0,53,8,1.24);
  const head=parts.at(-1)!;
  for(let i=0;i<head.xyz.length;i+=3) {
    const y=head.xyz[i+1], z=head.xyz[i+2];
    head.xyz[i+1]=.94*y+.342*z;
    head.xyz[i+2]=.94*z-.342*y;
  }

  joint('halo',[0,48,-6]);
  const arc:Point[]=[];
  for(let i=0;i<=48;i++) {
    const a=i*Math.PI/24, x=17*Math.cos(a), y=48+17*Math.sin(a);
    arc.push([x,y,-6]);
    if(i%4===0 && i!==48) jewel(i%8?gold:light,x,y,-6,.76);
  }
  thread(gold,.34,...arc);

  joint('grip',[0,35,15]);
  flow(0x7436b5,[[0,32,15,0],[0,33,15,2.24],[0,35,15,3],[0,37,15,2.24],[0,38,15,0]]);
  oval(light,-.95,36.3,17.45,.64,.64);
  oval(violet,.4,35,17.95,.36,.36);
  const orbit:Point[]=[];
  for(let i=0;i<=32;i++) {
    const a=i*Math.PI/16;
    orbit.push([4*Math.cos(a),35+1.5*Math.cos(a),15+4*Math.sin(a)]);
  }
  thread(violet,.14,...orbit);
  for(const s of sides) {
    joint('wing',[s*20,36,6],s);
    const pos=(u:number,v:number,w:number):Point=>[s*20+u+s*.32*v,36+v,6-.36*v+w];
    for(const [color,r,z] of [[gold,3,0],[shadow,2.6,.4],[velvet,2.1,.8]]) {
      panel(color,[pos(-r,-1.62*r,z),pos(r,-1.62*r,z),pos(r,1.62*r,z),pos(-r,1.62*r,z)],.18);
    }
    panel(light,[pos(0,2,1),pos(1,0,1),pos(0,-2,1),pos(-1,0,1)],.15);
    for(const y of [-3,3]) oval(gold,...pos(0,y,1),.42,.42);
  }
  sculpture=parts;
  return parts;
}

let template:ReturnType<typeof buildFigure>;
export function buildNavali(group) {
  const parts=navaliModel();
  template ??= buildFigure(parts);
  const figure=template.modelGrp.clone();
  figure.position.y=12.5;
  figure.scale.setScalar(scale);
  group.add(figure);
  const [,head,halo,orb,left,right]=figure.children;
  figure.children.forEach((mesh,i)=>{
    mesh.matrixAutoUpdate=true;
    mesh.position.set(...parts[i].pivot);
  });
  return { update(t:number) {
    head.rotation.y=.12*Math.sin(.85*t);
    head.rotation.x=.035*Math.cos(1.7*t);
    halo.rotation.z=t*.12;
    orb.position.y=35+.48*Math.sin(2*t);
    left.position.y=36+1.8*Math.sin(1.6*t);
    right.position.y=36+1.8*Math.cos(1.6*t);
  }};
}

export function bakeNavali(ctx:CanvasRenderingContext2D) {
  const k=ctx.canvas.width/96;
  bakeSculpture(ctx,navaliModel(),({xyz,pivot},points)=>{
    for(let i=0;i<xyz.length;i+=3) {
      const x=xyz[i]+pivot[0], y=xyz[i+1]+pivot[1], z=xyz[i+2]+pivot[2];
      points.push({x:k*(48+x*scale),y:k*(74-scale*(y*.81-z*.586)),d:k*scale*(z*.81+y*.586)});
    }
  });
}
