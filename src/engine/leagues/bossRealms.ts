import { REALM_BIOMES } from '../../data/biomes';
import { TILE_SIZE } from '../../data/constants';
import { CURRENCIES } from '../../data/currencies';
import { BOSS_REALMS } from '../../data/leagues';
import { Engine3D } from '../../render/engine3d';
import { audio } from '../../render/audio';
import { makeItem } from '../../state/items';
import { saveGame } from '../../state/save';
import { resetPlayerTempBuffs } from '../../state/stats';
import { runtime, state } from '../../state/store';
import { recordCurrencyDrop, recordRealmBossKill, recordRealmBossRun } from '../../state/tracker';
import { recordDropFeed, resetDummyDps, showLootBanner, triggerDivineAlert, updateBarsHUD, updateHUD } from '../../ui/hud';
import { cloneDroppedItem, dropLootAt } from '../loot';
import { computeMobBaseHp, isWalkable } from '../mapGen';
import { startLeagueEncounter, type LeagueProc } from '../pactspirits';
import { spawnFloater } from '../update';
import { dropLegionReward } from './legion';
import { awardLeaguePoint, getLeagueBonuses, recordLeagueQuestProgress, spawnLeagueMob } from './shared';

export type BossRealmId = keyof typeof BOSS_REALMS;

/** Computes scaled tier and monster levels for summonable boss realms based on maxTierUnlocked. */
export function getBossRealmTierInfo(): { tier: number; baseMlvl: number; bossMlvl: number } {
  const tier = Math.max(1, Math.min(16, Math.floor(Number(state?.maxTierUnlocked) || 1)));
  const baseMlvl = (state?.level || 1) + (tier - 1) * 2;
  return { tier, baseMlvl, bossMlvl: baseMlvl + 3 };
}

/** Deterministic pinnacle boss HP & ES scaling with both player level and highest unlocked tier. */
export function computeBossRealmHp(playerLevel: number, tier: number, realmId: BossRealmId): { hp: number; es: number } {
  const lvl = Math.max(1, Math.min(100, Number(playerLevel) || 1));
  const t = Math.max(1, Math.min(16, Number(tier) || 1));
  const bossMlvl = lvl + (t - 1) * 2 + 3;
  const baseHp = computeMobBaseHp(bossMlvl, 1);
  const tierScale = Math.pow(1.12, t - 1);
  const levelScale = 1 + Math.pow(lvl / 50, 1.45);
  const realmBonus = realmId === 'breach' ? 1.25 : 1.0;
  const hp = Math.round(baseHp * 65 * tierScale * levelScale * realmBonus);
  const es = Math.round(hp * 0.25);
  return { hp, es };
}

/** Spends splinters from the Hideout and generates the themed ~5x Breach or Legion boss realm. */
export function enterBossRealm(realmId: BossRealmId): boolean {
  const def = BOSS_REALMS[realmId];
  const biome = REALM_BIOMES[realmId];
  if (!def || !biome || !state) return false;
  if (runtime.mode !== 'hideout') {
    showLootBanner('🔒 Return to Hideout to open a Boss Realm.', 'text-amber-300');
    return false;
  }
  const owned = state.currencies?.[def.currencyId] || 0;
  if (owned < def.cost) {
    const cur = CURRENCIES[def.currencyId];
    showLootBanner(`Need ${def.cost} ${cur?.icon || ''} ${cur?.name || def.currencyId}!`, 'text-rose-300');
    return false;
  }

  return startLeagueEncounter(realmId, { x: runtime.player.x, y: runtime.player.y }, proc => startBossRealm(realmId, proc));
}

