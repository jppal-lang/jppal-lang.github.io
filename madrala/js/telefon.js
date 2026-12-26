// Telefon gracza: profil, wybór działu, pułapki, odpowiedzi i sprzątanie ze stołu.
import { TRAPS, AVATARS, TIMES, MIN_PLAYERS, TRACK } from './silnik.js';
import { CATEGORIES } from './pytania.js';
import { GUESTS, TRAP_ART, CHEESECAKE, guest, color } from './rysunki.js';
import { spring } from './pulapki.js';
import { Room, parseCode, makeIdentity, sharedKey, idFromPub, seal, b64u } from '../../wioska/js/net.js';
import { $, esc, html, load, save, keepAwake, onReturn } from '../../wioska/js/dom.js';
import { requirePin } from '../../wioska/js/gate.js';

const code = parseCode(location.hash);
// ?gracz=N: osobny profil w tej samej przeglądarce (dwie osoby na jednym telefonie albo testy)
const ME = 'madrala.gracz.v1' + (/[?&]gracz=(\d{1,2})\b/.exec(location.search)?.[1] || '');
let me = load(ME); // { identity, name, av, fory }
let id = '';
let room = null;
let shared = null;
let tvPub = '';
let pub = null;
let joining = false;
let editing = false;
let pending = null; // ostatni ruch, ponawiany, dopóki telewizor go nie potwierdzi
let mine = null; // moja odpowiedź na bieżące pytanie
let kind = ''; // wybrana pułapka, jeszcze bez ofiary
let held = null; // zaznaczona lewa strona pary
let taps = {}; // stuknięcia w galaretę
let clean = null; // sprzątanie po pułapkach
let seenMiss = 0;
let shownAt = '';

const self = () => pub?.players.find((p) => p.id === id);
const at = () => `${pub.round}.${pub.step}.${pub.phase}`;
async function act(body) { if (shared) room.send({ pub: me.identity.pub, c: b64u(await seal(shared, body)) }); }
function move(body) { pending = { ...body, at: at() }; act(pending); navigator.vibrate?.(15); render(); }
const confirmed = () => !pending || pending.at !== at() || ({
  vote: () => pub.votes[id] === pending.cat,
  trap: () => pub.set.some((t) => t.from === id),
  pass: () => pub.passed.includes(id),
  answer: () => pub.answered.includes(id),
})[pending.a]?.();

async function onMessage(m) {
  if (m.t !== 'pub') return;
  if (m.k !== tvPub) { shared = await sharedKey(me.identity, m.k); tvPub = m.k; }
  const before = pub && at();
  pub = m.s;
  if (before !== at()) {
    if (pub.phase !== 'reveal') mine = null;
    pending = null; kind = ''; held = null; taps = {}; seenMiss = pub.miss?.[id] || 0;
    if (['vote', 'trap', 'answer', 'sweep'].includes(pub.phase)) navigator.vibrate?.(60);
  }
  if (joining && self()) { joining = false; editing = false; }
  if (joining && pub.phase === 'lobby') join();
  if (pending && confirmed()) pending = null;
  if (pub.miss && (pub.miss[id] || 0) > seenMiss) { seenMiss = pub.miss[id]; wrongMove(); }
  render();
}
const join = () => act({ a: 'join', name: me.name, av: me.av, fory: me.fory });

