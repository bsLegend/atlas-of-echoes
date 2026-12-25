import { atlasOpen } from '../campaign/progress';
import { ARCANA_DAMAGE_TIER, MAX_ARCANA_NOTES, TAROT_PATH_COST, chestLootRolls, chestMultiplier, chestTrials, dice, faces, pick, randomCard, upgradeCard, ended, suits } from '../../data/arcana';
import { runtime, state } from '../../state/store';
import { saveGame } from '../../state/save';
import { showLootBanner, updateHUD } from '../../ui/hud';
import { showPetActivationBanner } from '../../ui/modals/gachaModal';
import { damagePlayer } from '../combat';
import { fits, isWalkable } from '../placement';
import { getLeagueBonuses, spawnLeagueMob } from './shared';
import { getPetBonuses } from '../pactspirits';
import { dropLootAt } from '../loot';
import { rebuildSpatial } from '../spatial';
import { Engine3D } from '../../render/engine3d';
import { BIOMES } from '../../data/biomes';
import { computeMonsterDamage } from '../../data/enemyArchetypes';
import { TILE_SIZE } from '../../data/constants';
import { computeMapTotals } from '../../data/mapMods';

type Point={x:number,y:number};
type Mob=Point & Record<string,any>;
type Hazard=Point & {kind:'orb'|'bolt'|'star'|'thunder'|'comet',time:number,life:number,r:number,vx?:number,vy?:number};
function trial(at:Point,face=pick(faces)){
  return {x:at.x,y:at.y,face,time:-1,clearDelay:0,done:false,mobs:[] as Mob[],spawned:false,
    warden:null as import("../../types").Enemy | null,shield:0,next:0,blastCooldown:0,hazards:[] as Hazard[],angle:0};
}
type Trial=ReturnType<typeof trial>;
type Reward=Point & {copy?:boolean};
type Arena=Point & {lingering?:Trial[],rewards:Reward[],chests:number[],index:number,deaths:number,phase:'ready'|'fight'|'reward'|'finished',protection:number};
export interface Arcana { trials:Trial[],arena?:Arena }
export const book=()=>state.arcana ??= {notes:0,hand:[]};
export const current=()=>runtime.leagues?.arcana;
// Keep previous chest attacks visible without counting them as current trials.
export function sceneTrials(league:Arcana){
  const lingering=league.arena?.lingering;
  return lingering?.length ? league.trials.concat(lingering) : league.trials;
}
export function scatter(points:Point[]){
  runtime.leagues.arcana={trials:points.map(p=>trial(p))};
}
const dist=(a:Point,b:Point=runtime.player)=>Math.hypot(a.x-b.x,a.y-b.y);
const offset=(p:Point,a:number,r:number)=>({x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r});
const notice=(s:string)=>showLootBanner(s,'text-purple-300');
export function enterArcana(){
  const path=book().path;
  if(!atlasOpen(state)||runtime.mode!=='hideout'||!path||!ended(path)) return;
  const size=27, center=size*TILE_SIZE/2, grid=new Uint8Array(size*size);
  for(let y=2;y<size-2;y++) for(let x=2;x<size-2;x++)
    if(Math.hypot(x-13,y-13)<11.6) grid[y*size+x]=1;
  const tier=Math.min(16,Math.max(1,state.maxTierUnlocked));
  const chests=[...path.chests].sort((a,b)=>a-b);
  const arena:Arena={x:center,y:center,index:0,chests,rewards:[],deaths:0,phase:chests.length?'ready':'finished',protection:0};
  delete book().path;
  Object.assign(runtime,{
    mode:'map',biome:BIOMES.find(b=>b.id==='crimson_temple'),mapTier:tier,monsterLevel:state.level+2*(tier-1),
    mapMods:[],mapStats:computeMapTotals([]),mapTime:0,mapCompleted:false,mapCorrupted:false,mapVaalImplicit:null,mapRarity:'normal',
    mapW:size,mapH:size,mapFeatures:[],grid,explored:new Uint8Array(size*size).fill(1),chunks:new Map(),
    enemies:[],totalMapMobs:0,props:[],hazards:[],groundLoot:[],portalPos:null,shrines:[],activeShrines:{},strongboxes:[],
    projectiles:[],enemyProjs:[],pendingEchoCasts:[],pendingBarrageShots:[],phantasms:[],effects:[],particles:[],floaters:[],
    brands:[],totems:[],brandMeteors:[],consecratedZones:[],targetEnemy:null,mapBlessedPets:[],
    ritual:{tribute:0,completed:0,activeAltarId:null,offerings:[],rerolls:0,freeRerolls:0},
    leagues:{arcana:{arena,trials:[]},breaches:[],abysses:[],rituals:[],legions:[],expeditions:[],afterlights:[],outlaws:[]}
  });
  runtime.player.x=center; runtime.player.y=center+55;
  document.getElementById('zoneTitle').textContent='Court of Destiny';
  document.getElementById('editHideout').hidden=true;
  document.getElementById('minimapBox').classList.remove('in-hideout');
  document.getElementById('btnPortal').classList.remove('hidden');
  rebuildSpatial();
  if(Engine3D.active) Engine3D.rebuildLevel();
  updateHUD(); saveGame();
}
export function reviveArcana(){
  const a=current()?.arena;
  if(!a||++a.deaths>=5) return false;
  const p=runtime.player;
  Object.assign(p,{x:a.x,y:a.y+420,hp:p.maxHp,mp:p.maxMp,es:p.maxEs,bleedT:0,exilePoison:0});
  a.protection=3;
  notice((5-a.deaths)+' lives remaining');
  return true;
}
function startChest(a:Arena){
  const count=chestTrials(a.chests[a.index]),pool=faces.filter(face=>face!=='Hanged Man');
  if(count) a.phase='fight';
  else revealReward(a);
  for(const t of current().trials){
    if(t.done && t.hazards.length) (a.lingering??=[]).push(t);
  }
  current().trials=Array.from({length:count},(_,i)=>{
    const face=pick(pool);
    pool.splice(pool.indexOf(face),1);
    const t=trial(offset(a,i*Math.PI*2/count,count===1||face==='Emperor'?0:190),face);
    t.time=0;
    return t;
  });
  if(count) notice(current().trials.map(t=>'The '+t.face).join(' · '));
}
function revealReward(a:Arena){
  a.phase='reward';
  a.rewards=[{x:a.x,y:a.y}];
}
function collect(a:Arena,chest:Reward){
  const tier=a.chests[a.index], petIds=runtime.mapBlessedPets||[];
  const lb=getLeagueBonuses(petIds);
  const {arcanaLoot,arcanaRank,arcanaRarity=0}=lb;
  if(!chest.copy && arcanaRank){
    const count=chestMultiplier(arcanaRank,Math.random());
    if(count>1){
      a.rewards=Array.from({length:count},(_,i)=>({
        ...offset(a,i*2*Math.PI/count-(count===3?Math.PI/2:0),116),copy:true
      }));
      // The chests split at once. Only encounters wait for this banner.
      showPetActivationBanner(['lucia_arcana'],'arcana',a.x,a.y,count);
      notice('Lucia · '+count+' '+suits[tier]+' Chests of Destiny');
      return;
    }
  }
  a.rewards.splice(a.rewards.indexOf(chest),1);
  const count=chestLootRolls(tier,arcanaLoot,Math.random());
  const rarity=(1.5+tier)*(1+arcanaRarity);
  const bonuses={lb,pb:getPetBonuses({petIds})};
  for(let i=0;i<count;i++) dropLootAt(chest.x,chest.y,rarity,{},bonuses);
  notice(suits[tier]+' Chest of Destiny');
  if(!a.rewards.length){
    a.index++;
    a.phase=a.index===a.chests.length?'finished':'ready';
  }
  saveGame();
}
export function interactArcana(manual=true,target?:Point){
  const league=current();
  if(!league) return false;
  const a=league.arena,reach=manual?125:48;
  if(a){
    if(manual && a.phase==='ready') { startChest(a); return true; }
    if(a.phase==='reward'){
      let nearest:Reward;
      for(const chest of a.rewards){
        if(target && chest!==target) continue;
        if(dist(chest)<reach && (!nearest || dist(chest)<dist(nearest))) nearest=chest;
      }
      if(nearest){collect(a,nearest);return true;}
    }
  } else {
    const t=league.trials.find(t=>t.time<0&&dist(t)<reach);
    if(t){t.time=0;notice('The '+t.face);return true;}
  }
  return false;
}
function hatPosition(t:Trial):Point{
  // Try different directions and distances, keeping the best gap in narrow rooms.
  const start=Math.random()*2*Math.PI;
  let best:Point={x:t.x,y:t.y},gap=0;
  for(let i=0;i<32;i++){
    const angle=start+i*2.4;
    let q:Point=t;
    const radius=144+Math.random()*72;
    for(let d=16;d<=radius;d+=16){
      const step=offset(t,angle,d);
      if(!fits(step.x,step.y,15)) break;
      q=step;
    }
    const space=Math.min(dist(q,t)*1.5,...t.mobs.map(m=>dist(q,m)));
    if(space>=144) return q;
    if(space>gap){best=q;gap=space;}
  }
  return best;
}
function summon(t:Trial){
  t.spawned=true;
  const hat=t.face==='Magician',rider=t.face==='Chariot',boss=t.face==='Emperor';
  const n=boss?1:hat||rider?4:8,large=Math.floor(Math.random()*4);
  // Stagger the outer rings. Up to four trials can run together in the Court.
  const special=hat||rider||boss, arena=current()?.arena;
  const extras=special?(arena?0:8):(arena?24:40);
  for(let i=0;i<n+extras;i++){
    const outer=i>=n;
    const ring=outer?1+Math.floor((i-n)/8):0;
    const angle=outer?((i-n)%8+ring*.5)*Math.PI/4:i*2*Math.PI/n;
    let r=outer?160+(ring-1)*40:boss||hat?0:rider?205:95;
    let q=hat&&!outer?hatPosition(t):offset(t,angle,r);
    while(r>0&&!isWalkable(q.x,q.y)) q=offset(t,angle,r=Math.max(0,r-16));
    // Extra guards must not become decoy hats, charging riders or additional Emperors.
    if(outer && special){
      spawnLeagueMob(q.x,q.y,'vanguard','magic',{customName:'Arcana Guard'},ARCANA_DAMAGE_TIER);
      continue;
    }
    const mob=spawnLeagueMob(q.x,q.y,'vanguard','magic',{customName:hat?'Top Hat':rider?'Charioteer':'The '+t.face,
      isLeagueBoss:boss,bodyScale:boss?1.38:undefined,tarot:t,large:hat&&i===large,stationaryTarot:hat||rider||boss,charge:0,rest:0,aim:0},ARCANA_DAMAGE_TIER);
    if(rider){mob.maxHp*=5;mob.hp=mob.maxHp;}
    t.mobs.push(mob as Mob);
  }
}
export function warded(e:Mob){
  const t:Trial=e.tarot;
  return t && (t.face==='Magician' && (t.shield>0||dist(e)>90) || t.face==='Chariot' && e.rest<=0);
}
export function hiddenTarot(e:Mob){
  return e.tarot && (e.tarot.face==='Magician'||e.tarot.face==='Chariot'||e.tarot.face==='Hermit'&&dist(e)>105);
}
function warn(t:Trial,at:Point,kind:Hazard['kind'],r:number,life:number){
  t.hazards.push({x:at.x,y:at.y,kind,r,time:life,life});
}
export function tarotDeath(e:Mob){
  const t:Trial=e.tarot;
  if(!t||t.done||t.clearDelay>0) return;
  if(t.face==='Devil') warn(t,e,'orb',16,1);
  if(t.face==='Magician'){
    if(e.large) t.mobs.forEach(m=>m.dead=true);
    else {runtime.player.stunT=Math.max(.5,runtime.player.stunT||0); t.shield=2;}
  }
  if(t.mobs.some(m=>!m.dead)) return;
  if(t.face==='Devil'||t.face==='Judgement'){
    t.clearDelay=1;
    return;
  }
  completeTrial(t);
}
function completeTrial(t:Trial){
  t.done=true;
  if(current()?.arena) return;
  const b=book();
  let msg='Tarot Trial complete';
  if(b.notes<MAX_ARCANA_NOTES){
    b.notes++;
    msg='+1 Note of Arcana · '+b.notes+'/'+TAROT_PATH_COST;
  }
  const lb=getLeagueBonuses();
  function deal(chance:number,draw:()=>string){
    if(b.hand.length>=10 || !chance || Math.random()>=chance) return;
    const card=draw();
    b.hand.push(card);
    msg+=' · '+card;
  }
  deal(.25+(lb.arcanaCard||0),randomCard);
  deal(lb.arcanaDice,()=>pick(dice));
  deal(lb.arcanaUpgrade,upgradeCard);
  notice(msg); saveGame();
}
function strike(t:Trial,fraction:number,dmgType='phys',multiplier=1){
  const league=current();
  if(!league?.trials.includes(t) && !league?.arena?.lingering?.includes(t)) return;
  const p=runtime.player;
  // Hanged Man can strike before its magic vanguards spawn.
  const floor=t.mobs[0]?.dmg??computeMonsterDamage({
    tier:ARCANA_DAMAGE_TIER,rarity:'magic',archetype:'melee',mapStats:runtime.mapStats
  });
  damagePlayer(multiplier*Math.max(floor,(p.maxHp+p.maxEs)*fraction),false,{spell:dmgType!=='phys',dmgType,source:'The '+t.face});
}
function hazards(t:Trial,dt:number){
  t.blastCooldown-=dt;
  const next:Hazard[]=[];
  for(const h of t.hazards){
    h.time-=dt;
    if(h.kind==='bolt'){
      h.x+=h.vx*dt;h.y+=h.vy*dt;
      if(!isWalkable(h.x,h.y)) continue;
      if(dist(h)<27){strike(t,.55);continue;}
    }
    if(h.time>1e-9){next.push(h);continue;}
    if(h.kind==='orb'){
      for(const [vx,vy] of [[355,0],[-355,0],[0,355],[0,-355]])
        next.push({...h,kind:'bolt',vx,vy,time:2,life:2});
    } else if(h.kind!=='bolt' && t.blastCooldown<=0 && dist(h)<h.r && (h.kind!=='comet'||dist(t)<=420)){
      // Overlapping warnings in a single volley should only hit once.
      t.blastCooldown=.3;
      if(h.kind==='comet'){strike(t,1.2);strike(t,1.75,'fire');}
      else if(h.kind==='thunder') strike(t,8.5,'light');
      else strike(t,.5);
    }
  }
  t.hazards=next;
}
function chariot(t:Trial,m:Mob,dt:number){
  if(m.rest>0){m.rest=Math.max(0,m.rest-dt);return;}
  if(m.charge>0){
    m.charge-=dt;
    const q=offset(m,m.angle,820*dt);
    if(!fits(q.x,q.y,m.r)||m.charge<=0){m.rest=2.5;m.charge=0;return;}
    Object.assign(m,q);
    if(!m.hit&&dist(m)<40){strike(t,.39,'phys',5);m.hit=true;}
  } else if(m.aim>0){
    m.aim-=dt;
    if(m.aim<=0) m.charge=.55;
  } else {
    m.angle=Math.atan2(runtime.player.y-m.y,runtime.player.x-m.x);
    m.hit=false;m.aim=1.35;
  }
}
function tick(t:Trial,dt:number){
  if(t.time<0||(t.done&&!t.hazards.length)||!current()?.trials.includes(t)) return;
  hazards(t,dt);
  if(t.done||!current()?.trials.includes(t)) return;
  if(t.clearDelay>0){
    t.clearDelay-=dt;
    if(t.clearDelay<=1e-9) return completeTrial(t);
  }
  t.time+=dt;
  const age=t.time-.75,p=runtime.player;
  if(age<0) return;
  t.shield-=dt;
  if(!t.spawned){
    if(t.face==='Hanged Man'&&dist(t)>55){
      // A stage actor only. It never joins the combat or targeting lists.
      t.warden ??= {id:-1,type:'juggernaut',r:40,hp:1,maxHp:1,sealed:true,x:t.x,y:t.y-70,
        tarotWarden:true,tarot:t,bodyScale:2.6,atkCd:1};
      if(age<2.5) return;
      const angle=Math.atan2(t.y-p.y,t.x-p.x);
      let remaining=Math.min(450*dt,dist(t)), blocked=false;
      while(remaining>0 && dist(t)>55){
        const step=Math.min(8,remaining), q=offset(p,angle,step);
        if(!fits(q.x,q.y,14)){ blocked=true; break; }
        Object.assign(p,q);
        remaining-=step;
      }
      if(!blocked && dist(t)>55){
        if(age>=t.next){strike(t,.1);t.next=age+.2;}
        return;
      }
    }
    if(t.face==='Judgement'){
      for(let i=-5;i<=5;i++) for(let j=-5;j<=5;j++)
        if(i*i+j*j<=26) warn(t,{x:t.x+i*73,y:t.y+j*73},'thunder',45,.5+Math.random());
    }
    summon(t);
  }
  if(t.face==='Chariot') for(const m of t.mobs) if(!m.dead) chariot(t,m,dt);
  if(t.face==='Emperor'){
    t.angle=age*.65;
    const m=t.mobs[0];
    m.x=t.x; m.y=t.y;
    const dx=p.x-m.x,dy=p.y-m.y;
    if(age>1&&age>=t.next&&dist(m)<490&&Math.abs(dx*Math.sin(t.angle)-dy*Math.cos(t.angle))<27){
      strike(t,2.9);t.next=age+.55;
    }
  }
  if(age<t.next) return;
  if(t.face==='Stars'){
    warn(t,p,'star',95,1.55);
    // Sample a fresh position for each strike, then leave its warning fixed.
    t.next=age+.37;
  }
  if(t.face==='Sun'){
    for(let i=0;i<6;i++) warn(t,offset(t,Math.random()*Math.PI*2,Math.random()*360),'comet',60,1.45);
    if(age>=1.7 && dist(t)<=420) strike(t,.12,'fire');
    if(dist(t)<=420) warn(t,offset(t,Math.atan2(p.y-t.y,p.x-t.x),Math.min(360,dist(t))),'comet',78,1.45);
    t.next=age+1.7;
  }
}
export function updateArcana(dt:number){
  const league=current();
  if(!league) return;
  const a=league.arena;
  if(a) a.protection-=dt;
  if(a?.lingering){
    for(let i=a.lingering.length-1;i>=0;i--){
      const t=a.lingering[i];
      hazards(t,dt);
      if(current()!==league) return;
      if(!t.hazards.length) a.lingering.splice(i,1);
    }
  }
  for(const t of league.trials) tick(t,dt);
  if(current()!==league) return;
  if(a){
    if(a.phase==='fight'&&league.trials.every(t=>t.done)) revealReward(a);
    const prompt={ready:'[F] Start fight',fight:'Clear all trials',reward:'Collect chest [F]',finished:'[T] Return to hideout'};
    const sub=document.getElementById('zoneSub');
    const text=(5-a.deaths)+' lives · '+a.index+'/'+a.chests.length+' · '+prompt[a.phase];
    if(sub.textContent!==text) sub.textContent=text;
  }
  interactArcana(false);
}
