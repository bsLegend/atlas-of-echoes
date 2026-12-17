import { BIOMES } from '../../data/biomes';
import { TILE_SIZE } from '../../data/constants';
import { CURRENCIES } from '../../data/currencies';
import {
  EXP_MOD_IDS,
  OUTLAW_CHEST_TYPES,
  OUTLAW_RAID_EFFECTS,
  rollSyndicateSequence
} from '../../data/leagues';
import { awardLeaguePoint, getLeagueBonuses, recordLeagueQuestProgress, spawnLeagueMob } from './shared';
import { cloneDroppedItem, dropLootAt } from '../loot';
import { isWalkable } from '../mapGen';
import { rollLeagueDropProc } from '../pactspirits';
import { spawnFloater } from '../update';
import { audio } from '../../render/audio';
import { Engine3D } from '../../render/engine3d';
import { makeItem, normalizeItem, rebuildItemStats } from '../../state/items';
import { saveGame } from '../../state/save';
import { runtime, state } from '../../state/store';
import { recordDropFeed, showLootBanner, triggerDivineAlert, updateHUD } from '../../ui/hud';
import { closeModal, openModal } from '../../ui/modals/modalManager';

export function findOutlawItemByUid(uid: string | null) {
  if (!uid) return null;
  for (const s of Object.keys(state.equipped || {})) {
    if (state.equipped[s] && state.equipped[s]!.uid === uid) return { item: state.equipped[s]!, source: 'equipped', slot: s };
  }
  const idx = (state.inventory || []).findIndex(it => it && it.uid === uid);
  if (idx >= 0) return { item: state.inventory[idx], source: 'inventory', idx };
  return null;
}

export function isSequenceEligibleSlot(slot: string) {
  return slot === 'weapon' || slot === 'offhand';
}

export function dropOutlawCurrency(curId: string, amt: number, x: number, y: number, spread = 40) {
  const cur = CURRENCIES[curId];
  if (!cur || amt <= 0) return;
  audio?.playDrop?.(cur.tier);
  runtime.groundLoot.push({
    kind: 'currency', curId, amt,
    x, y,
    tx: x + (Math.random() - 0.5) * spread,
    ty: y + (Math.random() - 0.5) * spread,
    t: 0
  });
  recordDropFeed({ kind: 'currency', curId, amt });
}

export function rollExperimentalModId() {
  return EXP_MOD_IDS[Math.floor(Math.random() * EXP_MOD_IDS.length)];
}

export function createOutlawConvoy(id: number, x: number, y: number, lb: Record<string, any> = {}) {
  const pts = [{ x, y }];
  for (let seg = 0; seg < 4; seg++) {
    const prev = pts[pts.length - 1];
    let px = prev.x, py = prev.y;
    for (let tries = 0; tries < 24; tries++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 240 + Math.random() * 190;
      const tx = prev.x + Math.cos(ang) * dist;
      const ty = prev.y + Math.sin(ang) * dist;
      if (isWalkable(tx, ty)) { px = tx; py = ty; break; }
    }
    pts.push({ x: px, y: py });
  }
  const baseDur = 28 * (1 + (lb.outlawTimerBonus || 0));
  return {
    id,
    x, y,
    curX: x, curY: y,
    pts,
    segIdx: 0,
    segT: 0,
    progress: 0,
    state: 'dormant', // dormant -> choosing -> escort -> finale -> reward -> done
    timer: baseDur,
    maxTimer: baseDur,
    bountyLevel: 5,
    bountyOrder: null as any,
    wagonMaxHp: 1,
    wagonHp: 1,
    kills: 0,
    waveCd: 0.5,
    bonusSupplied: false,
    finaleSpawned: false,
    chests: [] as any[],
    blessedPets: [] as string[],
    dropMult: 1
  };
}

export function activateOutlawConvoy(cv: any) {
  if (!cv || cv.state !== 'dormant') return false;
  cv.state = 'choosing';
  const proc = (typeof rollLeagueDropProc === 'function') ? rollLeagueDropProc('outlaw', cv.x, cv.y) : { mult: 1, pets: [] };
  cv.blessedPets = proc.pets;
  cv.dropMult = proc.mult;

  const shuffled = [...OUTLAW_RAID_EFFECTS].sort(() => Math.random() - 0.5).slice(0, 3);
  runtime.outlawPendingConvoyId = cv.id;
  runtime.outlawPendingChoices = shuffled;
  audio?.playOutlawSiren?.();
  spawnFloater(cv.x, cv.y - 36, '🪙 CARJACK BOUNTY 5!', '#fbbf24', true);
  openModal('outlaw_bounty');
  return true;
}

