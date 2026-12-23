import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../wioska/js/engine.js';
import { deck, NIGHT_ORDER, ROLES } from '../wioska/js/roles.js';

const mulberry = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/** Gra z ustalonymi rolami; identyfikator gracza = 'p0', 'p1'… */
function game(roles) {
  const s = G.newState(); s.size = 5;
  roles.forEach((_, i) => G.join(s, 'p' + i, 'Gracz' + i));
  G.start(s, 0);
  s.players.forEach((p, i) => { p.role = p.first = roles[i]; p.mask = null; });
  G.advance(s, 0); // noc 1
  return s;
}
const SEVEN = ['czort', 'kochanka', 'jasnowidzka', 'strazak', 'soltys', 'sasiadka', 'gospodarz'];
const toNight2 = (s) => { while (!(s.phase === 'night' && s.round === 2)) G.advance(s, 0); };
const last = (s, i) => s.players[i].info.at(-1)?.text;

test('skład: 5–15 graczy, zawsze jeden Czort i mniejszość bandy', () => {
  const seen = new Set();
  for (let i = 0; i < 3300; i++) {
    const n = 5 + i % 11;
    const d = deck(n, mulberry(i));
    d.forEach((r) => seen.add(r));
    assert.equal(new Set(d).size, d.includes('szwagier') ? n - 1 : n, 'bez powtórek poza Szwagrami');
    assert.ok(d.includes('jasnowidzka'));
    assert.ok(!(d.includes('kowal') && d.includes('wiedzmak')), 'najwyżej jedna postać odporna na atak');
    assert.equal(d.length, n);
    assert.equal(d.filter((r) => r === 'czort').length, 1);
    assert.ok(d.filter((r) => ROLES[r].side === 'czarty').length < n / 2 - 0.5);
    assert.ok([0, 2].includes(d.filter((r) => r === 'szwagier').length));
  }
  const all = Object.values(ROLES);
  const n = (f) => all.filter(f).length;
  assert.deepEqual([all.length, n((r) => r.side === 'wioska' && !r.kind), n((r) => r.kind === 'pechowiec'), n((r) => r.side === 'czarty')], [25, 16, 4, 5]);
  assert.equal(seen.size, 25, 'każda postać kiedyś się trafia');
});

const toVote = (s) => { while (s.phase !== 'vote') G.advance(s, 0); };
const infos = (s, i) => s.players[i].info.map((x) => x.text).join(' ');

test('maski: od 7 osób trzy postacie spoza gry, Czort rozdaje, pomocnik widzi tylko swoją', () => {
  for (let seed = 0; seed < 1100; seed++) {
    const n = 5 + seed % 11;
    const s = G.newState(); s.size = 5;
    for (let i = 0; i < n; i++) G.join(s, 'p' + i, 'G' + i);
    G.start(s, 0, mulberry(seed));
    if (n < 7) { assert.equal(s.masks.length, 0); continue; }
    assert.equal(new Set(s.masks.map((m) => m.role)).size, 3);
    if (n < 10) assert.ok(![...s.masks.map((m) => m.role), ...s.players.map((p) => p.mask)].includes('dziecko'));
    for (const m of s.masks) {
      assert.equal(ROLES[m.role].side, 'wioska');
      assert.ok(!s.players.some((p) => p.role === m.role || p.mask === m.role), 'nikt nie widzi u siebie tej karty');
    }
    const czort = s.players.find((p) => p.role === 'czort');
    const helper = s.players.find((p) => G.inBand(p) && p !== czort);
    const good = s.players.find((p) => !G.inBand(p));
    assert.equal(s.masks[0].to, czort.id);
    assert.equal(G.setMask(s, helper.id, 0, helper.id), false);
    assert.equal(G.setMask(s, czort.id, 0, good.id), false);
    assert.equal(G.setMask(s, czort.id, 7, helper.id), false);
    assert.equal(G.setMask(s, czort.id, 0, helper.id), true);
    assert.equal(G.privateView(s, helper.id).masks.length, 0, 'Czort jeszcze wybiera');
    G.setReady(s, czort.id);
    assert.equal(G.setMask(s, czort.id, 0, czort.id), false);
    assert.ok(G.privateView(s, helper.id).masks.every((m) => m.to === helper.id));
    assert.ok(G.privateView(s, helper.id).masks.some((m) => m.role === s.masks[0].role));
    assert.equal(G.privateView(s, czort.id).masks.length, 3);
    assert.equal(G.privateView(s, good.id).masks.length, 0);
    assert.ok(!('masks' in G.publicView(s, 0)));
  }
});

