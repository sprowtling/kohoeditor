// Carrying maps between worlds. A map is two things: the items (in frames,
// chests and pockets), which only hold a number, and one record per number
// (map_<id>) with the picture. Moving an item without its record leaves a
// blank map, so both have to travel.
//
// Copied chunks bring the records of every map in them (see World.copyChunks),
// so a wall of maps arrives still hanging. Maps can also travel on their own
// in a file (.kohomaps), and are put in a player's inventory at the other end.

import { T, child, val, parse, parseAll, serialize, serializeAll } from './nbt.js';
import { utf8, fromUtf8, fromHex, concatBytes, toBase64, fromBase64, equalBytes } from './bytes.js';
import { deflateSync, inflateSync } from '../../vendor/fflate.js';

const MAGIC = 'KOHOMAPS';
const NEEDLE = utf8('map_uuid');
const mapKey = (id) => utf8('map_' + id);

// A quick look, so records without maps needn't be read properly.
function mentionsMaps(v) {
  for (let i = v.indexOf(NEEDLE[0]); i >= 0 && i + NEEDLE.length <= v.length; i = v.indexOf(NEEDLE[0], i + 1)) {
    let j = 1;
    while (j < NEEDLE.length && v[i + j] === NEEDLE[j]) j++;
    if (j === NEEDLE.length) return true;
  }
  return false;
}

// Calls fn with every map_uuid tag under this one, however deep (a map in a
// shulker box in a chest).
function eachMapTag(tag, fn) {
  if (tag.t !== T.Compound && tag.t !== T.List) return;
  for (const c of tag.v) {
    if (tag.t === T.Compound && c.n === 'map_uuid' && c.t === T.Long) fn(c);
    else if (c.t === T.Compound || c.t === T.List) eachMapTag(c, fn);
  }
}

// Adds the ids of all maps held in a record's NBT to a set.
export function noteMaps(value, ids) {
  if (!mentionsMaps(value)) return;
  try { for (const root of parseAll(value).roots) eachMapTag(root, (c) => ids.add(String(c.v))); } catch { /* unreadable */ }
}

// The same record with its maps pointing at their new ids.
export function repointMaps(value, renamed) {
  if (!renamed.size || !mentionsMaps(value)) return value;
  let parsed;
  try { parsed = parseAll(value); } catch { return value; }
  let changed = false;
  for (const root of parsed.roots) eachMapTag(root, (c) => { const to = renamed.get(String(c.v)); if (to) { c.v = BigInt(to); changed = true; } });
  return changed ? serializeAll(parsed.roots, parsed.rest) : value;
}

// The picture records of these maps: Map(id -> record), leaving out any that have none.
export function mapRecords(world, ids) {
  const out = new Map();
  for (const id of ids) { const v = world.get(mapKey(id)); if (v) out.set(id, v); }
  return out;
}

const setTag = (root, n, t, v) => { const c = child(root, n); if (c) { c.t = t; c.v = v; } else root.v.push({ n, t, v }); };

// Writes carried map records into this world as part of an operation.
// A map that is already here, with the same picture, is used as it is. Any
// other gets a new id from a range the game won't reach: two copies of one
// world hand out the same numbers, so its old id may be, or become, someone
// else's map. lock: make sure the picture can't be drawn over.
// Returns { renamed: Map(old id -> new id), added }.
export function bringMaps(world, op, maps, ids, { lock = false } = {}) {
  const renamed = new Map();
  let added = 0;
  for (const [id, value] of maps) {
    const here = world.get(mapKey(id));
    if (here && samePicture(here, value) && (!lock || val(parse(here), 'mapLocked'))) continue;
    const root = parse(value);
    let to;
    do { to = String(ids.next().uid); } while (world.get(mapKey(to)));
    setTag(root, 'mapId', T.Long, BigInt(to));
    if (child(root, 'parentMapId')) setTag(root, 'parentMapId', T.Long, -1n); // the zoomed-out map it came from stays behind
    if (lock) setTag(root, 'mapLocked', T.Byte, 1);
    world.setEdit(op, mapKey(to), serialize(root), 'map picture');
    renamed.set(id, to);
    added++;
  }
  return { renamed, added };
}

function samePicture(a, b) {
  if (equalBytes(a, b)) return true;
  try {
    const x = child(parse(a), 'colors'), y = child(parse(b), 'colors');
    return !!x && !!y && x.v.length === y.v.length && x.v.every((n, i) => n === y.v[i]);
  } catch { return false; }
}

// ---------------------------------------------------------------------------
// Maps on their own, in a file

function findMapItem(tag, id) {
  if (tag.t === T.Compound && val(tag, 'Name') === 'minecraft:filled_map') return String(val(child(tag, 'tag'), 'map_uuid')) === id ? tag : null;
  if (tag.t === T.Compound || tag.t === T.List) for (const c of tag.v) if (c.t === T.Compound || c.t === T.List) { const f = findMapItem(c, id); if (f) return f; }
  return null;
}

