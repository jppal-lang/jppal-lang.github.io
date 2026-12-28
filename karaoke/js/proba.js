// Próbka: jedna piosenka, ścieżka melodii i mikrofon. Bez telefonów i bez turnieju.
import { SONGS } from './piosenki.js';
import { Video } from './youtube.js';
import { Mic, Music, inputs } from './mikrofon.js';
import { Judge, toNotes } from './ocena.js';
import { Lane, getPath, keepPath, dropPath } from './sciezka.js';
import { $, esc, html, keepAwake } from '../../wioska/js/dom.js';
import { requirePin } from '../../wioska/js/gate.js';

const song = SONGS.find((x) => x.title === 'Czy ten pan i pani');
const COLORS = ['#ff6242', '#5cc2ff'];
const mic = new Mic();
const music = new Music();
const lane = new Lane($('sciezka'), COLORS);
let film = 0;
let phase = 'start'; // start, gotowe, spiew, wynik
let turn = 0; // przy jednym mikrofonie: kto teraz śpiewa
let judge = null;
let path = null;
let totals = [null, null];
let heard = [];
let begun = 0;
let last = 0;

const video = new Video($('film'), {
  onDead: () => { if (phase !== 'start') swap('Tego filmu YouTube nie pozwala tu odtworzyć. Biorę następny.'); },
  onEnd: () => { if (phase === 'spiew') finish(); },
});

// ——— Mikrofon i dźwięk karty ———
async function openMic(id) {
  $('blad').textContent = '';
  try { await mic.open(id); } catch { $('blad').textContent = 'Nie mam dostępu do mikrofonu. Pozwól na niego przy pasku adresu i spróbuj jeszcze raz.'; return; }
  $('mik').textContent = 'Działa';
  $('k-mik').classList.add('jest');
  $('mik-panel').hidden = false;
  $('graj').disabled = false;
  const now = mic.track.getSettings().deviceId;
  $('wejscie').innerHTML = (await inputs()).map((d) => `<option value="${esc(d.deviceId)}" ${d.deviceId === now ? 'selected' : ''}>${esc(d.label || 'Mikrofon')}</option>`).join('');
}
$('mik').onclick = () => openMic();
$('wejscie').onchange = (e) => openMic(e.target.value);
$('muz').onclick = async () => {
  $('blad').textContent = '';
  try { await music.open(); $('muz').textContent = 'Działa'; $('k-muz').classList.add('jest'); } catch { $('blad').textContent = 'Nie słyszę dźwięku karty. Kliknij „Udostępnij” jeszcze raz, wybierz tę kartę i zostaw włączony dźwięk karty.'; }
};

// ——— Przebieg ———
const together = () => mic.split;
const names = ['Osoba 1', 'Osoba 2'];
function say(text) { $('stan').textContent = text; }
async function load(note = '') {
  phase = 'gotowe';
  path = getPath(song.ids[film]);
  lane.reset(path?.nuty || null);
  $('dalej').disabled = true;
  $('dalej').textContent = 'Start';
  buttons();
  say(`${note} Wczytuję film.`.trim());
  try { await video.open(song.ids[film]); } catch { say('Nie mogę połączyć się z YouTube. Sprawdź internet i kliknij „Inny film”.'); return; }
  $('dalej').disabled = false;
  say(`${note} ${together() ? 'Słyszę dwa mikrofony: śpiewacie razem.' : `Jeden mikrofon: śpiewa ${names[turn]}.`} ${path ? '' : 'Pierwsze odtworzenie: ścieżka rysuje się na żywo z podkładu, a przy następnym popłynie z wyprzedzeniem.'}`.trim());
}
function swap(note) { video.stop(); film = (film + 1) % song.ids.length; turn = 0; totals = [null, null]; load(note); }
function buttons() {
  $('wzor').hidden = phase !== 'wynik';
  $('kasuj').hidden = !path || phase === 'spiew';
  $('inny').hidden = phase === 'spiew';
  reels();
}
function sing() {
  phase = 'spiew';
  judge = new Judge(together(), path?.z === 'glos' ? path.nuty : null);
  if (together()) totals = [null, null]; else totals[turn] = null;
  heard = [];
  lane.reset(path?.nuty || null);
  begun = performance.now();
  $('dalej').textContent = 'Koniec';
  say(together() ? 'Śpiewacie razem.' : `Śpiewa ${names[turn]}.`);
  video.play();
  buttons();
}
function finish() {
  phase = 'wynik';
  const until = video.time() || Infinity;
  video.fade();
  const r = judge.result(until);
  if (together()) totals = r; else totals[turn] = r[turn];
  // ścieżka z podkładu; nagrana głosem jest dokładniejsza, więc jej nie nadpisujemy
  if (path?.z !== 'glos') {
    const notes = toNotes(heard);
    if (notes.length > 8 && (!path || notes.at(-1)[1] > path.nuty.at(-1)[1])) { path = { nuty: notes, z: 'muzyka' }; keepPath(song.ids[film], notes, 'muzyka'); }
  }
  const [a, b] = totals;
  if (a && b) {
    say(a.total === b.total ? 'Remis!' : `Czyściej śpiewa ${names[a.total > b.total ? 0 : 1]}: ${Math.max(a.total, b.total)} do ${Math.min(a.total, b.total)}.`);
    $('dalej').textContent = 'Jeszcze raz';
    turn = 0;
  } else {
    say(`${names[turn]}: ${totals[turn].total} punktów. Teraz kolej na drugą osobę.`);
    $('dalej').textContent = `Śpiewa ${names[1 - turn]}`;
    turn = 1 - turn;
  }
  buttons();
}
$('graj').onclick = () => { $('start').hidden = true; $('scena').hidden = false; keepAwake(); load(); };
$('dalej').onclick = () => {
  if (phase === 'spiew') { finish(); return; }
  if (phase === 'wynik' && totals[0] && totals[1]) totals = [null, null];
  sing();
};
$('inny').onclick = () => swap('');
$('kasuj').onclick = () => { dropPath(song.ids[film]); path = null; lane.reset(null); buttons(); say('Ścieżka usunięta. Następne odtworzenie narysuje nową.'); };
$('wzor').onclick = () => {
  // z dwóch głosów bierzemy ten, który przed chwilą wypadł lepiej
  const side = together() ? (totals[0].total >= totals[1].total ? 0 : 1) : judge.voice[0].length ? 0 : 1;
  const notes = judge.melody(side);
  if (notes.length < 8) { say('Za mało śpiewu, żeby zrobić z niego ścieżkę.'); return; }
  keepPath(song.ids[film], notes, 'glos');
  path = getPath(song.ids[film]);
  totals = [null, null]; turn = 0;
  $('wzor').hidden = true;
  $('dalej').textContent = 'Start';
  reels();
  say('Zapisane. Od teraz ta melodia płynie ścieżką i według niej liczą się punkty.');
};

