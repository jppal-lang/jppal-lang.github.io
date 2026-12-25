// Silnik gry „Moja wioska”: czyste funkcje bez DOM i sieci. Cały stan (z tajnymi rolami) trzyma tylko ekran TV.
// Gracze dostają publicView (dla wszystkich) i privateView (tylko dla danej osoby).
import { ROLES, PLOTKA, NIGHT_ORDER, GOOD_ORDER, doorsFor, deck, maskFor, bluffs, hasMasks, BIG_VILLAGE, CHILD_FROM, bandSize, MIN_PLAYERS, MAX_PLAYERS, DEFAULT_SIZE, MIN_PEOPLE, BOTS } from './roles.js';

export const TIMES = { roles: 90, choice: 60, night: 60, nightMin: 12, nightBots: 32, dawn: 45, dawnEnd: 14, dawnBots: 24, day: 240, vote: 45, shot: 45, sentence: 15, sentenceNone: 9, dusk: 12, dayBots: 50 };
export const NONE = 'none';
/**
 * Czarnonoc: raz na grę, od `from` osób i od nocy `first`, gdy po udanym ataku na każdą osobę z bandy przypada co najmniej `lead` z wioski.
 * `chance` losuje się raz na starcie, żeby sam brak Czarnonocy nie mówił wiosce, że przegrywa.
 */
export const DARK = { from: 10, first: 3, lead: 2, chance: 0.7,
  jobs: ['gajowy', 'strazak', 'muzykant', 'poslaniec', 'grabarz', 'kominiarz', 'zegarmistrz', 'glupek'] };
/**
 * Ostatnie tchnienie: najwyżej `max` razy w grze, rano, gdy na każdą żywą osobę z bandy przypada mniej niż `below` osób z wioski.
 * Przy dwóch żywych (`living`) nie przychodzi, bo wtedy jeden głos, być może z bandy, rozstrzygałby całą grę.
 * `chance` losuje się co rano, żeby samo wydarzenie nie mówiło na pewno, kto wygrywa.
 */
export const BREATH = { max: 3, below: 2, living: 3, chance: 0.7 };
/**
 * Wędrowny jasnowidz: raz w grze, rano, od dnia `first`. Losuje dwie lub trzy dobre karty żywych osób i mówi, że wciąż są w grze (bez imion).
 * Jeśli kogoś z wylosowanych Bimbrownik poczęstował tej nocy, mówi tylko o tym. Czasem zamiast kart mówi, że jest wśród żywych Wioskowy głupek.
 * Przychodzi zwykle, gdy wioska przegrywa: na osobę z bandy przypada mniej niż `below` osób z wioski. `idle` to szansa w pozostałe dni.
 */
export const SEER = { first: 2, below: 2, chance: 0.7, idle: 0.1, fool: 0.35 };

export function newState() {
  return { phase: 'lobby', round: 0, players: [], picks: {}, votes: {}, ready: {}, lastGuard: null, lastTune: null, pardonUsed: false, calmNight: 0, doorUsed: false, cursed: null, masks: [], story: null, slips: {}, hired: null, calls: [], drunk: null, skipNight: false, lastActor: null, order: [], maiden: false, eventsOn: true, dark: false, breaths: [], seer: null,
    tally: null, dawn: null, dusk: null, winner: null, startedAt: 0, deadline: 0, pausedLeft: null, pausedAt: 0, dayLen: TIMES.day, log: [], size: DEFAULT_SIZE, seed: 1, said: [], plan: null, history: [], chat: [], chatAi: 0, lies: {} };
}

const find = (s, id) => s.players.find((p) => p.id === id);
const alive = (s) => s.players.filter((p) => p.alive);
const dead = (s) => s.players.filter((p) => !p.alive);
export const inBand = (p) => ROLES[p.role]?.side === 'czarty';
/** Karta, którą gracz widzi u siebie. Tylko u Wioskowego głupka różni się od prawdziwej. */
const face = (p) => p.mask || p.role;
const nameOf = (s, id) => find(s, id)?.name || '';
/** Noc, w której Czort nikogo nie gasi: pierwsza w grze i pierwsza po przejęciu mocy przez Kochankę. */
const czortRests = (s) => s.round === 1 || s.round === s.calmNight;
/** Gaduła pierwszej nocy zdradza czyjąś kartę, potem już tylko plotkuje. */
const blabs = (s, p) => p.role === 'gadula' && s.round === 1;
/** Czy wybór tej osoby jest dziś mocą, a nie tylko plotką. */
const usesPower = (s, p) => blabs(s, p) || (!!ROLES[face(p)].ask && !(p.role === 'czort' && czortRests(s)) && !(face(p) === 'mlynarz' && p.shown));
/** Młynarz pokazuje kartę raz w grze, więc może też poczekać. */
const canWait = (s, p) => s.phase === 'night' && p.alive && face(p) === 'mlynarz' && !p.shown;
/** Ile osób trzeba dziś wskazać: u Klucznika zwykle trzy, u innych jedną. */
const pickSize = (s, p) => (face(p) === 'klucznik' ? doorsFor(alive(s).length) : 1);
/** Powtarzalny los 0–1 z ziarna partii, żeby silnik nie potrzebował Math.random. */
function luck(s, salt) {
  let h = s.seed ^ (s.round * 2654435761);
  for (const c of salt) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
const draw = (s, list, n, salt) => list.map((x) => [luck(s, salt + x.id), x]).sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1]);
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
export const canStart = (s) => s.phase === 'lobby' && (s.demo || s.players.length >= MIN_PEOPLE);
export function setSize(s, n) {
  if (s.phase !== 'lobby') return false;
  s.size = Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, n));
  return true;
}

export function setEvents(s, on) { if (s.phase === 'lobby') s.eventsOn = !!on; }

