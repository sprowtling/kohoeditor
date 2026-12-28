// A Bedrock world: its database, level.dat, and the changes waiting to be saved.
//
// Changes are kept as "operations" (regenerate these chunks, paste here, edit
// this record...). Each operation remembers what it replaced, so it can be
// undone on its own, and the pending list can say what will happen in plain
// words. Nothing touches the files on disk; saving writes all current edits
// into one new database log.

import { LevelDB } from './leveldb.js';
import { parseLevelDat, serializeLevelDat, parseAll, serializeAll, parse, serialize, toPlain, child, val, T } from './nbt.js';
import {
  parseChunkKey, parseDigpKey, isActorKey, chunkKey, digpKey, actorKey, describeKey, TAG_SUBCHUNK, DIMENSIONS,
} from './keys.js';
import { summarizePlayer } from './items.js';
import { extractSurface } from './biomes.js';
import { extractScanInfo, HOLDS_BOOKS, HOLDS_MAPS } from './scaninfo.js';
import { renderChunk, blockAt } from './blockmap.js';
import { collectItems, collectMobs, collectLoot } from './collect.js';
import { copyBlocks, pasteBlocks } from './blockedit.js';
import { encodeMcstructure, decodeMcstructure, decodeSubchunk, isAir } from './blocks.js';
import { Reader, Writer, toHex, fromHex, utf8, fromUtf8, printableKey } from './bytes.js';
import { deflateSync, inflateSync } from '../../vendor/fflate.js';
import { crc32 } from './crc.js';
import { noteMaps, repointMaps, mapRecords, bringMaps } from './mapcarrier.js';

// files: { paths: string[], open(path) -> { size, read(offset, length) } | null }
// Paths use "/" and are relative to the archive or folder that was opened.
export function findWorldRoots(paths) {
  const roots = [];
  for (const p of paths) {
    if (p === 'db/CURRENT' || p.endsWith('/db/CURRENT')) roots.push(p.slice(0, -'db/CURRENT'.length));
  }
  return roots.sort((a, b) => a.length - b.length);
}

const packPart = (tag, sub) => tag + (sub === null ? 0 : (sub + 129) * 256);
const unpackPart = (p) => ({ tag: p & 255, sub: p >> 8 ? (p >> 8) - 129 : null });

const META_DICT_KEY = utf8('LevelChunkMetaDataDictionary');
const TAG_BLOCK_ENTITIES = 0x31, TAG_LEGACY_ENTITIES = 0x32, TAG_PENDING_TICKS = 0x33, TAG_RANDOM_TICKS = 0x3a, TAG_META_HASH = 0x3f;

// Flags in chunkList()
export const CHUNK_DELETED = 1, CHUNK_ENTITIES = 2, CHUNK_BLOCK_ENTITIES = 4, CHUNK_EMPTY = 8, CHUNK_PASTED = 16, CHUNK_BLOCKS_EDITED = 32;

// Calls onProgress(fraction) now and then while a long loop runs.
function progressEvery(total, onProgress) {
  if (!onProgress || total < 200) return () => {};
  const step = Math.max(1, Math.floor(total / 100));
  let i = 0;
  return () => { if (++i % step === 0) onProgress(i / total); };
}

const ITEM_LISTS = { Inventory: 'slot', EnderChestInventory: 'slot', Armor: 'index', Offhand: 'index' };

export class World {
  constructor(files, root = null) {
    const roots = findWorldRoots(files.paths);
    if (!roots.length) throw new Error('No world found. Choose a .mcworld file, or a world folder that has a db folder and level.dat inside it.');
    this.root = root ?? roots[0];
    this.roots = roots;
    this.files = files;
    this.paths = files.paths.filter((p) => p.startsWith(this.root));
    const dbPrefix = this.root + 'db/';
    this.readBytes = 0;
    const self = this;
    this.db = new LevelDB({
      names: this.paths.filter((p) => p.startsWith(dbPrefix) && !p.slice(dbPrefix.length).includes('/')).map((p) => p.slice(dbPrefix.length)),
      open(name) {
        const f = files.open(dbPrefix + name);
        if (!f) return null;
        return { size: f.size, read(off, len) { self.readBytes += len; return f.read(off, len); } };
      },
    });
    this.levelDat = null;
    const ld = files.open(this.root + 'level.dat');
    if (ld) {
      try { this.levelDat = parseLevelDat(ld.read(0, ld.size)); } catch (e) { this.levelDatError = e.message; }
    }
    const ln = files.open(this.root + 'levelname.txt');
    this.levelName = ln ? fromUtf8(ln.read(0, ln.size)).trim() : null;
    if (!this.levelName && this.levelDat) this.levelName = toPlain(this.levelDat.tag).LevelName ?? null;
    this.edits = new Map(); // hex key -> { key, value (null = delete), why, op }
    this.ops = new Map(); // id -> operation
    this.nextOp = 1;
    this.deleted = [new Map(), new Map(), new Map()]; // "x,z" -> id of the operation that deleted it
    this.recordOps = new Map(); // hex key -> its edit operation
    this.levelDatEdit = null; // { tag, op } once level.dat has been changed
    this.clipboard = null;
    this.scanned = false;
  }

  info() {
    const ld = this.levelDat ? toPlain(this.levelDat.tag) : {};
    return {
      levelName: this.levelName,
      roots: this.roots,
      root: this.root,
      seed: ld.RandomSeed !== undefined ? String(ld.RandomSeed) : null,
      spawn: ld.SpawnX !== undefined ? [ld.SpawnX, ld.SpawnY, ld.SpawnZ] : null,
      lastPlayed: ld.LastPlayed !== undefined ? Number(ld.LastPlayed) * 1000 : null,
      version: Array.isArray(ld.lastOpenedWithVersion) ? ld.lastOpenedWithVersion.slice(0, 4).join('.') : null,
      gameType: ld.GameType,
      tableCount: this.db.tableCount,
      tableBytes: this.db.totalTableBytes,
      logCount: this.db.logNumbers.length,
      pendingFromLog: this.db.mem.length,
      levelDatError: this.levelDatError ?? null,
    };
  }

  // Reads every key once to learn what is in the world.
  // summaries: optional Map of table number -> summarizeTable(table, extractScanInfo) output, made in parallel elsewhere.
  scan(onProgress, summaries = null) {
    const chunks = [new Map(), new Map(), new Map()];
    const players = [];
    const other = [];
    const itemRecords = []; // [hex key, HOLDS_* flags] for records holding books or maps
    let actors = 0, keys = 0, bytes = 0;
    const total = Math.max(this.db.totalTableBytes, 1);
    const start = this.readBytes;
    let lastReport = 0;
    const chunkAt = (dim, x, z) => {
      const m = chunks[dim] ?? (chunks[dim] = new Map());
      const id = x + ',' + z;
      let c = m.get(id);
      if (!c) { c = newChunkEntry(x, z); m.set(id, c); }
      return c;
    };
    this.db.forEachKey((k, vlen, extra) => {
      keys++;
      bytes += vlen;
      if (onProgress && !summaries && (keys & 0x3fff) === 0) {
        const done = (this.readBytes - start) / total;
        if (done - lastReport > 0.005) { lastReport = done; onProgress(Math.min(done, 1)); }
      }
      const c = parseChunkKey(k);
      if (c) {
        const ch = chunkAt(c.dim, c.x, c.z);
        ch.bytes += vlen;
        ch.parts.push(packPart(c.tag, c.sub));
        if (c.tag === TAG_BLOCK_ENTITIES) ch.blockEntities = true;
        if (c.tag === TAG_LEGACY_ENTITIES && vlen) ch.digp = true;
        if (extra && extra.length === 1) itemRecords.push([toHex(k), extra[0]]);
        // Data3D sorts before Data2D, so a chunk with both keeps the newer one.
        else if (extra && !ch.surface) ch.surface = extra.slice();
        return;
      }
      const d = parseDigpKey(k);
      if (d) {
        const ch = chunkAt(d.dim, d.x, d.z);
        ch.hasDigpKey = true;
        if (vlen) ch.digp = true;
        return;
      }
      if (isActorKey(k)) {
        actors++;
        if (extra && extra.length === 1) itemRecords.push([toHex(k), extra[0]]);
        return;
      }
      const desc = describeKey(k);
      if (desc.kind === 'player') players.push({ key: toHex(k), text: desc.text, size: vlen });
      other.push({ key: toHex(k), label: desc.label, kind: desc.kind, size: vlen });
    }, summaries, extractScanInfo);
    this.chunks = chunks;
    this.playerKeys = players;
    this.otherKeys = other;
    this.itemRecords = itemRecords;
    this.stats = { keys, bytes, actors, chunks: chunks.map((m) => m.size), itemRecords: itemRecords.length };
    this.scanned = true;
    return this.stats;
  }

  // The table files a scan has to read, biggest first (for sharing out between workers).
  tableJobs() {
    const jobs = [];
    for (const list of this.db.files) {
      if (!list) continue;
      for (const f of list) jobs.push({ number: f.number, path: this.root + 'db/' + this.db.fileName(f.number, 'ldb'), size: f.size });
    }
    return jobs.sort((a, b) => b.size - a.size);
  }

