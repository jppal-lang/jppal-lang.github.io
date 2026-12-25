// Wirtualni sąsiedzi: zajmują wolne domy. Wybory podejmuje ten plik, a AI układa tylko słowa ich kwestii
// (jedno zapytanie na dzień, patrz Narrator.voices). Bez AI zostają gotowe zdania.
// Grają uczciwie: korzystają tylko ze swojej karty (privateView) i z tego, co widzą wszyscy.
// Rozmowy przy stole nie słyszą, dlatego w głosowaniu częściowo idą za głosami prawdziwych graczy.
import * as G from './engine.js';
import { bandSize, ROLES } from './roles.js';
import { jot } from './journal.js';

/** Stały „nastrój” 0–1 dla pary osób w danej rundzie, żeby wypowiedź zgadzała się z głosem. */
export function mood(s, ...parts) {
  let h = s.seed;
  for (const c of parts.join('|') + '|' + s.round) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
const choose = (list, x) => list[Math.floor(x * list.length)];
const living = (s, id) => s.players.filter((p) => p.alive && p.id !== id);

const friends = (s, id) => new Set(G.privateView(s, id).mates.map((m) => m.id));

/** Jak bardzo bot podejrzewa każdą żywą osobę. Do `why` trafiają powody: { osoba: { powód: punkty } }. */
export function suspicion(s, id, why = null) {
  const me = s.players.find((p) => p.id === id);
  const mates = friends(s, id);
  const score = {};
  const sure = s.seer?.fool ? 8.5 : 10; // wiadomo, że ktoś dostaje zmyślone wiadomości, może właśnie ja
  const claims = claimsOf(s);
  const cleared = s.players.find((p) => p.end?.cause === 'czarnonoc')?.id; // kartę tej osoby znają wszyscy, była po stronie wioski
  for (const p of living(s, id)) {
    let v = mood(s, id, p.id);
    const add = (points, text) => {
      v += points;
      if (why) { why[p.id] ||= {}; why[p.id][text] = (why[p.id][text] || 0) + points; }
    };
    for (const i of me.info) if (i.about === p.id) {
      if (i.band === true) add(sure, 'karta bota mówi, że to czarcia banda');
      else if (i.band === false) add(-sure * 0.4, 'karta bota mówi, że to ktoś z wioski');
      else if (i.out) add(0.4, 'ktoś wychodził nocą z tego domu');
    }
    for (const i of me.info) if (i.among?.includes(p.id)) add(i.weight, i.weight > 0 ? 'karta bota wskazuje kilka osób, w tym tę' : 'karta bota mówi, że ta osoba może być z wioski');
    for (const h of s.history) {
      const joined = h.votes[p.id] === h.who;
      if (h.band) add(joined ? -0.8 : 0.3, joined ? 'jej głos pomógł skazać kogoś z bandy' : 'nie ma jej głosu na skazaną osobę z bandy');
      else if (joined) add(0.5, 'jej głos pomógł skazać kogoś niewinnego');
      if (cleared && h.who !== cleared && h.votes[p.id] === cleared) add(0.5, 'jej głos padł na kogoś, kto na pewno był z wioski');
    }
    for (const c of s.said) if (c.about === p.id && c.id !== id) {
      if (c.kind === 'siarka') add(2, 'ktoś na naradzie wprost ją oskarża');
      else if (c.kind === 'czysto') add(-1, 'ktoś na naradzie za nią ręczy');
      else add(0.2, 'ktoś na naradzie też ją podejrzewa');
    }
    const said = claims.find((c) => c.id === p.id);
    if (said) {
      const same = claims.filter((c) => c.card === said.card).length;
      if (said.card !== 'szwagier' && me.alive && me.role === said.card) add(10, 'podaje się za kartę, którą ma ten bot'); // to moja karta, więc ta osoba kłamie
      else if (same > (said.card === 'szwagier' ? 2 : 1)) add(1.2, 'kilka osób przyznaje się do tej samej karty');
      else add(-1.2, 'przyznaje się do karty, o której mówił jasnowidz');
    }
    if (s.dawn?.whisper === p.id) add(0.4, 'cała wieś o niej plotkuje');
    if (s.maiden && s.maiden.her === p.id) add(-10, 'to na pewno Dziewica'); // wianek zadziałał przy wszystkich, więc to na pewno Dziewica
    if (mates.has(p.id)) add(-20, 'to ktoś ze swoich');
    score[p.id] = v;
  }
  return score;
}
/** Karty, do których przyznali się żywi po wizycie Wędrownego jasnowidza. */
const claimsOf = (s) => (s.seer?.claims || []).filter((c) => s.players.some((p) => p.id === c.id && p.alive));

/** Ujawnienie karty po wizycie jasnowidza: dobry sąsiad mówi prawdę, banda czasem się podszywa. Zwraca kartę albo null. */
export function claim(s, id) {
  const me = s.players.find((p) => p.id === id);
  const seen = G.seerOf(s);
  const cards = (seen?.poisoned ? [seen.poisoned] : seen?.cards || []).filter((c) => c !== 'wiedzmak'); // kto powie, że jest Wiedźmakiem, tego wieś wynajmuje
  if (!me.alive || !cards.length) return null;
  const lie = s.lies[id]?.card; // kto już komuś napisał, kim niby jest, ten nie zmienia wersji
  if (G.inBand(me) && lie) return cards.includes(lie) ? lie : null;
  if (G.inBand(me)) return mood(s, id, 'podszycie') < 0.15 ? choose(cards, mood(s, id, 'cudza karta')) : null;
  return cards.includes(me.role) && mood(s, id, 'przyznanie') < 0.5 ? me.role : null;
}

/** Dwa najmocniejsze powody podejrzeń wobec jednej osoby, zwykłym zdaniem. Przy `trust` powody zaufania. */
function because(why, id, trust = false) {
  const list = Object.entries(why[id] || {}).filter(([, v]) => (trust ? v < 0 : v > 0)).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 2).map((x) => x[0]);
  return list.join('; ') || (trust ? 'nic na nią nie ma' : 'samo przeczucie, bez dowodów');
}

