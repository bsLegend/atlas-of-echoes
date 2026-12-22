# 004 — Mob and class model design principles

- Apply [world model design principles](003-world-models.md) to every playable class
  and enemy, including ordinary mobs, elites, unique enemies and bosses.
- Match supplied references in silhouette, proportions, anatomy, equipment, palette
  and signature details. Compare the isometric view first, then every supplied angle.
  Pay particular attention to the head, shoulders, back and weapons visible from above.
- Sculpt full Three.js models with smooth contours, natural joints and layered detail.
  Avoid low-poly stand-ins, exposed primitive shapes and flat character cutouts.
  Give armor thickness, cloth weight and folds, and weapons shaped grips and edges.
- Make each class recognizable in silhouette through posture, armor profile, weapon
  shape and stance. Keep the player easy to locate in a crowded pack from any facing.
- Give each mob family distinctive anatomy, proportions and movement. Communicate
  combat roles through visible features such as reach, claws, shields or casting poses.
  Give bosses individual silhouettes and signature attack poses beyond size and tint.
- Use the game's dark painterly palette and scene lighting to distinguish skin, fur,
  bone, cloth, leather and metal. Keep emissive accents localized. Preserve readable
  rarity, hit and status effects without obscuring anatomy or ground hazards.
- Place pivots at anatomical joints. Attach gear to the correct hand or body part.
  Check foot contact, grip, weight transfer and balance through each movement cycle.
  Give hovering, crawling and multi-legged creatures movement suited to their bodies.
- Make idle, movement, attack, cast, hit and death poses distinct where supported.
  Align windup, impact and recovery with existing combat timing. Keep attack direction,
  projectile origins and danger areas consistent with the simulation.
- Preserve collision sizes, targeting, movement speed and combat mechanics. Keep the
  model rooted at the gameplay position and health bars clear of the silhouette.
- Follow the rig lifecycle in `src/render/engine3d.ts` (`_buildHeroRig`, `_syncHero`,
  `enemyPool`). Share geometry and materials where possible. Keep poses, flashes and
  status effects independent per actor. Avoid per-frame mesh and texture creation.
- Match Canvas fallback silhouettes and colors in `src/render/sprites.ts`. Check both
  renderers at gameplay zoom and close up, from multiple directions and in motion.
  Test class changes, mixed packs, repeated enemies and boss encounters. Compare
  frame times in a dense fight before and after the rework.
