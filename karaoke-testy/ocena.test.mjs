import test from 'node:test';
import assert from 'node:assert/strict';
import { pitch, chroma, Judge, loudness, lead, toNotes, miss } from '../karaoke/js/ocena.js';

const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const RATE = 24000;
/** Głos: ton z alikwotami, lekkim drżeniem i szumem. */
const sing = (m, len = 1024, noise = 0.02) => { const ph = Math.random() * 6; return Float32Array.from({ length: len }, (_, i) => { const x = 2 * Math.PI * hz(m) * i / RATE + ph; return 0.2 * (Math.sin(x) + 0.6 * Math.sin(2 * x) + 0.4 * Math.sin(3 * x)) + noise * (Math.random() - 0.5); }); };
const CH = [[0, 4, 7], [9, 0, 4], [5, 9, 0], [7, 11, 2]];
const music = (ch) => ({ c: Array.from({ length: 12 }, (_, i) => (ch.includes(i) ? 0.8 : 0.15)), re: 1, im: 0 });
function play({ err = [0, 0], random = [false, false], quiet = 1, withMusic = true, together = true }) {
  const j = new Judge(together);
  for (let k = 0; k < 1200; k++) {
    const t = k * 0.05; const ch = CH[Math.floor(t / 2) % 4]; if (withMusic && k % 2 === 0) j.addMusic(t, music(ch));
    if (t % 4 > 3.2) { for (const s of [0, 1]) j.add(s, t, 50 + Math.random() * 20, 0.3, 0.003); continue; } // oddech
    for (const s of [0, 1]) {
      const beat = Math.floor(t / 0.5); const target = 60 + ch[beat % 3];
      const wrong = random[s] ? ((beat * 7919) % 11) - 5 + (((beat * 31) % 10) / 10 - 0.5) : 0;
      const b = sing(target + wrong + (Math.random() - 0.5) * 2 * err[s]); const p = pitch(b, RATE);
      j.add(s, t, p.midi, p.clear, loudness(b) * (s ? quiet : 1));
    }
  }
  return j.result();
}
test('wysokość głosu od basu po sopran, z dokładnością do 5 setnych półtonu', () => {
  for (let m = 40; m <= 81; m += 0.7) { const p = pitch(sing(m), RATE); assert.ok(Math.abs(p.midi - m) < 0.05, `${m} → ${p.midi}`); assert.ok(p.clear > 0.8); }
  assert.ok(pitch(Float32Array.from({ length: 1024 }, () => Math.random() - 0.5), RATE).clear < 0.8, 'szum to nie śpiew');
});
test('akord z widma', () => {
  const step = 48000 / 16384; const db = new Float32Array(8192).fill(-100);
  for (const m of [60, 64, 67]) { const b = hz(m) / step; for (let i = Math.floor(b) - 2; i <= b + 3; i++) db[i] = -20 - 6 * (i - b) ** 2; }
  const { c } = chroma(db, step); assert.deepEqual(c.map((x, i) => (x > 0.5 ? i : -1)).filter((i) => i >= 0), [0, 4, 7]);
  assert.equal(chroma(new Float32Array(8192).fill(-120), step), null);
});
for (const withMusic of [true, false]) test(`czystszy wygrywa ${withMusic ? 'z podkładem' : 'bez podkładu'}`, () => {
  const [good, bad] = play({ random: [false, true], withMusic }); console.log(good, bad);
  assert.ok(good.total > bad.total + 15); assert.ok(good.total > 80);
  const [a, b] = play({ err: [0.03, 0.4], withMusic }); assert.ok(a.total > b.total + 2, `${a.total} ${b.total}`);
});
test('cichszy mikrofon nie szkodzi, a milczenie daje zero', () => {
  const [a, b] = play({ quiet: 0.45 }); assert.ok(Math.abs(a.total - b.total) <= 3);
  const j = new Judge(true); for (let k = 0; k < 400; k++) { j.add(0, k * 0.05, 60, 0.95, 0.2); j.add(1, k * 0.05, 60, 0.95, 0.01); }
  assert.equal(j.result()[1].total, 0, 'przesłuch z mikrofonu sąsiada nie punktuje');
});

test('melodia prowadząca nad akordem', () => {
  const step = 48000 / 8192;
  for (const m of [62, 67, 71, 74]) {
    const db = new Float32Array(4096).fill(-100);
    const put = (n, v) => { for (let h = 1; h <= 4; h++) { const b = hz(n) * h / step; for (let i = Math.floor(b) - 1; i <= b + 2; i++) db[i] = Math.max(db[i], v - 7 * h - 8 * (i - b) ** 2); } };
    put(48, -22); put(55, -26); put(60, -26); put(m, -14);
    assert.equal(lead(db, step), m);
  }
});
test('nuty ze śpiewu i trafianie w ścieżkę, także oktawę niżej', () => {
  const tune = [[0, 62], [1, 64], [2, 66], [3, 67], [4, 69]];
  const frames = tune.flatMap(([t, m]) => Array.from({ length: 16 }, (_, k) => [t + k * 0.05, m + 0.2 * Math.sin(k)]));
  const notes = toNotes(frames); assert.deepEqual(notes.map((n) => n[2]), tune.map((x) => x[1]));
  assert.equal(miss(50, 62), 0); assert.equal(miss(61, 60), 1); assert.equal(miss(59, 60), -1);
  const j = new Judge(true, notes); for (const [t, m] of frames) { j.add(0, t, m - 12, 0.95, 0.2); j.add(1, t, m + 3, 0.95, 0.2); }
  const [a, b] = j.result(5); assert.ok(a.total > 90, JSON.stringify(a)); assert.ok(b.total < 30, JSON.stringify(b));
  assert.deepEqual(j.melody(0).map((n) => n[2]), notes.map((n) => n[2] - 12));
});