const worst = (score) => Object.entries(score).sort((a, b) => b[1] - a[1])[0]?.[0];

/** Nocny wybór i jego powód: [cel, dlaczego]. */
function nightChoice(s, id) {
  const me = s.players.find((p) => p.id === id);
  const list = G.targets(s, me);
  if (!list.length) return [null, ''];
  const why = {};
  const score = suspicion(s, id, why);
  const bySuspicion = (a, b) => score[b] - score[a];
  const role = G.privateView(s, id).role; // Wioskowy głupek też nie wie, że nim jest
  if (role === 'jasnowidzka') {
    const [fresh] = list.filter((x) => !me.info.some((i) => i.about === x)).sort(bySuspicion);
    if (fresh) return [fresh, `jeszcze nie zna tej osoby; ${because(why, fresh)}`];
  }
  if (role === 'mlynarz' && !me.shown) { // pokazuje się temu, komu najbardziej ufa
    if (s.round < 2) return [G.NONE, 'pierwszej nocy nie wie jeszcze, komu ufać'];
    const friend = list.sort((a, b) => score[a] - score[b])[0];
    return [friend, `tej osobie ufa najbardziej: ${because(why, friend, true)}`];
  }
  if (role === 'klucznik') return [list.sort(bySuspicion).slice(0, G.privateView(s, id).size), 'zamyka tych, których najbardziej podejrzewa'];
  if (role === 'czort') {
    const known = [...me.info.map((i) => [i.card, i.about]), ...claimsOf(s).map((c) => [c.card, c.id]), ...(s.seer?.served ? [[s.seer.poisoned, s.seer.served]] : [])];
    const prize = known.find(([card, x]) => ['jasnowidzka', 'strazak', 'muzykant', 'klucznik', 'gajowy'].includes(card) && list.includes(x) && !friends(s, id).has(x));
    if (prize) return [prize[1], `słyszy, że to ${ROLES[prize[0]].name}, a ta karta jest groźna dla bandy`];
  }
  if (['strazak', 'czort', 'bimbrownik', 'wiedzma', 'gadula'].includes(role)) return [choose(list, mood(s, id, 'noc')), 'wybór na chybił trafił'];
  const target = list.sort(bySuspicion)[0];
  return [target, because(why, target)];
}
export const nightPick = (s, id) => nightChoice(s, id)[0];

