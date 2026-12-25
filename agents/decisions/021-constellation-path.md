# 021 — Constellation Path

- New characters play six charts (levels 1–60) before the Atlas. Charts, rewards, unlock bands, difficulty and gifts live in `src/data/campaign.ts`, the maps in `src/data/campaignMaps.ts` and the bosses in `src/data/gatekeepers.ts`.
- `src/engine/campaign/route.ts` holds the pure route rules. UI and engine both use `entryError`. Entering saves `committed` first, so a retry is the only way on after leaving, death or reload.
- `clearRun` advances the route, pays the reward and tops up the level in one save. `campaign.claimed` stops a second payment.
- Each step ends at `targetLevel`. Kills give 85% of the step's experience and the clear adds what is missing. Do not add grinding or level gates.
- The five campaign maps and the Crucible are never in `BIOMES`. Keep them out of Atlas maps, drops, shops and realms.
- Maps and seeds are rolled in `createChart` when a chart begins. Stars joined by an edge always differ, and rarely seen maps are favoured. There is no reroll.
- `src/engine/campaign/progress.ts` answers every "is it unlocked" question from the save. `atlasOpen` guards each endgame launcher. A new launcher needs the same guard.
- `resistancePenalty` is the only permanent resistance loss: 0, 20 (level 26), 40 (level 41), then 60 after the last Gatekeeper. These are totals. Never add a loss by tier, map or level.
- Affix tiers T5–T1 open at item levels 1, 11, 26, 41 and 68 (`AFFIX_LEVELS`). Atlas drops start at item level 68.
- Ascendancy points come from `ascendancyMilestones`: `trial1` (III, step 3), `trial2` (V Gatekeeper), `map6` and `map12`, two points each. Levels alone grant none.
- Saves without `campaign` are older Atlas characters. `restoreCampaign` marks them complete and `legacyMilestones` credits their points.
- Tutorials start on only for the first character of a fresh profile. `guidance` in the preferences holds the master switch and first-run claim. `state.tutorial` holds each character's lessons. Texts are in `src/data/tutorials.ts`.
- Gatekeeper attacks live in `src/engine/campaign/gatekeepers.ts` and are drawn by `src/render/crucible.ts`. Every attack warns before it hurts.
- The Marauder (class id `berserker`, which saves rely on) starts with Ground Slam, because Cyclone relies on endgame attack speed.
- `node tests/perf/campaignPacing.mjs <class> <seed>` plays the whole path and reports the time of each star.
