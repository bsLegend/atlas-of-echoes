# 018 — Loot tiers

- `Item.lootTier` is a ground-only label for Magic and Rare drops. `5` is T5, the rarest and strongest. `1` is T1. Untiered items have no `lootTier`.
- Affix tiers run the other way: affix T1 is the strongest.
- Compare drop tiers through `dropTier` in `src/data/lootTiers.ts`. Untiered is `0`.
- `affixTierLimit` sets the weakest affix each modifier may roll. The first two are strongest, and each following pair may be one tier weaker:
  - T5: T1 T1, T2 T2, T3 T3 or better. T4: T2 T2, T3 T3, T4 T4. T3: T3 T3, T4 T4. T2: T4 T4. T1: one T4.
- `capLootTier` lowers the label when the item level cannot roll the promised affix tier. T5 needs item level 78, T4 60, T3 40 and T2 20.
- `rollGroundTier` in `src/engine/dropRoll.ts` decides conversion and tier from Item Rarity. Only ground drops call it. Vendor, Ritual and starter items stay untiered.
- Monster loot uses player, map and zone rarity. The monster's own rarity multiplier does not improve the tier.
- Affix values inside a tier roll normally. Jewel modifiers have one tier, so a tiered jewel raises its value rolls instead.
- `collectDrop` deletes `lootTier`. Never show a tier in tooltips, the backpack, shops or crafting.
- Loot filter keys use `rare:tier5:weapon` and `rare:untiered:weapon`. `upgradeKeys` converts both older key formats in saves and shared codes.
