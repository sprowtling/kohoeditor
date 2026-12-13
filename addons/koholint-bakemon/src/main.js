// Koholint Bakemon: the cards' viewer, binders, booster packs, and card
// dealers settling in villages. The card list (cards.js) is made by
// make_pack.py from data/cards.json.

import * as mc from "@minecraft/server";
import { world, system, ItemStack, EquipmentSlot } from "@minecraft/server";
import { ActionFormData, FormCancelationReason } from "@minecraft/server-ui";
import { CARDS, RARITY_NAMES, RARITY_COLOURS, CARD_MARK, BINDER_MARK } from "./cards.js";

const CARD_PREFIX = "bakemon:card_";
const BINDER = "bakemon:card_binder";
const DEALER = "bakemon:card_dealer";
const BY_NUMBER = new Map(CARDS.map((c) => [c.number, c]));

const cardOf = (typeId) => (typeId?.startsWith(CARD_PREFIX) ? BY_NUMBER.get(typeId.slice(CARD_PREFIX.length)) : undefined);
const title = (c) => `${RARITY_COLOURS[c.rarity] ?? "§f"}#${c.number} ${c.name}§r`;
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : "");
const artPath = (c) => `textures/bakemon/cards/${c.number}`;

// Shows a form, trying again while the player is still busy (a form can't
// open in the same moment as the item use that asked for it).
async function show(player, form, tries = 20) {
  for (let i = 0; i < tries; i++) {
    const r = await form.show(player);
    if (r.cancelationReason !== FormCancelationReason.UserBusy) return r;
    await new Promise((resolve) => system.runTimeout(resolve, 5));
  }
  return { canceled: true };
}

// ---------------------------------------------------------------------------
// The card viewer

// "1grass+1ground" -> "1 Grass, 1 Ground"
const costText = (cost) => (cost ? cost.split("+").map((p) => p.replace(/^(\d+)(.+)$/, (_, n, t) => `${n} ${cap(t)}`)).join(", ") : "free");

function cardText(c) {
  const lines = [`§7${cap(RARITY_NAMES[c.rarity] ?? "")}`];
  if (c.kind === "bakemon") {
    lines[0] += ` · ${cap(c.stage ?? "basic")} Bakemon${c.from ? ` (evolves from ${c.from})` : ""}§r`;
    lines.push(`§fHP ${c.hp} · ${c.types.map(cap).join(" / ")}`);
    lines.push(`§7Weak to ${c.weak.length ? c.weak.map(cap).join(", ") : "nothing"} · Retreat ${c.retreat ?? 0}§r`);
    for (const a of c.abilities) {
      lines.push("", `§e${a.name}§r §7(${costText(a.cost)})${a.damage ? ` §c${a.damage} damage` : ""}§r`);
      if (a.text) lines.push(a.text);
    }
  } else {
    lines[0] += ` · ${cap(c.itemKind ?? "item")} item card§r`;
    if (c.effect) lines.push("", c.effect);
  }
  if (c.flavor) lines.push("", `§o§7${c.flavor}§r`);
  return lines.join("\n");
}

function viewCard(player, c, back) {
  // The marker gives this menu the big-picture card layout (see card_ui.py).
  const form = new ActionFormData().title(CARD_MARK + title(c)).body(cardText(c)).button("Close", artPath(c));
  if (back) form.button("Back to the binder");
  return show(player, form).then((r) => { if (back && r.selection === 1) back(); });
}

// ---------------------------------------------------------------------------
// Binders: the cards are kept on the binder item itself, one number per card
// ("bakemon:c001" = how many of card 001), so a binder can be carried,
// stored or given away with everything in it.

const countKey = (n) => `bakemon:c${n}`;
const binderCards = (binder) => CARDS.map((c) => [c, binder.getDynamicProperty(countKey(c.number)) ?? 0]).filter(([, n]) => n > 0);

function binderLore(binder) {
  const held = binderCards(binder);
  const total = held.reduce((s, [, n]) => s + n, 0);
  binder.setLore(total ? [`§7${total} card${total === 1 ? "" : "s"}, ${held.length} of ${CARDS.length} kinds`] : ["§7Empty"]);
}

// Finds the binder again by its id, wherever it is in the inventory now.
function findBinder(container, id) {
  for (let i = 0; i < container.size; i++) {
    const it = container.getItem(i);
    if (it?.typeId === BINDER && it.getDynamicProperty("bakemon:id") === id) return { slot: i, item: it };
  }
  return null;
}

