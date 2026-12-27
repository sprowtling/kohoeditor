// Writes the pack folder with the standard odds: node build.mjs [folder]
import fs from 'node:fs';
import path from 'node:path';
import { packFiles, defaults, FOLDER } from './pack.js';

const here = path.dirname(new URL(import.meta.url).pathname);
const read = (p) => JSON.parse(fs.readFileSync(path.join(here, p), 'utf8'));
const out = path.join(process.argv[2] ?? path.join(here, 'dist'), FOLDER);
for (const [name, data] of Object.entries(packFiles(defaults(), read('vanilla.json'), read('../koholint-bakemon/data/cards.json')))) {
  const p = path.join(out, name);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(data, null, 2) + '\n');
}
console.log('Wrote', out);
