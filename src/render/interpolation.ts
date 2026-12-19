type Point = { x: number; y: number };
type Motion = { point: Point; x: number; y: number; dx: number; dy: number };

// Both renderers and their overlays read the same world objects. Keep a reusable
// buffer of positions and expose interpolated coordinates only during drawing.
export class MotionBuffer {
  private entries: Motion[] = [];
  private count = 0;

  clear() {
    this.count = 0;
  }

  capture(point: Point) {
    const m = this.entries[this.count++] ??= { point, x:0, y:0, dx:0, dy:0 };
    m.point = point;
    m.x = point.x;
    m.y = point.y;
  }

  captureAll(points: Point[]) {
    for (const point of points) this.capture(point);
  }

  finish() {
    let moving = 0;
    for (let i = 0; i < this.count; i++) {
      const m = this.entries[i], { x, y } = m.point;
      const dx = x - m.x, dy = y - m.y;
      // Snap teleports and skip stationary objects on high-refresh frames.
      if ((!dx && !dy) || dx*dx + dy*dy > 96*96) continue;
      m.dx = dx; m.dy = dy;
      m.x = x; m.y = y;
      this.entries[i] = this.entries[moving];
      this.entries[moving++] = m;
    }
    this.count = moving;
  }

  draw(fraction: number, render: () => void) {
    for (let i = 0; i < this.count; i++) {
      const m = this.entries[i];
      // Input can move an actor between simulation ticks.
      if (m.point.x !== m.x || m.point.y !== m.y) {
        this.entries[i--] = this.entries[--this.count];
        this.entries[this.count] = m;
        continue;
      }
      m.point.x = m.x - m.dx * (1 - fraction);
      m.point.y = m.y - m.dy * (1 - fraction);
    }
    try {
      render();
    } finally {
      for (let i = 0; i < this.count; i++) {
        const m = this.entries[i];
        m.point.x = m.x;
        m.point.y = m.y;
      }
    }
  }
}
