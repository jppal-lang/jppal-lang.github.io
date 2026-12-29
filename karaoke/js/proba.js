// Próbka: jeden pojedynek na scenie. Bez telefonów i bez turnieju.
import { SONGS } from './piosenki.js';
import { Video } from './youtube.js';
import { Mic, Music, inputs } from './mikrofon.js';
import { Judge, toNotes, align, melody, fit } from './ocena.js';
import { measure } from './opoznienie.js';
import { Lane, getPath, keepPath, dropPath, slide, replacePath } from './sciezka.js';
import { getFile, keepFile, getLines, keepLines, decode, parseUltra, findLines, pickLines, slideLines, Words } from './tekst.js';
import { Stage, sound } from './scena.js';
import { $, esc, html, load as read, save, keepAwake } from '../../wioska/js/dom.js';
import { requirePin } from '../../wioska/js/gate.js';

const song = SONGS.find((x) => x.title === 'Czy ten pan i pani');
const COLORS = ['255,98,72', '84,196,255'];
const mic = new Mic();
const music = new Music();
const stage = new Stage($('tlo'), $('iskry'), COLORS);
const lane = new Lane($('sciezka'), COLORS, {
  onHit: (side, x, y, streak) => { const r = $('sciezka').getBoundingClientRect(); stage.spark(r.left + x, r.top + y, COLORS[side], streak > 4 ? 3 : 1); },
  onNote: (side, streak) => shout(side, streak),
});
// Opóźnienia w sekundach względem zegara filmu, mierzone na starcie: karta = kiedy gra słyszy podkład, petla = kiedy mikrofon słyszy głośniki.
const lag = { karta: 0.05, petla: 0.12 };
const WINDOW = 0.12; // rozpoznany dźwięk podkładu to środek okna, które właśnie minęło, plus czas odczytu (zmierzone w testach)
const MIC = 0.04; // tyle z pętli to sam mikrofon, reszta to droga do głośników
const SLOW = 2; // tempo przesłuchania
const musicLag = () => (music.room ? lag.petla : lag.karta);
const heardNow = () => video.time() - Math.max(0, lag.petla - MIC); // co w tej chwili słychać w pokoju
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

let film = 0;
let phase = 'start'; // start, gotowe, nauka, spiew, wynik
let turn = 0; // przy jednym mikrofonie: kto teraz śpiewa
let judge = null;
let path = null;
let totals = [null, null];
let heard = [];
let begun = 0;
let last = 0;
let dead = 0;
const words = new Words($('slowa'));
let file = null; // dokładne nuty i słowa z pliku UltraStar
let found = []; // słowa znalezione w LRCLIB
let lyric = null; // { linie, pewne } dla tego filmu
let chords = [];
let tried = 0;
let upTo = 0; // do tej sekundy nuty są gotowe, dalej powstają na żywo
let total = 0;
let filmReady = null; // obietnica wyboru filmu
let busy = Promise.resolve();
let tuned = false; // czy znamy drogę dźwięku od głośników do mikrofonu
let voiced = []; // śpiew do samoczynnego dosuwania nut
const names = ['Pierwsza osoba', 'Druga osoba'];
const together = () => mic.split;
const singing = (i) => together() || turn === i;