function startBossRealm(realmId: BossRealmId, proc: LeagueProc) {
  const def = BOSS_REALMS[realmId];
  const biome = REALM_BIOMES[realmId];
  if (!(state.currencies[def.currencyId] >= def.cost)) return;
  state.currencies[def.currencyId] -= def.cost;
  recordRealmBossRun(realmId);
  resetDummyDps();
  resetPlayerTempBuffs();

  const { tier, baseMlvl, bossMlvl } = getBossRealmTierInfo();
  const RW = 100;

  runtime.inAbyssDepths = false;
  runtime.savedParentMap = null;
  runtime.depthsState = null;
  runtime.mode = 'map';
  runtime.biome = biome;
  runtime.mapTier = tier;
  runtime.monsterLevel = baseMlvl;
  runtime.mapMods = [];
  runtime.mapCorrupted = false;
  runtime.mapVaalImplicit = null;
  runtime.mapRarity = 'rare';
  runtime.mapCompleted = false;
  runtime.mapTime = 0;
  runtime.damageLog = [];
  runtime.mapStats = { iiq: 45, iir: 65, pack: 0, hp: 20 + tier * 6, dmg: 10, turbo: 0 };
  runtime.mapW = RW;
  runtime.mapH = RW;
  runtime.grid = new Uint8Array(RW * RW);
  runtime.explored = new Uint8Array(RW * RW);
  runtime.chunks = new Map();
  runtime.enemies = [];
  runtime.projectiles = [];
  runtime.enemyProjs = [];
  runtime.hazards = [];
  runtime.effects = [];
  runtime.particles = [];
  runtime.groundLoot = [];
  runtime.props = [];
  runtime.portalPos = null;
  runtime.targetEnemy = null;
  runtime._ashProcCd = 0;
  runtime.shrines = [];
  runtime.activeShrines = {};
  runtime.strongboxes = [];
  runtime.pendingEchoCasts = [];
  runtime.hoveredStrongboxId = null;
  runtime.leagues = { breaches: [], abysses: [], rituals: [], legions: [], expeditions: [], afterlights: [] };
  runtime.ritual = { tribute: 0, completed: 0, activeAltarId: null, offerings: [], rerolls: 0, freeRerolls: 0 };

  const clampTile = (v: number) => Math.max(2, Math.min(RW - 3, v));
  const carveRect = (rx: number, ry: number, rw: number, rh: number) => {
    const x0 = clampTile(rx), y0 = clampTile(ry);
    const x1 = clampTile(rx + rw - 1), y1 = clampTile(ry + rh - 1);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) runtime.grid[y * RW + x] = 1;
    }
  };
  const carveCircle = (cx: number, cy: number, rad: number) => {
    const rSq = rad * rad;
    const x0 = clampTile(cx - rad), x1 = clampTile(cx + rad);
    const y0 = clampTile(cy - rad), y1 = clampTile(cy + rad);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx, dy = y - cy;
        if (dx * dx + dy * dy <= rSq) runtime.grid[y * RW + x] = 1;
      }
    }
  };
  const carveCorridor = (x0: number, y0: number, x1: number, y1: number, halfW: number) => {
    let x = x0, y = y0;
    while (x !== x1) {
      for (let dy = -halfW; dy <= halfW; dy++) {
        runtime.grid[clampTile(y + dy) * RW + clampTile(x)] = 1;
      }
      x += Math.sign(x1 - x);
    }
    while (y !== y1) {
      for (let dx = -halfW; dx <= halfW; dx++) {
        runtime.grid[clampTile(y) * RW + clampTile(x + dx)] = 1;
      }
      y += Math.sign(y1 - y);
    }
  };

  let startX = 0;
  let startY = 0;
  let bx = 0;
  let by = 0;
  const arenaRadiusTiles = 14;
  const arenaRadiusPx = arenaRadiusTiles * TILE_SIZE;

  const breachPath = [
    { cx: 26, cy: 78, r: 9,  chest: false },
    { cx: 22, cy: 62, r: 9,  chest: true },
    { cx: 38, cy: 52, r: 10, chest: false },
    { cx: 56, cy: 56, r: 9,  chest: true },
    { cx: 64, cy: 40, r: 10, chest: false },
    { cx: 54, cy: 24, r: 9,  chest: true }
  ];
  const legionPlazas = [
    { x: 30, y: 69, w: 40, h: 13, cx: 50, cy: 75 },
    { x: 26, y: 52, w: 48, h: 14, cx: 50, cy: 59 },
    { x: 30, y: 36, w: 40, h: 13, cx: 50, cy: 42 }
  ];

  if (realmId === 'breach') {
    const startPt = { cx: 12, cy: 86, r: 8 };
    carveCircle(startPt.cx, startPt.cy, startPt.r);
    let prev = { cx: startPt.cx, cy: startPt.cy };
    for (const ch of breachPath) {
      carveCircle(ch.cx, ch.cy, ch.r);
      carveCorridor(prev.cx, prev.cy, ch.cx, ch.cy, 3);
      prev = ch;
    }
    // Threshold gateway leading into the circular Breach Boss Arena
    carveCorridor(61, 22, 68, 19, 2);
    carveCircle(80, 18, arenaRadiusTiles);
    startX = startPt.cx * TILE_SIZE + 32;
    startY = startPt.cy * TILE_SIZE + 32;
    bx = 80 * TILE_SIZE + 32;
    by = 18 * TILE_SIZE + 32;
  } else {
    carveRect(42, 86, 16, 10);
    carveRect(45, 36, 10, 52);
    for (const pl of legionPlazas) carveRect(pl.x, pl.y, pl.w, pl.h);
    // Colosseum threshold gate leading into the circular Legion Boss Arena
    carveRect(47, 29, 6, 9);
    carveCircle(50, 17, arenaRadiusTiles);
    startX = 50 * TILE_SIZE + 32;
    startY = 91 * TILE_SIZE + 32;
    bx = 50 * TILE_SIZE + 32;
    by = 17 * TILE_SIZE + 32;
  }

  runtime.player.x = startX;
  runtime.player.y = startY;

  const blessedPets = Array.isArray(proc.pets) ? [...proc.pets] : [];
  const dropMult = Math.max(1, proc.mult || 1);
  runtime.bossRealm = {
    id: realmId,
    name: def.name,
    bossName: def.bossName,
    icon: def.icon,
    color: def.color,
    tier,
    monsterLevel: baseMlvl,
    bossMonsterLevel: bossMlvl,
    dropMult,
    blessedPets,
    bossKilled: false,
    entrancePortal: { x: startX, y: startY },
    exitPortal: null,
    bossArena: { x: bx, y: by, radiusPx: arenaRadiusPx },
    arenaEntered: false
  };

  const lb = getLeagueBonuses(blessedPets);
  const densityBonus = realmId === 'breach' ? (lb.breachDensity || 0) : (lb.legionDensity || 0);
  const legionRewardPool = ['currency', 'unique', 'gem', 'jeweller', 'armor'];

  if (realmId === 'breach') {
    let chestIdx = 0;
    breachPath.forEach((ch, ci) => {
      const cnt = Math.round(22 * (1 + densityBonus));
      for (let k = 0; k < cnt; k++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.sqrt(Math.random()) * Math.max(1, ch.r - 1.5) * TILE_SIZE;
        const mx = ch.cx * TILE_SIZE + 32 + Math.cos(ang) * rad;
        const my = ch.cy * TILE_SIZE + 32 + Math.sin(ang) * rad;
        if (!isWalkable(mx, my)) continue;
        const mt = biome.mobs[k % biome.mobs.length];
        const rar = k < 4 ? 'rare' : k < 10 ? 'magic' : 'normal';
        spawnLeagueMob(mx, my, mt, rar, { isBreach: true, inBossRealm: 'breach' });
      }
      if (ch.chest) {
        chestIdx++;
        runtime.props.push({
          type: 'realm_chest',
          realmId: 'breach',
          rewardType: null,
          x: ch.cx * TILE_SIZE + 32,
          y: ch.cy * TILE_SIZE + 32,
          opened: false
        });
      }
      const bOff = (ch.r - 2) * TILE_SIZE;
      runtime.props.push(
        { type: 'brazier', x: ch.cx * TILE_SIZE + 32 - bOff * 0.6, y: ch.cy * TILE_SIZE + 32 - bOff * 0.6, seed: (ci + 1) * 31, color: def.color },
        { type: 'brazier', x: ch.cx * TILE_SIZE + 32 + bOff * 0.6, y: ch.cy * TILE_SIZE + 32 + bOff * 0.6, seed: (ci + 1) * 37, color: def.color }
      );
    });
    // Threshold gate braziers
    [
      [63, 19], [63, 24], [66, 17], [66, 22]
    ].forEach(([tx, ty], i) => {
      runtime.props.push({ type: 'brazier', x: tx * TILE_SIZE + 32, y: ty * TILE_SIZE + 32, seed: 200 + i * 7, color: def.color });
    });
    void chestIdx;
  } else {
    legionPlazas.forEach((pl, ci) => {
      const cnt = Math.round(38 * (1 + densityBonus));
      for (let k = 0; k < cnt; k++) {
        const mx = (pl.x + 1.5 + Math.random() * (pl.w - 3)) * TILE_SIZE;
        const my = (pl.y + 1.5 + Math.random() * (pl.h - 3)) * TILE_SIZE;
        if (!isWalkable(mx, my)) continue;
        const mt = biome.mobs[k % biome.mobs.length];
        const rar = k < 6 ? 'rare' : k < 16 ? 'magic' : 'normal';
        spawnLeagueMob(mx, my, mt, rar, {
          isLegion: true,
          inBossRealm: 'legion',
          ...(k < 3 ? { rewardType: legionRewardPool[(ci + k) % legionRewardPool.length] } : {})
        });
      }
      runtime.props.push({
        type: 'realm_chest',
        realmId: 'legion',
        rewardType: legionRewardPool[ci % legionRewardPool.length],
        x: pl.cx * TILE_SIZE + 32,
        y: pl.cy * TILE_SIZE + 32,
        opened: false
      });
      runtime.props.push(
        { type: 'brazier', x: (pl.x + 2) * TILE_SIZE + 32, y: (pl.y + 2) * TILE_SIZE + 32, seed: (ci + 1) * 29, color: def.color },
        { type: 'brazier', x: (pl.x + pl.w - 3) * TILE_SIZE + 32, y: (pl.y + 2) * TILE_SIZE + 32, seed: (ci + 1) * 31, color: def.color },
        { type: 'brazier', x: (pl.x + 2) * TILE_SIZE + 32, y: (pl.y + pl.h - 3) * TILE_SIZE + 32, seed: (ci + 1) * 37, color: def.color },
        { type: 'brazier', x: (pl.x + pl.w - 3) * TILE_SIZE + 32, y: (pl.y + pl.h - 3) * TILE_SIZE + 32, seed: (ci + 1) * 41, color: def.color }
      );
    });
    // Avenue patrols along the causeway
    [84, 67, 50].forEach((ay, ai) => {
      for (let k = 0; k < 12; k++) {
        const mx = (46 + Math.random() * 8) * TILE_SIZE;
        const my = (ay - 1.5 + Math.random() * 3) * TILE_SIZE;
        if (!isWalkable(mx, my)) continue;
        const rar = k < 2 ? 'rare' : k < 6 ? 'magic' : 'normal';
        spawnLeagueMob(mx, my, biome.mobs[(k + ai) % biome.mobs.length], rar, { isLegion: true, inBossRealm: 'legion' });
      }
    });
    // Symmetrical avenue & gate braziers
    [83, 67, 50, 35, 30].forEach((byTile, i) => {
      const lx = byTile <= 35 ? 47 : 46;
      const rx = byTile <= 35 ? 52 : 53;
      runtime.props.push(
        { type: 'brazier', x: lx * TILE_SIZE + 32, y: byTile * TILE_SIZE + 32, seed: 300 + i * 11, color: def.color },
        { type: 'brazier', x: rx * TILE_SIZE + 32, y: byTile * TILE_SIZE + 32, seed: 305 + i * 11, color: def.color }
      );
    });
  }

  // Boss + Deterministic Scaling + Arena Ring
  runtime.monsterLevel = bossMlvl;
  const boss = spawnLeagueMob(bx, by, realmId === 'breach' ? 'weaver' : 'juggernaut', 'rare', {
    isBoss: true,
    isLeagueBoss: true,
    isRealmBoss: realmId,
    inBossRealm: realmId,
    ...(realmId === 'breach' ? { isBreach: true } : { isLegion: true, isLegionGeneral: true }),
    customName: def.bossName,
    r: 38
  });
  const scaled = computeBossRealmHp(state.level || 1, tier, realmId);
  boss.hp = scaled.hp;
  boss.maxHp = scaled.hp;
  boss.es = scaled.es;
  boss.maxEs = scaled.es;
  runtime.monsterLevel = baseMlvl;

  if (realmId === 'breach') {
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const gx = bx + Math.cos(a) * 240;
      const gy = by + Math.sin(a) * 240;
      if (isWalkable(gx, gy)) {
        spawnLeagueMob(gx, gy, k % 2 === 0 ? 'stalker' : 'cultist', k < 3 ? 'rare' : 'magic', { isBreach: true, inBossRealm: 'breach' });
      }
    }
  } else {
    const ltOffsets = [[-200, -90, 'unique'], [200, -90, 'currency']] as const;
    ltOffsets.forEach(([dx, dy, rType], idx) => {
      const lx = bx + dx, ly = by + dy;
      if (isWalkable(lx, ly)) {
        spawnLeagueMob(lx, ly, 'vanguard', 'rare', {
          isLegion: true,
          inBossRealm: 'legion',
          rewardType: rType,
          customName: idx === 0 ? 'Eternal Standard-Bearer' : 'Timeless Centurion'
        });
      }
    });
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      const gx = bx + Math.cos(a) * 240;
      const gy = by + Math.sin(a) * 240;
      if (isWalkable(gx, gy)) {
        spawnLeagueMob(gx, gy, k % 2 === 0 ? 'vanguard' : 'archer', 'magic', { isLegion: true, inBossRealm: 'legion' });
      }
    }
  }

  // Ring of 10 glowing braziers outlining the circular Boss Arena
  const arenaBrazierRad = 12.2 * TILE_SIZE;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const ax = bx + Math.cos(a) * arenaBrazierRad;
    const ay = by + Math.sin(a) * arenaBrazierRad;
    if (isWalkable(ax, ay)) {
      runtime.props.push({ type: 'brazier', x: ax, y: ay, seed: 400 + i * 13, color: def.color });
    }
  }

  runtime.totalMapMobs = runtime.enemies.length;
  document.getElementById('btnPortal')?.classList.remove('hidden');
  document.getElementById('activeMapModsPanel')?.classList.add('hidden');
  const titleEl = document.getElementById('zoneTitle');
  if (titleEl) titleEl.textContent = `${def.icon} ${def.name} (T${tier})`;
  const subEl = document.getElementById('zoneSub');
  if (subEl) subEl.textContent = `Monster Lv. ${baseMlvl} (Boss Lv. ${bossMlvl}) • Slay ${def.bossName} • [T] Hideout`;

  audio.playBreachOpen?.();
  showLootBanner(
    `${def.icon} ENTERED ${def.name.toUpperCase()}!`,
    def.bannerCls
  );
  if (typeof Engine3D !== 'undefined' && Engine3D.active) Engine3D.rebuildLevel();
  updateHUD();
  updateBarsHUD();
  saveGame();
  return true;
}

