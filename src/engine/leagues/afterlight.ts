import { CURRENCIES } from '../../data/currencies';

import { AFTERLIGHT_COFFIN_TYPES, AFTERLIGHT_EVENTS, getAfterlightEventMods } from '../../data/leagues';

import { awardLeaguePoint, getLeagueBonuses, recordLeagueQuestProgress, spawnLeagueMob } from './shared';

import { cloneDroppedItem, dropLootAt } from '../loot';

import { isWalkable } from '../mapGen';

import { rollLeagueDropProc } from '../pactspirits';

import { spawnFloater } from '../update';

import { audio } from '../../render/audio';

import { makeItem } from '../../state/items';

import { saveGame } from '../../state/save';

import { runtime } from '../../state/store';

import { recordCurrencyDrop, recordLeagueRun } from '../../state/tracker';

import { recordDropFeed, showLootBanner, triggerDivineAlert, updateHUD } from '../../ui/hud';



export function rollAfterlightCoffinType(lb: Record<string, any> = {}) {
  const nobleMult = 1 + (lb.afterlightNobleChance || 0);
  const pool = Object.values(AFTERLIGHT_COFFIN_TYPES).map(c => ({
    id: c.id,
    w: c.id === 'standard' ? c.weight : c.weight * nobleMult
  }));
  const total = pool.reduce((s, p) => s + p.w, 0);
  let r = Math.random() * total;
  for (const p of pool) {
    r -= p.w;
    if (r <= 0) return p.id;
  }
  return 'standard';
}

export function createAfterlightProcession(id, sx, sy, lb: Record<string, any> = {}) {
  const pts = [{ x: sx, y: sy }];
  const numWaypoints = 4;
  // Pick initial forward heading with the longest open walkable corridor
  let curAng = Math.random() * Math.PI * 2;
  let bestScore = -1;
  if (typeof isWalkable === 'function') {
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2 + Math.random() * 0.18;
      let sc = 0;
      for (const d of [180, 340, 500]) {
        if (isWalkable(sx + Math.cos(a) * d, sy + Math.sin(a) * d)) sc++;
      }
      if (sc > bestScore) { bestScore = sc; curAng = a; }
    }
  }
  const hasSegPath = (x0, y0, x1, y1) => typeof isWalkable !== 'function' || (isWalkable((x0 + x1) * 0.5, (y0 + y1) * 0.5) && isWalkable(x1, y1));
  for (let w = 0; w < numWaypoints; w++) {
    const prev = pts[pts.length - 1];
    let wx = prev.x, wy = prev.y, found = false;
    // Band 1: Forward-biased gentle turn (+/-26 deg)
    for (let tries = 0; tries < 10 && !found; tries++) {
      const a = curAng + (Math.random() - 0.5) * 0.90;
      const dist = 210 + Math.random() * 100;
      const tx = prev.x + Math.cos(a) * dist, ty = prev.y + Math.sin(a) * dist;
      if (hasSegPath(prev.x, prev.y, tx, ty)) { wx = tx; wy = ty; found = true; }
    }
    // Band 2: Moderate turn (+/-44 deg)
    for (let tries = 0; tries < 8 && !found; tries++) {
      const a = curAng + (Math.random() - 0.5) * 1.55;
      const dist = 190 + Math.random() * 90;
      const tx = prev.x + Math.cos(a) * dist, ty = prev.y + Math.sin(a) * dist;
      if (typeof isWalkable !== 'function' || isWalkable(tx, ty)) { wx = tx; wy = ty; found = true; }
    }
    // Band 3: Wide fallback around room
    for (let tries = 0; tries < 8 && !found; tries++) {
      const a = Math.random() * Math.PI * 2;
      const dist = 180 + Math.random() * 90;
      const tx = prev.x + Math.cos(a) * dist, ty = prev.y + Math.sin(a) * dist;
      if (typeof isWalkable !== 'function' || isWalkable(tx, ty)) { wx = tx; wy = ty; found = true; }
    }
    if (!found) {
      wx = prev.x + Math.cos(curAng) * 72;
      wy = prev.y + Math.sin(curAng) * 72;
    }
    curAng = Math.atan2(wy - prev.y, wx - prev.x);
    pts.push({ x: wx, y: wy });
  }
  const coffinType = rollAfterlightCoffinType(lb);
  const dur = 35 + Math.round(lb.afterlightDur || 0);
  return {
    id, x: sx, y: sy, curX: sx, curY: sy,
    pts, segIdx: 0, segT: 0, progress: 0,
    coffinType, state: 'dormant', // dormant -> escort -> finale -> reward -> done
    timer: dur, maxTimer: dur, auraR: 700, inAura: false,
    wave: 0, waveCd: 0.4, purgeCount: 0,
    anomalyDone: false, secondEventDone: false, bossSpawned: false,
    activeEvents: [],
    reliquary: null, blessedPets: [], dropMult: 1
  };
}

