# 019 — Armor and shield bases

- `ARMOR_BASES` in `src/data/armorBases.ts` has 75 bases: five per defense type for `helm`, `chest`, `gloves`, `boots` and shields. IDs name the slot and type (`body_str_4`).
- `defenseBase` picks the one defense a base has: `str` Armor, `dex` Evasion, `int` Energy Shield. Focuses, quivers, belts, jewelry and uniques have no armor base.
- No base of any kind has attribute requirements. Do not add `reqStr`, `reqDex` or `reqInt`. Attack wands keep their level requirement.
- `armorDropPool` drops the two best bases unlocked at the item level, like weapons.
- Armor bases roll only their own local prefixes: `localArmorFlat`, `localArmorPct`, `localEvasionFlat`, `localEvasionPct`, `localEsFlat`, `localEsPct`. Flat rolls scale by slot in `flatDefenseScale`. `hybridLife` needs a `str` chest and its Armor is local.
- `recomputeLocalDefenses` sets `Item.armor`, `evasion` and `es` from `baseArmor`, `baseEvasion` and `baseEs`: `(base + flat) * (1 + pct / 100)`.
- `rebuildItemStats` calls it, removes the local keys and copies the totals into `item.stats` as `armor`, `eva` and `es`. `getPlayerStats`, passives and item comparison read `item.stats`. Never add `Item.armor` on top of it.
- `armorPct`, `evaPct` and `esPct` stay global and come from jewelry, focuses, uniques and passives.
- `attachArmorBase` upgrades older saves without random rolls. Matching defense rolls become local at the same tier and position in the range. Rolls of another defense stay as global stats.
