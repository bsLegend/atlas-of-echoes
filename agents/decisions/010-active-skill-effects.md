# 010 — Active gem curves and combat effects

- Keep level ranges in `src/data/skillLevels.ts`. `SkillDef.manaCost` and `attackDmgPct` describe endpoints. `addedDmgEff` remains the evaluated multiplier used by combat and previews.
- `baseDmgMin`, `baseDmgMax` and `baseDotDps` use `LevelRange`. `damageTypes` and `conversion` expose the source and destination of each `DamageConversion` for gear levels.
- `attackSpeedMult`, `castTimeSec`, `cooldownSec`, `baseCritChance`, `projSpeedMps` and `stages` describe timing, critical chance, projectile speed and stage limits. `reqLvlStart` and `lifeCostPct` are optional. Forbidden Rite uses mana and deals separate chaos damage to the caster.
- Keep delayed impacts, channels, remnants and ground areas in `runtime.effects` so they use the same simulation clock and zone lifetime as other combat effects.
- `BrandInstance.skillId` includes `wintertide_brand`. Its `winterStages`, `winterDps` and `winterRadius` belong to one brand. `TotemInstance.tectonicCount` tracks that totem's slam cycle.
- Active Barrage and Barrage Support share the ID `barrage`. Resolve gems by kind and ID together. No new save fields are needed.