const video = new Video($('film'), {
  onDead: () => {
    if (phase === 'start') { save('karaoke.film.v1', null); filmReady = choose(); return; }
    if (++dead >= song.ids.length) { phase = 'gotowe'; buttons(); $('dalej').disabled = true; say('YouTube nie pozwala tu odtworzyć żadnego z filmów z tą piosenką.'); return; }
    swap('Tego filmu YouTube nie pozwala tu odtworzyć, biorę następny.');
  },
  onEnd: () => { if (phase === 'spiew') finish(); else if (phase === 'nauka') learned(); },
});
/** Film leży nad stroną i dopasowuje się do miejsca na danym ekranie. Przenoszenie go w dokumencie wczytywałoby go od nowa. */
function place() {
  const r = $(phase === 'start' ? 'film-start' : 'film-scena').getBoundingClientRect();
  const key = [r.left, r.top, r.width, r.height].map(Math.round).join('px ') + 'px';
  const el = $('film');
  el.style.visibility = $('oglosz').hidden && !document.querySelector('.gate') ? '' : 'hidden';
  if (el.dataset.gdzie === key) return;
  el.dataset.gdzie = key;
  Object.assign(el.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
}

/** Słowa mają czas z płyty, więc szukamy filmu, który trwa tyle samo co płyta. Wybór zostaje w przeglądarce. */
async function choose() { // true, gdy film czeka gotowy
  const kino = (text) => { $('film-stan').textContent = text; };
  await search;
  const kept = read('karaoke.film.v1')?.[song.title];
  if (song.ids.includes(kept?.id)) { film = song.ids.indexOf(kept.id); total = kept.total; } else {
    kino('Szukam filmu, który pasuje do słów.');
    const family = song.artist.split(' ').at(-1).toLowerCase();
    let best = null;
    try {
      for (const id of song.ids) {
        const got = await video.probe(id);
        if (got === 'cisza') { best ||= { id, bad: 99, total: 0 }; break; } // telefon nie puszcza filmu bez dotknięcia: bierzemy pierwszy bez sprawdzania
        if (!got) continue;
        const name = got.name.toLowerCase();
        const off = found.length ? Math.min(...found.map((x) => Math.abs(x.dlugosc - got.total))) : 0;
        const bad = off + (name.includes('karaoke') ? 60 : name.trim() && !name.includes(family) ? 30 : 0);
        if (!best || bad < best.bad) best = { id, bad, total: got.total };
        if (bad < 1.6) break;
      }
    } catch { kino('Nie mogę połączyć się z YouTube. Sprawdź internet i odśwież stronę.'); return false; }
    if (!best) { kino('YouTube nie pozwala tu odtworzyć żadnego z filmów z tą piosenką.'); return false; }
    film = song.ids.indexOf(best.id); total = best.total;
    if (total) save('karaoke.film.v1', { ...read('karaoke.film.v1'), [song.title]: { id: best.id, total } });
  }
  try { await video.open(song.ids[film]); } catch { kino('Nie mogę połączyć się z YouTube. Sprawdź internet i odśwież stronę.'); return false; }
  path = getPath(song.ids[film]);
  lyric = getLines(song.ids[film]);
  pickWords();
  kino(path ? 'Film, nuty i słowa gotowe.' : 'Film gotowy. Za pierwszym razem gra go najpierw przesłucha.');
  return true;
}

// ——— Mikrofon i dźwięk karty ———
const NO_MIC = 'Nie mam dostępu do mikrofonu. Zezwól na niego w ustawieniach strony i naciśnij Start jeszcze raz.';
async function openMic(id) {
  try { await mic.open(id); } catch { return false; }
  const list = await inputs();
  // odbiornik RØDE ma pierwszeństwo przed mikrofonem laptopa
  const rode = list.find((d) => OUTER.test(d.label));
  if (!id && rode && !OUTER.test(mic.label)) { try { await mic.open(rode.deviceId); } catch { await mic.open(); } }
  mic.trusted = OUTER.test(mic.label);
  const now = mic.track.getSettings().deviceId;
  $('wejscie').innerHTML = list.map((d) => `<option value="${esc(d.deviceId)}" ${d.deviceId === now ? 'selected' : ''}>${esc(d.label || 'Mikrofon')}</option>`).join('');
  $('mik-panel').hidden = false;
  return true;
}
const OUTER = /r[øo]de|wireless/i;
$('wejscie').onchange = async (e) => { if (await openMic(e.target.value)) tune(); };

/** Kolejne kroki po naciśnięciu Start: zgoda na dźwięk karty, zgoda na mikrofon, pomiar opóźnienia, film. */
const mark = (id, state, text) => { const el = $(id); el.dataset.stan = state; if (text) el.querySelector('span').textContent = text; };
async function setup() {
  $('blad').textContent = '';
  $('kroki').hidden = false;
  if (Music.possible && !music.live) {
    mark('k-muz', 'teraz', 'Potwierdź „Udostępnij” w okienku przeglądarki');
    try { await music.open(); mark('k-muz', 'jest', 'Słyszę piosenkę prosto z karty'); } catch { mark('k-muz', 'zamiast', 'Bez dźwięku karty: piosenki posłucham przez mikrofon'); }
  } else if (!music.live) mark('k-muz', 'zamiast', 'Piosenki posłucham przez mikrofon, więc zróbcie głośniej');
  if (!mic.live) {
    mark('k-mik', 'teraz', 'Zezwól na mikrofon');
    if (!await openMic()) { mark('k-mik', 'zle', 'Brak zgody na mikrofon'); $('blad').textContent = NO_MIC; return false; }
  }
  mark('k-mik', 'jest', mic.label ? `Mikrofon: ${mic.label}` : 'Mikrofon działa');
  if (!music.live) music.fromMic(mic);
  mark('k-lag', 'teraz', 'Mierzę opóźnienie dźwięku, przez trzy sekundy cicho');
  mark('k-lag', 'jest', await tune());
  mark('k-film', 'teraz', 'Czekam na film');
  if (!await filmReady) { mark('k-film', 'zle', $('film-stan').textContent); filmReady = choose(); return false; }
  mark('k-film', 'jest', 'Film gotowy');
  return true;
}
for (const i of [0, 1]) $('imie' + i).value = read('karaoke.imiona.v1')?.[i] || '';

// ——— Nuty i słowa ———
const plikStan = (text, ok) => { $('plik-stan').textContent = text; $('k-plik').classList.toggle('jest', ok); };
function describe() {
  if (file) plikStan(`Mam dokładne nuty ze słowami (${file.nuty.length} nut).`, true);
  else plikStan(found.length ? 'Słowa znalezione. Nuty ułożę ze słuchu, a z pliku UltraStar będą dokładne.' : 'Nie znalazłem słów. Plik UltraStar da i słowa, i dokładne nuty.', !!found.length);
}
async function readFile(blob) {
  const text = decode(await blob.arrayBuffer());
  const got = parseUltra(text);
  if (!got) { const no = 'To nie jest plik tekstowy UltraStar. W paczce z piosenką szukaj pliku .txt.'; if (phase === 'start') plikStan(no, false); else say(no); return; }
  file = got;
  keepFile(song.title, text);
  for (const id of song.ids) { dropPath(id); keepLines(id, null); }
  describe();
  path = null; if (phase === 'start') lyric = null;
  if (phase === 'gotowe') { lyric = null; show(); ready('Plik wczytany.'); }
}
$('plik').onchange = (e) => { if (e.target.files[0]) readFile(e.target.files[0]); };
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => { e.preventDefault(); const f = [...e.dataTransfer.files].find((x) => /\.txt$/i.test(x.name)); if (f && ['start', 'gotowe'].includes(phase)) readFile(f); });
file = parseUltra(getFile(song.title) || '');
const search = findLines(song).then((x) => { found = x; if (phase === 'start') describe(); });