export function dropAfterlightBaseCurrency(x, y, _lb: Record<string, any> = {}, dropMult = 1, highTier = false, alMods: Record<string, any> | null = null) {
  const mult = Math.max(1, Math.round(dropMult || 1));
  const highM = alMods?.highCurMult || 1;
  const craftM = alMods?.craftCurMult || 1;
  const gemM = alMods?.gemJewelMult || 1;
  const table: [string, number][] = [
    ['divine',           (highTier ? 0.8 : 0.2) * highM],
    ['jeweller_perfect', (highTier ? 0.4 : 0.2) * gemM],
    ['jeweller_greater', (highTier ? 2.0 : 0.8) * gemM],
    ['exalted',          (highTier ? 6.0 : 3.0) * Math.max(highM > 1 ? 1.25 : 1, craftM > 1 ? 1.4 : 1)],
    ['vaal',             (highTier ? 5.0 : 3.5) * craftM],
    ['uncut_gem',        (highTier ? 7.0 : 6.0) * gemM],
    ['jeweller_lesser',  (highTier ? 7.0 : 6.0) * gemM],
    ['chaos',            (highTier ? 24.0 : 22.0) * craftM],
    ['alchemy',          (highTier ? 19.0 : 21.0) * craftM],
    ['scouring',         (highTier ? 17.0 : 20.0) * craftM],
    ['transmute',        highTier ? 11.8 : 17.3]
  ];
  const totalW = table.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * totalW;
  let curId = 'transmute';
  for (const [cid, w] of table) {
    r -= w;
    if (r <= 0) { curId = cid; break; }
  }
  if (curId === 'divine') triggerDivineAlert('👑 [AFTERLIGHT] DIVINE ORB!', 'text-amber-200');
  else if (curId === 'jeweller_perfect') triggerDivineAlert('💎 [AFTERLIGHT] PERFECT JEWELLER!', 'text-yellow-300');
  const totalAmt = mult;
  if (curId === 'divine') audio?.playDivineDrop?.();
  else audio?.playDrop?.(CURRENCIES[curId].tier);
  if (mult > 1) spawnFloater(x, y - 22, `✨ ${mult}× ${CURRENCIES[curId].icon}`, mult >= 3 ? '#f472b6' : '#fde047', mult >= 3);
  runtime.groundLoot.push({ kind:'currency', curId, amt: totalAmt, x, y, tx: x + (Math.random()-0.5)*46, ty: y + (Math.random()-0.5)*44, t:0 });
  recordCurrencyDrop(curId, totalAmt);
  recordDropFeed({ kind:'currency', curId, amt: totalAmt });
}

export function triggerAfterlightEvent(al) {
  if (!al) return null;
  if (!Array.isArray(al.activeEvents)) al.activeEvents = [];
  const pool = Object.values(AFTERLIGHT_EVENTS).filter(ev => !al.activeEvents.includes(ev.id));
  if (pool.length === 0) return null;
  const ev = pool[Math.floor(Math.random() * pool.length)];
  al.activeEvents.push(ev.id);
  spawnAfterlightWave(al, ev.kind === 'anomaly', { goldenAmbush: ev.kind === 'golden', event: ev });
  return ev;
}

