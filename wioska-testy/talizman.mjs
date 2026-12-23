// Czort atakuje Wiedźmaka: rano nikt nie odpada, a znak talizmanu widać tylko na karcie Wiedźmaka. TV, 3 telefony i 2 wirtualnych sąsiadów.
import path from 'node:path';
import assert from 'node:assert/strict';
import { BASE, OUT, errors, page, step, finish } from './zaplecze.mjs';

try {
  const tv = await page({ viewport: { width: 1600, height: 900 } });
  const phase = (x) => tv.waitForFunction((v) => document.body.dataset.phase === v, x);
  const next = () => tv.click('#next');
  await tv.goto(BASE);
  await tv.evaluate(() => localStorage.setItem('wioska.test.cards', JSON.stringify(['czort', 'wiedzmak', 'jasnowidzka', 'gospodarz', 'sasiadka'])));
  await tv.fill('#pin', '7309'); await tv.keyboard.press('Enter');
  await tv.click('#open'); await tv.locator('.qr').waitFor();
  const url = await tv.evaluate(() => new URL('gracz/#' + JSON.parse(localStorage.getItem('wioska.tv.v1')).code, location.href).href);
  const phones = [];
  for (const n of ['Halina', 'Kuba', 'Zenon']) {
    const p = await page({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); phones.push(p);
    await p.addInitScript(() => { window.buzz = []; navigator.vibrate = (x) => { window.buzz.push(x); return true; }; });
    await p.goto(url); await p.fill('#name', n); await p.click('#join button'); await p.getByText('Mieszkasz w wiosce').waitFor();
  }
  const [czort, hunter, seer] = phones;
  for (let i = 0; i < 5; i++) await tv.click('#less');
  await tv.getByText('Gramy na 5 osób').waitFor();
  await next(); await tv.locator('#go').waitFor(); await tv.click('#go'); await next(); await phase('night');
  await next(); await phase('dawn'); await tv.waitForTimeout(500); await next(); await phase('day');
  await next(); await phase('vote'); await next(); await phase('sentence'); await next(); await phase('night');
  await czort.locator('#actions .btn', { hasText: 'Kuba' }).click(); await czort.getByText('Zapisane').waitFor();
  for (const p of phones) await p.evaluate(() => { window.buzz = []; });
  await next(); await phase('dawn'); await tv.getByText('Wszystkie okna świecą').waitFor();
  await hunter.getByText('Świta').waitFor(); await seer.getByText('Świta').waitFor(); await czort.getByText('Świta').waitFor();
  assert.deepEqual(await Promise.all(phones.map((p) => p.evaluate(() => window.buzz.length))), [1, 1, 1], 'wszystkie telefony drżą tak samo');
  await hunter.locator('#front .talisman').waitFor({ state: 'attached' });
  for (const p of [czort, seer]) assert.equal(await p.locator('.talisman').count(), 0);
  await hunter.locator('#card').hover(); await hunter.mouse.down();
  await hunter.getByText('Talizman na twojej szyi zadrżał').waitFor();
  await hunter.screenshot({ path: path.join(OUT, '45-talizman.png') });
  await hunter.mouse.up();
  step('talizman Wiedźmaka drży tylko na jego karcie');
  await next(); await phase('day');
  for (const p of [czort, seer]) { await p.click('#powers-open'); await p.locator('[data-aim]', { hasText: 'Kuba' }).click(); await p.locator('[data-slip]').click(); }
  await phase('dusk'); await tv.getByText('Na dzwonnicę: Kuba').waitFor(); await tv.getByText('Tego wam nie powiem').waitFor();
  await tv.screenshot({ path: path.join(OUT, '46-wydalo-sie.png') });
  await hunter.getByText('Odchodzisz na dzwonnicę').waitFor();
  assert.deepEqual(errors, []);
  step('kto mówi, że jest Wiedźmakiem, idzie na dzwonnicę');
  await finish();
} catch (e) {
  await finish(e);
}
