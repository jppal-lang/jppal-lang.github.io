// Zasady gry „Mądrala przy stole”. Czysta logika: bez ekranu, sieci i zegara (czas `now` podaje telewizor).
import { QUESTIONS, CATEGORIES, PAIRS, ORDERS } from './pytania.js';

export const MAX_PLAYERS = 8;
export const MIN_PLAYERS = 2;
export const AVATARS = ['pierog', 'ogorek', 'jajko', 'burak', 'grzyb', 'sledz', 'kompot', 'makowiec'];

/** Pułapki. `hint` widzi ofiara, `desc` ten, kto wybiera. */
export const TRAPS = {
  rosol: { name: 'Rosół', desc: 'Zaparuje cały ekran', hint: 'Przetrzyj ekran palcem' },
  obrus: { name: 'Obrus', desc: 'Zakryje odpowiedzi', hint: 'Ściągnij obrusy w dół' },
  kot: { name: 'Kot na stole', desc: 'Usiądzie na odpowiedzi', hint: 'Stukaj w kota, aż sobie pójdzie' },
  wujek: { name: 'Wujek opowiada', desc: 'Zasypie dymkami', hint: 'Zamknij dymki wujka' },
  okulary: { name: 'Okulary babci', desc: 'Rozmaże litery', hint: 'Przesuń suwak i złap ostrość' },
  talerze: { name: 'Zamiana talerzy', desc: 'Odpowiedzi będą się przesiadać', hint: 'Uważaj, odpowiedzi się przesiadają' },
  galareta: { name: 'Galareta', desc: 'Przyciski będą się trząść', hint: 'Stuknij odpowiedź trzy razy' },
};

/** Przebieg gry. `levels` to poziomy kolejnych pytań, `cap` to najwięcej pułapek na jedną osobę. */
export const PLAN = [
  { key: 'przystawki', name: 'Przystawki', kind: 'quiz', levels: [1, 1, 1, 2], base: 500, cap: 0, about: 'Cztery pytania na rozgrzewkę. Im szybciej, tym więcej punktów.' },
  { key: 'danie', name: 'Danie główne', kind: 'quiz', levels: [1, 2, 2, 2, 2], base: 500, cap: 1, about: 'Przed każdym pytaniem podrzucasz komuś pułapkę.' },
  { key: 'sprzatanie', name: 'Sprzątanie ze stołu', kind: 'sweep', levels: ['pairs', 'order'], base: 100, cap: 0, about: 'Łącz pary i układaj po kolei. Liczy się czas.' },
  { key: 'dokladka', name: 'Dokładka', kind: 'quiz', levels: [2, 2, 3, 3], base: 750, cap: 3, about: 'Trudniejsze pytania, a pułapki mogą spaść aż trzy naraz.' },
  { key: 'wyscig', name: 'Wyścig po sernik', kind: 'race', levels: [1, 2, 1, 2, 1, 2, 2, 1, 2, 2, 3, 3], base: 0, cap: 0, about: 'Punkty dają przewagę na starcie. Kto pierwszy dotrze do sernika, ten wygrywa.' },
];
export const TRACK = 16; // pól do sernika
export const HEAD_START = 5; // przewaga najlepszego na starcie wyścigu
export const TIMES = { vote: 12000, trap: 18000, answer: 20000, race: 14000, sweep: 45000, foryBonus: 10000, block: 1500, away: 25000 };
export const BRIBE = 150; // za skuteczną pułapkę

const shuffle = (list, rng) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
const byId = (s, id) => s.players.find((p) => p.id === id);
export const round = (s) => PLAN[s.round];

export const newState = () => ({ phase: 'lobby', round: -1, step: -1, players: [], used: [], ends: null, began: null, left: null });

// ——— Poczekalnia ———
export function join(s, id, { name, av, fory }, now = 0) {
  const clean = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 14);
  let p = byId(s, id);
  if (!clean || (!p && (s.phase !== 'lobby' || s.players.length >= MAX_PLAYERS))) return false;
  if (p && s.phase !== 'lobby') return false;
  const taken = s.players.filter((x) => x.id !== id).map((x) => x.av);
  const face = AVATARS.includes(av) && !taken.includes(av) ? av : p?.av && !taken.includes(p.av) ? p.av : AVATARS.find((a) => !taken.includes(a));
  if (!p) { p = { id, score: 0, pos: 0, seen: now }; s.players.push(p); }
  Object.assign(p, { name: clean, av: face, fory: !!fory });
  return true;
}
export function leave(s, id) {
  if (s.phase !== 'lobby' || !byId(s, id)) return false;
  s.players = s.players.filter((p) => p.id !== id);
  return true;
}
export const canStart = (s) => s.phase === 'lobby' && s.players.length >= MIN_PLAYERS;
/** Ta sama ekipa gra jeszcze raz. Zadane pytania zostają zapamiętane. */
export function again(s) {
  const players = s.players.map(({ id, name, av, fory, seen }) => ({ id, name, av, fory, seen, score: 0, pos: 0 }));
  return { ...newState(), players, used: s.used };
}
/** Kto milczy dłużej niż 25 sekund, na tego nie czekamy. */
export const present = (s, now) => s.players.filter((p) => now - (p.seen || 0) < TIMES.away);

