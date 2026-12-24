import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './brandTotemFixture.mjs';

const { graphics, resetGraphics, restoreGraphics, setGraphic, storedGraphics } = await load('render/astral/quality');

test('the hideout camera starts halfway, stays in range and survives a reload', () => {
  restoreGraphics({ mode: 'high', bloom: .5 });
  assert.equal(graphics.homeCam, 0, 'older preferences get the default');
  setGraphic('homeCam', 3);
  assert.equal(graphics.homeCam, 1);
  setGraphic('homeCam', .4);
  assert.equal(graphics.mode, 'high', 'the angle does not belong to a preset');
  const saved = JSON.parse(JSON.stringify(storedGraphics()));
  resetGraphics();
  assert.equal(graphics.homeCam, 0);
  restoreGraphics(saved);
  assert.equal(graphics.homeCam, .4);
  resetGraphics();
});

test('Court angle starts at the map angle and saves independently of the hideout', () => {
  restoreGraphics({ mode: 'high', homeCam: .4 });
  assert.equal(graphics.courtCam, 1, 'older preferences get the default');
  setGraphic('courtCam', 0);
  assert.equal(graphics.courtCam, 0);
  setGraphic('courtCam', 2);
  assert.equal(graphics.courtCam, 1);
  assert.equal(graphics.homeCam, .4);
  setGraphic('courtCam', .75);
  setGraphic('homeCam', .2);
  assert.equal(graphics.mode, 'high');
  const saved = JSON.parse(JSON.stringify(storedGraphics()));
  resetGraphics();
  assert.equal(graphics.courtCam, 1);
  restoreGraphics(saved);
  assert.equal(graphics.courtCam, .75);
  assert.equal(graphics.homeCam, .2);
  resetGraphics();
});
