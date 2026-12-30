/** A six-digit CSS hex color literal. */
export type HexColor = `#${string}`;

/** Canvas-side mirror of the design tokens declared in src/ui/styles/theme.css. */
export interface CanvasPalette {
  readonly bgCanvas: HexColor;
  readonly bgStage: HexColor;
  readonly bgSurface: HexColor;
  readonly bgInteractive: HexColor;
  readonly bgElevated: HexColor;
  readonly borderSubtle: HexColor;
  readonly colorPrimary: HexColor;
  readonly colorSecondary: HexColor;
  readonly colorTertiary: HexColor;
  readonly colorDanger: HexColor;
  readonly colorNeutral: HexColor;
  readonly ballRing: HexColor;
  readonly textPrimary: HexColor;
  readonly textMuted: HexColor;

  /* 3D highway: fretboard plane */
  readonly highwaySurface: HexColor;
  readonly highwayEdge: HexColor;
  readonly highwayGridInk: HexColor;
  readonly highwayStringWound: HexColor;
  readonly highwayStringPlain: HexColor;
  readonly highwayFretWire: HexColor;
  readonly highwayFretMarker: HexColor;

  /* 3D highway: chord slab */
  readonly highwayChordFaceLight: HexColor;
  readonly highwayChordFill: HexColor;
  readonly highwayChordBevel: HexColor;
  readonly highwayChordChevron: HexColor;
  readonly highwayChordMarker: HexColor;
  readonly highwayChordEdge: HexColor;
  readonly highwayChordText: HexColor;
  readonly highwayChordArrow: HexColor;
  readonly highwayChordMuted: HexColor;
  readonly highwayChordMutedEdge: HexColor;
  readonly highwayChordMutedInk: HexColor;
  readonly highwayChordCapsule: HexColor;
  readonly highwayChordOpenStroke: HexColor;
  readonly highwayChordOpenInk: HexColor;
  readonly highwayChordExcluded: HexColor;
  readonly highwayChordMarkerInk: HexColor;
  readonly highwayChordActiveFaceLight: HexColor;
  readonly highwayChordActiveFill: HexColor;
  readonly highwayChordActiveChevron: HexColor;
  readonly highwayChordActiveBevel: HexColor;
  readonly highwayChordActiveMarker: HexColor;
  readonly highwayChordActiveEdge: HexColor;
  readonly highwayChordHitFaceLight: HexColor;
  readonly highwayChordHitFill: HexColor;
  readonly highwayChordHitChevron: HexColor;
  readonly highwayChordHitBevel: HexColor;
  readonly highwayChordHitMarker: HexColor;
  readonly highwayChordHitEdge: HexColor;
  readonly highwayChordMissFaceLight: HexColor;
  readonly highwayChordMissFill: HexColor;
  readonly highwayChordMissChevron: HexColor;
  readonly highwayChordMissBevel: HexColor;
  readonly highwayChordMissMarker: HexColor;
  readonly highwayChordMissEdge: HexColor;
  readonly highwayChordGhostFaceLight: HexColor;
  readonly highwayChordGhostFill: HexColor;
  readonly highwayChordGhostChevron: HexColor;
  readonly highwayChordGhostBevel: HexColor;
  readonly highwayChordGhostMarker: HexColor;
  readonly highwayChordGhostEdge: HexColor;
  readonly highwayPillInk: HexColor;
  readonly highwayPillOutline: HexColor;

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
  bgStage: "#0E141E",
  bgSurface: "#121824",
  bgInteractive: "#192231",
  bgElevated: "#202B3A",
  borderSubtle: "#26303E",
  colorPrimary: "#F59E0B",
  colorSecondary: "#10B981",
  colorTertiary: "#A855F7",
  colorDanger: "#EF4444",
  colorNeutral: "#374151",
  ballRing: "#FFFFFF",
  textPrimary: "#F3F4F6",
  textMuted: "#9CA3AF",

  highwaySurface: "#0F1622",
  highwayEdge: "#2A3548",
  highwayGridInk: "#A0AFC2",
  highwayStringWound: "#7B8699",
  highwayStringPlain: "#E2E8F0",
  highwayFretWire: "#39465E",
  highwayFretMarker: "#56637A",
  highwayChordFaceLight: "#FFC638",
  highwayChordFill: "#F4AC18",
  highwayChordChevron: "#D9850A",
  highwayChordBevel: "#A85B12",
  highwayChordMarker: "#FFCA49",
  highwayChordEdge: "#FFE39A",
  highwayChordText: "#FFF8E8",
  highwayChordArrow: "#17130C",
  highwayChordMuted: "#493E2F",
  highwayChordMutedEdge: "#B49960",
  highwayChordMutedInk: "#E2D5B8",
  highwayChordCapsule: "#202733",
  highwayChordOpenStroke: "#C6CFDB",
  highwayChordOpenInk: "#E2E9F1",
  highwayChordExcluded: "#AAB6C5",
  highwayChordMarkerInk: "#202733",
  highwayPillInk: "#0B0F17",
  highwayPillOutline: "#000000",
  highwayChordActiveFaceLight: "#FFD45B",
  highwayChordActiveFill: "#F7B829",
  highwayChordActiveChevron: "#D98B0B",
  highwayChordActiveBevel: "#B87515",
  highwayChordActiveMarker: "#FFD15C",
  highwayChordActiveEdge: "#FFF0B5",
  highwayChordHitFaceLight: "#69E4B6",
  highwayChordHitFill: "#32C995",
  highwayChordHitChevron: "#079B70",
  highwayChordHitBevel: "#087952",
  highwayChordHitMarker: "#63E3AF",
  highwayChordHitEdge: "#A0F5D6",
  highwayChordMissFaceLight: "#FFA4A8",
  highwayChordMissFill: "#F46B70",
  highwayChordMissChevron: "#D92E3A",
  highwayChordMissBevel: "#B2212C",
  highwayChordMissMarker: "#FF969C",
  highwayChordMissEdge: "#FFD1D4",
  highwayChordGhostFaceLight: "#414B5B",
  highwayChordGhostFill: "#303947",
  highwayChordGhostChevron: "#465263",
  highwayChordGhostBevel: "#202733",
  highwayChordGhostMarker: "#596677",
  highwayChordGhostEdge: "#778395",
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

/** Canvas-ready `rgba()` string for a palette hex color with an alpha 0..1. */
export function withAlpha(color: HexColor, alpha: number): string {
  const value = Math.min(1, Math.max(0, alpha));
  const red = Number.parseInt(color.slice(1, 3), 16);
  const green = Number.parseInt(color.slice(3, 5), 16);
  const blue = Number.parseInt(color.slice(5, 7), 16);
  return `rgba(${red}, ${green}, ${blue}, ${value})`;
}

/** The Highway retains its dark drawing surface in both page themes. */
export const HIGHWAY_GRID = {
  string: withAlpha(PALETTE.highwayGridInk, 0.25),
  measure: withAlpha(PALETTE.highwayGridInk, 0.3),
  beat: withAlpha(PALETTE.highwayGridInk, 0.12),
  subdivision: withAlpha(PALETTE.highwayGridInk, 0.08),
} as const;
