import { equipmentConditions } from '../engine/treeStatParser';
import type { GemItem } from '../types';
import { skillAtLevel } from '../data/skillLevels';
import { isWeaponLocal, localDamageTypes } from '../data/affixes';
import { beltShrines } from '../data/mirage';
import { resolveAuras } from './auras';
import { linkedMedium } from './mediums';
import { ascCombat, ascendancyStats, onCreatedGround } from '../engine/ascendancyEffects';
import { ascendancyFlags } from '../engine/ascendancy';
import { ATLAS_NODE_MAP } from '../data/atlasTree';

import { CLASSES } from '../data/classes';

import { jewelEffects } from './jewels';
import { PASSIVE_NODES, getMasteryEffect } from '../data/passiveTree';

import { HH_MOD_STATS } from '../data/rareMods';

import { AURAS, SKILLS } from '../data/skills';

import { calculateSkillDamage } from '../engine/skillDamage';

import { supportCost, isSupportCompatible, getSupportDefs } from '../data/supports';

import { EQUIP_SLOTS, createEmptyEternityBuffs, getMagebloodSummary } from '../data/uniques';

import { getPetBonuses } from '../engine/pactspirits';

import { normalizeItem } from './items';

import { getActiveAtlasNodes } from './save';

import { clearBladeVortex, resetSupportEffects, runtime, state } from './store';

export const MAX_DODGE = 75;

