// Wioska na ekranie TV: jeden rysunek SVG 1600×900. Każdy gracz ma dom; po odpadnięciu dom gaśnie,
// a jego imię zapala się na dzwonnicy. Kolory pory dnia ustawia CSS (body[data-phase]).
import { esc } from './dom.js';

const rnd = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

function stars() {
  const r = rnd(77);
  let s = '';
  for (let i = 0; i < 130; i++) s += `<circle cx="${(r() * 1600).toFixed(0)}" cy="${(r() * 400).toFixed(0)}" r="${(0.6 + r() * 1.5).toFixed(1)}" opacity="${(0.25 + r() * 0.7).toFixed(2)}"/>`;
  return `<g class="stars" fill="#fff6dc">${s}</g>`;
}

function spruce(x, y, h, cls = 'tree') {
  let d = '';
  for (let i = 0; i < 4; i++) {
    const top = y - h + i * h * 0.2;
    const w = h * (0.13 + i * 0.075);
    d += `M${x},${top}L${x + w},${top + h * 0.34}Q${x},${top + h * 0.27} ${x - w},${top + h * 0.34}Z`;
  }
  return `<g class="${cls}"><path d="M${x - h * 0.03},${y}h${h * 0.06}v${-h * 0.15}h${-h * 0.06}z"/><path d="${d}"/></g>`;
}

function forest(seed, y, n, min, max, cls) {
  const r = rnd(seed);
  let s = '';
  for (let i = 0; i < n; i++) s += spruce((i + r()) * (1600 / n), y + r() * 14, min + r() * (max - min), cls);
  return s;
}

/** Miejsca domów: do 7 graczy jeden rząd, więcej to dwa rzędy z głębią. */
export function spots(n) {
  const row = (count, x0, x1, y, k) => Array.from({ length: count }, (_, i) => ({ x: x0 + (x1 - x0) * ((i + 0.5) / count), y: y + (i % 2 ? 8 : -6), k }));
  if (n <= 7) return row(n, 30, 1210, 742, 1.12);
  const back = Math.floor(n / 2);
  return [...row(back, 70, 1190, 578, 0.8), ...row(n - back, 46, 1236, 764, 1)];
}

function house(p, { x, y, k }, i, badge, marked) {
  const warm = 0.5 + ((i * 37) % 10) / 20;
  return `<g class="house ${p.alive ? 'on' : 'off'} ${marked ? 'marked' : ''} ${p.bot ? 'bot' : ''}" transform="translate(${x.toFixed(0)} ${y}) scale(${k})">
    <ellipse class="ground-glow" cx="0" cy="6" rx="92" ry="17" style="--w:${warm}"/>
    <path class="smoke" d="M33,-128c-9,-14 11,-20 2,-36c-8,-13 9,-21 4,-36" style="animation-delay:-${i * 0.7}s"/>
    <path class="brick" d="M25,-124h17v38h-17z"/><path class="snowcap" d="M22,-127h23v7h-23z"/>
    <path class="wall" d="M-56,-62h112v62h-112z"/>
    <path class="logs" d="M-56,-50h112M-56,-37h112M-56,-24h112M-56,-11h112"/>
    <path class="gable" d="M-56,-62L0,-108L56,-62z"/>
    <path class="roof" d="M0,-122L-74,-55L-64,-48L0,-105L64,-48L74,-55z"/>
    <path class="snowcap" d="M0,-126L-76,-57Q-68,-52 -60,-60Q-46,-68 -36,-79Q-18,-90 0,-107Q18,-90 34,-81Q48,-70 58,-60Q68,-51 76,-57z"/>
    <path class="door" d="M-12,-40h24v40h-24z"/><circle cx="7" cy="-19" r="2" class="knob"/>
    <g class="win"><path d="M-46,-45h25v24h-25zM21,-45h25v24h-25zM-8,-84h16v15h-16z"/></g>
    <path class="frames" d="M-46,-45h25v24h-25zM-33.500,-45v24M-46,-33h25M21,-45h25v24h-25zM33.500,-45v24M21,-33h25M-8,-84h16v15h-16z"/>
    <path class="boards" d="M-49,-24l31,-18M-49,-42l31,18M18,-24l31,-18M18,-42l31,18"/>
    <path class="drift" d="M-78,8Q-60,-9 -34,2Q0,-6 30,2Q58,-9 80,8z"/>
    ${p.name ? `<g class="sign"><rect x="-74" y="6" width="148" height="32" rx="5"/><text y="30" textLength="${p.name.length > 10 ? 136 : ''}" lengthAdjust="spacingAndGlyphs">${esc(p.name)}</text></g>` : ''}
    ${badge ? `<g class="badge"><circle cx="66" cy="-104" r="25"/><text x="66" y="-94">${badge}</text></g>` : ''}
  </g>`.replace(' textLength="" lengthAdjust="spacingAndGlyphs"', '');
}

/** Wieś na telefonie: siatka domów zamiast szerokiego krajobrazu. */
export function villageGrid(players, { badges = {}, marked = null } = {}) {
  return players.map((p, i) => `<svg viewBox="-82 -168 172 214" role="img" aria-label="${esc(p.name)}${p.alive ? '' : ', na dzwonnicy'}">${house(p, { x: 0, y: 0, k: 1 }, i, badges[p.id], marked === p.id)}</svg>`).join('');
}

