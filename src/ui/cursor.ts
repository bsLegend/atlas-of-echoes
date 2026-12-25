import { circle, cursorColors, cursorLimits, cursorPresets, cursorShapes, cursorToggles, defaultCursor,
  type CursorNumber, type CursorPreset, type CursorSettings } from '../data/cursors';

/** The current cursor. Saved as `cursor` in the browser preferences. */
export const cursor: CursorSettings = { ...cursorPresets[defaultCursor] };

function valid(key: string, value: unknown) {
  if (key in cursorLimits) return typeof value === 'number' && Number.isFinite(value);
  // Colors end up inside SVG markup, so accept nothing but a plain hex color.
  if ((cursorColors as string[]).includes(key)) return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
  if ((cursorToggles as string[]).includes(key)) return typeof value === 'boolean';
  return key === 'shape' && typeof value === 'string' && Object.hasOwn(cursorShapes, value);
}

/** Changes one setting. Invalid values are ignored and numbers are kept in range. */
export function setCursor(key: keyof CursorSettings, value: unknown, target = cursor) {
  if (!valid(key, value)) return;
  if (key in cursorLimits) {
    const [min, max] = cursorLimits[key as CursorNumber];
    value = Math.min(max, Math.max(min, value as number));
  }
  (target as any)[key] = value;
  target.mode = 'custom';
}

export function setCursorPreset(mode: string) {
  if (mode === 'classic') cursor.mode = 'classic';
  else if (Object.hasOwn(cursorPresets, mode)) Object.assign(cursor, cursorPresets[mode as CursorPreset]);
}

export const storedCursor = () => ({ ...cursor });

/** Turns stored data into safe settings. Anything damaged or missing falls back to the default. */
function readCursor(saved: any): CursorSettings {
  const look = { ...cursor, ...cursorPresets[defaultCursor] };
  if (!saved || typeof saved !== 'object') return look;
  for (const key of Object.keys(cursorPresets[defaultCursor]) as (keyof CursorSettings)[]) setCursor(key, saved[key], look);
  look.mode = saved.mode === 'classic' || saved.mode === 'custom' || Object.hasOwn(cursorPresets, saved.mode) ? saved.mode : defaultCursor;
  return look;
}

export function restoreCursor(saved: any) { Object.assign(cursor, readCursor(saved)); }

/** Three looks saved by the player. Stored as `cursorLoadouts` in the browser preferences, null is an empty slot. */
export const cursorLoadouts: (CursorSettings | null)[] = [null, null, null];

/** The slot last loaded or saved. It wins when several slots hold the same look. */
let lastSlot = 0;

export function saveCursorLoadout(slot: number) {
  if (!(slot in cursorLoadouts)) return;
  cursorLoadouts[slot] = storedCursor();
  lastSlot = slot;
}

export function loadCursorLoadout(slot: number) {
  if (!cursorLoadouts[slot]) return;
  Object.assign(cursor, cursorLoadouts[slot]);
  lastSlot = slot;
}

export function restoreCursorLoadouts(saved: any) {
  cursorLoadouts.forEach((_, slot) => {
    const look = Array.isArray(saved) ? saved[slot] : null;
    cursorLoadouts[slot] = look && typeof look === 'object' ? readCursor(look) : null;
  });
}

/** Applies an exported cursor and rewrites the active loadout with it. Returns false if the text holds no cursor. */
export function importCursor(json: string) {
  let saved: any;
  try { saved = JSON.parse(json); } catch { return false; }
  if (!saved || !valid('shape', saved.shape) || !valid('size', saved.size)) return false;
  const slot = activeCursorLoadout();
  restoreCursor(saved);
  if (slot >= 0) saveCursorLoadout(slot);
  return true;
}

/** The slot that matches the current cursor, or -1. */
export function activeCursorLoadout() {
  const matches = (look: CursorSettings | null) => !!look && Object.keys(look).every(key => (look as any)[key] === (cursor as any)[key]);
  return matches(cursorLoadouts[lastSlot]) ? lastSlot : cursorLoadouts.findIndex(matches);
}