/** Nuty na ekran. Gdy słowa pasują do filmu, nuty ze słuchu poza śpiewem (solówki, wstęp) znikają. */
function shown() {
  if (!path) return null;
  if (path.z !== 'muzyka' || !lyric?.pewne) return path.nuty;
  return path.nuty.filter((n) => lyric.linie.some((l) => n[1] > l.a - 0.15 && n[0] < l.b + 0.4));
}
function show() { lane.reset(shown()); words.set(lyric?.linie || null); }
/** Słowa dobieramy do długości filmu, a tę YouTube podaje dopiero po starcie. */
function pickWords() {
  if (lyric?.pewne || file) return;
  lyric = pickLines(found, video.total || total) || lyric;
}
const store = () => { if (path && !path.czesc) replacePath(song.ids[film], path); if (lyric) keepLines(song.ids[film], lyric); };
/** Nuty i słowa z pliku, przesunięte na swoje miejsce w tym filmie. */
function useFile(shift) {
  const copy = structuredClone(file);
  slide(copy.nuty, shift); slideLines(copy.linie, shift);
  keepPath(song.ids[film], copy.nuty, 'plik');
  path = getPath(song.ids[film]);
  lyric = { linie: copy.linie, pewne: true };
  store();
  show();
}

// ——— Przebieg ———
const say = (text) => { $('stan').textContent = text; };
const who = () => (together() ? 'Śpiewacie razem, każde do swojego mikrofonu.' : `Śpiewa ${names[turn]}.`);
/** Kilka pisków i już wiadomo, o ile spóźniają się głośniki i mikrofon. Pomiary idą po kolei, nigdy w trakcie piosenki. */
function tune() {
  busy = busy.then(async () => {
    if (!['start', 'gotowe'].includes(phase)) return '';
    const got = await measure({ ...(mic.live ? { lewy: mic.ears[0], prawy: mic.ears[1] } : {}), ...(music.live && !music.room ? { karta: music.ear } : {}) });
    const loop = [got.lewy, got.prawy].filter((x) => x != null && x > -0.05 && x < 1.2);
    if (got.karta != null && Math.abs(got.karta) < 1) lag.karta = got.karta;
    if (loop.length) { lag.petla = Math.min(...loop); tuned = true; }
    const text = !mic.live ? '' : loop.length ? `Dźwięk wyrównany (opóźnienie ${Math.round(lag.petla * 1000)} ms).` : 'Mikrofon nie usłyszał pisków. Gra przyjmie typowe opóźnienie.';
    return text;
  });
  return busy;
}
async function load(note = '') {
  phase = 'gotowe';
  path = getPath(song.ids[film]);
  lyric = getLines(song.ids[film]);
  show();
  stars();
  buttons();
  $('dalej').disabled = true;
  say(`${note} Wczytuję film.`.trim());
  const id = song.ids[film];
  try { await video.open(id); } catch { say('Nie mogę połączyć się z YouTube. Sprawdź internet i kliknij „Inny film”.'); return; }
  if (id !== song.ids[film] || phase !== 'gotowe') return;
  await search;
  if (id !== song.ids[film] || phase !== 'gotowe') return;
  total = 0;
  if (!lyric) { pickWords(); show(); }
  ready(note);
}
function ready(note = '') {
  phase = 'gotowe';
  stage.mood = 'czeka';
  $('dalej').disabled = false;
  const hint = path || !music.live ? who() : `${who()} Pierwszy raz ścieżka powstaje na żywo, a „Ułóż nuty” przygotuje ją wcześniej.`;
  say(`${note} ${hint}`.trim());
  buttons();
}
function swap(note) { video.stop(); film = (film + 1) % song.ids.length; turn = 0; totals = [null, null]; load(note); }
function buttons() {
  $('dalej').hidden = phase === 'wynik';
  $('dalej').textContent = phase === 'spiew' ? 'Kończymy' : phase === 'nauka' ? 'Śpiewamy od razu' : 'Start';
  $('tytul-nauki').hidden = phase !== 'nauka';
  $('nauka').hidden = phase !== 'gotowe' || !!path || !music.live;
  $('kasuj').hidden = !path || phase !== 'gotowe';
  $('inny').hidden = !['gotowe', 'nauka'].includes(phase);
  $('zmierz').hidden = phase !== 'gotowe';
  $('dosun').hidden = !(path || lyric) || !['gotowe', 'spiew'].includes(phase);
  $('tu').hidden = phase !== 'spiew';
  $('postep').hidden = !['nauka', 'spiew'].includes(phase);
}