export function showAfterlightEventCue({ icon = '🕯️', title = 'AFTERLIGHT EVENT', subtitle = '', color = '#2dd4bf', wx = null, wy = null } = {}) {
  if (wx != null && wy != null) {
    runtime.effects.push({ type:'slam', x:wx, y:wy, r:125, life:0.55, maxLife:0.55, color });
    spawnFloater(wx, wy - 44, `${icon} ${title}`, color, true);
  }
  const cueEl = document.getElementById('afterlightEventCue');
  if (!cueEl) return;
  cueEl.innerHTML = `<div class="arpg-panel rounded-xl px-4 py-2.5 text-center shadow-2xl border-2" style="border-color:${color};box-shadow:0 0 28px ${color}55">
    <div class="text-[10px] uppercase tracking-widest font-bold" style="color:${color}">🕯️ RITE OF VIGIL EVENT</div>
    <div class="font-arpg text-base sm:text-lg font-extrabold text-white mt-0.5">${icon} ${title}</div>
    ${subtitle ? `<div class="text-xs text-slate-200 mt-0.5">${subtitle}</div>` : ''}
  </div>`;
  cueEl.classList.remove('hidden');
  clearTimeout(cueEl._t);
  cueEl._t = setTimeout(() => cueEl.classList.add('hidden'), 3200);
}

export function activateAfterlightVigil(al) {
  if (!al || al.state !== 'dormant') return false;
  const proc = (typeof rollLeagueDropProc === 'function') ? rollLeagueDropProc('afterlight', al.x, al.y) : { mult: 1, pets: [] };
  al.blessedPets = proc.pets || [];
  al.dropMult = Math.max(1, proc.mult || 1);
  al.state = 'escort';
  al.waveCd = 0.35;
  recordLeagueRun('afterlight', 'started');
  const cMeta = AFTERLIGHT_COFFIN_TYPES[al.coffinType] || AFTERLIGHT_COFFIN_TYPES.standard;
  audio?.playAfterlightLantern?.();
  runtime.effects.push({ type:'slam', x:al.x, y:al.y, r:135, life:0.55, maxLife:0.55, color:cMeta.color });
  spawnAfterlightWave(al, false);
  if (cMeta.id !== 'standard') {
    const specialty = cMeta.id === 'ghost_bride'
      ? 'Boosted Base-Pool Uniques & T0/T1 Odds!'
      : cMeta.id === 'veteran'
        ? 'Guaranteed T4/T5 Smart Rare Drops at Reliquary!'
        : 'Gilded Hoard — Extra High-Tier Base Currencies!';
    showAfterlightEventCue({
      icon: cMeta.icon,
      title: `NOBLE COFFIN: ${cMeta.name.toUpperCase()}!`,
      subtitle: specialty,
      color: cMeta.color
    });
  }
  showLootBanner(
    al.dropMult > 1 ? `🕯️ RITE OF VIGIL: ${cMeta.name.toUpperCase()} (${al.dropMult}× DROPS!)` : `🕯️ RITE OF VIGIL BEGUN: Escort ${cMeta.name}!`,
    'text-teal-300'
  );
  return true;
}

