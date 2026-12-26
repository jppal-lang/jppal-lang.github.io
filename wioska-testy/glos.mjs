// Nagrania stałych kwestii Guślarza (wioska/glos/). Bez argumentu wypisuje kwestie bez nagrania, nic nie kosztuje.
// Z plikiem JSON [{ "text": …, "url": … }] pobiera gotowe nagrania i odświeża spis.
import fs from 'node:fs';
import { fixedLines, voiceKey } from '../wioska/js/lines.js';

const DIR = new URL('../wioska/glos/', import.meta.url);
const file = (key) => new URL(key + '.mp3', DIR);
const lines = await Promise.all(fixedLines().map(async (text) => ({ text, key: await voiceKey(text) })));

if (process.argv[2]) {
  for (const { text, url } of JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))) {
    const line = lines.find((x) => x.text === text);
    if (!line) throw new Error('Nie ma takiej kwestii w lines.js: ' + text);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${text}`);
    fs.writeFileSync(file(line.key), Buffer.from(await res.arrayBuffer()));
  }
  const files = lines.map((x) => x.key).filter((k) => fs.existsSync(file(k))).sort();
  fs.writeFileSync(new URL('index.json', DIR), JSON.stringify({ voice: 'Arkadius - Old Storyteller', files }, null, 1) + '\n');
}
const missing = lines.filter((x) => !fs.existsSync(file(x.key))).map((x) => x.text);
console.log(JSON.stringify(missing, null, 1));
console.error(`Kwestii: ${lines.length}, bez nagrania: ${missing.length} (${missing.reduce((n, t) => n + t.length, 0)} znaków).`);
