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
  const entries = tv.locator('#entries li:not(.when)');
  await entries.nth(4).waitFor(); await tv.click('#pause'); await tv.getByText('Wznów').waitFor();
  const frozen = () => tv.evaluate(() => [document.querySelector('#timer').textContent, document.querySelector('#entries').textContent, document.querySelector('#panel').textContent].join('|'));
  await tv.waitForTimeout(800); const before = await frozen(); await shot('56-demo-pauza');
  await tv.waitForTimeout(15000); assert.equal(await frozen(), before, 'w czasie pauzy nic się nie rusza');
  await tv.click('#pause'); await entries.nth(8).waitFor(); await shot('51-demo-noc');
  step('pauza zatrzymuje boty i zegar, a gra rusza z tego samego miejsca');
  await tv.click('#peek'); assert.equal(await tv.locator('.secret').count(), 0); await tv.click('#peek');
  await tv.click('#diary'); assert.equal(await tv.locator('#journal').isVisible(), false); await tv.click('#diary');
  await tv.click('#next'); await phase('dawn'); await tv.waitForTimeout(6500); await shot('52-demo-swit');
  await tv.click('#next'); await phase('day'); await tv.waitForTimeout(18000); await shot('53-demo-narada');
  assert.match(await tv.locator('#entries').textContent(), /mówi: „.+”Dlaczego: /);
  step('dziennik pokazuje ruchy botów i powody, karty i dziennik można zakryć');
  for (let i = 0; i < 80 && await tv.evaluate(() => document.body.dataset.phase) !== 'end'; i++) {
    if (await tv.evaluate(() => document.body.dataset.phase) === 'vote' && i < 6) { await phase('sentence'); await tv.waitForTimeout(1000); await shot('54-demo-wyrok'); }
    if (await tv.evaluate(() => document.body.dataset.phase) === 'night') await tv.waitForTimeout(11000);
    if (await tv.evaluate(() => document.body.dataset.phase) !== 'end') await tv.click('#next').catch(() => {});
    await tv.waitForTimeout(300);
  }
  await phase('end'); await tv.locator('#ending').waitFor(); await tv.waitForTimeout(6000); await shot('55-demo-koniec');
  await tv.click('#diary'); assert.doesNotMatch(await tv.locator('#entries').textContent(), /undefined|null/); await shot('57-demo-koniec-dziennik');
  assert.equal(await tv.evaluate(() => localStorage.getItem('wioska.tv.v2')), null, 'demo niczego nie zapisuje');
  await tv.getByText('Zamknij demo').click(); await tv.locator('#title').waitFor();
  step('koniec demo wraca na stronę startową');
  assert.equal(aiCalls.length, 0, 'głos urządzenia nie pyta AI');
  await tv.click('#demo'); await tv.locator('[data-demo=ai]').click(); await tv.getByText('Demo: grają same boty').waitFor();
  await tv.waitForTimeout(3000); assert.ok(aiCalls.length > 0, 'głos AI (tu atrapa)');
  await tv.click('#pause'); await tv.waitForTimeout(1500);
  const [told, asked] = [await tv.locator('#panel').textContent(), aiCalls.length];
  await tv.waitForTimeout(5000);
  assert.equal(await tv.locator('#panel').textContent(), told); assert.equal(aiCalls.length, asked, 'pauza nie zużywa kredytów');
  await tv.click('#pause'); await tv.waitForFunction((t) => document.querySelector('#panel').textContent !== t, told);
  step('pauza zatrzymuje opowieść Guślarza, a potem słychać dalszy ciąg');
  await tv.click('#stop'); await tv.locator('#title').waitFor();
  const calls = aiCalls.length; await tv.waitForTimeout(4000);
  assert.equal(aiCalls.length, calls, 'po zatrzymaniu nic nie zużywa kredytów');
  assert.equal(await tv.locator('#resume').isVisible(), false); assert.equal(wire.length, 0, 'demo nie wychodzi do sieci');
  step('„Zakończ demo” zatrzymuje od razu: bez dalszych zapytań do AI i bez sieci');
  // sam głos: nagranie rusza z tego samego miejsca, a głos urządzenia od przerwanego zdania
  const voice = await tv.evaluate(async () => {
    const { Narrator } = await import('./js/narrator.js');
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const n = new Narrator();
    let ended = false;
    const tale = n.tell({ text: 'Próba.' }).then(() => { ended = true; });
    while (!n.audio.currentTime) await wait(20);
    await wait(250); n.hold(); await wait(100);
    const at = n.audio.currentTime;
    await wait(1500);
    const still = !ended && n.audio.paused && n.audio.currentTime === at;
    n.release(); await wait(60);
    const further = n.audio.currentTime >= at && !n.audio.paused;
    await tale;
    const spoken = [];
    Object.defineProperty(globalThis, 'speechSynthesis', { value: { getVoices: () => [{ lang: 'pl-PL' }], cancel() {}, speak(u) { spoken.push(u.text.trim()); setTimeout(() => u.onend(), 300); } } });
    globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
    n.mode = 'device';
    const second = n.tell({ text: 'Raz. Dwa. Trzy.' });
    await wait(400); n.hold(); await wait(900); const quiet = spoken.length; n.release(); await second;
    return { at, still, further, quiet, spoken };
  });
  assert.ok(voice.at > 0 && voice.still && voice.further, JSON.stringify(voice));
  assert.equal(voice.quiet, 2); assert.deepEqual(voice.spoken, ['Raz.', 'Dwa.', 'Dwa.', 'Trzy.']);
  step('głos wraca do miejsca, w którym stanął');
  assert.deepEqual(errors, []);
  await finish();
} catch (e) { await finish(e); }
