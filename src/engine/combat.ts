import { areaItemLevel } from './campaign/area';
import { current as arcana, reviveArcana, warded, tarotDeath } from './leagues/arcana';
import { INCREASE_RATIO } from './skillDamage';
import { onCast,targetEffects,hitEvents,killEvents,chaosBonuses,resistanceLoss,targetMemory } from './passiveCombat';
import { HIT_TAKEN_AS, UNIQUE_EFFECTS } from '../data/uniqueEffects';
import { applyUniqueHit, onUniqueDamageTaken, onUniqueKill, uniqueHitMultiplier } from './uniqueEffects';
import { gloriousMadness } from '../state/uniqueModifiers';
import { mark as remember,remaining,recent,ready,counters,heal } from './passiveEvents';
import { evalLinear, skillAtLevel, wandCounts, wandQuality } from '../data/skillLevels';
import { calculateSkillDamage } from './skillDamage';
import { CURSE_BLASTS } from '../data/curses';
import { endDeathCurses, spreadShatterCurses, passiveCurse, triggerHitCurses, alchemistGround, castCurse, getEnemyCurseModifiers, splitProjectile } from './curses';
import { witherMultiplier, curseTaken } from './curseModifiers';
import { castActive, castModifiers, ground, recordRemnant } from './activeSkills';
import { cutCooldown, nearbyTargets } from './ascendancyEffects';
import { addBlades } from './bladeVortex';
import type { Enemy, KillExplosion, SupportDef, TotemInstance } from '../types';
import { keepBrandEnergy, placeBrand, recallBrands,rememberBrandHit } from './brands';
import { addWither, impulse, startChannel, supportHit } from './supportEffects';
import { fireFocusedBallistas, damageTotem, placeTotems, totemParams } from './totems';
import { weaponError } from '../data/weapons';
import { effectiveSkillLevel, grantGemXp, reconcileEnergy } from '../state/gems';
import { attackInterval, cocLinks, cocTiming, nextCocSpell } from './castOnCrit';
import { onMirageKill } from './leagues/mirage';
import { wishAmount } from '../data/mirage';
import { dropBossMap, encounterRunning, inOpenMap, portalText, rollMonsterMap, sideAreaName } from './openMap';
import { awakeningProtects, bankLoot, banksLoot, onDeepEchoDeath, onMapCleared } from './leagues/deepEchoes';
import { onDeepEchoEnemyKilled, releaseExile } from './leagues/deepEchoNodes';
import { deliriousPct, deliriumDamage, deliriumMitigation, onDeliriumEnemyKilled, reviveInSimulacrum } from './leagues/delirium';
import { simulation } from './clock';
import { linkedMedium } from '../state/mediums';
import { BASE_MONSTER_DAMAGE_T1, MAX_PLAYER_LEVEL } from '../data/constants';

import { ENEMY_ARCHETYPES, ENEMY_CHAOS_HIT_MULT, RARITY_SKILL_CD_MULT } from '../data/enemyArchetypes';

import { RARE_MODS } from '../data/rareMods';

import { ADDED_ELEMENTAL } from '../data/mapMods';
import { ARC_DAMAGE_PER_CHAIN, CONTAGION_MIN_SPREAD_SECONDS, overloadTargets, SKILLS } from '../data/skills';
import { gainPressure, gainVirulence, heraldKill } from './heralds';
import { echoWisps, summonWisps } from './sacredWisps';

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
import { SECRET_REALM_LOOT } from '../data/secretRealm';
import { onSecretRealmBossKilled, rollSecretRealm } from './leagues/secretRealm';
import { addEnemy, isWalkable, movementLanding } from './placement';

import { getPetBonuses } from './pactspirits';

import { bulk, findEnemiesNear, hitEnemiesInRadius } from './spatial';

import { spawnFloater, spawnParticles } from './update';

import { projectileCue } from '../render/combatCues';
import { twisterFields, twisterLifetime } from './echoTwister';
import { audio } from '../render/audio';

import { makeItem, normalizeItem, rollVaalImplicit } from '../state/items';

import { calcPoeXpMultiplier, getDeathXpLossPct, getEffectiveXpMonsterLevel, getMonsterBaseXp, getXpForNextLevel, saveGame } from '../state/save';

import { applyHitAilments, elementalCount, legacyScorch, protection, spread, taken } from './ailments';
import { MAX_DODGE, armorReduction, skillBaseCrit, avoidsSlow, spellsDisabled, withArea, AILMENT_BASE, computeSkillCastParams, getElemBaseDmg, getPlayerStats, scaleDmgMap, winterOrbMaxStages } from '../state/stats';
import { castDamage } from './damagePipeline';

import { resetCurseSupports, clearBladeVortex, resetSupportEffects, runtime, state } from '../state/store';

import { recordCurrencyDrop, recordEnemyKill, recordPlayerDeath } from '../state/tracker';

import { recomputeDummyDps, recordDropFeed, showLootBanner, updateHUD } from '../ui/hud';

import { openModal } from '../ui/modals/modalManager';



import { emit } from '../events';
import { ascendancyFlags } from './ascendancy';
import { campaignCap, campaignXp, onCampaignKill } from './campaign/encounter';
import { absorbAscendancyDamage, armorMultiplier, ascCombat, empoweredSlam,
  handleLeech, mitigateElements, isElite, onAscendancyHit, persistentDummy, queueAftershocks } from './ascendancyEffects';

const FLAME_DASH_WALL_GAP = 14;

export function getSkillSockets(sid) {
  return Math.max(1, Math.min(5, (state.skillSockets && state.skillSockets[sid]) || 1));
}

export function spawnPhantasm(x: number, y: number, dur = 15): void {
  if (!Array.isArray(runtime.phantasms)) runtime.phantasms = [];
  const p = runtime.player;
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
    id,
    x: Number.isFinite(x) ? x : p.x,
    y: Number.isFinite(y) ? y : p.y,
    life: dur,
    maxLife: dur,
    fireCd: 0.25 + Math.random() * 0.25,
    orbitAng: Math.random() * Math.PI * 2
  });
}

export function getSuppProjMods(supps: string[], st: Record<string, any>, sk?:typeof SKILLS[string], fromTotem=false) {
  const defs = getSupportDefs(supps);
  let extraProj = st.extraProj || 0;
  if(fromTotem) extraProj+=Number(st.tree.m('totem_2'))+Number(st.tree.has(53757)&&!!st.tree.attached);
  if(sk?.tags.includes('Bow')) extraProj+=st.gear.arrow||0;
  let extraPierce = st.seqProjPierce || 0;
  let supportChains = 0;
  let fork = (st.projFork || 0) > 0;
  let nova = false;
  const randomDirection = !!st.uniques?.has('nimis');
  let barrage = false;
  let volley = false;
  let canReturn = false;
  let returnDamageMult = 0.50;
  for (const g of defs) {
    if (g.pinpoint) extraProj += (runtime.player.intensityStacks||0)*g.pinpoint.projPerStack;
    if (g.extraProj) extraProj += g.extraProj;
    if (g.extraPierce) extraPierce += g.extraPierce;
    if (g.extraChains) supportChains += g.extraChains;
    if (g.fork) fork = true;
    if (g.nova) nova = true;
    if (g.barrage) barrage = true;
    if (g.volley) volley = true;
    if (g.returningProjectiles) {
      canReturn = true;
      returnDamageMult = g.returningProjectiles.returnDamageMult;
    }
  }
  if (randomDirection) { canReturn = true; returnDamageMult = 1; }
  const forkDepth = fork ? defs.find(g=>g.fork)?.forkDepth??1 : 0;
  const speedMult = Math.max(0.35,1+defs.reduce((n,g)=>n+(g.projSpeedPct||0),0)/100);
  // Storm Brand gains tree chains but excludes projectile-only gear and ascendancy bonuses.
  const extraChains = (sk?.id==='storm_brand' ? st.tree?.passiveChains || 0 : st.projChain || 0) + supportChains;
  // Chain and Fork supports replace an innate pierce, which would otherwise always come first.
  const replacesPierce = supportChains>0 || defs.some(g=>g.fork);
  return { replacesPierce, forkDepth, speedMult, randomDirection, radial:!!st.uniques?.has('sire_shards'), extraProj, extraPierce, extraChains, fork, nova, barrage, volley, canReturn, returnDamageMult };
}

/** Share of a self-inflicted physical hit that gets through, by the same rules as a monster hit. */
const selfHitTaken = st => 1-Math.min(st.maxPhysDr,armorReduction(st.armor)+(st.physDr||0)+st.jadeDr)/100;

export function projectileCount(base:number, extra:number, nova:boolean, minimum=8) {
  const count = Math.max(1,base+extra);
  return nova ? Math.max(minimum,count+5) : count;
}

