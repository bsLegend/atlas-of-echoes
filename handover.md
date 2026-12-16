# Atlas of Echoes — Developer & Agent Handover

> **Last Updated:** 2026-12-16
> **Repo:** `https://github.com/bsLegend/atlas-of-echoes.git` (`main` @ `28d495b`)
> **Live Site:** `https://bslegend.github.io/atlas-of-echoes/`

---

## 1. Project Overview & Runtime Stack

**Atlas of Echoes** is a zero-build, single-file browser 3D isometric ARPG inspired by *Path of Exile 2* and *Torchlight: Infinite*. Open `index.html` directly in a browser or serve the `atlas-of-echoes/` directory statically—no bundler, compiler, or `node_modules` exist or are needed.

- **Runtime CDN Dependencies** (`index.html` `<head>`):
  - Tailwind CSS (`https://cdn.tailwindcss.com`)
  - Three.js `0.160.0` UMD (`three.min.js`)
  - Google Fonts (`Cinzel` + `Inter`)
- **Dual-Canvas Rendering Architecture**:
  - `#glCanvas` (`z-index: 0`): Three.js `Engine3D` isometric WebGL world, dynamic lights, terrain chunks, stylized hero/enemy rigs, skybeams, leagues, and particles.
  - `#gameCanvas` (`z-index: 1`): Transparent 2D Canvas overlay for world-space floating damage/labels, loot tags, health bars, AoE/beam indicators, and automatic full 2D fallback rendering whenever WebGL (`Engine3D.active === false`) is unavailable or disabled.
- **Persistence**: `localStorage` under `SAVE_KEY = 'atlas_echoes_v5_complete'`, initialized by `createNewSave()` and upgraded safely by `migrateSave()`.

---

## 2. Repository & Asset Layout

All tracked Git files live inside `atlas-of-echoes/`:

| Path | Size / Count | Notes |
| :--- | :--- | :--- |
| `index.html` | 11,822 lines (~707 KB) | Complete HTML, CSS, 2D/3D engines, Web Audio soundstage, UI modals & game logic. |
| `README.md` | ~1.8 KB | Maintained manually by the user alongside the SVG logo; note that some descriptive counts in `README.md` lag behind `index.html`—do not overwrite unless asked. |
| `assets/logo.svg` | ~3.9 KB | Repository banner logo. |
| `assets/items/*.webp` | 10 icons (~70 KB total) | `weapon`, `offhand`, `helm`, `chest`, `gloves`, `boots`, `belt`, `ring`, `ring2`, `amulet`. |
| `assets/pets/*.webp` | 14 portraits (~901 KB total) | Compressed WebP Pactspirit gacha portraits matching `PACTSPIRITS` IDs (`aurelia_unique`, `carmilla_ritual`, `celeste_currency`, `jade_abyss`, `kuroha_gem`, `lumi_prism`, `lyra_fortune`, `mira_breach`, `nyx_breach`, `pip_gold`, `ruby_ritual`, `sera_legion`, `valkyria_legion`, `vespera_abyss`). |

> Note: The parent folder (`Atlas of Echoes/`) also holds an older duplicate `index.html` / `assets/` from before the git repo was cloned into `atlas-of-echoes/`. Always edit inside **`atlas-of-echoes/`**.

---

## 3. Code Map (`atlas-of-echoes/index.html`)

Top-level `<script>` sections (verified line numbers):