export function spawnAfterlightWave(al, isAnomaly = false, opts: Record<string, any> = {}) {
  if (!al) return;
  const lb = getLeagueBonuses(al.blessedPets || []);
  const mobTypes = ['revenant', 'cultist', 'stalker', 'weaver'];
  const goldenAmbush = !!opts.goldenAmbush;
  const baseCnt = isAnomaly ? 15 : goldenAmbush ? 14 : 13;
  const cnt = Math.max(10, Math.round(baseCnt * (1 + (lb.afterlightDensity || 0))));
  const goldChance = Math.min(0.55, (isAnomaly ? 0.20 : 0.10) * (1 + (lb.afterlightGoldenChance || 0)));
  const goldCount = goldenAmbush
    ? (lb.afterlightDoubleGolden ? 2 : 1)
    : (Math.random() < goldChance ? ((lb.afterlightDoubleGolden && Math.random() < goldChance * 0.55) ? 2 : 1) : 0);
  const anomRares = isAnomaly ? (1 + Math.round(lb.afterlightAnomalyBonus || 0)) : 0;
  const normalRares = (!isAnomaly && !goldenAmbush && goldCount === 0 && Math.random() < 0.25) ? 1 : 0;
  const rareSlots = isAnomaly ? anomRares : normalRares;
  const magicEnd = goldCount + rareSlots + Math.max(2, Math.round(cnt * 0.24));
  const anomalyTag = Math.random() < 0.5 ? 'Fissuring Executioner' : 'Vigil Flayer';
  const maxSpawnR = Math.max(360, (al.auraR || 700) - 60);
  let spawnedGoldens = 0;

  for (let i = 0; i < cnt; i++) {
    let sx = al.curX, sy = al.curY;
    for (let tries = 0; tries < 5; tries++) {
      const ang = (i / cnt) * Math.PI * 2 + (Math.random() - 0.5) * 0.75 + tries * 1.1;
      const dist = 200 + Math.random() * Math.max(200, maxSpawnR - 200);
      const tx = al.curX + Math.cos(ang) * dist, ty = al.curY + Math.sin(ang) * dist;
      if (typeof isWalkable !== 'function' || isWalkable(tx, ty)) {
        sx = tx; sy = ty; break;
      }
    }
    if (sx === al.curX && sy === al.curY) {
      const a = Math.random() * Math.PI * 2;
      const fx = al.curX + Math.cos(a) * 110, fy = al.curY + Math.sin(a) * 110;
      if (typeof isWalkable !== 'function' || isWalkable(fx, fy)) { sx = fx; sy = fy; }
    }
    const mType = mobTypes[i % mobTypes.length];
    const isGolden = i < goldCount;
    const isRareSlot = !isGolden && i < goldCount + rareSlots;
    const rarity = (isGolden || isRareSlot) ? 'rare' : (i < magicEnd ? 'magic' : 'normal');
    const customName = isGolden ? 'Golden Wraith' : isAnomaly && isRareSlot ? anomalyTag : null;
    const mob = spawnLeagueMob(sx, sy, mType, rarity, {
      isAfterlight: true, afterlightId: al.id,
      isGoldenWraith: isGolden,
      isAfterlightAnomaly: isAnomaly && isRareSlot,
      ...(customName ? { customName } : {})
    });
    if (mob) {
      const hpMul = isGolden ? 0.68 : 0.78;
      mob.hp *= hpMul; mob.maxHp *= hpMul; mob.es *= hpMul; mob.maxEs *= hpMul;
    }
    if (isGolden) spawnedGoldens++;
  }
  al.wave++;
  const cMeta = AFTERLIGHT_COFFIN_TYPES[al.coffinType] || AFTERLIGHT_COFFIN_TYPES.standard;
  runtime.effects.push({ type:'slam', x:al.curX, y:al.curY, r:isAnomaly?135:85, life:0.42, maxLife:0.42, color:(goldenAmbush || spawnedGoldens>0)?'#fde047':isAnomaly?'#fbbf24':cMeta.color });
  if (opts.event) {
    if (isAnomaly) recordLeagueQuestProgress('afterlight', 'afterlightAnomalies', 1);
    audio?.playAfterlightLantern?.();
    showAfterlightEventCue({
      icon: opts.event.icon,
      title: `VIGIL EVENT: ${opts.event.name.toUpperCase()}!`,
      subtitle: opts.event.subtitle,
      color: opts.event.color,
      wx: al.curX, wy: al.curY
    });
  } else if (goldenAmbush) {
    audio?.playAfterlightLantern?.();
    showAfterlightEventCue({
      icon: '✨',
      title: 'GOLDEN WRAITH AMBUSH!',
      subtitle: spawnedGoldens > 1 ? 'Twin Golden Wraiths descend — slay them for a base-loot burst!' : 'A Golden Wraith ambushes the procession — slay it for a base-loot burst!',
      color: '#fde047',
      wx: al.curX, wy: al.curY
    });
  } else if (isAnomaly) {
    recordLeagueQuestProgress('afterlight', 'afterlightAnomalies', 1);
    audio?.playAfterlightLantern?.();
    showAfterlightEventCue({
      icon: '⚠️',
      title: `VIGIL ANOMALY: ${anomalyTag.toUpperCase()}S!`,
      subtitle: 'Elite ambush pack grants bonus currency & Vigil progress!',
      color: '#fbbf24',
      wx: al.curX, wy: al.curY
    });
  } else if (spawnedGoldens > 0) {
    audio?.playDrop?.(3);
    showAfterlightEventCue({
      icon: '✨',
      title: spawnedGoldens > 1 ? 'TWIN GOLDEN WRAITHS SPAWNED!' : 'GOLDEN WRAITH SPAWNED!',
      subtitle: 'Slay the glowing Golden Wraith for bonus loot & rare gear!',
      color: '#fde047',
      wx: al.curX, wy: al.curY
    });
  }
}

