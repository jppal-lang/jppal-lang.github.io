import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../wioska/js/engine.js';
import { ROLES } from '../wioska/js/roles.js';
import { lineFor, stripTags } from '../wioska/js/lines.js';

test('narrator ma kwestię na każdą fazę, a AI nie dostaje tajnych ról przed końcem', () => {
  for (let seed = 1; seed <= 60; seed++) {
    let x = seed;
    const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647;
    const s = G.newState(); s.size = 5;
    for (let i = 0; i < 5 + seed % 11; i++) G.join(s, 'p' + i, 'Gracz' + i);
    G.start(s, 0, rnd);
    while (true) {
      const line = lineFor(G.publicView(s, 0));
      if (s.phase === 'roles') {
        assert.equal(line.parts.length, s.players.length >= 7 ? 6 : 5);
        assert.equal(line.parts.some((x) => x.includes('trzy maski')), s.players.length >= 7);
        assert.ok(line.parts.every((x) => x.length < 600), 'limit pośrednika');
      } else if (s.phase !== 'day') {
        assert.ok(line.text && !/undefined|null|: \.|  /.test(line.text + (line.situation || '')), `${s.phase}: ${line.text}`);
        assert.ok(line.text.length < 600 && (line.situation || '').length <= 600, 'limit pośrednika');
        if (s.phase !== 'end') for (const k of ['Jasnowidzka', 'Strażak', 'Sąsiadka', 'Sklepowa', 'Szwagier', 'Kochanka', 'Bimbrownik', 'Krętacz']) assert.ok(!(line.text + line.situation).includes(ROLES[k]?.name || k), k);
      }
      if (s.phase === 'end') break;
      const any = (l) => l[Math.floor(rnd() * l.length)];
      if (s.phase === 'night') for (const p of s.players) { const t = G.targets(s, p); if (t.length) G.pick(s, p.id, any(t)); }
      if (s.phase === 'vote') for (const p of s.players) G.vote(s, p.id, any(s.players.filter((y) => y.alive)).id);
      if (s.phase === 'sentence' && rnd() < 0.3) { const m = s.players.find((p) => G.canPardon(s, p)); if (m) { G.pardon(s, m.id, 0); continue; } }
      G.advance(s, 0);
    }
  }
});

test('znaczniki emocji nie trafiają na ekran', () => {
  assert.equal(stripTags('[whispers] Noc. [laughs softly] Cicho.'), 'Noc. Cicho.');
});
