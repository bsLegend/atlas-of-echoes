# Atlas of Echoes — Developer & Coding Agent Handover

## 1. Project Vision & Core Pillars
**Atlas of Echoes** is a browser-based Action RPG inspired by **Path of Exile (PoE / PoE2)** and **Torchlight Infinite**.

### Non-Negotiable Design Requirements
1. **Endgame-First Loop (No Story):** Players start directly in the **Sanctuary Hideout** (Map Device, Vendor Shop, Target Dummy) and immediately enter the mapping phase.
2. **Level 1 Progression + Dynamic Scaling:** Players start at **Level 1** and unlock/level their own skills via Uncut Skill Gems as they level up. To keep mapping balanced from Lv. 1 onward, enemy HP, damage, and XP scale dynamically to `Player Level + (Map Tier - 1) × 2`.
3. **Torchlight Infinite / PoE Mouse Controls (NO Dodge Roll):**
   - Hold **Left-Click** to move (with **WASD** fallback).
   - **Right-Click / Q / W / E / R** for active skills (right-click any skill slot to toggle **Auto-Cast**).
   - **Space** for a selectable **Dash/Movement Skill** (*Flame Dash, Leap Slam, Blink Arrow, Flicker Strike, Phase Dash*) — **explicitly no dodge roll**.
   - **Shift** to hold position, **1 & 2** for Life/Mana Flasks, **T** for Town Portal, **TAB** for translucent full-screen map overlay.
4. **High-Dopamine Loot & PoE2-Inspired Audio:**
   - Colored skybeams, screen flash on Divine Orbs, and procedural Web Audio with cathedral reverb modeled after **PoE2 currency drop sounds**.
   - **No 8-bit / chiptune style** (neither visually nor musically).
5. **Massive Maps & High Mob Density:**
   - Maps must be **600% larger** than standard small arenas (`6400×6400px`, `100×100` tiles) packed with **450–850+ monsters** scaling with Pack Size.
6. **PoE2-Style Skill Interactions & Build Depth:**
   - Support Gem slotting (including **100% working Cast on Crit**), cross-skill elemental combos, a large searchable Passive Skill Tree with Keystones, and a deep pool of build-changing Unique items.

---

## 2. Current Tech Stack & Architecture
The entire game currently lives in a single self-contained file: **`index.html`** (zero build step, zero external assets).

- **Rendering:** HTML5 `<canvas>` 2D Context (`#gameCanvas`, `#minimapCanvas`, `#treeCanvas`).
- **Terrain Optimization:** `512×512px` (`8×8` tile) offscreen canvas chunk caching (`getOrBakeChunk`) so only visible chunks are blitted per frame.
- **Performance / Culling:** Spatial Hash Grid (`160px` cells via `rebuildSpatial` / `findEnemiesNear`) + dormant AI culling outside `1150px` from the player to maintain 60 FPS with 500+ mobs.
- **Audio Engine:** Procedural Web Audio API (`AudioContext`, `ConvolverNode` cathedral reverb, FM bell synthesis, sub-bass envelopes, bandpass noise).
- **UI / Styling:** Tailwind CSS (CDN) + custom dark-fantasy CSS overlays (`.arpg-panel`, `.arpg-btn`, Life/Mana orbs).
- **Persistence:** `localStorage` under key `atlas_echoes_v5_complete`.

---

## 3. Implemented Systems (Current State in `index.html`)

### Classes (4 Archetypes)
- **Berserker** (Melee/Slams/Cyclone, Leap Slam)
- **Ranger** (Multi-arrow/Elemental shots, Blink Arrow)
- **Elementalist** (Fire/Cold/Lightning combos, Flame Wall, Ice Nova, Meteor, Flame Dash)
- **Assassin** (High Crit, Cast on Crit, Blade Vortex, Soulrend/Poison, Flicker Strike)

### Skills, Supports & Cast on Crit (`K`)
- **16 Active Skills** + **5 Dash Skills** + **14 Support Gems** (3 sockets per active skill).
- **Cast on Crit (`coc`):** Fully functional. Socketing `CoC` reveals a **CoC Trigger Spell** dropdown on the hotbar slot. Crits trigger the chosen spell for 0 mana with a `150ms` base ICD scaled by Cooldown Recovery Rate (`cdrMult`), guarded by `isTriggered` to prevent infinite recursion.
- **Cross-Skill Combos:**
  - Projectiles passing through *Flame Wall* ignite (`+40%` Fire dmg).
  - Phys/Cold hits on Chilled enemies trigger **Shatter** AoE.
  - Lightning/Crit hits on Shocked enemies trigger **Overload** chain arcs.
  - Chaos/Fire hits on Poisoned enemies trigger **Plague Burst** AoE.

### Maps & Functional Map Modifiers (`M`)
- **5 Biomes:** *Sunken Crypt, Molten Foundry, Frozen Tundra, Plague Marsh, Astral Citadel* (each with a Map Boss).
- **Map Crafting:** Roll modifiers using *Transmutation, Alchemy, Chaos,* and *Exalted* orbs.
- **13 Active Map Modifiers** (all wired into generation/combat + displayed in the top-right `#activeMapModsPanel`):
  - Pack Size, Monster Life, Monster Damage, Turbo (Move/Atk Speed), Multiproj (`+2` enemy projectiles), Added Elemental, Extra Rares (`+5` rare packs), **Twinned** (spawns 2 Map Bosses), Burning Ground, Chilled Ground, Elemental Weakness (`-15%` Res), Monster Crit, plus IIQ/IIR scaling.
- **TAB Map Overlay:** Full-screen translucent vector map with Fog of War, player chevron, boss skull, rare dots, and high-tier loot stars (`★`).

