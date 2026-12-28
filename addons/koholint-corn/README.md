# Koholint Corn

Corn, tortillas, nopales, salsa and tacos, made to sit beside Farmer's Delight
(it uses its onions, tomatoes, cabbages, meat and milk, but none of its files).

- `make_pack.py` holds every item, recipe and number; `art.py` draws the
  pictures. Only missing pictures are drawn, so hand-made ones are kept.
- `python3 make_pack.py && python3 build.py`, then `node test/run.mjs`.
- Corn grows in 6 stages as one tall block. Picking it leaves the stalk. Kernels
  come from corn, wild corn (plains and savanna, new land only), and 1 in 25
  long grasses, so they can be found in land explored before this existed.
