# 023 - Map items and portals

- Atlas maps are items in `state.maps` (`MapItem`, no space limit). There is no tier slider: a map has a fixed tier and area (`biomeId`), is crafted with orbs and is consumed when it opens. `state.selectedMapUid` is the map in the Map Device. Item rules live in `src/state/maps.ts`, the bag and the Maps tab in `src/ui/modals/mapBag.ts`.
- Saves restore modifiers by id (`restoreMapMod`), so balance changes reach old maps. A save without `maps` converts its old `craftedMap` and adds five Normal maps of the highest tier, once.
- `src/engine/openMap.ts` owns everything about the open map. `runtime.openMap.place` is null inside the map and holds its world while the player is elsewhere. `enterHideout` calls `suspendOpenMap` first, so no other code has to save the map.
- A new field of `runtime` that belongs to one map must be added to the snapshot in `suspendOpenMap`.
- A map has `MAP_PORTALS` (6) portals. Every entry uses one, also after a Town Portal, which opens anew where the player left (`portalPos` moves there). The modifier `sealed` (Sealed Ways) closes one to five, so at least one stays. Leaving with none left takes a second press and closes the map. Opening another map replaces the open one. A page reload loses it.
- **Death in the map**, also in an encounter without its own area (Breach, Abyss, Ritual, Legion, Expedition, Afterlight, Outlaws, Mirror, Arcana trial, ambush): back to the hideout, the portal is spent. The encounter does not fail. Its timers live in the snapshot and stand still, and the player returns to the spot of their death (`encounterRunning`). After any other death they return to the last portal, at first the entrance.
- **Death in a side area** (Abyssal Depths, Overrealm, Mirage, a Central Vault entered from a map): back to its portal in the map, the area closes, no map portal is used and loot still on its ground is lost. A new side area belongs in `sideAreaName` and `leaveDeadRealm`.
- `damagePlayer` only sets `runtime.realmDeath`. The start of the next tick swaps the worlds, because the tick of the death may still loop over the lists of the area.
- `runtime.portalGrace` blocks damage for three seconds after both kinds of return.
- Deaths in Boss Realms, the Simulacrum, the Tarot arena, Deep Echoes and the campaign keep their own rules.
- Drops exist only in the open map and its side areas. The last boss always drops a map (35% one tier higher). Monsters add about two per clear before Item Quantity (`DROP_CHANCE`). Delirium's `Maps` reward pays Rare maps.
- The magnet collects maps like currency (`isMagnetic`), whatever the loot filter hides.
- Three unlocked maps of a tier upcycle into a Normal map of the next, least rewarding first. `state.autoUpcycle` does this on every pickup, but only with plain Normal maps, or with `state.autoUpcycleSpecial` with all of them. It never takes a locked or the selected map and stops at `maxTierUnlocked`. An empty device receives a free T1 map, so nobody is ever stuck.
- Any owned map can be opened. Killing the boss of tier N raises `maxTierUnlocked` to N + 1. It still sets the tier of realms.
