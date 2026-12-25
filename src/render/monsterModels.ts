import type { MonsterLook } from '../data/monsterLooks';
import { sculpt, type Point } from './monsterSculpt';

const sides=[-1,1];
const iron=0x505568, steel=0x9297a3, dark=0x252031, hide=0x633f32, bone=0xe0ca9e, gold=0xe6b762;
// The Gatekeepers borrow the closest body when WebGL is missing.
const standIns={wanderer:'weaver',lanternkeeper:'soulweaver',twinserpent:'archon',brokenking:'champion',stardevourer:'brood',atlaskeeper:'harbinger'};
const violet=0x573d71, obsidian=0x363044, stone=0x696372;
// The high bit flags self-lit inlays for both rendering paths.
export const emission=0x1000000;

export function makeMonster({kind,light,motif}:MonsterLook, fine:boolean, distant=false) {
  const k:string=standIns[kind]??kind;
  const {parts,joint,torso,sweep,oval,panel,loop}=sculpt(fine,distant);
  const spider=k==='brood', bug=k==='spitter', mantis=k==='ravager', ghoul=k==='ghoul';
  const legion=k==='imperator', archon=k==='archon', titan=k==='colossus', winged=k==='harbinger';
  const archer=k==='marksman', husk=k==='husk', knight=k==='champion', lord=k==='dreadlord';
  const reaper=k==='soulweaver', mage=k==='cultist'||k==='weaver'||reaper||archon||winged;
  const rock=k==='golem'||k==='behemoth', crystal=k==='behemoth', brute=k==='brute';
  const wide=rock||titan||brute, heavy=wide||knight||lord||legion;
  const skin=motif===4?0xbf8765:ghoul?0x9b6059:brute?0x74814e:mantis?0x51385e:rock?stone:bone;
  const accent=light??(legion||knight?0xffce56:crystal?0x4feaff:titan?0xff741c:reaper||ghoul?0x89ff87:
    archer||husk?0x63ffe9:brute||rock?0xffb047:archon||lord||mantis||bug?0xe670ff:0x938cff);
  const glow=accent+emission, edge=legion||knight||mage||motif===1?gold:lord||mantis?0x9271a7:steel;
  const plate=motif===3?0x867e92:legion||knight?0x393341:lord||mantis||bug?0x493257:
    titan?0x43383c:rock?stone:iron;
  const fabric=motif===4?accent:legion?0xb47c28:knight?0x582e24:reaper?0x245345:
    archon?0x513576:winged?0x382646:mage?0x373567:0x574034;
  const w=wide?10:heavy?8:mantis||ghoul?7:5.8;
  const y=wide?26:ghoul?20:mantis?22:25;
  const headY=y+(ghoul?1:mantis||titan?3:6), forward=ghoul?10:mantis?7:wide?4:2;
  const r=wide?5:archer||mage?4.6:4.2;

  function gem(x:number,y:number,z:number,size:number,color=glow) {
    sweep(color,[[x,y-size,z,0],[x,y,z,size*.58,size*.4],[x,y+size,z,0]],4,true);
  }
  function crest(x:number,y:number,z:number,size:number) {
    for(const s of sides) for(let j=0;j<3;j++){
      const end=x+s*size*(1-j*.16), h=y+size*(.6-j*.24);
      panel(gold,[[x,y,z],[end,h,z],[end-s*.16*size,h-size*.32,z],[x,y-.3*size,z]]);
    }
    gem(x,y,z+.45,size*.44);
  }
  function wings(s:number,scale:number,row=0) {
    const base= y+2-row*6;
    joint('wing',[s*4,base,-3],s,row);
    const pt=(x:number,h:number,z:number):Point=>[s*(4+x*scale),base+h*scale,-3-z*scale];
    const peak=pt(15,14,5), root=pt(0,0,0);
    sweep(plate,[[...root,2],[...pt(6,9,3),1.6],[...peak,1.3],[...pt(25,10,7),.7],[...pt(31,2,9),0]]);
    let last=root;
    for(let i=0;i<4;i++){
      const tip=pt(8+i*7,-10+i*3,5+i);
      panel(ghoul?0x713b40:0x603868,[peak,last,pt(5+i*7,-5+i*3,6+i),tip],.35);
      sweep(obsidian,[[...peak,.93],[...pt(13+i*4,6,6),.7],[...tip,0]],5);
      last=tip;
    }
    panel(ghoul?0x713b40:0x603868,[peak,last,pt(31,2,9),pt(25,10,7)]);
    sweep(bone,[[...peak,1],[...pt(17,18,6),0]]);
    torso();
  }
  function cape(banner:boolean) {
    joint('cape',[0,y,-4]);
    for(let j=-2;j<=2;j++){
      const x=j*2.7,h=4+Math.abs(j)*1.6+(j%2)*2;
      panel(fabric,[[x-1.6,y+2,-4],[x+1.6,y+2,-4],[x*1.6+2,h+2,-9],[x*1.6,h,-10],[x*1.6-2,h+1,-9]],1.2);
    }
    if(fine) for(const s of sides) {
      sweep(edge,[[s*6,y+1,-5,.43],[s*7,18,-7,.52],[s*9,8,-10,.4]]);
      sweep(edge,[[0,18,-8,.42],[s*3,15,-9,.45],[0,11,-10,.28]]);
      gem(0,15,-9.6,1.4);
    }
    torso();
    if(!banner) return;
    const x=legion?0:6, top=legion?48:42;
    sweep(gold,[[x,17,-6,.6],[x,top+3,-6,.65]]);
    sweep(gold,[[x-8,top,-6,.58],[x+8,top,-6,.58]]);
    panel(fabric,[[x-7,top,-6],[x+7,top,-6],[x+6,top-12,-7],[x,top-15,-8],[x-6,top-12,-7]]);
    for(const s of sides){
      sweep(gold,[[x+s*6,top,-6,.38],[x+s*5,top-11,-7,.35],[x,top-14,-8,.22]]);
      gem(x+8*s,top-3,-6,1.8);
      crest(x,top-6,-6.7+s,4.7);
    }
    crest(x,top+2,-6,5);
    gem(x,top+5,-6,2.1);
  }
  function carapace() {
    const shell=spider?(accent===0x92edff?0x7696af:0x584337):0x714579;
    const z=spider?-9:-5;
    oval(shell,0,16,z,11,10,13);
    oval(glow,0,16,z-5,10,8,10);
    for(let i=0;i<4;i++){
      const h=21+Math.sin(i*.9)*3;
      oval(shell,0,h,z+6-i*4,9-i*.65,3,4);
      for(const s of sides){
        sweep(shell,[[s*3,h,z+6-i*4,3],[s*9,h-3,z+5-i*4,2],[s*11,14,z+3-i*4,0]]);
        if(bug) sweep(glow,[[s*5,h,z+6-i*4,1.6],[s*9,h+5,z+2-i*4,0]],5);
      }
    }
    if(spider) for(const s of sides) {
      oval(glow,s*5.1,22,-16,4.6,4.7,6);
      for(let j=0;j<3;j++) sweep(shell,[[s*3,22,-8+j*4,2.1],[s*7,26,-9+j*4,1.45],[s*9,29,-10+j*4,0]]);
    }
    oval(shell,0,13,6,8,7,9);
    oval(dark,0,11,13,5.6,4.5,4);
    if(fine) for(const s of sides) {
      for(let i=0;i<4;i++){
        const u=s*(i+1)*1.6;
        sweep(shell,[[u,16,-24,1.05],[u*1.4,22,-21,1.13],[u,26,-15,.9],[u*.8,24,-10,.38]]);
      }
      for(let i=0;i<3;i++) sweep(shell,[[s*2,16,12-i*4,2.5],[s*5,20,10-i*4,1.6],[s*7,22,8-i*4,0]]);
    }
    for(const s of sides){
      for(let j=0;j<3;j++) oval(glow,s*(1.3+1.45*j),12+j,16-j*.85,1.1-j*.16,1.1-j*.16);
      sweep(bone,[[s*3,10,14,1.6],[s*4,7,17,1.1],[s*2,4,18,0]]);
      for(let i=0;i<(spider?4:3);i++){
        const a=i-(spider?1.5:1), dz=a*6, span=22-Math.abs(a)*2;
        joint('leg',[s*5,13,dz],s,i);
        sweep(shell,[[s*5,13,dz,2],[s*11,18,dz*1.5,2.6],[s*span,21,dz*2,2],[s*(span+4),13,dz*2.3,1.5],[s*(span+5),0,dz*2.6,0]]);
        sweep(plate,[[s*11,18,dz*1.5,2.85],[s*span,21,dz*2,2.55],[s*(span+3),24,dz*2.1,0]]);
        if(fine) sweep(edge,[[s*(span+3),15,dz*2.2,1.85],[s*(span+5),9,dz*2.4,.95],[s*(span+7),6,dz*2.5,0]]);
      }
      torso();
    }
    if(bug){
      joint('quills',[0,21,-4]);
      sweep(shell,[[0,21,-6,4],[0,26,-2,4],[0,27,6,3],[0,27,9,3.8]]);
      oval(glow,0,27,9,2.7,2.7,1);
      for(const s of sides) sweep(glow,[[s*2,27,6,1],[s*4,28,14,0]]);
      torso();
    }
  }
  function legs(s:number) {
    const x=s*w*.57, d=heavy?3.5:ghoul?2.45:1.75, foot=s*2;
    joint('leg',[x,15,0],s);
    sweep(rock?plate:skin,[[x,16,0,d],[x*1.24,10,3+foot,d*.88],[x*1.44,6,foot-1,d*.73],[x*1.5,2,foot,d*.56]]);
    oval(ghoul?skin:dark,x*1.5,1.8,foot+1,d,1.8,d*1.5);
    if(!ghoul&&!mantis){
      sweep(heavy?plate:hide,[[x*1.5,2,foot,d*.86],[x*1.4,6,foot,d],[x*1.24,9,foot+2,d*1.12]],undefined,true);
      oval(heavy?edge:iron,x*1.24,10,foot+3,d*.93,d*.87,d*.75);
      if(fine) sweep(edge,[[x*1.4,6,foot,d*1.05],[x*1.36,7,foot+.6,d*1.08]],8,true);
    } else for(let j=-1;j<=1;j++) sweep(bone,[[x*1.5+j,2,foot+2,.65],[x*1.5+j*1.4,0,foot+5,0]]);
    torso();
  }
  function chest() {
    const cloth=mage||archer;
    sweep(cloth?fabric:heavy?plate:husk?dark:skin,[[0,12,0,w*.74,4],[0,17,0,w*.68,4],
      [0,y-3,0,w,5.5],[0,y,0,w*1.07,5.3],[0,y+3,0,w*.54,3.4]],undefined,true);
    if(fine){
      if(husk||archer||ghoul||mantis){
        for(let i=0;i<6;i++) oval(mantis?plate:bone,0,15+i*2,-4.3-Math.sin(i*.55),1.25,1.3,1.28);
        for(const s of sides) for(let j=0;j<3;j++){
          const h=y-2*j;
          sweep(mantis?violet:ghoul?skin:bone,[[0,h,-5.7,.58],[s*w*.61,h-.5,-4.5,.75],[s*w*.91,h-1,-1,.4]],5);
        }
      }
      if(heavy&&!legion&&!lord&&!knight){
        for(let i=0;i<3;i++){
          const h=y+1-i*3;
          for(const s of sides) {
            panel(i%2?plate:dark,[[0,h,-6],[s*w,h+1,-1],[s*w*.67,h-2,-4],[0,h-4,-6]],1);
            sweep(titan?glow:edge,[[0,h-3,-7,.45],[s*w*.67,h-1,-5,.5],[s*w,h+1,-2,.25]],5);
          }
        }
        gem(0,y,-7,2.4);
      }
      if(husk||brute||archer){
        for(const s of sides) sweep(hide,[[-w*.65,16,3*s,1.12],[-w*.25,20,5.3*s,1.15],[w*.42,25,5.3*s,1.14],[w*.73,27,0,1.2]],6);
        gem(1,23,6,1.2,gold);
      }
      if(rock||titan) for(const s of sides) for(let i=0;i<3;i++){
        const a=s*(3+i*1.6);
        sweep(titan||crystal?glow:edge,[[a,y+1,-3,.43],[a-s*2,y-2,0,.4],[a,y-4,4,.4],[a-s,y-6,5,.1]],5);
      }
    }
    if(mage){
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5, x=Math.sin(a),z=Math.cos(a), h=3+Math.abs(i%3)*1.65;
        const p=(n:number,v:number,r:number):Point=>[Math.sin(a+n)*r,v,Math.cos(a+n)*r];
        panel(fabric,[p(-.36,21,5),p(.36,21,5),p(.36,h+3,8),p(0,h,10),p(-.36,h+3,8)],1);
        if(i%2===0) sweep(edge,[[x*5,20,z*5,.45],[x*8,h+4,z*8,.32],[x*10,h,z*10,0]],5);
      }
    }
    for(const s of sides){
      if(husk||archer||winged){
        for(let i=0;i<4;i++) sweep(bone,[[s*(5.6-i*.35),24-i*1.7,1,.75],[s*3,24-i*1.7,4.8,.74],[0,23-i*1.7,5.4,.4]],5);
      } else if(heavy||mage){
        for(let i=0;i<3;i++){
          const h=y-i*3;
          panel(i===0?edge:plate,[[0,h-2,6],[s*w,h+1,2],[s*w*.72,h-2,4],[0,h-5,5.5]],.85);
        }
      } else oval(skin,s*3,y-1,3,3.9,3,3);
      if(!mage) legs(s);
      if(winged||ghoul) for(let row=0;row<(winged?3:1);row++) wings(s,(ghoul?.5:1)-row*.19,row);
      if(lord) for(let i=0;i<3;i++){
        const h=21+6*i;
        sweep(violet,[[s*4,25,-4,2.1],[s*11,h,-8,1.7],[s*15,h+4,-7,1.2],[s*19,h+3,-5,.8],[s*21,h+7,-4,0]]);
      }
    }
    if(!mantis&&!ghoul){
      sweep(hide,[[0,14,0,w*.84,4.8],[0,16.5,0,w*.8,4.6]],undefined,true);
      gem(0,15,5,1.8,edge);
      if(!mage&&!rock) for(let j=-2;j<=2;j++){
        const x=j*w*.32;
        panel(legion?hide:fabric,[[x-1.5,15,4],[x+1.5,15,4],[x*1.35+1,10,5],[x*1.35,8+Math.abs(j),5],[x*1.35-1,10,5]]);
        if(fine) gem(x,13,5,.75,edge);
      }
    }
    if(mage||legion||knight||lord||motif===4) cape(legion||knight);
    if(heavy||mage||light) gem(0,y-2,6.6,heavy?2.7:1.8);
  }
  function head() {
    const h=headY,z=forward,hood=archer||mage&&!archon&&!winged;
    if(fine && (archon||legion||knight||lord||brute||titan)){
      for(const s of sides){
        sweep(edge,[[s*4,h+1,z+2,.5],[s*3.5,h-2,z+3,.6],[s*2,h-4,z+4,.26]],5);
        for(let j=1;j<=3;j++) sweep(iron,[[s*j*.75,h-1,z+r+.2,.35],[s*j*.63,h-3,z+r,.27]],5);
      }
    }
    if(hood){
      sweep(fabric,[[0,h-4,z-1,6,5],[0,h+1,z-1,5.6,5.6],[0,h+5,z-2,4,4],[0,h+6,z-4,1]],undefined,true);
      for(const s of sides) sweep(edge,[[s*5,h-4,z+2,.36],[s*4.5,h+2,z+2,.45],[0,h+5,z+2,.4]]);
    }
    oval(hood&&!archer||heavy&&!brute||winged||archon?dark:skin,0,h,z+(hood?1:0),r,r*1.1,r);
    if(husk||archer||ghoul||brute){
      oval(skin,0,h-2,z+r*.74,r*.71,2.4,ghoul?4:2);
      for(let j=-2;j<=2;j++) sweep(bone,[[j,h-2,z+r+(ghoul?2.5:.65),.52],[j,h-3.5,z+r+(ghoul?3:1),.16]],4);
    }
    for(const s of sides){
      const f=z+r+(hood?.7:0);
      oval(dark,s*1.85,h,f-.48,1.58,1.4,.85);
      oval(glow,s*1.85,h,f+.23,.96,.59,.56);
      sweep(heavy||mantis?edge:hood?fabric:skin,[[s*.22,h+.45,f+.5,.4],[s*2,h+1.23,f+.1,.82],[s*4,h+1.8,f-2,.35]],5);
      if(legion||knight||lord||archon){
        panel(plate,[[s*.6,h+.32,f+.7],[s*4,h+1,f-1],[s*3,h-4,f-1],[s*.55,h-5,f+.15]]);
        sweep(edge,[[s*.4,h+.65,f+.8,.4],[s*.5,h-4.8,f+.38,.25]]);
      }
      if(!hood&&!legion&&!rock&&!ghoul){
        sweep(lord||mantis?violet:archon?gold:bone,[[s*3,h+2,z,1.8],[s*6,h+3,z,1.3],[s*7,h+5,z-1,.85],[s*6,h+8,z-1,0]]);
      }
      if(ghoul||mantis||motif===2){
        for(let i=0;i<4;i++) sweep(ghoul?bone:violet,[[s*3,y+1,4-i*3,1.65],[s*5,y+6,3-i*3,1],[s*5,y+8,-i*3,0]]);
      }
    }
    if(legion||knight||lord||archon||winged||brute){
      sweep(plate,[[0,h+1.4,z,5.1,5.4],[0,h+3,z,4.7],[0,h+5,z,2],[0,h+5.4,z,0]],12,true);
      sweep(edge,[[0,h+1.35,z,5.25,5.5],[0,h+2,z,5.2,5.5]],12,true);
      gem(0,h+2,z+5.6,1.65);
      if(legion){
        for(let i=-9;i<=9;i++){
          const a=i*.14;
          sweep(i%2?gold:0xffdb79,[[Math.sin(a)*5,h+1+Math.cos(a)*4,z,.68],[Math.sin(a)*10,h+1+Math.cos(a)*10,z,1.05]],6);
        }
      } else if(!brute) for(let j=-2;j<=2;j++) sweep(edge,[[j*1.6,h+3,z+2,1.1],[j*2,h+9-Math.abs(j),z+1,0]],5);
    }
    if(fine && hood){
      for(const s of sides){
        sweep(edge,[[s*5,h-2,z-3,.35],[s*3,h+3,z-5,.38],[0,h+5,z-5,.36]],5);
        if(reaper) sweep(gold,[[s*2,h+3,z,1.2],[s*4,h+6,z,.6],[s*6,h+7,z,0]]);
      }
    }
    if(reaper||archon||motif===3||k==='weaver'){
      joint('halo',[0,h+10,z]);
      loop(archon?glow:edge,0,h+10,z,6,.45);
      for(const s of sides) gem(s*6,h+10,z,1.6);
      torso();
    }
  }

  function sword(x:number,h:number,z:number,s:number) {
    const tip=legion?22:27;
    sweep(hide,[[x,h+3,z-3,.65],[x,h-2,z+4,.72]]);
    sweep(gold,[[x-4,h-2,z+4,.7],[x+4,h-2,z+4,.7]]);
    for(const side of sides){
      panel(side>0?glow:gold,[[x,h-1,z+4],[x+side*2.7,h-2,z+6],[x+s*4+side*1.7,h-6,z+tip-5],[x+s*5,h-8,z+tip]],.55);
    }
    gem(x,h-1,z+4,1.5);
  }
  function shield(x:number,h:number,z:number){
    for(let i=0;i<3;i++){
      const a=8-i*.8,b=13-i*.85,f=z+3+i*.55;
      sweep([gold,hide,0x96602c][i],[[x,h-b,f,a*.75,1],[x,h-b+2,f,a,2],[x,h+b-2,f,a,2],[x,h+b,f,a*.72,1]],10,true);
    }
    crest(x,h+1,z+6.6,6);
    oval(gold,x,h,z+6,3,3,2);
    gem(x,h,z+8,2);
    for(const s of sides) for(const j of sides) gem(x+s*5,h+8*j,z+5.42,1.35,gold);
  }
  function pole(x:number,h:number,z:number,s:number){
    if(lord) sweep(iron,[[x+6,25,z-4,.6],[x,h,z,.76]]);
    else sweep(edge,[[x,2,z,.2],[x,h,z,.69],[x,36,z,.75]]);
    if(lord){
      sweep(violet,[[x,h,z,1.1],[x-8,h-3,z+5,1.4],[x-14,h-6,z+8,2.4],[x-23,h-9,z+11,0]],6);
      sweep(glow,[[x-8,h-2,z+5,.52],[x-14,h-4,z+8,.72],[x-23,h-9,z+11,0]],5);
      for(const j of sides) sweep(edge,[[x-10,h-4,z+6,1],[x-14,h-4+j*4,z+7,0]]);
    } else if(winged||reaper){
      for(const j of [0,1]){
        const a=38-j*2;
        sweep(j?glow:plate,[[x-s*4,a-2,z,0],[x,a,z,2.1-j],[x+s*6,a-1,z,2.4-j],[x+s*11,a-6,z,1.65-j*.6],[x+s*13,a-15,z,0]],6);
      }
    } else{
      for(const j of sides) sweep(edge,[[x,32,z,.9],[x+j*3,36,z,.64],[x+j*2,40,z,0]]);
      oval(glow,x,37,z,2,2.6,2);
      if(archon) sweep(glow,[[x,38,z,1.7],[x+1,40,z,1],[x,43,z,0]]);
    }
    if(!lord) gem(x,33,z,1.8);
  }
  function bow(x:number,h:number,z:number,s:number){
    for(const j of sides){
      sweep(bone,[[x,h,z,.9],[x+s*2,h+j*6,z+1,.78],[x+s*3,h+j*11,z-2,.55],[x+s*4,h+j*14,z-3,0]]);
    }
    joint('bowstring',[x,h,z-2.7]);
    for(const j of sides) sweep(steel,[[x+s*3.7,h+j*13,z-2.7,.18],[x,h,z-8,.18]],4);
    joint('arrow',[x,h,z-8]);
    sweep(glow,[[x,h,z-8,.32],[x,h,z,.38],[x,h,z+13,.35]],5);
    sweep(glow,[[x,h,z+11,1.4],[x,h,z+16,0]],4);
  }
  function weapon(x:number,h:number,z:number,s:number){
    if(legion&&s===1) shield(x,h,z);
    else if(legion||knight&&s<0) sword(x,h,z,s);
    else if(archer&&s>0) bow(x,h,z,s);
    else if((mage&&k!=='weaver'||lord)&& (s<0||archon)) pole(x,h,z,s);
    else if(mage){
      oval(glow,x,h+3,z,1.7,2,1.7);
      sweep(glow,[[x,h+4,z,1.3],[x+s,h+6,z,.82],[x,h+8,z,0]]);
    } else if(husk){
      sweep(hide,[[x-s*2,h-4,z,.6],[x+s*5,h+10,z,.8]]);
      panel(steel,[[x+s*2,h+6,z],[x+s*5,h+10,z],[x+s*9,h+11,z],[x+s*8,h+6,z],[x+s*5,h+4,z]],1);
      sweep(bone,[[x+s*9,h+11,z,.15],[x+s*8,h+6,z,.58],[x+s*5,h+4,z,0]]);
    } else if((brute||titan)&&s<0){
      sweep(hide,[[x,h-5,z,.9],[x+s*4,h+14,z,1]]);
      if(titan){
        for(let j=-2;j<=2;j++) sweep(j%2?glow:plate,[[x+s*4,h+12,z+j*3,5.7],[x+s*4,h+12,z+j*3+3,5.7]],8);
        gem(x+s*4,h+12,z+9,4);
      } else{
        sweep(iron,[[x+s,h+4,z,1],[x+s*3,h+9,z,3.8],[x+s*5,h+15,z,3.4],[x+s*6,h+18,z,0]]);
        for(const j of sides) for(let i=0;i<3;i++) sweep(steel,[[x+s*(3+i),h+9+i*2,z+2*j,1.4],[x+s*(4+i),h+10+i*2,z+6*j,0]],5);
      }
    }
  }

  function arm(s:number,row=0) {
    const shoulder=y-row*5, reach=archon?(row?11:21):wide?16:mage?12:10;
    const x=archer?3:s*reach, z=archer?(s<0?7:15):ghoul?11:8;
    const h=archer?23:archon?29-row*10:mage?21:ghoul?5:mantis?16-row*4:16;
    const d=wide?3.7:heavy?2.95:mage?2.15:ghoul?2.5:1.75;
    joint('arm',[s*w,shoulder,0],s,row);
    const elbow:Point=[s*(archer?7:reach+1),shoulder-(archon?1:6),archer&&s>0?6:2];
    sweep(mage?fabric:heavy?plate:skin,[[s*w,shoulder,0,d],[...elbow,d*.83],[x,h,z,d*.67]]);
    sweep(rock?plate:mantis?violet:mage?fabric:ghoul?skin:iron,[[...elbow,d],[x,h,z-1,d*1.17],[x,h,z,d*.83]]);
    oval(rock?stone:heavy?plate:skin,x,h,z,rock?5:d,rock?5:d*1.14,rock?4:d);
    if(fine && !ghoul && !mantis) {
      const metal=heavy||mage?edge:hide;
      for(const f of [.33,.78]){
        const u=elbow[0]*(1-f)+x*f,v=elbow[1]*(1-f)+h*f,b=elbow[2]*(1-f)+z*f;
        sweep(metal,[[u,v,b,d*1.22],[u,v,b+.67,d*1.24]],9);
      }
      if(heavy){
        for(let j=-1;j<3;j++) oval(plate,x+j*1.2,h-.3,z+d*.78,.8,d*.7,.9);
        if(titan||rock) for(const j of sides) sweep(glow,[[x+j*2,h+2,z+3.4,.4],[x+j*1.4,h,z+4,.3],[x+j*3,h-2,z+3,.19]],4);
      }
    }
    if(heavy||husk||motif===1||archon){
      const size=wide?6:heavy?4.7:3.3, a=s*(w+1);
      oval(edge,a,shoulder,0,size*1.06,size*.75,size);
      sweep(plate,[[a,shoulder,0,size],[a,shoulder+size*.5,0,size*.96],[a-s,shoulder+size*.91,0,size*.7],[a-s,shoulder+size,0,size*.32]],undefined,true);
      if(fine) {
        for(let i=-1;i<=1;i++) {
          const u=a+i*size*.61;
          gem(u,shoulder+size*.6,size*.54,.76,edge);
          if(titan||brute||lord||rock) sweep(edge,[[u,shoulder+size*.65,2,1.1],[u+s*1.5,shoulder+size*1.26,3,0]],5);
        }
        sweep(edge,[[a-s,shoulder+size*.9,0,size*.72],[a-s,shoulder+size*.96,0,size*.62]],10,true);
        if(legion||knight||archon) crest(a,shoulder+1,size,2.6);
        sweep(edge,[[a,shoulder+1,0,size*1.025],[a,shoulder+1.6,0,size*.99]],10,true);
      }
      if(fine||heavy) gem(a,shoulder, size,1.3,light?glow:edge);
      if(titan){
        sweep(plate,[[a,y+2,0,3],[a,y+8,-2,3.8]]);
        oval(glow,a,y+8,-2,3,.8,3);
        for(const j of sides) sweep(glow,[[a+j,y+8,-2,1.2],[a+j*2,y+11,-3,.75],[a+j,y+13,-4,0]]);
      }
      if(crystal||motif===2||lord){
        for(let i=0;i<3;i++){
          const b=a+s*(i-1)*3;
          sweep(crystal?0x51bfe9:violet,[[b,shoulder,0,2.4],[b+s*2,shoulder+5,-1,2.3],[b+s*(2+i),shoulder+9-i,-3,0]],5);
          gem(b,shoulder+4,1,1.6);
          if(crystal) gem(x+s*(i-1)*3,h,z+4,3);
        }
      }
    }
    if(mantis){
      sweep(violet,[[s*6,shoulder,0,2],[s*(15+row*3),shoulder+4,3,2],[s*(19+row*4),h+6,10,1.6],[s*(17+row*4),h,16,1.1],[s*(13+row*6),h-6,19,0]]);
      sweep(glow,[[s*(18+row*4),h+5,10,.5],[s*(16+row*4),h,16,.47],[s*(13+row*6),h-6,19,0]],4);
    } else if(ghoul){
      for(let j=-1;j<=1;j++) sweep(bone,[[x+j*1.3,h,z,1],[x+j*1.8,h-1,z+3,.7],[x+j*2,0,z+4,0]]);
    } else if(archon && row) {
      gem(x,h+4,z,2.6);
      sweep(glow,[[x,h+5,z,1.4],[x+s,h+7,z,.95],[x,h+9,z,0]]);
    } else weapon(x,h,z,s);
    torso();
  }
  if(spider||bug) carapace();
  else {
    chest();
    head();
    for(const s of sides) {
      arm(s);
      if(mantis||archon) arm(s,1);
    }
    if(archer){
      sweep(hide,[[-3,14,-4,2],[5,30,-5,2.8]]);
      for(let j=0;j<4;j++) sweep(bone,[[4+j,28,-5,.27],[6+j,35+j%2,-5,.38]]);
    }
  }
  if(reaper||motif===5){
    joint('halo',[0,18,0]);
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2,x=14*Math.cos(a),z=14*Math.sin(a),h=15+5*Math.sin(a);
      gem(x,h,z,2.3);
      sweep(glow,[[x,h,z,1.2],[x+2,h+2,z,.86],[x+1,h+5,z,0]]);
    }
    torso();
  }
  if(motif===6||motif===1){
    const h=spider||bug?16:headY+4;
    for(const s of sides) sweep(motif===6?bone:gold,[[s*2,h,forward,1.2],[s*4,h+4,forward-1,1],[s*5,h+6,forward-3,0]]);
    gem(0,h,forward+3,2);
  }
  return parts;
}
