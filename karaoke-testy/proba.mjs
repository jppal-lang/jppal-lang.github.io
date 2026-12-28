// Próbka w przeglądarce: ścieżka, dwa mikrofony, jeden mikrofon po kolei, zablokowany film.
import path from 'node:path'; import fs from 'node:fs'; import assert from 'node:assert/strict';
import { BASE as W, errors, page, step, finish } from '../wioska-testy/zaplecze.mjs';
import { fake, ULTRA } from './atrapa.mjs';
const URL_ = W.replace('/wioska/', '/karaoke/proba/'); const OUT = path.join(import.meta.dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
let failure = null;
const enter = async (names, opts) => {
  const p = await page({ viewport: { width: 1600, height: 900 } }); await fake(p, opts); await p.goto(URL_);
  await p.fill('#pin', '7309'); await p.keyboard.press('Enter'); await p.locator('.gate').waitFor({ state: 'detached' });
  await p.fill('#imie0', names[0]); await p.fill('#imie1', names[1]); await p.click('#mik'); await p.click('#muz'); await p.locator('#k-muz.jest').waitFor(); return p;
};
const pts = (p) => p.locator('.slupki output').allInnerTexts().then((x) => x.map(Number));
const wins = (p, n) => p.locator('#oglosz h1', { hasText: n }).waitFor();
async function duo() {
  const p = await enter(['Halina', 'Zenon'], { dead: ['zXIQpALsqYY'] });
  await p.getByText('Słyszę dwa osobne mikrofony').waitFor(); await p.waitForTimeout(300); await p.screenshot({ path: OUT + '/proba-1.png' });
  await p.getByText('Słowa znalezione').waitFor(); await p.click('#graj'); await p.getByText('Cicho przez trzy').waitFor(); await p.getByText('YouTube nie pozwala').waitFor(); await p.locator('#dalej:enabled').waitFor(); step('zablokowany film zamieniony na następny');
  await p.click('#dalej'); await p.waitForTimeout(3000); await p.screenshot({ path: OUT + '/proba-2.png' });
  await p.getByText(/ułożyłem \d+ nut/).waitFor(); console.log(await p.locator('#stan').innerText()); step('nuty ułożone z przesłuchania');
  const saved = await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('karaoke.sciezki.v1')))[0].nuty);
  const drift = saved.filter((n) => n[0] > 2).map((n) => { const x = n[0] % 0.5; return x > 0.25 ? x - 0.5 : x; }).sort((a, b) => a - b); console.log('odchyłka nut od melodii (mediana, najgorsza):', drift[drift.length >> 1].toFixed(3), Math.max(...drift.map(Math.abs)).toFixed(3)); assert.ok(Math.abs(drift[drift.length >> 1]) < 0.08);
  await p.click('#dalej'); await p.waitForTimeout(1000); await p.screenshot({ path: OUT + '/proba-3.png' });
  await p.waitForTimeout(9500); assert.equal(await p.locator('#slowa .teraz').innerText(), 'Świeci słońce nad łodzią '); await p.screenshot({ path: OUT + '/proba-4.png' }); await wins(p, 'Halina'); await p.waitForTimeout(700); await p.screenshot({ path: OUT + '/proba-5.png' });
  let [a, b] = await pts(p); console.log(a, b); assert.ok(a > b + 15); step('dwa mikrofony: czystszy głos wygrywa');
  await p.getByRole('button', { name: 'Zrób z tego śpiewu nuty' }).click(); await p.getByText('Nuty śpiewa teraz Halina').waitFor(); await p.click('[data-a=jeszcze]');
  await p.locator('#oglosz').waitFor({ state: 'hidden' }); await p.waitForTimeout(8000); assert.match(await p.locator('#g0 .okrzyk').innerText(), /Seria|!/); await wins(p, 'Halina');
  [a, b] = await pts(p); console.log(a, b); assert.ok(a > 80 && b < 50); step('rewanż z nutami nagranymi głosem');
}
async function solo() {
  const q = await enter(['Grażyna', 'Tomek'], { voices: ['dobrze', null], length: 9 }); await q.click('#graj'); await q.locator('#dalej:enabled').waitFor();
  console.log(await q.locator('#stan').innerText()); assert.match(await q.locator('#stan').innerText(), /Dźwięk wyrównany \(opóźnienie (1[89]\d|[23]\d\d) ms/); await q.click('#odrazu'); await q.getByRole('button', { name: 'Teraz Tomek' }).waitFor(); await q.screenshot({ path: OUT + '/proba-6.png' }); await q.click('[data-a=dalej]'); await q.locator('[data-a=jeszcze]').waitFor(); console.log(await pts(q)); step('jeden mikrofon: po kolei, bez przygotowania');
}
async function plik() { // dokładne nuty z pliku same trafiają na miejsce w filmie, Enter ustawia je ręcznie
  const p = await enter(['Halina', 'Kuba'], { length: 14, lyrics: false }); await p.getByText('Nie znalazłem słów').waitFor(); await p.getByText('Słyszę dwa osobne').waitFor();
  await p.setInputFiles('#plik', { name: 'zle.txt', mimeType: 'text/plain', buffer: Buffer.from('nic') }); await p.getByText('To nie jest plik').waitFor();
  await p.setInputFiles('#plik', { name: 'test.txt', mimeType: 'text/plain', buffer: Buffer.from(ULTRA) }); await p.getByText('Mam dokładne nuty').waitFor(); await p.screenshot({ path: OUT + '/proba-7.png' });
  const first = () => p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('karaoke.sciezki.v1')))[0].nuty[0][0]);
  await p.click('#graj'); await p.locator('#dalej:enabled').waitFor(); await p.click('#dalej'); await p.getByText('Gotowe, nuty i słowa').or(p.getByText('Nie jestem pewien')).waitFor(); console.log(await p.locator('#stan').innerText());
  const at = await first(); console.log('pierwsza nuta z pliku (powinna być w całości cykli po 4 s):', at); assert.ok(Math.abs(at - 4 * Math.round(at / 4)) < 0.1);
  await p.click('#dalej'); await p.waitForTimeout(8000); await p.screenshot({ path: OUT + '/proba-8.png' });
  await p.keyboard.press('ArrowRight'); await p.getByText('później o 50 ms').waitFor(); assert.ok(Math.abs(await first() - at - 0.05) < 0.002); await p.keyboard.press('ArrowLeft');
  await p.locator('.slupki').waitFor(); await p.locator('[data-a=jeszcze]').waitFor(); const [a, b] = await pts(p); console.log(a, b); assert.ok(a > 85 && b < 50); step('plik UltraStar: miejsce, sylaby, punkty');
  await p.click('[data-a=jeszcze]'); await p.waitForTimeout(5500); await p.keyboard.press('Enter'); await p.getByText('Słowa ustawione').waitFor(); assert.ok(await first() > 1); step('Enter ustawia początek śpiewu');
}
try {
  await Promise.all([duo(), solo(), plik()]);
  assert.deepEqual(errors, []);
} catch (e) { failure = e; }
await finish(failure);
