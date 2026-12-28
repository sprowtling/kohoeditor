# Writes Koholint Corn: corn, tortillas, nopales, salsa and tacos, to sit beside
# Farmer's Delight (it uses its onions, tomatoes, cabbages, meat and milk).
#
#   python3 make_pack.py     writes both packs (needs Pillow for the pictures)
#   python3 build.py         zips them into dist/Koholint Corn.mcaddon
import json, os
import art

# The pack ids must never change once the add-on is on a world.
BP_ID, BP_DATA, BP_SCRIPT = 'ee58158c-7ef6-4451-8568-cf130587ef6c', 'd52da2f5-c712-4cdf-96a0-e55afebaa667', 'a2572dcc-43a4-4fda-89eb-7675797425d1'
RP_ID, RP_MODULE = '9af3d38a-fe7d-480c-a44f-af4a2da58286', 'ec244152-c8db-4863-81c0-08785ae8a570'
VERSION = [1, 0, 0]
MIN_ENGINE = [1, 26, 0]
BP, RP = 'Koholint Corn BP', 'Koholint Corn RP'
FD = 'farmersdelight:'
K = 'koholint:'

# id: (name, food points, saturation, extra). None: not food by itself.
# Farmer's Delight for comparison: hamburger 11, mixed salad 6, cooked bacon 4.
ITEMS = {
    'corn_kernels': ('Corn Kernels', None, 0, {'plant': True}),
    'corn': ('Corn', 2, 0.3, {}),
    'roasted_corn': ('Roasted Corn', 6, 0.6, {}),
    'popcorn': ('Popcorn', 2, 0.3, {'quick': True}),
    'masa': ('Masa', None, 0, {}),
    'tortilla': ('Tortilla', 4, 0.5, {}),
    'nopal': ('Nopal', 1, 0.2, {}),
    'grilled_nopal': ('Grilled Nopal', 5, 0.6, {}),
    'salsa': ('Salsa', 4, 0.5, {'bowl': True}),
    'cornbread': ('Cornbread', 6, 0.6, {}),
    'corn_chowder': ('Corn Chowder', 10, 0.8, {'bowl': True}),
    'nopal_taco': ('Nopal Taco', 9, 0.8, {}),
    'beef_taco': ('Beef Taco', 11, 0.8, {}),
    'bacon_potato_taco': ('Bacon and Potato Taco', 11, 0.8, {}),
    'potato_taco': ('Potato Taco', 9, 0.8, {}),
}
TACOS = ['nopal_taco', 'beef_taco', 'bacon_potato_taco', 'potato_taco']
for t in TACOS:
    n, food, sat, extra = ITEMS[t]
    ITEMS[t + '_salsa'] = (n + ' with Salsa', food + 2, 0.9, extra)

# What the cook makes from what, on a stove, skillet, furnace, smoker or campfire.
COOKED = {'corn': 'roasted_corn', 'corn_kernels': 'popcorn', 'masa': 'tortilla', 'nopal': 'grilled_nopal'}

item = lambda i, n=1: {'item': i, **({'count': n} if n > 1 else {})}
# Crafting table: name -> (ingredients, results)
CRAFTED = {
    'corn_kernels': ([item(K + 'corn')], [item(K + 'corn_kernels', 2)]),
    'masa': ([item(K + 'corn'), item(K + 'corn'), item('minecraft:water_bucket')], [item(K + 'masa', 4), item('minecraft:water_bucket')]),
    'nopal': ([item('minecraft:cactus')], [item(K + 'nopal', 2)]),
    'salsa': ([item(FD + 'tomato'), item(FD + 'tomato'), item(FD + 'onion'), item('minecraft:bowl')], [item(K + 'salsa')]),
    'cornbread': ([item(K + 'masa'), {'tag': 'minecraft:egg'}, item(FD + 'milk_bottle')], [item(K + 'cornbread', 2), item('minecraft:glass_bottle')]),
    'nopal_taco': ([item(K + 'tortilla'), item(K + 'grilled_nopal'), item(FD + 'onion')], [item(K + 'nopal_taco')]),
    'beef_taco': ([item(K + 'tortilla'), item(FD + 'beef_patty'), item(FD + 'tomato')], [item(K + 'beef_taco')]),
    'bacon_potato_taco': ([item(K + 'tortilla'), item(FD + 'cooked_bacon'), item('minecraft:baked_potato')], [item(K + 'bacon_potato_taco')]),
    'potato_taco': ([item(K + 'tortilla'), item('minecraft:baked_potato'), {'tag': FD + 'is_cabbage'}], [item(K + 'potato_taco')]),
    **{t + '_salsa': ([item(K + t), item(K + 'salsa')], [item(K + t + '_salsa'), item('minecraft:bowl')]) for t in TACOS},
}


