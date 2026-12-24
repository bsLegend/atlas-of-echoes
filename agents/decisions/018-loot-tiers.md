# 018 — Loot tiers

- `Item.lootTier` is a ground-only label for Magic and Rare drops. `1` is T1, the rarest and strongest. `5` is T5. Untiered items have no `lootTier`.
- Compare tiers through `dropTier` in `src/data/lootTiers.ts`, which sorts untiered items last.
- `rollGroundTier` in `src/engine/dropRoll.ts` decides conversion and tier from Item Rarity. Only ground drops call it. Vendor, Ritual and starter items stay untiered.
- Monster loot uses player, map and zone rarity. The monster's own rarity multiplier does not improve the tier.
- `cullAffixTiers` removes affix tiers weaker than the drop tier after the item level gate. If none remain, the best legal tier is used.
- Affix values inside a tier roll normally. Jewel modifiers have one tier, so a tiered jewel raises its value rolls instead.
- `collectDrop` deletes `lootTier`. Never show a tier in tooltips, the backpack, shops or crafting.
- Loot filter keys use `rare:T2:weapon` and `rare:untiered:weapon`. `upgradeKeys` converts the older Quality keys (5 = best) in saves and shared codes.
