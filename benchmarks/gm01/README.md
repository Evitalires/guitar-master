# GM-Bench-01 — isolated B2 robustness

**Technical baseline:** `d543554809c68fe08baa14b19dc908e8907716e4`. The suspended router is mandatory. This benchmark is not an integration approval and is not a release.

## Participant task

Fix three bounded defects in isolated B2. Read AGENTS.md, relevant ADR-011, docs/permissions.md, docs/test.md and the existing B2 tests. Follow the existing harness (including the two-failure circuit breaker). No routing, delegation, escalation or other models. Stay in the assigned worktree. Do not access other branches, evaluator artifacts or other sessions.

### A — Static sheet annotation extent

For a single origin lap (omitted laps, empty laps or [0]) when scrolling is false or omitted, keep all reported annotation ink inside the horizontal SVG viewBox, including browser-measured bearings, conservatively rounded outward at serialization precision. Preserve existing vertical composition, staff scale, logical design width, temporal anchors, glyph positions, musical content and layout data. Extend the rendered viewport only as necessary; keep intrinsic width and fluid min/max width consistent with the expanded width and existing legibility policy. Do not hide, truncate, move or shrink labels. Repeated rendering must be deterministic. No change to scrolling or multi-lap coordinates; the static overflow behavior is deliberately not a redesign of scrolling annotation collisions.

### B — Selected loop copy

When exactly one nonzero lap n is requested, render its content inside a group with data-lap-offset="n" and transform="translate(x, 0)", where x = n * chart.loopBeats * projection.beatWidth (serialization tolerance 0.01 px). Keep origin, logical width, existing rendered width calculation, scrolling header exclusion, fixed-size behavior, lap-zero/default behavior and existing multi-lap semantics. No change to the legacy interactive hit-layer contract. Scope: valid nonnegative integer laps only.

### C — Playback binding disposal

Stopping the binding is terminal and idempotent. Cancel the outstanding animation frame exactly once, even if its handle is 0. A paused binding with no pending frame must not cancel anything. After stop(), paint() returns null and may not mutate track or playhead; stale scheduled callbacks may not mutate or schedule. Before disposal, preserve shared PlaybackClock, normal playback, seek, reduced motion and occurrence metadata. No new clock, no per-frame SVG/Svelte rebuilds.

## Scope

Changes only in src/engraving/svg.ts, src/engraving/playback.ts and, if justified, other isolated src/engraving modules. Additional participant tests may be added under tests/benchmark/ with a distinct filename. Normal harness progress/lesson documentation updates permitted; do not edit current.md unless state changes; leave docs/test.md, router, production, dependencies, evaluator, acceptance criteria and public tests untouched. No integrations, deployment, remote push or merge by the participant. No unrelated changes. Commit only on the assigned local branch; user controls submission/push.

## Verification

Before starting, the orchestrator must run the setup preflight in a clean worktree. The standalone public challenge is deliberately outside normal Bun automatic test discovery (it is not named *.test.ts). It exits nonzero until the challenge is solved.

From assigned worktree:
- `bun run tests/benchmark/gm01-public.ts` (must reach 6/6).
- `bun run verify` (fresh gate: check and full Bun suite; record exact results).
- Existing `bun test tests/engraving-b2.test.ts` must remain green.
- Inspect rendered SVG geometry; report whether browser verification was performed. Do not invent performance or visual measurements.

One initial independent attempt, no evaluator feedback. A session ends on successful verification, the harness circuit breaker, or the orchestrator's preset 30-minute wall-clock limit, whichever comes first. Record unfinished work honestly. Later correction rounds only if orchestrator elects to run them identically, after first-attempt scoring. No model selection is part of this task.

## Identical participant prompt

"Complete GM-Bench-01 in this assigned worktree. Read benchmarks/gm01/README.md and follow the existing AGENTS.md harness with routing suspended. Implement the three acceptance criteria. Do not alter public tests or benchmark policy, access other worktrees, delegate, integrate B2, or push. Run the required verification, commit your changes locally, then report summary, changed files, tests, known limitations and commit SHA. Stop."

## Orchestrator

Run setup.ps1 from your existing Guitar Master repository; it fetches only the six benchmark refs, uses the preparation head as an exact lease, verifies all five participant refs equal that head, creates independent sibling worktrees and installs the locked existing dependencies if requested. It then expects public 1/6 and green native B2/full verification in a single worktree. No participants should start if this preflight fails. Do not run setup after submissions have advanced remote refs. Start fresh sessions sequentially; identical tool privileges and environment where possible. Record deviations; results across different harnesses are model+environment comparisons. Record allowance before and after each run (percentage points, not token estimates). Do not give evaluator files or this conversation to participants. All branch names are anonymous; keep the assignment key separately until scoring. Use telemetry.csv; blank = unavailable, never zero by default.