/** Szybkie przesłuchanie: z podkładu powstaje ścieżka, więc nuty płyną z wyprzedzeniem już za pierwszym razem. */
function learn() {
  phase = 'nauka'; heard = []; chords = []; tried = 0; last = 0; begun = performance.now();
  lane.reset(null); lane.sides = [];
  words.set(lyric?.linie || null);
  $('tytul-nauki').hidden = false;
  say(music.room ? 'Słucham piosenki przez mikrofon i układam ścieżkę. Zróbcie głośniej i chwilę nie śpiewajcie.' : file ? 'Słucham piosenki i szukam miejsca dla nut z pliku.' : 'Słucham piosenki i układam nuty. Możecie w tym czasie rozgrzać gardła.');
  video.play(0, SLOW);
  buttons();
}
/** Z tego, co gra usłyszała, robi nuty. `whole`: piosenka przesłuchana do końca, więc nuty zapisujemy. */
function compose(whole) {
  if (file) {
    const { shift, sure } = chords.length > 200 ? fit(chords, file.nuty) : { shift: 0, sure: 0 };
    useFile(sure > 1.08 ? shift : 0); // plik ma czas z płyty, tak jak dobrany film
    return sure > 1.08 ? 'Gotowe, nuty i słowa z pliku leżą na swoim miejscu.' : 'Nie jestem pewien, gdzie zaczyna się śpiew. Gdy ruszy, naciśnij Enter.';
  }
  pickWords();
  const notes = toNotes(melody(heard));
  if (notes.length < 9) { show(); return whole ? 'Nie wyłapałem melodii z tego filmu. Weź inny film albo wczytaj plik UltraStar.' : ''; }
  if (whole) { keepPath(song.ids[film], notes, 'muzyka'); path = getPath(song.ids[film]); } else path = { nuty: notes, z: 'muzyka', wer: 2, czesc: true };
  store();
  show();
  return `Gotowe, ułożyłem ${lane.notes.length} nut.`;
}
async function learned() {
  video.stop();
  const text = compose(true);
  phase = 'gotowe';
  ready(text);
  if (!path) return;
  // nuty gotowe: krótkie odliczanie i od razu śpiew
  for (const n of ['3', '2', '1']) { $('licznik').hidden = false; $('licznik').innerHTML = `<span>${n}</span>`; sound('tik'); await wait(800); if (phase !== 'gotowe') break; }
  $('licznik').hidden = true;
  if (phase === 'gotowe') sing();
}

