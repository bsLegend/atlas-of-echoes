import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LootLabels, LABEL_HEIGHT, lootTierTag } from '../src/render/lootLabels.ts';

test('ground labels tag only tiered Magic and Rare drops', () => {
  for (let lootTier = 1; lootTier <= 5; lootTier++) assert.equal(lootTierTag({rarity:'rare', lootTier}), `[T${lootTier}] `);
  assert.equal(lootTierTag({rarity:'magic', lootTier:2}), '[T2] ');
  for (const item of [{rarity:'rare'}, {rarity:'unique', lootTier:1}, {rarity:'normal', lootTier:1}, undefined]) assert.equal(lootTierTag(item), '');
});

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

test('stacked labels follow fractional camera motion in both directions', () => {
  const labels = new LootLabels();
  const drops = [{}, {}, {}, {}];
  let initial;
  for (const dy of [0, 0.25, 1, 9.9, 10.1, 21, 10, 0, -0.75, -24, 0]) {
    labels.reset(800, 600);
    const boxes = drops.map(drop => labels.place(drop, 400, 300 + dy, 120));
    initial ??= boxes;
    for (const [i, box] of boxes.entries()) {
      assert.ok(Math.abs(box.y - initial[i].y - dy) < 1e-6);
      assert.equal(labels.hit(box.x, box.y), drops[i]);
    }
  }
});

test('small perspective changes keep overlapping labels on the same side', () => {
  const labels = new LootLabels();
  const a = {}, b = {};
  for (const delta of [0, 0.1, -0.1, 0.2]) {
    labels.reset(800, 600);
    const first = labels.place(a, 400, 300, 120);
    const second = labels.place(b, 401, 300 + delta, 120);
    assert.equal(first.y - second.y, LABEL_HEIGHT + 4);
  }
});
