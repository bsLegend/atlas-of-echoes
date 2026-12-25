import { areaItemLevel } from '../campaign/area';
import { creditMapClear } from '../ascendancy';
import { DELIRIUM_BONUSES } from "../../data/leagues";
import { dropExpeditionMedium } from './expedition';
import { ATLAS_NODE_MAP, ATLAS_QUESTS } from '../../data/atlasTree';

import { BIOMES } from '../../data/biomes';

import { balanceBonusOrb, CURRENCIES } from '../../data/currencies';

import { computeMonsterDamage, createEnemyAiFields, getMobArchetypeConfig, rareBossLifeMultiplier } from '../../data/enemyArchetypes';

import { ABYSSAL_MODS, getAfterlightEventMods } from '../../data/leagues';

import { RARE_MODS, RARE_PREFIX, RARE_SUFFIX, RARE_TITLE } from '../../data/rareMods';

import { dropAfterlightBaseCurrency } from './afterlight';

import { onBossRealmBossKilled } from './bossRealms';

import { dropLegionReward } from './legion';

import { onOutlawEnemyKilled } from './outlaw';
import { onOverrealmKill } from './overrealm';

import { passesLootFilter, cloneDroppedItem, dropLootAt } from '../loot';

import { addEnemy } from '../placement';

import { computeMobBaseHp } from '../mapGen';

import { getPetBonuses } from '../pactspirits';

import { spawnFloater } from '../update';

import { emit } from '../../events';

import { audio } from '../../render/audio';

import { makeItem } from '../../state/items';

import { getActiveAtlasNodes, reconcileAtlasPoints, saveGame } from '../../state/save';

import { createDefaultLeagueStats, runtime, state } from '../../state/store';

import { recordCurrencyDrop } from '../../state/tracker';

import { recordDropFeed, showLootBanner, updateHUD } from '../../ui/hud';



export function getLeagueBonuses(activePetIds: any = null, overrideAtlasNodes: string[] | null = null): Record<string, any> {
  const b: Record<string, any> = {
    arcanaRank:0, arcanaChance:0, arcanaLoot:0, atlasIiq:0, atlasIir:0,
    breachChance:0, abyssChance:0, ritualChance:0, legionChance:0, expeditionChance:0, afterlightChance:0,
    breachDensity:0, breachRadius:0, breachDur:0, breachKillExt:0, breachSplinter:0, breachIir:0,
    breachHands:0, extraBreaches:0, breachGemBonus:0, breachBoss:false, breachRate:0, breachIiq:0, breachApex:false,
    abyssDensity:0, abyssXp:0, abyssPits:0, abyssTroveRolls:0, abyssEyeBonus:0, extraAbysses:0,
    abyssJewelBonus:0, abyssBoneBonus:0, abyssSpire:false, abyssGemTrove:false, abyssApex:false,
    ritualTribute:0, ritualPack:0, ritualDiscount:0, ritualFreeRerolls:0, extraRituals:0,
    ritualSlots:0, ritualBoss:false, ritualHighTier:false, ritualApex:false,
    legionDensity:0, legionDur:0, legionBreakMult:0, legionSplinter:0, legionIir:0,
    legionHoards:0, legionExtraReward:0, extraLegions:0, legionSergeants:0,
    legionGeneral:false, legionTierBoost:0, legionIiq:0, legionApex:false,
    activationMediumDropMod:0, expeditionRadius:0, expeditionArtifacts:0, expeditionExplosives:0, expeditionIir:0,
    expeditionIiq:0, expeditionCoinage:0, expeditionRemnants:0, expeditionChests:0,
    expeditionRunicMarkers:0, expeditionPack:0, extraExpeditions:0, expeditionChestTier:0,
    expeditionChestRolls:0, expeditionDiscount:0, expeditionShopSlots:0, expeditionBoss:false,
    expeditionRemnantEffect:0, expeditionDoubleRunic:false, expeditionTierBoost:0,
    afterlightDensity:0, afterlightSpeed:0, afterlightDur:0, afterlightSurge:0,
    afterlightNobleChance:0, afterlightGoldenChance:0, afterlightGoldenRolls:0,
    afterlightAnomalyBonus:0, afterlightPurgeBonus:0, afterlightIiq:0, afterlightIir:0,
    afterlightRolls:0, afterlightTierBoost:0, extraAfterlights:0,
    afterlightBoss:false, afterlightTrueForm:0, afterlightReliquaryUpgrade:false, afterlightDoubleGolden:false,
    shrineDurationPct:0, shrineEffectPct:0, extraShrines:0, shrineBonusChance:0,
    overrealmChance:0, overrealmIiq:0, overrealmIir:0, overrealmTime:0, overrealmAdvance:0,
    overrealmDisturbance:0, overrealmRolls:0, overrealmKeeperRolls:0, overrealmEmpower:0, overrealmFirstOrange:0, overrealmSecondShadow:0, overrealmKeeperChance:0, overrealmPenalty:0, overrealmEveryDoor:false,
    strongboxIiq:0, strongboxRareChance:0, extraStrongboxes:0, strongboxRareFloor:false, strongboxReopenChance:0,
    ...DELIRIUM_BONUSES,
    outlawChance:0, outlawBountyChance:0, outlawExtraBountyChestChance:0, outlawCoinBonus:0, outlawTokenBonus:0, outlawIiq:0, outlawIir:0, outlawExtraChests:0,
    outlawPack:0, outlawExpModBoost:0, outlawTimerBonus:0, outlawExtraEnforcers:0, outlawKeycardBoost:0,
    extraOutlawConvoyChance:0, extraOutlawConvoys:0, outlawSeqHighRoll:0,
    outlawTierBoost:0, outlawVaultLoot:0
  };
  const alloc = Array.isArray(overrideAtlasNodes) ? overrideAtlasNodes : getActiveAtlasNodes(state);
  alloc.forEach(nid => {
    const n = ATLAS_NODE_MAP[nid];
    if (!n || !n.mod) return;
    Object.entries(n.mod).forEach(([k, v]) => {
      if (typeof v === 'boolean') b[k] = b[k] || v;
      else b[k] = (b[k] || 0) + v;
    });
  });
  // Standard & League Drop Pets always apply their base stats & milestones passively (no popup)
  if (typeof getPetBonuses === 'function') {
    const pb = getPetBonuses({ petIds: Array.isArray(activePetIds) ? activePetIds : [], includeLeague: true });
    Object.keys(b).forEach(k => {
      if (typeof b[k] === 'boolean') b[k] = b[k] || !!pb[k];
      else if (pb[k]) b[k] += pb[k];
    });
  }
  b.shrineDurationMult = 1 + (b.shrineDurationPct || 0) / 100;
  b.shrineEffectMult = 1 + (b.shrineEffectPct || 0) / 100;
  return b;
}

