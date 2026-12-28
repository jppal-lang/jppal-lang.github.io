// Ścieżka melodii: nuty płyną w stronę kreski „teraz”, a głosy rysują się tam, gdzie naprawdę trafiają.
import { miss, toNotes } from './ocena.js';
import { load, save } from '../../wioska/js/dom.js';

const KEY = 'karaoke.sciezki.v1';
/** Ścieżki zostają w tej przeglądarce. { nuty, z: 'glos' | 'muzyka' } dla filmu o tym identyfikatorze. */
export const getPath = (id) => load(KEY)?.[id] || null;
export function keepPath(id, notes, from) { save(KEY, { ...load(KEY), [id]: { nuty: notes, z: from } }); }
export function dropPath(id) { const all = load(KEY) || {}; delete all[id]; save(KEY, all); }

export class Lane {
  constructor(canvas, colors) { this.cv = canvas; this.g = canvas.getContext('2d'); this.colors = colors; this.reset(null); }

  reset(notes) { this.notes = notes; this.trail = [[], []]; this.heard = []; this.mid = null; }

  /** Dźwięk z podkładu, gdy nie ma jeszcze ścieżki. */
  hear(t, midi) { if (midi != null) this.heard.push([t, midi]); }

  /** Głos osoby `side`: rysujemy go w oktawie najbliższej nucie. */
  voice(side, t, midi) {
    const list = this.notes || this.live(t);
    let near = null; let gap = 0.4; // nuta, która właśnie brzmi, a w przerwie najbliższa
    for (const n of list) { const d = Math.max(n[0] - t, t - n[1], 0); if (d < gap) { gap = d; near = n; } if (!d) break; }
    const ref = near ? near[2] : this.mid ?? midi;
    const off = miss(midi, ref);
    this.trail[side].push([t, ref + off, near ? Math.abs(off) < 0.8 : null]);
  }

  live(t) { return toNotes(this.heard.filter((f) => f[0] > t - 5)); }

  draw(t) {
    const { cv, g } = this;
    const w = cv.clientWidth; const h = cv.clientHeight; const px = devicePixelRatio || 1;
    if (!w) return;
    if (cv.width !== Math.round(w * px) || cv.height !== Math.round(h * px)) { cv.width = Math.round(w * px); cv.height = Math.round(h * px); }
    g.setTransform(px, 0, 0, px, 0, 0);
    g.clearRect(0, 0, w, h);
    const back = 3; const ahead = this.notes ? 5 : 1.2;
    const now = w * back / (back + ahead);
    const x = (s) => now + (s - t) * w / (back + ahead);
    const list = (this.notes || this.live(t)).filter((n) => n[1] > t - back - 0.5 && n[0] < t + ahead + 0.5);
    if (list.length) { const ms = list.map((n) => n[2]).sort((a, b) => a - b); const c = (ms[0] + ms.at(-1)) / 2; this.mid = this.mid == null ? c : this.mid + (c - this.mid) * 0.04; }
    const mid = this.mid ?? 64;
    const span = Math.max(14, ...list.map((n) => 2 * Math.abs(n[2] - mid) + 4));
    const row = h / span;
    const y = (m) => h / 2 - (m - mid) * row;
    g.strokeStyle = '#ffffff14'; g.lineWidth = 1;
    for (let m = Math.ceil(mid - span / 2); m < mid + span / 2; m += 2) { g.beginPath(); g.moveTo(0, y(m)); g.lineTo(w, y(m)); g.stroke(); }
    const thick = Math.min(26, Math.max(10, row * 1.1));
    g.lineCap = 'round';
    for (const n of list) {
      g.strokeStyle = n[1] < t ? '#fff1d055' : '#fff1d0';
      g.lineWidth = thick;
      const a = x(n[0]) + thick / 2; const b = Math.max(a + 0.1, x(n[1]) - thick / 2);
      g.beginPath(); g.moveTo(a, y(n[2])); g.lineTo(b, y(n[2])); g.stroke();
    }
    this.trail.forEach((tr, side) => {
      while (tr.length && tr[0][0] < t - back - 1) tr.shift();
      g.strokeStyle = this.colors[side];
      const shift = side ? 3 : -3; // gdy oboje trafiają, widać oba głosy
      for (let i = 1; i < tr.length; i++) {
        const [p, q] = [tr[i - 1], tr[i]];
        if (q[0] - p[0] > 0.2 || Math.abs(q[1] - p[1]) > 4) continue;
        g.lineWidth = q[2] ? thick * 0.5 : thick * 0.26;
        g.beginPath(); g.moveTo(x(p[0]), y(p[1]) + shift); g.lineTo(x(q[0]), y(q[1]) + shift); g.stroke();
      }
      const last = tr.at(-1);
      if (last && t - last[0] < 0.25) { g.fillStyle = this.colors[side]; g.beginPath(); g.arc(now, y(last[1]) + shift, thick * 0.55, 0, 7); g.fill(); }
    });
    g.strokeStyle = '#fff1d0'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(now, 0); g.lineTo(now, h); g.stroke();
  }
}
