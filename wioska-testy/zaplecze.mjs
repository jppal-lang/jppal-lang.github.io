// Wspólne zaplecze testów w przeglądarce: lokalny serwer, broker MQTT i atrapa AI (bez internetu i kredytów).
import { chromium } from 'playwright-core';
import { WebSocketServer, createWebSocketStream } from 'ws';
import * as aedesPkg from 'aedes';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const PORT = Number(process.env.PORT) || 8090;
export const BASE = `http://localhost:${PORT}/wioska/`;
const ROOT = path.resolve(import.meta.dirname, '..');
export const OUT = path.join(import.meta.dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg' };
export const aiCalls = [];

const web = http.createServer((q, r) => {
  let f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (f.endsWith('/')) f += 'index.html';
  fs.readFile(f, (e, d) => {
    const head = { 'content-type': TYPES[path.extname(f)] || 'text/plain', 'accept-ranges': 'bytes' };
    const part = !e && /^bytes=(\d+)-(\d*)/.exec(q.headers.range || ''); // jak GitHub Pages: bez tego nie da się przewijać filmu
    if (part) {
      const from = +part[1], to = Math.min(part[2] ? +part[2] : Infinity, d.length - 1);
      r.writeHead(206, { ...head, 'content-range': `bytes ${from}-${to}/${d.length}` }); r.end(d.subarray(from, to + 1)); return;
    }
    r.writeHead(e ? 404 : 200, head); r.end(e ? '' : d);
  });
}).listen(PORT);
const ai = http.createServer((q, r) => {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  let body = '';
  q.on('data', (c) => { body += c; }).on('end', () => {
    if (q.method === 'OPTIONS') { r.writeHead(200, cors); r.end(); return; }
    const d = JSON.parse(body);
    aiCalls.push({ path: q.url, ...d });
    if (q.url === '/ai') { r.writeHead(200, { ...cors, 'content-type': 'application/json' }); const rows = d.data.situation.includes('kolejno: ') ? d.data.situation.split('kolejno: ')[1].split('; ').map((x) => 'Atrapa kwestii: ' + x.replace(/^.*?(podejrzewa|trzyma|osoba to|wskazuje) ?/, '').replace(/\.$/, '') + '!') : null;
      r.end(JSON.stringify({ text: rows ? rows.join(' | ') : '[whispers] Atrapa opowieści. ' + (/Treść do przekazania: (.{0,120})/.exec(d.data.situation)?.[1] || d.data.situation.slice(0, 120)) })); return; }
    const wav = Buffer.alloc(44 + 8000); // sekunda ciszy
    wav.write('RIFF', 0); wav.writeUInt32LE(8036, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(4000, 24); wav.writeUInt32LE(8000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(8000, 40);
    r.writeHead(200, { ...cors, 'content-type': 'audio/wav' }); r.end(wav);
  });
}).listen(PORT + 1);
const Aedes = aedesPkg.Aedes || aedesPkg.default;
const aedes = Aedes.createBroker ? await Aedes.createBroker() : new Aedes();
export const wire = [];
aedes.on('publish', (p) => { if (p.topic.startsWith('wioska/')) wire.push(Buffer.from(p.payload)); });
const wss = new WebSocketServer({ port: PORT + 2, handleProtocols: () => 'mqtt' });
wss.on('connection', (ws) => aedes.handle(createWebSocketStream(ws)));

export const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
export const errors = [];
export async function page(opts) {
  const ctx = await browser.newContext(opts);
  await ctx.addInitScript((port) => {
    localStorage.setItem('wioska.test.brokers', `["ws://localhost:${port + 2}"]`);
    localStorage.setItem('wioska.test.ai', `"http://localhost:${port + 1}"`);
  }, PORT);
  ctx.setDefaultTimeout(20000);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.location().url)) errors.push(m.text()); });
  return p;
}
export const step = (t) => console.log('✔', t);

export async function finish(error) {
  if (error) {
    console.log('✘', error.message, errors);
    for (const [i, p] of browser.contexts().flatMap((x) => x.pages()).slice(0, 2).entries()) await p.screenshot({ path: path.join(OUT, `blad-${i}.png`) }).catch(() => {});
    process.exitCode = 1;
  }
  await browser.close();
  for (const w of wss.clients) w.terminate();
  wss.close(); web.close(); ai.close(); aedes.close();
}
