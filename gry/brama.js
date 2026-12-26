// Wejście na stronę wyboru gier: kod dostępu, potem test „czy to człowiek”.
// Kod i miejsce zapisu są wspólne z grami, więc po odblokowaniu tutaj gry już o niego nie pytają.
// To lekka zapora na stronie statycznej: pliki są publiczne, a sprawdzanie odbywa się w przeglądarce.
import { PIN_HASH } from '/wioska/js/gate.js';

const KEY = 'familiada.swieta.unlocked.v1';
const HUMAN = 'prografit.czlowiek.v1';
const $ = (id) => document.getElementById(id);
const load = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* tryb prywatny: tylko ta wizyta */ } };

// [plik w gry/, nazwa, kogo lub co wskazać]
const PICTURES = [
  ['kot', 'kot', 'kota'], ['pies', 'pies', 'psa'], ['czort', 'Czort', 'Czorta'], ['sowa', 'sowa', 'sowę'],
  ['kogut', 'kogut', 'koguta'], ['ognisko', 'ognisko', 'ognisko'], ['studnia', 'studnia', 'studnię'], ['chleb', 'chleb', 'chleb'],
  ['chata', 'chata', 'chatę'], ['dzwon', 'dzwon', 'dzwon'], ['kolo', 'koło młyńskie', 'koło młyńskie'], ['puchar', 'puchar', 'puchar'],
];

async function hash(pin) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('familiada-swieta:' + pin.trim()));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join('');
}

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function enter(focus) {
  $('brama').hidden = true;
  document.documentElement.classList.remove('zamek');
  if (focus) document.querySelector('.gra').focus({ preventScroll: true });
}

function askHuman(error = '') {
  $('kod').hidden = true;
  $('czlowiek').hidden = false;
  $('blad').textContent = error;
  const target = PICTURES[Math.floor(Math.random() * PICTURES.length)];
  $('pyt').textContent = `Wskaż ${target[2]}`;
  $('obrazki').replaceChildren(...shuffle(PICTURES).map((p) => {
    const b = document.createElement('button');
    b.type = 'button';
    const img = new Image(320, 320);
    img.src = `/gry/${p[0]}.webp`;
    img.alt = p[1];
    b.append(img);
    b.addEventListener('click', (e) => {
      if (!e.isTrusted) return; // kliknięcie ze skryptu, nie od człowieka
      if (p !== target) { askHuman('To nie ten obrazek. Spróbuj jeszcze raz.'); return; }
      save(HUMAN, true);
      enter(true);
    });
    return b;
  }));
  $('pyt').focus();
}

$('kod').addEventListener('submit', async (e) => {
  e.preventDefault();
  const pin = $('pin');
  if (await hash(pin.value) === PIN_HASH) { save(KEY, PIN_HASH); askHuman(); return; }
  $('blad').textContent = 'To nie ten kod. Spróbuj jeszcze raz.';
  pin.value = '';
  pin.focus();
});

if (load(KEY) !== PIN_HASH) $('pin').focus();
else if (!load(HUMAN)) askHuman();
else enter(false);
