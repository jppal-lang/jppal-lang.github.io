// Ocena śpiewu. Czysta matematyka: z próbek dźwięku robi wysokości głosu, a z nich punkty.
// Porównujemy głos z dźwiękami, które w tej samej chwili grają w podkładzie (oktawa nie ma znaczenia).
// Gdy podkładu nie słychać, bierzemy tonację wyliczoną z całej piosenki albo z głosów obojga.

/** Wysokość głosu metodą YIN. Zwraca { midi, clear }; clear blisko 1 to czysty ton, blisko 0 to szum. */
export function pitch(buf, rate, lo = 75, hi = 1000) {
  const min = Math.floor(rate / hi);
  const max = Math.min(Math.ceil(rate / lo), buf.length >> 1);
  const n = buf.length - max;
  const d = new Float32Array(max + 1);
  let sum = 0;
  let best = 0;
  for (let lag = 1; lag <= max; lag++) {
    let e = 0;
    for (let i = 0; i < n; i++) { const x = buf[i] - buf[i + lag]; e += x * x; }
    sum += e;
    d[lag] = sum ? e * lag / sum : 1;
  }
  for (let lag = min; lag < max; lag++) {
    if (d[lag] < 0.15) { while (lag + 1 < max && d[lag + 1] < d[lag]) lag++; best = lag; break; }
  }
  if (!best) { best = min; for (let lag = min; lag < max; lag++) if (d[lag] < d[best]) best = lag; }
  const [a, b, c] = [d[best - 1], d[best], d[best + 1] ?? d[best]];
  const shift = a + c - 2 * b ? (a - c) / (2 * (a + c - 2 * b)) : 0;
  const freq = rate / (best + Math.max(-0.5, Math.min(0.5, shift)));
  return { midi: 69 + 12 * Math.log2(freq / 440), clear: Math.max(0, 1 - b) };
}
export const loudness = (buf) => { let s = 0; for (const x of buf) s += x * x; return Math.sqrt(s / buf.length); };

/** Z widma (decybele) robi 12 dźwięków gamy: które teraz grają. Do tego odchyłka stroju. */
export function chroma(db, hz) {
  const out = new Array(12).fill(0);
  let re = 0; let im = 0; let any = false;
  let top = -Infinity;
  const from = Math.ceil(110 / hz); const to = Math.min(db.length - 2, Math.floor(1800 / hz));
  for (let i = from; i <= to; i++) top = Math.max(top, db[i]);
  if (top < -85) return null; // cisza
  for (let i = from; i <= to; i++) {
    if (db[i] < top - 35 || db[i] <= db[i - 1] || db[i] < db[i + 1]) continue;
    const den = db[i - 1] - 2 * db[i] + db[i + 1];
    const m = 69 + 12 * Math.log2((i + (den ? (db[i - 1] - db[i + 1]) / (2 * den) : 0)) * hz / 440);
    const w = 10 ** ((db[i] - top) / 40);
    out[((Math.round(m) % 12) + 12) % 12] += w;
    re += w * Math.cos(2 * Math.PI * m); im += w * Math.sin(2 * Math.PI * m);
    any = true;
  }
  if (!any) return null;
  const peak = Math.max(...out);
  return { c: out.map((x) => +(x / peak).toFixed(3)), re, im };
}

/** Siła każdej możliwej nuty śpiewu (MIDI 53..79): suma jej alikwotów. Null, gdy cisza. */
const LOW = 53; const HIGH = 79;
export function salience(db, hz) {
  let top = -Infinity;
  for (let i = Math.ceil(110 / hz); i < Math.min(db.length, 4000 / hz); i++) top = Math.max(top, db[i]);
  if (top < -85) return null;
  const amp = (f) => { const i = Math.round(f / hz); return Math.max(...[i - 1, i, i + 1].map((k) => (db[k] > top - 45 ? 10 ** ((db[k] - top) / 30) : 0))); };
  const out = [];
  for (let m = LOW; m <= HIGH; m++) {
    const f = 440 * 2 ** ((m - 69) / 12);
    const root = amp(f);
    out.push(root < 0.08 ? 0 : (root + 0.8 * amp(2 * f) + 0.6 * amp(3 * f) + 0.45 * amp(4 * f)) * (1 + (m - LOW) / 60)); // melodia zwykle leży nad akordami
  }
  return out;
}
export function lead(db, hz) { return loudest(salience(db, hz)); }
export function loudest(s) { if (!s) return null; const top = Math.max(...s); return top > 0 ? LOW + s.indexOf(top) : null; }