/** Opens a themed Breach Clasped Hand or Legion War Hoard chest inside a boss realm. */
export function openRealmChest(pr: Record<string, any>): boolean {
  if (!pr || pr.opened || !runtime.bossRealm) return false;
  pr.opened = true;
  const br = runtime.bossRealm;
  const dropMult = Math.max(1, br.dropMult || 1);
  const petIds = br.blessedPets || [];

  if (pr.realmId === 'breach') {
    for (let i = 0; i < 3; i++) {
      dropLootAt(pr.x, pr.y, 2.2, { source: 'breach', rarity: 'rare', tierBoost: 0.4, petIds, dropMult, noSplinter: true });
    }
    const r = Math.random();
    const cid = r < 0.02 ? 'jeweller_perfect' : r < 0.15 ? 'jeweller_greater' : r < 0.45 ? 'jeweller_lesser' : 'uncut_gem';
    if (cid === 'jeweller_perfect') triggerDivineAlert("💎 [BREACH] PERFECT JEWELLER'S ORB!", 'text-yellow-200');
    audio.playDrop?.(CURRENCIES[cid].tier);
    runtime.groundLoot.push({ kind: 'currency', curId: cid, amt: dropMult, x: pr.x, y: pr.y, tx: pr.x + 18, ty: pr.y + 14, t: 0 });
    recordCurrencyDrop(cid, dropMult);
    recordDropFeed({ kind: 'currency', curId: cid, amt: dropMult });
    spawnFloater(pr.x, pr.y - 26, '🟣 CLASPED HAND OPENED!', '#c084fc', true);
  } else {
    const pool = ['currency', 'unique', 'gem', 'jeweller', 'armor'];
    for (let i = 0; i < 2; i++) {
      const rt = i === 0 ? (pr.rewardType || 'currency') : pool[Math.floor(Math.random() * pool.length)];
      dropLegionReward(pr.x, pr.y, rt, { petIds, dropMult, tierBoost: 0.35 });
    }
    spawnFloater(pr.x, pr.y - 26, '⚔️ ETERNAL WAR HOARD OPENED!', '#fbbf24', true);
  }

  runtime.effects.push({ type: 'slam', x: pr.x, y: pr.y, r: 90, life: 0.35, maxLife: 0.35, color: pr.realmId === 'breach' ? '#c084fc' : '#f59e0b' });
  audio.playDrop?.(3);
  updateHUD();
  saveGame();
  return true;
}