| Line | Section | Key Contents |
| :--- | :--- | :--- |
| `768` | `// 1. CORE DATA` | `CURRENCIES`, `ABYSSAL_MODS`, `ABYSS_CHEST_TYPES`, `DESECRATED_MOD_POOL`, `UNIQUE_TIERS`, `AURAS`, `LEAGUE_TREES`, `LEAGUE_QUESTS`, `BIOMES`, `DASH_SKILLS`, `SUPPORT_GEMS`, `SKILLS`, `PACTSPIRITS`, `CLASSES`, `UNIQUES`, `STAT_META` |
| `1386` | `// 2. MASSIVE PASSIVE SKILL TREE` | `PASSIVE_NODES` (`587` nodes, `0..586`), class starts, `chargeClusters`, Keystones, `fmtStats()` |
| `1799` | `// 3. PROCEDURAL SOUNDSTAGE` | `audio` Web Audio synthesizer, master compressor/reverb, voice limiter (`_canPlay` / `_claimVoice`), tier-based drop sounds & silent common drops |
| `2179` | `// 4. STATE & MAP MODIFIERS` | `SAVE_KEY`, `runtime`, `createDefaultLeagueStats()`, `createNewSave()`, `migrateSave()` |
| `2346` | `// 5. ITEMS & STAT AGGREGATOR` | `ITEM_AFFIX_POOL`, `rollAffixForSlot()`, `rebuildItemStats()`, `makeItem()`, `getPlayerStats()` |
| `2760` | `// 6. PROCEDURAL MAP GENERATOR` | `enterHideout()`, `generateEndgameMap()`, mob/rare/boss spawning, Hideout `well_of_souls` & League encounter placement |
| `3209` | `// 7. COMBAT, CoC & COMBOS` | `castSkill()`, `triggerCastOnCrit()`, `gainCharge()`, `applyDamage()`, `killEnemy()`, loot filters (`passesLootFilter`), `recordDropFeed()`, `cloneDroppedItem()`, `dropLootAt()` |
| `4199` | `// 8. SPATIAL HASH & 60FPS LOOP` | `update()`, enemy AI, `ABYSSAL_MODS` ticks, `damagePlayer()`, `updateTargetBar()` |
| `4799` | `// 8.5. 2D SPRITE & TEXTURE BAKING` | `SpriteBank` offscreen procedural prop/terrain/pet baking |
| `5770` | `// 9. 2D RENDERER & TAB OVERLAY` | `renderWorld()`, 2D fallback props/mobs/charge orbs, `renderMinimap()`, `renderTabOverlay()`, `getMinimapLootMarker()` |
| `5826` | `// 9B. THREE.JS 3D ISOMETRIC ENGINE` | `Engine3D` meshes, `_buildHeroRig()`, `_syncHero()` (orbiting `heroPets` + `chargeOrbs`), `rebuildLevel()`, `syncAndRender()` |
| `7868` | `// 10. UI MODALS` | Class select, Map Device, Skills/Supports/Auras/CoC, Inventory & Craft Bench + Well of Souls Desecration (`desecrateItem`, `rerollDesecratedChoices`, `revealDesecratedMod`), Tooltips, Vendor |
| `9144` | `// 11. PASSIVE SKILL TREE CANVAS` | Tree pan/zoom, search, `canAllocatePassiveNode()`, `allocatePassiveNode()`, BFS travel-node refund guard |
| `9348` | `// 11B. LEAGUE MECHANICS & ATLAS TREES` | `getLeagueBonuses()`, `spawnLeagueMob()`, `onLeagueEnemyKilled()`, `dropAbyssChestHoard()`, `openAbyssTrove()`, `enterAbyssalDepths()`, `updateLeagues()`, `renderAtlasModal()`, `recordLeagueQuestProgress()` |
| `10732` | `// 11C. PACTSPIRIT DROP PETS & GACHA` | `getPetBonuses()`, `rollLeagueDropProc()`, 4-stage gacha animation & rare fakeout |
| `11491` | `// 12. HUD, CONTROLS & BOOT` | `updateHUD()`, `updateBarsHUD()`, hotkeys, mouse/wheel/arrow controls, startup boot |

---

## 4. Verified Counts & Core System Invariants (Do Not Regress)

Always preserve these mechanics, formulas, and invariants when modifying the game:

### Content Totals
- **Classes:** `6` (`berserker`, `ranger`, `elementalist`, `assassin`, `paladin`, `necromancer`)
- **Active Skills:** `27` | **Support Gems:** `25` | **Dash Skills:** `5` | **Auras/Heralds:** `10`
- **Currencies:** `18` (including `vaal` Vaal Orb) | **Uniques:** `38` (`T0`–`T3`) | **Pactspirits:** `14`
- **Passive Tree:** `587` nodes (`0..586`), `26` Keystones
- **League Atlas Trees:** `4` leagues (`breach`, `abyss`, `ritual`, `legion`), `15` nodes & `8` quests per league

