import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../wioska/js/engine.js';
import * as B from '../wioska/js/bots.js';
import { ROLES } from '../wioska/js/roles.js';
import { newJournal, digest, journalHtml } from '../wioska/js/journal.js';
import { voicesPrompt, readVoices } from '../wioska/js/lines.js';

const random = (x) => () => (x = (x * 16807) % 2147483647) / 2147483647;
function village(people, seed, size = 10) {
  const s = G.newState();
  G.setSize(s, size);
  for (let i = 0; i < people; i++) G.join(s, 'p' + i, 'Gracz' + i);
  assert.ok(G.start(s, 0, random(seed)));
  return s;
}

test('uzupełnia do wybranej liczby osób, potrzebuje 3 prawdziwych', () => {
  assert.equal(village(4, 5).players.length, 10);
  assert.equal(village(11, 5).players.length, 11);
  assert.equal(village(6, 5, 5).players.length, 6);
  const s = G.newState();
  G.join(s, 'a', 'Ela'); G.join(s, 'b', 'Kuba');
  assert.equal(G.canStart(s), false);
  G.join(s, 'c', 'Marek');
  assert.equal(G.canStart(s), true);
  G.setSize(s, 99); assert.equal(s.size, 15);
  G.setSize(s, 1); assert.equal(s.size, 5);
});

test('nowa gra zaczyna się bez botów, z zachowanym ustawieniem', () => {
  assert.equal(village(3, 4, 15).players.filter((p) => p.bot).length, 12);
  const s = village(4, 9);
  G.backToLobby(s);
  assert.equal(s.players.length, 4);
  assert.equal(s.size, 10);
});

test('boty nie zmieniają głosów, dopóki czekają na prawdziwych graczy', () => {
  const s = village(4, 21);
  while (s.phase !== 'vote') G.advance(s, 0);
  assert.equal(B.step(s, 1000), false);
  for (let i = 0; i < 4; i++) G.vote(s, 'p' + i, G.NONE);
  assert.equal(B.step(s, 2000), true);
  assert.equal(Object.keys(s.votes).length, 10);
});

test('bot z czarciej bandy nie głosuje na wspólnika i nie oskarża go', () => {
  for (let seed = 1; seed < 200; seed++) {
    const s = village(3, seed);
    while (s.phase !== 'day') G.advance(s, 0);
    for (const p of s.players.filter((x) => x.bot && G.inBand(x))) {
      assert.ok(!G.inBand(s.players.find((x) => x.id === B.ballot(s, p.id)) || {}));
      const c = B.sentence(s, p.id);
      assert.ok(!c.about || !G.inBand(s.players.find((x) => x.id === c.about)));
    }
  }
});

test('600 partii w tempie zegara: zawsze koniec, obie strony wygrywają', () => {
  const wins = { wioska: 0, czarty: 0 };
  let lines = 0;
  for (let seed = 1; seed <= 600; seed++) {
    const s = village(3 + seed % 5, seed);
    let now = 0;
    while (s.phase !== 'end') {
      assert.ok((now += 1000) < 2 * 3600e3, 'partia bez końca');
      // prawdziwych graczy udaje ta sama logika
      for (const p of s.players.filter((x) => !x.bot)) {
        if (s.phase === 'night' && p.alive && !s.picks[p.id]) G.pick(s, p.id, B.nightPick(s, p.id));
        if (s.phase === 'vote' && !s.votes[p.id]) G.vote(s, p.id, B.ballot(s, p.id));
        if (s.phase === 'roles') G.setReady(s, p.id);
      }
      B.step(s, now);
      for (const c of s.said) assert.ok(!/\{x\}|undefined/.test(c.text));
      lines = Math.max(lines, s.said.length);
      G.tick(s, now);
    }
    wins[s.winner]++;
  }
  console.log(JSON.stringify(wins), 'najwięcej zdań w naradzie:', lines);
  assert.ok(wins.wioska > 60 && wins.czarty > 60);
});

test('AI układa tylko słowa: bez ról w zapytaniu, z zapasem na złą odpowiedź', () => {
  for (let seed = 1; seed < 80; seed++) {
    const s = village(3, seed, 15);
    while (s.phase !== 'day') G.advance(s, 0);
    assert.equal(B.step(s, 0), 'plan');
    assert.equal(s.plan.length, 6);
    const q = voicesPrompt(s.plan, s.players, s.round);
    assert.ok(q.situation.length <= 600 && q.instruction.length <= 480, `${q.situation.length} ${q.instruction.length}`);
    for (const k of Object.keys(ROLES)) if (k !== 'czort') assert.ok(!q.situation.includes(ROLES[k].name));
    const spare = s.plan.map((c) => c.text);
    assert.deepEqual(readVoices('', s.plan, s.players), spare);
    assert.deepEqual(readVoices('jedno | dwa', s.plan, s.players), spare);
    const name = (id) => s.players.find((p) => p.id === id)?.name;
    const good = s.plan.map((c) => `Traktor mi mówi, że to ${c.about ? name(c.about) : 'nikt'}!`);
    assert.deepEqual(readVoices(good.join(' | '), s.plan, s.players), good);
    assert.deepEqual(readVoices(good.map(() => 'To na pewno Gracz0 i Gracz1!').join('|'), s.plan, s.players), spare);
  }
});

test('dziennik demo: każdy ruch bota ma opis i powód, a zwykła gra dziennika nie prowadzi', () => {
  for (let seed = 1; seed <= 300; seed++) {
    let x = seed;
    const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647;
    const s = { ...G.newState(), demo: true, size: 5 + seed % 8, journal: newJournal() };
    let now = 1;
    let votes = 0;
    G.start(s, now, rnd);
    for (let i = 0; s.phase !== 'end' && i < 20000; i++) {
      now += 1000;
      const before = Object.keys(s.votes).length;
      B.step(s, now);
      if (s.phase === 'vote') votes += Object.keys(s.votes).length - before;
      digest(s);
      if (G.tick(s, now)) digest(s);
    }
    assert.equal(s.phase, 'end');
    const { rows } = s.journal;
    const bots = rows.filter((r) => r.id && !r.what.startsWith('widzi na karcie'));
    assert.ok(bots.every((r) => r.why && r.role), JSON.stringify(bots.find((r) => !r.why)));
    assert.equal(bots.filter((r) => /^(głosuje|nie wskazuje|zachowuje)/.test(r.what)).length, votes);
    assert.equal(rows.filter((r) => !r.id).length, s.log.length);
    assert.ok(!/undefined|null|NaN/.test(journalHtml(s)));
  }
  assert.equal(G.newState().journal, undefined);
});