export function spawnLeagueMob(x, y, mobType, rarity, tags: Record<string, any> = {}, damageTier = runtime.mapTier || 1): Record<string, any> {
  const mlvl = runtime.monsterLevel, ms = runtime.mapStats;
  const spdMult = 1 + (ms.turbo || 0) / 100;
  const baseHp = computeMobBaseHp(mlvl, 1 + (ms.hp || 0) / 100);
  const isRare = rarity === 'rare', isBoss = !!tags.isLeagueBoss;
  const rMods = [];
  if (isRare || isBoss) {
    const pool = [...RARE_MODS].sort(()=>Math.random()-0.5);
    const cnt = (isBoss ? 3 : 2 + Math.floor(Math.random()*2)) + (isRare && runtime.mirage?.wish === 'rares' ? 2 : 0);
    for (let m = 0; m < cnt; m++) rMods.push(pool[m]);
  }
  const hasLMod = id => rMods.some(m => m.id === id);
  const abyssMods = [];
  if (tags.isAbyss && (isRare || isBoss)) {
    const aPool = Object.values(ABYSSAL_MODS).sort(() => Math.random() - 0.5);
    if (isBoss) abyssMods.push(ABYSSAL_MODS.lichborn);
    for (const am of aPool) {
      if (abyssMods.length >= (isBoss ? 2 : 1)) break;
      if (!abyssMods.some(x => x.id === am.id)) abyssMods.push(am);
    }
  }
  const hasLichborn = abyssMods.some(m => m.id === 'lichborn');
  const arch = getMobArchetypeConfig(mobType);
  const aiFields = createEnemyAiFields(mobType, isBoss);
  const archHpMult = isBoss ? 1 : arch.hpMult;
  const eliteLife = isBoss || isRare ? rareBossLifeMultiplier(runtime.mapTier) : 1;
  const hp = baseHp * eliteLife * archHpMult * (isBoss ? 14 : isRare ? 4.2 : rarity==='magic' ? 2.0 : 1.15) * (tags.isAfterlight ? 1.20 : 1) * (hasLichborn ? 1.15 : 1) * (hasLMod('extra_life') ? 1.65 : 1) * (hasLMod('gargantuan') ? 1.55 : 1);
  const hasLMagma = hasLMod('magma_barrier');
  const esTotal = ((isBoss || hasLichborn) ? hp*0.22 : 0) + (tags.isAfterlight ? hp*0.10 : 0) + (hasLMod('arcane_es') ? hp*0.45 : 0) + (hasLMagma ? hp*0.35 : 0);
  const spd = (105 + Math.random()*35) * arch.speedMult * spdMult * (isBoss ? 1.15 : 1) * (hasLMod('hasted') ? 1.35 : 1) * (hasLMod('overcharged') ? 1.18 : 1);
  const mobR = isBoss ? 28 : isRare ? (hasLMod('gargantuan') ? 28 : 21) : 15;
  const mobDmg = computeMonsterDamage({
    tier: damageTier,
    rarity: isBoss ? 'league_boss' : rarity,
    archetype: isBoss ? 'boss' : arch.archetype,
    mapStats: ms,
    mods: rMods
  });
  const label = tags.customName || (isRare ? `${RARE_PREFIX[Math.floor(Math.random()*RARE_PREFIX.length)]}${RARE_SUFFIX[Math.floor(Math.random()*RARE_SUFFIX.length)]} ${RARE_TITLE[Math.floor(Math.random()*RARE_TITLE.length)]}` : `${mobType.charAt(0).toUpperCase()+mobType.slice(1)}`);
  const mob = {
    id: 500000 + Math.floor(Math.random()*1000000) + runtime.enemies.length,
    type: mobType, name: label, rarity: isBoss ? 'rare' : rarity, isBoss: false,
    x, y, r: mobR, hp, maxHp: hp, es: esTotal, maxEs: esTotal,
    dmg: mobDmg, speed: spd, atkCd: 0.4,
    mods: rMods, magmaBarrierActive: hasLMagma, abyssMods, abyssCd: 1.8 + Math.random()*1.4, soulStacks: 0, modTimer: 2.5,
    burn:0, chill:0, shock:0, poison:0, bleed:0, hitFlash:0,
    ...aiFields,
    combatRange: !isBoss && arch.archetype === 'melee' ? mobR + 28 : aiFields.combatRange,
    ...tags
  };
  addEnemy(mob);
  return mob;
}

