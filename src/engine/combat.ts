import { consumeRetaliation, recordEnemyHit, resetRetaliation, retaliationRemaining } from './retaliation';
import { avoidsPlayerAilment, clearPlayerAilments } from './playerAilments';
import { recoveringFromHit, resolvePlayerStun } from './playerStun';
import { exposureReduction, exposeOnHit, inflictExposure, fireDotResistanceMultiplier } from './exposure';
import { throwDevice, mineAura, mineReservation } from './devices';
import { beginWarcry, consumeExertion } from './warcries';
import { syncPhantasm, damagePhantasm } from './phantasms';
import { impaleCount, resolveImpales } from './keystoneEffects';
import { evalLinear, skillAtLevel } from '../data/skillLevels';
import { calculateSkillDamage } from './skillDamage';
import { CURSE_BLASTS } from '../data/curses';
import { endDeathCurses, passiveCurse, triggerHitCurses, alchemistGround, castCurse, getEnemyCurseModifiers, splitProjectile } from './curses';
import { witherMultiplier, curseTaken } from './curseModifiers';
import { castActive, castModifiers, ground, recordRemnant } from './activeSkills';
import { nearbyTargets } from './ascendancyEffects';
import { addBlades } from './bladeVortex';
import type { Enemy, TotemInstance } from '../types';
import { placeBrand, recallBrands } from './brands';
import { addWither, impulse, startChannel, supportHit } from './supportEffects';
import { fireFocusedBallistas, damageTotem, placeTotems, totemParams } from './totems';
import { weaponError } from '../data/weapons';
import { effectiveSkillLevel, grantGemXp } from '../state/gems';
import { attackInterval, cocLinks, nextCocSpell } from './castOnCrit';
import { onMirageKill } from './leagues/mirage';
import { wishAmount } from '../data/mirage';
import { deliriousPct, deliriumMitigation, onDeliriumEnemyKilled, reviveInSimulacrum } from './leagues/delirium';
import { simulation } from './clock';
import { linkedMedium } from '../state/mediums';
import { BASE_MONSTER_DAMAGE_T1, MAX_PLAYER_LEVEL } from '../data/constants';

import { ENEMY_ARCHETYPES, RARITY_SKILL_CD_MULT } from '../data/enemyArchetypes';

import { RARE_MODS } from '../data/rareMods';

import { SKILLS } from '../data/skills';

import { highResonance, getSupportDefs, SUPPORT_GEMS } from '../data/supports';

import { ELEM_LIST, PLAYER_DMG_TYPE_META, inferEnemyDmgType } from '../data/statsMeta';

import { ETERNITY_BUFF_DURATION, UNIQUE_TIERS, createEmptyEternityBuffs, getEternityBelt } from '../data/uniques';

import { getAfterlightEventMods } from '../data/leagues';

import { releaseLegionStasis } from './leagues/legion';
import { overrealmDropMult } from './leagues/overrealm';

import { getLeagueBonuses, onLeagueEnemyKilled, recordAtlasMapCompletion, recordLeagueQuestProgress } from './leagues/shared';

import { splitExile } from './rogueExiles';
import { rollCard, cardRarity } from '../data/divination';
import { passesLootFilter, cloneDroppedItem, dropCurseSupport, dropExileLoot, dropLootAt } from './loot';
import { monsterLootBonus } from './dropRoll';

import { enterHideout } from './mapGen';
import { addEnemy, isWalkable, movementLanding } from './placement';

import { getPetBonuses } from './pactspirits';

import { findEnemiesNear, hitEnemiesInRadius } from './spatial';

import { spawnFloater, spawnParticles } from './update';

import { audio } from '../render/audio';

import { makeItem, normalizeItem, rollVaalImplicit } from '../state/items';

import { calcPoeXpMultiplier, getDeathXpLossPct, getEffectiveXpMonsterLevel, getMonsterBaseXp, getXpForNextLevel, saveGame } from '../state/save';

import { applyHitAilments, elementalCount, legacyScorch, spread, taken } from './ailments';
import { MAX_DODGE, skillBaseCrit, avoidsSlow, AILMENT_BASE, computeSkillCastParams, getElemBaseDmg, getPlayerStats, scaleDmgMap } from '../state/stats';
import { castDamage } from './damagePipeline';

import { resetCurseSupports, clearBladeVortex, resetSupportEffects, runtime, state } from '../state/store';

import { recordCurrencyDrop, recordEnemyKill, recordPlayerDeath } from '../state/tracker';

import { recomputeDummyDps, recordDropFeed, showLootBanner, triggerDivineAlert, updateHUD } from '../ui/hud';

import { openModal } from '../ui/modals/modalManager';



import { emit } from '../events';
import { ascendancyFlags, checkAscendancyMilestone } from './ascendancy';
import { absorbAscendancyDamage, ascCombat,
  handleLeech, gainUnboundFury, hallowingFlame, onCreatedGround, mitigateElements, isElite, onAscendancyHit, persistentDummy } from './ascendancyEffects';

const FLAME_DASH_WALL_GAP = 14;

export function getSkillSockets(sid) {
  return Math.max(1, Math.min(5, (state.skillSockets && state.skillSockets[sid]) || 1));
}

export function spawnPhantasm(x: number, y: number, dur = 15): void {
  if (!Array.isArray(runtime.phantasms)) runtime.phantasms = [];
  const p = runtime.player;
  const st=getPlayerStats();
  dur*=1+(st.gear.minionDuration||0)/100;
  const maxPhantasms = 10;
  if (runtime.phantasms.length >= maxPhantasms) {
    let oldestIdx = 0;
    for (let i = 1; i < runtime.phantasms.length; i++) {
      if (runtime.phantasms[i].life < runtime.phantasms[oldestIdx].life) oldestIdx = i;
    }
    runtime.phantasms[oldestIdx].life = dur;
    runtime.phantasms[oldestIdx].maxLife = dur;
    return;
  }
  const id = (runtime._castSeq = (runtime._castSeq || 0) + 1);
  runtime.phantasms.push({
    id, hp:0,maxHp:0,es:0,maxEs:0,onslaught:0,unholy:0,leech:[],
    x: Number.isFinite(x) ? x : p.x,
    y: Number.isFinite(y) ? y : p.y,
    life: dur,
    maxLife: dur,
    fireCd: 0.25 + Math.random() * 0.25,
    orbitAng: Math.random() * Math.PI * 2
  });
  syncPhantasm(runtime.phantasms.at(-1),st);
}

export function getSuppProjMods(supps: string[], st: Record<string, any>) {
  const defs = getSupportDefs(supps);
  let extraProj = st.extraProj || 0;
  let extraPierce = st.seqProjPierce || 0;
  let extraChains = st.projChain || 0;
  let fork = (st.projFork || 0) > 0;
  let nova = false;
  const randomDirection = !!st.uniques?.has('nimis') || !!st.asc?.shrapnelSpecialist;
  let barrage = false;
  let volley = false;
  let canReturn = false;
  let returnDamageMult = 0.50;
  for (const g of defs) {
    if (g.pinpoint) extraProj += (runtime.player.intensityStacks||0)*g.pinpoint.projPerStack;
    if (g.extraProj) extraProj += g.extraProj;
    if (g.extraPierce) extraPierce += g.extraPierce;
    if (g.extraChains) extraChains += g.extraChains;
    if (g.fork) fork = true;
    if (g.nova) nova = true;
    if (g.barrage) barrage = true;
    if (g.volley) volley = true;
    if (g.returningProjectiles) {
      canReturn = true;
      returnDamageMult = g.returningProjectiles.returnDamageMult;
    }
  }
  if (st.uniques?.has('nimis')) { canReturn = true; returnDamageMult = 1; }
  const shrapnel=!!st.asc?.shrapnelSpecialist && !canReturn;
  const forkDepth = fork ? defs.find(g=>g.fork)?.forkDepth??1 : 0;
  const speedMult = Math.max(0.35,1+defs.reduce((n,g)=>n+(g.projSpeedPct||0),0)/100);
  return { shrapnel, forkDepth, speedMult, randomDirection, radial:!!st.uniques?.has('sire_shards'), extraProj, extraPierce, extraChains, fork, nova, barrage, volley, canReturn, returnDamageMult };
}

export function spawnProjectilePattern(opts: {
  ox: number; oy: number; ang: number; baseCount: number; spd: number;
  spread: number; minNovaCount?: number; coneSpread?: number;
  dmg: number; dmgMap: Record<string, any>; elem: string; supps: string[]; skillId: string;
  isTriggered: boolean; color: string; life: number;
  pierces: number; canReturn: boolean; returnDamageMult: number; chains: number; fork: boolean;
  pMods: ReturnType<typeof getSuppProjMods>;
  proxyHit?: Record<string,any>;
  buildExtra?: (i: number, a: number, count: number) => Record<string, any>;
}): void {
  const { ox, oy, ang, baseCount, spd, spread, minNovaCount = 8, coneSpread, dmg, dmgMap, elem, supps, skillId, isTriggered, color, life, pierces, canReturn, returnDamageMult, chains, fork, pMods, buildExtra } = opts;
  const meta = opts.proxyHit && {
    proxyHit:opts.proxyHit, fromTotemId:opts.proxyHit.fromTotemId,
    ...(opts.proxyHit.fromArcanistBrand ? {maxDist:290} : {})
  };
  let count = Math.max(1, baseCount + pMods.extraProj);
  if (pMods.nova) count = Math.max(minNovaCount, count + 5);

  const randomAngle = () => Math.random() * Math.PI * 2;
  if (pMods.barrage && !pMods.nova && !pMods.radial && count > 1) {
    const firstAngle = pMods.randomDirection ? randomAngle() : ang;
    const firstExtra = buildExtra ? buildExtra(0, firstAngle, count) : {};
    runtime.projectiles.push({
      x: ox, y: oy, vx: Math.cos(firstAngle) * spd, vy: Math.sin(firstAngle) * spd,
      dmg, dmgMap: { ...dmgMap }, elem, supps, skillId, isTriggered, color,
      life, ignited: false, pierces, originX: ox, originY: oy,
      canReturn:canReturn || (pMods.shrapnel && Math.random()<.5), returning:false,
      returnDamageMult:pMods.shrapnel?1:returnDamageMult, chains, fork, forkDepthRemaining:pMods.forkDepth, hitSet: new Set(),
      ...firstExtra, ...meta
    });
    if (!Array.isArray(runtime.pendingBarrageShots)) runtime.pendingBarrageShots = [];
    for (let k = 1; k < count; k++) {
      if (runtime.pendingBarrageShots.length >= 60) break;
      const jitterAng = pMods.randomDirection ? randomAngle() : ang + (Math.random() - 0.5) * 0.04;
      const extraFields = buildExtra ? buildExtra(k, jitterAng, count) : {};
      if (meta) Object.assign(extraFields,meta,{x:ox,y:oy,originX:ox,originY:oy});
      runtime.pendingBarrageShots.push({
        t: k * 0.045,
        ang: jitterAng,
        spd, dmg, dmgMap: { ...dmgMap }, elem, supps, skillId, isTriggered, color, life,
        pierces, canReturn:canReturn || (pMods.shrapnel && Math.random()<.5), returnDamageMult:pMods.shrapnel?1:returnDamageMult, chains, fork, extraFields
      });
    }
    return;
  }

  for (let i = 0; i < count; i++) {
    let px = ox;
    let py = oy;
    let a = ang;
    if (pMods.randomDirection) a = randomAngle();
    else if (pMods.nova || pMods.radial) {
      a = (i / count) * Math.PI * 2;
    } else if (pMods.volley) {
      const perp = ang + Math.PI / 2;
      const off = (i - (count - 1) / 2) * 20;
      px = ox + Math.cos(perp) * off;
      py = oy + Math.sin(perp) * off;
      a = ang;
    } else if (coneSpread && count > 1) {
      a = ang + ((i / (count - 1)) - 0.5) * coneSpread;
    } else {
      a = ang + (i - (count - 1) / 2) * spread;
    }
    const extra = buildExtra ? buildExtra(i, a, count) : {};
    runtime.projectiles.push({
      x: px, y: py, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
      dmg, dmgMap: { ...dmgMap }, elem, supps, skillId, isTriggered, color,
      life, ignited: false, pierces, originX: px, originY: py,
      canReturn:canReturn || (pMods.shrapnel && Math.random()<.5), returning:false,
      returnDamageMult:pMods.shrapnel?1:returnDamageMult, chains, fork, forkDepthRemaining:pMods.forkDepth, hitSet: new Set(),
      ...extra, ...meta
    });
  }
}

let lastWeaponWarning = -Infinity;
function chargeSolidRiver(skillId:string, tx:number, ty:number, range:number, speed:number, scale:number) {
  const p = runtime.player;
  const helm = state.equipped.helm;
  if (helm?.fx !== 'solid_river' || helm.bricked || p.hp <= 0) return;
  const { burstAuto, burstHit, burstStep } = helm.stats;
  const full = p.riverCharges === 3;
  p.riverCharges = Math.min(3, (p.riverCharges || 0) + 1);
  if (p.riverCharges < 3) return;
  if (speed >= burstAuto) {
    let nearest = null, distance = Infinity;
    for (const enemy of findEnemiesNear(p.x, p.y, range, Infinity)) {
      const d = Math.hypot(enemy.x-p.x, enemy.y-p.y);
      if (!enemy.dead && d <= range && d < distance) { nearest = enemy; distance = d; }
    }
    if (!nearest) return;
    tx = nearest.x;
    ty = nearest.y;
  } else if (!full) return;

  p.riverCharges = 0;
  p.hp += Math.max(0, p.maxHp - p.hp) * 0.1;
  p.es += Math.max(0, p.maxEs - p.es) * 0.1;
  const bonus = Math.min(120, Math.floor(Math.max(0,speed) / burstStep) * burstHit);
  castSkill(skillId, tx, ty, true, {x:p.x, y:p.y}, scale,
    { isRepeat:true, keepSupps:true, riverBurst:1 + bonus/100 });
}

