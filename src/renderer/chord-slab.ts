/**
 * Pure geometry, typography and animation-phase contracts for the ChordSlab
 * "Liquid Chevron" language. Kept free of Canvas/DOM APIs so the same numbers
 * are shared by the scrolling TAB staff and the styleguide specimen and can be
 * checked directly with `bun test`.
 */

export type ChordFret = number | "x" | null;

/**
 * Proportions relative to the local string spacing `s`, derived from the
 * approved prototype (`s = 31`, `r = 9.5`, `p = 3.5`, `b = 4`).
 */
export const CHORD_SLAB_PROPORTIONS = {
  /** Fret-marker radius `r` (9.5 / 31). */
  markerRadius: 9.5 / 31,
  /** Internal capsule padding `p` (3.5 / 31). */
  capsulePadding: 3.5 / 31,
  /** Capsule-to-slab clearance `b` (4 / 31). */
  capsuleClearance: 4 / 31,
  /** Chevron bands tiled across the active-string slab. */
  chevronBands: 4,
} as const;

/** Distance from the outermost string center to the slab edge, in `s` units. */
export const CHORD_SLAB_EDGE_RATIO =
  CHORD_SLAB_PROPORTIONS.markerRadius +
  CHORD_SLAB_PROPORTIONS.capsulePadding +
  CHORD_SLAB_PROPORTIONS.capsuleClearance;

/** Capsule width in `s` units: `2(r + p)`. */
export const CHORD_SLAB_CAPSULE_RATIO =
  2 *
  (CHORD_SLAB_PROPORTIONS.markerRadius + CHORD_SLAB_PROPORTIONS.capsulePadding);

export const CHORD_SLAB_MIN_Z = 0.015;
export const CHORD_SLAB_MAX_Z = 0.985;

export interface ChordStringSpan {
  /** First played string, low E (0, near) toward high e. */
  readonly first: number;
  /** Last played string, low E (0, near) toward high e. */
  readonly last: number;
  /** Number of strings inside the active span, including internal omissions. */
  readonly span: number;
}

/**
 * Active-string bounds of a voicing. Fretted and open (`0`) strings define the
 * span; omitted (`null`) and dead (`"x"`) strings never expand it. A pure dead
 * rake has no sounding string, so its rack spans the dead strings it brushes.
 */
export function chordStringSpan(
  frets: readonly ChordFret[],
): ChordStringSpan | null {
  let first = -1;
  let last = -1;
  let deadFirst = -1;
  let deadLast = -1;
  frets.forEach((fret, index) => {
    if (fret === null) {
      return;
    }
    if (deadFirst < 0) {
      deadFirst = index;
    }
    deadLast = index;
    if (fret === "x") {
      return;
    }
    if (first < 0) {
      first = index;
    }
    last = index;
  });
  if (first < 0) {
    if (deadFirst < 0) {
      return null;
    }
    return {
      first: deadFirst,
      last: deadLast,
      span: deadLast - deadFirst + 1,
    };
  }
  return { first, last, span: last - first + 1 };
}

export function chordStringSpacingZ(stringCount: number): number {
  const count = Math.max(1, Math.floor(stringCount));
  return count <= 1 ? 0 : 1 / (count - 1);
}

/** Slab clearance beyond the outermost played string, in `z` units. */
export function chordSlabEdgeZ(stringCount: number): number {
  return CHORD_SLAB_EDGE_RATIO * chordStringSpacingZ(stringCount);
}

export interface ChordSlabDepthRange {
  readonly nearZ: number;
  readonly farZ: number;
}

/**
 * Vertical depth span for a chord voicing. The slab extends from the first
 * played string to the last one plus symmetric room for the marker capsule
 * (`r + p + b`), clamped inside the fretboard plane.
 */
