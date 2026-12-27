// Koholint Loot: a behavior pack that adds coins and Bakemon cards to the
// chests of generated places. Everything a chest normally holds stays exactly
// as Mojang made it; ours is two extra draws on top, one for coins and one
// for cards. Used by loot.html (the page for setting the odds) and build.mjs.
//
// A chest rolls its loot when it's first opened, so this reaches every chest
// nobody has opened yet.

// The pack ids must never change once the add-on is on a world. The version
// can stay the same when only odds change: players never download this pack.
const IDS = { pack: 'c5b8d0a4-6d0e-4f0b-9f0e-0f3b2a7c1e55', module: '2e7f4c19-93ab-4a55-8b1d-6a4a0c9d7b21' };
const VERSION = [1, 0, 0];
export const FOLDER = 'KoholintLoot_BP';

export const COINS = [['coin_1', 'Blue coin', 1], ['coin_2', 'Green coin', 9], ['coin_3', 'Purple coin', 81]];
export const RARITIES = { 1: 'Common', 2: 'Uncommon', 3: 'Rare', 4: 'Double rare', 5: 'Ultra rare', 6: 'Legendary' };
export const TIERS = { everyday: 'Everyday chests', treasure: 'Treasure chests' };
export const CHESTS = {
  simple_dungeon: 'Dungeon', abandoned_mineshaft: 'Mineshaft', jungle_temple: 'Jungle temple', igloo_chest: 'Igloo', shipwrecksupply: 'Shipwreck (supplies)',
  pillager_outpost: 'Pillager outpost', ruined_portal: 'Ruined portal', underwater_ruin_small: 'Small ocean ruin', nether_bridge: 'Nether fortress',
  stronghold_corridor: 'Stronghold corridor', stronghold_crossing: 'Stronghold crossing', bastion_bridge: 'Bastion bridge',
  bastion_hoglin_stable: 'Bastion hoglin stable', bastion_other: 'Bastion (other)', desert_pyramid: 'Desert temple', stronghold_library: 'Stronghold library',
  end_city_treasure: 'End city', woodland_mansion: 'Woodland mansion', buriedtreasure: 'Buried treasure', shipwrecktreasure: 'Shipwreck (treasure)',
  underwater_ruin_big: 'Big ocean ruin', ancient_city: 'Ancient city', bastion_treasure: 'Bastion treasure room',
};
const TREASURE = new Set(['desert_pyramid', 'stronghold_library', 'end_city_treasure', 'woodland_mansion', 'buriedtreasure', 'shipwrecktreasure', 'underwater_ruin_big', 'ancient_city', 'bastion_treasure']);

// All chances are percent. Whatever a list leaves over is the chance of
// nothing (or, for rarity, of a common card).
export const defaults = () => ({
  everyday: {
    coin_1: { chance: 46, min: 2, max: 6 }, coin_2: { chance: 13, min: 1, max: 1 }, coin_3: { chance: 1, min: 1, max: 1 },
    booster: { chance: 15, min: 1, max: 1 }, card: { chance: 20 },
  },
  treasure: {
    coin_1: { chance: 35, min: 4, max: 9 }, coin_2: { chance: 35, min: 1, max: 3 }, coin_3: { chance: 5, min: 1, max: 1 },
    booster: { chance: 35, min: 1, max: 2 }, card: { chance: 20 },
  },
  rarity: { 2: 30, 3: 14, 4: 5, 5: 0.75, 6: 0.25 },
  chests: Object.fromEntries(Object.keys(CHESTS).map((c) => [c, TREASURE.has(c) ? 'treasure' : 'everyday'])),
});

const sum = (list) => Math.round(list.reduce((a, b) => a + b, 0) * 100) / 100;
const COIN_IDS = COINS.map(([id]) => id);
export const leftOver = {
  coins: (t) => sum([100, ...COIN_IDS.map((c) => -t[c].chance)]),
  cards: (t) => sum([100, -t.booster.chance, -t.card.chance]),
  rarity: (r) => sum([100, ...Object.values(r).map((v) => -v)]),
};

