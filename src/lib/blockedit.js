// Copying a box of blocks out of a world and pasting it into one (see
// blocks.js for the block formats). The box can be any size and start and
// end anywhere, so a ship can be lifted out without the sea and seabed
// around it, and set down on the ocean floor somewhere else.

import { chunkKey, digpKey, actorKey } from './keys.js';
import { parseAll, serializeAll, serialize, parse, child, val, T } from './nbt.js';
import { concatBytes } from './bytes.js';
import {
  decodeSubchunk, encodeSubchunk, blockState, isAir, isWater, isNatural, waterloggable,
  turnEntry, turnPos, turnedSize, scoreHeightLayouts, pickHeightLayout, raiseHeights,
} from './blocks.js';

const TAG_DATA3D = 0x2b, TAG_DATA2D = 0x2d, TAG_SUBCHUNK = 0x2f, TAG_BLOCK_ENTITIES = 0x31, TAG_LEGACY_ENTITIES = 0x32, TAG_CHECKSUMS = 0x3b;
export const DIM_HEIGHTS = [[-64, 319], [0, 127], [0, 255]];
export const MAX_BLOCKS = 64 << 20;

const index = (x, y, z, [, sy, sz]) => (x * sy + y) * sz + z;
const posOf = (root) => [val(root, 'x'), val(root, 'y'), val(root, 'z')];
const floorPos = (root) => (child(root, 'Pos')?.v ?? []).map((p) => p.v);

function entityRoots(world, dim, cx, cz) {
  const out = [];
  for (const k of world.entityKeys(dim, cx, cz)) {
    const v = world.get(k);
    if (v) { try { out.push(parse(v)); } catch { /* skip unreadable */ } }
  }
  const legacy = world.get(chunkKey(cx, cz, dim, TAG_LEGACY_ENTITIES));
  if (legacy) { try { out.push(...parseAll(legacy).roots); } catch { /* skip */ } }
  return out;
}

