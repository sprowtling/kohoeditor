# Koholint Coins

An add-on with three coins for Koholint, worth 1, 9 and 81:

- 9 Blue Coins make 1 Green Coin, and 9 Green Coins make 1 Purple Coin (in a crafting table).
- 1 Green Coin breaks back into 9 Blue Coins, and 1 Purple Coin into 9 Green Coins.
- The recipes don't show in the recipe book, so players find them out for themselves.

`dist/Koholint Coins.mcaddon` is the add-on, ready to open in Minecraft.

## Putting your own coin pictures in

Replace the three pictures in
`Koholint Coins RP/textures/items/koholint/` (`coin_1.png`, `coin_2.png`,
`coin_3.png`) with your own 16×16 PNGs, keeping the file names. Then run
`python3 build.py` to make a new `.mcaddon`. The pack icons are made from the
coins: delete `pack_icon.png` in both pack folders and run `python3 placeholder_art.py`.

When you update the add-on on a world, raise `VERSION` in `make_pack.py`
(1.0.0 to 1.0.1, say) and run it before `build.py`, so Minecraft knows it's a
new version.

## Names and values

Coin names and how many make the next coin are at the top of `make_pack.py`.
Change them there and run `python3 make_pack.py`, then `python3 build.py`.
Never change a coin's id (`coin_1`...) once players own coins: the game knows
coins by their id, so a changed id would make existing coins disappear.

## Files

- `make_pack.py` writes the item and recipe files and both manifests.
- `placeholder_art.py` draws placeholder coins for any picture that's missing (needs Pillow).
- `build.py` zips both packs into `dist/Koholint Coins.mcaddon`.
