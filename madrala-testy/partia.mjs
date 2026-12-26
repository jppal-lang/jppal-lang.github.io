// Cała partia: TV i 5 telefonów, które naprawdę dotykają ekranu i radzą sobie z pułapkami. Zrzuty trafiają do out/.
// Zaplecze (serwer, lokalny broker) jest wspólne z Moją wioską: najpierw `cd ../wioska-testy && npm install`.
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { BASE as WIOSKA, aiCalls, errors, page, step, finish } from '../wioska-testy/zaplecze.mjs';
import { QUESTIONS, PAIRS, ORDERS } from '../madrala/js/pytania.js';

const BASE = WIOSKA.replace('/wioska/', '/madrala/');
const OUT = path.join(import.meta.dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });
const NAMES = ['Grażyna', 'Tomek', 'Zenon', 'Halina', 'Kuba'];
const beaten = new Set(); // pułapki pokonane palcem
const shots = new Set();
let failure = null;

try {
  const tv = await page({ viewport: { width: 1600, height: 900 } });
  const shot = async (name, p = tv) => { if (!shots.has(name)) { shots.add(name); await p.screenshot({ path: path.join(OUT, name + '.png') }); } };
  await tv.goto(BASE);
  await tv.evaluate(() => { localStorage.setItem('madrala.test.tempo', '0.12'); localStorage.setItem('madrala.glos.v1', 'false'); });
  await tv.reload();
  await tv.fill('#pin', '7309'); await tv.keyboard.press('Enter');
  await tv.locator('.gate').waitFor({ state: 'detached' });
  await shot('00-tytul');
  await tv.click('#otworz');
  await tv.locator('.kod svg').waitFor();
  const url = await tv.evaluate(async () => { for (;;) { const g = JSON.parse(localStorage.getItem('madrala.tv.v1')); if (g) return new URL('gracz/#' + g.code, location.href).href; await new Promise((r) => setTimeout(r, 50)); } });
  const phones = [];
  for (const [i, n] of NAMES.entries()) {
    const p = await page({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 2 });
    p.who = n;
    await p.goto(url);
    await p.fill('#imie', n);
    if (n === 'Kuba') await p.check('#fory');
    if (!i) await shot('01-telefon-profil', p);
    await p.click('#profil .btn');
    await p.getByText('Siedzisz przy stole').waitFor();
    phones.push(p);
  }
  await shot('02-poczekalnia');
  await shot('02-telefon-stol', phones[0]);
  step('PIN, kod QR i pięć osób przy stole');
  await phones[0].getByRole('button', { name: 'Zaczynamy' }).click();

  const phase = () => tv.evaluate(() => document.body.dataset.phase);
  const state = () => tv.evaluate(() => JSON.parse(localStorage.getItem('madrala.tv.v1')).state);

  async function beat(p, kinds) {
    const box = p.locator('.pulapka');
    for (const kind of kinds) if (!shots.has('pulapka-' + kind)) await shot('pulapka-' + kind, p);
    if (kinds.includes('rosol')) {
      const r = await box.boundingBox();
      await p.mouse.move(r.x + 5, r.y + 5); await p.mouse.down();
      for (let y = 10, k = 0; y < r.height && await p.locator('.para').count(); y += 38, k++) await p.mouse.move(k % 2 ? r.x + 6 : r.x + r.width - 6, r.y + y, { steps: 12 });
      await p.mouse.up();
      assert.equal(await p.locator('.para').count(), 0, 'para przetarta');
    }
    if (kinds.includes('obrus')) for (const c of ['.o1', '.o0']) {
      const r = await box.boundingBox();
      await p.mouse.move(r.x + 40, r.y + 15); await p.mouse.down(); await p.mouse.move(r.x + 40, r.y + 190, { steps: 5 }); await p.mouse.up();
      await p.locator('.obrus' + c).waitFor({ state: 'detached' });
    }
    if (kinds.includes('wujek')) while (await p.locator('.dym').count()) await p.locator('.dym').last().click();
    if (kinds.includes('kot')) { for (let i = 0; i < 9; i++) await p.locator('.kot').click({ force: true }); await p.locator('.kot').waitFor({ state: 'detached' }); }
    if (kinds.includes('okulary')) for (let v = 0; v <= 100 && await p.locator('#ostrosc').count(); v += 4) await p.locator('#ostrosc').evaluate((e, x) => { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); }, v);
    kinds.forEach((k) => beaten.add(k));
  }
  async function act(p, i) {
    const ph = await p.evaluate(() => document.body.dataset.phase);
    if (ph === 'vote') { const b = p.locator('[data-vote][aria-pressed=false]'); if (await b.count() === 4) { if (!i) await shot('03-telefon-dzialy', p); await b.nth(i % 4).click(); } }
    if (ph === 'trap' && await p.locator('.karta').count()) {
      if (!i) await shot('04-telefon-pulapki', p);
      const cards = p.locator('.karta');
      for (let k = 0; k < 3; k++) {
        await cards.nth((k + i) % 3).click();
        const who = p.locator('.osoba:not(:disabled)');
        if (await who.count()) { await who.nth(i % await who.count()).click(); return; }
      }
      await p.locator('[data-a=pass]').click();
    }
    if (ph === 'answer' && await p.locator('.odpowiedzi').count()) {
      const s = await state();
      if (s.phase !== 'answer') return;
      const kinds = s.traps.filter((t) => s.players.find((x) => x.id === t.to).name === p.who).map((t) => t.kind);
      if (!kinds.length && i === 1) await shot('05-telefon-pytanie', p);
      await beat(p, kinds);
      const q = QUESTIONS.find((x) => x.text === s.q.text && x.options.every((o) => s.q.options.includes(o)));
      const text = q.options[(s.step + i) % 3 ? 0 : 1];
      const want = p.locator(`.odpowiedzi [data-i="${s.q.options.indexOf(text)}"]`);
      const b = await want.count() ? want : p.locator('.odpowiedzi [data-i]').first();
      for (let k = 0; k < (kinds.includes('galareta') ? 3 : 1); k++) await b.click({ force: true, timeout: 3000 });
    }
    if (ph === 'sweep' && await p.locator('[data-y]').count()) {
      const title = await p.locator('h1').innerText();
      const pairs = PAIRS.find((x) => x[0] === title);
      if (pairs) {
        if (i === 0) { // przeciąganie palcem
          const [l, r] = pairs[1][0];
          const a = await p.locator('[data-x]', { hasText: l }).first().boundingBox(); const b = await p.locator('.pary [data-y]', { hasText: r }).first().boundingBox();
          await p.mouse.move(a.x + 20, a.y + 20); await p.mouse.down(); await p.mouse.move(b.x + 20, b.y + 20, { steps: 6 }); await p.mouse.up();
          await p.locator('.pary [data-y]:disabled').first().waitFor();
          await shot('06-telefon-pary', p);
        }
        for (const [l, r] of pairs[1]) { const x = p.locator('[data-x]').getByText(l, { exact: true }); if (await x.isDisabled()) continue; await x.click(); await p.locator('.pary [data-y]').getByText(r, { exact: true }).click(); await p.waitForTimeout(250); if (i === 1) await tv.waitForTimeout(400); }
      } else {
        const order = ORDERS.find((x) => x[0] === title)[1];
        if (i === 2) { await p.locator('[data-y]').getByText(order[4], { exact: true }).click(); await p.waitForTimeout(1700); } // pomyłka blokuje na chwilę
        for (const [k, x] of order.entries()) { await p.locator('[data-y]').filter({ hasText: x }).first().click(); if (k < 4) await p.locator('.nr', { hasText: String(k + 1) }).waitFor(); if (i === 0 && k === 2) await shot('06-telefon-kolejnosc', p); }
      }
      await p.getByText(/Posprzątane|^\+\d/).first().waitFor();
    }
  }

  let paused = false; let last = '';
  for (const t0 = Date.now(); ;) {
    const ph = await phase();
    if (ph === 'end') break;
    assert.ok(Date.now() - t0 < 540000, 'partia trwa za długo, stoi na: ' + ph);
    const s = await state();
    const key = `${s.round}.${s.step}.${s.phase}`;
    if (key !== last) { last = key; await tv.waitForTimeout(250); await shot(`tv-${s.round}-${s.phase}`); if (s.phase === 'reveal') await shot(`telefon-wynik-${s.round}`, phones[2]); }
    if (ph === 'answer' && !paused && s.round === 1) { // pauza, a potem odświeżony telewizor
      paused = true;
      await tv.click('#pauza'); await tv.getByText('Sernik nie ucieknie').waitFor(); await shot('07-pauza');
      await tv.reload(); await tv.click('#wroc'); await tv.getByText('Gra odtworzona').waitFor();
      await tv.getByRole('button', { name: 'Gramy dalej' }).click();
      await phones[3].reload(); await phones[3].locator('#ja b').waitFor();
      step('pauza, odświeżony telewizor i telefon: gra trwa dalej');
    }
    // telefony grają równocześnie; ekran mógł się zmienić w trakcie ruchu, wtedy próbujemy od nowa
    const done = await Promise.allSettled(phones.map((p, i) => act(p, i)));
    const now = await state();
    for (const r of done) if (r.status === 'rejected' && `${now.round}.${now.step}.${now.phase}` === key) throw r.reason;
    await tv.waitForTimeout(120);
  }
  await tv.waitForTimeout(600);
  await shot('09-koniec'); await shot('09-telefon-koniec', phones[0]);
  step('pokonane pułapki: ' + [...beaten].join(', '));
  assert.ok(beaten.size >= 4);
  const s = await state();
  assert.ok(s.players.some((p) => p.pos === 16));
  await phones[1].getByRole('button', { name: 'Jeszcze raz' }).click();
  await tv.waitForFunction(() => document.body.dataset.phase === 'lobby');
  assert.equal(await tv.locator('.miejsce').count(), 5);
  step('koniec gry i rewanż tej samej ekipy');
  await tv.click('#koniec'); await tv.locator('#otworz').waitFor();
  assert.equal(aiCalls.length, 0, 'gra nie woła AI ani lektora');
  assert.deepEqual(errors.filter((e) => !/navigator.vibrate/.test(e)), []);
  step('zakończenie, zero wywołań AI, zero błędów strony');
} catch (e) { failure = e; }
await finish(failure);
