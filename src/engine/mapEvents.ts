import { CURRENCIES } from '../data/currencies';

import {
  ROGUE_EXILE_NAMES,
  SHRINES,
  SHRINE_AURA_RADIUS,
  STRONGBOX_RARITY_META,
  rollRandomShrineId,
  rollStrongboxMods
} from '../data/mapEvents';

import { getLeagueBonuses, spawnLeagueMob } from './leagues/shared';

import { dropStrongboxLoot } from './loot';

import { isWalkable } from './mapGen';

import { findEnemiesNear } from './spatial';

import { audio } from '../render/audio';

import { saveGame } from '../state/save';

import { avoidsSlow, getPlayerStats } from '../state/stats';

import { runtime, state } from '../state/store';

import { recordMapEventRun } from '../state/tracker';

import { showLootBanner, updateHUD } from '../ui/hud';

import { hideStrongboxTooltipIfActive } from '../ui/tooltip';

import { spawnFloater, spawnParticles } from './update';



function findWalkableOffset(cx: number, cy: number, minR: number, maxR: number): { x: number; y: number } {
  for (let tries = 0; tries < 10; tries++) {
    const ang = Math.random() * Math.PI * 2;
    const rad = minR + Math.random() * (maxR - minR);
    const tx = cx + Math.cos(ang) * rad;
    const ty = cy + Math.sin(ang) * rad;
    if (isWalkable(tx, ty)) return { x: tx, y: ty };
  }
  return { x: cx, y: cy };
}

function getMapMobPool(): string[] {
  const pool = runtime.biome?.mobs;
  return Array.isArray(pool) && pool.length ? pool : ['skeleton', 'cultist', 'construct'];
}

function grantShrineBuffToPlayer(shrineId: string, durationMult: number, isBonus = false) {
  const def = SHRINES[shrineId];
  if (!def) return;
  const maxT = def.duration * durationMult;
  if (!runtime.activeShrines) runtime.activeShrines = {};
  runtime.activeShrines[shrineId] = { id: shrineId, t: maxT, maxT };
  spawnFloater(
    runtime.player.x,
    runtime.player.y - (isBonus ? 58 : 38),
    `${isBonus ? '\uE100 ECHO: ' : ''}${def.icon} ${def.name.toUpperCase()} (${Math.round(maxT)}s)`,
    def.color,
    true
  );
}

export function claimShrine(shrine: any): boolean {
  if (!shrine || shrine.claimed) return false;
  shrine.claimed = true;
  recordMapEventRun('shrines');

  for (const e of runtime.enemies) {
    if (e && !e.rogueExile?.shrineBuff && e.shrineBuffId === shrine.shrineId) e.shrineBuffId = null;
  }

  const lb = getLeagueBonuses();
  const durMult = lb.shrineDurationMult || 1;
  grantShrineBuffToPlayer(shrine.shrineId, durMult, false);

  if ((lb.shrineBonusChance || 0) > 0 && Math.random() < lb.shrineBonusChance) {
    const bonusId = rollRandomShrineId(shrine.shrineId);
    grantShrineBuffToPlayer(bonusId, durMult, true);
  }

  const def = SHRINES[shrine.shrineId];
  const col = def?.color || '#38bdf8';
  runtime.effects.push({ type: 'nova', x: shrine.x, y: shrine.y, r: 190, life: 0.34, maxLife: 0.34, color: col });
  spawnParticles(shrine.x, shrine.y, col, 16);
  audio.playShrineClaim();
  return true;
}

function spawnStrongboxWave(box: any, packCount: number, extraRares = 0, spawnExile = false) {
  const mobPool = getMapMobPool();
  const mobsPerPack = 3 + Math.floor(Math.random() * 2);
  let spawnedCount = 0;

  for (let pIdx = 0; pIdx < packCount; pIdx++) {
    const mobType = mobPool[Math.floor(Math.random() * mobPool.length)];
    for (let k = 0; k < mobsPerPack; k++) {
      const pos = findWalkableOffset(box.x, box.y, 90, 180);
      const rar = (pIdx === 0 && k === 0) ? 'rare' : (k === 1 && Math.random() < 0.45 ? 'magic' : 'normal');
      spawnLeagueMob(pos.x, pos.y, mobType, rar, { strongboxId: box.id });
      spawnedCount++;
    }
  }

  for (let r = 0; r < extraRares; r++) {
    const mobType = mobPool[Math.floor(Math.random() * mobPool.length)];
    const pos = findWalkableOffset(box.x, box.y, 95, 175);
    spawnLeagueMob(pos.x, pos.y, mobType, 'rare', { strongboxId: box.id });
    spawnedCount++;
  }

  if (spawnExile) {
    const exileName = ROGUE_EXILE_NAMES[Math.floor(Math.random() * ROGUE_EXILE_NAMES.length)];
    const mobType = mobPool[Math.floor(Math.random() * mobPool.length)];
    const pos = findWalkableOffset(box.x, box.y, 100, 170);
    spawnLeagueMob(pos.x, pos.y, mobType, 'rare', {
      strongboxId: box.id,
      isLeagueBoss: true,
      customName: `Rogue Exile: ${exileName}`
    });
    spawnedCount++;
  }

  return spawnedCount;
}

