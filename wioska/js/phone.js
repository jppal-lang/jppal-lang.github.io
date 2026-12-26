// Telefon gracza: dołączanie, tajna karta (widoczna tylko przy przytrzymaniu), nocne wybory i głosy.
import { ROLES, hasMasks, CHILD_FROM, NIGHT_ORDER, bandSize } from './roles.js';
import { openCards, portrait, scenery } from './cards.js';
import { seerShort } from './lines.js';
import { FAQ, FROM, SECRET, TIPS, asksSecret, chatPrompt, cleanAnswer, match } from './help.js';
import { askAi } from './narrator.js';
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
let aim = ''; // wskazana osoba, jeszcze przed potwierdzeniem
let accused = [];
let heard = false; // ktoś powiedział na głos „jestem Wiedźmakiem”: dopiero wtedy w Mocach dnia widać imiona
let doors = null; // osoby zaznaczane przez Klucznika nocą albo Rybaka o świcie, zanim wybór poleci na telewizor
let pending = null; // ostatni wybór, dopóki TV go nie potwierdzi
let seenInfo = 0;
let botTo = ''; // do którego bota piszę
let letters = []; // moje wiadomości do botów, których telewizor jeszcze nie pokazał: { a, n, to, text, round, phase }

const mine = () => pub?.players.find((p) => p.id === id);
const nameOf = (x) => esc(pub.players.find((p) => p.id === x)?.name);

async function act(body) {
  if (!shared) return;
  room.send({ pub: me.identity.pub, c: b64u(await seal(shared, body)) });
}
function pickDoor(x) {
  const dawn = pub.phase === 'dawn';
  const size = dawn ? 2 : priv.size;
  const on = doors || (pending?.a === 'pick' ? pending.target : priv.pick) || [];
  if (on.includes(x)) doors = on.filter((y) => y !== x);
  else if (on.length < size) doors = [...on, x];
  if (!dawn && doors?.length === size) choose('pick', doors);
  else render();
}
function choose(a, target) {
  pending = { a, target, round: pub.round, phase: pub.phase };
  act(pending);
  render();
}
const confirmed = (p) => ({ pick: String(priv?.pick) === String(p.target), vote: priv?.vote === p.target, ready: !!priv?.ready, slip: (priv?.slip || null) === p.target, shoot: pub.phase !== 'shot', call: !!priv?.called, clock: !!priv?.clocked, fish: !priv?.canFish, pardon: pub.phase !== 'sentence' })[p.a];

async function onMessage(m) {
  if (m.t === 'pub') {
    if (m.k !== tvPub) { shared = await sharedKey(me.identity, m.k); tvPub = m.k; }
    const turned = pub && (pub.phase !== m.s.phase || pub.round !== m.s.round);
    pub = m.s;
    if (turned) {
      pending = null;
      aim = '';
      heard = false;
      accused = [];
      doors = null;
      if (['night', 'vote'].includes(m.s.phase)) sheet(null); // pora wybierać, nie czytać
      if (navigator.vibrate) navigator.vibrate(pub.phase === 'night' ? [60, 80, 60] : 60); }
    if (pub.phase === 'lobby') { priv = null; seenInfo = 0; }
    if (mine()) wanted = false;
    else if (wanted && pub.phase === 'lobby') act({ a: 'join', name: me.name });
  } else if (m.t === 'priv' && m.to === id && shared) {
    try { priv = await unseal(shared, unb64u(m.c)); } catch { return; }
  } else return;
  letters = letters.filter((l) => l.round === pub.round && l.phase === pub.phase && !pub.chat?.some((c) => c.n === l.n));
  if (pending && confirmed(pending)) pending = null;
  render();
}

// ——— Rysowanie ———
const TALISMAN = '<svg class="talisman" viewBox="0 0 80 96" aria-hidden="true"><path d="M8 2Q40 30 72 2" fill="none" stroke="currentColor" stroke-width="3"/><g><circle cx="40" cy="56" r="30" fill="#c3ccd4" stroke="#4a555e" stroke-width="4"/><path d="M40 32v48M23 44l34 24M57 44 23 68" stroke="#8f2118" stroke-width="5" stroke-linecap="round"/><circle cx="40" cy="56" r="6" fill="#8f2118"/></g></svg>';
/** Tajna narada jest na każdym telefonie, żeby sam przycisk nikogo nie zdradzał. */
const plotting = () => pub?.phase === 'roles' && hasMasks(pub.players.length);
const news = () => priv.info.length + (!priv.boss && priv.masks.length ? 1 : 0);
const maskList = () => priv.masks.map((m) => `<p>${m.to === id ? 'Udawaj' : nameOf(m.to)}: <b>${ROLES[m.role].name}</b></p>`).join('');
const buttons = (a, ids, current, extra = '') => `<div class="picks huts">${ids.map((x) => `<button class="btn" data-a="${a}" data-t="${x}" aria-pressed="${x === current}">${nameOf(x)}</button>`).join('')}${extra}</div>`;

