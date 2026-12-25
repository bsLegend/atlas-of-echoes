# Implement the Constellation Path in Atlas of Echoes

Build the playable level 1–60 campaign, its progression rules, and first-playthrough tutorials in this repository. Follow AGENTS.md from startup through Git handoff. This brief is self-contained. Use only Concept 1 and Section 3 of the progression proposal. Omit the other concepts, comparison screens, prototype shortcuts and reset controls.

## One forward route through six constellations

Each new character begins in Constellation I. Use six charts covering levels 1–10, 11–20, 21–30, 31–40, 41–50 and 51–60. Every chart has nine stars in five columns. The player completes exactly five encounters per chart, for **24 skirmishes and six bosses** across the campaign.

```text
                  D
          B               G
  A               E               I (Gatekeeper)
          C               H
                  F

  1   →   2   →   3   →   2   →   1
```

Use the following forward edges on each chart. A leads to B or C. B leads to D or E. C leads to E or F. D leads to G. E leads to G or H. F leads to H. G and H both lead to I.

- A is a playable opening skirmish. Previewing a star is safe. Show the objective, monster level, guaranteed bonus and consequences of choosing it before entry.
- On entry, persist the choice and lock its siblings immediately. Only clearing that encounter opens its outgoing edges. For example, after A → B, C is closed permanently and only D or E can be entered. After choosing E, D is closed too. Never unlock a node merely because some earlier star connects to it.
- Enforce this in game logic and UI. Reject backward, sideways, disconnected, skipped and repeated entries, including stale clicks and alternate entry points. Leaving for the hideout, dying or reloading allows a retry of the committed encounter only. Never duplicate completion rewards, reroll the choice or strand a character.
- Use the existing Astral panel styles. Draw connections and distinguish available, committed, cleared, bypassed and future stars with icons or text as well as color. Keep the chosen route visible. Show the current constellation and step out of five.
- Aim for 1–2 minutes per skirmish. Offer meaningful, visible choices such as a class weapon cache, resistance jewellery, basic currency, a compatible support gem vault or a shrine-heavy encounter. Honor the displayed bonus on every clear, subject to the current unlocks. Keep essential progression independent of route and random drops.
- Gatekeepers at 10, 20, 30, 40, 50 and 60 advance the campaign once. The last is the Atlas Gatekeeper. Its defeat unlocks the existing Atlas and a playable first T1 map. Prevent early access through any map launcher or shortcut.

## Level pacing and unlocks

Tune encounter XP for a single forward run. A useful starting target is two levels of progress per column, with each boss fought at its listed level. Guarantee enough XP on every route, even with missed packs. Avoid grinding, retry farming and level gates that require replay. Place the level 25 trial within III and the level 50 trial in V. Integrate trials into mandatory encounters so they add no selectable stars. Trigger milestones once even when several levels are gained together.

| Character level | Gear and crafting introduced | Systems and required milestones |
|---|---|---|
| 1–10 | Normal and Magic gear, T5 affixes, Transmutation and Augmentation | Movement, combat, weapon requirements, active skills and basic passives. The first mini-boss guarantees a usable class weapon and compatible support. Teach linking immediately when usable. |
| 11–25 | First Rares, T4–T5 affixes, Alchemy and Alteration | Introduce two- and three-link setups, shrines and strongboxes. Trial 1 at 25 unlocks the class Ascendancy choice and 2/8 points. |
| 26–40 | T3 affixes eligible at item level 26+, Chaos and Essence crafting | Introduce Breach, Abyss and Outlaw. Give players opportunities to improve life and resistances before the level 40 boss tests both. |
| 41–55 | T2 affixes eligible at item level 41+, Exalted and Regal crafting | Introduce Ritual, Legion and Expedition. Trial 2 at 50 brings the total to 4/8 points. |
| 56–60 | Item level 55+ bases and usable jewel sockets | Preview Afterlight, Overrealm and Delirium. Prepare for the final boss and explain the Atlas transition. |
| Atlas | T1 maps start with item level 68+ gear and access to eligible T1 affixes | First T6 and T12 map boss clears bring Ascendancy totals to 6/8 and 8/8 respectively. |

Make these real unlocks across encounter generation, rewards, crafting and UI. Preserve earlier unlocks. Keep affix tiers distinct from ground loot labels per decision 018. Respect individual affix eligibility and reconcile existing item-level tables with these targets. Preserve the existing passive point budget and gem leveling rules.