/** W tej samej chwili rusza film, słowa i ścieżka. */
function sing() {
  if (phase === 'nauka') { upTo = Math.max(0, last - 1); compose(false); } else { upTo = path && !path.czesc ? Infinity : 0; if (path?.czesc) path = null; heard = []; chords = []; }
  if (file && !path) useFile(0);
  if (file) upTo = Infinity;
  if (!lyric) pickWords();
  phase = 'spiew';
  if (together()) totals = [null, null]; else totals[turn] = null;
  stage.mood = 'spiew';
  judge = new Judge(together(), ['glos', 'plik'].includes(path?.z) ? path.nuty : null);
  voiced = []; last = 0; begun = performance.now();
  show();
  lane.note = path || (music.live && !music.room) ? '' : 'Nie znam jeszcze melodii. Naciśnij „Ułóż nuty” po tej próbie albo wczytaj plik UltraStar.';
  lane.sides = together() ? [0, 1] : [turn];
  video.play();
  buttons(); stars(); say(who());
}
async function finish() {
  phase = 'wynik';
  const until = video.time() || Infinity;
  if (upTo < Infinity && heard.length > 100 && last > (video.total || total) * 0.9) compose(true);
  video.fade();
  buttons();
  const r = judge.result(until - lag.petla);
  if (together()) totals = r; else totals[turn] = r[turn];
  stage.power = [0, 0];
  $('scena').classList.add('pusta');
  const both = totals[0] && totals[1];
  const box = $('oglosz');
  if (!both) {
    const next = 1 - turn;
    box.style.setProperty('--k', `rgb(${COLORS[turn]})`);
    box.innerHTML = `<p>${esc(names[turn])} śpiewa na</p><h1>${totals[turn].total}</h1><p>${opis(totals[turn])}</p><div class="rzad"><button class="btn glowny" data-a="dalej">Teraz ${esc(names[next])}</button>${wzor()}</div>`;
    box.hidden = false;
    stars();
    turn = next;
    return;
  }
  // napięcie: werbel, rosnące słupki, dopiero potem zwycięzca
  sound('werbel');
  const [a, b] = totals;
  box.innerHTML = `<p>I kto to zaśpiewał czyściej?</p><div class="slupki">${[0, 1].map((i) => `<span>${esc(names[i])}</span><i style="--k:rgb(${COLORS[i]});--v:0"></i><output style="--k:rgb(${COLORS[i]})"></output><small>${opis(totals[i])}</small>`).join('')}</div>`;
  box.hidden = false;
  stars();
  await wait(60);
  box.querySelectorAll('i').forEach((el, i) => el.style.setProperty('--v', totals[i].total));
  const t0 = performance.now();
  while (performance.now() - t0 < 1700) { const k = 1 - (1 - (performance.now() - t0) / 1700) ** 3; box.querySelectorAll('output').forEach((o, i) => { o.textContent = Math.round(totals[i].total * k); }); await wait(40); }
  box.querySelectorAll('output').forEach((o, i) => { o.textContent = totals[i].total; });
  await wait(450);
  const win = a.total === b.total ? null : a.total > b.total ? 0 : 1;
  box.style.setProperty('--k', win == null ? 'var(--zloto)' : `rgb(${COLORS[win]})`);
  box.querySelector('p').outerHTML = win == null ? '<h1>Remis!</h1><p>Trzeba zaśpiewać jeszcze raz.</p>' : `<h1>${esc(names[win])}</h1><p>wygrywa ten pojedynek!</p>`;
  box.insertAdjacentHTML('beforeend', `<div class="rzad"><button class="btn glowny" data-a="jeszcze">Rewanż</button>${wzor()}</div>`);
  stage.mood = 'final'; stage.winner = win;
  sound('fanfara');
  stage.confetti(win == null ? '255,207,90' : COLORS[win]);
}
const opis = (r) => (r.total ? `w melodię ${r.tone}%, czysto ${r.clean}%, bez przerw ${r.flow}%` : 'za mało śpiewu, żeby to ocenić');
const wzor = () => '<button class="btn" data-a="wzor">Zrób z tego śpiewu nuty</button>';
$('oglosz').addEventListener('click', (e) => {
  const a = e.target.closest('button')?.dataset.a;
  if (!a) return;
  if (a === 'wzor') { pattern(e.target); return; }
  $('oglosz').hidden = true;
  $('scena').classList.remove('pusta');
  stage.winner = null;
  if (a === 'jeszcze') { totals = [null, null]; turn = 0; stars(); }
  show();
  sing();
});
/** Najdokładniejsza ścieżka: melodia zaśpiewana czysto przez kogoś z domu. */
function pattern(button) {
  const side = together() ? (totals[0].total >= totals[1].total ? 0 : 1) : judge.voice[0].length ? 0 : 1;
  const notes = judge.melody(side);
  button.disabled = true;
  if (notes.length < 9) { button.textContent = 'Za mało śpiewu na nuty'; return; }
  keepPath(song.ids[film], notes, 'glos');
  path = getPath(song.ids[film]);
  button.textContent = `Nuty śpiewa teraz ${names[side]}`;
}
$('graj').onclick = async () => {
  [0, 1].forEach((i) => { names[i] = $('imie' + i).value.trim() || names[i]; });
  save('karaoke.imiona.v1', [0, 1].map((i) => $('imie' + i).value.trim()));
  $('graj').disabled = true;
  keepAwake();
  const ok = await setup();
  $('graj').disabled = false;
  if (!ok) return;
  $('start').hidden = true; $('scena').hidden = false;
  scrollTo(0, 0);
  stars();
  if (path) sing(); else learn();
};
$('dalej').onclick = () => {
  if (phase === 'spiew') finish();
  else if (phase === 'nauka') sing();
  else sing();
};
$('nauka').onclick = () => learn();
$('inny').onclick = () => { dead = 0; swap(''); };
$('zmierz').onclick = async () => ready(await tune());
function move(by, notes = true) {
  if (notes && path) slide(path.nuty, by);
  if (lyric) slideLines(lyric.linie, by);
  words.at = -1;
  store();
}
/** Ręczne dosunięcie nut i słów. Od tej chwili gra nie poprawia ich już sama. */
let hand = 0;
function nudge(by) {
  if (!(path || lyric) || !['gotowe', 'spiew'].includes(phase)) return;
  move(by);
  if (path) path.reka = 1;
  store();
  hand = +(hand + by).toFixed(2);
  say(hand ? `Nuty i słowa ${hand < 0 ? 'wcześniej' : 'później'} o ${Math.abs(Math.round(hand * 1000))} ms.` : 'Nuty i słowa na poprzednim miejscu.');
}
/** Enter w chwili pierwszego słowa: pierwsza linijka ląduje dokładnie tutaj. Nuty ze słuchu już są w dobrym miejscu, więc zostają. */
function startsHere() {
  const now = heardNow() - 0.15; // 0,15 s to czas reakcji
  // gdy słowa z grubsza pasują, Enter dotyczy linijki, która jest najbliżej; inaczej pierwszej
  const near = lyric?.pewne ? lyric.linie.map((l) => l.a).sort((x, y) => Math.abs(x - now) - Math.abs(y - now))[0] : lyric?.linie[0]?.a;
  const first = near ?? (path?.z === 'plik' ? path.nuty[0][0] : null);
  if (phase !== 'spiew' || first == null) return;
  move(now - first, path?.z !== 'muzyka');
  if (lyric) lyric.pewne = true;
  store();
  if (lane.notes) lane.notes = shown();
  say('Słowa ustawione od tego miejsca.');
}
$('tu').onclick = (e) => { startsHere(); e.target.blur(); };
$('wczesniej').onclick = () => nudge(-0.05);
$('pozniej').onclick = () => nudge(0.05);
addEventListener('keydown', (e) => { if (e.target.matches('input,select')) return; if (e.key === 'Enter' && phase === 'spiew' && !e.target.matches('button')) startsHere(); if (e.key === 'ArrowLeft') nudge(-0.05); if (e.key === 'ArrowRight') nudge(0.05); });
/** Co kilka sekund: jeśli śpiew pasuje do nut dużo lepiej po przesunięciu, przesuwamy nuty. */
function autoShift() {
  if (phase !== 'spiew' || !path || path.reka || voiced.length < 160) return;
  const a = align(voiced, path.nuty);
  voiced = voiced.slice(-400);
  if (!a.shift || a.best < 0.5 || a.best < a.now + 0.12) return;
  move(a.shift);
  voiced = [];
}
setInterval(autoShift, 3000);
$('kasuj').onclick = () => { dropPath(song.ids[film]); path = null; keepLines(song.ids[film], null); lyric = null; pickWords(); show(); ready('Nuty usunięte.'); };

