// Dźwięki z syntezatora przeglądarki: dzwon na dzwonnicy i nocny wiatr. Bez plików i bez kosztów.
let ctx = null;
let wind = null;

/** Wołane z kliknięcia, bo przeglądarki blokują dźwięk bez gestu. */
export function unlockSound() {
  ctx ||= globalThis.AudioContext ? new AudioContext() : null;
  ctx?.resume();
}

export function bell(times = 1, pitch = 196) {
  if (!ctx) return;
  for (let i = 0; i < times; i++) {
    const t = ctx.currentTime + 0.05 + i * 1.1;
    for (const [ratio, vol, len] of [[0.5, 0.16, 4], [1, 0.2, 3.2], [1.19, 0.1, 2.4], [1.5, 0.07, 1.8], [2, 0.09, 1.3], [2.74, 0.04, 0.8]]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = pitch * ratio;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + len);
    }
  }
}

export function setWind(on) {
  if (!ctx) return;
  if (!wind) {
    const buf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = new AudioBufferSourceNode(ctx, { buffer: buf, loop: true });
    const filter = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 380, Q: 1.6 });
    const sway = new OscillatorNode(ctx, { frequency: 0.13 });
    const depth = new GainNode(ctx, { gain: 180 });
    const vol = new GainNode(ctx, { gain: 0 });
    sway.connect(depth).connect(filter.frequency);
    src.connect(filter).connect(vol).connect(ctx.destination);
    src.start();
    sway.start();
    wind = vol;
  }
  wind.gain.setTargetAtTime(on ? 0.07 : 0, ctx.currentTime, 1.2);
}
