import type { BrandInstance, Enemy } from '../types';
import { ARCANIST_BRAND_SPELLS, SKILLS } from '../data/skills';
import { ELEM_LIST } from '../data/statsMeta';
import { getSupportDefs } from '../data/supports';
import { runtime, state } from '../state/store';
import { computeSkillCastParams, getPlayerStats, withArea } from '../state/stats';
import { audio } from '../render/audio';
import { simulation } from './clock';
import { applyDamage, castSkill, createHitBatch, getSuppProjMods } from './combat';
import { ground } from './activeSkills';
import { calculateSkillDamage, scaleDmgMap } from './skillDamage';
import { castDamage } from './damagePipeline';
import { skillLanding } from './placement';
import { nearbyTargets, persistentDummy } from './ascendancyEffects';

let nextId = 1;
const KEPT_ON_DEATH = .5;
const EXPLOSIVE_RUNES_DAMAGE = .6;

export function brandInterval(id:string, st, supps:string[]) {
  // Dissipation gains only half of every activation frequency bonus.
  const share = id==='penance_brand_of_dissipation' ? .5 : 1;
  let inc = (st.atkSpd || 0)+(st.castSpeedBonus || 0)-(st.actionOnlySpeed || 0);
  inc += share*(st.brandActivationFreqPct || 0);
  let more = 1;
  for (const g of getSupportDefs(supps)) {
    inc += (g.castSpdPct || 0)+(g.atkCastSpdPct || 0);
    more *= 1+share*((g.brandMoreFreq || 1)-1);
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

// Called before a dying host loses its Energy.
export function keepBrandEnergy(host:Enemy) {
  for (const b of runtime.brands) if (b.skillId==='penance_brand_of_dissipation' && b.attachedEnemyId===host.id) {
    b.keptEnergy = Math.floor(KEPT_ON_DEATH*host.penanceEnergy);
  }
}

function detach(b:BrandInstance, pulse=true) {
  if (b.skillId==='wintertide_brand' && b.winterDps && pulse) {
    ground(b.skillId,b,b.winterRadius,1,b.winterDps,{fromTotemId:b.ownerTotemId});
    const host = attachedTarget(b);
    b.winterDps = 0;
    b.winterStages = !host || host.dead || host.hp<=0 ? Math.floor(KEPT_ON_DEATH*b.winterStages) : 0;
  }
  if ((b.skillId==='penance_brand' || b.skillId==='penance_brand_of_dissipation') && b.attachedEnemyId!=null) {
    const e = attachedTarget(b);
    if (e) e.penanceEnergy = 0;
  }
  b.attachedEnemyId = null;
  b.x = b.anchorX;
  b.y = b.anchorY;
}

export function brandDurations(sk, durMult:number, st) {
  return {attached:sk.attached*durMult*(st.tree?.m('brand_2')?1.3:1), detached:sk.detached*durMult};
}

export function brandedTargetMultiplier(id:string, level:number) {
  if (id==='storm_brand') return 1.8;
  if (id==='armageddon_brand') return 1.09+.01*Math.min(20,level);
  if (id==='arcanist_brand') return 1.39+.01*level;
  return 1;
}

export function winterMultiplier(stages:number) {
  return 1+.2*stages;
}

export function placeBrand(skillId:BrandInstance['skillId'], tx, ty, params, skLvl, st, ownerTotemId, dmgScale=1, triggerAreaPct?:number) {
  const list = runtime.brands;
  const cap = Math.floor(st.maxBrands);
  if (!(cap>0)) return;
  while (list.length>=cap) {
    const [old] = list.splice(Math.max(0,list.findIndex(b=>b.attachedEnemyId==null)),1);
    detach(old);
  }
  const {x,y} = skillLanding(tx,ty);
  const sk = SKILLS[skillId];
  const {detached:detachedMax,attached:attachedMax} = brandDurations(sk,params.durMult,st);
  list.push({ id:nextId++, skillId, anchorX:x, anchorY:y, x,y, attachedEnemyId:null,
    detachedMax, detachedRemaining:detachedMax, attachedMax, attachedRemaining:attachedMax,
    activationTimer:0, supps:[...params.supps], skLvl, recalledRangeBonusPct:0, arcanistSeqIndex:0,
    ownerTotemId, createdTick:simulation.tick, dmgScale, triggerAreaPct });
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

const previousHits=new WeakMap<BrandInstance,{dmg:number;elem:string;map:Record<string,number>;supps:string[]}>();
export function rememberBrandHit(b:BrandInstance,dmg:number,elem:string,map:Record<string,number>,supps:string[]){
  previousHits.set(b,{dmg,elem,map,supps});
}
function expire(b:BrandInstance,st){
  const last=previousHits.get(b);
  if(last&&st.tree?.has(29861)) burst(b.x,b.y,150,EXPLOSIVE_RUNES_DAMAGE*last.dmg,last.elem,last.supps,b.skillId,
    scaleDmgMap(last.map,EXPLOSIVE_RUNES_DAMAGE),{fromTotemId:b.ownerTotemId,originX:b.x,originY:b.y});
  previousHits.delete(b);
}

// Start from the meteor's unscaled base so each modifier applies once, alongside the DoT-only ones.
function burningGroundDps(b:BrandInstance,st,base:Record<string,number>) {
  const dot = SKILLS[b.skillId].groundDmgPct/100*ELEM_LIST.reduce((sum,k)=>sum+(base[k]||0),0);
  return calculateSkillDamage(runtime.player,b.skillId,st,b.supps,b.skLvl,{dot}).totalDmg;
}

function activate(b:BrandInstance, host:Enemy | null, st) {
  const {x,y,skillId:id,skLvl:l,supps,ownerTotemId:fromTotemId} = b;
  const sk = SKILLS[id];
  const hit = {fromTotemId,brandedEnemyId:host?.id,brandedMoreMult:brandedTargetMultiplier(id,l),originX:x,originY:y};
  if (id==='wintertide_brand') {
    if (host) {
      b.winterStages=Math.min(sk.stages,(b.winterStages||0)+1);
      b.winterRadius=sk.range*computeSkillCastParams(id,withArea(st,b.triggerAreaPct),supps,l).aoeMult;
      b.winterDps=calculateSkillDamage(runtime.player,id,st,supps,l,{dmgScale:b.dmgScale*winterMultiplier(b.winterStages)}).totalDmg;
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
      b.dmgScale*(minion ? 1 : 0.4+0.15*Math.min(19,l-1)/19),
      {...hit,brandSource:b,keepSupps:true,fromArcanistBrand:true,brandedMoreMult:minion ? 1 : hit.brandedMoreMult});
    return;
  }
  let scale = b.dmgScale, radius = sk.range;
  if (id==='penance_brand_of_dissipation') {
    if (!host) return;
    host.penanceEnergy = Math.min(sk.maxEnergy,(host.penanceEnergy || 0)+1);
    scale *= 1+sk.moreDmgPerEnergy*(host.penanceEnergy-1)/100;
    radius += sk.radiusPerEnergy*host.penanceEnergy;
  } else if (id==='penance_brand') {
    if (!host) return;
    host.penanceEnergy = (host.penanceEnergy || 0)+1;
    if (host.penanceEnergy<20) return;
    host.penanceEnergy = 0;
    b.attachedRemaining = 0;
    audio.playPenance();
  }
  const {aoeMult} = computeSkillCastParams(id,withArea(st,b.triggerAreaPct),supps,l);
  const {totalDmg:dmg,dmgMap:map,dominantElem:elem,base} = castDamage(id,st,supps,l,scale);
  if(st.tree?.has(29861)) rememberBrandHit(b,dmg,elem,map,supps);
  if (id==='armageddon_brand') {
    runtime.brandMeteors.push({x,y,delay:sk.impactDelay,maxDelay:sk.impactDelay,groundDps:burningGroundDps(b,st,base),radius:sk.range*aoeMult,dmg,dmgMap:map,
      elem,supps,skillId:id,brandedEnemyId:host?.id ?? null,brandedMoreMult:hit.brandedMoreMult,
      fromRecall:!host,ownerTotemId:fromTotemId});
  } else if (id==='penance_brand' || id==='penance_brand_of_dissipation') {
    burst(x,y,radius*aoeMult,dmg,elem,supps,id,map,hit);
  } else {
    const targets = nearby(x,y,sk.range).filter(e=>e!==host);
    if (host) targets.unshift(host);
    const chains = getSuppProjMods(supps,st,sk).extraChains;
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
    b.keptEnergy = 0;
    b.x = b.anchorX = x;
    b.y = b.anchorY = y;
    b.recalledRangeBonusPct = 25+Math.min(20,(level-1)*4);
    const params = computeSkillCastParams(b.skillId,st,b.supps,b.skLvl);
    if (pay(params.manaCost*0.2,params)) activate(b,null,st);
  }
}

// Nearby enemies take only the strongest Wintertide area damage. Hosts already take their own brand in full.
function damageAroundHosts(areas:{b:BrandInstance;host:Enemy;x:number;y:number;r:number;dmg:number}[]) {
  const strongest = new Map<Enemy,{dmg:number;b:BrandInstance}>();
  for (const {b,host,x,y,r,dmg} of areas) for (const e of nearbyTargets({x,y},r,Infinity)) {
    if (e!==host && dmg>(strongest.get(e)?.dmg || 0)) strongest.set(e,{dmg,b});
  }
  if (!strongest.size) return;
  const batch = createHitBatch([]);
  for (const [e,{dmg,b}] of strongest) {
    applyDamage(e,dmg,'cold',[],b.skillId,false,true,null,{isDot:true,fromTotemId:b.ownerTotemId},batch);
  }
}

export function updateBrands(dt:number,st=getPlayerStats()) {
  for (const m of runtime.brandMeteors) {
    if ((m.delay-=dt)>1e-9) continue;
    burst(m.x,m.y,m.radius,m.dmg,m.elem,m.supps,m.skillId,m.dmgMap,
      {fromTotemId:m.ownerTotemId,brandedEnemyId:m.brandedEnemyId,brandedMoreMult:m.brandedMoreMult});
    if (m.groundDps>0) ground(m.skillId,m,m.radius,SKILLS[m.skillId].groundDuration,m.groundDps,{fromTotemId:m.ownerTotemId});
    audio.playSlam();
  }
  if (runtime.brandMeteors.length) runtime.brandMeteors = runtime.brandMeteors.filter(m=>m.delay>1e-9);
  const areas: Parameters<typeof damageAroundHosts>[0] = [];
  for (const b of runtime.brands) {
    let remaining = dt, areaDmg = 0, areaRadius = 0;
    let host = b.attachedEnemyId==null ? null : attachedTarget(b);
    if (!host || lostHost(host)) {
      if (b.attachedEnemyId!=null) detach(b);
      if ((b.detachedRemaining-=dt)<=1e-9) { expire(b,st);continue; }
      host = nearby(b.x,b.y,attachmentRange(st,b.recalledRangeBonusPct))
        .find(e=>runtime.brands.filter(other=>other.attachedEnemyId===e.id).length<st.maxBrandsPerEnemy);
      if (!host) continue;
      b.attachedEnemyId = host.id;
      b.recalledRangeBonusPct = b.activationTimer = 0;
      if (b.keptEnergy) {
        host.penanceEnergy = Math.max(host.penanceEnergy || 0,b.keptEnergy);
        b.keptEnergy = 0;
      }
      remaining = 0; // This frame was spent detached. Activate immediately on attachment.
    }
    b.x = host.x;
    b.y = host.y;
    // Split elapsed time at activations, the final-second bonus and expiry.
    const frequency = b.skillId!=='penance_brand_of_dissipation';
    const faster = frequency && st.tree?.a(51492);
    const elite = frequency && st.tree?.has(21389) && (host.isBoss||host.isLeagueBoss||host.rarity==='rare');
    do {
      const lastSecond = b.attachedRemaining<=1+1e-9;
      const rate = (elite ? 1.25 : 1)*(faster && lastSecond ? 2 : 1);
      const step = Math.min(remaining,b.attachedRemaining,Math.max(0,b.activationTimer)/rate,
        faster && !lastSecond ? b.attachedRemaining-1 : Infinity);
      remaining-=step;
      b.attachedRemaining-=step;
      b.activationTimer-=step*rate;
      if (step>0 && b.winterDps) {
        areaDmg += SKILLS[b.skillId].areaDotPct/100*b.winterDps*step;
        areaRadius = b.winterRadius;
        applyDamage(host,b.winterDps*step,'cold',[],b.skillId,false,true,null,{isDot:true,fromTotemId:b.ownerTotemId});
      }
      if (b.attachedRemaining<=1e-9) { expire(b,st); detach(b); break; }
      if (lostHost(host)) { detach(b); break; }
      if (b.activationTimer<=1e-9) {
        b.activationTimer = brandInterval(b.skillId,st,b.supps);
        activate(b,host,st);
        if (b.attachedRemaining<=0) { expire(b,st); break; }
        if (lostHost(host)) { detach(b); break; }
      }
    } while (remaining>1e-9);
    if (areaDmg) areas.push({b,host,x:host.x,y:host.y,r:areaRadius,dmg:areaDmg});
  }
  damageAroundHosts(areas);
  if (runtime.brands.length) runtime.brands = runtime.brands.filter(b=>b.attachedRemaining>1e-9 && b.detachedRemaining>1e-9);
}
