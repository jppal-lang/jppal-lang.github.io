// Zegarmistrz zabiera noc, potem Dziecko niespodzianka wskazuje całą bandę i wioska od razu wygrywa: TV, 3 telefony i 7 wirtualnych sąsiadów.
import path from 'node:path';
import assert from 'node:assert/strict';
import { BASE, OUT, errors, page, step, finish } from './zaplecze.mjs';

const BAND = ['Bot Zenek', 'Bot Bronka', 'Bot Gienek'];
const CARDS = ['dziecko', 'zegarmistrz', 'gospodarz', 'czort', 'kochanka', 'kretacz', 'jasnowidzka', 'sklepowa', 'grabarz', 'spioch'];
try {
  const tv = await page({ viewport: { width: 1600, height: 900 } });
  const shot = (n, p = tv) => p.screenshot({ path: path.join(OUT, n + '.png') });
  const phase = (x) => tv.waitForFunction((v) => document.body.dataset.phase === v, x);
  await tv.goto(BASE);
  await tv.evaluate((c) => localStorage.setItem('wioska.test.cards', JSON.stringify(c)), CARDS); // karty w kolejności graczy
  await tv.fill('#pin', '7309'); await tv.keyboard.press('Enter');
  await tv.evaluate(async () => Object.assign((await import(new URL('js/engine.js', location.href).href)).SEER, { chance: 1, idle: 1, fool: 0 })); // jasnowidz przyjdzie na pewno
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

  await phones[2].click('#powers-open'); await phones[2].getByText('Teraz nie masz tu mocy').waitFor();
  await phones[1].click('#powers-open'); await shot('43-telefon-zegar', phones[1]); await phones[1].locator('[data-clock]').click();
  await phones[1].click('#powers-open'); await phones[1].getByText('Sprężyna cofnięta').waitFor();
  await tv.click('#next'); await phase('vote'); await tv.click('#next'); await phase('sentence'); await tv.click('#next');
  await phase('dawn'); await tv.getByText('Nocy nie było').waitFor(); await tv.getByText('Ktoś ukradł wam całą noc').waitFor(); await shot('44-nocy-nie-bylo');
  await tv.click('#next'); await phase('day'); await tv.getByText('Narada, dzień 2').waitFor();
  step('Zegarmistrz zabiera noc');
  await tv.getByText('Drogą od lasu przyszedł Wędrowny jasnowidz').waitFor(); await tv.waitForTimeout(500); await shot('45-jasnowidz');
  await phones[2].getByText('Wędrowny jasnowidz: Wciąż jest wśród was').waitFor({ timeout: 20000 }); await shot('46-telefon-jasnowidz', phones[2]);
  await tv.getByText('Wędrowny jasnowidz: Wciąż jest wśród was').waitFor({ timeout: 40000 }); await shot('47-jasnowidz-narada');
  step('Wędrowny jasnowidz mówi, jakie karty wciąż są w grze');
  const child = phones[0];
  await child.click('#powers-open');
  await child.getByText('Wybrano 0 z 3').waitFor();
  for (const n of BAND) await child.locator('[data-accuse]', { hasText: n }).click();
  await child.locator('#powers-body').evaluate((x) => { x.scrollTop = 0; });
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
