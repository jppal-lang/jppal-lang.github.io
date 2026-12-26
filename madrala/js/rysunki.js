// Wszystkie rysunki gry jako SVG: goście przy stole, ciotka Pelagia, pułapki i sernik.
const K = '#33202a'; // kontur
const eyes = (x1, x2, y, r = 5) => `<g class="oczy"><circle cx="${x1}" cy="${y}" r="${r}" fill="${K}"/><circle cx="${x2}" cy="${y}" r="${r}" fill="${K}"/><circle cx="${x1 + 1.6}" cy="${y - 1.8}" r="${r / 3}" fill="#fff"/><circle cx="${x2 + 1.6}" cy="${y - 1.8}" r="${r / 3}" fill="#fff"/></g>`;
const smile = (x, y, w = 9) => `<path d="M${x - w} ${y}q${w} ${w * 1.1} ${w * 2} 0" fill="none" stroke="${K}" stroke-width="3.5" stroke-linecap="round"/>`;
const cheeks = (x1, x2, y, c = '#e8637a') => `<g fill="${c}" opacity=".5"><ellipse cx="${x1}" cy="${y}" rx="6" ry="4"/><ellipse cx="${x2}" cy="${y}" rx="6" ry="4"/></g>`;
const S = `stroke="${K}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;

/** Goście: nazwa, kolor i rysunek w polu 100 × 100. */
export const GUESTS = {
  pierog: ['Pieróg', '#e9b44c', `<path d="M8 62Q12 22 50 20t42 42q-2 14-42 14T8 62z" fill="#f6dfae" ${S}/><path d="M14 56q6-6 10 1 5-8 11-1 5-8 12-1 5-8 12-1 6-8 12 0 5-7 14 2" transform="translate(0 12)" fill="none" stroke="#c99a4e" stroke-width="4" stroke-linecap="round"/><path d="M28 34q8-7 18-7" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none"/>${eyes(39, 61, 46)}${cheeks(31, 69, 54)}${smile(50, 52, 7)}`],
  ogorek: ['Ogórek', '#5fae57', `<path d="M50 6c20 0 26 20 25 44S68 95 50 95 26 74 25 50 30 6 50 6z" fill="#6cb457" ${S}/><path d="M37 18q-5 14-4 30M63 72q3-8 3-18" stroke="#a9da86" stroke-width="5" stroke-linecap="round" fill="none"/><g fill="#3d7f3a"><circle cx="58" cy="19" r="3"/><circle cx="45" cy="27" r="2.6"/><circle cx="38" cy="78" r="3"/><circle cx="56" cy="84" r="2.6"/><circle cx="64" cy="33" r="2.4"/></g>${eyes(41, 60, 46)}${cheeks(35, 66, 55, '#2f6d33')}${smile(50.5, 55)}`],
  jajko: ['Jajko', '#3fb5a3', `<path d="M50 8c20 0 33 28 33 50S70 93 50 93 17 80 17 58 30 8 50 8z" fill="#fffaf0" ${S}/><path d="M22 66q7-7 14 0t14 0 14 0 14 0" fill="none" stroke="#d8335f" stroke-width="5" stroke-linecap="round"/><path d="M27 79q6-6 12 0t12 0 12 0 10 0" fill="none" stroke="#2368b0" stroke-width="5" stroke-linecap="round"/>${eyes(40, 60, 42)}${cheeks(32, 68, 51)}${smile(50, 49)}`],
  burak: ['Burak', '#c23a72', `<path d="M50 30C44 16 32 8 24 8c2 10 8 20 20 26M50 30C52 14 62 4 72 4c0 12-6 22-18 30M50 30q-2-14 0-26" fill="#5fae57" ${S}/><path d="M50 27c26 0 38 14 36 30-2 18-22 26-29 31-3 3-4 6-7 10-3-4-4-7-7-10-7-5-27-13-29-31-2-16 10-30 36-30z" fill="#b22c63" ${S}/><path d="M24 46q4-9 14-11" stroke="#e67aa2" stroke-width="5" stroke-linecap="round" fill="none"/>${eyes(39, 61, 54)}${cheeks(30, 70, 63, '#ff9dbd')}${smile(50, 61)}`],
  grzyb: ['Grzyb', '#a9653a', `<path d="M34 50q2 20-4 34 6 10 20 10t20-10q-6-14-4-34z" fill="#fbe9cf" ${S}/><path d="M6 50Q8 10 50 9t44 41q-6 9-44 9T6 50z" fill="#9d5a31" ${S}/><path d="M20 37q6-15 22-18" stroke="#d39a68" stroke-width="6" stroke-linecap="round" fill="none"/>${eyes(42, 58, 69, 4.4)}${cheeks(37, 63, 76)}${smile(50, 75, 6)}`],
  sledz: ['Śledź', '#5b90b8', `<path d="M72 50 95 30q-5 20 0 41z" fill="#4c7fa8" ${S}/><path d="M5 51Q22 22 50 24q22 2 32 26-10 24-32 26Q22 78 5 51z" fill="#86b6d6" ${S}/><path d="M14 58q20 17 42 14 12-2 20-12-28 8-62-2z" fill="#e4f1f7"/><path d="M50 26q8-12 18-9-4 7-2 15" fill="#4c7fa8" ${S}/><path d="M50 40q6 9 0 19M61 40q6 9 0 18" stroke="#4c7fa8" stroke-width="4" fill="none" stroke-linecap="round"/>${eyes(24, 39, 45, 4.6)}${smile(30, 55, 6)}`],
  kompot: ['Kompot', '#d8523f', `<path d="M20 20h60l-7 68q-1 6-7 6H34q-6 0-7-6z" fill="#fdf5ee" fill-opacity=".85" ${S}/><path d="M24 38q13 7 26 0t26 0l-5 49q-1 4-6 4H35q-5 0-6-4z" fill="#dd5a45"/><circle cx="40" cy="79" r="7" fill="#8e1f3b"/><circle cx="58" cy="82" r="6" fill="#8e1f3b"/><path d="M20 20h60l-7 68q-1 6-7 6H34q-6 0-7-6z" fill="none" ${S}/><path d="M62 20 72 4" stroke="#2368b0" stroke-width="6" stroke-linecap="round"/>${eyes(41, 60, 52)}${cheeks(34, 67, 60, '#ffb199')}${smile(50.5, 59)}`],
  makowiec: ['Makowiec', '#7a6aa8', `<rect x="7" y="22" width="86" height="58" rx="28" fill="#e2a558" ${S}/><path d="M19 27q12-9 31-9t32 10q-3 9-9 5-5 9-11 1-6 9-12 0-6 8-12 0-7 7-10-1-7 2-9-6z" fill="#fffaf0" ${S}/><path d="M80 44q-13-4-13 8t11 9 7-10q-6-3-7 2" fill="none" stroke="#3d3550" stroke-width="4.5" stroke-linecap="round"/>${eyes(31, 50, 51)}${cheeks(24, 57, 60)}${smile(40.5, 58, 8)}`],
};
export const guest = (key, cls = '') => `<svg class="gosc ${cls}" viewBox="0 0 100 100" aria-hidden="true">${(GUESTS[key] || GUESTS.pierog)[2]}</svg>`;
export const color = (key) => (GUESTS[key] || GUESTS.pierog)[1];