// ——— Przebieg ———
function clock(s, ms, now) { s.began = now; s.ends = now + ms; }
function enter(s, phase) { s.phase = phase; s.ends = s.began = null; }

export function start(s) { if (!canStart(s)) return false; enter(s, 'intro'); return true; }

function draw(s, cat, level, rng) {
  const pool = QUESTIONS.filter((q) => (!cat || q.cat === cat));
  // najpierw nowe pytania z tego poziomu, potem nowe z sąsiednich, na końcu najdawniej zadane
  const fresh = pool.filter((q) => !s.used.includes(q.id));
  for (const d of [0, 1, 2]) {
    const fit = fresh.filter((q) => Math.abs(q.level - level) === d);
    if (fit.length) return shuffle(fit, rng)[0];
  }
  return [...pool].sort((a, b) => s.used.lastIndexOf(a.id) - s.used.lastIndexOf(b.id))[0];
}
function serve(s, cat, rng) {
  const q = draw(s, cat, round(s).levels[s.step], rng);
  s.used = [...s.used.filter((x) => x !== q.id), q.id];
  const order = shuffle([0, 1, 2, 3], rng);
  s.q = { cat: q.cat, text: q.text, options: order.map((i) => q.options[i]), good: order.indexOf(0) };
  s.q.hide = shuffle([0, 1, 2, 3].filter((i) => i !== s.q.good), rng)[0]; // tej złej odpowiedzi nie dostają fory
  s.answers = {};
  enter(s, 'read');
}
function openVote(s, rng, now) {
  const last = s.q?.cat;
  s.menu = shuffle(Object.keys(CATEGORIES).filter((c) => c !== last), rng).slice(0, 4);
  s.votes = {};
  enter(s, 'vote');
  clock(s, TIMES.vote, now);
}
function openTraps(s, rng, now) {
  s.offers = Object.fromEntries(s.players.map((p) => [p.id, shuffle(Object.keys(TRAPS), rng).slice(0, 3)]));
  s.traps = [];
  s.passed = [];
  enter(s, 'trap');
  clock(s, TIMES.trap, now);
}
function serveSweep(s, rng) {
  const kind = round(s).levels[s.step];
  const bank = kind === 'pairs' ? PAIRS : ORDERS;
  const free = bank.filter(([title]) => !s.used.includes(title));
  const [title, rows] = shuffle(free.length ? free : bank, rng)[0];
  s.used = [...s.used.filter((x) => x !== title), title];
  const seat = shuffle([0, 1, 2, 3, 4], rng); // miejsce na ekranie → numer właściwy
  s.task = kind === 'pairs'
    ? { kind, title, left: rows.map((r) => r[0]), right: seat.map((i) => rows[i][1]), key: seat }
    : { kind, title, items: seat.map((i) => rows[i]), key: seat };
  s.done = Object.fromEntries(s.players.map((p) => [p.id, []])); // zaliczone miejsca
  s.block = {};
  s.finish = {};
  enter(s, 'show');
}
function nextStep(s, rng, now) {
  const r = round(s);
  s.traps = [];
  s.step++;
  const over = r.kind === 'race' ? s.players.some((p) => p.pos >= TRACK) || s.step >= r.levels.length : s.step >= r.levels.length;
  if (over) {
    if (s.round === PLAN.length - 1) { enter(s, 'end'); return; }
    s.round++; s.step = -1;
    if (round(s).kind === 'race') {
      const best = Math.max(1, ...s.players.map((p) => p.score));
      for (const p of s.players) p.pos = Math.round(HEAD_START * p.score / best);
    }
    enter(s, 'round');
    return;
  }
  if (r.kind === 'sweep') serveSweep(s, rng);
  else if (r.kind === 'race') serve(s, null, rng);
  else openVote(s, rng, now);
}
function countVotes(s, rng) {
  const n = Object.fromEntries(s.menu.map((c) => [c, 0]));
  for (const c of Object.values(s.votes)) n[c]++;
  const top = Math.max(...Object.values(n));
  return shuffle(s.menu.filter((c) => n[c] === top), rng)[0];
}

