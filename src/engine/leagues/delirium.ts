import { atlasOpen } from '../campaign/progress';
import { areaItemLevel } from '../campaign/area';
import { getPlayerStats } from '../../state/stats';
import { rollPack } from '../../data/enemyArchetypes';
import { keyHints } from '../../ui/keyHints';
import { balanceBonusOrb } from '../../data/currencies';
import { BIOMES } from '../../data/biomes';
import { TILE_SIZE } from '../../data/constants';
import { DELIRIUM_MONSTER_MODS, DELIRIUM_ORBS, DELIRIUM_REWARD_TYPES, SIMULACRUM, SIMULACRUM_WAVE_MODS } from '../../data/leagues';
import { computeMapTotals } from '../../data/mapMods';
import { audio } from '../../render/audio';
import { Engine3D } from '../../render/engine3d';
import { makeItem, makeJewel } from '../../state/items';
import { rollGroundTier } from '../dropRoll';
import { areaRarity } from '../loot';
import { saveGame } from '../../state/save';
import { runtime, state } from '../../state/store';
import { showLootBanner, updateHUD } from '../../ui/hud';
import { startLeagueEncounter } from '../pactspirits';
import { rebuildSpatial } from '../spatial';
import { dropMap } from '../openMap';
import { getLeagueBonuses, spawnLeagueMob } from './shared';

type Point = { x:number, y:number } | Record<string, number>;
const distance = (a:Point, b:Point) => Math.hypot(a.x-b.x, a.y-b.y);
const pick = <T>(list:T[]) => list[Math.floor(Math.random()*list.length)];
const fog = () => runtime.leagues?.delirium;

function newFog(origin:Point, mode:'mirror'|'map'|'arena', pct=0) {
  return runtime.leagues.delirium = {
    x:origin.x, y:origin.y, mode, state:'dormant', pct, innerR:0, outerR:mode==='mirror'?96:Infinity,
    elapsed:0, outOfFogTimer:5, paused:false, radius:1, packCd:2, packs:0,
    progress:0, cost:80, costStep:45, packLimit:20, packDelay:5, tiles:[], kills:0, dropMult:1, blessedPets:[], bossRoll:Math.random(), bossSpawned:false,
    lb:getLeagueBonuses()
  };
}

// Follow the shortest walkable route to the boss through the opening corridor.
export function mirrorPosition(goal:Point) {
  const { grid, mapW:w, player:p } = runtime;
  const start = Math.floor(p.y/TILE_SIZE)*w + Math.floor(p.x/TILE_SIZE);
  const target = Math.floor(goal.y/TILE_SIZE)*w + Math.floor(goal.x/TILE_SIZE);
  const prev = new Int32Array(grid.length).fill(-1);
  const queue = [start];
  prev[start] = start;
  for (let i=0; i<queue.length && prev[target]<0; i++) {
    const at = queue[i];
    for (const n of [at-1, at+1, at-w, at+w]) {
      if (grid[n]===1 && prev[n]===-1) { prev[n]=at; queue.push(n); }
    }
  }
  const center = (i:number) => ({ x:(i%w+0.5)*TILE_SIZE, y:(Math.floor(i/w)+0.5)*TILE_SIZE });
  let at = prev[target]>=0 ? target : queue[queue.length-1];
  while (at!==start && distance(center(at),p)>260) at=prev[at];
  return center(at);
}

export function updateDeliriumRadius() {
  const d = fog();
  d.radius = 1;
  for (const e of runtime.enemies) d.radius=Math.max(d.radius,distance(d,e));
}

export function prepareDelirium(goal:Point, rewards:string[]=[]) {
  newFog(mirrorPosition(goal), rewards.length?'map':'mirror', rewards.length*20);
  updateDeliriumRadius();
  if (rewards.length) activateDelirium(rewards);
}

