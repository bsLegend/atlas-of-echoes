import { dropTier, UNTIERED } from '../data/lootTiers.ts';

const GAP = 4;
export const LABEL_HEIGHT = 16;
const EPSILON = 1e-7;
const STEP = LABEL_HEIGHT + GAP;

/** Tier prefix of a ground label, such as "[T2] ". */
export function lootTierTag(item) {
  const tier = dropTier(item);
  return tier < UNTIERED ? `[T${tier}] ` : '';
}

type Label = { drop: object, x: number, y: number, width: number };

export class LootLabels {
  private width = 0;
  private height = 0;
  private labels: Label[] = [];
  private offsets = new WeakMap<object, number>();

  reset(width: number, height: number) {
    this.labels.length = 0;
    this.width = width;
    this.height = height;
  }

  place(drop: object, x: number, y: number, width: number) {
    const left = GAP + width / 2, right = this.width - left;
    if (left > right) return null;
    const center = Math.max(left, Math.min(x, right));
    const previous = this.offsets.get(drop) ?? 0;
    let best = Infinity, bx = center, by = y;

    // Scan in ascending Y so each gap follows the projected drops, not a screen grid.
    const tryColumn = (cx: number) => {
      if (cx < left || cx > right) return;
      const horizontal = 2 * (cx - center) ** 2;
      if (horizontal >= best) return;
      let top = STEP / 2;
      const bottom = this.height - STEP / 2;
      const tryGap = (end: number) => {
        if (top > end + EPSILON) return;
        const cy = Math.max(top, Math.min(y, end));
        const dy = cy - y;
        // Keep close calls on the same side as perspective changes.
        const score = horizontal + dy * dy + 0.1 * (dy - previous) ** 2;
        if (score < best - EPSILON) {
          best = score;
          bx = cx;
          by = cy;
        }
      };
      for (const other of this.labels) {
        if (Math.abs(other.x - cx) >= (width + other.width) / 2 + GAP - EPSILON) continue;
        tryGap(other.y - STEP);
        top = other.y + STEP;
      }
      tryGap(bottom);
    };

    tryColumn(center);
    // For tall piles also consider the free space beside existing labels.
    if (best > (width / 2) ** 2) {
      const columns = new Set<number>();
      for (const other of this.labels) {
        const dx = (width + other.width) / 2 + GAP;
        columns.add(other.x - dx);
        columns.add(other.x + dx);
      }
      for (const column of columns) tryColumn(column);
    }
    if (!Number.isFinite(best)) return null;
    const label = { drop, x: bx, y: by, width };
    this.offsets.set(drop, by - y);
    let index = this.labels.length;
    while (index && this.labels[index - 1].y > by) index--;
    this.labels.splice(index, 0, label);
    return label;
  }

  find(drop: object) {
    return this.labels.find(l => l.drop === drop);
  }

  hit(x: number, y: number) {
    return this.labels.find(l => Math.abs(l.x - x) <= l.width / 2 &&
      Math.abs(l.y - y) <= LABEL_HEIGHT / 2)?.drop;
  }
}

export const lootLabels = new LootLabels();