export function getPlayerStats(): Record<string, any> {
  const asc = ascendancyFlags();
  const cls = CLASSES[state.classId], lvl = state.level;
  let hp = cls.hp + (lvl-1)*24, mp = cls.mp + (lvl-1)*7, es = 0;
  const classDamage = cls.dmg + (lvl-1)*4.2;
  let dmg = classDamage, crit = cls.crit, critMulti = 175, speed = cls.speed, atkSpd = 0;
  let leech = 1, dmgPct = 0, physDmgPct = 0, elemDmgPct = 0, fireDmgPct = 0, coldDmgPct = 0, lightDmgPct = 0, chaosDmgPct = 0;
  const addTypedDmgPct = (x) => {
    physDmgPct += x.physDmgPct || 0;
    chaosDmgPct += x.chaosDmgPct || 0;
    if (x.elemDmgPct) {
      elemDmgPct += x.elemDmgPct;
      fireDmgPct += x.elemDmgPct + (x.fireDmgPct || 0);
      coldDmgPct += x.elemDmgPct + (x.coldDmgPct || 0);
      lightDmgPct += x.elemDmgPct + (x.lightDmgPct || 0);
    } else if (
      x.fireDmgPct &&
      Math.abs((x.fireDmgPct || 0) - (x.coldDmgPct || 0)) < 1e-9 &&
      Math.abs((x.coldDmgPct || 0) - (x.lightDmgPct || 0)) < 1e-9
    ) {
      elemDmgPct += x.fireDmgPct;
      fireDmgPct += x.fireDmgPct;
      coldDmgPct += x.coldDmgPct;
      lightDmgPct += x.lightDmgPct;
    } else {
      fireDmgPct += x.fireDmgPct || 0;
      coldDmgPct += x.coldDmgPct || 0;
      lightDmgPct += x.lightDmgPct || 0;
    }
  };
  let convPhysToFire = 0, convPhysToCold = 0, convPhysToLight = 0, convLightToCold = 0, convLightToFire = 0, convColdToFire = 0, convElemToChaos = 0;
  let hpPct = 0, esPct = 0, mpPct = 0, extraProj = 0, aoe = 0, res = 15, armor = 20, eva = 20;
  let cdr = 0, iiq = 0, iir = 0, skillLvl = 0, manaCost = 0, dodge = 0;
  let physDr = 0, esRechargeMult = 1, purityImmune = false;
  let lifeOnKill = 0, manaOnKill = 0, esOnKill = 0, hpRegen = 0, mpRegen = 0;
  let lifeRegenPct = 0, physAsExtraFire = 0, moreDot = 0, skillDurationPct = 0, moreSpellDmg = 0, spellCritPct = 0;
  let shrineEffectPct = 0, shrineProjSpeedMult = 1, shrineMoreDmg = 0, shrineKnockback = 0;
  let shrineDiamond = false, shrineEcho = false, shrineMassiveScale = 1, shrineReplenishPct = 0;
  let shrineImpenetrable = false, shrineExtraChaosPct = 0, shrineGloom = false, shrineInvuln = false;
  let dotMulti = 0, projChain = 0, projFork = 0, explodePct = 0, resEff = 0;
  let maxRes = 75, armorPct = 0, evaPct = 0, sulphurGround = false;
  let seqPhysExtra = 0, seqMoreElem = 0, seqElemPen = 0, seqMoreDot = 0, seqSkillDur = 0, seqArcaneSurge = 0, seqNonChaosAsChaos = 0, seqAoeSpeed = 0;
  let seqMorePhys = 0, seqDoubleDmg = 0, seqExplodePct = 0, seqCull12 = 0, seqMeleeAoeDmg = 0, seqSpellLvl = 0, seqAttackLvl = 0;
  let seqProjLongRange = 0, seqProjPierce = 0, seqProjSpd = 0, seqSniperFocus = 0, seqAuraEffPct = 0, seqMaxRes = 0, seqLifeEsRegen = 0, seqRecoupPct = 0, seqFortress = 0, seqFreezeImmune = false;
  let maxEnd = 3, maxFrenzy = 3, maxPower = 3, chargeDurPct = 0, elemDr = 0;
  let endOnHit = 0, endOnKill = 0, frenzyOnKill = 0, frenzyOnHit = 0, frenzyOnShatter = 0, powerOnCrit = 0, powerOnKill = 0;
  const keystones = new Set(), uniques = new Set(), masteryFlags = new Set();

  const ailments = {
    igniteChance:0, shockChance:0, freezeChance:0, scorchChance:0, brittleChance:0, sapChance:0, bleedChance:0, poisonChance:0,
    nonDamagingAilmentEffect:0, shockEffectMod:0, chillEffectMod:0, scorchEffectMod:0, brittleEffectMod:0, sapEffectMod:0,
    ailmentDuration:0, freezeDuration:0, igniteDuration:0, bleedDuration:0, poisonDuration:0,
    ailmentDamage:0, dotDamage:0, bleedDamage:0, dotMultiplier:0, fireDotMulti:0, physDotMulti:0, chaosDotMulti:0,
    fasterAilments:0, fasterIgnite:0, fasterBleed:0, fasterPoison:0,
    allDamageCanIgnite:false, allDamageCanShock:false, allDamageCanChill:false, allDamageCanPoison:false
  };
  const curses = { extraCurses:0, curseEffectPct:0, markEffectPct:0, curseDurationPct:0, bypassHexproof:false };
  const proxies = {
    maxBrands: 3,
    maxBrandsPerEnemy: 1,
    brandDmgPct: 0,
    brandCritPct: 0,
    brandCritMulti: 0,
    brandDurationPct: 0,
    brandActivationFreqPct: 0,
    brandAttachmentRangePct: 0,
    brandRecallCdrPct: 0,
    maxTotems: 0,
    maxBallistaTotems: 0,
    totemDmgPct: 0,
    totemLifePct: 0,
    totemElemRes: 0,
    totemPlacementSpeedPct: 0,
    totemDurationPct: 0,
    totemCastSpeedPct: 0,
    totemAttackSpeedPct: 0,
  };
  function addSpecialStats(x) {
    skillDurationPct += x.skillDurationPct || 0;
    for (const key in curses) if (x[key]) curses[key] = key==='bypassHexproof' ? true : curses[key]+x[key];
    for (const key in proxies) proxies[key] += x[key] || 0;
    for (const key in ailments) if (x[key]) ailments[key] = typeof ailments[key]==='boolean' ? true : ailments[key]+x[key];
  }
  const gear: Record<string,number> = {};
  let globalCritPct = 0, attackCritPct = 0;
  const addItemStatMap = (x) => {
    if (!x) return;
    for (const key in x) if (typeof x[key] === 'number') gear[key] = (gear[key] || 0)+x[key];
    addSpecialStats(x);
    hp+=x.hp||0; mp+=x.mp||0; es+=x.es||0; dmg+=x.dmg||0; crit+=x.crit||0; critMulti+=x.critMulti||0;
    speed+=x.speed||0; atkSpd+=x.atkSpd||0; leech+=x.leech||0; dmgPct+=x.dmgPct||0; hpPct+=x.hpPct||0;
    addTypedDmgPct(x);
    convPhysToFire+=x.convPhysToFire||0; convPhysToCold+=x.convPhysToCold||0; convPhysToLight+=x.convPhysToLight||0;
    convLightToCold+=x.convLightToCold||0; convLightToFire+=x.convLightToFire||0; convColdToFire+=x.convColdToFire||0; convElemToChaos+=x.convElemToChaos||0;
    aoe+=x.aoe||0; res+=x.res||0; armor+=x.armor||0; eva+=x.eva||0; cdr+=x.cdr||0;
    iiq+=x.iiq||0; iir+=x.iir||0; skillLvl+=x.skillLvl||0; manaCost+=x.manaCost||0;
    lifeOnKill+=x.lifeOnKill||0; manaOnKill+=x.manaOnKill||0; esOnKill+=x.esOnKill||0;
    hpRegen+=x.hpRegen||0; mpRegen+=x.mpRegen||0; dotMulti+=x.dotMulti||0;
    extraProj+=x.extraProj||0; projChain+=x.projChain||0; projFork+=x.projFork||0;
    explodePct+=x.explodePct||0; resEff+=x.resEff||0; physDr+=x.physDr||0;
    maxEnd+=x.maxEnd||0; maxFrenzy+=x.maxFrenzy||0; maxPower+=x.maxPower||0;
    chargeDurPct+=x.chargeDurPct||0; endOnHit+=x.endOnHit||0; endOnKill+=x.endOnKill||0;
    frenzyOnKill+=x.frenzyOnKill||0; frenzyOnHit+=x.frenzyOnHit||0; frenzyOnShatter+=x.frenzyOnShatter||0;
    powerOnCrit+=x.powerOnCrit||0; powerOnKill+=x.powerOnKill||0;
    seqPhysExtra+=x.seqPhysExtra||0; seqMoreElem+=x.seqMoreElem||0; seqElemPen+=x.seqElemPen||0;
    seqMoreDot+=x.seqMoreDot||0; seqSkillDur+=x.seqSkillDur||0; seqArcaneSurge+=x.seqArcaneSurge||0;
    seqNonChaosAsChaos+=x.seqNonChaosAsChaos||0; seqAoeSpeed+=x.seqAoeSpeed||0;
    seqMorePhys+=x.seqMorePhys||0; seqDoubleDmg+=x.seqDoubleDmg||0; seqExplodePct+=x.seqExplodePct||0;
    seqCull12+=x.seqCull12||0; seqMeleeAoeDmg+=x.seqMeleeAoeDmg||0; seqSpellLvl+=x.seqSpellLvl||0; seqAttackLvl+=x.seqAttackLvl||0;
    seqProjLongRange+=x.seqProjLongRange||0; seqProjPierce+=x.seqProjPierce||0; seqProjSpd+=x.seqProjSpd||0; seqSniperFocus+=x.seqSniperFocus||0;
    seqAuraEffPct+=x.seqAuraEffPct||0; seqMaxRes+=x.seqMaxRes||0; seqLifeEsRegen+=x.seqLifeEsRegen||0; seqRecoupPct+=x.seqRecoupPct||0;
    seqFortress+=x.seqFortress||0;
    if (x.seqFreezeImmune || (x.seqFortress || 0) > 0) seqFreezeImmune = true;
  };

  EQUIP_SLOTS.forEach(s => {
    const it = state.equipped[s]; if (!it || it.bricked) return;
    if (it.fx) uniques.add(it.fx);
    // Unique rolls remain on the item for Divine Orbs and the codex.
    const stats = it.stats || {};
    addItemStatMap(it.baseId && it.rarity === 'unique'
      ? Object.fromEntries(Object.entries(stats).filter(([key])=>!isWeaponLocal(key))) : stats);
    // These local bonuses depend on the skill, unlike other gear bonuses.
    if (it.fx === 'asenaths' || it.fx === 'bubonic_trail') explodePct -= it.stats?.explodePct || 0;
    if (it.fx === 'abyssus') critMulti -= it.stats?.critMulti || 0;
    if (it.fx === 'cold_iron') {
      gear.physicalLevel = (gear.physicalLevel || 0) + (it.stats?.spellLevel || 0);
      gear.spellLevel = (gear.spellLevel || 0) - (it.stats?.spellLevel || 0);
    }
    if (s === 'chest' && asc.unbreakable) armor += it.stats?.armor || 0;
    if (Array.isArray(it.implicits) && it.implicits.length) {
      const impStats: Record<string, any> = {};
      it.implicits.forEach(imp => {
        if (imp && imp.stat && typeof imp.val === 'number') {
          if (it.baseId && isWeaponLocal(imp.stat)) return;
          // Native critical chance increases are relative. Explicit crit rolls add points.
          if (imp.source === 'base' && it.slot === 'weapon' && (imp.stat === 'crit' || imp.stat === 'attackCrit')) {
            const pct = imp.val;
            if (imp.stat === 'crit') globalCritPct += pct;
            else attackCritPct += pct;
            return;
          }
          impStats[imp.stat] = (impStats[imp.stat] || 0) + imp.val;
        }
      });
      addItemStatMap(impStats);
      if (s === 'chest' && asc.unbreakable) armor += impStats.armor || 0;
    }
    if (it.fx === 'kalandra_touch') {
      const otherRing = s === 'ring1' ? state.equipped.ring2 : (s === 'ring2' ? state.equipped.ring1 : null);
      if (otherRing && !otherRing.bricked && otherRing.fx !== 'kalandra_touch') {
        addItemStatMap(otherRing.stats || {});
        if (Array.isArray(otherRing.implicits) && otherRing.implicits.length) {
          const otherImpStats: Record<string, any> = {};
          otherRing.implicits.forEach(imp => {
            if (imp && imp.stat && typeof imp.val === 'number') {
              otherImpStats[imp.stat] = (otherImpStats[imp.stat] || 0) + imp.val;
            }
          });
          addItemStatMap(otherImpStats);
        }
      }
    }
    if (it.fx === 'mageblood') {
      normalizeItem(it);
      const mb = getMagebloodSummary(it).stats;
      // Legacy effects are flask bonuses, separate from equipment modifiers.
      const { maxRes:legacyCap, ...legacyStats } = mb;
      addItemStatMap(legacyStats);
      gear.maxRes = (gear.maxRes || 0) + (legacyCap || 0);
      if (mb.sulphurGround) sulphurGround = true;
    }
  });

  const conditions = equipmentConditions(state.equipped.weapon,state.equipped.offhand);
  const applyPassiveStats = (x) => {
    if (!x) return;
    for (const key in x) {
      if (!key.includes(':')) continue;
      const [condition,stat]=key.split(':');
      if (conditions.has(condition)) applyPassiveStats({[stat]:x[key]});
    }
    seqRecoupPct+=x.seqRecoupPct||0;
    shrineEffectPct+=x.shrineEffectPct||0;
    physAsExtraFire+=x.physExtraFire||0;
    addSpecialStats(x);
    for (const key of ['str','dex','int','allAttributes','strPct','dexPct','intPct','accuracy','accuracyPct',
      'attackDamage','spellDamage','projectileDamage','areaDamage','meleeDamage','meleePhys','attackPhys','bowDamage',
      'attackSpeed','castSpeed','moveSpeed','projectileSpeed','manaRegenRate','mpPct','fireRes','coldRes','lightRes',
      'chaosRes','elemRes','block','spellBlock','suppress','flaskDuration','flaskGain','regenRate','esRegen',
      'minionLife','minionAttack','minionMove','minionCrit','minionMulti','minionDouble','minionBlock',
      'minionSpellBlock','minionBlockLife','minionRegen','minionShield','minionChaosRes','minionRes','minionMaxRes',
      'minionDr','minionOnslaught','minionUnholy','minionIgnore','minionPen','minionArea','minionLeech',
      'aggravate','critAggravate','stunAggravate','exertAggravate','doubleDamage','attackBlind','knockChance',
      'knockbackDist','crueltyEffect','masteryStr','masteryInt','masteryDex','lowestDamage','bleedCrit','fullCrit',
      'fullMulti','igniteHit','rareHit','endBleedMulti','critDotMulti','killDot','fullAttackSpeed',
      'preventSuppressed','manaRecoup','physRecoup','pierce','curseCostEfficiency','minionReducedRecovery','minionDeathLife','minionDuration','minionDamage','minionCast','attackAilment','attackElemental','attackCold','attackLight','attackFire',
      'surgeEffect','elusiveEffect','fortifyAttack','blindEffect','blindDuration','poisonDamage','meleeSpeed',
      'spellDot','spellEfficiency','markEfficiency','moveCdr','hexArea','curseEfficiency','lifeEfficiency','auraArea',
      'heraldBuff','heraldEfficiency','shieldEs','markedDamage','blindCrit','hitEvasion','notHitArmour','noDamageMove',
      'attackFireDot','spellDotMulti','attackMulti','lightSkillMulti','spellPoison','randomChargeKill','markedFrenzy',
      'lifeCurse','manaCurse','lifeCurseKill','manaCurseKill','markCast','manaOnHit','meleeArea','spellArea','guardCdr',
      'projectileMulti','wandExtraLight','mineDamage','trapDamage','mineDuration','mineSpeed','trapSpeed','trapTrigger','trapCdr','mineEfficiency',
      'mineCrit','trapCrit','mineAura','mineMulti','trapMulti','trapFrenzy','trapPower','minePower','extraTraps',
      'extraMines','trapUses','trapArea','mineArea','recentMineArea','recentMineDamage','detonationSpeed','mineRepeat',
      'trapRepeat','minePen','trapHeal','mineRegen','mineTrapCdr','recentMineCrit','recentMineMulti',
      'warcryDuration','warcrySpeed','warcryCdr','warcryBuff','warcryPower','tauntDuration','warcryArea',
      'extraExert','exertDamage','cryHeal','cryTaken','cryMelee','cryDamage','manaFlask','flaskRate','flaskCost','manaFlaskRate','critFlaskGain','flaskElemental','lifeFlaskGen',
      'manaFlaskGen','flaskHeal','flaskRegen','flaskManaHit','markedFlasks','ailmentFlasks','flaskCrit','curseTaken',
      'groundEffect','hallowingEffect','physExtraLight','strikeRange','fortifyDuration','stunDuration','endStun','enemyStunThreshold','fullStun','selfIgniteDuration',
      'fortifyDefences','minRage','doubleStun','tripleDamage','endMeleeCrit','endMeleeStun','endStunChance',
      'frenzyUnique','elusiveBlock','rageTaken','rageDelay','fasterRage','rageArmour','rageMovement','critArea',
      'noCritMulti','noBlockChance','stunBlock','critBlock','staffEsBlock','staffLifeBlock','fortifyAilments',
      'fortifyGain','uniqueFortify','lostFortifyLife','fortifyKill','fortifyRegen','stunFortify','stunnedMulti',
      'impaleDuration','extraImpaleHits','firstImpale','hitArmour','notHitEvasion','fullLifeSuppress',
      'fullEsSuppress','recentHitSuppress','esSuppress','flaskSuppress','attackBlockCap','spellBlockCap','lifeBlock','manaBlock','esSpellBlock','spellPerBlock','blockPerShield',
      'shieldAttack','shieldMulti','manaPerSpellBlock','recentBlockArmour','powerBlock','powerSpellBlock',
      'endBlock','frenzyBlock','frenzyAttackBlock','meleeMulti','attackPoison','weaponPen','accuracyLevel',
      'minEnd','minPower','minFrenzy','powerDamage','endDamage','frenzyDamagePct','powerArea','endArea',
      'powerMulti','powerSpell','powerWand','powerMana','powerCritPct','endArmour','endRegen','frenzyEva','frenzyMove','frenzyAttack',
      'manaLeechRate','esLeechRate','lifeLeechCap','manaLeechCap','esLeechCap','spellEsLeech','instantLeech',
      'leechDefences','leechAttack','leechSpeed','instantLifeLeech','physAttackLeech','physAttackManaLeech',
      'attackLeech','attackManaLeech','ignoreArmour','attackColdPen','meleeCritPct','lifeFlask','flaskEffect',
      'impaleEffect','impaleChance','poisonMulti','bleedMulti','rageOnHit','leechRecovery','physExtraCold','coldLevel',
      'lifeOnHit','rageMelee','attackIgnite','slowerRage','curseCast','projectileCrit','critDefence','physToChaos',
      'endDuration','frenzyDuration','powerDuration','costEfficiency','attackEfficiency','shieldDefences','extremityArmour',
      'helmShield','chestEvasion','totemCrit','totemMulti','chaosCap','shockCap','coldDotMulti','spellMulti',
      'bodyTrans','mindTrans','soulTrans','onslaughtEffect','onslaughtDefence','onslaughtKill',
      'surgeKill','brandCast','coldCast','fireCast','lightCast','attackArea',
      'killArea','fullEsDamage','totemMove','totemSurge','markMove','markAttack',
      'movementMana','shockedCrit','bleedingMulti','criticalPoison','spellPoison','treeCost',
      'physExtraChaos','lifeExtraEs','chaosPen','attackFirePen','attackLightPen','attackPen',
      'fasterRecharge','esKillPct','lifeKillPct','manaKillPct','igniteHeal','attackHealChance',
      'attackIntimidate','criticalMaim','chillFreeze','attackProjectile','bowArrow','curseLevel',
      'lowRegen','lowHit','totemDr','totemTaken','brandTaken','markTaken',
      'markAccuracyLoss','markCull','cursedRegen','criticalLeechCap','witherEffect','returnSpeed',
      'shockRecent','shatterRecent','flatPhysLevel','flatPhys','masteryRecharge','manaSpell',
      'bleedingSafe','poisonRes','shockedTaken','staffKnock',
      'retBlock','retSpellBlock','retOther','retEfficiency','retKeep','retArmor',
      'retAilment','retFourth','retRage','retDuration','retSeconds','retDamage',
      'retDebilitate','retFortify','retThreshold','retCooldown','retArea','retSpeed',
      'retStun',
      'stationaryArmor','stationaryMana','phaseEva','phaseMove','killPhase','chainRange','forkAngle','extraFork',
      'avoidBleed','avoidPoison','avoidElemental','avoidIgnite','avoidFreeze','avoidChill','avoidPhysical',
      'avoidStun','ignoreCastingStun','stunThreshold','stunRecovery','blockRecovery','fortifyRecovery','stunLife',
      'stunEsRegen','stunLifeRegen','recentStunRegen','recentStunArea','meleeStunPower','castingStunMore',
      'rageCap','fortifyCap','fireCap','coldCap','lightCap','bowDot','esRegenPct','mpRegenPct','firePen','coldPen','lightPen']) {
      if (x[key]) gear[key]=(gear[key]||0)+x[key];
    }
    globalCritPct+=x.globalCritPct||0; attackCritPct+=x.attackCritPct||0; spellCritPct+=x.spellCritPct||0;
    lifeRegenPct+=x.hpRegenPct||0; seqAuraEffPct+=x.auraEffect||0;
    hp+=x.hp||0; mp+=x.mp||0; es+=x.es||0; dmg+=x.dmg||0; dmgPct+=x.dmgPct||0; hpPct+=x.hpPct||0; esPct+=x.esPct||0;
    addTypedDmgPct(x);
    convPhysToFire+=x.convPhysToFire||0; convPhysToCold+=x.convPhysToCold||0; convPhysToLight+=x.convPhysToLight||0;
    convLightToCold+=x.convLightToCold||0; convLightToFire+=x.convLightToFire||0; convColdToFire+=x.convColdToFire||0; convElemToChaos+=x.convElemToChaos||0;
    crit+=x.crit||0; critMulti+=x.critMulti||0; speed+=x.speed||0; atkSpd+=x.atkSpd||0;
    leech+=x.leech||0; extraProj+=x.extraProj||0; aoe+=x.aoe||0; res+=x.res||0; maxRes+=x.maxRes||0;
    armor+=x.armor||0; eva+=x.eva||0; armorPct+=x.armorPct||0; evaPct+=x.evaPct||0;
    cdr+=x.cdr||0; iiq+=x.iiq||0; iir+=x.iir||0; dodge+=x.dodge||0;
    skillLvl+=x.skillLvl||0; manaCost+=x.manaCost||0; physDr+=x.physDr||0;
    lifeOnKill+=x.lifeOnKill||0; manaOnKill+=x.manaOnKill||0; esOnKill+=x.esOnKill||0;
    hpRegen+=x.hpRegen||0; mpRegen+=x.mpRegen||0; dotMulti+=x.dotMulti||0;
    projChain+=x.projChain||0; projFork+=x.projFork||0; explodePct+=x.explodePct||0; resEff+=x.resEff||0;
    maxEnd+=x.maxEnd||0; maxFrenzy+=x.maxFrenzy||0; maxPower+=x.maxPower||0;
    chargeDurPct+=x.chargeDurPct||0; endOnHit+=x.endOnHit||0; endOnKill+=x.endOnKill||0;
    frenzyOnKill+=x.frenzyOnKill||0; frenzyOnHit+=x.frenzyOnHit||0; frenzyOnShatter+=x.frenzyOnShatter||0;
    powerOnCrit+=x.powerOnCrit||0; powerOnKill+=x.powerOnKill||0;
    if (x.esRecharge) esRechargeMult += x.esRecharge / 100;
    if (x.keystone) keystones.add(x.keystone);
    if (x.masteryFlag) masteryFlags.add(x.masteryFlag);
  };

  const allocSet = new Set((state.allocatedNodes || []).map(Number));
  const jewels = jewelEffects(state,allocSet,x=>{
    applyPassiveStats(x);
    for (const key of ['fireAsChaos','coldAsChaos','lightAsChaos']) if (x?.[key]) gear[key]=(gear[key]||0)+x[key];
  });
  for (const image of state.inverseImages || []) {
    if (image.wheelId === null) continue;
    for (const id of allocSet) {
      if (PASSIVE_NODES[id]?.wheelId === image.wheelId) applyPassiveStats(image.stats);
    }
  }
  state.allocatedNodes.forEach(nid => {
    const n = jewels.nodes[nid];
    if (!n || n.type==='mastery' || n.type==='socket') return;
    const stats = jewels.stats(n);
    if (!stats) return;
    applyPassiveStats(stats);
  });
  const masteryCategories=new Set<string>();
  let masteryCount=0;
  Object.entries(state.allocatedMasteries || {}).forEach(([nidStr, effId]) => {
    const nid = Number(nidStr);
    const n = Number.isInteger(nid) ? PASSIVE_NODES[nid] : null;
    if (!n || n.type !== 'mastery' || !allocSet.has(nid)) return;
    const eff = getMasteryEffect(n.masteryCat, effId);
    if (eff && Object.keys(eff.stats).length) { masteryCategories.add(n.masteryCat); masteryCount++; applyPassiveStats(eff.stats); }
  });

  const bonuses = ascendancyStats(applyPassiveStats,masteryCategories.size);
  esRechargeMult+=masteryCategories.size*(gear.masteryRecharge||0)/100;
  const frenzySpeed = 4;
  const frenzyDamage = uniques.has('olesya_delight') ? 0 : 4;
  const equippedStats=(slot:string)=>state.equipped[slot]?.bricked ? {} : state.equipped[slot]?.stats||{};
  const armourSlots=['helm','chest','gloves','boots'];
  if (masteryFlags.has('armour_res') && armourSlots.every(slot=>equippedStats(slot).armor>0)) maxRes++;
  if (masteryFlags.has('evasion_suppress') && armourSlots.every(slot=>equippedStats(slot).eva>0)) gear.suppress=(gear.suppress||0)+15;
  if (masteryFlags.has('helmet_ailment')) {
    const helm=equippedStats('helm');
    if ((helm.armor||0)>(helm.eva||0)) gear.avoidBleed=100;
    if ((helm.eva||0)>(helm.armor||0)) gear.avoidPoison=100;
  }
  if (masteryFlags.has('stationary_armour')) armorPct+=20*Math.min(5,Math.floor(runtime.player.stationaryT||0));
  if (masteryFlags.has('shield_evasion') && runtime.player.es>0) evaPct+=30;
  if (masteryFlags.has('life_unmodified') && !equippedStats('chest').hp && !equippedStats('chest').hpPct) hpPct+=15;
  if (gear.extremityArmour) armor+=((equippedStats('gloves').armor||0)+(equippedStats('boots').armor||0))*gear.extremityArmour/100;
  if (gear.helmShield) es+=(equippedStats('helm').es||0)*gear.helmShield/100;
  if (gear.chestEvasion) eva+=(equippedStats('chest').eva||0)*gear.chestEvasion/100;
  if (gear.shieldEs) es+=(equippedStats('offhand').es||0)*gear.shieldEs/100;
  if (masteryFlags.has('hybrid_chest') && ['helm','gloves','boots'].every(slot=>equippedStats(slot).armor>0 && equippedStats(slot).es>0)) {
    armor+=equippedStats('chest').armor||0;
    es+=equippedStats('chest').es||0;
  }
  if (gear.shieldDefences && conditions.has('shield')) {
    const shield=equippedStats('offhand');
    armor+=(shield.armor||0)*gear.shieldDefences/100;
    eva+=(shield.eva||0)*gear.shieldDefences/100;
    es+=(shield.es||0)*gear.shieldDefences/100;
  }
  const bloodMagic = keystones.has('blood_magic');
  if (masteryFlags.has('share_minion_damage')) dmgPct+=gear.minionDamage||0;
  if (masteryFlags.has('share_minion_speed')) gear.attackSpeed=(gear.attackSpeed||0)+(gear.minionAttack||0);
  if (asc.boneBarrier) physDr+=Math.min(10,runtime.phantasms?.length||0);
  if (asc.masterfulForm) maxEnd=maxFrenzy;
  if (asc.unstoppable) masteryFlags.add('prot_immune_slow');
  if (asc.escapeArtist) {
    eva += 4*(state.equipped.helm?.stats?.es || 0);
    es += Math.floor((state.equipped.chest?.stats?.eva || 0)/8);
  }
  if (asc.tasalioCleansingWater) for (const key of ['coldRes','lightRes'])
    gear[key]=(gear[key]||0)+(gear.fireRes||0)/2;
  if (keystones.has('hex_master')) curses.curseEffectPct = (100+curses.curseEffectPct)*.8-100;

  // Lone Walker's Boots: Granted Aura (0% Reservation, deduplicated) + Reservation/Aura-count Aura Effect
  const equippedBoots = state.equipped?.boots;
  const validBoots = (equippedBoots && !equippedBoots.bricked) ? equippedBoots : null;
  if (validBoots && validBoots.fx === 'lone_walkers_boots') normalizeItem(validBoots);
  const grantedAuraId: string | null = (validBoots && validBoots.grantedAuraId && AURAS[validBoots.grantedAuraId]) ? validBoots.grantedAuraId : null;
  const grantedAuraLvl: number = grantedAuraId ? (validBoots.grantedAuraLvl || 20) : 0;
  const loneWalkerBoots = (validBoots && validBoots.fx === 'lone_walkers_boots') ? validBoots : null;

  const lifeSeal = keystones.has('ci') ? 100 : 0;
  if (state.hotbar.some(id=>SKILLS[id]?.type==='hex' &&
      state.equippedGems[id]?.supports.slice(0,state.skillSockets[id] || 1).some(g=>g?.gemId==='awakened_hextouch' && g.level===5)
      && isSupportCompatible(SKILLS[id],'awakened_hextouch',state.skillSupports[id]))) curses.extraCurses++;
  const { activeAuras, effectiveAuraLevels, auraCosts, reservedMpPct, reservedLifePct } =
    resolveAuras(state, resEff, grantedAuraId, grantedAuraLvl, lifeSeal,bloodMagic,keystones.has('supreme_ego'),gear);

  if (masteryFlags.has('dual_reservation') && reservedLifePct && reservedMpPct) maxRes++;
  if (jewels.clear && !reservedMpPct) gear.spellDamage=(gear.spellDamage||0)+45;
  let auraEffPct = seqAuraEffPct;
  if (loneWalkerBoots) {
    auraEffPct += Math.floor(reservedMpPct / 3);
    if (activeAuras.size >= 4) auraEffPct += (loneWalkerBoots.stats?.auraEffAt4Auras || 22);
  }
  const auraEffMult = 1 + auraEffPct / 100;
  if (asc.commanderOfDarkness) { dmgPct+=30; gear.elemRes=(gear.elemRes||0)+30; atkSpd+=activeAuras.size*3; }

  if (keystones.has('runebinder')) proxies.maxBrandsPerEnemy++;
  if (keystones.has('ancestral_bond')) proxies.maxTotems++;
  const alliedAuras: Record<string,number> = {};
  let pridePct = 0;
  // Passive Buffs / Auras (Mana Reservation scaled by Reservation Efficiency)
  activeAuras.forEach(aid => {
    const au = AURAS[aid]; if (!au) return;
    const lvl = effectiveAuraLevels[aid] || 1;
    const sc = (1 + (lvl - 1) * 0.10) * (auraEffMult+(au.stats.herald?(gear.heraldBuff||0)/100:0)) * auraCosts[aid].multiplier;
    alliedAuras[aid] = sc;
    const x = au.stats || {};
    if (x.pride) {
      // Preserve Pride's original level curve before applying aura effect.
      pridePct = Math.min(25, x.pride + (lvl - 1) * 0.5) * auraEffMult * auraCosts[aid].multiplier;
    }
    if (x.armor) armor += Math.round(x.armor * sc);
    if (x.eva) eva += Math.round(x.eva * sc);
    if (x.es) es += Math.round(x.es * sc);
    if (x.dmg) dmg += Math.round(x.dmg * sc);
    if (x.dmgPct) dmgPct += Math.round(x.dmgPct * sc);
    if (x.physDmgPct) physDmgPct += Math.round(x.physDmgPct * sc);
    if (x.elemDmgPct) {
      const e = Math.round(x.elemDmgPct * sc);
      elemDmgPct += e; fireDmgPct += e; coldDmgPct += e; lightDmgPct += e;
    }
    if (x.fireDmgPct) fireDmgPct += Math.round(x.fireDmgPct * sc);
    if (x.coldDmgPct) coldDmgPct += Math.round(x.coldDmgPct * sc);
    if (x.lightDmgPct) lightDmgPct += Math.round(x.lightDmgPct * sc);
    if (x.chaosDmgPct) chaosDmgPct += Math.round(x.chaosDmgPct * sc);
    if (x.convPhysToFire) convPhysToFire += Math.round(x.convPhysToFire * sc);
    if (x.convPhysToCold) convPhysToCold += Math.round(x.convPhysToCold * sc);
    if (x.convPhysToLight) convPhysToLight += Math.round(x.convPhysToLight * sc);
    if (x.convLightToCold) convLightToCold += Math.round(x.convLightToCold * sc);
    if (x.convLightToFire) convLightToFire += Math.round(x.convLightToFire * sc);
    if (x.convColdToFire) convColdToFire += Math.round(x.convColdToFire * sc);
    if (x.convElemToChaos) convElemToChaos += Math.round(x.convElemToChaos * sc);
    if (x.crit) crit += Math.floor(x.crit * sc + 1e-6);
    if (x.critMulti) critMulti += Math.round(x.critMulti * sc);
    if (x.atkSpd) atkSpd += Math.round(x.atkSpd * sc);
    if (x.speed) speed += Math.round(x.speed * sc);
    if (x.dodge) dodge += Math.floor(x.dodge * sc + 1e-6);
    if (x.res) res += Math.round(x.res * sc);
    if (x.physDr) physDr += Math.min(45, Math.floor(x.physDr * sc + 1e-6));
    if (x.esRecharge) esRechargeMult += (x.esRecharge * sc) / 100;
    if (x.immuneAil) purityImmune = true;
    if (x.hpRegen) hpRegen += Math.round(x.hpRegen * sc);
    if (x.lifeRegenPct) lifeRegenPct += Math.min(6, Number((x.lifeRegenPct * sc).toFixed(2)));
    if (x.physAsExtraFire) physAsExtraFire += Math.min(50, Math.round(x.physAsExtraFire * sc));
    if (x.moreDot) moreDot += Math.min(45, Math.round(x.moreDot * sc));
    if (x.skillDurationPct) skillDurationPct += Math.min(40, Math.round(x.skillDurationPct * sc));
    if (x.moreSpellDmg) moreSpellDmg += Math.min(40, Math.round(x.moreSpellDmg * sc));
    if (x.spellCritPct) spellCritPct += Math.min(80, Math.round(x.spellCritPct * sc));
  });

  // Headhunter stolen unique Rare mods (max 1 active copy per mod ID) + Shrine + Elemental Overload
  if (Array.isArray(runtime.player.hhBuffs) && runtime.player.hhBuffs.length) {
    const seenHh = new Set();
    runtime.player.hhBuffs.forEach(b => {
      const k = b.id || b.name;
      if (!k || seenHh.has(k)) return;
      seenHh.add(k);
      const hm = (b.id && HH_MOD_STATS[b.id]) || { dmgPct:12, speed:10 };
      dmgPct += hm.dmgPct || 0; atkSpd += hm.atkSpd || 0; speed += hm.speed || 0;
      addTypedDmgPct(hm);
      convPhysToFire += hm.convPhysToFire || 0; convPhysToCold += hm.convPhysToCold || 0; convPhysToLight += hm.convPhysToLight || 0;
      convLightToCold += hm.convLightToCold || 0; convLightToFire += hm.convLightToFire || 0; convColdToFire += hm.convColdToFire || 0; convElemToChaos += hm.convElemToChaos || 0;
      hpPct += hm.hpPct || 0; aoe += hm.aoe || 0; leech += hm.leech || 0;
      lifeOnKill += hm.lifeOnKill || 0; crit += hm.crit || 0; critMulti += hm.critMulti || 0;
      res += hm.res || 0; mpRegen += hm.mpRegen || 0; manaOnKill += hm.manaOnKill || 0;
      armor += hm.armor || 0; physDr += hm.physDr || 0; dotMulti += hm.dotMulti || 0;
      explodePct += hm.explodePct || 0; extraProj += hm.extraProj || 0;
      es += hm.es || 0; esPct += hm.esPct || 0;
      cdr += hm.cdr || 0; hpRegen += hm.hpRegen || 0;
    });
  }
  if (uniques.has('eternity') && runtime.player.eternityBuffs) {
    const eb = runtime.player.eternityBuffs;
    if (eb.morale > 0) {
      dmgPct += eb.morale * 2;
      atkSpd += eb.morale * 0.5;
      cdr += eb.morale * 0.2;
    }
    if (eb.nightmare > 0) {
      crit += eb.nightmare * 0.15;
      critMulti += eb.nightmare * 1;
      dotMulti += eb.nightmare * 0.5;
    }
    if (eb.shadow > 0) {
      aoe += eb.shadow * 0.5;
      speed += Math.round(eb.shadow * 0.6);
    }
    if (eb.guard > 0) {
      armorPct += eb.guard * 0.4;
      evaPct += eb.guard * 0.4;
      esPct += eb.guard * 0.4;
      hpPct += eb.guard * 0.4;
      mpPct += eb.guard * 0.4;
    }
  }
  if (runtime.player.buffShrine > 0) { dmgPct += 45; speed += 55; crit += 10; }
  // Reworked Shrines (Atlas-scaled effect)
  const atlasAlloc = getActiveAtlasNodes(state);
  atlasAlloc.forEach(anid => {
    const an = ATLAS_NODE_MAP[anid];
    if (an?.mod?.shrineEffectPct) shrineEffectPct += an.mod.shrineEffectPct;
  });
  const shrineEffectMult = 1 + shrineEffectPct / 100;
  const run = runtime.mirage;
  if (run?.wish === 'rarity') iir += 80;
  if (run?.wish === 'rush') {
    // Onslaught (20%) and Adrenaline (25%) share the speed pools.
    speed += Math.round(cls.speed * .45);
    atkSpd += 45;
    dmgPct += 100;
    physDr += 10;
  }
  if (run?.wish === 'souls') atkSpd += run.souls * 5;

  // Layer permanent effects over timed buffs without altering their timers.
  const permanent = beltShrines(state.equipped.belt);
  const activeShrines = permanent.length ? { ...runtime.activeShrines } : runtime.activeShrines || {};
  for (const id of permanent) activeShrines[id] = { id, t:Infinity, maxT:Infinity };
  if (activeShrines.shrine_accel && activeShrines.shrine_accel.t > 0) {
    speed += Math.round((cls.speed || 240) * 0.50 * shrineEffectMult);
    atkSpd += Math.round(50 * shrineEffectMult);
    shrineProjSpeedMult = 1 + 0.50 * shrineEffectMult;
  }
  if (activeShrines.shrine_brutal && activeShrines.shrine_brutal.t > 0) {
    shrineMoreDmg += 0.40 * shrineEffectMult;
    aoe += Math.round(25 * shrineEffectMult);
    shrineKnockback += 0.30 * shrineEffectMult;
  }
  if (activeShrines.shrine_diamond && activeShrines.shrine_diamond.t > 0) {
    shrineDiamond = true;
    crit = 100;
  }
  if (activeShrines.shrine_echo && activeShrines.shrine_echo.t > 0) {
    atkSpd += Math.round(45 * shrineEffectMult);
    shrineEcho = true;
  }
  if (activeShrines.shrine_massive && activeShrines.shrine_massive.t > 0) {
    hpPct += Math.round(40 * shrineEffectMult);
    aoe += Math.round(40 * shrineEffectMult);
    shrineMassiveScale = 1.25;
  }
  if (activeShrines.shrine_replenish && activeShrines.shrine_replenish.t > 0) {
    shrineReplenishPct += 10 * shrineEffectMult;
  }
  if (activeShrines.shrine_impenetrable && activeShrines.shrine_impenetrable.t > 0) {
    armorPct += Math.round(100 * shrineEffectMult);
    evaPct += Math.round(100 * shrineEffectMult);
    physDr += Math.round(25 * shrineEffectMult);
    shrineImpenetrable = true;
  }
  if (activeShrines.shrine_gloom && activeShrines.shrine_gloom.t > 0) {
    shrineExtraChaosPct += Math.round(25 * shrineEffectMult);
    shrineGloom = true;
  }
  if (activeShrines.shrine_covetous && activeShrines.shrine_covetous.t > 0) {
    iiq += Math.round(60 * shrineEffectMult);
    iir += Math.round(100 * shrineEffectMult);
  }
  if (activeShrines.shrine_divine && activeShrines.shrine_divine.t > 0) {
    shrineInvuln = true;
  }
  if (runtime.player.windBurstT > 0) { atkSpd += 15; speed += 36; }
  if ((runtime.player.phaseDashT || 0) > 0) speed += Math.round(speed * 0.25);
  if ((runtime.player.phaseRunT || 0) > 0) speed += Math.round(speed * (runtime.player.phaseSpeed || 0.30));
  const momentumStacks = ((runtime.player.momentumTimer || 0) > 0 && (runtime.player.momentumStacks || 0) > 0) ? runtime.player.momentumStacks : 0;
  if (momentumStacks > 0) speed += Math.round(speed * momentumStacks * 0.05);
  const maxRage=30+(gear.rageCap||0), maxFortify=20+(gear.fortifyCap||0);
  const rage = Math.max(gear.minRage||0, Math.min(maxRage, Math.floor(runtime.player.rage || 0)));
  const rageEffect=rage*(asc.riteOfRuin?1.5:1);
  armorPct+=rageEffect*(gear.rageArmour||0);
  if (gear.rageMovement) gear.moveSpeed=(gear.moveSpeed||0)+Math.floor(rageEffect/5)*gear.rageMovement;
  if (rage===maxRage && masteryFlags.has('rage_leech')) gear.lifeLeechCap=(gear.lifeLeechCap||0)+25;
  if (asc.craveTheSlaughter) gear.attackSpeed=(gear.attackSpeed||0)+rageEffect;
  const elusiveEffect = (runtime.player.elusiveT || 0) > 0 ? Math.max(0, Math.min(100, runtime.player.elusiveEffect || 0)*(1+(gear.elusiveEffect||0)/100)) : 0;
  if (elusiveEffect > 0) {
    const elFrac = elusiveEffect / 100;
    dodge += Math.round((asc.mistwalker ? 20 : 30) * elFrac);
    speed += Math.round((cls.speed || 240) * (asc.mistwalker ? 0.25 : 0.20) * elFrac);
  }
  const arcaneSurgeBuffActive = (runtime.player.arcaneSurgeBuffT || 0) > 0;
  const surge=1+((gear.surgeEffect||0)+runtime.totems.length*(gear.totemSurge||0))/100;
  if (arcaneSurgeBuffActive) moreSpellDmg += 20*surge;
  const infusionActive = (runtime.player.infusionT || 0) > 0;
  if (infusionActive) { physDr += 8; elemDr += 8; }
  const fortifyStacks = Math.max(asc.fortitude ? maxFortify : 0,(runtime.player.fortifyT || 0)>0 ?
    Math.min(maxFortify,Math.floor(runtime.player.fortifyStacks || 0)) : 0);
  if (fortifyStacks) {
    lifeRegenPct+=fortifyStacks*(gear.fortifyRegen||0);
    armorPct+=gear.fortifyDefences||0;
    evaPct+=gear.fortifyDefences||0;
  }
  const heroBonus = asc.unstoppableHero ? 3*Math.max(0,fortifyStacks-20) : 0;
  if (heroBonus) gear.attackSpeed=(gear.attackSpeed||0)+heroBonus;
  const combatRushActive = (runtime.player.combatRushT || 0) > 0;
  if (combatRushActive) speed += Math.round((cls.speed || 240) * 0.10);
  const lifetapActive = (runtime.player.lifetapT || 0) > 0;
  if (runtime.player.cycloneT>0) speed *= runtime.player.cycloneSpeed;
  if (runtime.player.consecratedActive) dmgPct += 20;
  if (uniques.has('cloak_defiance')) keystones.add('mom');
  if (uniques.has('badge')) maxFrenzy = maxPower;
  const warlord = runtime.player.warlordT > 0;
  if (warlord) dmgPct += 15;
  const adrenaline = runtime.player.adrenalineT > 0;
  if (adrenaline) { dmgPct += 100; physDr += 10; }
  const haste = (adrenaline ? 25 : 0) + (uniques.has('perseverance') ? 15 : 0);
  atkSpd += haste;
  const slowImmune = uniques.has('kaoms_roots') || gear.avoidSlow >= 100;
  if (!slowImmune && !masteryFlags.has('prot_immune_slow') && !shrineImpenetrable && (runtime.player.hinderT || 0) > 0) { speed = Math.round(speed * (0.70)); }
  const clock=ascCombat();
  if (asc.mastermindOfDiscord && clock.timers.exposure>clock.time) gear.mpRegenPct=(gear.mpRegenPct||0)+1;
  if (asc.avatarOfTheWilds && clock.timers.unbound>clock.time) gear.unbound=1;
  const onGround=onCreatedGround(runtime.player,asc,true);
  const fungalGround=keystones.has('worship_the_blightheart');
  const curseTaken=Math.max(0,1+(gear.curseTaken||0)/100-(onGround && !fungalGround?.5*(1+(gear.groundEffect||0)/100):0));
  const flaskActive=!!(clock.flasks.hp.length || clock.flasks.mp.length);
  if (flaskActive) elemDmgPct+=gear.flaskElemental||0;
  if (clock.timers.hpFlask>clock.time) lifeRegenPct+=gear.flaskRegen||0;
  const activeBoxCurse = !purityImmune && !shrineImpenetrable ? runtime.player.strongboxCurse : null;
  if (activeBoxCurse?.kind === 'enfeeble') {
    speed = Math.round(speed * (1-.15*curseTaken));
    dmg = Math.round(dmg * (1-.15*curseTaken));
  }
  if (uniques.has('maligaro')) critMulti = 300;
  if (keystones.has('eo')) critMulti = 100;
  for (const key of ['Str','Dex','Int']) if (gear['mastery'+key]) {
    const stat=key.toLowerCase();
    gear[stat]=(gear[stat]||0)+masteryCount*gear['mastery'+key];
  }
  const allAttributes = gear.allAttributes || 0;
  const attribute = (key:string) => Math.floor((cls[key]+(gear[key]||0)+allAttributes)*(100+(gear[key+'Pct']||0))/100);
  const str = attribute('str'), dex = attribute('dex'), int = attribute('int');
  dmgPct+=Math.floor(Math.min(str,dex,int)/5)*(gear.lowestDamage||0);
  if (clock.timers.kill>clock.time) dotMulti+=gear.killDot||0;
  if (conditions.has('wand') && masteryFlags.has('wand_accuracy')) gear.accuracy=(gear.accuracy||0)+int;
  const omni = uniques.has('omni') ? str + dex + int : 0;
  const omniSteps = Math.floor(omni / 15);
  const omniMore = Math.min(35, omniSteps * 0.8);
  const ch = runtime.player.charges || { end:0, frenzy:0, power:0 };
  const effective = (max, min, actual) => uniques.has('ralakesh') ? max : Math.min(max,Math.max(min||0,actual||0));
  const effEnd = effective(maxEnd,gear.minEnd,ch.end);
  const effFrenzy = effective(maxFrenzy,gear.minFrenzy,ch.frenzy);
  const effPower = effective(maxPower,gear.minPower,ch.power);
  if (asc.unrelenting) { physDr+=effEnd; elemDr+=effEnd; }
  dmgPct+=effPower*(gear.powerDamage||0)+effEnd*(gear.endDamage||0)+effFrenzy*(gear.frenzyDamagePct||0);
  aoe+=effPower*(gear.powerArea||0)+effEnd*(gear.endArea||0);
  armorPct+=effEnd*(gear.endArmour||0);
  lifeRegenPct+=effEnd*(gear.endRegen||0);
  evaPct+=effFrenzy*(gear.frenzyEva||0);
  globalCritPct+=effPower*(gear.powerCritPct||0);
  critMulti+=effPower*(gear.powerMulti||0);
  const addGear = (key,amount) => { if (amount) gear[key]=(gear[key]||0)+amount; };
  if (conditions.has('bow') && masteryFlags.has('bow_speed_damage')) addGear('attackDamage',gear.projectileSpeed);
  if (runtime.player.hp>=runtime.player.maxHp) addGear('attackSpeed',gear.fullAttackSpeed);
  addGear('spellDamage',effPower*gear.powerSpell);
  addGear('attackDamage',effPower*gear.powerWand);
  addGear('manaRegenRate',effPower*gear.powerMana);
  addGear('attackSpeed',effFrenzy*gear.frenzyAttack);
  addGear('moveSpeed',effFrenzy*gear.frenzyMove);
  if (!keystones.has('arsenal_of_vengeance')) clock.retaliation.hits=0;
  if (!gear.retFourth) clock.retaliation.fourth=0;
  if (clock.timers.retaliated>clock.time) {
    addGear('block',gear.retBlock);
    addGear('spellBlock',gear.retSpellBlock);
  }
  if (gear.retArmor) armorPct+=gear.retArmor*Object.values(clock.retaliation.used).filter(t=>t>clock.time).length;
  if (clock.timers.onslaught>clock.time) {
    const bonus=20*(1+(gear.onslaughtEffect||0)/100);
    for(const key of ['attackSpeed','castSpeed','moveSpeed']) addGear(key,bonus);
    evaPct+=gear.onslaughtDefence||0;
    armorPct+=gear.onslaughtDefence||0;
  }
  if (clock.timers.crit>clock.time) addGear('lifeLeechCap',gear.criticalLeechCap);
  if (clock.timers.kill>clock.time) aoe+=gear.killArea||0;
  if (clock.timers.shockedEnemy>clock.time) dmgPct+=gear.shockRecent||0;
  if (clock.timers.shattered>clock.time) dmgPct+=gear.shatterRecent||0;
  if (clock.timers.markCast>clock.time) {
    addGear('moveSpeed',gear.markMove);
    addGear('attackSpeed',gear.markAttack);
  }
  if (clock.timers.movement>clock.time) addGear('manaRegenRate',gear.movementMana);
  addGear('moveSpeed',runtime.totems.length*gear.totemMove);
  if (runtime.player.maxEs>0 && runtime.player.es>=runtime.player.maxEs) dmgPct+=gear.fullEsDamage||0;
  if (runtime.player.hp<=runtime.player.maxHp*(masteryFlags.has('life_low55')?.55:.5)) lifeRegenPct+=gear.lowRegen||0;
  if (conditions.has('bow')) addGear('attackProjectile',gear.bowArrow);
  if (onGround && fungalGround) addGear('chaosRes',25);
  if (asc.marshalOfDivinity) addGear('physExtraLight',Math.min(80,10*clock.removedFlames.length));
  const detonated=clock.mineTimes.length;
  if (asc.pyromaniac) lifeRegenPct+=Math.min(10,detonated*2)+Math.min(10,clock.trapTimes.length*2);
  if (detonated) {
    lifeRegenPct+=gear.mineRegen||0;
    globalCritPct+=Math.min(100,detonated*(gear.recentMineCrit||0));
    critMulti+=Math.min(40,detonated*(gear.recentMineMulti||0));
    addGear('trapCdr',detonated*gear.mineTrapCdr);
    addGear('mineDamage',gear.recentMineDamage);
  }
  if (clock.timers.cry>clock.time && !keystones.has('call_to_arms')) {
    addGear('moveSpeed',clock.cry.speed);
    addGear('meleeDamage',Math.min(60,Math.floor(clock.time-clock.cry.start)*(gear.cryMelee||0)));
  }
  if (clock.cry.uses.length) {
    dmgPct+=clock.cry.uses.length*(gear.cryDamage||0);
    if (uniques.has('deb_dirge')) elemDmgPct+=150;
  }
  addGear('stunDuration',effEnd*gear.endStun);
  if (clock.timers.crit>clock.time) {
    addGear('flaskGain',gear.critFlaskGain);
    aoe+=gear.critArea||0;
    addGear('block',gear.critBlock);
  } else critMulti+=gear.noCritMulti||0;
  if (clock.timers.stun>clock.time) {
    addGear('block',gear.stunBlock);
    aoe+=gear.recentStunArea||0;
    lifeRegenPct+=gear.recentStunRegen||0;
  }
  if (clock.timers.stunRegen>clock.time) {
    lifeRegenPct+=gear.stunLifeRegen||0;
    addGear('esRegenPct',gear.stunEsRegen);
  }
  if (clock.timers.stunnedCasting>clock.time && gear.castingStunMore)
    moreSpellDmg=(100+moreSpellDmg)*(1+gear.castingStunMore/100)-100;
  if (!(clock.timers.block>clock.time)) addGear('block',gear.noBlockChance);
  if (asc.masterOfMetal && clock.timers.impaled>clock.time) armor+=1000;
  if (clock.timers.hit>clock.time) {
    armorPct+=gear.hitArmour||0;
    evaPct+=gear.hitEvasion||0;
  } else {
    evaPct+=gear.notHitEvasion||0;
    armorPct+=gear.notHitArmour||0;
  }
  if (masteryFlags.has('recharge_evasion') && clock.timers.recharge>clock.time+2) evaPct+=100;
  if (masteryFlags.has('armour_recharge')) esRechargeMult+=armorPct*.002;
  if (!(clock.timers.damaged>clock.time)) addGear('moveSpeed',gear.noDamageMove);
  if (fortifyStacks) addGear('attackDamage',gear.fortifyAttack);
  if (masteryFlags.has('totem_recent') && clock.timers.totem>clock.time) globalCritPct+=40;
  if (clock.timers.dealtHit>clock.time) addGear('suppress',gear.recentHitSuppress);
  if (clock.timers.block>clock.time) armor+=gear.recentBlockArmour||0;
  if (masteryFlags.has('leech_recoup') && clock.timers.filledLife>clock.time) seqRecoupPct+=25;
  if (clock.leeches.length) {
    armorPct+=gear.leechDefences||0;
    evaPct+=gear.leechDefences||0;
    addGear('attackDamage',gear.leechAttack);
    addGear('attackSpeed',gear.leechSpeed);
  }
  if (conditions.has('shield')) {
    const shield=equippedStats('offhand');
    const baseBlock=(shield.block||0)+(state.equipped.offhand.implicits||[]).reduce((sum,i)=>sum+(i.stat==='block'?i.val:0),0);
    addGear('block',asc.determinedSurvivor ? 50-baseBlock : 0);
    addGear('block',Math.floor(baseBlock/5)*gear.blockPerShield);
    addGear('attackDamage',Math.floor(Math.max(shield.armor||0,shield.eva||0)/75)*gear.shieldAttack);
    critMulti+=Math.floor((shield.es||0)/10)*(gear.shieldMulti||0);
  }
  if (conditions.has('dual') && !masteryFlags.has('no_dual_block')) addGear('block',asc.determinedSurvivor?30:15);
  if (masteryFlags.has('int_evasion')) evaPct+=Math.floor(int/10);
  const wielding=(type:string)=>[state.equipped.weapon,state.equipped.offhand].some(it=>!it?.bricked && it?.weaponType?.split('_')[0]===type);
  const heldCount=(type:string)=>[state.equipped.weapon,state.equipped.offhand].filter(it=>!it?.bricked && it?.weaponType?.split('_')[0]===type).length;
  if (masteryFlags.has('dagger_suppress')) addGear('suppress',heldCount('dagger')*10);
  if (masteryFlags.has('dagger_speed') && wielding('dagger')) addGear('projectileSpeed',50);
  if (masteryFlags.has('claw_instant')) addGear('instantLifeLeech',heldCount('claw')*10);
  if (masteryFlags.has('double_claws') && heldCount('claw')===2) gear.doubleClaws=1;
  if (masteryFlags.has('claw_low') && wielding('claw')) gear.clawLow=60;
  if (masteryFlags.has('shield_intimidate') && conditions.has('shield')) gear.shieldIntimidate=1;
  const phaseMastery=masteryFlags.has('suppression_phase');
  const phasing=runtime.player.phaseDashT>0 || runtime.player.phaseRunT>0 || clock.timers.phase>clock.time ||
    (phaseMastery && clock.suppressed.some(until=>until>clock.time));
  if (phasing) {
    evaPct+=gear.phaseEva||0;
    addGear('moveSpeed',gear.phaseMove);
    if (phaseMastery) addGear('suppress',8);
  }
  if (runtime.player.stationaryT>0) {
    armorPct+=gear.stationaryArmor||0;
    addGear('manaRegenRate',gear.stationaryMana);
  }
  if (asc.weaponMaster) {
    if (wielding('claw')) addGear('instantLeech',20);
    if (wielding('axe')) gear.axeMaster=1;
    if (wielding('dagger')) gear.daggerMaster=1;
    if (wielding('mace') || wielding('sceptre')) gear.bluntMaster=1;
  }
  const flatAccuracy=(gear.accuracy||0)+(gear.accuracyLevel||0)*state.level+
    (omni?0:dex*(masteryFlags.has('dex_accuracy')?3:5))+(asc.undeniable?str*2:0)+(masteryFlags.has('int_accuracy')?int:0);
  const accuracy=Math.floor(flatAccuracy*(1+(gear.accuracyPct||0)/100)*(asc.avidity?1+.05*effFrenzy:1)*(asc.weaponMaster && wielding('sword')?1.25:1));
  if (masteryFlags.has('armour_strength')) armor+=Math.floor(str/2);
  if (masteryFlags.has('dex_projectile')) gear.projectileDamage=(gear.projectileDamage||0)+Math.floor(dex/16);
  if (asc.righteousProvidence) globalCritPct+=Math.min(str,int);
  if (asc.undeniable) gear.attackSpeed=(gear.attackSpeed||0)+Math.floor(accuracy/150);
  if (keystones.has('magebane')) gear.suppress=(gear.suppress||0)+Math.floor(dex/15);
  if (!omni && !uniques.has('brass_dome')) hp += str * 2;
  if (!omni) mp += int * 2;
  mpPct += gear.mpPct || 0;
  esPct += (gear.esPct || 0) + (omni || keystones.has('solipsism') ? 0 : Math.floor(int / 10) * 2);
  armorPct += gear.armorPct || 0;
  evaPct += (gear.evaPct || 0) + (omni || masteryFlags.has('int_evasion') || keystones.has('magebane') || keystones.has('iron_reflexes') ? 0 : Math.floor(dex / 10) * 2);
  if (uniques.has('inward_eye')) dmgPct += 0.3 * (hpPct + mpPct + esPct);
  dodge += gear.dodge || 0;
  seqProjPierce += gear.pierce || 0;
  const dual = state.equipped.weapon?.handedness === '1h' && state.equipped.offhand?.handedness === '1h'
    && !state.equipped.weapon.bricked && !state.equipped.offhand.bricked;
  const main = state.equipped.weapon;
  const off = state.equipped.offhand;
  const average = (key:string) => dual ? ((main[key] || 0) + (off[key] || 0)) / 2 : main[key];
  const weapon = main?.baseId && !main.bricked ? {
    physMin:average('physMin'), physMax:average('physMax'),
    baseCrit:average('baseCrit'), baseAps:average('aps') ?? main.baseAps
  } : null;
  if (weapon) for (const e of localDamageTypes.values()) {
    if (e === 'phys' || !(main[e+'Max'] || (dual && off[e+'Max']))) continue;
    weapon[e+'Min'] = average(e+'Min');
    weapon[e+'Max'] = average(e+'Max');
  }
  if (heroBonus) {
    armor*=1+heroBonus/100;
    eva*=1+heroBonus/100;
  }
  if (armorPct !== 0) armor = Math.round(armor * Math.max(0.1, 1 + armorPct / 100));
  if (evaPct !== 0) eva = Math.round(eva * Math.max(0.1, 1 + evaPct / 100));
  if (keystones.has('iron_reflexes')) { armor += eva; eva = 0; }
  if (uniques.has('kaoms_roots')) eva = 0;
  if (gear.bodyTrans) addGear('attackDamage',hpPct*.3);
  const attackIncrease = (gear.attackDamage || 0) + (uniques.has('perseverance') ? Math.min(80, Math.floor(Math.min(armor,eva)/200)) : 0);
  if (masteryFlags.has('res_dmg_per_aura')) dmgPct += activeAuras.size * 8;

  // Pactspirit Standard Pet Bonuses (IIQ, IIR, Speed)
  const pb = typeof getPetBonuses === 'function' ? getPetBonuses() : {};
  iiq += pb.iiq || 0;
  iir += pb.iir || 0;
  speed += pb.speed || 0;

  // Map Elemental Weakness
  const elemWeakPenalty = (runtime.mode === 'map' && runtime.mapStats?.elemWeak) ? runtime.mapStats.elemWeak : 0;
  if (elemWeakPenalty && !masteryFlags.has('curse_resist')) res -= elemWeakPenalty;
  if (activeBoxCurse?.kind === 'elem_weak' && !masteryFlags.has('curse_resist')) res -= 20*curseTaken;
  if (masteryFlags.has('fire_res_regen')) hpRegen += Math.floor(Math.max(0,res+omniSteps+(gear.elemRes||0)+(gear.fireRes||0)));

  // PoE Charges: Endurance (4% Phys & Elem DR), Frenzy (4% Speed & 4% More Dmg), Power (50% Inc Crit) + Ralakesh's Impatience
  if (asc.deathmarked) curses.markEffectPct+=10*maxPower;
  const darkray = uniques.has('darkray') ? effFrenzy : 0;
  dodge += darkray * 2;
  speed *= 1 + ((gear.moveSpeed || 0) + haste + darkray * 5)/100;
  if (uniques.has('arn_anguish')) seqDoubleDmg += effEnd * 3;
  else if (effEnd > 0) { physDr += effEnd * 4; elemDr += effEnd * 4; }
  if (effFrenzy > 0) { atkSpd += effFrenzy * frenzySpeed; }
  const powerCrit = uniques.has('graven_secret') ? 0 : effPower;
  if (uniques.has('graven_secret')) elemDr += effPower * 3;
  else if (effPower > 0) { crit = crit * (1 + effPower * 0.50); }
  if (masteryFlags.has('chg_dmg_per_charge')) dmgPct += (effEnd + effFrenzy + effPower) * 3;

  if (seqAoeSpeed > 0) { aoe += seqAoeSpeed; speed += Math.round(seqAoeSpeed * 1.4); }
  if (seqMoreDot > 0) moreDot += seqMoreDot;
  if (uniques.has('olesya_delight')) moreDot += (100 + moreDot) * effFrenzy * 0.08;
  if (seqSkillDur > 0) skillDurationPct += seqSkillDur;
  if (seqArcaneSurge > 0 && (runtime.player.arcaneSurgeT || 0) > 0) { moreSpellDmg += seqArcaneSurge; atkSpd += 20; }
  if (seqExplodePct > 0) explodePct += seqExplodePct;
  if (seqCull12 > 0) atkSpd += 15;
  if (seqMeleeAoeDmg > 0) aoe += 35;
  if (seqProjSpd > 0) { atkSpd += 20; seqProjPierce += 2; }
  if (seqSniperFocus > 0) { crit += seqSniperFocus; projFork += 1; }
  if (seqFortress > 0) { physDr += seqFortress; elemDr += seqFortress; seqFreezeImmune = true; }
  if (seqMaxRes > 0) maxRes += seqMaxRes;
  if (seqLifeEsRegen > 0) lifeRegenPct += seqLifeEsRegen;
  if (seqFreezeImmune) purityImmune = true;

  // Negative modifier safety clamps (Reflected Jewellery)
  dmg = Math.max(0, dmg);
  armor = Math.max(0, armor);
  eva = Math.max(0, eva);
  const rawDodge = Math.max(0, dodge);
  const maxDodge = MAX_DODGE;
  dodge = Math.min(maxDodge, rawDodge);
  leech = Math.max(0, leech);
  crit = Math.max(0, crit);
  critMulti = Math.max(100, critMulti);
  extraProj = Math.max(0, Math.round(extraProj));
  projChain = Math.max(0, Math.round(projChain));
  projFork = Math.max(0, Math.floor(projFork + 1e-6));
  skillLvl = Math.floor(skillLvl + 1e-6);
  maxEnd = Math.max(0, Math.floor(maxEnd + 1e-6));
  maxFrenzy = Math.max(0, Math.floor(maxFrenzy + 1e-6));
  maxPower = Math.max(0, Math.floor(maxPower + 1e-6));
  proxies.maxBrands = Math.max(1, Math.floor(proxies.maxBrands + 1e-6));
  aoe = Math.max(-50, aoe);
  hp = Math.max(1, hp);
  mp = Math.max(1, mp);
  es = Math.max(0, es);
  speed = Math.max(Math.round(cls.speed * (asc.unstoppable ? 1 : 0.35)), speed);
  if (uniques.has('skyforth')) hpRegen = lifeRegenPct = 0;
  const maxChaosRes = Math.min(90,75+(gear.chaosCap||0));
  const rawMaxRes = Math.floor(maxRes + (gear.maxRes || 0) + 1e-6);
  maxRes = uniques.has('loreweave') ? 78 : Math.min(90, Math.max(20, rawMaxRes));
  let fullLife = keystones.has('ci') ? 1 : Math.max(1, Math.round(hp * Math.max(0.05, 1 + hpPct / 100) * (bloodMagic ? 1.10 : 1)));
  if (masteryFlags.has('life_six') && !keystones.has('ci') &&
      Object.keys(state.allocatedMasteries).filter(id=>PASSIVE_NODES[id]?.masteryCat==='Life Mastery').length>=6)
    fullLife=Math.round(fullLife*1.1);
  const convertedLife = uniques.has('presence_chay') ? Math.floor(fullLife * 0.2) : 0;
  fullLife -= convertedLife;
  const rathpith = uniques.has('rathpith') ? Math.min(60, Math.floor(fullLife/100)) : 0;
  let mineLife=0,mineMana=0;
  for (const v of clock.devices) {
    if (v.costsLife) mineLife+=v.reservation;
    else mineMana+=v.reservation;
  }
  const maxHp = Math.max(1,Math.round(fullLife * (100 - reservedLifePct) / 100)-mineLife);
  if (uniques.has('signal_fire')) physAsExtraFire += 20;
  if (uniques.has('soul_strike')) esRechargeMult += 0.40;
  const maxMp = bloodMagic ? 0 : Math.max(1, Math.round(mp * Math.max(0.05, 1 + mpPct / 100)));
  const effectiveMaxMp = bloodMagic ? 0 : Math.max(1, Math.round(maxMp * (1 - reservedMpPct / 100))-mineMana);
  if (asc.divineGuidance || gear.mindTrans) dmgPct+=mpPct*.3;
  if (gear.manaSpell) addGear('spellDamage',Math.min(40,gear.manaSpell*Math.floor(maxMp/100)));
  if (gear.lifeExtraEs) es+=fullLife*gear.lifeExtraEs/100;
  if (asc.sanctuaryOfThought) { es+=maxMp*.2; aoe+=Math.min(100,Math.floor(effectiveMaxMp/50)); }
  if (asc.radiantFaith) { armor+=(maxMp-effectiveMaxMp)*.25; es+=(maxMp-effectiveMaxMp)*.1; }
  if (asc.arcaneBlessing && arcaneSurgeBuffActive) moreSpellDmg+=20;
  if (asc.illuminatedDevotion && arcaneSurgeBuffActive) aoe+=30;
  if (gear.soulTrans) addGear('spellDamage',esPct*.3);
  if (keystones.has('wicked_ward')) esRechargeMult*=.6;
  if (keystones.has('eldritch_battery')) esRechargeMult*=.5;
  if (keystones.has('ghost_reaver')) esRechargeMult=0;
  const versatile = keystones.has('versatile_combatant');
  const baseBlockCap=(uniques.has('svallin') ? 65 : 75)-(versatile?10:0);
  const maxBlock=Math.min(90,baseBlockCap+(gear.attackBlockCap||0));
  const maxSpellBlock=Math.min(90,baseBlockCap+(gear.spellBlockCap||0));
  const blockScale = keystones.has('glancing_blows') ? 2 : 1;
  const rawBlock = (gear.block || 0)*blockScale;
  const blockChance = Math.min(maxBlock,rawBlock);
  const spellBlock = Math.min(maxSpellBlock,((gear.spellBlock||0)+Math.floor(blockChance/5)*(gear.spellPerBlock||0))*blockScale+(versatile?2*Math.max(0,rawBlock-maxBlock):0));
  addGear('manaRegenRate',spellBlock*gear.manaPerSpellBlock);
  if (asc.vileBastion) esPct+=spellBlock;
  const maxEs = keystones.has('the_agnostic') ? 0 : convertedLife + Math.max(0, Math.round(es * Math.max(0.1, 1 + esPct / 100)));
  const arcaneSurgeCastSpd = arcaneSurgeBuffActive ? 15*surge : 0;
  const arcaneSurgeManaRegen = arcaneSurgeBuffActive ? 40*surge : 0;
  const maxPhysDr = keystones.has('imbalanced_guard') ? 50 : 75;
  const jadeDr = 0;
  const rawElementRes = Object.fromEntries(['fire','cold','light'].map(k=>[k,res+omniSteps+(gear.elemRes || 0)+(gear[k+'Res'] || 0)]));
  if (asc.valakoStormsEmbrace) {
    gear.coldCap=(gear.coldCap||0)+(gear.fireCap||0);
    gear.lightCap=(gear.lightCap||0)+(gear.fireCap||0);
  }
  const elementCaps = Object.fromEntries(Object.keys(rawElementRes).map(k=>
    [k,uniques.has('loreweave') ? maxRes : Math.min(90,maxRes+(gear[k+'Cap']||0))]));
  if (masteryFlags.has('overcap_cold')) addGear('coldDotMulti',Math.floor(Math.max(0,rawElementRes.cold-elementCaps.cold)/4));
  const elementRes = Object.fromEntries(Object.entries(rawElementRes).map(([k,v])=>[k,Math.min(elementCaps[k],v)]));
  const chaosRes = keystones.has('ci') ? 100 : Math.max(-60, Math.min(maxChaosRes, res + (gear.chaosRes || 0)));
  const manaShare = (keystones.has('mom') ? 0.4 : 0)+(asc.divineGuidance ? 0.1 : 0);
  const evasionDr = 0;
  if (conditions.has('bow')) gear.bowEquipped=1;
  if (conditions.has('wand') && masteryFlags.has('wand_extra')) gear.wandProjectile=1;
  if (conditions.has('blunt') && masteryFlags.has('blunt_chill')) gear.bluntChill=1;
  gear.treeMore = bonuses.more;
  if (keystones.has('precise_technique') && accuracy>maxHp) gear.precise=1;
  const eoActive = runtime.player.eoTimer > 0 && keystones.has('eo');
  const etReign = (uniques.has('eternity') && runtime.player.eternityBuffs) ? (runtime.player.eternityBuffs.reign || 0) : 0;
  const computeTypedDmg = (elemKey, extraPct = 0) => {
    const isElem = elemKey === 'fire' || elemKey === 'cold' || elemKey === 'light';
    let d = Math.max(0, Math.round(dmg * Math.max(0.05, 1 + (dmgPct + extraPct) / 100)));
    if (effFrenzy > 0) d = Math.round(d * (1 + effFrenzy * frenzyDamage / 100));
    if (etReign > 0) d = Math.round(d * (1 + etReign * 0.10));
    if (isElem && seqMoreElem > 0) d = Math.round(d * (1 + seqMoreElem / 100));
    if (elemKey === 'phys' && seqMorePhys > 0) d = Math.round(d * (1 + seqMorePhys / 100));
    if (momentumStacks > 0) d = Math.round(d * (1 + momentumStacks * 0.04));
    if (shrineMoreDmg > 0) d = Math.round(d * (1 + shrineMoreDmg));
    if (asc.frigidWake && elemKey==='cold') d*=1.15;
    if (asc.witheringPresence && elemKey==='chaos') d*=1.15;
    return Math.round(d*bonuses.more);
  };
  const finalDmg = computeTypedDmg('global', 0);
  const dmgByElem = {
    phys:  computeTypedDmg('phys',  physDmgPct),
    fire:  computeTypedDmg('fire',  fireDmgPct),
    cold:  computeTypedDmg('cold',  coldDmgPct),
    light: computeTypedDmg('light', lightDmgPct),
    chaos: computeTypedDmg('chaos', chaosDmgPct)
  };
  const chilled = !(effFrenzy===maxFrenzy && masteryFlags.has('charge_chill')) && !asc.frigidWake && !slowImmune && !purityImmune && !shrineImpenetrable && !masteryFlags.has('prot_immune_slow')
    && (runtime.player.chillT>0 || (gear.avoidElemental||0)+(gear.avoidChill||0)<100 && runtime.hazards?.some(h=>h.type==='chill' && Math.hypot(runtime.player.x-h.x,runtime.player.y-h.y)<h.r));
  const actionOnlySpeed = Math.max(asc.oneStepAhead?5:0,bonuses.tailwind)
    + (activeShrines.shrine_accel?.t > 0 ? Math.round(50*shrineEffectMult) : 0) + (shrineEcho ? Math.round(45*shrineEffectMult) : 0);
  const finalCrit = shrineDiamond ? 100 : (keystones.has('rt') || keystones.has('precise_technique') ? 0 : Math.max(0, Math.min(98, Number(crit.toFixed(1)))));
  const cdrMult = Math.max(0.25, 1 + cdr / 100);
  const spdMult = Math.max(0.25, 1 + atkSpd / 100);
  ailments.dotMultiplier += dotMulti;
  if (uniques.has('haemo')) ailments.bleedDamage += 25;
  if (uniques.has('legacy_fury')) ailments.scorchEffectMod += 35;
  if (masteryFlags.has('mana_shock')) ailments.shockEffectMod+=mpPct*.3;
  ailments.allDamageCanChill ||= !!asc.shaperOfWinter || uniques.has('asenaths');
  if (asc.shaperOfStorms) ailments.shockChance += 100;
  ailments.allDamageCanShock ||= !!asc.shaperOfStorms;
  ailments.allDamageCanPoison ||= uniques.has('volkuur');
  return {
    ...ailments, secretsOfSuffering:uniques.has('interrogation'), elementalCanShock:uniques.has('yoke'),
    physCanShock:uniques.has('starforge'), crimsonDance:keystones.has('crimson_dance'),
    perfectAgony:keystones.has('perfect_agony'), elementalOverload:keystones.has('eo'),
    asc, spellBlock, maxChaosRes, chaosRes, maxPhysDr, jadeDr, blockChance, manaShare, evasionDr,
    physicalExplosion:uniques.has('asenaths') ? state.equipped.gloves?.stats?.explodePct || 0 : 0,
    deathWalk:uniques.has('bubonic_trail') ? state.equipped.boots?.stats?.explodePct || 0 : 0,
    ...curses, curseLimit:Math.max(1,1+Math.floor(curses.extraCurses)),
    ringOfBlades:jewels.ringOfBlades,
    battlemage:asc.instrumentsOfVirtue && weapon ? main : null,
    virtue:asc.instrumentsOfVirtue ? Math.min(3,clock.virtue.length) : 0,
    fanaticism:!!asc.instrumentsOfZeal && clock.timers.fanatic>clock.time,
    phasing,twoHandWeapon:conditions.has('twoHandWeapon'), gear, weapon, globalCritPct, attackCritPct, dual, omni, omniMore, powerCrit, maxBlock, maxSpellBlock, attackIncrease, adrenaline,
    meleeCritMulti:(gear.meleeMulti||0)+(uniques.has('abyssus') ? state.equipped.helm?.stats?.critMulti || 0 : 0),
    squireActive:uniques.has('squire') && state.equipped.weapon?.handedness === '1h' && !state.equipped.weapon.bricked,
    elementCaps, elementRes, rawElementRes,
    mpRegenMult:(gear.manaRegenRate || 0)/100 + 1 + arcaneSurgeManaRegen/100,
    str, dex, int, accuracy,
    attackCrit:(gear.attackCrit || 0)+accuracy/100,
    frenzyDamage, frenzySpeed, attackSpeedBonus:(warlord ? 10 : 0)+(gear.attackSpeed || 0),
    ...proxies, alliedAuras,
    actionOnlySpeed,
    actionSpeed: Math.max(asc.oneStepAhead?1.05:0,(1+actionOnlySpeed/100)*(chilled ? 0.65 : 1)),
    castSpeedBonus:(gear.castSpeed || 0),
    stunLifeBase:keystones.has('ci') ? Math.max(1,Math.round(hp*(1+hpPct/100))) : fullLife,
    fullLife, lifeRecovery:keystones.has('vaal_pact') ? 0 : 1,
    spellIncrease:rathpith*2+(uniques.has('voidbat') ? effPower*25 : 0)+(gear.spellDamage || 0),
    spellCritBaseBonus:rathpith/10+(gear.spellCrit || 0),
    maxHp, maxEs, maxMp, effectiveMaxMp, reservedMpPct:reservedMpPct+100*mineMana/Math.max(1,maxMp),
    reservedLifePct:reservedLifePct+100*mineLife/Math.max(1,fullLife), auraCosts, physDr: Math.min(maxPhysDr, physDr), elemDr: Math.min(75, elemDr),
    baseHp: Math.round(hp), baseEs: Math.round(es), baseMp: Math.round(mp), hpPct, esPct, mpPct,
    maxEnd, maxFrenzy, maxPower, effEnd, effFrenzy, effPower, chargeDurPct,
    endOnHit, endOnKill, frenzyOnKill, frenzyOnHit, frenzyOnShatter, powerOnCrit, powerOnKill,
    pridePct, prideRadius: pridePct ? AURAS.pride.range * (1 + aoe / 100) : 0,
    esRechargeMult, purityImmune, activeAuras, auraEffMult, auraEffPct, grantedAuraId, grantedAuraLvl, effectiveAuraLevels,
    physAsExtraFire, lifeRegenPct, moreDot, skillDurationPct, moreSpellDmg, spellCritPct,
    activeShrines, shrineEffectMult, shrineProjSpeedMult, shrineMoreDmg, shrineKnockback, shrineDiamond, shrineEcho,
    shrineMassiveScale, shrineReplenishPct, shrineImpenetrable, shrineExtraChaosPct, shrineGloom, shrineInvuln,
    maxRes, rawMaxRes, rawRes: Math.round(res), elemWeakPenalty, sulphurGround,
    seqPhysExtra, seqMoreElem, seqElemPen, seqMoreDot, seqArcaneSurge, seqNonChaosAsChaos, seqMorePhys, seqDoubleDmg,
    seqCull12, seqMeleeAoeDmg, seqSpellLvl, seqAttackLvl, seqProjLongRange, seqProjPierce, seqProjSpd, seqSniperFocus,
    seqEsRegenPct: seqLifeEsRegen, seqRecoupPct, seqFortress, seqFreezeImmune,
    dmg:finalDmg, rawFlatDmg:dmg, classCrit:cls.crit, classDamage, eoActive, momentumStacks, dmgByElem, dmgPct, physDmgPct, elemDmgPct, fireDmgPct, coldDmgPct, lightDmgPct, chaosDmgPct,
    flaskActive, curseTaken, onGround, fungalGround, maxRage, maxFortify, rage, rageEffect, elusiveEffect, arcaneSurgeCastSpd, arcaneSurgeManaRegen, infusionActive, fortifyStacks, combatRushActive, lifetapActive,
    conv: {
      physToFire: convPhysToFire, physToCold: convPhysToCold, physToLight: convPhysToLight,
      lightToCold: convLightToCold, lightToFire: convLightToFire, coldToFire: convColdToFire, elemToChaos: convElemToChaos
    },
    crit:finalCrit, critMulti, speed, atkSpd, spdMult, leech, extraProj, projChain, projFork, explodePct, resEff,
    lifeOnKill, manaOnKill, esOnKill, hpRegen, mpRegen, dotMulti,
    aoe, res:Math.min(maxRes, res), armor:Math.round(armor), eva:Math.round(eva), armorPct, evaPct, dodge, rawDodge, maxDodge, cdr, cdrMult, iiq, iir, skillLvl, manaCost, keystones, uniques, masteryFlags
  };
}