function tile(d, type=pick(DELIRIUM_REWARD_TYPES), tier=1) {
  const bonus = Math.random()<d.lb.deliriumHoarder ? pick(DELIRIUM_REWARD_TYPES.filter(t=>t!==type)) : null;
  return { type, tier, bonus };
}

export function activateDelirium(rewards:string[]=[]) {
  const d=fog();
  if (!d || d.state!=='dormant') return false;
  d.rewards=rewards;
  return startLeagueEncounter('delirium', d, proc=>{
    d.dropMult=proc.mult;
    d.blessedPets=proc.pets;
    d.lb=getLeagueBonuses(proc.pets);
    d.state='active';
    if (d.mode==='mirror') {
      runtime.effects.push({type:'nova',x:d.x,y:d.y,r:95,life:0.45,maxLife:0.45,color:'#e2e8f0'});
      const count=1+d.lb.deliriumBonusTile+Number(Math.random()<d.lb.deliriumExtraReward);
      d.tiles=Array.from({length:count},()=>tile(d));
    } else d.tiles=rewards.map(type=>tile(d,type,0));
    audio.playDeliriumStart();
  });
}

export function deliriousPct(at:Point) {
  const d=fog();
  if (d?.state!=='active') return 0;
  if (d.mode!=='mirror') return d.pct;
  const r=distance(at,d);
  if (r<d.innerR || r>d.outerR) return 0;
  return Math.min(100,10+90*r/d.radius*(1+d.lb.deliriumDifficulty));
}

export function deliriumMitigation(e) {
  if (e.sealed) return 0;
  const elite=e.isBoss || e.isLeagueBoss || e.rarity==='rare', pct=deliriousPct(e);
  const cut=Math.min(100,pct)*(elite ? 0.0065 : 0.0072);
  if (pct<=100) return 1-cut;
  // Past 100% the reduction approaches its cap instead of reaching immunity.
  const cap=elite ? .92 : .95;
  return 1-cap+(cap-cut)*Math.exp((100-pct)/100);
}

/** Monster damage in the fog: +30% at 100% Delirious, +40% at 200%. */
export function deliriumDamage(at:Point) {
  const pct=deliriousPct(at);
  return 1+Math.min(100,pct)*.003+Math.max(0,pct-100)*.001;
}

/** Permanent 200% fog. Its reward bars fill quickly and pay out when the boss dies. */
export function startUnbrokenFog(goal:Point, scale:number) {
  const d=newFog(goal,'map',200);
  Object.assign(d,{state:'active',banked:true,cost:60/scale,costStep:30/scale,speed:1.15,packLimit:40,packDelay:4});
  updateDeliriumRadius();
  d.tiles=['Currency','Jewellery',pick(DELIRIUM_REWARD_TYPES)].map(type=>tile(d,type,0));
  audio.playDeliriumStart();
}

export function burstFog(at:Point) {
  for (const t of fog().tiles) {
    for (let i=0;i<t.tier;i++) payout(at,t);
    t.tier=0;
  }
}

function scatter({x,y}:Point) {
  const a=Math.random()*Math.PI*2, r=20+Math.random()*65;
  return { x,y,tx:x+Math.cos(a)*r,ty:y+Math.sin(a)*r,t:0 };
}

function currency(at:Point, curId:string, amount=1) {
  curId = balanceBonusOrb(curId);
  runtime.groundLoot.push({kind:'currency',curId,amt:amount*fog().dropMult,...scatter(at)});
}

const SPLINTER_RATE = 1 / 3;

function splinters(at:Point, base:number, boss=false) {
  const {lb,mode}=fog();
  if (mode==='arena') return;
  const amount=base*(1+lb.deliriumSplinterMult)*(boss?1+lb.deliriumBossSplinters:1)*(mode==='map'?1.5:1);
  currency(at,'simulacrum_splinter',Math.max(1,Math.round(amount)));
}

function orb(at:Point, chance:number) {
  const {lb}=fog();
  if (Math.random()<chance*(1+lb.deliriumOrbChance)) currency(at,pick(Object.keys(DELIRIUM_ORBS)));
}

