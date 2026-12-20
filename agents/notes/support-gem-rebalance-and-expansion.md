## Status
Ready for review on feat/support-gem-rebalance-and-expansion.

## Files Touched
- src/data/skills.ts, src/data/supports.ts, src/types.ts and the engine, state, renderer, UI and tests for support gems.

## Exposed Hooks/Types
- RitualOffer uses kind, gemId, defId, cost, deferCount and isDeferred for gem rewards in SaveState.deferredRituals and RuntimeState.ritual.offerings.
- SupportDef adds firePen, coldPen, lightPen, elemPen, manaLeechPct, esLeechPct, lifeOnHitBase, lifeOnHitPerLvl and devourOnKill.
- Conditional damage uses fullLifeMoreDmg, moreDmgVsBleeding, cannotInflictBleed, bloodthirstLifePct, moreBurnDotPct, moreBleedPct, morePoisonPct, moreHitPerPoison and physAsExtraChaosPct.
- Other damage controls are minDmgMult, maxDmgMult, moreDmgPerPowerCharge, moreDmgPerEnduranceCharge, moreDmgPerRemainingChain, ironWill, cullMultiDebuffMoreDmg, moreDmgOnFullEs and moreDmgWhileEsLeech.
- SupportDef uses witherOnHit, critAilmentDotMulti, critMoreAilmentPct, ailmentFasterPct, ruptureOnCrit, bonechill, blindChance, blindDuration, critVsBlindedPct, knockbackChance, knockbackDist, stunChance, stunDuration and decay.
- Mechanical fields include trauma, iceBiteFlatPerFrenzy, frenzyOnChillKill, intensify, pinpoint, archmage, trinitySupport, cwcInterval, focusedBallista, projSpeedPct, forkCount, forkDepth, explodeOnKill, buffOnKillShocked and totemKind. triggerSkill adds three procs and buffOnHit adds cruelty.
- Enemy uses blindT, ruptureStacks, ruptureT and impulse. AilmentType adds decay. AilmentInstance and EnemyAilmentState track bonechill.
- Projectile.forkDepthRemaining limits branching. TotemInstance.totemKind adds slam with traumaTimer and traumaStacks for Boneshatter.
- RuntimeState.player keeps crueltyT, crueltyPct, innervationT, esLeechT, manaLeechPool, devourIcd, traumaSupportStacks, traumaSupportT, intensityStacks, intensityDistance, intensityX, intensityY, trinityResonance, resonanceT, voidCharges, voidRecharge and cwc. Only spell order persists through SaveState.cocTriggers.

## Remaining Work
- Complete verification and remove this note.
