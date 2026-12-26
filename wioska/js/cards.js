// Karty postaci: galeria w menu i duża karta z obracaną sylwetką. Grafiki robi wioska-testy/karty.py.
import { ROLES } from './roles.js';
import { FROM, TIPS } from './help.js';
import { html } from './dom.js';

const art = (name) => new URL(`../postacie/${name}.webp`, import.meta.url).href;
/** Obraz miejsca albo wydarzenia: straznica, czarnonoc, tchnienie. */
export const scenery = (name) => new URL(`../sceny/${name}.webp`, import.meta.url).href;
export const portrait = (key) => `<img class="face" src="${art(key)}" alt="" width="720" height="960" loading="lazy">`;

const GUIDE = { name: 'Guślarz', power: 'Prowadzi grę: rozdaje karty, budzi wioskę, mówi, kto odpadł, i czasem wprowadza wydarzenie.', desc: 'Siedzi przy ogniu dłużej, niż ktokolwiek pamięta. Nie gra po żadnej stronie i zawsze mówi prawdę.' };
const of = (key) => ROLES[key] || GUIDE;
const isBand = (key) => ROLES[key]?.side === 'czarty';
const pick = (test) => Object.keys(ROLES).filter((k) => test(ROLES[k]));
const GROUPS = [
  ['Czarcia banda', pick((r) => r.side === 'czarty')],
  ['Strona wioski', pick((r) => r.side === 'wioska' && !r.kind)],
  ['Pechowcy, też po stronie wioski', pick((r) => r.kind === 'pechowiec')],
  ['Narrator', ['bajarz']],
];
const ORDER = GROUPS.flatMap(([, keys]) => keys);
const VIEWS = ['od przodu', 'z boku', 'od tyłu', 'z drugiego boku'];

let box = null;
let current = null;
let view = 0;
let from = null;

function gallery() {
  return GROUPS.map(([title, keys]) => `<h3>${title}</h3><div class="deck">${keys.map((k) => `<button class="tarot ${isBand(k) ? 'band' : ''}" data-role="${k}">${portrait(k)}<b>${of(k).name}</b></button>`).join('')}</div>`).join('');
}
function side(key) {
  if (!ROLES[key]) return 'Narrator';
  return isBand(key) ? 'Czarcia banda' : ROLES[key].kind ? 'Strona wioski, pechowiec' : 'Strona wioski';
}
function large(key) {
  const r = of(key);
  return `<div class="folio ${isBand(key) ? 'band' : ''}">
    ${portrait(key)}
    <div class="words"><h1>${r.name}</h1><p class="side">${side(key)}${FROM[key] ? `, gra od ${FROM[key]} osób` : ''}</p><p class="power">${r.power}</p><p>${r.desc}</p>${TIPS[key] ? `<h4>Porada</h4><p>${TIPS[key]}</p>` : ''}
      <div class="steps"><button class="btn" data-step="-1">Poprzednia</button><button class="btn" data-step="1">Następna</button></div></div>
    <button class="turn" data-turn aria-label="${r.name} ${VIEWS[view]}. Obróć"><span class="figure" style="background-image:url('${art(key + '-obrot')}');background-position:${view * 100 / 3}% 0"></span><small>Obróć</small></button></div>`;
}
function draw() {
  box.querySelector('[data-back]').textContent = current && from !== 'one' ? 'Wróć' : 'Zamknij';
  box.querySelector('[data-list]').hidden = !!current;
  box.querySelector('[data-one]').hidden = !current;
  if (current) html(box.querySelector('[data-one]'), large(current));
}
function choose(key) {
  const last = current;
  current = key;
  view = 0;
  draw();
  if (key) box.querySelector('[data-one]').scrollTop = 0;
  (key ? box.querySelector('[data-turn]') : box.querySelector(`[data-role="${last}"]`))?.focus({ preventScroll: !!key });
}
function back() {
  if (current && from !== 'one') { choose(null); return; }
  box.hidden = true;
  box.opener?.focus();
}

function build() {
  box = document.createElement('section');
  box.className = 'cards';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Karty postaci');
  box.innerHTML = '<header><h2>Postacie</h2><button class="btn" data-back></button></header><div class="scroll" data-list></div><div class="scroll" data-one></div>';
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if ('back' in b.dataset) back();
    else if (b.dataset.role) choose(b.dataset.role);
    else if ('turn' in b.dataset) { view = (view + 1) % 4; turn(b); }
    else if (b.dataset.step) choose(ORDER[(ORDER.indexOf(current) + Number(b.dataset.step) + ORDER.length) % ORDER.length]);
  });
  addEventListener('keydown', (e) => {
    if (box.hidden) return;
    if (e.key === 'Escape') back();
    else if (current && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) box.querySelector(`[data-step="${e.key === 'ArrowLeft' ? -1 : 1}"]`).click();
  });
  document.body.append(box);
}
function turn(b) {
  b.querySelector('.figure').style.backgroundPosition = `${view * 100 / 3}% 0`;
  b.setAttribute('aria-label', `${of(current).name} ${VIEWS[view]}. Obróć`);
}

/** Otwiera wszystkie karty albo od razu jedną, `key`. */
export function openCards(key = null) {
  if (!box) build();
  html(box.querySelector('[data-list]'), key ? '' : gallery());
  box.opener = document.activeElement;
  box.hidden = false;
  from = key ? 'one' : 'all';
  current = null;
  choose(key);
  if (!key) box.querySelector('[data-back]').focus();
}
