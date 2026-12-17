import { CURRENCIES } from '../../data/currencies';

import { PACTSPIRITS, PET_MOD_LABELS } from '../../data/pactspirits';

import { getLeaguePetDupSpec, getPetBonuses } from '../../engine/pactspirits';

import { audio } from '../../render/audio';

import { SpriteBank } from '../../render/sprites';

import { getItemIconHtml, makeItem } from '../../state/items';

import { PACTSPIRIT_LOADOUT_COUNT, saveGame, syncPactspiritLoadouts } from '../../state/save';

import { runtime, state } from '../../state/store';

import { showLootBanner, updateHUD } from '../hud';



export function getPetPortraitUrl(petId) {
  const ext = (PACTSPIRITS as Record<string, any>)[petId]?.imgExt || 'webp';
  return `assets/pets/${petId}.${ext}`;
}

export function getPetFallbackDataUrl(petId) {
  const sp = SpriteBank.getPetPortrait(petId);
  return (sp && typeof sp.toDataURL === 'function') ? sp.toDataURL() : '';
}

export function getPetImgHtml(petId, cls = 'w-full h-full object-cover object-top', alt = '') {
  const src = getPetPortraitUrl(petId);
  return `<img src="${src}" alt="${alt || petId}" class="${cls}" data-pet-fallback="${petId}" />`;
}

export function showPetActivationBanner(petIds, scope = 'map', wx = null, wy = null, dropMult = 2) {
  if (!Array.isArray(petIds) || !petIds.length) return false;
  const firstPet = PACTSPIRITS[petIds[0]];
  if (!firstPet) return false;

  const mult = Math.max(2, Math.round(dropMult || 2));
  if (typeof audio !== 'undefined' && typeof audio.playPetProc === 'function') audio.playPetProc();
  const px = wx ?? runtime.player.x, py = wy ?? runtime.player.y;
  runtime.effects.push({ type:'slam', x:px, y:py, r:110, life:0.65, maxLife:0.65, color: mult >= 3 ? '#fde047' : firstPet.pal.accent });

  const scopeLabels = {
    breach:     '🟣 BREACH ENCOUNTER',
    abyss:      '🟢 ABYSS ENCOUNTER',
    ritual:     '🩸 RITUAL ENCOUNTER',
    legion:     '⚔️ LEGION ENCOUNTER',
    expedition: '💣 EXPEDITION SITE',
    afterlight: '🕯️ AFTERLIGHT VIGIL',
    outlaw:     '🪙 OUTLAW CARJACK',
    map:        '✦ ENCOUNTER'
  };
  const headerTxt = mult >= 3
    ? `👑 TRIPLE DROPS ACTIVATED! (3× ALL DROPS) 👑`
    : `✦ DOUBLE DROPS ACTIVATED! (2× ALL DROPS) ✦`;
  const subHeader = `${scopeLabels[scope] || '✦ ENCOUNTER'} • ALL ITEMS, CURRENCIES & REWARDS ${mult >= 3 ? 'TRIPLED (3×)' : 'DOUBLED (2×)'}!`;
  const cardsHtml = petIds.map(pid => {
    const pet = PACTSPIRITS[pid];
    if (!pet) return '';
    const c = state.petsOwned?.[pid]?.constellation || 0;
    const spec = getLeaguePetDupSpec(c);
    return `<div class="flex items-center gap-3.5 bg-black/80 border-2 rounded-xl px-4 py-2.5 shadow-xl" style="border-color:${mult>=3?'#fde047':pet.pal.accent}">
      <div class="w-20 h-26 sm:w-24 sm:h-32 shrink-0 rounded-lg overflow-hidden border-2 border-amber-300 shadow-lg bg-black">${getPetImgHtml(pid, 'w-full h-full object-cover object-top', pet.name)}</div>
      <div class="text-left min-w-0 flex-1">
        <div class="flex items-center gap-1.5 flex-wrap">
          <span class="px-2 py-0.5 rounded ${mult>=3?'bg-pink-500/30 border-pink-300 text-pink-200':'bg-amber-500/25 border-amber-300/70 text-amber-200'} border text-[10.5px] font-bold">C${c} • ${spec.label}</span>
        </div>
        <div class="font-arpg font-bold text-base sm:text-lg leading-tight mt-1" style="color:${pet.pal.accent}">${pet.name}</div>
        <div class="text-[11.5px] font-bold ${mult>=3?'text-yellow-300':'text-cyan-300'} mt-0.5">${mult}× ALL Drops Active for this ${scope.toUpperCase()}!</div>
      </div>
    </div>`;
  }).join('');

  const bannerEl = document.getElementById('petCenterBanner');
  if (bannerEl) {
    bannerEl.innerHTML = `
      <div class="relative tl-panel arpg-panel rounded-2xl p-4 border-2 shadow-2xl overflow-hidden text-center" style="border-color:${mult>=3?'#fde047':firstPet.pal.accent}; box-shadow:0 0 48px ${mult>=3?'rgba(250,204,21,0.45)':firstPet.pal.accent+'55'}, 0 18px 46px rgba(0,0,0,0.95)">
        <div class="pet-banner-rays absolute -inset-16 opacity-75 pointer-events-none"></div>
        <div class="relative z-10">
          <div class="font-arpg font-extrabold text-base sm:text-xl tracking-wider ${mult>=3?'text-yellow-300':'text-amber-200'} drop-shadow">${headerTxt}</div>
          <div class="text-[11px] font-semibold text-cyan-200 tracking-wide mb-2.5">${subHeader}</div>
          <div class="flex flex-col sm:flex-row justify-center gap-2.5">${cardsHtml}</div>
        </div>
      </div>`;
    bannerEl.classList.remove('hidden', 'pet-banner-pop');
    bannerEl.classList.add('pet-banner-pop');
    clearTimeout(bannerEl._t);
    bannerEl._t = setTimeout(() => bannerEl.classList.add('hidden'), 4200);
  }
  return true;
}