export function chooseOutlawBountyOrder(convoyId: number, effectId: string) {
  const cv = (runtime.leagues?.outlaws || []).find((c: any) => c.id === convoyId);
  if (!cv || cv.state !== 'choosing') {
    closeModal();
    return false;
  }
  const eff = OUTLAW_RAID_EFFECTS.find(e => e.id === effectId) || OUTLAW_RAID_EFFECTS[0];
  cv.bountyOrder = eff;
  cv.state = 'escort';
  cv.waveCd = 0.25;
  runtime.outlawPendingConvoyId = null;
  runtime.outlawPendingChoices = null;
  closeModal();

  const lb = getLeagueBonuses(cv.blessedPets || []);
  recordLeagueQuestProgress('outlaw', 'outlawCarjacks', 1);

  // Spawn initial armored TOWER Wagon entity (fleeing/escorted target along path)
  const wagon = spawnLeagueMob(cv.curX, cv.curY, 'golem', 'rare', {
    isOutlaw: true, outlawId: cv.id, outlawRole: 'wagon', customName: 'TOWER Armored Transport'
  });
  wagon.hp *= 2.4;
  wagon.maxHp = wagon.hp;
  wagon.speed = 65 * (eff.speedMult || 1);
  wagon.outlawDrMult = eff.drMult || 1;
  cv.wagonHp = wagon.hp;
  cv.wagonMaxHp = wagon.maxHp;

  // Initial Fleeing Couriers + Enforcer Guard
  const packMul = 1 + (lb.outlawPack || 0);
  const courierCnt = Math.round(6 * packMul);
  for (let k = 0; k < courierCnt; k++) {
    const a = (k / Math.max(1, courierCnt)) * Math.PI * 2;
    const gx = cv.curX + Math.cos(a) * 90, gy = cv.curY + Math.sin(a) * 90;
    if (!isWalkable(gx, gy)) continue;
    spawnLeagueMob(gx, gy, k % 2 === 0 ? 'stalker' : 'archer', k < 2 ? 'magic' : 'normal', {
      isOutlaw: true, outlawId: cv.id, outlawRole: 'courier', customName: 'TOWER Contraband Courier'
    });
  }
  const enfCnt = 1 + Math.round(lb.outlawExtraEnforcers || 0) + (eff.extraEscorts || 0);
  for (let k = 0; k < enfCnt; k++) {
    const a = (k / Math.max(1, enfCnt)) * Math.PI * 2 + 0.5;
    const gx = cv.curX + Math.cos(a) * 110, gy = cv.curY + Math.sin(a) * 110;
    if (!isWalkable(gx, gy)) continue;
    spawnLeagueMob(gx, gy, 'vanguard', 'rare', {
      isOutlaw: true, outlawId: cv.id, outlawRole: 'enforcer', customName: 'TOWER Syndicate Enforcer'
    });
  }

  showLootBanner(
    `🪙 CARJACK STARTED: ${eff.name.toUpperCase()}!${cv.dropMult > 1 ? ` (${cv.dropMult}× DROPS!)` : ''}`,
    'text-amber-300'
  );
  updateHUD();
  return true;
}

function spawnOutlawChestSet(cv: any, lb: Record<string, any>) {
  const baseCnt = 2 + (lb.outlawExtraChests || 0) + (cv.bountyOrder?.extraChests || 0);
  cv.chests = [];
  for (let k = 0; k < baseCnt; k++) {
    const ang = (k / Math.max(1, baseCnt)) * Math.PI * 2 + 0.4;
    const dist = 42 + (k % 2) * 26;
    let cx = cv.curX + Math.cos(ang) * dist;
    let cy = cv.curY + Math.sin(ang) * dist;
    if (!isWalkable(cx, cy)) { cx = cv.curX; cy = cv.curY; }
    const cType = k === 0 ? 'bounty_gold' : (k % 2 === 1 ? 'bounty_silver' : 'bounty_small');
    cv.chests.push({ id: `och_${cv.id}_${k}`, chestType: cType, x: cx, y: cy, opened: false });
  }
  audio?.playOutlawCachePop?.();
  spawnFloater(cv.curX, cv.curY - 40, `💼 ${cv.chests.length} BOUNTY CHESTS DROPPED!`, '#fbbf24', true);
}

export function openOutlawChest(cv: any, ch: any) {
  if (!ch || ch.opened) return false;
  ch.opened = true;
  const lb = getLeagueBonuses(cv?.blessedPets || []);
  const dup = Math.max(1, cv?.dropMult || 1);
  const meta = (OUTLAW_CHEST_TYPES as Record<string, any>)[ch.chestType] || OUTLAW_CHEST_TYPES.bounty_small;
  recordLeagueQuestProgress('outlaw', 'outlawChests', 1);

  const coinMult = 1 + (lb.outlawCoinBonus || 0);
  const coinAmt = Math.max(1, Math.round((meta.coinMin + Math.floor(Math.random() * (meta.coinMax - meta.coinMin + 1))) * coinMult)) * dup;
  dropOutlawCurrency('tower_coin', coinAmt, ch.x, ch.y, 44);

  const tokMult = 1 + (lb.outlawTokenBonus || 0);
  const tokAmt = Math.max(1, Math.round((1 + meta.tier) * tokMult)) * dup;
  dropOutlawCurrency('tower_token', tokAmt, ch.x, ch.y, 44);

  // Base Mod / Experimental Mod rolls
  const modRoll = Math.random();
  const expChance = Math.min(0.85, (meta.tier * 0.16) * (1 + (lb.outlawExpModBoost || 0) + (cv?.bountyOrder?.t0Boost || 0)));
  if (modRoll < expChance) {
    dropOutlawCurrency(rollExperimentalModId(), dup, ch.x, ch.y, 48);
  } else if (Math.random() < 0.72) {
    dropOutlawCurrency('base_mod', dup, ch.x, ch.y, 48);
  }
  if (cv?.bountyOrder?.id === 'syndicate_ambush' && Math.random() < 0.50) {
    dropOutlawCurrency(rollExperimentalModId(), dup, ch.x, ch.y, 48);
  }

  // Vault Keycard roll
  const keyChance = Math.min(0.85, (0.14 + meta.tier * 0.10) * (1 + (lb.outlawKeycardBoost || 0) + (cv?.bountyOrder?.t0Boost || 0)));
  if (Math.random() < keyChance) {
    dropOutlawCurrency('vault_keycard', dup, ch.x, ch.y, 46);
  }

  // Item loot drops
  const iiqMult = 1 + (lb.outlawIiq || 0) + (cv?.bountyOrder?.iiqBonus || 0);
  const rolls = Math.max(1, Math.round(meta.rolls * iiqMult));
  for (let i = 0; i < rolls; i++) {
    dropLootAt(ch.x, ch.y, 2.2 + meta.tier * 0.35 + (lb.outlawIir || 0), {
      source: 'outlaw',
      rarity: meta.tier >= 2 ? 'rare' : 'magic',
      tierBoost: (lb.outlawTierBoost || 0) + (cv?.bountyOrder?.t0Boost || 0) * 0.5,
      petIds: cv?.blessedPets || [],
      dropMult: dup
    });
  }
  audio?.playOutlawCachePop?.();
  spawnFloater(ch.x, ch.y - 26, `💼 ${meta.name}!`, meta.color, meta.tier >= 3);

  if (cv && Array.isArray(cv.chests) && cv.chests.every((c: any) => c.opened) && cv.state !== 'done') {
    cv.state = 'done';
    recordLeagueQuestProgress('outlaw', 'outlawMaxTier', runtime.mapTier || 1, 'max');
    awardLeaguePoint('outlaw', `🪙 CARJACK BOUNTY 5 CLEARED!${dup > 1 ? ` (${dup}× PET!)` : ''}`);
  }
  updateHUD();
  saveGame();
  return true;
}

