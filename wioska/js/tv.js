// Ekran TV: prowadzi grę, trzyma cały stan i opowiada. Telefony tylko wysyłają wybory.
import * as G from './engine.js';
import { step as botStep } from './bots.js';
import { AI_MAX, plainReply, readReply, sayPrompt } from './chat.js';
import { ROLES, BOTS, MIN_PLAYERS, MAX_PLAYERS, MIN_PEOPLE, bandSize, unluckySize } from './roles.js';
import { Room, makeCode, makeIdentity, sharedKey, idFromPub, pickBroker, seal, unseal, b64u, unb64u } from './net.js';
import { $, esc, html, load, save, qrSvg, keepAwake, onReturn } from './dom.js';
import { requirePin } from './gate.js';
import { Narrator } from './narrator.js';
import { lineFor, seerShort, storyParts, wrongCallLine } from './lines.js';
import { drawBackdrop, drawVillage, spots, villageGrid } from './scene.js';
import { Film } from './film.js';
import { SHOT_MS, POOLS, INTRO_SHOTS, RULES_SHOTS, DEAL_SHOTS, SHOT_SOUNDS, ALL_SHOTS, introScene, draw } from './shots.js';
import { openCinema } from './cinema.js';
import { Fx } from './fx.js';
import { openCards, portrait, scenery } from './cards.js';
import { newJournal, digest, journalHtml } from './journal.js';
import { ask, openDemo, openOptions } from './options.js';
import { unlockSound, bell, setWind, music, hit, duck, setMuted, holdSound } from './sound.js';

const SAVE = 'wioska.tv.v2';
const SILENCE_MS = 90000; // tyle bez żadnego telefonu i gra sama staje (nie opowiada do pustego pokoju)
const HOLD_MS = 40000;    // najdłużej tyle czekamy, aż narrator skończy
const DEMO_REST_MS = 120000; // tyle widać finał demo, zanim samo się zamknie
const DEMO_MAX_MS = 45 * 60000;
const DAY_LENGTHS = [120, 240, 360];
const VOICES = { ai: 'Guślarz: głos AI', device: 'Guślarz: głos urządzenia', off: 'Guślarz: tylko tekst' };

let game = null; // { code, identity, state, pubs: {id: klucz publiczny telefonu} }
let room = null;
let busyUntil = 0;  // narrator mówi: fazy opowiadane nie kończą się wcześniej
let veiled = false; // wynik nocy lub wyroku czeka na pierwsze słowo narratora
let spoken = '';
let quietReason = '';
let lastHeard = Date.now();
let compact = false; // telefon jako Guślarz (gra bez telewizora)
let asleep = false; // gra stanęła, bo ten ekran był zablokowany
let peek = true; // w demo: karty botów na wierzchu
let diary = true; // w demo: otwarty dziennik
let frozenAt = null; // chwila, w której stanęła gra
const keys = new Map(); // id → wspólny klucz z telefonem
const narrator = new Narrator();
const now = () => Date.now();
/** Stały skład postaci, tylko dla testów na localhost. */
const testCards = () => (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? load('wioska.test.cards') : null);

/** Demo niczego nie zapisuje, więc nie nadpisze przerwanej gry. */
const persist = () => { if (!game.demo) save(SAVE, game); };

// ——— Wysyłanie ———
async function keyFor(id) {
  if (!keys.has(id)) keys.set(id, await sharedKey(game.identity, game.pubs[id]));
  return keys.get(id);
}
function sendPublic() {
  if (!veiled) room?.send({ t: 'pub', k: game.identity.pub, s: { ...G.publicView(game.state, now()), say: spoken } });
}
async function sendPrivate(id) {
  if (veiled || !game.pubs[id]) return;
  const view = G.privateView(game.state, id);
  room?.send({ t: 'priv', to: id, c: b64u(await seal(await keyFor(id), view)) });
}
function changed() {
  if (!veiled) digest(game.state);
  persist();
  render();
  sendPublic();
  game.state.players.forEach((p) => sendPrivate(p.id));
}

// ——— Odbieranie ———
async function onMessage(m) {
  if (!m.pub || typeof m.pub !== 'string') return;
  let id;
  let act = null;
  try {
    id = await idFromPub(m.pub);
    if (m.c) {
      const known = game.pubs[id] === m.pub;
      const key = known ? await keyFor(id) : await sharedKey(game.identity, m.pub);
      act = await unseal(key, unb64u(m.c));
    }
  } catch { return; } // uszkodzona albo podrobiona wiadomość
  lastHeard = now();
  if (!act) { sendPublic(); if (game.pubs[id]) sendPrivate(id); return; }

  const s = game.state;
  if (act.a !== 'join' && act.a !== 'leave' && (act.round !== s.round || act.phase !== s.phase)) { sendPrivate(id); return; }
  if (veiled) return;
  let ok = false;
  if (act.a === 'join') { ok = G.join(s, id, act.name); if (ok) game.pubs[id] = m.pub; }
  else if (act.a === 'leave') ok = G.leave(s, id);
  else if (act.a === 'ready') ok = G.setReady(s, id);
  else if (act.a === 'mask') ok = G.setMask(s, id, act.i, act.to);
  else if (act.a === 'pick') ok = G.pick(s, id, act.target);
  else if (act.a === 'fish') ok = G.fish(s, id, act.target);
  else if (act.a === 'vote') ok = G.vote(s, id, act.target);
  else if (act.a === 'say') { const entry = G.say(s, id, act.to, act.text, act.n); ok = !!entry; if (entry) answer(s, entry); }
  else if (act.a === 'slip') { ok = G.markSlip(s, id, act.target, now()); if (ok && s.phase !== 'day') { entered(); return; } }
  else if (act.a === 'shoot') { ok = G.shoot(s, id, act.target, now()); if (ok) { entered(); return; } }
  else if (act.a === 'clock') ok = G.stopClock(s, id);
  else if (act.a === 'call') { ok = G.callBand(s, id, act.target, now()); if (ok) { bandCalled(); return; } }
  else if (act.a === 'pardon') { ok = G.pardon(s, id, now()); if (ok) { entered(); return; } }
  if (!ok) { sendPublic(); return; }
  persist();
  render();
  sendPublic();
  if (s.phase === 'roles') s.players.forEach((p) => sendPrivate(p.id)); // gotowość Czorta odsłania maski pomocnikom
  else sendPrivate(id);
}

