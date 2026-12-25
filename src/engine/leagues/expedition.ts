import { areaItemLevel } from '../campaign/area';
import { rollPack } from '../../data/enemyArchetypes';
import { cards, cardRarity, EXPEDITION_MEDIUM_CARD_ID } from '../../data/divination';
import { ACTIVATION_MEDIUMS } from '../../data/supports';
import { rollRandomMedium } from '../../state/mediums';
import { balanceBonusOrb, CURRENCIES } from '../../data/currencies';

import { EXPEDITION_CHEST_TIERS, EXPEDITION_DANGER_MODS, EXPEDITION_REWARD_MODS } from '../../data/leagues';

import { getLeagueBonuses, recordLeagueQuestProgress, spawnLeagueMob } from './shared';

import { passesLootFilter, cloneDroppedItem, dropLootAt } from '../loot';

import { isWalkable } from '../mapGen';

import { startLeagueEncounter, type LeagueProc } from '../pactspirits';

import { spawnFloater, spawnParticles } from '../update';

import { audio } from '../../render/audio';

import { makeItem } from '../../state/items';

import { saveGame } from '../../state/save';

import { runtime, state } from '../../state/store';

import { recordCurrencyDrop, recordLeagueRun } from '../../state/tracker';

import { recordDropFeed, showLootBanner, updateHUD } from '../../ui/hud';



export function createExpeditionSite(id, cx, cy, lb: Record<string, any> = {}) {
  const used = [{ x: cx, y: cy }];
  const findSiteSpot = (minR, maxR, minSep = 42) => {
    for (let tries = 0; tries < 24; tries++) {
      const a = Math.random() * Math.PI * 2;
      const d = minR + Math.random() * Math.max(20, maxR - minR);
      const tx = cx + Math.cos(a) * d, ty = cy + Math.sin(a) * d;
      if (isWalkable(tx, ty) && used.every(u => Math.hypot(u.x - tx, u.y - ty) >= minSep)) {
        const pt = { x: tx, y: ty }; used.push(pt); return pt;
      }
    }
    for (let tries = 0; tries < 16; tries++) {
      const a = Math.random() * Math.PI * 2;
      const d = 50 + Math.random() * 175;
      const tx = cx + Math.cos(a) * d, ty = cy + Math.sin(a) * d;
      if (isWalkable(tx, ty)) { const pt = { x: tx, y: ty }; used.push(pt); return pt; }
    }
    return { x: cx, y: cy };
  };

  const remCount = 3 + Math.round(lb.expeditionRemnants || 0);
  const runicCount = 5 + Math.round(lb.expeditionRunicMarkers || 0);
  const chestCount = 2 + Math.round(lb.expeditionChests || 0);

  const remnants = [];
  for (let i = 0; i < remCount; i++) {
    const pos = findSiteSpot(60, 195, 48);
    const danger = EXPEDITION_DANGER_MODS[Math.floor(Math.random() * EXPEDITION_DANGER_MODS.length)];
    const reward = EXPEDITION_REWARD_MODS[Math.floor(Math.random() * EXPEDITION_REWARD_MODS.length)];
    remnants.push({ id: i + 1, x: pos.x, y: pos.y, danger, reward, detonated: false });
  }

  const runicMarkers = [];
  for (let i = 0; i < runicCount; i++) {
    const pos = findSiteSpot(55, 235, 46);
    runicMarkers.push({ id: i + 1, x: pos.x, y: pos.y, unearthed: false });
  }

  const chests = [];
  const tierBoost = lb.expeditionChestTier || 0;
  for (let i = 0; i < chestCount; i++) {
    const pos = findSiteSpot(60, 215, 48);
    const cr = Math.random();
    const tier = cr < (0.12 + tierBoost * 0.25) ? 'relic' : cr < (0.45 + tierBoost * 0.40) ? 'rare' : 'normal';
    chests.push({ id: i + 1, x: pos.x, y: pos.y, tier, unearthed: false, opened: false, modsSnapshot: [] });
  }

  const ex = {
    id, x: cx, y: cy, state: 'dormant', // dormant -> detonating -> combat -> done
    remnants, runicMarkers, chests, explosives: [],
    activeMods: [], blastIdx: 0, blastTimer: 0, kills: 0,
    blessedPets: [], dropMult: 1
  };
  planExpeditionChain(ex, lb);
  return ex;
}