/** Zostawia to, co jest na środku stereo (tam prawie zawsze stoi wokal), a tłumi gitary i klawisze z boków. */
export function centre(mid, side) {
  return mid.map((m, i) => { const left = 10 ** (m / 20) - 1.6 * 10 ** (side[i] / 20); return left > 0 ? 20 * Math.log10(left) : -200; });
}

/** Najbardziej prawdopodobna melodia w całej piosence: silne dźwięki, ale bez skakania. frames: [chwila, salience]. */
export function melody(frames) {
  const list = frames.filter((f) => f[1] && Math.max(...f[1]) > 0);
  if (!list.length) return [];
  const n = HIGH - LOW + 1;
  let cost = new Float64Array(n); const back = [];
  list.forEach(([t, s], i) => {
    const top = Math.max(...s); const next = new Float64Array(n); const from = new Int8Array(n);
    const near = i && t - list[i - 1][0] < 0.5;
    for (let a = 0; a < n; a++) {
      let best = Infinity; let k = a;
      for (let b = 0; b < n; b++) { const c = cost[b] + (near && a !== b ? 0.9 + 0.11 * Math.abs(a - b) : 0); if (c < best) { best = c; k = b; } }
      next[a] = best + 1 - s[a] / top; from[a] = k;
    }
    cost = next; back.push(from);
  });
  let at = cost.indexOf(Math.min(...cost)); const out = [];
  for (let i = list.length - 1; i >= 0; i--) { if (list[i][1][at] > 0) out.push([list[i][0], LOW + at]); at = back[i][at]; }
  return out.reverse();
}

/** Gdzie w filmie leżą nuty z pliku. frames: [chwila, 12 dźwięków podkładu]. Zwraca { shift, sure }; sure > 1.1 to pewne dopasowanie. */
export function fit(frames, notes, from = -40, to = 90) {
  const list = frames.map(([t, c]) => { const mean = c.reduce((a, x) => a + x, 0) / 12; return [t, c.map((x) => x - mean)]; });
  const rate = (shift, data) => {
    let k = 0; let n = 0; let sum = 0;
    for (const [t, c] of data) {
      while (k < notes.length && notes[k][1] + shift < t) k++;
      if (k === notes.length) break;
      if (notes[k][0] + shift > t) continue;
      n++; sum += c[((notes[k][2] % 12) + 12) % 12];
    }
    return n > 60 ? sum / Math.sqrt(n) : 0;
  };
  const thin = list.filter((_, i) => i % 2 === 0);
  const rough = [];
  for (let s = from; s <= to; s += 0.1) rough.push([s, rate(s, thin)]);
  const top = rough.reduce((a, x) => (x[1] > a[1] ? x : a), [0, 0]);
  const rival = Math.max(1e-6, ...rough.filter((x) => Math.abs(x[0] - top[0]) > 0.6).map((x) => x[1]));
  let best = [top[0], -1];
  for (let s = top[0] - 0.15; s <= top[0] + 0.15; s += 0.01) { const r = rate(s, list); if (r > best[1]) best = [s, r]; }
  return { shift: +best[0].toFixed(2), sure: top[1] > 0 ? top[1] / rival : 0 };
}