  // -------------------------------------------------------------------------
  // Reading, with pending changes applied on top

  get(key) {
    const e = this.edits.get(toHex(key));
    if (e) return e.value;
    return this.db.get(key);
  }

  record(keyHex) {
    const key = fromHex(keyHex);
    const desc = describeKey(key);
    const value = this.get(key);
    const out = { key: keyHex, printable: printableKey(key), desc, size: value ? value.length : 0, deleted: value == null, edited: this.edits.has(keyHex) };
    if (!value) return out;
    const isNbt = desc.kind === 'chunk' ? desc.nbt : desc.kind !== 'digp';
    if (isNbt && value.length) {
      try {
        const { roots, rest } = parseAll(value);
        out.nbt = roots;
        if (rest.length) out.restHex = toHex(rest.subarray(0, 4096));
      } catch (e) {
        out.nbtError = e.message;
      }
    }
    if (desc.kind === 'digp') {
      out.actorIds = [];
      for (let i = 0; i + 8 <= value.length; i += 8) out.actorIds.push(toHex(actorKey(value.subarray(i, i + 8))));
    }
    if (!out.nbt) {
      if (desc.kind === 'text' && value.length < 4096 && value.every((b) => b >= 0x20 || b === 10 || b === 13 || b === 9)) out.text = fromUtf8(value);
      out.hex = toHex(value.subarray(0, 4096));
    }
    return out;
  }

  // -------------------------------------------------------------------------
  // Operations and undo

  newOp(type, label, extra = {}) {
    const op = { id: this.nextOp++, type, label, saved: new Map(), current: new Map(), ...extra };
    this.ops.set(op.id, op);
    return op;
  }

  // Sets one database key as part of an operation, remembering what was there first.
  setEdit(op, key, value, why) {
    this.editVersion = (this.editVersion ?? 0) + 1;
    const h = toHex(key);
    if (!op.saved.has(h)) op.saved.set(h, this.edits.get(h));
    const e = { key, value, why, op: op.id };
    this.edits.set(h, e);
    op.current.set(h, e);
    return e;
  }

  // Puts back what an operation replaced, for all of its keys or just some.
  // A key is left alone if something later has changed it again.
  undoKeys(op, hexes = [...op.saved.keys()]) {
    this.editVersion = (this.editVersion ?? 0) + 1;
    for (const h of hexes) {
      if (!op.saved.has(h)) continue;
      if (this.edits.get(h) === op.current.get(h)) {
        const prev = op.saved.get(h);
        if (prev) this.edits.set(h, prev); else this.edits.delete(h);
      }
      op.saved.delete(h);
      op.current.delete(h);
    }
  }

  undoOperation(id) {
    const op = this.ops.get(id);
    if (!op) return false;
    if (op.type === 'delete') {
      const coords = [...op.byChunk.keys()].map((cid) => cid.split(',').map(Number));
      this.restoreChunks(op.dim, coords);
    } else if (op.type === 'paste') {
      this.undoKeys(op);
      for (const [cid, prev] of op.chunkPrev) {
        const m = this.chunks[op.dim];
        if (m.get(cid) !== op.chunkSet.get(cid)) continue;
        if (prev.entry) m.set(cid, prev.entry); else m.delete(cid);
        if (prev.deletedBy) {
          const dop = this.ops.get(prev.deletedBy);
          if (dop) { this.deleted[op.dim].set(cid, dop.id); dop.byChunk.set(cid, prev.deletedHexes); }
        }
      }
    } else if (op.type === 'leveldat') {
      this.levelDatEdit = null;
    } else if (op.type === 'blocks') {
      this.undoKeys(op);
      for (const [x, z, tag, sub] of op.addedParts) {
        if (!this.get(chunkKey(x, z, op.dim, tag, sub))) this.removeChunkPart(op.dim, x, z, tag, sub);
      }
    } else {
      this.undoKeys(op);
      for (const [h, o] of this.recordOps) if (o === op) this.recordOps.delete(h);
    }
    this.ops.delete(id);
    return true;
  }

  // -------------------------------------------------------------------------
  // Books and maps (see collect.js)

  // Which dimension a separately stored entity is in (its record doesn't say;
  // the chunk entity lists do). Worked out once, when first needed.
  actorDimension(hex) {
    return this.actorHome(hex)?.dim ?? null;
  }

  // The chunk whose entity list holds a separately stored entity: { dim, x, z }.
  actorHome(hex) {
    if (!this.actorHomes || this.actorHomesEdits !== this.editVersion) {
      this.actorHomes = new Map();
      this.actorHomesEdits = this.editVersion;
      this.chunks.forEach((m, dim) => {
        for (const c of m.values()) {
          if (!c.hasDigpKey) continue;
          for (const k of this.entityKeys(dim, c.x, c.z)) this.actorHomes.set(toHex(k), { dim, x: c.x, z: c.z });
        }
      });
    }
    return this.actorHomes.get(hex) ?? null;
  }

  // Records holding books, maps, or named or tamed mobs: what the scan found,
  // plus any added or changed since (a pasted chest, a pet set down...), minus deleted ones.
  itemRecordsNow() {
    if (this.itemRecordsCache && this.itemRecordsEdits === this.editVersion) return this.itemRecordsCache;
    const out = new Map(this.itemRecords ?? []);
    for (const [h, e] of this.edits) {
      if (!e.value) { out.delete(h); continue; }
      const flags = extractScanInfo(e.key, e.value);
      if (flags && flags.length === 1) out.set(h, flags[0]); else out.delete(h);
    }
    this.itemRecordsCache = [...out];
    this.itemRecordsEdits = this.editVersion;
    return this.itemRecordsCache;
  }

  // Every book and map item in the world, with where it is. Cached until something changes.
  items() {
    if (!this.itemsCache || this.itemsCacheEdits !== this.editVersion) {
      this.itemsCache = collectItems(this);
      this.itemsCacheEdits = this.editVersion;
    }
    return this.itemsCache;
  }

  // Takes items out of the world wherever they are: locations as collectItems
  // gives them (a record and the item's place in it). All in one change.
  // A dropped item (an item entity) goes as a whole; in armor and offhand the
  // slot is emptied rather than removed, so the others keep their places.
  deleteItems(locations, label) {
    const byRecord = new Map();
    for (const loc of locations) {
      const key = loc.kind === 'player' ? loc.playerKey : loc.recordKey;
      if (!key || !loc.at?.length) continue;
      if (!byRecord.has(key)) byRecord.set(key, []);
      byRecord.get(key).push(loc.at);
    }
    const op = this.newOp('items', label);
    let removed = 0;
    for (const [hex, paths] of byRecord) {
      const key = fromHex(hex);
      const value = this.get(key);
      if (!value) continue;
      const { roots, rest } = parseAll(value);
      const dropRoots = new Set();
      // Last first, so removing one doesn't shift the places of the others.
      paths.sort((a, b) => { for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return b[i] - a[i]; return b.length - a.length; });
      for (const at of paths) {
        const root = roots[at[0]];
        if (!root) continue;
        if (at.length === 2 && val(root, 'identifier') === 'minecraft:item') { dropRoots.add(at[0]); removed++; continue; }
        let parent = root;
        for (let i = 1; i < at.length - 1; i++) parent = parent?.v?.[at[i]];
        const last = at[at.length - 1];
        if (!parent?.v?.[last]) continue;
        if (parent.t === T.List && ['Armor', 'Offhand', 'Mainhand'].includes(parent.n)) parent.v[last] = emptyItem(null);
        else parent.v.splice(last, 1);
        if (parent.t === T.Compound && val(parent, 'hasBook') !== undefined && !child(parent, 'book')) setChild(parent, 'hasBook', T.Byte, 0);
        removed++;
      }
      const keep = roots.filter((_, i) => !dropRoots.has(i));
      if (isActorKey(key) && !keep.length) {
        // A separately stored entity that's gone entirely: also take it off its chunk's list.
        this.setEdit(op, key, null, 'deleted');
        const home = this.actorHome(hex);
        if (home) {
          const dk = digpKey(home.x, home.z, home.dim);
          const list = this.get(dk) ?? new Uint8Array(0);
          const kept = [];
          for (let j = 0; j + 8 <= list.length; j += 8) if (toHex(actorKey(list.subarray(j, j + 8))) !== hex) kept.push(...list.subarray(j, j + 8));
          this.setEdit(op, dk, Uint8Array.from(kept), 'deleted');
        }
      } else {
        this.setEdit(op, key, keep.length ? serializeAll(keep, rest) : null, 'items removed');
      }
    }
    if (!op.saved.size) { this.ops.delete(op.id); return { id: null, removed: 0 }; }
    return { id: op.id, removed };
  }

  // Every named or tamed mob, with its owner and where it is. Cached until something changes.
  mobs() {
    if (!this.mobsCache || this.mobsCacheEdits !== this.editVersion) {
      this.mobsCache = collectMobs(this);
      this.mobsCacheEdits = this.editVersion;
    }
    return this.mobsCache;
  }