/** Ciotka Pelagia. Minę zmienia klasa: mila, kpi, zla, zachwyt; „mowi” rusza ustami. */
export const PELAGIA = `<svg class="pelagia" viewBox="0 0 400 520" aria-hidden="true">
  <defs><pattern id="kwiatki" width="58" height="58" patternUnits="userSpaceOnUse" patternTransform="rotate(12)"><rect width="58" height="58" fill="#c22a63"/><g fill="#ffd9e4"><circle cx="15" cy="9" r="5"/><circle cx="22" cy="15" r="5"/><circle cx="19" cy="23" r="5"/><circle cx="11" cy="23" r="5"/><circle cx="8" cy="15" r="5"/></g><circle cx="15" cy="16" r="4.5" fill="#f0b93a"/><g fill="#7ec9b1"><ellipse cx="44" cy="43" rx="8" ry="4" transform="rotate(-30 44 43)"/><ellipse cx="38" cy="49" rx="6" ry="3" transform="rotate(35 38 49)"/></g></pattern></defs>
  <g class="tulow">
    <path d="M28 520Q30 376 118 348l82-16 82 16q88 28 90 172z" fill="url(#kwiatki)" ${S}/>
    <path d="M140 340q60 66 120 0l12 20q-24 62-72 62t-72-62z" fill="#fffaf0" ${S}/>
    <path d="M130 361q5 13 16 11 2 14 15 13 3 13 16 11 5 12 18 8 9 9 18 1 13 3 16-9 13 2 15-12 13 0 14-13 11 0 14-12" fill="none" stroke="#c9b48f" stroke-width="3"/>
    <path d="M166 296h68v44q-34 34-68 0z" fill="#efb793" ${S}/>
    <g fill="#fffdf5" stroke="#b9a27c" stroke-width="2"><circle cx="147" cy="349" r="9"/><circle cx="160" cy="365" r="10"/><circle cx="178" cy="376" r="11"/><circle cx="200" cy="380" r="12"/><circle cx="222" cy="376" r="11"/><circle cx="240" cy="365" r="10"/><circle cx="253" cy="349" r="9"/></g>
  </g>
  <g class="glowa">
    <g fill="#8d4a86" ${S}><circle cx="200" cy="66" r="58"/><circle cx="128" cy="92" r="50"/><circle cx="272" cy="92" r="50"/><circle cx="88" cy="150" r="46"/><circle cx="312" cy="150" r="46"/><circle cx="84" cy="214" r="40"/><circle cx="316" cy="214" r="40"/></g>
    <path d="M100 130Q120 60 200 60t100 70l6 60H94z" fill="#8d4a86"/>
    <g fill="none" stroke="#b980b2" stroke-width="6" stroke-linecap="round"><path d="M168 46q26-24 54-8"/><path d="M98 78q12-20 34-22"/><path d="M64 140q4-18 20-26"/><path d="M262 62q24 2 34 22"/><path d="M58 208q4-14 16-18"/><path d="M318 122q18 8 22 26"/></g>
    <path d="M200 84c66 0 96 44 96 110 0 72-42 124-96 124s-96-52-96-124c0-66 30-110 96-110z" fill="#f6c7a4" ${S}/>
    <path d="M105 168Q98 82 200 80Q302 82 295 168q-22-34-52-34-18 14-42 8-24 6-42-8-30 0-52 34z" fill="#8d4a86" ${S}/>
    <ellipse cx="140" cy="250" rx="25" ry="17" fill="#ec7a7f" opacity=".6"/><ellipse cx="260" cy="250" rx="25" ry="17" fill="#ec7a7f" opacity=".6"/>
    <g class="zrenice"><ellipse cx="156" cy="200" rx="21" ry="19" fill="#fff"/><ellipse cx="244" cy="200" rx="21" ry="19" fill="#fff"/><g class="galki" fill="#2d6a63"><circle cx="158" cy="201" r="12"/><circle cx="242" cy="201" r="12"/><g fill="${K}"><circle cx="158" cy="201" r="6.5"/><circle cx="242" cy="201" r="6.5"/></g><g fill="#fff"><circle cx="162" cy="196" r="3.6"/><circle cx="246" cy="196" r="3.6"/></g></g></g>
    <g class="powieki" fill="#7fb6c9" stroke="${K}" stroke-width="4"><path d="M133 199q3-24 24-24t23 24q-23-15-47 0z"/><path d="M220 199q2-24 23-24t24 24q-24-15-47 0z"/></g>
    <g class="okulary" fill="#fff" fill-opacity=".14" stroke="#c98a1b" stroke-width="7"><path d="M118 184q38-20 72 4 2 42-34 42-38 0-38-46z"/><path d="M282 184q-38-20-72 4-2 42 34 42 38 0 38-46z"/><path d="M190 194q10-8 20 0" fill="none"/></g>
    <g class="brwi" fill="none" stroke="#5e2c59" stroke-width="8" stroke-linecap="round"><path class="lewa" d="M130 164q22-16 46-6"/><path class="prawa" d="M224 158q24-10 46 6"/></g>
    <path d="M198 206q-16 32 0 36 10 3 16-4" fill="none" stroke="#c98260" stroke-width="6" stroke-linecap="round"/>
    <circle cx="248" cy="270" r="4" fill="#7a4632"/>
    <g class="usta">
      <path class="u-mila" d="M162 266q38 34 76 0-38 8-76 0z" fill="#c21f4e" ${S}/>
      <path class="u-kpi" d="M168 280q34 10 66-14" fill="none" stroke="#c21f4e" stroke-width="10" stroke-linecap="round"/>
      <path class="u-zla" d="M166 286q34-26 68 0" fill="none" stroke="#c21f4e" stroke-width="10" stroke-linecap="round"/>
      <g class="u-mowi"><ellipse cx="200" cy="277" rx="27" ry="18" fill="#6b1030" stroke="#c21f4e" stroke-width="8"/><path d="M181 268q19-7 38 0l-3 5h-32z" fill="#fff"/><ellipse cx="200" cy="288" rx="13" ry="5" fill="#ef7f8d"/></g>
    </g>
    <g fill="#f0b93a" ${S}><circle cx="98" cy="246" r="13"/><circle cx="302" cy="246" r="13"/></g>
  </g></svg>`;

