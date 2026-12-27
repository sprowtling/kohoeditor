# Koholint Loot

Adds Koholint coins and Bakemon cards to the chests of 23 kinds of generated
place (dungeons, mineshafts, temples, shipwrecks, bastions, End cities...).
Mojang's own loot stays as it is; ours is an extra draw on top. Needs
Koholint Coins and Koholint Bakemon on the same world.

- Odds and chests are the two tables at the top of `make_pack.py`.
- `make_pack.py` needs Mojang's current `loot_tables/chests` files (from their
  public bedrock-samples repository). Rebuild with fresh ones after a big
  Minecraft update, or chests here keep the older loot.
- Try it in game: `/loot give @s loot "chests/simple_dungeon"`