  // The map records (map_<id>): details and a small thumbnail for each.
  mapList() {
    const out = [];
    const ids = new Set(this.otherKeys.filter((o) => o.kind === 'text' && /^map_-?\d+$/.test(o.label)).map((o) => o.label.slice(4)));
    // Maps brought in since the scan.
    for (const e of this.edits.values()) if (e.why === 'map picture') ids.add(fromUtf8(e.key).slice(4));
    for (const id of ids) {
      const m = this.readMap(id);
      if (m) { delete m.colors; out.push(m); }
    }
    return out;
  }

  // One map: its details and its 128×128 RGBA picture (colors), or null.
  readMap(id) {
    const key = utf8('map_' + id);
    const v = this.get(key);
    if (!v) return null;
    let root;
    try { root = parseAll(v).roots[0]; } catch { return null; }
    const colorsTag = child(root, 'colors');
    const w = val(root, 'width') ?? 128, h = val(root, 'height') ?? 128;
    let colors = null;
    if (colorsTag && colorsTag.v.length === w * h * 4) colors = new Uint8Array(colorsTag.v.buffer, colorsTag.v.byteOffset, colorsTag.v.length).slice();
    // A 32×32 thumbnail, and how much of the map is drawn on.
    const thumb = new Uint8Array(32 * 32 * 4);
    let drawn = 0;
    if (colors) {
      for (let i = 3; i < colors.length; i += 4) if (colors[i]) drawn++;
      const sx = w / 32, sy = h / 32;
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
        const o = ((Math.floor(y * sy) * w) + Math.floor(x * sx)) * 4;
        thumb.set(colors.subarray(o, o + 4), (y * 32 + x) * 4);
      }
    }
    return {
      id: String(id), key: toHex(key), width: w, height: h, colors, thumb,
      scale: val(root, 'scale') ?? 0,
      locked: !!val(root, 'mapLocked'),
      dim: val(root, 'dimension') ?? 0,
      center: [val(root, 'xCenter') ?? 0, val(root, 'zCenter') ?? 0],
      parent: val(root, 'parentMapId') !== undefined ? String(val(root, 'parentMapId')) : null,
      drawn: colors ? drawn / (w * h) : 0,
      hash: colors ? crc32(colors).toString(16) : null,
      edited: this.edits.has(toHex(key)),
    };
  }

  // Walls of maps in item frames, put back together. Each mural: { dim,
  // facing, width, height, tiles: [{ u, v, mapId, rotation }], pos } where u
  // runs left to right and v top to bottom as seen standing in front of it.
  murals() {
    const { frames } = this.items();
    const groups = new Map();
    for (const f of frames) {
      if (f.dim == null || f.pos.some((n) => n == null)) continue;
      const facing = this.frameFacing(f);
      const [x, y, z] = f.pos;
      // u: left to right, v: top to bottom, w: the wall's own position
      const uvw = { 2: [-x, -y, z], 3: [x, -y, z], 4: [z, -y, x], 5: [-z, -y, x], 1: [x, z, y], 0: [x, -z, y] }[facing] ?? [x, -y, z];
      const gk = `${f.dim}:${facing}:${uvw[2]}`;
      if (!groups.has(gk)) groups.set(gk, []);
      groups.get(gk).push({ ...f, facing, u: uvw[0], v: uvw[1] });
    }
    const murals = [];
    for (const list of groups.values()) {
      // Frames that touch (side by side or above/below) make one mural.
      const at = new Map(list.map((f) => [f.u + ',' + f.v, f]));
      const seen = new Set();
      for (const start of list) {
        const k0 = start.u + ',' + start.v;
        if (seen.has(k0)) continue;
        const part = [];
        const stack = [start];
        seen.add(k0);
        while (stack.length) {
          const f = stack.pop();
          part.push(f);
          for (const [du, dv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const k = (f.u + du) + ',' + (f.v + dv);
            if (at.has(k) && !seen.has(k)) { seen.add(k); stack.push(at.get(k)); }
          }
        }
        if (part.length < 2) continue;
        const u0 = Math.min(...part.map((f) => f.u)), v0 = Math.min(...part.map((f) => f.v));
        const u1 = Math.max(...part.map((f) => f.u)), v1 = Math.max(...part.map((f) => f.v));
        const xs = part.map((f) => f.pos[0]), ys = part.map((f) => f.pos[1]), zs = part.map((f) => f.pos[2]);
        murals.push({
          dim: part[0].dim, facing: part[0].facing, width: u1 - u0 + 1, height: v1 - v0 + 1,
          pos: [Math.min(...xs), Math.min(...ys), Math.min(...zs)],
          tiles: part.map((f) => ({ u: f.u - u0, v: f.v - v0, mapId: f.mapId, rotation: rotationSteps(f.rotation) })),
        });
      }
    }
    return murals.sort((a, b) => b.tiles.length - a.tiles.length);
  }

  // Which way an item frame faces, from its block's facing_direction state:
  // 0 down, 1 up, 2 north, 3 south, 4 west, 5 east.
  frameFacing(f) {
    const [x, y, z] = f.pos;
    const v = this.get(chunkKey(Math.floor(x / 16), Math.floor(z / 16), f.dim, TAG_SUBCHUNK, Math.floor(y / 16)));
    const b = v && blockAt(v, ((x % 16) + 16) % 16, ((y % 16) + 16) % 16, ((z % 16) + 16) % 16);
    const d = b?.states?.facing_direction;
    return typeof d === 'number' ? d : 3;
  }

  // -------------------------------------------------------------------------
  // Players

  players() {
    const links = new Map();
    for (const o of this.otherKeys) {
      if (o.kind !== 'playerid') continue;
      try {
        const v = this.get(fromHex(o.key));
        if (!v) continue;
        const p = toPlain(parseAll(v).roots[0]);
        if (p.ServerId) links.set(p.ServerId, { msaId: p.MsaId ?? null, selfSignedId: p.SelfSignedId ?? null, linkKey: o.text ?? o.label });
      } catch { /* not every link record parses; skip it */ }
    }
    return this.playerKeys.map((p) => {
      const v = this.get(fromHex(p.key));
      let summary = null, error = null;
      if (v) {
        try { summary = summarizePlayer(parseAll(v).roots[0]); } catch (e) { error = e.message; }
      }
      return { ...p, id: p.text === '~local_player' ? 'local' : p.text.replace(/^player_server_/, ''), link: links.get(p.text) ?? null, summary, error, deleted: !v, edited: this.edits.has(p.key) };
    });
  }

  // Puts an item in a player's slot, or empties it (item = null).
  // item: { id, count, damage, customName, enchants: [{ id, level }] }
  setItem(keyHex, listName, slot, item) {
    if (!ITEM_LISTS[listName]) throw new Error(`Unknown inventory ${listName}`);
    const key = fromHex(keyHex);
    const value = this.get(key);
    if (!value) throw new Error('That player record no longer exists.');
    const { roots, rest } = parseAll(value);
    const root = roots[0];
    let list = child(root, listName);
    if (!list) { list = { n: listName, t: T.List, et: T.Compound, v: [] }; root.v.push(list); }
    const bySlot = ITEM_LISTS[listName] === 'slot';
    let entry;
    if (bySlot) entry = list.v.find((c) => val(c, 'Slot') === slot);
    else {
      while (list.v.length <= slot) list.v.push(emptyItem(null));
      entry = list.v[slot];
    }
    if (!entry) { entry = emptyItem(slot); list.v.push(entry); }
    applyItem(entry, item, bySlot ? slot : null);
    this.recordChange(keyHex, serializeAll(roots, rest));
  }

  // -------------------------------------------------------------------------
  // Dungeons: containers and spawners in generated places (see collect.js)

  // Every place with loot not yet rolled, or a spawner. Cached until something changes.
  loot() {
    if (!this.lootCache || this.lootCacheEdits !== this.editVersion) {
      this.lootCache = collectLoot(this);
      this.lootCacheEdits = this.editVersion;
    }
    return this.lootCache;
  }

  // Changes one block entity or entity among the roots of a record, then saves the record.
  changeRoot(keyHex, index, change) {
    const value = this.get(fromHex(keyHex));
    if (!value) throw new Error('That record no longer exists.');
    const { roots, rest } = parseAll(value);
    const root = roots[index];
    if (!root || root.t !== T.Compound) throw new Error('That container is no longer there.');
    change(root);
    this.recordChange(keyHex, serializeAll(roots, rest));
  }

  // Puts an item in a container's slot (a chest, barrel, minecart chest...), or empties it.
  setContainerItem(keyHex, index, slot, item) {
    if (!Number.isInteger(slot) || slot < 0 || slot > 53) throw new Error('No such slot.');
    this.changeRoot(keyHex, index, (root) => {
      let list = child(root, 'Items');
      if (!list || list.t !== T.List) {
        root.v = root.v.filter((c) => c.n !== 'Items');
        list = { n: 'Items', t: T.List, et: T.Compound, v: [] };
        root.v.push(list);
      }
      list.et = T.Compound;
      const at = list.v.findIndex((c) => val(c, 'Slot') === slot);
      if (!item) { if (at >= 0) list.v.splice(at, 1); return; }
      const entry = at >= 0 ? list.v[at] : emptyItem(slot);
      applyItem(entry, item, slot);
      if (at < 0) list.v.push(entry);
    });
  }

  // Gives a container a loot table, rolled by the game when it's next opened,
  // or (table = null) takes it away so only what's in it stays.
  setLoot(keyHex, index, table) {
    this.changeRoot(keyHex, index, (root) => {
      root.v = root.v.filter((c) => c.n !== 'LootTable' && c.n !== 'LootTableSeed');
      if (!table) return;
      let path = String(table).trim();
      if (!/^[a-z0-9_./-]+$/.test(path)) throw new Error('Loot tables look like loot_tables/chests/simple_dungeon.json.');
      if (!path.startsWith('loot_tables/')) path = 'loot_tables/' + (path.includes('/') ? '' : 'chests/') + path;
      if (!path.endsWith('.json')) path += '.json';
      root.v.push({ n: 'LootTable', t: T.String, v: path }, { n: 'LootTableSeed', t: T.Int, v: (Math.random() * 2 ** 31) | 0 });
    });
  }

  // Changes the mob a spawner spawns.
  setSpawnerMob(keyHex, index, mob) {
    let id = String(mob ?? '').trim();
    if (!id.includes(':')) id = 'minecraft:' + id;
    if (!/^[a-z0-9_.-]+:[a-z0-9_./-]+$/.test(id)) throw new Error('Mob ids look like minecraft:zombie.');
    this.changeRoot(keyHex, index, (root) => {
      if (val(root, 'id') !== 'MobSpawner') throw new Error('That isn\'t a spawner.');
      setChild(root, 'EntityIdentifier', T.String, id);
    });
  }

  // Where a player would stand at the world spawn: on top of the highest
  // block there, or null when that spot hasn't been generated.
  spawnStandingSpot() {
    const ld = this.currentLevelDat();
    if (!ld) return null;
    const x = val(ld, 'SpawnX'), y = val(ld, 'SpawnY'), z = val(ld, 'SpawnZ');
    if (x === undefined || z === undefined) return null;
    const cx = Math.floor(x / 16), cz = Math.floor(z / 16);
    const subs = this.chunkSubs(0, cx, cz).sort((a, b) => b - a);
    const u0 = ((x - cx * 16) << 8) | ((z - cz * 16) << 4);
    for (const sub of subs) {
      const v = this.get(chunkKey(cx, cz, 0, TAG_SUBCHUNK, sub));
      if (!v) continue;
      let layer;
      try { layer = decodeSubchunk(v).layers[0]; } catch { continue; }
      for (let dy = 15; dy >= 0; dy--) {
        if (!isAir(layer.entries[layer.idx[u0 | dy]])) return { x: x + 0.5, y: sub * 16 + dy + 1, z: z + 0.5, levelDatY: y };
      }
    }
    // Not generated (or nothing there): the world's own spawn height, if it's a real one.
    return y !== undefined && y > -64 && y < 320 ? { x: x + 0.5, y, z: z + 0.5, levelDatY: y } : null;
  }

  // Puts players at the world spawn. opts: { emptyInventory, emptyEnderChest, forgetSpawnPoint }.
  // Their records (and so who they are, and the pets that are theirs) stay.
  sendPlayersToSpawn(keyHexes, { emptyInventory = false, emptyEnderChest = false, forgetSpawnPoint = true } = {}) {
    const spot = this.spawnStandingSpot();
    if (!spot) throw new Error('The world spawn hasn\'t been generated yet, so there\'s nowhere to stand. Visit it in the game first.');
    const op = this.newOp('players', '');
    let moved = 0;
    for (const hex of keyHexes) {
      const key = fromHex(hex);
      const value = this.get(key);
      if (!value) continue;
      const { roots, rest } = parseAll(value);
      const root = roots[0];
      if (!root || root.t !== T.Compound) continue;
      // A player's position is at eye height, 1.62 above their feet.
      setChild(root, 'Pos', T.List, [spot.x, spot.y + 1.62, spot.z].map((v) => ({ t: T.Float, v })));
      child(root, 'Pos').et = T.Float;
      setChild(root, 'DimensionId', T.Int, 0);
      const motion = child(root, 'Motion');
      if (motion?.t === T.List) motion.v.forEach((m) => { m.v = 0; });
      setChild(root, 'FallDistance', T.Float, 0);
      if (forgetSpawnPoint) {
        for (const c of root.v) if (/^Spawn(BlockPosition)?[XYZ]$/.test(c.n) && c.t === T.Int) c.v = -2147483648;
      }
      if (emptyInventory) {
        for (const list of ['Inventory', 'PlayerUIItems']) { const l = child(root, list); if (l?.t === T.List) l.v = []; }
        for (const list of ['Armor', 'Offhand', 'Mainhand']) { const l = child(root, list); if (l?.t === T.List) l.v = l.v.map(() => emptyItem(null)); }
      }
      if (emptyEnderChest) { const l = child(root, 'EnderChestInventory'); if (l?.t === T.List) l.v = []; }
      this.setEdit(op, key, serializeAll(roots, rest), 'sent to spawn');
      moved++;
    }
    if (!moved) { this.ops.delete(op.id); return { id: null, moved: 0, spot }; }
    op.label = `Send ${moved} player${moved === 1 ? '' : 's'} to the world spawn (${Math.floor(spot.x)}, ${spot.y}, ${Math.floor(spot.z)})${emptyInventory ? ', inventories emptied' : ''}${emptyEnderChest ? ', ender chests emptied' : ''}`;
    return { id: op.id, moved, spot };
  }

  // -------------------------------------------------------------------------
  // Chunks

  // Returns { list: Int32Array of [x, z, bytes, flags] per chunk, surface: Uint8Array of biome samples }.
  chunkList(dim) {
    const m = this.chunks?.[dim];
    if (!m) return { list: new Int32Array(0), surface: new Uint8Array(0) };
    const list = new Int32Array(m.size * 4);
    const surface = new Uint8Array(m.size * 48);
    let i = 0, s = 0;
    const deleted = this.deleted[dim];
    for (const [id, c] of m) {
      list[i++] = c.x;
      list[i++] = c.z;
      list[i++] = c.bytes;
      list[i++] = (deleted.has(id) ? CHUNK_DELETED : 0) | (c.digp ? CHUNK_ENTITIES : 0) | (c.blockEntities ? CHUNK_BLOCK_ENTITIES : 0)
        | (c.parts.length === 0 ? CHUNK_EMPTY : 0) | (c.pasted ? CHUNK_PASTED : 0) | (c.blocksEdited ? CHUNK_BLOCKS_EDITED : 0);
      if (c.surface) surface.set(c.surface, s); else surface.fill(255, s, s + 16);
      s += 48;
    }
    return { list, surface };
  }

  // Subchunk indices a chunk has (its vertical sections of blocks).
  chunkSubs(dim, x, z) {
    const c = this.chunks?.[dim]?.get(x + ',' + z);
    if (!c) return [];
    const out = [];
    for (const p of c.parts) { const { tag, sub } = unpackPart(p); if (tag === TAG_SUBCHUNK) out.push(sub); }
    return out;
  }

  // True when a chunk's blocks come from pending changes rather than the file
  // (pasted chunks), so the block map must read them through get().
  chunkFromEdits(dim, x, z) {
    const c = this.chunks?.[dim]?.get(x + ',' + z);
    return !!(c?.pasted || c?.blocksEdited);
  }

  // The chunk seen from above, for the block map (see blockmap.js).
  renderBlocks(dim, x, z) {
    try {
      return renderChunk(this.chunkSubs(dim, x, z), (s) => this.get(chunkKey(x, z, dim, TAG_SUBCHUNK, s)));
    } catch {
      return null;
    }
  }

  chunkKeys(dim, x, z) {
    const c = this.chunks?.[dim]?.get(x + ',' + z);
    if (!c) return [];
    const keys = c.parts.map((p) => { const { tag, sub } = unpackPart(p); return chunkKey(x, z, dim, tag, sub); });
    if (c.hasDigpKey) keys.push(digpKey(x, z, dim));
    return keys;
  }

  // Database keys of the separately stored entities in a chunk.
  entityKeys(dim, x, z) {
    const c = this.chunks?.[dim]?.get(x + ',' + z);
    if (!c?.hasDigpKey) return [];
    const digp = this.get(digpKey(x, z, dim));
    const out = [];
    if (digp) for (let i = 0; i + 8 <= digp.length; i += 8) out.push(actorKey(digp.subarray(i, i + 8)));
    return out;
  }

  chunkDetail(dim, x, z) {
    const keys = this.chunkKeys(dim, x, z).map((k) => {
      const d = describeKey(k);
      const v = this.get(k);
      return { key: toHex(k), label: d.label.replace(/^Chunk [^·]*· /, ''), tag: d.tag ?? null, sub: d.sub ?? null, size: v ? v.length : 0 };
    });
    const entities = this.entityKeys(dim, x, z).map((k) => {
      const v = this.get(k);
      let identifier = null;
      if (v) { try { identifier = toPlain(parseAll(v).roots[0]).identifier ?? null; } catch { /* leave unnamed */ } }
      return { key: toHex(k), identifier, size: v ? v.length : 0 };
    });
    const c = this.chunks?.[dim]?.get(x + ',' + z);
    return { dim, x, z, keys, entities, deleted: this.deleted[dim].has(x + ',' + z), pasted: !!c?.pasted };
  }

  // Marks chunks for deletion so the game regenerates them from the seed.
  // Removes block data, block entities and the chunk's entities.
  deleteChunks(dim, coords, onProgress) {
    const op = this.newOp('delete', '', { dim, byChunk: new Map() });
    const tick = progressEvery(coords.length, onProgress);
    for (const [x, z] of coords) {
      tick();
      const id = x + ',' + z;
      if (this.deleted[dim].has(id) || !this.chunks[dim].has(id)) continue;
      const hexes = [];
      for (const k of this.entityKeys(dim, x, z)) { this.setEdit(op, k, null, `entity in chunk ${x}, ${z}`); hexes.push(toHex(k)); }
      for (const k of this.chunkKeys(dim, x, z)) { this.setEdit(op, k, null, `chunk ${x}, ${z}`); hexes.push(toHex(k)); }
      this.deleted[dim].set(id, op.id);
      op.byChunk.set(id, hexes);
    }
    if (!op.byChunk.size) { this.ops.delete(op.id); return 0; }
    return op.byChunk.size;
  }

  restoreChunks(dim, coords, onProgress) {
    let n = 0;
    const tick = progressEvery(coords.length, onProgress);
    for (const [x, z] of coords) {
      tick();
      const id = x + ',' + z;
      const op = this.ops.get(this.deleted[dim].get(id));
      if (!op) continue;
      this.undoKeys(op, op.byChunk.get(id));
      op.byChunk.delete(id);
      this.deleted[dim].delete(id);
      if (!op.byChunk.size) this.ops.delete(op.id);
      n++;
    }
    return n;
  }

  // -------------------------------------------------------------------------
  // Copy and paste

  metaDictionary() {
    const v = this.get(META_DICT_KEY);
    return v ? parseMetaDictionary(v) : new Map();
  }

  // Copies chunks (with their block entities and entities) to the clipboard.
  copyChunks(dim, coords, onProgress) {
    const tick = progressEvery(coords.length, onProgress);
    const dict = this.metaDictionary();
    const chunks = [];
    const meta = new Map();
    const mapIds = new Set();
    let bytes = 0;
    for (const [x, z] of coords) {
      tick();
      const id = x + ',' + z;
      const c = this.chunks[dim].get(id);
      if (!c || this.deleted[dim].has(id) || !c.parts.length) continue;
      const records = [];
      for (const p of c.parts) {
        const { tag, sub } = unpackPart(p);
        const value = this.get(chunkKey(x, z, dim, tag, sub));
        if (!value) continue;
        records.push({ tag, sub, value });
        bytes += value.length;
        if (tag === TAG_BLOCK_ENTITIES || tag === TAG_LEGACY_ENTITIES) noteMaps(value, mapIds);
        if (tag === TAG_META_HASH && value.length === 8) {
          const h = toHex(value);
          if (dict.has(h)) meta.set(h, dict.get(h));
        }
      }
      const entities = [];
      for (const k of this.entityKeys(dim, x, z)) {
        const v = this.get(k);
        if (v) { entities.push(v); bytes += v.length; noteMaps(v, mapIds); }
      }
      chunks.push({ x, z, records, entities });
    }
    if (!chunks.length) throw new Error('None of the selected chunks have anything in them to copy.');
    this.clipboard = makeClipboard({ world: this.levelName, dim, chunks, meta, maps: mapRecords(this, mapIds), created: Date.now() });
    return clipboardInfo(this.clipboard, bytes);
  }

  clipboardInfo() { return this.clipboard ? clipboardInfo(this.clipboard) : null; }

  clipboardFile() {
    if (!this.clipboard) throw new Error('Nothing has been copied yet.');
    return encodeClipboard(this.clipboard);
  }

  // file: { size, read(offset, length) }, or a Uint8Array.
  loadClipboard(file) {
    this.clipboard = decodeClipboard(file);
    return clipboardInfo(this.clipboard);
  }

  // Pastes the clipboard so its corner chunk (smallest x and z) lands on tx, tz.
  // Destination chunks are replaced completely.
  pasteChunks(dim, tx, tz, { entities = true } = {}, onProgress) {
    const tick = progressEvery(this.clipboard?.chunks.length ?? 0, onProgress);
    const clip = this.clipboard;
    if (!clip) throw new Error('Nothing has been copied yet.');
    const dx = tx - clip.bounds.x0, dz = tz - clip.bounds.z0;
    const bx = dx * 16, bz = dz * 16;
    const op = this.newOp('paste', '', { dim, chunkPrev: new Map(), chunkSet: new Map(), at: [tx, tz], count: 0, from: clip.world });
    const ids = new EntityIds(this);
    // New ids for every entity first, so references between them can follow along.
    const uidMap = new Map();
    for (const ch of clip.chunks) {
      if (entities) for (const v of ch.entities) noteUid(v, uidMap, ids);
      for (const r of ch.records) if (r.tag === TAG_LEGACY_ENTITIES && entities) for (const root of safeRoots(r.value)) noteUidTag(root, uidMap, ids);
    }
    // The pictures of any maps in the copy, and where this world keeps them.
    const { renamed, added: mapsAdded } = bringMaps(this, op, clip.maps, ids);
    for (const ch of clip.chunks) {
      tick();
      const x = ch.x + dx, z = ch.z + dz, cid = x + ',' + z;
      // Clear whatever is at the destination.
      for (const k of this.entityKeys(dim, x, z)) this.setEdit(op, k, null, `replaced by paste at ${x}, ${z}`);
      for (const k of this.chunkKeys(dim, x, z)) this.setEdit(op, k, null, `replaced by paste at ${x}, ${z}`);
      const entry = newChunkEntry(x, z);
      entry.pasted = true;
      for (const r of ch.records) {
        if (r.tag === TAG_LEGACY_ENTITIES && !entities) continue;
        const holdsItems = r.tag === TAG_BLOCK_ENTITIES || r.tag === TAG_LEGACY_ENTITIES;
        const value = transformRecord(r.tag, holdsItems ? repointMaps(r.value, renamed) : r.value, bx, bz, uidMap);
        this.setEdit(op, chunkKey(x, z, dim, r.tag, r.sub), value, `pasted chunk ${x}, ${z}`);
        entry.parts.push(packPart(r.tag, r.sub));
        entry.bytes += value.length;
        if (r.tag === TAG_BLOCK_ENTITIES) entry.blockEntities = true;
        if (r.tag === TAG_LEGACY_ENTITIES && value.length) entry.digp = true;
        if ((r.tag === 0x2b || r.tag === 0x2d) && !entry.surface) entry.surface = extractSurface(chunkKey(x, z, dim, r.tag), value);
      }
      if (entities && ch.entities.length) {
        const keys = [];
        for (const v of ch.entities) {
          const moved = moveEntity(repointMaps(v, renamed), bx, bz, uidMap);
          if (!moved) continue;
          this.setEdit(op, actorKey(moved.key8), moved.bytes, `pasted entity at ${x}, ${z}`);
          keys.push(moved.key8);
        }
        const digp = new Uint8Array(keys.length * 8);
        keys.forEach((k, i) => digp.set(k, i * 8));
        this.setEdit(op, digpKey(x, z, dim), digp, `pasted chunk ${x}, ${z}`);
        entry.hasDigpKey = true;
        entry.digp = keys.length > 0;
      }
      const m = this.chunks[dim];
      const deletedBy = this.deleted[dim].get(cid);
      const prev = { entry: m.get(cid), deletedBy };
      if (deletedBy) {
        const dop = this.ops.get(deletedBy);
        prev.deletedHexes = dop.byChunk.get(cid);
        dop.byChunk.delete(cid); // an emptied operation stays, so undoing this paste can bring the mark back
        this.deleted[dim].delete(cid);
      }
      if (!op.chunkPrev.has(cid)) op.chunkPrev.set(cid, prev);
      m.set(cid, entry);
      op.chunkSet.set(cid, entry);
      op.count++;
    }
    // A chunk from another world may point at world settings this one lacks.
    if (clip.meta.size) {
      const dict = this.metaDictionary();
      let added = 0;
      for (const [h, nbt] of clip.meta) if (!dict.has(h)) { dict.set(h, nbt); added++; }
      if (added) this.setEdit(op, META_DICT_KEY, encodeMetaDictionary(dict), 'chunk settings for pasted chunks');
    }
    return { id: op.id, count: op.count, maps: mapsAdded };
  }

  // -------------------------------------------------------------------------
  // Boxes of blocks (see blockedit.js)

  // Notes that a chunk now has a record it didn't (a new subchunk). Returns true if it's new.
  addChunkPart(dim, x, z, tag, sub) {
    const c = this.chunks[dim]?.get(x + ',' + z);
    const p = packPart(tag, sub);
    if (!c || c.parts.includes(p)) return false;
    c.parts.push(p);
    if (tag === TAG_BLOCK_ENTITIES) c.blockEntities = true;
    return true;
  }

  removeChunkPart(dim, x, z, tag, sub) {
    const c = this.chunks[dim]?.get(x + ',' + z);
    if (c) c.parts = c.parts.filter((p) => p !== packPart(tag, sub));
  }

  // box: { x0, y0, z0, x1, y1, z1 }; opts: { leaveOutWater, leaveOutNatural, entities }
  copyBlocks(dim, box, opts, onProgress) {
    this.blockClip = copyBlocks(this, dim, box, opts, onProgress);
    return this.blockClipInfo();
  }

  blockClipInfo() {
    const c = this.blockClip;
    if (!c) return null;
    return { size: c.size, count: c.count, blockEntities: c.blockEntities.length, entities: c.entities.length, origin: c.origin, dim: c.dim, from: c.from, oldFormat: c.oldFormat ?? 0, missing: c.missing ?? 0, kinds: c.palette.length };
  }

  blockClipFile() {
    if (!this.blockClip) throw new Error('Nothing has been copied.');
    return encodeMcstructure(this.blockClip, this.blockClip.origin);
  }

  loadBlockClip(bytes, name) {
    const c = decodeMcstructure(bytes);
    c.origin ??= [0, 0, 0];
    c.from = name ?? 'a structure file';
    c.dim = null;
    c.count = 0;
    for (let i = 0; i < c.l0.length; i++) { const e = c.l0[i]; if (e >= 0 && !/^minecraft:(air|structure_void)$/.test(c.palette[e]?.name)) c.count++; }
    // Structure voids mean "leave this spot alone".
    const voids = new Set(c.palette.map((e, i) => (e.name === 'minecraft:structure_void' ? i : -1)).filter((i) => i >= 0));
    if (voids.size) for (let i = 0; i < c.l0.length; i++) if (voids.has(c.l0[i])) c.l0[i] = -1;
    this.blockClip = c;
    return this.blockClipInfo();
  }

  // at: [x, y, z] for the copy's lowest north-west corner; opts: { air, turn, entities }
  pasteBlocks(dim, at, opts, onProgress) {
    if (!this.blockClip) throw new Error('Nothing has been copied.');
    if (!at.every(Number.isInteger)) throw new Error('Choose whole-number coordinates to paste at.');
    const r = pasteBlocks(this, dim, at, this.blockClip, opts, new EntityIds(this), onProgress);
    if (r.id) { const op = this.ops.get(r.id); op.label += ` in the ${DIMENSIONS[dim]}`; }
    return r;
  }

  // -------------------------------------------------------------------------
  // Editing NBT records

  recordChange(keyHex, value, why = 'edited') {
    let op = this.recordOps.get(keyHex);
    if (!op || !this.ops.has(op.id)) {
      op = this.newOp('record', describeKey(fromHex(keyHex)).label, { key: keyHex });
      this.recordOps.set(keyHex, op);
    }
    this.setEdit(op, fromHex(keyHex), value, why);
  }

  // ops: [{ path: [rootIndex, childIndex, ...], action: 'set' | 'delete', value }]
  editRecord(keyHex, ops) {
    const key = fromHex(keyHex);
    const value = this.get(key);
    if (!value) throw new Error('That record no longer exists.');
    const { roots, rest } = parseAll(value);
    applyTreeOps(roots, ops);
    this.recordChange(keyHex, serializeAll(roots, rest));
    return this.record(keyHex);
  }

  deleteRecord(keyHex) {
    this.recordChange(keyHex, null, 'deleted');
  }

  // Deletes several records as one change (one entry in the list, one undo).
  deleteRecords(keyHexes, label) {
    const op = this.newOp('records', label);
    for (const h of keyHexes) this.setEdit(op, fromHex(h), null, 'deleted');
    return op.id;
  }

  // Undoes whatever last changed this one key.
  revertRecord(keyHex) {
    const e = this.edits.get(keyHex);
    if (!e) return;
    const op = this.ops.get(e.op);
    if (!op) { this.edits.delete(keyHex); return; }
    if (op.type === 'delete') {
      for (const [cid, hexes] of op.byChunk) {
        const i = hexes.indexOf(keyHex);
        if (i >= 0) hexes.splice(i, 1);
        if (!hexes.length) { op.byChunk.delete(cid); this.deleted[op.dim].delete(cid); }
      }
    }
    this.undoKeys(op, [keyHex]);
    if (!op.saved.size && op.type !== 'paste') this.undoOperation(op.id);
  }

  // -------------------------------------------------------------------------
  // level.dat

  currentLevelDat() {
    return this.levelDatEdit?.tag ?? this.levelDat?.tag ?? null;
  }

  editLevelDat(ops) {
    if (!this.levelDat) throw new Error('This world has no level.dat to edit.');
    const tag = parse(serialize(this.currentLevelDat())); // a fresh copy
    applyTreeOps([tag], ops);
    if (!this.levelDatEdit) this.levelDatEdit = { tag, op: this.newOp('leveldat', 'World settings (level.dat)') };
    else this.levelDatEdit.tag = tag;
    return tag;
  }

  // Education features: chemistry, balloons, glow sticks and the rest. Bedrock
  // only offers the switch when a world is made, but it's one value in level.dat.
  // (eduOffer is a different thing: 1 there makes a world Bedrock can't open.)
  setEducation(on) {
    if (!this.levelDat) throw new Error('This world has no level.dat to edit.');
    const tag = parse(serialize(this.currentLevelDat()));
    setChild(tag, 'educationFeaturesEnabled', T.Byte, on ? 1 : 0);
    if (!this.levelDatEdit) this.levelDatEdit = { tag, op: this.newOp('leveldat', 'World settings (level.dat)') };
    else this.levelDatEdit.tag = tag;
  }

  // Files to replace in the saved world: [{ path, bytes }]
  changedFiles() {
    if (!this.levelDatEdit) return [];
    const out = [{ path: this.root + 'level.dat', bytes: serializeLevelDat(this.levelDat.version, this.levelDatEdit.tag) }];
    const before = toPlain(this.levelDat.tag).LevelName;
    const after = val(this.levelDatEdit.tag, 'LevelName');
    if (after !== undefined && after !== before) out.push({ path: this.root + 'levelname.txt', bytes: utf8(after) });
    return out;
  }

  // -------------------------------------------------------------------------
  // What will be saved

  pending() {
    const chunks = this.deleted.map((m) => m.size);
    const pasted = [0, 0, 0];
    const operations = [];
    for (const op of this.ops.values()) {
      if (op.type === 'delete') {
        if (!op.byChunk.size) continue;
        operations.push({ id: op.id, type: op.type, dim: op.dim, count: op.byChunk.size, label: `Regenerate ${op.byChunk.size} chunk${op.byChunk.size === 1 ? '' : 's'} in the ${DIMENSIONS[op.dim]}` });
      } else if (op.type === 'paste') {
        pasted[op.dim] += op.count;
        operations.push({ id: op.id, type: op.type, dim: op.dim, count: op.count, at: op.at, label: `Paste ${op.count} chunk${op.count === 1 ? '' : 's'} at chunk ${op.at[0]}, ${op.at[1]} in the ${DIMENSIONS[op.dim]}${op.from && op.from !== this.levelName ? ` (from ${op.from})` : ''}` });
      } else if (op.type === 'leveldat' || op.type === 'pets' || op.type === 'blocks' || op.type === 'items' || op.type === 'players') {
        operations.push({ id: op.id, type: op.type, label: op.label });
      } else if (op.current.size) {
        const e = [...op.current.values()][0];
        operations.push({ id: op.id, type: op.type, key: op.key, label: `${e.value ? 'Changed' : 'Deleted'}: ${op.label}` });
      }
    }
    const total = this.edits.size + (this.levelDatEdit ? 1 : 0);
    return { total, chunks, pasted, operations, count: operations.length };
  }

  // The new database log files holding every pending change, ready to add to
  // db/. Yields { path, bytes } one file at a time, so a caller can hand each
  // one off (to a Blob, to disk) before the next is built.
  *changeLogFiles(maxFileBytes) {
    const ops = [...this.edits.values()].map((e) => ({ key: e.key, value: e.value }));
    for (const f of this.db.changeLogFiles(ops, maxFileBytes)) yield { path: this.root + 'db/' + f.name, bytes: f.bytes };
  }

  changeLogs(maxFileBytes) {
    return { files: [...this.changeLogFiles(maxFileBytes)], ops: this.edits.size };
  }
}