export function triggerPetCue(petId, _msg, wx = null, wy = null, dropMult = 2) {
  return showPetActivationBanner([petId], 'map', wx, wy, dropMult);
}

export function renderConstellationPips(rank) {
  let html = '';
  for (let i = 1; i <= 6; i++) html += `<span class="const-pip ${i <= rank ? 'const-pip-on' : ''}"></span>`;
  return html;
}

export function setGachaTab(tab) {
  runtime.activeGachaTab = tab;
  document.getElementById('gachaSummonView').classList.toggle('hidden', tab !== 'summon');
  document.getElementById('gachaPetsView').classList.toggle('hidden', tab !== 'pets');
  renderGachaModal();
}

export function selectBannerPet(petId) {
  if (!state.gacha) state.gacha = { featuredId:'nyx_breach', pity:0, guaranteedFeatured:false, totalPulls:0 };
  state.gacha.featuredId = petId;
  saveGame();
  renderGachaModal();
}

function ensurePactspiritLoadouts(): boolean {
  if (!state) return false;
  if (
    !Array.isArray(state.pactspiritLoadouts) ||
    state.pactspiritLoadouts.length !== PACTSPIRIT_LOADOUT_COUNT ||
    !Number.isInteger(state.activePactspiritLoadout)
  ) {
    syncPactspiritLoadouts(state);
  }
  return true;
}

export function selectPactspiritLoadout(idx: number): boolean {
  if (!ensurePactspiritLoadouts()) return false;
  if (!Number.isInteger(idx) || idx < 0 || idx >= PACTSPIRIT_LOADOUT_COUNT) return false;
  if (state.activePactspiritLoadout === idx) return false;
  state.activePactspiritLoadout = idx;
  const lo = state.pactspiritLoadouts[idx];
  state.equippedLeaguePets = [...lo.league];
  state.equippedStandardPets = [...lo.standard];
  audio.playAuraToggle(true);
  updateHUD();
  renderGachaModal();
  saveGame();
  showLootBanner(`🐾 Active Pactspirit Loadout: ${lo.name}`, 'text-amber-300');
  return true;
}

export function equipPet(petId) {
  if (!ensurePactspiritLoadouts()) return;
  const pet = PACTSPIRITS[petId];
  const owned = state.petsOwned && state.petsOwned[petId];
  if (!pet || !owned) return;
  const arr = pet.category === 'league' ? state.equippedLeaguePets : state.equippedStandardPets;
  if (arr.includes(petId)) return;
  const emptyIdx = arr.findIndex(x => !x);
  if (emptyIdx >= 0) arr[emptyIdx] = petId;
  else arr[2] = petId;
  const active = state.pactspiritLoadouts[state.activePactspiritLoadout];
  if (active) {
    active.league = [...state.equippedLeaguePets];
    active.standard = [...state.equippedStandardPets];
  }
  audio.playAuraToggle(true);
  updateHUD(); renderGachaModal(); saveGame();
}

export function unequipPet(category, slotIdx) {
  if (!ensurePactspiritLoadouts()) return;
  const arr = category === 'league' ? state.equippedLeaguePets : state.equippedStandardPets;
  if (!arr || slotIdx < 0 || slotIdx >= 3) return;
  arr[slotIdx] = null;
  const active = state.pactspiritLoadouts[state.activePactspiritLoadout];
  if (active) {
    active.league = [...state.equippedLeaguePets];
    active.standard = [...state.equippedStandardPets];
  }
  audio.playAuraToggle(false);
  updateHUD(); renderGachaModal(); saveGame();
}

export function grantGachaPet(petId) {
  if (!state.petsOwned) state.petsOwned = {};
  const cur = state.petsOwned[petId];
  if (!cur) {
    state.petsOwned[petId] = { count: 1, constellation: 0 };
    return { status:'new', constellation:0 };
  }
  cur.count++;
  if (cur.constellation < 6) {
    cur.constellation++;
    return { status:'constellation', constellation:cur.constellation };
  }
  state.currencies.exalted = (state.currencies.exalted || 0) + 2;
  return { status:'max_refund', constellation:6 };
}