/** Z kolejnych wysokości [chwila, midi] układa nuty [początek, koniec, midi]. */
export function toNotes(frames, tune = 0) {
  const out = [];
  frames.forEach(([t], i) => {
    const near = frames.slice(Math.max(0, i - 2), i + 3).filter((f) => Math.abs(f[0] - t) < 0.2).map((f) => f[1]).sort((a, b) => a - b);
    const m = Math.round(near[near.length >> 1] - tune);
    const last = out.at(-1);
    if (last && last[2] === m && t - last[1] < 0.16) last[1] = t;
    else out.push([t, t, m]);
  });
  return out.filter((n) => n[1] - n[0] >= 0.12).map((n) => [+n[0].toFixed(2), +(n[1] + 0.05).toFixed(2), n[2]]);
}
/** Melodia z podkładu bywa poszarpana: sprowadza skoki o oktawę i wycina pojedyncze pomyłki. */
export function tidy(frames) {
  let base = null;
  const near = frames.map(([t, m]) => {
    if (base != null) { while (m - base > 8) m -= 12; while (base - m > 8) m += 12; }
    base = base == null ? m : base + (m - base) * 0.06;
    return [t, m];
  });
  return near.map(([t], i) => { const w = near.slice(Math.max(0, i - 3), i + 4).map((f) => f[1]).sort((a, b) => a - b); return [t, w[w.length >> 1]]; });
}
/** Odległość od nuty w półtonach, bez względu na oktawę: od -6 do 6. */
export const miss = (midi, note) => { const d = (((midi - note) % 12) + 12) % 12; return d > 6 ? d - 12 : d; };

/** O ile przesunąć nuty, żeby najlepiej zgadzały się ze śpiewem. frames: [chwila, midi]. Zwraca { shift, now, best } (trafienia 0..1). */
export function align(frames, notes, reach = 0.8) {
  const rate = (shift) => {
    let k = 0; let on = 0; let hit = 0;
    for (const [t, midi] of frames) {
      while (k < notes.length && notes[k][1] + shift < t) k++;
      if (k === notes.length) break;
      if (notes[k][0] + shift > t) continue;
      on++;
      if (Math.abs(miss(midi, notes[k][2])) < 0.7) hit++;
    }
    return on > frames.length * 0.3 ? hit / on : 0;
  };
  const now = rate(0);
  let best = now; let shift = 0;
  for (let i = -Math.round(reach / 0.05); i <= reach / 0.05; i++) { const r = rate(i * 0.05); if (r > best + 0.005 || (r > best - 0.005 && Math.abs(i * 0.05) < Math.abs(shift))) { best = Math.max(best, r); shift = i * 0.05; } }
  return { shift, now, best };
}

const clamp = (x) => Math.max(0, Math.min(1, x));
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
/** Siedem dźwięków gamy najlepiej pasującej do zebranego rozkładu. */
export function scale(hist) {
  let best = 0; let top = -1;
  for (let k = 0; k < 12; k++) { const v = MAJOR.reduce((a, d) => a + hist[(k + d) % 12], 0); if (v > top) { top = v; best = k; } }
  const out = new Array(12).fill(0);
  for (const d of MAJOR) out[(best + d) % 12] = 1;
  return out;
}

export class Judge {
  constructor(together, notes = null) { this.together = together; this.notes = notes; this.voice = [[], []]; this.music = []; }

  /** Ramka głosu: chwila w sekundach, wysokość, czystość tonu, głośność. */
  add(side, t, midi, clear, vol) { this.voice[side].push([t, midi, clear, vol]); }

  addMusic(t, frame) { if (frame) this.music.push([t, frame]); }

  /** Same ramki, w których ta osoba naprawdę śpiewa. */
  sung(side) {
    const mine = this.voice[side];
    if (!mine.length) return [];
    const loud = mine.map((f) => f[3]).sort((a, b) => a - b)[Math.floor(mine.length * 0.9)];
    const gate = Math.max(0.006, loud * 0.22); // cichszy dźwięk to podkład z głośników albo sąsiad
    const other = new Map(this.together ? this.voice[1 - side].map((f) => [f[0], f[3]]) : []);
    return mine.filter((f) => f[2] > 0.8 && f[3] > gate && !(other.get(f[0]) > 3 * f[3]));
  }

  /** Strój głosu tej osoby i jej nuty: tak powstaje ścieżka nagrana głosem. */
  melody(side) {
    const list = this.sung(side);
    let re = 0; let im = 0;
    for (const f of list) { re += Math.cos(2 * Math.PI * f[1]); im += Math.sin(2 * Math.PI * f[1]); }
    return toNotes(list, Math.atan2(im, re) / (2 * Math.PI));
  }

