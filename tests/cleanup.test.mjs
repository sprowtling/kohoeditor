// Clearing out: deleting books wherever they are, and sending players to the world spawn.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { World } from '../src/lib/world.js';
import { parseAll, val, child } from '../src/lib/nbt.js';
import { fromHex } from '../src/lib/bytes.js';
import { folderFiles, copyFixture, saveInPlace } from './helpers.mjs';

const open = (dir) => { const w = new World(folderFiles(dir)); w.scan(); return w; };

test('every copy of a book can be deleted, from inventories, lecterns and shulker boxes in chests', () => {
  const dir = copyFixture();
  let w = open(dir);
  const books = w.items().books;
  const lore = books.filter((b) => b.title === 'Koholint Lore');
  assert.equal(lore.length, 4);
  const r = w.deleteItems(lore.map((b) => b.location), 'Delete 4 copies of “Koholint Lore”');
  assert.equal(r.removed, 4);
  assert.match(w.pending().operations.at(-1).label, /Delete 4 copies/);
  saveInPlace(w, dir);

  w = open(dir);
  const after = w.items().books;
  assert.equal(after.filter((b) => b.title === 'Koholint Lore').length, 0, 'all gone');
  assert.equal(after.length, books.length - 4, 'every other book stays');
  assert.ok(after.some((b) => b.title === 'Quest: The Egg'), 'the book beside one in the ender chest stays');
  // The lectern no longer says it holds a book.
  const lec = lore.find((b) => b.location.container === 'Lectern').location;
  const lectern = parseAll(w.get(fromHex(lec.recordKey))).roots[lec.at[0]];
  assert.equal(child(lectern, 'book'), undefined);
  if (val(lectern, 'hasBook') !== undefined) assert.equal(val(lectern, 'hasBook'), 0);
  fs.rmSync(dir, { recursive: true });
});

test('one copy can be deleted on its own, and undone', () => {
  const dir = copyFixture();
  const w = open(dir);
  const books = w.items().books;
  const one = books.find((b) => b.title === 'Koholint Lore' && b.location.list === 'ender chest');
  const r = w.deleteItems([one.location], 'Delete a copy');
  assert.equal(w.items().books.length, books.length - 1);
  assert.ok(w.items().books.some((b) => b.title === 'Quest: The Egg'), 'its neighbour in the ender chest stays');
  w.undoOperation(r.id);
  assert.equal(w.items().books.length, books.length);
  fs.rmSync(dir, { recursive: true });
});

test('players can be sent to the world spawn, with or without their things', () => {
  const dir = copyFixture();
  let w = open(dir);
  const players = w.players().filter((p) => p.summary);
  const [first, ...others] = players;
  w.sendPlayersToSpawn([first.key], { emptyInventory: false });
  if (others.length) w.sendPlayersToSpawn(others.map((p) => p.key), { emptyInventory: true, emptyEnderChest: true });
  saveInPlace(w, dir);

  w = open(dir);
  const spot = w.spawnStandingSpot();
  const after = Object.fromEntries(w.players().map((p) => [p.key, p]));
  const a = after[first.key].summary;
  assert.deepEqual(a.pos.map((v) => Math.round(v * 100) / 100), [spot.x, Math.round((spot.y + 1.62) * 100) / 100, spot.z]);
  assert.equal(a.dim, 0);
  assert.equal(a.inventory.length, first.summary.inventory.length, 'their things stay');
  assert.equal(a.uniqueId, first.summary.uniqueId, 'still the same player, so their pets are still theirs');
  for (const p of others) {
    const s = after[p.key].summary;
    assert.equal(s.inventory.length + s.enderChest.length + s.armor.length + s.offhand.length, 0, 'emptied');
    assert.equal(s.spawn, null, 'their old bed is forgotten');
  }
  fs.rmSync(dir, { recursive: true });
});