/** `cards` podają tylko testy; w grze skład zawsze jest losowany. */
export function start(s, now, rnd = Math.random, cards = null) {
  if (!canStart(s)) return false;
  for (let i = botsNeeded(s), k = 0; k < i; k++) s.players.push({ id: 'bot' + k, name: BOTS[k][0], bot: true, role: null, alive: true, info: [] });
  if (cards?.length !== s.players.length) cards = deck(s.players.length, rnd);
  s.players.forEach((p, i) => { p.role = cards[i]; p.first = cards[i]; p.alive = true; p.info = []; p.end = null; p.spent = false; p.missed = false; p.called = false; p.clocked = false; p.touched = false; p.shown = false; p.fished = 0; p.mask = cards[i] === 'glupek' ? maskFor(cards, rnd) : null; });
  Object.assign(s, { round: 0, picks: {}, votes: {}, lastGuard: null, lastTune: null, pardonUsed: false, calmNight: 0, doorUsed: false, cursed: null, tally: null, dawn: null, dusk: null, winner: null, log: [], said: [], history: [], chat: [], chatAi: 0, lies: {}, seed: Math.floor(rnd() * 2 ** 31) });
  s.masks = [];
  s.story = null;
  s.slips = {};
  s.hired = null;
  s.calls = [];
  s.skipNight = false;
  s.maiden = false;
  s.dark = s.eventsOn && s.players.length >= DARK.from && rnd() < DARK.chance;
  s.breaths = [];
  s.seer = null;
  s.drunk = null;
  if (hasMasks(s.players.length)) {
    // na początek jedna maska dla Czorta, reszta dla pomocników; prawdziwi gracze przed wirtualnymi
    const wearers = s.players.filter(inBand).sort((a, b) => !!a.bot - !!b.bot || (b.role === 'czort') - (a.role === 'czort'));
    s.masks = bluffs(cards, s.players.find((p) => p.mask)?.mask, rnd).map((role, i) => ({ role, to: wearers[i % wearers.length].id }));
  }
  enter(s, 'roles', TIMES.roles, now);
  return true;
}

/** Nowa gra z tymi samymi graczami. */
export function backToLobby(s) {
  const players = s.players.filter((p) => !p.bot).map((p) => ({ id: p.id, name: p.name, role: null, alive: true, info: [] }));
  const { dayLen, size, eventsOn } = s;
  Object.assign(s, newState(), { players, dayLen, size, eventsOn });
}

// ——— Działania graczy ———
export function targets(s, p) {
  if (s.phase !== 'night' || !p.alive) return [];
  let list = alive(s).filter((x) => x.id !== p.id);
  if (face(p) === 'strazak') list = list.filter((x) => x.id !== s.lastGuard);
  if (face(p) === 'muzykant') list = list.filter((x) => x.id !== s.lastTune);
  if ((p.role === 'czort' && !czortRests(s)) || ['bimbrownik', 'wiedzma'].includes(p.role)) list = list.filter((x) => !inBand(x));
  return list.map((x) => x.id);
}

function pickDoors(s, p, list) {
  const free = targets(s, p);
  if (!Array.isArray(list) || list.length !== pickSize(s, p) || new Set(list).size !== list.length || !list.every((x) => free.includes(x))) return false;
  s.picks[p.id] = list;
  return true;
}

/** `target` to jedna osoba, NONE u kogoś, kto może poczekać, a u Klucznika lista osób. */
export function pick(s, id, target) {
  const p = find(s, id);
  if (p && face(p) === 'klucznik') return pickDoors(s, p, target);
  if (!p || !(targets(s, p).includes(target) || (target === NONE && canWait(s, p)))) return false;
  s.picks[id] = target;
  return true;
}

/** Kto odpadł, ma do końca gry jeden głos. „Nikt” oznacza na dzwonnicy: zachowuję głos. */
export const canVote = (p) => p.alive || !p.spent;

export function vote(s, id, target) {
  const p = find(s, id);
  if (s.phase !== 'vote' || !p || !canVote(p)) return false;
  if (target !== NONE && !find(s, target)?.alive) return false;
  if (s.votes[id] !== target) s.order = [...s.order.filter((x) => x !== id), id];
  s.votes[id] = target;
  return true;
}

export function setReady(s, id) {
  const p = find(s, id);
  if (!p || !['roles', 'dawn', 'day'].includes(s.phase) || (s.phase !== 'roles' && !p.alive)) return false;
  s.ready[id] = true;
  return true;
}

/** Czort rozdaje maski, dopóki sam nie potwierdzi swojej karty. */
export function setMask(s, id, i, to) {
  const p = find(s, id);
  if (s.phase !== 'roles' || p?.role !== 'czort' || s.ready[id] || !Object.hasOwn(s.masks, i) || !s.players.some((x) => x.id === to && inBand(x))) return false;
  s.masks[i].to = to;
  return true;
}
function masksSettled(s) {
  const czort = s.players.find((p) => p.first === 'czort');
  return s.phase !== 'roles' || !!czort.bot || !!s.ready[czort.id];
}

/**
 * Kogo wieś usłyszy, jak mówi, że jest Wiedźmakiem, tego wynajmuje: ta osoba ma jeden strzał, a potem idzie na dzwonnicę. Telefon tego nie słyszy, więc zaznaczają to żywi, prawdziwi gracze.
 * Wirtualni sąsiedzi nie słyszą rozmów i sami tak nie mówią, dlatego nie zaznaczają i nie da się ich wskazać.
 */
export const canMark = (s, p) => s.phase === 'day' && p.alive && !p.bot;
export const marksNeeded = (s) => Math.max(2, Math.ceil(alive(s).filter((p) => !p.bot).length / 2));
/** `target` równe null cofa zaznaczenie. Gdy zaznaczy połowa, narada od razu się kończy. */
export function markSlip(s, id, target, now) {
  const p = find(s, id);
  if (!p || !canMark(s, p)) return false;
  if (target === null) { delete s.slips[id]; return true; }
  const who = find(s, target);
  if (!who?.alive || who.bot || who === p) return false;
  s.slips[id] = target;
  if (Object.values(s.slips).filter((x) => x === target).length < marksNeeded(s)) return true;
  s.hired = target;
  s.tally = null;
  enter(s, 'shot', TIMES.shot, now);
  return true;
}

