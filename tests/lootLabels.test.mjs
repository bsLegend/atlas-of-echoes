import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LootLabels, LABEL_HEIGHT } from '../src/render/lootLabels.ts';

for (const [width, height] of [[360, 640], [1280, 720]]) {
  test(`dense loot stays readable and clickable at ${width}x${height}`, () => {
    const labels = new LootLabels();
    labels.reset(width, height);
    const boxes = [];
    for (let i = 0; i < 30; i++) {
      const drop = { i };
      const box = labels.place(drop, 8, 8, 80 + (i % 5) * 31);
      assert.ok(box);
      const { x, y, width: w } = box;
      assert.ok(x >= w / 2 && x + w / 2 <= width);
      assert.ok(y >= LABEL_HEIGHT / 2 && y + LABEL_HEIGHT / 2 <= height);
      for (const other of boxes) {
        assert.ok(Math.abs(other.y - y) >= LABEL_HEIGHT + 4 ||
          Math.abs(other.x - x) >= (other.width + w) / 2 + 4);
      }
      boxes.push(box);
    }
    for (const box of boxes) {
      assert.equal(labels.hit(box.x + box.width / 2 - 1, box.y), box.drop);
    }
    labels.reset(width, height);
    assert.equal(labels.hit(boxes[0].x, boxes[0].y), undefined);
  });
}

test('full rows leave existing labels intact', () => {
  const labels = new LootLabels();
  labels.reset(120, 40);
  const first = labels.place({}, 60, 10, 112);
  assert.ok(labels.place({}, 60, 10, 112));
  assert.equal(labels.place({}, 60, 10, 112), null);
  assert.equal(labels.hit(60, 10), first.drop);
});
