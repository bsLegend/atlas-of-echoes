const GAP = 4;
export const LABEL_HEIGHT = 16;
const STEP = LABEL_HEIGHT + GAP;

type Gap = { left: number, right: number };
type Label = { drop: object, x: number, y: number, width: number };

export class LootLabels {
  private rows: Gap[][] = [];
  private labels: Label[] = [];

  reset(width: number, height: number) {
    this.labels.length = 0;
    this.rows = Array.from({ length: Math.floor(height / STEP) },
      () => [{ left: GAP, right: width - GAP }]);
  }

  // Keep the closest free span, preferring vertical shifts over moving sideways.
  place(drop: object, x: number, y: number, width: number) {
    let best = Infinity, row = -1, index = -1, center = x;
    const half = width / 2;
    for (let r = 0; r < this.rows.length; r++) {
      const dy = (r + 0.5) * STEP - y;
      if (dy * dy >= best) continue;
      const spans = this.rows[r];
      for (let i = 0; i < spans.length; i++) {
        const { left, right } = spans[i];
        if (right - left < width) continue;
        const cx = Math.max(left + half, Math.min(x, right - half));
        const score = dy * dy + 2 * (cx - x) ** 2;
        if (score < best) {
          best = score;
          row = r;
          index = i;
          center = cx;
        }
      }
    }
    if (row < 0) return null;
    const spans = this.rows[row];
    const { left, right } = spans[index];
    spans.splice(index, 1);
    if (center - half - GAP > left) spans.push({ left, right: center - half - GAP });
    if (center + half + GAP < right) spans.push({ left: center + half + GAP, right });
    const label = { drop, x: center, y: (row + 0.5) * STEP, width };
    this.labels.push(label);
    return label;
  }

  hit(x: number, y: number) {
    return this.labels.find(l => Math.abs(l.x - x) <= l.width / 2 &&
      Math.abs(l.y - y) <= LABEL_HEIGHT / 2)?.drop;
  }
}

export const lootLabels = new LootLabels();