export function rollNonLegendaryReward() {
  if (Math.random() < 0.68) {
    const r = Math.random();
    let curId = 'chaos', amt = 1;
    if (r < 0.08) { curId = 'exalted'; amt = 1; }
    else if (r < 0.095) { curId = 'jeweller_greater'; amt = 1; }
    else if (r < 0.25) { curId = 'uncut_gem'; amt = 1; }
    else if (r < 0.36) { curId = 'jeweller_lesser'; amt = 1; }
    else if (r < 0.56) { curId = 'chaos'; amt = 1; }
    else if (r < 0.70) { curId = 'breach_splinter'; amt = 3; }
    else if (r < 0.80) { curId = 'abyss_eye'; amt = 3; }
    else if (r < 0.88) { curId = 'expedition_artifact'; amt = 4; }
    else if (r < 0.94) { curId = Math.random() < 0.5 ? 'alchemy' : 'scouring'; amt = 2; }
    else { curId = 'gold'; amt = 180; }
    state.currencies[curId] = (state.currencies[curId] || 0) + amt;
    return { kind:'currency', curId, amt, rarity:'rare' };
  }
  const rarity = Math.random() < 0.65 ? 'rare' : 'magic';
  const item = makeItem(null, rarity, Math.max(runtime.monsterLevel || 1, state.level), 0);
  let overflowGold = 0;
  if (state.inventory.length < 40) state.inventory.push(item);
  else { overflowGold = 45; state.currencies.gold = (state.currencies.gold || 0) + overflowGold; }
  return { kind:'item', item, rarity, overflowGold };
}

export function pullGacha(count, opts: Record<string, any> = {}) {
  if (!state.gacha) state.gacha = { featuredId:'nyx_breach', pity:0, guaranteedFeatured:false, totalPulls:0 };
  const useExaltTen = count === 10 && opts.currency === 'exalted';
  const costCur = useExaltTen ? 'exalted' : (count === 10 ? 'divine' : 'exalted');
  const costAmt = useExaltTen ? 500 : (count === 10 ? 5 : 50);
  if ((state.currencies[costCur] || 0) < costAmt) {
    const needMsg = useExaltTen ? '♦️ Need 500 Exalted Orbs for 10× Exalt Pull!' : (count === 10 ? '✦ Need 5 Divine Orbs for 10× Pull!' : '♦️ Need 50 Exalted Orbs for 1× Pull!');
    showLootBanner(needMsg, 'text-rose-300');
    return null;
  }
  state.currencies[costCur] -= costAmt;

  const featuredId = state.gacha.featuredId || 'nyx_breach';
  const stdLegs = Object.values(PACTSPIRITS).filter(p => p.category === 'standard' && p.rarity === 'legendary').map(p => p.id);
  const epics = Object.values(PACTSPIRITS).filter(p => p.rarity === 'epic').map(p => p.id);
  const results = [];

  for (let i = 0; i < count; i++) {
    state.gacha.pity++;
    state.gacha.totalPulls++;
    const softBonus = state.gacha.pity >= 28 ? (state.gacha.pity - 27) * 0.08 : 0;
    const isHardPity = state.gacha.pity >= 40;
    const isLeg = isHardPity || Math.random() < (0.042 + softBonus);
    if (isLeg) {
      state.gacha.pity = 0;
      let wonFeatured = false;
      if (state.gacha.guaranteedFeatured) {
        wonFeatured = true;
        state.gacha.guaranteedFeatured = false;
      } else if (Math.random() < 0.50) {
        wonFeatured = true;
      } else {
        wonFeatured = false;
        state.gacha.guaranteedFeatured = true;
      }
      const petId = wonFeatured ? featuredId : stdLegs[Math.floor(Math.random() * stdLegs.length)];
      const petInfo = grantGachaPet(petId);
      const isFakeout = opts.forceFakeout ? true : (Math.random() < 0.18);
      results.push({
        kind:'pet', rarity:'legendary', petId, wonFeatured,
        is5050Loss: !wonFeatured, isFakeout, ...petInfo
      });
    } else if (Math.random() < 0.15) {
      const petId = epics[Math.floor(Math.random() * epics.length)];
      const petInfo = grantGachaPet(petId);
      results.push({ kind:'pet', rarity:'epic', petId, isFakeout:false, ...petInfo });
    } else {
      results.push(rollNonLegendaryReward());
    }
  }

  runtime.lastGachaResults = results;
  updateHUD(); renderGachaModal(); saveGame();
  if (!opts.skipAnim) startGachaAnimation(results);
  return results;
}

export function formatPetModsAtRank(pet, c) {
  const scale = 1 + c * 0.25;
  const parts = [];
  Object.entries(pet.mods || {}).forEach(([k, v]) => {
    const [pre, suf] = PET_MOD_LABELS[k] || ['+', ` ${k}`];
    const isInt = k === 'abyssTroveRolls' || k === 'iiq' || k === 'iir' || k === 'breachDur' || k === 'legionDur' || k === 'expeditionExplosives' || k === 'expeditionRunicMarkers' || k === 'expeditionRemnants' || k === 'expeditionChests' || k === 'extraExpeditions' || k === 'afterlightRolls' || k === 'afterlightDur' || k === 'extraAfterlights' || k === 'outlawExtraChests' || k === 'outlawExtraEnforcers' || k === 'extraOutlawConvoys';
    const disp = isInt ? Math.round(Number(v) * scale) : Math.round(Number(v) * scale * 100);
    parts.push(`${pre}${disp}${suf}`);
  });
  const unlockedMs = [];
  if (c >= 2 && pet.milestones?.c2) unlockedMs.push(pet.milestones.c2);
  if (c >= 4 && pet.milestones?.c4) unlockedMs.push(pet.milestones.c4);
  if (c >= 6 && pet.milestones?.c6) unlockedMs.push(pet.milestones.c6);
  return parts.join(' • ') + (unlockedMs.length ? ` • ★ ${unlockedMs.join(' • ')}` : '');
}