export function castSkill(skillId, tx, ty, isTriggered=false, triggerOrigin=null, dmgScale=1, opts: Record<string, any> = {}) {
  combatRevision++;
  let sk = SKILLS[skillId];
  if (!isTriggered && (ascCombat().cry.pending || recoveringFromHit())) return false;
  if (!sk || (['arcanist_brand','brand_recall'].includes(skillId) && (isTriggered || opts.fromMedium))) return;
  const retaliation=sk.tags.includes('Retaliation');
  if (retaliation && (isTriggered || opts.fromMedium || !retaliationRemaining(skillId))) return false;
  const maxSock = getSkillSockets(skillId);
  const linked = opts.supps ?? (state.skillSupports[skillId] || []).slice(0,maxSock).filter(Boolean);
  if (passiveCurse(skillId,linked)) return false;
  if (isTriggered && sk.type==='hex' && !opts.cascadeOrigin && linked.includes('impending_doom')) return false;
  if (isTriggered && opts.fromTotemId==null && linked.some(id=>SUPPORT_GEMS[id]?.totemKind)) return;
  const error = weaponError(sk,state.equipped,linked);
  if (error && !opts.grantedByUnique) {
    if (!isTriggered && !opts.fromMedium && performance.now()-lastWeaponWarning > 1200) {
      lastWeaponWarning = performance.now();
      audio.playTransient('velvet',0.05);
      showLootBanner(error,'text-rose-300');
    }
    return false;
  }
  const st = getPlayerStats();
  const p = runtime.player;
  const useSupps = !isTriggered || !!opts.keepSupps || !!sk.bv;
  let rawSupps = useSupps ? linked : [];
  if (opts.fromArcanistBrand) rawSupps = rawSupps.filter(id=>!['coc','spell_echo','unleash','spell_totem'].includes(id));
  const skLvl = effectiveSkillLevel(skillId, st, rawSupps);
  sk = skillAtLevel(sk,skLvl);
  const castParams = computeSkillCastParams(skillId, st, rawSupps, skLvl, undefined, isTriggered);
  const supps = useSupps ? castParams.supps : [];
  const suppDefs = getSupportDefs(supps);
  const isMovement = sk.type.startsWith('dash_');
  const maxCharges = castParams.maxCharges || 1;
  const cooling = maxCharges > 1 ? (runtime.skillCharges?.[skillId] ?? maxCharges) <= 0 : (runtime.skillCds[skillId] || 0) > 0;
  const bypass = (skillId==='flicker' || (skillId==='cold_snap' && !(p.snapLock>0))) && cooling && (p.charges?.frenzy || 0) > 0;
  const summon = !isTriggered && totemParams(skillId,st,castParams);
  if (!isTriggered && (summon || sk.type==='brand') && p.freezeT>0) return false;
  if (summon && summon.cap<=0) {
    spawnFloater(p.x,p.y-40,'Max Totems: 0','#fbbf24',false);
    return false;
  }

  if (!isTriggered) {
    if (maxCharges > 1) {
      if (!runtime.skillCharges) runtime.skillCharges = {};
      if (!runtime.skillChargeMax) runtime.skillChargeMax = {};
      if (!runtime.skillChargeUseLock) runtime.skillChargeUseLock = {};
      runtime.skillChargeMax[skillId] = maxCharges;
      if (runtime.skillCharges[skillId] === undefined) runtime.skillCharges[skillId] = maxCharges;
      runtime.skillCharges[skillId] = Math.min(maxCharges, runtime.skillCharges[skillId]);
      if ((runtime.skillChargeUseLock[skillId] || 0) > 0 || (!bypass && runtime.skillCharges[skillId] <= 0) || (isMovement && (runtime.movementGlobalCooldown || 0) > 0)) return;
    } else {
      if (runtime.skillChargeMax) delete runtime.skillChargeMax[skillId];
      if (runtime.skillCharges) delete runtime.skillCharges[skillId];
      if ((!bypass && (runtime.skillCds[skillId] || 0) > 0) || (isMovement && (runtime.movementGlobalCooldown || 0) > 0)) return;
    }
  }

  // Toggle Righteous Fire aura skill
  if (sk.type === 'rf') {
    if (isTriggered) return;
    p.rfActive = !p.rfActive;
    p.rfTick = 0.05;
    p.rfMore = (19+skLvl)/100;
    p.rfRadius = sk.range*castParams.aoeMult;
    runtime.skillCds[skillId] = castParams.effectiveCd;
    if (!runtime.skillCdMax) runtime.skillCdMax = {};
    runtime.skillCdMax[skillId] = castParams.effectiveCd;
    runtime.effects.push({ type:'nova', x:p.x, y:p.y, r:sk.range*castParams.aoeMult, life:0.30, maxLife:0.30, color:sk.color });
    spawnFloater(p.x, p.y - 42, p.rfActive ? '\uE11F RIGHTEOUS FIRE ON' : 'RIGHTEOUS FIRE OFF', '#fb923c', true);
    if (state.ascendancyId) emit('ASCENDANCY_SKILL_USED',{sk,tx,ty,damage:0});
    audio.playAuraToggle(p.rfActive);
    return;
  }

  let manaCost = isTriggered ? 0 : castParams.manaCost;
  let spentMana = false;
  function pay(manaCost:number,castParams) {
    if (!manaCost) return true;
    if (opts.fromMedium && !st.keystones.has('blood_magic') && !st.keystones.has('eldritch_battery')) {
      if (p.mp < manaCost) return;
      p.mp-=manaCost;
      spentMana=true;
    } else if (castParams.costsLife) {
      const hpCost = Math.max(1, Math.round(manaCost * 0.75));
      if (p.hp <= hpCost + 1) return;
      p.hp -= hpCost;
      p.lifetapT = 4.0 * castParams.durMult;
    } else if (st.keystones.has('blood_magic')) {
      const hpCost = Math.max(1, manaCost);
      if (p.hp <= hpCost + 1) return;
      p.hp -= hpCost;
    } else if (st.keystones.has('eldritch_battery')) {
      if (p.es + p.mp < manaCost) return;
      const fromEs = Math.min(p.es, manaCost);
      p.es -= fromEs;
      p.mp -= (manaCost - fromEs);
      spentMana = true;
    } else {
      if (p.mp < manaCost) return;
      p.mp -= manaCost;
      spentMana = true;
    }
    if (st.masteryFlags.has('mana_cast') && Math.random()<.1) p.mp=Math.min(p.effectiveMaxMp,p.mp+.1*p.maxMp);
    if (spentMana && st.asc.forbiddenPower) {
      const a=ascCombat();
      a.manaSpent+=manaCost;
      if (a.manaSpent>=200) { gainCharge('power',Math.floor(a.manaSpent/200),st); a.manaSpent%=200; }
    }
    return true;
  }
  if (sk.type==='mine' || sk.type==='trap') {
    if (isTriggered) return false;
    const reserveLife=castParams.costsLife || st.keystones.has('blood_magic');
    if (sk.type==='mine' && mineReservation(st,castParams)>=(reserveLife?st.maxHp:st.effectiveMaxMp)) return false;
  }
  if (!pay(manaCost,castParams)) return;
  const reply=retaliation ? consumeRetaliation(skillId,st) : null;
  if (reply?.keep) castParams.effectiveCd=castParams.stepCd;
  if (!isTriggered && !summon && !['trap','mine'].includes(sk.type)) {
    const clock=ascCombat();
    if (!opts.fromMedium && !opts.isRepeat && castParams.isSpell && sk.castTimeSec>0)
      clock.timers.casting=clock.time+castParams.stepCd;
    if (isMovement) clock.timers.movement=clock.time+4;
    if (sk.type==='mark' || sk.tags.includes('Mark')) clock.timers.markCast=clock.time+4;
    if (castParams.isAttack && st.asc.instrumentsOfZeal) clock.timers.zealAttack=clock.time+1;
    if (castParams.isSpell && st.asc.instrumentsOfVirtue && castParams.stepCd>0 && !['rf','phase_run','brand_recall'].includes(sk.type)) {
      clock.virtue.push(clock.time+8);
      if (clock.virtue.length>3) clock.virtue.shift();
    }
  }
  if (!isTriggered && bypass) p.charges.frenzy--;
  if (!isTriggered && skillId==='cold_snap') p.snapLock=castParams.stepCd;
  if (!isTriggered && (p.phaseRunT || 0) > 0 && skillId !== 'phase_run') {
    p.phaseRunT = 0;
    p.phaseMeleeT = p.phaseSecondary || 0;
  }
  if (!isTriggered && skillId==='whirlwind') {
    p.cycloneT = castParams.stepCd+.05;
    p.cycloneSpeed = evalLinear(.8,.7,Math.min(20,skLvl));
  }
  if (!isTriggered && sk.kind === 'spell' && st.uniques.has('rathpith')) p.hp = Math.max(1, p.hp * 0.95);
  if (!isTriggered) {
    if (!runtime.skillCdMax) runtime.skillCdMax = {};
    if (maxCharges > 1) {
      if (!bypass) runtime.skillCharges[skillId] = Math.max(0, (runtime.skillCharges[skillId] ?? maxCharges) - 1);
      runtime.skillChargeUseLock[skillId] = skillId==='flame_dash' || sk.type==='trap' ? castParams.stepCd : 0.22;
      if ((runtime.skillCds[skillId] || 0) <= 0) {
        runtime.skillCds[skillId] = castParams.effectiveCd;
        runtime.skillCdMax[skillId] = castParams.effectiveCd;
      }
      if (isMovement) {
        const movGcd = bypass ? castParams.stepCd : (runtime.skillCharges[skillId] <= 0 ? Math.min(castParams.effectiveCd, runtime.skillCds[skillId] || castParams.effectiveCd) : 0.18);
        runtime.movementGlobalCooldown = movGcd;
        runtime.movementGlobalCooldownMax = movGcd;
      }
    } else {
      runtime.skillCds[skillId] = supps.includes('coc') && !isMovement
        ? attackInterval(p.attackDeadlines, skillId, simulation.tick, castParams.effectiveCd)
        : castParams.effectiveCd;
      runtime.skillCdMax[skillId] = castParams.effectiveCd;
      if (isMovement) {
        runtime.movementGlobalCooldown = castParams.stepCd;
        runtime.movementGlobalCooldownMax = castParams.stepCd;
      }
    }
    if (spentMana && supps.includes('arcane_surge')) {
      p.arcaneSurgeBuffT = 4.0 * castParams.durMult;
    }
    if (supps.includes('infused_channelling')) {
      p.channelTime = (p.channelTime || 0) + Math.max(0.15, castParams.stepCd || castParams.effectiveCd);
      p.channelDecayT = 0.55;
      if (p.channelTime >= 0.8) p.infusionT = 6.0 * castParams.durMult;
    }
    if (supps.includes('momentum')) {
      p.momentumStacks = Math.min(5, (p.momentumStacks || 0) + 1);
      p.momentumTimer = 4.0 * castParams.durMult;
    }
  }

  if (summon || skillId==='brand_recall') {
    if (summon) placeTotems(skillId,tx,ty,skLvl,supps,st,summon);
    else recallBrands(skLvl,st,pay);
    if (state.ascendancyId) emit('ASCENDANCY_SKILL_USED',{sk,tx,ty,damage:0,isTotemSummon:!!summon});
    return castParams;
  }

  if (sk.type==='trap' || sk.type==='mine') {
    throwDevice(sk,skLvl,castParams,st,tx,ty);
    return castParams;
  }
  if (sk.type==='warcry') { beginWarcry(castParams,skLvl); return castParams; }
  const ox = opts.cascadeOrigin ? opts.cascadeOrigin.x : (triggerOrigin ? triggerOrigin.x : p.x);
  const oy = opts.cascadeOrigin ? opts.cascadeOrigin.y : (triggerOrigin ? triggerOrigin.y : p.y);
  const ang = Math.atan2(ty - oy, tx - ox);
  if (!isTriggered) { p.aimAng = Math.atan2(ty - p.y, tx - p.x); p.swingT = 0.2; }

  if (!isTriggered) {
    if (castParams.isAttack) fireFocusedBallistas(tx,ty);
    if (supps.includes('cwc')) startChannel(skillId,castParams.stepCd,tx,ty);
    const intensity=suppDefs.find(g=>g.intensify||g.pinpoint);
    if (intensity) {
      if (!p.intensityStacks) Object.assign(p,{intensityDistance:0,intensityX:p.x,intensityY:p.y});
      p.intensityStacks=Math.min((intensity.intensify||intensity.pinpoint).maxStacks+(st.masteryFlags.has('extra_intensity')?1:0),(p.intensityStacks||0)+1);
      castParams.aoeMult=computeSkillCastParams(skillId,st,supps,skLvl).aoeMult;
    }
    const trauma=suppDefs.find(g=>g.trauma)?.trauma;
    if (trauma) {
      p.traumaSupportStacks=Math.min(trauma.maxStacks,(p.traumaSupportStacks||0)+1);
      p.traumaSupportT=trauma.duration;
      const mitigation=Math.min(0.85,st.armor/(st.armor+450)+st.physDr/100);
      if (runtime.mode==='map') p.hp=Math.max(1,p.hp-Math.round(trauma.selfPhysPerStack*p.traumaSupportStacks*(1-mitigation)));
    }
  }

  // Poet's Pen Unique: attacks trigger Arc every 300ms
  if (!isTriggered && sk.kind === 'attack' && st.uniques.has('poet') && p.poetCd <= 0) {
    p.poetCd = 0.30 / st.cdrMult;
    castSkill('arc', tx, ty, true, { x: p.x, y: p.y }, 1, {grantedByUnique:true});
  }

  if (!isTriggered && !opts.fromMedium) {
    const id = linkedMedium(skillId)?.mediumId;
    if (id === 'rhythm' || id === 'wind_rhythm') dmgScale *= 0.2;
  }
  let effDmgScale = dmgScale * (opts.riverBurst || 1);
  let aoeBoostMult = 1;
  let isRuthless = !!opts.isRuthless;
  const fowGem = suppDefs.find(g => g.cooldownBoost);
  const ruthGem = suppDefs.find(g => g.everyNthHit);
  if (!isTriggered && !opts.isRepeat) {
    if (fowGem?.cooldownBoost && (p.fistOfWarCd || 0) <= 0) {
      p.fistOfWarCd = fowGem.cooldownBoost.cooldown / st.cdrMult;
      effDmgScale *= fowGem.cooldownBoost.moreDamage;
      aoeBoostMult *= fowGem.cooldownBoost.moreAoe;
      spawnFloater(p.x, p.y - 44, '\uE122 FIST OF WAR!', '#f97316', true);
      runtime.effects.push({ type:'nova', x:p.x, y:p.y, r:Math.round((sk.range || 165) * castParams.aoeMult * aoeBoostMult), life:0.28, maxLife:0.28, color:'#f97316' });
    }
    if (ruthGem?.everyNthHit) {
      if (!p.ruthlessCounts) p.ruthlessCounts = {};
      p.ruthlessCounts[skillId] = (p.ruthlessCounts[skillId] || 0) + 1;
      if (p.ruthlessCounts[skillId] % ruthGem.everyNthHit.n === 0) {
        isRuthless = true;
        effDmgScale *= ruthGem.everyNthHit.moreDamage;
        spawnFloater(p.x, p.y - 38, '\uE12F RUTHLESS!', '#ef4444', false);
      }
    }
    if (castParams.repeatCount > 0) {
      effDmgScale *= (castParams.repeatDamageScale?.[0] ?? 1.0);
    }
  }

  const exerted=!isTriggered && consumeExertion(sk,st,opts.isRepeat || castParams.repeatCount>0);
  if (exerted && sk.tags.includes('Slam') && st.uniques.has('echoes_creation')) effDmgScale*=1.15;
  const damageStats = exerted ? {...st,dmgPct:st.dmgPct+(st.gear.exertDamage||0)} : opts.fromArcanistBrand ? {...st,dmgPct:st.dmgPct+(st.brandDmgPct||0)} : st;
  const modifiers=castModifiers(sk,{x:tx,y:ty});
  if (modifiers.corpse) { tx=modifiers.corpse.x; ty=modifiers.corpse.y; }
  const recalc = extra=>calculateSkillDamage(p,skillId,damageStats,supps,skLvl,
    {weaponRoll:Math.random(),dmgScale:effDmgScale,baseScale:dmgScale,...extra});
  const bd = skillId==='elemental_hit' || skillId==='detonate_dead' || skillId==='forbidden_rite' ? recalc(modifiers)
    : sk.bv ? { totalDmg:0, dmgMap:null, dominantElem:sk.elem }
    : castDamage(skillId, damageStats, supps, skLvl, effDmgScale, dmgScale);
  const baseDmg = bd.totalDmg;
  const dmgMap = bd.dmgMap;
  const elem = bd.dominantElem;

  const aoeMult = castParams.aoeMult * aoeBoostMult * (opts.fromArcanistBrand ? 0.6 : 1);
  const durMult = castParams.durMult;
  const pMods = getSuppProjMods(supps, st);
  if (castParams.isAttack) pMods.extraProj+=st.gear.attackProjectile||0;
  if (castParams.isAttack && st.gear.wandProjectile) pMods.extraProj++;
  const projectileMastery=(st.masteryFlags.has('fast_projectile')?1.15:1)*(st.masteryFlags.has('slow_projectile')?.85:1);
  const projSpdMult = projectileMastery*pMods.speedMult * (st.shrineProjSpeedMult || 1) * (1 + ((st.seqProjSpd || 0)+(st.gear.projectileSpeed || 0)) / 100);
  const proxyHit = exerted ? {exerted:true} : opts.fromTotemId!=null || opts.fromArcanistBrand ? {
    fromTotemId:opts.fromTotemId,fromArcanistBrand:opts.fromArcanistBrand,
    brandedEnemyId:opts.brandedEnemyId,brandedMoreMult:opts.brandedMoreMult
  } : undefined;
  const dotDps = (dot:number) => calculateSkillDamage(p,skillId,damageStats,supps,skLvl,{dot,dmgScale:opts.riverBurst ? dmgScale : effDmgScale}).totalDmg;
  const hitOpts: Record<string, any> = { ...proxyHit, guaranteedCrit:reply?.critical, skLvl, isRuthless, originX: ox, originY: oy };

  const slamTotem=opts.fromTotemId!=null && supps.includes('earthbreaker');
  if (slamTotem && sk.type!=='proj' && sk.type!=='trauma') {
    const reach=Math.min(Math.hypot(tx-ox,ty-oy),SUPPORT_GEMS.earthbreaker.totemTargetRange);
    triggerOrigin={x:ox+Math.cos(ang)*reach,y:oy+Math.sin(ang)*reach};
  }
  const direct = !isTriggered && !opts.isRepeat;
  if (direct && state.ascendancyId) emit('ASCENDANCY_SKILL_USED',{sk,tx,ty,damage:baseDmg});
  const aftershock = (x:number,y:number,r:number,dmg=baseDmg,_map=dmgMap,delay=0) => {
    if (sk.tags.includes('Slam')) for (const g of suppDefs) {
      if (g.triggerSkill==='crystalfall' || g.triggerSkill==='fissure') {
        const crystal=g.triggerSkill==='crystalfall';
        for (let i=0;i<(crystal ? 1 : 3);i++) {
          const angle=ang+(i-1)*0.55;
          const dist=crystal ? 0 : r*0.68;
          const life=delay+(crystal ? 0.4 : 0.15*(i+1));
          const power=dmg*(crystal ? 0.65 : 0.35);
          runtime.effects.push({type:'nova',supportProc:g.triggerSkill,ang:angle,proxyHit,
            x:x+Math.cos(angle)*dist,y:y+Math.sin(angle)*dist,r:r*(crystal ? 0.85 : 0.6),
            color:crystal ? '#a5f3fc' : '#f97316',life,maxLife:life,dmg:power,
            dmgMap:crystal ? {phys:power/2,cold:power/2} : {fire:power}});
        }
      }
    }
  };
  if (sk.type === 'wave' && sk.tags.includes('Slam')) {
    const dist = Math.min(sk.range,Math.hypot(tx-ox,ty-oy));
    aftershock(ox+Math.cos(ang)*dist,oy+Math.sin(ang)*dist,135*aoeMult);
  }

  let primaryFlameDashChain: { anchorX: number; anchorY: number; ang: number; walls: any[] } | null = null;

  if (castActive({st,sk,skLvl,ox,oy,tx,ty,ang,baseDmg,dmgMap,elem,supps,isTriggered,hitOpts,pMods,
    projSpdMult,aoeMult,durMult,stepCd:castParams.stepCd,manual:direct && !opts.fromMedium,dotDps,recalc,aftershock})) {
    // Continue to shared repeat, cascade and support processing below.
  } else if (sk.tags.includes('Curse') || sk.type==='bane') {
    castCurse(skillId,tx,ty,skLvl,st,castParams,dmgMap.chaos || 0);
    audio.playAuraToggle(true);
  } else if (sk.bv) {
    // A repeat adds a blade without replacing the original aura's damage or trigger ownership.
    const repeat = isTriggered && (opts.isRepeat || opts.fromShrineEcho);
    if (repeat && !p.bvBlades.length) return;
    addBlades(castParams, skLvl, repeat ? p.bvScale : dmgScale, isTriggered, repeat);
    audio.playKnifeFan();
  } else if (sk.type === 'brand') {
    placeBrand(skillId,tx,ty,castParams,skLvl,st,opts.fromTotemId,effDmgScale);
  } else if (sk.type === 'wall') {
    const life = evalLinear(3,4.9,skLvl)*durMult;
    runtime.effects.push({type:'wall',proxyHit,skillId,supps,x:tx,y:ty,ang:ang+Math.PI/2,len:165*aoeMult,
      life,maxLife:life,dmg:baseDmg,secondary:dotDps(sk.secondaryDot),duration:evalLinear(1,2,skLvl)*durMult,
      added:sk.wallAdded,tick:0,color:'#f97316'});
    audio.playDash();
  } else if (sk.type==='wave') {
    const ice = skillId==='glacial_cascade';
    const count = ice ? 4 : 6;
    for (let i=1;i<=count;i++) {
      const dist = i*sk.range/count, life = i*.09;
      const final = ice && i===count;
      const mult = final ? 3 : 1;
      runtime.effects.push({type:'ground_wave',x:ox+Math.cos(ang)*dist,y:oy+Math.sin(ang)*dist,
        life,maxLife:life,r:sk.aoeRadius*aoeMult*(final ? 2 : 1),color:sk.color,skillId,supps,elem,
        dmg:baseDmg*mult,dmgMap:scaleDmgMap(dmgMap,mult),proxyHit:hitOpts,isTriggered});
    }
  } else if (sk.type === 'slam' || sk.type === 'aoe' || sk.type === 'nova') {
    const rad = sk.range * aoeMult;
    if (sk.id === 'ice_nova' && !opts.cascadeOrigin) {
      const fbs = runtime.projectiles
        .filter(pr => pr.isFrostbolt && Math.hypot(pr.x - tx, pr.y - ty) <= 500)
        .sort((a, b) => Math.hypot(a.x - tx, a.y - ty) - Math.hypot(b.x - tx, b.y - ty))
        .slice(0, 2);
      if (fbs.length > 0) {
        audio.playShatter();
        fbs.forEach(fb => {
          runtime.effects.push({ type: 'nova', x: fb.x, y: fb.y, r: rad, life: 0.26, maxLife: 0.26, color: sk.color });
          hitEnemiesInRadius(fb.x, fb.y, rad, baseDmg, elem, supps, skillId, true, isTriggered, dmgMap, hitOpts);
        });
      } else {
        const cx = triggerOrigin ? triggerOrigin.x : p.x;
        const cy = triggerOrigin ? triggerOrigin.y : p.y;
        runtime.effects.push({ type: sk.type, x: cx, y: cy, r: rad, life: 0.26, maxLife: 0.26, color: sk.color });
        audio.playBow();
        hitEnemiesInRadius(cx, cy, rad, baseDmg, elem, supps, skillId, true, isTriggered, dmgMap, hitOpts);
      }
    } else {
      const cx = opts.cascadeOrigin ? opts.cascadeOrigin.x : (triggerOrigin ? triggerOrigin.x : (sk.type==='slam' ? p.x+Math.cos(ang)*70 : (sk.id==='rain_of_arrows'||sk.id==='meteor' ? tx : p.x)));
      const cy = opts.cascadeOrigin ? opts.cascadeOrigin.y : (triggerOrigin ? triggerOrigin.y : (sk.type==='slam' ? p.y+Math.sin(ang)*70 : (sk.id==='rain_of_arrows'||sk.id==='meteor' ? ty : p.y)));
      runtime.effects.push({ type: sk.type, skillId, ang, x: cx, y: cy, r: rad, life: 0.26, maxLife: 0.26, color: sk.color });
      if (sk.type === 'slam' || sk.id === 'meteor') audio.playSlam();
      else audio.playBow();
      hitEnemiesInRadius(cx, cy, rad, baseDmg, elem, supps, skillId, true, isTriggered, dmgMap, hitOpts);
      if (skillId==='rain_of_arrows') {
        const count = 8+pMods.extraProj;
        for (let i=0;i<count;i++) {
          const a = i*2*Math.PI/count, dist = rad*(i%3+1)*.29;
          const x = cx+Math.cos(a)*dist, y = cy+Math.sin(a)*dist;
          runtime.effects.push({type:'nova',x,y,r:rad*.4,life:.2,maxLife:.2,color:sk.color});
          hitEnemiesInRadius(x,y,rad*.4,baseDmg,elem,supps,skillId,true,isTriggered,dmgMap,hitOpts);
        }
      }
      aftershock(cx,cy,rad);
    }
  } else if (sk.type === 'siphon') {
    const rad = sk.range * aoeMult;
    const cx = ox;
    const cy = oy;
    runtime.effects.push({ type:'siphon', x:cx, y:cy, r:rad, life:0.34, maxLife:0.34, color:sk.color });
    const hitTargets = findEnemiesNear(cx, cy, rad + 24, 60);
    const areaBatch = hitTargets.length > 1 ? createHitBatch(supps) : undefined;
    hitTargets.forEach(e => applyDamage(e, baseDmg, elem, supps, skillId, true, isTriggered, dmgMap, hitOpts, areaBatch));
    let totalHits = hitTargets.length;
    if (runtime.mode === 'hideout') {
      const dummy = runtime.props.find(pr => pr.type === 'dummy');
      if (dummy && Math.hypot(dummy.x - cx, dummy.y - cy) <= rad + 28) {
        applyDamage({ isDummy:true, x:dummy.x, y:dummy.y }, baseDmg, elem, supps, skillId, true, isTriggered, dmgMap, hitOpts);
        totalHits++;
      }
    }
    const perHit = 12 + Math.round(st.effectiveMaxMp * 0.05);
    const gained = totalHits * perHit;
    if (opts.fromTotemId==null && gained > 0) {
      p.mp = Math.min(st.effectiveMaxMp, p.mp + gained);
      p.siphonBuffT = 3.0 * durMult;
      spawnFloater(p.x, p.y - 34, `+${gained} MP`, '#38bdf8', false);
    }
    audio.playLightning();
  } else if (sk.type === 'trauma') {
    const owner=opts.fromTotemId==null ? p : runtime.totems.find(t=>t.id===opts.fromTotemId);
    if (!owner) return;
    owner.traumaStacks = Math.min(12, (owner.traumaStacks || 0) + 1);
    owner.traumaTimer = 6.0 * durMult;
    const tMult = 1 + owner.traumaStacks * evalLinear(.03,.06,skLvl);
    const tDmg = baseDmg * tMult;
    const tMap = scaleDmgMap(dmgMap, tMult);
    const rad = sk.range * aoeMult * (1 + owner.traumaStacks * 0.04);
    const cx = ox + Math.cos(ang) * 68, cy = oy + Math.sin(ang) * 68;
    const selfMit = Math.min(0.85, (st.armor / (st.armor + 450)) + (st.physDr / 100));
    const selfDmg = Math.max(1, Math.round(owner.traumaStacks * evalLinear(6,194,skLvl) * (1 - selfMit)));
    if (runtime.mode === 'map' && owner.hp > owner.maxHp * 0.15) owner.hp = Math.max(1, owner.hp - selfDmg);
    runtime.effects.push({ type:'slam', x:cx, y:cy, r:rad, life:0.28, maxLife:0.28, color:sk.color });
    audio.playSlam();
    aftershock(cx,cy,rad,tDmg,tMap);
    hitEnemiesInRadius(cx, cy, rad, tDmg, elem, supps, skillId, true, isTriggered, tMap, hitOpts);
    spawnFloater(ox, oy - 38, `\uE111 TRAUMA x${owner.traumaStacks}`, '#fbbf24', false);
  } else if (sk.type === 'toxic') {
    const podCount = 3 + Math.min(6, pMods.extraProj);
    const podR = Math.round(sk.range * aoeMult);
    const podDps = dotDps(sk.dot);
    for (let k = 0; k < podCount; k++) {
      const pAng = (k / podCount) * Math.PI * 2 + ang * 0.25;
      const dist = k === 0 ? 18 : (44 + (k % 3) * 20);
      hitEnemiesInRadius(tx+Math.cos(pAng)*dist,ty+Math.sin(pAng)*dist,podR,baseDmg,elem,supps,skillId,true,isTriggered,dmgMap,hitOpts);
      runtime.effects.push({
        type:'toxic_pod', proxyHit, x: tx + Math.cos(pAng)*dist, y: ty + Math.sin(pAng)*dist,
        r: podR, life: 3.6*durMult, maxLife: 3.6*durMult, tick: 0, dmg:podDps, elem:'chaos', color: sk.color, supps, skillId
      });
    }
    audio.playBow();
  } else if (sk.type === 'chain') {
    const targets = findEnemiesNear(tx, ty, opts.fromArcanistBrand ? 204 : 340, 1 + sk.chains + pMods.extraChains);
    const dummy = runtime.mode === 'hideout' && runtime.props.find(pr=>pr.type==='dummy');
    if (dummy && Math.hypot(dummy.x-tx,dummy.y-ty)<=340) targets.push({isDummy:true,x:dummy.x,y:dummy.y});
    let lx = ox, ly = oy;
    const chainBatch = targets.length > 1 ? createHitBatch(supps) : undefined;
    targets.forEach((e,index) => {
      runtime.effects.push({ type:'beam', x1:lx, y1:ly, x2:e.x, y2:e.y, life:0.18, maxLife:0.18, color:'#fde047' });
      applyDamage(e, baseDmg, elem, supps, skillId, true, isTriggered, dmgMap, {...hitOpts,remainingChains:Math.max(0,sk.chains+pMods.extraChains-index)}, chainBatch);
      lx = e.x; ly = e.y;
    });
    if (targets.length) audio.playLightning();
  } else if (sk.type === 'flicker') {
    const searchDist = sk.range * (1 + (aoeMult - 1) * 0.45);
    let nearest = null, bestD = searchDist;
    for (const e of runtime.enemies) {
      if (e.dead || (e.inStasis && e.brokenOut)) continue;
      const dist = Math.hypot(e.x - p.x, e.y - p.y);
      if (dist < bestD) { bestD = dist; nearest = e; }
    }
    let nx = p.x, ny = p.y;
    if (nearest) {
      const aTo = Math.atan2(nearest.y - p.y, nearest.x - p.x);
      const stepD = Math.max(0, bestD - Math.max(18, nearest.r + 6));
      const candX = p.x + Math.cos(aTo) * stepD, candY = p.y + Math.sin(aTo) * stepD;
      if (isWalkable(candX, candY)) { nx = candX; ny = candY; }
      else if (isWalkable(nearest.x, nearest.y)) { nx = nearest.x; ny = nearest.y; }
    } else {
      const step = Math.min(220, searchDist * 0.5);
      ({ x: nx, y: ny } = movementLanding(p.x, p.y, ang, step));
    }
    runtime.effects.push({ type:'beam', x1:p.x, y1:p.y, x2:nx, y2:ny, life:0.20, maxLife:0.20, color:sk.color });
    if (!isTriggered || opts.autoTargetMelee) { p.x = nx; p.y = ny; p.aimAng = Math.atan2((nearest ? nearest.y : ty) - p.y, (nearest ? nearest.x : tx) - p.x); }
    const hitR = Math.round(78 * aoeMult);
    runtime.effects.push({ type:'slam', x:nx, y:ny, r:hitR, life:0.18, maxLife:0.18, color:sk.color });
    audio.playDash(); audio.playSlam();
    if (nearest && !nearest.dead) applyDamage(nearest, baseDmg, elem, supps, skillId, true, isTriggered, dmgMap, hitOpts);
    aftershock(nx,ny,hitR,baseDmg*0.65,scaleDmgMap(dmgMap,0.65));
    hitEnemiesInRadius(nx, ny, hitR, baseDmg * 0.65, elem, supps, skillId, true, isTriggered, scaleDmgMap(dmgMap, 0.65), hitOpts);
  } else if (sk.type === 'god_hammer') {
    const cx = opts.cascadeOrigin ? opts.cascadeOrigin.x : (triggerOrigin ? triggerOrigin.x : tx);
    const cy = opts.cascadeOrigin ? opts.cascadeOrigin.y : (triggerOrigin ? triggerOrigin.y : ty);
    const rad = sk.range * aoeMult;
    const delay = Math.max(0.18, 0.55 * (supps.includes('less_duration') ? 0.65 : 1));
    runtime.effects.push({ type:'god_hammer', proxyHit, x:cx, y:cy, r:rad, life:delay, maxLife:delay, dmg:baseDmg, dmgMap, elem, supps, skillId, isTriggered, isRuthless, color:sk.color });
    runtime.effects.push({type:'ground_wave',x:cx,y:cy,r:rad,life:delay+1,maxLife:delay+1,color:sk.color,
      skillId,supps,elem,dmg:baseDmg,dmgMap,proxyHit:hitOpts,isTriggered:true});
    aftershock(cx,cy,rad,baseDmg,dmgMap,delay);
    audio.playGachaCharge();
  } else if (sk.type === 'consecrate') {
    const rad = sk.range * aoeMult;
    if (direct && !opts.fromMedium) Object.assign(p,movementLanding(ox,oy,ang,Math.min(165,Math.hypot(tx-ox,ty-oy))));
    const {x:cx,y:cy} = opts.cascadeOrigin || triggerOrigin || p;
    runtime.effects.push({ type:'slam', x:cx, y:cy, r:rad, life:0.28, maxLife:0.28, color:sk.color });
    runtime.effects.push({ type:'consecrated', x:cx, y:cy, r:Math.round(175 * aoeMult), life:4.0*durMult, maxLife:4.0*durMult, color:'#fcd34d' });
    audio.playSlam();
    hitEnemiesInRadius(cx, cy, rad, baseDmg, elem, supps, skillId, true, isTriggered, dmgMap, hitOpts);
    aftershock(cx,cy,rad);
  } else if (sk.type === 'soul_scythe') {
    const rad = sk.range * aoeMult;
    const cx = opts.cascadeOrigin ? opts.cascadeOrigin.x : (triggerOrigin ? triggerOrigin.x : (p.x + Math.cos(ang)*65));
    const cy = opts.cascadeOrigin ? opts.cascadeOrigin.y : (triggerOrigin ? triggerOrigin.y : (p.y + Math.sin(ang)*65));
    runtime.effects.push({ type:'nova', x:cx, y:cy, r:rad, life:0.24, maxLife:0.24, color:sk.color });
    hitOpts.debuff = {dps:dotDps(sk.dot),duration:durMult};
    const hitTargets = findEnemiesNear(cx, cy, rad + 24, 50);
    const areaBatch = hitTargets.length > 1 ? createHitBatch(supps) : undefined;
    hitTargets.forEach(e => applyDamage(e, baseDmg, elem, supps, skillId, true, isTriggered, dmgMap, hitOpts, areaBatch));
    let hitCnt = hitTargets.length;
    if (runtime.mode === 'hideout') {
      const dummy = runtime.props.find(pr => pr.type === 'dummy');
      if (dummy && Math.hypot(dummy.x - cx, dummy.y - cy) <= rad + 28) {
        applyDamage({ isDummy:true, x:dummy.x, y:dummy.y }, baseDmg, elem, supps, skillId, true, isTriggered, dmgMap, hitOpts);
        hitCnt++;
      }
    }
    if (hitCnt > 0) {
      const capped = Math.min(8, hitCnt);
      p.hp = Math.min(Math.max(p.hp,p.maxHp), p.hp + capped * 5 * st.lifeRecovery);
      p.mp = Math.min(st.effectiveMaxMp, p.mp + capped * 4);
      p.soulCharges = Math.min(5, (p.soulCharges || 0) + 1);
      p.soulChargeT = 6.0 * durMult;
    }
    audio.playBow();
  } else if (sk.type === 'spark') {
    const spd = sk.speed * projSpdMult;
    spawnProjectilePattern({
      proxyHit,
      ox, oy, ang, baseCount: sk.proj || 5, spd, spread: 0.22, minNovaCount: 10,
      dmg: baseDmg, dmgMap, elem, supps, skillId, isTriggered, color: sk.color,
      life: 2*durMult, pierces: pMods.extraPierce, canReturn: pMods.canReturn, returnDamageMult: pMods.returnDamageMult,
      chains: pMods.extraChains, fork: pMods.fork, pMods,
      buildExtra: (_i, a) => {
        const j = a + (Math.random() - 0.5) * 0.28;
        return { vx: Math.cos(j) * spd, vy: Math.sin(j) * spd, bounces: 3 };
      }
    });
    audio.playLightning();
  } else if (sk.type === 'orb') {
    const spd = sk.speed * projSpdMult;
    const orbRadius = Math.round(150 * aoeMult);
    spawnProjectilePattern({
      proxyHit,
      ox, oy, ang, baseCount: sk.proj || 1, spd, spread: 0.24, minNovaCount: 6,
      dmg: baseDmg, dmgMap, elem, supps, skillId, isTriggered, color: sk.color,
      life: (sk.range / spd) * durMult, pierces: 99, canReturn: pMods.canReturn, returnDamageMult: pMods.returnDamageMult,
      chains: 0, fork: false, pMods,
      buildExtra: () => ({ isOrb: true, orbLife:sk.range/spd*durMult, shards:0, orbRadius })
    });
    audio.playBow();
  } else if (sk.type === 'ethereal_knives') {
    if (st.ringOfBlades) pMods.radial = true;
    const baseProj = sk.proj;
    const spd = sk.speed * projSpdMult;
    const castId = (runtime._castSeq = (runtime._castSeq || 0) + 1);
    spawnProjectilePattern({
      proxyHit,
      ox, oy, ang, baseCount: baseProj, spd, spread: 0.12, minNovaCount: 14, coneSpread: (70 * Math.PI) / 180,
      dmg: baseDmg, dmgMap, elem, supps, skillId, isTriggered, color: sk.color,
      life: sk.range / spd, pierces: pMods.extraPierce, canReturn: pMods.canReturn, returnDamageMult: pMods.returnDamageMult,
      chains: pMods.extraChains, fork: pMods.fork, pMods,
      buildExtra: () => ({ isEtherealKnife: true, castId })
    });
    audio.playKnifeFan();
  } else if (sk.type === 'winter_orb' && (opts.fromTotemId!=null || opts.riverBurst)) {
    const spd = sk.speed * projSpdMult;
    const woAoeRadius = Math.round(55 * aoeMult);
    const dist = Math.min(sk.range, Math.hypot(tx-ox,ty-oy));
    spawnProjectilePattern({
      proxyHit,
      ox, oy, ang, baseCount: sk.proj || 1, spd, spread: 0.16, minNovaCount: 8,
      dmg: baseDmg, dmgMap, elem, supps, skillId, isTriggered, color: sk.color,
      life: sk.range / spd,
      pierces:0, canReturn:false, returnDamageMult:0,
      chains:0, fork:false, pMods,
      buildExtra: (_,a) => ({ isWinterOrbProj:true, aoeRadius:woAoeRadius,
        targetX:ox+dist*Math.cos(a), targetY:oy+dist*Math.sin(a), maxDist:dist, distTraveled:0 })
    });
  } else if (sk.type === 'winter_orb') {
    const bonusStages = (!isTriggered && !opts.fromUnleash && supps.includes('unleash') && (p.unleashSeals || 0) > 0) ? p.unleashSeals : 0;
    if (bonusStages > 0) {
      p.unleashSeals = 0;
      p.unleashCd = 1.0;
    }
    const echoStage = (!isTriggered && st.shrineEcho) ? 1 : 0;
    runtime.winterOrbStages = Math.min(8, (runtime.winterOrbStages || 0) + 1 + bonusStages + echoStage);
    runtime.winterOrbTimer = 1.6*(1+.3*runtime.winterOrbStages)*durMult;
    runtime.winterOrbDecayTimer = 0.8 * durMult;
    runtime.winterOrbChannelTimer = Math.max(runtime.winterOrbChannelTimer || 0, Math.max(0.32, castParams.effectiveCd * 1.6));
    runtime.winterOrbSupps = [...supps];
    runtime.winterOrbLvl = skLvl;
    if (!isTriggered && !opts.fromMedium && st.uniques.has('solid_river'))
      chargeSolidRiver(skillId,tx,ty,sk.range,castParams.incSpdPct,dmgScale);
    audio.playFrostCast();
    return;
  } else if (sk.type === 'tornado_shot') {
    const spd = sk.speed * projSpdMult;
    const rawDist = Math.hypot(tx - ox, ty - oy);
    const targetDist = Math.max(40, Math.min(520, rawDist));
    const secondaryCount = 3;
    spawnProjectilePattern({
      proxyHit,
      ox, oy, ang, baseCount: sk.proj || 1, spd, spread: 0.14, minNovaCount: 6,
      dmg: baseDmg, dmgMap, elem, supps, skillId, isTriggered, color: sk.color,
      life: Math.max(0.08, targetDist / spd) + 0.08, pierces: 9999, canReturn: false, returnDamageMult: pMods.returnDamageMult,
      chains: 0, fork: false, pMods,
      buildExtra: (_i, a) => ({
        isTornadoPrimary: true,
        targetX: ox + Math.cos(a) * targetDist,
        targetY: oy + Math.sin(a) * targetDist,
        secondaryCount,
        secondaryCanReturn: pMods.canReturn,
        secondaryReturnDamageMult: pMods.returnDamageMult,
        secondaryPierces: pMods.extraPierce,
        secondaryChains: pMods.extraChains,
        secondaryFork: pMods.fork
      })
    });
    audio.playBow();
  } else if (sk.type === 'ball_lightning') {
    const spd = sk.speed * projSpdMult;
    const castId = (runtime._castSeq = (runtime._castSeq || 0) + 1);
    const pulseRad = Math.round(sk.aoeRadius * aoeMult);
    spawnProjectilePattern({
      proxyHit,
      ox, oy, ang, baseCount: sk.proj || 1, spd, spread: 0.22, minNovaCount: 8,
      dmg: baseDmg, dmgMap, elem, supps, skillId, isTriggered, color: sk.color,
      life: sk.range / sk.speed, pierces: 9999, canReturn: pMods.canReturn, returnDamageMult: pMods.returnDamageMult,
      chains: 0, fork: false, pMods,
      buildExtra: () => ({ isBallLightning: true, castId, pulseTimer: 0.02, pulseRadius: pulseRad })
    });
    audio.playLightning();
  } else if (sk.type === 'freezing_pulse') {
    const spd = sk.speed * projSpdMult;
    spawnProjectilePattern({
      proxyHit,
      ox, oy, ang, baseCount: sk.proj || 1, spd, spread: 0.16, minNovaCount: 8,
      dmg: baseDmg, dmgMap, elem, supps, skillId, isTriggered, color: sk.color,
      life: sk.range / sk.speed, pierces: 9999, canReturn: pMods.canReturn, returnDamageMult: pMods.returnDamageMult,
      chains: 0, fork: false, pMods,
      buildExtra: () => ({ isFreezingPulse: true, hitRadius: 36, maxDist: sk.range*projSpdMult, distTraveled: 0, falloffMin: 0.5 })
    });
    audio.playFrostCast();
  } else if (sk.type === 'frostbolt') {
    const spd = sk.speed * projSpdMult;
    spawnProjectilePattern({
      proxyHit,
      ox, oy, ang, baseCount: sk.proj || 1, spd, spread: 0.20, minNovaCount: 8,
      dmg: baseDmg, dmgMap, elem, supps, skillId, isTriggered, color: sk.color,
      life: sk.range / sk.speed, pierces: 9999, canReturn: pMods.canReturn, returnDamageMult: pMods.returnDamageMult,
      chains: 0, fork: false, pMods,
      buildExtra: () => ({ isFrostbolt: true, hitRadius: 26 })
    });
    audio.playFrostCast();
  } else if (isMovement) {
    audio.playDash();
    let dashAng = ang;
    let targetRange = sk.range || 280;
    if (skillId==='frostblink') targetRange=Math.min(targetRange,Math.hypot(tx-ox,ty-oy));
    let nx = p.x, ny = p.y;
    if (sk.type === 'dash_flame' && isTriggered) {
      if (opts.dashChain) {
        dashAng = opts.dashChain.ang;
        nx = opts.dashChain.anchorX;
        ny = opts.dashChain.anchorY;
      } else {
        dashAng = ang;
        nx = p.x;
        ny = p.y;
      }
      if (Math.hypot(nx - ox, ny - oy) >= 4) {
        runtime.effects.push({ type:'beam', x1:ox, y1:oy, x2:nx, y2:ny, life:0.22, maxLife:0.22, color:sk.color });
      }
    } else {
      if (sk.type === 'dash_flicker') {
        let bestD = targetRange * 1.15, nearestTarget = null;
        for (const e of runtime.enemies) {
          if (e.dead || (e.inStasis && e.brokenOut)) continue;
          const dist = Math.hypot(e.x - p.x, e.y - p.y);
          if (dist < bestD) { bestD = dist; nearestTarget = e; }
        }
        if (nearestTarget) {
          dashAng = Math.atan2(nearestTarget.y - p.y, nearestTarget.x - p.x);
          targetRange = Math.max(24, bestD - 12);
        }
      }
      ({ x: nx, y: ny } = movementLanding(p.x, p.y, dashAng, targetRange));
      runtime.effects.push({ type:'beam', x1:p.x, y1:p.y, x2:nx, y2:ny, life:0.22, maxLife:0.22, color:sk.color });
    }
    if (!isTriggered) { p.x = nx; p.y = ny; p.aimAng = dashAng; }
    if (skillId==='frostblink') {
      const targets=new Set(), r=100*aoeMult;
      for (const at of [{x:ox,y:oy},{x:nx,y:ny}]) {
        runtime.effects.push({...at,type:'nova',r,color:sk.color,life:.25,maxLife:.25});
        ground(skillId,at,r,2*durMult,0,proxyHit);
        for (const e of nearbyTargets(at,r)) {
          targets.add(e);
          applyDamage(e,baseDmg,elem,supps,skillId,true,isTriggered,dmgMap,hitOpts);
        }
      }
      if (!isTriggered) runtime.skillCds[skillId]=runtime.skillCdMax[skillId]=castParams.effectiveCd/(1+Math.min(1,.2*targets.size));
    } else if (sk.type === 'dash_leap' || sk.type === 'dash_flicker') {
      const hitR = Math.round((sk.aoeRadius || 135) * aoeMult);
      runtime.effects.push({ type:'slam', x:nx, y:ny, r:hitR, life:0.25, maxLife:0.25, color:sk.color });
      audio.playSlam();
      aftershock(nx,ny,hitR);
      hitEnemiesInRadius(nx, ny, hitR, baseDmg, elem, supps, skillId, true, isTriggered, dmgMap, hitOpts);
    } else if (sk.type === 'dash_flame') {
      hitEnemiesInRadius(nx,ny,65*aoeMult,baseDmg,elem,supps,skillId,true,isTriggered,dmgMap,hitOpts);
      const wallLen = Math.max(40, Math.hypot(nx-ox,ny-oy));
      const wall = {
        type:'wall', skillId, supps,
        x: nx - Math.cos(dashAng) * (FLAME_DASH_WALL_GAP + wallLen * 0.5),
        y: ny - Math.sin(dashAng) * (FLAME_DASH_WALL_GAP + wallLen * 0.5),
        ang: dashAng, len: wallLen,
        life: 4 * durMult, maxLife: 4 * durMult,
        dmg:dotDps(sk.dot), tick: 0, color: '#f97316'
      };
      runtime.effects.push(wall);
      if (opts.dashChain) {
        opts.dashChain.walls.push(wall);
        let cursor = FLAME_DASH_WALL_GAP;
        const cosA = Math.cos(opts.dashChain.ang);
        const sinA = Math.sin(opts.dashChain.ang);
        for (let wi = opts.dashChain.walls.length - 1; wi >= 0; wi--) {
          const w = opts.dashChain.walls[wi];
          const half = w.len * 0.5;
          w.x = opts.dashChain.anchorX - cosA * (cursor + half);
          w.y = opts.dashChain.anchorY - sinA * (cursor + half);
          cursor += w.len;
        }
      } else if (!isTriggered) {
        primaryFlameDashChain = { anchorX: nx, anchorY: ny, ang: dashAng, walls: [wall] };
      }
    } else if (sk.type === 'dash_blink_arrow') {
      const count = (sk.proj || 6) + pMods.extraProj;
      const spd = (sk.speed || 700) * projSpdMult;
      for (let i = 0; i < count; i++) {
        const a = (pMods.randomDirection ? Math.random() : i / count) * Math.PI * 2;
        runtime.projectiles.push({
          x: nx, y: ny, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          dmg: baseDmg, dmgMap: { ...dmgMap }, elem, supps, skillId, isTriggered,
          color: '#a3e635', life: 0.5 * durMult, ignited: false,
          pierces: (sk.pierces || 2) + pMods.extraPierce,
          originX: nx, originY: ny,
          canReturn: pMods.canReturn, returning: false, returnDamageMult: pMods.returnDamageMult,
          chains: pMods.extraChains,
          fork: pMods.fork,
          hitSet: new Set()
        });
      }
      audio.playBow();
    } else if (sk.type === 'dash_phase') {
      runtime.effects.push({ type:'nova', x:nx, y:ny, r:Math.round(68 * aoeMult), life:0.20, maxLife:0.20, color:sk.color });
      p.phaseDashT = Math.max(p.phaseDashT || 0, 2.0 * durMult);
    }
  } else if (sk.type === 'phase_run') {
    audio.playDash();
    runtime.effects.push({ type:'nova', x:p.x, y:p.y, r:Math.round(68 * aoeMult), life:0.20, maxLife:0.20, color:sk.color });
    const duration = durMult * (1 + (p.charges?.frenzy || 0));
    if (p.charges) p.charges.frenzy = 0;
    p.phaseRunT = 1.8 * duration;
    p.phaseSecondary = 0.2 * duration;
    p.phaseSpeed = evalLinear(0.3, 0.39, skLvl);
    p.phaseMore = evalLinear(0.2, 0.3, skLvl);
  } else {
    const groundLife=skillId==='caustic_arrow'?2.5:skillId==='creeping_frost'?4:0;
    const groundDps=groundLife?dotDps(sk.dot):0;
    const debuff = sk.dot && !groundLife ? {dps:dotDps(sk.dot),duration:(skillId==='essence_drain'?3.8:.6)*durMult} : undefined;
    if (skillId==='barrage') pMods.barrage=true;
    const color=skillId==='elemental_hit' ? {fire:'#fb923c',cold:'#7dd3fc',light:'#60a5fa'}[elem] : sk.color;
    const reach=groundLife?Math.min(sk.range,Math.hypot(tx-ox,ty-oy)):sk.range;
    const spd = sk.speed * projSpdMult;
    spawnProjectilePattern({
      proxyHit,
      ox, oy, ang, baseCount: sk.proj || 1, spd, spread: 0.14, minNovaCount: 8,
      dmg: baseDmg, dmgMap, elem, supps, skillId, isTriggered, color: sk.color,
      life: reach / spd, pierces: (sk.pierces || 0) + pMods.extraPierce,
      canReturn: pMods.canReturn, returnDamageMult: pMods.returnDamageMult,
      chains: pMods.extraChains, fork: pMods.fork, pMods,
      buildExtra:()=>({color,debuff,groundLife:groundLife*durMult,groundDps,burstRadius:(sk.aoeRadius || 110)*aoeMult})
    });
    if (elem === 'light') audio.playLightning(); else audio.playBow();
  }

  // Ancestral Call: simultaneously strike 2 additional nearby enemies
  if (!isTriggered && !opts.isRepeat && !opts.fromAncestral) {
    const ancCount = (sk.tags.includes('Strike') && st.masteryFlags.has('extra_strike')?1:0)+suppDefs.reduce((s, g) => s + (g.ancestralTargets || 0), 0);
    if (ancCount > 0) {
      const searchR = Math.max(220, (sk.range || 165) * 1.25);
      const nearAnc = findEnemiesNear(p.x, p.y, searchR, 20).filter(e => !e.dead);
      let primaryId: any = null;
      let bestCursorD = Infinity;
      for (const cand of nearAnc) {
        const d = Math.hypot(cand.x - tx, cand.y - ty);
        if (d < bestCursorD) { bestCursorD = d; primaryId = cand.id; }
      }
      const extraTargets = nearAnc.filter(e => e.id !== primaryId).slice(0, ancCount);
      for (const ae of extraTargets) {
        runtime.effects.push({ type:'beam', x1:p.x, y1:p.y, x2:ae.x, y2:ae.y, life:0.18, maxLife:0.18, color:'#fb923c' });
        runtime.effects.push({ type:'slam', x:ae.x, y:ae.y, r:68, life:0.20, maxLife:0.20, color:'#fb923c' });
        applyDamage(ae, baseDmg, elem, supps, skillId, true, isTriggered, dmgMap, { ...hitOpts, fromAncestral: true });
      }
    }
  }

  // Spell Cascade: schedule 2 overlapping casts in front of & behind target area
  if (!isTriggered && !opts.isRepeat && suppDefs.some(g => g.spellCascade)) {
    const isTargetPoint = ['cold_snap','bladefall','hexblast','detonate_dead','volatile_dead'].includes(skillId) || sk.type==='hex' || sk.id === 'meteor' || sk.type === 'wall' || sk.id === 'rain_of_arrows';
    const isForwardPoint = sk.type === 'slam' || sk.type === 'consecrate' || sk.type === 'soul_scythe';
    const baseCx = isTargetPoint ? tx : (isForwardPoint ? p.x + Math.cos(ang) * 65 : p.x);
    const baseCy = isTargetPoint ? ty : (isForwardPoint ? p.y + Math.sin(ang) * 65 : p.y);
    const step = Math.max(55, Math.round((sk.range || 160) * 0.55 * aoeMult));
    if (!Array.isArray(runtime.pendingEchoCasts)) runtime.pendingEchoCasts = [];
    [-1, 1].forEach((dir, idx) => {
      if (runtime.pendingEchoCasts.length >= 32) return;
      const cx = baseCx + Math.cos(ang) * step * dir;
      const cy = baseCy + Math.sin(ang) * step * dir;
      runtime.pendingEchoCasts.push({
        t: 0.06 * (idx + 1),
        skillId,
        tx: cx, ty: cy, ox: cx, oy: cy,
        dmgScale,
        keepSupps: true,
        cascadeOrigin: { x: cx, y: cy }
      });
    });
  }

  // Spell Echo / Multistrike Repeats
  if (!sk.bv && !isTriggered && !opts.isRepeat && castParams.repeatCount > 0) {
    if (!Array.isArray(runtime.pendingEchoCasts)) runtime.pendingEchoCasts = [];
    for (let r = 1; r <= castParams.repeatCount; r++) {
      if (runtime.pendingEchoCasts.length >= 32) break;
      const rScale = castParams.repeatDamageScale?.[r] ?? 1.0;
      const ruthScale = (isRuthless && ruthGem?.everyNthHit) ? ruthGem.everyNthHit.moreDamage : 1;
      runtime.pendingEchoCasts.push({
        t: castParams.stepCd * r,
        skillId,
        tx, ty, ox, oy,
        dmgScale: dmgScale * rScale * ruthScale,
        keepSupps: true,
        autoTargetMelee: castParams.isAttack,
        isRuthless
      });
    }
  }

  // Echoing Shrine: delayed 0.12s second execution at 80% damage
  if (!isTriggered && !opts.fromShrineEcho && !opts.fromUnleash && st.shrineEcho) {
    if (!Array.isArray(runtime.pendingEchoCasts)) runtime.pendingEchoCasts = [];
    if (runtime.pendingEchoCasts.length < 32) {
      runtime.pendingEchoCasts.push({ t: 0.12, skillId, tx, ty, ox, oy, dmgScale: 0.80 * dmgScale, fromShrineEcho: true });
    }
  }

  // Unleash Support (consumes built Seals up to 3 for extra rapid repeats at 65% dmg)
  if (!isTriggered && !opts.fromUnleash && supps.includes('unleash') && (p.unleashSeals || 0) > 0) {
    const seals = p.unleashSeals;
    p.unleashSeals = 0;
    p.unleashCd = 1.0;
    spawnFloater(p.x, p.y - 46, `\uE100 UNLEASH x${seals}`, '#e879f9', false);
    for (let s = 0; s < seals; s++) {
      castSkill(skillId, tx, ty, true, { x: ox, y: oy }, 0.65 * dmgScale, { fromUnleash: true, isRepeat: true, ...(primaryFlameDashChain ? { dashChain: primaryFlameDashChain } : {}) });
    }
  }

  // Twin Cast Keystone (35% chance to repeat non-triggered cast once at 65% damage)
  if (!isTriggered && !opts.fromMedium && !opts.isRepeat && castParams.isSpell && !isMovement && !castParams.isMovement &&
      !sk.tags.includes('Curse') && skillId !== 'arcanist_brand' && st.uniques.has('solid_river')) {
    chargeSolidRiver(skillId,tx,ty,sk.range,castParams.incSpdPct,dmgScale);
  }
  return castParams;
}

