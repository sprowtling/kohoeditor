// Ender chests carried to named chests in another world.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World, EntityIds } from '../src/lib/world.js';
import { packTroves, encodeTroves, decodeTroves, namedContainers, fillTroves, matchOwners, restoreEnderChests } from '../src/lib/troves.js';
import { T, parse, parseAll, serialize, serializeAll, child, val } from '../src/lib/nbt.js';
import { toHex, fromHex, utf8 } from '../src/lib/bytes.js';
import { chunkKey } from '../src/lib/keys.js';
import { FIXTURE, folderFiles, copyFixture, saveInPlace } from './helpers.mjs';

const open = (dir = FIXTURE) => { const w = new World(folderFiles(dir)); w.scan(); return w; };
const P1 = toHex(utf8('player_server_11111111-2222-4333-8444-555555555555'));
const S = (n, v) => ({ n, t: T.String, v }), I = (n, v) => ({ n, t: T.Int, v }), B = (n, v) => ({ n, t: T.Byte, v });
const chest = (x, name, items = [], id = 'Chest') => ({ n: '', t: T.Compound, v: [S('id', id), I('x', x), I('y', 70), I('z', 3), S('CustomName', name), { n: 'Items', t: T.List, et: T.Compound, v: items }, B('Findable', 0)] });
const names = { [P1]: 'Mary' };
const pack = (w) => packTroves(w, (p) => names[p.key] ?? p.id);

// The old world: Mary's ender chest gets a map and a shulker box with a book and a map in it.
function oldWorld() {
  const w = open();
  const { roots, rest } = parseAll(w.get(fromHex(P1)));
  const entry = (slot, name, tag) => ({ t: T.Compound, v: [B('Count', 1), { n: 'Damage', t: T.Short, v: 0 }, S('Name', name), B('Slot', slot), B('WasPickedUp', 0), ...(tag ? [{ n: 'tag', t: T.Compound, v: tag }] : [])] });
  const map = (slot, id) => entry(slot, 'minecraft:filled_map', [{ n: 'map_uuid', t: T.Long, v: id }]);
  const book = entry(0, 'minecraft:written_book', [S('title', 'For later'), S('author', 'Mary'), { n: 'pages', t: T.List, et: T.Compound, v: [{ t: T.Compound, v: [S('photoname', ''), S('text', 'Dear Koholint')] }] }]);
  const box = entry(20, 'minecraft:undyed_shulker_box', [{ n: 'Items', t: T.List, et: T.Compound, v: [book, map(1, -104n)] }, { n: 'display', t: T.Compound, v: [S('Name', 'Keepsakes')] }]);
  child(roots[0], 'EnderChestInventory').v = child(roots[0], 'EnderChestInventory').v.filter((e) => ![19, 20].includes(val(e, 'Slot'))).concat([map(19, -103n), box]);
  w.recordChange(P1, serializeAll(roots, rest));
  return w;
}
// The new world: chests placed and named in the game, and the quilt maps not there.
function newWorld(chests) {
  const dir = copyFixture();
  const w = open(dir);
  const op = w.newOp('record', 't');
  const k = chunkKey(0, 0, 0, 0x31);
  const { roots, rest } = w.get(k) ? parseAll(w.get(k)) : { roots: [], rest: new Uint8Array(0) };
  w.setEdit(op, k, serializeAll([...roots, ...chests], rest), 't');
  w.setEdit(op, utf8('map_-103'), null, 't');
  w.setEdit(op, utf8('map_-104'), null, 't');
  saveInPlace(w, dir);
  return dir;
}
const itemsAt = (w, hex, index) => child(parseAll(w.get(fromHex(hex))).roots[index], 'Items').v;

test('an ender chest arrives in the chest with its owner\'s name, exactly as it was', () => {
  const a = oldWorld();
  const file = decodeTroves(encodeTroves(pack(a)));
  const mary = file.troves.findIndex((t) => t.name === 'Mary');
  const dir = newWorld([chest(1, 'Someone else'), chest(2, '§6Mary')]);
  const b = open(dir);
  const found = namedContainers(b).find((c) => c.name === 'Mary');
  assert.deepEqual([found.pos, found.items, found.dim], [[2, 70, 3], 0, 0]);
  const r = fillTroves(b, file, [{ trove: mary, recordKey: found.recordKey, index: found.index }], new EntityIds(b));
  assert.equal(r.items, file.troves[mary].items.length);
  saveInPlace(b, dir);

  const w = open(dir);
  const got = itemsAt(w, found.recordKey, found.index);
  const want = file.troves[mary].items.map((i) => parse(i));
  assert.equal(got.length, want.length);
  // Everything but the maps' numbers is byte for byte the same.
  const plain = (e) => JSON.stringify(e.v, (k, v) => (k === 'raw' ? undefined : typeof v === 'bigint' ? 'n' : v instanceof Uint8Array ? [...v] : v));
  got.forEach((e, i) => assert.equal(plain(e), plain(want[i])));
  const map = got.find((e) => val(e, 'Slot') === 19);
  assert.equal(w.readMap(String(val(child(map, 'tag'), 'map_uuid'))).hash, a.readMap('-103').hash, 'a map keeps its picture');
  const inner = child(child(got.find((e) => val(e, 'Slot') === 20), 'tag'), 'Items').v;
  assert.equal(val(child(inner[0], 'tag'), 'title'), 'For later');
  assert.equal(w.readMap(String(val(child(inner[1], 'tag'), 'map_uuid'))).hash, a.readMap('-104').hash, 'so does one in a shulker box');
  assert.equal(itemsAt(w, found.recordKey, found.index - 1).length, 0, 'the chest beside it is untouched');
});

