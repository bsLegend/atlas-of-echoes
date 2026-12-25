import { DELIRIUM_ORBS } from '../../data/leagues';
import { ATLAS_QUESTS } from '../../data/atlasTree';

import { BIOMES, LAYOUT_LABELS } from '../../data/biomes';

import { MAX_PLAYER_LEVEL } from '../../data/constants';

import { CURRENCIES } from '../../data/currencies';

import { MAP_MOD_POOL, MAP_VAAL_IMPLICITS, computeMapTotals } from '../../data/mapMods';

import { RARITY_ORDER_MAP } from '../../engine/leagues/shared';

import { generateEndgameMap, getTargetMonsters } from '../../engine/mapGen';

import { on } from '../../events';

import { audio } from '../../render/audio';

import { calcPoeXpMultiplier, getDeathXpLossPct, getEffectiveXpMonsterLevel, reconcileAtlasPoints, saveGame } from '../../state/save';

import { runtime, state } from '../../state/store';

import { showLootBanner, updateHUD } from '../hud';

import { closeModal } from './modalManager';
import { ATLAS_LOCKED, atlasOpen } from '../../engine/campaign/progress';
import { renderMapFracture } from './deepEchoModal';
import { enterSecretRealm } from '../../engine/leagues/secretRealm';
import { clearRift, diveIntoRift } from '../riftAnimation';

on('atlas-quests-updated', () => {
  if (runtime.modalOpen === 'map') renderMapAtlasQuests();
});

export function renderMapAtlasQuests() {
  if (!state) return;
  if (reconcileAtlasPoints(state) > 0) saveGame();
  const listEl = document.getElementById('mapAtlasQuestsList');
  const countEl = document.getElementById('mapAtlasQuestsCount');
  if (!listEl) return;

  const maxTier = Math.max(1, state.maxTierUnlocked || 1);
  const doneSet = new Set(state.completedAtlasQuests || []);
  const progObj = state.atlasQuestProgress || {};
  const cm = state.craftedMap || { tier: 1, rarity: 'normal', corrupted: false };
  const cmRank = RARITY_ORDER_MAP[cm.rarity || 'normal'] ?? 0;

  let nextLockedTier: number | null = null;
  const availableUnfinished: Array<{ q: any; cur: number; matches: boolean }> = [];

  ATLAS_QUESTS.forEach(q => {
    if (doneSet.has(q.id)) return;
    const cur = q.kind === 'total_maps'
      ? Math.max(state.atlasMapsCompleted || 0, Math.floor(Number(progObj[q.id] || 0)))
      : Math.floor(Number(progObj[q.id] || 0));
    if (cur >= q.target) return;
    const reqTier = q.minTier || 1;
    if (reqTier > maxTier) {
      if (nextLockedTier === null || reqTier < nextLockedTier) nextLockedTier = reqTier;
      return;
    }
    const matches = q.kind === 'total_maps'
      ? true
      : ((cm.tier || 1) >= (q.minTier || 1)
        && cmRank >= (RARITY_ORDER_MAP[q.minRarity || 'normal'] ?? 0)
        && (!q.corrupted || !!cm.corrupted));
    availableUnfinished.push({ q, cur, matches });
  });

  availableUnfinished.sort((a, b) => Number(b.matches) - Number(a.matches));

  if (countEl) countEl.textContent = `${availableUnfinished.length} Active`;

  if (!availableUnfinished.length) {
    listEl.innerHTML = `<div class="rounded-lg bg-emerald-950/25 border border-emerald-500/35 p-3 text-center my-auto">
      <div class="text-xs font-semibold text-emerald-300">All available Atlas quests completed!</div>
      ${nextLockedTier ? `<div class="text-[10px] text-slate-400 mt-1">Unlock T${nextLockedTier} maps to reveal more quests.</div>` : ''}
    </div>`;
    return;
  }

  listEl.innerHTML = availableUnfinished.map(({ q, cur, matches }) => {
    const pct = Math.min(100, Math.round((cur / Math.max(1, q.target)) * 100));
    const qPts = q.pts || 1;
    return `<div class="rounded-lg p-2 border ${matches ? 'bg-amber-950/35 border-amber-400/70' : 'bg-black/45 border-slate-700/80'}">
      <div class="flex items-center justify-between gap-1.5 text-[10.5px]">
        <span class="font-bold text-amber-200 truncate">${q.title}</span>
        <div class="flex items-center gap-1 shrink-0">
          ${matches ? '<span class="px-1 py-0.5 rounded bg-emerald-950/80 border border-emerald-400/60 text-emerald-300 text-[9px] font-bold">✓ Ready</span>' : ''}
          <span class="font-mono text-[9.5px] text-amber-300">+${qPts} Pt${qPts > 1 ? 's' : ''}</span>
        </div>
      </div>
      <div class="text-[10px] text-slate-300/90 mt-0.5 leading-snug">${q.desc}</div>
      <div class="flex items-center gap-2 mt-1">
        <div class="flex-1 h-1.5 rounded-full bg-slate-900 overflow-hidden">
          <div class="h-full ${matches ? 'bg-emerald-400' : 'bg-amber-400'} transition-all" style="width:${pct}%"></div>
        </div>
        <span class="text-[9.5px] font-mono text-slate-300 shrink-0">${cur}/${q.target}</span>
      </div>
    </div>`;
  }).join('');
}



