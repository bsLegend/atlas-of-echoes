import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true }
});
after(() => server.close());
const canvas = { getContext: () => ({}), style: {}, addEventListener() {} };
globalThis.document = { getElementById: () => canvas, createElement: () => canvas, addEventListener() {} };
globalThis.window = { addEventListener() {} };
const { getItemIconHtml } = await server.ssrLoadModule('/src/state/items.ts');
const { weapons } = await server.ssrLoadModule('/src/data/weapons.ts');
const { UNIQUES } = await server.ssrLoadModule('/src/data/uniques.ts');
const { buildCodexPreviewItem } = await server.ssrLoadModule('/src/ui/modals/codexModal.ts');

function icon(item) {
  const src = getItemIconHtml(item).match(/<img src="([^"]+)"/)[1];
  assert.ok(existsSync('public/' + src), src);
  return src;
}

test('each weapon and offhand base has distinct artwork', () => {
  const sources = Object.keys(weapons).map(weaponType => icon({ slot: 'weapon', weaponType }));
  for (const offhandType of ['shield', 'focus', 'quiver']) {
    sources.push(icon({ slot: 'offhand', offhandType }));
  }
  assert.equal(new Set(sources).size, sources.length);
});

test('Quill Rain in the Codex uses the same bow as equipped gear', () => {
  const preview = buildCodexPreviewItem(UNIQUES.find(u => u.id === 'quill_rain'));
  assert.equal(icon(preview), 'assets/items/bow.webp');
  assert.equal(icon(preview), icon({ slot: 'weapon', weaponType: 'bow', mirrored: true }));
});

test('rings keep the same icon in either equipment slot', () => {
  for (const slot of ['ring', 'ring1', 'ring2']) {
    assert.equal(icon({ slot }), 'assets/items/ring.webp');
  }
});

test('empty and unknown bases retain the slot image', () => {
  assert.equal(icon({ slot: 'weapon' }), 'assets/items/weapon.webp');
  assert.equal(icon({ slot: 'offhand', offhandType: 'unknown' }), icon({ slot: 'offhand' }));
});
