// Silnik gry „Moja wioska”: czyste funkcje bez DOM i sieci. Cały stan (z tajnymi rolami) trzyma tylko ekran TV.
// Gracze dostają publicView (dla wszystkich) i privateView (tylko dla danej osoby).
import { ROLES, PLOTKA, deck, MIN_PLAYERS, MAX_PLAYERS, DEFAULT_SIZE, MIN_PEOPLE, BOTS } from './roles.js';

export const TIMES = { roles: 120, night: 60, nightMin: 12, dawn: 14, day: 240, vote: 45, sentence: 15, sentenceNone: 9, dusk: 12, dayBots: 50 };
export const NONE = 'none';

export function newState() {
  return { phase: 'lobby', round: 0, players: [], picks: {}, votes: {}, ready: {}, lastGuard: null, pardonUsed: false, calmNight: 0,
    tally: null, dawn: null, dusk: null, winner: null, startedAt: 0, deadline: 0, pausedLeft: null, dayLen: TIMES.day, log: [], size: DEFAULT_SIZE, seed: 1, said: [], plan: null, history: [] };
}

const find = (s, id) => s.players.find((p) => p.id === id);
const alive = (s) => s.players.filter((p) => p.alive);
const dead = (s) => s.players.filter((p) => !p.alive);
export const inBand = (p) => ROLES[p.role]?.side === 'czarty';
const nameOf = (s, id) => find(s, id)?.name || '';
/** Noc, w której Czort nikogo nie gasi: pierwsza w grze i pierwsza po przejęciu mocy przez Kochankę. */
const czortRests = (s) => s.round === 1 || s.round === s.calmNight;
const count = (list) => list.reduce((m, x) => { m[x] = (m[x] || 0) + 1; return m; }, {});

/** Zwraca jednoznacznego lidera zliczenia albo null przy remisie lub pustej liście. */
function leader(counts) {
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  if (!top.length || (top[1] && top[1][1] === top[0][1])) return null;
  return { id: top[0][0], n: top[0][1] };
}

function enter(s, phase, seconds, now) {
  s.phase = phase;
  s.startedAt = now;
  s.deadline = seconds ? now + seconds * 1000 : 0;
  s.pausedLeft = null;
  s.ready = {};
}

// ——— Poczekalnia ———
export function join(s, id, rawName) {
  const name = String(rawName || '').replace(/\s+/g, ' ').trim().slice(0, 14);
  if (!name || s.phase !== 'lobby') return false;
  const taken = (n) => s.players.some((p) => p.id !== id && p.name.toLocaleLowerCase('pl') === n.toLocaleLowerCase('pl'));
  let final = name;
  for (let i = 2; taken(final); i++) final = `${name.slice(0, 11)} ${i}`;
  const me = find(s, id);
  if (me) { me.name = final; return true; }
  if (s.players.length >= MAX_PLAYERS) return false;
  s.players.push({ id, name: final, role: null, alive: true, info: [] });
  return true;
}

export function leave(s, id) {
  if (s.phase !== 'lobby') return false;
  const before = s.players.length;
  s.players = s.players.filter((p) => p.id !== id);
  return s.players.length < before;
}

/** Ilu wirtualnych sąsiadów dołączy przy starcie. */
export const botsNeeded = (s) => Math.max(0, s.size - s.players.length);
export const canStart = (s) => s.phase === 'lobby' && s.players.length >= MIN_PEOPLE;
export function setSize(s, n) {
  if (s.phase !== 'lobby') return false;
  s.size = Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, n));
  return true;
}

export function start(s, now, rnd = Math.random) {
  if (!canStart(s)) return false;
  for (let i = botsNeeded(s), k = 0; k < i; k++) s.players.push({ id: 'bot' + k, name: BOTS[k][0], bot: true, role: null, alive: true, info: [] });
  const cards = deck(s.players.length);
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  s.players.forEach((p, i) => { p.role = cards[i]; p.first = cards[i]; p.alive = true; p.info = []; p.end = null; });
  Object.assign(s, { round: 0, picks: {}, votes: {}, lastGuard: null, pardonUsed: false, calmNight: 0, tally: null, dawn: null, dusk: null, winner: null, log: [], said: [], history: [], seed: Math.floor(rnd() * 2 ** 31) });
  enter(s, 'roles', TIMES.roles, now);
  return true;
}

