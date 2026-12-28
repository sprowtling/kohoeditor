// Koholint Corn: how corn grows and is picked, kernels in the grass, and
// introducing our food to Farmer's Delight's stove, skillet and cooking pot.
import { world, system, ItemStack, GameMode } from "@minecraft/server";

const GROWTH = "koholint:growth";
const RIPE = 5;
const AFTER_PICKING = 2; // the stalk stays and grows new ears
const KERNELS_FROM_GRASS = 0.04;
const GRASS = new Set(["minecraft:short_grass", "minecraft:tall_grass", "minecraft:tallgrass", "minecraft:fern", "minecraft:large_fern", "minecraft:double_plant"]);

const centre = ({ x, y, z }) => ({ x: x + 0.5, y: y + 0.5, z: z + 0.5 });
const grow = (block, to) => block.setPermutation(block.permutation.withState(GROWTH, Math.min(to, RIPE)));

function boneMeal(block, player, slot) {
  const growth = block.permutation.getState(GROWTH);
  const creative = player.getGameMode() === GameMode.Creative;
  grow(block, creative ? RIPE : growth + 1 + Math.floor(Math.random() * 2));
  block.dimension.spawnParticle("minecraft:crop_growth_emitter", centre(block.location));
  block.dimension.playSound("item.bone_meal.use", centre(block.location));
  if (creative) return;
  if (slot.amount > 1) slot.amount -= 1; else slot.setItem(undefined);
}

system.beforeEvents.startup.subscribe(({ blockComponentRegistry }) => {
  blockComponentRegistry.registerCustomComponent("koholint:corn", {
    onRandomTick({ block }) {
      const growth = block.permutation.getState(GROWTH);
      if (growth < RIPE) grow(block, growth + 1);
    },
    onPlayerInteract({ block, player }) {
      if (!player) return;
      if (block.permutation.getState(GROWTH) >= RIPE) {
        grow(block, AFTER_PICKING);
        block.dimension.spawnItem(new ItemStack("koholint:corn", 1 + Math.floor(Math.random() * 2)), centre(block.location));
        block.dimension.playSound("block.sweet_berry_bush.pick", centre(block.location));
        return;
      }
      const slot = player.getComponent("minecraft:inventory")?.container?.getSlot(player.selectedSlotIndex);
      if (slot?.hasItem() && slot.typeId === "minecraft:bone_meal") boneMeal(block, player, slot);
    },
  });
});

// Now and then a few kernels turn up in long grass, the way wheat seeds do, so
// corn can be found in land that was explored before it existed.
world.afterEvents.playerBreakBlock.subscribe(({ block, brokenBlockPermutation, player, itemStackBeforeBreak }) => {
  if (!GRASS.has(brokenBlockPermutation.type.id) || Math.random() >= KERNELS_FROM_GRASS) return;
  if (player.getGameMode() === GameMode.Creative || itemStackBeforeBreak?.typeId === "minecraft:shears") return;
  block.dimension.spawnItem(new ItemStack("koholint:corn_kernels", 1), centre(block.location));
});

// Farmer's Delight listens for these. Sent a little after the world is up, so
// it's ready to hear them. Without it, furnaces and campfires still work.
const COOKING = [
  ["koholint:corn", "koholint:roasted_corn"], ["koholint:corn_kernels", "koholint:popcorn"],
  ["koholint:masa", "koholint:tortilla"], ["koholint:nopal", "koholint:grilled_nopal"],
];
const CHOWDER = {
  identifer: "koholint:corn_chowder", // (their spelling)
  tags: ["cooking_pot"], priority: 0, time: 200,
  container: { item: "minecraft:bowl" },
  ingredients: [{ item: "koholint:corn" }, { item: "minecraft:potato" }, { tag: "farmersdelight:is_onion" }, { tag: "farmersdelight:is_milk" }],
  result: { item: "koholint:corn_chowder" },
};
world.afterEvents.worldLoad.subscribe(() => {
  system.runTimeout(() => {
    for (const [id, result] of COOKING) system.sendScriptEvent("farmersdelight:cook", JSON.stringify({ id, result, time: 200, exp: 0.35 }));
    system.sendScriptEvent("farmersdelight:cooking_pot_recipe", JSON.stringify(CHOWDER));
  }, 40);
});
