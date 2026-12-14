---
name: highway-renderer
description: >-
  Use when modifying Canvas 2D rendering, 3D perspective projection, or mock
  highway scenes in src/renderer/ or src/ui/components/HighwayCanvas.svelte.
---

# 3D Highway & Canvas 2D Renderer Workflow

## 1. Architecture Boundaries
- Keep pure math in `src/renderer/highway-projection.ts` (zero Canvas/DOM APIs) so `bun test` covers geometry directly.
- Consume colors strictly from `PALETTE` in `src/renderer/palette.ts` (mirrored in `src/ui/styles/theme.css` and verified by `tests/palette.test.ts`).
- Never call `getComputedStyle()` or trigger Svelte reactivity inside `requestAnimationFrame`.

## 2. Geometry & Scroll Invariants (from `docs/lessons.md`)
- Two independent axes: `z` = string depth (`0` near .. `1` far), `x` / `travel` = horizontal right-to-left loop. Never use `z` as scroll travel.
- Pass the same `scroll` offset to fret wires, wound string textures, note pills, and chord slabs.
- Draw fretboard plane with overscan (`nearHalfWidth`/`farHalfWidth` > 0.5) so the canvas clips cleanly without side gaps.
- Keep UI string labels in the DOM gutter (`HighwayCanvas.svelte`) using projected row `y`, not `ctx.fillText` inside the plane.

## 3. Required Checks
Run `bun test tests/highway-projection.test.ts tests/highway-mock.test.ts tests/palette.test.ts` and `bun run check`.
