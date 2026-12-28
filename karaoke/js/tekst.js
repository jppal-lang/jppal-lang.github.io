// Słowa i dokładne nuty. Strona nie ma w sobie żadnych tekstów: słowa bierze w chwili gry z otwartej bazy LRCLIB,
// a nuty ze słowami z pliku UltraStar, który ktoś z domu wczytał w tej przeglądarce.
import { load, save } from '../../wioska/js/dom.js';

const FILES = 'karaoke.pliki.v1'; const LINES = 'karaoke.slowa.v1';
export const getFile = (title) => load(FILES)?.[title] || null;
export const keepFile = (title, text) => save(FILES, { ...load(FILES), [title]: text });
export const getLines = (film) => load(LINES)?.[film] || null;
export const keepLines = (film, words) => save(LINES, { ...load(LINES), [film]: words });

/** Pliki UltraStar bywają stare i zapisane w kodowaniu Windows. */
export function decode(buffer) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buffer); } catch { return new TextDecoder('windows-1250').decode(buffer); }
}

/** Plik UltraStar: { title, artist, nuty: [[od, do, midi, sylaba, złota]], linie: [{ a, b, s: [[od, do, sylaba]] }] } albo null. */
export function parseUltra(text) {
  const head = {}; const nuty = []; const linie = [];
  let base = 0; let syl = []; let voice = 1;
  const close = () => { if (syl.length) linie.push({ a: syl[0][0], b: syl.at(-1)[1], s: syl }); syl = []; };
  let sec = null;
  for (const raw of text.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/)) {
    const h = raw.match(/^#([^:]+):(.*)$/);
    if (h) { head[h[1].trim().toUpperCase()] = h[2].trim(); continue; }
    const p = raw.match(/^\s*P\s*([1-9])/);
    if (p) { voice = +p[1]; continue; }
    if (/^\s*E\s*$/.test(raw)) break;
    if (voice !== 1) continue; // w duetach bierzemy pierwszy głos
    sec ||= (() => { const bpm = parseFloat((head.BPM || '').replace(',', '.')); const gap = parseFloat((head.GAP || '0').replace(',', '.')) / 1000; return bpm > 0 ? (beat) => +((gap || 0) + beat * 15 / bpm).toFixed(3) : null; })();
    if (!sec) return null;
    const n = raw.match(/^\s*([:*FRG])\s*(-?\d+)\s+(\d+)\s+(-?\d+)(?: (.*))?$/);
    if (n) {
      const a = sec(base + +n[2]); const b = sec(base + +n[2] + +n[3]);
      const word = (n[5] || '').replace(/^~+(?=\s*$)/, '~');
      syl.push([a, b, word]);
      if (n[1] === ':' || n[1] === '*') nuty.push([a, b, 60 + +n[4], word.trim(), n[1] === '*' ? 1 : 0]);
      continue;
    }
    const br = raw.match(/^\s*-\s*(-?\d+)(?:\s+(-?\d+))?/);
    if (br) { close(); if (/yes/i.test(head.RELATIVE || '')) base += +(br[2] ?? br[1]); }
  }
  close();
  return nuty.length > 8 ? { title: head.TITLE || '', artist: head.ARTIST || '', nuty, linie } : null;
}

/** Słowa z czasem każdej linijki (LRC). W linijce czas rozkładamy na wyrazy według ich długości. */
export function parseLrc(text) {
  const at = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/\[[^\]]*\]/g, '').replace(/<[^>]*>/g, '').trim();
    for (const m of raw.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)) at.push([+m[1] * 60 + +m[2], line]);
  }
  at.sort((x, y) => x[0] - y[0]);
  return at.flatMap(([a, line], i) => {
    if (!line) return [];
    const b = Math.min((at[i + 1]?.[0] ?? a + 6) - 0.1, a + 1.2 + line.length * 0.16);
    const words = line.split(/\s+/); const all = words.reduce((s, w) => s + w.length + 1, 0);
    let t = a;
    return [{ a, b, s: words.map((w) => { const from = t; t += (b - a) * (w.length + 1) / all; return [+from.toFixed(2), +t.toFixed(2), w + ' ']; }) }];
  });
}

/** Szuka słów w LRCLIB. Zwraca propozycje { linie, dlugosc } albo pustą listę. */
export async function findLines(song) {
  const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9ł ]/g, '');
  const name = plain(song.artist).split(' ').at(-1);
  for (const q of [`${song.artist} ${song.title}`, song.title]) {
    try {
      const r = await fetch('https://lrclib.net/api/search?q=' + encodeURIComponent(q), { signal: AbortSignal.timeout(12000) });
      if (!r.ok) continue;
      const list = (await r.json()).filter((x) => x.syncedLyrics && plain(x.artistName || '').includes(name) && plain(x.trackName || '').includes(plain(song.title)));
      const good = list.map((x) => ({ linie: parseLrc(x.syncedLyrics), dlugosc: x.duration || 0 })).filter((x) => x.linie.length > 3);
      if (good.length) return good;
    } catch { /* bez internetu albo baza milczy: gramy bez słów */ }
  }
  return [];
}
/** Wersja najbliższa długości filmu. `pewne`: różnica jest na tyle mała, że słowa powinny się zgadzać od razu. */
export function pickLines(list, total) {
  if (!list.length) return null;
  const best = [...list].sort((x, y) => Math.abs(x.dlugosc - total) - Math.abs(y.dlugosc - total))[0];
  return { linie: structuredClone(best.linie), pewne: total > 0 && Math.abs(best.dlugosc - total) < 2.5 };
}
export function slideLines(linie, by) { for (const l of linie) { l.a += by; l.b += by; for (const s of l.s) { s[0] += by; s[1] += by; } } }

/** Dwie linijki pod nutami: bieżąca wypełnia się kolorem, następna czeka. */
export class Words {
  constructor(box) { this.box = box; this.box.innerHTML = '<p class="teraz"></p><p class="potem"></p>'; this.set(null); }

  set(linie) { this.linie = linie; this.at = -1; this.box.hidden = !linie?.length; this.box.firstChild.replaceChildren(); this.box.lastChild.textContent = ''; }

  draw(t) {
    if (!this.linie?.length) return;
    let i = this.linie.findIndex((l) => l.b + 0.25 > t);
    if (i < 0) i = this.linie.length;
    const line = this.linie[i];
    const [top, low] = this.box.children;
    if (i !== this.at) {
      this.at = i;
      top.replaceChildren(...(line?.s || []).map((s) => { const el = document.createElement('span'); el.textContent = s[2].replace('~', ''); return el; }));
      low.textContent = this.linie[i + 1]?.s.map((s) => s[2].replace('~', '')).join('') || '';
    }
    if (!line) return;
    line.s.forEach((s, k) => { const v = Math.max(0, Math.min(1, (t - s[0]) / Math.max(0.05, s[1] - s[0]))); const el = top.children[k]; if (el && el.v !== v) { el.v = v; el.style.setProperty('--v', v.toFixed(3)); } });
    const left = line.a - t;
    top.dataset.za = left > 0.3 && left < 3.3 ? '●'.repeat(Math.ceil(left)) : '';
  }
}
