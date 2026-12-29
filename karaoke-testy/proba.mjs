// Próbka w przeglądarce: ścieżka, dwa mikrofony, jeden mikrofon po kolei, zablokowany film.
import path from 'node:path'; import fs from 'node:fs'; import assert from 'node:assert/strict';
import { BASE as W, errors, page, step, finish } from '../wioska-testy/zaplecze.mjs';
import { fake, ULTRA } from './atrapa.mjs';
const URL_ = W.replace('/wioska/', '/karaoke/proba/'); const OUT = path.join(import.meta.dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
let failure = null;
const enter = async (names, opts, view = { viewport: { width: 1600, height: 900 } }) => {
  const p = await page(view); await fake(p, opts); await p.goto(URL_);
  await p.fill('#pin', '7309'); await p.keyboard.press('Enter'); await p.locator('.gate').waitFor({ state: 'detached' });
  await p.fill('#imie0', names[0]); await p.fill('#imie1', names[1]); return p;
};
const pts = (p) => p.locator('.slupki output').allInnerTexts().then((x) => x.map(Number));
const wins = (p, n) => p.locator('#oglosz h1', { hasText: n }).waitFor();
const learning = (p) => p.locator('#tytul-nauki').waitFor();
const singing = (p) => p.getByRole('button', { name: 'Kończymy' }).waitFor();
const saved = (p) => p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('karaoke.sciezki.v1')) || {})[0]?.nuty);
const filmTime = (p) => p.evaluate(() => (window.__film.state === 1 ? window.__film.t() : -1));
async function duo() { // jedno kliknięcie Start: zgody, pomiar, nuty, śpiew
  const p = await enter(['Halina', 'Zenon'], { dead: ['ZwucGN14j28'], lengths: { LmvN6U9NuDM: 30 } });
  await p.screenshot({ path: OUT + '/proba-0.png' }); await p.click('#graj'); await p.getByText('Mierzę opóźnienie').waitFor(); await p.screenshot({ path: OUT + '/proba-1.png' });
  await learning(p); assert.equal(await p.locator('#film').innerText(), 'film eDnSsaVJyt0'); step('film: zablokowany pominięty, za długi pominięty, wybrany zgodny z płytą');
  await p.waitForTimeout(3000); await p.screenshot({ path: OUT + '/proba-2.png' }); assert.match(await p.locator('#slowa .teraz').innerText(), /Świeci/);
  await singing(p); assert.ok(await filmTime(p) < 1.5 && await filmTime(p) >= 0); step('Start prowadzi sam aż do śpiewu, film i słowa ruszają razem');
  const drift = (await saved(p)).filter((n) => n[0] > 2).map((n) => { const x = n[0] % 0.5; return x > 0.25 ? x - 0.5 : x; }).sort((a, b) => a - b); console.log('odchyłka nut od melodii (mediana, najgorsza):', drift[drift.length >> 1].toFixed(3), Math.max(...drift.map(Math.abs)).toFixed(3)); assert.ok(Math.abs(drift[drift.length >> 1]) < 0.08);
  await p.waitForTimeout(7500); await p.screenshot({ path: OUT + '/proba-4.png' }); await wins(p, 'Halina'); await p.waitForTimeout(700); await p.screenshot({ path: OUT + '/proba-5.png' });
  let [a, b] = await pts(p); console.log(a, b); assert.ok(a > b + 15); step('RØDE z dwoma mikrofonami rozpoznany, śpiewają naraz, czystszy głos wygrywa');
  await p.getByRole('button', { name: 'Zrób z tego śpiewu nuty' }).click(); await p.getByText('Nuty śpiewa teraz Halina').waitFor(); await p.click('[data-a=jeszcze]'); await wins(p, 'Halina');
  [a, b] = await pts(p); console.log(a, b); assert.ok(a > 80 && b < 50); step('rewanż z nutami nagranymi głosem');
}
async function early() { // śpiew w połowie słuchania: reszta ścieżki powstaje na żywo i zostaje na następny raz
  const p = await enter(['Halina', 'Kuba'], { length: 16 }); await p.click('#graj'); await learning(p); await p.waitForTimeout(3500); await p.getByRole('button', { name: 'Śpiewamy od razu' }).click(); await singing(p);
  assert.equal(await saved(p), undefined); await p.waitForTimeout(11000); await p.screenshot({ path: OUT + '/proba-3.png' }); await wins(p, 'Halina');
  const all = await saved(p); console.log('nuty z całej piosenki:', all.length, 'ostatnia', all.at(-1)[1]); assert.ok(all.length > 24 && all.at(-1)[1] > 14); step('śpiew przed końcem słuchania');
}
async function phone() { // iPhone: brak dźwięku karty, film czeka na dotknięcie, jeden mikrofon
  const q = await enter(['Grażyna', 'Tomek'], { voices: ['dobrze', null], length: 9, phone: true, label: 'iPhone' }, { viewport: { width: 390, height: 760 }, deviceScaleFactor: 2 });
  await q.screenshot({ path: OUT + '/tel-0.png' }); await q.click('#graj'); await q.getByText('Piosenki posłucham przez mikrofon').waitFor(); await learning(q); await q.getByText('Dotknij filmu').waitFor(); await q.screenshot({ path: OUT + '/tel-1.png' });
  await q.click('#film'); await q.waitForTimeout(2500); await q.screenshot({ path: OUT + '/tel-2.png' }); await singing(q); const n = await saved(q); console.log('nuty przez mikrofon:', n.length); assert.ok(n.length > 8); step('telefon: nuty ułożone przez mikrofon');
  await q.waitForTimeout(5000); await q.screenshot({ path: OUT + '/tel-3.png' }); await q.getByRole('button', { name: 'Teraz Tomek' }).waitFor(); await q.click('[data-a=dalej]'); await q.locator('[data-a=jeszcze]').waitFor(); await q.waitForTimeout(500); await q.screenshot({ path: OUT + '/tel-4.png' }); console.log(await pts(q)); step('telefon, jeden mikrofon: po kolei');
}
async function plik() { // dokładne nuty z pliku same trafiają na miejsce w filmie, strzałki je przesuwają
  const p = await enter(['Halina', 'Kuba'], { length: 14, lyrics: false }); await p.getByText('Nie znalazłem słów').waitFor();
  await p.setInputFiles('#plik', { name: 'zle.txt', mimeType: 'text/plain', buffer: Buffer.from('nic') }); await p.getByText('To nie jest plik').waitFor();
  await p.setInputFiles('#plik', { name: 'test.txt', mimeType: 'text/plain', buffer: Buffer.from(ULTRA) }); await p.getByText('Mam dokładne nuty').waitFor(); await p.click('#graj'); await learning(p); await singing(p);
  const at = (await saved(p))[0][0]; console.log('pierwsza nuta z pliku (powinna być w całości cykli po 4 s):', at); assert.ok(Math.abs(at - 4 * Math.round(at / 4)) < 0.1);
  await p.waitForTimeout(6000); await p.screenshot({ path: OUT + '/proba-8.png' });
  await p.keyboard.press('ArrowRight'); await p.getByText('później o 50 ms').waitFor(); assert.ok(Math.abs((await saved(p))[0][0] - at - 0.05) < 0.002); await p.keyboard.press('ArrowLeft');
  await p.locator('[data-a=jeszcze]').waitFor(); const [a, b] = await pts(p); console.log(a, b); assert.ok(a > 85 && b < 50); step('plik UltraStar: miejsce, sylaby, punkty');
  await p.click('[data-a=jeszcze]'); await p.waitForTimeout(3000); await p.keyboard.press('Enter'); await p.getByText('Słowa ustawione').waitFor(); assert.ok(Math.abs((await saved(p))[0][0] - at) > 0.2); step('Enter ustawia najbliższą linijkę');
}
try {
  await Promise.all([duo(), phone(), plik(), early()]);
  assert.deepEqual(errors, []);
} catch (e) { failure = e; }
await finish(failure);