export function getElemBaseDmg(st, elem) {
  const k = elem === 'poison' ? 'chaos' : elem;
  return (st && st.dmgByElem && st.dmgByElem[k] != null) ? st.dmgByElem[k] : (st?.dmg || 5);
}

// Enumerable symbol survives projectile spreads without appearing as a damage component.
export { AILMENT_BASE, scaleDmgMap } from '../engine/skillDamage';

export function computeSkillCastParams(skillId, st, rawSupps?: string[], skLvl = 1, preview?: GemItem, triggered=false) {
  const sk = SKILLS[skillId] && skillAtLevel(SKILLS[skillId],skLvl);
  if (!sk) return null;
  const list = rawSupps || [];
  const supps = list.filter(gid => gid && isSupportCompatible(sk, gid, list));
  const defs = getSupportDefs(supps);
  const isSpell = !!(sk.kind === 'spell' || sk.isSpell || sk.tags?.includes('Spell'));
  const isAttack = !!(sk.kind === 'attack' || sk.tags?.includes('Attack'));
  const isMovement = !!sk.tags?.includes('Movement');

  let bonusSpdPct = (isSpell ? st.castSpeedBonus || 0 : isAttack ? st.attackSpeedBonus || 0 : 0)
    + (isSpell && st.arcaneSurgeCastSpd ? st.arcaneSurgeCastSpd : 0)
    + (isMovement && st.combatRushActive ? 20 : 0);
  const retaliation=sk.tags.includes('Retaliation');
  if (retaliation) bonusSpdPct+=st.gear?.retSpeed||0;
  if (isSpell) {
    if (sk.type==='brand') bonusSpdPct+=st.gear?.brandCast||0;
    if (sk.tags.includes('Fire')) bonusSpdPct+=st.gear?.fireCast||0;
    if (sk.tags.includes('Cold')) bonusSpdPct+=st.gear?.coldCast||0;
    if (sk.tags.includes('Lightning')) bonusSpdPct+=st.gear?.lightCast||0;
  }
  if (sk.tags.includes('Melee')) bonusSpdPct+=st.gear?.meleeSpeed||0;
  if (sk.tags.includes('Mark')) bonusSpdPct+=st.gear?.markCast||0;
  const fanatic=st.fanaticism && isSpell && !triggered && !defs.some(g=>g.totemKind) && !['trap','mine'].includes(sk.type);
  let moreSpdMult = fanatic ? 1.75 : 1;
  let suppDurMult = (st.masteryFlags?.has('duration_more')?1.1:1)*(st.masteryFlags?.has('duration_less')?.9:1);
  let aoeAddPct = skillId==='whirlwind' ? 15*(st.gear?.strikeRange || 0) : 0;
  if (retaliation) aoeAddPct+=st.gear?.retArea||0;
  if (isAttack) aoeAddPct+=st.gear?.attackArea||0;
  if (fanatic) aoeAddPct+=75;
  if (isSpell) aoeAddPct+=st.gear?.spellArea||0;
  if (sk.tags.includes('Melee')) aoeAddPct+=st.gear?.meleeArea||0;
  if (sk.tags.includes('Hex')) aoeAddPct+=st.gear?.hexArea||0;
  let aoeMoreMult = 1;
  let manaCostMult = 1;
  let costsLife = false;
  let cdMult = 1;
  let extraCdrPct = (isMovement?st.gear?.moveCdr||0:0)+(sk.tags.includes('Guard')?st.gear?.guardCdr||0:0);
  let extraCharges = 0;
  let repeatCount = 0;
  let repeatDamageScale: number[] = [];

  for (const g of defs) {
    if (isAttack && g.atkSpdPct) bonusSpdPct += g.atkSpdPct;
    if (isSpell && g.castSpdPct) bonusSpdPct += g.castSpdPct;
    if (g.atkCastSpdPct) bonusSpdPct += g.atkCastSpdPct;
    if (isAttack && g.moreAttackSpeed) moreSpdMult *= g.moreAttackSpeed;
    if (isSpell && g.moreCastSpeed) moreSpdMult *= g.moreCastSpeed;
    if (g.durMult) suppDurMult *= g.durMult;
    if (g.intensify) aoeAddPct += (runtime.player.intensityStacks || 0)*g.intensify.aoePctPerStack;
    if (g.aoePct) aoeAddPct += g.aoePct;
    if (g.moreAoe) aoeMoreMult *= g.moreAoe;
    if (g.manaCostMult) manaCostMult *= g.manaCostMult;
    if (g.costsLife) costsLife = true;
    if (g.cdMult) cdMult *= g.cdMult;
    if (g.cooldownRecovery) extraCdrPct += g.cooldownRecovery;
    if (g.extraCharges) extraCharges += g.extraCharges;
    if (g.repeatCount && g.repeatCount > 0) {
      repeatCount += g.repeatCount;
      if (Array.isArray(g.repeatDamageScale) && !repeatDamageScale.length) {
        repeatDamageScale = g.repeatDamageScale;
      }
    }
  }

  const medium = rawSupps === undefined ? linkedMedium(skillId) : linkedMedium(skillId, rawSupps, preview);
  if (medium?.mediumId === 'still_attack') bonusSpdPct += medium.stillAtkSpeed;
  if (sk.tags.includes('Curse')) bonusSpdPct+=st.gear?.curseCast||0;
  const incSpdPct = (st.atkSpd || 0) + bonusSpdPct;
  if (medium?.mediumId === 'wind_rhythm') {
    extraCdrPct += Math.max(0, incSpdPct) * medium.castSpeedToCdr;
  }
  const brand = sk.type==='brand';
  const baseSpeed = incSpdPct - (brand ? st.actionOnlySpeed||0 : 0);
  const effSpdMult = Math.max(0.25, (1 + baseSpeed / 100) * (brand ? st.actionSpeed||1 : 1) * moreSpdMult * (isAttack ? st.weapon?.baseAps ?? 1 : 1) * (isAttack && st.dual ? (st.asc?.determinedSurvivor || st.gear?.doubleClaws ? 1.2 : 1.1) : 1));
  const durationBonus = sk.type==='warcry'?st.gear?.warcryDuration||0:sk.type==='hex' ? (st.curseDurationPct || 0)+(supps.includes('hexpass') ? 10 : 0)
    : brand ? st.brandDurationPct || 0 : 0;
  const durMult = (sk.type==='warcry' && st.keystones?.has('call_to_arms')?2:1)*Math.max(0.2, (1+((st.skillDurationPct || 0)+durationBonus)/100)*suppDurMult);
  if (st.gear?.bluntMaster) aoeMoreMult*=Math.sqrt(1.2);
  const aoeMult = sk.type==='warcry' ? Math.sqrt(1+((st.aoe||0)+(st.gear?.warcryArea||0)+aoeAddPct)/100)*aoeMoreMult
    : sk.type==='hex' ? Math.sqrt(Math.max(0.25,1+((st.aoe || 0)+aoeAddPct)/100))*aoeMoreMult
    : sk.bv || sk.tags.includes('Hex') ? Math.sqrt(Math.max(0.25, 1 + (st.aoe || 0) / 100)) * (1 + aoeAddPct / 100) * aoeMoreMult
    : Math.max(0.45, (1 + (st.aoe || 0) / 100 + aoeAddPct / 100) * aoeMoreMult);
  const recall = skillId === 'brand_recall';
  const baseMana = skillId==='soul_vortex' ? sk.mana*(1+.2*(runtime.player.soulCharges||0)) : sk.mana;
  const cost = supportCost(baseMana,st,manaCostMult*(fanatic?.25:1),defs.find(g=>g.archmage)?.archmage);
  const efficiency=(retaliation?st.gear?.retEfficiency||0:0)+((sk.tags.includes('Curse') || sk.type==='hex' || sk.type==='mark') ? st.gear?.curseCostEfficiency||0 : 0)+(st.gear?.costEfficiency||0)+(isAttack?st.gear?.attackEfficiency||0:0)+(isSpell?st.gear?.spellEfficiency||0:0)+(sk.type==='mark'?st.gear?.markEfficiency||0:0);
  if (efficiency) cost.manaCost=Math.ceil(cost.manaCost/(1+efficiency/100));
  if (sk.type==='rf') cost.manaCost = 0;
  if (skillId==='flame_dash') extraCdrPct += skLvl-1;
  const natureCdr = st.asc?.sacredFlow && (sk.cls==='druid' || ['fire','cold','light'].includes(sk.elem)) ? 0.2 : 0;
  const totalCdrMult = Math.max(0.25, (st.cdrMult || 1) + natureCdr + extraCdrPct / 100 + (isMovement && st.combatRushActive ? 0.20 : 0));

  let stepCd: number;
  let effectiveCd: number;
  const totem = defs.find(g => g.totemKind);
  if (retaliation) {
    stepCd=sk.cd*cdMult/effSpdMult;
    effectiveCd=Math.max(stepCd,3/(totalCdrMult+(st.gear?.retCooldown||0)/100));
  } else if (sk.type==='trap') {
    stepCd=.6/(1+(st.gear?.trapSpeed||0)/100);
    effectiveCd=8/(totalCdrMult+(st.gear?.trapCdr||0)/100);
    extraCharges+=2+(st.gear?.trapUses||0);
  } else if (sk.type==='mine') {
    effectiveCd=stepCd=.25/(1+(st.gear?.mineSpeed||0)/100);
  } else if (sk.type==='warcry') {
    stepCd=.8/(1+((st.gear?.warcrySpeed||0)+2*(skLvl-1))/100);
    effectiveCd=8/(totalCdrMult+(st.gear?.warcryCdr||0)/100);
  } else if (recall) {
    const recovery = 3*(skLvl-1);
    effectiveCd = stepCd = 4 / (totalCdrMult + (recovery + (st.brandRecallCdrPct || 0))/100);
  } else if (totem) {
    const placement = totem.totemPlacementTime / ((1+(st.totemPlacementSpeedPct || 0)/100)*(st.actionSpeed || 1));
    effectiveCd = stepCd = Math.max(placement,(sk.cooldown || 0)/totalCdrMult);
  } else if (sk.cooldownSec) {
    stepCd = sk.castTimeSec*cdMult/effSpdMult;
    effectiveCd = Math.max(stepCd,sk.cooldownSec*cdMult/totalCdrMult);
  } else if (skillId==='leap_slam') {
    stepCd = effectiveCd = (1+.55*(st.weapon?.baseAps ?? 1))*cdMult/effSpdMult;
  } else if (sk.type.startsWith('dash_') || sk.type==='phase_run' || sk.type==='rf') {
    effectiveCd = sk.cd*cdMult/totalCdrMult;
    stepCd = skillId==='flame_dash' ? .8/effSpdMult : skillId==='flicker' ? 1/(1.2*effSpdMult) : effectiveCd;
  } else {
    stepCd = Math.max(0.05, (sk.cd / effSpdMult) * cdMult / (1 + natureCdr + extraCdrPct / 100));
    effectiveCd = stepCd * (1 + repeatCount);
  }
  return {
    supps, isSpell, isAttack, isMovement, incSpdPct, effSpdMult, moreSpdMult, durMult, aoeMult,
    windCooldown: medium?.mediumId === 'wind_rhythm' ? medium.baseCooldown / totalCdrMult : 0,
    ...cost, costsLife, effectiveCd, stepCd, maxCharges: (skillId==='flame_dash' ? 3 : 1) + extraCharges, repeatCount, repeatDamageScale
  };
}

