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

import { type ChordFret, chordSlabDepthRange } from "./chord-slab";
import {
  type RhythmChart,
  type RhythmChartEvent,
  measurePulses,
} from "./rhythm-chart";

/** The barline must clear the ledger and any leading accidental. */
export function chartBarlineX(
  x: number,
  event?: RhythmChartEvent,
  previousGlyphRight = Number.NEGATIVE_INFINITY,
  stacked = false,
) {
  // Reserve both accidental columns and a displaced second in either pitch mode.
  const preferred =
    x - (stacked ? 44 : event?.accidental || event?.natural ? 24 : 12);
  return Math.min(x - 7, Math.max(preferred, previousGlyphRight + 1));
}

export function stackedAccidentals(
  events: readonly RhythmChartEvent[],
  beat: number,
) {
  return (
    events.filter((e) => e.beat === beat && (e.natural || e.accidental))
      .length > 1
  );
}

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
  /** Shared playhead in stage pixels, including the string-name gutter. */
  readonly songStartX?: number;
  readonly songBeatWidth?: number;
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
export const STAFF_TAB_SIZE_SCALE = 1.1;
export const SONG_START_X = 84;
export const SONG_GUTTER = 26;
export const LEGACY_HIGHWAY_HIT_X = 230;

export interface TabAttack {
  readonly id: string;
  readonly x: number;
  readonly durationWidth: number;
  /** Bit mask of the strings occupied by ink, including excluded-string Xs. */
  readonly strings: number;
  readonly kind: "note" | "chord" | "repeat" | "muted";
}

export interface TabAttackGeometry {
  readonly onset: number;
  readonly left: number;
  readonly right: number;
  readonly sustainEnd: number;
  readonly compact: boolean;
  readonly simultaneous: boolean;
  readonly noteStack: number;
  readonly noteCount: number;
}

export interface TabStrumFace {
  readonly id: string;
  readonly first: number;
  readonly last: number;
  readonly geometry: TabAttackGeometry;
}

/** Join only faces that actually touch at a written handoff and share strings. */
export function joinedTabStrums(faces: readonly TabStrumFace[]) {
  const runs: TabStrumFace[][] = [];
  for (const face of faces) {
    const run = runs.at(-1);
    const previous = run?.at(-1);
    if (
      previous &&
      previous.first <= face.last &&
      face.first <= previous.last &&
      Math.abs(previous.geometry.sustainEnd - face.geometry.onset) <
        TAB_POSITION_EPSILON &&
      Math.abs(previous.geometry.right - face.geometry.left) <
        TAB_POSITION_EPSILON
    ) {
      run?.push(face);
    } else runs.push([face]);
  }
  return runs.filter((run) => run.length > 1);
}

const TAB_GAP = 3;
const TAB_POSITION_EPSILON = 1e-6;

function tabHeadLeft(kind: TabAttack["kind"]) {
  return kind === "repeat" || kind === "muted" ? 14 : 10;
}

/** Layout once in lap-local CSS pixels. Playback translates the whole result.
 * Only different onsets on a shared string compete for horizontal space. */