function reward(at:Point, type:string, source?:string) {
  const d=fog();
  switch (type) {
    case 'Currency': return currency(at,pick(['chaos','chaos','alchemy','vaal','exalted']),2);
    case 'Gems': return currency(at,'energy_core');
    case 'Maps & Fragments':
      reward(at,'League Fragments');
      return reward(at,'Maps');
    case 'Maps':
      if (runtime.campaign) return currency(at,pick(['alchemy','chaos','vaal','exalted']),2);
      for (let i=0;i<d.dropMult;i++) dropMap({x:at.x,y:at.y},runtime.mapTier,'rare');
      return;
    case 'League Fragments': return currency(at,pick(['breach_splinter','abyss_eye','expedition_artifact','tower_coin']),3);
  }
  const slot=type==='Weapons'?'weapon':type==='Armor'?pick(['helm','gloves','chest','boots']):
    type==='Jewellery'?pick(['amulet','ring1','belt']):null;
  for (let i=0;i<d.dropMult;i++) {
    const item=makeItem(slot,type==='Unique'?'unique':'rare',areaItemLevel()+1,d.lb.deliriumTierBoost,
      {source,lootTier:4,rarityBonus:2.5,allowFractured:true});
    runtime.groundLoot.push({kind:'item',item,...scatter(at)});
  }
}

function payout(at:Point, t) {
  const singular = fog().mode==='map' && t.type==='Unique';
  reward(at,t.type,singular ? 'singularOrb' : undefined);
  if (t.bonus) reward(at,t.bonus);
}

function tierUp(d) {
  for (const t of d.tiles) {
    t.tier++;
    if (d.mode==='map' && !d.banked) payout(runtime.player,t);
  }
  const tier=d.tiles[0].tier;
  if (d.mode==='mirror' && [3,5,7].includes(tier) && d.tiles.length<4) d.tiles.push(tile(d));
  d.cost+=d.costStep;
  audio.playDeliriumTierUp();
}

export function endDelirium() {
  const d=fog();
  if (d?.mode!=='mirror' || d.state!=='active') return;
  d.state='done';
  if (d.kills) {
    for (const t of d.tiles) for (let i=0;i<t.tier;i++) payout(runtime.player,t);
    splinters(runtime.player,(1+d.tiles[0].tier/2)*SPLINTER_RATE);
    orb(runtime.player,Math.min(0.55,d.tiles[0].tier*0.07));
  }
  for (const e of runtime.enemies) if (e.isDelirium) e.dead=true;
  runtime.effects.push({type:'nova',x:runtime.player.x,y:runtime.player.y,r:180,life:0.6,maxLife:0.6,color:'#e2e8f0'});
  audio.playDeliriumEnd();
}

export function onDeliriumEnemyKilled(e) {
  const d=fog(), pct=deliriousPct(e);
  if (!pct) return;
  d.kills++;
  // Six boss kills per full arena. Only roll after the fog check above.
  const voices = runtime.inSimulacrum && d.mode==='arena' && e.deliriumBoss && Math.random()<.025;
  if (voices || Math.random() < (e.deliriumBoss ? .25 : .003 + pct*.00005)) {
    const rarity = voices ? 'unique' : Math.random()<.35 ? 'rare' : 'magic';
    const item = makeJewel(areaItemLevel(),rarity,true,!!voices,undefined,rollGroundTier(rarity,areaRarity()));
    runtime.groundLoot.push({kind:'item',item,...scatter(e)});
    if (voices) showLootBanner(`Voices · ${item.cluster.count-3} small passives`, 'text-orange-300');
  }
  if (e.deliriumMod==='Vengeful Blast') blast(e,e,72,0.95,'chaos',0.85);
  if (e.deliriumBoss) {
    splinters(e,(4+Math.round(runtime.mapTier*0.375))*SPLINTER_RATE,true);
    orb(e,0.65);
    if (Math.random()<0.35) reward(e,'Unique');
    if (d.mode!=='arena') { tierUp(d); tierUp(d); }
  } else if (e.isDelirium && d.mode!=='arena' && Math.random()<SPLINTER_RATE*(d.mode==='map'?0.08:0.045)) {
    splinters(e,2);
  }
  if (d.mode==='arena') return;
  if (e.isBoss && !e.deliriumBoss) orb(e,0.2);
  const value=e.isBoss || e.isLeagueBoss ? 25 : e.rarity==='rare'?8:e.rarity==='magic'?3:1;
  d.progress+=value*(1+d.lb.deliriumProgress);
  while (d.progress>=d.cost) { d.progress-=d.cost; tierUp(d); }
}

