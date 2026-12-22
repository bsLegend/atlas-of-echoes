import { rollPack } from '../../data/enemyArchetypes';
import { keyHints } from '../../ui/keyHints';
import { restoreParent, suspendMirage } from './sideArea';
import { BIOMES } from '../../data/biomes';
import { TILE_SIZE } from '../../data/constants';
import { CURRENCIES } from '../../data/currencies';
import {
  EXP_MOD_IDS,
  OUTLAW_BASE_BOUNTY_CHANCE,
  OUTLAW_CHEST_TYPES,
  OUTLAW_RAID_EFFECTS,
  SYNDICATE_SEQUENCES,
  rollSyndicateSequence
} from '../../data/leagues';
import { awardLeaguePoint, getLeagueBonuses, recordLeagueQuestProgress, spawnLeagueMob } from './shared';
import { passesLootFilter, cloneDroppedItem, dropLootAt } from '../loot';
import { isWalkable } from '../mapGen';
import { startLeagueEncounter, type LeagueProc } from '../pactspirits';
import { spawnFloater } from '../update';
import { audio } from '../../render/audio';
import { Engine3D } from '../../render/engine3d';
import { makeItem, normalizeItem } from '../../state/items';
import { saveGame } from '../../state/save';
import { resetCurseSupports, clearBladeVortex, runtime, state } from '../../state/store';
import { recordCurrencyDrop, recordLeagueRun } from '../../state/tracker';
import { recordDropFeed, showLootBanner, updateHUD } from '../../ui/hud';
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
  if (curId === 'vault_keycard' && runtime.inOutlawVault) return;
  if (passesLootFilter({kind:'currency', curId})) audio?.playDrop?.(cur.tier);
  runtime.groundLoot.push({
    kind: 'currency', curId, amt,
    x, y,
    tx: x + (Math.random() - 0.5) * spread,
    ty: y + (Math.random() - 0.5) * spread,
    t: 0
  });
  recordCurrencyDrop(curId, amt);
  recordDropFeed({ kind: 'currency', curId, amt });
}

export function rollExperimentalModId() {
  return EXP_MOD_IDS[Math.floor(Math.random() * EXP_MOD_IDS.length)];
}

