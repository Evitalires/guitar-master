/**
 * Pure perspective math for the 3D highway prototype.
 *
 * No Canvas or DOM APIs live here so the projection can be unit-tested and
 * reused by any renderer. World space has two independent axes:
 *
 * - `z`: lane depth (0 = near/low-E, 1 = far/high-e). Drives perspective
 *   scale, vertical placement and painter's-algorithm sorting.
 * - `travel`: unbounded horizontal position along the strings. Increasing
 *   `scroll` moves every object to the left, producing a seamless
 *   right-to-left infinite loop, never depth travel.
 */

export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

export interface WorldPoint {
  /** Lateral fraction inside the visible fretboard (-1..1). */
  readonly x: number;
  /** Lane depth (0 near .. 1 far). */
  readonly z: number;
}

export interface HighwayProjectionConfig {
  readonly width: number;
  readonly height: number;
  /** Horizontal vanishing point as a fraction of width (0..1). */
  readonly vanishingX: number;
  /** Horizon / far-lane height as a fraction of height (0..1). */
  readonly vanishingY: number;
  /** Near-lane (hit line) height as a fraction of height (0..1). */
  readonly nearY: number;
  /** Fretboard half-width at the near lane as a fraction of width (0..1). */
  readonly nearHalfWidth: number;
  /** Fretboard half-width at the far lane as a fraction of width (0..1). */
  readonly farHalfWidth: number;
  /** Camera tilt: higher values compress the far lanes faster. */
  readonly pitch: number;
  /** Length of one horizontal loop, measured in near-plane half-widths. */
  readonly travelSpan: number;
  /** Clocked songs share the staff time axis, independent of lane depth. */
  readonly songLoopBeats?: number;
}

export interface ProjectedPoint extends ScreenPoint {
  readonly depth: number;
  readonly scale: number;
  readonly centerX: number;
  readonly halfWidth: number;
  /** Wrapped horizontal position in [-travelSpan/2, travelSpan/2). */
  readonly lateral: number;
}

export interface ProjectedRow {
  readonly depth: number;
  readonly y: number;
  readonly centerX: number;
  readonly left: number;
  readonly right: number;
  readonly halfWidth: number;
  readonly scale: number;
}

/** Wrapped lateral interval of a scrolling object (both endpoints in span units). */
export interface ProjectedTravelSpan {
  readonly from: number;
  readonly to: number;
}

/** Clocked chart geometry in CSS pixels, including the string label gutter. */
export const SONG_BEAT_WIDTH = 80;
export const SONG_START_X = 84;
export const SONG_GUTTER = 26;

/** One loop covers 3.4667 half-widths, so objects enter just off each edge. */
export const HIGHWAY_TRAVEL_SPAN = 3.4667;

/** Fret cells per loop; shared by the drawn fret wires and the mock notes. */
export const HIGHWAY_FRET_COUNT = 13;

/** Default lateral position of the playhead hit-line inside [-1, 1]. */
export const HIGHWAY_HIT_LATERAL = -0.58;

export const HIGHWAY_PROJECTION_DEFAULTS: HighwayProjectionConfig = {
  width: 960,
  height: 320,
  vanishingX: 0.5,
  vanishingY: 0.17,
  nearY: 0.94,
  // Overscan: the plane is wider than the viewport at both ends, so the
  // perspective taper stays visible while the canvas edges never show gaps.
  nearHalfWidth: 0.62,
  farHalfWidth: 0.56,
  pitch: 0.18,
  travelSpan: HIGHWAY_TRAVEL_SPAN,
};

/** Clamps any numeric input into the 0..1 range, rejecting NaN/Infinity. */
export function clamp01(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(1, Math.max(0, value));
}

function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * t;
}

export interface HighwayCamera {
  readonly pitch: number;
  readonly vanishingY: number;
  readonly extrusion: number;
  readonly farHalfWidth?: number;
}