test('chests with things in them are never touched, and mix-ups are refused', () => {
  const file = pack(oldWorld());
  const thing = { t: T.Compound, v: [B('Count', 1), { n: 'Damage', t: T.Short, v: 0 }, S('Name', 'minecraft:stone'), B('Slot', 0)] };
  const b = open(newWorld([chest(1, 'Mary', [thing]), chest(2, 'Barrel', [], 'Barrel')]));
  const [full, barrel] = ['Mary', 'Barrel'].map((n) => namedContainers(b).find((c) => c.name === n));
  assert.equal(full.items, 1);
  const pick = (trove, c) => ({ trove, recordKey: c.recordKey, index: c.index });
  const ids = new EntityIds(b);
  assert.throws(() => fillTroves(b, file, [pick(0, full)], ids), /already has things/);
  assert.throws(() => fillTroves(b, file, [pick(0, barrel), pick(0, full)], ids), /twice/);
  assert.equal(b.edits.size, 0);
  const r = fillTroves(b, file, [pick(0, barrel)], ids);
  b.undoOperation(r.op);
  assert.equal(b.edits.size, 0, 'and it can be undone');
  assert.throws(() => decodeTroves(utf8('no')), /kohotroves/);
});

test('people with nothing in their ender chest are named, not forgotten', () => {
  const w = open();
  const { roots, rest } = parseAll(w.get(fromHex(P1)));
  child(roots[0], 'EnderChestInventory').v = [];
  w.recordChange(P1, serializeAll(roots, rest));
  assert.ok(pack(w).empty.some((e) => e.name === 'Mary'));
});

test('ender chests are put back in the same people\'s ender chests, replacing older contents', () => {
  const a = oldWorld();
  const file = decodeTroves(encodeTroves(pack(a)));
  // Someone else had emptied theirs by the end, and someone never joined the new world.
  const P2 = '66666666-7777-4888-8999-000000000000';
  const two = file.troves.findIndex((t) => t.who.id === P2);
  file.empty.push({ name: 'Two', who: file.troves[two].who });
  file.troves.splice(two, 1);
  file.troves.push({ name: 'Newcomer', who: { id: 'nobody', msaId: null, selfSignedId: null }, items: file.troves[0].items });
  const dir = newWorld([]);
  const b = open(dir);
  const before = parseAll(b.get(fromHex(P1))).roots[0];
  const r = restoreEnderChests(b, file, new EntityIds(b));
  assert.deepEqual(r.missing, ['Newcomer']);
  // Fresh inventories don't undo it.
  saveInPlace(b, dir);
  const w = open(dir);
  const after = parseAll(w.get(fromHex(P1))).roots[0];
  const list = child(after, 'EnderChestInventory').v;
  assert.equal(list.length, 27);
  assert.deepEqual(list.map((e) => val(e, 'Slot')), Array.from({ length: 27 }, (_, i) => i));
  const mary = file.troves.find((t) => t.name === 'Mary');
  assert.equal(list.filter((e) => val(e, 'Count') > 0).length, mary.items.length);
  const map = list[19];
  assert.equal(w.readMap(String(val(child(map, 'tag'), 'map_uuid'))).hash, a.readMap('-103').hash);
  const rest = (x) => x.v.filter((c) => c.n !== 'EnderChestInventory').map((c) => toHex(serialize(c)));
  assert.deepEqual(rest(after), rest(before), 'nothing else about them changed');
  const p2 = w.players().find((p) => p.id === P2);
  assert.equal(p2.summary.enderChest.length, 0, 'an ender chest that was empty is empty here too');
  w.sendPlayersToSpawn([P1], { emptyInventory: true });
  const s = w.players().find((p) => p.key === P1).summary;
  assert.deepEqual([s.inventory.length, s.enderChest.length], [0, mary.items.length], 'emptying inventories leaves ender chests alone');
});

