// Głos Alberta: nagranie z folderu glos/, a gdy go nie ma, polski głos urządzenia. Gra nie woła płatnego lektora ani AI.
import { fileKey } from './kwestie.js';

const plVoice = () => {
  const all = (globalThis.speechSynthesis?.getVoices() || []).filter((v) => /^pl/i.test(v.lang));
  return all.find((v) => /marek|adam|jacek|krzysztof|jan\b/i.test(v.name)) || all[0] || null;
};

const STEP = 80; // jedna cyfra otwarcia ust w glos/index.json to tyle milisekund

export class Voice {
  constructor(speed = 1) {
    this.on = true;
    this.speed = speed; // testy skracają czekanie
    this.token = 0;
    this.mouth = () => {}; // dostaje otwarcie ust: 0, 1 albo 2
    this.audio = new Audio();
    this.files = fetch(new URL('../glos/index.json', import.meta.url)).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
    globalThis.speechSynthesis?.getVoices(); // przeglądarka dociąga listę głosów w tle
  }

  /** Wołane z kliknięcia, bo przeglądarki blokują dźwięk bez gestu. */
  unlock() { if (globalThis.speechSynthesis) speechSynthesis.speak(new SpeechSynthesisUtterance('')); }

  /** Porusza ustami w rytmie podanej funkcji; null zamyka usta. */
  lips(level, every) {
    clearInterval(this.lipsTimer);
    if (level) this.lipsTimer = setInterval(() => this.mouth(level()), every);
    else this.mouth(0);
  }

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
      function done() { clearTimeout(timer); self.lips(null); self.finish = null; resolve(); }
      this.finish = done;
      const chatter = () => this.lips(() => (Math.random() < 0.25 ? 0 : Math.random() < 0.6 ? 1 : 2), 120);
      if (!this.on) { chatter(); return; }
      const speak = () => {
        chatter();
        const v = plVoice();
        if (!v) { clearTimeout(timer); setTimeout(done, read); return; }
        const u = this.utterance = new SpeechSynthesisUtterance(text); // trzymamy uchwyt, bo Chrome gubi zdarzenia porzuconych wypowiedzi
        Object.assign(u, { voice: v, lang: v.lang, rate: 1.05, pitch: 0.95, onend: done, onerror: () => setTimeout(done, read) });
        speechSynthesis.speak(u);
      };
      if (!files[key]) { speak(); return; }
      this.audio.src = new URL(`../glos/${key}.mp3`, import.meta.url);
      this.audio.onended = done;
      this.audio.onerror = speak;
      this.lips(() => (this.audio.paused ? 0 : +(files[key][Math.floor(this.audio.currentTime * 1000 / STEP)] || 0)), STEP / 2);
      this.audio.play().catch(speak);
    });
    return token === this.token;
  }
}
