import type { BrandInstance, Enemy } from '../types';
import { ARCANIST_BRAND_SPELLS, SKILLS } from '../data/skills';
import { getSupportDefs } from '../data/supports';
import { runtime, state } from '../state/store';
import { computeSkillCastParams, getPlayerStats } from '../state/stats';
import { audio } from '../render/audio';
import { simulation } from './clock';
import { applyDamage, castSkill } from './combat';
import { ground } from './activeSkills';
import { calculateSkillDamage } from './skillDamage';
import { castDamage } from './damagePipeline';
import { skillLanding } from './placement';
import { nearbyTargets, persistentDummy } from './ascendancyEffects';

let nextId = 1;
export function brandInterval(id:string, st, supps:string[]) {
  const dissipation = id==='penance_brand_of_dissipation';
  let inc = (st.atkSpd || 0)+(st.castSpeedBonus || 0)-(st.actionOnlySpeed || 0);
  if (!dissipation) inc += st.brandActivationFreqPct || 0;
  let more = 1;
  for (const g of getSupportDefs(supps)) {
    inc += (g.castSpdPct || 0)+(g.atkCastSpdPct || 0);
    if (!dissipation) more *= g.brandMoreFreq || 1;
  }
  return SKILLS[id].interval / (Math.max(0.2,1+inc/100)*more);
}

export function attachmentRange(st, bonus=0) {
  return 180*(1+((st.brandAttachmentRangePct || 0)+bonus)/100);
}

export function canLinkBrand(id:string) {
  return ARCANIST_BRAND_SPELLS.some(s=>s.id===id) && !state.skillSupports[id]?.includes('spell_totem')
    && !Object.entries(state.cocTriggers).some(([source,ids])=>state.skillSupports[source]?.includes('coc') && ids.includes(id)) && !state.activationMediumUid?.[id];
}

function attachedTarget(b:BrandInstance) {
  if (b.attachedEnemyId==='dummy' && runtime.mode==='hideout') return persistentDummy(b) as Enemy;
  return runtime.enemies.find(e=>e.id===b.attachedEnemyId);
}

function detach(b:BrandInstance, pulse=true) {
  if (b.skillId==='wintertide_brand' && b.winterDps && pulse) {
    ground(b.skillId,b,b.winterRadius,1,b.winterDps,{fromTotemId:b.ownerTotemId});
    b.winterDps=b.winterStages=0;
  }
  if ((b.skillId==='penance_brand' || b.skillId==='penance_brand_of_dissipation') && b.attachedEnemyId!=null) {
    const e = attachedTarget(b);
    if (e) e.penanceEnergy = 0;
  }
  b.attachedEnemyId = null;
  b.x = b.anchorX;
  b.y = b.anchorY;
}

export function placeBrand(skillId:BrandInstance['skillId'], tx, ty, params, skLvl, st, ownerTotemId, dmgScale=1) {
  const list = runtime.brands;
  const cap = Math.floor(st.maxBrands);
  if (!(cap>0)) return;
  while (list.length>=cap) {
    const [old] = list.splice(Math.max(0,list.findIndex(b=>b.attachedEnemyId==null)),1);
    detach(old);
  }
  const {x,y} = skillLanding(tx,ty);
  const sk = SKILLS[skillId];
  const detachedMax = sk.detached*params.durMult, attachedMax = sk.attached*params.durMult*(st.tree?.m('brand_2')?1.3:1);
  list.push({ id:nextId++, skillId, anchorX:x, anchorY:y, x,y, attachedEnemyId:null,
    detachedMax, detachedRemaining:detachedMax, attachedMax, attachedRemaining:attachedMax,
    activationTimer:0, supps:[...params.supps], skLvl, recalledRangeBonusPct:0, arcanistSeqIndex:0,
    ownerTotemId, createdTick:simulation.tick, dmgScale });
  audio.playBrand();
}

function lostHost(host:Enemy) {
  return host.dead || host.hp<=0 || (host.inStasis && host.brokenOut);
}

function nearby(x,y,r): Enemy[] {
  return nearbyTargets({x,y},r,Infinity).filter(e=>e.hp>0)
    .sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y));
}

