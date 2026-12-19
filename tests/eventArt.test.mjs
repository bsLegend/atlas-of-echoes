import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

const server = await createServer({
  configFile:false, server:{middlewareMode:true,hmr:false,ws:false}, optimizeDeps:{noDiscovery:true}
});
after(() => server.close());
const { SHRINES, STRONGBOX_TYPES } = await server.ssrLoadModule('/src/data/mapEvents.ts');
const { finishes } = await server.ssrLoadModule('/src/render/eventArt.ts');

test('each map event has a distinct badge and active and spent Canvas art', () => {
  const ids = [...Object.keys(SHRINES), ...Object.keys(STRONGBOX_TYPES)];
  assert.deepEqual(Object.keys(finishes).sort(),ids.sort());
  assert.equal(new Set(ids.map(id => finishes[id][3])).size,ids.length);
  for (const id of ids) {
    const images = ['', '-spent'].map(suffix => {
      const file = new URL(`../public/assets/events/${id}${suffix}.webp`, import.meta.url);
      const data = readFileSync(file);
      assert.equal(data.toString('ascii',8,12),'WEBP',file.pathname);
      return data;
    });
    assert.ok(!images[0].equals(images[1]),id);
  }
});
