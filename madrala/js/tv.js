// Telewizor: prowadzi grę, trzyma prawdę o niej i rozsyła stan do telefonów.
import * as G from './silnik.js';
import { CATEGORIES } from './pytania.js';
import { GUESTS, CHEESECAKE, TRAP_ART, guest, color } from './rysunki.js';
import { LINES, pick, verdict } from './kwestie.js';
import { Voice } from './glos.js';
import { Albert } from './albert.js';
import { unlockSound, hit, music, duck, setMusic, holdSound } from './dzwieki.js';
import { Room, makeCode, makeIdentity, sharedKey, idFromPub, pickBroker, unseal, unb64u } from '../../wioska/js/net.js';
import { $, esc, html, load, save, qrSvg, keepAwake } from '../../wioska/js/dom.js';
import { requirePin } from '../../wioska/js/gate.js';

const SAVE = 'madrala.tv.v1';
const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const speed = (local && load('madrala.test.tempo')) || 1; // testy skracają kwestie i przerwy
const voice = new Voice(speed);
const now = () => Date.now();
const wait = (ms) => new Promise((r) => { setTimeout(r, ms * speed); });
const keys = new Map();

let game = null; // { code, identity, pubs, state }
let room = null;
let turn = 0; // numer bieżącej chwili gry; stare kwestie po zmianie milkną
let ticked = 0;
let greeted = 0;
let sound = load('madrala.glos.v1') !== false;
let songs = load('madrala.muzyka.v1') !== false;

const persist = () => save(SAVE, game);
const send = () => room?.send({ t: 'pub', k: game.identity.pub, s: G.publicView(game.state, now()) });
function changed() { persist(); render(); send(); }

// ——— Wiadomości z telefonów ———
async function onMessage(m) {
  if (typeof m.pub !== 'string') return;
  let id; let act = null;
  try {
    id = await idFromPub(m.pub);
    if (m.c) {
      if (!keys.has(id)) keys.set(id, await sharedKey(game.identity, m.pub));
      act = await unseal(keys.get(id), unb64u(m.c));
    }
  } catch { return; } // uszkodzona albo podrobiona wiadomość
  const s = game.state;
  const p = s.players.find((x) => x.id === id);
  if (!act) { send(); return; } // nowy telefon pyta, co się dzieje
  if (p) p.seen = now();
  if (act.a === 'hej') return;
  if (act.a === 'join') {
    const fresh = !p;
    if (G.join(s, id, act, now()) && fresh) { hit('siada'); if (now() - greeted > 6000) { greeted = now(); talk(pick('joined'), 'kpi'); } }
    changed();
    return;
  }
  if (act.a === 'leave') { G.leave(s, id); changed(); return; }
  if (act.a === 'start') { begin(); return; }
  if (act.a === 'again') { if (s.phase === 'end' && p) again(); return; }
  if (s.left != null || act.at !== `${s.round}.${s.step}.${s.phase}`) { send(); return; }
  const before = s.finish?.[id];
  const ok = act.a === 'vote' ? G.vote(s, id, act.cat)
    : act.a === 'trap' ? G.trap(s, id, act.kind, act.to)
      : act.a === 'pass' ? G.pass(s, id)
        : act.a === 'answer' ? G.answer(s, id, act.i, now())
          : act.a === 'try' ? G.attempt(s, id, act.x, act.y, now()) : false;
  if (ok && act.a !== 'try') hit('stuk');
  if (ok && act.a === 'try' && before == null && s.finish[id]) hit('dobrze');
  changed();
}

// ——— Albert ———
const albert = new Albert($('albert'));
const mood = (m) => albert.mood(m);
/** Albert mówi. Obietnica kończy się po ostatnim słowie. */
async function talk(text, face = 'mila', shown = text) {
  mood(face);
  $('dymek').hidden = !shown;
  $('dymek').textContent = shown || '';
  duck(true);
  albert.talking(true);
  const done = await voice.say(text);
  if (done) { duck(false); albert.talking(false); }
  return done;
}
const hush = () => { $('dymek').hidden = true; };