test('równe siły: do 6 osób wygrywa banda, od 7 jest jeszcze jedno głosowanie', () => {
  const small = game(['czort', 'jasnowidzka', 'sklepowa', 'gospodarz', 'soltys']); toNight2(small);
  small.players[3].alive = small.players[4].alive = false;
  G.pick(small, 'p0', 'p2'); G.advance(small, 0);
  assert.equal(small.winner, 'czarty');
  const big = game(SEVEN); toNight2(big);
  for (const i of [4, 5]) big.players[i].alive = false;
  G.pick(big, 'p0', 'p6'); G.advance(big, 0);
  assert.equal(big.winner, null);
  toVote(big);
  G.vote(big, 'p0', 'p2'); G.vote(big, 'p1', 'p2'); G.vote(big, 'p2', 'p1'); G.vote(big, 'p3', 'p1'); G.vote(big, 'p6', 'p1');
  G.advance(big, 0);
  assert.equal(big.tally.condemned, 'p1', 'dzwonnica przeważa');
});

test('Wiedźmak: trafia tylko Czorta, raz w grze; banda i Głupek mają wyzwanie na niby', () => {
  const day = (roles) => { const s = game(roles); while (s.phase !== 'day') G.advance(s, 0); return s; };
  const CAST = ['czort', 'kochanka', 'wiedzmak', 'glupek', 'soltys', 'sasiadka', 'gospodarz', 'kowal'];
  let s = day(CAST);
  assert.equal(G.hunt(s, 'p4', 'p0', 0), false, 'zwykły mieszkaniec nie ma wyzwania');
  s.players[3].mask = 'wiedzmak';
  for (const id of ['p3', 'p1', 'p0']) {
    assert.ok(G.privateView(s, id).canHunt);
    assert.equal(G.hunt(s, id, id === 'p0' ? 'p1' : 'p0', 0), true);
    assert.equal(s.phase, 'day'); assert.ok(s.players[0].alive && s.players[1].alive);
  }
  assert.equal(G.hunt(s, 'p3', 'p0', 0), false, 'tylko raz');
  assert.equal(G.publicView(s, 0).shots.length, 3);
  assert.equal(G.hunt(s, 'p2', 'p0', 0), true);
  assert.deepEqual([s.phase, s.dusk.heir, s.players[1].role, s.winner], ['dusk', true, 'czort', null], 'moc przejmuje Kochanka, jak po wyroku');
  s = day(['czort', 'kretacz', 'wiedzmak', 'glupek', 'soltys', 'sasiadka', 'gospodarz']);
  G.hunt(s, 'p2', 'p0', 0); assert.equal(s.winner, 'wioska');
  G.advance(s, 0); assert.equal(s.phase, 'end');
  s = day(CAST); G.hunt(s, 'p2', 'p1', 0);
  assert.equal(s.players[1].alive, true); assert.equal(G.hunt(s, 'p2', 'p0', 0), false);
});

test('Wiedźmak po bimbrze: ochrona nie działa, ale się nie zużywa, a bełt tego dnia chybia', () => {
  const s = game(['czort', 'bimbrownik', 'wiedzmak', 'jasnowidzka', 'soltys', 'sasiadka', 'gospodarz', 'grabarz']);
  const toDay = () => { do G.advance(s, 0); while (s.phase !== 'day'); };
  G.pick(s, 'p1', 'p2'); toDay();
  assert.match(last(s, 2), /ręka ci drży/); assert.equal(s.doorUsed, false);
  const copy = structuredClone(s);
  G.hunt(copy, 'p2', 'p0', 0);
  assert.equal(copy.phase, 'day'); assert.ok(copy.players[0].alive); assert.equal(copy.players[2].hunted, true);
  assert.deepEqual(Object.keys(G.publicView(copy, 0).shots[0]), ['by', 'target'], 'powód chybienia jest tajny');
  toNight2(s); G.pick(s, 'p1', 'p3'); toDay();
  G.hunt(s, 'p2', 'p0', 0); assert.equal(s.dusk?.czort, true, 'następnego dnia ręka już nie drży');
  const n = game(['czort', 'bimbrownik', 'wiedzmak', 'jasnowidzka', 'soltys', 'sasiadka', 'gospodarz', 'grabarz']); toNight2(n);
  G.pick(n, 'p1', 'p2'); G.pick(n, 'p0', 'p2'); G.advance(n, 0);
  assert.equal(n.dawn.victim, 'p2');
});