export const RARITY_ORDER_MAP = { normal: 0, magic: 1, rare: 2 };

export function recordAtlasMapCompletion({ tier = 1, biomeId = BIOMES[0].id, rarity = 'normal', corrupted = false } = {}) {
  if (!state) return 0;
  if (!state.atlasQuestProgress || typeof state.atlasQuestProgress !== 'object') state.atlasQuestProgress = {};
  if (!Array.isArray(state.completedAtlasQuests)) state.completedAtlasQuests = [];
  if (!Array.isArray(state.atlasT16Biomes)) state.atlasT16Biomes = [];
  if (!Array.isArray(state.atlasClearedTiers)) state.atlasClearedTiers = [];

  const t = Math.max(1, Math.min(16, Math.floor(Number(tier) || 1)));
  const rRank = RARITY_ORDER_MAP[rarity] ?? 0;
  const isCorr = !!corrupted;

  state.atlasMapsCompleted = (state.atlasMapsCompleted || 0) + 1;
  if (!state.atlasClearedTiers.includes(t)) state.atlasClearedTiers.push(t);
  if (t >= 16 && BIOMES.some(b => b.id === biomeId) && !state.atlasT16Biomes.includes(biomeId)) {
    state.atlasT16Biomes.push(biomeId);
  }

  creditMapClear(t);

  let ptsGainedTotal = 0;
  const completedNow = [];

  ATLAS_QUESTS.forEach(q => {
    if (state.completedAtlasQuests.includes(q.id)) return;
    if (q.kind === 'total_maps') {
      state.atlasQuestProgress[q.id] = state.atlasMapsCompleted || 0;
    } else {
      const reqRank = RARITY_ORDER_MAP[q.minRarity || 'normal'] ?? 0;
      const tierOk = t >= (q.minTier || 1);
      const rarOk = rRank >= reqRank;
      const corrOk = !q.corrupted || isCorr;
      if (tierOk && rarOk && corrOk) {
        state.atlasQuestProgress[q.id] = Math.min(q.target, (state.atlasQuestProgress[q.id] || 0) + 1);
      }
    }
    if ((state.atlasQuestProgress[q.id] || 0) >= q.target) {
      state.completedAtlasQuests.push(q.id);
      completedNow.push(q);
    }
  });

  if (completedNow.length) {
    const beforePts = state.atlasPoints || 0;
    const beforePassivePts = state.unspentPts || 0;
    reconcileAtlasPoints(state);
    ptsGainedTotal = Math.max(0, (state.atlasPoints || 0) - beforePts);
    const passivePtsGained = Math.max(0, (state.unspentPts || 0) - beforePassivePts);
    audio?.playDrop?.(4);
    const names = completedNow.map(q => q.title).join(', ');
    const rewards = [`+${ptsGainedTotal} Atlas Pt${ptsGainedTotal === 1 ? '' : 's'} [L]`];
    if (passivePtsGained > 0) {
      rewards.push(`+${passivePtsGained} Passive Pt${passivePtsGained === 1 ? '' : 's'} [P]`);
    }
    showLootBanner(`\uE134 ATLAS QUEST COMPLETE: ${names} (${rewards.join(' • ')})`, 'text-amber-300');
    if (passivePtsGained > 0 && typeof updateHUD === 'function') updateHUD();
  } else {
    reconcileAtlasPoints(state);
  }
  if (typeof saveGame === 'function') saveGame();
  emit('atlas-quests-updated');
  return ptsGainedTotal;
}

