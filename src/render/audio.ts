import { BANK_SIZE, COMBAT_CUES, SLOT_SECONDS, type CombatCue } from './combatCues';
import { CURRENCIES, shouldPlayCurrencySound } from '../data/currencies';

export const PULL_TIMING = { descent: 0.55, turn: 1.85, crack: 2.2, upgrade: 2.28, hit: 2.65, flash: 2.7, reveal: 3.15, stagger: 0.07 };

export const audio = {
  ctx:null, playerEffects:null, drops:null, master:null, dry:null, wet:null, delayBus:null, reverb:null, comp:null, limiter:null,
  toneLow:null, toneHigh:null, shaper:null, noiseBuf:null, decayNoiseBuf:null,
  muted:false, volume:0.75,
  _lastPlayed: Object.create(null), _voiceEnds: [],
  _sampleBuffers: Object.create(null) as Record<string, AudioBuffer | null>,
  _samplePromises: Object.create(null) as Record<string, Promise<AudioBuffer | null> | null>,
  _combatTakes: new Uint8Array(BANK_SIZE),
  _combatRetryAt: 0,
  _sampleUrls: { combat: 'assets/audio/combat.mp3?v=3', t0: 'assets/audio/T0.mp3', t1: 'assets/audio/T1.mp3' } as Record<string, string>,
  _nowMs() { return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now(); },
  _canPlay(key, minGapMs = 55) {
    const now = this._nowMs();
    const prev = this._lastPlayed[key];
    if (prev !== undefined && (now - prev) < minGapMs) return false;
    this._lastPlayed[key] = now;
    return true;
  },
  _claimVoice(endTime, priority = 'normal') {
    if (!this.ctx) return false;
    const now = this.ctx.currentTime || 0;
    const ends = this._voiceEnds;
    let write = 0;
    for (let i = 0; i < ends.length; i++) {
      if (ends[i] > now) ends[write++] = ends[i];
    }
    ends.length = write;
    const limit = priority === 'high' ? 64 : priority === 'normal' ? 28 : 12;
    if (ends.length >= limit) return false;
    ends.push(endTime);
    return true;
  },
  _cleanup(src, nodes = []) {
    if (!src) return;
    src.onended = () => {
      for (let i = 0; i < nodes.length; i++) {
        try { if (nodes[i] && typeof nodes[i].disconnect === 'function') nodes[i].disconnect(); } catch(e) {}
      }
    };
  },
  resetLimits() {
    this._lastPlayed = Object.create(null);
    this._voiceEnds.length = 0;
  },
  init() {
    if (this.ctx) { if (this.ctx.state==='suspended') this.ctx.resume().catch(()=>{}); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const sr = this.ctx.sampleRate || 44100;

      // Master Warmth, Compression & Brickwall Limiting Chain (prevents harsh clipping on AoE bursts)
      this.toneLow = this.ctx.createBiquadFilter();
      this.toneLow.type = 'lowshelf'; this.toneLow.frequency.value = 130; this.toneLow.gain.value = 2.0;
      this.toneHigh = this.ctx.createBiquadFilter();
      this.toneHigh.type = 'highshelf'; this.toneHigh.frequency.value = 6200; this.toneHigh.gain.value = -3.5;

      this.comp = this.ctx.createDynamicsCompressor();
      if (this.comp.threshold) {
        this.comp.threshold.value = -16; this.comp.knee.value = 18;
        this.comp.ratio.value = 5; this.comp.attack.value = 0.003; this.comp.release.value = 0.14;
      }
      this.limiter = this.ctx.createDynamicsCompressor();
      if (this.limiter.threshold) {
        this.limiter.threshold.value = -2.5; this.limiter.knee.value = 3;
        this.limiter.ratio.value = 20; this.limiter.attack.value = 0.001; this.limiter.release.value = 0.08;
      }
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;

      let warmOut = this.comp;
      if (this.ctx.createWaveShaper) {
        this.shaper = this.ctx.createWaveShaper();
        const curve = new Float32Array(256);
        for (let i = 0; i < 256; i++) {
          const x = (i * 2) / 255 - 1;
          curve[i] = Math.tanh(x * 1.08);
        }
        this.shaper.curve = curve;
        this.comp.connect(this.shaper);
        warmOut = this.shaper;
      }
      this.toneLow.connect(this.toneHigh);
      this.toneHigh.connect(this.comp);
      warmOut.connect(this.limiter);
      this.limiter.connect(this.master);
      this.master.connect(this.ctx.destination);

      this.dry = this.ctx.createGain(); this.dry.gain.value = 0.72;
      this.dry.connect(this.toneLow);

      // Pre-baked reusable noise buffers (zero per-hit GC / AudioBuffer allocation glitches)
      const nLen = Math.max(1024, Math.floor(sr * 1.0));
      this.noiseBuf = this.ctx.createBuffer(1, nLen, sr);
      const nd = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < nLen; i++) nd[i] = Math.random() * 2 - 1;

      const dnLen = Math.max(512, Math.floor(sr * 0.2));
      this.decayNoiseBuf = this.ctx.createBuffer(1, dnLen, sr);
      const dnd = this.decayNoiseBuf.getChannelData(0);
      for (let i = 0; i < dnLen; i++) dnd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / dnLen, 2.2);

      // Damped Stereo Cathedral Convolution Reverb (2.6s)
      this.wet = this.ctx.createGain(); this.wet.gain.value = 0.38;
      this.reverb = this.ctx.createConvolver();
      // Dry sound is available immediately, even when workers are blocked.
      try {
        const worker = new Worker(new URL('./reverb.worker.ts', import.meta.url), { type:'module' });
        worker.onmessage = ({ data: channels }: MessageEvent<Float32Array<ArrayBuffer>[]>) => {
          worker.terminate();
          const buf = this.ctx.createBuffer(2, channels[0].length, sr);
          channels.forEach((samples, ch) => buf.copyToChannel(samples, ch));
          this.reverb.buffer = buf;
        };
        worker.onerror = () => worker.terminate();
        worker.postMessage(sr);
      } catch { /* Continue without reverb. */ }
      this.wet.connect(this.reverb);
      this.reverb.connect(this.toneLow);

      // Subtle Filtered Stereo Echo Bus for High-Tier Loot
      this.delayBus = this.ctx.createGain(); this.delayBus.gain.value = 0.22;
      if (this.ctx.createDelay) {
        const dNode = this.ctx.createDelay(1.0);
        dNode.delayTime.value = 0.24;
        const fb = this.ctx.createGain(); fb.gain.value = 0.28;
        const df = this.ctx.createBiquadFilter(); df.type = 'lowpass'; df.frequency.value = 2200;
        this.delayBus.connect(dNode);
        dNode.connect(df);
        df.connect(fb);
        fb.connect(dNode);
        df.connect(this.wet);
        df.connect(this.toneLow);
      } else {
        this.delayBus.connect(this.wet);
      }
      // Separate dry, reverb and echo sends before the shared compressor.
      // Inherit the context, voice limits and buffers without duplicating them.
      const send = (target: AudioNode) => {
        const gain = this.ctx.createGain();
        gain.connect(target);
        return gain;
      };
      const channel = () => Object.assign(Object.create(this), {
        dry: send(this.dry), wet: send(this.wet), delayBus: send(this.delayBus)
      });
      this.playerEffects = channel();
      this.drops = channel();
      this.drops.samples = send(this.master);
      this.dry = send(this.dry);
      this.wet = send(this.wet);
      this.delayBus = send(this.delayBus);
      this._loadSample('t0');
      this._loadSample('t1');
      this._loadSample('combat');
    } catch(e) {}
  },
  _loadSample(key: string): Promise<AudioBuffer | null> {
    const url = this._sampleUrls[key];
    if (!url || !this.ctx || typeof fetch !== 'function') return Promise.resolve(null);
    if (this._sampleBuffers[key]) return Promise.resolve(this._sampleBuffers[key]);
    if (this._samplePromises[key]) return this._samplePromises[key];
    const p = fetch(url)
      .then(res => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then(buf => this.ctx.decodeAudioData(buf.slice(0)))
      .then(decoded => {
        this._sampleBuffers[key] = decoded;
        return decoded;
      })
      .catch(() => {
        this._samplePromises[key] = null;
        return null;
      });
    this._samplePromises[key] = p;
    return p;
  },
  _playSample(key: string, fallbackFn?: () => void) {
    if (this.muted) return;
    this.init();
    const url = this._sampleUrls[key];
    const buf = this._sampleBuffers[key];
    if (this.ctx && buf) {
      const now = this.ctx.currentTime || 0;
      const dur = Math.max(0.1, buf.duration || 1.0);
      if (!this._claimVoice(now + dur + 0.05, 'high')) return;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(1.0, now);
      src.connect(g);
      g.connect(this.drops?.samples || this.master || this.ctx.destination);
      this._cleanup(src, [src, g]);
      src.start(now);
      return;
    }
    if (this.ctx) this._loadSample(key);
    if (url && typeof Audio === 'function') {
      try {
        const el = new Audio(url);
        el.volume = (this.drops?.samples.gain.value ?? 1) * Math.max(0, Math.min(1, typeof this.volume === 'number' ? this.volume : 0.75));
        const playRes = el.play();
        if (playRes && typeof playRes.catch === 'function') {
          playRes.catch(() => { fallbackFn?.(); });
        }
        return;
      } catch (e) {}
    }
    fallbackFn?.();
  },
  setEffectsMix(effects: number, player: number, drops: number) {
    if (!this.drops) return;
    for (const bus of ['dry', 'wet', 'delayBus'] as const) {
      this[bus].gain.value = effects;
      this.playerEffects[bus].gain.value = player;
      this.drops[bus].gain.value = drops;
    }
    this.drops.samples.gain.value = drops;
  },
  setVolume(v) { this.volume = v; if (this.master) this.master.gain.value = this.muted ? 0 : v; },
  _route(node, wetMix = 0.5, delayMix = 0, pan = 0) {
    const aux = [];
    let src = node;
    if (pan !== 0 && this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      src.connect(p);
      aux.push(p);
      src = p;
    }
    src.connect(this.dry);
    if (wetMix > 0 && this.wet) {
      const wg = this.ctx.createGain(); wg.gain.value = wetMix;
      src.connect(wg); wg.connect(this.wet);
      aux.push(wg);
    }
    if (delayMix > 0 && this.delayBus) {
      const dg = this.ctx.createGain(); dg.gain.value = delayMix;
      src.connect(dg); dg.connect(this.delayBus);
      aux.push(dg);
    }
    return aux;
  },
  playTransient(kind = 'velvet', vol = 0.08, delay = 0, pan = 0, priority = 'normal') {
    if (this.muted) return; this.init(); if (!this.ctx) return;
    const now = this.ctx.currentTime || 0;
    const t = Math.max(now, now + delay);
    const dur = kind === 'shimmer' ? 0.14 : 0.045;
    if (!this._claimVoice(t + dur + 0.04, priority)) return;
    const src = this.ctx.createBufferSource();
    src.buffer = kind === 'shimmer' ? (this.noiseBuf || this.decayNoiseBuf) : (this.decayNoiseBuf || this.noiseBuf);
    const flt = this.ctx.createBiquadFilter();
    flt.type = kind === 'shimmer' ? 'bandpass' : 'lowpass';
    flt.frequency.setValueAtTime(kind === 'shimmer' ? 4400 : kind === 'wood' ? 900 : 1800, t);
    flt.Q.value = kind === 'shimmer' ? 2.2 : 0.9;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt); flt.connect(g);
    const aux = this._route(g, kind === 'shimmer' ? 0.60 : 0.22, 0, pan);
    this._cleanup(src, [src, flt, g, ...aux]);
    const offset = kind === 'shimmer' ? Math.random() * 0.45 : 0;
    src.start(t, offset, dur + 0.02); src.stop(t + dur + 0.02);
  },
  playChime(freq, dur, vol = 0.14, opts: Record<string, any> = {}) {
    if (this.muted) return; this.init(); if (!this.ctx) return;
    const { wet = 0.6, delay = 0, delaySend = 0, pan = 0, partial = 2.0, partialVol = 0.35, detune = 3.5, cutoffMult = 5.5, priority = 'normal' } = opts;
    const now = this.ctx.currentTime || 0;
    const t = Math.max(now, now + delay);
    const safeDur = Math.max(0.03, dur);
    if (!this._claimVoice(t + safeDur + 0.06, priority)) return;
    const o1 = this.ctx.createOscillator(), o2 = this.ctx.createOscillator(), o3 = this.ctx.createOscillator();
    o1.type = 'triangle'; o2.type = 'sine'; o3.type = 'sine';
    o1.frequency.setValueAtTime(freq, t);
    o2.frequency.setValueAtTime(freq * (1 + detune / 1200), t);
    o3.frequency.setValueAtTime(freq * partial, t);

    const g1 = this.ctx.createGain(), g2 = this.ctx.createGain(), g3 = this.ctx.createGain();
    g1.gain.value = 0.65; g2.gain.value = 0.55; g3.gain.value = partialVol;

    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass'; flt.Q.value = 1.2;
    flt.frequency.setValueAtTime(Math.min(11000, freq * cutoffMult), t);
    flt.frequency.exponentialRampToValueAtTime(Math.max(160, freq * 1.45), t + safeDur * 0.85);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(vol, t + 0.010);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol * 0.32), t + safeDur * 0.35);
    env.gain.exponentialRampToValueAtTime(0.0001, t + safeDur);

    o1.connect(g1); o2.connect(g2); o3.connect(g3);
    g1.connect(flt); g2.connect(flt); g3.connect(flt);
    flt.connect(env);
    const aux = this._route(env, wet, delaySend, pan);
    this._cleanup(o1, [o1, o2, o3, g1, g2, g3, flt, env, ...aux]);
    [o1, o2, o3].forEach(o => { o.start(t); o.stop(t + safeDur + 0.06); });
  },
  playSubImpact(f1, f2, dur, vol = 0.24, delay = 0, priority = 'normal') {
    if (this.muted) return; this.init(); if (!this.ctx) return;
    const now = this.ctx.currentTime || 0;
    const t = Math.max(now, now + delay);
    const safeDur = Math.max(0.04, dur);
    if (!this._claimVoice(t + safeDur + 0.05, priority)) return;
    const o1 = this.ctx.createOscillator(), o2 = this.ctx.createOscillator();
    o1.type = 'sine'; o2.type = 'triangle';
    o1.frequency.setValueAtTime(f1, t); o1.frequency.exponentialRampToValueAtTime(Math.max(24, f2), t + safeDur * 0.75);
    o2.frequency.setValueAtTime(f1 * 1.5, t); o2.frequency.exponentialRampToValueAtTime(Math.max(36, f2 * 1.5), t + safeDur * 0.5);
    const flt = this.ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 320;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, t + safeDur);
    o1.connect(flt); o2.connect(flt); flt.connect(g);
    const aux = this._route(g, 0.22, 0, 0);
    this._cleanup(o1, [o1, o2, flt, g, ...aux]);
    o1.start(t); o2.start(t); o1.stop(t + safeDur + 0.05); o2.stop(t + safeDur + 0.05);
  },
  playChoirPad(freqs, dur, vol = 0.08, delay = 0, priority = 'high') {
    if (this.muted) return; this.init(); if (!this.ctx) return;
    const now = this.ctx.currentTime || 0;
    const t = Math.max(now, now + delay);
    const safeDur = Math.max(0.08, dur);
    freqs.forEach((f, idx) => {
      if (!this._claimVoice(t + safeDur + 0.06, priority)) return;
      const pan = freqs.length > 1 ? ((idx / (freqs.length - 1)) * 1.2 - 0.6) : 0;
      const o1 = this.ctx.createOscillator(), o2 = this.ctx.createOscillator();
      o1.type = 'sawtooth'; o2.type = 'triangle';
      o1.frequency.setValueAtTime(f, t); o2.frequency.setValueAtTime(f * 1.003, t);
      const flt = this.ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.Q.value = 0.8;
      flt.frequency.setValueAtTime(f * 1.4, t);
      flt.frequency.linearRampToValueAtTime(f * 3.2, t + safeDur * 0.35);
      flt.frequency.exponentialRampToValueAtTime(f * 1.2, t + safeDur);
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(vol, t + safeDur * 0.22);
      env.gain.exponentialRampToValueAtTime(0.0001, t + safeDur);
      o1.connect(flt); o2.connect(flt); flt.connect(env);
      const aux = this._route(env, 0.85, 0.22, pan);
      this._cleanup(o1, [o1, o2, flt, env, ...aux]);
      o1.start(t); o2.start(t); o1.stop(t + safeDur + 0.06); o2.stop(t + safeDur + 0.06);
    });
  },
  playNoise(dur, freq, q = 1.4, type = 'bandpass', vol = 0.11, priority = 'low') {
    if (this.muted) return; this.init(); if (!this.ctx || !this.noiseBuf) return;
    const t = this.ctx.currentTime || 0;
    const safeDur = Math.max(0.025, Math.min(0.6, dur));
    if (!this._claimVoice(t + safeDur + 0.04, priority)) return;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const flt = this.ctx.createBiquadFilter(); flt.type = type; flt.frequency.setValueAtTime(freq, t); flt.Q.value = q;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + safeDur);
    src.connect(flt); flt.connect(g);
    const aux = this._route(g, 0.22, 0, 0);
    this._cleanup(src, [src, flt, g, ...aux]);
    const offset = Math.random() * 0.35;
    src.start(t, offset, safeDur + 0.02); src.stop(t + safeDur + 0.02);
  },
  playCurrencyDrop(id: string) {
    if (id === 'annulment' || id === 'essence') this.playT1Drop();
    else if (shouldPlayCurrencySound(id)) this.playDrop(CURRENCIES[id].tier);
  },
  playItemUse(tier = 4) {
    this.playDrop(Math.min(tier, 4), null, true);
  },
  playTreeNode(tier: number) {
    this._dropCue(tier);
  },
  playDrop(tier, uniqueTier = null, original = false) {
    // Item use and the summon cutscene use the effects channel.
    const mixer = original ? this : this.drops ?? this;
    if (mixer.dry?.gain.value !== 0) mixer._dropCue(tier, uniqueTier, original);
  },
  _dropCue(tier, uniqueTier = null, original = false) {
    if (uniqueTier === true) uniqueTier = 2;
    const isHighPriority = tier >= 4 || uniqueTier === 0 || uniqueTier === 1;
    if (!this._canPlay(`drop_${tier}_${uniqueTier ?? 'c'}`, isHighPriority ? 40 : 65)) return;
    if (uniqueTier === 0) {
      this.playT0Drop();
      return;
    }
    if (uniqueTier === 1) {
      this.playT1Drop();
      return;
    }
    if (uniqueTier === 2) {
      // T2 RARE UNIQUE: Woody knock + warm bronze 2-tone bell
      this.playSubImpact(120, 52, 0.55, 0.19, 0, 'normal');
      this.playTransient('wood', 0.07, 0, 0, 'normal');
      this.playChime(293.66, 1.15, 0.14, { wet:0.72, delaySend:0.2, pan:-0.25, priority:'normal' });
      this.playChime(440.00, 1.25, 0.13, { wet:0.76, delaySend:0.24, delay:0.07, pan:0.25, priority:'normal' });
      return;
    }
    if (uniqueTier === 3) {
      // T3 UNIQUE: Clean warm bronze chime
      this.playTransient('wood', 0.06, 0, 0, 'normal');
      this.playChime(261.63, 0.9, 0.12, { wet:0.62, pan:-0.15, priority:'normal' });
      this.playChime(392.00, 0.9, 0.10, { wet:0.68, delay:0.05, pan:0.15, priority:'normal' });
      return;
    }

    // Summons keep their original voicing. Ordinary drops progress from
    // a short metal double strike to a wider, sustained glass interval.
    if (!original && tier >= 1 && tier <= 3) {
      const pitch = tier === 1 ? 784 : tier === 2 ? 587.33 : 392;
      const duration = tier === 1 ? .19 : tier === 2 ? .38 : .74;
      this.playTransient('wood', .065, 0, -.12);
      this.playChime(pitch, duration, .055 + tier*.018, { partial:2.71, wet:.16*tier, pan:-.16 });
      this.playChime(pitch * (tier === 1 ? 2.03 : 1.5), duration*.9, .026*tier,
        { partial:3.13, delay:.025*tier, pan:.2, wet:.2*tier, delaySend:tier === 3 ? .16 : 0 });
      if (tier === 3) this.playSubImpact(142, 60, .29, .14);
      return;
    }
    if (tier === 0) {
      this.playTransient('velvet', 0.03, 0, 0, 'normal');
      this.playChime(1480, 0.08, 0.03, { wet:0.15, cutoffMult:2.5, priority:'normal' });
    } else if (tier === 1) {
      this.playTransient('wood', 0.045, 0, 0, 'normal');
      this.playChime(659.25, 0.22, 0.07, { wet:0.35, cutoffMult:3.2, priority:'normal' });
    } else if (tier === 2) {
      this.playTransient('wood', 0.06, 0, 0, 'normal');
      this.playChime(440, 0.45, 0.10, { wet:0.52, cutoffMult:3.6, priority:'normal' });
    } else if (tier === 3) {
      this.playSubImpact(135, 62, 0.35, 0.15, 0, 'normal');
      this.playTransient('velvet', 0.07, 0, 0, 'normal');
      this.playChime(392.00, 0.72, 0.12, { wet:0.65, delaySend:0.16, pan:-0.2, priority:'normal' });
      this.playChime(587.33, 0.80, 0.11, { wet:0.70, delaySend:0.20, delay:0.075, pan:0.2, priority:'normal' });
    } else if (tier === 4) {
      this.playSubImpact(118, 46, 0.62, 0.21, 0, 'high');
      this.playTransient('shimmer', 0.07, 0, 0, 'high');
      [220, 329.63, 440, 554.37].forEach((f, i) =>
        this.playChime(f, 1.15, 0.12, { wet:0.80, delaySend:0.28, delay:i*0.045, pan:(i-1.5)*0.28, priority:'high' })
      );
    } else if (tier >= 5) {
      this.playDivineDrop();
    }
  },
  _playT1SynthFallback() {
    this.playSubImpact(105, 42, 0.85, 0.24, 0, 'high');
    this.playTransient('velvet', 0.08, 0, 0, 'high');
    [164.81, 246.94, 329.63, 415.30].forEach((f, i) =>
      this.playChime(f, 1.45, 0.13, { wet:0.82, delaySend:0.28, delay:i*0.045, pan:(i-1.5)*0.3, priority:'high' })
    );
  },
  _playDivineSynthFallback() {
    this.playSubImpact(110, 34, 1.25, 0.34, 0, 'high');
    this.playTransient('shimmer', 0.12, 0.015, 0, 'high');
    [587.33, 880.00, 1174.66, 1479.98, 1760.00].forEach((f, i) =>
      this.playChime(f, 1.85, 0.15 - i*0.012, { wet:0.90, delaySend:0.42, delay:0.015 + i*0.055, pan:(i-2)*0.28, partial:2.0, partialVol:0.35, priority:'high' })
    );
    this.playChoirPad([293.66, 440.00, 587.33, 739.99], 1.75, 0.062, 0.05, 'high');
  },
  playT0Drop() {
    if (this.drops?.samples.gain.value === 0 || !this._canPlay('t0_drop', 40)) return;
    this._playSample('t0', () => (this.drops ?? this)._playDivineSynthFallback());
  },
  playSolidRiver() {
    if (this.drops?.dry.gain.value === 0) return;
    const mixer = this.drops ?? this;
    this.playT0Drop();
    mixer.playNoise(1.25, 490, 0.9, 'lowpass', 0.18, 'high');
    mixer.playSubImpact(135, 38, 0.8, 0.22, 0.9, 'high');
    [987.77,1479.98,1975.53].forEach((hz,i) =>
      mixer.playChime(hz, 1.4, 0.075, {delay:0.6+i*0.16, wet:0.82, pan:(i-1)*0.45, priority:'high'}));
  },
  playT1Drop() {
    if (this.drops?.samples.gain.value === 0 || !this._canPlay('t1_drop', 40)) return;
    this._playSample('t1', () => (this.drops ?? this)._playT1SynthFallback());
  },
  playDivineDrop() {
    this.playT0Drop();
  },
  playPetProc() {
    if (!this._canPlay('pet', 120)) return;
    this.playChime(1046.50, 0.22, 0.055, { wet:0.55, cutoffMult:3.5, pan:-0.18, priority:'normal' });
    this.playChime(1567.98, 0.26, 0.048, { wet:0.60, delay:0.055, cutoffMult:3.6, pan:0.18, priority:'normal' });
  },
  _jit() { return 0.94 + Math.random() * 0.12; },
  playSceneSlam() {
    if (!this._canPlay('slam', 65)) return;
    this.playSubImpact(115*this._jit(), 36, .24, .20, 0, 'low');
    this.playNoise(.16, 360, .7, 'lowpass', .12, 'low');
  },
  playCombat(key: CombatCue, owner: 'player' | 'enemy' = 'player') {
    const channel = owner === 'player' ? this.playerEffects : this;
    if (this.muted || !this.volume || !channel?.dry?.gain.value) return;
    const cue = COMBAT_CUES[key];
    // A player's attack must not suppress a simultaneous enemy telegraph.
    if (!this._canPlay(owner + '_' + key, cue.gap)) return;
    const bank = this._sampleBuffers.combat;
    if (!bank) {
      // Only replay a cold-start request if the attack is still on screen.
      const requested = this._nowMs();
      if (requested < this._combatRetryAt) return;
      this._loadSample('combat').then(buffer => {
        if (!buffer) this._combatRetryAt = this._nowMs() + 15000;
        if (buffer && this._nowMs() - requested < 120 && !this.muted) channel._strike(key, buffer);
      });
      return;
    }
    channel._strike(key, bank);
  },
  _strike(key: CombatCue, bank: AudioBuffer) {
    const ctx: AudioContext = this.ctx;
    const { slot, level } = COMBAT_CUES[key];
    const urgent = key === 'warning' || key === 'beam';
    const take = this._combatTakes[slot];
    // Alternate performances and stagger pitch without consuming gameplay RNG.
    const rate = urgent ? 1 : [.96, 1.025, 1.06, .94, 1, 1.04][take % 6];
    const now = ctx.currentTime;
    // Proc storms give way to casts. Boss warnings retain the high-priority reserve.
    const secondary = key === 'trigger' || key === 'ash' || key === 'shatter';
    if (!this._claimVoice(now + SLOT_SECONDS / rate, urgent ? 'high' : secondary ? 'low' : 'normal')) return;
    this._combatTakes[slot]++;
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = bank;
    source.playbackRate.value = rate;
    gain.gain.value = level;
    source.connect(gain);
    const aux = this._route(gain, urgent ? .32 : .15, 0, urgent ? 0 : (take % 2 ? .11 : -.11));
    this._cleanup(source, [source, gain, ...aux]);
    source.start(now, (slot + (take % 2) * BANK_SIZE) * SLOT_SECONDS, SLOT_SECONDS);
  },
  playSlam() { this.playCombat('slam'); },
  playEnemySlam() { this.playCombat('slam', 'enemy'); },
  playBow() { this.playCombat('bow'); },
  playLightning() { this.playCombat('light'); },
  playShatter() { this.playCombat('shatter'); },
  playCrit() { this.playCombat('crit'); },
  playDash() { this.playCombat('dash'); },
  playFrostCast() { this.playCombat('frost'); },
  playKnifeFan() { this.playCombat('knife'); },
  playFire() { this.playCombat('fire'); },
  playMagic() { this.playCombat('magic'); },
  playTotem() { this.playCombat('totem'); },
  playBrand() { this.playCombat('brand'); },
  playRecall() { this.playCombat('recall'); },
  playPenance() { this.playCombat('penance'); },
  playWindBurst() { this.playCombat('wind'); },
  playCoC() { this.playCombat('trigger'); },
  playAshBurn() { this.playCombat('ash'); },
  playHammerCharge() { this.playCombat('charge'); },
  playVoidBeam() { this.playCombat('beam', 'enemy'); },
  playPinnacleWarning() { this.playCombat('warning', 'enemy'); },
  playAscendancy() {
    this.playSubImpact(98, 42, 1.5, 0.26, 0, 'high');
    [146.83, 220, 293.66, 369.99, 440, 587.33].forEach((f,i) =>
      this.playChime(f, 2.8, 0.12, { wet:0.94, delay:i*0.095, pan:(i-2.5)*0.14, priority:'high' }));
  },
  playLevelUp()   { if (!this._canPlay('lvl', 120)) return; this.playSubImpact(104, 48, 0.95, 0.22, 0, 'high'); [261.6,329.6,392,523.3,659.3].forEach((f,i)=>this.playChime(f, 1.15, 0.10, { wet:0.75, delay:i*0.06, pan:(i-2)*0.22, priority:'high' })); },
  playDeliriumStart() {
    this.playChoirPad([73.42, 110, 155.56], 2.4, 0.045, 0, 'high');
    [1760, 2489, 3729, 1244, 880].forEach((f,i)=>this.playChime(f, 1.15, 0.055, { wet:0.85, delay:i*0.036 }));
  },
  playDeliriumTierUp() {
    if (!this._canPlay('delirium', 150)) return;
    [740, 1109].forEach((f,i)=>this.playChime(f, 0.85, 0.06, { wet:0.65, delay:i*0.08 }));
  },
  playDeliriumEnd() {
    [622, 466, 311].forEach((f,i)=>this.playChime(f, 2, 0.08/(i+1), { wet:0.95, delay:i*0.23 }));
  },
  playBreachOpen(){ if (!this._canPlay('breach', 120)) return; this.playSubImpact(84, 34, 0.9, 0.24, 0, 'high'); this.playChoirPad([174.61, 207.65, 261.63], 1.1, 0.048, 0.02, 'high'); },
  playAbyssCrack(){ if (!this._canPlay('abyss', 120)) return; this.playSubImpact(96, 30, 0.75, 0.24, 0, 'high'); this.playNoise(0.24, 520, 0.9, 'lowpass', 0.14, 'high'); },
  playRitualBell(){ if (!this._canPlay('ritual', 120)) return; this.playSubImpact(92, 40, 0.85, 0.22, 0, 'high'); this.playChime(196, 1.5, 0.14, { wet:0.85, partial:2.41, priority:'high' }); this.playChime(293.66, 1.3, 0.10, { wet:0.85, delay:0.08, priority:'high' }); },
  playExpeditionFuse(){ if (!this._canPlay('exp_fuse', 120)) return; this.playNoise(0.28, 2200, 1.4, 'bandpass', 0.10, 'high'); this.playChime(440, 0.45, 0.08, { wet:0.55, priority:'normal' }); },
  playExpeditionBlast(){ if (!this._canPlay('exp_blast', 90)) return; this.playSubImpact(98, 28, 0.55, 0.28, 0, 'high'); this.playNoise(0.22, 420, 0.85, 'lowpass', 0.16, 'high'); this.playChime(329.63, 0.42, 0.07, { wet:0.50, delay:0.04, priority:'normal' }); },
  playAfterlightLantern(){ if (!this._canPlay('al_lant', 120)) return; this.playSubImpact(88, 36, 0.72, 0.20, 0, 'high'); [392.0, 493.88, 587.33].forEach((f,i)=>this.playChime(f, 0.9, 0.08, { wet:0.75, delay:i*0.07, priority:'high' })); },
  playAfterlightBell(){ if (!this._canPlay('al_bell', 110)) return; this.playSubImpact(94, 40, 0.85, 0.22, 0, 'high'); this.playChime(293.66, 1.35, 0.11, { wet:0.85, partial:2.0, priority:'high' }); this.playChime(587.33, 1.15, 0.09, { wet:0.85, delay:0.09, priority:'high' }); },
  playAuraToggle(on){ if (!this._canPlay('aura', 60)) return; this.playChime(on ? 523.25 : 329.63, 0.28, 0.075, { wet:0.45, priority:'normal' }); },
  playShrineClaim(){ if (!this._canPlay('shrine_claim', 120)) return; this.playSubImpact(100, 38, 0.85, 0.22, 0, 'high'); [392.0, 493.88, 587.33, 783.99].forEach((f,i)=>this.playChime(f, 1.0, 0.09, { wet:0.78, delay:i*0.055, priority:'high' })); },
  playStrongboxOpen(){ if (!this._canPlay('box_open', 120)) return; this.playSubImpact(88, 32, 0.85, 0.26, 0, 'high'); this.playNoise(0.20, 640, 1.1, 'bandpass', 0.14, 'high'); this.playChime(220, 0.7, 0.10, { wet:0.6, partial:1.5, delay:0.06, priority:'high' }); },
  playStrongboxUnlock(){ if (!this._canPlay('box_unlock', 120)) return; this.playSubImpact(110, 44, 0.9, 0.22, 0, 'high'); [329.63, 440, 523.25, 659.25].forEach((f,i)=>this.playChime(f, 0.95, 0.095, { wet:0.72, delay:i*0.05, priority:'high' })); },
  playOutlawSiren(){ if (!this._canPlay('ol_siren', 180)) return; this.playSubImpact(92, 34, 0.85, 0.24, 0, 'high'); this.playChime(587.33, 0.35, 0.09, { wet:0.5, priority:'high' }); this.playChime(440, 0.45, 0.09, { wet:0.55, delay:0.12, priority:'high' }); },
  playOutlawCachePop(){ if (!this._canPlay('ol_cache', 110)) return; this.playSubImpact(106, 42, 0.72, 0.20, 0, 'high'); [523.25, 659.25, 783.99, 1046.5].forEach((f,i)=>this.playChime(f, 0.75, 0.085, { wet:0.65, delay:i*0.045, priority:'high' })); },
  playSequenceCraft(){ if (!this._canPlay('seq_craft', 120)) return; this.playSubImpact(116, 44, 0.75, 0.20, 0, 'high'); [440, 554.37, 659.25, 880].forEach((f,i)=>this.playChime(f, 0.85, 0.09, { wet:0.72, delay:i*0.05, priority:'high' })); },
  playMirrorReflect(){ if (!this._canPlay('mist_ref', 140)) return; this.playSubImpact(124, 48, 0.85, 0.22, 0, 'high'); this.playNoise(0.26, 4200, 1.4, 'highpass', 0.14, 'high'); [659.25, 880, 1174.66, 1567.98].forEach((f,i)=>this.playChime(f, 1.15, 0.095, { wet:0.85, delay:i*0.045, priority:'high' })); },
  playDeepEchoDrop() {
    if (this.drops?.dry.gain.value === 0 || !this._canPlay('deep_drop', 140)) return;
    const mixer = this.drops ?? this;
    mixer.playSubImpact(72, 30, 1.1, 0.22, 0, 'high');
    [440, 659.25, 987.77, 1318.51].forEach((f,i) =>
      mixer.playChime(f, 1.7, 0.10, { wet:0.92, delay:i*0.11, priority:'high' }));
  },
  playDeepEchoAwakening(){ if (!this._canPlay('deep_wake', 1000)) return; this.playSubImpact(52, 17, 2.8, 0.42, 0.12, 'high'); this.playSubImpact(38, 15, 3.4, 0.30, 0.34, 'high'); this.playNoise(1.4, 160, 0.8, 'lowpass', 0.24, 'high'); this.playChoirPad([73.42, 110, 146.83, 174.61], 4.2, 0.075, 0.6, 'high'); },
  playPinnacleRoar(){ if (!this._canPlay('pin_roar', 800)) return; this.playSubImpact(64, 20, 2.2, 0.38, 0, 'high'); this.playNoise(1.1, 240, 0.9, 'lowpass', 0.22, 'high'); this.playChoirPad([55, 82.41, 116.54, 155.56], 2.6, 0.07, 0.4, 'high'); },
  playPinnacleFall(){ if (!this._canPlay('pin_fall', 1000)) return; this.playSubImpact(46, 14, 3.6, 0.46, 0.12, 'high'); this.playNoise(1.8, 140, 0.8, 'lowpass', 0.22, 'high'); [73.42, 110, 138.59].forEach((f,i)=>this.playChime(f, 4.5, 0.15, { wet:1, delay:0.2+i*0.5, priority:'high' })); this.playChoirPad([36.71, 55, 77.78, 110], 5.5, 0.075, 0.9, 'high'); },
  playVolatileDestroy(){ if (!this._canPlay('vol_dest', 140)) return; this.playSubImpact(64, 22, 0.95, 0.26, 0, 'high'); this.playNoise(0.32, 360, 0.9, 'lowpass', 0.20, 'high'); this.playChime(146.83, 0.7, 0.10, { wet:0.55, delay:0.05, priority:'high' }); },
  playVolatileSuccess(){ if (!this._canPlay('vol_succ', 140)) return; this.playSubImpact(112, 44, 0.9, 0.24, 0, 'high'); [293.66, 440, 587.33, 880].forEach((f,i)=>this.playChime(f, 1.05, 0.10, { wet:0.78, delay:i*0.05, priority:'high' })); }
};

