import { updateArcana, warded } from './leagues/arcana';
import {tickPassives} from './passiveCombat';
import {mark} from './passiveEvents';
import { skillAtLevel } from '../data/skillLevels';
import { curseBlast, updateCurseSupports, curseDotDamage, updateEnemyCurses, getEnemyCurseModifiers } from './curses';
import { curseTaken } from './curseModifiers';
import { updateBladeVortex } from './bladeVortex';
import { advanceLob, embedFuse, projectileBurst, tickChannel, tickGround } from './activeSkills';
import { updateBrands } from './brands';
import { tickSupportEffects, tickImpulse } from './supportEffects';
import { updateTotems, damageTotem, enemyTarget } from './totems';
import { effectiveSkillLevel } from '../state/gems';
import { ESSENCE_DRAIN_RECOVERY, SKILLS } from '../data/skills';
import { huntDirection } from './hunt';
import { weaponError } from '../data/weapons';
import { awakeningShake, tickAwakening } from './leagues/deepEchoes';
import { crossesBarrier, gazeView } from './leagues/pinnacleBoss';
import { deliriumDamage, deliriumMitigation, sweepHitsPlayer, updateNightmare } from './leagues/delirium';
import { simulation } from './clock';
import { fits, projectileWallTime } from './placement';
import { updatePendingEncounter } from './pactspirits';
import { updateActivationMediums } from './activationMediums';
import { BASE_MONSTER_DAMAGE_T1, TILE_SIZE } from '../data/constants';

import { CURRENCIES } from '../data/currencies';


import { getSupportDefs } from '../data/supports';

import { inferEnemyDmgType } from '../data/statsMeta';

import { createEmptyEternityBuffs } from '../data/uniques';

import { nearbyTargets, tickAscendancy, tickAscendancyTarget } from './ascendancyEffects';
import { gainCharge, applySkillDebuff, applyDamage, damageLegionShell, castSkill, computeEnemyHitBonus, createHitBatch, damagePlayer, executeEnemyAttack, fireEnemyProjectile, getSuppProjMods, killEnemy, pickStrafeDirection } from './combat';

import { openAbyssalChamberChest } from './leagues/abyss';

import { SECRET_REALM_LOOT } from '../data/secretRealm';
import { openRealmChest } from './leagues/bossRealms';

import { openVaultChamberChest } from './leagues/outlaw';

import { updateLeagues } from './leagues/updateLeagues';
import { tickCampaign } from './campaign/encounter';

import { updateStrongboxesAndShrines } from './mapEvents';

import { collectCard } from '../state/divination';
import { dropLootAt, pullPickup, stackNewPickups, sweepForfeitedLoot } from './loot';

import { isWalkable } from './mapGen';
import { leaveDeadRealm } from './openMap';
import { collectMap, isMagnetic } from './pickup';
import { openModal } from '../ui/modals/modalManager';

import { updateHeralds } from './heralds';
import { updateWisps } from './sacredWisps';
import { findEnemiesNear, hitEnemiesInRadius, projectileContacts, rebuildSpatial } from './spatial';

import { projectileCue } from '../render/combatCues';
import { capTwisters, moveTwister, pulseTwister } from './echoTwister';
import { audio } from '../render/audio';

import { canvas, screenToWorld } from '../render/canvas';

import { panTabMap } from '../render/minimap';

import { actionSpeed, legacyScorch, protection, taken } from './ailments';
import { prepareDamage, resolveAilments } from './damagePipeline';
import { tickUniqueEffects } from './uniqueEffects';
import { UNIQUE_EFFECTS } from '../data/uniqueEffects';
import { avoidsSlow, spellsDisabled, withArea, AILMENT_BASE, computeSkillCastParams, computeSkillDamageBreakdown, computeWinterOrbFireRate, getElemBaseDmg, getPlayerStats, scaleDmgMap, WINTER_ORB_BASE_AOE, winterOrbLineStep, winterOrbMaxStages } from '../state/stats';

import { runtime, state, usesHomeCamera } from '../state/store';

import { recomputeDummyDps, resetDummyDps, updateBarsHUD, updateDropFeed, updateHUD, useFlask } from '../ui/hud';

import { hideStrongboxTooltipIfActive, showStrongboxTooltip } from '../ui/tooltip';



function kineticImpact(pr, damage=pr.dmg, map=pr.dmgMap) {
  const {count,spread,mult} = pr.kinetic;
  const n = Math.floor(count)+(count%1 && Math.random()<count%1 ? 1 : 0);
  const phase = Math.atan2(pr.vy,pr.vx)+Math.random()*2*Math.PI/n;
  const scaled = map && scaleDmgMap(map,mult);
  for (let k=0;k<n;k++) {
    const angle = phase-2*Math.PI*k/n;
    const dx = Math.cos(angle)*spread, dy = Math.sin(angle)*spread;
    if (projectileWallTime(pr.x,pr.y,dx,dy,1)!==Infinity) continue;
    const x=pr.x+dx, y=pr.y+dy, r=pr.burstRadius;
    runtime.effects.push({mine:true,type:'nova',x,y,r,life:.2,maxLife:.2,color:pr.color});
    hitEnemiesInRadius(x,y,r,damage*mult,pr.elem,pr.supps,pr.skillId,true,pr.isTriggered,scaled,
      {...pr.proxyHit,exactRadius:true,area:true,distance:pr.distTraveled,cannotSplit:true});
  }
}

