import {targetMemory} from './passiveCombat';
import {hitEnemiesInRadius} from './spatial';
﻿import type { TotemInstance } from '../types';
import { ENEMY_CHAOS_HIT_MULT } from '../data/enemyArchetypes';
import { SKILLS, AURAS } from '../data/skills';
import { skillAtLevel } from '../data/skillLevels';
import { getSupportDefs } from '../data/supports';
import { runtime, state } from '../state/store';
import { computeSkillCastParams, getPlayerStats } from '../state/stats';
import { simulation } from './clock';
import { castSkill } from './combat';
import { skillLanding } from './placement';
import { nearbyTargets } from './ascendancyEffects';
import { spawnParticles } from './update';
import { audio } from '../render/audio';

let nextId = 1;

export function totemParams(id:string, st, params) {
  const defs = getSupportDefs(params.supps);
  const gem = defs.find(g=>g.totemKind);
  if (!gem) return null;
  const ballista = gem.totemKind==='ballista';
  const global = Math.max(0,1+(st.maxTotems || 0)-Number(!!st.keystones?.has('runebinder')));
  const cap = global + defs.reduce((n,g)=>n+(g.extraMaxTotems||0),0) + (ballista ? st.maxBallistaTotems || 0 : 0);
  const level = state.equippedGems?.[id]?.supports.find(g=>g?.gemId===gem.id)?.level || 1;
  const hp = Math.round((10000+(st.transferred?.hp||0))*(st.tree?.m("totem_1")?1.35:1)*(1+(st.totemLifePct || 0)/100));
  const life = gem.totemDuration*(1+(st.totemDurationPct || 0)/100);
  const emerge = gem.totemEmergeTime/(1+(st.totemPlacementSpeedPct || 0)/100);
  const count = defs.reduce((n,g)=>Math.max(n,g.summonCount||1),1);
  const speed = gem.totemKind!=='spell' ? st.totemAttackSpeedPct : st.totemCastSpeedPct;
  const inc = params.incSpdPct + (speed || 0) - (st.actionOnlySpeed || 0);
  const rate = Math.max(0.25,(1+inc/100)*params.moreSpdMult*(params.isAttack ? st.weapon?.baseAps ?? 1 : 1));
  const interval = Math.max(0.05,SKILLS[id].cd/rate,(SKILLS[id].cooldown||0)/(st.cdrMult||1));
  return {gem,cap,level,hp,life,emerge,count,interval};
}

function defenses(t:TotemInstance,st) {
  const a = st.alliedAuras || {};
  const shield=st.transferred||{};
  const res = (a.purity || 0)*AURAS.purity.stats.res+(shield.res||0);
  t.fireRes = t.lightRes = t.coldRes = Math.min(75,40+res+(st.totemElemRes||0));
  for(const key of ['fireRes','coldRes','lightRes']) t[key]=Math.min(75,t[key]+(shield.elemRes||0)+(shield[key]||0));
  t.chaosRes = Math.min(75,20+res+(shield.chaosRes||0));
  const es = Math.round((shield.es||0)+(a.discipline || 0)*AURAS.discipline.stats.es);
  t.es = Math.min(es,t.es+Math.max(0,es-t.maxEs));
  t.maxEs = es;
  if (a.purity) t.ailments = undefined;
  return a;
}

export function destroyTotem(t:TotemInstance) {
  const index = runtime.totems.indexOf(t);
  if (index<0) return;
  runtime.totems.splice(index,1);
  spawnParticles(t.x,t.y,t.totemKind==='spell' ? '#c084fc' : '#d97706',10);
}

export function placeTotems(skillId,tx,ty,skLvl,supps,stats,config) {
  const {gem,cap,level,hp,life,emerge,count} = config;
  const p = runtime.player;
  const angle = Math.atan2(ty-p.y,tx-p.x);
  for (let i=0;i<count && cap>0;i++) {
    const off = (i-(count-1)/2)*42;
    const {x,y} = skillLanding(tx-Math.sin(angle)*off,ty+Math.cos(angle)*off,gem.totemPlacementRange);
    const list = runtime.totems;
    const same = list.filter(t=>t.skillId===skillId);
    if (same.length>=cap) destroyTotem(same[0]);
    while (list.length>=cap) destroyTotem(list[0]);
    const t:TotemInstance = {id:nextId++,skillId,totemKind:gem.totemKind,x,y,r:16,hp,maxHp:hp,
      fireRes:40,coldRes:40,lightRes:40,chaosRes:20,es:0,maxEs:0,life,maxLife:life,emergeTimer:emerge,
      emergeMax:emerge,skillCd:0,supps:[...supps],skLvl,totemGemLvl:level,targetRange:gem.totemTargetRange,
      createdTick:simulation.tick};
    defenses(t,stats);
    list.push(t);
  }
  audio.playTotem();
}