function newChunkEntry(x, z) {
  return { x, z, bytes: 0, parts: [], digp: false, blockEntities: false, hasDigpKey: false, surface: null, pasted: false };
}

function emptyItem(slot) {
  const v = [
    { n: 'Count', t: T.Byte, v: 0 }, { n: 'Damage', t: T.Short, v: 0 }, { n: 'Name', t: T.String, v: '' },
  ];
  if (slot !== null) v.push({ n: 'Slot', t: T.Byte, v: slot });
  v.push({ n: 'WasPickedUp', t: T.Byte, v: 0 });
  return { t: T.Compound, v };
}

// Fills an item entry in place, or empties it (item = null). slot: its Slot
// field, or null for lists where the position is the slot.
// item: { id, count, damage, customName, enchants: [{ id, level }] }
function applyItem(entry, item, slot) {
  if (!item) {
    const fresh = emptyItem(slot);
    entry.v = fresh.v;
  } else {
    const id = String(item.id ?? '').trim();
    if (!/^[a-z0-9_.-]+:[a-z0-9_./-]+$/.test(id)) throw new Error('Item ids look like minecraft:diamond_sword.');
    const count = Number(item.count);
    if (!Number.isInteger(count) || count < 1 || count > 64) throw new Error('The count must be a whole number from 1 to 64.');
    const damage = Number(item.damage ?? 0);
    if (!Number.isInteger(damage) || damage < 0 || damage > 32767) throw new Error('Damage must be a whole number from 0 to 32767.');
    if (val(entry, 'Name') !== id) {
      // A different item: start clean so nothing from the old one carries over.
      entry.v = entry.v.filter((c) => !['tag', 'Block', 'CanPlaceOn', 'CanDestroy'].includes(c.n));
    }
    setChild(entry, 'Name', T.String, id);
    setChild(entry, 'Count', T.Byte, count);
    setChild(entry, 'Damage', T.Short, damage);
    if (slot !== null) setChild(entry, 'Slot', T.Byte, slot);
    if (!child(entry, 'WasPickedUp')) setChild(entry, 'WasPickedUp', T.Byte, 0);
    let tag = child(entry, 'tag');
    if (!tag) { tag = { n: 'tag', t: T.Compound, v: [] }; entry.v.push(tag); }
    const enchants = (item.enchants ?? []).filter((e) => e && e.id !== '' && e.id != null);
    tag.v = tag.v.filter((c) => c.n !== 'ench');
    if (enchants.length) {
      tag.v.push({ n: 'ench', t: T.List, et: T.Compound, v: enchants.map((e) => {
        const eid = Number(e.id), lvl = Number(e.level);
        if (!Number.isInteger(eid) || eid < 0 || eid > 255) throw new Error('Unknown enchantment.');
        if (!Number.isInteger(lvl) || lvl < 1 || lvl > 255) throw new Error('Enchantment levels go from 1 to 255.');
        return { t: T.Compound, v: [{ n: 'id', t: T.Short, v: eid }, { n: 'lvl', t: T.Short, v: lvl }] };
      }) });
    }
    let display = child(tag, 'display');
    const name = (item.customName ?? '').trim();
    if (name) {
      if (!display) { display = { n: 'display', t: T.Compound, v: [] }; tag.v.push(display); }
      setChild(display, 'Name', T.String, name);
    } else if (display) {
      display.v = display.v.filter((c) => c.n !== 'Name');
      if (!display.v.length) tag.v = tag.v.filter((c) => c !== display);
    }
    if (!tag.v.length) entry.v = entry.v.filter((c) => c !== tag);
  }
}

