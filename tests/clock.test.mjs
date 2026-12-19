import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SimulationClock } from '../src/engine/clock.ts';

const running = () => false;

test('30 fixed updates per second across display rates', () => {
  for (const fps of [15, 30, 60, 120, 144, 165]) {
    const clock = new SimulationClock();
    let count = 0;
    const update = dt => {
      assert.equal(dt, 1 / 30);
      assert.equal(clock.time, ++count / 30);
    };
    for (let frame = 0; frame < fps * 60; frame++) {
      clock.advance(1000 / fps, update, running);
    }
    assert.equal(count, 1800);
  }
});

test('carry fractional time and bound catch-up after a stall', () => {
  const clock = new SimulationClock();
  const update = () => {};
  clock.advance(33, update, running);
  assert.equal(clock.time, 0);
  clock.advance(1, update, running);
  assert.equal(clock.time, 1 / 30);
  clock.advance(5000, update, running);
  clock.advance(1, update, running);
  assert.equal(clock.time, 4 / 30);
});

test('opening a modal stops catch-up and discards paused time', () => {
  const clock = new SimulationClock();
  let paused = false;
  const frame = ms => clock.advance(ms, () => { paused = true; }, () => paused);
  frame(100);
  frame(1000);
  paused = false;
  frame(16);
  assert.equal(clock.time, 1 / 30);
  frame(18);
  assert.equal(clock.time, 2 / 30);
});