export const WINTER_ORB_BASE_RATE = 1 / 1.2;
export const WINTER_ORB_STAGE_FREQ_PCT = 20;

export function computeWinterOrbFireRate(stages: number, incCastSpdPct: number, channeling=false): number {
  const s = Math.min(8, Math.floor(stages || 0));
  if (s <= 0) return 0;
  const stageFreqPct = s * WINTER_ORB_STAGE_FREQ_PCT;
  const totalIncMult = Math.max(0.25, 1 + (stageFreqPct + (incCastSpdPct || 0)) / 100);
  return WINTER_ORB_BASE_RATE * totalIncMult * (channeling ? 1.8 : 1);
}

export const WINTER_ORB_BASE_AOE = 55;

export function winterOrbLineStep(dist: number): number {
  return 22 + Math.min(360, Math.max(0, dist)) * 0.115;
}

export function estimateWinterOrbOverlap(projCount: number, aoeRadius: number, dist = 220, targetRadius = 18): number {
  if (projCount <= 1) return projCount;
  const step = winterOrbLineStep(dist);
  const reach = aoeRadius + targetRadius;
  let hits = 0;
  for (let i = 0; i < projCount; i++) {
    const idx = i - (projCount - 1) / 2;
    if (Math.abs(idx) * step <= reach) hits++;
  }
  return Math.max(1, hits);
}

