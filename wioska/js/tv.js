// Ekran TV: prowadzi grę, trzyma cały stan i opowiada. Telefony tylko wysyłają wybory.
import * as G from './engine.js';
import { step as botStep } from './bots.js';
import { ROLES, MIN_PLAYERS, MAX_PLAYERS, MIN_PEOPLE } from './roles.js';
import { Room, makeCode, makeIdentity, sharedKey, idFromPub, pickBroker, seal, unseal, b64u, unb64u } from './net.js';
import { $, esc, html, load, save, qrSvg, keepAwake, onReturn } from './dom.js';
import { requirePin } from './gate.js';
import { Narrator } from './narrator.js';
import { lineFor, seerShort, storyParts, wrongCallLine } from './lines.js';
import { drawBackdrop, drawVillage, spots, villageGrid } from './scene.js';
import { Film } from './film.js';
import { Fx } from './fx.js';
import { openCards, portrait, scenery } from './cards.js';
import { unlockSound, bell, setWind, music, hit, duck, setMuted } from './sound.js';

const SAVE = 'wioska.tv.v2';
const SILENCE_MS = 90000; // tyle bez żadnego telefonu i gra sama staje (nie opowiada do pustego pokoju)
const HOLD_MS = 40000;    // najdłużej tyle czekamy, aż narrator skończy
const DAY_LENGTHS = [120, 240, 360];
const VOICES = { ai: 'Bajarz: głos AI', device: 'Bajarz: głos urządzenia', off: 'Bajarz: tylko tekst' };

let game = null; // { code, identity, state, pubs: {id: klucz publiczny telefonu} }
let room = null;
let busyUntil = 0;  // narrator mówi: fazy opowiadane nie kończą się wcześniej
let veiled = false; // wynik nocy lub wyroku czeka na pierwsze słowo narratora
let spoken = '';
let quietReason = '';
let lastHeard = Date.now();
let compact = false; // telefon jako Bajarz (gra bez telewizora)
let asleep = false; // gra stanęła, bo ten ekran był zablokowany
const keys = new Map(); // id → wspólny klucz z telefonem
const narrator = new Narrator();
const now = () => Date.now();
/** Stały skład postaci, tylko dla testów na localhost. */
const testCards = () => (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? load('wioska.test.cards') : null);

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
  save(SAVE, game);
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
  else if (act.a === 'slip') { ok = G.markSlip(s, id, act.target, now()); if (ok && s.phase !== 'day') { entered(); return; } }
  else if (act.a === 'shoot') { ok = G.shoot(s, id, act.target, now()); if (ok) { entered(); return; } }
  else if (act.a === 'clock') ok = G.stopClock(s, id);
  else if (act.a === 'call') { ok = G.callBand(s, id, act.target, now()); if (ok) { bandCalled(); return; } }
  else if (act.a === 'pardon') { ok = G.pardon(s, id, now()); if (ok) { entered(); return; } }
  if (!ok) { sendPublic(); return; }
  save(SAVE, game);
  render();
  sendPublic();
  if (s.phase === 'roles') s.players.forEach((p) => sendPrivate(p.id)); // gotowość Czorta odsłania maski pomocnikom
  else sendPrivate(id);
}

// ——— Przebieg gry ———
/** Po każdej zmianie fazy: dźwięk, opowieść, odsłonięcie wyniku. */
function entered() {
  const s = game.state;
  const { phase } = s;
  spoken = '';
  quietReason = '';
  showPrivate(false);
  setWind(phase === 'night');
  if (phase === 'sentence' && s.tally.condemned) hit('cios');
  if (phase === 'night') bell(1, 131);
  if (phase === 'dawn') bell(1, 262);
  if (phase === 'vote' || phase === 'end') bell(3);
  if (phase === 'roles') { veiled = false; tellStory('intro'); return; }
  const line = lineFor(G.publicView(s, now()));
  veiled = !!line && ['dawn', 'dusk', 'end'].includes(phase);
  busyUntil = line ? now() + HOLD_MS : 0;
  if (veiled) { save(SAVE, game); render(); } else changed();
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
  narrator.stop();
  s.story = stage === 'outro' ? null : stage;
  if (stage === 'choice') G.setClock(s, G.TIMES.choice, now()); // bez wyboru gra ruszy sama
  if (stage === 'outro') G.setClock(s, G.TIMES.roles, now());
  spoken = stage === 'choice' ? 'Bajarz pyta, czy znacie zasady. Wybierzcie na jego ekranie.' : '';
  busyUntil = stage === 'outro' ? now() + HOLD_MS : 0;
  changed();
  if (stage === 'choice') return;
  const current = () => game?.state === s && s.phase === 'roles' && no === storyNo;
  narrator.tellParts(storyParts(stage, s.players.length), (text) => {
    if (!current()) return;
    spoken = text;
    changed();
  }).catch(() => {}).then(() => {
    if (!current()) return;
    if (stage === 'outro') { busyUntil = now() + 2500; changed(); }
    else tellStory(stage === 'intro' || s.pausedLeft != null ? 'choice' : 'outro'); // przerwane zasady można włączyć jeszcze raz
  });
}
/** Po wskazaniu bandy: trafienie kończy dzień, pudło Bajarz tylko ogłasza. */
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
  if (s.pausedLeft != null) G.pause(s, now());
  lastHeard = now();
  quietReason = '';
  tellStory(stage);
}

