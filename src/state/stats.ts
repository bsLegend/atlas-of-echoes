import { linkedMedium } from './mediums';
import { ascendancyStats } from '../engine/ascendancyEffects';
import { ascendancyFlags } from '../engine/ascendancy';
import { ATLAS_NODE_MAP } from '../data/atlasTree';

import { CLASSES } from '../data/classes';

import { PASSIVE_NODES, getMasteryEffect } from '../data/passiveTree';

import { HH_MOD_STATS } from '../data/rareMods';

import { AURAS, SKILLS } from '../data/skills';

import { ELEM_LIST } from '../data/statsMeta';

import { SUPPORT_GEMS, getCompatibleSupports, getSupportDefs } from '../data/supports';

import { EQUIP_SLOTS, createEmptyEternityBuffs, getMagebloodSummary } from '../data/uniques';

import { getPetBonuses } from '../engine/pactspirits';

import { normalizeItem } from './items';

import { getActiveAtlasNodes } from './save';

import { runtime, state } from './store';



export function getEffectiveAuraRes(au, resEff = 0) {
  return Math.max(5, Math.round(au.res / (1 + Math.max(0, resEff) / 100)));
}

export function getPlayerStats(): Record<string, any> {
  const asc = ascendancyFlags();
  const cls = CLASSES[state.classId], lvl = state.level;
  let hp = cls.hp + (lvl-1)*24, mp = cls.mp + (lvl-1)*7, es = 0;
  let dmg = cls.dmg + (lvl-1)*4.2, crit = cls.crit, critMulti = 175, speed = cls.speed, atkSpd = 0;
  let leech = 1, dmgPct = 0, physDmgPct = 0, fireDmgPct = 0, coldDmgPct = 0, lightDmgPct = 0, chaosDmgPct = 0;
  let convPhysToFire = 0, convPhysToCold = 0, convPhysToLight = 0, convLightToCold = 0, convLightToFire = 0, convColdToFire = 0, convElemToChaos = 0;
  let hpPct = 0, esPct = 0, mpPct = 0, extraProj = 0, aoe = 0, res = 15, armor = 20, eva = 20;
  let cdr = 0, iiq = 0, iir = 0, skillLvl = 0, manaCost = 0, dodge = 0;
  let reservedMpPct = 0, physDr = 0, esRechargeMult = 1, purityImmune = false;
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
  const keystones = new Set(), uniques = new Set(), activeAuras = new Set<string>(), masteryFlags = new Set();

  const ailments = {
    igniteChance:0, shockChance:0, freezeChance:0, scorchChance:0, brittleChance:0, sapChance:0, bleedChance:0, poisonChance:0,
    nonDamagingAilmentEffect:0, shockEffectMod:0, chillEffectMod:0, scorchEffectMod:0, brittleEffectMod:0, sapEffectMod:0,
    ailmentDuration:0, freezeDuration:0, igniteDuration:0, bleedDuration:0, poisonDuration:0,
    ailmentDamage:0, dotDamage:0, bleedDamage:0, dotMultiplier:0, fireDotMulti:0, physDotMulti:0, chaosDotMulti:0,
    fasterAilments:0, fasterIgnite:0, fasterBleed:0, fasterPoison:0,
    allDamageCanIgnite:false, allDamageCanShock:false, allDamageCanChill:false, allDamageCanPoison:false
  };
  function addAilments(x) {
    for (const key in ailments) if (x[key]) ailments[key] = typeof ailments[key]==='boolean' ? true : ailments[key]+x[key];
  }
  const addItemStatMap = (x, implicit = false) => {
    if (asc.wisdomOfTheMaji) x = Object.fromEntries(Object.entries(x).map(([key,v]) =>
      [key, typeof v === 'number' && (implicit || /^(fire|cold|light|elem|res$|maxRes)/.test(key)) ? v*1.25 : v]));
    if (!x) return;
    addAilments(x);
    hp+=x.hp||0; mp+=x.mp||0; es+=x.es||0; dmg+=x.dmg||0; crit+=x.crit||0; critMulti+=x.critMulti||0;
    speed+=x.speed||0; atkSpd+=x.atkSpd||0; leech+=x.leech||0; dmgPct+=x.dmgPct||0; hpPct+=x.hpPct||0;
    physDmgPct+=x.physDmgPct||0; fireDmgPct+=x.fireDmgPct||0; coldDmgPct+=x.coldDmgPct||0; lightDmgPct+=x.lightDmgPct||0; chaosDmgPct+=x.chaosDmgPct||0;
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
    addItemStatMap(it.stats || {});
    if (s === 'chest' && asc.crimsonPower) hp += it.stats?.es || 0;
    if (s === 'chest' && asc.stoneSkin) armor += (it.stats?.armor || 0)*0.5;
    if (Array.isArray(it.implicits) && it.implicits.length) {
      const impStats: Record<string, any> = {};
      it.implicits.forEach(imp => {
        if (imp && imp.stat && typeof imp.val === 'number') {
          impStats[imp.stat] = (impStats[imp.stat] || 0) + imp.val;
        }
      });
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
      hp+=mb.hp||0; mp+=mb.mp||0; es+=mb.es||0; crit+=mb.crit||0; critMulti+=mb.critMulti||0;
      speed+=mb.speed||0; atkSpd+=mb.atkSpd||0; dmgPct+=mb.dmgPct||0; res+=mb.res||0;
      physDmgPct+=mb.physDmgPct||0; fireDmgPct+=mb.fireDmgPct||0; coldDmgPct+=mb.coldDmgPct||0; lightDmgPct+=mb.lightDmgPct||0; chaosDmgPct+=mb.chaosDmgPct||0;
      convPhysToFire+=mb.convPhysToFire||0; convPhysToCold+=mb.convPhysToCold||0; convPhysToLight+=mb.convPhysToLight||0;
      convLightToCold+=mb.convLightToCold||0; convLightToFire+=mb.convLightToFire||0; convColdToFire+=mb.convColdToFire||0; convElemToChaos+=mb.convElemToChaos||0;
      armor+=mb.armor||0; eva+=mb.eva||0; armorPct+=mb.armorPct||0; evaPct+=mb.evaPct||0;
      dodge+=mb.dodge||0; physDr+=mb.physDr||0; iir+=mb.iir||0; iiq+=mb.iiq||0;
      maxRes+=mb.maxRes||0;
      if (mb.sulphurGround) sulphurGround = true;
    }
  });

  const applyPassiveStats = (x) => {
    if (!x) return;
    addAilments(x);
    hp+=x.hp||0; mp+=x.mp||0; es+=x.es||0; dmg+=x.dmg||0; dmgPct+=x.dmgPct||0; hpPct+=x.hpPct||0; esPct+=x.esPct||0;
    physDmgPct+=x.physDmgPct||0; fireDmgPct+=x.fireDmgPct||0; coldDmgPct+=x.coldDmgPct||0; lightDmgPct+=x.lightDmgPct||0; chaosDmgPct+=x.chaosDmgPct||0;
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

  const allocSet = new Set(state.allocatedNodes || []);
  state.allocatedNodes.forEach(nid => {
    const n = PASSIVE_NODES[nid]; if (!n || n.type === 'mastery' || !n.stats) return;
    const enhanced = asc.entwinedRealities && (n.type === 'notable' || n.type === 'keystone');
    applyPassiveStats(enhanced ? Object.fromEntries(Object.entries(n.stats)
      .map(([k,v])=>[k,typeof v === 'number' ? v*1.15 : v])) : n.stats);
    if (n.type === 'minor') {
      if (asc.hulkingForm) applyPassiveStats(Object.fromEntries(Object.entries(n.stats)
        .filter(([,v])=>typeof v === 'number').map(([key,v])=>[key,Number(v)*0.5])));
      if (asc.travellersWisdom) { dmgPct += 2; evaPct += 2; }
    }
  });
  Object.entries(state.allocatedMasteries || {}).forEach(([nidStr, effId]) => {
    const nid = Number(nidStr);
    const n = Number.isInteger(nid) ? PASSIVE_NODES[nid] : null;
    if (!n || n.type !== 'mastery' || !allocSet.has(nid)) return;
    const eff = getMasteryEffect(n.masteryCat, effId);
    if (eff && eff.stats) applyPassiveStats(eff.stats);
  });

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
  const frenzyDamage = asc.thrillingChase ? 9 : asc.avidity ? 6 : 4;
  const keystoneEffect = asc.entwinedRealities ? 1.15 : 1;
  if (keystones.has('sovereign')) resEff += 28*keystoneEffect;
  if (keystones.has('blood_magic')) { hpPct += 25*keystoneEffect; lifeOnKill += 15*keystoneEffect; }
  if (keystones.has('eldritch_battery')) es += 60*keystoneEffect;
  if (keystones.has('wicked_ward')) { es += 80*keystoneEffect; esRechargeMult += 0.35*keystoneEffect; }
  if (keystones.has('zealots_oath')) es += 100*keystoneEffect;
  if (keystones.has('glass_cannon')) { critMulti += 25*keystoneEffect; hpPct -= 20*keystoneEffect; }
  if (keystones.has('iron_will')) armor += 100*keystoneEffect;

  // Lone Walker's Boots: Granted Aura (0% Reservation, deduplicated) + Reservation/Aura-count Aura Effect
  const equippedBoots = state.equipped?.boots;
  const validBoots = (equippedBoots && !equippedBoots.bricked) ? equippedBoots : null;
  if (validBoots && validBoots.fx === 'lone_walkers_boots') normalizeItem(validBoots);
  const grantedAuraId: string | null = (validBoots && validBoots.grantedAuraId && AURAS[validBoots.grantedAuraId]) ? validBoots.grantedAuraId : null;
  const grantedAuraLvl: number = grantedAuraId ? (validBoots.grantedAuraLvl || 20) : 0;
  const loneWalkerBoots = (validBoots && validBoots.fx === 'lone_walkers_boots') ? validBoots : null;

  const effectiveAuraLevels: Record<string, number> = {};
  (state.activeAuras || []).forEach(aid => {
    const au = AURAS[aid]; if (!au) return;
    activeAuras.add(aid);
    const pLvl = (state.unlockedAuras && state.unlockedAuras[aid]) || 1;
    if (aid === grantedAuraId) {
      effectiveAuraLevels[aid] = Math.max(pLvl, grantedAuraLvl);
    } else {
      reservedMpPct += getEffectiveAuraRes(au, resEff);
      effectiveAuraLevels[aid] = pLvl;
    }
  });
  if (grantedAuraId && !activeAuras.has(grantedAuraId)) {
    activeAuras.add(grantedAuraId);
    effectiveAuraLevels[grantedAuraId] = grantedAuraLvl;
  }
  reservedMpPct = Math.min(90, reservedMpPct);

  let auraEffPct = seqAuraEffPct;
  if (loneWalkerBoots) {
    auraEffPct += Math.floor(reservedMpPct / 3);
    if (activeAuras.size >= 4) auraEffPct += (loneWalkerBoots.stats?.auraEffAt4Auras || 22);
  }
  const auraEffMult = (keystones.has('sovereign') ? 1+0.15*keystoneEffect : 1.0) * (masteryFlags.has('res_aura_eff_15') ? 1.15 : 1.0) * (1 + auraEffPct / 100);

  // Passive Buffs / Auras (Mana Reservation scaled by Reservation Efficiency)
  activeAuras.forEach(aid => {
    const au = AURAS[aid]; if (!au) return;
    const lvl = effectiveAuraLevels[aid] || 1;
    const sc = (1 + (lvl - 1) * 0.10) * auraEffMult;
    const x = au.stats || {};
    if (x.armor) armor += Math.round(x.armor * sc);
    if (x.eva) eva += Math.round(x.eva * sc);
    if (x.es) es += Math.round(x.es * sc);
    if (x.dmg) dmg += Math.round(x.dmg * sc);
    if (x.dmgPct) dmgPct += Math.round(x.dmgPct * sc);
    if (x.physDmgPct) physDmgPct += Math.round(x.physDmgPct * sc);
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
      physDmgPct += hm.physDmgPct || 0; fireDmgPct += hm.fireDmgPct || 0; coldDmgPct += hm.coldDmgPct || 0; lightDmgPct += hm.lightDmgPct || 0; chaosDmgPct += hm.chaosDmgPct || 0;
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
  const activeShrines = runtime.activeShrines || {};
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
  const momentumStacks = ((runtime.player.momentumTimer || 0) > 0 && (runtime.player.momentumStacks || 0) > 0) ? runtime.player.momentumStacks : 0;
  if (momentumStacks > 0) speed += Math.round(speed * momentumStacks * 0.06);
  const rage = Math.max(0, Math.min(50, Math.floor(runtime.player.rage || 0)));
  if (asc.druidicChampion && rage >= 30) aoe += 25;
  if (rage > 0) atkSpd += Math.round(rage * 0.5);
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
  if (infusionActive) { physDr += 10; elemDr += 10; }
  const fortifyStacks = (runtime.player.fortifyT || 0) > 0 ? Math.min(20, Math.max(0, Math.floor(runtime.player.fortifyStacks || 0))) : 0;
  const combatRushActive = (runtime.player.combatRushT || 0) > 0;
  if (combatRushActive) speed += Math.round((cls.speed || 240) * 0.10);
  const lifetapActive = (runtime.player.lifetapT || 0) > 0;
  if (runtime.player.soulCharges > 0) dmgPct += runtime.player.soulCharges * 10;
  if (runtime.player.soulHarvStacks > 0) { dmgPct += runtime.player.soulHarvStacks * 5; atkSpd += runtime.player.soulHarvStacks * 3; }
  if (runtime.player.consecratedActive) dmgPct += 20;
  if (keystones.has('sanctuary')) { res += 12*keystoneEffect; hpRegen += 14*keystoneEffect; physDr += 6*keystoneEffect; }
  if (uniques.has('cloak_defiance')) keystones.add('mom');
  if (uniques.has('brass_dome')) maxRes += 5;
  if (uniques.has('loreweave')) maxRes += 3;
  if (!uniques.has('kaoms_roots') && !masteryFlags.has('prot_immune_slow') && !shrineImpenetrable && (runtime.player.hinderT || 0) > 0) { speed = Math.round(speed * (asc.runningAssault && runtime.player.swingT>0 ? 0.85 : 0.70)); }
  if (uniques.has('quill')) dmgPct -= 25;
  if (uniques.has('maligaro')) critMulti = 300;
  if (keystones.has('eo')) critMulti = 100;
  if (armorPct > 0) armor = Math.round(armor * (1 + armorPct / 100));
  if (evaPct > 0) eva = Math.round(eva * (1 + evaPct / 100));
  if (keystones.has('iron_reflexes')) { armor += eva; eva = 0; }
  if (keystones.has('acrobatics')) { armor *= 0.7; es *= 0.7; }
  if (keystones.has('iron_will')) dmgPct += Math.floor(armor / 18)*keystoneEffect;
  if (masteryFlags.has('res_dmg_per_aura')) dmgPct += activeAuras.size * 10;
  if (masteryFlags.has('fire_res_regen')) hpRegen += Math.floor(Math.max(0, res) / 2);
  if (masteryFlags.has('light_mana_scale')) lightDmgPct += Math.floor(Math.max(0, mp) / 12);
  if (masteryFlags.has('es_full_dr') && runtime.player.maxEs > 0 && runtime.player.es >= runtime.player.maxEs * 0.5) physDr += 10;

  // Pactspirit Standard Pet Bonuses (IIQ, IIR, Speed)
  const pb = typeof getPetBonuses === 'function' ? getPetBonuses() : {};
  iiq += pb.iiq || 0;
  iir += pb.iir || 0;
  speed += pb.speed || 0;

  // Map Elemental Weakness
  const elemWeakPenalty = (runtime.mode === 'map' && runtime.mapStats?.elemWeak) ? runtime.mapStats.elemWeak : 0;
  if (elemWeakPenalty) res -= elemWeakPenalty;

  // PoE Charges: Endurance (4% Phys & Elem DR), Frenzy (4% Speed & 4% More Dmg), Power (50% Inc Crit) + Ralakesh's Impatience
  const ch = runtime.player.charges || { end:0, frenzy:0, power:0 };
  const hasRalakesh = uniques.has('ralakesh');
  const effEnd = hasRalakesh ? maxEnd : Math.min(maxEnd, ch.end || 0);
  const effFrenzy = hasRalakesh ? maxFrenzy : Math.min(maxFrenzy, ch.frenzy || 0);
  const effPower = hasRalakesh ? maxPower : Math.min(maxPower, ch.power || 0);
  if (effEnd > 0) { physDr += effEnd * 4; elemDr += effEnd * 4; }
  if (effFrenzy > 0) { atkSpd += effFrenzy * frenzySpeed; }
  if (effPower > 0) { crit = crit * (1 + effPower * 0.50); }
  if (masteryFlags.has('chg_dmg_per_charge')) dmgPct += (effEnd + effFrenzy + effPower) * 6;

  if (seqAoeSpeed > 0) { aoe += seqAoeSpeed; speed += Math.round(seqAoeSpeed * 1.4); }
  if (seqMoreDot > 0) moreDot += seqMoreDot;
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
  dodge = Math.max(0, dodge);
  leech = Math.max(0, leech);
  crit = Math.max(0, crit);
  critMulti = Math.max(100, critMulti);
  extraProj = Math.max(0, Math.round(extraProj));
  projChain = Math.max(0, Math.round(projChain));
  aoe = Math.max(-50, aoe);
  hp = Math.max(1, hp);
  mp = Math.max(1, mp);
  es = Math.max(0, es);
  speed = Math.max(Math.round(cls.speed * (asc.relentlessPursuit ? 1 : 0.35)), bonuses.move ? Math.round(speed) : speed);
  maxRes = Math.min(90, Math.max(20, maxRes));
  const fullLife = keystones.has('ci') ? 1 : Math.max(1, Math.round(hp * Math.max(0.05, 1 + hpPct / 100) * (asc.mysteriousLineage ? 1.15 : 1)));
  const maxHp = Math.max(1,Math.round(fullLife*(asc.beidatsGaze ? 0.5 : asc.beidatsHand ? 0.75 : 1)));
  if (asc.beidatsHand) { es += Math.floor(fullLife/5); esRechargeMult += 0.25; }
  if (asc.goreSpike && !keystones.has('eo')) critMulti += Math.floor(fullLife/40);
  const maxEs = Math.max(0, Math.round(es * Math.max(0, 1 + esPct / 100)));
  const maxMp = Math.max(1, Math.round(mp * Math.max(0.05, 1 + mpPct / 100)));
  const effectiveMaxMp = Math.max(1, Math.round(maxMp * (1 - reservedMpPct / 100)));
  const maxDarkness = asc.embraceTheDarkness ? Math.round((maxHp+maxEs)*0.35) : 0;
  const surge = asc.forceOfWill ? 1 + 0.2*Math.max(0,Math.floor(10-10*runtime.player.mp/effectiveMaxMp)) : 1;
  const arcaneSurgeCastSpd = asc.constantGale ? 15*surge : arcaneSurgeBuffActive ? 15 : 0;
  const arcaneSurgeManaRegen = Math.max(asc.constantGale ? 30*surge : 0,arcaneSurgeBuffActive ? 40 : 0);
  const maxPhysDr = asc.stoneSkin ? 77 : 75;
  const jadeDr = asc.jadeHeritage ? bonuses.jade*1.5 : 0;
  const maxChaosRes = Math.min(90,maxRes+(asc.ravenousDoubt ? 5 : 0));
  const chaosRes = Math.max(-60,Math.min(maxChaosRes,res+(asc.ravenousDoubt ? 25 : 0)));
  const blockChance = Math.min(75,(asc.turtleCharm ? 20 : 0)+(uniques.has('svallin') ? 25 : 0));
  const manaShare = (keystones.has('mom') ? 0.3 : 0)+(asc.forceOfWill ? 0.2 : 0);
  const evasionDr = asc.sustainablePractices ? Math.min(40,50*eva/(eva+320+(runtime.monsterLevel || 1)*18)) : 0;
  const eoActive = runtime.player.eoTimer > 0 && keystones.has('eo');
  const etReign = (uniques.has('eternity') && runtime.player.eternityBuffs) ? (runtime.player.eternityBuffs.reign || 0) : 0;
  const computeTypedDmg = (elemKey, extraPct = 0) => {
    const isElem = elemKey === 'fire' || elemKey === 'cold' || elemKey === 'light';
    let d = Math.max(0, Math.round(dmg * Math.max(0.05, 1 + (dmgPct + extraPct) / 100)));
    if (effFrenzy > 0) d = Math.round(d * (1 + effFrenzy * frenzyDamage / 100));
    if (etReign > 0) d = Math.round(d * (1 + etReign * 0.10));
    if (keystones.has('glass_cannon')) d = Math.round(d * (1+0.38*keystoneEffect));
    if (keystones.has('trinity') && runtime.player.trinityTimer > 0) d = Math.round(d * (1+0.32*keystoneEffect));
    if (isElem && seqMoreElem > 0) d = Math.round(d * (1 + seqMoreElem / 100));
    if (elemKey === 'phys' && seqMorePhys > 0) d = Math.round(d * (1 + seqMorePhys / 100));
    if (momentumStacks > 0) d = Math.round(d * (1 + momentumStacks * 0.05));
    if (shrineMoreDmg > 0) d = Math.round(d * (1 + shrineMoreDmg));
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
  const finalCrit = shrineDiamond ? 100 : (keystones.has('rt') ? 0 : Math.max(0, Math.min(98, Number(crit.toFixed(1)))));
  const cdrMult = Math.max(0.25, 1 + cdr / 100);
  const spdMult = Math.max(0.25, 1 + atkSpd / 100);
  ailments.dotMultiplier += dotMulti;
  if (uniques.has('haemo')) { ailments.bleedChance += 25; ailments.bleedDamage += 30; }
  if (uniques.has('legacy_fury')) ailments.scorchEffectMod += 40;
  if (uniques.has('dyadian')) ailments.fasterAilments += 35;
  if (uniques.has('thunderfist')) ailments.shockChance += 35;
  if (uniques.has('call_brother')) ailments.shockChance += 40;
  if (masteryFlags.has('light_max_shock')) ailments.shockEffectMod += 15;
  if (asc.overwhelmingToxicity) ailments.fasterPoison += 35;
  if (uniques.has('arakaali_fang') || uniques.has('original_sin') || masteryFlags.has('chaos_more_14')) ailments.poisonChance += 100;
  ailments.allDamageCanChill ||= !!asc.shaperOfWinter || uniques.has('asenaths');
  if (asc.shaperOfStorms) ailments.shockChance += 100;
  ailments.allDamageCanShock ||= !!asc.shaperOfStorms;
  ailments.allDamageCanPoison ||= uniques.has('volkuur');
  return {
    ...ailments, secretsOfSuffering:uniques.has('interrogation'), elementalCanShock:uniques.has('yoke'),
    physCanShock:uniques.has('starforge'), crimsonDance:keystones.has('crimson_dance'),
    perfectAgony:keystones.has('perfect_agony'), elementalOverload:keystones.has('eo'),
    asc, keystoneEffect, maxDarkness, maxChaosRes, chaosRes, maxPhysDr, jadeDr, blockChance, manaShare, evasionDr,
    frenzyDamage, frenzySpeed, attackSpeedBonus:bonuses.rush, castSpeedBonus:bonuses.haste ? 35 : bonuses.cast,
    fullLife, season:bonuses.season, lifeRecovery:asc.graspingWounds ? 1.2 : 1,
    spellIncrease:bonuses.spell + (asc.beidatsGaze ? Math.floor(fullLife/40) : 0),
    spellCritBaseBonus:asc.sunderTheFlesh ? Math.max(0,15-cls.crit)*(1+effPower*0.5) : 0,
    maxHp, maxEs, maxMp, effectiveMaxMp, reservedMpPct, physDr: Math.min(maxPhysDr, physDr), elemDr: Math.min(75, elemDr),
    baseHp: Math.round(hp), baseEs: Math.round(es), baseMp: Math.round(mp), hpPct, esPct, mpPct,
    maxEnd, maxFrenzy, maxPower, effEnd, effFrenzy, effPower, chargeDurPct,
    endOnHit, endOnKill, frenzyOnKill, frenzyOnHit, frenzyOnShatter, powerOnCrit, powerOnKill,
    esRechargeMult, purityImmune, activeAuras, auraEffMult, auraEffPct, grantedAuraId, grantedAuraLvl, effectiveAuraLevels,
    physAsExtraFire, lifeRegenPct, moreDot, skillDurationPct, moreSpellDmg, spellCritPct,
    shrineEffectMult, shrineProjSpeedMult, shrineMoreDmg, shrineKnockback, shrineDiamond, shrineEcho,
    shrineMassiveScale, shrineReplenishPct, shrineImpenetrable, shrineExtraChaosPct, shrineGloom, shrineInvuln,
    maxRes, rawRes: Math.round(res), elemWeakPenalty, sulphurGround,
    seqPhysExtra, seqMoreElem, seqElemPen, seqMoreDot, seqArcaneSurge, seqNonChaosAsChaos, seqMorePhys, seqDoubleDmg,
    seqCull12, seqMeleeAoeDmg, seqSpellLvl, seqAttackLvl, seqProjLongRange, seqProjPierce, seqProjSpd, seqSniperFocus,
    seqEsRegenPct: seqLifeEsRegen, seqRecoupPct, seqFortress, seqFreezeImmune,
    dmg:finalDmg, rawFlatDmg:dmg, eoActive, momentumStacks, dmgByElem, dmgPct, physDmgPct, fireDmgPct, coldDmgPct, lightDmgPct, chaosDmgPct,
    rage, elusiveEffect, arcaneSurgeCastSpd, arcaneSurgeManaRegen, infusionActive, fortifyStacks, combatRushActive, lifetapActive,
    conv: {
      physToFire: convPhysToFire, physToCold: convPhysToCold, physToLight: convPhysToLight,
      lightToCold: convLightToCold, lightToFire: convLightToFire, coldToFire: convColdToFire, elemToChaos: convElemToChaos
    },
    crit:finalCrit, critMulti, speed, atkSpd, spdMult, leech, extraProj, projChain, projFork, explodePct, resEff,
    lifeOnKill, manaOnKill, esOnKill, hpRegen, mpRegen, dotMulti,
    aoe, res:Math.min(maxRes, res), armor:Math.round(armor), eva:Math.round(eva), armorPct, evaPct, dodge, cdr, cdrMult, iiq, iir, skillLvl, manaCost, keystones, uniques, masteryFlags
  };
}

export function getElemBaseDmg(st, elem) {
  const k = elem === 'poison' ? 'chaos' : elem;
  return (st && st.dmgByElem && st.dmgByElem[k] != null) ? st.dmgByElem[k] : (st?.dmg || 5);
}

// Enumerable symbol survives projectile spreads without appearing as a damage component.
export const AILMENT_BASE = Symbol('converted base damage');
export function scaleDmgMap(dmgMap, factor, baseFactor=factor) {
  if (!dmgMap) return null;
  const out: Record<string, any> = {};
  for (const e of ELEM_LIST) out[e] = (dmgMap[e] || 0) * factor;
  if (dmgMap[AILMENT_BASE]) Object.assign(out,{[AILMENT_BASE]:scaleDmgMap(dmgMap[AILMENT_BASE],baseFactor)});
  return out;
}

export function computeSkillCastParams(skillId, st, rawSupps: string[] = [], skLvl = 1) {
  const sk = SKILLS[skillId];
  if (!sk) return null;
  const compatIds = new Set(getCompatibleSupports(sk).map(g => g.id));
  const supps = (rawSupps || []).filter(gid => gid && compatIds.has(gid));
  const defs = getSupportDefs(supps);
  const isSpell = !!(sk.kind === 'spell' || sk.isSpell || sk.tags?.includes('Spell'));
  const isAttack = !!(sk.kind === 'attack' || sk.tags?.includes('Attack'));
  const isMovement = !!sk.tags?.includes('Movement');

  let bonusSpdPct = (isSpell ? st.castSpeedBonus || 0 : isAttack ? st.attackSpeedBonus || 0 : 0)
    + (isSpell && st.arcaneSurgeCastSpd ? st.arcaneSurgeCastSpd : 0)
    + (isMovement && st.combatRushActive ? 20 : 0);
  let moreSpdMult = 1;
  let suppDurMult = 1;
  let aoeAddPct = 0;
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

  const medium = linkedMedium(skillId);
  if (medium?.mediumId === 'still_attack') bonusSpdPct += medium.stillAtkSpeed;
  if (medium?.mediumId === 'wind_rhythm') {
    extraCdrPct += Math.max(0, (st.atkSpd || 0) + bonusSpdPct) * medium.castSpeedToCdr;
  }
  const effSpdMult = Math.max(0.25, (1 + ((st.atkSpd || 0) + bonusSpdPct) / 100) * moreSpdMult);
  const durMult = Math.max(0.2, (1 + (st.skillDurationPct || 0) / 100) * suppDurMult);
  const aoeMult = Math.max(0.45, (1 + (st.aoe || 0) / 100 + aoeAddPct / 100) * aoeMoreMult);
  const manaCost = Math.max(0, Math.round((sk.mana + (st.manaCost || 0)) * (st.keystones?.has('twin_cast') ? 1.15 : 1) * manaCostMult));
  const natureCdr = st.asc?.sacredFlow && (sk.cls==='druid' || ['fire','cold','light'].includes(sk.elem)) ? 0.2 : 0;
  const totalCdrMult = Math.max(0.25, (st.cdrMult || 1) + natureCdr + extraCdrPct / 100 + (isMovement && st.combatRushActive ? 0.20 : 0));

  let stepCd: number;
  let effectiveCd: number;
  if (sk.type.startsWith('dash_')) {
    const cdFactor = 1 + (skLvl - 1) * 0.09;
    const spdRecovery = 1 + bonusSpdPct / 140;
    effectiveCd = Math.max(0.25, ((sk.cd / cdFactor) / (totalCdrMult * spdRecovery)) * cdMult);
    stepCd = effectiveCd;
  } else if (sk.type === 'pride') {
    effectiveCd = Math.max(1.0, (sk.cd / totalCdrMult) * cdMult);
    stepCd = effectiveCd;
  } else {
    stepCd = Math.max(0.05, (sk.cd / effSpdMult) * cdMult / (1 + natureCdr + extraCdrPct / 100));
    effectiveCd = stepCd * (1 + repeatCount);
  }
  return {
    supps, isSpell, isAttack, isMovement, effSpdMult, moreSpdMult, durMult, aoeMult,
    windCooldown: medium?.mediumId === 'wind_rhythm' ? medium.baseCooldown / totalCdrMult : 0,
    manaCost, costsLife, effectiveCd, stepCd, maxCharges: 1 + extraCharges, repeatCount, repeatDamageScale
  };
}

export function computeSkillDamageBreakdown(skillId, st, rawSupps = [], skLvl = 1, opts: Record<string, any> = {}) {
  const sk = SKILLS[skillId];
  if (!sk) return null;
  const compatIds = new Set(getCompatibleSupports(sk).map(g => g.id));
  const supps = (rawSupps || []).filter(gid => gid && compatIds.has(gid));
  const defs = getSupportDefs(supps);
  const isSpell = !!(sk.kind === 'spell' || sk.isSpell || sk.tags?.includes('Spell'));
  const isAttack = !!(sk.kind === 'attack' || sk.tags?.includes('Attack'));
  const lvlMult = 1 + (skLvl - 1) * 0.14;
  const baseFlat = (st.rawFlatDmg || 10) * sk.dmg * lvlMult;
  const flat = { phys: 0, fire: 0, cold: 0, light: 0, chaos: 0 };
  flat[sk.elem] = baseFlat;

  for (const g of defs) {
    if (g.flatElem) {
      flat[g.flatElem] += (g.flatBase + (skLvl - 1) * g.flatPerLvl) * sk.dmg;
    }
  }

  const preExtra = flat.phys + flat.fire + flat.cold + flat.light + flat.chaos;
  for (const g of defs) {
    if (g.extraElem) {
      flat[g.extraElem.elem] += preExtra * (g.extraElem.pct / 100);
    }
  }
  if ((st.physAsExtraFire || 0) > 0 && flat.phys > 0) {
    flat.fire += flat.phys * (st.physAsExtraFire / 100);
  }
  if ((st.seqPhysExtra || 0) > 0 && flat.phys > 0) {
    const share = flat.phys * (st.seqPhysExtra / 300);
    flat.fire += share; flat.cold += share; flat.light += share;
  }
  if ((st.seqNonChaosAsChaos || 0) > 0) {
    const nonChaos = flat.phys + flat.fire + flat.cold + flat.light;
    flat.chaos += nonChaos * (st.seqNonChaosAsChaos / 100);
  }
  if ((st.shrineExtraChaosPct || 0) > 0 && preExtra > 0) {
    flat.chaos += preExtra * (st.shrineExtraChaosPct / 100);
  }

  // PoE one-way conversion pipeline: phys -> light -> cold -> fire -> chaos
  const c = st.conv || {};
  const conv: Record<string, Record<string, number>> = {
    phys:  { light: c.physToLight || 0, cold: c.physToCold || 0, fire: c.physToFire || 0 },
    light: { cold: c.lightToCold || 0,  fire: c.lightToFire || 0, chaos: c.elemToChaos || 0 },
    cold:  { fire: c.coldToFire || 0,   chaos: c.elemToChaos || 0 },
    fire:  { chaos: c.elemToChaos || 0 }
  };
  for (const gid of supps) {
    const g = SUPPORT_GEMS[gid];
    if (g && g.conv && conv[g.conv.from]) {
      conv[g.conv.from][g.conv.to] = (conv[g.conv.from][g.conv.to] || 0) + g.conv.pct;
    }
  }
  if (st.keystones && st.keystones.has('avatar_fire')) {
    conv.phys.fire  = (conv.phys.fire  || 0) + 100;
    conv.cold.fire  = (conv.cold.fire  || 0) + 100;
    conv.light.fire = (conv.light.fire || 0) + 100;
  }

  const appliedConversions = [];
  for (const src of ['phys', 'light', 'cold', 'fire']) {
    const outs = conv[src];
    const entries = Object.entries(outs).filter(([, v]) => v > 0);
    if (!entries.length) continue;
    const totalOut = entries.reduce((s, [, v]) => s + v, 0);
    const scale = totalOut > 100 ? (100 / totalOut) : 1;
    const srcAmt = flat[src];
    let movedTotal = 0;
    for (const [dst, pct] of entries) {
      const effPct = pct * scale;
      if (effPct <= 0 || srcAmt <= 0) continue;
      const moved = srcAmt * (effPct / 100);
      flat[dst] += moved;
      movedTotal += moved;
      appliedConversions.push({ from: src, to: dst, pct: Math.round(effPct) });
    }
    flat[src] = Math.max(0, srcAmt - movedTotal);
  }

  let brutalityBlocked = false;
  if (defs.some(g => g.onlyPhys)) {
    brutalityBlocked = (flat.phys <= 0);
    flat.fire = flat.cold = flat.light = flat.chaos = 0;
  }

  let globalMoreMult = 1;
  if (st.effFrenzy > 0) globalMoreMult *= (1 + st.effFrenzy * (st.frenzyDamage ?? 4) / 100);
  if (st.keystones && st.keystones.has('glass_cannon')) globalMoreMult *= 1+0.38*(st.keystoneEffect ?? 1);
  if (st.keystones && st.keystones.has('trinity') && typeof runtime !== 'undefined' && runtime.player?.trinityTimer > 0) globalMoreMult *= 1+0.32*(st.keystoneEffect ?? 1);
  if (isSpell && st.keystones && st.keystones.has('pain_attunement') && typeof runtime !== 'undefined' && runtime.player && runtime.player.hp < runtime.player.maxHp * (st.masteryFlags?.has('life_low55') ? 0.55 : 0.35)) globalMoreMult *= 1+0.4*(st.keystoneEffect ?? 1);
  if (isSpell && (st.moreSpellDmg || 0) > 0) {
    globalMoreMult *= (1 + st.moreSpellDmg / 100);
  }
  if ((st.shrineMoreDmg || 0) > 0) {
    globalMoreMult *= (1 + st.shrineMoreDmg);
  }
  for (const g of defs) {
    if (g.moreDmg) globalMoreMult *= g.moreDmg;
    if (g.moreSpellDmg && isSpell) globalMoreMult *= g.moreSpellDmg;
  }
  if (st.lifetapActive || (opts.forTooltip && supps.includes('lifetap'))) globalMoreMult *= 1.20;
  if (st.infusionActive || (opts.forTooltip && supps.includes('infused_channelling'))) globalMoreMult *= 1.10;
  const effRage = isAttack ? ((st.rage || 0) > 0 ? st.rage : (opts.forTooltip && supps.includes('rage') ? 25 : 0)) : 0;
  if (effRage > 0) globalMoreMult *= (1 + effRage * 0.01);
  if (opts.forTooltip && isSpell && supps.includes('arcane_surge') && !(typeof runtime !== 'undefined' && (runtime.player?.arcaneSurgeBuffT || 0) > 0)) {
    globalMoreMult *= 1.20;
  }

  const liveMom = (typeof runtime !== 'undefined' && (runtime.player?.momentumTimer || 0) > 0) ? (runtime.player?.momentumStacks || 0) : 0;
  const effMomStacks = (opts.forTooltip && supps.includes('momentum') && liveMom === 0) ? 3 : liveMom;
  if (effMomStacks > 0) globalMoreMult *= (1 + effMomStacks * 0.05);

  const elemMoreMult = { phys: 1, fire: 1, cold: 1, light: 1, chaos: 1 };
  for (const g of defs) {
    if (g.elemMore) {
      if (g.onlyPhys && brutalityBlocked) continue;
      elemMoreMult[g.elemMore.elem] *= g.elemMore.mult;
    }
    if (g.elemMoreMap) {
      for (const [ek, mult] of Object.entries(g.elemMoreMap)) {
        if (mult) elemMoreMult[ek] *= mult;
      }
    }
  }

  if (opts.forTooltip) {
    for (const g of defs) {
      if (g.executeMoreDmg) globalMoreMult *= 1 + (g.executeMoreDmg - 1) * 0.5;
      if (g.moreDmgVsChilled) {
        const hasCold = sk.elem === 'cold' || flat.cold > 0 || supps.includes('cold') || supps.includes('flat_cold');
        globalMoreMult *= hasCold ? g.moreDmgVsChilled : (1 + (g.moreDmgVsChilled - 1) * 0.5);
      }
      if (g.distanceScaling) {
        const avgDistMult = (g.distanceScaling.closeMult + g.distanceScaling.farMult) * 0.5 + (g.distanceScaling.farMult < 1 ? 0.15 : 0.10);
        globalMoreMult *= avgDistMult;
      }
      if (g.combustionFireResPen && (flat.fire > 0 || sk.elem === 'fire')) elemMoreMult.fire *= (1 + g.combustionFireResPen / 100);
      if (g.maimChance && flat.phys > 0) elemMoreMult.phys *= 1.15;
    }
    if (st.uniques && st.uniques.has('doomfletch')) globalMoreMult *= 1.45;
    if (st.uniques && st.uniques.has('voidforge')) globalMoreMult *= 1.55;
    if (st.uniques && st.uniques.has('omni')) globalMoreMult *= 1.22;
  }
  if (opts.forTooltip) {
    if (st.perfectAgony) globalMoreMult *= 0.7;
    for (const g of defs) globalMoreMult *= g.hitMultiplier ?? 1;
    if (st.elementalOverload && runtime.player.eoSkills?.[skillId]>0) {
      for (const k of ['fire','cold','light']) elemMoreMult[k] *= 1.4;
    }
  }
  if (st.masteryFlags?.has('elem_more_12')) {
    elemMoreMult.fire  *= 1.12;
    elemMoreMult.cold  *= 1.12;
    elemMoreMult.light *= 1.12;
  }
  if (st.masteryFlags?.has('phys_more_15')) elemMoreMult.phys *= 1.15;
  if (st.masteryFlags?.has('chaos_more_14')) elemMoreMult.chaos *= 1.14;
  if ((st.seqMoreElem || 0) > 0) {
    const mm = 1 + st.seqMoreElem / 100;
    elemMoreMult.fire *= mm; elemMoreMult.cold *= mm; elemMoreMult.light *= mm;
  }
  if ((st.seqMorePhys || 0) > 0) elemMoreMult.phys *= (1 + st.seqMorePhys / 100);
  if ((st.seqMeleeAoeDmg || 0) > 0 && (sk.kind === 'melee' || sk.tags?.includes('Melee'))) {
    globalMoreMult *= (1 + st.seqMeleeAoeDmg / 100);
  }

  const dmgScale = opts.dmgScale ?? 1;
  const dmgMap: Record<string, any> = {};
  let totalDmg = 0;
  for (const e of ELEM_LIST) {
    const incPct = (isSpell ? st.spellIncrease || 0 : 0) + (st.dmgPct || 0) + (st[e + 'DmgPct'] || 0);
    const val = flat[e] > 0 ? flat[e] * Math.max(0.05, 1 + incPct / 100) * globalMoreMult * elemMoreMult[e] * dmgScale : 0;
    const champion = st.asc?.druidicChampion && (isSpell || ['fire','cold','light'].includes(e));
    dmgMap[e] = val * (champion ? 1 + Math.floor(st.rage/2)/100 : 1);
    totalDmg += dmgMap[e];
  }

  const extra = st.asc?.pyromanticPact ? 'fire' : st.season;
  if (extra && !defs.some(g=>g.onlyPhys)) {
    flat[extra] += Object.values(flat).reduce((a,b)=>a+b,0)*0.15;
    dmgMap[extra] += totalDmg*0.15;
    totalDmg *= 1.15;
  }
  const shares: Record<string, any> = {};
  let dominantElem = (st.keystones && st.keystones.has('avatar_fire')) ? 'fire' : sk.elem;
  let bestShare = -1;
  for (const e of ELEM_LIST) {
    shares[e] = totalDmg > 0 ? (dmgMap[e] / totalDmg) * 100 : 0;
    if (dmgMap[e] > bestShare && dmgMap[e] > 0) {
      bestShare = dmgMap[e];
      dominantElem = e;
    }
  }

  const base = scaleDmgMap(flat,opts.baseScale ?? dmgScale);
  Object.assign(dmgMap,{[AILMENT_BASE]:base});
  return { base, dmgMap, totalDmg, shares, dominantElem, appliedConversions, brutalityBlocked };
}

export function resetPlayerTempBuffs() {
  const p = runtime.player;
  p.hhBuffs = [];
  p.eternityBuffs = createEmptyEternityBuffs();
  p.buffShrine = 0;
  p.eoTimer = 0;
  p.eoSkills = {};
  p.exilePoison = p.exileVulnerability = 0;
  p.bleedT = 0;
  p.hinderT = 0;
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
  p.phaseDashT = 0;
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
  runtime.resoluteReduction = 0;
  runtime.skillCds = {};
  runtime.skillCdMax = {};
  runtime.skillCharges = {};
  runtime.skillChargeMax = {};
  runtime.skillChargeUseLock = {};
  runtime.movementGlobalCooldown = 0;
  runtime.movementGlobalCooldownMax = 0;
  runtime.winterOrbStages = 0;
  runtime.winterOrbTimer = 0;
  runtime.winterOrbDecayTimer = 0;
  runtime.winterOrbFireCd = 0;
  runtime.winterOrbChannelTimer = 0;
  runtime.winterOrbSupps = [];
  runtime.prideActiveTimer = 0;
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