export function renderMapModal() {
  renderMapFracture();
  document.getElementById('riftButton').classList.toggle('hidden', !state.secretRealm?.seen || runtime.mode !== 'hideout');
  const cm = state.craftedMap;
  cm.mods = Array.isArray(cm.mods) ? cm.mods : [];
  cm.corrupted = !!cm.corrupted;
  cm.vaalImplicit = cm.vaalImplicit || null;
  document.getElementById('maxTierUnlocked').textContent = String(state.maxTierUnlocked);
  (document.getElementById('mapTierSlider') as HTMLInputElement).max = String(state.maxTierUnlocked);
  if (cm.tier > state.maxTierUnlocked) cm.tier = state.maxTierUnlocked;

  document.getElementById('biomeList').innerHTML = BIOMES.map(b => `
    <div class="px-3 py-2 rounded-lg border text-xs bg-black/40 border-slate-700 text-slate-300">
      <div class="flex items-center justify-between gap-1 font-bold">
        <span>${b.name}</span>
        <span class="rounded border border-white/15 bg-black/40 px-1.5 py-0.5 text-[10px]" style="color:${b.accent}">${LAYOUT_LABELS[b.layoutArchetype]}</span>
      </div><div class="text-[10px] text-slate-400">Boss: ${b.boss}</div>
    </div>`).join('');
  (document.getElementById('mapTierSlider') as HTMLInputElement).value = String(cm.tier);
  document.getElementById('mapTierVal').textContent = 'T' + cm.tier;
  document.getElementById('dialTier').textContent = 'T' + cm.tier;
  const mlvl = state.level + (cm.tier-1)*2;
  const totals = computeMapTotals(cm.mods, cm.vaalImplicit);
  const { areaLvl, effMlvl } = getEffectiveXpMonsterLevel(state.level, cm.tier, false);
  const xpEffPct = state.level >= MAX_PLAYER_LEVEL ? 0 : Math.round(calcPoeXpMultiplier(state.level, effMlvl) * 100);
  const deathLossPct = Math.round(getDeathXpLossPct(state.level) * 100);
  const xpEffCls = state.level >= MAX_PLAYER_LEVEL ? 'text-amber-300' : xpEffPct >= 95 ? 'text-emerald-300' : xpEffPct >= 50 ? 'text-amber-300' : 'text-rose-300';
  document.getElementById('mapMobEst').innerHTML = `Lv.${mlvl} • ~${getTargetMonsters(cm.tier, totals.pack)} Mobs • <span class="${xpEffCls}">XP Eff: ${state.level>=MAX_PLAYER_LEVEL?'MAX':xpEffPct+'%'}</span> <span class="text-slate-400">(Area ${areaLvl}, Death -${deathLossPct}%)</span>`;
  document.getElementById('mapTotalsLine').textContent = `IIQ: +${totals.iiq}% • IIR: +${totals.iir}% • Pack Size: +${totals.pack}%` +
    (totals.rareCorruptUniqChance > 0 ? ` • Rare Corrupted Uniques: ${Math.round(totals.rareCorruptUniqChance*100)}%` : '');
  const rb = document.getElementById('mapRarityBadge');
  rb.className = `text-[11px] px-2 py-0.5 rounded border uppercase font-bold rarity-${cm.rarity}${cm.corrupted ? ' border-red-500/70 text-red-300' : ''}`;
  rb.textContent = cm.rarity + (cm.corrupted ? ' • CORRUPTED' : '');

  const impHtml = cm.vaalImplicit
    ? `<div class="text-red-300 font-semibold">\uE138 ${cm.vaalImplicit.text}</div><div class="border-t border-red-500/30 my-1"></div>`
    : '';
  const modsHtml = cm.mods.length
    ? cm.mods.map(m => `<div class="text-amber-200">• ${m.text}</div>`).join('')
    : (cm.vaalImplicit ? '' : '<div class="text-slate-500 italic">Normal Map. Use Orbs below to roll real gameplay modifiers!</div>');
  const corrBanner = cm.corrupted
    ? '<div class="text-[10.5px] font-bold text-red-400 uppercase tracking-wider pt-1">\uE138 Corrupted — Cannot be modified</div>'
    : '';
  document.getElementById('mapModList').innerHTML = impHtml + modsHtml + corrBanner;

  const c = state.currencies || {};
  const rewards=cm.deliriumRewards||[];
  const badge=rewards.length ? cm.deliriousPct+'% Delirious ['+rewards.join(', ')+']' : 'Delirium Orbs · +20% each · permanent fog';
  const craft=document.getElementById('mistCraft');
  craft.innerHTML='<div class="text-xs mb-1"></div><div class="grid grid-cols-5 gap-1">'+
    Object.entries(DELIRIUM_ORBS).map(([id,label])=>{
      const cur=CURRENCIES[id], count=c[id]||0;
      const disabled=cm.corrupted || rewards.length>=5 || count<1;
      return '<button class="arpg-btn text-[10px] py-1" title="'+cur.name+' · '+label+' · +20% Delirious" data-action="craft-map" data-arg="'+id+'" '+(disabled?'disabled':'')+'>'+cur.icon+' '+label.split(' ')[0]+' ×'+count+'</button>';
    }).join('')+'</div>';
  if (craft.firstElementChild) craft.firstElementChild.textContent='\uE10E '+badge;
  const mapBtns = [
    { id:'btnMapTransmute', orb:'transmute', label:'Transmute' },
    { id:'btnMapAlchemy',   orb:'alchemy',   label:'Alchemy' },
    { id:'btnMapRegal',     orb:'regal',     label:'Regal' },
    { id:'btnMapChaos',     orb:'chaos',     label:'Chaos' },
    { id:'btnMapExalted',   orb:'exalted',   label:'Exalted' },
    { id:'btnMapVaal',      orb:'vaal',      label:'Vaal' }
  ];
  mapBtns.forEach(({ id, orb, label }) => {
    const btn = document.getElementById(id) as HTMLButtonElement | null;
    if (!btn) return;
    const cnt = c[orb] || 0;
    btn.textContent = `${label} (${cnt})`;
    btn.disabled = cm.corrupted || cnt < 1 || !canAddMapMod(cm, orb);
  });
  renderMapAtlasQuests();
}

