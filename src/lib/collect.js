// Finding books and maps wherever they are: in players' inventories and ender
// chests, in chests and other block entities (and in shulker boxes inside
// those), and in entities (minecart chests, donkeys, dropped items...).
//
// Books have no list of their own in a Bedrock world: each book's title,
// author and pages live in the book item itself. Maps do have records
// (map_<id>), but the items pointing at them can be anywhere.

import { T, child, val, parseAll } from './nbt.js';
import { parseChunkKey, isActorKey, chunkKey } from './keys.js';
import { prettyName, stripFormatting } from './items.js';
import { fromHex, toHex, utf8 } from './bytes.js';
import { crc32 } from './crc.js';
import { HOLDS_BOOKS, HOLDS_MAPS, HOLDS_NAMED, HOLDS_TAMED, HOLDS_LOOT } from './scaninfo.js';
import { readItems } from './items.js';

const BOOKS = new Set(['minecraft:written_book', 'minecraft:writable_book']);
const MAP_ITEMS = new Set(['minecraft:filled_map']);
const FRAMES = new Set(['ItemFrame', 'GlowItemFrame']);

// A short, friendly name for a block entity's id ("Chest", "ShulkerBox"...).
function containerName(id) {
  return String(id ?? 'Block').replace(/([a-z])([A-Z])/g, '$1 $2');
}

function itemLabel(item) {
  const name = val(item, 'Name');
  const custom = val(child(item, 'tag'), 'display', 'Name');
  return custom ? `${prettyName(name)} “${stripFormatting(custom)}”` : prettyName(name);
}

function bookFrom(item, location) {
  const tag = child(item, 'tag');
  const pagesTag = child(tag, 'pages');
  const pages = pagesTag && pagesTag.t === T.List ? pagesTag.v.map((p) => (p.t === T.Compound ? val(p, 'text') ?? '' : p.t === T.String ? p.v : '')) : [];
  const written = val(item, 'Name') === 'minecraft:written_book';
  const title = written ? val(tag, 'title') ?? null : null;
  const author = written ? val(tag, 'author') ?? null : null;
  const generation = written ? val(tag, 'generation') ?? 0 : null;
  // Copies of the same book share their words; that's what groups them.
  const words = JSON.stringify([written, title, author, pages]);
  const content = `${crc32(utf8(words)).toString(16)}-${words.length}`;
  return { kind: written ? 'written' : 'writable', title, author, generation, pages, content, location };
}

// Walks an NBT tree, calling found(item, path, at) for each book or map item.
// path names the containers on the way down ("Shulker Box “Lore”", ...);
// at is where the item sits: indexes from the record's root down, so it can
// be found again to delete it.
function walk(tag, path, found, at, depth = 0) {
  if (!tag || depth > 24) return;
  if (tag.t === T.Compound) {
    const name = val(tag, 'Name');
    if (typeof name === 'string' && (BOOKS.has(name) || MAP_ITEMS.has(name))) { found(tag, path, at); return; }
    const inside = typeof name === 'string' && name ? [...path, itemLabel(tag)] : path;
    tag.v.forEach((c, i) => { if (c.t === T.Compound || c.t === T.List) walk(c, inside, found, [...at, i], depth + 1); });
  } else if (tag.t === T.List) {
    tag.v.forEach((c, i) => { if (c.t === T.Compound || c.t === T.List) walk(c, path, found, [...at, i], depth + 1); });
  }
}

const PLAYER_LISTS = { Inventory: 'inventory', EnderChestInventory: 'ender chest', Armor: 'armor', Offhand: 'offhand', PlayerUIItems: 'crafting grid' };