function burst(x,y,r,dmg,elem,supps,id,map,hit) {
  runtime.effects.push({mine:true,type:'nova',x,y,r,life:0.25,maxLife:0.25,color:SKILLS[id].color});
  for (const e of nearby(x,y,r)) applyDamage(e,dmg,elem,supps,id,true,false,map,hit);
}

const previousHits=new WeakMap<BrandInstance,{dmg:number;elem:string;map:Record<string,number>}>();
export function rememberBrandHit(b:BrandInstance,dmg:number,elem:string,map:Record<string,number>){
  previousHits.set(b,{dmg,elem,map});
}
function expire(b:BrandInstance,st){
  const last=previousHits.get(b);
  if(last&&st.tree?.has(29861)) burst(b.x,b.y,150,last.dmg,last.elem,[],b.skillId,last.map,{fromTotemId:b.ownerTotemId});
  previousHits.delete(b);
}
function activate(b:BrandInstance, host:Enemy | null, st) {
  const {x,y,skillId:id,skLvl:l,supps,ownerTotemId:fromTotemId} = b;
  const sk = SKILLS[id];
  const hit = {fromTotemId,brandedEnemyId:host?.id,brandedMoreMult:1.8,originX:x,originY:y};
  if (id==='wintertide_brand') {
    if (host) {
      b.winterStages=Math.min(sk.stages,(b.winterStages||0)+1);
      b.winterRadius=sk.range*computeSkillCastParams(id,st,supps,l).aoeMult;
      b.winterDps=calculateSkillDamage(runtime.player,id,st,supps,l,{dmgScale:b.dmgScale*(1+.2*b.winterStages)}).totalDmg;
    }
    return;
  }
  if (id==='arcanist_brand') {
    const links = (state.brandTriggers.arcanist_brand || []).filter(canLinkBrand);
    if (!links.length) {
      runtime.effects.push({mine:true,type:'nova',x,y,r:42,life:0.2,maxLife:0.2,color:sk.color});
      return;
    }
    const spell = links[b.arcanistSeqIndex++ % links.length];
    const target = host || nearby(x,y,320)[0];
    const a = runtime.player.aimAng || 0;
    const minion = SKILLS[spell].tags.includes('Minion');
    castSkill(spell,target?.x ?? x+Math.cos(a)*290,target?.y ?? y+Math.sin(a)*290,true,{x,y},
      minion ? 1 : 0.4+0.15*Math.min(19,l-1)/19,
      {...hit,brandSource:b,keepSupps:true,fromArcanistBrand:true,brandedMoreMult:minion ? 1 : 1.39+l*0.01});
    return;
  }
  let scale = b.dmgScale, radius = sk.range;
  if (id==='penance_brand_of_dissipation') {
    if (!host) return;
    host.penanceEnergy = Math.min(sk.maxEnergy,(host.penanceEnergy || 0)+1);
    scale *= 1+sk.moreDmgPerEnergy*(host.penanceEnergy-1)/100;
    radius += sk.radiusPerEnergy*host.penanceEnergy;
    hit.brandedMoreMult = 1;
  } else if (id==='penance_brand') {
    if (!host) return;
    host.penanceEnergy = (host.penanceEnergy || 0)+1;
    if (host.penanceEnergy<20) return;
    host.penanceEnergy = 0;
    b.attachedRemaining = 0;
    hit.brandedMoreMult = 1;
    audio.playPenance();
  }
  const {aoeMult} = computeSkillCastParams(id,st,supps,l);
  const {totalDmg:dmg,dmgMap:map,dominantElem:elem} = castDamage(id,st,supps,l,scale);
  if(st.tree?.has(29861)) rememberBrandHit(b,dmg,elem,map);
  if (id==='armageddon_brand') {
    runtime.brandMeteors.push({x,y,delay:0.55,maxDelay:0.55,radius:sk.range*aoeMult,dmg,dmgMap:map,
      elem,supps,skillId:id,brandedEnemyId:host?.id ?? null,brandedMoreMult:1.09+0.01*Math.min(20,l),
      fromRecall:!host,ownerTotemId:fromTotemId});
  } else if (id==='penance_brand' || id==='penance_brand_of_dissipation') {
    burst(x,y,radius*aoeMult,dmg,elem,supps,id,map,hit);
  } else {
    const targets = nearby(x,y,sk.range).filter(e=>e!==host);
    if (host) targets.unshift(host);
    const chains = getSupportDefs(supps).reduce((n,g)=>n+(g.extraChains||0),0);
    for (const first of targets.slice(0,3)) {
      let prev = {x,y}, target = first;
      const seen = new Set<Enemy>();
      for (let i=0; target && i<=chains; i++) {
        runtime.effects.push({mine:true,type:'beam',x1:prev.x,y1:prev.y,x2:target.x,y2:target.y,life:0.18,maxLife:0.18,color:sk.color});
        burst(target.x,target.y,sk.aoeRadius*aoeMult,dmg,elem,supps,id,map,hit);
        seen.add(target);
        prev = target;
        if (i<chains) target = nearby(prev.x,prev.y,190).find(e=>!seen.has(e));
      }
    }
    if (targets.length) audio.playLightning();
  }
}

