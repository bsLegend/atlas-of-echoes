import { CURRENCIES, shouldPlayCurrencySound } from '../../data/currencies';

import { LEGION_REWARDS } from '../../data/leagues';

import { UNIQUE_TIERS } from '../../data/uniques';

import { awardLeaguePoint, getLeagueBonuses, recordLeagueQuestProgress, spawnLeagueMob } from './shared';

import { cloneDroppedItem, dropLootAt } from '../loot';

import { isWalkable } from '../mapGen';

import { rollLeagueDropProc } from '../pactspirits';

import { rebuildSpatial } from '../spatial';

import { audio } from '../../render/audio';

import { makeItem } from '../../state/items';

import { saveGame } from '../../state/save';

import { runtime } from '../../state/store';

import { recordCurrencyDrop, recordLeagueRun } from '../../state/tracker';

import { recordDropFeed, showLootBanner, triggerDivineAlert, updateHUD } from '../../ui/hud';



export function dropLegionReward(x, y, rewardType = 'currency', opts: Record<string, any> = {}) {
  const dropMult = Math.max(1, Math.round(opts.dropMult || 1));
  const pets = opts.petIds || [];
  const lb = typeof getLeagueBonuses === 'function' ? getLeagueBonuses(pets) : {};
  const tierBoost = (lb.legionTierBoost || 0) + (opts.tierBoost || 0);
  const rolls = 1 + (lb.legionExtraReward || 0);

  for (let i = 0; i < rolls; i++) {
    const ox = x + (Math.random() - 0.5) * 38, oy = y + (Math.random() - 0.5) * 38;
    if (rewardType === 'splinter') {
      const amt = (2 + Math.floor(Math.random() * 3)) * dropMult;
      audio?.playDrop?.(CURRENCIES.legion_splinter.tier);
      runtime.groundLoot.push({ kind:'currency', curId:'legion_splinter', amt, x, y, tx:ox, ty:oy, t:0 });
      recordCurrencyDrop('legion_splinter', amt);
      recordDropFeed({ kind:'currency', curId:'legion_splinter', amt });
    } else if (rewardType === 'gem') {
      const cid = Math.random() < 0.025 ? 'coc_gem' : 'uncut_gem';
      if (cid === 'coc_gem') triggerDivineAlert('👑 [LEGION GEM] CAST ON CRIT SUPPORT! 👑', 'text-yellow-300');
      audio?.playDrop?.(CURRENCIES[cid].tier, cid === 'coc_gem' ? 0 : null);
      runtime.groundLoot.push({ kind:'currency', curId:cid, amt:dropMult, x, y, tx:ox, ty:oy, t:0 });
      recordCurrencyDrop(cid, dropMult);
      recordDropFeed({ kind:'currency', curId:cid, amt:dropMult });
    } else if (rewardType === 'jeweller') {
      const jr = Math.random();
      const cid = jr < 0.02 ? 'jeweller_perfect' : jr < 0.16 ? 'jeweller_greater' : 'jeweller_lesser';
      if (cid === 'jeweller_perfect') triggerDivineAlert("💎 [LEGION] PERFECT JEWELLER'S ORB!", 'text-yellow-200');
      audio?.playDrop?.(CURRENCIES[cid].tier);
      runtime.groundLoot.push({ kind:'currency', curId:cid, amt:dropMult, x, y, tx:ox, ty:oy, t:0 });
      recordCurrencyDrop(cid, dropMult);
      recordDropFeed({ kind:'currency', curId:cid, amt:dropMult });
    } else if (rewardType === 'unique') {
      dropLootAt(x, y, 2.4, { source:'legion', rarity:'unique', tierBoost: tierBoost + 0.5, petIds: pets, dropMult });
      const baseUniq = makeItem(null, 'unique', runtime.monsterLevel + 1, tierBoost + 0.4);
      const ut = UNIQUE_TIERS[baseUniq.utier ?? 3];
      audio?.playDrop?.(ut.id <= 1 ? 5 : 3, baseUniq.utier);
      if (baseUniq.utier === 0) triggerDivineAlert(`👑 [LEGION T0 UNIQUE] ${baseUniq.name}!`, 'text-yellow-300');
      for (let d = 0; d < dropMult; d++) {
        const it = d === 0 ? baseUniq : cloneDroppedItem(baseUniq);
        runtime.groundLoot.push({ kind:'item', item:it, x, y, tx:ox + d*12, ty:oy + d*10, t:0 });
        recordDropFeed({ kind:'item', item:it });
      }
    } else if (rewardType === 'armor') {
      dropLootAt(x, y, 2.2, { source:'legion', rarity:'rare', tierBoost: tierBoost + 0.35, petIds: pets, dropMult });
    } else {
      const cr = Math.random();
      const cid = cr < (lb.legionApex ? 0.08 : 0.03) ? 'divine' : cr < 0.34 ? 'exalted' : cr < 0.72 ? 'chaos' : (Math.random() < 0.5 ? 'alchemy' : 'scouring');
      if (cid === 'divine') { audio?.playDivineDrop?.(); triggerDivineAlert('✦ [LEGION] DIVINE ORB DROPPED! ✦', 'text-amber-100'); }
      else if (shouldPlayCurrencySound(cid)) audio?.playDrop?.(CURRENCIES[cid].tier);
      runtime.groundLoot.push({ kind:'currency', curId:cid, amt:dropMult, x, y, tx:ox, ty:oy, t:0 });
      recordCurrencyDrop(cid, dropMult);
      recordDropFeed({ kind:'currency', curId:cid, amt:dropMult });
    }
  }
}

