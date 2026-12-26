import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../wioska/js/engine.js';
import { existsSync, readFileSync } from 'node:fs';
import { ROLES } from '../wioska/js/roles.js';
import { ALL_SHOTS, INTRO_SHOTS, POOLS, RULES_SHOTS, draw, introScene } from '../wioska/js/shots.js';
import { fixedLines, lineFor, storyParts, stripTags, voiceKey, DARK_TALES, POISONED, SEER_CARDS } from '../wioska/js/lines.js';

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
        const n = s.players.length;
        assert.equal(line, null);
        assert.equal(storyParts('intro', n).some((x) => x.includes('trzy maski')), n >= 7 && n !== 10 && n !== 11);
        assert.equal(storyParts('intro', n).some((x) => x.startsWith('Nie przyszedł sam.')), n >= 7);
        assert.equal(storyParts('rules', n).at(-1).includes('więcej niż pozostałych'), n >= 7);
        for (const stage of ['intro', 'rules', 'outro']) for (const x of storyParts(stage, n)) assert.ok(x.length < 600 && !/undefined/.test(x), 'limit pośrednika');
      } else if (s.phase !== 'day') {
        assert.ok(line.text && !/undefined|null|: \.|  /.test(line.text + (line.situation || '')), `${s.phase}: ${line.text}`);
        assert.ok(line.text.length < 600 && (line.situation || '').length <= 600, 'limit pośrednika');
        if (s.phase !== 'end' && !line.parts) for (const k of ['Jasnowidzka', 'Strażak', 'Sąsiadka', 'Sklepowa', 'Szwagier', 'Kochanka', 'Bimbrownik', 'Krętacz']) assert.ok(!(line.text + line.situation).includes(ROLES[k]?.name || k), k);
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

test('Czarnonoc: trzy opowieści do każdego zawodu, osobno od imion', () => {
  assert.deepEqual(Object.keys(DARK_TALES).sort(), [...G.DARK.jobs].sort());
  for (const [job, tales] of Object.entries(DARK_TALES)) {
    assert.equal(new Set(tales).size, 3);
    tales.forEach((x, tale) => {
      assert.ok(x.startsWith(ROLES[job].name), x);
      const { parts, text } = lineFor({ phase: 'dawn', round: 3, players: [{ id: 'a', name: 'Ela' }, { id: 'b', name: 'Marek' }], dawn: { victim: 'a', second: 'b', job, tale } });
      assert.equal(parts[1], x);
      assert.equal(parts[2], `Na dzwonnicę idą: Ela i Marek. Marek to ${ROLES[job].name}.`);
      assert.ok(text.length < 600);
    });
  }
});

test('Ostatnie tchnienie: najpierw opowieść i wyjaśnienie, imię dopiero na końcu', () => {
  const { parts, text } = lineFor({ phase: 'day', round: 4, players: [{ id: 'a', name: 'Ela' }], breath: 'a' });
  assert.equal(parts.length, 2); assert.ok(!parts[0].includes('Ela') && parts[0].includes('zagłosować jeszcze raz'));
  assert.ok(parts[1].startsWith('Serce, które stanęło') && parts[1].includes('Ela') && text.length < 600);
  assert.equal(lineFor({ phase: 'day', round: 4, players: [], breath: null }), null);
});

test('Wędrowny jasnowidz: każda dobra karta ma swoje zdanie i odmianę, a kwestie mówią to, co trzeba', () => {
  for (const [k, r] of Object.entries(ROLES)) if (r.side === 'wioska' && k !== 'glupek') assert.ok(SEER_CARDS[k].startsWith(r.name) && POISONED[k], k);
  const say = (seer) => lineFor({ phase: 'day', round: 3, players: [], breath: null, seer: { fool: false, poisoned: null, cards: [], ...seer } });
  assert.match(say({ cards: ['kowal', 'sklepowa', 'muzykant'] }).text, /Wciąż jest wśród was Kowal, Sklepowa i Muzykant\./);
  assert.match(say({ poisoned: 'jasnowidzka' }).text, /Tej nocy ktoś zatruł Jasnowidzkę\.$/);
  assert.match(say({ fool: true }).text, /Wioskowy głupek/);
  for (const p of say({ cards: ['kowal', 'dziecko'] }).parts) assert.ok(p.length < 600);
});

test('każde ujęcie ma film i kadr, a każda część opowieści swój obraz', () => {
  for (const x of ALL_SHOTS) for (const type of ['mp4', 'webp']) assert.ok(existsSync(new URL(`../wioska/filmy/${x}.${type}`, import.meta.url)), `${x}.${type}`);
  for (const n of [5, 10, 15]) {
    const { length } = storyParts('intro', n);
    for (let i = 0; i < length; i++) assert.ok(INTRO_SHOTS[introScene(length, i)]);
    assert.equal(introScene(length, length - 1), INTRO_SHOTS.length - 1);
    assert.equal(storyParts('rules', n).length, RULES_SHOTS.length);
  }
});

test('ujęcia z puli wracają dopiero, gdy pokazały się wszystkie pozostałe', () => {
  const memory = {};
  globalThis.localStorage = { getItem: (k) => memory[k] ?? null, setItem: (k, v) => { memory[k] = v; } };
  const nights = [1, 2, 3].flatMap(() => draw('night', 5));
  assert.equal(new Set(nights.slice(0, 10)).size, 10);
  assert.deepEqual([...new Set(nights)].sort(), [...POOLS.night].sort());
  assert.notDeepEqual(draw('dawn', 3), draw('dawn', 3));
  delete globalThis.localStorage;
});

test('stałe kwestie: spis obejmuje każdą część opowieści, a każde nagranie ze spisu istnieje', async () => {
  const fixed = fixedLines();
  for (let n = 3; n <= 15; n++) for (const stage of ['intro', 'rules', 'outro']) for (const x of storyParts(stage, n)) assert.ok(fixed.includes(x), x);
  for (let round = 1; round <= 4; round++) for (const phase of ['night', 'vote']) assert.ok(fixed.includes(lineFor({ phase, round, players: [] }).text));
  const keys = await Promise.all(fixed.map(voiceKey));
  assert.equal(new Set(keys).size, fixed.length);
  const { files } = JSON.parse(readFileSync(new URL('../wioska/glos/index.json', import.meta.url)));
  for (const k of files) assert.ok(keys.includes(k) && existsSync(new URL(`../wioska/glos/${k}.mp3`, import.meta.url)), k);
});
