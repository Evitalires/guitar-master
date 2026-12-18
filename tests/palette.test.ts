import { describe, expect, it } from "bun:test";
import { PALETTE } from "../src/renderer/palette";

const CSS_TOKENS: readonly (readonly [keyof typeof PALETTE, string])[] = [
  ["bgCanvas", "--bg-canvas"],
  ["bgSurface", "--bg-surface"],
  ["bgElevated", "--bg-elevated"],
  ["borderSubtle", "--border-subtle"],
  ["colorPrimary", "--color-primary"],
  ["colorSecondary", "--color-secondary"],
  ["colorTertiary", "--color-tertiary"],
  ["colorDanger", "--color-danger"],
  ["colorNeutral", "--color-neutral"],
  ["textPrimary", "--text-primary"],
  ["textMuted", "--text-muted"],
  ["highwaySurface", "--highway-surface"],
  ["highwayEdge", "--highway-edge"],
  ["highwayStringWound", "--highway-string-wound"],
  ["highwayStringPlain", "--highway-string-plain"],
  ["highwayFretWire", "--highway-fret-wire"],
  ["highwayFretMarker", "--highway-fret-marker"],
  ["highwayChordFill", "--highway-chord-fill"],
  ["highwayChordChevron", "--highway-chord-chevron"],
  ["highwayChordBevel", "--highway-chord-bevel"],
  ["highwayChordText", "--highway-chord-text"],
  ["highwayPillInk", "--highway-pill-ink"],
  ["highwayPillOutline", "--highway-pill-outline"],
  ["highwayChordHitFill", "--highway-chord-hit-fill"],
  ["highwayChordHitChevron", "--highway-chord-hit-chevron"],
  ["highwayChordHitBevel", "--highway-chord-hit-bevel"],
  ["highwayChordMissFill", "--highway-chord-miss-fill"],
  ["highwayChordMissChevron", "--highway-chord-miss-chevron"],
  ["highwayChordMissBevel", "--highway-chord-miss-bevel"],
  ["highwayNoteRootTop", "--fret-degree-1"],
  ["highwayNoteSecondTop", "--fret-degree-2"],
  ["highwayNoteThirdTop", "--fret-degree-3"],
  ["highwayNoteFourthTop", "--fret-degree-4"],
  ["highwayNoteFifthTop", "--fret-degree-5"],
  ["highwayNoteSixthTop", "--fret-degree-6"],
  ["highwayNoteSeventhTop", "--fret-degree-7"],
  ["highwayNoteRootTop", "--highway-note-root-top"],
  ["highwayNoteSecondExtrusion", "--highway-note-second-extrusion"],
  ["highwayNoteFourthExtrusion", "--highway-note-fourth-extrusion"],
  ["highwayNoteSixthExtrusion", "--highway-note-sixth-extrusion"],
  ["highwayNoteRootExtrusion", "--highway-note-root-extrusion"],
  ["highwayNoteRootText", "--highway-note-root-text"],
  ["highwayNoteThirdTop", "--highway-note-third-top"],
  ["highwayNoteThirdExtrusion", "--highway-note-third-extrusion"],
  ["highwayNoteThirdText", "--highway-note-third-text"],
  ["highwayNoteFifthTop", "--highway-note-fifth-top"],
  ["highwayNoteFifthExtrusion", "--highway-note-fifth-extrusion"],
  ["highwayNoteFifthText", "--highway-note-fifth-text"],
  ["highwayNoteSeventhTop", "--highway-note-seventh-top"],
  ["highwayNoteSeventhExtrusion", "--highway-note-seventh-extrusion"],
  ["highwayNoteSeventhText", "--highway-note-seventh-text"],
  ["highwayNoteBlueTop", "--highway-note-blue-top"],
  ["highwayNoteBlueExtrusion", "--highway-note-blue-extrusion"],
];

describe("PALETTE", () => {
  it("mirrors the CSS custom properties declared in theme.css", async () => {
    const url = new URL("../src/ui/styles/theme.css", import.meta.url);
    const css = await Bun.file(url).text();

    for (const [key, token] of CSS_TOKENS) {
      const match = css.match(new RegExp(`${token}\\s*:\\s*(#[0-9A-Fa-f]{6})`));
      expect(match?.[1]?.toUpperCase()).toBe(PALETTE[key]);
    }
  });
});