export function recallBrands(level,st,pay) {
  const {x,y} = runtime.player;
  audio.playRecall();
  for (const b of runtime.brands) {
    runtime.effects.push({mine:true,type:'beam',x1:b.x,y1:b.y,x2:x,y2:y,life:0.25,maxLife:0.25,color:SKILLS[b.skillId].color});
    detach(b,false);
    b.x = b.anchorX = x;
    b.y = b.anchorY = y;
    b.recalledRangeBonusPct = 25+Math.min(20,(level-1)*4);
    const params = computeSkillCastParams(b.skillId,st,b.supps,b.skLvl);
    if (pay(params.manaCost*0.2,params)) activate(b,null,st);
  }
}

export function updateBrands(dt:number,st=getPlayerStats()) {
  for (const m of runtime.brandMeteors) {
    if ((m.delay-=dt)>1e-9) continue;
    burst(m.x,m.y,m.radius,m.dmg,m.elem,m.supps,m.skillId,m.dmgMap,
      {fromTotemId:m.ownerTotemId,brandedEnemyId:m.brandedEnemyId,brandedMoreMult:m.brandedMoreMult});
    audio.playSlam();
  }
  if (runtime.brandMeteors.length) runtime.brandMeteors = runtime.brandMeteors.filter(m=>m.delay>1e-9);
  for (const b of runtime.brands) {
    let host = b.attachedEnemyId==null ? null : attachedTarget(b);
    if (!host || lostHost(host)) {
      if (b.attachedEnemyId!=null) detach(b);
      if ((b.detachedRemaining-=dt)<=1e-9) { expire(b,st);continue; }
      host = nearby(b.x,b.y,attachmentRange(st,b.recalledRangeBonusPct))
        .find(e=>runtime.brands.filter(other=>other.attachedEnemyId===e.id).length<st.maxBrandsPerEnemy);
      if (!host) continue;
      b.attachedEnemyId = host.id;
      b.recalledRangeBonusPct = b.activationTimer = 0;
    } else {
      if ((b.attachedRemaining-=dt)<=1e-9) { expire(b,st);detach(b); continue; }
      if (b.skillId==='penance_brand_of_dissipation') b.activationTimer-=dt;
      else b.activationTimer-=dt*(st.tree?.has(21389)&&(host.isBoss||host.isLeagueBoss||host.rarity==='rare')?1.25:1)
        *(st.tree?.a(51492)&&b.attachedRemaining<=1?2:1);
    }
    b.x = host.x;
    b.y = host.y;
    if (b.skillId==='wintertide_brand' && b.winterDps) {
      applyDamage(host,b.winterDps*dt,'cold',[],b.skillId,false,true,null,{isDot:true,fromTotemId:b.ownerTotemId});
      if (lostHost(host)) { detach(b); continue; }
    }
    if (b.activationTimer<=1e-9) {
      b.activationTimer += brandInterval(b.skillId,st,b.supps);
      activate(b,host,st);
      if(b.attachedRemaining<=0) expire(b,st);
      if (lostHost(host)) detach(b);
    }
  }
  if (runtime.brands.length) runtime.brands = runtime.brands.filter(b=>b.attachedRemaining>1e-9 && b.detachedRemaining>1e-9);
}
