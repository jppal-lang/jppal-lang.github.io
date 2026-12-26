// Dźwięki i muzyka z syntezatora przeglądarki. Bez plików i bez kosztów; melodie są własne.
let ctx = null;
let bus = null;
let tune = null;
let beat = 0;
let next = 0;
let timer = 0;
let quiet = false;
let musicOn = true;

export function unlockSound() {
  if (!globalThis.AudioContext) return;
  if (!ctx) {
    ctx = new AudioContext();
    bus = new GainNode(ctx, { gain: 0.5 });
    bus.connect(ctx.destination);
  }
  ctx.resume();
}
function note(freq, at, len, { type = 'triangle', vol = 0.2, to = ctx.destination, bend = 0 } = {}) {
  const o = new OscillatorNode(ctx, { type, frequency: freq });
  const g = new GainNode(ctx, { gain: 0 });
  if (bend) o.frequency.exponentialRampToValueAtTime(freq * bend, at + len);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(to);
  o.start(at);
  o.stop(at + len + 0.02);
}
const midi = (n) => 440 * 2 ** ((n - 69) / 12);

const EFFECTS = {
  siada: (t) => { note(260, t, 0.16, { bend: 1.7 }); note(520, t + 0.09, 0.22, { vol: 0.12 }); },
  stuk: (t) => note(900, t, 0.07, { type: 'sine', vol: 0.12 }),
  tik: (t) => note(1250, t, 0.05, { type: 'square', vol: 0.05 }),
  pulapka: (t) => { note(420, t, 0.4, { type: 'sawtooth', vol: 0.08, bend: 0.4 }); note(190, t + 0.3, 0.25, { bend: 0.6 }); },
  dobrze: (t) => [72, 76, 79, 84].forEach((n, i) => note(midi(n), t + i * 0.08, 0.35, { vol: 0.16 })),
  zle: (t) => { note(midi(55), t, 0.35, { type: 'sawtooth', vol: 0.09, bend: 0.8 }); note(midi(50), t + 0.25, 0.55, { type: 'sawtooth', vol: 0.09, bend: 0.75 }); },
  runda: (t) => [67, 72, 76, 72, 79].forEach((n, i) => note(midi(n), t + i * 0.12, 0.4, { vol: 0.17 })),
  krok: (t) => [0, 1, 2].forEach((i) => note(300 + i * 90, t + i * 0.13, 0.1, { vol: 0.14, bend: 1.3 })),
  fanfara: (t) => [[60, 64, 67], [60, 64, 67], [65, 69, 72], [67, 71, 74], [72, 76, 79]].forEach((c, i) => c.forEach((n) => note(midi(n), t + [0, 0.18, 0.36, 0.62, 0.9][i], i === 4 ? 1.6 : 0.3, { vol: 0.13, type: 'sawtooth' }))),
};
export function hit(name) { if (ctx) EFFECTS[name](ctx.currentTime + 0.01); }

// Melodie: bas i akordy „na trzy” (walczyk) albo „na dwa” (polka), do tego prosty głos prowadzący.
const TUNES = {
  walc: { step: 0.24, bar: 3, chords: [[48, 64, 67], [43, 62, 65], [43, 59, 65], [48, 64, 67]], lead: [76, 0, 79, 77, 0, 74, 71, 0, 74, 72, 0, 0] },
  mysle: { step: 0.3, bar: 4, chords: [[45, 0, 0], [45, 0, 0], [41, 0, 0], [40, 0, 0]], lead: [69, 0, 72, 0, 0, 71, 0, 0, 65, 0, 69, 0, 0, 68, 0, 0] },
  polka: { step: 0.15, bar: 4, chords: [[43, 59, 62], [48, 60, 64], [50, 60, 66], [43, 59, 62]], lead: [79, 78, 79, 83, 76, 0, 76, 79, 78, 76, 74, 72, 71, 0, 67, 0] },
};
function plan() {
  if (!tune || !ctx) return;
  while (next < ctx.currentTime + 0.4) {
    const t = TUNES[tune];
    const inBar = beat % t.bar;
    const chord = t.chords[Math.floor(beat / t.bar) % t.chords.length];
    const opts = { to: bus, type: 'triangle' };
    if (inBar === 0) note(midi(chord[0]), next, t.step * 1.4, { ...opts, vol: 0.2 });
    else if (chord[1] && (t.bar === 3 || inBar % 2 === 0)) for (const n of chord.slice(1)) note(midi(n), next, t.step * 0.7, { ...opts, vol: 0.06, type: 'sawtooth' });
    const lead = t.lead[beat % t.lead.length];
    if (lead) note(midi(lead), next, t.step * 1.2, { ...opts, vol: 0.09 });
    next += t.step;
    beat++;
  }
}
export function music(name) {
  if (name === tune) return;
  tune = name;
  clearInterval(timer);
  if (!name || !ctx) return;
  beat = 0;
  next = ctx.currentTime + 0.1;
  timer = setInterval(plan, 120);
}
const level = () => bus?.gain.setTargetAtTime(!musicOn ? 0 : quiet ? 0.12 : 0.5, ctx.currentTime, 0.15);
export function duck(on) { quiet = on; level(); }
export function setMusic(on) { musicOn = on; level(); }
export function holdSound(on) { if (on) ctx?.suspend(); else ctx?.resume(); }
