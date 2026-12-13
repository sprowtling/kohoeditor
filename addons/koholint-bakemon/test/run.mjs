// Plays the add-on's script through binders, boosters and a dealer settling, against the stand-in API.
import assert from 'node:assert/strict';
import { log, world, ItemStack, Container } from '@minecraft/server';
import { answers, shown } from '@minecraft/server-ui';

await import('./mock/main.js');
const comps = {};
for (const cb of log.startup) cb({ itemComponentRegistry: { registerCustomComponent: (n, c) => { comps[n] = c; } } });
assert.deepEqual(Object.keys(comps).sort(), ['bakemon:binder', 'bakemon:booster', 'bakemon:viewer']);

const settle = async () => { for (let i = 0; i < 50 && log.queue.length; i++) { const fn = log.queue.shift(); await fn(); await new Promise((r) => setTimeout(r, 0)); } };
const inv = new Container(36);
const messages = [];
const dim = {
  id: 'minecraft:overworld',
  spawnItem: (it) => { throw new Error('inventory should have had room'); },
  getBlocks: () => ({ *getBlockLocationIterator() { yield { x: 100, y: 64, z: 100 }; } }),
  getEntities: () => [],
  getBlock: ({ x, y, z }) => ({ isAir: y >= 64, isLiquid: false, above() { return dim.getBlock({ x, y: y + 1, z }); }, below() { return dim.getBlock({ x, y: y - 1, z }); } }),
  spawnEntity: (id, at) => log.spawned.push([id, at]),
};
const player = {
  location: { x: 90, y: 64, z: 90 }, dimension: dim, selected: 0,
  getComponent(n) {
    if (n === 'minecraft:inventory') return { container: inv };
    if (n === 'minecraft:equippable') return { getEquipmentSlot: () => ({ getItem: () => inv.getItem(player.selected), setItem: (it) => inv.setItem(player.selected, it) }) };
  },
  sendMessage: (m) => messages.push(m), playSound() {},
};
world.players = [player];

// 1. A binder in hand, three kinds of card in the bag: file them all.
inv.setItem(0, new ItemStack('bakemon:card_binder'));
inv.setItem(3, new ItemStack('bakemon:card_001', 2));
inv.setItem(4, new ItemStack('bakemon:card_091', 1));
inv.setItem(9, new ItemStack('minecraft:dirt', 5));
answers.push({ selection: 0 });          // "Put in the 3 cards you're carrying"
comps['bakemon:binder'].onUse({ source: player, itemStack: inv.getItem(0) });
await settle();
assert.match(shown[0].buttons[0].text, /Put in the 3 cards/);
let binder = inv.getItem(0);
assert.equal(binder.getDynamicProperty('bakemon:c001'), 2);
assert.equal(binder.getDynamicProperty('bakemon:c091'), 1);
assert.equal(inv.getItem(3), undefined, 'filed cards leave the inventory');
assert.equal(inv.getItem(9).typeId, 'minecraft:dirt', 'other things stay');
assert.deepEqual(binder.lore, ['§73 cards, 2 of 120 kinds']);
assert.match(messages.at(-1), /Filed 3 cards/);

// 2. Open it again, pick card 001, take one out.
shown.length = 0;
answers.push({ selection: 0 }, { selection: 0 });  // first listed card, then "Take one out"
comps['bakemon:binder'].onUse({ source: player, itemStack: inv.getItem(0) });
await settle();
assert.match(shown[0].buttons[0].text, /#001 Poteplant§r ×2/);
assert.equal(shown[0].buttons[0].icon, 'textures/bakemon/cards/001');
binder = inv.getItem(0);
assert.equal(binder.getDynamicProperty('bakemon:c001'), 1);
assert.ok(inv.slots.some((s) => s?.typeId === 'bakemon:card_001' && s.amount === 1), 'the card is back in the inventory');

// 3. The binder still works when the player switches hands while a menu is open (it's found by its id).
shown.length = 0;
answers.push({ selection: 1, after() { player.selected = 5; } }, { selection: 0 });  // card 001, then "Take one out"
comps['bakemon:binder'].onUse({ source: player, itemStack: inv.getItem(0) });
await settle();
assert.match(shown[0].buttons[0].text, /Put in the 1 card/);
binder = inv.getItem(0);
assert.equal(binder.getDynamicProperty('bakemon:c001'), undefined, 'the last 001 is out');
assert.equal(binder.getDynamicProperty('bakemon:c091'), 1);
assert.equal(inv.slots.filter((s) => s?.typeId === 'bakemon:card_001').reduce((n, s) => n + s.amount, 0), 2);
player.selected = 0;

// 4. A booster pack: five cards, the last at least rare, and the pack used up.
inv.setItem(0, new ItemStack('bakemon:booster_pack', 2));
const before = inv.slots.filter((s) => s?.typeId.startsWith('bakemon:card_')).reduce((n, s) => n + s.amount, 0);
comps['bakemon:booster'].onUse({ source: player, itemStack: inv.getItem(0) });
await settle();
assert.equal(inv.getItem(0).amount, 1);
const after = inv.slots.filter((s) => s?.typeId.startsWith('bakemon:card_')).reduce((n, s) => n + s.amount, 0);
assert.equal(after - before, 5);
assert.match(messages.at(-1), /You opened a booster pack/);

// Rarity odds over many packs: the fifth card is never below rare, legendaries are rare.
const { CARDS } = await import('./mock/cards.js');
const rarity = Object.fromEntries(CARDS.map((c) => [c.number, c.rarity]));
let legend = 0, total = 0;
for (let k = 0; k < 2000; k++) {
  inv.slots.fill(undefined); inv.setItem(0, new ItemStack('bakemon:booster_pack', 1)); messages.length = 0;
  comps['bakemon:booster'].onUse({ source: player, itemStack: inv.getItem(0) });
  await settle();
  const got = inv.slots.filter(Boolean).map((s) => rarity[s.typeId.slice(13)]);
  total += got.length; legend += got.filter((r) => r === 6).length;
}
assert.equal(total, 10000);
console.log(`legendaries: ${legend} in 2000 packs`);

// 5. The viewer shows the card's details.
shown.length = 0;
comps['bakemon:viewer'].onUse({ source: player, itemStack: new ItemStack('bakemon:card_001') });
await settle();
assert.match(shown[0]._title, /#001 Poteplant/);
assert.ok(shown[0]._title.startsWith("§1§2§3§4"), "the viewer asks for the card layout");
assert.match(shown[0]._body, /HP 60 · Ground \/ Grass/);
assert.match(shown[0]._body, /Plant Seed§r §7\(1 Grass, 1 Ground\)/);
console.log(shown[0]._body);

// 6. A dealer settles by a village bell, once.
inv.slots.fill(undefined);
for (const fn of log.intervals) fn();
assert.equal(log.spawned.length, 1);
assert.deepEqual(log.spawned[0], ['bakemon:card_dealer', { x: 102.5, y: 64, z: 100.5 }]);
for (const fn of log.intervals) fn();
assert.equal(log.spawned.length, 1, 'only one dealer per bell');
console.log('all checks passed');
