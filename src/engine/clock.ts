export const TICK_RATE = 30;
const MAX_STEPS = 3;

export class SimulationClock {
  private ticks = 0;
  private pending = 0;

  get tick() { return this.ticks; }

  get time() {
    return this.ticks / TICK_RATE;
  }

  get fraction() {
    return Math.max(0, this.pending / 1000);
  }

  advance(elapsedMs: number, update: (dt: number) => void, paused: () => boolean) {
    // Accumulate in thousandths of a tick to avoid rounding 33⅓ ms to 33 ms.
    this.pending += Math.min(elapsedMs * TICK_RATE, MAX_STEPS * 1000);
    while (!paused()) {
      if (this.pending < 1000 - 1e-7) return;
      this.pending -= 1000;
      this.ticks++;
      update(1 / TICK_RATE);
    }
    // An update can open a modal partway through a catch-up frame.
    this.pending = 0;
  }
}

export const simulation = new SimulationClock();
