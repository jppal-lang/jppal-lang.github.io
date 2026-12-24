// Gra bez telewizora: jeden telefon jest Guślarzem, jego właściciel gra na nim razem z 3 osobami i botami.
import path from 'node:path';
import assert from 'node:assert/strict';
import { BASE, OUT, errors, page, step, finish } from './zaplecze.mjs';

const MOBILE = { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
try {
  const host = await page(MOBILE);
  const shot = (n, p = host) => p.screenshot({ path: path.join(OUT, n + '.png') });
  const phase = (x) => host.waitForFunction((v) => document.body.dataset.phase === v, x);
  const fits = async (p) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'strona szersza niż ekran');
  await host.goto(BASE);
  await host.fill('#pin', '7309'); await host.keyboard.press('Enter');
  await host.locator('.gate').waitFor({ state: 'detached' });
  await fits(host); await shot('20-start');
  // stały skład: Klucznik (trzy domy) i Dziewica (koniec dnia bez wyroku) wydłużały losowe gry
  await host.evaluate(() => localStorage.setItem('wioska.test.cards', JSON.stringify(['klucznik', 'jasnowidzka', 'strazak', 'soltys', 'czort', 'kochanka', 'sasiadka', 'sklepowa', 'wiedzma', 'gospodarz'])));
  await host.click('#open'); await host.locator('.qr').waitFor();
  const url = await host.evaluate(() => new URL('gracz/#' + JSON.parse(localStorage.getItem('wioska.tv.v2')).code, location.href).href);

  await host.click('#mine');
  const mine = host.frameLocator('#private iframe');
  await mine.locator('#name').fill('Jan'); await mine.locator('#join button').click();
  await mine.getByText('Mieszkasz w wiosce').waitFor();
  await host.click('#table');
  const phones = [];
  for (const n of ['Halina', 'Kuba', 'Zenon']) {
    const p = await page(MOBILE); phones.push(p);
    await p.goto(url); await p.fill('#name', n); await p.click('#join button'); await p.getByText('Mieszkasz w wiosce').waitFor();
  }
  await host.getByText('Graczy: 4, wirtualnych: 6').waitFor();
  await host.click('#options');
  await host.locator('[data-help=events]').click(); await host.getByText('Czarnonoc zabiera').waitFor(); await host.getByText('Rozumiem').click();
  await host.locator('[data-pick="events:false"]').click(); await host.getByText('wydarzenia wyłączone').waitFor(); await host.locator('[data-pick="events:true"]').click(); await host.getByText('wydarzenia włączone').waitFor(); await host.getByText('Gotowe').click();
  await fits(host); await shot('21-poczekalnia');
  step('telefon jako Guślarz, właściciel gra na tym samym telefonie');

  await host.click('#next'); await phase('roles');
  await host.click('#next'); await host.locator('#go').waitFor(); await fits(host); await shot('21-wybor');
  await host.reload(); await host.click('#resume'); await host.locator('#go').click(); // przerwany wstęp wraca do wyboru i wznawia grę
  assert.equal(await host.locator('#private').isVisible(), false, 'nowa faza chowa prywatny widok');
  assert.ok(!/Jasnowidzka|Gospodarz|Kochanka|Strażak/.test(await host.locator('#stage').innerText()));
  assert.equal(await phones[0].locator('#plot-open').isVisible(), false, 'przy 10 osobach nie ma masek ani Tajnej narady');
  assert.ok(!(await phones[0].locator('#actions').innerText()).includes('narad') && !(await phones[0].locator('#tale').innerText()).includes('narad'));
  await host.click('#mine'); await mine.locator('#actions [data-a=ready]').click();
  for (const p of phones) await p.locator('#actions [data-a=ready]').click();
  await phase('night');
  await host.waitForFunction(() => document.getElementById('private').hidden);
  await phones[0].locator('#tale').getByText('Noc nad wioską').waitFor();
  await shot('22-noc');
  await host.click('#mine'); for (let i = 0; i < 3 && !await mine.getByText('Zapisane').isVisible(); i++) { await mine.locator('.picks .btn').nth(i).click(); await host.waitForTimeout(400); } await mine.getByText('Zapisane').waitFor(); // Klucznik wskazuje trzy domy
  await shot('23-moj-wybor'); await host.click('#table');
  for (const p of phones) await p.locator('.picks .btn').first().click();
  step('komunikaty Guślarza na telefonach, wybór właściciela w ukryciu');
  await phase('dawn'); await host.waitForTimeout(500); await host.click('#next');
  await phase('day'); await host.locator('.said li').first().waitFor(); await fits(host); await shot('24-narada');
  await phones[0].locator('#tale').getByText('Bot').first().waitFor(); await shot('24-telefon-narada', phones[0]);

  // blokada telefonu Guślarza: gra staje i sama wraca
  const visible = (v) => host.evaluate((x) => { Object.defineProperty(document, 'visibilityState', { value: x, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, v);
  await visible('hidden'); await phones[0].getByText('pauza').waitFor();
  await host.waitForTimeout(5500);
  await visible('visible'); await phones[0].locator('#where').filter({ hasNotText: 'pauza' }).waitFor({ state: 'attached' });
  await host.locator('#offline').waitFor({ state: 'hidden' });
  step('zablokowany telefon zatrzymuje grę, odblokowany ją wznawia');

  await host.reload(); await host.click('#resume'); await host.getByText('Gra odtworzona').waitFor(); await host.click('#pause');
  await host.click('#mine'); await mine.getByText('Narada').first().waitFor(); await host.click('#table');
  await host.click('#next'); await phase('vote');
  await host.click('#mine'); await mine.locator('.picks .btn').first().click(); await host.click('#table');
  for (const p of phones) await p.locator('.picks .btn').first().click();
  await phase('sentence'); await fits(host); await shot('25-wyrok');
  step('odświeżona strona wraca do tej samej gry');

  await host.setViewportSize({ width: 780, height: 390 }); await fits(host); await shot('26-poziomo');
  assert.deepEqual(errors, []);
  step('układ poziomy, bez błędów w konsoli');
  await finish();
} catch (e) {
  await finish(e);
}