export function activateLegionMonolith(lg) {
  if (!lg || lg.state !== 'dormant') return false;
  const proc = (typeof rollLeagueDropProc === 'function') ? rollLeagueDropProc('legion', lg.x, lg.y) : { mult: 1, pets: [] };
  lg.blessedPets = proc.pets;
  lg.dropMult = proc.mult;
  const lgLb = getLeagueBonuses(lg.blessedPets);
  const dur = 13 + (lgLb.legionDur || 0);
  lg.radius = Math.max(lg.radius || 0, 720);
  lg.state = 'stasis';
  lg.timer = dur;
  lg.maxTimer = dur;

  const rewardPool = ['currency', 'unique', 'gem', 'jeweller', 'splinter', 'armor'];
  const breakDiv = 1 + (lgLb.legionBreakMult || 0);
  const packCount = Math.max(8, Math.round(10 * (1 + (lgLb.legionDensity || 0))));
  const sgtTarget = 5 + (lgLb.legionSergeants || 0);
  let spawnedCount = 0;
  let sgtsPlaced = 0;

  const findWalkableSpotNear = (minR, maxR, baseAng, arcSpan) => {
    for (let tries = 0; tries < 14; tries++) {
      const ang = baseAng + (Math.random() - 0.5) * arcSpan;
      const dist = minR + Math.random() * Math.max(40, maxR - minR);
      const tx = lg.x + Math.cos(ang) * dist, ty = lg.y + Math.sin(ang) * dist;
      if (isWalkable(tx, ty)) return { x: tx, y: ty };
    }
    for (let tries = 0; tries < 10; tries++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 60 + Math.random() * 140;
      const tx = lg.x + Math.cos(ang) * dist, ty = lg.y + Math.sin(ang) * dist;
      if (isWalkable(tx, ty)) return { x: tx, y: ty };
    }
    return { x: lg.x, y: lg.y };
  };

  for (let pIdx = 0; pIdx < packCount; pIdx++) {
    const faction = pIdx % 2 === 0 ? 'karui' : 'templar';
    const baseAng = faction === 'karui' ? 0 : Math.PI;
    const anchor = findWalkableSpotNear(110, lg.radius * 0.85, baseAng, Math.PI * 0.92);
    const packSize = 6 + (pIdx % 3); // Dense packs of 6-8 soldiers
    for (let k = 0; k < packSize; k++) {
      const jAng = (k / packSize) * Math.PI * 2 + Math.random() * 0.35;
      const jDist = k === 0 ? 0 : (20 + Math.random() * 44);
      let sx = anchor.x + Math.cos(jAng) * jDist, sy = anchor.y + Math.sin(jAng) * jDist;
      if (!isWalkable(sx, sy)) { sx = anchor.x; sy = anchor.y; }
      const isSgt = (k === 0 && sgtsPlaced < sgtTarget) || (sgtsPlaced < sgtTarget && pIdx >= packCount - 2 && k === 1);
      if (isSgt) sgtsPlaced++;
      const rar = isSgt ? 'rare' : (k <= 2 ? 'magic' : 'normal');
      const mt = faction === 'karui' ? (k % 3 === 0 ? 'juggernaut' : 'vanguard') : (k % 3 === 0 ? 'archer' : 'cultist');
      const rewardType = isSgt ? rewardPool[(sgtsPlaced - 1) % rewardPool.length] : null;
      const rw = rewardType ? LEGION_REWARDS[rewardType] : null;
      const mob = spawnLeagueMob(sx, sy, mt, rar, {
        isLegion: true,
        legionId: lg.id,
        legionFaction: faction,
        inStasis: true,
        brokenOut: false,
        isLegionSergeant: isSgt,
        rewardType,
        customName: isSgt ? `Legion Sergeant (${rw?.label || 'Reward'})` : undefined
      });
      const stasisHp = Math.max(10, Math.round((mob.maxHp * (isSgt ? 0.55 : 0.32)) / breakDiv));
      mob.stasisHp = stasisHp;
      mob.maxStasisHp = stasisHp;
      spawnedCount++;
    }
  }

  // Stationary War Hoards in stasis
  const hoardCnt = 3 + (lgLb.legionHoards || 0);
  for (let h = 0; h < hoardCnt; h++) {
    const pos = findWalkableSpotNear(140, lg.radius * 0.72, (h / hoardCnt) * Math.PI * 2 + 0.45, Math.PI * 0.5);
    const rType = rewardPool[(h * 2 + 1) % rewardPool.length];
    const hMob = spawnLeagueMob(pos.x, pos.y, 'golem', 'normal', {
      isLegion: true,
      legionId: lg.id,
      isLegionHoard: true,
      inStasis: true,
      brokenOut: false,
      rewardType: rType,
      mods: [],
      customName: `War Hoard (${(LEGION_REWARDS[rType] || LEGION_REWARDS.currency).label})`
    });
    const hStasis = Math.max(12, Math.round((hMob.maxHp * 0.42) / breakDiv));
    hMob.stasisHp = hStasis;
    hMob.maxStasisHp = hStasis;
    hMob.r = 18;
    spawnedCount++;
  }

  // Optional Timeless General Boss
  if (lgLb.legionGeneral || Math.random() < 0.28) {
    const gPos = findWalkableSpotNear(220, Math.min(440, lg.radius * 0.65), Math.random() * Math.PI * 2, Math.PI);
    const genName = Math.random() < 0.5 ? 'General Marceus Lioneye' : 'Viper Napuatzi';
    const gMob = spawnLeagueMob(gPos.x, gPos.y, 'juggernaut', 'rare', {
      isLegion: true,
      legionId: lg.id,
      legionFaction: 'templar',
      isLegionGeneral: true,
      isLeagueBoss: true,
      inStasis: true,
      brokenOut: false,
      rewardType: Math.random() < 0.5 ? 'unique' : 'currency',
      customName: genName
    });
    const gStasis = Math.max(30, Math.round((gMob.maxHp * 0.35) / breakDiv));
    gMob.stasisHp = gStasis;
    gMob.maxStasisHp = gStasis;
    spawnedCount++;
  }

  lg.totalSpawned = spawnedCount;
  recordLeagueQuestProgress('legion', 'legionOpened', 1);
  recordLeagueRun('legion', 'started');
  audio.playRitualBell();
  showLootBanner(
    lg.dropMult > 1 ? `⚔️ TIMELESS MONOLITH SHATTERED! (${lg.dropMult}× ALL DROPS! Break Foes Out!)` : '⚔️ TIMELESS MONOLITH AWAKENED! Break Frozen Armies & Hoards!',
    'text-amber-300'
  );
  updateHUD(); saveGame();
  return true;
}