export interface CameraMove {
  readonly from: HighwayCamera;
  readonly to: HighwayCamera;
  readonly startMs: number;
  readonly durationMs: number;
}

/** Uniform depth spacing (curve = 1), no taper, no relief. Still six strings. */
export function flatCamera(camera: HighwayCamera): HighwayCamera {
  return {
    ...camera,
    pitch: (1 - 0.9) / 3.2,
    extrusion: 0,
    farHalfWidth: HIGHWAY_PROJECTION_DEFAULTS.nearHalfWidth,
  };
}

export function cameraAt(move: CameraMove, nowMs: number): HighwayCamera {
  const { from, to, startMs, durationMs } = move;
  if (durationMs <= 0 || nowMs >= startMs + durationMs) return to;
  if (nowMs <= startMs) return from;
  const p = (nowMs - startMs) / durationMs;
  const t = p * p * (3 - 2 * p);
  const far = HIGHWAY_PROJECTION_DEFAULTS.farHalfWidth;
  return {
    pitch: lerp(from.pitch, to.pitch, t),
    vanishingY: lerp(from.vanishingY, to.vanishingY, t),
    extrusion: lerp(from.extrusion, to.extrusion, t),
    farHalfWidth: lerp(from.farHalfWidth ?? far, to.farHalfWidth ?? far, t),
  };
}

/** Fills in defaults and normalizes a projection config. */
export function resolveHighwayProjection(
  overrides: Partial<HighwayProjectionConfig> = {},
): HighwayProjectionConfig {
  const nearHalfWidth = clamp01(
    overrides.nearHalfWidth ?? HIGHWAY_PROJECTION_DEFAULTS.nearHalfWidth,
  );

  return {
    width: Math.max(1, overrides.width ?? HIGHWAY_PROJECTION_DEFAULTS.width),
    height: Math.max(1, overrides.height ?? HIGHWAY_PROJECTION_DEFAULTS.height),
    vanishingX: clamp01(
      overrides.vanishingX ?? HIGHWAY_PROJECTION_DEFAULTS.vanishingX,
    ),
    vanishingY: clamp01(
      overrides.vanishingY ?? HIGHWAY_PROJECTION_DEFAULTS.vanishingY,
    ),
    nearY: clamp01(overrides.nearY ?? HIGHWAY_PROJECTION_DEFAULTS.nearY),
    nearHalfWidth,
    farHalfWidth: Math.min(
      nearHalfWidth,
      clamp01(
        overrides.farHalfWidth ?? HIGHWAY_PROJECTION_DEFAULTS.farHalfWidth,
      ),
    ),
    pitch: clamp01(overrides.pitch ?? HIGHWAY_PROJECTION_DEFAULTS.pitch),
    songLoopBeats: overrides.songLoopBeats,
    travelSpan: Math.max(
      0.5,
      overrides.travelSpan ?? HIGHWAY_PROJECTION_DEFAULTS.travelSpan,
    ),
  };
}

/**
 * Perspective curve for a normalized lane depth. Returns 0 at the near lane
 * and 1 at the horizon. A curve below 1 spreads near lanes apart and
 * compresses far lanes; higher pitch increases that compression.
 */
export function depthProgress(z: number, pitch: number): number {
  const depth = clamp01(z);
  const curve = 1 / (0.9 + clamp01(pitch) * 3.2);
  return depth / (depth + curve * (1 - depth));
}

/** Scale factor at a lane, where 1 is the near plane. */
export function depthScale(z: number, config: HighwayProjectionConfig): number {
  const t = depthProgress(z, config.pitch);
  const halfWidth = lerp(config.nearHalfWidth, config.farHalfWidth, t);
  return halfWidth / Math.max(1e-6, config.nearHalfWidth);
}