// ——— Pauza ———
/** Zatrzymuje albo puszcza dalej wszystko, co biegnie na tym ekranie: głos, film, muzykę i ich zegary. */
function freeze(on) {
  if (on === (frozenAt != null)) return;
  if (on) { frozenAt = now(); clearTimeout(take.timer); narrator.hold(); } else {
    const gap = now() - frozenAt;
    frozenAt = null;
    busyUntil += gap;
    take.at += gap;
    if (game.demo) game.demo += gap;
    narrator.release();
  }
  film.hold(on);
  holdSound(on);
}
function setPaused(on) {
  const s = game.state;
  if ((s.pausedLeft != null) !== on && !G.pause(s, now())) return false;
  freeze(on);
  return true;
}

// ——— Przebieg gry ———
/** Po każdej zmianie fazy: dźwięk, opowieść, odsłonięcie wyniku. */
function entered() {
  const s = game.state;
  const { phase } = s;
  if (s.pausedLeft == null) freeze(false);
  if (phase === 'end') diary = false; // finał zajmuje cały ekran
  spoken = '';
  quietReason = '';
  showPrivate(false);
  setWind(phase === 'night');
  if (phase === 'sentence' && s.tally.condemned) hit('cios');
  if (phase === 'night') bell(1, 131);
  if (phase === 'dawn') hit('kogut', 1.3); // razem z kogutem na filmie
  if (phase === 'vote' || phase === 'end') bell(3);
  if (phase === 'roles') { veiled = false; tellStory('intro'); return; }
  const line = lineFor(G.publicView(s, now()));
  veiled = !!line && ['dawn', 'dusk', 'end'].includes(phase);
  busyUntil = line ? now() + HOLD_MS : 0;
  if (veiled) { persist(); render(); } else changed();
  if (!line) { narrator.stop(); return; }
  const mine = `${phase}${s.round}`;
  const current = () => game?.state === s && mine === `${s.phase}${s.round}`;
  const say = line.parts ? narrator.tellParts.bind(narrator, line.parts) : narrator.tell.bind(narrator, line);
  say((text) => {
    if (!current()) return;
    spoken = line.parts && spoken ? `${spoken} ${text}` : text;
    if (veiled && phase !== 'dawn') hit(phase === 'end' || s.dusk.czort || s.dusk.child ? 'final' : 'cios');
    veiled = false;
    changed();
  }).catch(() => {}).then(() => {
    if (!current()) return;
    veiled = false;
    if (phase === 'day' && s.pausedLeft == null) { // opowieść o wydarzeniu nie zabiera czasu na naradę, a sąsiedzi mówią dopiero po niej
      s.deadline += now() - s.startedAt;
      s.startedAt = now();
    }
    busyUntil = now() + 2500;
    changed();
  });
}
/**
 * Początek gry: 'intro' → 'choice' (gra czy zasady) → ewentualnie 'rules' → 'outro'.
 * Dopóki s.story nie jest puste, zegar oglądania kart nie biegnie.
 */
let storyNo = 0;
function tellStory(stage) {
  const s = game.state;
  const no = ++storyNo;
  part = 0;
  const parts = stage === 'choice' ? [] : storyParts(stage, s.players.length);
  narrator.stop();
  s.story = stage === 'outro' ? null : stage;
  if (stage === 'choice') G.setClock(s, G.TIMES.choice, now()); // bez wyboru gra ruszy sama
  if (stage === 'outro') G.setClock(s, G.TIMES.roles, now());
  spoken = stage === 'choice' ? 'Guślarz pyta, czy znacie zwyczaje tej wioski. Wybierzcie na jego ekranie.' : '';
  busyUntil = stage === 'outro' ? now() + HOLD_MS : 0;
  changed();
  if (stage === 'choice') return;
  const current = () => game?.state === s && s.phase === 'roles' && no === storyNo;
  narrator.tellParts(parts, (text, i) => {
    if (!current()) return;
    spoken = text;
    part = stage === 'intro' ? introScene(parts.length, i) : i;
    changed();
  }).catch(() => {}).then(() => {
    if (!current()) return;
    if (stage === 'outro') { busyUntil = now() + 2500; changed(); }
    else tellStory(!game.demo && (stage === 'intro' || s.pausedLeft != null) ? 'choice' : 'outro'); // przerwane zasady można włączyć jeszcze raz
  });
}
/** Po wskazaniu bandy: trafienie kończy dzień, pudło Guślarz tylko ogłasza. */
function bandCalled() {
  const s = game.state;
  if (s.phase !== 'day') { entered(); return; }
  const { round } = s;
  const plain = (id) => s.players.find((p) => p.id === id).name;
  changed();
  const call = s.calls.at(-1);
  narrator.tell(wrongCallLine(plain(call.by), call.list.map(plain)), (text) => {
    if (game?.state !== s || s.phase !== 'day' || s.round !== round) return;
    spoken = text;
    changed();
  }).catch(() => {});
}
function choose(stage) {
  const s = game.state;
  setPaused(false);
  lastHeard = now();
  quietReason = '';
  tellStory(stage);
}