/** Each summon owns its gain sends, so skipping never mutes other game sounds. */
export function startPullAudio(tier: number, fakeOut: boolean) {
  if (audio.muted || audio.volume <= 0) return;
  audio.init();
  const ctx: AudioContext = audio.ctx;
  if (!ctx || !audio.dry || !audio.wet || !audio.delayBus) return;

  const time = PULL_TIMING;
  const start = ctx.currentTime;
  const dry = ctx.createGain(), wet = ctx.createGain(), delayBus = ctx.createGain();
  dry.connect(audio.dry);
  wet.connect(audio.wet);
  delayBus.connect(audio.delayBus);
  // Reuse the game's drop voicing with local sends and the synthesized Divine chord.
  const mixer = { ...audio, dry, wet, delayBus, playDivineDrop: audio._playDivineSynthFallback };
  const sources = new Set<AudioScheduledSourceNode>();

  function play(source: AudioScheduledSourceNode, at: number, duration: number) {
    sources.add(source);
    source.onended = () => { source.disconnect(); sources.delete(source); };
    source.start(at);
    source.stop(at + duration);
  }

  function envelope(at: number, duration: number, peak: number, attack: number, reverb: number, pan = false) {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(peak, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    if (pan && ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(-0.8, at);
      panner.pan.linearRampToValueAtTime(0.7, at + duration);
      gain.connect(panner);
      mixer._route(panner, reverb);
    } else mixer._route(gain, reverb);
    return gain;
  }

  function tone(type: OscillatorType, hz: number, at: number, duration: number, dest: AudioNode) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, at);
    osc.connect(dest);
    play(osc, at, duration);
    return osc;
  }

  function noise(type: BiquadFilterType, from: number, to: number, at: number, duration: number, dest: AudioNode, sweepTime = duration) {
    const source = ctx.createBufferSource();
    source.buffer = audio.noiseBuf;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = type === 'bandpass' ? 2.5 : 0.8;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + sweepTime);
    source.connect(filter).connect(dest);
    play(source, at, duration);
  }

  function bell(hz: number, at: number, ratio = 2.01, duration = 1.15) {
    const carrier = tone('sine', hz, at, duration, envelope(at, duration, 0.085, 0.008, 1.25));
    const depth = ctx.createGain();
    depth.gain.setValueAtTime(hz * 0.58, at);
    depth.gain.exponentialRampToValueAtTime(1, at + duration * 0.32);
    depth.connect(carrier.frequency);
    tone('sine', hz * ratio, at, duration, depth);
  }

  const pad = envelope(start, 2.6, 0.034, 1.05, 1.3);
  for (const hz of [261.63, 392, 587.33]) {
    tone('sine', hz, start, 2.6, pad);
    tone('triangle', hz, start, 2.6, pad).detune.value = -6;
  }
  noise('bandpass', 200, 900, start, 1.95, envelope(start, 1.95, 0.22, 1.8, 0.85), 1.8);

  const entry = start + time.descent, turn = start + time.turn;
  const flight = time.flash - time.descent;
  const wind = envelope(entry, flight, 0.24, flight - 0.18, 0.42, true);
  noise('lowpass', 360, 3300, entry, flight, wind);
  const sweep = envelope(entry, flight, 0.037, flight - 0.22, 0.72, true);
  const lowpass = ctx.createBiquadFilter();
  lowpass.frequency.value = 1500;
  lowpass.connect(sweep);
  for (const type of ['triangle', 'sawtooth'] as const) {
    const pitch = tone(type, 220, entry, flight, lowpass).frequency;
    pitch.exponentialRampToValueAtTime(520, turn);
    pitch.setValueAtTime(520 * 1.5, turn + 0.004);
    if (fakeOut) {
      pitch.setValueAtTime(780, start + time.crack);
      pitch.exponentialRampToValueAtTime(1170, start + time.upgrade);
    }
  }

  const gold = [523, 659, 784, 1568];
  const chord = tier === 2 ? [1046] : tier === 3 || fakeOut ? [1174, 1760] : gold;
  chord.forEach(hz => bell(hz, turn));
  if (fakeOut) {
    const crack = start + time.crack;
    noise('highpass', 4800, 4800, crack, 0.09, envelope(crack, 0.09, 0.19, 0.002, 0.55));
    bell(2400, crack, 3.1, 0.22);
    gold.forEach(hz => bell(hz, start + time.upgrade));
  }

  return {
    impact() {
      if (audio.muted) return;
      const at = ctx.currentTime;
      const sub = tone('sine', 120, at, 0.9, envelope(at, 0.9, 0.28, 0.01, 0));
      sub.frequency.exponentialRampToValueAtTime(38, at + 0.9);
      mixer.playDrop(tier, null, true);
    },
    summon() {
      if (audio.muted) return;
      const at = ctx.currentTime;
      mixer.playChoirPad([261.63, 329.63, 392, 523.25], 1.65, 0.052);
      [1046, 1318, 1568, 2093, 2637].forEach((hz, i) => bell(hz, at + 0.24 + i * time.stagger, 2.01, 0.64));
    },
    reveal(rows: number, firstDelay: number) {
      if (audio.muted) return;
      // Each column in the summary grid shares one pluck.
      for (let i = 0; i < rows; i++) {
        const at = ctx.currentTime + firstDelay + i * time.stagger;
        tone('sine', [1760, 2093, 2349][i % 3], at, 0.06, envelope(at, 0.06, 0.05, 0.003, 0.48));
      }
    },
    stopPullAudio() {
      const end = ctx.currentTime + 0.035;
      for (const bus of [dry, wet, delayBus]) {
        bus.gain.setValueAtTime(1, ctx.currentTime);
        bus.gain.linearRampToValueAtTime(0, end);
      }
      sources.forEach(source => source.stop(end));
    }
  };
}