function boss(at:Point, kosis:boolean) {
  const name=kosis?'Kosis, The Revelation':'Omniphobia, Fear Manifest';
  const e=spawnLeagueMob(at.x,at.y,kosis?'juggernaut':'revenant','rare',{
    isDelirium:true, isLeagueBoss:true, customName:name, deliriumBoss:kosis?'kosis':'omniphobia',
    archetype:'melee', ranged:false, combatRange:65, speed:kosis?90:182, nightmareCd:1.6
  });
  if (kosis) e.es=e.maxEs=e.maxHp*0.55;
  showLootBanner(name,'text-purple-300');
}

function blast(e, at:Point, r:number, life:number, dmgType:string, scale:number, extra={}) {
  runtime.effects.push({type:'telegraph',x:at.x,y:at.y,r,life,maxLife:life,dmgType,
    dmg:e.dmg*scale*deliriumDamage(e),attacker:e,source:e.deliriumMod || e.name,color:'#c084fc',...extra});
}

function radial(at:Point,a:number,r:number) {
  return {x:at.x+Math.cos(a)*r,y:at.y+Math.sin(a)*r};
}

export function updateNightmare(e,dt:number,dist:number) {
  if (dist>620 || !deliriousPct(e)) return;
  if (!e.deliriumRolled) {
    e.deliriumRolled=true;
    if (!e.isBoss && !e.isLeagueBoss && Math.random()<(e.isDelirium?0.25:0.06)) e.deliriumMod=pick(DELIRIUM_MONSTER_MODS);
  }
  if (!e.deliriumBoss && (!e.deliriumMod || e.deliriumMod==='Vengeful Blast')) return;
  const p=runtime.player, a=Math.atan2(p.y-e.y,p.x-e.x);
  e.nightmareCd=(e.nightmareCd??2)-dt;
  if (e.nightmareCd>0) return;
  e.nightmareCd=e.deliriumBoss?3.8:5;
  e.alternate=!e.alternate;
  if (e.deliriumBoss==='omniphobia') {
    if (e.alternate) {
      runtime.effects.push({type:'lunge_line',x:e.x,y:e.y,x2:p.x,y2:p.y,r:24,life:0.95,maxLife:0.95,color:'#c084fc'});
      blast(e,p,95,0.95,'chaos',1.3,{dashEnemy:e});
    }
    else for (let i=0;i<10;i++) blast(e,radial(e,i*Math.PI/5,145),46,1,'chaos',0.85);
  } else if (e.deliriumBoss==='kosis' && !e.alternate) {
    for (let i=0;i<4;i++) blast(e,radial(p,i*Math.PI/2,80),86,1.3+i*0.22,'chaos',0.8);
  } else if (e.deliriumMod==='Winter Whorl') {
    for (let i=0;i<4;i++) runtime.enemyProjs.push({x:e.x,y:e.y,vx:0,vy:0,orbit:e,angle:i*Math.PI/2,
      life:3,r:7,dmg:e.dmg*0.55*deliriumDamage(e),color:'#bae6fd',dmgType:'cold',spell:true,attacker:e,source:e.deliriumMod});
  } else {
    if (e.deliriumBoss==='kosis') {
      // Hold two warning lines for 0.9s, then sweep across the original target.
      for (const side of [-1,1]) {
        const tip=radial(e,a+side*0.55,570);
        runtime.effects.push({type:'lunge_line',x:e.x,y:e.y,x2:tip.x,y2:tip.y,r:26,life:2,maxLife:2,
          sweep:side,angle:a,color:'#94a3b8',dmg:e.dmg*0.7*deliriumDamage(e),attacker:e,source:e.name});
      }
    } else for (let i=1;i<=8;i++) blast(e,radial(e,a,i*65),36,0.8+i*0.09,'light',0.58);
  }
}

