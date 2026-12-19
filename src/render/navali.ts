import { curve, type Ring } from './heroCurve';
import { buildFigure } from './heroRig';
import { sculpt, type Point, type Sculpture } from './monsterSculpt';
import { emission } from './monsterModels';
import { bakeSculpture } from './monsterSprite';

const silver=0xd6e2eb, pewter=0x9993c4, velvet=0x30243e, silk=0x534062, shadow=0x191426;
const skin=0xe6c6ef, hair=0x151321, shine=0x38334d, bone=0xeee7fa;
const soul=emission+0xa1eeff, mist=emission+0x68b5d3, ruby=emission+0xff104b;
const sides=[-1,1];
const scale=1.28;
let sculpture:Sculpture;

export function navaliModel() {
  if (sculpture) return sculpture;
  const {parts, joint, sweep, oval}=sculpt(true);
  function flow(color:number, path:Ring[]) {
    sweep(color,curve(path),24,true);
  }
  function thread(color:number, r:number, ...points:Point[]) {
    sweep(color,curve(points.map(p=>[...p,r]),3),8);
  }
  function jewel(color:number,x:number,y:number,z:number,r:number) {
    sweep(color,[[x,y-1.6*r,z,0],[x,y,z,r],[x,y+1.6*r,z,0]],6,true);
  }

  // Local coordinates let the spirits look inward and the belt skulls face out.
  function skull(x:number,y:number,z:number,r:number,yaw=0,ghost=false) {
    const c=ghost?soul:bone, socket=ghost?0x324764:shadow;
    function lump(color:number,u:number,v:number,w:number,a:number,b:number,d:number) {
      oval(color,x+r*(u*Math.cos(yaw)+w*Math.sin(yaw)),y+r*(v+.38*w),
        z+r*(w*Math.cos(yaw)-u*Math.sin(yaw)-.38*v),r*a,r*b,r*d);
    }
    if(ghost) {
      flow(c,[[x,y-.72*r,z,0],[x,y-.38*r,z,.78*r],[x,y+.27*r,z,r],
        [x,y+.98*r,z,.7*r],[x,y+1.25*r,z,0]]);
    } else lump(c,0,.25,0,1,1,.92);
    lump(c,0,-.52,.38,.72,.44,.53);
    for(const s of sides) {
      lump(c,.68*s,-.22,.45,.24,.25,.3);
      lump(socket,.38*s,.02,.74,.34,.36,.25);
      for(const u of [.14,.41]) lump(c,s*u,-.89,.59,.12,.23,.17);
    }
    lump(socket,0,-.43,.88,.15,.2,.17);
  }

  // Pleated train, with two embroidered bands sweeping away from the clasp.
  function skirt(a:number,t:number):Point {
    const r=6.6+13*t*t+(.24+1.1*t)*Math.cos(14*a+t);
    return [r*Math.sin(a),26-25*t+.8*t*Math.cos(7*a),r*.76*Math.cos(a)-3*t*t];
  }
  const gown=parts[0];
  for(let i=0;i<=24;i++) for(let j=0;j<=112;j++) {
    const k=gown.colors.length;
    gown.xyz.push(...skirt(j*Math.PI/56,i/24));
    gown.colors.push(i===23?0x6a385e:j%8<3?velvet:shadow);
    if(i&&j) gown.indices.push(k-114,k-113,k,k-114,k,k-1);
  }
  for(const s of sides) {
    const sash=(t:number,u=0):Point=>{
      const [x,y,z]=skirt(s*(.29+.59*t),t);
      return [x+s*u,y+.3,z+1.35];
    };
    flow(silk,Array.from({length:13},(_,i):Ring=>[...sash(i/12),1.27,.53]));
    for(let i=1;i<10;i++) {
      const t=i*.098;
      const mark=(v:number,u:number):Point=>{
        const [x,y,z]=sash(t+v,u);
        return [x,y,z+.54];
      };
      thread(pewter,.1,mark(-.025,0),mark(.025,0));
      thread(pewter,.1,mark(-.013,-.6),mark(i%2?.014:0,0),mark(-.013,.6));
    }
  }

  flow(velvet,[[0,21,0,7,5.6],[0,29,0,5.4,4],[0,35,0,7.6,5],[0,39,0,8,4.2]]);
  flow(skin,[[0,35,0,7.4,4.8],[0,39,0,8.2,4.9],[0,42,0,3.2,3],[0,46,0,2.7]]);
  flow(shadow,[[0,24,0,6.9,5.5],[0,27,0,6,4.9],[0,30,0,5.9,4.5]]);
  sweep(pewter,[[0,41.5,0,3.7],[0,43.2,0,3.1]],24,true);
  for(const s of sides) {
    const x=s*3.48;
    flow(skin,[[x,33,4,2,2],[x,36,5,3.85,4],[x,39,4,3.5,3.9],[x,41,2,2,2]]);
    flow(velvet,[[x,31.4,3,2.6,2.1],[x,34,4.7,4.12,4.1],[x,37,5,4.03,4.19]]);
    sweep(silk,curve([[0,34,8,.6],[s*2,36.4,9,1],[s*5,38,8.7,1.15],[s*8,40,3,.8]]),14);
    for(let i=1;i<=4;i++) jewel(silver,s*(i+.5),36+i*.45,10,.21);
    for(const y of [26,28]) thread(pewter,.13,[s*6,y,2],[s*4,y+1,4],[s*2,y+3,5.4]);
    thread(silver,.19,[s*6,41,2],[s*4,41.4,5],[0,39,7.6]);
    thread(pewter,.27,[s*3,42,2],[s*2,42.4,4],[0,41,5.6],[0,39,7.6]);
    thread(pewter,.27,[s*7,25,0],[s*5,24,4],[0,23,6]);
    for(let i=1;i<=8;i++) oval(silver,s*i*.76,20+i*i*.053,6.8-i*i*.04,.25,.26);
    skull(s*4.9,24,4.3,1.34,s*.46);

    // Bare shoulders, folded bell sleeves and splayed fingertips.
    sweep(skin,curve([[s*6,39,0,2],[s*9,39,0,3.2],[s*11,34,1,2.5]]),20);
    skull(s*10,41.8,4,1.79,s*.29);
    sweep(silver,curve([[s*8,40,4,.75],[s*11,40.5,4,.6],[s*13,44,3,0]]),10);
    sweep(velvet,curve([[s*10,36,1,3.3],[s*12,32,1,3.2],[s*13,29,3,2.8],
      [s*16,26,5,3.8],[s*20,23,8,4.65]]),24);
    flow(velvet,[[s*18,9,2,0],[s*18,16,5,3.5],[s*18,22,6,4.8],[s*16,28,5,2]]);
    thread(silk,.84,[s*6,38,4],[s*10,35,4.5],[s*13,34,2]);
    for(let i=0;i<6;i++) oval(silver,s*(8+i*.85),37-i*.35,3.5,.3,.3);
    // Follow the plane of the last sleeve section, perpendicular to (4,-3,3).
    function hem(a:number,inset=0):Point {
      const u=4.72*Math.sin(a), v=4.72*Math.cos(a);
      return [s*(20+.6*u-.412*v-.686*inset),23+.8*u+.309*v+.514*inset,
        8+.857*v-.514*inset];
    }
    thread(pewter,.22,...Array.from({length:25},(_,i)=>hem(i*Math.PI/12)));
    for(let i=-1;i<6;i++) {
      const a=i*.34;
      thread(silver,.12,hem(a-.1,.77),hem(a+.1,1.52));
      thread(silver,.1,hem(a-.1,1.52),hem(a+.1,.77));
    }
    sweep(skin,curve([[s*19,24,7,1.45],[s*21,23,9,1.25],[s*23,22,10,1.6],[s*24,21,11,1.1]]),16);
    for(let j=0;j<4;j++) {
      const z=9+j*.79;
      sweep(skin,curve([[s*23,22,z,.42],[s*25,21.5-j*.35,z+.3,.36],
        [s*(28-j*.7),20-j*.57,z+1,0]]),8);
    }
    thread(skin,.43,[s*22,22,11],[s*22,21,12],[s*21.6,20,13]);
  }
  skull(0,23,6.4,1.42);
  jewel(silver,0,39,7.6,.8);
  jewel(pewter,0,34,9,.84);

  joint('head',[0,44,0]);
  flow(hair,[[0,38,-3,8,3],[0,48,-2,8,6],[0,54,0,6.8,5],[0,57,0,0]]);
  flow(skin,[[0,43.5,4,1.5,2],[0,45,3,3.6,3.5],[0,49,2,5.3,5.1],[0,53,1,5,4.7],[0,55,0,1]]);
  flow(skin,[[0,46.9,6.7,.34,.33],[0,47.3,7,.55,.72],[0,49.5,6.6,.4,.35]]);
  oval(0x44112f,0,45.75,6.9,1.14,.33,.45);
  for(const s of sides) {
    thread(shadow,.54,[s*.7,48.6,7.1],[s*2.15,49,6.95],[s*4.45,49.8,5.8]);
    sweep(ruby,curve([[s*.82,48.58,7.49,0],[s*2,48.84,7.36,.44],[s*3.55,49.29,6.99,0]]),12);
    oval(soul,s*2,48.99,7.75,.14,.15);
    thread(shadow,.22,[s*.85,50,7],[s*2.6,50.7,6.4],[s*4,50.6,5.6]);
    sweep(skin,[[s*4,47,2,1.5],[s*8,50,2,0]],12);
    jewel(silver,s*5.5,45,5,.62);

    // Center part, long face-framing locks and windblown outer strands.
    for(let i=0;i<4;i++) {
      const path:Ring[]=[[0,54+i*.32,5-i,1.1],[s*2.7,55+i*.28,5.7-i,1.63],
        [s*(5+i),51,5.6-i,1.6],[s*(6+i*2),45,4-i*2,1.19],
        [s*(5+i*3),39,6-i*3,.83],[s*(8+i*3),31,8-i*4,.46],[s*(6+i*4),25+i,9-i*4,0]];
      sweep(i%2?0x242034:hair,curve(path),14);
      sweep(shine,curve(path.map(([x,y,z,r]):Ring=>[x,y+.54*r,z+.84*r,r*.12])),6);
    }
    for(let i=0;i<3;i++) {
      sweep(i===1?shine:hair,curve([[s*5,51,2,1.5],[s*10,47-i*2,0,1.2],
        [s*(17+i),43-i*3,-2,.85],[s*(21-i),36-i*3,-1,.44],[s*(18-i),29-i,1,0]]),10);
    }
    sweep(shine,curve([[s*.6,54,6,.47],[s*3,54,7,.54],[s*5,51,7,.38],
      [s*10,48,5,.25],[s*17,45,2,0]]),8);
    sweep(hair,curve([[s*6,53,0,2],[s*9,55,0,1.76],[s*11,59,0,0]]),16);
    sweep(silver,curve([[s*5,54,1,1],[s*5,57,1,.65],[s*4,59,1,0]]),12);
    skull(s*6.8,54,3.4,2.1,s*.21);
    thread(silver,.14,[s*7,53,3],[s*10,51,2],[s*12,53,1]);
    jewel(silver,s*12,51.5,1,.58);
  }
  jewel(shadow,0,51.7,7,.71);
  jewel(soul,0,51.7,7.35,.46);
  jewel(silver,0,58,1,.87);
  const head=parts.at(-1)!;
  for(let i=0;i<head.xyz.length;i+=3) {
    const y=head.xyz[i+1], z=head.xyz[i+2];
    head.xyz[i+1]=.866*y+.5*z;
    head.xyz[i+2]=.866*z-.5*y;
  }

  for(const s of sides) {
    const y=s<0?51:46;
    joint('wing',[s*21,y,6],s);
    sweep(mist,curve([[s*22,y,5,2.25],[s*28,y-s*2,4,1.12],[s*32,y-8,3,.9],
      [s*30,34-s*3,4,.63],[s*24,31-s*3,9,.35],[s*16,31-s*3,12,0]]),16);
    skull(s*21,y,6,3.65,-s*.64,true);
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
  const [,head,left,right]=figure.children;
  figure.children.forEach((mesh,i)=>{
    mesh.matrixAutoUpdate=true;
    mesh.position.set(...parts[i].pivot);
  });
  return { update(t:number) {
    head.rotation.y=.12*Math.sin(.85*t);
    head.rotation.x=.035*Math.cos(1.7*t);
    left.position.y=parts[2].pivot[1]+1.6*Math.sin(1.6*t);
    right.position.y=parts[3].pivot[1]+1.6*Math.cos(1.6*t);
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