export function planExpeditionChain(ex, lb: Record<string, any> = {}) {
  if (!ex) return [];
  const allTargets = [...(ex.remnants || []), ...(ex.runicMarkers || []), ...(ex.chests || [])];
  const r = Math.round(280 * (1 + Math.min(0.40, lb.expeditionRadius || 0)));
  let mx = ex.x, my = ex.y;
  if (allTargets.length) {
    mx = allTargets.reduce((s, t) => s + t.x, 0) / allTargets.length;
    my = allTargets.reduce((s, t) => s + t.y, 0) / allTargets.length;
  }
  ex.explosives = [{ idx: 0, x: mx, y: my, r, detonated: false }];
  return ex.explosives;
}

export function aggregateExpeditionMods(modsList: any[] = [], rewardScale = 1) {
  const res = { pack:0, iiq:0, iir:0, artifactMult:0, uniqueBoost:0, coinChance:0, hpBonus:0, esBonus:0, dmgBonus:0, spdBonus:0, chestCurRolls:0, smartRare:false };
  const sc = Math.max(1, Number(rewardScale) || 1);
  for (const m of modsList) {
    if (!m) continue;
    const rw = m.reward || {}, dg = m.danger || {};
    if (rw.pack) res.pack += rw.pack * sc;
    if (rw.iiq) res.iiq += Math.round(rw.iiq * sc);
    if (rw.iir) res.iir += Math.round(rw.iir * sc);
    if (rw.artifactMult) res.artifactMult += rw.artifactMult * sc;
    if (rw.uniqueBoost) res.uniqueBoost += rw.uniqueBoost * sc;
    if (rw.coinChance) res.coinChance += rw.coinChance * sc;
    if (rw.chestCurRolls) res.chestCurRolls += Math.round(rw.chestCurRolls * sc);
    if (rw.smartRare) res.smartRare = true;
    if (dg.hpBonus) res.hpBonus += dg.hpBonus;
    if (dg.esBonus) res.esBonus += dg.esBonus;
    if (dg.dmgBonus) res.dmgBonus += dg.dmgBonus;
    if (dg.spdBonus) res.spdBonus += dg.spdBonus;
  }
  return res;
}

export function activateExpedition(ex) {
  if (!ex || ex.state !== 'dormant') return false;
  return startLeagueEncounter('expedition', ex, proc => startExpedition(ex, proc));
}

function startExpedition(ex, proc: LeagueProc) {
  ex.blessedPets = proc.pets;
  ex.dropMult = proc.mult;
  const exLb = getLeagueBonuses(ex.blessedPets);
  planExpeditionChain(ex, exLb);
  ex.state = 'detonating';
  ex.blastIdx = 0;
  ex.blastTimer = 0.25;
  ex.activeMods = [];
  recordLeagueQuestProgress('expedition', 'expeditionOpened', 1);
  recordLeagueRun('expedition', 'started');
  audio.playExpeditionFuse();
  showLootBanner(
    `\uE124 EXTREME ARCHAEOLOGY BLAST IGNITED!`,
    'text-sky-300'
  );
  updateHUD(); saveGame();
}

