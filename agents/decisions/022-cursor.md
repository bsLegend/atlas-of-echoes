# 022 — Cursor

- `src/data/cursors.ts` holds the shapes, presets and limits. `src/ui/cursor.ts` draws and applies them. The menu is `src/ui/modals/cursorModal.ts`.
- The cursor is a native CSS cursor made from an SVG image, so it never lags behind the mouse and stays above everything.
  Halo, trail, ripple and the shake ring are DOM elements in the `#cursorLayer` popover.
- Images stay at or below 128px. A 32px copy follows in the list because Chrome drops larger cursors at the window edge.
- Settings are saved as `cursor` in the browser preferences and checked on load. Changing one switches to Custom.
- To add a shape, draw it on the 64 by 64 grid and leave about 7 units free at the border for outline and glow. Give it a `tip` if it does not click at its center.
- Three loadouts are saved as `cursorLoadouts` in the browser preferences. Each is a full copy of the settings and passes the same checks on load. Null is an empty slot.
- Export writes the current cursor to a JSON file. Import applies such a file and rewrites the active loadout, or only the current cursor if none matches.
- `defaultCursor` names the preset for new players. The Restore defaults button in `index.html` uses the same id.
