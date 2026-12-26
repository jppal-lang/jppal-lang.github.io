// Głos ciotki: nagranie z folderu glos/, a gdy go nie ma, polski głos urządzenia. Gra nie woła płatnego lektora ani AI.
import { fileKey } from './kwestie.js';

const plVoice = () => {
  const all = (globalThis.speechSynthesis?.getVoices() || []).filter((v) => /^pl/i.test(v.lang));
  return all.find((v) => /zofia|paulina|ewa|agnieszka|maja|zosia|google/i.test(v.name)) || all[0] || null;
};

export class Voice {
  constructor(speed = 1) {
    this.on = true;
    this.speed = speed; // testy skracają czekanie
    this.token = 0;
    this.audio = new Audio();
    this.files = fetch(new URL('../glos/index.json', import.meta.url)).then((r) => (r.ok ? r.json() : [])).then((x) => new Set(x)).catch(() => new Set());
    globalThis.speechSynthesis?.getVoices(); // przeglądarka dociąga listę głosów w tle
  }

  /** Wołane z kliknięcia, bo przeglądarki blokują dźwięk bez gestu. */
  unlock() { if (globalThis.speechSynthesis) speechSynthesis.speak(new SpeechSynthesisUtterance('')); }

  stop() { this.token++; this.audio.pause(); globalThis.speechSynthesis?.cancel(); this.finish?.(); }

  /** Mówi i kończy obietnicę po ostatnim słowie. Bez głosu czeka tyle, ile trwa czytanie. Zwraca false, gdy przerwano. */
  async say(text) {
    this.stop();
    const token = this.token;
    const files = await this.files;
    if (token !== this.token) return false;
    const key = fileKey(text);
    const read = (900 + text.length * 55) * this.speed;
    await new Promise((resolve) => {
      const timer = setTimeout(done, this.on ? read * 2.2 + 3000 * this.speed : read);
      const self = this;
      function done() { clearTimeout(timer); self.finish = null; resolve(); }
      this.finish = done;
      if (!this.on) return;
      const speak = () => {
        const v = plVoice();
        if (!v) { clearTimeout(timer); setTimeout(done, read); return; }
        const u = this.utterance = new SpeechSynthesisUtterance(text); // trzymamy uchwyt, bo Chrome gubi zdarzenia porzuconych wypowiedzi
        Object.assign(u, { voice: v, lang: v.lang, rate: 1.05, pitch: 1.1, onend: done, onerror: () => setTimeout(done, read) });
        speechSynthesis.speak(u);
      };
      if (!files.has(key)) { speak(); return; }
      this.audio.src = new URL(`../glos/${key}.mp3`, import.meta.url);
      this.audio.onended = done;
      this.audio.onerror = speak;
      this.audio.play().catch(speak);
    });
    return token === this.token;
  }
}
