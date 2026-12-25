import { refreshKeyHints } from './ui/keyHints';
import './styles/main.css';
import './styles/astral.css';

import { enterHideout } from './engine/mapGen';

import { update } from './engine/update';
import { simulation } from './engine/clock';
import { enableBufferedHits, drainBursts } from './engine/spatial';
import { enableBufferedDrops, drainDrops } from './engine/loot';

import { resizeCanvas } from './render/canvas';

import { Engine3D } from './render/engine3d';

import { render } from './render/renderer';
import { MotionBuffer } from './render/interpolation';

import { applyPrefs, createNewSave, loadGame, loadPrefs, saveCurrentSlot, savePrefs } from './state/save';

import { graphics } from './render/astral/quality';
import { initBlueLight } from './ui/blueLight';
import { runtime, setState, state } from './state/store';

import { resetGemNotices, showGemLevels, showLootBanner } from './ui/hud';
import { on } from './events';

import { queueChaseDrop, resetChaseDrops } from './ui/chaseDrop';
import { idleDue } from './ui/idleCam';
import { updateStageAudio, applyEffects } from './render/stageAudio';
import { initAudioControls } from './ui/audioControls';
import { pullActive } from './ui/pullAnimation';
import { formatPlaytime } from './ui/playtime';

import { needsFirstCharacter, startCharacterCreation } from './ui/modals/classModal';
import { closeModal } from './ui/modals/modalManager';

import { rollShopStock } from './ui/modals/vendorModal';

import { initDelegation } from './ui/delegation';

import { initInput } from './ui/input';

import { initTreeInput } from './ui/modals/treeModal';

import { initAtlasInput } from './ui/modals/atlasModal';

import { initCodexInput } from './ui/modals/codexModal';
import { initTutorials } from './ui/tutorial';
import { initGateNotices } from './ui/gateNotices';



let lastTime: number | undefined, fpsFrames = 0, fpsTimer = 0;
const motion = new MotionBuffer();
let frameDue = 0;
let drawnWidth = 0, drawnHeight = 0;

function tick(dt: number) {
  const enemies = runtime.enemies;
  motion.clear();
  motion.capture(runtime.player as { x: number; y: number });
  motion.capture(runtime.cam);
  // Dormant monsters cannot move on a normal tick. Leave a margin for
  // player movement and include enemies activated by a remote totem.
  for (const e of enemies) {
    const dx = e.x-runtime.player.x, dy = e.y-runtime.player.y;
    if (runtime.totems.length || dx*dx+dy*dy <= 1280*1280) motion.capture(e);
  }
  motion.captureAll(runtime.projectiles);
  motion.captureAll(runtime.enemyProjs);
  motion.captureAll(runtime.particles);
  motion.captureAll(runtime.floaters);
  if (runtime.phantasms) motion.captureAll(runtime.phantasms);
  update(dt);
  if (runtime.enemies !== enemies) motion.clear();
  else motion.finish();
}

function paused() {
  return !!runtime.modalOpen || pullActive || document.hidden;
}

export function gameLoop(now: number) {
  if (graphics.fps) {
    // Allow a millisecond of display jitter, and never bank missed frames.
    if (now < frameDue - 1) { requestAnimationFrame(gameLoop); return; }
    frameDue = Math.max(frameDue + 1000 / graphics.fps, now);
  }
  const frameStart = performance.now();
  const elapsedMs = Math.max(0, now - (lastTime ?? now));
  lastTime = now;
  if (!document.hidden && runtime.modalOpen !== 'class') {
    const previous = state.playedMs;
    state.playedMs += elapsedMs;
    if ((runtime.modalOpen === 'stats' || runtime.modalOpen === 'characters') &&
        Math.floor(previous / 1000) !== Math.floor(state.playedMs / 1000)) {
      const clock = document.querySelector('#modal-' + runtime.modalOpen + ' [data-playtime]');
      if (clock) clock.textContent = formatPlaytime(state.playedMs);
    }
  }
  simulation.advance(elapsedMs, tick, paused);
  if (paused()) motion.clear();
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
  // Leave most of a 4.17 ms frame for rendering. On slow displays every
  // frame may include a simulation tick, so still allow both queues to run.
  const slowFrame = elapsedMs >= 16;
  const hitStart = performance.now();
  drainBursts(slowFrame ? hitStart + 1 : Math.min(frameStart + 1.5, hitStart + 1));
  const dropStart = performance.now();
  drainDrops(slowFrame ? dropStart + 0.5 : Math.min(frameStart + 2, dropStart + 0.5));
  // The tree has its own canvas and input-driven redraws. Keep pending loot
  // flowing while the paused world behind it stays on its last frame.
  if (runtime.modalOpen !== 'tree' || idleDue() || drawnWidth !== window.innerWidth || drawnHeight !== window.innerHeight) {
    motion.draw(simulation.fraction, render);
    drawnWidth = window.innerWidth;
    drawnHeight = window.innerHeight;
  }
  requestAnimationFrame(gameLoop);
}


function showCharacter() {
  lastTime = undefined;
  resetChaseDrops();
  resetGemNotices();
  closeModal();
  document.getElementById('minimapBox').classList.remove('hidden');
  if (!state.shopStock?.length) rollShopStock(false);
  enterHideout();
  refreshKeyHints();
  if (needsFirstCharacter()) startCharacterCreation(0);
}

export function boot() {
  enableBufferedHits();
  enableBufferedDrops();
  initDelegation();
  initInput();
  initTreeInput();
  initAtlasInput();
  initCodexInput();
  initTutorials();
  initGateNotices();
  Engine3D.init();
  resizeCanvas();
  applyPrefs(loadPrefs());
  initBlueLight();
  const syncAudio = () => {
    const home = runtime.mode === 'hideout';
    const quiet = document.hidden || pullActive || !!runtime.deepEchoAwakening ||
      (runtime.pinnacleBoss?.splitAge ?? Infinity) < 1.6 || !!document.getElementById('riftStage') ||
      !!document.getElementsByClassName('echo-warp').length || !!document.getElementsByClassName('rift-veil').length;
    updateStageAudio(home ? 'hideout' : runtime.biome?.id ?? '', !home && !!(runtime.bossRealm ||
      runtime.inSimulacrum || runtime.inAbyssDepths || runtime.inOutlawVault), quiet);
  };
  initAudioControls(document.getElementById('audioControls'), () => {
    applyEffects();
    syncAudio();
    savePrefs();
  });
  document.addEventListener('visibilitychange', syncAudio);
  setInterval(syncAudio, 150);
  on<string>('save-message', message => showLootBanner(message, 'text-red-300'));
  on('chase-drop', queueChaseDrop);
  on('gem-xp', showGemLevels);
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
