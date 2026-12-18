# B2 — external review corrections (candidate)

Status: revised isolated B2 source; **not approved, merged or integrated into the production renderer**. This package is based on the exact supplied `B2-source.zip`, not the live repository. The source export is not a complete Svelte application. Historical documentation, original screenshots, Git evidence, `decisions.md`, and `package.json` are left intact; this new note records the proposed changes independently.

## Changes implemented

| Area | Source change | Scope and remaining risk |
|---|---|---|
| Fixed notation header | `svg.ts` excludes the header from moving loop copies and provides a separate fixed header; `engraving-eval.ts` mounts it separately. | Browser smoke-tested in the isolated preview. Time/key changes within a chart remain outside the current model. |
| Header collisions | `engraver.ts` places the clef/time signature from glyph metrics, includes header ink, calculates clearance against musical ink and initial barlines, and warns when the shared inset is insufficient. | Voices sheet at 10 px: measured model clearance +0.80 px (plus the 1.5 px header margin). This is not a complete pairwise musical collision engine. |
| Guitar octave | An octave 8 (vendored numeral) is drawn under the guitar clef; concert mode omits it. | Written-pitch projection unchanged. |
| Occurrences | `playback.ts` updates event ID, lap and traversal independently, including initial empty-event state. | Added single-event loop/seek regression. |
| Harmonic labels | Conventional chord names are left-aligned to the start of their bar, not centered. Measure labels are separated. | Mid-bar harmony is not modeled; no new harmonic contract or centered pedagogical region UI introduced. |
| Annotation geometry | Technique range and tuplet bracket bounds include the horizontal span and stroke. H/P uses notehead x coordinates, relative pitch contour and side selection; beamed downward tuplets move to a lower lane. | Still uses conservative shared annotation lanes, not a complete local slur/tuplet engraving solver. Review actual association, ghost semantics, lyrics and dense passages. |
| Text geometry | Optional browser Canvas ink measurement is unioned with conservative deterministic text bounds. Evaluation waits for fonts. | Font differences, letter spacing and SVG rasterization still need DOM/visual verification. Pure tests intentionally remain deterministic. |
| Responsive policies | `composeEngraving` can search 0.5 px staff-space increments down to 6 px and preserve explicitly requested aids, report non-fit instead of distorting or dropping required aids. | Default explicit staff size behavior is retained for existing callers. The stage evaluation opts into the optimization. |
| Height-aware planning | `stage-layout.ts` plans a reference 120/240 or 240-only layout, reduces TAB allocation experimentally in short landscape and reports impossible fits. | Pure helper only; 120 px TAB floor is a proposed design value, not an approved device result. Does not modify the Styleguide. |
| Unsupported input | Added a structurally representable five-member tuplet fixture distinct from the duplicate-ID fixture. | Explicit error in evaluation; no production-facing fallback wired. |

## Validation performed in the review environment

- Strict TypeScript type-check (`--strict --noUncheckedIndexedAccess`) of the changed pure engraving modules and transitive dependencies: passed.
- Existing B2 tests plus five added regression cases (26 cases total) executed with a temporary Node compatibility runner for the Bun test APIs used by this suite: 26 pass, 0 fail. **Not an actual Bun execution.** Original minimal 70 px test changed to 80 px because the previously untracked header/octave and improved annotation bounds require more ink space; the separate too-small 40 px test still requires explicit non-fit.
- Standalone browser preview compiled from the revised TypeScript modules: Chromium rendered the actual SVG and tokens (local font fallbacks), played and crossed the phrase loop seam, kept one fixed header and playhead x=84, and rejected the quintuplet with a visible error. No page errors in the smoke test.
- New screenshots in `evidence/` are from this isolated HTML preview, not from the full Styleguide.
- No full Svelte compilation, actual `bun test`, application build, physical device measurement, audio/acoustic evaluation or production TAB synchronization performed. Do not combine the original 315-test result with these candidate checks as if a new project-wide result.

## Next local integration task — narrow scope

