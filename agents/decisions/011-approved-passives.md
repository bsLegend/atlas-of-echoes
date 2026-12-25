# Approved passive graph and save version 6

Use the class start ID to join the six internal class keys to the graph.
Class keys match the displayed names. `migrateClass` maps the retired keys
(elementalist, assassin, druid, paladin, necromancer) in old saves and exports.
The Elementalist and Assassin ascendancies are separate IDs and keep their names.
Shadow, Templar and Duelist keep their existing starter loadouts. Duelist can also dual wield melee weapons.

- Nodes of type `start` are never allocated or crossed by another class. Loading a save refunds them.
- SaveState.claimedAtlasQuestPassivePts records one-time character point rewards independently of Atlas points.
- Saves before version 6 refund incompatible trees and return displaced jewels and images. AscendancyId now covers 18 choices. Each has a local origin 0.
- AscendancyNodeDef replaces branch and tier with optional wheel geometry and choice metadata. Edges define travel.
- Generated jewel branches reserve blocks of 64 IDs starting at 100000.
- Level progression includes the initial two points in the total of 100. Thirty completion rewards bring the maximum to 130.

## Combat conventions

Recent events use simulation time. Instant leech counts as leeching for two
seconds, extended to four by the relevant ascendancy effects. Repeated melee
and totem slam impacts that share a hit use a damage multiplier and therefore
do not grant another set of on-hit events. Damage over time follows the game's
existing conversion restrictions. Wand attack speed is reserved for compatible
attacks and tested with a synthetic skill.
