# AGENTS.md — Atlas of Echoes

Browser endgame ARPG built with Vite + TypeScript, Three.js 3D + HTML5 Canvas 2D, and Web Audio.
Tailwind CSS and Three.js load via CDN in `index.html`; GitHub Pages deploys `dist/` via `.github/workflows/deploy.yml`.

## Mandatory Startup
1. Run `git checkout main && git pull origin main` before starting any task.
2. Create a new branch (`feat/<short-name>` or `fix/<short-name>`). **Never commit directly to `main`.**
3. Read `agents/decisions/*.md` and any relevant `agents/notes/*.md` before making changes.

## Folder Map
- `src/main.ts` — Thin bootstrapper (`boot`, `gameLoop`).
- `src/types.ts` — Shared interfaces (`SaveState`, `RuntimeState`, `Item`, `Enemy`, `SkillDef`, etc.).
- `src/events.ts` — Lightweight pub/sub bus (`on`, `off`, `emit`).
- `src/styles/main.css` — Extracted HUD/modal styles (imported by `src/main.ts`).
- `src/data/` — Pure static data & tree builders (`skills.ts`, `uniques.ts`, `passiveTree.ts`, `atlasTree.ts`, `leagues.ts`, etc.).
- `src/state/` — State container (`store.ts`), persistence (`save.ts`), items (`items.ts`), stats (`stats.ts`).
- `src/engine/` — Simulation (`combat.ts`, `update.ts`, `mapGen.ts`, `loot.ts`, `spatial.ts`, `pactspirits.ts`, `leagues/`).
- `src/render/` — `engine3d.ts`, `astral/` (3D scene; models are baked by `scripts/sculpt/`), `renderer.ts`, `sprites.ts`, `chunks.ts`, `canvas.ts`, `minimap.ts`, `audio.ts`.
- `src/ui/` — `delegation.ts`, `hud.ts`, `tooltip.ts`, `input.ts`, and `modals/` (13 modals).
- `public/assets/` — Static item/pet `.webp` sprites copied into `dist/assets/`.

## Multi-Dev Guardrails
- Edit only files directly required for the task—never clean up or refactor unrelated files.
- Keep pure game data (uniques, skills, supports, map mods, passive/atlas nodes) in `src/data/`.
- Treat all support gems uniformly in the combat/support pipeline.
- Follow [world model design principles](agents/decisions/003-world-models.md) for league encounters, shrines, strongboxes and similar map props.
- Use static base sizes for panels. Follow [UI design conventions](agents/decisions/002-astral-ui.md) and reuse the shared styles in `src/styles/astral.css`.
- Document any added or renamed fields in `src/types.ts` in the PR or `agents/notes/<feature>.md`.
- Do not add a shared `changelog.md`, `messages.md`, `inbox.md`, or `todo.md`.

## Definition of Done & Git Handoff
- Run `npx tsc --noEmit` (0 errors) and `npm run build` (clean bundle).
- Delete any temporary `agents/notes/<feature>.md` once its feature is complete.
- Commit on the feature branch, run `git push -u origin <branch>`, and merge into `main`.