1. Apply the changed files to a review branch or worktree. Compare the patch to current local edits first, because the exported repository had uncommitted changes. Run `bun run check`, `bun test`, `bun run build`, then the existing technique visual regression. Repair style/lint/type issues against the actual repository rather than weakening assertions.
2. Run `/tests/visual/engraving-eval.html?proto=B2&fixture=voices&view=sheet` and the four canonical fixtures at both widths and at 120/240 stage allocations. Use `&assist=counts,strums` to test preserved aids; `&fixture=unsupported-tuplet` to verify the unsupported capability. Record actual glyph/text/curve bounds and clearance, not only annotation-versus-staff counts. Include collision stress. Preserve the old evidence as historical.
3. Add an explicit experimental B2 switch to the real `StyleguideView.svelte` Mock Loop only after local compilation. Keep the existing `RhythmNotationView` default and all existing controls and preferences. A candidate component should generate track/header markup once per chart, pitch, geometry or assistance change; bind the existing `mockClock` with `bindEngravingPlayback`; stop the binding on disposal. No separate audio scheduler or new clock. The parent must trigger a paint or remount on paused seek/restart. The existing TAB canvas must use exactly the same projection and CSS scale; never scale staff independently. Preserve active event and occurrence identity when switching.
4. Use `planReviewStage` with the *measured* available height after visible controls; preserve 120/240 at the wide reference. In short landscape, test the proposed TAB minimum with six strings and Pause visible. If both views cannot fit, expose an explicit alternative (select staff-only or TAB-only, or inspect via scroll); do not silently hide required music or shrink below the floor. Preserve user-requested aids and make any non-fit legible. Keep portrait browsing separate from active practice.
5. Extend local collision validation to actual intended/unintended intersections between header, accidentals, heads, voices, rests, stems, ledger lines, articulations, neighboring notes and barlines. Validate technique links on both sides of the staff and across A/B cuts. Preserve mute/ghost and tie semantics. Use VexFlow only as differential reference.
6. Validate live Staff + TAB with the real clock, audio route and transport: loop seam, tempo change, pause/seek/resume, resize, guitar/concert preference, reduced motion and representation switches. Measure init/rebuild time separately from frame times (median, p95, max and missed-frame fraction). Check accessibility and physical compact landscape. Do not claim production parity or sustained 60fps from isolated measurements.
7. Present the actual composed Mock Loop for human approval. Do not change the default renderer or declare Phase 6 complete until the approved gates pass. Do not introduce unsupported key signatures, dynamics, repeats, general irregular tuplets, multi-staff notation or optical layout merely for this review. Leave unrelated harness files and locked `docs/test.md` untouched.

## Files and evidence

`changed-files.txt` lists the replacement/new paths relative to the repository root. `B2-review.patch` is against the exported source snapshot (not Git baseline 1586585). `evidence/` contains new standalone Chromium captures; `B2-review-preview.html` is an offline browser preview bundled from the revised engine and existing fixtures. Original metrics, reports and screenshots are not regenerated or overwritten. The preview is isolated and uses local font fallbacks and the vendored Bravura assets (OFL license included).

## Verificación local en el repositorio (2026-12-17)

El parche se aplicó sobre `src/engraving/` y `tests/visual/` con `git apply`; se añadieron `src/engraving/stage-layout.ts` y `src/engraving/text-metrics.ts`. B2 sigue aislado: no se modificaron `RhythmNotationView.svelte`, `StyleguideView.svelte` ni el renderer de producción.

- `bun run check`: 0 errores y 0 avisos (177 archivos), tras formatear con Biome.
- `bun test`: 320 pruebas, 0 fallos, 45 834 aserciones; `tests/engraving-b2.test.ts` aporta 26 pruebas y 7 506 aserciones con Bun real (no solo el runner de Node).
- `bun run build`: correcto.
- Evaluación real en Chromium (`tests/visual/engraving-eval.html?proto=B2`): los cuatro fixtures canónicos en `view=sheet` y `view=stage` a 120 y 240 px, sin errores ni avisos; encabezado fijo separado del track (0 claves dentro del track), `headerX` constante durante la reproducción y `playheadX = 84`; `voices` a 10 px con 0 solapes anotación-anotación, 0 impactos anotación-cabeza y 0 impactos clave-cabeza; `pitch=guitar` dibuja el indicador de octava y `concert` lo omite; `assist=counts,strums` conserva counts y strums en política `minimal`; `unsupported-tuplet` muestra el `RangeError` esperado.
- Capturas locales: [compact-stage-120.png](07-revised-b2/compact-stage-120.png) y [voices-sheet.png](07-revised-b2/voices-sheet.png).
- Los ZIP de `exports/` corresponden al estado anterior a esta revisión y se conservan como histórico. Sigue pendiente la integración experimental en el Mock Loop real y la aprobación visual humana.