// ——— Ekrany ———
const form = () => {
  const taken = (pub?.players || []).filter((p) => p.id !== id).map((p) => p.av);
  const now = !taken.includes(me.av) && me.av || AVATARS.find((a) => !taken.includes(a));
  return `<form id="profil"><h1>Kto przyszedł?</h1><label for="imie">Twoje imię</label><input id="imie" maxlength="14" autocomplete="given-name" required value="${esc(me.name || '')}">
    <fieldset><legend>Kim jesteś na stole?</legend><div class="postacie">${AVATARS.map((a) => `<label class="${taken.includes(a) ? 'zajete' : ''}" style="--k:${color(a)}"><input type="radio" name="av" value="${a}" ${a === now ? 'checked' : ''} ${taken.includes(a) ? 'disabled' : ''}>${guest(a)}<span>${GUESTS[a][0]}</span></label>`).join('')}</div></fieldset>
    <label class="fory"><input type="checkbox" id="fory" ${me.fory ? 'checked' : ''}><span><b>Poproszę o fory</b>Dla dzieci do 10 lat i dla chętnych: więcej czasu, o jedną złą odpowiedź mniej i najwyżej jedna pułapka naraz.</span></label>
    <button class="btn glowny">Siadam do stołu</button></form>`;
};
const say = (title, text = '', art = '') => `<div class="info">${art}<h1>${title}</h1>${text ? `<p>${text}</p>` : ''}</div>`;
const trapNames = (list) => list.map((t) => TRAPS[t.kind].name.toLowerCase()).join(', ');

