import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SimulationClock } from '../src/engine/clock.ts';
import { MotionBuffer } from '../src/render/interpolation.ts';

test('240 FPS shows eight motion samples per tick without moving combat coordinates', () => {
  const clock = new SimulationClock(), motion = new MotionBuffer();
  const player = {x:0,y:0}, teleport = {x:0,y:0};
  const step = () => {
    motion.clear();
    motion.captureAll([{x:0,y:0}, player, teleport]);
    player.x += 8;
    teleport.y += 500;
    motion.finish();
  };
  clock.advance(1000/30, step, running);
  for (let frame=0; frame<16; frame++) {
    motion.draw(clock.fraction, () => {
      assert.ok(Math.abs(player.x-frame)<1e-8);
      assert.equal(teleport.y, frame<8 ? 500 : 1000);
    });
    assert.equal(player.x,frame<8 ? 8 : 16);
    clock.advance(1000/240, step, running);
  }
  player.x = 100;
  motion.draw(0, () => assert.equal(player.x,100));
  assert.equal(player.x,100);
});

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
