# Draws every picture in Koholint Corn. Run by make_pack.py, or on its own to
# get art-preview.png. Only missing pictures are drawn into the pack, so any of
# them can be replaced with a hand-made one.
import math, os, random
from PIL import Image

H = lambda s: tuple(int(s[i:i + 2], 16) for i in (0, 2, 4)) + (255,)
YEL = [H(c) for c in ('7a4a12', 'c98a1c', 'efb92f', 'fbdc5c', 'fff3a6')]
GRN = [H(c) for c in ('1f4a26', '33702f', '4f9440', '7db653', 'b4db7c')]
TAN = [H(c) for c in ('7c4d1e', 'c08a45', 'e2b569', 'f3d594', 'fff0c4')]
RED = [H(c) for c in ('5c1220', '9c1f27', 'cf3a30', 'ea6a4a', 'ffb08a')]
WHT = [H(c) for c in ('8d7a63', 'd3c4a4', 'efe6cf', 'fffaf0', 'ffffff')]
BRN = [H(c) for c in ('2e1a10', '56331c', '7d4c28', 'a5693a', 'c98d57')]
CHAR = H('3a2716')


def new(w=16, h=16): return Image.new('RGBA', (w, h), (0, 0, 0, 0))
def put(im, x, y, c):
    if 0 <= x < im.width and 0 <= y < im.height: im.putpixel((x, y), c)
def has(im, x, y): return 0 <= x < im.width and 0 <= y < im.height and im.getpixel((x, y))[3] > 0


def outline(im, c):
    """Darkens the shape's own edge pixels, the way food icons usually are."""
    src = im.copy()
    for y in range(im.height):
        for x in range(im.width):
            if has(src, x, y) and not all(has(src, x + a, y + b) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))): put(im, x, y, c)
    return im


def ear(roasted=False, husk=True):
    im = new()
    ax, ay, bx, by = 3.2, 12.8, 13.0, 3.0
    L = math.hypot(bx - ax, by - ay); ux, uy = (bx - ax) / L, (by - ay) / L
    for y in range(16):
        for x in range(16):
            t = ((x - ax) * ux + (y - ay) * uy) / L; d = (x - ax) * -uy + (y - ay) * ux
            w = 2.9 * math.sqrt(max(0, 1 - max(0, (t - .55) / .5) ** 2)) if t > .15 else 2.2 + t * 4
            if -.02 <= t <= 1.03 and abs(d) <= w:
                edge = abs(d) > w - .95 or t > .97
                k = (x + 2 * y) % 3
                c = YEL[1] if edge else YEL[4] if d < -.6 and k == 0 else YEL[3] if k else YEL[2]
                if roasted and not edge and (x * 5 + y * 3) % 7 < 2: c = BRN[2]
                put(im, x, y, c)
            if husk and -.12 <= t <= .62:
                hw = 3.6 * math.sin(min(1, (t + .16) / .5) * 1.9)
                inner = 0 if t < .22 else (t - .22) * 7
                if inner <= abs(d) <= hw + .4: put(im, x, y, GRN[0] if abs(d) > hw - .5 else GRN[3] if d < 0 else GRN[2])
    for p in ((2, 13), (1, 14)): put(im, *p, GRN[1] if husk else BRN[2])
    return im


def kernels():
    im = new()
    for x, y in ((4, 9), (9, 11), (8, 6), (12, 8), (5, 13)):
        for a, b, c in ((0, 0, 3), (1, 0, 2), (0, 1, 2), (1, 1, 2), (0, -1, 4), (1, -1, 3), (0, 2, 1), (-1, 0, 1), (-1, 1, 1), (2, 0, 1), (2, 1, 0), (1, 2, 0)): put(im, x + a, y + b - 1, YEL[c])
        put(im, x, y - 2, WHT[2])
    return im


def disc(cx, cy, rx, ry, pal, spots=(), shade=1):
    im = new()
    for y in range(16):
        for x in range(16):
            r = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
            if r <= 1: put(im, x, y, pal[0 if r > .86 and (x - cx) + (y - cy) > 1 else 1 if r > .74 else 3 if (x - cx) + (y - cy) < shade else 2])
    for x, y in spots: put(im, x, y, pal[1])
    return im