function loop() {
  if (!game) return;
  const s = game.state;
  const playing = !['lobby', 'end'].includes(s.phase);
  if (game.demo) {
    lastHeard = now(); // demo nie czeka na telefony
    if (playing || diary) game.ended = now(); // otwarty dziennik można doczytać
    if (frozenAt == null && now() - game.ended > DEMO_REST_MS || frozenAt == null && now() - game.demo > DEMO_MAX_MS) { closeDemo(); return; }
  }
  if (playing && s.pausedLeft == null) {
    // liczą się tylko prawdziwi gracze: wirtualni sąsiedzi sami nie utrzymają gry przy życiu
    const people = s.players.filter((p) => !p.bot);
    const acting = s.phase === 'night' ? people.filter((p) => p.alive) : people;
    const done = s.phase === 'night' ? s.picks : s.votes;
    const untouched = ['night', 'vote'].includes(s.phase) && acting.length > 0 && !acting.some((p) => done[p.id]);
    const telling = ['roles', 'dawn', 'day', 'sentence', 'dusk'].includes(s.phase) && now() < busyUntil;
    if (now() - lastHeard > SILENCE_MS) autoPause('Telefony milczą, więc gra czeka. Kliknij „Wznów”, gdy wrócicie.');
    else if (untouched && now() >= s.deadline) autoPause('Nikt nic nie wybrał, więc gra czeka. Kliknij „Wznów”.');
    else if (s.story) { if (s.story === 'choice' && now() >= s.deadline) tellStory('outro'); }
    else if (!telling) {
      const moved = botStep(s, now());
      if (moved === 'plan') speakPlan(s);
      if (moved === 'call') { bandCalled(); return; }
      if (moved === 'pardon' || G.tick(s, now())) entered();
      else if (moved) changed();
    }
  }
  drawTimer();
}
/** AI ubiera w słowa to, co wirtualni sąsiedzi już postanowili powiedzieć. */
async function speakPlan(s) {
  const { plan } = s;
  const texts = await narrator.voices(plan, s.players, s.round);
  plan.forEach((c, i) => { if (!s.said.includes(c)) c.text = texts[i]; });
}
/** Bot odpisuje graczowi. Treść ustala chat.js, AI tylko dobiera słowa; bez AI zostaje gotowe zdanie. */
async function answer(s, entry) {
  const text = s.chatAi < AI_MAX && narrator.mode === 'ai' ? (s.chatAi++, await narrator.reply(sayPrompt(s, entry)).catch(() => '')) : '';
  entry.a = (text && readReply(s, entry, text)) || plainReply(s, entry);
  if (game?.state === s && s.phase === 'day') changed();
}
function autoPause(reason) {
  setPaused(true);
  // po wznowieniu zostaje czas na wybór
  game.state.pausedLeft = Math.max(game.state.pausedLeft, 30000);
  quietReason = reason;
  changed();
}

// ——— Rysowanie ———
/** Ostatnie zdania z narady; gdy ktoś pisze z botami, na górze jest ta rozmowa. */
function talkRows(s) {
  const today = s.chat.filter((c) => c.round === s.round).slice(-2);
  const chat = today.reduce((n, c) => n + c.q.length + (c.a || '').length, 0) > 260 ? today.slice(-1) : today; // dłuższa rozmowa zasłoniłaby domy
  const said = s.said.slice(chat.length ? -1 : -4).map((c) => `<li><b>${nameOf(c.id)}</b>: ${esc(c.text)}</li>`);
  return [...said, ...chat.map((c) => `<li class="asked"><b>${nameOf(c.by)} ▸ ${nameOf(c.to)}</b>: ${esc(c.q)}</li><li class="reply"><b>${nameOf(c.to)}</b>: ${c.a ? esc(c.a) : '…'}</li>`)].join('');
}
const nameOf = (id) => esc(game.state.players.find((p) => p.id === id)?.name);

/** Kto według kogo powiedział, że jest Wiedźmakiem. Jawne, żeby nikt nie zaznaczał po cichu. */
function slipRows(s) {
  const on = {};
  for (const [by, target] of Object.entries(s.slips)) (on[target] ||= []).push(nameOf(by));
  return Object.entries(on).map(([target, by]) => `<p>„Jestem Wiedźmakiem”? ${nameOf(target)}: ${by.length} z ${G.marksNeeded(s)} (${by.join(', ')})</p>`).join('');
}

const lobbySize = (s) => Math.max(s.size, s.players.length);
/** Skład gry w poczekalni: na ile osób gramy i jakie karty Guślarz rozda. Kogo wylosuje, wie dopiero po starcie. */
function setup(s) {
  const n = lobbySize(s);
  const [band, unlucky] = [bandSize(n), unluckySize(n)];
  const good = n - band - unlucky;
  const cards = (first, count) => `${first ? portrait(first) : ''}${'<i></i>'.repeat(count - (first ? 1 : 0))}`;
  const group = (cls, title, count, first) => (count ? `<span class="hand ${cls}" style="--n:${count}"><span>${cards(first, count)}</span><b>${title}: ${count}</b></span>` : '');
  const virtual = n - s.players.length;
  return `<div class="setup">
    <div class="count"><button class="btn" id="less" aria-label="Mniej osób"${n <= Math.max(MIN_PLAYERS, s.players.length) ? ' disabled' : ''}>−</button><h1>Gramy na ${n} osób</h1><button class="btn" id="more" aria-label="Więcej osób"${n >= MAX_PLAYERS ? ' disabled' : ''}>+</button>${ask('size')}</div>
    <p>${virtual ? `Przy stole: ${s.players.length}. Wirtualni sąsiedzi zajmą wolne domy: ${virtual}.` : 'Wszystkie domy zajmują prawdziwi gracze.'}</p>
    <div class="hands">${group('band', 'Czarcia banda', band, 'czort')}${group('', 'Wioska', good, 'jasnowidzka')}${group('odd', 'Pechowcy', unlucky)}${ask('hands')}</div>
    <p class="small">${choicesNow(s)}</p>
    <div class="tools"><button class="btn main" id="options">Opcje gry</button><button class="btn" data-cards>Postacie</button></div></div>`;
}
const VOICE_SHORT = { ai: 'głos AI', device: 'głos urządzenia', off: 'bez głosu' };
const choicesNow = (s) => `Narada ${s.dayLen / 60} min, wydarzenia ${s.eventsOn ? 'włączone' : 'wyłączone'}, ${VOICE_SHORT[narrator.mode]}, muzyka ${silent ? 'wyłączona' : 'włączona'}`;
const isLite = () => document.body.classList.contains('lite');
const onOff = [[true, 'Włączone'], [false, 'Wyłączone']];
function optionRows() {
  const s = game.state;
  const rows = [
    { key: 'size', value: lobbySize(s), choices: Array.from({ length: MAX_PLAYERS - MIN_PLAYERS + 1 }, (_, i) => [MIN_PLAYERS + i, MIN_PLAYERS + i, MIN_PLAYERS + i < s.players.length]) },
    { key: 'len', value: s.dayLen, choices: DAY_LENGTHS.map((x) => [x, `${x / 60} min`]) },
    { key: 'events', value: s.eventsOn, choices: onOff },
    { key: 'voice', value: narrator.mode, choices: [['ai', 'AI'], ['device', 'Urządzenia'], ['off', 'Bez głosu']] },
    { key: 'music', value: !silent, choices: [[true, 'Włączona'], [false, 'Wyłączona']] },
  ];
  if (!compact) rows.push({ key: 'effects', value: !isLite(), choices: [[true, 'Pełne'], [false, 'Oszczędne']] });
  return rows;
}
function setOption(key, v) {
  const s = game.state;
  if (s.phase !== 'lobby') return;
  if (key === 'size') G.setSize(s, v);
  if (key === 'len') s.dayLen = v;
  if (key === 'events') G.setEvents(s, v);
  if (key === 'voice') setVoice(v);
  if (key === 'music') setMusic(v);
  if (key === 'effects') setLite(!v);
  changed();
}

