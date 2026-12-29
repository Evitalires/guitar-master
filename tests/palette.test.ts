import { describe, expect, it } from "bun:test";
import { PALETTE } from "../src/renderer/palette";

const CSS_TOKENS: readonly (readonly [keyof typeof PALETTE, string])[] = [
  ["bgCanvas", "--bg-canvas"],
  ["bgStage", "--bg-stage"],
  ["bgSurface", "--bg-surface"],
  ["bgInteractive", "--bg-interactive"],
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
  ["highwayGridInk", "--highway-grid-ink"],
  ["highwayStringWound", "--highway-string-wound"],
  ["highwayStringPlain", "--highway-string-plain"],
  ["highwayFretWire", "--highway-fret-wire"],
  ["highwayFretMarker", "--highway-fret-marker"],
  ["highwayChordFaceLight", "--highway-chord-face-light"],
  ["highwayChordFill", "--highway-chord-fill"],
  ["highwayChordChevron", "--highway-chord-chevron"],
  ["highwayChordBevel", "--highway-chord-bevel"],
  ["highwayChordMarker", "--highway-chord-marker"],
  ["highwayChordEdge", "--highway-chord-edge"],
  ["highwayChordText", "--highway-chord-text"],
  ["highwayChordArrow", "--highway-chord-arrow"],
  ["highwayChordMuted", "--highway-chord-muted"],
  ["highwayChordMutedEdge", "--highway-chord-muted-edge"],
  ["highwayChordMutedInk", "--highway-chord-muted-ink"],
  ["highwayChordCapsule", "--highway-chord-capsule"],
  ["highwayChordOpenStroke", "--highway-chord-open-stroke"],
  ["highwayChordOpenInk", "--highway-chord-open-ink"],
  ["highwayChordExcluded", "--highway-chord-excluded"],
  ["highwayChordMarkerInk", "--highway-chord-marker-ink"],
  ["highwayChordActiveFaceLight", "--highway-chord-active-face-light"],
  ["highwayChordActiveFill", "--highway-chord-active-fill"],
  ["highwayChordActiveChevron", "--highway-chord-active-chevron"],
  ["highwayChordActiveBevel", "--highway-chord-active-bevel"],
  ["highwayChordActiveMarker", "--highway-chord-active-marker"],
  ["highwayChordActiveEdge", "--highway-chord-active-edge"],
  ["highwayChordHitFaceLight", "--highway-chord-hit-face-light"],
  ["highwayChordHitFill", "--highway-chord-hit-fill"],
  ["highwayChordHitChevron", "--highway-chord-hit-chevron"],
  ["highwayChordHitBevel", "--highway-chord-hit-bevel"],
  ["highwayChordHitMarker", "--highway-chord-hit-marker"],
  ["highwayChordHitEdge", "--highway-chord-hit-edge"],
  ["highwayChordMissFaceLight", "--highway-chord-miss-face-light"],
  ["highwayChordMissFill", "--highway-chord-miss-fill"],
  ["highwayChordMissChevron", "--highway-chord-miss-chevron"],
  ["highwayChordMissBevel", "--highway-chord-miss-bevel"],
  ["highwayChordMissMarker", "--highway-chord-miss-marker"],
  ["highwayChordMissEdge", "--highway-chord-miss-edge"],
  ["highwayChordGhostFaceLight", "--highway-chord-ghost-face-light"],
  ["highwayChordGhostFill", "--highway-chord-ghost-fill"],
  ["highwayChordGhostChevron", "--highway-chord-ghost-chevron"],
  ["highwayChordGhostBevel", "--highway-chord-ghost-bevel"],
  ["highwayChordGhostMarker", "--highway-chord-ghost-marker"],
  ["highwayChordGhostEdge", "--highway-chord-ghost-edge"],
  ["highwayPillInk", "--highway-pill-ink"],
  ["highwayPillOutline", "--highway-pill-outline"],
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

  it("declares the approved Deep Dark surface hierarchy and keeps light surfaces unchanged", async () => {
    const url = new URL("../src/ui/styles/theme.css", import.meta.url);
    const css = await Bun.file(url).text();
    const surfaces = [
      ["bgCanvas", "--bg-canvas", "#0B0F17"],
      ["bgStage", "--bg-stage", "#0E141E"],
      ["bgSurface", "--bg-surface", "#121824"],
      ["bgInteractive", "--bg-interactive", "#192231"],
      ["bgElevated", "--bg-elevated", "#202B3A"],
      ["borderSubtle", "--border-subtle", "#26303E"],
    ] as const;

    for (const [key, token, value] of surfaces) {
      expect(PALETTE[key]).toBe(value);
      expect(
        css
          .match(new RegExp(`${token}\\s*:\\s*(#[0-9A-Fa-f]{6})`))?.[1]
          ?.toUpperCase(),
      ).toBe(value);
    }

    const light = css.indexOf(':root[data-theme="light"]');
    expect(light).toBeGreaterThan(-1);
    const lightBlock = css.slice(light, css.indexOf("}", light));
    expect(lightBlock).toContain("--bg-canvas: #f2f3f7");
    expect(lightBlock).toContain("--bg-stage: var(--bg-canvas)");
    expect(lightBlock).toContain("--bg-surface: #ffffff");
    expect(lightBlock).toContain("--bg-interactive: var(--bg-elevated)");
    expect(lightBlock).toContain("--bg-elevated: #e9edf4");
    expect(lightBlock).toContain("--border-subtle: #cbd3e0");
    for (const darkValue of surfaces.map((surface) =>
      surface[2].toLowerCase(),
    )) {
      expect(lightBlock.toLowerCase()).not.toContain(darkValue);
    }
  });
});