// ——— Śpiewający ———
const reel = (i) => `<svg viewBox="0 0 200 200" aria-hidden="true"><circle class="halo" cx="100" cy="100" r="96" fill="rgb(${COLORS[i]})"/><circle cx="100" cy="100" r="92" fill="#12060f"/><g class="kolo">${[62, 50, 38].map((r) => `<circle cx="100" cy="100" r="${r}" fill="none" stroke="#fff" stroke-opacity=".09" stroke-width="2"/>`).join('')}${[0, 60, 120, 180, 240, 300].map((d) => `<rect x="95" y="28" width="10" height="20" rx="4" fill="rgb(${COLORS[i]})" opacity=".75" transform="rotate(${d} 100 100)"/>`).join('')}</g><circle cx="100" cy="100" r="83" fill="none" stroke="#ffffff1f" stroke-width="13"/><circle class="wynik" cx="100" cy="100" r="83" fill="none" stroke="rgb(${COLORS[i]})" stroke-width="13" stroke-linecap="round" pathLength="100" stroke-dasharray="0 200" transform="rotate(-90 100 100)"/></svg>`;
function stars() {
  for (const i of [0, 1]) {
    const el = $('g' + i);
    html(el, `<h2>${esc(names[i])}</h2><div class="tarcza">${reel(i)}<output></output></div><p class="okrzyk"></p>`);
    const on = phase === 'spiew' && singing(i);
    el.classList.toggle('kreci', on);
    el.classList.toggle('czeka', phase === 'spiew' && !singing(i));
    if (!on) { score(i, totals[i]?.total); el.querySelector('.okrzyk').textContent = ''; el.style.setProperty('--glos', 0); }
  }
}
function score(i, value) {
  const el = $('g' + i);
  el.querySelector('output').textContent = value ?? '';
  el.querySelector('.wynik').setAttribute('stroke-dasharray', `${value || 0} 200`);
  el.querySelector('.wynik').style.opacity = value ? 1 : 0;
}
const PRAISE = ['Trafione!', 'Pięknie!', 'Czyściutko!', 'Jak w Opolu!', 'Jak z płyty!'];
function shout(side, streak) {
  const el = $('g' + side).querySelector('.okrzyk');
  if (!el) return;
  if (!streak) { el.textContent = ''; return; }
  el.textContent = streak < 3 ? '' : streak % 5 === 0 ? PRAISE[Math.min(PRAISE.length - 1, streak / 5 - 1)] : `Seria ${streak}`;
  if (streak % 5) return;
  el.classList.remove('nowy'); void el.offsetWidth; el.classList.add('nowy');
}