function carriedCards(container) {
  const out = [];
  for (let i = 0; i < container.size; i++) {
    const it = container.getItem(i);
    if (cardOf(it?.typeId)) out.push({ slot: i, item: it });
  }
  return out;
}

function give(player, stack) {
  const left = player.getComponent("minecraft:inventory").container.addItem(stack);
  if (left) player.dimension.spawnItem(left, player.location);
}

async function openBinder(player) {
  const container = player.getComponent("minecraft:inventory").container;
  const hand = player.getComponent("minecraft:equippable").getEquipmentSlot(EquipmentSlot.Mainhand);
  let binder = hand.getItem();
  if (binder?.typeId !== BINDER) return;
  let id = binder.getDynamicProperty("bakemon:id");
  if (id === undefined) {
    id = Math.floor(Math.random() * 2 ** 31);
    binder.setDynamicProperty("bakemon:id", id);
    binderLore(binder);
    hand.setItem(binder);
  }

  const held = binderCards(binder);
  const carried = carriedCards(container);
  const carriedCount = carried.reduce((s, x) => s + x.item.amount, 0);
  const total = held.reduce((s, [, n]) => s + n, 0);
  const form = new ActionFormData().title(BINDER_MARK + "Card Binder")
    .body(total ? `${total} card${total === 1 ? "" : "s"} · ${held.length} of ${CARDS.length} kinds collected` : "This binder is empty.");
  const actions = [];
  if (carriedCount) { form.button(`Put in the ${carriedCount} card${carriedCount === 1 ? "" : "s"} you're carrying`); actions.push(["fileAll"]); }
  for (const [c, n] of held) { form.button(`${title(c)}${n > 1 ? ` ×${n}` : ""}`, artPath(c)); actions.push(["card", c]); }
  form.button("Close"); actions.push(["close"]);

  const r = await show(player, form);
  if (r.canceled || r.selection === undefined) return;
  const [what, c] = actions[r.selection];
  if (what === "fileAll") {
    const found = findBinder(container, id);
    if (!found) return;
    binder = found.item;
    let filed = 0;
    for (const { slot, item } of carriedCards(container)) {
      const card = cardOf(item.typeId);
      binder.setDynamicProperty(countKey(card.number), (binder.getDynamicProperty(countKey(card.number)) ?? 0) + item.amount);
      filed += item.amount;
      container.setItem(slot, undefined);
    }
    binderLore(binder);
    container.setItem(found.slot, binder);
    player.sendMessage(`§aFiled ${filed} card${filed === 1 ? "" : "s"} in your binder.`);
    player.playSound("item.book.page_turn");
    system.run(() => openBinder(player));
  } else if (what === "card") {
    cardMenu(player, id, c);
  }
}

async function cardMenu(player, id, c) {
  const container = player.getComponent("minecraft:inventory").container;
  const found = findBinder(container, id);
  if (!found) return;
  const n = found.item.getDynamicProperty(countKey(c.number)) ?? 0;
  if (!n) return;
  const form = new ActionFormData().title(CARD_MARK + title(c)).body(`${n} in this binder.\n\n${cardText(c)}`)
    .button("Take one out", artPath(c));
  if (n > 1) form.button(`Take all ${n} out`);
  form.button("Back");
  const r = await show(player, form);
  if (r.canceled || r.selection === undefined) return;
  const takeAll = n > 1 && r.selection === 1;
  const isBack = r.selection === (n > 1 ? 2 : 1);
  if (isBack) { openBinder(player); return; }
  const again = findBinder(container, id);
  if (!again) return;
  const have = again.item.getDynamicProperty(countKey(c.number)) ?? 0;
  const take = Math.min(have, takeAll ? have : 1);
  if (!take) return;
  again.item.setDynamicProperty(countKey(c.number), have - take > 0 ? have - take : undefined);
  binderLore(again.item);
  container.setItem(again.slot, again.item);
  give(player, new ItemStack(CARD_PREFIX + c.number, take));
  player.playSound("item.book.page_turn");
}

// ---------------------------------------------------------------------------
// Booster packs: five cards, the last one at least rare.

const WEIGHTS = { 1: 50, 2: 30, 3: 14, 4: 5, 5: 1, 6: 0.25 };
const RARE_SLOT = { 3: 62, 4: 26, 5: 9, 6: 3 };