export function triggerCastOnCrit(sourceSkillId, targetEnemy, cdrMult = getPlayerStats().cdrMult) {
  const links = cocLinks(sourceSkillId, state.cocTriggers[sourceSkillId]);
  if (links.some(id=>weaponError(SKILLS[id],state.equipped))) return;
  const { cocNext, cocCds } = runtime.player;
  const id = nextCocSpell({ cocNext, cocCds }, sourceSkillId, links, simulation.tick, cdrMult);
  if (id) castCritSpell(SKILLS[id], targetEnemy);
}

function castCritSpell(sp, targetEnemy, grantedByUnique=false) {
  // Visual CoC Ring & Sound
  runtime.effects.push({ type:'coc_ring', x:targetEnemy.x, y:targetEnemy.y, r:48, life:0.22, maxLife:0.22, color:'#f43f5e' });
  spawnFloater(targetEnemy.x, targetEnemy.y - 44, `\uE102 CoC: ${sp.name}`, '#fb7185', false);
  audio.playCoC();
  if (targetEnemy.isDummy) runtime.dummyDps.cocCount++;

  // Fire triggered spell for 0 mana AT the crit enemy (or from player toward enemy for projectiles)
  const origin = (sp.type === 'nova' || sp.type === 'aoe' || sp.type === 'slam')
    ? { x: targetEnemy.x, y: targetEnemy.y }
    : { x: runtime.player.x, y: runtime.player.y };
  castSkill(sp.id, targetEnemy.x, targetEnemy.y, true, origin, 1, {grantedByUnique});
}

export function gainCharge(type, count = 1, st = getPlayerStats()) {
  const p = runtime.player;
  if (!p.charges) p.charges = { end:0, endT:0, frenzy:0, frenzyT:0, power:0, powerT:0 };
  const maxC = type === 'end' ? st.maxEnd : type === 'frenzy' ? st.maxFrenzy : st.maxPower;
  const dur = 10 * (1 + ((st.chargeDurPct||0)+(st.gear?.[type+'Duration']||0))/100);
  const prev = p.charges[type] || 0;
  const next = type==='end' && st.asc?.unflinching && Math.random()<.25 ? maxC : Math.min(maxC, prev + count);
  p.charges[type] = next;
  p.charges[type + 'T'] = dur;
  return next > prev;
}

export function recordDummyDamage(dmg: number) {
  const d = runtime.dummyDps;
  if (!d.visible) {
    d.dmg = 0; d.timer = 0; d.display = 0; d.display5s = 0;
    d.hits = []; d.activeTime = 0; d.cocCount = 0;
  }
  d.dmg += dmg;
  d.hits.push({ t: d.elapsed, dmg });
  d.idleTimer = 0;
  d.visible = true;
  recomputeDummyDps();
}

// A batch lives only for one synchronous group of hits. Gear, passives and
// timers cannot tick between targets, but hit procs can change player stats.
// Invalidate batches for nested casts, incoming damage and special kills.
let combatRevision = 0;
const hitStatInputs = [
  'rage', 'momentumTimer', 'momentumStacks', 'elusiveT', 'elusiveEffect',
  'arcaneSurgeBuffT', 'arcaneSurgeT', 'infusionT', 'fortifyT', 'fortifyStacks',
  'combatRushT', 'lifetapT', 'soulCharges', 'consecratedActive',
  'windBurstT', 'phaseDashT', 'phaseRunT', 'phaseMeleeT', 'buffShrine', 'hinderT', 'swingT', 'es', 'maxEs',
  'mp', 'eoTimer'
] as const;

export function createHitBatch(supps: string[]) {
  const values = [];
  let previous: ReturnType<typeof getPlayerStats>;
  let revision = -1, end, frenzy, power, level, execute, fury, tempo;
  let pets, bonuses;
  return {
    supports: getSupportDefs(supps),
    // Atlas and pet allocations are fixed during one synchronous area hit.
    rewards(activePets) {
      if (!bonuses || pets !== activePets) {
        pets = activePets;
        bonuses = killBonuses(activePets);
      }
      return bonuses;
    },
    stats() {
      const p = runtime.player, ch = p.charges;
      const timers = state.ascendancyId ? ascCombat().timers : undefined;
      let changed = revision !== combatRevision || end !== ch?.end ||
        level !== state.level || execute !== timers?.execute ||
        fury !== timers?.fury || tempo !== timers?.tempo ||
        frenzy !== ch?.frenzy || power !== ch?.power;
      for (let i = 0; i < hitStatInputs.length; i++) {
        const value = p[hitStatInputs[i]];
        if (values[i] !== value) { values[i] = value; changed = true; }
      }
      if (changed) {
        revision = combatRevision;
        level = state.level;
        execute = timers?.execute; fury = timers?.fury; tempo = timers?.tempo;
        end = ch?.end; frenzy = ch?.frenzy; power = ch?.power;
        previous = getPlayerStats();
      }
      return previous;
    }
  };
}

// Nearby overlapping combo animations share one flash per 100 ms. Only
// suppress cosmetics, never the radius query, secondary hits or charge rolls.
const comboCells = new Set<number>();
let comboWindow = -1, comboEffects: typeof runtime.effects;
function showCombo(x:number,y:number,lightning:boolean) {
  if (runtime.effects.length < 32) return true;
  const windowId = Math.floor(simulation.tick / 3);
  if (comboWindow!==windowId || comboEffects!==runtime.effects) {
    comboCells.clear();
    comboWindow = windowId;
    comboEffects = runtime.effects;
  }
  const cell = (Math.floor(x/64)*2048 + Math.floor(y/64))*2 + Number(lightning);
  if (comboCells.has(cell)) return false;
  comboCells.add(cell);
  return true;
}

const activeDebuffs = new WeakMap<object, Record<string, {life:number, dmg:number, proxyHit?:Record<string,any>}>>();
// One refreshing debuff per target and skill, independent of projectile count.
export function applySkillDebuff(target,skillId,elem,dps,duration,proxyHit?) {
  if (target.isDummy) target = persistentDummy(target);
  const old = activeDebuffs.get(target)?.[skillId];
  if (old?.life>0) {
    old.life = duration;
    old.dmg = dps;
    old.proxyHit=proxyHit;
    return;
  }
  const effect = {type:'skill_dot',target,skillId,elem,proxyHit,dmg:dps,life:duration,tick:0};
  const effects = activeDebuffs.get(target) ?? {};
  effects[skillId] = effect;
  activeDebuffs.set(target,effects);
  runtime.effects.push(effect);
}

export function damageLegionShell(e: Enemy, dmg: number, isCrit = false) {
  if (e.brokenOut) return;
  e.hitFlash = 0.10;
  e.stasisHp = (e.stasisHp ?? 1) - dmg;
  spawnFloater(e.x + (Math.random()-0.5)*14, e.y - 20, Math.round(dmg), isCrit ? '#fde047' : '#e9d5ff', isCrit);
  spawnParticles(e.x, e.y, '#c084fc', 3);
  if (e.stasisHp <= 0) {
    e.stasisHp = 0;
    e.brokenOut = true;
    e.ailments = undefined; e.bane = undefined; e.hitFlash = 0;
    const lg = runtime.leagues?.legions?.find(x => x.id === e.legionId);
    if (lg) lg.brokenCount = (lg.brokenCount || 0) + 1;
    if (typeof recordLeagueQuestProgress === 'function') recordLeagueQuestProgress('legion', 'legionBreakouts', 1);
    runtime.effects.push({ type:'nova', x:e.x, y:e.y, r:e.isLegionHoard ? 54 : 42, life:0.24, maxLife:0.24, color:'#fbbf24' });
    spawnFloater(e.x, e.y - 34, e.isLegionHoard ? '\uE112 HOARD FREED!' : '\uE101 BROKEN OUT!', '#fbbf24', !!e.rewardType);
    audio?.playDrop?.(e.rewardType ? 3 : 1);
    if (lg && lg.state === 'stasis' && typeof releaseLegionStasis === 'function') {
      const anyFrozen = runtime.enemies.some(o => !o.dead && o.isLegion && o.legionId === lg.id && o.inStasis && !o.brokenOut);
      if (!anyFrozen) releaseLegionStasis(lg, true);
    }
  }
}

