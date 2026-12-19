import { sculpt, type Point } from './monsterSculpt';
import { emission } from './monsterModels';

const sides = [-1, 1];
const black=0x100e19, hide=0x58372a, bone=0xecd9ac, gold=0xe7b961, silver=0xd6e2eb;
const iron=0x494553, edge=0xaca4a0, ash=0x332e39, fur=0x805234, skin=0xd99b7c;
const flame=emission+0xff3915, soul=emission+0x0bb91c, spark=emission+0x5e4dff;
const voidLight=emission+0x7515f2, frost=emission+0x18afff;

// Y up, +Z forward. Keep all fittings in the batch of the joint they follow.
export function makeHero(id:string) {
  const {parts, joint, torso, sweep, oval, panel}=sculpt(true);
  const brute=id==='berserker', elf=id==='ranger', shade=id==='assassin';
  const wild=id==='druid', storm=id==='elementalist', dead=id==='witch';
  const caster=storm||dead, dual=brute||shade;
  const cloth=brute?0x812d26:elf?0x337579:shade?0x30264b:wild?fur:storm?0x67459a:ash;
  const armor=brute?iron:elf?0x9caebe:shade?0x494568:wild?hide:storm?0x393064:0x26232e;
  const trim=brute?edge:elf?gold:shade?0x8e88b4:wild||dead?bone:0xcbbae6;
  const width=brute?10:wild?8.6:shade?7.3:6.7;
  const shoulder=width+1, lean=shade?4:brute?1.5:0;
  const head=shade?45:48;
  function gem(c:number,x:number,y:number,z:number,r:number) {
    sweep(c,[[x,y-r*1.5,z,0],[x,y,z,r],[x,y+r*1.5,z,0]],6);
  }
  function skull(x:number,y:number,z:number,r:number,c:number) {
    oval(c,x,y,z,1.04*r,1.14*r,r);
    oval(c,x,y-.9*r,z+.43*r,.68*r,.62*r,.62*r);
    for(const s of sides) {
      oval(black,x+s*.42*r,y-.12*r,z+.87*r,.32*r,.36*r,.18*r);
      for(let j=0;j<2;j++) oval(c,x+s*(.13+.25*j)*r,y-1.42*r,z+.84*r,.1*r,.28*r,.16*r);
    }
    gem(black,x,y-.59*r,z+1.04*r,.16*r);
  }
  function lightning(x:number,y:number,z:number,s:number) {
    sweep(spark,[[x,y,z,.1],[x+2*s,y+4,z-1,.35],[x+s,y+5,z,.29],
      [x+4*s,y+9,z-2,.22],[x+3*s,y+11,z-2,.18],[x+6*s,y+14,z-4,0]],5);
  }

  // Weighted boots, greaves and flared knee guards.
  for(const s of sides) {
    const hip=s*(brute?5:3.6), foot=s*(shade?11:brute?9:6), knee=(foot+hip)/2;
    const w=brute?3.9:wild?3.5:2.9, z=s*(shade?4:1.6);
    joint('leg',[hip,24,0],s);
    sweep(wild?0x87725a:elf?0x465463:0x292333,[[knee,10,z,w*.76],[knee,15,z+1,w],
      [hip,21,0,w*1.14],[hip,26,0,w*.86]],14,true);
    sweep(wild?hide:armor,[[foot,2,z,w*.74],[foot,6,z,w*.69],[knee,11,z+1,w],[knee,13,z+1,w*.92]],14,true);
    sweep(black,[[foot,0,z+1,w*.89,w*1.38],[foot,1.5,z+1,w,w*1.5]],14,true);
    oval(wild?hide:armor,foot,2.1,z+1,w,2,w*1.5);
    sweep(trim,[[foot,4,z,w*.79],[foot,4.6,z,w*.8]]);
    if(!caster) {
      oval(trim,knee,13,z+w,2.45,3.55,1.1);
      oval(armor,knee,13,z+w+.5,2.12,3,1);
      gem(trim,knee,13.4,z+w+1.4,.86);
    }
  }
  torso();
  sweep(wild?skin:armor,[[0,21,0,6,4],[0,26,0,7,5],[0,30,lean*.4,6,4.6],
    [0,36,lean,width,6],[0,39,lean,width*.95,5],[0,41,lean,4,3],[0,45,lean,3]],20,true);
  // Overlapping skirt gores and embroidered centre panel.
  if(caster) {
    sweep(cloth,[[0,4,-2,12,10],[0,7,-2,12,10],[0,18,-1,8,7],[0,27,0,6,5]],24,true);
    for(let i=0;i<14;i++){
      const a=i*Math.PI/7, x=Math.sin(a),z=Math.cos(a);
      sweep(i%2?armor:cloth,[[12*x,dead?1+i%3:4,10*z-2,dead?0:2,1.3],
        [11*x,8,9*z-2,2.7,1.8],[8*x,17,7*z-1,2,1.35],[6*x,26,5*z,1.35,1]],10,true);
    }
  }
  const hem=caster?5:elf?10:shade?14:12;
  for(const s of sides) {
    panel(armor,[[s*3,27,4],[s*7,27,3],[s*11,hem+4,4],[s*4,hem+7,6]]);
    sweep(trim,[[s*4,27,5,.48],[s*7,hem+6,5,.48],[s*11,hem+4,4,.2]]);
    if(!dead) sweep(trim,[[s*3,26,5,.4],[s*4,hem+4,8,.4],[0,hem,8,.25]]);
  }
  panel(cloth,[[-3,26,5],[3,26,5],[4,hem+4,8],[0,hem,8],[-4,hem+4,8]]);
  gem(trim,0,hem+5,8.5,1.3);
  sweep(hide,[[0,25,0,7.7,5.9],[0,28.5,0,7.4,5.7]],20,true);
  oval(trim,0,27,6,3,3,1.25);
  oval(armor,0,27,6.6,2.4,2.4,1);
  gem(brute?flame:trim,0,27,7.6,1.35);

  for(const s of sides) {
    if(dead) {
      for(let j=0;j<5;j++) sweep(bone,[[0,39-j*1.65,5.6,.68],[s*4,37-j*1.65,5.7,.67],
        [s*(7-j*.25),38-j*1.6,2,.5],[s*6,39-j*1.6,-2,.1]]);
      for(let j=0;j<3;j++) sweep(bone,[[s*2,26-j*2,6,.45],[s*6,23-j*2,6,.74],[s*8,25-j*2,1,.28]]);
    } else {
      oval(wild?skin:armor,s*width*.43,36,lean+3.4,width*.56,4.2,3);
      for(let j=0;j<2;j++) sweep(j?trim:cloth,[[0,31+j*1.3,lean+5.8,.46],
        [s*width*.55,35+j*1.4,lean+6.4,.6],[s*width,39+j,lean+2,.45]]);
      if(brute) gem(flame,s*4,36,lean+6.5,1.65);
    }
    if(wild||brute) oval(hide,s*7,24,3,2.6,3,2);
  }
  if(dead) sweep(bone,[[0,30,5,.65],[0,39,6,1.2]]);
  if(storm||elf) gem(elf?frost:spark,0,36,6.4,1.7);

  // Hood, mask, crown and hair.
  const h=head, z=lean+1;
  if(shade||storm) {
    sweep(cloth,[[0,h-7,z,6,5],[0,h-1,z,6.6,6],[0,h+4,z-1,5.6,5.3],
      [0,h+7,z-2,3.4,3],[0,h+9,z-5,0]],20,true);
    oval(black,0,h,z+4,5,6,2.65);
    if(storm) oval(skin,0,h-.3,z+5.3,3.65,4.8,2);
    for(const s of sides) {
      sweep(trim,[[0,h+5,z+5,.42],[s*3.4,h+3,z+5.7,.46],[s*4.8,h,z+5,.44],
        [s*3.8,h-5,z+4.8,.45],[0,h-8,z+5,.25]]);
      sweep(shade?voidLight:black,[[s*.65,h-.6,z+(shade?6.6:7.25),.15],[s*2,h,z+(shade?6.5:7),.56],[s*3,h+.5,z+6.1,0]]);
    }
  } else if(brute) {
    sweep(iron,[[0,41,z,4,4],[0,46,z,6,6],[0,51,z,6.3,6],[0,54,z,4.6,4],[0,56,z,0]],18,true);
    for(const s of sides){
      sweep(0xd8ae85,[[s*5,50,z,2.3],[s*8,52,z,2],[s*9,55,z,1.45],[s*8,59,z,.82],[s*6,62,z,0]],14);
      panel(edge,[[0,48,z+6],[s*5,50,z+4],[s*4,43,z+4],[0,41,z+5]]);
      sweep(black,[[0,47,z+6,1],[s*3,48,z+5.7,1.3],[s*5,50,z+4,.3]]);
      sweep(flame,[[0,47,z+7,.3],[s*2.7,48,z+6.8,.72],[s*5,50,z+4.4,0]]);
    }
    sweep(edge,[[0,41,z+5,0],[0,49,z+6,.86],[0,54,z+4,.92],[0,56,z,.75],[0,52,z-5,0]]);
  } else if(elf) {
    oval(skin,0,h,z+1,4.5,5.7,4.4);
    oval(0xf3ce81,0,h+2,z-1,5.2,5.7,5);
    for(const s of sides){
      sweep(skin,[[s*4,h,z,1.5],[s*8,h+3,z-2,0]]);
      oval(black,s*1.8,h,z+5,.75,.39,.39);
      sweep(gold,[[0,h+1,z+5.5,.7],[s*4,h+2,z+4,.8],[s*6,h+5,z,0]]);
      sweep(0xffdf96,[[s*2,h+6,z,2.4],[s*4,h+2,z+2,1.5],[s*4,h-6,z+3,.92],[s*3,h-10,z+4,0]]);
    }
    gem(frost,0,h+1,z+6,.72);
    for(let j=-2;j<=2;j++) sweep(j%2?0xd4a164:0xf9d98e,[[j,h+4,-2,1.55],[j,h-2,-4,1.7],[j+2,37,-7,1.7],[j+4,27,-10,0]]);
  } else {
    oval(ash,0,h-1,z-1,5.6,6,5.5);
    if(dead) skull(0,h,z+1,4.6,bone);
    else {
      sweep(bone,[[0,40,z+8,1.9,1.7],[0,45,z+6,3,2.6],[0,50,z+2,5.2,4.6],[0,54,z,4.3,4],[0,56,z,0]],16,true);
      for(const s of sides) {
        oval(black,s*2.5,48,z+6,1.14,1.85,1.1);
        oval(black,s*.75,42,z+9,.55,1,.5);
      }
    }
    for(const s of sides) {
      sweep(dead?bone:0xc89b69,[[s*3,51,z,1.75],[s*7,54,z-1,1.45],[s*10,56,z-2,1.16],
        [s*(dead?8:12),60,z-3,.86],[s*11,65,z-3,0]]);
      sweep(trim,[[s*7,54,z-1,1],[s*6,58,z,.72],[s*7,61,z,0]]);
      if(wild) sweep(0xc89b69,[[s*10,56,z-2,1],[s*9,59,z-1,.8],[s*9,63,z-1,0]]);
      else sweep(bone,[[s*2,50,z+4,1.2],[s*3,55,z+3,.9],[s*2,59,z+2,0]]);
    }
  }

  if(elf||storm) {
    const front=z+(elf?5.4:7.3);
    oval(0xf3b593,0,h-.8,front,.55,1,.48);
    oval(0x9b514d,0,h-2,front-.32,.84,.24,.31);
    for(const s of sides) sweep(hide,[[s*.8,h+.8,front,.18],[s*2,h+1.1,front-.26,.24],[s*3,h+.8,front-.95,0]]);
  }
  if(brute) {
    for(const s of sides) {
      panel(iron,[[0,30,-5],[s*9,37,-3],[s*7,41,-3],[0,41,-5]],-2);
      sweep(edge,[[0,31,-5,.5],[s*5,36,-6,.62],[s*8,40,-4,.4]]);
      sweep(hide,[[s*8,40,-4,.8],[0,35,-7,.88],[-s*6,28,-5,.75]]);
    }
    gem(flame,0,35,-7,1.35);
  } else {
    joint('cape',[0,40,lean-4]);
    // A continuous folded surface with a scalloped or torn hem.
    const cape=parts[parts.length-1], rows=12, cols=32;
    for(let i=0;i<=rows;i++) for(let j=0;j<=cols;j++) {
      const t=i/rows, u=2*j/cols-1;
      const torn=dead||wild||shade;
      const hem=(shade?19:wild?11:5)+u*u*3+(torn?Math.sin(j*2.7)*3:0);
      const x=u*(8+t*6)+(storm?4:shade?-4:1)*t*t;
      const y=41+(hem-41)*t;
      const z=lean-5-9*t+4*u*u+(1+t)*Math.cos(11*u+t*2)-(shade?9*t:0);
      const k=cape.colors.length;
      cape.xyz.push(x,y-40,z-lean+4);
      cape.colors.push(!torn&&(i===rows||j===0||j===cols)?trim:cloth);
      if(i&&j) cape.indices.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1);
    }
    if(wild) {
      oval(fur,0,39,-4,12,7,6);
      for(let j=-5;j<=5;j++) {
        const x=j*2;
        sweep(j%2?0xa5744a:0x805234,[[x,42,-5,2.4],[x,37,-8,2.6],[x,32,-10,2.3],[x*.86,23+Math.abs(j)*1.8,-12,0]]);
      }
    }
    if(dead) {
      for(let i=0;i<8;i++) oval(bone,0,41-i*1.65,-7-i*.44,2-i*.13,1.1,1.35);
      for(const s of sides) for(let j=0;j<3;j++)
        sweep(bone,[[0,40-j*2,-7,.7],[s*5,38-j*2,-8,.85],[s*9,40-j*2,-5,.3]]);
    }
    if(shade) for(let i=-2;i<=2;i++) {
      const trail:Parameters<typeof sweep>[1]=[];
      for(let k=0;k<=14;k++) {
        const t=k/14;
        trail.push([i*(3+t*6)+3*Math.sin(i+7*t),38+i*t*6+3*Math.sin(t*9+i),
          -1-t*(28+i*2),1.85*(1-t)]);
      }
      sweep(0x261d39,trail);
    }
    if(elf||storm) for(const s of sides) {
      sweep(trim,[[0,18,-13,.34],[s*4,22,-12,.38],[0,15,-14,.38]]);
      if(storm) lightning(3*s,13,-15,s);
    }
    torso();
  }
  if(elf) {
    sweep(hide,[[4,23,-10,2.1],[-6,43,-9,3.3]],16);
    for(let j=0;j<3;j++) sweep(gold,[[4-4.8*j,23+j*9.6,-10,2.4+j*.6],[3.5-4.8*j,24+j*9.6,-10,2.45+j*.6]]);
    for(let j=-2;j<=2;j++) {
      sweep(hide,[[-6+j,42,-9,.32],[-10+j*1.35,51-j%2,-9,.32]]);
      sweep(silver,[[-8+j,46,-9,.42],[-10+j*1.35,50-j%2,-9,.86],[-11+j*1.35,52-j%2,-9,0]]);
    }
  }
  for(const s of sides) {
    const x=s*shoulder;
    const staff=!dual&&!elf&&s<0;
    const hand:Point=elf?(s>0?[5,37,23]:[4,37,7]):[s*(brute?17:shade?15:13),staff?29:caster?31:23,dual?9:11];
    const [a,b,c]=hand;
    const elbow:Point=elf?(s>0?[8,36,12]:[-8,36,7]):[s*(shoulder+3),30,lean+1];
    joint('arm',[x,39,lean],s);
    const w=brute?3.9:wild?3.35:2.65;
    sweep(brute||wild?skin:armor,[[x,39,lean,w],[x+s,35,lean,w*1.1],[...elbow,w*.85]],14);
    sweep(caster?cloth:wild||brute?hide:armor,[[...elbow,w],[a*.7+elbow[0]*.3,b*.7+elbow[1]*.3,c*.7+elbow[2]*.3,w*1.09],[a,b,c,2]],14);
    oval(trim,a*.8+elbow[0]*.2,b*.8+elbow[1]*.2,c*.8+elbow[2]*.2,w,2,w);
    oval(dead?bone:elf||wild||storm?skin:hide,a,b,c,2.1,2.45,2.15);
    for(let j=-1;j<=1;j++) oval(dead?bone:wild||storm||elf?skin:hide,a,b+j,c+1.6,1.6,.56,.8);
    if(caster) panel(cloth,[[...elbow],[a,b,c-2],[a+s*2,15,3],[x,21,-1]]);
    if(wild) {
      oval(fur,x,40,0,6,6,7);
      for(let j=-3;j<=3;j++) {
        const y=43-Math.abs(j)*.55;
        sweep(j%2?0x996039:0x70402b,[[x+s*2,y,j*1.6,2.4],[x+s*5,y-3,j*1.8,2.3],
          [x+s*(7+j%2),y-9+j%3,j*2,0]]);
      }
      for(let j=-4;j<=4;j++) sweep(j%2?0xa27246:0x68422d,[[x+j,43,0,2.6],[x+j,40,6,2.2],[x+j+s*3,32+Math.abs(j%3),7,0]]);
    } else {
      const r=brute?6.6:4.7;
      oval(trim,x,39,lean,r,3.9,r);
      oval(armor,x,40,lean,r+.1,4.2,r+.1);
      if(brute||dead) for(let j=-1;j<=1;j++) {
        sweep(trim,[[x,40,lean+j*3,2],[x+s*4,42,lean+j*4,1.45],
          [x+s*(j?6:5),j?46:49,lean+j*5,0]]);
      }
      if(brute) gem(flame,x,40,lean+6.6,1.5);
      if(storm) lightning(x,40,-2,s);
      if(elf||shade||storm) for(const d of sides)
        sweep(trim,[[x,44,lean,.3],[x+d*3,43,lean+2,.43],[x+d*4.5,40,lean+2,.46],[x,38,lean+5,.3]]);
    }
    if(dual) {
      // Swept blade in the grip's local plane, with a bright outer bevel.
      const pt=(u:number,v:number):Point=>[a+s*(u*.72-v*.46),b+u*.58+v*.85,c+u*.42+v*.6];
      sweep(hide,[[...pt(-5,0),1],[...pt(6,0),1]]);
      sweep(trim,[[...pt(3,-4),0],[...pt(4,0),1.25],[...pt(3,4),0]]);
      if(brute) {
        panel(0x807980,[pt(4,2),pt(19,3),pt(25,6),pt(24,-4),pt(5,-4)],1.2*s);
        panel(0xca4932,[pt(5,-2),pt(24,-2),pt(24,-5),pt(5,-5)],s*.7);
        sweep(edge,[[...pt(4,2),.55],[...pt(19,3),.65],[...pt(25,6),.2]]);
        for(let j=0;j<6;j++) {
          const u=5+j*3;
          panel(flame,[pt(u,-4),pt(u+3,-4),pt(u,-6)],s*.45);
          oval(black,...pt(u+1,1),.6,.6,1.2);
        }
      } else {
        panel(voidLight,[pt(4,1),pt(12,.6),pt(22,4),pt(15,-1),pt(5,-2)],.85*s);
        sweep(spark,[[...pt(4,-2),.42],[...pt(14,-1),.56],[...pt(22,4),0]]);
        sweep(0x673791,[[...pt(4,1),.5],[...pt(9,3),.52],[...pt(7,6),0]]);
      }
    } else if(staff) {
      sweep(wild?0x875332:dead?0x977150:iron,[[a,1,7,.8],[a,23,10,1],[a,b,c,1.1],[a-2,49,10,1.35]],12);
      for(let j=0;j<5;j++) sweep(trim,[[a-3,41+j*1.7,10,.5],[a-2,42+j*1.7,11,.52],[a,43+j*1.7,10,.45]]);
      for(const d of sides) {
        if(wild) sweep(0x986039,[[a-2,48,10,1.6],[a-2+d*4,54,10,1.3],[a-2+d*3,59,10,.9],[a-2,62,10,0]]);
        if(dead) sweep(bone,[[a-2+d*3,56,10,1.8],[a-2+d*6,54,10,1.45],[a-2+d*6,50,10,.9],[a-2+d*4,47,10,0]]);
        if(storm) lightning(a-2,47,10,d);
      }
      if(dead) skull(a-2,54,10,4.25,bone);
      else {
        gem(wild?soul:spark,a-2,54,10,wild?2.45:3.6);
        if(storm) gem(emission+0xffffff,a-2,55,12,1.8);
      }
      if(wild) for(let j=0;j<2;j++) sweep(bone,[[a-4,51,10,.3],[a-6-j*2,46,10,1.25],[a-8-j*2,40+j*2,10,0]]);
    } else if(caster) {
      joint('halo',[x,39,lean],s);
      if(dead) skull(a,b+7,c,3.45,soul);
      for(let j=-1;j<=1;j++) {
        if(dead) sweep(soul,[[a+j*2,b+8,c,1.2],[a+j*3,b+12,c,.88],[a+j*3-1,b+15,c,.47],[a+j*4,b+17,c,0]]);
        else lightning(a+j*2,b+1,c,j||1);
      }
    }
  }
  if(elf) {
    torso();
    for(const s of sides) {
      sweep(gold,[[5,37,23,1.12],[5,37+s*7,24,1.4],[5,37+s*12,22,1],[5,37+s*19,16,.68],[5,37+s*23,17,0]],12);
      sweep(silver,[[5,37+s*6,24,1.16],[5,37+s*11,23,1.04],[5,37+s*18,17,.51]]);
    }
    joint('bowstring',[5,37,16]);
    for(const s of sides) {
      sweep(0xbde9ff,[[5,37+s*21,16,.14],[4,37,7,.14]],5);
    }
    joint('arrow',[4,37,7]);
    sweep(frost,[[4,37,7,.36],[5,37,31,.38],[5,37,31.2,1.85],[5,37,36,0]],8);
  }
  return parts;
}
