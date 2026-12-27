# Koholint Bakemon

Bakemon cards for Koholint: the first set (#001–#120) as items to find,
collect and trade, with binders to keep them in and card dealers who sell
them for Koholint coins.

- **Cards:** a small numbered card in the inventory, coloured by element,
  with rarity pips. Use one to open a viewer with its picture, stats, moves
  and flavour text. Card names are coloured by rarity, the same rarities as
  the website.
- **Binders:** paper, a card, paper in a row on a crafting table. You get a
  binder and keep the card. A binder holds any number of cards and can be
  carried, stored or given away with its cards inside. Using it offers to
  file every card you're carrying, and lists its cards to view or take out.
  The recipe appears in the recipe book once a player has held a card.
- **Booster packs:** five cards, the last one rare or better.
- **Card dealers:** each sells booster packs (1 green coin, worth 9) and a few single
  cards chosen when the dealer is first met, so every dealer is different.
  They settle in villages by themselves: when a player comes near a village
  bell, a dealer moves in beside it (once per bell). There's also a spawn
  egg to place them by hand. Needs the Koholint Coins add-on.

## Updating

```bash
python3 fetch_cards.py path/to/playbakemon   # card list and pictures from the website
python3 make_pack.py                          # writes both packs
python3 build.py                              # dist/Koholint Bakemon.mcaddon
test/run.sh                                   # plays the script through its paces
```

`fetch_cards.py` only takes cards up to `RELEASED_UP_TO` (120): raise it when
a new set is out. Prices and booster odds are at the top of `make_pack.py`
and `src/main.js`. Raise `VERSION` in `make_pack.py` for every update that
goes on the server.

Never change a card's id (`bakemon:card_001`...) once players own cards.