export function applyDamage(e, rawDmg, elem, supps=[], sourceSkillId=null, canCombo=false, isTriggered=false, dmgMap=null, hitOpts: Record<string, any> = {}, batch?: ReturnType<typeof createHitBatch>) {
  if (!e || e.dead || (e.inStasis && e.brokenOut)) return;
  const st = batch ? batch.stats() : getPlayerStats();
  const p = runtime.player;
  const proxy = hitOpts.fromTotemId!=null || !!hitOpts.device;
  if (!proxy && st.keystones.has('ancestral_bond') && !hitOpts.fromMinion) return;
  if (proxy) isTriggered=true;
  const suppDefs = batch?.supports ?? getSupportDefs(supps);
  const asc = st.asc;
  if (e.isDummy) e = persistentDummy(e);
  legacyScorch(e,st,Math.hypot(e.x-p.x,e.y-p.y)<=200);
  const cm = getEnemyCurseModifiers(e,st);
  const periodic = hitOpts.isDot || sourceSkillId==='righteous_fire';
  const stunBefore = e.stunT || 0;
  const overload = st.elementalOverload && p.eoSkills?.[sourceSkillId]>0;
  const taming = st.uniques.has('taming') ? 20*elementalCount(e.ailments) : 0;
  const srcSk = sourceSkillId ? SKILLS[sourceSkillId] || CURSE_BLASTS[sourceSkillId] : null;
  const attack = srcSk?.kind === 'attack' || srcSk?.tags.includes('Attack');
  const melee = attack && srcSk.tags.includes('Melee');
  const bow = attack && srcSk.tags.includes('Bow');
  const isSpellHit = !!(srcSk && (srcSk.kind === 'spell' || srcSk.isSpell || srcSk.tags?.includes('Spell')));

  const projectile = hitOpts.projectile || srcSk?.tags.includes('Projectile');
  const low=e.hp<=e.maxHp*.5;
  const ambush=asc.knifeInTheBack && !low || asc.forTheJugular && low;
  const finish=asc.knifeInTheBack && low || asc.forTheJugular && !low;
  let suppFlatCrit = 0, suppCritChanceMult = 1;
  let suppCritMulti = 0;
  let suppElusiveCritMulti = 0;
  let moreDmgVsChilled = 1;
  let maimChance = 0;
  let prolifRadius = 0;
  let suppCullThresh = 0;
  let executeThreshold = 0;
  let executeMoreDmg = 1;
  let suppLeechPct = 0, manaSupportLeech=0, esSupportLeech=0;
  let distScale: { closeMult: number; farMult: number; closeDist?: number; farDist?: number } | null = null;
  let meleeSplash: { radius: number; damageMult: number } | null = null;
  let hasShockwave = false, hasPrismatic = false, hasPhantasm = false;
  let grantsFortify = false, grantsRage = false, grantsElusive = false, grantsCombatRush = false, grantsWindBurst = false;

  for (const g of suppDefs) {
    if (g.critChanceMult) suppCritChanceMult *= g.critChanceMult;
    if (g.flatCrit) suppFlatCrit += g.flatCrit;
    if (g.critMulti) suppCritMulti += g.critMulti;
    if (g.elusiveCritMulti) suppElusiveCritMulti += g.elusiveCritMulti;
    if (g.moreDmgVsChilled) moreDmgVsChilled *= g.moreDmgVsChilled;
    if (g.maimChance) maimChance = Math.max(maimChance, g.maimChance);
    if (g.prolifRadius) prolifRadius = Math.max(prolifRadius, g.prolifRadius);
    if (g.cullThreshold) suppCullThresh = Math.max(suppCullThresh, g.cullThreshold);
    if (g.executeThreshold && g.executeMoreDmg) { executeThreshold = g.executeThreshold; executeMoreDmg = g.executeMoreDmg; }
    if (!e.isDummy) { manaSupportLeech+=g.manaLeechPct||0; esSupportLeech+=g.esLeechPct||0; }
    if (g.leechPct) suppLeechPct += g.leechPct;
    if (g.distanceScaling) distScale = g.distanceScaling;
    if (g.meleeSplash) meleeSplash = g.meleeSplash;
    if (g.triggerSkill === 'shockwave') hasShockwave = true;
    if (g.triggerSkill === 'prismatic_burst') hasPrismatic = true;
    if (g.triggerSkill === 'summon_phantasm') hasPhantasm = true;
    if (g.buffOnHit === 'fortify') grantsFortify = true;
    if (g.buffOnHit === 'rage') grantsRage = true;
    if (g.buffOnHit === 'elusive') grantsElusive = true;
    if (g.buffOnHit === 'combat_rush') grantsCombatRush = true;
    if (g.buffOnHit === 'wind_burst') grantsWindBurst = true;
  }

  const fullHpBonus = (st.masteryFlags?.has('crit_full_hp') && !e.isDummy && e.maxHp > 0 && e.hp >= e.maxHp) ? 150 : 0;
  let rawCrit = skillBaseCrit(srcSk, st) + (periodic ? 0 : cm.critChanceAdd*(1+st.powerCrit*0.5)) + (e.ailments?.brittleEffect || 0)*100*(1+st.powerCrit*0.5) + (isSpellHit ? st.spellCritBaseBonus : st.attackCrit + (bow ? st.gear.bowCrit || 0 : 0)) + (srcSk?.baseCritBonus || 0) + suppFlatCrit;
  if (attack) {
    const accuracy=(st.masteryFlags.has('unique_accuracy') && (e.isBoss||e.isLeagueBoss||e.rogueExile)?1.4:1)*
      (cm.mark && st.masteryFlags.has('mark_accuracy')?1.5:1)*
      (st.masteryFlags.has('close_accuracy') && Math.hypot(e.x-p.x,e.y-p.y)<=100?1.5:1);
    rawCrit+=st.accuracy*(accuracy-1)/100;
    suppCritMulti+=(st.gear.attackMulti||0)+(projectile?st.gear.projectileMulti||0:0);
  }
  if (srcSk?.tags.includes('Lightning')) suppCritMulti+=st.gear.lightSkillMulti||0;
  if (e.ailments?.bleedStacks) suppCritMulti+=st.gear.bleedingMulti||0;
  if (e.blindT>0) rawCrit*=1+(st.gear.blindCrit||0)/100;
  const branded = hitOpts.fromArcanistBrand || srcSk?.type==='brand';
  if (branded) rawCrit *= (1+(st.brandCritPct||0)/100);
  rawCrit*=1+(fullHpBonus+(e.hp>=e.maxHp?st.gear.fullCrit||0:0)+(e.ailments?.bleedStacks?st.gear.bleedCrit||0:0)+(hitOpts.fromTotemId!=null?st.gear.totemCrit||0:0)+(projectile && attack?st.gear.projectileCrit||0:0))/100;
  if (ambush) rawCrit *= 2;
  if (melee && st.gear.meleeCritPct) rawCrit*=1+st.gear.meleeCritPct/100;
  if (isSpellHit && (st.spellCritPct || 0) > 0) rawCrit *= (1 + st.spellCritPct / 100);
  const ground=onCreatedGround(e,asc);
  const fungalPen=ground && st.fungalGround ? .1 : 0;
  if (!e.isDummy && ground && !st.fungalGround) {
    rawCrit *= 1.15;
  }
  rawCrit *= 1 + ((hitOpts.projectileSource?.secondForm ? 300 : 0) + (st.globalCritPct || 0) + (e.ailments?.shockEffect?st.gear.shockedCrit||0:0) + (st.masteryFlags.has('exposed_crit') && exposureReduction(e,'light') ? 60 : 0) + (attack ? st.attackCritPct || 0 : 0))/100;
  if (hitOpts.projectileSource?.secondForm) suppCritMulti+=50;
  rawCrit *= suppCritChanceMult*(st.gear.daggerMaster?1.2:1);
  const elusiveCritBonus = (st.elusiveEffect || 0) > 0 ? suppElusiveCritMulti : 0;
  if (hitOpts.device) {
    rawCrit*=1+((st.gear[hitOpts.device+'Crit']||0)+(hitOpts.device==='trap' && e.ailments?.shockEffect?100+2*(hitOpts.skLvl-1):0))/100;
    suppCritMulti+=st.gear[hitOpts.device+'Multi']||0;
  } else if (proxy) suppCritMulti+=st.gear.totemMulti||0;
  if (stunBefore>0) suppCritMulti+=st.gear.stunnedMulti||0;
  if (isSpellHit) suppCritMulti+=st.gear.spellMulti||0;
  if (e.hp>=e.maxHp) suppCritMulti+=st.gear.fullMulti||0;
  const critChance = st.keystones.has('rt') || st.keystones.has('precise_technique') ? 0 :
    st.shrineDiamond ? 100 : Math.max(0, Math.min(ambush ? 100 : 98,rawCrit));
  const critMulti = st.uniques.has('maligaro') ? 3 : (st.critMulti + (periodic ? 0 : cm.critMultiAdd) + (melee ? st.meleeCritMulti : 0) + (branded ? st.brandCritMulti||0 : 0) + (bow ? st.gear.bowMulti || 0 : 0) + suppCritMulti + elusiveCritBonus + (finish ? 100 : 0)) / 100
    + ((e.ailments?.shockEffect > 0 && st.masteryFlags?.has('light_shock_crit')) ? 0.25 : 0)
    + (((e.isBoss || e.isLeagueBoss || e.rogueExile) && st.masteryFlags?.has('crit_vs_boss')) ? 0.25 : 0);
  if (hitOpts.fromMinion) rawCrit=5*(1+(st.gear.minionCrit||0)/100);
  const isCrit = hitOpts.guaranteedCrit && !st.keystones.has('rt') && !st.keystones.has('precise_technique') ? true : hitOpts.fromMinion ? Math.random()*100<rawCrit : !periodic && (Math.random()*100 < critChance || (asc.calculatedRisk && Math.random()*100<critChance));
  if (cm.mark && st.gear.markCull) suppCullThresh=Math.max(.1,suppCullThresh);
  if (isCrit && st.masteryFlags.has('crit_cull')) suppCullThresh=Math.max(.1,suppCullThresh);
  const doubleChance = st.seqDoubleDmg + (st.gear.doubleDamage||0) + (attack && st.uniques.has('paradoxica') ? 50 : 0);
  if (isCrit && !proxy && !hitOpts.fromMinion) {
    ascCombat().timers.crit=ascCombat().time+4;
    if (st.gear.flaskCrit && Math.random()*100<st.gear.flaskCrit) {
      const key=Math.random()<.5?'hp':'mp';
      p.flasks[key]=Math.min(5,p.flasks[key]+1);
    }
    if (melee && st.gear.endMeleeCrit && Math.random()*100<st.gear.endMeleeCrit) gainCharge('end',1,st);
  }
  const triple=st.gear.tripleDamage && Math.random()*100<st.gear.tripleDamage;
  const doubleDmgMult=triple?3:hitOpts.exerted || (doubleChance>0 && Math.random()*100<doubleChance)?2:1;
  let hitMult = ((dmgMap && srcSk?.baseMin!=null) || supps.includes('volatility') ? 1 : 0.9 + Math.random()*0.2) * (isCrit && !st.elementalOverload && !st.perfectAgony ? critMulti : 1) * doubleDmgMult;
  if (sourceSkillId==='elemental_hit') {
    const a=e.ailments;
    hitMult*=1+.1*(Number(!!a?.isIgnited)+Number(!!a?.chillEffect)+Number(!!a?.shockEffect));
  }
  if (sourceSkillId==='hexblast' && e.curses?.some(c=>c.kind==='hex')) hitMult*=2;
  if (st.masteryFlags.has('low_more') && low) hitMult*=1.1;
  if (st.gear.axeMaster && low) hitMult*=1.3;
  if (periodic) hitMult = 1;
  if (sourceSkillId==='arc') hitMult *= 1+.15*(hitOpts.remainingChains||0);
  if (sourceSkillId==='ground_slam') {
    const distance = Math.hypot(e.x-hitOpts.originX,e.y-hitOpts.originY);
    if (distance<180) hitMult *= 1+evalLinear(.4,.49,hitOpts.skLvl||1)*(1-distance/180);
  }
  const leapStun = sourceSkillId==='leap_slam' && e.hp>=e.maxHp;
  if (hitOpts.brandedEnemyId!=null && e.id===hitOpts.brandedEnemyId) hitMult *= hitOpts.brandedMoreMult;
  const close=Math.hypot(e.x-p.x,e.y-p.y)<=240;
  if (asc.firstToStrikeLastToFall && e.hp>=e.maxHp) e.intimidated=true;
  const taunted=ascCombat().cry.taunts.get(e)>ascCombat().time;
  if ((e.intimidated || taunted || e.intimidatedUntil>ascCombat().time ||
      (close && st.rage>0 && st.masteryFlags.has('rage_intimidate'))) && attack) hitMult*=1.1;
  if (!periodic && hitOpts.isRuthless && st.masteryFlags.has('ruthless_intimidate')) e.intimidatedUntil=ascCombat().time+4;
  const projectileIncrease=projectile && !hitOpts.fromMinion ? 20*((st.masteryFlags.has('pierce_damage')?hitOpts.projectileSource?.piercedCount||0:0)
    +(st.masteryFlags.has('chain_damage')?hitOpts.projectileSource?.chainedCount||0:0)) : 0;
  if (!periodic && st.masteryFlags.has('five_poison') && e.ailments?.poisonStacks>=5) hitMult*=1.08;
  let takenIncrease=cm.mark?st.gear.markTaken||0:0;
  if (st.gear.totemTaken) for (const t of runtime.totems)
    if (t.hp>0 && Math.hypot(e.x-t.x,e.y-t.y)<=120) takenIncrease+=st.gear.totemTaken;
  if (st.gear.brandTaken) for (const b of runtime.brands)
    if (b.attachedEnemyId!=null && b.attachedEnemyId===e.id) takenIncrease+=st.gear.brandTaken;
  if (takenIncrease) hitMult*=1+takenIncrease/100;
  const targetIncrease=projectileIncrease+(e.hp<=e.maxHp*.5?st.gear.lowHit||0:0)+(attack && e.hp<=e.maxHp*.5?st.gear.clawLow||0:0)+(cm.mark?st.gear.markedDamage||0:0)+(e.ailments?.isIgnited?st.gear.igniteHit||0:0)
    +(e.isBoss || e.isLeagueBoss || e.rarity==='rare' || e.rarity==='unique'?st.gear.rareHit||0:0);
  if (!periodic && targetIncrease) hitMult*=1+targetIncrease/(100+st.dmgPct);
  if (taunted && st.gear.cryTaken) hitMult*=1+st.gear.cryTaken/100;
  if (asc.baneOfLegends && (e.isBoss||e.isLeagueBoss||e.rogueExile)) hitMult*=1.2;
  if (asc.worthyFoe && e.tauntedUntil>ascCombat().time) hitMult*=1.15;
  if (asc.impact && melee) hitMult*=1+.15*Math.max(0,1-Math.hypot(e.x-p.x,e.y-p.y)/240);
  if (ascCombat().devices.length) hitMult*=1+mineAura(e,st);
  if (asc.bombSpecialist && srcSk?.tags.includes('AoE') && Math.random()<.3) hitMult*=1.5;
  if (asc.warOfAttrition && isElite(e)) hitMult*=1+Math.min(1,Math.floor(e.presence||0)/100);
  if (asc.sanctuary && ground && !st.fungalGround) hitMult*=1+.15*(1+(st.gear.groundEffect||0)/100);
  if (e.rogueExile?.exileId==='augustina' && Math.random()<0.2) return;
  if (e.rogueExile?.exileId === 'augustina') hitMult *= 0.75;
  if (e.shrineBuffId === 'shrine_divine') hitMult *= 0.25;
  else if (e.shrineBuffId === 'shrine_impenetrable') hitMult *= 0.60;
  else if (e.shrineBuffId === 'shrine_massive') hitMult *= (1 / 1.40);
  if (e.outlawDrMult && e.outlawDrMult < 1) hitMult *= e.outlawDrMult;
  hitMult *= taken(e,st.uniques.has('yoke'));
  if (st.perfectAgony) hitMult *= 0.7;
  let elemPen=hitOpts.device==='mine'?st.gear.minePen||0:0, firePen=0, coldPen=0, lightPen=0, variance=1;
  for (const g of suppDefs) {
    hitMult *= g.hitMultiplier ?? 1;
    if (periodic) continue;
    firePen+=g.firePen||0;
    coldPen+=g.coldPen||0;
    lightPen+=g.lightPen||0;
    elemPen+=g.elemPen||0;
    if (g.trinitySupport && highResonance(p)) elemPen+=g.trinitySupport.elemPenAtHigh;
    if (g.moreDmgVsBleeding && e.ailments?.bleedStacks) hitMult*=g.moreDmgVsBleeding;
    if (g.moreHitPerPoison) hitMult*=1+Math.min(g.moreHitPerPoison.maxStacks,e.ailments?.poisonStacks||0)*g.moreHitPerPoison.pctPerStack/100;
    if (g.critVsBlindedPct && e.blindT>0) hitMult*=1+g.critVsBlindedPct/100;
    if (g.moreDmgPerRemainingChain) hitMult*=1+(hitOpts.remainingChains??hitOpts.projectileSource?.chains??g.extraChains)*g.moreDmgPerRemainingChain/100;
    if (g.minDmgMult) {
      variance=g.minDmgMult+Math.random()*(g.maxDmgMult-g.minDmgMult);
      hitMult*=variance;
    }
    if (g.cullMultiDebuffMoreDmg) {
      if (e.isPinnacleBoss) suppCullThresh=0.12;
      const count=new Set(e.ailments?.instances?.filter(i=>i.type!=='decay').map(i=>i.type)).size+(e.curses?.length||0);
      if (count>=g.cullMultiDebuffMoreDmg.minDebuffs) hitMult*=g.cullMultiDebuffMoreDmg.mult;
    }
  }

  if (e.rogueExile?.isBodyguard) hitMult *= 0.65;
  if (!proxy && isSpellHit && (st.seqArcaneSurge || 0) > 0) p.arcaneSurgeT = 4.0;


  if (projectile && asc.farShot) {
    const distance = hitOpts.distance ?? Math.hypot(e.x-(hitOpts.originX ?? p.x),e.y-(hitOpts.originY ?? p.y));
    hitMult *= 1 + Math.min(1,distance/450)*0.30;
  }
  if (e.ailments?.isIgnited && st.masteryFlags?.has('fire_vs_burn')) hitMult *= 1.25;
  if (e.ailments?.chillEffect > 0 && st.masteryFlags?.has('cold_vs_chill')) hitMult *= 1.20;
  if (e.ailments?.chillEffect > 0 && moreDmgVsChilled > 1) hitMult *= moreDmgVsChilled;
  if (st.masteryFlags?.has('elem_per_ail')) {
    const elemAilCnt = elementalCount(e.ailments);
    if (elemAilCnt > 0) hitMult *= (1 + elemAilCnt * 0.10);
  }
  if (attack && st.uniques.has('ryslatha')) hitMult *= Math.random() < 0.50 ? 1.30 : 0.80;
  if (bow && st.uniques.has('drillneck') && (st.seqProjPierce > 0 || suppDefs.some(g=>g.extraPierce))) hitMult *= 1.15;
  // Raw hits without a skill breakdown have not received the global penalty yet.
  if (!dmgMap && st.uniques.has('quill')) hitMult *= 0.70;

  if (e.mods?.some(m=>m.id==='overcharged')) hitMult *= 0.85;
  if (executeThreshold > 0 && !e.isDummy && !e.mods?.some(m=>m.id==='executioner') && e.maxHp > 0 && e.hp < e.maxHp * executeThreshold) hitMult *= executeMoreDmg;
  if (!proxy && grantsWindBurst) p.windBurstT = 3.0;
  if (!proxy && grantsCombatRush) p.combatRushT = 4.0;

  // Point Blank Keystone
  if (projectile && attack && st.keystones.has('point_blank')) {
    const dist = Math.hypot(e.x - (hitOpts.originX ?? p.x), e.y - (hitOpts.originY ?? p.y));
    hitMult *= 1.3-.6*Math.min(1,Math.max(0,((hitOpts.distance??dist)-90)/510));
  }
  // Support Distance Scaling (Point Blank / Close Combat)
  if (distScale) {
    const ox = hitOpts.originX ?? p.x;
    const oy = hitOpts.originY ?? p.y;
    const d = Math.hypot(e.x - ox, e.y - oy);
    const cDist = distScale.closeDist ?? 120;
    const fDist = distScale.farDist ?? 420;
    const t = Math.max(0, Math.min(1, (d - cDist) / Math.max(1, fDist - cDist)));
    hitMult *= distScale.closeMult + (distScale.farMult - distScale.closeMult) * t;
  }

  let dmg = 0;
  const pridePhysMult = st.pridePct && !e.isDummy && !e.inStasis && e.prideTime > 0
    ? 1 + st.pridePct / 100 * (1 + Math.min(1, e.prideTime / 4))
    : 1;
  const maimPhysMult = (e.maimT || 0) > 0 ? 1.15 : 1.0;
  if (hitOpts.fromMinion) {
    hitMult=isCrit?1.3+(st.gear.minionMulti||0)/100:1;
    if (st.gear.minionDouble && Math.random()*100<st.gear.minionDouble) hitMult*=2;
  }
  const armored = !!e.mods?.some(m=>m.id==='armored');
  const ignore=hitOpts.fromMinion?st.gear.minionIgnore:st.gear.ignoreArmour;
  const armorMult = (armored && !(ignore && Math.random()*100<ignore) ? .6 : 1)+cm.physDrDelta/100;
  const chaosMult = ((e.mods?.some(m=>m.id==='toxic') ? 0.65 : 1) + (periodic||hitOpts.fromMinion?0:st.gear.chaosPen||0)/100 + (e.ailments?.poisonStacks?st.gear.poisonRes||0:0)/100 + fungalPen + cm.chaosResDelta/100 + (asc.voidBeacon && close ? .2 : 0)) * witherMultiplier(e,st);
  const exposure = fungalPen+(asc.inevitableJudgement && !isCrit ? .1 : 0);
  const invertElem = !!(st.masteryFlags?.has('elem_invert') && Math.random() < 0.15);
  let components = dmgMap ?? { [elem==='poison' ? 'chaos' : elem]:rawDmg };
  if (asc.marshalOfDivinity && !periodic && attack && (!proxy || components.phys>0)) {
    const gain=hallowingFlame(e,st,proxy,melee && !hitOpts.projectile);
    if (gain) {
      const base=components[AILMENT_BASE]||components;
      components={...components,fire:(components.fire||0)+components.phys*gain,
        [AILMENT_BASE]:{...base,fire:(base.fire||0)+(base.phys||0)*gain}};
    }
  }
  if (asc.masterOfMetal && !periodic) {
    const count=impaleCount(e,ascCombat().time);
    if (count) {
      const added=count*(6+Math.floor(Math.random()*7));
      const base=components[AILMENT_BASE]||components;
      components={...components,phys:(components.phys||0)+added,
        [AILMENT_BASE]:{...base,phys:(base.phys||0)+added}};
    }
  }
  if (attack && !periodic && cm.flatPhysAdded) {
    const base = components[AILMENT_BASE] || components;
    components = {...components,phys:(components.phys||0)+cm.flatPhysAdded,
      [AILMENT_BASE]:{...base,phys:(base.phys||0)+cm.flatPhysAdded}};
  }
  // Secondary hits and on-kill bursts can bypass the skill conversion pipeline.
  const toChaos = st.uniques.has('original_sin');
  const noElements = st.uniques.has('starforge') || st.uniques.has('cold_iron');
  const onlyElements = st.uniques.has('voidforge');
  const noPhys = onlyElements || (attack && st.uniques.has('dyadian'));
  if (toChaos || noElements || noPhys) {
    const restrict = map => {
      const out = { ...map };
      if (toChaos) out.chaos = (out.chaos || 0) + (out.fire || 0) + (out.cold || 0) + (out.light || 0);
      if (noElements || toChaos) out.fire = out.cold = out.light = 0;
      if (onlyElements) out.chaos = 0;
      if (noPhys) out.phys = 0;
      return out;
    };
    components = restrict(components);
    if (components[AILMENT_BASE]) components[AILMENT_BASE] = restrict(components[AILMENT_BASE]);
    if (!ELEM_LIST.some(k=>components[k]>0)) return;
  }
  if (components.cold && st.uniques.has('heatshiver')) {
    const gain = e.ailments?.isFrozen ? 0.30 : e.ailments?.chillEffect > 0 ? 0.15 : 0;
    if (gain) {
      const base = components[AILMENT_BASE] || components;
      components = { ...components, fire:(components.fire || 0) + components.cold*gain,
        [AILMENT_BASE]:{ ...base, fire:(base.fire || 0) + (base.cold || 0)*gain } };
    }
  }
  // Final restrictions also apply to on-hit additions from curses and uniques.
  if (sourceSkillId==='elemental_hit' || sourceSkillId==='explosive_arrow') {
    const only=sourceSkillId==='explosive_arrow' ? 'fire' : elem;
    components={ [only]:components[only]||0, [AILMENT_BASE]:{[only]:(components[AILMENT_BASE]||components)[only]||0} };
  }
  let impaleBase=0;
  const hit:Record<string,number> = {};
  {
    const modElemRes = !!e.mods?.some(m=>m.id==='elem_resistant') && !invertElem;
    const modStorm   = !!e.mods?.some(m=>m.id==='storm_strider') && !invertElem;
    if (e.expMods && e.expMods.length && isCrit) {
      for (const em of e.expMods) {
        if (em.danger?.critDr) hitMult *= (1 - em.danger.critDr * 0.55);
      }
    }
    let preMitSum = 0;
    for (const k of ELEM_LIST) {
      const comp = components[k] || 0;
      if (comp <= 0) continue;
      preMitSum += comp;
      let cDmg = comp * hitMult * curseTaken(e,cm,k,periodic,projectile);
      if (k==='chaos' && e.es>0 && st.masteryFlags.has('chaos_shield')) cDmg*=1.1;
      if (k === 'phys') cDmg *= pridePhysMult * maimPhysMult;
      if (k === 'phys') { impaleBase=cDmg; cDmg *= armorMult; }
      if (k === 'fire' || k === 'cold' || k === 'light') {
        const penetration=hitOpts.fromMinion?(e.curses?.length?st.gear.minionPen||0:0):elemPen+(attack?(st.gear.weaponPen||0)+(st.gear.attackPen||0)+(st.gear[{cold:'attackColdPen',fire:'attackFirePen',light:'attackLightPen'}[k]]||0):0)+(st.gear?.[k+'Pen']||0)+(k==='fire' ? firePen : k==='cold' ? coldPen : lightPen);
        if (e.ailments?.shockEffect || e.ailments?.isFrozen) cDmg*=1+(st.gear.shockedTaken||0)/100;
        if (k==='cold' && e.ailments?.bonechill) cDmg*=1+Math.min(0.30,e.ailments.chillEffect);
        if (asc.auguryOfPenitence && close) cDmg*=1.16;
        if (asc.heartOfDestruction && ascCombat().timers.convergence>ascCombat().time) cDmg*=1.3;
        if (k==='cold' && st.keystones.has('bitter_frost')) cDmg*=1+(e.ailments?.chillEffect||0);
        const extraExposure = (k==='cold' && asc.voidBeacon && close ? .2 : 0)
          + exposureReduction(e,k);
        if (periodic && k==='fire') cDmg*=fireDotResistanceMultiplier(e,st,cm.fireResDelta);
        else if (!(asc.inevitableJudgement && isCrit)) cDmg *= extraExposure+penetration/100+(modElemRes ? 0.60 : 1)+cm[k+'ResDelta']/100+exposure+(e.ailments?.scorchEffect||0)+(k==='fire' ? e.ailments?.combustion||0 : 0);
        if (overload) cDmg *= 1.4;
        if (st.gear.unbound) cDmg*=2;
        if (taming) cDmg *= 1+taming/(100+st.dmgPct+st[k+'DmgPct']+(isSpellHit ? st.spellIncrease : 0));
      }
      if (k === 'light' && modStorm) cDmg *= 0.65;
      if (k==='chaos' && sourceSkillId==='hexblast') {
        cDmg*=Math.max(...(['fire','cold','light'] as const).map(el=>{
          let mult=(modElemRes ? .6 : 1)+cm[el+'ResDelta']/100+exposureReduction(e,el)+exposure+(e.ailments?.scorchEffect||0);
          if (el==='fire') mult+=e.ailments?.combustion||0;
          if (el==='light' && modStorm) mult*=.65;
          if (!invertElem) for (const mod of e.expMods||[]) if (mod.danger?.drElem===el) mult*=1-(mod.danger.drPct||.8);
          return mult;
        }))*witherMultiplier(e,st);
      } else if (k === 'chaos') cDmg *= chaosMult * (st.uniques.has('original_sin') ? 1.15 : 1);
      if ((k === 'fire' || k === 'cold' || k === 'light') && (st.seqElemPen || 0) > 0) cDmg *= (1 + st.seqElemPen / 100);
      if (e.expMods && e.expMods.length) {
        for (const em of e.expMods) {
          const skipExpElem = invertElem && (k === 'fire' || k === 'cold' || k === 'light');
          if (!skipExpElem && em.danger?.drElem === k) cDmg *= (1 - (em.danger.drPct || 0.80));
        }
      }
      hit[k] = cDmg;
      dmg += cDmg;
    }
    if (e.expMods && e.expMods.length && preMitSum > 0) dmg = Math.max(1, dmg);
  }

  const leechDamage=dmg*deliriumMitigation(e);
  if (!periodic) dmg+=resolveImpales(e,impaleBase,attack,st,ascCombat(),()=>nearbyTargets(e,120),armorMult);
  dmg *= deliriumMitigation(e);
  if (periodic) {
    if (e.inStasis) return damageLegionShell(e,dmg);
    if (e.isDummy) recordDummyDamage(dmg);
    else {
      e.hp -= dmg;
      if (e.hp<=0) killEnemy(e,batch,{...hitOpts,isDot:true});
    }
    return;
  }
  // Minions own their hits. They cannot trigger the player's on-hit effects.
  if (hitOpts.fromMinion) {
    if (e.inStasis) return damageLegionShell(e,dmg,isCrit);
    if (e.isDummy) { recordDummyDamage(dmg); return; }
    if (asc.boneBarrier) handleLeech(st,leechDamage*.01);
    const ph=runtime.phantasms?.find(ph=>ph.id===hitOpts.projectileSource?.phantasmId);
    if (ph && ph.hp<ph.maxHp && st.gear.minionLeech)
      ph.leech.push(Math.min(5,leechDamage*st.gear.minionLeech/(2*ph.maxHp)));
    if (e.curse) e.curse.stored+=dmg*.15;
    const absorbed=Math.min(e.es||0,dmg);
    if (absorbed) e.es-=absorbed;
    e.hp-=dmg-absorbed;
    e.hitFlash=.1;
    spawnFloater(e.x,e.y-20,Math.round(dmg),'#e9d5ff',isCrit);
    if (e.hp<=0) killEnemy(e,batch,hitOpts);
    return;
  }
  if (!periodic && dmg>0) {
    if (!proxy && !hitOpts.fromMinion) {
      const clock=ascCombat();
      clock.timers.dealtHit=clock.time+4;
      if (attack && st.gear.flaskManaHit && clock.timers.mpFlask>clock.time)
        p.mp=Math.min(st.effectiveMaxMp,p.mp+st.gear.flaskManaHit);
      if (st.masteryFlags.has('flask_hit') && !(clock.timers.flaskHit>clock.time)) {
        p.flasks.hp=Math.min(5,p.flasks.hp+1);
        clock.timers.flaskHit=clock.time+1;
      }
    }
    const pr = hitOpts.projectileSource;
    const debuff = hitOpts.debuff ?? pr?.debuff;
    if (debuff) applySkillDebuff(e,sourceSkillId,'chaos',debuff.dps,debuff.duration,pr?.proxyHit);
    if (pr?.wallBurn) applySkillDebuff(e,'flame_wall','fire',pr.wallBurn.secondary,pr.wallBurn.duration);
    if (sourceSkillId==='soulrend') esSupportLeech+=4;
  }
  if (!proxy && isCrit && st.elementalOverload && sourceSkillId) {
    (p.eoSkills ??= {})[sourceSkillId] = p.eoTimer = 8;
  }
  if (!proxy && !e.isDummy && !e.inStasis && (p.chargeGenCd || 0) <= 0) {
    const pCritChance = (st.powerOnCrit || 0) + (supps.includes('pcoc') ? 40 : 0);
    const eHitChance = (asc.unflinching ? 0 : st.endOnHit || 0) + (supps.includes('ecom') ? 28 : 0);
    if (isCrit && pCritChance > 0 && Math.random() < Math.min(0.95, pCritChance / 100)) {
      gainCharge('power', 1, st);
      p.chargeGenCd = 0.20;
    } else if ((st.frenzyOnHit || 0) > 0 && Math.random() < Math.min(0.95, st.frenzyOnHit / 100)) {
      gainCharge('frenzy', 1, st);
      p.chargeGenCd = 0.25;
    } else if (eHitChance > 0 && Math.random() < Math.min(0.95, eHitChance / 100)) {
      gainCharge('end', 1, st);
      p.chargeGenCd = 0.25;
    }
  }

  // Snapshot pre-existing ailments so a single hit cannot simultaneously apply & detonate its own combo
  const wasChilled = e.ailments?.chillEffect > 0;
  const wasIgnited = e.ailments?.isIgnited;
  const wasShocked = e.ailments?.shockEffect > 0;
  const wasPoisoned = e.ailments?.poisonStacks > 0;

  const hasPhys  = dmgMap ? (dmgMap.phys  || 0) > 0 : elem === 'phys';
  const hasFire  = dmgMap ? (dmgMap.fire  || 0) > 0 : elem === 'fire';
  const hasCold  = dmgMap ? (dmgMap.cold  || 0) > 0 : elem === 'cold';
  const hasLight = dmgMap ? (dmgMap.light || 0) > 0 : elem === 'light';
  const hasChaos = dmgMap ? (dmgMap.chaos || 0) > 0 : (elem === 'chaos' || elem === 'poison');

  // Apply Ailments (Brutality & Elemental Focus cannot inflict Elemental ailments)
  const buffDuration = (1 + (st.skillDurationPct || 0) / 100) * (supps.includes('less_duration') ? 0.65 : 1) * (supps.includes('more_duration') ? 1.45 : 1);
  const retaliation=srcSk?.tags.includes('Retaliation');
  const stats = retaliation || (attack && st.gear.bluntChill) || hitOpts.shockRing || hitOpts.supportProc || e.curses?.length || srcSk?.ailmentStats
    ? { ...st } : st;
  const base = variance===1 ? components[AILMENT_BASE] || components : scaleDmgMap(components[AILMENT_BASE] || components,variance);
  const baseTotal = ELEM_LIST.reduce((sum,k)=>sum+(base[k]||0),0);
  // Secondary skills inherit the original converted base, never the scaled hit.
  const secondary = (type:string, factor:number) => ({
    [type]:rawDmg*factor, [AILMENT_BASE]:{[type]:baseTotal*factor}
  });
  if (srcSk?.ailmentStats) for (const [k,v] of Object.entries<number>(srcSk.ailmentStats)) stats[k] = (stats[k]||0)+v;
  if (sourceSkillId==='mana_siphon' || hitOpts.shockRing) stats.siphonShock = true;
  if (hitOpts.shockRing) stats.shockChance=100;
  if (sourceSkillId==='hexblast') stats.allDamageCanIgnite=stats.allDamageCanFreeze=stats.allDamageCanShock=true;
  if (hitOpts.projectileSource?.isFreezingPulse) {
    const pr = hitOpts.projectileSource;
    stats.freezeChance -= 25*Math.min(1,4*pr.distTraveled/pr.maxDist);
  }
  if (e.curses?.length) {
    stats.igniteChance = (stats.igniteChance||0)+cm.igniteChanceAdd;
    stats.freezeChance = (stats.freezeChance||0)+cm.freezeChanceAdd;
    stats.shockChance = (stats.shockChance||0)+cm.shockChanceAdd;
    if (attack) stats.bleedChance = (stats.bleedChance||0)+cm.bleedChanceAdd;
  }
  if (retaliation) {
    stats.ailmentDuration=(stats.ailmentDuration||0)+(st.gear.retAilment||0);
    stats.ailmentDamage=(stats.ailmentDamage||0)+(st.gear.retDamage||0);
    if (st.gear.retDebilitate) e.debilitatedT=Math.max(e.debilitatedT||0,st.gear.retDebilitate);
    if (st.gear.retRage) {
      p.rage=Math.min(st.maxRage,(p.rage||0)+st.gear.retRage);
      p.rageDecayDelay=2+(st.gear.rageDelay||0);
    }
  }
  if (attack && st.gear.bluntChill) stats.allDamageCanChill=true;
  if (hitOpts.supportProc==='fissure') stats.igniteChance=(stats.igniteChance||0)+40;
  if (hitOpts.supportProc==='crystalfall') stats.guaranteedChill=true;
  const level = srcSk && suppDefs.some(g=>g.lifeOnHitBase || g.decay) ? effectiveSkillLevel(sourceSkillId,st,supps) : 1;
  const priorBleeds=attack && !periodic && e.ailments?.bleedStacks && !e.ailments.crimsonDance
    ? e.ailments.instances.filter(i=>i.type==='bleed' && !i.aggravated) : null;
  if (!periodic && !e.inStasis && dmg>0) {
    supportHit(suppDefs,e,hit,dmg,level,proxy,hitOpts,st.gear,st.lifeRecovery);
    if (attack && st.gear.attackBlind && Math.random()*100<st.gear.attackBlind)
      e.blindT=Math.max(e.blindT||0,4*(1+(st.gear.blindDuration||0)/100));
    if (attack && st.gear.attackIntimidate && Math.random()*100<st.gear.attackIntimidate) e.intimidatedUntil=ascCombat().time+4;
    if (attack && isCrit && st.gear.criticalMaim && Math.random()*100<st.gear.criticalMaim) e.maimT=4;
    if (attack && !proxy && st.lifeRecovery && st.gear.attackHealChance && Math.random()*100<st.gear.attackHealChance) p.hp=Math.min(p.maxHp,p.hp+200);
    if ((isCrit && st.gear.staffKnock) || (projectile && isCrit && st.masteryFlags.has('projectile_knock')) || (st.gear.knockChance && Math.random()*100<st.gear.knockChance))
      impulse(e,hitOpts.originX??p.x,hitOpts.originY??p.y,32*(1+(st.gear.knockbackDist||0)/100));
  }
  const added = srcSk?.type==='rf' ? [] : applyHitAilments({ enemy:e, stats, base, hit,projectileIncrease, impales:st.masteryFlags.has('impale_bleed')?impaleCount(e,ascCombat().time):0,
    supports:suppDefs, skillLevel:level, crueltyPct:p.crueltyPct, isCrit, isAttack:attack, isSpell:isSpellHit, critMultiplier:critMulti, overload });
  if (!proxy && added.length) {
    if (added.some(i=>i.type==='shock')) ascCombat().timers.shockedEnemy=ascCombat().time+4;
    if (!wasIgnited && st.gear.igniteHeal && st.lifeRecovery && added.some(i=>i.type==='ignite'))
      p.hp=Math.min(p.maxHp,p.hp+st.fullLife*st.gear.igniteHeal/100);
  }
  if (!proxy && asc.avatarOfTheWilds && added.length) gainUnboundFury(added);
  if (cm.splitCount && !hitOpts.cannotSplit) splitProjectile(hitOpts.projectileSource,e,cm.splitCount);
  if (cm.hasAlchemistMark && !periodic) alchemistGround(e,added);
  if (prolifRadius && !e.isDummy && !e.inStasis && added.length) {
    const pRad = prolifRadius;
    const elemental = added.filter(i=>i.type!=='poison' && i.type!=='bleed' && i.type!=='decay');
    if (elemental.length) for (const o of findEnemiesNear(e.x,e.y,pRad,Infinity)) {
      if (o!==e && !o.dead && !o.inStasis) spread(o,elemental);
    }
    if ((p.prolifFxCd || 0) <= 0) {
      p.prolifFxCd = 0.25;
      runtime.effects.push({ type:'nova', x:e.x, y:e.y, r:pRad, life:0.22, maxLife:0.22, color:'#a855f7' });
    }
  }

  // Maim on Hit
  if (maimChance > 0 && !e.isDummy && !e.inStasis && Math.random() < maimChance) {
    e.maimT = Math.max(e.maimT || 0, 4.0 * buffDuration);
  }

  // On-hit Support Buffs: Fortify, Rage, Elusive (Nightblade)
  const unique=e.isBoss||e.isLeagueBoss||e.rogueExile;
  function fortify() {
    const gain=4*(1+((st.gear.fortifyGain||0)+(unique?st.gear.uniqueFortify||0:0))/100);
    p.fortifyStacks=Math.min(st.maxFortify,(p.fortifyStacks||0)+Math.round(gain));
    p.fortifyT=5*buffDuration*(1+(st.gear.fortifyDuration||0)/100);
  }
  const fortifying=!proxy && ((retaliation && melee && st.gear.retFortify) || grantsFortify || (melee && !hitOpts.projectile && st.masteryFlags.has('melee_fortify')));
  if (fortifying) fortify();
  if (!proxy && unique && st.gear.frenzyUnique && Math.random()*100<st.gear.frenzyUnique) gainCharge('frenzy',1,st);
  if (!proxy && (grantsRage || sourceSkillId==='cleave') && (p.rageGenCd || 0) <= 0) {
    p.rage = Math.min(st.maxRage, (p.rage || 0) + 3);
    p.rageGenCd = 0.4;
    p.rageDecayDelay = 2+(st.gear.rageDelay||0);
  }
  if (!proxy && grantsElusive && isCrit) {
    p.elusiveEffect = 100;
    p.elusiveT = 5.0;
  }

  // Zealotry Consecrated Ground Proc on Spell Hit vs Rare or Boss (3s ICD)
  if (!proxy && st.activeAuras.has('zealotry') && isSpellHit && !e.isDummy && !e.inStasis && (e.rarity === 'rare' || e.isBoss || e.isLeagueBoss) && (runtime.zealotryGroundCd || 0) <= 0) {
    const procChance = (e.isBoss || e.isLeagueBoss) ? 0.25 : 0.10;
    if (Math.random() < procChance) {
      runtime.zealotryGroundCd = 3.0;
      const zDur = 4.0 * buffDuration;
      const zRad = Math.round(90 * st.auraCosts.zealotry.multiplier * (1 + (st.aoe || 0) / 100));
      if (!Array.isArray(runtime.consecratedZones)) runtime.consecratedZones = [];
      runtime.consecratedZones.push({ x: e.x, y: e.y, r: zRad, t: zDur, maxT: zDur });
    }
  }

  if (!periodic && !hitOpts.fromMinion && !e.inStasis && dmg>0) exposeOnHit(e,hit,st);
  if (!proxy && state.ascendancyId && !e.inStasis) onAscendancyHit(e,isCrit,isSpellHit);

  if (sourceSkillId==='bursting_toad') addWither(e,2);
  if (srcSk && !periodic && !proxy && !hitOpts.fromMinion && !hitOpts.curseBlast &&
      !srcSk.tags.some(tag=>['Trap','Mine','Minion','Totem','Curse'].includes(tag))) {
    triggerHitCurses(e,st);
    if (e.dead) return;
  }

  // Start the dummy session before a first-hit proc increments its counter.
  if (e.isDummy) recordDummyDamage(dmg);

  // CAST ON CRIT TRIGGER (Zero infinite recursion: !isTriggered)
  if (isCrit && !isTriggered && sourceSkillId && supps.includes('coc')) {
    triggerCastOnCrit(sourceSkillId, e, st.cdrMult);
  }

  // Unique Item On-Hit / On-Crit Triggers
  function proc(id:string, cooldown:number, chance=1) {
    if (isTriggered || !st.uniques.has(id)) return false;
    const deadlines = p.uniqueCooldowns ??= {};
    if (simulation.time < (deadlines[id] || 0) || (chance < 1 && Math.random() >= chance)) return false;
    deadlines[id] = simulation.time + cooldown / st.cdrMult;
    return true;
  }
  if (melee && isCrit && proc('cospri',0.25)) {
    castCritSpell(SKILLS.ice_nova, e, true);
  }
  if (attack && isCrit && proc('the_saviour',0.20)) {
    const sa = Math.atan2(e.y - runtime.player.y, e.x - runtime.player.x);
    runtime.projectiles.push({ x:runtime.player.x, y:runtime.player.y, vx:Math.cos(sa)*620, vy:Math.sin(sa)*620, dmg:rawDmg*0.40, dmgMap:secondary('phys',0.40), elem:'phys', supps:[], isTriggered:true, color:'#fde047', life:0.75, hitSet:new Set() });
  }
  if (melee && proc('mjolner',0.25,0.30)) {
    castSkill('arc', e.x, e.y, true, { x: runtime.player.x, y: runtime.player.y }, 1, {grantedByUnique:true});
  }
  if (melee && proc('ngamahu',0.15,0.20)) {
    for (let k=0; k<3; k++) {
      const a = Math.random()*Math.PI*2;
      runtime.projectiles.push({ x:e.x, y:e.y, vx:Math.cos(a)*480, vy:Math.sin(a)*480, dmg:rawDmg*0.45, dmgMap:secondary('fire',0.45), elem:'fire', supps:[], isTriggered:true, color:'#f97316', life:0.55, hitSet:new Set([e.id]) });
    }
  }
  if (bow && proc('voidfletcher',0.25,0.25)) {
    const rad = Math.round(105 * (1 + (st.aoe || 0) / 100));
    const voidDmg = rawDmg * 0.45;
    runtime.effects.push({ type:'nova', x:e.x, y:e.y, r:rad, life:0.28, maxLife:0.28, color:'#a855f7' });
    hitEnemiesInRadius(e.x, e.y, rad, voidDmg, 'cold', [], null, false, true, {
      cold: voidDmg * 0.5, chaos: voidDmg * 0.5,
      [AILMENT_BASE]: { cold: baseTotal * 0.225, chaos: baseTotal * 0.225 }
    });
  }

  // PoE2 Cross-Skill Combos (requires pre-existing ailment from an earlier hit)
  if (canCombo && wasChilled && (hasPhys || hasCold)) {
    if (showCombo(e.x,e.y,false)) {
      spawnFloater(e.x, e.y - 34, '\uE10C SHATTER!', '#7dd3fc', true);
      runtime.effects.push({ type:'nova', x:e.x, y:e.y, r:130, life:0.25, maxLife:0.25, color:'#7dd3fc' });
    }
    hitEnemiesInRadius(e.x, e.y, 130, rawDmg*0.9, 'cold', [], null, false, true, secondary('cold',0.9),{fromTotemId:hitOpts.fromTotemId});
    audio.playShatter();
    if (!proxy) ascCombat().timers.shattered=ascCombat().time+4;
    const shFrenzy = (st.frenzyOnShatter || 0) + (supps.includes('fcos') ? 55 : 0);
    if (!proxy && shFrenzy > 0 && Math.random() < Math.min(1, shFrenzy / 100)) gainCharge('frenzy', 1, st);
  }
  if (canCombo && wasShocked && (hasLight || isCrit)) {
    const show = showCombo(e.x,e.y,true);
    if (show) spawnFloater(e.x, e.y - 34, '\uE102 OVERLOAD!', '#fde047', true);
    findEnemiesNear(e.x, e.y, 195, 3).forEach(n => {
      if (n !== e) {
        if (show) runtime.effects.push({ type:'beam', x1:e.x, y1:e.y, x2:n.x, y2:n.y, life:0.18, maxLife:0.18, color:'#fde047' });
        n.hp -= rawDmg * 0.75 * taken(n,st.uniques.has('yoke')) * (n.rogueExile?.isBodyguard ? 0.65 : 1);
        if (n.curse) n.curse.stored += rawDmg*0.75*0.15;
        if (proxy && n.hp<=0) killEnemy(n,undefined,hitOpts);
      }
    });
    audio.playLightning();
  }
  if (canCombo && (hasChaos || hasFire) && wasPoisoned) {
    spawnFloater(e.x, e.y - 34, '\uE109 PLAGUE BURST!', '#4ade80', true);
    runtime.effects.push({ type:'nova', x:e.x, y:e.y, r:120, life:0.25, maxLife:0.25, color:'#4ade80' });
    hitEnemiesInRadius(e.x, e.y, 120, rawDmg*0.85, 'poison', [], null, false, true, secondary('chaos',0.85),{fromTotemId:hitOpts.fromTotemId});
    audio.playSlam();
  }

  if (isCrit) audio.playCrit();

  if (e.isDummy) {
    if (e.curse) e.curse.stored += dmg*0.15;
    const dProp = runtime.props.find(pr => pr.type === 'dummy');
    if (dProp) dProp.hitShake = 0.18;
    spawnFloater(e.x + (Math.random()-0.5)*20, e.y - 26, Math.round(dmg), isCrit ? '#facc15' : '#ffffff', isCrit);
    return;
  }

  if (e.inStasis) return damageLegionShell(e,dmg,isCrit);

  // Brutal Shrine or Ruthless Blow knockback & stun on direct hits
  if (!isTriggered && !e.isDummy && !e.inStasis && ((st.shrineKnockback || 0) > 0 && !e.isBoss && !e.isLeagueBoss || hitOpts.isRuthless || leapStun)) {
    const kDist = Math.hypot(e.x - p.x, e.y - p.y) || 1;
    const push = leapStun ? 32 : hitOpts.isRuthless ? (e.isBoss || e.isLeagueBoss ? 14 : 36) : 16 * st.shrineKnockback;
    const kx = e.x + ((e.x - p.x) / kDist) * push;
    const ky = e.y + ((e.y - p.y) / kDist) * push;
    if (isWalkable(kx, e.y)) e.x = kx;
    if (isWalkable(e.x, ky)) e.y = ky;
    if (leapStun) {
      e.stunT = Math.max(e.stunT||0,.35*evalLinear(1.2,1.39,hitOpts.skLvl||1));
    } else if (hitOpts.isRuthless) {
      e.stunT = Math.max(e.stunT || 0, e.isBoss || e.isLeagueBoss ? 0.25 : 0.65);
      e.atkCd = Math.max(e.atkCd || 0, 0.85);
    } else {
      e.atkCd = Math.max(e.atkCd || 0, 0.22 * st.shrineKnockback);
    }
  }

  if (e.curse) e.curse.stored += dmg*0.15;
  // Energy Shield absorbs damage first
  if (e.es > 0) {
    const abs = Math.min(e.es, dmg); e.es -= abs; dmg -= abs;
  }
  const remHp = Math.max(0, e.hp);
  e.hp -= dmg; e.hitFlash = 0.10;
  let culled = false;
  const execute = asc.headsman ? .2 : isCrit && (asc.knifeInTheBack || asc.forTheJugular) ? .1 : 0;
  const cullThresh = Math.max(e.bloodCurse>0 ? 0.15 : 0,execute,suppCullThresh, (st.seqCull12 || 0) / 100);
  if (cullThresh > 0 && e.hp > 0 && e.hp <= e.maxHp * cullThresh) {
    e.hp = 0;
    culled = true;
    if (e.rarity === 'rare' || e.isBoss || e.isLeagueBoss) {
      spawnFloater(e.x, e.y - 36, '\uE109 CULLED!', '#fb923c', true);
    }
  }
  e._lastOverkill = (!isTriggered && !culled && !!sourceSkillId && e.hp <= 0) ? Math.max(0, dmg - remHp) : 0;

  // Life Leech (Instant with Vaal Pact or Atziri's Acuity)
  const markLeech = attack && !periodic ? cm.leechPct : 0;
  if (!proxy && attack && st.gear.manaOnHit) p.mp=Math.min(st.effectiveMaxMp,p.mp+st.gear.manaOnHit);
  if (!proxy && !periodic && cm.mark) {
    if (st.gear.markedFrenzy && Math.random()*100<st.gear.markedFrenzy) gainCharge('frenzy',1,st);
    const charge = markCharge[cm.mark];
    if (charge && Math.random()<0.05) gainCharge(charge,1,st);
    if (attack && st.lifeRecovery && cm.lifeOnHit) {
      p.hp = Math.min(p.maxHp,p.hp+cm.lifeOnHit);
      p.mp = Math.min(Math.max(p.mp,st.effectiveMaxMp),p.mp+cm.manaOnHit);
    }
    if (cm.hasAlchemistMark && !(p.alchemistCd>0)) {
      for (const key of ['hp','mp']) p.flasks[key] = Math.min(5,p.flasks[key]+Math.round(cm.flaskChargesOnHit));
      p.alchemistCd = 0.5;
    }
  }
  const physicalDealt=(hit.phys||0)*deliriumMitigation(e);
  if (!proxy && !hitOpts.fromMinion) {
    const manaPct=manaSupportLeech+(st.gear.manaLeech||0)+markLeech+(attack?st.gear.attackManaLeech||0:0);
    const physManaPct=(st.gear.physManaLeech||0)+(attack?st.gear.physAttackManaLeech||0:0);
    handleLeech(st,(leechDamage*manaPct+physicalDealt*physManaPct)/100,'mp');
    const esPct=esSupportLeech+(asc.soulDrinker?2:0)+(isSpellHit?st.gear.spellEsLeech||0:0);
    handleLeech(st,leechDamage*esPct/100,'es');
  }
  if (!proxy && !isSpellHit && st.lifeRecovery && st.gear.lifeOnHit) p.hp = Math.min(Math.max(p.hp,p.maxHp),p.hp+st.gear.lifeOnHit);
  const threshold = (sourceSkillId==='ground_slam' ? .75 : 1)*Math.max(.1,1+((st.gear.enemyStunThreshold||0)-(retaliation?st.gear.retThreshold||0:0))/100);
  const impactStun = (retaliation || st.gear.enemyStunThreshold || ['ground_slam','bone_shatter'].includes(sourceSkillId)) ? 200*dmg/(e.maxHp*threshold) : 0;
  const stunChance = impactStun + (st.gear.stunChance||0)+(markLeech ? cm.stunChanceAdd : 0);
  if ((!isSpellHit || retaliation) && stunChance && Math.random()*100 < stunChance) {
    e.stunT = Math.max(e.stunT || 0,(e.isBoss ? 0.1 : 0.35)*(markLeech ? 2 : 1));
    if (markLeech && !proxy) p.warlordT = 3;
  } else if (markLeech && e.stunT>stunBefore) {
    e.stunT *= 2;
    if (!proxy) p.warlordT = 3;
  }
  if (priorBleeds?.length) {
    const g=st.gear;
    const chance=(g.aggravate||0)+(isCrit?g.critAggravate||0:0)+(hitOpts.exerted?g.exertAggravate||0:0)
      +(e.stunT>stunBefore?g.stunAggravate||0:0);
    const all=chance>0 && Math.random()*100<chance;
    for (const b of priorBleeds) if (all || (st.masteryFlags.has('old_bleeds') && b.maxDuration-b.remaining>4)) b.aggravated=true;
  }
  if (e.stunT>stunBefore) {
    const g=st.gear;
    e.stunT*=1+((isCrit && st.masteryFlags.has('crit_stun')?100:0)+(g.stunDuration||0)+(retaliation?g.retStun||0:0)+(remHp>=e.maxHp?g.fullStun||0:0))/100;
    if (g.doubleStun && Math.random()*100<g.doubleStun) e.stunT*=2;
    if (st.twoHandWeapon && st.masteryFlags.has('two_stun')) e.stunT*=1.15;
    if (st.masteryFlags.has('stun_cull') && e.hp<=e.maxHp*.1) e.hp=0;
    if (!proxy) {
      ascCombat().timers.stun=ascCombat().time+4;
      const chance=(g.endStunChance||0)+(melee?g.endMeleeStun||0:0);
      if (chance && Math.random()*100<chance) gainCharge('end',1,st);
      if (melee && g.meleeStunPower && Math.random()*100<g.meleeStunPower) gainCharge('power',1,st);
      if (melee && !fortifying && g.stunFortify && Math.random()*100<g.stunFortify) fortify();
    }
  }
  if (!proxy && melee && e.hp<=0 && isElite(e) && st.gear.fortifyKill) {
    p.fortifyStacks=Math.min(st.maxFortify,(p.fortifyStacks||0)+st.gear.fortifyKill);
    p.fortifyT=5*(1+(st.gear.fortifyDuration||0)/100);
  }
  if (proxy && attack && st.masteryFlags.has('totem_leech')) handleLeech(st,physicalDealt*.01);
  const rageGain=(st.gear.rageOnHit||0)+(melee?st.gear.rageMelee||0:0);
  if (!proxy && attack && rageGain) {
    p.rage=Math.min(st.maxRage,(p.rage||0)+rageGain);
    p.rageDecayDelay=2+(st.gear.rageDelay||0);
  }
  const leechPct = markLeech + (attack?st.gear.attackLeech||0:0) + st.leech + suppLeechPct + (isSpellHit && asc.illuminatedDevotion && p.arcaneSurgeBuffT>0?.5:0);
  const physPct=(st.gear.physLeech||0)+(attack?st.gear.physAttackLeech||0:0);
  const leeched=(leechDamage*leechPct+physicalDealt*physPct)/100;
  if (sourceSkillId==='bone_shatter' && e.stunT>stunBefore && !hitOpts.pulse) {
    const radius = 65*Math.sqrt(1+Math.min(4,1.5*e.stunT));
    runtime.effects.push({type:'nova',x:e.x,y:e.y,r:radius,life:.2,maxLife:.2,color:'#f59e0b'});
    for (const other of findEnemiesNear(e.x,e.y,radius,60)) {
      if (other!==e && !other.dead) applyDamage(other,rawDmg,elem,supps,sourceSkillId,false,true,dmgMap,{...hitOpts,pulse:true});
    }
  }
  const owner = proxy && runtime.totems.find(t=>t.id===hitOpts.fromTotemId);
  if (owner) owner.hp = Math.min(owner.maxHp,owner.hp+leeched+(!isSpellHit ? st.gear.lifeOnHit||0 : 0));
  const reflected = dmg*(e.reflectPct || 0)/100;
  if (reflected && owner) damageTotem(owner,reflected,{isEnemy:false,dmgType:elem});
  else if (reflected && !proxy) damagePlayer(reflected,false,{dmgType:elem,source:'Reflect'});
  if (!proxy && !hitOpts.fromMinion && leeched>0) {
    handleLeech(st,leeched,'hp',(melee && st.keystones.has('vaal_pact')) || (isCrit && st.uniques.has('acuity')));
  }

  spawnFloater(e.x + (Math.random()-0.5)*16, e.y - 20, Math.round(dmg), isCrit ? '#facc15' : '#f1f5f9', isCrit);
  spawnParticles(e.x, e.y, isCrit ? '#facc15' : '#ef4444', isCrit ? 5 : 2);
  e._lastSupps = supps;
  if (supps.includes('annihilation')) e._lastAoeMult=computeSkillCastParams(sourceSkillId,st,supps,level)?.aoeMult;


  // Melee Splash Support
  if (!hitOpts.fromSplash && meleeSplash && !e.inStasis) {
    const splashR = meleeSplash.radius * (1 + (st.aoe || 0) / 100);
    runtime.effects.push({ type:'nova', x:e.x, y:e.y, r:splashR, life:0.20, maxLife:0.20, color:'#f87171' });
    const splashDmg = rawDmg * meleeSplash.damageMult;
    const splashMap = dmgMap ? scaleDmgMap(dmgMap, meleeSplash.damageMult) : null;
    const splashBatch = batch ?? createHitBatch(supps);
    findEnemiesNear(e.x, e.y, splashR, 40).forEach(other => {
      if (other !== e && !other.dead && !other.inStasis) {
        applyDamage(other, splashDmg, elem, supps, sourceSkillId, canCombo, isTriggered, splashMap, { ...hitOpts, fromSplash: true }, splashBatch);
      }
    });
  }

  // The secondary hit carries the source owner and no trigger links.
  if (!periodic && supps.includes('void_shockwave') && (p.voidCharges??4)>0) {
    if ((p.voidCharges??4)===4) p.voidRecharge=0.75;
    p.voidCharges=(p.voidCharges??4)-1;
    const r=155*(1+(st.aoe||0)/100);
    runtime.effects.push({type:'slam',x:e.x,y:e.y,r,life:0.3,maxLife:0.3,color:'#c084fc'});
    for (const target of findEnemiesNear(e.x,e.y,r,Infinity)) {
      impulse(target,e.x,e.y,-Math.min(55,Math.hypot(target.x-e.x,target.y-e.y)));
      addWither(target,2.5);
      addWither(target,2.5);
    }
    hitEnemiesInRadius(e.x,e.y,r,rawDmg*1.65,'chaos',[],null,false,true,
      {phys:rawDmg*0.825,chaos:rawDmg*0.825,[AILMENT_BASE]:{phys:baseTotal*0.825,chaos:baseTotal*0.825}},
      {fromTotemId:hitOpts.fromTotemId});
  }
  if (!isTriggered) {
    if (hasShockwave && (p.shockwaveCharges ?? 3) > 0 && (p.shockwaveIcd || 0) <= 0) {
      p.shockwaveCharges = (p.shockwaveCharges ?? 3) - 1;
      p.shockwaveIcd = 0.25;
      if ((p.shockwaveCd || 0) <= 0) p.shockwaveCd = 1.0 / st.cdrMult;
      const swR = Math.round(155 * (1 + (st.aoe || 0) / 100));
      runtime.effects.push({ type:'slam', x:e.x, y:e.y, r:swR, life:0.26, maxLife:0.26, color:'#f59e0b' });
      audio.playSlam();
      hitEnemiesInRadius(e.x, e.y, swR, rawDmg * 1.65, 'phys', [], null, false, true, secondary('phys',1.65));
    }
    if (hasPrismatic && (p.prismaticBurstCd || 0) <= 0) {
      p.prismaticBurstCd = 0.5 / st.cdrMult;
      const pbElems = ['fire', 'cold', 'light'] as const;
      const chosen = pbElems[Math.floor(Math.random() * pbElems.length)];
      const pbCol = chosen === 'fire' ? '#f97316' : chosen === 'cold' ? '#38bdf8' : '#fde047';
      const pbR = Math.round(140 * (1 + (st.aoe || 0) / 100));
      const pbDmg = getElemBaseDmg(st, chosen) * 1.35 * (1 + (st.moreSpellDmg || 0) / 100);
      runtime.effects.push({ type:'nova', x:e.x, y:e.y, r:pbR, life:0.24, maxLife:0.24, color:pbCol });
      if (chosen === 'light') audio.playLightning(); else if (chosen === 'cold') audio.playFrostCast(); else audio.playSlam();
      hitEnemiesInRadius(e.x, e.y, pbR, pbDmg, chosen, [], null, false, true);
    }
    if (hasPhantasm && (e.isDummy || e.rarity === 'rare' || e.isBoss || e.isLeagueBoss) && (p.phantasmSummonCd || 0) <= 0 && Math.random() < 0.20) {
      p.phantasmSummonCd = 0.4;
      spawnPhantasm(e.x, e.y, 15 * (1 + (st.skillDurationPct || 0) / 100));
    }
  }

  if (e.hp <= 0) killEnemy(e, batch,hitOpts);
}