function panel(s) {
  const say = spoken ? `<p>${esc(spoken)}</p>` : '';
  const breath = G.breathOf(s);
  const seer = G.seerOf(s);
  const list = (rows) => `<ul class="votes ${rows.length > 6 ? 'many' : ''}">${rows.join('')}</ul>`;
  switch (s.phase) {
    case 'lobby': return `<div class="lobby"><div class="invite"><div class="qr">${qrSvg(joinUrl())}</div><p>Zeskanuj kod telefonem</p>
      ${compact ? '<button class="btn" id="share">Wyślij link graczom</button>' : ''}</div>${setup(s)}</div>`;
    case 'roles':
      if (s.story === 'choice') return '<h1>Znacie zwyczaje tej wioski?</h1><div class="choice"><button class="btn main" id="go">Przejdź do gry</button><button class="btn" id="rules">Wytłumacz zasady</button></div><p class="small">Bez wyboru gra za chwilę ruszy sama.</p>';
      if (s.story === 'rules') return `<h1>Zasady</h1>${say}`;
      return `<h1>Guślarz rozdaje losy</h1>${say || '<p>Odwróć kartę na swoim telefonie. Niech zobaczą ją tylko twoje oczy.</p>'}`;
    case 'night': return `<h1>Noc ${s.round}</h1>${say || '<p>Każdy wybiera po cichu na swoim telefonie.</p>'}`;
    case 'dawn': return veiled ? '<h1>Pieje kogut…</h1>' : `<h1>${s.dawn.stolen ? 'Nocy nie było' : s.dawn.second ? 'Czarnonoc!' : s.dawn.victim ? `W domu ciemno: ${nameOf(s.dawn.victim)}` : 'Wszystkie okna świecą'}</h1>${say}`;
    case 'day': return `<h1>Narada, dzień ${s.round}</h1>${talkRows(s) ? `<ul class="votes said">${talkRows(s)}</ul>` : (breath || seer) && say ? say : `<p>Kto się dziwnie zachowuje? Kto kręci? Pogadajcie, a gdy będziecie gotowi, naciśnijcie „Głosujmy” na telefonach.</p>`}
      ${seer && (talkRows(s) || !say) ? `<p>Wędrowny jasnowidz: ${seerShort(seer)}</p>` : ''}${breath && (talkRows(s) || !say) ? `<p>Ostatnie tchnienie: ${nameOf(breath)} ma jeszcze jeden głos.</p>` : ''}${slipRows(s)}${s.calls.filter((x) => x.round === s.round).map((x) => `<p>${nameOf(x.by)} wskazuje bandę: ${x.list.map(nameOf).join(', ')}. Nie zgadza się.</p>`).join('')}
      <p class="small">W wiosce: ${s.players.filter((p) => p.alive).length}, na dzwonnicy: ${s.players.filter((p) => !p.alive).length}, głosów w zapasie: ${s.players.filter((p) => !p.alive && !p.spent).length}.</p>
      ${s.dawn?.victim ? `<p class="small">Tej nocy zgasło światło: ${[s.dawn.victim, s.dawn.second].filter(Boolean).map(nameOf).join(' i ')}${s.dawn.job ? ` (${ROLES[s.dawn.job].name})` : ''}.</p>` : ''}${s.dawn?.whisper ? `<p class="small">Po wsi plotkują o: ${nameOf(s.dawn.whisper)}.</p>` : ''}`;
    case 'shot': return `<h1>Srebrny bełt: ${nameOf(s.hired)}</h1>${say || '<p>Wieś wynajmuje Wiedźmaka. Jeden strzał na oczach wszystkich.</p>'}`;
    case 'vote': return `<h1>Kto ma odejść?</h1>${say || '<p>Zagłosuj na telefonie.</p>'}`;
    case 'sentence': {
      const { votes, condemned } = s.tally;
      const on = {};
      for (const [v, t] of Object.entries(votes)) (on[t] ||= []).push(nameOf(v) + (s.players.find((p) => p.id === v).alive ? '' : ' (z dzwonnicy)'));
      const rows = Object.entries(on).sort((a, b) => b[1].length - a[1].length)
        .map(([t, from]) => `<li><b>${t === G.NONE ? 'Nikt' : nameOf(t)}</b>: ${from.join(', ')}</li>`);
      return `<h1>${condemned ? `Wioska wskazuje: ${nameOf(condemned)}` : 'Nikt nie odchodzi'}</h1>${list(rows)}`;
    }
    case 'dusk': {
      if (veiled) return '<h1>Wieś wstrzymuje oddech…</h1>';
      const d = s.dusk;
      const head = d.slip ? (d.czort ? (d.heir ? 'To był Czort, ale…' : 'To był Czort!') : d.target ? 'Pudło!' : `Na dzwonnicę: ${nameOf(d.who)}`) : d.maiden ? `Wianek Dziewicy: ${nameOf(d.who)}` : d.child ? 'Cała banda wskazana!' : d.pardonedBy ? `Sołtys ułaskawia: ${nameOf(d.who)}` : d.czort ? (d.heir ? 'To był Czort, ale…' : 'To był Czort!') : d.band ? 'Trzymał z Czortem ktoś z was' : 'To była pomyłka';
      return `<h1>${head}</h1>${say}`;
    }
    case 'end': return veiled ? '<h1>Guślarz odkrywa karty…</h1>' : `<h1>${s.winner === 'wioska' ? 'Wioska wygrywa' : 'Czort wygrywa'}</h1>${say}`;
    default: return '';
  }
}