export function shoot(s, id, target, now) {
  const prey = find(s, target);
  if (s.phase !== 'shot' || s.hired !== id || !prey?.alive || target === id) return false;
  resolveShot(s, prey, now);
  return true;
}
/** Bełt trafia tylko z ręki trzeźwego Wiedźmaka i tylko Czorta. Przy pudle nikt nie dowiaduje się dlaczego. `prey` równe null: strzał przepadł. */
function resolveShot(s, prey, now) {
  const by = find(s, s.hired);
  const hit = prey?.role === 'czort' && by.role === 'wiedzmak' && s.drunk !== by.id;
  s.log.push(`Dzień ${s.round}: wieś wynajmuje ${by.name} jako Wiedźmaka (karta: ${ROLES[by.first].name}). ${prey ? `Cel: ${prey.name}. ${hit ? 'To był Czort!' : 'Pudło.'}` : 'Strzał nie padł.'}`);
  const heir = hit && kill(s, prey, 'belt');
  if (hit) s.history.push({ votes: {}, who: prey.id, band: true });
  kill(s, by, 'talizman');
  checkWin(s);
  // o tym, że Czortem była sama wynajęta osoba, a moc przejęła Kochanka, wie tylko Kochanka
  s.dusk = { who: by.id, target: prey?.id || null, hit, heir: !!heir, czort: hit || s.winner === 'wioska', slip: true };
  enter(s, 'dusk', TIMES.dusk, now);
}

/** Dziecko niespodzianka wskazuje całą bandę, razem z tymi, którzy już odpadli. Na niby może to zrobić Głupek i banda. */
export const canCall = (s, p) => s.phase === 'day' && p.alive && !p.called && s.players.length >= CHILD_FROM && (inBand(p) || face(p) === 'dziecko');
export function callBand(s, id, list, now) {
  const p = find(s, id);
  if (!p || !canCall(s, p) || !Array.isArray(list) || new Set(list).size !== list.length || list.length !== bandSize(s.players.length)) return false;
  if (list.some((x) => x === id || !find(s, x))) return false;
  p.called = true;
  const hit = p.role === 'dziecko' && s.drunk !== id && list.every((x) => inBand(find(s, x)));
  s.calls.push({ round: s.round, by: id, list });
  s.log.push(`Dzień ${s.round}: ${p.name} jako Dziecko niespodzianka wskazuje bandę: ${list.map((x) => nameOf(s, x)).join(', ')}. ${hit ? 'Wszystko się zgadza.' : 'Bez skutku.'}`);
  if (!hit) return true;
  s.winner = 'wioska';
  s.dusk = { who: null, band: true, child: id, list };
  enter(s, 'dusk', TIMES.dusk, now);
  return true;
}

/** Zegarmistrz po cichu zabiera najbliższą noc. Głupkowi z tą kartą i po bimbrze przycisk nic nie daje, a okazja przepada. */
export const canClock = (s, p) => s.phase === 'day' && p.alive && !p.clocked && face(p) === 'zegarmistrz';
export function stopClock(s, id) {
  const p = find(s, id);
  if (!p || !canClock(s, p)) return false;
  p.clocked = true;
  const works = p.role === 'zegarmistrz' && s.drunk !== id;
  if (works) s.skipNight = true;
  s.log.push(`Dzień ${s.round}: ${p.name} cofa sprężynę zegara. ${works ? 'Nocy nie będzie.' : 'Bez skutku.'}`);
  return true;
}

/** Rybak pyta o świcie, raz na noc. Po bimbrze śpi do południa, a gdy nocy nie było, nie ma o co pytać. */
export const canFish = (s, p) => s.phase === 'dawn' && !s.winner && !s.dawn.stolen && p.alive && face(p) === 'rybak' && s.drunk !== p.id && p.fished !== s.round && alive(s).length > 2;
/** Pyta zawsze o parę i nie dowiaduje się, o którą z dwóch osób chodzi. */
export function fish(s, id, pair) {
  const p = find(s, id);
  if (!p || !canFish(s, p) || !Array.isArray(pair) || pair.length !== 2 || pair[0] === pair[1]) return false;
  if (!pair.every((x) => x !== id && find(s, x)?.alive)) return false;
  p.fished = s.round;
  const yes = p.role === 'rybak' ? pair.includes(s.lastActor) : luck(s, 'ryba') < 0.35;
  p.info.push({ round: s.round, ...(yes ? { among: pair, weight: -1.5 } : {}),
    text: fishText(s, pair, yes) });
  return true;
}
const fishText = (s, pair, yes) => `${pair.map((x) => nameOf(s, x)).join(', ')}: ${yes ? 'tak, jedna z tych osób działała tej nocy jako ostatnia i trzyma z wioską.' : 'nie, żadna z tych osób nie była ostatnia. To mógł być ktoś bez nocnej mocy, ktoś szybszy albo ktoś z bandy.'}`;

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
  else {
    const lead = a.filter(inBand).length - a.filter((p) => !inBand(p)).length;
    // w dużej wiosce przy równych siłach zostaje jeszcze jedno głosowanie, w którym mogą przeważyć głosy z dzwonnicy
    if (lead > 0 || (lead === 0 && s.players.length < BIG_VILLAGE)) s.winner = 'czarty';
  }
  return s.winner;
}

const FOG = 'Ktoś cię poczęstował czymś mocnym. Nic nie pamiętasz, moc tej nocy zawiodła.';
/** Po bimbrze zawodzą też moce dzienne: co dostaje karta i po czym poznać, że moc już zużyta. */
const HANGOVER = {
  dziecko: ['called', 'a w głowie ci szumi. Jeśli dziś wskażesz bandę, pomylisz się, nawet gdy masz rację.'],
  zegarmistrz: ['clocked', 'a palce masz jak z drewna. Jeśli dziś ruszysz zegar, nic to nie da, a okazja przepadnie.'],
  dziewica: ['touched', 'a wianek leży w kałuży. Jeśli dziś ktoś na ciebie zagłosuje, nic się nie stanie, a moc wianka przepadnie.'],
};
const TUNE = 'Pod twoim oknem do rana grała kapela. Nie dało się nic zrobić, moc tej nocy zawiodła.';
const LOCK = 'W nocy ktoś zamknął twoje drzwi od zewnątrz. Nie dało się wyjść, moc tej nocy zawiodła.';
/** Ucisza osobę, która nie zdążyła jeszcze użyć mocy; `faster` to postacie, które działają wcześniej. */
function hush(s, n, target, text, faster) {
  if (faster.includes(find(s, target).role)) return;
  n.hushed.push(target);
  n.blocked[target] ||= text;
}