export function chordSlabDepthRange(
  frets: readonly ChordFret[],
  stringCount = Math.max(1, frets.length),
): ChordSlabDepthRange {
  const span = chordStringSpan(frets);
  if (!span) {
    return { nearZ: CHORD_SLAB_MIN_Z, farZ: CHORD_SLAB_MAX_Z };
  }
  const count = Math.max(1, Math.floor(stringCount));
  const spacing = chordStringSpacingZ(count);
  const edge = CHORD_SLAB_EDGE_RATIO * spacing;
  const nearCenter = span.first * spacing;
  const farCenter = span.last * spacing;
  return {
    nearZ: Math.max(CHORD_SLAB_MIN_Z, nearCenter - edge),
    farZ: Math.min(CHORD_SLAB_MAX_Z, farCenter + edge),
  };
}

/** Normalized `v` (0 far/top .. 1 near/bottom) alpha stops of the reading-zone mask. */
export const CHORD_SLAB_CHEVRON_FADE = [
  [0, 0],
  [0.12, 1],
  [0.27, 1],
  [0.39, 0],
  [0.61, 0],
  [0.73, 1],
  [0.88, 1],
  [1, 0],
] as const;

/**
 * Visibility of the liquid chevrons at normalized slab height `v`. The two
 * outer bands stay visible while the central reading zone fades smoothly.
 */
export function chordSlabChevronVisibility(v: number): number {
  const clamped = Math.min(1, Math.max(0, v));
  for (let index = 1; index < CHORD_SLAB_CHEVRON_FADE.length; index += 1) {
    const [to, toAlpha] = CHORD_SLAB_CHEVRON_FADE[index] ?? [1, 0];
    const [from, fromAlpha] = CHORD_SLAB_CHEVRON_FADE[index - 1] ?? [0, 0];
    if (clamped <= to) {
      const range = to - from;
      const progress = range <= 0 ? 0 : (clamped - from) / range;
      return fromAlpha + (toAlpha - fromAlpha) * progress;
    }
  }
  return 0;
}

/** One full chevron-flow cycle in beats (2 beats). */
export const CHORD_CHEVRON_CYCLE_BEATS = 2;

/**
 * Deterministic 0..1 chevron phase derived from the authoritative playback
 * beat, so pause, seek, restart and loop boundaries keep the flow aligned.
 */
export function chordChevronBeatPhase(
  beat: number,
  beatsPerCycle = CHORD_CHEVRON_CYCLE_BEATS,
): number {
  const cycle = Math.max(0.01, beatsPerCycle);
  return (((beat % cycle) + cycle) % cycle) / cycle;
}

export interface ChordLabelParts {
  readonly root: string;
  readonly suffix: string;
  /** Short names render as a single line; longer names stack root + suffix. */
  readonly singleLine: boolean;
}

