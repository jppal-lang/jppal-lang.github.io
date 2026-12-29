// Ścieżka melodii: nuty płyną w stronę kreski „teraz”, a głosy rysują się tam, gdzie naprawdę trafiają.
import { miss, toNotes } from './ocena.js';
import { load, save } from '../../wioska/js/dom.js';

const KEY = 'karaoke.sciezki.v1';
/** Ścieżki zostają w tej przeglądarce. { nuty, z: 'glos' | 'muzyka' } dla filmu o tym identyfikatorze. */
export function getPath(id) { const p = load(KEY)?.[id]; return p?.wer === 2 ? p : null; } // starsze ścieżki powstały ze złym zegarem
export function keepPath(id, notes, from) { save(KEY, { ...load(KEY), [id]: { nuty: notes, z: from, wer: 2 } }); }
export function replacePath(id, path) { save(KEY, { ...load(KEY), [id]: path }); }
/** Przesuwa nuty w miejscu, więc ekran i punktacja widzą to samo. */
export function slide(notes, by) { for (const n of notes) { n[0] += by; n[1] += by; } }
export function dropPath(id) { const all = load(KEY) || {}; delete all[id]; save(KEY, all); }

const FRAME = 0.05;
export class Lane {
  /** colors: dwie trójki „r,g,b”. onHit(side, x, y, streak) przy każdej trafionej chwili, onNote(side, streak) po zaliczonej nucie. */
  constructor(canvas, colors, { onHit = () => {}, onNote = () => {} } = {}) { Object.assign(this, { cv: canvas, g: canvas.getContext('2d'), colors, onHit, onNote }); this.reset(null); }

  reset(notes) { this.notes = notes; this.trail = [[], []]; this.heard = []; this.mid = null; this.fill = [new Map(), new Map()]; this.streak = [0, 0]; this.done = [new Set(), new Set()]; this.sides = [0, 1]; }

  /** Dźwięk z podkładu, gdy nie ma jeszcze ścieżki. */
  hear(t, midi) { if (midi != null) this.heard.push([t, midi]); }

  /** Głos osoby `side`: rysujemy go w oktawie najbliższej nucie, a trafioną chwilę wpisujemy w nutę. */
  voice(side, t, midi) {
    const list = this.notes || this.live(t);
    let near = null; let gap = 0.4; // nuta, która właśnie brzmi, a w przerwie najbliższa
    for (const n of list) { const d = Math.max(n[0] - t, t - n[1], 0); if (d < gap) { gap = d; near = n; } if (!d) break; }
    const ref = near ? near[2] : this.mid ?? midi;
    const off = miss(midi, ref);
    const hit = near ? Math.abs(off) < 0.8 : null;
    this.trail[side].push([t, ref + off, hit]);
    if (hit && gap < 0.15) {
      const k = near;
      const f = this.fill[side].get(k) || [];
      f.push(t); this.fill[side].set(k, f);
      this.onHit(side, this.now, this.y(ref), this.streak[side]);
    }
  }

  /** Zamyka nuty, które już minęły: trafiona w połowie wydłuża serię, inna ją przerywa. */
  settle(t) {
    if (!this.notes) return;
    for (const n of this.notes) {
      if (n[1] > t - 0.3) break;
      for (const side of this.sides) {
        if (this.done[side].has(n)) continue;
        this.done[side].add(n);
        const share = (this.fill[side].get(n)?.length || 0) * FRAME / (n[1] - n[0]);
        this.streak[side] = share > 0.45 ? this.streak[side] + 1 : 0;
        this.onNote(side, this.streak[side]);
      }
    }
  }

  live(t) { return toNotes(this.heard.filter((f) => f[0] > t - 5)); }

  y(m) { return this.h / 2 - (m - (this.mid ?? 64)) * this.row; }

