// Zasady turnieju „Jak to leciało”. Czysta logika: bez ekranu, sieci, dźwięku i zegara.
// Nikt nie odpada: zwycięzcy grają dalej o wyższe miejsca, przegrani między sobą o niższe, aż każdy ma swoje.
import { SONGS } from './piosenki.js';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 10;
export const LENGTHS = { 60: 'Minuta', 90: 'Półtorej minuty', 0: 'Cała piosenka' };
export const SETS = { mix: 'Polskie i światowe', pl: 'Tylko polskie', en: 'Tylko światowe' };
export const TIE = 2; // tyle punktów różnicy to jeszcze remis, rozstrzyga widownia

const shuffle = (list, rng) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
export const byId = (s, id) => s.players.find((p) => p.id === id);
export const newState = (keep = {}) => ({ phase: 'lobby', players: [], used: [], broken: [], own: [], length: 90, set: 'mix', hush: true, ...keep });

// ——— Poczekalnia ———
export function join(s, id, name, now = 0) {
  const clean = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 14);
  let p = byId(s, id);
  if (!clean || s.phase !== 'lobby' || (!p && s.players.length >= MAX_PLAYERS)) return false;
  if (s.players.some((x) => x.id !== id && x.name.toLowerCase() === clean.toLowerCase())) return false;
  if (!p) {
    const free = Array.from({ length: MAX_PLAYERS }, (_, i) => i).find((c) => !s.players.some((x) => x.color === c));
    p = { id, color: free, seen: now };
    s.players.push(p);
  }
  p.name = clean;
  return true;
}
export function leave(s, id) {
  if (s.phase !== 'lobby' || !byId(s, id)) return false;
  s.players = s.players.filter((p) => p.id !== id);
  return true;
}
/** Własna piosenka z linku do YouTube. */
export function videoId(link) {
  const m = /(?:v=|youtu\.be\/|embed\/|shorts\/|live\/)([\w-]{11})(?![\w-])/.exec(String(link || ''));
  return m ? m[1] : null;
}
export function addSong(s, title, link) {
  const id = videoId(link);
  const clean = String(title || '').replace(/\s+/g, ' ').trim().slice(0, 48);
  if (!id || !clean || s.own.length >= 40 || s.own.some((x) => x.ids[0] === id)) return false;
  s.own.push({ key: 'w:' + id, title: clean, artist: 'z waszej listy', lang: 'own', ids: [id] });
  s.broken = s.broken.filter((x) => x !== id);
  return true;
}
export const library = (s) => [...SONGS, ...s.own];
export const playable = (s, song) => song.ids.filter((id) => !s.broken.includes(id));

// ——— Drabinka ———
/** Ile pojedynków rozegra n osób. */
export function countDuels(n) { return n < 2 ? 0 : n === 3 ? 3 : Math.floor(n / 2) + countDuels(Math.ceil(n / 2)) + countDuels(Math.floor(n / 2)); }

