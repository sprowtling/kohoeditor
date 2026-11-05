// Copying and pasting boxes of blocks: subchunk round trips, turning,
// waterlogging, block entities, entities, and .mcstructure files.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { World } from '../src/lib/world.js';
import { chunkKey } from '../src/lib/keys.js';
import { toHex } from '../src/lib/bytes.js';
import { parseAll, val, child, T } from '../src/lib/nbt.js';
import {
  decodeSubchunk, encodeSubchunk, blockState, turnEntry, turnPos, encodeMcstructure, decodeMcstructure,
  scoreHeightLayouts, pickHeightLayout, raiseHeights,
} from '../src/lib/blocks.js';
import { folderFiles, copyFixture, saveInPlace } from './helpers.mjs';

const open = (dir) => { const w = new World(folderFiles(dir)); w.scan(); return w; };
const tag = (n, t, v) => ({ n, t, v });
const PLANKS = blockState('minecraft:oak_planks');
const STAIRS = blockState('minecraft:oak_stairs', [tag('upside_down_bit', T.Byte, 0), tag('weirdo_direction', T.Int, 0)]);
const LOG = blockState('minecraft:oak_log', [tag('pillar_axis', T.String, 'x')]);
const CHEST = blockState('minecraft:chest', [tag('minecraft:cardinal_direction', T.String, 'north')]);
const AIR = blockState('minecraft:air');

// What's at a spot, read the way the game would: { name, states, wet }.
function blockAt(w, dim, x, y, z) {
  const cx = Math.floor(x / 16), cz = Math.floor(z / 16), s = Math.floor(y / 16);
  const v = w.get(chunkKey(cx, cz, dim, 0x2f, s));
  if (!v) return { name: 'minecraft:air', states: {}, wet: false };
  const sub = decodeSubchunk(v);
  const u = ((x - cx * 16) << 8) | ((z - cz * 16) << 4) | (y - s * 16);
  const e = sub.layers[0].entries[sub.layers[0].idx[u]];
  const l1 = sub.layers[1] ? sub.layers[1].entries[sub.layers[1].idx[u]] : null;
  const states = Object.fromEntries((child(e.tag, 'states')?.v ?? []).map((c) => [c.n, c.v]));
  return { name: e.name, states, wet: l1?.name === 'minecraft:water' };
}

// A handmade copy: size [sx, sy, sz], fill(x, y, z) -> palette entry or null (leave alone).
function makeClip(size, fill, blockEntities = []) {
  const palette = [], at = new Map();
  const n = size[0] * size[1] * size[2];
  const l0 = new Int32Array(n).fill(-1);
  for (let x = 0; x < size[0]; x++) for (let y = 0; y < size[1]; y++) for (let z = 0; z < size[2]; z++) {
    const e = fill(x, y, z);
    if (!e) continue;
    if (!at.has(e.key)) { at.set(e.key, palette.length); palette.push(e); }
    l0[(x * size[1] + y) * size[2] + z] = at.get(e.key);
  }
  return { size, palette, l0, l1: null, blockEntities, entities: [], origin: [0, 0, 0] };
}
// The test world's subchunks are filler bytes; give some chunks real, empty ones.
function realSubchunks(w, cxs, czs, subs) {
  for (const cx of cxs) for (const cz of czs) for (const s of subs) {
    w.recordChange(toHex(chunkKey(cx, cz, 0, 0x2f, s)), encodeSubchunk(s, [{ entries: [AIR], idx: new Uint16Array(4096) }]));
  }
}
const loadClip = (w, clip) => w.loadBlockClip(encodeMcstructure(clip, clip.origin), 'test');

test('subchunks read back exactly as they were written, including a water layer', () => {
  const idx = new Uint16Array(4096).map((_, u) => u % 3);
  const wet = new Uint16Array(4096).map((_, u) => (u % 7 === 0 ? 1 : 0));
  const water = blockState('minecraft:water', [tag('liquid_depth', T.Int, 0)]);
  const bytes = encodeSubchunk(-3, [{ entries: [AIR, PLANKS, STAIRS], idx }, { entries: [AIR, water], idx: wet }]);
  assert.equal(bytes[0], 9);
  assert.equal(bytes[2], 0xfd, 'the subchunk knows its height');
  const back = decodeSubchunk(bytes);
  const names = (layer) => [...layer.idx].map((i) => layer.entries[i].name);
  assert.deepEqual(names(back.layers[0]), [...idx].map((i) => ['minecraft:air', 'minecraft:oak_planks', 'minecraft:oak_stairs'][i]));
  assert.deepEqual(names(back.layers[1]), [...wet].map((i) => (i ? 'minecraft:water' : 'minecraft:air')));
  // An all-air second layer is left out, and unused palette entries dropped.
  const plain = decodeSubchunk(encodeSubchunk(0, [{ entries: [AIR, PLANKS, LOG], idx: new Uint16Array(4096).fill(1) }, { entries: [AIR], idx: new Uint16Array(4096) }]));
  assert.equal(plain.layers.length, 1);
  assert.deepEqual(plain.layers[0].entries.map((e) => e.name), ['minecraft:oak_planks']);
});