// box: { x0, y0, z0, x1, y1, z1 } in blocks, both corners included.
// opts: { leaveOutWater, leaveOutNatural, entities }
// Returns a copy (see blocks.js), trimmed to what's actually in it.
export function copyBlocks(world, dim, box, opts = {}, onProgress) {
  const [lo, hi] = DIM_HEIGHTS[dim] ?? DIM_HEIGHTS[0];
  const x0 = Math.min(box.x0, box.x1), x1 = Math.max(box.x0, box.x1);
  const z0 = Math.min(box.z0, box.z1), z1 = Math.max(box.z0, box.z1);
  const y0 = Math.max(lo, Math.min(box.y0, box.y1)), y1 = Math.min(hi, Math.max(box.y0, box.y1));
  const size = [x1 - x0 + 1, y1 - y0 + 1, z1 - z0 + 1];
  if (size.some((n) => !(n > 0))) throw new Error('That box has no blocks in it.');
  if (size[0] * size[1] * size[2] > MAX_BLOCKS) throw new Error(`That box is too big to copy at once (${(size[0] * size[1] * size[2]).toLocaleString()} blocks). Try a smaller one, or a narrower height range.`);
  const n = size[0] * size[1] * size[2];
  const l0 = new Int32Array(n).fill(-1);
  const l1 = new Int32Array(n).fill(-1);
  let anyL1 = false;
  const palette = [];
  const byKey = new Map();
  const add = (e) => { let i = byKey.get(e.key); if (i === undefined) { i = palette.length; palette.push(e); byKey.set(e.key, i); } return i; };
  const air = blockState('minecraft:air');
  const leaveOut = (e) => (opts.leaveOutWater && isWater(e)) || (opts.leaveOutNatural && isNatural(e));
  let oldFormat = 0, missing = 0;

  const cxs = [Math.floor(x0 / 16), Math.floor(x1 / 16)], czs = [Math.floor(z0 / 16), Math.floor(z1 / 16)];
  const total = (cxs[1] - cxs[0] + 1) * (czs[1] - czs[0] + 1);
  let done = 0;
  for (let cx = cxs[0]; cx <= cxs[1]; cx++) for (let cz = czs[0]; cz <= czs[1]; cz++) {
    onProgress?.(done++ / total);
    const id = cx + ',' + cz;
    if (!world.chunks[dim]?.has(id) || world.deleted[dim]?.has(id)) { missing++; continue; }
    const bx0 = Math.max(x0, cx * 16), bx1 = Math.min(x1, cx * 16 + 15);
    const bz0 = Math.max(z0, cz * 16), bz1 = Math.min(z1, cz * 16 + 15);
    for (let s = Math.floor(y0 / 16); s <= Math.floor(y1 / 16); s++) {
      const v = world.get(chunkKey(cx, cz, dim, TAG_SUBCHUNK, s));
      let sub = null;
      if (v) {
        try { sub = decodeSubchunk(v); } catch { oldFormat++; continue; }
      }
      // What each palette entry becomes in the copy (-1: left out).
      const map0 = sub ? sub.layers[0].entries.map((e) => (leaveOut(e) ? -1 : add(e))) : null;
      const map1 = sub?.layers[1] ? sub.layers[1].entries.map((e) => (isAir(e) || leaveOut(e) ? -1 : add(e))) : null;
      const airAt = leaveOut(air) ? -1 : add(air);
      const by0 = Math.max(y0, s * 16), by1 = Math.min(y1, s * 16 + 15);
      for (let x = bx0; x <= bx1; x++) for (let z = bz0; z <= bz1; z++) for (let y = by0; y <= by1; y++) {
        const u = ((x - cx * 16) << 8) | ((z - cz * 16) << 4) | (y - s * 16);
        const i = index(x - x0, y - y0, z - z0, size);
        l0[i] = map0 ? map0[sub.layers[0].idx[u]] : airAt;
        if (map1 && l0[i] >= 0) { const j = map1[sub.layers[1].idx[u]]; if (j >= 0) { l1[i] = j; anyL1 = true; } }
      }
    }
  }

  // Trim to the blocks that are really there (not air, not left out).
  let tx0 = Infinity, ty0 = Infinity, tz0 = Infinity, tx1 = -1, ty1 = -1, tz1 = -1;
  const solid = palette.map((e) => !isAir(e));
  for (let x = 0; x < size[0]; x++) for (let y = 0; y < size[1]; y++) for (let z = 0; z < size[2]; z++) {
    const e = l0[index(x, y, z, size)];
    if (e < 0 || !solid[e]) continue;
    if (x < tx0) tx0 = x; if (x > tx1) tx1 = x;
    if (y < ty0) ty0 = y; if (y > ty1) ty1 = y;
    if (z < tz0) tz0 = z; if (z > tz1) tz1 = z;
  }
  if (tx1 < 0) {
    if (missing === total) throw new Error('None of that box has been generated yet.');
    throw new Error('There\'s nothing in that box to copy (only air' + (opts.leaveOutWater || opts.leaveOutNatural ? ' and blocks left out' : '') + ').');
  }
  const tsize = [tx1 - tx0 + 1, ty1 - ty0 + 1, tz1 - tz0 + 1];
  const tn = tsize[0] * tsize[1] * tsize[2];
  const c0 = new Int32Array(tn), c1 = anyL1 ? new Int32Array(tn) : null;
  for (let x = 0; x < tsize[0]; x++) for (let y = 0; y < tsize[1]; y++) for (let z = 0; z < tsize[2]; z++) {
    const from = index(x + tx0, y + ty0, z + tz0, size), to = index(x, y, z, tsize);
    c0[to] = l0[from];
    if (c1) c1[to] = l1[from];
  }
  const origin = [x0 + tx0, y0 + ty0, z0 + tz0];
  const inside = (x, y, z) => x >= origin[0] && x < origin[0] + tsize[0] && y >= origin[1] && y < origin[1] + tsize[1] && z >= origin[2] && z < origin[2] + tsize[2];

  // Chests, signs and other block entities, and (if wanted) mobs, armor stands, paintings.
  const blockEntities = [], entities = [];
  for (let cx = cxs[0]; cx <= cxs[1]; cx++) for (let cz = czs[0]; cz <= czs[1]; cz++) {
    if (!world.chunks[dim]?.has(cx + ',' + cz)) continue;
    const v = world.get(chunkKey(cx, cz, dim, TAG_BLOCK_ENTITIES));
    if (v) {
      let roots = [];
      try { roots = parseAll(v).roots; } catch { /* skip */ }
      for (const root of roots) {
        const [x, y, z] = posOf(root);
        if (!inside(x, y, z)) continue;
        const i = index(x - origin[0], y - origin[1], z - origin[2], tsize);
        if (c0[i] >= 0 && solid[c0[i]]) blockEntities.push({ index: i, tag: { ...root, n: '' } });
      }
    }
    if (opts.entities) {
      for (const root of entityRoots(world, dim, cx, cz)) {
        const p = floorPos(root);
        if (p.length !== 3 || val(root, 'identifier') === 'minecraft:player') continue;
        if (inside(Math.floor(p[0]), Math.floor(p[1]), Math.floor(p[2]))) entities.push({ ...root, n: '' });
      }
    }
  }
  onProgress?.(1);
  let count = 0;
  for (let i = 0; i < tn; i++) if (c0[i] >= 0 && solid[c0[i]]) count++;
  return { size: tsize, palette, l0: c0, l1: c1, blockEntities, entities, origin, dim, from: world.levelName, count, oldFormat, missing };
}