/** Kto siedzi na dzwonnicy, ma do końca gry czerwony rewers ze strażnicą i stan swojego głosu. W dzień też go widać, ale karta się nie otwiera. */
const inTower = () => !mine()?.alive && !['lobby', 'roles', 'end'].includes(pub.phase);
const towerNote = (p) => (p.spent ? '<b>Nie możesz już głosować</b><small>Twój jedyny głos już padł. Możesz dalej rozmawiać.</small>'
  : '<b>Uwaga! Masz tylko 1 głos do końca gry</b><small>Zachowaj go na ważne głosowanie.</small>');
/** W dzień kart nie da się otworzyć. */
const cardShut = () => !['roles', 'night', 'dawn', 'end'].includes(pub.phase);

function screen() {
  const p = mine();
  const picked = pending?.target ?? (pub.phase === 'vote' ? priv?.vote : priv?.pick);
  const ready = priv?.ready || pending?.a === 'ready';
  const away = !p.alive;
  switch (pub.phase) {
    case 'lobby': return ['<h1>Mieszkasz w wiosce</h1><p>Twój dom już stoi na telewizorze. Czekamy na resztę sąsiadów.</p>', '<button class="btn" data-a="leave">Zmień imię albo wyjdź</button>'];
    case 'roles': return ['<h1>Oto twój los</h1><p>Osłoń telefon dłonią jak płomień świecy. Niech zobaczą go tylko twoje oczy.' + (plotting() ? ' Potem zajrzyj do Tajnej narady. Robi to każdy, żeby nikt się nie zdradził.' : '') + '</p>', ready ? '<p>Gotowe. Czekamy na pozostałych.</p>' : '<button class="btn main" data-a="ready">Wiem, kim jestem</button>'];
    case 'night':
      if (away) return ['<h1>Noc na dzwonnicy</h1><p>Widać stąd całą wieś. Rano znowu możesz ze wszystkimi rozmawiać.</p>', ''];
      if (!priv?.ask) return ['<h1>Zapada noc…</h1>', ''];
      if (priv.size > 1) {
        const on = doors || picked || [];
        return [`<h1>Noc ${pub.round}</h1><p>${esc(priv.ask)}</p>`, `<div class="picks huts">${priv.targets.map((x) => `<button class="btn" data-door="${x}" aria-pressed="${on.includes(x)}">${nameOf(x)}</button>`).join('')}</div><p>${on.length < priv.size ? `Wskazano ${on.length} z ${priv.size}.` : 'Zapisane. Zamkną się jedne z tych drzwi. Żeby coś zmienić, najpierw odznacz.'}</p>`];
      }
      return [`<h1>Noc ${pub.round}</h1><p>${esc(priv.ask)}</p>`, buttons('pick', priv.targets, picked, priv.canWait ? `<button class="btn wide" data-a="pick" data-t="none" aria-pressed="${picked === 'none'}">Jeszcze nie dziś</button>` : '') + (picked ? '<p>Zapisane. Do końca nocy możesz zmienić wybór.</p>' : '')];
    case 'dawn': return [`<h1>${[pub.dawn.victim, pub.dawn.second].includes(id) ? 'W twoim domu zgasło światło' : 'Świta'}</h1><p>${away ? 'W dzień dalej rozmawiasz ze wszystkimi.' : 'Zajrzyj teraz do swojej karty. W dzień będzie zamknięta.'}</p>`,
      away || pub.winner ? '' : priv?.canFish && pending?.a !== 'fish' ? `<p>Kto działał tej nocy jako ostatni? Wskaż dwie osoby, a odpowiedź znajdziesz na swojej karcie.</p><div class="picks huts">${pub.players.filter((x) => x.alive && x.id !== id).map((x) => `<button class="btn" data-door="${x.id}" aria-pressed="${!!doors?.includes(x.id)}">${esc(x.name)}</button>`).join('')}${doors?.length === 2 ? '<button class="btn main wide" data-fish>Pytam o tę parę</button>' : ''}</div>` : ready ? '<p>Czekamy na pozostałych.</p>' : '<button class="btn main" data-a="ready">Przeczytane</button>'];
    case 'day': return away ? [`<h1>${pub.breath === id ? 'Ostatnie tchnienie' : 'Narada'}</h1><p>${pub.breath === id ? 'Możesz zagłosować jeszcze raz. ' : ''}Możesz rozmawiać i podpowiadać, komu chcesz.</p>`, '']
      : ['<h1>Narada</h1><p>Rozmawiajcie. Karty są zamknięte do nocy.</p>' + (pub.seer && (!pub.say || pub.say.includes(seerShort(pub.seer))) ? `<p>Wędrowny jasnowidz: ${seerShort(pub.seer)}</p>` : ''), ready ? '<p>Czekamy, aż większość będzie gotowa.</p>' : '<button class="btn main" data-a="ready">Głosujmy</button>'];
    case 'shot':
      if (!priv?.canShoot) return [`<h1>Srebrny bełt</h1><p>Wieś wynajmuje Wiedźmaka. Strzela ${nameOf(pub.hired)}.</p>`, ''];
      if (pending?.a === 'shoot') return ['<h1>Bełt w locie</h1>', ''];
      return ['<h1>Masz jeden strzał</h1><p>Wskaż, w kogo celujesz. Zobaczą to wszyscy, a potem idziesz na dzwonnicę.</p>',
        `<div class="picks huts">${pub.players.filter((x) => x.alive && x.id !== id).map((x) => `<button class="btn" data-aim="${x.id}" aria-pressed="${x.id === aim}">${esc(x.name)}</button>`).join('')}${aim ? `<button class="btn main wide" data-shoot>Strzelam: ${nameOf(aim)}</button>` : ''}</div>`];
    case 'vote':
      if (away && p.spent) return ['<h1>Głosowanie</h1><p>Możesz jeszcze przekonywać innych.</p>', ''];
      return [`<h1>Kto ma odejść?</h1><p>${away ? 'To twój jedyny głos do końca gry. Możesz go oddać teraz albo zachować.' : 'Po głosowaniu wszyscy zobaczą, kto na kogo głosował.'}</p>`,
      buttons('vote', pub.players.filter((x) => x.alive && x.id !== id).map((x) => x.id), picked, `<button class="btn wide" data-a="vote" data-t="none" aria-pressed="${picked === 'none'}">${away ? 'Zachowuję głos' : 'Nikt'}</button>`)];
    case 'sentence': return [`<h1>${pub.tally.condemned ? (pub.tally.condemned === id ? 'Wioska wskazuje ciebie' : `Wioska wskazuje: ${nameOf(pub.tally.condemned)}`) : 'Nikt nie odchodzi'}</h1>`,
      priv?.canPardon ? '<p>Tylko ty możesz to zatrzymać. Wszyscy dowiedzą się, kim jesteś.</p><button class="btn main" data-a="pardon">Ułaskawiam</button>' : ''];
    case 'dusk': return [`<h1>${pub.dusk.pardonedBy ? 'Ułaskawienie!' : pub.dusk.who === id ? 'Odchodzisz na dzwonnicę' : pub.dusk.child ? 'Cała banda wskazana!' : 'Zmierzch'}</h1><p>${pub.dusk.who === id && !pub.dusk.pardonedBy ? 'W dzień dalej rozmawiasz ze wszystkimi.' : 'Patrz na telewizor.'}</p>`, ''];
    default: {
      const won = (ROLES[p.role].side === 'czarty') === (pub.winner !== 'wioska');
      return [`<div class="fate">${portrait(p.role)}<b>${won ? 'Wygrywasz!' : 'Tym razem przegrana'}</b></div><h1>${pub.winner === 'wioska' ? 'Wioska wygrywa' : 'Czort wygrywa'}</h1><p>Wszystkie karty są na telewizorze.</p>`, ''];
    }
  }
}

