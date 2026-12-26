// Guślarz, czyli narrator: tekst układa AI przez istniejącego pośrednika Jana (ten sam co w Familiadzie), czyta go lektor.
// AI dostaje tylko to, co i tak widać na telewizorze, nigdy tajne role w trakcie gry.
// Gdy AI lub lektor nie odpowie na czas, zostaje tekst zapasowy i głos urządzenia.
import { PIN_HASH } from './gate.js';
import { load } from './dom.js';
import { stripTags, voicesPrompt, readVoices, voiceKey } from './lines.js';

const WORKER = 'https://familiada-ai.jp-palczewski.workers.dev';
// Stałe kwestie nagrane raz: glos/<klucz>.mp3 + index.json. Grają bez pośrednika i bez kosztów.
const STOCK = new URL('../glos/', import.meta.url).href;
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
    this.held = null; // pauza: { free: obietnica, open() }
    this.speech = null; // { hold(), release() } tego, co właśnie słychać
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

  /** Odpowiedź sąsiada na to, co ktoś do niego napisał. Sam tekst, bez lektora. */
  async reply(prompt) {
    if (this.mode !== 'ai') return '';
    const res = await this._post('/ai', { task: 'line', data: prompt }, 16000);
    return String((await res.json()).text || '');
  }

  async _write(situation) {
    const text = await this._ask(situation, STYLE, this.recent.slice(-5));
    this.recent.push(stripTags(text));
    return text;
  }

  /** Adres gotowego nagrania stałej kwestii albo null. Spis wczytuje się raz, a po błędzie przy następnej kwestii. */
  async _stock(text) {
    try {
      this.stock ||= fetch(STOCK + 'index.json', { signal: AbortSignal.timeout(4000) }).then(async (r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return new Set((await r.json()).files); });
      const key = await voiceKey(text);
      return (await this.stock).has(key) ? `${STOCK}${key}.mp3` : null;
    } catch { this.stock = null; return null; }
  }

  async _record(text) {
    const ready = await this._stock(text);
    if (ready) return ready;
    const res = await this._post('/tts', { text, quality: 'flash', voice: 'guslarz' }, 9000);
    return URL.createObjectURL(await res.blob());
  }

  /** Pauza: głos milknie w pół słowa, a następne zdanie czeka. */
  hold() {
    if (this.held) return;
    let open;
    const free = new Promise((resolve) => { open = resolve; });
    this.held = { free, open };
    this.speech?.hold();
  }

  /** Koniec pauzy: nagranie rusza z tego samego miejsca, a głos urządzenia od początku przerwanego zdania. */
  release() {
    if (!this.held) return;
    this.held.open();
    this.held = null;
    this.speech?.release();
  }

  stop() {
    this.token++;
    this.held?.open();
    this.held = null;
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
      await this.held?.free;
      if (token !== this.token) return;
      src = await this._record(line).catch(() => null);
    }
    await this.held?.free;
    if (token !== this.token) { if (src) URL.revokeObjectURL(src); return; }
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
      await this.held?.free;
      if (token !== this.token) { if (src) URL.revokeObjectURL(src); return; }
      next = record(i + 1);
      const text = stripTags(parts[i]);
      onStart(text, i);
      const heard = this.mode !== 'off' && ((src && await this._play(src)) || (token === this.token && await this._device(text)));
      if (!heard && token === this.token) await this._read(text);
      if (token !== this.token) { next?.then((u) => u && URL.revokeObjectURL(u)); return; }
    }
  }

  /** Wspólna oprawa czytania: zegar bezpieczeństwa, który staje na czas pauzy, i jeden koniec. */
  _speak(ms, start, { hold = () => {}, release = () => {}, end = () => {} } = {}) {
    return new Promise((resolve) => {
      let left = ms;
      let since = Date.now();
      let timer = 0;
      const done = (ok = true) => {
        clearTimeout(timer);
        if (this.speech === speech) this.finish = this.speech = null;
        end();
        resolve(ok);
      };
      const speech = {
        hold: () => { clearTimeout(timer); left -= Date.now() - since; hold(); },
        release: () => { since = Date.now(); timer = setTimeout(done, Math.max(0, left)); release(done); },
      };
      timer = setTimeout(done, ms);
      this.speech = speech;
      this.finish = done;
      start(done);
    });
  }

  /** Bez głosu: czas na przeczytanie tekstu z ekranu. */
  _read(text) { return this._speak(1500 + text.length * 55, () => {}); }

  _play(src) {
    const a = this.audio;
    const go = (done) => a.play().catch(() => { if (!this.held) done(false); }); // pauza też przerywa play()
    return this._speak(45000, (done) => {
      a.src = src;
      a.onended = () => done(true);
      a.onerror = () => done(false);
      go(done);
    }, { hold: () => a.pause(), release: go, end: () => { a.onended = a.onerror = null; a.pause(); URL.revokeObjectURL(src); } });
  }

  /** Zdanie po zdaniu, bo wstrzymywanie mowy w przeglądarkach bywa zawodne: po pauzie wraca przerwane zdanie. */
  _device(text) {
    const synth = globalThis.speechSynthesis;
    const voice = synth?.getVoices().find((v) => /^pl/i.test(v.lang));
    if (!voice) return Promise.resolve(false); // bez polskiego głosu lepiej sam tekst
    const parts = text.match(/[^.!?…]+[.!?…]*[”"]?\s*/g) || [text];
    let i = 0;
    let turn = 0;
    const go = (done) => {
      const mine = ++turn;
      if (i >= parts.length) { done(); return; }
      const u = new SpeechSynthesisUtterance(parts[i]);
      Object.assign(u, { voice, lang: 'pl-PL', rate: 0.95, pitch: 0.85 });
      u.onend = u.onerror = () => { if (mine === turn) { i++; go(done); } };
      synth.speak(u);
    };
    const quiet = () => { turn++; synth.cancel(); };
    return this._speak(4000 + text.length * 110, go, { hold: quiet, release: go, end: quiet });
  }
}