function pickCard(weights) {
  const pool = CARDS.filter((c) => weights[c.rarity]);
  // Each rarity gets its weight, shared between the cards of that rarity.
  const perRarity = {};
  for (const c of pool) perRarity[c.rarity] = (perRarity[c.rarity] ?? 0) + 1;
  let total = 0;
  const w = pool.map((c) => (total += weights[c.rarity] / perRarity[c.rarity]));
  const roll = Math.random() * total;
  return pool[w.findIndex((x) => roll < x)] ?? pool[pool.length - 1];
}

function openBooster(player) {
  const hand = player.getComponent("minecraft:equippable").getEquipmentSlot(EquipmentSlot.Mainhand);
  const pack = hand.getItem();
  if (pack?.typeId !== "bakemon:booster_pack") return;
  if (pack.amount > 1) { pack.amount -= 1; hand.setItem(pack); } else hand.setItem(undefined);
  const pulled = [pickCard(WEIGHTS), pickCard(WEIGHTS), pickCard(WEIGHTS), pickCard(WEIGHTS), pickCard(RARE_SLOT)];
  for (const c of pulled) give(player, new ItemStack(CARD_PREFIX + c.number, 1));
  player.playSound("random.levelup", { pitch: 1.6, volume: 0.6 });
  player.sendMessage(`§6You opened a booster pack:§r ${pulled.map(title).join("§7, §r")}`);
}

// ---------------------------------------------------------------------------
// Item behaviour

system.beforeEvents.startup.subscribe(({ itemComponentRegistry }) => {
  itemComponentRegistry.registerCustomComponent("bakemon:viewer", {
    onUse({ source, itemStack }) {
      const c = cardOf(itemStack?.typeId);
      if (c && source) system.run(() => viewCard(source, c));
    },
  });
  itemComponentRegistry.registerCustomComponent("bakemon:binder", {
    onUse({ source }) { if (source) system.run(() => openBinder(source)); },
  });
  itemComponentRegistry.registerCustomComponent("bakemon:booster", {
    onUse({ source }) { if (source) system.run(() => openBooster(source)); },
  });
});

// ---------------------------------------------------------------------------
// Card dealers settle in villages: now and then, look for a village bell near
// each player in the Overworld, and if no dealer has settled at that bell yet,
// one moves in beside it. Each bell gets one dealer, once.

const SEARCH_EVERY = 20 * 20; // ticks
const RADIUS = 32;
let villageSearchWorks = true;

function standingSpot(dimension, bell) {
  for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2], [2, 2], [-2, -2], [3, 0], [0, 3]]) {
    for (let dy = 3; dy >= -3; dy--) {
      const at = { x: bell.x + dx, y: bell.y + dy, z: bell.z + dz };
      try {
        const feet = dimension.getBlock(at), head = feet?.above(), ground = feet?.below();
        if (feet?.isAir && head?.isAir && ground && !ground.isAir && !ground.isLiquid) return { x: at.x + 0.5, y: at.y, z: at.z + 0.5 };
      } catch { /* not loaded */ }
    }
  }
  return null;
}

function settleDealers() {
  if (!villageSearchWorks) return;
  for (const player of world.getAllPlayers()) {
    const dim = player.dimension;
    if (dim.id !== "minecraft:overworld") continue;
    const p = player.location;
    let bells;
    try {
      const from = { x: Math.floor(p.x) - RADIUS, y: Math.max(-64, Math.floor(p.y) - 12), z: Math.floor(p.z) - RADIUS };
      const to = { x: Math.floor(p.x) + RADIUS, y: Math.min(319, Math.floor(p.y) + 12), z: Math.floor(p.z) + RADIUS };
      // Looked up by name, so a Minecraft without it only loses this one feature.
      bells = dim.getBlocks(new mc.BlockVolume(from, to), { includeTypes: ["minecraft:bell"] }, false);
    } catch (e) {
      villageSearchWorks = false;
      console.warn(`[Koholint Bakemon] Village search isn't available here, so card dealers won't settle on their own (use the spawn egg): ${e}`);
      return;
    }
    for (const bell of bells.getBlockLocationIterator()) {
      const key = `bakemon:bell:${bell.x},${bell.y},${bell.z}`;
      if (world.getDynamicProperty(key)) continue;
      if (dim.getEntities({ type: DEALER, location: bell, maxDistance: 48 }).length) { world.setDynamicProperty(key, true); continue; }
      const spot = standingSpot(dim, bell);
      if (!spot) continue;
      dim.spawnEntity(DEALER, spot);
      world.setDynamicProperty(key, true);
    }
  }
}

system.runInterval(() => { try { settleDealers(); } catch (e) { console.warn(`[Koholint Bakemon] ${e}`); } }, SEARCH_EVERY);