export function updateOutlaws(dt: number, p: any) {
  let hudMsg = '';
  if (runtime.inOutlawVault && runtime.outlawVaultState) {
    const vs = runtime.outlawVaultState;
    const alive = runtime.enemies.filter(e => !e.dead).length;
    hudMsg = vs.bossKilled
      ? `🏦 Central Vault T${vs.vaultTier} Cleared! Open Safes • [F] / [T] Exit Vault`
      : `🏦 TOWER Central Vault T${vs.vaultTier} • ${alive} Syndicate Guards Left`;
    return hudMsg;
  }

  for (const cv of (runtime.leagues?.outlaws || [])) {
    const lb = getLeagueBonuses(cv.blessedPets || []);
    if (cv.state === 'dormant') {
      if (Math.hypot(cv.x - p.x, cv.y - p.y) < 95) {
        activateOutlawConvoy(cv);
      }
    } else if (cv.state === 'escort') {
      const ord = cv.bountyOrder || OUTLAW_RAID_EFFECTS[0];
      cv.timer = Math.max(0, cv.timer - dt);

      // Sync wagon position along waypoints or follow fleeing wagon entity
      const wagon = runtime.enemies.find(e => !e.dead && e.isOutlaw && e.outlawId === cv.id && e.outlawRole === 'wagon');
      if (cv.pts && cv.pts.length > 1) {
        const totalSegs = cv.pts.length - 1;
        const speedMul = (1.15 * (ord.speedMult || 1)) * dt / 6.2;
        cv.segT += speedMul;
        while (cv.segT >= 1 && cv.segIdx < totalSegs - 1) {
          cv.segT -= 1;
          cv.segIdx++;
        }
        if (cv.segIdx >= totalSegs - 1 && cv.segT >= 1) cv.segT = 1;
        const aPt = cv.pts[cv.segIdx], bPt = cv.pts[Math.min(totalSegs, cv.segIdx + 1)];
        cv.curX = aPt.x + (bPt.x - aPt.x) * cv.segT;
        cv.curY = aPt.y + (bPt.y - aPt.y) * cv.segT;
        cv.progress = Math.max(cv.progress || 0, Math.min(1, (cv.segIdx + cv.segT) / totalSegs));
        if (wagon) {
          // Move wagon toward current route head smoothly
          const dx = cv.curX - wagon.x, dy = cv.curY - wagon.y;
          const d = Math.hypot(dx, dy);
          if (d > 6) {
            const step = Math.min(d, 130 * (ord.speedMult || 1) * dt);
            const nx = wagon.x + (dx / d) * step, ny = wagon.y + (dy / d) * step;
            if (isWalkable(nx, ny)) { wagon.x = nx; wagon.y = ny; }
          }
          cv.wagonHp = Math.max(0, wagon.hp);
        }
      }

      cv.waveCd -= dt;
      const aliveConvoy = runtime.enemies.filter(e => !e.dead && e.isOutlaw && e.outlawId === cv.id && e.outlawRole !== 'wagon').length;
      if (cv.waveCd <= 0 && aliveConvoy < 26) {
        cv.waveCd = 3.2;
        const cnt = Math.round(3 * (1 + (lb.outlawPack || 0)));
        for (let k = 0; k < cnt; k++) {
          const ang = Math.random() * Math.PI * 2;
          const tx = cv.curX + Math.cos(ang) * (85 + Math.random() * 65);
          const ty = cv.curY + Math.sin(ang) * (85 + Math.random() * 65);
          if (isWalkable(tx, ty)) {
            spawnLeagueMob(tx, ty, k === 0 ? 'vanguard' : 'stalker', k === 0 ? 'magic' : 'normal', {
              isOutlaw: true, outlawId: cv.id, outlawRole: 'courier', customName: 'TOWER Contraband Courier'
            });
          }
        }
      }

      if (!cv.bonusSupplied && cv.progress >= 0.50) {
        cv.bonusSupplied = true;
        const bonusBox = { id: `och_${cv.id}_mid`, chestType: 'bounty_silver', x: cv.curX, y: cv.curY, opened: false };
        cv.chests.push(bonusBox);
        spawnFloater(cv.curX, cv.curY - 32, '💼 BONUS SUPPLY DROP!', '#38bdf8', true);
      }

      const wagonWrecked = !wagon || wagon.dead || wagon.hp <= 0;
      if (wagonWrecked || cv.progress >= 1 || cv.timer <= 0) {
        cv.state = 'finale';
        if (!cv.finaleSpawned) {
          cv.finaleSpawned = true;
          const boss = spawnLeagueMob(cv.curX, cv.curY, 'juggernaut', 'rare', {
            isOutlaw: true, outlawId: cv.id, outlawRole: 'boss', isLeagueBoss: true, customName: 'Syndicate Captain Vane'
          });
          if (boss && ord.dmgMult) boss.dmg *= ord.dmgMult;
          audio?.playOutlawSiren?.();
          spawnFloater(cv.curX, cv.curY - 40, '🚨 SYNDICATE CAPTAIN ARRIVES!', '#fb7185', true);
        }
      }
      const pct = Math.round((cv.progress || 0) * 100);
      hudMsg = `🪙 Carjack Bounty 5 (${ord.name}): ${pct}% • ${Math.max(0, Math.ceil(cv.timer))}s • ${aliveConvoy} Escorts`;
    } else if (cv.state === 'finale') {
      const aliveFinal = runtime.enemies.filter(e => !e.dead && e.isOutlaw && e.outlawId === cv.id && e.outlawRole !== 'wagon').length;
      hudMsg = `🪙 Carjack Finale: Defeat Syndicate Captain & ${aliveFinal} Remaining`;
      if (aliveFinal === 0) {
        const midBonus = (cv.chests || []).filter((c: any) => c.id.endsWith('_mid'));
        spawnOutlawChestSet(cv, lb);
        if (midBonus.length) cv.chests.push(...midBonus);
        cv.state = 'reward';
      }
    } else if (cv.state === 'reward') {
      const unopened = (cv.chests || []).filter((c: any) => !c.opened);
      if (unopened.length === 0) {
        cv.state = 'done';
      } else {
        hudMsg = `💼 Carjack Loot Ready! (${unopened.length} Chest${unopened.length === 1 ? '' : 's'} Left — Walk Close or [F])`;
        for (const ch of unopened) {
          if (Math.hypot(p.x - ch.x, p.y - ch.y) < 52) openOutlawChest(cv, ch);
        }
      }
    }
  }

  return hudMsg;
}

