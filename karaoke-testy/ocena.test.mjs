import test from 'node:test';
import assert from 'node:assert/strict';
import { pitch, chroma, Judge, loudness, lead, toNotes, miss, align } from '../karaoke/js/ocena.js';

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

test('zegar filmu: skokowe i spóźnione odczyty dają równy czas', async () => {
  const { Clock } = await import('../karaoke/js/youtube.js');
  for (const speed of [1, 1.5]) {
    const c = new Clock(); let shown = 0; let next = 0; let worst = 0; let before = -1;
    for (let now = 100; now < 130; now += 0.016) {
      const truth = (now - 100) * speed;
      if (now > next) { shown = truth - 0.04 * Math.random(); next = now + 0.15 + 0.2 * Math.random(); }
      const t = c.sample(shown, now, speed);
      if (now > 103) { worst = Math.max(worst, Math.abs(t - truth)); assert.ok(t >= before, 'czas się nie cofa'); }
      before = t;
    }
    assert.ok(worst < 0.09, `błąd ${worst}`);
  }
});
test('pisk: początek co do milisekund, a mowa i cisza to nie pisk', async () => {
  const { onset, agree } = await import('../karaoke/js/opoznienie.js');
  const b = Float32Array.from({ length: 2048 }, (_, i) => 0.002 * (Math.random() - 0.5) + (i >= 900 ? 0.05 * Math.sin(2 * Math.PI * 1760 * i / 48000) : 0));
  assert.ok(Math.abs(onset(b, 48000) - 900) < 60, String(onset(b, 48000)));
  assert.equal(onset(new Float32Array(2048), 48000), -1); assert.equal(onset(sing(55, 2048), 48000), -1);
  assert.equal(agree([0.2, 0.21, 0.205, 0.9]), 0.21); assert.equal(agree([0.1, 0.5, 0.9]), null);
});
test('nuty same dosuwają się do śpiewu', () => {
  const notes = Array.from({ length: 30 }, (_, i) => [i * 0.5, i * 0.5 + 0.45, 60 + [0, 2, 4, 5, 7, 4, 9, 2][i % 8]]);
  const at = (t) => notes.find((n) => n[0] <= t && n[1] > t);
  const frames = []; for (let t = 0; t < 15; t += 0.05) { const n = at(t); if (n) frames.push([t + 0.3, n[2] - 12 + 0.2]); }
  const a = align(frames, notes); assert.ok(Math.abs(a.shift - 0.3) < 0.051, JSON.stringify(a)); assert.ok(a.best > 0.95);
  assert.equal(align(frames.map(([t, m]) => [t - 0.3, m]), notes).shift, 0);
});

test('plik UltraStar: czas, wysokość, sylaby, linijki, duet i śmieci', async () => {
  const { parseUltra, parseLrc, pickLines } = await import('../karaoke/js/tekst.js');
  const { ULTRA } = await import('./atrapa.mjs');
  const u = parseUltra(ULTRA); assert.equal(u.nuty.length, 25);
  assert.deepEqual(u.nuty[0], [-0.75, -0.25, 62, 'Świe', 0]); assert.equal(u.nuty[4][4], 1); assert.equal(u.linie.length, 4); assert.equal(u.linie[0].s.map((x) => x[2]).join(''), 'Świeci słońce nad łodzią');
  const rel = parseUltra('#BPM:15\n#GAP:1000\n#RELATIVE:yes\n' + ': 0 1 0 la\n: 1 1 2 la\n- 4 4\n'.repeat(6) + 'E'); assert.equal(rel.nuty.length, 12); assert.deepEqual(rel.nuty[2].slice(0, 2), [5, 6]);
  assert.equal(parseUltra('to nie to'), null); assert.equal(parseUltra(''), null);
  const l = parseLrc('[ti:x]\n[00:01.50]Raz dwa trzy\n[00:04.00]\n[00:10.00]Cztery'); assert.equal(l.length, 2); assert.equal(l[0].a, 1.5); assert.ok(l[0].b < 4); assert.equal(l[0].s.length, 3);
  assert.equal(pickLines([{ linie: l, dlugosc: 100 }, { linie: l, dlugosc: 201 }], 200).pewne, true); assert.equal(pickLines([{ linie: l, dlugosc: 100 }], 200).pewne, false);
});
test('nuty z pliku same znajdują swoje miejsce w filmie', async () => {
  const { fit } = await import('../karaoke/js/ocena.js');
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const notes = []; for (let t = 5, i = 0; t < 120; i++) { const d = 0.25 + 0.25 * Math.floor(rnd() * 3); notes.push([t, t + d, 60 + [0, 2, 4, 5, 7, 9, 11][Math.floor(rnd() * 7)]]); t += d; }
  const frames = []; for (let t = 0; t < 70; t += 0.04) { const c = Array.from({ length: 12 }, () => rnd() * 0.7); const n = notes.find((x) => x[0] + 7.3 <= t && x[1] + 7.3 > t); if (n && rnd() < 0.6) c[n[2] % 12] = 1; frames.push([t, c]); }
  const r = fit(frames, notes); assert.ok(Math.abs(r.shift - 7.3) < 0.05 && r.sure > 1.25, JSON.stringify(r));
});
test('melodia bez skakania i wokal ze środka stereo', async () => {
  const { melody, centre } = await import('../karaoke/js/ocena.js');
  const f = Array.from({ length: 80 }, (_, i) => { const s = new Array(27).fill(0.1); s[i < 40 ? 10 : 14] = 1; if (i % 9 === 4) s[22] = 1.2; return [i * 0.025, s]; });
  assert.deepEqual([...new Set(melody(f).map((x) => x[1]))], [63, 67]);
  const c = centre([-20, -20], [-90, -21]); assert.ok(Math.abs(c[0] + 20) < 0.1 && c[1] === -200);
});