function ending(s) {
  const how = { czarnonoc: 'Czarnonoc, noc', noc: 'zgasło światło, noc', wyrok: 'wyrok, dzień', wianek: 'wianek Dziewicy, dzień', talizman: 'wynajęcie, dzień', belt: 'srebrny bełt, dzień' };
  const cast = [...s.players].sort((a, b) => G.inBand(b) - G.inBand(a));
  const good = cast.filter((p) => !G.inBand(p)).length;
  // najpierw odkrywa się wioska, banda na końcu
  const turn = (p, i) => (G.inBand(p) ? cast.length - 1 - i : i - (cast.length - good));
  const cards = cast.map((p, i) => `<li class="${G.inBand(p) ? 'band' : ''} ${p.alive ? '' : 'out'}" style="--i:${turn(p, i)}">${portrait(p.first)}<span><b>${esc(p.name)}</b>${ROLES[p.first].name}${p.first !== p.role ? ', potem Czort' : ''}${p.mask ? `<small>na karcie: ${ROLES[p.mask].name}</small>` : ''}${p.end ? `<small>${how[p.end.cause]} ${p.end.round}</small>` : ''}</span></li>`);
  return `<h1>${s.winner === 'wioska' ? 'Wioska wygrywa' : 'Czort wygrywa'}</h1><ul class="cast" style="--cols:${cast.length <= 6 ? 3 : cast.length <= 8 ? 4 : 5}">${cards.join('')}</ul><div class="story"><h2>Kronika</h2><ul>${s.log.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></div>`;
}

function note(s) {
  if (s.pausedLeft != null) return quietReason || 'Pauza';
  if (game.demo) return 'Demo: grają same boty';
  const v = G.publicView(s, now()).progress;
  if (s.phase === 'lobby') {
    const miss = MIN_PEOPLE - s.players.length;
    const bots = G.botsNeeded(s);
    return `Graczy: ${s.players.length}, wirtualnych: ${bots}. ${miss > 0 ? `Potrzeba jeszcze: ${miss}` : 'Można zaczynać'}`;
  }
  if (s.phase === 'roles') return `Karty obejrzane: ${v[0]} z ${v[1]}`;
  if (s.phase === 'night') return `Wybrało: ${v[0]} z ${v[1]}`;
  if (s.phase === 'dawn' && v) return `Przeczytane karty: ${v[0]} z ${v[1]}`;
  if (s.phase === 'day' && v) return `Gotowi do głosowania: ${v[0]}, wystarczy ${v[1]}`;
  if (s.phase === 'vote') return `Głosy: ${v[0]} z ${v[1]}`;
  return '';
}

/** Pełny obraz: ktoś idzie na dzwonnicę albo Guślarz opowiada o wydarzeniu. */
function artFor(s) {
  if (s.phase === 'dusk' && s.dusk.who && !s.dusk.pardonedBy && !veiled) return 'straznica';
  return s.phase === 'day' && G.breathOf(s) && spoken && !talkRows(s) ? 'tchnienie' : null;
}

// ——— Reżyseria: sceny filmowe, kamera, portrety ———
const LIGHT_OUT = 1700; // po scenie z oknem kamera stoi przy domu, zanim zgaśnie światło
const film = new Film($('film'));
film.onshot = (name) => { if (game && SHOT_SOUNDS[name]) hit(...SHOT_SOUNDS[name]); };
const air = new Fx($('air'), () => setLite(true, false));
const front = new Fx($('front'), () => setLite(true, false));
let take = { key: '', at: 0 };

const dawnShots = Math.min(5, Math.ceil(POOLS.dawn.length / 2));
let part = 0; // która część opowieści na początku gry właśnie trwa
/**
 * Scena na teraz: { key, shots, ms, again } albo zamiast `shots` pula (`pool`) i liczba ujęć (`count`), z której wybiera się te najdawniej widziane.
 * Bez `ms` trwa całą fazę (pula z `count`: tyle, ile jej ujęcia), a potem zostaje sama wioska. Tylko z jawnych faktów.
 */
