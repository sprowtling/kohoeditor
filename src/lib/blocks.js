// Copying and pasting boxes of blocks: any size, any height, not just whole
// chunks. This reads subchunks fully (every block, both layers: the second
// layer is what makes a stair "waterlogged"), and writes them back.
//
// A copy is kept the way Bedrock's own structure files (.mcstructure) keep
// one: a palette of block states and, per block, an index into it (-1 for
// "nothing here, leave the destination as it is"), x-major then y then z. So
// a copy can be saved as a .mcstructure and opened again, or used in game.

import { Reader, Writer } from './bytes.js';
import { readTag, parse, serialize, T, child, val } from './nbt.js';

// ---------------------------------------------------------------------------
// Palette entries: a block state as stored (name, states, version), kept as
// its raw NBT bytes so it's written back exactly as the game wrote it.

const latin1 = new TextDecoder('latin1');

export function paletteEntry(raw, tag = null) {
  tag ??= parse(raw);
  const name = val(tag, 'name') ?? '';
  return { raw, key: latin1.decode(raw), name, tag };
}

function entryFromTag(tag) {
  const raw = serialize({ ...tag, n: '' }).slice();
  return paletteEntry(raw, parse(raw));
}

export function blockState(name, states = [], version = 18100737) {
  return entryFromTag({ n: '', t: T.Compound, v: [{ n: 'name', t: T.String, v: name }, { n: 'states', t: T.Compound, v: states }, { n: 'version', t: T.Int, v: version }] });
}

const AIR_NAMES = new Set(['minecraft:air', 'minecraft:cave_air', 'minecraft:void_air']);
export const isAir = (e) => !e || AIR_NAMES.has(e.name);
export const isWater = (e) => !!e && (e.name === 'minecraft:water' || e.name === 'minecraft:flowing_water');

// Blocks that can share their space with water (hold a second, water layer).
const WATERLOGGABLE = /(stairs|slab|fence|wall|trapdoor|door|pane|iron_bars|chain|lantern|ladder|sign|banner|chest|barrel|campfire|candle|coral|sea_pickle|scaffolding|lightning_rod|grate|conduit|hopper|rail|button|lever|pressure_plate|leaves|frame|bell|skull|head|pot|amethyst_bud|amethyst_cluster|dripleaf|glow_lichen|sculk_vein|mangrove_roots|tripwire|hook|anvil|cauldron|lectern|grindstone|stonecutter|enchanting_table|brewing_stand|daylight_detector|comparator|repeater|bed|carpet|torch|rod)$/;
export const waterloggable = (e) => !!e && WATERLOGGABLE.test(e.name.replace(/^minecraft:/, ''));

// Blocks the world makes by itself, which a copy can leave out so only what
// people built comes along.
const NATURAL = new Set([
  'stone', 'deepslate', 'granite', 'diorite', 'andesite', 'tuff', 'calcite', 'dirt', 'grass', 'grass_block', 'coarse_dirt', 'podzol', 'mycelium',
  'dirt_with_roots', 'rooted_dirt', 'mud', 'clay', 'sand', 'red_sand', 'gravel', 'sandstone', 'red_sandstone', 'bedrock', 'netherrack', 'soul_sand', 'soul_soil',
  'basalt', 'blackstone', 'end_stone', 'water', 'flowing_water', 'lava', 'flowing_lava', 'ice', 'packed_ice', 'blue_ice', 'snow', 'snow_layer', 'powder_snow',
  'seagrass', 'kelp', 'tallgrass', 'short_grass', 'tall_grass', 'fern', 'large_fern', 'double_plant', 'deadbush', 'dead_bush', 'magma', 'obsidian',
  'dripstone_block', 'pointed_dripstone', 'moss_block', 'moss_carpet', 'sculk', 'smooth_basalt', 'crimson_nylium', 'warped_nylium', 'glow_lichen', 'vine',
  'stone_ore', 'infested_stone', 'monster_egg', 'bubble_column',
]);
export const isNatural = (e) => {
  if (!e) return false;
  const n = e.name.replace(/^minecraft:/, '');
  return NATURAL.has(n) || /_ore$/.test(n);
};

// ---------------------------------------------------------------------------
// Subchunks