export function tryInteractOutlawNearby() {
  const p = runtime.player;
  if (runtime.mode === 'hideout') {
    const fixer = runtime.props.find(pr => pr.type === 'outlaw_fixer' && Math.hypot(pr.x - p.x, pr.y - p.y) < 110);
    if (fixer) { openModal('outlaw'); return true; }
    return false;
  }
  if (runtime.mode !== 'map') return false;
  if (runtime.inOutlawVault && runtime.outlawVaultState) {
    const vs = runtime.outlawVaultState;
    const ch = runtime.props.find(pr => pr.type === 'vault_chest' && !pr.opened && Math.hypot(pr.x - p.x, pr.y - p.y) < 110);
    if (ch) return openVaultChamberChest(ch);
    const portals = [vs.exitPortal, vs.entrancePortal].filter(Boolean);
    if (portals.some(pt => Math.hypot(pt.x - p.x, pt.y - p.y) < 130)) {
      return exitCentralVault();
    }
    return false;
  }
  for (const cv of (runtime.leagues?.outlaws || [])) {
    if (cv.state === 'dormant' && Math.hypot(cv.x - p.x, cv.y - p.y) < 130) {
      return activateOutlawConvoy(cv);
    }
    const ch = (cv.chests || []).find((c: any) => !c.opened && Math.hypot(c.x - p.x, c.y - p.y) < 115);
    if (ch) return openOutlawChest(cv, ch);
  }
  return false;
}

// === SEQUENCE R&D CRAFTING ===
export function applySequenceMod(itemUid: string, modCurId: string, useTokenBoost = false) {
  const found = findOutlawItemByUid(itemUid);
  if (!found || !found.item) return { ok: false, msg: 'Select a valid Weapon or Offhand first.' };
  const it = found.item;
  if (!isSequenceEligibleSlot(it.slot)) {
    return { ok: false, msg: 'Sequence R&D can only be installed onto Weapons or Offhands.' };
  }
  if (it.rarity === 'unique') return { ok: false, msg: 'Unique items cannot hold Syndicate Sequences.' };
  if (it.corrupted || it.bricked) return { ok: false, msg: 'Corrupted or Bricked gear cannot be modified.' };

  if ((state.currencies[modCurId] || 0) < 1) {
    return { ok: false, msg: `Requires 1× ${CURRENCIES[modCurId]?.name || modCurId}.` };
  }
  if (useTokenBoost && (state.currencies.tower_token || 0) < 2) {
    return { ok: false, msg: 'Requires 2× TOWER Token for Calibrated Max-Roll.' };
  }

  let tier: 'basic' | 'warlock' | 'vanguard' | 'sniper' | 'tank' = 'basic';
  if (modCurId === 'exp_mod_warlock') tier = 'warlock';
  else if (modCurId === 'exp_mod_vanguard') tier = 'vanguard';
  else if (modCurId === 'exp_mod_sniper') tier = 'sniper';
  else if (modCurId === 'exp_mod_tank') tier = 'tank';
  else if (modCurId !== 'base_mod') return { ok: false, msg: 'Invalid Sequence Mod chip.' };

  state.currencies[modCurId] -= 1;
  if (useTokenBoost) state.currencies.tower_token -= 2;

  const lb = getLeagueBonuses();
  const highRoll = useTokenBoost || Math.random() < (lb.outlawSeqHighRoll || 0);
  const rolled = rollSyndicateSequence(tier, it.slot as 'weapon' | 'offhand', highRoll);
  const seqImp = {
    id: rolled.id,
    stat: rolled.stat,
    val: rolled.val,
    min: rolled.min,
    max: rolled.max,
    tier: rolled.tier,
    label: rolled.label,
    unit: rolled.unit,
    sequence: true
  };

  if (!Array.isArray(it.implicits)) it.implicits = [];
  const oldIdx = it.implicits.findIndex((imp: any) => imp && imp.sequence);
  if (oldIdx >= 0) it.implicits[oldIdx] = seqImp;
  else it.implicits.push(seqImp);
  normalizeItem(it);

  state.leagueStats.outlawSequences = (state.leagueStats.outlawSequences || 0) + 1;
  recordLeagueQuestProgress('outlaw', 'outlawSequences', 1);
  audio?.playSequenceCraft?.();
  saveGame();
  updateHUD();
  return {
    ok: true,
    seq: seqImp,
    msg: `Installed [${rolled.tier.toUpperCase()}] +${rolled.val}${rolled.unit || ''} ${rolled.label} onto ${it.name}!`
  };
}