test('Dziecko niespodzianka: cała banda naraz wygrywa grę, pudło nic nie zdradza', () => {
  const day = (roles) => { const s = game(roles); while (s.phase !== 'day') G.advance(s, 0); return s; };
  const CAST = ['czort', 'kochanka', 'dziecko', 'glupek', 'bimbrownik', 'soltys', 'sasiadka', 'gospodarz', 'kowal', 'grabarz'];
  let s = day(CAST);
  s.players[3].mask = 'dziecko';
  assert.equal(G.callBand(s, 'p5', ['p0', 'p1', 'p4'], 0), false);
  for (const bad of [['p0', 'p1'], ['p0', 'p1', 'p1'], ['p0', 'p1', 'p2'], ['p0', 'p1', 'x'], null]) assert.equal(G.callBand(s, 'p2', bad, 0), false);
  assert.equal(G.callBand(s, 'p3', ['p0', 'p1', 'p4'], 0), true, 'Głupek wskazuje na niby');
  assert.equal(G.callBand(s, 'p0', ['p1', 'p4', 'p5'], 0), true, 'banda udaje');
  assert.deepEqual([s.phase, s.winner], ['day', null]);
  assert.deepEqual(Object.keys(G.publicView(s, 0).calls[0]), ['by', 'list']);
  s.players[1].alive = false; // liczą się też ci z dzwonnicy
  assert.equal(G.callBand(s, 'p2', ['p4', 'p0', 'p1'], 0), true);
  assert.deepEqual([s.phase, s.winner], ['dusk', 'wioska']); G.advance(s, 0); assert.equal(s.phase, 'end');
  s = day(CAST); G.callBand(s, 'p2', ['p0', 'p1', 'p5'], 0);
  assert.equal(s.winner, null); assert.equal(G.callBand(s, 'p2', ['p0', 'p1', 'p4'], 0), false, 'tylko raz');
  s = game(CAST); G.pick(s, 'p4', 'p2'); G.advance(s, 0); assert.match(last(s, 2), /w głowie ci szumi/);
  while (s.phase !== 'day') G.advance(s, 0);
  G.callBand(s, 'p2', ['p0', 'p1', 'p4'], 0); assert.equal(s.winner, null, 'po bimbrze chybia');
  for (let i = 0; i < 400; i++) assert.ok(!deck(5 + i % 5).includes('dziecko'));
});

test('kolejność nocy: Bimbrownik, Muzykant, Wiedźma, Strażak, Czort, wiadomości', () => {
  assert.deepEqual(NIGHT_ORDER.map((x) => x[0]), ['zegarmistrz', 'bimbrownik', 'muzykant', 'wiedzma', 'strazak', 'czort', 'wiadomosci']);
  const CAST = ['czort', 'bimbrownik', 'wiedzma', 'muzykant', 'strazak', 'kowal', 'jasnowidzka', 'gospodarz', 'sasiadka', 'soltys'];
  const night = (picks) => { const s = game(CAST); toNight2(s); for (const [a, b] of Object.entries(picks)) assert.ok(G.pick(s, a, b), a); G.advance(s, 0); return s; };
  let s = night({ p1: 'p4', p4: 'p7', p0: 'p7' });
  assert.equal(s.dawn.victim, 'p7', 'Bimbrownik przed Strażakiem');
  s = night({ p3: 'p4', p4: 'p7', p0: 'p7' });
  assert.equal(s.dawn.victim, 'p7', 'Muzykant przed Strażakiem');
  s = night({ p1: 'p3', p3: 'p2', p2: 'p9' });
  assert.equal(s.cursed, 'p9', 'uciszony Muzykant nie zatrzyma Wiedźmy');
  s = night({ p3: 'p2', p2: 'p9' });
  assert.equal(s.cursed, null, 'Muzykant przed Wiedźmą');
  s = night({ p4: 'p5', p0: 'p5' });
  assert.equal(s.doorUsed, false, 'Strażak przed drzwiami: nie zużywają się');
  s = night({ p1: 'p5', p0: 'p5' });
  assert.equal(s.dawn.victim, 'p5', 'po bimbrze drzwi nie pomagają');
  s = night({ p6: 'p0', p0: 'p6' });
  assert.equal(s.players[6].info.length, 0, 'kto odpadł, nie dostaje wiadomości');
});

