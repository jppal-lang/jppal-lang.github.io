// Próbka: jeden pojedynek na scenie. Bez telefonów i bez turnieju.
import { SONGS } from './piosenki.js';
import { Video } from './youtube.js';
import { Mic, Music, inputs } from './mikrofon.js';
import { Judge, toNotes, tidy } from './ocena.js';
import { Lane, getPath, keepPath, dropPath } from './sciezka.js';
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
const LAG = 0.09; // o tyle sekund spóźnia się rozpoznanie dźwięku podkładu
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

let film = 0;
let phase = 'start'; // start, gotowe, nauka, odliczanie, spiew, wynik
let turn = 0; // przy jednym mikrofonie: kto teraz śpiewa
let judge = null;
let path = null;
let totals = [null, null];
let heard = [];
let begun = 0;
let last = 0;
let dead = 0;
const names = ['Pierwsza osoba', 'Druga osoba'];
const together = () => mic.split;
const singing = (i) => together() || turn === i;

const video = new Video($('film'), {
  onDead: () => {
    if (phase === 'start') return;
    if (++dead >= song.ids.length) { phase = 'gotowe'; buttons(); $('dalej').disabled = true; say('YouTube nie pozwala tu odtworzyć żadnego z filmów z tą piosenką.'); return; }
    swap('Tego filmu YouTube nie pozwala tu odtworzyć, biorę następny.');
  },
  onEnd: () => { if (phase === 'spiew') finish(); else if (phase === 'nauka') learned(); },
});

// ——— Mikrofon i dźwięk karty ———
async function openMic(id) {
  $('blad').textContent = '';
  try { await mic.open(id); } catch { $('blad').textContent = 'Nie mam dostępu do mikrofonu. Pozwól na niego przy pasku adresu i spróbuj jeszcze raz.'; return; }
  $('mik').textContent = 'Mikrofon działa';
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
  try { await music.open(); $('muz').textContent = 'Słyszę piosenkę'; $('k-muz').classList.add('jest'); } catch { $('blad').textContent = 'Nie słyszę dźwięku karty. Kliknij „Udostępnij dźwięk” jeszcze raz, wybierz tę kartę i zostaw włączony dźwięk karty.'; }
};
for (const i of [0, 1]) $('imie' + i).value = read('karaoke.imiona.v1')?.[i] || '';

// ——— Przebieg ———
const say = (text) => { $('stan').textContent = text; };
const who = () => (together() ? 'Śpiewacie razem, każde do swojego mikrofonu.' : `Śpiewa ${names[turn]}.`);
async function load(note = '') {
  phase = 'gotowe';
  path = getPath(song.ids[film]);
  lane.reset(path?.nuty || null);
  stars();
  buttons();
  $('dalej').disabled = true;
  say(`${note} Wczytuję film.`.trim());
  const id = song.ids[film];
  try { await video.open(id); } catch { say('Nie mogę połączyć się z YouTube. Sprawdź internet i kliknij „Inny film”.'); return; }
  if (id !== song.ids[film] || phase !== 'gotowe') return;
  ready(note);
}
function ready(note = '') {
  phase = 'gotowe';
  stage.mood = 'czeka';
  $('dalej').disabled = false;
  const hint = path ? who() : music.live ? 'Najpierw posłucham piosenki w dwukrotnym tempie i ułożę z niej nuty.' : `${who()} Bez dźwięku karty nie pokażę nut, ale czystość ocenię.`;
  say(`${note} ${hint}`.trim());
  buttons();
}
function swap(note) { video.stop(); film = (film + 1) % song.ids.length; turn = 0; totals = [null, null]; load(note); }
function buttons() {
  const learn = phase === 'gotowe' && !path && music.live;
  $('dalej').hidden = ['odliczanie', 'wynik'].includes(phase);
  $('dalej').textContent = phase === 'spiew' ? 'Kończymy' : phase === 'nauka' ? 'Wystarczy, śpiewamy' : learn ? 'Przygotuj nuty' : 'Śpiewamy';
  $('odrazu').hidden = !learn;
  $('kasuj').hidden = !path || phase !== 'gotowe';
  $('inny').hidden = !['gotowe', 'nauka'].includes(phase);
  $('postep').hidden = !['nauka', 'spiew'].includes(phase);
}

/** Szybkie przesłuchanie: z podkładu powstaje ścieżka, więc nuty płyną z wyprzedzeniem już za pierwszym razem. */
function learn() {
  phase = 'nauka'; heard = []; last = 0; begun = performance.now();
  lane.reset(null); lane.sides = [];
  say('Słucham piosenki i układam nuty. Możecie w tym czasie rozgrzać gardła.');
  video.play(0, 2);
  buttons();
}
function learned() {
  const notes = toNotes(tidy(heard));
  phase = 'gotowe';
  video.stop();
  if (notes.length < 9) { ready('Nie wyłapałem melodii z tego filmu. Możecie śpiewać bez nut albo wziąć inny film.'); return; }
  keepPath(song.ids[film], notes, 'muzyka');
  path = getPath(song.ids[film]);
  lane.reset(path.nuty);
  ready(`Gotowe, ułożyłem ${notes.length} nut.`);
}