// ---------------------------------------------------------------------------
// The heightmap layout of a world, from its own chunks (see blocks.js).

export function heightLayout(world, dim) {
  world.heightLayouts ??= new Map();
  if (world.heightLayouts.has(dim)) return world.heightLayouts.get(dim);
  const total = { 'xz:0': 0, 'zx:0': 0, 'xz:64': 0, 'zx:64': 0 };
  let columns = 0, tried = 0;
  for (const c of world.chunks[dim]?.values() ?? []) {
    if (tried >= 24 || c.pasted || c.blocksEdited) { if (tried >= 24) break; continue; }
    const hv = world.get(chunkKey(c.x, c.z, dim, TAG_DATA3D)) ?? world.get(chunkKey(c.x, c.z, dim, TAG_DATA2D));
    if (!hv || hv.length < 512) continue;
    const subs = world.chunkSubs(dim, c.x, c.z).sort((a, b) => b - a);
    if (!subs.length) continue;
    tried++;
    const tops = new Int16Array(256).fill(-32768);
    let left = 256;
    try {
      for (const s of subs) {
        const v = world.get(chunkKey(c.x, c.z, dim, TAG_SUBCHUNK, s));
        if (!v) continue;
        const sub = decodeSubchunk(v);
        const { entries, idx } = sub.layers[0];
        for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) {
          const col = x * 16 + z;
          if (tops[col] !== -32768) continue;
          for (let y = 15; y >= 0; y--) if (!isAir(entries[idx[(x << 8) | (z << 4) | y]])) { tops[col] = s * 16 + y; left--; break; }
        }
        if (!left) break;
      }
    } catch { continue; }
    const score = scoreHeightLayouts(hv, tops);
    for (const k in total) total[k] += score[k];
    columns += 256 - left;
  }
  const layout = pickHeightLayout(total, columns);
  world.heightLayouts.set(dim, layout);
  return layout;
}

// ---------------------------------------------------------------------------
// Pasting

function setLong(root, name, value) {
  const c = child(root, name);
  if (c) { c.t = T.Long; c.v = value; } else root.v.push({ n: name, t: T.Long, v: value });
}