test('Zegarmistrz zabiera noc raz w grze, po cichu', () => {
  const CAST = ['czort', 'bimbrownik', 'zegarmistrz', 'glupek', 'soltys', 'sklepowa', 'gospodarz', 'jasnowidzka', 'spioch', 'grabarz'];
  const toDay = (s) => { do G.advance(s, 0); while (s.phase !== 'day'); };
  let s = game(CAST); toDay(s);
  s.players[3].mask = 'zegarmistrz';
  assert.equal(G.stopClock(s, 'p4'), false);
  assert.equal(G.stopClock(s, 'p3'), true); assert.equal(s.skipNight, false, 'Głupkowi się tylko wydaje');
  const before = JSON.stringify(G.publicView(s, 0));
  assert.equal(G.stopClock(s, 'p2'), true);
  assert.equal(JSON.stringify(G.publicView(s, 0)), before, 'nikt tego nie widzi');
  const news = s.players.map((p) => p.info.length);
  const phases = [];
  do { G.advance(s, 0); phases.push(s.phase); } while (s.phase !== 'day');
  assert.deepEqual(phases, ['vote', 'sentence', 'dawn', 'day']);
  assert.deepEqual([s.round, s.dawn.stolen, s.dawn.victim], [2, true, null]);
  assert.deepEqual(s.players.map((p) => p.info.length), news);
  assert.equal(G.stopClock(s, 'p2'), false);
  while (s.phase !== 'night') G.advance(s, 0);
  assert.equal(s.round, 3, 'następna noc już nadchodzi');
  s = game(CAST); G.pick(s, 'p1', 'p2'); toDay(s);
  assert.match(last(s, 2), /palce/);
  G.stopClock(s, 'p2'); assert.equal(s.skipNight, false, 'po bimbrze nic to nie daje');
});

test('Listonosz liczy nocnych gości', () => {
  const s = game(['czort', 'jasnowidzka', 'strazak', 'listonosz', 'gospodarz']); toNight2(s);
  G.pick(s, 'p0', 'p4'); G.pick(s, 'p1', 'p4'); G.pick(s, 'p2', 'p4'); G.pick(s, 'p4', 'p3'); G.pick(s, 'p3', 'p4');
  G.advance(s, 0);
  assert.match(last(s, 3), /domem: 3\./);
});

test('Grabarz poznaje kartę osoby zgaszonej w nocy', () => {
  const s = game(['czort', 'grabarz', 'sklepowa', 'gospodarz', 'soltys', 'kowal']); toNight2(s);
  G.pick(s, 'p0', 'p4'); G.advance(s, 0);
  assert.match(last(s, 1), /Gracz4: .*Sołtys/);
});

for (const [role, sign] of [['kowal', /klamkę/], ['wiedzmak', /przegonić/]]) test(`${ROLES[role].name} przeżywa pierwszy atak, drugiego już nie`, () => {
  const s = game(['czort', role, 'sklepowa', 'gospodarz', 'soltys', 'grabarz']); toNight2(s);
  G.pick(s, 'p0', 'p1'); G.advance(s, 0);
  assert.equal(s.dawn.victim, null); assert.match(last(s, 1), sign);
  while (s.phase !== 'night') G.advance(s, 0);
  G.pick(s, 'p0', 'p1'); G.advance(s, 0);
  assert.equal(s.dawn.victim, 'p1');
});

test('Gajowy: wnyki dają dwa imiona, w tym Czorta', () => {
  const s = game(['czort', 'gajowy', 'sklepowa', 'gospodarz', 'soltys', 'grabarz']); toNight2(s);
  assert.doesNotMatch(infos(s, 1), /zadziałały/);
  G.pick(s, 'p0', 'p3'); G.pick(s, 'p1', 'p3'); G.advance(s, 0);
  const i = s.players[1].info.at(-1);
  assert.equal(i.among.length, 2); assert.ok(i.among.includes('p0') && !i.among.includes('p1'));
});

test('Nauczycielka: trzy imiona i dokładnie jedno z bandy', () => {
  const s = game(['czort', 'kretacz', 'nauczycielka', 'gospodarz', 'soltys', 'grabarz', 'kowal']); G.advance(s, 0);
  const i = s.players[2].info[0];
  assert.equal(new Set(i.among).size, 3);
  assert.equal(i.among.filter((x) => ['p0', 'p1'].includes(x)).length, 1);
  toNight2(s); G.advance(s, 0);
  assert.equal(s.players[2].info.length, 1);
});