/** Zmyślona wiadomość dla Wioskowego głupka: brzmi jak prawdziwa, ale jest losowa. */
function fib(s, p, x, victim, tried) {
  const others = alive(s).filter((g) => g.id !== p.id && !(inBand(p) && inBand(g)));
  const odds = luck(s, inBand(p) ? p.id : 'glupek');
  switch (p.mask) {
    case 'sasiadka': return x && (odds < 0.5
      ? [`${x.name}: ktoś wychodził nocą z tego domu!`, { about: x.id, out: true }] : [`${x.name}: nikt nie wychodził całą noc.`, { about: x.id, out: false }]);
    case 'poslaniec': return x && [`${x.name}: liczba nocnych gości pod tym domem: ${Math.floor(odds * 3)}.`];
    case 'sklepowa': return s.tally?.top && [`${nameOf(s, s.tally.top)}: głosy z czarciej bandy na tę osobę: ${Math.floor(odds * 3)}.`];
    case 'grabarz': {
      const roles = Object.keys(ROLES).filter((k) => ROLES[k].side === 'wioska' && k !== victim?.role && k !== 'grabarz' && k !== 'glupek');
      return victim && [`${victim.name}: karta tej osoby to ${ROLES[roles[Math.floor(odds * roles.length)]].name}.`];
    }
    case 'gajowy': {
      if (!x || czortRests(s) || odds > 0.3) return x && [`${x.name}: wnyki puste.`];
      const two = draw(s, others, 2, 'para');
      return [trapped(x, two), { among: two.map((g) => g.id), weight: 3 }];
    }
    case 'nauczycielka': {
      if (s.round !== 1) return null;
      const three = draw(s, others, 3, 'klasa');
      return [pupils(three), { among: three.map((g) => g.id), weight: 0.8 }];
    }
    case 'strazak': return x && [`${x.name}: tu czuwasz tej nocy.`];
    case 'muzykant': return x && [`${x.name}: tu grasz do rana.`];
    case 'klucznik': return tried && [rusty(s, tried)];
    case 'mlynarz': return !p.shown && x && [shownTo(x)];
    default: return null;
  }
}
/** Zmyślona wiadomość dla bota z bandy, który podaje się za `card`: brzmi dokładnie tak jak prawdziwa. `x`: kogo chce obciążyć. */
export function pretend(s, id, card, x) {
  if (s.dawn?.stolen) return null; // nocy nie było, więc nikt nic nie wie
  const p = { ...find(s, id), mask: card, shown: false };
  // Nauczycielka dowiaduje się raz, po pierwszej nocy, gdy żyli jeszcze wszyscy
  const then = card === 'nauczycielka' ? { ...s, round: 1, players: s.players.map((g) => ({ ...g, alive: true })) } : s;
  const near = draw(s, alive(s).filter((g) => g.id !== id && !inBand(g)), 3, id + 'dom').map((g) => g.id);
  if (card === 'rybak') return near.length > 1 ? fishText(s, near.slice(0, 2), false) : null;
  return fib(then, p, find(s, x || near[0]), find(s, s.dawn?.victim), near.slice(0, doorsFor(alive(s).length)))?.[0] || null;
}

// ——— Pisanie z wirtualnymi sąsiadami ———
export const SAY_MAX = 4; // tyle razy dziennie jedna osoba może napisać do botów
const saidToday = (s, id) => s.chat.filter((c) => c.by === id && c.round === s.round).length;
export const sayLeft = (s, id) => (s.phase === 'day' && find(s, id) ? Math.max(0, SAY_MAX - saidToday(s, id)) : 0);
/** Ktoś pisze do bota. Widzą to wszyscy, także osoby z dzwonnicy mogą pisać. `n` to numer nadany przez telefon: powtórzona wiadomość liczy się raz. */
export function say(s, id, to, text, n) {
  const q = String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, 140);
  if (!q || typeof n !== 'string' || n.length > 24 || s.pausedLeft != null || find(s, id)?.bot || !find(s, to)?.bot || !sayLeft(s, id)) return null;
  if (s.chat.some((c) => c.n === n)) return null;
  const entry = { n, round: s.round, by: id, to, q, a: null };
  s.chat.push(entry);
  return entry;
}

const rusty = (s, ids) => (ids.length > 1 ? `${ids.map((x) => nameOf(s, x)).join(', ')}: jedne z tych drzwi zamknęły się na noc.` : `${nameOf(s, ids[0])}: te drzwi zamknęły się na noc.`);
const shownTo = (x) => `${x.name}: ta osoba widzi dziś twoją kartę.`;
const names = (list) => list.map((g) => g.name).join(', ');
const trapped = (x, two) => `${x.name}: wnyki zadziałały! Ślady prowadzą do dwóch osób: ${names(two)}. Jedna z nich to Czort.`;
const pupils = (three) => `${names(three)}: dokładnie jedna z tych osób jest z czarciej bandy.`;

/** Kroki nocy; kolejność ustala NIGHT_ORDER. `n` zbiera skutki: kto jest uciszony, kto uratowany, kogo trafił Czort. */
const STEPS = {
  bimbrownik(s, n, target) {
    if (!target) return;
    n.blocked[target] = FOG;
    s.drunk = target;
  },
  muzykant(s, n, target) { if (target) hush(s, n, target, TUNE, ['bimbrownik']); },
  klucznik(s, n, target) {
    if (!target) return;
    n.locked = target; // do środka też nikt nie wejdzie
    hush(s, n, target, LOCK, ['bimbrownik', 'muzykant']);
  },
  wiedzma(s, n, target) { s.cursed = target || null; },
  strazak(s, n, target) { n.saved = target; },
  czort(s, n, target) {
    if (czortRests(s) || !target) return;
    n.hit = target;
    if (target === n.saved || target === n.locked) return;
    const { role } = find(s, target);
    n.door = role === 'kowal' && !s.doorUsed && !n.blocked[target];
    n.talisman = role === 'wiedzmak' && s.drunk !== target; // broni każdej nocy, zawodzi tylko po bimbrze
    if (n.door) s.doorUsed = true;
    else if (!n.talisman) n.victim = find(s, target);
  },
};

