# Writes the Koholint Bakemon add-on from data/cards.json and the pictures in
# art/ (fetch_cards.py brings both up to date):
#
#   behavior pack  the cards, binder and booster pack items, a binder recipe
#                  per card, the card dealer and its trades, and the script
#   resource pack  card icons, card pictures for the viewer, the dealer's
#                  look, names
#
#   python3 make_pack.py && python3 build.py

import json, os, shutil
from PIL import Image, ImageDraw
import card_ui

BP, RP = 'Koholint Bakemon BP', 'Koholint Bakemon RP'
# The pack ids must never change once the add-on is on a world.
BP_UUID, BP_DATA, BP_SCRIPT = '7f4a8b80-a3ce-471a-914f-95366602c083', '80cf7a30-7762-458f-8da8-7d12e005ad55', '163dc3fb-01b4-4401-a379-152b05d9d7fd'
RP_UUID, RP_MODULE = 'bd9d39cd-6168-4369-8f3c-5e2cd127655d', 'aeeb0322-057d-44b2-abc4-d5f7d40c8b80'
VERSION = [1, 0, 2]  # what's on the server; the next update is 1.0.4 (1.0.3 was tried and rolled back)
MIN_ENGINE = [1, 26, 0]

RARITY_NAMES = {1: 'common', 2: 'uncommon', 3: 'rare', 4: 'double rare', 5: 'ultra rare', 6: 'legendary'}
RARITY_COLOURS = {1: '§f', 2: '§a', 3: '§9', 4: '§d', 5: '§6', 6: '§c'}

# Koholint coins: green = 1, red = 9, purple = 81.
COINS = {1: 'koholint:coin_1', 9: 'koholint:coin_2', 81: 'koholint:coin_3'}
BOOSTER_PRICE = 9
CARD_PRICES = {1: 2, 2: 4, 3: 7, 4: 13, 5: 27}  # legendary cards only come from booster packs

ELEMENT_COLOURS = {
    'grass': (92, 174, 74), 'fire': (226, 104, 60), 'water': (74, 144, 217), 'electric': (242, 200, 54), 'psychic': (200, 107, 200),
    'ground': (176, 136, 80), 'dark': (74, 62, 94), 'dragon': (106, 90, 205), 'fairy': (242, 159, 197), 'fighting': (181, 72, 58),
    'ice': (143, 214, 230), 'light': (245, 234, 160), 'normal': (184, 178, 160), 'steel': (154, 166, 178),
}
ITEM_CARD_COLOUR = (217, 201, 163)
ART_SIZE = (250, 350)  # card pictures in the pack (they tried 350x490 in 1.0.3 and liked this better)


