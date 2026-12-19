# 003 — World model design principles

- Match the reference silhouette, proportions, palette, materials and identifying details.
  Check the isometric view first, then the front, sides, back and top where supplied.
  Keep the design legible from the actual game camera, including the lid or crown.
- Build dimensional Three.js models. Avoid low-poly stand-ins and flat cutouts in 3D.
  Use smooth normals, sculpted curves, beveled edges, inset panels and layered relief.
  Reserve sharp facets for intentional cuts such as gemstones.
- Give each variant its own recognizable shape or emblem. Keep rarity and encounter
  state readable without replacing the type's palette.
- Use scene lighting, contact shadows and material contrast to separate painted stone,
  metal and glass. Keep emission and particles localized to the source of the effect.
- Ground props at the interaction point. Anchor moving parts to real pivots and
  make active, locked and spent states clear. Keep prompts above the silhouette.
- Reuse the batching and detailing helpers in `src/render/leagueGeometry.ts` and
  `src/render/leagueHardware.ts`. Share geometry and materials across instances,
  keeping animation state local. Avoid rebuilding meshes or textures each frame.
- Match Canvas fallback art and both map badges to the world design. Verify at gameplay
  zoom and close up, including state changes and multiple copies of the same model.