def tortilla(): return disc(7.5, 8, 7, 5.6, TAN, ((5, 6), (6, 6), (10, 7), (8, 10), (9, 10), (4, 9), (11, 10), (8, 4)))


def masa():
    im = disc(7.5, 9, 6.3, 4.9, [YEL[0], TAN[1], YEL[3], YEL[4], WHT[3]], (), 0)
    for x, y in ((6, 7), (7, 7), (8, 8), (9, 8), (10, 7)): put(im, x, y, TAN[2])
    for x, y in ((4, 7), (5, 6)): put(im, x, y, WHT[3])
    return im


def nopal(grilled=False):
    im = new(); pal = GRN
    if grilled: pal = [H('26361b'), H('46602a'), H('6b8a3a'), H('8dab4e'), H('b7cd7c')]
    for y in range(16):
        for x in range(16):
            a, b = x - 7.8, y - 7.2; r = (a / (4.9 if y < 9 else 4.9 - (y - 8) * .55)) ** 2 + (b / 7) ** 2 if y < 14 else 9
            if r <= 1: put(im, x, y, pal[0 if r > .8 and a + b > 0 else 1 if r > .72 else 3 if a + b < 0 else 2])
    if grilled:
        for y in (4, 7, 10):
            for x in range(16):
                yy = y + (x - 8) // 3
                if has(im, x, yy): put(im, x, yy, CHAR)
    else:
        for x, y in ((6, 4), (9, 5), (7, 8), (10, 8), (5, 7), (8, 11)): put(im, x, y, WHT[3]); put(im, x, y + 1, pal[1])
        for x, y, c in ((9, 0, 3), (10, 0, 2), (9, 1, 2), (10, 1, 1)): put(im, x, y, RED[c])
    return im


def bowl(fill, bits):
    im = new()
    for y in range(7, 14):
        for x in range(16):
            half = 6.6 - max(0, y - 9) ** 1.35 * .75
            if abs(x - 7.5) <= half: put(im, x, y, BRN[0] if abs(x - 7.5) > half - 1 or y == 13 else BRN[3] if x < 6 else BRN[2])
    for y in range(5, 9):
        for x in range(16):
            if ((x - 7.5) / 5.7) ** 2 + ((y - 6.6) / 2.1) ** 2 <= 1: put(im, x, y, fill[3 if x < 6 else 2])
            elif ((x - 7.5) / 6.7) ** 2 + ((y - 6.8) / 2.9) ** 2 <= 1 and not has(im, x, y): put(im, x, y, BRN[1])
    for x, y, c in bits: put(im, x, y, c)
    return im


def salsa(): return bowl(RED, ((4, 6, WHT[3]), (8, 5, WHT[2]), (11, 7, WHT[3]), (6, 7, GRN[3]), (9, 6, GRN[2]), (7, 6, RED[1]), (10, 5, GRN[3]), (3, 7, RED[1]), (8, 8, RED[4])))
def chowder(): return bowl(TAN[:2] + [YEL[4], WHT[2], WHT[3]], ((4, 6, YEL[2]), (5, 7, YEL[3]), (8, 5, YEL[2]), (11, 6, YEL[2]), (9, 7, TAN[2]), (10, 7, TAN[2]), (7, 6, GRN[2]), (6, 5, TAN[2]), (12, 7, YEL[3])))


