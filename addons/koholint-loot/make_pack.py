# Writes Koholint Loot: a behavior pack that adds coins and Bakemon cards to
# the chests of generated places. Everything the chests normally hold stays
# exactly as Mojang made it; ours is an extra draw on top.
#
#   python3 make_pack.py <folder of Mojang's loot_tables/chests files>
#   python3 build.py
#
# A chest rolls its loot when it's first opened, so this reaches every chest
# nobody has opened yet, wherever it is and whenever it generates.
import json, os, random, shutil, sys

# The pack ids must never change once the add-on is on a world.
BP_UUID, BP_MODULE = 'c5b8d0a4-6d0e-4f0b-9f0e-0f3b2a7c1e55', '2e7f4c19-93ab-4a55-8b1d-6a4a0c9d7b21'
VERSION = [1, 0, 0]
MIN_ENGINE = [1, 21, 120]
BP = 'Koholint Loot BP'

NOTHING = None
coin = lambda n, lo, hi, weight: (f'koholint:coin_{n}', lo, hi, weight)
PACK = lambda lo, hi, weight: ('bakemon:booster_pack', lo, hi, weight)
CARD = lambda weight: ('card', 1, 1, weight)
nothing = lambda weight: (NOTHING, 0, 0, weight)

# The odds. Each chest draws once from "coins" and once from "cards"; the last
# number is the weight (each list adds up to 100, so they read as percent).
# Coins are worth 1 (green), 9 (red) and 81 (purple). A booster pack costs 9.
ODDS = {
    'everyday': {
        'coins': [nothing(40), coin(1, 2, 6, 46), coin(2, 1, 1, 13), coin(3, 1, 1, 1)],
        'cards': [nothing(65), CARD(20), PACK(1, 1, 15)],
    },
    'treasure': {
        'coins': [nothing(25), coin(1, 4, 9, 35), coin(2, 1, 3, 35), coin(3, 1, 1, 5)],
        'cards': [nothing(45), CARD(20), PACK(1, 2, 35)],
    },
}
CHESTS = {
    'everyday': ['simple_dungeon', 'abandoned_mineshaft', 'jungle_temple', 'igloo_chest', 'shipwrecksupply', 'pillager_outpost',
                 'ruined_portal', 'underwater_ruin_small', 'nether_bridge', 'stronghold_corridor', 'stronghold_crossing',
                 'bastion_bridge', 'bastion_hoglin_stable', 'bastion_other'],
    'treasure': ['desert_pyramid', 'stronghold_library', 'end_city_treasure', 'woodland_mansion', 'buriedtreasure', 'shipwrecktreasure',
                 'underwater_ruin_big', 'ancient_city', 'bastion_treasure'],
}
# A loose card: how likely each rarity is (the same as in a booster pack).
RARITY = {1: 50, 2: 30, 3: 14, 4: 5, 5: 1, 6: 0.25}


def entry(name, lo, hi, weight):
    if name is NOTHING:
        return {'type': 'empty', 'weight': weight}
    if name == 'card':
        return {'type': 'loot_table', 'name': 'loot_tables/koholint/card.json', 'weight': weight}
    e = {'type': 'item', 'name': name, 'weight': weight}
    if (lo, hi) != (1, 1):
        e['functions'] = [{'function': 'set_count', 'count': {'min': lo, 'max': hi}}]
    return e


def write(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=2)
        f.write('\n')


def card_table():
    cards = json.load(open('../koholint-bakemon/data/cards.json', encoding='utf-8'))
    n = {r: sum(c['rarity'] == r for c in cards) for r in RARITY}
    # Weights are whole numbers in the game, so scale up before sharing out.
    return {'pools': [{'rolls': 1, 'entries': [
        {'type': 'item', 'name': f"bakemon:card_{c['card_number']}", 'weight': max(1, round(RARITY[c['rarity']] / n[c['rarity']] * 1000))} for c in cards]}]}


if __name__ == '__main__':
    source = sys.argv[1]
    shutil.rmtree(BP, ignore_errors=True)
    write(f'{BP}/manifest.json', {
        'format_version': 2,
        'header': {'name': 'Koholint Loot', 'description': 'Coins and Bakemon cards in the chests of old places.', 'uuid': BP_UUID, 'version': VERSION, 'min_engine_version': MIN_ENGINE},
        'modules': [{'type': 'data', 'uuid': BP_MODULE, 'version': VERSION}],
    })
    write(f'{BP}/loot_tables/koholint/card.json', card_table())
    for tier, chests in CHESTS.items():
        for chest in chests:
            table = json.load(open(os.path.join(source, chest + '.json'), encoding='utf-8'))
            for kind in ('coins', 'cards'):
                table['pools'].append({'rolls': 1, 'entries': [entry(*e) for e in ODDS[tier][kind]]})
            write(f'{BP}/loot_tables/chests/{chest}.json', table)
    # What that comes to, in green coins, over many chests.
    for tier, odds in ODDS.items():
        assert all(sum(e[3] for e in odds[k]) == 100 for k in odds), tier
        worth = sum((lo + hi) / 2 * w / 100 * {'1': 1, '2': 9, '3': 81}[name[-1]] for name, lo, hi, w in odds['coins'] if name)
        print(f'{tier}: {len(CHESTS[tier])} kinds of chest, about {worth:.1f} green coins a chest on average')