/** Przejście do następnej chwili gry. Woła je telewizor: po kwestii Alberta albo gdy `due` mówi, że czas minął. */
export function advance(s, now, rng = Math.random) {
  switch (s.phase) {
    case 'intro': s.round = 0; s.step = -1; enter(s, 'round'); break;
    case 'round': nextStep(s, rng, now); break;
    case 'vote': s.chosen = countVotes(s, rng); enter(s, 'picked'); break;
    case 'picked': if (round(s).cap) openTraps(s, rng, now); else serve(s, s.chosen, rng); break;
    case 'trap': serveKeepingTraps(s, rng); break;
    case 'read': enter(s, 'answer'); clock(s, longest(s), now); break;
    case 'answer': settle(s); break;
    case 'show': enter(s, 'sweep'); clock(s, TIMES.sweep, now); break;
    case 'sweep': settleSweep(s); break;
    case 'reveal': case 'sweepEnd': nextStep(s, rng, now); break;
    default: return false;
  }
  return true;
}
const serveKeepingTraps = (s, rng) => { const t = s.traps; serve(s, s.chosen, rng); s.traps = t; };

/** Czas na odpowiedź tej osoby. */
export const limit = (s, p) => (round(s).kind === 'race' ? TIMES.race : TIMES.answer) + (p.fory ? TIMES.foryBonus : 0);
const longest = (s) => Math.max(...s.players.map((p) => limit(s, p)));

/** Czy odliczana chwila już się skończyła (czas minął albo wszyscy obecni zrobili swoje). */
export function due(s, now) {
  if (s.ends == null || s.left != null) return false;
  if (now >= s.ends) return true;
  const here = present(s, now);
  if (!here.length) return false;
  if (s.phase === 'vote') return here.every((p) => s.votes[p.id]);
  if (s.phase === 'trap') return here.every((p) => s.traps.some((t) => t.from === p.id) || s.passed.includes(p.id) || !victims(s, p.id).length);
  if (s.phase === 'answer') return here.every((p) => s.answers[p.id] || now - s.began > limit(s, p));
  if (s.phase === 'sweep') return here.every((p) => s.finish[p.id]);
  return false;
}

export function pause(s, now) { if (s.left != null) return; s.left = s.ends == null ? 0 : Math.max(0, s.ends - now); s.pausedAt = now; }
export function resume(s, now) {
  if (s.left == null) return;
  const gap = now - s.pausedAt;
  if (s.ends != null) { s.ends += gap; s.began += gap; }
  for (const id in s.block) s.block[id] += gap;
  for (const p of s.players) p.seen = now;
  s.left = null;
}

// ——— Ruchy graczy ———
export function vote(s, id, cat) {
  if (s.phase !== 'vote' || !byId(s, id) || !s.menu.includes(cat)) return false;
  s.votes[id] = cat;
  return true;
}
/** Komu ta osoba może jeszcze coś podrzucić. Komuś z forami spada najwyżej jedna pułapka. */
export function victims(s, id) {
  const cap = round(s)?.cap || 0;
  return s.players.filter((p) => p.id !== id && s.traps.filter((t) => t.to === p.id).length < (p.fory ? Math.min(1, cap) : cap)).map((p) => p.id);
}
export function trap(s, id, kind, to) {
  if (s.phase !== 'trap' || !byId(s, id) || s.traps.some((t) => t.from === id)) return false;
  if (!s.offers[id]?.includes(kind) || !victims(s, id).includes(to)) return false;
  if (s.traps.some((t) => t.to === to && t.kind === kind)) return false; // dwa razy to samo na raz nic nie daje
  s.traps.push({ from: id, to, kind });
  return true;
}
export function pass(s, id) {
  if (s.phase !== 'trap' || !byId(s, id) || s.passed.includes(id)) return false;
  s.passed.push(id);
  return true;
}
export function answer(s, id, i, now) {
  const p = byId(s, id);
  if (s.phase !== 'answer' || !p || s.answers[id] || !(i >= 0 && i < 4) || (p.fory && i === s.q.hide)) return false;
  const t = now - s.began;
  if (t > limit(s, p) + 1500) return false; // zapas na drogę przez sieć
  s.answers[id] = { i, t: Math.min(t, limit(s, p)) };
  return true;
}
/** Próba w sprzątaniu: para (lewe a, prawe b) albo kolejne miejsce b. Zwraca true, gdy stan się zmienił. */
export function attempt(s, id, a, b, now) {
  if (s.phase !== 'sweep' || !byId(s, id) || s.finish[id] || now < (s.block[id] || 0)) return false;
  const done = s.done[id];
  const want = s.task.kind === 'pairs' ? a : done.length;
  if (!(b >= 0 && b < 5) || done.includes(b) || !(want >= 0 && want < 5)) return false;
  if (s.task.key[b] !== want) { s.block[id] = now + TIMES.block; s.miss = { ...s.miss, [id]: (s.miss?.[id] || 0) + 1 }; return true; }
  done.push(b);
  if (done.length === 5) s.finish[id] = now - s.began;
  return true;
}