/** `horde` multiplies the monsters of every unearthed marker. */
export function detonateExpeditionCharge(ex, chargeIdx, horde = 1) {
  const ch = ex?.explosives?.[chargeIdx];
  if (!ch || ch.detonated) return false;
  ch.detonated = true;
  const exLb = getLeagueBonuses(ex.blessedPets || []);

  runtime.effects.push({ type:'slam', x:ch.x, y:ch.y, r:ch.r, life:0.36, maxLife:0.36, color:'#38bdf8' });
  runtime.effects.push({ type:'nova', x:ch.x, y:ch.y, r:ch.r * 0.78, life:0.28, maxLife:0.28, color:'#fbbf24' });
  spawnParticles(ch.x, ch.y, '#38bdf8', 18);
  audio.playExpeditionBlast();

  // 1) Activate Remnants caught in blast FIRST so their buffs apply to this & all later blasts
  (ex.remnants || []).forEach(rm => {
    if (rm.detonated || Math.hypot(rm.x - ch.x, rm.y - ch.y) > ch.r) return;
    rm.detonated = true;
    ex.activeMods.push({ danger: rm.danger, reward: rm.reward });
    recordLeagueQuestProgress('expedition', 'expeditionRemnants', 1);
    spawnFloater(rm.x, rm.y - 34, `\uE130 ${rm.reward.short} • ${rm.danger.short}`, rm.danger.color, true);
  });

  const cum = aggregateExpeditionMods(ex.activeMods, 1 + (exLb.expeditionRemnantEffect || 0));
  const dangerBadges = [];
  const seenDanger = new Set();
  for (const m of ex.activeMods) {
    if (m.danger && !seenDanger.has(m.danger.id)) {
      seenDanger.add(m.danger.id);
      dangerBadges.push({ id: 'exp_' + m.danger.id, name: m.danger.short, color: m.danger.color });
    }
  }
  const applyExpBuffs = (mob) => {
    if (cum.hpBonus > 0) { mob.hp *= (1 + cum.hpBonus); mob.maxHp *= (1 + cum.hpBonus); }
    if (cum.esBonus > 0) { const addEs = mob.maxHp * cum.esBonus; mob.es += addEs; mob.maxEs += addEs; }
    if (cum.dmgBonus > 0) mob.dmg *= (1 + Math.min(0.80, cum.dmgBonus));
    if (cum.spdBonus > 0) mob.speed *= (1 + cum.spdBonus);
    if (dangerBadges.length) mob.mods = [...(mob.mods || []), ...dangerBadges.slice(0, 4)];
  };

  // 2) Unearth Runic Skull Markers
  (ex.runicMarkers || []).forEach(rk => {
    if (rk.unearthed || Math.hypot(rk.x - ch.x, rk.y - ch.y) > ch.r) return;
    rk.unearthed = true;
    const packCnt = Math.max(3, Math.round(horde * (4.5 + Math.random() * 2.0) * (1 + (exLb.expeditionPack || 0) + cum.pack)));
    const nextMob = rollPack(['juggernaut', 'vanguard', 'archer', 'cultist', 'stalker']);
    const rareCnt = horde * (exLb.expeditionDoubleRunic ? 2 : 1);
    const tagBase = {
      isExpedition: true, expeditionId: ex.id,
      expMods: ex.activeMods.map(m => m),
      expIiq: cum.iiq, expIir: cum.iir, expUniqueBoost: cum.uniqueBoost, expCoinChance: cum.coinChance
    };
    for (let k = 0; k < packCnt; k++) {
      const a = (k / packCnt) * Math.PI * 2 + (Math.random() - 0.5) * 0.7;
      const d = 24 + Math.random() * 78;
      let sx = rk.x + Math.cos(a) * d, sy = rk.y + Math.sin(a) * d;
      const distBlast = Math.hypot(sx - ch.x, sy - ch.y);
      if (distBlast > ch.r * 0.92) {
        const ba = Math.atan2(sy - ch.y, sx - ch.x);
        sx = ch.x + Math.cos(ba) * (ch.r * (0.45 + Math.random() * 0.45));
        sy = ch.y + Math.sin(ba) * (ch.r * (0.45 + Math.random() * 0.45));
      }
      if (!isWalkable(sx, sy)) {
        const fbX = rk.x + Math.cos(a) * 20, fbY = rk.y + Math.sin(a) * 20;
        if (isWalkable(fbX, fbY)) { sx = fbX; sy = fbY; }
        else { sx = rk.x; sy = rk.y; }
      }
      const isR = k < rareCnt;
      const rar = isR ? 'rare' : (k < rareCnt + 2 * horde ? 'magic' : 'normal');
      const mt = nextMob();
      const mob = spawnLeagueMob(sx, sy, mt, rar, {
        ...tagBase,
        isRunic: isR,
        customName: isR ? 'Runic Kalguuran Champion' : undefined
      });
      applyExpBuffs(mob);
    }
  });

  // 3) Unearth Chests (snapshotting cumulative Remnants active at the moment of excavation!)
  (ex.chests || []).forEach(chest => {
    if (chest.unearthed || Math.hypot(chest.x - ch.x, chest.y - ch.y) > ch.r) return;
    chest.unearthed = true;
    chest.modsSnapshot = ex.activeMods.map(m => m);
    const cMeta = EXPEDITION_CHEST_TIERS[chest.tier] || EXPEDITION_CHEST_TIERS.normal;
    spawnFloater(chest.x, chest.y - 26, `${cMeta.icon} UNEARTHED!`, cMeta.color, false);
  });

  // 4) Final Blast: Chance / Capstone to summon Olroth, Origin of the Fall
  if (chargeIdx === ex.explosives.length - 1 && (exLb.expeditionBoss || Math.random() < 0.22)) {
    const bx = isWalkable(ch.x, ch.y) ? ch.x : ex.x;
    const by = isWalkable(ch.x, ch.y) ? ch.y : ex.y;
    const olroth = spawnLeagueMob(bx, by, 'juggernaut', 'rare', {
      isExpedition: true, expeditionId: ex.id, isRunic: true, isLeagueBoss: true, isExpeditionBoss: true,
      expMods: ex.activeMods.map(m => m), expIiq: cum.iiq, expIir: cum.iir,
      expUniqueBoost: cum.uniqueBoost + 0.5, expCoinChance: cum.coinChance + 0.5,
      customName: 'Olroth, Origin of the Fall'
    });
    applyExpBuffs(olroth);
    spawnFloater(bx, by - 44, '\uE104 OLROTH AWAKENED!', '#38bdf8', true);
    showLootBanner('\uE104 OLROTH, ORIGIN OF THE FALL HAS EMERGED!', 'text-sky-300');
  }
  return true;
}