function screen(p) {
  const locked = (list) => list?.includes(id);
  switch (pub.phase) {
    case 'lobby': return say('Siedzisz przy stole', pub.players.length < MIN_PLAYERS ? 'Czekamy jeszcze na kogoś do pary.' : 'Gdy wszyscy usiądą, ktokolwiek może zacząć grę.', guest(p.av))
      + `<div class="akcje">${pub.players.length >= MIN_PLAYERS ? '<button class="btn glowny" data-a="start">Zaczynamy</button>' : ''}<button class="btn" data-a="zmien">Zmień imię albo postać</button><button class="btn" data-a="wyjdz">Wstaję od stołu</button></div>`;
    case 'round': return say(pub.title, pub.about);
    case 'vote': { const my = pending?.a === 'vote' ? pending.cat : pub.votes[id]; return `<h1>Z czego pytanie?</h1><div class="lista">${pub.menu.map((c) => `<button class="btn duzy" data-vote="${c}" aria-pressed="${c === my}">${CATEGORIES[c]}</button>`).join('')}</div>`; }
    case 'picked': return say(CATEGORIES[pub.chosen], 'Zaraz pytanie.');
    case 'trap': {
      const my = pub.set.find((t) => t.from === id) || (pending?.a === 'trap' ? pending : null);
      if (my) return say('Pułapka zastawiona', `${TRAPS[my.kind].name} czeka na: ${esc(pub.players.find((x) => x.id === my.to)?.name)}. Ani mru-mru.`, TRAP_ART[my.kind]);
      if (locked(pub.passed) || pending?.a === 'pass') return say('Dziś bez pułapki', 'Ciotka patrzy z uznaniem.');
      const free = pub.free[id];
      if (!free.length) return say('Zabrakło ofiar', 'Inni byli szybsi. Skup się na pytaniu.');
      const cards = pub.offers[id].map((k) => `<button class="karta" data-kind="${k}" aria-pressed="${k === kind}">${TRAP_ART[k]}<span><b>${TRAPS[k].name}</b>${TRAPS[k].desc}</span></button>`).join('');
      const people = pub.players.filter((x) => x.id !== id).map((x) => `<button class="osoba" data-to="${x.id}" style="--k:${color(x.av)}" ${!kind || !free.includes(x.id) || pub.set.some((t) => t.to === x.id && t.kind === kind) ? 'disabled' : ''}>${guest(x.av)}<span>${esc(x.name)}</span></button>`).join('');
      return `<h1>Wybierz pułapkę</h1><div class="karty">${cards}</div><h2>${kind ? 'Komu ją podrzucisz?' : 'Najpierw pułapka, potem ofiara'}</h2><div class="osoby">${people}</div><button class="btn wide" data-a="pass">Dziś odpuszczam</button>`;
    }
    case 'read': { const t = pub.traps.filter((x) => x.to === id); return `<p class="temat">${CATEGORIES[pub.q.cat]}</p><h1 class="pyt">${esc(pub.q.text)}</h1><p class="${t.length ? 'groza' : 'cicho'}">${t.length ? `Uwaga, ktoś podrzucił ci: ${trapNames(t)}!` : 'Zaraz odpowiedzi.'}</p>`; }
    case 'answer':
      if (mine != null || locked(pub.answered)) return say('Zapisane', mine != null ? `Twoja odpowiedź: ${esc(pub.q.options[mine])}` : 'Czekamy na resztę stołu.', guest(p.av));
      if (locked(pub.late)) return say('Czas minął', 'Następnym razem mniej sałatki, więcej myślenia.');
      return `<div class="pole"><p class="temat">${CATEGORIES[pub.q.cat]}</p><h1 class="pyt">${esc(pub.q.text)}</h1><div class="odpowiedzi">${pub.q.options.map((o, i) => (p.fory && i === pub.q.hide ? '' : `<button class="btn duzy o${i}" data-i="${i}">${esc(o)}</button>`)).join('')}</div><div class="pulapka"></div></div><p class="rada" hidden></p>`;
    case 'reveal': {
      const ok = pub.own[id] === pub.q.good; const gain = pub.gain[id]; const race = pub.kind === 'race';
      const from = pub.traps.filter((t) => t.to === id).map((t) => esc(pub.players.find((x) => x.id === t.from)?.name));
      return `<div class="info ${ok ? 'dobrze' : 'zle'}">${guest(p.av)}<h1>${ok ? (pub.fast === id ? 'Najszybciej!' : 'Dobrze!') : pub.own[id] == null ? 'Bez odpowiedzi' : 'Pudło'}</h1><p class="ile">${race ? (gain ? `${gain} ${gain === 1 ? 'krok' : 'kroki'} do sernika` : 'Stoisz w miejscu') : `+${gain}`}</p>${ok ? '' : `<p>Dobra odpowiedź: <b>${esc(pub.q.options[pub.q.good])}</b></p>`}${pub.bribe[id] ? `<p>Twoja pułapka zadziałała: +${pub.bribe[id]}</p>` : ''}${from.length ? `<p>Pułapka od: ${from.join(', ')}</p>` : ''}</div>`;
    }
    case 'show': return say(esc(pub.task.title), 'Przygotuj palce.');
    case 'sweep': return sweep();
    case 'sweepEnd': return say(`+${pub.gain[id]}`, pub.finish.includes(id) ? 'Wszystko na swoim miejscu.' : `Udało się: ${pub.done[id].length} z 5.`);
    case 'end': { const n = pub.ranking.indexOf(id) + 1; return (n === 1 ? say('Sernik jest twój!', 'Najmądrzejsza głowa przy stole.', CHEESECAKE) : say(`Miejsce ${n}`, `Sernik zjada ${esc(pub.players.find((x) => x.id === pub.ranking[0])?.name)}. Dla ciebie okruszki.`, guest(p.av))) + '<div class="akcje"><button class="btn glowny" data-a="again">Jeszcze raz</button></div>'; }
    default: return say('Patrz na telewizor', 'Ciotka Pelagia ma coś do powiedzenia.', guest(p.av));
  }
}
function sweep() {
  const t = pub.task; const done = pub.done[id];
  if (pub.finish.includes(id)) return say('Posprzątane!', 'Możesz popędzać resztę.', guest(self().av));
  if (t.kind === 'order') return `<h1 class="pyt">${esc(t.title)}</h1><p class="cicho">Stukaj po kolei, zaczynając od pierwszego.</p><div class="lista">${t.items.map((x, i) => `<button class="btn duzy" data-y="${i}" ${done.includes(i) ? 'disabled' : ''}>${done.includes(i) ? `<b class="nr">${done.indexOf(i) + 1}</b>` : ''}${esc(x)}</button>`).join('')}</div>`;
  return `<h1 class="pyt">${esc(t.title)}</h1><p class="cicho">Przeciągnij palcem albo stuknij jedno, a potem drugie.</p><div class="pary"><div>${t.left.map((x, a) => `<button class="btn duzy" data-x="${a}" aria-pressed="${held === a}" ${links[a] != null ? 'disabled' : ''}>${esc(x)}</button>`).join('')}</div><svg id="nitki" aria-hidden="true"></svg><div>${t.right.map((x, b) => `<button class="btn duzy" data-y="${b}" ${done.includes(b) ? 'disabled' : ''}>${esc(x)}</button>`).join('')}</div></div>`;
}