// === HOT STREAK OVERCLOCKING ===
export function rollHotStreakCurrency(betType: 'divine' | 'exalted' | 'exp_mod', doubleDown = false) {
  const costs: Record<string, { coins: number; curId: string; payout: number }> = {
    exalted: { coins: 4, curId: 'exalted', payout: doubleDown ? 4 : 2 },
    exp_mod: { coins: 5, curId: 'exp_random', payout: doubleDown ? 3 : 2 },
    divine:  { coins: 8, curId: 'divine', payout: doubleDown ? 3 : 2 }
  };
  const spec = costs[betType] || costs.exalted;
  const totalCost = spec.coins * (doubleDown ? 2 : 1);
  if ((state.currencies.tower_coin || 0) < totalCost) {
    return { ok: false, won: false, msg: `Need ${totalCost}× TOWER Coin (have ${state.currencies.tower_coin || 0}).` };
  }
  state.currencies.tower_coin -= totalCost;

  const lb = getLeagueBonuses();
  const winChance = Math.min(0.75, 0.44 + (doubleDown ? 0.05 : 0) + (lb.outlawHotStreakChance || 0));
  const won = Math.random() < winChance;
  state.leagueStats.outlawHotStreaks = (state.leagueStats.outlawHotStreaks || 0) + 1;
  audio?.playHotStreakResult?.(won);

  if (won) {
    const rewardCur = spec.curId === 'exp_random' ? rollExperimentalModId() : spec.curId;
    state.currencies[rewardCur] = (state.currencies[rewardCur] || 0) + spec.payout;
    saveGame(); updateHUD();
    return { ok: true, won: true, msg: `🔥 HOT STREAK WIN! Claimed ${spec.payout}× ${CURRENCIES[rewardCur]?.name || rewardCur}!` };
  } else {
    const consolation = doubleDown ? 3 : 1;
    state.currencies.tower_token = (state.currencies.tower_token || 0) + consolation;
    saveGame(); updateHUD();
    return { ok: true, won: false, msg: `💨 Overheat! Syndicate seized the wager (Salvaged +${consolation} TOWER Token).` };
  }
}

export function rollHotStreakGear(itemUid: string, confirmed = false) {
  const found = findOutlawItemByUid(itemUid);
  if (!found || !found.item) return { ok: false, needsConfirm: false, msg: 'Select an item to Overclock.' };
  const it = found.item;
  if (it.rarity === 'unique') return { ok: false, needsConfirm: false, msg: 'Uniques cannot be Hot Streak Overclocked.' };
  if (it.corrupted || it.bricked) return { ok: false, needsConfirm: false, msg: 'Corrupted or Bricked gear cannot be Overclocked.' };
  if ((state.currencies.tower_coin || 0) < 6) return { ok: false, needsConfirm: false, msg: 'Need 6× TOWER Coin to Hot Streak Overclock.' };

  if (!confirmed) {
    return { ok: false, needsConfirm: true, msg: `Click CONFIRM OVERCLOCK to risk ${it.name} (Success upgrades mods & locks quality; Failure bricks the item!).` };
  }

  state.currencies.tower_coin -= 6;
  const lb = getLeagueBonuses();
  const winChance = Math.min(0.76, 0.52 + (lb.outlawHotStreakChance || 0));
  const won = Math.random() < winChance;
  state.leagueStats.outlawHotStreaks = (state.leagueStats.outlawHotStreaks || 0) + 1;
  audio?.playHotStreakResult?.(won);

  if (won) {
    const mods = (it.mods || []).filter((m: any) => m && typeof m.val === 'number');
    let upgradedLabel = 'Stats Overclocked (+25%)';
    if (mods.length > 0) {
      const m = mods[Math.floor(Math.random() * mods.length)];
      const boost = Math.max(1, Math.round(m.val * (0.22 + Math.random() * 0.16)));
      m.val += boost;
      if (m.max !== undefined) m.max = Math.max(m.max, m.val);
      upgradedLabel = `+${boost} to ${m.stat?.toUpperCase() || 'AFFIX'}`;
    }
    it.lootTier = Math.min(5, (it.lootTier || 1) + 1);
    it.corrupted = true;
    rebuildItemStats(it);
    normalizeItem(it);
    saveGame(); updateHUD();
    return { ok: true, won: true, msg: `🔥 OVERCLOCK SUCCEEDED! ${it.name}: ${upgradedLabel} (Tier T${it.lootTier}, Locked)!` };
  } else {
    it.corrupted = true;
    it.bricked = true;
    saveGame(); updateHUD();
    return { ok: true, won: false, msg: `💥 OVERHEAT BRICKED! ${it.name} melted into useless scrap!` };
  }
}