export function layoutTabAttacks(
  attacks: readonly TabAttack[],
  period: number,
): ReadonlyMap<string, TabAttackGeometry> {
  const ordered = [...attacks].sort((a, b) => a.x - b.x);
  const strings = Array.from({ length: 6 }, (_, string) =>
    ordered.filter((attack) => attack.strings & (1 << string)),
  );
  const neighbors = new Map<
    TabAttack,
    {
      previous: number;
      bodyLimit: number;
      simultaneous: boolean;
      noteStack: number;
      noteCount: number;
    }
  >();
  for (const lane of strings) {
    for (let i = 0; i < lane.length; ) {
      const first = lane[i];
      if (!first) break;
      let end = i + 1;
      while (
        Math.abs((lane[end]?.x ?? Number.POSITIVE_INFINITY) - first.x) <
        TAB_POSITION_EPSILON
      )
        end++;
      const previousX = lane[i - 1]?.x ?? (lane.at(-1)?.x ?? first.x) - period;
      const nextIndex = end === lane.length ? 0 : end;
      const nextStart = lane[nextIndex];
      if (!nextStart) break;
      const nextX = nextStart.x + (nextIndex === 0 ? period : 0);
      let nextHeadLeft = tabHeadLeft(nextStart.kind);
      for (let k = nextIndex + 1; k < lane.length; k++) {
        const candidate = lane[k];
        if (
          !candidate ||
          Math.abs(candidate.x - nextStart.x) >= TAB_POSITION_EPSILON
        )
          break;
        nextHeadLeft = Math.max(nextHeadLeft, tabHeadLeft(candidate.kind));
      }
      const simultaneous = end - i > 1;
      const noteCount = lane
        .slice(i, end)
        .filter((attack) => attack.kind === "note").length;
      let noteStack = 0;
      for (let j = i; j < end; j++) {
        const attack = lane[j];
        if (!attack) continue;
        const prior = neighbors.get(attack);
        const next = nextX - attack.x;
        const gap =
          Math.abs(next - attack.durationWidth) < TAB_POSITION_EPSILON
            ? 0
            : TAB_GAP;
        neighbors.set(attack, {
          previous: Math.min(
            prior?.previous ?? Number.POSITIVE_INFINITY,
            attack.x - previousX,
          ),
          bodyLimit: Math.min(
            prior?.bodyLimit ?? Number.POSITIVE_INFINITY,
            next - Math.min(nextHeadLeft, next / 2) - gap,
          ),
          simultaneous: simultaneous || Boolean(prior?.simultaneous),
          noteStack: attack.kind === "note" ? noteStack++ : 0,
          noteCount,
        });
      }
      i = end;
    }
  }

  return new Map(
    ordered.map((attack) => {
      const limits = neighbors.get(attack);
      const previous = limits?.previous ?? Number.POSITIVE_INFINITY;
      const centeredArrow = attack.kind === "repeat" || attack.kind === "muted";
      const wantedLeft = tabHeadLeft(attack.kind);
      const wantedRight = centeredArrow
        ? 14
        : attack.kind === "chord"
          ? 29
          : 10;
      // The preceding face can occupy at most the space before this head's
      // left half. On very tight intervals both faces yield around the midpoint.
      const left = Math.max(0, Math.min(wantedLeft, previous / 2));
      const right = Math.max(
        0,
        Math.min(
          Math.max(wantedRight, attack.durationWidth),
          limits?.bodyLimit ?? Number.POSITIVE_INFINITY,
        ),
      );
      const compact =
        left + TAB_POSITION_EPSILON < wantedLeft ||
        right + TAB_POSITION_EPSILON < wantedRight ||
        Boolean(limits?.simultaneous);
      return [
        attack.id,
        {
          onset: attack.x,
          left: attack.x - left,
          right: attack.x + right,
          sustainEnd: attack.x + attack.durationWidth,
          compact,
          simultaneous: Boolean(limits?.simultaneous),
          noteStack: limits?.noteStack ?? 0,
          noteCount: limits?.noteCount ?? 1,
        },
      ];
    }),
  );
}
export function practiceStartX(stageWidth: number) {
  return stageWidth > 0 ? Math.max(SONG_GUTTER, stageWidth / 4) : SONG_START_X;
}

/**
 * Canonical geometry contract shared across heterogeneous Practice Lab
 * segments (Scale / Chord / Song). Invariant across all 9 transitions.
 */
export interface UnifiedHighwayGeometry {
  readonly startX: number;
  readonly gutterWidth: number;
  readonly beatWidth: number;
  readonly stringCount: 6;
  readonly legacyHitX: typeof LEGACY_HIGHWAY_HIT_X;
}

export function computeUnifiedHighwayGeometry(
  stageWidth: number,
): UnifiedHighwayGeometry {
  return {
    startX: practiceStartX(stageWidth),
    gutterWidth: SONG_GUTTER,
    beatWidth: SONG_BEAT_WIDTH,
    stringCount: 6,
    legacyHitX: LEGACY_HIGHWAY_HIT_X,
  };
}

/** CSS positions in one untranslated staff lap. Only barlines reserve ink
 * clearance. Attacks, pulse guides and note lengths always use written time. */
