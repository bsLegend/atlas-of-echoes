import { poseTarotNode } from './tarotNode';
import { faces, inks } from '../data/arcana';
import { current, hiddenTarot, sceneTrials, warded } from '../engine/leagues/arcana';
import { cardPaint, poseCavalier } from './arcanaModels';
import { animateArcanaChest, emitArcanaChestFx } from './arcanaChest';
import { Fire, Glow, Orb, Spark, Star, Trail, glow, type effects } from './astral/fx';
import type { LeagueModel } from './leagueModels';

type Fx=ReturnType<typeof effects>;
type Place=(id:LeagueModel,x:number,z:number,size?:number)=>any;
const seen=new WeakSet<object>();

export function arcanaScene(place:Place,fx:Fx,time:number,dt:number,cardVisible:(x:number,y:number)=>boolean){
  const league=current();
  if(!league) return;
  const a=league.arena;
  if(a?.phase==='ready'){
    const card=place('tarot',a.x,a.y),sun=glow('#ffcf78');
    card.children.at(-1).material=cardPaint(1);
    card.position.y=174+9*Math.sin(time*1.9);
    card.scale.setScalar(1.48);
    card.rotation.set(-.31,Math.PI-.42+.16*Math.sin(time),.04);
    fx.light(a.x,a.y,210,sun,1.35);
    fx.sprite(Star,a.x,16,a.y,45,sun,1.6);
    fx.sprite(Glow,a.x,card.position.y,a.y-15,169,sun,.46);
    if(fx.count(dt*9)) fx.bolt(a.x+38,392,a.y-86,a.x,12,a.y,'#ffeb99',.22,3);
    for(let i=0;i<18;i++){
      const u=(time*.32+i*.618)%1,angle=i*4+u*5;
      fx.sprite(Star,a.x+Math.sin(angle)*92,260*u,a.y+Math.cos(angle)*92,6,sun,Math.sin(u*Math.PI));
    }
  } else if(a?.phase==='reward'){
    const tier=a.chests[a.index]??0;
    const color=inks[tier];
    for(const {x,y} of a.rewards){
      const chest=place(('arcanaChest'+tier) as LeagueModel,x,y,126);
      chest.position.y=0.5;
      chest.rotation.set(0,-0.38,0);
      animateArcanaChest(chest,time,99);
      fx.seal(x,y,78,color,.75);
      emitArcanaChestFx(fx,tier,x,0.5,y,time,dt,1.26,99);
    }
  }
  for(const t of sceneTrials(league)){
    for(const h of t.hazards){
      const f=1-h.time/h.life;
      const color={thunder:'#78baff',star:'#ee70ff',orb:'#ff2038',bolt:'#ff3b4e',comet:'#ff872c'}[h.kind];
      const tint=glow(color);
      if(h.kind==='orb'||h.kind==='bolt'){
        const orb=h.kind==='orb';
        fx.sprite(Orb,h.x,18,h.y,orb?25+10*f:16,tint,1.3);
        fx.sprite(Glow,h.x,18,h.y,orb?62:32,tint,.85);
        if(orb){
          fx.light(h.x,h.y,80,tint,.9);
          fx.vortex(h.x,4,h.y,32,tint,.85);
          if(h.time<.075&&!seen.has(h)){
            seen.add(h);
            fx.wave(h.x,h.y,48,tint,.25);
          }
        } else {
          fx.sprite(Glow,h.x,18,h.y,10,glow('#fff2cd'),1.5);
        }
        continue;
      }
      fx.telegraph(h.x,h.y,h.r,color,f);
      if(h.kind==='thunder'){
        if(h.time<.13 && !seen.has(h)){
          seen.add(h);
          fx.bolt(h.x+24,340,h.y-20,h.x,2,h.y,color,.25,7);
          fx.wave(h.x,h.y,h.r,tint,.35);
        }
      } else {
        const comet=h.kind==='comet', height=12+360*(1-f),x=h.x+(comet?height*.32:0);
        fx.seal(h.x,h.y,h.r*.86,color,.75);
        fx.sprite(comet?Fire:Star,x,height,h.y,comet?35:29,tint,1.5);
        fx.sprite(Glow,x,height,h.y,70,tint,.85);
        fx.light(h.x,h.y,h.r*1.6,tint,f);
        for(let i=fx.count(dt*60);i>0;i--)
          fx.emit(comet?Fire:Spark,x,height,h.y,comet?55:0,130,0,comet?16:2,.34,tint,1,0,1,-7);
        if(h.time<.075&&!seen.has(h)){
          seen.add(h);
          fx.impact(h.x,h.y,h.r,color);
          fx.wave(h.x,h.y,h.r,tint);
        }
      }
    }
    if(t.done) continue;
    if(t.time<1.6 && cardVisible(t.x,t.y)){
      const card=place(a?'tarot':'tarotNode',t.x,t.y),u=Math.max(0,Math.min(1,t.time/.75));
      const index=faces.indexOf(t.face)+1;
      card.position.y=81+7*Math.sin(time*2.7)+u*30;
      if(a){
        card.children.at(-1).material=cardPaint(index);
        card.rotation.set(-.42,Math.PI*u*u*(3-2*u),.05*Math.sin(time));
      }else poseTarotNode(card,index,time,u,fx);
      card.scale.setScalar(Math.min(1,(1.6-t.time)*2.5));
      fx.seal(t.x,t.y,53,'#bf67ff',.95);
      fx.light(t.x,t.y,140,glow('#a738ff'),1.8);
      fx.sprite(Glow,t.x,36,t.y,112,glow('#ad47ff'),.45);
      if(t.time>=0 && !seen.has(t)){
        seen.add(t);
        fx.wave(t.x,t.y,100,glow('#d17fff'),.8);
      }
    }
    if(t.time<.75) continue;
    if(t.face==='Hanged Man'&&!t.spawned){
      fx.holy(t.x,t.y,55,'#62ffcb',.9);
      fx.seal(t.x,t.y,55,'#62ffcb',1);
    }
    if(t.face==='Sun'){
      fx.zone(t.x,2,t.y,420,'#ff7313',.23,1);
      fx.seal(t.x,t.y,420,'#ffb438',.32);
      for(let i=0;i<42;i++){
        const a=time*.18+i*Math.PI/21;
        fx.sprite(Fire,t.x+418*Math.cos(a),8,t.y+418*Math.sin(a),20,glow('#ff7322'),.88);
      }
    }
    for(const m of t.mobs){
      if(m.dead) continue;
      if(t.face==='Magician'){
        const hat=place('topHat',m.x,m.y,m.large?156:90);
        hat.rotation.set(.13*Math.sin(time*2+m.id),time*.7,.08);
        hat.position.y=9+4*Math.sin(time*3+m.id);
        const color=t.shield>0?'#ff466e':warded(m)?'#a573ff':'#54ffbb';
        fx.seal(m.x,m.y,90,color,.48);
        fx.zone(m.x,2,m.y,90,color,.21);
        fx.light(m.x,m.y,125,glow(color),.75);
      } else if(t.face==='Chariot'){
        poseCavalier(place('cavalier',m.x,m.y,104),m,time);
        if(m.aim>0){
          const ray=place('chargeRay',m.x,m.y);
          ray.rotation.set(0,-m.angle,0);
          ray.scale.set(451,1,70);
          fx.light(m.x,m.y,103,glow('#ff2538'),1);
        }
        if(m.charge>0) fx.sprite(Trail,m.x,24,m.y,38,glow('#ae56ff'),.94,800*Math.cos(m.angle),0,800*Math.sin(m.angle));
      } else if(t.face==='Emperor'){
        fx.holy(t.x,t.y,74,'#ffac34',.35);
        const beam=place('sunRay',t.x,t.y);
        beam.position.y=24;
        beam.rotation.set(0,-t.angle,0);
        const width=t.time<1.75?18:68;
        beam.scale.set(490,width,width);
        for(const sign of [-1,1]){
          for(let j=1;j<=9;j++){
            const d=sign*51*j,x=t.x+Math.cos(t.angle)*d,z=t.y+Math.sin(t.angle)*d;
            fx.light(x,z,93,glow('#ff6d12'),width*.004);
            if(t.time>=1.75 && fx.count(dt*6)) fx.emit(Spark,x,24,z,0,54,0,1.3,.3,glow('#ffc75a'));
          }
        }
      } else if(hiddenTarot(m)){
        fx.vortex(m.x,4,m.y,23,glow('#ba97ff'),.18);
      }
    }
  }
}
