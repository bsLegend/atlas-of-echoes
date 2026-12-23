# 016 - Deep Echoes (Tier 17)

- `runtime.deepEcho` is set only inside a Deep Echo. Then `updateDeepEcho` replaces the normal league loop, and `interactDeepEcho` handles every world interaction.
- Clearing a Deep Echo never counts as a T16 boss clear and never raises `maxTierUnlocked`. Tier 17 is not a selectable map tier.
- The five first clears are free. After that each run consumes the socketed Deepecho on entry, also when the run fails.
- Deepechoes live in `state.deepEchoes.inventory`, not in the backpack. Saves restore affixes by id from `DEEP_ECHO_MODS`, so balance changes reach old Deepechoes.
- In the Sanctuary, the Map Device reopens on the view last used. `starOpen` and `selectedNode` in `state.deepEchoes` store it per character. An unseen rift still opens the normal device.
- Loot in The Green Maw and The Mourning Engine is banked with `bankLoot` and erupts at the end. Failing the objective forfeits it.
- Fog above 100% Delirious uses the capped curve in `deliriumMitigation` and `deliriumDamage`. Never extend the linear formula, it reaches immunity.
- Tier 17 baseline: life ×3 and pack size ×2 (`src/data/deepEchoes.ts`), damage ×2.5 (`T17_DAMAGE`). Encounters with fixed monster counts ignore the pack bonus and scale only with the Deepecho.
- `Enemy.hunter` chases the player from any distance through `engine/hunt.ts`. Use it for waves that must arrive, not for resting packs.
- The Unanswered never moves and is `sealed` until all four pillars are gone. Its warnings are crimson or gold, because violet disappears in the fog.
- Tribute per kill is reduced in The Blood Convoy, since a ritual holds up to 1600 monsters plus car swarms.
