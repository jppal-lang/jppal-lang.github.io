// Próbka w przeglądarce: ścieżka, dwa mikrofony, jeden mikrofon po kolei, zablokowany film.
import path from 'node:path'; import fs from 'node:fs'; import assert from 'node:assert/strict';
import { BASE as W, errors, page, step, finish } from '../wioska-testy/zaplecze.mjs';
import { fake } from './atrapa.mjs';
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
  const p = await enter(['Halina', 'Zenon'], { dead: ['klg8BszNwtA'] });
  await p.getByText('Słyszę dwa osobne mikrofony').waitFor(); await p.waitForTimeout(300); await p.screenshot({ path: OUT + '/proba-1.png' });
  await p.click('#graj'); await p.getByText('YouTube nie pozwala').waitFor(); await p.locator('#dalej:enabled').waitFor(); step('zablokowany film zamieniony na następny');
  await p.click('#dalej'); await p.waitForTimeout(3000); await p.screenshot({ path: OUT + '/proba-2.png' });
  await p.getByText(/ułożyłem \d+ nut/).waitFor(); console.log(await p.locator('#stan').innerText()); step('nuty ułożone w dwukrotnym tempie');
  await p.click('#dalej'); await p.waitForTimeout(1000); await p.screenshot({ path: OUT + '/proba-3.png' });
  await p.waitForTimeout(9500); await p.screenshot({ path: OUT + '/proba-4.png' }); await wins(p, 'Halina'); await p.waitForTimeout(700); await p.screenshot({ path: OUT + '/proba-5.png' });
  let [a, b] = await pts(p); console.log(a, b); assert.ok(a > b + 15); step('dwa mikrofony: czystszy głos wygrywa');
  await p.getByRole('button', { name: 'Zrób z tego śpiewu nuty' }).click(); await p.getByText('Nuty śpiewa teraz Halina').waitFor(); await p.click('[data-a=jeszcze]');
  await p.locator('#oglosz').waitFor({ state: 'hidden' }); await p.waitForTimeout(8000); assert.match(await p.locator('#g0 .okrzyk').innerText(), /Seria|!/); await wins(p, 'Halina');
  [a, b] = await pts(p); console.log(a, b); assert.ok(a > 80 && b < 50); step('rewanż z nutami nagranymi głosem');
}
async function solo() {
  const q = await enter(['Grażyna', 'Tomek'], { voices: ['dobrze', null], length: 9 }); await q.click('#graj'); await q.locator('#dalej:enabled').waitFor();
  await q.click('#odrazu'); await q.getByRole('button', { name: 'Teraz Tomek' }).waitFor(); await q.screenshot({ path: OUT + '/proba-6.png' }); await q.click('[data-a=dalej]'); await q.locator('[data-a=jeszcze]').waitFor(); console.log(await pts(q)); step('jeden mikrofon: po kolei, bez przygotowania');
}
try {
  await Promise.all([duo(), solo()]);
  assert.deepEqual(errors, []);
} catch (e) { failure = e; }
await finish(failure);