function killBonuses(petIds) {
  return { lb: getLeagueBonuses(petIds), pb: getPetBonuses({ petIds }) };
}

const markCharge = {assassins_mark:'power', poachers_mark:'frenzy', warlords_mark:'end'};

export function killEnemy(e, batch?: ReturnType<typeof createHitBatch>,hitOpts:Record<string,any>={}) {
  const playerKill = (!hitOpts.fromMinion && !hitOpts.device && hitOpts.fromTotemId==null) || hitOpts.isDot;
  if (e.dead) return;
  if (!batch || e.isBoss || e.isLeagueBoss || e.rogueExile) combatRevision++;
  e.dead = true;
  if (e.exileSummon) return;
  if (runtime.mirage) onMirageKill(e);
  if (e.rogueExile) splitExile(e);
  if (!e.isDummy) {
    recordEnemyKill(e);
    recordRemnant(e);
    if (playerKill && state.unlockedSkills.cold_snap && runtime.effects.some(f=>f.skillId==='cold_snap' && f.type==='gem_ground' &&
        Math.hypot(e.x-f.x,e.y-f.y)<=f.r) && Math.random()<.25) gainCharge('frenzy');
  }
  if (playerKill && !e.isDummy) ascCombat().timers.kill=ascCombat().time+4;
  const st = batch ? batch.stats() : getPlayerStats();
  if (playerKill && state.ascendancyId && !e.isDummy) {
    emit('ASCENDANCY_KILL',{enemy:e,lifeRecovery:st.lifeRecovery});
  }
  if (runtime.targetEnemy === e) runtime.targetEnemy = null;
  if (playerKill && !e.isDummy) {
    const {gear:g}=st, p=runtime.player, a=ascCombat();
    if (e.ailments?.isFrozen) a.timers.shattered=a.time+4;
    if (g.onslaughtKill && Math.random()*100<g.onslaughtKill) a.timers.onslaught=a.time+4;
    if (g.surgeKill && Math.random()*100<g.surgeKill) p.arcaneSurgeBuffT=4;
    if (g.lifeKillPct && st.lifeRecovery) p.hp=Math.min(p.maxHp,p.hp+st.fullLife*g.lifeKillPct/100);
    if (g.manaKillPct) p.mp=Math.min(st.effectiveMaxMp,p.mp+st.maxMp*g.manaKillPct/100);
    if (g.esKillPct) p.es=Math.min(st.maxEs,p.es+st.maxEs*g.esKillPct/100);
  }
  if (playerKill && !e.isDummy && st.gear.killPhase && Math.random()*100<st.gear.killPhase) ascCombat().timers.phase=ascCombat().time+4;
  if (hitOpts.fromMinion) {
    const ph=runtime.phantasms?.find(ph=>ph.id===hitOpts.projectileSource?.phantasmId);
    if (ph && st.gear.minionOnslaught && Math.random()*100<st.gear.minionOnslaught) ph.onslaught=4;
    if (ph && st.gear.minionUnholy && Math.random()*100<st.gear.minionUnholy) ph.unholy=4;
  }
  if (playerKill && st.asc.masterToxicist && st.flaskActive && e.ailments?.poisonStacks) {
    const strongest=e.ailments.instances.filter(a=>a.type==='poison').sort((a,b)=>b.magnitude-a.magnitude)[0];
    if (strongest) for (const target of nearbyTargets(e,75)) if (target!==e) spread(target,[strongest]);
  }
  const flaskGain=(st.gear.flaskGain||0)+(elementalCount(e.ailments)?st.gear.ailmentFlasks||0:0)+
    (st.gear.markedFlasks && getEnemyCurseModifiers(e,st).mark?st.gear.markedFlasks:0);
  if (playerKill && !e.isDummy && e._lastOverkill>0 && st.asc.endlessHunger) handleLeech(st,e._lastOverkill*.2);

  if (e.curses?.length) {
    const mark = getEnemyCurseModifiers(e,st).mark;
    if (playerKill && markCharge[mark]) gainCharge(markCharge[mark],1,st);
    if (playerKill && mark==='assassins_mark') {
      const p = runtime.player;
      if (st.lifeRecovery) p.hp = Math.min(p.maxHp,p.hp+35);
      p.mp = Math.min(Math.max(p.mp,st.effectiveMaxMp),p.mp+20);
    }
    if (playerKill) {
      const p=runtime.player;
      if (st.gear.lifeCurseKill && st.lifeRecovery) p.hp=Math.min(st.maxHp,p.hp+st.fullLife*st.gear.lifeCurseKill/100);
      if (st.gear.manaCurseKill) p.mp=Math.min(st.effectiveMaxMp,p.mp+st.maxMp*st.gear.manaCurseKill/100);
    }
    endDeathCurses(e,st);
  }
  // Soul Eater: nearby Soul Eater rares absorb this soul!
  findEnemiesNear(e.x, e.y, 260, 12).forEach(o => {
    if (!o.dead && o.mods && o.mods.some(m=>m.id==='soul_eater') && o.soulStacks < 12) {
      o.soulStacks++; o.speed *= 1.05; o.r = Math.min(34, o.r + 1);
      runtime.effects.push({ type:'beam', x1:e.x, y1:e.y, x2:o.x, y2:o.y, life:0.2, maxLife:0.2, color:'#c084fc' });
    }
  });

  const killSupports=getSupportDefs(e._lastSupps);
  for (const {explodeOnKill:boom} of killSupports) {
    if (!boom || Math.random()>=boom.chance) continue;
    const r=boom.radius*(e._lastAoeMult||1);
    runtime.effects.push({type:'nova',x:e.x,y:e.y,r,life:0.24,maxLife:0.24,color:'#c084fc'});
    hitEnemiesInRadius(e.x,e.y,r,e.maxHp*boom.lifePct,boom.elem,[],null,false,true,null,{fromTotemId:hitOpts.fromTotemId});
  }
  // Unique On-Death Explosions (Inpulsa, Obliteration, Haemophilia) & Headhunter
  if (playerKill && st.uniques.has('death_rush') && !(runtime.player.adrenalineT>0)) {
    runtime.player.adrenalineT = 3;
    combatRevision++;
  }
  if (st.uniques.has('arakaali_fang') && e.ailments?.poisonStacks) {
    runtime.effects.push({ type:'nova', x:e.x, y:e.y, r:115, life:0.25, maxLife:0.25, color:'#a855f7' });
    hitEnemiesInRadius(e.x,e.y,115,e.maxHp*0.06,'chaos',[],null,false,true);
  }
  if (st.uniques.has('inpulsa') && e.ailments?.shockEffect > 0) {
    runtime.effects.push({ type:'nova', x:e.x, y:e.y, r:125, life:0.25, maxLife:0.25, color:'#38bdf8' });
    hitEnemiesInRadius(e.x, e.y, 125, e.maxHp*0.06, 'light', [], null, false, true);
  }
  if (st.uniques.has('oblit') && Math.random()<0.20) {
    runtime.effects.push({ type:'nova', x:e.x, y:e.y, r:115, life:0.25, maxLife:0.25, color:'#a855f7' });
    hitEnemiesInRadius(e.x, e.y, 115, e.maxHp*0.25, 'chaos', [], null, false, true);
  }
  if (st.uniques.has('bereks') && e.ailments) {
    const transfer = ['ignite','shock'].map(type=>e.ailments.instances
      .filter(i=>i.type===type).sort((a,b)=>b.magnitude-a.magnitude || b.remaining-a.remaining)[0]).filter(Boolean);
    for (const o of findEnemiesNear(e.x,e.y,180,Infinity)) if (o!==e && !o.dead && !o.inStasis) spread(o,transfer);
  }
  if (st.uniques.has('legacy_fury') && e.ailments?.scorchEffect) {
    runtime.effects.push({ type:'nova', x:e.x,y:e.y,r:115,life:0.25,maxLife:0.25,color:'#fb923c' });
    hitEnemiesInRadius(e.x,e.y,115,e.maxHp*0.06,'fire',[],null,false,true);
  }
  if (st.uniques.has('haemo') && e.ailments?.bleedStacks) {
    runtime.effects.push({ type:'nova', x:e.x, y:e.y, r:115, life:0.25, maxLife:0.25, color:'#ef4444' });
    hitEnemiesInRadius(e.x, e.y, 115, e.maxHp*0.05, 'phys', [], null, false, true);
  }
  if (st.uniques.has('headhunter') && e.rarity === 'rare') {
    combatRevision++;
    const validMods = (e.mods || []).filter(m => m && m.id && m.id !== 'boss_mod');
    let added = 0;
    validMods.forEach(m => {
      const existing = runtime.player.hhBuffs.find(b => b.id === m.id);
      if (existing) {
        existing.timer = 20;
      } else {
        runtime.player.hhBuffs.push({ id: m.id, name: m.name, color: m.color || '#fb923c', timer: 20 });
        added++;
      }
    });
    if (validMods.length) {
      const msg = added > 0
        ? `\uE109 HH +${added} MOD${added > 1 ? 'S' : ''}! (${runtime.player.hhBuffs.length}/${RARE_MODS.length})`
        : `\uE109 HH REFRESHED (${runtime.player.hhBuffs.length}/${RARE_MODS.length})`;
      spawnFloater(runtime.player.x, runtime.player.y - 42, msg, '#fb923c', true);
    }
  }
  if (playerKill && st.uniques.has('eternity')) {
    combatRevision++;
    const belt = getEternityBelt();
    if (belt) normalizeItem(belt);
    const eb = runtime.player.eternityBuffs = runtime.player.eternityBuffs || createEmptyEternityBuffs();
    const isCorruptedEternity = !!belt?.corrupted;
    const baseChance = isCorruptedEternity ? 0.75 : 0.50;
    const caps = belt?.eternityCaps || { morale:160, nightmare:160, shadow:160, guard:160 };
    ['morale', 'nightmare', 'shadow', 'guard'].forEach(k => {
      if (Math.random() < baseChance) {
        eb[k] = Math.min(caps[k] || 160, (eb[k] || 0) + 1);
        eb[k + 'T'] = ETERNITY_BUFF_DURATION;
      }
    });
    if ((e.rarity === 'rare' || e.isBoss || e.isLeagueBoss) && Math.random() < 0.50) {
      const gain = isCorruptedEternity ? 2 : 1;
      eb.reign = Math.min(10, (eb.reign || 0) + gain);
      eb.reignT = ETERNITY_BUFF_DURATION;
      spawnFloater(runtime.player.x, runtime.player.y - 46, `∞ ETERNAL REIGN (${eb.reign}/10)`, '#e879f9', true);
    }
  }

  // Life, Mana & Energy Shield on Kill (+ Zealot's Oath redirect)
  const p = runtime.player;
  if (playerKill) {
    if (st.lifeRecovery) {
      if (st.masteryFlags.has('life_kill') && Math.random()<.03) p.hp=p.maxHp;
      if (st.masteryFlags.has('poison_kill') && e.ailments?.poisonStacks) p.hp=Math.min(p.maxHp,p.hp+.03*p.maxHp);
      if (st.masteryFlags.has('wither_kill')) p.hp=Math.min(p.maxHp,p.hp+.01*p.maxHp*(e.withered?.length||0));
    }
    if (st.lifeOnKill > 0) {
      if (st.keystones.has('zealots_oath') && p.maxEs > 0) p.es = Math.min(p.maxEs, p.es + st.lifeOnKill);
      else p.hp = Math.min(Math.max(p.hp,p.maxHp), p.hp + st.lifeOnKill*st.lifeRecovery);
    }
    if (st.esOnKill > 0 && p.maxEs > 0) p.es = Math.min(p.maxEs, p.es + st.esOnKill);
    if (st.manaOnKill > 0) p.mp = Math.min(st.effectiveMaxMp, p.mp + st.manaOnKill);
    for (const g of killSupports) {
      if (g.frenzyOnChillKill && (e.ailments?.chillEffect || e.ailments?.isFrozen) && Math.random()<g.frenzyOnChillKill) gainCharge('frenzy',1,st);
      if (g.buffOnKillShocked && e.ailments?.shockEffect) p.innervationT=4;
      if (g.devourOnKill && !(p.devourIcd>0)) {
        if (st.lifeRecovery) p.hp=Math.min(p.maxHp,p.hp+p.maxHp*g.devourOnKill.lifePct/100);
        p.mp=Math.min(st.effectiveMaxMp,p.mp+st.maxMp*g.devourOnKill.manaPct/100);
        p.devourIcd=g.devourOnKill.icd;
      }
    }
    const fKillChance = (st.frenzyOnKill || 0) + (e._lastSupps && e._lastSupps.includes('fcos') ? 25 : 0);
    if (st.gear.randomChargeKill && Math.random()*100<st.gear.randomChargeKill)
      gainCharge(['end','power','frenzy'][Math.floor(Math.random()*3)],1,st);
    const eKillChance = (st.endOnKill || 0) + (e._lastSupps && e._lastSupps.includes('ecom') ? 22 : 0);
    if (fKillChance > 0 && Math.random() < (fKillChance / 100)) gainCharge('frenzy', 1, st);
    if (eKillChance > 0 && Math.random() < (eKillChance / 100)) gainCharge('end', 1, st);
    if ((st.powerOnKill || 0) > 0 && Math.random() < (st.powerOnKill / 100)) gainCharge('power', 1, st);
    if (e._lastSupps && e._lastSupps.includes('summon_phantasm') && !e.isDummy && !e.inStasis && Math.random() < 0.50) {
      spawnPhantasm(e.x, e.y, 15 * (1 + (st.skillDurationPct || 0) / 100));
    }
  }

  // Passive Explode on Kill / Profane Bloom Keystone
  const expPct = st.explodePct || 0;
  const expChance = .28;
  runtime._explodeDepth = runtime._explodeDepth || 0;
  if (runtime._explodeDepth<2) {
    const fire=st.asc.hinekoraDeathsFury && Math.random()<.1;
    const phys=playerKill && st.asc.gratuitousViolence && e.ailments?.bleedStacks;
    const chaos=(playerKill || hitOpts.fromMinion) && st.asc.profaneBloom && e.curses?.length && Math.random()<.5;
    if (fire || phys || chaos) {
      runtime._explodeDepth++;
      try {
        const element=fire?'fire':phys?'phys':'chaos';
        const amount=e.maxHp*(fire?2.5:phys ? .2 : .25);
        hitEnemiesInRadius(e.x,e.y,120,amount,element,[],null,false,true,{[element]:amount});
      } finally { runtime._explodeDepth--; }
    }
  }
  if (runtime._explodeDepth < 2 && (st.physicalExplosion || st.deathWalk)) {
    const phys = e.maxHp * st.physicalExplosion / 100;
    const half = e.maxHp * st.deathWalk / 200;
    runtime._explodeDepth++;
    try {
      runtime.effects.push({ type:'nova', x:e.x, y:e.y, r:120, life:0.25, maxLife:0.25, color:half ? '#f97316' : '#cbd5e1' });
      hitEnemiesInRadius(e.x,e.y,120,phys+2*half,half ? 'fire' : 'phys',[],null,false,true,{phys,fire:half,chaos:half});
    } finally {
      runtime._explodeDepth--;
    }
  }
  if (runtime._explodeDepth < 2 && expPct > 0 && Math.random() < expChance) {
    runtime._explodeDepth++;
    try {
      runtime.effects.push({ type:'nova', x:e.x, y:e.y, r:120, life:0.25, maxLife:0.25, color:'#c084fc' });
      hitEnemiesInRadius(e.x, e.y, 120, e.maxHp * (expPct / 100), 'chaos', [], null, false, true);
    } finally {
      runtime._explodeDepth--;
    }
  }

  if (runtime._explodeDepth < 2 && e.ailments?.isIgnited && st.masteryFlags?.has('fire_explode') && Math.random() < 0.03) {
    runtime._explodeDepth++;
    try {
      runtime.effects.push({ type:'nova', x:e.x, y:e.y, r:120, life:0.25, maxLife:0.25, color:'#fb923c' });
      hitEnemiesInRadius(e.x, e.y, 120, e.maxHp * 0.10, 'fire', [], null, false, true);
    } finally {
      runtime._explodeDepth--;
    }
  }

  // Gloom Shrine On-Kill Chaos Explosion (anti-loop protected)
  if (st.shrineGloom && runtime._explodeDepth < 2 && !e.isHeraldProc && !e.isDummy && !e.inStasis) {
    runtime._explodeDepth++;
    try {
      const gDmg = e.maxHp * 0.15 * (st.shrineEffectMult || 1);
      runtime.effects.push({ type:'nova', x:e.x, y:e.y, r:125, life:0.25, maxLife:0.25, color:'#6366f1' });
      hitEnemiesInRadius(e.x, e.y, 125, gDmg, 'chaos', [], null, false, true);
    } finally {
      runtime._explodeDepth--;
    }
  }

  // Passive Herald Procs (Herald of Ice / Herald of Thunder / Herald of Ash)
  if (st.activeAuras.has('herald_ice') && e.ailments?.chillEffect > 0 && !e.isHeraldProc) {
    const radius = 110 * st.auraCosts.herald_ice.multiplier;
    runtime.effects.push({ type:'nova', x:e.x, y:e.y, r:radius, life:0.24, maxLife:0.24, color:'#38bdf8' });
    hitEnemiesInRadius(e.x, e.y, radius, getElemBaseDmg(st, 'cold') * 1.15 * st.auraCosts.herald_ice.multiplier, 'cold', [], null, false, true);
  }
  if (st.activeAuras.has('herald_thunder') && e.ailments?.shockEffect > 0 && !e.isHeraldProc) {
    const nxt = findEnemiesNear(e.x, e.y, 240 * st.auraCosts.herald_thunder.multiplier, 2).find(n => n !== e && !n.dead);
    if (nxt) {
      runtime.effects.push({ type:'beam', x1:e.x, y1:e.y, x2:nxt.x, y2:nxt.y, life:0.20, maxLife:0.20, color:'#fde047' });
      applyDamage(nxt, getElemBaseDmg(st, 'light') * 1.25 * st.auraCosts.herald_thunder.multiplier, 'light', [], null, false, true);
    }
  }
  if (st.activeAuras.has('herald_ash') && runtime._explodeDepth === 0 && !e.isHeraldProc && !e._killedByAshBurn && !e.isDummy && !e.inStasis && (e._lastOverkill || 0) > 0 && (runtime._ashProcCd || 0) <= 0) {
    runtime._ashProcCd = 0.15;
    const ashLvl = st.effectiveAuraLevels?.herald_ash || (state.unlockedAuras?.herald_ash || 1);
    const cappedOverkill = Math.min(e._lastOverkill, (e.maxHp || 100) * 1.5);
    const rad = st.auraCosts.herald_ash.multiplier * Math.min(145, Math.round(90 * (1 + Math.min(80, st.aoe || 0) / 100)));
    const moreBurn = 1 + Math.min(20, Math.max(0, ashLvl - 1)) * 0.015;
    const rawBurnDps = cappedOverkill * 0.12 * moreBurn * st.auraCosts.herald_ash.multiplier;
    const burnDps = Math.min(rawBurnDps, (e.maxHp || 100) * 0.35);
    const ashDur = 4.0 * (1 + (st.skillDurationPct || 0) / 100);
    findEnemiesNear(e.x, e.y, rad, 12).forEach(n => {
      if (n !== e && !n.dead && !n.inStasis && !n.isDummy) {
        n.ashBurn = Math.max(n.ashBurn || 0, ashDur);
        n.ashBurnDps = Math.max(n.ashBurnDps || 0, burnDps);
      }
    });
    runtime.effects.push({ type:'nova', x:e.x, y:e.y, r:rad, life:0.26, maxLife:0.26, color:'#ea580c' });
    spawnParticles(e.x, e.y, '#ea580c', 8);
    audio.playAshBurn();
  }
  const run = e.overrealmRole && runtime.overrealm;
  const keeper = e.overrealmRole === 'keeper';
  const quantity = run && !keeper ? run.ordinaryQuantity : 1;
  if (e.shrineBuffId === 'shrine_covetous' && !e.isDummy && Math.random() < 0.45 * quantity) {
    const goldAmt = (run ? overrealmDropMult(run) : 1) * wishAmount(runtime.mirage?.wish, 'gold', Math.max(5, Math.round((10 + (runtime.monsterLevel || 1) * 3) * 0.25)));
    runtime.groundLoot.push({ kind: 'currency', curId: 'gold', amt: goldAmt, x: e.x, y: e.y, tx: e.x + (Math.random() - 0.5) * 32, ty: e.y + (Math.random() - 0.5) * 32, t: 0 });
    recordCurrencyDrop('gold', goldAmt);
  }

  spawnParticles(e.x, e.y, e.isBoss ? '#facc15' : '#f97316', e.isBoss ? 28 : 8);
  if (e.isBoss && !runtime.mirage && !runtime.inAbyssDepths && !runtime.bossRealm) {
    if (runtime.mapTier >= state.maxTierUnlocked && state.maxTierUnlocked < 16) {
      state.maxTierUnlocked++;
      showLootBanner(`\uE134 BOSS SLAIN! TIER ${state.maxTierUnlocked} UNLOCKED!`, 'text-amber-300');
    }
    const anyBossLeft = runtime.enemies.some(o => o !== e && !o.dead && o.isBoss);
    if (runtime.mode === 'map' && !runtime.mapCompleted && !anyBossLeft && typeof recordAtlasMapCompletion === 'function') {
      runtime.mapCompleted = true;
      recordAtlasMapCompletion({
        tier: runtime.mapTier || 1,
        biomeId: runtime.biome?.id || 'dunes',
        rarity: runtime.mapRarity || 'normal',
        corrupted: !!runtime.mapCorrupted
      });
    }
  }
  if (Math.random() < 0.20*(1+flaskGain/100)) runtime.player.flasks.hp = Math.min(5, runtime.player.flasks.hp + 1);
  if (Math.random() < 0.20*(1+flaskGain/100)) runtime.player.flasks.mp = Math.min(5, runtime.player.flasks.mp + 1);

  // League Kill Hooks (Breach / Abyss / Ritual)
  onDeliriumEnemyKilled(e);
  if (typeof onLeagueEnemyKilled === 'function') onLeagueEnemyKilled(e);

  let activePets = runtime.mapBlessedPets || [];
  let dropMult = 1;
  let afterlightMods: Record<string, any> | null = null;
  if (run) {
    activePets = run.blessedPets;
  } else if (runtime.inAbyssDepths && runtime.depthsState) {
    activePets = runtime.depthsState.blessedPets || [];
    dropMult = runtime.depthsState.dropMult || 1;
  } else if (runtime.bossRealm) {
    activePets = runtime.bossRealm.blessedPets || [];
    dropMult = runtime.bossRealm.dropMult || 1;
  } else if (e.isDelirium && runtime.leagues.delirium) {
    activePets = runtime.leagues.delirium.blessedPets;
    dropMult = runtime.leagues.delirium.dropMult;
  } else if (e.isBreach && e.breachId) {
    const brObj = runtime.leagues?.breaches?.find(b => b.id === e.breachId);
    activePets = brObj?.blessedPets || [];
    dropMult = brObj?.dropMult || 1;
  } else if (e.abyssId) {
    const abObj = runtime.leagues?.abysses?.find(a => a.id === e.abyssId);
    activePets = abObj?.blessedPets || [];
    dropMult = abObj?.dropMult || 1;
  } else if (e.ritualWaveId) {
    const rtObj = runtime.leagues?.rituals?.find(r => r.id === e.ritualWaveId);
    activePets = rtObj?.blessedPets || [];
    dropMult = rtObj?.dropMult || 1;
  } else if (e.isLegion && e.legionId) {
    const lgObj = runtime.leagues?.legions?.find(l => l.id === e.legionId);
    activePets = lgObj?.blessedPets || [];
    dropMult = lgObj?.dropMult || 1;
  } else if (e.isExpedition && e.expeditionId) {
    const exObj = runtime.leagues?.expeditions?.find(ex => ex.id === e.expeditionId);
    activePets = exObj?.blessedPets || [];
    dropMult = exObj?.dropMult || 1;
  } else if (e.isAfterlight && e.afterlightId) {
    const alObj = runtime.leagues?.afterlights?.find(a => a.id === e.afterlightId);
    activePets = alObj?.blessedPets || [];
    dropMult = alObj?.dropMult || 1;
    afterlightMods = getAfterlightEventMods(alObj?.activeEvents);
  } else if (e.isOutlaw) {
    if (runtime.inOutlawVault && runtime.outlawVaultState) {
      activePets = runtime.outlawVaultState.blessedPets || [];
      dropMult = runtime.outlawVaultState.dropMult || 1;
    } else if (e.outlawId) {
      const olObj = runtime.leagues?.outlaws?.find(o => o.id === e.outlawId);
      activePets = olObj?.blessedPets || [];
      dropMult = olObj?.dropMult || 1;
    }
  }

  const { lb, pb } = batch ? batch.rewards(activePets) : killBonuses(activePets);
  // Keep the last uncapped kill reward for gems when character XP stops.
  const rewardLevel = Math.min(state.level, MAX_PLAYER_LEVEL - 1);
  const { effMlvl } = getEffectiveXpMonsterLevel(rewardLevel, runtime.mapTier || 1, !!(runtime.inAbyssDepths || runtime.bossRealm));
  const xpMult = calcPoeXpMultiplier(rewardLevel, effMlvl);
  const rarMult = e.rogueExile ? 4.5 * 2.5 : e.isBoss ? 22 : e.isLeagueBoss ? 12 : e.rarity === 'rare' ? 4.5 : e.rarity === 'magic' ? 2.2 : 1.0;
  let rawXp = getMonsterBaseXp(effMlvl) * rarMult;
  if (e.isAbyss) rawXp *= (1 + (lb.abyssXp || 0) + (e.isLeagueBoss && lb.abyssApex ? 1.5 : 0));
  gainXp(Math.max(1, Math.round(rawXp * xpMult * (1 + (pb.xpBonus || 0)))));

  // Nerfed (~1/5th) Loot Rolls + IIQ/IIR + Mechanic-Scoped 2x/3x Pactspirit Drop Multiplier
  const monster = monsterLootBonus(e);
  let extraIiq = (lb.atlasIiq || 0) + monster.iiq, extraIir = lb.atlasIir || 0;
  if (run) {
    extraIiq += 10 + (lb.overrealmIiq || 0) + run.iiq + (e.overrealmRole === 'disturbance' ? 50 : 0);
    extraIir += 20 + (lb.overrealmIir || 0) + run.iir;
  }
  if (e.isBreach) { extraIiq += 15 + (lb.breachIiq || 0) * 100; extraIir += 20 + (lb.breachIir || 0) * 100; }
  if (e.isAbyss && e.isLeagueBoss && lb.abyssApex) extraIir += 100;
  if (e.isLegion) { extraIiq += (lb.legionIiq || 0) * 100; extraIir += (lb.legionIir || 0) * 100; }
  if (e.isExpedition) { extraIiq += (lb.expeditionIiq || 0) * 100 + (e.expIiq || 0); extraIir += (lb.expeditionIir || 0) * 100 + (e.expIir || 0); }
  if (e.isAfterlight) { extraIiq += 15 + (lb.afterlightIiq || 0) * 100; extraIir += 55 + (lb.afterlightIir || 0) * 100 + (e.isGoldenWraith ? 140 : 0); }
  if (e.isOutlaw) { extraIiq += 25 + (lb.outlawIiq || 0) * 100; extraIir += 35 + (lb.outlawIir || 0) * 100; }
  const mist=deliriousPct(e);
  extraIiq+=mist*1.2+(mist?lb.deliriumIiq*100:0);
  extraIir+=mist*2;
  const iiqMult = 1 + ((runtime.mode==='map'?runtime.mapStats.iiq:0) + st.iiq + extraIiq) / 100;
  const iirMult = 1 + ((runtime.mode==='map'?runtime.mapStats.iir:0) + st.iir + extraIir) / 100;
  if (e.rogueExile) {
    const wildIir = e.rogueExile.isBodyguard ? 0 : (lb.exileIir || 0) / 100;
    dropExileLoot(e.x, e.y, e.rogueExile, iiqMult, (iirMult + wildIir) * monster.multiplier);
  }
  dropCurseSupport(e,dropMult);
  const baseRolls = e.rogueExile ? 0 : e.isBoss ? (1 + (Math.random() < 0.25 ? 1 : 0) + (pb.bossExtraRoll || 0))
    : e.isLeagueBoss ? (Math.random() < 0.80 ? 1 : 0)
    : e.rarity === 'rare' ? (Math.random() < 0.40 ? 1 : 0)
    : e.rarity === 'magic' ? (Math.random() < 0.11 ? 1 : 0)
    : (Math.random() < 0.022 ? 1 : 0);
  const exactRolls = quantity * (baseRolls * iiqMult * (1 + (pb.rollBonus || 0)) + (run ? run.extra / 100 : 0));
  const rolls = Math.floor(exactRolls) + (Math.random() < (exactRolls % 1) ? 1 : 0);
  const dropSource = run ? 'overrealm' : e.isDelirium ? 'delirium' : e.isBreach ? 'breach' : e.isAbyss ? 'abyss' : e.isLegion ? 'legion' : e.isExpedition ? 'expedition' : e.isAfterlight ? 'afterlight' : e.isOutlaw ? 'outlaw' : runtime.mirage ? 'mirage' : null;
  const tierBoost = (e.deliriumBoss?lb.deliriumTierBoost:0) + (pb.uniqueTierBoost || 0) + (e.isBreach ? (pb.breachTierBoost || 0) : 0) + (e.isLegion ? ((lb.legionTierBoost || 0) + (pb.legionTierBoost || 0)) : 0) + (e.isExpedition ? ((lb.expeditionTierBoost || 0) + (pb.expeditionTierBoost || 0) + (e.expUniqueBoost || 0)) : 0) + (e.isAfterlight ? (0.20 + (lb.afterlightTierBoost || 0) + (e.isGoldenWraith ? 0.35 : 0)) : 0) + (e.isOutlaw ? (lb.outlawTierBoost || 0) : 0) + (e.isBoss ? 0.6 : (e.isLeagueBoss ? (lb.breachApex ? 1.2 : 0.8) : 0));
  const bossUniqBonus = e.isBoss ? (1 + (pb.bossUniqueBoost || 0)) : 1;
  for (let i=0; i<rolls; i++) {
    // Each IIQ-scaled roll has an independent card chance, before any currency modifiers.
    const card = rollCard();
    if (card) {
      const { color, tier } = cardRarity(card);
      runtime.groundLoot.push({ kind:'card', cardId:card.id, amt:run ? overrealmDropMult(run) : 1, label:'✧ ' + card.name, color, tier,
        x:e.x, y:e.y, tx:e.x + 24, ty:e.y - 20, t:0 });
      if (passesLootFilter({kind:'card', cardId:card.id})) {
        audio.playDrop(tier);
        if (tier >= 5) showLootBanner('✧ ' + card.name, 'text-fuchsia-200');
      }
    }
    dropLootAt(e.x, e.y, iirMult * bossUniqBonus, {
      monster,
      source:dropSource, rarity:e.isBoss || e.isLeagueBoss ? 'boss' : e.rarity, tierBoost, petIds:activePets,
      keeper, dropMult:run ? overrealmDropMult(run) : dropMult, afterlightMods
    }, { lb, pb });
  }
  if (runtime.mode === 'map' && !runtime.inAbyssDepths && !runtime.bossRealm && e.rarity === 'rare' && (runtime.mapStats?.rareCorruptUniqChance || 0) > 0 && Math.random() < runtime.mapStats.rareCorruptUniqChance * quantity) {
    if (run) dropMult = overrealmDropMult(run);
    const baseCorruptUniq = makeItem(null, 'unique', runtime.monsterLevel+2, tierBoost, { source: dropSource, inMirage: !!runtime.mirage });
    baseCorruptUniq.corrupted = true;
    if (Math.random() < 0.45) {
      const imp = rollVaalImplicit(baseCorruptUniq.slot);
      if (!Array.isArray(baseCorruptUniq.implicits)) baseCorruptUniq.implicits = [];
      baseCorruptUniq.implicits.push(imp);
    }
    const ut = UNIQUE_TIERS[baseCorruptUniq.utier ?? 3];
    if (passesLootFilter({kind:'item', item:baseCorruptUniq})) {
      audio.playDrop(ut.id <= 1 ? 5 : 4, baseCorruptUniq.utier);
      if (baseCorruptUniq.utier === 0) triggerDivineAlert(`\uE104\uE138 [CORRUPTED T0 UNIQUE] ${baseCorruptUniq.name}!`, 'text-rose-300');
      else showLootBanner(`\uE138 [CORRUPTED UNIQUE] ${baseCorruptUniq.name}!`, 'text-red-300');
    }
    for (let d = 0; d < dropMult; d++) {
      const item = d === 0 ? baseCorruptUniq : cloneDroppedItem(baseCorruptUniq);
      const spreadX = e.x + Math.cos(d * 2.1) * (14 * d), spreadY = e.y + Math.sin(d * 2.1) * (14 * d);
      runtime.groundLoot.push({ kind:'item', item, x: e.x, y: e.y, tx: spreadX, ty: spreadY, t: 0 });
      recordDropFeed({ kind:'item', item });
    }
  }
}