// world: a World (scanned). Returns { books, maps: Map(mapId -> [location]), frames }.
export function collectItems(world) {
  const books = [];
  const maps = new Map();
  const frames = [];
  const found = (location) => (item, path, at) => {
    const where = { ...location, path, at };
    const name = val(item, 'Name');
    if (BOOKS.has(name)) books.push(bookFrom(item, where));
    else {
      const id = val(child(item, 'tag'), 'map_uuid');
      if (id === undefined) return;
      const key = String(id);
      if (!maps.has(key)) maps.set(key, []);
      maps.get(key).push(where);
    }
  };

  // Players
  for (const p of world.playerKeys ?? []) {
    const v = world.get(fromHex(p.key));
    if (!v) continue;
    let root;
    try { root = parseAll(v).roots[0]; } catch { continue; }
    const dim = val(root, 'DimensionId') ?? 0;
    const pos = (child(root, 'Pos')?.v ?? []).map((x) => x.v);
    for (const [list, label] of Object.entries(PLAYER_LISTS)) {
      const li = root.v.findIndex((c) => c.n === list);
      if (li >= 0) walk(root.v[li], [], found({ kind: 'player', playerKey: p.key, list: label, dim, pos }), [0, li]);
    }
  }

  // Block entities and entities the scan found books or maps in
  for (const [hex, flags] of world.itemRecordsNow()) {
    if (!(flags & (HOLDS_BOOKS | HOLDS_MAPS))) continue;
    const key = fromHex(hex);
    const v = world.get(key);
    if (!v) continue;
    let roots;
    try { roots = parseAll(v).roots; } catch { continue; }
    const c = parseChunkKey(key);
    const dim = c ? c.dim : null;
    roots.forEach((root, ri) => {
      const id = val(root, 'id');
      const identifier = val(root, 'identifier');
      if (c && c.tag === 0x31) {
        const pos = [val(root, 'x'), val(root, 'y'), val(root, 'z')];
        const loc = { kind: 'block', container: containerName(id), dim, pos, recordKey: hex };
        if (FRAMES.has(id)) {
          const item = child(root, 'Item');
          if (item && MAP_ITEMS.has(val(item, 'Name'))) {
            const mapId = val(child(item, 'tag'), 'map_uuid');
            if (mapId !== undefined) frames.push({ dim, pos, mapId: String(mapId), rotation: val(root, 'ItemRotation') ?? 0, glow: id === 'GlowItemFrame' });
          }
        }
        walk(root, [], found(loc), [ri]);
      } else {
        // An entity: stored on its own (actorprefix) or, in older worlds, in its chunk.
        const p = (child(root, 'Pos')?.v ?? []).map((x) => x.v);
        const name = identifier ? prettyName(identifier) : containerName(id);
        const entDim = dim ?? (isActorKey(key) ? world.actorDimension(hex) : null);
        walk(root, [], found({ kind: 'entity', container: name, dim: entDim, pos: p.map((x) => Math.floor(x)), recordKey: hex }), [ri]);
      }
    });
  }
  return { books, maps, frames };
}

// ---------------------------------------------------------------------------
// Named mobs and pets

const healthOf = (root) => {
  const attrs = child(root, 'Attributes');
  const hp = attrs?.v?.find((a) => val(a, 'Name') === 'minecraft:health');
  return hp ? { current: val(hp, 'Current'), max: val(hp, 'Max') } : null;
};