export function sweepHitsPlayer(beam) {
  if (beam.life>1.1) return false;
  const angle=beam.angle+beam.sweep*(beam.life-0.55);
  const reach=beam.reach ?? 570, tip=radial(beam,angle,reach);
  beam.x2=tip.x; beam.y2=tip.y; beam.color=beam.hot ?? '#c084fc';
  const dx=runtime.player.x-beam.x, dy=runtime.player.y-beam.y;
  const along=dx*Math.cos(angle)+dy*Math.sin(angle);
  if (beam.hit || along<0 || along>reach || Math.abs(dx*Math.sin(angle)-dy*Math.cos(angle))>beam.r) return false;
  beam.hit=true;
  return true;
}

function engaged() {
  const l=runtime.leagues;
  return l.breaches.some(b=>b.state==='open') || l.abysses.some(b=>['traveling','fighting'].includes(b.state))
    || l.rituals.some(b=>b.state==='active') || l.legions.some(b=>['stasis','combat'].includes(b.state))
    || l.expeditions.some(b=>['detonating','combat'].includes(b.state))
    || l.outlaws?.some(b=>['escort','finale'].includes(b.state)) || runtime.strongboxes.some(b=>b.state==='ambush')
    || runtime.enemies.some(e=>!e.dead && (e.isBoss || e.deliriumBoss) && distance(e,runtime.player)<620);
}

const demonTypes = ['revenant','cultist','stalker'];

function demon(at:Point, type:string, rare=false) {
  return spawnLeagueMob(at.x,at.y,type,rare?'rare':Math.random()<0.2?'magic':'normal',
    {isDelirium:true,customName:'Delirium Demon'});
}

export function updateDelirium(dt:number) {
  const d=fog(), p=runtime.player;
  if (!d || d.state==='done') return;
  if (d.state==='dormant') {
    if (d.mode!=='mirror' || distance(p,d)<=55) activateDelirium(d.rewards);
    return;
  }
  if (d.mode==='arena') {
    const s=runtime.simulacrumState;
    d.protection=Math.max(0,(d.protection||0)-dt);
    if (s.fighting && !runtime.enemies.some(e=>!e.dead)) completeWave();
    return;
  }
  if (d.mode==='mirror') {
    d.outerR+=450*dt;
    d.paused=engaged();
    if (!d.paused && !d.lb.deliriumEndless) {
      d.elapsed+=dt;
      d.innerR=Math.max(0,d.elapsed-18-d.lb.deliriumDelay)*38/(1+d.lb.deliriumPersist);
      if (!deliriousPct(p)) d.outOfFogTimer-=dt;
      if (d.outOfFogTimer<=0) return endDelirium();
    }
  }
  const pct=deliriousPct(p);
  if (!pct) return;
  d.outOfFogTimer=5;
  // A single shared roll gives the cumulative chance at the deepest point reached.
  if (!d.bossSpawned && (d.mode==='map' || pct>=40) &&
      ((d.lb.deliriumGuarantee && pct>=40) || d.bossRoll<pct*0.0065*(1+d.lb.deliriumBossChance))) {
    d.bossSpawned=true;
    boss(radial(p,Math.atan2(p.y-d.y,p.x-d.x),190),runtime.mapTier>=11 && Math.random()<0.5);
  }
  d.packCd-=dt;
  if (d.packCd<=0 && d.packs<d.packLimit && d.packs<=Math.floor(d.kills/20)+2) {
    d.packCd=d.packDelay;
    d.packs++;
    const center=radial(p,Math.random()*Math.PI*2,205);
    const nextMob = rollPack(demonTypes);
    for (let i=0;i<5;i++) demon(radial(center,i*1.257,52),nextMob());
  }
}