export function spawnAfterlightBoss(al, lb: Record<string, any> = {}) {
  if (!al || al.bossSpawned) return;
  al.bossSpawned = true;
  const trueFormChance = Math.min(0.80, 0.18 + (lb.afterlightTrueForm || 0));
  const isTrueForm = Math.random() < trueFormChance;
  const bossName = isTrueForm ? 'True Form of the Old One' : 'Old One of the Underworld';
  let bx = al.curX + 65, by = al.curY;
  if (typeof isWalkable === 'function' && !isWalkable(bx, by)) { bx = al.curX; by = al.curY; }
  const bossMob = spawnLeagueMob(bx, by, 'revenant', 'rare', {
    isAfterlight: true, afterlightId: al.id,
    isLeagueBoss: true, isAfterlightBoss: true, isTrueOldOne: isTrueForm,
    customName: bossName
  });
  if (bossMob) {
    bossMob.hp *= 0.18; bossMob.maxHp *= 0.18; bossMob.es *= 0.18; bossMob.maxEs *= 0.18;
  }
  spawnAfterlightWave(al, false);
  audio?.playAfterlightBell?.();
  showAfterlightEventCue({
    icon: '👻',
    title: bossName.toUpperCase(),
    subtitle: isTrueForm
      ? 'Rare True Form Boss Wraith — rich base-pool Unique & Currency hoard!'
      : 'Underworld Finale Boss Wraith — slay to unlock the Reliquary!',
    color: isTrueForm ? '#fbbf24' : '#5eead4',
    wx: al.curX, wy: al.curY
  });
  showLootBanner(`👻 ${bossName.toUpperCase()} AWAKENS AT THE FINALE!`, isTrueForm ? 'text-amber-300' : 'text-teal-300');
}

