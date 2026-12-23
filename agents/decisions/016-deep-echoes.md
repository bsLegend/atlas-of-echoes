# 016 - Deep Echoes (Tier 17)

- `runtime.deepEcho` is set only inside a Deep Echo. Then `updateDeepEcho` replaces the normal league loop, and `interactDeepEcho` handles every world interaction.
- Clearing a Deep Echo never counts as a T16 boss clear and never raises `maxTierUnlocked`. Tier 17 is not a selectable map tier.
- The five first clears are free. After that each run consumes the socketed Deepecho on entry, also when the run fails.
- Deepechoes live in `state.deepEchoes.inventory`, not in the backpack. Saves restore affixes by id from `DEEP_ECHO_MODS`, so balance changes reach old Deepechoes.
- Loot in The Green Maw and The Mourning Engine is banked with `bankLoot` and erupts at the end. Failing the objective forfeits it.
- Fog above 100% Delirious uses the capped curve in `deliriumMitigation` and `deliriumDamage`. Never extend the linear formula, it reaches immunity.
- Tuning constants belong in `src/data/deepEchoes.ts`.