export function update(dt) {
  updatePendingEncounter();
  if (runtime.modalOpen) return;
  if (leaveDeadRealm()) return openModal('death');
  if (tickAwakening(dt)) return;
  if (runtime.portalGrace > 0) runtime.portalGrace = Math.max(0, runtime.portalGrace - dt);
  if (runtime.mode === 'map') {
    runtime.mapTime = (runtime.mapTime || 0) + dt;
    if (Array.isArray(runtime.damageLog) && runtime.damageLog.length) {
      const cutoff = runtime.mapTime - 5.0;
      while (runtime.damageLog.length && runtime.damageLog[0].t < cutoff) runtime.damageLog.shift();
    }
  }
  const p = runtime.player, st = getPlayerStats();
  tickSupportEffects(dt,st);
  if (p.snapLock>0) p.snapLock-=dt;
  if (p.warlordT>0) p.warlordT -= dt;
  if (p.alchemistCd>0) p.alchemistCd -= dt;
  if (p.rfActive && (spellsDisabled(st) || weaponError(SKILLS.righteous_fire,state.equipped))) p.rfActive = false;
  p.maxHp = st.maxHp; p.maxEs = st.maxEs; p.maxMp = st.maxMp; p.effectiveMaxMp = st.effectiveMaxMp;
  p.hp = Math.min(p.hp,p.maxHp*(st.asc.sanguimancy ? 1.5 : 1));
  const shavRight = state.equipped.ring2?.fx==='shav_rev' && !state.equipped.ring2.bricked;
  const shavLeft = state.equipped.ring1?.fx==='shav_rev' && !state.equipped.ring1.bricked;
  // Solstice Vigil: buffs and charges expire slower.
  const buffDt = dt*(st.uniques.has('solstice_vigil') ? UNIQUE_EFFECTS.vigilExpiry : 1);
  p.mp = st.asc.pyromanticPact ? 0 : Math.min(st.effectiveMaxMp, p.mp + (10 + p.maxMp*0.045 + (st.mpRegen||0) + (p.siphonBuffT>0?18:0)) * (shavRight ? 0 : st.mpRegenMult) * dt);
  if (p.adrenalineT > 0) p.adrenalineT = Math.max(0, p.adrenalineT - buffDt);
  const regenEs = (amount:number) => { if (p.maxEs > 0 && !st.noEsRegen) p.es = Math.min(p.maxEs, p.es + amount); };
  if (st.absorption) regenEs(st.absorption * 4 * dt);
  const hpRegenRate = p.maxHp * (0.015 + (st.lifeRegenPct || 0) / 100) + (st.hpRegen || 0);
  if (st.keystones.has('zealots_oath')) {
    regenEs((hpRegenRate + 8)*dt);
  } else if (!st.keystones.has('vaal_pact')) {
    p.hp = Math.min(Math.max(p.hp,p.maxHp), p.hp + st.lifeRecovery * hpRegenRate*dt);
  }
  if(st.tree.a(32816)&&!st.tree.has(63425)&&!st.tree.has(10808)) regenEs(hpRegenRate*dt);
  tickPassives(dt,st,gainCharge);
  if (p.esDelay > 0) p.esDelay -= dt;
  else if(st.tree.has(21650)) p.hp=Math.min(p.maxHp,p.hp+p.maxHp*.18*st.esRechargeMult*dt);
  else if (!shavLeft) regenEs(p.maxEs*0.18*st.esRechargeMult*dt);
  if (st.masteryFlags?.has('es_regen_3')) regenEs(p.maxEs * 0.03 * dt);
  if ((st.seqEsRegenPct || 0) > 0) regenEs(p.maxEs * (st.seqEsRegenPct / 100) * dt);
  if ((p.arcaneSurgeT || 0) > 0) p.arcaneSurgeT = Math.max(0, p.arcaneSurgeT - buffDt);
  if ((p.arcaneSurgeBuffT || 0) > 0) p.arcaneSurgeBuffT = Math.max(0, p.arcaneSurgeBuffT - buffDt);
  if ((p.lifetapT || 0) > 0) p.lifetapT = Math.max(0, p.lifetapT - buffDt);
  if ((p.infusionT || 0) > 0) p.infusionT = Math.max(0, p.infusionT - buffDt);
  if ((p.combatRushT || 0) > 0) p.combatRushT = Math.max(0, p.combatRushT - buffDt);
  if ((p.fistOfWarCd || 0) > 0) p.fistOfWarCd = Math.max(0, p.fistOfWarCd - dt);
  if ((p.shockwaveIcd || 0) > 0) p.shockwaveIcd = Math.max(0, p.shockwaveIcd - dt);
  if ((p.shockwaveCharges ?? 3) < 3) {
    p.shockwaveCd = (p.shockwaveCd || 0) - dt;
    if (p.shockwaveCd <= 0) {
      p.shockwaveCharges = Math.min(3, (p.shockwaveCharges ?? 0) + 1);
      p.shockwaveCd = p.shockwaveCharges < 3 ? (1.0 / st.cdrMult) : 0;
    }
  }
  if ((p.prismaticBurstCd || 0) > 0) p.prismaticBurstCd = Math.max(0, p.prismaticBurstCd - dt);
  if ((p.phantasmSummonCd || 0) > 0) p.phantasmSummonCd = Math.max(0, p.phantasmSummonCd - dt);
  if ((p.prolifFxCd || 0) > 0) p.prolifFxCd = Math.max(0, p.prolifFxCd - dt);
  if ((p.rageGenCd || 0) > 0) p.rageGenCd = Math.max(0, p.rageGenCd - dt);
  if ((p.fortifyT || 0) > 0) {
    p.fortifyT = Math.max(0, p.fortifyT - buffDt);
    if (p.fortifyT <= 0) p.fortifyStacks = 0;
  }
  if ((p.channelDecayT || 0) > 0) {
    p.channelDecayT = Math.max(0, p.channelDecayT - dt);
    if (p.channelDecayT <= 0) p.channelTime = 0;
  }
  if ((p.rageDecayDelay || 0) > 0) {
    p.rageDecayDelay = Math.max(0, p.rageDecayDelay - dt);
  } else if (!st.asc.furiousWellspring && (p.rage || 0) > 0) {
    p.rage = Math.max(0, p.rage - 5 * dt);
  }
  if ((p.elusiveT || 0) > 0) {
    p.elusiveT = Math.max(0, p.elusiveT - buffDt);
    p.elusiveEffect = p.elusiveT > 0 ? Math.max(0, (p.elusiveT / 5.0) * 100) : 0;
  } else {
    p.elusiveEffect = 0;
  }

  if ((runtime.movementGlobalCooldown || 0) > 0) {
    runtime.movementGlobalCooldown = Math.max(0, runtime.movementGlobalCooldown - dt);
    if (runtime.movementGlobalCooldown <= 0) runtime.movementGlobalCooldownMax = 0;
  }
  if (p.cycloneT>0) p.cycloneT -= dt;
  if ((p.phaseMeleeT || 0) > 0) p.phaseMeleeT = Math.max(0, p.phaseMeleeT - dt);
  if ((p.phaseDashT || 0) > 0) p.phaseDashT = Math.max(0, p.phaseDashT - buffDt);
  if ((p.phaseRunT || 0) > 0) p.phaseRunT = Math.max(0, p.phaseRunT - buffDt);
  if ((p.momentumTimer || 0) > 0) {
    p.momentumTimer = Math.max(0, p.momentumTimer - buffDt);
    if (p.momentumTimer <= 0) p.momentumStacks = 0;
  }
  if (p.poetCd > 0) p.poetCd = Math.max(0, p.poetCd - dt);
  if (p.swingT > 0) p.swingT = Math.max(0, p.swingT - dt);
  if (p.buffShrine > 0) p.buffShrine = Math.max(0, p.buffShrine - buffDt);
  for (const id in p.eoSkills) if ((p.eoSkills[id]-=dt)<=0) delete p.eoSkills[id];
  if (p.eoTimer > 0) p.eoTimer = Math.max(0, p.eoTimer - dt);
  if (p.siphonBuffT > 0) p.siphonBuffT = Math.max(0, p.siphonBuffT - buffDt);
  if (p.trinityTimer > 0) p.trinityTimer = Math.max(0, p.trinityTimer - buffDt);
  if (p.traumaTimer > 0) {
    p.traumaTimer -= dt;
    if (p.traumaTimer <= 0) p.traumaStacks = 0;
  }
  if (p.recentHitTimer > 0) p.recentHitTimer = Math.max(0, p.recentHitTimer - dt);
  if (p.windBurstT > 0) p.windBurstT = Math.max(0, p.windBurstT - buffDt);
  if ((p.unleashSeals || 0) < 3) {
    p.unleashCd = (p.unleashCd || 0) - dt;
    if (p.unleashCd <= 0) { p.unleashSeals = (p.unleashSeals || 0) + 1; p.unleashCd = 1.0; }
  }
  if (p.soulChargeT > 0) {
    p.soulChargeT -= buffDt;
    if (p.soulChargeT <= 0) p.soulCharges = 0;
  }
  if (p.soulHarvT > 0) {
    p.soulHarvT -= buffDt;
    if (p.soulHarvT <= 0) p.soulHarvStacks = 0;
  }
  if ((p.chargeGenCd || 0) > 0) p.chargeGenCd = Math.max(0, p.chargeGenCd - dt);
  if (p.charges) {
    ['end', 'frenzy', 'power'].forEach(ck => {
      if (p.charges[ck] > 0) {
        p.charges[ck + 'T'] -= buffDt;
        if (p.charges[ck + 'T'] <= 0) { p.charges[ck] = 0; p.charges[ck + 'T'] = 0; }
      }
    });
  }
  p.consecratedActive = runtime.effects.some(ef => ef.type === 'consecrated' && Math.hypot(p.x - ef.x, p.y - ef.y) <= ef.r);
  if (p.consecratedActive) {
    const cgHeal = p.maxHp * 0.06 * dt;
    if (st.keystones.has('zealots_oath') && p.maxEs > 0) regenEs(cgHeal);
    else if (!st.keystones.has('vaal_pact')) p.hp = Math.min(Math.max(p.hp,p.maxHp), p.hp + st.lifeRecovery * cgHeal);
  }
  if ((runtime.zealotryGroundCd || 0) > 0) runtime.zealotryGroundCd = Math.max(0, runtime.zealotryGroundCd - dt);
  if (Array.isArray(runtime.consecratedZones) && runtime.consecratedZones.length) {
    let inZealotryZone = false;
    for (let zi = runtime.consecratedZones.length - 1; zi >= 0; zi--) {
      const cz = runtime.consecratedZones[zi];
      cz.t -= dt;
      if (cz.t <= 0) {
        runtime.consecratedZones.splice(zi, 1);
      } else if (Math.hypot(p.x - cz.x, p.y - cz.y) <= cz.r) {
        inZealotryZone = true;
      }
    }
    if (inZealotryZone) {
      const zHeal = p.maxHp * 0.04 * dt;
      if (st.keystones.has('zealots_oath') && p.maxEs > 0) regenEs(zHeal);
      else if (!st.keystones.has('vaal_pact')) p.hp = Math.min(Math.max(p.hp,p.maxHp), p.hp + st.lifeRecovery * zHeal);
    }
  }
  if ((p._invulnMsgCd || 0) > 0) p._invulnMsgCd = Math.max(0, p._invulnMsgCd - dt);
  const ailmentDt = dt/Math.max(0.1,1-(st.gear.ailmentReduction || 0)/100);
  if ((p.freezeT || 0) > 0) p.freezeT = (st.tree.a(47630)||st.shrineImpenetrable || st.seqFreezeImmune || st.chillImmune || st.gear.avoidSlow >= 100) ? 0 : Math.max(0, p.freezeT - ailmentDt);
  if ((p.strongboxIgniteT || 0) > 0) {
    if (st.purityImmune) p.strongboxIgniteT = 0;
    else {
      p.strongboxIgniteT = Math.max(0, p.strongboxIgniteT - ailmentDt);
      damagePlayer(p.maxHp * 0.045 * dt, true, { dmgType: 'fire', source: 'Strongbox Ignite' });
    }
  }
  if (p.strongboxCurse) {
    if (st.purityImmune || st.shrineImpenetrable) p.strongboxCurse = null;
    else {
      p.strongboxCurse.t -= dt;
      if (p.strongboxCurse.t <= 0) p.strongboxCurse = null;
    }
  }
  if ((st.shrineReplenishPct || 0) > 0) {
    const repFrac = (st.shrineReplenishPct / 100) * dt;
    p.hp = Math.min(Math.max(p.hp,p.maxHp), p.hp + st.lifeRecovery * p.maxHp * repFrac);
    p.mp = Math.min(st.effectiveMaxMp, p.mp + st.effectiveMaxMp * repFrac);
    regenEs(p.maxEs * repFrac);
  }
  if (Array.isArray(runtime.pendingEchoCasts) && runtime.pendingEchoCasts.length) {
    for (let ei = runtime.pendingEchoCasts.length - 1; ei >= 0; ei--) {
      const ec = runtime.pendingEchoCasts[ei];
      ec.t -= dt;
      if (ec.t <= 0) {
        runtime.pendingEchoCasts.splice(ei, 1);
        let aimX = ec.tx, aimY = ec.ty;
        if (ec.autoTargetMelee) {
          let bestT: any = null, bestD = 230;
          const nearT = findEnemiesNear(p.x, p.y, 230, 12);
          for (const cand of nearT) {
            const d = Math.hypot(cand.x - p.x, cand.y - p.y);
            if (d < bestD) { bestD = d; bestT = cand; }
          }
          if (!bestT && runtime.mode === 'hideout') {
            const dummy = runtime.props.find(pr => pr.type === 'dummy');
            if (dummy && Math.hypot(dummy.x - p.x, dummy.y - p.y) <= 230) bestT = dummy;
          }
          if (bestT) { aimX = bestT.x; aimY = bestT.y; }
        }
        const origin = ec.cascadeOrigin || (ec.autoTargetMelee ? { x: p.x, y: p.y } : { x: ec.ox, y: ec.oy });
        castSkill(ec.skillId, aimX, aimY, true, origin, ec.dmgScale, {
          fromEcho: !ec.keepSupps,
          fromShrineEcho: !!ec.fromShrineEcho,
          keepSupps: !!ec.keepSupps,
          isRepeat: !!ec.keepSupps,
          fromQueue: true,
          isRuthless: !!ec.isRuthless,
          autoTargetMelee: !!ec.autoTargetMelee,
          ...(ec.cascadeOrigin ? { cascadeOrigin: ec.cascadeOrigin } : {})
        });
      }
    }
  }
  if (Array.isArray(runtime.pendingBarrageShots) && runtime.pendingBarrageShots.length) {
    for (let bi = runtime.pendingBarrageShots.length - 1; bi >= 0; bi--) {
      const bs = runtime.pendingBarrageShots[bi];
      bs.t -= dt;
      if (bs.t <= 0) {
        runtime.pendingBarrageShots.splice(bi, 1);
        runtime.projectiles.push({
          x: p.x, y: p.y, vx: Math.cos(bs.ang) * bs.spd, vy: Math.sin(bs.ang) * bs.spd,
          dmg: bs.dmg, dmgMap: bs.dmgMap ? { ...bs.dmgMap } : null, elem: bs.elem,
          supps: bs.supps, skillId: bs.skillId, isTriggered: bs.isTriggered, color: bs.color,
          life: bs.life, ignited: false, pierces: bs.pierces, originX: p.x, originY: p.y,
          canReturn: bs.canReturn, returning: false, returnDamageMult: bs.returnDamageMult,
          chains: bs.chains, fork: bs.fork, hitSet: new Set(),
          ...(bs.extraFields || {})
        });
        if (bs.extraFields?.isEchoTwister) audio.playWindBurst();
        else audio.playCombat(projectileCue(bs.elem, !!SKILLS[bs.skillId]?.tags.includes('Bow'), bs.skillId));
      }
    }
  }
  if (Array.isArray(runtime.phantasms) && runtime.phantasms.length) {
    for (let pi = runtime.phantasms.length - 1; pi >= 0; pi--) {
      const ph = runtime.phantasms[pi];
      ph.life -= dt;
      if (ph.life <= 0) {
        runtime.phantasms.splice(pi, 1);
        continue;
      }
      ph.orbitAng += dt * 1.9;
      const ptx = p.x + Math.cos(ph.orbitAng + pi * 0.63) * 56;
      const pty = p.y + Math.sin(ph.orbitAng + pi * 0.63) * 34 - 12;
      ph.x += (ptx - ph.x) * Math.min(1, dt * 6);
      ph.y += (pty - ph.y) * Math.min(1, dt * 6);
      ph.fireCd -= dt;
      if (ph.fireCd <= 0) {
        ph.fireCd = 0.95;
        let tgt: any = null;
        let bestD = 500;
        const nearPh = findEnemiesNear(ph.x, ph.y, 500, 24);
        for (const cand of nearPh) {
          const d = Math.hypot(cand.x - ph.x, cand.y - ph.y);
          if (d < bestD) { bestD = d; tgt = cand; }
        }
        if (!tgt && runtime.mode === 'hideout') {
          const dummy = runtime.props.find(pr => pr.type === 'dummy');
          if (dummy && Math.hypot(dummy.x - ph.x, dummy.y - ph.y) <= 500) {
            tgt = { id: 'dummy', x: dummy.x, y: dummy.y, isDummy: true };
          }
        }
        if (tgt) {
          const pa = Math.atan2(tgt.y - ph.y, tgt.x - ph.x);
          const pSpd = 660;
          runtime.projectiles.push({
            x: ph.x, y: ph.y, vx: Math.cos(pa) * pSpd, vy: Math.sin(pa) * pSpd,
            dmg: getElemBaseDmg(st, 'phys') * 0.55, dmgMap: null, elem: 'phys',
            supps: [], skillId: null, isTriggered: true, color: '#e9d5ff',
            life: 0.95, ignited: false, isPhantasmProj: true, targetId: tgt.id,
            pierces: 0, chains: 0, fork: false, hitSet: new Set()
          });
        }
      }
    }
  }
  if (p.rfActive && runtime.mode === 'map') {
    const selfBurn = (.75*p.maxHp+.7*p.maxEs) * (1 - st.elementRes.fire / 100) * dt;
    const absorbed = Math.min(p.es,selfBurn);
    p.es -= absorbed;
    p.hp -= selfBurn-absorbed;
    if (p.hp <= 2) {
      p.hp = Math.max(1, p.hp); p.rfActive = false;
      spawnFloater(p.x, p.y - 36, 'RF EXTINGUISHED', '#fb923c', false);
    }
  }
  if (st.purityImmune || st.uniques.has('deaths_door')) p.bleedT = 0;
  else if (p.bleedT > 0) { p.bleedT -= ailmentDt; damagePlayer(p.maxHp * 0.03 * dt * (p.bleedScale ?? 1), true, { dmgType:'phys', source:'Corrupting Blood (Bleed)', bypassMitigation:true }); }
  p.exileVulnerability = Math.max(0,(p.exileVulnerability || 0)-dt);
  if (p.exilePoison > 0) {
    p.exilePoison -= dt;
    if (!st.purityImmune && !st.keystones.has('ci')) damagePlayer(p.maxHp*0.025*dt*(p.poisonScale ?? 1),true,{ dmgType:'chaos', source:'Poison Shot' });
  }
  p.hinderT = Math.max(0, (p.hinderT || 0) - ailmentDt);

  // Headhunter buff timers
  for (let i=p.hhBuffs.length-1; i>=0; i--) {
    p.hhBuffs[i].timer -= buffDt;
    if (p.hhBuffs[i].timer <= 0) p.hhBuffs.splice(i, 1);
  }
  // Eternity stacking buff timers
  if (!st.uniques.has('eternity')) {
    p.eternityBuffs = createEmptyEternityBuffs();
  } else if (p.eternityBuffs) {
    ['morale', 'nightmare', 'shadow', 'guard', 'reign'].forEach(k => {
      if (p.eternityBuffs[k] > 0) {
        p.eternityBuffs[k + 'T'] -= buffDt;
        if (p.eternityBuffs[k + 'T'] <= 0) {
          p.eternityBuffs[k] = 0;
          p.eternityBuffs[k + 'T'] = 0;
        }
      }
    });
  }
  // Mageblood auto-Life Flask (<45% HP)
  if (p.autoFlaskCd > 0) p.autoFlaskCd = Math.max(0, p.autoFlaskCd - dt);
  if (st.uniques.has('mageblood') && runtime.mode === 'map' && p.hp < p.maxHp * 0.45 && p.flasks.hp > 0 && p.autoFlaskCd <= 0) {
    useFlask('hp');
    p.autoFlaskCd = 1.5;
  }

  if (runtime.skillChargeUseLock) {
    Object.keys(runtime.skillChargeUseLock).forEach(k => {
      const remaining = runtime.skillChargeUseLock[k] - dt;
      runtime.skillChargeUseLock[k] = remaining < 1e-9 ? 0 : remaining;
    });
  }
  Object.keys(runtime.skillCds).forEach(k => {
    if (runtime.skillCds[k] > 0) {
      const remaining = runtime.skillCds[k] - dt;
      runtime.skillCds[k] = remaining < 1e-9 ? 0 : remaining;
      const maxCh = runtime.skillChargeMax?.[k] || 1;
      if (runtime.skillCds[k] <= 0 && maxCh > 1 && runtime.skillCharges) {
        const cur = runtime.skillCharges[k] ?? 0;
        if (cur < maxCh) {
          runtime.skillCharges[k] = cur + 1;
          if (runtime.skillCharges[k] < maxCh) {
            // Carry the time left over from this step into the next recharge.
            runtime.skillCds[k] = (runtime.skillCdMax?.[k] || 1) + Math.min(0,remaining);
          }
        }
      }
    }
  });

  // Wisps recover in step with the skill they echo, before this tick's casts.
  updateWisps(dt,st);

  const mw = typeof screenToWorld === 'function' ? screenToWorld(runtime.mouse.x, runtime.mouse.y) : { x: runtime.mouse.x + runtime.cam.x, y: runtime.mouse.y + runtime.cam.y };
  runtime.mouse.wx = mw.x;
  runtime.mouse.wy = mw.y;
  p.aimAng = Math.atan2(runtime.mouse.wy - p.y, runtime.mouse.wx - p.x);

  // Movement (Chilled Ground slows unless Unwavering Stance or Purity of Elements)
  let inChill = false;
  for (let hi = runtime.hazards.length - 1; hi >= 0; hi--) {
    const hz = runtime.hazards[hi];
    if (typeof hz.life === 'number') {
      hz.life -= dt;
      if (hz.life <= 0) {
        runtime.hazards.splice(hi, 1);
        continue;
      }
    }
    for (let i=runtime.totems.length-1;i>=0;i--) {
      const t=runtime.totems[i];
      if (Math.hypot(t.x-hz.x,t.y-hz.y)>=hz.r) continue;
      if (hz.type==='burn') damageTotem(t,t.maxHp*0.06*dt,{dmgType:'fire'});
      if (hz.type==='chill') damageTotem(t,0,{chill:0.3});
    }
    if (Math.hypot(p.x-hz.x, p.y-hz.y) < hz.r) {
      if (hz.type === 'burn') damagePlayer(p.maxHp * 0.06 * dt, true, { dmgType:'fire', source:'Burning Ground' });
      if (hz.type === 'caustic' && !st.keystones.has('ci')) damagePlayer(p.maxHp * 0.045 * dt, true, { dmgType:'chaos', source:'Caustic Ground' });
      if (hz.type === 'chill' && !st.chillImmune && !st.keystones.has('unwavering') && !st.purityImmune && !st.shrineImpenetrable && !st.masteryFlags?.has('prot_immune_slow')) inChill = true;
    }
  }

  let mx = 0, my = 0;
  if (p.stunT > 0) p.stunT = Math.max(0, p.stunT - dt);
  const helpless = p.freezeT > 0 || p.stunT > 0;
  if (!helpless) {
    if (runtime.keys[state.controls.up]) my -= 1;
    if (runtime.keys[state.controls.down]) my += 1;
    if (runtime.keys[state.controls.left]) mx -= 1;
    if (runtime.keys[state.controls.right]) mx += 1;
    if (mx===0 && my===0 && runtime.mouse.left && !runtime.keys[state.controls.hold] && !runtime.keys[state.controls.holdAlt]) {
      const dx = runtime.mouse.wx - p.x, dy = runtime.mouse.wy - p.y, dist = Math.hypot(dx, dy);
      if (dist > 14) { mx = dx/dist; my = dy/dist; }
    }
  }
  if (p.sulphurCd > 0) p.sulphurCd = Math.max(0, p.sulphurCd - dt);
  if (mx!==0 || my!==0) {
    const len = Math.hypot(mx, my); mx/=len; my/=len;
    const slow = st.asc.runningAssault && p.swingT>0 ? 0.175 : 0.35;
    const spd = st.speed * (inChill ? 1-slow : 1);
    const nx = p.x + mx*spd*dt, ny = p.y + my*spd*dt;
    if (isWalkable(nx, p.y) && !crossesBarrier(p, nx, p.y)) p.x = nx;
    if (isWalkable(p.x, ny) && !crossesBarrier(p, p.x, ny)) p.y = ny;
    p.walkT += dt * 10;
    mark('moved');
    p.stationaryT = 0;
  } else if (st.sulphurGround) {
    p.stationaryT = (p.stationaryT || 0) + dt;
    if (p.stationaryT >= 0.35 && p.sulphurCd <= 0) {
      runtime.effects.push({ type:'consecrated', x:p.x, y:p.y, r:145, life:2.5, maxLife:2.5, color:'#fcd34d' });
      p.sulphurCd = 1.8;
    }
  }

  if (runtime.tabMap && !runtime.modalOpen) {
    let adx = 0, ady = 0;
    if (runtime.keys[state.controls.panLeft]) adx -= 1;
    if (runtime.keys[state.controls.panRight]) adx += 1;
    if (runtime.keys[state.controls.panUp]) ady -= 1;
    if (runtime.keys[state.controls.panDown]) ady += 1;
    if (adx !== 0 || ady !== 0) {
      const alen = Math.hypot(adx, ady);
      panTabMap((adx / alen) * 340 * dt, (ady / alen) * 340 * dt);
    }
  }

  p.actionHeld = false;
  if (!helpless) {
    const heldSkills = state.hotbar.filter((id, i) => {
      const code = state.skillKeys[i];
      return id && (code === 'RMB' ? runtime.mouse.right : runtime.keys[code]);
    });
    if (!heldSkills.includes(runtime.manaWaiting)) runtime.manaWaiting = null;
    p.actionHeld = heldSkills.includes(p.action?.skillId);
    for (const id of heldSkills) castSkill(id, runtime.mouse.wx, runtime.mouse.wy, false, null, 1, { held:true });
  }

  // Fog of War
  const ptx = Math.floor(p.x/TILE_SIZE), pty = Math.floor(p.y/TILE_SIZE);
  for (let dy=-14; dy<=14; dy++) for (let dx=-14; dx<=14; dx++) {
    if (dx*dx+dy*dy > 196) continue;
    const tx=ptx+dx, ty=pty+dy;
    if (tx>=0 && ty>=0 && tx<runtime.mapW && ty<runtime.mapH) runtime.explored[ty*runtime.mapW+tx] = 1;
  }

  runtime.props.forEach(pr => {
    if (pr.hitShake > 0) pr.hitShake = Math.max(0, pr.hitShake - dt);
    if (pr.type==='chest' && !pr.opened && Math.hypot(pr.x-p.x, pr.y-p.y) < 46) {
      pr.opened = true;
      if (runtime.inAbyssDepths && runtime.depthsState) {
        dropLootAt(pr.x, pr.y, 1.5, { source:'abyss', petIds: runtime.depthsState.blessedPets || [], dropMult: runtime.depthsState.dropMult || 1 });
      } else {
        for (let i = runtime.secretRealm ? SECRET_REALM_LOOT : 1; i > 0; i--)
          dropLootAt(pr.x, pr.y, runtime.mirage?.wish === 'rarity' ? 2.3 : 1.5);
      }
    } else if (pr.type==='abyss_chest' && !pr.opened && Math.hypot(pr.x-p.x, pr.y-p.y) < 50) {
      openAbyssalChamberChest(pr);
    } else if (pr.type==='realm_chest' && !pr.opened && Math.hypot(pr.x-p.x, pr.y-p.y) < 50) {
      openRealmChest(pr);
    } else if (pr.type==='vault_chest' && !pr.opened && Math.hypot(pr.x-p.x, pr.y-p.y) < 52) {
      openVaultChamberChest(pr);
    }
  });

  if (runtime.mode === 'map') {
    updateLeagues(dt);
    tickCampaign(dt);
    updateArcana(dt);
    updateStrongboxesAndShrines(dt);
    if (!runtime.modalOpen) {
      const hoveredBox = (runtime.strongboxes || []).find(b => b.state === 'closed' && Math.hypot(b.x - runtime.mouse.wx, b.y - runtime.mouse.wy) <= 44);
      if (hoveredBox) {
        runtime.hoveredStrongboxId = hoveredBox.id;
        showStrongboxTooltip(hoveredBox, runtime.mouse.x, runtime.mouse.y);
      } else if (runtime.hoveredStrongboxId) {
        runtime.hoveredStrongboxId = null;
        hideStrongboxTooltipIfActive();
      }
    }
  }

  rebuildSpatial();
  updateHeralds(dt,st);
  tickUniqueEffects(st,dt);
  updateCurseSupports(dt,st);
  if (p.bvBlades.length) updateBladeVortex(dt, st);
  if (runtime.totems.length) updateTotems(dt,st);
  if (runtime.brands.length || runtime.brandMeteors.length) updateBrands(dt,st);
  updateActivationMediums(dt);

  if (p.rfActive) {
    p.rfTick = (p.rfTick || 0) - dt;
    if (p.rfTick <= 0) {
      p.rfTick = 0.25;
      const rfMaxSock = Math.max(1, Math.min(5, (state.skillSockets && state.skillSockets.righteous_fire) || 1));
      const rfRawSupps = (state.skillSupports?.righteous_fire || []).slice(0, rfMaxSock).filter(Boolean);
      const rfLvl = effectiveSkillLevel('righteous_fire', st, rfRawSupps);
      const rfParams = computeSkillCastParams('righteous_fire', st, rfRawSupps, rfLvl);
      p.rfRadius = skillAtLevel(SKILLS.righteous_fire,rfLvl).range*rfParams.aoeMult;
      p.rfMore = (19+rfLvl)/100;
      const rfDps = computeSkillDamageBreakdown('righteous_fire',st,rfParams.supps,rfLvl).totalDmg;
      hitEnemiesInRadius(p.x,p.y,p.rfRadius,rfDps*.25,'fire',[],'righteous_fire',false,true,null,{killSupports:rfParams.supps});
    }
  }

  // Winter Orb Channel Decay & Auto-Firing
  if (runtime.winterOrbStages && weaponError(SKILLS.winter_orb,state.equipped)) runtime.winterOrbStages = 0;
  if ((runtime.winterOrbChannelTimer || 0) > 0) {
    runtime.winterOrbChannelTimer = Math.max(0, runtime.winterOrbChannelTimer - dt);
  }
  if ((runtime.winterOrbStages || 0) > 0 && (runtime.winterOrbTimer || 0) > 0) {
    const woMaxStages = winterOrbMaxStages(st);
    if (runtime.winterOrbStages > woMaxStages) runtime.winterOrbStages = woMaxStages;
    const woSupps = runtime.winterOrbSupps || [];
    const woLvl = runtime.winterOrbLvl || effectiveSkillLevel('winter_orb', st, woSupps);
    const woParams = computeSkillCastParams('winter_orb', withArea(st,runtime.winterOrbAreaPct), woSupps, woLvl);
    const woDurMult = woParams ? woParams.durMult : (1 + (st.skillDurationPct || 0) / 100);
    const woCastSpdPct = woParams ? woParams.incSpdPct : ((st.atkSpd || 0) + (st.castSpeedBonus || 0) + (st.arcaneSurgeCastSpd || 0));
    runtime.winterOrbTimer -= dt;
    if (runtime.winterOrbTimer <= 0) {
      runtime.winterOrbStages = 0;
      runtime.winterOrbTimer = 0;
      runtime.winterOrbFireCd = 0;
    } else {
      const isChan = (runtime.winterOrbChannelTimer || 0) > 0;
      if (!isChan) {
        runtime.winterOrbDecayTimer = (runtime.winterOrbDecayTimer ?? 0.8 * woDurMult) - dt;
        if (runtime.winterOrbDecayTimer <= 0) {
          runtime.winterOrbStages = Math.max(1, runtime.winterOrbStages - 1);
          runtime.winterOrbDecayTimer = 0.8 * woDurMult;
        }
      }
      if (runtime.winterOrbStages > 0) {
        const woRate = computeWinterOrbFireRate(runtime.winterOrbStages, woCastSpdPct, isChan, woMaxStages);
        const fireInterval = woRate > 0 ? 1 / woRate : 1.2;
        if ((runtime.winterOrbFireCd || 0) > fireInterval) runtime.winterOrbFireCd = fireInterval;
        runtime.winterOrbFireCd = (runtime.winterOrbFireCd || 0) - dt;
        if (runtime.winterOrbFireCd <= 1e-9) {
          const woSk = SKILLS.winter_orb;
          const woRange = woSk.range;
          let woTarget: any = null;
          let bestDist = woRange;
          const nearList = findEnemiesNear(p.x, p.y, woRange, 40);
          for (const cand of nearList) {
            const cd = Math.hypot(cand.x - p.x, cand.y - p.y);
            if (cd < bestDist) { bestDist = cd; woTarget = cand; }
          }
          if (!woTarget && runtime.mode === 'hideout') {
            const dummy = runtime.props.find(pr => pr.type === 'dummy');
            if (dummy && Math.hypot(dummy.x - p.x, dummy.y - p.y) <= woRange) {
              woTarget = { id: 'dummy', x: dummy.x, y: dummy.y, isDummy: true };
            }
          }
          if (woTarget) {
            runtime.winterOrbFireCd = Math.max(0, runtime.winterOrbFireCd + fireInterval);
            const activeWoSupps = woParams ? woParams.supps : woSupps;
            const woBd = computeSkillDamageBreakdown('winter_orb', st, activeWoSupps, woLvl,{weaponRoll:Math.random()});
            const woAoeMult = woParams ? woParams.aoeMult : Math.max(0.45, 1 + st.aoe / 100 + (activeWoSupps.includes('aoe') ? 0.35 : 0) - (activeWoSupps.includes('conc') ? 0.28 : 0));
            const woProjSpdMult = (st.shrineProjSpeedMult || 1) * (1 + ((st.seqProjSpd || 0) + (st.gear.projectileSpeed || 0)) / 100);
            const woPMods = getSuppProjMods(activeWoSupps, st);
            const woSpd = woSk.speed * woProjSpdMult * woPMods.speedMult;
            const ox = p.x, oy = p.y - 20;
            const baseAng = Math.atan2(woTarget.y - oy, woTarget.x - ox);
            const woAoeRadius = Math.round(WINTER_ORB_BASE_AOE * woAoeMult);
            let count = Math.max(1, (woSk.proj || 1) + woPMods.extraProj);
            if (woPMods.nova) count = Math.max(8, count + 5);
            const dist = Math.hypot(woTarget.x - ox, woTarget.y - oy);
            const dirX = Math.cos(baseAng), dirY = Math.sin(baseAng);
            const perpX = -dirY, perpY = dirX;
            const step = winterOrbLineStep(dist);
            for (let wi = 0; wi < count; wi++) {
              let px = ox, py = oy;
              let targetX = woTarget.x, targetY = woTarget.y;
              if (woPMods.nova || woPMods.radial || woPMods.randomDirection) {
                const ringDist = Math.max(100, Math.min(woSk.range, dist));
                const a = woPMods.randomDirection ? Math.random()*Math.PI*2 : baseAng + (wi / count) * Math.PI * 2;
                targetX = ox + Math.cos(a) * ringDist;
                targetY = oy + Math.sin(a) * ringDist;
              } else {
                const idx = wi - (count - 1) / 2;
                const spawnOff = woPMods.volley ? idx * 20 : 0;
                px = ox + perpX * spawnOff;
                py = oy + perpY * spawnOff;
                const latJitter = idx === 0 ? 0 : (Math.random() - 0.5) * 4;
                const depthJitter = idx === 0 ? 0 : (Math.random() - 0.5) * 12;
                const latOff = idx * step + latJitter;
                targetX = woTarget.x + perpX * latOff + dirX * depthJitter;
                targetY = woTarget.y + perpY * latOff + dirY * depthJitter;
              }
              const flyDx = targetX - px, flyDy = targetY - py;
              const maxDist = Math.max(1, Math.hypot(flyDx, flyDy));
              const flyAng = Math.atan2(flyDy, flyDx);
              runtime.projectiles.push({
                x: px, y: py, originX: px, originY: py, targetX, targetY, maxDist, distTraveled: 0,
                vx: Math.cos(flyAng) * woSpd, vy: Math.sin(flyAng) * woSpd,
                dmg: woBd.totalDmg, dmgMap: { ...woBd.dmgMap }, elem: woBd.dominantElem,
                supps: activeWoSupps, skillId: 'winter_orb', isTriggered: true, color: woSk.color,
                life: (maxDist / woSpd) + 0.08, ignited: false,
                isWinterOrbProj: true, aoeRadius: woAoeRadius,
                pierces: 0, canReturn: woPMods.randomDirection, returning: false, chains: 0, fork: false,
                hitSet: new Set()
              });
            }
            audio.playFrostCast();
          } else {
            runtime.winterOrbFireCd = 0;
          }
        }
      }
    }
  }

  const grounds = runtime.effects.filter(ef=>ef.type==='markGround');
  tickAscendancy(dt,st,grounds);
  const modIds = new Set<string>();
  const activeRangeSq = 1150 * 1150;
  let dotKills: ReturnType<typeof createHitBatch>;
  for (let i=runtime.enemies.length-1; i>=0; i--) {
    const e = runtime.enemies[i];
    if (!e) continue;
    if (e.exileSummon && (e.lifespan -= dt) <= 0) e.dead = true;
    if (e.dead) { runtime.enemies.splice(i, 1); continue; }
    if (e.tarot && warded(e)) continue;
    const target = runtime.totems.length ? enemyTarget(e) : p;
    const dx = target.x - e.x, dy = target.y - e.y;
    const distanceSq = dx*dx + dy*dy;
    const playerDistanceSq = target===p ? distanceSq : (p.x-e.x)**2+(p.y-e.y)**2;
    if (st.prideRadius && !e.inStasis && playerDistanceSq <= st.prideRadius ** 2) {
      e.prideTime = Math.min(4, (e.prideTime || 0) + dt);
    } else if (e.prideTime > 0) {
      e.prideTime = st.prideRadius ? Math.max(0, e.prideTime - 2 * dt) : 0;
    }
    if (e.firstAggroDelay > 0) {
      e.firstAggroDelay -= dt;
      if (e.firstAggroDelay < 1e-9) e.firstAggroDelay = 0;
    }
    const dormant = (distanceSq > activeRangeSq && !e.hunter) || (target===p && (p.phaseRunT || 0) > 0);
    const cm = getEnemyCurseModifiers(e,st);
    const decay = dt*cm.ailmentDecayMult;
    // A permanent Mirage chill needs no offscreen ticks.
    if (dormant && !e.bane && !e.withered?.length && !e.malignantMadness && !e.curses?.length && !(e.debilitatedT>0) && (!e.ailments?.instances.length ||
        (e.ailments.instances.length === 1 && e.ailments.instances[0].remaining === Infinity))) continue;
    const dist = Math.hypot(dx, dy);
    if (e.inStasis) {
      if (!e.brokenOut && (e.bane || grounds.length)) {
        const damage = curseDotDamage(e,dt,st,grounds);
        if (damage > 0) damageLegionShell(e,damage*protection(e));
      }
      if (e.hitFlash > 0) e.hitFlash -= dt;
      continue;
    }

    const beforeDots = e.hp;
    // The killing tick can also be the last one of the ignite.
    const killExplosion = e.ailments?.killExplosion;
    legacyScorch(e,st,playerDistanceSq<=200**2);
    const a = e.ailments;
    if (a) {
      const moving = a.lastX!==e.x || a.lastY!==e.y;
      a.lastX = e.x;
      a.lastY = e.y;
      e.hp -= resolveAilments(e,dt,moving,st);
    }
    if (e.bane || grounds.length) e.hp -= curseDotDamage(e,dt,st,grounds);
    if (e.ashBurn > 0) {
      const burnTime = Math.min(e.ashBurn,dt);
      e.ashBurn -= dt;
      const preAshHp = e.hp;
      let ashTick = (e.ashBurnDps || 0) * burnTime;
      ashTick *= curseTaken(e,cm,'fire',true)*taken(e,st.uniques.has('yoke'))*(cm.fireResDelta/100+(e.mods?.some(m=>m.id==='elem_resistant') ? 0.6 : 1)+(a?.scorchEffect||0)+(a?.combustion||0));
      if (e.expMods && e.expMods.length) {
        for (const em of e.expMods) {
          if (em.danger?.drElem === 'fire') ashTick *= (1 - (em.danger.drPct || 0.80));
        }
      }
      e.hp -= ashTick;
      if (preAshHp > 0 && e.hp <= 0) e._killedByAshBurn = true;
      if (e.ashBurn <= 0) { e.ashBurn = 0; e.ashBurnDps = 0; }
    }
    if (beforeDots>e.hp) e.hp=beforeDots-(beforeDots-e.hp)*deliriumMitigation(e)*protection(e);
    if (e._killedByAshBurn && e.hp>0) e._killedByAshBurn=false;
    if (e.rogueExile?.isBodyguard) e.hp += (beforeDots-e.hp)*0.35;
    if (e.curse) e.curse.stored += (beforeDots-e.hp)*0.15;
    if (state.ascendancyId) tickAscendancyTarget(e,decay);
    if ((e.maimT || 0) > 0) e.maimT = Math.max(0, e.maimT - decay);
    if (e.intimidatedT > 0) e.intimidatedT -= decay;
    if (e.ashCoverT > 0) e.ashCoverT -= decay;
    if (e.frostCoverT > 0) e.frostCoverT -= decay;
    if (e.impulse) tickImpulse(e,dt);
    if (e.blindT>0) e.blindT=Math.max(0,e.blindT-decay);
    if ((e.stunT || 0) > 0) e.stunT = Math.max(0, e.stunT - decay);
    if (e.hitFlash > 0) e.hitFlash -= dt;
    if (e.hp <= 0) {
      e._lastOverkill = 0;
      killEnemy(e, dotKills ??= createHitBatch([]),{isDot:true,killExplosion});
      if (runtime.enemies.length === 0) break;
      continue;
    }

    if (e.curses?.length || e.debilitatedT>0 || e.withered?.length || e.malignantMadness>0) updateEnemyCurses(e,dt,st,cm);
    if (e.dead) continue;
    if (e.stationaryTarot || dormant) continue;
    const aggroR = e.aggroRange || 620;
    const engaged = dist <= aggroR || (e.hp < e.maxHp && distanceSq <= activeRangeSq) || e.aiState === 'lunge_dash';
    // Start once, independent of attack speed, target changes and later disengagement.
    if (engaged) e.firstAggroDelay ??= 0.2;
    const canAttack = engaged && e.firstAggroDelay === 0;
    let timeScale = st.asc.apexOfTheMoment && playerDistanceSq<=300**2 ? 0.8 : 1;
    if (e.timeFreeze>0) {
      e.timeFreeze -= dt;
      if (!e.isBoss && !e.isLeagueBoss) continue;
      timeScale = 0.4;
    }
    timeScale *= actionSpeed(e,cm)*(runtime.leagues.delirium?.speed||1);
    if (!timeScale) continue;
    const actionDt = dt*timeScale;
    if (canAttack && runtime.leagues.delirium) updateNightmare(e,actionDt,dist);
    const outgoing = deliriumDamage(e)*(st.asc.shaperOfWinter && a?.chillEffect ? 0.85 : 1)*(1-(a?.sapEffect||0));
    if (e.shrineBuffId === 'shrine_replenish' && e.hp > 0 && e.hp < e.maxHp && !(e.bloodCurse>0)) {
      e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.04 * dt);
    }

    // Rare & Abyssal Monster Active Mechanics
    const shrineSpeed = e.shrineBuffId === 'shrine_accel' ? 1.35 : 1;
    let berserkMult = shrineSpeed, attackMult = 1;
    if (e.mods && e.mods.length) {
      modIds.clear();
      for (const mod of e.mods) modIds.add(mod.id);
      if (modIds.has('berserk') && e.hp < e.maxHp*0.5) { berserkMult = 1.45; attackMult = shrineSpeed; }
      if (target===p && modIds.has('siphoner') && dist < 130 && dist > 55) p.mp = Math.max(0, p.mp - 16*dt);
      if (modIds.has('rejuvenating') && e.hp > 0 && e.hp < e.maxHp && !(e.bloodCurse>0)) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.032 * dt);
      if (canAttack && e.magmaBarrierActive && e.es <= 0) {
        e.magmaBarrierActive = false;
        runtime.effects.push({ type:'nova', x:e.x, y:e.y, r:115, life:0.28, maxLife:0.28, color:'#ea580c' });
        for (let k=0; k<5; k++) {
          const a = (k / 5) * Math.PI * 2;
          runtime.enemyProjs.push({ x:e.x, y:e.y, vx:Math.cos(a)*290, vy:Math.sin(a)*290, dmg:e.dmg*outgoing*1.1, life:1.4, color:'#ea580c', r:6, dmgType:'fire', spell:true, attacker:e, source:`${e.name} (Magma Barrier)` });
        }
      }
      if (modIds.has('bombardier')) {
        e.mortarCd = (e.mortarCd ?? 2.6) - actionDt;
        if (canAttack && e.mortarCd <= 0 && dist < 460) {
          e.mortarCd = 3.4;
          for (let k = 0; k < 3; k++) {
            const ang = (k / 3) * Math.PI * 2 + Math.random() * 0.6;
            const spread = 25 + Math.random() * 65;
            runtime.effects.push({ type:'telegraph', x:target.x + Math.cos(ang)*spread, y:target.y + Math.sin(ang)*spread, r:58, life:0.9, maxLife:0.9, dmg:e.dmg*outgoing*0.95, color:'#fb923c', dmgType:'fire', attacker:e, source:`${e.name} (Bombardier Mortar)` });
          }
        }
      }
      if (modIds.has('consecrator')) {
        e.consCd = (e.consCd ?? 2.2) - actionDt;
        if (canAttack && e.consCd <= 0) {
          e.consCd = 3.8;
          runtime.effects.push({ type:'consecrated', x:e.x, y:e.y, r:105, life:3.2, maxLife:3.2 });
        }
        const nearAllies = findEnemiesNear(e.x, e.y, 105, 40);
        for (let oi = 0; oi < nearAllies.length; oi++) {
          const o = nearAllies[oi];
          if (!o || o.dead || o.hp >= o.maxHp) continue;
          if (!(o.bloodCurse>0)) o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.018 * dt);
        }
      }
      if (target===p && modIds.has('siphons_flask') && dist < 150) {
        e.droughtCd = (e.droughtCd ?? 2.0) - actionDt;
        if (canAttack && e.droughtCd <= 0) {
          e.droughtCd = 3.5;
          if (p.flasks.hp > 0) p.flasks.hp--;
          else if (p.flasks.mp > 0) p.flasks.mp--;
        }
      }
      if (modIds.has('shroud_walker')) {
        e.blinkCd = (e.blinkCd ?? 3.0) - actionDt;
        if (canAttack && e.blinkCd <= 0 && dist > 95 && dist < 440) {
          e.blinkCd = 4.5;
          const ba = Math.random() * Math.PI * 2;
          const bx = target.x + Math.cos(ba) * 52, by = target.y + Math.sin(ba) * 52;
          if (isWalkable(bx, by)) {
            spawnParticles(e.x, e.y, '#6366f1', 8);
            e.x = bx; e.y = by;
            runtime.effects.push({ type:'nova', x:e.x, y:e.y, r:72, life:0.24, maxLife:0.24, color:'#6366f1' });
          }
        }
      }
      if (modIds.has('storm_strider')) {
        e.stormCd = (e.stormCd ?? 2.6) - actionDt;
        if (canAttack && e.stormCd <= 0 && dist < 420) {
          e.stormCd = 3.2;
          runtime.effects.push({ type:'telegraph', x:target.x, y:target.y, r:72, life:0.85, maxLife:0.85, dmg:e.dmg*outgoing*1.1, color:'#fde047', dmgType:'light', attacker:e, source:`${e.name} (Storm Strider)` });
        }
      }
      if (modIds.has('mirage')) {
        e.modTimer -= actionDt;
        if (canAttack && e.modTimer <= 0) {
          e.modTimer = 3.5;
          runtime.effects.push({ type:'telegraph', x:target.x, y:target.y, r:65, life:0.9, maxLife:0.9, dmg:e.dmg*outgoing*1.2, dmgType:'light', attacker:e, source:`${e.name} (Lightning Mirage)` });
        }
      }
    }
    if (e.abyssMods && e.abyssMods.length) {
      if (e.abyssMods.some(m => m.id === 'abyss_soul_eater') && e.soulStacks > 0) {
        berserkMult += Math.min(0.45, e.soulStacks * 0.05);
      }
      e.abyssCd = (e.abyssCd ?? 2.4) - actionDt;
      if (canAttack && e.abyssCd <= 0 && dist < 380) {
        if (e.abyssMods.some(m => m.id === 'lightless_nova')) {
          e.abyssCd = 4.2;
          runtime.effects.push({ type:'telegraph', x:e.x, y:e.y, r:88, life:0.85, maxLife:0.85, dmg:e.dmg*outgoing*1.15, color:'#4ade80', dmgType:'chaos', attacker:e, source:`${e.name} (Lightless Nova)` });
        } else if (e.abyssMods.some(m => m.id === 'stygian_barrage')) {
          e.abyssCd = 3.4;
          const baseA = Math.atan2(dy, dx);
          const vId = ++runtime._volleySeq;
          for (let k = 0; k < 5; k++) {
            const a = baseA + (k - 2) * 0.28;
            runtime.enemyProjs.push({ x:e.x, y:e.y, vx:Math.cos(a)*310, vy:Math.sin(a)*310, dmg:e.dmg*outgoing*0.85, life:1.7, color:'#4ade80', r:5.5, volleyId:vId, dmgType:'chaos', spell:true, attacker:e, source:`${e.name} (Stygian Barrage)` });
          }
        }
      }
    }

    if (!engaged && !e.hunter) {
      e.aiState = 'idle';
      continue;
    }

    if ((e.lungeCooldown || 0) > 0) e.lungeCooldown = Math.max(0, e.lungeCooldown - actionDt);
    if ((e.skillCooldown || 0) > 0) e.skillCooldown = Math.max(0, e.skillCooldown - actionDt);
    if (e.rogueExile?.exileId === 'igna' && dist < 118) {
      if (target!==p) damageTotem(target as typeof runtime.totems[number],e.dmg*outgoing*0.4*dt,{dmgType:"fire"});
      else damagePlayer(e.dmg*outgoing*0.4*dt,true,{ dmgType:'fire', attacker:e, source:'Igna Phoenix (Righteous Fire)' });
      if (runtime.mode !== 'map') break;
    }
    // Berserk replaces the shrine's movement speed, but both raise attack speed.
    e.atkCd -= actionDt * berserkMult * attackMult;

    if (canAttack && (e.burstLeft || 0) > 0) {
      e.burstTimer = (e.burstTimer || 0) - actionDt;
      if (e.burstTimer <= 0) {
        const bAng = e.burstAngle ?? Math.atan2(dy, dx);
        const bDmg = (e.dmg || BASE_MONSTER_DAMAGE_T1) * computeEnemyHitBonus(e, p) * 0.82;
        fireEnemyProjectile(e.x, e.y, bAng, 415, bDmg, {
          hinder: !!e.mods?.some((m: any) => m.id === 'hinder'),
          life: 1.7,
          color: '#f59e0b',
          r: 5.5,
          dmgType: inferEnemyDmgType(e, 'ranged'),
          attacker:e, source: `${e.name} (Burst Shot)`
        });
        e.burstLeft--;
        e.burstTimer = 0.14;
        if (e.burstLeft <= 0 && e.canStrafe) {
          const sDir = pickStrafeDirection(e, target.x, target.y);
          if (sDir) {
            e.strafeDir = sDir;
            e.aiState = 'strafe';
            e.aiTimer = 0.45 + Math.random() * 0.40;
          }
        }
      }
    }

    if ((e.stunT || 0) > 0) continue;

    const spd = e.vulnerability>0 ? 0 : e.speed * cm.moveMult * berserkMult * timeScale * ((e.maimT || 0) > 0 ? 0.70 : 1);
    const atkRange = e.combatRange || (e.ranged ? 340 : (e.r + 28));

    if (e.aiState === 'lunge_windup') {
      e.aiTimer = (e.aiTimer || 0) - actionDt;
      if (e.aiTimer <= 0) {
        e.aiState = 'lunge_dash';
        e.aiTimer = 0.28 + Math.random() * 0.06;
        e.lungeHitDone = false;
      }
    } else if (e.aiState === 'lunge_dash') {
      e.aiTimer = (e.aiTimer || 0) - actionDt;
      const lx = (e.lungeTargetX ?? target.x) - e.x;
      const ly = (e.lungeTargetY ?? target.y) - e.y;
      const lDist = Math.hypot(lx, ly);
      const lungeSpd = e.vulnerability>0 ? 0 : Math.max(460*timeScale, spd * 3.1);
      if (lDist > 8) {
        const nx = e.x + (lx / lDist) * lungeSpd * dt;
        const ny = e.y + (ly / lDist) * lungeSpd * dt;
        if (isWalkable(nx, e.y)) e.x = nx;
        if (isWalkable(e.x, ny)) e.y = ny;
      }
      const curPDist = Math.hypot(target.x - e.x, target.y - e.y);
      if (!e.lungeHitDone && curPDist <= e.r + 36) {
        e.lungeHitDone = true;
        const lungeDmg = (e.dmg || BASE_MONSTER_DAMAGE_T1) * computeEnemyHitBonus(e, p) * 1.15;
        if (target!==p) damageTotem(target as typeof runtime.totems[number],lungeDmg,{dmgType:inferEnemyDmgType(e,"melee")});
        else damagePlayer(lungeDmg, false, { dmgType: inferEnemyDmgType(e, 'melee'), attacker:e, source: `${e.name} (Lunge Strike)` });
        if (runtime.mode !== 'map') break;
        runtime.effects.push({ type: 'nova', x: e.x, y: e.y, r: e.r + 34, life: 0.22, maxLife: 0.22, color: '#d97706' });
      }
      if (e.aiTimer <= 0 || lDist <= 10) {
        e.aiState = 'chase';
        e.lungeCooldown = 3.5 + Math.random() * 2.0;
      }
    } else if (e.aiState === 'strafe') {
      e.aiTimer = (e.aiTimer || 0) - actionDt;
      const sd = e.strafeDir;
      if (sd) {
        const strafeSpd = spd * 0.95;
        const nx = e.x + sd.x * strafeSpd * dt;
        const ny = e.y + sd.y * strafeSpd * dt;
        let moved = false;
        if (isWalkable(nx, e.y)) { e.x = nx; moved = true; }
        if (isWalkable(e.x, ny)) { e.y = ny; moved = true; }
        if (!moved) {
          const alt = pickStrafeDirection(e, target.x, target.y);
          if (alt) e.strafeDir = alt;
          else e.aiTimer = 0;
        }
      } else {
        e.aiTimer = 0;
      }
      if (e.aiTimer <= 0) {
        e.aiState = 'chase';
        e.strafeDir = null;
      }
    } else {
      if (canAttack && e.canLunge && !e.isBoss && (e.lungeCooldown || 0) <= 0 && dist > e.r + 75 && dist < Math.min(aggroR, 380)) {
        const lungeSpan = Math.min(260, dist + 20);
        const tx = e.x + (dx / dist) * lungeSpan;
        const ty = e.y + (dy / dist) * lungeSpan;
        e.lungeTargetX = isWalkable(tx, ty) ? tx : target.x;
        e.lungeTargetY = isWalkable(tx, ty) ? ty : target.y;
        const windupDur = 0.32 + Math.random() * 0.12;
        e.aiState = 'lunge_windup';
        e.aiTimer = windupDur;
        runtime.effects.push({
          type: 'lunge_line',
          x: e.x,
          y: e.y,
          x2: e.lungeTargetX,
          y2: e.lungeTargetY,
          r: e.r + 8,
          life: windupDur,
          maxLife: windupDur,
          color: '#b45309'
        });
        continue;
      }
      const hunt = e.hunter ? huntDirection(e,target,dist,dt) : null;
      if (dist > atkRange || (hunt && !hunt.clear)) {
        e.aiState = 'chase';
        const nx = e.x + (hunt ? hunt.x : dx/dist)*spd*dt, ny = e.y + (hunt ? hunt.y : dy/dist)*spd*dt;
        if (isWalkable(nx, e.y)) e.x = nx;
        if (isWalkable(e.x, ny)) e.y = ny;
      } else {
        e.aiState = canAttack ? 'attack' : 'idle';
        if (canAttack && e.atkCd <= 0) {
          executeEnemyAttack(e, target, dx, dy, dist, berserkMult);
          if (runtime.mode !== 'map') break;
        }
      }
    }
    if (e.isBoss) {
      e.specialCd -= actionDt;
      if (canAttack && e.specialCd <= 0) {
        e.specialCd = 3.8;
        runtime.effects.push({ type:'telegraph', x:target.x, y:target.y, r:120, life:1.1, maxLife:1.1, dmg:e.dmg*outgoing*1.75, color:'#b91c1c', dmgType:inferEnemyDmgType(e, 'slam'), spell:false, attacker:e, source:`${e.name} (Boss Slam)` });
      }
    }
  }

  // Update Enemy Projectiles (including Volatile Flameblood)
  for (let i=runtime.enemyProjs.length-1; i>=0; i--) {
    if (runtime.enemyProjs.length === 0) break;
    const ep = runtime.enemyProjs[i];
    if (!ep) continue;
    if (ep.orbit) {
      ep.angle+=dt*3;
      ep.x=ep.orbit.x+Math.cos(ep.angle)*115;
      ep.y=ep.orbit.y+Math.sin(ep.angle)*115;
    }
    if (ep.homing) {
      const aim = runtime.totems.length ? enemyTarget(ep) : p;
      const a = Math.atan2(aim.y-ep.y, aim.x-ep.x);
      ep.vx = Math.cos(a)*ep.speed; ep.vy = Math.sin(a)*ep.speed;
    }
    ep.x += ep.vx*dt; ep.y += ep.vy*dt; ep.life -= dt;
    if (ep.life <= 0 || !isWalkable(ep.x, ep.y)) { runtime.enemyProjs.splice(i, 1); continue; }
    const totem = runtime.totems.find(t=>Math.hypot(t.x-ep.x,t.y-ep.y)<t.r+ep.r);
    if (totem) {
      damageTotem(totem,ep.dmg,{dmgType:ep.dmgType,spell:!!ep.spell});
      runtime.enemyProjs.splice(i,1);
      continue;
    }
    if (Math.hypot(ep.x-p.x, ep.y-p.y) < ep.r + 16) {
      if (ep.volleyId && p.hitVolleys && p.hitVolleys.has(ep.volleyId)) {
        runtime.enemyProjs.splice(i, 1); continue;
      }
      if (ep.volleyId) {
        if (!p.hitVolleys) p.hitVolleys = new Set();
        if (p.hitVolleys.size > 48) p.hitVolleys.clear();
        p.hitVolleys.add(ep.volleyId);
      }
      damagePlayer(ep.dmg, false, { projectile:true, spell:!!ep.spell, dmgType: ep.dmgType || 'phys', attacker:ep.attacker, source: ep.source || 'Enemy Projectile' });
      if (ep.poison) { p.exilePoison = 3; p.poisonScale = ep.poisonScale ?? 1; }
      if (ep.hinder && !avoidsSlow(st)) p.hinderT = 2.5;
      if (runtime.enemyProjs.length === 0) break;
      runtime.enemyProjs.splice(i, 1);
    }
  }

  // Update Player Projectiles (Pierce, Bounce, Frost Orb Shards, Returning Projectiles, New Skill Mechanics)
  const getCastHitMap = (castId: number) => {
    if (!runtime._castHits) runtime._castHits = new Map();
    if (runtime._castHits.size > 160) {
      const oldestKey = runtime._castHits.keys().next().value;
      if (oldestKey !== undefined) runtime._castHits.delete(oldestKey);
    }
    let m = runtime._castHits.get(castId);
    if (!m) { m = new Map(); runtime._castHits.set(castId, m); }
    return m;
  };
  // Projectile impacts can append new walls and spawn enemies during this loop.
  let effects = runtime.effects, scanned = 0;
  const walls: typeof runtime.effects = [];
  let enemies = runtime.enemies, indexed = 0;
  const targetsById = new Map<number | string, typeof enemies[number]>();
  let lastVolley: ReturnType<typeof createHitBatch>, volleySupports: string[];
  // Sibling projectiles share the cast's support array. The batch
  // revalidates offensive stats after each hit, proc and kill.
  function volleyBatch(supps: string[]) {
    if (!lastVolley || volleySupports !== supps) {
      volleySupports = supps;
      lastVolley = createHitBatch(supps);
    }
    return lastVolley;
  }
  capTwisters();
  shots: for (let i=runtime.projectiles.length-1; i>=0; i--) {
    const pr = runtime.projectiles[i];
    if (pr.flight) {
      if (advanceLob(pr,dt)) runtime.projectiles.splice(i,1);
      continue;
    }
    if (pr.returning) {
      if (pr.isWinterOrbProj) { pr.targetX = p.x; pr.targetY = p.y; }
      const aRet = Math.atan2(p.y - pr.y, p.x - pr.x);
      const rSpd = Math.max(420, Math.hypot(pr.vx, pr.vy));
      pr.vx = Math.cos(aRet) * rSpd;
      pr.vy = Math.sin(aRet) * rSpd;
    } else if (pr.isPhantasmProj && pr.targetId) {
      let tPos: { x: number; y: number } | null = null;
      if (pr.targetId === 'dummy' && runtime.mode === 'hideout') {
        const dmy = runtime.props.find(x => x.type === 'dummy');
        if (dmy) tPos = dmy;
      } else {
        if (enemies !== runtime.enemies || indexed > enemies.length) {
          enemies = runtime.enemies;
          targetsById.clear();
          indexed = 0;
        }
        // Stop once the target is found. A lone homing shot need not index the whole map.
        while (!targetsById.has(pr.targetId) && indexed < enemies.length) {
          const enemy = enemies[indexed++];
          if (!enemy.dead) targetsById.set(enemy.id, enemy);
        }
        const te = targetsById.get(pr.targetId);
        if (te && !te.dead) tPos = te;
      }
      if (tPos) {
        const spd = Math.hypot(pr.vx, pr.vy) || 640;
        const curA = Math.atan2(pr.vy, pr.vx);
        const desA = Math.atan2(tPos.y - pr.y, tPos.x - pr.x);
        let diff = desA - curA;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const maxTurn = 6.5 * dt;
        const nxtA = curA + Math.max(-maxTurn, Math.min(maxTurn, diff));
        pr.vx = Math.cos(nxtA) * spd;
        pr.vy = Math.sin(nxtA) * spd;
      }
    }
    const prevX = pr.x, prevY = pr.y;
    const direct = !pr.isWinterOrbProj && !pr.isBallLightning && !pr.isEchoTwister && !pr.isOrb;
    // Until it flies back to the player, a twister's place and lifetime follow from its age.
    const twisting = pr.isEchoTwister && !pr.returning;
    let travelTime = direct ? Math.min(dt, Math.max(0,pr.life)) : dt;
    const homeTime = pr.returning && direct
      ? Math.hypot(p.x-prevX,p.y-prevY)/Math.hypot(pr.vx,pr.vy) : Infinity;
    travelTime = Math.min(travelTime,homeTime);
    const wallTime = direct && !pr.returning && !pr.bounces
      ? projectileWallTime(prevX, prevY, pr.vx, pr.vy, travelTime) : Infinity;
    if (wallTime !== Infinity) travelTime = Math.max(0,wallTime-1e-7);
    const nxtX = pr.x + pr.vx * travelTime, nxtY = pr.y + pr.vy * travelTime;
    if (twisting) moveTwister(pr,dt);
    else if (!pr.returning && (pr.bounces || 0) > 0 && !isWalkable(nxtX, nxtY)) {
      if (!isWalkable(nxtX, pr.y)) pr.vx = -pr.vx;
      if (!isWalkable(pr.x, nxtY)) pr.vy = -pr.vy;
      if (isWalkable(nxtX, pr.y) && isWalkable(pr.x, nxtY)) { pr.vx = -pr.vx; pr.vy = -pr.vy; }
      pr.bounces--;
    } else {
      pr.x = nxtX; pr.y = nxtY;
    }
    if (pr.skillId==='ice_spear' || pr.isFreezingPulse || pr.isWinterOrbProj || pr.proxyHit?.fromArcanistBrand || st.asc.farShot || st.gear.longshot || st.tree.a(45313)) {
      pr.distTraveled = (pr.distTraveled || 0) + Math.hypot(pr.x - prevX, pr.y - prevY);
    }
    if (pr.skillId==='ice_spear' && !pr.secondForm && pr.distTraveled>=.3*(pr.maxDist||SKILLS.ice_spear.range)) {
      pr.secondForm=true;
      pr.pierces=Math.max(0,pr.pierces-1);
      pr.color='#e0f7ff';
    }
    if (pr.proxyHit?.fromArcanistBrand && pr.distTraveled>290) {
      const overshoot = (pr.distTraveled-290)/Math.max(1,Math.hypot(pr.vx,pr.vy));
      pr.x -= pr.vx*overshoot;
      pr.y -= pr.vy*overshoot;
      pr.distTraveled = 290;
      pr.life = 0;
      pr.canReturn = false;
    }
    if (!twisting) pr.life -= dt;

    const hitWall = wallTime !== Infinity || (!twisting && !pr.returning && (pr.bounces || 0) <= 0 && !isWalkable(pr.x, pr.y));
    if (pr.isOrb) {
      const ending = hitWall || pr.life<=0;
      const count = ending ? 39 : Math.floor(31*(1-pr.life/pr.orbLife));
      while (pr.shards<count) {
        const n = pr.shards++;
        const angle = n<31 ? n*2.4 : 31*2.4+(n-31)*Math.PI/4;
        runtime.projectiles.push({
          fromTotemId:pr.fromTotemId,proxyHit:pr.proxyHit,x:pr.x,y:pr.y,vx:Math.cos(angle)*560,vy:Math.sin(angle)*560,
          dmg:pr.dmg,dmgMap:pr.dmgMap,elem:'cold',supps:pr.supps,skillId:pr.skillId,isTriggered:pr.isTriggered,
          frostShard:true,color:'#bae6fd',life:.32,hitSet:new Set()
        });
      }
      if (!ending) continue;
    }
    const woReached = pr.isWinterOrbProj && Math.hypot((pr.targetX ?? pr.x) - pr.x, (pr.targetY ?? pr.y) - pr.y) <= Math.max(14, Math.hypot(pr.vx, pr.vy) * dt * 1.15);
    if (pr.isWinterOrbProj && (woReached || pr.life <= 0 || hitWall)) {
      if (pr.canReturn && !pr.returning) {
        pr.canReturn = false;
        pr.returning = true;
        pr.targetX = p.x;
        pr.targetY = p.y;
        pr.life = 1;
        continue;
      }
      const ex = hitWall ? pr.x : (pr.targetX ?? pr.x);
      const ey = hitWall ? pr.y : (pr.targetY ?? pr.y);
      const woR = pr.aoeRadius || WINTER_ORB_BASE_AOE;
      runtime.effects.push({mine:true, type: 'nova', x: ex, y: ey, r: woR, life: 0.20, maxLife: 0.20, color: pr.ignited ? '#fb923c' : '#38bdf8' });
      const travelDist = Math.hypot(ex - (pr.originX ?? p.x), ey - (pr.originY ?? p.y));
      let hitDmg = pr.dmg;
      let hitMap = pr.dmgMap || null;
      if ((st.seqProjLongRange || 0) > 0) {
        const lrMult = 1 + (st.seqProjLongRange / 100) * Math.min(1, travelDist / 420);
        hitDmg *= lrMult;
        if (hitMap) hitMap = scaleDmgMap(hitMap, lrMult);
      }
      const woHitOpts = { ...pr.proxyHit, projectile: true, cannotSplit: true, originX: pr.originX ?? p.x, originY: pr.originY ?? p.y, distance: travelDist };
      const woTargets = findEnemiesNear(ex, ey, woR + 64, 120).filter(e => Math.hypot(e.x - ex, e.y - ey) <= woR + (e.r || 16));
      const woBatch = woTargets.length > 1 ? createHitBatch(pr.supps || []) : undefined;
      for (const e of woTargets) {
        applyDamage(e, hitDmg, pr.elem, pr.supps || [], pr.skillId, true, pr.isTriggered, hitMap, woHitOpts, woBatch);
      }
      if (runtime.mode === 'hideout') {
        const dummy = runtime.props.find(x => x.type === 'dummy');
        if (dummy && Math.hypot(dummy.x - ex, dummy.y - ey) <= woR + 24) {
          applyDamage({ isDummy: true, x: dummy.x, y: dummy.y }, hitDmg, pr.elem, pr.supps || [], pr.skillId, true, pr.isTriggered, hitMap, woHitOpts);
        }
      }
      runtime.projectiles.splice(i, 1); continue;
    }
    if (!pr.ignited) {
      if (effects !== runtime.effects || scanned > effects.length) {
        effects = runtime.effects;
        walls.length = scanned = 0;
      }
      while (scanned < effects.length) {
        const effect = effects[scanned++];
        if (effect.type === 'wall' && effect.added) walls.push(effect);
      }
      for (const ef of walls) {
        const dx = pr.x-ef.x, dy = pr.y-ef.y;
        if (Math.abs(dx*Math.cos(ef.ang)+dy*Math.sin(ef.ang))<=ef.len/2 &&
            Math.abs(dx*Math.sin(ef.ang)-dy*Math.cos(ef.ang))<=32) {
          pr.ignited = true;
          const extraFire = ef.added*(3+Math.random()*2);
          pr.wallBurn = {secondary:ef.secondary,duration:ef.duration,killSupports:ef.supps};
          if (!pr.dmgMap) pr.dmgMap = { phys:0, fire:0, cold:0, light:0, chaos:0, [pr.elem || 'phys']: pr.dmg };
          pr.dmgMap = { ...pr.dmgMap, fire: (pr.dmgMap.fire || 0) + extraFire };
          const base = (pr.dmgMap as Record<PropertyKey, any>)[AILMENT_BASE];
          if (base) (pr.dmgMap as Record<PropertyKey, any>)[AILMENT_BASE] = {...base,fire:(base.fire||0)+extraFire};
          pr.dmg += extraFire;
          pr.color = '#fb923c';
          spawnFloater(pr.x, pr.y - 16, '\uE107 IGNITED!', '#fb923c', false); break;
        }
      }
    }

    if (pr.isWinterOrbProj) continue;

    if (pr.isBallLightning && pr.life > 0 && !hitWall) {
      pr.pulseTimer = (pr.pulseTimer ?? 0) - dt;
      if (pr.pulseTimer <= 0) {
        pr.pulseTimer += 0.15;
        const pRad = pr.pulseRadius || 105;
        const cMap = getCastHitMap(pr.castId || 0);
        const now = simulation.time;
        const targets = findEnemiesNear(pr.x, pr.y, pRad, 40);
        const batch = targets.length > 1 ? createHitBatch(pr.supps) : undefined;
        let zapped = false;
        for (const tEnemy of targets) {
          const lastT = cMap.get(tEnemy.id) ?? -99;
          if (now - lastT >= 0.145) {
            cMap.set(tEnemy.id, now);
            runtime.effects.push({mine:true, type: 'beam', x1: pr.x, y1: pr.y, x2: tEnemy.x, y2: tEnemy.y, life: 0.12, maxLife: 0.12, color: '#60a5fa' });
            applyDamage(tEnemy, pr.dmg, pr.elem, pr.supps, pr.skillId, pr.canCombo !== false, pr.isTriggered, pr.dmgMap || null, { ...pr.proxyHit, projectile:true,projectileSource:pr,distance:pr.distTraveled }, batch);
            zapped = true;
          }
        }
        if (runtime.mode === 'hideout') {
          const dummy = runtime.props.find(x => x.type === 'dummy');
          if (dummy && Math.hypot(dummy.x - pr.x, dummy.y - pr.y) <= pRad + 24) {
            const lastT = cMap.get('dummy') ?? -99;
            if (now - lastT >= 0.145) {
              cMap.set('dummy', now);
              runtime.effects.push({mine:true, type: 'beam', x1: pr.x, y1: pr.y, x2: dummy.x, y2: dummy.y, life: 0.12, maxLife: 0.12, color: '#60a5fa' });
              applyDamage({ isDummy:true, x:dummy.x, y:dummy.y }, pr.dmg, pr.elem, pr.supps, pr.skillId, pr.canCombo !== false, pr.isTriggered, pr.dmgMap || null, { ...pr.proxyHit, projectile:true,distance:pr.distTraveled });
              zapped = true;
            }
          }
        }
        if (zapped) audio.playLightning();
      }
      continue;
    }

    if (pr.isEchoTwister && pr.life > 0) pulseTwister(pr,dt,getCastHitMap(pr.castId));

    const applyProjImpact = (target: any) => {
      if (pr.skillId==='explosive_arrow') return embedFuse(pr,target);
      if (pr.groundLife || pr.skillId==='elemental_hit') {
        pr.landed=true;
        return projectileBurst(pr,target,volleyBatch(pr.supps));
      }
      let hitDmg = pr.dmg;
      let hitMap = pr.dmgMap || null;
      if (pr.frostShard || pr.isTornadoSecondary) {
        const scale = pr.frostShard ? 1+2*(1-pr.life/.32) : Math.min(1,pr.life/.24);
        hitDmg *= scale;
        if (hitMap) hitMap = scaleDmgMap(hitMap,scale);
      }
      if (pr.isFreezingPulse) {
        const ratio = Math.max(0, Math.min(1, (pr.distTraveled || 0) / Math.max(1, pr.maxDist || 480)));
        const falloff = 1 - (1 - (pr.falloffMin ?? 0.5)) * ratio;
        hitDmg = pr.dmg * falloff;
        hitMap = pr.dmgMap ? scaleDmgMap(pr.dmgMap, falloff) : null;
      }
      if ((st.seqProjLongRange || 0) > 0) {
        const lrFrac = Math.min(1, Math.hypot(pr.x - (pr.originX ?? p.x), pr.y - (pr.originY ?? p.y)) / 420);
        const lrMult = 1 + (st.seqProjLongRange / 100) * lrFrac;
        hitDmg *= lrMult;
        if (hitMap) hitMap = scaleDmgMap(hitMap, lrMult);
      }
      const volley = volleyBatch(pr.supps);
      applyDamage(target, hitDmg, pr.elem, pr.supps, pr.skillId, pr.canCombo !== false, pr.isTriggered, hitMap, { ...pr.proxyHit, fromMinion:pr.isPhantasmProj, originX: pr.originX ?? p.x, originY: pr.originY ?? p.y, distance:pr.distTraveled, projectile:true, projectileSource:pr, split:pr.split || pr.hasSplit }, volley);
      if (pr.kinetic) kineticImpact(pr,hitDmg,hitMap);
      if (pr.skillId==='fireball' || pr.skillId==='frost_shot' || pr.skillId==='lightning_arrow') {
        const r = pr.burstRadius || 110;
        runtime.effects.push({mine:true,type:'nova',x:target.x,y:target.y,r,life:.2,maxLife:.2,color:pr.color});
        for (const other of findEnemiesNear(target.x,target.y,r,pr.skillId==='lightning_arrow' ? 4 : 60)) {
          if (other===target) continue;
          const dx=other.x-target.x, dy=other.y-target.y;
          if (pr.skillId==='frost_shot' && dx*pr.vx+dy*pr.vy<.5*Math.hypot(dx,dy)*Math.hypot(pr.vx,pr.vy)) continue;
          applyDamage(other,hitDmg,pr.elem,pr.supps,pr.skillId,true,pr.isTriggered,hitMap,{...pr.proxyHit, distance:pr.distTraveled},volley);
        }
      }
    };

    const wide = pr.pierces===Infinity || pr.isFreezingPulse || pr.isFrostbolt || pr.skillId==='soulrend' || pr.isTornadoPrimary;
    const endX = pr.x, endY = pr.y, endLife = pr.life, endDistance = pr.distTraveled;
    const contacts = direct
      ? projectileContacts(prevX, prevY, endX, endY, pr.hitRadius || 26, pr.hitSet) : [];
    for (const {target:hit, t} of contacts) {
      if (hit.dead || (hit.inStasis && hit.brokenOut)) continue;
      if ((pr.isEtherealKnife || pr.isTornadoSecondary) && pr.castId) {
        const hits = getCastHitMap(pr.castId);
        if (hits.has(hit.id)) continue;
        hits.set(hit.id, 1);
      }
      pr.x = prevX + (endX-prevX)*t;
      pr.y = prevY + (endY-prevY)*t;
      pr.hitSet.add(hit.id);
      if (endDistance) pr.distTraveled = endDistance - (1-t)*Math.hypot(endX-prevX,endY-prevY);
      if (pr.frostShard || pr.isTornadoSecondary) pr.life = endLife + dt - travelTime*t;
      applyProjImpact(hit);
      if (pr.pierces > 0) { pr.pierces--; continue; }
      if (wide) continue;
      if (!hit.isDummy && pr.chains > 0) {
        pr.chains--;
        const nxt = findEnemiesNear(hit.x, hit.y, pr.proxyHit?.fromArcanistBrand ? 144 : 240, 4).find(x => !pr.hitSet.has(x.id));
        if (nxt) {
          const a = Math.atan2(nxt.y-pr.y, nxt.x-pr.x), spd = Math.hypot(pr.vx, pr.vy);
          pr.vx = Math.cos(a)*spd; pr.vy = Math.sin(a)*spd; pr.life = 0.5; continue shots;
        }
      }
      if (pr.fork) {
        pr.fork = false;
        const baseA = Math.atan2(pr.vy, pr.vx), spd = Math.hypot(pr.vx, pr.vy);
        const gem=getSupportDefs(pr.supps).find(g=>g.fork);
        const count=gem?.forkCount??2;
        const depth=(pr.forkDepthRemaining??gem?.forkDepth??1)-1;
        for (let j=0;j<count;j++) {
          const angle=baseA+0.42*(2*j/(count-1)-1);
          runtime.projectiles.push({...pr,vx:Math.cos(angle)*spd,vy:Math.sin(angle)*spd,life:0.45,
            fork:depth>0,forkDepthRemaining:depth,hitSet:new Set(pr.hitSet)});
        }
      }
      if (pr.canReturn && !pr.returning) {
        const retMult = pr.returnDamageMult ?? 0.50;
        pr.returning = true;
        pr.canReturn = false;
        pr.hitSet = new Set([hit.id]);
        if (pr.isEtherealKnife || pr.isTornadoSecondary) pr.castId = (runtime._castSeq = (runtime._castSeq || 0) + 1);
        pr.dmg *= retMult;
        if (pr.dmgMap) pr.dmgMap = scaleDmgMap(pr.dmgMap, retMult);
        pr.life = 0.75;
        continue shots;
      }
      runtime.projectiles.splice(i, 1);
      continue shots;
    }
    pr.x = endX;
    pr.y = endY;
    pr.life = endLife;
    pr.distTraveled = endDistance;
    if (hitWall && pr.kinetic) kineticImpact(pr);
    if (pr.isTornadoPrimary && (pr.life <= 0 || hitWall)) {
      const dx = pr.x;
      const dy = pr.y;
      const secCnt = pr.secondaryCount || 3;
      const detCastId = (runtime._castSeq = (runtime._castSeq || 0) + 1);
      const offset = Math.random() * Math.PI * 2;
      for (let k = 0; k < secCnt; k++) {
        const sa = offset + (k / secCnt) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
        runtime.projectiles.push({
          fromTotemId:pr.fromTotemId, proxyHit:pr.proxyHit, x: dx, y: dy, vx:Math.cos(sa)*Math.hypot(pr.vx,pr.vy), vy:Math.sin(sa)*Math.hypot(pr.vx,pr.vy),
          dmg: pr.dmg, dmgMap: pr.dmgMap ? { ...pr.dmgMap } : null, elem: pr.elem,
          supps: pr.supps || [], skillId: pr.skillId, isTriggered: pr.isTriggered,
          color: pr.color, life: 0.48, ignited: pr.ignited,
          isTornadoSecondary: true, castId: detCastId,
          pierces: pr.secondaryPierces || 0, canReturn: !!pr.secondaryCanReturn, returning: false,
          returnDamageMult: pr.secondaryReturnDamageMult ?? 0.50,
          chains: pr.secondaryChains || 0, fork: !!pr.secondaryFork, hitSet: new Set()
        });
      }
      runtime.effects.push({mine:true, type: 'tornado_vortex', x: dx, y: dy, r: 44, life: 0.24, maxLife: 0.24, color: '#e2e8f0' });
      audio.playWindBurst();
      runtime.projectiles.splice(i, 1); continue;
    }
    if (pr.life <= 0 || hitWall) {
      if (pr.groundLife && !pr.landed) projectileBurst(pr,pr,volleyBatch(pr.supps));
      if (pr.isOrb) {
        const orbR = pr.orbRadius || 150;
        runtime.effects.push({mine:true, type:'nova', x:pr.x, y:pr.y, r:orbR, life:0.28, maxLife:0.28, color:'#7dd3fc' });
        pr.canReturn = false;
        audio.playShatter();
      }
      if (pr.canReturn && !pr.returning) {
        const retMult = pr.returnDamageMult ?? 0.50;
        pr.returning = true;
        pr.canReturn = false;
        pr.hitSet = new Set();
        if (pr.isEtherealKnife || pr.isTornadoSecondary || pr.isBallLightning) pr.castId = (runtime._castSeq = (runtime._castSeq || 0) + 1);
        pr.dmg *= retMult;
        if (pr.dmgMap) pr.dmgMap = scaleDmgMap(pr.dmgMap, retMult);
        // The player may have walked far during a twister's trip.
        pr.life = pr.isEchoTwister ? 1.5 : 0.75;
        continue;
      }
      runtime.projectiles.splice(i, 1); continue;
    }
    if (pr.returning && !pr.isWinterOrbProj && (homeTime <= dt || Math.hypot(p.x - pr.x, p.y - pr.y) < 24)) {
      runtime.projectiles.splice(i, 1); continue;
    }
  }

  // Overlapping zones share stat lookups for this tick, but each still deals its own damage.
  let groundHits: ReturnType<typeof createHitBatch>;
  for (let i=runtime.effects.length-1; i>=0; i--) {
    const ef = runtime.effects[i];
    const decay = ef.type==='skill_dot' ? getEnemyCurseModifiers(ef.target,st).ailmentDecayMult : 1;
    ef.life -= dt*decay;
    if (ef.sweep && sweepHitsPlayer(ef)) {
      damagePlayer(ef.dmg,false,{dmgType:'light',attacker:ef.attacker, source:ef.source});
      if (runtime.mode!=='map') break;
    }
    if (ef.type==='gem_channel') tickChannel(ef);
    if (ef.type==='gem_ground') tickGround(ef,dt,groundHits ??= createHitBatch([]));
    if (ef.type==='skill_dot' || ef.type==='wall' || ef.type==='toxic_pod') {
      ef.tick += Math.min(dt,Math.max(0,ef.life/decay+dt));
      if (ef.tick>=.2 || ef.life<=0) {
        const amount = ef.dmg*ef.tick;
        ef.tick = 0;
        const opts = {...(ef.type==='wall' && {killSupports:ef.supps}),...ef.proxyHit,isDot:true};
        if (ef.target) {
          if (ef.target.dead) ef.life = 0;
          else {
            applyDamage(ef.target,amount,ef.elem,[],ef.skillId,false,true,null,opts);
            if (ef.skillId==='essence_drain' && ef.proxyHit?.fromTotemId==null && !st.keystones.has('vaal_pact')) {
              const recovery=ESSENCE_DRAIN_RECOVERY*amount*st.lifeRecovery;
              if (st.keystones.has('zealots_oath')) regenEs(recovery);
              else p.hp=Math.min(Math.max(p.hp,p.maxHp),p.hp+recovery);
            }
          }
        } else if (ef.type==='wall') {
          for (const enemy of nearbyTargets(ef,ef.len/2+24)) {
            const dx=enemy.x-ef.x,dy=enemy.y-ef.y;
            if (Math.abs(dx*Math.sin(ef.ang)-dy*Math.cos(ef.ang))>32) continue;
            applyDamage(enemy,amount,'fire',[],ef.skillId,false,true,null,opts);
            if (ef.secondary) applySkillDebuff(enemy,ef.skillId,'fire',ef.secondary,ef.duration);
          }
        } else hitEnemiesInRadius(ef.x,ef.y,ef.r,amount,'chaos',[],ef.skillId,false,true,null,opts);
      }
    }
    if (ef.life <= 0) {
      if (ef.type==='gem_delay' || ef.type==='gem_channel') ef.resolve();
      if (ef.type==='burstingToad') curseBlast('bursting_toad',ef,ef.level,ef.links);
      if (ef.type === 'telegraph') {
        for (const t of [...runtime.totems]) if (Math.hypot(t.x-ef.x,t.y-ef.y)<=ef.r)
          damageTotem(t,ef.dmg,{dmgType:ef.dmgType,spell:ef.spell !== false,chill:ef.chillPlayer ? 0.3 : 0});
        if (ef.dashEnemy && !ef.dashEnemy.dead && fits(ef.x,ef.y,ef.dashEnemy.r)) {
          ef.dashEnemy.x=ef.x; ef.dashEnemy.y=ef.y;
        }
        runtime.effects.push({ type:'slam', x:ef.x, y:ef.y, r:ef.r, life:0.25, maxLife:0.25, color:ef.color || '#dc2626' });
        audio.playEnemySlam();
        if (Math.hypot(p.x-ef.x, p.y-ef.y) <= ef.r) {
          damagePlayer(ef.dmg, false, { spell:ef.spell !== false, dmgType: ef.dmgType || 'phys', attacker:ef.attacker, source: ef.source || 'Enemy Slam' });
          if (runtime.mode!=='map') break;
          if (ef.chillPlayer && !avoidsSlow(st) && !st.purityImmune && !st.shrineImpenetrable) p.hinderT = Math.max(p.hinderT || 0, 2.5);
          if (ef.burnPlayer) spawnFloater(p.x, p.y - 42, '\uE107 SCORCHED!', '#fb923c', false);
        }
      } else if (ef.type === 'lunge_line') {
        // Visual wind-up telegraph expires cleanly
      } else if (ef.supportProc) {
        runtime.effects.push({mine:true,type:'slam',eruption:ef.supportProc,ang:ef.ang,x:ef.x,y:ef.y,r:ef.r,life:0.32,maxLife:0.32,color:ef.color});
        hitEnemiesInRadius(ef.x,ef.y,ef.r,ef.dmg,ef.supportProc==='fissure'?'fire':'cold',[],null,false,true,ef.dmgMap,
          {...ef.proxyHit,supportProc:ef.supportProc});
      } else if (ef.type==='ground_wave') {
        runtime.effects.push({mine:true,type:'slam',x:ef.x,y:ef.y,r:ef.r,life:.24,maxLife:.24,color:ef.color});
        hitEnemiesInRadius(ef.x,ef.y,ef.r,ef.dmg,ef.elem,ef.supps,ef.skillId,true,ef.isTriggered,ef.dmgMap,ef.proxyHit);
      } else if (ef.type === 'god_hammer') {
        runtime.effects.push({mine:true, type:'slam', x:ef.x, y:ef.y, r:ef.r, life:0.35, maxLife:0.35, color:'#fbbf24' });
        audio.playSlam();
        hitEnemiesInRadius(ef.x, ef.y, ef.r, ef.dmg, ef.elem || 'fire', ef.supps || [], ef.skillId || 'hammer_of_gods', true, ef.isTriggered, ef.dmgMap || null, { ...ef.proxyHit, isRuthless: !!ef.isRuthless });
      }
      runtime.effects.splice(i, 1);
    }
  }

  if (updateGroundLoot(dt)) updateHUD();

  // Compact in draw order without shifting the tail for each expiry.
  let kept = 0;
  for (let i=0; i<runtime.particles.length; i++) {
    const pt = runtime.particles[i]; pt.x+=pt.vx*dt; pt.y+=pt.vy*dt; pt.life-=dt;
    if (pt.life>0) runtime.particles[kept++] = pt;
  }
  runtime.particles.length = kept;
  kept = 0;
  for (let i=0; i<runtime.floaters.length; i++) {
    const fl = runtime.floaters[i]; fl.y-=36*dt; fl.life-=dt;
    if (fl.life>0) runtime.floaters[kept++] = fl;
  }
  runtime.floaters.length = kept;

  const dDps = runtime.dummyDps;
  dDps.elapsed += dt;
  if (dDps.visible) {
    dDps.idleTimer += dt;
    dDps.activeTime += dt;
    if (dDps.idleTimer >= 3.0) {
      resetDummyDps();
    } else {
      recomputeDummyDps();
    }
  }

  const lean = gazeView(), wanted = (usesHomeCamera() ? runtime.cam.homeZoom : runtime.cam.targetZoom) || 1;
  runtime.cam.zoom = (runtime.cam.zoom || 1) + (wanted + (Math.min(wanted, .46) - wanted) * lean - (runtime.cam.zoom || 1)) * Math.min(1, dt * 12);
  const camZ = runtime.cam.zoom || 1;
  runtime.cam.x = p.x - (canvas.width / 2) / camZ;
  runtime.cam.y = p.y - (canvas.height / 2) / camZ;
  if (lean) {
    runtime.cam.x += (runtime.pinnacleBoss.arena.x - p.x) * .16 * lean;
    runtime.cam.y += (runtime.pinnacleBoss.arena.y - p.y) * .16 * lean;
  }
  const shake = awakeningShake();
  if (shake) {
    runtime.cam.x += shake.x;
    runtime.cam.y += shake.y;
  }
  updateBarsHUD();
  updateDropFeed(dt);
  prepareDamage(st,dt);
}