test('Muzykant ucisza Czorta, ale nie dwa razy z rzędu', () => {
  const s = game(['czort', 'bimbrownik', 'muzykant', 'jasnowidzka', 'sasiadka', 'gospodarz', 'kowal']); toNight2(s);
  G.pick(s, 'p2', 'p0'); G.pick(s, 'p0', 'p5'); G.pick(s, 'p4', 'p0'); G.advance(s, 0);
  assert.equal(s.dawn.victim, null);
  assert.match(last(s, 0), /kapela/); assert.match(last(s, 4), /nikt nie wychodził/);
  while (s.phase !== 'night') G.advance(s, 0);
  assert.equal(G.pick(s, 'p2', 'p0'), false);
  G.pick(s, 'p2', 'p1'); G.pick(s, 'p1', 'p3'); G.pick(s, 'p3', 'p0'); G.advance(s, 0);
  assert.match(last(s, 3), /poczęstował/, 'Bimbrownik zdążył przed kapelą');
  assert.doesNotMatch(infos(s, 1), /kapela/);
  while (s.phase !== 'night') G.advance(s, 0);
  G.pick(s, 'p2', 'p0'); G.pick(s, 'p1', 'p2'); G.pick(s, 'p0', 'p5'); G.advance(s, 0);
  assert.equal(s.dawn.victim, 'p5', 'Bimbrownik jest szybszy od Muzykanta');
});

test('Wiedźma zabiera głos na jeden dzień', () => {
  const s = game(['czort', 'wiedzma', 'jasnowidzka', 'soltys', 'grabarz', 'gospodarz', 'kowal']);
  G.pick(s, 'p1', 'p5'); G.advance(s, 0);
  assert.match(last(s, 5), /urok/);
  toVote(s); G.vote(s, 'p5', 'p0'); G.vote(s, 'p6', 'p0'); G.advance(s, 0);
  assert.equal(s.tally.condemned, null); assert.ok(!('p5' in s.tally.votes));
  toNight2(s); toVote(s); G.vote(s, 'p5', 'p0'); G.vote(s, 'p6', 'p0'); G.advance(s, 0);
  assert.equal(s.tally.condemned, 'p0');
});

test('Wioskowy głupek nie wie, kim jest, a jego moc i wiadomości są na niby', () => {
  const lies = new Set();
  for (let seed = 1; seed < 400; seed++) {
    const s = G.newState(); s.size = 9;
    for (let i = 0; i < 9; i++) G.join(s, 'p' + i, 'Gracz' + i);
    G.start(s, 0, mulberry(seed), ['glupek', 'czort', 'kochanka', 'jasnowidzka', 'gospodarz', 'soltys', 'kominiarz', 'szwagier', 'szwagier']);
    const p = s.players[0];
    const v = JSON.stringify(G.privateView(s, 'p0'));
    assert.ok(!v.includes('glupek') && !v.includes('głupek'));
    assert.equal(G.privateView(s, 'p0').role, p.mask);
    assert.ok(!s.players.some((x) => x.role === p.mask));
    assert.ok(!JSON.stringify(G.publicView(s, 0)).includes('mask'));
    G.advance(s, 0); toNight2(s);
    const t = G.targets(s, p);
    G.pick(s, 'p1', 'p4'); G.pick(s, 'p0', 'p4'); G.advance(s, 0);
    assert.ok(t.length); assert.equal(s.dawn.victim, 'p4', 'ani Strażak, ani Muzykant na niby nikogo nie ratuje');
    for (const i of p.info) { assert.ok(!/undefined|null/.test(i.text)); lies.add(p.mask); }
    while (s.phase !== 'night') G.advance(s, 0);
    if (['strazak', 'muzykant'].includes(p.mask)) assert.ok(!G.targets(s, p).includes('p4'));
  }
  assert.ok(lies.size >= 6, [...lies].join());
});

test('pechowcy: Kominiarz, Śpioch i Gaduła', () => {
  const s = game(['czort', 'kretacz', 'jasnowidzka', 'kominiarz', 'spioch', 'gospodarz', 'gadula', 'strazak']);
  G.pick(s, 'p2', 'p3'); G.pick(s, 'p6', 'p7'); G.advance(s, 0);
  assert.match(last(s, 2), /siarką/);
  assert.match(last(s, 0), /Gracz7: .*Strażak/); assert.equal(s.players[1].info.length, 0);
  toVote(s); G.vote(s, 'p4', 'p5'); G.vote(s, 'p1', 'p5'); G.advance(s, 0);
  assert.equal(s.tally.condemned, 'p5', 'w dzień nieparzysty Śpioch głosuje');
  G.advance(s, 0); G.advance(s, 0);
  G.pick(s, 'p2', 'p0'); G.pick(s, 'p7', 'p3'); G.pick(s, 'p0', 'p3'); G.advance(s, 0);
  toVote(s); G.vote(s, 'p4', 'p1'); G.vote(s, 'p2', 'p1'); G.advance(s, 0);
  assert.equal(s.tally.condemned, null, 'w dzień parzysty Śpioch przysypia');
});