function projectUnclamped(
  lateral: number,
  z: number,
  config: HighwayProjectionConfig,
): ProjectedPoint {
  const depth = clamp01(z);
  const t = depthProgress(depth, config.pitch);
  const halfWidth =
    lerp(config.nearHalfWidth, config.farHalfWidth, t) * config.width;
  const centerX = lerp(config.width * 0.5, config.width * config.vanishingX, t);
  const y = lerp(
    config.height * config.nearY,
    config.height * config.vanishingY,
    t,
  );

  return {
    x: centerX + lateral * halfWidth,
    y,
    depth,
    scale: halfWidth / Math.max(1e-6, config.nearHalfWidth * config.width),
    centerX,
    halfWidth,
    lateral,
  };
}

/** Maps a bounded lateral fraction onto screen coordinates. */
export function projectWorldPoint(
  point: WorldPoint,
  config: HighwayProjectionConfig,
): ProjectedPoint {
  const lateral = Math.min(1, Math.max(-1, point.x));
  return projectUnclamped(lateral, point.z, config);
}

/** Returns the left/right edges and screen y of a fretboard lane. */
export function projectFretboardRow(
  z: number,
  config: HighwayProjectionConfig,
): ProjectedRow {
  const left = projectWorldPoint({ x: -1, z }, config);
  const right = projectWorldPoint({ x: 1, z }, config);

  return {
    depth: left.depth,
    y: left.y,
    centerX: left.centerX,
    left: left.x,
    right: right.x,
    halfWidth: left.halfWidth,
    scale: left.scale,
  };
}

export interface ChordLabelBox {
  /** Horizontal center of the chord figure (the slab it belongs to). */
  readonly centerX: number;
  /** Vertical center of the fretboard. */
  readonly centerY: number;
  /** 10% horizontal padding inside the chord figure. */
  readonly maxWidth: number;
  /** 3/5 of the fretboard height. */
  readonly fontSize: number;
  /** 10% vertical padding inside the fretboard. */
  readonly maxFontSize: number;
}

/**
 * Geometry for a chord name. It is relative to `containerWidth`, the screen
 * width of the chord figure, so the label stays inside the block that moves
 * with it instead of being anchored to the whole canvas.
 */
export function chordLabelBox(
  config: HighwayProjectionConfig,
  containerWidth = config.width,
  centerX = config.width / 2,
): ChordLabelBox {
  const nearY = config.height * config.nearY;
  const farY = config.height * config.vanishingY;
  const planeHeight = Math.max(1, nearY - farY);

  return {
    centerX,
    centerY: (nearY + farY) / 2,
    maxWidth: containerWidth * 0.8,
    fontSize: planeHeight * 0.6,
    maxFontSize: planeHeight * 0.8,
  };
}

/** Travel position of a fret wire; wires sit exactly on cell boundaries. */
export function fretWireTravel(
  index: number,
  fretCount = HIGHWAY_FRET_COUNT,
  span = HIGHWAY_TRAVEL_SPAN,
): number {
  return (index * span) / Math.max(1, Math.floor(fretCount));
}

/** Wraps any horizontal value into [0, span). */
export function wrapTravel(value: number, span = HIGHWAY_TRAVEL_SPAN): number {
  const size = Math.max(0.5, span);
  const wrapped = value % size;
  return wrapped < 0 ? wrapped + size : wrapped;
}

/** Wraps a scrolling position into the symmetric visual window. */
export function wrapLateral(
  travel: number,
  scroll: number,
  span = HIGHWAY_TRAVEL_SPAN,
): number {
  const size = Math.max(0.5, span);
  return wrapTravel(travel - scroll + size / 2, size) - size / 2;
}

/**
 * Maps an unbounded travel coordinate onto screen space. Objects may leave
 * the visible window (|lateral| > 1); callers clip them instead of clamping so
 * the loop stays seamless.
 */