function canAddMapMod(cm, orb: string) {
  if (orb === 'regal') return cm.rarity === 'magic' && cm.mods.length < 6;
  return orb !== 'exalted' || cm.mods.length < 6;
}

const MAP_CRAFT_ORBS = new Set(['transmute', 'alchemy', 'regal', 'chaos', 'exalted', 'vaal']);

export function craftMap(orb) {
  const cm = state.craftedMap;
  const isDeliriumOrb = Object.hasOwn(DELIRIUM_ORBS, orb);
  if (!cm || cm.corrupted || (!MAP_CRAFT_ORBS.has(orb) && !isDeliriumOrb) || (state.currencies[orb]||0) < 1) return false;
  cm.mods = Array.isArray(cm.mods) ? cm.mods : [];
  if (!canAddMapMod(cm, orb)) return false;
  if (isDeliriumOrb) {
    const rewards=cm.deliriumRewards??=[];
    if (rewards.length>=5) return false;
    rewards.push(DELIRIUM_ORBS[orb]);
    cm.deliriousPct=rewards.length*20;
  }
  state.currencies[orb]--;
  const pickUnique = (arr) => {
    const avail = MAP_MOD_POOL.filter(m => !arr.some(x => x.id === m.id));
    return avail.length ? avail[Math.floor(Math.random()*avail.length)] : null;
  };
  const reroll = (count: number) => {
    cm.mods = cm.mods.filter(m => m.fractured);
    while (cm.mods.length < count) {
      const mod = pickUnique(cm.mods);
      if (!mod) break;
      cm.mods.push(mod);
    }
  };
  if (orb === 'transmute') {
    cm.rarity = 'magic';
    reroll(1 + Math.floor(Math.random()*2));
  } else if (orb === 'alchemy' || orb === 'chaos') {
    cm.rarity = 'rare';
    reroll(4 + Math.floor(Math.random()*2));
  } else if (orb === 'exalted' || orb === 'regal') {
    cm.rarity = 'rare';
    const m = pickUnique(cm.mods);
    if (m) cm.mods.push(m);
  } else if (orb === 'vaal') {
    cm.corrupted = true;
    const outcome = Math.floor(Math.random() * 4);
    if (outcome === 0) {
      cm.rarity = 'rare';
      reroll(4 + Math.floor(Math.random() * 3));
      showLootBanner(`\uE138 VAAL MAP: Corrupted & rerolled ${cm.mods.length} modifiers!`, 'text-red-300');
    } else if (outcome === 1) {
      let added = 0;
      for (let i = 0; i < 2; i++) {
        const m = pickUnique(cm.mods);
        if (m) { cm.mods.push(m); added++; }
      }
      if (cm.mods.length >= 3) cm.rarity = 'rare';
      else if (cm.mods.length >= 1 && cm.rarity === 'normal') cm.rarity = 'magic';
      showLootBanner(`\uE138 VAAL MAP: Corrupted & added +${added} explicit modifier${added === 1 ? '' : 's'}!`, 'text-red-300');
    } else if (outcome === 2) {
      cm.vaalImplicit = { ...MAP_VAAL_IMPLICITS[Math.floor(Math.random() * MAP_VAAL_IMPLICITS.length)] };
      showLootBanner(`\uE138 VAAL MAP: ${cm.vaalImplicit.text}!`, 'text-red-300');
    } else {
      cm.rarity = 'rare';
      reroll(8);
      showLootBanner('\uE138 VAAL MAP: 8-MOD CORRUPTED MAP! Extreme risk & reward!', 'text-rose-300');
    }
  }
  audio.playItemUse(CURRENCIES[orb].tier);
  updateHUD(); renderMapModal(); saveGame();
  return true;
}

export function leaveRift() {
  clearRift();
  renderMapModal();
}

export function enterRift() {
  diveIntoRift(() => { if (enterSecretRealm()) closeModal(); });
}

export function launchSelectedMap() {
  if (!atlasOpen(state)) return showLootBanner(ATLAS_LOCKED, 'text-amber-300');
  const cm = state.craftedMap;
  const b = BIOMES[Math.floor(Math.random() * BIOMES.length)];
  const rolledMods = [...(cm.mods || [])];
  const tier = cm.tier;
  const rarity = cm.rarity || 'normal';
  const corrupted = !!cm.corrupted;
  const vaalImplicit = cm.vaalImplicit ? { ...cm.vaalImplicit } : null;
  cm.rarity = 'normal';
  cm.mods = [];
  cm.corrupted = false;
  cm.vaalImplicit = null;
  const {deliriousPct,deliriumRewards}=cm;
  delete cm.deliriousPct;
  delete cm.deliriumRewards;
  state.deepEchoes.starOpen = false;
  saveGame();
  generateEndgameMap(b, tier, rolledMods, { rarity, corrupted, vaalImplicit, deliriousPct, deliriumRewards });
  updateHUD();
  closeModal();
}
