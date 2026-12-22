import { rollPack } from '../../data/enemyArchetypes';
import { keyHints } from '../../ui/keyHints';
import type { LeagueArt } from '../../render/leagueArt';
import { updateDelirium } from './delirium';
import {
  ABYSS_CHEST_TYPES,
  AFTERLIGHT_COFFIN_TYPES,
  AFTERLIGHT_EVENTS,
  MAX_BREACH_RADIUS,
  MAX_CONCURRENT_BREACH_MOBS,
  rollAbyssChestType
} from '../../data/leagues';

import { openAbyssTrove } from './abyss';

import { activateAfterlightVigil, openAfterlightReliquary, spawnAfterlightBoss, spawnAfterlightWave, triggerAfterlightEvent } from './afterlight';

import { detonateExpeditionCharge, openExpeditionChest } from './expedition';

import { activateLegionMonolith, openLegionHoard, releaseLegionStasis } from './legion';

import { updateOutlaws } from './outlaw';
import { updateOverrealm } from './overrealm';

import { rollRitualOfferings } from './ritual';

import { awardLeaguePoint, getLeagueBonuses, recordLeagueQuestProgress, spawnLeagueMob } from './shared';

import { dropLootAt } from '../loot';

import { isWalkable } from '../mapGen';

import { startLeagueEncounter } from '../pactspirits';

import { spawnFloater } from '../update';

import { audio } from '../../render/audio';

import { saveGame } from '../../state/save';

import { runtime, state } from '../../state/store';

import { recordCurrencyDrop, recordLeagueRun } from '../../state/tracker';

import { recordDropFeed, showLootBanner, updateHUD } from '../../ui/hud';



function remainingBreachSlots(breachId: number) {
  let slots = MAX_CONCURRENT_BREACH_MOBS;
  for (const e of runtime.enemies) {
    if (e.dead || !e.isBreach || e.breachId !== breachId) continue;
    slots--;
    if (slots === 0) break;
  }
  return slots;
}