export function songGrid(chart: RhythmChart) {
  const { pickup, beatsPerBar, loopBeats, events } = chart;
  const at = (beat: number) => SONG_START_X + beat * SONG_BEAT_WIDTH;
  let index = 0;
  const barline = (beat: number) => {
    while (
      index < events.length &&
      (events[index]?.beat ?? Number.POSITIVE_INFINITY) < beat
    )
      index++;
    const previous = events[index - 1];
    const earlier = previous?.beat ?? (events.at(-1)?.beat ?? 0) - loopBeats;
    return chartBarlineX(
      at(beat),
      events[index]?.beat === beat ? events[index] : undefined,
      at(earlier) + 9,
      stackedAccidentals(events, beat),
    );
  };
  const seamX = barline(0);
  const bars: { beat: number; x: number }[] = [];
  const pulses: { beat: number; x: number }[] = [];
  const inlays: number[] = [];
  for (const { beat, downbeat } of measurePulses(chart)) {
    if (downbeat) {
      bars.push({ beat, x: barline(beat) });
      const middle = beat + beatsPerBar / 2;
      if (middle < loopBeats) inlays.push(at(middle));
    } else {
      pulses.push({ beat, x: at(beat) });
    }
  }
  // If A isn't a downbeat the following lap won't draw a bar at B.
  if (pickup > 0 && (loopBeats - pickup) % beatsPerBar === 0) {
    bars.push({ beat: loopBeats, x: seamX + loopBeats * SONG_BEAT_WIDTH });
  }
  return { bars, pulses, inlays, seamX, section: chart.firstBar !== undefined };
}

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
    // Reserve room for the low E face and its bevel in the song slot.
    nearY: clamp01(
      overrides.nearY ??
        (overrides.songLoopBeats ? 0.91 : HIGHWAY_PROJECTION_DEFAULTS.nearY),
    ),
    nearHalfWidth,
    farHalfWidth: Math.min(
      nearHalfWidth,
      clamp01(
        overrides.farHalfWidth ?? HIGHWAY_PROJECTION_DEFAULTS.farHalfWidth,
      ),
    ),
    pitch: clamp01(overrides.pitch ?? HIGHWAY_PROJECTION_DEFAULTS.pitch),
    songLoopBeats: overrides.songLoopBeats,
    songStartX: overrides.songStartX,
    songBeatWidth: overrides.songBeatWidth,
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

/** Five gaps must each fit a fret face, edge and optional pitch above it.
 * Apply perspective only to the height left after reserving those rows. */
function laneProgress(z: number, config: HighwayProjectionConfig) {
  const curved = depthProgress(z, config.pitch);
  if (!config.songLoopBeats) return curved;
  const span = config.height * (config.nearY - config.vanishingY);
  return lerp(
    clamp01(z),
    curved,
    span > 0 ? Math.max(0, 1 - (5 * 22) / span) : 0,
  );
}

/** Scale factor at a lane, where 1 is the near plane. */
export function depthScale(z: number, config: HighwayProjectionConfig): number {
  const t = laneProgress(z, config);
  const halfWidth = lerp(config.nearHalfWidth, config.farHalfWidth, t);
  return halfWidth / Math.max(1e-6, config.nearHalfWidth);
}

