// Pomiar opóźnień. Telewizor, głośnik Bluetooth i mikrofon potrafią spóźnić dźwięk o ćwierć sekundy,
// a wtedy nuty rozjeżdżają się ze śpiewem. Gra puszcza kilka krótkich pisków i sprawdza, kiedy sama je słyszy.
const TONE = 1760;

/** Numer próbki, w której zaczyna się pisk, albo -1. */
export function onset(buf, rate, freq = TONE) {
  const win = 128; const hop = 16; const w = 2 * Math.PI * freq / rate;
  const e = [];
  for (let s = 0; s + win <= buf.length; s += hop) {
    let re = 0; let im = 0; let all = 0;
    for (let i = 0; i < win; i++) { const x = buf[s + i]; re += x * Math.cos(w * i); im += x * Math.sin(w * i); all += x * x; }
    const p = (re * re + im * im) * 2 / win; // energia samego pisku
    e.push(all > 1e-7 && p > 0.5 * all ? p / win : 0);
  }
  const top = Math.max(...e);
  if (top < 2e-6) return -1;
  const k = e.findIndex((x) => x > top * 0.25);
  return k <= 1 ? -1 : k * hop + win / 2; // początek poza buforem nic nie mówi
}

/** Mediana pomiarów, jeśli są zgodne; inaczej null. */
export function agree(list) {
  if (list.length < 3) return null;
  const s = [...list].sort((a, b) => a - b); const mid = s[s.length >> 1];
  return s.filter((x) => Math.abs(x - mid) < 0.03).length >= 3 ? mid : null;
}

/**
 * ears: { nazwa: AnalyserNode }. Zwraca { nazwa: sekundy albo null }.
 * Odejmujemy opóźnienie, o którym przeglądarka wie, bo film i tak je uwzględnia w swoim zegarze.
 */
export async function measure(ears, count = 6) {
  const ctx = new AudioContext();
  await Promise.race([ctx.resume(), new Promise((r) => { setTimeout(r, 1500); })]);
  if (ctx.state !== 'running') { ctx.close(); return {}; } // telefon nie pozwolił zagrać pisków
  const gap = 0.42;
  const first = ctx.currentTime + 0.35;
  const plan = Array.from({ length: count }, (_, i) => first + i * gap);
  for (const at of plan) {
    const o = new OscillatorNode(ctx, { frequency: TONE }); const g = new GainNode(ctx, { gain: 0 });
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.5, at + 0.002); g.gain.setValueAtTime(0.5, at + 0.045); g.gain.linearRampToValueAtTime(0, at + 0.05);
    o.connect(g).connect(ctx.destination); o.start(at); o.stop(at + 0.06);
  }
  const found = Object.fromEntries(Object.keys(ears).map((k) => [k, new Map()]));
  const buf = new Float32Array(8192);
  await new Promise((done) => {
    const timer = setInterval(() => {
      const now = ctx.currentTime;
      for (const [name, ear] of Object.entries(ears)) {
        const i = Math.floor((now - first) / gap);
        if (i < 0 || i >= count || found[name].has(i)) continue;
        const all = buf.subarray(0, ear.fftSize);
        ear.getFloatTimeDomainData(all);
        const part = all.subarray(-2048); // najświeższe próbki są na końcu
        const k = onset(part, ear.context.sampleRate);
        if (k < 0) continue;
        const heard = now - (part.length - k) / ear.context.sampleRate;
        if (heard > plan[i] - 0.03) found[name].set(i, heard - plan[i]);
      }
      if (now > plan.at(-1) + gap) { clearInterval(timer); done(); }
    }, 5);
  });
  const known = ctx.outputLatency || 0;
  ctx.close();
  return Object.fromEntries(Object.entries(found).map(([k, m]) => { const v = agree([...m.values()]); return [k, v == null ? null : v - known]; }));
}