function setChild(compound, name, t, v) {
  const c = child(compound, name);
  if (c) { c.t = t; c.v = v; delete c.raw; } else compound.v.push({ n: name, t, v });
}

function applyTreeOps(roots, ops) {
  for (const op of ops) {
    const path = op.path;
    if (op.action === 'delete') {
      const list = path.length === 1 ? roots : resolve(roots, path.slice(0, -1)).v;
      list.splice(path[path.length - 1], 1);
    } else if (op.action === 'set') {
      const tag = resolve(roots, path);
      tag.v = coerce(tag.t, op.value);
      delete tag.raw;
    } else throw new Error(`Unknown edit ${op.action}`);
  }
}

function resolve(roots, path) {
  let cur = roots[path[0]];
  for (let i = 1; i < path.length; i++) {
    if (!cur || (cur.t !== T.Compound && cur.t !== T.List)) throw new Error('Bad path');
    cur = cur.v[path[i]];
  }
  if (!cur) throw new Error('Bad path');
  return cur;
}

const LIMITS = { [T.Byte]: [-128, 127], [T.Short]: [-32768, 32767], [T.Int]: [-2147483648, 2147483647] };

function coerce(t, input) {
  const s = String(input).trim();
  switch (t) {
    case T.Byte: case T.Short: case T.Int: {
      if (!/^-?\d+$/.test(s)) throw new Error('Please enter a whole number.');
      const n = Number(s);
      const [lo, hi] = LIMITS[t];
      if (n < lo || n > hi) throw new Error(`That number must be between ${lo} and ${hi}.`);
      return n;
    }
    case T.Long: {
      if (!/^-?\d+$/.test(s)) throw new Error('Please enter a whole number.');
      const n = BigInt(s);
      if (n < -(2n ** 63n) || n >= 2n ** 63n) throw new Error('That number is too large.');
      return n;
    }
    case T.Float: case T.Double: {
      const n = Number(s);
      if (s === '' || Number.isNaN(n)) throw new Error('Please enter a number.');
      return n;
    }
    case T.String: return String(input);
    default: throw new Error('Only single values can be edited directly.');
  }
}