export function gainXp(amt) {
  const leveledGems = grantGemXp(state, amt);
  if (leveledGems.length) combatRevision++;
  if (state.level < MAX_PLAYER_LEVEL) state.xp += amt;
  let leveled = false;
  while (state.level < MAX_PLAYER_LEVEL && state.nextXp > 0 && state.xp >= state.nextXp) {
    state.xp -= state.nextXp; state.level++;
    state.nextXp = getXpForNextLevel(state.level);
    if (state.level >= MAX_PLAYER_LEVEL) state.xp = 0;
    state.unspentPts++;
    checkAscendancyMilestone();
    leveled = true;
  }
  emit('gem-xp', leveledGems);
  if (leveled) {
    const st = getPlayerStats();
    runtime.player.hp = runtime.player.maxHp = st.maxHp;
    runtime.player.es = runtime.player.maxEs = st.maxEs;
    runtime.player.mp = runtime.player.maxMp = st.effectiveMaxMp;
    runtime.effects.push({ type:'nova', x:runtime.player.x, y:runtime.player.y, r:200, life:0.6, maxLife:0.6, color:'#facc15' });
    spawnFloater(runtime.player.x, runtime.player.y - 46, state.level >= MAX_PLAYER_LEVEL ? 'LEVEL 100 (MAX)!' : `LEVEL ${state.level}!`, '#facc15', true);
    audio.playLevelUp();
    document.getElementById('levelUpToast').classList.remove('hidden');
    updateHUD(); saveGame();
  }
}