function sceneFor(s) {
  const id = `${s.phase}${s.round}`;
  switch (s.phase) {
    case 'roles':
      if (s.story === 'choice') return { key: 'choice', pool: 'fire', again: 0 };
      if (s.story) return { key: s.story + part, shots: (s.story === 'intro' ? INTRO_SHOTS : RULES_SHOTS)[part], again: 0 };
      return part ? { key: 'cards', pool: 'fire', again: 0 } : { key: 'outro', shots: DEAL_SHOTS, again: 0 };
    case 'night': return { key: id, pool: 'night', count: 5 };
    case 'dawn':
      if (!veiled && s.dawn.second) return { key: id, shots: ['zacmienie'] };
      if (!veiled && s.dawn.victim) return { key: id, pool: 'lightOut', count: 1, ms: 3900 };
      // spokojny ranek: film o wstającym dniu leci dalej także po dobrej wiadomości
      return { key: id + '?', pool: 'dawn', count: dawnShots, again: 0, ms: veiled ? null : dawnShots * 3900 }; // chwilę przed powrotem do pierwszego ujęcia
    case 'shot': return { key: id, shots: ['srebro'], ms: 5400 };
    case 'vote': return { key: id, pool: 'vote', count: 2 };
    case 'dusk': return veiled || !s.dusk.who || s.dusk.pardonedBy ? { key: id + veiled } : { key: id, pool: 'leaving', count: 1 };
    case 'end': return veiled ? { key: id + '?', shots: ['ognisko'] } : { key: id, shots: [s.winner === 'wioska' ? 'taniec' : 'czort'], title: 4600 };
    default: return { key: id };
  }
}
/** Postać, którą Guślarz właśnie ujawnił wszystkim. */
function faceFor(s) {
  if (veiled) return null;
  if (s.phase === 'dawn' && s.dawn.second) return [s.dawn.job, s.dawn.second];
  if (s.phase !== 'dusk') return null;
  const d = s.dusk;
  if (d.pardonedBy) return ['soltys', d.pardonedBy];
  if (d.child) return ['dziecko', d.child];
  if (d.czort) return ['czort', d.hit ? d.target : d.who];
  return d.maiden ? ['dziewica', d.maiden] : null;
}
/** Ustawia film, kamerę i portret. Zwraca, które domy jeszcze świecą mimo znanego wyniku. */
function direct(s) {
  const scene = sceneFor(s);
  const { key } = take;
  if (scene.key === take.key) scene.shots = take.shots;
  else if (scene.pool) scene.shots = draw(scene.pool, scene.count);
  if (scene.count && scene.ms === undefined) scene.ms = scene.count * SHOT_MS;
  if (scene.key !== take.key) {
    clearTimeout(take.timer);
    take = { key: scene.key, at: frozenAt ?? now(), shots: scene.shots };
    if (scene.shots) film.play(scene.shots, scene.again, scene.pool ? SHOT_MS : 0); else film.stop();
  }
  if (scene.key !== key || take.veiled !== veiled) {
    take.veiled = veiled;
    $('panel').animate([{ opacity: 0, letterSpacing: '.12em', filter: 'blur(10px)' }, { opacity: 1, letterSpacing: 'normal', filter: 'none' }], { duration: 1100, easing: 'cubic-bezier(.2,.7,.2,1)' });
  }
  const t = (frozenAt ?? now()) - take.at;
  const cut = !!scene.shots && (scene.ms == null || t < scene.ms);
  if (scene.shots && !cut) film.stop();
  const dark = s.phase === 'dawn' && !veiled && s.dawn.victim && !s.dawn.second;
  const beats = [scene.ms, scene.title, ...(dark ? [scene.ms + LIGHT_OUT, scene.ms + LIGHT_OUT + 4500] : [])].filter((x) => x > t);
  clearTimeout(take.timer);
  if (beats.length && frozenAt == null) take.timer = setTimeout(() => game?.state === s && render(), Math.min(...beats) - t + 20);

  let target = null;
  if (dark && !cut && t < scene.ms + LIGHT_OUT + 4500) target = s.dawn.victim;
  if (s.phase === 'sentence' || (s.phase === 'dusk' && veiled)) target = s.tally?.condemned || s.dusk?.who;
  camera(s, target, dark ? 1.9 : 1.45);
  const lit = dark && t < scene.ms + LIGHT_OUT;
  if (dark && !lit && !take.out) {
    take.out = true;
    if (t < scene.ms + LIGHT_OUT + 1000) { hit('cios'); air.puff(hutAt(s, s.dawn.victim)); }
  }
  const face = faceFor(s);
  $('reveal').hidden = !face;
  html($('reveal'), face ? `${portrait(face[0])}<b>${ROLES[face[0]].name}</b><span>${nameOf(face[1])}</span>` : '');
  Object.assign(document.body.dataset, { cut: cut ? 'tak' : '', face: face ? 'tak' : '', focus: target && !cut ? 'tak' : '' });
  const waiting = !!scene.title && t < scene.title && !compact;
  music({ lobby: 'ogien', roles: 'ogien', night: 'groza', vote: 'bebny', sentence: 'groza', shot: 'bebny' }[s.phase] || (s.phase === 'end' && !veiled ? 'ogien' : null));
  return { lit: lit ? [s.dawn.victim] : [], waiting };
}
const hutAt = (s, id) => spots(s.players.length)[s.players.findIndex((p) => p.id === id)];
/** Najazd na jeden dom; bez celu wraca cały plac. */
function camera(s, id, zoom) {
  const at = id && id !== G.NONE && hutAt(s, id);
  const clamp = (v, span) => Math.min(0, Math.max(span * (1 - zoom), v));
  $('world').style.transform = at ? `translate(${clamp(1130 - at.x * zoom, 1600)}px,${clamp(690 - at.y * zoom, 900)}px) scale(${zoom})` : '';
}
/** Oszczędne efekty: kadry zamiast filmów i bez cząstek. Telewizory z własną przeglądarką mają je od razu. */
function setLite(on, chosen = true) {
  film.lite = on || compact;
  document.body.classList.toggle('lite', on);
  if (chosen) save('wioska.efekty.v1', on ? 'mniej' : 'pelne');
  if (!on && !compact && game) film.preload(ALL_SHOTS);
  liveAir();
}
function liveAir(people = null) {
  const off = compact || document.body.classList.contains('lite') || matchMedia('(prefers-reduced-motion:reduce)').matches;
  const { cut, phase } = document.body.dataset;
  const mode = { night: 'night', lobby: 'night', roles: 'night', dawn: 'dawn', day: 'day', shot: 'day', vote: 'day', sentence: 'red', dusk: 'red' }[phase] || null;
  air.set(off || cut || !game ? null : mode, people?.map((p, i) => ({ ...spots(people.length)[i], on: p.alive && !p.empty })));
  front.set(off || (game && !(phase === 'end' || document.body.dataset.face)) ? null : 'front');
}