export function updateGroundLoot(dt: number) {
  const p = runtime.player;
  let collectedLoot = false;
  sweepForfeitedLoot();
  stackNewPickups(runtime.groundLoot);
  const magnetOn = state.magnet !== false;
  for (let i=runtime.groundLoot.length-1; i>=0; i--) {
    const l = runtime.groundLoot[i];
    l.age = (l.age || 0) + dt;
    if (l.item?.fx === 'solid_river') l.riverAge = (l.riverAge || 0) + dt;
    if (l.t < 1) { l.t = Math.min(1, l.t + dt*3.5); l.x += (l.tx-l.x)*dt*6; l.y += (l.ty-l.y)*dt*6; }
    if (isMagnetic(l) && pullPickup(l, p, dt, magnetOn)) {
      if (l.kind === 'card') {
        collectCard(l.cardId, l.amt);
        spawnFloater(p.x, p.y-26, `+${l.amt ?? 1} ${l.label}`, l.color, true);
      } else if (l.kind === 'map') {
        collectMap(l);
      } else {
        state.currencies[l.curId] = (state.currencies[l.curId]||0) + l.amt;
        spawnFloater(p.x, p.y-26, `+${l.amt} ${CURRENCIES[l.curId].icon}`, CURRENCIES[l.curId].color, false);
      }
      runtime.groundLoot.splice(i, 1); collectedLoot = true;
    }
  }

  return collectedLoot;
}

export function spawnParticles(x, y, color, count, mine = false) {
  // Keep a second screenful in reserve for expiring and offscreen sparks.
  count = Math.min(count, 180 - runtime.particles.length);
  for (let i=0; i<count; i++) {
    const a = Math.random()*Math.PI*2, s = 40+Math.random()*130;
    runtime.particles.push({ mine, x, y, vx:Math.cos(a)*s, vy:Math.sin(a)*s, color, life:0.22+Math.random()*0.22, sz:2.5+Math.random()*2.5 });
  }
}

export function spawnFloater(x, y, text, color, big) {
  if (runtime.floaters.length > 75) runtime.floaters.shift();
  runtime.floaters.push({ x, y, text, color, big, life: big ? 1.1 : 0.7 });
}