export function renderPetConstellationTable(petId) {
  const pet = PACTSPIRITS[petId];
  if (!pet) return '';
  const owned = state.petsOwned?.[petId];
  const curRank = owned ? owned.constellation : -1;
  const hasDupProc = pet.category === 'league' && pet.rarity === 'legendary';
  const rows = [0, 1, 2, 3, 4, 5, 6].map(c => {
    const dupTxt = hasDupProc
      ? `<span class="text-emerald-300 font-semibold">${getLeaguePetDupSpec(c).label}</span>`
      : `<span class="text-emerald-300 font-mono">Always Active</span>`;
    const unlocked = curRank >= c;
    const isNext = (curRank + 1) === c;
    const msTxt = c === 2 ? pet.milestones?.c2 : c === 4 ? pet.milestones?.c4 : c === 6 ? pet.milestones?.c6 : '';
    const scaleTxt = formatPetModsAtRank(pet, c).split(' • ★ ')[0];
    const badge = unlocked ? '<span class="text-emerald-300 font-bold">✓</span>' : isNext ? '<span class="text-cyan-300 font-bold">NEXT</span>' : '<span class="text-slate-600">•</span>';
    return `<div class="flex items-start justify-between gap-2 px-2 py-1 rounded text-[10px] ${unlocked ? 'bg-amber-950/40 border border-amber-400/40 text-amber-100' : isNext ? 'bg-cyan-950/30 border border-cyan-500/40 text-slate-200' : 'bg-black/40 border border-slate-800/80 text-slate-400'}">
      <div class="flex items-center gap-1.5 shrink-0">${badge}<b class="text-amber-300 font-mono">C${c}</b>${dupTxt}</div>
      <div class="text-right leading-tight">${scaleTxt}${msTxt ? ` <span class="text-yellow-300 font-semibold">+ ★ ${msTxt}</span>` : ''}</div>
    </div>`;
  }).join('');
  const hdr = hasDupProc
    ? 'Base Stats Always Active • Encounter 2×/3× ALL Drops Proc'
    : 'Always Active Passively (Flat Drop & Stat Scaling)';
  return `<div class="space-y-1 mt-1.5"><div class="text-[10px] font-bold uppercase tracking-wider text-amber-200">${hdr}</div>${rows}</div>`;
}

