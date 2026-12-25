import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './brandTotemFixture.mjs';

const { activeCursorLoadout, cursor, cursorCss, cursorLoadouts, cursorSvg, importCursor, loadCursorLoadout, restoreCursor, restoreCursorLoadouts, saveCursorLoadout, setCursor, setCursorPreset, storedCursor } = await load('ui/cursor');
const { cursorPresets, cursorShapes, defaultCursor } = await load('data/cursors');

test('older preferences get the default cursor and edits survive a reload', () => {
  restoreCursor(undefined);
  assert.equal(cursor.mode, defaultCursor);
  setCursor('size', 100);
  setCursor('main', '#123456');
  assert.equal(cursor.mode, 'custom');
  const saved = JSON.parse(JSON.stringify(storedCursor()));
  restoreCursor(null);
  assert.equal(cursor.size, cursorPresets[defaultCursor].size);
  restoreCursor(saved);
  assert.deepEqual({ ...cursor }, saved);
});

test('damaged preferences cannot break the cursor or inject markup', () => {
  restoreCursor({ mode: 'toString', size: 9999, thickness: 'x', main: '"/><script>', shape: 'constructor', menus: 1 });
  assert.equal(cursor.mode, defaultCursor);
  assert.equal(cursor.size, 128);
  for (const key of ['thickness', 'main', 'shape', 'menus']) assert.equal(cursor[key], cursorPresets[defaultCursor][key]);
});

test('every preset survives a reload and keeps its name', () => {
  for (const mode of [...Object.keys(cursorPresets), 'classic']) {
    setCursorPreset(mode);
    restoreCursor(storedCursor());
    assert.equal(cursor.mode, mode);
  }
  assert.equal(cursorCss(cursor), 'crosshair');
});

test('loadouts keep their own copy, survive a reload and reject damaged data', () => {
  restoreCursorLoadouts(undefined);
  assert.deepEqual(cursorLoadouts, [null, null, null], 'older preferences start empty');
  setCursorPreset('beacon');
  setCursor('size', 120);
  saveCursorLoadout(1);
  saveCursorLoadout(7);
  assert.equal(cursorLoadouts.length, 3);
  assert.equal(activeCursorLoadout(), 1);
  setCursor('size', 40);
  assert.equal(cursorLoadouts[1].size, 120, 'later edits leave the loadout alone');
  assert.equal(activeCursorLoadout(), -1);
  loadCursorLoadout(0);
  assert.equal(cursor.size, 40, 'an empty slot does nothing');
  const saved = JSON.parse(JSON.stringify(cursorLoadouts));
  restoreCursorLoadouts([{ size: 9999, main: '"/><script>' }, saved[1], 'x', saved[1]]);
  assert.equal(cursorLoadouts.length, 3);
  assert.equal(cursorLoadouts[0].size, 128);
  assert.equal(cursorLoadouts[0].main, cursorPresets[defaultCursor].main);
  assert.equal(cursorLoadouts[2], null);
  loadCursorLoadout(1);
  assert.equal(cursor.shape, 'beacon');
  assert.equal(cursor.size, 120);
  restoreCursorLoadouts(null);
});

test('an import rewrites only the active loadout and rejects other files', () => {
  restoreCursorLoadouts(null);
  setCursorPreset('hunter');
  setCursor('size', 100);
  const exported = JSON.stringify(storedCursor());
  setCursorPreset('eye');
  saveCursorLoadout(0);
  setCursorPreset('beacon');
  saveCursorLoadout(2);
  const before = JSON.stringify([cursor, cursorLoadouts]);
  for (const text of ['', 'null', '[]', '{"classId":"witch"}', '{"shape":"constructor","size":64}']) assert.equal(importCursor(text), false);
  assert.equal(JSON.stringify([cursor, cursorLoadouts]), before, 'a wrong file changes nothing');
  assert.equal(importCursor(exported), true);
  assert.equal(JSON.stringify(cursor), exported);
  assert.equal(JSON.stringify(cursorLoadouts[2]), exported);
  assert.equal(cursorLoadouts[0].shape, 'eye');
  saveCursorLoadout(0);
  loadCursorLoadout(2);
  assert.equal(activeCursorLoadout(), 2, 'the loaded slot wins over an identical one');
  setCursor('size', 40);
  importCursor(JSON.stringify(cursorPresets.riftfang));
  assert.equal(cursor.mode, 'riftfang');
  assert.equal(JSON.stringify(cursorLoadouts[2]), exported, 'without an active loadout only the cursor changes');
  restoreCursorLoadouts(null);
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
