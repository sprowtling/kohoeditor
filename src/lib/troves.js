// Ender chests, carried from one world to chests in another. An ender chest
// belongs to the player, not the block, so its contents can't be copied by
// copying chunks. Here they're packed into a file (.kohotroves), and in the
// other world put into ordinary chests that were given the owners' names on
// an anvil. Items go across exactly as the game wrote them: books, names,
// enchantments, full shulker boxes, and the pictures of any maps.

import { T, child, val, parse, parseAll, serialize, serializeAll } from './nbt.js';
import { parseChunkKey } from './keys.js';
import { fromHex, utf8, fromUtf8, concatBytes, toBase64, fromBase64 } from './bytes.js';
import { deflateSync, inflateSync } from '../../vendor/fflate.js';
import { stripFormatting } from './items.js';
import { HOLDS_NAMED_BLOCK } from './scaninfo.js';
import { noteMaps, repointMaps, mapRecords, bringMaps } from './mapcarrier.js';

const MAGIC = 'KOHOTROVES';
const CONTAINERS = new Set(['Chest', 'Barrel', 'ShulkerBox']);
export const SLOTS = 27;
const isItem = (e) => !!val(e, 'Name') && val(e, 'Name') !== 'minecraft:air' && (val(e, 'Count') ?? 0) > 0;

// Everyone's ender chest. nameOf(player) gives the name to file it under.
// Returns { world, troves: [{ name, items: [nbt] }], empty: [names], maps }.
export function packTroves(world, nameOf) {
  const troves = [], empty = [], ids = new Set();
  for (const p of world.players()) {
    if (!p.summary) continue;
    const root = parseAll(world.get(fromHex(p.key))).roots[0];
    const items = (child(root, 'EnderChestInventory')?.v ?? []).filter(isItem).map((e) => serialize({ ...e, n: '' }));
    const name = nameOf(p);
    if (!items.length) { empty.push(name); continue; }
    items.forEach((i) => noteMaps(i, ids));
    troves.push({ name, playerId: p.id, items });
  }
  return { world: world.levelName, created: Date.now(), troves, empty, maps: mapRecords(world, ids) };
}

export function encodeTroves(pack) {
  const json = JSON.stringify({ version: 1, ...pack, troves: pack.troves.map((t) => ({ ...t, items: t.items.map(toBase64) })), maps: [...pack.maps].map(([id, v]) => [id, toBase64(v)]) });
  return concatBytes([utf8(MAGIC), deflateSync(utf8(json), { level: 6 })]);
}

export function decodeTroves(bytes) {
  if (bytes.length < MAGIC.length || fromUtf8(bytes.subarray(0, MAGIC.length)) !== MAGIC) throw new Error('That file is not a Koho Editor ender chest file (.kohotroves).');
  const d = JSON.parse(fromUtf8(inflateSync(bytes.subarray(MAGIC.length))));
  return { ...d, troves: d.troves.map((t) => ({ ...t, items: t.items.map(fromBase64) })), maps: new Map(d.maps.map(([id, v]) => [id, fromBase64(v)])) };
}

// Every chest, barrel and placed shulker box that was given a name:
// [{ recordKey, index, name, kind, dim, pos, items }].
export function namedContainers(world) {
  const out = [];
  for (const [hex, flags] of world.itemRecordsNow()) {
    if (!(flags & HOLDS_NAMED_BLOCK)) continue;
    const c = parseChunkKey(fromHex(hex));
    if (!c || world.deleted[c.dim]?.has(c.x + ',' + c.z)) continue;
    let roots;
    try { roots = parseAll(world.get(fromHex(hex))).roots; } catch { continue; }
    roots.forEach((root, index) => {
      const name = stripFormatting(val(root, 'CustomName') ?? '').trim();
      if (!name || !CONTAINERS.has(val(root, 'id'))) return;
      out.push({
        recordKey: hex, index, name, kind: val(root, 'id') === 'ShulkerBox' ? 'Shulker box' : val(root, 'id'), dim: c.dim,
        pos: [val(root, 'x'), val(root, 'y'), val(root, 'z')], items: (child(root, 'Items')?.v ?? []).filter(isItem).length,
      });
    });
  }
  return out;
}

// Fills chests with packed ender chests, all in one change.
// picks: [{ trove: index into pack.troves, recordKey, index }].
// A chest with anything in it is refused, so nothing is ever replaced.
export function fillTroves(world, pack, picks, ids) {
  if (!picks.length) throw new Error('Choose at least one chest to fill.');
  if (new Set(picks.map((p) => p.trove)).size !== picks.length) throw new Error('Someone\'s things were put down twice.');
  if (new Set(picks.map((p) => `${p.recordKey}:${p.index}`)).size !== picks.length) throw new Error('Two people were given the same chest.');
  const byRecord = new Map();
  for (const p of picks) { if (!byRecord.has(p.recordKey)) byRecord.set(p.recordKey, []); byRecord.get(p.recordKey).push(p); }
  // Read and check everything before changing anything.
  const work = [];
  const needed = new Set();
  for (const [hex, list] of byRecord) {
    const value = world.get(fromHex(hex));
    if (!value) throw new Error('One of those chests is no longer there.');
    const { roots, rest } = parseAll(value);
    for (const p of list) {
      const root = roots[p.index], trove = pack.troves[p.trove];
      if (!root || !trove || !CONTAINERS.has(val(root, 'id'))) throw new Error('One of those chests is no longer there.');
      if ((child(root, 'Items')?.v ?? []).some(isItem) || val(root, 'LootTable')) throw new Error(`The chest for ${trove.name} already has things in it.`);
      trove.items.forEach((i) => noteMaps(i, needed));
    }
    work.push({ hex, list, roots, rest });
  }
  const op = world.newOp('items', `Fill ${picks.length} chest${picks.length === 1 ? '' : 's'} from ender chests`);
  const maps = new Map([...pack.maps].filter(([id]) => needed.has(id)));
  const { renamed } = bringMaps(world, op, maps, ids, { lock: true });
  let items = 0;
  for (const { hex, list, roots, rest } of work) {
    for (const p of list) {
      const root = roots[p.index];
      const v = pack.troves[p.trove].items.map((i) => ({ t: T.Compound, v: parse(repointMaps(i, renamed)).v }));
      root.v = root.v.filter((c) => c.n !== 'Items');
      root.v.push({ n: 'Items', t: T.List, et: T.Compound, v });
      items += v.length;
    }
    world.setEdit(op, fromHex(hex), serializeAll(roots, rest), 'ender chest contents');
  }
  return { op: op.id, chests: picks.length, items };
}
