/** A six-digit CSS hex color literal. */
export type HexColor = `#${string}`;

/** Canvas-side mirror of the design tokens declared in src/ui/styles/theme.css. */
export interface CanvasPalette {
  readonly bgCanvas: HexColor;
  readonly bgSurface: HexColor;
  readonly bgElevated: HexColor;
  readonly borderSubtle: HexColor;
  readonly colorPrimary: HexColor;
  readonly colorSecondary: HexColor;
  readonly colorTertiary: HexColor;
  readonly colorDanger: HexColor;
  readonly colorNeutral: HexColor;
  readonly textPrimary: HexColor;
  readonly textMuted: HexColor;

  /* 3D highway: fretboard plane */
  readonly highwaySurface: HexColor;
  readonly highwayEdge: HexColor;
  readonly highwayStringWound: HexColor;
  readonly highwayStringPlain: HexColor;
  readonly highwayFretWire: HexColor;
  readonly highwayFretMarker: HexColor;

  /* 3D highway: chord slab */
  readonly highwayChordFill: HexColor;
  readonly highwayChordChevron: HexColor;
  readonly highwayChordBevel: HexColor;
  readonly highwayChordText: HexColor;
  readonly highwayPillInk: HexColor;
  readonly highwayPillOutline: HexColor;
  readonly highwayChordHitFill: HexColor;
  readonly highwayChordHitChevron: HexColor;
  readonly highwayChordHitBevel: HexColor;
  readonly highwayChordMissFill: HexColor;
  readonly highwayChordMissChevron: HexColor;
  readonly highwayChordMissBevel: HexColor;

  /* 3D highway: note pills by interval */
  readonly highwayNoteSecondExtrusion: HexColor;
  readonly highwayNoteSecondTop: HexColor;
  readonly highwayNoteFourthExtrusion: HexColor;
  readonly highwayNoteFourthTop: HexColor;
  readonly highwayNoteSixthExtrusion: HexColor;
  readonly highwayNoteSixthTop: HexColor;
  readonly highwayNoteRootTop: HexColor;
  readonly highwayNoteRootExtrusion: HexColor;
  readonly highwayNoteRootText: HexColor;
  readonly highwayNoteThirdTop: HexColor;
  readonly highwayNoteThirdExtrusion: HexColor;
  readonly highwayNoteThirdText: HexColor;
  readonly highwayNoteFifthTop: HexColor;
  readonly highwayNoteFifthExtrusion: HexColor;
  readonly highwayNoteFifthText: HexColor;
  readonly highwayNoteSeventhTop: HexColor;
  readonly highwayNoteSeventhExtrusion: HexColor;
  readonly highwayNoteSeventhText: HexColor;
  readonly highwayNoteBlueTop: HexColor;
  readonly highwayNoteBlueExtrusion: HexColor;
}

/**
 * Immutable palette for the 60fps render loop. Canvas code reads these constants
 * instead of calling getComputedStyle per frame. Values must match theme.css.
 */
export const PALETTE = {
  bgCanvas: "#0B0F17",
  bgSurface: "#131824",
  bgElevated: "#1A2130",
  borderSubtle: "#232B3E",
  colorPrimary: "#F59E0B",
  colorSecondary: "#10B981",
  colorTertiary: "#A855F7",
  colorDanger: "#EF4444",
  colorNeutral: "#374151",
  textPrimary: "#F3F4F6",
  textMuted: "#9CA3AF",

  highwaySurface: "#0F1622",
  highwayEdge: "#2A3548",
  highwayStringWound: "#7B8699",
  highwayStringPlain: "#E2E8F0",
  highwayFretWire: "#39465E",
  highwayFretMarker: "#56637A",
  highwayChordFill: "#F59E0B",
  highwayChordChevron: "#FBBF24",
  highwayChordBevel: "#92400E",
  highwayChordText: "#F9FAFB",
  highwayPillInk: "#FFFFFF",
  highwayPillOutline: "#000000",
  highwayChordHitFill: "#10B981",
  highwayChordHitChevron: "#6EE7B7",
  highwayChordHitBevel: "#065F46",
  highwayChordMissFill: "#EF4444",
  highwayChordMissChevron: "#FCA5A5",
  highwayChordMissBevel: "#991B1B",
  highwayNoteSecondExtrusion: "#94510D",
  highwayNoteSecondTop: "#F08A1E",
  highwayNoteFourthExtrusion: "#2C5E1D",
  highwayNoteFourthTop: "#4E9B36",
  highwayNoteSixthExtrusion: "#10456D",
  highwayNoteSixthTop: "#1C73B5",
  highwayNoteRootTop: "#E8542B",
  highwayNoteRootExtrusion: "#9C3414",
  highwayNoteRootText: "#1A0A03",
  highwayNoteThirdTop: "#F5E33B",
  highwayNoteThirdExtrusion: "#A39416",
  highwayNoteThirdText: "#191703",
  highwayNoteFifthTop: "#16B4E8",
  highwayNoteFifthExtrusion: "#0B6F92",
  highwayNoteFifthText: "#04151C",
  highwayNoteSeventhTop: "#B08BC4",
  highwayNoteSeventhExtrusion: "#6F4D82",
  highwayNoteSeventhText: "#150A1C",
  highwayNoteBlueTop: "#38BDF8",
  highwayNoteBlueExtrusion: "#0284C7",
} as const satisfies CanvasPalette;

/** Union of every literal color value exported by {@link PALETTE}. */
export type PaletteColor = (typeof PALETTE)[keyof typeof PALETTE];