export function renderGachaModal() {
  if (!state) return;
  const g = state.gacha || { featuredId:'nyx_breach', pity:0, guaranteedFeatured:false, totalPulls:0 };
  document.getElementById('gachaExalted').textContent = String(state.currencies.exalted || 0);
  document.getElementById('gachaDivine').textContent = String(state.currencies.divine || 0);
  document.getElementById('gachaPity').textContent = String(g.pity || 0);
  const badge = document.getElementById('gacha5050Badge');
  badge.textContent = g.guaranteedFeatured ? '★ GUARANTEED FEATURED NEXT!' : '50/50 Ready';
  badge.className = `px-2 py-0.5 rounded bg-black/70 border text-[10.5px] font-bold ${g.guaranteedFeatured ? 'border-amber-400 text-amber-300' : 'border-pink-400/50 text-pink-200'}`;

  // Banner list (3 Featured League Pactspirits)
  const featuredPets = Object.values(PACTSPIRITS).filter(p => p.category === 'league' && p.rarity === 'legendary');
  document.getElementById('gachaBannerList').innerHTML = featuredPets.map(p => {
    const sel = p.id === g.featuredId;
    const owned = state.petsOwned?.[p.id];
    const cBadge = owned ? `C${owned.constellation}` : 'Unowned';
    return `<button data-action="select-banner-pet" data-id="${p.id}" class="w-full text-left p-2 rounded-lg border transition flex items-center justify-between ${sel ? 'border-pink-400 bg-pink-950/45' : 'border-slate-700 bg-black/45 hover:border-pink-500/50'}">
      <div>
        <div class="text-xs font-bold" style="color:${p.pal.accent}">${p.name}</div>
        <div class="text-[10px] text-slate-400">${p.title} • <span class="text-amber-300">${cBadge}</span></div>
      </div>
      <span class="text-[10px] font-bold text-pink-300">${sel?'ACTIVE':'Select'}</span>
    </button>`;
  }).join('');

  const feat = PACTSPIRITS[g.featuredId] || PACTSPIRITS.nyx_breach;
  const fOwned = state.petsOwned?.[feat.id];
  const can1 = (state.currencies.exalted || 0) >= 50, can10Div = (state.currencies.divine || 0) >= 5, can10Ex = (state.currencies.exalted || 0) >= 500;
  document.getElementById('gachaFeaturedShowcase').innerHTML = `
    <div class="flex flex-col sm:flex-row gap-4 items-start">
      <div class="w-36 h-48 shrink-0 rounded-xl overflow-hidden border-2 border-amber-400/70 bg-black/70 shadow-lg flex items-center justify-center">
        ${getPetImgHtml(feat.id, 'w-full h-full object-cover object-top', feat.name)}
      </div>
      <div class="flex-1 space-y-2 w-full">
        <div class="flex items-center justify-between flex-wrap gap-1">
          <span class="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-[10px] font-bold text-amber-300 uppercase">★ Featured League Pactspirit</span>
          <span class="text-xs font-mono text-amber-200">${fOwned ? `Owned: C${fOwned.constellation} (${getLeaguePetDupSpec(fOwned.constellation).label})` : 'Not Owned (10% 2× ALL Drops at C0)'}</span>
        </div>
        <div>
          <h3 class="font-arpg text-lg font-bold" style="color:${feat.pal.accent}">${feat.name}</h3>
        </div>
        ${renderPetConstellationTable(feat.id)}
        <div class="flex gap-2 pt-1 flex-wrap">
          <button data-action="pull-gacha" data-count="1" ${can1?'':'disabled'} class="arpg-btn rounded-lg px-3.5 py-2 text-xs font-bold text-rose-200 border-rose-400/60">✨ 1× Pull (50 ♦️ Exalted)</button>
          <button data-action="pull-gacha" data-count="10" data-currency="exalted" ${can10Ex?'':'disabled'} class="arpg-btn rounded-lg px-3.5 py-2 text-xs font-bold text-orange-200 border-orange-400/70">🔥 10× Pull (500 ♦️ Exalted)</button>
          <button data-action="pull-gacha" data-count="10" ${can10Div?'':'disabled'} class="arpg-btn rounded-lg px-3.5 py-2 text-xs font-bold text-amber-200 border-amber-400/75">🌟 10× Pull (5 ✦ Divine)</button>
        </div>
      </div>
    </div>`;

  // Recent summon results
  const resWrap = document.getElementById('gachaResultsWrap');
  const resGrid = document.getElementById('gachaResultsGrid');
  if (runtime.lastGachaResults && runtime.lastGachaResults.length) {
    resWrap.classList.remove('hidden');
    resGrid.innerHTML = runtime.lastGachaResults.map(r => renderGachaResultCard(r, true)).join('');
  } else resWrap.classList.add('hidden');

  // Pactspirit Loadouts + 3 League + 3 Standard Slots
  ensurePactspiritLoadouts();
  const activeIdx = Math.max(0, Math.min(PACTSPIRIT_LOADOUT_COUNT - 1, Math.floor(Number(state.activePactspiritLoadout) || 0)));
  for (let i = 0; i < PACTSPIRIT_LOADOUT_COUNT; i++) {
    const btn = document.getElementById(`pactspiritLoadoutBtn-${i}`) as HTMLButtonElement | null;
    if (!btn) continue;
    const lo = state.pactspiritLoadouts[i];
    const ids = [...(lo?.league || []), ...(lo?.standard || [])].filter(Boolean) as string[];
    const baseName = lo?.name || `Loadout ${i + 1}`;
    btn.textContent = `${baseName} (${ids.length}/6)`;
    btn.title = ids.length ? ids.map(pid => PACTSPIRITS[pid]?.name || pid).join(', ') : 'Empty';
    const selected = activeIdx === i;
    btn.className = `arpg-btn rounded px-2.5 py-1 text-xs font-semibold transition ${
      selected
        ? 'border-amber-300 bg-amber-950/60 text-amber-200 ring-1 ring-amber-300'
        : 'text-slate-300 border-slate-700/80'
    }`;
  }

  const renderSlotGroup = (kind, arr) => arr.map((pid, idx) => {
    const pet = pid ? PACTSPIRITS[pid] : null;
    if (!pet) return `<div class="bg-black/55 border border-dashed border-slate-700 rounded-lg p-2.5 text-center text-[11px] text-slate-500 flex flex-col justify-center min-h-[112px]">Empty ${kind==='league'?'League':'Drop'} Slot #${idx+1}</div>`;
    const cRank = state.petsOwned?.[pid]?.constellation || 0;
    const hasDupProc = pet.category === 'league' && pet.rarity === 'legendary';
    const subTag = hasDupProc ? `C${cRank} • ${getLeaguePetDupSpec(cRank).label}` : `C${cRank} • Always Active`;
    return `<div class="${pet.rarity==='legendary'?'pet-card-leg':'pet-card-epic'} rounded-lg p-2 flex flex-col justify-between text-center">
      <div class="mx-auto w-14 h-16 rounded overflow-hidden border border-amber-400/50 bg-black/70 mb-1">
        ${getPetImgHtml(pid, 'w-full h-full object-cover object-top', pet.name)}
      </div>
      <div class="text-[11px] font-bold truncate" style="color:${pet.pal.accent}">${pet.name}</div>
      <div class="text-[9.5px] font-mono text-pink-300">${subTag}</div>
      <div class="flex justify-center gap-0.5 my-1">${renderConstellationPips(cRank)}</div>
      <button data-action="unequip-pet" data-kind="${kind}" data-idx="${idx}" class="arpg-btn rounded py-0.5 text-[10px] text-slate-300">Remove</button>
    </div>`;
  }).join('');

  document.getElementById('leaguePetSlots').innerHTML = renderSlotGroup('league', state.equippedLeaguePets || [null,null,null]);
  document.getElementById('standardPetSlots').innerHTML = renderSlotGroup('standard', state.equippedStandardPets || [null,null,null]);

  const pb = getPetBonuses({ preview: true });
  document.getElementById('petBonusSummary').textContent =
    `Base Stats Always Active (Standard & League): +${Math.round(pb.iiq)}% IIQ • +${Math.round(pb.iir)}% IIR • +${Math.round((pb.uniqueChance||0)*100)}% Unique • +${Math.round((pb.currencyMult||0)*100)}% Currency • +${Math.round((pb.breachDensity||0)*100)}% Breach / +${Math.round((pb.abyssDensity||0)*100)}% Abyss / +${Math.round((pb.ritualTribute||0)*100)}% Ritual / +${Math.round((pb.expeditionArtifacts||0)*100)}% Expedition / +${Math.round((pb.afterlightDensity||0)*100)}% Afterlight / +${Math.round((pb.outlawIiq||0)*100)}% Outlaw`;

  // Owned Roster with explicit Current + Next Rank breakdown
  const allPets = Object.values(PACTSPIRITS);
  document.getElementById('petRosterGrid').innerHTML = allPets.map(pet => {
    const owned = state.petsOwned?.[pet.id];
    const eq = (state.equippedLeaguePets||[]).includes(pet.id) || (state.equippedStandardPets||[]).includes(pet.id);
    const cRank = owned ? owned.constellation : 0;
    const hasDupProc = pet.category === 'league' && pet.rarity === 'legendary';
    const statusTag = hasDupProc ? `Base Always Active • ${getLeaguePetDupSpec(cRank).label}` : 'Always Active (No Popup)';
    const nextRank = cRank < 6 ? cRank + 1 : 6;
    const curLine = formatPetModsAtRank(pet, cRank);
    const nextDup = hasDupProc ? `${getLeaguePetDupSpec(nextRank).label}` : 'Always Active';
    const nextLine = cRank < 6 ? `C${nextRank} (${nextDup}): ${formatPetModsAtRank(pet, nextRank)}` : 'MAX CONSTELLATION (C6)';
    return `<div class="${pet.rarity==='legendary'?'pet-card-leg':'pet-card-epic'} rounded-xl p-2.5 flex gap-2.5 items-start ${owned?'':'opacity-45 grayscale'}">
      <div class="w-16 h-20 shrink-0 rounded-lg overflow-hidden border border-amber-400/50 bg-black/70">
        ${getPetImgHtml(pet.id, 'w-full h-full object-cover object-top', pet.name)}
      </div>
      <div class="flex-1 min-w-0 space-y-1">
        <div class="flex items-center justify-between gap-1">
          <span class="text-[9.5px] uppercase font-bold ${pet.category==='league'?'text-purple-300':'text-amber-300'}">${pet.category} • ${pet.rarity}</span>
          <span class="text-[10px] font-mono text-amber-200">${owned?`C${cRank}/6`:'Locked (C0)'}</span>
        </div>
        <div class="font-bold text-xs truncate" style="color:${pet.pal.accent}">${pet.name}</div>
        <div class="flex gap-0.5">${renderConstellationPips(cRank)}</div>
        <div class="text-[10px] text-amber-100 leading-tight"><b>C${cRank}:</b> ${curLine}</div>
        <div class="text-[9.5px] text-cyan-300/90 leading-tight">${nextLine}</div>
        <div class="text-[9.5px] font-mono text-pink-200">${statusTag}</div>
        ${owned ? `<button data-action="equip-pet" data-id="${pet.id}" ${eq?'disabled':''} class="mt-1 arpg-btn rounded px-2.5 py-0.5 text-[10.5px] font-bold text-amber-200">${eq?'✓ Equipped':'Equip to '+pet.category}</button>` : ''}
      </div>
    </div>`;
  }).join('');
}