/** O kogo Rybak pyta o świcie: o dwie osoby, najlepiej takie, o których jeszcze nic nie wie. */
export function fishPick(s, id) {
  const me = s.players.find((p) => p.id === id);
  const known = (x) => (me.info.some((i) => i.among?.includes(x)) ? 1 : 0);
  return living(s, id).map((p) => p.id).sort((a, b) => known(a) - known(b) || mood(s, id, a, 'ryba') - mood(s, id, b, 'ryba')).slice(0, 2);
}

const SAY = {
  siarka: ['Mówię wprost, od tej osoby czuć siarkę: {x}.', 'Głowę daję, że z Czortem trzyma {x}.'],
  czysto: ['Ręczę za jedną osobę: {x}.', 'Kto jak kto, ale {x} ma czyste sumienie.'],
  podejrzenie: ['Nie podoba mi się dziś {x}.', 'Coś kręci {x}, ja to widzę.', '{x} za cicho siedzi, a cicha woda brzegi rwie.', 'Mój pies szczeka tylko na jedną osobę: {x}.'],
  nic: ['Ja tam nic nie wiem, ja tylko sieję i orzę.', 'U mnie spokój, tylko krowa patrzy podejrzliwie.', 'Nie znam się, ale się wypowiem: ktoś tu kłamie.', 'Najpierw rosół, potem oskarżenia.'],
  karta: ['Jasnowidz mówił o mnie. Moja karta to {k}.', 'Dobrze, powiem wprost. Moja karta to {k}.', 'Nie ma co się kryć. {k}, to ja.'],
};

/** Jedno zdanie na naradę: { id, kind, about, card, text }. */
export function sentence(s, id, why = {}) {
  const me = s.players.find((p) => p.id === id);
  const score = suspicion(s, id, why);
  const target = worst(score);
  const alive = (x) => s.players.some((p) => p.id === x && p.alive);
  let kind = score[target] > 0.85 ? 'podejrzenie' : 'nic';
  let about = target;
  if (score[target] > 8 || (G.inBand(me) && mood(s, id, 'blef') < 0.25)) kind = 'siarka';
  else if (me.role === 'jasnowidzka') {
    const clean = me.info.findLast((i) => i.band === false && alive(i.about));
    if (clean) { kind = 'czysto'; about = clean.about; }
  }
  const card = kind === 'siarka' ? null : claim(s, id);
  if (card) kind = 'karta';
  const spare = SAY[kind].filter((t) => !s.said.some((c) => c.template === t));
  const template = choose(spare.length ? spare : SAY[kind], mood(s, id, 'zdanie'));
  return { id, kind, about: ['nic', 'karta'].includes(kind) ? null : about, ...(card ? { card } : {}), template, text: template.replace('{k}', card && ROLES[card].name).replace('{x}', s.players.find((p) => p.id === about).name) };
}

export function ballot(s, id, why = null) {
  const me = s.players.find((p) => p.id === id);
  const score = suspicion(s, id, why);
  const people = {};
  for (const p of s.players) if (!p.bot && s.votes[p.id]) people[s.votes[p.id]] = (people[s.votes[p.id]] || 0) + 1;
  const total = Object.values(people).reduce((a, b) => a + b, 0);
  for (const [t, n] of Object.entries(people)) if (t in score) score[t] += (G.inBand(me) ? 1.2 : 0.8) * (n / total);
  const target = worst(score);
  // na dzwonnicy jest jeden głos do końca gry: czeka na pewny trop albo na ostatnie domy
  if (!me.alive && !(score[target] > 8 || living(s, id).length <= 4)) return G.NONE;
  if (!target || (score[target] < 1.2 && (people[G.NONE] || 0) > total / 2)) return G.NONE;
  return target;
}