/** Draws the cursor as an SVG image. The dark edge under every line keeps it readable on bright and dark ground. */
export function cursorSvg(c: CursorSettings, size = c.size, pressed = false) {
  const shape = cursorShapes[c.shape], [x, y] = shape.tip ?? [32, 32];
  const parts = shape.parts(c.gap);
  if (!shape.tip && c.dot) parts.push({ d: circle(c.dot), ink: 'accent', fill: true });
  const ink = { main: pressed ? c.accent : c.main, accent: pressed ? c.main : c.accent };
  const draw = (extra: number, color: (part: typeof parts[number]) => string, opacity = 1) => `<g opacity="${opacity}">${parts.map(part =>
    `<path d="${part.d}" fill="${part.fill ? color(part) : 'none'}" stroke="${color(part)}" stroke-width="${(part.fill ? 0 : c.thickness * (part.weight ?? 1)) + extra}"/>`).join('')}</g>`;
  const own = (part: typeof parts[number]) => ink[part.ink], glow = c.glow / 100, edge = c.outlineWidth * 2;
  const move = pressed ? `translate(${x} ${y}) scale(.84) translate(${-x} ${-y})` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">` +
    (c.backing ? `<radialGradient id="b"><stop offset=".55" stop-color="${c.outline}"/><stop offset="1" stop-color="${c.outline}" stop-opacity="0"/></radialGradient><circle cx="32" cy="32" r="32" fill="url(#b)" opacity="${c.backing / 100}"/>` : '') +
    `<g opacity="${c.opacity / 100}" stroke-linecap="round" stroke-linejoin="round" transform="${move}${shape.tip ? '' : ` rotate(${c.rotation} 32 32)`}">` +
    (glow ? draw(edge + 7, own, .18 * glow) + draw(edge + 3.5, own, .5 * glow) : '') +
    (edge ? draw(edge, () => c.outline) : '') + draw(0, own) + '</g></svg>';
}

export const cursorImage = (c: CursorSettings, size?: number, pressed?: boolean) =>
  'data:image/svg+xml,' + encodeURIComponent(cursorSvg(c, size, pressed));

/** Chrome drops cursors above 32px where they would overlap the window edge, so a 32px copy comes second. */
export function cursorCss(c: CursorSettings, pressed = false) {
  if (c.mode === 'classic') return 'crosshair';
  const [x, y] = cursorShapes[c.shape].tip ?? [32, 32];
  return [...new Set([c.size, 32])].map(size =>
    `url("${cursorImage(c, size, pressed)}") ${Math.round(x * size / 64)} ${Math.round(y * size / 64)}`).join(', ') + ', crosshair';
}