test('a guestbook everyone wrote in, and the quilt, cross together in one ender chest', () => {
  const a = open();
  const { roots, rest } = parseAll(a.get(fromHex(P1)));
  const words = Array.from({ length: 50 }, (_, i) => (`Page ${i + 1}. Goodbye, Koholint 💚🌻 “see you there” §6gold§r\nñ é 日本 ` + 'x'.repeat(256)).slice(0, 256));
  const entry = (slot, name, tag) => ({ t: T.Compound, v: [B('Count', 1), { n: 'Damage', t: T.Short, v: 0 }, S('Name', name), B('Slot', slot), B('WasPickedUp', 0), { n: 'tag', t: T.Compound, v: tag }] });
  const pages = { n: 'pages', t: T.List, et: T.Compound, v: words.map((t) => ({ t: T.Compound, v: [S('photoname', ''), S('text', t)] })) };
  child(roots[0], 'EnderChestInventory').v = [
    entry(0, 'minecraft:writable_book', [pages]),
    entry(1, 'minecraft:written_book', [S('title', 'The guestbook'), S('author', 'Everyone'), { n: 'generation', t: T.Int, v: 0 }, pages]),
    entry(2, 'minecraft:filled_map', [{ n: 'map_uuid', t: T.Long, v: -103n }])];
  a.recordChange(P1, serializeAll(roots, rest));
  const file = decodeTroves(encodeTroves(pack(a)));
  const dir = newWorld([]), b = open(dir);
  restoreEnderChests(b, file, new EntityIds(b));
  saveInPlace(b, dir);
  const w = open(dir), got = child(parseAll(w.get(fromHex(P1))).roots[0], 'EnderChestInventory').v;
  for (const slot of [0, 1]) assert.deepEqual(child(child(got[slot], 'tag'), 'pages').v.map((p) => val(p, 'text')), words, 'every page, word for word');
  assert.deepEqual([0, 1, 2].map((s) => val(got[s], 'Name')), ['minecraft:writable_book', 'minecraft:written_book', 'minecraft:filled_map']);
  assert.equal(val(child(got[1], 'tag'), 'title'), 'The guestbook');
  assert.equal(w.readMap(String(val(child(got[2], 'tag'), 'map_uuid'))).hash, a.readMap('-103').hash, 'and the quilt has its picture');
});

test('only one person\'s ender chest can be put back, after everyone\'s was emptied', () => {
  const a = oldWorld(), dir = newWorld([]), b = open(dir);
  const file = decodeTroves(encodeTroves(pack(a)));
  const everyone = b.players().filter((p) => p.summary).map((p) => p.key);
  b.sendPlayersToSpawn(everyone, { emptyInventory: true, emptyEnderChest: true });
  const only = matchOwners(b, file).findIndex((o) => o.name === 'Mary');
  const r = restoreEnderChests(b, file, new EntityIds(b), only);
  assert.deepEqual([r.chests, r.missing], [1, []]);
  saveInPlace(b, dir);
  const w = open(dir), mary = file.troves.find((t) => t.name === 'Mary');
  for (const p of w.players().filter((p) => p.summary)) {
    assert.equal(p.summary.enderChest.length, p.key === P1 ? mary.items.length : 0, `${p.id}'s ender chest`);
    assert.equal(p.summary.inventory.length, 0);
  }
  const got = child(parseAll(w.get(fromHex(P1))).roots[0], 'EnderChestInventory').v;
  assert.equal(w.readMap(String(val(child(got[19], 'tag'), 'map_uuid'))).hash, a.readMap('-103').hash, 'the map has its picture');
});

test('one person\'s ender chest can go to another record of theirs, and only there', () => {
  const a = oldWorld(), dir = newWorld([]), b = open(dir);
  const file = decodeTroves(encodeTroves(pack(a)));
  const other = b.players().find((p) => p.summary && p.key !== P1 && p.id !== 'local');
  const before = toHex(b.get(fromHex(P1)));
  const only = matchOwners(b, file).findIndex((o) => o.name === 'Mary');
  restoreEnderChests(b, file, new EntityIds(b), only, other.key);
  assert.throws(() => restoreEnderChests(b, file, new EntityIds(b), only, 'ff'), /isn't in this world/);
  saveInPlace(b, dir);
  const w = open(dir), mary = file.troves.find((t) => t.name === 'Mary');
  assert.equal(w.players().find((p) => p.key === other.key).summary.enderChest.length, mary.items.length);
  assert.equal(toHex(w.get(fromHex(P1))), before, 'the first record is untouched');
});
