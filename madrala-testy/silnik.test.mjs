import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../madrala/js/silnik.js';
import { QUESTIONS, PAIRS, ORDERS } from '../madrala/js/pytania.js';

function seeded(n) { let x = n; return () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; }; }
function table(n, fory = []) {
  const s = G.newState();
  for (let i = 0; i < n; i++) assert.ok(G.join(s, 'p' + i, { name: 'Gracz ' + i, fory: fory.includes(i) }, 0));
  return s;
}
const until = (s, phase, now, rng) => { for (let i = 0; s.phase !== phase; i++) { assert.ok(i < 400, 'nie doszło do: ' + phase); G.advance(s, now, rng); } };
const hear = (s, now) => s.players.forEach((p) => { p.seen = now; });

test('baza pytań: 300 różnych, po cztery różne odpowiedzi', () => {
  assert.equal(QUESTIONS.length, 300);
  assert.equal(new Set(QUESTIONS.map((q) => q.id)).size, 300);
  for (const q of QUESTIONS) { assert.equal(new Set(q.options).size, 4, q.text); assert.ok(q.text.length <= 80 && q.options.every((o) => o.length <= 34), q.text); }
  for (const [t, rows] of [...PAIRS, ...ORDERS]) assert.equal(rows.length, 5, t);
  for (const [t, rows] of PAIRS) assert.equal(new Set(rows.flat()).size, 10, t);
});

test('poczekalnia: od 2 do 8 osób, każda z inną postacią', () => {
  const s = table(1);
  assert.equal(G.canStart(s), false);
  G.join(s, 'b', { name: ' Ala  ', av: 'pierog' });
  assert.notEqual(s.players[0].av, s.players[1].av);
  assert.equal(s.players[1].name, 'Ala');
  for (let i = 0; i < 9; i++) G.join(s, 'x' + i, { name: 'X' });
  assert.equal(s.players.length, 8);
  assert.equal(new Set(s.players.map((p) => p.av)).size, 8);
  assert.equal(G.join(s, 'puste', { name: '   ' }), false);
});

test('punkty: szybsza dobra odpowiedź daje więcej, zła zero', () => {
  const s = table(3); const rng = seeded(1);
  G.start(s); until(s, 'answer', 1000, rng); hear(s, 1000);
  const { good } = s.q;
  assert.ok(G.answer(s, 'p0', good, 2000));
  assert.equal(G.answer(s, 'p0', (good + 1) % 4, 2100), false, 'jedna odpowiedź');
  assert.ok(G.answer(s, 'p1', good, 15000));
  assert.equal(G.due(s, 15000), false);
  assert.ok(G.answer(s, 'p2', (good + 1) % 4, 15000));
  assert.ok(G.due(s, 15000));
  G.advance(s, 15000, rng);
  const [a, b, c] = s.players.map((p) => p.score);
  assert.ok(a > b && b > 500 && c === 0 && a <= 1000);
  assert.equal(s.fast, 'p0');
});

test('fory: więcej czasu i o jedną złą odpowiedź mniej, reszta nie czeka na punkty dłużej', () => {
  const s = table(2, [1]); const rng = seeded(2);
  G.start(s); until(s, 'answer', 0, rng);
  assert.notEqual(s.q.hide, s.q.good);
  assert.equal(G.answer(s, 'p1', s.q.hide, 100), false);
  assert.equal(G.answer(s, 'p0', s.q.good, 25000), false, 'po czasie');
  assert.ok(G.answer(s, 'p1', s.q.good, 25000));
});

test('pułapki: tylko z trzech wylosowanych, nie na siebie, z limitem i nagrodą', () => {
  const s = table(3, [2]); const rng = seeded(3);
  G.start(s);
  until(s, 'trap', 0, rng);
  assert.equal(s.round, 1);
  const kind = s.offers.p0[0];
  assert.equal(G.trap(s, 'p0', kind, 'p0'), false);
  assert.equal(G.trap(s, 'p0', Object.keys(G.TRAPS).find((k) => !s.offers.p0.includes(k)), 'p1'), false);
  assert.ok(G.trap(s, 'p0', kind, 'p1'));
  assert.equal(G.trap(s, 'p2', s.offers.p2[0], 'p1'), false, 'w daniu głównym jedna na osobę');
  assert.ok(G.trap(s, 'p2', s.offers.p2[0], 'p0'));
  hear(s, 0);
  assert.equal(G.due(s, 10), false);
  G.pass(s, 'p1');
  assert.ok(G.due(s, 10));
  until(s, 'answer', 100, rng);
  assert.equal(s.traps.length, 2);
  const before = s.players[0].score;
  G.answer(s, 'p1', (s.q.good + 1) % 4, 200);
  G.advance(s, 300, rng);
  assert.equal(s.players[0].score - before, G.BRIBE);
  while (s.round < 3) G.advance(s, 1e5, rng);
  until(s, 'trap', 0, rng);
  s.traps = [{ from: 'x', to: 'p1', kind: 'kot' }, { from: 'x', to: 'p2', kind: 'kot' }];
  assert.deepEqual(G.victims(s, 'p0'), ['p1'], 'osoba z forami dostaje najwyżej jedną');
});