// ---------------------------------------------------------------------------
// The chunk settings dictionary: u32 count, then (8 byte hash, NBT compound) pairs.

export function parseMetaDictionary(v) {
  const r = new Reader(v);
  const count = r.u32();
  const out = new Map();
  for (let i = 0; i < count && r.remaining > 8; i++) {
    const h = toHex(r.bytes(8));
    const start = r.pos;
    const sub = new Reader(v, start);
    skipTag(sub);
    out.set(h, v.slice(start, sub.pos));
    r.pos = sub.pos;
  }
  return out;
}

// Moves a reader past one NBT tag without building it. (Lengths are read into
// a variable first: "r.pos += r.u16()" would lose the bytes the length used.)
function skipTag(r) {
  const t = r.u8_();
  const nameLen = r.u16();
  r.bytes(nameLen);
  skipPayload(r, t);
}

function skipPayload(r, t) {
  const skip = (n) => r.bytes(n);
  switch (t) {
    case T.Byte: skip(1); break;
    case T.Short: skip(2); break;
    case T.Int: case T.Float: skip(4); break;
    case T.Long: case T.Double: skip(8); break;
    case T.ByteArray: { const n = r.i32(); skip(n); break; }
    case T.String: { const n = r.u16(); skip(n); break; }
    case T.List: { const et = r.u8_(); const n = r.i32(); for (let i = 0; i < n; i++) skipPayload(r, et); break; }
    case T.Compound: for (;;) { const ct = r.u8_(); if (!ct) break; const n = r.u16(); skip(n); skipPayload(r, ct); } break;
    case T.IntArray: { const n = r.i32(); skip(n * 4); break; }
    case T.LongArray: { const n = r.i32(); skip(n * 8); break; }
    default: throw new Error('Bad NBT');
  }
}