/** Druga ofiara Czarnonocy: ktoś dobry, kto z racji zawodu był nocą na dworze. Opowieść wyjawia wszystkim jego kartę. */
function wanderer(s, victim) {
  if (!victim || !s.dark || s.round < DARK.first) return null;
  const left = alive(s).filter((p) => p !== victim);
  const band = left.filter(inBand).length;
  if (left.length - band < band * DARK.lead) return null;
  return draw(s, left.filter((p) => DARK.jobs.includes(p.role)), 1, 'czarnonoc')[0] || null;
}

function resolveNight(s, now) {
  const by = (role) => alive(s).find((p) => p.role === role);
  const n = { blocked: {}, hushed: [], locked: null, saved: null, hit: null, door: false, talisman: false, victim: null };
  s.drunk = s.cursed = null;
  // z domów wskazanych przez Klucznika zamyka się jeden, wylosowany; dalej liczy się już tylko on
  const tried = {};
  for (const p of alive(s)) if (Array.isArray(s.picks[p.id])) {
    tried[p.id] = s.picks[p.id];
    s.picks[p.id] = draw(s, tried[p.id].map((id) => find(s, id)), 1, 'zamek')[0].id;
  }
  for (const [role] of NIGHT_ORDER) {
    const p = STEPS[role] && by(role);
    if (p) STEPS[role](s, n, n.blocked[p.id] ? null : s.picks[p.id]);
  }
  const acted = GOOD_ORDER.map((role) => by(role)).filter((p) => p && usesPower(s, p) && s.picks[p.id] && s.picks[p.id] !== NONE && !n.blocked[p.id]);
  const { blocked, hushed, locked, hit, door, talisman, victim } = n;
  const second = wanderer(s, victim);
  // zakaz „dwie noce z rzędu” dotyczy też Głupka, który ma się za Strażaka, Muzykanta albo Klucznika
  const lastPick = (role) => s.picks[alive(s).find((p) => face(p) === role)?.id] || null;
  s.lastGuard = lastPick('strazak');
  s.lastTune = lastPick('muzykant');
  /** Czy ta osoba naprawdę wyszła dziś z domu. Z zamkniętego domu ani spod okna z kapelą nikt się nie wymknie. */
  const wentOut = (p) => ROLES[face(p)].out && usesPower(s, p) && !!s.picks[p.id] && s.picks[p.id] !== NONE && !hushed.includes(p.id);

  // Plotki: podejrzenia osób, które nie używały tej nocy mocy
  const top = leader(count(alive(s).filter((p) => !usesPower(s, p)).map((p) => s.picks[p.id]).filter(Boolean)));

  const notes = [];
  for (const p of alive(s)) {
    const t = s.picks[p.id] === NONE ? null : s.picks[p.id];
    const x = t && find(s, t);
    let text = '';
    let fact = {}; // to samo co tekst, ale czytelne dla wirtualnych sąsiadów
    if (p.mask) [text, fact = {}] = fib(s, p, x, victim, tried[p.id]) || [''];
    else if (p.role === 'jasnowidzka' && t) {
      fact = { about: t, band: (inBand(x) && x.role !== 'kochanka') || x.role === 'kominiarz' };
      text = fact.band ? `${x.name}: coś tu śmierdzi siarką! Trzyma z Czortem.` : `${x.name}: czyste sumienie, żadnej siarki.`;
    } else if (p.role === 'sasiadka' && t) {
      fact = { about: t, out: wentOut(x) };
      text = fact.out ? `${x.name}: ktoś wychodził nocą z tego domu!` : `${x.name}: nikt nie wychodził całą noc.`;
    } else if (p.role === 'poslaniec' && t) {
      const guests = alive(s).filter((g) => wentOut(g) && (tried[g.id] || [s.picks[g.id]]).includes(t)).length;
      text = `${x.name}: liczba nocnych gości pod tym domem: ${guests}.`;
    } else if (p.role === 'gajowy' && t) {
      const czort = by('czort');
      const other = draw(s, alive(s).filter((g) => g !== p && g !== czort), 1, 'wnyki')[0];
      if (t === hit && other) {
        const two = draw(s, [czort, other], 2, 'para');
        fact = { among: two.map((g) => g.id), weight: 3 };
        text = trapped(x, two);
      } else text = `${x.name}: wnyki puste.`;
    } else if (p.role === 'nauczycielka' && s.round === 1) {
      const others = alive(s).filter((g) => g !== p);
      const three = draw(s, [...draw(s, others.filter(inBand), 1, 'urwis'), ...draw(s, others.filter((g) => !inBand(g)), 2, 'klasa')], 3, 'dziennik');
      fact = { among: three.map((g) => g.id), weight: 0.8 };
      text = pupils(three);
    } else if (p.role === 'grabarz' && victim) {
      text = `${victim.name}: karta tej osoby to ${ROLES[victim.role].name}.`;
    } else if (p.role === 'sklepowa' && s.tally?.top) {
      const n = Object.entries(s.tally.votes).filter(([v, on]) => on === s.tally.top && inBand(find(s, v))).length;
      text = `${nameOf(s, s.tally.top)}: głosy z czarciej bandy na tę osobę: ${n}.`;
    } else if (p.role === 'strazak' && t) {
      text = `${nameOf(s, t)}: tu czuwasz tej nocy.`;
    } else if (p.role === 'muzykant' && t) {
      text = `${nameOf(s, t)}: tu grasz do rana.`;
    } else if (p.role === 'mlynarz' && t && !p.shown) {
      text = shownTo(x);
    } else if (p.role === 'klucznik' && t) {
      text = rusty(s, tried[p.id]);
    } else if (p.id === hit && door) {
      text = 'W nocy ktoś szarpał za klamkę, ale drzwi wytrzymały. Drugi raz już nie wytrzymają.';
    } else if (['czort', 'wiedzma'].includes(p.role) && t && usesPower(s, p) && blocked[p.id]) text = blocked[p.id];
    if (face(p) === 'mlynarz' && t && !p.shown) {
      if (x === victim || x === second) text = `${x.name}: w tym domu zgasło światło, więc nikt nie zobaczył twojej karty. Możesz ją jeszcze komuś pokazać.`;
      else if (!blocked[p.id] || p.id === s.drunk) p.shown = true; // po bimbrze okazja przepada, przy kapeli i zamkniętych drzwiach zostaje
      if (p.shown && p.role === 'mlynarz' && !blocked[p.id]) notes.push([x, { about: p.id, band: false }, `${p.name} pokazuje ci swoją kartę: to Młynarz. Możesz mieć pewność.`]);
      if (p.id === s.drunk) blocked[p.id] = `${FOG} Nikt nie zobaczył twojej karty, a okazja przepadła.`;
    }
    if (text) notes.push([p, blocked[p.id] ? {} : fact, blocked[p.id] || text]);
    const [spent, how] = (p.id === s.drunk && HANGOVER[face(p)]) || [];
    if (how && !p[spent]) notes.push([p, {}, `Ktoś cię poczęstował czymś mocnym. Nic nie pamiętasz, ${how} Do jutra przejdzie.`]);
    if (p.id === s.drunk && p.role === 'wiedzmak') notes.push([p, {}, 'Ktoś cię poczęstował czymś mocnym. Tej nocy talizman milczał i cię nie chronił, a ręka drży: dziś twój bełt chybi.']);
    if (p.id === hit && talisman) notes.push([p, { talisman: true }, 'Talizman na twojej szyi zadrżał. Czort przyszedł po ciebie i odszedł z niczym.']);
    if (p.id === s.drunk && face(p) === 'rybak') notes.push([p, {}, 'Ktoś cię poczęstował czymś mocnym. Wstajesz dopiero w południe, więc dziś nikogo nie wypatrzysz.']);
    if (p.id === s.cursed) notes.push([p, {}, 'Ktoś rzucił na ciebie urok. Dziś twój głos nie będzie policzony.']);
    if (blabs(s, p) && t && !blocked[p.id] && !inBand(x) && by('czort')) notes.push([by('czort'), { about: t, card: x.role }, `Ktoś się przed tobą wygadał. ${x.name}: karta tej osoby to ${ROLES[x.role].name}.`]);
  }

  if (victim) { kill(s, victim, 'noc'); s.log.push(`Noc ${s.round}: zgasło światło w domu: ${victim.name}.`); }
  else if (hit) s.log.push(`Noc ${s.round}: Czort przyszedł po: ${nameOf(s, hit)}, ale ${door ? 'drzwi Kowala wytrzymały' : talisman ? 'talizman Wiedźmaka zadrżał i go odpędził' : hit === locked ? 'Klucznik zamknął te drzwi' : 'Strażak był na miejscu'}.`);
  else if (hushed.includes(by('czort')?.id) && !czortRests(s)) s.log.push(`Noc ${s.round}: ${locked === by('czort').id ? 'Klucznik zamknął Czortowi drzwi' : 'Muzykant grał Czortowi pod oknem'} i nikt nie odpadł.`);
  else s.log.push(`Noc ${s.round}: spokojna.`);
  if (second) {
    s.dark = false;
    kill(s, second, 'czarnonoc');
    s.log.push(`Noc ${s.round}: Czarnonoc zabrała jeszcze jedną osobę: ${second.name} (${ROLES[second.role].name}).`);
  }
  for (const [p, fact, text] of notes) if (p.alive) p.info.push({ round: s.round, text, ...fact });

  s.lastActor = acted.findLast((p) => p.alive)?.id || null; // kto właśnie odpadł, tego Rybak nie zobaczy
  s.dawn = { victim: victim?.id || null, second: second?.id || null, job: second?.role || null, tale: Math.floor(luck(s, 'opowieść') * 3), whisper: top && top.n >= 2 && find(s, top.id).alive ? top.id : null };
  checkWin(s);
  enter(s, 'dawn', TIMES.dawn, now);
}