  /** Punkty za trafianie w ścieżkę. */
  byNotes(list, until) {
    const notes = this.notes.filter((n) => n[0] < until);
    const need = notes.reduce((a, n) => a + n[1] - n[0], 0);
    if (!need || list.length < 20) return { total: 0, exact: list.length / 1000, tone: 0, clean: 0, flow: 0 };
    let on = 0; let hit = 0; let off = 0; let good = 0;
    for (const [t, midi] of list) {
      let best = 99;
      for (const n of notes) { if (n[0] > t + 0.2) break; if (n[1] >= t - 0.2) best = Math.min(best, Math.abs(miss(midi, n[2]))); }
      if (best === 99) continue;
      on++;
      const v = clamp((1.3 - best) / 0.8);
      hit += v;
      if (v) { good++; off += best; }
    }
    if (!on) return { total: 0, exact: list.length / 1000, tone: 0, clean: 0, flow: 0 };
    const tone = hit / on;
    const clean = good ? clamp((0.55 - off / good) / 0.4) * clamp(good / on * 1.2) : 0;
    const flow = clamp(on * 0.05 / need * 1.15);
    const exact = 100 * (0.6 * tone + 0.15 * clean + 0.25 * flow * tone) ** 0.85;
    return { total: Math.round(exact), exact, tone: Math.round(tone * 100), clean: Math.round(clean * 100), flow: Math.round(flow * 100) };
  }

  /** `until`: do której sekundy piosenki śpiewano (liczy się tylko przy ścieżce). */
  result(until = Infinity) {
    const sung = [this.sung(0), this.sung(1)];
    if (this.notes?.length) return sung.map((list) => this.byNotes(list, until));
    // strój: wspólna odchyłka całego podkładu (a bez niego: głosów)
    let re = 0; let im = 0;
    const hist = new Array(12).fill(0);
    if (this.music.length > 20) {
      for (const [, m] of this.music) { re += m.re; im += m.im; m.c.forEach((x, i) => { hist[i] += x; }); }
    } else {
      for (const f of sung.flat()) { re += Math.cos(2 * Math.PI * f[1]); im += Math.sin(2 * Math.PI * f[1]); }
    }
    const tune = Math.atan2(im, re) / (2 * Math.PI);
    if (this.music.length <= 20) for (const f of sung.flat()) hist[((Math.round(f[1] - tune) % 12) + 12) % 12]++;
    const key = scale(hist);
    const longest = Math.max(sung[0].length, sung[1].length);
    return sung.map((list) => {
      if (list.length < 20) return { total: 0, exact: list.length / 1000, tone: 0, clean: 0, flow: 0 };
      let hit = 0; let off = 0; let steady = 0; let at = 0;
      list.forEach((f, i) => {
        const note = Math.round(f[1] - tune);
        const pc = ((note % 12) + 12) % 12;
        while (at < this.music.length && this.music[at][0] < f[0] - 0.35) at++;
        let best = -1;
        for (let k = at; k < this.music.length && this.music[k][0] <= f[0] + 0.35; k++) best = Math.max(best, this.music[k][1].c[pc]);
        hit += best < 0 ? key[pc] : clamp((best - 0.2) / 0.6);
        const before = list[i - 1];
        if (before && f[0] - before[0] < 0.12 && Math.abs(f[1] - before[1]) < 0.35) { steady++; off += Math.abs(f[1] - tune - note); }
      });
      const tone = hit / list.length;
      const clean = steady > 10 ? clamp((0.25 - off / steady) / 0.17) * clamp(steady / list.length / 0.6) : 0;
      const flow = clamp(list.length / longest * 1.1);
      const exact = 100 * (0.55 * tone + 0.3 * clean + 0.15 * flow) ** 0.75;
      return { total: Math.round(exact), exact, tone: Math.round(tone * 100), clean: Math.round(clean * 100), flow: Math.round(flow * 100) };
    });
  }
}
