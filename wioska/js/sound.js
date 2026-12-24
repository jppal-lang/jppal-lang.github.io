// Dźwięki z syntezatora przeglądarki: dzwon na dzwonnicy i nocny wiatr. Bez plików i bez kosztów.
let ctx = null;
let wind = null;

/** Wołane z kliknięcia, bo przeglądarki blokują dźwięk bez gestu. */
export function unlockSound() {
  ctx ||= globalThis.AudioContext ? new AudioContext() : null;
  ctx?.resume();
}

/** Pauza gry: wszystkie dźwięki stają w miejscu. */
export function holdSound(on) { if (on) ctx?.suspend(); else ctx?.resume(); }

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

// ——— Muzyka i odgłosy z plików ———
const LEVEL = { ogien: 0.5, groza: 0.3, bebny: 0.26, cios: 0.6, final: 0.6, kogut: 0.5, sowa: 0.9, uderzenie: 0.6, trzask: 0.5 };
const files = new Map();
let bus = null;
let playing = null; // { name, vol }
let muted = false;
let wanted = null;

function sample(name) {
  if (!files.has(name)) {
    files.set(name, fetch(new URL(`../filmy/${name}.mp3`, import.meta.url)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('brak dźwięku'))))
      .then((b) => ctx.decodeAudioData(b)).catch(() => { files.delete(name); return null; }));
  }
  return files.get(name);
}
function output() {
  if (!bus) { bus = new GainNode(ctx, { gain: muted ? 0 : 1 }); bus.connect(ctx.destination); }
  return bus;
}
/** Tło muzyczne: nazwa pętli albo null. Zmiana przenika się łagodnie. */
export async function music(name) {
  if (!ctx || wanted === name) return;
  wanted = name;
  const buffer = name && await sample(name);
  if (wanted !== name) return;
  const t = ctx.currentTime;
  if (playing) { playing.vol.gain.setTargetAtTime(0, t, 0.7); playing.src.stop(t + 4); playing = null; }
  if (!buffer) return;
  // mp3 ma ciszę na brzegach, więc pętla omija początek i koniec
  const src = new AudioBufferSourceNode(ctx, { buffer, loop: true, loopStart: 0.03, loopEnd: buffer.duration - 0.03 });
  const vol = new GainNode(ctx, { gain: 0 });
  vol.gain.setTargetAtTime(LEVEL[name], t, 1);
  src.connect(vol).connect(output());
  src.start(t, 0.03);
  playing = { src, vol };
}
/** Pojedynczy dźwięk, w razie potrzeby po chwili (`delay` w sekundach). */
export async function hit(name, delay = 0) {
  if (!ctx || muted) return;
  const buffer = await sample(name);
  if (!buffer) return;
  const src = new AudioBufferSourceNode(ctx, { buffer });
  src.connect(new GainNode(ctx, { gain: LEVEL[name] })).connect(output());
  src.start(ctx.currentTime + delay);
}
let quiet = false;
const level = () => bus?.gain.setTargetAtTime(muted ? 0 : quiet ? 0.4 : 1, ctx.currentTime, 0.3);
/** Gdy Guślarz mówi, muzyka schodzi pod głos. */
export function duck(on) { quiet = on; level(); }
export function setMuted(on) { muted = on; if (ctx) { output(); level(); } }