// What a chest's coins come to on average, in coins worth 1.
export const averageWorth = (t) => COINS.reduce((a, [id, , worth]) => a + (t[id].chance / 100) * ((t[id].min + t[id].max) / 2) * worth, 0);

// Anything wrong with the settings, in plain words.
export function problems(s) {
  const out = [];
  const okChance = (v) => Number.isFinite(v) && v >= 0 && v <= 100;
  for (const [tier, title] of Object.entries(TIERS)) {
    const t = s[tier];
    if (![...COIN_IDS, 'booster', 'card'].every((k) => okChance(t[k].chance))) out.push(`${title}: every chance has to be between 0 and 100.`);
    else {
      if (leftOver.coins(t) < 0) out.push(`${title}: the coin chances add up to ${sum([100, -leftOver.coins(t)])}%. They can't go over 100%.`);
      if (leftOver.cards(t) < 0) out.push(`${title}: the card chances add up to ${sum([100, -leftOver.cards(t)])}%. They can't go over 100%.`);
    }
    for (const k of [...COIN_IDS, 'booster']) {
      const { min, max } = t[k];
      if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max < min || max > (k === 'booster' ? 16 : 64)) out.push(`${title}: the amounts need to be whole numbers, smallest first, up to ${k === 'booster' ? '16 boosters' : '64 coins'}.`);
    }
  }
  if (!Object.values(s.rarity).every(okChance)) out.push('Rarity: every chance has to be between 0 and 100.');
  else if (leftOver.rarity(s.rarity) < 0) out.push('Rarity: the chances add up to more than 100%.');
  return [...new Set(out)];
}

const weight = (percent) => Math.round(percent * 100); // the game wants whole numbers
function item(name, { chance, min = 1, max = 1 }) {
  const e = { type: 'item', name, weight: weight(chance) };
  if (min !== 1 || max !== 1) e.functions = [{ function: 'set_count', count: { min, max } }];
  return e;
}
const draw = (entries) => ({ rolls: 1, entries: entries.filter((e) => e.weight > 0) });

// vanilla: Mojang's own chest tables, by name. cards: [{ card_number, rarity }].
// Returns { path: object } for every file in the pack.
export function packFiles(s, vanilla, cards) {
  const wrong = problems(s);
  if (wrong.length) throw new Error(wrong[0]);
  const files = {
    'manifest.json': {
      format_version: 2,
      header: { name: 'Koholint Loot', description: 'Coins and Bakemon cards in the chests of old places.', uuid: IDS.pack, version: VERSION, min_engine_version: [1, 21, 120] },
      modules: [{ type: 'data', uuid: IDS.module, version: VERSION }],
    },
  };
  // A loose card: pick a rarity by its chance, shared between its cards.
  const chance = { 1: leftOver.rarity(s.rarity), ...s.rarity };
  const count = {};
  for (const c of cards) count[c.rarity] = (count[c.rarity] ?? 0) + 1;
  files['loot_tables/koholint/card.json'] = { pools: [draw(cards.map((c) => ({ type: 'item', name: `bakemon:card_${c.card_number}`, weight: Math.round((chance[c.rarity] / count[c.rarity]) * 10000) })))] };
  for (const [chest, tier] of Object.entries(s.chests)) {
    if (!s[tier]) continue; // left as Mojang made it
    const t = s[tier];
    const coins = draw([{ type: 'empty', weight: weight(leftOver.coins(t)) }, ...COIN_IDS.map((c) => item(`koholint:${c}`, t[c]))]);
    const extra = draw([{ type: 'empty', weight: weight(leftOver.cards(t)) }, item('bakemon:booster_pack', t.booster), { type: 'loot_table', name: 'loot_tables/koholint/card.json', weight: weight(t.card.chance) }]);
    files[`loot_tables/chests/${chest}.json`] = { ...vanilla[chest], pools: [...vanilla[chest].pools, coins, extra] };
  }
  return files;
}
