# 024 — Loot filter gear rules

- The "Bases & Mods" tab lives in `src/ui/modals/lootFilterGear.ts`. `lootFilterModal.ts` owns the presets, the other tabs, undo and saving. Its buttons use `data-arg` values starting with `g-`.
- The tab never uses a long dropdown. Players pick an item type, then a base, then optional mods. The list of active rules stays visible beside every step.
- `gearTargets` in `src/data/lootFilter.ts` holds everything a rule can target. `within` lists the broader targets that contain it.
  - `any`, `slot:helm`, `type:bow`, `offhand:shield`, `armor:helm:str` (slot and defense), `base:spine_bow`, `jewel:Large`, `cluster:chaos` (theme).
  - Weapon, armor and shield bases share the `base:` prefix, so their IDs must stay unique across `WEAPON_BASES` and `ARMOR_BASES`.
- A rule may list further targets in `GearRule.also`. An item needs to match one of them. Read all targets through `ruleTargets`. `also` is left out for a single target, so older rules stay valid.
- `combinedStats` merges the mod pools of all targets. The tab marks mods that only some of them roll and warns about targets that can never match.
- New bases in those lists and new jewel themes appear in the tab on their own. A new item type also needs an entry in `groups`.
- Never rename a target ID. Saves and shared codes store them, and one unknown target rejects the whole rule list.
- `gearAction` must match an item against its narrowest target and all of that target's `within`. The test with random drops checks this.
- The first matching rule wins. `placeRule` puts a new rule without mods below more specific rules, so hiding Any Bow keeps an existing Spine Bow highlight. Editing a rule keeps its position.
- `shadowedBy` finds rules that can never apply. The tab marks them.
