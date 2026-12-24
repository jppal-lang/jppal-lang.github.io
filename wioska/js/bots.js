// Wirtualni sąsiedzi: zajmują wolne domy. Wybory podejmuje ten plik, a AI układa tylko słowa ich kwestii
// (jedno zapytanie na dzień, patrz Narrator.voices). Bez AI zostają gotowe zdania.
// Grają uczciwie: korzystają tylko ze swojej karty (privateView) i z tego, co widzą wszyscy.
// Rozmowy przy stole nie słyszą, dlatego w głosowaniu częściowo idą za głosami prawdziwych graczy.
import * as G from './engine.js';
import { bandSize, ROLES } from './roles.js';

/** Stały „nastrój” 0–1 dla pary osób w danej rundzie, żeby wypowiedź zgadzała się z głosem. */
function mood(s, ...parts) {
  let h = s.seed;
  for (const c of parts.join('|') + '|' + s.round) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
const choose = (list, x) => list[Math.floor(x * list.length)];
const living = (s, id) => s.players.filter((p) => p.alive && p.id !== id);

const friends = (s, id) => new Set(G.privateView(s, id).mates.map((m) => m.id));

/** Jak bardzo bot podejrzewa każdą żywą osobę. */
export function suspicion(s, id) {
  const me = s.players.find((p) => p.id === id);
  const mates = friends(s, id);
  const score = {};
  const sure = s.seer?.fool ? 8.5 : 10; // wiadomo, że ktoś dostaje zmyślone wiadomości, może właśnie ja
  const claims = claimsOf(s);
  const cleared = s.players.find((p) => p.end?.cause === 'czarnonoc')?.id; // kartę tej osoby znają wszyscy, była po stronie wioski
  for (const p of living(s, id)) {
    let v = mood(s, id, p.id);
    for (const i of me.info) if (i.about === p.id) v += i.band === true ? sure : i.band === false ? -sure * 0.4 : i.out ? 0.4 : 0;
    for (const i of me.info) if (i.among?.includes(p.id)) v += i.weight;
    for (const h of s.history) {
      const joined = h.votes[p.id] === h.who;
      if (h.band) v += joined ? -0.8 : 0.3;
      else if (joined) v += 0.5;
      if (cleared && h.who !== cleared && h.votes[p.id] === cleared) v += 0.5;
    }
    for (const c of s.said) if (c.about === p.id && c.id !== id) v += c.kind === 'siarka' ? 2 : c.kind === 'czysto' ? -1 : 0.2;
    const said = claims.find((c) => c.id === p.id);
    if (said) {
      const same = claims.filter((c) => c.card === said.card).length;
      if (said.card !== 'szwagier' && me.alive && me.role === said.card) v += 10; // to moja karta, więc ta osoba kłamie
      else v += same > (said.card === 'szwagier' ? 2 : 1) ? 1.2 : -1.2;
    }
    if (s.dawn?.whisper === p.id) v += 0.4;
    if (s.maiden && s.maiden.her === p.id) v -= 10; // wianek zadziałał przy wszystkich, więc to na pewno Dziewica
    if (mates.has(p.id)) v -= 20;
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
  if (G.inBand(me)) return mood(s, id, 'podszycie') < 0.15 ? choose(cards, mood(s, id, 'cudza karta')) : null;
  return cards.includes(me.role) && mood(s, id, 'przyznanie') < 0.5 ? me.role : null;
}

const worst = (score) => Object.entries(score).sort((a, b) => b[1] - a[1])[0]?.[0];

export function nightPick(s, id) {
  const me = s.players.find((p) => p.id === id);
  const list = G.targets(s, me);
  if (!list.length) return null;
  const score = suspicion(s, id);
  const role = G.privateView(s, id).role; // Wioskowy głupek też nie wie, że nim jest
  if (role === 'jasnowidzka') {
    const fresh = list.filter((x) => !me.info.some((i) => i.about === x));
    if (fresh.length) return fresh.sort((a, b) => score[b] - score[a])[0];
  }
  if (role === 'mlynarz' && !me.shown) return s.round < 2 ? G.NONE : list.sort((a, b) => score[a] - score[b])[0]; // pokazuje się temu, komu najbardziej ufa
  if (role === 'klucznik') return list.sort((a, b) => score[b] - score[a]).slice(0, G.privateView(s, id).size);
  if (role === 'czort') {
    const known = [...me.info.map((i) => [i.card, i.about]), ...claimsOf(s).map((c) => [c.card, c.id]), ...(s.seer?.served ? [[s.seer.poisoned, s.seer.served]] : [])];
    const prize = known.find(([card, x]) => ['jasnowidzka', 'strazak', 'muzykant', 'klucznik', 'gajowy'].includes(card) && list.includes(x) && !friends(s, id).has(x));
    if (prize) return prize[1];
  }
  if (['strazak', 'czort', 'bimbrownik', 'wiedzma', 'gadula'].includes(role)) return choose(list, mood(s, id, 'noc'));
  return list.sort((a, b) => score[b] - score[a])[0];
}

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
export function sentence(s, id) {
  const me = s.players.find((p) => p.id === id);
  const score = suspicion(s, id);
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

export function ballot(s, id) {
  const me = s.players.find((p) => p.id === id);
  const score = suspicion(s, id);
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

/** Kto i co powie w dzisiejszej naradzie: najwyżej 6 osób, co dzień od innej. */
function plan(s) {
  const bots = s.players.filter((p) => p.bot); // z dzwonnicy też wolno rozmawiać
  const from = bots.length ? s.round % bots.length : 0;
  const speakers = [...bots.slice(from), ...bots.slice(0, from)].slice(0, 6);
  const said = [];
  for (const p of speakers) said.push(sentence({ ...s, said }, p.id));
  return said;
}

/** Krok wszystkich botów, wołany co chwilę przez TV. Zwraca 'pardon', 'call', 'plan', true albo false. */
export function step(s, now) {
  const bots = s.players.filter((p) => p.bot);
  const elapsed = (now - s.startedAt) / 1000;
  let moved = false;
  if (s.phase === 'night') {
    for (const p of bots) if (p.alive && !s.picks[p.id] && elapsed > 3 + mood(s, p.id, 'czas') * 7) moved = G.pick(s, p.id, nightPick(s, p.id)) || moved;
  } else if (s.phase === 'dawn') {
    for (const p of bots) if (G.canFish(s, p)) moved = G.fish(s, p.id, fishPick(s, p.id)) || moved;
  } else if (s.phase === 'day') {
    if (!s.plan) { s.plan = plan(s); return s.plan.length ? 'plan' : false; }
    if (s.said.length < s.plan.length && elapsed > 8 + s.said.length * 7) {
      const line = s.plan[s.said.length];
      s.said.push(line);
      if (line.card) s.seer.claims.push({ id: line.id, card: line.card });
      moved = true;
    }
    if (elapsed > 30) for (const p of bots) {
      const list = callPick(s, p.id);
      if (list && G.callBand(s, p.id, list, now)) return 'call';
      // Zegarmistrz oszczędza wiosce noc, gdy zostało już niewiele domów
      if (G.canClock(s, p) && s.drunk !== p.id && living(s, p.id).length <= 6) moved = G.stopClock(s, p.id) || moved;
    }
  } else if (s.phase === 'vote') {
    if (bots.length === s.players.length) { // demo: głosy padają po kolei, żeby było co oglądać
      for (const p of bots) if (!s.votes[p.id] && G.canVote(p) && elapsed > 6 + mood(s, p.id, 'głos') * 9) moved = G.vote(s, p.id, ballot(s, p.id)) || moved;
      return moved;
    }
    const waiting = s.players.some((p) => !p.bot && !s.votes[p.id] && G.canVote(p));
    if (!waiting || s.deadline - now < 6000) for (const p of bots) if (!s.votes[p.id] && G.canVote(p)) moved = G.vote(s, p.id, ballot(s, p.id)) || moved;
  } else if (s.phase === 'sentence') {
    const mayor = bots.find((p) => G.canPardon(s, p));
    // ułaskawia tylko kogoś, komu naprawdę ufa
    if (mayor && elapsed > 5 && suspicion(s, mayor.id)[s.tally.condemned] < 0.2 && G.pardon(s, mayor.id, now)) return 'pardon';
  }
  return moved;
}