export const CAT = `<svg viewBox="0 0 240 200" aria-hidden="true"><path class="ogon" d="M196 160q44-8 36-62-3-18-15-12t-6 20q4 28-24 30" fill="#e08a3c" ${S}/><path d="M34 190q-10-92 82-98 92 6 86 98z" fill="#ee9b49" ${S}/><path d="M56 52 48 6l38 22q22-7 46 0l38-22-6 46q10 58-52 62-66-4-56-62z" fill="#ee9b49" ${S}/><path d="M60 36 56 18l15 10zM158 36l6-18-16 10z" fill="#f6b9b2"/><path d="M108 28v17M94 31l3 13M122 31l-3 13M186 130q-16-2-24 4M190 148q-16-3-26 3M42 132q12-3 20 4M36 150q14-3 24 4" stroke="#b9621f" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M74 62q10-9 20 0M124 62q10-9 20 0" stroke="${K}" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M101 76h16l-8 9z" fill="#d8536b" ${S}/><path d="M109 85q-3 10-14 7M109 85q3 10 14 7" stroke="${K}" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M38 72l26 4M36 88l28-4M180 72l-26 4M182 88l-28-4" stroke="${K}" stroke-width="3" stroke-linecap="round"/><g fill="#fff3df" ${S}><ellipse cx="88" cy="186" rx="22" ry="12"/><ellipse cx="146" cy="186" rx="22" ry="12"/></g></svg>`;
export const UNCLE = `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M10 100q4-26 40-26t40 26z" fill="#3f6fa3" ${S}/><circle cx="50" cy="46" r="32" fill="#f3b98f" ${S}/><path d="M19 38q2 12 6 14M81 38q-2 12-6 14" stroke="#8b8b8b" stroke-width="8" stroke-linecap="round"/>${eyes(40, 60, 42, 4)}<circle cx="50" cy="52" r="7" fill="#e2776c"/><path d="M27 64q12-12 23-5 11-7 23 5-12 6-23 0-11 6-23 0z" fill="#8b8b8b" ${S}/></svg>`;
export const CHEESECAKE = `<svg class="sernik" viewBox="0 0 160 130" aria-hidden="true"><ellipse cx="80" cy="112" rx="76" ry="15" fill="#fff" ${S}/><ellipse cx="80" cy="109" rx="56" ry="8" fill="#dfe9ee"/><path d="M22 64 128 34l12 22v44H22z" fill="#ffe7a3" ${S}/><path d="M22 92h118v14H22z" fill="#b9733a" ${S}/><path d="M22 64 100 22q24-2 40 34z" fill="#d98a3a" ${S}/><path d="M36 60 100 34q14 0 24 14" stroke="#f3b566" stroke-width="5" fill="none" stroke-linecap="round"/><g fill="#7a3b1c"><circle cx="50" cy="78" r="4"/><circle cx="84" cy="70" r="4"/><circle cx="112" cy="82" r="4"/></g><circle cx="102" cy="22" r="12" fill="#d8335f" ${S}/><path d="M102 11q2-9 12-9" stroke="#4d8c3c" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`;