def write(path, data):
    os.makedirs(os.path.dirname(path) or '.', exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
        f.write('\n')


def coins_for(price):
    wants = []
    for value in (81, 9, 1):
        n, price = divmod(price, value)
        if n:
            wants.append({'item': COINS[value], 'quantity': n})
    return wants


# ---------------------------------------------------------------------------
# Pictures

DIGITS = {
    '0': ['111', '101', '101', '101', '111'], '1': ['010', '110', '010', '010', '111'], '2': ['111', '001', '111', '100', '111'],
    '3': ['111', '001', '111', '001', '111'], '4': ['101', '101', '111', '001', '001'], '5': ['111', '100', '111', '001', '111'],
    '6': ['111', '100', '111', '101', '111'], '7': ['111', '001', '010', '010', '010'], '8': ['111', '101', '111', '101', '111'],
    '9': ['111', '101', '111', '001', '111'],
}


def card_icon(number, colour, rarity):
    """A 32x32 inventory icon: a little card in its element's colour, with its number."""
    img = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    shade = lambda c, f: tuple(max(0, min(255, round(v * f))) for v in c) + (255,)
    d.rounded_rectangle([4, 1, 27, 30], radius=2, fill=(60, 64, 72, 255))          # outline
    d.rounded_rectangle([5, 2, 26, 29], radius=2, fill=(206, 212, 220, 255))       # silver frame
    d.rectangle([7, 4, 24, 27], fill=shade(colour, 1.0))                           # element colour
    d.rectangle([7, 4, 24, 6], fill=shade(colour, 1.2))                            # a little shine on top
    d.rectangle([7, 10, 24, 22], fill=shade(colour, 0.55))                         # band behind the number
    x = 6
    for ch in number:                                                              # number, two pixels per dot
        for row, bits in enumerate(DIGITS[ch]):
            for col, b in enumerate(bits):
                if b == '1':
                    d.rectangle([x + col * 2, 11 + row * 2, x + col * 2 + 1, 12 + row * 2], fill=(255, 255, 255, 255))
        x += 7
    for i in range(rarity):                                                        # rarity pips
        px = 16 - rarity + i * 2
        d.point((px, 25), fill=(255, 214, 70, 255))
    return img


def small_png(img):
    """255 colours plus see-through: a third of the size, and it looks the same."""
    alpha = img.getchannel('A')
    q = img.convert('RGB').quantize(255, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG)
    pal = q.getpalette()[:255 * 3] + [0, 0, 0]
    q.putpalette(pal)
    q.paste(255, mask=alpha.point(lambda a: 255 if a < 128 else 0))
    return q


def binder_icon():
    img = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([5, 3, 27, 29], radius=2, fill=(40, 28, 64, 255))
    d.rounded_rectangle([6, 4, 26, 28], radius=2, fill=(108, 72, 160, 255))
    d.rectangle([6, 4, 8, 28], fill=(70, 46, 110, 255))                            # spine
    for y in (8, 16, 24):
        d.rectangle([5, y, 9, y + 1], fill=(220, 200, 120, 255))                   # rings
    d.rectangle([12, 9, 22, 23], fill=(206, 212, 220, 255))                        # a card on the cover
    d.rectangle([13, 10, 21, 22], fill=(92, 174, 74, 255))
    d.rectangle([13, 14, 21, 17], fill=(52, 100, 42, 255))
    return img


def booster_icon():
    img = Image.new('RGBA', (32, 32), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.polygon([(8, 2), (24, 2), (25, 4), (25, 28), (24, 30), (8, 30), (7, 28), (7, 4)], fill=(40, 30, 20, 255))
    d.rectangle([8, 3, 24, 29], fill=(230, 160, 40, 255))
    for y in range(3, 30, 3):
        d.line([(8, y), (24, y + 6)], fill=(250, 200, 90, 255))                    # foil shine
    d.rectangle([8, 3, 24, 6], fill=(170, 110, 30, 255))                           # crimped ends
    d.rectangle([8, 26, 24, 29], fill=(170, 110, 30, 255))
    d.ellipse([11, 11, 21, 21], fill=(255, 255, 255, 255))                         # emblem
    d.ellipse([13, 13, 19, 19], fill=(200, 60, 60, 255))
    return img


# The dealer: a villager-like trader in a top hat and a cardholder's coat.
# Box UV regions, matching the geometry below (u, v, w, h, d).
DEALER_BOXES = {
    'head': (0, 0, 8, 10, 8), 'nose': (32, 0, 2, 4, 2), 'body': (16, 20, 8, 12, 6), 'leg': (0, 22, 4, 12, 4),
    'arms': (40, 38, 8, 4, 4), 'brim': (0, 46, 10, 1, 10), 'crown': (40, 48, 6, 5, 6),
}


def dealer_texture():
    img = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    def box(name, colour, front=None):
        u, v, w, h, dd = DEALER_BOXES[name]
        shade = lambda f: tuple(max(0, min(255, round(c * f))) for c in colour) + (255,)
        d.rectangle([u + dd, v, u + dd + w - 1, v + dd - 1], fill=shade(1.15))                 # top
        d.rectangle([u + dd + w, v, u + dd + 2 * w - 1, v + dd - 1], fill=shade(0.7))          # bottom
        d.rectangle([u, v + dd, u + dd - 1, v + dd + h - 1], fill=shade(0.85))                 # side
        d.rectangle([u + dd, v + dd, u + dd + w - 1, v + dd + h - 1], fill=shade(1.0))         # front
        d.rectangle([u + dd + w, v + dd, u + 2 * dd + w - 1, v + dd + h - 1], fill=shade(0.85))  # other side
        d.rectangle([u + 2 * dd + w, v + dd, u + 2 * dd + 2 * w - 1, v + dd + h - 1], fill=shade(0.9))  # back
        if front:
            front(u + dd, v + dd)

    skin, coat, trim, dark = (196, 148, 112), (92, 62, 150), (232, 196, 80), (46, 38, 52)

    def face(x, y):
        d.rectangle([x, y, x + 7, y + 1], fill=(120, 84, 60, 255))                  # brows
        d.point((x + 1, y + 4), fill=(255, 255, 255, 255)); d.point((x + 2, y + 4), fill=(60, 140, 90, 255))
        d.point((x + 6, y + 4), fill=(255, 255, 255, 255)); d.point((x + 5, y + 4), fill=(60, 140, 90, 255))
        d.rectangle([x + 2, y + 7, x + 5, y + 7], fill=(140, 90, 70, 255))          # a small smile
        d.point((x + 1, y + 6), fill=(140, 90, 70, 255)); d.point((x + 6, y + 6), fill=(140, 90, 70, 255))

    def coat_front(x, y):
        d.rectangle([x + 3, y, x + 4, y + 11], fill=trim + (255,))                 # buttons line
        for by in (2, 5, 8):
            d.point((x + 3, y + by), fill=(255, 240, 180, 255))
        d.rectangle([x + 5, y + 2, x + 7, y + 6], fill=(230, 232, 236, 255))       # a card in the pocket
        d.rectangle([x + 6, y + 3, x + 6, y + 5], fill=(92, 174, 74, 255))

    def band(x, y):
        d.rectangle([x, y + 3, x + 5, y + 4], fill=trim + (255,))

    box('head', skin, face)
    box('nose', (180, 130, 96))
    box('body', coat, coat_front)
    box('leg', dark)
    box('arms', coat, lambda x, y: (d.rectangle([x + 3, y, x + 4, y + 3], fill=skin + (255,))))
    box('brim', dark)
    box('crown', dark, band)
    # The crown's band runs all the way round.
    u, v, w, h, dd = DEALER_BOXES['crown']
    d.rectangle([u, v + dd + 3, u + 2 * (w + dd) - 1, v + dd + 4], fill=trim + (255,))
    return img


# ---------------------------------------------------------------------------

def main():
    cards = json.load(open('data/cards.json', encoding='utf-8'))
    for p in (BP, RP):
        if os.path.exists(p):
            shutil.rmtree(p)

    # Manifests
    write(f'{BP}/manifest.json', {
        'format_version': 2,
        'header': {'name': 'Koholint Bakemon', 'description': 'Bakemon cards, binders and card dealers for Koholint.', 'uuid': BP_UUID, 'version': VERSION, 'min_engine_version': MIN_ENGINE},
        'modules': [
            {'type': 'data', 'uuid': BP_DATA, 'version': VERSION},
            {'type': 'script', 'language': 'javascript', 'uuid': BP_SCRIPT, 'version': VERSION, 'entry': 'scripts/main.js'},
        ],
        'dependencies': [
            {'uuid': RP_UUID, 'version': VERSION},
            {'module_name': '@minecraft/server', 'version': '2.4.0'},
            {'module_name': '@minecraft/server-ui', 'version': '2.0.0'},
        ],
    })
    write(f'{RP}/manifest.json', {
        'format_version': 2,
        'header': {'name': 'Koholint Bakemon', 'description': 'Pictures for the Bakemon cards and card dealers of Koholint.', 'uuid': RP_UUID, 'version': VERSION, 'min_engine_version': MIN_ENGINE},
        'modules': [{'type': 'resources', 'uuid': RP_MODULE, 'version': VERSION}],
        'dependencies': [{'uuid': BP_UUID, 'version': VERSION}],
        # Fine with Vibrant Visuals; without this, one pack switches them off for the whole world.
        'capabilities': ['pbr'],
    })

    texture_data = {}

    def item(identifier, name, icon, components):
        write(f'{BP}/items/{identifier.split(":")[1]}.json', {
            'format_version': '1.26.0',
            'minecraft:item': {
                'description': {'identifier': identifier, 'menu_category': {'category': 'items'}},
                'components': {'minecraft:icon': {'textures': {'default': icon}}, 'minecraft:display_name': {'value': name}, **components},
            },
        })

    # Cards
    script_cards = []
    for c in cards:
        n = c['card_number']
        colour = ELEMENT_COLOURS.get(c['type_1'], ITEM_CARD_COLOUR) if c['card_type'] == 'bakemon' else ITEM_CARD_COLOUR
        os.makedirs(f'{RP}/textures/bakemon/icons', exist_ok=True)
        card_icon(n, colour, c['rarity']).save(f'{RP}/textures/bakemon/icons/{n}.png')
        os.makedirs(f'{RP}/textures/bakemon/cards', exist_ok=True)
        small_png(Image.open(f'art/{c["image_filename"]}').convert('RGBA').resize(ART_SIZE, Image.LANCZOS)).save(f'{RP}/textures/bakemon/cards/{n}.png', optimize=True, transparency=255)
        texture_data[f'bakemon_card_{n}'] = {'textures': f'textures/bakemon/icons/{n}'}
        item(f'bakemon:card_{n}', f'{RARITY_COLOURS[c["rarity"]]}#{n} {c["name"]}', f'bakemon_card_{n}', {
            'minecraft:max_stack_size': 64,
            'minecraft:tags': {'tags': ['bakemon:card']},
            'bakemon:viewer': {},
        })
        # A binder: paper, the card, paper, and you keep the card.
        write(f'{BP}/recipes/binder_from_{n}.json', {
            'format_version': '1.20.10',
            'minecraft:recipe_shaped': {
                'description': {'identifier': f'bakemon:binder_from_{n}'},
                'tags': ['crafting_table'],
                'pattern': ['PCP'],
                'key': {'P': {'item': 'minecraft:paper'}, 'C': {'item': f'bakemon:card_{n}'}},
                'result': [{'item': 'bakemon:card_binder', 'count': 1}, {'item': f'bakemon:card_{n}', 'count': 1}],
                'unlock': [{'item': f'bakemon:card_{n}'}],
            },
        })
        abilities = []
        for i in (1, 2):
            if c[f'ability_{i}_name']:
                abilities.append({'name': c[f'ability_{i}_name'], 'cost': c[f'ability_{i}_cost'], 'text': c[f'ability_{i}_text'], 'damage': c[f'ability_{i}_damage']})
        script_cards.append({
            'number': n, 'name': c['name'], 'kind': c['card_type'], 'itemKind': c['item_kind'], 'rarity': c['rarity'], 'stage': c['stage'],
            'from': c['evolves_from'], 'hp': c['hp'], 'types': [t for t in (c['type_1'], c['type_2']) if t],
            'weak': [t for t in (c['weakness_1'], c['weakness_2']) if t], 'retreat': c['retreat_cost'],
            'abilities': abilities, 'effect': c['effect_text'], 'flavor': c['flavor_text'],
        })

    # Binder and booster pack
    os.makedirs(f'{RP}/textures/bakemon', exist_ok=True)
    binder_icon().save(f'{RP}/textures/bakemon/binder.png')
    booster_icon().save(f'{RP}/textures/bakemon/booster_pack.png')
    texture_data['bakemon_binder'] = {'textures': 'textures/bakemon/binder'}
    texture_data['bakemon_booster_pack'] = {'textures': 'textures/bakemon/booster_pack'}
    item('bakemon:card_binder', 'Card Binder', 'bakemon_binder', {'minecraft:max_stack_size': 1, 'bakemon:binder': {}})
    item('bakemon:booster_pack', '§6Bakemon Booster Pack', 'bakemon_booster_pack', {'minecraft:max_stack_size': 16, 'bakemon:booster': {}})
    write(f'{RP}/textures/item_texture.json', {'resource_pack_name': 'koholint_bakemon', 'texture_name': 'atlas.items', 'texture_data': texture_data})

    # The script and its card list
    os.makedirs(f'{BP}/scripts', exist_ok=True)
    shutil.copy('src/main.js', f'{BP}/scripts/main.js')
    with open(f'{BP}/scripts/cards.js', 'w', encoding='utf-8') as f:
        f.write('// Made by make_pack.py from data/cards.json.\n')
        f.write(f'export const RARITY_NAMES = {json.dumps(RARITY_NAMES)};\n')
        f.write(f'export const RARITY_COLOURS = {json.dumps(RARITY_COLOURS, ensure_ascii=False)};\n')
        f.write(f'export const CARD_MARK = {json.dumps(card_ui.CARD_MARK, ensure_ascii=False)}, BINDER_MARK = {json.dumps(card_ui.BINDER_MARK, ensure_ascii=False)};\n')
        f.write('export const CARDS = ' + json.dumps(script_cards, ensure_ascii=False, indent=0) + ';\n')

    # The card dealer's trades: booster packs always, and a few single cards
    # chosen when each dealer is first met, so every dealer's stock differs.
    def single(c):
        return {'wants': coins_for(CARD_PRICES[c['rarity']]), 'gives': [{'item': f'bakemon:card_{c["card_number"]}', 'quantity': 1}], 'max_uses': 1, 'reward_exp': False}
    by_rarity = lambda *rs: [single(c) for c in cards if c['rarity'] in rs]
    write(f'{BP}/trading/bakemon_dealer.json', {'tiers': [{'total_exp_required': 0, 'groups': [
        {'num_to_select': 1, 'trades': [{'wants': coins_for(BOOSTER_PRICE), 'gives': [{'item': 'bakemon:booster_pack', 'quantity': 1}], 'max_uses': 24, 'reward_exp': False}]},
        {'num_to_select': 3, 'trades': by_rarity(1, 2)},
        {'num_to_select': 2, 'trades': by_rarity(3, 4)},
        {'num_to_select': 1, 'trades': by_rarity(5)},
    ]}]})

    write(f'{BP}/entities/card_dealer.json', {
        'format_version': '1.21.0',
        'minecraft:entity': {
            'description': {'identifier': 'bakemon:card_dealer', 'is_spawnable': True, 'is_summonable': True, 'is_experimental': False},
            'components': {
                'minecraft:type_family': {'family': ['bakemon_dealer', 'npc', 'mob']},
                'minecraft:health': {'value': 20, 'max': 20},
                'minecraft:collision_box': {'width': 0.6, 'height': 1.95},
                'minecraft:physics': {},
                'minecraft:pushable': {'is_pushable': True, 'is_pushable_by_piston': True},
                'minecraft:movement': {'value': 0.5},
                'minecraft:movement.basic': {},
                'minecraft:jump.static': {},
                'minecraft:navigation.walk': {'can_path_over_water': False, 'avoid_water': True, 'can_open_doors': True, 'avoid_damage_blocks': True},
                'minecraft:breathable': {'total_supply': 15, 'suffocate_time': 0},
                'minecraft:nameable': {},
                'minecraft:persistent': {},
                'minecraft:trade_table': {'display_name': 'Card Dealer', 'table': 'trading/bakemon_dealer.json', 'new_screen': True, 'persist_trades': True},
                'minecraft:behavior.float': {'priority': 0},
                'minecraft:behavior.trade_with_player': {'priority': 1},
                'minecraft:behavior.look_at_trading_player': {'priority': 2},
                'minecraft:behavior.panic': {'priority': 3, 'speed_multiplier': 0.6},
                'minecraft:behavior.random_stroll': {'priority': 8, 'speed_multiplier': 0.5, 'xz_dist': 5, 'y_dist': 2},
                'minecraft:behavior.look_at_player': {'priority': 9, 'look_distance': 8, 'probability': 0.02},
                'minecraft:behavior.random_look_around': {'priority': 10},
            },
        },
    })

    # The dealer's look
    os.makedirs(f'{RP}/textures/entity/bakemon', exist_ok=True)
    dealer_texture().save(f'{RP}/textures/entity/bakemon/card_dealer.png')
    B = DEALER_BOXES
    write(f'{RP}/models/entity/card_dealer.geo.json', {
        'format_version': '1.12.0',
        'minecraft:geometry': [{
            'description': {'identifier': 'geometry.bakemon_card_dealer', 'texture_width': 64, 'texture_height': 64,
                            'visible_bounds_width': 2, 'visible_bounds_height': 3, 'visible_bounds_offset': [0, 1.5, 0]},
            'bones': [
                {'name': 'body', 'pivot': [0, 24, 0], 'cubes': [{'origin': [-4, 12, -3], 'size': [8, 12, 6], 'uv': list(B['body'][:2])}]},
                {'name': 'head', 'parent': 'body', 'pivot': [0, 24, 0], 'cubes': [
                    {'origin': [-4, 24, -4], 'size': [8, 10, 8], 'uv': list(B['head'][:2])},
                    {'origin': [-1, 23, -6], 'size': [2, 4, 2], 'uv': list(B['nose'][:2])},
                    {'origin': [-5, 34, -5], 'size': [10, 1, 10], 'uv': list(B['brim'][:2])},
                    {'origin': [-3, 35, -3], 'size': [6, 5, 6], 'uv': list(B['crown'][:2])},
                ]},
                {'name': 'arms', 'parent': 'body', 'pivot': [0, 22, 0], 'rotation': [-45, 0, 0], 'cubes': [{'origin': [-4, 16, -5], 'size': [8, 4, 4], 'uv': list(B['arms'][:2])}]},
                {'name': 'leg0', 'parent': 'body', 'pivot': [-2, 12, 0], 'cubes': [{'origin': [-4, 0, -2], 'size': [4, 12, 4], 'uv': list(B['leg'][:2])}]},
                {'name': 'leg1', 'parent': 'body', 'pivot': [2, 12, 0], 'mirror': True, 'cubes': [{'origin': [0, 0, -2], 'size': [4, 12, 4], 'uv': list(B['leg'][:2])}]},
            ],
        }],
    })
    write(f'{RP}/animations/card_dealer.animation.json', {
        'format_version': '1.8.0',
        'animations': {
            'animation.bakemon_card_dealer.look': {'loop': True, 'bones': {'head': {'rotation': ['query.target_x_rotation', 'query.target_y_rotation', 0]}}},
            'animation.bakemon_card_dealer.walk': {'loop': True, 'bones': {
                'leg0': {'rotation': ['math.cos(query.modified_distance_moved * 38.17) * 40.0 * query.modified_move_speed', 0, 0]},
                'leg1': {'rotation': ['-math.cos(query.modified_distance_moved * 38.17) * 40.0 * query.modified_move_speed', 0, 0]},
            }},
        },
    })
    write(f'{RP}/entity/card_dealer.entity.json', {
        'format_version': '1.10.0',
        'minecraft:client_entity': {'description': {
            'identifier': 'bakemon:card_dealer',
            'materials': {'default': 'entity_alphatest'},
            'textures': {'default': 'textures/entity/bakemon/card_dealer'},
            'geometry': {'default': 'geometry.bakemon_card_dealer'},
            'animations': {'look': 'animation.bakemon_card_dealer.look', 'walk': 'animation.bakemon_card_dealer.walk'},
            'scripts': {'animate': ['look', 'walk']},
            'render_controllers': ['controller.render.default'],
            'spawn_egg': {'base_color': '#5c3e96', 'overlay_color': '#e8c450'},
        }},
    })

    # The card menus' layout (see card_ui.py)
    write(f'{RP}/ui/server_form.json', card_ui.server_form('src/server_form.vanilla.json'))

    # Names
    os.makedirs(f'{RP}/texts', exist_ok=True)
    with open(f'{RP}/texts/en_US.lang', 'w', encoding='utf-8') as f:
        f.write('entity.bakemon:card_dealer.name=Card Dealer\n')
        f.write('item.spawn_egg.entity.bakemon:card_dealer.name=Card Dealer Spawn Egg\n')
    write(f'{RP}/texts/languages.json', ['en_US'])

    # Pack icons: a card on a soft background
    icon = Image.new('RGBA', (256, 256), (92, 62, 150, 255))
    art = Image.open(f'art/{cards[0]["image_filename"]}').convert('RGBA').resize((160, 224), Image.LANCZOS)
    icon.alpha_composite(art, (48, 16))
    for p in (BP, RP):
        icon.save(f'{p}/pack_icon.png')

    print(f'{len(cards)} cards written.')


if __name__ == '__main__':
    main()