function render() {
  const s = game.state;
  const playing = !['lobby', 'end'].includes(s.phase);
  document.body.dataset.phase = s.phase;
  const { lit, waiting } = direct(s);
  const ended = s.phase === 'end' && !veiled && !waiting;
  $('panel').hidden = ended;
  $('ending').hidden = !ended;
  const focused = $('panel').contains(document.activeElement) && document.activeElement.id;
  html($('panel'), panel(s));
  if (focused) $(focused)?.focus({ preventScroll: true });
  const h = $('panel').querySelector('h1');
  h?.classList.toggle('long', h.textContent.length > 18);
  if (ended) html($('ending'), ending(s));
  const t = s.phase === 'sentence' ? s.tally : null;
  const badges = t ? Object.fromEntries(Object.entries(t.counts).filter(([k]) => k !== G.NONE)) : {};
  // pod zasłoną dom jeszcze świeci: wynik odsłania dopiero narrator, a potem kamera
  const hiding = lit.length ? lit : veiled ? s.dawn && s.phase === 'dawn' ? [s.dawn.victim, s.dawn.second] : [s.dusk?.who] : [];
  const people = s.players.map((p) => ({ ...p, alive: p.alive || hiding.includes(p.id) }));
  if (s.phase === 'lobby') for (let i = 0; i < G.botsNeeded(s); i++) people.push({ id: 'bot' + i, name: BOTS[i][0], bot: true, alive: true, empty: true });
  if (game.demo && peek && s.phase !== 'end') people.forEach((p) => { Object.assign(p, { label: ROLES[p.role].name, evil: G.inBand(p) }); });
  const marks = { badges, marked: t?.condemned || (s.phase === 'dusk' && veiled ? s.dusk.who : null) };
  const art = artFor(s);
  $('art').hidden = !art;
  document.body.dataset.art = art || '';
  $('art').style.backgroundImage = art ? `url('${scenery(art)}')` : '';
  $('grid').hidden = !compact || ended || !people.length;
  if (compact) html($('grid'), villageGrid(people, marks));
  else drawVillage($('scene'), people, marks);
  liveAir(people);
  $('mine').hidden = !compact || !!game.demo || ended || (!game.hostPlays && s.phase !== 'lobby');
  $('mine').textContent = !game.hostPlays ? 'Gram też na tym telefonie' : s.phase === 'lobby' ? 'Moje imię' : 'Moja karta i wybór';
  $('note').textContent = note(s);
  $('voice').textContent = VOICES[narrator.mode];
  $('voice').hidden = s.phase === 'lobby' || !!game.demo; // w demo głos wybiera się przed startem
  $('music').hidden = s.phase === 'lobby';
  $('peek').hidden = !game.demo || s.phase === 'end';
  document.body.dataset.paused = s.pausedLeft != null ? 'tak' : '';
  document.body.dataset.diary = game.demo && diary ? 'tak' : '';
  $('diary').hidden = !game.demo;
  $('diary').textContent = diary ? 'Ukryj dziennik' : 'Dziennik';
  $('journal').hidden = !game.demo || !diary;
  if (game.demo && diary) drawJournal(s);
  $('peek').textContent = peek ? 'Karty: odkryte' : 'Karty: zakryte';
  $('music').textContent = silent ? 'Muzyka: nie' : 'Muzyka: tak';
  $('pause').hidden = !playing;
  $('pause').textContent = s.pausedLeft != null ? 'Wznów' : 'Pauza';
  $('stop').hidden = s.phase === 'lobby' || (!!game.demo && s.phase === 'end');
  $('stop').textContent = game.demo ? 'Zakończ demo' : stopArmed ? 'Na pewno zakończyć?' : 'Zakończ grę';
  $('next').hidden = s.story === 'choice';
  $('next').textContent = s.story ? 'Pomiń' : s.phase === 'lobby' ? 'Zaczynamy' : s.phase === 'end' ? game.demo ? 'Zamknij demo' : 'Jeszcze raz' : 'Dalej';
  $('next').disabled = s.phase === 'lobby' && !G.canStart(s);
  drawTimer();
}
/** Nowe wpisy przewijają dziennik na dół, chyba że ktoś czyta wcześniejsze. */
function drawJournal(s) {
  const list = $('entries');
  const atEnd = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
  html(list, journalHtml(s));
  if (atEnd) list.scrollTop = list.scrollHeight;
}
function drawTimer() {
  const { left, paused } = G.publicView(game.state, now());
  const show = left != null && (!game.state.story || game.state.story === 'choice') && ['roles', 'night', 'day', 'shot', 'vote'].includes(game.state.phase);
  const sec = Math.ceil((left || 0) / 1000);
  $('timer').textContent = show ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : '';
  $('timer').classList.toggle('soon', show && !paused && sec <= 10);
}

