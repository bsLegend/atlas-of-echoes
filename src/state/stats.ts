import { recent, remaining } from '../engine/passiveEvents';
import { UNIQUE_EFFECTS } from '../data/uniqueEffects';
import { alternatingForm, grantedKeystones, necromanticAegis, uniqueModifiers } from './uniqueModifiers';
import { passiveEffects } from '../engine/passiveEffects';
import type { GemItem } from '../types';
import { skillAtLevel } from '../data/skillLevels';
import { isWeaponLocal, localDamageTypes } from '../data/affixes';
import { beltShrines } from '../data/mirage';
import { resolveAuras } from './auras';
import { linkedMedium } from './mediums';
import { ascendancyStats } from '../engine/ascendancyEffects';
import { ascendancyFlags } from '../engine/ascendancy';
import { ATLAS_NODE_MAP } from '../data/atlasTree';

import { CLASSES } from '../data/classes';

import { jewelEffects } from './jewels';
import { PASSIVE_NODES } from '../data/passiveTree';

import { HH_MOD_STATS } from '../data/rareMods';

import { AURAS, SKILLS, HERALD_SKILLS, gearSkillLevel } from '../data/skills';

import { calculateSkillDamage } from '../engine/skillDamage';

import { supportCostMultiplier, supportCost, isSupportCompatible, getSupportDefs } from '../data/supports';

import { ASPHYXIA_COLD_CONVERSION, HRIMSORROW_COLD_CONVERSION, EQUIP_SLOTS, createEmptyEternityBuffs, getMagebloodSummary } from '../data/uniques';

import { getPetBonuses } from '../engine/pactspirits';

import { gearStats, normalizeItem } from './items';

import { getActiveAtlasNodes } from './save';

import { clearBladeVortex, resetSupportEffects, runtime, state } from './store';

export const MAX_PHYS_DR = 90;
const ARMOR_AT_CAP = 15000;

/** Physical reduction from armor, in percent. Linear, and the same for every hit size and map tier. */
export const armorReduction = (armor: number) =>
  MAX_PHYS_DR * Math.min(1, Math.max(0, armor) / ARMOR_AT_CAP);

export const MAX_DODGE = 75;

