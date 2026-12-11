# Brings the card list and card art up to date from the Bakemon website:
# the card list from its database (the same public view the website reads)
# into data/cards.json, and each card's picture from Neocities into art/.
#
#   python3 fetch_cards.py path/to/playbakemon
#
# The playbakemon checkout is only read for the database's public address
# and key (in shared-header.js), so no key is kept here. Only released cards
# come in: raise RELEASED_UP_TO when a new set is out on the website.

import json, os, re, sys, urllib.request

RELEASED_UP_TO = 120
IMAGE_BASE = 'https://hxa.neocities.org/bakemon/cards/'
KEEP = ['card_number', 'name', 'card_type', 'item_kind', 'rarity', 'stage', 'evolves_from', 'hp', 'type_1', 'type_2',
        'weakness_1', 'weakness_2', 'retreat_cost', 'ability_1_name', 'ability_1_cost', 'ability_1_text', 'ability_1_damage',
        'ability_2_name', 'ability_2_cost', 'ability_2_text', 'ability_2_damage', 'effect_text', 'flavor_text', 'image_filename']


def site_settings(checkout):
    text = open(os.path.join(checkout, 'shared-header.js'), encoding='utf-8').read()
    url = re.search(r'BAKEMON_SUPABASE_URL\s*=\s*"([^"]+)"', text).group(1)
    key = re.search(r'BAKEMON_SUPABASE_ANON_KEY\s*=\s*"([^"]+)"', text).group(1)
    return url, key


def get(url, headers=None):
    req = urllib.request.Request(url, headers={'User-Agent': 'koholint-bakemon-pack', **(headers or {})})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def main():
    if len(sys.argv) != 2:
        sys.exit('Usage: python3 fetch_cards.py path/to/playbakemon')
    url, key = site_settings(sys.argv[1])
    rows = json.loads(get(f'{url}/rest/v1/cards?select=*&order=card_number', {'apikey': key, 'Authorization': f'Bearer {key}'}))
    cards = [{k: r.get(k) for k in KEEP} for r in rows if int(r['card_number']) <= RELEASED_UP_TO]
    os.makedirs('data', exist_ok=True)
    with open('data/cards.json', 'w', encoding='utf-8') as f:
        json.dump(cards, f, indent=1, ensure_ascii=False)
    os.makedirs('art', exist_ok=True)
    fetched = 0
    for c in cards:
        path = os.path.join('art', c['image_filename'])
        if os.path.exists(path):
            continue
        with open(path, 'wb') as f:
            f.write(get(IMAGE_BASE + c['image_filename']))
        fetched += 1
    print(f'{len(cards)} cards (up to #{RELEASED_UP_TO:03d}); downloaded {fetched} new pictures into art/.')


if __name__ == '__main__':
    main()
