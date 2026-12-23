// Dziecko niespodzianka wskazuje całą bandę i wioska od razu wygrywa: TV, 3 telefony i 7 wirtualnych sąsiadów.
import path from 'node:path';
import assert from 'node:assert/strict';
import { BASE, OUT, errors, page, step, finish } from './zaplecze.mjs';

const BAND = ['Bot Zenek', 'Bot Bronka', 'Bot Gienek'];
const CARDS = ['dziecko', 'soltys', 'gospodarz', 'czort', 'kochanka', 'kretacz', 'jasnowidzka', 'sklepowa', 'grabarz', 'spioch'];
try {
  const tv = await page({ viewport: { width: 1600, height: 900 } });
  const shot = (n, p = tv) => p.screenshot({ path: path.join(OUT, n + '.png') });
  const phase = (x) => tv.waitForFunction((v) => document.body.dataset.phase === v, x);
  await tv.goto(BASE);
  await tv.evaluate((c) => localStorage.setItem('wioska.test.cards', JSON.stringify(c)), CARDS); // karty w kolejności graczy
  await tv.fill('#pin', '7309'); await tv.keyboard.press('Enter');
  await tv.click('#open'); await tv.locator('.qr').waitFor();
  const url = await tv.evaluate(() => new URL('gracz/#' + JSON.parse(localStorage.getItem('wioska.tv.v1')).code, location.href).href);
  const phones = [];
  for (const n of ['Halina', 'Kuba', 'Zenon']) {
    const p = await page({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); phones.push(p);
    await p.goto(url); await p.fill('#name', n); await p.click('#join button'); await p.getByText('Mieszkasz w wiosce').waitFor();
  }
  await tv.click('#next'); await tv.locator('#go').waitFor(); await tv.click('#go');
  await tv.click('#next'); await phase('night');
  await tv.click('#next'); await phase('dawn'); await tv.waitForTimeout(500); await tv.click('#next'); await phase('day');

  await phones[1].click('#hunt-open'); await phones[1].getByText('Teraz nic tu nie zrobisz').waitFor();
  const child = phones[0];
  await child.click('#hunt-open');
  await child.getByText('Wybrano 0 z 3').waitFor();
  for (const n of BAND) await child.locator('[data-accuse]', { hasText: n }).click();
  await child.locator('#hunt-body').evaluate((x) => { x.scrollTop = 0; });
  await shot('40-telefon-dziecko', child);
  await child.locator('[data-call]').click();
  await phase('dusk'); await tv.getByText('Cała banda wskazana!').waitFor();
  await tv.locator('#panel').getByText(BAND.join(', ')).waitFor(); await shot('41-cala-banda');
  await phase('end'); await tv.getByText('Wioska wygrywa').waitFor();
  await tv.locator('.cast').getByText('Dziecko niespodzianka').waitFor(); await shot('42-koniec');
  assert.deepEqual(errors, []);
  step('Dziecko niespodzianka wskazuje całą bandę, wioska wygrywa');
  await finish();
} catch (e) {
  await finish(e);
}
