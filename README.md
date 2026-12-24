<p align="center">
  <img src="assets/banner2.jpeg" alt="Atlas of Echoes" width="100%" />
</p>

<p align="center">
  A fast isometric action RPG that starts at the endgame. Roll maps, craft gear, and push a build toward the Deep Echoes.<br />
  <strong><a href="https://bslegend.github.io/atlas-of-echoes/">Play Atlas of Echoes in your browser</a></strong>
</p>

Atlas of Echoes is a single-player 3D ARPG inspired by *Path of Exile* and *Torchlight Infinite*. There is no campaign: you pick a class, open the Map Device in your hideout, and start mapping.

## Features

- **Builds:** Six classes with 18 ascendancies, a passive tree of more than 1200 nodes, and active skills, auras, curses, brands and totems customized with support gems.
- **Maps:** 20 maps across 16 tiers. Use currency to add modifiers that raise both danger and rewards.
- **Encounters:** Breach, Abyss, Ritual, Legion, Expedition, Delirium, Afterlight, Outlaw, Overrealm, Mirage, Arcana and Rogue Exiles. The Atlas tree lets you specialize in your favorites.
- **Loot and crafting:** Hundreds of uniques, crafting orbs, a crafting bench, jewels, divination cards and a configurable loot filter.
- **Endgame:** Boss realms, the Simulacrum, and the Deep Echoes: five Tier 17 encounters and a final fight against the Cosmic Being.
- **Hideout and Pactspirits:** A customizable hideout with a stash, and collectible companions that improve loot and progression.

## Getting started

1. **Choose a class** and try your starting skill on the target dummy in the hideout.
2. **Open the Map Device** with `M`, pick a tier, and enter the portal.
3. **Clear the map.** Activate encounters, collect gear, and kill the boss. Beating the boss of your highest tier unlocks the next one.
4. **Improve your build.** Buy and link gems with `K`, spend passive points with `P` and Atlas points with `L`, and craft gear with `I`.

## Controls

| Input | Action |
| --- | --- |
| Left click or `WASD` | Move |
| Right click, `Q`, `W`, `E`, `R` | Cast a skill |
| `Space` | Use the movement skill |
| `1` / `2` | Life flask / mana flask |
| `Z` | Pick up the nearest item |
| `F` / `T` | Interact with an encounter / leave the current area |
| Mouse wheel / `Tab` | Zoom the camera / toggle the map overlay |
| `I` / `C` / `V` | Equipment and crafting / character stats / vendor and vault |
| `K` / `P` / `L` | Skills and auras / passive tree / Atlas tree |
| `M` / `O` | Map Device / boss realms |
| `B` / `U` | Pactspirits / unique item codex |
| `G` / `X` / `N` | Ritual rewards / Kalguuran Exchange / Black Market Fixer |
| `Esc` | Close the current menu |

Most keys can be changed under Key Bindings.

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
