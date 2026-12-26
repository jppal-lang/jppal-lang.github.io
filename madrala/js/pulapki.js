// Pułapki na telefonie ofiary. Każda zasłania albo utrudnia pole odpowiedzi, dopóki gracz sobie z nią nie poradzi.
import { TRAPS } from './silnik.js';
import { CAT, UNCLE } from './rysunki.js';

const TALES = ['A za moich czasów…', 'Bo widzisz, w wojsku…', 'Znasz ten kawał?', 'Szwagier mówił, że…', 'Ile to auto pali?', 'A pamiętasz, jak…', 'Ja się nie znam, ale…'];
const el = (cls, inner = '') => Object.assign(document.createElement('div'), { className: cls, innerHTML: inner });
const buzz = () => navigator.vibrate?.(20);
const mix = (a) => a.map((x) => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);

const SET = {
  rosol(box, done) {
    const c = document.createElement('canvas');
    c.className = 'para';
    box.append(c);
    const w = c.width = Math.max(1, box.clientWidth); const h = c.height = Math.max(1, box.clientHeight);
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#e9e3cf'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,255,255,${0.15 + Math.random() * 0.3})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 12 + Math.random() * 50, 0, 7); g.fill(); }
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(240,185,58,.55)'; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 3 + Math.random() * 9, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'destination-out';
    g.lineWidth = Math.max(46, w * 0.15); g.lineCap = 'round';
    let last = null; let moves = 0;
    const at = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * w / r.width, (e.clientY - r.top) * h / r.height]; };
    c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); last = at(e); };
    c.onpointermove = (e) => {
      if (!last) return;
      const p = at(e);
      g.beginPath(); g.moveTo(...last); g.lineTo(...p); g.stroke();
      last = p;
      if (++moves % 8) return;
      const d = g.getImageData(0, 0, w, h).data;
      let clear = 0; let all = 0;
      for (let i = 3; i < d.length; i += 4 * 97) { all++; if (d[i] < 40) clear++; }
      if (clear / all > 0.62) { c.remove(); done(); }
    };
    c.onpointerup = c.onpointercancel = () => { last = null; };
  },
  obrus(box, done) {
    let left = 2;
    for (let i = 0; i < 2; i++) {
      const cloth = el('obrus o' + i, '<span>Ciągnij w dół</span>');
      box.append(cloth);
      let from = null;
      cloth.onpointerdown = (e) => { cloth.setPointerCapture(e.pointerId); from = e.clientY; cloth.style.transition = 'none'; };
      cloth.onpointermove = (e) => { if (from != null) cloth.style.transform = `translateY(${Math.max(0, e.clientY - from)}px)`; };
      cloth.onpointerup = cloth.onpointercancel = (e) => {
        if (from == null) return;
        const far = e.clientY - from > Math.min(130, box.clientHeight * 0.3);
        from = null;
        cloth.style.transition = '';
        cloth.style.transform = far ? `translateY(${innerHeight}px)` : '';
        if (far) { buzz(); cloth.style.pointerEvents = 'none'; setTimeout(() => cloth.remove(), 350); if (!--left) done(); }
      };
    }
  },
  kot(box, done) {
    const cat = document.createElement('button');
    cat.type = 'button'; cat.className = 'kot'; cat.innerHTML = CAT; cat.setAttribute('aria-label', 'Kot. Stukaj, aż sobie pójdzie.');
    box.append(cat);
    const spots = mix([8, 32, 56, 72]);
    let taps = 0;
    const sit = () => { cat.style.top = spots[Math.floor(taps / 3) % 4] + '%'; };
    sit();
    cat.onclick = () => {
      buzz();
      taps++;
      cat.classList.remove('pac'); void cat.offsetWidth; cat.classList.add('pac');
      if (taps >= 9) { cat.classList.add('ucieka'); cat.disabled = true; setTimeout(() => cat.remove(), 400); done(); } else sit();
    };
  },
  wujek(box, done) {
    let left = 6;
    mix(TALES).slice(0, left).forEach((t, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'dym'; b.innerHTML = `${UNCLE}<span>${t}</span><i aria-hidden="true">×</i>`;
      b.style.top = [2, 18, 34, 50, 66, 80][i] + '%';
      b.style.marginLeft = (i % 2 ? 4 : 0) + '%';
      b.onclick = () => { buzz(); b.remove(); if (!--left) done(); };
      box.append(b);
    });
  },
  okulary(box, done, field) {
    const goal = 20 + Math.random() * 65;
    const row = el('ostrosc', '<label for="ostrosc">Złap ostrość</label><input id="ostrosc" type="range" min="0" max="100" value="0">');
    field.after(row);
    const input = row.querySelector('input');
    const look = () => {
      const off = Math.abs(input.value - goal);
      field.style.setProperty('--blur', off < 5 ? '0px' : `${Math.min(14, 3 + off / 6)}px`);
      if (off < 5) { buzz(); input.disabled = true; row.remove(); done(); }
    };
    input.oninput = look;
    field.classList.add('rozmyte');
    look();
    return () => { row.remove(); field.classList.remove('rozmyte'); };
  },
  talerze(box, done, field) {
    let n = 0;
    const list = () => [...field.querySelectorAll('[data-i]')];
    const swap = () => {
      const was = new Map(list().map((b) => [b, b.getBoundingClientRect().top]));
      mix([0, 1, 2, 3]).forEach((o, i) => { if (list()[i]) list()[i].style.order = o; });
      for (const b of list()) b.animate([{ transform: `translateY(${was.get(b) - b.getBoundingClientRect().top}px)` }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
      if (++n >= 9) { clearInterval(timer); done(); }
    };
    const timer = setInterval(swap, 1100);
    swap();
    return () => clearInterval(timer);
  },
  galareta(box, done, field) { field.classList.add('galareta'); return () => field.classList.remove('galareta'); },
};

/** Zakłada pułapki na pole. `field` to lista odpowiedzi, `box` leży nad pytaniem i odpowiedziami. Zwraca funkcję sprzątającą. */
export function spring(kinds, box, field, note) {
  const open = new Set(kinds);
  const say = () => { note.textContent = [...open].map((k) => TRAPS[k].hint).join('. '); note.hidden = !open.size; };
  const clean = kinds.map((k) => SET[k](box, () => { open.delete(k); say(); }, field));
  say();
  return () => { clean.forEach((f) => f?.()); box.replaceChildren(); note.hidden = true; };
}