// ——— Reżyseria: co się dzieje na wejściu w każdą chwilę gry ———
const TUNE = { lobby: 'walc', intro: 'walc', round: 'walc', vote: 'walc', picked: 'walc', trap: 'polka', read: 'mysle', answer: 'mysle', reveal: 'walc', show: 'polka', sweep: 'polka', sweepEnd: 'walc', end: 'walc' };
async function play() {
  const my = ++turn;
  const s = game.state;
  const here = () => my === turn && s === game.state && s.left == null;
  const go = () => { if (here()) next(); };
  voice.stop();
  albert.talking(false);
  music(G.round(s)?.kind === 'race' && s.phase !== 'end' ? 'polka' : TUNE[s.phase]);
  duck(false);
  changed();
  switch (s.phase) {
    case 'lobby': await talk(LINES.lobby[s.used.length ? 1 : 0], 'mila'); break;
    case 'intro':
      for (const [i, line] of LINES.intro.entries()) { if (!here() || !await talk(line, i ? 'kpi' : 'zachwyt')) return; }
      go();
      break;
    case 'round':
      hit('runda');
      await Promise.all([talk(pick(G.round(s).key), 'kpi'), wait(5000)]);
      go();
      break;
    case 'vote': talk(pick('vote'), 'mila'); break;
    case 'picked': hush(); hit('krok'); await wait(2200); go(); break;
    case 'trap': talk(pick('trap'), 'kpi'); break;
    case 'read':
      if (s.traps.length) hit('pulapka');
      else if (G.round(s).cap) { await talk(pick('calm'), 'zla'); if (!here()) return; }
      await Promise.all([talk(s.q.text, 'mila', null), wait(1800)]);
      go();
      break;
    case 'answer': mood('kpi'); hush(); break;
    case 'reveal': {
      const right = s.players.some((p) => s.answers[p.id]?.i === s.q.good);
      const race = G.round(s).kind === 'race';
      hit(right ? (race ? 'krok' : 'dobrze') : 'zle');
      const [pool, face] = verdict(s, race, G.TRACK);
      await Promise.all([talk(pick(pool), face), wait(race ? 4500 : 6500)]);
      go();
      break;
    }
    case 'show': await Promise.all([talk(pick(s.task.kind), 'mila'), wait(3000)]); go(); break;
    case 'sweep': mood('kpi'); break;
    case 'sweepEnd': await Promise.all([talk(pick('swept'), 'mila'), wait(6500)]); go(); break;
    case 'end': hit('fanfara'); talk(pick('end'), 'zachwyt'); break;
    default:
  }
}
function next() { G.advance(game.state, now()); play(); }
function begin() { if (G.start(game.state)) play(); }
function again() { game.state = G.again(game.state); play(); }

/** Zegar gry: pilnuje końca czasu i tego, czy ktokolwiek jeszcze siedzi przy stole. */
let alone = 0;
function loop() {
  const s = game.state;
  if (['lobby', 'end'].includes(s.phase) || s.left != null) { alone = 0; clockFace(); return; }
  alone = G.present(s, now()).length ? 0 : alone || now();
  if (alone && now() - alone > 20000) { alone = 0; talk(LINES.empty[0], 'zla'); hold(true, 'Pusty stół', 'Żaden telefon się nie odzywa. Gra poczeka, aż ktoś wróci.'); return; }
  clockFace();
  if (G.due(s, now())) next();
}
function clockFace() {
  const s = game.state;
  const el = $('zegar');
  el.hidden = s.ends == null || s.left != null;
  if (el.hidden) return;
  // Zegar pokazuje zwykły czas, a gdy minie, dolicza dogrywkę osobom z forami.
  const extra = s.phase === 'answer' && s.players.some((p) => p.fory) ? G.TIMES.foryBonus : 0;
  const bonus = extra > 0 && s.ends - now() <= extra;
  const left = s.ends - now() - (bonus ? 0 : extra);
  const sec = Math.max(0, Math.ceil(left / 1000));
  el.classList.toggle('fory', bonus);
  if (el.textContent !== String(sec)) {
    el.textContent = sec;
    if (sec <= 5 && sec && ticked !== sec && s.phase !== 'vote') hit('tik');
    ticked = sec;
  }
  el.style.setProperty('--ile', left / (bonus ? extra : s.ends - s.began - extra));
  el.classList.toggle('malo', sec <= 5);
}

