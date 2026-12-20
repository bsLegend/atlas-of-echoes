# Passive tree and ascendancy handover

Finish [the original overhaul](passive_tree_ascendancy_1_1_overhaul.md), especially section 3. The graph and migration shipped in `fece9c4` and reached main at `8bdd9d4`. **Combat parity is incomplete.** Start from current main on a fresh branch per `AGENTS.md`. Keep [the progress note](../agents/notes/poe-tree-overhaul.md) current as you work.

## Reference and existing work

The user supplied the export directly to the next agent. Use its node IDs, stat lines, mastery effect IDs and connections as the reference. The importer expects `instructions/skilltree-export-master/data.json`. From the repository root, run `python scripts/import-tree.py` to regenerate `src/data/treeExport.json` and review the diff before committing. The runtime reads this compact JSON. Keep the raw export and archive out of commits.

- `src/data/passiveTreeLoader.ts` builds 2,351 base nodes including 315 masteries and 49 keystones, plus 308 nodes across 18 ascendancies. It uses special 16/40-position orbit tables. Mastery links grant eligibility without allowing travel. Proxy groups, alternate trees and Scion ascendancies are excluded. The Scion start is locked. The export uses Raider as Warden's internal key.
- `src/data/classes.ts` retains legacy save keys for the renamed classes. `src/engine/ascendancy.ts` handles separate points at levels 25, 50, 75 and 100, branching paths, refunds and exclusive Assassin choices.
- `src/state/save.ts` migrates to tree version 5 once. It refunds earned points, subtracts temporary Oracle bonuses, clears old allocations and returns socketed jewels and inverse images. Preserve current saves and dynamic jewel IDs above 65535.
- `src/ui/modals/treeModal.ts`, `src/ui/ascendancyModal.ts` and `src/assets/treeIcons.ts` implement the Astral tree, cached glyphs, culling, search, focus and picker. Preserve these controls.

## First task — audit effects by ID

Run this from the repo root in PowerShell. It counts definitions with no parsed modifiers and prints one example per group. Replace `missing[0]` with `missing` to inspect every ID.

```powershell
@'
import { createServer } from 'vite';
const server = await createServer({configFile:false, server:{middlewareMode:true, ws:false}});
try {
  const {tree, MASTERY_POOLS} = await server.ssrLoadModule('/src/data/passiveTreeLoader.ts');
  function report(label, rows) {
    const missing = rows.filter(n => !Object.keys(n.stats).length);
    console.log(label, missing.length, 'of', rows.length, missing[0]);
  }
  for (const asc of [false, true]) {
    for (const type of ['minor', 'notable', 'choice']) {
      report([asc ? 'asc' : 'base', type], tree.filter(n => !!n.asc === asc && n.type === type));
    }
  }
  report('masteries', Object.values(MASTERY_POOLS).flatMap(pool => pool.effects));
} finally {
  await server.close();
}
'@ | node --input-type=module
```

Previous counts were 283/1,476 base small nodes, 136/483 base notables, 1/149 ascendancy small nodes and 272/353 mastery choices without parsed modifiers. These counts measure parser output only. Some majors work through separate hooks. A keystone ID or a single parsed line can conceal missing behavior. Check every line against a consumer and a behavior test.

## Implementation order

1. Trace `parseTreeStats` in `src/engine/treeStatParser.ts` through `applyPassiveStats` in `src/state/stats.ts` to the final damage, defense or resource calculation. Group unmatched lines by shared rule. Preserve skill, equipment, target and timing conditions. Check the development warning set `unmatchedTreeStats` for partial matches and separately handled rules.
2. Audit all 49 keystones and the major nodes of all 18 ascendancies. Start with `unavailableKeystones`, `unhandledMajors` and `effectNotice` in `treeModal.ts`. Trace `keystoneId`, generated `effectFlag` values and `ascendancyFlags()` through `keystoneEffects.ts`, `ascendancyEffects.ts`, `combat.ts`, `update.ts`, `ailments.ts` and the damage pipeline. Check conditional bonuses, drawbacks, stacking, expiry, refund and zone changes.
3. Address missing gameplay systems including tinctures, warcries, traps/mines, minions and party effects. Keep unsupported effects visible in the progress note. Remove UI warnings and enable mastery choices as their mechanics become functional. Avoid placeholder stats just to enable a choice.
4. Add focused tests in `tests/passiveTreeModifiers.test.mjs`, `tests/ascendancy.test.mjs` and the relevant combat suites. Compare before allocation, after allocation and after refund. Exercise matching and nonmatching conditions. The existing all-node smoke test only checks finite values.

## Verification and delivery

- On main `908f001`, `npx.cmd tsc --noEmit` and `npm.cmd run build` passed with a Vite chunk-size advisory. `node --test --test-concurrency=4 tests/*.test.mjs` passed 505/505. The strongbox guard count at `tests/layouts.test.mjs:155` failed intermittently on earlier runs, including unchanged `fea18ef`.
- Recheck export geometry, links, all class starts, picker choices, point budgets, mastery unlocks, refunds and old saves loaded twice. Test both 1440×900 and 850×600. Prior headless Edge checks covered search, pan, zoom and Warden's Oath of Summer. Measure sustained 60 FPS during actual gameplay with search active and the tree zoomed out.
- Rerun the commands above, record remaining gaps and follow the Git handoff in `AGENTS.md`. Only claim completion when the original verification checklist is satisfied.