function loop() {
  if (!game) return;
  const s = game.state;
  const playing = !['lobby', 'end'].includes(s.phase);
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
function autoPause(reason) {
  narrator.stop();
  G.pause(game.state, now());
  // po wznowieniu zostaje czas na wybór
  game.state.pausedLeft = Math.max(game.state.pausedLeft, 30000);
  quietReason = reason;
  changed();
}

// ——— Rysowanie ———
const nameOf = (id) => esc(game.state.players.find((p) => p.id === id)?.name);

/** Kto według kogo powiedział, że jest Wiedźmakiem. Jawne, żeby nikt nie zaznaczał po cichu. */
function slipRows(s) {
  const on = {};
  for (const [by, target] of Object.entries(s.slips)) (on[target] ||= []).push(nameOf(by));
  return Object.entries(on).map(([target, by]) => `<p>„Jestem Wiedźmakiem”? ${nameOf(target)}: ${by.length} z ${G.marksNeeded(s)} (${by.join(', ')})</p>`).join('');
}

function panel(s) {
  const say = spoken ? `<p>${esc(spoken)}</p>` : '';
  const breath = G.breathOf(s);
  const seer = G.seerOf(s);
  const list = (rows) => `<ul class="votes ${rows.length > 6 ? 'many' : ''}">${rows.join('')}</ul>`;
  switch (s.phase) {
    case 'lobby': return `<div class="lobby"><div class="qr">${qrSvg(joinUrl())}</div><div><h1>Moja wioska</h1>
      ${compact ? '<button class="btn" id="share">Wyślij link graczom</button>' : ''}<p>Zeskanuj kod telefonem i zamieszkaj w wiosce. Wolne domy zajmą wirtualni sąsiedzi.</p>
      <div class="tools"><button class="btn" id="events" aria-pressed="${s.eventsOn}">Wydarzenia Bajarza: ${s.eventsOn ? 'włączone' : 'wyłączone'}</button><button class="btn" data-cards>Postacie</button>${compact ? '' : `<button class="btn" id="effects">Efekty: ${document.body.classList.contains('lite') ? 'oszczędne' : 'pełne'}</button>`}</div></div></div>`;
    case 'roles':
      if (s.story === 'choice') return '<h1>Znacie zasady?</h1><div class="choice"><button class="btn main" id="go">Przejdź do gry</button><button class="btn" id="rules">Wytłumacz zasady</button></div><p class="small">Bez wyboru gra za chwilę ruszy sama.</p>';
      if (s.story === 'rules') return `<h1>Zasady</h1>${say}`;
      return `<h1>Bajarz rozdaje role</h1>${say || '<p>Obejrzyj swoją kartę na telefonie tak, żeby nikt nie widział.</p>'}`;
    case 'night': return `<h1>Noc ${s.round}</h1>${say || '<p>Każdy wybiera po cichu na swoim telefonie.</p>'}`;
    case 'dawn': return veiled ? '<h1>Pieje kogut…</h1>' : `<h1>${s.dawn.stolen ? 'Nocy nie było' : s.dawn.second ? 'Czarnonoc!' : s.dawn.victim ? `W domu ciemno: ${nameOf(s.dawn.victim)}` : 'Wszystkie okna świecą'}</h1>${say}`;
    case 'day': return `<h1>Narada, dzień ${s.round}</h1>${s.said.length ? `<ul class="votes said">${s.said.slice(-4).map((c) => `<li><b>${nameOf(c.id)}</b>: ${esc(c.text)}</li>`).join('')}</ul>` : (breath || seer) && say ? say : `<p>Kto się dziwnie zachowuje? Kto kręci? Pogadajcie, a gdy będziecie gotowi, naciśnijcie „Głosujmy” na telefonach.</p>`}
      ${seer && (s.said.length || !say) ? `<p>Wędrowny jasnowidz: ${seerShort(seer)}</p>` : ''}${breath && (s.said.length || !say) ? `<p>Ostatnie tchnienie: ${nameOf(breath)} ma jeszcze jeden głos.</p>` : ''}${slipRows(s)}${s.calls.filter((x) => x.round === s.round).map((x) => `<p>${nameOf(x.by)} wskazuje bandę: ${x.list.map(nameOf).join(', ')}. Nie zgadza się.</p>`).join('')}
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
    case 'end': return veiled ? '<h1>Bajarz odkrywa karty…</h1>' : `<h1>${s.winner === 'wioska' ? 'Wioska wygrywa' : 'Czort wygrywa'}</h1>${say}`;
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

/** Pełny obraz: ktoś idzie na dzwonnicę albo Bajarz opowiada o wydarzeniu. */
function artFor(s) {
  if (s.phase === 'dusk' && s.dusk.who && !s.dusk.pardonedBy && !veiled) return 'straznica';
  return s.phase === 'day' && G.breathOf(s) && spoken && !s.said.length ? 'tchnienie' : null;
}

// ——— Reżyseria: sceny filmowe, kamera, portrety ———
const NIGHT_SHOTS = ['zmrok', 'domy', 'poscig', 'studnia'];
const TALE = ['las', 'ognisko', 'oczy-starca', 'ognisko', 'oczy-dziecka', 'ognisko', 'oczy-kobiety'];
const PRELOAD = [...new Set([...TALE, 'cicho', ...NIGHT_SHOTS, 'swit', 'okno', 'droga', 'krag', 'dzwon', 'srebro', 'taniec', 'czort', 'zacmienie'])];
const LIGHT_OUT = 1700; // po scenie z oknem kamera stoi przy domu, zanim zgaśnie światło
const film = new Film($('film'));
const air = new Fx($('air'), () => setLite(true, false));
const front = new Fx($('front'), () => setLite(true, false));
let take = { key: '', at: 0 };

/** Scena na teraz: { key, shots, ms, again }. Bez `ms` trwa całą fazę, a potem i tak zostaje sama wioska. Tylko z jawnych faktów. */
function sceneFor(s) {
  const id = `${s.phase}${s.round}`;
  switch (s.phase) {
    case 'roles': return s.story === 'intro' ? { key: 'intro', shots: TALE, again: 1 } : s.story ? { key: s.story, shots: ['ognisko'] } : { key: 'outro', shots: ['cicho', 'ognisko'] };
    case 'night': return { key: id, shots: [NIGHT_SHOTS[(s.round - 1) % NIGHT_SHOTS.length]], ms: 5200 };
    case 'dawn':
      if (veiled) return { key: id + '?', shots: ['swit'] };
      if (s.dawn.second) return { key: id, shots: ['zacmienie'] };
      return s.dawn.victim ? { key: id, shots: ['okno'], ms: 3700 } : { key: id, shots: ['droga'], ms: 5000 };
    case 'shot': return { key: id, shots: ['srebro'], ms: 5400 };
    case 'vote': return { key: id, shots: ['krag'], ms: 4800 };
    case 'dusk': return veiled || !s.dusk.who || s.dusk.pardonedBy ? { key: id + veiled } : { key: id, shots: ['dzwon'], ms: 3500 };
    case 'end': return veiled ? { key: id + '?', shots: ['ognisko'] } : { key: id, shots: [s.winner === 'wioska' ? 'taniec' : 'czort'], title: 4600 };
    default: return { key: id };
  }
}
/** Postać, którą Bajarz właśnie ujawnił wszystkim. */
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
  if (scene.key !== take.key) {
    clearTimeout(take.timer);
    take = { key: scene.key, at: now() };
    if (scene.shots) film.play(scene.shots, scene.again); else film.stop();
    $('panel').animate([{ opacity: 0, letterSpacing: '.12em', filter: 'blur(10px)' }, { opacity: 1, letterSpacing: 'normal', filter: 'none' }], { duration: 1100, easing: 'cubic-bezier(.2,.7,.2,1)' });
  }
  const t = now() - take.at;
  const cut = !!scene.shots && (scene.ms == null || t < scene.ms);
  if (scene.shots && !cut) film.stop();
  const dark = s.phase === 'dawn' && !veiled && s.dawn.victim && !s.dawn.second;
  const beats = [scene.ms, scene.title, ...(dark ? [scene.ms + LIGHT_OUT, scene.ms + LIGHT_OUT + 4500] : [])].filter((x) => x > t);
  clearTimeout(take.timer);
  if (beats.length) take.timer = setTimeout(() => game?.state === s && render(), Math.min(...beats) - t + 20);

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
  music(s.pausedLeft != null ? null : { lobby: 'ogien', roles: 'ogien', night: 'groza', vote: 'bebny', sentence: 'groza', shot: 'bebny' }[s.phase] || (s.phase === 'end' && !veiled ? 'ogien' : null));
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
  if (!on && !compact && game) film.preload(PRELOAD);
  liveAir();
}
function liveAir(people = null) {
  const off = compact || document.body.classList.contains('lite') || matchMedia('(prefers-reduced-motion:reduce)').matches;
  const { cut, phase } = document.body.dataset;
  const mode = { night: 'night', lobby: 'night', roles: 'night', dawn: 'dawn', day: 'day', shot: 'day', vote: 'day', sentence: 'red', dusk: 'red' }[phase] || null;
  air.set(off || cut || !game ? null : mode, people?.map((p, i) => ({ ...spots(people.length)[i], on: p.alive })));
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
  html($('panel'), panel(s));
  const h = $('panel').querySelector('h1');
  h?.classList.toggle('long', h.textContent.length > 18);
  if (ended) html($('ending'), ending(s));
  const t = s.phase === 'sentence' ? s.tally : null;
  const badges = t ? Object.fromEntries(Object.entries(t.counts).filter(([k]) => k !== G.NONE)) : {};
  // pod zasłoną dom jeszcze świeci: wynik odsłania dopiero narrator, a potem kamera
  const hiding = lit.length ? lit : veiled ? s.dawn && s.phase === 'dawn' ? [s.dawn.victim, s.dawn.second] : [s.dusk?.who] : [];
  const people = s.players.map((p) => (hiding.includes(p.id) ? { ...p, alive: true } : p));
  const marks = { badges, marked: t?.condemned || (s.phase === 'dusk' && veiled ? s.dusk.who : null) };
  const art = artFor(s);
  $('art').hidden = !art;
  document.body.dataset.art = art || '';
  $('art').style.backgroundImage = art ? `url('${scenery(art)}')` : '';
  $('grid').hidden = !compact || ended || !people.length;
  if (compact) html($('grid'), villageGrid(people, marks));
  else drawVillage($('scene'), people, marks);
  liveAir(people);
  $('mine').hidden = !compact || ended || (!game.hostPlays && s.phase !== 'lobby');
  $('mine').textContent = !game.hostPlays ? 'Gram też na tym telefonie' : s.phase === 'lobby' ? 'Moje imię' : 'Moja karta i wybór';
  $('note').textContent = note(s);
  $('voice').textContent = VOICES[narrator.mode];
  $('music').textContent = silent ? 'Muzyka: nie' : 'Muzyka: tak';
  $('len').hidden = s.phase !== 'lobby';
  const size = Math.max(s.size, s.players.length);
  $('size').hidden = s.phase !== 'lobby';
  $('size-n').textContent = `Gramy na ${size} osób`;
  $('less').disabled = size <= Math.max(MIN_PLAYERS, s.players.length);
  $('more').disabled = size >= MAX_PLAYERS;
  $('len').textContent = `Narada: ${s.dayLen / 60} min`;
  $('pause').hidden = !playing;
  $('pause').textContent = s.pausedLeft != null ? 'Wznów' : 'Pauza';
  $('stop').hidden = s.phase === 'lobby';
  $('stop').textContent = stopArmed ? 'Na pewno zakończyć?' : 'Zakończ grę';
  $('next').hidden = s.story === 'choice';
  $('next').textContent = s.story ? 'Pomiń' : s.phase === 'lobby' ? 'Zaczynamy' : s.phase === 'end' ? 'Jeszcze raz' : 'Dalej';
  $('next').disabled = s.phase === 'lobby' && !G.canStart(s);
  drawTimer();
}
function drawTimer() {
  const { left, paused } = G.publicView(game.state, now());
  const show = left != null && (!game.state.story || game.state.story === 'choice') && ['roles', 'night', 'day', 'shot', 'vote'].includes(game.state.phase);
  const sec = Math.ceil((left || 0) / 1000);
  $('timer').textContent = show ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : '';
  $('timer').classList.toggle('soon', show && !paused && sec <= 10);
}

const joinUrl = () => new URL(`gracz/#${game.code}`, location.href.replace(/[?#].*/, '')).href;

// ——— Telefon jako Bajarz ———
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
  if (e.target.id === 'events') { G.setEvents(game.state, !game.state.eventsOn); changed(); }
  if (e.target.id === 'effects') { setLite(!document.body.classList.contains('lite')); render(); }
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
  setWind(false);
  veiled = false;
  spoken = '';
  G.backToLobby(game.state);
  changed();
}
$('next').addEventListener('click', () => {
  const s = game.state;
  if (s.phase === 'end') { toLobby(); return; }
  if (s.story) { choose(s.story === 'intro' ? 'choice' : 'outro'); return; }
  if (s.phase === 'lobby') { if (!G.start(s, now(), Math.random, testCards())) return; }
  else { if (s.pausedLeft != null) G.pause(s, now()); G.advance(s, now()); }
  lastHeard = now();
  entered();
});
$('pause').addEventListener('click', () => {
  G.pause(game.state, now());
  if (game.state.pausedLeft != null) narrator.stop();
  lastHeard = now();
  quietReason = '';
  changed();
});
$('stop').addEventListener('click', () => {
  if (game.state.phase === 'end' || stopArmed) { stopArmed = false; toLobby(); return; }
  stopArmed = true;
  render();
  setTimeout(() => { if (stopArmed) { stopArmed = false; render(); } }, 4000);
});
$('len').addEventListener('click', () => {
  const s = game.state;
  s.dayLen = DAY_LENGTHS[(DAY_LENGTHS.indexOf(s.dayLen) + 1) % DAY_LENGTHS.length];
  changed();
});
function resize(by) {
  const s = game.state;
  G.setSize(s, Math.max(s.size, s.players.length) + by);
  changed();
}
$('less').addEventListener('click', () => resize(-1));
$('more').addEventListener('click', () => resize(1));
$('voice').addEventListener('click', () => {
  const modes = Object.keys(VOICES);
  narrator.mode = modes[(modes.indexOf(narrator.mode) + 1) % modes.length];
  save('wioska.narrator.v1', narrator.mode);
  narrator.stop();
  render();
});

let silent = load('wioska.muzyka.v1') === false;
$('music').addEventListener('click', () => {
  silent = !silent;
  save('wioska.muzyka.v1', !silent);
  setMuted(silent);
  render();
});
narrator.audio.addEventListener('play', () => duck(true));
narrator.audio.addEventListener('pause', () => duck(false));

// ——— Start ———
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
    quietReason = 'Gra odtworzona. Kliknij „Wznów”, gdy wszyscy będą gotowi.';
  }
  $('title').hidden = true;
  $('panel').hidden = $('bar').hidden = false;
  document.body.classList.add('playing');
  if (!compact) film.preload(PRELOAD);
  if (game.hostPlays) { showPrivate(true); showPrivate(false); }
  keepAwake();
  changed();
  setInterval(loop, 250);
  setInterval(sendPublic, 4000);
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
if (!compact) film.play(['okna']);
liveAir();
drawBackdrop($('scene'));
drawVillage($('scene'), ['', '', '', '', ''].map((name, i) => ({ id: 'd' + i, name, alive: true })));
narrator.mode = VOICES[load('wioska.narrator.v1')] ? load('wioska.narrator.v1') : 'ai';
const saved = load(SAVE);
$('resume').hidden = !saved?.state?.players.length;
onReturn((ms) => {
  if (!game) return;
  unlockSound();
  if (ms > 5000) room.reconnect();
  lastHeard = now();
  if (!asleep) return;
  asleep = false;
  const s = game.state;
  if (s.pausedLeft == null) return;
  s.pausedLeft = Math.max(s.pausedLeft, 15000);
  G.pause(s, now());
  changed();
}, () => {
  if (!game || ['lobby', 'end'].includes(game.state.phase) || game.state.pausedLeft != null) return;
  asleep = G.pause(game.state, now());
  changed();
});
$('open').addEventListener('click', () => open());
document.addEventListener('click', (e) => { if (e.target.closest('[data-cards]')) openCards(); });
$('resume').addEventListener('click', () => open(saved));
requirePin();