// Reads a subchunk: { layers: [{ entries, idx: Uint16Array(4096) }] }, where
// entries are palette entries and idx[(x << 8) | (z << 4) | y] picks one.
// Throws for the pre-2018 format, which has no block names to copy.
export function decodeSubchunk(v) {
  const version = v[0];
  if (version !== 1 && version !== 8 && version !== 9) throw new Error('old-format');
  let p = 1, count = 1;
  if (version !== 1) { count = v[1]; p = version === 9 ? 3 : 2; }
  const dv = new DataView(v.buffer, v.byteOffset, v.byteLength);
  const layers = [];
  for (let l = 0; l < count; l++) {
    const bits = v[p++] >> 1;
    const idx = new Uint16Array(4096);
    let n;
    if (bits === 0) {
      // A single block: some writers give the palette size, some don't.
      if (v[p] === T.Compound) n = 1; else { n = dv.getInt32(p, true); p += 4; }
    } else {
      const perWord = Math.floor(32 / bits), mask = (1 << bits) - 1;
      const words = Math.ceil(4096 / perWord);
      for (let w = 0, u = 0; w < words; w++) {
        const word = dv.getUint32(p + w * 4, true);
        for (let k = 0; k < perWord && u < 4096; k++, u++) idx[u] = (word >>> (k * bits)) & mask;
      }
      p += words * 4;
      n = dv.getInt32(p, true);
      p += 4;
    }
    if (n < 1 || n > 4096) throw new Error('Bad subchunk palette');
    const r = new Reader(v, p);
    const entries = [];
    for (let i = 0; i < n; i++) {
      const start = r.pos;
      const tag = readTag(r);
      entries.push(paletteEntry(v.slice(start, r.pos), tag));
    }
    p = r.pos;
    for (let u = 0; u < 4096; u++) if (idx[u] >= n) idx[u] = 0;
    layers.push({ entries, idx });
  }
  return { layers };
}

const BITS = [1, 2, 3, 4, 5, 6, 8, 16];

// Writes a subchunk in the current format (version 9). Unused palette entries
// are dropped, and a second layer that's all air is left out.
export function encodeSubchunk(y, layers) {
  const kept = [];
  layers.forEach((layer, i) => {
    const used = new Map();
    const idx = new Uint16Array(4096);
    for (let u = 0; u < 4096; u++) {
      const e = layer.entries[layer.idx[u]];
      let k = used.get(e.key);
      if (k === undefined) { k = used.size; used.set(e.key, k); used[k] = e; }
      idx[u] = k;
    }
    const entries = [...used.keys()].map((_, k) => used[k]);
    if (i > 0 && entries.length === 1 && isAir(entries[0])) return;
    kept.push({ entries, idx });
  });
  const w = new Writer(8192);
  w.u8(9); w.u8(kept.length); w.u8(y & 0xff);
  for (const { entries, idx } of kept) {
    const bits = BITS.find((b) => (1 << b) >= entries.length);
    const perWord = Math.floor(32 / bits);
    w.u8(bits << 1);
    const words = Math.ceil(4096 / perWord);
    for (let wd = 0, u = 0; wd < words; wd++) {
      let word = 0;
      for (let k = 0; k < perWord && u < 4096; k++, u++) word |= idx[u] << (k * bits);
      w.u32(word >>> 0);
    }
    w.i32(entries.length);
    for (const e of entries) w.bytes(e.raw);
  }
  return w.result().slice();
}

// ---------------------------------------------------------------------------
// Turning a copy (a quarter turn clockwise, seen from above, per step)

const CW = { north: 'east', east: 'south', south: 'west', west: 'north' };
const turnName = (s, k) => { for (let i = 0; i < k; i++) s = CW[s] ?? s; return s; };
const FACING_INT_CW = { 2: 5, 5: 3, 3: 4, 4: 2 }; // north, east, south, west as 2, 5, 3, 4
const WEIRDO_CW = { 0: 2, 2: 1, 1: 3, 3: 0 }; // stairs: east 0, west 1, south 2, north 3
const RAIL_CW = { 0: 1, 1: 0, 2: 5, 5: 3, 3: 4, 4: 2, 6: 7, 7: 8, 8: 9, 9: 6 };
const LEVER = { north: 'east', east: 'south', south: 'west', west: 'north', up_north_south: 'up_east_west', up_east_west: 'up_north_south', down_north_south: 'down_east_west', down_east_west: 'down_north_south' };
const times = (map, v, k) => { for (let i = 0; i < k; i++) v = map[v] ?? v; return v; };

function turnState(s, k, blockName) {
  const n = s.n;
  if (s.t === T.String) {
    if (n === 'minecraft:cardinal_direction' || n === 'minecraft:facing_direction' || n === 'minecraft:block_face' || n === 'torch_facing_direction') s.v = turnName(s.v, k);
    else if (n === 'pillar_axis' || n === 'portal_axis') { if (k % 2) s.v = s.v === 'x' ? 'z' : s.v === 'z' ? 'x' : s.v; }
    else if (n === 'lever_direction') s.v = times(LEVER, s.v, k);
    return;
  }
  if (s.t !== T.Int && s.t !== T.Byte) return;
  if (n === 'facing_direction') s.v = times(FACING_INT_CW, s.v, k);
  else if (n === 'weirdo_direction') s.v = times(WEIRDO_CW, s.v, k);
  else if (n === 'direction') s.v = /trapdoor/.test(blockName) ? times(WEIRDO_CW, s.v, k) : (s.v + k) & 3;
  else if (n === 'ground_sign_direction') s.v = (s.v + 4 * k) & 15;
  else if (n === 'rail_direction') s.v = times(RAIL_CW, s.v, k);
  else if (n === 'vine_direction_bits') { let b = s.v & 15; for (let i = 0; i < k; i++) b = ((b << 1) | (b >> 3)) & 15; s.v = (s.v & ~15) | b; }
}

