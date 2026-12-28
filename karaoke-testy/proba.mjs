// Próbka w przeglądarce: ścieżka, dwa mikrofony, jeden mikrofon po kolei, zablokowany film.
import path from 'node:path'; import fs from 'node:fs'; import assert from 'node:assert/strict';
import { BASE as W, errors, page, step, finish } from '../wioska-testy/zaplecze.mjs';
import { fake } from './atrapa.mjs';
const URL_ = W.replace('/wioska/', '/karaoke/proba/'); const OUT = path.join(import.meta.dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
let failure = null;
const enter = async (opts) => { const p = await page({ viewport: { width: 1600, height: 900 } }); await fake(p, opts); await p.goto(URL_); await p.fill('#pin', '7309'); await p.keyboard.press('Enter'); await p.locator('.gate').waitFor({ state: 'detached' }); await p.click('#mik'); await p.click('#muz'); await p.locator('#k-muz.jest').waitFor(); return p; };
const pts = (p) => p.locator('.szpula output').allInnerTexts().then((x) => x.map(Number));
async function duo() {
  const p = await enter({ dead: ['klg8BszNwtA'] });
  await p.getByText('Słyszę dwa osobne mikrofony').waitFor(); await p.screenshot({ path: OUT + '/proba-1.png' });
  await p.click('#graj'); await p.getByText('YouTube nie pozwala').waitFor(); await p.locator('#dalej:enabled').waitFor(); step('zablokowany film zamieniony na następny');
  await p.click('#dalej'); await p.waitForTimeout(7000); await p.screenshot({ path: OUT + '/proba-2.png' });
  await p.getByText('Czyściej śpiewa Osoba 1').waitFor(); let [a, b] = await pts(p); console.log(a, b); assert.ok(a > b + 15); step('dwa mikrofony: czystszy głos wygrywa');
  await p.click('#dalej'); await p.waitForTimeout(6000); await p.screenshot({ path: OUT + '/proba-3.png' }); await p.getByText('Czyściej śpiewa Osoba 1').waitFor(); step('drugie odtworzenie ze ścieżką');
  await p.click('#wzor'); await p.getByText('Zapisane.').waitFor(); await p.click('#dalej'); await p.waitForTimeout(6000); await p.screenshot({ path: OUT + '/proba-4.png' }); await p.getByText('Czyściej śpiewa Osoba 1').waitFor();
  [a, b] = await pts(p); console.log(a, b); assert.ok(a > 80 && b < 50); await p.screenshot({ path: OUT + '/proba-5.png' }); step('ścieżka nagrana głosem');
}
async function solo() {
  const q = await enter({ voices: ['dobrze', null], length: 9 }); await q.click('#graj'); await q.locator('#dalej:enabled').waitFor(); assert.match(await q.locator('#stan').innerText(), /Jeden mikrofon/);
  await q.click('#dalej'); await q.getByText('Teraz kolej na drugą osobę').waitFor(); await q.click('#dalej'); await q.getByText(/Remis|Czyściej/).waitFor(); console.log(await pts(q)); step('jeden mikrofon: po kolei');
}
try {
  await Promise.all([duo(), solo()]);
  assert.deepEqual(errors, []);
} catch (e) { failure = e; }
await finish(failure);
