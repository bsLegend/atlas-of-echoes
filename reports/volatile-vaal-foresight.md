# Hinekora’s Lock and Volatile Vaal Orbs

Audited commit `466d75a` on 2026-12-20. This report covers the crafting code and simulated inventory actions. The original item and save were unavailable.

## Can the same two rolls appear three times?

Yes. Three different Lock seeds produced the same successful Windripper result. I found no evidence that a fresh Lock reuses the previous preview.

| Lock seed | Increased item quantity | Increased item rarity |
| --- | ---: | ---: |
| 18160 | 16% | 29% |
| 18161 | 16% | 29% |
| 18162 | 16% | 29% |

To reproduce, create Windripper with `makeItem(null, 'unique', 85, 0, {uniqueId:'windripper'})`. For each seed, set the uncorrupted item's `foreseeing` to `{seed, previews:{}}` and call `getHinekoraPreview(item, 'volatile_vaal')`. Inspect `outcomeItem.stats.iiq` and `iir`. These seeds were found by searching for a repeat. They demonstrate possibility and do not estimate the odds of a player's streak.

## What the Lock guarantees

- One Lock stores one result per currency. Switching previews or reopening the bench preserves it. Even clearing the cache regenerates the same result from the seed and orb name on an unchanged item.
- Applying a Divine consumes the foresight. A new Lock draws a fresh seed. Applying a Volatile Vaal either destroys the item or corrupts it, blocking another application to that copy.
- The destruction check is 50%. On survival, each numeric entry in `stats` rolls within its range when present, then gets a multiplier from 0.78 to 1.22 in 0.01 steps and rounds to an integer. Different draws can therefore yield identical values.

See [crafting.ts](../src/ui/modals/crafting.ts) in `applyOrbMutation`, `getHinekoraPreview` and `craftItem`.

## Two issues worth addressing

1. **Missing destruction warning on hover.** With a destructive preview, the bench summary warned of destruction. `showHinekoraPreviewTooltip` rendered the unchanged clone as the foreseen item and omitted the warning. Check the bench summary before applying. The tooltip should replace the outcome card with an explicit destruction warning.
2. **Some modifiers never reroll.** The [currency description](../src/data/currencies.ts) promises every mod. [Unique weapon hydration](../src/state/items.ts) stores local weapon modifiers in `mods` and reconstructs them from fixed definitions. Volatile Vaal skips those and implicits, with or without a Lock. Paradoxica and The Saviour have empty `stats`, so surviving gives no numerical upgrade. Clarify the description or extend the roll and persistence logic if these modifiers should vary.

## Verification

- Tested seeds 1 through 100 on 101 eligible Unique definitions. All 10,100 previews agreed on destruction after JSON serialization and cache clearing. For all 5,252 successes, numeric stats matched after regeneration and snapshot application with normalization. Applied Mageblood and Eternity special rolls also matched their previews.
- Windripper seeds 1 through 10,000 produced 5,000 successes with 353 distinct quantity and rarity pairs. Repeated reads under each Lock returned the cached preview.
- Ran 50 inventory trials with simulated UI elements through Lock, Divine, fresh Lock and Volatile Vaal. All 27 survivors matched the preview and blocked a second application. All 23 predicted destructions removed the item. The trials consumed 100 Locks, 50 Divines and 50 Volatile Vaals.
- All three existing foresight tests passed. TypeScript and the production build passed with a Vite chunk size warning.