export function damagePlayer(rawDmg, isDot=false, info: Record<string, any> = {}) {
  combatRevision++;
  const p = runtime.player, st = getPlayerStats();
  if (runtime.leagues?.delirium?.protection>0) return;
  if (st.shrineInvuln) {
    if ((p._invulnMsgCd || 0) <= 0) {
      spawnFloater(p.x, p.y - 30, '\uE100 DIVINE INVULN', '#fde047', false);
      p._invulnMsgCd = 0.45;
    }
    return;
  }
  const sourceCurse = getEnemyCurseModifiers(info.attacker,st);
  rawDmg *= sourceCurse.dmgDealtMult;
  if (info.attacker && st.masteryFlags.has('mine_dealt')) rawDmg*=1-mineAura(info.attacker,st,true);
  if (!isDot && info.area && st.asc.bombSpecialist && Math.random()<.3) rawDmg*=.5;
  const dmgType = PLAYER_DMG_TYPE_META[info?.dmgType] ? info.dmgType : 'phys';
  if (dmgType==='chaos' && st.keystones.has('ci')) return;
  if (info.source==='Reflect' && (st.asc.opportunistic || (dmgType==='phys'?st.asc.baneOfLegends:st.asc.bastionOfElements))) return;
  const source = info?.source || (isDot ? 'Damage over Time' : 'Monster Hit');
  if (isDot && st.masteryFlags.has('flask_dot') && ascCombat().flasks.hp.length) rawDmg*=.75;
  if (isDot && st.fortifyStacks>=20 && st.masteryFlags.has('fortify_dot')) rawDmg*=.9;
  if (isDot && st.masteryFlags.has('dot_guard')) rawDmg*=.9;
  if (dmgType==='phys' && p.maxEs && p.es>=p.maxEs && st.masteryFlags.has('es_full_dr')) rawDmg*=.9;
  if (source==='Reflect') {
    const reflect=(dmgType==='phys' && st.masteryFlags.has('physical_reflect')?60:0)+(st.masteryFlags.has('reflect')?50:0)+(dmgType!=='phys' && st.masteryFlags.has('reflect_elemental')?60:0);
    rawDmg*=Math.max(0,1-reflect/100);
  }
  const boxCurseMult = (p.strongboxCurse?.kind === 'vulnerability' && !st.purityImmune && !st.shrineImpenetrable) ? 1+.25*st.curseTaken : 1;
  rawDmg *= (p.exileVulnerability > 0 && dmgType === 'phys' ? 1.25 : 1) * boxCurseMult;
  let dmg=rawDmg;
  let isCrit = false;

  let ailmentScale=1;
  let restartRecharge=false;
  const aegisRecovery = !isDot && st.uniques.has('aegis') ? Math.min(st.armor*0.02, p.maxEs*0.10) : 0;
  if (!info?.bypassMitigation) {
    if (!isDot && dmgType==='phys' && st.gear.avoidPhysical && Math.random()*100<st.gear.avoidPhysical) return;
    const dodgeChance = Math.min(st.maxDodge ?? MAX_DODGE, Math.max(0, st.dodge || 0));
    if (!isDot && dodgeChance > 0 && Math.random()*100 < dodgeChance) {
      spawnFloater(p.x, p.y-26, 'DODGE', '#38bdf8', false); return;
    }
    const spell=!!info.spell;
    const clock=ascCombat();
    const bark=st.asc.mothersTeachings && clock.barkskin;
    const missingBark=bark?10-clock.bark:0;
    if (!isDot && spell) {
      const fullEs=p.maxEs>0 && p.es>=p.maxEs;
      const fullLife=p.hp>=st.fullLife*(st.masteryFlags.has('life_full90')?.9:1);
      const n=st.masteryFlags.has('recent_suppression')?clock.suppressed.length:0;
      const suppress=(st.gear.suppress||0)+(fullEs?st.gear.fullEsSuppress||0:0)+(fullLife?st.gear.fullLifeSuppress||0:0)-2*n;
      if (suppress>0 && st.keystones.has('acrobatics')) {
        if (Math.random()*100<Math.min(75,suppress/2)) return;
      } else if (suppress>0 && (Math.random()*100<suppress || (st.masteryFlags.has('lucky_suppress') && Math.random()*100<suppress))) {
        const prevented=40+(st.asc.spellbreaker && fullEs?20:0)+(st.gear.preventSuppressed||0)+n+(st.asc.lessonOfTheSeasons?3*missingBark:0);
        ailmentScale=Math.max(0,100-prevented)/100;
        rawDmg*=ailmentScale;
        clock.suppressed.push(clock.time+4);
        if (info.attacker && st.masteryFlags.has('suppress_exposure')) {
          for (const k of ['fire','cold','light'] as const) inflictExposure(info.attacker,k,st);
        }
        if (st.gear.esSuppress) p.es=Math.min(p.maxEs,p.es+st.gear.esSuppress);
        if (st.gear.flaskSuppress) p.flasks.hp=Math.min(5,p.flasks.hp+st.gear.flaskSuppress);
        if (st.asc.spellbreaker) restartRecharge=Math.random()<.5;
      }
    }
    const recent=clock.timers.attackHit>clock.time;
    const wind=st.keystones.has('wind_dancer') && !spell && !isDot;
    const evasion=spell?0:st.eva*(st.keystones.has('arrow_dancing')?(info.projectile?2:.75):1);
    const baseEvade = evasion > 0 ? Math.min(60, (evasion / (evasion + 320 + (runtime.monsterLevel || 1) * 18)) * 100) : 0;
    const blind=info.attacker?.blindT>0;
    const blindScale=1+(st.gear.blindEffect||0)/100;
    const evaChance = spell || st.keystones.has('unwavering') ? 0 : 100-(100-baseEvade*(blind ? 1+.15*blindScale : 1))*sourceCurse.accuracyMult*(blind ? 1-.2*blindScale : 1);
    if (!isDot && evaChance > 0 && Math.random()*100 < Math.min(95,evaChance*(!info.projectile && st.masteryFlags.has('melee_evade')?1.05:1)*(wind && recent?1.1:1)*(1+.04*missingBark))) {
      spawnFloater(p.x, p.y-26, 'EVADE', '#4ade80', false); return;
    }
    if (!isDot && st.asc.calculatedRisk) {
      // Enemy base damage is fixed. Use the same roll range as player hits.
      rawDmg *= 0.9+0.2*Math.min(Math.random(),Math.random());
    }
    if (wind) rawDmg*=recent?1.2:.8;
    if (isDot && st.keystones.has('lethe_shade')) {
      if (!(clock.timers.dot>clock.time)) clock.timers.lethe=clock.time+1;
      clock.timers.dot=clock.time+.15;
      if (clock.timers.lethe>clock.time) rawDmg*=.5;
    }
    dmg = rawDmg;
    if (st.elemDr > 0 && ['fire','cold','light'].includes(dmgType)) dmg *= (1 - Math.min(st.maxPhysDr, st.elemDr) / 100);
    if (st.evasionDr && ['fire','cold','light'].includes(dmgType)) dmg *= 1-st.evasionDr/100;
    const chance=spell ? st.spellBlock : st.blockChance;
    const lucky=st.uniques.has('svallin') || (st.asc.moreThanSkill && ascCombat().timers.block>ascCombat().time);
    const blocked=!isDot && chance>0 && (Math.random()<chance/100 || (lucky && Math.random()<chance/100));
    if (!isDot && info.attacker && source!=='Reflect') recordEnemyHit(st,blocked);
    if (blocked) {
      resolvePlayerStun(st,dmg,dmgType,true);
      clock.timers.block=clock.time+4;
      if (st.gear.shieldIntimidate) for (const enemy of nearbyTargets(p,240)) enemy.intimidatedUntil=clock.time+4;
      const g=st.gear;
      if (g.elusiveBlock && Math.random()*100<g.elusiveBlock) { p.elusiveT=5; p.elusiveEffect=100; }
      if (!spell && g.staffLifeBlock && st.lifeRecovery) p.hp=Math.min(p.maxHp,p.hp+st.fullLife*g.staffLifeBlock/100);
      if (spell && g.staffEsBlock) p.es=Math.min(p.maxEs,p.es+p.maxEs*g.staffEsBlock/100);
      if (g.lifeBlock && st.lifeRecovery) p.hp=Math.min(p.maxHp,p.hp+g.lifeBlock);
      if (g.manaBlock) p.mp=Math.min(st.effectiveMaxMp,p.mp+g.manaBlock);
      if (spell && g.esSpellBlock) p.es=Math.min(p.maxEs,p.es+g.esSpellBlock);
      const power=(g.powerBlock||0)+(spell?g.powerSpellBlock||0:0);
      const frenzy=(g.frenzyBlock||0)+(spell?0:g.frenzyAttackBlock||0);
      if (power && Math.random()*100<power) gainCharge('power',1,st);
      if (frenzy && Math.random()*100<frenzy) gainCharge('frenzy',1,st);
      if (g.endBlock && Math.random()*100<g.endBlock) gainCharge('end',1,st);
    }
    if (blocked && st.keystones.has('glancing_blows')) {
      dmg*=.65;
    } else if (blocked) {
      if (aegisRecovery) p.es = Math.min(p.maxEs,p.es+aegisRecovery);
      spawnFloater(p.x, p.y - 26, '\uE105 BLOCKED', '#fde047', false);
      return;
    }
    if (!isDot && !spell) clock.timers.attackHit=clock.time+4;
    if (!isDot && bark && (!spell || st.asc.lessonOfTheSeasons)) {
      const reduction=spell?40:dmgType==='phys'?60:0;
      dmg=Math.max(0,dmg-reduction*clock.bark);
      clock.bark=Math.max(0,clock.bark-1);
      if (!spell) clock.barkElapsed=0;
      if (!dmg) return;
    }
    const lightning = !isDot && runtime.inSimulacrum ? dmg*(runtime.leagues.delirium.extraLightning||0) : 0;
    dmg *= mitigateElements(dmgType,isDot,st);
    if (lightning) dmg += lightning*mitigateElements('light',false,st);
    if (runtime.resoluteReduction && ['phys','fire','cold','light'].includes(dmgType)) {
      dmg *= 1 - runtime.resoluteReduction / 100;
    }
    if (!isDot && st.asc.defyPain) p.hp+=Math.max(0,p.maxHp-p.hp)*.03*clock.defiance.length*st.lifeRecovery;
    if (!isDot && st.lifeRecovery && st.uniques.has('defiance_dest') && p.hp > 0 && p.hp < p.maxHp) {
      p.hp = Math.min(Math.max(p.hp,p.maxHp), p.hp + (p.maxHp - p.hp) * 0.15);
    }
    if (!isDot) {
      if ((st.endOnHit || 0) > 0 && Math.random() < (st.endOnHit / 100)) gainCharge('end', 1, st);
      const double=st.keystones.has('imbalanced_guard') || (st.masteryFlags.has('double_armour') && Math.random()<.2);
      const missing=st.masteryFlags.has('missing_es_armour') && p.maxEs && Math.random()<.02*Math.floor(20*(1-p.es/p.maxEs));
      const armour=st.armor*(double?2:missing?1.5:!spell && info.projectile && st.masteryFlags.has('projectile_armour')?1.2:1);
      const armorDr = armour > 0 ? Math.min(0.65, armour / (armour + 4 * Math.max(20, rawDmg) + 250)) : 0;
      const jade = dmgType === 'phys' ? st.jadeDr/100 : 0;
      const totalPhysDr = Math.min(dmgType === 'phys' ? st.maxPhysDr/100 : 0.75, armorDr + (st.physDr || 0) / 100 + jade);
      if (dmgType === 'phys' && totalPhysDr > 0) {
        if (st.asc.untiring || st.keystones.has('divine_shield'))
          clock.prevented.push({time:clock.time,amount:dmg*totalPhysDr});
        dmg *= (1 - totalPhysDr);
      }
      if (dmgType==='phys') dmg=Math.max(0,dmg-(st.gear.flatPhys||0)-(st.gear.flatPhysLevel||0)*state.level);
      if (dmgType==='chaos' && st.asc.unbreakable) dmg*=1-.15*armorDr;
      if (st.asc.bornInTheShadows && blind) dmg*=.85;
      if (st.asc.auguryOfPenitence && info.attacker && Math.hypot(info.attacker.x-p.x,info.attacker.y-p.y)<=240) dmg*=.92;
      if ((st.fortifyStacks || 0) > 0) dmg *= (1 - st.fortifyStacks * 0.01);
    }
    const mobCritChance = ((runtime.mode === 'map' && runtime.mapStats.mobCrit) ? runtime.mapStats.mobCrit : 0) + (info?.extraMobCrit || 0);
    if (!isDot && !(clock.timers.stunned>clock.time && st.masteryFlags.has('stun_crit_immunity')) && !(info.attacker?.ailments?.poisonStacks && st.masteryFlags.has('poison_safety')) && !sourceCurse.cannotCrit && !st.uniques.has('brass_dome') && !(st.asc.mistwalker && st.elusiveEffect>0) && mobCritChance > 0 && Math.random() * 100 < mobCritChance && (!st.asc.calculatedRisk || Math.random()*100 < mobCritChance)) {
      const cursed=info.attacker?.curses?.length && st.masteryFlags.has('curse_crit');
      dmg *= 1+.35*Math.max(0,1-((st.gear.critDefence||0)+(cursed?40:0))/100);
      isCrit = true;
    }
    if (!isDot && dmgType === 'phys' && st.uniques.has('abyssus')) dmg *= 1.40;
    if (!isDot) {
      if ((p.recentHitTimer || 0) > 0) dmg *= 0.50;
      p.recentHitTimer = 0.14;
    }
  }

  const hasWicked = st.keystones.has('wicked_ward');
  const hasSoulStrike = st.uniques.has('soul_strike');
  const esDelayTarget = hasWicked && hasSoulStrike ? 1.0 : (hasWicked || hasSoulStrike ? 1.5 : 3.0);
  if (!isDot) {
    if (info.attacker) {
      if (st.gear.rageTaken) p.rage=Math.min(st.maxRage,st.rage+st.gear.rageTaken);
      p.rageDecayDelay=2+(st.gear.rageDelay||0);
    }
  }
  if (restartRecharge) {
    p.esDelay=0;
    ascCombat().timers.recharge=ascCombat().time+4;
  } else if (!hasWicked || !(ascCombat().timers.recharge>ascCombat().time)) p.esDelay=esDelayTarget/(1+(st.gear.fasterRecharge||0)/100);
  if (state.ascendancyId) dmg = absorbAscendancyDamage(dmg,isDot,st,dmgType);
  let mAbs = 0;
  if (!isDot && st.masteryFlags.has('totem_guard')) {
    const distance=t=>Math.hypot(t.x-p.x,t.y-p.y);
    const nearest=runtime.totems.filter(t=>t.hp>0).sort((a,b)=>distance(a)-distance(b))[0];
    if (nearest) {
      const share=Math.min(nearest.hp,dmg*.05);
      nearest.hp-=share; dmg-=share;
    }
  }
  const stunned=!isDot && !info.bypassMitigation && resolvePlayerStun(st,dmg,dmgType,false);
  if (!isDot) ascCombat().timers.hit=ascCombat().time+4;
  const battery=st.keystones.has('eldritch_battery');
  let eAbs=0;
  if (!battery && p.es>0) {
    const protectedShare=dmgType==='chaos'?(st.masteryFlags.has('chaos_es')?.3:0):1;
    eAbs=Math.min(p.es,dmg*protectedShare); p.es-=eAbs; dmg-=eAbs;
  }
  if (st.manaShare) {
    const share=dmg*st.manaShare;
    if (battery) { eAbs=Math.min(p.es,share); p.es-=eAbs; }
    mAbs=Math.min(p.mp,share-(battery?eAbs:0));
    p.mp-=mAbs; dmg-=mAbs+(battery?eAbs:0);
  }
  if (!isDot && st.keystones.has('ghost_dance') && ascCombat().shrouds>0) {
    ascCombat().shrouds--;
    p.es=Math.min(p.maxEs,p.es+st.eva*.03);
  }
  if (!isDot && sourceCurse.punishment) info.attacker.debilitatedT = 2;
  const hpDmg = dmg;
  const totalTaken = mAbs + eAbs + hpDmg;
  p.hp -= dmg;
  if (stunned && p.hp>0 && st.lifeRecovery && st.gear.stunLife) p.hp=Math.min(p.maxHp,p.hp+totalTaken*st.gear.stunLife/100);
  if (!isDot && dmg>0 && info.attacker && st.asc.defyPain) {
    const a=ascCombat();
    if (!(a.timers.defy>a.time)) {
      a.defiance.push(a.time+10);
      if (a.defiance.length===10) a.defiance.length=0;
      a.timers.defy=a.time+.3;
    }
  }
  if (!isDot && totalTaken>0 && p.hp>0) {
    if (info.poison && !avoidsPlayerAilment(st,'Poison')) {
      p.exilePoison=3;
      p.poisonScale=(info.poisonScale??1)*ailmentScale;
    }
    if (info.bleed && !(st.gear.bleedingSafe && info.attacker?.ailments?.bleedStacks) && !avoidsPlayerAilment(st,'Bleed')) {
      p.bleedT=info.bleed;
      p.bleedScale=(1-(info.attacker?.ailments?.sapEffect||0))*ailmentScale;
    }
    if (info.chill && !(ailmentScale<1 && st.masteryFlags.has('suppression_immune')) && !avoidsPlayerAilment(st,'Chill') && !avoidsSlow(st)) p.chillT=Math.max(p.chillT||0,info.chill);
    if (info.hinder && !avoidsSlow(st)) p.hinderT=Math.max(p.hinderT||0,info.hinder);
  }
  if (st.asc.firstToStrikeLastToFall && p.hp>0 && p.hp<=p.maxHp*.5 && p.hp+dmg>p.maxHp*.5 && !(p.adrenalineT>0)) {
    p.adrenalineT=20;
    p.hp+=p.maxHp*.25*st.lifeRecovery;
    clearPlayerAilments(p);
  }
  if (totalTaken>0) ascCombat().timers.damaged=ascCombat().time+4;
  if (!isDot && totalTaken>0 && p.hp>0) {
    const life=st.seqRecoupPct+(dmgType==='phys'?st.gear.physRecoup||0:0);
    const seconds=st.masteryFlags.has('quick_recoup')?3:4;
    if (life && st.lifeRecovery) ascCombat().recoup.push({key:'hp',rate:totalTaken*life/100/seconds,remaining:seconds});
    if (st.gear.manaRecoup) ascCombat().recoup.push({key:'mp',rate:totalTaken*st.gear.manaRecoup/400,remaining:4});
  }
  if (aegisRecovery) p.es = Math.min(p.maxEs,p.es+aegisRecovery);

  if (runtime.mode === 'map' && totalTaken > 0) {
    const now = runtime.mapTime || 0;
    if (!Array.isArray(runtime.damageLog)) runtime.damageLog = [];
    const lastEv = runtime.damageLog[runtime.damageLog.length - 1];
    if (isDot && lastEv && lastEv.isDot && lastEv.source === source && lastEv.dmgType === dmgType && (now - lastEv.t) <= 0.35) {
      lastEv.rawDmg += rawDmg;
      lastEv.totalTaken += totalTaken;
      lastEv.hpDmg += hpDmg;
      lastEv.esDmg += eAbs;
      lastEv.mpDmg += mAbs;
      lastEv.t = now;
      lastEv.hpAfter = Math.max(0, p.hp);
      lastEv.esAfter = Math.max(0, p.es);
    } else {
      runtime.damageLog.push({
        t: now, source, dmgType, rawDmg, totalTaken,
        hpDmg, esDmg: eAbs, mpDmg: mAbs,
        isDot: !!isDot, isCrit,
        hpAfter: Math.max(0, p.hp), esAfter: Math.max(0, p.es)
      });
    }
    const cutoff = now - 5.0;
    while (runtime.damageLog.length && runtime.damageLog[0].t < cutoff) runtime.damageLog.shift();
  }

  if (!isDot) {
    spawnFloater(p.x, p.y - 28, `-${Math.round(dmg)}`, '#ef4444', false);
  }
  if (p.hp <= 0) {
    ascCombat().bark=ascCombat().fury=ascCombat().timers.unbound=0;
    ascCombat().devices.length=ascCombat().trapTimes.length=ascCombat().mineTimes.length=0;
    ascCombat().timers.stunEnd=ascCombat().timers.blockEnd=ascCombat().timers.casting=0;
    resetRetaliation();
    ascCombat().cry.pending=null;
    ascCombat().cry.exerts=0;
    ascCombat().leeches.length=0;
    ascCombat().flasks.hp.length=ascCombat().flasks.mp.length=0;
    clearBladeVortex();
    resetSupportEffects(); resetCurseSupports(); runtime.brands = []; runtime.brandMeteors = []; runtime.totems = [];
    const wasInMap = runtime.mode === 'map';
    const wasInDepths = !!runtime.inAbyssDepths;
    const wasInBossRealm = !!runtime.bossRealm;
    const wasInOutlawVault = !!runtime.inOutlawVault;
    const bossRealmName = runtime.bossRealm?.name || 'Boss Realm';
    const lossPct = getDeathXpLossPct(state.level);
    let xpLossTag = '';
    let lostXp = 0;
    if (lossPct > 0 && state.nextXp > 0) {
      lostXp = Math.round(state.nextXp * lossPct);
      state.xp = Math.max(0, (state.xp || 0) - lostXp);
      xpLossTag = ` (-${Math.round(lossPct * 100)}% XP)`;
    }
    recordPlayerDeath(
      wasInDepths ? 'abyssDepths'
        : wasInBossRealm ? 'bossRealms'
        : wasInOutlawVault ? 'outlawVault'
        : runtime.overrealm ? 'overrealm'
        : wasInMap ? 'maps'
        : 'other'
    );
    saveGame();
    if (wasInMap) {
      const now = runtime.mapTime || 0;
      const winEvents = (runtime.damageLog || []).filter(ev => (now - ev.t) <= 5.0);
      const byType = { phys:0, fire:0, cold:0, light:0, chaos:0 };
      let total5s = 0, hp5s = 0, es5s = 0, mp5s = 0;
      winEvents.forEach(ev => {
        const dtKey = byType[ev.dmgType] !== undefined ? ev.dmgType : 'phys';
        byType[dtKey] += ev.totalTaken;
        total5s += ev.totalTaken;
        hp5s += ev.hpDmg;
        es5s += ev.esDmg;
        mp5s += ev.mpDmg;
      });
      const finalEv = winEvents.length ? winEvents[winEvents.length - 1] : {
        t: now, source, dmgType, rawDmg, totalTaken, hpDmg, esDmg: eAbs, mpDmg: mAbs, isDot: !!isDot, isCrit, hpAfter: 0, esAfter: 0
      };
      runtime.lastDeathSummary = {
        killingDmgType: finalEv.dmgType || dmgType,
        lastHit: { ...finalEv },
        total5s, hp5s, es5s, mp5s, byType,
        hitCount5s: winEvents.length,
        events: winEvents.slice(-12).reverse().map(ev => ({ ...ev, ago: Math.max(0, now - ev.t) })),
        zone: wasInDepths ? 'Abyssal Depths' : wasInBossRealm ? bossRealmName : (runtime.biome?.name || 'Atlas Map'),
        mapTier: runtime.mapTier || 1,
        monsterLevel: runtime.monsterLevel || state.level,
        inAbyssDepths: wasInDepths,
        inBossRealm: wasInBossRealm,
        xpLost: lostXp,
        xpLossPct: lossPct,
        playerMaxHp: Math.round(p.maxHp || 0),
        playerMaxEs: Math.round(p.maxEs || 0),
        mapTime: now
      };
    }
    if (reviveInSimulacrum()) return;
    if (runtime.inSimulacrum) {
      showLootBanner('Simulacrum failed · No portals remaining','text-red-400');
    } else if (runtime.inAbyssDepths && runtime.savedParentMap && runtime.depthsState) {
      const parentAb = runtime.savedParentMap.leagues?.abysses?.find(a => a.id === runtime.depthsState.abyssId);
      if (parentAb && parentAb.depthsPortal) {
        parentAb.depthsPortal.locked = true;
        parentAb.depthsPortal.entered = true;
        parentAb.state = 'done';
      }
      showLootBanner(`\uE109 SLAIN IN ABYSSAL DEPTHS${xpLossTag} — PORTAL SEALED!`, 'text-red-400');
    } else if (wasInBossRealm) {
      showLootBanner(`\uE109 SLAIN IN ${bossRealmName.toUpperCase()}${xpLossTag} — PORTAL CLOSED!`, 'text-red-400');
    } else if (runtime.inOutlawVault) {
      runtime.inOutlawVault = false;
      runtime.outlawVaultState = null;
      runtime.savedParentMap = null;
      showLootBanner(`\uE109 SLAIN IN CENTRAL VAULT${xpLossTag} — VAULT SEALED!`, 'text-red-400');
    } else {
      showLootBanner(`\uE109 YOU DIED${xpLossTag} — RETURNING TO HIDEOUT`, 'text-red-400');
    }
    enterHideout();
    if (wasInMap && typeof openModal === 'function') openModal('death');
  }
}

