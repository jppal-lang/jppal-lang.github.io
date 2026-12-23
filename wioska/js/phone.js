// Telefon gracza: dołączanie, tajna karta (widoczna tylko przy przytrzymaniu), nocne wybory i głosy.
import { ROLES, deck } from './roles.js';
import { Room, parseCode, makeIdentity, sharedKey, idFromPub, seal, unseal, b64u, unb64u } from './net.js';
import { $, esc, html, load, save, keepAwake, onReturn } from './dom.js';
import { requirePin } from './gate.js';

const code = parseCode(location.hash);
// ?gracz=N: osobny profil w tej samej przeglądarce (dwie osoby na jednym telefonie albo testy)
const slot = /[?&]gracz=(\d{1,2})\b/.exec(location.search)?.[1] || '';
const ME = 'wioska.gracz.v1' + slot;

let me = load(ME); // { identity, name, room }
let id = '';
let room = null;
let shared = null;
let tvPub = '';
let pub = null;
let priv = null;
let wanted = false; // chcę być w grze: ponawiaj prośbę, aż TV potwierdzi
let pending = null; // ostatni wybór, dopóki TV go nie potwierdzi
let seenInfo = 0;

const mine = () => pub?.players.find((p) => p.id === id);
const nameOf = (x) => esc(pub.players.find((p) => p.id === x)?.name);

async function act(body) {
  if (!shared) return;
  room.send({ pub: me.identity.pub, c: b64u(await seal(shared, body)) });
}
function choose(a, target) {
  pending = { a, target, round: pub.round, phase: pub.phase };
  act(pending);
  render();
}
const confirmed = (p) => ({ pick: priv?.pick === p.target, vote: priv?.vote === p.target, ready: !!priv?.ready, pardon: pub.phase !== 'sentence' })[p.a];

async function onMessage(m) {
  if (m.t === 'pub') {
    if (m.k !== tvPub) { shared = await sharedKey(me.identity, m.k); tvPub = m.k; }
    const turned = pub && (pub.phase !== m.s.phase || pub.round !== m.s.round);
    pub = m.s;
    if (turned) { pending = null; if (navigator.vibrate) navigator.vibrate(pub.phase === 'night' ? [60, 80, 60] : 60); }
    if (pub.phase === 'lobby') { priv = null; seenInfo = 0; }
    if (mine()) wanted = false;
    else if (wanted && pub.phase === 'lobby') act({ a: 'join', name: me.name });
  } else if (m.t === 'priv' && m.to === id && shared) {
    try { priv = await unseal(shared, unb64u(m.c)); } catch { return; }
  } else return;
  if (pending && confirmed(pending)) pending = null;
  render();
}

// ——— Rysowanie ———
const buttons = (a, ids, current, extra = '') => `<div class="picks">${ids.map((x) => `<button class="btn" data-a="${a}" data-t="${x}" aria-pressed="${x === current}">${nameOf(x)}</button>`).join('')}${extra}</div>`;

function screen() {
  const p = mine();
  const picked = pending?.target ?? (pub.phase === 'vote' ? priv?.vote : priv?.pick);
  const ready = priv?.ready || pending?.a === 'ready';
  const away = !p.alive;
  switch (pub.phase) {
    case 'lobby': return ['<h1>Mieszkasz w wiosce</h1><p>Twój dom już stoi na telewizorze. Czekamy na resztę sąsiadów.</p>', '<button class="btn" data-a="leave">Zmień imię albo wyjdź</button>'];
    case 'roles': return ['<h1>Oto twoja karta</h1><p>Zasłoń telefon przed sąsiadami.</p>', ready ? '<p>Gotowe. Czekamy na pozostałych.</p>' : '<button class="btn main" data-a="ready">Wiem, kim jestem</button>'];
    case 'night':
      if (away) return ['<h1>Noc na dzwonnicy</h1><p>Widać stąd całą wieś, ale nikomu nic nie mów. Rano znowu głosujesz.</p>', ''];
      if (!priv?.ask) return ['<h1>Zapada noc…</h1>', ''];
      return [`<h1>Noc ${pub.round}</h1><p>${esc(priv.ask)}</p>`, buttons('pick', priv.targets, picked) + (picked ? '<p>Zapisane. Do końca nocy możesz zmienić wybór.</p>' : '')];
    case 'dawn': return [`<h1>${pub.dawn.victim === id ? 'W twoim domu zgasło światło' : 'Świta'}</h1><p>${away ? 'Idziesz na dzwonnicę. Nie zdradzaj swojej karty, ale głosuj dalej.' : 'Zajrzyj do swojej karty, może coś już wiesz.'}</p>`, ''];
    case 'day': return away ? ['<h1>Narada</h1><p>Słuchaj, ale milcz jak dzwon. Zaraz zagłosujesz.</p>', '']
      : ['<h1>Narada</h1><p>Rozmawiajcie. Zajrzyj też do swojej karty, może coś już wiesz.</p>', ready ? '<p>Czekamy, aż większość będzie gotowa.</p>' : '<button class="btn main" data-a="ready">Głosujmy</button>'];
    case 'vote': return [`<h1>Kto ma odejść?</h1><p>${away ? 'Dzwonnica ma jeden wspólny głos. Decyduje większość z was.' : 'Po głosowaniu wszyscy zobaczą, kto na kogo głosował.'}</p>`,
      buttons('vote', pub.players.filter((x) => x.alive && x.id !== id).map((x) => x.id), picked, `<button class="btn wide" data-a="vote" data-t="none" aria-pressed="${picked === 'none'}">Nikt</button>`)];
    case 'sentence': return [`<h1>${pub.tally.condemned ? (pub.tally.condemned === id ? 'Wioska wskazuje ciebie' : `Wioska wskazuje: ${nameOf(pub.tally.condemned)}`) : 'Nikt nie odchodzi'}</h1>`,
      priv?.canPardon ? '<p>Tylko ty możesz to zatrzymać. Wszyscy dowiedzą się, kim jesteś.</p><button class="btn main" data-a="pardon">Ułaskawiam</button>' : ''];
    case 'dusk': return [`<h1>${pub.dusk.pardonedBy ? 'Ułaskawienie!' : pub.dusk.who === id ? 'Odchodzisz na dzwonnicę' : 'Zmierzch'}</h1><p>${pub.dusk.who === id && !pub.dusk.pardonedBy ? 'Nie zdradzaj swojej karty, ale głosuj dalej.' : 'Patrz na telewizor.'}</p>`, ''];
    default: return [`<h1>${pub.winner === 'wioska' ? 'Wioska wygrywa' : 'Czort wygrywa'}</h1><p>Wszystkie karty są na telewizorze.</p>`, ''];
  }
}