export function recordLeagueQuestProgress(_leagueKey, statKey, val = 1, mode = 'add') {
  if (!state) return 0;
  if (!state.leagueStats) state.leagueStats = createDefaultLeagueStats();
  const prev = Number(state.leagueStats[statKey] || 0);
  state.leagueStats[statKey] = mode === 'max' ? Math.max(prev, Number(val) || 0) : (prev + (Number(val) || 0));
  return 0;
}

/** Seconds a Breach can last at most. Those without their own limit close after 15. */
export const breachLimit = br => br.maxDuration ?? 15;

export function awardLeaguePoint(leagueKey, label) {
  if (!state.leagueProgress) state.leagueProgress = { breach:0, abyss:0, ritual:0, legion:0, expedition:0, afterlight:0 };
  state.leagueProgress[leagueKey] = (state.leagueProgress[leagueKey] || 0) + 1;
  showLootBanner(label, 'text-fuchsia-300');
}

export function onLeagueEnemyKilled(e) {
  if (e.isBreach && e.breachId) {
    const br = runtime.leagues.breaches.find(b => b.id === e.breachId);
    if (br && br.state === 'open') {
      const brLb = getLeagueBonuses(br.blessedPets || []);
      br.kills++;
      if (br.kills % 12 === 0) {
        const ext = 0.65 + (brLb.breachKillExt || 0) * 1.8;
        const maxRemain = Math.max(0, breachLimit(br) - (br.elapsed || 0));
        br.timer = Math.min(maxRemain, br.timer + ext);
      }
    }
    recordLeagueQuestProgress('breach', 'breachKills', 1);
    if (e.isLeagueBoss) recordLeagueQuestProgress('breach', 'breachBosses', 1);
  } else if (e.inBossRealm === 'breach' && !e.isRealmBoss) {
    recordLeagueQuestProgress('breach', 'breachKills', 1);
  }
  if (e.abyssInfluenced && e.abyssFeedId) {
    const abFeed = runtime.leagues?.abysses?.find(a => a.id === e.abyssFeedId);
    if (abFeed && abFeed.state !== 'done') {
      abFeed.soulsFed = (abFeed.soulsFed || 0) + 1;
      const prevEmp = abFeed.empoweredLevel || 0;
      abFeed.empoweredLevel = Math.min(4, Math.floor(abFeed.soulsFed / 3));
      runtime.effects.push({ type:'beam', x1:e.x, y1:e.y, x2:abFeed.headX, y2:abFeed.headY, life:0.35, maxLife:0.35, color:'#4ade80' });
      if (abFeed.empoweredLevel > prevEmp) {
        spawnFloater(abFeed.headX, abFeed.headY - 38, `\uE139 PIT EMPOWERED Lv.${abFeed.empoweredLevel}!`, '#4ade80', true);
      }
    }
  }
  if (e.isAbyss && !e.isAbyssBoss) {
    recordLeagueQuestProgress('abyss', 'abyssKills', 1);
    runtime.enemies.forEach(en => {
      if (!en.dead && en !== e && en.isAbyss && en.abyssMods?.some(m => m.id === 'abyss_soul_eater') && Math.hypot(en.x - e.x, en.y - e.y) < 260) {
        en.soulStacks = Math.min(8, (en.soulStacks || 0) + 1);
      }
    });
    if (e.rarity === 'rare' || e.isLeagueBoss) {
      const abParent = runtime.leagues?.abysses?.find(a => a.id === e.abyssId);
      const abPets = runtime.inAbyssDepths ? (runtime.depthsState?.blessedPets || []) : (abParent?.blessedPets || []);
      const dm = Math.max(1, runtime.inAbyssDepths ? (runtime.depthsState?.dropMult || 1) : (abParent?.dropMult || 1));
      const abLb = getLeagueBonuses(abPets);
      const isLich = e.abyssMods?.some(m => m.id === 'lichborn') || e.isLeagueBoss;
      const boneChance = Math.min(0.90, (isLich ? 0.55 : 0.30) * (1 + (abLb.abyssBoneBonus || 0)));
      if (Math.random() < boneChance) {
        const bCid = (isLich && Math.random() < 0.25) ? 'ancient_bone' : 'abyss_bone';
        if (passesLootFilter({kind:'currency', curId:bCid})) audio?.playDrop?.(CURRENCIES[bCid].tier);
        runtime.groundLoot.push({ kind:'currency', curId:bCid, amt:dm, x:e.x, y:e.y, tx:e.x+(Math.random()-0.5)*36, ty:e.y+(Math.random()-0.5)*36, t:0 });
        recordCurrencyDrop(bCid, dm);
        recordDropFeed({ kind:'currency', curId:bCid, amt:dm });
      }
    }
  }
  if (e.ritualGuardId) {
    const rt = runtime.leagues.rituals.find(r => r.id === e.ritualGuardId);
    if (rt && rt.state === 'guarded') {
      const left = runtime.enemies.some(o => !o.dead && o !== e && o.ritualGuardId === rt.id);
      if (!left) {
        rt.state = 'ready';
        spawnFloater(rt.x, rt.y - 36, '\uE106 RITUAL ALTAR READY [F]', '#fb7185', true);
      }
    }
  }
  if (e.ritualWaveId) {
    const rt = runtime.leagues.rituals.find(r => r.id === e.ritualWaveId);
    const rtLb = getLeagueBonuses(rt?.blessedPets || []);
    const tribBase = (e.isLeagueBoss ? 80 : e.rarity==='rare' ? 28 : e.rarity==='magic' ? 12 : 6);
    const dropMult = Math.max(1, rt?.dropMult || 1);
    // The Blood Convoy spreads its tribute over many more monsters.
    const trib = Math.round(tribBase * (runtime.deepEcho ? .2 : 1) * (1 + rtLb.ritualTribute)) * dropMult;
    runtime.ritual.tribute += trib;
    recordLeagueQuestProgress('ritual', 'ritualKills', 1);
    recordLeagueQuestProgress('ritual', 'ritualTotalTribute', trib);
    spawnFloater(e.x, e.y - 18, `+${trib} \uE106${dropMult>1?` (${dropMult}×!)`:''}`, '#fb7185', dropMult >= 3);
    if (!runtime.deepEcho) updateHUD();
  }
  if (e.isLegion && e.legionId) {
    const lg = (runtime.leagues?.legions || []).find(l => l.id === e.legionId);
    if (lg) {
      lg.kills = (lg.kills || 0) + 1;
      if (e.rewardType) {
        dropLegionReward(e.x, e.y, e.rewardType, { petIds: lg.blessedPets || [], dropMult: lg.dropMult || 1, tierBoost: e.isLegionGeneral ? 0.6 : 0 });
      }
    }
    recordLeagueQuestProgress('legion', 'legionKills', 1);
    if (e.isLegionGeneral) recordLeagueQuestProgress('legion', 'legionGenerals', 1);
  } else if (e.inBossRealm === 'legion' && !e.isRealmBoss) {
    if (e.rewardType) {
      dropLegionReward(e.x, e.y, e.rewardType, { petIds: runtime.bossRealm?.blessedPets || [], dropMult: runtime.bossRealm?.dropMult || 1, tierBoost: 0.45 });
    }
    recordLeagueQuestProgress('legion', 'legionKills', 1);
  }
  if (e.isExpedition && e.expeditionId) {
    const ex = (runtime.leagues?.expeditions || []).find(x => x.id === e.expeditionId);
    const pets = ex?.blessedPets || [];
    const dropMult = Math.max(1, ex?.dropMult || 1);
    const lb = getLeagueBonuses(pets);
    if (ex) ex.kills = (ex.kills || 0) + 1;
    recordLeagueQuestProgress('expedition', 'expeditionKills', 1);
    if (e.isRunic || Math.random() < 0.35) {
      const baseArt = e.isRunic ? (2 + Math.floor(Math.random() * 2)) : 1;
      const artAmt = Math.max(1, Math.round(baseArt * (1 + (lb.expeditionArtifacts || 0)))) * dropMult;
      if (passesLootFilter({kind:'currency', curId:'expedition_artifact'})) audio?.playDrop?.(CURRENCIES.expedition_artifact.tier);
      runtime.groundLoot.push({ kind:'currency', curId:'expedition_artifact', amt:artAmt, x:e.x, y:e.y, tx:e.x+(Math.random()-0.5)*34, ty:e.y+(Math.random()-0.5)*34, t:0 });
      recordCurrencyDrop('expedition_artifact', artAmt);
      recordDropFeed({ kind:'currency', curId:'expedition_artifact', amt:artAmt });
    }
    if (e.isRunic && !e.isExpeditionBoss && Math.random() < Math.min(0.85, (0.14 + (e.expCoinChance || 0) * 0.25) * (1 + (lb.expeditionCoinage || 0)))) {
      if (passesLootFilter({kind:'currency', curId:'expedition_coin'})) audio?.playDrop?.(CURRENCIES.expedition_coin.tier);
      runtime.groundLoot.push({ kind:'currency', curId:'expedition_coin', amt:dropMult, x:e.x, y:e.y, tx:e.x+16, ty:e.y-14, t:0 });
      recordCurrencyDrop('expedition_coin', dropMult);
      recordDropFeed({ kind:'currency', curId:'expedition_coin', amt:dropMult });
    }
    if (e.isExpeditionBoss) {
      recordLeagueQuestProgress('expedition', 'expeditionBosses', 1);
      for (let i = 0; i < 6; i++) {
        dropLootAt(e.x, e.y, 2.7, { source:'expedition', rarity:'rare', tierBoost: 0.9 + (lb.expeditionTierBoost || 0), petIds: pets, dropMult });
      }
      const olArt = (8 + Math.floor(Math.random() * 6)) * dropMult;
      if (passesLootFilter({kind:'currency', curId:'expedition_artifact'})) audio?.playDrop?.(CURRENCIES.expedition_artifact.tier);
      runtime.groundLoot.push({ kind:'currency', curId:'expedition_artifact', amt:olArt, x:e.x, y:e.y, tx:e.x-26, ty:e.y+18, t:0 });
      recordCurrencyDrop('expedition_artifact', olArt);
      recordDropFeed({ kind:'currency', curId:'expedition_artifact', amt:olArt });
      const olCoin = (1 + Math.floor(Math.random() * 2)) * dropMult;
      if (passesLootFilter({kind:'currency', curId:'expedition_coin'})) audio?.playDrop?.(CURRENCIES.expedition_coin.tier);
      runtime.groundLoot.push({ kind:'currency', curId:'expedition_coin', amt:olCoin, x:e.x, y:e.y, tx:e.x+26, ty:e.y+18, t:0 });
      recordCurrencyDrop('expedition_coin', olCoin);
      recordDropFeed({ kind:'currency', curId:'expedition_coin', amt:olCoin });
      const bossItem = makeItem(null, Math.random() < 0.50 ? 'unique' : 'rare', areaItemLevel() + 2, 0.8 + (lb.expeditionTierBoost || 0), { lootTier: Math.random() < 0.45 ? 5 : 4, rarityBonus: 3.0 });
      if (passesLootFilter({kind:'item', item:bossItem})) {
        if (bossItem.rarity === 'unique' && bossItem.utier === 0) {
          audio?.playDrop?.(5, 0);
          showLootBanner(`\uE104 [OLROTH T0 UNIQUE] ${bossItem.name}!`, 'text-yellow-300');
        } else if (bossItem.rarity === 'rare' && bossItem.lootTier === 5) {
          audio?.playT1Drop?.();
        } else {
          audio?.playDrop?.(4, bossItem.utier ?? null);
        }
      }
      for (let d = 0; d < dropMult; d++) {
        const copy = d === 0 ? bossItem : cloneDroppedItem(bossItem);
        runtime.groundLoot.push({ kind:'item', item:copy, x:e.x, y:e.y, tx:e.x+(Math.random()-0.5)*56, ty:e.y+(Math.random()-0.5)*50, t:0 });
        recordDropFeed({ kind:'item', item:copy });
      }
      showLootBanner(`\uE104 OLROTH, ORIGIN OF THE FALL SLAIN!${dropMult>1?` (${dropMult}× HOARD!)`:''}`, 'text-sky-300');
    }
    if (e.isExpeditionBoss || e.isRunic) {
      dropExpeditionMedium(e.isExpeditionBoss ? 'boss' : 'runic', e.x, e.y, lb.activationMediumDropMod);
    }
  }
  if (e.isAfterlight && e.afterlightId) {
    const al = (runtime.leagues?.afterlights || []).find(a => a.id === e.afterlightId);
    const pets = al?.blessedPets || [];
    const dropMult = Math.max(1, al?.dropMult || 1);
    const lb = getLeagueBonuses(pets);
    const alMods = getAfterlightEventMods(al?.activeEvents);
    if (al) al.purgeCount = (al.purgeCount || 0) + 1;
    recordLeagueQuestProgress('afterlight', 'afterlightKills', 1);
    if (e.isGoldenWraith) {
      recordLeagueQuestProgress('afterlight', 'afterlightGoldens', 1);
      const gRolls = 3 + Math.round(lb.afterlightGoldenRolls || 0);
      for (let i = 0; i < gRolls; i++) {
        dropLootAt(e.x, e.y, 2.6, { source:'afterlight', rarity:'rare', tierBoost: 0.65 + (lb.afterlightTierBoost || 0), petIds: pets, dropMult, afterlightMods: alMods });
      }
      dropAfterlightBaseCurrency(e.x, e.y, lb, dropMult, false, alMods);
      const gItem = makeItem(null, Math.random() < 0.20 ? 'unique' : 'rare', areaItemLevel() + 1, 0.55 + (lb.afterlightTierBoost || 0) + (alMods.tierBoost || 0), { lootTier: Math.random() < 0.40 ? 4 : 3, rarityBonus: 2.7, allowFractured: true, fracturedBonus: alMods.fracturedBonus || 0 });
      if (gItem.rarity === 'unique' && passesLootFilter({kind:'item', item:gItem})) {
        audio?.playDrop?.((gItem.utier ?? 3) <= 1 ? 5 : 4, gItem.utier ?? null);
        if (gItem.utier === 0) showLootBanner(`\uE104 [GOLDEN WRAITH T0 UNIQUE] ${gItem.name}!`, 'text-yellow-300');
      }
      for (let d = 0; d < dropMult; d++) {
        const copy = d === 0 ? gItem : cloneDroppedItem(gItem);
        runtime.groundLoot.push({ kind:'item', item:copy, x:e.x, y:e.y, tx:e.x+(Math.random()-0.5)*50, ty:e.y+(Math.random()-0.5)*46, t:0 });
        recordDropFeed({ kind:'item', item:copy });
      }
      spawnFloater(e.x, e.y - 26, `\uE100 GOLDEN WRAITH BURST!${dropMult>1?` (${dropMult}×!)`:''}`, '#fde047', true);
    } else if (e.isAfterlightAnomaly) {
      dropLootAt(e.x, e.y, 2.4, { source:'afterlight', rarity:'rare', tierBoost: 0.45 + (lb.afterlightTierBoost || 0), petIds: pets, dropMult, afterlightMods: alMods });
      if (Math.random() < 0.35) dropAfterlightBaseCurrency(e.x, e.y, lb, dropMult, false, alMods);
    }
    if (e.isAfterlightBoss) {
      recordLeagueQuestProgress('afterlight', 'afterlightBosses', 1);
      const bossRolls = e.isTrueOldOne ? 7 : 5;
      for (let i = 0; i < bossRolls; i++) {
        dropLootAt(e.x, e.y, 2.9, { source:'afterlight', rarity:'rare', tierBoost: 0.90 + (lb.afterlightTierBoost || 0), petIds: pets, dropMult, afterlightMods: alMods });
      }
      const bCurRolls = e.isTrueOldOne ? 2 : 1;
      for (let c = 0; c < bCurRolls; c++) dropAfterlightBaseCurrency(e.x, e.y, lb, dropMult, true, alMods);
      const bossUniqOdds = Math.min(0.92, (e.isTrueOldOne ? 0.75 : 0.55) * (alMods.uniqueMult > 1 ? 1.2 : 1));
      const bossLoot = makeItem(null, Math.random() < bossUniqOdds ? 'unique' : 'rare', areaItemLevel() + 2, 0.9 + (lb.afterlightTierBoost || 0) + (alMods.tierBoost || 0), { lootTier: e.isTrueOldOne ? 5 : 4, rarityBonus: 3.0, allowFractured: true, fracturedBonus: alMods.fracturedBonus || 0 });
      if (passesLootFilter({kind:'item', item:bossLoot})) {
        if (bossLoot.rarity === 'unique' && bossLoot.utier === 0) {
          audio?.playDrop?.(5, 0);
          showLootBanner(`\uE104 [AFTERLIGHT T0 UNIQUE] ${bossLoot.name}!`, 'text-yellow-300');
        } else if (bossLoot.rarity === 'rare' && bossLoot.lootTier === 5) {
          audio?.playT1Drop?.();
        } else {
          audio?.playDrop?.(4, bossLoot.utier ?? null);
        }
      }
      for (let d = 0; d < dropMult; d++) {
        const copy = d === 0 ? bossLoot : cloneDroppedItem(bossLoot);
        runtime.groundLoot.push({ kind:'item', item:copy, x:e.x, y:e.y, tx:e.x+(Math.random()-0.5)*56, ty:e.y+(Math.random()-0.5)*50, t:0 });
        recordDropFeed({ kind:'item', item:copy });
      }
      showLootBanner(`\uE132 ${e.name.toUpperCase()} VANQUISHED!${dropMult>1?` (${dropMult}× HOARD!)`:''}`, e.isTrueOldOne ? 'text-amber-300' : 'text-teal-300');
    }
  }
  if (e.isAbyssBoss && runtime.inAbyssDepths && runtime.depthsState && !runtime.depthsState.bossKilled) {
    runtime.depthsState.bossKilled = true;
    const ds = runtime.depthsState;
    const dropMult = Math.max(1, ds.dropMult || 1);
    const dPets = ds.blessedPets || [];
    const lb = getLeagueBonuses(dPets);
    const hoardRolls = 8 + (lb.abyssTroveRolls || 0);
    for (let i = 0; i < hoardRolls; i++) {
      dropLootAt(e.x, e.y, 2.8, { source:'abyss', rarity:'rare', tierBoost:1.05, petIds: dPets, dropMult });
    }
    const baseBossRare = makeItem(null, 'rare', areaItemLevel() + 2, 1.0, { lootTier: Math.random() < 0.45 ? 5 : 4, rarityBonus: 3.0, allowFractured: true });
    if (passesLootFilter({kind:'item', item:baseBossRare})) {
      if (baseBossRare.lootTier === 5) audio?.playT1Drop?.();
      else audio?.playDrop?.(4);
    }
    for (let d = 0; d < dropMult; d++) {
      const twin = cloneDroppedItem(baseBossRare);
      runtime.groundLoot.push({ kind:'item', item:twin, x:e.x, y:e.y, tx:e.x+(Math.random()-0.5)*68, ty:e.y+(Math.random()-0.5)*58, t:0 });
      recordDropFeed({ kind:'item', item:twin });
    }
    const eyeAmt = (5 + Math.floor(Math.random() * 4)) * dropMult;
    if (passesLootFilter({kind:'currency', curId:'abyss_eye'})) audio.playDrop(CURRENCIES.abyss_eye.tier);
    runtime.groundLoot.push({ kind:'currency', curId:'abyss_eye', amt:eyeAmt, x:e.x, y:e.y, tx:e.x-28, ty:e.y+18, t:0 });
    recordCurrencyDrop('abyss_eye', eyeAmt);
    recordDropFeed({ kind:'currency', curId:'abyss_eye', amt:eyeAmt });
    if (passesLootFilter({kind:'currency', curId:'abyss_bone'})) audio.playDrop(CURRENCIES.abyss_bone.tier);
    runtime.groundLoot.push({ kind:'currency', curId:'abyss_bone', amt:2 * dropMult, x:e.x, y:e.y, tx:e.x-34, ty:e.y-16, t:0 });
    recordCurrencyDrop('abyss_bone', 2 * dropMult);
    recordDropFeed({ kind:'currency', curId:'abyss_bone', amt:2 * dropMult });
    if (passesLootFilter({kind:'currency', curId:'ancient_bone'})) audio.playDrop(CURRENCIES.ancient_bone.tier);
    runtime.groundLoot.push({ kind:'currency', curId:'ancient_bone', amt:dropMult, x:e.x, y:e.y, tx:e.x+32, ty:e.y-18, t:0 });
    recordCurrencyDrop('ancient_bone', dropMult);
    recordDropFeed({ kind:'currency', curId:'ancient_bone', amt:dropMult });
    const lr = Math.random();
    const gemCid = balanceBonusOrb(lr < 0.50 ? 'energy_core' : 'exalted');
    if (passesLootFilter({kind:'currency', curId:gemCid})) audio.playDrop(CURRENCIES[gemCid].tier);
    runtime.groundLoot.push({ kind:'currency', curId:gemCid, amt:dropMult, x:e.x, y:e.y, tx:e.x+28, ty:e.y+18, t:0 });
    recordCurrencyDrop(gemCid, dropMult);
    recordDropFeed({ kind:'currency', curId:gemCid, amt:dropMult });
    ds.exitPortal = { x: e.x, y: e.y };
    runtime.effects.push({ type:'nova', x:e.x, y:e.y, r:175, life:0.55, maxLife:0.55, color:'#34d399' });
    recordLeagueQuestProgress('abyss', 'abyssKills', 1);
    recordLeagueQuestProgress('abyss', 'abyssLiches', 1);
    recordLeagueQuestProgress('abyss', 'abyssMaxTier', runtime.mapTier || 1, 'max');
    awardLeaguePoint('abyss', `\uE109 ABYSSAL LICH SLAIN!${dropMult>1?` (${dropMult}× HOARD!)`:''}`);
    showLootBanner('\uE10A RETURN PORTAL OPENED! Press [F] or [T] to Return to Map!', 'text-cyan-300');
    saveGame();
  }
  if (e.isRealmBoss) onBossRealmBossKilled(e);
  if (e.isOutlaw) onOutlawEnemyKilled(e);
  if (e.overrealmRole) onOverrealmKill(e);
}