/** Kogo bot wskaże dziś jako całą bandę; null = jeszcze czeka. */
export function callPick(s, id) {
  const me = s.players.find((p) => p.id === id);
  if (!G.canCall(s, me) || s.drunk === id) return null;
  if (G.inBand(me) && mood(s, id, 'niespodzianka') >= 0.03) return null;
  const caught = s.history.filter((h) => h.band).map((h) => h.who);
  const score = suspicion(s, id);
  const rest = Object.keys(score).sort((a, b) => score[b] - score[a]).slice(0, bandSize(s.players.length) - caught.filter((x) => x !== id).length);
  const list = [...caught.filter((x) => x !== id), ...rest];
  if (G.inBand(me)) return list;
  return rest.every((x) => score[x] > 8) || living(s, id).length <= 5 ? list : null;
}

const NIGHT_WORK = {
  jasnowidzka: 'sprawdza', strazak: 'czuwa pod domem', sasiadka: 'obserwuje dom', poslaniec: 'sprawdza ślady pod domem', gajowy: 'zastawia wnyki pod domem',
  muzykant: 'gra pod oknem', klucznik: 'próbuje zamknąć drzwi', mlynarz: 'pokazuje swoją kartę', czort: 'idzie zgasić światło', bimbrownik: 'częstuje bimbrem', wiedzma: 'rzuca urok',
};
const nameOf = (s, id) => s.players.find((p) => p.id === id).name;
function jotNight(s, p, target, why) {
  const { role } = G.privateView(s, p.id);
  const resting = role === 'czort' && (s.round === 1 || s.round === s.calmNight);
  const idle = resting || !NIGHT_WORK[role] || (role === 'mlynarz' && p.shown);
  const fool = p.role === role ? '' : ` (myśli, że to karta ${ROLES[role].name})`;
  if (target === G.NONE) jot(s, p.id, `czeka z pokazaniem karty${fool}`, why);
  else jot(s, p.id, `${idle ? 'nie używa mocy, tylko plotkuje' : NIGHT_WORK[role]}${fool}: ${[target].flat().map((x) => nameOf(s, x)).join(', ')}`, resting ? 'tej nocy Czort nikogo nie gasi' : why);
}
/** Dlaczego bot mówi na naradzie właśnie to. */
function motive(s, line, why) {
  const me = s.players.find((p) => p.id === line.id);
  if (line.kind === 'nic') return 'nikogo mocno nie podejrzewa';
  if (line.kind === 'karta') return G.inBand(me) ? 'podszywa się pod kartę, o której mówił jasnowidz' : 'jasnowidz mówił o tej karcie';
  if (line.kind === 'czysto') return 'wie to z własnej karty';
  if (G.inBand(me)) return 'trzyma z bandą i zrzuca winę na innych';
  return because(why, line.about);
}
function jotVote(s, p, why) {
  const target = s.votes[p.id];
  if (target === G.NONE) jot(s, p.id, p.alive ? 'nie wskazuje nikogo' : 'zachowuje głos na dzwonnicy', p.alive ? 'nikogo mocno nie podejrzewa' : 'ma już tylko jeden głos i czeka na pewny trop');
  else jot(s, p.id, `głosuje: ${nameOf(s, target)}`, `${G.inBand(p) ? 'trzyma z bandą, więc wskazuje kogoś spoza niej; ' : ''}${because(why, target)}`);
}

/** Kto i co powie w dzisiejszej naradzie: najwyżej 6 osób, co dzień od innej. */
function plan(s) {
  const bots = s.players.filter((p) => p.bot); // z dzwonnicy też wolno rozmawiać
  const from = bots.length ? s.round % bots.length : 0;
  const speakers = [...bots.slice(from), ...bots.slice(0, from)].slice(0, 6);
  const said = [];
  for (const p of speakers) {
    const why = {};
    const line = sentence({ ...s, said }, p.id, why);
    said.push(s.journal ? { ...line, why: motive(s, line, why) } : line);
  }
  return said;
}