export function pickStrafeDirection(e: Record<string, any>, px: number, py: number): { x: number; y: number } | null {
  const dirs = [
    { x: -1, y: 0 },
    { x: 1, y: 0 },
    { x: 0, y: -1 },
    { x: 0, y: 1 }
  ];
  const curDist = Math.hypot(px - e.x, py - e.y);
  const arch = ENEMY_ARCHETYPES[e.archetype || 'ranged'] || ENEMY_ARCHETYPES.ranged;
  const minPref = arch.preferredMinRange || 160;
  const candidates: Array<{ dir: { x: number; y: number }; score: number }> = [];

  for (let i = 0; i < dirs.length; i++) {
    const d = dirs[i];
    const tx1 = e.x + d.x * 56;
    const ty1 = e.y + d.y * 56;
    const tx2 = e.x + d.x * 104;
    const ty2 = e.y + d.y * 104;
    if (!isWalkable(tx1, ty1)) continue;
    const canFar = isWalkable(tx2, ty2);
    const nextDist = Math.hypot(px - tx1, py - ty1);
    let score = Math.random() * 15;
    if (canFar) score += 25;
    if (nextDist >= minPref) score += 30;
    else if (nextDist < curDist) score -= 25;
    candidates.push({ dir: d, score });
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0].dir;
}

export function computeEnemyHitBonus(e: Record<string, any>, p: Record<string, any>): number {
  let add = 0;
  if (e.mods && e.mods.length) {
    if (e.mods.some((m: any) => m.id === 'berserk') && e.hp < e.maxHp * 0.5) add += 0.30;
    if (e.mods.some((m: any) => m.id === 'executioner') && p.hp < p.maxHp * 0.55) add += 0.35;
    if (e.mods.some((m: any) => m.id === 'overcharged') && Math.random() < 0.25) add += 0.25;
  }
  if (e.shrineBuffId === 'shrine_brutal') add += 0.35;
  else if (e.shrineBuffId === 'shrine_gloom') add += 0.25;
  return (1+deliriousPct(e)*0.003)*Math.min(2.0, 1 + add)*(1-(e.ailments?.sapEffect||0))*(ascendancyFlags().shaperOfWinter && e.ailments?.chillEffect > 0 ? 0.85 : 1);
}

export function fireEnemyProjectile(
  x: number,
  y: number,
  ang: number,
  speed: number,
  dmg: number,
  opts: Record<string, any> = {}
): void {
  if (runtime.enemyProjs.length >= 180) return;
  runtime.enemyProjs.push({
    x,
    y,
    vx: Math.cos(ang) * speed,
    vy: Math.sin(ang) * speed,
    dmg,
    hinder: !!opts.hinder,
    life: opts.life ?? 1.8,
    color: opts.color || '#f43f5e',
    r: opts.r ?? 5.5,
    volleyId: opts.volleyId,
    dmgType: opts.dmgType || 'phys',
    arrow: opts.attacker?.type === 'archer',
    spell:opts.spell ?? (opts.attacker?.type!=='archer' && !!opts.dmgType && opts.dmgType!=='phys'),
    attacker:opts.attacker, source: opts.source || 'Enemy Projectile',
    poison: opts.poison, poisonScale:opts.poisonScale, extraMobCrit: opts.extraMobCrit || 0
  });
}

export function spawnEnemyTelegraph(
  x: number,
  y: number,
  r: number,
  delay: number,
  dmg: number,
  dmgType: string,
  source: string,
  color = '#dc2626',
  extraMobCrit = 0,
  attacker?: Record<string,any>
): void {
  let activeTelegraphs = 0;
  for (let i = 0; i < runtime.effects.length; i++) {
    if (runtime.effects[i]?.type === 'telegraph') activeTelegraphs++;
  }
  if (activeTelegraphs >= 36) return;
  runtime.effects.push({
    type: 'telegraph', extraMobCrit, attacker,
    x,
    y,
    r,
    life: delay,
    maxLife: delay,
    dmg,
    dmgType,
    color,
    source
  });
}

let summonId = 900000000;

function attackAsExile(e, p, dist:number, angle:number, damage:number, crit:number) {
  const { exileId:id, color } = e.rogueExile;
  const has = (mod:string) => e.mods.some(m => m.id === mod);
  const turn = e.skillIndex = (e.skillIndex || 0) + 1;
  e.atkCd = (has('echoist') ? 0.72 : 1) * (e.ranged ? 1.45 : 1.2) / e.atkSpeedMult;
  const heal = () => {
    if (!(e.bloodCurse > 0)) e.hp = Math.min(e.maxHp, e.hp + e.maxHp*0.045);
  };
  const nova = (radius:number, element:string, skill:string) => {
    runtime.effects.push({ type:'nova', x:e.x, y:e.y, r:radius, life:0.32, maxLife:0.32, color });
    if (Math.hypot(p.x-e.x,p.y-e.y) > radius) return;
    if ('orbitAng' in p) return damagePhantasm(p as import('../types').PhantasmMinion,damage,element,true);
    if (p.totemKind) return damageTotem(p,damage,{dmgType:element});
    damagePlayer(damage,false,{ bleed:id==='ash' || has('corrupting') ? 3 : 0, hinder:has('hinder')?2:0, dmgType:element, attacker:e, source:e.name+' ('+skill+')', extraMobCrit:crit });
    if (id === 'dena' || id === 'xandro' || has('vampiric')) heal();

  };
  const volley = (count:number, element:string, skill:string, spread=0.16, speed=330, radius=6) => {
    const volleyId = ++runtime._volleySeq;
    count += (runtime.mapStats.multiproj || 0) + (has('deadeye') ? 2 : 0);
    for (let i=0; i<count; i++) {
      fireEnemyProjectile(e.x,e.y,angle+(i-(count-1)/2)*spread,speed,damage,{
        spell:id!=='antalie' && id!=='orra', dmgType:element, color, r:radius, life:3, volleyId, attacker:e, source:e.name+' ('+skill+')',
        extraMobCrit:crit, hinder:element === 'cold' || has('hinder'), poisonScale:1-(e.ailments?.sapEffect||0), poison:id === 'antalie' && element === 'chaos'
      });
    }
  };
  const circle = (radius:number, delay:number, element:string, skill:string, scale=1) =>
    spawnEnemyTelegraph(p.x,p.y,radius,delay,damage*scale,element,e.name+' ('+skill+')',color,crit,e);
  const summon = (totem:boolean, side:number) => {
    const hp = e.maxHp * 0.035;
    addEnemy({ id:++summonId, x:e.x+side*54, y:e.y, r:13, type:totem ? 'golem' : 'stalker',
      name:totem ? 'Briar Totem' : 'Volatile Thrall', hp, maxHp:hp, dmg:damage*0.6,
      speed:totem ? 0 : 210, combatRange:totem ? 420 : 56, atkCd:0.4,
      exileSummon:totem ? 'totem' : 'thrall', lifespan:4, mods:[], hitFlash:0 });
  };
  switch (id) {
    case 'xandro': nova(95,'phys','Heavy Slam'); break;
    case 'vickas':
      p.exileVulnerability = 3;
      circle(105,0.42,'phys','Ground Slam');
      circle(145,0.92,'phys','Aftershock',0.8);
      break;
    case 'orra':
      volley(5,'phys','Volley');
      if (dist < 240) Object.assign(e,movementLanding(e.x,e.y,angle+Math.PI,125));
      break;
    case 'antalie':
      circle(105,0.75,'phys','Rain of Arrows',0.8);
      volley(2,turn%2 ? 'cold' : 'chaos',turn%2 ? 'Frost Shot' : 'Poison Shot');
      break;
    case 'igna': volley(12,'fire','Fireball Nova',Math.PI/6); break;
    case 'magnus': circle(145,1.15,'fire','Flameblast',1.45); break;
    case 'ash':
      Object.assign(e,movementLanding(e.x,e.y,angle,Math.max(0,dist-32)));
      crit += 35;
      nova(75,'phys','Blink Strike');
      break;
    case 'wilorin':
      if (turn%3 === 0) crit += 55;
      volley(1,'light','Ball Lightning',0.2,165,18);
      circle(78,0.8,'light','Storm Call');
      break;
    case 'minara':
      if (turn%3 === 1) { summon(false,-1); summon(false,1); }
      volley(3,'chaos','Chaos Bolts');
      break;
    case 'dena': nova(180,'chaos','Blood Siphon'); break;
    case 'baracus':
      if (turn%3 === 1) summon(true,1);
      volley(10,'chaos','Thorn Nova',Math.PI/5);
      break;
    case 'augustina': volley(9,['cold','light','fire'][turn%3],'Elemental Wave',0.19,270,11); break;
  }
}

export function executeEnemyAttack(
  e: Record<string, any>,
  p: Record<string, any>,
  dx: number,
  dy: number,
  dist: number,
  _berserkMult = 1
): void {
  const rarKey = e.isBoss ? 'boss' : (e.rarity || 'normal');
  const rarCdMult = RARITY_SKILL_CD_MULT[rarKey] ?? 1.0;
  const shrineAtkMult = e.shrineBuffId === 'shrine_accel' ? 1.35 : e.shrineBuffId === 'shrine_echo' ? 1.30 : 1.0;
  const turboMult = (1 + (runtime.mapStats?.turbo || 0) / 100) * shrineAtkMult;
  const extraMobCrit = e.shrineBuffId === 'shrine_diamond' ? 50 : 0;
  const hasEchoist = !!e.mods?.some((m: any) => m.id === 'echoist');
  const hasHinder = !!e.mods?.some((m: any) => m.id === 'hinder');
  const hasDeadeye = !!e.mods?.some((m: any) => m.id === 'deadeye');
  const echoCdMult = hasEchoist ? 0.72 : 1;
  const hitDmg = (e.dmg || BASE_MONSTER_DAMAGE_T1) * computeEnemyHitBonus(e, p);
  const baseA = Math.atan2(dy, dx);
  if (e.rogueExile) return attackAsExile(e,p,dist,baseA,hitDmg,extraMobCrit);
  if (e.exileSummon === 'thrall') {
    e.dead = true;
    spawnEnemyTelegraph(e.x,e.y,90,0.45,hitDmg,'chaos',e.name,'#c084fc',0,e);
    return;
  }
  if (e.exileSummon === 'totem') {
    e.atkCd = 0.9;
    fireEnemyProjectile(e.x,e.y,baseA,310,hitDmg,{ dmgType:'chaos', color:'#4ade80', attacker:e, source:e.name });
    return;
  }

  if (e.isBoss) {
    const rDmgType = inferEnemyDmgType(e, 'ranged');
    const projCnt = 1 + (runtime.mapStats?.multiproj || 0) + (hasDeadeye ? 2 : 0);
    const volleyId = ++runtime._volleySeq;
    for (let k = 0; k < projCnt; k++) {
      const a = baseA + (k - (projCnt - 1) / 2) * 0.22;
      fireEnemyProjectile(e.x, e.y, a, 340, hitDmg, {
        hinder: hasHinder,
        life: 1.8,
        color: '#f43f5e',
        r: 6,
        volleyId,
        dmgType: rDmgType,
        attacker:e, source: `${e.name} (Boss Bolt)`,
        extraMobCrit
      });
    }
    if (hasEchoist) {
      fireEnemyProjectile(e.x, e.y, baseA, 390, hitDmg * 0.6, {
        hinder: hasHinder,
        life: 1.8,
        color: '#a78bfa',
        r: 6,
        dmgType: rDmgType,
        attacker:e, source: `${e.name} (Echoist Bolt)`
      });
    }
    e.atkCd = (1.45 / turboMult) * echoCdMult * rarCdMult;
    return;
  }

  const arch = e.archetype || (e.ranged ? 'ranged' : 'melee');
  if (arch === 'melee') {
    const mDmgType = e.deliriumBoss==='omniphobia'?'chaos':inferEnemyDmgType(e, 'melee');
    if ((e.skillCooldown || 0) <= 0 && dist <= (e.r + 95)) {
      const cleaveR = e.rarity === 'rare' ? 86 : e.rarity === 'magic' ? 76 : 66;
      const step = Math.min(28, Math.max(0, dist * 0.35));
      const tx = e.x + Math.cos(baseA) * step;
      const ty = e.y + Math.sin(baseA) * step;
      spawnEnemyTelegraph(tx, ty, cleaveR, 0.68, hitDmg * 1.30, mDmgType, `${e.name} (Ground Cleave)`, '#b45309',0,e);
      e.skillCooldown = (4.2 + Math.random() * 1.8) * rarCdMult;
      e.atkCd = (0.85 / turboMult) * rarCdMult;
      return;
    }

    if ('orbitAng' in p) {
      const ph=p as import('../types').PhantasmMinion;
      damagePhantasm(ph,hitDmg,mDmgType);
      if (hasEchoist) damagePhantasm(ph,hitDmg*.55,mDmgType);
      e.atkCd=(.72/turboMult)*echoCdMult*rarCdMult;
      return;
    }
    if (p.totemKind) {
      damageTotem(p as TotemInstance,hitDmg,{dmgType:mDmgType});
      e.atkCd = (0.72 / turboMult) * echoCdMult * rarCdMult;
      if (hasEchoist) damageTotem(p as TotemInstance,hitDmg*0.55,{dmgType:mDmgType});
      return;
    }
    const bleed=e.deliriumBoss==='omniphobia' || e.mods?.some(m=>m.id==='corrupting') ? 3.5 : 0;
    damagePlayer(hitDmg, false, { bleed,hinder:hasHinder?2.5:0,dmgType: mDmgType, attacker:e, source: `${e.name} (Fast Strike)`, extraMobCrit });
    if (runtime.mode !== 'map') return;
    if (hasEchoist) {
      damagePlayer(hitDmg * 0.55, false, { bleed,hinder:hasHinder?2.5:0,dmgType: mDmgType, attacker:e, source: `${e.name} (Echo Strike)` });
      if (runtime.mode !== 'map') return;
    }
    if (!(e.bloodCurse>0) && e.mods?.some((m: any) => m.id === 'vampiric')) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.06);
    e.atkCd = (0.72 / turboMult) * echoCdMult * rarCdMult;
    return;
  }

  if (arch === 'ranged') {
    const rDmgType = inferEnemyDmgType(e, 'ranged');
    const volleyId = ++runtime._volleySeq;
    const extraProj = (runtime.mapStats?.multiproj || 0) + (hasDeadeye ? 2 : 0);

    if ((e.skillCooldown || 0) <= 0) {
      if (Math.random() < 0.50) {
        const baseSpread = e.rarity === 'rare' ? 4 : e.rarity === 'magic' ? 3 : 2;
        const projCnt = Math.min(7, baseSpread + extraProj);
        for (let k = 0; k < projCnt; k++) {
          const a = baseA + (k - (projCnt - 1) / 2) * 0.18;
          fireEnemyProjectile(e.x, e.y, a, 385, hitDmg * 0.85, {
            hinder: hasHinder,
            life: 1.75,
            color: '#ea580c',
            r: 5.5,
            volleyId,
            dmgType: rDmgType,
            attacker:e, source: `${e.name} (Spread Shot)`,
            extraMobCrit
          });
        }
      } else {
        fireEnemyProjectile(e.x, e.y, baseA, 415, hitDmg * 0.82, {
          hinder: hasHinder,
          life: 1.7,
          color: '#f59e0b',
          r: 5.5,
          dmgType: rDmgType,
          attacker:e, source: `${e.name} (Burst Shot)`
        });
        e.burstLeft = e.rarity === 'rare' ? 2 : 1;
        e.burstTimer = 0.14;
        e.burstAngle = baseA;
      }
      e.skillCooldown = (3.8 + Math.random() * 1.8) * rarCdMult;
      e.atkCd = (1.05 / turboMult) * echoCdMult * rarCdMult;
    } else {
      const projCnt = Math.min(6, 1 + extraProj);
      for (let k = 0; k < projCnt; k++) {
        const a = baseA + (k - (projCnt - 1) / 2) * 0.20;
        fireEnemyProjectile(e.x, e.y, a, 395, hitDmg, {
          hinder: hasHinder,
          life: 1.75,
          color: '#f43f5e',
          r: 5.5,
          volleyId,
          dmgType: rDmgType,
          attacker:e, source: `${e.name} (Quick Shot)`,
          extraMobCrit
        });
      }
      if (hasEchoist) {
        fireEnemyProjectile(e.x, e.y, baseA, 425, hitDmg * 0.55, {
          hinder: hasHinder,
          life: 1.7,
          color: '#a78bfa',
          r: 5.5,
          dmgType: rDmgType,
          attacker:e, source: `${e.name} (Echoist Bolt)`
        });
      }
      e.atkCd = (0.95 / turboMult) * echoCdMult * rarCdMult;
    }

    if (e.canStrafe && !(e.burstLeft > 0)) {
      const sDir = pickStrafeDirection(e, p.x, p.y);
      if (sDir) {
        e.strafeDir = sDir;
        e.aiState = 'strafe';
        e.aiTimer = 0.45 + Math.random() * 0.40;
      }
    }
    return;
  }

  // Caster archetype
  const cDmgType = inferEnemyDmgType(e, 'ranged');
  const volleyId = ++runtime._volleySeq;
  const extraProj = (runtime.mapStats?.multiproj || 0) + (hasDeadeye ? 2 : 0);

  if ((e.skillCooldown || 0) <= 0) {
    if ((e.rarity === 'magic' || e.rarity === 'rare') && Math.random() < 0.42) {
      const ringCount = e.rarity === 'rare' ? 8 : 6;
      for (let k = 0; k < ringCount; k++) {
        const a = baseA + (k / ringCount) * Math.PI * 2;
        fireEnemyProjectile(e.x, e.y, a, 230, hitDmg * 0.85, {
          hinder: hasHinder,
          life: 2.0,
          color: '#9333ea',
          r: 7.5,
          volleyId,
          dmgType: cDmgType,
          attacker:e, source: `${e.name} (Arcane Nova)`
        });
      }
    } else {
      const aoeR = e.rarity === 'rare' ? 88 : e.rarity === 'magic' ? 76 : 66;
      const delay = 0.85 + Math.random() * 0.30;
      spawnEnemyTelegraph(p.x, p.y, aoeR, delay, hitDmg * 1.25, cDmgType, `${e.name} (Arcane Eruption)`, '#7e22ce',0,e);
    }
    e.skillCooldown = (4.5 + Math.random() * 2.0) * rarCdMult;
    e.atkCd = (1.55 / turboMult) * echoCdMult * rarCdMult;
  } else {
    const projCnt = Math.min(5, 1 + extraProj);
    for (let k = 0; k < projCnt; k++) {
      const a = baseA + (k - (projCnt - 1) / 2) * 0.24;
      fireEnemyProjectile(e.x, e.y, a, 265, hitDmg, {
        hinder: hasHinder,
        life: 2.1,
        color: '#a855f7',
        r: 9,
        volleyId,
        dmgType: cDmgType,
        attacker:e, source: `${e.name} (Arcane Orb)`,
        extraMobCrit
      });
    }
    if (hasEchoist) {
      fireEnemyProjectile(e.x, e.y, baseA, 295, hitDmg * 0.55, {
        hinder: hasHinder,
        life: 2.0,
        color: '#c084fc',
        r: 8,
        dmgType: cDmgType,
        attacker:e, source: `${e.name} (Echoist Orb)`
      });
    }
    e.atkCd = (1.55 / turboMult) * echoCdMult * rarCdMult;
  }

  if (e.canStrafe) {
    const sDir = pickStrafeDirection(e, p.x, p.y);
    if (sDir) {
      e.strafeDir = sDir;
      e.aiState = 'strafe';
      e.aiTimer = 0.45 + Math.random() * 0.40;
    }
  }
}
