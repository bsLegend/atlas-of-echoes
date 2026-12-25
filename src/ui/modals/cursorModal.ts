import { cursorColors, cursorLimits, cursorPresetNames, cursorPresets, cursorShapeNames, cursorShapes, cursorSwatches,
  type CursorColor, type CursorNumber, type CursorPreset, type CursorSettings, type CursorShape, type CursorToggle } from '../../data/cursors';
import { savePrefs } from '../../state/save';
import { activeCursorLoadout, applyCursor, cursor, cursorImage, cursorLoadouts, importCursor, loadCursorLoadout, saveCursorLoadout, setCursor, setCursorPreset, storedCursor } from '../cursor';

type Row = [key: CursorNumber | CursorToggle | CursorColor, label: string, help: string, unit?: string];
const sections: [string, Row[]][] = [
  ['Size and form', [
    ['size', 'Size', 'Size of the whole cursor image.', 'px'],
    ['thickness', 'Line thickness', 'Thicker lines stand out more in busy fights.'],
    ['gap', 'Spread', 'Opens the shape up around the target.'],
    ['dot', 'Center dot', 'Marks the exact point you click. 0 hides it.'],
    ['rotation', 'Rotation', 'Turns the shape around its center.', '°']
  ]],
  ['Color', [
    ['main', 'Main color', ''], ['accent', 'Accent color', ''], ['outline', 'Outline color', ''],
    ['outlineWidth', 'Outline width', 'A dark edge keeps the cursor visible on bright effects.'],
    ['glow', 'Glow', 'Colored light around the lines.', '%'],
    ['opacity', 'Opacity', 'How solid the cursor is.', '%'],
    ['backing', 'Dark backing', 'A soft shade behind the cursor that dims the effects under it.', '%']
  ]],
  ['Visibility helpers', [
    ['halo', 'Halo', 'A large ring around the cursor. 0 hides it.', 'px'],
    ['pulse', 'Pulsing halo', 'The halo slowly grows and shrinks.'],
    ['trail', 'Trail', 'Points of light that follow the cursor. 0 hides them.'],
    ['shake', 'Shake to find', 'Shake the mouse and a ring closes in on the cursor.']
  ]],
  ['Behavior', [
    ['press', 'Click reaction', 'Colors swap and the cursor shrinks while a button is held.'],
    ['ripple', 'Click ripple', 'A ring spreads out from every click.'],
    ['menus', 'Use in menus', 'Off keeps the normal mouse pointer outside the game world.']
  ]]
];

function row([key, label, help, unit = '']: Row) {
  const id = `cursor-${key}`;
  if ((cursorColors as string[]).includes(key)) return `<div class="gfx-row"><label for="${id}">${label}</label><input type="color" id="${id}" data-cursor="${key}">
    <div class="cursor-swatches">${cursorSwatches.map(color => `<button data-action="cursor-color" data-key="${key}" data-arg="${color}" style="--swatch:${color}" aria-label="${label} ${color}"></button>`).join('')}</div></div>`;
  const limit = cursorLimits[key as CursorNumber];
  const input = limit ? `<output for="${id}" data-unit="${unit}"></output><input type="range" id="${id}" data-cursor="${key}" min="${limit[0]}" max="${limit[1]}" step="${limit[2]}" aria-describedby="${id}-help">`
    : `<input type="checkbox" id="${id}" data-cursor="${key}" aria-describedby="${id}-help">`;
  return `<div class="gfx-row"><label for="${id}">${label}</label>${input}<small id="${id}-help">${help}</small></div>`;
}

function sync() {
  const body = document.getElementById('cursorBody');
  const classic = cursor.mode === 'classic', pointer = !!cursorShapes[cursor.shape].tip;
  for (const button of body.querySelectorAll<HTMLElement>('[data-action=cursor-preset]'))
    button.setAttribute('aria-pressed', String(button.dataset.arg === cursor.mode));
  const active = activeCursorLoadout();
  cursorLoadouts.forEach((look, slot) => {
    const load = body.querySelector<HTMLButtonElement>(`[data-action=cursor-load][data-idx="${slot}"]`), img = load.querySelector('img');
    load.disabled = !look;
    load.setAttribute('aria-pressed', String(slot === active));
    img.hidden = !look || look.mode === 'classic';
    if (!img.hidden) img.src = cursorImage(look, 52);
    const mark = load.querySelector('b');
    mark.hidden = !img.hidden;
    mark.textContent = look ? '+' : '–';
    load.querySelector('span').textContent = `Loadout ${slot + 1}${look ? '' : ' (empty)'}`;
    const save = body.querySelector<HTMLButtonElement>(`[data-action=cursor-save][data-idx="${slot}"]`);
    save.textContent = slot === active ? 'Saved' : look ? 'Overwrite' : 'Save here';
    save.disabled = slot === active;
  });
  for (const button of body.querySelectorAll<HTMLElement>('[data-action=cursor-shape]')) {
    const shape = button.dataset.arg as CursorShape;
    button.setAttribute('aria-pressed', String(!classic && shape === cursor.shape));
    button.querySelector('img').src = cursorImage({ ...cursor, shape, backing: 0, opacity: 100 }, 40);
  }
  for (const button of body.querySelectorAll<HTMLElement>('[data-action=cursor-color]'))
    button.setAttribute('aria-pressed', String(button.dataset.arg === cursor[button.dataset.key as CursorColor]));
  for (const img of body.querySelectorAll<HTMLImageElement>('.cursor-stage img')) {
    img.hidden = classic;
    img.src = cursorImage(cursor);
  }
  for (const el of body.querySelectorAll<HTMLInputElement>('[data-cursor]')) {
    const key = el.dataset.cursor as keyof CursorSettings, value = cursor[key];
    if (el.type === 'checkbox') el.checked = value as boolean;
    else el.value = String(value);
    if (el.type === 'range') {
      const output = el.parentElement.querySelector('output');
      output.textContent = value + output.dataset.unit;
    }
    el.disabled = pointer && (key === 'gap' || key === 'dot' || key === 'rotation') || key === 'pulse' && !cursor.halo;
  }
  document.getElementById('cursorImport').textContent = active >= 0 ? `Import into Loadout ${active + 1}` : 'Import';
  document.getElementById('cursorExport').textContent = active >= 0 ? `Export Loadout ${active + 1}` : 'Export';
  document.getElementById('cursorStatus').textContent = active >= 0 ? `Using Loadout ${active + 1}.`
    : classic ? 'Using the plain browser crosshair.'
    : cursor.mode === 'custom' ? 'Using your own cursor.' : `Using the ${cursorPresetNames[cursor.mode]} preset.`;
}