const joinUrl = () => new URL(`gracz/#${game.code}`, location.href.replace(/[?#].*/, '')).href;

// ——— Telefon jako Guślarz ———
// Właściciel gra w osobnej ramce: to zwykły telefon gracza, więc ten ekran sam z siebie nie pokazuje jego karty.
function showPrivate(on) {
  if (on && !$('private').querySelector('iframe')) {
    const f = document.createElement('iframe');
    f.title = 'Twoja karta';
    f.src = `gracz/?gracz=99#${game.code}`;
    $('private').prepend(f);
  }
  $('private').hidden = !on;
  if (compact) scrollTo(0, 0);
}
$('mine').addEventListener('click', () => { game.hostPlays = true; changed(); showPrivate(true); });
$('table').addEventListener('click', () => showPrivate(false));
$('panel').addEventListener('click', async (e) => {
  if (e.target.id === 'go') choose('outro');
  if (e.target.id === 'rules') choose('rules');
  const s = game.state;
  if (e.target.id === 'less' || e.target.id === 'more') { G.setSize(s, lobbySize(s) + (e.target.id === 'more' ? 1 : -1)); changed(); }
  if (e.target.id === 'options') openOptions(optionRows, setOption);
  if (e.target.id !== 'share') return;
  try {
    if (navigator.share) { await navigator.share({ title: 'Moja wioska', url: joinUrl() }); return; }
    await navigator.clipboard.writeText(joinUrl());
    e.target.textContent = 'Link skopiowany';
  } catch { /* ktoś zamknął okno udostępniania */ }
});

// ——— Przyciski ———
let stopArmed = false;
function toLobby() {
  narrator.stop();
  freeze(false);
  setWind(false);
  veiled = false;
  spoken = '';
  G.backToLobby(game.state);
  changed();
}
$('next').addEventListener('click', () => {
  const s = game.state;
  if (s.phase === 'end') { if (game.demo) closeDemo(); else toLobby(); return; }
  if (s.story) { choose(s.story === 'intro' && !game.demo ? 'choice' : 'outro'); return; }
  if (s.phase === 'lobby') { if (!G.start(s, now(), Math.random, testCards())) return; }
  else { setPaused(false); G.advance(s, now()); }
  lastHeard = now();
  entered();
});
$('pause').addEventListener('click', () => {
  setPaused(game.state.pausedLeft == null);
  lastHeard = now();
  quietReason = '';
  changed();
});
$('diary').addEventListener('click', () => { diary = !diary; render(); });
$('peek').addEventListener('click', () => { peek = !peek; render(); });
$('stop').addEventListener('click', () => {
  if (game.demo) { closeDemo(); return; }
  if (game.state.phase === 'end' || stopArmed) { stopArmed = false; toLobby(); return; }
  stopArmed = true;
  render();
  setTimeout(() => { if (stopArmed) { stopArmed = false; render(); } }, 4000);
});
function setVoice(mode) {
  narrator.mode = mode;
  save('wioska.narrator.v1', mode);
  narrator.stop();
}
$('voice').addEventListener('click', () => {
  const modes = Object.keys(VOICES);
  setVoice(modes[(modes.indexOf(narrator.mode) + 1) % modes.length]);
  render();
});
let silent = load('wioska.muzyka.v1') === false;
function setMusic(on) {
  silent = !on;
  save('wioska.muzyka.v1', on);
  setMuted(silent);
}
$('music').addEventListener('click', () => { setMusic(silent); render(); });
narrator.audio.addEventListener('play', () => duck(true));
narrator.audio.addEventListener('pause', () => duck(false));

// ——— Start ———
function showGame() {
  $('title').hidden = true;
  $('panel').hidden = $('bar').hidden = false;
  document.body.classList.add('playing');
  if (!compact) film.preload(ALL_SHOTS);
  keepAwake();
}
async function open(saved) {
  unlockSound();
  setMuted(silent);
  narrator.unlock();
  $('open').disabled = $('resume').disabled = true;
  $('open').textContent = 'Łączę…';
  game = saved || { code: makeCode(await pickBroker()), identity: await makeIdentity(), state: G.newState(), pubs: {} };
  room = new Room('tv', game.code, { onMessage, onStatus: (up) => { $('offline').hidden = up; if (up) sendPublic(); } });
  room.start();
  lastHeard = now();
  if (saved) game.state = { ...G.newState(), ...saved.state }; // zapis ze starszej wersji gry może nie mieć nowych pól
  if (saved && !['lobby', 'end'].includes(game.state.phase)) {
    if (game.state.pausedLeft == null) G.pause(game.state, now());
    game.state.pausedLeft = Math.max(game.state.pausedLeft, 30000);
    if (game.state.story) { game.state.story = 'choice'; G.setClock(game.state, G.TIMES.choice, now()); }
    for (const c of game.state.chat) c.a ||= plainReply(game.state, c); // odpowiedź, która nie zdążyła przyjść
    quietReason = 'Gra odtworzona. Kliknij „Wznów”, gdy wszyscy będą gotowi.';
  }
  showGame();
  if (game.state.pausedLeft != null) freeze(true);
  if (game.hostPlays) { showPrivate(true); showPrivate(false); }
  changed();
  setInterval(loop, 250);
  setInterval(sendPublic, 4000);
}
/** Same boty, bez telefonów i bez sieci. Po jednej grze samo się zamyka. */
function startDemo(mode) {
  unlockSound();
  setMuted(silent);
  narrator.mode = mode;
  narrator.unlock();
  game = { demo: now(), ended: now(), state: { ...G.newState(), demo: true, journal: newJournal() }, pubs: {} };
  showGame();
  G.start(game.state, now(), Math.random, testCards());
  entered();
  setInterval(loop, 250);
}
/** Przeładowanie strony to najpewniejsze zatrzymanie: milknie głos, muzyka i wszystkie zegary. */
function closeDemo() {
  narrator.stop();
  music(null);
  location.reload();
}

function fit() {
  compact = matchMedia('(max-width: 899px), (max-height: 479px)').matches;
  document.body.classList.toggle('compact', compact);
  film.lite = compact || document.body.classList.contains('lite');
  const k = Math.min(innerWidth / 1600, innerHeight / 900);
  $('stage').style.transform = compact ? '' : `scale(${k}) translate(-50%,-50%)`;
  if (game) render();
}
addEventListener('resize', fit);
const effects = load('wioska.efekty.v1');
document.body.classList.toggle('lite', effects ? effects === 'mniej' : /Tizen|Web0S|SMART-TV|SmartTV|BRAVIA/i.test(navigator.userAgent));
fit();
if (!compact) film.picture(scenery('menu'));
liveAir();
drawBackdrop($('scene'));
drawVillage($('scene'), ['', '', '', '', ''].map((name, i) => ({ id: 'd' + i, name, alive: true })));
narrator.mode = VOICES[load('wioska.narrator.v1')] ? load('wioska.narrator.v1') : 'ai';
const saved = load(SAVE);
$('resume').hidden = !saved?.state?.players.length;
onReturn((ms) => {
  if (!game) return;
  if (frozenAt == null) unlockSound();
  if (ms > 5000) room?.reconnect();
  lastHeard = now();
  if (!asleep) return;
  asleep = false;
  const s = game.state;
  if (s.pausedLeft == null) return;
  s.pausedLeft = Math.max(s.pausedLeft, 15000);
  setPaused(false);
  changed();
}, () => {
  if (!game || ['lobby', 'end'].includes(game.state.phase) || game.state.pausedLeft != null) return;
  asleep = setPaused(true);
  changed();
});
$('open').addEventListener('click', () => open());
document.querySelector('.films').addEventListener('click', (e) => {
  const b = e.target.closest('[data-film]');
  if (!b) return;
  film.hold(true); // tło strony czeka, żeby nie zabierać mocy filmowi
  openCinema(b.dataset.film, () => film.hold(false));
});
$('demo').addEventListener('click', () => openDemo(startDemo));
document.addEventListener('click', (e) => { if (e.target.closest('[data-cards]')) openCards(); });
$('resume').addEventListener('click', () => open(saved));
requirePin().then(() => { if (location.hash === '#postacie') openCards(); }); // prosty link do galerii: /wioska/#postacie