export function renderGachaResultCard(r, compact = false) {
  if (r.kind === 'pet') {
    const p = PACTSPIRITS[r.petId];
    const tag = r.status === 'new' ? 'NEW!' : r.status === 'max_refund' ? 'C6 (+2♦️)' : `C${r.constellation} UP!`;
    return `<div class="${r.rarity==='legendary'?'pet-card-leg':'pet-card-epic'} rounded-lg p-2 flex flex-col items-center text-center">
      <div class="${compact?'w-14 h-16':'w-24 h-30'} rounded overflow-hidden border border-amber-400/60 bg-black/75 mb-1">
        ${getPetImgHtml(r.petId, 'w-full h-full object-cover object-top', p.name)}
      </div>
      <div class="text-[9px] uppercase font-bold ${r.isFakeout?'text-yellow-300':'text-pink-200'}">${r.isFakeout?'⚡ FAKEOUT! ':''}${tag}</div>
      <div class="text-[11px] font-bold truncate w-full" style="color:${p.pal.accent}">${p.name}</div>
      ${r.is5050Loss ? '<div class="text-[9px] text-sky-300">50/50 Standard</div>' : ''}
    </div>`;
  }
  if (r.kind === 'currency') {
    const c = CURRENCIES[r.curId];
    return `<div class="bg-black/65 border border-slate-700 rounded-lg p-2 flex flex-col items-center justify-center text-center min-h-[86px]">
      <div class="text-xl">${c.icon}</div>
      <div class="text-[10.5px] font-bold mt-1" style="color:${c.color}">${r.amt}× ${c.name}</div>
    </div>`;
  }
  const it = r.item;
  return `<div class="bg-black/65 border rounded-lg p-2 flex flex-col items-center justify-center text-center min-h-[86px] rarity-${it.rarity}">
    ${getItemIconHtml(it, 'w-9 h-9')}
    <div class="text-[9px] uppercase text-slate-400 mt-1">${it.rarity} ${it.slot}</div>
    <div class="text-[10.5px] font-bold truncate w-full">${it.name}</div>
    ${r.overflowGold ? `<div class="text-[9px] text-amber-300">Sold: ${r.overflowGold}g</div>` : ''}
  </div>`;
}