test('poczekalnia: minimum 3 osoby, powtórzone imiona, wyjście', () => {
  const s = G.newState(); s.size = 5;
  G.join(s, 'a0', 'Kuba'); G.join(s, 'a1', 'kuba');
  assert.equal(G.start(s, 0), false);
  for (let i = 2; i < 4; i++) G.join(s, 'a' + i, 'Kuba');
  assert.equal(new Set(s.players.map((p) => p.name)).size, 4);
  G.join(s, 'x', 'Halina'); G.leave(s, 'a0');
  assert.equal(s.players.length, 4);
  assert.equal(G.join(s, 'y', '   '), false);
});

test('pierwszej nocy nikt nie ginie, drugiej Czort gasi światło', () => {
  const s = game(SEVEN);
  G.pick(s, 'p0', 'p6'); G.advance(s, 0);
  assert.equal(s.dawn.victim, null);
  toNight2(s);
  G.pick(s, 'p0', 'p6'); G.advance(s, 0);
  assert.equal(s.dawn.victim, 'p6');
  assert.equal(s.players[6].alive, false);
});

test('Strażak ratuje, ale nie tę samą osobę dwa razy z rzędu', () => {
  const s = game(SEVEN); toNight2(s);
  G.pick(s, 'p0', 'p6'); G.pick(s, 'p3', 'p6'); G.advance(s, 0);
  assert.equal(s.dawn.victim, null);
  while (s.phase !== 'night') G.advance(s, 0);
  assert.equal(G.pick(s, 'p3', 'p6'), false);
});

test('Jasnowidzka widzi Czorta, nie widzi Kochanki', () => {
  const s = game(SEVEN);
  G.pick(s, 'p2', 'p0'); G.advance(s, 0);
  assert.match(last(s, 2), /siarką!/);
  toNight2(s);
  G.pick(s, 'p2', 'p1'); G.advance(s, 0);
  assert.match(last(s, 2), /czyste sumienie/);
});

test('Sąsiadka widzi wychodzących', () => {
  const s = game(SEVEN);
  G.pick(s, 'p5', 'p2'); G.pick(s, 'p2', 'p6'); G.advance(s, 0);
  assert.match(last(s, 5), /ktoś wychodził/);
  toNight2(s);
  G.pick(s, 'p5', 'p1'); G.pick(s, 'p1', 'p3'); G.advance(s, 0);
  assert.match(last(s, 5), /nikt nie wychodził/);
});

test('Bimbrownik wyłącza moc, także Strażaka', () => {
  const s = game(['czort', 'bimbrownik', 'jasnowidzka', 'strazak', 'soltys', 'sasiadka', 'gospodarz']);
  G.pick(s, 'p1', 'p2'); G.pick(s, 'p2', 'p0'); G.advance(s, 0);
  assert.match(last(s, 2), /poczęstował/);
  toNight2(s);
  assert.equal(G.pick(s, 'p1', 'p0'), false);
  G.pick(s, 'p1', 'p3'); G.pick(s, 'p3', 'p6'); G.pick(s, 'p0', 'p6'); G.advance(s, 0);
  assert.equal(s.dawn.victim, 'p6');
});

test('Kochanka przejmuje moc skazanego Czorta, potem wioska może wygrać', () => {
  const s = game(SEVEN);
  G.advance(s, 0); G.advance(s, 0); G.advance(s, 0);
  for (let i = 1; i < 7; i++) G.vote(s, 'p' + i, 'p0');
  G.advance(s, 0); G.advance(s, 0);
  assert.deepEqual([s.phase, s.dusk.heir, s.players[1].role, s.winner], ['dusk', true, 'czort', null]);
  G.advance(s, 0);
  assert.equal(G.pick(s, 'p1', 'p6'), true);
  G.advance(s, 0);
  assert.equal(s.dawn.victim, null, 'po przejęciu mocy jedna noc spokoju');
  while (s.phase !== 'vote') G.advance(s, 0);
  for (let i = 2; i < 7; i++) G.vote(s, 'p' + i, 'p1');
  G.advance(s, 0); G.advance(s, 0);
  assert.equal(s.winner, 'wioska');
});

test('Sołtys ułaskawia raz i nie siebie', () => {
  const s = game(SEVEN);
  while (s.phase !== 'vote') G.advance(s, 0);
  G.vote(s, 'p0', 'p6'); G.vote(s, 'p1', 'p6'); G.advance(s, 0);
  assert.equal(G.pardon(s, 'p5', 0), false);
  assert.equal(G.pardon(s, 'p4', 0), true);
  assert.equal(s.players[6].alive, true);
  while (s.phase !== 'vote') G.advance(s, 0);
  G.vote(s, 'p0', 'p6'); G.vote(s, 'p1', 'p6'); G.advance(s, 0);
  assert.equal(G.pardon(s, 'p4', 0), false);
});

