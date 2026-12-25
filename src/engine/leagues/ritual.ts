import { areaItemLevel } from '../campaign/area';
import { SUPPORT_GEMS, pickRitualSupport } from '../../data/supports';
import type { RitualOffer } from '../../types';

import { balanceBonusOrb, CURRENCIES } from '../../data/currencies';

import { enterAbyssalDepths, exitAbyssalDepths, openAbyssalChamberChest } from './abyss';

import { activateAfterlightVigil, openAfterlightReliquary } from './afterlight';

import { openRealmChest } from './bossRealms';

import { activateExpedition, openExpeditionChest } from './expedition';

import { activateLegionMonolith } from './legion';

import { tryInteractOutlawNearby } from './outlaw';

import { contrabandOffers, interactDeepEcho } from './deepEchoNodes';
import { getLeagueBonuses } from './shared';

import { enterHideout } from '../mapGen';

import { startLeagueEncounter, type LeagueProc } from '../pactspirits';

import { audio } from '../../render/audio';

import { makeItem, normalizeItem } from '../../state/items';

import { runtime, state } from '../../state/store';

import { recordLeagueRun } from '../../state/tracker';

import { showLootBanner } from '../../ui/hud';



export function activateRitualAltar(rt) {
  if (!rt || rt.state !== 'ready') return false;
  return startLeagueEncounter('ritual', rt, proc => startRitual(rt, proc));
}

function startRitual(rt, proc: LeagueProc) {
  rt.state = 'active';
  rt.wave = 1;
  rt.waveCd = 0.2;
  recordLeagueRun('ritual', 'started');
  rt.blessedPets = proc.pets;
  rt.dropMult = proc.mult;
  if (!Array.isArray(runtime.ritual.blessedPets)) runtime.ritual.blessedPets = [];
  rt.blessedPets.forEach(pid => { if (!runtime.ritual.blessedPets.includes(pid)) runtime.ritual.blessedPets.push(pid); });
  const baseLb = getLeagueBonuses();
  runtime.ritual.freeRerolls = Math.max(runtime.ritual.freeRerolls || 0, baseLb.ritualFreeRerolls || 0);
  runtime.ritual.activeAltarId = rt.id;
  audio.playRitualBell();
  showLootBanner('\uE106 BLOOD RITUAL BEGUN! Survive 3 Waves!', 'text-rose-300');
}

export function tryActivateRitualNearby() {
  if (runtime.deepEcho) return interactDeepEcho();
  if (tryInteractOutlawNearby()) return true;
  if (runtime.mode !== 'map') return false;
  const p = runtime.player;
  if (runtime.inAbyssDepths && runtime.depthsState) {
    const portals = [runtime.depthsState.exitPortal, runtime.depthsState.entrancePortal].filter(Boolean);
    if (portals.some(pt => Math.hypot(pt.x - p.x, pt.y - p.y) < 130)) {
      return exitAbyssalDepths();
    }
    return false;
  }
  if (runtime.bossRealm) {
    const ch = runtime.props.find(pr => pr.type === 'realm_chest' && !pr.opened && Math.hypot(pr.x - p.x, pr.y - p.y) < 120);
    if (ch) return openRealmChest(ch);
    const portals = [runtime.bossRealm.exitPortal, runtime.bossRealm.entrancePortal].filter(Boolean);
    if (portals.some(pt => Math.hypot(pt.x - p.x, pt.y - p.y) < 130)) {
      enterHideout();
      return true;
    }
    return false;
  }
  const abPortal = runtime.leagues?.abysses?.find(a => a.depthsPortal && !a.depthsPortal.entered && !a.depthsPortal.locked && Math.hypot(a.depthsPortal.x - p.x, a.depthsPortal.y - p.y) < 125);
  if (abPortal) return enterAbyssalDepths(abPortal);
  if (runtime.inAbyssDepths) {
    const abCh = runtime.props.find(pr => pr.type === 'abyss_chest' && !pr.opened && Math.hypot(pr.x - p.x, pr.y - p.y) < 120);
    if (abCh) return openAbyssalChamberChest(abCh);
  }
  const lgDormant = (runtime.leagues?.legions || []).find(l => l.state === 'dormant' && Math.hypot(l.x - p.x, l.y - p.y) < 120);
  if (lgDormant) return activateLegionMonolith(lgDormant);
  const exDormant = (runtime.leagues?.expeditions || []).find(ex => ex.state === 'dormant' && Math.hypot(ex.x - p.x, ex.y - p.y) < 130);
  if (exDormant) return activateExpedition(exDormant);
  for (const ex of (runtime.leagues?.expeditions || [])) {
    const ch = (ex.chests || []).find(c => c.unearthed && !c.opened && Math.hypot(c.x - p.x, c.y - p.y) < 120);
    if (ch) return openExpeditionChest(ex, ch);
  }
  const alDormant = (runtime.leagues?.afterlights || []).find(al => al.state === 'dormant' && Math.hypot(al.x - p.x, al.y - p.y) < 130);
  if (alDormant) return activateAfterlightVigil(alDormant);
  for (const al of (runtime.leagues?.afterlights || [])) {
    if (al.reliquary && !al.reliquary.opened && Math.hypot(al.reliquary.x - p.x, al.reliquary.y - p.y) < 120) {
      return openAfterlightReliquary(al);
    }
  }
  if (runtime.ritual.activeAltarId) return false;
  const rt = runtime.leagues.rituals.find(r => r.state === 'ready' && Math.hypot(r.x - p.x, r.y - p.y) < 110);
  return activateRitualAltar(rt);
}