// ——— Kaseta ———
const reel = (i) => `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="#120806"/><circle cx="50" cy="50" r="43" fill="none" stroke="${COLORS[i]}" stroke-width="8" pathLength="100" stroke-dasharray="${totals[i]?.total || 0} 100" transform="rotate(-90 50 50)"/><g class="kolo"><circle cx="50" cy="50" r="27" fill="#fff1d0"/><circle cx="50" cy="50" r="11" fill="#120806"/>${[0, 60, 120, 180, 240, 300].map((d) => `<rect x="47" y="25" width="6" height="11" rx="2" fill="#120806" transform="rotate(${d} 50 50)"/>`).join('')}</g></svg>`;
function reels() {
  const on = (i) => phase === 'spiew' && (together() || turn === i);
  html($('szpule'), [0, 1].map((i) => `<div class="szpula ${on(i) ? 'kreci' : ''}" style="--k:${COLORS[i]}">${reel(i)}<span>${names[i]}</span>${totals[i] ? `<output>${totals[i].total}</output><small>trafione ${totals[i].tone}%, czysto ${totals[i].clean}%</small>` : `<small>${on(i) ? 'śpiewa' : 'czeka'}</small>`}</div>`).join(''));
}

// ——— Słuchanie: 20 razy na sekundę ———
setInterval(() => {
  if (!mic.live) return;
  const ears = mic.read();
  if (phase === 'start') {
    ears.forEach((e, i) => $('m' + i).style.setProperty('--v', Math.min(1, e.vol * 6)));
    $('mik-stan').textContent = together() ? 'Słyszę dwa osobne mikrofony. Śpiewacie razem.' : 'Powiedzcie coś, każdy do swojego mikrofonu. Jeśli jest jeden, będziecie śpiewać po kolei.';
    return;
  }
  if (phase !== 'spiew') return;
  if (!video.moving) {
    if (!video.at && performance.now() - begun > 15000) say('Film jeszcze nie ruszył. Jeśli to nie reklama, zakończ i wybierz inny.');
    return;
  }
  const t = video.time();
  if (t <= last && last - t < 1) return; // odtwarzacz czasem cofa zegar o ułamek sekundy
  last = t;
  const m = music.read();
  judge.addMusic(t, m.chord);
  if (m.lead != null) { heard.push([t, m.lead]); if (!path) lane.hear(t, m.lead); }
  const sides = together() ? [0, 1] : [turn];
  for (const i of sides) {
    const e = together() ? ears[i] : ears[ears[0].vol >= ears[1].vol ? 0 : 1];
    const drowned = together() && ears[1 - i].vol > 3 * e.vol;
    judge.add(i, t, e.midi, e.clear, e.vol);
    if (e.clear > 0.8 && e.vol > 0.01 && !drowned) lane.voice(i, t, e.midi);
  }
}, 50);
(function paint() { if (phase !== 'start') lane.draw(video.time()); requestAnimationFrame(paint); })();
reels();
requirePin('Jak to leciało');
