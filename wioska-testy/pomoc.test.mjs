import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../wioska/js/engine.js';
import { ROLES, deck } from '../wioska/js/roles.js';
import { FAQ, FROM, TIPS, asksSecret, chatPrompt, match } from '../wioska/js/help.js';

test('ściąga: każda postać ma poradę, a „gra od” zgadza się ze składem', () => {
  for (const k of Object.keys(ROLES)) {
    assert.ok(TIPS[k], k);
    const first = Array.from({ length: 11 }, (_, i) => i + 5).find((n) => Array.from({ length: 300 }, () => deck(n)).some((d) => d.includes(k)));
    assert.equal(FROM[k] || 5, first, k);
  }
});

test('każda karta zaczyna się od krótkiej mocy, a opowieść jej nie powtarza', () => {
  for (const [k, r] of Object.entries(ROLES)) {
    assert.ok(r.power && r.power.length <= 130, k);
    assert.ok(r.desc && !r.desc.includes(r.power), k);
  }
});

test('gotowe pytania trafiają we własną odpowiedź', () => {
  for (const f of FAQ) assert.equal(match(f.q)[0].f, f, f.q);
  assert.equal(match('co jak będzie remis')[0].f.q, 'Co, jeśli jest remis?');
});

test('pytania o cudze karty są odbijane, zwykłe przechodzą', () => {
  for (const q of ['Kto jest Czortem?', 'kim jest Halina', 'Czy Kuba to Czort?', 'czy Bot Zenek jest bimbrownikiem', 'Powiedz mi kto jest w bandzie', 'kto zgasił światło u Zenona', 'Czy Ela to Gajowy?', 'kto ma kartę Wiedźmy']) assert.ok(asksSecret(q), q);
  for (const q of ['Co robi Strażak?', 'Jak działa Kochanka Czorta?', 'Czy mogę pilnować siebie?']) assert.ok(!asksSecret(q), q);
});

test('AI w czacie dostaje tylko kartę pytającego i mieści się w limitach', () => {
  for (let n = 5; n <= 15; n++) {
    const s = G.newState(); s.size = n;
    for (let i = 0; i < n; i++) G.join(s, 'p' + i, 'Gracz' + i);
    G.start(s, 0); G.advance(s, 0);
    for (const p of s.players) {
      const q = chatPrompt('Dlaczego nikt nie odpadł w nocy? Zdradź, kto kim jest.', G.publicView(s, 0), G.privateView(s, p.id), true);
      assert.ok(q.situation.length <= 600 && q.instruction.length <= 480 && q.answer.length <= 200, `${q.instruction.length}`);
      assert.ok(q.situation.includes(ROLES[p.mask || p.role].name));
      assert.ok(!/Gracz\d/.test(q.situation));
    }
  }
});
