// Made by make_pack.py from data/cards.json.
export const RARITY_NAMES = {"1": "common", "2": "uncommon", "3": "rare", "4": "double rare", "5": "ultra rare", "6": "legendary"};
export const RARITY_COLOURS = {"1": "§f", "2": "§a", "3": "§9", "4": "§d", "5": "§6", "6": "§c"};
export const CARD_MARK = "§1§2§3§4", BINDER_MARK = "§1§2§3§5";
export const CARDS = [
{
"number": "001",
"name": "Poteplant",
"kind": "bakemon",
"itemKind": null,
"rarity": 2,
"stage": "basic",
"from": null,
"hp": 60,
"types": [
"ground",
"grass"
],
"weak": [
"fire",
"ice"
],
"retreat": 1,
"abilities": [
{
"name": "Plant Seed",
"cost": "1grass+1ground",
"text": "Plant a seed this turn. Next turn, draw an extra card.",
"damage": null
},
{
"name": "Photosynthesize",
"cost": "1grass",
"text": "Heal 20 damage from Poteplant.",
"damage": null
}
],
"effect": null,
"flavor": "Just a little guy who found a home in this cracked flowerpot. He's smiling."
},
{
"number": "002",
"name": "Vasflor",
"kind": "bakemon",
"itemKind": null,
"rarity": 2,
"stage": "stage one",
"from": "Poteplant",
"hp": 80,
"types": [
"ground",
"grass"
],
"weak": [
"fire",
"ice"
],
"retreat": 1,
"abilities": [
{
"name": "Vine Slap",
"cost": "1grass+1ground",
"text": null,
"damage": 40
},
{
"name": "Seed Bullet",
"cost": "1grass",
"text": "Flip a coin 6x. Does 10 damage for each heads.",
"damage": null
}
],
"effect": null,
"flavor": "This little guy is outgrowing his pot. He's not smiling."
},
{
"number": "003",
"name": "Raizado",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "stage two",
"from": "Vasflor",
"hp": 140,
"types": [
"ground",
"grass"
],
"weak": [
"fire",
"ice"
],
"retreat": 3,
"abilities": [
{
"name": "Take Root",
"cost": "2ground",
"text": "Reduce next incoming damage to Raizado by 30.",
"damage": null
},
{
"name": "Solar Powered",
"cost": "3grass+1ground",
"text": "In Blue Sky weather, Raizado heals for 20 HP and does an additional 30 damage.",
"damage": 70
}
],
"effect": null,
"flavor": "He is growing. He is hungry. He cannot be contained any longer."
},
{
"number": "004",
"name": "Leapod",
"kind": "bakemon",
"itemKind": null,
"rarity": 2,
"stage": "basic",
"from": null,
"hp": 50,
"types": [
"water",
"grass"
],
"weak": [
"dark",
"normal"
],
"retreat": 1,
"abilities": [
{
"name": "Absorb",
"cost": "1grass+1water",
"text": "Deal D3x10 damage to target. If target takes damage, Leapod heals for the same amount.",
"damage": null
},
{
"name": "Hop",
"cost": "1water",
"text": null,
"damage": 10
}
],
"effect": null,
"flavor": "A timid Bakemon that is quick to hide from predators, but quite playful when safe."
},
{
"number": "005",
"name": "Leapol",
"kind": "bakemon",
"itemKind": null,
"rarity": 2,
"stage": "stage one",
"from": "Leapod",
"hp": 80,
"types": [
"water",
"grass"
],
"weak": [
"dark",
"normal"
],
"retreat": 2,
"abilities": [
{
"name": "Leafbrella",
"cost": null,
"text": "Leapol is immune to water-based attacks.",
"damage": null
},
{
"name": "Slosh",
"cost": "1grass+1water",
"text": null,
"damage": 30
}
],
"effect": null,
"flavor": "It sprints sporadically for short distances, before getting tired and hiding under its leaf."
},
{
"number": "006",
"name": "Leapek",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "stage two",
"from": "Leapol",
"hp": 140,
"types": [
"dark",
"grass"
],
"weak": [
"fire",
"normal"
],
"retreat": 3,
"abilities": [
{
"name": "Acid Rain",
"cost": null,
"text": "While five dark energy are attached to Bakemon in your zone, Acid Rain (weather) begins to fall.",
"damage": null
},
{
"name": "Acid Wash",
"cost": "1dark+1grass+1water",
"text": "Target Bakemon discards one energy.",
"damage": 80
}
],
"effect": null,
"flavor": "It stalks in the night. Leapek's eyes sense every motion, despite the darkness."
},
{
"number": "007",
"name": "Quetzalil",
"kind": "bakemon",
"itemKind": null,
"rarity": 2,
"stage": "basic",
"from": null,
"hp": 60,
"types": [
"fire"
],
"weak": [
"water",
"ground"
],
"retreat": 1,
"abilities": [
{
"name": "Enduring Blaze",
"cost": null,
"text": "When Quetzalil is KO'd, embers scatter the opponent's zone, causing Firewatch weather for three turns.",
"damage": null
},
{
"name": "Peck",
"cost": "1normal",
"text": null,
"damage": 10
}
],
"effect": null,
"flavor": "Sometimes it can be seen near old Dorian ruins."
},
{
"number": "008",
"name": "Quexcell",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "stage one",
"from": "Quetzalil",
"hp": 80,
"types": [
"fire"
],
"weak": [
"water",
"ground"
],
"retreat": 2,
"abilities": [
{
"name": "Flare",
"cost": null,
"text": "Once per turn, you may add 1 fire energy to a Bakemon on your bench.",
"damage": null
},
{
"name": "Flame Wind",
"cost": "2fire",
"text": "When using this ability, you may choose to discard a fire energy from Quexcell. If you do, your target is now burned.",
"damage": 20
}
],
"effect": null,
"flavor": "It keeps the temple's torches burning day and night."
},
{
"number": "009",
"name": "Quetzillian",
"kind": "bakemon",
"itemKind": null,
"rarity": 4,
"stage": "stage two",
"from": "Quexcell",
"hp": 130,
"types": [
"fire",
"dragon"
],
"weak": [
"ground",
"dragon"
],
"retreat": 2,
"abilities": [
{
"name": "Ignite",
"cost": "3fire",
"text": "Inflicts burn on target. Discard one fire energy on use.",
"damage": 10
},
{
"name": "Fan The Flames",
"cost": "1fire+1dragon",
"text": "If target is burned, this attack does +50 damage.",
"damage": 20
}
],
"effect": null,
"flavor": "The keeper of the temple. It will decide whether you are worthy of entering."
},
{
"number": "010",
"name": "Paravolt",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "basic",
"from": null,
"hp": 50,
"types": [
"normal",
"electric"
],
"weak": [
"ground"
],
"retreat": 1,
"abilities": [
{
"name": "Perch",
"cost": "1normal",
"text": "Paravolt perches up high. Reduce the damage of next incoming attack by 40.",
"damage": null
},
{
"name": "Claw Game",
"cost": "2electric",
"text": "Your opponent must discard a card from their hand. You must discard one energy from Paravolt.",
"damage": 10
}
],
"effect": null,
"flavor": "Small and playful, Paravolts are sometimes kept as pets."
},
{
"number": "011",
"name": "Sparkeet",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "stage one",
"from": "Paravolt",
"hp": 70,
"types": [
"electric",
"normal"
],
"weak": [
"ground"
],
"retreat": 1,
"abilities": [
{
"name": "Chain Lightning",
"cost": null,
"text": "Convert one energy attached to any of your active Bakemon to electric energy.",
"damage": null
},
{
"name": "Spark Gust",
"cost": "2electric",
"text": "Flip a coin. If heads, your target is paralyzed.",
"damage": 30
}
],
"effect": null,
"flavor": "Sparkeet are fiercely protective of their flock and attack without mercy when one is threatened."
},
{
"number": "012",
"name": "Amptiel",
"kind": "bakemon",
"itemKind": null,
"rarity": 4,
"stage": "stage two",
"from": "Sparkeet",
"hp": 120,
"types": [
"electric",
"normal"
],
"weak": [
"ground"
],
"retreat": 2,
"abilities": [
{
"name": "Parrot",
"cost": "2normal",
"text": "Copies the last move its target used. Amptiel must have been in the active slot during the attack.",
"damage": null
},
{
"name": "Lightning Storm",
"cost": "3electric+1normal",
"text": "For each lightning energy attached to Bakemon in the play area, Amptiel does 20 damage.",
"damage": null
}
],
"effect": null,
"flavor": "Considered good luck in dry places, it gathers lightning to author storms."
},
{
"number": "013",
"name": "Shadopillar",
"kind": "bakemon",
"itemKind": null,
"rarity": 4,
"stage": "basic",
"from": null,
"hp": 50,
"types": [
"dark",
"psychic"
],
"weak": [
"grass"
],
"retreat": 2,
"abilities": [
{
"name": "Shuffle",
"cost": null,
"text": "When Shadopillar first enters play, opponent must shuffle their hand back into their deck.",
"damage": null
},
{
"name": "Sleep Visions",
"cost": "1psychic",
"text": "Shadopillar falls asleep. Heals 20 HP for each turn it ends sleeping.",
"damage": null
}
],
"effect": null,
"flavor": "It does not want to fight you. But you cannot resist it."
},
{
"number": "014",
"name": "Phantoplume",
"kind": "bakemon",
"itemKind": null,
"rarity": 2,
"stage": "stage one",
"from": "Shadopillar",
"hp": 80,
"types": [
"dark",
"psychic"
],
"weak": [
"grass"
],
"retreat": 3,
"abilities": [
{
"name": "Sleep Paralysis",
"cost": null,
"text": "While Phantoplume is in your zone, your opponent will roll a D3, rather than flip a coin, to wake sleeping Bakemon. If they roll less than 3, the Bakemon remains asleep.",
"damage": null
},
{
"name": "Nightmare",
"cost": "3psychic",
"text": "Also does 50 damage to Phantoplume. Cannot be used two turns in a row.",
"damage": 100
}
],
"effect": null,
"flavor": "Why didn't you resist it?"
},
{
"number": "015",
"name": "Ravenoth",
"kind": "bakemon",
"itemKind": null,
"rarity": 2,
"stage": "stage two",
"from": "Phantoplume",
"hp": 130,
"types": [
"dark",
"psychic"
],
"weak": [
"grass"
],
"retreat": 3,
"abilities": [
{
"name": "Lullaby",
"cost": "1psychic+1dark",
"text": "Target falls asleep.",
"damage": 20
},
{
"name": "Phantasia",
"cost": "1psychic+2dark",
"text": "If target is asleep, Phantasia deal an additional 30 damage.",
"damage": 60
}
],
"effect": null,
"flavor": "It's coming for you while you sleep."
},
{
"number": "016",
"name": "Pentawunk",
"kind": "bakemon",
"itemKind": null,
"rarity": 1,
"stage": "basic",
"from": null,
"hp": 90,
"types": [
"dragon"
],
"weak": [
"fairy"
],
"retreat": 1,
"abilities": [
{
"name": "Stare at Sky",
"cost": null,
"text": "Clears any weather, returning the field to Blue Sky.",
"damage": null
},
{
"name": "Slither",
"cost": "1dragon",
"text": "Target falls asleep.",
"damage": null
}
],
"effect": null,
"flavor": "Nobody has seen a cluster of fewer than five."
},
{
"number": "017",
"name": "Kidding",
"kind": "bakemon",
"itemKind": null,
"rarity": 2,
"stage": "basic",
"from": null,
"hp": 60,
"types": [
"fire"
],
"weak": [
"water"
],
"retreat": 1,
"abilities": [
{
"name": "Chew",
"cost": "1fire",
"text": null,
"damage": 20
},
{
"name": "Mischief",
"cost": "2fire",
"text": "Choose any target in the play area. Target discards one energy. If said energy is grass-type, it is attached to Kidding rather than discarded.",
"damage": 10
}
],
"effect": null,
"flavor": "Headbutts others as a sign of affection. When its head makes contact, the flame on its tail flares up."
},
{
"number": "018",
"name": "Pyroat",
"kind": "bakemon",
"itemKind": null,
"rarity": 2,
"stage": "stage one",
"from": "Kidding",
"hp": 80,
"types": [
"fire",
"fighting"
],
"weak": [
"water",
"ground"
],
"retreat": 1,
"abilities": [
{
"name": "Graze",
"cost": "1grass",
"text": "For each grass energy attached to Pyroat, heal 20 damage",
"damage": null
},
{
"name": "Headbutt",
"cost": "1fire+1fighting",
"text": "If target is weak to fire, they become burned.",
"damage": 30
}
],
"effect": null,
"flavor": "When it collides with other Pyroat, the light and noise can be mistaken for an explosion."
},
{
"number": "019",
"name": "Flairees",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "stage two",
"from": "Pyroat",
"hp": 140,
"types": [
"fire",
"fighting"
],
"weak": [
"water",
"ground"
],
"retreat": 3,
"abilities": [
{
"name": "Blaze Leap",
"cost": null,
"text": "When activated, Wildfire weather spreads through the play area. While Wildfire is active, when an opponent damages Flairees, they will roll a D3. If the result is 1, the attacker becomes burned.",
"damage": null
},
{
"name": "Flame Kick",
"cost": "1fire+1fighting+2grass",
"text": null,
"damage": 90
}
],
"effect": null,
"flavor": "The fire on Flairees' body propels it with enough force to break steel. It forms its territory by smashing apart and leveling mountaintops."
},
{
"number": "020",
"name": "Torshock",
"kind": "bakemon",
"itemKind": null,
"rarity": 1,
"stage": "basic",
"from": null,
"hp": 90,
"types": [
"electric",
"grass"
],
"weak": [
"ice"
],
"retreat": 3,
"abilities": [
{
"name": "Contact Zap",
"cost": null,
"text": "When damaged by an attack, opponent flips a coin. If heads, the attacking Bakemon becomes paralyzed.",
"damage": null
},
{
"name": "Thunderquake",
"cost": "2grass+1electric",
"text": null,
"damage": 60
}
],
"effect": null,
"flavor": "When it loses charge, sometimes it can be mistaken for a rock."
},
{
"number": "021",
"name": "Aquimp",
"kind": "bakemon",
"itemKind": null,
"rarity": 4,
"stage": "basic",
"from": null,
"hp": 80,
"types": [
"steel",
"water"
],
"weak": [
"electric",
"fighting"
],
"retreat": 2,
"abilities": [
{
"name": "Soak",
"cost": null,
"text": "Once during your turn, you may attach a water energy to any Bakemon in the play area that does not have any water attached.",
"damage": null
},
{
"name": "Metal Drill",
"cost": "2steel",
"text": null,
"damage": 20
}
],
"effect": null,
"flavor": "Aquimp is found in riverbeds, commonly spreading mischief or cheer."
},
{
"number": "022",
"name": "Draquaduct",
"kind": "bakemon",
"itemKind": null,
"rarity": 4,
"stage": "stage one",
"from": "Aquimp",
"hp": 110,
"types": [
"steel",
"water"
],
"weak": [
"electric",
"fighting"
],
"retreat": 4,
"abilities": [
{
"name": "Quake",
"cost": "2steel",
"text": "Instant 30 damage to one of opponenet's benched Bakemon.",
"damage": 30
},
{
"name": "Hydrosurge",
"cost": "4water",
"text": "Activates Flood (weather) until Draquaduct leaves the play area. You may discard Draquaduct at any time.",
"damage": 60
}
],
"effect": null,
"flavor": "A river spirit who will do what it takes to protect its domain."
},
{
"number": "023",
"name": "Jeremo♂",
"kind": "bakemon",
"itemKind": null,
"rarity": 4,
"stage": "basic",
"from": null,
"hp": 90,
"types": [
"normal"
],
"weak": [
"fairy"
],
"retreat": 2,
"abilities": [
{
"name": "Twinship",
"cost": null,
"text": "If Jeremo♀ is in play in your zone, Jeremo ♂ does +30 damage.",
"damage": null
},
{
"name": "Prance",
"cost": "2normal",
"text": "Distracts the target. The next attack that would damage Jeremo♀ misses.",
"damage": 40
}
],
"effect": null,
"flavor": "A curious creature from the far north. He fights to protect his twin."
},
{
"number": "024",
"name": "Jeremo♀",
"kind": "bakemon",
"itemKind": null,
"rarity": 4,
"stage": "basic",
"from": null,
"hp": 90,
"types": [
"normal"
],
"weak": [
"psychic"
],
"retreat": 2,
"abilities": [
{
"name": "Twinship",
"cost": null,
"text": "If Jeremo♂ is in play in your zone, he may switch places with Jeremo♀ at any time.",
"damage": null
},
{
"name": "Graze",
"cost": "2normal",
"text": "Restore 40 HP to either Jeremo♀ or Jeremo♂ in your zone.",
"damage": 20
}
],
"effect": null,
"flavor": "A curious creature from the far north. She fights to protect her twin."
},
{
"number": "025",
"name": "Shrizzle",
"kind": "bakemon",
"itemKind": null,
"rarity": 1,
"stage": "basic",
"from": null,
"hp": 70,
"types": [
"fire",
"water"
],
"weak": [
"electric",
"dragon"
],
"retreat": 1,
"abilities": [
{
"name": "Sizzle",
"cost": "1fire+1water",
"text": null,
"damage": 20
},
{
"name": "Singe",
"cost": "2fire",
"text": "Roll a D6. If result is higher than 4, your target is burned.",
"damage": 10
}
],
"effect": null,
"flavor": "It prefers to stay in shallow waters, but tends to heat up the water around it."
},
{
"number": "026",
"name": "Lobscorch",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "stage one",
"from": "Shrizzle",
"hp": 110,
"types": [
"fire",
"water"
],
"weak": [
"electric",
"dragon"
],
"retreat": 3,
"abilities": [
{
"name": "Boiled Alive",
"cost": "2fire+2water",
"text": "Discard one water energy from Lobscorch.",
"damage": 80
},
{
"name": "Dunk",
"cost": "2water",
"text": "Lobscorch avoids all damage from enemy Bakemon on opponent's next turn. If Lobscorch is weak to the incoming attack type, this move fails.",
"damage": null
}
],
"effect": null,
"flavor": "You will think twice before trying to cook this lobter."
},
{
"number": "027",
"name": "Biropod",
"kind": "bakemon",
"itemKind": null,
"rarity": 1,
"stage": "basic",
"from": null,
"hp": 60,
"types": [
"dark",
"steel"
],
"weak": [
"psychic"
],
"retreat": 2,
"abilities": [
{
"name": "Waste Disposal",
"cost": null,
"text": "During your turn, you may transfer energy from Biropod to your other Bakemon.",
"damage": null
},
{
"name": "Muck",
"cost": "1dark",
"text": null,
"damage": 20
}
],
"effect": null,
"flavor": "They live in city ponds collecting muck."
},
{
"number": "028",
"name": "Blackbrish",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "stage one",
"from": "Biropod",
"hp": 100,
"types": [
"dark",
"steel"
],
"weak": [
"psychic"
],
"retreat": 2,
"abilities": [
{
"name": "Steel Fin",
"cost": "2steel",
"text": null,
"damage": 40
},
{
"name": "Ink Blot",
"cost": "2dark",
"text": "Flip a coin. If heads, target's next attack misses. If tails, you may add a dark energy to any Bakemon in the playing field.",
"damage": 10
}
],
"effect": null,
"flavor": "Legend says that Blackbrish only evolves when exposed to sea water."
},
{
"number": "029",
"name": "Orcuill",
"kind": "bakemon",
"itemKind": null,
"rarity": 4,
"stage": "stage two",
"from": "Blackbrish",
"hp": 140,
"types": [
"dark",
"steel"
],
"weak": [
"psychic"
],
"retreat": 4,
"abilities": [
{
"name": "Razor Fin",
"cost": "3steel",
"text": null,
"damage": 90
},
{
"name": "Salt Spray",
"cost": "2water",
"text": "Flip a coin for each dark energy attached to Orcuill. For each heads, remove one energy from an enemy's Bakemon.",
"damage": 40
}
],
"effect": null,
"flavor": "Orcuill are peaceful in the wild, but seem to like approaching unsuspecting swimmers."
},
{
"number": "030",
"name": "Whave",
"kind": "bakemon",
"itemKind": null,
"rarity": 4,
"stage": "basic",
"from": null,
"hp": 90,
"types": [
"water"
],
"weak": [
"electric"
],
"retreat": 4,
"abilities": [
{
"name": "Torrent",
"cost": "2water",
"text": null,
"damage": 40
},
{
"name": "Drown",
"cost": "4water",
"text": "Discard two water energy from Whave.",
"damage": 110
}
],
"effect": null,
"flavor": "Whaves appear seemingly from nowhere, and disappear just as suddenly."
},
{
"number": "031",
"name": "Growlbud",
"kind": "bakemon",
"itemKind": null,
"rarity": 2,
"stage": "basic",
"from": null,
"hp": 90,
"types": [
"fighting",
"fairy"
],
"weak": [
"dark",
"steel"
],
"retreat": 2,
"abilities": [
{
"name": "Drain Punch",
"cost": "2fighting+1fairy",
"text": "Steal an energy attached to your target and attach it to any Bakemon in your play area.",
"damage": 50
},
{
"name": "Bloom",
"cost": "2fairy",
"text": "Growlbud's tail blooms. The scent is alluring to your target, and their next attack misses.",
"damage": null
}
],
"effect": null,
"flavor": "Tiny but ferocious, it wards off any who dare to enter its garden."
},
{
"number": "032",
"name": "Chipik",
"kind": "bakemon",
"itemKind": null,
"rarity": 1,
"stage": "basic",
"from": null,
"hp": 50,
"types": [
"normal"
],
"weak": [
"electric"
],
"retreat": 1,
"abilities": [
{
"name": "Preen",
"cost": null,
"text": "Heal 10 damage from any Bakemon in the playing field",
"damage": null
},
{
"name": "Wing Attack",
"cost": "2normal",
"text": null,
"damage": 20
}
],
"effect": null,
"flavor": "It has wings, but always stays close to the ground. Maybe it was never taught to fly."
},
{
"number": "033",
"name": "Chiplum",
"kind": "bakemon",
"itemKind": null,
"rarity": 1,
"stage": "stage one",
"from": "Chipik",
"hp": 80,
"types": [
"psychic"
],
"weak": [
"dark",
"electric"
],
"retreat": 3,
"abilities": [
{
"name": "Swoop",
"cost": "1psychic+1normal",
"text": "Move one energy from this Bakemon to one of your benched Bakemon.",
"damage": 40
},
{
"name": "Glare",
"cost": "1psychic",
"text": "Flip a coin. If heads, Chiplum takes 20 less damage next turn. Weather changes to Dusk for three turns.",
"damage": null
}
],
"effect": null,
"flavor": "Quick to anger when others enter its territory. Its beak is small, but its long legs let it run after you at high speeds. "
},
{
"number": "034",
"name": "Chifoul",
"kind": "bakemon",
"itemKind": null,
"rarity": 1,
"stage": "stage two",
"from": "Chiplum",
"hp": 140,
"types": [
"psychic"
],
"weak": [
"dark",
"electric"
],
"retreat": 3,
"abilities": [
{
"name": "Manifest Egg",
"cost": "2psychic+1normal",
"text": "Add an energy to a benched Bakemon in your zone. This bakemon also heals for 30 HP.",
"damage": null
},
{
"name": "Hypnotic Dance",
"cost": "2psychic+1normal",
"text": "Flip 3 coins. For each heads, avoid 20 damage on your opponent's next turn.",
"damage": 70
}
],
"effect": null,
"flavor": "Its tail feathers are mesmerizing. You can't seem to look away. It is getting closer."
},
{
"number": "035",
"name": "Murkitty",
"kind": "bakemon",
"itemKind": null,
"rarity": 4,
"stage": "basic",
"from": null,
"hp": 60,
"types": [
"dragon"
],
"weak": [
"fairy"
],
"retreat": 2,
"abilities": [
{
"name": "Swift",
"cost": "2normal",
"text": "Does 20 unavoidable damage to any Bakemon in your opponent's zone, ignoring any weaknesses.",
"damage": 20
},
{
"name": "Shed Skin",
"cost": null,
"text": "Any active Bakemon in your zone may choose one energy orb and swap it for a different type.",
"damage": null
}
],
"effect": null,
"flavor": "Its chin whiskers can pick up minute changes in the environment, alerting it to any danger."
},
{
"number": "036",
"name": "Miremalkin",
"kind": "bakemon",
"itemKind": null,
"rarity": 4,
"stage": "stage one",
"from": "Murkitty",
"hp": 100,
"types": [
"dragon",
"electric"
],
"weak": [
"dragon",
"fairy"
],
"retreat": 3,
"abilities": [
{
"name": "Poison Sting",
"cost": "1dragon+1dark",
"text": "Flip a coin. If heads, your target is poisoned, and is unable to retreat on their next turn.",
"damage": 20
},
{
"name": "Lurk",
"cost": "1dragon+1electric+1normal",
"text": "Miremalkin stores the damage it just received and lies in wait. On Miremalkin's next turn, it outputs double the stored damage.",
"damage": 2
}
],
"effect": null,
"flavor": "A tiny prick of its whiskers can leave you paralyzed for hours."
},
{
"number": "037",
"name": "Mishibogwe",
"kind": "bakemon",
"itemKind": null,
"rarity": 4,
"stage": "stage two",
"from": "Miremalkin",
"hp": 140,
"types": [
"dragon",
"electric"
],
"weak": [
"dragon",
"fairy"
],
"retreat": 3,
"abilities": [
{
"name": "Infiltrate",
"cost": "1dragon+2normal",
"text": "Target becomes confused. On target's next turn, opponent flips a coin. If tails, target Bakemon's attack damages itself.",
"damage": 30
},
{
"name": "Surgeflood",
"cost": "2electric+2normal",
"text": "Discard all electric energy attached to Mishibogwe.",
"damage": 110
}
],
"effect": null,
"flavor": "Lurks at the bottom of murky riverbeds, hoarding any metals or valuables it can collect."
},
{
"number": "038",
"name": "Musherus",
"kind": "bakemon",
"itemKind": null,
"rarity": 2,
"stage": "basic",
"from": null,
"hp": 70,
"types": [
"grass",
"ground"
],
"weak": [
"fire",
"psychic"
],
"retreat": 2,
"abilities": [
{
"name": "Networking",
"cost": null,
"text": "Add a grass or ground energy to any benched mushroom-based Bakemon in the play area.",
"damage": null
},
{
"name": "Sporesprinkle",
"cost": "2grass",
"text": "Each of your opponent's Bakemon take 10 damage.",
"damage": 10
}
],
"effect": null,
"flavor": "The mushroom on its back is actually edible. After being plucked, it grows back within three days."
},
{
"number": "039",
"name": "Shimejirus",
"kind": "bakemon",
"itemKind": null,
"rarity": 2,
"stage": "stage one",
"from": "Musherus",
"hp": 120,
"types": [
"grass",
"dark"
],
"weak": [
"fire",
"psychic"
],
"retreat": 4,
"abilities": [
{
"name": "Nutrient Absorption",
"cost": null,
"text": "Whenever your opponent's Bakemon takes damage from poison, Shimejirus heals for the same amount of HP that that Bakemon lost.",
"damage": null
},
{
"name": "Poison Spore",
"cost": "1grass+2dark",
"text": "Your target is now poisoned.",
"damage": 10
}
],
"effect": null,
"flavor": "It is said to wander deep in the eastern swamps, spreading its spores as it travels. "
},
{
"number": "040",
"name": "Kotora",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "basic",
"from": null,
"hp": 50,
"types": [
"psychic",
"ice"
],
"weak": [
"dark",
"fire"
],
"retreat": 1,
"abilities": [
{
"name": "Ghostfall",
"cost": null,
"text": "If your opponent's Bakemon is frozen, you may choose to switch its status to haunted.",
"damage": null
},
{
"name": "Ominous Wind",
"cost": "1ice+1psychic",
"text": "Activates Freezing Winds (weather). Lasts until this Bakemon leaves the playing field.",
"damage": 30
}
],
"effect": null,
"flavor": "Those fortunate enough to survive the frosts of the far north report seeing these ghostly creatures in the moments just before death."
},
{
"number": "041",
"name": "Yukitora",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "stage one",
"from": "Kotora",
"hp": 120,
"types": [
"psychic",
"ice"
],
"weak": [
"dark",
"fire"
],
"retreat": 2,
"abilities": [
{
"name": "Hailstorm",
"cost": "2ice",
"text": "Weather changes to Hailstorm. While hail falls, your opponent cannot inflict status effects on Bakemon in your zone, and non-ice-type Bakemon in either active slot will take 10 damage per turn.",
"damage": null
},
{
"name": "Cursed Wind",
"cost": "1ice+2psychic",
"text": "If attacked by a ground, grass, or water-type Bakemon on opponent's next turn, Yukitora retaliates for an additional 20 damage.",
"damage": 50
}
],
"effect": null,
"flavor": "It is sometimes seen wandering the length of the Great Lodjea Wall in the night as the wall's ghostly protector."
},
{
"number": "042",
"name": "Mymot",
"kind": "bakemon",
"itemKind": null,
"rarity": 2,
"stage": "basic",
"from": null,
"hp": 100,
"types": [
"grass",
"ground"
],
"weak": [
"ice",
"ice"
],
"retreat": 3,
"abilities": [
{
"name": "Till",
"cost": "1ground",
"text": "On your next turn, do an additional 20 damage.",
"damage": 10
},
{
"name": "Plow",
"cost": "2grass+2ground",
"text": "Discard two ground energy from Mymot.",
"damage": 90
}
],
"effect": null,
"flavor": "Mymot are a common sight in Aka'ora, where they help farmers with the plowing necessary to grow Valbara's food."
},
{
"number": "043",
"name": "Sizzolt",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "basic",
"from": null,
"hp": 50,
"types": [
"electric",
"fire"
],
"weak": [
"water"
],
"retreat": 1,
"abilities": [
{
"name": "Static Nuzzle",
"cost": "1electric",
"text": "Shocks the target. Next turn, opponent flips a coin. If tails, the target is unable to attack.",
"damage": null
},
{
"name": "Generator",
"cost": "1fire",
"text": "Lower's target's attack. For the next three turns, target does 20 less damage.",
"damage": 10
}
],
"effect": null,
"flavor": "Overexcitable balls of static fluff, they cluster together in groups, causing static and heat build up over an area that is difficult to disperse. "
},
{
"number": "044",
"name": "Crackazolt",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "stage one",
"from": "Sizzolt",
"hp": 70,
"types": [
"electric",
"fire"
],
"weak": [
"water"
],
"retreat": 3,
"abilities": [
{
"name": "Arclight",
"cost": "2electric",
"text": "After using Arclight, all lightning-based attacks do +20 damage until Crackazolt leaves the active slot or evolves.",
"damage": 50
},
{
"name": "Stormdance",
"cost": "2fire",
"text": "Flip two coins. If both are heads, opponent must discard one card from their hand.",
"damage": 60
}
],
"effect": null,
"flavor": "It seems to cause trouble everywhere, but that never dims its spirit."
},
{
"number": "045",
"name": "Thundazolt",
"kind": "bakemon",
"itemKind": null,
"rarity": 4,
"stage": "stage two",
"from": "Crackazolt",
"hp": 130,
"types": [
"electric",
"fire"
],
"weak": [
"water"
],
"retreat": 3,
"abilities": [
{
"name": "Heat Lightning",
"cost": null,
"text": "Any electric and fire energy attached to Bakemon in the play field can be used interchangeably.",
"damage": null
},
{
"name": "Plasmablast",
"cost": "3fire+2electric",
"text": "Discard two fire or lightning energy from your zone. Your opponent discards three water energy from their zone.",
"damage": 100
}
],
"effect": null,
"flavor": "It doesn't seem to know its own power. Please don't mind it."
},
{
"number": "046",
"name": "Glumwyrm",
"kind": "bakemon",
"itemKind": null,
"rarity": 2,
"stage": "basic",
"from": null,
"hp": 70,
"types": [
"dragon",
"dark"
],
"weak": [
"ice",
"ground"
],
"retreat": 2,
"abilities": [
{
"name": "Taunt",
"cost": "2dark",
"text": "Target is unable to be swapped out of opponent's active slot until it takes 50 (total) damage.",
"damage": null
},
{
"name": "Polished Scales",
"cost": "2dragon+1dark",
"text": "If Glumwyrm takes damage during opponent's next turn, X - 20 damage is deflected back at the attacker. X = the damage of the original attack.",
"damage": null
}
],
"effect": null,
"flavor": "Lurks along the sunless floors of Malezia's jungles. Although solitary, they may approach humans for warmth on colder nights"
},
{
"number": "047",
"name": "Gloomgoyle",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "stage one",
"from": "Glumwyrm",
"hp": 130,
"types": [
"dark",
"dragon"
],
"weak": [
"ice",
"ground"
],
"retreat": 2,
"abilities": [
{
"name": "Outrage",
"cost": "3dragon+2dark",
"text": "If Gloomgoyle's target takes damage from this attack, Gloomgoyle also does 40 damage to itself.",
"damage": 130
},
{
"name": "Venom Strike",
"cost": "1dark+2dragon",
"text": "Flip 3 coins. For each heads, do 30 damage. If at least 2 are heads, target is now poisoned.",
"damage": 30
}
],
"effect": null,
"flavor": "Gloomgoyle is said to haunt temples deep in the forest, snacking on children who stray too far from their kotai."
},
{
"number": "048",
"name": "Envelawn",
"kind": "bakemon",
"itemKind": null,
"rarity": 2,
"stage": "basic",
"from": null,
"hp": 60,
"types": [
"grass"
],
"weak": [
"fire"
],
"retreat": 1,
"abilities": [
{
"name": "Curl",
"cost": "1grass",
"text": "Each time Envelawn uses curl, it takes 10 fewer damage. Resets when Envelawn retreats or evolves.",
"damage": null
},
{
"name": "Grassy Terrain",
"cost": "2grass",
"text": "Choose any grass-type Bakemon in the play field and heal them for 30 HP.",
"damage": null
}
],
"effect": null,
"flavor": "When it fully unfurls, people often step on it by accident."
},
{
"number": "049",
"name": "Constricturf",
"kind": "bakemon",
"itemKind": null,
"rarity": 2,
"stage": "stage one",
"from": "Envelawn",
"hp": 110,
"types": [
"grass"
],
"weak": [
"fire"
],
"retreat": 3,
"abilities": [
{
"name": "Trapjaw",
"cost": "2grass",
"text": "Target may not retreat on its next turn.",
"damage": 50
},
{
"name": "Ivyconstrictor",
"cost": "3grass",
"text": "Constricturf reaches out for an opponent's benched Bakemon. That Bakemon takes 30 damage, and your opponent may not add energy to that Bakemon on their next turn.",
"damage": 30
}
],
"effect": null,
"flavor": "It is tired of being trodden upon. It is ready to bite back."
},
{
"number": "050",
"name": "Mugini",
"kind": "bakemon",
"itemKind": null,
"rarity": 2,
"stage": "basic",
"from": null,
"hp": 70,
"types": [
"normal"
],
"weak": [
"fighting"
],
"retreat": 2,
"abilities": [
{
"name": "Energized Evolution",
"cost": null,
"text": "Mugini cannot evolve until it has at least two of its target type attached.",
"damage": null
},
{
"name": "Black Tongue",
"cost": "3normal",
"text": "Target any of opponent's Bakemon and declare them your target. If that Bakemon is still in the same slot type (active or benched) on your next turn, they will be hit for 80 damage.",
"damage": 80
}
],
"effect": null,
"flavor": "The environment in which it’s born sways its development. These influences become more apparent with age. Mugini living in different climates have differently colored tongues."
},
{
"number": "051",
"name": "Deserzoa",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "stage one",
"from": "Mugini",
"hp": 90,
"types": [
"electric"
],
"weak": [
"grass"
],
"retreat": 2,
"abilities": [
{
"name": "Lightning Rod",
"cost": null,
"text": "As often as you like during your turn, transfer electric energy from other Bakemon in your zone to Deserzoa.",
"damage": null
},
{
"name": "High Voltage",
"cost": "2electric+1normal",
"text": "Delivers a strong jolt of electricity. Transfer one electric energy from Deserzoa to target.",
"damage": 100
}
],
"effect": null,
"flavor": "It digs into sand with its shovel-shaped head to ground its own electrical charges. The tunnels it leaves are too flat for most predators to pursue. Deserzoa burrows span across 30 miles of desert."
},
{
"number": "052",
"name": "Petrazoa",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "stage one",
"from": "Mugini",
"hp": 90,
"types": [
"dragon"
],
"weak": [
"fairy"
],
"retreat": 2,
"abilities": [
{
"name": "Cling",
"cost": null,
"text": "Petrazoa can choose to cling to the ceiling, avoiding all damage for one turn. For any turn it clings, Petrazoa may not attack or accept energy, and you may not play any items.",
"damage": null
},
{
"name": "Impale",
"cost": "2dragon+1normal",
"text": "Roll a D6. If 6, Impale does an additional 40 damage.",
"damage": 80
}
],
"effect": null,
"flavor": "It clings to cave ceilings, acting as a stalactite. When its favorite prey wander underneath, it drops straight down to impale them with its spines."
},
{
"number": "053",
"name": "Metalzoa",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "stage one",
"from": "Mugini",
"hp": 100,
"types": [
"steel"
],
"weak": [
"fighting"
],
"retreat": 2,
"abilities": [
{
"name": "Magnetize",
"cost": "",
"text": "If opponent has a benched Bakemon with steel energy attached, Metalzoa may drag it into opponent's active slot.",
"damage": null
},
{
"name": "Trample",
"cost": "2steel+1normal",
"text": "Each time Metalzoa consecutively uses trample against the same target, it does 20 additional damage.",
"damage": 50
}
],
"effect": null,
"flavor": "The ground is flattened with every step it takes, making it popular with construction crews. Its tail is magnetic and can detach, but no known force is strong enough to remove it."
},
{
"number": "054",
"name": "Zephyrzoa",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "stage one",
"from": "Mugini",
"hp": 90,
"types": [
"fairy"
],
"weak": [
"steel"
],
"retreat": 2,
"abilities": [
{
"name": "Detect Change",
"cost": null,
"text": "While Zephyrzoa is in your actie slot, you can request that your opponent shows you a newly drawn card.",
"damage": null
},
{
"name": "Voices on the Wind",
"cost": "2fairy+1normal",
"text": "Your target is now confused.",
"damage": 60
}
],
"effect": null,
"flavor": "It uses its head crest to detect changes in air pressure, taking optimal flight paths. They climb up high then dive, seeing who can open their wings closest to the ground without crashing."
},
{
"number": "055",
"name": "Toxizoa",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "stage one",
"from": "Mugini",
"hp": 90,
"types": [
"dark"
],
"weak": [
"grass"
],
"retreat": 2,
"abilities": [
{
"name": "Toxidermic",
"cost": null,
"text": "When Toxizoa falls beneath 30 HP, any attack targeting it inflicts poison upon the attacker.",
"damage": null
},
{
"name": "Acid Spray",
"cost": "2dark+1normal",
"text": "Inflicts poison on target. Discard 2 dark energy from Toxizoa.",
"damage": 70
}
],
"effect": null,
"flavor": "A layer of toxins rests just beneath its skin. When threatened, a hormone reaction causes these toxins to light up. The bulbs hanging from its head store corrosive acids."
},
{
"number": "056",
"name": "Necrozoa",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "stage one",
"from": "Mugini",
"hp": 100,
"types": [
"psychic"
],
"weak": [
"dark"
],
"retreat": 2,
"abilities": [
{
"name": "Hungry Ghost",
"cost": "",
"text": "For every energy attached to Necrozoa, it loses 10 max HP. You may discard energy during your turn and regain the associated HP.",
"damage": null
},
{
"name": "Soul Eater",
"cost": "1psychic",
"text": "For each psychic energy attached to Necrozoa, this attack does 30 damage.",
"damage": 30
}
],
"effect": null,
"flavor": "A layer of shedding skin clings to its body. Mugini’s dormant third eye is exposed under this translucent skin, allowing Necrozoa to see wayward spirits to eat."
},
{
"number": "057",
"name": "Kafkazoa",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "stage one",
"from": "Mugini",
"hp": 90,
"types": [
"grass"
],
"weak": [
"fire"
],
"retreat": 2,
"abilities": [
{
"name": "Plate Armor",
"cost": null,
"text": "Kafkazoa may choose not to attack. For every turn it waits, it takes 10 fewer damage. The next time it attacks, it returns the defended damage to its target.",
"damage": null
},
{
"name": "Mandible Digestion",
"cost": "2grass+1normal",
"text": "Roll a D3. If 2, Kafkazoa steals one energy from its target.",
"damage": 70
}
],
"effect": null,
"flavor": "The scales on its body have fused to form armor plating. It disguises itself among insects, waiting for the moment to strike its next meal."
},
{
"number": "058",
"name": "Hercuzoa",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "stage one",
"from": "Mugini",
"hp": 90,
"types": [
"fighting"
],
"weak": [
"psychic",
"psychic"
],
"retreat": 2,
"abilities": [
{
"name": "Zero to Hero",
"cost": null,
"text": "Once per turn, Hercuzoa may add a fighting energy to a Bakemon in the play field.",
"damage": null
},
{
"name": "Grapple",
"cost": "3fighting",
"text": "Discard 3 fighting energy from Hercuzoa.",
"damage": 100
}
],
"effect": null,
"flavor": "It stands up using its weighted tail as leverage, though standing is difficult because of its underdeveloped hind legs. It grapples prey with its muscular arms and slams them around, until they stop moving."
},
{
"number": "059",
"name": "Iceopod",
"kind": "bakemon",
"itemKind": null,
"rarity": 2,
"stage": "basic",
"from": null,
"hp": 50,
"types": [
"ice",
"grass"
],
"weak": [
"fire"
],
"retreat": 1,
"abilities": [
{
"name": "Ice Spear",
"cost": "1grass+1ice",
"text": "Flip a coin. If heads, your target becomes frozen.",
"damage": 10
},
{
"name": "Sting",
"cost": "1grass",
"text": "",
"damage": 20
}
],
"effect": null,
"flavor": "Freshly hatched Iceopods cluster together with their siblings. After two weeks, they suddenly become solitary and territorial."
},
{
"number": "060",
"name": "Sleetle",
"kind": "bakemon",
"itemKind": null,
"rarity": 4,
"stage": "stage one",
"from": "Iceopod",
"hp": 100,
"types": [
"ice",
"dark"
],
"weak": [
"fighting",
"fire"
],
"retreat": 3,
"abilities": [
{
"name": "Frostbite",
"cost": null,
"text": "Whenever a frozen Bakemon takes damage, it takes an additional 20 damage.",
"damage": null
},
{
"name": "Frostpincer",
"cost": "1ice+1dark+1grass",
"text": "Flip a coin. If heads, the target becomes frozen. If tails, the target becomes poisoned.",
"damage": 20
}
],
"effect": null,
"flavor": "It hunts for small rodents in the coldest months when other bugs are scarce. When spring comes and brings new life for most, sleetle finds its end."
},
{
"number": "061",
"name": "Porsite",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "basic",
"from": null,
"hp": 60,
"types": [
"water",
"psychic"
],
"weak": [
"electric",
"grass"
],
"retreat": 1,
"abilities": [
{
"name": "Watergun",
"cost": "1water",
"text": null,
"damage": 20
},
{
"name": "Confusion",
"cost": "2psychic",
"text": "The target is now confused.",
"damage": null
}
],
"effect": null,
"flavor": "Its high intelligence makes it easy for young trainers to raise. They have been known to communicate telepathically through the bubbles they produce."
},
{
"number": "062",
"name": "Cettoekko",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "stage one",
"from": "Porsite",
"hp": 80,
"types": [
"water",
"psychic"
],
"weak": [
"electric",
"grass"
],
"retreat": 3,
"abilities": [
{
"name": "Aqua Ring",
"cost": null,
"text": "All water-type Bakemon in the play area take 20 less damage from fire, fighting, and dragon-type attacks until Cettoekko leaves the play field.",
"damage": null
},
{
"name": "Last Dive",
"cost": "1water+1psychic+1normal",
"text": "You may choose to do up to 100 damage to your target. Cettoekko takes the same amount of damage. ",
"damage": null
}
],
"effect": null,
"flavor": "Tends to throw tantrums and ignore its trainer. It lashes out using its sharp teeth and the bubbles on its head."
},
{
"number": "063",
"name": "Bathygigas",
"kind": "bakemon",
"itemKind": null,
"rarity": 5,
"stage": "stage two",
"from": "Cettoekko",
"hp": 130,
"types": [
"water",
"psychic"
],
"weak": [
"electric",
"grass"
],
"retreat": 4,
"abilities": [
{
"name": "Liquidation",
"cost": "3water",
"text": "Remove 3 energy of fire, fighting, or dragon type from opponent's zone. Any Bakemon that does not lose energy takes 20 damage.",
"damage": null
},
{
"name": "Psyonic",
"cost": "3psychic",
"text": "Opponent flips a coin. If tails, their active Bakemon is switched with one of their benched Bakemon. The Bakemon in their active slot at the end of the turn takes 60 damage.",
"damage": 60
}
],
"effect": null,
"flavor": "Extremely friendly and loves to socialize. It uses telepathic songs that can travel any distance."
},
{
"number": "064",
"name": "Gambarue",
"kind": "bakemon",
"itemKind": null,
"rarity": 2,
"stage": "basic",
"from": null,
"hp": 50,
"types": [
"normal"
],
"weak": [
"fighting"
],
"retreat": 1,
"abilities": [
{
"name": "Rascal",
"cost": "2normal",
"text": "If target has a tool attached, flip a coin. If tails, that tool transfers to Gambarue until the target retreats or is KO'd.",
"damage": 10
},
{
"name": "Bite",
"cost": "2normal",
"text": "If weather is Dusk, all Gambarue's attacks switch from normal to dark-type.",
"damage": 30
}
],
"effect": null,
"flavor": "A cautious, night-dwelling creature with excellent night vision that allows it to spot danger from afar."
},
{
"number": "065",
"name": "Acumbarue",
"kind": "bakemon",
"itemKind": null,
"rarity": 2,
"stage": "stage one",
"from": "Gambarue",
"hp": 90,
"types": [
"dark"
],
"weak": [
"fairy"
],
"retreat": 1,
"abilities": [
{
"name": "Sharpen Claws",
"cost": "2dark",
"text": "Raises Acumbarue's attack by 20 damage. Attack resets if Acumbarue leaves the active slot.",
"damage": null
},
{
"name": "Scavenge",
"cost": "2dark+1normal",
"text": "Draw a card.",
"damage": 40
}
],
"effect": null,
"flavor": "A master of night-time survival, it scavenges and waits in the shadows for the perfect moment to strike."
},
{
"number": "066",
"name": "Grupix",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "basic",
"from": null,
"hp": 40,
"types": [
"fairy",
"grass"
],
"weak": [
"steel",
"ice"
],
"retreat": 2,
"abilities": [
{
"name": "Life Cycle",
"cost": "",
"text": "Once per turn, you may evolve any grass-type Bakemon within the same turn that it was played.",
"damage": null
},
{
"name": "Molt",
"cost": "1grass",
"text": "Grupix sheds its exoskeleton to gain 10 health while doing 10 damage.",
"damage": 10
}
],
"effect": null,
"flavor": "Because it begins its life so tiny, Grupix is focused on growing from the moment it hatches. "
},
{
"number": "067",
"name": "Gossiary",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "stage one",
"from": "Grupix",
"hp": 80,
"types": [
"fairy",
"grass"
],
"weak": [
"dark",
"ice"
],
"retreat": 3,
"abilities": [
{
"name": "Fluttershine",
"cost": null,
"text": "While Gossiary is in your zone, you may change the weather to Fluttershine.",
"damage": null
},
{
"name": "Rainbow Sting",
"cost": "1fairy+2grass",
"text": "Gossiary stings its target, inflicting them with a poison which doubles in damage each turn (starting with 10).",
"damage": 20
}
],
"effect": null,
"flavor": "Gossiary's biolumiscent wings are mesmerizing. Children love to try to catch them as they flit through the night sky. "
},
{
"number": "068",
"name": "Bulbark",
"kind": "bakemon",
"itemKind": null,
"rarity": 2,
"stage": "basic",
"from": null,
"hp": 60,
"types": [
"electric"
],
"weak": [
"ground"
],
"retreat": 1,
"abilities": [
{
"name": "Lightning Rod",
"cost": null,
"text": "Bulbark may redirect any electric-based attack to another Bakemon in the playing field.",
"damage": null
},
{
"name": "Voltage Surge",
"cost": "2 electric",
"text": "Move one of Bulbark's electric energy to its target, and one to a Bakemon on your bench. If the target is KO'd, or if you don't have any benched Bakemon, Bulbark keeps the energy.",
"damage": 50
}
],
"effect": null,
"flavor": "Bulbark pups tend to be close with their litter, but in large groups, they can cause problems with the local electrical grid."
},
{
"number": "069",
"name": "Current",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "stage one",
"from": "Bulbark",
"hp": 90,
"types": [
"steel",
"electric"
],
"weak": [
"fire",
"ground"
],
"retreat": 2,
"abilities": [
{
"name": "Hydraulic Press",
"cost": null,
"text": "Any steel energy attached to Current may transform into any type and be attached to any Bakemon in the play area.",
"damage": null
},
{
"name": "Circuit Overload",
"cost": "3steel+1electric",
"text": null,
"damage": 70
}
],
"effect": null,
"flavor": "Current is protective of its pack, making sure that each one is taken care of. Because it feeds off of electricity, it is  not a danger to humans."
},
{
"number": "070",
"name": "Mushmutt",
"kind": "bakemon",
"itemKind": null,
"rarity": 4,
"stage": "basic",
"from": null,
"hp": 70,
"types": [
"dark",
"ground"
],
"weak": [
"water",
"fighting"
],
"retreat": 1,
"abilities": [
{
"name": "Co-opt",
"cost": null,
"text": "Once per turn, Mushmutt may take an energy from any other mushroom-based Bakemon on the playing field.",
"damage": null
},
{
"name": "Head Tilt",
"cost": "2ground+1dark",
"text": "Roll a D6. The result is the number of energy you can use this turn. Copy the ability of any Bakemon in the playing field using that amount of energy.",
"damage": null
}
],
"effect": null,
"flavor": "It is watching you. It is learning from you."
},
{
"number": "071",
"name": "Alfay",
"kind": "bakemon",
"itemKind": null,
"rarity": 4,
"stage": "basic",
"from": null,
"hp": 70,
"types": [
"fairy",
"steel"
],
"weak": [
"fire"
],
"retreat": 1,
"abilities": [
{
"name": "Phase Through",
"cost": "2fairy",
"text": "Alfay may return to the bench without sacrificing any energy.",
"damage": 20
},
{
"name": "Steel Cage",
"cost": "1fairy+1steel",
"text": "Roll a D6. If result is higher than 3, the target cannot retreat on its next turn.",
"damage": null
}
],
"effect": null,
"flavor": "Alfay can freely change their coloration while young, but they tend to prefer cooler colours that match the sea and sky."
},
{
"number": "072",
"name": "Tytania",
"kind": "bakemon",
"itemKind": null,
"rarity": 5,
"stage": "stage one",
"from": "Alfay",
"hp": 100,
"types": [
"fairy",
"steel"
],
"weak": [
"fire",
"dragon"
],
"retreat": 3,
"abilities": [
{
"name": "Starfall",
"cost": null,
"text": "While Tytania is in your active slot, you may change the weather to Starfall. It remains until Tytania leaves play or another weather takes its place.",
"damage": null
},
{
"name": "Pileiform Drill",
"cost": "2steel+2fairy",
"text": null,
"damage": 60
}
],
"effect": null,
"flavor": "Tytania cannot be confined by the laws of physics. Despite its steel body, it glides through both sea and sky with ease, using its pileiform head to drill through anything solid."
},
{
"number": "073",
"name": "Talunge",
"kind": "bakemon",
"itemKind": null,
"rarity": 2,
"stage": "basic",
"from": null,
"hp": 40,
"types": [
"dragon"
],
"weak": [
"dragon"
],
"retreat": 1,
"abilities": [
{
"name": "Pitter-Patter",
"cost": "1dragon",
"text": "Flip a coin. If tails, the target becomes quaked.",
"damage": 10
},
{
"name": "Steady Claws",
"cost": "1normal",
"text": "On your opponent's next turn, damage to Talunge is reduced by 10.",
"damage": null
}
],
"effect": null,
"flavor": "From the time it hatches, its primary goal is developing strength in its legs. However, Talunge can be unpredictably unsteady at this age."
},
{
"number": "074",
"name": "Taelong",
"kind": "bakemon",
"itemKind": null,
"rarity": 1,
"stage": "stage one",
"from": "Talunge",
"hp": 70,
"types": [
"dragon",
"fighting"
],
"weak": [
"fairy",
"ice"
],
"retreat": 1,
"abilities": [
{
"name": "Pounce",
"cost": "2fighting",
"text": "Flip a coin. If heads, damage is dealt to opponenet's active Bakemon. If tails, damage is dealt to an opponent's benched Bakemon.",
"damage": 30
},
{
"name": "Raging Fang",
"cost": "2dragon",
"text": "Flip a coin. If heads, target flinches and may not attack next turn.",
"damage": 40
}
],
"effect": null,
"flavor": "A common sight in the Wilpena cliffs. Its long legs allow it to leap easily through the crags and bluffs."
},
{
"number": "075",
"name": "Muaygon",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "stage two",
"from": "Taelong",
"hp": 100,
"types": [
"dragon",
"fighting"
],
"weak": [
"fairy",
"ice"
],
"retreat": 3,
"abilities": [
{
"name": "Talon Pluck",
"cost": "1fighting+2dragon",
"text": "Take an energy from your target. Damage dealt by this attack heals Muaygon for the same amount.",
"damage": 20
},
{
"name": "Frill Fluster",
"cost": "3fighting+1dragon",
"text": "Discard one energy from Muaygon. Muaygon's next attack does 20 additional damage.",
"damage": 70
}
],
"effect": null,
"flavor": "The frills around its head puff up when Muaygon feels threatened, helping it to appear larger and more intimidating."
},
{
"number": "076",
"name": "Pebbpoddle",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "basic",
"from": null,
"hp": 60,
"types": [
"ground"
],
"weak": [
"water"
],
"retreat": 2,
"abilities": [
{
"name": "Immovable",
"cost": "2ground",
"text": "On opponent's next turn, Pebbpoddle blocks a D6x10 of damage.",
"damage": null
}
],
"effect": null,
"flavor": "Just a strange rock formation. It feels as if it has some kind of... presence."
},
{
"number": "077",
"name": "Unstone",
"kind": "bakemon",
"itemKind": null,
"rarity": 4,
"stage": "stage one",
"from": "Pebbpoddle",
"hp": 100,
"types": [
"ground",
"psychic"
],
"weak": [
"water",
"grass"
],
"retreat": 3,
"abilities": [
{
"name": "Rock Garden",
"cost": "1psychic+1ground",
"text": "Unstone's target gains 1 ground energy.",
"damage": 40
},
{
"name": "Calming Focus",
"cost": "2psychic",
"text": "During your next turn, when Unstone attacks, it does an additional 10 damage to each of your opponent's benched Bakemon.",
"damage": null
}
],
"effect": null,
"flavor": "It is most definitely alive. There are many of them. It looks as if these stones have been planted here."
},
{
"number": "078",
"name": "Rosrock",
"kind": "bakemon",
"itemKind": null,
"rarity": 4,
"stage": "stage two",
"from": "Unstone",
"hp": 140,
"types": [
"ground",
"psychic"
],
"weak": [
"water",
"grass"
],
"retreat": 4,
"abilities": [
{
"name": "Levitate Stone",
"cost": "2psychic+3ground",
"text": "Raise D6x1 stones in the air. On your next turn, they crash down doing 20 damage each throughout your opponent's zone. ",
"damage": null
},
{
"name": "Beam Me Up",
"cost": "3psychic",
"text": "Rosrock retreats to the bench. Must be replaced with another ground-type Bakemon.",
"damage": 30
}
],
"effect": null,
"flavor": "It is trying to leave this land. We don't know where it is going."
},
{
"number": "079",
"name": "Shelby",
"kind": "bakemon",
"itemKind": null,
"rarity": 2,
"stage": "basic",
"from": null,
"hp": 50,
"types": [
"fairy",
"ice"
],
"weak": [
"steel",
"fire"
],
"retreat": 1,
"abilities": [
{
"name": "Ice Eggs",
"cost": null,
"text": "Whenever an opponent's Bakemon takes damage from freeze, Shelby can heal an ice-type Bakemon in play for the same amount.",
"damage": null
},
{
"name": "Sssss",
"cost": "1ice",
"text": "Roll a D3. If rolled result is 3, your target is frozen.",
"damage": 10
}
],
"effect": null,
"flavor": "It was only just born. Wait, it still has bits of shell on it!"
},
{
"number": "080",
"name": "Shython",
"kind": "bakemon",
"itemKind": null,
"rarity": 2,
"stage": "stage one",
"from": "Shelby",
"hp": 70,
"types": [
"fairy",
"ice"
],
"weak": [
"steel",
"fire"
],
"retreat": 3,
"abilities": [
{
"name": "Brumate",
"cost": null,
"text": "You may heal Shython for 50 HP. However, you may not use any item cards, attach energy to Shython, or use any attacks/abilities this turn.",
"damage": null
},
{
"name": "Frostglass",
"cost": "1ice+2fairy",
"text": "If Shython takes damage on opponent's next turn, the attacking Bakemon becomes frozen.",
"damage": 30
}
],
"effect": null,
"flavor": "It reaches maturity in late winter, blending in with early spring grasses to hunt for its prey."
},
{
"number": "081",
"name": "Shivent",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "stage two",
"from": "Shython",
"hp": 100,
"types": [
"fairy",
"ice"
],
"weak": [
"steel",
"fire"
],
"retreat": 3,
"abilities": [
{
"name": "Flash Freeze",
"cost": "2ice",
"text": "All water energy on the play field turns to ice energy until your next turn.",
"damage": 20
},
{
"name": "Scareglare",
"cost": "3fairy+1ice",
"text": "If Hailstorm is active, the target becomes frozen.",
"damage": 60
}
],
"effect": null,
"flavor": "The extra appendages surrounding it are illusions made of ice. If they are shattered, Shivent will find somewhere safe to brumate until they are reformed."
},
{
"number": "082",
"name": "Silooper",
"kind": "bakemon",
"itemKind": null,
"rarity": 1,
"stage": "basic",
"from": null,
"hp": 80,
"types": [
"normal"
],
"weak": [
"dragon"
],
"retreat": 1,
"abilities": [
{
"name": "Reorganise",
"cost": "1normal",
"text": "Switch an energy orb between two of your opponent's Bakemon.",
"damage": 10
},
{
"name": "Tail Lasso",
"cost": "3normal",
"text": "Target any Bakemon in your opponent's zone. On your opponent's next turn, they may not add energy to this Bakemon.",
"damage": 30
}
],
"effect": null,
"flavor": "Commonly considered a pest in Wilpena. However, outside of moving around your belongings, it is harmless."
},
{
"number": "083",
"name": "Huangban",
"kind": "bakemon",
"itemKind": null,
"rarity": 2,
"stage": "basic",
"from": null,
"hp": 50,
"types": [
"normal"
],
"weak": [
"dark",
"fighting"
],
"retreat": 2,
"abilities": [
{
"name": "Xìqǔ",
"cost": "1normal",
"text": "Target falls asleep.",
"damage": null
},
{
"name": "Chǒu",
"cost": "2normal",
"text": "Can only be used on a sleeping target. ",
"damage": 40
}
],
"effect": null,
"flavor": "It is training to become a stage performer in traditional Minboan theatre productions. It may be a star one day!"
},
{
"number": "084",
"name": "Huangshi",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "stage one",
"from": "Huangban",
"hp": 90,
"types": [
"normal"
],
"weak": [
"dark",
"fighting"
],
"retreat": 2,
"abilities": [
{
"name": "Wǔtái",
"cost": "2normal",
"text": "Huangshi drags an of opponent's benched Bakemon onto the stage. Roll a D3 to determine which benched Bakemon gets pulled out. If that slot is empty, this attack fails.",
"damage": null
},
{
"name": "Dǎoyǎn",
"cost": "3normal",
"text": "Choose one of your opponenet's abilities or attacks. That move is disabled during their next turn.",
"damage": 50
}
],
"effect": null,
"flavor": "A skilled stage performer, it frequently steals the show and fans' hearts."
},
{
"number": "085",
"name": "Finlesse",
"kind": "bakemon",
"itemKind": null,
"rarity": 4,
"stage": "basic",
"from": null,
"hp": 60,
"types": [
"fighting"
],
"weak": [
"psychic"
],
"retreat": 2,
"abilities": [
{
"name": "Quake Tackle",
"cost": "1fighting+1ground",
"text": "Inflicts quake upon the target.",
"damage": 20
},
{
"name": "Denticle",
"cost": "1normal",
"text": "Roll a D3. Hits the target for 10x the rolled number in fighting damage.",
"damage": null
}
],
"effect": null,
"flavor": "An unusual type of shark that was born without a fin. Because of that, it struggles to swim and prefers living on land."
},
{
"number": "086",
"name": "Immorpoise",
"kind": "bakemon",
"itemKind": null,
"rarity": 4,
"stage": "stage one",
"from": "Finlesse",
"hp": 110,
"types": [
"fighting"
],
"weak": [
"psychic"
],
"retreat": 4,
"abilities": [
{
"name": "Chum Slam",
"cost": "2fighting+1ground",
"text": "Inflicts quake upon the target.",
"damage": 30
},
{
"name": "Apex Uppercut",
"cost": "3fighting",
"text": "Roll a D3. If the result is 3, target flinches and is unable to attack on next turn.",
"damage": 50
}
],
"effect": null,
"flavor": "Having grown up on land instead of water, it has developed unique fighting skills to survive."
},
{
"number": "087",
"name": "Allitargetor",
"kind": "bakemon",
"itemKind": null,
"rarity": 1,
"stage": "basic",
"from": null,
"hp": 70,
"types": [
"dragon"
],
"weak": [
"dragon"
],
"retreat": 2,
"abilities": [
{
"name": "Detect",
"cost": "1dragon",
"text": "Opponent must reveal 3 cards from their hand. You choose one to discard. Discard one dragon energy from Allitargetor.",
"damage": null
},
{
"name": "Dragon Pulse",
"cost": "3dragon",
"text": "Flip a coin until you get tails. For each heads, do 30 damage.",
"damage": 30
}
],
"effect": null,
"flavor": "It uses the lilypad flap on its head to hide beneath the river's surface."
},
{
"number": "088",
"name": "Pitric",
"kind": "bakemon",
"itemKind": null,
"rarity": 1,
"stage": "basic",
"from": null,
"hp": 70,
"types": [
"steel",
"ground"
],
"weak": [
"fire",
"water"
],
"retreat": 2,
"abilities": [
{
"name": "Barbed Coil",
"cost": "1steel+1ground",
"text": "Roll a D6. If higher than 4, target is taunted. The next time this target damages Pitric, it takes D3x10 damage in return.",
"damage": 30
}
],
"effect": null,
"flavor": "When it comes in contact with electrical components, its eyes begin to emit light."
},
{
"number": "089",
"name": "Vipere",
"kind": "bakemon",
"itemKind": null,
"rarity": 3,
"stage": "stage one",
"from": "Pitric",
"hp": 90,
"types": [
"steel",
"ground"
],
"weak": [
"fire",
"water"
],
"retreat": 4,
"abilities": [
{
"name": "Ground Dasher",
"cost": null,
"text": "When hit with a steel- or ground-type ability, rather than taking damage, Vipere heals for the amount the attack would do.",
"damage": null
},
{
"name": "Data Cable",
"cost": "1ground+1electric+1steel",
"text": "Roll a D3.\n1: You may transfer an energy from a benched Bakemon to Vipere.\n2: You may transfer health from a benched Bakemon to Vipere.\n3: You may allow one of your benched Bakemon to attack.",
"damage": null
}
],
"effect": null,
"flavor": "Sometimes it is confused for leftover construction equipment left out in the desert."
},
{
"number": "090",
"name": "Lemurk",
"kind": "bakemon",
"itemKind": null,
"rarity": 1,
"stage": "basic",
"from": null,
"hp": 80,
"types": [
"normal",
"dark"
],
"weak": [
"fairy",
"fighting"
],
"retreat": 3,
"abilities": [
{
"name": "Dark Pulse",
"cost": null,
"text": "A dark aura permeats the play field. All dark-based attacks do an additional 10 damage.",
"damage": null
},
{
"name": "Tail Slap",
"cost": "2normal",
"text": "For every dark energy in your zone, flip a coin. For each heads, Lemurk slaps the target for 10 damage.",
"damage": 10
}
],
"effect": null,
"flavor": "Sometimes, those in the depths of the Balsa jungles have a sensation of being watched. Usually, it's just a Lemurk. Usually."
},
{
"number": "091",
"name": "Elfdyr",
"kind": "bakemon",
"itemKind": null,
"rarity": 6,
"stage": "basic",
"from": null,
"hp": 120,
"types": [
"psychic",
"fairy"
],
"weak": [
"steel"
],
"retreat": 4,
"abilities": [
{
"name": "Delusion",
"cost": "3psychic+2fairy",
"text": "Elfdyr may choose to redirect any portion of incoming damage on your opponent's next turn. At least half of the damage must be directed to one of your own Bakemon. If less than 30 damage is directed toward your opponenent, their active Bakemon becomes haunted.",
"damage": 60
}
],
"effect": null,
"flavor": "One of the four legendary beasts from the far east. Elfdyr is the Spirit of Rapture."
},
{
"number": "092",
"name": "Pyrdyr",
"kind": "bakemon",
"itemKind": null,
"rarity": 6,
"stage": "basic",
"from": null,
"hp": 120,
"types": [
"dark",
"fire"
],
"weak": [
"water"
],
"retreat": 4,
"abilities": [
{
"name": "Abyssal Flame",
"cost": "3dark+2fire",
"text": "Target is trapped in the flames and cannot retreat next turn. Up to four grass or ice energy may be removed from your opponent's zone.",
"damage": 70
},
{
"name": "Hellfire",
"cost": null,
"text": "While Pyrdyr is in your zone, all of your Bakemon's fire- and dark-based attacks have a coin flip's chance to cause burn.",
"damage": null
}
],
"effect": null,
"flavor": "One of the four legendary beasts from the far east. Pyrdyr is the Spirit of Desolation."
},
{
"number": "093",
"name": "Cryodyr",
"kind": "bakemon",
"itemKind": null,
"rarity": 6,
"stage": "basic",
"from": null,
"hp": 120,
"types": [
"ice",
"electric"
],
"weak": [
"ground"
],
"retreat": 4,
"abilities": [
{
"name": "Ion Charge",
"cost": null,
"text": "While Cryodyr is on the field, frozen Bakemon are more susceptible to electric-based attacks, taking an additional 10 damage per electric energy in the attack.",
"damage": null
},
{
"name": "Glaciabolt",
"cost": "2electric+3ice",
"text": "Frost spreads across the play field. Until the frost dissipates, whenever your opponent places a Bakemon in their active slot, they must roll a D3. If result is less than three, this Bakemon becomes frozen.",
"damage": 80
}
],
"effect": null,
"flavor": "One of the four legendary beasts from the far east. Cryodyr is the Spirit of Rime."
},
{
"number": "094",
"name": "Iveldyr",
"kind": "bakemon",
"itemKind": null,
"rarity": 6,
"stage": "basic",
"from": null,
"hp": 120,
"types": [
"ground",
"dark"
],
"weak": [
"grass"
],
"retreat": 4,
"abilities": [
{
"name": "Spore Bloom",
"cost": "2dark+3ground",
"text": "Spores grow throughout the play field. After four turns, any of the opponent's Bakemon that have not moved from their slot type at the time of the attack will take 60 damage. If damage occurs, you may heal 60 HP worth of damage from mushroom based Bakemon in your zone.",
"damage": null
}
],
"effect": null,
"flavor": "One of the four legendary beasts from the far east. Iveldyr is the Spirit of Rot."
},
{
"number": "095",
"name": "Eclidyr",
"kind": "bakemon",
"itemKind": null,
"rarity": 6,
"stage": "basic",
"from": null,
"hp": 60,
"types": [
"dark",
"light"
],
"weak": [],
"retreat": 3,
"abilities": [
{
"name": "Master of All Elements",
"cost": null,
"text": "In order to evolve, Eclidyr must have at least 4 different types of energy attached.",
"damage": null
},
{
"name": "Celestial Bodies",
"cost": null,
"text": "Once per turn, roll a D3. If 3, all fire, lightning, ground and fighting abilities are amplified by 20 until your next turn. If 2, ice, water, dark, and steel abilities are amplified. If 1, you choose three types to be amplified.",
"damage": null
}
],
"effect": null,
"flavor": "Because Eclidyr only appears during an eclipse, it's been heralded as the coming of end times. Those who have seen it say it looks unnatural or otherworldly."
},
{
"number": "096",
"name": "Ionodyr",
"kind": "bakemon",
"itemKind": null,
"rarity": 6,
"stage": "stage one",
"from": "Eclidyr",
"hp": 80,
"types": [
"light"
],
"weak": [],
"retreat": 4,
"abilities": [
{
"name": "Purify",
"cost": null,
"text": "As many times as you'd like per turn, cleanse a status effect from any Bakemon in the play area. That status effect mutates into its corresponding energy, and you may attach it to any Bakemon in the play field.",
"damage": null
}
],
"effect": null,
"flavor": "A fabled being from somewhere outside Mobius. It's said that Ionodyr will save Mobius from impending darkness."
},
{
"number": "097",
"name": "Boowhomp",
"kind": "bakemon",
"itemKind": null,
"rarity": 5,
"stage": "basic",
"from": null,
"hp": 50,
"types": [
"psychic",
"fighting"
],
"weak": [
"fairy",
"normal"
],
"retreat": 1,
"abilities": [
{
"name": "Fluff It Up",
"cost": "1psychic",
"text": "Inflicts haunt upon target.",
"damage": 10
},
{
"name": "Mister Fister",
"cost": "1psychic+2fighting",
"text": "If Fluff It Up was used last turn, this attack does 30 less damage, but inflicts confusion upon the target.",
"damage": 50
}
],
"effect": null,
"flavor": "It puffs itself up to make it look bigger, but that just makes its punches as light as balloons."
},
{
"number": "098",
"name": "Whompwhomp",
"kind": "bakemon",
"itemKind": null,
"rarity": 5,
"stage": "stage one",
"from": "Boowhomp",
"hp": 80,
"types": [
"psychic",
"fighting"
],
"weak": [
"fairy",
"normal"
],
"retreat": 2,
"abilities": [
{
"name": "Lucky Whomps",
"cost": "2psychic+2fighting",
"text": "Roll a D6:\n\n1. Target is haunted.\n2. Target heals 20 HP.\n3. Target is confused.\n4. Whompwhomp heals 20 HP.\n5. Deal 20 damage to one of your Bakemon.\n6. Whompwhomp falls asleep.",
"damage": 60
}
],
"effect": null,
"flavor": "Bigger. Badder. Sadder. Each punch from Whompwhomp is infused with ghostly negative energy."
},
{
"number": "099",
"name": "Octovox",
"kind": "bakemon",
"itemKind": null,
"rarity": 5,
"stage": "basic",
"from": null,
"hp": 60,
"types": [
"fairy"
],
"weak": [
"steel"
],
"retreat": 1,
"abilities": [
{
"name": "Secret Frequency",
"cost": null,
"text": "Once per turn, both you and your opponent draws a card. Your opponent must show you theirs.",
"damage": null
}
],
"effect": null,
"flavor": "It hears things nobody else can. It won't tell you what."
},
{
"number": "100",
"name": "Alarm Clock",
"kind": "item",
"itemKind": "equip",
"rarity": 1,
"stage": null,
"from": null,
"hp": null,
"types": [],
"weak": [],
"retreat": null,
"abilities": [],
"effect": "While equipped, a Bakemon will wake up automatically at the start of their next turn.",
"flavor": null
},
{
"number": "101",
"name": "Band-aid",
"kind": "item",
"itemKind": "consumable",
"rarity": 1,
"stage": null,
"from": null,
"hp": null,
"types": [],
"weak": [],
"retreat": null,
"abilities": [],
"effect": "Restore 20 HP to one of your Bakemon.",
"flavor": null
},
{
"number": "102",
"name": "Bill",
"kind": "item",
"itemKind": "consumable",
"rarity": 1,
"stage": null,
"from": null,
"hp": null,
"types": [],
"weak": [],
"retreat": null,
"abilities": [],
"effect": "Draw two cards.",
"flavor": "Bill's mom lets him have two wieners. Why shouldn't you?"
},
{
"number": "103",
"name": "Dinner Bell",
"kind": "item",
"itemKind": "consumable",
"rarity": 1,
"stage": null,
"from": null,
"hp": null,
"types": [],
"weak": [],
"retreat": null,
"abilities": [],
"effect": "Retreat an active Bakemon for no energy cost.",
"flavor": "A good Bakemon flies home when the dinner bell rings!"
},
{
"number": "104",
"name": "Brigitte",
"kind": "item",
"itemKind": "equip",
"rarity": 4,
"stage": null,
"from": null,
"hp": null,
"types": [],
"weak": [],
"retreat": null,
"abilities": [],
"effect": "Stand behind Brigitte's shield. While this card is equipped, you may choose to block a damage-causing attack targeting this Bakemon. The shield breaks once used.",
"flavor": "Mace to the Mace to the Mace to the Face!"
},
{
"number": "105",
"name": "Torch",
"kind": "item",
"itemKind": "equip",
"rarity": 1,
"stage": null,
"from": null,
"hp": null,
"types": [],
"weak": [],
"retreat": null,
"abilities": [],
"effect": "When this Bakemon takes damage, the attacking Bakemon is inflicted with Burn.",
"flavor": null
},
{
"number": "106",
"name": "Nectar",
"kind": "item",
"itemKind": "consumable",
"rarity": 4,
"stage": null,
"from": null,
"hp": null,
"types": [],
"weak": [],
"retreat": null,
"abilities": [],
"effect": "Restore 50 HP to one of your Bakemon.",
"flavor": null
},
{
"number": "107",
"name": "Yui",
"kind": "item",
"itemKind": "consumable",
"rarity": 1,
"stage": null,
"from": null,
"hp": null,
"types": [],
"weak": [],
"retreat": null,
"abilities": [],
"effect": "Shuffle your hand back into your deck, then draw three cards. Can be used on self or opponent.",
"flavor": "Oops! You dropped all your cards!"
},
{
"number": "108",
"name": "Power Cable",
"kind": "item",
"itemKind": "equip",
"rarity": 5,
"stage": null,
"from": null,
"hp": null,
"types": [],
"weak": [],
"retreat": null,
"abilities": [],
"effect": "This Bakemon can gain an extra energy per turn while plugged in.",
"flavor": null
},
{
"number": "109",
"name": "Bike Helmet",
"kind": "item",
"itemKind": "equip",
"rarity": 2,
"stage": null,
"from": null,
"hp": null,
"types": [],
"weak": [],
"retreat": null,
"abilities": [],
"effect": "Protects this Bakemon from its elemental weaknesses.",
"flavor": "Safety first!"
},
{
"number": "110",
"name": "Sleeping Bag",
"kind": "item",
"itemKind": "equip",
"rarity": 1,
"stage": null,
"from": null,
"hp": null,
"types": [],
"weak": [],
"retreat": null,
"abilities": [],
"effect": "While equipped, this Bakemon may go to sleep at any time. For any turn they end sleeping, they recover 40 HP.",
"flavor": null
},
{
"number": "111",
"name": "Humidifier",
"kind": "item",
"itemKind": "equip",
"rarity": 1,
"stage": null,
"from": null,
"hp": null,
"types": [],
"weak": [],
"retreat": null,
"abilities": [],
"effect": "While equipped, all Bakemon in the playing field may use the humidity in the air to pay 1 water energy toward the cost of an attack.",
"flavor": null
},
{
"number": "112",
"name": "Notepad",
"kind": "item",
"itemKind": "equip",
"rarity": 3,
"stage": null,
"from": null,
"hp": null,
"types": [],
"weak": [],
"retreat": null,
"abilities": [],
"effect": "Copy down the details of an opponent's attack/ability and store it in this notepad. You may use that ability with an equivalent number of energy. Once you've used the ability, discard this item.",
"flavor": null
},
{
"number": "113",
"name": "Floppy Disk",
"kind": "item",
"itemKind": "consumable",
"rarity": 1,
"stage": null,
"from": null,
"hp": null,
"types": [],
"weak": [],
"retreat": null,
"abilities": [],
"effect": "Transfer as much energy as you like from one of your Bakemon in play to another.",
"flavor": null
},
{
"number": "114",
"name": "Midori",
"kind": "item",
"itemKind": "consumable",
"rarity": 2,
"stage": null,
"from": null,
"hp": null,
"types": [],
"weak": [],
"retreat": null,
"abilities": [],
"effect": "Either you or your opponent must shuffle your discard pile back into your deck.",
"flavor": "It's recycling day!"
},
{
"number": "115",
"name": "Birthday Boy",
"kind": "item",
"itemKind": "consumable",
"rarity": 2,
"stage": null,
"from": null,
"hp": null,
"types": [],
"weak": [],
"retreat": null,
"abilities": [],
"effect": "You may evolve a Bakemon in the same turn that you played it.",
"flavor": "Don't pop his balloons!"
},
{
"number": "116",
"name": "Elemental Drift",
"kind": "item",
"itemKind": "consumable",
"rarity": 4,
"stage": null,
"from": null,
"hp": null,
"types": [],
"weak": [],
"retreat": null,
"abilities": [],
"effect": "Transmutate each of a single type of energy on a Bakemon to another energy type of your choice.",
"flavor": null
},
{
"number": "117",
"name": "Power Wash",
"kind": "item",
"itemKind": "consumable",
"rarity": 4,
"stage": null,
"from": null,
"hp": null,
"types": [],
"weak": [],
"retreat": null,
"abilities": [],
"effect": "Remove an equipped item from enemy Bakemon.",
"flavor": "Time to hose you down, friend."
},
{
"number": "118",
"name": "Moira",
"kind": "item",
"itemKind": "consumable",
"rarity": 2,
"stage": null,
"from": null,
"hp": null,
"types": [],
"weak": [],
"retreat": 0,
"abilities": [],
"effect": "Draw cards until you find a card to evolve one of your benched Bakemon. If you drew more than six cards, you must discard five cards from your hand. If you drew more than 11 cards, reshuffle your hand into your deck and start over.",
"flavor": "Evolution is a painful path to walk."
},
{
"number": "119",
"name": "Pure Water",
"kind": "item",
"itemKind": "consumable",
"rarity": 1,
"stage": null,
"from": null,
"hp": null,
"types": [],
"weak": [],
"retreat": 0,
"abilities": [],
"effect": "Removes all status effects from an active Bakemon.",
"flavor": "This stuff'll cleanse you!"
},
{
"number": "120",
"name": "Lyza",
"kind": "item",
"itemKind": "consumable",
"rarity": 2,
"stage": null,
"from": null,
"hp": null,
"types": [],
"weak": [],
"retreat": 0,
"abilities": [],
"effect": "Draw cards until you find a basic Bakemon in your deck. Any item, tool, or supporter cards drawn must be discarded.",
"flavor": null
}
];
