// Wioska na ekranie TV: malowany plac, a na nim SVG 1600×900 z chatami. Każdy gracz ma chatę; po odpadnięciu gaśnie,
// a imię zapala się na dzwonnicy. Porę dnia ustawia CSS (body[data-phase]): przenikanie dwóch obrazów i barwa.
import { esc, html } from './dom.js';

const art = (name) => new URL(`../sceny/${name}.webp`, import.meta.url).href;

/** Miejsca domów: do 7 graczy jeden rząd, więcej to dwa rzędy z głębią. */
export function spots(n) {
  const row = (count, x0, x1, y, k) => Array.from({ length: count }, (_, i) => ({ x: x0 + (x1 - x0) * ((i + 0.5) / count), y: y + (i % 2 ? 8 : -6), k: Math.min(k, (x1 - x0) / count / 172) }));
  if (n <= 7) return row(n, 30, 1210, 742, 1.12);
  const back = Math.floor(n / 2);
  return [...row(back, 70, 1190, 552, 0.8), ...row(n - back, 46, 1236, 770, 1)];
}

const look = (p, marked) => `house ${p.alive ? 'on' : 'off'} ${marked ? 'marked' : ''} ${p.bot ? 'bot' : ''} ${p.empty ? 'empty' : ''}`;
const tally = (badge) => (badge ? `<circle cx="72" cy="-132" r="27"/><text x="72" y="-121">${badge}</text>` : '');

/** Chata: podstawa w (0, 0), szerokość 190. Oba obrazy leżą na sobie, więc gaśnięcie to zwykłe przenikanie. */
function house(p, { x, y, k }, i, badge, marked) {
  const long = p.name.length > 11 ? ' textLength="150" lengthAdjust="spacingAndGlyphs"' : '';
  return `<g class="${look(p, marked)}" transform="translate(${x.toFixed(0)} ${y}) scale(${k})"><g class="hut">
    <ellipse class="ground" cy="0" rx="98" ry="15"/><ellipse class="ground-glow" cy="4" rx="104" ry="20"/>
    <image class="dark" href="${art('chata-ciemna')}" x="-95" y="-178" width="190" height="190"/>
    <image class="lit" href="${art('chata-swiatlo')}" x="-95" y="-178" width="190" height="190"/>
    <g class="panes"><circle cx="-47" cy="-56" r="26"/><circle cx="47" cy="-56" r="26"/></g>
    ${p.name ? `<g class="sign"><path d="M-82,4l6,-3h152l6,3l-2,15l3,16l-7,3h-150l-8,-3l3,-16z"/><text y="29"${long}>${esc(p.name)}</text></g>` : ''}
    ${p.label ? `<text class="secret ${p.evil ? 'evil' : ''}" y="-150">${p.label}</text>` : ''}<g class="badge">${tally(badge)}</g>
  </g></g>`;
}

/** Wieś na telefonie: siatka domów zamiast szerokiego krajobrazu. */
export function villageGrid(players, { badges = {}, marked = null } = {}) {
  return players.map((p, i) => `<svg viewBox="-100 -182 200 226" role="img" aria-label="${esc(p.name)}${p.alive ? '' : ', na dzwonnicy'}">${house(p, { x: 0, y: 0, k: 1 }, i, badges[p.id], marked === p.id)}</svg>`).join('');
}

/** Imiona na dzwonnicy: tabliczki na malowanej wieży, do 6 w jednej kolumnie, dalej w dwóch. */
function belfry(dead) {
  const two = dead.length > 6;
  const w = two ? 118 : 176;
  return dead.map((p, i) => {
    const x = TOWER.x + (two ? (i % 2 ? 63 : -63) : 0);
    const y = TOWER.y + (two ? Math.floor(i / 2) : i) * 48;
    return `<g class="soul" transform="translate(${x} ${y})"><rect x="${-w / 2}" width="${w}" height="38" rx="4"/><text y="27"${p.name.length > (two ? 8 : 13) ? ` textLength="${w - 14}" lengthAdjust="spacingAndGlyphs"` : ''}>${esc(p.name)}</text></g>`;
  }).join('');
}
/** Środek drzwi wieży na obrazach plac-noc i plac-dzien, w pikselach sceny. */
const TOWER = { x: 1418, y: 432 };

export function drawBackdrop(svg) {
  svg.innerHTML = `<defs><radialGradient id="pane"><stop stop-color="#ffb64d" stop-opacity=".75"/><stop offset="1" stop-color="#ff9a2e" stop-opacity="0"/></radialGradient>
    <radialGradient id="shade" cx=".12" cy="0" r=".62"><stop stop-color="#060d12" stop-opacity=".78"/><stop offset=".55" stop-color="#060d12" stop-opacity=".5"/><stop offset="1" stop-color="#060d12" stop-opacity="0"/></radialGradient></defs>
    <image class="night" href="${art('plac-noc')}" width="1600" height="900" preserveAspectRatio="xMidYMid slice"/>
    <image class="daylight" href="${art('plac-dzien')}" width="1600" height="900" preserveAspectRatio="xMidYMid slice"/>
    <rect class="tint" width="1600" height="900"/><rect width="1600" height="900" fill="url(#shade)"/><g id="village"></g>`;
}

/** Rysuje chaty i imiona na dzwonnicy. badges: {id: liczba głosów}, marked: wskazana osoba. Te same domy tylko zmieniają stan, więc światła gasną płynnie. */
export function drawVillage(svg, players, { badges = {}, marked = null } = {}) {
  const at = spots(players.length);
  const g = svg.querySelector('#village');
  const key = players.map((p) => p.id + p.name + !!p.bot + (p.label || '')).join('|');
  if (g._key !== key) {
    const before = g._ids;
    g._key = key;
    g._ids = new Set(players.map((p) => p.id));
    g.innerHTML = players.map((p, i) => house(p, at[i], i, badges[p.id], marked === p.id)).join('') + '<g class="souls"></g>';
    if (before) players.forEach((p, i) => { if (!before.has(p.id)) g.children[i].classList.add('new'); });
  } else {
    players.forEach((p, i) => {
      const h = g.children[i];
      const cls = look(p, marked === p.id);
      if (h._cls !== cls) { h._cls = cls; h.setAttribute('class', cls); }
      html(h.querySelector('.badge'), tally(badges[p.id]));
    });
  }
  html(g.lastElementChild, belfry(players.filter((p) => !p.alive)));
}
