import { REALM_BIOMES } from '../../data/biomes';
import { TILE_SIZE } from '../../data/constants';
import { CURRENCIES, shouldPlayCurrencySound } from '../../data/currencies';
import { BOSS_REALMS } from '../../data/leagues';
import { Engine3D } from '../../render/engine3d';
import { audio } from '../../render/audio';
import { makeItem } from '../../state/items';
import { saveGame } from '../../state/save';
import { resetPlayerTempBuffs } from '../../state/stats';
import { runtime, state } from '../../state/store';
import { recordDropFeed, resetDummyDps, showLootBanner, triggerDivineAlert, updateBarsHUD, updateHUD } from '../../ui/hud';
import { cloneDroppedItem, dropLootAt } from '../loot';
import { isWalkable } from '../mapGen';
import { rollLeagueDropProc } from '../pactspirits';
import { spawnFloater } from '../update';
import { dropLegionReward } from './legion';
import { awardLeaguePoint, getLeagueBonuses, recordLeagueQuestProgress, spawnLeagueMob } from './shared';

export type BossRealmId = keyof typeof BOSS_REALMS;

interface ChamberDef {
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
}

const REALM_CHAMBERS: Record<BossRealmId, ChamberDef[]> = {
  breach: [
    { x: 3,  y: 31, w: 9,  h: 9,  cx: 7,  cy: 35 },
    { x: 11, y: 23, w: 10, h: 9,  cx: 16, cy: 27 },
    { x: 17, y: 14, w: 10, h: 9,  cx: 22, cy: 18 },
    { x: 26, y: 14, w: 9,  h: 9,  cx: 30, cy: 18 },
    { x: 27, y: 3,  w: 13, h: 12, cx: 33, cy: 9 }
  ],
  legion: [
    { x: 17, y: 35, w: 9,  h: 6, cx: 21, cy: 38 },
    { x: 15, y: 26, w: 13, h: 7, cx: 21, cy: 29 },
    { x: 13, y: 17, w: 17, h: 7, cx: 21, cy: 20 },
    { x: 15, y: 10, w: 13, h: 6, cx: 21, cy: 13 },
    { x: 14, y: 2,  w: 15, h: 8, cx: 21, cy: 6 }
  ]
};

/** Computes scaled tier and monster levels for summonable boss realms based on maxTierUnlocked. */
export function getBossRealmTierInfo(): { tier: number; baseMlvl: number; bossMlvl: number } {
  const tier = Math.max(1, Math.min(16, Math.floor(Number(state?.maxTierUnlocked) || 1)));
  const baseMlvl = (state?.level || 1) + (tier - 1) * 2;
  return { tier, baseMlvl, bossMlvl: baseMlvl + 3 };
}

