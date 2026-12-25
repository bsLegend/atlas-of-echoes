import { current as arcana, interactArcana } from '../engine/leagues/arcana';
import { initIdleCam } from './idleCam';
import { captureBinding } from './modals/controlsModal';
import { renderFilterList } from './modals/lootFilterModal';
import { initHideoutEditor } from './modals/hideoutModal';
import { skipWarp } from './modals/deepEchoModal';
import { interactDeepEcho } from '../engine/leagues/deepEchoNodes';
import { interactDelirium, exitSimulacrum, startWave } from '../engine/leagues/delirium';
import { lootLabels } from '../render/lootLabels';
import { gameplayActions, skillKeyLabel } from '../data/controls';
import { EQUIP_SLOTS } from '../data/uniques';

import { castSkill } from '../engine/combat';

import { enterAbyssalDepths, exitAbyssalDepths, openAbyssTrove, openAbyssalChamberChest } from '../engine/leagues/abyss';

import { activateOutlawConvoy, exitCentralVault, openOutlawChest, openVaultChamberChest } from '../engine/leagues/outlaw';

import { activateAfterlightVigil, openAfterlightReliquary } from '../engine/leagues/afterlight';

import { openRealmChest } from '../engine/leagues/bossRealms';

import { activateExpedition, openExpeditionChest } from '../engine/leagues/expedition';

import { activateLegionMonolith, openLegionHoard } from '../engine/leagues/legion';
import { exitMirage, interactMirage } from '../engine/leagues/mirage';
import { exitOverrealm, interactOverrealm } from '../engine/leagues/overrealm';

import { activateRitualAltar, tryActivateRitualNearby } from '../engine/leagues/ritual';

import { passesLootFilter } from '../engine/loot';

import { claimShrine, openStrongbox, tryInteractMapEventNearby } from '../engine/mapEvents';

import { enterHideout } from '../engine/mapGen';

import { collectDrop, pickUpNearest } from '../engine/pickup';

import { applyEffects } from '../render/stageAudio';
import { audio } from '../render/audio';

import { adjustCameraZoom, canvas, resizeCanvas, screenToWorld, worldToScreen } from '../render/canvas';

import { adjustMinimapZoom, panTabMap, resetTabMapOffset } from '../render/minimap';

import { saveGame, savePrefs, setDockScale, setMinimapOpacity } from '../state/save';

import { clearGameplayInput, runtime, state } from '../state/store';

import { showLootBanner, toggleHudDrawer, triggerDivineAlert, updateHUD, useFlask } from './hud';

import { closeCraftBench, getCraftTargetItem } from './modals/crafting';

import { closeRingEquipPicker, isRingEquipPickerOpen } from './modals/invModal';
import { inOpenMap } from '../engine/openMap';
import { exitGates, inReach } from '../engine/portals';
import { openRewardChest } from '../engine/campaign/encounter';
import { closeConfirmPopup, isConfirmPopupOpen } from './modals/confirmPopup';

import { closeModal, openModal } from './modals/modalManager';

import { closeOutlawSequenceIndex, isOutlawSequenceIndexOpen } from './modals/outlawModal';

import { changeSkillKey, closeGemSelectMenu, closeSupportPicker, isGemSelectMenuOpen, isSupportPickerOpen } from './modals/skillsModal';



export let testDropIdx = 0;

let leaveUntil = 0;
function usePortal() {
  const arena = arcana()?.arena;
  if (arena && arena.phase !== 'finished') return;
  if (runtime.inSimulacrum) exitSimulacrum();
  else if (runtime.mirage) exitMirage();
  else if (runtime.overrealm) exitOverrealm();
  else if (runtime.inAbyssDepths) exitAbyssalDepths();
  else if (runtime.inOutlawVault) exitCentralVault();
  else {
    const { campaign } = runtime, cleared = !!campaign?.cleared;
    // The last gate needs a moment to open.
    if (cleared && !runtime.portalPos) return;
    // Without a portal to come back through, leaving takes a second press.
    if (inOpenMap() && !runtime.openMap.portals && performance.now() > leaveUntil) {
      leaveUntil = performance.now() + 4000;
      return showLootBanner('Last portal · Leaving closes this map. Press [T] again to leave.', 'text-rose-300');
    }
    leaveUntil = 0;
    enterHideout();
    if (cleared) openModal('campaign');
  }
}