function castVote(s, p) {
  const why = s.journal ? {} : null;
  const done = G.vote(s, p.id, ballot(s, p.id, why));
  if (done && why) jotVote(s, p, why);
  return done;
}
function goOut(s, p) {
  const [target, why] = nightChoice(s, p.id);
  const done = G.pick(s, p.id, target);
  if (done && s.journal) jotNight(s, p, target, why);
  return done;
}

/** Krok wszystkich botów, wołany co chwilę przez TV. Zwraca 'pardon', 'call', 'plan', true albo false. */
export function step(s, now) {
  const bots = s.players.filter((p) => p.bot);
  const elapsed = (now - s.startedAt) / 1000;
  let moved = false;
  if (s.phase === 'night') {
    for (const p of bots) if (p.alive && !s.picks[p.id] && elapsed > 3 + mood(s, p.id, 'czas') * 7) moved = goOut(s, p) || moved;
  } else if (s.phase === 'dawn') {
    for (const p of bots) if (G.canFish(s, p)) {
      const pair = fishPick(s, p.id);
      jot(s, p.id, `pyta, kto wracał ostatni: ${pair.map((x) => nameOf(s, x)).join(', ')}`, 'o tych osobach wie najmniej');
      moved = G.fish(s, p.id, pair) || moved;
    }
  } else if (s.phase === 'day') {
    if (!s.plan) { s.plan = plan(s); return s.plan.length ? 'plan' : false; }
    if (s.said.length < s.plan.length && elapsed > 8 + s.said.length * 7) {
      const line = s.plan[s.said.length];
      s.said.push(line);
      jot(s, line.id, `mówi: „${line.text}”`, line.why);
      if (line.card) s.seer.claims.push({ id: line.id, card: line.card });
      moved = true;
    }
    if (elapsed > 30) for (const p of bots) {
      const list = callPick(s, p.id);
      if (list && G.callBand(s, p.id, list, now)) {
        jot(s, p.id, `wskazuje całą bandę: ${list.map((x) => nameOf(s, x)).join(', ')}`, G.inBand(p) ? 'udaje Dziecko niespodziankę' : 'ma mocne podejrzenia albo zostało już mało domów');
        return 'call';
      }
      // Zegarmistrz oszczędza wiosce noc, gdy zostało już niewiele domów
      if (G.canClock(s, p) && s.drunk !== p.id && living(s, p.id).length <= 6) {
        jot(s, p.id, 'cofa sprężynę zegara', 'zostało mało domów, więc każda noc jest groźna');
        moved = G.stopClock(s, p.id) || moved;
      }
    }
  } else if (s.phase === 'vote') {
    if (bots.length === s.players.length) { // demo: głosy padają po kolei, żeby było co oglądać
      for (const p of bots) if (!s.votes[p.id] && G.canVote(p) && elapsed > 6 + mood(s, p.id, 'głos') * 9) moved = castVote(s, p) || moved;
      return moved;
    }
    const waiting = s.players.some((p) => !p.bot && !s.votes[p.id] && G.canVote(p));
    if (!waiting || s.deadline - now < 6000) for (const p of bots) if (!s.votes[p.id] && G.canVote(p)) moved = castVote(s, p) || moved;
  } else if (s.phase === 'sentence') {
    const mayor = bots.find((p) => G.canPardon(s, p));
    // ułaskawia tylko kogoś, komu naprawdę ufa
    if (mayor && elapsed > 5 && suspicion(s, mayor.id)[s.tally.condemned] < 0.2 && G.pardon(s, mayor.id, now)) {
      jot(s, mayor.id, `ułaskawia: ${nameOf(s, s.dusk.who)}`, 'ufa tej osobie');
      return 'pardon';
    }
  }
  return moved;
}
