<p align="center">
  <img src="assets/logo.svg?v=3" alt="Atlas of Echoes" width="760" />
</p>

<p align="center">
  An isometric action RPG about crafting maps, building a character, and hunting rare gear.<br />
  <strong><a href="https://bslegend.github.io/atlas-of-echoes/">Play Atlas of Echoes in your browser</a></strong>
</p>

## Your first map

1. **Choose a class.** Start as a Berserker, Ranger, Elementalist, Assassin, Druid, or Witch. Try your starting skill on the target dummy in the Sanctuary Hideout.
2. **Open the Map Device** with `M`. Choose a biome and tier. You can start with a normal map or spend orbs to roll modifiers. Check the rewards and enemy bonuses before opening the portal.
3. **Explore the map.** Activate encounters, collect gear, and take on the boss. Watch for Breaches, Abyssal Depths, Ritual altars, Legion armies, and Rogue Exiles. Overrealm doors lead to a timed hunt.
4. **Develop your build.** Link supports and reserve mana for auras with `K`. Spend passive points with `P`. Use the Atlas tree with `L` to specialize in encounters and rewards.

## Gear and combat HUD

- **Equipment.** Press `I` and drag an item onto a glowing slot. Rings fit either ring slot. Drop equipped gear anywhere in the backpack to remove it. Clicking also works. Each item takes one cell.
- **Crafting.** Use the hammer on an item to open the bench. Lock gear to protect it from quick selling. Open **Orbs** in the upper left to view currency separately.
- **Active effects.** Hover an icon for details. Debuffs appear first. Select **All** or the **+** count to expand the list with names, stacks, and timers.
- **Combat bar.** Open **Menu → Combat bar size** to scale the skills and globes together from 65% to 150%. The bar fits smaller windows automatically.

## Controls

| Input | Action |
| --- | --- |
| Left click or `WASD` | Move |
| Right click, `Q`, `W`, `E`, `R` | Cast a skill. Right-click a skill on the bar to toggle autocast |
| `Space` | Use the movement skill |
| `1` / `2` | Life flask / mana flask |
| `F` / `T` | Interact with an encounter / leave the current area |
| Mouse wheel / `Tab` | Zoom the camera / toggle the map overlay |
| `I` / `C` / `V` | Equipment and crafting / character stats / vendor and vault |
| `K` / `P` / `L` | Skills and auras / passive tree / Atlas tree |
| `M` / `O` | Map Device / boss realms |
| `B` / `U` | Pactspirits / unique item codex |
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
