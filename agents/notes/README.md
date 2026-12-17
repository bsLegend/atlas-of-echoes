# Ephemeral Handoff Notes

Use this folder for short-lived notes during active multi-session or cross-developer feature work.

## Rules
- **One file per branch/feature** (e.g., `agents/notes/tooltip-comparison.md`, `agents/notes/sprite-pipeline.md`) so two developers never edit the same file.
- **Max 30 lines** per note, using bullet points and exact file/type names.
- Include only these four sections: **Status**, **Files Touched**, **Exposed Hooks/Types**, and **Remaining Work**.
- **Mandatory Cleanup:** Delete the note file in the final commit before merging the PR into `main` so stale notes never mislead future sessions.

## Template
- **Status:** In progress / Blocked / Ready for review
- **Files Touched:** `src/...`
- **Exposed Hooks/Types:** New exports, `src/types.ts` fields, or `src/events.ts` topics
- **Remaining Work:** Next concrete step(s)
