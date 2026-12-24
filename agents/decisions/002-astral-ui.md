# 002 — Astral UI conventions

## Panel layout
- Use `src/styles/astral.css` for the shared theme. It loads after `src/styles/main.css`. Keep feature-specific rules scoped to the feature.
- Put menus inside `#modalBackdrop` and register them with `src/ui/modals/modalManager.ts`. Start with this structure.

```html
<div id="modal-example" class="modal-box hidden arpg-panel max-w-4xl w-full p-5" role="dialog" aria-labelledby="exampleTitle">
  <div class="flex items-center justify-between mb-3">
    <h2 id="exampleTitle" class="font-arpg text-xl font-bold">Example</h2>
    <button data-action="close-modal" class="arpg-btn px-3 py-1 text-xs">Close [Esc]</button>
  </div>
  <div id="exampleBody"></div>
</div>
```

- Set a static width with `w-full` and a maximum such as `max-w-4xl` (896px). The default height is 760px, capped at 90dvh. Override with a rule such as `#modal-example { --panel-height: 610px; }`.
- Give drawers, pickers and persistent HUD panels explicit widths and heights capped to available space. Keep the outer size stable when switching tabs, adding items or changing filters.
- Scroll overflowing content inside the frame. For independently scrolling lists use a fixed-height flex column and `flex-1 min-h-0 overflow-y-auto` on the list. Keep the header and actions reachable.
- Use `.hidden` for visibility and delegated `data-action`, `data-change` and `data-tip` attributes per decision 001.

## Visual language
- Use `.arpg-panel` for menus and `.tl-panel` for compact HUD surfaces. Modal borders use `frame.svg` with fixed 25px corners. Reserve `astrolabe.svg` for focal points like the map device.
- Reuse `--midnight` (#040714), `--glass` (slate blue), `--gold` (#d4b87a) and `--line` for foundations, headings and rules. Use `--cyan` (#38bdf8) for available actions and `--crimson` (#e11d48) for life or danger.
- Use Cinzel via `.font-arpg` for titles and Inter for body text. Pair color with labels or icons. Preserve rarity colors, active states, keyboard hints and disabled states.
- Use `.arpg-btn`, `.tl-tab`, `.tl-tab-active`, `.poe-card` and `.poe-hdr` for shared controls and tooltips. Use `src/ui/modals/constellation.ts` for tree stars.
- For currency art, pair `.currency-icon` with the matching sprite class such as `.coin-chaos`. Keep the amount and a readable name or accessible label.
- Keep equipment and currency separate. One backpack cell holds one item. Both ring slots accept any ring. Keep a click alternative for dragging.

## Combat HUD
- Stack target and league information in `#encounterHud`, rewards in `#rewardNotices` and interactions in `#combatNotices`. Reserve `--dock-clearance` above the combat bar. Check simultaneous events at minimum and maximum size.
- `setDockScale` in `src/state/save.ts` stores the preferred percentage as `dockScale` in browser preferences and fits the displayed bar to the viewport.
- Add effects through `buildHudBuffs` in `src/ui/hud.ts`. Supply a short icon, a full label and structured stack or duration values for the compact view.

## Verification
- Check empty, populated and overflowing states at desktop and smaller viewport sizes. Compare outer dimensions and check scrolling, focus, tooltips, close controls and shortcuts.
- Run the TypeScript and build checks from `AGENTS.md`.
- Map progress (monsters, boss, leagues) belongs in the strip under the zone header (`ui/mapTracker.ts`). New leagues need an entry there.
