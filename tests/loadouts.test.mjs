import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

// Tree canvases are initialized at import time through the save module's UI dependencies.
globalThis.document = { getElementById: () => ({ getContext: () => ({}) }) };
const server = await createServer({
  configFile:false, server:{ middlewareMode:true, hmr:false, ws:false }, optimizeDeps:{ noDiscovery:true },
});
after(() => server.close());
const { activateLoadout, createNewSave, migrateSave } = await server.ssrLoadModule('/src/state/save.ts');
const { ATLAS_QUESTS } = await server.ssrLoadModule('/src/data/atlasTree.ts');
const { runtime, setState } = await server.ssrLoadModule('/src/state/store.ts');
const { selectPactspiritLoadout, toggleLoadoutLink } = await server.ssrLoadModule('/src/ui/modals/gachaModal.ts');

test('Pactspirit controls respect the Atlas lock inside a map', () => {
  const p = createNewSave('ranger');
  setState(p);
  runtime.mode = 'map';
  toggleLoadoutLink();
  assert.equal(p.linkAtlasPactspirits, false);
  p.linkAtlasPactspirits = true;
  assert.equal(selectPactspiritLoadout(2), false);
  assert.equal(p.activeAtlasLoadout, 0);
  assert.equal(p.activePactspiritLoadout, 0);
});

test('older saves keep independent loadouts until linking is enabled', () => {
  const p = createNewSave('ranger');
  delete p.linkAtlasPactspirits;
  p.activePactspiritLoadout = 2;
  migrateSave(p);
  assert.equal(p.linkAtlasPactspirits, false);
  assert.equal(p.activeAtlasLoadout, 0);
  activateLoadout(p, 'atlas', 1);
  assert.equal(p.activePactspiritLoadout, 2);
  activateLoadout(p, 'pactspirits', 0);
  assert.equal(p.activeAtlasLoadout, 1);
});

test('linked selections apply Atlas points and pets in both directions across reloads', () => {
  const p = createNewSave('ranger');
  p.completedAtlasQuests = [ATLAS_QUESTS[0].id];
  p.atlasLoadouts[1].nodes.push('atlas_entry');
  p.pactspiritLoadouts[2].league[0] = 'nyx_breach';
  p.linkAtlasPactspirits = true;
  activateLoadout(p, 'pactspirits', 1);
  assert.equal(p.activeAtlasLoadout, 1);
  assert.deepEqual(p.atlasNodes, ['atlas_origin', 'atlas_entry']);
  const remaining = p.atlasPoints;
  activateLoadout(p, 'atlas', 2);
  assert.equal(p.atlasPoints, remaining + 1);
  assert.equal(p.activePactspiritLoadout, 2);
  assert.equal(p.equippedLeaguePets[0], 'nyx_breach');
  assert.notEqual(p.equippedLeaguePets, p.pactspiritLoadouts[2].league);
  const restored = migrateSave(structuredClone(p));
  assert.equal(restored.linkAtlasPactspirits, true);
  activateLoadout(restored, 'pactspirits', 0);
  assert.equal(restored.activeAtlasLoadout, 0);
  assert.equal(restored.equippedLeaguePets[0], null);
});
