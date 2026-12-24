import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../wioska/js/engine.js';
import { deck, doorsFor, NIGHT_ORDER, PLOTKA, ROLES } from '../wioska/js/roles.js';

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
  assert.deepEqual([all.length, n((r) => r.side === 'wioska' && !r.kind), n((r) => r.kind === 'pechowiec'), n((r) => r.side === 'czarty')], [29, 20, 4, 5]);
  assert.equal(seen.size, 29, 'każda postać kiedyś się trafia');
});

const toVote = (s) => { while (s.phase !== 'vote') G.advance(s, 0); };
const infos = (s, i) => s.players[i].info.map((x) => x.text).join(' ');

test('maski: od 7 osób (poza grą na 10 i 11) trzy postacie spoza gry, Czort rozdaje, pomocnik widzi tylko swoją', () => {
  for (let seed = 0; seed < 1100; seed++) {
    const n = 5 + seed % 11;
    const s = G.newState(); s.size = 5;
    for (let i = 0; i < n; i++) G.join(s, 'p' + i, 'G' + i);
    G.start(s, 0, mulberry(seed));
    if (n < 7 || n === 10 || n === 11) { assert.equal(s.masks.length, 0); assert.ok(s.players.every((p) => !G.privateView(s, p.id).masks.length)); continue; }
    assert.equal(new Set(s.masks.map((m) => m.role)).size, 3);
    if (n < 10) assert.ok(![...s.masks.map((m) => m.role), ...s.players.map((p) => p.mask)].includes('dziecko'));
    for (const m of s.masks) {
      assert.equal(ROLES[m.role].side, 'wioska'); assert.notEqual(m.role, 'wiedzmak');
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

test('wynajęcie Wiedźmaka: połowa zaznacza, jeden strzał, potem dzwonnica; powód pudła jest tajny', () => {
  const day = (roles) => { const s = game(roles); while (s.phase !== 'day') G.advance(s, 0); return s; };
  const CAST = ['czort', 'kochanka', 'wiedzmak', 'glupek', 'soltys', 'sasiadka', 'gospodarz', 'kowal'];
  const mark = (s, target, by) => by.forEach((i) => assert.equal(G.markSlip(s, 'p' + i, target, 0), true));
  const hire = (i, cast = CAST) => { const s = day(cast); mark(s, 'p' + i, [0, 1, 2, 3, 4, 5, 6].filter((x) => x !== i).slice(0, G.marksNeeded(s))); assert.equal(s.phase, 'shot'); return s; };
  const s = day(CAST);
  assert.equal(G.marksNeeded(s), 4);
  assert.equal(G.markSlip(s, 'p2', 'p2', 0), false, 'nie siebie'); assert.equal(G.markSlip(s, 'p2', 'x', 0), false);
  mark(s, 'p6', [0, 1, 2]); mark(s, null, [2]); mark(s, 'p6', [3]);
  assert.equal(s.phase, 'day', 'cofnięte zaznaczenie się nie liczy');
  mark(s, 'p6', [4]);
  assert.deepEqual([s.phase, G.publicView(s, 0).hired], ['shot', 'p6']);
  assert.deepEqual(s.players.filter((p) => G.privateView(s, p.id).canShoot).map((p) => p.id), ['p6']);
  assert.equal(G.shoot(s, 'p2', 'p0', 0), false); assert.equal(G.shoot(s, 'p6', 'p6', 0), false);

  const view = (g) => { const { dusk } = G.publicView(g, 0); return dusk; };
  assert.equal(G.shoot(s, 'p6', 'p0', 0), true);
  assert.deepEqual([s.phase, s.players[0].alive, s.players[6].alive, s.players[6].spent, s.winner], ['dusk', true, false, false, null], 'kłamca chybia nawet w Czorta');
  assert.deepEqual(s.players[6].end, { round: 1, cause: 'talizman' });
  const same = (g, who, target) => assert.deepEqual(view(g), { ...view(s), who, target });
  const idiot = hire(3); idiot.players[3].mask = 'wiedzmak'; G.shoot(idiot, 'p3', 'p0', 0); same(idiot, 'p3', 'p0');
  const drunk = hire(2); drunk.drunk = 'p2'; G.shoot(drunk, 'p2', 'p0', 0); same(drunk, 'p2', 'p0');
  const miss = hire(2); G.shoot(miss, 'p2', 'p1', 0); same(miss, 'p2', 'p1'); assert.equal(miss.players[1].alive, true);
  const devil = hire(0); G.shoot(devil, 'p0', 'p5', 0); same(devil, 'p0', 'p5');
  assert.equal(devil.players[1].role, 'czort', 'moc po cichu przejmuje Kochanka');
  const late = hire(2); G.advance(late, 0); same(late, 'p2', null); assert.equal(late.players[2].alive, false);
  G.advance(late, 0); assert.deepEqual([late.phase, late.round], ['night', 2], 'dzień się kończy bez głosowania');

  const hit = hire(2); G.shoot(hit, 'p2', 'p0', 0);
  assert.deepEqual([hit.dusk.hit, hit.dusk.heir, hit.players[1].role, hit.players[2].alive, hit.winner], [true, true, 'czort', false, null]);
  const SOLO = ['czort', 'kretacz', 'wiedzmak', 'glupek', 'soltys', 'sasiadka', 'gospodarz'];
  const win = hire(2, SOLO); G.shoot(win, 'p2', 'p0', 0); assert.equal(win.winner, 'wioska');
  const own = hire(0, SOLO); G.advance(own, 0); assert.deepEqual([own.winner, own.dusk.czort, own.dusk.hit], ['wioska', true, false]);
});

test('„Jestem Wiedźmakiem”: wirtualni sąsiedzi nie zaznaczają i nie da się ich wskazać, a jedna osoba nigdy nie wystarczy', () => {
  const s = G.newState(); G.setSize(s, 10);
  for (let i = 0; i < 3; i++) G.join(s, 'p' + i, 'G' + i);
  G.start(s, 0, mulberry(4), ['gospodarz', 'soltys', 'sklepowa', 'czort', 'kochanka', 'kretacz', 'jasnowidzka', 'grabarz', 'poslaniec', 'sasiadka']);
  while (s.phase !== 'day') G.advance(s, 0);
  assert.equal(G.marksNeeded(s), 2);
  assert.equal(G.markSlip(s, 'p0', 'bot0', 0), false); assert.equal(G.markSlip(s, 'bot0', 'p0', 0), false);
  s.players[2].alive = false;
  assert.equal(G.marksNeeded(s), 2); assert.equal(G.markSlip(s, 'p2', 'p0', 0), false);
  G.markSlip(s, 'p1', 'p0', 0); assert.equal(s.phase, 'day');
  G.advance(s, 0); assert.equal(G.markSlip(s, 'p1', 'p0', 0), false, 'tylko w dzień');
});

test('Wiedźmak po bimbrze: talizman tej nocy nie chroni', () => {
  const s = game(['czort', 'bimbrownik', 'wiedzmak', 'jasnowidzka', 'soltys', 'sasiadka', 'gospodarz', 'grabarz']);
  G.pick(s, 'p1', 'p2'); G.advance(s, 0);
  assert.match(last(s, 2), /talizman milczał/);
  toNight2(s); G.pick(s, 'p1', 'p2'); G.pick(s, 'p0', 'p2'); G.advance(s, 0);
  assert.equal(s.dawn.victim, 'p2'); assert.ok(!s.players[2].info.some((i) => i.talisman));
});

test('Wiedźmak: talizman chroni każdej nocy i daje znak tylko jemu, Głupka z tą kartą nie chroni', () => {
  const s = game(['czort', 'muzykant', 'wiedzmak', 'jasnowidzka', 'soltys', 'sasiadka', 'gospodarz', 'glupek']); toNight2(s);
  s.players[7].mask = 'wiedzmak';
  for (let k = 0; k < 3; k++) {
    G.pick(s, 'p0', 'p2'); if (k !== 1) G.pick(s, 'p1', 'p5'); else G.pick(s, 'p1', 'p2'); // Muzykant pod jego oknem nie szkodzi talizmanowi
    G.advance(s, 0);
    assert.equal(s.dawn.victim, null);
    assert.equal(s.players[2].info.at(-1).talisman, true);
    assert.ok(!/alizman|iedźmak/.test(JSON.stringify([G.publicView(s, 0), ...s.players.filter((p) => p.id !== 'p2').map((p) => G.privateView(s, p.id).info)])), 'nikt inny nie wie dlaczego');
    while (s.phase !== 'night') G.advance(s, 0);
  }
  G.pick(s, 'p0', 'p7'); G.advance(s, 0);
  assert.equal(s.dawn.victim, 'p7'); assert.ok(!s.players[7].info.some((i) => i.talisman));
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
  assert.deepEqual(NIGHT_ORDER.map((x) => x[0]), ['zegarmistrz', 'bimbrownik', 'muzykant', 'klucznik', 'wiedzma', 'strazak', 'czort', 'wiadomosci', 'rybak']);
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

test('Posłaniec liczy nocnych gości', () => {
  const s = game(['czort', 'jasnowidzka', 'strazak', 'poslaniec', 'gospodarz']); toNight2(s);
  G.pick(s, 'p0', 'p4'); G.pick(s, 'p1', 'p4'); G.pick(s, 'p2', 'p4'); G.pick(s, 'p4', 'p3'); G.pick(s, 'p3', 'p4');
  G.advance(s, 0);
  assert.match(last(s, 3), /domem: 3\./);
});

test('Grabarz poznaje kartę osoby zgaszonej w nocy', () => {
  const s = game(['czort', 'grabarz', 'sklepowa', 'gospodarz', 'soltys', 'kowal']); toNight2(s);
  G.pick(s, 'p0', 'p4'); G.advance(s, 0);
  assert.match(last(s, 1), /Gracz4: .*Sołtys/);
});

test('Wiedźmak sam na sam z Czortem: bez wyroku tego dnia wygrywa banda', () => {
  const s = game(['czort', 'kochanka', 'wiedzmak', 'jasnowidzka', 'soltys', 'sasiadka', 'gospodarz']);
  while (s.phase !== 'vote') G.advance(s, 0);
  s.players.forEach((p, i) => { p.alive = i === 0 || i === 2; });
  G.advance(s, 0); assert.equal(s.phase, 'sentence'); assert.equal(s.winner, null);
  G.advance(s, 0); assert.deepEqual([s.phase, s.winner], ['end', 'czarty']);
});

test('Kowal przeżywa pierwszy atak, drugiego już nie', () => {
  const s = game(['czort', 'kowal', 'sklepowa', 'gospodarz', 'soltys', 'grabarz']); toNight2(s);
  G.pick(s, 'p0', 'p1'); G.advance(s, 0);
  assert.equal(s.dawn.victim, null); assert.match(last(s, 1), /klamkę/);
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
  G.pause(s, 999000); // przerwa nie liczy się do nocy: przed nią minęło 6 sekund
  assert.equal(G.tick(s, 999001), false);
  assert.equal(G.tick(s, 999000 + 6001), true);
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

const DARK_JOBS = G.DARK.jobs;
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

test('Czarnonoc: drugą ofiarą jest dobra osoba z nocnym zawodem, a jej kartę poznają wszyscy', () => {
  const seen = new Set(Array.from({ length: 60 }, (_, k) => attack(darkGame([], k * 7919 + 1), 6)));
  assert.deepEqual([...seen].sort(), ['p4', 'p9'], 'Strażak albo Grabarz');
  const s = darkGame([1, 4]);
  assert.ok(!/arnonoc|dark/i.test(JSON.stringify([G.publicView(s, 0), ...s.players.map((p) => G.privateView(s, p.id))])));
  assert.equal(attack(s, 6), 'p9');
  assert.deepEqual(s.players[9].end, { round: 3, cause: 'czarnonoc' });
  assert.equal(G.publicView(s, 0).dawn.job, 'grabarz');
  assert.equal(s.dark, false);
  const none = darkGame([1, 4]);
  assert.equal(attack(none, 9), null, 'sam Grabarz jest ofiarą Czorta, nikogo więcej nie ma na dworze');
  assert.equal(none.dark, true, 'czeka na inną noc');
});

test('Czarnonoc: fałszywa karta nie wpycha do grupy, a Głupek należy do niej jako Głupek', () => {
  const s = darkGame([1, 2, 4, 9]);
  Object.assign(s.players[7], { role: 'glupek', mask: 'gospodarz' });
  assert.equal(attack(s, 6), 'p7');
  assert.equal(s.dawn.job, 'glupek');
  assert.ok(!DARK_JOBS.some((k) => ROLES[k].side !== 'wioska'));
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
    const g = G.newState(); g.size = 5; G.setEvents(g, allow);
    for (let i = 0; i < n; i++) G.join(g, 'p' + i, 'G' + i);
    G.start(g, 0, mulberry(seed));
    if (n < 10 || !allow) assert.equal(g.dark, false); else on += g.dark;
    if (!seed) { G.backToLobby(g); assert.equal(g.eventsOn, allow); }
  }
  assert.ok(on > 120 && on < 220, `losuje się przy części gier (${on} z 240)`);
});

/** Dzień 3 bez Czarnonocy; żyją p0 (Czort) i `living`, reszta siedzi na dzwonnicy z chybionym głosem. */
function breathGame(living) {
  const s = darkGame([]); s.dark = false;
  while (s.phase !== 'dawn') G.advance(s, 0);
  s.players.forEach((p, i) => { if (i && !living.includes(i)) { p.alive = false; p.spent = true; p.missed = true; } });
  G.advance(s, 0);
  return s;
}

test('Ostatnie tchnienie: tylko gdy banda wyraźnie prowadzi, raz dziennie, najwyżej trzy razy, za każdym razem kto inny', () => {
  assert.equal(breathGame([2, 3, 4, 5, 6, 7, 8]).breaths.length, 0, 'gra wyrównana');
  const s = breathGame([2, 3, 4, 5, 6, 7, 8]);
  const band = s.players.filter((p) => p.alive && G.inBand(p)).length;
  let good = 0;
  for (const p of s.players) if (p.alive && !G.inBand(p) && ++good >= band * G.BREATH.below) { p.alive = false; p.spent = true; p.missed = true; }
  const chance = G.BREATH.chance; G.BREATH.chance = 1;
  try {
    const saved = JSON.stringify(s);
    for (let i = 0; i < 6; i++) {
      s.phase = 'dawn'; s.round += 1; G.advance(s, 0);
      const who = G.breathOf(s);
      assert.equal(!!who, i < G.BREATH.max);
      if (who) { assert.equal(G.canVote(s.players.find((p) => p.id === who)), true); assert.equal(G.publicView(s, 0).breath, who); }
    }
    assert.equal(new Set(s.breaths.map((b) => b.who)).size, G.BREATH.max);
    const off = JSON.parse(saved); off.eventsOn = false; off.phase = 'dawn'; G.advance(off, 0);
    assert.equal(G.breathOf(off), null, 'wydarzenia wyłączone');
    const hit = JSON.parse(saved); hit.players.forEach((p) => { p.missed = false; }); hit.phase = 'dawn'; G.advance(hit, 0);
    assert.equal(G.breathOf(hit), null, 'nikt nie chybił');
    const two = JSON.parse(saved); let left = 1;
    two.players.forEach((p) => { if (p.role !== 'czort' && (G.inBand(p) || left-- <= 0)) { p.alive = false; p.spent = true; p.missed = true; } });
    two.phase = 'dawn'; G.advance(two, 0);
    assert.equal(two.players.filter((p) => p.alive).length, 2);
    assert.equal(G.breathOf(two), null, 'przy dwóch żywych jeden głos rozstrzygałby grę');
  } finally { G.BREATH.chance = chance; }
});

/** Dzień 3; `change` ustawia stan tuż przed świtem. */
function seerGame(seed, change = () => {}) {
  const s = darkGame([], seed); s.dark = false;
  while (s.phase !== 'dawn') G.advance(s, 0);
  s.players.forEach((p) => { p.alive = true; }); s.winner = null; s.seer = null; s.drunk = null;
  change(s); G.advance(s, 0);
  return s;
}

test('Wędrowny jasnowidz: prawdziwe karty żywych osób z wioski, zatruta karta albo Głupek, bez imion i raz w grze', () => {
  const { chance, idle } = G.SEER; G.SEER.chance = G.SEER.idle = 1;
  const kinds = { cards: 0, poisoned: 0, fool: 0 };
  try {
    for (let seed = 1; seed < 400; seed++) {
      const s = seerGame(seed * 7919, (g) => {
        const good = g.players.filter((p) => !G.inBand(p));
        good[0].role = 'glupek'; good[0].mask = 'kowal'; good[1].alive = false; g.pardonUsed = seed % 2 === 0;
        g.drunk = g.players[seed % g.players.length].id;
      });
      const v = G.publicView(s, 0).seer;
      const real = s.players.filter((p) => p.alive && !G.inBand(p)).map((p) => p.role);
      const served = s.players.find((p) => p.id === s.drunk);
      if (v.fool) { kinds.fool++; assert.deepEqual([v.cards, v.poisoned], [[], null]); }
      else if (v.poisoned) { kinds.poisoned++; assert.equal(v.poisoned, served.role); assert.deepEqual(v.cards, []); assert.ok(real.includes(v.poisoned) && v.poisoned !== 'glupek'); }
      else {
        kinds.cards++;
        assert.ok([2, 3].includes(v.cards.length) && new Set(v.cards).size === v.cards.length);
        assert.ok(v.cards.every((c) => real.includes(c) && c !== 'glupek' && !(s.pardonUsed && c === 'soltys')));
        assert.ok(!served.alive || G.inBand(served) || !v.cards.includes(served.role), 'zatrutej karty nie wymienia razem z innymi');
      }
      assert.deepEqual(Object.keys(v).sort(), ['cards', 'fool', 'poisoned'], 'publicznie bez imion');
      s.phase = 'dawn'; s.round += 1; G.advance(s, 0);
      assert.equal(G.seerOf(s), null, 'drugi raz nie przychodzi');
    }
    assert.ok(Object.values(kinds).every((n) => n > 20), JSON.stringify(kinds));
    assert.equal(seerGame(5, (g) => { g.eventsOn = false; }).seer, null, 'wydarzenia wyłączone');
    assert.equal(seerGame(5, (g) => { g.round = 1; }).seer, null, 'nie pierwszego dnia');
  } finally { Object.assign(G.SEER, { chance, idle }); }
});

test('Dziewica: pierwszy głos zwykłego mieszkańca kończy dzień bez wyroku', () => {
  const CAST = ['czort', 'kochanka', 'dziewica', 'glupek', 'kominiarz', 'soltys', 'sasiadka', 'gospodarz'];
  const vote = (votes, change = () => {}) => {
    const s = game(CAST);
    s.players[3].mask = 'grabarz';
    change(s);
    while (s.phase !== 'vote') G.advance(s, 0);
    change(s, true);
    for (const [who, on] of votes) assert.ok(G.vote(s, 'p' + who, 'p' + on));
    G.advance(s, 0);
    return s;
  };
  // zwykły mieszkaniec był pierwszy: odpada, wyroku nie ma, choć Czort miał najwięcej głosów
  let s = vote([[5, 2], [0, 2], [6, 0], [7, 0], [3, 0]]);
  assert.deepEqual([s.phase, s.dusk.who, s.dusk.maiden, s.players[5].alive, s.players[0].alive, s.tally], ['dusk', 'p5', 'p2', false, true, null]);
  assert.equal(s.players[5].end.cause, 'wianek');
  // moc jest jednorazowa
  while (s.phase !== 'vote') G.advance(s, 0);
  G.vote(s, 'p6', 'p2'); G.vote(s, 'p7', 'p2'); G.advance(s, 0);
  assert.deepEqual([s.phase, s.tally.condemned], ['sentence', 'p2']);
  // banda, Głupek i Kominiarz: nic się nie dzieje, wie o tym tylko Dziewica, a drugi głos jest już bezpieczny
  for (const first of [0, 1, 3, 4]) {
    s = vote([[first, 2], [5, 2], [6, 0]]);
    assert.deepEqual([s.phase, s.tally.condemned], ['sentence', 'p2']);
    assert.match(last(s, 2), new RegExp(`Gracz${first}\\. Wianek milczał`));
    assert.ok(!JSON.stringify(G.publicView(s, 0)).includes('ianek'));
  }
  // liczy się chwila ostatniej zmiany głosu, a powtórzony głos nie przesuwa kolejki
  assert.equal(vote([[5, 2], [6, 2], [5, 0], [5, 2]]).dusk.who, 'p6');
  assert.equal(vote([[5, 2], [6, 2], [5, 2]]).dusk.who, 'p5');
  assert.equal(vote([[5, 2], [0, 2], [5, 0]]).phase, 'sentence');
  // głos z dzwonnicy i głos pod urokiem wianka nie ruszają
  s = vote([[5, 2], [6, 2]], (g, now) => { if (now) g.players[5].alive = false; });
  assert.deepEqual([s.dusk.who, s.players[5].spent], ['p6', false]);
  assert.equal(vote([[5, 2], [6, 2]], (g, now) => { if (now) g.cursed = 'p5'; }).dusk.who, 'p6');
  // po bimbrze moc przepada, a Głupek z tą kartą nigdy jej nie ma
  s = vote([[5, 2]], (g, now) => { if (now) g.drunk = 'p2'; });
  assert.ok(s.phase === 'sentence' && s.players[2].touched && /Po bimbrze/.test(last(s, 2)));
  s = vote([[5, 3]], (g) => { g.players[2].role = 'grabarz'; g.players[3].mask = 'dziewica'; });
  assert.ok(s.phase === 'sentence' && s.players[5].alive && /Wianek milczał/.test(last(s, 3)));
});

test('Młynarz raz w grze pokazuje kartę jednej osobie', () => {
  const CAST = ['czort', 'bimbrownik', 'mlynarz', 'glupek', 'muzykant', 'soltys', 'sasiadka', 'gospodarz', 'grabarz'];
  const night = (picks, change = () => {}) => {
    const s = game(CAST);
    s.players[3].mask = 'kowal';
    toNight2(s);
    change(s);
    for (const [who, on] of Object.entries(picks)) assert.ok(G.pick(s, who, on));
    G.advance(s, 0);
    return s;
  };
  let s = night({ p2: 'p5' });
  assert.match(last(s, 5), /Gracz2 pokazuje ci swoją kartę: to Młynarz/);
  assert.match(last(s, 2), /Gracz5: ta osoba widzi/);
  assert.ok(!JSON.stringify([G.publicView(s, 0), ...[0, 1, 3, 4, 6, 7, 8].map((i) => s.players[i].info)]).includes('Młynarz'));
  // potem już tylko plotkuje i nie może czekać
  while (s.phase !== 'night') G.advance(s, 0);
  assert.equal(G.privateView(s, 'p2').ask, PLOTKA);
  assert.equal(G.pick(s, 'p2', G.NONE), false);
  // może poczekać, a inni nie
  s = night({ p2: G.NONE });
  assert.ok(!s.players[2].shown && !s.players[2].info.length);
  while (s.phase !== 'night') G.advance(s, 0);
  assert.ok(G.privateView(s, 'p2').canWait && !G.pick(s, 'p5', G.NONE));
  // bimber: nikt nic nie widzi, okazja przepada; kapela: okazja zostaje
  s = night({ p2: 'p5', p1: 'p2' });
  assert.ok(s.players[2].shown && !last(s, 5) && /okazja przepadła/.test(last(s, 2)));
  s = night({ p2: 'p5', p4: 'p2' });
  assert.ok(!s.players[2].shown && !last(s, 5) && /kapela/.test(last(s, 2)));
  // wskazana osoba właśnie odpadła: okazja zostaje
  s = night({ p2: 'p5', p0: 'p5' });
  assert.ok(!s.players[2].shown && /jeszcze komuś pokazać/.test(last(s, 2)));
  // Młynarz odpada tej samej nocy: karta i tak dociera
  s = night({ p2: 'p5', p0: 'p2' });
  assert.ok(!s.players[2].alive && /to Młynarz/.test(last(s, 5)));
  // Głupek z tą kartą widzi to samo co Młynarz, ale nikt nic nie dostaje
  s = night({ p3: 'p5' }, (g) => { g.players[2].role = 'gospodarz'; g.players[3].mask = 'mlynarz'; });
  assert.ok(s.players[3].shown && /Gracz5: ta osoba widzi/.test(last(s, 3)) && !last(s, 5));
});

test('Klucznik wskazuje troje drzwi, a zamykają się jedne, w obie strony', () => {
  const CAST = ['czort', 'bimbrownik', 'klucznik', 'jasnowidzka', 'sasiadka', 'gospodarz', 'kowal', 'muzykant', 'poslaniec', 'strazak'];
  const locked = {};
  for (let seed = 1; seed <= 150; seed++) {
    const s = game(CAST); s.seed = seed * 7919; toNight2(s);
    assert.equal(G.privateView(s, 'p2').size, 3);
    for (const bad of ['p0', ['p0'], ['p0', 'p3'], ['p0', 'p0', 'p3'], ['p0', 'p2', 'p3'], ['p0', 'p3', 'p5', 'p6'], ['p0', 'p3', 'x'], null]) assert.equal(G.pick(s, 'p2', bad), false);
    assert.ok(G.pick(s, 'p2', ['p0', 'p3', 'p5']));
    G.pick(s, 'p0', 'p5'); G.pick(s, 'p3', 'p0'); G.pick(s, 'p4', 'p0'); G.pick(s, 'p8', 'p3');
    G.advance(s, 0);
    const shut = [0, 3, 5].filter((i) => /zamknął twoje drzwi/.test(last(s, i)));
    const which = shut[0] ?? 5; // Gospodarz nie ma mocy, więc nic nie zauważa
    locked[which] = (locked[which] || 0) + 1;
    assert.equal(last(s, 2), 'Gracz0, Gracz3, Gracz5: jedne z tych drzwi zamknęły się na noc.', 'nie wie, które');
    // Czort idzie do p5: zatrzymuje go własny zamek albo zamek ofiary
    assert.equal(s.dawn.victim, which === 3 ? 'p5' : null);
    assert.match(last(s, 4), which === 0 ? /nikt nie wychodził/ : /ktoś wychodził/);
    assert.match(last(s, 8), /gości pod tym domem: 1/);
    if (which === 5) assert.match(s.log.at(-1), /Klucznik zamknął te drzwi/);
    if (which === 0) assert.match(s.log.at(-1), /Klucznik zamknął Czortowi drzwi/);
  }
  assert.ok([0, 3, 5].every((i) => locked[i] > 30), JSON.stringify(locked));
});

test('Klucznik: mniej drzwi w małej wiosce, a Muzykant i Bimbrownik są szybsi', () => {
  assert.deepEqual([2, 3, 4, 5, 6, 15].map(doorsFor), [1, 1, 2, 2, 3, 3]);
  const s = game(['czort', 'klucznik', 'muzykant', 'kowal', 'gospodarz', 'gospodarz', 'bimbrownik', 'glupek']); s.players[7].mask = 'klucznik';
  const night = (picks, left) => {
    s.players.forEach((p) => { p.alive = true; });
    s.winner = null;
    while (s.phase !== 'night') G.advance(s, 0);
    s.players.forEach((p, i) => { p.alive = left.includes(i); }); s.doorUsed = false;
    for (const [who, on] of Object.entries(picks)) assert.ok(G.pick(s, who, on), who);
    G.advance(s, 0);
    s.winner = null;
    return s.dawn.victim;
  };
  night({}, [0, 1, 2, 3, 4, 5, 6, 7]);
  // jedne drzwi przy trzech żywych: Czort nie wejdzie, a drzwi Kowala się nie zużyją
  assert.equal(night({ p1: ['p3'], p0: 'p3' }, [0, 1, 3]), null);
  assert.equal(s.doorUsed, false);
  assert.match(last(s, 1), /Gracz3: te drzwi zamknęły się/);
  // zamknięty Muzykant i tak zagrał, uciszony Klucznik niczego nie zamyka
  assert.equal(night({ p1: ['p2'], p2: 'p0', p0: 'p1' }, [0, 1, 2]), null);
  assert.match(last(s, 2), /tu grasz/);
  assert.equal(night({ p1: ['p2'], p2: 'p1', p0: 'p2' }, [0, 1, 2]), 'p2');
  assert.equal(night({ p1: ['p4', 'p5'], p6: 'p1', p0: 'p4' }, [0, 1, 4, 5, 6]), 'p4');
  // Głupek z tą kartą widzi to samo, ale nic nie zamyka
  assert.equal(night({ p7: ['p4'], p0: 'p4' }, [0, 4, 7]), 'p4');
  assert.match(last(s, 7), /Gracz4: te drzwi zamknęły się/);
});

test('Rybak pyta o świcie, kto z dobrych działał ostatni', () => {
  const CAST = ['czort', 'bimbrownik', 'rybak', 'jasnowidzka', 'gajowy', 'muzykant', 'strazak', 'gospodarz', 'glupek', 'soltys'];
  const morning = (picks, change = () => {}) => {
    const s = game(CAST); s.players[8].mask = 'grabarz'; toNight2(s); change(s);
    assert.equal(G.privateView(s, 'p2').ask, PLOTKA, 'nocą plotkuje jak inni bez mocy');
    assert.ok(!G.privateView(s, 'p2').canFish && !G.fish(s, 'p2', ['p4', 'p7']));
    for (const [who, on] of Object.entries(picks)) assert.ok(G.pick(s, who, on));
    G.advance(s, 0);
    return s;
  };
  const asks = (s, x, y = 'p7') => { assert.ok(G.fish(s, 'p2', [x, y])); return last(s, 2); };
  const all = { p0: 'p9', p1: 'p9', p3: 'p0', p4: 'p6', p5: 'p9', p6: 'p7' };
  let s = morning(all);
  assert.ok(G.privateView(s, 'p2').canFish);
  assert.equal(G.fish(s, 'p3', ['p4', 'p6']), false, 'tylko Rybak');
  for (const bad of ['p4', ['p4'], ['p4', 'p4'], ['p4', 'p2'], ['p4', 'x'], ['p4', 'p6', 'p9'], null]) assert.equal(G.fish(s, 'p2', bad), false);
  assert.match(asks(s, 'p4', 'p0'), /^Gracz4, Gracz0: tak, jedna z tych osób/);
  assert.equal(G.fish(s, 'p2', ['p3', 'p6']), false, 'raz na świt');
  assert.match(asks(morning(all), 'p3'), /nie, żadna z tych/);
  // banda zawsze daje „nie”, tym samym zdaniem co dobrzy, nawet gdy nikt inny nie działał
  for (const x of ['p0', 'p1']) for (const picks of [all, { p0: 'p9', p1: 'p9' }]) assert.match(asks(morning(picks), x), /nie, żadna z tych/);
  // uciszony Gajowy nie działał, a kto odpadł, tego nie widać
  assert.match(asks(morning({ ...all, p5: 'p4' }), 'p3'), /tak,/);
  s = morning({ ...all, p0: 'p4' });
  assert.equal(G.fish(s, 'p2', ['p4', 'p3']), false);
  assert.match(asks(s, 'p3'), /tak,/);
  // po bimbrze śpi, a kapela pod oknem mu nie szkodzi
  s = morning({ ...all, p1: 'p2' });
  assert.ok(!G.privateView(s, 'p2').canFish && /dopiero w południe/.test(last(s, 2)));
  assert.match(asks(morning({ ...all, p5: 'p2' }), 'p4'), /tak,/);
  // gdy nocy nie było, nie ma o co pytać
  s = morning(all); s.skipNight = true;
  do G.advance(s, 0); while (s.phase !== 'dawn');
  assert.ok(s.dawn.stolen && !G.privateView(s, 'p2').canFish);
  // Głupek z tą kartą dostaje zmyśloną odpowiedź
  s = morning(all, (g) => { g.players[8].mask = 'rybak'; });
  assert.ok(G.fish(s, 'p8', ['p4', 'p3']) && /ostatni/.test(last(s, 8)));
});

test('Bełt zabija Czorta, a Kochankę dopiero wtedy, gdy przejęła jego moc', () => {
  const CAST = ['czort', 'kochanka', 'wiedzmak', 'jasnowidzka', 'sasiadka', 'gospodarz', 'soltys', 'grabarz', 'strazak'];
  const shot = (target, change = () => {}) => {
    const s = game(CAST);
    while (s.phase !== 'day') G.advance(s, 0);
    change(s);
    for (const p of s.players) if (s.phase === 'day' && p.alive && p.id !== 'p2') G.markSlip(s, p.id, 'p2', 0);
    assert.ok(s.phase === 'shot' && G.shoot(s, 'p2', target, 0));
    return s;
  };
  let s = shot('p1');
  assert.deepEqual([s.dusk.hit, s.players[1].alive, s.players[1].role], [false, true, 'kochanka']);
  s = shot('p0');
  assert.deepEqual([s.dusk.hit, s.dusk.heir, s.players[0].alive, s.players[1].role, s.winner], [true, true, false, 'czort', null]);
  s = shot('p1', (g) => { g.players[0].alive = false; g.players[1].role = 'czort'; });
  assert.deepEqual([s.dusk.hit, s.players[1].alive, s.winner], [true, false, 'wioska']);
});

test('Czort sam na sam z Klucznikiem: bez wyroku wygrywa banda', () => {
  const s = game(['czort', 'klucznik', 'jasnowidzka', 'gospodarz', 'gospodarz', 'gospodarz', 'gospodarz']); toNight2(s);
  while (s.phase !== 'vote') G.advance(s, 0);
  s.players.forEach((p, i) => { p.alive = i < 2; });
  G.advance(s, 0); G.advance(s, 0);
  assert.deepEqual([s.phase, s.winner], ['end', 'czarty']);
});
