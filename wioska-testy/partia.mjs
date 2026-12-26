// Cała partia: TV i 8 telefonów. Zrzuty trafiają do out/.
import path from 'node:path';
import assert from 'node:assert/strict';
import { webcrypto as wc } from 'node:crypto';
import { BASE, OUT, aiCalls, wire, errors, page, step, finish } from './zaplecze.mjs';

try {
  const tv = await page({ viewport: { width: 1600, height: 900 } });
  const shot = (n, p = tv) => p.screenshot({ path: path.join(OUT, n + '.png') });
  await tv.goto(BASE);
  await tv.evaluate(() => localStorage.setItem('wioska.test.cards', JSON.stringify(['czort', 'kochanka', 'jasnowidzka', 'soltys', 'strazak', 'sasiadka', 'sklepowa', 'gospodarz'])));
  await tv.fill('#pin', '1111'); await tv.keyboard.press('Enter');
  await tv.getByText('To nie ten kod').waitFor();
  await tv.fill('#pin', '7309'); await tv.keyboard.press('Enter');
  await tv.locator('.gate').waitFor({ state: 'detached' });
  await shot('00-start');
  await tv.click('#title [data-cards]');
  const cards = tv.locator('.cards');
  assert.equal(await cards.locator('[data-role]').count(), 30, 'Guślarz i 29 postaci');
  await cards.locator('.face').evaluateAll((all) => Promise.all(all.map((i) => { i.loading = 'eager'; return i.decode(); }))); // brak któregoś portretu to błąd
  await shot('00-postacie');
  await cards.locator('[data-role=czort]').click(); await cards.getByText('Czarcia banda', { exact: true }).last().waitFor();
  await cards.locator('[data-turn]').click(); await cards.getByLabel('Czort z boku').waitFor(); await shot('00-czort');
  await cards.getByText('Następna').click(); await cards.getByRole('heading', { name: 'Kochanka Czorta' }).waitFor();
  await tv.keyboard.press('Escape'); await tv.keyboard.press('Escape'); await cards.waitFor({ state: 'hidden' });
  step('karty postaci w menu');
  await tv.click('#open');
  await tv.locator('.qr').waitFor();
  step('kod dostępu i otwarcie wioski');

  const url = await tv.evaluate(() => new URL('gracz/#' + JSON.parse(localStorage.getItem('wioska.tv.v2')).code, location.href).href);
  const noQr = await page({ viewport: { width: 390, height: 844 } });
  await noQr.goto(BASE + 'gracz/');
  await noQr.locator('.gate').waitFor();
  await noQr.context().close();

  const NAMES = ['Grażyna', 'Tomek', 'Zenon', 'Halina', 'Kuba', 'Ela', 'Marek', 'Wujek Staszek'];
  const phones = {};
  for (const n of NAMES) {
    const p = phones[n] = await page({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await p.goto(url);
    await p.fill('#name', n);
    if (n === 'Grażyna') await shot('01-telefon-dolacz', p);
    await p.click('#join button');
    await p.getByText('Mieszkasz w wiosce').waitFor();
  }
  await shot('02-poczekalnia');
  step('8 graczy dołączyło');

  const phase = (x) => tv.waitForFunction((v) => document.body.dataset.phase === v, x);
  const next = () => tv.click('#next');
  await tv.getByText('Graczy: 8, wirtualnych: 2').waitFor();
  await tv.click('#less'); await tv.click('#less');
  assert.equal(await tv.locator('#less').isDisabled(), true);
  await tv.getByText('Graczy: 8, wirtualnych: 0').waitFor();
  await next(); await phase('roles');
  const role = {};
  const peek = async (n) => {
    const p = phones[n];
    await p.locator('#card').hover(); await p.mouse.down();
    const t = await p.locator('#front').innerText();
    return { t, release: () => p.mouse.up() };
  };
  for (const n of NAMES) {
    await phones[n].locator('#card').waitFor();
    assert.equal(await phones[n].locator('#front').isVisible(), false);
    const c = await peek(n);
    role[n] = c.t.split('\n')[0];
    if (role[n] === 'Kochanka Czorta') await shot('03-telefon-karta', phones[n]);
    await c.release();
  }
  const who = (r) => NAMES.find((n) => role[n] === r);
  assert.ok(who('Czort') && who('Kochanka Czorta') && who('Jasnowidzka') && who('Sołtys') && who('Strażak') && who('Sąsiadka z okna') && who('Sklepowa') && who('Gospodarz'));
  // wstęp czytany w częściach, potem wybór: gra albo zasady
  await tv.locator('#rules').waitFor();
  assert.equal(await tv.locator('#next').isVisible(), false);
  await shot('03-wybor');
  await tv.click('#rules');
  await tv.locator('#panel').getByText('Kłamać też wolno').waitFor(); await shot('03-zasady');
  await tv.locator('#panel').getByText('więcej niż pozostałych').waitFor();
  await tv.locator('#panel').getByText('Nawet mnie').waitFor();
  await shot('03-karty');
  const plot = async (n, name) => { await phones[n].click('#plot-open'); await phones[n].locator('#plot h3').waitFor(); if (name) await shot(name, phones[n]); return phones[n].locator('#plot-body').innerText(); };
  const lover0 = who('Kochanka Czorta'); const boss = who('Czort');
  assert.match(await plot(who('Gospodarz')), /nic nie knujesz/);
  await phones[who('Gospodarz')].locator('#plot [data-close]').click();
  assert.match(await plot(lover0), /Czort wybiera maski/);
  await plot(boss);
  const given = phones[boss].locator('#plot article').first();
  const mask = await given.locator('h4').innerText();
  await given.locator('.btn', { hasText: lover0 }).click();
  await given.locator('.btn[aria-pressed=true]', { hasText: lover0 }).waitFor();
  await shot('03-telefon-maski', phones[boss]);
  await phones[boss].locator('#plot [data-close]').click();
  await phones[boss].locator('#actions [data-a=ready]').click();
  await phones[lover0].locator('#plot h4', { hasText: mask }).waitFor();
  await phones[lover0].locator('#plot [data-close]').click();
  const seen = await peek(lover0); assert.ok(seen.t.includes(`Udawaj: ${mask}`)); await seen.release();
  step('wstęp i zasady Guślarza, trzy maski Czorta');
  for (const n of NAMES) if (n !== boss) await phones[n].locator('#actions [data-a=ready]').click();
  await phase('night');
  step('tajne karty, wszyscy gotowi, zapada noc');

  const tap = (n, target) => phones[n].locator('#actions .btn', { hasText: new RegExp(`^${target}$`) }).click();
  const czort = who('Czort'); const lover = who('Kochanka Czorta'); const seer = who('Jasnowidzka'); const farmer = who('Gospodarz'); const mayor = who('Sołtys'); const guard = who('Strażak');
  await phones[seer].locator('.picks').waitFor();
  await shot('04-telefon-noc', phones[seer]);
  await tap(seer, czort); await phones[seer].getByText('Zapisane').waitFor();
  await tap(who('Sąsiadka z okna'), seer);
  for (const n of [farmer, mayor, lover]) if (n !== guard) await tap(n, guard);
  await tv.getByText('Wybrało: 5 z 8').waitFor();
  await tv.waitForTimeout(2500); await shot('05-noc');
  // odświeżenie telefonu w środku nocy nie gubi karty ani wyboru
  await phones[seer].reload();
  await phones[seer].locator(`.btn[aria-pressed=true]`, { hasText: czort }).waitFor();
  step('nocne wybory, odświeżony telefon wraca do gry');
  await next(); await phase('dawn');
  await tv.getByText('Wszystkie okna świecą').waitFor();
  await tv.waitForTimeout(2200); await shot('06-swit');
  await phones[seer].getByText('Masz nową wiadomość').waitFor();
  let c = await peek(seer); assert.match(c.t, /siarką/); await shot('07-telefon-wiadomosc', phones[seer]); await c.release();
  for (const n of NAMES) await phones[n].getByText('Przeczytane').click();
  await phase('day');
  for (const n of NAMES) await phones[n].locator('#card').waitFor({ state: 'hidden' }); // w dzień kart nie da się otworzyć
  await tv.waitForTimeout(2200); await shot('08-narada'); await shot('08-telefon-dzien', phones[farmer]);
  assert.equal(await phones[farmer].evaluate(() => document.body.className), 'day');
  step('świt i wiadomość tylko dla Jasnowidzki');

  // „jestem Wiedźmakiem”: zaznaczenie widzą wszyscy, da się je cofnąć, a mniejszość nic nie zmienia
  const slip = async (n, target) => { await phones[n].click('#powers-open'); assert.equal(await phones[n].locator('#powers [data-aim]').count(), 0, 'bez imion, dopóki nikt nic nie powiedział'); await phones[n].click('[data-heard]'); await phones[n].locator('[data-aim]', { hasText: target }).click(); if (n === lover) await shot('08-telefon-zdradzil', phones[n]); await phones[n].locator('[data-slip]').click(); };
  await phones[farmer].click('#powers-open'); await phones[farmer].getByText('Teraz nie masz tu mocy').waitFor(); await phones[farmer].locator('#powers [data-close]').click();
  await slip(lover, seer); await slip(farmer, seer);
  await tv.getByText(`${seer}: 2 z 4`).waitFor(); await shot('08-zdradzil');
  assert.equal(await phones[lover].locator('[data-accuse]').count(), 0, 'Dziecko gra dopiero od 10 osób');
  await phones[farmer].click('#powers-open'); await phones[farmer].locator('[data-unslip]').click(); await tv.getByText(`${seer}: 1 z 4`).waitFor();
  assert.equal(await tv.evaluate(() => document.body.dataset.phase), 'day');
  step('zaznaczenie „jestem Wiedźmakiem” i cofnięcie');

  for (const n of NAMES.slice(0, 5)) await phones[n].getByText('Głosujmy').click();
  await phase('vote');
  for (const n of NAMES) if (n !== farmer) await tap(n, farmer); else await tap(n, czort);
  await phase('sentence');
  await phones[mayor].getByText('Ułaskawiam').waitFor();
  await tv.waitForTimeout(2200); await shot('09-wyrok');
  for (const n of NAMES) if (n !== mayor) assert.equal(await phones[n].getByText('Ułaskawiam').count(), 0);
  await phones[mayor].getByText('Ułaskawiam').click();
  await phase('dusk'); await tv.getByText('Sołtys ułaskawia').waitFor();
  step('jawne głosowanie i ułaskawienie Sołtysa');

  await phase('night');
  await tap(czort, farmer); await tv.getByText('Wybrało: 1 z 8').waitFor();
  await next(); await tv.getByText(`W domu ciemno: ${farmer}`).waitFor();
  await tv.waitForTimeout(2200); await shot('10-zgaslo');
  await next(); await phase('day'); await phones[farmer].getByText('Masz tylko 1 głos do końca gry').waitFor(); await phones[farmer].waitForTimeout(700); await shot('10-telefon-rewers', phones[farmer]); await tv.getByText('głosów w zapasie: 1').waitFor();
  await next(); await phase('vote');
  await phones[farmer].locator('#view').getByText('jedyny głos do końca gry').waitFor();
  assert.equal(await phones[farmer].evaluate(() => document.body.className), 'dead');
  await phones[farmer].waitForTimeout(900); await shot('10-telefon-dzwonnica', phones[farmer]);
  for (const n of NAMES) await tap(n, n === czort ? seer : czort);
  await phase('sentence'); await tv.getByText('(z dzwonnicy)').waitFor(); await next();
  await tv.getByText('To był Czort, ale…').waitFor();
  await tv.waitForTimeout(2200); await shot('11-spadkobierczyni');
  step('Czort odpada, Kochanka przejmuje moc, dzwonnica głosuje');

  // przeładowanie telewizora: gra wraca zapauzowana
  await phase('night');
  c = await peek(lover); assert.match(c.t, /^Czort/); await c.release();
  await tv.reload(); await tv.click('#resume'); await tv.getByText('Gra odtworzona').waitFor();
  await tv.click('#pause');
  await tap(lover, seer); await tv.getByText('Wybrało: 1 z 6').waitFor();
  await next(); await tv.getByText('Wszystkie okna świecą').waitFor();
  await next(); await phase('day'); await next(); await phase('vote');
  await phones[farmer].getByText('Nie możesz już głosować').waitFor(); await shot('10-telefon-bez-glosu', phones[farmer]);
  await phones[farmer].locator('#card').dispatchEvent('pointerdown'); assert.equal(await phones[farmer].locator('.card.open').count(), 0, 'w dzień karta z dzwonnicy się nie otwiera');
  for (const n of NAMES) if (n !== farmer) await tap(n, n === lover ? seer : lover);
  await phase('sentence'); await next(); await tv.getByRole('heading', { name: 'To był Czort!' }).waitFor(); await next();
  await phase('end'); await tv.getByText('Wioska wygrywa').waitFor();
  await tv.waitForTimeout(2200); await shot('12-koniec');
  await phones[seer].locator('#view').getByText('Wioska wygrywa').waitFor();
  step('przeładowany telewizor, spokojna noc po przejęciu, wygrana wioski');

  // podsłuch przy stole: klucz z QR nie wystarcza, żeby poznać role
  const raw = Buffer.from(url.split('#')[1].split('.')[2], 'base64url');
  const key = await wc.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  let read = 0;
  for (const b of wire) {
    const m = JSON.parse(Buffer.from(await wc.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, key, b.subarray(12))));
    read++;
    if (m.t === 'pub' && m.s.phase !== 'end') {
      const { seer, ...rest } = m.s; // Wędrowny jasnowidz celowo mówi wszystkim nazwy kart, ale nigdy imion
      assert.ok(!/"role"|jasnowidzka|kochanka/.test(JSON.stringify(rest)));
      if (seer) assert.deepEqual(Object.keys(seer).sort(), ['cards', 'fool', 'poisoned']);
    }
    if (m.t === 'priv') assert.deepEqual(Object.keys(m).sort(), ['c', 't', 'to']);
  }
  assert.ok(read > 100);
  step(`podsłuch ${read} wiadomości nie zdradza ról`);

  await next(); await phase('lobby'); await tv.getByText('Graczy: 8, wirtualnych: 0').waitFor();
  assert.ok(aiCalls.some((x) => x.path === '/ai') && aiCalls.some((x) => x.path === '/tts'));
  assert.ok(aiCalls.filter((x) => x.path === '/tts').every((x) => x.voice === 'guslarz'), 'Guślarz ma własny głos, nie Karola');
  const chars = aiCalls.filter((x) => x.path === '/tts').reduce((n, x) => n + x.text.length, 0);
  console.log(`atrapa AI: ${aiCalls.filter((x) => x.path === '/ai').length} tekstów, ${aiCalls.length - aiCalls.filter((x) => x.path === '/ai').length} nagrań, ${chars} znaków`);
  await phones[seer].getByText('Mieszkasz w wiosce').waitFor();
  step('ponowna poczekalnia');

  assert.deepEqual(errors, []);
  step('nowa gra z tymi samymi graczami, bez błędów w konsoli');
  await finish();
} catch (e) {
  await finish(e);
}