// at: where the copy's lowest north-west corner goes, after turning.
// opts: { air: 'keep' | 'clear' | 'water', turn: quarter turns clockwise, entities }
// Returns { id, placed, outside, missing, heightmap }.
export function pasteBlocks(world, dim, at, clip, opts = {}, ids, onProgress) {
  const k = (opts.turn ?? 0) & 3;
  const air = opts.air ?? 'keep';
  const [lo, hi] = DIM_HEIGHTS[dim] ?? DIM_HEIGHTS[0];
  const size = clip.size;
  const tsize = turnedSize(size, k);
  const version = val(clip.palette.find((e) => val(e.tag, 'version') !== undefined)?.tag, 'version') ?? 18100737;
  const AIR = blockState('minecraft:air', [], version);
  const WATER = blockState('minecraft:water', [{ n: 'liquid_depth', t: T.Int, v: 0 }], version);
  const palette = clip.palette.map((e) => turnEntry(e, k));
  const op = world.newOp('blocks', '', { dim, addedParts: [] });

  // Destination subchunks, read when first needed.
  const subs = new Map();
  const getSub = (cx, cz, s) => {
    const key = cx + ',' + cz + ',' + s;
    let d = subs.get(key);
    if (d !== undefined) return d;
    const id = cx + ',' + cz;
    if (!world.chunks[dim]?.has(id) || world.deleted[dim]?.has(id)) { subs.set(key, null); return null; }
    const v = world.get(chunkKey(cx, cz, dim, TAG_SUBCHUNK, s));
    let sub;
    if (v) {
      try { sub = decodeSubchunk(v); } catch { subs.set(key, false); return false; }
    } else sub = { layers: [{ entries: [AIR], idx: new Uint16Array(4096) }], fresh: true };
    for (const l of sub.layers) l.at = new Map(l.entries.map((e, i) => [e.key, i]));
    d = { cx, cz, s, sub, dirty: false };
    subs.set(key, d);
    return d;
  };
  const slot = (layer, e) => {
    let i = layer.at.get(e.key);
    if (i === undefined) { i = layer.entries.length; layer.entries.push(e); layer.at.set(e.key, i); }
    return i;
  };
  const changed = new Map(); // chunk id -> Set of "x,y,z" that were replaced
  const tops = new Map(); // chunk id -> Map(column -> top y)
  let placed = 0, outside = 0, missing = 0, unreadable = 0;

  for (let x = 0; x < size[0]; x++) {
    onProgress?.(0.8 * x / size[0]);
    for (let y = 0; y < size[1]; y++) for (let z = 0; z < size[2]; z++) {
      const i = index(x, y, z, size);
      const e0 = clip.l0[i];
      if (e0 < 0) continue;
      let e = palette[e0];
      if (isAir(e)) { if (air === 'keep') continue; if (air === 'water') e = WATER; }
      const [rx, ry, rz] = turnPos(x, y, z, size, k);
      const wx = at[0] + rx, wy = at[1] + ry, wz = at[2] + rz;
      if (wy < lo || wy > hi) { outside++; continue; }
      const cx = Math.floor(wx / 16), cz = Math.floor(wz / 16), s = Math.floor(wy / 16);
      const d = getSub(cx, cz, s);
      if (!d) { if (d === false) unreadable++; else missing++; continue; }
      const u = ((wx - cx * 16) << 8) | ((wz - cz * 16) << 4) | (wy - s * 16);
      const layers = d.sub.layers;
      const before = layers[0].entries[layers[0].idx[u]];
      const wasWet = isWater(before) || (layers[1] && isWater(layers[1].entries[layers[1].idx[u]]));
      layers[0].idx[u] = slot(layers[0], e);
      // The second layer: water from the copy, or the water that was already
      // here when the new block can sit in water. Otherwise nothing.
      let second = clip.l1 && clip.l1[i] >= 0 ? palette[clip.l1[i]] : null;
      if (!second && wasWet && !isWater(e) && waterloggable(e)) second = WATER;
      if (isWater(e)) second = null;
      if (second || layers[1]) {
        if (!layers[1]) layers[1] = { entries: [AIR], idx: new Uint16Array(4096), at: new Map([[AIR.key, 0]]) };
        layers[1].idx[u] = slot(layers[1], second ?? AIR);
      }
      d.dirty = true;
      placed++;
      const cid = cx + ',' + cz;
      if (!changed.has(cid)) { changed.set(cid, new Set()); tops.set(cid, new Map()); }
      changed.get(cid).add(wx + ',' + wy + ',' + wz);
      if (!isAir(e)) {
        const col = (wx - cx * 16) * 16 + (wz - cz * 16);
        const t = tops.get(cid);
        if (!(t.get(col) >= wy)) t.set(col, wy);
      }
    }
  }

  // Write the subchunks back.
  for (const d of subs.values()) {
    if (!d?.dirty) continue;
    world.setEdit(op, chunkKey(d.cx, d.cz, dim, TAG_SUBCHUNK, d.s), encodeSubchunk(d.s, d.sub.layers), `blocks in chunk ${d.cx}, ${d.cz}`);
    if (d.sub.fresh && world.addChunkPart(dim, d.cx, d.cz, TAG_SUBCHUNK, d.s)) op.addedParts.push([d.cx, d.cz, TAG_SUBCHUNK, d.s]);
  }

  // Block entities: what stood where new blocks went is gone; the copy's come along.
  const moveBlock = (x, y, z) => {
    const [rx, ry, rz] = turnPos(x - clip.origin[0], y - clip.origin[1], z - clip.origin[2], size, k);
    return [at[0] + rx, at[1] + ry, at[2] + rz];
  };
  const incoming = new Map();
  for (const be of clip.blockEntities) {
    const tag = parse(serialize(be.tag));
    const x = Math.floor(be.index / (size[1] * size[2])), y = Math.floor(be.index / size[2]) % size[1], z = be.index % size[2];
    const [rx, ry, rz] = turnPos(x, y, z, size, k);
    const w = [at[0] + rx, at[1] + ry, at[2] + rz];
    const cid = Math.floor(w[0] / 16) + ',' + Math.floor(w[2] / 16);
    if (!changed.get(cid)?.has(w.join(','))) continue;
    const set = (n, v) => { const c = child(tag, n); if (c) { c.v = v; c.t = T.Int; } else tag.v.push({ n, t: T.Int, v }); };
    set('x', w[0]); set('y', w[1]); set('z', w[2]);
    if (val(tag, 'pairx') !== undefined && val(tag, 'pairz') !== undefined && clip.origin) {
      const p = moveBlock(val(tag, 'pairx'), y + clip.origin[1], val(tag, 'pairz'));
      set('pairx', p[0]); set('pairz', p[2]);
    }
    if (!incoming.has(cid)) incoming.set(cid, []);
    incoming.get(cid).push(tag);
  }
  for (const [cid, positions] of changed) {
    const [cx, cz] = cid.split(',').map(Number);
    const key = chunkKey(cx, cz, dim, TAG_BLOCK_ENTITIES);
    const v = world.get(key);
    let roots = [], rest = new Uint8Array(0);
    if (v) { try { ({ roots, rest } = parseAll(v)); } catch { /* replace an unreadable record */ } }
    const kept = roots.filter((r) => !positions.has(posOf(r).join(',')));
    const add = incoming.get(cid) ?? [];
    if (kept.length !== roots.length || add.length) {
      const all = [...kept, ...add];
      world.setEdit(op, key, all.length ? serializeAll(all, rest) : null, `block entities in chunk ${cx}, ${cz}`);
      if (all.length && world.addChunkPart(dim, cx, cz, TAG_BLOCK_ENTITIES, null)) op.addedParts.push([cx, cz, TAG_BLOCK_ENTITIES, null]);
    }
    // Old worlds keep checksums of each subchunk; changed blocks would fail them.
    if (world.get(chunkKey(cx, cz, dim, TAG_CHECKSUMS))) world.setEdit(op, chunkKey(cx, cz, dim, TAG_CHECKSUMS), null, `checksums of chunk ${cx}, ${cz}`);
    world.chunks[dim].get(cid).blocksEdited = true;
  }
  onProgress?.(0.9);

  // The heightmap, where this world's layout could be worked out.
  const layout = changed.size ? heightLayout(world, dim) : null;
  if (layout) {
    for (const [cid, t] of tops) {
      if (!t.size) continue;
      const [cx, cz] = cid.split(',').map(Number);
      for (const tag of [TAG_DATA3D, TAG_DATA2D]) {
        const key = chunkKey(cx, cz, dim, tag);
        const v = world.get(key);
        if (v && v.length >= 512) { world.setEdit(op, key, raiseHeights(v, t, layout), `heightmap of chunk ${cx}, ${cz}`); break; }
      }
    }
  }

  // Entities that came with the copy.
  let entities = 0;
  if (opts.entities && clip.entities.length) {
    const sameWorld = clip.from === world.levelName && clip.dim === dim;
    for (const e of clip.entities) {
      const root = parse(serialize(e));
      const pos = child(root, 'Pos');
      if (!pos || pos.v.length !== 3) continue;
      let fx = pos.v[0].v - clip.origin[0], fy = pos.v[1].v - clip.origin[1], fz = pos.v[2].v - clip.origin[2];
      let [sx, , sz] = size;
      for (let t = 0; t < k; t++) { [fx, fz] = [sz - fz, fx]; [sx, sz] = [sz, sx]; }
      const w = [at[0] + fx, at[1] + fy, at[2] + fz];
      const cx = Math.floor(w[0] / 16), cz = Math.floor(w[2] / 16);
      const chunk = world.chunks[dim]?.get(cx + ',' + cz);
      if (!chunk || world.deleted[dim]?.has(cx + ',' + cz)) continue;
      pos.v.forEach((p, a) => { p.v = w[a]; });
      const rot = child(root, 'Rotation');
      if (rot?.v?.length) rot.v[0].v = ((rot.v[0].v + 90 * k + 180) % 360 + 360) % 360 - 180;
      const dir = child(root, 'Direction');
      if (dir && (dir.t === T.Byte || dir.t === T.Int)) dir.v = (dir.v + k) & 3;
      const fresh = ids.next();
      setLong(root, 'UniqueID', fresh.uid);
      if (child(root, 'LeasherID')) setLong(root, 'LeasherID', -1n);
      if (!sameWorld && child(root, 'OwnerNew')) setLong(root, 'OwnerNew', -1n);
      root.v = root.v.filter((c) => c.n !== 'LinksTag');
      let internal = child(root, 'internalComponents');
      if (!internal) { internal = { n: 'internalComponents', t: T.Compound, v: [] }; root.v.push(internal); }
      let sk = child(internal, 'EntityStorageKeyComponent');
      if (!sk) { sk = { n: 'EntityStorageKeyComponent', t: T.Compound, v: [] }; internal.v.push(sk); }
      const keyVal = { n: 'StorageKey', t: T.String, v: String.fromCharCode(...fresh.key8), raw: fresh.key8.slice() };
      const keyTag = child(sk, 'StorageKey');
      if (keyTag) Object.assign(keyTag, keyVal); else sk.v.push(keyVal);
      world.setEdit(op, actorKey(fresh.key8), serialize({ ...root, n: '' }), 'pasted entity');
      const dk = digpKey(cx, cz, dim);
      world.setEdit(op, dk, concatBytes([world.get(dk) ?? new Uint8Array(0), fresh.key8]), 'pasted entity');
      chunk.hasDigpKey = true;
      chunk.digp = true;
      entities++;
    }
  }
  onProgress?.(1);

  if (!placed && !entities) { world.undoOperation(op.id); return { id: null, placed, outside, missing, unreadable, entities, heightmap: !!layout }; }
  op.label = `Paste ${tsize.join('×')} blocks at ${at.join(', ')}`;
  op.count = placed;
  return { id: op.id, placed, outside, missing, unreadable, entities, heightmap: !!layout, size: tsize };
}