export function openExpeditionChest(ex, ch) {
  if (!ch || !ch.unearthed || ch.opened) return false;
  ch.opened = true;
  const meta = EXPEDITION_CHEST_TIERS[ch.tier] || EXPEDITION_CHEST_TIERS.normal;
  const pets = ex?.blessedPets || [];
  const dropMult = Math.max(1, ex?.dropMult || 1);
  const lb = getLeagueBonuses(pets);
  const cum = aggregateExpeditionMods(ch.modsSnapshot || ex?.activeMods || [], 1 + (lb.expeditionRemnantEffect || 0));

  const totalRolls = meta.rolls + (lb.expeditionChestRolls || 0) + cum.chestCurRolls;
  for (let i = 0; i < totalRolls; i++) {
    dropLootAt(ch.x, ch.y, ch.tier === 'relic' ? 2.5 : ch.tier === 'rare' ? 1.8 : 1.3, {
      source: 'expedition', rarity: ch.tier === 'relic' ? 'rare' : 'magic',
      tierBoost: (ch.tier === 'relic' ? 0.55 : 0.20) + cum.uniqueBoost, petIds: pets, dropMult
    });
  }

  const artBase = meta.artMin + Math.floor(Math.random() * (meta.artMax - meta.artMin + 1));
  const artAmt = Math.max(1, Math.round(artBase * (1 + (lb.expeditionArtifacts || 0) + cum.artifactMult))) * dropMult;
  if (passesLootFilter({kind:'currency', curId:'expedition_artifact'})) audio.playDrop(CURRENCIES.expedition_artifact.tier);
  runtime.groundLoot.push({ kind:'currency', curId:'expedition_artifact', amt:artAmt, x:ch.x, y:ch.y, tx:ch.x + 18, ty:ch.y + 14, t:0 });
  recordCurrencyDrop('expedition_artifact', artAmt);
  recordDropFeed({ kind:'currency', curId:'expedition_artifact', amt:artAmt });

  const coinChance = (ch.tier === 'relic' ? 0.65 : ch.tier === 'rare' ? 0.30 : 0.12) * (1 + (lb.expeditionCoinage || 0) + cum.coinChance);
  if (Math.random() < Math.min(0.95, coinChance)) {
    if (passesLootFilter({kind:'currency', curId:'expedition_coin'})) audio.playDrop(CURRENCIES.expedition_coin.tier);
    runtime.groundLoot.push({ kind:'currency', curId:'expedition_coin', amt:dropMult, x:ch.x, y:ch.y, tx:ch.x - 18, ty:ch.y + 16, t:0 });
    recordCurrencyDrop('expedition_coin', dropMult);
    recordDropFeed({ kind:'currency', curId:'expedition_coin', amt:dropMult });
  }

  if (cum.smartRare || ch.tier === 'relic') {
    const baseRare = makeItem(null, 'rare', areaItemLevel() + 1, 0.75, { lootTier: Math.random() < 0.35 ? 4 : 3, rarityBonus: 2.5 });
    for (let d = 0; d < dropMult; d++) {
      const copy = cloneDroppedItem(baseRare);
      runtime.groundLoot.push({ kind:'item', item:copy, x:ch.x, y:ch.y, tx:ch.x + (Math.random()-0.5)*50, ty:ch.y + (Math.random()-0.5)*44, t:0 });
      recordDropFeed({ kind:'item', item:copy });
    }
  }

  runtime.effects.push({ type:'slam', x:ch.x, y:ch.y, r:82, life:0.30, maxLife:0.30, color:meta.color });
  dropExpeditionMedium('chest', ch.x, ch.y, lb.activationMediumDropMod);
  recordLeagueQuestProgress('expedition', 'expeditionChests', 1);
  updateHUD(); saveGame();
  return true;
}