export const gachaAnim: Record<string, any> = { active:false, timer:0, fakeoutDone:false, revealed:false, spotlight:false, results:[], rafId:null };

export function startGachaAnimation(results) {
  const overlay = document.getElementById('gachaAnimOverlay');
  if (!overlay) return;
  overlay.classList.remove('hidden');
  document.getElementById('btnGachaSkip').classList.remove('hidden');
  document.getElementById('btnGachaDone').classList.add('hidden');
  document.getElementById('gachaRevealCard').innerHTML = '';

  const hasFakeout = results.some(r => r.isFakeout);
  const hasLeg = results.some(r => r.rarity === 'legendary');
  const hasEpic = results.some(r => r.rarity === 'epic');

  gachaAnim.active = true;
  gachaAnim.timer = 0;
  gachaAnim.fakeoutDone = false;
  gachaAnim.revealed = false;
  gachaAnim.spotlight = false;
  gachaAnim.results = results;
  gachaAnim.hasFakeout = hasFakeout;
  gachaAnim.hasLeg = hasLeg;
  gachaAnim.hasEpic = hasEpic;
  gachaAnim.revealAt = hasFakeout ? 3.05 : 1.85;

  const banner = document.getElementById('gachaAnimBanner');
  banner.textContent = hasFakeout ? '✦ ASTRAL SIGNALS CONVERGING... ✦' : hasLeg ? '✦ CELESTIAL CONSTELLATION AWAKENING! ✦' : '✦ SUMMONING ECHOES... ✦';
  banner.className = 'relative z-10 font-arpg font-bold text-2xl text-sky-200 tracking-widest mb-3 drop-shadow-lg';
  audio.playGachaCharge();

  if (gachaAnim.rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(gachaAnim.rafId);
  let prev = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const step = now => {
    if (!gachaAnim.active) return;
    const dt = Math.min(0.05, Math.max(0.016, (now - prev) / 1000));
    prev = now;
    gachaAnim.timer += dt;
    drawGachaCanvas();
    if (!gachaAnim.fakeoutDone && gachaAnim.hasFakeout && gachaAnim.timer >= 1.85) {
      gachaAnim.fakeoutDone = true;
      audio.playGachaFakeout();
      overlay.classList.add('gacha-shake');
      banner.textContent = '⚡ FATE SHATTERED — LEGENDARY FAKEOUT! ⚡';
      banner.className = 'relative z-10 font-arpg font-bold text-2xl text-amber-300 tracking-widest mb-3 drop-shadow-lg';
    }
    if (!gachaAnim.revealed && gachaAnim.timer >= gachaAnim.revealAt) {
      revealGachaCards();
    }
    gachaAnim.rafId = requestAnimationFrame(step);
  };
  gachaAnim.rafId = requestAnimationFrame(step);
}

export function drawGachaCanvas() {
  const c = document.getElementById('gachaCanvas') as HTMLCanvasElement;
  if (!c) return;
  const ctx = c.getContext('2d');
  if (!ctx) return;
  const w = c.width = window.innerWidth || 1280, h = c.height = window.innerHeight || 720;
  ctx.fillStyle = 'rgba(4,6,14,0.88)';
  ctx.fillRect(0, 0, w, h);
  const t = gachaAnim.timer;
  const isGoldPhase = gachaAnim.revealed ? gachaAnim.hasLeg : (gachaAnim.hasFakeout ? gachaAnim.fakeoutDone : gachaAnim.hasLeg);
  const col = isGoldPhase ? '#facc15' : (gachaAnim.hasEpic ? '#c084fc' : '#38bdf8');
  const cx = w / 2, cy = h * 0.42;

  ctx.save();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + t * 0.35;
    const r0 = 75 + ((t * 190 + i * 33) % 360);
    ctx.strokeStyle = isGoldPhase ? 'rgba(250,204,21,0.35)' : 'rgba(56,189,248,0.28)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * (r0 + 28), cy + Math.sin(a) * (r0 + 28)); ctx.stroke();
  }
  ctx.restore();

  if (t >= 1.05 && !gachaAnim.revealed) {
    const prog = Math.min(1, (t - 1.05) / 0.8);
    ctx.save();
    const beamG = ctx.createLinearGradient(cx, 0, cx, cy);
    beamG.addColorStop(0, 'rgba(255,255,255,0)'); beamG.addColorStop(1, col);
    ctx.fillStyle = beamG;
    ctx.fillRect(cx - 18 * prog, 0, 36 * prog, cy * prog);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(t * (isGoldPhase ? 2.4 : 1.1));
  ctx.strokeStyle = col;
  ctx.lineWidth = isGoldPhase ? 3.2 : 2;
  ctx.beginPath(); ctx.arc(0, 0, 128 + Math.sin(t * 7) * 7, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * 52, Math.sin(a) * 52); ctx.lineTo(Math.cos(a) * 156, Math.sin(a) * 156); ctx.stroke();
  }
  ctx.rotate(-t * 2.1);
  ctx.strokeStyle = isGoldPhase ? '#fb7185' : '#818cf8';
  ctx.beginPath(); ctx.arc(0, 0, 86, 0, Math.PI * 2); ctx.stroke();

  if (gachaAnim.hasFakeout && t >= 1.85 && !gachaAnim.revealed) {
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3;
    for (let k = 0; k < 7; k++) {
      const a = k * 0.92;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 65, Math.sin(a) * 65);
      ctx.lineTo(Math.cos(a + 0.3) * 145, Math.sin(a + 0.3) * 145); ctx.stroke();
    }
  }
  ctx.restore();
}

