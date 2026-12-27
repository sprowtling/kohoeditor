# Writes the Koholint Coins add-on: a behavior pack (the three coin items and
# their recipes) and a resource pack (their pictures). Run it again after
# changing names or values below; it doesn't touch the coin pictures once
# they exist, so your own art is never overwritten.
#
#   python3 make_pack.py      writes the packs
#   python3 build.py          zips them into dist/Koholint Coins.mcaddon

import json, os, uuid

# The pack ids must never change once the add-on is on a world.
BP_UUID, BP_MODULE = 'dcbf27ca-8a3a-4b3b-81cf-ec40f8c5feec', '7b92b4b7-7e06-41a7-a20b-c021e9c03687'
RP_UUID, RP_MODULE = '7ff6f7e3-d43a-4027-be05-f4dfdd03346d', '6c42d5ec-189a-4b33-8ca7-c17879558316'
VERSION = [1, 0, 2]
MIN_ENGINE = [1, 21, 120]

# Each coin: its permanent id (never change it once players own coins) and the
# name players see (change it whenever you like).
COINS = [
    ('coin_1', 'Blue Coin'),
    ('coin_2', 'Green Coin'),
    ('coin_3', 'Purple Coin'),
]
PER_STEP = 9  # how many of one coin make one of the next

# Recipes stay out of the recipe book: a recipe is only shown once a player
# has held its "unlock" item, and nobody gets a barrier block in survival.
NEVER_UNLOCKED = [{'item': 'minecraft:barrier'}]

BP, RP = 'Koholint Coins BP', 'Koholint Coins RP'


def write(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=2)
        f.write('\n')


def manifest(name, description, header_uuid, module_uuid, module_type, depends_on):
    # "pbr" says the pack is fine with Vibrant Visuals; without it, one pack
    # switches Vibrant Visuals off for the whole world.
    extra = {'capabilities': ['pbr']} if module_type == 'resources' else {}
    return {**extra,
        'format_version': 2,
        'header': {'name': name, 'description': description, 'uuid': header_uuid, 'version': VERSION, 'min_engine_version': MIN_ENGINE},
        'modules': [{'type': module_type, 'uuid': module_uuid, 'version': VERSION}],
        'dependencies': [{'uuid': depends_on, 'version': VERSION}],
    }


write(f'{BP}/manifest.json', manifest('Koholint Coins', 'The coins of Koholint.', BP_UUID, BP_MODULE, 'data', RP_UUID))
write(f'{RP}/manifest.json', manifest('Koholint Coins', 'Pictures for the coins of Koholint.', RP_UUID, RP_MODULE, 'resources', BP_UUID))

texture_data = {}
for cid, name in COINS:
    write(f'{BP}/items/{cid}.json', {
        'format_version': '1.21.40',
        'minecraft:item': {
            'description': {'identifier': f'koholint:{cid}', 'menu_category': {'category': 'items'}},
            'components': {
                'minecraft:icon': {'textures': {'default': f'koholint_{cid}'}},
                'minecraft:display_name': {'value': name},
                'minecraft:max_stack_size': 64,
            },
        },
    })
    texture_data[f'koholint_{cid}'] = {'textures': f'textures/items/koholint/{cid}'}

write(f'{RP}/textures/item_texture.json', {'resource_pack_name': 'koholint_coins', 'texture_name': 'atlas.items', 'texture_data': texture_data})


def recipe(rid, ingredient, count_in, result, count_out):
    return {
        'format_version': '1.20.10',
        'minecraft:recipe_shapeless': {
            'description': {'identifier': f'koholint:{rid}'},
            'tags': ['crafting_table'],
            'ingredients': [{'item': f'koholint:{ingredient}', 'count': count_in}],
            'result': {'item': f'koholint:{result}', 'count': count_out},
            'unlock': NEVER_UNLOCKED,
        },
    }


for (small, _), (big, _) in zip(COINS, COINS[1:]):
    write(f'{BP}/recipes/{big}_from_{small}.json', recipe(f'{big}_from_{small}', small, PER_STEP, big, 1))
    write(f'{BP}/recipes/{small}_from_{big}.json', recipe(f'{small}_from_{big}', big, 1, small, PER_STEP))

print('Packs written.')