export function openStrongbox(box: any): boolean {
  if (!box || box.state !== 'closed') return false;
  box.state = 'ambush';
  if (runtime.hoveredStrongboxId === box.id) {
    runtime.hoveredStrongboxId = null;
    hideStrongboxTooltipIfActive();
  }
  audio.playStrongboxOpen();

  const mods = box.mods || [];
  const hasIceNova = mods.some((m: any) => m.id === 'mod_ice_nova');
  const hasFireNova = mods.some((m: any) => m.id === 'mod_fire_nova');
  const hasFreeze = mods.some((m: any) => m.id === 'mod_freeze');
  const hasExtraRares = mods.some((m: any) => m.id === 'mod_extra_rares');
  const hasBossGuard = mods.some((m: any) => m.id === 'mod_boss_guard');
  const hasStream = mods.some((m: any) => m.id === 'mod_stream');

  const tier = runtime.mapTier || 1;
  const hazardDmg = Math.round((140 + tier * 55) * (1 + (runtime.mapStats?.dmg || 0) / 100));

  if (hasIceNova) {
    runtime.effects.push({
      type: 'telegraph', x: box.x, y: box.y, r: 170, life: 1.1, maxLife: 1.1,
      dmg: hazardDmg, color: '#38bdf8', dmgType: 'cold', source: 'Strongbox Ice Nova', chillPlayer: true
    });
  }
  if (hasFireNova) {
    runtime.effects.push({
      type: 'telegraph', x: box.x, y: box.y, r: 170, life: 1.1, maxLife: 1.1,
      dmg: hazardDmg * 1.15, color: '#f97316', dmgType: 'fire', source: 'Strongbox Explosion', burnPlayer: true
    });
  }
  if (hasFreeze) {
    const p = runtime.player;
    const st = getPlayerStats();
    const isImmune = !!(st.shrineImpenetrable || st.purityImmune || st.uniques?.has('kaoms_roots'));
    if (!isImmune && !avoidsSlow(st)) {
      p.freezeT = Math.max(p.freezeT || 0, 1.5);
      spawnFloater(p.x, p.y - 44, '\uE10C FROZEN!', '#7dd3fc', true);
    } else {
      spawnFloater(p.x, p.y - 44, '\uE105 FREEZE IMMUNE', '#94a3b8', false);
    }
  }

  const basePacks = 3 + (Math.random() < 0.45 ? 1 : 0);
  const guards = spawnStrongboxWave(box, basePacks, hasExtraRares ? 3 : 1, hasBossGuard);
  box.guardsRemaining = guards;
  if (hasStream) {
    box.streamPending = true;
    box.streamTimer = 2.5;
  } else {
    box.streamPending = false;
    box.streamTimer = 0;
  }
  spawnFloater(box.x, box.y - 40, '\uE103 AMBUSH!', '#ef4444', true);
  return true;
}

export function craftStrongbox(boxId: string, orbId: string): boolean {
  if (runtime.mode !== 'map') return false;
  const box = (runtime.strongboxes || []).find(b => b.id === boxId && b.state === 'closed');
  if (!box) return false;
  if (Math.hypot(box.x - runtime.player.x, box.y - runtime.player.y) > 160) {
    showLootBanner('Move closer to Strongbox to craft it.', 'text-amber-300');
    return false;
  }
  if ((state.currencies?.[orbId] || 0) < 1) return false;

  if (orbId === 'alchemy' && box.rarity === 'normal') {
    state.currencies.alchemy--;
    box.rarity = 'rare';
    box.mods = rollStrongboxMods('rare');
  } else if (orbId === 'regal' && box.rarity === 'magic') {
    const choices = rollStrongboxMods('rare').filter(m => !box.mods.some(old => old.id === m.id));
    if (!choices.length) return false;
    box.mods.push(choices[Math.floor(Math.random() * choices.length)]);
    box.rarity = 'rare';
    state.currencies.regal--;
  } else if (orbId === 'chaos' && (box.rarity === 'rare' || box.rarity === 'magic')) {
    state.currencies.chaos--;
    box.mods = rollStrongboxMods(box.rarity);
  } else {
    return false;
  }

  const rMeta = STRONGBOX_RARITY_META[box.rarity];
  spawnFloater(box.x, box.y - 42, `${CURRENCIES[orbId]?.icon || '✦'} ${rMeta?.label || box.rarity}!`, rMeta?.color || '#facc15', true);
  audio.playDrop(2);
  updateHUD();
  saveGame();
  return true;
}

