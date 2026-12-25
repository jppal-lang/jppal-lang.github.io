// Pisanie z botami: pytanie z telefonu, odpowiedź na telewizorze i telefonach, limit, wersja bez AI. Tylko atrapa AI.
import path from 'node:path';
import assert from 'node:assert/strict';
import { BASE, OUT, aiCalls, errors, page, step, finish } from './zaplecze.mjs';

try {
  const tv = await page({ viewport: { width: 1600, height: 900 } });
  const shot = (n, p = tv) => p.screenshot({ path: path.join(OUT, n + '.png') });
  const phase = (x) => tv.waitForFunction((v) => document.body.dataset.phase === v, x);
  await tv.goto(BASE); await tv.fill('#pin', '7309'); await tv.keyboard.press('Enter');
  await tv.locator('.gate').waitFor({ state: 'detached' });
  await tv.evaluate(() => localStorage.setItem('wioska.test.cards', JSON.stringify(['gospodarz', 'soltys', 'sasiadka', 'czort', 'kochanka', 'jasnowidzka', 'spioch', 'sklepowa', 'kowal', 'poslaniec'])));
  await tv.click('#open'); await tv.locator('.qr').waitFor();
  const url = await tv.evaluate(() => new URL('gracz/#' + JSON.parse(localStorage.getItem('wioska.tv.v2')).code, location.href).href);
  const phones = [];
  for (const n of ['Halina', 'Tomek', 'Ela']) {
    const p = await page({ viewport: { width: 390, height: 844 } }); phones.push(p);
    await p.goto(url); await p.fill('#name', n); await p.click('#join button'); await p.getByText('Mieszkasz w wiosce').waitFor();
  }
  await tv.click('#next'); await phase('roles'); await tv.click('#go');
  const [a, b] = phones;
  assert.equal(await a.locator('#bots-open').isVisible(), false, 'pisać można tylko na naradzie');
  await tv.click('#next'); await phase('night'); await tv.click('#next'); await phase('dawn'); await tv.waitForTimeout(500); await tv.click('#next'); await phase('day');

  const calls = () => aiCalls.filter((x) => x.data?.situation?.includes('Gracze piszą')).length;
  await a.click('#bots-open');
  await a.locator('#bots-pick .btn').first().click(); // Zenek ma kartę Czorta
  await a.fill('#saying', 'Zenek, przyznaj się <b>zaraz</b>!'); await a.keyboard.press('Enter');
  await a.locator('#bots-log .them').getByText('Atrapa opowieści').waitFor();
  await tv.locator('.said .reply').getByText('Atrapa opowieści').waitFor();
  assert.equal(calls(), 1);
  assert.ok(!/Czort\.|Kochank/.test(aiCalls.find((x) => x.data?.situation?.includes('Gracze piszą')).data.situation), 'AI nie dostaje prawdziwej karty Czorta');
  await b.click('#bots-open'); await b.locator('#bots-log').getByText('Halina ▸ Bot Zenek').waitFor();
  await shot('70-telewizor-rozmowa'); await shot('71-telefon-rozmowa', a);
  step('pytanie z telefonu, odpowiedź na telewizorze i u wszystkich');

  await tv.click('#voice'); // głos urządzenia: bez AI zostają gotowe zdania
  for (const q of ['Kogo podejrzewasz?', 'Co wiesz z tej nocy?', 'Co myślisz o Tomku?']) {
    const n = await a.locator('#bots-log .them').count();
    await a.fill('#saying', q); await a.keyboard.press('Enter');
    await a.waitForFunction((x) => document.querySelectorAll('#bots-log .them').length > x && !document.getElementById('bots-log').textContent.includes('Zastanawia'), n);
  }
  assert.equal(calls(), 1, 'bez AI nie ma zapytań');
  await a.getByText('Na dziś koniec pytań').waitFor();
  assert.equal(await a.locator('#say .main').isDisabled(), true);
  await shot('72-telefon-limit', a); await shot('73-telewizor-bez-ai');
  step('gotowe odpowiedzi bez AI i dzienny limit');

  await tv.click('#next'); await phase('vote');
  await a.locator('#bots').waitFor({ state: 'hidden' });
  assert.deepEqual(errors, []);
  step('głosowanie zamyka rozmowę, bez błędów w konsoli');
  await finish();
} catch (e) { await finish(e); }