// A palette entry turned k quarter turns clockwise.
export function turnEntry(e, k) {
  k &= 3;
  if (!k) return e;
  const tag = parse(e.raw);
  const states = child(tag, 'states');
  if (!states || states.t !== T.Compound) return e;
  const blockName = e.name;
  let turned = false;
  for (const s of states.v) {
    const before = s.v;
    turnState(s, k, blockName);
    if (s.v !== before) { delete s.raw; turned = true; }
  }
  // Walls name their sides.
  const walls = states.v.filter((s) => /^wall_connection_type_(north|east|south|west)$/.test(s.n));
  if (walls.length) {
    const old = Object.fromEntries(walls.map((s) => [s.n.slice(21), s.v]));
    for (const s of walls) {
      const side = s.n.slice(21);
      const from = Object.keys(CW).find((d) => turnName(d, k) === side);
      if (old[from] !== undefined && old[from] !== s.v) { s.v = old[from]; turned = true; }
    }
  }
  return turned ? entryFromTag(tag) : e;
}

// Where block (x, y, z) of a box sized [sx, sy, sz] ends up after k quarter turns.
export function turnPos(x, y, z, [sx, , sz], k) {
  for (let i = 0; i < (k & 3); i++) {
    [x, z] = [sz - 1 - z, x];
    [sx, sz] = [sz, sx];
  }
  return [x, y, z];
}
export const turnedSize = ([sx, sy, sz], k) => (k & 1 ? [sz, sy, sx] : [sx, sy, sz]);

// ---------------------------------------------------------------------------
// The heightmap (first 512 bytes of a chunk's Data3D/Data2D record)
//
// 256 little-endian shorts, one per column, of the height just above the top
// block. Which of x and z comes first, and what height counts as 0, are
// worked out from the world's own chunks rather than assumed: see
// guessHeightLayout.

// columnsTop: Int16Array(256) of the top non-air block y per column, by x * 16 + z
// (or -32768 where a column is empty). Returns how well each layout explains
// the stored heights: { 'xz:0': matches, 'zx:0': ..., 'xz:64': ..., 'zx:64': ... }.
export function scoreHeightLayouts(heights, columnsTop) {
  const dv = new DataView(heights.buffer, heights.byteOffset, 512);
  const score = { 'xz:0': 0, 'zx:0': 0, 'xz:64': 0, 'zx:64': 0 };
  for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) {
    const top = columnsTop[x * 16 + z];
    if (top === -32768) continue;
    for (const order of ['xz', 'zx']) {
      const stored = dv.getInt16((order === 'xz' ? x * 16 + z : z * 16 + x) * 2, true);
      if (stored === top + 1) score[order + ':0']++;
      if (stored === top + 1 + 64) score[order + ':64']++;
    }
  }
  return score;
}

// Picks a layout from summed scores, or null when the evidence isn't clear.
export function pickHeightLayout(total, columns) {
  const ranked = Object.entries(total).sort((a, b) => b[1] - a[1]);
  const [best, second] = ranked;
  if (!columns || best[1] < columns * 0.5 || best[1] - second[1] < columns * 0.1) return null;
  const [order, base] = best[0].split(':');
  return { order, base: Number(base) };
}

// Raises the heightmap where pasted blocks now stand taller. tops: Map of
// column (x * 16 + z) -> top block y.
export function raiseHeights(record, tops, layout) {
  const out = record.slice();
  const dv = new DataView(out.buffer, out.byteOffset, 512);
  for (const [col, top] of tops) {
    const x = col >> 4, z = col & 15;
    const at = (layout.order === 'xz' ? x * 16 + z : z * 16 + x) * 2;
    const h = top + 1 + layout.base;
    if (dv.getInt16(at, true) < h) dv.setInt16(at, h, true);
  }
  return out;
}

// ---------------------------------------------------------------------------
// .mcstructure files

