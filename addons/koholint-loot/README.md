# Koholint Loot

Adds Koholint coins and Bakemon cards to the chests of 23 kinds of generated
place. Mojang's own loot stays as it is; ours is two extra draws on top. Needs
Koholint Coins and Koholint Bakemon on the same world.

- **Set the odds** on the site's `loot.html` page: everything is in percent,
  and it makes the pack folder to upload. The standard odds are `defaults()`
  in `pack.js`; `node build.mjs` writes the pack with those.
- `vanilla.json` holds Mojang's `loot_tables/chests` files (from their public
  bedrock-samples repository, December 2026). Refresh it after a big Minecraft
  update, or these chests keep the older loot.
- Try it in game: `/loot give @s loot "chests/simple_dungeon"`
