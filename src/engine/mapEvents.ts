import { computeMonsterDamage, rollPack } from '../data/enemyArchetypes';
import { CURRENCIES } from '../data/currencies';

import {
  SHRINES,
  SHRINE_AURA_RADIUS,
  STRONGBOX_RARITY_META,
  canApplyOrbToStrongbox,
  divineStrongboxMods,
  rollRandomShrineId,
  rollSingleStrongboxMod,
  rollStrongboxMods
} from '../data/mapEvents';

import { getLeagueBonuses, spawnLeagueMob } from './leagues/shared';
import { currencyOpen } from './campaign/progress';

import { dropStrongboxLoot } from './loot';

import { isWalkable } from './mapGen';

import { spawnStrongboxExile } from './rogueExiles';

import { findEnemiesNear } from './spatial';

import { audio } from '../render/audio';

import { saveGame } from '../state/save';

import { avoidsSlow, getPlayerStats } from '../state/stats';

import { runtime, state } from '../state/store';

import { recordMapEventRun } from '../state/tracker';

import { showLootBanner, updateBarsHUD, updateHUD } from '../ui/hud';

import { hideStrongboxTooltipIfActive, showStrongboxTooltip } from '../ui/tooltip';

import type { StrongboxAmbushEvent, StrongboxEntity } from '../types';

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

interface StrongboxWaveOptions {
  extraRares?: number;
  magicPacks?: number;
  spawnExile?: boolean;
  onslaught?: boolean;
  skeletonCount?: number;
}

function applyGuardOnslaught(mob: any) {
  if (!mob) return;
  mob.speed = (mob.speed || 120) * 1.3;
  mob.atkSpeedMult = (mob.atkSpeedMult || 1) * 1.3;
  mob.dmg = (mob.dmg || 1) * 1.25;
}

function spawnStrongboxWave(box: any, packCount: number, opts: StrongboxWaveOptions = {}) {
  const mobPool = getMapMobPool();
  const mobsPerPack = 3 + Math.floor(Math.random() * 2);
  let spawnedCount = 0;
  const tagAndBuff = (mob: any) => {
    if (opts.onslaught) applyGuardOnslaught(mob);
    return mob;
  };

  for (let pIdx = 0; pIdx < packCount; pIdx++) {
    const nextMob = rollPack(mobPool);
    for (let k = 0; k < mobsPerPack; k++) {
      const pos = findWalkableOffset(box.x, box.y, 90, 180);
      const rar = (pIdx === 0 && k === 0) ? 'rare' : (k === 1 && Math.random() < 0.45 ? 'magic' : 'normal');
      tagAndBuff(spawnLeagueMob(pos.x, pos.y, nextMob(), rar, { strongboxId: box.id }));
      spawnedCount++;
    }
  }

  const magicPacks = opts.magicPacks || 0;
  for (let pIdx = 0; pIdx < magicPacks; pIdx++) {
    const nextMob = rollPack(mobPool);
    for (let k = 0; k < 4; k++) {
      const pos = findWalkableOffset(box.x, box.y, 95, 185);
      tagAndBuff(spawnLeagueMob(pos.x, pos.y, nextMob(), 'magic', { strongboxId: box.id }));
      spawnedCount++;
    }
  }

  const extraRares = opts.extraRares || 0;
  for (let r = 0; r < extraRares; r++) {
    const mobType = mobPool[Math.floor(Math.random() * mobPool.length)];
    const pos = findWalkableOffset(box.x, box.y, 95, 175);
    tagAndBuff(spawnLeagueMob(pos.x, pos.y, mobType, 'rare', { strongboxId: box.id }));
    spawnedCount++;
  }

  const skeletonCount = opts.skeletonCount || 0;
  for (let s = 0; s < skeletonCount; s++) {
    const pos = findWalkableOffset(box.x, box.y, 80, 165);
    const rar = s === 0 && Math.random() < 0.45 ? 'magic' : 'normal';
    tagAndBuff(spawnLeagueMob(pos.x, pos.y, 'skeleton', rar, { strongboxId: box.id }));
    spawnedCount++;
  }

  if (opts.spawnExile) {
    const pos = findWalkableOffset(box.x, box.y, 100, 170);
    tagAndBuff(spawnStrongboxExile(pos.x, pos.y, box.id));
    spawnedCount++;
  }

  return spawnedCount;
}

