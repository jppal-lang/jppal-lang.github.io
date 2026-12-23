// Ekran TV: prowadzi grę, trzyma cały stan i opowiada. Telefony tylko wysyłają wybory.
import * as G from './engine.js';
import { ROLES, MIN_PLAYERS } from './roles.js';
import { Room, makeCode, makeIdentity, sharedKey, idFromPub, pickBroker, seal, unseal, b64u, unb64u } from './net.js';
import { $, esc, html, load, save, qrSvg, keepAwake } from './dom.js';
import { requirePin } from './gate.js';
import { Narrator } from './narrator.js';
import { lineFor } from './lines.js';
import { drawBackdrop, drawVillage } from './scene.js';
import { unlockSound, bell, setWind } from './sound.js';

const SAVE = 'wioska.tv.v1';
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
const keys = new Map(); // id → wspólny klucz z telefonem
const narrator = new Narrator();
const now = () => Date.now();

// ——— Wysyłanie ———
async function keyFor(id) {
  if (!keys.has(id)) keys.set(id, await sharedKey(game.identity, game.pubs[id]));
  return keys.get(id);
}
function sendPublic() {
  if (!veiled) room?.send({ t: 'pub', k: game.identity.pub, s: G.publicView(game.state, now()) });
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
  else if (act.a === 'pick') ok = G.pick(s, id, act.target);
  else if (act.a === 'vote') ok = G.vote(s, id, act.target);
  else if (act.a === 'pardon') { ok = G.pardon(s, id, now()); if (ok) { entered(); return; } }
  if (!ok) { sendPublic(); return; }
  save(SAVE, game);
  render();
  sendPublic();
  sendPrivate(id);
}

// ——— Przebieg gry ———
/** Po każdej zmianie fazy: dźwięk, opowieść, odsłonięcie wyniku. */
function entered() {
  const s = game.state;
  const { phase } = s;
  spoken = '';
  quietReason = '';
  setWind(phase === 'night');
  if (phase === 'night') bell(1, 131);
  if (phase === 'dawn') bell(1, 262);
  if (phase === 'vote' || phase === 'end') { bell(3); ring(); }
  const line = lineFor(G.publicView(s, now()));
  veiled = !!line && ['dawn', 'dusk', 'end'].includes(phase);
  busyUntil = line ? now() + HOLD_MS : 0;
  if (veiled) { save(SAVE, game); render(); } else changed();
  if (!line) { narrator.stop(); return; }
  const mine = `${phase}${s.round}`;
  const current = () => game?.state === s && mine === `${s.phase}${s.round}`;
  narrator.tell(line, (text) => {
    if (!current()) return;
    spoken = text;
    veiled = false;
    changed();
  }).catch(() => {}).then(() => {
    if (!current()) return;
    veiled = false;
    busyUntil = now() + 2500;
    changed();
  });
}
function ring() {
  $('scene').classList.remove('ringing');
  void $('scene').getBoundingClientRect();
  $('scene').classList.add('ringing');
}