### Combat, Skills & Auras
- **Cast on Crit (`coc`):** T0 droppable currency (`coc_gem`, 1 copy usable per skill socket); 150ms base ICD; `!isTriggered` recursion guard prevents infinite loops.
- **Simultaneous Casting & Auto-Cast:** Players can hold/cast multiple skills concurrently (`Q/W/E/R/RMB` + `Space` dash). Auto-Cast toggles are restricted to `runtime.mode === 'map'` (never fires in Hideout).
- **Skill / Dash / Aura Scaling:** Uncut Gem upgrade cost scales per skill (`1` up to Lv.20, `10` for Lv.21–50, `100` for Lv.51+). Dash level-ups do **not** inflate dash distance. Auras add `+10%` effect per level after Lv.1 and reserve scaled MP.
- **PoE2 Cross-Skill Combos:** Single hits snapshot pre-existing ailments (`wasChilled`, `wasShocked`, `wasPoisoned`) before applying ailments so one hit cannot simultaneously chill/shock/poison and detonate its own combo.

### Charges Rework
- **Scaling (`getPlayerStats()`):** Endurance `+4% Phys DR & +4% Elem DR` per charge; Frenzy `+4% Atk/Cast Speed & +4% More Dmg` per charge; Power `+50% inc Crit Chance` per charge. `Ralakesh's Impatience` (`ralakesh`) counts as active Max Charges even at `0` stacks.
- **Counters & Duration:** Charges start at `0`, have a `10s` base duration (refreshed when gaining a charge of that type), reset on `enterHideout()`, and visually orbit the hero in both 2D and 3D (`Engine3D.chargeOrbs`).
- **No Free Baseline Generation:** Uninvested heroes earn `0` charges on hit/crit/kill. Charges must come from **Passive Tree nodes**, **Item Affixes**, **Support Gems** (`pcoc` Power on Crit, `fcos` Frenzy on Shatter & Kill, `ecom` Endurance on Hit & Kill), or `Ralakesh's Impatience`.

### Passive Skill Tree (`PASSIVE_NODES`)
- **Stable Node IDs:** Never renumber existing nodes `0..586`; saved `allocatedNodes` store integer IDs.
- **Class Start Isolation:** Allocation of foreign class start nodes (`1, 2, 3, 4, 509, 510`) is rejected in `canAllocatePassiveNode()` / `allocatePassiveNode()` and stripped in `migrateSave()`.
- **Travel Node Refund Guard:** Refunding any node that would disconnect another allocated node from Origin (`0`) is blocked via connectivity check.
- **Charge Cluster Cap:** Keep **exactly 2** `+1 Max Charge` nodes per charge type (`6` total on tree); the 3rd cluster notable for each type grants Charge Generation (`frenzyOnShatter`, `powerOnCrit`, `endOnHit`/`endOnKill`).

### Loot, XP, Uniques & Item Mechanics
- **Character XP:** Monster kills grant `baseXp * 3.0 * xpScale * (1 + pb.xpBonus + ...)` (`gainXp` in `killEnemy()`).
- **Unique Rarity:** `UNIQUE_TIERS[0].weight = 0.75` (T0 chase uniques).
- **Loot Tiers & Filters:** `T1`–`T5` Smart Tiered Loot, `6` loot filters (`all` → `magic+` → `rare+` → `strict` → `very_strict` → `uber_strict`). Common non-unique gear drops are silent (`SILENT_CURRENCIES` only silences `'gold'`, `'transmute'`, `'alchemy'`).
- **2×/3× Item Mirroring:** League Pet drop multipliers (`dropMult`) duplicate dropped items as exact twins/triplets with distinct `uid`s via pure-JS recursive cloning (`cloneDroppedItem()`). Never use `JSON.parse(JSON.stringify(...))` inside hot paths/item cloning because cross-realm tests (Node `vm`) can fail `assert.deepStrictEqual` prototypes.
- **Vaal Orb Corruption:** Irreversibly sets `corrupted = true` (blocks all further crafting including Bones/Omen/Well of Souls) and rolls one of 3 outcomes (`1/3` Vaal Implicit via `VAAL_IMPLICIT_POOL`, `1/3` `bricked = true` making the item unusable/unequippable, `1/3` no extra change). Uses explicit confirmation in the Craft Bench (`requestVaalConfirm` / `confirmVaalCraft`).
- **Mageblood & Headhunter:**
  - `Mageblood`: 14 PoE2 Legacies with duplicate scaling, `+MaxRes`, Divine orb reroll sink, Sulphur ground & flask scaling.
  - `Headhunter`: steals unique rare monster mods only (no duplicate stacking of the same mod ID; repeats refresh the 20s timer).
  - All temporary buffs (`hhBuffs`, `charges`, `eoTimer`, `windBurstT`, `soulHarvStacks`, `trinityTimer`, etc.) clear on `enterHideout()`.