// ——— Sprzątanie: nitki między parami ———
let links = {}; // lewe → prawe, z potwierdzonych prób
let tried = null;
let drag = null;
function wrongMove() {
  tried = null;
  navigator.vibrate?.([40, 40, 40]);
  document.body.classList.remove('pomylka'); void document.body.offsetWidth; document.body.classList.add('pomylka');
}
function attempt(x, y) { tried = { x, y }; held = null; act({ a: 'try', x, y, at: at() }); }
function threads() {
  const svg = $('nitki');
  if (!svg) return;
  const r = svg.getBoundingClientRect();
  const mid = (sel) => { const b = document.querySelector(sel).getBoundingClientRect(); return b.top + b.height / 2 - r.top; };
  let d = Object.entries(links).map(([a, b]) => `<path d="M0 ${mid(`[data-x="${a}"]`)}L${r.width} ${mid(`.pary [data-y="${b}"]`)}"/>`).join('');
  if (drag) d += `<path class="ciagnie" d="M0 ${mid(`[data-x="${drag.x}"]`)}L${Math.max(0, Math.min(r.width, drag.cx - r.left))} ${drag.cy - r.top}"/>`;
  svg.innerHTML = d;
}
$('widok').addEventListener('pointerdown', (e) => {
  const b = e.target.closest('.pary [data-x]');
  if (!b || b.disabled) return;
  drag = { x: Number(b.dataset.x), cx: e.clientX, cy: e.clientY };
});
addEventListener('pointermove', (e) => { if (drag) { drag.cx = e.clientX; drag.cy = e.clientY; threads(); } });
addEventListener('pointerup', (e) => {
  if (!drag) return;
  const { x } = drag; drag = null;
  const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('.pary [data-y]');
  if (b && !b.disabled) attempt(x, Number(b.dataset.y));
  render(); threads();
});
addEventListener('pointercancel', () => { drag = null; threads(); });

// ——— Rysowanie ———
let sweptAt = '';
function render() {
  if (!code) { html($('widok'), say('Zeskanuj kod z telewizora', 'Każda gra ma nowy kod. Skieruj na ekran aparat w telefonie.')); return; }
  const p = pub && self();
  $('ja').hidden = !p || editing;
  document.body.dataset.phase = p ? pub.phase : '';
  if (!p || editing) {
    if (pub && !p && pub.phase !== 'lobby') html($('widok'), say('Impreza już trwa', 'Zostaw tę stronę otwartą. Dosiądziesz się do następnej gry.'));
    else if (joining) html($('widok'), say('Pukam do drzwi…', 'Jeśli to trwa dłużej, sprawdź internet w telefonie.'));
    else if (pub && !p && pub.players.length >= 8) html($('widok'), say('Brak wolnych krzeseł', 'Przy stole siedzi już osiem osób.'));
    else if (!$('profil')) html($('widok'), form());
    return;
  }
  document.body.style.setProperty('--k', color(p.av));
  html($('ja'), `${guest(p.av)}<b>${esc(p.name)}</b><span>${pub.paused ? 'pauza' : pub.kind === 'race' ? `pole ${p.pos} z ${TRACK}` : pub.phase === 'lobby' ? '' : `${p.score} pkt`}</span><i class="czas" id="czas"></i>`);
  if (pub.phase === 'sweep' && pub.task.kind === 'pairs') {
    if (sweptAt !== at()) { sweptAt = at(); links = {}; }
    if (tried && pub.done[id].includes(tried.y)) { links[tried.x] = tried.y; tried = null; }
  }
  const view = screen(p);
  const had = $('widok')._html;
  html($('widok'), view);
  if (had !== view) {
    clean?.(); clean = null;
    const box = document.querySelector('.pulapka');
    const kinds = box ? pub.traps.filter((t) => t.to === id).map((t) => t.kind) : [];
    if (kinds.length) clean = spring(kinds, box, document.querySelector('.odpowiedzi'), document.querySelector('.rada'));
    if (shownAt !== at()) scrollTo(0, 0);
  }
  if (pub.phase === 'sweep') threads();
  if (shownAt !== at() + pub.paused) { shownAt = at() + pub.paused; timeBar(p); }
}
/** Pasek czasu: przeglądarka sama go zwija, liczymy tylko punkt startu. */
function timeBar(p) {
  const bar = $('czas');
  if (!bar) return;
  bar.getAnimations().forEach((a) => a.cancel());
  bar.hidden = pub.left == null || !pub.total || pub.paused;
  if (bar.hidden) return;
  const whole = pub.phase === 'answer' ? (pub.kind === 'race' ? TIMES.race : TIMES.answer) + (p.fory ? TIMES.foryBonus : 0) : pub.total;
  const left = Math.max(0, whole - (pub.total - pub.left));
  bar.animate([{ transform: `scaleX(${left / whole})` }, { transform: 'scaleX(0)' }], { duration: Math.max(1, left), fill: 'forwards' });
}