function render() {
  if (!code) { html($('view'), '<h1>Zeskanuj kod z telewizora</h1><p>Każda gra ma nowy kod. Otwórz aparat w telefonie i skieruj go na ekran.</p>'); return; }
  const p = pub && mine();
  // Kolor całego ekranu widać z drugiej strony stołu: niebieski = dzień, czerwony = poza grą, ciemny = noc.
  document.body.className = !p || ['lobby', 'roles', 'end'].includes(pub.phase) ? '' : !p.alive ? 'dead' : pub.phase === 'night' ? '' : 'day';
  $('me').textContent = p?.name || 'Moja wioska';
  $('where').textContent = p && pub.paused ? 'pauza' : p && !p.alive ? 'na dzwonnicy' : '';
  $('card').hidden = !p || !priv || pub.phase === 'lobby';
  $('help').hidden = !p;
  if (!p) {
    html($('actions'), '');
    $('tale').hidden = true;
    if (pub && pub.phase !== 'lobby') html($('view'), '<h1>Gra już trwa</h1><p>Zostaw tę stronę otwartą. Dołączysz, gdy zacznie się następna.</p>');
    else if (wanted) html($('view'), '<h1>Pukam do wioski…</h1><p>Jeśli to trwa dłużej, sprawdź internet w telefonie.</p>');
    else html($('view'), `<form id="join"><h1>Zamieszkaj w wiosce</h1><label for="name">Twoje imię</label><input id="name" maxlength="14" autocomplete="given-name" required value="${esc(me.name || '')}"><button class="btn main">Dołącz</button></form>`);
    return;
  }
  const [view, actions] = screen();
  const said = pub.said?.length ? pub.said.slice(-3).map((c) => `<p><b>${nameOf(c.id)}</b>: ${esc(c.text)}</p>`).join('') : '';
  html($('view'), view);
  html($('tale'), (pub.say ? `<p>${esc(pub.say)}</p>` : '') + said);
  $('tale').hidden = !pub.say && !said;
  html($('actions'), actions);
  if (priv) {
    const r = ROLES[priv.role];
    const news = priv.info.length > seenInfo && pub.phase !== 'roles';
    $('card-hint').textContent = news ? 'Masz nową wiadomość. Przytrzymaj kartę' : 'Przytrzymaj, aby zobaczyć kartę';
    html($('front'), `<strong>${r.name}</strong><span class="side ${r.side === 'czarty' ? 'band' : ''}">${r.side === 'czarty' ? 'Czarcia banda' : 'Strona wioski'}</span>
      <p>${r.desc}</p>${priv.mates.map((m) => `<p><b>${esc(m.name)}</b>: ${m.role}</p>`).join('')}
      ${priv.info.length ? `<ul>${priv.info.map((i) => `<li>Noc ${i.round}. ${esc(i.text)}</li>`).reverse().join('')}</ul>` : ''}`);
  }
  const n = pub.players.length;
  if (n >= 5) html($('cast'), [...new Set(deck(n))].map((k) => `<dt class="${ROLES[k].side === 'czarty' ? 'band' : ''}">${ROLES[k].name}</dt><dd>${ROLES[k].desc}</dd>`).join(''));
}

// ——— Zdarzenia ———
$('view').addEventListener('submit', (e) => {
  e.preventDefault();
  me.name = $('name').value.trim();
  if (!me.name) return;
  save(ME, me);
  wanted = true;
  act({ a: 'join', name: me.name });
  keepAwake();
  render();
});
$('actions').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.a === 'leave') act({ a: 'leave' });
  else choose(b.dataset.a, b.dataset.t);
});
const card = $('card');
const show = (on) => {
  card.classList.toggle('open', on);
  if (!on && priv && seenInfo !== priv.info.length) { seenInfo = priv.info.length; render(); }
};
card.addEventListener('pointerdown', () => show(true));
for (const ev of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) card.addEventListener(ev, () => { if (card.classList.contains('open')) show(false); });
card.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); show(true); } });
card.addEventListener('keyup', () => show(false));
card.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('hashchange', () => location.reload());

async function start() {
  if (!code) { await requirePin(); render(); return; } // z kodem QR hasłem jest sam kod
  if (!me?.identity) me = { identity: await makeIdentity(), name: me?.name || '' };
  if (me.room !== code.code) me = { ...me, room: code.code };
  save(ME, me);
  id = await idFromPub(me.identity.pub);
  const hello = () => room.send({ pub: me.identity.pub });
  room = new Room('phone', code.code, { onMessage, onStatus: (up) => { $('offline').hidden = up; if (up) hello(); } });
  render();
  room.start();
  setInterval(() => { if (pending) act(pending); else hello(); }, 3000);
  onReturn((ms) => { if (ms > 5000) room.reconnect(); else hello(); });
}
start();