export function sanitizeDeferredRituals(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set(), out = [];
  list.forEach(d => {
    if (!d || typeof d !== 'object') return;
    if (d.kind === 'gem') {
      if (typeof d.gemId!=='string' || !Object.hasOwn(SUPPORT_GEMS,d.gemId)) return;
    } else if (d.kind === 'currency') {
      if (!CURRENCIES[d.curId]) return;
    } else if (d.kind === 'item') {
      if (!d.item || typeof d.item !== 'object') return;
      if (typeof normalizeItem === 'function') normalizeItem(d.item);
    } else return;
    const defId = d.defId || (d.item?.uid ? `def_${d.item.uid}` : `def_${Date.now()}_${out.length}`);
    const key = d.kind === 'item' && d.item?.uid ? `uid:${d.item.uid}` : `id:${defId}`;
    if (seen.has(key)) return;
    seen.add(key);
    const cost = Math.max(80, Math.round(Number(d.cost) || 500));
    const entry = d.kind === 'gem' ? { defId, kind:'gem', gemId:d.gemId, cost, deferCount:Math.max(1,Number(d.deferCount)||1) }
      : d.kind === 'currency'
      ? { defId, kind:'currency', curId:d.curId, amt:Math.max(1, Math.round(Number(d.amt)||1)), cost, deferCount:Math.max(1, Number(d.deferCount)||1) }
      : { defId, kind:'item', item:JSON.parse(JSON.stringify(d.item)), cost, deferCount:Math.max(1, Number(d.deferCount)||1) };
    out.push(entry);
  });
  return out.slice(0, 4);
}

export function rollRitualOfferings() {
  const lb = getLeagueBonuses(runtime.ritual?.blessedPets || []);
  const count = 6 + (lb.ritualSlots || 0);
  const disc = Math.max(0.45, 1 - (lb.ritualDiscount || 0));
  const highBoost = (lb.ritualHighTier ? 0.8 : 0) + (lb.ritualApex ? 1.0 : 0) + (lb.ritualUniqueBoost || 0);
  state.deferredRituals = sanitizeDeferredRituals(state.deferredRituals);
  const offers:RitualOffer[] = [];
  const gemChance = 0.025 + highBoost * 0.02;
  if (state.deferredRituals.length) {
    state.deferredRituals.forEach(def => {
      const nextCost = Math.max(80, Math.round((Number(def.cost) || 500) * 0.9));
      const cloneItem = def.kind === 'item' && def.item ? normalizeItem(JSON.parse(JSON.stringify(def.item))) : null;
      offers.push(def.kind === 'gem' ? {...def,cost:nextCost,isDeferred:true} : def.kind === 'currency'
        ? { defId:def.defId, kind:'currency', curId:def.curId, amt:def.amt, cost:nextCost, deferCount:def.deferCount||1, isDeferred:true }
        : { defId:def.defId, kind:'item', item:cloneItem, cost:nextCost, deferCount:def.deferCount||1, isDeferred:true });
    });
  }
  while (offers.length < count) {
    const r = Math.random();
    if (r < gemChance) {
      const picked = pickRitualSupport();
      offers.push({kind:'gem',gemId:picked.id,cost:Math.round(picked.baseTribute*disc)});
    } else if (r < gemChance + 0.04 + highBoost * 0.025) {
      const item = makeItem(null, 'unique', areaItemLevel() + 1, highBoost);
      const baseCost = item.utier === 0 ? 4800 : item.utier === 1 ? 2900 : 1550;
      offers.push({ kind:'item', item, cost: Math.round(baseCost * disc) });
    } else if (r < 0.50) {
      const hr = Math.random();
      let curId = ['transmute','alchemy','scouring','chaos','chaos','energy_core'][Math.floor(Math.random() * 6)];
      const rareCut = lb.ritualHighTier ? 0.085 : 0.035;
      const divineChance = rareCut * 0.93;
      if (hr < divineChance) curId = 'divine';
      else if (hr < rareCut) curId = 'energy_core';
      else if (hr < rareCut + divineChance) curId = 'annulment';
      else if (hr < (lb.ritualHighTier ? 0.22 : 0.11)) curId = Math.random() < 0.90 ? 'exalted' : 'energy_core';
      curId = balanceBonusOrb(curId);
      const cur = CURRENCIES[curId];
      const baseCost = cur.tier >= 5 ? 3900 : curId === 'exalted' ? 1850 : cur.tier >= 3 ? 620 : 340;
      offers.push({ kind:'currency', curId, amt:1, cost: Math.round(baseCost * disc) });
    } else {
      const item = makeItem(null, 'rare', areaItemLevel() + 2, 0, { allowFractured: true });
      offers.push({ kind:'item', item, cost: Math.round(540 * disc) });
    }
  }
  runtime.ritual.offerings = [...offers, ...contrabandOffers()];
}
