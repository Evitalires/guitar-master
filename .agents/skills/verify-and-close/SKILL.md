---
name: verify-and-close
description: >-
  Use before reporting any code task complete, when a check or test fails twice
  (circuit breaker), or when updating docs/progress.md and docs/lessons.md.
---

# Verification, Circuit Breaker & Reporting

## 1. Objective Verification Gate
Use targeted checks while editing. Write state and progress before the final gate. After your **final** edit, use `bun run verify` (add `--build` for step 3). It always runs fresh, prints summaries and saves failure details in `.verification-error.local`. Stop reuses a matching receipt. For a duplicate audit only, --confirm also accepts a fresh match and rechecks state. Always run the fresh gate after final edits. If unavailable run these directly from PowerShell without `&&`:
1. `bun run check` (`tsc --noEmit`, `svelte-check`, `biome check .`)
2. `bun test`
3. `bun run build` (required when modifying `src/audio/`, `src/workers/`, `src/renderer/`, or closing a phase)

Never report tests or checks as green unless observed directly after the final edit.

## 2. 2-Attempt Circuit Breaker (docs/test.md)
If the same error fails twice across targeted fixes:
1. **Stop** editing code immediately (do not guess or patch blindly).
2. Append a concise 3-point entry to `docs/lessons.md` if a root cause was found.
3. Record the blocker in `docs/progress.md` and report exact failing output + options to the user.

## 3. Bounded `docs/progress.md` Updates
- Keep new entries in `docs/progress.md` to **3-5 concise bullets** (changed modules, exact verified command counts, pending visual approval or blockers). Keep the latest entry first. Update docs/current.md only for state changes. Search lessons by tag or symbol. Keep stable IDs and the three-point format.

For the latest dated entry use 3–5 indented bullets (`  - `) with these fields, once each. Use ` | ` to combine fields. Record observed targeted counts before the fresh gate. For a diagnosed incident cite its three-point lesson ID (multiple IDs separated by commas). Declare `ninguno` only when no incident needs a lesson. Unknown signals require review. Run `bun run harness:preflight` to check without writing a receipt.

```md
  - Cambios · <modules and changes>
  - Verificación · <Bun command> — <N> pruebas, <N> aserciones
  - Visual · <approval status or no aplica and any blockers>
  - Incidente · <L-NNN or ninguno>
```
