# 013 — Astral rendering pipeline

- The look is Astral Arcane: painterly contrast, warm torchlight, gold inlay and
  glowing runes. Keep strong colour for skills, rarity and danger.
- Light and colour follow [014](014-scene-lighting.md), player options
  [015](015-graphics-settings.md).
- Sculptures live in `scripts/sculpt/` as signed-distance shapes. After changing one, run
  `node scripts/sculpt/bake.mjs <name>` and commit `public/assets/models/<name>.bin`.
  Every file holds several levels of detail. The last one of a character only casts shadows.
  List a new sculpture in `sculptures.ts` so it loads. Never edit a `.bin` by hand.
- Material emission from .1 to .3 is drawn as glowing cracks. Stay outside that range for
  evenly lit parts.
- `src/render/astral/` draws the scene: `actors.ts` (instanced characters with baked
  poses), `ground.ts`, `world.ts` (borders and props), `fx.ts` (particles, decals, bolts)
  and `pipeline.ts` (bloom, grade, fog). League encounters keep their own models.
- Ground textures are computed on the GPU in `ground.ts` when first needed. There are no
  texture files to edit.
- Surfaces patch the built-in Three.js r160 shaders by replacing `#include` lines. A
  replacement that no longer matches is skipped without an error, so check every surface
  before changing the version in `index.html`.
- Effects in `fx.ts` write numbers into fixed buffers that the shader animates. Never
  create a mesh or material per effect, monster or projectile.
- Characters change level of detail by their height on screen, so full zoom-out stays
  cheap. Check new models at zoom .55 as well as close up.
- Create meshes, materials and shaders while the map loads. Anything first seen in a
  fight must also be covered by `_prewarm`, otherwise it compiles mid-fight and stutters.
- Never share one material between meshes that differ in instancing or instance colour.
  Three.js then resolves the shader again for every object.
- Per-frame HUD code must only write class changes that change something. Each write makes
  the Tailwind runtime rescan the page.
- Target: over 160 FPS on average, without stutters, on a fully modded T16 map at full
  zoom-out. Measure a dense fight before and after renderer changes.
- A chosen ascendancy uses its own model, `asc_<id>`, loaded on demand. The class model stands in
  until it arrives, and always in the Canvas fallback. Shared armor and gear shapes are in `scripts/sculpt/gear.mjs`.
- An actor mixes three poses: idle, run and one action. On the move the action only takes the bones
  above the hips, so the legs keep walking. Name leg bones so that `lowerBody` in `actors.ts` finds them.
- `castSkill` writes `player.action` with the real time between two uses, and `attackCycle.ts` stretches
  one swing over it. Hits land when a skill is used, so clips are raised at .36 and land at .55.
- Heroes have separate attack, spell and slam clips per fighting style in `poses.ts`. A new hero
  model needs a style there.