export function getPlayerStats(): Record<string, any> {
  const asc = ascendancyFlags();
  const recovery = 1 - (runtime.mode === 'map' ? runtime.mapStats?.reducedRecoveryPct || 0 : 0) / 100;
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
  let voidbatCount = 0, oblitCount = 0;

  const ailments = {
    igniteChance:0, shockChance:0, freezeChance:0, scorchChance:0, brittleChance:0, sapChance:0, bleedChance:0, poisonChance:0,
    nonDamagingAilmentEffect:0, shockEffectMod:0, chillEffectMod:0, scorchEffectMod:0, brittleEffectMod:0, sapEffectMod:0,
    ailmentDuration:0, freezeDuration:0, igniteDuration:0, bleedDuration:0, poisonDuration:0,
    ailmentDamage:0, burnDmgPct:0, dotDamage:0, bleedDamage:0, dotMultiplier:0, coldDotMulti:0, fireDotMulti:0, physDotMulti:0, chaosDotMulti:0,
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
  const addItemStatMap = (x, implicit = false) => {
    if (asc.wisdomOfTheMaji) x = Object.fromEntries(Object.entries(x).map(([key,v]) =>
      [key, typeof v === 'number' && (implicit || /^(fire|cold|light|elem|res$|maxRes)/.test(key)) ? v*1.25 : v]));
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

  const transferred:Record<string,number>={};
  const aegisToTotems = necromanticAegis();
  EQUIP_SLOTS.forEach(s => {
    const it = state.equipped[s]; if (!it || it.bricked) return;
    if(s==='offhand'&&it.offhandType==='shield'&&aegisToTotems){
      Object.assign(transferred,gearStats(it));
      for(const imp of it.implicits||[]) transferred[imp.stat]=(transferred[imp.stat]||0)+imp.val;
      return;
    }
    if (it.fx) uniques.add(it.fx);
    if (it.fx === 'voidbat') voidbatCount++;
    if (it.fx === 'oblit') oblitCount++;
    // Unique rolls remain on the item for Divine Orbs and the codex.
    const stats = gearStats(it);
    addItemStatMap(stats);
    // These local bonuses depend on the skill, unlike other gear bonuses.
    if (it.fx === 'asenaths' || it.fx === 'bubonic_trail') explodePct -= it.stats?.explodePct || 0;
    if (it.fx === 'abyssus') critMulti -= it.stats?.critMulti || 0;
    if (it.fx === 'cold_iron') {
      gear.physicalLevel = (gear.physicalLevel || 0) + (it.stats?.spellLevel || 0);
      gear.spellLevel = (gear.spellLevel || 0) - (it.stats?.spellLevel || 0);
    }
    if (s === 'chest' && asc.crimsonPower) hp += stats.es || 0;
    if (s === 'chest' && asc.stoneSkin) armor += (stats.armor || 0)*0.5;
    if (Array.isArray(it.implicits) && it.implicits.length) {
      const impStats: Record<string, any> = {};
      it.implicits.forEach(imp => {
        if (imp && imp.stat && typeof imp.val === 'number') {
          if (it.baseId && it.slot === 'weapon' && isWeaponLocal(imp.stat)) return;
          // Native critical chance increases are relative. Explicit crit rolls add points.
          if (imp.source === 'base' && it.slot === 'weapon' && (imp.stat === 'crit' || imp.stat === 'attackCrit')) {
            const pct = imp.val * (asc.wisdomOfTheMaji ? 1.25 : 1);
            if (imp.stat === 'crit') globalCritPct += pct;
            else attackCritPct += pct;
            return;
          }
          impStats[imp.stat] = (impStats[imp.stat] || 0) + imp.val;
        }
      });
      const implicitMult = it.fx === 'eye_greatwolf' ? 2 : it.fx === 'string_servitude' ? 3 : 1;
      for (const key in impStats) impStats[key] *= implicitMult;
      addItemStatMap(impStats,true);
      if (s === "chest" && asc.crimsonPower) hp += impStats.es || 0;
      if (s === 'chest' && asc.stoneSkin) armor += (impStats.armor || 0)*0.5;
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
          addItemStatMap(otherImpStats,true);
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

  const applyPassiveStats = (x) => {
    if (!x) return;
    addSpecialStats(x);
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
  const applyJewelStats = x => {
    applyPassiveStats(x);
    for (const key of ['str','dex','int','strPct','dexPct','intPct','attackDamage','firePen','coldPen','lightPen',
      'spellDamage','mpPct','fireRes','coldRes','lightRes','chaosRes','maxFireRes','maxColdRes','maxLightRes','fireAsChaos','coldAsChaos','lightAsChaos',
      'attackSpeed','castSpeed','moveSpeed','block','spellCritPct','lifeRecoveryRate']) {
      if (x?.[key]) gear[key]=(gear[key]||0)+x[key];
    }
  };
  const jewels = jewelEffects(state,allocSet,applyJewelStats);
  for (const image of state.inverseImages || []) {
    if (image.wheelId === null) continue;
    for (const id of allocSet) {
      if (PASSIVE_NODES[id]?.wheelId === image.wheelId) applyPassiveStats(image.stats);
    }
  }
  const hasRalakesh = uniques.has('ralakesh');
  const tree=passiveEffects(jewels,allocSet,{end:maxEnd,frenzy:maxFrenzy,power:maxPower},uniques.has('badge'),
    hasRalakesh,asc.avidity ? asc.thrillingChase ? 6 : 4 : undefined,
    grantedKeystones(uniques));
  const {v,has,a,m}=tree;
  tree.flags.forEach(flag=>masteryFlags.add(flag));
  tree.keys.forEach(key=>keystones.add(key));
  applyPassiveStats(v);
  lifeRegenPct+=v.regenPct||0;
  for(const key of ['str','dex','int','attackDamage','firePen','coldPen','lightPen','chaosPen','spellDamage',
    'longshot','elementalAttack','physAsExtraCold','attackAilmentDamage','mpPct','elemRes','chaosRes','attackSpeed','castSpeed','moveSpeed','manaRegenRate','pierce','projectileDamage',
    'projectileSpeed','bowDamage','slamDamage','block','lifeOnHit','manaLeech','areaDamage','meleeDamage','attackPhys',
    'igniteDamage','poisonDamage','bleedMulti','stunDuration']) if(v[key]) gear[key]=(gear[key]||0)+v[key];
  gear.treeDot=v.dotDamage||0;
  if(a(19417)) gear.mainPhysical=.15*((state.equipped.weapon?.physMin||0)+(state.equipped.weapon?.physMax||0));
  if(a(59920)) gear.treeMore=1.35;
  if(a(55867)) gear.treeMore=(gear.treeMore||1)*(1+.03*Math.min(10,tree.familyCount));
  if(a(40510)&&remaining('manaSpell')) gear.spellMore=1.3;
  if(has(24716)&&tree.channel) gear.channelMore=1+.08*Math.min(4,Math.floor(runtime.player.channelTime||0));
  if(a(54159)) gear.proxyMore=1.35;
  if(a(52575)&&tree.shield) gear.meleeMore=1.3;
  if(a(1945)) gear.powerSpell=8;
  if(has(51881)&&(hasRalakesh||runtime.player.charges?.frenzy>=maxFrenzy)) gear.arrow=1;
  if(has(63903)) gear.doubleIgnite=1;
  if(a(53123)) gear.fireIgnite=1;
  if(a(40104)) gear.attackAilment=1;
  if(a(19598)) gear.critPoison=1;
  if(a(15616)) gear.movingBleed=1;
  if(has(48556)) gear.cursePoison=1;
  if(has(60501)) gear.curseIgnite=1;
  if(a(21192)) ailments.poisonChance+=60;

  const bonuses = ascendancyStats(applyPassiveStats);
  speed += cls.speed * bonuses.move/100;
  if (asc.crimsonPower) hpPct += 15;
  if (asc.wisdomOfTheMaji) res += 10;
  // The game models attributes through Life, Mana and Evasion.
  if (asc.theUnseenPath) { hpPct += 10; mpPct += 10; evaPct += 10; atkSpd += 10; }
  if (bonuses.adapted) { armorPct += 15; evaPct += 15; }
  if (asc.beidatsGaze) aoe += 25;
  if (bonuses.focus) moreSpellDmg += 25;
  if (asc.relentlessPursuit) masteryFlags.add('prot_immune_slow');
  if (asc.avidity) maxFrenzy = asc.thrillingChase ? 6 : 4;
  const frenzySpeed = asc.thrillingChase ? 7.5 : asc.avidity ? 5 : 4;
  const frenzyDamage = uniques.has('olesya_delight') && !hasRalakesh ? 0 : asc.thrillingChase ? 9 : asc.avidity ? 6 : 4;
  const keystoneEffect = asc.entwinedRealities ? 1.15 : 1;
  if (keystones.has('sovereign')) resEff += 28*keystoneEffect;
  if (keystones.has('wicked_ward')) { esRechargeMult *= .5; }

  if (keystones.has('glass_cannon')) { critMulti += 25*keystoneEffect; hpPct -= 20*keystoneEffect; }

  const manaless = uniques.has('jiquanis_potential');
  if (manaless || uniques.has('tukohama_fort')) keystones.add('blood_magic');
  if (uniques.has('tukohama_fort')) proxies.maxTotems += UNIQUE_EFFECTS.uniqueTotems;
  if (uniques.has('skirmish')) proxies.maxTotems += UNIQUE_EFFECTS.uniqueTotems;
  if (uniques.has('geofri_crest')) skillLvl += UNIQUE_EFFECTS.geofriSkillLevel;
  if (uniques.has('windscream')) curses.extraCurses += UNIQUE_EFFECTS.windscreamCurses;
  if (uniques.has('cospri_will')) curses.extraCurses++;
  if (uniques.has('vulconus') && alternatingForm()) globalCritPct += UNIQUE_EFFECTS.vulconusCritChance;
  if (uniques.has('beast_fur')) esRechargeMult += UNIQUE_EFFECTS.beastFurRecovery;
  if (uniques.has('victario_infl')) seqAuraEffPct += UNIQUE_EFFECTS.victarioAuraEffect;
  if (uniques.has('ichimonji')) seqAuraEffPct += UNIQUE_EFFECTS.ichimonjiAuraEffect;
  const harmony = uniques.has('ungil_harmony');
  if (harmony) globalCritPct += UNIQUE_EFFECTS.ungilCritChance;

  // Lone Walker's Boots: Granted Aura (0% Reservation, deduplicated) + Reservation/Aura-count Aura Effect
  const equippedBoots = state.equipped?.boots;
  const validBoots = (equippedBoots && !equippedBoots.bricked) ? equippedBoots : null;
  if (validBoots && validBoots.fx === 'lone_walkers_boots') normalizeItem(validBoots);
  const grantedAuraId: string | null = (validBoots && validBoots.grantedAuraId && AURAS[validBoots.grantedAuraId]) ? validBoots.grantedAuraId : null;
  const grantedAuraLvl: number = grantedAuraId ? (validBoots.grantedAuraLvl || 20) : 0;
  const loneWalkerBoots = (validBoots && validBoots.fx === 'lone_walkers_boots') ? validBoots : null;

  // Lost Unity: a granted Herald that still reserves mana. Kalandra's Touch reflects stats, not granted skills.
  const unityRing = [state.equipped?.ring1,state.equipped?.ring2].find(it=>it?.fx==='lost_unity' && !it.bricked);
  if (unityRing) normalizeItem(unityRing);

  const lifeSeal = keystones.has('ci') ? 100 : asc.beidatsGaze ? 50 : asc.beidatsHand ? 25 : 0;
  if (state.hotbar.some(id=>SKILLS[id]?.type==='hex' &&
      state.equippedGems[id]?.supports.slice(0,state.skillSockets[id] || 1).some(g=>g?.gemId==='awakened_hextouch' && g.level===5)
      && isSupportCompatible(SKILLS[id],'awakened_hextouch',state.skillSupports[id]))) curses.extraCurses++;
  const freeAura = uniques.has('auls_uprising') ? state.equipped.amulet.freeAuraId ?? normalizeItem(state.equipped.amulet).freeAuraId : null;
  const { activeAuras, effectiveAuraLevels, auraCosts, reservedMpPct, reservedLifePct } =
    resolveAuras(state, resEff, grantedAuraId, grantedAuraLvl, lifeSeal,
      {single:has(49639),first:m('reservation_new0'),less:a(35750),life:manaless,free:freeAura},
      unityRing ? {id:unityRing.grantedAuraId,level:unityRing.grantedAuraLvl} : null);
  for (const mod of jewels.auraMods) if (activeAuras.has(mod.aura)) applyJewelStats({[mod.stat]:mod.val});
  if(has(21330)&&activeAuras.size) lifeRegenPct+=2;
  if(m('reservation_new1')&&activeAuras.size>=2) gear.moveSpeed=(gear.moveSpeed||0)+8;
  if(a(64768)) physDr+=4*Math.min(4,activeAuras.size);
  if(a(36017)&&activeAuras.size) atkSpd+=20;
  if(a(56461)) gear.spellMore=(gear.spellMore||1)*(1+.12*Math.min(3,[...activeAuras].filter(id=>/anger|hatred|wrath|purity|herald_(ash|ice|thunder)/.test(id)).length));

  if (jewels.clear && !reservedMpPct) gear.spellDamage=(gear.spellDamage||0)+45;
  let auraEffPct = seqAuraEffPct+(v.auraEffect||0);
  if (loneWalkerBoots) {
    auraEffPct += Math.floor(reservedMpPct / 3);
    if (activeAuras.size >= 4) auraEffPct += (loneWalkerBoots.stats?.auraEffAt4Auras || 22);
  }
  const auraEffMult = (has(49639)?1.75:1)*(keystones.has('sovereign') ? 1+0.15*keystoneEffect : 1.0) * (masteryFlags.has('res_aura_eff_15') ? 1.15 : 1.0) * (1 + auraEffPct / 100);

  if (keystones.has('runebinder')) proxies.maxBrandsPerEnemy++;
  if (keystones.has('ancestral_bond')) proxies.maxTotems++;
  const heralds: Record<string,import('../types').SkillDef> = {};
  const heraldFlat: Record<string,number> = {};
  const alliedAuras: Record<string,number> = {};
  let pridePct = 0;
  // Passive Buffs / Auras (Mana Reservation scaled by Reservation Efficiency)
  activeAuras.forEach(aid => {
    const au = AURAS[aid]; if (!au) return;
    if (HERALD_SKILLS[aid]) {
      const bonus = gearSkillLevel(au,{gear,skillLvl,seqSpellLvl});
      const lvl = effectiveAuraLevels[aid] = Math.floor(effectiveAuraLevels[aid]+bonus);
      const sk = heralds[aid] = skillAtLevel(au,lvl);
      const effect = auraCosts[aid].multiplier;
      if (sk.buffMin) {
        for (const kind of ['Attack','Spell']) {
          const key = 'added'+kind+(sk.elem==='cold'?'Cold':'Light');
          heraldFlat[key+'Min'] = sk.buffMin*effect;
          heraldFlat[key+'Max'] = sk.buffMax*effect;
        }
      }
      if (sk.physAsExtraFire) physAsExtraFire += sk.physAsExtraFire*effect;
      if (sk.poisonChance) {
        ailments.poisonChance += sk.poisonChance*effect;
        heraldFlat.morePoisonDmg = sk.morePoisonDmg*effect;
      }
      return;
    }
    const lvl = effectiveAuraLevels[aid] || 1;
    const sc = (1 + (lvl - 1) * 0.10) * auraEffMult * auraCosts[aid].multiplier;
    alliedAuras[aid] = sc*(a(19641)&&['anger','hatred','wrath','purity'].includes(aid)?1.5:1);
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
  const rage = Math.max(0, Math.min(50, Math.floor(runtime.player.rage || 0)));
  if (asc.druidicChampion && rage >= 30) aoe += 25;
  if (rage > 0) atkSpd += Math.round(rage * 0.4);
  const elusiveEffect = (runtime.player.elusiveT || 0) > 0 ? Math.max(0, Math.min(100, runtime.player.elusiveEffect || 0)) : 0;
  if (elusiveEffect > 0) {
    const elFrac = elusiveEffect / 100;
    dodge += Math.round((asc.mistwalker ? 20 : 30) * elFrac);
    if (asc.phantomPrecision) critMulti += 40;
    speed += Math.round((cls.speed || 240) * (asc.mistwalker ? 0.25 : 0.20) * elFrac);
  }
  const arcaneSurgeBuffActive = (runtime.player.arcaneSurgeBuffT || 0) > 0;
  if (arcaneSurgeBuffActive) moreSpellDmg += 20;
  const infusionActive = (runtime.player.infusionT || 0) > 0;
  if (infusionActive) { physDr += 8; elemDr += 8; }
  const fortifyStacks = a(31700)&&tree.fortified ? 15 : (runtime.player.fortifyT || 0) > 0 ? Math.min(20, Math.max(0, Math.floor(runtime.player.fortifyStacks || 0))) : 0;
  const combatRushActive = (runtime.player.combatRushT || 0) > 0;
  if (combatRushActive) speed += Math.round((cls.speed || 240) * 0.10);
  const lifetapActive = (runtime.player.lifetapT || 0) > 0;
  if (runtime.player.cycloneT>0) speed *= runtime.player.cycloneSpeed;
  if (runtime.player.soulHarvStacks > 0) { dmgPct += runtime.player.soulHarvStacks * 5; atkSpd += runtime.player.soulHarvStacks * 3; }
  if (runtime.player.consecratedActive) dmgPct += 20;
  if (keystones.has('sanctuary')) { res += 12*keystoneEffect; hpRegen += 14*keystoneEffect; physDr += 6*keystoneEffect; }
  if (uniques.has('asphyxia_wrath')) convPhysToCold += ASPHYXIA_COLD_CONVERSION;
  if (uniques.has('hrimsorrow')) convPhysToCold += HRIMSORROW_COLD_CONVERSION;
  if (uniques.has('cloak_defiance')) keystones.add('mom');
  if (uniques.has('badge')) maxFrenzy = maxPower;
  const warlord = runtime.player.warlordT > 0;
  if (warlord) dmgPct += 15;
  const adrenaline = (uniques.has('death_rush') || uniques.has('tanu_ahi')) && runtime.player.adrenalineT > 0;
  if (adrenaline) { dmgPct += 25; physDr += 5; }
  const haste = (adrenaline ? 15 : 0) + (uniques.has('perseverance') ? 15 : 0);
  atkSpd += haste;
  const slowImmune = keepsActionSpeed({uniques}) || gear.avoidSlow >= 100;
  if (!slowImmune && !masteryFlags.has('prot_immune_slow') && !keystones.has('unwavering') && !shrineImpenetrable && (runtime.player.hinderT || 0) > 0) { speed = Math.round(speed * (asc.runningAssault && runtime.player.swingT>0 ? 0.85 : 0.70)); }
  /** Effect of curses on the player, 1 is normal. */
  const curseTakenEffect = uniques.has('kikazaru') ? UNIQUE_EFFECTS.kikazaruCurseEffect : 1;
  const activeBoxCurse = !purityImmune && !shrineImpenetrable ? runtime.player.strongboxCurse : null;
  if (activeBoxCurse?.kind === 'enfeeble') {
    speed = Math.round(speed * (1-0.15*curseTakenEffect));
    dmg = Math.round(dmg * (1-0.15*curseTakenEffect));
  }
  if (uniques.has('maligaro')) critMulti = 300;
  if (keystones.has('eo')) critMulti = 100;
  const allAttributes = gear.allAttributes || 0;
  const attribute = (key:string) => Math.floor((cls[key]+(gear[key]||0)+allAttributes)*(100+(gear[key+'Pct']||0))/100);
  const str = attribute('str'), dex = attribute('dex'), int = attribute('int');
  const held = runtime.player.charges;
  const conditional = uniqueModifiers(uniques,{
    str,dex,int,accuracy:(gear.accuracy || 0)+(uniques.has('omni') ? 0 : dex*5),
    end:hasRalakesh ? maxEnd : Math.min(maxEnd,held?.end || 0),
    frenzy:hasRalakesh ? maxFrenzy : Math.min(maxFrenzy,held?.frenzy || 0),
    power:hasRalakesh ? maxPower : Math.min(maxPower,held?.power || 0),
    maxFrenzy,leeching:tree.leech,castSpeed:gear.castSpeed || 0
  });
  // These two fix the critical multiplier.
  if (keystones.has('eo') || uniques.has('maligaro')) delete conditional.critMulti;
  addItemStatMap(conditional);
  if (uniques.has('fractal_thoughts')) {
    const elemental = Math.max(0,Math.floor(str/10))*UNIQUE_EFFECTS.fractalElementalPer10Str;
    elemDmgPct += elemental; fireDmgPct += elemental; coldDmgPct += elemental; lightDmgPct += elemental;
    if (!keystones.has('eo') && !uniques.has('maligaro')) critMulti += Math.max(0,Math.floor(dex/10))*UNIQUE_EFFECTS.fractalCritMultiPer10Dex;
  }
  if(has(49772)) gear.fireSteps=Math.floor(str/10);
  if(has(55114)) gear.coldSteps=Math.floor(int/10);
  if(has(63921)) gear.lightSteps=Math.floor(dex/10);
  if(has(56116)) dodge+=Math.floor(dex/20);
  if(has(50288)) gear.spellDamage=(gear.spellDamage||0)+Math.floor(str/5);
  if(has(12926)) gear.projectileDamage=(gear.projectileDamage||0)+Math.floor(str/5);
  if(a(53884)) critMulti+=Math.floor(Math.min(str,int)/5);
  if (gear.lightSpellPer10IntMax) {
    const steps = Math.floor(int/10);
    heraldFlat.addedSpellLightMin = (heraldFlat.addedSpellLightMin||0)+steps*gear.lightSpellPer10IntMin;
    heraldFlat.addedSpellLightMax = (heraldFlat.addedSpellLightMax||0)+steps*gear.lightSpellPer10IntMax;
  }
  const addedLight = (kind:string,min:number,max:number) => {
    heraldFlat['added'+kind+'LightMin'] = (heraldFlat['added'+kind+'LightMin'] || 0)+min;
    heraldFlat['added'+kind+'LightMax'] = (heraldFlat['added'+kind+'LightMax'] || 0)+max;
  };
  if (uniques.has('howa')) {
    const steps = Math.floor(int/10), [min,max] = UNIQUE_EFFECTS.howaPer10Int;
    addedLight('Attack',steps*min,steps*max);
  }
  if (uniques.has('esh_mirror')) {
    const kills = Math.min(UNIQUE_EFFECTS.eshMax,recent('shockedKill',4));
    for (const kind of ['Attack','Spell']) if (kills) addedLight(kind,kills,kills*10);
  }
  const omni = uniques.has('omni') ? str + dex + int : 0;
  const omniSteps = Math.floor(omni / 15);
  const omniMore = Math.min(35, omniSteps * 0.8);
  const accuracy = (gear.accuracy || 0) + (omni ? 0 : dex * 5);
  if (!omni) hp += str * 2;
  if (!omni) mp += int * 2;
  mpPct += gear.mpPct || 0;
  esPct += (gear.globalDefenses || 0) + (gear.esPct || 0) + (omni ? 0 : Math.floor(int / 10) * 2);
  armorPct += (gear.globalDefenses || 0) + (gear.armorPct || 0);
  evaPct += (gear.globalDefenses || 0) + (gear.evaPct || 0) + (omni || has(56116) ? 0 : Math.floor(dex / 10) * 2);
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
  if (armorPct !== 0) armor = Math.round(armor * Math.max(0.1, 1 + armorPct / 100));
  if (evaPct !== 0) eva = Math.round(eva * Math.max(0.1, 1 + evaPct / 100));
  if (keystones.has('iron_reflexes')) { armor += eva; eva = 0; }
  if (keystones.has('acrobatics')) { armor *= 0.5; es *= 0.5; }
  if(has(24720)) armor*=2;
  if(has(40907)){armor*=1.25;eva=0;}
  if (uniques.has('gluttony')) armor = eva = 0;
  if(a(44297)) gear.attackSpeed=(gear.attackSpeed||0)+Math.min(35,Math.floor(armor/100));
  if (uniques.has('kaoms_roots')) eva = 0;
  const attackIncrease = (gear.attackDamage || 0) + (uniques.has('perseverance') ? Math.min(80, Math.floor(Math.min(armor,eva)/200)) : 0)
    + (uniques.has('dreamfeather') ? Math.floor(eva/UNIQUE_EFFECTS.dreamfeatherRating) : 0)
    + (uniques.has('replica_dream') ? Math.floor(armor/UNIQUE_EFFECTS.dreamfeatherRating) : 0);
  if (uniques.has('qotf')) gear.moveSpeed = (gear.moveSpeed || 0)+Math.min(UNIQUE_EFFECTS.qotfMaxSpeed,Math.floor(eva/450));
  if (masteryFlags.has('res_dmg_per_aura')) dmgPct += activeAuras.size * 10;
  if (masteryFlags.has('es_full_dr') && runtime.player.maxEs > 0 && runtime.player.es >= runtime.player.maxEs * 0.5) physDr += 10;

  // Pactspirit Standard Pet Bonuses (IIQ, IIR, Speed)
  const pb = typeof getPetBonuses === 'function' ? getPetBonuses() : {};
  iiq += pb.iiq || 0;
  iir += pb.iir || 0;

  // Map Elemental Weakness
  const elemWeakPenalty = (runtime.mode === 'map' && runtime.mapStats?.elemWeak) ? runtime.mapStats.elemWeak : 0;
  if (elemWeakPenalty) res -= elemWeakPenalty;
  if (activeBoxCurse?.kind === 'elem_weak') res -= 20*curseTakenEffect;
  if (masteryFlags.has('fire_res_regen')) hpRegen += Math.floor(Math.max(0, res + omniSteps + (gear.elemRes || 0)) / 2);

  // PoE Charges: Endurance (4% Phys & Elem DR), Frenzy (4% Speed & 4% More Dmg), Power (50% Inc Crit) + Ralakesh's Impatience
  const ch = runtime.player.charges || { end:0, frenzy:0, power:0 };
  const effEnd = hasRalakesh ? maxEnd : Math.min(maxEnd, ch.end || 0);
  const effFrenzy = hasRalakesh ? maxFrenzy : Math.min(maxFrenzy, ch.frenzy || 0);
  const effPower = hasRalakesh ? maxPower : Math.min(maxPower, ch.power || 0);
  // Belt charges replace the normal bonus and need generated charges.
  // Ralakesh supplies the normal bonus alongside them.
  const brutal = uniques.has('arn_anguish') ? Math.min(maxEnd, ch.end || 0) : 0;
  const absorption = uniques.has('graven_secret') ? Math.min(maxPower, ch.power || 0) : 0;
  const affliction = uniques.has('olesya_delight') ? Math.min(maxFrenzy, ch.frenzy || 0) : 0;
  const darkray = uniques.has('darkray') ? effFrenzy : 0;
  dodge += darkray * 2;
  speed *= 1 + ((gear.moveSpeed || 0) + haste + darkray * 5)/100;
  seqDoubleDmg += brutal * 3;
  const enduranceDr = uniques.has('arn_anguish') && !hasRalakesh ? 0 : effEnd * 4;
  if (enduranceDr > 0) { physDr += enduranceDr; elemDr += enduranceDr; }
  if (effFrenzy > 0) { atkSpd += effFrenzy * frenzySpeed; }
  const powerCrit = uniques.has('graven_secret') && !hasRalakesh ? 0 : effPower;
  elemDr += absorption * 3;
  if (powerCrit > 0) { crit = crit * (1 + powerCrit * 0.50); }
  if (masteryFlags.has('chg_dmg_per_charge')) dmgPct += (effEnd + effFrenzy + effPower) * 6;

  if (seqAoeSpeed > 0) { aoe += seqAoeSpeed; speed += Math.round(seqAoeSpeed * 1.4); }
  if (seqMoreDot > 0) moreDot += seqMoreDot;
  moreDot += (100 + moreDot) * affliction * 0.08;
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
  speed = Math.max(Math.round(cls.speed * (asc.relentlessPursuit ? 1 : 0.35)), bonuses.move ? Math.round(speed) : speed);
  const machination = uniques.has('mahuxotl');
  const maxChaosRes = Math.min(90, 75 + (asc.ravenousDoubt ? 5 : 0) + (machination ? UNIQUE_EFFECTS.divineFleshChaosRes : 0)
    + (machination && remaining('everlastingSacrifice') ? UNIQUE_EFFECTS.sacrificeMaxRes : 0));
  const rawMaxRes = Math.floor(maxRes + (gear.maxRes || 0) + 1e-6);
  maxRes = uniques.has('loreweave') ? 78 : Math.min(90, Math.max(20, rawMaxRes));
  let fullLife = keystones.has('ci') ? 1 : Math.max(1, Math.round(hp * Math.max(0.05, 1 + hpPct / 100) * (asc.mysteriousLineage ? 1.15 : 1) * (manaless ? 1.1 : 1)));
  const convertedLife = uniques.has('presence_chay') ? Math.floor(fullLife * 0.2) : 0;
  fullLife -= convertedLife;
  const rathpith = uniques.has('rathpith') ? Math.min(60, Math.floor(fullLife/100)) : 0;
  const maxHp = Math.max(1,Math.round(fullLife * (100 - reservedLifePct) / 100));
  if (asc.beidatsHand) { es += Math.floor(fullLife/5); esRechargeMult += 0.25; }
  if (uniques.has('signal_fire')) physAsExtraFire += 20;
  if (uniques.has('soul_strike')) esRechargeMult += 0.40;
  if (asc.goreSpike && !keystones.has('eo')) critMulti += Math.floor(fullLife/40);
  if (uniques.has('ivory_tower')) es += Math.floor(fullLife*reservedLifePct/100/100)*UNIQUE_EFFECTS.ivoryEsPer100ReservedLife;
  if (harmony) critMulti = 100;
  else if (uniques.has('maligaro') && !keystones.has('eo')) critMulti = 300;
  let maxEs = convertedLife + Math.max(0, Math.round(es * Math.max(0.1, 1 + esPct / 100)));
  const maxMp = manaless ? 0 : Math.max(1, Math.round(mp * Math.max(0.05, 1 + mpPct / 100)));
  if(a(29026)) maxEs+=Math.floor(.2*maxMp);
  if(a(42264)) maxEs+=Math.floor(.35*maxMp*reservedMpPct/100);
  if(has(19732)) maxEs=0;
  if (masteryFlags.has('light_mana_scale')) lightDmgPct += Math.floor(Math.max(0, maxMp) / 12);
  const effectiveMaxMp = manaless ? 0 : Math.max(1, Math.round(maxMp * (1 - reservedMpPct / 100)));
  const maxDarkness = asc.embraceTheDarkness ? Math.round((maxHp+maxEs)*0.35) : 0;
  const surge = asc.forceOfWill && !manaless ? 1 + 0.2*Math.max(0,Math.floor(10-10*runtime.player.mp/effectiveMaxMp)) : 1;
  const arcaneSurgeCastSpd = asc.constantGale ? 15*surge : arcaneSurgeBuffActive ? 15 : 0;
  const arcaneSurgeManaRegen = Math.max(asc.constantGale ? 30*surge : 0,arcaneSurgeBuffActive ? 40 : 0);
  const maxPhysDr = has(24720) ? 60 : MAX_PHYS_DR;
  const jadeDr = asc.jadeHeritage ? bonuses.jade*1.5 : 0;
  const rawElementRes = Object.fromEntries(['fire','cold','light'].map(k=>[k,res+omniSteps+(gear.elemRes || 0)+(gear[k+'Res'] || 0)]));
  if(a(48480)){
    rawElementRes.cold+=rawElementRes.fire/2;
    rawElementRes.light+=rawElementRes.fire/2;
  }
  const fireBonus = (gear.maxFireRes || 0) + (v.maxFireRes || 0);
  const sharedFire = a(32249) ? fireBonus : 0;
  const capElement = (bonus: number) => uniques.has('loreweave') ? 78 : Math.min(90, maxRes + bonus);
  const maxElementRes = {
    fire: capElement(fireBonus),
    cold: capElement(sharedFire + (gear.maxColdRes || 0) + (v.maxColdRes || 0)),
    light: capElement(sharedFire + (gear.maxLightRes || 0) + (v.maxLightRes || 0)),
  };
  const elementRes = Object.fromEntries(Object.entries(rawElementRes).map(([k,value]) =>
    [k, Math.min(maxElementRes[k], value)]));
  if (uniques.has('nebulis')) {
    const bonus = (elem:string) => UNIQUE_EFFECTS.nebulisPerRes*Math.max(0,Math.floor(elementRes[elem]-UNIQUE_EFFECTS.nebulisRes));
    coldDmgPct += bonus('cold');
    lightDmgPct += bonus('light');
  }
  const chaosRes = keystones.has('ci') ? 100 : Math.max(-60, Math.min(maxChaosRes, res + (gear.chaosRes || 0) + (asc.ravenousDoubt ? 25 : 0)));
  if (uniques.has('eternal_damnation')) elemDr += Math.max(0,chaosRes)*UNIQUE_EFFECTS.eternalChaosResShare;
  const maxBlock = uniques.has('svallin') ? 65 : 75;
  const blockChance = Math.min(maxBlock,(gear.block || 0)*(has(39713)?2:1)+(asc.turtleCharm ? 20 : 0));
  const esRechargeDelay = 3 / (1 + Number(keystones.has('wicked_ward')) + Number(uniques.has('soul_strike')) + (gear.esRecharge || 0)/100);
  const manaShare = (a(922)?.3:0)+(keystones.has('mom') ? 0.5 : 0)+(asc.forceOfWill ? 0.2 : 0);
  const evasionDr = asc.sustainablePractices ? Math.min(40,50*eva/(eva+320+(runtime.monsterLevel || 1)*18)) : 0;
  const eoActive = runtime.player.eoTimer > 0 && keystones.has('eo');
  const etReign = (uniques.has('eternity') && runtime.player.eternityBuffs) ? (runtime.player.eternityBuffs.reign || 0) : 0;
  const heraldMoreDmg = (heralds.herald_of_the_hive?.moreDmgPerHerald || 0) * Object.keys(heralds).length / 100;
  const computeTypedDmg = (elemKey, extraPct = 0) => {
    const isElem = elemKey === 'fire' || elemKey === 'cold' || elemKey === 'light';
    let d = Math.max(0, Math.round(dmg * Math.max(0.05, 1 + (dmgPct + extraPct) / 100)));
    if (effFrenzy > 0) d = Math.round(d * (1 + effFrenzy * frenzyDamage / 100));
    if (etReign > 0) d = Math.round(d * (1 + etReign * 0.10));
    if (keystones.has('glass_cannon')) d = Math.round(d * (1+0.38*keystoneEffect));
    if (keystones.has('trinity') && runtime.player.trinityTimer > 0) d = Math.round(d * (1+0.32*keystoneEffect));
    if (isElem && seqMoreElem > 0) d = Math.round(d * (1 + seqMoreElem / 100));
    if (elemKey === 'phys' && seqMorePhys > 0) d = Math.round(d * (1 + seqMorePhys / 100));
    if (momentumStacks > 0) d = Math.round(d * (1 + momentumStacks * 0.04));
    if (shrineMoreDmg > 0) d = Math.round(d * (1 + shrineMoreDmg));
    if (heraldMoreDmg > 0) d = Math.round(d * (1 + heraldMoreDmg));
    return d;
  };
  const finalDmg = computeTypedDmg('global', 0);
  const dmgByElem = {
    phys:  computeTypedDmg('phys',  physDmgPct),
    fire:  computeTypedDmg('fire',  fireDmgPct),
    cold:  computeTypedDmg('cold',  coldDmgPct),
    light: computeTypedDmg('light', lightDmgPct),
    chaos: computeTypedDmg('chaos', chaosDmgPct)
  };
  const chillImmune = uniques.has('dream_fragments');
  const chilled = !slowImmune && !chillImmune && !purityImmune && !shrineImpenetrable && !keystones.has('unwavering') && !masteryFlags.has('prot_immune_slow')
    && runtime.hazards?.some(h=>h.type==='chill' && Math.hypot(runtime.player.x-h.x,runtime.player.y-h.y)<h.r);
  const actionOnlySpeed = bonuses.tailwind + (bonuses.haste ? 35 : 0)
    + (activeShrines.shrine_accel?.t > 0 ? Math.round(50*shrineEffectMult) : 0) + (shrineEcho ? Math.round(45*shrineEffectMult) : 0);
  const finalCrit = shrineDiamond ? 100 : (keystones.has('rt') ? 0 : Math.max(0, Math.min(98, Number(crit.toFixed(1)))));
  const cdrMult = Math.max(0.25, 1 + cdr / 100);
  const spdMult = Math.max(0.25, 1 + atkSpd / 100);
  spellCritPct += gear.spellCritPct || 0;
  ailments.dotMultiplier += dotMulti;
  if (uniques.has('haemo')) ailments.bleedDamage += 25;
  if (uniques.has('legacy_fury')) ailments.scorchEffectMod += 35;
  if (masteryFlags.has('light_max_shock')) ailments.shockEffectMod += 15;
  if (asc.overwhelmingToxicity) ailments.fasterPoison += 35;
  if (masteryFlags.has('chaos_more_14')) ailments.poisonChance += 100;
  ailments.allDamageCanChill ||= !!asc.shaperOfWinter || uniques.has('asenaths');
  if (asc.shaperOfStorms) ailments.shockChance += 100;
  ailments.allDamageCanShock ||= !!asc.shaperOfStorms;
  ailments.allDamageCanPoison ||= uniques.has('volkuur');
  return {
    tree, transferred, ...ailments, elementalCanShock:uniques.has('yoke'),
    physCanShock:uniques.has('starforge'), crimsonDance:keystones.has('crimson_dance'),
    perfectAgony:keystones.has('perfect_agony'), elementalOverload:keystones.has('eo'),
    asc, keystoneEffect, maxDarkness, maxChaosRes, chaosRes, maxPhysDr, jadeDr, blockChance, manaShare, evasionDr,
    physicalExplosion:uniques.has('asenaths') ? state.equipped.gloves?.stats?.explodePct || 0 : 0,
    deathWalk:uniques.has('bubonic_trail') ? state.equipped.boots?.stats?.explodePct || 0 : 0,
    ...curses, curseLimit:Math.max(1,1+Math.floor(curses.extraCurses)),
    chillImmune, curseTakenEffect,
    critChanceMult:uniques.has('marylene') ? UNIQUE_EFFECTS.maryleneCritMult : 1,
    ringOfBlades:jewels.ringOfBlades,
    gear, weapon, globalCritPct, attackCritPct, dual, oblitCount, omni, omniMore, powerCrit, maxBlock, attackIncrease, adrenaline,
    meleeCritMulti:uniques.has('abyssus') ? state.equipped.helm?.stats?.critMulti || 0 : 0,
    squireActive:uniques.has('squire') && state.equipped.weapon?.handedness === '1h' && !state.equipped.weapon.bricked,
    elementRes, rawElementRes, maxElementRes,
    mpRegenMult:recovery*((gear.manaRegenRate || 0)/100 + (asc.harmonyWithin ? 1.25 : 1) + arcaneSurgeManaRegen/100),
    str, dex, int, accuracy,
    attackCrit:(gear.attackCrit || 0)+accuracy/100,
    frenzyDamage, frenzySpeed, attackSpeedBonus:(warlord ? 10 : 0)+bonuses.rush+(gear.attackSpeed || 0),
    ...proxies, alliedAuras, heralds, ...heraldFlat, heraldMoreDmg,
    maxSacredWispsBonus:gear.maxSacredWispsBonus || 0, summonedSacredWispsBonus:gear.summonedSacredWispsBonus || 0,
    actionOnlySpeed,
    actionSpeed: (1+actionOnlySpeed/100)*(chilled ? 0.65 : 1),
    castSpeedBonus:(bonuses.haste ? 35 : bonuses.cast)+(gear.castSpeed || 0),
    fullLife, season:bonuses.season, lifeRecovery:recovery*(asc.graspingWounds ? 1.2 : 1)*(1+(gear.lifeRecoveryRate||0)/100),
    spellIncrease:rathpith*2+voidbatCount*effPower*25+(gear.spellDamage || 0)+bonuses.spell + (asc.beidatsGaze ? Math.floor(fullLife/40) : 0),
    spellCritBaseBonus:rathpith/10+(gear.spellCrit || 0)+(asc.sunderTheFlesh ? Math.max(0,15-cls.crit)*(1+powerCrit*0.5) : 0),
    maxHp, maxEs, startingEs:machination ? 0 : maxEs, noEsRegen:machination, maxMp, effectiveMaxMp, reservedMpPct, reservedLifePct, auraCosts, freeAura, physDr: Math.min(maxPhysDr, physDr), elemDr: Math.min(75, elemDr),
    baseHp: Math.round(hp), baseEs: Math.round(es), baseMp: Math.round(mp), hpPct, esPct, mpPct,
    maxEnd, maxFrenzy, maxPower, effEnd, effFrenzy, effPower, brutal, absorption, affliction, enduranceDr, chargeDurPct,
    endOnHit, endOnKill, frenzyOnKill, frenzyOnHit, frenzyOnShatter, powerOnCrit, powerOnKill,
    pridePct, prideRadius: pridePct ? AURAS.pride.range * (1 + aoe / 100) : 0,
    esRechargeDelay, esRechargeMult:esRechargeMult*recovery, skillsCostEs:uniques.has('whispers_of_infinity'), skillCostMult:(a(29026) ? .7 : 1)*(1+(gear.skillCost||0)/100), manaless,
    purityImmune, activeAuras, auraEffMult, auraEffPct, grantedAuraId, grantedAuraLvl, effectiveAuraLevels,
    physAsExtraFire, lifeRegenPct, moreDot, skillDurationPct, moreSpellDmg, spellCritPct,
    activeShrines, shrineEffectMult, shrineProjSpeedMult, shrineMoreDmg, shrineKnockback, shrineDiamond, shrineEcho,
    shrineMassiveScale, shrineReplenishPct, shrineImpenetrable, shrineExtraChaosPct, shrineGloom, shrineInvuln,
    maxRes, rawMaxRes, rawRes: Math.round(res), elemWeakPenalty, sulphurGround,
    seqPhysExtra, seqMoreElem, seqElemPen, seqMoreDot, seqArcaneSurge, seqNonChaosAsChaos, seqMorePhys, seqDoubleDmg,
    seqCull12, seqMeleeAoeDmg, seqSpellLvl, seqAttackLvl, seqProjLongRange, seqProjPierce, seqProjSpd, seqSniperFocus,
    seqEsRegenPct: seqLifeEsRegen, seqRecoupPct, seqFortress, seqFreezeImmune,
    dmg:finalDmg, rawFlatDmg:dmg, classCrit:cls.crit, classDamage, eoActive, momentumStacks, dmgByElem, dmgPct, physDmgPct, elemDmgPct, fireDmgPct, coldDmgPct, lightDmgPct, chaosDmgPct,
    rage, elusiveEffect, arcaneSurgeCastSpd, arcaneSurgeManaRegen, infusionActive, fortifyStacks, combatRushActive, lifetapActive,
    conv: {
      physToFire: convPhysToFire, physToCold: convPhysToCold, physToLight: convPhysToLight,
      lightToCold: convLightToCold, lightToFire: convLightToFire, coldToFire: convColdToFire, elemToChaos: convElemToChaos
    },
    secondaryCrit:Math.max(0,crit-cls.crit*(1+powerCrit*.5))+(gear.baseCrit||0),
    crit:finalCrit, critMulti, speed:a(5819)||a(23225)?Math.max(cls.speed,speed):speed, atkSpd, spdMult, leech, extraProj, projChain, projFork, explodePct, resEff,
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

export function computeSkillCastParams(skillId, st, rawSupps?: string[], skLvl = 1, preview?: GemItem) {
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
  let moreSpdMult = 1;
  let suppDurMult = 1;
  let aoeAddPct = skillId==='whirlwind' ? 15*(st.gear?.strikeRange || 0) : 0;
  let aoeMoreMult = 1;
  let manaCostMult = 1;
  let costsLife = false;
  let cdMult = 1;
  let extraCdrPct = 0;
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
    manaCostMult *= supportCostMultiplier(g,st);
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
  // Greater Spell Echo needs no gem, but only repeats what Spell Echo could.
  if (isSpell && st.uniques?.has('pledge_hands') && !defs.some(g=>g.totemKind) && isSupportCompatible(sk,'spell_echo',[...list,'spell_echo'])) {
    repeatCount++;
    moreSpdMult *= UNIQUE_EFFECTS.echoSpeed;
  }
  if (medium?.mediumId === 'still_attack') bonusSpdPct += medium.stillAtkSpeed;
  const tree=st.tree;
  if(tree){
    const {has,a,m,v}=tree;
    if(isAttack && tree.weapon==='wand') bonusSpdPct+=v.wandSpeed||0;
    if(isSpell && m('spell_0') && !supps.some(id=>['coc','cwc','spell_totem'].includes(id))) bonusSpdPct+=16;
    if(isAttack && has(13019)){ costsLife=true; moreSpdMult*=1.3; }
    if(isAttack && tree.dual && a(52575)) moreSpdMult*=1.25;
    if(isAttack && tree.dual && has(25456) && remaining('block')>1) moreSpdMult*=1.2;
    if(isAttack && a(57560) && st.rage>25) moreSpdMult*=1.25;
    if(isSpell && a(13851)&&remaining('castBurst')) moreSpdMult*=1.5;
    if(isMovement) extraCdrPct+=v.dashRecovery||0;
    if(has(57839)&&tree.one) aoeMoreMult*=1.2;
    if(sk.tags.includes('Melee')){
      aoeAddPct+=v.meleeArea||0;
      if(a(62595)) aoeMoreMult*=1+.08*st.effEnd;
    }
    if(sk.tags.includes('Slam')) aoeAddPct+=(v.slamArea||0)+(m('physical_new0')&&remaining('moved')>3?25:0);
    if(isSpell) aoeAddPct+=v.spellArea||0;
    if(defs.some(g=>g.totemKind)) aoeAddPct+=v.totemArea||0;
    if(sk.tags.includes('Hex')&&m('curse_3')) aoeAddPct+=35;
    if(sk.tags.includes('Channelling')){
      if(!st.skillsCostEs && m('channel_0')) manaCostMult*=.75;
      if(m('channel_2')) aoeAddPct+=25;
    }
    if (!st.skillsCostEs) manaCostMult*=Math.max(0,1-(v.costReduction||0)/100);
  }
  const incSpdPct = (st.atkSpd || 0) + bonusSpdPct;
  if (medium?.mediumId === 'wind_rhythm') {
    extraCdrPct += Math.max(0, incSpdPct) * medium.castSpeedToCdr;
  }
  const brand = sk.type==='brand';
  const baseSpeed = incSpdPct - (brand ? st.actionOnlySpeed||0 : 0);
  // Player stats already include local weapon modifiers in baseAps.
  const weaponRate = isAttack ? st.weapon?.baseAps || 1 : 1;
  const globalSpeed = (1 + baseSpeed / 100) * (brand ? st.actionSpeed||1 : 1) * moreSpdMult * (isAttack && st.dual ? 1.1 : 1);
  const effSpdMult = Math.max(0.25, globalSpeed * weaponRate);
  const durationBonus = sk.type==='hex' ? (st.curseDurationPct || 0)+(supps.includes('hexpass') ? 10 : 0)
    : brand ? st.brandDurationPct || 0 : 0;
  const durMult = Math.max(0.2, (1+((st.skillDurationPct || 0)+durationBonus)/100)*suppDurMult);
  const aoeMult = sk.type==='hex' ? Math.sqrt(Math.max(0.25,1+((st.aoe || 0)+aoeAddPct)/100))*aoeMoreMult
    : sk.bv || sk.tags.includes('Hex') ? Math.sqrt(Math.max(0.25, 1 + (st.aoe || 0) / 100)) * (1 + aoeAddPct / 100) * aoeMoreMult
    : Math.max(0.45, (1 + (st.aoe || 0) / 100 + aoeAddPct / 100) * aoeMoreMult);
  const recall = skillId === 'brand_recall';
  const baseMana = skillId==='soul_vortex' ? sk.mana*(1+.2*(runtime.player.soulCharges||0)) : sk.mana;
  const cost = supportCost(baseMana,st,manaCostMult,defs.find(g=>g.archmage)?.archmage,sk.lifeCostPct);
  if (sk.type==='rf') cost.manaCost = 0;
  if (skillId==='flame_dash') extraCdrPct += skLvl-1;
  const natureCdr = st.asc?.sacredFlow && (sk.cls==='templar' || ['fire','cold','light'].includes(sk.elem)) ? 0.2 : 0;
  const totalCdrMult = Math.max(0.25, (st.cdrMult || 1) + natureCdr + extraCdrPct / 100 + (isMovement && st.combatRushActive ? 0.20 : 0));

  let stepCd: number;
  let effectiveCd: number;
  const totem = defs.find(g => g.totemKind);
  if (recall) {
    const recovery = 3*(skLvl-1);
    effectiveCd = stepCd = 4 / (totalCdrMult + (recovery + (st.brandRecallCdrPct || 0))/100);
  } else if (totem) {
    const placement = totem.totemPlacementTime / ((1+(st.totemPlacementSpeedPct || 0)/100)*(st.actionSpeed || 1));
    effectiveCd = stepCd = Math.max(placement,(sk.cooldown || 0)/totalCdrMult);
  } else if (isMovement && isAttack) {
    stepCd = (sk.castTimeSec ?? (1 / weaponRate + .25)) / Math.max(.25, globalSpeed);
    effectiveCd = stepCd * (1 + repeatCount);
  } else if (skillId==='frostblink') {
    stepCd = effectiveCd = sk.castTimeSec / effSpdMult;
  } else if (sk.cooldownSec) {
    stepCd = sk.castTimeSec*cdMult/effSpdMult;
    effectiveCd = Math.max(stepCd,sk.cooldownSec*cdMult/totalCdrMult);
  } else if (sk.type.startsWith('dash_') || sk.type==='phase_run' || sk.type==='rf') {
    effectiveCd = sk.cd*cdMult/totalCdrMult;
    stepCd = skillId==='flame_dash' ? sk.castTimeSec/effSpdMult : isMovement && extraCharges ? .18 : effectiveCd;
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
export const WINTER_ORB_BASE_MAX_STAGES = 8;

export function winterOrbMaxStages(st?: { tree?: { has?: (id: number) => boolean } }): number {
  return WINTER_ORB_BASE_MAX_STAGES + (st?.tree?.has?.(1006) ? 3 : 0);
}

export function computeWinterOrbFireRate(stages: number, incCastSpdPct: number, channeling=false, maxStages = WINTER_ORB_BASE_MAX_STAGES): number {
  const s = Math.min(maxStages, Math.floor(stages || 0));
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
  if (sk?.isSecondary) return st.secondaryCrit ?? st.gear?.baseCrit ?? 0;
  if (st.shrineDiamond || st.keystones?.has('rt')) return st.crit;
  const attack = sk?.kind === 'attack' || sk?.tags?.includes('Attack');
  const base = attack ? st.weapon?.baseCrit : st.asc?.sunderTheFlesh ? null : sk?.baseCrit;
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
  p.hinderT = 0;
  p.strongboxIgniteT = 0;
  p.strongboxCurse = null;
  p.rfActive = false;
  p.rfTick = 0;
  p.siphonBuffT = 0;
  p.traumaStacks = 0;
  p.traumaTimer = 0;
  p.lastElem = null;
  p.trinityTimer = 0;
  p.windBurstT = 0;
  p.momentumStacks = 0;
  p.momentumTimer = 0;
  p.phaseDashT = p.phaseRunT = p.phaseMeleeT = p.phaseSecondary = p.phaseSpeed = p.phaseMore = p.cycloneT = 0;
  p.unleashSeals = 3;
  p.unleashCd = 0;
  p.soulCharges = 0;
  p.soulChargeT = 0;
  p.soulHarvStacks = 0;
  p.soulHarvT = 0;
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
  runtime.storm = runtime.crawler = undefined;
  runtime.activeShrines = {};
  runtime.pendingEchoCasts = [];
  runtime.pendingBarrageShots = [];
  runtime.phantasms = [];
  p.freezeT = p.stunT = 0;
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

export function withArea<T extends Record<string, any>>(st: T, pct = 0): T {
  return pct ? { ...st, aoe:(st.aoe || 0)+pct } : st;
}

export function spellsDisabled(st) {
  return !!st.uniques?.has('gruthkul_pelt');
}

// Kaom's Roots: no slow, chill or freeze can lower action speed.
export function keepsActionSpeed(st) {
  return !!st.uniques?.has('kaoms_roots');
}

export function avoidsSlow(st) {
  return !!(
    keepsActionSpeed(st) ||
    st.chillImmune ||
    st.masteryFlags?.has('prot_immune_slow') ||
    st.keystones?.has('unwavering') ||
    (st.gear?.avoidSlow && Math.random() * 100 < st.gear.avoidSlow)
  );
}
