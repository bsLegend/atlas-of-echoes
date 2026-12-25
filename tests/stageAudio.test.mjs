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
    assert.equal(soundscape(id).music, id === 'hideout' ? 'haven' : null);
    for (const file of Object.values(soundscape(id)).filter(Boolean)) {
      assert.ok(existsSync('public/assets/audio/' + file + '.mp3'), id);
    }
  }
  assert.deepEqual(soundscape('hideout'), { music: 'haven', ambience: 'sea' });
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
  restoreMix({ effects: { enabled: false, volume: .36 } });
  assert.deepEqual(mix.drops, mix.effects);
  assert.deepEqual(mix.playerEffects, mix.effects);
  restoreMix({ effects: initial.effects, drops: { enabled: true, volume: .62 } });
  assert.equal(mix.drops.volume, .62);
  restoreMix({ effects: initial.effects, playerEffects: { enabled: false, volume: .22 } });
  assert.deepEqual(mix.playerEffects, { enabled: false, volume: .22 });
  assert.equal(mix.effects.volume, 1);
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

const { COMBAT_CUES, BANK_SIZE, SLOT_SECONDS, projectileCue } = await server.ssrLoadModule('/src/render/combatCues.ts');

test('spell projectiles use their element while ordinary arrows use the bow', () => {
  assert.equal(projectileCue('cold', false), 'frost');
  assert.equal(projectileCue('fire', false), 'fire');
  assert.equal(projectileCue('chaos', false), 'magic');
  assert.equal(projectileCue('phys', true), 'bow');
  assert.equal(projectileCue('light', false), 'light');
  assert.equal(projectileCue('light', true, 'lightning_arrow'), 'lightningArrow');
  assert.equal(projectileCue('phys', true, 'lightning_arrow'), 'lightningArrow');
});

test('each combat cue alternates slots, limits bursts and respects the effects mute', () => {
  assert.ok(existsSync('public/' + audio._sampleUrls.combat.split('?')[0]));
  const offsets = [];
  let time = 0;
  const mixer = {
    ...audio, _combatTakes: new Uint8Array(BANK_SIZE), _lastPlayed: {}, _sampleBuffers: { combat: {} },
    dry: { gain: { value: 1 } }, _nowMs: () => time, _route: () => [], _claimVoice: () => true,
    ctx: {
      currentTime: 0, createGain: () => ({ gain: {} }),
      createBufferSource: () => ({
        playbackRate: {}, connect() {}, start(_now, offset, duration) {
          assert.equal(duration, SLOT_SECONDS);
          offsets.push(Math.round(offset / SLOT_SECONDS));
        }
      })
    }
  };
  mixer.playerEffects = Object.create(mixer);
  for (const key of Object.keys(COMBAT_CUES)) {
    mixer.playCombat(key);
    mixer.playCombat(key);
    time += 350;
    mixer.playCombat(key);
    time += 350;
  }
  mixer.dry.gain.value = 0;
  mixer.playSlam();
  assert.equal(offsets.length, BANK_SIZE * 2);
  assert.deepEqual(offsets.sort((a,b) => a-b), Array.from({length: BANK_SIZE * 2}, (_, i) => i));
});

test('player and enemy slams share a sample but have independent gains and cooldowns', () => {
  const gain = () => ({ gain: { value: 1 } });
  const sends = () => ({ dry: gain(), wet: gain(), delayBus: gain() });
  const heard = [];
  const mixer = {
    ...audio, ...sends(), drops: { ...sends(), samples: gain() },
    _sampleBuffers: { combat: {} }, _lastPlayed: {}, _nowMs: () => 0,
    _strike(key) { heard.push([key, this.dry.gain.value]); }
  };
  mixer.playerEffects = Object.assign(Object.create(mixer), sends());
  mixer.setEffectsMix(.8, .25, .6);
  mixer.playSlam();
  mixer.playEnemySlam();
  mixer.playSlam();
  mixer.setEffectsMix(.8, 0, .6);
  mixer.playBow();
  mixer.playPinnacleWarning();
  mixer.setEffectsMix(0, .25, .6);
  mixer.playVoidBeam();
  mixer.playCrit();
  assert.deepEqual(heard, [['slam', .25], ['slam', .8], ['warning', .8], ['crit', .25]]);
  assert.equal(mixer.drops.samples.gain.value, .6);
  assert.equal(mixer.playerEffects.wet.gain.value, .25);
  assert.equal(mixer.delayBus.gain.value, 0);
});
