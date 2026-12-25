import { runtime } from '../state/store';
import type { PlayerAction } from '../types';

export type ActionClip = 'strike' | 'strike2' | 'cast' | 'smash';
/** Phase of an action clip where the weapon is fully raised. The blow lands at .55. */
const READY = .38;
/** Shortest cycle that still reads as a swing. Faster attacks land several hits per swing. */
const SHORTEST = .12;

/**
 * Plays one swing per attack or cast, stretched over the real time between two uses.
 * Hits happen the moment a skill is used, so a swing starts raised, lands at once,
 * recovers, and winds up again only while the skill keeps being used.
 */
export function attackCycle() {
  let seen = -1, action: PlayerAction | null = null, time = 0, length = 1, second = false, blend = 0, u = 0, flipped = false;
  return {
    /** True on the frame a new swing lands. */
    landed: false,
    get action() { return action; },
    get second() { return second; },
    /** Phase of the clip, 0 to 1. */
    get phase() { return u; },
    /** How far the clip replaces the pose underneath. */
    get weight() { return blend * Math.min(1, u * 7, (1 - u) * 5); },
    get clip(): ActionClip { return action?.kind === 'attack' ? second ? 'strike2' : 'strike' : action?.kind === 'slam' ? 'smash' : 'cast'; },
    advance(dt: number) {
      const p = runtime.player, next = p.action as PlayerAction | undefined;
      time += dt;
      this.landed = false;
      if (next && next.count !== seen) {
        const busy = action && time < length * .97 && next.duration < SHORTEST && next.kind === action.kind;
        seen = next.count;
        if (!busy) {
          if (next.kind !== action?.kind) blend = Math.min(blend, .4);
          if (!flipped) second = !second;
          flipped = false;
          action = next;
          length = next.duration * Math.ceil(SHORTEST / next.duration);
          time = 0;
          this.landed = true;
        }
      }
      if (!action) return;
      const k = time / length;
      const again = p.actionHeld || runtime.pendingEchoCasts?.some(c => c.keepSupps && c.skillId === action.skillId);
      if (k < .12) u = READY + (.55 - READY) * k / .12;
      else if (k < .58) u = .55 + .45 * (k - .12) / .46;
      else {
        // The other hand prepares the next blow.
        if (!flipped) { second = !second; flipped = true; }
        u = again ? READY * Math.min(1, (k - .58) / .42) : Math.max(0, u < READY + .01 ? u - dt * 3 : 0);
      }
      const on = k < .58 || again && k < 1.25;
      blend = Math.max(0, Math.min(1, blend + dt * (on ? 16 : -9)));
      if (!on && blend === 0) action = null;
    }
  };
}