/** Handles themed boss rewards, exit portal spawning, and quest progress on boss realm kill. */
export function onBossRealmBossKilled(e: Record<string, any>): void {
  if (!e?.isRealmBoss || !runtime.bossRealm || runtime.bossRealm.bossKilled) return;
  const br = runtime.bossRealm;
  br.bossKilled = true;
  recordRealmBossKill(br.id);
  const def = BOSS_REALMS[br.id as BossRealmId];
  const dropMult = Math.max(1, br.dropMult || 1);
  const petIds = br.blessedPets || [];
  const lb = getLeagueBonuses(petIds);

  const dropCur = (curId: string, baseAmt: number, ox: number, oy: number) => {
    const amt = Math.max(1, baseAmt) * dropMult;
    audio.playCurrencyDrop(curId);
    if (curId === 'divine') {
      triggerDivineAlert(`✦ [${def.shortName.toUpperCase()}] DIVINE ORB DROPPED! ✦`, 'text-amber-100');
    } else if (curId === 'jeweller_perfect') {
      triggerDivineAlert(`💎 [${def.shortName.toUpperCase()}] PERFECT JEWELLER'S ORB!`, 'text-yellow-200');
    } else if (curId === 'coc_gem') {
      triggerDivineAlert(`👑 [${def.shortName.toUpperCase()}] CAST ON CRIT SUPPORT! 👑`, 'text-yellow-300');
    }
    runtime.groundLoot.push({ kind: 'currency', curId, amt, x: e.x, y: e.y, tx: e.x + ox, ty: e.y + oy, t: 0 });
    recordCurrencyDrop(curId, amt);
    recordDropFeed({ kind: 'currency', curId, amt });
  };

  const dropGear = (item: any) => {
    if (item.rarity === 'unique' && item.utier === 0) {
      audio.playDrop?.(5, 0);
      triggerDivineAlert(`👑 [${def.shortName.toUpperCase()} T0 UNIQUE] ${item.name}!`, 'text-yellow-300');
    } else if (item.rarity === 'rare' && (item.lootTier || 1) >= 5) {
      audio.playT1Drop?.();
    } else {
      audio.playDrop?.(4, item.utier ?? null);
    }
    for (let d = 0; d < dropMult; d++) {
      const copy = d === 0 ? item : cloneDroppedItem(item);
      runtime.groundLoot.push({ kind: 'item', item: copy, x: e.x, y: e.y, tx: e.x + (Math.random() - 0.5) * 64, ty: e.y + (Math.random() - 0.5) * 56, t: 0 });
      recordDropFeed({ kind: 'item', item: copy });
    }
  };

  if (br.id === 'breach') {
    for (let i = 0; i < 10; i++) {
      dropLootAt(e.x, e.y, 3.0, { source: 'breach', rarity: 'rare', tierBoost: 1.0 + (lb.breachApex ? 0.25 : 0), petIds, dropMult, noSplinter: true });
    }
    for (let g = 0; g < 2; g++) {
      const r = Math.random();
      const [cid, amt]: [string, number] = r < 0.03 ? ['coc_gem', 1]
        : r < 0.08 ? ['jeweller_perfect', 1]
        : r < 0.30 ? ['jeweller_greater', 1]
        : r < 0.55 ? ['jeweller_lesser', 2]
        : ['uncut_gem', 2 + Math.floor(Math.random() * 2)];
      dropCur(cid, amt, (g === 0 ? -28 : 28), -16);
    }
    const cr = Math.random();
    const [curId, curAmt]: [string, number] = cr < 0.36
      ? [cr < 0.18 ? 'divine' : 'annulment', 1 + (Math.random() < 0.25 ? 1 : 0)]
      : cr < 0.70
        ? ['exalted', 4 + Math.floor(Math.random() * 4)]
        : ['chaos', 6 + Math.floor(Math.random() * 5)];
    dropCur(curId, curAmt, 0, 24);

    dropGear(makeItem(null, 'unique', br.bossMonsterLevel, 0.9, { rarityBonus: 3.2 }));
    dropGear(makeItem(null, 'rare', br.bossMonsterLevel, 0.9, { lootTier: Math.random() < 0.55 ? 5 : 4, rarityBonus: 3.2, allowFractured: true }));
    recordLeagueQuestProgress('breach', 'breachBosses', 1);
    recordLeagueQuestProgress('breach', 'breachKills', 1);
    awardLeaguePoint('breach', `🟣 ${def.bossName.toUpperCase()} SLAIN!${dropMult > 1 ? ` (${dropMult}× HOARD!)` : ''}`);
  } else {
    for (const rt of ['currency', 'unique', 'gem', 'jeweller', 'armor']) {
      dropLegionReward(e.x, e.y, rt, { petIds, dropMult, tierBoost: 0.75 + (lb.legionApex ? 0.2 : 0) });
    }
    for (let i = 0; i < 6; i++) {
      dropLootAt(e.x, e.y, 2.8, { source: 'legion', rarity: 'rare', tierBoost: 0.9, petIds, dropMult, noSplinter: true });
    }
    const cr = Math.random();
    const [curId, curAmt]: [string, number] = cr < 0.24
      ? [cr < 0.12 ? 'divine' : 'annulment', 1]
      : cr < 0.65
        ? ['exalted', 3 + Math.floor(Math.random() * 3)]
        : ['chaos', 5 + Math.floor(Math.random() * 4)];
    dropCur(curId, curAmt, 0, 24);

    dropGear(makeItem(null, Math.random() < 0.65 ? 'unique' : 'rare', br.bossMonsterLevel, 0.85, { source: 'legion', lootTier: Math.random() < 0.50 ? 5 : 4, rarityBonus: 3.0, allowFractured: true }));
    recordLeagueQuestProgress('legion', 'legionGenerals', 1);
    recordLeagueQuestProgress('legion', 'legionKills', 1);
    awardLeaguePoint('legion', `⚔️ ${def.bossName.toUpperCase()} SLAIN!${dropMult > 1 ? ` (${dropMult}× HOARD!)` : ''}`);
  }

  br.exitPortal = { x: e.x, y: e.y };
  runtime.cam.shake = 14;
  runtime.effects.push({ type: 'nova', x: e.x, y: e.y, r: 190, life: 0.6, maxLife: 0.6, color: def.color });
  const subEl = document.getElementById('zoneSub');
  if (subEl) subEl.textContent = `${def.bossName} Slain! • Loot & Return to Hideout [F] / [T]`;
  updateHUD();
  saveGame();
}