function refreshArena() {
  rebuildSpatial();
  if (Engine3D.active) Engine3D.rebuildLevel();
  updateHUD();
  saveGame();
}

export function canEnterSimulacrum() {
  return atlasOpen(state) && runtime.mode==='hideout' && !runtime.savedParentMap && !runtime.bossRealm && !runtime.inSimulacrum &&
    (state.currencies.simulacrum_splinter||0)>=SIMULACRUM.cost;
}

export function enterSimulacrum() {
  if (!canEnterSimulacrum()) return false;
  const { mode, biome, mapTier, monsterLevel, mapMods, mapStats, mapTime, mapCompleted, mapCorrupted,
    mapVaalImplicit, mapRarity, mapW, mapH, mapFeatures, grid, explored, chunks, enemies, totalMapMobs, props,
    hazards, groundLoot, portalPos, leagues, ritual, shrines, activeShrines, strongboxes, player }=runtime;
  runtime.savedParentMap={
    world:{ mode, biome, mapTier, monsterLevel, mapMods, mapStats, mapTime, mapCompleted, mapCorrupted,
      mapVaalImplicit, mapRarity, mapW, mapH, mapFeatures, grid, explored, chunks, enemies, totalMapMobs, props,
      hazards, groundLoot, portalPos, leagues, ritual, shrines, activeShrines, strongboxes },
    x:player.x, y:player.y, title:document.getElementById('zoneTitle').textContent,
    sub:document.getElementById('zoneSub').textContent
  };
  state.currencies.simulacrum_splinter-=SIMULACRUM.cost;
  const size=23, center=size*TILE_SIZE/2;
  const floor=new Uint8Array(size*size);
  const tier=Math.min(16,Math.max(11,state.maxTierUnlocked));
  Object.assign(runtime,{
    inSimulacrum:true,simulacrumState:{wave:0,lives:6,fighting:false,mods:[]},
    mode:'map',biome:BIOMES.find(b=>b.id==='crimson_temple'),mapTier:tier,monsterLevel:state.level+2*(tier-1),
    mapMods:[],mapStats:computeMapTotals([]),mapTime:0,mapCompleted:false,mapCorrupted:false,mapVaalImplicit:null,mapRarity:'normal',
    mapW:size,mapH:size,mapFeatures:[],grid:floor,explored:new Uint8Array(size*size).fill(1),chunks:new Map(),
    enemies:[],totalMapMobs:0,props:[],hazards:[],groundLoot:[],portalPos:null,shrines:[],activeShrines:{},strongboxes:[],
    ritual:{tribute:0,completed:0,activeAltarId:null,offerings:[],rerolls:0,freeRerolls:0},
    leagues:{breaches:[],abysses:[],rituals:[],legions:[],expeditions:[],afterlights:[],outlaws:[]}
  });
  clearAttacks();
  for (let y=2;y<size-2;y++) for (let x=2;x<size-2;x++) {
    const dx=Math.abs(x-11), dy=Math.abs(y-11);
    if (dx+dy<=14 && !(dx===6 && dy===6)) floor[y*size+x]=1;
    if (dx===6 && dy===5) runtime.props.push({type:'brazier',x:(x+0.5)*TILE_SIZE,y:(y+0.5)*TILE_SIZE,seed:x+y,color:'#c084fc'});
  }
  player.x=center; player.y=center+380;
  newFog({x:center,y:center},'arena',20);
  activateDelirium();
  document.getElementById('zoneTitle').textContent='Simulacrum · T'+tier;
  document.getElementById('zoneSub').textContent = keyHints('[F] Start wave · [T] Leave arena');
  document.getElementById('btnPortal').classList.remove('hidden');
  document.getElementById('activeMapModsPanel').classList.add('hidden');
  refreshArena();
  return true;
}

