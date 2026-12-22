# 014 — Scene lighting and colour

- Every place has its own light source in `src/render/astral/moods.ts`, such as desert sun,
  candlelight or an overcast sky. Moonlight belongs to the hideout and cemetery, not to
  maps in general. Add a mood with each new landscape. `tests/mapMoods.test.mjs` checks it.
- `_setMood` in `engine3d.ts` passes the mood to the key light, sky fill, reflections, rim
  light, haze and shadow tint. `world.ts` uses it for shafts, ground glow and sea. Take
  colours from the mood instead of fixing a tint in a shader.
- Keep `key` and `sky` near neutral. The ground is already coloured, and strong light on
  top turns the map into one colour that hides monsters and danger effects.
- Torches, skills, projectiles and blasts light the scene through `fx.light`. It draws them
  into one small top-down texture, so their number does not change the shading cost.
- Do not add Three.js lights. Changing their number rebuilds every shader and stutters.
  The only ones are the key light, the sky fill and the hero's lamp.
- Only the key light casts shadows. Its shadow map moves in whole texel steps so edges stay
  still while walking.
- Judge a mood in a screenshot with walls, monsters and a torch in view, and compare it with
  the other maps.