/** Nowa gra z tymi samymi graczami. */
export function backToLobby(s) {
  const players = s.players.filter((p) => !p.bot).map((p) => ({ id: p.id, name: p.name, role: null, alive: true, info: [] }));
  const { dayLen, size } = s;
  Object.assign(s, newState(), { players, dayLen, size });
}

// ——— Działania graczy ———
export function targets(s, p) {
  if (s.phase !== 'night' || !p.alive) return [];
  let list = alive(s).filter((x) => x.id !== p.id);
  if (p.role === 'strazak') list = list.filter((x) => x.id !== s.lastGuard);
  if ((p.role === 'czort' && !czortRests(s)) || p.role === 'bimbrownik') list = list.filter((x) => !inBand(x));
  return list.map((x) => x.id);
}

export function pick(s, id, target) {
  const p = find(s, id);
  if (!p || !targets(s, p).includes(target)) return false;
  s.picks[id] = target;
  return true;
}

export function vote(s, id, target) {
  if (s.phase !== 'vote' || !find(s, id)) return false;
  if (target !== NONE && !find(s, target)?.alive) return false;
  s.votes[id] = target;
  return true;
}

export function setReady(s, id) {
  const p = find(s, id);
  if (!p || !['roles', 'day'].includes(s.phase) || (s.phase === 'day' && !p.alive)) return false;
  s.ready[id] = true;
  return true;
}

export function canPardon(s, p) {
  return s.phase === 'sentence' && !!s.tally?.condemned && !s.pardonUsed && p.role === 'soltys' && p.alive && s.tally.condemned !== p.id;
}

export function pardon(s, id, now) {
  const p = find(s, id);
  if (!p || !canPardon(s, p)) return false;
  s.pardonUsed = true;
  s.dusk = { who: s.tally.condemned, pardonedBy: id };
  s.log.push(`Dzień ${s.round}: Sołtys (${p.name}) ułaskawił osobę: ${nameOf(s, s.tally.condemned)}.`);
  enter(s, 'dusk', TIMES.dusk, now);
  return true;
}

// ——— Rozstrzygnięcia ———
function kill(s, p, cause) {
  p.alive = false;
  p.end = { round: s.round, cause };
  if (p.role !== 'czort') return false;
  const heir = alive(s).find((x) => x.role === 'kochanka');
  if (!heir) return false;
  heir.role = 'czort';
  s.calmNight = s.round + 1;
  heir.info.push({ round: s.round, text: 'Czort odpadł. Jego moc przeszła na ciebie: teraz Czortem jesteś ty. Najbliższej nocy moc dopiero się budzi.' });
  return true;
}

function checkWin(s) {
  const a = alive(s);
  if (!a.some((p) => p.role === 'czort')) s.winner = 'wioska';
  else if (a.filter(inBand).length >= a.filter((p) => !inBand(p)).length) s.winner = 'czarty';
  return s.winner;
}

