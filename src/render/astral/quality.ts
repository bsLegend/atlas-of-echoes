// Graphics settings and the detail tiers behind the presets. Auto starts high and
// steps down only when the graphics card, rather than the simulation, is what
// keeps frames from arriving on time.
export interface Tier {
  scale: number; samples: number; shadow: number; contact: boolean;
  /** Shares of the full amount of grass and of effect particles. */
  plants: number; particles: number;
}
export const tiers: Record<string, Tier> = {
  high: { scale: 1, samples: 4, shadow: 2048, contact: true, plants: 1, particles: 1 },
  medium: { scale: .85, samples: 2, shadow: 1024, contact: true, plants: .6, particles: .8 },
  low: { scale: .7, samples: 0, shadow: 1024, contact: false, plants: .3, particles: .6 }
};
const ladder = ['high', 'medium', 'low'];
export const qualityModes = ['auto', ...ladder, 'custom'];

/** Multipliers on the intended look, so 1 is the default. The blue light filter is a strength and starts off. */
export const looks = { attacks: 1, bloom: 1, lighting: 1, brightness: 1, color: 1, mist: 1, vignette: 1, blueLight: 0,
  /** Independent camera angles from the low view (0) to the map angle (1). */
  homeCam: 0, courtCam: 0 };
const limits: Record<string, [number, number]> = {
  scale: [.5, 1.5], plants: [0, 1], particles: [.2, 1],
  attacks: [0, 1], bloom: [0, 2], lighting: [0, 2], brightness: [.5, 1.5], color: [0, 1.5], mist: [0, 2], vignette: [0, 2], blueLight: [0, 1], homeCam: [0, 1], courtCam: [0, 1]
};
const choices: Record<string, number[]> = { samples: [0, 2, 4], shadow: [0, 1024, 2048, 4096], fps: [0, 60, 90, 120, 144, 165, 240] };

/** The player's choices. `detail` applies in custom mode; `auto` is the tier Auto has settled on. */
export const graphics = { mode: 'auto', auto: 'high', fps: 0, detail: { ...tiers.high }, ...looks };
export type GraphicsKey = keyof Tier | keyof typeof looks | 'fps';

export const currentTier = () => graphics.mode === 'custom' ? graphics.detail : tiers[graphics.mode === 'auto' ? graphics.auto : graphics.mode];

function valid(key: string, value: unknown) {
  if (key === 'contact') return typeof value === 'boolean';
  return typeof value === 'number' && Number.isFinite(value) && (!choices[key] || choices[key].includes(value));
}
const fit = (key: string, value) => limits[key] ? Math.min(limits[key][1], Math.max(limits[key][0], value)) : value;

/** Changing a detail setting starts a custom preset from what is on screen now. */
export function setGraphic(key: GraphicsKey, value: number | boolean) {
  if (!valid(key, value)) return;
  if (key in tiers.high) {
    graphics.detail = { ...currentTier(), [key]: fit(key, value) };
    graphics.mode = 'custom';
  } else (graphics as any)[key] = fit(key, value);
}

export function setPreset(mode: string) {
  if (!qualityModes.includes(mode)) return;
  if (mode === 'custom') graphics.detail = { ...currentTier() };
  graphics.mode = mode;
}

export function resetGraphics() {
  Object.assign(graphics, looks, { mode: 'auto', fps: 0, detail: { ...tiers.high } });
}

export function storedGraphics() {
  const { auto, ...saved } = graphics;
  return saved;
}

export function restoreGraphics(saved) {
  resetGraphics();
  if (!saved || typeof saved !== 'object') return;
  for (const key of ['fps', ...Object.keys(looks)] as GraphicsKey[]) setGraphic(key, saved[key]);
  // Before the Court had its own slider, it used the hideout angle.
  if (saved.courtCam === undefined) graphics.courtCam = graphics.homeCam;
  for (const key in tiers.high) if (valid(key, saved.detail?.[key])) (graphics.detail as any)[key] = fit(key, saved.detail[key]);
  if (qualityModes.includes(saved.mode)) graphics.mode = saved.mode;
}

export function governor(apply: (tier: Tier) => void) {
  let applied = '', mode = '', frames = 0, elapsed = 0, script = 0, strikes = 0, settle = 0;
  const reset = () => { frames = elapsed = script = strikes = 0; settle = 1.5; };
  function refresh() {
    if (mode !== graphics.mode) { mode = graphics.mode; graphics.auto = 'high'; reset(); }
    const tier = currentTier(), key = JSON.stringify(tier);
    if (key !== applied) { applied = key; apply(tier); }
  }
  refresh();
  return {
    get tier() { return currentTier(); },
    refresh,
    /** dt is the frame interval, busy the script time spent inside it (both in ms). */
    frame(dt: number, busy: number) {
      if (mode !== 'auto' || dt > 250) return;
      if (settle > 0) { settle -= dt / 1000; return; }
      frames++; elapsed += dt; script += busy;
      if (elapsed < 1500) return;
      const average = elapsed / frames;
      // Below 55 FPS with an idle main thread the GPU is the bottleneck.
      strikes = average > 18 && script / frames < average * .5 ? strikes + 1 : 0;
      frames = elapsed = script = 0;
      const next = ladder[ladder.indexOf(graphics.auto) + 1];
      if (strikes >= 2 && next) { graphics.auto = next; reset(); }
    }
  };
}