function projectUnclamped(
  lateral: number,
  z: number,
  config: HighwayProjectionConfig,
): ProjectedPoint {
  const depth = clamp01(z);
  const t = laneProgress(depth, config);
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

export interface ChordDepthRange {
  /** Near edge of the slab (low strings). */
  readonly nearZ: number;
  /** Far edge of the slab (high strings), never beyond 1. */
  readonly farZ: number;
}

/**
 * Vertical depth span for a chord shape. Delegates to the shared ChordSlab
 * geometry so omitted (`null`) strings stay outside the slab while open (`0`),
 * fretted and dead (`"x"`) strings are covered with symmetric capsule room.
 */
export function chordShapeDepthRange(
  frets: readonly ChordFret[],
  stringCount = Math.max(1, frets.length),
): ChordDepthRange {
  return chordSlabDepthRange(frets, stringCount);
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
  const period =
    config.songLoopBeats * (config.songBeatWidth ?? SONG_BEAT_WIDTH);
  const anchor = (config.songStartX ?? SONG_START_X) - SONG_GUTTER;
  const x =
    anchor + ((lateral - HIGHWAY_HIT_LATERAL) * period) / config.travelSpan;
  const margin =
    period < config.width ? period / 2 - anchor : (period - config.width) / 2;
  return { ...point, x: wrapTravel(x + margin, period) - margin };
}

/** The staff and TAB both preview the current lap and enough future copies
 * for the 840px stage. Never wrap a past note into the lead-in. */
export function previewLaps(
  length: number,
  beatWidth = SONG_BEAT_WIDTH,
): number[] {
  return Array.from(
    { length: 1 + Math.ceil(840 / (length * beatWidth)) },
    (_, index) => index,
  );
}

export function songPillX(
  travel: number,
  scroll: number,
  length: number,
  lapOffset: number,
  startX = SONG_START_X,
  beatWidth = SONG_BEAT_WIDTH,
): number {
  const progress =
    (travel - scroll - HIGHWAY_HIT_LATERAL) / HIGHWAY_TRAVEL_SPAN;
  return startX - SONG_GUTTER + (progress + lapOffset) * length * beatWidth;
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

/** Horizontal room to the next independent attack, including the loop seam.
 * A short sound followed by a rest can still use the full body. */
export function techniqueRoom(
  scene: import("./highway-mock").MockHighwayScene,
  pill: import("./highway-mock").TechniquePill,
  length: number,
) {
  let distance = HIGHWAY_TRAVEL_SPAN;
  function consider(x: number) {
    const delta = wrapTravel(x - pill.x, HIGHWAY_TRAVEL_SPAN);
    if (delta > 1e-6) distance = Math.min(distance, delta);
  }
  for (const note of scene.notes) {
    if (note.z === pill.z && note.gestureId !== pill.id) consider(note.x);
  }
  for (const chord of scene.chords) consider(chord.x - chord.length / 2);
  const pixels = (distance / HIGHWAY_TRAVEL_SPAN) * length * SONG_BEAT_WIDTH;
  return pixels - Math.min(6, pixels / 5);
}

/** Fit the entire relief and pressed outline between the two lane midpoints. */
export function techniqueLane(config: HighwayProjectionConfig, z: number) {
  const row = projectFretboardRow(z, config);
  const index = Math.round(z * 5);
  const above =
    index === 5
      ? 2 * row.y
      : row.y - projectFretboardRow(stringDepth(index + 1), config).y;
  const below =
    index === 0
      ? 2 * (config.height - row.y)
      : projectFretboardRow(stringDepth(index - 1), config).y - row.y;
  return {
    y: row.y,
    height: Math.max(0, Math.min(31 * row.scale, Math.min(above, below) - 4)),
  };
}

export function techniqueFrame(
  config: HighwayProjectionConfig,
  z: number,
  size: { width: number; height: number },
  room: number,
) {
  const lane = techniqueLane(config, z);
  const scale = Math.min(1, lane.height / size.height, room / size.width);
  return {
    scale,
    top: lane.y - (size.height * scale) / 2,
    width: size.width * scale,
    height: size.height * scale,
  };
}

/** Constrain the face and bevel together to the tightest string gap. The
 * leading X is always musical time, independent of the selected annotation. */
export function songPillSize(
  config: HighwayProjectionConfig,
  extrusion: number,
  above: boolean,
) {
  let gap = Number.POSITIVE_INFINITY;
  let previous = config.height * config.nearY;
  for (let i = 1; i < 6; i++) {
    const row = projectFretboardRow(stringDepth(i), config);
    gap = Math.min(gap, previous - row.y);
    previous = row.y;
  }
  const available = Math.max(
    10,
    Math.min(
      2 * (config.height * (1 - config.nearY) - 1),
      gap - (above ? 11 : 1),
    ),
  );
  const depth = Math.min(
    extrusionLimit(extrusion),
    Math.max(0, available - 10),
  );
  return { height: Math.min(24, available - depth), extrusion: depth };
}

export const MAX_EXTRUSION = 8;
export function extrusionLimit(value: number) {
  return Number.isFinite(value)
    ? Math.max(0, Math.min(MAX_EXTRUSION, value))
    : 0;
}

/** Copies are ordered by lap then onset. Fade before the third enters so
 * there are never three cards painted, even during the hand-off. */
export function diagramFrames(
  positions: readonly number[],
  width: number,
  reduced: boolean,
  singleVoicing = false,
) {
  const entered: number[] = [];
  let next = Number.POSITIVE_INFINITY;
  for (const [index, x] of positions.entries()) {
    if (x === undefined || x + 84 <= 0) continue;
    if (x >= width) {
      next = x;
      break;
    }
    // A short A/B loop can contain just one grip. It should never stack
    // identical diagrams on consecutive repetitions of that grip.
    if (singleVoicing && x < 0) continue;
    entered.push(index);
    if (singleVoicing) break;
  }
  return entered.slice(-2).map((index, i) => {
    const x = positions[index] ?? 0;
    const fade =
      i === 0 && entered.length >= 2 ? clamp01((next - width) / 18) : 1;
    const opacity = reduced
      ? 1
      : Math.min(fade, clamp01((x + 84) / 24), clamp01((width - x) / 14));
    return { index, x, opacity };
  });
}
