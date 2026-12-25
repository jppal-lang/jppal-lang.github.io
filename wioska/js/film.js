// Sceny filmowe na ekranie TV. Pliki robi wioska-testy/filmy.py. Zanim film się wczyta (albo na słabym ekranie) widać jego kadr.
const LOOPS = new Set(['ognisko', 'taniec']);
const FADE = 700;
const STILL_MS = 5000; // tyle trwa sam kadr w ciągu kilku scen
const file = (name, type) => new URL(`../filmy/${name}.${type}`, import.meta.url).href;
export const still = (name) => file(name, 'webp');

const loaded = new Map();
/** Cały plik do pamięci, żeby scena ruszała bez czekania na sieć. */
function load(name) {
  if (!loaded.has(name)) {
    loaded.set(name, fetch(file(name, 'mp4')).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('brak filmu'))))
      .then((data) => URL.createObjectURL(new Blob([data], { type: 'video/mp4' })))
      .catch(() => { loaded.delete(name); return null; }));
  }
  return loaded.get(name);
}

export class Film {
  constructor(box) {
    this.box = box;
    this.lite = false; // same kadry
    this.onshot = () => {}; // (nazwa) przy każdym nowym ujęciu
    this.turn = 0;
    this.held = false;
    this.each = 0;
    this.later = null; // przejście do następnej sceny, które wypadło w czasie pauzy
  }

  async preload(names) {
    for (const n of names) if (!this.lite) await load(n);
  }

  /** Pauza gry: film staje na klatce i rusza z tego samego miejsca. */
  hold(on) {
    this.held = on;
    for (const v of this.box.querySelectorAll('video')) if (on) v.pause(); else if (!v.ended) v.play().catch(() => {});
    if (!on) { this.later?.(); this.later = null; }
  }

  /** Puszcza sceny po kolei. Ostatnia zapętla się albo zostaje na końcowym kadrze; z `again` ciąg wraca do sceny o tym numerze. */
  play(names, again = null, each = 0) {
    this.turn++;
    this.each = each; // najdłuższy czas jednej sceny w ciągu; 0 = do końca filmu
    this.box.hidden = false;
    this.box.classList.remove('gone');
    this._shot(names, 0, again, this.turn);
  }

  /** Jeden obraz z powolnym najazdem w tę i z powrotem: tło ekranu startowego. */
  picture(url) {
    this.turn++;
    this.box.hidden = false;
    this.box.classList.remove('gone');
    const shot = document.createElement('div');
    shot.className = 'shot drift';
    shot.style.backgroundImage = `url('${url}')`;
    this.box.replaceChildren(shot);
  }

  stop() {
    if (this.box.hidden || this.box.classList.contains('gone')) return;
    const turn = ++this.turn;
    this.box.classList.add('gone');
    setTimeout(() => { if (turn === this.turn) { this.box.hidden = true; this.box.replaceChildren(); } }, FADE);
  }

  _shot(names, i, again, turn) {
    const name = names[i];
    this.onshot(name);
    const last = i === names.length - 1 && again == null;
    const shot = document.createElement('div');
    shot.className = 'shot';
    shot.style.backgroundImage = `url('${still(name)}')`;
    const old = [...this.box.children];
    this.box.append(shot);
    setTimeout(() => old.forEach((x) => x.remove()), FADE);
    let moved = false;
    const next = () => {
      if (moved || last || turn !== this.turn) return;
      if (this.held) { this.later = next; return; }
      moved = true;
      this._shot(names, i + 1 < names.length ? i + 1 : again, again, turn);
    };
    const started = Date.now();
    let timer = last ? 0 : setTimeout(next, this.each || STILL_MS);
    if (this.lite) return;
    load(name).then((src) => {
      if (!src || turn !== this.turn || !shot.isConnected || (!LOOPS.has(name) && Date.now() - started > 1500)) return;
      const v = document.createElement('video');
      Object.assign(v, { muted: true, playsInline: true, autoplay: !this.held, loop: last && LOOPS.has(name), src });
      v.onplaying = () => { if (!this.each) clearTimeout(timer); v.classList.add('on'); };
      v.onerror = () => v.remove(); // zostaje kadr i jego zegar
      v.ontimeupdate = () => { if (v.duration - v.currentTime < FADE / 1000) next(); };
      v.onended = next;
      shot.append(v);
      if (!this.held) v.play().catch(() => {});
    });
  }
}
