import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './brandTotemFixture.mjs';

const { cursor, cursorCss, cursorSvg, restoreCursor, setCursor, setCursorPreset, storedCursor } = await load('ui/cursor');
const { cursorPresets, cursorShapes } = await load('data/cursors');

test('older preferences get the default cursor and edits survive a reload', () => {
  restoreCursor(undefined);
  assert.equal(cursor.mode, 'astrolabe');
  setCursor('size', 100);
  setCursor('main', '#123456');
  assert.equal(cursor.mode, 'custom');
  const saved = JSON.parse(JSON.stringify(storedCursor()));
  restoreCursor(null);
  assert.equal(cursor.size, cursorPresets.astrolabe.size);
  restoreCursor(saved);
  assert.deepEqual({ ...cursor }, saved);
});

test('damaged preferences cannot break the cursor or inject markup', () => {
  restoreCursor({ mode: 'toString', size: 9999, thickness: 'x', main: '"/><script>', shape: 'constructor', menus: 1 });
  assert.equal(cursor.mode, 'astrolabe');
  assert.equal(cursor.size, 128);
  for (const key of ['thickness', 'main', 'shape', 'menus']) assert.equal(cursor[key], cursorPresets.astrolabe[key]);
});

test('every preset survives a reload and keeps its name', () => {
  for (const mode of [...Object.keys(cursorPresets), 'classic']) {
    setCursorPreset(mode);
    restoreCursor(storedCursor());
    assert.equal(cursor.mode, mode);
  }
  assert.equal(cursorCss(cursor), 'crosshair');
});

test('every shape draws clean SVG with its hotspot inside the image', () => {
  for (const shape of Object.keys(cursorShapes)) for (const gap of [0, 8]) for (const size of [32, 128]) {
    const look = { ...cursorPresets.astrolabe, shape, gap, size };
    assert.doesNotMatch(cursorSvg(look), /NaN|undefined/);
    const css = cursorCss(look);
    for (const [, x, y] of css.matchAll(/"\) (\d+) (\d+)/g)) assert.ok(+x < size && +y < size);
    assert.ok(css.endsWith(', crosshair'));
  }
});