const CHORD_ROOT = /^([A-G](?:[#♯b♭])?)(.*)$/u;

export function parseChordLabel(label: string): ChordLabelParts {
  const text = label.trim() || label;
  const match = CHORD_ROOT.exec(text);
  if (!match) {
    return { root: text, suffix: "", singleLine: true };
  }
  const root = match[1] ?? text;
  const suffix = match[2] ?? "";
  return { root, suffix, singleLine: text.length <= 3 || suffix.length === 0 };
}

export interface ChordLabelFit {
  readonly mode: "single" | "stacked" | "compact";
  readonly root: string;
  readonly suffix: string;
  readonly singleSize: number;
  readonly rootSize: number;
  readonly suffixSize: number;
  readonly compactSize: number;
}

/** Width of `text` at a 100px font, in pixels. */
export type ChordTextMeasure = (text: string) => number;

const MIN_CHORD_FONT = 9;

function widthPerPx(measure: ChordTextMeasure, text: string): number {
  return Math.max(0.05, measure(text) / 100);
}

/**
 * Adaptive chord typography. Single-line names use the space to the right of
 * the capsule; longer names stack root + harmonic suffix at independent sizes.
 * When the slab is narrower than the minimum readable text, the caller renders
 * the explicit `compact` label above the slab instead of distorting glyphs.
 */
export function fitChordLabel(
  label: string,
  availableWidth: number,
  slabHeight: number,
  measure: ChordTextMeasure,
  compactWidth = availableWidth,
): ChordLabelFit {
  const parts = parseChordLabel(label);
  const width = Math.max(1, availableWidth);
  const height = Math.max(1, slabHeight);
  const singleMax = Math.max(10, Math.min(35, height * 0.9));
  const rootMax = Math.min(34, Math.max(11, height * 0.5));
  const suffixMax = Math.min(19, Math.max(9, height * 0.3));

  const singleSize = Math.min(
    singleMax,
    width / widthPerPx(measure, parts.root + parts.suffix),
  );
  if (parts.singleLine) {
    return {
      mode: singleSize >= MIN_CHORD_FONT ? "single" : "compact",
      root: parts.root,
      suffix: parts.suffix,
      singleSize,
      rootSize: singleSize,
      suffixSize: singleSize,
      compactSize: compactFontSize(
        parts.root + parts.suffix,
        compactWidth,
        measure,
      ),
    };
  }

  let rootSize = Math.min(rootMax, width / widthPerPx(measure, parts.root));
  let suffixSize = Math.min(
    suffixMax,
    width / widthPerPx(measure, parts.suffix),
  );
  const stackedHeight = (rootSize + suffixSize) * 0.95;
  const heightLimit = height * 0.9;
  if (stackedHeight > heightLimit && stackedHeight > 0) {
    const scale = heightLimit / stackedHeight;
    rootSize *= scale;
    suffixSize *= scale;
  }

  const stacked = rootSize >= MIN_CHORD_FONT && suffixSize >= MIN_CHORD_FONT;
  return {
    mode: stacked ? "stacked" : "compact",
    root: parts.root,
    suffix: parts.suffix,
    singleSize,
    rootSize,
    suffixSize,
    compactSize: compactFontSize(
      parts.root + parts.suffix,
      compactWidth,
      measure,
    ),
  };
}

function compactFontSize(
  text: string,
  width: number,
  measure: ChordTextMeasure,
): number {
  const fitted = Math.max(1, width) / widthPerPx(measure, text);
  // Never round a too-narrow slab up past the space it actually has.
  return Math.min(11, fitted);
}

export interface ChordChevronPoint {
  /** Horizontal offset from the slab's left edge, in pixels. */
  readonly x: number;
  /** Vertical offset from the slab's top edge, in pixels. */
  readonly y: number;
}

const CHEVRON_SAMPLES = 8;
const CHEVRON_MEASURE_BAND = 48;
const CHEVRON_STAFF_SPACING = 31;

/** One chevron flow period (48 units on the 31-unit staff), in pixels. */
export function chordChevronPeriod(spacing: number): number {
  return (CHEVRON_MEASURE_BAND / CHEVRON_STAFF_SPACING) * spacing;
}

function sampleCubic(
  out: ChordChevronPoint[],
  p0: ChordChevronPoint,
  c1: ChordChevronPoint,
  c2: ChordChevronPoint,
  p3: ChordChevronPoint,
): void {
  for (let step = 1; step <= CHEVRON_SAMPLES; step += 1) {
    const t = step / CHEVRON_SAMPLES;
    const inv = 1 - t;
    const a = inv * inv * inv;
    const b = 3 * inv * inv * t;
    const c = 3 * inv * t * t;
    const d = t * t * t;
    out.push({
      x: a * p0.x + b * c1.x + c * c2.x + d * p3.x,
      y: a * p0.y + b * c1.y + c * c2.y + d * p3.y,
    });
  }
}

interface ChevronFrame {
  readonly width: number;
  readonly top: number;
  readonly l: number;
  readonly r: number;
  readonly m: number;
  readonly c: number;
  readonly u1: number;
  readonly u2: number;
  readonly unit: number;
  readonly period: number;
  readonly pointsUp: boolean;
}

function chevronFrame(
  slabWidth: number,
  bandTop: number,
  spacing: number,
  pointsUp: boolean,
): ChevronFrame {
  const width = Math.max(1, slabWidth);
  const unit = Math.max(0.01, spacing) / CHEVRON_STAFF_SPACING;
  const period = CHEVRON_MEASURE_BAND * unit;
  return {
    width,
    top: bandTop,
    l: -5 * unit,
    r: width + 5 * unit,
    m: width * 0.61,
    c: 22 * unit,
    u1: width * 0.2,
    u2: width * 0.85,
    unit,
    period,
    pointsUp,
  };
}

function chevronPoint(
  frame: ChevronFrame,
  x: number,
  y: number,
): ChordChevronPoint {
  return {
    x,
    y: frame.pointsUp ? 2 * frame.top + frame.period - y : y,
  };
}

/**
 * Sampled outline of one wide liquid chevron inside a single flow band.
 * Coordinates are relative to the slab's top-left corner in pixels; the
 * horizontal overhang and curvature scale with the staff spacing so the
 * same shape serves every slab width. `pointsUp` mirrors the band around
 * its period center, matching the up-strum chevron orientation.
 */
export function chordChevronBandPath(
  slabWidth: number,
  bandTop: number,
  spacing: number,
  pointsUp: boolean,
): readonly ChordChevronPoint[] {
  const f = chevronFrame(slabWidth, bandTop, spacing, pointsUp);
  const { l, r, m, c, u1, u2, unit, top } = f;
  const at = (x: number, y: number) => chevronPoint(f, x, y);
  const yTop = top + 3 * unit;
  const yApex = top + 22 * unit;
  const yBot = top + 41 * unit;

  const points: ChordChevronPoint[] = [at(l, yTop)];
  // Upper edge: wide organic wave toward the apex and back out.
  sampleCubic(
    points,
    at(l, yTop),
    at(u1, top - 6 * unit),
    at(m - c, yApex),
    at(m, yApex),
  );
  sampleCubic(
    points,
    at(m, yApex),
    at(m + c, yApex),
    at(u2, top - 6 * unit),
    at(r, yTop),
  );
  // Vertical return edge (`V y+22` in the prototype path).
  points.push(at(r, yApex));
  // Thin front edge that drops into the thicker return sweep.
  sampleCubic(
    points,
    at(r, yApex),
    at(u2, top + 13 * unit),
    at(m + c, yBot),
    at(m, yBot),
  );
  sampleCubic(
    points,
    at(m, yBot),
    at(m - c, yBot),
    at(u1, top + 13 * unit),
    at(l, yApex),
  );
  points.push(points[0] ?? at(l, yTop));
  return points;
}

/** Sampled single-stroke upper edge of the same liquid chevron band. */
export function chordChevronTopEdgePath(
  slabWidth: number,
  bandTop: number,
  spacing: number,
  pointsUp: boolean,
): readonly ChordChevronPoint[] {
  const f = chevronFrame(slabWidth, bandTop, spacing, pointsUp);
  const { l, r, m, c, u1, u2, unit, top } = f;
  const at = (x: number, y: number) => chevronPoint(f, x, y);
  const yTop = top + 3 * unit;
  const yApex = top + 22 * unit;
  const points: ChordChevronPoint[] = [at(l, yTop)];
  sampleCubic(
    points,
    at(l, yTop),
    at(u1, top - 6 * unit),
    at(m - c, yApex),
    at(m, yApex),
  );
  sampleCubic(
    points,
    at(m, yApex),
    at(m + c, yApex),
    at(u2, top - 6 * unit),
    at(r, yTop),
  );
  return points;
}

export interface ChordSlabScreenInput {
  readonly markerSpacing?: number;
  /** Screen y of every string center, indexed low E (0, near) to high e. */
  readonly rowYs: readonly number[];
  /** First played string index. */
  readonly first: number;
  /** Last played string index. */
  readonly last: number;
  readonly slabLeft: number;
  readonly slabRight: number;
  readonly slabTop: number;
  readonly slabBottom: number;
}

export interface ChordSlabCapsule {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly radius: number;
}

export interface ChordSlabMarker {
  readonly index: number;
  readonly x: number;
  readonly y: number;
  /** True when the string falls inside the active-string capsule span. */
  readonly insideCapsule: boolean;
}

export interface ChordSlabScreenLayout {
  /** Local string spacing `s` in screen pixels. */
  readonly spacing: number;
  readonly markerRadius: number;
  readonly capsulePadding: number;
  readonly slabClearance: number;
  readonly capsule: ChordSlabCapsule;
  readonly markerX: number;
  readonly markers: readonly ChordSlabMarker[];
}

/** Smallest projected gap between adjacent strings; the local staff unit `s`. */
export function chordSlabLocalSpacing(rowYs: readonly number[]): number {
  let spacing = Number.POSITIVE_INFINITY;
  for (let index = 1; index < rowYs.length; index += 1) {
    const previous = rowYs[index - 1];
    const current = rowYs[index];
    if (previous === undefined || current === undefined) {
      continue;
    }
    spacing = Math.min(spacing, Math.abs(current - previous));
  }
  return Number.isFinite(spacing) && spacing > 0 ? spacing : 0;
}

/**
 * Screen-space marker/capsule geometry. Marker dimensions derive from the
 * authoritative projected string rows (`s` = smallest adjacent spacing), which
 * keeps them consistent across chord types at the same staff scale and inside
 * the slab/capsule even when the voicing spans fewer strings.
 */
export function chordSlabScreenLayout(
  input: ChordSlabScreenInput,
): ChordSlabScreenLayout {
  const { rowYs } = input;
  const count = rowYs.length;
  const slabWidth = Math.max(1, input.slabRight - input.slabLeft);
  let spacing = input.markerSpacing ?? chordSlabLocalSpacing(rowYs);
  if (spacing <= 0) {
    spacing = Math.max(1, input.slabBottom - input.slabTop) / 2;
  }

  let markerRadius = CHORD_SLAB_PROPORTIONS.markerRadius * spacing;
  let capsulePadding = CHORD_SLAB_PROPORTIONS.capsulePadding * spacing;
  let clearance = CHORD_SLAB_PROPORTIONS.capsuleClearance * spacing;
  clearance = Math.min(clearance, slabWidth * 0.2);
  let capsuleWidth = 2 * (markerRadius + capsulePadding);
  const maxCapsuleWidth = Math.max(1, slabWidth - 2 * clearance);
  if (capsuleWidth > maxCapsuleWidth) {
    const scale = maxCapsuleWidth / capsuleWidth;
    markerRadius *= scale;
    capsulePadding *= scale;
    capsuleWidth = maxCapsuleWidth;
  }
  const capsuleX = input.slabLeft + clearance;
  const markerX = capsuleX + capsuleWidth / 2;

  const topRow = Math.min(count - 1, Math.max(0, input.last));
  const bottomRow = Math.min(count - 1, Math.max(0, input.first));
  const topY =
    (rowYs[topRow] ?? input.slabTop) - (markerRadius + capsulePadding);
  const bottomY =
    (rowYs[bottomRow] ?? input.slabBottom) + (markerRadius + capsulePadding);
  const capsuleTop = Math.min(input.slabBottom, Math.max(input.slabTop, topY));
  const capsuleBottom = Math.max(
    capsuleTop,
    Math.min(input.slabBottom, bottomY),
  );
  const capsule: ChordSlabCapsule = {
    x: capsuleX,
    y: capsuleTop,
    width: capsuleWidth,
    height: capsuleBottom - capsuleTop,
    radius: capsuleWidth / 2,
  };

  const markers: ChordSlabMarker[] = rowYs.map((y, index) => ({
    index,
    x: markerX,
    y,
    insideCapsule: index >= input.first && index <= input.last,
  }));

  return {
    spacing,
    markerRadius,
    capsulePadding,
    slabClearance: clearance,
    capsule,
    markerX,
    markers,
  };
}

export type ChordSlabVariant =
  | "FullChordSlab"
  | "ContinuationChordSlab"
  | "MutedStrumSlab";

export function chordSlabVariant(
  frets: readonly ChordFret[],
  previous?: readonly ChordFret[],
): ChordSlabVariant {
  if (frets.length && frets.every((f) => f === "x")) return "MutedStrumSlab";
  if (
    previous?.length === frets.length &&
    frets.some((f) => typeof f === "number") &&
    frets.every((f, i) => f === previous[i])
  )
    return "ContinuationChordSlab";
  return "FullChordSlab";
}

/** A clipped or skipped predecessor cannot supply a readable fingering. */
export function hasChordContext(
  previousLeft: number,
  previousBeat: number,
  entryBeat: number,
) {
  return previousLeft >= 0 && previousBeat >= entryBeat - 1e-8;
}