function resolveNight(s, now) {
  const by = (role) => alive(s).find((p) => p.role === role);
  const target = (role) => { const p = by(role); return p ? s.picks[p.id] : undefined; };
  const fog = target('bimbrownik');
  const guard = by('strazak');
  const saved = guard && guard.id !== fog ? s.picks[guard.id] : null;
  s.lastGuard = target('strazak') || null;

  const notes = [];
  for (const p of alive(s)) {
    const t = s.picks[p.id];
    const inFog = p.id === fog;
    let text = '';
    let fact = {}; // to samo co tekst, ale czytelne dla wirtualnych sąsiadów
    if (p.role === 'jasnowidzka' && t) {
      const x = find(s, t);
      fact = { about: t, band: inBand(x) && x.role !== 'kochanka' };
      text = fact.band ? `${x.name}: coś tu śmierdzi siarką! Trzyma z Czortem.` : `${x.name}: czyste sumienie, żadnej siarki.`;
    } else if (p.role === 'sasiadka' && t) {
      const x = find(s, t);
      const out = ROLES[x.role].out && !!s.picks[t] && !(x.role === 'czort' && czortRests(s));
      fact = { about: t, out };
      text = out ? `${x.name}: ktoś wychodził nocą z tego domu!` : `${x.name}: nikt nie wychodził całą noc.`;
    } else if (p.role === 'sklepowa' && s.tally?.top) {
      const n = Object.entries(s.tally.votes).filter(([v, on]) => on === s.tally.top && inBand(find(s, v))).length;
      text = `${nameOf(s, s.tally.top)}: głosy z czarciej bandy na tę osobę: ${n}.`;
    } else if (p.role === 'strazak' && t) {
      text = `${nameOf(s, t)}: tu czuwasz tej nocy.`;
    }
    if (text) notes.push([p, inFog ? {} : fact, inFog ? 'Ktoś cię poczęstował czymś mocnym. Nic nie pamiętasz, moc tej nocy zawiodła.' : text]);
  }

  // Plotki: podejrzenia osób, które nie używały tej nocy mocy
  const silent = alive(s).filter((p) => !ROLES[p.role].ask || (p.role === 'czort' && czortRests(s)));
  const top = leader(count(silent.map((p) => s.picks[p.id]).filter(Boolean)));

  const hit = !czortRests(s) ? target('czort') : null;
  const victim = hit && hit !== saved ? find(s, hit) : null;
  if (victim) { kill(s, victim, 'noc'); s.log.push(`Noc ${s.round}: zgasło światło w domu: ${victim.name}.`); }
  else if (hit) s.log.push(`Noc ${s.round}: Czort przyszedł po: ${nameOf(s, hit)}, ale Strażak był na miejscu.`);
  else s.log.push(`Noc ${s.round}: spokojna.`);
  for (const [p, fact, text] of notes) if (p.alive) p.info.push({ round: s.round, text, ...fact });

  s.dawn = { victim: victim?.id || null, whisper: top && top.n >= 2 && find(s, top.id).alive ? top.id : null };
  checkWin(s);
  enter(s, 'dawn', TIMES.dawn, now);
}

function resolveVote(s, now) {
  const votes = {};
  for (const p of alive(s)) if (s.votes[p.id]) votes[p.id] = s.votes[p.id];
  // Zgaszeni mają na dzwonnicy jeden wspólny głos: decyduje ich większość, przy remisie Dzwon milczy.
  const ghosts = dead(s).map((p) => s.votes[p.id]).filter(Boolean);
  const bell = leader(count(ghosts))?.id || null;
  const counts = count([...Object.values(votes), ...(bell ? [bell] : [])]);
  const top = leader(counts);
  const condemned = top && top.id !== NONE && top.n >= 2 ? top.id : null;
  const topPerson = leader(Object.fromEntries(Object.entries(counts).filter(([k]) => k !== NONE)))?.id || null;
  s.tally = { votes, bell, counts, condemned, top: topPerson };
  enter(s, 'sentence', condemned ? TIMES.sentence : TIMES.sentenceNone, now);
}

function resolveSentence(s, now) {
  const p = find(s, s.tally.condemned);
  if (!p) { s.log.push(`Dzień ${s.round}: nikt nie został skazany.`); nextNight(s, now); return; }
  const band = inBand(p);
  const role = p.role;
  const heir = kill(s, p, 'wyrok');
  s.history.push({ votes: s.tally.votes, who: p.id, band });
  s.dusk = { who: p.id, band, czort: role === 'czort', heir };
  s.log.push(`Dzień ${s.round}: wioska skazała: ${p.name} (${ROLES[role].name}).`);
  checkWin(s);
  enter(s, 'dusk', TIMES.dusk, now);
}

function nextNight(s, now) {
  s.round += 1;
  s.picks = {};
  s.dusk = null;
  enter(s, 'night', TIMES.night, now);
}

/** Przejście do następnej fazy (czas minął albo wszyscy gotowi, albo ktoś kliknął „Dalej” na TV). */
export function advance(s, now) {
  switch (s.phase) {
    case 'roles': nextNight(s, now); break;
    case 'night': resolveNight(s, now); break;
    case 'dawn': s.said = []; s.plan = null; if (s.winner) enter(s, 'end', 0, now); else enter(s, 'day', s.dayLen, now); break;
    case 'day': s.votes = {}; enter(s, 'vote', TIMES.vote, now); break;
    case 'vote': resolveVote(s, now); break;
    case 'sentence': resolveSentence(s, now); break;
    case 'dusk': if (s.winner) enter(s, 'end', 0, now); else nextNight(s, now); break;
    default: return false;
  }
  return true;
}

