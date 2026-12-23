// Cała partia w prawdziwej przeglądarce: TV i 8 telefonów, lokalny broker MQTT i atrapa AI.
// Nie używa internetu, prawdziwego AI ani kredytów. Uruchom: npm run e2e. Zrzuty trafiają do out/.
import { chromium } from 'playwright-core';
import { WebSocketServer, createWebSocketStream } from 'ws';
import * as aedesPkg from 'aedes';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { webcrypto as wc } from 'node:crypto';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(import.meta.dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const aiCalls = [];

const web = http.createServer((q, r) => {
  let f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'text/plain' }); r.end(e ? '' : d); });
}).listen(8090);
const ai = http.createServer((q, r) => {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  let body = '';
  q.on('data', (c) => { body += c; }).on('end', () => {
    if (q.method === 'OPTIONS') { r.writeHead(200, cors); r.end(); return; }
    const d = JSON.parse(body);
    aiCalls.push({ path: q.url, ...d });
    if (q.url === '/ai') { r.writeHead(200, { ...cors, 'content-type': 'application/json' }); r.end(JSON.stringify({ text: '[whispers] Atrapa opowieści. ' + d.data.situation.slice(0, 120) })); return; }
    const wav = Buffer.alloc(44 + 8000); // sekunda ciszy
    wav.write('RIFF', 0); wav.writeUInt32LE(8036, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(4000, 24); wav.writeUInt32LE(8000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(8000, 40);
    r.writeHead(200, { ...cors, 'content-type': 'audio/wav' }); r.end(wav);
  });
}).listen(8091);
const Aedes = aedesPkg.Aedes || aedesPkg.default;
const aedes = Aedes.createBroker ? await Aedes.createBroker() : new Aedes();
const wire = [];
aedes.on('publish', (p) => { if (p.topic.startsWith('wioska/')) wire.push(Buffer.from(p.payload)); });
const wss = new WebSocketServer({ port: 8092, handleProtocols: () => 'mqtt' });
wss.on('connection', (ws) => aedes.handle(createWebSocketStream(ws)));

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const errors = [];
async function page(opts) {
  const ctx = await browser.newContext(opts);
  await ctx.addInitScript(() => {
    localStorage.setItem('wioska.test.brokers', '["ws://localhost:8092"]');
    localStorage.setItem('wioska.test.ai', '"http://localhost:8091"');
  });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.location().url)) errors.push(m.text()); });
  return p;
}
const step = (t) => console.log('✔', t);

try {
  const tv = await page({ viewport: { width: 1600, height: 900 } });
  const shot = (n, p = tv) => p.screenshot({ path: path.join(OUT, n + '.png') });
  await tv.goto('http://localhost:8090/wioska/');
  await tv.fill('#pin', '1111'); await tv.keyboard.press('Enter');
  await tv.getByText('To nie ten kod').waitFor();
  await tv.fill('#pin', '7309'); await tv.keyboard.press('Enter');
  await tv.locator('.gate').waitFor({ state: 'detached' });
  await shot('00-start');
  await tv.click('#open');
  await tv.locator('.qr').waitFor();
  step('kod dostępu i otwarcie wioski');

  const url = await tv.evaluate(() => new URL('gracz/#' + JSON.parse(localStorage.getItem('wioska.tv.v1')).code, location.href).href);
  const noQr = await page({ viewport: { width: 390, height: 844 } });
  await noQr.goto('http://localhost:8090/wioska/gracz/');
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
  await shot('03-karty');
  for (const n of NAMES) await phones[n].getByText('Wiem, kim jestem').click();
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
  await phase('day'); await tv.waitForTimeout(2200); await shot('08-narada'); await shot('08-telefon-dzien', phones[farmer]);
  assert.equal(await phones[farmer].evaluate(() => document.body.className), 'day');
  step('świt i wiadomość tylko dla Jasnowidzki');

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
  await phase('day'); await next(); await phase('vote');
  await phones[farmer].getByText('jeden wspólny głos').waitFor();
  assert.equal(await phones[farmer].evaluate(() => document.body.className), 'dead');
  await phones[farmer].waitForTimeout(900); await shot('10-telefon-dzwonnica', phones[farmer]);
  for (const n of NAMES) await tap(n, n === czort ? seer : czort);
  await phase('sentence'); await tv.getByText('dzwonnica').waitFor(); await next();
  await tv.getByText('To był Czort, ale…').waitFor();
  c = await peek(lover); assert.match(c.t, /^Czort/); await c.release();
  await tv.waitForTimeout(2200); await shot('11-spadkobierczyni');
  step('Czort odpada, Kochanka przejmuje moc, dzwonnica głosuje');

  // przeładowanie telewizora: gra wraca zapauzowana
  await phase('night');
  await tv.reload(); await tv.click('#resume'); await tv.getByText('Gra odtworzona').waitFor();
  await tv.click('#pause');
  await tap(lover, seer); await tv.getByText('Wybrało: 1 z 6').waitFor();
  await next(); await tv.getByText('Wszystkie okna świecą').waitFor();
  await phase('day'); await next(); await phase('vote');
  for (const n of NAMES) await tap(n, n === lover ? seer : lover);
  await phase('sentence'); await next(); await tv.getByRole('heading', { name: 'To był Czort!' }).waitFor(); await next();
  await phase('end'); await tv.getByText('Wioska wygrywa').waitFor();
  await tv.waitForTimeout(2200); await shot('12-koniec');
  await phones[seer].getByText('Wioska wygrywa').waitFor();
  step('przeładowany telewizor, spokojna noc po przejęciu, wygrana wioski');

  // podsłuch przy stole: klucz z QR nie wystarcza, żeby poznać role
  const raw = Buffer.from(url.split('#')[1].split('.')[2], 'base64url');
  const key = await wc.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  let read = 0;
  for (const b of wire) {
    const m = JSON.parse(Buffer.from(await wc.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12) }, key, b.subarray(12))));
    read++;
    if (m.t === 'pub' && m.s.phase !== 'end') assert.ok(!/"role"|jasnowidzka|kochanka/.test(JSON.stringify(m)));
    if (m.t === 'priv') assert.deepEqual(Object.keys(m).sort(), ['c', 't', 'to']);
  }
  assert.ok(read > 100);
  step(`podsłuch ${read} wiadomości nie zdradza ról`);

  await next(); await phase('lobby'); await tv.getByText('W wiosce: 8').waitFor();
  assert.ok(aiCalls.some((x) => x.path === '/ai') && aiCalls.some((x) => x.path === '/tts'));
  const chars = aiCalls.filter((x) => x.path === '/tts').reduce((n, x) => n + x.text.length, 0);
  console.log(`atrapa AI: ${aiCalls.filter((x) => x.path === '/ai').length} tekstów, ${aiCalls.length - aiCalls.filter((x) => x.path === '/ai').length} nagrań, ${chars} znaków`);
  await phones[seer].getByText('Mieszkasz w wiosce').waitFor();
  assert.deepEqual(errors, []);
  step('nowa gra z tymi samymi graczami, bez błędów w konsoli');
} catch (e) {
  console.log('✘', e.message, errors);
  for (const [i, p] of browser.contexts().flatMap((x) => x.pages()).entries()) if (i < 2) await p.screenshot({ path: path.join(OUT, `blad-${i}.png`) }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
  for (const w of wss.clients) w.terminate();
  wss.close(); web.close(); ai.close(); aedes.close();
}