export function showAllGachaResults() {
  gachaAnim.spotlight = false;
  document.getElementById('btnGachaDone').classList.remove('hidden');
  const cols = gachaAnim.results.length > 1 ? 'grid grid-cols-2 sm:grid-cols-5 gap-2.5 w-full' : 'flex justify-center';
  document.getElementById('gachaRevealCard').innerHTML = `<div class="${cols}">${gachaAnim.results.map(r => renderGachaResultCard(r, false)).join('')}</div>`;
}

export function revealGachaCards(forceGrid = false) {
  gachaAnim.revealed = true;
  document.getElementById('btnGachaSkip').classList.add('hidden');
  document.getElementById('gachaAnimOverlay').classList.remove('gacha-shake');
  const banner = document.getElementById('gachaAnimBanner');
  const legHits = gachaAnim.results.filter(r => r.rarity === 'legendary');
  if (gachaAnim.hasLeg) {
    banner.textContent = legHits.length >= 2
      ? `👑 ${legHits.length}× LEGENDARY JACKPOT! 👑`
      : (gachaAnim.hasFakeout ? '👑 FAKEOUT LEGENDARY PACTSPIRIT! 👑' : '🌟 LEGENDARY PACTSPIRIT SUMMONED! 🌟');
    banner.className = 'relative z-10 font-arpg font-bold text-2xl text-amber-300 tracking-widest mb-3 drop-shadow-lg';
    audio.playDivineDrop();
  } else {
    banner.textContent = gachaAnim.hasEpic ? '✨ EPIC PACTSPIRIT SUMMONED ✨' : '💠 ECHO REWARDS OBTAINED 💠';
    audio.playDrop(gachaAnim.hasEpic ? 4 : 3);
  }
  const legHit = !forceGrid && legHits[0];
  if (legHit && gachaAnim.results.length > 1) {
    gachaAnim.spotlight = true;
    const p = PACTSPIRITS[legHit.petId];
    const tag = legHit.status === 'new' ? 'NEW PACTSPIRIT!' : legHit.status === 'max_refund' ? 'C6 (+2♦️)' : `CONSTELLATION C${legHit.constellation}!`;
    const multiBadge = legHits.length >= 2 ? `<div class="inline-block px-2 py-0.5 rounded bg-yellow-500/25 border border-yellow-300 text-[10.5px] font-bold text-yellow-200 mb-1">✦ ${legHits.length} LEGENDARIES IN THIS 10-PULL!</div>` : '';
    document.getElementById('btnGachaDone').classList.add('hidden');
    document.getElementById('gachaRevealCard').innerHTML = `
      <div class="pet-card-leg rounded-2xl p-5 flex flex-col sm:flex-row items-center gap-5 max-w-xl w-full border-2 border-amber-300 shadow-2xl">
        <div class="w-44 h-56 shrink-0 rounded-xl overflow-hidden border-2 border-amber-300 bg-black/80 shadow-xl">
          ${getPetImgHtml(legHit.petId, 'w-full h-full object-cover object-top', p.name)}
        </div>
        <div class="flex-1 space-y-2 text-left">
          ${multiBadge}
          <div class="text-xs font-bold uppercase tracking-wider text-amber-300">${legHit.isFakeout?'⚡ FAKEOUT • ':''}${tag}</div>
          <div class="font-arpg text-2xl font-bold" style="color:${p.pal.accent}">${p.name}</div>
          <div class="flex gap-1">${renderConstellationPips(legHit.constellation)}</div>
          <div class="text-xs text-slate-200">${p.desc}</div>
          <button data-action="show-all-gacha" class="mt-2 arpg-btn rounded-lg px-4 py-2 text-xs font-bold text-amber-200">📋 View All ${gachaAnim.results.length} Pulls</button>
        </div>
      </div>`;
    return;
  }
  showAllGachaResults();
}

export function skipGachaAnimation() {
  if (gachaAnim.hasFakeout && !gachaAnim.fakeoutDone) {
    gachaAnim.fakeoutDone = true;
    audio.playGachaFakeout();
  }
  revealGachaCards(true);
}

export function closeGachaAnimation() {
  gachaAnim.active = false;
  if (gachaAnim.rafId && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(gachaAnim.rafId);
  const overlay = document.getElementById('gachaAnimOverlay');
  if (overlay) { overlay.classList.add('hidden'); overlay.classList.remove('gacha-shake'); }
}