export function renderCursorModal() {
  const body = document.getElementById('cursorBody');
  const presets = Object.keys(cursorPresets) as CursorPreset[];
  body.innerHTML = `<div class="cursor-stage" aria-hidden="true">${['dark', 'fire', 'snow'].map(ground => `<div class="${ground}"><img alt=""></div>`).join('')}</div>
    <h3 class="font-arpg">Preset</h3>
    <div class="cursor-presets">${presets.map(id => `<button class="arpg-btn" data-action="cursor-preset" data-arg="${id}"><img alt="" src="${cursorImage(cursorPresets[id], 52)}">${cursorPresetNames[id]}</button>`).join('')}
      <button class="arpg-btn" data-action="cursor-preset" data-arg="classic"><b aria-hidden="true">+</b>${cursorPresetNames.classic}</button></div>
    <h3 class="font-arpg">Your loadouts</h3>
    <div class="cursor-loadouts">${cursorLoadouts.map((_, slot) => `<div>
      <button class="arpg-btn" data-action="cursor-load" data-idx="${slot}"><img alt=""><b aria-hidden="true"></b><span></span></button>
      <button class="arpg-btn" data-action="cursor-save" data-idx="${slot}" aria-label="Save the current cursor to Loadout ${slot + 1}"></button></div>`).join('')}</div>
    <h3 class="font-arpg">Style</h3>
    <div class="cursor-shapes">${(Object.keys(cursorShapes) as CursorShape[]).map(id => `<button class="arpg-btn" data-action="cursor-shape" data-arg="${id}" aria-label="${cursorShapeNames[id]}" title="${cursorShapeNames[id]}"><img alt=""></button>`).join('')}</div>
    ${sections.map(([name, rows]) => `<h3 class="font-arpg">${name}</h3>${rows.map(row).join('')}`).join('')}`;
  body.scrollTop = 0;
  sync();
}

function commit(save = true) {
  applyCursor();
  sync();
  if (save) savePrefs();
}

/** Applies a control at once. Sliders and color pickers save when released. */
export function changeCursor(el: HTMLInputElement, save: boolean) {
  setCursor(el.dataset.cursor as keyof CursorSettings, el.type === 'checkbox' ? el.checked : el.type === 'range' ? el.valueAsNumber : el.value);
  commit(save);
}

function exportCursor() {
  const slot = activeCursorLoadout(), link = document.createElement('a');
  link.download = `atlas-of-echoes-cursor${slot >= 0 ? `-loadout-${slot + 1}` : ''}.json`;
  link.href = URL.createObjectURL(new Blob([JSON.stringify(storedCursor(), null, 2)], { type: 'application/json' }));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function chooseCursorFile() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.addEventListener('change', async () => {
    const json = await input.files?.[0]?.text().catch(() => '');
    if (json === undefined) return;
    const done = importCursor(json);
    if (done) commit();
    const slot = activeCursorLoadout();
    document.getElementById('cursorStatus').textContent = !done ? 'This file does not contain a cursor.'
      : slot >= 0 ? `Imported into Loadout ${slot + 1}.` : 'Cursor imported.';
  });
  input.click();
}

export function cursorAction(action: string, el: HTMLElement) {
  if (action === 'cursor-export') return exportCursor();
  if (action === 'cursor-import') return chooseCursorFile();
  if (action === 'cursor-load') loadCursorLoadout(Number(el.dataset.idx));
  else if (action === 'cursor-save') saveCursorLoadout(Number(el.dataset.idx));
  else if (action === 'cursor-preset') setCursorPreset(el.dataset.arg);
  else if (action === 'cursor-shape') setCursor('shape', el.dataset.arg);
  else setCursor(el.dataset.key as CursorColor, el.dataset.arg);
  commit();
}