export function encodeMetaDictionary(map) {
  const w = new Writer(4096);
  w.u32(map.size);
  for (const [h, nbt] of map) { w.bytes(fromHex(h)); w.bytes(nbt); }
  return w.result();
}

// ---------------------------------------------------------------------------
// Moving things to a new position

const SHIFT_INTS = new Set(['x', 'z', 'pairx', 'pairz', 'boundX', 'boundZ']);

// Shifts block positions in NBT: int x/z fields (block entities, ticks,
// double chest partners) and 3-number Pos lists (entities).
function shiftNbt(tag, bx, bz) {
  if (tag.t === T.Compound) {
    for (const c of tag.v) {
      if ((c.t === T.Int) && SHIFT_INTS.has(c.n)) {
        if (c.n === 'x' || c.n === 'pairx' || c.n === 'boundX') c.v += bx; else c.v += bz;
      } else if (c.n === 'Pos' && c.t === T.List && c.v.length === 3 && (c.et === T.Float || c.et === T.Double || c.v[0]?.t === T.Float || c.v[0]?.t === T.Double)) {
        c.v[0].v += bx;
        c.v[2].v += bz;
      } else if (c.t === T.Compound || c.t === T.List) shiftNbt(c, bx, bz);
    }
  } else if (tag.t === T.List) {
    for (const c of tag.v) if (c.t === T.Compound || c.t === T.List) shiftNbt(c, bx, bz);
  }
}

function safeRoots(value) {
  try { return parseAll(value).roots; } catch { return []; }
}

function transformRecord(tag, value, bx, bz, uidMap) {
  if (tag !== TAG_BLOCK_ENTITIES && tag !== TAG_PENDING_TICKS && tag !== TAG_RANDOM_TICKS && tag !== TAG_LEGACY_ENTITIES) return value;
  if (bx === 0 && bz === 0 && tag !== TAG_LEGACY_ENTITIES) return value;
  let parsed;
  try { parsed = parseAll(value); } catch { return value; }
  for (const root of parsed.roots) {
    shiftNbt(root, bx, bz);
    if (tag === TAG_LEGACY_ENTITIES) remapUids(root, uidMap);
  }
  return serializeAll(parsed.roots, parsed.rest);
}

// Entity ids: the game hands out ids whose top half counts game sessions
// (starting near zero). Pasted entities get ids from a range the game will
// not reach, so they can never collide with real ones.
export class EntityIds {
  constructor(world) {
    this.world = world;
    this.hi = 2000000000 + Math.floor(Math.random() * 140000000);
    this.lo = 0;
  }
  next() {
    for (;;) {
      this.lo++;
      if (this.lo > 0x7fffffff) { this.hi++; this.lo = 1; }
      const key8 = new Uint8Array(8);
      const dv = new DataView(key8.buffer);
      dv.setUint32(0, this.hi, false);
      dv.setUint32(4, this.lo, false);
      if (this.world.get(actorKey(key8))) continue;
      return { key8, uid: (BigInt(-this.hi) << 32n) + BigInt(this.lo) };
    }
  }
}

