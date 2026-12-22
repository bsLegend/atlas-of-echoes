# 013 — Astral rendering pipeline

- The look is Astral Arcane: painterly contrast, warm torchlight, gold inlay and
  glowing runes. Keep strong colour for skills, rarity and danger.
- `src/render/astral/moods.ts` gives every map its own light source, such as desert sun,
  candlelight or an overcast sky. Moonlight belongs to the hideout and cemetery. Add a mood
  with each new landscape. Take light, haze and shadow colours from it instead of fixing
  them in shaders, and keep them near neutral because the ground is already coloured.
- Sculptures live in `scripts/sculpt/` as signed-distance shapes. After changing one, run
  `node scripts/sculpt/bake.mjs <name>` and commit `public/assets/models/<name>.bin`.
  Every file holds several levels of detail. The last one of a character only casts shadows.
- Material emission from .1 to .3 is drawn as glowing cracks. Stay outside that range for
  evenly lit parts.
- `src/render/astral/` draws the scene: `actors.ts` (instanced characters with baked
  poses), `ground.ts`, `world.ts` (borders and props), `fx.ts` (particles, decals, bolts)
  and `pipeline.ts` (bloom, grade, fog). League encounters keep their own models.
- Characters change level of detail by their height on screen, so full zoom-out stays
  cheap. Check new models at zoom .55 as well as close up.
- Create meshes, materials and shaders while the map loads. Anything first seen in a
  fight must also be covered by `_prewarm`, otherwise it compiles mid-fight and stutters.
- Never share one material between meshes that differ in instancing or instance colour.
  Three.js then resolves the shader again for every object.
- Per-frame HUD code must only write class changes that change something. Each write makes
  the Tailwind runtime rescan the page.
- `quality.ts` holds every graphics setting and preset, stored as `graphics` in the saved
  preferences. Add new ones there and as a row in `src/ui/modals/graphicsModal.ts`.
- Target: over 160 FPS on average, without stutters, on a fully modded T16 map at full
  zoom-out. Measure a dense fight before and after renderer changes.
