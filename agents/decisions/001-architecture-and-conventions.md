# 001 — Architecture & Conventions

## State & Persistence
- `SaveState` and `RuntimeState` are defined in `src/types.ts` and exported from `src/state/store.ts`.
- `state` is an ES module live binding updated only via `setState(...)`; `runtime` holds ephemeral map, entity, and UI state.
- `src/state/save.ts` persists to `localStorage` using keys from `src/data/constants.ts`:
  - `SAVE_KEY` (`'atlas_echoes_v5_complete'`) — validated and upgraded by `migrateSave`; `saveGame()` syncs `runtime.autoCast` into `state.autoCast`.
  - `PREFS_KEY` (`'atlas_echoes_prefs_v1'`) — stores device preferences such as audio, zoom, HUD sizes and `graphics` ([015](015-graphics-settings.md)).

## Stats & Damage Stacking (`src/state/stats.ts`)
- `getPlayerStats()` sums flat and `% increased` stats additively across class base + level, equipped non-bricked gear (incl. implicits, `kalandra_touch`, `mageblood`), passive tree + masteries, keystones, auras (`+10%` effect/lvl; reservation capped at `90%`), unique Headhunter mods, Eternity buffs, shrine/temp buffs, and Pactspirit bonuses.
- `dmgByElem` computes `flat * (1 + (dmgPct + elemPct) / 100)`, then applies multiplicative `more` multipliers: Frenzy (`+4%`/charge), Eternity Reign (`+10%`/stack), Glass Cannon (`1.38x`), Trinity (`1.32x`), and Elemental Overload (`1.35x` elemental).
- Charges: Endurance adds `+4%` Phys/Elem DR (capped at `90%` / `75%`); Power adds `+50%` inc crit/charge (final crit `0–98%`, or `0%` with `rt`); max res caps at `90%`; `ralakesh` counts charges as max, including for per-charge passives. Brutal, Absorption and Affliction Charges (belts) replace the normal bonus and only count generated charges; with `ralakesh` both bonuses apply.
- Armour gives linear physical hit reduction: `15,000` armour reaches the `90%` cap, regardless of hit size or map tier (`armourReduction`). It adds to flat physical DR. Resistances never reduce physical damage.
- `computeSkillDamageBreakdown()` applies elemental conversions and linked support gems.

## UI Event Binding
- **No inline HTML handlers** (`onclick`, `onchange`, `onmouseenter`, `onerror`, etc.) and **no `window.*` globals**.
- `src/ui/delegation.ts` (`initDelegation()`) handles `click` (`data-action`), `change` (`data-change`), `contextmenu` (`data-context`), tooltips (`data-tip` via `mouseover`/`mousemove`/`mouseout`), and capture-phase `error` (`data-img-fallback`, `data-pet-fallback`).
- Canvas, keyboard, and slider listeners are registered in `initInput()`, `initTreeInput()`, and `initAtlasInput()` from `src/main.ts`.

## Visual, Audio & Controls Direction
- Painterly isometric Three.js scene in the Astral Arcane style ([013](013-astral-rendering.md), [014](014-scene-lighting.md)), a Canvas 2D fallback and procedural Web Audio (`src/render/audio.ts`) — **no 8-bit/chiptune style**.
- Mouse-driven controls (with optional `WASD`) and levelable **dash skills** (`DASH_SKILLS` on `Space`) — **no dodge roll**.
