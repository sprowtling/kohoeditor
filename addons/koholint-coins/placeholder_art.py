# Draws simple placeholder coins (16x16 PNGs) and the pack icons. Only
# missing pictures are drawn, so replacing a coin's PNG with real art is safe.
import os
from PIL import Image

RP, BP = 'Koholint Coins RP', 'Koholint Coins BP'
COLOURS = {'coin_1': (82, 176, 74), 'coin_2': (206, 64, 58), 'coin_3': (146, 82, 196)}


def shade(c, f):
    return tuple(max(0, min(255, round(v * f))) for v in c) + (255,)


def coin(colour, marks):
    img = Image.new('RGBA', (16, 16), (0, 0, 0, 0))
    px = img.load()
    for y in range(16):
        for x in range(16):
            dx, dy = x - 7.5, y - 7.5
            d = (dx * dx + dy * dy) ** 0.5
            if d > 7: continue
            if d > 6: px[x, y] = shade(colour, 0.45)             # dark rim
            elif d > 5: px[x, y] = shade(colour, 1.25 if dx + dy < 0 else 0.8)  # bevel: lit top-left
            else: px[x, y] = shade(colour, 1.0)
    for x, y in [(5, 4), (4, 5), (5, 5)]: px[x, y] = shade(colour, 1.45)  # shine
    # Dots in the middle say what it's worth at a glance: 1, 2 or 3.
    spots = {1: [(7, 7)], 2: [(6, 7), (9, 8)], 3: [(6, 9), (8, 6), (10, 9)]}[marks]
    for x, y in spots:
        for ox, oy in [(0, 0), (1, 0), (0, 1), (1, 1)]: px[x + ox, y + oy] = shade(colour, 0.6)
    return img


for i, (cid, colour) in enumerate(COLOURS.items(), 1):
    path = f'{RP}/textures/items/koholint/{cid}.png'
    if not os.path.exists(path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        coin(colour, i).save(path)

# Pack icons: the three coins side by side, enlarged without blurring.
for pack in (RP, BP):
    path = f'{pack}/pack_icon.png'
    if os.path.exists(path): continue
    icon = Image.new('RGBA', (48, 48), (0, 0, 0, 0))
    for i, cid in enumerate(COLOURS):
        c = Image.open(f'{RP}/textures/items/koholint/{cid}.png')
        icon.alpha_composite(c, (i * 14 + 2, 16 + (-6, 4, -6)[i] // 2 * 2))
    icon.resize((256, 256), Image.NEAREST).save(path)
print('Pictures ready.')