// Packs maps for a file. ids: which; labels: { id: { name, notes, tag } }.
// Maps that hang together on a wall go in reading order (left to right, top
// to bottom), so they can be hung again without a jigsaw puzzle.
export function packMaps(world, ids, labels = {}) {
  const want = new Set(ids.map(String));
  const order = [];
  const seen = new Set();
  const take = (id) => { if (want.has(id) && !seen.has(id)) { seen.add(id); order.push(id); } };
  const walls = [];
  for (const m of world.murals()) {
    const tiles = [...m.tiles].sort((a, b) => a.v - b.v || a.u - b.u);
    if (!tiles.every((t) => want.has(t.mapId))) continue;
    tiles.forEach((t) => take(t.mapId));
    walls.push({ width: m.width, height: m.height, tiles: tiles.map(({ u, v, mapId, rotation }) => ({ u, v, mapId, rotation })) });
  }
  ids.forEach((id) => take(String(id)));
  const held = world.items().maps;
  const maps = [];
  for (const id of order) {
    const v = world.get(mapKey(id));
    if (!v) continue;
    // A real item for this map, as the game wrote it, to make the new one from.
    let item = null;
    for (const loc of held.get(id) ?? []) {
      const rec = world.get(fromHex(loc.recordKey ?? loc.playerKey));
      try { for (const root of parseAll(rec).roots) item ??= findMapItem(root, id); } catch { /* try the next */ }
      if (item) break;
    }
    maps.push({ id, record: v, item: item ? serialize({ ...item, n: '' }) : null, label: labels[id] ?? null });
  }
  if (!maps.length) throw new Error('None of those maps have a picture to pack.');
  return { world: world.levelName, created: Date.now(), maps, walls };
}

export function encodeMaps(pack) {
  const json = JSON.stringify({ version: 1, ...pack, maps: pack.maps.map((m) => ({ ...m, record: toBase64(m.record), item: m.item ? toBase64(m.item) : null })) });
  return concatBytes([utf8(MAGIC), deflateSync(utf8(json), { level: 6 })]);
}

export function decodeMaps(bytes) {
  if (bytes.length < MAGIC.length || fromUtf8(bytes.subarray(0, MAGIC.length)) !== MAGIC) throw new Error('That file is not a Koho Editor map file (.kohomaps).');
  const data = JSON.parse(fromUtf8(inflateSync(bytes.subarray(MAGIC.length))));
  return { ...data, maps: data.maps.map((m) => ({ ...m, record: fromBase64(m.record), item: m.item ? fromBase64(m.item) : null })) };
}

const PLACES = [['Inventory', 36], ['EnderChestInventory', 27]];
const filled = (e) => !!val(e, 'Name') && val(e, 'Name') !== 'minecraft:air' && (val(e, 'Count') ?? 0) > 0;

function freeSlots(root) {
  const out = [];
  for (const [list, size] of PLACES) {
    const used = new Set((child(root, list)?.v ?? []).filter(filled).map((e) => val(e, 'Slot')));
    for (let s = 0; s < size; s++) if (!used.has(s)) out.push([list, s]);
  }
  return out;
}

// How many empty spaces a player has for maps: { inventory, enderChest }.
export function mapRoom(world, playerKey) {
  const v = world.get(fromHex(playerKey));
  if (!v) return { inventory: 0, enderChest: 0 };
  const free = freeSlots(parseAll(v).roots[0]);
  const inventory = free.filter(([l]) => l === 'Inventory').length;
  return { inventory, enderChest: free.length - inventory };
}

// Puts packed maps in a player's empty inventory slots, then their ender
// chest, in order. All or nothing: half a quilt is worse than being asked to
// make room. Returns { op, placed, inventory, enderChest, labels }.
export function unpackMaps(world, pack, playerKey, ids) {
  const key = fromHex(playerKey);
  const value = world.get(key);
  if (!value) throw new Error('That player record no longer exists.');
  const { roots, rest } = parseAll(value);
  const root = roots[0];
  const free = freeSlots(root);
  if (free.length < pack.maps.length) throw new Error(`There are ${pack.maps.length} maps, but only ${free.length} empty spaces in that player's inventory and ender chest. Make some room, or choose someone else.`);
  const op = world.newOp('items', `${pack.maps.length} map${pack.maps.length === 1 ? '' : 's'} from ${pack.world || 'a file'}`);
  const { renamed } = bringMaps(world, op, new Map(pack.maps.map((m) => [m.id, m.record])), ids, { lock: true });
  const count = { Inventory: 0, EnderChestInventory: 0 };
  const labels = {};
  pack.maps.forEach((m, i) => {
    const [listName, slot] = free[i];
    const id = renamed.get(m.id) ?? m.id;
    if (m.label) labels[id] = m.label;
    const item = m.item ? parse(m.item) : { t: T.Compound, v: [{ n: 'Name', t: T.String, v: 'minecraft:filled_map' }, { n: 'WasPickedUp', t: T.Byte, v: 0 }] };
    setTag(item, 'Count', T.Byte, 1);
    setTag(item, 'Damage', T.Short, 6); // a locked map
    setTag(item, 'Slot', T.Byte, slot);
    let tag = child(item, 'tag');
    if (!tag) { tag = { n: 'tag', t: T.Compound, v: [] }; item.v.push(tag); }
    setTag(tag, 'map_uuid', T.Long, BigInt(id));
    let list = child(root, listName);
    if (!list) { list = { n: listName, t: T.List, et: T.Compound, v: [] }; root.v.push(list); }
    list.et = T.Compound;
    const at = list.v.findIndex((e) => val(e, 'Slot') === slot);
    const entry = { t: T.Compound, v: item.v };
    if (at >= 0) list.v[at] = entry; else list.v.push(entry);
    count[listName]++;
  });
  world.setEdit(op, key, serializeAll(roots, rest), 'maps from another world');
  return { op: op.id, placed: pack.maps.length, inventory: count.Inventory, enderChest: count.EnderChestInventory, labels };
}