let idle = 'crosshair', down = 'crosshair', held = false;
let layer: HTMLElement, halo: HTMLElement, dots: HTMLElement[] = [];
let mouseX = -999, mouseY = -999, frame = 0, trail: { x: number; y: number }[] = [];
let turns: number[] = [], direction = 0, travel = 0, pingedAt = -9999;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const place = (el: HTMLElement, x: number, y: number, scale = 1) => { el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${scale})`; };
const gameCanvas = () => document.getElementById('gameCanvas');

/** Applies every setting to the page. Call it after any change. */
export function applyCursor() {
  const on = cursor.mode !== 'classic', root = document.documentElement;
  idle = cursorCss(cursor);
  down = on && cursor.press ? cursorCss(cursor, true) : idle;
  gameCanvas().style.cursor = held ? down : idle;
  root.style.setProperty('--game-cursor', idle);
  root.classList.toggle('cursor-menus', on && cursor.menus);
  if (!layer) return;
  layer.style.setProperty('--cursor-main', cursor.main);
  layer.style.setProperty('--cursor-accent', cursor.accent);
  layer.style.setProperty('--cursor-edge', cursor.outline);
  halo.hidden = !cursor.halo;
  halo.style.width = halo.style.height = cursor.halo + 'px';
  halo.classList.toggle('pulse', cursor.pulse);
  const count = calm() ? 0 : cursor.trail;
  while (dots.length > count) dots.pop().remove();
  while (dots.length < count) dots.push(layer.appendChild(Object.assign(document.createElement('i'), { className: 'cursor-dot' })));
  trail = dots.map(() => ({ x: mouseX, y: mouseY }));
  if (!frame) layer.classList.add('still');
  const open = on && !!(cursor.halo || count || cursor.ripple || cursor.shake);
  if (layer.matches(':popover-open') !== open) layer.togglePopover(open);
}

/** Runs only while the trail still moves. */
function follow() {
  let x = mouseX, y = mouseY, moving = false;
  trail.forEach((point, i) => {
    point.x += (x - point.x) * .45; point.y += (y - point.y) * .45;
    if (Math.abs(x - point.x) + Math.abs(y - point.y) > .5) moving = true;
    x = point.x; y = point.y;
    place(dots[i], x, y, 1 - i / dots.length);
  });
  layer.classList.toggle('still', !moving);
  frame = moving ? requestAnimationFrame(follow) : 0;
}

function ring(from: number, to: number, ms: number) {
  const el = layer.appendChild(Object.assign(document.createElement('i'), { className: 'cursor-ring' }));
  const at = `translate(${mouseX}px, ${mouseY}px) translate(-50%, -50%) `;
  el.animate([{ transform: at + `scale(${from})`, opacity: 1 }, { transform: at + `scale(${to})`, opacity: to > from ? 0 : 1 }],
    { duration: ms, easing: 'ease-out' }).onfinish = () => el.remove();
}

/** Four quick changes of direction count as a shake. */
function detectShake(dx: number) {
  const now = performance.now(), next = Math.sign(dx);
  if (next && next !== direction) {
    if (travel > 60) turns.push(now);
    direction = next; travel = 0;
  }
  travel += Math.abs(dx);
  turns = turns.filter(time => now - time < 650);
  if (turns.length < 4 || now - pingedAt < 1200) return;
  pingedAt = now; turns = [];
  ring(1, .12, 600);
}

export function initCursor() {
  layer = document.getElementById('cursorLayer');
  halo = layer.querySelector('.cursor-halo');
  applyCursor();
  const covers = (target: EventTarget) => cursor.menus || target === gameCanvas();
  window.addEventListener('mousemove', e => {
    if (cursor.mode === 'classic') return;
    const dx = e.clientX - mouseX, fresh = mouseX < 0;
    mouseX = e.clientX; mouseY = e.clientY;
    layer.classList.toggle('away', !covers(e.target));
    if (cursor.halo) place(halo, mouseX, mouseY);
    if (fresh) trail.forEach(point => { point.x = mouseX; point.y = mouseY; });
    if (dots.length && !frame) frame = requestAnimationFrame(follow);
    if (cursor.shake && !fresh) detectShake(dx);
  }, { capture: true, passive: true });
  window.addEventListener('mousedown', e => {
    held = true;
    gameCanvas().style.cursor = down;
    if (cursor.mode !== 'classic' && cursor.ripple && covers(e.target)) ring(.12, .45, 320);
  }, true);
  const release = () => { held = false; gameCanvas().style.cursor = idle; };
  window.addEventListener('mouseup', e => { if (!e.buttons) release(); }, true);
  window.addEventListener('blur', release);
  document.documentElement.addEventListener('mouseleave', () => layer.classList.add('away'));
  // Dialogs open above older top layer elements, so move back to the top.
  document.addEventListener('toggle', e => {
    if (!(e.target instanceof HTMLDialogElement) || !e.target.open || !layer.matches(':popover-open')) return;
    layer.hidePopover();
    layer.showPopover();
  }, true);
}
