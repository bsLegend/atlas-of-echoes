import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile:false, server:{middlewareMode:true, hmr:false, ws:false}, optimizeDeps:{noDiscovery:true}
});
after(() => server.close());
const { center, border, extent, createLayout, furniture, hideoutDefaults, hideoutFloor, placementError } =
  await server.ssrLoadModule('/src/data/hideout.ts');

test('legacy characters get every station and four individually movable braziers', () => {
  const layout = createLayout();
  assert.deepEqual(layout, hideoutDefaults);
  assert.equal(new Set(layout.map(d => d.id)).size, layout.length);
  assert.equal(layout.filter(d => d.type === 'brazier').length, 4);
  for (const id of ['vendor','dummy','map_device','realm_altar','expedition_camp','outlaw_fixer','well_of_souls'])
    assert.ok(layout.some(d => d.id === id));
  for (const device of layout) assert.equal(placementError(layout,device,device),'');
  layout[0].x++;
  assert.notDeepEqual(layout,createLayout());
});

test('rejects walls, spawn, overlaps and malformed positions without dropping a device', () => {
  const layout = createLayout();
  const vendor = layout.find(d => d.id === 'vendor');
  const dummy = layout.find(d => d.id === 'dummy');
  for (const point of [dummy, {x:center,y:center}, {x:border,y:center},
    {x:center,y:border+extent}, {x:NaN,y:500}, {x:'900',y:500}])
    assert.ok(placementError(layout,vendor,point));
  assert.deepEqual(createLayout({vendor:{x:null,y:-50},unknown:{x:400,y:400}}),layout);
});

test('saved swaps and free positions survive reload and only coordinates are trusted', () => {
  const layout = createLayout();
  const vendor = layout.find(d => d.id === 'vendor');
  const dummy = layout.find(d => d.id === 'dummy');
  const lamp = layout.find(d => d.type === 'brazier');
  const moved = createLayout({vendor:dummy,dummy:vendor,[lamp.id]:{x:345,y:317}});
  assert.deepEqual(moved.find(d => d.id === 'vendor'),{...vendor,x:dummy.x,y:dummy.y});
  assert.deepEqual(moved.find(d => d.id === 'dummy'),{...dummy,x:vendor.x,y:vendor.y});
  assert.deepEqual(moved.find(d => d.id === lamp.id),{...lamp,x:345,y:317});
});

test('when a missing device has an occupied default, the saved device stays put', () => {
  const dummy = hideoutDefaults.find(d => d.id === 'dummy');
  const layout = createLayout({vendor:dummy});
  assert.equal(layout.length,hideoutDefaults.length);
  assert.equal(layout.find(d => d.id === 'vendor').x,dummy.x);
  for (const device of layout) assert.equal(placementError(layout,device,device),'');
});

test('a device saved inside furniture moves to the closest free spot', () => {
  const [x,y] = furniture.find(([fx,,w]) => fx < -500 && w > 20);
  const layout = createLayout({vendor:{x:center+x,y:center+y}}), vendor = layout.find(d => d.id === 'vendor');
  assert.equal(placementError(layout,vendor,vendor),'');
  assert.ok(Math.hypot(vendor.x-center-x,vendor.y-center-y) < 160);
});

test('the player reaches every station and both terraces, but nothing past the railings', () => {
  const step = 8, seen = new Set(['0,0']), open = [[0,0]];
  while (open.length) {
    const [x,y] = open.pop();
    for (const [dx,dy] of [[step,0],[-step,0],[0,step],[0,-step]]) {
      const key = (x+dx)+','+(y+dy);
      if (seen.has(key) || !hideoutFloor(center+x+dx,center+y+dy)) continue;
      seen.add(key); open.push([x+dx,y+dy]);
    }
  }
  assert.ok(seen.has('-920,-120'),'west terrace');
  assert.ok(seen.has('1040,-88'),'astrolabe rock');
  for (const d of hideoutDefaults) assert.ok(seen.has([d.x-center,d.y-center].map(v => Math.round(v/step)*step).join(',')),d.id);
  for (const key of seen) { const [x,y] = key.split(',').map(Number); assert.ok(Math.abs(y) < 576 && x > -1050 && x < 1090,key); }
});