function loop() {
  if (!game) return;
  const s = game.state;
  const playing = !['lobby', 'end'].includes(s.phase);
  if (playing && s.pausedLeft == null) {
    const untouched = (s.phase === 'night' && !Object.keys(s.picks).length) || (s.phase === 'vote' && !Object.keys(s.votes).length);
    if (now() - lastHeard > SILENCE_MS) autoPause('Telefony milczą, więc gra czeka. Kliknij „Wznów”, gdy wrócicie.');
    else if (untouched && now() >= s.deadline) autoPause('Nikt nic nie wybrał, więc gra czeka. Kliknij „Wznów”.');
    else if (!(['dawn', 'sentence', 'dusk'].includes(s.phase) && now() < busyUntil) && G.tick(s, now())) entered();
  }
  drawTimer();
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

function panel(s) {
  const say = spoken ? `<p>${esc(spoken)}</p>` : '';
  const list = (rows) => `<ul class="votes ${rows.length > 6 ? 'many' : ''}">${rows.join('')}</ul>`;
  switch (s.phase) {
    case 'lobby': return `<div class="lobby"><div class="qr">${qrSvg(joinUrl())}</div><div><h1>Moja wioska</h1>
      <p>Zeskanuj kod telefonem i zamieszkaj w wiosce.</p>
      <p class="small">Nocą każdy wybiera coś po cichu na telefonie. W dzień szukacie Czorta i głosujecie. Kto odpadnie, milczy, ale dalej głosuje z dzwonnicy.</p></div></div>`;
    case 'roles': return `<h1>Bajarz rozdaje role</h1>${say || '<p>Obejrzyj swoją kartę na telefonie tak, żeby nikt nie widział.</p>'}`;
    case 'night': return `<h1>Noc ${s.round}</h1>${say || '<p>Każdy wybiera po cichu na swoim telefonie.</p>'}`;
    case 'dawn': return veiled ? '<h1>Pieje kogut…</h1>' : `<h1>${s.dawn.victim ? `W domu ciemno: ${nameOf(s.dawn.victim)}` : 'Wszystkie okna świecą'}</h1>${say}`;
    case 'day': return `<h1>Narada, dzień ${s.round}</h1><p>Kto się dziwnie zachowuje? Kto kręci? Pogadajcie, a gdy będziecie gotowi, naciśnijcie „Głosujmy” na telefonach.</p>
      <p class="small">W wiosce: ${s.players.filter((p) => p.alive).length}, na dzwonnicy: ${s.players.filter((p) => !p.alive).length}.</p>
      ${s.dawn?.victim ? `<p class="small">Tej nocy zgasło światło: ${nameOf(s.dawn.victim)}.</p>` : ''}${s.dawn?.whisper ? `<p class="small">Po wsi plotkują o: ${nameOf(s.dawn.whisper)}.</p>` : ''}`;
    case 'vote': return `<h1>Kto ma odejść?</h1>${say || '<p>Zagłosuj na telefonie.</p>'}`;
    case 'sentence': {
      const { votes, bell: tower, condemned } = s.tally;
      const on = {};
      for (const [v, t] of Object.entries(votes)) (on[t] ||= []).push(nameOf(v));
      if (tower) (on[tower] ||= []).push('dzwonnica');
      const rows = Object.entries(on).sort((a, b) => b[1].length - a[1].length)
        .map(([t, from]) => `<li><b>${t === G.NONE ? 'Nikt' : nameOf(t)}</b>: ${from.join(', ')}</li>`);
      return `<h1>${condemned ? `Wioska wskazuje: ${nameOf(condemned)}` : 'Nikt nie odchodzi'}</h1>${list(rows)}`;
    }
    case 'dusk': {
      if (veiled) return '<h1>Wieś wstrzymuje oddech…</h1>';
      const d = s.dusk;
      const head = d.pardonedBy ? `Sołtys ułaskawia: ${nameOf(d.who)}` : d.czort ? (d.heir ? 'To był Czort, ale…' : 'To był Czort!') : d.band ? 'Trzymał z Czortem ktoś z was' : 'To była pomyłka';
      return `<h1>${head}</h1>${say}`;
    }
    default: return '';
  }
}

function ending(s) {
  const how = { noc: 'zgasło światło, noc', wyrok: 'wyrok, dzień' };
  const cast = s.players.map((p) => `<li class="${G.inBand(p) ? 'band' : ''}"><b>${esc(p.name)}</b>: ${ROLES[p.first].name}${p.first !== p.role ? ', potem Czort' : ''}${p.end ? ` (${how[p.end.cause]} ${p.end.round})` : ''}</li>`);
  return `<h1>${s.winner === 'wioska' ? 'Wioska wygrywa' : 'Czort wygrywa'}</h1><ul class="cast">${cast.join('')}</ul><ul class="story">${s.log.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`;
}

function note(s) {
  if (s.pausedLeft != null) return quietReason || 'Pauza';
  const v = G.publicView(s, now()).progress;
  if (s.phase === 'lobby') {
    const miss = MIN_PLAYERS - s.players.length;
    return miss > 0 ? `W wiosce: ${s.players.length}. Potrzeba jeszcze: ${miss}` : `W wiosce: ${s.players.length}. Można zaczynać`;
  }
  if (s.phase === 'roles') return `Karty obejrzane: ${v[0]} z ${v[1]}`;
  if (s.phase === 'night') return `Wybrało: ${v[0]} z ${v[1]}`;
  if (s.phase === 'day') return `Gotowi do głosowania: ${v[0]}, wystarczy ${v[1]}`;
  if (s.phase === 'vote') return `Głosy: ${v[0]} z ${v[1]}`;
  return '';
}

function render() {
  const s = game.state;
  const playing = !['lobby', 'end'].includes(s.phase);
  document.body.dataset.phase = s.phase;
  const ended = s.phase === 'end' && !veiled;
  $('panel').hidden = s.phase === 'end';
  $('ending').hidden = !ended;
  html($('panel'), panel(s));
  const h = $('panel').querySelector('h1');
  h?.classList.toggle('long', h.textContent.length > 18);
  if (ended) html($('ending'), ending(s));
  const t = s.phase === 'sentence' ? s.tally : null;
  const badges = t ? Object.fromEntries(Object.entries(t.counts).filter(([k]) => k !== G.NONE)) : {};
  // pod zasłoną dom jeszcze świeci: wynik odsłania dopiero narrator
  const hiding = veiled ? s.dawn && s.phase === 'dawn' ? s.dawn.victim : s.dusk?.who : null;
  drawVillage($('scene'), s.players.map((p) => (p.id === hiding ? { ...p, alive: true } : p)), { badges, marked: t?.condemned || (s.phase === 'dusk' && veiled ? s.dusk.who : null) });
  $('note').textContent = note(s);
  $('voice').textContent = VOICES[narrator.mode];
  $('len').hidden = s.phase !== 'lobby';
  $('len').textContent = `Narada: ${s.dayLen / 60} min`;
  $('pause').hidden = !playing;
  $('pause').textContent = s.pausedLeft != null ? 'Wznów' : 'Pauza';
  $('stop').hidden = s.phase === 'lobby';
  $('stop').textContent = stopArmed ? 'Na pewno zakończyć?' : 'Zakończ grę';
  $('next').textContent = s.phase === 'lobby' ? 'Zaczynamy' : s.phase === 'end' ? 'Jeszcze raz' : 'Dalej';
  $('next').disabled = s.phase === 'lobby' && s.players.length < MIN_PLAYERS;
}
function drawTimer() {
  const { left, paused } = G.publicView(game.state, now());
  const show = left != null && ['roles', 'night', 'day', 'vote'].includes(game.state.phase);
  const sec = Math.ceil((left || 0) / 1000);
  $('timer').textContent = show ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}` : '';
  $('timer').classList.toggle('soon', show && !paused && sec <= 10);
}

const joinUrl = () => new URL(`gracz/#${game.code}`, location.href.replace(/[?#].*/, '')).href;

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
  if (s.phase === 'lobby') { if (!G.start(s, now())) return; }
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
$('voice').addEventListener('click', () => {
  const modes = Object.keys(VOICES);
  narrator.mode = modes[(modes.indexOf(narrator.mode) + 1) % modes.length];
  save('wioska.narrator.v1', narrator.mode);
  narrator.stop();
  render();
});

// ——— Start ———
async function open(saved) {
  unlockSound();
  $('open').disabled = $('resume').disabled = true;
  $('open').textContent = 'Łączę…';
  game = saved || { code: makeCode(await pickBroker()), identity: await makeIdentity(), state: G.newState(), pubs: {} };
  room = new Room('tv', game.code, { onMessage, onStatus: (up) => { $('offline').hidden = up; if (up) sendPublic(); } });
  room.start();
  lastHeard = now();
  if (saved && !['lobby', 'end'].includes(game.state.phase) && game.state.pausedLeft == null) {
    G.pause(game.state, now());
    game.state.pausedLeft = Math.max(game.state.pausedLeft, 30000);
    quietReason = 'Gra odtworzona. Kliknij „Wznów”, gdy wszyscy będą gotowi.';
  }
  $('title').hidden = true;
  $('panel').hidden = $('bar').hidden = false;
  keepAwake();
  changed();
  setInterval(loop, 250);
  setInterval(sendPublic, 4000);
}

function fit() {
  const k = Math.min(innerWidth / 1600, innerHeight / 900);
  $('stage').style.transform = `scale(${k}) translate(-50%,-50%)`;
}
addEventListener('resize', fit);
fit();
drawBackdrop($('scene'));
drawVillage($('scene'), ['', '', '', '', ''].map((name, i) => ({ id: 'd' + i, name, alive: true })));
narrator.mode = VOICES[load('wioska.narrator.v1')] ? load('wioska.narrator.v1') : 'ai';
const saved = load(SAVE);
$('resume').hidden = !saved?.state?.players.length;
$('open').addEventListener('click', () => open());
$('resume').addEventListener('click', () => open(saved));
requirePin();