export function computeSkillDamageBreakdown(skillId, st, rawSupps: string[] = [], skLvl = 1, opts: Record<string, any> = {}) {
  return calculateSkillDamage(runtime.player, skillId, st, rawSupps, skLvl, opts);
}

export function skillBaseCrit(sk, st) {
  if (st.shrineDiamond || st.keystones?.has('rt') || st.keystones?.has('precise_technique')) return st.crit;
  const attack = sk?.kind === 'attack' || sk?.tags?.includes('Attack');
  const base = attack && st.asc?.overwhelm ? 8 : attack || st.asc?.instrumentsOfJustice ? st.weapon?.baseCrit : sk?.baseCrit;
  const delta = base == null ? 0 : (base - st.classCrit) * (1 + st.powerCrit * 0.5);
  return st.crit + delta;
}

export function resetPlayerTempBuffs() {
  resetSupportEffects();
  const p = runtime.player;
  p.hhBuffs = [];
  p.eternityBuffs = createEmptyEternityBuffs();
  p.buffShrine = 0;
  p.eoTimer = 0;
  p.eoSkills = {};
  p.exilePoison = p.exileVulnerability = 0;
  p.bleedT = 0;
  p.chillT = p.hinderT = 0;
  p.strongboxIgniteT = 0;
  p.strongboxCurse = null;
  p.rfActive = false;
  p.rfTick = 0;
  p.siphonBuffT = 0;
  p.traumaStacks = 0;
  p.traumaTimer = 0;
  p.windBurstT = 0;
  p.momentumStacks = 0;
  p.momentumTimer = 0;
  p.phaseDashT = p.phaseRunT = p.phaseMeleeT = p.phaseSecondary = p.phaseSpeed = p.phaseMore = p.cycloneT = 0;
  p.unleashSeals = 3;
  p.unleashCd = 0;
  p.soulCharges = 0;
  p.soulChargeT = 0;
  p.consecratedActive = false;
  p.recentHitTimer = 0;
  p.hitVolleys = new Set();
  p.stationaryT = 0;
  p.sulphurCd = 0;
  p.autoFlaskCd = 0;
  p.poetCd = 0;
  p.esDelay = 0;
  p.swingT = 0;
  p.charges = { end:0, endT:0, frenzy:0, frenzyT:0, power:0, powerT:0 };
  p.chargeGenCd = 0;
  p.cocCds = {};
  p.cocNext = {};
  p.attackDeadlines = {};
  p.uniqueCooldowns = {};
  p.warlordT = p.alchemistCd = 0;
  p.adrenalineT = 0;
  runtime.resoluteReduction = 0;
  runtime.skillCds = {};
  runtime.skillCdMax = {};
  runtime.skillCharges = {};
  runtime.skillChargeMax = {};
  runtime.skillChargeUseLock = {};
  runtime.movementGlobalCooldown = 0;
  runtime.movementGlobalCooldownMax = 0;
  clearBladeVortex();
  runtime.winterOrbStages = 0;
  runtime.winterOrbTimer = 0;
  runtime.winterOrbDecayTimer = 0;
  runtime.winterOrbFireCd = 0;
  runtime.winterOrbChannelTimer = 0;
  runtime.winterOrbSupps = [];
  runtime.consecratedZones = [];
  runtime.zealotryGroundCd = 0;
  runtime._castHits = new Map();
  runtime._ashProcCd = 0;
  runtime.activeShrines = {};
  runtime.pendingEchoCasts = [];
  runtime.pendingBarrageShots = [];
  runtime.phantasms = [];
  p.freezeT = 0;
  p.arcaneSurgeT = 0;
  p.fortifyStacks = 0;
  p.fortifyT = 0;
  p.rage = 0;
  p.rageGenCd = 0;
  p.rageDecayDelay = 0;
  p.elusiveEffect = 0;
  p.elusiveT = 0;
  p.lifetapT = 0;
  p.arcaneSurgeBuffT = 0;
  p.infusionT = 0;
  p.channelTime = 0;
  p.channelDecayT = 0;
  p.combatRushT = 0;
  p.fistOfWarCd = 0;
  p.shockwaveCharges = 3;
  p.shockwaveCd = 0;
  p.shockwaveIcd = 0;
  p.prismaticBurstCd = 0;
  p.phantasmSummonCd = 0;
  p.prolifFxCd = 0;
  p.ruthlessCounts = {};
}

export function avoidsSlow(st) {
  return !!(
    st.uniques?.has('kaoms_roots') ||
    st.masteryFlags?.has('prot_immune_slow') ||
    (st.gear?.avoidSlow && Math.random() * 100 < st.gear.avoidSlow)
  );
}