/** Głos pod urokiem i głos Śpiocha w dzień parzysty nie są liczone. */
const mute = (s, p) => p.id === s.cursed || (p.role === 'spioch' && s.round % 2 === 0);

/**
 * Wianek Dziewicy: liczy się pierwszy ważny głos na nią oddany przez kogoś żywego, a kolejność ustala chwila ostatniej zmiany głosu.
 * Rozstrzyga się dopiero po zamknięciu głosowania, żeby pomyłkowe dotknięcie telefonu dało się cofnąć. Zwraca osobę, która odpada, albo null.
 */
function wreath(s, votes) {
  const her = alive(s).find((p) => face(p) === 'dziewica' && !p.touched);
  const first = her && s.order.map((id) => find(s, id)).find((p) => p.alive && votes[p.id] === her.id);
  if (!first) return null;
  her.touched = true;
  const works = her.role === 'dziewica' && s.drunk !== her.id;
  if (works && !inBand(first) && !ROLES[first.role].kind) return first;
  const drunk = s.drunk === her.id;
  her.info.push({ round: s.round, day: true, ...(drunk ? {} : { among: [first.id], weight: 3 }),
    text: `Pierwszy głos na ciebie: ${first.name}. ${drunk ? 'Po bimbrze wianek nie zadziałał i jego moc przepadła.' : 'Wianek milczał, więc to ktoś z bandy albo pechowiec.'}` });
  if (her.role === 'dziewica') s.log.push(`Dzień ${s.round}: pierwszy głos na Dziewicę (${her.name}): ${first.name}. Wianek nie zadziałał.`);
  return null;
}

