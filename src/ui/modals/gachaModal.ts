import { procBannerArt } from '../procBanner';
import { balanceBonusOrb, CURRENCIES } from '../../data/currencies';

import { EPIC_PACTSPIRITS, EPIC_PITY_LIMIT, FEATURED_EPIC_CHANCE, getFeaturedEpic, PACTSPIRITS, PET_MOD_LABELS } from '../../data/pactspirits';

import { getLeaguePetDupSpec, getPetBonuses } from '../../engine/pactspirits';

import { audio } from '../../render/audio';

import { SpriteBank } from '../../render/sprites';

import { activateLoadout, cleanLoadoutName, createGachaState, PACTSPIRIT_LOADOUT_COUNT, saveGame, syncPactspiritLoadouts } from '../../state/save';

import { isAtlasLocked } from './atlasModal';
import { runtime, state } from '../../state/store';

import { showLootBanner, updateHUD } from '../hud';

import { playPullAnimation, pullActive } from '../pullAnimation';

function duplicationLabel(pet, rank:number) {
  if (pet.league==='arcana') return rank>=6?'38% · 3× per arena chest':'24% · 2× per arena chest';
  const label = getLeaguePetDupSpec(rank).label;
  return pet.league === 'overrealm' ? label.replace('ALL Drops', 'per drop') : label;
}

export function getPetPortraitUrl(petId) {
  const pet = (PACTSPIRITS as Record<string, any>)[petId];
  // Legacy portraits have opaque backgrounds that would obscure the silhouette.
  const version = petId==='lucia_arcana' ? '?v=3' : pet?.rarity === 'legendary' ? '?v=2' : '';
  return `assets/pets/${petId}.${pet?.imgExt || 'webp'}${version}`;
}

export function getPetFallbackDataUrl(petId) {
  const sp = SpriteBank.getPetPortrait(petId);
  return (sp && typeof sp.toDataURL === 'function') ? sp.toDataURL() : '';
}

export function getPetImgHtml(petId, cls = 'w-full h-full object-cover object-top', alt = '') {
  const src = getPetPortraitUrl(petId);
  const pet = PACTSPIRITS[petId];
  const frame = pet?.rarity === 'legendary' ? `style="--spirit:${pet.pal.accent}" data-legendary` : '';
  return `<img loading="lazy" src="${src}" alt="${alt || petId}" class="${cls}" ${frame} data-pet-fallback="${petId}" />`;
}