export function pause(s, now) {
  if (!s.deadline && s.pausedLeft == null) return false;
  if (s.pausedLeft == null) { s.pausedLeft = Math.max(0, s.deadline - now); s.deadline = 0; }
  else { s.deadline = now + s.pausedLeft; s.pausedLeft = null; }
  return true;
}

/** Ilu żywych graczy musi nacisnąć „Głosujmy” (wirtualni sąsiedzi się nie liczą). */
const readyNeeded = (s) => Math.floor(alive(s).filter((p) => !p.bot).length / 2) + 1;

/** Wołane co chwilę przez TV. Zwraca true, gdy faza się zmieniła. */
export function tick(s, now) {
  if (s.pausedLeft != null || ['lobby', 'end'].includes(s.phase)) return false;
  const a = alive(s);
  const people = s.players.filter((p) => !p.bot);
  const early = {
    roles: () => people.every((p) => s.ready[p.id]),
    // krótka noc zdradzałaby, kto szybko klika, dlatego trwa co najmniej nightMin
    night: () => now - s.startedAt >= TIMES.nightMin * 1000 && a.every((p) => s.picks[p.id]),
    day: () => (people.some((p) => p.alive) ? Object.keys(s.ready).length >= readyNeeded(s) : now - s.startedAt > TIMES.dayBots * 1000),
    vote: () => s.players.every((p) => s.votes[p.id]),
  }[s.phase];
  if (early?.() || (s.deadline && now >= s.deadline)) return advance(s, now);
  return false;
}

// ——— Widoki ———
function progress(s) {
  const a = alive(s);
  if (s.phase === 'roles') return [Object.keys(s.ready).length, s.players.filter((p) => !p.bot).length];
  if (s.phase === 'night') return [a.filter((p) => s.picks[p.id]).length, a.length];
  if (s.phase === 'day') return a.some((p) => !p.bot) ? [Object.keys(s.ready).length, readyNeeded(s)] : null;
  if (s.phase === 'vote') return [Object.keys(s.votes).length, s.players.length];
  return null;
}

/** To, co wolno zobaczyć każdemu. Role dopiero po zakończeniu gry. */
export function publicView(s, now) {
  const end = s.phase === 'end';
  return {
    phase: s.phase, round: s.round, pardonUsed: s.pardonUsed, paused: s.pausedLeft != null,
    left: s.pausedLeft ?? (s.deadline ? Math.max(0, s.deadline - now) : null),
    players: s.players.map((p) => ({ id: p.id, name: p.name, alive: p.alive, bot: !!p.bot, ...(end ? { role: p.role, first: p.first, end: p.end } : {}) })),
    progress: progress(s),
    said: s.phase === 'day' ? s.said.map(({ id, text }) => ({ id, text })) : [],
    dawn: s.phase === 'dawn' || s.phase === 'day' ? s.dawn : null,
    tally: ['sentence', 'dusk'].includes(s.phase) ? s.tally : null,
    dusk: s.phase === 'dusk' ? s.dusk : null,
    winner: end || ['dawn', 'dusk'].includes(s.phase) ? s.winner : null,
    log: end ? s.log : null,
  };
}

/** To, co widzi tylko dana osoba na swoim telefonie. */
export function privateView(s, id) {
  const p = find(s, id);
  if (!p || !p.role) return null;
  const r = ROLES[p.role];
  const mates = inBand(p) ? s.players.filter((x) => x.id !== id && inBand(x)).map((x) => ({ id: x.id, name: x.name, role: ROLES[x.role].name }))
    : p.role === 'szwagier' ? s.players.filter((x) => x.id !== id && x.role === 'szwagier').map((x) => ({ id: x.id, name: x.name, role: r.name })) : [];
  return {
    role: p.role, mates, info: p.info, ready: !!s.ready[id],
    ask: s.phase === 'night' && p.alive ? (p.role === 'czort' && czortRests(s) ? r.askFirst : r.ask) || PLOTKA : null,
    targets: targets(s, p), pick: s.phase === 'night' ? s.picks[id] || null : null,
    vote: s.phase === 'vote' ? s.votes[id] || null : null,
    canPardon: canPardon(s, p),
  };
}