// === TOWER CO. CENTRAL VAULT SUBREALM ===
export function openVaultChamberChest(pr: any) {
  if (!pr || pr.opened) return false;
  pr.opened = true;
  const vs = runtime.outlawVaultState || { vaultTier: 1, blessedPets: [], dropMult: 1 };
  const lb = getLeagueBonuses(vs.blessedPets || []);
  const dup = Math.max(1, vs.dropMult || 1);
  const vTier = vs.vaultTier || 1;
  const rolls = Math.round((4 + vTier) * (1 + (lb.outlawVaultLoot || 0)));

  dropOutlawCurrency('tower_coin', (3 + vTier) * dup, pr.x, pr.y, 44);
  dropOutlawCurrency('tower_token', (2 + Math.floor(vTier / 2)) * dup, pr.x, pr.y, 44);
  if (Math.random() < 0.45 + vTier * 0.08) {
    dropOutlawCurrency(rollExperimentalModId(), dup, pr.x, pr.y, 48);
  }
  for (let i = 0; i < rolls; i++) {
    dropLootAt(pr.x, pr.y, 2.5 + vTier * 0.25 + (lb.outlawIir || 0), {
      source: 'outlaw',
      rarity: 'rare',
      tierBoost: 0.35 + vTier * 0.15 + (lb.outlawTierBoost || 0),
      petIds: vs.blessedPets || [],
      dropMult: dup
    });
  }
  audio?.playOutlawCachePop?.();
  spawnFloater(pr.x, pr.y - 26, `🏦 VAULT SAFE OPENED!`, '#fbbf24', true);
  saveGame();
  return true;
}

export function enterCentralVault(requestedTier = 1) {
  if (runtime.inOutlawVault || runtime.inAbyssDepths) return false;
  const maxUnlocked = Math.max(1, Math.min(5, state.outlaw?.maxVaultTier || 1));
  const vaultTier = Math.max(1, Math.min(maxUnlocked, Math.floor(requestedTier || 1)));
  if ((state.currencies.vault_keycard || 0) < 1) {
    showLootBanner('🪪 Need 1× Vault Keycard to breach TOWER Co. Central Vault!', 'text-sky-300');
    return false;
  }
  state.currencies.vault_keycard -= 1;

  const proc = (typeof rollLeagueDropProc === 'function') ? rollLeagueDropProc('outlaw', runtime.player.x, runtime.player.y) : { mult: 1, pets: [] };
  const dropMult = Math.max(1, proc.mult || 1);
  const blessedPets = proc.pets || [];

  runtime.savedParentMap = {
    mode: runtime.mode,
    biome: runtime.biome,
    mapTier: runtime.mapTier,
    monsterLevel: runtime.monsterLevel,
    mapMods: runtime.mapMods,
    mapCorrupted: !!runtime.mapCorrupted,
    mapVaalImplicit: runtime.mapVaalImplicit || null,
    mapRarity: runtime.mapRarity || 'normal',
    mapCompleted: !!runtime.mapCompleted,
    mapStats: runtime.mapStats,
    mapW: runtime.mapW, mapH: runtime.mapH,
    grid: runtime.grid, explored: runtime.explored, chunks: runtime.chunks,
    enemies: runtime.enemies, totalMapMobs: runtime.totalMapMobs,
    hazards: runtime.hazards, groundLoot: runtime.groundLoot, props: runtime.props,
    portalPos: runtime.portalPos, leagues: runtime.leagues, ritual: runtime.ritual,
    playerX: runtime.player.x, playerY: runtime.player.y,
    zoneTitle: document.getElementById('zoneTitle')?.textContent || 'Sanctuary Hideout',
    zoneSub: document.getElementById('zoneSub')?.textContent || ''
  };

  closeModal();
  const VW = 78, VH = 44;
  runtime.inOutlawVault = true;
  runtime.mode = 'map';
  runtime.biome = BIOMES[4] || BIOMES[0]; // Astral Citadel high-tech steel palette
  const baseTier = Math.max(runtime.mapTier || 1, state.maxTierUnlocked || 1, 1 + (vaultTier - 1) * 3);
  runtime.mapTier = Math.min(16, baseTier);
  runtime.monsterLevel = Math.max(state.level, 65 + (vaultTier - 1) * 3);
  runtime.mapMods = [];
  runtime.mapStats = { pack: 20, hp: (vaultTier - 1) * 35, dmg: (vaultTier - 1) * 18, turbo: 0, multiproj: 0, extraElem: null, extraRares: 1, twinned: false, ground: null, elemWeak: 0, mobCrit: 0, iiq: 60 + vaultTier * 20, iir: 80 + vaultTier * 25 };
  runtime.mapW = VW; runtime.mapH = VH;
  runtime.grid = new Uint8Array(VW * VH);
  runtime.explored = new Uint8Array(VW * VH);
  runtime.chunks.clear();
  runtime.enemies = []; runtime.projectiles = []; runtime.enemyProjs = [];
  runtime.hazards = []; runtime.effects = []; runtime.particles = [];
  runtime.groundLoot = []; runtime.props = []; runtime.targetEnemy = null;
  runtime.leagues = { breaches: [], abysses: [], rituals: [], legions: [], expeditions: [], afterlights: [], outlaws: [] };

  // Carve 5 linked Vault Chambers left-to-right
  const chambers: Array<{ x: number; y: number; w: number; h: number; cx: number; cy: number }> = [];
  const xs = [6, 20, 34, 48, 62];
  for (let i = 0; i < 5; i++) {
    const rw = 10, rh = 14, rx = xs[i], ry = Math.floor((VH - rh) / 2);
    chambers.push({ x: rx, y: ry, w: rw, h: rh, cx: Math.floor(rx + rw / 2), cy: Math.floor(ry + rh / 2) });
    for (let y = ry; y < ry + rh; y++) {
      for (let x = rx; x < rx + rw; x++) runtime.grid[y * VW + x] = 1;
    }
    if (i > 0) {
      const a = chambers[i - 1], b = chambers[i];
      for (let x = a.cx; x <= b.cx; x++) {
        for (let dy = -2; dy <= 2; dy++) runtime.grid[(a.cy + dy) * VW + x] = 1;
      }
    }
  }

  const startX = chambers[0].cx * TILE_SIZE + 32, startY = chambers[0].cy * TILE_SIZE + 32;
  runtime.player.x = startX; runtime.player.y = startY;

  for (let ci = 1; ci < 4; ci++) {
    const ch = chambers[ci];
    const cnt = 10 + vaultTier * 2;
    for (let k = 0; k < cnt; k++) {
      const mx = (ch.x + 1 + Math.random() * (ch.w - 2)) * TILE_SIZE;
      const my = (ch.y + 1 + Math.random() * (ch.h - 2)) * TILE_SIZE;
      if (isWalkable(mx, my)) {
        spawnLeagueMob(mx, my, k % 3 === 0 ? 'vanguard' : 'stalker', k < 2 ? 'rare' : (k < 6 ? 'magic' : 'normal'), {
          isOutlaw: true, outlawRole: 'vault_guard', outlawVaultRoom: ci, customName: `Vault Security Wing ${ci}`
        });
      }
    }
    runtime.props.push({ type: 'vault_chest', chestType: 'bounty_silver', x: ch.cx * TILE_SIZE + 32, y: ch.cy * TILE_SIZE + 32, opened: false });
    runtime.props.push({ type: 'brazier', x: (ch.x + 1) * TILE_SIZE + 32, y: (ch.y + 1) * TILE_SIZE + 32, seed: ci * 19, color: '#fbbf24' });
  }

  const bossCh = chambers[4];
  const bx = bossCh.cx * TILE_SIZE + 32, by = bossCh.cy * TILE_SIZE + 32;
  spawnLeagueMob(bx, by, 'juggernaut', 'rare', {
    isOutlaw: true, isLeagueBoss: true, outlawRole: 'vault_boss', outlawVaultRoom: 4, customName: `Director Thorne (Vault T${vaultTier})`
  });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const gx = bx + Math.cos(a) * 120, gy = by + Math.sin(a) * 120;
    if (isWalkable(gx, gy)) {
      spawnLeagueMob(gx, gy, k % 2 === 0 ? 'archer' : 'vanguard', k < 2 ? 'rare' : 'magic', {
        isOutlaw: true, outlawRole: 'vault_guard', outlawVaultRoom: 4, customName: 'Vault Elite Praetorian'
      });
    }
  }
  runtime.props.push({ type: 'vault_chest', chestType: 'bounty_gold', x: bx - 70, y: by - 60, opened: false });
  runtime.props.push({ type: 'vault_chest', chestType: 'bounty_gold', x: bx + 70, y: by - 60, opened: false });

  runtime.outlawVaultState = {
    vaultTier,
    dropMult,
    blessedPets,
    bossKilled: false,
    entrancePortal: { x: startX, y: startY },
    exitPortal: null
  };
  runtime.totalMapMobs = runtime.enemies.length;
  document.getElementById('zoneTitle')!.textContent = `TOWER Central Vault (Tier ${vaultTier})`;
  document.getElementById('zoneSub')!.textContent = `Monster Lv. ${runtime.monsterLevel} • Defeat Director Thorne • [T] / [F] Exit`;
  audio?.playOutlawSiren?.();
  showLootBanner(`🏦 BREACHED TOWER CENTRAL VAULT TIER ${vaultTier}!${dropMult > 1 ? ` (${dropMult}× DROPS!)` : ''}`, 'text-amber-300');
  if (typeof Engine3D !== 'undefined' && Engine3D.active) Engine3D.rebuildLevel();
  updateHUD(); saveGame();
  return true;
}