export function showPetActivationBanner(petIds, scope = 'map', wx = null, wy = null, dropMult = 2) {
  if (!Array.isArray(petIds) || !petIds.length) return false;
  const firstPet = PACTSPIRITS[petIds[0]];
  if (!firstPet) return false;

  const mult = Math.max(2, Math.round(dropMult || 2));
  if (typeof audio !== 'undefined' && typeof audio.playPetProc === 'function') audio.playPetProc();
  const px = wx ?? runtime.player.x, py = wy ?? runtime.player.y;
  runtime.effects.push({ type:'slam', x:px, y:py, r:110, life:0.65, maxLife:0.65, color: mult >= 3 ? '#fde047' : firstPet.pal.accent });

  const banner = document.getElementById('petCenterBanner');
  if (!banner) return false;
  const name = firstPet.name.split(',')[0];
  banner.dataset.tier = mult >= 3 ? 'triple' : 'double';
  banner.style.setProperty('--spirit', firstPet.pal.accent);
  banner.innerHTML = `
    <div class="proc-stage">
      <div class="proc-seam"></div>
      <div class="proc-band"></div>
      ${procBannerArt(mult)}
      <div class="proc-portrait">
        <img src="${getPetPortraitUrl(petIds[0])}" data-pet-fallback="${petIds[0]}" alt="${firstPet.name}">
      </div>
      <div class="proc-copy">
        <span>${scope} encounter</span>
        <strong>${name}</strong>
        <p>${scope === 'arcana' ? 'This chest is' : 'Rewards from all units are'} <b>${mult === 3 ? 'tripled' : 'doubled'}</b></p>
      </div>
      <div class="proc-mult"><small>×</small>${mult}</div>
      <div class="proc-glint"></div>
    </div>`;
  banner.classList.remove('hidden');
  const fade = banner.animate([{ opacity: 1 }, { opacity: 0 }], {
    delay: 1500, duration: 200, easing: 'ease-out', fill: 'both'
  });
  fade.onfinish = fade.oncancel = () => {
    if (!banner.getAnimations().some(a => a !== fade && a.playState === 'running')) banner.classList.add('hidden');
  };
  return fade;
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
  state.gacha ??= createGachaState();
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

export function toggleLoadoutLink(): void {
  if (!ensurePactspiritLoadouts() || (!state.linkAtlasPactspirits && isAtlasLocked())) return;
  state.linkAtlasPactspirits = !state.linkAtlasPactspirits;
  if (state.linkAtlasPactspirits) activateLoadout(state, 'pactspirits', state.activePactspiritLoadout);
  saveGame();
  updateHUD();
  renderGachaModal();
}

export function renamePactspiritLoadout(value: string) {
  if (!ensurePactspiritLoadouts() || (state.linkAtlasPactspirits && isAtlasLocked())) return;
  const idx = state.activePactspiritLoadout;
  const name = cleanLoadoutName(value, idx);
  state.pactspiritLoadouts[idx].name = name;
  if (state.linkAtlasPactspirits) state.atlasLoadouts[idx].name = name;
  saveGame();
  renderGachaModal();
}

export function selectPactspiritLoadout(idx: number): boolean {
  if (!ensurePactspiritLoadouts()) return false;
  if (!Number.isInteger(idx) || idx < 0 || idx >= PACTSPIRIT_LOADOUT_COUNT) return false;
  if (state.activePactspiritLoadout === idx) return false;
  if (state.linkAtlasPactspirits && isAtlasLocked()) return false;
  activateLoadout(state, 'pactspirits', idx);
  audio.playAuraToggle(true);
  updateHUD();
  renderGachaModal();
  saveGame();
  showLootBanner(`\uE128 Active Pactspirit Loadout: ${state.pactspiritLoadouts[idx].name.replaceAll('&', '&amp;').replaceAll('<', '&lt;')}`, 'text-amber-300');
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

function rollCurrencyReward() {
  const r = Math.random();
  let curId = 'chaos', amt = 1;
  if (r < 0.08) { curId = 'exalted'; amt = 1; }
  else if (r < 0.28) { curId = 'energy_core'; amt = 1; }
  else if (r < 0.56) { curId = 'chaos'; amt = 1; }
  else if (r < 0.70) { curId = 'breach_splinter'; amt = 3; }
  else if (r < 0.80) { curId = 'abyss_eye'; amt = 3; }
  else if (r < 0.88) { curId = 'expedition_artifact'; amt = 4; }
  else if (r < 0.94) { curId = Math.random() < 0.5 ? 'alchemy' : 'scouring'; amt = 2; }
  else { curId = 'gold'; amt = 180; }
  curId = balanceBonusOrb(curId);
  state.currencies[curId] = (state.currencies[curId] || 0) + amt;
  return { kind:'currency', curId, amt, rarity:'rare' };
}

export function pullGacha(count, opts: Record<string, any> = {}) {
  if (pullActive) return null;
  state.gacha ??= createGachaState();
  const useExaltTen = count === 10 && opts.currency === 'exalted';
  const costCur = useExaltTen ? 'exalted' : (count === 10 ? 'divine' : 'exalted');
  const costAmt = useExaltTen ? 500 : (count === 10 ? 5 : 50);
  if ((state.currencies[costCur] || 0) < costAmt) {
    const needMsg = useExaltTen ? '\uE113 Need 500 Exalted Orbs for 10× Exalt Pull!' : (count === 10 ? '✦ Need 5 Divine Orbs for 10× Pull!' : '\uE113 Need 50 Exalted Orbs for 1× Pull!');
    showLootBanner(needMsg, 'text-rose-300');
    return null;
  }
  state.currencies[costCur] -= costAmt;

  const featuredId = state.gacha.featuredId || 'nyx_breach';
  const stdLegs = Object.values(PACTSPIRITS).filter(p => p.category === 'standard' && p.rarity === 'legendary').map(p => p.id);
  const featuredEpic = getFeaturedEpic(featuredId);
  const otherEpics = EPIC_PACTSPIRITS.filter(p => p !== featuredEpic);
  const results = [];

  for (let i = 0; i < count; i++) {
    state.gacha.pity++;
    state.gacha.totalPulls++;
    state.gacha.epicPity++;
    const epicDue = state.gacha.epicPity >= EPIC_PITY_LIMIT;
    const softBonus = state.gacha.pity >= 28 ? (state.gacha.pity - 27) * 0.08 : 0;
    const isHardPity = state.gacha.pity >= 40;
    const isLeg = isHardPity || (!epicDue && Math.random() < (0.042 + softBonus));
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
    }
    // A Legendary never resets 4★ pity. Honor both hard guarantees if they coincide.
    if (epicDue || (!isLeg && Math.random() < 0.15)) {
      state.gacha.epicPity = 0;
      const epic = featuredEpic && Math.random() < FEATURED_EPIC_CHANCE
        ? featuredEpic
        : otherEpics[Math.floor(Math.random() * otherEpics.length)];
      const petInfo = grantGachaPet(epic.id);
      results.push({ kind:'pet', rarity:'epic', petId:epic.id, wonFeatured:epic === featuredEpic, ...petInfo });
    } else if (!isLeg) {
      results.push(rollCurrencyReward());
    }
  }

  runtime.lastGachaResults = results;
  updateHUD(); saveGame();
  // Keep the new roster, pity and recent rewards hidden behind the entrance fade.
  if (opts.skipAnim) renderGachaModal();
  else playPullAnimation(results.map(r => ({
    rarity: r.rarity, fakeOut: r.isFakeout,
    card: renderGachaResultCard(r),
    spotlight: r.rarity === 'legendary' ? renderLegendary(r) : undefined
  })), renderGachaModal);
  return results;
}

export function formatPetModsAtRank(pet, c) {
  if (pet.league==='arcana') return c>=6?'2 starting dice cards • 4–5 map trials':'1 starting dice card';
  const scale = 1 + c * 0.25;
  const parts = [];
  Object.entries(pet.mods || {}).forEach(([k, v]) => {
    const [pre, suf] = PET_MOD_LABELS[k] || ['+', ` ${k}`];
    const isInt = k === 'abyssTroveRolls' || k === 'iiq' || k === 'iir' || k === 'breachDur' || k === 'legionDur' || k === 'expeditionExplosives' || k === 'expeditionRunicMarkers' || k === 'expeditionRemnants' || k === 'expeditionChests' || k === 'extraExpeditions' || k === 'afterlightRolls' || k === 'afterlightDur' || k === 'extraAfterlights' || k === 'outlawExtraChests' || k === 'outlawExtraEnforcers' || k === 'extraOutlawConvoys';
    // Overrealm uses percentage points in both Atlas and pet bonuses.
    const disp = Math.round(Number(v) * scale * (isInt || k.startsWith('overrealm') ? 1 : 100));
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
      ? `<span class="text-emerald-300 font-semibold">${duplicationLabel(pet,c)}</span>`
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
  const hdr = pet.league==='arcana' ? 'Rolls separately for each Chest of Destiny.' : hasDupProc && pet.league === 'overrealm' ? 'Base stats always active. Rolls separately per drop.' : hasDupProc
    ? 'Base Stats Always Active • Encounter 2×/3× ALL Drops Proc'
    : 'Always Active Passively (Flat Drop & Stat Scaling)';
  return `<div class="space-y-1 mt-1.5"><div class="text-[10px] font-bold uppercase tracking-wider text-amber-200">${hdr}</div>${rows}</div>`;
}

export function renderGachaModal() {
  if (!state) return;
  const g = state.gacha ?? createGachaState();
  document.getElementById('gachaExalted').textContent = String(state.currencies.exalted || 0);
  document.getElementById('gachaDivine').textContent = String(state.currencies.divine || 0);
  document.getElementById('gachaEpicPity').textContent = String(g.epicPity);
  document.getElementById('gachaPity').textContent = String(g.pity || 0);
  const badge = document.getElementById('gacha5050Badge');
  badge.textContent = g.guaranteedFeatured ? 'Next 5★ guaranteed featured' : '5★ 50/50 Ready';
  badge.className = `px-2 py-0.5 rounded bg-black/70 border text-[10.5px] font-bold ${g.guaranteedFeatured ? 'border-amber-400 text-amber-300' : 'border-pink-400/50 text-pink-200'}`;

  // Featured League Pactspirits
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
  const featuredEpic = getFeaturedEpic(feat.id);
  const fOwned = state.petsOwned?.[feat.id];
  const can1 = (state.currencies.exalted || 0) >= 50, can10Div = (state.currencies.divine || 0) >= 5, can10Ex = (state.currencies.exalted || 0) >= 500;
  document.getElementById('gachaFeaturedShowcase').innerHTML = `
    <div class="flex flex-col sm:flex-row gap-4 items-start">
      <div class="shrink-0 self-center text-center">
        <div class="featured-spirit">
          ${getPetImgHtml(feat.id, 'w-full h-full object-cover object-top', feat.name)}
        </div>
        ${featuredEpic ? `<div class="mt-3 flex items-center gap-2 rounded-lg border border-purple-400/40 bg-purple-950/40 p-1.5 text-left">
          ${getPetImgHtml(featuredEpic.id, 'w-10 h-12 object-cover object-top rounded', featuredEpic.name)}
          <div class="text-[10px] text-purple-200">
            <div class="font-bold text-[11px]">4★ ${featuredEpic.name.split(',')[0]}</div>
            ${FEATURED_EPIC_CHANCE * 100}% of 4★ drops
          </div>
        </div>` : ''}
      </div>
      <div class="flex-1 space-y-2 w-full">
        <div class="flex items-center justify-between flex-wrap gap-1">
          <span class="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-[10px] font-bold text-amber-300 uppercase">★ Featured League Pactspirit</span>
          <span class="text-xs font-mono text-amber-200">${fOwned ? `Owned: C${fOwned.constellation} (${duplicationLabel(feat,fOwned.constellation)})` : `Not Owned (${duplicationLabel(feat,0)} at C0)`}</span>
        </div>
        <div>
          <h3 class="font-arpg text-lg font-bold" style="color:${feat.pal.accent}">${feat.name}</h3>
        </div>
        ${renderPetConstellationTable(feat.id)}
        <div class="flex gap-2 pt-1 flex-wrap">
          <button data-action="pull-gacha" data-count="1" ${can1?'':'disabled'} class="arpg-btn rounded-lg px-3.5 py-2 text-xs font-bold text-rose-200 border-rose-400/60">\uE100 1× Pull (50 \uE113 Exalted)</button>
          <button data-action="pull-gacha" data-count="10" data-currency="exalted" ${can10Ex?'':'disabled'} class="arpg-btn rounded-lg px-3.5 py-2 text-xs font-bold text-orange-200 border-orange-400/70">\uE107 10× Pull (500 \uE113 Exalted)</button>
          <button data-action="pull-gacha" data-count="10" ${can10Div?'':'disabled'} class="arpg-btn rounded-lg px-3.5 py-2 text-xs font-bold text-amber-200 border-amber-400/75">\uE100 10× Pull (5 ✦ Divine)</button>
        </div>
      </div>
    </div>`;

  // Recent summon results
  const resWrap = document.getElementById('gachaResultsWrap');
  const resGrid = document.getElementById('gachaResultsGrid');
  if (runtime.lastGachaResults && runtime.lastGachaResults.length) {
    resWrap.classList.remove('hidden');
    resGrid.innerHTML = runtime.lastGachaResults.map(renderGachaResultCard).join('');
  } else resWrap.classList.add('hidden');

  // Pactspirit Loadouts + 3 League + 3 Standard Slots
  ensurePactspiritLoadouts();
  const link = document.getElementById('toggleLoadoutLink') as HTMLButtonElement;
  const linked = state.linkAtlasPactspirits;
  const locked = isAtlasLocked();
  link.disabled = locked && !linked;
  link.setAttribute('aria-pressed', String(linked));
  link.textContent = linked ? 'Link Atlas Tree: On' : 'Link Atlas Tree: Off';
  link.title = locked ? 'Return to Hideout to link or switch paired loadouts.'
    : 'Copy all Pactspirit names to Atlas and keep names and selected slots linked.';
  const activeIdx = Math.max(0, Math.min(PACTSPIRIT_LOADOUT_COUNT - 1, Math.floor(Number(state.activePactspiritLoadout) || 0)));
  const name = document.getElementById('pactspiritLoadoutName') as HTMLInputElement;
  name.disabled = linked && locked;
  name.value = state.pactspiritLoadouts[activeIdx].name;
  for (let i = 0; i < PACTSPIRIT_LOADOUT_COUNT; i++) {
    const btn = document.getElementById(`pactspiritLoadoutBtn-${i}`) as HTMLButtonElement | null;
    if (!btn) continue;
    const lo = state.pactspiritLoadouts[i];
    const ids = [...(lo?.league || []), ...(lo?.standard || [])].filter(Boolean) as string[];
    const baseName = lo?.name || `Loadout ${i + 1}`;
    btn.textContent = `${baseName} (${ids.length}/6)`;
    btn.title = baseName + ' - ' + (ids.length ? ids.map(pid => PACTSPIRITS[pid]?.name || pid).join(', ') : 'Empty');
    btn.disabled = linked && locked;
    if (btn.disabled) btn.title = link.title;
    const selected = activeIdx === i;
    btn.className = `arpg-btn rounded px-2.5 py-1 text-xs font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed ${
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
    const subTag = hasDupProc ? `C${cRank} • ${duplicationLabel(pet,cRank)}` : `C${cRank} • Always Active`;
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
    `Base Stats Always Active (Standard & League): +${Math.round(pb.iiq)}% IIQ • +${Math.round(pb.iir)}% IIR • +${Math.round((pb.uniqueChance||0)*100)}% Unique • +${Math.round((pb.currencyMult||0)*100)}% Currency • +${Math.round((pb.breachDensity||0)*100)}% Breach / +${Math.round((pb.abyssDensity||0)*100)}% Abyss / +${Math.round((pb.ritualTribute||0)*100)}% Ritual / +${Math.round((pb.expeditionArtifacts||0)*100)}% Expedition / +${Math.round((pb.afterlightDensity||0)*100)}% Afterlight / +${Math.round((pb.outlawIiq||0)*100)}% Outlaw / Overrealm +${pb.overrealmIiq}% IIQ, +${pb.overrealmIir}% IIR`;

  renderPetRoster();
}

export function sortedPets(query: string, sort: string) {
  const search = query.trim().toLowerCase();
  return Object.values(PACTSPIRITS).filter(pet =>
    [pet.name, pet.title, pet.category, pet.rarity, pet.desc].join(' ').toLowerCase().includes(search)
  ).sort((a, b) => {
    const category = Number(a.category === 'standard') - Number(b.category === 'standard');
    const rarity = Number(a.rarity === 'epic') - Number(b.rarity === 'epic');
    return (sort === 'rarity' ? rarity || category : category || rarity) || a.name.localeCompare(b.name);
  });
}

export function renderPetRoster() {
  const allPets = sortedPets(
    (document.getElementById('petSearch') as HTMLInputElement).value,
    (document.getElementById('petSort') as HTMLSelectElement).value
  );
  if (!allPets.length) {
    document.getElementById('petRosterGrid').textContent = 'No matching Pactspirits.';
    return;
  }
  document.getElementById('petRosterGrid').innerHTML = allPets.map(pet => {
    const owned = state.petsOwned?.[pet.id];
    const eq = (state.equippedLeaguePets||[]).includes(pet.id) || (state.equippedStandardPets||[]).includes(pet.id);
    const cRank = owned ? owned.constellation : 0;
    const hasDupProc = pet.category === 'league' && pet.rarity === 'legendary';
    const statusTag = hasDupProc ? `Base Always Active • ${duplicationLabel(pet,cRank)}` : 'Always Active (No Popup)';
    const nextRank = cRank < 6 ? cRank + 1 : 6;
    const curLine = formatPetModsAtRank(pet, cRank);
    const nextDup = hasDupProc ? `${duplicationLabel(pet,nextRank)}` : 'Always Active';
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

function petResultLabel(r) {
  if (r.status === 'new') return 'New Pactspirit';
  if (r.status === 'max_refund') return 'C6 · +2 Exalted';
  return `Constellation C${r.constellation}`;
}

export function renderGachaResultCard(r) {
  let art: string, label: string, name: string, detail = '';
  if (r.kind === 'pet') {
    const pet = PACTSPIRITS[r.petId];
    art = getPetImgHtml(r.petId, 'summon-portrait', pet.name);
    name = pet.name;
    label = petResultLabel(r);
    const pool = r.rarity === 'epic'
      ? (r.wonFeatured ? '4★ Featured' : '4★ Epic')
      : (r.is5050Loss ? '5★ Standard · 50/50' : '5★ Featured');
    detail = r.isFakeout ? `Fakeout · ${pool}` : pool;
  } else {
    const currency = CURRENCIES[r.curId];
    art = ['gold', 'transmute', 'alchemy', 'chaos', 'exalted', 'divine', 'vaal', 'regal'].includes(currency.id)
      ? `<span aria-hidden="true" class="currency-icon coin-${currency.id}"></span>`
      : `<span aria-hidden="true" style="color:${currency.color}">${currency.icon}</span>`;
    name = currency.name;
    label = `×${r.amt}`;
  }
  return `<article class="summon-card summon-${r.rarity}">
    <div class="summon-art">${art}</div>
    <div class="summon-label">${label}</div>
    <strong>${name}</strong>
    ${detail ? `<small>${detail}</small>` : ''}
  </article>`;
}

function renderLegendary(r) {
  const pet = PACTSPIRITS[r.petId];
  const [name, epithet] = pet.name.split(', ');
  return `<article class="summon-hero" style="--spirit:${pet.pal.accent}" hidden>
    <div class="summon-figure">
      <div class="summon-halo"></div>
      <img src="${getPetPortraitUrl(pet.id)}" data-pet-fallback="${pet.id}" alt="" />
    </div>
    <div class="summon-copy">
      <div class="summon-kicker">${r.is5050Loss ? '50/50 Standard' : 'Featured'} · Legendary</div>
      <h2 class="font-arpg">${name}</h2>
      <div class="summon-epithet font-arpg">${epithet}</div>
      <div class="summon-stars" aria-label="Five stars">${'<span>★</span>'.repeat(5)}</div>
      <div class="summon-rank">${petResultLabel(r)} <div>${renderConstellationPips(r.constellation)}</div></div>
      <p>${pet.desc}</p>
    </div>
  </article>`;
}
