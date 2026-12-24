// Guślarz, czyli narrator: tekst układa AI przez istniejącego pośrednika Jana (ten sam co w Familiadzie), czyta go lektor.
// AI dostaje tylko to, co i tak widać na telewizorze, nigdy tajne role w trakcie gry.
// Gdy AI lub lektor nie odpowie na czas, zostaje tekst zapasowy i głos urządzenia.
import { PIN_HASH } from './gate.js';
import { load } from './dom.js';
import { stripTags, voicesPrompt, readVoices } from './lines.js';

const WORKER = 'https://familiada-ai.jp-palczewski.workers.dev';
const SILENCE = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==';
const STYLE = 'Nie jesteś teraz Karolem i to nie teleturniej ani święta. Jesteś Guślarzem, narratorem gry „Moja wioska”: gawędzisz przy piecu, polska wieś, lekki dreszczyk i dużo humoru, bez krwi i okrucieństwa. Powiedz 2–3 krótkie zdania. Fakty z opisu podaj dokładnie, wymień podane imię. Nie zgaduj, kto jest kim, i niczego o graczach nie zmyślaj.';

function workerUrl() {
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return load('wioska.test.ai') || ''; // testy nigdy nie zużywają kredytów
  return WORKER;
}

/** Jedno krótkie zapytanie tekstowe do AI (bez głosu). */
export async function askAi(data, ms = 8000) {
  const url = workerUrl();
  if (!url) throw new Error('AI niedostępne');
  const res = await fetch(url + '/ai', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-familiada-code': PIN_HASH },
    body: JSON.stringify({ task: 'line', data }), signal: AbortSignal.timeout(ms),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const text = String((await res.json()).text || '').trim();
  if (!text) throw new Error('pusty tekst');
  return text;
}

export class Narrator {
  constructor() {
    this.mode = 'ai'; // 'ai' | 'device' | 'off'
    this.token = 0;
    this.recent = [];
    this.failures = 0;
    this.pausedUntil = 0;
    this.audio = new Audio();
  }

  /** Wołane z dotknięcia: iPhone pozwala potem mówić temu samemu odtwarzaczowi bez kolejnych dotknięć. */
  unlock() {
    this.audio.src = SILENCE;
    this.audio.play().catch(() => {});
    if (globalThis.speechSynthesis) speechSynthesis.speak(new SpeechSynthesisUtterance(''));
  }

  async _post(path, body, ms) {
    const url = workerUrl();
    if (!url || Date.now() < this.pausedUntil) throw new Error('AI niedostępne');
    try {
      const res = await fetch(url + path, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-familiada-code': PIN_HASH },
        body: JSON.stringify(body), signal: AbortSignal.timeout(ms),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      this.failures = 0;
      return res;
    } catch (e) {
      if (++this.failures >= 3) { this.failures = 0; this.pausedUntil = Date.now() + 60000; } // przerwa, żeby gra nie czekała
      throw e;
    }
  }

  async _ask(situation, instruction, recent = []) {
    const res = await this._post('/ai', { task: 'line', data: { situation, instruction, recent } }, 6000);
    const text = String((await res.json()).text || '').trim();
    if (!text) throw new Error('pusty tekst');
    return text;
  }

  /** Kwestie wirtualnych sąsiadów na dziś, wszystkie w jednym zapytaniu. Zwraca zdania w kolejności planu. */
  async voices(plan, players, round) {
    if (this.mode !== 'ai') return plan.map((c) => c.text);
    const { situation, instruction } = voicesPrompt(plan, players, round);
    const text = await this._ask(situation, instruction).catch(() => '');
    return readVoices(text, plan, players);
  }

  async _write(situation) {
    const text = await this._ask(situation, STYLE, this.recent.slice(-5));
    this.recent.push(stripTags(text));
    return text;
  }

  async _record(text) {
    const res = await this._post('/tts', { text, quality: 'flash' }, 9000);
    return URL.createObjectURL(await res.blob());
  }

  stop() {
    this.token++;
    this.audio.pause();
    globalThis.speechSynthesis?.cancel();
    this.finish?.();
  }

  /**
   * Opowiada scenę. `situation` (jawne fakty) → tekst od AI; bez niej czytany jest gotowy `text`.
   * onStart(tekst) woła się w chwili, gdy zaczyna się mowa. Kończy się po ostatnim słowie.
   */
  async tell({ text, situation }, onStart = () => {}) {
    this.stop();
    const token = this.token;
    let line = text;
    let src = null;
    if (this.mode === 'ai') {
      if (situation) line = await this._write(situation).catch(() => text);
      if (token !== this.token) return;
      src = await this._record(line).catch(() => null);
      if (token !== this.token) { if (src) URL.revokeObjectURL(src); return; }
    }
    onStart(stripTags(line));
    if (this.mode === 'off') return;
    const played = src && await this._play(src);
    if (!played && token === this.token) await this._device(stripTags(line));
  }

  /** Dłuższa opowieść w częściach: ekran pokazuje tę, która jest czytana, a następna nagrywa się w tym czasie. */
  async tellParts(parts, onStart = () => {}) {
    this.stop();
    const token = this.token;
    const record = (i) => (this.mode === 'ai' && parts[i] ? this._record(parts[i]).catch(() => null) : null);
    let next = record(0);
    for (let i = 0; i < parts.length; i++) {
      const src = await next;
      if (token !== this.token) { if (src) URL.revokeObjectURL(src); return; }
      next = record(i + 1);
      const text = stripTags(parts[i]);
      onStart(text);
      const heard = this.mode !== 'off' && ((src && await this._play(src)) || (token === this.token && await this._device(text)));
      if (!heard && token === this.token) await this._read(text);
      if (token !== this.token) { next?.then((u) => u && URL.revokeObjectURL(u)); return; }
    }
  }

  /** Bez głosu: czas na przeczytanie tekstu z ekranu. */
  _read(text) {
    return new Promise((resolve) => {
      const done = () => { clearTimeout(timer); this.finish = null; resolve(); };
      const timer = setTimeout(done, 1500 + text.length * 55);
      this.finish = done;
    });
  }

  _play(src) {
    return new Promise((resolve) => {
      const a = this.audio;
      a.src = src;
      const guard = setTimeout(() => done(true), 45000);
      const done = (ok) => { clearTimeout(guard); a.pause(); URL.revokeObjectURL(src); this.finish = null; resolve(ok); };
      this.finish = () => done(true);
      a.onended = () => done(true);
      a.onerror = () => done(false);
      a.play().catch(() => done(false));
    });
  }

  _device(text) {
    const synth = globalThis.speechSynthesis;
    const voice = synth?.getVoices().find((v) => /^pl/i.test(v.lang));
    if (!voice) return Promise.resolve(false); // bez polskiego głosu lepiej sam tekst
    return new Promise((resolve) => {
      const u = new SpeechSynthesisUtterance(text);
      Object.assign(u, { voice, lang: 'pl-PL', rate: 0.95, pitch: 0.85 });
      const guard = setTimeout(() => done(), 4000 + text.length * 110);
      const done = () => { clearTimeout(guard); this.finish = null; resolve(true); };
      this.finish = done;
      u.onend = u.onerror = done;
      synth.speak(u);
    });
  }
}