function render() {
  if (!code) { html($('view'), '<h1>Zeskanuj kod z telewizora</h1><p>Każda gra ma nowy kod. Otwórz aparat w telefonie i skieruj go na ekran.</p>'); return; }
  const p = pub && mine();
  // Kolor całego ekranu widać z drugiej strony stołu: niebieski = dzień, czerwony = poza grą, ciemny = noc.
  document.body.className = !p || ['lobby', 'roles', 'end'].includes(pub.phase) ? '' : !p.alive ? 'dead' : pub.phase === 'night' ? '' : 'day';
  $('me').textContent = p?.name || 'Moja wioska';
  $('where').textContent = p && pub.paused ? 'pauza' : p && !p.alive ? 'na dzwonnicy' : '';
  $('card').hidden = !p || !priv || pub.phase === 'lobby' || (cardShut() && !inTower());
  if ($('card').hidden || cardShut()) $('card').classList.remove('open');
  $('tools').hidden = !p;
  $('plot-open').hidden = !p || !priv || !plotting();
  if ($('plot-open').hidden) $('plot').hidden = true;
  $('powers-open').hidden = !p?.alive || !priv || pub.phase !== 'day';
  if ($('powers-open').hidden) $('powers').hidden = true;
  $('bots-open').hidden = !p || !priv || pub.phase !== 'day' || !pub.players.some((x) => x.bot);
  if ($('bots-open').hidden) $('bots').hidden = true;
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
  const place = !p.alive && !['roles', 'lobby', 'end'].includes(pub.phase) && pub.breath === id ? 'tchnienie' : null;
  html($('view'), (place ? `<img class="place" src="${scenery(place)}" alt="">` : '') + view);
  html($('tale'), (pub.say ? `<p>${esc(pub.say)}</p>` : '') + said);
  $('tale').hidden = !pub.say && !said;
  html($('actions'), actions);
  if (priv) {
    const r = ROLES[priv.role];
    const fresh = news() > seenInfo && pub.phase !== 'roles';
    card.classList.toggle('tower', inTower());
    card.classList.toggle('spent', inTower() && !!p.spent);
    html($('card-note'), inTower() ? towerNote(p) : '');
    card.setAttribute('aria-label', `${inTower() ? $('card-note').textContent + ' ' : ''}${cardShut() ? 'Karta jest zamknięta do nocy.' : 'Twoja karta. Przytrzymaj, aby zobaczyć.'}`);
    $('card-hint').textContent = cardShut() ? 'Karta jest zamknięta do nocy' : fresh ? 'Masz nową wiadomość. Przytrzymaj kartę' : 'Przytrzymaj, aby zobaczyć kartę';
    const trembled = pub.phase === 'dawn' && priv.info.some((i) => i.talisman && i.round === pub.round);
    card.classList.toggle('fresh', fresh);
    html($('front'), `${portrait(priv.role)}<span class="foil"></span><span class="about">${trembled ? TALISMAN : ''}<strong>${r.name}</strong><span class="side">${r.side === 'czarty' ? 'Czarcia banda' : 'Strona wioski'}</span>
      <p class="power">${r.power}</p><p>${r.desc}</p>${priv.mates.map((m) => `<p><b>${esc(m.name)}</b>: ${m.role}</p>`).join('')}${maskList()}
      ${priv.info.length ? `<ul>${priv.info.map((i) => `<li>${i.day ? 'Dzień' : 'Noc'} ${i.round}. ${esc(i.text)}</li>`).reverse().join('')}</ul>` : ''}</span>`);
    if (plotting()) renderPlot();
    if (pub.phase === 'day') { renderPowers(); renderBots(); }
  }
}

