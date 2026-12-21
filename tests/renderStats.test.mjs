import test from 'node:test';
import assert from 'node:assert/strict';
import {load,r,setup,getPlayerStats} from './brandTotemFixture.mjs';

const {renderStats}=await load('render/renderStats');
const {simulation}=await load('engine/clock');

test('only interpolation frames reuse stats, combat stays live',()=>{
  const hero=setup();
  r.modalOpen=null;
  const first=renderStats();
  assert.equal(first,renderStats());
  assert.notEqual(first,getPlayerStats());
  simulation.advance(34,()=>{},()=>false);
  assert.notEqual(first,renderStats());
  const before=renderStats();
  hero.allocatedNodes=[44941];
  assert.notEqual(before,renderStats());
  assert.ok(renderStats().keystones.has('avatar_fire'));
  const previous=renderStats();
  r.enemies=[];
  assert.notEqual(previous,renderStats());
  r.modalOpen='inventory';
  assert.notEqual(renderStats(),renderStats());
  r.modalOpen=null;
  setup();
  assert.ok(!renderStats().keystones.has('avatar_fire'));
});

test('minimap retains its canvas between ticks and refreshes on zoom and map change',async()=>{
  const {renderMinimap}=await load('render/minimap');
  const {miniCtx}=await load('render/canvas');
  setup();
  r.mode='hideout';
  r.minimapZoom=1;
  let fills=0;
  Object.assign(miniCtx,{fillRect(){fills++;},save(){},restore(){},measureText(){return {width:24};},fillText(){}});
  renderMinimap();
  assert.ok(fills>0);
  fills=0;
  renderMinimap();
  assert.equal(fills,0);
  r.minimapZoom=2;
  renderMinimap();
  assert.ok(fills>0);
  fills=0;
  r.grid=r.grid.slice();
  renderMinimap();
  assert.ok(fills>0);
  fills=0;
  simulation.advance(34,()=>{},()=>false);
  renderMinimap();
  assert.ok(fills>0);
});