test('głosowanie: remis nie skazuje, kto odpadł, ma jeden głos do końca gry', () => {
  const s = game(SEVEN); toNight2(s);
  G.pick(s, 'p0', 'p6'); G.advance(s, 0);
  while (s.phase !== 'vote') G.advance(s, 0);
  G.vote(s, 'p0', 'p2'); G.vote(s, 'p1', 'p2'); G.vote(s, 'p2', 'p0'); G.vote(s, 'p3', 'p0');
  G.vote(s, 'p6', 'p0');
  assert.equal(G.vote(s, 'p5', 'p6'), false);
  G.advance(s, 0);
  assert.equal(s.tally.votes.p6, 'p0');
  assert.equal(s.tally.condemned, 'p0');
  toVote(s);
  assert.equal(G.vote(s, 'p6', 'p1'), false, 'głos z dzwonnicy już padł');
  assert.equal(G.vote(s, 'p0', G.NONE), true); G.advance(s, 0);
  assert.equal(s.players[0].spent, false, 'zachowany głos zostaje');
});

test('Sklepowa liczy głosy bandy', () => {
  const s = game(['czort', 'kochanka', 'jasnowidzka', 'strazak', 'soltys', 'sasiadka', 'sklepowa', 'gospodarz']);
  while (s.phase !== 'vote') G.advance(s, 0);
  G.vote(s, 'p0', 'p7'); G.vote(s, 'p1', 'p7'); G.vote(s, 'p3', 'p7'); G.vote(s, 'p2', 'p0');
  G.advance(s, 0); G.advance(s, 0); G.advance(s, 0); G.advance(s, 0);
  assert.match(last(s, 6), /tę osobę: 2/);
});

test('publiczny widok nie zdradza ról ani wyborów przed końcem', () => {
  const s = game(SEVEN);
  G.pick(s, 'p0', 'p6');
  const v = JSON.stringify(G.publicView(s, 0));
  for (const r of Object.keys(ROLES)) assert.ok(!v.includes(r), r);
  assert.ok(!v.includes('picks'));
  assert.equal(G.privateView(s, 'p6').mates.length, 0);
  assert.equal(G.privateView(s, 'p1').mates[0].name, 'Gracz0');
});

test('noc nie kończy się przed czasem minimalnym, pauza zatrzymuje zegar', () => {
  const s = game(SEVEN);
  s.players.forEach((p) => G.pick(s, p.id, p.id === 'p2' ? 'p3' : 'p2'));
  assert.equal(G.tick(s, 5000), false);
  G.pause(s, 6000);
  assert.equal(G.tick(s, 999000), false);
  G.pause(s, 999000);
  assert.equal(G.tick(s, 999001), true);
});

test('2200 losowych partii zawsze się kończy; obie strony wygrywają', () => {
  const wins = {};
  for (let seed = 0; seed < 2200; seed++) {
    const rnd = mulberry(seed);
    const n = 5 + seed % 11;
    const s = G.newState(); s.size = 5;
    for (let i = 0; i < n; i++) G.join(s, 'p' + i, 'G' + i);
    G.start(s, 0, rnd);
    let steps = 0;
    while (s.phase !== 'end') {
      assert.ok(++steps < 400, 'partia bez końca');
      const any = (l) => l[Math.floor(rnd() * l.length)];
      if (s.phase === 'night') for (const p of s.players) { const t = G.targets(s, p); if (t.length) G.pick(s, p.id, any(t)); }
      if (s.phase === 'vote') for (const p of s.players) G.vote(s, p.id, any(s.players.filter((x) => x.alive && x.id !== p.id)).id);
      G.advance(s, 0);
    }
    const w = wins[n] ||= { wioska: 0, czarty: 0 };
    w[s.winner]++;
  }
  console.log(JSON.stringify(wins));
  assert.ok(Object.values(wins).every((w) => w.wioska && w.czarty));
});