function openRound(s, rng) {
  for (const g of s.groups) {
    g.duels = [];
    g.bye = null;
    if (g.ids.length < 2) continue;
    if (g.from === 1 && g.ids.length === 2 && s.groups.some((x) => x.ids.length > 2)) continue; // finał czeka na resztę
    if (g.semi) { g.duels.push({ a: g.semi[0], b: g.semi[1], winner: null }); continue; }
    let ids = shuffle(g.ids, rng);
    if (ids.length % 2) {
      // wolny los dostaje ten, kto go jeszcze nie miał, a z takich najlepiej dotąd śpiewający
      const mean = (id) => { const l = byId(s, id).scores; return l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0; };
      g.bye = [...ids].sort((a, b) => byId(s, a).byes - byId(s, b).byes || mean(b) - mean(a))[0];
      byId(s, g.bye).byes++;
      ids = ids.filter((x) => x !== g.bye);
    }
    for (let i = 0; i < ids.length; i += 2) g.duels.push({ a: ids[i], b: ids[i + 1], winner: null });
  }
  // najpierw dolne miejsca, więc ostatni pojedynek wieczoru to zawsze finał
  s.queue = s.groups.flatMap((g, gi) => g.duels.map((_, di) => [gi, di])).sort((x, y) => s.groups[y[0]].from - s.groups[x[0]].from || x[1] - y[1]);
}
function closeRound(s) {
  s.groups = s.groups.flatMap((g) => {
    if (!g.duels.length) return [g];
    const lost = (d) => (d.winner === d.a ? d.b : d.a);
    // trójka: przegrany gra z tym, kto pauzował, i dopiero lepszy z nich idzie na zwycięzcę
    if (g.semi) return [{ from: g.from, ids: g.ids.filter((x) => x !== lost(g.duels[0])) }, { from: g.from + 2, ids: [lost(g.duels[0])] }];
    if (g.ids.length === 3) return [{ from: g.from, ids: g.ids, semi: [lost(g.duels[0]), g.bye] }];
    const up = [...(g.bye ? [g.bye] : []), ...g.duels.map((d) => d.winner)];
    const down = g.duels.map(lost);
    return [{ from: g.from, ids: up }, { from: g.from + up.length, ids: down }];
  });
}
export const group = (s) => s.groups[s.queue[0][0]];
export const duel = (s) => (s.queue?.length ? group(s).duels[s.queue[0][1]] : null);
export function stake(g) {
  if (g.ids.length === 2) return g.from === 1 ? 'Finał: gra o 1. miejsce' : `Gra o ${g.from}. miejsce`;
  if (g.semi) return g.from === 1 ? 'Gra o wejście do finału' : `Gra o szansę na ${g.from}. miejsce`;
  return `Gra o miejsca ${g.from}–${g.from + g.ids.length - 1}`;
}
export const places = (s) => [...s.groups].sort((a, b) => a.from - b.from).flatMap((g) => (g.ids.length === 1 ? [g.ids[0]] : []));

export const canStart = (s) => s.phase === 'lobby' && s.players.length >= MIN_PLAYERS;
export function start(s, rng = Math.random) {
  if (!canStart(s)) return false;
  for (const p of s.players) { p.byes = 0; p.scores = []; }
  s.groups = [{ from: 1, ids: s.players.map((p) => p.id) }];
  s.played = 0;
  s.total = countDuels(s.players.length);
  openRound(s, rng);
  s.phase = 'bracket';
  return true;
}

// ——— Pojedynek ———
/** Cztery propozycje; każdy z pary skreśla jedną, z reszty losujemy. */
export function propose(s, rng = Math.random) {
  const ok = library(s).filter((x) => playable(s, x).length);
  const fits = ok.filter((x) => x.lang === 'own' || s.set === 'mix' || x.lang === s.set);
  const fresh = (list) => shuffle(list.filter((x) => !s.used.includes(x.key)), rng);
  const take = [];
  const add = (list, n) => { for (const x of list) { if (n < 1 || take.length >= 4) return; if (!take.includes(x)) { take.push(x); n--; } } };
  add(fresh(fits.filter((x) => x.lang === 'own')), 1);
  if (s.set === 'mix') { add(fresh(fits.filter((x) => x.lang === 'en')), 1); add(fresh(fits.filter((x) => x.lang === 'pl')), 3); }
  add(fresh(fits), 4);
  // wszystko już było: wracają piosenki śpiewane najdawniej
  add([...fits].sort((a, b) => s.used.indexOf(a.key) - s.used.indexOf(b.key)), 4);
  s.offer = shuffle(take, rng).map((x) => x.key);
  s.veto = {};
  s.song = null;
  s.phase = 'pick';
}
export function cross(s, id, key) {
  const d = duel(s);
  if (s.phase !== 'pick' || ![d.a, d.b].includes(id) || !s.offer.includes(key) || s.veto[id]) return false;
  s.veto[id] = key;
  return true;
}
export const crossed = (s) => { const d = duel(s); return !!(s.veto[d.a] && s.veto[d.b]); };
export function choose(s, rng = Math.random) {
  const out = Object.values(s.veto);
  s.song = shuffle(s.offer.filter((k) => !out.includes(k)), rng)[0] || s.offer[0];
  s.used = [...s.used.filter((k) => k !== s.song), s.song];
  toReady(s);
}
export function toReady(s) { s.phase = 'ready'; s.turn = 0; s.ready = []; s.cheers = [0, 0]; s.result = null; s.votes = {}; }
export const song = (s) => library(s).find((x) => x.key === s.song);
/** Kto teraz śpiewa: przy dwóch mikrofonach oboje, przy jednym po kolei. */
export const singers = (s) => { const d = duel(s); return s.together ? [d.a, d.b] : [s.turn ? d.b : d.a]; };
export function setReady(s, id) {
  if (s.phase !== 'ready' || !singers(s).includes(id) || s.ready.includes(id)) return false;
  s.ready.push(id);
  return true;
}
export const allReady = (s) => singers(s).every((id) => s.ready.includes(id));
export function sing(s) { if (s.phase !== 'ready') return false; s.phase = 'sing'; return true; }
/** Koniec fragmentu. Zwraca true, gdy kolej na drugą osobę. */
export function stopSinging(s) {
  if (s.phase !== 'sing') return false;
  if (!s.together && !s.turn) { s.turn = 1; s.ready = []; s.phase = 'ready'; return true; }
  return false;
}
export function cheer(s, id, side) {
  const d = duel(s);
  if (s.phase !== 'sing' || [d.a, d.b].includes(id) || !byId(s, id) || ![0, 1].includes(side)) return false;
  s.cheers[side]++;
  return true;
}