def taco(filling, sauce=False):
    """Fold at the bottom, round side up, filling showing between the two halves."""
    im = new()
    back = lambda x, y: ((x - 8.6) / 6.6) ** 2 + ((y - 12.4) / 9.6) ** 2
    fill = lambda x, y: ((x - 8.0) / 6.7) ** 2 + ((y - 12.4) / 9.2) ** 2
    front = lambda x, y: ((x - 6.6) / 6.3) ** 2 + ((y - 12.9) / 7.0) ** 2
    for y in range(13):
        for x in range(16):
            if back(x, y) <= 1: put(im, x, y, TAN[0] if back(x, y) > .82 else TAN[1])
    for y in range(12):
        for x in range(16):
            r = fill(x, y)
            if r <= .93 and front(x, y) > .9:
                a = math.atan2(12.4 - y, x - 8.0)
                c, d, bump = filling[int(a / math.pi * 9.5) % len(filling)]
                if r <= .74 + .19 * bump: put(im, x, y, c if r > .62 else d)
    if sauce:
        for x, y, c in ((3, 6, 2), (5, 4, 3), (6, 4, 2), (8, 3, 3), (9, 4, 2), (11, 4, 3), (12, 5, 2), (13, 7, 3), (13, 8, 2)): put(im, x, y, RED[c])
    for y in range(4, 14):
        for x in range(16):
            r = front(x, y)
            if r <= 1: put(im, x, y, TAN[0] if y == 13 or r > .9 and x > 9 else TAN[1] if r > .8 else TAN[4] if r > .6 and x < 6 else TAN[3] if x + y < 16 else TAN[2])
    for x, y in ((4, 10), (7, 9), (8, 9), (10, 11), (6, 12), (5, 8)): put(im, x, y, TAN[1])
    if sauce:
        for x, y, c in ((10, 8, 2), (10, 9, 2), (10, 10, 3), (4, 7, 2)): put(im, x, y, RED[c])
    return im


TACOS = {
    'nopal_taco': [(GRN[3], GRN[1], 1), (GRN[2], GRN[0], 1), (WHT[3], H('d9b8d8'), 0), (GRN[3], CHAR, 1)],
    'beef_taco': [(BRN[3], BRN[1], 0), (BRN[2], BRN[0], 1), (RED[3], RED[1], 1), (BRN[3], BRN[1], 0)],
    'bacon_potato_taco': [(YEL[4], TAN[2], 1), (H('c9574a'), H('7d2a26'), 1), (H('f0b79c'), H('a8443c'), 0), (YEL[3], TAN[1], 0)],
    'potato_taco': [(YEL[4], TAN[2], 0), (YEL[3], TAN[1], 1), (GRN[4], GRN[2], 1), (GRN[3], GRN[1], 0)],
}


def popcorn():
    im = new()
    for x, y in ((3, 10), (7, 11), (11, 10), (5, 7), (9, 7), (7, 4), (12, 7)):
        for a, b, c in ((0, 0, 3), (1, 0, 3), (0, 1, 2), (1, 1, 2), (-1, 0, 2), (0, -1, 4), (1, -1, 3), (2, 0, 1), (0, 2, 1), (1, 2, 1), (-1, 1, 1), (2, 1, 1)): put(im, x + a, y + b, WHT[c])
        put(im, x + (x % 2), y + 1, YEL[2])
    return im


def cornbread():
    im = new()
    for y in range(5, 13):
        for x in range(2, 14):
            s = (y - 5) // 2
            if x + y < 8 or x - y > 7: continue
            put(im, x, y, TAN[1] if y == 5 else TAN[2] if y == 6 else YEL[3] if (x + y) % 5 else YEL[4])
    outline(im, TAN[0])
    for x, y in ((5, 9), (8, 10), (10, 8), (7, 8)): put(im, x, y, YEL[2])
    return im


def leaf(im, y, side, length, base):
    """A long blade: up out of the stalk, over, and hanging down at the tip."""
    x0 = 7 if side < 0 else 8
    for i in range(1, length + 1):
        f = i / length
        yy = round(y + length * .75 * (1.9 * f - 2.35 * f * f) + (.6 if f < .5 else 0))
        put(im, x0 + side * i, base - yy, GRN[4 if .25 < f < .6 else 3])
        if f < .9: put(im, x0 + side * i, base - yy + 1, GRN[2 if side < 0 else 1])
        if f < .35: put(im, x0 + side * i, base - yy + 2, GRN[1])