### League Mechanics & Pactspirits
- **Breach:** Hard-capped at 15s (`elapsed >= 15`), continuous radius growth, dense waves, Clasped Hands, Breachlord Echo boss.
- **PoE 2 Abyss Rework & Well of Souls:**
  - Map generation tags nearby pack mobs as `abyssInfluenced` with `abyssFeedId`. Slaying them fires emerald soul beams into the pit (`soulsFed`, `empoweredLevel` `0..4`), scaling waves and chest rolls.
  - Abyss Rares/Bosses roll `ABYSSAL_MODS` (`abyss_soul_eater`, `lightless_nova`, `stygian_barrage`, `lichborn`) and drop `abyss_bone` (*Preserved Bone*) / `ancient_bone`.
  - Specialized Chests (`ABYSS_CHEST_TYPES`: `trove`, `coffer`, `armoury`, `cache`) via `dropAbyssChestHoard()` award 9+ buffed rolls, 4–7×`dropMult` Eyes, Bones, optional `abyss_omen` (*Omen of Abyssal Echoes*), and guaranteed T3+ Smart Rares mirrored `dropMult` times.
  - **Abyssal Depths:** Chambers contain specialized `abyss_chest` props, buffed Ulaman Lich hoard, and **single-attempt lockout** (`depthsPortal.locked = true` if the player dies inside Depths).
  - **Well of Souls (`well_of_souls`):** Interactive prop in Sanctuary Hideout opening Craft Bench Desecration: spend Preserved/Ancient Bone (`desecrateItem()`) to replace 1 random existing modifier on a Rare item with an unrevealed Abyss slot, optionally reroll 3 hidden choices with `abyss_omen` (`rerollDesecratedChoices()`), and commit 1 (`revealDesecratedMod()`) displayed in emerald (`[Desecrated]`).
- **Ritual:** Large `r = 460` arena, 3 waves, Tribute store with multi-deferral persistence (`deferredRituals`).
- **Legion:** Enlarged `r = 720` arena, dense Karui/Templar stasis packs + War Hoards + Generals, early full-breakout transition when all stasis entities break out before the timer expires.
- **League Trees & Quests:** 15 symmetric nodes per league in `LEAGUE_TREES`; 8 quests per league in `LEAGUE_QUESTS` awarding `2×1 + 6×2 = 14` points (`+ 1` starter = `15` total, exact match to tree size).
- **Pactspirits & Gacha:** 3 League + 3 Standard loadout slots. Standard & base/Epic League passives are always active without popup; only Legendary League pets roll per-activation 2×/3× procs (`C0` 10% 2×, `C3` 20% 50/50, `C6` 30% 3×). Gacha costs `5` Divine / `500` Exalt (10-pull) and `50` Exalt (single), computes Legendary pity per pull (multi-Legendary 10-pulls possible), and includes a 4-stage reveal + rare fakeout.