  draw(t) {
    const { cv, g } = this;
    const w = cv.clientWidth; const h = this.h = cv.clientHeight; const px = Math.min(2, devicePixelRatio || 1);
    if (!w) return;
    if (cv.width !== Math.round(w * px) || cv.height !== Math.round(h * px)) { cv.width = Math.round(w * px); cv.height = Math.round(h * px); }
    g.setTransform(px, 0, 0, px, 0, 0);
    g.clearRect(0, 0, w, h);
    const back = w < 600 ? 1.3 : 2.4; const ahead = this.notes ? (w < 600 ? 3.2 : 5) : 1;
    const now = this.now = w * back / (back + ahead);
    const x = (s) => now + (s - t) * w / (back + ahead);
    const list = (this.notes || this.live(t)).filter((n) => n[1] > t - back - 0.5 && n[0] < t + ahead + 0.5);
    if (list.length) { const ms = list.map((n) => n[2]).sort((a, b) => a - b); const c = (ms[0] + ms.at(-1)) / 2; this.mid = this.mid == null ? c : this.mid + (c - this.mid) * 0.04; }
    if (!list.length && this.note) { g.fillStyle = '#dcc3d2'; g.font = `700 ${Math.min(26, w / 32)}px Figtree,system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(this.note, w / 2, h / 2); g.textAlign = 'left'; }
    const span = Math.max(13, ...list.map((n) => 2 * Math.abs(n[2] - (this.mid ?? 64)) + 4));
    this.row = this.row ? this.row + (h / span - this.row) * 0.08 : h / span;
    const y = (m) => this.y(m);
    // pięciolinia pobiegu
    g.lineWidth = 1.5;
    for (let i = 1; i < 6; i++) { g.strokeStyle = '#ffffff17'; g.beginPath(); g.moveTo(0, h * i / 6); g.lineTo(w, h * i / 6); g.stroke(); }
    const past = g.createLinearGradient(0, 0, now, 0); past.addColorStop(0, '#ffffff00'); past.addColorStop(1, '#ffe2aa1f');
    g.fillStyle = past; g.fillRect(0, 0, now, h);
    const thick = Math.min(34, Math.max(16, this.row * 1.35));
    const pill = (a, b, cy, tall) => { g.beginPath(); g.roundRect(a, cy - tall / 2, Math.max(tall * 0.6, b - a), tall, tall / 2); };
    for (const n of list) {
      const a = x(n[0]) + 1.5; const b = x(n[1]) - 1.5; const cy = y(n[2]);
      const long = n[4] ?? n[1] - n[0] > 0.9; // długa nuta: złota
      const soon = n[1] >= t && n[0] <= t;
      g.shadowColor = long ? '#ffcf5a' : '#ffffff'; g.shadowBlur = soon ? 26 : long ? 14 : 0;
      pill(a, b, cy, thick);
      g.fillStyle = n[1] < t ? '#ffffff2b' : long ? '#ffcf5a' : '#fff6e6'; g.fill();
      g.shadowBlur = 0;
      // połówki nuty wypełniają się kolorami trafiających osób
      const two = this.sides.length > 1;
      for (const side of this.sides) {
        const f = this.fill[side].get(n);
        if (!f) continue;
        g.save(); pill(a, b, cy, thick); g.clip();
        g.fillStyle = `rgb(${this.colors[side]})`;
        const top = two && side ? cy : cy - thick / 2; const tall = two ? thick / 2 : thick;
        for (const s of f) g.fillRect(x(s - FRAME), top, x(s + FRAME * 0.6) - x(s - FRAME), tall);
        g.restore();
      }
    }
    // sylaby pod nutami, jeśli są w pliku
    const font = Math.min(30, Math.max(17, h * 0.1));
    g.font = `700 ${font}px Figtree,system-ui,sans-serif`; g.textBaseline = 'top'; g.lineJoin = 'round'; g.lineWidth = 5; g.strokeStyle = '#12060f';
    let edge = -99;
    for (const n of list) {
      if (!n[3] || n[3] === '~') continue;
      const at = Math.max(edge, x(n[0]) + 2); const low = Math.min(h - font - 4, y(n[2]) + thick / 2 + 4);
      g.fillStyle = n[1] < t ? '#ffffff66' : n[0] <= t ? '#ffcf5a' : '#fff3dc';
      g.strokeText(n[3], at, low); g.fillText(n[3], at, low);
      edge = at + g.measureText(n[3]).width + 5;
    }
    // głosy: świecące wstęgi
    g.lineCap = g.lineJoin = 'round';
    this.trail.forEach((tr, side) => {
      while (tr.length && tr[0][0] < t - back - 1) tr.shift();
      const rgb = this.colors[side];
      const runs = [];
      tr.forEach((q, i) => { const p = tr[i - 1]; if (!p || q[0] - p[0] > 0.2 || Math.abs(q[1] - p[1]) > 4) runs.push([]); runs.at(-1).push(q); });
      for (const r of runs) {
        if (r.length < 2) continue;
        const line = () => { g.beginPath(); g.moveTo(x(r[0][0]), y(r[0][1])); for (let i = 1; i < r.length - 1; i++) g.quadraticCurveTo(x(r[i][0]), y(r[i][1]), (x(r[i][0]) + x(r[i + 1][0])) / 2, (y(r[i][1]) + y(r[i + 1][1])) / 2); g.lineTo(x(r.at(-1)[0]), y(r.at(-1)[1])); g.stroke(); };
        g.strokeStyle = `rgba(${rgb},.28)`; g.lineWidth = 13; line();
        g.strokeStyle = `rgb(${rgb})`; g.lineWidth = 4.5; line();
      }
      const last = tr.at(-1);
      if (last && t - last[0] < 0.25) {
        g.shadowColor = `rgb(${rgb})`; g.shadowBlur = 24; g.fillStyle = `rgb(${rgb})`;
        g.beginPath(); g.arc(now, y(last[1]), last[2] ? 13 : 9, 0, 7); g.fill();
        g.shadowBlur = 0; g.fillStyle = '#fff'; g.beginPath(); g.arc(now, y(last[1]), 4.5, 0, 7); g.fill();
      }
    });
    const bar = g.createLinearGradient(0, 0, 0, h); bar.addColorStop(0, '#ffe2aa00'); bar.addColorStop(0.5, '#ffe2aa'); bar.addColorStop(1, '#ffe2aa00');
    g.fillStyle = bar; g.fillRect(now - 1.5, 0, 3, h);
  }
}