function noteUid(value, uidMap, ids) {
  for (const root of safeRoots(value)) noteUidTag(root, uidMap, ids);
}

function noteUidTag(root, uidMap, ids) {
  const uid = val(root, 'UniqueID');
  if (typeof uid === 'bigint' && !uidMap.has(uid)) uidMap.set(uid, ids.next());
}

const UID_REFS = new Set(['UniqueID', 'LeasherID', 'TargetID', 'OwnerNew', 'entityID', 'TrustedPlayer']);

function remapUids(tag, uidMap) {
  if (tag.t === T.Compound || tag.t === T.List) {
    for (const c of tag.v) {
      if (c.t === T.Long && (tag.t === T.Compound ? UID_REFS.has(c.n) : false)) {
        const m = uidMap.get(c.v);
        if (m) c.v = m.uid;
      } else if (c.t === T.Compound || c.t === T.List) remapUids(c, uidMap);
    }
  }
}

function moveEntity(value, bx, bz, uidMap) {
  let root;
  try { root = parse(value); } catch { return null; }
  const uid = val(root, 'UniqueID');
  const ids = uidMap.get(uid);
  if (!ids) return null;
  shiftNbt(root, bx, bz);
  remapUids(root, uidMap);
  const storage = child(child(child(root, 'internalComponents'), 'EntityStorageKeyComponent'), 'StorageKey');
  if (storage && storage.t === T.String) {
    storage.raw = ids.key8.slice();
    storage.v = String.fromCharCode(...ids.key8);
  }
  return { key8: ids.key8, bytes: serialize(root) };
}

// ---------------------------------------------------------------------------
// Clipboard files (.kohochunks): a small header, then the copied records, deflated.

const CLIP_MAGIC = 'KOHOCHUNKS';

function makeClipboard({ world, dim, chunks, meta, maps = new Map(), created }) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const c of chunks) { x0 = Math.min(x0, c.x); z0 = Math.min(z0, c.z); x1 = Math.max(x1, c.x); z1 = Math.max(z1, c.z); }
  return { world, dim, chunks, meta, maps, created, bounds: { x0, z0, x1, z1 } };
}

function clipboardInfo(clip, bytes) {
  let entities = 0;
  for (const c of clip.chunks) entities += c.entities.length;
  return {
    world: clip.world, dim: clip.dim, count: clip.chunks.length, entities, maps: clip.maps.size, bounds: clip.bounds, created: clip.created,
    bytes: bytes ?? clip.chunks.reduce((n, c) => n + c.records.reduce((m, r) => m + r.value.length, 0), 0),
    // Which chunks, relative to the corner, so the map can draw the paste outline.
    cells: clip.chunks.map((c) => [c.x - clip.bounds.x0, c.z - clip.bounds.z0]),
  };
}

// Version 2 files are a series of separately deflated frames, each holding a
// group of whole chunks, so neither writing nor reading ever needs one piece
// of data bigger than a frame (browsers can't hold single pieces over 2 GB).
const FRAME_HEADER = 1, FRAME_CHUNKS = 2, FRAME_META = 3, FRAME_MAPS = 4;
const FRAME_BYTES = 32 << 20;

// Returns the file as a list of parts (Uint8Arrays) to put in a Blob or join.
export function encodeClipboard(clip) {
  const parts = [];
  const head = new Uint8Array(CLIP_MAGIC.length + 4);
  head.set(utf8(CLIP_MAGIC));
  new DataView(head.buffer).setUint32(CLIP_MAGIC.length, 2, true);
  parts.push(head);
  const frame = (kind, body) => {
    const packed = deflateSync(body, { level: 6 });
    const h = new Uint8Array(5);
    h[0] = kind;
    new DataView(h.buffer).setUint32(1, packed.length, true);
    parts.push(h, packed);
  };
  frame(FRAME_HEADER, utf8(JSON.stringify({ world: clip.world, dim: clip.dim, created: clip.created, count: clip.chunks.length })));
  let w = null, n = 0;
  const flush = () => {
    if (!n) return;
    const body = w.result();
    const out = new Uint8Array(body.length + 4);
    new DataView(out.buffer).setUint32(0, n, true);
    out.set(body, 4);
    frame(FRAME_CHUNKS, out);
    w = null; n = 0;
  };
  for (const c of clip.chunks) {
    let size = 16;
    for (const r of c.records) size += 7 + r.value.length;
    for (const e of c.entities) size += 4 + e.length;
    if (!w) w = new Writer(Math.max(size, FRAME_BYTES + (1 << 20)));
    w.i32(c.x); w.i32(c.z);
    w.u32(c.records.length);
    for (const r of c.records) {
      w.u8(r.tag);
      w.u8(r.sub === null ? 0 : 1);
      w.i8(r.sub ?? 0);
      w.u32(r.value.length);
      w.bytes(r.value);
    }
    w.u32(c.entities.length);
    for (const e of c.entities) { w.u32(e.length); w.bytes(e); }
    n++;
    if (w.pos >= FRAME_BYTES) flush();
  }
  flush();
  const m = new Writer(1024);
  m.u32(clip.meta.size);
  for (const [h, nbt] of clip.meta) { m.bytes(fromHex(h)); m.u32(nbt.length); m.bytes(nbt); }
  frame(FRAME_META, m.result());
  // Map pictures, a few megabytes at a time. Older versions of the editor skip these.
  const maps = [...clip.maps];
  for (let i = 0; i < maps.length; i += 64) {
    const batch = maps.slice(i, i + 64);
    const mw = new Writer(1024 + batch.reduce((a, [, v]) => a + v.length + 32, 0));
    mw.u32(batch.length);
    for (const [id, v] of batch) { const b = utf8(id); mw.u32(b.length); mw.bytes(b); mw.u32(v.length); mw.bytes(v); }
    frame(FRAME_MAPS, mw.result());
  }
  return parts;
}

function readChunk(r) {
  const x = r.i32(), z = r.i32();
  const records = [];
  const rc = r.u32();
  for (let j = 0; j < rc; j++) {
    const tag = r.u8_();
    const hasSub = r.u8_();
    const sub = r.i8();
    records.push({ tag, sub: hasSub ? sub : null, value: r.bytes(r.u32()) });
  }
  const entities = [];
  const ec = r.u32();
  for (let j = 0; j < ec; j++) entities.push(r.bytes(r.u32()));
  return { x, z, records, entities };
}

function readMeta(r, meta) {
  const mc = r.u32();
  for (let i = 0; i < mc; i++) { const h = toHex(r.bytes(8)); meta.set(h, r.bytes(r.u32())); }
}

// file: { size, read(offset, length) } (or a Uint8Array).
export function decodeClipboard(file) {
  if (file instanceof Uint8Array) { const b = file; file = { size: b.length, read: (o, l) => b.subarray(o, o + l) }; }
  const magicLen = CLIP_MAGIC.length;
  if (file.size < magicLen + 4 || fromUtf8(file.read(0, magicLen)) !== CLIP_MAGIC) {
    throw new Error('That file is not a Koho Editor chunk file (.kohochunks).');
  }
  const version = new DataView(file.read(magicLen, 4).slice().buffer).getUint32(0, true);
  const chunks = [];
  const meta = new Map();
  const maps = new Map();
  let header;
  if (version === 1) {
    const r = new Reader(inflateSync(file.read(magicLen + 4, file.size - magicLen - 4)));
    header = JSON.parse(fromUtf8(r.bytes(r.u32())));
    const n = r.u32();
    for (let i = 0; i < n; i++) chunks.push(readChunk(r));
    readMeta(r, meta);
  } else if (version === 2) {
    let pos = magicLen + 4;
    while (pos + 5 <= file.size) {
      const h = file.read(pos, 5);
      const kind = h[0];
      const len = new DataView(h.slice().buffer).getUint32(1, true);
      const r = new Reader(inflateSync(file.read(pos + 5, len)));
      pos += 5 + len;
      if (kind === FRAME_HEADER) header = JSON.parse(fromUtf8(r.bytes(r.remaining)));
      else if (kind === FRAME_CHUNKS) { const n = r.u32(); for (let i = 0; i < n; i++) chunks.push(readChunk(r)); }
      else if (kind === FRAME_META) readMeta(r, meta);
      else if (kind === FRAME_MAPS) { const n = r.u32(); for (let i = 0; i < n; i++) { const id = fromUtf8(r.bytes(r.u32())); maps.set(id, r.bytes(r.u32())); } }
    }
    if (!header) throw new Error('That chunk file is damaged.');
  } else {
    throw new Error('That chunk file was made by a newer version of Koho Editor.');
  }
  return makeClipboard({ world: header.world, dim: header.dim, chunks, meta, maps, created: header.created });
}

// Item frame rotation (Bedrock stores degrees) to clockwise quarter turns.
function rotationSteps(deg) {
  return ((Math.round(Number(deg) / 90) % 4) + 4) % 4;
}

export { DIMENSIONS, TAG_SUBCHUNK, utf8 };
