// Cursor shapes, presets and limits. Shapes are drawn on a 64 by 64 grid.
export type CursorShape = 'astrolabe' | 'riftfang' | 'eye' | 'hunter' | 'beacon' | 'comet' | 'arrow' | 'cross' | 'ring' | 'diamond';
export type CursorPreset = 'azure' | 'astrolabe' | 'riftfang' | 'eye' | 'hunter' | 'beacon';

export interface CursorSettings {
  /** 'classic' is the plain browser crosshair, 'custom' is any edited look. */
  mode: CursorPreset | 'classic' | 'custom';
  shape: CursorShape;
  /** Width of the cursor image in pixels. Browsers reject anything above 128. */
  size: number;
  thickness: number; gap: number; dot: number; rotation: number;
  main: string; accent: string; outline: string;
  outlineWidth: number;
  /** Percentages. */
  glow: number; opacity: number; backing: number;
  /** Diameter in pixels, 0 is off. */
  halo: number;
  /** Number of trail points, 0 is off. */
  trail: number;
  pulse: boolean; ripple: boolean; press: boolean; shake: boolean; menus: boolean;
}

export type CursorNumber = 'size' | 'thickness' | 'gap' | 'dot' | 'rotation' | 'outlineWidth' | 'glow' | 'opacity' | 'backing' | 'halo' | 'trail';
export type CursorColor = 'main' | 'accent' | 'outline';
export type CursorToggle = 'pulse' | 'ripple' | 'press' | 'shake' | 'menus';

export const cursorLimits: Record<CursorNumber, [min: number, max: number, step: number]> = {
  size: [32, 128, 4], thickness: [1, 6, .5], gap: [0, 8, 1], dot: [0, 6, .5], rotation: [0, 180, 5], outlineWidth: [0, 4, .5],
  glow: [0, 100, 5], opacity: [30, 100, 5], backing: [0, 80, 5], halo: [0, 240, 10], trail: [0, 16, 1]
};
export const cursorColors: CursorColor[] = ['main', 'accent', 'outline'];
export const cursorToggles: CursorToggle[] = ['pulse', 'ripple', 'press', 'shake', 'menus'];

const base = { gap: 3, dot: 2.5, rotation: 0, outline: '#05070f', outlineWidth: 2.5, glow: 45, opacity: 100, backing: 0,
  halo: 0, trail: 0, pulse: false, ripple: false, press: true, shake: true, menus: true };

export const cursorPresets: Record<CursorPreset, CursorSettings> = {
  azure: { ...base, mode: 'azure', shape: 'riftfang', size: 44, thickness: 3, main: '#38e1ff', accent: '#ffe2ad', outlineWidth: 2, glow: 50, ripple: true, shake: false },
  astrolabe: { ...base, mode: 'astrolabe', shape: 'astrolabe', size: 64, thickness: 3, main: '#ffd76a', accent: '#38e1ff', backing: 25 },
  riftfang: { ...base, mode: 'riftfang', shape: 'riftfang', size: 60, thickness: 3, main: '#ff3b5c', accent: '#ffe2ad', trail: 8 },
  eye: { ...base, mode: 'eye', shape: 'eye', size: 68, thickness: 3, dot: 3, main: '#cf8bff', accent: '#7dffea', backing: 40, halo: 90, pulse: true },
  hunter: { ...base, mode: 'hunter', shape: 'hunter', size: 64, thickness: 4, dot: 2, main: '#a6ff3d', accent: '#ffffff', ripple: true },
  beacon: { ...base, mode: 'beacon', shape: 'beacon', size: 84, thickness: 4, dot: 4, main: '#ff35d3', accent: '#ffff5c', outlineWidth: 3.5, glow: 70, backing: 45, halo: 140, pulse: true, ripple: true }
};

/** The cursor of new players and of Restore defaults. */
export const defaultCursor: CursorPreset = 'azure';

export const cursorPresetNames: Record<CursorPreset | 'classic', string> = {
  azure: 'Azure Fang', astrolabe: 'Astrolabe', riftfang: 'Riftfang', eye: 'Void Eye', hunter: "Hunter's Mark", beacon: 'Beacon', classic: 'Classic'
};
export const cursorShapeNames: Record<CursorShape, string> = {
  astrolabe: 'Astrolabe', riftfang: 'Riftfang', eye: 'Void Eye', hunter: "Hunter's Mark", beacon: 'Beacon',
  comet: 'Comet', arrow: 'Arrow', cross: 'Crosshair', ring: 'Ring', diamond: 'Diamond'
};
export const cursorSwatches = ['#ffffff', '#ffd76a', '#ff8a1f', '#ff3b5c', '#ff35d3', '#cf8bff', '#38e1ff', '#a6ff3d', '#05070f'];

