# 016 - Deep Echoes (Tier 17)

- `runtime.deepEcho` is set only inside a Deep Echo. Then `updateDeepEcho` replaces the normal league loop, and `interactDeepEcho` handles every world interaction.
- Clearing a Deep Echo never counts as a T16 boss clear and never raises `maxTierUnlocked`. Tier 17 is not a selectable map tier.
- The five first clears are free. Repeats need all five clears and one kill of the Cosmic Being (`unlockRepeats`). Each repeat consumes the socketed Deepecho on entry, also when the run fails.
- Every completed node adds one to `deepEchoes.fragments`. Saves from before fragments receive one per cleared node. The Cosmic Being opens with five fragments or all five clears. Attempts are free until `pinnacleDefeated`, then each costs five fragments on entry. `pinnacleClears` counts kills.
- The Usurpers' Wake freezes its exiles with `inStasis`, like Legion. `Enemy.stasis` (`StasisExileEntry`) holds the breakout countdown, and `releaseExile` is the only way out of the shell. `run.pylonActivated` and `run.stasisExiles` hold the encounter.
- The Cosmic Being is a Deep Echo run with `nodeId: 'pinnacle_boss'`. Its rules live in `leagues/pinnacleBoss.ts`, its state in `runtime.pinnacleBoss`, and both renderers draw it from `render/pinnacleArena.ts`.
- The barriers of phase 2 stop only steps on foot (`crossesBarrier` in `update.ts`). Movement skills must keep crossing them.
- `PINNACLE_UNIQUES` are `bossOnly`: `makeItem` creates them only with `source: 'pinnacle'`. Watcher's Eye keeps its rolls in `Item.auraMods`, which count only while their aura is active.
- Deepechoes live in `state.deepEchoes.inventory`, not in the backpack. Saves restore affixes by id from `DEEP_ECHO_MODS`, so balance changes reach old Deepechoes.
- In the Sanctuary, the Map Device reopens on the view last used. `starOpen` and `selectedNode` in `state.deepEchoes` store it per character. An unseen rift still opens the normal device.
- Loot in The Green Maw and The Mourning Engine is banked with `bankLoot` and erupts at the end. Failing the objective forfeits it.
- Fog above 100% Delirious uses the capped curve in `deliriumMitigation` and `deliriumDamage`. Never extend the linear formula, it reaches immunity.
- Tier 17 baseline: life ×3 and pack size ×2 (`src/data/deepEchoes.ts`), damage ×2.5 (`T17_DAMAGE`). Encounters with fixed monster counts ignore the pack bonus and scale only with the Deepecho.
- `Enemy.hunter` chases the player from any distance through `engine/hunt.ts`. Use it for waves that must arrive, not for resting packs.
- The Unanswered never moves and is `sealed` until all four pillars are gone. Its warnings are crimson or gold, because violet disappears in the fog.
- Tribute per kill is reduced in The Blood Convoy, since a ritual holds up to 1600 monsters plus car swarms.