test('turning moves blocks around the box and turns their states with them', () => {
  // A quarter turn clockwise: what faced east faces south, the north-east corner goes south-east.
  assert.deepEqual(turnPos(4, 0, 0, [5, 1, 3], 1), [2, 0, 4]);
  assert.deepEqual(turnPos(4, 0, 0, [5, 1, 3], 2), [0, 0, 2]);
  const st = (e) => Object.fromEntries(child(e.tag, 'states').v.map((c) => [c.n, c.v]));
  assert.equal(st(turnEntry(STAIRS, 1)).weirdo_direction, 2, 'east-facing stairs face south');
  assert.equal(st(turnEntry(STAIRS, 2)).weirdo_direction, 1, 'and then west');
  assert.equal(st(turnEntry(LOG, 1)).pillar_axis, 'z');
  assert.equal(st(turnEntry(CHEST, 3))['minecraft:cardinal_direction'], 'west');
  assert.equal(turnEntry(PLANKS, 1), PLANKS, 'blocks without a direction are left as they are');
});

test('a ship is set down in water: water stays around it, stairs get waterlogged, its chest comes along', () => {
  const dir = copyFixture();
  let w = open(dir);
  realSubchunks(w, [0, 1, 2, 3], [0, 1, 2, 3], [1, 2, 3]);
  // A pool of water to sink it into: a box of air pasted as water.
  loadClip(w, makeClip([12, 6, 12], () => AIR));
  let r = w.pasteBlocks(0, [16, 40, 16], { air: 'water' });
  assert.equal(r.placed, 12 * 6 * 12);
  // The ship: a planks hull, a stair, a log, and a chest with loot in it. Inside is air.
  const chestTag = { n: '', t: T.Compound, v: [tag('id', T.String, 'Chest'), tag('x', T.Int, 2), tag('y', T.Int, 1), tag('z', T.Int, 1),
    { n: 'Items', t: T.List, et: T.Compound, v: [{ t: T.Compound, v: [tag('Count', T.Byte, 3), tag('Damage', T.Short, 0), tag('Name', T.String, 'minecraft:gold_ingot'), tag('Slot', T.Byte, 0), tag('WasPickedUp', T.Byte, 0)] }] }] };
  const ship = makeClip([5, 3, 3], (x, y, z) => {
    if (y === 0) return PLANKS;
    if (x === 0 && y === 1 && z === 1) return STAIRS;
    if (x === 4 && y === 1 && z === 1) return LOG;
    if (x === 2 && y === 1 && z === 1) return CHEST;
    return AIR;
  }, [{ index: (2 * 3 + 1) * 3 + 1, tag: chestTag }]);
  loadClip(w, ship);
  r = w.pasteBlocks(0, [18, 41, 18], { air: 'keep' });
  assert.equal(r.placed, 15 + 3);
  assert.equal(r.missing, 0);
  saveInPlace(w, dir);

  w = open(dir);
  assert.equal(blockAt(w, 0, 18, 41, 18).name, 'minecraft:oak_planks');
  assert.equal(blockAt(w, 0, 18, 41, 18).wet, false, 'full blocks are never waterlogged');
  assert.deepEqual(blockAt(w, 0, 18, 42, 19), { name: 'minecraft:oak_stairs', states: { upside_down_bit: 0, weirdo_direction: 0 }, wet: true });
  assert.equal(blockAt(w, 0, 19, 42, 19).name, 'minecraft:water', 'the ship\'s air was left out, so the water stays');
  assert.equal(blockAt(w, 0, 20, 42, 19).wet, true, 'the chest sits in water too');
  const roots = parseAll(w.get(chunkKey(1, 1, 0, 0x31))).roots;
  const chest = roots.find((x) => val(x, 'id') === 'Chest');
  assert.deepEqual([val(chest, 'x'), val(chest, 'y'), val(chest, 'z')], [20, 42, 19], 'the chest moved with the ship');
  assert.equal(val(child(chest, 'Items').v[0], 'Name'), 'minecraft:gold_ingot');

  // Now lift it back out, without the water, and set it down turned a quarter.
  const info = w.copyBlocks(0, { x0: 10, y0: 30, z0: 10, x1: 40, y1: 60, z1: 40 }, { leaveOutWater: true, leaveOutNatural: true });
  assert.deepEqual(info.size, [5, 2, 3], 'the copy is trimmed to the ship');
  assert.equal(info.blockEntities, 1);
  r = w.pasteBlocks(0, [40, 70, 40], { air: 'keep', turn: 1 });
  assert.deepEqual(r.size, [3, 2, 5]);
  saveInPlace(w, dir);
  w = open(dir);
  // Turned: the stair at the west end is now at the north end, facing south.
  assert.equal(blockAt(w, 0, 41, 71, 40).name, 'minecraft:oak_stairs');
  assert.equal(blockAt(w, 0, 41, 71, 40).states.weirdo_direction, 2);
  assert.equal(blockAt(w, 0, 41, 71, 40).wet, false, 'out of the water it isn\'t waterlogged any more');
  assert.equal(blockAt(w, 0, 41, 71, 44).states.pillar_axis, 'z');
  const moved = parseAll(w.get(chunkKey(2, 2, 0, 0x31))).roots.find((x) => val(x, 'id') === 'Chest');
  assert.deepEqual([val(moved, 'x'), val(moved, 'y'), val(moved, 'z')], [41, 71, 42]);
  fs.rmSync(dir, { recursive: true });
});

