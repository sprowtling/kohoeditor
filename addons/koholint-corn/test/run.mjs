// Grows, feeds and picks corn against the stand-in API. Run make_pack.py first.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { world, system, GameMode } from '@minecraft/server';
fs.mkdirSync(new URL('./mock/', import.meta.url), { recursive: true });
fs.copyFileSync(new URL('../Koholint Corn BP/scripts/main.js', import.meta.url), new URL('./mock/main.mjs', import.meta.url));
await import('./mock/main.mjs');
const comps = {};
system.beforeEvents.startup.fire({ blockComponentRegistry: { registerCustomComponent: (n, c) => { comps[n] = c; } } });
const corn = comps['koholint:corn'], dropped = [];
const perm = (g) => ({ getState: () => g, withState: (n, v) => { assert.ok(v >= 0 && v <= 5); return perm(v); } });
const dimension = { spawnItem: (i) => dropped.push([i.typeId, i.amount]), spawnParticle() {}, playSound() {} };
const block = { location: { x: 0, y: 64, z: 0 }, dimension, permutation: perm(0), setPermutation(p) { this.permutation = p; } };
const stage = () => block.permutation.getState();
const slot = { typeId: 'minecraft:bone_meal', amount: 2, hasItem() { return this.amount > 0; }, setItem() { this.amount = 0; } };
const player = { mode: GameMode.Survival, getGameMode() { return this.mode; }, selectedSlotIndex: 0, getComponent: () => ({ container: { getSlot: () => slot } }) };

for (let i = 0; i < 9; i++) corn.onRandomTick({ block });
assert.equal(stage(), 5, 'it stops when ripe');
corn.onPlayerInteract({ block, player });
assert.equal(stage(), 2, 'picking leaves the stalk');
assert.equal(dropped[0][0], 'koholint:corn'); assert.ok([1, 2].includes(dropped[0][1]));
corn.onPlayerInteract({ block, player }); assert.ok(stage() > 2); assert.equal(slot.amount, 1, 'bone meal is used up');
block.permutation = perm(0); corn.onPlayerInteract({ block, player }); assert.equal(slot.amount, 0);
block.permutation = perm(0); corn.onPlayerInteract({ block, player }); assert.equal(stage(), 0, 'an empty hand on young corn does nothing');
slot.amount = 5; player.mode = GameMode.Creative; corn.onPlayerInteract({ block, player }); assert.equal(stage(), 5); assert.equal(slot.amount, 5);
corn.onPlayerInteract({ block }); // a dispenser or something else, no player

dropped.length = 0; player.mode = GameMode.Survival;
const cut = (id, tool) => world.afterEvents.playerBreakBlock.fire({ block, player, brokenBlockPermutation: { type: { id } }, itemStackBeforeBreak: tool && { typeId: tool } });
for (let i = 0; i < 20000; i++) cut('minecraft:short_grass');
assert.ok(dropped.length > 600 && dropped.length < 1000, `about 4%: ${dropped.length / 200}%`);
dropped.length = 0;
for (let i = 0; i < 2000; i++) { cut('minecraft:short_grass', 'minecraft:shears'); cut('minecraft:dirt'); }
player.mode = GameMode.Creative; for (let i = 0; i < 2000; i++) cut('minecraft:short_grass');
assert.equal(dropped.length, 0, 'not with shears, not from other blocks, not in creative');

world.afterEvents.worldLoad.fire({}); system.waits.forEach(([f]) => f());
assert.equal(system.sent.length, 5);
for (const [id, m] of system.sent) { assert.match(id, /^farmersdelight:(cook|cooking_pot_recipe)$/); assert.ok(m.length < 2048); JSON.parse(m); }
const pot = JSON.parse(system.sent[4][1]); assert.ok(pot.time && pot.ingredients.length && pot.result.item);
console.log('Corn works, as far as a stand-in can tell.');