// ——— Słuchanie: 20 razy na sekundę, a przy przygotowaniu nut 40 ———
let odd = false;
setInterval(() => {
  odd = !odd;
  if (phase === 'nauka') { if (mic.live) mic.read(); listen(); return; }
  if (!odd || !mic.live) return;
  const ears = mic.read();
  if (phase === 'start') {
    ears.forEach((e, i) => $('m' + i).style.setProperty('--v', Math.min(1, e.vol * 6)));
    $('mik-stan').textContent = together() ? 'Słyszę dwa osobne mikrofony. Śpiewacie razem.' : 'Jeden mikrofon: śpiewacie po kolei. Przy dwóch ustaw w RØDE tryb Split.';
    return;
  }
  if (phase !== 'spiew' || !tick()) return;
  const t = last;
  const m = music.read();
  stage.music(m.vol);
  const at = t - lag.karta - WINDOW;
  if (!music.room) {
    judge.addMusic(at, m.chord);
    // dalej niż gotowe nuty: ścieżka powstaje na żywo
    if (at > upTo && m.sal) { heard.push([at, m.sal]); lane.hear(at, m.lead); if (lane.notes) lane.notes = null; }
  }
  for (const i of together() ? [0, 1] : [turn]) {
    const e = together() ? ears[i] : ears[ears[0].vol >= ears[1].vol ? 0 : 1];
    const drowned = together() && ears[1 - i].vol > 3 * e.vol;
    const loud = drowned ? 0 : Math.min(1, e.vol * 5);
    judge.add(i, t - lag.petla, e.midi, e.clear, e.vol);
    if (e.clear > 0.8 && e.vol > 0.01 && !drowned) { lane.voice(i, t - lag.petla, e.midi); if (path) voiced.push([t - lag.petla, e.midi]); }
    stage.power[i] += (loud - stage.power[i]) * 0.3;
    $('g' + i).style.setProperty('--glos', stage.power[i].toFixed(2));
  }
  lane.settle(t - lag.petla);
}, 25);
/** Czy film idzie do przodu. Reklama i wczytywanie nie liczą się do piosenki. */
function tick() {
  if (!video.moving) {
    const idle = !last && performance.now() - begun > 2500;
    $('film').classList.toggle('dotknij', idle);
    if (idle) say('Dotknij filmu, żeby ruszył. Jeśli leci reklama, poczekaj.');
    return false;
  }
  if ($('film').classList.contains('dotknij')) { $('film').classList.remove('dotknij'); say(phase === 'nauka' ? 'Słucham piosenki i układam ścieżkę.' : who()); }
  const t = video.time();
  if (t <= last && last - t < 1) return false; // odtwarzacz czasem cofa zegar o ułamek sekundy
  last = t;
  $('postep').style.setProperty('--v', video.total ? t / video.total : 0);
  return true;
}
function listen() {
  if (!tick()) return;
  const m = music.read();
  stage.music(m.vol * 0.6);
  const at = last - SLOW * (musicLag() + WINDOW);
  if (m.chord) chords.push([at, m.chord.c]);
  if (m.sal) { heard.push([at, m.sal]); lane.hear(at, m.lead); }
  if (file && last > 45 && last - tried > 12) { tried = last; if (fit(chords, file.nuty).sure > 1.25) learned(); } // miejsce już pewne, nie trzeba słuchać do końca
}
setInterval(() => {
  if (phase !== 'spiew' || !judge) return;
  const r = judge.result(last - lag.petla);
  for (const i of [0, 1]) if (singing(i)) score(i, r[i].total);
}, 600);
(function paint() { place(); if (phase !== 'start' && $('oglosz').hidden) { const t = heardNow(); lane.draw(t); words.draw(['spiew', 'nauka'].includes(phase) ? t : -9); } requestAnimationFrame(paint); })();
if (file) describe();
requirePin('Jak to leciało').then(() => { filmReady = choose(); });