// ——— Pauza i wyjście ———
function hold(on, title = 'Pauza', about = 'Sernik nie ucieknie.') {
  const s = game.state;
  if (on) {
    if (s.left != null) return;
    G.pause(s, now());
    turn++;
    voice.stop();
    holdSound(true);
    curtain(title, about, [['Gramy dalej', () => hold(false), true], ['Zakończ grę', quit]]);
    changed();
  } else {
    curtain(null);
    holdSound(false);
    G.resume(s, now());
    if (s.ends == null) play(); // przerwaną kwestię Albert mówi od początku
    else changed();
  }
}
function curtain(title, about, buttons = []) {
  $('zaslona').hidden = !title;
  if (!title) return;
  $('zaslona-tytul').textContent = title;
  $('zaslona-opis').textContent = about;
  $('zaslona-rzad').replaceChildren(...buttons.map(([label, act, main]) => {
    const b = Object.assign(document.createElement('button'), { className: 'btn' + (main ? ' glowny' : ''), textContent: label, onclick: act });
    return b;
  }));
  $('zaslona-rzad').firstChild.focus();
}
/** Przeładowanie strony to najpewniejsze zatrzymanie: milknie głos, muzyka i wszystkie zegary. */
function quit() { localStorage.removeItem(SAVE); room?.close(); voice.stop(); location.reload(); }