export interface CursorPart { d: string; ink: 'main' | 'accent'; fill?: boolean; /** Multiplies the line thickness. */ weight?: number }
interface ShapeDef {
  /** The point that clicks. Shapes without one click at their centre and support gap, dot and rotation. */
  tip?: [number, number];
  parts(gap: number): CursorPart[];
}

const n = (v: number) => +v.toFixed(2);
const at = (r: number, deg: number) => `${n(32 + r * Math.cos(deg * Math.PI / 180))} ${n(32 + r * Math.sin(deg * Math.PI / 180))}`;
export const circle = (r: number) => `M${n(32 - r)} 32a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0Z`;
const spokes = (from: number, to: number, angles: number[]) => angles.map(a => `M${at(from, a)}L${at(to, a)}`).join('');
const sides = [0, 90, 180, 270], corners = [45, 135, 225, 315];

export const cursorShapes: Record<CursorShape, ShapeDef> = {
  astrolabe: { parts: gap => {
    const r = 11 + gap * .6;
    return [{ d: circle(r), ink: 'main' }, { d: spokes(r + 3, r + 9, sides), ink: 'main' },
      { d: corners.map(a => `M${at(r - 3.5, a)}L${at(r, a + 14)}L${at(r + 5, a)}L${at(r, a - 14)}Z`).join(''), ink: 'accent', fill: true }];
  } },
  riftfang: { tip: [7, 7], parts: () => [
    { d: 'M7 7 57 26Q42 30 36 36Q30 42 26 57Z', ink: 'main', fill: true },
    { d: 'M14 14 32 25 34 34 25 32Z', ink: 'accent', fill: true }] },
  eye: { parts: gap => {
    const lid = 17 + gap * 2;
    return [{ d: `M8 32Q32 ${32 - lid} 56 32Q32 ${32 + lid} 8 32Z`, ink: 'main' }, { d: circle(6 + gap * .5), ink: 'accent' }];
  } },
  hunter: { parts: gap => {
    const r = 6 + gap;
    return [{ d: sides.map(a => `M${at(r + 10, a)}L${at(r + 15 - gap * .5, a)}`).join(''), ink: 'accent', weight: .8 },
      { d: sides.map(a => `M${at(Math.hypot(r + 6, 7), a - Math.atan2(7, r + 6) * 180 / Math.PI)}L${at(r, a)}L${at(Math.hypot(r + 6, 7), a + Math.atan2(7, r + 6) * 180 / Math.PI)}`).join(''), ink: 'main' }];
  } },
  beacon: { parts: gap => {
    const r = 10 + gap * .7, outer = r + 9;
    return [{ d: [30, 150, 270].map(a => `M${at(outer, a - 38)}A${n(outer)} ${n(outer)} 0 0 1 ${at(outer, a + 38)}`).join(''), ink: 'accent' },
      { d: circle(r), ink: 'main', weight: 1.35 }];
  } },
  comet: { tip: [19, 19], parts: () => [
    { d: 'M29 29 54 54M35 25 49 39M25 35 39 49', ink: 'accent' },
    { d: 'M19 5Q21 17 33 19Q21 21 19 33Q17 21 5 19Q17 17 19 5Z', ink: 'main', fill: true }] },
  arrow: { tip: [10, 8], parts: () => [
    { d: 'M10 8V46L20 37 27 53 35 49 28 34H42Z', ink: 'main', fill: true },
    { d: 'M15 20V34', ink: 'accent', weight: .7 }] },
  cross: { parts: gap => [{ d: spokes(4 + gap, 22, sides), ink: 'main' },
    { d: sides.map(a => `M${at(24, a - 10)}L${at(24, a + 10)}`).join(''), ink: 'accent' }] },
  ring: { parts: gap => [{ d: circle(14 + gap), ink: 'main' }] },
  diamond: { parts: gap => {
    const r = 12 + gap * .6;
    return [{ d: `M${sides.map(a => at(r, a)).join('L')}Z`, ink: 'main' }, { d: spokes(r + 4, r + 8, sides), ink: 'accent' }];
  } }
};