export function openAfterlightReliquary(al) {
  if (!al || !al.reliquary || al.reliquary.opened) return false;
  al.reliquary.opened = true;
  al.state = 'done';
  const pets = al.blessedPets || [];
  const dropMult = Math.max(1, al.dropMult || 1);
  const lb = getLeagueBonuses(pets);
  const cMeta = AFTERLIGHT_COFFIN_TYPES[al.coffinType] || AFTERLIGHT_COFFIN_TYPES.standard;
  const rx = al.reliquary.x, ry = al.reliquary.y;

  const alMods = getAfterlightEventMods(al.activeEvents);
  const purgeBonus = Math.min(6, Math.floor((al.purgeCount || 0) / 6 * (1 + (lb.afterlightPurgeBonus || 0))));
  const totalRolls = cMeta.rolls + Math.round(lb.afterlightRolls || 0) + purgeBonus;
  const tierBoost = 0.55 + (lb.afterlightTierBoost || 0) + cMeta.uniqueBoost + (lb.afterlightReliquaryUpgrade ? 0.30 : 0) + (alMods.tierBoost || 0);

  for (let i = 0; i < totalRolls; i++) {
    dropLootAt(rx, ry, cMeta.id === 'standard' ? 2.7 : 3.1, {
      source: 'afterlight',
      rarity: 'rare',
      tierBoost, petIds: pets, dropMult, afterlightMods: alMods
    });
  }

  const curRolls = (cMeta.curBonus || 1) + (cMeta.id === 'gilded_hearse' && lb.afterlightReliquaryUpgrade ? 1 : 0);
  for (let k = 0; k < curRolls; k++) {
    dropAfterlightBaseCurrency(rx, ry, lb, dropMult, cMeta.id !== 'standard' || !!lb.afterlightReliquaryUpgrade, alMods);
  }

  const dropMirroredItem = (it) => {
    if (!it) return;
    if (it.rarity === 'unique' && it.utier === 0) {
      audio?.playDrop?.(5, 0);
      triggerDivineAlert(`👑 [${cMeta.name.toUpperCase()} T0 UNIQUE] ${it.name}!`, 'text-yellow-300');
    } else if (it.rarity === 'rare' && (it.lootTier || 1) >= 5) {
      audio?.playT1Drop?.();
    } else {
      audio?.playDrop?.(it.rarity === 'unique' ? 4 : 3, it.utier ?? null);
    }
    for (let d = 0; d < dropMult; d++) {
      const copy = d === 0 ? it : cloneDroppedItem(it);
      runtime.groundLoot.push({ kind:'item', item:copy, x:rx, y:ry, tx:rx+(Math.random()-0.5)*68, ty:ry+(Math.random()-0.5)*56, t:0 });
      recordDropFeed({ kind:'item', item:copy });
    }
  };

  const rareFloor = Math.min(5, (lb.afterlightReliquaryUpgrade ? Math.max(cMeta.rareFloor, 4) : cMeta.rareFloor) + (alMods.rareFloorBonus || 0));
  const uniqBoostMult = alMods.uniqueMult > 1 ? 1.25 : 1;
  const fracOpts = { allowFractured: true, fracturedBonus: alMods.fracturedBonus || 0 };
  if (cMeta.id === 'ghost_bride') {
    const uniqOdds = Math.min(0.92, (0.65 + tierBoost * 0.25) * uniqBoostMult);
    const brideItem = makeItem(null, Math.random() < uniqOdds ? 'unique' : 'rare', (runtime.monsterLevel || 1) + 2, 0.8 + tierBoost, { lootTier: Math.random() < 0.50 ? 5 : rareFloor, rarityBonus: 3.0, ...fracOpts });
    dropMirroredItem(brideItem);
  } else if (cMeta.id === 'veteran') {
    for (let k = 0; k < 2; k++) {
      const vetItem = makeItem(null, 'rare', (runtime.monsterLevel || 1) + 2, 0.65 + tierBoost, { lootTier: (lb.afterlightReliquaryUpgrade || k === 0) ? 5 : Math.max(4, rareFloor), rarityBonus: 2.9, ...fracOpts });
      dropMirroredItem(vetItem);
    }
  } else if (cMeta.id === 'gilded_hearse') {
    const uniqOdds = Math.min(0.92, 0.35 * uniqBoostMult);
    const hearseItem = makeItem(null, Math.random() < uniqOdds ? 'unique' : 'rare', (runtime.monsterLevel || 1) + 2, 0.65 + tierBoost, { lootTier: Math.random() < 0.40 ? 5 : Math.max(4, rareFloor), rarityBonus: 2.8, ...fracOpts });
    dropMirroredItem(hearseItem);
  } else {
    const uniqOdds = Math.min(0.92, 0.22 * uniqBoostMult);
    const stdItem = makeItem(null, Math.random() < uniqOdds ? 'unique' : 'rare', (runtime.monsterLevel || 1) + 1, 0.55 + tierBoost, { lootTier: lb.afterlightReliquaryUpgrade ? Math.max(4, rareFloor) : rareFloor, rarityBonus: 2.6, ...fracOpts });
    dropMirroredItem(stdItem);
  }

  audio?.playAfterlightBell?.();
  runtime.effects.push({ type:'slam', x:rx, y:ry, r:120, life:0.55, maxLife:0.55, color:cMeta.color });
  recordLeagueQuestProgress('afterlight', 'afterlightCleared', 1);
  recordLeagueRun('afterlight', 'completed');
  if (cMeta.id !== 'standard') recordLeagueQuestProgress('afterlight', 'afterlightNobles', 1);
  recordLeagueQuestProgress('afterlight', 'afterlightMaxTier', runtime.mapTier || 1, 'max');
  awardLeaguePoint('afterlight', `${cMeta.icon} AFTERLIGHT RELIQUARY OPENED (${totalRolls} Base Rolls${dropMult>1?` • ${dropMult}× PET!`:''})`);
  updateHUD(); saveGame();
  return true;
}
