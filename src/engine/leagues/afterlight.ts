import { CURRENCIES } from '../../data/currencies';

import { AFTERLIGHT_AURA_RADIUS, AFTERLIGHT_COFFIN_TYPES } from '../../data/leagues';

import { awardLeaguePoint, getLeagueBonuses, recordLeagueQuestProgress, spawnLeagueMob } from './shared';

import { cloneDroppedItem, dropLootAt } from '../loot';

import { isWalkable } from '../mapGen';

import { rollLeagueDropProc } from '../pactspirits';

import { spawnFloater } from '../update';

import { audio } from '../../render/audio';

import { makeItem } from '../../state/items';

import { saveGame } from '../../state/save';

import { runtime } from '../../state/store';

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
    timer: dur, maxTimer: dur, auraR: AFTERLIGHT_AURA_RADIUS, inAura: false,
    wave: 0, waveCd: 0.4, purgeCount: 0,
    anomalyDone: false, secondEventDone: false, bossSpawned: false,
    reliquary: null, blessedPets: [], dropMult: 1
  };
}

export function dropAfterlightBaseCurrency(x, y, _lb: Record<string, any> = {}, dropMult = 1, highTier = false) {
  const mult = Math.max(1, Math.round(dropMult || 1));
  const r = Math.random();
  let curId = 'chaos', amt = 1;
  if (r < (highTier ? 0.045 : 0.015)) { curId = 'divine'; amt = 1; triggerDivineAlert('👑 [AFTERLIGHT] DIVINE ORB!', 'text-amber-200'); }
  else if (r < (highTier ? 0.065 : 0.025)) { curId = 'jeweller_perfect'; amt = 1; triggerDivineAlert('💎 [AFTERLIGHT] PERFECT JEWELLER!', 'text-yellow-300'); }
  else if (r < (highTier ? 0.14 : 0.06)) { curId = 'jeweller_greater'; amt = 1; }
  else if (r < (highTier ? 0.28 : 0.15)) { curId = 'exalted'; amt = 1; }
  else if (r < (highTier ? 0.42 : 0.28)) { curId = 'vaal'; amt = 1; }
  else if (r < (highTier ? 0.62 : 0.48)) { curId = 'uncut_gem'; amt = 1; }
  else if (r < (highTier ? 0.78 : 0.66)) { curId = 'jeweller_lesser'; amt = 1; }
  else { curId = 'chaos'; amt = 1; }
  const totalAmt = amt * mult;
  audio?.playDrop?.(CURRENCIES[curId].tier);
  if (mult > 1) spawnFloater(x, y - 22, `✨ ${mult}× ${CURRENCIES[curId].icon}`, mult >= 3 ? '#f472b6' : '#fde047', mult >= 3);
  runtime.groundLoot.push({ kind:'currency', curId, amt: totalAmt, x, y, tx: x + (Math.random()-0.5)*46, ty: y + (Math.random()-0.5)*44, t:0 });
  recordDropFeed({ kind:'currency', curId, amt: totalAmt });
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
  const goldChance = Math.min(0.80, (isAnomaly ? 0.55 : 0.34) * (1 + (lb.afterlightGoldenChance || 0)));
  const goldCount = goldenAmbush
    ? (lb.afterlightDoubleGolden ? 2 : 1)
    : (Math.random() < goldChance ? ((lb.afterlightDoubleGolden && Math.random() < goldChance * 0.55) ? 2 : 1) : 0);
  const anomRares = isAnomaly ? (1 + Math.round(lb.afterlightAnomalyBonus || 0)) : 0;
  const normalRares = (!isAnomaly && !goldenAmbush && goldCount === 0 && Math.random() < 0.25) ? 1 : 0;
  const rareSlots = isAnomaly ? anomRares : normalRares;
  const magicEnd = goldCount + rareSlots + Math.max(2, Math.round(cnt * 0.24));
  const anomalyTag = Math.random() < 0.5 ? 'Fissuring Executioner' : 'Vigil Flayer';
  const maxSpawnR = Math.max(360, (al.auraR || AFTERLIGHT_AURA_RADIUS) - 60);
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
  if (goldenAmbush) {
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
      subtitle: 'Slay the glowing Golden Wraith for bonus currency & rare gear!',
      color: '#fde047',
      wx: al.curX, wy: al.curY
    });
  }
}