/** Clicks on a gate within reach step through it. Its arch stands well above the point it is anchored to. */
function clickGate(e: MouseEvent) {
  const hit = (gate: { x: number; y: number }) => {
    if (!inReach(gate)) return false;
    const middle = worldToScreen(gate.x, gate.y, 59), wide = Math.abs(worldToScreen(gate.x + 50, gate.y, 59).x - middle.x);
    return Math.hypot((e.clientX - middle.x) / wide, (e.clientY - middle.y) / (1.4 * wide)) < 1;
  };
  // A click aimed at a monster in front of the gate stays an attack.
  if (runtime.mode !== 'map' || runtime.enemies.some(foe => !foe.dead && Math.hypot(foe.x - runtime.player.x, foe.y - runtime.player.y) < 420)) return false;
  const depths = !runtime.inAbyssDepths && runtime.leagues?.abysses?.find(a => a.depthsPortal && !a.depthsPortal.entered && !a.depthsPortal.locked && hit(a.depthsPortal));
  if (depths) enterAbyssalDepths(depths);
  else if (exitGates().some(hit)) usePortal();
  else return false;
  return true;
}

export function initInput() {
  initHideoutEditor();
  initIdleCam();
  window.addEventListener('keydown', () => { audio.init(); applyEffects(); }, { once:true, capture:true });
  // Start audio on the first menu interaction, before the first combat sound.
  window.addEventListener('pointerdown', () => { audio.init(); applyEffects(); }, { once:true, capture:true });
  window.addEventListener('resize', () => {
    resizeCanvas();
    setDockScale();
  });
  const scaleSlider = document.getElementById('dockScale') as HTMLInputElement;
  document.getElementById('filterSearch').addEventListener('input', renderFilterList);
  scaleSlider.addEventListener('input', () => setDockScale(scaleSlider.valueAsNumber));
  scaleSlider.addEventListener('change', savePrefs);
  const minimapOpacitySlider = document.getElementById('minimapOpacity') as HTMLInputElement;
  minimapOpacitySlider.addEventListener('input', () => setMinimapOpacity(minimapOpacitySlider.valueAsNumber));
  minimapOpacitySlider.addEventListener('change', savePrefs);
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('wheel', e => {
    if (runtime.modalOpen) return;
    e.preventDefault();
    adjustCameraZoom(e.deltaY);
  }, { passive: false });
  canvas.addEventListener('mousemove', e => { runtime.mouse.x = e.clientX; runtime.mouse.y = e.clientY; });
  canvas.addEventListener('mousedown', e => {
    if (runtime.modalOpen) return;
    audio.init();
    runtime.mouse.x = e.clientX; runtime.mouse.y = e.clientY;
    const mw = typeof screenToWorld === 'function' ? screenToWorld(e.clientX, e.clientY) : { x: e.clientX + runtime.cam.x, y: e.clientY + runtime.cam.y };
    runtime.mouse.wx = mw.x; runtime.mouse.wy = mw.y;
    if (e.button === 2) { runtime.mouse.right = true; return; }
    if (e.button === 0) {
      if (runtime.mode === 'hideout') {
        for (const pr of runtime.props) {
          if (!pr.label || pr.type === 'dummy') continue;
          // The upper half of a tall station projects beyond its footprint.
          const center = worldToScreen(pr.x, pr.y, 43);
          const edge = worldToScreen(pr.x + 38, pr.y, 43);
          if (Math.hypot(pr.x-mw.x, pr.y-mw.y) < 52 ||
              Math.hypot(center.x-e.clientX, center.y-e.clientY) < edge.x-center.x) {
            if (pr.type === 'map_device') { openModal('map'); return; }
            if (pr.type === 'navali') { openModal('navali'); return; }
            if (pr.type === 'vendor') { openModal('vendor'); return; }
            if (pr.type === 'stash') { openModal('stash'); return; }
            if (pr.type === 'expedition_camp') { openModal('expedition'); return; }
            if (pr.type === 'realm_altar') { openModal('realms'); return; }
            if (pr.type === 'outlaw_fixer') { openModal('outlaw'); return; }
            if (pr.type === 'well_of_souls') {
              if (!getCraftTargetItem()) {
                const rareEq = EQUIP_SLOTS.find(s => state.equipped[s]?.rarity === 'rare');
                if (rareEq) runtime.craftTarget = { loc:'eq', key:rareEq };
                else {
                  const rareInv = (state.inventory || []).findIndex(it => it?.rarity === 'rare');
                  if (rareInv >= 0) runtime.craftTarget = { loc:'inv', key:rareInv };
                }
              }
              runtime.craftOpen = !!getCraftTargetItem();
              openModal('inv');
              return;
            }
          }
        }
      }
      const court=arcana()?.arena;
      const trial=!court && arcana()?.trials.find(t=>t.time<0 && Math.hypot(t.x-runtime.player.x,t.y-runtime.player.y)<125);
      const targets=court ? (court.phase==='reward'?court.rewards:[court]) : trial?[trial]:[];
      for (const target of targets) {
        const at=worldToScreen(target.x,target.y,court?25:77);
        if (Math.abs(at.x-e.clientX)<45 && Math.abs(at.y-e.clientY)<65 && interactArcana(true,target)) return;
      }
      if (interactDelirium(runtime.mouse.wx,runtime.mouse.wy) || interactDeepEcho(mw)) return;
      if (runtime.mode === 'map' && runtime.inAbyssDepths) {
        for (const pr of runtime.props) {
          if (pr.type === 'abyss_chest' && !pr.opened && Math.hypot(pr.x-runtime.mouse.wx, pr.y-runtime.mouse.wy) < 52 && Math.hypot(pr.x-runtime.player.x, pr.y-runtime.player.y) < 120) {
            openAbyssalChamberChest(pr); return;
          }
        }
      }
      if (runtime.mode === 'map' && runtime.bossRealm) {
        for (const pr of runtime.props) {
          if (pr.type === 'realm_chest' && !pr.opened && Math.hypot(pr.x-runtime.mouse.wx, pr.y-runtime.mouse.wy) < 52 && Math.hypot(pr.x-runtime.player.x, pr.y-runtime.player.y) < 120) {
            openRealmChest(pr); return;
          }
        }
      }
      if (runtime.mode === 'map' && runtime.inOutlawVault) {
        for (const pr of runtime.props) {
          if (pr.type === 'vault_chest' && !pr.opened && Math.hypot(pr.x-runtime.mouse.wx, pr.y-runtime.mouse.wy) < 52 && Math.hypot(pr.x-runtime.player.x, pr.y-runtime.player.y) < 120) {
            openVaultChamberChest(pr); return;
          }
        }
      }
      if (runtime.mode === 'map' && runtime.leagues && !runtime.deepEcho) {
        if (interactMirage(mw) || interactOverrealm(mw)) return;
        for (const rt of runtime.leagues.rituals) {
          if (Math.hypot(rt.x-runtime.mouse.wx, rt.y-runtime.mouse.wy) < 52 && Math.hypot(rt.x-runtime.player.x, rt.y-runtime.player.y) < 130) {
            if (rt.state === 'ready') { activateRitualAltar(rt); return; }
            if (rt.state === 'done') { openModal('ritual'); return; }
          }
        }
        for (const ab of runtime.leagues.abysses) {
          if (ab.trove && !ab.trove.opened && Math.hypot(ab.trove.x-runtime.mouse.wx, ab.trove.y-runtime.mouse.wy) < 46 && Math.hypot(ab.trove.x-runtime.player.x, ab.trove.y-runtime.player.y) < 120) {
            openAbyssTrove(ab); return;
          }
        }
        for (const lg of (runtime.leagues.legions || [])) {
          if (lg.state === 'dormant' && Math.hypot(lg.x-runtime.mouse.wx, lg.y-runtime.mouse.wy) < 54 && Math.hypot(lg.x-runtime.player.x, lg.y-runtime.player.y) < 130) {
            activateLegionMonolith(lg); return;
          }
          for (const h of (lg.hoards || [])) {
            if (!h.opened && Math.hypot(h.x-runtime.mouse.wx, h.y-runtime.mouse.wy) < 46 && Math.hypot(h.x-runtime.player.x, h.y-runtime.player.y) < 120) {
              openLegionHoard(lg, h); return;
            }
          }
        }
        for (const ex of (runtime.leagues.expeditions || [])) {
          if (ex.state === 'dormant' && Math.hypot(ex.x-runtime.mouse.wx, ex.y-runtime.mouse.wy) < 56 && Math.hypot(ex.x-runtime.player.x, ex.y-runtime.player.y) < 150) {
            activateExpedition(ex); return;
          }
          for (const ch of (ex.chests || [])) {
            if (ch.unearthed && !ch.opened && Math.hypot(ch.x-runtime.mouse.wx, ch.y-runtime.mouse.wy) < 48 && Math.hypot(ch.x-runtime.player.x, ch.y-runtime.player.y) < 130) {
              openExpeditionChest(ex, ch); return;
            }
          }
        }
        for (const al of (runtime.leagues.afterlights || [])) {
          if (al.state === 'dormant' && Math.hypot(al.x-runtime.mouse.wx, al.y-runtime.mouse.wy) < 56 && Math.hypot(al.x-runtime.player.x, al.y-runtime.player.y) < 150) {
            activateAfterlightVigil(al); return;
          }
          if (al.reliquary && !al.reliquary.opened && Math.hypot(al.reliquary.x-runtime.mouse.wx, al.reliquary.y-runtime.mouse.wy) < 52 && Math.hypot(al.reliquary.x-runtime.player.x, al.reliquary.y-runtime.player.y) < 135) {
            openAfterlightReliquary(al); return;
          }
        }
        for (const cv of (runtime.leagues.outlaws || [])) {
          if (cv.state === 'dormant' && Math.hypot(cv.x-runtime.mouse.wx, cv.y-runtime.mouse.wy) < 56 && Math.hypot(cv.x-runtime.player.x, cv.y-runtime.player.y) < 150) {
            activateOutlawConvoy(cv); return;
          }
          for (const ch of (cv.chests || [])) {
            if (!ch.opened && Math.hypot(ch.x-runtime.mouse.wx, ch.y-runtime.mouse.wy) < 50 && Math.hypot(ch.x-runtime.player.x, ch.y-runtime.player.y) < 135) {
              openOutlawChest(cv, ch); return;
            }
          }
        }
      }
      if (runtime.mode === 'map') {
        for (const sh of (runtime.shrines || [])) {
          if (!sh.claimed && Math.hypot(sh.x - runtime.mouse.wx, sh.y - runtime.mouse.wy) < 54 && Math.hypot(sh.x - runtime.player.x, sh.y - runtime.player.y) <= 115) {
            claimShrine(sh); return;
          }
        }
        for (const box of (runtime.strongboxes || [])) {
          if (box.state === 'closed' && Math.hypot(box.x - runtime.mouse.wx, box.y - runtime.mouse.wy) < 52 && Math.hypot(box.x - runtime.player.x, box.y - runtime.player.y) <= 115) {
            openStrongbox(box); return;
          }
        }
      }
      const clickedLabel = lootLabels.hit(e.clientX, e.clientY);
      for (let i=runtime.groundLoot.length-1; i>=0; i--) {
        const l = runtime.groundLoot[i];
        if (!passesLootFilter(l)) continue;
        const sp = typeof worldToScreen === 'function' ? worldToScreen(l.x, l.y, 12) : null;
        const screenHit = sp && Math.hypot(sp.x - e.clientX, sp.y - e.clientY) < 42;
        if (clickedLabel ? clickedLabel === l : screenHit || Math.hypot(l.x-runtime.mouse.wx, l.y-runtime.mouse.wy) < 36) {
          const error = collectDrop(l);
          if (!error) return;
          // With a full backpack the click still moves the player.
          if (l.kind === 'item') continue;
          showLootBanner(error, 'text-rose-400');
          return;
        }
      }
      if (openRewardChest(mw) || clickGate(e)) return;
      runtime.mouse.left = true;
    }
  });
  window.addEventListener('mouseup', e => { if (e.button===0) runtime.mouse.left=false; if (e.button===2) runtime.mouse.right=false; }, true);
  const binding = document.getElementById('bindSkillKey');
  binding.addEventListener('focus', () => { binding.textContent = 'Press any key'; });
  binding.addEventListener('blur', () => {
    binding.textContent = 'Rebind ' + skillKeyLabel(state.skillKeys[runtime.inspectSkillSlot || 0]);
  });
  window.addEventListener('keydown', e => {
    if (!e.code) return;
    const keys = state.controls;
    if (runtime.modalOpen === 'controls' && captureBinding(e)) return;
    if (runtime.modalOpen === 'hideout') {
      if (e.code === keys.close) { e.preventDefault(); closeModal(); }
      return;
    }
    const moves = document.getElementById('arcMovePicker') as HTMLDialogElement;
    if (moves?.open) {
      if (e.code === 'Escape' || e.code === keys.close) {
        e.preventDefault();
        if (!e.repeat) moves.close();
      }
      return;
    }
    const modifierIndex = document.getElementById('modifierIndex') as HTMLDialogElement;
    if (modifierIndex?.open) {
      if (e.code === 'Escape' || e.code === keys.close) e.preventDefault();
      if (!e.repeat && e.code === keys.close) modifierIndex.close();
      return;
    }
    if (runtime.modalOpen === 'skills' && document.activeElement === binding) {
      e.preventDefault();
      if (!e.repeat) changeSkillKey(e.code);
      return;
    }
    if (document.activeElement?.matches('input, textarea, select, [contenteditable=true]')) {
      if (e.code === keys.rename && document.activeElement.id.endsWith('LoadoutName')) {
        e.preventDefault();
        (document.activeElement as HTMLInputElement).blur();
      }
      if (e.code === keys.close && e.key.length > 1 && !['Shift','Control','Alt','Meta','Backspace','Delete'].includes(e.key)) {
        if (isConfirmPopupOpen()) closeConfirmPopup();
        else if (isSupportPickerOpen()) closeSupportPicker();
        else if (isOutlawSequenceIndexOpen()) closeOutlawSequenceIndex();
        else closeModal();
      }
      return;
    }
    // Held keys can keep repeating through a popup or focus loss.
    if (e.repeat && !runtime.keys[e.code]) return;
    audio.init();
    if (skipWarp()) return e.preventDefault();
    if (e.code === keys.close) {
      e.preventDefault();
      if (isConfirmPopupOpen()) { closeConfirmPopup(); return; }
      if (isSupportPickerOpen()) { closeSupportPicker(); return; }
      if (isOutlawSequenceIndexOpen()) { closeOutlawSequenceIndex(); return; }
      if (isGemSelectMenuOpen()) { closeGemSelectMenu(); return; }
      if (isRingEquipPickerOpen()) { closeRingEquipPicker(); return; }
      if (runtime.modalOpen === 'inv' && runtime.craftOpen) { closeCraftBench(); return; }
      toggleHudDrawer(null); closeModal(); return;
    }
    if (runtime.modalOpen === 'controls') return;
    if (e.code === keys.overlay) { e.preventDefault(); runtime.tabMap = !runtime.tabMap; document.getElementById('minimapBox').classList.toggle('hidden', runtime.tabMap); return; }
    if (e.code === keys.stats && runtime.modalOpen === 'stats') { closeModal(); return; }
    if (e.code === keys.realms && runtime.modalOpen === 'realms') { closeModal(); return; }
    if (e.code === keys.codex && runtime.modalOpen === 'codex') { closeModal(); return; }
    if (runtime.modalOpen) return;
    if (!gameplayActions.some(id => keys[id] === e.code) && !state.skillKeys.includes(e.code)) return;
    e.preventDefault();
    runtime.keys[e.code] = true;
    if (e.code === keys.zoomIn || e.code === keys.zoomInAlt) { adjustMinimapZoom(1); return; }
    if (e.code === keys.zoomOut || e.code === keys.zoomOutAlt) { adjustMinimapZoom(-1); return; }
    if (runtime.tabMap) {
      const dx = e.code === keys.panLeft ? -24 : e.code === keys.panRight ? 24 : 0;
      const dy = e.code === keys.panUp ? -24 : e.code === keys.panDown ? 24 : 0;
      if (dx || dy) {
        if (!e.repeat) panTabMap(dx, dy);
        return;
      }
      if ([keys.center, keys.centerAlt, keys.home].includes(e.code)) {
        resetTabMapOffset(); return;
      }
    }
    if (e.code === keys.interact && !e.repeat && runtime.mode === 'map' && tryInteractMapEventNearby()) {
      runtime.keys[e.code] = false;
      return;
    }
    const slot = state.skillKeys.indexOf(e.code);
    if (slot >= 0) {
      e.preventDefault();
      if (!e.repeat && state.hotbar[slot]) castSkill(state.hotbar[slot], runtime.mouse.wx, runtime.mouse.wy);
    }
    else if (e.code === keys.hp) useFlask('hp');
    else if (e.code === keys.mp) useFlask('mp');
    else if (e.code === keys.pickup) { if (!e.repeat) pickUpNearest(); }
    else if (e.code === keys.map) openModal('map');
    else if (e.code === keys.skills) openModal('skills');
    else if (e.code === keys.tree) openModal('tree');
    else if (e.code === keys.atlas) openModal('atlas');
    else if (e.code === keys.gacha) openModal('gacha');
    else if (e.code === keys.inv) openModal('inv');
    else if (e.code === keys.stats) openModal('stats');
    else if (e.code === keys.vendor) openModal('vendor');
    else if (e.code === keys.expedition) openModal('expedition');
    else if (e.code === keys.realms) openModal('realms');
    else if (e.code === keys.outlaw) openModal('outlaw');
    else if (e.code === keys.codex) openModal('codex');
    else if (e.code === keys.ritual && runtime.mode === 'map' && runtime.ritual && (runtime.ritual.completed > 0 || runtime.ritual.tribute > 0)) openModal('ritual');
    else if (e.code === keys.activate) {
      if (!e.repeat && interactArcana()) return;
      if (runtime.inSimulacrum) { if (!e.repeat) startWave(); return; }
      if (e.repeat && runtime.overrealm) return;
      if ((!e.repeat && interactMirage()) || interactOverrealm()) return;
      // Encounters come first, so that [F] beside one never leaves the map. The gate is looked up before they can change the place.
      const gate = !e.repeat && exitGates().some(inReach);
      if (!openRewardChest() && !tryInteractMapEventNearby() && !tryActivateRitualNearby() && gate) usePortal();
    }
    else if (!e.repeat && e.code === keys.portal && runtime.mode === 'map') usePortal();
  });
  window.addEventListener('keyup', e => { runtime.keys[e.code] = false; }, true);
  window.addEventListener('blur', clearGameplayInput);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearGameplayInput();
  });
  document.getElementById('btnFlaskHp').onclick = () => useFlask('hp');
  document.getElementById('btnFlaskMp').onclick = () => useFlask('mp');
  document.getElementById('btnAudio').onclick = () => { audio.muted=!audio.muted; audio.setVolume(audio.volume); document.getElementById('btnAudio').textContent=audio.muted?'\uE12B':'\uE12A'; savePrefs(); };
  document.getElementById('volSlider').oninput = e => { audio.setVolume(parseInt((e.target as HTMLInputElement).value,10)/100); savePrefs(); };
  document.getElementById('btnTabMap').onclick = () => { runtime.tabMap=!runtime.tabMap; document.getElementById('minimapBox').classList.toggle('hidden', runtime.tabMap); };
  document.getElementById('btnPortal').onclick = usePortal;
  document.getElementById('btnMagnet').onclick = () => { state.magnet = state.magnet===false ? true : false; updateHUD(); saveGame(); };
  document.getElementById('btnTestAudio').onclick = () => {
    audio.init();
    const seq: Array<{ tier: number; uniq?: number; rareT5?: boolean; label: string; col: string; flash?: boolean }> = [
      { tier:3, label:'\uE13C Chaos Orb Drop', col:'text-yellow-300' },
      { tier:3, label:'\uE113 Energy Core Drop', col:'text-blue-300' },
      { tier:4, label:'\uE113 Exalted Orb Drop', col:'text-rose-400' },
      { tier:2, uniq:3, label:'\uE100 [T3 UNIQUE] Tabula Rasa', col:'text-stone-300' },
      { tier:3, uniq:2, label:"\uE100 [T2 UNIQUE] Poet's Pen", col:'text-amber-300' },
      { tier:4, rareT5:true, label:'\uE100 [T5 RARE] Astral Blade', col:'text-rose-300' },
      { tier:4, uniq:1, label:'\uE100 [T1 VERY RARE] Cospri\'s Malice', col:'text-orange-400' },
      { tier:5, label:'✦ DIVINE ORB DROP! ✦', col:'text-amber-100', flash:true },
      { tier:5, uniq:0, label:'\uE104 [T0 CHASE UNIQUE] MAGEBLOOD! \uE104', col:'text-yellow-300', flash:true }
    ];
    const s = seq[testDropIdx++ % seq.length];
    if (s.rareT5) audio.playT1Drop();
    else audio.playDrop(s.tier, s.uniq !== undefined ? s.uniq : null);
    if (s.flash) triggerDivineAlert(s.label, s.col); else showLootBanner(s.label, s.col);
  };
}
