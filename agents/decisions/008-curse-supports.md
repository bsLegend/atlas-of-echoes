# 008 - Curse support ownership

- Store support gem levels and links in the existing equipped gem records. No new save fields are needed.
- The Awakened and Exceptional values of `SkillTag` label drop-only gems. `SupportDef.curseMultiplier` modifies curse effect, `curseReservation` converts a Hex to an aura and `noElements` blocks elemental damage.
- Resolve curse auras in hotbar order after ordinary auras. Keep the 90% mana reservation cap and pause unaffordable conversions.
- `ActiveCurse.links` retains the source supports. `hexBloomRadius`, `impendingDoom` and `preventCrit` control spreading, end effects and critical strike suppression. `ground` references the exact zone instance.
- `ActiveCurse.auraRadius`, `linger` and `eldritchTimer` track range, exit grace and uninterrupted time inside Eldritch Blasphemy.
- `Enemy.hextouchReady` stores per-Hex deadlines. `malignantMadness` and each entry in `withered` count down independently in seconds.
- `RuntimeState.cursedGrounds` holds one `CursedGroundZone` per curseId with level, links, x, y, radius, duration, maxDuration and an optional toadTimer.
- `RuntimeState.doomBlastCharges` and `doomRecharge` are shared across Hexes. `markCooldown` is global and `cursePulse` schedules aura scans. Reset these and the zones on character changes, death and zone transitions.
- Keep Doom Blast and Bursting Toad in `CURSE_BLASTS` outside the active gem shop. Resolve their damage with the ordinary spell and hit pipeline.
