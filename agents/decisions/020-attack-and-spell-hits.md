# 020 — Monster attacks and spells

- Every monster hit is an attack or a spell. `damagePlayer` and `damageTotem` read `spell`. A missing value means attack.
- `blockChance` stops only attacks and comes from `gear.block` (shields, staves, passives). `spellBlockChance` stops only spells and comes from `gear.spellBlock`, which shields roll as a prefix. Both share `maxBlock`.
- `fireEnemyProjectile` defaults to a spell for the `caster` archetype and an attack for the others. Pass `spell` to override. Code that pushes to `runtime.enemyProjs` directly must set `spell` itself.
- All of these projectiles keep `projectile:true`. Text about Projectile Attacks also needs `!info.spell`.
- Telegraphs are spells unless `spell:false`. Ground Cleave, Boss Slam and the circles of weapon exiles are attacks.
- `attackingExiles` lists the Rogue Exiles that fight with weapons.