def cob(im, side, y0, ripe, base):
    """An ear standing up against the stalk."""
    x0 = 6 if side < 0 else 9
    for y in range(8):
        w = 1 if y in (0, 7) else 2
        for a in range(w):
            x = x0 + side * a
            show = ripe and 2 <= y
            put(im, x, base - y0 - y, (YEL[3 if (a + y) % 2 else 2] if y < 7 else YEL[4]) if show else GRN[4 if a == 0 else 3])
        put(im, x0 + side * w, base - y0 - y, GRN[2 if y < 5 else 1] if y < 6 or not ripe else (0, 0, 0, 0))
    put(im, x0, base - y0 - 8, BRN[3] if ripe else GRN[4]); put(im, x0 + side, base - y0 - 8, BRN[2] if ripe else GRN[3])


def stalk(stage):
    """16 wide, up to 30 tall, on a 32x32 sheet (square sheets are safest for blocks)."""
    im = new(32, 32); base = 31
    if stage == 0:
        for x, hh in ((4, 3), (7, 5), (8, 4), (11, 3)):
            for y in range(hh): put(im, x, base - y, GRN[3 if y > 1 else 2])
        return im
    h = [0, 6, 13, 20, 27, 27][stage]
    # Lower leaves first, longest in the middle of the plant.
    spots = {1: [(2, 5), (4, 4)], 2: [(2, 6), (5, 7), (9, 6), (11, 5)], 3: [(2, 5), (5, 7), (9, 7), (13, 7), (16, 6), (18, 5)],
             4: [(2, 5), (5, 7), (10, 7), (14, 7), (19, 7), (22, 5)], 5: [(2, 5), (5, 7), (10, 7), (14, 7), (19, 7), (22, 5)]}[stage]
    for i, (y, n) in enumerate(spots): leaf(im, y, -1 if i % 2 else 1, n, base)
    for y in range(h):
        knot = y % 6 == 5
        put(im, 7, base - y, GRN[1] if knot else GRN[3]); put(im, 8, base - y, GRN[0] if knot else GRN[2])
    if stage in (1, 2, 3): put(im, 7, base - h, GRN[4]); put(im, 8, base - h + 1, GRN[3])
    if stage >= 4:
        ripe = stage == 5
        a, b = (YEL[3], TAN[1]) if ripe else (GRN[4], GRN[3])
        for x, y0, y1 in ((7, 26, 31), (8, 26, 30), (5, 27, 29), (4, 28, 30), (10, 27, 29), (11, 28, 30), (6, 26, 28), (9, 26, 28)):
            for y in range(y0, y1): put(im, x, 31 - y, a if (x + y) % 2 else b)
        cob(im, -1, 10, ripe, base); cob(im, 1, 15, ripe, base)
    return im


ITEMS = {
    'corn_kernels': kernels, 'corn': ear, 'roasted_corn': lambda: ear(True, False), 'popcorn': popcorn, 'masa': masa, 'tortilla': tortilla,
    'nopal': nopal, 'grilled_nopal': lambda: nopal(True), 'salsa': salsa, 'cornbread': cornbread, 'corn_chowder': chowder,
    **{k: (lambda f=f: taco(f)) for k, f in TACOS.items()}, **{k + '_salsa': (lambda f=f: taco(f, True)) for k, f in TACOS.items()},
}
STAGES = 6


def draw_missing(items_dir, blocks_dir):
    os.makedirs(items_dir, exist_ok=True); os.makedirs(blocks_dir, exist_ok=True)
    for name, f in ITEMS.items():
        p = f'{items_dir}/{name}.png'
        if not os.path.exists(p): f().save(p)
    for s in range(STAGES):
        p = f'{blocks_dir}/corn_stage{s}.png'
        if not os.path.exists(p): stalk(s).save(p)


if __name__ == '__main__':
    n = len(ITEMS); W = 10
    im = Image.new('RGBA', (W * 104, 104 * ((n + W - 1) // W) + 270), (139, 139, 139, 255))
    for i, f in enumerate(ITEMS.values()): im.alpha_composite(f().resize((96, 96), 0), (i % W * 104 + 4, i // W * 104 + 4))
    for s in range(STAGES): im.alpha_composite(stalk(s).crop((0, 0, 16, 32)).resize((128, 256), 0), (s * 160 + 20, im.height - 262))
    im.save('art-preview.png')
