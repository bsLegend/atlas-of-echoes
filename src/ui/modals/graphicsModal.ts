import { currentTier, graphics, qualityModes, resetGraphics, setGraphic, setPreset, type GraphicsKey } from '../../render/astral/quality';
import { Engine3D } from '../../render/engine3d';
import { savePrefs } from '../../state/save';
import { applyBlueLight } from '../blueLight';

type Row = [key: GraphicsKey, label: string, help: string, control: [number, number] | [number, string][] | 'toggle'];
const sections: [string, Row[]][] = [
  ['Detail', [
    ['scale', 'Render resolution', 'Sharpness of the 3D scene. Has the largest effect on speed.', [50, 150]],
    ['samples', 'Anti-aliasing', 'Smooths jagged edges.', [[0, 'Off'], [2, '2×'], [4, '4×']]],
    ['shadow', 'Shadows', 'Sharpness of the shadows cast by characters and walls.', [[0, 'Off'], [1024, 'Low'], [2048, 'Medium'], [4096, 'High']]],
    ['contact', 'Contact shading', 'Soft darkening in corners and where things touch.', 'toggle'],
    ['plants', 'Grass and plants', 'Amount of foliage in outdoor maps.', [0, 100]],
    ['particles', 'Effect particles', 'Sparks, embers and debris from skills.', [20, 100]]
  ]],
  ['Combat', [
    ['attacks', 'Player attack opacity', 'Fades your own skills and projectiles. Enemy attacks stay fully visible.', [0, 100]]
  ]],
  ['Light and color', [
    ['bloom', 'Bloom', 'Glow around bright things.', [0, 200]],
    ['lighting', 'Effect lighting', 'Light cast by torches, skills and projectiles.', [0, 200]],
    ['brightness', 'Brightness', 'Overall brightness of the 3D scene.', [50, 150]],
    ['color', 'Color intensity', 'From black and white to vivid.', [0, 150]],
    ['mist', 'Mist', 'Drifting ground mist.', [0, 200]],
    ['vignette', 'Edge darkening', 'Shade towards the corners of the screen.', [0, 200]],
    ['blueLight', 'Blue light filter', 'Warms the whole screen, menus included, for playing at night.', [0, 100]]
  ]],
  ['Hideout', [
    ['homeCam', 'Camera angle', '0% looks across the sea to the horizon. 100% is the angle used in maps.', [0, 100]]
  ]],
  ['Court of Destiny', [
    ['courtCam', 'Camera angle', '0% gives a low view across the Court. 100% is the angle used in maps.', [0, 100]]
  ]],
  ['Performance', [
    ['fps', 'Frame rate limit', 'A limit lowers heat and fan noise.', [[0, 'Unlimited'], ...[60, 90, 120, 144, 165, 240].map((n): [number, string] => [n, n + ' FPS'])]]
  ]]
];

const read = (key: GraphicsKey) => key in currentTier() ? (currentTier() as any)[key] : (graphics as any)[key];
const title = (mode: string) => mode[0].toUpperCase() + mode.slice(1);

function row([key, label, help, control]: Row) {
  const attrs = `id="gfx-${key}" data-graphic="${key}" aria-describedby="gfx-${key}-help"`;
  const input = control === 'toggle' ? `<input type="checkbox" ${attrs}>`
    : Array.isArray(control[0]) ? `<select ${attrs} class="arpg-btn">${(control as [number, string][]).map(([v, name]) => `<option value="${v}">${name}</option>`).join('')}</select>`
    : `<output for="gfx-${key}"></output><input type="range" ${attrs} min="${control[0]}" max="${control[1]}" step="5">`;
  return `<div class="gfx-row"><label for="gfx-${key}">${label}</label>${input}<small id="gfx-${key}-help">${help}</small></div>`;
}

function sync() {
  const body = document.getElementById('graphicsBody');
  for (const button of body.querySelectorAll<HTMLElement>('[data-action=graphics-preset]'))
    button.setAttribute('aria-pressed', String(button.dataset.arg === graphics.mode));
  for (const el of body.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-graphic]')) {
    const value = read(el.dataset.graphic as GraphicsKey);
    if (el instanceof HTMLInputElement && el.type === 'checkbox') el.checked = value;
    else if (el instanceof HTMLSelectElement) el.value = String(value);
    else {
      const percent = Math.round(value * 100);
      el.value = String(percent);
      el.parentElement.querySelector('output').textContent = percent + '%';
    }
  }
  document.getElementById('graphicsStatus').textContent = !Engine3D.active
    ? '3D graphics are unavailable in this browser, so only attack opacity, the blue light filter and the frame rate limit apply.'
    : graphics.mode === 'auto' ? `Auto is using ${title(graphics.auto)} detail.`
    : graphics.mode === 'custom' ? 'Using your own detail settings.' : `Using the ${title(graphics.mode)} preset.`;
}

export function renderGraphics() {
  const body = document.getElementById('graphicsBody');
  body.innerHTML = `<h3 class="font-arpg">Preset</h3>
    <div class="gfx-presets">${qualityModes.map(mode => `<button class="arpg-btn" data-action="graphics-preset" data-arg="${mode}">${title(mode)}</button>`).join('')}</div>
    ${sections.map(([name, rows]) => `<h3 class="font-arpg">${name}</h3>${rows.map(row).join('')}`).join('')}`;
  body.scrollTop = 0;
  sync();
}

/** Applies a control at once. Sliders save when released. */
export function changeGraphic(el: HTMLInputElement | HTMLSelectElement, save: boolean) {
  const key = el.dataset.graphic as GraphicsKey;
  setGraphic(key, el instanceof HTMLSelectElement ? Number(el.value) : el.type === 'checkbox' ? el.checked : el.valueAsNumber / 100);
  applyBlueLight();
  sync();
  if (save) savePrefs();
}

export function choosePreset(mode: string) {
  if (mode === 'reset') resetGraphics();
  else setPreset(mode);
  applyBlueLight();
  sync();
  savePrefs();
}
