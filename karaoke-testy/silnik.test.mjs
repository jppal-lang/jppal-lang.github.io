import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../karaoke/js/silnik.js';
import { SONGS } from '../karaoke/js/piosenki.js';

const table = (n) => { const s = G.newState(); for (let i = 0; i < n; i++) assert.ok(G.join(s, 'p' + i, 'Gość ' + i)); return s; };
const r = (a, b) => [a, b].map((x) => ({ total: x, exact: x }));

test('każda liczba osób: lepszy zawsze wyżej, każdy ma jedno miejsce, bez powtórek par', () => {
  for (let n = 2; n <= 10; n++) for (let k = 0; k < 40; k++) {
    const s = table(n); s.together = k % 2 === 0; G.start(s);
    const met = new Set(); let trio = false; let count = 0; let last;
    while (s.phase !== 'end') {
      const d = G.duel(s); last = G.group(s);
      const pair = [d.a, d.b].sort().join(); trio ||= last.ids.length === 3; assert.ok(trio || !met.has(pair), 'ta para już grała'); met.add(pair);
      G.propose(s); assert.equal(new Set(s.offer).size, 4);
      assert.ok(G.cross(s, d.a, s.offer[0])); assert.ok(!G.cross(s, d.a, s.offer[1])); assert.ok(G.cross(s, d.b, s.offer[1]));
      G.choose(s); assert.ok(s.offer.slice(2).includes(s.song));
      for (let t = 0; t < (s.together ? 1 : 2); t++) { for (const id of G.singers(s)) assert.ok(G.setReady(s, id)); assert.ok(G.allReady(s)); G.sing(s); G.stopSinging(s); }
      const power = (id) => 90 - 5 * Number(id.slice(1));
      G.judge(s, r(power(d.a), power(d.b))); assert.equal(s.phase, 'score');
      JSON.stringify(G.view(s)); G.next(s); count++;
    }
    assert.equal(count, G.countDuels(n)); assert.equal(count, s.total);
    assert.equal(last.from, 1); assert.equal(last.ids.length, 2);
    const p = G.places(s); assert.equal(new Set(p).size, n); assert.equal(p[0], 'p0'); if ([2, 3, 4, 8].includes(n)) assert.equal(p.at(-1), 'p' + (n - 1));
  }
});
test('remis i brak mikrofonu rozstrzyga widownia, a śpiewający nie głosują', () => {
  const s = table(4); G.start(s); G.propose(s); G.choose(s); s.together = true; G.sing(s);
  const d = G.duel(s); G.judge(s, r(70, 69)); assert.equal(s.phase, 'vote');
  assert.ok(!G.vote(s, d.a, 0)); for (const id of G.voters(s)) assert.ok(G.vote(s, id, 1));
  G.closeVote(s); assert.equal(G.duel(s).winner, d.b);
  const t = table(2); G.start(t); G.propose(t); G.choose(t); G.judge(t, null); assert.equal(G.voters(t).length, 2); G.closeVote(t); assert.ok(G.duel(t).winner);
});
test('piosenki: poprawne identyfikatory, bez duplikatów, własne i zepsute', () => {
  const ids = SONGS.flatMap((x) => x.ids); assert.equal(new Set(ids).size, ids.length); for (const i of ids) assert.match(i, /^[\w-]{11}$/);
  const s = table(2);
  assert.ok(G.addSong(s, 'Nasza', 'https://youtu.be/abcdefghijk?t=3')); assert.ok(!G.addSong(s, 'Nasza', 'https://www.youtube.com/watch?v=abcdefghijk')); assert.ok(!G.addSong(s, 'Zła', 'https://example.com'));
  G.start(s); G.propose(s); assert.ok(s.offer.includes('w:abcdefghijk'));
  s.set = 'en'; s.broken = ['abcdefghijk']; for (let i = 0; i < 30; i++) { G.propose(s); assert.ok(s.offer.every((k) => SONGS.find((x) => x.key === k).lang === 'en')); assert.equal(s.offer.length, 4); G.choose(s); }
});
test('imiona się nie powtarzają, w trakcie nikt nie dosiada', () => {
  const s = table(2); assert.ok(!G.join(s, 'x', 'gość 1')); G.start(s); assert.ok(!G.join(s, 'x', 'Nowy')); G.propose(s); assert.equal(G.again(s).players.length, 2);
});
