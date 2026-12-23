import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './brandTotemFixture.mjs';

const { graphics, resetGraphics, restoreGraphics, setGraphic, storedGraphics } = await load('render/astral/quality');

test('the hideout camera starts halfway, stays in range and survives a reload', () => {
  restoreGraphics({ mode: 'high', bloom: .5 });
  assert.equal(graphics.hideoutCam, .5, 'older preferences get the default');
  setGraphic('hideoutCam', 3);
  assert.equal(graphics.hideoutCam, 1);
  setGraphic('hideoutCam', 0);
  assert.equal(graphics.mode, 'high', 'the angle does not belong to a preset');
  const saved = JSON.parse(JSON.stringify(storedGraphics()));
  resetGraphics();
  assert.equal(graphics.hideoutCam, .5);
  restoreGraphics(saved);
  assert.equal(graphics.hideoutCam, 0);
  resetGraphics();
});
