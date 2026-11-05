// Dungeons: finding generated places by their spawners and unrolled loot,
// grouping them, and changing what's in their chests.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { World } from '../src/lib/world.js';
import { chunkKey } from '../src/lib/keys.js';
import { toHex, fromHex } from '../src/lib/bytes.js';
import { parseAll, serializeAll, val, child, T } from '../src/lib/nbt.js';
import { folderFiles, copyFixture, saveInPlace } from './helpers.mjs';

const open = (dir) => { const w = new World(folderFiles(dir)); w.scan(); return w; };

const tag = (n, t, v) => ({ n, t, v });
const item = (slot, name, count) => ({ t: T.Compound, v: [tag('Count', T.Byte, count), tag('Damage', T.Short, 0), tag('Name', T.String, name), tag('Slot', T.Byte, slot), tag('WasPickedUp', T.Byte, 0)] });
const blockEntity = (id, [x, y, z], extra = []) => ({ n: '', t: T.Compound, v: [tag('id', T.String, id), tag('isMovable', T.Byte, 1), tag('x', T.Int, x), tag('y', T.Int, y), tag('z', T.Int, z), ...extra] });
const chest = (pos, { loot = null, items = [] } = {}) => blockEntity('Chest', pos, [
  tag('Items', T.List, items), ...(loot ? [tag('LootTable', T.String, loot), tag('LootTableSeed', T.Int, 1234)] : []),
]);

// Adds block entities to a chunk, keeping whatever it already has.
function addBlockEntities(w, cx, cz, roots) {
  const key = chunkKey(cx, cz, 0, 0x31);
  const before = w.get(key);
  const old = before ? parseAll(before).roots : [];
  for (const r of roots) { const items = child(r, 'Items'); if (items) items.et = T.Compound; }
  w.recordChange(toHex(key), serializeAll([...old, ...roots], new Uint8Array(0)));
}

// A copy of the test world with a dungeon (a zombie spawner, one unopened chest,
// one looted chest in the next chunk over) and a desert temple with two chests.
function worldWithDungeons() {
  const dir = copyFixture();
  const w = open(dir);
  addBlockEntities(w, 5, 5, [
    blockEntity('MobSpawner', [84, 20, 84], [tag('EntityIdentifier', T.String, 'minecraft:zombie')]),
    chest([86, 20, 84], { loot: 'loot_tables/chests/simple_dungeon.json' }),
  ]);
  addBlockEntities(w, 4, 5, [chest([79, 20, 85], { items: [item(3, 'minecraft:diamond', 2)] })]);
  addBlockEntities(w, 2, 2, [
    chest([36, 60, 36], { loot: 'loot_tables/chests/desert_pyramid.json' }),
    chest([40, 60, 38], { loot: 'loot_tables/chests/desert_pyramid.json' }),
  ]);
  saveInPlace(w, dir);
  return dir;
}

test('dungeons and temples are found by their spawners and unrolled loot, and grouped', () => {
  const dir = worldWithDungeons();
  const w = open(dir);
  const places = w.loot();
  const dungeon = places.find((p) => p.kind === 'Dungeon');
  assert.ok(dungeon, 'the dungeon is found');
  assert.deepEqual(dungeon.pos, [84, 20, 84], 'a place is where its spawner is');
  assert.equal(dungeon.spawners.length, 1);
  assert.equal(dungeon.spawners[0].mob, 'minecraft:zombie');
  assert.equal(dungeon.containers.length, 2, 'the looted chest in the next chunk belongs to the dungeon too');
  assert.equal(dungeon.containers.filter((c) => c.loot).length, 1);
  const looted = dungeon.containers.find((c) => !c.loot);
  assert.deepEqual(looted.items.map((i) => [i.slot, i.id, i.count]), [[3, 'minecraft:diamond', 2]]);
  assert.equal(looted.slots, 27);

  const temples = places.filter((p) => p.kind === 'Desert temple');
  assert.equal(temples.length, 1, 'both temple chests make one place');
  assert.equal(temples[0].containers.length, 2);
  assert.equal(places.length, 2);
  fs.rmSync(dir, { recursive: true });
});

