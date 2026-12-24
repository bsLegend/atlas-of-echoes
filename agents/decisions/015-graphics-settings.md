# 015 — Graphics settings

- `src/render/astral/quality.ts` holds every setting, limit and preset. They are saved as
  `graphics` in the browser preferences, not in the character save.
- Add a setting there and as a row in `src/ui/modals/graphicsModal.ts`. Values are checked
  on load, so older preferences keep working and new settings start at their default.
- Detail settings (`Tier`) trade looks for speed and belong to a preset. Changing one
  switches to Custom. Look settings (`looks`) are personal taste and survive a preset change.
- Look settings multiply the intended look, with 1 as the default. The blue light filter is
  a strength that starts at 0.
- `homeCam` blends the camera of the hideout between a low view over the sea (0) and the angle of
  the maps (1). The default is 0. The hideout also keeps a zoom of its own (`cam.homeZoom`, saved as
  `homeZoom`), which starts pulled back. Maps always use their own angle and zoom.
- `courtCam` is the same blend for the Court of Destiny. It is independent of `homeCam` and starts at 1.
- `attacks` fades the player's own attacks in both renderers. Tag every visual a player attack
  adds to `runtime.effects` or `runtime.particles` with `mine: true`. Leave enemy and
  encounter visuals untagged so danger always stays fully visible.
- Auto starts on High and only steps down, and only when the graphics card is the
  bottleneck. Lower detail cannot fix a slow simulation. It does not step back up by itself,
  which avoids switching back and forth.
- Changes apply at once. The panel sits at the side without a dimmed backdrop so the scene
  stays visible. Sliders save when released.
- The blue light filter (`src/ui/blueLight.ts`) tints the whole page and also works without
  WebGL. It is a popover because modal dialogs are drawn above any `z-index`, and it moves
  back to the top when a dialog opens.