function resolveVote(s, now) {
  const votes = {};
  for (const p of alive(s)) if (s.votes[p.id] && !mute(s, p)) votes[p.id] = s.votes[p.id];
  const struck = wreath(s, votes);
  if (struck) { // dzień kończy się bez wyroku, a głosy z dzwonnicy zostają na później
    const her = alive(s).find((p) => p.role === 'dziewica');
    s.maiden = { her: her.id, who: struck.id };
    s.tally = null;
    s.log.push(`Dzień ${s.round}: pierwszy głos na Dziewicę (${her.name}): ${struck.name}. Wianek zadziałał i wyroku nie ma.`);
    kill(s, struck, 'wianek');
    checkWin(s);
    s.dusk = { who: struck.id, maiden: her.id };
    enter(s, 'dusk', TIMES.dusk, now);
    return;
  }
  for (const p of dead(s)) {
    if (!s.votes[p.id] || s.votes[p.id] === NONE) continue;
    votes[p.id] = s.votes[p.id];
    p.spent = true;
  }
  const counts = count(Object.values(votes));
  const top = leader(counts);
  const condemned = top && top.id !== NONE && top.n >= 2 ? top.id : null;
  const topPerson = leader(Object.fromEntries(Object.entries(counts).filter(([k]) => k !== NONE)))?.id || null;
  for (const p of dead(s)) if (votes[p.id]) p.missed = votes[p.id] !== condemned;
  s.tally = { votes, counts, condemned, top: topPerson };
  enter(s, 'sentence', condemned ? TIMES.sentence : TIMES.sentenceNone, now);
}

/**
 * Ostatnie tchnienie: gdy banda wyraźnie prowadzi, Guślarz oddaje głos jednej osobie z dzwonnicy, której głos był chybiony.
 * Chybiony, czyli wskazana osoba nie została tego dnia skazana. Losują wszyscy tacy, także z bandy, bo inaczej los zdradzałby karty.
 */
function lastBreath(s) {
  const good = alive(s).filter((p) => !inBand(p)).length;
  const band = alive(s).length - good;
  if (s.breaths.length >= BREATH.max || good + band < BREATH.living || good >= band * BREATH.below) return;
  const [lucky] = draw(s, dead(s).filter((p) => p.spent && p.missed && !s.breaths.some((b) => b.who === p.id)), 1, 'tchnienie');
  if (!lucky || luck(s, 'dzwon') >= BREATH.chance) return;
  lucky.spent = false;
  s.breaths.push({ who: lucky.id, round: s.round });
  s.log.push(`Dzień ${s.round}: Ostatnie tchnienie i jeszcze jeden głos ma ${lucky.name}.`);
}

/** Wydarzenia poranka: najwyżej jedno dziennie. */
function morning(s) {
  if (!s.eventsOn) return;
  lastBreath(s);
  if (s.breaths.at(-1)?.round !== s.round) visit(s);
}

/** Karty, które jasnowidz może wymienić: prawdziwe, żywych osób z wioski i jeszcze nieznane wszystkim. */
function hiddenCards(s) {
  const known = ['glupek', ...(s.pardonUsed ? ['soltys'] : []), ...(s.calls.length ? ['dziecko'] : []), ...(s.maiden ? ['dziewica'] : [])];
  return [...new Set(alive(s).filter((p) => !inBand(p)).map((p) => p.role))].filter((r) => !known.includes(r));
}

function visit(s) {
  if (s.seer || s.round < SEER.first) return;
  const good = alive(s).filter((p) => !inBand(p)).length;
  const behind = good < (alive(s).length - good) * SEER.below;
  if (luck(s, 'gość') >= (behind ? SEER.chance : SEER.idle)) return;
  const cards = hiddenCards(s);
  const fool = alive(s).some((p) => p.role === 'glupek') && (cards.length < 2 || luck(s, 'głupek') < SEER.fool);
  if (!fool && cards.length < 2) return; // jedna karta to za mało, jasnowidz poczeka
  const size = luck(s, 'ile kart') < 0.5 ? 2 : 3;
  const drawn = fool ? [] : cards.map((c) => [luck(s, 'karta' + c), c]).sort((a, b) => a[0] - b[0]).slice(0, size).map((x) => x[1]);
  const served = alive(s).find((p) => p.id === s.drunk && !inBand(p) && drawn.includes(p.role));
  // served (kto) zna tylko silnik i banda, wszyscy słyszą samą nazwę karty; claims: kto przyznał się potem do karty
  s.seer = { round: s.round, fool, poisoned: served?.role || null, served: served?.id || null, cards: served ? [] : drawn, claims: [] };
  s.log.push(`Dzień ${s.round}: Wędrowny jasnowidz mówi, ${served ? `że tej nocy zatruto kartę ${ROLES[served.role].name}` : `że wśród żywych jest ${fool ? 'Wioskowy głupek' : drawn.map((c) => ROLES[c].name).join(', ')}`}.`);
}

/** Co dziś powiedział Wędrowny jasnowidz: { fool, poisoned, cards } albo null. */
export const seerOf = (s) => (s.phase === 'day' && s.seer?.round === s.round ? { fool: s.seer.fool, poisoned: s.seer.poisoned, cards: s.seer.cards } : null);

/** Kto ma dziś Ostatnie tchnienie. */
export const breathOf = (s) => (s.phase === 'day' && s.breaths.at(-1)?.round === s.round ? s.breaths.at(-1).who : null);

function resolveSentence(s, now) {
  const p = find(s, s.tally.condemned);
  if (!p) {
    s.log.push(`Dzień ${s.round}: nikt nie został skazany.`);
    // Został tylko Czort i ktoś, kogo noc nie ruszy (Wiedźmak ma talizman, Klucznik zamyka jedyne drzwi): bez wyroku gra nie miałaby końca
    if (alive(s).length === 2 && alive(s).some((x) => ['wiedzmak', 'klucznik'].includes(x.role))) { s.winner = 'czarty'; enter(s, 'end', 0, now); } else nextNight(s, now);
    return;
  }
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
  if (s.skipNight) { // Zegarmistrz zabrał noc: nikt nic nie robi i od razu świta
    s.skipNight = false;
    s.drunk = s.cursed = null;
    s.dawn = { victim: null, whisper: null, stolen: true };
    s.log.push(`Noc ${s.round}: nie nadeszła.`);
    enter(s, 'dawn', TIMES.dawn, now);
    return;
  }
  enter(s, 'night', TIMES.night, now);
}

