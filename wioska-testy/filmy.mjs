// Strona startowa: zwiastun i samouczek otwierają się na cały ekran i same zamykają.
import path from 'node:path';
import assert from 'node:assert/strict';
import { BASE, OUT, errors, page, step, finish } from './zaplecze.mjs';

try {
  for (const [name, viewport] of [['tv', { width: 1600, height: 900 }], ['laptop', { width: 1366, height: 768 }], ['telefon', { width: 390, height: 844 }], ['maly', { width: 360, height: 640 }], ['poziom', { width: 844, height: 390 }]]) {
    const p = await page({ viewport });
    await p.goto(BASE); await p.fill('#pin', '7309'); await p.keyboard.press('Enter'); await p.waitForTimeout(2200);
    await p.screenshot({ path: path.join(OUT, `60-start-${name}.png`) });
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'bez przewijania w bok');
    for (const film of name === 'tv' ? ['zwiastun', 'samouczek'] : ['zwiastun']) {
      await p.click(`[data-film=${film}]`);
      await p.waitForFunction(() => document.querySelector('.cinema video')?.currentTime > 1);
      await p.screenshot({ path: path.join(OUT, `61-${film}-${name}.png`) });
      await p.getByText('Zamknij').click();
      await p.locator('.cinema').waitFor({ state: 'detached', timeout: 2000 });
    }
    if (name === 'tv') {
      await p.click('[data-film=zwiastun]');
      await p.waitForFunction(() => document.querySelector('.cinema video')?.duration > 100);
      await p.evaluate(() => { const v = document.querySelector('.cinema video'); v.currentTime = v.duration - 1; });
      await p.locator('.cinema').waitFor({ state: 'detached' });
      await p.click('#open'); await p.locator('.qr').waitFor();
    }
    await p.close();
  }
  step('filmy na stronie startowej grają, zamykają się i nie przeszkadzają w grze');
  const g = await page({ viewport: { width: 390, height: 844 } });
  await g.goto(BASE + '#postacie'); await g.fill('#pin', '7309'); await g.keyboard.press('Enter');
  await g.getByText('Klucznik').first().waitFor();
  await g.waitForTimeout(1200);
  await g.screenshot({ path: path.join(OUT, '62-link-do-postaci.png') });
  step('link /wioska/#postacie otwiera galerię postaci');
  assert.deepEqual(errors, []);
  await finish();
} catch (e) { await finish(e); }