const TEN = ['czort', 'kochanka', 'kretacz', 'jasnowidzka', 'strazak', 'soltys', 'sasiadka', 'sklepowa', 'gospodarz', 'grabarz'];
/** Dziesięć osób tuż przed atakiem trzeciej nocy; `gone` już nie żyją, Czarnonoc może przyjść. Banda to p0 (Czort), p1 i p2. */
function darkGame(gone = [], seed = 1) {
  const s = game(TEN);
  while (!(s.phase === 'night' && s.round === 3)) G.advance(s, 0);
  s.players.forEach((p, i) => { p.alive = !gone.includes(i); p.end = null; });
  s.dark = true; s.dawn = null; s.seed = seed;
  return s;
}
const attack = (s, i) => { s.picks = {}; G.pick(s, 'p0', 'p' + i); G.advance(s, 0); return s.dawn.second; };
/** Kto może odpaść razem z ofiarą, sprawdzone na wielu losowaniach. */
const drawn = (gone, victim) => [...new Set(Array.from({ length: 60 }, (_, k) => attack(darkGame(gone, k * 7919 + 1), victim)))].sort();

test('Czarnonoc: odpada też losowy z dwojga żywych sąsiadów, nigdy Czort, i czeka, gdy oboje są z bandy', () => {
  assert.deepEqual(drawn([], 5), ['p4', 'p6']);
  assert.deepEqual(drawn([1, 2, 4, 6], 5), ['p3', 'p7'], 'puste miejsca się przeskakuje');
  assert.deepEqual(drawn([], 3), ['p2', 'p4'], 'pomocnik też może odpaść');
  assert.deepEqual(drawn([], 9), ['p8'], 'obok Czorta zawsze pada druga osoba');
  assert.deepEqual(drawn([1, 2], 3), ['p4']);
  const both = darkGame([1]);
  both.players[4].role = 'kochanka'; // banda: p0, p2, p4
  attack(both, 3);
  assert.deepEqual([both.dawn.victim, both.dawn.second, both.dark], ['p3', null, true]);
});

test('Czarnonoc: raz na grę, Grabarz widzi obie karty, a przed świtem nikt o niej nie wie', () => {
  const s = darkGame([], 3);
  assert.ok(!/arnonoc|dark/i.test(JSON.stringify([G.publicView(s, 0), ...s.players.map((p) => G.privateView(s, p.id))])));
  const second = attack(s, 6);
  const p = s.players.find((x) => x.id === second);
  assert.deepEqual(p.end, { round: 3, cause: 'czarnonoc' });
  assert.ok(last(s, 9).includes(`Gracz6: karta tej osoby to ${ROLES.sasiadka.name}. ${p.name}: karta tej osoby to ${ROLES[p.role].name}.`));
  assert.equal(s.dark, false);
});

test('Czarnonoc: tylko przy przewadze wioski, udanym ataku, od trzeciej nocy i od 10 osób', () => {
  assert.equal(attack(darkGame([3]), 5), null, '5 na 3 to nie przewaga');
  assert.ok(attack(darkGame([2, 3, 4]), 7), '4 na 2 to przewaga');
  const saved = darkGame(); G.pick(saved, 'p0', 'p5'); G.pick(saved, 'p4', 'p5'); G.advance(saved, 0);
  assert.deepEqual([saved.dawn.victim, saved.dawn.second, saved.dark], [null, null, true]);
  const early = darkGame(); early.round = 2;
  assert.equal(attack(early, 5), null);
  let on = 0;
  for (let n = 5; n <= 15; n++) for (let seed = 0; seed < 40; seed++) for (const allow of [true, false]) {
    const g = G.newState(); g.size = 5; G.setDark(g, allow);
    for (let i = 0; i < n; i++) G.join(g, 'p' + i, 'G' + i);
    G.start(g, 0, mulberry(seed));
    if (n < 10 || !allow) assert.equal(g.dark, false); else on += g.dark;
    if (!seed) { G.backToLobby(g); assert.equal(g.darkOn, allow); }
  }
  assert.ok(on > 120 && on < 220, `losuje się przy części gier (${on} z 240)`);
});

test('miejsca przy stole: kolejność z poczekalni obowiązuje w grze i w następnej partii', () => {
  const s = G.newState(); G.setSize(s, 6);
  for (let i = 0; i < 4; i++) G.join(s, 'p' + i, 'G' + i);
  assert.deepEqual(G.seating(s), ['p0', 'p1', 'p2', 'p3', 'bot0', 'bot1']);
  assert.equal(G.setSeats(s, ['p2', 'p2']), false);
  assert.equal(G.setSeats(s, ['p2', 'bot1', 'p0', 'obcy']), true);
  const want = ['p2', 'bot1', 'p0', 'p1', 'p3', 'bot0'];
  assert.deepEqual(G.seating(s), want);
  G.start(s, 0);
  assert.deepEqual(s.players.map((p) => p.id), want);
  assert.equal(G.setSeats(s, ['p0']), false);
  G.backToLobby(s);
  assert.deepEqual(G.seating(s), want);
});
