// Koholint Loot: the odds asked for are the odds the pack gives.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { packFiles, defaults, problems, leftOver } from '../addons/koholint-loot/pack.js';

const read = (p) => JSON.parse(fs.readFileSync(new URL('../addons/' + p, import.meta.url), 'utf8'));
const vanilla = read('koholint-loot/vanilla.json'), cards = read('koholint-bakemon/data/cards.json');
const share = (pool, name) => 100 * pool.entries.filter((e) => (e.name ?? e.type) === name).reduce((a, e) => a + e.weight, 0) / pool.entries.reduce((a, e) => a + e.weight, 0);
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.02, `${a} is not ${b}`);

test('chances in percent come out as asked, and Mojang\'s loot is untouched', () => {
  const s = defaults();
  s.everyday.coin_1.chance = 12.5;
  s.everyday.card.chance = 0;
  s.chests.igloo_chest = 'none';
  const files = packFiles(s, vanilla, cards);
  const [coins, extra] = files['loot_tables/chests/simple_dungeon.json'].pools.slice(-2);
  near(share(coins, 'koholint:coin_1'), 12.5);
  near(share(coins, 'empty'), 73.5);
  near(share(extra, 'bakemon:booster_pack'), 15);
  assert.equal(extra.entries.length, 2, 'a chance of 0 leaves it out');
  assert.equal(files['loot_tables/chests/igloo_chest.json'], undefined);
  for (const [p, f] of Object.entries(files)) if (p.includes('/chests/')) assert.deepEqual(f.pools.slice(0, -2), vanilla[p.match(/(\w+)\.json/)[1]].pools);
});

test('single cards follow the rarity chances, from released cards only', () => {
  const pool = packFiles(defaults(), vanilla, cards)['loot_tables/koholint/card.json'].pools[0];
  assert.equal(pool.entries.length, 120);
  const total = pool.entries.reduce((a, e) => a + e.weight, 0);
  const of = (r) => 100 * pool.entries.filter((e) => cards.find((c) => e.name.endsWith(c.card_number)).rarity === r).reduce((a, e) => a + e.weight, 0) / total;
  [[1, 50], [2, 30], [3, 14], [4, 5], [5, 0.75], [6, 0.25]].forEach(([r, p]) => near(of(r), p));
});

test('chances over 100% and odd amounts are caught', () => {
  assert.deepEqual(problems(defaults()), []);
  const s = defaults();
  s.treasure.coin_1.chance = 80;
  assert.match(problems(s)[0], /add up to 120%/);
  s.treasure.coin_1 = { chance: 10, min: 5, max: 2 };
  assert.match(problems(s)[0], /smallest first/);
  assert.equal(leftOver.coins(defaults().everyday), 40);
});
