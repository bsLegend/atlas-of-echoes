# 017 - Map layouts and surroundings

- The 20 endgame maps use `FIELD_TILES` (122) and one of the plans in `engine/mapPlans.ts`. `BiomeDef.floorTiles` sets their floor area. Deep Echoes, the Glasswake and the arenas keep `MAP_TILES` and the plans in `engine/layouts.ts`. Read the size from `GeneratedLayout.size` or `runtime.mapW`, never from a constant.
- A wall between two floors is at most `JUMP_TILES` thick or clearly too thick to cross. Plans close everything in between, so no gap looks jumpable without being so.
- Every encounter, shrine, strongbox and chest gets its ground from `reserveSlots` in `engine/encounterSlots.ts`. New league content needs an entry in `FOOTPRINTS` and `FULL_ATLAS`. Never pick a spot at random, that is how leagues used to spawn inside each other.
- `getTargetMonsters` scales monsters by 1.5 (area) × 1.3 (packs) × .7 (pack size). Sealed areas pass a scale of 1. The rare chance per pack carries the same .7, so rares per monster stay as they were.
- `GeneratedLayout.features` (`LayoutFeature`, copied to `runtime.mapFeatures`) lists solid objects inside the map, such as wrecks, graves and columns. Their tiles are not floor. Coordinates are centres in tiles.
- `data/surroundings.ts` describes what lies outside the floor. `render/astral/beyond.ts` builds terrain, mist, foliage, fire and smoke, and `surround.ts` places the sculptures. Places without an entry keep the borders in `world.ts`.
- The edge of the floor must be clear at a glance. Nothing down-screen of the floor may be taller than `tallest(edge.north(x, z))`, or it hides a fight. Smoke follows the same rule.
- Rocks are scaled evenly, never squashed, and face the floor. Models in `crispNames` are drawn with hard facets.
- Sculptures for the surroundings live in `scripts/sculpt/surroundings.mjs`. Bake them with `node scripts/sculpt/bake.mjs <name>`.
- A Mirage keeps the layout, ground and scenery of its map. `mirageOf` in `data/surroundings.ts` only shifts the colours, so a new map needs no Mirage version of its own.
- The Breach and Legion realms have their own plans in `engine/realmPlans.ts` (stops, chests, lamps, arena), about 1.5 times the old floor and monsters. Chests, reward soldiers and the boss stay the same in number. `render/astral/realms.ts` dresses them and the Simulacrum, with sculptures from `scripts/sculpt/realms.mjs`.
- A `rotunda` in `LayoutFeature` is round floor, not an obstacle. Its walls follow the circle.
- Code that swaps the map out for another place must save and restore `runtime.mapFeatures`, or old features shape the new edge.
- Deep Echoes keep their plans from `engine/layouts.ts` but have entries in `surroundings`. `render/astral/echoes.ts` dresses each one with the signs of its own encounter.
- `clouds` in a surrounding draws a sea of cumulus below the floor (`render/astral/clouds.ts`). It writes its own depth, so cliffs and landmarks sink into it. With `mist` it becomes a dark fog with wide banks of shadow, as in the Breach. Keep its colours dark, because bright ones wash the shadows out.
- A floor that ends in the open (`cut`) must stay solid up to its last pixel. Water that blends in at the rim flickers when the camera moves.
- The Sanctuary is built once in `render/astral/summit.ts` and kept. Its camera angle is a setting that can sit lower than on maps, so nothing north of the terrace may rise into the view except at the western corner. The sea ends at `HORIZON`, because the real horizon lies above the screen.
- Breach and Legion bosses have five times the life and shield of a map boss at the same level and tier (`REALM_BOSS_LIFE`).