Replace the level-only 25/50/75/100 awards in `src/engine/ascendancy.ts` with saved trial and map milestones. Update all callers, including tree drafts, validation, respecs, HUD, notifications and save migration. Levels 75 and 100 alone grant no points. Never award more than eight.

## Permanent player resistance penalty

Use one cumulative penalty to fire, cold, lightning and chaos resistance. These values are percentage points deducted from uncapped player resistance before applying caps. They are totals, never added together.

| Progress | Total penalty |
|---|---|
| Levels 1–25 | 0 |
| Levels 26–40 | −20 |
| Levels 41–60 through the final fight | −40 |
| Immediately upon defeating the final Gatekeeper, before opening T1 | −60 permanently |

Campaign completion takes precedence over level and location. **T1, T16, T17, special realms, bosses and the hideout all use the same −60 baseline.** Never add another penalty on map entry, tier increases, later levels or reload.

Audit `src/state/stats.ts`, incoming damage, map scaling and stat displays for existing deductions. Remove any tier-based progression deduction and apply the schedule once. Preserve separate temporary effects such as Elemental Weakness, skill penetration, immunities and maximum resistance rules. Show the permanent deduction separately from temporary modifiers in character stats. Warn before each change and explain how to recover resistance with gear or crafting.

## First-playthrough guidance

Use short, dismissible tips anchored to actual controls. Show one actionable step at a time when the relevant action becomes available. Advance on real game events, skip completed actions, and wait until combat ends for panel walkthroughs. Never force a build choice, spend points automatically or block progression when guidance is disabled.

- **First run** — Explain movement, combat, the chart, previewing rewards, committing to a single route and retrying a failed encounter.
- **First skill** — Show where to open skills, check the equipped weapon, equip a compatible active gem, assign it to the action bar and use it. Explain how to fix an incompatible weapon.
- **First support** — Highlight the equipped skill, a compatible support and the link slot. Walk through linking and show where to verify the effect. Introduce the next link when available.
- **First passive and Ascendancy** — Guide the player through opening the Passive Tree, selecting a connected node and confirming. After Trial 1, highlight the Ascendancy picker, explain how to compare class options, choose one, allocate the first two points and confirm. At Trial 2 and the T6/T12 awards, point out the new points without repeating the picker.
- **Later milestones** — Use the table above for first-use tips on crafting, shrines, strongboxes, league objectives, defense checks, jewels and opening T1. Teach each interaction when encountered. Avoid dumping a list at the start of a band.

Default tutorials on for the first character on a fresh profile. Persist first-run ownership and the master preference across character slots using the existing preferences system. Save tutorial progress so returning to that character resumes without repeating dismissed or completed lessons. Subsequent characters default off even if the first is unfinished or deleted. Expose a Tutorials option at character creation and in Settings. Include **Turn off all tutorials** on every tip. Disabling immediately closes active guidance, clears queued prompts and persists across reloads and new characters. Only an explicit opt-in can re-enable guidance on later characters. Keep ordinary item descriptions, stat tooltips and essential game feedback available.

## Integration and verification

Keep chart definitions, rewards and pacing data in `src/data/`. Reuse the game's combat, maps, loot, event bus and UI delegation. Persist route, current commitment, unlocks and claimed milestones per character through `src/state/save.ts`. Save completion and rewards together. Document changed types per AGENTS.md.

Migrate existing Atlas characters as campaign-complete with tutorials off. Preserve access, equipment, allocated nodes and earned points, credit prior qualifying clears where recorded and prevent duplicate grants. Test migration twice on the same save. New characters on existing profiles still start in Constellation I.

Before handing off, add automated coverage and play through the flow in a browser.

1. Enumerate legal routes. Verify five clears per chart, six bosses, locked siblings, invalid entry rejection, retry persistence and exactly-once rewards. Demonstrate a full run to T1 without backtracking.
2. Check both sides of each pacing boundary, including the first guaranteed weapon and support, trial timing, map unlocks and the eight-point cap.
3. With identical gear and no temporary effects, compare uncapped resistances at 25/26, 40/41, before and after the final kill, in hideout, T1, T16, T17 and a special realm. Verify a temporary curse expires back to the same baseline.
4. Test fresh and migrated profiles, dismissal, reload, disabling mid-tip, Settings, character switching and a second character. Verify the chart and anchored tips at desktop and compact viewport sizes.
5. Run relevant regression tests, `npx tsc --noEmit` and `npm run build`. Report measured pacing, checks performed, migration behavior and any remaining issues. Complete the branch and merge workflow in AGENTS.md.