// Every named or tamed mob: { name, identifier, tamed, owner (player key or
// null), ownerId, dim, pos, health, baby, sitting, saddled, chest, recordKey, index }.
export function collectMobs(world) {
  // Pets remember their owner by the owner's UniqueID in this world.
  const owners = new Map();
  for (const p of world.playerKeys ?? []) {
    const v = world.get(fromHex(p.key));
    if (!v) continue;
    try {
      const uid = val(parseAll(v).roots[0], 'UniqueID');
      if (uid !== undefined) owners.set(String(uid), p.key);
    } catch { /* skip unreadable players */ }
  }
  const mobs = [];
  for (const [hex, flags] of world.itemRecordsNow()) {
    if (!(flags & (HOLDS_NAMED | HOLDS_TAMED))) continue;
    const key = fromHex(hex);
    const v = world.get(key);
    if (!v) continue;
    let roots;
    try { roots = parseAll(v).roots; } catch { continue; }
    const c = parseChunkKey(key);
    const dim = c ? c.dim : world.actorDimension(hex);
    roots.forEach((root, index) => {
      const name = stripFormatting(val(root, 'CustomName') ?? '');
      const tamed = !!val(root, 'IsTamed');
      if (!name && !tamed) return;
      const identifier = val(root, 'identifier') ?? (val(root, 'id') !== undefined ? `id ${val(root, 'id')}` : 'unknown');
      const ownerId = val(root, 'OwnerNew');
      const ownerKey = ownerId !== undefined && ownerId !== -1n ? owners.get(String(ownerId)) ?? null : null;
      const chestItems = child(root, 'ChestItems');
      mobs.push({
        name: name || null,
        identifier,
        kind: prettyName(identifier),
        tamed,
        owner: ownerKey,
        ownerId: ownerId !== undefined && ownerId !== -1n ? String(ownerId) : null,
        dim,
        pos: (child(root, 'Pos')?.v ?? []).map((x) => Math.floor(x.v)),
        health: healthOf(root),
        baby: !!val(root, 'IsBaby'),
        sitting: !!val(root, 'Sitting'),
        saddled: !!val(root, 'Saddled'),
        chest: chestItems ? readItems(chestItems) : null,
        leashed: val(root, 'LeasherID') !== undefined && val(root, 'LeasherID') !== -1n,
        recordKey: hex,
        index,
        uid: val(root, 'UniqueID') !== undefined ? String(val(root, 'UniqueID')) : null,
      });
    });
  }
  return mobs.sort((a, b) => (a.name ?? '~').localeCompare(b.name ?? '~') || a.kind.localeCompare(b.kind));
}

// ---------------------------------------------------------------------------
// Dungeons and other generated places with loot
//
// Bedrock keeps no list of structures. But a container placed by world
// generation names its loot table until someone first opens it (then the loot
// is rolled and the name goes), and spawners are block entities that say what
// they spawn. Those two are enough to find dungeons, temples, shipwrecks and
// the rest, and to tell what kind of place each one is.

// [loot table pattern, kind of place, how far apart (in blocks) its parts can be]
const LOOT_PLACES = [
  [/simple_dungeon|monster_room/, 'Dungeon', 12],
  [/abandoned_mineshaft/, 'Mineshaft', 64],
  [/desert_pyramid/, 'Desert temple', 16],
  [/jungle_temple/, 'Jungle temple', 16],
  [/stronghold/, 'Stronghold', 80],
  [/village/, 'Village', 80],
  [/igloo/, 'Igloo', 16],
  [/shipwreck/, 'Shipwreck', 24],
  [/underwater_ruin|ocean_ruin/, 'Ocean ruins', 24],
  [/buried_treasure/, 'Buried treasure', 8],
  [/end_city/, 'End city', 64],
  [/nether_bridge/, 'Nether fortress', 80],
  [/bastion/, 'Bastion remnant', 48],
  [/woodland_mansion/, 'Woodland mansion', 48],
  [/pillager_outpost/, 'Pillager outpost', 24],
  [/ruined_portal/, 'Ruined portal', 16],
  [/ancient_city/, 'Ancient city', 72],
  [/trail_ruins/, 'Trail ruins', 32],
  [/trial_chambers/, 'Trial chambers', 48],
  [/desert_well/, 'Desert well', 8],
  [/spawn_bonus/, 'Bonus chest', 8],
];
const OTHER_PLACE = ['Loot', 16];

// What a spawner on its own says about where it is.
const SPAWNER_PLACES = { 'minecraft:cave_spider': 'Mineshaft', 'minecraft:blaze': 'Nether fortress', 'minecraft:silverfish': 'Stronghold', 'minecraft:magma_cube': 'Bastion remnant' };
const RADIUS = new Map([...LOOT_PLACES.map(([, kind, r]) => [kind, r]), [OTHER_PLACE[0], OTHER_PLACE[1]]]);