// ——— Punkty ———
function settle(s) {
  const r = round(s);
  const right = s.players.filter((p) => s.answers[p.id]?.i === s.q.good).sort((a, b) => s.answers[a.id].t - s.answers[b.id].t);
  s.gain = Object.fromEntries(s.players.map((p) => [p.id, 0]));
  s.bribe = {};
  s.fast = right[0]?.id || null;
  if (r.kind === 'race') {
    const tail = Math.min(...s.players.map((p) => p.pos));
    const lead = Math.max(...s.players.map((p) => p.pos));
    right.forEach((p, i) => { s.gain[p.id] = 2 + (i === 0 ? 1 : 0) + (p.pos === tail && tail < lead ? 1 : 0); });
    for (const p of s.players) { p.pos = Math.min(TRACK, p.pos + s.gain[p.id]); if (p.pos === TRACK && p.home == null) p.home = s.step * 1e6 + s.answers[p.id].t; }
  } else {
    for (const p of right) s.gain[p.id] = r.base + Math.round(r.base * (1 - s.answers[p.id].t / limit(s, p)) / 10) * 10;
    // pułapka się udała, gdy ofiara nie odpowiedziała dobrze
    for (const t of s.traps) if (!right.some((p) => p.id === t.to)) s.bribe[t.from] = (s.bribe[t.from] || 0) + BRIBE;
    for (const p of s.players) p.score += s.gain[p.id] + (s.bribe[p.id] || 0);
  }
  enter(s, 'reveal');
}
function settleSweep(s) {
  const r = round(s);
  s.gain = {};
  s.bribe = {};
  for (const p of s.players) {
    const t = s.finish[p.id];
    s.gain[p.id] = s.done[p.id].length * r.base + (t == null ? 0 : Math.round(500 * (1 - t / TIMES.sweep) / 10) * 10);
    p.score += s.gain[p.id];
  }
  enter(s, 'sweepEnd');
}
/** Kolejność: w wyścigu liczy się tor, wcześniej punkty. */
export function ranking(s) {
  const race = s.round === PLAN.length - 1;
  return [...s.players].sort((a, b) => (race && (b.pos - a.pos || (a.home ?? Infinity) - (b.home ?? Infinity) || 0)) || b.score - a.score);
}

/** To, co widzą telefony. Dobra odpowiedź i wybory innych dopiero po czasie. */
export function publicView(s, now) {
  const r = round(s);
  const v = {
    phase: s.phase, round: s.round, step: s.step, paused: s.left != null,
    left: s.left ?? (s.ends == null ? null : Math.max(0, s.ends - now)), total: s.ends == null ? null : s.ends - s.began,
    players: s.players.map(({ id, name, av, fory, score, pos }) => ({ id, name, av, fory, score, pos })),
  };
  if (r) Object.assign(v, { kind: r.kind, title: r.name, about: r.about, steps: r.levels.length });
  if (s.phase === 'vote') Object.assign(v, { menu: s.menu, votes: s.votes });
  if (s.phase === 'picked') v.chosen = s.chosen;
  if (s.phase === 'trap') Object.assign(v, { chosen: s.chosen, offers: s.offers, passed: s.passed, set: s.traps, free: Object.fromEntries(s.players.map((p) => [p.id, victims(s, p.id)])) });
  if (s.phase === 'read') Object.assign(v, { q: { cat: s.q.cat, text: s.q.text }, traps: s.traps });
  if (s.phase === 'answer') Object.assign(v, { q: { cat: s.q.cat, text: s.q.text, options: s.q.options, hide: s.q.hide }, traps: s.traps, answered: Object.keys(s.answers), late: s.players.filter((p) => now - s.began > limit(s, p)).map((p) => p.id) });
  if (s.phase === 'reveal') Object.assign(v, { q: s.q, traps: s.traps, own: Object.fromEntries(Object.entries(s.answers).map(([k, a]) => [k, a.i])), gain: s.gain, bribe: s.bribe, fast: s.fast });
  if (['show', 'sweep', 'sweepEnd'].includes(s.phase)) {
    const { key, ...task } = s.task;
    Object.assign(v, { task, done: s.done, miss: s.miss, finish: Object.keys(s.finish) });
    if (s.phase === 'sweepEnd') Object.assign(v, { gain: s.gain });
  }
  if (s.phase === 'end') v.ranking = ranking(s).map((p) => p.id);
  return v;
}
