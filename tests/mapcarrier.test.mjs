// Maps travelling between worlds: hanging in copied chunks, and in a file.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World, encodeClipboard } from '../src/lib/world.js';
import { EntityIds } from '../src/lib/world.js';
import { packMaps, encodeMaps, decodeMaps, unpackMaps, mapRoom } from '../src/lib/mapcarrier.js';
import { parse, serialize, child, val, parseAll } from '../src/lib/nbt.js';
import { toHex, fromHex, utf8, concatBytes, equalBytes } from '../src/lib/bytes.js';
import { FIXTURE, folderFiles, copyFixture, saveInPlace } from './helpers.mjs';

const open = (dir = FIXTURE) => { const w = new World(folderFiles(dir)); w.scan(); return w; };
const P1 = toHex(utf8('player_server_11111111-2222-4333-8444-555555555555'));
const QUILT = ['-103', '-104', '-105', '-106'];
const key = (id) => utf8('map_' + id);

// An older copy of the same world, as the new one is: one quilt square isn't
// finished there, one number belongs to another picture, two don't exist yet.
function olderCopy() {
  const dir = copyFixture();
  const w = open(dir);
  const op = w.newOp('record', 'test');
  const repaint = (id, rgba) => { const r = parse(w.get(key(id))); const c = child(r, 'colors').v; for (let i = 0; i < c.length; i++) c[i] = rgba[i & 3]; w.setEdit(op, key(id), serialize(r), 't'); };
  repaint('-103', [9, 9, 9, 255]);
  repaint('-104', [1, 2, 3, 255]);
  w.setEdit(op, key('-105'), null, 't');
  w.setEdit(op, key('-106'), null, 't');
  saveInPlace(w, dir);
  return dir;
}
const pictures = (w, m) => [...m.tiles].sort((a, b) => a.v - b.v || a.u - b.u).map((t) => w.readMap(t.mapId)?.hash);

test('a quilt in copied chunks arrives still hanging, with its newest pictures', () => {
  const a = open();
  const wall = a.murals()[0];
  const c = [Math.floor(wall.pos[0] / 16), Math.floor(wall.pos[2] / 16)];
  const chunks = [];
  for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) chunks.push([c[0] + x, c[1] + z]);
  const info = a.copyChunks(wall.dim, chunks);
  assert.ok(info.maps >= 4);
  const file = concatBytes(encodeClipboard(a.clipboard));

  const dir = olderCopy();
  const b = open(dir);
  const before = b.readMap('-104').hash;
  assert.equal(b.loadClipboard(file).maps, info.maps);
  const r = b.pasteChunks(wall.dim, a.clipboard.bounds.x0 + 200, a.clipboard.bounds.z0);
  assert.equal(r.maps, 4, 'only the maps that differ or are missing are added');
  saveInPlace(b, dir);

  const w = open(dir);
  const moved = w.murals().find((m) => m.pos[0] >= 16 * 150);
  assert.deepEqual([moved.width, moved.height], [2, 2]);
  assert.deepEqual(pictures(w, moved), pictures(a, wall));
  assert.ok(moved.tiles.every((t) => !QUILT.includes(t.mapId)), 'under numbers of their own');
  assert.equal(w.readMap('-104').hash, before, 'the map that already had that number is untouched');
});

test('undoing the paste takes the pictures away again', () => {
  const a = open();
  const wall = a.murals()[0];
  a.copyChunks(wall.dim, [[Math.floor(wall.pos[0] / 16), Math.floor(wall.pos[2] / 16)]]);
  const b = open(olderCopy());
  const n = b.mapList().length;
  b.loadClipboard(concatBytes(encodeClipboard(a.clipboard)));
  const r = b.pasteChunks(wall.dim, 300, 300);
  assert.ok(b.mapList().length > n);
  b.undoOperation(r.id);
  assert.equal(b.mapList().length, n);
  assert.equal(b.edits.size, 0);
});

test('copying inside one world keeps the same maps', () => {
  const w = open();
  const wall = w.murals()[0];
  w.copyChunks(wall.dim, [[Math.floor(wall.pos[0] / 16), Math.floor(wall.pos[2] / 16)]]);
  assert.equal(w.pasteChunks(wall.dim, 300, 300).maps, 0);
  assert.equal(w.mapList().length, 8);
});

test('maps travel in a file and land in a player\'s empty slots, in hanging order', () => {
  const a = open();
  const wall = a.murals()[0];
  const pack = decodeMaps(encodeMaps(packMaps(a, ['-101', ...[...QUILT].reverse()], { '-104': { name: 'Quilt square' } })));
  assert.deepEqual(pack.maps.map((m) => m.id), [...QUILT, '-101'], 'the wall first, in reading order');

  const dir = olderCopy();
  const b = open(dir);
  const room = mapRoom(b, P1);
  const before = parseAll(b.get(fromHex(P1))).roots[0];
  const items = child(before, 'Inventory').v.filter((e) => val(e, 'Count') > 0).map((e) => toHex(serialize({ ...e, n: '' })));
  const r = unpackMaps(b, pack, P1, new EntityIds(b));
  assert.equal(r.placed, 5);
  assert.deepEqual(Object.values(r.labels), [{ name: 'Quilt square' }]);
  saveInPlace(b, dir);

  const w = open(dir);
  const inv = child(parseAll(w.get(fromHex(P1))).roots[0], 'Inventory').v;
  const now = inv.map((e) => toHex(serialize({ ...e, n: '' })));
  assert.ok(items.every((i) => now.includes(i)), 'what they were carrying is untouched');
  assert.equal(new Set(inv.map((e) => val(e, 'Slot'))).size, inv.length, 'no slot is used twice');
  assert.equal(mapRoom(w, P1).inventory, room.inventory - 5);
  const got = inv.filter((e) => val(e, 'Name') === 'minecraft:filled_map' && BigInt(val(child(e, 'tag'), 'map_uuid')) < -1000n).sort((x, y) => val(x, 'Slot') - val(y, 'Slot'));
  const ids = got.map((e) => String(val(child(e, 'tag'), 'map_uuid')));
  assert.deepEqual(ids.map((id) => w.readMap(id).hash), [...pictures(a, wall), a.readMap('-101').hash]);
  assert.ok(ids.every((id) => w.readMap(id).locked), 'and they arrive locked');
});

test('without enough room nothing is changed', () => {
  const a = open();
  const pack = packMaps(a, QUILT);
  pack.maps = Array.from({ length: 70 }, () => pack.maps[0]);
  assert.throws(() => unpackMaps(a, pack, P1, new EntityIds(a)), /empty spaces/);
  assert.equal(a.edits.size, 0);
  assert.throws(() => decodeMaps(utf8('something else')), /kohomaps/);
});