const plate = (inner) => `<svg viewBox="0 0 100 100" aria-hidden="true">${inner}</svg>`;
export const TRAP_ART = {
  rosol: plate(`<path d="M34 34q-8-9 0-17M50 32q-8-10 0-20M66 34q-8-9 0-17" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M8 48h84q-2 34-26 42H34Q10 82 8 48z" fill="#fff" ${S}/><ellipse cx="50" cy="48" rx="42" ry="11" fill="#f0b93a" ${S}/><circle cx="38" cy="47" r="4" fill="#e2712b"/><circle cx="58" cy="50" r="4" fill="#e2712b"/><path d="M46 45q8-5 14 0" stroke="#5fae57" stroke-width="3" fill="none"/>`),
  obrus: plate(`<path d="M10 24h80l4 56q-7 10-14 0-7 10-15 0-7 10-15 0-7 10-15 0-7 10-15 0-7 10-14 0z" fill="#fff" ${S}/><path d="M22 24v56M50 24v56M78 24v56M8 42h84M7 62h86" stroke="#d8335f" stroke-width="8" opacity=".65"/><path d="M10 24h80" ${S}/>`),
  kot: CAT, wujek: UNCLE,
  okulary: plate(`<g fill="#cfe8f2" ${S}><circle cx="28" cy="54" r="20"/><circle cx="72" cy="54" r="20"/></g><path d="M48 52q2-5 4 0M9 48 4 34M91 48l5-14" fill="none" ${S}/><path d="M19 48q4-8 12-8M63 48q4-8 12-8" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none"/>`),
  talerze: plate(`<circle cx="32" cy="36" r="24" fill="#fff" ${S}/><circle cx="32" cy="36" r="13" fill="#cfe0f0"/><circle cx="68" cy="66" r="24" fill="#fff" ${S}/><circle cx="68" cy="66" r="13" fill="#f6d0dc"/><path d="M66 14q18 2 20 18l-8-5m8 5 5-9M34 88Q16 86 14 70l8 5m-8-5-5 9" fill="none" ${S}/>`),
  galareta: plate(`<ellipse cx="50" cy="84" rx="44" ry="10" fill="#fff" ${S}/><path d="M18 80q4-52 18-56 14-6 28 0 14 4 18 56-32 10-64 0z" fill="#ef6d7f" fill-opacity=".9" ${S}/><path d="M36 30q-6 20-7 46M64 30q6 20 7 46M50 26v54" stroke="#b92f4f" stroke-width="3" opacity=".5"/><path d="M34 36q4-6 12-7" stroke="#ffd2d8" stroke-width="5" stroke-linecap="round" fill="none"/>`),
};