export function exitCentralVault() {
  if (!runtime.inOutlawVault || !runtime.savedParentMap) return false;
  const s = runtime.savedParentMap;
  runtime.inOutlawVault = false;
  runtime.outlawVaultState = null;
  runtime.savedParentMap = null;
  runtime.mode = s.mode;
  runtime.biome = s.biome;
  runtime.mapTier = s.mapTier;
  runtime.monsterLevel = s.monsterLevel;
  runtime.mapMods = s.mapMods;
  runtime.mapCorrupted = !!s.mapCorrupted;
  runtime.mapVaalImplicit = s.mapVaalImplicit || null;
  runtime.mapRarity = s.mapRarity || 'normal';
  runtime.mapCompleted = !!s.mapCompleted;
  runtime.mapStats = s.mapStats;
  runtime.mapW = s.mapW; runtime.mapH = s.mapH;
  runtime.grid = s.grid; runtime.explored = s.explored; runtime.chunks = s.chunks;
  runtime.enemies = s.enemies; runtime.totalMapMobs = s.totalMapMobs;
  runtime.projectiles = []; runtime.enemyProjs = [];
  runtime.hazards = s.hazards; runtime.effects = []; runtime.particles = [];
  runtime.groundLoot = s.groundLoot; runtime.props = s.props;
  runtime.portalPos = s.portalPos; runtime.leagues = s.leagues; runtime.ritual = s.ritual;
  runtime.targetEnemy = null;
  runtime.player.x = s.playerX; runtime.player.y = s.playerY;
  document.getElementById('zoneTitle')!.textContent = s.zoneTitle;
  document.getElementById('zoneSub')!.textContent = s.zoneSub;
  audio?.playOutlawCachePop?.();
  showLootBanner('🌀 EXITED CENTRAL VAULT', 'text-amber-300');
  if (typeof Engine3D !== 'undefined' && Engine3D.active) Engine3D.rebuildLevel();
  updateHUD(); saveGame();
  return true;
}