test('pasting into a part of the world that hasn\'t generated is skipped, and undo puts everything back', () => {
  const dir = copyFixture();
  const w = open(dir);
  loadClip(w, makeClip([3, 3, 3], () => PLANKS));
  const before = w.get(chunkKey(0, 0, 0, 0x2f, 10));
  const r = w.pasteBlocks(0, [14, 160, 14], { air: 'keep' });
  assert.ok(r.placed > 0);
  assert.equal(w.chunkSubs(0, 0, 0).includes(10), true, 'a new subchunk is made where there was only sky');
  w.undoOperation(r.id);
  assert.equal(w.get(chunkKey(0, 0, 0, 0x2f, 10)), before);
  assert.equal(w.chunkSubs(0, 0, 0).includes(10), false);
  assert.equal(w.pending().count, 0);
  const far = w.pasteBlocks(0, [100000, 70, 100000], { air: 'keep' });
  assert.equal(far.id, null);
  assert.equal(far.missing, 27);
  fs.rmSync(dir, { recursive: true });
});

test('.mcstructure files keep blocks, both layers, block entities and entities', () => {
  const clip = makeClip([2, 2, 2], (x, y, z) => (x + y + z) % 2 ? PLANKS : STAIRS, [{ index: 3, tag: { n: '', t: T.Compound, v: [tag('id', T.String, 'Chest'), tag('x', T.Int, 0), tag('y', T.Int, 1), tag('z', T.Int, 1)] } }]);
  clip.l1 = new Int32Array(8).fill(-1);
  clip.palette.push(blockState('minecraft:water', [tag('liquid_depth', T.Int, 0)]));
  clip.l1[0] = clip.palette.length - 1;
  clip.entities = [{ n: '', t: T.Compound, v: [tag('identifier', T.String, 'minecraft:armor_stand'), { n: 'Pos', t: T.List, et: T.Float, v: [{ t: T.Float, v: 0.5 }, { t: T.Float, v: 1 }, { t: T.Float, v: 0.5 }] }] }];
  const back = decodeMcstructure(encodeMcstructure(clip, [5, 6, 7]));
  assert.deepEqual(back.size, [2, 2, 2]);
  assert.deepEqual([...back.l0], [...clip.l0]);
  assert.deepEqual([...back.l1], [...clip.l1]);
  assert.deepEqual(back.palette.map((e) => e.name), clip.palette.map((e) => e.name));
  assert.equal(back.blockEntities[0].index, 3);
  assert.equal(val(back.blockEntities[0].tag, 'id'), 'Chest');
  assert.equal(val(back.entities[0], 'identifier'), 'minecraft:armor_stand');
  assert.deepEqual(back.origin, [5, 6, 7]);
});

test('the heightmap layout is worked out from the stored heights, and only raised', () => {
  const tops = new Int16Array(256);
  for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) tops[x * 16 + z] = 60 + x; // slopes up eastwards
  const stored = new Uint8Array(512);
  const dv = new DataView(stored.buffer);
  for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) dv.setInt16((z * 16 + x) * 2, 60 + x + 1 + 64, true);
  const layout = pickHeightLayout(scoreHeightLayouts(stored, tops), 256);
  assert.deepEqual(layout, { order: 'zx', base: 64 });
  assert.equal(pickHeightLayout({ 'xz:0': 100, 'zx:0': 98, 'xz:64': 0, 'zx:64': 0 }, 256), null, 'unclear evidence: leave the heightmap alone');
  const raised = new DataView(raiseHeights(stored, new Map([[3 * 16 + 5, 100], [0, 10]]), layout).buffer);
  assert.equal(raised.getInt16((5 * 16 + 3) * 2, true), 100 + 1 + 64);
  assert.equal(raised.getInt16(0, true), 60 + 1 + 64, 'never lowered');
});
