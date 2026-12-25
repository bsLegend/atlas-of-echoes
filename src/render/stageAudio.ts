import { audio } from './audio';

export const mix = {
  effects: { enabled: true, volume: 1 },
  playerEffects: { enabled: true, volume: 1 },
  drops: { enabled: true, volume: 1 },
  music: { enabled: true, volume: .38 },
  ambience: { enabled: true, volume: .24 },
};
export function restoreMix(saved: Partial<typeof mix>) {
  for (const key of Object.keys(mix) as (keyof typeof mix)[]) {
    // Older profiles controlled player and drop sounds with Effects. Preserve their current loudness.
    const entry = saved?.[key] ?? (key === 'drops' || key === 'playerEffects' ? saved?.effects : undefined);
    if (typeof entry?.enabled === 'boolean') mix[key].enabled = entry.enabled;
    if (Number.isFinite(entry?.volume)) mix[key].volume = Math.max(0, Math.min(1, entry.volume));
  }
}

export function applyEffects() {
  const level = (key: keyof typeof mix) => mix[key].enabled ? mix[key].volume : 0;
  audio.setEffectsMix(level('effects'), level('playerEffects'), level('drops'));
}

const coast = new Set(['strand', 'beach', 'tropical_island', 'atoll', 'shore', 'underground_sea']);
const enclosed = new Set(['crimson_temple', 'burial_chambers', 'defiled_cathedral', 'toxic_sewer',
  'emberfall_depths', 'breach_domain', 'echo_engine', 'echo_fog', 'echo_pinnacle', 'overrealm']);

export function soundscape(id: string) {
  const home = id === 'hideout';
  return {
    music: home ? 'haven' : null,
    ambience: home || coast.has(id) ? 'sea' : enclosed.has(id) ? 'deep' : 'wind',
  };
}

class Layer {
  track = '';
  request?: AbortController;
  current?: { source: AudioBufferSourceNode, fade: GainNode };
  output?: GainNode;
  level = -1;
  failed = '';
  retryAt = 0;

  update(ctx: AudioContext, name: string | null, level: number) {
    if (!name) {
      if (!this.track) return;
      this.request?.abort();
      this.track = '';
      this.retire(ctx, .12);
      return;
    }
    if (!this.output) {
      this.output = ctx.createGain();
      this.output.connect(audio.master);
    }
    if (level !== this.level) {
      this.level = level;
      this.output.gain.setTargetAtTime(level, ctx.currentTime, .015);
    }
    if (name === this.track || !level) return;
    if (name === this.failed && this.retryAt > performance.now()) return;
    this.request?.abort();
    this.track = name;
    this.request = new AbortController();
    const { signal } = this.request;
    this.load(ctx, name, signal).catch(() => {
      if (signal.aborted) return;
      this.track = '';
      this.failed = name;
      this.retryAt = performance.now() + 30000;
    });
  }

  async load(ctx: AudioContext, name: string, signal: AbortSignal) {
    const response = await fetch('assets/audio/' + name + '.mp3', { signal });
    if (!response.ok) throw new Error('Missing stage audio');
    const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
    if (signal.aborted) return;
    const source = ctx.createBufferSource(), fade = ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    source.connect(fade).connect(this.output);
    source.onended = () => { source.disconnect(); fade.disconnect(); };
    const now = ctx.currentTime;
    fade.gain.setValueAtTime(0, now);
    fade.gain.linearRampToValueAtTime(1, now + 1.4);
    source.start(now);
    this.retire(ctx, 1.4);
    this.current = { source, fade };
  }

  retire(ctx: AudioContext, seconds: number) {
    if (this.current) {
      const now = ctx.currentTime;
      const old = this.current;
      const value = old.fade.gain.value;
      old.fade.gain.cancelScheduledValues(now);
      old.fade.gain.setValueAtTime(value, now);
      old.fade.gain.linearRampToValueAtTime(0, now + seconds);
      old.source.stop(now + seconds + .01);
      this.current = undefined;
    }
  }
}

const music = new Layer(), ambience = new Layer();
let lastId = '', tracks = soundscape(lastId);

export function updateStageAudio(id: string, quiet: boolean) {
  if (!audio.master || audio.ctx.state !== 'running') return;
  if (id !== lastId) {
    lastId = id;
    tracks = soundscape(id);
  }
  const silent = quiet || audio.muted || !audio.volume;
  music.update(audio.ctx, tracks.music, silent || !mix.music.enabled ? 0 : mix.music.volume);
  ambience.update(audio.ctx, tracks.ambience, silent || !mix.ambience.enabled ? 0 : mix.ambience.volume);
}