export function releaseLegionStasis(lg, earlyBreak = false) {
  if (!lg || lg.state !== 'stasis') return false;
  lg.state = 'combat';
  lg.timer = 0;
  let releasedMobs = 0;
  for (const e of runtime.enemies) {
    if (!e.isLegion || e.legionId !== lg.id) continue;
    if (!e.brokenOut) {
      e.dead = true; // Never broken out: fades back into timeless stasis
      continue;
    }
    if (e.isLegionHoard) {
      lg.hoards.push({ id: e.id, x: e.x, y: e.y, rewardType: e.rewardType || 'currency', opened: false });
      e.dead = true;
      continue;
    }
    e.inStasis = false;
    releasedMobs++;
  }
  rebuildSpatial();
  audio?.playBreachOpen?.();
  runtime.effects.push({ type:'nova', x:lg.x, y:lg.y, r:Math.min(260, (lg.radius || 720) * 0.4), life:0.42, maxLife:0.42, color:'#fbbf24' });
  showLootBanner(
    releasedMobs > 0 || lg.hoards.length > 0
      ? (earlyBreak
        ? `⚔️ FULL BREAKOUT! ${releasedMobs} Warriors Awakened Early • ${lg.hoards.length} War Hoards Freed!`
        : `⚔️ STASIS SHATTERED! ${releasedMobs} Warriors Awakened • ${lg.hoards.length} War Hoards Freed!`)
      : '⚔️ Timeless Stasis Expired (Break out foes faster next time!)',
    'text-amber-300'
  );
  if (releasedMobs === 0) {
    lg.state = 'done';
    recordLeagueQuestProgress('legion', 'legionCompleted', 1);
    recordLeagueRun('legion', 'completed');
    recordLeagueQuestProgress('legion', 'legionMaxTier', runtime.mapTier || 1, 'max');
    awardLeaguePoint('legion', '⚔️ LEGION ENCOUNTER CLEARED!');
    updateHUD(); saveGame();
  }
  return true;
}

export function openLegionHoard(lg, h) {
  if (!h || h.opened) return false;
  h.opened = true;
  const pets = lg?.blessedPets || [];
  const dropMult = Math.max(1, lg?.dropMult || 1);
  dropLegionReward(h.x, h.y, h.rewardType || 'currency', { petIds: pets, dropMult, tierBoost: 0.25 });
  const spl = (2 + Math.floor(Math.random() * 3)) * dropMult;
  audio?.playDrop?.(CURRENCIES.legion_splinter.tier);
  runtime.groundLoot.push({ kind:'currency', curId:'legion_splinter', amt:spl, x:h.x, y:h.y, tx:h.x + 20, ty:h.y + 14, t:0 });
  recordCurrencyDrop('legion_splinter', spl);
  recordDropFeed({ kind:'currency', curId:'legion_splinter', amt:spl });
  runtime.effects.push({ type:'slam', x:h.x, y:h.y, r:85, life:0.32, maxLife:0.32, color:'#fbbf24' });
  recordLeagueQuestProgress('legion', 'legionHoards', 1);
  updateHUD(); saveGame();
  return true;
}
