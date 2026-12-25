# 019 — Armor and shield bases

- `ARMOR_BASES` in `src/data/armorBases.ts` has 75 bases: five per defense type for `helm`, `chest`, `gloves`, `boots` and shields. IDs name the slot and type (`body_str_4`).
- `defenseBase` picks the one defense a base has: `str` Armor, `dex` Evasion, `int` Energy Shield. Focuses, quivers, belts and jewelry have no armor base.
- No base of any kind has attribute requirements. Do not add `reqStr`, `reqDex` or `reqInt`. Attack wands keep their level requirement.
- `armorDropPool` drops the two best bases unlocked at the item level, like weapons.
- Armor bases roll only their own local prefixes: `localArmorFlat`, `localArmorPct`, `localEvasionFlat`, `localEvasionPct`, `localEsFlat`, `localEsPct`. Flat rolls scale by slot in `flatDefenseScale`. `hybridLife` needs a `str` chest and its Armor is local.
- `recomputeLocalDefenses` sets `Item.armor`, `evasion` and `es` from `baseArmor`, `baseEvasion` and `baseEs`: `(base + flat) * (1 + pct / 100)`.
- `rebuildItemStats` calls it, removes the local keys and copies the totals into `item.stats` as `armor`, `eva` and `es`. `getPlayerStats`, passives and item comparison read `item.stats`. Never add `Item.armor` on top of it.
- Shields also have `baseBlock`, their innate Chance to Block. The `localBlockPct` prefix scales only that: `Item.blockChance = baseBlock * (1 + pct / 100)`, rounded. `rebuildItemStats` and `gearStats` add it to `block`, next to any global `block`. The flat `block` prefix no longer rolls, but older shields keep theirs. Shields have no base implicit; `attachArmorBase` removes the old Block Chance implicit from saved ones. Hybrid shields average the block of their two parent bases.
- `armorPct`, `evaPct` and `esPct` stay global and come from jewelry, focuses and passives.
- Uniques in these slots have a fixed base from `uniqueArmorBase` in `src/data/uniqueArmorBases.ts`: the fourth base of their type, unless listed in `exceptions`. Two defenses use a hybrid base worth 55% of each. Tabula Rasa has none.
- Unique definitions keep the short keys (`es`, `esPct`). `attachUniqueArmorBase` turns them into local rolls on the item, also for older saves. Skin of the Loyal and Skin of the Lords stay global by their text.
- A unique keeps its rolls in `item.stats` for Divine Orbs. Read worn stats through `gearStats`, which swaps local rolls for the final defenses.
- `attachArmorBase` upgrades older saves without random rolls. Matching defense rolls become local at the same tier and position in the range. Rolls of another defense stay as global stats.