$('widok').addEventListener('submit', (e) => {
  e.preventDefault();
  me.name = $('imie').value.trim();
  if (!me.name) return;
  me.av = new FormData($('profil')).get('av');
  me.fory = $('fory').checked;
  save(ME, me);
  joining = !self();
  editing = false;
  join();
  keepAwake();
  render();
});
$('widok').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || b.disabled || !pub) return;
  const d = b.dataset;
  if (d.a === 'start' || d.a === 'again') act({ a: d.a });
  else if (d.a === 'zmien') { editing = true; $('widok')._html = ''; $('widok').replaceChildren(); render(); }
  else if (d.a === 'wyjdz') act({ a: 'leave' });
  else if (d.a === 'pass') move({ a: 'pass' });
  else if (d.vote) move({ a: 'vote', cat: d.vote });
  else if (d.kind) { kind = d.kind; render(); }
  else if (d.to) move({ a: 'trap', kind, to: d.to });
  else if (d.i) {
    if (b.parentElement.classList.contains('galareta')) {
      taps[d.i] = (taps[d.i] || 0) + 1;
      navigator.vibrate?.(15);
      b.style.setProperty('--stuk', taps[d.i]);
      if (taps[d.i] < 3) return;
    }
    mine = Number(d.i);
    move({ a: 'answer', i: mine });
  } else if (d.x) { held = Number(d.x); render(); }
  else if (d.y) { if (pub.task.kind === 'order') attempt(null, Number(d.y)); else if (held != null) attempt(held, Number(d.y)); }
});
addEventListener('hashchange', () => location.reload());
addEventListener('resize', threads);

async function start() {
  if (!code) { await requirePin('Mądrala przy stole'); render(); return; } // z kodem QR hasłem jest sam kod
  if (!me?.identity) { me = { ...me, identity: await makeIdentity() }; save(ME, me); }
  id = await idFromPub(me.identity.pub);
  const hello = () => { if (shared && self()) act({ a: 'hej' }); else room.send({ pub: me.identity.pub }); };
  room = new Room('phone', code.code, { onMessage, onStatus: (up) => { $('siec').hidden = up; if (up) room.send({ pub: me.identity.pub }); } });
  render();
  room.start();
  setInterval(() => { if (pending) act(pending); else if (joining) join(); else hello(); }, 2500);
  onReturn((ms) => { if (ms > 5000) room.reconnect(); else hello(); });
}
start();