export function onOutlawEnemyKilled(e: any) {
  if (!e || !e.isOutlaw) return;
  const cv = e.outlawId ? (runtime.leagues?.outlaws || []).find((c: any) => c.id === e.outlawId) : null;
  const pets = runtime.inOutlawVault ? (runtime.outlawVaultState?.blessedPets || []) : (cv?.blessedPets || []);
  const dup = Math.max(1, runtime.inOutlawVault ? (runtime.outlawVaultState?.dropMult || 1) : (cv?.dropMult || 1));
  const lb = getLeagueBonuses(pets);
  recordLeagueQuestProgress('outlaw', 'outlawKills', 1);

  if (e.outlawRole === 'wagon') {
    dropOutlawCurrency('tower_coin', Math.round(4 * (1 + (lb.outlawCoinBonus || 0))) * dup, e.x, e.y, 44);
    spawnFloater(e.x, e.y - 30, '💥 CONVOY STOPPED!', '#fbbf24', true);
    return;
  }

  if (e.outlawRole === 'courier' || e.outlawRole === 'vault_guard') {
    if (Math.random() < 0.35) {
      dropOutlawCurrency('tower_coin', Math.max(1, Math.round(1 * (1 + (lb.outlawCoinBonus || 0)))) * dup, e.x, e.y, 34);
    }
    if (Math.random() < 0.22) {
      dropOutlawCurrency('base_mod', dup, e.x, e.y, 34);
    }
  }

  if (e.outlawRole === 'enforcer' || e.outlawRole === 'boss') {
    recordLeagueQuestProgress('outlaw', 'outlawEnforcers', 1);
    const coinAmt = Math.max(1, Math.round((e.outlawRole === 'boss' ? 5 : 2) * (1 + (lb.outlawCoinBonus || 0)))) * dup;
    dropOutlawCurrency('tower_coin', coinAmt, e.x, e.y, 44);
    dropOutlawCurrency('tower_token', (e.outlawRole === 'boss' ? 3 : 1) * dup, e.x, e.y, 44);

    const expChance = Math.min(0.95, (e.outlawRole === 'boss' ? 0.65 : 0.30) * (1 + (lb.outlawExpModBoost || 0)));
    if (Math.random() < expChance) {
      dropOutlawCurrency(rollExperimentalModId(), dup, e.x, e.y, 48);
    } else if (Math.random() < 0.55) {
      dropOutlawCurrency('base_mod', dup, e.x, e.y, 44);
    }

    const kcChance = Math.min(0.80, (e.outlawRole === 'boss' ? 0.45 : 0.16) * (1 + (lb.outlawKeycardBoost || 0)));
    if (Math.random() < kcChance) dropOutlawCurrency('vault_keycard', dup, e.x, e.y, 44);
  }

  if (e.outlawRole === 'vault_boss' && runtime.inOutlawVault && runtime.outlawVaultState && !runtime.outlawVaultState.bossKilled) {
    const vs = runtime.outlawVaultState;
    vs.bossKilled = true;
    const vTier = vs.vaultTier || 1;
    if (!state.outlaw) state.outlaw = { maxVaultTier: 1, hotStreakActive: null };
    if (vTier >= (state.outlaw.maxVaultTier || 1) && state.outlaw.maxVaultTier < 5) {
      state.outlaw.maxVaultTier = Math.min(5, vTier + 1);
    }
    recordLeagueQuestProgress('outlaw', 'outlawVaultsCleared', 1);
    dropOutlawCurrency('tower_coin', (8 + vTier * 3) * dup, e.x, e.y, 58);
    dropOutlawCurrency('tower_token', (4 + vTier) * dup, e.x, e.y, 58);
    dropOutlawCurrency(rollExperimentalModId(), dup, e.x, e.y, 54);
    dropOutlawCurrency(rollExperimentalModId(), dup, e.x, e.y, 54);

    const bossItem = makeItem(null, Math.random() < (0.45 + vTier * 0.08) ? 'unique' : 'rare', (runtime.monsterLevel || 70) + 2, 0.8 + (lb.outlawTierBoost || 0), { lootTier: Math.random() < 0.55 ? 5 : 4, rarityBonus: 3.2 });
    if (bossItem.rarity === 'unique' && bossItem.utier === 0) {
      audio?.playDrop?.(5, 0);
      triggerDivineAlert(`👑 [VAULT T0 UNIQUE] ${bossItem.name}!`, 'text-yellow-300');
    } else if (bossItem.rarity === 'rare' && (bossItem.lootTier || 1) >= 5) {
      audio?.playT1Drop?.();
    } else {
      audio?.playDrop?.(4, bossItem.utier ?? null);
    }
    for (let d = 0; d < dup; d++) {
      const copy = d === 0 ? bossItem : cloneDroppedItem(bossItem);
      runtime.groundLoot.push({ kind: 'item', item: copy, x: e.x, y: e.y, tx: e.x + (Math.random() - 0.5) * 60, ty: e.y + (Math.random() - 0.5) * 52, t: 0 });
      recordDropFeed({ kind: 'item', item: copy });
    }
    vs.exitPortal = { x: e.x, y: e.y };
    runtime.effects.push({ type: 'nova', x: e.x, y: e.y, r: 175, life: 0.55, maxLife: 0.55, color: '#fbbf24' });
    awardLeaguePoint('outlaw', `🏦 CENTRAL VAULT TIER ${vTier} CLEARED!`);
    showLootBanner(`🌀 VAULT PORTAL OPENED! Press [F] or [T] to Exit!`, 'text-amber-300');
    saveGame();
  }
}
