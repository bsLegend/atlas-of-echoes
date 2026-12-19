import './styles/main.css';
import './styles/astral.css';

import { enterHideout } from './engine/mapGen';

import { update } from './engine/update';
import { simulation } from './engine/clock';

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



let lastTime: number | undefined, fpsFrames = 0, fpsTimer = 0;

function paused() {
  return !!runtime.modalOpen || pullActive || document.hidden;
}

export function gameLoop(now: number) {
  const elapsedMs = Math.max(0, now - (lastTime ?? now));
  lastTime = now;
  simulation.advance(elapsedMs, update, paused);
  if (pullActive || document.hidden) {
    requestAnimationFrame(gameLoop);
    return;
  }
  runtime.animTime += Math.min(0.05, elapsedMs / 1000);
  fpsFrames++; fpsTimer += elapsedMs / 1000;
  if (fpsTimer >= 0.5) {
    document.getElementById('perfCounter').innerHTML = `<span class="text-emerald-400">${Math.round(fpsFrames/fpsTimer)} FPS</span><span>${runtime.enemies.length} Mobs</span>`;
    fpsFrames = 0; fpsTimer = 0;
  }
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
  document.addEventListener('visibilitychange', () => { lastTime = undefined; });
  setState(loadGame() ?? createNewSave('berserker'));
  showCharacter();
  requestAnimationFrame(gameLoop);
}

if (document.readyState !== 'loading') {
  boot();
} else {
  window.addEventListener('DOMContentLoaded', boot);
}
