import { tarotBack } from './tarotNode';
import { courtPedestals,faces,inks,suits } from '../data/arcana';
import { current, hiddenTarot, sceneTrials, warded } from '../engine/leagues/arcana';
import { ctx as c,worldToScreen } from './canvas';
import { drawArcanaChest2D } from './arcanaChest';

type Point={x:number,y:number};
const art:Record<string,HTMLImageElement>={};
function texture(name:string,url='./assets/'+name+'.png'){
  if(!art[name]){
    const image=new Image();
    image.src=url;
    art[name]=image;
  }
  return art[name];
}
// Split each ellipse at the card plane so the near arc crosses the face.
function drawOrbit(near:boolean,time:number,scale:number,back:HTMLImageElement){
  if(scale<=0) return;
  c.save();
  c.scale(scale,scale);
  const start=near?0:Math.PI;
  for(const [w,h,angle] of [[73,42,0],[69,32,-.56],[62,31,.65]]){
    c.beginPath();
    c.ellipse(0,0,w,h,angle,start,start+Math.PI);
    c.strokeStyle='#422b3d';c.lineWidth=6;c.stroke();
    c.strokeStyle='#ebbc79';c.lineWidth=4;c.stroke();
    c.strokeStyle='#594445';c.lineWidth=2;c.stroke();
    c.setLineDash([1,5]);c.strokeStyle='#fff0c1';c.stroke();c.setLineDash([]);
  }
  for(let i=0;i<6;i++){
    const a=time*.42+i*Math.PI/3;
    if((Math.sin(a)>0)!==near) continue;
    c.save();
    c.translate(88*Math.cos(a),43*Math.sin(a)-18*Math.cos(a));
    c.rotate(.26*Math.cos(a));
    c.shadowBlur=8;c.shadowColor='#ffd978';
    c.drawImage(back,-6,-10,12,20);
    c.restore();
  }
  c.restore();
}
export function drawArcana(projected:boolean){
  const league=current();
  if(!league) return;
  const now=performance.now()/1000;
  const pos=(p:Point,h=0)=>projected?worldToScreen(p.x,p.y,h):{x:p.x,y:p.y-h};
  function ring(at:Point,r:number,color:string,fill=.12){
    c.beginPath();
    for(let i=0;i<=40;i++){
      const a=i*Math.PI/20,q=pos({x:at.x+Math.cos(a)*r,y:at.y+Math.sin(a)*r});
      c.lineTo(q.x,q.y);
    }
    c.fillStyle=color;c.strokeStyle=color;c.lineWidth=2;
    c.globalAlpha=fill;c.fill();c.globalAlpha=.9;c.stroke();c.globalAlpha=1;
  }
  function line(a:Point,b:Point,color:string,w:number){
    c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.strokeStyle=color;c.lineWidth=w;c.stroke();
  }
  function beam(at:Point,a:number,r:number,color:string){
    const from=pos(at),to=pos({x:at.x+r*Math.cos(a),y:at.y+r*Math.sin(a)});
    c.save();
    c.globalCompositeOperation='lighter';
    c.shadowColor=color;c.shadowBlur=14;
    for(const [w,alpha] of [[43,.08],[25,.14],[11,.27],[5,.85]]){
      c.globalAlpha=alpha;line(from,to,color,w);
    }
    c.globalAlpha=1;line(from,to,'#fff2dc',1.8);
    c.restore();
  }
  function label(at:Point,text:string,color='#f4ddff'){
    c.font='bold 13px Georgia';c.lineWidth=4;c.strokeStyle='#130b24';c.strokeText(text,at.x,at.y);
    c.fillStyle=color;c.fillText(text,at.x,at.y);
  }
  function sprite(at:Point,i:number,w:number,flip=false){
    const img=texture('arcana-actors');
    if(!img.naturalWidth) return;
    const q=pos(at);
    c.save();c.translate(q.x,q.y+8);c.scale(flip?-1:1,1);
    const left=[0,.29,.67][i],right=[.29,.67,1][i];
    c.drawImage(img,left*img.width,0,(right-left)*img.width,img.height,-w/2,-w,w,w);c.restore();
  }
  function chest(at:Point,tier:number,open=false){
    if(projected){label(pos(at,open?132:108),open?'Destiny [F]':suits[tier],inks[tier]);return;}
    const q=pos(at,15);
    drawArcanaChest2D(c,q.x,q.y,tier,open?60:48,open);
    label({x:q.x,y:q.y-(open?42:34)},open?'Destiny [F]':suits[tier],inks[tier]);
  }
  c.save();c.textAlign='center';
  const a=league.arena;
  if(a && !projected){
    const img=texture('pets/lucia_arcana');
    c.save();c.translate(a.x,a.y);
    if(img.naturalWidth){
      c.save();c.beginPath();c.rect(-900,-1320,1800,1320);c.moveTo(827,0);c.arc(0,0,827,0,2*Math.PI);
      c.clip('evenodd');c.drawImage(img,130,-1140,535,802);c.restore();
    }
    c.strokeStyle='#957563';c.lineWidth=17;
    c.beginPath();c.arc(0,0,827,0,2*Math.PI);c.stroke();
    for(const slot of courtPedestals){
      c.save();c.translate(slot.x,slot.z);c.rotate(slot.angle);
      c.fillStyle='#322338';c.strokeStyle='#bd9352';c.lineWidth=5;
      c.fillRect(-47,-47,94,94);c.strokeRect(-47,-47,94,94);c.restore();
    }
    c.restore();
    a.chests.forEach((v,i)=>{
      const slot=courtPedestals[i];
      if(i>=a.index+Number(a.phase==='reward')) chest({x:a.x+slot.x,y:a.y+slot.z},v);
    });
  }
  if(a && a.phase!=='fight'){
    if(a.phase==='reward') for(const reward of a.rewards) chest(reward,a.chests[a.index],true);
    if(a.phase==='ready') label(pos(a,50),'[F]  '+suits[a.chests[a.index]]+' Chest of Destiny');
  }
  for(const t of sceneTrials(league)){
    if(projected){
      if(!t.done && t.time<1.6) label(pos(t,a?166:177+30*Math.min(1,Math.max(0,t.time/.75))),t.time<0?'Tarot Trial [F]':'The '+t.face);
      if(t.face==='Hanged Man'&&t.warden&&!t.spawned) label(pos(t,24),'Safe · '+Math.max(0,3.25-t.time).toFixed(1));
      for(const m of t.mobs) if(!m.dead){
        if((t.face==='Chariot'||t.face==='Magician') && m.hp<m.maxHp){
          const q=pos(m,t.face==='Chariot'?105:m.large?88:68);
          c.fillStyle='#160c21';c.fillRect(q.x-23,q.y-3,46,6);
          c.fillStyle=warded(m)?'#ac91fe':'#e14357';c.fillRect(q.x-22,q.y-2,44*m.hp/m.maxHp,4);
        }
        if(t.face==='Chariot' && warded(m)) label(pos(m,117),'Immune','#ff9393');
        if(t.face==='Magician' && t.shield>0) label(pos(m,100),'Immune');
      }
      continue;
    }
    for(const h of t.hazards){
      const f=1-h.time/h.life,q=pos(h);
      const color={thunder:'#9dcaff',star:'#fb88fc',orb:'#ff2038',bolt:'#ff3b4e',comet:'#ff872c'}[h.kind];
      if(h.kind==='orb'||h.kind==='bolt'){
        const orb=h.kind==='orb';
        if(orb && f>.85) ring(h,16+200*(f-.85),color);
        c.save();c.shadowColor=color;c.shadowBlur=orb?18:8;c.fillStyle=color;
        c.beginPath();c.arc(q.x,q.y,orb?9+f*6:7,0,Math.PI*2);c.fill();
        c.fillStyle='#fff2cd';
        c.beginPath();c.arc(q.x,q.y,orb?4+f*3:3,0,Math.PI*2);c.fill();c.restore();
        continue;
      }
      ring(h,h.r,color);ring(h,h.r*f,color,.3);
      if(h.kind==='thunder'&&h.time<.23){
        let last=q;
        for(let i=1;i<8;i++){
          const to={x:q.x+Math.sin(i*9+now*16)*10,y:q.y-i*26};
          line(last,to,'#e7f8ff',2);last=to;
        }
      } else if(h.kind==='comet'){
        const y=q.y-220*(1-f);
        line({x:q.x,y},{x:q.x+32,y:y-70},color,10);
      }
    }
    if(t.done) continue;
    if(t.time>.75){
      if(t.face==='Sun') ring(t,420,'#ff9944',.09);
      if(t.face==='Hanged Man'&&!t.spawned){
        ring(t,55,'#62ffcb',.4);sprite({x:t.x,y:t.y-60},2,150);
        label(pos(t,28),'Safe · '+Math.max(0,3.25-t.time).toFixed(1));
      }
      for(const m of t.mobs){
        if(m.dead) continue;
        if(t.face==='Magician'){
          ring(m,90,warded(m)?'#ac91fe':'#59ffb8');
          sprite(m,0,m.large?106:63);
          if(t.shield>0) label(pos(m,100),'Immune');
        } else if(t.face==='Chariot'){
          if(m.aim>0) beam(m,m.angle,451,'#ff1837');
          sprite(m,1,92,Math.cos(m.angle)<0);
          if(warded(m)) label(pos(m,96),'Immune','#ff9393');
        } else if(t.face==='Emperor') for(const angle of [t.angle,t.angle+Math.PI]) beam(m,angle,490,t.time<1.75?'#fff39c':'#ff722f');
        else if(hiddenTarot(m)){
          c.globalAlpha=.12;label(pos(m,20),'♟');c.globalAlpha=1;
        }
      }
    }
    if(t.time>2.2) continue;
    const turn=Math.min(1,Math.max(0,t.time/.75)),idx=turn<.5?0:faces.indexOf(t.face)+1;
    const q=pos(t,77+Math.sin(now*2.7)*7),img=texture('arcana-cards');
    const back=!a && texture('tarot-back',tarotBack);
    c.save();c.translate(q.x,q.y);
    if(back?.naturalWidth) drawOrbit(false,now,1-turn*turn,back);
    c.save();c.scale(Math.abs(Math.cos(turn*Math.PI)),1);
    c.shadowBlur=24;c.shadowColor='#ad47ff';c.fillStyle='#421578';c.fillRect(-32,-52,64,104);
    if(!idx && back?.naturalWidth) c.drawImage(back,-32,-52,64,104);
    else if(img.naturalWidth){
      const w=img.width/5,h=img.height/2;
      c.drawImage(img,idx%5*w,Math.floor(idx/5)*h,w,h,-32,-52,64,104);
    }
    c.restore();
    if(back?.naturalWidth) drawOrbit(true,now,1-turn*turn,back);
    c.restore();
    label({x:q.x,y:q.y-64},idx?'The '+t.face:'Tarot Trial [F]');
  }
  c.restore();
}
