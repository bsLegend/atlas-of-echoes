<p align="center">
  <img src="assets/banner2.jpeg" alt="Atlas of Echoes" width="100%" />
</p>

<p align="center">
  An isometric action RPG about crafting maps, building a character, and hunting rare gear.<br />
  <strong><a href="https://bslegend.github.io/atlas-of-echoes/">Play Atlas of Echoes in your browser</a></strong>
</p>

## Your first map

1. **Choose a class.** Start as a Berserker, Ranger, Duelist, Shadow, Templar, or Witch. Try your starting skill on the target dummy in the Sanctuary Hideout.
2. **Open the Map Device** with `M`. Choose a tier. The device picks a random biome when you open the map. You can start with a normal map or spend orbs to roll modifiers. Check the rewards and enemy bonuses before opening the portal.
3. **Explore the map.** Activate encounters, collect gear, and take on the boss. Watch for Breaches, Abyssal Depths, Ritual altars, Legion armies, and Rogue Exiles. Overrealm doors lead to a timed hunt.
4. **Develop your build.** Open the Nexus with `K`. Buy active skills, supports, auras and aura supports for one Uncut Gem each. Click an empty slot to equip a gem or use the refresh icon to replace one. Use Manage Supports for skills or click a support socket for auras. The Gems tab in your backpack holds 40 loose gems, including Expedition Activation Mediums. Replacing a skill keeps its links and socket upgrades in place. Incompatible links stay inactive until compatible again. Each equipped skill and aura gains the full character XP from kills and levels automatically to 20, even when an aura is off. Upgrade aura supports with Uncut Gems in the Nexus. Activate each newly equipped aura to reserve mana. Spend passive points with `P`. Use the Atlas tree with `L` to specialize in encounters and rewards.

## Controls

| Input | Action |
| --- | --- |
| Left click or `WASD` | Move |
| Right click, `Q`, `W`, `E`, `R` | Cast a skill. For automatic use, socket an Expedition Activation Medium in the Skills menu |
| `Space` | Use the movement skill |
| `1` / `2` | Life flask / mana flask |
| `Z` | Pick up the nearest item, marked with brackets. Assign another key under Key Bindings |
| `F` / `T` | Interact with an encounter / leave the current area |
| Mouse wheel / `Tab` | Zoom the camera / toggle the map overlay |
| `I` / `C` / `V` | Equipment and crafting / character stats / vendor and vault |
| `K` / `P` / `L` | Skills and auras / passive tree / Atlas tree |
| `M` / `O` | Map Device / boss realms |
| `B` / `U` | Pactspirits / unique item codex (highlight a unique to show it through every loot filter) |
| `G` / `X` / `N` | Ritual rewards / Kalguuran Exchange / Black Market Fixer |
| `Esc` | Close the current menu |

Characters and preferences save automatically in the current browser's `localStorage`. The hosted game and a local development server use separate saves.

## Run locally

The game uses Vite, TypeScript, Three.js, Canvas, and Web Audio. Install Node.js and npm, then run the following commands from the repository root.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. The page loads Three.js, Tailwind CSS, and fonts from CDNs.

| Command | Purpose |
| --- | --- |
| `npx tsc --noEmit` | Check TypeScript |
| `node --test tests/*.test.mjs` | Run the test suite |
| `npm run build` | Build the production site in `dist/` |
| `npm run preview` | Preview the production build locally |

For UI contributions, see the [Astral UI conventions](agents/decisions/002-astral-ui.md).
