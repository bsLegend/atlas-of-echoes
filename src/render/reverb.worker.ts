// Build the stereo impulse off the rendering thread. Transfer the samples once.
self.onmessage = ({ data: sr }: MessageEvent<number>) => {
  const len = Math.floor(sr * 2.6);
  const channels = [new Float32Array(len), new Float32Array(len)];
  const earlyMs = [14, 28, 45, 68, 95];
  channels.forEach((samples, ch) => {
    let lp = 0;
    for (let i = 0; i < len; i++) {
      lp += 0.16 * (Math.random() * 2 - 1 - lp);
      samples[i] = lp * Math.pow(1 - i / len, 3.1) * 0.42;
    }
    earlyMs.forEach((ms, idx) => {
      const sample = Math.floor((ms + ch * 5) * sr / 1000);
      samples[sample] += (idx % 2 === 0 ? 1 : -0.8) * (0.28 - idx * 0.04);
    });
  });
  self.postMessage(channels, { transfer: channels.map(c => c.buffer) });
};
