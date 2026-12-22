// Detail tiers. Auto starts high and steps down only when the graphics card,
// rather than the simulation, is what keeps frames from arriving on time.
export interface Tier { samples: number; scale: number; contact: boolean; shadow: number; density: number }
export const tiers: Record<string, Tier> = {
  high: { samples: 4, scale: 1, contact: true, shadow: 2048, density: 1 },
  medium: { samples: 2, scale: .85, contact: true, shadow: 1024, density: .6 },
  low: { samples: 0, scale: .7, contact: false, shadow: 1024, density: .3 }
};
const ladder = ['high', 'medium', 'low'];
export const qualityModes = ['auto', ...ladder];
/** The player's choices, saved with the other preferences. Glow scales bloom and
 *  the light cast by torches, skills and projectiles; 1 is the intended look. */
export const graphics = { mode: 'auto', glow: 1 };

export function governor(apply: (tier: Tier) => void) {
  let mode = 'auto', level = 0, frames = 0, elapsed = 0, script = 0, strikes = 0, settle = 0;
  const set = (i: number) => { level = i; frames = elapsed = script = strikes = 0; settle = 1.5; apply(tiers[ladder[i]]); };
  return {
    get tier() { return tiers[ladder[level]]; },
    /** dt is the frame interval, busy the script time spent inside it (both in ms). */
    frame(dt: number, busy: number) {
      if (mode !== graphics.mode) {
        mode = graphics.mode;
        const wanted = Math.max(0, ladder.indexOf(mode));
        if (wanted !== level) set(wanted);
      }
      if (mode !== 'auto' || dt > 250) return;
      if (settle > 0) { settle -= dt / 1000; return; }
      frames++; elapsed += dt; script += busy;
      if (elapsed < 1500) return;
      const average = elapsed / frames;
      // Below 55 FPS with an idle main thread the GPU is the bottleneck.
      strikes = average > 18 && script / frames < average * .5 ? strikes + 1 : 0;
      frames = elapsed = script = 0;
      if (strikes >= 2 && level < ladder.length - 1) set(level + 1);
    }
  };
}