test('chests can be filled, their loot roll taken away or given back, and spawners changed', () => {
  const dir = worldWithDungeons();
  let w = open(dir);
  let dungeon = w.loot().find((p) => p.kind === 'Dungeon');
  const unopened = dungeon.containers.find((c) => c.loot);
  const looted = dungeon.containers.find((c) => !c.loot);

  w.setContainerItem(unopened.recordKey, unopened.index, 0, { id: 'minecraft:emerald', count: 5, damage: 0, customName: 'Koholint coin', enchants: [] });
  w.setLoot(unopened.recordKey, unopened.index, null);
  w.setContainerItem(looted.recordKey, looted.index, 3, null);
  w.setContainerItem(looted.recordKey, looted.index, 10, { id: 'minecraft:diamond_sword', count: 1, damage: 0, customName: '', enchants: [{ id: 9, level: 5 }] });
  w.setLoot(looted.recordKey, looted.index, 'simple_dungeon');
  w.setSpawnerMob(dungeon.spawners[0].recordKey, dungeon.spawners[0].index, 'skeleton');
  assert.ok(w.pending().count >= 2, 'the changes are listed');
  saveInPlace(w, dir);

  w = open(dir);
  dungeon = w.loot().find((p) => p.kind === 'Dungeon');
  assert.equal(dungeon.spawners[0].mob, 'minecraft:skeleton');
  const a = dungeon.containers.find((c) => c.pos[0] === 86);
  assert.equal(a.loot, null, 'the loot roll is gone');
  assert.deepEqual(a.items.map((i) => [i.slot, i.id, i.count, i.customName]), [[0, 'minecraft:emerald', 5, 'Koholint coin']]);
  const b = dungeon.containers.find((c) => c.pos[0] === 79);
  assert.equal(b.loot, 'loot_tables/chests/simple_dungeon.json', 'a short name becomes the full loot table path');
  assert.deepEqual(b.items.map((i) => [i.slot, i.id]), [[10, 'minecraft:diamond_sword']]);
  assert.equal(b.items[0].enchants[0].level, 5);
  // The other block entities in those chunks are untouched.
  const roots = parseAll(w.get(chunkKey(5, 5, 0, 0x31))).roots;
  assert.equal(roots.length, 2);
  assert.equal(val(roots[1], 'LootTableSeed'), undefined, 'the seed goes with its loot table');
  assert.equal(typeof val(parseAll(w.get(fromHex(b.recordKey))).roots[b.index], 'LootTableSeed'), 'number');

  // A temple chest whose loot roll is taken away isn't a loot place any more.
  const temple = w.loot().find((p) => p.kind === 'Desert temple');
  w.setLoot(temple.containers[0].recordKey, temple.containers[0].index, null);
  assert.equal(w.loot().find((p) => p.kind === 'Desert temple').containers.length, 1);
  fs.rmSync(dir, { recursive: true });
});

test('bad loot tables, mobs and slots are refused', () => {
  const dir = worldWithDungeons();
  const w = open(dir);
  const d = w.loot().find((p) => p.kind === 'Dungeon');
  const c = d.containers[0];
  assert.throws(() => w.setLoot(c.recordKey, c.index, 'Simple Dungeon!'), /Loot tables look like/);
  assert.throws(() => w.setSpawnerMob(d.spawners[0].recordKey, d.spawners[0].index, 'Big Zombie'), /Mob ids/);
  assert.throws(() => w.setSpawnerMob(c.recordKey, c.index, 'zombie'), /isn't a spawner/);
  assert.throws(() => w.setContainerItem(c.recordKey, c.index, 99, null), /No such slot/);
  fs.rmSync(dir, { recursive: true });
});
