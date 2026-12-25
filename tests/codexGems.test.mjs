import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true }
});
after(() => server.close());
const elements = {};
const element = () => ({ innerHTML: '', getContext: () => ({}), style: {}, addEventListener() {} });
globalThis.document = {
  getElementById: id => elements[id] ??= element(), createElement: element, addEventListener() {}, querySelector: () => null
};
globalThis.window = { addEventListener() {} };
const load = path => server.ssrLoadModule('/src/' + path + '.ts');
const { RITUAL_EXCEPTIONAL_SUPPORTS, SUPPORT_GEMS } = await load('data/supports');
const { setCodexTab } = await load('ui/modals/codexModal');

test('the Codex Gems tab lists every Ritual gem once', () => {
  setCodexTab('gems');
  const listed = [...elements.codexGrid.innerHTML.matchAll(/data-gid="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(listed.sort(), RITUAL_EXCEPTIONAL_SUPPORTS.map(g => g.id).sort());
  for (const id of listed) assert.ok(elements.codexGrid.innerHTML.includes(SUPPORT_GEMS[id].name), id);
  assert.equal(elements.codexSlotFilters.innerHTML, '');
  assert.equal(elements.codexTierFilters.innerHTML, '');
});

test('leaving the Gems tab restores the filters', () => {
  setCodexTab('gear');
  assert.ok(elements.codexSlotFilters.innerHTML.includes('set-codex-slot'));
});