function hasClearWalkablePath(x0: number, y0: number, x1: number, y1: number) {
  for (const t of [0.25, 0.5, 0.75, 1.0]) {
    if (!isWalkable(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false;
  }
  return true;
}

function applyOutlawOrderMods(mob: any, ord: any) {
  if (!mob) return;
  mob.aggroRange = 1400;
  mob.speed *= 1.18;
  if (!ord) return;
  if (ord.dmgMult && ord.dmgMult !== 1) mob.dmg *= ord.dmgMult;
  if (ord.drMult && ord.drMult < 1) mob.outlawDrMult = ord.drMult;
  if (ord.speedMult && ord.speedMult > 1) mob.speed *= 1 + (ord.speedMult - 1) * 0.65;
}

export function getOutlawBountyChance(lb: Record<string, any> = {}): number {
  return Math.max(0, Math.min(0.95, OUTLAW_BASE_BOUNTY_CHANCE + (lb.outlawBountyChance || 0)));
}

function pickOutlawSquadAnchor(
  cv: any,
  p: any,
  existingAnchors: Array<{ x: number; y: number }>,
  preferForward = false
) {
  const cx = cv.x ?? cv.curX;
  const cy = cv.y ?? cv.curY;
  const auraR = cv.auraR || 720;
  const usePlayerBlend = p && Math.hypot(p.x - cx, p.y - cy) <= auraR;
  const fx = usePlayerBlend ? cx * 0.6 + p.x * 0.4 : cx;
  const fy = usePlayerBlend ? cy * 0.6 + p.y * 0.4 : cy;
  const heading = cv.heading ?? 0;
  const farFromOthers = (tx: number, ty: number, sep: number) =>
    existingAnchors.every(a => Math.hypot(tx - a.x, ty - a.y) >= sep);
  const farFromPlayer = (tx: number, ty: number, minP: number) =>
    !p || Math.hypot(tx - p.x, ty - p.y) >= minP;

  for (let t = 0; t < 18; t++) {
    const a = preferForward ? heading + (Math.random() - 0.5) * 3.4 : Math.random() * Math.PI * 2;
    const d = 175 + Math.random() * 155;
    const tx = fx + Math.cos(a) * d;
    const ty = fy + Math.sin(a) * d;
    if (hasClearWalkablePath(cx, cy, tx, ty) && farFromPlayer(tx, ty, 165) && farFromOthers(tx, ty, 130)) {
      return { x: tx, y: ty };
    }
  }
  for (let t = 0; t < 14; t++) {
    const a = Math.random() * Math.PI * 2;
    const d = 140 + Math.random() * 130;
    const tx = fx + Math.cos(a) * d;
    const ty = fy + Math.sin(a) * d;
    if (hasClearWalkablePath(cx, cy, tx, ty) && farFromPlayer(tx, ty, 130) && farFromOthers(tx, ty, 100)) {
      return { x: tx, y: ty };
    }
  }
  for (let t = 0; t < 10; t++) {
    const a = Math.random() * Math.PI * 2;
    const d = 110 + Math.random() * 100;
    const tx = fx + Math.cos(a) * d;
    const ty = fy + Math.sin(a) * d;
    if (isWalkable(tx, ty) && isWalkable((cx + tx) * 0.5, (cy + ty) * 0.5) && farFromPlayer(tx, ty, 95)) {
      return { x: tx, y: ty };
    }
  }
  for (const dir of [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5]) {
    const tx = cx + Math.cos(dir) * 130;
    const ty = cy + Math.sin(dir) * 130;
    if (isWalkable(tx, ty)) return { x: tx, y: ty };
  }
  return isWalkable(cx, cy) ? { x: cx, y: cy } : null;
}

function pickPackMemberPos(anchor: { x: number; y: number }, minJitter = 14, maxJitter = 56) {
  for (let t = 0; t < 8; t++) {
    const a = Math.random() * Math.PI * 2;
    const d = minJitter + Math.random() * Math.max(4, maxJitter - minJitter);
    const gx = anchor.x + Math.cos(a) * d;
    const gy = anchor.y + Math.sin(a) * d;
    if (isWalkable(gx, gy) && isWalkable((anchor.x + gx) * 0.5, (anchor.y + gy) * 0.5)) {
      return { x: gx, y: gy };
    }
  }
  return anchor;
}

function spawnOutlawAmbushPack(cv: any, count: number, enforcerCount: number, preferForward = false) {
  const ord = cv.isBounty ? cv.bountyOrder : null;
  const p = runtime.player;
  const squadCount = Math.max(1, count <= 5 ? 1 : (count <= 10 ? 2 : 3));
  const anchors: Array<{ x: number; y: number }> = [];
  for (let s = 0; s < squadCount; s++) {
    const anchor = pickOutlawSquadAnchor(cv, p, anchors, preferForward && s < Math.ceil(squadCount * 0.65));
    if (anchor) {
      anchors.push(anchor);
      runtime.effects.push({ type: 'nova', x: anchor.x, y: anchor.y, r: 68, life: 0.35, maxLife: 0.35, color: '#f97316' });
    }
  }
  if (!anchors.length) return;

  const squads = anchors.map(() => rollPack(['stalker', 'archer', 'cultist', 'vanguard', 'juggernaut']));
  for (let k = 0; k < count; k++) {
    const anchor = anchors[k % anchors.length];
    const pos = pickPackMemberPos(anchor);
    const mt = squads[k % squads.length]();
    const rar = k < Math.max(2, Math.floor(count * 0.25)) ? 'magic' : 'normal';
    const mob = spawnLeagueMob(pos.x, pos.y, mt, rar, {
      isOutlaw: true, outlawId: cv.id, outlawRole: 'courier', customName: 'TOWER Convoy Raider'
    });
    applyOutlawOrderMods(mob, ord);
  }
  for (let k = 0; k < enforcerCount; k++) {
    const anchor = anchors[k % anchors.length];
    const pos = pickPackMemberPos(anchor, 8, 34);
    const mob = spawnLeagueMob(pos.x, pos.y, squads[k % squads.length](), 'rare', {
      isOutlaw: true, outlawId: cv.id, outlawRole: 'enforcer', customName: 'TOWER Syndicate Enforcer'
    });
    applyOutlawOrderMods(mob, ord);
  }
}

function advanceOutlawProgress(cv: any, deltaProgress: number) {
  if (!cv || deltaProgress <= 0) return;
  cv.curX = cv.x;
  cv.curY = cv.y;
  cv.progress = Math.max(cv.progress || 0, Math.min(1, (cv.progress || 0) + deltaProgress));
}

export function createOutlawConvoy(
  id: number,
  x: number,
  y: number,
  lb: Record<string, any> = {},
  opts?: { isBounty?: boolean }
) {
  const baseDur = 30 * (1 + (lb.outlawTimerBonus || 0));
  const isBounty = typeof opts?.isBounty === 'boolean' ? opts.isBounty : Math.random() < getOutlawBountyChance(lb);
  return {
    id,
    x, y,
    curX: x, curY: y,
    pts: [{ x, y }],
    segIdx: 0,
    segT: 0,
    progress: 0,
    heading: 0,
    auraR: 720,
    inZone: true,
    state: 'dormant', // dormant -> (choosing if bounty) -> escort -> finale -> (reward if bounty) -> done
    timer: baseDur,
    maxTimer: baseDur,
    bonusTimeAdded: 0,
    overdriveTimer: 0,
    overdriveStacks: 0,
    overdriveMode: '' as '' | 'overdrive' | 'throttle',
    captainKilled: false,
    promptCd: 0,
    isBounty,
    bountyLevel: isBounty ? 5 : 0,
    bountyOrder: null as any,
    kills: 0,
    waveCount: 0,
    waveCd: 0.4,
    surge1Done: false,
    bonusSupplied: false,
    surge2Done: false,
    finaleSpawned: false,
    finaleTime: 0,
    chests: [] as any[],
    blessedPets: [] as string[],
    dropMult: 1
  };
}

export function cancelPendingOutlawBounty() {
  const cid = runtime.outlawPendingConvoyId;
  if (cid != null) {
    const cv = (runtime.leagues?.outlaws || []).find((c: any) => c.id === cid);
    if (cv && cv.state === 'choosing') {
      cv.state = 'dormant';
      cv.promptCd = 2.0;
    }
  }
  runtime.outlawPendingConvoyId = null;
  runtime.outlawPendingChoices = null;
}

export function activateOutlawConvoy(cv: any) {
  if (!cv || cv.state !== 'dormant') return false;
  return startLeagueEncounter('outlaw', cv, proc => startConvoy(cv, proc));
}

function beginOutlawEncounter(cv: any, eff: any | null, playSiren = false) {
  cv.bountyOrder = eff;
  cv.curX = cv.x;
  cv.curY = cv.y;
  cv.state = 'escort';
  cv.waveCd = 1.0;
  cv.waveCount = 0;
  cv.inZone = true;
  cv.overdriveTimer = 0;
  cv.overdriveStacks = 0;
  cv.overdriveMode = '';
  cv.captainKilled = false;

  const lb = getLeagueBonuses(cv.blessedPets || []);
  recordLeagueQuestProgress('outlaw', 'outlawCarjacks', 1);
  recordLeagueRun('outlaw', 'started');

  const packMul = 1 + (lb.outlawPack || 0);
  const initRaiders = Math.round(12 * packMul);
  const initEnforcers = 2 + Math.round(lb.outlawExtraEnforcers || 0) + (eff?.extraEscorts || 0);
  spawnOutlawAmbushPack(cv, initRaiders, initEnforcers, false);

  if (playSiren) audio?.playOutlawSiren?.();
  showLootBanner(
    eff ? `\uE108 RARE BOUNTY STARTED: ${eff.name.toUpperCase()}!` : '\uE108 OUTLAW AMBUSH STARTED!',
    eff ? 'text-yellow-300' : 'text-amber-300'
  );
  updateHUD();
}

function startConvoy(cv, proc: LeagueProc) {
  cv.blessedPets = proc.pets;
  cv.dropMult = proc.mult;

  if (cv.isBounty) {
    cv.state = 'choosing';
    const shuffled = [...OUTLAW_RAID_EFFECTS].sort(() => Math.random() - 0.5).slice(0, 3);
    runtime.outlawPendingConvoyId = cv.id;
    runtime.outlawPendingChoices = shuffled;
    audio?.playOutlawSiren?.();
    spawnFloater(cv.x, cv.y - 36, '\uE108 RARE BOUNTY ORDER!', '#fde047', true);
    openModal('outlaw_bounty');
    return;
  }
  spawnFloater(cv.x, cv.y - 36, '\uE108 OUTLAW AMBUSH!', '#fbbf24', true);
  beginOutlawEncounter(cv, null, true);
}

export function chooseOutlawBountyOrder(convoyId: number, effectId: string) {
  const cv = (runtime.leagues?.outlaws || []).find((c: any) => c.id === convoyId);
  if (!cv || cv.state !== 'choosing') {
    closeModal();
    return false;
  }
  const eff = OUTLAW_RAID_EFFECTS.find(e => e.id === effectId) || OUTLAW_RAID_EFFECTS[0];
  runtime.outlawPendingConvoyId = null;
  runtime.outlawPendingChoices = null;
  closeModal();
  beginOutlawEncounter(cv, eff, false);
  return true;
}

function spawnOutlawChestSet(cv: any, lb: Record<string, any>) {
  const baseCnt = 3 + (lb.outlawExtraChests || 0) + (cv.bountyOrder?.extraChests || 0);
  const extraChance = Math.max(0, lb.outlawExtraBountyChestChance || 0);
  let extraRolled = Math.floor(extraChance);
  if (Math.random() < (extraChance - extraRolled)) extraRolled += 1;
  const totalCnt = baseCnt + extraRolled;
  cv.chests = [];
  for (let k = 0; k < totalCnt; k++) {
    const ang = (k / Math.max(1, totalCnt)) * Math.PI * 2 + 0.4;
    const dist = 52 + (k % 2) * 32;
    let cx = cv.x + Math.cos(ang) * dist;
    let cy = cv.y + Math.sin(ang) * dist;
    if (!isWalkable(cx, cy)) { cx = cv.x; cy = cv.y; }
    const cType = (k === 0 || k % 3 === 0) ? 'bounty_gold' : (k % 2 === 1 ? 'bounty_silver' : 'bounty_small');
    cv.chests.push({ id: `och_${cv.id}_${k}`, chestType: cType, x: cx, y: cy, opened: false });
  }
  audio?.playOutlawCachePop?.();
  const extraTag = extraRolled > 0 ? ` (+${extraRolled} BONUS!)` : '';
  spawnFloater(cv.x, cv.y - 40, `\uE112 ${cv.chests.length} BOUNTY CHESTS DROPPED!${extraTag}`, '#fde047', true);
}

export function openOutlawChest(cv: any, ch: any) {
  if (!ch || ch.opened) return false;
  ch.opened = true;
  const lb = getLeagueBonuses(cv?.blessedPets || []);
  const dup = Math.max(1, cv?.dropMult || 1);
  const meta = (OUTLAW_CHEST_TYPES as Record<string, any>)[ch.chestType] || OUTLAW_CHEST_TYPES.bounty_small;
  recordLeagueQuestProgress('outlaw', 'outlawChests', 1);

  const coinMult = 1 + (lb.outlawCoinBonus || 0) + (cv?.bountyOrder?.coinBonus || 0);
  const coinAmt = Math.max(1, Math.round((meta.coinMin + Math.floor(Math.random() * (meta.coinMax - meta.coinMin + 1))) * coinMult)) * dup;
  dropOutlawCurrency('tower_coin', coinAmt, ch.x, ch.y, 44);

  const tokMult = 1 + (lb.outlawTokenBonus || 0) + (cv?.bountyOrder?.tokenBonus || 0);
  const tokAmt = Math.max(1, Math.round((1 + meta.tier) * tokMult)) * dup;
  dropOutlawCurrency('tower_token', tokAmt, ch.x, ch.y, 44);

  // Experimental R&D Mods are genuinely rare; Base Mod chips remain the workhorse drop
  const expChance = Math.min(0.35, (0.025 * meta.tier) * (1 + (lb.outlawExpModBoost || 0) + (cv?.bountyOrder?.t0Boost || 0)));
  if (Math.random() < expChance) {
    dropOutlawCurrency(rollExperimentalModId(), dup, ch.x, ch.y, 48);
  } else if (Math.random() < 0.72) {
    dropOutlawCurrency('base_mod', dup, ch.x, ch.y, 48);
  }
  if (cv?.bountyOrder?.id === 'syndicate_ambush' && Math.random() < 0.14) {
    dropOutlawCurrency(rollExperimentalModId(), dup, ch.x, ch.y, 48);
  }

  // Vault Keycards: scarce chase entry items, NEVER dropped inside Central Vault
  if (!runtime.inOutlawVault) {
    const keyChance = Math.min(0.28, (0.025 + meta.tier * 0.02) * (1 + (lb.outlawKeycardBoost || 0) + (cv?.bountyOrder?.t0Boost || 0) * 0.5));
    if (Math.random() < keyChance) {
      dropOutlawCurrency('vault_keycard', 1, ch.x, ch.y, 46);
    }
  }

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
  spawnFloater(ch.x, ch.y - 26, `\uE112 ${meta.name}!`, meta.color, meta.tier >= 3);

  if (cv && cv.state === 'reward' && Array.isArray(cv.chests) && cv.chests.every((c: any) => c.opened)) {
    cv.state = 'done';
    recordLeagueQuestProgress('outlaw', 'outlawMaxTier', runtime.mapTier || 1, 'max');
    recordLeagueRun('outlaw', 'completed');
    awardLeaguePoint('outlaw', `\uE108 OUTLAW BOUNTY CLEARED!${dup > 1 ? ` (${dup}× PET!)` : ''}`);
  }
  updateHUD();
  saveGame();
  return true;
}

function completeOutlawFinale(cv: any, lb: Record<string, any>) {
  if (!cv || cv.state !== 'finale') return;
  const dup = Math.max(1, cv?.dropMult || 1);
  cv.curX = cv.x;
  cv.curY = cv.y;
  cv.overdriveMode = '';
  if (!cv.isBounty) {
    cv.chests = [];
    runtime.effects.push({ type: 'nova', x: cv.x, y: cv.y, r: 165, life: 0.45, maxLife: 0.45, color: '#fbbf24' });
    cv.state = 'done';
    recordLeagueQuestProgress('outlaw', 'outlawMaxTier', runtime.mapTier || 1, 'max');
    recordLeagueRun('outlaw', 'completed');
    awardLeaguePoint('outlaw', `\uE108 OUTLAW AMBUSH CLEARED!${dup > 1 ? ` (${dup}× PET!)` : ''}`);
    updateHUD();
    saveGame();
    return;
  }
  const midBonus = (cv.chests || []).filter((c: any) => c.id.endsWith('_mid') && !c.opened);
  spawnOutlawChestSet(cv, lb);
  if (midBonus.length) cv.chests.push(...midBonus);
  runtime.effects.push({ type: 'nova', x: cv.x, y: cv.y, r: 165, life: 0.45, maxLife: 0.45, color: '#fbbf24' });
  cv.state = 'reward';
}

export function updateOutlaws(dt: number, p: any) {
  let hudMsg = '';
  if (runtime.inOutlawVault && runtime.outlawVaultState) {
    const vs = runtime.outlawVaultState;
    const alive = runtime.enemies.filter(e => !e.dead).length;
    hudMsg = vs.bossKilled
      ? `\uE110 Central Vault T${vs.vaultTier} Cleared! Open Safes • [F] / [T] Exit Vault`
      : `\uE110 TOWER Central Vault T${vs.vaultTier} • ${alive} Syndicate Guards Left`;
    return hudMsg;
  }

  for (const cv of (runtime.leagues?.outlaws || [])) {
    const lb = getLeagueBonuses(cv.blessedPets || []);
    cv.curX = cv.x;
    cv.curY = cv.y;
    if (cv.state === 'dormant') {
      cv.promptCd = Math.max(0, (cv.promptCd || 0) - dt);
      if ((cv.promptCd || 0) <= 0 && Math.hypot(cv.x - p.x, cv.y - p.y) < 95) {
        activateOutlawConvoy(cv);
      }
    } else if (cv.state === 'escort') {
      const ord = cv.isBounty ? cv.bountyOrder : null;
      const distToConvoy = Math.hypot(p.x - cv.x, p.y - cv.y);
      cv.inZone = distToConvoy <= (cv.auraR || 720);
      cv.timer = Math.max(0, cv.timer - dt * (cv.inZone ? 1 : 0.5));

      const aliveConvoy = runtime.enemies.filter(e => !e.dead && e.isOutlaw && e.outlawId === cv.id && e.outlawRole !== 'wagon').length;
      cv.overdriveTimer = Math.max(0, (cv.overdriveTimer || 0) - dt);
      if (cv.overdriveTimer <= 0 && (cv.overdriveStacks || 0) > 0) {
        cv.overdriveStacks = Math.max(0, cv.overdriveStacks - dt * 4);
      }
      const stackMult = (cv.overdriveTimer || 0) > 0 ? (1 + Math.min(0.65, (cv.overdriveStacks || 0) * 0.065)) : 1;
      const fullThrottle = aliveConvoy <= 5;
      const paceMult = fullThrottle ? Math.max(2.25, stackMult) : stackMult;
      cv.overdriveMode = !cv.inZone ? '' : (fullThrottle ? 'throttle' : (stackMult > 1.05 ? 'overdrive' : ''));

      if (cv.inZone) {
        advanceOutlawProgress(cv, (1 / 15.0) * (ord?.speedMult || 1) * paceMult * dt);
      }

      const surgeRate = aliveConvoy <= 6 ? 4.5 : (aliveConvoy <= 12 ? 1.8 : 1.0);
      cv.waveCd -= dt * surgeRate;
      const packMul = 1 + (lb.outlawPack || 0);
      if (cv.waveCd <= 0 && aliveConvoy < 60) {
        cv.waveCd = 2.2;
        cv.waveCount = (cv.waveCount || 0) + 1;
        const cnt = Math.min(60 - aliveConvoy, Math.round((8 + Math.floor(Math.random() * 3)) * packMul));
        const enf = cv.waveCount % 2 === 0 ? 1 : 0;
        spawnOutlawAmbushPack(cv, cnt, enf, false);
      }

      if (!cv.surge1Done && cv.progress >= 0.33) {
        cv.surge1Done = true;
        spawnOutlawAmbushPack(cv, Math.round(9 * packMul), 1, false);
        spawnFloater(cv.x, cv.y - 34, '\uE114 AMBUSH WAVE!', '#f97316', true);
      }

      if (!cv.bonusSupplied && cv.progress >= 0.55) {
        cv.bonusSupplied = true;
        if (cv.isBounty) {
          const bonusBox = { id: `och_${cv.id}_mid`, chestType: 'bounty_silver', x: cv.x, y: cv.y, opened: false };
          cv.chests.push(bonusBox);
          spawnOutlawAmbushPack(cv, Math.round(10 * packMul), 2, false);
          spawnFloater(cv.x, cv.y - 34, '\uE112 BONUS BOUNTY CRATE & AMBUSH!', '#38bdf8', true);
        } else {
          spawnOutlawAmbushPack(cv, Math.round(10 * packMul), 2, false);
          spawnFloater(cv.x, cv.y - 34, '\uE114 SYNDICATE REINFORCEMENTS!', '#f97316', true);
        }
      }

      if (!cv.surge2Done && cv.progress >= 0.78) {
        cv.surge2Done = true;
        spawnOutlawAmbushPack(cv, Math.round(9 * packMul), 2, false);
        spawnFloater(cv.x, cv.y - 34, '\uE114 SYNDICATE INTERCEPT!', '#fb923c', true);
      }

      for (const ch of (cv.chests || [])) {
        if (!ch.opened && Math.hypot(p.x - ch.x, p.y - ch.y) < 72) openOutlawChest(cv, ch);
      }

      if (cv.progress >= 1 || cv.timer <= 0) {
        cv.state = 'finale';
        cv.finaleTime = 0;
        cv.overdriveMode = '';
        if (!cv.finaleSpawned) {
          cv.finaleSpawned = true;
          const existingUnits = runtime.enemies.filter(e => !e.dead && e.isOutlaw && e.outlawId === cv.id && e.outlawRole !== 'wagon');
          for (const e of existingUnits) {
            e.aggroRange = 1600;
            if (Math.hypot(e.x - cv.x, e.y - cv.y) > 520) {
              const nearPos = pickOutlawSquadAnchor(cv, p, [], false);
              if (nearPos) {
                e.x = nearPos.x;
                e.y = nearPos.y;
                runtime.effects.push({ type: 'nova', x: nearPos.x, y: nearPos.y, r: 44, life: 0.28, maxLife: 0.28, color: '#fbbf24' });
              }
            }
          }
          const bossPos = pickOutlawSquadAnchor(cv, p, [], false) || { x: cv.x, y: cv.y };
          const boss = spawnLeagueMob(bossPos.x, bossPos.y, 'juggernaut', 'rare', {
            isOutlaw: true, outlawId: cv.id, outlawRole: 'boss', isLeagueBoss: true, customName: 'Syndicate Captain Vane'
          });
          applyOutlawOrderMods(boss, ord);
          if (boss) boss.aggroRange = 1600;
          spawnOutlawAmbushPack(cv, Math.round(8 * packMul), 2, false);
          audio?.playOutlawSiren?.();
          spawnFloater(cv.x, cv.y - 40, '\uE114 SYNDICATE CAPTAIN & GUARD WAVE!', '#fb7185', true);
        }
      }
      const pct = Math.round((cv.progress || 0) * 100);
      const paceTag = !cv.inZone
        ? 'HOLDING — Stay Near Rig'
        : (cv.overdriveMode === 'throttle'
          ? `\uE107 FULL THROTTLE • ${aliveConvoy} Raiders`
          : (cv.overdriveMode === 'overdrive'
            ? `\uE102 OVERDRIVE • ${aliveConvoy} Raiders`
            : `${aliveConvoy} Raiders`));
      const label = cv.isBounty && ord ? `Outlaw Bounty (${ord.name})` : 'Outlaw Ambush';
      hudMsg = `\uE108 ${label}: ${pct}% • ${Math.max(0, Math.ceil(cv.timer))}s • ${paceTag}${cv.dropMult > 1 ? ` • ${cv.dropMult}× DROPS` : ''}`;
    } else if (cv.state === 'finale') {
      cv.finaleTime = (cv.finaleTime || 0) + dt;
      const aliveUnits = runtime.enemies.filter(e => !e.dead && e.isOutlaw && e.outlawId === cv.id && e.outlawRole !== 'wagon');
      for (const e of aliveUnits) {
        e.aggroRange = Math.max(e.aggroRange || 0, 1600);
        if (cv.finaleTime > 2.0 && Math.hypot(e.x - p.x, e.y - p.y) > 600 && Math.hypot(e.x - cv.x, e.y - cv.y) > 600) {
          const nearPos = pickOutlawSquadAnchor(cv, p, [], false);
          if (nearPos) {
            e.x = nearPos.x;
            e.y = nearPos.y;
            runtime.effects.push({ type: 'nova', x: nearPos.x, y: nearPos.y, r: 44, life: 0.28, maxLife: 0.28, color: '#fbbf24' });
          }
        }
      }
      for (const ch of (cv.chests || [])) {
        if (!ch.opened && Math.hypot(p.x - ch.x, p.y - ch.y) < 72) openOutlawChest(cv, ch);
      }
      const captainAlive = aliveUnits.some(e => e.outlawRole === 'boss');
      const finaleLabel = cv.isBounty ? 'Bounty Finale' : 'Outlaw Finale';
      hudMsg = `\uE108 ${finaleLabel}: Defeat Syndicate Captain Vane! (${aliveUnits.length} Guards)`;
      if (cv.captainKilled || !captainAlive) {
        completeOutlawFinale(cv, lb);
      }
    } else if (cv.state === 'reward') {
      const unopened = (cv.chests || []).filter((c: any) => !c.opened);
      if (unopened.length === 0) {
        cv.state = 'done';
      } else {
        hudMsg = `\uE112 Bounty Loot Ready! (${unopened.length} Chest${unopened.length === 1 ? '' : 's'} Left — Walk Close or [F])`;
        for (const ch of unopened) {
          if (Math.hypot(p.x - ch.x, p.y - ch.y) < 72) openOutlawChest(cv, ch);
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
  if (it.corrupted || it.bricked || it.mirrored) return { ok: false, msg: 'Corrupted, Bricked, or Mirrored gear cannot be modified.' };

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
    tier: 1, sequenceTier:rolled.tier, kind:'implicit' as const,
    statKey:rolled.stat, affixId:rolled.id, value:rolled.val,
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

export function rerollSequenceValue(itemUid: string) {
  const found = findOutlawItemByUid(itemUid);
  if (!found || !found.item) return { ok: false, msg: 'Select a valid Weapon or Offhand first.' };
  const it = found.item;
  if (it.corrupted || it.bricked || it.mirrored) return { ok: false, msg: 'Corrupted or Mirrored gear cannot be modified.' };
  const seq = Array.isArray(it.implicits) ? it.implicits.find((imp: any) => imp && imp.sequence) : null;
  if (!seq) return { ok: false, msg: 'Item has no Syndicate Sequence installed yet.' };
  if ((state.currencies.tower_coin || 0) < 6) {
    return { ok: false, msg: `Requires 6× TOWER Coin (have ${state.currencies.tower_coin || 0}).` };
  }
  const pool = SYNDICATE_SEQUENCES[String(seq.sequenceTier || seq.tier || 'basic')] || SYNDICATE_SEQUENCES.basic;
  const tpl = pool.find(s => s.id === seq.id);
  const mn = tpl ? tpl.min : (seq.min ?? seq.val);
  const mx = tpl ? tpl.max : (seq.max ?? seq.val);
  state.currencies.tower_coin -= 6;
  seq.min = mn;
  seq.max = mx;
  seq.val = Math.round(mn + Math.random() * (mx - mn));
  normalizeItem(it);
  audio?.playSequenceCraft?.();
  saveGame();
  updateHUD();
  return {
    ok: true,
    seq,
    msg: `Recalibrated Sequence on ${it.name}: +${seq.val}${seq.unit || ''} ${seq.label}!`
  };
}

// === TOWER CO. CENTRAL VAULT SUBREALM (NON-SUSTAINABLE: NO KEYCARD DROPS INSIDE) ===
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
  if (Math.random() < 0.12 + vTier * 0.04) {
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
  spawnFloater(pr.x, pr.y - 26, `\uE110 VAULT SAFE OPENED!`, '#fbbf24', true);
  saveGame();
  return true;
}

export function enterCentralVault(requestedTier = 1) {
  if (runtime.inOutlawVault || runtime.inAbyssDepths || runtime.overrealm) return false;
  const maxUnlocked = Math.max(1, Math.min(5, state.outlaw?.maxVaultTier || 1));
  const vaultTier = Math.max(1, Math.min(maxUnlocked, Math.floor(requestedTier || 1)));
  if ((state.currencies.vault_keycard || 0) < 1) {
    showLootBanner('\uE115 Need 1× Vault Keycard to breach TOWER Co. Central Vault!', 'text-sky-300');
    return false;
  }
  closeModal();
  return startLeagueEncounter('outlaw', { x: runtime.player.x, y: runtime.player.y }, proc => startVault(vaultTier, proc));
}

function startVault(vaultTier: number, proc: LeagueProc) {
  if (!(state.currencies.vault_keycard >= 1)) return;
  state.currencies.vault_keycard -= 1;

  const dropMult = Math.max(1, proc.mult || 1);
  const blessedPets = proc.pets || [];

  runtime.savedParentMap = {
    suspended: suspendMirage(),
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

  const VW = 78, VH = 44;
  runtime.inOutlawVault = true;
  runtime.mode = 'map';
  runtime.biome = BIOMES.find(b=>b.id==='crimson_temple') || BIOMES[0];
  const baseTier = Math.max(runtime.mapTier || 1, state.maxTierUnlocked || 1, 1 + (vaultTier - 1) * 3);
  runtime.mapTier = Math.min(16, baseTier);
  runtime.monsterLevel = Math.max(state.level, 65 + (vaultTier - 1) * 3);
  runtime.mapMods = [];
  runtime.mapStats = { pack: 20, hp: (vaultTier - 1) * 35, dmg: (vaultTier - 1) * 18, turbo: 0, multiproj: 0, extraElem: null, extraRares: 1, twinned: false, ground: null, elemWeak: 0, mobCrit: 0, iiq: 60 + vaultTier * 20, iir: 80 + vaultTier * 25 };
  runtime.mapW = VW; runtime.mapH = VH;
  runtime.grid = new Uint8Array(VW * VH);
  runtime.explored = new Uint8Array(VW * VH);
  runtime.chunks.clear();
  clearBladeVortex();
  resetCurseSupports(); runtime.brands = []; runtime.brandMeteors = []; runtime.totems = [];
  runtime.enemies = []; runtime.projectiles = []; runtime.enemyProjs = [];
  runtime.hazards = []; runtime.effects = []; runtime.particles = [];
  runtime.groundLoot = []; runtime.props = []; runtime.targetEnemy = null;
  runtime.leagues = { breaches: [], abysses: [], rituals: [], legions: [], expeditions: [], afterlights: [], outlaws: [] };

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
    const nextMob = rollPack(['vanguard', 'stalker']);
    const cnt = 12 + vaultTier * 2;
    for (let k = 0; k < cnt; k++) {
      const mx = (ch.x + 1 + Math.random() * (ch.w - 2)) * TILE_SIZE;
      const my = (ch.y + 1 + Math.random() * (ch.h - 2)) * TILE_SIZE;
      if (isWalkable(mx, my)) {
        spawnLeagueMob(mx, my, nextMob(), k < 2 ? 'rare' : (k < 6 ? 'magic' : 'normal'), {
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
  const nextGuard = rollPack(['archer', 'vanguard']);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    const gx = bx + Math.cos(a) * 125, gy = by + Math.sin(a) * 125;
    if (isWalkable(gx, gy)) {
      spawnLeagueMob(gx, gy, nextGuard(), k < 3 ? 'rare' : 'magic', {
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
  document.getElementById('zoneSub')!.textContent = keyHints(`Monster Lv. ${runtime.monsterLevel} • Defeat Director Thorne • [T] / [F] Exit`);
  audio?.playOutlawSiren?.();
  showLootBanner(`\uE110 BREACHED TOWER CENTRAL VAULT TIER ${vaultTier}!`, 'text-amber-300');
  if (typeof Engine3D !== 'undefined' && Engine3D.active) Engine3D.rebuildLevel();
  updateHUD(); saveGame();
  return true;
}

export function exitCentralVault() {
  if (!runtime.inOutlawVault || !runtime.savedParentMap) return false;
  const s = runtime.savedParentMap;
  runtime.inOutlawVault = false;
  runtime.outlawVaultState = null;
  restoreParent();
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
  clearBladeVortex();
  resetCurseSupports(); runtime.brands = []; runtime.brandMeteors = []; runtime.totems = [];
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
  showLootBanner('\uE10A EXITED CENTRAL VAULT', 'text-amber-300');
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
  if (cv) cv.kills = (cv.kills || 0) + 1;
  recordLeagueQuestProgress('outlaw', 'outlawKills', 1);

  const ordCoinBonus = cv?.isBounty ? (cv.bountyOrder?.coinBonus || 0) : 0;
  const ordTokenBonus = cv?.isBounty ? (cv.bountyOrder?.tokenBonus || 0) : 0;

  if (cv && cv.state === 'escort') {
    cv.overdriveTimer = 2.6;
    cv.overdriveStacks = Math.min(10, (cv.overdriveStacks || 0) + (e.outlawRole === 'enforcer' ? 3 : 1));
    if (e.outlawRole === 'courier') {
      advanceOutlawProgress(cv, 0.006);
    } else if (e.outlawRole === 'enforcer') {
      advanceOutlawProgress(cv, 0.045);
      if ((cv.bonusTimeAdded || 0) < 10) {
        const add = Math.min(2.0, 10 - (cv.bonusTimeAdded || 0));
        cv.bonusTimeAdded = (cv.bonusTimeAdded || 0) + add;
        cv.timer = Math.min(cv.maxTimer || 30, cv.timer + add);
      }
      spawnFloater(e.x, e.y - 34, '\uE102 +4.5% HIJACK OVERDRIVE!', '#fde047', false);
    }
  }

  if (cv && cv.state === 'finale' && e.outlawRole === 'boss') {
    cv.captainKilled = true;
    spawnFloater(e.x, e.y - 38, cv.isBounty ? '\uE104 CAPTAIN DOWN! BOUNTY UNLOCKED!' : '\uE104 CAPTAIN DOWN!', '#fbbf24', true);
    completeOutlawFinale(cv, lb);
  }

  if (e.outlawRole === 'wagon') {
    dropOutlawCurrency('tower_coin', Math.round(4 * (1 + (lb.outlawCoinBonus || 0) + ordCoinBonus)) * dup, e.x, e.y, 44);
    spawnFloater(e.x, e.y - 30, '\uE12F CONVOY STOPPED!', '#fbbf24', true);
    return;
  }

  if (e.outlawRole === 'courier' || e.outlawRole === 'vault_guard') {
    if (Math.random() < 0.30) {
      dropOutlawCurrency('tower_coin', Math.max(1, Math.round(1 * (1 + (lb.outlawCoinBonus || 0) + ordCoinBonus))) * dup, e.x, e.y, 34);
    }
    if (Math.random() < 0.14) {
      dropOutlawCurrency('base_mod', dup, e.x, e.y, 34);
    }
  }

  if (e.outlawRole === 'enforcer' || e.outlawRole === 'boss') {
    recordLeagueQuestProgress('outlaw', 'outlawEnforcers', 1);
    const coinAmt = Math.max(1, Math.round((e.outlawRole === 'boss' ? 5 : 2) * (1 + (lb.outlawCoinBonus || 0) + ordCoinBonus))) * dup;
    dropOutlawCurrency('tower_coin', coinAmt, e.x, e.y, 44);
    const tokAmt = Math.max(1, Math.round((e.outlawRole === 'boss' ? 3 : 1) * (1 + ordTokenBonus))) * dup;
    dropOutlawCurrency('tower_token', tokAmt, e.x, e.y, 44);

    // Rare Experimental Mods on Enforcers/Captain
    const expChance = Math.min(0.45, (e.outlawRole === 'boss' ? 0.15 : 0.04) * (1 + (lb.outlawExpModBoost || 0)));
    if (Math.random() < expChance) {
      dropOutlawCurrency(rollExperimentalModId(), dup, e.x, e.y, 48);
    } else if (Math.random() < 0.48) {
      dropOutlawCurrency('base_mod', dup, e.x, e.y, 44);
    }

    // Keycards strictly outside Central Vault and far rarer so runs cannot sustain infinitely
    if (!runtime.inOutlawVault) {
      const kcChance = Math.min(0.32, (e.outlawRole === 'boss' ? 0.12 : 0.03) * (1 + (lb.outlawKeycardBoost || 0)));
      if (Math.random() < kcChance) dropOutlawCurrency('vault_keycard', 1, e.x, e.y, 44);
    }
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
    if (vTier >= 4 && Math.random() < 0.25) {
      dropOutlawCurrency(rollExperimentalModId(), dup, e.x, e.y, 54);
    }

    const bossItem = makeItem(null, Math.random() < (0.45 + vTier * 0.08) ? 'unique' : 'rare', (runtime.monsterLevel || 70) + 2, 0.8 + (lb.outlawTierBoost || 0), { lootTier: Math.random() < 0.55 ? 5 : 4, rarityBonus: 3.2 });
    if (passesLootFilter({kind:'item', item:bossItem})) {
      if (bossItem.rarity === 'unique' && bossItem.utier === 0) {
        audio?.playDrop?.(5, 0);
        showLootBanner(`\uE104 [VAULT T0 UNIQUE] ${bossItem.name}!`, 'text-yellow-300');
      } else if (bossItem.rarity === 'rare' && (bossItem.lootTier || 1) >= 5) {
        audio?.playT1Drop?.();
      } else {
        audio?.playDrop?.(4, bossItem.utier ?? null);
      }
    }
    for (let d = 0; d < dup; d++) {
      const copy = d === 0 ? bossItem : cloneDroppedItem(bossItem);
      runtime.groundLoot.push({ kind: 'item', item: copy, x: e.x, y: e.y, tx: e.x + (Math.random() - 0.5) * 60, ty: e.y + (Math.random() - 0.5) * 52, t: 0 });
      recordDropFeed({ kind: 'item', item: copy });
    }
    vs.exitPortal = { x: e.x, y: e.y };
    runtime.effects.push({ type: 'nova', x: e.x, y: e.y, r: 175, life: 0.55, maxLife: 0.55, color: '#fbbf24' });
    awardLeaguePoint('outlaw', `\uE110 CENTRAL VAULT TIER ${vTier} CLEARED!`);
    showLootBanner(`\uE10A VAULT PORTAL OPENED! Press [F] or [T] to Exit!`, 'text-amber-300');
    saveGame();
  }
}