test('sprzątanie: pary i kolejność, pomyłka blokuje na chwilę', () => {
  const s = table(2); const rng = seeded(4);
  G.start(s); until(s, 'sweep', 0, rng); hear(s, 0);
  assert.equal(s.task.kind, 'pairs');
  const wrong = s.task.key.findIndex((k) => k !== 0);
  assert.ok(G.attempt(s, 'p0', 0, wrong, 100));
  assert.equal(G.attempt(s, 'p0', 0, s.task.key.indexOf(0), 200), false, 'jeszcze zablokowane');
  for (let a = 0; a < 5; a++) assert.ok(G.attempt(s, 'p0', a, s.task.key.indexOf(a), 2000 + a));
  assert.ok(s.finish.p0);
  G.advance(s, 45000, rng);
  assert.ok(s.gain.p0 > 900 && s.gain.p1 === 0);
  until(s, 'sweep', 0, rng);
  assert.equal(s.task.kind, 'order');
  for (let a = 0; a < 5; a++) assert.ok(G.attempt(s, 'p1', null, s.task.key.indexOf(a), 10 + a));
  assert.equal('key' in G.publicView(s, 20).task, false);
});

test('telefon nie dostaje dobrej odpowiedzi przed czasem', () => {
  const s = table(2); const rng = seeded(5);
  G.start(s);
  until(s, 'read', 0, rng); assert.equal(G.publicView(s, 0).q.options, undefined);
  until(s, 'answer', 0, rng); assert.equal('good' in G.publicView(s, 0).q, false);
  until(s, 'reveal', 0, rng); assert.equal(G.publicView(s, 0).q.good, s.q.good);
});

test('pauza zatrzymuje zegar i niczego nie zabiera', () => {
  const s = table(2); const rng = seeded(6);
  G.start(s); until(s, 'answer', 0, rng);
  G.pause(s, 5000); assert.equal(G.due(s, 1e6), false);
  G.resume(s, 65000);
  assert.ok(G.answer(s, 'p0', s.q.good, 66000));
  assert.equal(s.answers.p0.t, 6000);
});

test('na milczący telefon nikt nie czeka', () => {
  const s = table(3); const rng = seeded(7);
  G.start(s); until(s, 'vote', 0, rng);
  s.players[0].seen = s.players[1].seen = 100000 - 1000; s.players[2].seen = 0;
  s.ends = 200000;
  G.vote(s, 'p0', s.menu[0]); G.vote(s, 'p1', s.menu[0]);
  assert.ok(G.due(s, 100000));
});

test('100 całych partii dochodzi do końca, a prowadzący przed wyścigiem nie zawsze wygrywa', () => {
  let upset = 0; let steps = 0; let short = 99;
  for (let n = 1; n <= 100; n++) {
    const rng = seeded(n * 77); const size = 2 + n % 7;
    const s = table(size); G.start(s);
    let now = 0; let leader;
    const skill = s.players.map(() => 0.35 + rng() * 0.45);
    for (let i = 0; s.phase !== 'end'; i++) {
      assert.ok(i < 500);
      now += 1000; hear(s, now);
      s.players.forEach((p, k) => {
        if (s.phase === 'vote') G.vote(s, p.id, s.menu[Math.floor(rng() * 4)]);
        if (s.phase === 'trap') { const v = G.victims(s, p.id); if (v.length) G.trap(s, p.id, s.offers[p.id][0], v[Math.floor(rng() * v.length)]); }
        if (s.phase === 'answer') G.answer(s, p.id, rng() < skill[k] ? s.q.good : (s.q.good + 1) % 4, now + rng() * 12000);
        if (s.phase === 'sweep') for (let a = 0; a < 5; a++) G.attempt(s, p.id, a, s.task.key.indexOf(s.task.kind === 'pairs' ? a : s.done[p.id].length), now + 1000 + rng() * 9000);
      });
      if (s.phase === 'round' && s.round === 4) leader = G.ranking({ ...s, round: 3 })[0].id;
      G.advance(s, now + 20000, rng);
    }
    const r = G.ranking(s);
    if (r[0].id !== leader) upset++;
    steps += s.step; short = Math.min(short, s.step);
    assert.equal(new Set(s.used).size, s.used.length);
  }
  console.log(`niespodzianki: ${upset}/100, pytań w wyścigu średnio ${steps / 100}, najmniej ${short}`);
  assert.ok(upset > 15 && upset < 75);
});