### Camera, Minimap, Defense & Audio
- **Controls:** Mouse wheel zooms `[0.55..1.85]`; `Tab` map overlay is centered and non-rotating with Arrow-key panning; Minimap/Tab draw stars only for top-tier drops (`divine`, `T0–T1` uniques, `coc_gem`, `jeweller_perfect`, `ancient_bone`, `T5` Rares) and colored circles for others.
- **Defense & Vignette:** Armor, Evasion, capped 75% elemental resistances, `_volleySeq` anti-shotgun projectile dedup, `recentHitTimer` burst grace, and low-life red border vignette.
- **Audio Engine:** Master compressor + limiter + `_canPlay` / `_claimVoice` voice budget throttling prevent clipping/distortion under heavy AoE/CoC loads.

---

## 5. Testing & Verification

### Quick Headless Verification (No Repo Test File Currently Committed)
There is no `package.json` test runner committed in `atlas-of-echoes/` yet, so validate syntax and logic using Node's built-in `vm` module against the inline `<script>` inside `index.html`:

```powershell
# PowerShell quick syntax check on the inline <script>
node -e "const fs=require('fs'),vm=require('vm');const h=fs.readFileSync('index.html','utf8');const s=h.indexOf('<script>')+8;new vm.Script(h.slice(s,h.indexOf('</script>',s)));console.log('Syntax OK');"
```

If you have access to the original session verification suite (`41` end-to-end headless assertions covering saves, uniques, audio, combat, leagues, crafting, Charges, Abyss rework, and Well of Souls), run it from PowerShell:

```powershell
node "C:\Users\algem\.gemini\antigravity-cli\brain\412fa71c-bcce-4bb1-91ec-eefc63c8ddd2\scratch\verify.js" "C:\Users\algem\Desktop\programmin\Atlas of Echoes\atlas-of-echoes\index.html"
```

*(Optionally consider moving or adding a clean smoke test script if the user asks for an in-repo test suite; otherwise keep the repo lean with only tracked game files.)*

### Known Testing Pitfalls
1. **`vm` Cross-Realm `deepStrictEqual`:** When testing `index.html` inside Node's `vm.createContext`, objects created with host `JSON.parse` vs sandbox `{}` have different `Object.prototype`s. Keep `cloneDroppedItem()` in pure sandbox JS (no `JSON.parse(JSON.stringify)`).
2. **RNG Corridor Flake (~5%):** In procedural dungeon generation, Breach rapid-spawn tests can occasionally draw an ultra-tight corridor room with few nearby walkable tiles. If a Breach spawn count assertion fails once, re-run before assuming a regression.
3. **Reciprocal Tree Links:** Both `PASSIVE_NODES` and `LEAGUE_TREES` expect symmetric `links` arrays (`a -> b` and `b -> a`). `renderAtlasModal()` skips edges where `lid < n.id`, so asymmetric links will visually vanish or fail to allocate.
4. **PowerShell 5.1:** On Windows, commands run under Windows PowerShell 5.1 (`;` instead of `&&` for chaining, no POSIX `grep`/`head`).
5. **Local Browser Testing:** Because `assets/` loads via relative paths and CDN scripts are external, serve via any static HTTP server (`npx serve .` or `python -m http.server`) or test on GitHub Pages, though opening `index.html` directly also works for most browsers.

---

## 6. Development & Git Collaboration Workflow

1. **Always check `origin/main` first:** The user sometimes pushes direct edits to `README.md` or `assets/logo.svg` on GitHub (`git fetch origin` before merging/pushing `main`).
2. **Branch-first development:** Create a descriptive feature branch (`git checkout -b feat/...`), make edits inside `atlas-of-echoes/index.html`, run syntax + logic checks cleanly twice, push the branch, then merge `--no-ff` into `main` and push `main`.
3. **2D / 3D Parity:** Any time you add a new world prop, monster modifier visual, pet effect, or skill VFX, update **both** `Engine3D` (Three.js) **and** `renderWorld()` + `SpriteBank` (2D fallback canvas), plus interactive click/`[F]` handlers if interactable.
4. **Save Compatibility:** Whenever adding fields to `state` (currencies, trees, stats, items), update **both** `createNewSave()` and `migrateSave()` so older `localStorage` saves upgrade without errors.