export function spawnAfterlightBoss(al, lb: Record<string, any> = {}) {
  if (!al || al.bossSpawned) return;
  al.bossSpawned = true;
  const trueFormChance = Math.min(0.85, 0.30 + (lb.afterlightTrueForm || 0));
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

  const purgeBonus = Math.min(6, Math.floor((al.purgeCount || 0) / 6 * (1 + (lb.afterlightPurgeBonus || 0))));
  const totalRolls = cMeta.rolls + Math.round(lb.afterlightRolls || 0) + purgeBonus;
  const tierBoost = 0.55 + (lb.afterlightTierBoost || 0) + cMeta.uniqueBoost + (lb.afterlightReliquaryUpgrade ? 0.30 : 0);

  for (let i = 0; i < totalRolls; i++) {
    dropLootAt(rx, ry, cMeta.id === 'standard' ? 2.7 : 3.1, {
      source: 'afterlight',
      rarity: 'rare',
      tierBoost, petIds: pets, dropMult
    });
  }

  const curRolls = (cMeta.curBonus || 2) + (cMeta.id === 'gilded_hearse' && lb.afterlightReliquaryUpgrade ? 2 : 0);
  for (let k = 0; k < curRolls; k++) {
    dropAfterlightBaseCurrency(rx, ry, lb, dropMult, cMeta.id !== 'standard' || !!lb.afterlightReliquaryUpgrade);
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

  const rareFloor = lb.afterlightReliquaryUpgrade ? Math.max(cMeta.rareFloor, 4) : cMeta.rareFloor;
  if (cMeta.id === 'ghost_bride') {
    const uniqOdds = Math.min(0.88, 0.65 + tierBoost * 0.25);
    const brideItem = makeItem(null, Math.random() < uniqOdds ? 'unique' : 'rare', (runtime.monsterLevel || 1) + 2, 0.8 + tierBoost, { lootTier: Math.random() < 0.50 ? 5 : rareFloor, rarityBonus: 3.0 });
    dropMirroredItem(brideItem);
  } else if (cMeta.id === 'veteran') {
    for (let k = 0; k < 2; k++) {
      const vetItem = makeItem(null, 'rare', (runtime.monsterLevel || 1) + 2, 0.65 + tierBoost, { lootTier: (lb.afterlightReliquaryUpgrade || k === 0) ? 5 : Math.max(4, rareFloor), rarityBonus: 2.9 });
      dropMirroredItem(vetItem);
    }
  } else if (cMeta.id === 'gilded_hearse') {
    const hearseItem = makeItem(null, Math.random() < 0.35 ? 'unique' : 'rare', (runtime.monsterLevel || 1) + 2, 0.65 + tierBoost, { lootTier: Math.random() < 0.40 ? 5 : 4, rarityBonus: 2.8 });
    dropMirroredItem(hearseItem);
  } else {
    const stdItem = makeItem(null, Math.random() < 0.22 ? 'unique' : 'rare', (runtime.monsterLevel || 1) + 1, 0.55 + tierBoost, { lootTier: lb.afterlightReliquaryUpgrade ? 4 : rareFloor, rarityBonus: 2.6 });
    dropMirroredItem(stdItem);
  }

  audio?.playAfterlightBell?.();
  runtime.effects.push({ type:'slam', x:rx, y:ry, r:120, life:0.55, maxLife:0.55, color:cMeta.color });
  recordLeagueQuestProgress('afterlight', 'afterlightCleared', 1);
  if (cMeta.id !== 'standard') recordLeagueQuestProgress('afterlight', 'afterlightNobles', 1);
  recordLeagueQuestProgress('afterlight', 'afterlightMaxTier', runtime.mapTier || 1, 'max');
  awardLeaguePoint('afterlight', `${cMeta.icon} AFTERLIGHT RELIQUARY OPENED (${totalRolls} Base Rolls${dropMult>1?` • ${dropMult}× PET!`:''})`);
  updateHUD(); saveGame();
  return true;
}
