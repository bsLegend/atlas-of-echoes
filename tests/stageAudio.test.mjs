import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true }
});
after(() => server.close());
const { soundscape, restoreMix, mix } = await server.ssrLoadModule('/src/render/stageAudio.ts');
const { audio } = await server.ssrLoadModule('/src/render/audio.ts');
const { BIOMES, REALM_BIOMES } = await server.ssrLoadModule('/src/data/biomes.ts');

test('every landscape resolves to shipped audio, including side areas and unknown maps', () => {
  const ids = [...BIOMES, ...Object.values(REALM_BIOMES)].map(b => b.id);
  for (const id of [...ids, 'hideout', 'echo_maw', 'glasswake', 'overrealm', 'unknown']) {
    for (const file of Object.values(soundscape(id))) {
      assert.ok(existsSync('public/assets/audio/' + file + '.mp3'), id);
    }
  }
  assert.deepEqual(soundscape('hideout'), { music: 'haven', ambience: 'sea' });
  assert.equal(soundscape('toxic_sewer', true).music, 'rift');
  assert.equal(soundscape('strand').ambience, 'sea');
  assert.equal(soundscape('echo_pinnacle').ambience, 'deep');
});

test('legacy preferences keep the defaults and channel mutes preserve volume', () => {
  const initial = structuredClone(mix);
  restoreMix(undefined);
  assert.deepEqual(mix, initial);
  restoreMix({ music: { enabled: false, volume: .52 }, ambience: { enabled: 1, volume: -4 } });
  assert.deepEqual(mix.music, { enabled: false, volume: .52 });
  assert.deepEqual(mix.ambience, { enabled: true, volume: 0 });
  assert.deepEqual(mix.effects, initial.effects);
  restoreMix(initial);
});

test('chase drops and imported alerts retain their sample routes', t => {
  const samples = [];
  t.mock.method(audio, '_playSample', name => samples.push(name));
  t.mock.method(audio, '_canPlay', () => true);
  audio.playDrop(5, 0);
  audio.playDrop(4, 1);
  audio.playDivineDrop();
  audio.playCurrencyDrop('annulment');
  assert.deepEqual(samples, ['t0', 't1', 't0', 't1']);
});

test('summon impacts keep the old single bell at tier two', t => {
  const notes = [];
  t.mock.method(audio, '_canPlay', () => true);
  t.mock.method(audio, 'playTransient', () => {});
  t.mock.method(audio, 'playChime', hz => notes.push(hz));
  audio.playDrop(2, null, true);
  assert.deepEqual(notes, [440]);
  audio.playDrop(2);
  assert.equal(notes.length, 3);
});