export function rollExpeditionShop() {
  if (!state) return [];
  const lb = getLeagueBonuses();
  const disc = Math.max(0.45, 1 - (lb.expeditionDiscount || 0));
  const count = 6 + Math.round(lb.expeditionShopSlots || 0);
  const offers = [];
  const lvl = Math.max(state.level || 1, runtime.monsterLevel || 1);

  for (let i = 0; i < count; i++) {
    const roll = Math.random();
    if (i === 0 || roll < 0.42) {
      // Tujen Haggle: Currency Stack
      const cr = Math.random();
      let curId = 'chaos', amt = 3, baseCost = 14;
      if (cr < 0.08) { curId = 'divine'; amt = 1; baseCost = 85; }
      else if (cr < 0.13) { curId = 'energy_core'; amt = 6; baseCost = 92; }
      else if (cr < 0.195) { curId = 'annulment'; amt = 1; baseCost = 85; }
      else if (cr < 0.30) { curId = 'exalted'; amt = 1; baseCost = 34; }
      else if (cr < 0.42) { curId = 'energy_core'; amt = 3; baseCost = 28; }
      else if (cr < 0.76) { curId = 'chaos'; amt = 3; baseCost = 14; }
      else { curId = 'energy_core'; amt = 2; baseCost = 15; }
      curId = balanceBonusOrb(curId);
      if (curId === 'alchemy' || curId === 'regal') baseCost = 8;
      offers.push({ vendor:'Tujen', kind:'currency', curId, amt, cost: Math.max(4, Math.round(baseCost * disc)) });
    } else if (roll < 0.70) {
      // Gwennen Gamble: Unique or High-Tier Mystery Relic
      const isUniq = Math.random() < 0.45;
      const item = makeItem(null, isUniq ? 'unique' : 'rare', lvl + 1, isUniq ? 0.4 : 0.7, isUniq ? {} : { lootTier: Math.random() < 0.4 ? 4 : 3, rarityBonus: 2.5 });
      const baseCost = isUniq ? (item.utier === 0 ? 110 : item.utier === 1 ? 65 : 32) : 18;
      offers.push({ vendor:'Gwennen', kind:'item', item, cost: Math.max(6, Math.round(baseCost * disc)) });
    } else {
      // Rog Forge: Smart T3-T5 Rare Gear
      const lt = Math.random() < 0.16 ? 5 : (Math.random() < 0.45 ? 4 : 3);
      const item = makeItem(null, 'rare', lvl + 2, 0.85, { lootTier: lt, rarityBonus: 2.8 });
      const baseCost = lt === 5 ? 42 : lt === 4 ? 26 : 16;
      offers.push({ vendor:'Rog', kind:'item', item, cost: Math.max(6, Math.round(baseCost * disc)) });
    }
  }
  // Tiers are a ground label. Shop gear only keeps the affixes they rolled.
  for (const offer of offers) if (offer.item) delete offer.item.lootTier;
  state.expeditionShop = offers;
  return offers;
}

const mediumRates = { runic: 0.00032, chest: 0.001, boss: 0.01 };

function expeditionMediumChance(source: keyof typeof mediumRates, atlasBonus = 0) {
  return mediumRates[source] * (1 + Math.max(0, Math.min(0.30, atlasBonus)));
}

export function rollExpeditionMedium(source: keyof typeof mediumRates, atlasBonus = 0, random = Math.random) {
  if (random() >= expeditionMediumChance(source, atlasBonus)) return null;
  return rollRandomMedium(random);
}

export function rollExpeditionMediumCard(source: keyof typeof mediumRates, atlasBonus = 0, random = Math.random) {
  const card = cards.find(c => c.id === EXPEDITION_MEDIUM_CARD_ID);
  if (!card) return null;
  return random() < expeditionMediumChance(source, atlasBonus) * card.size ? card : null;
}

export function dropExpeditionMedium(source: keyof typeof mediumRates, x: number, y: number, atlasBonus: number) {
  const card = rollExpeditionMediumCard(source, atlasBonus);
  if (card) {
    const { color, tier } = cardRarity(card);
    runtime.groundLoot.push({ kind:'card', cardId:card.id, amt:1, label:'✧ ' + card.name, color, tier,
      x, y, tx:x + 24, ty:y - 20, t:0 });
    if (passesLootFilter({ kind:'card', cardId:card.id })) {
      audio.playDrop(tier);
      if (tier >= 5) showLootBanner('✧ ' + card.name, 'text-fuchsia-200');
    }
  }
  const gem = rollExpeditionMedium(source, atlasBonus);
  if (!gem) return;
  const label = '[T' + gem.tier + '] Activation Medium: ' + ACTIVATION_MEDIUMS[gem.mediumId].name;
  runtime.groundLoot.push({ kind:'medium', gem, label, x, y, tx:x, ty:y - 48, t:0 });
  if (!passesLootFilter({ kind:'medium', gem })) return;
  audio.playDrop(6, 0);
  showLootBanner(label, 'text-cyan-200');
}