export function projectileSpeedMultiplier(mods:ReturnType<typeof getSuppProjMods>, st) {
  return mods.speedMult * (st.shrineProjSpeedMult || 1) * (1 + ((st.seqProjSpd || 0)+(st.gear.projectileSpeed || 0)) / 100);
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
  const count = projectileCount(baseCount,pMods.extraProj,pMods.nova,minNovaCount);

  const randomAngle = () => Math.random() * Math.PI * 2;
  if (pMods.barrage && !pMods.nova && !pMods.radial && count > 1) {
    const firstAngle = pMods.randomDirection ? randomAngle() : ang;
    const firstExtra = buildExtra ? buildExtra(0, firstAngle, count) : {};
    runtime.projectiles.push({
      x: ox, y: oy, vx: Math.cos(firstAngle) * spd, vy: Math.sin(firstAngle) * spd,
      dmg, dmgMap: { ...dmgMap }, elem, supps, skillId, isTriggered, color,
      life, ignited: false, pierces, originX: ox, originY: oy,
      canReturn, returning: false, returnDamageMult, chains, fork, forkDepthRemaining:pMods.forkDepth, hitSet: new Set(),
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
        pierces, canReturn, returnDamageMult, chains, fork, extraFields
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
      // Keep one aimed arrow when extra projectiles make the fan even.
      if (!SKILLS[skillId]?.tags.includes('Bow') || i !== count/2)
        a = ang + (i - (count - 1) / 2) * spread;
    }
    const extra = buildExtra ? buildExtra(i, a, count) : {};
    runtime.projectiles.push({
      x: px, y: py, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
      dmg, dmgMap: { ...dmgMap }, elem, supps, skillId, isTriggered, color,
      life, ignited: false, pierces, originX: px, originY: py,
      canReturn, returning: false, returnDamageMult, chains, fork, forkDepthRemaining:pMods.forkDepth, hitSet: new Set(),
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

/** Tells the renderer how long one swing or cast takes. Cooldowns longer than the action itself do not slow it. */
function startAction(skillId: string, sk, { isAttack, stepCd }) {
  const p = runtime.player, instant = !isAttack && (sk.type.startsWith('dash_') || ['phase_run', 'rf'].includes(sk.type) || skillId === 'brand_recall');
  p.action = {
    count: (p.action?.count || 0) + 1, skillId, kind: !isAttack ? 'spell' : sk.tags.includes('Slam') ? 'slam' : 'attack',
    melee: sk.tags.includes('Melee'), duration: instant || !(stepCd > 0) ? .4 : Math.min(1.6, stepCd)
  };
}

export function castSkill(skillId, tx, ty, isTriggered=false, triggerOrigin=null, dmgScale=1, opts: Record<string, any> = {}) {
  combatRevision++;
  let sk = SKILLS[skillId];
  // A stunned player uses nothing at all, movement skills included. Totems and running effects go on.
  if (!isTriggered && runtime.player.stunT > 0) return false;
  if (!sk || (['arcanist_brand','brand_recall'].includes(skillId) && (isTriggered || opts.fromMedium))) return;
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
  const st = withArea(getPlayerStats(),opts.triggerAreaPct);
  const p = runtime.player;
  const useSupps = !isTriggered || !!opts.keepSupps || !!sk.bv;
  let rawSupps = useSupps ? linked : [];
  if (opts.fromArcanistBrand) rawSupps = rawSupps.filter(id=>!['coc','spell_echo','unleash','spell_totem'].includes(id));
  if (!isTriggered && !opts.fromMedium) emit('skill-cast', skillId);
  const skLvl = effectiveSkillLevel(skillId, st, rawSupps);
  sk = skillAtLevel(sk,skLvl,state.equippedGems?.[skillId]?.active.quality);
  const castParams = computeSkillCastParams(skillId, st, rawSupps, skLvl);
  const supps = useSupps ? castParams.supps : [];
  const suppDefs = getSupportDefs(supps);
  const isMovement = sk.type.startsWith('dash_');
  const timedMovement = castParams.isMovement && !sk.cd;
  if (isTriggered && skillId==='frostblink' && runtime.skillCds[skillId]>0) return;
  if (castParams.isSpell && spellsDisabled(st)) {
    if (!isTriggered && !opts.fromMedium && performance.now()-lastWeaponWarning > 1200) {
      lastWeaponWarning = performance.now();
      showLootBanner("Gruthkul's Pelt disables your Spells",'text-rose-300');
    }
    return false;
  }
  const maxCharges = castParams.maxCharges || 1;
  const cooling = maxCharges > 1 ? (runtime.skillCharges?.[skillId] ?? maxCharges) <= 0 : (runtime.skillCds[skillId] || 0) > 0;
  const bypass = skillId==='cold_snap' && !(p.snapLock>0) && cooling && (p.charges?.frenzy || 0) > 0;
  const summon = !isTriggered && totemParams(skillId,st,castParams);
  if (!isTriggered && (summon || sk.type==='brand') && p.freezeT>0) return false;
  if (summon && summon.cap<=0) {
    spawnFloater(p.x,p.y-40,'Max Totems: 0','#fbbf24',false);
    return false;
  }

  if (!isTriggered) {
    if (timedMovement && runtime.skillChargeUseLock?.[skillId]>0) return;
    if (maxCharges > 1) {
      if (!runtime.skillCharges) runtime.skillCharges = {};
      if (!runtime.skillChargeMax) runtime.skillChargeMax = {};
      if (!runtime.skillChargeUseLock) runtime.skillChargeUseLock = {};
      const previousMax = runtime.skillChargeMax[skillId];
      if (previousMax && previousMax < maxCharges && runtime.skillCharges[skillId] != null) {
        runtime.skillCharges[skillId] += maxCharges - previousMax;
      }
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
    runtime.effects.push({mine:true, type:'nova', x:p.x, y:p.y, r:sk.range*castParams.aoeMult, life:0.30, maxLife:0.30, color:sk.color });
    spawnFloater(p.x, p.y - 42, p.rfActive ? '\uE11F RIGHTEOUS FIRE ON' : 'RIGHTEOUS FIRE OFF', '#fb923c', true);
    if (state.ascendancyId) emit('ASCENDANCY_SKILL_USED',{sk,tx,ty,damage:0});
    if (p.rfActive) audio.playFire(); else audio.playAshBurn();
    return;
  }

  let manaCost = isTriggered ? 0 : castParams.manaCost;
  let spentMana = false;
  function pay(manaCost:number,castParams) {
    if (!manaCost) return true;
    if (st.skillsCostEs) {
      if (p.es < manaCost) return false;
      p.es -= manaCost;
      return true;
    }
    const bloodCost = st.asc.sanguimancy ? manaCost*0.5 : 0;
    if (bloodCost && p.hp <= bloodCost) return;
    if (st.asc.pyromanticPact) {
      const a = ascCombat();
      a.flame += manaCost;
      if (a.flame >= st.effectiveMaxMp) {
        a.flame = 0;
        damagePlayer(st.fullLife*0.15,true,{dmgType:'fire',source:'Infernal Flame'});
        if (p.hp<=0 || a.grid!==runtime.grid) return;
      }
    } else if (opts.fromMedium && !st.manaless) {
      // Outside Pyromantic Pact, mediums require full mana even with life or ES substitution.
      if (p.mp < manaCost) return;
      p.mp -= manaCost;
      spentMana = true;
    } else if (castParams.costsLife) {
      const hpCost = Math.max(1, Math.round(manaCost * 0.75));
      if (p.hp <= hpCost + bloodCost + 1) return;
      p.hp -= hpCost;
      p.lifetapT = 4.0 * castParams.durMult;
    } else if (st.keystones.has('blood_magic')) {
      const hpCost = Math.max(1, Math.round(manaCost * 0.5));
      if (p.hp <= hpCost + bloodCost + 1) return;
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
    p.hp -= bloodCost;
    return true;
  }
  const beforeMana=p.mp;
  // Take turns while mana is short, or the cheaper held skill would spend it first every time.
  const usesMana = opts.held && manaCost>0 && !st.skillsCostEs && !castParams.costsLife && !st.keystones.has('blood_magic');
  if (usesMana && runtime.manaWaiting && runtime.manaWaiting!==skillId
      && !isMovement && !castParams.isMovement && !sk.tags.includes('Channelling')) return;
  if (!pay(manaCost,castParams)) {
    // A skill that costs more than the whole pool must not block the others.
    if (usesMana && (runtime.manaWaiting ?? skillId)===skillId) runtime.manaWaiting = p.mp<manaCost && manaCost<=st.effectiveMaxMp ? skillId : null;
    return;
  }
  if (!isTriggered && runtime.manaWaiting===skillId) runtime.manaWaiting = null;
  dmgScale*=onCast(st,sk,castParams,opts,isTriggered,beforeMana-p.mp,summon,gainCharge,tx,ty);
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
  if (isTriggered && skillId==='frostblink') {
    runtime.skillCds[skillId] = runtime.skillCdMax[skillId] = castParams.stepCd + (opts.triggerCooldown || 0);
  }
  if (!isTriggered) {
    if (!runtime.skillCdMax) runtime.skillCdMax = {};
    if (timedMovement) {
      // Action time cannot be recovered or reset by cooldown modifiers.
      runtime.skillChargeUseLock ??= {};
      runtime.skillChargeUseLock[skillId] = castParams.isAttack || supps.includes('coc')
        ? attackInterval(p.attackDeadlines, skillId, simulation.tick, castParams.effectiveCd)
        : castParams.effectiveCd;
      runtime.skillCdMax[skillId] = castParams.effectiveCd;
      if (isMovement) runtime.movementGlobalCooldown = runtime.movementGlobalCooldownMax =
        Math.min(castParams.stepCd,runtime.skillChargeUseLock[skillId]);
    } else if (maxCharges > 1) {
      if (!bypass) runtime.skillCharges[skillId] = Math.max(0, (runtime.skillCharges[skillId] ?? maxCharges) - 1);
      runtime.skillChargeUseLock[skillId] = castParams.isMovement ? castParams.stepCd
        : castParams.isAttack ? attackInterval(p.attackDeadlines, skillId, simulation.tick, Math.min(0.22,castParams.effectiveCd))
        : Math.min(0.22,castParams.effectiveCd);
      if ((runtime.skillCds[skillId] || 0) <= 0) {
        runtime.skillCds[skillId] = castParams.effectiveCd;
        runtime.skillCdMax[skillId] = castParams.effectiveCd;
      }
      if (isMovement) {
        const movGcd = castParams.stepCd;
        runtime.movementGlobalCooldown = movGcd;
        runtime.movementGlobalCooldownMax = movGcd;
      }
    } else {
      runtime.skillCds[skillId] = (castParams.isAttack || supps.includes('coc')) && !isMovement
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
    if (sk.tags.includes('Channelling') || supps.includes('infused_channelling')) {
      p.channelTime = (p.channelTime || 0) + Math.max(0.15, castParams.stepCd || castParams.effectiveCd);
      p.channelDecayT = 0.55;
      if (supps.includes("infused_channelling") && p.channelTime >= 0.8) p.infusionT = 6.0 * castParams.durMult;
    }
    if (supps.includes('momentum')) {
      p.momentumStacks = Math.min(5, (p.momentumStacks || 0) + 1);
      p.momentumTimer = 4.0 * castParams.durMult;
    }
  }

  if (summon || skillId==='brand_recall') {
    if (!isTriggered) startAction(skillId, sk, { ...castParams, isAttack: false });
    if (summon) placeTotems(skillId,tx,ty,skLvl,supps,st,summon);
    else recallBrands(skLvl,st,pay);
    if (state.ascendancyId) emit('ASCENDANCY_SKILL_USED',{sk,tx,ty,damage:0,isTotemSummon:!!summon});
    return castParams;
  }

  const ox = opts.cascadeOrigin ? opts.cascadeOrigin.x : (triggerOrigin ? triggerOrigin.x : p.x);
  const oy = opts.cascadeOrigin ? opts.cascadeOrigin.y : (triggerOrigin ? triggerOrigin.y : p.y);
  const ang = Math.atan2(ty - oy, tx - ox);
  if (!isTriggered) { p.aimAng = Math.atan2(ty - p.y, tx - p.x); p.swingT = 0.2; }
  if (!isTriggered || opts.fromQueue && opts.isRepeat) startAction(skillId, sk, castParams);

  if (!isTriggered) {
    if (castParams.isAttack) fireFocusedBallistas(tx,ty);
    if (supps.includes('cwc')) startChannel(skillId,castParams.stepCd,tx,ty);
    const intensity=suppDefs.find(g=>g.intensify||g.pinpoint);
    if (intensity) {
      if (!p.intensityStacks) Object.assign(p,{intensityDistance:0,intensityX:p.x,intensityY:p.y});
      p.intensityStacks=Math.min((intensity.intensify||intensity.pinpoint).maxStacks,(p.intensityStacks||0)+1);
      castParams.aoeMult=computeSkillCastParams(skillId,st,supps,skLvl).aoeMult;
    }
    const trauma=suppDefs.find(g=>g.trauma)?.trauma;
    if (trauma) {
      p.traumaSupportStacks=Math.min(trauma.maxStacks,(p.traumaSupportStacks||0)+1);
      p.traumaSupportT=trauma.duration;
      if (runtime.mode==='map') p.hp=Math.max(1,p.hp-Math.round(trauma.selfPhysPerStack*p.traumaSupportStacks*selfHitTaken(st)));
    }
  }

  // Poet's Pen Unique: attacks trigger Arc every 300ms
  if (!isTriggered && sk.kind === 'attack' && st.uniques.has('poet') && p.poetCd <= 0) {
    p.poetCd = 0.30 / (st.cdrMult+(st.tree.m('spell_5')?.12:0));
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
    if (empoweredSlam(sk)) {
      aoeBoostMult *= 1.4;
      effDmgScale *= 1.30;
      spawnFloater(p.x,p.y-48,'Ancestral Empowerment','#fdba74',true);
    }
    if (fowGem?.cooldownBoost && (p.fistOfWarCd || 0) <= 0) {
      p.fistOfWarCd = fowGem.cooldownBoost.cooldown / st.cdrMult;
      effDmgScale *= fowGem.cooldownBoost.moreDamage;
      aoeBoostMult *= fowGem.cooldownBoost.moreAoe;
      spawnFloater(p.x, p.y - 44, '\uE122 FIST OF WAR!', '#f97316', true);
      runtime.effects.push({mine:true, type:'nova', x:p.x, y:p.y, r:Math.round((sk.range || 165) * castParams.aoeMult * aoeBoostMult), life:0.28, maxLife:0.28, color:'#f97316' });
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

  let damageStats = st;
  if(opts.fromTotemId!=null){
    const t=runtime.totems.find(o=>o.id===opts.fromTotemId);
    const bonus=st.transferred;
    const a=st.alliedAuras;
    const inherit=st.tree.a(19641)?1/3:0;
    damageStats={...damageStats,dmgPct:st.dmgPct+(bonus.dmgPct||0),
      rawFlatDmg:st.rawFlatDmg+(bonus.dmg||0)+14*(a.anger||0)*inherit,
      fireDmgPct:st.fireDmgPct+(bonus.fireDmgPct||0)+24*(a.anger||0)*inherit,
      coldDmgPct:st.coldDmgPct+(bonus.coldDmgPct||0)+28*(a.hatred||0)*inherit,
      lightDmgPct:st.lightDmgPct+(bonus.lightDmgPct||0)+28*(a.wrath||0)*inherit};
    if(t&&st.tree.has(23540)){
      const c=targetMemory(t);
      if(c.frenzyUntil>simulation.time) effDmgScale*=1+.04*c.frenzy;
    }
  }
  const modifiers=castModifiers(sk,{x:tx,y:ty});
  if (modifiers.corpse) { tx=modifiers.corpse.x; ty=modifiers.corpse.y; }
  const recalc = extra=>calculateSkillDamage(p,skillId,damageStats,supps,skLvl,
    {weaponRoll:Math.random(),dmgScale:effDmgScale,baseScale:dmgScale,fromArcanistBrand:opts.fromArcanistBrand,...extra});
  const bd = skillId==='elemental_hit' || skillId==='detonate_dead' || skillId==='forbidden_rite' ? recalc(modifiers)
    : sk.bv ? { totalDmg:0, dmgMap:null, dominantElem:sk.elem }
    : opts.fromArcanistBrand ? recalc({quality:state.equippedGems?.[skillId]?.active.quality})
    : castDamage(skillId, damageStats, supps, skLvl, effDmgScale, dmgScale);
  const baseDmg = bd.totalDmg;
  if(opts.brandSource&&!sk.doesNotHit&&st.tree.has(29861)) rememberBrandHit(opts.brandSource,baseDmg,bd.dominantElem,bd.dmgMap,supps);
  const dmgMap = bd.dmgMap;
  const elem = bd.dominantElem;

  const aoeMult = castParams.aoeMult * (st.tree.a(57175)&&sk.tags.includes('Projectile')?1.5:1) * aoeBoostMult * (opts.fromArcanistBrand ? 0.6 : 1);
  const durMult = castParams.durMult;
  const pMods = getSuppProjMods(supps, st, sk, opts.fromTotemId!=null);
  if (sk.tags.includes('Bow') && st.uniques.has('reach_council') && Math.random()<UNIQUE_EFFECTS.reachChance) pMods.extraProj += UNIQUE_EFFECTS.reachProjectiles;
  const projSpdMult = projectileSpeedMultiplier(pMods,st);
  const proxyHit = opts.fromTotemId!=null || opts.fromArcanistBrand || opts.fromWisp ? {
    ...(opts.fromWisp && {fromWisp:true}),
    fromTotemId:opts.fromTotemId,fromArcanistBrand:opts.fromArcanistBrand,
    brandedEnemyId:opts.brandedEnemyId,brandedMoreMult:opts.brandedMoreMult
  } : undefined;
  const dotDps = (dot:number) => calculateSkillDamage(p,skillId,damageStats,supps,skLvl,
    {dot,fromArcanistBrand:opts.fromArcanistBrand,dmgScale:opts.riverBurst ? dmgScale : effDmgScale}).totalDmg;
  const strike: Strike = { hits:[] };
  const hitOpts: Record<string, any> = { ...proxyHit, skLvl, isRuthless, originX: ox, originY: oy, strike };

  const slamTotem=opts.fromTotemId!=null && supps.includes('earthbreaker');
  if (slamTotem && sk.type!=='proj' && sk.type!=='trauma') {
    const reach=Math.min(Math.hypot(tx-ox,ty-oy),SUPPORT_GEMS.earthbreaker.totemTargetRange);
    triggerOrigin={x:ox+Math.cos(ang)*reach,y:oy+Math.sin(ang)*reach};
  }
  const direct = !isTriggered && !opts.isRepeat;
  const ancestralTargets = direct && !opts.fromAncestral
    ? (sk.tags.includes('Melee') ? st.tree.v.meleeTargets || 0 : 0) + suppDefs.reduce((n,g)=>n+(g.ancestralTargets||0),0)
    : 0;
  if (direct && state.ascendancyId) emit('ASCENDANCY_SKILL_USED',{sk,tx,ty,damage:baseDmg});
  const aftershock = (x:number,y:number,r:number,dmg=baseDmg,map=dmgMap,delay=0) => {
    if (sk.tags.includes('Slam')) for (const g of suppDefs) {
      if (g.triggerSkill==='crystalfall' || g.triggerSkill==='fissure') {
        const crystal=g.triggerSkill==='crystalfall';
        for (let i=0;i<(crystal ? 1 : 3);i++) {
          const angle=ang+(i-1)*0.55;
          const dist=crystal ? 0 : r*0.68;
          const life=delay+(crystal ? 0.4 : 0.15*(i+1));
          const power=dmg*(crystal ? 0.65 : 0.35);
          runtime.effects.push({mine:true,type:'nova',supportProc:g.triggerSkill,ang:angle,proxyHit,
            x:x+Math.cos(angle)*dist,y:y+Math.sin(angle)*dist,r:r*(crystal ? 0.85 : 0.6),
            color:crystal ? '#a5f3fc' : '#f97316',life,maxLife:life,dmg:power,
            dmgMap:crystal ? {phys:power/2,cold:power/2} : {fire:power}});
        }
      }
    }
    if (direct && st.asc.earthbreaker) queueAftershocks(sk,{x,y},ang,r,dmg,map,elem,supps,delay);
  };
  if (sk.type === 'wave' && sk.tags.includes('Slam')) {
    const dist = Math.min(sk.range,Math.hypot(tx-ox,ty-oy));
    aftershock(ox+Math.cos(ang)*dist,oy+Math.sin(ang)*dist,135*aoeMult);
  }

  // Trinity Keystone: alternating skill elements grants +32% More Damage
  if (!isTriggered && elem) {
    if (p.lastElem && p.lastElem !== elem && st.keystones.has('trinity')) p.trinityTimer = 4.0;
    p.lastElem = elem;
  }

  let primaryFlameDashChain: { anchorX: number; anchorY: number; ang: number; walls: any[] } | null = null;

  if (castActive({ancestralTargets,extraStages:st.tree.has(1006)?3:0,sk,skLvl,ox,oy,tx,ty,ang,baseDmg,dmgMap,elem,supps,isTriggered,hitOpts,pMods,
    projSpdMult,aoeMult,durMult,stepCd:castParams.stepCd,manual:direct && !opts.fromMedium,dotDps,recalc,aftershock})) {
    // Continue to shared repeat, cascade and support processing below.
  } else if (sk.tags.includes('Curse') || sk.type==='bane') {
    castCurse(skillId,tx,ty,skLvl,st,castParams,dmgMap.chaos || 0);
    audio.playMagic();
  } else if (sk.bv) {
    // A repeat adds a blade without replacing the original aura's damage or trigger ownership.
    const repeat = isTriggered && (opts.isRepeat || opts.fromShrineEcho);
    if (repeat && !p.bvBlades.length) return;
    addBlades(castParams, skLvl, repeat ? p.bvScale : dmgScale, isTriggered, repeat,
      opts.triggerAreaPct ? {...proxyHit,triggerAreaPct:opts.triggerAreaPct} : proxyHit);
    audio.playKnifeFan();
  } else if (sk.type === 'brand') {
    placeBrand(skillId,tx,ty,castParams,skLvl,st,opts.fromTotemId,effDmgScale,opts.triggerAreaPct);
  } else if (sk.type === 'wall') {
    const life = evalLinear(3,4.9,skLvl)*durMult;
    runtime.effects.push({mine:true,type:'wall',proxyHit,skillId,supps,x:tx,y:ty,ang:ang+Math.PI/2,len:165*aoeMult,
      life,maxLife:life,dmg:baseDmg,secondary:dotDps(sk.secondaryDot),duration:evalLinear(1,2,skLvl)*durMult,
      added:sk.wallAdded,tick:0,color:'#f97316'});
    audio.playFire();
  } else if (sk.type==='wave') {
    const ice = skillId==='glacial_cascade';
    if (ice) audio.playFrostCast(); else audio.playSlam();
    const count = ice ? 4 : 6;
    for (let i=1;i<=count;i++) {
      const dist = i*sk.range/count, life = i*.09;
      const final = ice && i===count;
      const mult = final ? 3 : 1;
      runtime.effects.push({mine:true,type:'ground_wave',x:ox+Math.cos(ang)*dist,y:oy+Math.sin(ang)*dist,
        life,maxLife:life,r:sk.aoeRadius*aoeMult*(final ? 2 : 1),color:sk.color,skillId,supps,elem,
        dmg:baseDmg*mult,dmgMap:scaleDmgMap(dmgMap,mult),proxyHit:hitOpts,isTriggered});
    }
  } else if (sk.spreadsOnDeath) {
    audio.playMagic();
    const radius = sk.range*aoeMult;
    runtime.effects.push({mine:true,type:'nova',x:tx,y:ty,r:radius,life:.3,maxLife:.3,color:sk.color});
    for (const target of nearbyTargets({x:tx,y:ty},radius,Infinity)) {
      applySkillDebuff(target,skillId,sk.elem,baseDmg,sk.baseDuration*durMult,proxyHit,radius);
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
          runtime.effects.push({mine:true, type: 'nova', x: fb.x, y: fb.y, r: rad, life: 0.26, maxLife: 0.26, color: sk.color });
          hitEnemiesInRadius(fb.x, fb.y, rad, baseDmg, elem, supps, skillId, true, isTriggered, dmgMap, hitOpts);
        });
      } else {
        const cx = triggerOrigin ? triggerOrigin.x : p.x;
        const cy = triggerOrigin ? triggerOrigin.y : p.y;
        runtime.effects.push({mine:true, type: sk.type, x: cx, y: cy, r: rad, life: 0.26, maxLife: 0.26, color: sk.color });
        audio.playShatter();
        hitEnemiesInRadius(cx, cy, rad, baseDmg, elem, supps, skillId, true, isTriggered, dmgMap, hitOpts);
      }
    } else {
      const cx = opts.cascadeOrigin ? opts.cascadeOrigin.x : (triggerOrigin ? triggerOrigin.x : (sk.type==='slam' ? p.x+Math.cos(ang)*70 : (sk.id==='rain_of_arrows'||sk.id==='meteor' ? tx : p.x)));
      const cy = opts.cascadeOrigin ? opts.cascadeOrigin.y : (triggerOrigin ? triggerOrigin.y : (sk.type==='slam' ? p.y+Math.sin(ang)*70 : (sk.id==='rain_of_arrows'||sk.id==='meteor' ? ty : p.y)));
      runtime.effects.push({mine:true, type: sk.type, skillId, ang, x: cx, y: cy, r: rad, life: 0.26, maxLife: 0.26, color: sk.color });
      if (sk.type === 'slam' || sk.id === 'meteor') audio.playSlam();
      else audio.playCombat(projectileCue(elem, sk.tags.includes('Bow'), skillId));
      hitEnemiesInRadius(cx, cy, rad, baseDmg, elem, supps, skillId, true, isTriggered, dmgMap, hitOpts);
      if (skillId==='rain_of_arrows') {
        const count = 8+pMods.extraProj;
        for (let i=0;i<count;i++) {
          const a = i*2*Math.PI/count, dist = rad*(i%3+1)*.29;
          const x = cx+Math.cos(a)*dist, y = cy+Math.sin(a)*dist;
          runtime.effects.push({mine:true,type:'nova',x,y,r:rad*.4,life:.2,maxLife:.2,color:sk.color});
          hitEnemiesInRadius(x,y,rad*.4,baseDmg,elem,supps,skillId,true,isTriggered,dmgMap,hitOpts);
        }
      }
      aftershock(cx,cy,rad);
    }
  } else if (sk.type === 'siphon') {
    const rad = sk.range * aoeMult;
    const cx = ox;
    const cy = oy;
    runtime.effects.push({mine:true, type:'siphon', x:cx, y:cy, r:rad, life:0.34, maxLife:0.34, color:sk.color });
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
    const selfDmg = Math.max(1, Math.round(owner.traumaStacks * evalLinear(6,194,skLvl) * selfHitTaken(st)));
    if (runtime.mode === 'map' && owner.hp > owner.maxHp * 0.15) owner.hp = Math.max(1, owner.hp - selfDmg);
    runtime.effects.push({mine:true, type:'slam', x:cx, y:cy, r:rad, life:0.28, maxLife:0.28, color:sk.color });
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
        type:'toxic_pod', mine:true, proxyHit, x: tx + Math.cos(pAng)*dist, y: ty + Math.sin(pAng)*dist,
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
      runtime.effects.push({mine:true, type:'beam', x1:lx, y1:ly, x2:e.x, y2:e.y, life:0.18, maxLife:0.18, color:'#fde047' });
      applyDamage(e, baseDmg, elem, supps, skillId, true, isTriggered, dmgMap, {...hitOpts,remainingChains:Math.max(0,sk.chains+pMods.extraChains-index)}, chainBatch);
      lx = e.x; ly = e.y;
    });
    if (targets.length) audio.playLightning();
  } else if (sk.type === 'flicker') {
    const searchDist = sk.range * (1 + (aoeMult - 1) * 0.45);
    let nearest = null, bestD = searchDist;
    for (const e of runtime.enemies) {
      if (e.dead || (e.inStasis && e.brokenOut)) continue;
      const dist = Math.hypot(e.x - p.x, e.y - p.y) - bulk(e);
      if (dist < bestD) { bestD = dist; nearest = e; }
    }
    let nx = p.x, ny = p.y;
    if (nearest) {
      const aTo = Math.atan2(nearest.y - p.y, nearest.x - p.x);
      const stepD = Math.max(0, bestD + bulk(nearest) - Math.max(18, nearest.r + 6));
      const candX = p.x + Math.cos(aTo) * stepD, candY = p.y + Math.sin(aTo) * stepD;
      if (isWalkable(candX, candY)) { nx = candX; ny = candY; }
      else if (isWalkable(nearest.x, nearest.y)) { nx = nearest.x; ny = nearest.y; }
    } else {
      const step = Math.min(220, searchDist * 0.5);
      ({ x: nx, y: ny } = movementLanding(p.x, p.y, ang, step));
    }
    runtime.effects.push({mine:true, type:'beam', x1:p.x, y1:p.y, x2:nx, y2:ny, life:0.20, maxLife:0.20, color:sk.color });
    if (!isTriggered || opts.autoTargetMelee) { p.x = nx; p.y = ny; p.aimAng = Math.atan2((nearest ? nearest.y : ty) - p.y, (nearest ? nearest.x : tx) - p.x); }
    const hitR = Math.round(78 * aoeMult);
    runtime.effects.push({mine:true, type:'slam', x:nx, y:ny, r:hitR, life:0.18, maxLife:0.18, color:sk.color });
    audio.playDash(); audio.playSlam();
    strike.target = nearest;
    if (nearest && !nearest.dead) applyDamage(nearest, baseDmg, elem, supps, skillId, true, isTriggered, dmgMap, hitOpts);
    aftershock(nx,ny,hitR,baseDmg*0.65,scaleDmgMap(dmgMap,0.65));
    hitEnemiesInRadius(nx, ny, hitR, baseDmg * 0.65, elem, supps, skillId, true, isTriggered, scaleDmgMap(dmgMap, 0.65), hitOpts);
  } else if (sk.type === 'god_hammer') {
    const cx = opts.cascadeOrigin ? opts.cascadeOrigin.x : (triggerOrigin ? triggerOrigin.x : tx);
    const cy = opts.cascadeOrigin ? opts.cascadeOrigin.y : (triggerOrigin ? triggerOrigin.y : ty);
    const rad = sk.range * aoeMult;
    const delay = Math.max(0.18, 0.55 * (supps.includes('less_duration') ? 0.65 : 1));
    runtime.effects.push({mine:true, type:'god_hammer', proxyHit, x:cx, y:cy, r:rad, life:delay, maxLife:delay, dmg:baseDmg, dmgMap, elem, supps, skillId, isTriggered, isRuthless, color:sk.color });
    runtime.effects.push({mine:true,type:'ground_wave',x:cx,y:cy,r:rad,life:delay+1,maxLife:delay+1,color:sk.color,
      skillId,supps,elem,dmg:baseDmg,dmgMap,proxyHit:hitOpts,isTriggered:true});
    aftershock(cx,cy,rad,baseDmg,dmgMap,delay);
    audio.playHammerCharge();
  } else if (sk.type === 'consecrate') {
    const rad = sk.range * aoeMult;
    if (direct && !opts.fromMedium) Object.assign(p,movementLanding(ox,oy,ang,Math.min(165,Math.hypot(tx-ox,ty-oy))));
    const {x:cx,y:cy} = opts.cascadeOrigin || triggerOrigin || p;
    runtime.effects.push({mine:true, type:'slam', x:cx, y:cy, r:rad, life:0.28, maxLife:0.28, color:sk.color });
    runtime.effects.push({mine:true, type:'consecrated', x:cx, y:cy, r:Math.round(175 * aoeMult), life:4.0*durMult, maxLife:4.0*durMult, color:'#fcd34d' });
    audio.playSlam();
    hitEnemiesInRadius(cx, cy, rad, baseDmg, elem, supps, skillId, true, isTriggered, dmgMap, hitOpts);
    aftershock(cx,cy,rad);
  } else if (sk.type === 'soul_scythe') {
    const rad = sk.range * aoeMult;
    const cx = opts.cascadeOrigin ? opts.cascadeOrigin.x : (triggerOrigin ? triggerOrigin.x : (p.x + Math.cos(ang)*65));
    const cy = opts.cascadeOrigin ? opts.cascadeOrigin.y : (triggerOrigin ? triggerOrigin.y : (p.y + Math.sin(ang)*65));
    runtime.effects.push({mine:true, type:'nova', x:cx, y:cy, r:rad, life:0.24, maxLife:0.24, color:sk.color });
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
    audio.playMagic();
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
    audio.playFrostCast();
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
    audio.playFrostCast();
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
    runtime.winterOrbStages = Math.min(winterOrbMaxStages(st), (runtime.winterOrbStages || 0) + 1 + bonusStages + echoStage);
    runtime.winterOrbTimer = 1.6*(1+.3*runtime.winterOrbStages)*durMult;
    runtime.winterOrbDecayTimer = 0.8 * durMult;
    runtime.winterOrbChannelTimer = Math.max(runtime.winterOrbChannelTimer || 0, Math.max(0.32, castParams.effectiveCd * 1.6));
    runtime.winterOrbSupps = [...supps];
    runtime.winterOrbAreaPct = opts.triggerAreaPct || 0;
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
      life: targetDist / spd, pierces: 9999, canReturn: false, returnDamageMult: pMods.returnDamageMult,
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
  } else if (sk.type === 'echo_twister') {
    const spd = sk.speed * projSpdMult;
    const castId = (runtime._castSeq = (runtime._castSeq || 0) + 1);
    spawnProjectilePattern({
      proxyHit,
      ox, oy, ang, baseCount: sk.proj, spd, spread: 0.22, minNovaCount: 8,
      dmg: baseDmg, dmgMap, elem, supps, skillId, isTriggered, color: sk.color,
      life: twisterLifetime(durMult), pierces: 9999, canReturn: pMods.canReturn, returnDamageMult: pMods.returnDamageMult,
      chains: 0, fork: false, pMods,
      buildExtra: (i, a) => twisterFields(i, a, castId, spd, sk.aoeRadius * aoeMult, durMult)
    });
    audio.playWindBurst();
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
  } else if (skillId==='frostblink') {
    const start = {x:p.x,y:p.y};
    const angle = Math.atan2(ty-start.y,tx-start.x);
    const range = Math.min(sk.range,Math.hypot(tx-start.x,ty-start.y));
    const end = movementLanding(start.x,start.y,angle,range);
    Object.assign(p,end,{aimAng:angle});
    audio.playDash();
    runtime.effects.push({mine:true,type:'beam',x1:start.x,y1:start.y,x2:end.x,y2:end.y,life:.22,maxLife:.22,color:sk.color});
    const r = 100*aoeMult;
    for (const at of [start,end]) {
      runtime.effects.push({mine:true,...at,type:'nova',r,color:sk.color,life:.25,maxLife:.25});
      ground(skillId,at,r,2*durMult,0,proxyHit);
      for (const e of nearbyTargets(at,r)) applyDamage(e,baseDmg,elem,supps,skillId,true,isTriggered,dmgMap,hitOpts);
    }
  } else if (isMovement) {
    if (sk.type === 'dash_flame') audio.playFire(); else audio.playDash();
    let dashAng = ang;
    let targetRange = sk.range || 280;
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
        runtime.effects.push({mine:true, type:'beam', x1:ox, y1:oy, x2:nx, y2:ny, life:0.22, maxLife:0.22, color:sk.color });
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
          strike.target = nearestTarget;
        }
      }
      ({ x: nx, y: ny } = movementLanding(p.x, p.y, dashAng, targetRange));
      runtime.effects.push({mine:true, type:'beam', x1:p.x, y1:p.y, x2:nx, y2:ny, life:0.22, maxLife:0.22, color:sk.color });
    }
    if (!isTriggered) { p.x = nx; p.y = ny; p.aimAng = dashAng; }
    if (sk.type === 'dash_leap' || sk.type === 'dash_flicker') {
      const hitR = Math.round((sk.aoeRadius || 135) * aoeMult);
      runtime.effects.push({mine:true, type:'slam', x:nx, y:ny, r:hitR, life:0.25, maxLife:0.25, color:sk.color });
      audio.playSlam();
      aftershock(nx,ny,hitR);
      hitEnemiesInRadius(nx, ny, hitR, baseDmg, elem, supps, skillId, true, isTriggered, dmgMap, hitOpts);
    } else if (sk.type === 'dash_flame') {
      hitEnemiesInRadius(nx,ny,65*aoeMult,baseDmg,elem,supps,skillId,true,isTriggered,dmgMap,hitOpts);
      const wallLen = Math.max(40, Math.hypot(nx-ox,ny-oy));
      const wall = {
        type:'wall', mine:true, skillId, supps,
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
      runtime.effects.push({mine:true, type:'nova', x:nx, y:ny, r:Math.round(68 * aoeMult), life:0.20, maxLife:0.20, color:sk.color });
      p.phaseDashT = Math.max(p.phaseDashT || 0, 2.0 * durMult);
    }
  } else if (sk.type === 'phase_run') {
    audio.playDash();
    runtime.effects.push({mine:true, type:'nova', x:p.x, y:p.y, r:Math.round(68 * aoeMult), life:0.20, maxLife:0.20, color:sk.color });
    const duration = durMult * (1 + (p.charges?.frenzy || 0));
    if (p.charges) p.charges.frenzy = 0;
    p.phaseRunT = 1.8 * duration;
    p.phaseSecondary = 0.2 * duration;
    p.phaseSpeed = evalLinear(0.3, 0.39, skLvl);
    p.phaseMore = evalLinear(0.2, 0.3, skLvl);
  } else {
    const counts = sk.arcaneMightPct && wandCounts(sk,pMods.extraProj,pMods.nova,state.equippedGems?.[skillId]?.active.quality);
    if (sk.targets || sk.cannotSplit) {
      pMods.extraProj = 0;
      pMods.nova = false;
      pMods.radial = false;
    }
    const groundLife=skillId==='caustic_arrow'?2.5:skillId==='creeping_frost'?4:0;
    const groundDps=groundLife?dotDps(sk.dot):0;
    const debuff = sk.dot && !groundLife ? {dps:dotDps(sk.dot),duration:(skillId==='essence_drain'?3.8:.6)*durMult} : undefined;
    if (skillId==='barrage') pMods.barrage=true;
    const color=skillId==='elemental_hit' ? {fire:'#fb923c',cold:'#7dd3fc',light:'#60a5fa'}[elem] : sk.color;
    const reach=groundLife?Math.min(sk.range,Math.hypot(tx-ox,ty-oy)):sk.range;
    const spd = sk.speed * projSpdMult;
    const fire = (ang:number)=>spawnProjectilePattern({
      proxyHit,
      ox, oy, ang, baseCount: sk.modsProjToTargets ? 1 : sk.proj || 1, spd, spread: 0.14, minNovaCount: 8,
      dmg: baseDmg, dmgMap, elem, supps, skillId, isTriggered, color: sk.color,
      life: reach / spd, pierces: (sk.pierces || 0) + pMods.extraPierce,
      canReturn: pMods.canReturn, returnDamageMult: pMods.returnDamageMult,
      chains: pMods.extraChains, fork: pMods.fork, pMods,
      buildExtra:()=>({color,debuff,groundLife:groundLife*durMult,groundDps,burstRadius:(sk.aoeRadius || 110)*aoeMult,
        ...(sk.explosions && {kinetic:{count:counts.explosions,spread:sk.spreadRadius*aoeMult,mult:sk.areaDamageMult}})})
    });
    let fired = true;
    if (sk.targets) {
      pMods.randomDirection = false;
      const targets = findEnemiesNear(ox,oy,reach,Infinity);
      const dummy = runtime.mode==='hideout' && runtime.props.find(p=>p.type==='dummy');
      if (dummy && Math.hypot(dummy.x-ox,dummy.y-oy)<=reach) targets.push(dummy);
      const distance = e=>(e.x-ox)**2+(e.y-oy)**2;
      targets.sort((a,b)=>distance(a)-distance(b));
      for (const e of targets.slice(0,counts.targets)) fire(Math.atan2(e.y-oy,e.x-ox));
      fired = targets.length>0;
    } else fire(ang);
    if (fired && !isTriggered) echoWisps(skillId,suppDefs,tx,ty,runtime.skillCds[skillId] || castParams.effectiveCd,st);
    if (fired) audio.playCombat(projectileCue(elem, sk.tags.includes('Bow'), skillId));
  }

  // Lightning Strike resolves its extra targets together with their projectile fans.
  if (ancestralTargets > 0 && skillId !== 'lightning_strike') {
    const searchR = Math.max(220, (sk.range || 165) * 1.25);
    const nearAnc = findEnemiesNear(p.x, p.y, searchR, 20).filter(e => !e.dead);
    let primaryId: any = null;
    let bestCursorD = Infinity;
    for (const cand of nearAnc) {
      const d = Math.hypot(cand.x - tx, cand.y - ty);
      if (d < bestCursorD) { bestCursorD = d; primaryId = cand.id; }
    }
    const extraTargets = nearAnc.filter(e => e.id !== primaryId).slice(0, ancestralTargets);
    for (const ae of extraTargets) {
      runtime.effects.push({mine:true, type:'beam', x1:p.x, y1:p.y, x2:ae.x, y2:ae.y, life:0.18, maxLife:0.18, color:'#fb923c' });
      runtime.effects.push({mine:true, type:'slam', x:ae.x, y:ae.y, r:68, life:0.20, maxLife:0.20, color:'#fb923c' });
      applyDamage(ae, baseDmg, elem, supps, skillId, true, isTriggered, dmgMap, { ...hitOpts, fromAncestral: true });
    }
    settleSplash(strike,p);
  }

  // Spell Cascade: schedule 2 overlapping casts in front of & behind target area
  if (!isTriggered && !opts.isRepeat && suppDefs.some(g => g.spellCascade)) {
    const isTargetPoint = ['contagion','cold_snap','bladefall','hexblast','detonate_dead','volatile_dead'].includes(skillId) || sk.type==='hex' || sk.id === 'meteor' || sk.type === 'wall' || sk.id === 'rain_of_arrows';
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
  if (!isTriggered && !opts.isRepeat && st.keystones.has('twin_cast') && Math.random() < 0.35) {
    spawnFloater(p.x, p.y - 42, '\uE100 TWIN CAST', '#c084fc', false);
    castSkill(skillId, tx, ty, true, { x: ox, y: oy }, 0.65 * dmgScale, { isRepeat: true, ...(primaryFlameDashChain ? { dashChain: primaryFlameDashChain } : {}) });
  }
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
  const id = nextCocSpell({ cocNext, cocCds }, sourceSkillId, links, simulation.tick, cdrMult, runtime.skillCds);
  if (!id) return;
  const { triggerAreaPct, triggerRepeatChance } = SUPPORT_GEMS.coc;
  const opts = {triggerCooldown:cocTiming(cdrMult).ms/1000,triggerAreaPct};
  castCritSpell(SKILLS[id], targetEnemy, opts);
  // Triggered casts never crit-trigger, and isRepeat blocks every other repeat source.
  if (Math.random()*100 < triggerRepeatChance) castAtCrit(SKILLS[id], targetEnemy, {...opts,isRepeat:true});
}

function castCritSpell(sp, targetEnemy, opts:Record<string,any>) {
  // Visual CoC Ring & Sound
  runtime.effects.push({mine:true, type:'coc_ring', x:targetEnemy.x, y:targetEnemy.y, r:48, life:0.22, maxLife:0.22, color:'#f43f5e' });
  spawnFloater(targetEnemy.x, targetEnemy.y - 44, `\uE102 CoC: ${sp.name}`, '#fb7185', false);
  audio.playCoC();
  if (targetEnemy.isDummy) runtime.dummyDps.cocCount++;
  castAtCrit(sp, targetEnemy, opts);
}

function castAtCrit(sp, targetEnemy, opts:Record<string,any>) {
  // Fire triggered spell for 0 mana AT the crit enemy (or from player toward enemy for projectiles)
  const origin = (sp.type === 'nova' || sp.type === 'aoe' || sp.type === 'slam')
    ? { x: targetEnemy.x, y: targetEnemy.y }
    : { x: runtime.player.x, y: runtime.player.y };
  castSkill(sp.id, targetEnemy.x, targetEnemy.y, true, origin, 1, opts);
}

export function gainCharge(type, count = 1, st = getPlayerStats()) {
  const p = runtime.player;
  if (!p.charges) p.charges = { end:0, endT:0, frenzy:0, frenzyT:0, power:0, powerT:0 };
  const maxC = type === 'end' ? st.maxEnd : type === 'frenzy' ? st.maxFrenzy : st.maxPower;
  const dur = 10 * (st.tree?.a(32947)?2:1) * (1 + ((st.chargeDurPct || 0)+(st.tree?.v[type+'Duration']||0)) / 100);
  if(count>0&&st.tree?.a(61372)&&Math.random()<.35){
    for(const k of ['end','power','frenzy']) if(k!==type){
      p.charges[k]=Math.min(k==='end'?st.maxEnd:k==='power'?st.maxPower:st.maxFrenzy,p.charges[k]+1);
      p.charges[k+'T']=10*(1+(st.chargeDurPct+(st.tree.v[k+'Duration']||0))/100);
    }
  }
  if(st.tree?.has(23540)&&count>0) for(const t of runtime.totems){
    const c=targetMemory(t);
    c[type]=Math.min(maxC,(c[type+'Until']>simulation.time?c[type]:0)+count);
    c[type+'Until']=simulation.time+dur;
  }
  const prev = p.charges[type] || 0;
  const next = Math.min(maxC, prev + count);
  if (type === 'power' && count > 0 && next >= maxC && st.uniques?.has('tulfall')) {
    p.charges.power = p.charges.powerT = 0;
    gainCharge('frenzy',1,st);
    return true;
  }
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

/** Less damage taken from hits while channelling Cyclone. */
const CYCLONE_LESS_DAMAGE_TAKEN = 0.1;

// A batch lives only for one synchronous group of hits. Gear, passives and
// timers cannot tick between targets, but hit procs can change player stats.
// Invalidate batches for nested casts, incoming damage and special kills.
let combatRevision = 0;
const hitStatInputs = [
  'rage', 'momentumTimer', 'momentumStacks', 'elusiveT', 'elusiveEffect',
  'arcaneSurgeBuffT', 'arcaneSurgeT', 'infusionT', 'fortifyT', 'fortifyStacks',
  'combatRushT', 'lifetapT', 'soulCharges', 'soulHarvStacks', 'consecratedActive',
  'windBurstT', 'phaseDashT', 'phaseRunT', 'phaseMeleeT', 'buffShrine', 'hinderT', 'swingT', 'es', 'maxEs',
  'mp', 'eoTimer', 'trinityTimer'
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

const activeDebuffs = new WeakMap<object, Record<string, {life:number, full:number, dmg:number, radius?:number, proxyHit?:Record<string,any>}>>();
// One refreshing debuff per target and skill, independent of projectile count.
export function applySkillDebuff(target,skillId,elem,dps,duration,proxyHit?,radius?:number,full=duration) {
  if (target.isDummy) target = persistentDummy(target);
  const old = activeDebuffs.get(target)?.[skillId];
  if (old?.life>0) {
    // Keep whichever has more damage left, so a weaker repeat or an expiring spread cannot replace it.
    if (old.dmg*old.life > dps*duration) return;
    old.radius = radius;
    old.life = duration;
    old.full = full;
    old.dmg = dps;
    old.proxyHit=proxyHit;
    return;
  }
  const effect = {type:'skill_dot',mine:true,target,skillId,elem,proxyHit,radius,dmg:dps,life:duration,full,tick:0};
  const effects = activeDebuffs.get(target) ?? {};
  effects[skillId] = effect;
  activeDebuffs.set(target,effects);
  runtime.effects.push(effect);
}

function spreadContagion(source:Enemy) {
  const effects = activeDebuffs.get(source);
  const contagion = effects?.contagion;
  if (!contagion?.radius || contagion.life<=0) return;
  const drain = effects.essence_drain;
  const radius = contagion.radius;
  const left = ({life,full}) => Math.min(full,Math.max(CONTAGION_MIN_SPREAD_SECONDS,life));
  runtime.effects.push({mine:true,type:'nova',x:source.x,y:source.y,r:radius,life:.2,maxLife:.2,color:SKILLS.contagion.color});
  for (const target of nearbyTargets(source,radius,Infinity)) {
    if (target===source || target.dead || target.hp<=0) continue;
    applySkillDebuff(target,'contagion','chaos',contagion.dmg,left(contagion),contagion.proxyHit,radius,contagion.full);
    if (drain?.life>0 && SKILLS.contagion.spreadsEssenceDrain) {
      applySkillDebuff(target,'essence_drain','chaos',drain.dmg,left(drain),drain.proxyHit,undefined,drain.full);
    }
  }
}

export function damageLegionShell(e: Enemy, dmg: number, isCrit = false) {
  if (e.brokenOut) return;
  e.hitFlash = 0.10;
  e.stasisHp = (e.stasisHp ?? 1) - dmg;
  spawnFloater(e.x + (Math.random()-0.5)*14, e.y - 20, Math.round(dmg), isCrit ? '#fde047' : '#e9d5ff', isCrit);
  spawnParticles(e.x, e.y, '#c084fc', 3, true);
  if (e.stasisHp <= 0) {
    if (e.stasis) return releaseExile(e);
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

/** One melee strike. Its hits are collected until settleSplash resolves the single splash. */
export type Strike = { hits:Record<string, any>[]; done?:boolean; target?:Record<string, any> };

/** Splash around the strike's chosen target, or else around the hit enemy closest to the center. */
export function settleSplash(strike:Strike | undefined, center:{x:number;y:number}) {
  if (!strike?.hits.length || strike.done) return;
  const gap = h => Math.hypot(h.x-center.x,h.y-center.y)-bulk(h.e);
  const hit = strike.hits.find(h=>h.e===strike.target) ?? strike.hits.reduce((a,b)=>gap(b)<gap(a) ? b : a);
  strike.done = true;
  strike.hits = [];
  const {e,x,y,r,supps,mult} = hit;
  runtime.effects.push({mine:true, type:'nova', x, y, r, life:0.20, maxLife:0.20, color:'#f87171' });
  const map = hit.dmgMap ? scaleDmgMap(hit.dmgMap,mult) : null;
  const batch = createHitBatch(supps);
  for (const other of findEnemiesNear(x,y,r,40)) {
    if (other!==e && !other.dead && !other.inStasis)
      applyDamage(other,hit.rawDmg*mult,hit.elem,supps,hit.skillId,hit.canCombo,hit.isTriggered,map,{...hit.hitOpts,strike:undefined},batch);
  }
}

export function applyDamage(e, rawDmg, elem, supps=[], sourceSkillId=null, canCombo=false, isTriggered=false, dmgMap=null, hitOpts: Record<string, any> = {}, batch?: ReturnType<typeof createHitBatch>) {
  if (!e || e.dead || warded(e) || (e.inStasis && e.brokenOut)) return;
  const st = batch ? batch.stats() : getPlayerStats();
  const p = runtime.player;
  const proxy = hitOpts.fromTotemId!=null;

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
  const srcSk = sourceSkillId ? st.heralds[sourceSkillId] || SKILLS[sourceSkillId] || CURSE_BLASTS[sourceSkillId] : null;
  const attack = srcSk?.kind === 'attack' || srcSk?.tags.includes('Attack');
  const melee = attack && srcSk.tags.includes('Melee');
  const bow = attack && srcSk.tags.includes('Bow');
  const isSpellHit = !srcSk?.isSecondary && !!(srcSk && (srcSk.kind === 'spell' || srcSk.isSpell || srcSk.tags?.includes('Spell')));

  const projectile = hitOpts.projectile || srcSk?.tags.includes('Projectile');
  const ambush = asc.firstStrike && e.hp > e.maxHp*0.90;
  let suppFlatCrit = 0, suppCritChanceMult = 1;
  let suppCritMulti = 0;
  let suppElusiveCritMulti = 0;
  let moreDmgVsChilled = 1;
  let maimChance = 0;
  let prolifRadius = 0;
  let suppCullThresh = 0;
  let executeThreshold = 0;
  let executeMoreDmg = 1;
  let suppLeechPct = 0;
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

  const fullHpBonus = (st.masteryFlags?.has('crit_full_hp') && !e.isDummy && e.maxHp > 0 && e.hp >= e.maxHp * 0.80) ? 12 : 0;
  let rawCrit = skillBaseCrit(srcSk, st) + (periodic ? 0 : cm.critChanceAdd*(1+st.powerCrit*0.5)) + (e.ailments?.brittleEffect || 0)*100*(1+st.powerCrit*0.5) + (isSpellHit ? st.spellCritBaseBonus : srcSk?.isSecondary ? 0 : st.attackCrit + (bow ? st.gear.bowCrit || 0 : 0)) + (srcSk?.baseCritBonus || 0) + fullHpBonus + suppFlatCrit + (asc.bullseye ? e.weakness || 0 : 0);
  const branded = hitOpts.fromArcanistBrand || srcSk?.type==='brand';
  const {has,a,m,v}=st.tree;
  const target=targetEffects(st,e,srcSk,attack,isSpellHit,projectile,branded,proxy,periodic);
  suppCritMulti+=target.multi;
  if(proxy&&has(23540)){
    const owner=runtime.totems.find(t=>t.id===hitOpts.fromTotemId);
    if(owner){const c=targetMemory(owner);if(c.powerUntil>simulation.time) rawCrit*=1+.5*c.power;}
  }
  if(a(17315)&&attack) rawCrit+=Math.max(0,8-(st.weapon?.baseCrit||st.classCrit));
  if (branded) rawCrit *= (1+(st.brandCritPct||0)/100);
  if (ambush && !srcSk?.isSecondary) rawCrit += 100;
  if (isSpellHit && (st.spellCritPct || 0) > 0) rawCrit *= (1 + st.spellCritPct / 100);
  if (!e.isDummy && Array.isArray(runtime.consecratedZones) && runtime.consecratedZones.some(cz => Math.hypot(e.x - cz.x, e.y - cz.y) <= cz.r)) {
    rawCrit *= 1.15;
  }
  rawCrit *= 1 + ((hitOpts.projectileSource?.secondForm ? 300 : 0) + (st.globalCritPct || 0) + (attack ? st.attackCritPct || 0 : 0))/100;
  if (hitOpts.projectileSource?.secondForm) suppCritMulti+=50;
  if (sourceSkillId==='power_siphon') {
    rawCrit *= 1+.1*st.effPower;
    suppCritMulti += (20+wandQuality(state.equippedGems?.power_siphon?.active.quality)/2)*st.effPower;
  }
  if (srcSk?.cullingStrike) suppCullThresh = Math.max(.1,suppCullThresh);
  rawCrit *= suppCritChanceMult*(st.critChanceMult ?? 1);
  const critChance = st.shrineDiamond && !srcSk?.isSecondary ? 100 : (st.keystones.has('rt') ? 0 : Math.max(0, Math.min(ambush ? 100 : 98,rawCrit)));
  const elusiveCritBonus = (st.elusiveEffect || 0) > 0 ? suppElusiveCritMulti : 0;
  const critMulti = st.uniques.has('ungil_harmony') ? 1 : (st.uniques.has('maligaro') ? 3 : (st.critMulti + (periodic ? 0 : cm.critMultiAdd) + (melee ? st.meleeCritMulti : 0) + (branded ? st.brandCritMulti||0 : 0) + (bow ? st.gear.bowMulti || 0 : 0) + suppCritMulti + elusiveCritBonus + (ambush ? 50 : 0)) / 100
    + ((e.ailments?.shockEffect > 0 && st.masteryFlags?.has('light_shock_crit')) ? 0.25 : 0)
    + (((e.isBoss || e.rarity === 'rare') && st.masteryFlags?.has('crit_vs_boss')) ? 0.45 : 0));
  const foresight = asc.fatefulVision && e.foresight>0;
  const isCrit = !hitOpts.fromCrawler && !periodic && !(melee&&has(31961)||attack&&has(63620)) && ((foresight && !srcSk?.isSecondary) || Math.random()*100 < critChance);
  const doubleChance = st.seqDoubleDmg;
  const doubleDmgMult = doubleChance > 0 && Math.random()*100 < doubleChance ? 2 : 1;
  let hitMult = ((dmgMap && srcSk?.baseMin!=null) || supps.includes('volatility') ? 1 : 0.9 + Math.random()*0.2) * (isCrit && !st.elementalOverload ? critMulti : 1) * doubleDmgMult;
  if (sourceSkillId==='elemental_hit') {
    const a=e.ailments;
    hitMult*=1+.1*(Number(!!a?.isIgnited)+Number(!!a?.chillEffect)+Number(!!a?.shockEffect));
  }
  if (sourceSkillId==='hexblast' && e.curses?.some(c=>c.kind==='hex')) hitMult*=2;
  if (periodic) hitMult = 1;
  hitMult*=target.more;
  if(!periodic){
    const c=counters().count;
    if(isCrit&&target.area&&a(14103)) hitMult*=1.4;
    if(isCrit&&target.marked&&a(48239)) hitMult*=1.45;
    if(isCrit&&a(46676)&&e.hp>=e.maxHp) hitMult*=1.5;
    if(isCrit&&bow&&has(49459)&&(target.chilled||e.slowT>0)) hitMult*=1.4;
    if(projectile&&a(61627)) hitMult*=1+.12*(hitOpts.projectileSource?.chains??st.projChain);
    if(projectile&&a(45313)) hitMult*=1+.45*Math.min(1,(hitOpts.distance??target.range)/700);
    if(melee&&!proxy){
      if(c.melee&&has(21210)) hitMult*=2;
      if(c.melee&&a(63490)) hitMult*=2;
      c.melee=0;
      if(a(3154)) c.elementSpell=1;
    }
  }
  if (sourceSkillId==='arc') hitMult *= 1+ARC_DAMAGE_PER_CHAIN*(hitOpts.remainingChains||0);
  if (sourceSkillId==='ground_slam') {
    const distance = Math.hypot(e.x-hitOpts.originX,e.y-hitOpts.originY);
    if (distance<180) hitMult *= 1+evalLinear(.4,.49,hitOpts.skLvl||1)*(1-distance/180);
  }
  const leapStun = sourceSkillId==='leap_slam' && e.hp>=e.maxHp;
  if (hitOpts.brandedEnemyId!=null && e.id===hitOpts.brandedEnemyId) hitMult *= hitOpts.brandedMoreMult;
  if (foresight) hitMult *= 1.3;
  const unavoidable = st.uniques.has('kongors_rage');
  if (!unavoidable && e.rogueExile?.exileId==='augustina' && Math.random()<0.2) return;
  if (e.rogueExile?.exileId === 'augustina') hitMult *= 0.75;
  hitMult *= protection(e);
  if (st.uniques.has('belt_deceiver') && Math.hypot(e.x-p.x,e.y-p.y)<=UNIQUE_EFFECTS.intimidateRadius) {
    e.intimidatedT = UNIQUE_EFFECTS.intimidateSeconds;
  }
  hitMult *= taken(e,st.uniques.has('yoke'));
  if (st.perfectAgony&&!periodic) hitMult *= 0.75;
  let elemPen=0, firePen=0, coldPen=0, lightPen=0, variance=1;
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
  if (asc.bloodBarbs && e.ailments?.bleedStacks) hitMult *= 1.2;
  if (!proxy && isSpellHit && (st.seqArcaneSurge || 0) > 0) p.arcaneSurgeT = 4.0;


  if (asc.crushingImpacts && (e.stunT>0 || e.ailments?.chillEffect > 0 || e.maimT>0)) hitMult *= 1.25;
  if (asc.implodingImpacts && e.fullyBroken) hitMult *= 1.25;
  if (asc.bloodletting && e.ailments?.bleedStacks) hitMult *= 1.25;
  if (projectile && asc.calledShots && (e.marked || cm.mark)) hitMult *= 1.15;
  if (projectile && asc.farShot) {
    const distance = hitOpts.distance ?? Math.hypot(e.x-(hitOpts.originX ?? p.x),e.y-(hitOpts.originY ?? p.y));
    hitMult *= 1 + Math.min(1,distance/450)*0.25;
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
  if (projectile && st.keystones.has('point_blank')) {
    const dist = Math.hypot(e.x - (hitOpts.originX ?? p.x), e.y - (hitOpts.originY ?? p.y));
    hitMult *= dist < 240 ? 1.4 : (dist > 420 ? 0.75 : 1.0);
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

  if (!periodic) {
    hitMult *= uniqueHitMultiplier(st,bow,Math.hypot(e.x-(hitOpts.originX ?? p.x),e.y-(hitOpts.originY ?? p.y)));
  }
  const malice = !periodic && st.uniques.has('eye_malice') && target.range<=UNIQUE_EFFECTS.maliceRadius;

  let dmg = 0;
  const pridePhysMult = st.pridePct && !e.isDummy && !e.inStasis && e.prideTime > 0
    ? 1 + st.pridePct / 100 * (1 + Math.min(1, e.prideTime / 4))
    : 1;
  const maimPhysMult = (e.maimT || 0) > 0 ? 1.15 : 1.0;
  const armored = !!e.mods?.some(m=>m.id==='armored');
  const armorMult = armorMultiplier(e,armored,st.masteryFlags.has('phys_ignore_arm'))+cm.physDrDelta/100;
  const chaosMult = (chaosBonuses(st,e).res+(e.mods?.some(m=>m.id==='toxic') ? 0.65 : 1) + cm.chaosResDelta/100) * witherMultiplier(e);
  const exposure = asc.turningOfTheSeasons && Math.hypot(e.x-p.x,e.y-p.y)<=260 ? 0.15 : 0;
  const invertElem = !!(st.masteryFlags?.has('elem_invert') && Math.random() < 0.25);
  let components = dmgMap ?? { [elem==='poison' ? 'chaos' : elem]:rawDmg };
  if(!periodic&&components.phys){
    const c=counters().count;
    if(proxy&&a(65153)) components={...components,chaos:(components.chaos||0)+.35*components.phys};
    if(attack&&a(36958)){
      const key=['fire','cold','light'][Math.floor(Math.random()*3)];
      components={...components,[key]:(components[key]||0)+.25*components.phys};
    }
    if(attack&&a(6038)&&c.chaosAttack) components={...components,chaos:(components.chaos||0)+.4*components.phys};
    if(attack&&a(13374)&&c.extraPhysical){components={...components,phys:components.phys*1.6};c.extraPhysical=0;}
    if(melee&&has(57257)){
      const previous=c.previous||0;c.previous=components.phys;c.four=(c.four||0)+1;
      if(c.four%4===0) components={...components,phys:components.phys+previous};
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
  const noPhys = onlyElements || st.uniques.has('oro_sacrifice') || (attack && st.uniques.has('dyadian'));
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
  if (components.fire && e.ailments?.isIgnited && st.uniques.has('replica_heatshiver')) {
    const gain = UNIQUE_EFFECTS.heatshiverCold;
    const base = components[AILMENT_BASE] || components;
    components = { ...components, cold:(components.cold || 0) + components.fire*gain,
      [AILMENT_BASE]:{ ...base, cold:(base.cold || 0) + (base.fire || 0)*gain } };
  }
  // Final restrictions also apply to on-hit additions from passives, curses and uniques.
  const onlyPhys = suppDefs.some(g=>g.onlyPhys);
  if (onlyPhys || suppDefs.some(g=>g.noElements)) {
    const restrict = map => ({...map,fire:0,cold:0,light:0,chaos:onlyPhys ? 0 : map.chaos});
    components = restrict(components);
    if (components[AILMENT_BASE]) components[AILMENT_BASE] = restrict(components[AILMENT_BASE]);
  }
  if (sourceSkillId==='elemental_hit' || sourceSkillId==='explosive_arrow') {
    const only=sourceSkillId==='explosive_arrow' ? 'fire' : elem;
    components={ [only]:components[only]||0, [AILMENT_BASE]:{[only]:(components[AILMENT_BASE]||components)[only]||0} };
  }
  const hit = {};
  {
    const modElemRes = !!e.mods?.some(m=>m.id==='elem_resistant') && !invertElem;
    const modStorm   = !!e.mods?.some(m=>m.id==='storm_strider') && !invertElem;
    if (e.expMods && e.expMods.length && isCrit) {
      for (const em of e.expMods) {
        if (em.danger?.critDr) hitMult *= (1 - em.danger.critDr * 0.55);
      }
    }
    const longshot = projectile && !periodic && v.longshot
      ? v.longshot * Math.min(1, Math.max(0, hitOpts.distance ?? target.range) / 700) : 0;
    let preMitSum = 0;
    for (const k of ELEM_LIST) {
      const comp = components[k] || 0;
      if (comp <= 0) continue;
      preMitSum += comp;
      const distanceBonus = longshot ? longshot * (dmgMap?.[INCREASE_RATIO]?.[k] ?? .01) : 0;
      let cDmg = comp * (target.component(k) + distanceBonus) * hitMult * curseTaken(e,cm,k,periodic,projectile);
      if (k === 'phys') cDmg *= pridePhysMult * maimPhysMult;
      if (k === 'phys') cDmg *= armorMult;
      if (k === 'fire' || k === 'cold' || k === 'light') {
        if(isSpellHit&&a(3154)&&counters().count.elementSpell) cDmg*=1.35;
        const penetration=elemPen+(v.elemPen||0)+(proxy&&!periodic?v.totemElemPen||0:0)+(k==='fire'&&target.burning&&m('fire_new1')?12:0)
          +(k==='cold'&&a(27096)&&target.range<240?20:0)+(st.gear?.[k+'Pen']||0)+(k==='fire' ? firePen : k==='cold' ? coldPen : lightPen);
        if (k==='cold' && e.ailments?.bonechill) cDmg*=1+Math.min(0.30,e.ailments.chillEffect);
        // 1 minus the enemy's resistance, before penetration.
        let resisted = resistanceLoss(e,k,st.tree)+(modElemRes && !(a(48214)&&isCrit) ? 0.60 : 1)+cm[k+'ResDelta']/100+exposure+(e.ailments?.scorchEffect||0)+(k==='fire' ? e.ailments?.combustion||0 : 0);
        if (malice && k!=='light') resisted = 1-(1-resisted)*UNIQUE_EFFECTS.maliceResistance;
        cDmg *= resisted+penetration/100;
        if (overload) cDmg *= 1.4;
        if (taming) cDmg *= 1+taming*(dmgMap?.[INCREASE_RATIO]?.[k] ?? 1/(100+st.dmgPct+st[k+'DmgPct']+(isSpellHit ? st.spellIncrease : 0)));
      }
      if (k === 'light' && modStorm) cDmg *= 0.65;
      if (k==='chaos' && sourceSkillId==='hexblast') {
        cDmg*=Math.max(...['fire','cold','light'].map(el=>{
          let mult=(modElemRes ? .6 : 1)+cm[el+'ResDelta']/100+exposure+(e.ailments?.scorchEffect||0);
          if (el==='fire') mult+=e.ailments?.combustion||0;
          if (el==='light' && modStorm) mult*=.65;
          if (!invertElem) for (const mod of e.expMods||[]) if (mod.danger?.drElem===el) mult*=1-(mod.danger.drPct||.8);
          return mult;
        }))*witherMultiplier(e);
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

  if(isSpellHit&&!proxy&&a(3154)) counters().count.elementSpell=0;
  dmg *= deliriumMitigation(e);
  // Crawler hits use enemy mitigation, but never grant player hit events or leech.
  if (hitOpts.fromCrawler) {
    if (e.inStasis) return damageLegionShell(e,dmg);
    if (e.isDummy) return recordDummyDamage(dmg);
    const absorbed = Math.min(e.es || 0,dmg);
    if (absorbed) e.es -= absorbed;
    e.hp -= dmg-absorbed;
    e.hitFlash = .1;
    spawnFloater(e.x,e.y-26,Math.round(dmg),'#86efac',false);
    if (e.hp<=0) killEnemy(e,batch,hitOpts);
    return;
  }
  if (periodic) {
    if (e.inStasis) return damageLegionShell(e,dmg);
    if (e.isDummy) recordDummyDamage(dmg);
    else {
      e.hp -= dmg;
      if (e.hp<=0) killEnemy(e,batch,{...hitOpts,isDot:true,
        killExplosion:elem==='fire' ? killExplosion(getSupportDefs(hitOpts.killSupports || []),true) : undefined});
    }
    return;
  }
  if (!periodic && dmg>0) {
    const pr = hitOpts.projectileSource;
    const debuff = hitOpts.debuff ?? pr?.debuff;
    if (debuff) applySkillDebuff(e,sourceSkillId,'chaos',debuff.dps,debuff.duration,pr?.proxyHit);
    if (pr?.wallBurn) applySkillDebuff(e,'flame_wall','fire',pr.wallBurn.secondary,pr.wallBurn.duration,{killSupports:pr.wallBurn.killSupports});
    if (sourceSkillId==='soulrend' && !proxy && p.maxEs>0) {
      p.es = Math.min(p.maxEs,p.es+.04*dmg);
      p.esLeechT = 2;
    }
  }
  if (!proxy && isCrit && st.elementalOverload && sourceSkillId) {
    (p.eoSkills ??= {})[sourceSkillId] = p.eoTimer = 8;
  }
  // Victario's roll is independent of the cooldown on ordinary charge generation.
  const charity = st.uniques.has('victario_charity') ? state.equipped.offhand.stats.frenzyOnHit || 0 : 0;
  if (charity && !proxy && !hitOpts.fromMinion && !e.isDummy && !e.inStasis && dmg>0 && Math.random()*100<charity) {
    gainCharge('frenzy',1,st);
  }
  if (!proxy && !e.isDummy && !e.inStasis && (p.chargeGenCd || 0) <= 0) {
    const pCritChance = (st.powerOnCrit || 0) + (supps.includes('pcoc') ? 40 : 0);
    const eHitChance = Math.max(0,(st.endOnHit||0)-(v.endOnHit||0)) + (supps.includes('ecom') ? 28 : 0);
    if (isCrit && pCritChance > 0 && Math.random() < Math.min(0.95, pCritChance / 100)) {
      gainCharge('power', 1, st);
      p.chargeGenCd = 0.20;
    } else if (st.frenzyOnHit > charity && Math.random() < Math.min(0.95, (st.frenzyOnHit-charity) / 100)) {
      gainCharge('frenzy', 1, st);
      p.chargeGenCd = 0.25;
    } else if (eHitChance > 0 && Math.random() < Math.min(0.95, eHitChance / 100)) {
      gainCharge('end', 1, st);
      p.chargeGenCd = 0.25;
    }
  }

  // Snapshot pre-existing ailments so a single hit cannot simultaneously apply & detonate its own combo
  const wasFrozen = !!e.ailments?.isFrozen;
  const wasShocked = e.ailments?.shockEffect > 0;
  const wasPoisoned = e.ailments?.poisonStacks > 0;

  const hasPhys  = dmgMap ? (dmgMap.phys  || 0) > 0 : elem === 'phys';
  const hasFire  = dmgMap ? (dmgMap.fire  || 0) > 0 : elem === 'fire';
  const hasCold  = dmgMap ? (dmgMap.cold  || 0) > 0 : elem === 'cold';
  const hasLight = dmgMap ? (dmgMap.light || 0) > 0 : elem === 'light';
  const hasChaos = dmgMap ? (dmgMap.chaos || 0) > 0 : (elem === 'chaos' || elem === 'poison');

  // Apply Ailments (Brutality & Elemental Focus cannot inflict Elemental ailments)
  const buffDuration = (1 + (st.skillDurationPct || 0) / 100) * (supps.includes('less_duration') ? 0.65 : 1) * (supps.includes('more_duration') ? 1.45 : 1);
  const stats = target.mod.bleedDamage||target.mod.poisonDamage||target.mod.dotDamage||hitOpts.shockRing || hitOpts.supportProc || e.curses?.length || srcSk?.ailmentStats || (asc.arterialRupture && isCrit) || (asc.bloodBarbs && isSpellHit)
    ? { ...st } : st;
  const base = variance===1 ? components[AILMENT_BASE] || components : scaleDmgMap(components[AILMENT_BASE] || components,variance);
  const baseTotal = ELEM_LIST.reduce((sum,k)=>sum+(base[k]||0),0);
  // Secondary skills inherit the original converted base, never the scaled hit.
  const secondary = (type:string, factor:number) => ({
    [type]:rawDmg*factor, [AILMENT_BASE]:{[type]:baseTotal*factor}
  });
  if(stats!==st) stats.targetMods=target.mod;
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
    if (st.uniques.has('cospri_will')) stats.poisonChance = 100;
  }
  if (asc.arterialRupture && isCrit) {
    stats.bleedChance = 100;
    stats.aggravateOnCrit = true;
  }
  if (asc.bloodBarbs && isSpellHit) stats.bleedChance = 100;
  if (hitOpts.supportProc==='fissure') stats.igniteChance=(stats.igniteChance||0)+40;
  if (hitOpts.supportProc==='crystalfall') stats.guaranteedChill=true;
  const level = srcSk && suppDefs.some(g=>g.lifeOnHitBase || g.decay || g.sacredWisps) ? effectiveSkillLevel(sourceSkillId,st,supps) : 1;
  if (!periodic && !e.inStasis && dmg>0) {
    supportHit(suppDefs,e,hit,dmg,level,proxy,hitOpts);
    if (!proxy && !hitOpts.fromWisp) summonWisps(sourceSkillId,suppDefs,supps,level,st);
  }
  const added = srcSk?.type==='rf' || srcSk?.cannotInflictAilments ? [] : applyHitAilments({ enemy:e, stats, base, hit,
    cannotShock:srcSk?.cannotShock, supports:suppDefs, skillLevel:level, crueltyPct:p.crueltyPct, isCrit, isAttack:attack, isSpell:isSpellHit, critMultiplier:critMulti, overload });
  if (!proxy && !hitOpts.fromMinion && st.heralds.herald_agony && added.some(i=>i.type==='poison')) gainVirulence(st.heralds.herald_agony);
  if (!proxy && !hitOpts.fromMinion && st.heralds.herald_of_the_hive && added.length) gainPressure(st.heralds.herald_of_the_hive,added.length);
  if(target.area&&a(39834)) targetMemory(e).area=simulation.time+4;
  if(!proxy&&!hitOpts.fromMinion&&!e.inStasis&&dmg>0) hitEvents(st,e,added,attack,isSpellHit,melee,isCrit,dmg,hit,gainCharge,srcSk?.cannotInflictAilments);
  if (srcSk?.powerChargeOnKillWindow && !periodic && !proxy && !e.inStasis && !e.isDummy && dmg>0) {
    e.siphonUntil = simulation.time+srcSk.powerChargeOnKillWindow;
    if ((e.isBoss || e.isLeagueBoss || e.rarity==='rare' || e.rarity==='unique') && Math.random()<srcSk.powerChargeOnHitRareUnique/100) gainCharge('power',1,st);
  }
  if (cm.splitCount && !srcSk?.cannotSplit && !hitOpts.cannotSplit) splitProjectile(hitOpts.projectileSource,e,cm.splitCount);
  if (cm.hasAlchemistMark && !periodic) alchemistGround(e,added);
  if (prolifRadius && !e.isDummy && !e.inStasis && added.length) {
    const pRad = prolifRadius;
    const elemental = added.filter(i=>i.type!=='poison' && i.type!=='bleed' && i.type!=='decay');
    if (elemental.length) for (const o of findEnemiesNear(e.x,e.y,pRad,Infinity)) {
      if (o!==e && !o.dead && !o.inStasis) spread(o,elemental);
    }
    if ((p.prolifFxCd || 0) <= 0) {
      p.prolifFxCd = 0.25;
      runtime.effects.push({mine:true, type:'nova', x:e.x, y:e.y, r:pRad, life:0.22, maxLife:0.22, color:'#a855f7' });
    }
  }

  // Maim on Hit
  if (maimChance > 0 && !e.isDummy && !e.inStasis && Math.random() < maimChance) {
    e.maimT = Math.max(e.maimT || 0, 4.0 * buffDuration);
  }

  // On-hit Support Buffs: Fortify, Rage, Elusive (Nightblade)
  if (!proxy && grantsFortify) {
    p.fortifyStacks = Math.min(20, (p.fortifyStacks || 0) + 4);
    p.fortifyT = 5.0 * buffDuration;
  }
  if (!proxy && (grantsRage || sourceSkillId==='cleave' || melee && st.uniques.has('admirals_arrogance')) && (p.rageGenCd || 0) <= 0) {
    p.rage = Math.min(asc.furiousWellspring ? 30 : 50, (p.rage || 0) + 3);
    p.rageGenCd = 0.4;
    p.rageDecayDelay = 4.0;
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

  if (!proxy && state.ascendancyId && !e.inStasis) onAscendancyHit(e,dmg,isCrit,isSpellHit,projectile,rawDmg,elem,dmgMap,hitOpts);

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
    triggerCastOnCrit(sourceSkillId, e, st.cdrMult+(m('spell_5')?.12:0));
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
    castCritSpell(SKILLS.ice_nova, e, {grantedByUnique:true});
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
    runtime.effects.push({mine:true, type:'nova', x:e.x, y:e.y, r:rad, life:0.28, maxLife:0.28, color:'#a855f7' });
    hitEnemiesInRadius(e.x, e.y, rad, voidDmg, 'cold', [], null, false, true, {
      cold: voidDmg * 0.5, chaos: voidDmg * 0.5,
      [AILMENT_BASE]: { cold: baseTotal * 0.225, chaos: baseTotal * 0.225 }
    });
  }

  if (dmg>0 && !e.inStasis) applyUniqueHit(st,e,added);
  if (dmg>0 && !proxy && !hitOpts.fromMinion && !e.inStasis) {
    if (isCrit && st.uniques.has('terminus_est')) gainCharge('frenzy',1,st);
    if (isCrit && st.uniques.has('kongors_rage')) remember('uniqueOnslaught',4);
    if (attack && added.some(i=>i.type==='ignite') && proc('oro_sacrifice',0.25)) gainCharge('frenzy',1,st);
    if (st.uniques.has('beacon_madness') && ready('madnessStack',1)) recent('gloriousMadness',UNIQUE_EFFECTS.madnessSeconds,true);
  }

  // PoE2 Cross-Skill Combos (requires pre-existing ailment from an earlier hit)
  // Only Frozen enemies can Shatter.
  if (canCombo && wasFrozen && (hasPhys || hasCold)) {
    spreadShatterCurses(e,st);
    if (showCombo(e.x,e.y,false)) {
      spawnFloater(e.x, e.y - 34, '\uE10C SHATTER!', '#7dd3fc', true);
      runtime.effects.push({mine:true, type:'nova', x:e.x, y:e.y, r:130, life:0.25, maxLife:0.25, color:'#7dd3fc' });
    }
    hitEnemiesInRadius(e.x, e.y, 130, rawDmg*0.9*(asc.heavySnows ? 1.4 : 1), 'cold', [], null, false, true, secondary('cold',0.9),{fromTotemId:hitOpts.fromTotemId});
    audio.playShatter();
    const shFrenzy = (st.frenzyOnShatter || 0) + (supps.includes('fcos') ? 55 : 0);
    if (!proxy && shFrenzy > 0 && Math.random() < Math.min(1, shFrenzy / 100)) gainCharge('frenzy', 1, st);
  }
  if (canCombo && wasShocked && (hasLight || isCrit)) {
    const show = showCombo(e.x,e.y,true);
    if (show) spawnFloater(e.x, e.y - 34, '\uE102 OVERLOAD!', '#fde047', true);
    const others = overloadTargets(sourceSkillId);
    findEnemiesNear(e.x, e.y, 195, others+1).filter(n=>n!==e).slice(0,others).forEach(n => {
      if (show) runtime.effects.push({mine:true, type:'beam', x1:e.x, y1:e.y, x2:n.x, y2:n.y, life:0.18, maxLife:0.18, color:'#fde047' });
      applyDamage(n, rawDmg*0.75, 'light', [], null, false, true, secondary('light',0.75), {fromTotemId:hitOpts.fromTotemId});
    });
    audio.playLightning();
  }
  if (canCombo && (hasChaos || hasFire) && wasPoisoned) {
    spawnFloater(e.x, e.y - 34, '\uE109 PLAGUE BURST!', '#4ade80', true);
    runtime.effects.push({mine:true, type:'nova', x:e.x, y:e.y, r:120, life:0.25, maxLife:0.25, color:'#4ade80' });
    hitEnemiesInRadius(e.x, e.y, 120, rawDmg*0.85, 'poison', [], null, false, true, secondary('chaos',0.85),{fromTotemId:hitOpts.fromTotemId});
    audio.playMagic();
  }

  if (isCrit) audio.playCrit();

  if (e.isDummy) {
    if (e.curse) e.curse.stored += dmg*0.15;
    if (!proxy && asc.sapOfNightmares) handleLeech(dmg*(st.leech+suppLeechPct)/100,st.keystones.has('vaal_pact') || (isCrit && st.uniques.has('acuity')),st.noEsRegen);
    const dProp = runtime.props.find(pr => pr.type === 'dummy');
    if (dProp) dProp.hitShake = 0.18;
    spawnFloater(e.x + (Math.random()-0.5)*20, e.y - 26, Math.round(dmg), isCrit ? '#facc15' : '#ffffff', isCrit);
    return;
  }

  if (e.inStasis) return damageLegionShell(e,dmg,isCrit);

  // Brutal Shrine or Ruthless Blow knockback & stun on direct hits
  if (!isTriggered && !e.isDummy && !e.inStasis && !e.stationaryTarot && ((st.shrineKnockback || 0) > 0 && !e.isBoss && !e.isLeagueBoss || hitOpts.isRuthless || leapStun)) {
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
  const execute = asc.coupDeGrace ? (e.isBoss || e.isLeagueBoss ? 0.12 : 0.20) : 0;
  const cullThresh = Math.max(a(3184)?.2:0,e.bloodCurse>0 ? 0.15 : 0,execute,suppCullThresh, (st.seqCull12 || 0) / 100);
  if (cullThresh > 0 && e.hp > 0 && e.hp <= e.maxHp * cullThresh) {
    if (e.hp < e.maxHp*execute) ascCombat().timers.execute = ascCombat().time+3;
    e.hp = 0;
    culled = true;
    if (e.rarity === 'rare' || e.isBoss || e.isLeagueBoss) {
      spawnFloater(e.x, e.y - 36, '\uE109 CULLED!', '#fb923c', true);
    }
  }
  if (e.hp <= 0 && st.uniques.has('southbound') && !e.ailments?.isFrozen) e.hp = 1;
  e._lastOverkill = (!proxy && !hitOpts.fromMinion && !culled && e.hp <= 0) ? Math.max(0, dmg - remHp) : 0;

  // Life Leech (Instant with Vaal Pact or Atziri's Acuity)
  const physHit = dmgMap ? (dmgMap.phys || 0) : elem === 'phys' ? rawDmg : 0;
  const markLeech = attack && !periodic ? cm.leechPct : 0;
  if (!proxy && !periodic && cm.mark) {
    const charge = markCharge[cm.mark];
    if (charge && Math.random()<0.05) gainCharge(charge,1,st);
    if (attack && cm.lifeOnHit) {
      p.hp = Math.min(p.maxHp,p.hp+cm.lifeOnHit);
      p.mp = Math.min(Math.max(p.mp,st.effectiveMaxMp),p.mp+cm.manaOnHit);
    }
    if (cm.hasAlchemistMark && !(p.alchemistCd>0)) {
      for (const key of ['hp','mp']) p.flasks[key] = Math.min(5,p.flasks[key]+Math.round(cm.flaskChargesOnHit));
      p.alchemistCd = 0.5;
    }
  }
  const manaGain = (attack&&has(1382)?dmg*.01:0)+(dmg*((st.gear.manaLeech || 0)+markLeech)+physHit*(st.gear.physManaLeech || 0))/100;
  if (!proxy && manaGain > 0) p.mp = Math.min(st.effectiveMaxMp,p.mp+manaGain);
  if (!proxy && !hitOpts.fromMinion && attack && st.gear.lifeOnHit) p.hp = Math.min(Math.max(p.hp,p.maxHp),p.hp+st.gear.lifeOnHit);
  if (!proxy && st.uniques.has('gluttony')) {
    p.hp = Math.min(Math.max(p.hp,p.maxHp),p.hp+UNIQUE_EFFECTS.gluttonyLifeOnHit);
    p.mp = Math.min(Math.max(p.mp,st.effectiveMaxMp),p.mp+UNIQUE_EFFECTS.gluttonyManaOnHit);
  }
  const threshold = sourceSkillId==='ground_slam' ? .75 : 1;
  const impactStun = ['ground_slam','bone_shatter'].includes(sourceSkillId) ? 200*dmg/(e.maxHp*threshold) : 0;
  const stunChance = impactStun + (st.gear.stunChance||0)+(markLeech ? cm.stunChanceAdd : 0);
  if (!isSpellHit && stunChance && Math.random()*100 < stunChance) {
    e.stunT = Math.max(e.stunT || 0,(e.isBoss ? 0.1 : 0.35)*(1+(v.stunDuration||0)/100)*(markLeech ? 2 : 1));
    if (markLeech && !proxy) p.warlordT = 3;
  } else if (markLeech && e.stunT>stunBefore) {
    e.stunT *= 2;
    if (!proxy) p.warlordT = 3;
  }
  const elementalHit = dmgMap ? (dmgMap.fire||0)+(dmgMap.cold||0)+(dmgMap.light||0) : ['fire','cold','light'].includes(elem) ? rawDmg : 0;
  const doryani = UNIQUE_EFFECTS.doryaniLeech*Number(st.uniques.has('doryani_cat'));
  const leechPct = doryani*elementalHit/Math.max(1,rawDmg) + target.leech + markLeech + st.leech + suppLeechPct + (st.gear.physLeech || 0)*physHit/Math.max(1,rawDmg);
  if (sourceSkillId==='bone_shatter' && e.stunT>stunBefore && !hitOpts.pulse) {
    const radius = 65*Math.sqrt(1+Math.min(4,1.5*e.stunT));
    runtime.effects.push({mine:true,type:'nova',x:e.x,y:e.y,r:radius,life:.2,maxLife:.2,color:'#f59e0b'});
    // Resolve these now: the stuns they apply decide which later hits of this strike pulse.
    const pulse = {...hitOpts,pulse:true}, pulseBatch = batch ?? createHitBatch(supps);
    for (const other of findEnemiesNear(e.x,e.y,radius,60)) {
      if (other!==e && !other.dead) applyDamage(other,rawDmg,elem,supps,sourceSkillId,false,true,dmgMap,pulse,pulseBatch);
    }
  }
  const owner = proxy && runtime.totems.find(t=>t.id===hitOpts.fromTotemId);
  if (owner) owner.hp = Math.min(owner.maxHp,owner.hp+dmg*leechPct/100+(attack ? st.gear.lifeOnHit||0 : 0));
  const reflected = srcSk?.cannotReflect ? 0 : dmg*(e.reflectPct || 0)/100;
  if (reflected && owner) damageTotem(owner,reflected,{isEnemy:false,dmgType:elem});
  else if (reflected && !proxy) damagePlayer(reflected,false,{dmgType:elem,source:'Reflect'});
  if (!proxy && leechPct > 0) {
    remember('leech',a(63293)||a(10143)?4:2);
    if (st.uniques.has('tanu_ahi')) tanuRush();
    if(has(24426)) p.es=Math.min(p.maxEs,p.es+dmg*leechPct/100);
    else handleLeech((asc.sapOfNightmares ? dmg : rawDmg)*leechPct/100,st.keystones.has('vaal_pact') || (isCrit && st.uniques.has('acuity')),st.noEsRegen);
  }

  spawnFloater(e.x + (Math.random()-0.5)*16, e.y - 20, Math.round(dmg), isCrit ? '#facc15' : '#f1f5f9', isCrit);
  spawnParticles(e.x, e.y, isCrit ? '#facc15' : '#ef4444', isCrit ? 5 : 2, true);
  e._lastSupps = supps;
  if (supps.includes('annihilation')) e._lastAoeMult=computeSkillCastParams(sourceSkillId,st,supps,level)?.aoeMult;


  // Only the strike itself can splash, once. settleSplash picks the primary target after all its hits.
  const strike = hitOpts.strike;
  if (meleeSplash && strike && !strike.done && !hitOpts.pulse && !hitOpts.projectile) {
    strike.hits.push({ e, x:e.x, y:e.y, r:meleeSplash.radius*(1+(st.aoe || 0)/100), rawDmg, elem, supps, skillId:sourceSkillId,
      canCombo, isTriggered, hitOpts, mult:meleeSplash.damageMult, dmgMap });
  }

  // The secondary hit carries the source owner and no trigger links.
  if (!periodic && supps.includes('void_shockwave') && (p.voidCharges??4)>0) {
    if ((p.voidCharges??4)===4) p.voidRecharge=0.75;
    p.voidCharges=(p.voidCharges??4)-1;
    const r=155*(1+(st.aoe||0)/100);
    runtime.effects.push({mine:true,type:'slam',x:e.x,y:e.y,r,life:0.3,maxLife:0.3,color:'#c084fc'});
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
      runtime.effects.push({mine:true, type:'slam', x:e.x, y:e.y, r:swR, life:0.26, maxLife:0.26, color:'#f59e0b' });
      audio.playSlam();
      hitEnemiesInRadius(e.x, e.y, swR, rawDmg * 1.65, 'phys', [], null, false, true, secondary('phys',1.65));
    }
    if (hasPrismatic && !spellsDisabled(st) && (p.prismaticBurstCd || 0) <= 0) {
      p.prismaticBurstCd = 0.5 / st.cdrMult;
      const pbElems = ['fire', 'cold', 'light'] as const;
      const chosen = pbElems[Math.floor(Math.random() * pbElems.length)];
      const pbCol = chosen === 'fire' ? '#f97316' : chosen === 'cold' ? '#38bdf8' : '#fde047';
      const pbR = Math.round(140 * (1 + (st.aoe || 0) / 100));
      const pbDmg = getElemBaseDmg(st, chosen) * 1.35 * (1 + (st.moreSpellDmg || 0) / 100);
      runtime.effects.push({mine:true, type:'nova', x:e.x, y:e.y, r:pbR, life:0.24, maxLife:0.24, color:pbCol });
      if (chosen === 'light') audio.playLightning(); else if (chosen === 'cold') audio.playFrostCast(); else audio.playFire();
      hitEnemiesInRadius(e.x, e.y, pbR, pbDmg, chosen, [], null, false, true);
    }
    if (hasPhantasm && (e.isDummy || e.rarity === 'rare' || e.isBoss || e.isLeagueBoss) && (p.phantasmSummonCd || 0) <= 0 && Math.random() < 0.20) {
      p.phantasmSummonCd = 0.4;
      spawnPhantasm(e.x, e.y, 15 * (1 + (st.skillDurationPct || 0) / 100));
    }
  }

  if (e.hp <= 0) {
    if(!proxy&&melee) recent('meleeKill',4,true);
    if(!proxy&&a(34484)) handleLeech(Math.max(0,-e.hp)*.15,false);
    killEnemy(e, batch,{...hitOpts,area:target.area,killExplosion:killExplosion(suppDefs,false)});
  }
}

function tanuRush() {
  if (Math.random()>=UNIQUE_EFFECTS.tanuChance) return;
  if (Math.random()<.5) runtime.player.adrenalineT = Math.max(runtime.player.adrenalineT || 0,UNIQUE_EFFECTS.tanuSeconds);
  else remember('uniqueOnslaught',Math.max(remaining('uniqueOnslaught'),UNIQUE_EFFECTS.tanuSeconds));
}

// Burning damage only sets off burning explosions, and hits only the others.
function killExplosion(links:SupportDef[],burning:boolean) {
  return links.find(g=>g.killExplosion && !!g.killExplosion.burning===burning)?.killExplosion;
}

function killBonuses(petIds) {
  return { lb: getLeagueBonuses(petIds), pb: getPetBonuses({ petIds }) };
}

const markCharge = {assassins_mark:'power', poachers_mark:'frenzy', warlords_mark:'end'};

export function killEnemy(e, batch?: ReturnType<typeof createHitBatch>,hitOpts:Record<string,any>={}) {
  const playerKill = (hitOpts.fromTotemId==null && !hitOpts.fromCrawler) || hitOpts.isDot;
  if (e.dead) return;
  if (!batch || e.isBoss || e.isLeagueBoss || e.rogueExile) combatRevision++;
  e.dead = true;
  if (e.tarot) tarotDeath(e);
  if (e.penanceEnergy) {
    keepBrandEnergy(e);
    e.penanceEnergy = 0;
  }
  spreadContagion(e);
  if (e.siphonUntil>=simulation.time) gainCharge('power');
  if (e.exileSummon) return;
  if (runtime.mirage) onMirageKill(e);
  if (e.rogueExile) splitExile(e);
  if (!e.isDummy) {
    recordEnemyKill(e);
    recordRemnant(e);
    if (playerKill && state.unlockedSkills.cold_snap && runtime.effects.some(f=>f.skillId==='cold_snap' && f.type==='gem_ground' &&
        Math.hypot(e.x-f.x,e.y-f.y)<=f.r) && Math.random()<.25) gainCharge('frenzy');
  }
  if (playerKill && state.ascendancyId && !e.isDummy) emit('ASCENDANCY_KILL',e);
  if (runtime.targetEnemy === e) runtime.targetEnemy = null;
  const st = batch ? batch.stats() : getPlayerStats();

  if(playerKill) killEvents(st,e,hitOpts.isDot);
  if (playerKill && !e.isDummy) onUniqueKill(st,e);
  if(!runtime._explodeDepth&&!e.isDummy&&!e.inStasis){
    const explode=(type:string,fraction:number)=>{
      runtime._explodeDepth=1;
      try{hitEnemiesInRadius(e.x,e.y,130,e.maxHp*fraction,type,[],null,false,true,null,{fromTotemId:hitOpts.fromTotemId});}
      finally{runtime._explodeDepth=0;}
    };
    if(st.tree.a(1731)&&e.ailments?.isIgnited&&Math.random()<.25) explode('fire',.2);
    if(st.tree.a(27864)&&e.ailments?.bleedStacks) explode('phys',.15);
    if(st.tree.a(37127)&&e.curses?.length&&Math.random()<.4) explode('chaos',.2);
    if(st.tree.a(38918)&&hitOpts.area) explode('fire',.12);
  }
  if (e.curses?.length) {
    const mark = getEnemyCurseModifiers(e,st).mark;
    if (playerKill && markCharge[mark]) gainCharge(markCharge[mark],1,st);
    if (playerKill && mark==='assassins_mark') {
      const p = runtime.player;
      p.hp = Math.min(p.maxHp,p.hp+35);
      p.mp = Math.min(Math.max(p.mp,st.effectiveMaxMp),p.mp+20);
    }
    if (e.ailments?.isFrozen) spreadShatterCurses(e,st);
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
    runtime.effects.push({mine:true,type:'nova',x:e.x,y:e.y,r,life:0.24,maxLife:0.24,color:'#c084fc'});
    hitEnemiesInRadius(e.x,e.y,r,e.maxHp*boom.lifePct,boom.elem,[],null,false,true,null,{fromTotemId:hitOpts.fromTotemId});
  }
  // Only the killing hit or burn counts. The burst carries no supports, so it cannot spread this effect.
  const boom = hitOpts.killExplosion as KillExplosion;
  if (boom && (runtime._explodeDepth || 0)<2 && !e.isDummy && !e.inStasis) {
    runtime._explodeDepth = (runtime._explodeDepth || 0)+1;
    try {
      runtime.effects.push({mine:true,type:'nova',x:e.x,y:e.y,r:boom.radius,life:0.24,maxLife:0.24,color:boom.elem==='fire' ? '#f97316' : '#dc2626'});
      hitEnemiesInRadius(e.x,e.y,boom.radius,e.maxHp*boom.lifePct,boom.elem,[],null,false,true,null,{fromTotemId:hitOpts.fromTotemId});
    } finally {
      runtime._explodeDepth--;
    }
  }
  // Unique On-Death Explosions (Inpulsa, Obliteration, Haemophilia) & Headhunter
  if (playerKill && st.uniques.has('death_rush')) {
    runtime.player.adrenalineT = 3;
    combatRevision++;
  }
  if (st.uniques.has('arakaali_fang') && e.ailments?.poisonStacks) {
    runtime.effects.push({mine:true, type:'nova', x:e.x, y:e.y, r:115, life:0.25, maxLife:0.25, color:'#a855f7' });
    hitEnemiesInRadius(e.x,e.y,115,e.maxHp*0.06,'chaos',[],null,false,true);
  }
  if (st.uniques.has('inpulsa') && e.ailments?.shockEffect > 0) {
    runtime.effects.push({mine:true, type:'nova', x:e.x, y:e.y, r:125, life:0.25, maxLife:0.25, color:'#38bdf8' });
    hitEnemiesInRadius(e.x, e.y, 125, e.maxHp*0.06, 'light', [], null, false, true);
  }
  const oblitChance = (st.oblitCount ?? (st.uniques.has('oblit') ? 1 : 0)) * 0.20;
  if (oblitChance > 0 && Math.random() < oblitChance) {
    runtime.effects.push({mine:true, type:'nova', x:e.x, y:e.y, r:115, life:0.25, maxLife:0.25, color:'#a855f7' });
    hitEnemiesInRadius(e.x, e.y, 115, e.maxHp*0.25, 'chaos', [], null, false, true);
  }
  if (st.uniques.has('bereks') && e.ailments) {
    const transfer = ['ignite','shock'].map(type=>e.ailments.instances
      .filter(i=>i.type===type).sort((a,b)=>b.magnitude-a.magnitude || b.remaining-a.remaining)[0]).filter(Boolean);
    for (const o of findEnemiesNear(e.x,e.y,180,Infinity)) if (o!==e && !o.dead && !o.inStasis) spread(o,transfer);
  }
  if (st.uniques.has('legacy_fury') && e.ailments?.scorchEffect) {
    runtime.effects.push({mine:true, type:'nova', x:e.x,y:e.y,r:115,life:0.25,maxLife:0.25,color:'#fb923c' });
    hitEnemiesInRadius(e.x,e.y,115,e.maxHp*0.06,'fire',[],null,false,true);
  }
  if (st.uniques.has('haemo') && e.ailments?.bleedStacks) {
    runtime.effects.push({mine:true, type:'nova', x:e.x, y:e.y, r:115, life:0.25, maxLife:0.25, color:'#ef4444' });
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
  if(!playerKill&&st.tree.a(48719)){
    p.hp=Math.min(p.maxHp,p.hp+st.lifeOnKill);
    p.mp=Math.min(st.effectiveMaxMp,p.mp+st.manaOnKill);
  }
  if (playerKill) {
    if (st.lifeOnKill > 0) {
      if (st.keystones.has('zealots_oath') && p.maxEs > 0) p.es = Math.min(p.maxEs, p.es + st.lifeOnKill);
      else p.hp = Math.min(Math.max(p.hp,p.maxHp), p.hp + st.lifeOnKill*st.lifeRecovery);
    }
    if (st.esOnKill > 0 && p.maxEs > 0) p.es = Math.min(p.maxEs, p.es + st.esOnKill);
    if (st.manaOnKill > 0) p.mp = Math.min(st.effectiveMaxMp, p.mp + st.manaOnKill);
    if (st.keystones.has('soul_harvest')) {
      p.soulHarvStacks = Math.min(10, (p.soulHarvStacks || 0) + 1);
      p.soulHarvT = 6.0;
    }
    for (const g of killSupports) {
      if (g.frenzyOnChillKill && (e.ailments?.chillEffect || e.ailments?.isFrozen) && Math.random()<g.frenzyOnChillKill) gainCharge('frenzy',1,st);
      if (g.buffOnKillShocked && e.ailments?.shockEffect) p.innervationT=4;
      if (g.devourOnKill && !(p.devourIcd>0)) {
        p.hp=Math.min(p.maxHp,p.hp+p.maxHp*g.devourOnKill.lifePct/100);
        p.mp=Math.min(st.effectiveMaxMp,p.mp+st.maxMp*g.devourOnKill.manaPct/100);
        p.devourIcd=g.devourOnKill.icd;
      }
    }
    const fKillChance = (st.frenzyOnKill || 0) + (e._lastSupps && e._lastSupps.includes('fcos') ? 25 : 0);
    const eKillChance = (st.endOnKill || 0) + (e._lastSupps && e._lastSupps.includes('ecom') ? 22 : 0);
    if (fKillChance > 0 && Math.random() < (fKillChance / 100)) gainCharge('frenzy', 1, st);
    if (eKillChance > 0 && Math.random() < (eKillChance / 100)) gainCharge('end', 1, st);
    if ((st.powerOnKill || 0) > 0 && Math.random() < (st.powerOnKill / 100)) gainCharge('power', 1, st);
    if (e._lastSupps && e._lastSupps.includes('summon_phantasm') && !e.isDummy && !e.inStasis && Math.random() < 0.50) {
      spawnPhantasm(e.x, e.y, 15 * (1 + (st.skillDurationPct || 0) / 100));
    }
  }

  // Passive Explode on Kill / Profane Bloom Keystone
  const expPct = (st.explodePct || 0) + (st.keystones.has('obliterate_key') ? 18 : 0);
  const expChance = st.keystones.has('obliterate_key') ? 0.40 : 0.28;
  runtime._explodeDepth = runtime._explodeDepth || 0;
  if (runtime._explodeDepth < 2 && (st.physicalExplosion || st.deathWalk)) {
    const phys = e.maxHp * st.physicalExplosion / 100;
    const half = e.maxHp * st.deathWalk / 200;
    runtime._explodeDepth++;
    try {
      runtime.effects.push({mine:true, type:'nova', x:e.x, y:e.y, r:120, life:0.25, maxLife:0.25, color:half ? '#f97316' : '#cbd5e1' });
      hitEnemiesInRadius(e.x,e.y,120,phys+2*half,half ? 'fire' : 'phys',[],null,false,true,{phys,fire:half,chaos:half});
    } finally {
      runtime._explodeDepth--;
    }
  }
  if (runtime._explodeDepth < 2 && expPct > 0 && Math.random() < expChance) {
    runtime._explodeDepth++;
    try {
      runtime.effects.push({mine:true, type:'nova', x:e.x, y:e.y, r:120, life:0.25, maxLife:0.25, color:'#c084fc' });
      hitEnemiesInRadius(e.x, e.y, 120, e.maxHp * (expPct / 100), 'chaos', [], null, false, true);
    } finally {
      runtime._explodeDepth--;
    }
  }

  if (runtime._explodeDepth < 2 && e.ailments?.isIgnited && st.masteryFlags?.has('fire_explode') && Math.random() < 0.12) {
    runtime._explodeDepth++;
    try {
      runtime.effects.push({mine:true, type:'nova', x:e.x, y:e.y, r:120, life:0.25, maxLife:0.25, color:'#fb923c' });
      hitEnemiesInRadius(e.x, e.y, 120, e.maxHp * 0.12, 'fire', [], null, false, true);
    } finally {
      runtime._explodeDepth--;
    }
  }

  // Gloom Shrine On-Kill Chaos Explosion (anti-loop protected)
  if (st.shrineGloom && runtime._explodeDepth < 2 && !e.isHeraldProc && !e.isDummy && !e.inStasis) {
    runtime._explodeDepth++;
    try {
      const gDmg = e.maxHp * 0.15 * (st.shrineEffectMult || 1);
      runtime.effects.push({mine:true, type:'nova', x:e.x, y:e.y, r:125, life:0.25, maxLife:0.25, color:'#6366f1' });
      hitEnemiesInRadius(e.x, e.y, 125, gDmg, 'chaos', [], null, false, true);
    } finally {
      runtime._explodeDepth--;
    }
  }

  if (playerKill && !hitOpts.fromMinion && !e.isDummy && !e.inStasis) heraldKill(e,st);
  const run = e.overrealmRole && runtime.overrealm;
  const keeper = e.overrealmRole === 'keeper';
  const quantity = run && !keeper ? run.ordinaryQuantity : 1;
  const realmLoot = runtime.secretRealm ? SECRET_REALM_LOOT : 1;
  if (e.shrineBuffId === 'shrine_covetous' && !e.isDummy && Math.random() < 0.45 * quantity) {
    const goldAmt = realmLoot * (run ? overrealmDropMult(run) : 1) * wishAmount(runtime.mirage?.wish, 'gold', Math.max(5, Math.round((10 + (runtime.monsterLevel || 1) * 3) * 0.25)));
    runtime.groundLoot.push({ kind: 'currency', curId: 'gold', amt: goldAmt, x: e.x, y: e.y, tx: e.x + (Math.random() - 0.5) * 32, ty: e.y + (Math.random() - 0.5) * 32, t: 0 });
    recordCurrencyDrop('gold', goldAmt);
  }

  spawnParticles(e.x, e.y, e.isBoss ? '#facc15' : '#f97316', e.isBoss ? 28 : 8);
  if (e.isBoss && runtime.secretRealm) onSecretRealmBossKilled(e);
  else if (e.isBoss && !runtime.campaign && !runtime.deepEcho && !runtime.mirage && !runtime.inAbyssDepths && !runtime.bossRealm) {
    const anyBossLeft = runtime.enemies.some(o => o !== e && !o.dead && o.isBoss);
    if (!anyBossLeft && runtime.mapTier >= state.maxTierUnlocked && state.maxTierUnlocked < 16) {
      state.maxTierUnlocked = Math.min(16, runtime.mapTier + 1);
      showLootBanner(`\uE134 BOSS SLAIN! TIER ${state.maxTierUnlocked} UNLOCKED!`, 'text-amber-300');
    }
    if (runtime.mode === 'map' && !runtime.mapCompleted && !anyBossLeft && typeof recordAtlasMapCompletion === 'function') {
      runtime.mapCompleted = true;
      recordAtlasMapCompletion({
        tier: runtime.mapTier || 1,
        biomeId: runtime.biome?.id || 'dunes',
        rarity: runtime.mapRarity || 'normal',
        corrupted: !!runtime.mapCorrupted
      });
      rollSecretRealm(runtime.mapTier || 1);
      onMapCleared(e);
      dropBossMap(e);
    }
  }
  if (Math.random() < 0.20*(1+(st.gear.flaskGain || 0)/100)) runtime.player.flasks.hp = Math.min(5, runtime.player.flasks.hp + 1);
  if (Math.random() < 0.20*(1+(st.gear.flaskGain || 0)/100)) runtime.player.flasks.mp = Math.min(5, runtime.player.flasks.mp + 1);

  // League Kill Hooks (Breach / Abyss / Ritual)
  onDeliriumEnemyKilled(e);
  if (typeof onLeagueEnemyKilled === 'function') onLeagueEnemyKilled(e);
  onDeepEchoEnemyKilled(e);
  onCampaignKill(e);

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
  let rawXp = runtime.campaign ? campaignXp(e) : getMonsterBaseXp(effMlvl) * rarMult;
  if (e.isAbyss) rawXp *= (1 + (lb.abyssXp || 0) + (e.isLeagueBoss && lb.abyssApex ? 1.5 : 0));
  gainXp(Math.max(1, Math.round(rawXp * (runtime.campaign ? 1 : xpMult) * (1 + (pb.xpBonus || 0)))));

  if (runtime.deepEcho?.lootless) return;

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
  if (st.asc.colossalCapacity && isElite(e)) extraIiq += 15;
  const mist=deliriousPct(e);
  extraIiq+=mist*1.2+(mist?lb.deliriumIiq*100:0);
  extraIir+=mist*2;
  const iiqMult = 1 + ((runtime.mode==='map'?runtime.mapStats.iiq:0) + st.iiq + extraIiq) / 100;
  const iirMult = 1 + ((runtime.mode==='map'?runtime.mapStats.iir:0) + st.iir + extraIir) / 100;
  if (e.rogueExile) {
    const wildIir = e.rogueExile.isBodyguard ? 0 : (lb.exileIir || 0) / 100;
    dropExileLoot(e.x, e.y, e.rogueExile, iiqMult, (iirMult + wildIir) * monster.multiplier);
  }
  for (let i = 0; i < realmLoot; i++) dropCurseSupport(e,dropMult);
  rollMonsterMap(e, iiqMult * quantity);
  // The realm spreads its extra rolls over more monsters instead of dropping them in heaps.
  const rollFor = (chance: number) => runtime.secretRealm ? chance : Number(Math.random() < chance);
  const baseRolls = e.rogueExile ? 0 : e.isBoss ? (1 + (Math.random() < 0.25 ? 1 : 0) + (pb.bossExtraRoll || 0))
    : e.isLeagueBoss ? rollFor(0.80)
    : e.rarity === 'rare' ? rollFor(0.40)
    : e.rarity === 'magic' ? rollFor(0.11)
    : rollFor(0.022);
  const exactRolls = quantity * realmLoot * (baseRolls * iiqMult * (1 + (pb.rollBonus || 0)) + (run ? run.extra / 100 : 0));
  const rolls = Math.floor(exactRolls) + (Math.random() < (exactRolls % 1) ? 1 : 0);
  const dropSource = run ? 'overrealm' : e.isDelirium ? 'delirium' : e.isBreach ? 'breach' : e.isAbyss ? 'abyss' : e.isLegion ? 'legion' : e.isExpedition ? 'expedition' : e.isAfterlight ? 'afterlight' : e.isOutlaw ? 'outlaw' : runtime.mirage ? 'mirage' : null;
  const tierBoost = (e.deliriumBoss?lb.deliriumTierBoost:0) + (pb.uniqueTierBoost || 0) + (e.isBreach ? (pb.breachTierBoost || 0) : 0) + (e.isLegion ? (lb.legionTierBoost || 0) : 0) + (e.isExpedition ? ((lb.expeditionTierBoost || 0) + (e.expUniqueBoost || 0)) : 0) + (e.isAfterlight ? (0.20 + (lb.afterlightTierBoost || 0) + (e.isGoldenWraith ? 0.35 : 0)) : 0) + (e.isOutlaw ? (lb.outlawTierBoost || 0) : 0) + (e.isBoss ? 0.6 : (e.isLeagueBoss ? (lb.breachApex ? 1.2 : 0.8) : 0));
  const bossUniqBonus = e.isBoss ? (1 + (pb.bossUniqueBoost || 0)) : 1;
  for (let i=0; i<rolls; i++) {
    // Each IIQ-scaled roll has an independent card chance, before any currency modifiers.
    const card = rollCard(Math.random, run?.cardDropBonus);
    if (card) {
      const { color, tier } = cardRarity(card);
      runtime.groundLoot.push({ kind:'card', cardId:card.id, amt:run ? overrealmDropMult(run) : 1, label:'✧ ' + card.name, color, tier,
        x:e.x, y:e.y, tx:e.x + 24, ty:e.y - 20, t:0 });
      if (passesLootFilter({kind:'card', cardId:card.id})) {
        audio.playDrop(tier);
        if (tier >= 5) showLootBanner('✧ ' + card.name, 'text-fuchsia-200');
      }
    }
    const rarityBonus = iirMult * bossUniqBonus, bonuses = { lb, pb };
    const lootOpts = {
      monster,
      source:dropSource, rarity:e.isBoss || e.isLeagueBoss ? 'boss' : e.rarity, tierBoost, petIds:activePets,
      keeper, dropMult:run ? overrealmDropMult(run) : dropMult, afterlightMods
    };
    if (banksLoot()) bankLoot({ rarityBonus, opts:lootOpts, bonuses });
    else dropLootAt(e.x, e.y, rarityBonus, lootOpts, bonuses);
  }
  if (runtime.mode === 'map' && !runtime.inAbyssDepths && !runtime.bossRealm && e.rarity === 'rare' && (runtime.mapStats?.rareCorruptUniqChance || 0) > 0 && Math.random() < runtime.mapStats.rareCorruptUniqChance * quantity) {
    if (run) dropMult = overrealmDropMult(run);
    const baseCorruptUniq = makeItem(null, 'unique', areaItemLevel()+2, tierBoost, { source: dropSource, inMirage: !!runtime.mirage });
    baseCorruptUniq.corrupted = true;
    if (Math.random() < 0.45) {
      const imp = rollVaalImplicit(baseCorruptUniq);
      if (!Array.isArray(baseCorruptUniq.implicits)) baseCorruptUniq.implicits = [];
      baseCorruptUniq.implicits.push(imp);
    }
    const ut = UNIQUE_TIERS[baseCorruptUniq.utier ?? 3];
    if (passesLootFilter({kind:'item', item:baseCorruptUniq})) {
      audio.playDrop(ut.id <= 1 ? 5 : 4, baseCorruptUniq.utier);
      if (baseCorruptUniq.utier === 0) showLootBanner(`\uE104\uE138 [CORRUPTED T0 UNIQUE] ${baseCorruptUniq.name}!`, 'text-rose-300');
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

/** `lift` marks the experience a clear hands out, which only the character receives. */
export function gainXp(amt, lift = false) {
  const leveledGems = lift ? [] : grantGemXp(state, amt), cap = campaignCap();
  if (leveledGems.length) combatRevision++;
  if (state.level < MAX_PLAYER_LEVEL && state.level < cap) state.xp += amt;
  let leveled = false;
  while (state.level < MAX_PLAYER_LEVEL && state.nextXp > 0 && state.xp >= state.nextXp) {
    state.xp -= state.nextXp; state.level++;
    reconcileEnergy(state);
    state.nextXp = getXpForNextLevel(state.level);
    if (state.level >= MAX_PLAYER_LEVEL || state.level >= cap) state.xp = 0;
    if (state.level <= 99) state.unspentPts++;
    leveled = true;
  }
  emit('gem-xp', leveledGems);
  if (leveled) {
    const st = getPlayerStats();
    runtime.player.hp = runtime.player.maxHp = st.maxHp;
    runtime.player.maxEs = st.maxEs;
    if (!st.noEsRegen) runtime.player.es = st.maxEs;
    runtime.player.mp = runtime.player.maxMp = st.effectiveMaxMp;
    runtime.effects.push({ type:'nova', x:runtime.player.x, y:runtime.player.y, r:200, life:0.6, maxLife:0.6, color:'#facc15' });
    spawnFloater(runtime.player.x, runtime.player.y - 46, state.level >= MAX_PLAYER_LEVEL ? 'LEVEL 100 (MAX)!' : `LEVEL ${state.level}!`, '#facc15', true);
    audio.playLevelUp();
    document.getElementById('levelUpToast').classList.remove('hidden');
    updateHUD(); saveGame();
  }
}

function logIncomingDamage(event: {
  source:string, dmgType:string, rawDmg:number, isDot:boolean, spell:boolean,
  block:'full'|'partial'|'none', hpDmg:number, esDmg:number, mpDmg:number
}) {
  if (runtime.mode !== 'map') return;
  const {source,dmgType,rawDmg,isDot,hpDmg,esDmg,mpDmg} = event;
  const totalTaken = mpDmg + esDmg + hpDmg;
  if (totalTaken <= 0 && event.block === 'none') return;
  const now = runtime.mapTime || 0;
  const log = runtime.damageLog;
  const last = log[log.length - 1];
  const hpAfter = Math.max(0, runtime.player.hp), esAfter = Math.max(0, runtime.player.es);
  if (isDot && last?.isDot && last.source === source && last.dmgType === dmgType && now - last.t <= 0.35) {
    last.rawDmg += rawDmg;
    last.totalTaken += totalTaken;
    last.hpDmg += hpDmg;
    last.esDmg += esDmg;
    last.mpDmg += mpDmg;
    last.t = now;
    last.hpAfter = hpAfter;
    last.esAfter = esAfter;
  } else {
    log.push({ ...event, t:now, totalTaken, hpAfter, esAfter });
  }
  while (log.length && log[0].t < now - 5) log.shift();
}

export function damagePlayer(rawDmg, isDot=false, info: Record<string, any> = {}) {
  combatRevision++;
  const p = runtime.player, st = getPlayerStats();
  if (runtime.campaign?.gatekeeper && (runtime.campaign.target.dead || runtime.campaign.gatekeeper.intro > 0)) return;
  if (runtime.realmDeath || runtime.portalGrace > 0 || arcana()?.arena?.protection>0 || runtime.leagues?.delirium?.protection>0 || awakeningProtects()) return;
  if (st.shrineInvuln) {
    if ((p._invulnMsgCd || 0) <= 0) {
      spawnFloater(p.x, p.y - 30, '\uE100 DIVINE INVULN', '#fde047', false);
      p._invulnMsgCd = 0.45;
    }
    return;
  }
  const {has,a,m,v,channel,leech,moving}=st.tree;
  const attacker=info.attacker;
  const sourceCurse = getEnemyCurseModifiers(attacker,st);
  if(!isDot&&attacker?.curses?.length&&m('curse_2')) rawDmg*=.92;
  if(a(59920)) rawDmg*=1.1;
  if (st.uniques.has('beacon_madness')) rawDmg *= 1+UNIQUE_EFFECTS.madnessTaken*gloriousMadness();
  if (st.uniques.has('oro_sacrifice') && ['phys','fire'].includes(info?.dmgType ?? 'phys')) rawDmg *= UNIQUE_EFFECTS.oroDamageTaken;
  if(a(11597)&&elementalCount(attacker?.ailments)>=2) rawDmg*=.8;
  if(a(23169)&&moving&&info.projectile) rawDmg*=.75;
  if(a(47630)&&attacker?.ailments?.chillEffect) rawDmg*=.85;
  if(a(11490)&&attacker&&runtime.brands.some(b=>Math.hypot(b.x-attacker.x,b.y-attacker.y)<200)) rawDmg*=.85;
  if(a(14603)) rawDmg*=1-.06*Math.min(4,runtime.totems.length);
  if(a(10143)&&leech) rawDmg*=.88;
  if(a(28884)&&Boolean(Math.floor(simulation.time/4)%2)===isDot) rawDmg*=.65;
  if(a(5087)&&attacker&&Math.hypot(p.x-attacker.x,p.y-attacker.y)<240) rawDmg*=.85;
  if(isDot&&has(60247)&&p.maxEs>0&&p.es>=p.maxEs) rawDmg*=.75;
  if(isDot&&has(62791)){
    const id='dot:'+info.source;
    if(!remaining(id)) remember(id+'start',1);
    remember(id,.15);
    if(remaining(id+'start')) rawDmg*=.5;
  }
  if (!isDot && p.cycloneT>0) rawDmg *= 1-CYCLONE_LESS_DAMAGE_TAKEN;
  if(channel&&has(42795)){
    const stages=runtime.effects.find(e=>e.type==='gem_channel')?.stages||runtime.winterOrbStages||0;
    rawDmg*=1-.05*Math.min(5,stages);
  }
  rawDmg *= sourceCurse.dmgDealtMult;
  const dmgType = PLAYER_DMG_TYPE_META[info?.dmgType] ? info.dmgType : 'phys';
  const source = info?.source || (isDot ? 'Damage over Time' : 'Monster Hit');
  // Reflect returns the player's own damage.
  if (!isDot && dmgType === 'chaos' && source !== 'Reflect') rawDmg *= ENEMY_CHAOS_HIT_MULT;
  const boxCurseMult = (p.strongboxCurse?.kind === 'vulnerability' && !st.purityImmune && !st.shrineImpenetrable) ? 1.25 : 1;
  let dmg = rawDmg * (p.exileVulnerability > 0 && dmgType === 'phys' ? 1.25 : 1) * boxCurseMult;

  const aegisRecovery = !isDot && st.uniques.has('aegis') ? Math.min(st.armor*0.02, p.maxEs*0.10) : 0;
  let partialBlock = false;
  if (!info?.bypassMitigation) {
    const dodgeChance = Math.min(st.maxDodge ?? MAX_DODGE, Math.max(0, st.dodge || 0));
    if (!isDot && dodgeChance > 0 && Math.random()*100 < dodgeChance) {
      spawnFloater(p.x, p.y-26, 'DODGE', '#38bdf8', false); return;
    }
    const rating=st.eva*(has(54922)?(info.projectile?2:.5):1);
    const baseEvade = rating > 0 ? Math.min(60, (rating / (rating + 320 + (runtime.monsterLevel || 1) * 18)) * 100) : 0;
    const blind=info.attacker?.blindT>0;
    const evaChance = 100-(100-baseEvade*(blind ? 1.15 : 1))*sourceCurse.accuracyMult*(blind ? 0.8 : 1);
    if (!isDot && !has(40907) && evaChance > 0 && Math.random()*100 < evaChance) {
      if(has(65210)&&ready('evadeLife',1)) heal(p,4);
      if(a(4849)&&ready('evadeHeal',1)) heal(p,8);
      if(has(35255)) p.es=Math.min(p.maxEs,p.es+st.eva*.04);
      if(a(41891)&&ready('evadeRecharge',1)) p.esDelay=0;
      if(m('evasion_new1')) for(const id in runtime.skillCds) if(SKILLS[id]?.tags.includes('Movement')) cutCooldown(id,.1*(runtime.skillCdMax[id]||0));
      spawnFloater(p.x, p.y-26, 'EVADE', '#4ade80', false); return;
    }
    if (!isDot && st.asc.theLesserHarm) {
      // Enemy base damage is fixed. Use the same roll range as player hits.
      const roll = 0.9+0.2*Math.min(Math.random(),Math.random());
      rawDmg *= roll;
      dmg *= roll;
    }
    const lessElemental = type => ['fire','cold','light'].includes(type)
      ? (1 - Math.min(75, Math.max(0, st.elemDr || 0)) / 100)*(1-(st.evasionDr || 0)/100) : 1;
    const block=info.spell ? Math.min(st.maxSpellBlock,st.spellBlockChance+(remaining('spellBlock')?20:0)) : st.blockChance;
    const blocked = !isDot && block > 0 && (Math.random() < block/100 ||
      ((st.uniques.has('svallin')||a(2598)) && Math.random() < block/100));
    if(blocked){
      remember('block'); recent('block',4,true);
      counters().count.spell=counters().count.melee=1;
      if(a(39728)&&!info.spell) remember('spellBlock');
      if(a(4494)&&attacker&&ready('radiant',1)) hitEnemiesInRadius(attacker.x,attacker.y,110,1.5*st.dmg,'light',[],null,false,true);
      if(!info.spell && v.frenzyOnAttackBlock && Math.random()<v.frenzyOnAttackBlock/100) gainCharge('frenzy',1,st);
      if(has(64882)) gainCharge('end',1,st);
      if(has(36949)&&ready('blockLife',1)) heal(p,3);
      if (st.uniques.has('surrender')) p.hp = Math.min(Math.max(p.hp,p.maxHp),p.hp+UNIQUE_EFFECTS.surrenderBlockLife);
      if(v.lifeBlock) p.hp=Math.min(p.maxHp,p.hp+v.lifeBlock);
      if(info.spell && v.esOnSpellBlock) p.es=Math.min(p.maxEs,p.es+v.esOnSpellBlock);
    }
    if(blocked&&has(39713)) dmg*=.5;
    else if (blocked && st.asc.turtleCharm) {
      spawnFloater(p.x,p.y-26,'Turtle Block','#6ee7b7',false);
      dmg *= 0.15;
    } else if (blocked) {
      if (aegisRecovery) p.es = Math.min(p.maxEs,p.es+aegisRecovery);
      spawnFloater(p.x, p.y - 26, '\uE105 BLOCKED', '#fde047', false);
      logIncomingDamage({source,dmgType,rawDmg,isDot,spell:!!info.spell,block:'full',hpDmg:0,esDmg:0,mpDmg:0});
      return;
    }
    partialBlock = blocked;
    const lightning = !isDot && runtime.inSimulacrum ? dmg*lessElemental(dmgType)*(runtime.leagues.delirium.extraLightning||0) : 0;
    const resolute = type => runtime.resoluteReduction && type !== 'chaos' ? 1 - runtime.resoluteReduction / 100 : 1;
    // Part of a hit taken as another type uses the defences against that type instead.
    let moved = 0, kept = 1;
    for (const fx in HIT_TAKEN_AS) {
      const {from,to,pct,dot} = HIT_TAKEN_AS[fx];
      if (isDot && !dot || !st.uniques.has(fx) || !from.includes(dmgType)) continue;
      const share = Math.min(kept,pct/100);
      kept -= share;
      moved += dmg*share*lessElemental(to)*mitigateElements(to,isDot,st)*resolute(to);
    }
    const added = !isDot && source !== 'Reflect' && runtime.mode === 'map' ? runtime.mapStats?.extraElem : null;
    if (added) moved += dmg*ADDED_ELEMENTAL*lessElemental(added)*mitigateElements(added,false,st)*resolute(added);
    dmg *= kept*lessElemental(dmgType)*mitigateElements(dmgType,isDot,st);
    if (lightning) dmg += lightning*mitigateElements('light',false,st);
    dmg *= resolute(dmgType);
    if (!isDot && st.uniques.has('defiance_dest') && p.hp > 0 && p.hp < p.maxHp) {
      p.hp = Math.min(Math.max(p.hp,p.maxHp), p.hp + (p.maxHp - p.hp) * 0.15);
    }
    if (!isDot) {
      if(a(1734)&&ready('endHit',1)) gainCharge('end',1,st);
      if(a(9271)&&p.hp<p.maxHp*.5&&ready('guardCd',8)) remember('guard',3);
      if(has(11239)&&ready('wind',3)){dmg*=.7;moved*=.7;}
      if ((st.endOnHit || 0) > 0 && Math.random() < (st.endOnHit / 100)) gainCharge('end', 1, st);
      const armor = st.armor + (info.projectile && !info.spell && st.uniques.has('titucius') ? UNIQUE_EFFECTS.titucusArmor : 0);
      if (dmgType === 'chaos' && st.uniques.has('fourth_vow')) dmg *= 1-Math.min(st.maxPhysDr, armorReduction(armor))/100;
      const totalPhysDr = Math.min(st.maxPhysDr, armorReduction(armor) + (st.physDr || 0) + st.jadeDr) / 100;
      if (dmgType === 'phys' && totalPhysDr > 0) {
        if(has(58556)) p.es=Math.min(p.maxEs,p.es+.04*dmg*totalPhysDr);
        dmg *= (1 - totalPhysDr);
      }
      if (dmgType === 'phys' && st.uniques.has('abyssus')) dmg *= 1.40;
      dmg += moved;
      if ((st.fortifyStacks || 0) > 0) dmg *= (1 - Math.min(20, st.fortifyStacks) * 0.01);
    } else dmg += moved;
    if (!isDot) {
      if ((p.recentHitTimer || 0) > 0) dmg *= 0.50;
      p.recentHitTimer = 0.14;
      onUniqueDamageTaken(st);
      if (st.uniques.has('tanu_ahi')) tanuRush();
    }
  }

  const hasWicked = st.keystones.has('wicked_ward');
  const uninterrupted = dmgType==='chaos' && st.uniques.has('shavs');
  if(!uninterrupted&&(!hasWicked||p.esDelay>0||p.es>=p.maxEs)) p.esDelay=st.esRechargeDelay;
  if(has(63150)&&runtime.totems.length){
    const each=.2*dmg/runtime.totems.length;
    for(const totem of [...runtime.totems]) damageTotem(totem,each,{dmgType,isEnemy:false});
    dmg*=.8;
  }
  if(a(4917)&&['fire','cold','light'].includes(dmgType)){
    const absorbed=Math.min(dmg,counters().barrier);
    counters().barrier-=absorbed;dmg-=absorbed;
  }
  if (state.ascendancyId) dmg = absorbAscendancyDamage(dmg,isDot,st);
  let mAbs = 0;
  const manaShare = st.asc.pyromanticPact ? 0 : st.asc.harmonyWithin && !isDot
    ? (p.mp>p.hp ? 1 : 0.3) : st.manaShare;
  if(manaShare&&has(56075)&&p.es>0){
    mAbs=Math.min(dmg*manaShare,p.es+p.mp);
    const shield=Math.min(p.es,mAbs);
    p.es-=shield;p.mp-=mAbs-shield;dmg-=mAbs;
  } else if (manaShare && p.mp > 0) {
    mAbs = Math.min(p.mp, dmg * manaShare); p.mp -= mAbs; dmg -= mAbs;
  }
  let eAbs = 0;
  // Divine Flesh: damage bypasses energy shield.
  if (!st.keystones.has('eldritch_battery') && !st.uniques.has('mahuxotl') && p.es > 0) {
    eAbs = Math.min(p.es, dmg); p.es -= eAbs; dmg -= eAbs;
  }
  if (dmgType==='chaos' && st.uniques.has('ivory_tower') && p.mp>0) {
    const fromMana = Math.min(p.mp,dmg);
    p.mp -= fromMana; mAbs += fromMana; dmg -= fromMana;
  }
  if (!isDot && sourceCurse.punishment) info.attacker.debilitatedT = 2;
  const hpDmg = dmg;
  const totalTaken = mAbs + eAbs + hpDmg;
  p.hp -= dmg;
  if (!isDot && st.uniques.has('mindspiral') && totalTaken>0) counters().recoup.push({seconds:4,rate:UNIQUE_EFFECTS.mindspiralRecoup*totalTaken/4,mana:true});
  if(!isDot&&has(37403)&&totalTaken>0) counters().recoup.push({seconds:3,rate:.04*totalTaken});
  if(a(27604)&&p.hp>0&&p.hp<p.maxHp*.5&&p.hp+dmg>=p.maxHp*.5&&ready('inspireCd',12)){heal(p,25);remember('inspire',5);}
  if (!isDot && (st.seqRecoupPct || 0) > 0 && totalTaken > 0 && p.hp > 0) {
    p.hp = Math.min(Math.max(p.hp,p.maxHp), p.hp + totalTaken * st.lifeRecovery * (st.seqRecoupPct / 100));
  }
  if (aegisRecovery) p.es = Math.min(p.maxEs,p.es+aegisRecovery);

  logIncomingDamage({source,dmgType,rawDmg,isDot,spell:!!info.spell,
    block:partialBlock ? 'partial' : 'none',hpDmg,esDmg:eAbs,mpDmg:mAbs});

  if (!isDot) {
    spawnFloater(p.x, p.y - 28, `-${Math.round(dmg)}`, '#ef4444', false);
  }
  if (p.hp <= 0) {
    clearBladeVortex();
    runtime.storm = runtime.crawler = undefined;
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
        t: now, source, dmgType, rawDmg, totalTaken, hpDmg, esDmg: eAbs, mpDmg: mAbs, isDot, spell:!!info.spell,
        block:partialBlock ? 'partial' : 'none', hpAfter: 0, esAfter: 0
      };
      runtime.lastDeathSummary = {
        killingDmgType: finalEv.dmgType || dmgType,
        lastHit: { ...finalEv },
        total5s, hp5s, es5s, mp5s, byType,
        hitCount5s: winEvents.length,
        blocks5s: winEvents.filter(ev => ev.block === 'full' || ev.block === 'partial').length,
        events: winEvents.slice(-12).reverse().map(ev => ({ ...ev, ago: Math.max(0, now - ev.t) })),
        zone: sideAreaName() ? sideAreaName() : wasInBossRealm ? bossRealmName : (runtime.biome?.name || 'Atlas Map'),
        mapTier: runtime.mapTier || 1,
        campaign: !!runtime.campaign,
        monsterLevel: runtime.monsterLevel || state.level,
        inAbyssDepths: wasInDepths,
        inBossRealm: wasInBossRealm,
        xpLost: lostXp,
        xpLossPct: lossPct,
        playerMaxHp: Math.round(p.maxHp || 0),
        playerMaxEs: Math.round(p.maxEs || 0),
        mapTime: now,
        sideArea: sideAreaName(), openMap: inOpenMap(), encounter: encounterRunning()
      };
    }
    if (reviveArcana() || reviveInSimulacrum()) return;
    const sideArea = sideAreaName();
    if (runtime.inSimulacrum) {
      showLootBanner('Simulacrum failed · No portals remaining','text-red-400');
    } else if (runtime.inAbyssDepths && runtime.savedParentMap && runtime.depthsState) {
      const parentAb = runtime.savedParentMap.leagues?.abysses?.find(a => a.id === runtime.depthsState.abyssId);
      if (parentAb && parentAb.depthsPortal) {
        parentAb.depthsPortal.locked = true;
        parentAb.depthsPortal.entered = true;
        parentAb.state = 'done';
      }
    }
    if (sideArea) {
      // The start of the next tick returns the player to the map, see leaveDeadRealm.
      runtime.realmDeath = sideArea;
      return;
    }
    if (runtime.inSimulacrum) {
      // Announced above.
    } else if (wasInBossRealm) {
      showLootBanner(`\uE109 SLAIN IN ${bossRealmName.toUpperCase()}${xpLossTag} — PORTAL CLOSED!`, 'text-red-400');
    } else if (runtime.inOutlawVault) {
      runtime.inOutlawVault = false;
      runtime.outlawVaultState = null;
      runtime.savedParentMap = null;
      showLootBanner(`\uE109 SLAIN IN CENTRAL VAULT${xpLossTag} — VAULT SEALED!`, 'text-red-400');
    } else {
      showLootBanner(`\uE109 YOU DIED${xpLossTag} — ${inOpenMap() ? portalText(runtime.openMap.portals).toUpperCase() : 'RETURNING TO HIDEOUT'}`, 'text-red-400');
    }
    onDeepEchoDeath();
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
  return deliriumDamage(e)*Math.min(2.0, 1 + add)*(1-(e.ailments?.sapEffect||0))*(ascendancyFlags().shaperOfWinter && e.ailments?.chillEffect > 0 ? 0.85 : 1);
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
    // Casters fire spells. Everyone else shoots attacks unless the skill says otherwise.
    spell: opts.spell ?? opts.attacker?.archetype === 'caster',
    arrow: opts.attacker?.type === 'archer',
    attacker:opts.attacker, source: opts.source || 'Enemy Projectile',
    poison: opts.poison, poisonScale:opts.poisonScale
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
  attacker?: Record<string,any>,
  spell = true
): void {
  let activeTelegraphs = 0;
  for (let i = 0; i < runtime.effects.length; i++) {
    if (runtime.effects[i]?.type === 'telegraph') activeTelegraphs++;
  }
  if (activeTelegraphs >= 36) return;
  runtime.effects.push({
    type: 'telegraph', attacker, spell,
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

// These exiles fight with weapons. The others cast spells.
const attackingExiles = new Set(['xandro','vickas','orra','antalie','ash']);

function attackAsExile(e, p, dist:number, angle:number, damage:number) {
  const { exileId:id, color } = e.rogueExile;
  const spell = !attackingExiles.has(id);
  const has = (mod:string) => e.mods.some(m => m.id === mod);
  const turn = e.skillIndex = (e.skillIndex || 0) + 1;
  e.atkCd = (has('echoist') ? 0.72 : 1) * (e.ranged ? 1.45 : 1.2) / e.atkSpeedMult;
  const heal = () => {
    if (!(e.bloodCurse > 0)) e.hp = Math.min(e.maxHp, e.hp + e.maxHp*0.045);
  };
  const nova = (radius:number, element:string, skill:string) => {
    runtime.effects.push({ type:'nova', x:e.x, y:e.y, r:radius, life:0.32, maxLife:0.32, color });
    if (Math.hypot(p.x-e.x,p.y-e.y) > radius) return;
    if (p.totemKind) return damageTotem(p,damage,{dmgType:element,spell});
    damagePlayer(damage,false,{ spell, dmgType:element, attacker:e, source:e.name+' ('+skill+')' });
    if (id === 'dena' || id === 'xandro' || has('vampiric')) heal();
    if (id === 'ash' || has('corrupting')) { p.bleedT = 3; p.bleedScale = 1-(e.ailments?.sapEffect||0); }
    if (has('hinder') && !avoidsSlow(getPlayerStats())) p.hinderT = 2;
  };
  const volley = (count:number, element:string, skill:string, spread=0.16, speed=330, radius=6) => {
    const volleyId = ++runtime._volleySeq;
    count += (runtime.mapStats.multiproj || 0) + (has('deadeye') ? 2 : 0);
    for (let i=0; i<count; i++) {
      fireEnemyProjectile(e.x,e.y,angle+(i-(count-1)/2)*spread,speed,damage,{
        spell, dmgType:element, color, r:radius, life:3, volleyId, attacker:e, source:e.name+' ('+skill+')',
        hinder:element === 'cold' || has('hinder'), poisonScale:1-(e.ailments?.sapEffect||0), poison:id === 'antalie' && element === 'chaos'
      });
    }
  };
  const circle = (radius:number, delay:number, element:string, skill:string, scale=1) =>
    spawnEnemyTelegraph(p.x,p.y,radius,delay,damage*scale,element,e.name+' ('+skill+')',color,e,spell);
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
      nova(75,'phys','Blink Strike');
      break;
    case 'wilorin':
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
  // update() already runs the attack timer faster for the Acceleration Shrine.
  const shrineAtkMult = e.shrineBuffId === 'shrine_echo' ? 1.30 : 1.0;
  const turboMult = (1 + (runtime.mapStats?.turbo || 0) / 100) * shrineAtkMult;
  const hasEchoist = !!e.mods?.some((m: any) => m.id === 'echoist');
  const hasHinder = !!e.mods?.some((m: any) => m.id === 'hinder');
  const hasDeadeye = !!e.mods?.some((m: any) => m.id === 'deadeye');
  const echoCdMult = hasEchoist ? 0.72 : 1;
  const hitDmg = (e.dmg || BASE_MONSTER_DAMAGE_T1) * computeEnemyHitBonus(e, p);
  const baseA = Math.atan2(dy, dx);
  if (e.rogueExile) return attackAsExile(e,p,dist,baseA,hitDmg);
  if (e.exileSummon === 'thrall') {
    e.dead = true;
    spawnEnemyTelegraph(e.x,e.y,90,0.45,hitDmg,'chaos',e.name,'#c084fc',e);
    return;
  }
  if (e.exileSummon === 'totem') {
    e.atkCd = 0.9;
    fireEnemyProjectile(e.x,e.y,baseA,310,hitDmg,{ spell:true, dmgType:'chaos', color:'#4ade80', attacker:e, source:e.name });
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
        spell:true, attacker:e, source: `${e.name} (Boss Bolt)`
      });
    }
    if (hasEchoist) {
      fireEnemyProjectile(e.x, e.y, baseA, 390, hitDmg * 0.6, {
        hinder: hasHinder,
        life: 1.8,
        color: '#a78bfa',
        r: 6,
        dmgType: rDmgType,
        spell:true, attacker:e, source: `${e.name} (Echoist Bolt)`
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
      spawnEnemyTelegraph(tx, ty, cleaveR, 0.68, hitDmg * 1.30, mDmgType, `${e.name} (Ground Cleave)`, '#b45309',e,false);
      e.skillCooldown = (4.2 + Math.random() * 1.8) * rarCdMult;
      e.atkCd = (0.85 / turboMult) * rarCdMult;
      return;
    }

    if (p.totemKind) {
      damageTotem(p as TotemInstance,hitDmg,{dmgType:mDmgType});
      e.atkCd = (0.72 / turboMult) * echoCdMult * rarCdMult;
      if (hasEchoist) damageTotem(p as TotemInstance,hitDmg*0.55,{dmgType:mDmgType});
      return;
    }
    damagePlayer(hitDmg, false, { dmgType: mDmgType, attacker:e, source: `${e.name} (Fast Strike)` });
    if (runtime.mode !== 'map') return;
    if (hasEchoist) {
      damagePlayer(hitDmg * 0.55, false, { dmgType: mDmgType, attacker:e, source: `${e.name} (Echo Strike)` });
      if (runtime.mode !== 'map') return;
    }
    if (hasHinder && !avoidsSlow(getPlayerStats())) p.hinderT = 2.5;
    if (!(e.bloodCurse>0) && e.mods?.some((m: any) => m.id === 'vampiric')) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.06);
    if (e.deliriumBoss==='omniphobia' || e.mods?.some((m: any) => m.id === 'corrupting')) { p.bleedT = 3.5; p.bleedScale = 1-(e.ailments?.sapEffect||0); }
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
            attacker:e, source: `${e.name} (Spread Shot)`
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
          attacker:e, source: `${e.name} (Quick Shot)`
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
      spawnEnemyTelegraph(p.x, p.y, aoeR, delay, hitDmg * 1.25, cDmgType, `${e.name} (Arcane Eruption)`, '#7e22ce',e);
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
        attacker:e, source: `${e.name} (Arcane Orb)`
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