export function updateLeagues(dt) {
  if (runtime.overrealm) {
    document.getElementById('leagueHudPill').classList.add('hidden');
    updateOverrealm(dt);
    return;
  }
  const p = runtime.player;
  updateDelirium(dt);
  let hudMsg = '';
  let hudLeague: LeagueArt;

  if (runtime.inAbyssDepths && runtime.depthsState) {
    const aliveDepths = runtime.enemies.filter(e => !e.dead).length;
    hudLeague = 'abyss';
    hudMsg = runtime.depthsState.bossKilled
      ? `Abyssal Depths Cleared • Use Portal / [F] / [T] to Return`
      : `Abyssal Depths Subrealm • ${aliveDepths} Abominations Left`;
  } else if (runtime.bossRealm) {
    const br = runtime.bossRealm;
    if (!br.arenaEntered && !br.bossKilled && br.bossArena) {
      if (Math.hypot(p.x - br.bossArena.x, p.y - br.bossArena.y) <= br.bossArena.radiusPx - 80) {
        br.arenaEntered = true;
        audio.playBreachOpen?.();
        showLootBanner(
          `${br.icon} ENTERED ${br.bossName.toUpperCase()}'S ARENA!`,
          br.id === 'breach' ? 'text-purple-300' : 'text-amber-300'
        );
      }
    }
    const aliveRealm = runtime.enemies.filter(e => !e.dead).length;
    hudLeague = br.id === 'breach' ? 'breach' : 'legion';
    hudMsg = br.bossKilled
      ? `${br.name} Cleared • Return to Hideout [F] / [T]`
      : `${br.name} • Slay ${br.bossName} (${aliveRealm} Left)`;
  }

  // 1) BREACH (Strict 15-Second Hard Cap; Max 1050px Radius; Max 100 Concurrent Alive Mobs + League Pet 2x/3x ALL Drops)
  for (const br of runtime.leagues.breaches) {
    if (br.state === 'closed') {
      if (Math.hypot(p.x - br.x, p.y - br.y) < 48) {
        startLeagueEncounter('breach', br, proc => {
          br.state = 'open';
          br.elapsed = 0;
          recordLeagueQuestProgress('breach', 'breachOpened', 1);
          recordLeagueRun('breach', 'started');
          br.blessedPets = proc.pets;
          br.dropMult = proc.mult;
          const brLb = getLeagueBonuses(br.blessedPets);
          br.timer = Math.min(15, br.timer);
          br.maxTimer = br.timer;
          br.spawnCd = 0.22;
          audio.playBreachOpen();
          showLootBanner('\uE13B BREACH OPENED! (15s Max)', 'text-purple-300');
          const hCnt = 2 + (brLb.breachHands || 0);
          for (let k = 0; k < hCnt; k++) {
            const a = (k / hCnt) * Math.PI * 2 + 0.5, d = 110 + Math.random() * (br.maxR * 0.55);
            const hx = br.x + Math.cos(a) * d, hy = br.y + Math.sin(a) * d;
            if (isWalkable(hx, hy)) br.hands.push({ x: hx, y: hy, opened: false });
          }
          // Immediate opening Breach swarm spread across zone (clamped to MAX_CONCURRENT_BREACH_MOBS)
          const initCnt = Math.min(Math.round(10 * (1 + (brLb.breachDensity || 0))), remainingBreachSlots(br.id));
          const nextMob = rollPack(['weaver','stalker','cultist','bats']);
          for (let k = 0; k < initCnt; k++) {
            let sx = null, sy = null;
            for (let tries = 0; tries < 4; tries++) {
              const a = (k / Math.max(1, initCnt)) * Math.PI * 2 + Math.random() * 0.4 + tries * 0.9;
              const d = tries >= 2 ? (55 + (k % 3) * 35) : (85 + (k % 4) * 55);
              const tx = br.x + Math.cos(a) * d, ty = br.y + Math.sin(a) * d;
              if (isWalkable(tx, ty)) { sx = tx; sy = ty; break; }
            }
            if (sx === null && isWalkable(br.x, br.y)) { sx = br.x; sy = br.y; }
            if (sx !== null) {
              const mt = nextMob();
              spawnLeagueMob(sx, sy, mt, k < 1 ? 'rare' : (k < 4 ? 'magic' : 'normal'), { isBreach:true, breachId:br.id });
            }
          }
        });
      }
    } else if (br.state === 'open') {
      const brLb = getLeagueBonuses(br.blessedPets || []);
      br.elapsed = (br.elapsed || 0) + dt;
      br.timer = Math.min(br.timer - dt, Math.max(0, 15 - br.elapsed));
      // Expand Breach up to MAX_BREACH_RADIUS (1050px) until time runs out (15s max)
      br.radius = Math.min(MAX_BREACH_RADIUS, br.radius + 126 * (1 + (brLb.breachRadius || 0)) * dt);
      br.spawnCd -= dt * (1 + (brLb.breachRate || 0));
      const slots = br.spawnCd <= 0 ? remainingBreachSlots(br.id) : 0;
      if (slots > 0) {
        br.spawnCd = 0.24;
        const packN = Math.min(
          Math.round((4 + Math.random() * 2) * (1 + (brLb.breachDensity || 0))),
          slots
        );
        const maxSpread = Math.max(150, br.radius * 0.92);
        const minSpread = Math.min(95, maxSpread * 0.20);
        const nextMob = rollPack(['weaver','stalker','cultist','bats']);
        for (let k = 0; k < packN; k++) {
          let sx = null, sy = null;
          for (let tries = 0; tries < 5; tries++) {
            const a = Math.random() * Math.PI * 2;
            const rDist = minSpread + Math.sqrt(Math.random()) * Math.max(40, maxSpread - minSpread);
            const tx = br.x + Math.cos(a) * rDist, ty = br.y + Math.sin(a) * rDist;
            if (isWalkable(tx, ty) && (tries >= 3 || Math.hypot(tx - p.x, ty - p.y) >= 135)) {
              sx = tx; sy = ty; break;
            }
          }
          if (sx === null) {
            const a = Math.random() * Math.PI * 2;
            const bx = br.x + Math.cos(a) * Math.min(110, br.radius * 0.55), by = br.y + Math.sin(a) * Math.min(110, br.radius * 0.55);
            if (isWalkable(bx, by)) { sx = bx; sy = by; }
          }
          if (sx !== null) {
            const mt = nextMob();
            spawnLeagueMob(sx, sy, mt, Math.random()<0.12?'rare':(Math.random()<0.30?'magic':'normal'), { isBreach:true, breachId:br.id });
          }
        }
      }
      if (!br.bossSpawned && brLb.breachBoss && br.timer < br.maxTimer * 0.55) {
        br.bossSpawned = true;
        const ang = Math.random() * Math.PI * 2;
        const bx = p.x + Math.cos(ang) * 165, by = p.y + Math.sin(ang) * 165;
        spawnLeagueMob(isWalkable(bx,by)?bx:p.x, isWalkable(bx,by)?by:p.y, 'weaver', 'rare', {
          isBreach:true, breachId:br.id, isLeagueBoss:true, customName:'Esh, Breachlord Echo'
        });
        spawnFloater(p.x, p.y - 38, '\uE13B BREACHLORD APPEARED!', '#e879f9', true);
      }
      br.hands.forEach(h => {
        if (!h.opened && Math.hypot(p.x - h.x, p.y - h.y) < 42) {
          h.opened = true;
          recordLeagueQuestProgress('breach', 'breachHands', 1);
          dropLootAt(h.x, h.y, 1.75, { source:'breach', rarity:'magic', petIds: br.blessedPets || [], dropMult: br.dropMult || 1 });
          if (Math.random() < 0.35) dropLootAt(h.x + (Math.random()-0.5)*16, h.y + (Math.random()-0.5)*16, 1.75, { source:'breach', rarity:'magic', petIds: br.blessedPets || [], dropMult: br.dropMult || 1 });
        }
      });
      hudLeague = 'breach';
      hudMsg = `Breach: ${Math.max(0, Math.ceil(br.timer))}s/15s • Radius ${Math.round(br.radius)}/${MAX_BREACH_RADIUS}px • ${br.kills} Kills${(br.dropMult||1)>1?` • ${br.dropMult}× DROPS`:''}`;
      if (br.elapsed >= 15 || br.timer <= 0) {
        br.timer = 0;
        br.state = 'closing';
        const dup = Math.max(1, br.dropMult || 1);
        const splinters = Math.max(1, Math.round((1 + br.kills / 18) * (1 + (brLb.breachSplinter || 0)))) * dup;
        state.currencies.breach_splinter = (state.currencies.breach_splinter || 0) + splinters;
        recordCurrencyDrop('breach_splinter', splinters);
        recordDropFeed({ kind:'currency', curId:'breach_splinter', amt:splinters });
        recordLeagueQuestProgress('breach', 'breachCompleted', 1);
        recordLeagueRun('breach', 'completed');
        recordLeagueQuestProgress('breach', 'breachMaxTier', runtime.mapTier || 1, 'max');
        awardLeaguePoint('breach', `\uE13B BREACH CLOSED (+${splinters} Splinters${dup>1?` • ${dup}× PET!`:''})`);
        updateHUD(); saveGame();
      }
    } else if (br.state === 'closing') {
      br.radius -= 260 * dt;
      if (br.radius <= 0) { br.radius = 0; br.state = 'done'; }
    }
  }

  // 2) ABYSS (Longer 4+ Pit Chain, 2-Wave Pits, Rich Trove & 40%/65% Abyssal Depths Subrealm!)
  for (const ab of runtime.leagues.abysses) {
    if (ab.state === 'dormant') {
      if (Math.hypot(p.x - ab.headX, p.y - ab.headY) < 95) {
        startLeagueEncounter('abyss', { x: ab.headX, y: ab.headY }, proc => {
          ab.state = 'traveling';
          ab.pitIdx = 1;
          ab.runnerCd = 0.25;
          recordLeagueRun('abyss', 'started');
          ab.blessedPets = proc.pets;
          ab.dropMult = proc.mult;
          audio.playAbyssCrack();
          showLootBanner('\uE139 AN ABYSSAL CHASM AWAKENS!', 'text-emerald-300');
        });
      }
    } else if (ab.state === 'traveling') {
      const target = ab.pts[ab.pitIdx];
      if (!target) { ab.state = 'done'; continue; }
      const dx = target.x - ab.headX, dy = target.y - ab.headY, dist = Math.hypot(dx, dy);
      ab.runnerCd = (ab.runnerCd || 0) - dt;
      if (ab.runnerCd <= 0) {
        ab.runnerCd = 0.35;
        const nextMob = rollPack(['stalker','bats','juggernaut']);
        for (let r = 0; r < 3; r++) {
          const rAng = Math.random() * Math.PI * 2;
          const rx = ab.headX + Math.cos(rAng) * (40 + r * 20), ry = ab.headY + Math.sin(rAng) * (40 + r * 20);
          if (isWalkable(rx, ry)) {
            spawnLeagueMob(rx, ry, nextMob(), Math.random()<0.3?'magic':'normal', { isAbyss:true, abyssId:ab.id });
          }
        }
      }
      if (dist < 16) {
        ab.headX = target.x; ab.headY = target.y;
        ab.trail.push({ x: target.x, y: target.y });
        ab.state = 'fighting';
        ab.waveSpawned = false;
        ab.pitWave = 0;
      } else {
        ab.headX += (dx / dist) * 185 * dt;
        ab.headY += (dy / dist) * 185 * dt;
        const last = ab.trail[ab.trail.length - 1];
        if (Math.hypot(ab.headX - last.x, ab.headY - last.y) > 22) ab.trail.push({ x: ab.headX, y: ab.headY });
      }
      hudLeague = 'abyss';
      hudMsg = `Abyss Pit ${ab.pitIdx}/${ab.pts.length - 1} (Follow the Chasm)`;
    } else if (ab.state === 'fighting') {
      const abLb = getLeagueBonuses(ab.blessedPets || []);
      const emp = ab.empoweredLevel || 0;
      const isFinal = ab.pitIdx >= ab.pts.length - 1;
      if (!ab.waveSpawned) {
        ab.waveSpawned = true;
        ab.pitWave = 1;
        const cnt = Math.round((14 + ab.pitIdx * 4 + emp * 2) * (1 + (abLb.abyssDensity || 0)));
        const nextMob = rollPack(['stalker','juggernaut','bats','golem']);
        for (let k = 0; k < cnt; k++) {
          const a = (k / cnt) * Math.PI * 2, rad = 54 + (k % 4) * 28;
          const sx = ab.headX + Math.cos(a) * rad, sy = ab.headY + Math.sin(a) * rad;
          const rar = k <= (1 + Math.min(2, emp)) ? 'rare' : (k < 6 + emp ? 'magic' : 'normal');
          spawnLeagueMob(isWalkable(sx,sy)?sx:ab.headX, isWalkable(sx,sy)?sy:ab.headY, nextMob(), rar, { isAbyss:true, abyssId:ab.id });
        }
      }
      const alive = runtime.enemies.filter(e => !e.dead && e.abyssId === ab.id).length;
      if (ab.pitWave === 1 && alive <= 4) {
        ab.pitWave = 2;
        const cnt2 = Math.round((10 + ab.pitIdx * 3 + emp) * (1 + (abLb.abyssDensity || 0)));
        const nextMob = rollPack(['stalker','weaver','juggernaut','golem']);
        for (let k = 0; k < cnt2; k++) {
          const a = (k / cnt2) * Math.PI * 2 + 0.3, rad = 60 + (k % 3) * 30;
          const sx = ab.headX + Math.cos(a) * rad, sy = ab.headY + Math.sin(a) * rad;
          spawnLeagueMob(isWalkable(sx,sy)?sx:ab.headX, isWalkable(sx,sy)?sy:ab.headY, nextMob(), k<(2 + Math.floor(emp/2))?'rare':(k<5?'magic':'normal'), { isAbyss:true, abyssId:ab.id });
        }
        if (isFinal && (abLb.abyssSpire || Math.random() < 0.50)) {
          spawnLeagueMob(ab.headX, ab.headY, 'golem', 'rare', { isAbyss:true, abyssId:ab.id, isLeagueBoss:true, customName:'Stygian Spire' });
          spawnFloater(ab.headX, ab.headY - 36, '\uE139 STYGIAN SPIRE!', '#4ade80', true);
        }
      }
      const aliveNow = runtime.enemies.filter(e => !e.dead && e.abyssId === ab.id).length;
      hudLeague = 'abyss';
      hudMsg = `Abyss Pit ${ab.pitIdx}/${ab.pts.length - 1}${emp>0?` (Lv.${emp} Fed)`:''}: ${aliveNow} Defenders Left`;
      if (aliveNow === 0) {
        if (ab.pitIdx < ab.pts.length - 1) {
          ab.pitIdx++; ab.state = 'traveling';
          audio.playAbyssCrack();
        } else {
          const depthsChance = 0.40 + (abLb.abyssApex ? 0.25 : 0);
          if (Math.random() < depthsChance) {
            ab.state = 'depths_portal';
            ab.depthsPortal = { x: ab.headX, y: ab.headY, entered: false, locked: false, dropMult: ab.dropMult || 1, blessedPets: ab.blessedPets || [] };
            audio.playAbyssCrack(); audio.playDrop(4);
            spawnFloater(ab.headX, ab.headY - 40, '\uE10A ABYSSAL DEPTHS PORTAL!', '#34d399', true);
            showLootBanner('\uE139 ABYSSAL DEPTHS OPENED! Press [F] to Descend!', 'text-emerald-300');
          } else {
            const ct = rollAbyssChestType();
            const cm = ABYSS_CHEST_TYPES[ct] || ABYSS_CHEST_TYPES.trove;
            ab.state = 'trove';
            ab.trove = { x: ab.headX, y: ab.headY, opened: false, chestType: ct };
            spawnFloater(ab.headX, ab.headY - 34, `${cm.icon} ${cm.name.toUpperCase()}!`, cm.color, true);
          }
        }
      }
    } else if (ab.state === 'trove' && ab.trove && !ab.trove.opened) {
      if (Math.hypot(p.x - ab.trove.x, p.y - ab.trove.y) < 48) openAbyssTrove(ab);
    } else if (ab.state === 'depths_portal' && ab.depthsPortal && !ab.depthsPortal.entered && !ab.depthsPortal.locked) {
      hudLeague = 'abyss';
      hudMsg = 'Abyssal Depths Portal Open Nearby ([F] to Descend)';
    }
  }

  // 3) RITUAL (Larger 460px Arena + Denser 32/42/52 Waves)
  for (const rt of runtime.leagues.rituals) {
    if (rt.state === 'active') {
      const rtLb = getLeagueBonuses(rt.blessedPets || []);
      const dx = p.x - rt.x, dy = p.y - rt.y, dist = Math.hypot(dx, dy);
      if (dist > rt.r - 16) {
        p.x = rt.x + (dx / dist) * (rt.r - 16);
        p.y = rt.y + (dy / dist) * (rt.r - 16);
      }
      const waveAlive = runtime.enemies.filter(e => !e.dead && e.ritualWaveId === rt.id).length;
      if (rt.waveCd > 0) {
        rt.waveCd -= dt;
        if (rt.waveCd <= 0) {
          const cnt = Math.round((22 + rt.wave * 10) * (1 + (rtLb.ritualPack || 0)));
          const nextMob = rollPack(runtime.biome.mobs);
          for (let k = 0; k < cnt; k++) {
            const a = (k / cnt) * Math.PI * 2 + (k % 2) * 0.12, rad = rt.r * (0.26 + (k % 5) * 0.15);
            let sx = rt.x + Math.cos(a) * rad, sy = rt.y + Math.sin(a) * rad;
            if (!isWalkable(sx, sy)) { sx = rt.x + Math.cos(a) * 90; sy = rt.y + Math.sin(a) * 90; }
            const mt = nextMob();
            const rar = (k < 2 || (k === 2 && rt.wave >= 2)) ? 'rare' : (k < Math.floor(cnt * 0.35) ? 'magic' : 'normal');
            spawnLeagueMob(isWalkable(sx,sy)?sx:rt.x, isWalkable(sx,sy)?sy:rt.y, mt, rar, { ritualWaveId:rt.id });
          }
          if (rt.wave === rt.maxWaves && rtLb.ritualBoss) {
            spawnLeagueMob(rt.x, rt.y - 110, 'juggernaut', 'rare', { ritualWaveId:rt.id, isLeagueBoss:true, customName:'Blood Champion' });
          }
        }
      } else if (waveAlive === 0) {
        if (rt.wave < rt.maxWaves) {
          rt.wave++;
          rt.waveCd = 0.8;
          spawnFloater(rt.x, rt.y - 40, `\uE106 WAVE ${rt.wave}/${rt.maxWaves}`, '#fb7185', true);
        } else {
          rt.state = 'done';
          runtime.ritual.activeAltarId = null;
          runtime.ritual.completed++;
          rollRitualOfferings();
          recordLeagueQuestProgress('ritual', 'ritualCompleted', 1);
          recordLeagueRun('ritual', 'completed');
          recordLeagueQuestProgress('ritual', 'ritualMaxTier', runtime.mapTier || 1, 'max');
          awardLeaguePoint('ritual', '\uE106 RITUAL COMPLETE! Press [G] for Favors');
          updateHUD(); saveGame();
        }
      }
      hudLeague = 'ritual';
      hudMsg = `Blood Ritual Wave ${rt.wave}/${rt.maxWaves} • Tribute: ${runtime.ritual.tribute}`;
    }
  }

  // 4) LEGION (Timeless Monolith Stasis Breakout -> Awakened Army Combat & War Hoards)
  for (const lg of (runtime.leagues.legions || [])) {
    if (lg.state === 'dormant') {
      if (Math.hypot(p.x - lg.x, p.y - lg.y) < 54) activateLegionMonolith(lg);
    } else if (lg.state === 'stasis') {
      lg.timer = Math.max(0, lg.timer - dt);
      hudLeague = 'legion';
      hudMsg = `Legion Stasis: ${Math.ceil(lg.timer)}s • Broken Out: ${lg.brokenCount}/${lg.totalSpawned}${(lg.dropMult||1)>1?` • ${lg.dropMult}× DROPS`:''}`;
      const anyStillFrozen = runtime.enemies.some(e => !e.dead && e.isLegion && e.legionId === lg.id && e.inStasis && !e.brokenOut);
      if (lg.timer <= 0 || !anyStillFrozen) {
        releaseLegionStasis(lg, lg.timer > 0 && !anyStillFrozen);
      }
    } else if (lg.state === 'combat') {
      const alive = runtime.enemies.filter(e => !e.dead && e.isLegion && e.legionId === lg.id && !e.inStasis).length;
      hudLeague = 'legion';
      hudMsg = `Legion Combat: ${alive} Awakened Left • Hoards: ${(lg.hoards||[]).filter(h=>!h.opened).length}`;
      if (alive === 0) {
        lg.state = 'done';
        const lgLb = getLeagueBonuses(lg.blessedPets || []);
        const dup = Math.max(1, lg.dropMult || 1);
        const spl = Math.max(1, Math.round((2 + (lg.kills || 0) / 14) * (1 + (lgLb.legionSplinter || 0)))) * dup;
        state.currencies.legion_splinter = (state.currencies.legion_splinter || 0) + spl;
        recordCurrencyDrop('legion_splinter', spl);
        recordDropFeed({ kind:'currency', curId:'legion_splinter', amt:spl });
        recordLeagueQuestProgress('legion', 'legionCompleted', 1);
        recordLeagueRun('legion', 'completed');
        recordLeagueQuestProgress('legion', 'legionMaxTier', runtime.mapTier || 1, 'max');
        awardLeaguePoint('legion', `\uE101 LEGION CLEARED (+${spl} Timeless Splinters${dup>1?` • ${dup}× PET!`:''})`);
        updateHUD(); saveGame();
      }
    }
    if (lg.state === 'combat' || lg.state === 'done') {
      (lg.hoards || []).forEach(h => {
        if (!h.opened && Math.hypot(p.x - h.x, p.y - h.y) < 50) openLegionHoard(lg, h);
      });
    }
  }

  // 5) EXPEDITION (Auto-Chain Detonator -> Sequential Remnant/Runic/Chest Excavation -> Kalguuran Exchange)
  for (const ex of (runtime.leagues.expeditions || [])) {
    if (ex.state === 'detonating') {
      ex.blastTimer -= dt;
      if (ex.blastTimer <= 0) {
        if (ex.blastIdx < (ex.explosives || []).length) {
          detonateExpeditionCharge(ex, ex.blastIdx);
          ex.blastIdx++;
          ex.blastTimer = 0.55;
        }
        if (ex.blastIdx >= (ex.explosives || []).length) {
          ex.state = 'combat';
        }
      }
      hudLeague = 'expedition';
      hudMsg = `Expedition Detonating: ${Math.min(ex.blastIdx, (ex.explosives||[]).length)}/${(ex.explosives||[]).length} • ${ex.activeMods.length} Remnants${(ex.dropMult||1)>1?` • ${ex.dropMult}× DROPS`:''}`;
    } else if (ex.state === 'combat') {
      const alive = runtime.enemies.filter(e => !e.dead && e.isExpedition && e.expeditionId === ex.id).length;
      const unopened = (ex.chests || []).filter(c => c.unearthed && !c.opened).length;
      hudLeague = 'expedition';
      hudMsg = `Expedition: ${alive} Runics Left • ${unopened} Chests Unearthed${(ex.dropMult||1)>1?` • ${ex.dropMult}× DROPS`:''}`;
      if (alive === 0) {
        ex.state = 'done';
        const exLb = getLeagueBonuses(ex.blessedPets || []);
        const dup = Math.max(1, ex.dropMult || 1);
        const bonusArt = Math.max(2, Math.round((3 + (ex.activeMods?.length || 0)) * (1 + (exLb.expeditionArtifacts || 0)))) * dup;
        state.currencies.expedition_artifact = (state.currencies.expedition_artifact || 0) + bonusArt;
        recordCurrencyDrop('expedition_artifact', bonusArt);
        recordDropFeed({ kind:'currency', curId:'expedition_artifact', amt:bonusArt });
        recordLeagueQuestProgress('expedition', 'expeditionCompleted', 1);
        recordLeagueRun('expedition', 'completed');
        recordLeagueQuestProgress('expedition', 'expeditionMaxTier', runtime.mapTier || 1, 'max');
        awardLeaguePoint('expedition', `\uE124 EXPEDITION CLEARED (+${bonusArt} Artifacts • Press [X] for Exchange${dup>1?` • ${dup}× PET!`:''})`);
        updateHUD(); saveGame();
      }
    }
    if (ex.state === 'detonating' || ex.state === 'combat' || ex.state === 'done') {
      (ex.chests || []).forEach(ch => {
        if (ch.unearthed && !ch.opened && Math.hypot(p.x - ch.x, p.y - ch.y) < 48) openExpeditionChest(ex, ch);
      });
    }
  }

  // 6) AFTERLIGHT (Torchlight: Infinite Rite of Vigil — Lantern Procession, Clear-Speed Wraith Waves, Golden Wraiths, Anomalies & Reliquary)
  for (const al of (runtime.leagues.afterlights || [])) {
    const alLb = getLeagueBonuses(al.blessedPets || []);
    const cMeta = AFTERLIGHT_COFFIN_TYPES[al.coffinType] || AFTERLIGHT_COFFIN_TYPES.standard;
    if (al.state === 'dormant') {
      if (Math.hypot(al.x - p.x, al.y - p.y) < 95) {
        activateAfterlightVigil(al);
      }
    } else if (al.state === 'escort') {
      const distToCoffin = Math.hypot(p.x - al.curX, p.y - al.curY);
      al.inAura = distToCoffin <= (al.auraR || 700);
      al.timer -= dt;
      if (al.inAura && al.pts && al.pts.length > 1) {
        const totalSegs = al.pts.length - 1;
        const speedMul = (1.5 * (1 + (alLb.afterlightSpeed || 0))) * dt / 5.5;
        al.segT += speedMul;
        while (al.segT >= 1 && al.segIdx < totalSegs - 1) {
          al.segT -= 1;
          al.segIdx++;
        }
        if (al.segIdx >= totalSegs - 1 && al.segT >= 1) {
          al.segT = 1;
        }
        const aPt = al.pts[al.segIdx], bPt = al.pts[Math.min(totalSegs, al.segIdx + 1)];
        al.curX = aPt.x + (bPt.x - aPt.x) * al.segT;
        al.curY = aPt.y + (bPt.y - aPt.y) * al.segT;
        al.progress = Math.max(al.progress || 0, Math.min(1, (al.segIdx + al.segT) / totalSegs));
      }

      const aliveWraiths = runtime.enemies.filter(e => !e.dead && e.isAfterlight && e.afterlightId === al.id).length;
      const surgeRate = (aliveWraiths <= 6 ? 2.5 : 1.0) * (1 + (alLb.afterlightSurge || 0));
      al.waveCd -= dt * surgeRate;
      if (al.waveCd <= 0 && aliveWraiths < 38) {
        spawnAfterlightWave(al, false);
        al.waveCd = 3.4;
      }

      const isNoble = al.coffinType !== 'standard';
      if (!al.anomalyDone && al.progress >= 0.38) {
        al.anomalyDone = true;
        if (Math.random() < (isNoble ? 0.32 : 0.22)) triggerAfterlightEvent(al);
      }
      if (!al.secondEventDone && al.progress >= 0.72) {
        al.secondEventDone = true;
        if (Math.random() < (isNoble ? 0.22 : 0.14)) triggerAfterlightEvent(al);
      }

      if (al.progress >= 1 || al.timer <= 0) {
        al.state = 'finale';
        const rollBoss = alLb.afterlightBoss || Math.random() < (isNoble ? 0.70 : 0.45);
        if (rollBoss) spawnAfterlightBoss(al, alLb);
        else spawnAfterlightWave(al, false);
      }
      const pct = Math.round((al.progress || 0) * 100);
      const evTags = (al.activeEvents || []).map((id: string) => AFTERLIGHT_EVENTS[id] ? `${AFTERLIGHT_EVENTS[id].icon} ${AFTERLIGHT_EVENTS[id].short}` : '').filter(Boolean).join(', ');
      hudLeague = 'afterlight';
      hudMsg = `Afterlight Vigil (${cMeta.name}): ${pct}% • ${Math.max(0, Math.ceil(al.timer))}s • ${al.inAura ? 'Escorting' : 'PAUSED (Enter Aura)'}${al.purgeCount ? ` • ${al.purgeCount} Purged` : ''}${evTags ? ` • ${evTags}` : ''}${(al.dropMult||1)>1?` • ${al.dropMult}× DROPS`:''}`;
    } else if (al.state === 'finale') {
      const aliveFinal = runtime.enemies.filter(e => !e.dead && e.isAfterlight && e.afterlightId === al.id).length;
      const evTags = (al.activeEvents || []).map((id: string) => AFTERLIGHT_EVENTS[id] ? `${AFTERLIGHT_EVENTS[id].icon} ${AFTERLIGHT_EVENTS[id].short}` : '').filter(Boolean).join(', ');
      hudLeague = 'afterlight';
      hudMsg = `Afterlight Finale: Defeat ${aliveFinal} Remaining Wraith${aliveFinal===1?'':'s'}${evTags ? ` • ${evTags}` : ''}${(al.dropMult||1)>1?` • ${al.dropMult}× DROPS`:''}`;
      if (aliveFinal === 0) {
        al.reliquary = { x: al.curX, y: al.curY, opened: false };
        al.state = 'reward';
        audio?.playAfterlightBell?.();
        spawnFloater(al.curX, al.curY - 40, `${cMeta.icon} RELIQUARY UNLOCKED ${keyHints("[F]")}`, cMeta.color, true);
      }
    } else if (al.state === 'reward' && al.reliquary && !al.reliquary.opened) {
      hudLeague = 'afterlight';
      hudMsg = `Afterlight Reliquary Unlocked! Walk closer or [F] to claim`;
      if (Math.hypot(p.x - al.reliquary.x, p.y - al.reliquary.y) < 52) {
        openAfterlightReliquary(al);
      }
    }
  }

  const olHud = updateOutlaws(dt, p);
  if (olHud) {
    hudLeague = 'outlaw';
    hudMsg = olHud.replace(/^\uE108 /, '');
  }
  const door = runtime.leagues.overrealm?.[0];
  if (door && Math.hypot(p.x - door.x, p.y - door.y) < 130) {
    hudLeague = 'overrealm';
    hudMsg = '[F] Enter Overrealm · Kill before time runs out · [T] Return with loot';
  }

  const pill = document.getElementById('leagueHudPill');
  if (pill) {
    // Rewriting an unchanged class still makes the Tailwind runtime rescan the page.
    if (pill.classList.contains('hidden') === !!hudMsg) pill.classList.toggle('hidden', !hudMsg);
    if (hudMsg) {
      const badge = document.getElementById('leagueHudBadge') as HTMLImageElement;
      const src = './assets/leagues/' + hudLeague + '-badge.png';
      if (badge.getAttribute('src') !== src) badge.src = src;
      const label = document.getElementById('leagueHudText');
      hudMsg = keyHints(hudMsg);
      if (label.textContent !== hudMsg) label.textContent = hudMsg;
    }
  }
}