const SPAWNERS = new Set(['MobSpawner', 'TrialSpawner']);
// Block entities that keep their contents in an Items list, and how many slots each has.
export const CONTAINER_SLOTS = { Chest: 27, Barrel: 27, ShulkerBox: 27, Dispenser: 9, Dropper: 9, Hopper: 5, Furnace: 3, BlastFurnace: 3, Smoker: 3, BrewingStand: 5 };
const ENTITY_SLOTS = { 'minecraft:chest_minecart': 27, 'minecraft:hopper_minecart': 5, 'minecraft:chest_boat': 27 };

export function placeOfLoot(table) {
  for (const [re, kind] of LOOT_PLACES) if (re.test(table)) return kind;
  return OTHER_PLACE[0];
}

// A friendly name for a loot table path ("loot_tables/chests/simple_dungeon.json" -> "simple dungeon").
export function lootName(table) {
  return String(table).replace(/^.*loot_tables\//, '').replace(/\.json$/, '').replace(/^chests\//, '').replace(/[/_]/g, ' ');
}

function containerInfo(root, recordKey, index, dim, isEntity) {
  const id = isEntity ? val(root, 'identifier') : val(root, 'id');
  const pos = isEntity ? (child(root, 'Pos')?.v ?? []).map((x) => Math.floor(x.v)) : [val(root, 'x'), val(root, 'y'), val(root, 'z')];
  const slots = isEntity ? ENTITY_SLOTS[id] ?? null : CONTAINER_SLOTS[id] ?? null;
  const loot = val(root, 'LootTable');
  return {
    recordKey, index, dim, pos, entity: isEntity,
    id, name: isEntity ? prettyName(id) : containerName(id),
    customName: val(root, 'CustomName') ? stripFormatting(val(root, 'CustomName')) : null,
    loot: loot || null,
    slots,
    items: slots ? readItems(child(root, 'Items')) : [],
    paired: !isEntity && val(root, 'pairx') !== undefined,
  };
}

function spawnerInfo(root, recordKey, index, dim) {
  return {
    recordKey, index, dim, pos: [val(root, 'x'), val(root, 'y'), val(root, 'z')],
    trial: val(root, 'id') === 'TrialSpawner',
    mob: val(root, 'EntityIdentifier') || null,
  };
}

const near = (a, b, r) => Math.abs(a[0] - b[0]) <= r && Math.abs(a[1] - b[1]) <= r && Math.abs(a[2] - b[2]) <= r;

// Every place with unrolled loot or a spawner:
// [{ id, kind, dim, pos, spawners: [...], containers: [...] }], containers as containerInfo.
export function collectLoot(world) {
  const containers = [];
  const spawners = [];
  const seen = new Set();
  const remember = (recordKey, index) => { const k = recordKey + '#' + index; if (seen.has(k)) return false; seen.add(k); return true; };
  const rootsOf = (key) => {
    const v = world.get(key);
    if (!v) return null;
    try { return parseAll(v).roots; } catch { return null; }
  };

  for (const [hex, flags] of world.itemRecordsNow()) {
    if (!(flags & HOLDS_LOOT)) continue;
    const key = fromHex(hex);
    const roots = rootsOf(key);
    if (!roots) continue;
    const c = parseChunkKey(key);
    const blockEntities = c?.tag === 0x31;
    const dim = c ? c.dim : world.actorDimension(hex);
    roots.forEach((root, index) => {
      if (blockEntities && SPAWNERS.has(val(root, 'id'))) { if (remember(hex, index)) spawners.push(spawnerInfo(root, hex, index, dim)); return; }
      if (!val(root, 'LootTable')) return;
      if (remember(hex, index)) containers.push(containerInfo(root, hex, index, dim, !blockEntities));
    });
  }

  // A spawner's kind of place, from the loot nearby or else the mob it spawns.
  const spawnerKind = (s) => {
    if (s.trial) return 'Trial chambers';
    const lootNear = containers.find((c) => c.dim === s.dim && c.loot && near(c.pos, s.pos, 12));
    if (lootNear) return placeOfLoot(lootNear.loot);
    return SPAWNER_PLACES[s.mob] ?? 'Dungeon';
  };

  // Containers already opened (their loot table gone) still belong with the
  // spawner they sit beside, like the chests of a dungeon somebody raided.
  for (const s of spawners) {
    s.kind = spawnerKind(s);
    if (s.kind !== 'Dungeon') continue;
    const cx = Math.floor(s.pos[0] / 16), cz = Math.floor(s.pos[2] / 16);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const key = chunkKey(cx + dx, cz + dz, s.dim, 0x31);
      const hex = toHex(key);
      (rootsOf(key) ?? []).forEach((root, index) => {
        if (!CONTAINER_SLOTS[val(root, 'id')] || val(root, 'LootTable')) return;
        const pos = [val(root, 'x'), val(root, 'y'), val(root, 'z')];
        if (!near(pos, s.pos, 8)) return;
        if (remember(hex, index)) containers.push({ ...containerInfo(root, hex, index, s.dim, false), kind: 'Dungeon' });
      });
    }
  }
  for (const c of containers) c.kind ??= c.loot ? placeOfLoot(c.loot) : 'Loot';

  // Group the parts of each place: same kind, same dimension, close together.
  const parts = [...spawners.map((s) => ({ s })), ...containers.map((c) => ({ c }))];
  const parent = parts.map((_, i) => i);
  const find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  const cells = new Map();
  parts.forEach((p, i) => {
    const x = p.s ?? p.c;
    const r = RADIUS.get(x.kind) ?? 16;
    const cell = (a, b) => `${x.dim}|${x.kind}|${a}|${b}`;
    const gx = Math.floor(x.pos[0] / r), gz = Math.floor(x.pos[2] / r);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      for (const j of cells.get(cell(gx + dx, gz + dz)) ?? []) {
        const y = parts[j].s ?? parts[j].c;
        if (near(x.pos, y.pos, r)) parent[find(i)] = find(j);
      }
    }
    const k = cell(gx, gz);
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(i);
  });
  const groups = new Map();
  parts.forEach((p, i) => {
    const g = find(i);
    if (!groups.has(g)) groups.set(g, { spawners: [], containers: [] });
    if (p.s) groups.get(g).spawners.push(p.s); else groups.get(g).containers.push(p.c);
  });

  const places = [...groups.values()].map((g) => {
    const first = g.spawners[0] ?? g.containers[0];
    const all = [...g.spawners, ...g.containers];
    // Where a place "is": its spawner if it has one, else the middle of its containers.
    const pos = g.spawners[0]?.pos ?? [0, 1, 2].map((a) => Math.round(all.reduce((n, x) => n + x.pos[a], 0) / all.length));
    const byPos = (a, b) => a.pos[1] - b.pos[1] || a.pos[0] - b.pos[0] || a.pos[2] - b.pos[2];
    return { kind: first.kind, dim: first.dim, pos, spawners: g.spawners.sort(byPos), containers: g.containers.sort(byPos) };
  });
  places.sort((a, b) => a.kind.localeCompare(b.kind) || a.dim - b.dim || a.pos[0] - b.pos[0] || a.pos[2] - b.pos[2]);
  const ids = new Set();
  for (const p of places) {
    let id = `${p.dim}:${p.kind}:${p.pos.join(',')}`;
    for (let n = 2; ids.has(id); n++) id = `${p.dim}:${p.kind}:${p.pos.join(',')}:${n}`;
    ids.add(id);
    p.id = id;
  }
  return places;
}

