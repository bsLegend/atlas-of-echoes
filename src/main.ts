import './styles/main.css';
import './styles/astral.css';

import { enterHideout } from './engine/mapGen';

import { update } from './engine/update';

import { resizeCanvas } from './render/canvas';

import { Engine3D } from './render/engine3d';

import { render } from './render/renderer';

import { applyPrefs, createNewSave, loadGame, loadPrefs, saveCurrentSlot } from './state/save';

import { runtime, setState, state } from './state/store';

import { showLootBanner } from './ui/hud';
import { on } from './events';

import { pullActive } from './ui/pullAnimation';

import { needsFirstCharacter, startCharacterCreation } from './ui/modals/classModal';
import { closeModal } from './ui/modals/modalManager';

import { rollShopStock } from './ui/modals/vendorModal';

import { initDelegation } from './ui/delegation';

import { initInput } from './ui/input';

import { initTreeInput } from './ui/modals/treeModal';

import { initAtlasInput } from './ui/modals/atlasModal';

import { initCodexInput } from './ui/modals/codexModal';



export let lastTime = performance.now(), fpsFrames = 0, fpsTimer = 0;

export function gameLoop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (pullActive) {
    requestAnimationFrame(gameLoop);
    return;
  }
  runtime.animTime += dt;
  fpsFrames++; fpsTimer += dt;
  if (fpsTimer >= 0.5) {
    document.getElementById('perfCounter').innerHTML = `<span class="text-emerald-400">${Math.round(fpsFrames/fpsTimer)} FPS</span><span>${runtime.enemies.length} Mobs</span>`;
    fpsFrames = 0; fpsTimer = 0;
  }
  if (!runtime.modalOpen) update(dt);
  render();
  requestAnimationFrame(gameLoop);
}


function showCharacter() {
  closeModal();
  document.getElementById('minimapBox').classList.remove('hidden');
  if (!state.shopStock?.length) rollShopStock(false);
  enterHideout();
  if (needsFirstCharacter()) startCharacterCreation(0);
}

export function boot() {
  initDelegation();
  initInput();
  initTreeInput();
  initAtlasInput();
  initCodexInput();
  Engine3D.init();
  resizeCanvas();
  applyPrefs(loadPrefs());
  on<string>('save-message', message => showLootBanner(message, 'text-red-300'));
  on('character-loaded', showCharacter);
  window.addEventListener('pagehide', saveCurrentSlot);
  setState(loadGame() ?? createNewSave('berserker'));
  runtime.autoCast = { ...state.autoCast };
  showCharacter();
  requestAnimationFrame(gameLoop);
}

if (document.readyState !== 'loading') {
  boot();
} else {
  window.addEventListener('DOMContentLoaded', boot);
}