### Rare Monsters & Target Bar
- **14 Rare Modifiers** (`RARE_MODS`): *Hasted, Extra Life, Soul Eater, Vampiric, Lightning Mirage, Frostweaver, Flame Strider, Mana Siphoner, Berserking, Armored, Corrupting Blood, Volatile Flameblood, Deadeye, Arcane Shield*.
- **PoE-Style Target Bar (`#targetBarWrap`):** Hovering or hitting any Magic, Rare, or Boss monster displays its name, level, HP/ES bar, and colored modifier badges at the top-center of the screen, plus a compact overhead label on rares.

### Passive Skill Tree (`P`)
- **145 Nodes** across 14 specialized clusters + **14 Outer Keystones** (*Perfect Agony, Temporal Mastery, Elemental Overload, Chaos Inoculation, Pain Attunement, Acrobatics, Point Blank, Iron Reflexes, Vaal Pact, Unwavering Stance, Resolute Technique, Crimson Dance, Avatar of Fire, Mind Over Matter*).
- Supports drag-to-pan, scroll-to-zoom, live text search highlighting (`#treeSearch`), left-click allocate, right-click leaf refund, and full respec.

### Currencies, 38 Uniques & Vendor Shop (`I` / `V`)
- **6 Currencies:** *Gold, Orb of Transmutation, Orb of Alchemy, Chaos Orb, Exalted Orb, Divine Orb*.
- **10 Equipment Slots:** Weapon, Offhand, Helm, Chest, Gloves, Boots, Belt, Ring 1, Ring 2, Amulet.
- **38 Build-Changing Uniques** (`UNIQUES`) with wired-in mechanics (*Cospri's Malice, Mjölner, Quill Rain, Windripper, Starforge, Void Battery, Obliteration, Doomfletch, Ngamahu's Flame, The Poet's Pen, Aegis Aurora, The Squire, Inpulsa's Broken Heart, Tabula Rasa, Kaom's Heart, Shavronne's Wrappings, Headhunter, Mageblood, Ashes of the Stars, Ventor's Gamble*, etc.).
- **Vendor Shop:** Buy leveled gear, Uniques, and Mystery Vaults (*Rare, Unique, Divine*) with currencies; sell dropped items individually or via bulk-sell buttons.

---

## 4. Priority Backlog for the Next Coding Agent
The user explicitly deferred two major polish items to keep the core mechanics build clean. **Start here when continuing development:**

1. **Sophisticated 2D Art Sprites (HIGH PRIORITY):**
   - The user explicitly dislikes plain circles/spheres and bland backdrops, and **does not want 8-bit pixel art**.
   - Replace the current vector placeholder rendering in `render()` and `getOrBakeChunk()` with **high-detail painterly/illustrated 2D sprites** (either procedurally baked HD offscreen canvases or external sprite sheets) for:
     - All 4 Hero classes (with directional aim, weapon models, and walk/attack animations).
     - Distinct enemy silhouettes per archetype (`vanguard, archer, cultist, bats, golem, juggernaut, revenant, stalker, weaver`) and unique towering sprites for all 5 Map Bosses.
     - Detailed biome floor textures, cracked stone/lava/ice/marsh walls, torches/braziers with radial lighting, chests, shrines, and Hideout props.
2. **Rich PoE-Style Tooltips (HIGH PRIORITY):**
   - Upgrade `#itemTooltip` from the current lightweight box to full ARPG tooltips:
     - **Equipped Item Comparison** (side-by-side stat deltas with green/red arrows).
     - **Detailed Affix Breakdown**, Unique flavor text, and currency/vendor value display.
     - **Skill & Support Gem Tooltips** showing live calculated DPS, crit chance, mana cost, cooldown/ICD, and active support interactions.
3. **Optional Next-Step Enhancements:**
   - Split `index.html` into a modular Vite/TypeScript project if adding external sprite assets.
   - Add Atlas Passive Tree / Pinnacle Bosses / Item Crafting Bench (using Chaos/Exalted/Divine orbs directly on gear, not just maps).

---

## 5. Codebase Map (`index.html`)
| Section | Contents |
| :--- | :--- |
| **1. Core Data** | `CURRENCIES`, `BIOMES`, `DASH_SKILLS`, `SUPPORT_GEMS`, `SKILLS`, `CLASSES`, `RARE_MODS`, `EQUIP_SLOTS`, `UNIQUES` |
| **2. Passive Tree Data** | `PASSIVE_NODES` procedural generator (145 nodes, 14 keystones) |
| **3. Audio Engine** | `audio` object (Web Audio API + cathedral reverb + PoE2-style `playDrop`) |
| **4. State & Save** | `state`, `runtime`, `createNewSave`, `saveGame`, `loadGame` |
| **5. Items & Stats** | `makeItem`, `getPlayerStats` (aggregates gear, 38 uniques, 145 tree nodes, Headhunter, map mods) |
| **6. Map Generation** | `MAP_MOD_POOL`, `computeMapTotals`, `enterHideout`, `generateEndgameMap`, `getOrBakeChunk` |
| **7. Combat & CoC** | `castSkill`, `triggerCastOnCrit`, `castDash`, `applyDamage`, `killEnemy`, `dropLootAt`, `gainXp` |
| **8. Update Loop** | `rebuildSpatial`, `findEnemiesNear`, `update`, `damagePlayer`, `updateTargetBar` |
| **9. Renderer** | `render`, `renderMinimap`, `renderTabOverlay` |
| **10. Modals** | Class, Map Device, Skills/CoC, Inventory, Vendor Shop |
| **11. Skill Tree UI** | `#treeCanvas` pan, zoom, search, allocate, refund, respec |
| **12. HUD & Boot** | `updateHUD`, `updateBarsHUD`, mouse/keyboard bindings, `gameLoop`, `window.onload` |