// ——— Ściąga i czat z Guślarzem ———
const AI_LIMIT = 12; // pytań do AI z jednego telefonu na grę; gotowe odpowiedzi są bez limitu
const talk = [{ who: 'b', text: 'Pytaj śmiało o zasady albo o swoją kartę. Nikt inny tego nie widzi. Cudzych kart nie zdradzam.' }];

function sheet(name) {
  if (name !== 'powers') { heard = false; aim = ''; }
  for (const s of ['guide', 'chat', 'plot', 'powers', 'bots']) $(s).hidden = s !== name;
  if (name === 'chat') renderTalk();
  if (name === 'bots') $('bots-log').scrollTop = $('bots-log').scrollHeight;
}
function renderGuide() {
  const group = (side, title, kind) => `<h3>${title}</h3>${Object.entries(ROLES).filter(([, r]) => r.side === side && r.kind === kind).map(([k, r]) => `<article><button class="mini ${side === 'czarty' ? 'band' : ''}" data-card="${k}" aria-label="Karta: ${r.name}">${portrait(k)}</button><h4 class="${side === 'czarty' ? 'band' : ''}">${r.name}</h4>${FROM[k] ? `<small>gra od ${FROM[k]} osób</small>` : ''}<p class="power">${r.power}</p><p>${r.desc}</p><p class="tip">${TIPS[k]}</p></article>`).join('')}`;
  html($('guide-body'), `<h3>Jak się gra</h3><ol><li>Nocą każdy wybiera coś na telefonie.</li><li>Rano Guślarz mówi, w czyim domu zgasło światło.</li><li>W dzień rozmawiacie i głosujecie, kto ma odejść.</li><li>Kto odpadł, dalej rozmawia, ale ma już tylko jeden głos do końca gry.</li><li>W dzień karty są zamknięte. Czytaj swoją w nocy i o świcie.</li></ol>
    <p>W wiosce mogą się pojawić 29 postaci. Co grę Guślarz losuje inny skład, zawsze z Czortem i Jasnowidzką.</p>
    ${group('wioska', 'Strona wioski')}${group('wioska', 'Pechowcy, też po stronie wioski', 'pechowiec')}${group('czarty', 'Czarcia banda')}
    <h3>Kolejność nocy</h3><p>Wszyscy wybierają jednocześnie, a skutki liczą się po kolei:</p><ol>${NIGHT_ORDER.map(([, t]) => `<li>${t}</li>`).join('')}</ol>
    <h3>Wynajęcie Wiedźmaka</h3><p>Kto powie na głos, że jest Wiedźmakiem, tego wieś może wynająć. Zaznaczacie to w „Mocach dnia”. Gdy zrobi to połowa prawdziwych graczy z wioski, narada się kończy, a ta osoba ma jeden strzał srebrnym bełtem i potem idzie na dzwonnicę. Bełt prawdziwego Wiedźmaka zabija Czorta. Kłamca zawsze chybia, a Guślarz nie mówi dlaczego.</p>
    <h3>Wianek Dziewicy</h3><p>Pierwszy w całej grze głos na Dziewicę uruchamia jej wianek. Jeśli oddał go zwykły mieszkaniec wioski, od razu idzie na dzwonnicę, a dzień kończy się bez wyroku. Wszyscy wiedzą wtedy, kto jest Dziewicą. Jeśli to ktoś z bandy albo pechowiec, głosowanie liczy się normalnie, a dowiaduje się o tym tylko Dziewica. Głosy z dzwonnicy wianka nie ruszają.</p>
    <h3>Czarnonoc</h3><p>W grze od 10 osób Guślarz może raz wezwać Czarnonoc, najwcześniej trzeciej nocy. Razem z ofiarą Czorta odpada wtedy ktoś, kto z racji zawodu kręci się po nocy, na przykład Gajowy albo Posłaniec. Guślarz opowiada, co się stało, więc wszyscy poznają kartę tej drugiej osoby. Banda nią nie steruje i wcześniej o niej nie wie. Strażak, Kowal ani Wiedźmak przed nią nie chronią.</p>
    <h3>Ostatnie tchnienie</h3><p>Gdy banda wyraźnie prowadzi, Guślarz może rano oddać głos jednej osobie z dzwonnicy, najwyżej trzy razy w grze i za każdym razem komu innemu. Dostaje go ktoś, czyj głos był chybiony, czyli padł na osobę, której wioska tego dnia nie skazała. Jeśli takich osób jest więcej, decyduje los.</p>
    <h3>Wędrowny jasnowidz</h3><p>Raz w grze, od drugiego dnia, Guślarz może przyprowadzić gościa. Zwykle robi to, gdy wioska przegrywa. Jasnowidz nie podaje imion. Mówi, które dwie lub trzy dobre karty wciąż są w grze i co potrafią. Jeśli którąś z nich Bimbrownik poczęstował tej nocy, mówi tylko, jaką kartę zatruto. Może też zdradzić, że jest wśród was Wioskowy głupek. Zawsze mówi prawdę.</p>
    <h3>Najczęstsze pytania</h3>${FAQ.map((f) => `<details><summary>${f.q}</summary><p>${f.a}</p></details>`).join('')}`);
}
$('guide').addEventListener('click', (e) => { const b = e.target.closest('[data-card]'); if (b) openCards(b.dataset.card); });
function renderPlot() {
  const band = ROLES[priv.role].side === 'czarty';
  if (!band) {
    html($('plot-body'), '<h3>Dziś nic nie knujesz</h3><p>Popatrz tu jeszcze chwilę dla niepoznaki. Pamiętaj, że Czort ma trzy maski: to postacie, których dziś w wiosce nie ma, a ktoś z bandy może się za nie podawać.</p>');
  } else if (!priv.boss) {
    html($('plot-body'), priv.masks.length ? `<h3>Twoja maska</h3>${priv.masks.map((m) => `<article><h4>${ROLES[m.role].name}</h4><p class="power">${ROLES[m.role].power}</p><p>${ROLES[m.role].desc}</p></article>`).join('')}<p class="tip">Tej postaci na pewno nie ma dziś w grze, więc nikt ci nie zaprzeczy. Maskę znajdziesz też na swojej karcie.</p>`
      : `<h3>${priv.settled ? 'Dziś bez maski' : 'Czort wybiera maski'}</h3><p>${priv.settled ? 'Czort rozdał maski komu innemu. Musisz wymyślić coś po swojemu.' : 'Zajrzyj tu za chwilę. Jeśli dostaniesz maskę, zobaczysz ją też na swojej karcie.'}</p>`);
  } else {
    const wearers = [{ id, name: 'Ty' }, ...priv.mates];
    html($('plot-body'), `<h3>Trzy maski</h3><p>Tych postaci na pewno nie ma dziś w grze. Wybierz, kto za kogo będzie się podawać. Pomocnicy zobaczą swoje maski, gdy naciśniesz „Wiem, kim jestem”.</p>
      ${priv.masks.map((m) => `<article><h4>${ROLES[m.role].name}</h4><p class="power">${ROLES[m.role].power}</p><p>${ROLES[m.role].desc}</p><div class="picks">${wearers.map((w) => `<button class="btn" data-mask="${m.i}" data-to="${w.id}" aria-pressed="${w.id === m.to}"${priv.ready ? ' disabled' : ''}>${esc(w.name)}</button>`).join('')}</div></article>`).join('')}`);
  }
}
/** Jak Tajna narada: przycisk ma każdy, żeby nikt nie zdradzał się samym telefonem. */
function renderPowers() {
  const band = ROLES[priv.role].side === 'czarty';
  const n = bandSize(pub.players.length);
  const pick = (attr, list, on) => list.map((x) => `<button class="btn" ${attr}="${x.id}" aria-pressed="${on(x.id)}">${esc(x.name)}</button>`).join('');
  const parts = [];
  if (priv.canCall && pending?.a !== 'call') parts.push(`<h3>Dziecko wskazuje bandę</h3><p>${band ? 'To wskazanie na niby i zawsze się nie zgadza, ale wioska pomyśli, że to ty jesteś Dzieckiem niespodzianką.' : 'Jeśli zgadzają się wszystkie imiona, wioska od razu wygrywa.'} Wskaż tyle osób: ${n}. Liczą się też te z dzwonnicy. Zobaczą to wszyscy, a okazja jest tylko jedna.</p>
      <div class="picks">${pick('data-accuse', pub.players.filter((x) => x.id !== id), (x) => accused.includes(x))}${accused.length === n ? `<button class="btn main wide" data-call>To jest cała banda</button>` : `<p class="wide">Wybrano ${accused.length} z ${n}</p>`}</div>`);
  if (priv.clocked || pending?.a === 'clock') parts.push('<h3>Sprężyna cofnięta</h3><p>Zobaczymy, czy noc nadejdzie.</p>');
  else if (priv.canClock) parts.push('<h3>Zegar na dzwonnicy</h3><p>Najbliższa noc nie nadejdzie: nikt nie użyje mocy, także dobrzy. Możesz to zrobić raz w grze. Guślarz ogłosi rano, że nocy nie było, ale nie powie, kto ją zabrał.</p><button class="btn main" data-clock>Cofam sprężynę</button>');
  if (!parts.length) parts.push(`<h3>Teraz nie masz tu mocy</h3><p>Raz w grze Zegarmistrz może tu zabrać noc${pub.players.length >= CHILD_FROM ? ', a Dziecko niespodzianka wskazać całą bandę' : ''}. Ktoś może to też robić na niby.</p>`);
  const people = pub.players.filter((x) => x.alive && !x.bot && x.id !== id);
  const marked = pending?.a === 'slip' ? pending.target : priv.slip;
  if (marked) parts.push(`<h3>Wynajęcie Wiedźmaka</h3><p>Wskazujesz: ${nameOf(marked)}. Potrzeba osób: ${pub.slipsNeeded}. Wszyscy widzą, kto zaznaczył.</p><button class="btn" data-unslip>Cofam</button>`);
  else if (people.length && !heard) parts.push('<h3>Wynajęcie Wiedźmaka</h3><p>To dla sytuacji, gdy ktoś przy stole sam powie na głos: „jestem Wiedźmakiem”. Jeśli nikt tak nie powiedział, nic tu nie rób.</p><button class="btn" data-heard>Ktoś tak powiedział</button>');
  else if (people.length) parts.push(`<h3>Kto powiedział „jestem Wiedźmakiem”?</h3><p>To zwykła lista graczy, a nie podpowiedź. Gra nie wie, kto co powiedział. Gdy tę samą osobę wskaże ${pub.slipsNeeded} graczy, wieś ją wynajmuje: narada się kończy, osoba ma jeden strzał, a potem idzie na dzwonnicę. Wszyscy widzą, kto wskazał.</p>
      <div class="picks">${pick('data-aim', people, (x) => x === aim)}${aim ? `<button class="btn main wide" data-slip>Potwierdzam: ${nameOf(aim)}</button>` : ''}<button class="btn wide" data-unheard>Jednak nikt</button></div>`);
  html($('powers-body'), parts.join(''));
}
/** Rozmowa z botami jest jawna: te same słowa widać na telewizorze i na każdym telefonie. */
function renderBots() {
  const bots = pub.players.filter((x) => x.bot);
  if (!bots.some((x) => x.id === botTo)) botTo = (bots.find((x) => x.alive) || bots[0])?.id || '';
  const rows = [...(pub.chat || []), ...letters.map((l) => ({ by: id, to: l.to, q: l.text, a: null }))];
  const log = $('bots-log');
  const before = log._html;
  html(log, '<p class="hint">Pytania i odpowiedzi widzą wszyscy. Boty z bandy kłamią, a reszta czasem coś przemilczy.</p>' + rows.map((c) => `<p class="${c.by === id ? 'mine' : 'them'}"><b>${nameOf(c.by)} ▸ ${nameOf(c.to)}</b>${esc(c.q)}</p><p class="them"><b>${nameOf(c.to)}</b>${c.a ? esc(c.a) : 'Zastanawia się…'}</p>`).join(''));
  if (log._html !== before) log.scrollTop = log.scrollHeight;
  html($('bots-pick'), bots.map((x) => `<button class="btn" type="button" data-bot="${x.id}" aria-pressed="${x.id === botTo}">${esc(x.name.replace(/^Bot /, ''))}${x.alive ? '' : ' (dzwonnica)'}</button>`).join(''));
  const left = Math.max(0, priv.sayLeft - letters.length);
  $('bots-left').textContent = pub.paused ? 'Gra stoi, więc boty milczą.' : left ? `Możesz dziś napisać jeszcze: ${left}` : 'Na dziś koniec pytań. Jutro znowu możesz pisać.';
  $('say').querySelector('.main').disabled = !left || pub.paused;
}
$('say').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('saying').value.trim();
  if (!text || !botTo || $('say').querySelector('.main').disabled) return;
  $('saying').value = '';
  const letter = { a: 'say', n: Math.random().toString(36).slice(2, 12), to: botTo, text, round: pub.round, phase: pub.phase };
  letters.push(letter);
  act(letter);
  render();
});
function renderTalk() {
  const fresh = FAQ.filter((f) => !talk.some((x) => x.text === f.q)).slice(0, 3);
  html($('log'), talk.map((x) => `<p class="${x.who === 'b' ? 'them' : 'mine'}">${esc(x.text)}</p>`).join('')
    + `<div class="chips">${fresh.map((f) => `<button class="btn" type="button">${f.q}</button>`).join('')}</div>`);
  $('log').scrollTop = $('log').scrollHeight;
}
async function ask(question) {
  talk.push({ who: 'g', text: question });
  const hits = match(question);
  const reply = { who: 'b', text: 'Guślarz drapie się po brodzie…' };
  talk.push(reply);
  renderTalk();
  const key = 'wioska.pytania.v1' + slot;
  const used = load(key)?.room === code.code ? load(key).n : 0;
  const spare = hits[0]?.f.a || 'Tego nie wiem na pewno. Zajrzyj do ściągi albo zapytaj innymi słowami, na przykład o remis, dzwonnicę czy plotki.';
  if (hits[0]?.n === 9) reply.text = hits[0].f.a; // pytanie z listy: gotowa odpowiedź, bez AI
  else if (asksSecret(question)) reply.text = SECRET;
  else if (used >= AI_LIMIT) reply.text = spare;
  else {
    save(key, { room: code.code, n: used + 1 });
    try { reply.text = cleanAnswer(await askAi(chatPrompt(question, pub, priv, mine()?.alive))) || spare; } catch { reply.text = spare; }
  }
  renderTalk();
}
document.body.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.open) sheet(b.dataset.open);
  else if (b.dataset.bot) { botTo = b.dataset.bot; renderBots(); }
  else if ('heard' in b.dataset || 'unheard' in b.dataset) { heard = 'heard' in b.dataset; aim = ''; renderPowers(); }
  else if (b.dataset.mask) act({ a: 'mask', i: Number(b.dataset.mask), to: b.dataset.to, round: pub.round, phase: pub.phase });
  else if (b.dataset.aim) { aim = b.dataset.aim; render(); }
  else if ('slip' in b.dataset) { choose('slip', aim); aim = ''; sheet(null); }
  else if ('shoot' in b.dataset) choose('shoot', aim);
  else if ('unslip' in b.dataset) { choose('slip', null); sheet(null); }
  else if (b.dataset.accuse) {
    const x = b.dataset.accuse;
    if (accused.includes(x)) accused = accused.filter((y) => y !== x);
    else if (accused.length < bandSize(pub.players.length)) accused.push(x);
    renderPowers();
  } else if ('clock' in b.dataset) { choose('clock'); sheet(null); }
  else if ('call' in b.dataset) { choose('call', accused); sheet(null); }
  else if ('close' in b.dataset) sheet(null);
  else if (b.closest('.chips')) ask(b.textContent);
});
$('ask').addEventListener('submit', (e) => {
  e.preventDefault();
  const q = $('question').value.trim();
  $('question').value = '';
  if (q) ask(q);
});
renderGuide();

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
  else if (b.dataset.door) pickDoor(b.dataset.door);
  else if ('fish' in b.dataset) choose('fish', doors);
  else choose(b.dataset.a, b.dataset.t);
});
const card = $('card');
/** Cały opis ma się zmieścić na ekranie: palec trzyma kartę, więc dłuższy tekst zmniejszamy, a resztę przewija ruch palca. */
function fitCard() {
  const about = card.querySelector('.about');
  if (!about) return;
  for (let size = 1.08; size >= 0.8; size -= 0.07) {
    about.style.fontSize = `${size}rem`;
    if (about.scrollHeight <= innerHeight * 0.72) break;
  }
}
let grip = null;
function tilt(e) {
  const about = card.querySelector('.about');
  if (!grip || !about) return;
  card.style.setProperty('--tx', (e.clientX / innerWidth * 2 - 1).toFixed(2));
  card.style.setProperty('--ty', (e.clientY / innerHeight * 2 - 1).toFixed(2));
  about.scrollTop = grip.top + grip.y - e.clientY;
}
const show = (on, e) => {
  if (on && cardShut()) return;
  card.classList.toggle('open', on);
  grip = on && e?.clientY ? { y: e.clientY, top: 0 } : null;
  if (on) { fitCard(); navigator.vibrate?.(15); }
  if (!on && priv && pub.phase !== 'roles' && seenInfo !== news()) { seenInfo = news(); render(); }
};
card.addEventListener('pointerdown', (e) => show(true, e));
card.addEventListener('pointermove', tilt);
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
  setInterval(() => { letters.forEach(act); if (pending) act(pending); else hello(); }, 3000);
  onReturn((ms) => { if (ms > 5000) room.reconnect(); else hello(); });
}
start();