export function damageTotem(t:TotemInstance,raw:number,opts:{dmgType?:string;isEnemy?:boolean;spell?:boolean;chill?:number;freeze?:boolean}={}) {
  if (t.hp<=0) return;
  const st=getPlayerStats(),a=defenses(t,st);
  const c=targetMemory(t);
  if(st.tree.has(23540)&&c.endUntil>simulation.time) raw*=1-.04*c.end;
  const block=opts.spell ? st.transferred.spellBlock : st.transferred.block;
  if(opts.isEnemy!==false&&block&&Math.random()*100<block) return;
  const enemy = opts.isEnemy!==false;
  const type = opts.dmgType || 'phys';
  if (enemy && type==='chaos') raw *= ENEMY_CHAOS_HIT_MULT;
  const grace = AURAS.grace.stats;
  if (enemy && a.grace && Math.random()<Math.min(0.75,a.grace*(grace.dodge+grace.eva/20)/100)) return;
  const det = AURAS.determination.stats;
  const armor = (st.transferred.armor||0)+(a.determination||0)*det.armor;
  const dr = type==='phys' ? Math.min(0.9,(a.determination||0)*det.physDr/100+armor/(armor+Math.max(1,5*raw)))
    : (t[type==='lightning' ? 'lightRes' : type+'Res']||0)/100;
  const dmg = raw*(1-dr)*(enemy ? 0.2 : 1);
  const absorbed = type==='chaos' ? 0 : Math.min(t.es,dmg);
  t.es-=absorbed;
  t.hp-=dmg-absorbed;
  if (dmg>0) t.hitFlash=0.12;
  if (!a.purity && (opts.chill || opts.freeze)) {
    const ail = t.ailments ??= {instances:[],chillEffect:0,isFrozen:false} as TotemInstance['ailments'];
    const type = opts.freeze ? 'freeze' : 'chill';
    ail.instances = ail.instances.filter(i=>i.type!==type);
    ail.instances.push({type,magnitude:opts.chill||1,remaining:2,maxDuration:2});
    if (opts.freeze) ail.isFrozen=true;
    else ail.chillEffect=opts.chill;
  }
  if (t.hp<=0) destroyTotem(t);
}

export function enemyTarget(e) {
  let nearest = Math.hypot(runtime.player.x-e.x,runtime.player.y-e.y);
  let target:TotemInstance;
  for (const t of runtime.totems) {
    const d = Math.hypot(t.x-e.x,t.y-e.y);
    if (t.hp>0 && d<=1150 && (d<nearest || (!target && d<=e.r+t.r))) {
      nearest=d;
      target=t;
    }
  }
  return target || runtime.player;
}

export function fireFocusedBallistas(x:number,y:number) {
  for (const t of runtime.totems) {
    if (t.totemKind!=='ballista' || !t.supps.includes('focused_ballista') || t.hp<=0 || t.emergeTimer>0 || t.ailments?.isFrozen) continue;
    t.aimAng = Math.atan2(y-t.y,x-t.x);
    castSkill(t.skillId,x,y,true,{x:t.x,y:t.y},1,{keepSupps:true,fromTotemId:t.id,supps:t.supps});
  }
}

export function updateTotems(dt:number,st=getPlayerStats()) {
  for (const t of [...runtime.totems]) {
    if ((t.life-=dt)<=1e-9 || t.hp<=0) {
      destroyTotem(t);
      if(t.hp>0&&st.tree?.has(18663)) hitEnemiesInRadius(t.x,t.y,150,t.maxHp*.2,'fire',[],null,false,true,null,{fromTotemId:t.id});
      continue;
    }
    if (t.traumaTimer>0 && (t.traumaTimer-=dt)<=0) t.traumaStacks=0;
    t.hitFlash = Math.max(0,(t.hitFlash||0)-dt);
    const a = defenses(t,st);
    const vit = AURAS.vitality.stats;
    t.hp = Math.min(t.maxHp,t.hp+dt*(a.vitality||0)*(vit.hpRegen+vit.lifeRegenPct*t.maxHp/100));
    const ail = t.ailments;
    if (ail?.instances.length) {
      ail.instances = ail.instances.filter(i=>(i.remaining-=dt)>0);
      ail.isFrozen = ail.instances.some(i=>i.type==='freeze');
      ail.chillEffect = ail.instances.find(i=>i.type==='chill')?.magnitude || 0;
    }
    if (ail?.isFrozen) continue;
    const c=targetMemory(t);
    const haste=st.tree?.has(23540)&&c.frenzyUntil>simulation.time?.04*c.frenzy:0;
    const elapsed = dt*(1+haste)*(1-(ail?.chillEffect||0));
    if (t.emergeTimer>0 && (t.emergeTimer-=elapsed)>1e-9) continue;
    if (t.skillCd>0) {
      t.skillCd-=elapsed;
      if (t.skillCd>1e-9) continue;
    }
    if (t.supps.includes('focused_ballista')) continue;
    const sk = skillAtLevel(SKILLS[t.skillId],t.skLvl);
    const params = computeSkillCastParams(t.skillId,st,t.supps,t.skLvl);
    const self = ['nova','aoe','slam','siphon','consecrate'].includes(sk.type);
    const range = t.totemKind==='slam' ? t.targetRange : Math.min(t.targetRange,self ? (sk.range||160)*params.aoeMult : sk.range||t.targetRange);
    const target = nearbyTargets(t,range,Infinity).filter(e=>e.hp>0)
      .sort((a,b)=>Math.hypot(a.x-t.x,a.y-t.y)-Math.hypot(b.x-t.x,b.y-t.y))[0];
    if (!target) { t.skillCd=0; continue; }
    t.aimAng = Math.atan2(target.y-t.y,target.x-t.x);
    const live = getPlayerStats();
    t.skillCd += totemParams(t.skillId,live,computeSkillCastParams(t.skillId,live,t.supps,t.skLvl)).interval;
    castSkill(t.skillId,target.x,target.y,true,{x:t.x,y:t.y},1,{keepSupps:true,fromTotemId:t.id,supps:t.supps});
  }
}