const STRONGBOX_HEX_CURSES: Array<{ kind: 'vulnerability' | 'elem_weak' | 'enfeeble'; label: string }> = [
  { kind: 'vulnerability', label: 'Vulnerability (+25% dmg taken)' },
  { kind: 'elem_weak', label: 'Elemental Weakness (-20% all res)' },
  { kind: 'enfeeble', label: 'Enfeeble (-15% dmg & speed)' }
];

export function openStrongbox(box: StrongboxEntity): boolean {
  if (!box || box.state !== 'closed') return false;
  box.state = 'ambush';
  if (runtime.hoveredStrongboxId === box.id) {
    runtime.hoveredStrongboxId = null;
    hideStrongboxTooltipIfActive();
  }
  audio.playStrongboxOpen();

  const mods = box.mods || [];
  const findMod = (id: string) => mods.find(m => m.id === id);
  const hasIceNova = !!findMod('mod_ice_nova');
  const hasFireNova = !!findMod('mod_fire_nova');
  const hasFirestorm = !!findMod('mod_firestorm');
  const hasLightning = !!findMod('mod_lightning_storm');
  const hasChaosBarrage = !!findMod('mod_chaos_barrage');
  const hasCaustic = !!findMod('mod_caustic_ground');
  const hasFreeze = !!findMod('mod_freeze');
  const hasIgnite = !!findMod('mod_ignite_activate');
  const hasCurse = !!findMod('mod_curse_hex');
  const guardPacksMod = findMod('mod_guard_packs');
  const guardMagicMod = findMod('mod_guard_magic');
  const extraRaresMod = findMod('mod_extra_rares');
  const hasBossGuard = !!findMod('mod_boss_guard');
  const hasStream = !!findMod('mod_stream');
  const hasOnslaught = !!findMod('mod_onslaught_guards');
  const hasSkeletons = !!findMod('mod_summon_skeletons');

  const tier = runtime.mapTier || 1;
  const hazardDmg = computeMonsterDamage({ tier, rarity: 'normal', archetype: 'melee', mapStats: runtime.mapStats });
  const p = runtime.player;
  const st = getPlayerStats();
  const ambushEvents: StrongboxAmbushEvent[] = [];

  if (hasIceNova) {
    runtime.effects.push({
      type: 'telegraph', x: box.x, y: box.y, r: 175, life: 1.1, maxLife: 1.1,
      dmg: hazardDmg, color: '#38bdf8', dmgType: 'cold', source: 'Strongbox Ice Nova', chillPlayer: true
    });
  }
  if (hasFireNova) {
    runtime.effects.push({
      type: 'telegraph', x: box.x, y: box.y, r: 175, life: 1.1, maxLife: 1.1,
      dmg: hazardDmg * 1.15, color: '#f97316', dmgType: 'fire', source: 'Strongbox Explosion', burnPlayer: true
    });
    runtime.hazards.push({ type: 'burn', x: box.x, y: box.y, r: 105, life: 8, maxLife: 8 });
  }
  if (hasFirestorm) {
    ambushEvents.push({ kind: 'firestorm', t: 0.45, interval: 0.45, remaining: 6, dmg: hazardDmg * 0.72 });
  }
  if (hasLightning) {
    ambushEvents.push({ kind: 'lightning', t: 0.55, interval: 0.55, remaining: 5, dmg: hazardDmg * 0.80 });
  }
  if (hasChaosBarrage) {
    ambushEvents.push({ kind: 'chaos_barrage', t: 0.35, interval: 1.1, remaining: 2, dmg: hazardDmg * 0.52 });
  }
  if (hasCaustic) {
    for (let i = 0; i < 3; i++) {
      const pos = findWalkableOffset(box.x, box.y, 45, 130);
      runtime.hazards.push({ type: 'caustic', x: pos.x, y: pos.y, r: 95, life: 12, maxLife: 12 });
    }
    spawnFloater(box.x, box.y - 54, '☠ CAUSTIC GROUND!', '#4ade80', false);
  }
  if (hasFreeze) {
    const isImmune = !!(st.shrineImpenetrable || st.purityImmune);
    if (!isImmune && !avoidsSlow(st)) {
      p.freezeT = Math.max(p.freezeT || 0, 1.5);
      spawnFloater(p.x, p.y - 44, '\uE10C FROZEN!', '#7dd3fc', true);
    } else {
      spawnFloater(p.x, p.y - 44, '\uE105 FREEZE IMMUNE', '#94a3b8', false);
    }
  }
  if (hasIgnite) {
    if (!st.purityImmune) {
      p.strongboxIgniteT = Math.max(p.strongboxIgniteT || 0, 4.0);
      spawnFloater(p.x, p.y - 58, '\uE107 IGNITED!', '#fb923c', true);
    } else {
      spawnFloater(p.x, p.y - 58, '\uE105 IGNITE IMMUNE', '#94a3b8', false);
    }
  }
  if (hasCurse) {
    if (!st.purityImmune && !st.shrineImpenetrable) {
      const picked = STRONGBOX_HEX_CURSES[Math.floor(Math.random() * STRONGBOX_HEX_CURSES.length)];
      p.strongboxCurse = { kind: picked.kind, label: picked.label, t: 10, maxT: 10 };
      spawnFloater(p.x, p.y - 72, `Hex: ${picked.kind.replace('_', ' ').toUpperCase()}!`, '#c084fc', true);
    } else {
      spawnFloater(p.x, p.y - 72, '\uE105 CURSE IMMUNE', '#94a3b8', false);
    }
  }

  const basePacks = 2 + (Math.random() < 0.45 ? 1 : 0) + (guardPacksMod?.val || 0);
  const magicPacks = guardMagicMod?.val || 0;
  const extraRares = 1 + (extraRaresMod?.val || 0);
  const guards = spawnStrongboxWave(box, basePacks, {
    extraRares,
    magicPacks,
    spawnExile: hasBossGuard,
    onslaught: hasOnslaught
  });
  box.guardsRemaining = guards;

  if (hasStream) {
    ambushEvents.push({ kind: 'stream', t: 2.2, interval: 2.2, remaining: 2, onslaught: hasOnslaught });
  }
  if (hasSkeletons) {
    ambushEvents.push({ kind: 'skeletons', t: 1.5, interval: 2.0, remaining: 2, onslaught: hasOnslaught });
  }
  box.ambushEvents = ambushEvents;
  box.streamPending = ambushEvents.some(ev => ev.kind === 'stream' || ev.kind === 'skeletons');
  box.streamTimer = box.streamPending ? 2.2 : 0;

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
  if ((state.currencies?.[orbId] || 0) < 1 || !currencyOpen(state, orbId)) return false;
  if (!canApplyOrbToStrongbox(box, orbId)) return false;

  box.mods = Array.isArray(box.mods) ? box.mods : [];
  let bannerMsg: string | null = null;
  let bannerCls = 'text-amber-300';

  if (orbId === 'transmute') {
    state.currencies.transmute--;
    if (box.rarity === 'normal') {
      box.rarity = 'magic';
      box.mods = rollStrongboxMods('magic', box.boxType);
    } else if (box.rarity === 'magic' && box.mods.length < 2) {
      const added = rollSingleStrongboxMod(box);
      if (added) box.mods.push(added);
      else box.mods = rollStrongboxMods('magic', box.boxType);
    } else {
      box.mods = rollStrongboxMods('magic', box.boxType);
    }
  } else if (orbId === 'alchemy') {
    state.currencies.alchemy--;
    box.rarity = 'rare';
    box.mods = rollStrongboxMods('rare', box.boxType);
  } else if (orbId === 'regal') {
    const added = rollSingleStrongboxMod({ ...box, rarity: 'rare' });
    if (!added) return false;
    state.currencies.regal--;
    box.rarity = 'rare';
    box.mods.push(added);
  } else if (orbId === 'chaos') {
    state.currencies.chaos--;
    box.mods = rollStrongboxMods('rare', box.boxType);
  } else if (orbId === 'exalted') {
    const added = rollSingleStrongboxMod(box);
    if (!added) return false;
    state.currencies.exalted--;
    box.mods.push(added);
  } else if (orbId === 'scouring') {
    state.currencies.scouring--;
    box.rarity = 'normal';
    box.mods = [];
  } else if (orbId === 'annulment') {
    if (!box.mods.length) return false;
    state.currencies.annulment--;
    const idx = Math.floor(Math.random() * box.mods.length);
    box.mods.splice(idx, 1);
  } else if (orbId === 'divine') {
    if (!divineStrongboxMods(box)) return false;
    state.currencies.divine--;
  } else if (orbId === 'vaal') {
    state.currencies.vaal--;
    box.corrupted = true;
    const outcome = Math.floor(Math.random() * 4);
    if (outcome === 0) {
      box.rarity = 'rare';
      const temp = { rarity: 'rare' as const, boxType: box.boxType, mods: [] as any[] };
      for (let i = 0; i < 3; i++) {
        const p = rollSingleStrongboxMod(temp, 'prefix');
        if (p) temp.mods.push(p);
      }
      for (let i = 0; i < 3; i++) {
        const s = rollSingleStrongboxMod(temp, 'suffix');
        if (s) temp.mods.push(s);
      }
      box.mods = temp.mods;
      bannerMsg = '\uE138 VAAL STRONGBOX: Reforged into a 6-mod Rare!';
      bannerCls = 'text-red-300';
    } else if (outcome === 1) {
      const toAdd = 1 + Math.floor(Math.random() * 2);
      let added = 0;
      for (let i = 0; i < toAdd && box.mods.length < 8; i++) {
        const m = rollSingleStrongboxMod(box, undefined, true);
        if (m) { box.mods.push(m); added++; }
      }
      if (box.mods.length >= 3) box.rarity = 'rare';
      else if (box.mods.length >= 1 && box.rarity === 'normal') box.rarity = 'magic';
      bannerMsg = `\uE138 VAAL STRONGBOX: Corrupted & added +${added} modifier${added === 1 ? '' : 's'}!`;
      bannerCls = 'text-red-300';
    } else if (outcome === 2) {
      const gearTypes = new Set(['box_armor', 'box_blacksmith', 'box_jeweller', 'box_echo']);
      if (gearTypes.has(box.boxType) && !box.mods.some(m => m.id === 'mod_corrupted_loot')) {
        box.mods.push({
          id: 'mod_corrupted_loot',
          kind: 'reward',
          slot: 'suffix',
          group: 'suf_corrupt',
          name: 'Vaal-Touched Coffer',
          desc: 'Contained Gear is Corrupted with a Vaal Implicit (+50% IIR)',
          rewardIir: 50
        });
        bannerMsg = '\uE138 VAAL STRONGBOX: Contained Gear is Corrupted with Vaal Implicits!';
      } else {
        const existing = box.mods.find(m => m.id === 'mod_iiq');
        if (existing) {
          existing.val = (existing.val || 0) + 40;
          existing.desc = `+${existing.val}% Increased Quantity of Contained Items`;
        } else {
          box.mods.push({
            id: 'mod_vaal_surge',
            kind: 'reward',
            slot: 'suffix',
            group: 'suf_vaal_surge',
            name: 'Vaal Quantity Surge',
            desc: '+40% Increased Quantity of Contained Items',
            val: 40,
            rewardIiq: 40
          });
        }
        bannerMsg = '\uE138 VAAL STRONGBOX: +40% Increased Quantity Surge!';
      }
      if (box.rarity === 'normal') box.rarity = 'magic';
      bannerCls = 'text-rose-300';
    } else {
      bannerMsg = '\uE138 VAAL STRONGBOX: Corrupted (no modifier change).';
      bannerCls = 'text-red-300';
    }
  } else {
    return false;
  }

  if (bannerMsg) showLootBanner(bannerMsg, bannerCls);
  if (runtime.hoveredStrongboxId === box.id) {
    showStrongboxTooltip(box, runtime.mouse.x, runtime.mouse.y);
  }
  const rMeta = STRONGBOX_RARITY_META[box.rarity];
  spawnFloater(box.x, box.y - 42, `${CURRENCIES[orbId]?.icon || '✦'} ${rMeta?.label || box.rarity}!`, rMeta?.color || '#facc15', true);
  audio.playDrop(2);
  updateHUD();
  updateBarsHUD();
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
      if (Array.isArray(box.ambushEvents) && box.ambushEvents.length) {
        for (let ei = box.ambushEvents.length - 1; ei >= 0; ei--) {
          const ev = box.ambushEvents[ei];
          ev.t -= dt;
          if (ev.t > 0) continue;
          if (ev.kind === 'firestorm') {
            const ang = Math.random() * Math.PI * 2;
            const spread = Math.random() * 110;
            const { x: cx, y: cy } = Math.random() < 0.6 ? p : box;
            runtime.effects.push({
              type: 'telegraph', x: cx + Math.cos(ang) * spread, y: cy + Math.sin(ang) * spread,
              r: 78, life: 0.85, maxLife: 0.85, dmg: ev.dmg || 120,
              color: '#fb923c', dmgType: 'fire', source: 'Strongbox Firestorm', burnPlayer: true
            });
          } else if (ev.kind === 'lightning') {
            const ang = Math.random() * Math.PI * 2;
            const spread = Math.random() * 85;
            runtime.effects.push({
              type: 'telegraph', x: p.x + Math.cos(ang) * spread, y: p.y + Math.sin(ang) * spread,
              r: 72, life: 0.75, maxLife: 0.75, dmg: ev.dmg || 135,
              color: '#fde047', dmgType: 'light', source: 'Strongbox Lightning Storm'
            });
          } else if (ev.kind === 'chaos_barrage') {
            const count = 10;
            const baseAng = Math.random() * Math.PI * 2;
            for (let k = 0; k < count; k++) {
              const a = baseAng + (k / count) * Math.PI * 2;
              runtime.enemyProjs.push({
                x: box.x, y: box.y,
                vx: Math.cos(a) * 290, vy: Math.sin(a) * 290,
                r: 7, life: 2.2, maxLife: 2.2,
                dmg: ev.dmg || 95, dmgType: 'chaos', color: '#c084fc',
                spell: true, source: 'Strongbox Chaos Barrage', poison: true
              });
            }
            spawnFloater(box.x, box.y - 52, 'CHAOS BARRAGE!', '#c084fc', false);
          } else if (ev.kind === 'stream') {
            spawnStrongboxWave(box, 2, { onslaught: ev.onslaught });
            spawnFloater(box.x, box.y - 46, '\uE101 REINFORCEMENTS!', '#fb923c', false);
          } else if (ev.kind === 'skeletons') {
            spawnStrongboxWave(box, 0, { skeletonCount: 5, onslaught: ev.onslaught });
            spawnFloater(box.x, box.y - 46, 'SKELETONS RISE!', '#cbd5e1', false);
          }
          ev.remaining--;
          if (ev.remaining <= 0) box.ambushEvents.splice(ei, 1);
          else ev.t = ev.interval;
        }
      }
      box.streamPending = !!(box.ambushEvents && box.ambushEvents.some(ev => ev.kind === 'stream' || ev.kind === 'skeletons'));
      let remaining = 0;
      for (const e of runtime.enemies) {
        if (e && !e.dead && !e.inStasis && !e.isDummy && e.strongboxId === box.id) remaining++;
      }
      box.guardsRemaining = remaining;
      if (remaining === 0 && !box.streamPending) {
        box.ambushEvents = [];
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