/** Wynik z mikrofonu albo null, gdy go nie było. */
export function judge(s, result) {
  s.result = result;
  s.phase = result && Math.abs(result[0].total - result[1].total) > TIE ? 'score' : 'vote';
  if (s.phase === 'score') settle(s, result[0].total > result[1].total ? 0 : 1);
}
export function voters(s) {
  const d = duel(s);
  const crowd = s.players.filter((p) => p.id !== d.a && p.id !== d.b);
  return (crowd.length ? crowd : s.players).map((p) => p.id);
}
export function vote(s, id, side) {
  if (s.phase !== 'vote' || !voters(s).includes(id) || ![0, 1].includes(side)) return false;
  s.votes[id] = side;
  return true;
}
export function closeVote(s, rng = Math.random) {
  if (s.phase !== 'vote') return false;
  const n = [0, 0];
  for (const v of Object.values(s.votes)) n[v]++;
  const raw = s.result ? s.result[0].exact - s.result[1].exact : 0;
  s.phase = 'score';
  settle(s, n[0] !== n[1] ? (n[0] > n[1] ? 0 : 1) : raw ? (raw > 0 ? 0 : 1) : rng() < 0.5 ? 0 : 1);
  return true;
}
function settle(s, side) {
  const d = duel(s);
  d.winner = side ? d.b : d.a;
  if (s.result) { d.points = s.result.map((r) => r.total); [d.a, d.b].forEach((id, i) => byId(s, id).scores.push(s.result[i].total)); }
}
/** Po ogłoszeniu wyniku: następna para, następna runda albo koniec. */
export function next(s, rng = Math.random) {
  if (s.phase !== 'score') return false;
  s.queue.shift();
  s.played++;
  if (!s.queue.length) {
    closeRound(s);
    if (s.groups.every((g) => g.ids.length === 1)) { s.phase = 'end'; return true; }
    openRound(s, rng);
  }
  s.phase = 'bracket';
  return true;
}
export function again(s) {
  const { used, broken, own, length, set, hush } = s;
  return newState({ used, broken, own, length, set, hush, players: s.players.map(({ id, name, color, seen }) => ({ id, name, color, seen })) });
}

/** To, co widzą telefony. */
export function view(s) {
  const base = { phase: s.phase, players: s.players.map(({ id, name, color }) => ({ id, name, color })), length: s.length, set: s.set, own: s.own.length };
  if (s.phase === 'lobby') return base;
  if (s.phase === 'end') return { ...base, places: places(s) };
  const d = duel(s);
  const g = group(s);
  const x = song(s);
  return { ...base, no: s.played, total: s.total, a: d.a, b: d.b, winner: d.winner, stake: stake(g), from: g.from, size: g.ids.length, together: !!s.together, turn: s.turn || 0, places: places(s),
    offer: s.phase === 'pick' ? s.offer.map((k) => { const y = library(s).find((l) => l.key === k); return { key: k, title: y.title, artist: y.artist }; }) : null,
    veto: s.phase === 'pick' ? s.veto : null, song: x ? { title: x.title, artist: x.artist } : null, ready: s.ready || [], votes: s.phase === 'vote' ? s.votes : null,
    result: ['score', 'vote'].includes(s.phase) ? s.result : null };
}
