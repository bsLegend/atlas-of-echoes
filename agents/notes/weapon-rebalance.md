## Status
- Ready for review

## Files Touched
- Weapon and unique data, item state, player stats, combat, crafting, tooltips and gear tests.

## Exposed Hooks/Types
- WeaponBaseDef in src/types.ts defines id, name, weaponType, minILvl, physMin, physMax, baseCrit, baseAps and optional implicit ranges.
- Item.baseId and Item.baseName identify the rolled base. Item.physMin and Item.physMax store the rebuilt local range. Item.baseCrit and Item.baseAps store percent crit and attacks per second.

## Remaining Work
- Remove this handoff note before merging.