// ——— Rysowanie ———
const joinUrl = () => new URL(`gracz/#${game.code}`, location.href.replace(/[?#].*/, '')).href;
const nameOf = (id) => esc(game.state.players.find((p) => p.id === id)?.name);
const osoby = (n) => `${n} ${n === 1 ? 'osoba' : n % 10 >= 2 && n % 10 <= 4 && (n < 10 || n > 20) ? 'osoby' : 'osób'}`;

function panel(s) {
  const r = G.round(s);
  const q = s.q;
  const crumb = r && s.step >= 0 ? `<p class="okruszek">${r.name}${r.kind === 'race' ? '' : ` ${s.step + 1} z ${r.levels.length}`}</p>` : '';
  switch (s.phase) {
    case 'lobby': return `<div class="zaproszenie"><div class="kod">${qrSvg(joinUrl())}</div><div><h2>Dosiądź się</h2><ol><li>Zeskanuj kod aparatem w telefonie.</li><li>Wpisz imię i wybierz, kim będziesz na stole.</li><li>Dzieci i chętni włączają fory.</li></ol>
      ${G.canStart(s) ? `<button class="btn glowny" id="start">Zaczynamy, ${osoby(s.players.length)}</button>` : `<p class="czeka">${s.players.length ? 'Jeszcze jedna osoba i możemy zaczynać.' : 'Stół czeka na gości.'}</p>`}</div></div>`;
    case 'intro': return `<div class="stawka">${CHEESECAKE}<h2>Ostatni kawałek sernika</h2></div>`;
    case 'round': return `<div class="danie"><p>${s.round + 1} z ${G.PLAN.length}</p><h2>${r.name}</h2><p>${r.about}</p></div>`;
    case 'vote': case 'picked': {
      const count = (c) => s.players.filter((p) => s.votes[p.id] === c);
      return `${crumb}<h2>${s.phase === 'vote' ? 'Z czego będzie pytanie?' : 'Na stół wjeżdża'}</h2><ul class="menu">${s.menu.map((c) => `<li class="${s.phase === 'picked' ? (c === s.chosen ? 'wybrane' : 'odpada') : ''}"><span>${CATEGORIES[c]}</span><i>${count(c).map((p) => guest(p.av)).join('')}</i></li>`).join('')}</ul>`;
    }
    case 'trap': return `${crumb}<h2>Kto komu przeszkodzi?</h2><p class="temat">Pytanie będzie z działu: ${CATEGORIES[s.chosen]}</p><div class="tajne">${s.players.map((p) => `<span class="${s.traps.some((t) => t.from === p.id) || s.passed.includes(p.id) ? 'gotowe' : ''}">${guest(p.av)}</span>`).join('')}</div>`;
    case 'read': case 'answer': case 'reveal': {
      const show = s.phase === 'reveal';
      const pickers = (i) => s.players.filter((p) => s.answers[p.id]?.i === i);
      return `${crumb}<p class="temat">${CATEGORIES[q.cat]}</p><h2 class="pytanie">${esc(q.text)}</h2>
        <ul class="odp ${s.phase}">${q.options.map((o, i) => `<li class="${show ? (i === q.good ? 'dobra' : 'zla') : ''}"><span>${s.phase === 'read' ? '' : esc(o)}</span><i>${show ? pickers(i).map((p) => guest(p.av)).join('') : ''}</i></li>`).join('')}</ul>`;
    }
    case 'show': case 'sweep': case 'sweepEnd': {
      const t = s.task;
      const body = s.phase !== 'sweepEnd'
        ? `<div class="postep">${s.players.map((p) => `<div>${guest(p.av)}<span class="kropki">${[0, 1, 2, 3, 4].map((i) => `<b class="${i < s.done[p.id].length ? 'jest' : ''}"></b>`).join('')}</span></div>`).join('')}</div>`
        : `<ol class="wynik ${t.kind}">${[0, 1, 2, 3, 4].map((k) => { const at = t.key.indexOf(k); return `<li>${t.kind === 'pairs' ? `<b>${esc(t.left[k])}</b><span>${esc(t.right[at])}</span>` : esc(t.items[at])}</li>`; }).join('')}</ol>`;
      return `${crumb}<h2 class="pytanie">${esc(t.title)}</h2>${body}`;
    }
    case 'end': {
      const list = G.ranking(s);
      return `<div class="final"><div class="zwyciezca">${guest(list[0].av)}${CHEESECAKE}<h2>${esc(list[0].name)}</h2><p>zjada sernik</p></div>
        <ol>${list.slice(1).map((p, i) => `<li><b>${i + 2}</b>${guest(p.av)}<span>${esc(p.name)}</span></li>`).join('')}</ol><button class="btn glowny" id="jeszcze">Jeszcze raz, ta sama ekipa</button></div>`;
    }
    default: return '';
  }
}

function seat(s, p) {
  const quiet = !['lobby', 'end'].includes(s.phase) && now() - p.seen > G.TIMES.away;
  const ready = { vote: s.votes?.[p.id], trap: s.traps?.some((t) => t.from === p.id) || s.passed?.includes(p.id), answer: s.answers?.[p.id], sweep: s.finish?.[p.id] }[s.phase];
  const gain = ['reveal', 'sweepEnd'].includes(s.phase) ? s.gain[p.id] : null;
  const bribe = s.phase === 'reveal' && s.bribe[p.id];
  const traps = ['read', 'answer', 'reveal'].includes(s.phase) ? s.traps.filter((t) => t.to === p.id) : [];
  return [`miejsce ${ready ? 'gotowe' : ''} ${quiet ? 'cicho' : ''}`, `
    <div class="pulapki">${traps.map((t) => `<span title="${G.TRAPS[t.kind].name}">${TRAP_ART[t.kind]}</span>`).join('')}</div>
    <div class="talerz">${guest(p.av)}</div><b>${esc(p.name)}</b>
    <small>${s.phase === 'lobby' ? (p.fory ? 'ma fory' : GUESTS[p.av][0]) : quiet ? 'nie ma przy stole' : `${p.score} pkt`}</small>
    ${gain ? `<em>+${gain}</em>` : ''}${bribe ? `<em class="lapowka">+${bribe} za pułapkę</em>` : ''}`];
}
/** Każdy gość ma swój stały element, więc nic nie miga, gdy zmieniają się punkty. */
function seats(s) {
  const box = $('goscie');
  for (const el of [...box.children]) if (!s.players.some((p) => p.id === el.dataset.id)) el.remove();
  s.players.forEach((p, i) => {
    let el = box.children[i];
    if (el?.dataset.id !== p.id) { el = document.createElement('div'); el.dataset.id = p.id; box.insertBefore(el, box.children[i] || null); }
    const [cls, inner] = seat(s, p);
    if (el.className !== cls) el.className = cls;
    el.style.setProperty('--k', color(p.av));
    html(el, inner);
  });
}
const lanes = (s) => `<div class="meta">${CHEESECAKE}</div>` + s.players.map((p) => `<div class="linia" style="--k:${color(p.av)};--poz:${p.pos / G.TRACK}"><span class="kto">${esc(p.name)}</span><span class="droga">${'<i></i>'.repeat(G.TRACK)}</span><span class="pionek ${s.answers?.[p.id] && s.phase === 'answer' ? 'gotowe' : ''}">${guest(p.av)}${s.phase === 'reveal' && s.gain[p.id] ? `<em>+${s.gain[p.id]}</em>` : ''}</span></div>`).join('');

let lanesFor = '';
function render() {
  const s = game.state;
  const race = G.round(s)?.kind === 'race' && s.phase !== 'end';
  document.body.dataset.phase = s.phase;
  document.body.classList.toggle('wyscig', race);
  html($('panel'), panel(s));
  seats(s);
  $('goscie').hidden = race;
  $('tor').hidden = !race;
  if (race) drawLanes(s);
}
/** Tor rysujemy raz, a potem tylko przesuwamy pionki, żeby naprawdę szły po stole. */
function drawLanes(s) {
  const key = s.players.map((p) => p.id).join();
  if (lanesFor !== key || !$('tor').firstChild) { lanesFor = key; $('tor').innerHTML = lanes({ ...s, phase: '' }); }
  $('tor').querySelectorAll('.linia').forEach((el, i) => {
    const p = s.players[i];
    el.style.setProperty('--poz', p.pos / G.TRACK);
    const pawn = el.querySelector('.pionek');
    pawn.classList.toggle('gotowe', s.phase === 'answer' && !!s.answers[p.id]);
    let em = pawn.querySelector('em');
    const gain = s.phase === 'reveal' && s.gain[p.id];
    if (!gain) em?.remove();
    else if (!em) { em = document.createElement('em'); em.textContent = `+${gain}`; pawn.append(em); }
  });
}

// ——— Start ———
function buttons() {
  $('glos').textContent = `Głos: ${sound ? 'tak' : 'nie'}`;
  $('muzyka').textContent = `Muzyka: ${songs ? 'tak' : 'nie'}`;
  voice.on = sound;
  setMusic(songs);
}
async function open(saved) {
  unlockSound();
  voice.unlock();
  $('otworz').disabled = $('wroc').disabled = true;
  $('otworz').textContent = 'Nakrywam…';
  game = saved || { code: makeCode(await pickBroker()), identity: await makeIdentity(), state: { ...G.newState(), used: load('madrala.zadane.v1') || [] } };
  room = new Room('tv', game.code, { onMessage, onStatus: (up) => { $('siec').hidden = up; if (up) send(); } });
  room.start();
  $('tytul').hidden = true;
  $('panel').hidden = $('pasek').hidden = false;
  keepAwake();
  buttons();
  setInterval(loop, 200);
  setInterval(() => { send(); save('madrala.zadane.v1', game.state.used); if (game.state.phase !== 'lobby') render(); }, 3000);
  if (saved && !['lobby', 'end'].includes(game.state.phase)) {
    const s = game.state;
    if (s.left == null) { s.left = 0; s.pausedAt = s.ends == null ? now() : Math.min(now(), s.ends - 8000); } // po powrocie zostaje co najmniej 8 sekund
    render();
    s.players.forEach((p) => { p.seen = now(); });
    holdSound(true);
    curtain('Gra odtworzona', 'Telefony połączą się same. Wznów, gdy wszyscy będą gotowi.', [['Gramy dalej', () => hold(false), true], ['Zakończ grę', quit]]);
    changed();
  } else play();
}

voice.mouth = (level) => albert.mouth(level);
html($('goscie'), Object.entries(GUESTS).map(([k, g]) => `<div class="miejsce" style="--k:${g[1]}"><div class="talerz">${guest(k)}</div></div>`).join(''));
$('panel').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b?.id === 'start') begin(); if (b?.id === 'jeszcze') again(); });
$('otworz').onclick = () => open(null);
$('pauza').onclick = () => { if (!['lobby', 'end'].includes(game.state.phase)) hold(true); };
$('koniec').onclick = () => { if (['lobby', 'end'].includes(game.state.phase)) quit(); else hold(true, 'Zakończyć grę?', 'Punkty przepadną, a sernik zje Albert.'); };
$('glos').onclick = () => { sound = !sound; save('madrala.glos.v1', sound); buttons(); if (!sound) speechSynthesis?.cancel(); };
$('muzyka').onclick = () => { songs = !songs; save('madrala.muzyka.v1', songs); buttons(); };
const old = load(SAVE);
if (old?.state?.players?.length && old.state.phase !== 'end') { $('wroc').hidden = false; $('wroc').onclick = () => open(old); }
requirePin('Mądrala przy stole');