async function sing() {
  phase = 'odliczanie';
  if (together()) totals = [null, null]; else totals[turn] = null;
  buttons(); stars();
  say(who());
  for (const n of ['3', '2', '1']) { $('licznik').hidden = false; $('licznik').innerHTML = `<span>${n}</span>`; sound('tik'); await wait(750); }
  sound('start');
  $('licznik').hidden = true;
  phase = 'spiew';
  stage.mood = 'spiew';
  judge = new Judge(together(), path?.z === 'glos' ? path.nuty : null);
  heard = []; last = 0;
  lane.reset(path?.nuty || null);
  lane.sides = together() ? [0, 1] : [turn];
  begun = performance.now();
  video.play();
  buttons(); stars();
}
async function finish() {
  phase = 'wynik';
  const until = video.time() || Infinity;
  video.fade();
  buttons();
  const r = judge.result(until);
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
  lane.reset(path?.nuty || null);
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
$('graj').onclick = () => {
  [0, 1].forEach((i) => { names[i] = $('imie' + i).value.trim() || names[i]; });
  save('karaoke.imiona.v1', [0, 1].map((i) => $('imie' + i).value.trim()));
  $('start').hidden = true; $('scena').hidden = false; keepAwake(); load();
};
$('dalej').onclick = () => {
  if (phase === 'spiew') finish();
  else if (phase === 'nauka') learned();
  else if (!path && music.live) learn();
  else sing();
};
$('odrazu').onclick = () => sing();
$('inny').onclick = () => { dead = 0; swap(''); };
$('kasuj').onclick = () => { dropPath(song.ids[film]); path = null; lane.reset(null); ready('Nuty usunięte.'); };

// ——— Śpiewający ———
const reel = (i) => `<svg viewBox="0 0 200 200" aria-hidden="true"><circle class="halo" cx="100" cy="100" r="96" fill="rgb(${COLORS[i]})"/><circle cx="100" cy="100" r="92" fill="#12060f"/><g class="kolo">${[62, 50, 38].map((r) => `<circle cx="100" cy="100" r="${r}" fill="none" stroke="#fff" stroke-opacity=".09" stroke-width="2"/>`).join('')}${[0, 60, 120, 180, 240, 300].map((d) => `<rect x="95" y="28" width="10" height="20" rx="4" fill="rgb(${COLORS[i]})" opacity=".75" transform="rotate(${d} 100 100)"/>`).join('')}</g><circle cx="100" cy="100" r="83" fill="none" stroke="#ffffff1f" stroke-width="13"/><circle class="wynik" cx="100" cy="100" r="83" fill="none" stroke="rgb(${COLORS[i]})" stroke-width="13" stroke-linecap="round" pathLength="100" stroke-dasharray="0 200" transform="rotate(-90 100 100)"/></svg>`;
function stars() {
  for (const i of [0, 1]) {
    const el = $('g' + i);
    html(el, `<h2>${esc(names[i])}</h2><div class="tarcza">${reel(i)}<output></output></div><p class="okrzyk"></p>`);
    const on = phase === 'spiew' && singing(i);
    el.classList.toggle('kreci', on);
    el.classList.toggle('czeka', ['odliczanie', 'spiew'].includes(phase) && !singing(i));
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
  if (phase === 'nauka') { listen(); return; }
  if (!odd || !mic.live) return;
  const ears = mic.read();
  if (phase === 'start') {
    ears.forEach((e, i) => $('m' + i).style.setProperty('--v', Math.min(1, e.vol * 6)));
    $('mik-stan').textContent = together() ? 'Słyszę dwa osobne mikrofony. Śpiewacie razem.' : 'Powiedzcie coś, każde do swojego mikrofonu. Jeśli jest jeden, będziecie śpiewać po kolei.';
    return;
  }
  if (phase !== 'spiew' || !tick()) return;
  const t = last;
  const m = music.read();
  stage.music(m.vol);
  judge.addMusic(t, m.chord);
  if (m.lead != null) { heard.push([t - LAG, m.lead]); if (!path) lane.hear(t - LAG, m.lead); }
  for (const i of together() ? [0, 1] : [turn]) {
    const e = together() ? ears[i] : ears[ears[0].vol >= ears[1].vol ? 0 : 1];
    const drowned = together() && ears[1 - i].vol > 3 * e.vol;
    const loud = drowned ? 0 : Math.min(1, e.vol * 5);
    judge.add(i, t, e.midi, e.clear, e.vol);
    if (e.clear > 0.8 && e.vol > 0.01 && !drowned) lane.voice(i, t, e.midi);
    stage.power[i] += (loud - stage.power[i]) * 0.3;
    $('g' + i).style.setProperty('--glos', stage.power[i].toFixed(2));
  }
  lane.settle(t);
}, 25);
/** Czy film idzie do przodu. Reklama i wczytywanie nie liczą się do piosenki. */
function tick() {
  if (!video.moving) {
    if (!video.at && performance.now() - begun > 15000) say('Film jeszcze nie ruszył. Jeśli to nie reklama, zakończ i weź inny.');
    return false;
  }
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
  if (m.lead != null) { heard.push([last - 2 * LAG, m.lead]); lane.hear(last, m.lead); }
}
setInterval(() => {
  if (phase !== 'spiew' || !judge) return;
  const r = judge.result(last);
  for (const i of [0, 1]) if (singing(i)) score(i, r[i].total);
}, 600);
(function paint() { if (phase !== 'start' && $('oglosz').hidden) lane.draw(video.time()); requestAnimationFrame(paint); })();
requirePin('Jak to leciało');