/** Przejście do następnej fazy (czas minął albo wszyscy gotowi, albo ktoś kliknął „Dalej” na TV). */
export function advance(s, now) {
  switch (s.phase) {
    case 'roles':
      if (s.masks.length) s.log.push(`Maski od Czorta: ${s.masks.map((m) => `${ROLES[m.role].name} (${nameOf(s, m.to)})`).join(', ')}.`);
      nextNight(s, now);
      break;
    case 'night': resolveNight(s, now); break;
    case 'dawn': s.said = []; s.plan = null; s.slips = {}; if (s.winner) enter(s, 'end', 0, now); else { morning(s); enter(s, 'day', s.dayLen, now); } break;
    case 'day': s.votes = {}; s.order = []; enter(s, 'vote', TIMES.vote, now); break;
    case 'shot': resolveShot(s, null, now); break;
    case 'vote': resolveVote(s, now); break;
    case 'sentence': resolveSentence(s, now); break;
    case 'dusk': if (s.winner) enter(s, 'end', 0, now); else nextNight(s, now); break;
    default: return false;
  }
  return true;
}

/** Ustawia zegar fazy od nowa, także w czasie pauzy. */
export function setClock(s, seconds, now) {
  if (s.pausedLeft != null) s.pausedLeft = seconds * 1000;
  else s.deadline = now + seconds * 1000;
}

export function pause(s, now) {
  if (!s.deadline && s.pausedLeft == null) return false;
  if (s.pausedLeft == null) { s.pausedLeft = Math.max(0, s.deadline - now); s.deadline = 0; s.pausedAt = now; }
  else {
    s.deadline = now + s.pausedLeft;
    s.pausedLeft = null;
    s.startedAt += now - (s.pausedAt || now); // przerwa nie liczy się do czasu fazy
  }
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
    night: () => now - s.startedAt >= (people.length ? TIMES.nightMin : TIMES.nightBots) * 1000 && a.every((p) => s.picks[p.id]),
    day: () => (people.some((p) => p.alive) ? Object.keys(s.ready).length >= readyNeeded(s) : now - s.startedAt > TIMES.dayBots * 1000),
    // o świcie każdy ma czas przeczytać kartę, bo w dzień karty są zamknięte
    dawn: () => (s.winner || !people.length ? now - s.startedAt > (s.winner ? TIMES.dawnEnd : TIMES.dawnBots) * 1000 : a.some((p) => !p.bot) && a.every((p) => p.bot || s.ready[p.id])),
    vote: () => s.players.every((p) => s.votes[p.id] || !canVote(p)),
  }[s.phase];
  if (early?.() || (s.deadline && now >= s.deadline)) return advance(s, now);
  return false;
}

// ——— Widoki ———
function progress(s) {
  const a = alive(s);
  if (s.phase === 'roles') return [Object.keys(s.ready).length, s.players.filter((p) => !p.bot).length];
  if (s.phase === 'night') return [a.filter((p) => s.picks[p.id]).length, a.length];
  if (s.phase === 'dawn') return s.winner || !a.some((p) => !p.bot) ? null : [Object.keys(s.ready).length, a.filter((p) => !p.bot).length];
  if (s.phase === 'day') return a.some((p) => !p.bot) ? [Object.keys(s.ready).length, readyNeeded(s)] : null;
  if (s.phase === 'vote') return [Object.keys(s.votes).length, s.players.filter(canVote).length];
  return null;
}

/** To, co wolno zobaczyć każdemu. Role dopiero po zakończeniu gry. */
export function publicView(s, now) {
  const end = s.phase === 'end';
  return {
    phase: s.phase, round: s.round, pardonUsed: s.pardonUsed, paused: s.pausedLeft != null,
    left: s.pausedLeft ?? (s.deadline ? Math.max(0, s.deadline - now) : null),
    players: s.players.map((p) => ({ id: p.id, name: p.name, alive: p.alive, bot: !!p.bot, spent: !!p.spent, ...(end ? { role: p.role, first: p.first, mask: p.mask, end: p.end } : {}) })),
    progress: progress(s),
    said: s.phase === 'day' ? s.said.map(({ id, text }) => ({ id, text })) : [],
    chat: s.phase === 'day' ? s.chat.filter((c) => c.round === s.round).slice(-12).map(({ n, by, to, q, a }) => ({ n, by, to, q, a })) : [],
    slips: s.phase === 'day' ? s.slips : {},
    slipsNeeded: s.phase === 'day' ? marksNeeded(s) : 0,
    calls: s.phase === 'day' ? s.calls.filter((x) => x.round === s.round).map(({ by, list }) => ({ by, list })) : [],
    breath: breathOf(s),
    seer: seerOf(s),
    hired: s.phase === 'shot' ? s.hired : null,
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
  const r = ROLES[face(p)];
  const mates = inBand(p) ? s.players.filter((x) => x.id !== id && inBand(x)).map((x) => ({ id: x.id, name: x.name, role: ROLES[x.role].name }))
    : p.role === 'szwagier' ? s.players.filter((x) => x.id !== id && x.role === 'szwagier').map((x) => ({ id: x.id, name: x.name, role: r.name })) : [];
  // Czort widzi wszystkie maski, pomocnik tylko swoje i dopiero wtedy, gdy Czort skończy je rozdawać
  const boss = p.first === 'czort';
  const masks = !inBand(p) || (!boss && !masksSettled(s)) ? [] : s.masks.map((m, i) => ({ i, role: m.role, to: m.to })).filter((m) => boss || m.to === id);
  return {
    role: face(p), mates, masks, boss, settled: inBand(p) && masksSettled(s), info: p.info, ready: !!s.ready[id],
    ask: s.phase === 'night' && p.alive ? ((p.role === 'czort' && czortRests(s)) || blabs(s, p) ? r.askFirst : p.shown ? null : r.ask) || PLOTKA : null, canWait: canWait(s, p), size: pickSize(s, p),
    targets: targets(s, p), pick: s.phase === 'night' ? s.picks[id] || null : null,
    vote: s.phase === 'vote' ? s.votes[id] || null : null,
    canPardon: canPardon(s, p), canFish: canFish(s, p), canShoot: s.phase === 'shot' && s.hired === id, slip: s.phase === 'day' ? s.slips[id] || null : null, canCall: canCall(s, p), called: !!p.called, sayLeft: sayLeft(s, id), canClock: canClock(s, p), clocked: !!p.clocked,
  };
}
