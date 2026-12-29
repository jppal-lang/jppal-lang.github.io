// Próbka w przeglądarce: ścieżka, dwa mikrofony, jeden mikrofon po kolei, zablokowany film.
import path from 'node:path'; import fs from 'node:fs'; import assert from 'node:assert/strict';
import { BASE as W, errors, page, step, finish } from '../wioska-testy/zaplecze.mjs';
import { fake, ULTRA } from './atrapa.mjs';
const URL_ = W.replace('/wioska/', '/karaoke/proba/'); const OUT = path.join(import.meta.dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
let failure = null;
const enter = async (names, opts) => {
  const p = await page({ viewport: { width: 1600, height: 900 } }); await fake(p, opts); await p.goto(URL_);
  await p.fill('#pin', '7309'); await p.keyboard.press('Enter'); await p.locator('.gate').waitFor({ state: 'detached' });
  await p.fill('#imie0', names[0]); await p.fill('#imie1', names[1]); await p.click('#mik'); return p;
};
const filmReady = (p) => p.locator('#film-stan', { hasText: /gotow/ }).waitFor();
const running = (p) => p.evaluate(() => window.__film.state === 1);
const pts = (p) => p.locator('.slupki output').allInnerTexts().then((x) => x.map(Number));
const wins = (p, n) => p.locator('#oglosz h1', { hasText: n }).waitFor();
const saved = (p) => p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('karaoke.sciezki.v1')) || {})[0]?.nuty);
async function duo() { // wybór filmu, nuty przed startem, jeden Start
  const p = await enter(['Halina', 'Zenon'], { dead: ['ZwucGN14j28'], lengths: { LmvN6U9NuDM: 30 } });
  await p.getByText('Dźwięk wyrównany').waitFor(); await filmReady(p); assert.equal(await p.locator('#film').innerText(), 'film eDnSsaVJyt0'); step('film: zablokowany pominięty, za długi pominięty, wybrany zgodny z płytą');
  await p.click('#muz'); await p.getByText('Słucham piosenki i układam').waitFor(); await p.waitForTimeout(3000); await p.screenshot({ path: OUT + '/proba-1.png' });
  await p.getByText(/ułożyłem \d+ nut/).waitFor(); await p.getByText('Słyszę dwa osobne').waitFor(); console.log(await p.locator('#film-stan').innerText(), await p.locator('#mik-pomiar').innerText());
  const drift = (await saved(p)).filter((n) => n[0] > 2).map((n) => { const x = n[0] % 0.5; return x > 0.25 ? x - 0.5 : x; }).sort((a, b) => a - b); console.log('odchyłka nut od melodii (mediana, najgorsza):', drift[drift.length >> 1].toFixed(3), Math.max(...drift.map(Math.abs)).toFixed(3)); assert.ok(Math.abs(drift[drift.length >> 1]) < 0.08);
  await p.click('#graj'); assert.ok(await running(p)); await p.waitForTimeout(300); assert.match(await p.locator('#slowa .teraz').innerText(), /Świeci/); step('jeden Start: film i słowa ruszają razem');
  await p.waitForTimeout(7500); await p.screenshot({ path: OUT + '/proba-4.png' }); await wins(p, 'Halina'); await p.waitForTimeout(700); await p.screenshot({ path: OUT + '/proba-5.png' });
  let [a, b] = await pts(p); console.log(a, b); assert.ok(a > b + 15); step('dwa mikrofony: czystszy głos wygrywa');
  await p.getByRole('button', { name: 'Zrób z tego śpiewu nuty' }).click(); await p.getByText('Nuty śpiewa teraz Halina').waitFor(); await p.click('[data-a=jeszcze]'); assert.ok(await running(p)); await wins(p, 'Halina');
  [a, b] = await pts(p); console.log(a, b); assert.ok(a > 80 && b < 50); step('rewanż z nutami nagranymi głosem');
}
async function early() { // Start w połowie słuchania: reszta ścieżki powstaje na żywo i zostaje na następny raz
  const p = await enter(['Halina', 'Kuba'], { length: 16 }); await p.getByText('Dźwięk wyrównany').waitFor(); await filmReady(p); await p.click('#muz');
  await p.getByText('Słucham piosenki i układam').waitFor(); await p.getByText('Słyszę dwa osobne').waitFor(); await p.waitForTimeout(3000); await p.click('#graj'); await p.waitForTimeout(1500); await p.screenshot({ path: OUT + '/proba-2.png' });
  assert.equal(await saved(p), undefined); await p.waitForTimeout(9500); await p.screenshot({ path: OUT + '/proba-3.png' }); await wins(p, 'Halina');
  const all = await saved(p); console.log('nuty z całej piosenki:', all.length, 'ostatnia', all.at(-1)[1]); assert.ok(all.length > 24 && all.at(-1)[1] > 14); step('Start przed końcem słuchania');
}
async function solo() { // jeden mikrofon, bez dźwięku karty: melodię słyszy mikrofon
  const q = await enter(['Grażyna', 'Tomek'], { voices: ['dobrze', null], length: 9 }); await q.getByText('Dźwięk wyrównany').waitFor(); await filmReady(q);
  console.log(await q.locator('#mik-pomiar').innerText()); assert.match(await q.locator('#mik-pomiar').innerText(), /opóźnienie (1[89]\d|[23]\d\d) ms/);
  assert.ok(await q.locator('#muz-mik').isHidden()); await q.evaluate(() => { navigator.mediaDevices.getDisplayMedia = async () => { throw new Error('odmowa'); }; }); await q.click('#muz'); await q.getByText('Nie słyszę dźwięku karty').waitFor(); // mikrofon dopiero, gdy karta zawiedzie
  await q.click('#muz-mik'); await q.getByText(/ułożyłem \d+ nut/).waitFor(); console.log(await q.locator('#film-stan').innerText()); step('nuty ułożone przez mikrofon');
  await q.click('#graj'); await q.getByRole('button', { name: 'Teraz Tomek' }).waitFor(); await q.screenshot({ path: OUT + '/proba-6.png' }); await q.click('[data-a=dalej]'); await q.locator('[data-a=jeszcze]').waitFor(); console.log(await pts(q)); step('jeden mikrofon: po kolei');
}
async function plik() { // dokładne nuty z pliku same trafiają na miejsce w filmie, strzałki je przesuwają
  const p = await enter(['Halina', 'Kuba'], { length: 14, lyrics: false }); await p.getByText('Nie znalazłem słów').waitFor(); await p.getByText('Słyszę dwa osobne').waitFor(); await p.getByText('Dźwięk wyrównany').waitFor();
  await p.setInputFiles('#plik', { name: 'zle.txt', mimeType: 'text/plain', buffer: Buffer.from('nic') }); await p.getByText('To nie jest plik').waitFor();
  await p.setInputFiles('#plik', { name: 'test.txt', mimeType: 'text/plain', buffer: Buffer.from(ULTRA) }); await p.getByText('Mam dokładne nuty').waitFor(); await filmReady(p); await p.click('#muz');
  await p.locator('#film-stan', { hasText: /Gotowe, nuty i słowa|Nie jestem pewien/ }).waitFor(); console.log(await p.locator('#film-stan').innerText()); await p.screenshot({ path: OUT + '/proba-7.png' });
  const at = (await saved(p))[0][0]; console.log('pierwsza nuta z pliku (powinna być w całości cykli po 4 s):', at); assert.ok(Math.abs(at - 4 * Math.round(at / 4)) < 0.1);
  await p.click('#graj'); await p.waitForTimeout(6000); await p.screenshot({ path: OUT + '/proba-8.png' });
  await p.keyboard.press('ArrowRight'); await p.getByText('później o 50 ms').waitFor(); assert.ok(Math.abs((await saved(p))[0][0] - at - 0.05) < 0.002); await p.keyboard.press('ArrowLeft');
  await p.locator('[data-a=jeszcze]').waitFor(); const [a, b] = await pts(p); console.log(a, b); assert.ok(a > 85 && b < 50); step('plik UltraStar: miejsce, sylaby, punkty');
  await p.click('[data-a=jeszcze]'); await p.waitForTimeout(3000); await p.keyboard.press('Enter'); await p.getByText('Słowa ustawione').waitFor(); assert.ok(Math.abs((await saved(p))[0][0] - at) > 0.2); step('Enter ustawia najbliższą linijkę');
}
try {
  await Promise.all([duo(), solo(), plik(), early()]);
  assert.deepEqual(errors, []);
} catch (e) { failure = e; }
await finish(failure);
