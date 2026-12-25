# 007 — Brand lifetimes and totem ownership

- Only `SaveState.brandTriggers` persists. Each entry stores the ordered linked spell IDs, including repetitions. Migration filters invalid IDs.
- The `Brand` and `Totem` values of `SkillTag` describe skills. Use `getEffectiveSkillTags` with the current supports for transformed skills.
- Clear `RuntimeState.brands`, `RuntimeState.brandMeteors` and `RuntimeState.totems` on death, zone changes and character reset. Each list preserves creation order.
- `BrandInstance` stores its anchor, current host, placement supports, level, damage scale, optional totem owner, activation timer, sequence index and Recall bonus. Its attached and detached clocks run independently.
- `Enemy.penanceEnergy` is shared by all Penance Brands on one host. Detaching clears the charge. When a host dies, each Dissipation brand on it stores half in `BrandInstance.keptEnergy` and gives it to the next host, unless that host has more.
- `BrandInstance.winterStages` keeps half its value when the host dies. Expiry removes both kept values with the brand. Recall clears `keptEnergy`.
- `PendingBrandMeteor` retains impact coordinates, delay, radius, skill damage and hit ownership while the target moves. Recall clears the branded-target bonus. `groundDps` is fixed at launch from the meteor's base damage, so hit and DoT modifiers apply once. The branded-target bonus does not affect the ground.
- Only the strongest burning ground and the strongest Wintertide area damage affect an enemy.
- `SkillDef.impactDelay`, `groundDuration`, `groundDmgPct` and `areaDotPct` hold the meteor delay, burning ground and Wintertide area values.
- `TotemInstance` holds placement, shape, aim, life, shield, resistances, ailments, duration, rise and attack timers, hit flash, range and gem links. Offensive stats are evaluated at firing time.
- `Projectile.fromTotemId` identifies the caster. `Projectile.proxyHit` carries that ID and Arcanist Brand hit modifiers through delayed and secondary impacts. An expired totem still owns its hits.
- Damage over time grants player kill credit. Direct totem kills skip player combat buffs while retaining progression and loot.
- `RuntimeState.player.bvProxyHit` preserves the Arcanist Brand source and target bonus for Blade Vortex pulses. A new cast replaces it and clearing the blades resets it.
