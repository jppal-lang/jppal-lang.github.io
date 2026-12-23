import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../wioska/js/engine.js';
import { deck, ROLES } from '../wioska/js/roles.js';

const mulberry = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/** Gra z ustalonymi rolami; identyfikator gracza = 'p0', 'p1'… */
function game(roles) {
  const s = G.newState(); s.size = 5;
  roles.forEach((_, i) => G.join(s, 'p' + i, 'Gracz' + i));
  G.start(s, 0);
  s.players.forEach((p, i) => { p.role = p.first = roles[i]; });
  G.advance(s, 0); // noc 1
  return s;
}
const SEVEN = ['czort', 'kochanka', 'jasnowidzka', 'strazak', 'soltys', 'sasiadka', 'gospodarz'];
const toNight2 = (s) => { while (!(s.phase === 'night' && s.round === 2)) G.advance(s, 0); };
const last = (s, i) => s.players[i].info.at(-1)?.text;

test('skład: 5–15 graczy, zawsze jeden Czort i mniejszość bandy', () => {
  for (let n = 5; n <= 15; n++) {
    const d = deck(n);
    assert.equal(d.length, n);
    assert.equal(d.filter((r) => r === 'czort').length, 1);
    assert.ok(d.filter((r) => ROLES[r].side === 'czarty').length < n / 2 - 0.5);
    assert.ok([0, 2].includes(d.filter((r) => r === 'szwagier').length));
  }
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

test('głosowanie: remis i „nikogo” nie skazują, dzwonnica ma jeden wspólny głos', () => {
  const s = game(SEVEN); toNight2(s);
  G.pick(s, 'p0', 'p6'); G.advance(s, 0);
  while (s.phase !== 'vote') G.advance(s, 0);
  G.vote(s, 'p0', 'p2'); G.vote(s, 'p1', 'p2'); G.vote(s, 'p2', 'p0'); G.vote(s, 'p3', 'p0');
  G.vote(s, 'p6', 'p0');
  assert.equal(G.vote(s, 'p5', 'p6'), false);
  G.advance(s, 0);
  assert.equal(s.tally.bell, 'p0');
  assert.equal(s.tally.condemned, 'p0');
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