export function projectTravelPoint(
  travel: number,
  z: number,
  scroll: number,
  config: HighwayProjectionConfig,
): ProjectedPoint {
  const lateral = wrapLateral(travel, scroll, config.travelSpan);
  const point = projectUnclamped(lateral, z, config);
  if (!config.songLoopBeats) return point;
  // Wrap at the centre of the visible strip, so returns enter from the right.
  const period = config.songLoopBeats * SONG_BEAT_WIDTH;
  const x =
    SONG_START_X -
    SONG_GUTTER +
    ((lateral - HIGHWAY_HIT_LATERAL) * period) / config.travelSpan;
  const margin =
    period < config.width
      ? period / 2 - (SONG_START_X - SONG_GUTTER)
      : (period - config.width) / 2;
  return { ...point, x: wrapTravel(x + margin, period) - margin };
}

/** The staff and TAB both preview the current lap and enough future copies
 * for the 840px stage. Never wrap a past note into the lead-in. */
export function previewLaps(length: number): number[] {
  return Array.from(
    { length: 1 + Math.ceil(840 / (length * SONG_BEAT_WIDTH)) },
    (_, index) => index,
  );
}

export function songPillX(
  travel: number,
  scroll: number,
  length: number,
  lapOffset: number,
): number {
  const progress =
    (travel - scroll - HIGHWAY_HIT_LATERAL) / HIGHWAY_TRAVEL_SPAN;
  return (
    SONG_START_X -
    SONG_GUTTER +
    (progress + lapOffset) * length * SONG_BEAT_WIDTH
  );
}

/**
 * Splits a scrolling chord slab into visible lateral spans. A slab crossing
 * the loop seam is returned as two pieces so both ends remain visible.
 */
export function projectTravelRange(
  travel: number,
  length: number,
  scroll: number,
  config: HighwayProjectionConfig,
): ProjectedTravelSpan[] {
  const half = config.travelSpan / 2;
  const from = wrapLateral(travel, scroll, config.travelSpan);
  const to = from + Math.max(0, length);
  if (to <= half) {
    return [{ from, to }];
  }

  const tailEnd = Math.min(half, -half + (to - half));
  return [
    { from, to: half },
    { from: -half, to: tailEnd },
  ];
}

/**
 * Painter's-algorithm order: the farthest lanes are drawn first so nearer
 * pills and slabs can overlap them.
 */
export function sortFarToNear<T extends { readonly z: number }>(
  items: readonly T[],
): T[] {
  return [...items].sort((a, b) => b.z - a.z);
}

/** Normalized string index (0 = low E near .. 5 = high e far). */
export function stringDepth(index: number, stringCount = 6): number {
  const count = Math.max(1, Math.floor(stringCount));
  if (count === 1) {
    return 0;
  }
  const clamped = Math.max(0, Math.min(count - 1, Math.floor(index)));
  return clamped / (count - 1);
}

/** Normalized lateral offset of a string inside the fretboard. */
export function stringOffset(
  index: number,
  stringCount = 6,
  inset = 0.1,
): number {
  const span = 1 - clamp01(inset);
  return (stringDepth(index, stringCount) * 2 - 1) * span;
}

export interface ParabolicArcSample {
  readonly x: number;
  readonly y: number;
  readonly controlX: number;
  readonly controlY: number;
}

/**
 * Computes a quadratic Bezier point and control vertex for the 3D jump arc
 * between two projected screen targets, lifting the apex upward by `liftPx`.
 */
export function projectParabolicArc(
  start: ScreenPoint,
  end: ScreenPoint,
  progress: number,
  liftPx = 36,
): ParabolicArcSample {
  const p = clamp01(progress);
  const controlX = (start.x + end.x) / 2;
  const apexY = Math.min(start.y, end.y) - Math.max(0, liftPx);
  const controlY = 2 * apexY - (start.y + end.y) / 2;
  const oneMinus = 1 - p;

  return {
    x:
      oneMinus * oneMinus * start.x +
      2 * p * oneMinus * controlX +
      p * p * end.x,
    y:
      oneMinus * oneMinus * start.y +
      2 * p * oneMinus * controlY +
      p * p * end.y,
    controlX,
    controlY,
  };
}