function clearAttacks() {
  Object.assign(runtime,{projectiles:[],enemyProjs:[],pendingEchoCasts:[],pendingBarrageShots:[],
    phantasms:[],effects:[],particles:[],floaters:[],consecratedZones:[],targetEnemy:null});
}

export function exitSimulacrum() {
  const parent=runtime.savedParentMap;
  if (!runtime.inSimulacrum || !parent) return;
  clearAttacks();
  Object.assign(runtime,parent.world,{savedParentMap:null,inSimulacrum:false,simulacrumState:null});
  runtime.player.x=parent.x; runtime.player.y=parent.y;
  document.getElementById('zoneTitle').textContent=parent.title;
  document.getElementById('zoneSub').textContent=parent.sub;
  for (const id of ['btnPortal','activeMapModsPanel']) document.getElementById(id).classList.toggle('hidden',runtime.mode!=='map');
  refreshArena();
}

export function startWave() {
  const s=runtime.simulacrumState, d=fog();
  if (!s || s.fighting || s.wave>=15 || d.state!=='active') return false;
  s.fighting=true;
  const wave=++s.wave;
  d.pct=Math.round(20+80*(wave-1)/14);
  s.mods.push(pick(SIMULACRUM_WAVE_MODS));
  const stacks=(i:number)=>s.mods.filter(m=>m===SIMULACRUM_WAVE_MODS[i]).length;
  d.extraLightning=stacks(0)*0.04;
  d.speed=1+stacks(1)*0.04;
  d.tiles=Array.from({length:3+Math.floor(Math.random()*4)},()=>tile(d));
  const count=12+wave*2;
  const nextMob = rollPack(demonTypes);
  for (let i=0;i<count;i++) demon(radial(d,i*2.4,300+Math.random()*180),nextMob(),i%9===0);
  if ([8,12,15].includes(wave)) boss(radial(d,0,350),false);
  if ([10,14,15].includes(wave)) boss(radial(d,Math.PI,350),true);
  for (const e of runtime.enemies) if (!e.dead) {
    e.ailmentResistance=Math.min(0.5,stacks(2)*0.06);
  }
  runtime.totalMapMobs=count+Number([8,10,12,14,15].includes(wave))+Number(wave===15);
  rebuildSpatial();
  audio.playDeliriumStart();
  return true;
}

function completeWave() {
  const s=runtime.simulacrumState, d=fog();
  s.fighting=false;
  clearAttacks();
  for (const t of d.tiles) payout(d,t);
  for (let i=0;i<2+Math.floor(s.wave/5);i++) reward(d,'Currency');
  reward(d,'Gear');
  orb(d,s.wave%5===0?1:0.18);
  state.delirium={maxSimulacrumWave:Math.max(state.delirium?.maxSimulacrumWave||0,s.wave)};
  showLootBanner(s.wave===15?'Simulacrum complete · [T] Return':'Wave '+s.wave+' cleared · [F] Continue','text-purple-300');
  audio.playDeliriumEnd();
  saveGame();
}

export function reviveInSimulacrum() {
  const s=runtime.simulacrumState;
  if (!s || --s.lives<=0) return false;
  const p=runtime.player, d=fog();
  p.x=d.x; p.y=d.y+380;
  p.hp=p.maxHp; p.es=getPlayerStats().startingEs; p.mp=p.maxMp;
  p.bleedT=p.exilePoison=0;
  d.protection=3;
  showLootBanner('Simulacrum · '+s.lives+' portals remaining','text-purple-300');
  return true;
}

export function interactDelirium(x:number,y:number) {
  const d=fog();
  if (!d || distance(d,{x,y})>80) return false;
  if (d.mode==='arena') return startWave();
  if (d.state!=='dormant') return false;
  return d.mode==='mirror' && activateDelirium();
}