export function updateStrongboxesAndShrines(dt: number) {
  const p = runtime.player;

  // 1. Update Shrines (Monster Aura + Walk-over Claim)
  if (Array.isArray(runtime.shrines) && runtime.shrines.length) {
    for (const sh of runtime.shrines) {
      if (sh.claimed) continue;
      if (Math.hypot(sh.x - p.x, sh.y - p.y) <= 38) {
        claimShrine(sh);
        continue;
      }
      const nearMobs = findEnemiesNear(sh.x, sh.y, SHRINE_AURA_RADIUS, 60);
      for (const e of nearMobs) {
        if (!e || e.dead || e.inStasis || e.isDummy) continue;
        if (!e.rogueExile?.shrineBuff) e.shrineBuffId = sh.shrineId;
      }
    }
    // Strip aura cleanly from monsters that walked outside every unclaimed shrine radius
    for (const e of runtime.enemies) {
      if (!e || e.dead || e.rogueExile?.shrineBuff || !e.shrineBuffId) continue;
      const inAny = runtime.shrines.some(sh => !sh.claimed && sh.shrineId === e.shrineBuffId && Math.hypot(e.x - sh.x, e.y - sh.y) <= SHRINE_AURA_RADIUS);
      if (!inAny) e.shrineBuffId = null;
    }
  }

  // 2. Update Active Player Shrine Timers
  if (runtime.activeShrines) {
    for (const [sid, buff] of Object.entries(runtime.activeShrines)) {
      if (!buff) { delete runtime.activeShrines[sid]; continue; }
      buff.t -= dt;
      if (buff.t <= 0) delete runtime.activeShrines[sid];
    }
  }

  // 3. Update Ambush Strongboxes (Stream waves + Guard Unlock + Tamper-Proof Reopen)
  if (Array.isArray(runtime.strongboxes) && runtime.strongboxes.length) {
    const lb = getLeagueBonuses();
    for (const box of runtime.strongboxes) {
      if (box.state !== 'ambush') continue;
      if (box.streamPending) {
        box.streamTimer = (box.streamTimer || 0) - dt;
        if (box.streamTimer <= 0) {
          box.streamPending = false;
          spawnStrongboxWave(box, 2, 0, false);
          spawnFloater(box.x, box.y - 46, '\uE101 REINFORCEMENTS!', '#fb923c', false);
        }
      }
      let remaining = 0;
      for (const e of runtime.enemies) {
        if (e && !e.dead && !e.inStasis && !e.isDummy && e.strongboxId === box.id) remaining++;
      }
      box.guardsRemaining = remaining;
      if (remaining === 0 && !box.streamPending) {
        dropStrongboxLoot(box);
        recordMapEventRun('strongboxes');
        spawnParticles(box.x, box.y, '#facc15', 22);
        audio.playStrongboxUnlock();
        if (!box.reopenedOnce && (lb.strongboxReopenChance || 0) > 0 && Math.random() < lb.strongboxReopenChance) {
          box.reopenedOnce = true;
          box.state = 'closed';
          spawnFloater(box.x, box.y - 60, '\uE131 TAMPER-PROOF: RE-SEALED!', '#f59e0b', true);
        } else {
          box.state = 'opened';
        }
      }
    }
  }
}

export function tryInteractMapEventNearby(): boolean {
  if (runtime.mode !== 'map') return false;
  const p = runtime.player;

  let bestShrine: any = null;
  let bestShrineDist = 110;
  for (const sh of (runtime.shrines || [])) {
    if (sh.claimed) continue;
    const d = Math.hypot(sh.x - p.x, sh.y - p.y);
    if (d <= bestShrineDist) {
      bestShrineDist = d;
      bestShrine = sh;
    }
  }

  let bestBox: any = null;
  let bestBoxDist = 110;
  for (const box of (runtime.strongboxes || [])) {
    if (box.state !== 'closed') continue;
    const d = Math.hypot(box.x - p.x, box.y - p.y);
    if (d <= bestBoxDist) {
      bestBoxDist = d;
      bestBox = box;
    }
  }

  if (bestShrine && (!bestBox || bestShrineDist <= bestBoxDist)) {
    return claimShrine(bestShrine);
  }
  if (bestBox) {
    return openStrongbox(bestBox);
  }
  return false;
}