function belfry(dead) {
  // Do 12 imion w dwóch kolumnach okienek.
  const cells = dead.map((p, i) => {
    const x = dead.length > 6 ? (i % 2 ? 58 : -58) : 0;
    const row = dead.length > 6 ? Math.floor(i / 2) : i;
    const w = dead.length > 6 ? 108 : 180;
    return `<g class="soul" transform="translate(${x} ${-318 + row * 50})"><rect x="${-w / 2}" y="0" width="${w}" height="38" rx="4"/><text y="27" ${p.name.length > (w > 150 ? 13 : 7) ? `textLength="${w - 12}" lengthAdjust="spacingAndGlyphs"` : ''}>${esc(p.name)}</text></g>`;
  }).join('');
  return `<g class="belfry" transform="translate(1410 742) scale(.88)">
    <path class="wall" d="M-122,0L-108,-345H108L122,0z"/>
    <path class="logs" d="M-90,0L-80,-345M-60,0L-53,-345M-30,0L-27,-345M0,0V-345M30,0L27,-345M60,0L53,-345M90,0L80,-345"/>
    <path class="roof" d="M-136,-340L-84,-392H84L136,-340z"/><path class="snowcap" d="M-140,-338L-86,-398H86L140,-338Q120,-350 98,-346Q60,-358 20,-348Q-30,-358 -70,-347Q-110,-352 -140,-338z"/>
    <path class="hollow" d="M-70,-392h140v-92h-140z"/><path class="posts" d="M-72,-392v-92M-24,-392v-92M24,-392v-92M72,-392v-92"/>
    <g class="bell"><path d="M0,-482v10M-27,-408Q-19,-418 -19,-442Q-19,-470 0,-470Q19,-470 19,-442Q19,-418 27,-408z"/><circle cy="-403" r="6"/></g>
    <path class="roof" d="M-92,-480L0,-610L92,-480z"/><path class="snowcap" d="M-96,-477L0,-618L96,-477Q80,-490 66,-486Q44,-520 22,-552L0,-590L-24,-548Q-48,-512 -64,-487Q-82,-489 -96,-477z"/>
    <path class="cock" d="M0,-616v-34M-14,-646q4,-14 14,-8q10,-14 18,-4l-6,4q0,14 -14,14q-12,0 -12,-6z"/>
    ${cells}
    <path class="drift" d="M-150,8Q-110,-16 -60,-2Q0,-12 60,-2Q110,-16 152,8z"/>
  </g>`;
}

export function drawBackdrop(svg) {
  svg.innerHTML = `<defs>
    <linearGradient id="sky" x2="0" y2="1"><stop class="s1"/><stop class="s2" offset=".55"/><stop class="s3" offset="1"/></linearGradient>
    <linearGradient id="snow" x2="0" y2="1"><stop class="n1"/><stop class="n2" offset="1"/></linearGradient>
    <radialGradient id="halo"><stop stop-color="#fff3cf" stop-opacity=".55"/><stop offset=".35" stop-color="#fff3cf" stop-opacity=".16"/><stop offset="1" stop-color="#fff3cf" stop-opacity="0"/></radialGradient>
    <radialGradient id="glow"><stop stop-color="#ffc45c" stop-opacity=".95"/><stop offset="1" stop-color="#ffb03a" stop-opacity="0"/></radialGradient>
    <linearGradient id="mist" x2="0" y2="1"><stop class="m" stop-opacity="0"/><stop class="m" offset="1" stop-opacity=".85"/></linearGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#sky)"/>${stars()}
  <g class="orb"><circle cx="1130" cy="150" r="230" fill="url(#halo)"/><circle cx="1130" cy="150" r="54" class="disc"/><g class="craters"><circle cx="1112" cy="138" r="11"/><circle cx="1143" cy="168" r="15"/><circle cx="1146" cy="128" r="6"/></g></g>
  <path class="hill h1" d="M0,440Q220,350 470,410T930,380T1330,400T1600,360V900H0z"/>
  ${forest(5, 462, 46, 50, 100, 'tree far')}
  <rect y="370" width="1600" height="130" fill="url(#mist)"/>
  <path class="hill h2" d="M0,480Q300,430 640,470T1240,455T1600,470V900H0z"/>
  <path class="hill h3" d="M0,640Q360,585 800,625T1600,600V900H0z"/>
  <g id="village"></g>
  ${spruce(-44, 860, 250)}${spruce(1592, 850, 270)}${spruce(1250, 640, 120)}
  <path class="hill h4" d="M0,838Q420,806 860,832T1600,812V900H0z"/>`;
}

/** Rysuje domy i dzwonnicę. badges: {id: liczba głosów}, marked: wskazana osoba. */
export function drawVillage(svg, players, { badges = {}, marked = null } = {}) {
  const at = spots(players.length);
  const markup = belfry(players.filter((p) => !p.alive)) + players.map((p, i) => house(p, at[i], i, badges[p.id], marked === p.id)).join('');
  const g = svg.querySelector('#village');
  if (g._html !== markup) { g._html = markup; g.innerHTML = markup; }
}