// clip: { size, palette (entries), l0, l1 (Int32Array or null), blockEntities: [{ index, tag }], entities: [tag] }
export function encodeMcstructure(clip, origin = [0, 0, 0]) {
  const n = clip.size[0] * clip.size[1] * clip.size[2];
  const w = new Writer(Math.max(4096, n * 10 + 4096));
  const name = (s) => { const b = new TextEncoder().encode(s); w.u16(b.length); w.bytes(b); };
  const head = (t, s) => { w.u8(t); name(s); };
  const intList = (arr) => { w.u8(T.Int); w.i32(arr.length); for (let i = 0; i < arr.length; i++) w.i32(arr[i]); };
  head(T.Compound, '');
  head(T.Int, 'format_version'); w.i32(1);
  head(T.List, 'size'); w.u8(T.Int); w.i32(3); for (const s of clip.size) w.i32(s);
  head(T.Compound, 'structure');
  head(T.List, 'block_indices'); w.u8(T.List); w.i32(2);
  intList(clip.l0);
  if (clip.l1) intList(clip.l1); else { w.u8(T.Int); w.i32(n); for (let i = 0; i < n; i++) w.i32(-1); }
  head(T.List, 'entities'); w.u8(T.Compound); w.i32(clip.entities.length);
  for (const e of clip.entities) w.bytes(serialize({ ...e, n: '' }).subarray(3)); // payload only: drop the type and empty name
  head(T.Compound, 'palette');
  head(T.Compound, 'default');
  head(T.List, 'block_palette'); w.u8(T.Compound); w.i32(clip.palette.length);
  for (const e of clip.palette) w.bytes(e.raw.subarray(3 + (e.raw[1] | (e.raw[2] << 8))));
  head(T.Compound, 'block_position_data');
  for (const be of clip.blockEntities) {
    head(T.Compound, String(be.index));
    w.bytes(serialize({ ...be.tag, n: 'block_entity_data' }));
    w.u8(0);
  }
  w.u8(0); // block_position_data
  w.u8(0); // default
  w.u8(0); // palette
  w.u8(0); // structure
  head(T.List, 'structure_world_origin'); w.u8(T.Int); w.i32(3); for (const o of origin) w.i32(o);
  w.u8(0);
  return w.result().slice();
}

// Reads a .mcstructure file into a copy. Large block lists are read straight
// into typed arrays rather than as one object per block.
export function decodeMcstructure(bytes) {
  const r = new Reader(bytes);
  const clip = { size: null, palette: [], l0: null, l1: null, blockEntities: [], entities: [], origin: null };
  const name = () => { const n = r.u16(); return new TextDecoder().decode(r.bytes(n)); };
  if (r.u8_() !== T.Compound) throw new Error('This isn\'t a structure file.');
  name();
  const skipOrRead = (t) => {
    // Reads any payload as a tag, using nbt.js.
    const sub = new Uint8Array(3 + (bytes.length - r.pos));
    sub[0] = t; sub.set(bytes.subarray(r.pos), 3);
    const rr = new Reader(sub);
    const tag = readTag(rr);
    r.pos += rr.pos - 3;
    return tag;
  };
  const readIntList = () => {
    const et = r.u8_(); const n = r.i32();
    if (et !== T.Int && n) throw new Error('Unexpected block index list.');
    const out = new Int32Array(n);
    for (let i = 0; i < n; i++) out[i] = r.i32();
    return out;
  };
  for (;;) {
    const t = r.u8_();
    if (t === T.End) break;
    const n = name();
    if (n === 'structure' && t === T.Compound) {
      for (;;) {
        const st = r.u8_();
        if (st === T.End) break;
        const sn = name();
        if (sn === 'block_indices' && st === T.List) {
          r.u8_(); const layers = r.i32();
          for (let l = 0; l < layers; l++) { const list = readIntList(); if (l === 0) clip.l0 = list; else if (l === 1) clip.l1 = list; }
        } else {
          const tag = skipOrRead(st);
          if (sn === 'entities') clip.entities = tag.v;
          else if (sn === 'palette') {
            const def = child(tag, 'default');
            clip.palette = (child(def, 'block_palette')?.v ?? []).map((e) => entryFromTag({ ...e, n: '' }));
            for (const c of child(def, 'block_position_data')?.v ?? []) {
              const be = child(c, 'block_entity_data');
              if (be) clip.blockEntities.push({ index: Number(c.n), tag: { ...be, n: '' } });
            }
          }
        }
      }
    } else {
      const tag = skipOrRead(t);
      if (n === 'size') clip.size = tag.v.map((x) => x.v);
      if (n === 'structure_world_origin') clip.origin = tag.v.map((x) => x.v);
    }
  }
  if (!clip.size || !clip.l0) throw new Error('This structure file has no blocks in it.');
  if (clip.l0.length !== clip.size[0] * clip.size[1] * clip.size[2]) throw new Error('This structure file doesn\'t add up (wrong number of blocks).');
  if (clip.l1 && clip.l1.every((i) => i < 0)) clip.l1 = null;
  return clip;
}