/** Spends splinters from the Hideout and generates the themed Breach or Legion boss realm. */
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

  state.currencies[def.currencyId] -= def.cost;
  resetDummyDps();
  resetPlayerTempBuffs();

  const { tier, baseMlvl, bossMlvl } = getBossRealmTierInfo();
  const RW = 44;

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
  runtime.mapStats = { iiq: 45, iir: 65, pack: 0, hp: 20, dmg: 10, turbo: 0 };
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
  runtime.leagues = { breaches: [], abysses: [], rituals: [], legions: [], expeditions: [], afterlights: [] };
  runtime.ritual = { tribute: 0, completed: 0, activeAltarId: null, offerings: [], rerolls: 0, freeRerolls: 0 };

  const chambers = REALM_CHAMBERS[realmId];
  chambers.forEach(ch => {
    for (let y = ch.y; y < ch.y + ch.h; y++) {
      for (let x = ch.x; x < ch.x + ch.w; x++) runtime.grid[y * RW + x] = 1;
    }
  });
  for (let i = 1; i < chambers.length; i++) {
    const a = chambers[i - 1], b = chambers[i];
    let x = a.cx, y = a.cy;
    while (x !== b.cx) {
      for (let dy = -1; dy <= 1; dy++) {
        runtime.grid[Math.max(2, Math.min(RW - 3, y + dy)) * RW + x] = 1;
      }
      x += Math.sign(b.cx - x);
    }
    while (y !== b.cy) {
      for (let dx = -1; dx <= 1; dx++) {
        runtime.grid[y * RW + Math.max(2, Math.min(RW - 3, x + dx))] = 1;
      }
      y += Math.sign(b.cy - y);
    }
  }

  const startX = chambers[0].cx * TILE_SIZE + 32;
  const startY = chambers[0].cy * TILE_SIZE + 32;
  runtime.player.x = startX;
  runtime.player.y = startY;

  const proc = typeof rollLeagueDropProc === 'function' ? rollLeagueDropProc(realmId, startX, startY) : { mult: 1, pets: [] };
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
    exitPortal: null
  };

  const lb = getLeagueBonuses(blessedPets);
  const densityBonus = realmId === 'breach' ? (lb.breachDensity || 0) : (lb.legionDensity || 0);
  const legionRewardPool = ['currency', 'unique', 'gem', 'jeweller', 'armor'];

  for (let ci = 1; ci < chambers.length - 1; ci++) {
    const ch = chambers[ci];
    const cnt = Math.round(16 * (1 + densityBonus));
    for (let k = 0; k < cnt; k++) {
      const mx = (ch.x + 1 + Math.random() * (ch.w - 2)) * TILE_SIZE;
      const my = (ch.y + 1 + Math.random() * (ch.h - 2)) * TILE_SIZE;
      if (!isWalkable(mx, my)) continue;
      const mt = biome.mobs[k % biome.mobs.length];
      const rar = k < 3 ? 'rare' : k < 8 ? 'magic' : 'normal';
      const tags: Record<string, any> = realmId === 'breach'
        ? { isBreach: true, inBossRealm: 'breach' }
        : {
            isLegion: true,
            inBossRealm: 'legion',
            ...(k < 2 ? { rewardType: legionRewardPool[(ci + k) % legionRewardPool.length] } : {})
          };
      spawnLeagueMob(mx, my, mt, rar, tags);
    }
    runtime.props.push({
      type: 'realm_chest',
      realmId,
      rewardType: realmId === 'legion' ? legionRewardPool[ci % legionRewardPool.length] : null,
      x: ch.cx * TILE_SIZE + 32,
      y: ch.cy * TILE_SIZE + 32,
      opened: false
    });
    runtime.props.push(
      { type: 'brazier', x: (ch.x + 1) * TILE_SIZE + 32, y: (ch.y + 1) * TILE_SIZE + 32, seed: ci * 31, color: def.color },
      { type: 'brazier', x: (ch.x + ch.w - 2) * TILE_SIZE + 32, y: (ch.y + ch.h - 2) * TILE_SIZE + 32, seed: ci * 37, color: def.color }
    );
  }

  const bossCh = chambers[chambers.length - 1];
  const bx = bossCh.cx * TILE_SIZE + 32;
  const by = bossCh.cy * TILE_SIZE + 32;
  runtime.monsterLevel = bossMlvl;
  const boss = spawnLeagueMob(bx, by, realmId === 'breach' ? 'weaver' : 'juggernaut', 'rare', {
    isBoss: true,
    isLeagueBoss: true,
    isRealmBoss: realmId,
    inBossRealm: realmId,
    ...(realmId === 'breach' ? { isBreach: true } : { isLegion: true, isLegionGeneral: true }),
    customName: def.bossName,
    r: 36
  });
  boss.hp = Math.round(boss.hp * 1.6);
  boss.maxHp = boss.hp;
  boss.es = Math.round(boss.es * 1.4);
  boss.maxEs = boss.es;
  runtime.monsterLevel = baseMlvl;

  if (realmId === 'breach') {
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const gx = bx + Math.cos(a) * 145;
      const gy = by + Math.sin(a) * 145;
      if (isWalkable(gx, gy)) {
        spawnLeagueMob(gx, gy, k % 2 === 0 ? 'stalker' : 'cultist', k < 3 ? 'rare' : 'magic', { isBreach: true, inBossRealm: 'breach' });
      }
    }
  } else {
    const ltOffsets = [[-130, -45, 'unique'], [130, -45, 'currency']] as const;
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
      const gx = bx + Math.cos(a) * 145;
      const gy = by + Math.sin(a) * 145;
      if (isWalkable(gx, gy)) {
        spawnLeagueMob(gx, gy, k % 2 === 0 ? 'vanguard' : 'archer', 'magic', { isLegion: true, inBossRealm: 'legion' });
      }
    }
  }

  runtime.props.push(
    { type: 'brazier', x: (bossCh.x + 1) * TILE_SIZE + 32, y: (bossCh.y + 1) * TILE_SIZE + 32, seed: 83, color: def.color },
    { type: 'brazier', x: (bossCh.x + bossCh.w - 2) * TILE_SIZE + 32, y: (bossCh.y + 1) * TILE_SIZE + 32, seed: 89, color: def.color },
    { type: 'brazier', x: (bossCh.x + 1) * TILE_SIZE + 32, y: (bossCh.y + bossCh.h - 2) * TILE_SIZE + 32, seed: 91, color: def.color },
    { type: 'brazier', x: (bossCh.x + bossCh.w - 2) * TILE_SIZE + 32, y: (bossCh.y + bossCh.h - 2) * TILE_SIZE + 32, seed: 97, color: def.color }
  );

  runtime.totalMapMobs = runtime.enemies.length;
  document.getElementById('btnPortal')?.classList.remove('hidden');
  document.getElementById('activeMapModsPanel')?.classList.add('hidden');
  const titleEl = document.getElementById('zoneTitle');
  if (titleEl) titleEl.textContent = `${def.icon} ${def.name} (T${tier})`;
  const subEl = document.getElementById('zoneSub');
  if (subEl) subEl.textContent = `Monster Lv. ${baseMlvl} (Boss Lv. ${bossMlvl}) • Slay ${def.bossName} • [T] Hideout`;

  audio.playBreachOpen?.();
  showLootBanner(
    `${def.icon} ENTERED ${def.name.toUpperCase()}!${dropMult > 1 ? ` (${dropMult}× DROPS!)` : ''}`,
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
  const def = BOSS_REALMS[br.id as BossRealmId];
  const dropMult = Math.max(1, br.dropMult || 1);
  const petIds = br.blessedPets || [];
  const lb = getLeagueBonuses(petIds);

  const dropCur = (curId: string, baseAmt: number, ox: number, oy: number) => {
    const amt = Math.max(1, baseAmt) * dropMult;
    if (curId === 'divine') {
      audio.playDivineDrop?.();
      triggerDivineAlert(`✦ [${def.shortName.toUpperCase()}] DIVINE ORB DROPPED! ✦`, 'text-amber-100');
    } else if (curId === 'jeweller_perfect') {
      audio.playDrop?.(CURRENCIES[curId].tier);
      triggerDivineAlert(`💎 [${def.shortName.toUpperCase()}] PERFECT JEWELLER'S ORB!`, 'text-yellow-200');
    } else if (curId === 'coc_gem') {
      audio.playDrop?.(CURRENCIES[curId].tier, 0);
      triggerDivineAlert(`👑 [${def.shortName.toUpperCase()}] CAST ON CRIT SUPPORT! 👑`, 'text-yellow-300');
    } else if (shouldPlayCurrencySound(curId)) {
      audio.playDrop?.(CURRENCIES[curId].tier);
    }
    runtime.groundLoot.push({ kind: 'currency', curId, amt, x: e.x, y: e.y, tx: e.x + ox, ty: e.y + oy, t: 0 });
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
    const [curId, curAmt]: [string, number] = cr < 0.18
      ? ['divine', 1 + (Math.random() < 0.25 ? 1 : 0)]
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
    const [curId, curAmt]: [string, number] = cr < 0.12
      ? ['divine', 1]
      : cr < 0.65
        ? ['exalted', 3 + Math.floor(Math.random() * 3)]
        : ['chaos', 5 + Math.floor(Math.random() * 4)];
    dropCur(curId, curAmt, 0, 24);

    dropGear(makeItem(null, Math.random() < 0.65 ? 'unique' : 'rare', br.bossMonsterLevel, 0.85, { lootTier: Math.random() < 0.50 ? 5 : 4, rarityBonus: 3.0, allowFractured: true }));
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