def write(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        if isinstance(data, str): f.write(data)
        else: json.dump(data, f, indent=2, ensure_ascii=False); f.write('\n')


def manifest(kind):
    head = {'name': 'Koholint Corn', 'description': 'Corn, tortillas, nopales, salsa and tacos. Goes with Farmer\'s Delight.', 'uuid': BP_ID if kind == 'bp' else RP_ID, 'version': VERSION, 'min_engine_version': MIN_ENGINE}
    if kind == 'rp':
        return {'format_version': 2, 'header': head, 'modules': [{'type': 'resources', 'uuid': RP_MODULE, 'version': VERSION}], 'dependencies': [{'uuid': BP_ID, 'version': VERSION}],
                'capabilities': ['pbr']}  # without this, Vibrant Visuals turns off for the whole world
    return {'format_version': 2, 'header': head,
            'modules': [{'type': 'data', 'uuid': BP_DATA, 'version': VERSION}, {'type': 'script', 'language': 'javascript', 'uuid': BP_SCRIPT, 'version': VERSION, 'entry': 'scripts/main.js'}],
            'dependencies': [{'uuid': RP_ID, 'version': VERSION}, {'module_name': '@minecraft/server', 'version': '2.4.0'}]}


def item_file(i, name, food, sat, extra):
    c = {'minecraft:icon': {'textures': {'default': f'koholint_{i}'}}, 'minecraft:display_name': {'value': name}, 'minecraft:max_stack_size': 16 if extra.get('bowl') else 64,
         'minecraft:compostable': {'composting_chance': 35 if food is None or food < 4 else 65}}
    if food is not None:
        c['minecraft:food'] = {'can_always_eat': False, 'nutrition': food, 'saturation_modifier': sat, **({'using_converts_to': 'minecraft:bowl'} if extra.get('bowl') else {})}
        c['minecraft:use_animation'] = 'eat'
        c['minecraft:use_modifiers'] = {'use_duration': 0.8 if extra.get('quick') else 1.6, 'movement_modifier': 0.4}
    if extra.get('plant'):
        c['minecraft:block_placer'] = {'block': K + 'corn_crop', 'use_on': ['minecraft:farmland', FD + 'rich_soil_farmland']}
        c[FD + 'seed'] = K + 'corn_crop'  # lets it be planted on Farmer's Delight's rich soil too
    return {'format_version': '1.26.0', 'minecraft:item': {'description': {'identifier': K + i, 'menu_category': {'category': 'nature' if i in ('corn', 'corn_kernels', 'nopal') else 'items'}}, 'components': c}}


LAST = art.STAGES - 1
def look(stage): return {'minecraft:geometry': 'geometry.koholint_corn', 'minecraft:material_instances': {'*': {'texture': f'koholint_corn_stage{stage}', 'render_method': 'alpha_test', 'ambient_occlusion': False, 'face_dimming': False}}}


PLANT = {
    'minecraft:collision_box': False, 'minecraft:light_dampening': 0, 'minecraft:destructible_by_mining': {'seconds_to_destroy': 0.0}, 'minecraft:destructible_by_explosion': {'explosion_resistance': 0.0},
    'minecraft:flammable': {'catch_chance_modifier': 30, 'destroy_chance_modifier': 60}, 'minecraft:movable': {'movement_type': 'popped'}, 'minecraft:connection_rule': {'accepts_connections_from': 'none'},
    'minecraft:liquid_detection': {'detection_rules': [{'on_liquid_touches': 'popped'}]}, 'minecraft:precipitation_interactions': {'precipitation_behavior': 'none'},
}
crop = {'format_version': '1.26.0', 'minecraft:block': {
    'description': {'identifier': K + 'corn_crop', 'states': {K + 'growth': list(range(art.STAGES))}},
    'components': {**PLANT, **look(0), K + 'corn': {}, 'minecraft:loot': 'loot_tables/koholint/corn_young.json', 'minecraft:selection_box': {'origin': [-6, 0, -6], 'size': [12, 16, 12]},
        'minecraft:placement_filter': {'conditions': [{'allowed_faces': ['up'], 'block_filter': ['minecraft:farmland', FD + 'rich_soil_farmland']}]},
        # These tell Farmer's Delight's rich soil how to hurry it along.
        'tag:crop': {}, f'tag:max_growth:{LAST}': {}, f'tag:growth_property:{K}growth': {}},
    'permutations': [{'condition': f"query.block_state('{K}growth') == {s}", 'components': {**look(s), **({'minecraft:selection_box': {'origin': [-6, 0, -6], 'size': [12, [5, 7, 14][s], 12]}} if s < 3 else {}), **({'minecraft:loot': 'loot_tables/koholint/corn_ripe.json'} if s == LAST else {})}} for s in range(art.STAGES)]}}
wild = {'format_version': '1.26.0', 'minecraft:block': {
    'description': {'identifier': K + 'wild_corn', 'menu_category': {'category': 'nature'}},
    'components': {**PLANT, **look(LAST), 'minecraft:loot': 'loot_tables/koholint/corn_wild.json', 'minecraft:selection_box': {'origin': [-6, 0, -6], 'size': [12, 16, 12]},
        'minecraft:placement_filter': {'conditions': [{'allowed_faces': ['up'], 'block_filter': [{'tags': "q.any_tag('dirt', 'grass')"}]}]}}}}
drops = lambda *pairs: {'pools': [{'rolls': 1, **({'conditions': [{'condition': 'random_chance', 'chance': 0.5}]} if not a else {}), 'entries': [{'type': 'item', 'name': K + i, 'functions': [{'function': 'set_count', 'count': {'min': max(a, 1), 'max': b}}]}]} for i, a, b in pairs]}
cross = lambda axis: {'origin': [-8, -1, 0], 'size': [16, 30, 0], 'pivot': [0, 7, 0], 'rotation': [0, axis, 0], 'uv': {'north': {'uv': [0, 2], 'uv_size': [16, 30]}}}


def particle(i, where, size):
    """A flat picture of the food lying on Farmer's Delight's stove or skillet."""
    return {'format_version': '1.10.0', 'particle_effect': {'description': {'identifier': f'{K}{where}_{i}', 'basic_render_parameters': {'material': 'particles_alpha', 'texture': f'textures/items/koholint/{i}'}},
        'components': {'minecraft:emitter_lifetime_once': {'active_time': 0.12}, 'minecraft:emitter_rate_steady': {'spawn_rate': 1250, 'max_particles': 60},
            'minecraft:emitter_shape_box': {'offset': [0, size / 16, 0], 'half_dimensions': [0, size / 16, 0], 'direction': 'outwards'}, 'minecraft:particle_initial_speed': 0, 'minecraft:particle_motion_dynamic': {},
            'minecraft:particle_lifetime_expression': {'max_lifetime': 0.05}, 'minecraft:particle_appearance_lighting': {},
            'minecraft:particle_appearance_billboard': {'size': [size, size], 'facing_camera_mode': 'emitter_transform_xz', 'uv': {'texture_width': 16, 'texture_height': 16, 'uv': [0, 0], 'uv_size': [16, 16]}}}}}


def main():
    write(f'{BP}/manifest.json', manifest('bp')); write(f'{RP}/manifest.json', manifest('rp'))
    for i, (name, food, sat, extra) in ITEMS.items(): write(f'{BP}/items/{i}.json', item_file(i, name, food, sat, extra))
    write(f'{BP}/blocks/corn_crop.json', crop); write(f'{BP}/blocks/wild_corn.json', wild)
    write(f'{BP}/loot_tables/koholint/corn_young.json', drops(('corn_kernels', 1, 1)))
    write(f'{BP}/loot_tables/koholint/corn_ripe.json', drops(('corn', 1, 3), ('corn_kernels', 1, 1)))
    write(f'{BP}/loot_tables/koholint/corn_wild.json', drops(('corn', 0, 1), ('corn_kernels', 1, 2)))
    for r, (ing, res) in CRAFTED.items():
        write(f'{BP}/recipes/{r}.json', {'format_version': '1.12', 'minecraft:recipe_shapeless': {'description': {'identifier': f'{K}{r}_crafted'}, 'tags': ['crafting_table'], 'ingredients': ing, 'result': res if len(res) > 1 else res[0]}})
    for a, b in COOKED.items():
        write(f'{BP}/recipes/cook_{b}.json', {'format_version': '1.17', 'minecraft:recipe_furnace': {'description': {'identifier': f'{K}{b}_cooked'}, 'tags': ['furnace', 'smoker', 'campfire', 'soul_campfire'], 'input': K + a, 'output': K + b}})
    # Wild corn, in patches on open grassland that nobody has visited yet.
    write(f'{BP}/features/wild_corn_feature.json', {'format_version': '1.20.20', 'minecraft:single_block_feature': {'description': {'identifier': K + 'wild_corn_feature'}, 'places_block': K + 'wild_corn', 'enforce_survivability_rules': True, 'enforce_placement_rules': False, 'may_attach_to': {'bottom': [{'name': 'minecraft:grass'}, {'name': 'minecraft:grass_block'}]}, 'may_replace': ['minecraft:air']}})
    write(f'{BP}/features/scatter_wild_corn_feature.json', {'format_version': '1.20.20', 'minecraft:scatter_feature': {'description': {'identifier': K + 'scatter_wild_corn_feature'}, 'places_feature': K + 'wild_corn_feature', 'iterations': 18, 'x': {'distribution': 'gaussian', 'extent': [3, 12]}, 'y': 'query.above_top_solid(variable.worldx, variable.worldz)', 'z': {'distribution': 'gaussian', 'extent': [3, 12]}}})
    write(f'{BP}/feature_rules/wild_corn_feature_rules.json', {'format_version': '1.20.20', 'minecraft:feature_rules': {'description': {'identifier': K + 'wild_corn_feature_rules', 'places_feature': K + 'scatter_wild_corn_feature'},
        'conditions': {'placement_pass': 'surface_pass', 'minecraft:biome_filter': [{'any_of': [{'test': 'has_biome_tag', 'operator': '==', 'value': 'plains'}, {'test': 'has_biome_tag', 'operator': '==', 'value': 'savanna'}]}]},
        'distribution': {'iterations': 1, 'scatter_chance': 3, 'coordinate_eval_order': 'xzy', 'x': 0, 'y': 0, 'z': 0}}})
    write(f'{BP}/scripts/main.js', open('src/main.js', encoding='utf-8').read())
    art.draw_missing(f'{RP}/textures/items/koholint', f'{RP}/textures/blocks/koholint')
    write(f'{RP}/textures/item_texture.json', {'resource_pack_name': 'koholint_corn', 'texture_name': 'atlas.items', 'texture_data': {f'koholint_{i}': {'textures': f'textures/items/koholint/{i}'} for i in ITEMS}})
    write(f'{RP}/textures/terrain_texture.json', {'resource_pack_name': 'koholint_corn', 'texture_name': 'atlas.terrain', 'padding': 8, 'num_mip_levels': 4, 'texture_data': {f'koholint_corn_stage{s}': {'textures': f'textures/blocks/koholint/corn_stage{s}'} for s in range(art.STAGES)}})
    write(f'{RP}/blocks.json', {'format_version': [1, 1, 0], K + 'corn_crop': {'sound': 'grass'}, K + 'wild_corn': {'sound': 'grass'}})
    write(f'{RP}/models/blocks/koholint_corn.geo.json', {'format_version': '1.12.0', 'minecraft:geometry': [{'description': {'identifier': 'geometry.koholint_corn', 'texture_width': 32, 'texture_height': 32, 'visible_bounds_width': 2, 'visible_bounds_height': 3, 'visible_bounds_offset': [0, 1, 0]}, 'bones': [{'name': 'corn', 'pivot': [0, 0, 0], 'cubes': [cross(45), cross(-45)]}]}]})
    write(f'{RP}/texts/languages.json', ['en_US']); write(f'{RP}/texts/en_US.lang', f'tile.{K}corn_crop.name=Corn\ntile.{K}wild_corn.name=Wild Corn\n')
    for i in COOKED:
        write(f'{RP}/particles/koholint/stove_{i}.json', particle(i, 'stove', 0.15)); write(f'{RP}/particles/koholint/skillet_{i}.json', particle(i, 'skillet', 0.25))
    icon = art.taco(art.TACOS['nopal_taco'], True).resize((256, 256), 0)
    for p in (BP, RP): icon.save(f'{p}/pack_icon.png')
    print('Packs written:', len(ITEMS), 'items,', len(CRAFTED) + len(COOKED), 'recipes')


if __name__ == '__main__': main()
