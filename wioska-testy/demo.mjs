// Demo: same boty, bez telefonów i bez zapisu. Kończy się samo po jednej grze, a przycisk zatrzymuje je od razu.
import path from 'node:path';
import assert from 'node:assert/strict';
import { BASE, OUT, aiCalls, wire, errors, page, step, finish } from './zaplecze.mjs';

try {
  const tv = await page({ viewport: { width: 1600, height: 900 } });
  const shot = (n) => tv.screenshot({ path: path.join(OUT, n + '.png') });
  const phase = (x) => tv.waitForFunction((v) => document.body.dataset.phase === v, x);
  await tv.goto(BASE);
  await tv.fill('#pin', '7309'); await tv.keyboard.press('Enter');
  await tv.click('#demo'); await tv.getByText('Dziesięć botów').waitFor(); await shot('50-demo-wybor');
  await tv.locator('[data-demo=device]').click();
  await tv.getByText('Demo: grają same boty').waitFor();
  await tv.click('#next'); await tv.click('#next'); await phase('night');
  await tv.locator('.secrets li').nth(5).waitFor(); await shot('51-demo-noc');
  await tv.click('#peek'); assert.equal(await tv.locator('.secrets, .secret').count(), 0); await tv.click('#peek');
  await phase('dawn'); await tv.waitForTimeout(6500); await shot('52-demo-swit');
  await phase('day'); await tv.waitForTimeout(18000); await shot('53-demo-narada');
  step('boty same grają noc i naradę, karty można zakryć');
  for (let i = 0; i < 80 && await tv.evaluate(() => document.body.dataset.phase) !== 'end'; i++) {
    if (await tv.evaluate(() => document.body.dataset.phase) === 'vote' && i < 6) { await phase('sentence'); await tv.waitForTimeout(1000); await shot('54-demo-wyrok'); }
    if (await tv.evaluate(() => document.body.dataset.phase) === 'night') await tv.waitForTimeout(11000);
    if (await tv.evaluate(() => document.body.dataset.phase) !== 'end') await tv.click('#next').catch(() => {});
    await tv.waitForTimeout(300);
  }
  await phase('end'); await tv.locator('#ending').waitFor(); await tv.waitForTimeout(6000); await shot('55-demo-koniec');
  assert.equal(await tv.evaluate(() => localStorage.getItem('wioska.tv.v2')), null, 'demo niczego nie zapisuje');
  await tv.getByText('Zamknij demo').click(); await tv.locator('#title').waitFor();
  step('koniec demo wraca na stronę startową');
  assert.equal(aiCalls.length, 0, 'głos urządzenia nie pyta AI');
  await tv.click('#demo'); await tv.locator('[data-demo=ai]').click(); await tv.getByText('Demo: grają same boty').waitFor();
  await tv.waitForTimeout(3000); assert.ok(aiCalls.length > 0, 'głos AI (tu atrapa)');
  await tv.click('#stop'); await tv.locator('#title').waitFor();
  const calls = aiCalls.length; await tv.waitForTimeout(4000);
  assert.equal(aiCalls.length, calls, 'po zatrzymaniu nic nie zużywa kredytów');
  assert.equal(await tv.locator('#resume').isVisible(), false); assert.equal(wire.length, 0, 'demo nie wychodzi do sieci');
  step('„Zakończ demo” zatrzymuje od razu: bez dalszych zapytań do AI i bez sieci');
  assert.deepEqual(errors, []);
  await finish();
} catch (e) { await finish(e); }
